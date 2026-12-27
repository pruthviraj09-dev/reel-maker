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

  // ---------- start screens ----------
  const START = /\b(enter|start|begin|play|open|tap|click|press|explore|continue|listen|tune|come in|step in|let'?s go|go|ready|yes|ok|unlock|launch|discover|with sound|sound on)\b/i, AVOID = /\b(log ?in|sign ?(in|up)|subscribe|buy|cart|share|privacy|terms|cookie|download|delete|follow|instagram|spotify|youtube)\b/i;
  /** Whatever sits on top of the whole screen, and the things on it that look like the way in. */
  function gate() {
    const W = innerWidth, H = innerHeight, covers = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return (s.position === "fixed" || (el.matches("dialog[open]"))) && r.width >= W * .9 && r.height >= H * .9; };
    const above = (x, y) => { let found = null; for (let e = document.elementFromPoint(x, y); e && e !== document.body; e = e.parentElement) if (covers(e)) found = e; return found; };
    const on = [[.5, .5], [.25, .25], [.75, .25], [.25, .75], [.75, .75]].map(([x, y]) => above(W * x, H * y)), top = on[0]; if (!top || on.filter((e) => e === top).length < 4) return null;
    const list = [];
    for (const el of [top, ...top.querySelectorAll("*")]) {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el), real = el.matches("button,a,[role=button],[onclick],input[type=button],input[type=submit],summary"); if (!real && (s.cursor !== "pointer" || (el.parentElement && getComputedStyle(el.parentElement).cursor === "pointer"))) continue;
      if (r.width < 8 || r.height < 8 || s.visibility === "hidden" || +s.opacity < .05 || el.disabled) continue; const x = Math.min(Math.max(r.x + r.width / 2, 1), W - 1), y = Math.min(Math.max(r.y + r.height / 2, 1), H - 1), hit = document.elementFromPoint(x, y); if (!hit || !(el.contains(hit) || hit.contains(el))) continue;
      const link = el.closest("a[href]"); if (link && new URL(link.href, location.href).href.split("#")[0] !== location.href.split("#")[0]) continue; // never leave the site
      const name = (el.innerText || el.getAttribute("aria-label") || el.value || el.title || "").trim().replace(/\s+/g, " ").slice(0, 60); if (AVOID.test(name)) continue;
      list.push({ x, y, name, start: START.test(name), score: (START.test(name) ? 10 : 0) + (real ? 3 : 0) + Math.min(r.width * r.height / (W * H) * 20, 3) - Math.abs(x / W - .5) });
    }
    list.sort((a, b) => b.score - a.score);
    return { sure: top.matches("dialog[open],[aria-modal=true],[role=dialog]"), hold: /\bhold\b/i.test(top.innerText || ""), says: START.test(top.innerText || ""), ways: list.slice(0, 4), id: `${top.tagName}#${top.id}.${top.className}` };
  }

  /** Fetches fonts and pictures again when their download failed. Browsers never retry those by themselves. */
  async function mend() {
    const plain = (s) => String(s).replace(/["']/g, "").trim().toLowerCase(), weight = (s) => plain(s).replace("normal", "400").replace("bold", "700") || "400", rules = [], walk = (list, base) => { for (const r of list) { if (r.type === 5) rules.push([r.style, base]); else if (r.cssRules) walk(r.cssRules, base); else if (r.styleSheet) read(r.styleSheet); } }, read = (sheet) => { try { walk(sheet.cssRules, sheet.href || document.baseURI); } catch { /* another site's stylesheet can't be read */ } };
    for (const s of [...document.styleSheets, ...document.adoptedStyleSheets]) read(s);
    let left = 0; const jobs = [];
    for (const f of [...document.fonts]) {
      if (f.status !== "error" || f.mended) continue; const same = rules.find(([r]) => plain(r.getPropertyValue("font-family")) === plain(f.family) && (plain(r.getPropertyValue("font-style")) || "normal") === plain(f.style) && weight(r.getPropertyValue("font-weight")) === weight(f.weight) && (!r.getPropertyValue("unicode-range") || plain(r.getPropertyValue("unicode-range")).replace(/\s/g, "") === plain(f.unicodeRange).replace(/\s/g, ""))); if (!same) { left++; continue; }
      const src = same[0].getPropertyValue("src").replace(/url\((["']?)(.*?)\1\)/g, (_, q, u) => `url("${new URL(u, same[1]).href}")`), copy = new FontFace(f.family.replace(/^["']|["']$/g, ""), src, { style: f.style, weight: f.weight, stretch: f.stretch, unicodeRange: f.unicodeRange, display: "swap" });
      jobs.push(copy.load().then(() => { document.fonts.add(copy); f.mended = true; }, () => { left++; }));
    }
    for (const img of document.images) if (img.complete && !img.naturalWidth && (img.currentSrc || img.getAttribute("src"))) jobs.push(new Promise((done) => { img.addEventListener("load", done, { once: true }); img.addEventListener("error", () => { left++; done(); }, { once: true }); if (img.getAttribute("srcset")) img.srcset = img.srcset; img.src = img.src; }));
    await Promise.all(jobs); return left;
  }

  /** Players from other sites film as a black box, so hide the small panels that float them over the page. Players placed in the page itself stay. */
  const PLAYERS = /(^|\.)(youtube(-nocookie)?\.com|youtu\.be|vimeo\.com|dailymotion\.com|spotify\.com|soundcloud\.com|music\.apple\.com)$/i; let tidied = 0;
  function tidy() {
    for (const f of document.querySelectorAll("iframe[src]")) {
      let host = ""; try { host = new URL(f.src, location.href).hostname; } catch { continue; } if (!PLAYERS.test(host)) continue;
      let panel = null; for (let e = f; e && e !== document.body; e = e.parentElement) { const b = e.getBoundingClientRect(); if (getComputedStyle(e).position === "fixed" && b.width * b.height < innerWidth * innerHeight * .4) panel = e; }
      if (panel && panel.style.getPropertyPriority("visibility") !== "important") { panel.style.setProperty("visibility", "hidden", "important"); for (const e of panel.querySelectorAll("*")) if (getComputedStyle(e).visibility === "visible") e.style.setProperty("visibility", "hidden", "important"); tidied++; }
    }
  }

  window.__film = {
    tidied: () => tidied,
    mend,
    gate,
    peek(at) { findScroller(); if (target) target.el.scrollTo({ [target.axis === "y" ? "top" : "left"]: at * range(), behavior: "instant" }); },
    hold: () => { auto = false; },
    release: () => { auto = true; },
    scroller() { findScroller(); return { range: range(), screens: target ? range() / (target.axis === "y" ? innerHeight : innerWidth) : 0 }; },
    atEnd: () => place() >= range() - 3,
    // Scroll to a point from 0 to 1, then move the page's time on by `steps` slices of `dt` ms.
    go: (at, steps, dt, perFrame = 2) => new Promise((done) => {
      if (at !== null && target) target.el.scrollTo({ [target.axis === "y" ? "top" : "left"]: at * range(), behavior: "instant" });
      tidy();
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
