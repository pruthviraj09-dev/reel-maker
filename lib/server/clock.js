// Runs inside the filmed page before any of its own code.
// Takes over the page's clock so one captured frame is always the same slice of page time,
// however long the computer needs to draw it.
(() => {
  if (window.__film) return;
  const real = { raf: window.requestAnimationFrame.bind(window), now: performance.now.bind(performance), Date: window.Date };
  let now = real.now(), auto = true, nextId = 1e6;
  const offset = real.Date.now() - now;
  const frames = new Map(), timers = new Map(), held = new WeakMap();
  const guard = (fn, ...args) => { try { fn(...args); } catch (e) { real.Date && queueMicrotask(() => { throw e; }); } };

  performance.now = () => now;
  window.Date = new Proxy(real.Date, {
    construct: (t, a, n) => Reflect.construct(t, a.length ? a : [offset + now], n),
    apply: () => new real.Date(offset + now).toString(),
    get: (t, k) => (k === "now" ? () => Math.floor(offset + now) : Reflect.get(t, k)),
  });
  window.requestAnimationFrame = (fn) => { frames.set(++nextId, fn); return nextId; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); };
  const addTimer = (every) => (fn, ms = 0, ...args) => {
    const wait = Math.max(+ms || 0, every ? 4 : 0);
    timers.set(++nextId, { due: now + wait, every: every ? wait : 0, run: typeof fn === "function" ? () => fn(...args) : () => (0, eval)(fn) });
    return nextId;
  };
  window.setTimeout = addTimer(false);
  window.setInterval = addTimer(true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };

  function runTimers() {
    for (let n = 0; n < 3000; n++) {
      let id = 0, first = null;
      for (const [k, t] of timers) if (t.due <= now && (!first || t.due < first.due)) { first = t; id = k; }
      if (!first) return;
      if (first.every) first.due = Math.max(first.due + first.every, now - first.every); else timers.delete(id);
      guard(first.run);
    }
  }

  // CSS animations and transitions follow the same clock while filming.
  function runAnimations(dt) {
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline) continue; // scroll-linked ones already follow the scroll
      let t = held.get(a);
      if (t === undefined) {
        if (a.playState !== "running") continue;
        t = +a.currentTime || 0; a.pause();
      }
      t += dt * (a.playbackRate || 1);
      const end = a.effect ? +a.effect.getComputedTiming().endTime : 0;
      if (t >= end) { held.delete(a); try { a.finish(); } catch { a.cancel(); } }
      else { held.set(a, t); a.currentTime = t; }
    }
  }

  async function runVideos(dt) {
    const waits = [];
    for (const v of document.querySelectorAll("video")) {
      if (!v.dataset.filmed) { if (v.paused || !v.duration) continue; v.dataset.filmed = "1"; v.pause(); }
      if (!isFinite(v.duration)) continue;
      const t = v.currentTime + dt / 1000;
      waits.push(new Promise((done) => { v.addEventListener("seeked", done, { once: true }); v.currentTime = t >= v.duration ? (v.loop ? 0 : v.duration) : t; }));
    }
    if (waits.length) await Promise.race([Promise.all(waits), new Promise((r) => { let n = 0; const f = () => (++n > 20 ? r() : real.raf(f)); f(); })]);
  }

  function step(dt) {
    now += dt; runTimers();
    const batch = [...frames.values()]; frames.clear();
    for (const fn of batch) guard(fn, now);
  }
  const pump = () => { if (auto) step(1000 / 60); real.raf(pump); };
  real.raf(pump);

  // ---------- scrolling ----------
  let target = null;
  function findScroller() {
    const root = document.scrollingElement || document.documentElement;
    const room = (el, axis) => (axis === "y" ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth);
    const locked = (el) => /hidden|clip/.test(getComputedStyle(el).overflowY);
    if (room(root, "y") > 40 && !(locked(document.documentElement) || (locked(document.body) && getComputedStyle(document.documentElement).overflowY === "visible"))) return (target = { el: root, axis: "y" });
    let best = null, most = 40;
    for (const el of document.querySelectorAll("body, body *")) {
      if (el.clientHeight < innerHeight * .6 || el.clientWidth < innerWidth * .6) continue;
      const s = getComputedStyle(el);
      for (const axis of ["y", "x"]) if (/auto|scroll/.test(axis === "y" ? s.overflowY : s.overflowX) && room(el, axis) > most) { most = room(el, axis); best = { el, axis }; }
    }
    return (target = best);
  }
  const range = () => (!target ? 0 : target.axis === "y" ? target.el.scrollHeight - target.el.clientHeight : target.el.scrollWidth - target.el.clientWidth);
  const place = () => (!target ? 0 : target.axis === "y" ? target.el.scrollTop : target.el.scrollLeft);

  window.__film = {
    hold: () => { auto = false; },
    release: () => { auto = true; },
    scroller() { findScroller(); return { range: range(), screens: target ? range() / (target.axis === "y" ? innerHeight : innerWidth) : 0 }; },
    atEnd: () => place() >= range() - 3,
    // Scroll to a point from 0 to 1, then move the page's time on by `steps` slices of `dt` ms.
    go: (at, steps, dt, perFrame = 2) => new Promise((done) => {
      if (at !== null && target) target.el.scrollTo({ [target.axis === "y" ? "top" : "left"]: at * range(), behavior: "instant" });
      let left = steps;
      const turn = () => {
        const n = Math.min(left, perFrame);
        for (let i = 0; i < n; i++) step(dt);
        runAnimations(dt * n); left -= n;
        runVideos(dt * n).then(() => (left > 0 ? real.raf(turn) : done()));
      };
      real.raf(turn);
    }),
  };
})();
