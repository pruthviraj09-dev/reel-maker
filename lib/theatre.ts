import type { Act } from "./cast.ts";
import type { Plan, Text } from "./director.ts";
import { cased, face, type Lettering } from "./lettering.ts";
import { air, chance, glow, H, heart, PLACE, SIDE, W, type Made, type Now } from "./places.ts";
import { clamp, Puppet, sheet, type Actor, type Held, type Troupe } from "./puppet.ts";
import type { Pose } from "./types.ts";

type C = CanvasRenderingContext2D;
type Cam = { x: number; y: number; zoom: number };
const out = (x: number) => 1 - (1 - clamp(x)) ** 3, both = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, into = (x: number) => clamp(x) ** 3, mix = (a: number, b: number, x: number) => a + (b - a) * x;
/** Overshoots a little, then settles. */
export const spring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.cos(x * Math.PI * 2.2) * Math.exp(-x * 5));
/** The same bounce, held back so nobody grows out of the picture. */
const lift = (x: number) => (x > 1 ? 1 + (x - 1) * .4 : x);
/** The character is redrawn twelve times a second, like hand-drawn animation. The camera stays smooth. */
export const twos = (t: number) => Math.floor(t * 12 + .001) / 12;
/** How the letters are made in each kind of place, unless somebody picks their own. */
const LETTERS: Record<Made, { font: string; size: number; caps: boolean; line: number }> = {
  neon: { font: `400 1px "Reenie Beanie"`, size: 1.62, caps: false, line: .74 }, paint: { font: `400 1px "Anton"`, size: 1.12, caps: true, line: 1.12 }, bulbs: { font: `400 1px "Anton"`, size: 1.1, caps: true, line: 1.16 },
  light: { font: `900 1px "Archivo Variable"`, size: .9, caps: true, line: 1.02 }, air: { font: `900 1px "Archivo Variable"`, size: .92, caps: false, line: 1 }, ink: { font: `italic 800 1px "Bodoni Moda"`, size: 1, caps: false, line: 1.06 }, chalk: { font: `400 1px "Reenie Beanie"`, size: 1.62, caps: false, line: .74 },
};
/** The closest the camera gets on each move, with its kick on the beat. */
const PUSH = { in: 1.23, out: 1.25, left: 1.15, right: 1.15, up: 1.19 };
const BASE = { x: 540, y: 985, r: 315 }, COVER = { x: 540, y: 930, s: 620 };

/** The little marks around them float by themselves and jump on the beat. */
export function drawBits(c: C, act: Actor, q: Held, t: number, plan: Plan, a: { start: number; turn: number; calm?: number }) {
  const s = q.size / act.face.body.h, beat = ((((t - plan.drop) / plan.beat) % 1) + 1) % 1; if (q.dark) return;
  act.bits.forEach((b, i) => { const [x, y] = Puppet.point(act, q, b.x + b.w / 2, b.y + b.h / 2), from = a.calm !== undefined ? a.turn : a.start, show = spring((t - from - .08 - i * .07) / .4), z = s * show * (1 + Math.exp(-beat * 5) * .16); if (show <= 0) return; c.save(); c.translate(x + Math.sin(t * 2.1 + i * 2) * 9 * s, y + Math.cos(t * 1.7 + i) * 13 * s); c.rotate(Math.sin(t * 2.3 + i * 1.6) * .14); c.drawImage(b.img, -b.w * z / 2, -b.h * z / 2, b.w * z, b.h * z); c.restore(); });
}
export function drawSpin(c: C, act: Actor, q: Held, t: number) { const s = q.size / act.face.body.h; for (const w of act.wheels) { const [x, y] = Puppet.point(act, q, w.x, w.y), r = w.r * s; c.save(); c.beginPath(); c.arc(x, y, r * .76, 0, 7); c.clip(); c.translate(x, y); c.globalAlpha = .34; c.fillStyle = "#10121c"; c.beginPath(); c.arc(0, 0, r * .76, 0, 7); c.arc(0, 0, r * .17, 0, 7, true); c.fill(); for (let i = 0; i < 7; i++) { c.save(); c.rotate(t * 17 + i / 7 * Math.PI * 2); c.globalAlpha = .2; c.fillStyle = "#e8eefc"; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * .74, 0, .34); c.fill(); c.restore(); } c.restore(); } }
export function blinkAt(t: number, seed: number) { let b = 0; for (const n of [Math.floor(t / 1.9) - 1, Math.floor(t / 1.9), Math.floor(t / 1.9) + 1]) { const at = (n + .2 + chance(n * 3.3 + seed) * .7) * 1.9; b = Math.max(b, 1 - Math.abs(t - at) / .13); if (chance(n * 7.7 + seed) > .7) b = Math.max(b, 1 - Math.abs(t - at - .28) / .11); } return clamp(b * 1.4); }
/** Opens on each syllable of the word being sung. */
export function mouthAt(plan: Plan, t: number) {
  const x = plan.texts.findLast((q) => q.role === "lyric" && t >= q.start && t < q.end); if (!x) return 0; const words = x.text.split(/\s+/), gap = x.gap ?? .3, since = t - (x.cue ?? x.start), i = x.wordStarts ? Math.max(0, x.wordStarts.findLastIndex(at => at <= since)) : Math.min(Math.floor(since / gap), words.length - 1), w = words[i], parts = Math.max(1, (w.match(/[aeiouy]+|[\u0900-\u097f]/gi) ?? [1]).length), room = i === words.length - 1 ? Math.max(gap * 1.5, .5) : gap, q = (since - (x.wordStarts?.[i] ?? i * gap)) / room; if (q > 1) return 0;
  const wide = /[aoAO]|ा|ो/.test(w) ? 1 : .7; return clamp(Math.abs(Math.sin(q * Math.PI * Math.min(parts, Math.max(1, Math.round(room * 6))))) * wide * (i === words.length - 1 ? 1 - q * .4 : 1));
}


/** Draws a character reel: every scene, the opening and the ending, all but the words on top. */
export class Theatre {
  readonly canvas: HTMLCanvasElement; private c: C; private k: number; private puppet: Puppet; private still = new Map<string, HTMLCanvasElement[]>(); private spare: HTMLCanvasElement; private dots: CanvasPattern | null = null;
  constructor(readonly w: number, readonly h: number) { this.canvas = sheet(w, h); this.c = this.canvas.getContext("2d", { alpha: false })!; this.k = w / W; this.puppet = new Puppet(w, h); this.spare = sheet(w, h); }
  dispose() { this.puppet.dispose(); this.still.clear(); }

  draw(plan: Plan, troupe: Troupe, cast: Pose[], look: Lettering, t: number) {
    const A = plan.acts!, L = A.list, { drop, endingAt } = plan; this.key = troupe.key(A.face); this.cast = cast; this.troupe = troupe; this.look = look; this.reset(); this.c.fillStyle = "#000"; this.c.fillRect(0, 0, W, H);
    if (t < drop) this.begin(plan, t); else if (plan.outro && t >= endingAt) this.finish(plan, t);
    else {
      let i = 0; while (i < L.length - 1 && t >= L[i + 1].start) i++; const a = L[i], since = t - a.start, before = L[i - 1];
      // Only the world is wiped, faded or torn. The character leaves whole and arrives whole, so nobody is ever seen through or cut in half.
      const next = L[i + 1], left = a.end - t, moves = (x?: Act) => !!x && x.into !== "none" && x.into !== "cut" && x.into !== "flash", brisk = clamp((a.end - a.start) / 1.6, .5, 1), go = moves(next) && this.actor(next, next.start) ? clamp((.32 * brisk - left) / (.15 * brisk)) : 0, come = moves(a) && since < .63 ? (a.frame === "ride" ? out(since / .4) : lift(spring((since - .03) / .6))) : 1;
      if (go && left < .17 * brisk) this.change(plan, a, next, t, both(1 - left / (.17 * brisk) * .8)); else if (moves(a) && before && since < .05) this.change(plan, before, a, t, both(.8 + since / .05 * .2)); else this.scene(plan, a, t, true, 0, go ? 1 - go : come, !!go);
      const white = next?.into === "flash" && left < .07 ? 1 - left / .07 : a.into === "flash" ? 1 - out(since / .3) : 0; if (white > 0) { this.c.fillStyle = `rgba(255,255,255,${.95 * white})`; this.c.fillRect(0, 0, W, H); }
    }
    return this.canvas;
  }
  private key = "#5bb8ef"; private cast!: Pose[]; private troupe!: Troupe; private look!: Lettering;
  private reset() { this.c.setTransform(this.k, 0, 0, this.k, 0, 0); this.c.globalAlpha = 1; this.c.globalCompositeOperation = "source-over"; this.c.filter = "none"; }
  private keep() { const g = this.spare.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.canvas, 0, 0); }
  private view(cam: Cam, depth: number) { const { c, k } = this, z = 1 + (cam.zoom - 1) * (.3 + .7 * depth); c.setTransform(k * z, 0, 0, k * z, k * (W / 2 * (1 - z) - cam.x * depth * z), k * (H * .55 * (1 - z) - cam.y * depth * z)); }

  private camera(plan: Plan, a: Act, t: number): Cam {
    const life = both((t - a.start) / (a.end - a.start)) * .35 + clamp((t - a.start) / (a.end - a.start)) * .65, hand = plan.hand, E = plan.acts!.energy, wide = { in: mix(1.05, 1.2, life), out: mix(1.22, 1.06, life), left: 1.12, right: 1.12, up: mix(1.16, 1.1, life) }[a.move];
    const D = t - a.turn, beat = (((t - plan.drop) % plan.beat) + plan.beat) % plan.beat;
    return { zoom: Math.max(1.02, wide * (1 + (D > 0 ? Math.exp(-D * 9) * .05 : 0) + Math.exp(-beat * 9) * .014 * E * (.4 + a.loud))), x: { left: mix(52, -52, life), right: mix(-52, 52, life), in: 0, out: 0, up: 0 }[a.move] + Math.sin(t * 1.3) * 9 * hand + Math.sin(t * 3.1) * 3 * hand, y: (a.move === "up" ? mix(34, -20, life) : 0) + Math.sin(t * 1.7 + 1) * 7 * hand };
  }

  /** The still parts of a place, painted once and kept. */
  private layers(a: Act) {
    const P = PLACE[a.place], id = `${a.place}|${a.night}|${this.key}`; let made = this.still.get(id);
    if (!made) { if (this.still.size > 7) this.still.delete(this.still.keys().next().value!); made = P.layers.map((l) => { const wide = l.run ? 1480 : W + SIDE * 2, s = sheet(wide * this.k, H * this.k), g = s.getContext("2d")!; g.setTransform(this.k, 0, 0, this.k, l.run ? 0 : SIDE * this.k, 0); l.draw(g, { key: this.key, night: a.night }); return s; }); this.still.set(id, made); } return made;
  }
  private now(plan: Plan, a: Act, t: number): Now { const beat = (t - plan.drop) / plan.beat, q = ((beat % 1) + 1) % 1; return { t: t - a.start + chance(plan.acts!.seed) * 3 + 2, life: clamp((t - a.start) / (a.end - a.start)), pulse: Math.exp(-q * 4.6) * (Math.floor(beat) % 2 ? .6 : 1) * (.35 + plan.acts!.energy), beat: beat + 64, loud: a.loud, key: this.key, night: a.night, seed: plan.acts!.seed % 97 }; }

  /** One world turns into another. `x` runs from 0 to 1. Nobody is standing in either of them. */
  private change(plan: Plan, a: Act, b: Act, t: number, x: number) {
    const { c } = this, how = b.into, way = b.way; this.scene(plan, b, t, false, 0, 1, false, t >= b.start); this.keep(); this.scene(plan, a, t, false, 0, 1, false, t < b.start);
    const put = (g: () => void) => { c.save(); g(); c.drawImage(this.spare, 0, 0, W, H); c.restore(); }, shape = (p: Path2D, rim = 0) => { put(() => c.clip(p)); if (rim) { c.lineJoin = "round"; c.strokeStyle = this.key; c.lineWidth = rim * 2; c.stroke(p); c.strokeStyle = "#fff"; c.lineWidth = rim; c.stroke(p); } }, p = new Path2D();
    if (how === "circle") { p.arc(540, 900, 20 + into(x) * 1200 + x * 120, 0, 7); shape(p, 22); }
    else if (how === "heart") { const s = 30 + into(x) * 3300 + x * 260; p.moveTo(540, 900 + s * .52); p.bezierCurveTo(540 - s * .95, 900 - s * .08, 540 - s * .5, 900 - s * .72, 540, 900 - s * .3); p.bezierCurveTo(540 + s * .5, 900 - s * .72, 540 + s * .95, 900 - s * .08, 540, 900 + s * .52); p.closePath(); shape(p, 22); }
    else if (how === "dots") { const n = 120; for (let y = 0; y <= H / n; y++) for (let q = 0; q <= W / n; q++) { const r = clamp(x * 2.1 - (way > 0 ? q : W / n - q) * .045 - y * .045) * n * .74, X = (q + .5) * n, Y = (y + .5) * n; if (r > 1) { p.moveTo(X + r, Y); p.arc(X, Y, r, 0, Math.PI * 2); } } shape(p); }
    else if (how === "stripes") {
      // Three bars run across, and the new place is behind the last one.
      const lean = 260, wide = 190, bar = (e: number) => { const q = new Path2D(), X = (v: number) => (way > 0 ? v : W - v); q.moveTo(X(-lean * 2), 0); q.lineTo(X(e + lean), 0); q.lineTo(X(e - lean), H); q.lineTo(X(-lean * 2), H); q.closePath(); return q; }, e = mix(-lean - wide * 3, W + lean, x); c.fillStyle = "#0b0d18"; c.fill(bar(e + wide * 3)); c.fillStyle = "#fff"; c.fill(bar(e + wide * 2)); c.fillStyle = this.key; c.fill(bar(e + wide)); shape(bar(e));
    } else if (how === "paint") {
      const pour = (e: number) => { const q = new Path2D(), n = 9, w = W / n; q.rect(0, -10, W, Math.max(e * 2900 - 760, 0)); for (let i = 0; i < n; i++) { const l = Math.max(e * 2900 - 760 + (chance(i * 5.1 + b.start) * 700) * Math.min(e * 3, 1), 0); if (l > 0) q.roundRect(i * w - 2, -200, w + 4, l + 200, w / 2); } return q; }; c.fillStyle = this.key; c.fill(pour(Math.min(x + .07, 1.1))); shape(pour(x));
    } else if (how === "swipe") { const e = x * W; c.save(); c.globalCompositeOperation = "copy"; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.canvas, -way * e * this.k, 0); c.restore(); c.drawImage(this.spare, way * (W - e), 0, W, H); }
    else if (how === "zoom") { const late = x >= .5, z = late ? 1 + .55 * (1 - out((x - .5) * 2)) : 1 + .55 * into(x * 2); if (!late) this.keep(); c.save(); c.translate(540, 960); c.scale(z, z); c.drawImage(this.spare, -540, -960, W, H); c.restore(); }
    else if (how === "glitch") {
      const beat = Math.floor(x * 7), n = 16, h = H / n; for (let i = 0; i < n; i++) { const luck = chance(i * 3.7 + beat * 9.1 + b.start), dx = (luck - .5) * 420 * (1 - Math.abs(x - .5) * 1.6), fresh = chance(i * 7.3 + b.start) < x * 1.15 - .05; if (fresh) { c.save(); c.beginPath(); c.rect(0, i * h, W, h + 1); c.clip(); for (const o of [-W, 0, W]) c.drawImage(this.spare, dx + o, 0, W, H); c.restore(); } if (luck > .8) { c.save(); c.globalCompositeOperation = "screen"; c.globalAlpha = .65; c.fillStyle = luck > .9 ? "#ff2f7d" : this.key; c.fillRect(0, i * h + h * luck * .4, W, h * .34); c.restore(); } }
    } else put(() => { c.globalAlpha = x; });
  }

  /** `here` is how far they have come in, from 0 to 1. */
  private scene(plan: Plan, a: Act, t: number, who = true, dark = 0, here = 1, going = false, showWords = true) {
    const { c } = this, P = PLACE[a.place], cam = this.camera(plan, a, t), n = this.now(plan, a, t);
    P.layers.forEach((l, i) => { this.view(cam, l.depth); const img = this.layers(a)[i]; if (l.run) { const x = -((n.t * l.run) % 1480) - SIDE; for (let q = 0; q < 3; q++) if (x + q * 1480 < W + SIDE) c.drawImage(img, x + q * 1480, 0, 1481, H); } else c.drawImage(img, -SIDE, 0, W + SIDE * 2, H); });
    this.view(cam, .5); c.save(); P.live?.(c, n); c.restore();
    // Sadness takes the colour out of the world, but not out of them.
    if (a.mood === "sad") { this.reset(); c.globalCompositeOperation = "saturation"; c.globalAlpha = .42 * clamp((t - a.start) / 1.1); c.fillStyle = "#7d8290"; c.fillRect(0, 0, W, H); this.reset(); }
    this.view(cam, .6); air(c, a.weather, n, false); if (dark) { this.reset(); c.fillStyle = `rgba(3,4,10,${.94 * dark})`; c.fillRect(0, 0, W, H); }
    const said = showWords && plan.texts.find((x) => !x.hidden && x.world && t >= x.start && t < x.end), act = this.actor(a, t), p = act ? this.hold(a, act, t, plan) : null, low = !!said && !!p && a.near && a.frame === "close" && p.y - p.size < 620;
    if (said && !low) { this.view(cam, .72); this.words(said, t, plan, a, p ? Math.min(p.y - p.size + 12, 800) : 760, 1 + (cam.zoom - 1) * .8); }
    if (who && act && p && here > .01) this.person(plan, a, act, { ...p, dark }, cam, t, here, going);
    this.view(cam, 1.15); c.save(); if (!dark) { P.front?.(c, n); air(c, a.weather, n, true); } c.restore(); if (said && low) { this.view(cam, .9); this.words(said, t, plan, a, 1580, 1 + (cam.zoom - 1) * .93); } this.reset();
  }

  /** Which picture is up: the calm one until the word that changes their face. */
  private actor(a: Act, t: number): Actor | null { return (a.calm !== undefined && t < a.turn ? this.troupe.get(a.calm) : null) ?? this.troupe.get(a.pose); }
  /** Where they stand and how large. Every picture is matched by the size of the head, so they never grow or shrink between scenes. */
  private hold(a: Act, act: Actor | null, t: number, plan: Plan): Held {
    const P = PLACE[a.place], B = act?.face.body ?? { x: 0, y: 0, w: 1, h: 1 }, head = act ? Math.max(act.face.neck - B.y, B.h * .12) : 1, by = (want: number) => want / head * B.h, floor = P.floor ?? 1560;
    if (act?.intact) {
      const size = Math.min(a.near ? 1150 : 1000, 850 / B.w * B.h);
      return { x: 540, y: Math.min(floor + 20, 1570), size };
    }
    if (a.frame === "ride") { const s = Math.min(850 / B.w * B.h, 1000); return { x: 540 - a.way * 8 + Math.sin(t * .9) * 18, y: floor + 118, size: s }; }
    if (a.frame === "card") return { x: 540, y: 1560, size: Math.min(860, 820 / B.w * B.h) };
    if (a.frame === "close") {
      // Cups, hands and caps stay on the screen even when the camera is closest. Both faces of a scene share one size and one height, so changing between them doesn't jump.
      const widest = 2 * ((W / 2 - (a.near ? 0 : 22)) / PUSH[a.move] - (a.move === "left" || a.move === "right" ? 34 : 4)), both = [act, this.troupe.get(a.pose), a.calm !== undefined ? this.troupe.get(a.calm) : null].filter((x): x is Actor => !!x && !x.intact).map((x) => { const b = x.face.body, h = Math.max(x.face.neck - b.y, b.h * .12); return { h, w: b.w }; });
      const tall = Math.min(a.near ? 960 : 850, ...both.map((x) => widest / x.w * x.h)), neck = a.near ? 1440 : 1510, s = by(tall), y = neck + (B.y + B.h - (act?.face.neck ?? 0)) / B.h * s, spare = Math.max(widest / 2 - B.w / B.h * s / 2, 0);
      return { x: 540 + clamp(a.way * (a.near ? 10 : 22) - ((act?.face.head.x ?? 0) - B.x - B.w / 2) / B.h * s * .5, -spare, spare), y, size: s, below: Math.max(2060 - y, 0) };
    }
    const s = Math.min(by(a.near ? 345 : 258), a.near ? 1420 : 1060, 1010 / B.w * B.h); return { x: 540 + a.way * 26, y: a.near ? floor + 60 + Math.max(s - 1000, 0) * .85 : P.floor ? floor + 26 : 1500, size: s };
  }

  private person(plan: Plan, a: Act, act: Actor, p: Held, cam: Cam, t: number, here = 1, going = false) {
    const { c, k } = this, P = PLACE[a.place], T = twos(t), E = plan.acts!.energy * (.55 + a.loud * .7), since = t - a.start, D = t - a.turn, beat = (T - plan.drop) / plan.beat, soft = a.does === "sleep" || a.does === "cry" || a.mood === "sad" ? .45 : a.frame === "ride" ? .5 : 1, slow = soft < 1 ? beat / 2 : beat, nod = (1 - Math.cos(slow * Math.PI * 2)) / 2, sway = Math.sin(slow * Math.PI);
    const come = a.into !== "none" || plan.drop ? 1 : spring(since / .42), turned = a.calm !== undefined && D > 0 ? spring(D / .34) : 1, floats = !P.floor && a.frame === "whole", hop = a.does === "jump" ? Math.abs(Math.sin(beat * Math.PI)) * 105 * (.4 + E) : 0, land = a.does === "jump" ? (1 - Math.abs(Math.sin(beat * Math.PI))) ** 6 * .09 : 0;
    const held: Held = { ...p, x: p.x + (chance(Math.floor(T * 12)) - .5) * 1.6, y: p.y + (1 - come) * (a.frame === "close" ? 210 : 130) - hop + (floats ? Math.sin(T * 1.5) * 26 : 0) + (a.frame === "ride" ? Math.sin(T * 31) * 2.6 - Math.max(0, Math.sin(T * 4.1)) ** 9 * 13 : 0),
      bob: nod * 17 * E * soft * (a.frame === "close" ? 1.7 : 1), tilt: sway * .052 * E * soft + (a.does === "sing" ? Math.sin(T * 3.1) * .03 : 0), lean: sway * (a.frame === "close" ? 24 : 15) * E * soft, breath: 5 + Math.sin(T * 2.4) * 5, turn: (floats ? Math.sin(T * .9) * .05 : 0) + (a.frame === "ride" ? Math.sin(T * 1.6) * .008 : 0), squash: (1 - come) * -.1 + (turned < 1 || (D > 0 && D < .34) ? (1 - turned) * .11 : 0) + land + nod * .012 * E,
      tint: P.tint, rim: P.rim, side: P.side, blink: blinkAt(T, plan.acts!.seed + a.pose), mouth: plan.acts!.lips && a.does !== "sleep" && a.does !== "mad" ? mouthAt(plan, T) : 0 };
    // Keep the complete pose inside the camera even at the peak of a push-in.
    if (act.intact || (a.frame !== "close" && !a.near) || a.frame === "ride" || a.frame === "card") {
      const body = act.face.body;
      const halfWidth = (W / 2 - 60) / cam.zoom;
      const center = W / 2 + cam.x;
      const size = Math.min(held.size, halfWidth * 2 * body.h / body.w);
      const radius = size * body.w / body.h / 2;
      held.size = size;
      held.x = clamp(held.x, center - halfWidth + radius, center + halfWidth - radius);
      held.y = Math.min(held.y, H * .55 + cam.y + (H * .45 - 60) / cam.zoom);
      p = { ...p, x: held.x, size, y: held.y + hop };
    }
    // Coming and going: a close-up ducks below the picture, wheels drive through, and anybody else pops up on the spot.
    if (here !== 1) { if (a.frame === "close") held.y += (1 - here) * (held.size + 80); else if (a.frame === "ride" && !act.intact) { const dx = (1 - here) * (going ? 1250 : -1250); held.x += dx; p = { ...p, x: p.x + dx }; } else { held.size *= here; p = { ...p, size: p.size * here }; } }
    // From the page into pixels, through the camera.
    this.view(cam, 1); const m = c.getTransform(), S = (q: Held): Held => ({ ...q, x: q.x * m.a + m.e, y: q.y * m.a + m.f, size: q.size * m.a, bob: (q.bob ?? 0) * m.a, lean: (q.lean ?? 0) * m.a, breath: (q.breath ?? 0) * m.a, below: (q.below ?? 0) * m.a });
    if (P.floor && a.frame !== "close" && a.frame !== "card") { const w = act.face.body.w / act.face.body.h * p.size * (a.frame === "ride" ? .5 : .46), q = 1 - hop / 260; c.save(); c.translate(p.x, p.y - 8); c.scale(1, .13); c.fillStyle = "#04040f"; for (const [r, o] of [[1.12, .2], [.95, .28], [.75, .3]]) { c.globalAlpha = o * q; c.beginPath(); c.arc(0, 0, w * r * q, 0, 7); c.fill(); } c.restore(); }
    if (a.frame === "card") { const B = act.face.body, w = B.w / B.h * p.size; c.save(); c.translate(held.x, held.y - p.size / 2); c.rotate((held.tilt ?? 0) * .6); c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 50 * k; c.beginPath(); c.roundRect(-w / 2 - 20, -p.size / 2 - 20, w + 40, p.size + 40, 40); c.fill(); c.shadowBlur = 0; c.beginPath(); c.roundRect(-w / 2, -p.size / 2, w, p.size, 26); c.clip(); c.drawImage(act.img, -w / 2, -p.size / 2, w, p.size); c.restore(); return; }
    const q = S(held); this.reset(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.puppet.draw(act, q), 0, 0); if (act.wheels.length) drawSpin(c, act, q, T); drawBits(c, act, q, T, plan, a); this.reset();
  }

  /** Sung words, made out of whatever the place would make them out of, standing behind the character. */
  private words(x: Text, t: number, plan: Plan, a: Act, foot: number, zoom: number) {
    const { c, k } = this, P = PLACE[a.place], L = this.look, own = L.font !== "auto", F = LETTERS[P.made], since = t - (x.cue ?? x.start), gone = clamp((x.end - t) / .12), how = x.how ?? "words", gap = x.gap ?? .3, big = how === "big", all = (L.caps === "auto" ? (F.caps && !own ? x.text.toUpperCase() : own ? cased(x.text, L, true) : x.text) : cased(x.text, L, false)).split(/\s+/), colour = L.color === "#ffffff" ? P.colour : L.color;
    const at = big ? (x.wordStarts ? Math.max(0, x.wordStarts.findLastIndex(at => at <= since)) : Math.min(Math.floor(since / gap), all.length - 1)) : 0, words = big ? [all[at]] : all, css = own ? face(L, "song", true).font : (px: number) => F.font.replace("1px", `${px}px`), scale = own ? 1 : F.size, font = (px: number) => { c.font = css(px); c.letterSpacing = `${L.letter * px}px`; };
    // As large as fits in the room above their head, on no more than three lines.
    const top = 1056 - 756 / zoom, most = 930 / zoom, room = Math.min(foot - top, 430), lh = own ? L.line * .9 : F.line * (L.line / 1.2); let good = 0, best: { size: number; lines: string[] } = { size: 0, lines: [words.join(" ")] }; font(100);
    for (let n = 1; n <= Math.min(words.length, 4); n++) { const total = c.measureText(words.join(" ")).width / n, lines: string[] = []; let line = ""; for (const w of words) { const next = line ? `${line} ${w}` : w; if (line && lines.length < n - 1 && c.measureText(next).width > total * 1.1) { lines.push(line); line = w; } else line = next; } lines.push(line); const wides = lines.map((l) => c.measureText(l).width), lone = Math.min(...wides) < Math.max(...wides) * .34 ? .7 : 1, size = Math.min(most / Math.max(...lines.map((l) => c.measureText(l).width)) * 100, room / lines.length / lh, 250 * scale); const worth = size * (1 - n * .07) * lone; if (worth > good) { good = worth; best = { size, lines }; } }
    const size = best.size * Math.min(L.size, 1.5); font(size); c.save(); c.textBaseline = "alphabetic"; c.textAlign = "left"; c.lineJoin = c.lineCap = "round"; const tall = best.lines.length * size * lh, y0 = clamp(foot - tall / 2 - 10 + L.height * H, top + tall / 2, 1540), cx = 540; c.translate(cx, y0); if (P.made === "paint" && !own) c.rotate(-.045); let i = big ? at : 0;
    best.lines.forEach((line, j) => {
      const width = c.measureText(line).width; let px = L.align === "left" ? -most / 2 : L.align === "right" ? most / 2 - width : -width / 2; const y = (j + .5) * size * lh - tall / 2 + size * .34;
      for (const w of line.split(" ")) {
        const n = i++, d = since - (how === "line" ? j * .09 : x.wordStarts?.[n] ?? n * gap), on = out(d / .16), wide = c.measureText(w).width, full = c.measureText(w + " ").width; c.save(); c.globalAlpha = gone;
        if (d < 0 && P.made !== "neon" && how !== "fill") { c.restore(); px += full; continue; }
        const pop = d < 0 ? 1 : 1 + .26 * (1 - on), wob = P.made === "air" ? Math.sin(t * 1.8 + n) * 7 : 0; c.translate(px + wide / 2, y - size * .3 + wob + (P.made === "neon" ? 0 : (1 - on) * 34)); c.scale(pop, pop); if (P.made === "paint" || P.made === "ink") c.rotate((chance(n + x.start) - .5) * .05); c.translate(-wide / 2, size * .3); this.letter(c, w, P.made, colour, size, d, k, n, t); c.restore(); px += full;
      }
    });
    c.restore(); c.letterSpacing = "0px";
  }
  private letter(c: C, w: string, made: Made, colour: string, size: number, d: number, k: number, n: number, t: number) {
    const L = this.look, line = (width: number, col: string) => { c.lineWidth = width; c.strokeStyle = col; c.strokeText(w, 0, 0); }, fill = (col: string | CanvasPattern) => { c.fillStyle = col; c.fillText(w, 0, 0); }, shine = (col: string, blur: number) => { c.shadowColor = col; c.shadowBlur = blur * k; }, none = () => { c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0; };
    if (made === "neon") {
      // Glass tubes: dull until they are sung, with a stutter as they come on.
      const lit = d < 0 ? 0 : d < .05 ? 1 : d < .09 ? .25 : 1; c.save(); c.translate(3, 6); line(size * .05, "rgba(4,6,20,.5)"); c.restore(); if (lit < 1) { line(size * .036, "rgba(214,222,255,.3)"); fill("rgba(214,222,255,.3)"); } if (lit) { c.globalAlpha *= lit; shine(colour, 54); line(size * .062, colour); shine(colour, 24); line(size * .05, colour); none(); line(size * .02, "#fff"); fill("#fff"); }
    } else if (made === "paint") { c.save(); c.translate(size * .045, size * .05); line(size * .07, "#161a36"); fill("#161a36"); c.restore(); line(size * .05, "#161a36"); fill(colour); c.fillStyle = colour; const wide = c.measureText(w).width; for (let i = 0; i < Math.min(w.length, 4); i++) { const l = chance(n * 7 + i) * size * .42 * clamp((d - .1) / .6); if (l > 4) { c.beginPath(); c.roundRect(wide * (.12 + chance(n + i * 3) * .76), -size * .05, size * .034, l + size * .05, size * .017); c.fill(); } }
    } else if (made === "bulbs") { if (!this.dots) { const q = Math.max(Math.round(17 * k), 6), s = sheet(q, q), g = s.getContext("2d")!; g.fillStyle = "#fff"; g.beginPath(); g.arc(q / 2, q / 2, q * .39, 0, 7); g.fill(); this.dots = c.createPattern(s, "repeat"); this.dots?.setTransform(new DOMMatrix().scale(1 / k)); } line(size * .07, "#0c0722"); fill("#8d62c9"); shine("#ff9be0", 46); fill(this.dots ?? colour); none(); c.globalCompositeOperation = "source-atop"; if (colour !== "#fff6d8") { c.globalAlpha *= .5; fill(colour); }
    } else if (made === "air") { c.shadowOffsetY = 10 * k; shine("rgba(20,50,110,.55)", 34); fill(colour); fill(colour); none();
    } else if (made === "ink") { c.shadowOffsetY = 6 * k; shine("rgba(70,10,40,.6)", 30); fill(colour); fill(colour); none();
    } else { shine("rgba(0,0,10,.75)", 36 * (.4 + L.shadow)); fill(colour); none(); c.globalAlpha *= .55; shine(colour, 40); fill(colour); none(); }
  }

  // ---------- the way in and the way out ----------
  private frame(kind: "wakes" | "player", grow: number, squeeze = 0): { path: () => void; x: number; y: number; r: number; low: number; round: boolean } {
    const { c } = this, g = grow ** 2.2; if (kind === "wakes") { const r = BASE.r * (1 - squeeze) + g * 1150; return { path: () => c.arc(BASE.x, BASE.y, r, 0, Math.PI * 2, true), x: BASE.x, y: BASE.y, r, low: BASE.y + r, round: true }; }
    const w = COVER.s * (1 - squeeze) + g * 1100, h = COVER.s * (1 - squeeze) + g * 1900, y = mix(COVER.y, 960, g); return { path: () => c.roundRect(COVER.x - w / 2, y - h / 2, w, h, 34), x: COVER.x, y, r: w / 2, low: y + h / 2, round: false };
  }
  /** The picture in its frame. `grow` is 0 in the frame and 1 when the scene has taken over the screen. */
  private portrait(plan: Plan, a: Act, t: number, grow: number, s: { awake: number; lit: number; squeeze: number; close: boolean; still: boolean }) {
    const { c } = this, A = plan.acts!, kind = A.open === "player" ? "player" : "wakes", me = this.troupe.get(A.face), T = twos(t), f = this.frame(kind, grow, s.squeeze), back = kind === "wakes" ? "#0b0c10" : "#0b0a14", pose = this.cast[A.face];
    if (grow > 0) this.scene(plan, a, t, false); this.reset(); c.save(); c.globalAlpha = 1 - both(grow * 2.4); c.fillStyle = pose?.frame === "card" ? "#20242c" : pose?.back ?? "#555"; c.fillRect(0, 0, W, H); c.restore();
    c.fillStyle = back; c.beginPath(); c.rect(0, 0, W, H); f.path(); c.fill("evenodd"); if (kind === "player") { c.save(); c.beginPath(); c.rect(0, 0, W, H); f.path(); c.clip("evenodd"); glow(c, 540, 780, 1000, this.key, .42); c.restore(); }
    const beat = (T - plan.drop) / plan.beat, pulse = Math.exp(-((((t - plan.drop) / plan.beat) % 1 + 1) % 1) * 5) * s.awake, fades = 1 - clamp(grow * 3);
    if (kind === "wakes") { c.lineCap = "round"; const r = f.r + 26 + pulse * 7; c.globalAlpha = clamp(1.4 - grow * 1.6); c.strokeStyle = "#333844"; c.lineWidth = 9; c.beginPath(); c.arc(f.x, f.y, r, 0, 7); c.stroke(); if (s.lit > 0) { const g = c.createLinearGradient(f.x - r, f.y + r, f.x + r, f.y - r); g.addColorStop(0, this.key); g.addColorStop(.55, "#ff7fc4"); g.addColorStop(1, "#ffd76a"); c.strokeStyle = g; c.lineWidth = 13; c.beginPath(); c.arc(f.x, f.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.lit); c.stroke(); } c.globalAlpha = fades; for (let i = 0; i < 17; i++) { const q = Math.abs(i - 8) / 9, h = 10 + s.awake * (1 - q * q) * (24 + 104 * Math.abs(Math.sin(T * 7.3 + i * 1.9) * Math.sin(T * 4.1 + i * .8)) + pulse * 44); c.fillStyle = s.awake > .02 ? this.key : "#333844"; c.beginPath(); c.roundRect(540 + (i - 8) * 27 - 6, 1505 - h / 2, 12, h, 6); c.fill(); } c.globalAlpha = 1; }
    else if (fades > 0) this.controls(plan, t, s.lit, fades);
    if (!me) return; const B = me.face.body, card = pose?.frame === "card", box = kind === "wakes" ? BASE.r : COVER.s / 2, fit = card ? Math.max(box * 2 / B.w * B.h, box * 2) : pose?.frame === "close" ? Math.min(box * 1.93, box * 1.98 / B.w * B.h) : box * 1.8, inside: Held = { x: f.x - (pose?.frame === "close" ? ((me.face.head.x - B.x) / B.w - .5) * B.w / B.h * fit * .35 : 0), y: (kind === "wakes" ? BASE.y : COVER.y) + box * (1 - s.squeeze) + (pose?.frame === "close" || card ? 5 : -box * .1), size: fit * (1 - s.squeeze * .6) };
    const then = this.hold(a, this.actor(a, s.close ? a.end - .01 : Math.max(t, a.start)), t, plan), g = grow ** 1.5, now: Held = { x: mix(inside.x, then.x, g), y: mix(inside.y, then.y + (a.frame === "close" ? 0 : 60), g), size: mix(inside.size, a.frame === "close" ? then.size : Math.min(then.size, inside.size * 1.9), g) }, k = this.k;
    const nod = (1 - Math.cos(beat * Math.PI * 2)) / 2 * s.awake; Object.assign(now, { bob: nod * 15 * k, tilt: Math.sin(beat * Math.PI) * .05 * s.awake, lean: Math.sin(beat * Math.PI) * 9 * s.awake * k, breath: s.awake * (3 + Math.sin(T * 2.4) * 3) * k, blink: s.still ? 0 : this.wake(plan, T, s.close), squash: s.squeeze * .5, side: 1, rim: [1, 1, 1], tint: [1, 1, 1] }); if (pose?.frame === "close") now.y = Math.max(now.y, Math.min(f.low + 4, 1980)); now.x *= k; now.y *= k; now.size *= k;
    // They stay behind the frame until they jump. Then their head and shoulders come out over it.
    c.save(); if (grow < 1) { c.beginPath(); if (grow > .02) { const low = f.y + f.r * .2; if (f.round) { c.moveTo(0, -400); c.lineTo(0, low); c.lineTo(W, low); c.lineTo(W, -400); c.closePath(); } else c.rect(0, -400, W, low + 400); c.moveTo(f.x + f.r, f.y); } f.path(); c.clip(); }
    if (card) { const w = B.w / B.h * now.size / k; c.drawImage(me.img, now.x / k - w / 2, (now.y - now.size) / k, w, now.size / k); } else { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.puppet.draw(me, now), 0, 0); if (s.awake > .3) drawBits(c, me, now, T, plan, { start: plan.turn, turn: 0 }); } c.restore(); this.reset();
  }
  /** Two slow blinks as they come to life. */
  private wake(plan: Plan, t: number, close: boolean) { const at = close ? [plan.endingAt + 1.1] : [plan.turn * .78, plan.turn * .78 + .34, plan.turn + .55]; return clamp(Math.max(...at.map((x) => 1 - Math.abs(t - x) / .14)) * 1.5); }
  private controls(plan: Plan, t: number, playing: number, a: number) {
    const { c } = this, x = COVER.x - COVER.s / 2, w = COVER.s, y = COVER.y + COVER.s / 2, on = playing > .5; c.save(); c.globalAlpha = a; c.fillStyle = "#fff"; c.textBaseline = "middle"; c.textAlign = "left"; c.font = `700 50px "Archivo Variable"`; let name = plan.acts!.title.replace(/[_]+/g, " ").replace(/\s*[([].*?(official|video|audio|lyric).*?[)\]]/gi, "").trim(); while (c.measureText(name).width > w - 90 && name.length > 4) name = `${name.replace(/…$/, "").slice(0, -1).trimEnd()}…`; c.fillText(name, x, y + 74); c.fillStyle = on ? "#ff5f92" : "#ffffff70"; heart(c, x + w - 24, y + 76, 50); c.fill();
    const q = .28 + (on ? clamp((t - plan.turn) / 60) : 0); c.fillStyle = "#ffffff38"; c.beginPath(); c.roundRect(x, y + 142, w, 9, 5); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.roundRect(x, y + 142, w * q, 9, 5); c.fill(); c.beginPath(); c.arc(x + w * q, y + 146, 14, 0, 7); c.fill();
    const Y = y + 258, press = Math.exp(-(((t - plan.turn) / .09) ** 2)); c.save(); c.translate(540, Y); c.scale(1 - press * .16, 1 - press * .16); c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fill(); c.fillStyle = "#0b0a14"; if (on) { c.fillRect(-20, -24, 14, 48); c.fillRect(6, -24, 14, 48); } else { c.beginPath(); c.moveTo(-15, -28); c.lineTo(31, 0); c.lineTo(-15, 28); c.fill(); } c.restore(); c.fillStyle = "#fff"; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(540 + d * 150, Y - 25); c.lineTo(540 + d * 188, Y); c.lineTo(540 + d * 150, Y + 25); c.fill(); c.fillRect(540 + d * 192 - 4, Y - 25, 8, 50); } c.restore();
  }
  private begin(plan: Plan, t: number) {
    const A = plan.acts!, a = A.list[0], { drop } = plan, turn = plan.turn || drop * .5;
    if (A.open === "lights") { const near = (x: number) => Math.abs(t - x) < .035, flick = near(turn) || near(turn + .13) || near(drop - .3) ? .45 : 1; this.scene(plan, { ...a, into: "none", start: 0, turn: a.turn }, t, true, flick); return; }
    const jump = into(clamp((t - drop + .42) / .42)), wind = both(clamp((t - drop + .72) / .26)) * (1 - clamp((t - drop + .42) / .1)); this.portrait(plan, a, t, jump, { awake: clamp((t - turn) / .3), lit: A.open === "player" ? (t > turn ? 1 : 0) : both((t - turn) / Math.max(drop - turn - .5, .4)), squeeze: wind * .08, close: false, still: t < .3 });
  }
  private finish(plan: Plan, t: number) {
    const A = plan.acts!, a = A.list.at(-1)!, q = t - plan.endingAt, left = plan.duration - t;
    if (A.open === "lights") { this.scene(plan, { ...a, end: plan.duration + .01, turn: Math.min(a.turn, plan.endingAt) }, t, true, both(q / .7)); return; }
    // The picture goes back where it came from and holds still, ready to begin again.
    const calm = clamp((left - .3) / .4); this.portrait(plan, a, t, 1 - both(q / .5), { awake: Math.min(clamp(q / .2), calm), lit: A.open === "player" ? (left > .35 ? 1 : 0) : calm, squeeze: q > .5 ? Math.sin(clamp((q - .5) / .3) * Math.PI) * .035 : 0, close: true, still: left < .35 });
  }
}
