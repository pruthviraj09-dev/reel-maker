import type { Beat } from "./host.ts";
import type { Plan } from "./director.ts";
import { H, W } from "./places.ts";
import { clamp, Puppet, sheet, type Actor, type Held, type Troupe } from "./puppet.ts";
import { blinkAt, drawBits, drawSpin, mouthAt, spring, twos } from "./theatre.ts";

const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, x: number) => a + (b - a) * x;
/** The line they stand on. Below it Instagram puts its own buttons and captions. */
const FLOOR = 1610;

/** Draws a character on their way through a website, on a clear sheet that goes over the filmed picture. */
export class Walker {
  readonly canvas: HTMLCanvasElement; private c: CanvasRenderingContext2D; private k: number; private puppet: Puppet;
  constructor(readonly w: number, readonly h: number) { this.canvas = sheet(w, h); this.c = this.canvas.getContext("2d")!; this.k = w / W; this.puppet = new Puppet(w, h); }
  dispose() { this.puppet.dispose(); }

  draw(plan: Plan, troupe: Troupe, t: number) {
    const host = plan.host!, { c, k } = this, L = host.list; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.w, this.h); if (t < host.from || t >= host.until) return null;
    let i = 0; while (i < L.length - 1 && t >= L[i + 1].start) i++; const b = L[i], next = L[i + 1], before = L[i - 1]; if (b.pose < 0) return null;
    const act = (b.calm !== undefined && t < b.turn ? troupe.get(b.calm) : null) ?? troupe.get(b.pose); if (!act) return null;
    const T = twos(t), since = t - b.start, big = host.size * (b.start >= plan.endingAt ? .86 : 1), swap = (a?: Beat) => !a || a.pose < 0 || a.near !== b.near || (a.frame === "ride") !== (b.frame === "ride"), arrive = swap(before) ? spring(since / .46) : 1, go = swap(next) ? clamp((t - (next?.start ?? host.until) + .17) / .17) ** 2 : 0, beat = (T - plan.drop) / plan.beat, nod = (1 - Math.cos(beat * Math.PI * 2)) / 2, sway = Math.sin(beat * Math.PI), quiet = b.does === "cry" || b.does === "sleep" ? .4 : 1;
    // ---------- where ----------
    const B = act.face.body, tall = act.face.neck - B.y, from = before && before.pose >= 0 ? before.x : b.x < 540 ? -160 : 1240, far = b.x - from, heading = b.going ? ease(since / (b.end - b.start)) : 1, x = b.going ? mix(from, b.x, heading) : !before || before.pose < 0 ? b.x : b.x, walking = b.going && b.frame === "whole", turned = b.calm !== undefined && t >= b.turn ? spring((t - b.turn) / .34) : 1, flip = b.going && far < -60 && b.frame !== "close";
    let size: number, y: number;
    if (b.near) { size = Math.min(500 * big / tall * B.h, 1500); y = Math.max(1990, FLOOR + 60 + (B.y + B.h - act.face.neck) / B.h * size); } else if (b.frame === "ride") { size = Math.min(640 * big / B.w * B.h, 720 * big); y = FLOOR + 14; } else if (b.frame === "card") { size = Math.min(430 * big, 420 * big / B.w * B.h); y = FLOOR; } else { size = Math.min(178 * big / tall * B.h, 860 * big); y = FLOOR; }
    const half = B.w / B.h * size / 2, hide = b.near ? size * .95 : H - FLOOR + size, stepLong = plan.beat / Math.max(Math.round(plan.beat / .4), 1), step = (T - plan.drop) / stepLong * Math.PI, edge = b.near ? -90 : 30, at = clamp(x, half + edge, W - half - edge), moving = walking ? Math.min(ease(since / .22), 1) : 0;
    const hop = b.does === "jump" && t >= b.turn ? Math.abs(Math.sin(beat * Math.PI)) * 74 * big : 0, look = b.calm !== undefined && t < b.turn ? 1 : 0;
    // ---------- how the site lights them ----------
    const mood = before ? ease(since / .7) : 1, rgb = b.rgb.map((v, n) => mix(before?.rgb[n] ?? v, v, mood)), top = Math.max(...rgb, 24), bright = mix(before?.light ?? b.light, b.light, mood), tint = rgb.map((v) => mix(1, v / top, .34) * mix(.8, 1.04, clamp(bright * 2.2))) as [number, number, number], rim = rgb.map((v) => clamp(v / top * .75 + .35)) as [number, number, number];
    const held: Held = { x: at, y: y + (1 - arrive) * hide + go * hide - hop - Math.abs(Math.sin(step)) * 9 * moving * big + (b.frame === "ride" ? Math.sin(T * 31) * 2 : 0), size, flip, step, stride: moving,
      bob: nod * (b.near ? 15 : 7) * big * quiet * (1 - moving * .6), tilt: sway * .045 * quiet * (1 - moving * .5) - look * .075 * (at < 540 ? 1 : -1), lean: (walking ? (flip ? -13 : 13) * big * moving : sway * (b.near ? 16 : 7) * big * quiet), breath: 3 + Math.sin(T * 2.4) * 3, turn: moving * Math.sin(step) * .022 + (b.frame === "ride" ? Math.sin(T * 1.7) * .012 : 0), squash: (arrive < 1 ? (1 - arrive) * -.08 : 0) + (turned < 1 ? (1 - turned) * .1 : 0) + nod * .01,
      tint, rim, side: 1, blink: blinkAt(T, host.seed + b.pose), mouth: host.lips && b.does !== "sleep" && b.does !== "mad" ? mouthAt(plan, T) : 0 };
    c.setTransform(k, 0, 0, k, 0, 0);
    if (!b.near && b.frame !== "card") { const wide = half * (b.frame === "ride" ? .95 : .92), up = clamp(1 - (hop + (1 - arrive) * hide + go * hide) / 260); c.save(); c.translate(at, FLOOR - 5); c.scale(1, .15); c.fillStyle = "#02030a"; for (const [r, a] of [[1.35, .16], [1.08, .24], [.8, .3]]) { c.globalAlpha = a * up; c.beginPath(); c.arc(0, 0, wide * r * (.6 + .4 * up), 0, 7); c.fill(); } c.restore(); }
    if (b.frame === "card") { const w = B.w / B.h * size; c.save(); c.translate(held.x, held.y - size / 2); c.rotate((held.tilt ?? 0) * .8); c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 40 * k; c.beginPath(); c.roundRect(-w / 2 - 12, -size / 2 - 12, w + 24, size + 24, 26); c.fill(); c.shadowBlur = 0; c.beginPath(); c.roundRect(-w / 2, -size / 2, w, size, 16); c.clip(); c.drawImage(act.img, -w / 2, -size / 2, w, size); c.restore(); return this.canvas; }
    const q: Held = { ...held, x: held.x * k, y: held.y * k, size: size * k, bob: held.bob! * k, lean: held.lean! * k, breath: held.breath! * k }; c.setTransform(1, 0, 0, 1, 0, 0);
    // A soft dark edge keeps them apart from a busy page.
    c.save(); c.shadowColor = "rgba(0,2,10,.55)"; c.shadowBlur = 26 * k; c.drawImage(this.puppet.draw(act, q), 0, 0); c.restore(); if (act.wheels.length) drawSpin(c, act, q, flip ? -T : T); drawBits(c, act, q, T, plan, { start: b.start, turn: b.turn, calm: b.calm });
    return this.canvas;
  }
}
