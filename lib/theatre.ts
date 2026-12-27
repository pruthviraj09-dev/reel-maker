import type { Act } from "./cast.ts";
import type { Plan, Text } from "./director.ts";
import { cased, face, type Lettering } from "./lettering.ts";
import { LANDS, landOf, roadside, STRIP, type LandId } from "./lands.ts";
import { air, chance, glow, H, heart, PLACE, SIDE, W, type Made, type Now, type Place } from "./places.ts";
import { clamp, Puppet, reach, sheet, type Actor, type Held, type Troupe } from "./puppet.ts";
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
/** Splits a word into the letters somebody would see, in any script. */
const lettersOf = (w: string) => (typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(w)].map((x) => x.segment) : [...w]);
/** A single swing: up to 1 at `at`, then back. */
const bump = (t: number, at: number, wide: number) => Math.exp(-(((t - at) / wide) ** 2));
/** What a trick adds to the way they stand. */
type Moves = { dx: number; dy: number; turn: number; squash: number; kick: number; wide: number; grow: number; easy: number; free: boolean; swirl: number };
/** Tricks that need one body that can bend. Two people in one picture leave them out. */
const GRIPS = new Set(["lean", "kick", "catch"]);
type Spot = { w: string; n: number; x: number; y: number; wide: number; tall: number; size: number };
/** Words set out on the page and ready to be drawn. */
type Layout = { spots: Spot[]; font: string; spacing: string; size: number; turn: number; cx: number; cy: number; made: Made; colour: string; left: number; right: number; top: number; low: number;
  /** How high they would stand if they could stretch. */
  reach: number };
/** Where a trick wants the words: how wide, how high and standing on what. */
type Room = { cx?: number; most?: number; room?: number; lines?: number; stand?: number; skip?: number; big?: number; reach?: number };
/** The curtain is pulled for this long before and after the change. */
const PULL = { before: .34, after: .5 };
/** How far up they get before the last jump. */
const PHONE_UP = 190;
const PHONE = { x: 540, y: 1262, w: 550, h: 990 };
const BASE = { x: 540, y: 985, r: 315 }, COVER = { x: 540, y: 930, s: 620 };

/** The little marks around them float by themselves and jump on the beat. */
export function drawBits(c: C, act: Actor, q: Held, t: number, plan: Plan, a: { start: number; turn: number; calm?: number }) {
  const s = q.size / act.face.body.h, beat = ((((t - plan.drop) / plan.beat) % 1) + 1) % 1; if (q.dark) return;
  act.bits.forEach((b, i) => { const [x, y] = Puppet.point(act, q, b.x + b.w / 2, b.y + b.h / 2), from = a.calm !== undefined ? a.turn : a.start, show = spring((t - from - .08 - i * .07) / .4), z = s * show * (1 + Math.exp(-beat * 5) * .16); if (show <= 0) return; c.save(); c.translate(x + Math.sin(t * 2.1 + i * 2) * 9 * s, y + Math.cos(t * 1.7 + i) * 13 * s); c.rotate(Math.sin(t * 2.3 + i * 1.6) * .14); c.drawImage(b.img, -b.w * z / 2, -b.h * z / 2, b.w * z, b.h * z); c.restore(); });
}
let spun: HTMLCanvasElement | null = null;
/** Turns the wheels, behind whatever is in front of them. */
export function drawSpin(c: C, act: Actor, q: Held, t: number) {
  const s = q.size / act.face.body.h; for (const w of act.wheels) {
    const [x, y] = Puppet.point(act, q, w.x, w.y), r = w.r * s, n = Math.max(Math.ceil(r * 2), 2); spun ??= document.createElement("canvas"); spun.width = spun.height = n; const g = spun.getContext("2d")!; g.translate(n / 2, n / 2); g.globalAlpha = .34; g.fillStyle = "#10121c"; g.beginPath(); g.arc(0, 0, r * .76, 0, 7); g.arc(0, 0, r * .17, 0, 7, true); g.fill(); g.globalAlpha = .2; g.fillStyle = "#e8eefc"; for (let i = 0; i < 7; i++) { const a = t * 17 + i / 7 * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * .74, a, a + .34); g.fill(); }
    if (w.open) { g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.imageSmoothingQuality = "high"; g.drawImage(w.open, -r, -r, r * 2, r * 2); } c.save(); c.translate(x, y); c.rotate(q.turn ?? 0); if (q.flip) c.scale(-1, 1); c.drawImage(spun, -n / 2, -n / 2); c.restore();
  }
}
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
    this.cross = A.ride ? this.crossing(L, t) : null; if (t < drop) this.begin(plan, t); else if (plan.outro && t >= endingAt) this.finish(plan, t);
    else {
      let i = 0; while (i < L.length - 1 && t >= L[i + 1].start) i++; const a = L[i], since = t - a.start, before = L[i - 1];
      // Only the world is wiped, faded or torn. The character leaves whole and arrives whole, so nobody is ever seen through or cut in half.
      const next = L[i + 1], left = a.end - t;
      const pulls = next?.into === "pull" && left < PULL.before && this.actor(next, next.start) ? { a, b: next, x: PULL.before - left } : a.into === "pull" && before && since < PULL.after && this.actor(a, a.start) ? { a: before, b: a, x: PULL.before + since } : null; if (pulls) { this.pull(plan, pulls.a, pulls.b, t, pulls.x / (PULL.before + PULL.after)); return this.canvas; }
      const moves = (x?: Act) => !!x && x.into !== "none" && x.into !== "pull" && x.into !== "cut" && x.into !== "flash", brisk = clamp((a.end - a.start) / 1.6, .5, 1), go = moves(next) && this.actor(next, next.start) ? clamp((.32 * brisk - left) / (.15 * brisk)) : next?.into === "pull" ? clamp((PULL.before + .2 - left) / .17) : 0, come = moves(a) && since < .63 ? (a.frame === "ride" ? out(since / .4) : lift(spring((since - .03) / .6))) : 1;
      if (go && moves(next) && left < .17 * brisk) this.change(plan, a, next, t, both(1 - left / (.17 * brisk) * .8)); else if (moves(a) && before && since < .05) this.change(plan, before, a, t, both(.8 + since / .05 * .2)); else this.scene(plan, a, t, true, 0, go ? 1 - go : come, !!go);
      const white = next?.into === "flash" && left < .07 ? 1 - left / .07 : a.into === "flash" ? 1 - out(since / .3) : 0; if (white > 0) { this.c.fillStyle = `rgba(255,255,255,${.95 * white})`; this.c.fillRect(0, 0, W, H); }
    }
    return this.canvas;
  }
  /** Which country the long ride is in, and how far the next one has come. */
  private cross: { from: LandId; to: LandId; x: number; t: number } | null = null;
  private crossing(L: Act[], t: number) { let from = landOf(L[0].place); for (let i = 1; i < L.length; i++) { const to = landOf(L[i].place), at = L[i].start; if (to === from) continue; if (t < at - .4) break; if (t < at + .7) return { from, to, x: clamp((t - at + .4) / 1.1), t: at }; from = to; } return { from, to: from, x: 0, t: 0 }; }
  /** The ground, the light and the lettering where a scene happens. */
  private place(a: Act): Place { const q = this.cross; if (!q) return PLACE[a.place]; const A = roadside(q.from), B = roadside(q.to), m = (x: [number, number, number], y: [number, number, number]) => x.map((v, i) => mix(v, y[i], q.x)) as [number, number, number]; return { ...roadside(landOf(a.place)), tint: m(A.tint, B.tint), rim: m(A.rim, B.rim) }; }
  private key = "#5bb8ef"; private cast!: Pose[]; private troupe!: Troupe; private look!: Lettering;
  private reset() { this.c.setTransform(this.k, 0, 0, this.k, 0, 0); this.c.globalAlpha = 1; this.c.globalCompositeOperation = "source-over"; this.c.filter = "none"; }
  private keep() { const g = this.spare.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.canvas, 0, 0); }
  private view(cam: Cam, depth: number) { const { c, k } = this, z = 1 + (cam.zoom - 1) * (.3 + .7 * depth); c.setTransform(k * z, 0, 0, k * z, k * (W / 2 * (1 - z) - cam.x * depth * z), k * (H * .55 * (1 - z) - cam.y * depth * z)); }

  private camera(plan: Plan, a: Act, t: number): Cam {
    const S = a.stunt, worded = !!S && S.kind !== "knock" && S.kind !== "outfit", jolt = S && S.kind !== "lean" && S.kind !== "outfit" ? (S.hits ?? [S.at]).reduce((n, at, i, all) => { const d = t - at; return d > 0 ? n + Math.sin(d * 58) * Math.exp(-d * 11) * (S.kind === "smash" ? 26 : S.kind === "kick" ? 18 : S.kind === "knock" ? (i === all.length - 1 ? 22 : 11) : 7) : n; }, 0) : 0;
    if (plan.acts!.ride) { const beat = (((t - plan.drop) % plan.beat) + plan.beat) % plan.beat; return { zoom: 1.08 + Math.sin(t * .55) * .035 + Math.exp(-beat * 9) * .01 * plan.acts!.energy, x: Math.sin(t * .8) * 16 * plan.hand + jolt, y: Math.sin(t * 1.7 + 1) * 7 * plan.hand + jolt * .5 }; }
    const life = both((t - a.start) / (a.end - a.start)) * .35 + clamp((t - a.start) / (a.end - a.start)) * .65, hand = plan.hand, E = plan.acts!.energy, wide = (worded ? mix(1.04, 1.1, life) : { in: mix(1.05, 1.2, life), out: mix(1.22, 1.06, life), left: 1.12, right: 1.12, up: mix(1.16, 1.1, life) }[a.move]);
    const D = t - a.turn, beat = (((t - plan.drop) % plan.beat) + plan.beat) % plan.beat;
    return { zoom: Math.max(1.02, wide * (1 + (D > 0 ? Math.exp(-D * 9) * .05 : 0) + Math.exp(-beat * 9) * .014 * E * (.4 + a.loud))), x: (worded ? 0 : { left: mix(52, -52, life), right: mix(-52, 52, life), in: 0, out: 0, up: 0 }[a.move]) + jolt + Math.sin(t * 1.3) * 9 * hand + Math.sin(t * 3.1) * 3 * hand, y: jolt * .5 + (a.move === "up" && !worded ? mix(34, -20, life) : 0) + Math.sin(t * 1.7 + 1) * 7 * hand };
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
    const { c } = this, P = this.place(a), cam = this.camera(plan, a, t), n = this.now(plan, a, t);
    if (this.cross) this.country(plan, a, t, cam, n); else {
      P.layers.forEach((l, i) => { this.view(cam, l.depth); const img = this.layers(a)[i]; if (l.run) { const x = -((n.t * l.run) % 1480) - SIDE; for (let q = 0; q < 3; q++) if (x + q * 1480 < W + SIDE) c.drawImage(img, x + q * 1480, 0, 1481, H); } else c.drawImage(img, -SIDE, 0, W + SIDE * 2, H); });
      this.view(cam, .5); c.save(); P.live?.(c, n); c.restore();
    }
    // Sadness takes the colour out of the world, but not out of them.
    if (a.mood === "sad") { this.reset(); c.globalCompositeOperation = "saturation"; c.globalAlpha = .42 * clamp((t - a.start) / 1.1); c.fillStyle = "#7d8290"; c.fillRect(0, 0, W, H); this.reset(); }
    const eased = this.cross ? both((t - a.start) / .5) * both((a.end - t) / .3) : 1, rain = (near: boolean) => { c.save(); c.globalAlpha = eased; if (eased > .02) air(c, a.weather, n, near); c.restore(); };
    this.view(cam, .6); rain(false); if (dark) { this.reset(); c.fillStyle = `rgba(3,4,10,${.94 * dark})`; c.fillRect(0, 0, W, H); }
    const said = showWords && plan.texts.find((x) => !x.hidden && x.world && t >= x.start && t < x.end), act = this.actor(a, t), S = a.stunt, trick = said && S && S.kind !== "knock" && S.kind !== "outfit" && !(act?.intact && GRIPS.has(S.kind)) ? S.kind : null, p = act ? this.hold(a, act, t, plan) : null, low = !!said && !trick && !!p && a.near && a.frame === "close" && p.y - p.size < 620;
    const zoom = 1 + (cam.zoom - 1) * .8; let set: Layout | null = null;
    if (said && !low) {
      if (trick && act && p) { this.view(cam, 1); set = this.lay(said, t, a, p.y - p.size, zoom, this.room(a, act, p)); if (trick !== "smash") this.spell(set, said, t, trick === "lean" ? this.nudge(a, set, t) : undefined, trick === "kick" ? (n) => n === S!.word && t > S!.at - .66 : trick === "catch" ? (n) => n === S!.word : undefined); else this.scatter(set, said, t, a, false); }
      else { this.view(cam, .72); this.spell(this.lay(said, t, a, p ? Math.min(p.y - p.size + 12, 800) : 760, zoom), said, t); }
    }
    const body = who && act && p && here > .01 ? this.person(plan, a, act, { ...p, dark }, cam, t, here, going) : null;
    if (set && trick && act && body && said) { this.view(cam, 1); if (trick === "smash") this.scatter(set, said, t, a, true); else if (trick === "kick") this.punt(set, a, act, p!, t); else if (trick === "catch") this.land(set, a, act, body, t, plan); }
    this.view(cam, 1.15); c.save(); if (!dark) { P.front?.(c, n); rain(true); } c.restore(); if (said && low) { this.view(cam, .9); this.spell(this.lay(said, t, a, 1580, 1 + (cam.zoom - 1) * .93), said, t); }
    if (S?.kind === "knock" && body && act && here > .5) { this.view(cam, 1); this.glass(plan, a, act, body, t); } this.reset();
  }

  /** The long ride: one stretch of road rolls into the next, with a soft edge that sweeps past the rider. */
  private country(plan: Plan, a: Act, t: number, cam: Cam, n: Now) {
    const { c, k } = this, q = this.cross!, time = t + 20, one = (id: LandId) => { const L = LANDS[id], made = this.strips(id); this.view(cam, .05); c.drawImage(made[0], -SIDE, 0, W + SIDE * 2, H); L.strips.forEach((l, i) => { this.view(cam, 0); const x = -((time * l.run) % STRIP) - SIDE; for (let j = 0; j < 3; j++) if (x + j * STRIP < W + SIDE) c.drawImage(made[i + 1], x + j * STRIP, 0, STRIP + 1, H); }); this.view(cam, .5); c.save(); L.live?.(c, { ...n, t: time }); c.restore(); };
    if (q.from === q.to) { one(q.from); return; } one(q.to); this.reset(); this.keep(); one(q.from); this.reset();
    const g = this.spare.getContext("2d")!, soft = 760, e = mix(W + 40, -soft - 40, both(q.x)), fade = g.createLinearGradient(e * k, 0, (e + soft) * k, 0); for (let i = 0; i <= 6; i++) fade.addColorStop(i / 6, `rgba(0,0,0,${both(i / 6)})`); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in"; g.fillStyle = fade; g.fillRect(0, 0, this.w, this.h); g.restore(); c.drawImage(this.spare, 0, 0, W, H);
  }
  private strips(id: LandId) { const name = `land|${id}|${this.key}`; let made = this.still.get(name); if (!made) { if (this.still.size > 7) this.still.delete(this.still.keys().next().value!); const L = LANDS[id], paint = (wide: number, off: number, draw: (g: C) => void) => { const s = sheet(wide * this.k, H * this.k), g = s.getContext("2d")!; g.setTransform(this.k, 0, 0, this.k, off * this.k, 0); draw(g); return s; }; made = [paint(W + SIDE * 2, SIDE, (g) => L.sky(g, this.key)), ...L.strips.map((l) => paint(STRIP, 0, (g) => l.draw(g, this.key)))]; this.still.set(name, made); } return made; }

  /** They walk in with the edge of the next place in their hand, and let go once they are where they want to be. */
  private pull(plan: Plan, a: Act, b: Act, t: number, x: number) {
    const { c } = this, d = b.way, act = this.actor(b, Math.max(t, b.start))!, home = this.hold(b, act, t, plan); this.scene(plan, b, t, false, 0, 1, false, t >= b.start); this.keep(); this.scene(plan, a, t, false, 0, 1, false, t < b.start); this.reset();
    const go = clamp(x), ease = go < .22 ? go * go * 1.6 : mix(.0774, 1, 1 - (1 - (go - .22) / .78) ** 1.75), half = act.face.body.w / act.face.body.h * home.size * .42, from = W + half * 1.2 + 40, edge = mix(from, -340, ease), X = (v: number) => (d > 0 ? v : W - v), grip = home.y - home.size * (b.frame === "close" ? .3 : .55), reach = Math.max(edge - half * .5, (d > 0 ? home.x : W - home.x)), held = reach > (d > 0 ? home.x : W - home.x) + 1;
    const line = (o: number) => { const q = new Path2D(), at = (y: number) => X(edge + o + Math.sin(y / 170 + t * 10) * 22 - (held ? 74 : 20) * Math.exp(-(((y - grip) / 260) ** 2)) + Math.max(0, (y - 1300) / 600) * 60); q.moveTo(X(W + 900), -20); q.lineTo(at(-20), -20); for (let y = 0; y <= H + 20; y += 32) q.lineTo(at(y), y); q.lineTo(X(W + 900), H + 20); q.closePath(); return q; }, cloth = line(0);
    c.save(); c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 70 * this.k; c.shadowOffsetX = -d * 20 * this.k; c.fillStyle = "#000"; c.fill(cloth); c.restore(); c.save(); c.clip(cloth); c.drawImage(this.spare, d * Math.max(edge, 0) * .3, 0, W, H);
    // Folds are deepest near the hand and smooth out behind it.
    const loose = 1 - clamp((go - .72) / .28); for (let i = 0; i < 6; i++) { const w = 34 + i * 10, o = 26 + i * 74; c.globalAlpha = (.34 - i * .045) * loose; c.lineWidth = w; c.lineJoin = "round"; c.strokeStyle = "#05060f"; c.stroke(line(o)); c.globalAlpha = (.2 - i * .028) * loose; c.lineWidth = w * .5; c.strokeStyle = "#fff"; c.stroke(line(o + w * .8)); } c.restore(); c.save(); c.globalAlpha = .8 * loose + .2; c.lineWidth = 9; c.strokeStyle = this.key; c.stroke(cloth); c.restore();
    const dx = X(reach) - home.x, tug = held ? 1 : Math.exp(-((go - .55) * 9)); this.person(plan, b, act, home, this.camera(plan, b, t), t, 1, false, { dx, turn: -d * (b.frame === "close" ? .05 : .1) * tug * clamp(go * 5), step: t * 15, stride: b.frame === "whole" && held ? 1 : 0 }); this.reset();
  }

  /** Which picture is up: the calm one until the word that changes their face. */
  private actor(a: Act, t: number): Actor | null { return (a.calm !== undefined && t < a.turn ? this.troupe.get(a.calm) : null) ?? this.troupe.get(a.pose); }
  /** Where they stand and how large. Every picture is matched by the size of the head, so they never grow or shrink between scenes. */
  private hold(a: Act, act: Actor | null, t: number, plan: Plan): Held {
    const p = this.stand(a, act, t, plan), S = a.stunt, body = act?.face.body; if (!S || !body || act?.intact || !plan.texts.some((x) => x.world && !x.hidden && x.start < a.end && x.end > a.start)) return p; const half = body.w / body.h / 2;
    // Tricks with words need somewhere to put the words.
    if (S.kind === "lean") { const size = Math.min(p.size, 1010); return { ...p, size, x: 540 + a.way * (452 - Math.min(size * half, 230)) }; } if (S.kind === "kick") { const size = Math.min(p.size, 960); return { ...p, size, x: 540 - a.way * clamp(385 - size * half, 30, 150) }; }
    if (S.kind === "catch") return a.frame === "whole" ? { ...p, size: p.size * .84, x: 540 + (p.x - 540) * .5 } : { ...p, y: p.y + 150, below: Math.max((p.below ?? 0) - 150, 60) }; return p;
  }
  private stand(a: Act, act: Actor | null, t: number, plan: Plan): Held {
    const P = this.place(a), B = act?.face.body ?? { x: 0, y: 0, w: 1, h: 1 }, head = act ? Math.max(act.face.neck - B.y, B.h * .12) : 1, by = (want: number) => want / head * B.h, floor = P.floor ?? 1560;
    if (act?.intact) {
      // Two people cut off at the waist stand on the lower edge of the screen, like one would.
      if (a.frame === "close") { const size = Math.min(a.near ? 1250 : 1120, 960 / B.w * B.h), y = Math.min(1985, 1280 + size); return { x: 540, y, size, below: 2060 - y }; }
      const size = Math.min(a.near ? 1150 : 1000, 850 / B.w * B.h);
      return { x: 540, y: Math.min(floor + 20, 1570), size };
    }
    if (a.frame === "ride") { const s = Math.min(850 / B.w * B.h, 1000); return { x: 540 - a.way * 8 + Math.sin(t * .9) * 18, y: floor + 118, size: s }; }
    if (a.frame === "card") return { x: 540, y: 1560, size: Math.min(860, 820 / B.w * B.h) };
    if (a.frame === "close") {
      // Cups, hands and caps stay on the screen even when the camera is closest. Both faces of a scene share one size and one height, so changing between them doesn't jump.
      const widest = 2 * ((W / 2 - (a.near ? 0 : 22)) / PUSH[a.move] - (a.move === "left" || a.move === "right" ? 34 : 4)), both = [act, this.troupe.get(a.pose), a.calm !== undefined ? this.troupe.get(a.calm) : null].filter((x): x is Actor => !!x && !x.intact).map((x) => { const b = x.face.body, h = Math.max(x.face.neck - b.y, b.h * .12); return { h, w: b.w }; });
      const tall = Math.min(a.near ? 960 : 850, ...both.map((x) => widest / x.w * x.h)), s = by(tall), long = (B.y + B.h - (act?.face.neck ?? 0)) / B.h * s, base = a.near ? 1440 : 1510, neck = base + clamp((1990 - base - long) * .6, 0, 130), y = neck + long, spare = Math.max(widest / 2 - B.w / B.h * s / 2, 0);
      return { x: 540 + clamp(a.way * (a.near ? 10 : 22) - ((act?.face.head.x ?? 0) - B.x - B.w / 2) / B.h * s * .5, -spare, spare), y, size: s, below: Math.max(2060 - y, 0) };
    }
    const s = Math.min(by(a.near ? 345 : 258), a.near ? 1420 : 1060, 1010 / B.w * B.h); return { x: 540 + a.way * 26, y: a.near ? floor + 60 + Math.max(s - 1000, 0) * .85 : P.floor ? floor + 26 : 1500, size: s };
  }

  private person(plan: Plan, a: Act, act: Actor, p: Held, cam: Cam, t: number, here = 1, going = false, by?: { dx: number; turn: number; step: number; stride: number }): Held | null {
    const { c, k } = this, P = this.place(a), M = this.moves(plan, a, act, t), T = twos(t), E = plan.acts!.energy * (.55 + a.loud * .7), since = t - a.start, D = t - a.turn, beat = (T - plan.drop) / plan.beat, soft = a.does === "sleep" || a.does === "cry" || a.mood === "sad" ? .45 : a.frame === "ride" ? .5 : 1, slow = soft < 1 ? beat / 2 : beat, nod = (1 - Math.cos(slow * Math.PI * 2)) / 2, sway = Math.sin(slow * Math.PI) * M.easy;
    const come = a.into !== "none" || plan.drop ? 1 : spring(since / .42), turned = a.calm !== undefined && D > 0 && a.stunt?.kind !== "outfit" ? spring(D / .34) : 1, floats = !P.floor && a.frame === "whole", hop = a.does === "jump" ? Math.abs(Math.sin(beat * Math.PI)) * 105 * (.4 + E) : 0, land = a.does === "jump" ? (1 - Math.abs(Math.sin(beat * Math.PI))) ** 6 * .09 : 0;
    const held: Held = { ...p, x: p.x + (chance(Math.floor(T * 12)) - .5) * 1.6, y: p.y + (1 - come) * (a.frame === "close" ? 210 : 130) - hop + (floats ? Math.sin(T * 1.5) * 26 : 0) + (a.frame === "ride" ? Math.sin(T * 31) * 2.6 - Math.max(0, Math.sin(T * 4.1)) ** 9 * 13 : 0),
      bob: nod * 17 * E * soft * (a.frame === "close" ? 1.7 : 1), tilt: sway * .052 * E * soft + (a.does === "sing" ? Math.sin(T * 3.1) * .03 : 0), lean: sway * (a.frame === "close" ? 24 : 15) * E * soft, breath: 5 + Math.sin(T * 2.4) * 5, turn: (floats ? Math.sin(T * .9) * .05 : 0) + (a.frame === "ride" ? Math.sin(T * 1.6) * .008 : 0), squash: (1 - come) * -.1 + (turned < 1 || (D > 0 && D < .34) ? (1 - turned) * .11 : 0) + land + nod * .012 * E,
      tint: P.tint, rim: P.rim, side: P.side, blink: blinkAt(T, plan.acts!.seed + a.pose), mouth: plan.acts!.lips && a.does !== "sleep" && a.does !== "mad" ? mouthAt(plan, T) : 0 };
    held.x += M.dx + (by?.dx ?? 0); held.y += M.dy; held.turn! += M.turn + (by?.turn ?? 0); held.squash! += M.squash; held.kick = M.kick; held.wide = M.wide; if (M.grow !== 1) held.size *= M.grow; if (by) { held.step = by.step; held.stride = by.stride; } p = { ...p, x: p.x + M.dx + (by?.dx ?? 0) };
    // Keep the complete pose inside the camera even at the peak of a push-in.
    if (act.intact || (a.frame !== "close" && !a.near) || a.frame === "ride" || a.frame === "card") {
      const body = act.face.body;
      const halfWidth = (W / 2 - 60) / cam.zoom;
      const center = W / 2 + cam.x;
      const size = Math.min(held.size, halfWidth * 2 * body.h / body.w);
      const radius = size * body.w / body.h / 2;
      held.size = size;
      if (!by && !M.free) held.x = clamp(held.x, center - halfWidth + radius, center + halfWidth - radius);
      if (!(act.intact && a.frame === "close")) held.y = Math.min(held.y, H * .55 + cam.y + (H * .45 - 60) / cam.zoom);
      p = { ...p, x: held.x, size, y: held.y + hop - Math.min(M.dy, 0) };
    }
    // Coming and going: a close-up ducks below the picture, wheels drive through, and anybody else pops up on the spot.
    if (here !== 1) { if (a.frame === "close") held.y += (1 - here) * (held.size + 80); else if (a.frame === "ride" && !act.intact) { const dx = (1 - here) * (going ? 1250 : -1250); held.x += dx; p = { ...p, x: p.x + dx }; } else { held.size *= here; p = { ...p, size: p.size * here }; } }
    // From the page into pixels, through the camera.
    this.view(cam, 1); const m = c.getTransform(), S = (q: Held): Held => ({ ...q, x: q.x * m.a + m.e, y: q.y * m.a + m.f, size: q.size * m.a, bob: (q.bob ?? 0) * m.a, lean: (q.lean ?? 0) * m.a, breath: (q.breath ?? 0) * m.a, below: (q.below ?? 0) * m.a });
    if (P.floor && a.frame !== "close" && a.frame !== "card") { const w = act.face.body.w / act.face.body.h * p.size * (a.frame === "ride" ? .5 : .46), q = 1 - (hop - Math.min(M.dy, 0)) / 260; c.save(); c.translate(p.x, p.y - 8); c.scale(1, .13); c.fillStyle = "#04040f"; for (const [r, o] of [[1.12, .2], [.95, .28], [.75, .3]]) { c.globalAlpha = o * q; c.beginPath(); c.arc(0, 0, Math.max(w * r * q, 0), 0, 7); c.fill(); } c.restore(); }
    if (a.frame === "card") { const B = act.face.body, w = B.w / B.h * p.size; c.save(); c.translate(held.x, held.y - p.size / 2); c.rotate((held.tilt ?? 0) * .6); c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 50 * k; c.beginPath(); c.roundRect(-w / 2 - 20, -p.size / 2 - 20, w + 40, p.size + 40, 40); c.fill(); c.shadowBlur = 0; c.beginPath(); c.roundRect(-w / 2, -p.size / 2, w, p.size, 26); c.clip(); c.drawImage(act.img, -w / 2, -p.size / 2, w, p.size); c.restore(); return held; }
    if (M.swirl >= 0) this.swirl(held, act, M.swirl, t, false); const q = S(held); this.reset(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.puppet.draw(act, q), 0, 0); if (act.wheels.length) drawSpin(c, act, q, T); if (Math.abs(M.wide) > .8) drawBits(c, act, q, T, plan, a); if (M.swirl >= 0) { this.view(cam, 1); this.swirl(held, act, M.swirl, t, true); } this.reset(); return held;
  }

  // ---------- tricks ----------
  /** What a trick does to the way they stand at this moment. */
  private moves(plan: Plan, a: Act, act: Actor, t: number): Moves {
    const o: Moves = { dx: 0, dy: 0, turn: 0, squash: 0, kick: 0, wide: 1, grow: 1, easy: 1, free: false, swirl: -1 }, S = a.stunt, d = a.way, q = this.cross;
    // Over the line into the next country, with both wheels off the ground.
    if (q && q.from !== q.to && !(S?.kind === "smash" && t < S.at + .5 && t > a.start + .1)) { const u = clamp((t - q.t + .1) / .5); if (u > 0 && u < 1) { o.dy -= Math.sin(u * Math.PI) * 120; o.turn += (u < .3 ? -.11 * out(u / .3) : mix(-.11, .07, both((u - .3) / .6))) * (1 - into(u)); } }
    if (!S || (act.intact && GRIPS.has(S.kind))) return o; const D = t - S.at, quick = Math.floor(t * 24 + .001) / 24;
    if (S.kind === "outfit") { const e = quick - S.at, angle = e < 0 ? Math.PI / 2 * into(clamp((e + .24) / .24)) : Math.PI / 2 + Math.PI * 1.5 * out(e / .46), w = Math.cos(angle); o.wide = Math.abs(w) < .07 ? (w < 0 ? -.07 : .07) : w; o.squash = -.06 * Math.sin(clamp((e + .24) / .7) * Math.PI) + .07 * bump(e, -.3, .07); o.dy = -46 * Math.sin(clamp((e + .2) / .6) * Math.PI); if (e > -.24 && e < .75) o.swirl = clamp((e + .24) / .99); return o; }
    if (S.kind === "knock") { const last = S.hits!.at(-1)!, near = both((t - S.hits![0] + .55) / .4) * (1 - both((t - last - .45) / .35)), hit = S.hits!.reduce((n, h) => Math.max(n, t < h ? bump(t, h, .055) : Math.exp(-(t - h) * 13)), 0), back = S.hits!.reduce((n, h) => Math.max(n, bump(t, h - .1, .05)), 0); o.grow = 1 + near * .045 + hit * .035 - back * .02; o.turn = d * (hit * .04 - back * .03); o.squash = hit * -.012; o.dy = a.frame === "close" ? near * 26 : 0; o.easy = 1 - near * .7; return o; }
    if (!plan.texts.some((x) => x.world && !x.hidden && t >= x.start && t < x.end && x.start < a.end - .3 && x.end > a.start + .3)) return S.kind === "smash" && !(plan.acts!.ride || a === plan.acts!.list[0]) ? this.dash(plan, a, o, t) : o;
    if (S.kind === "smash") return this.dash(plan, a, o, t);
    if (S.kind === "lean") { const on = D < 0 ? into(clamp((D + .3) / .3)) : 1, settle = D > 0 ? Math.sin(D * 13) * Math.exp(-D * 7) : 0; o.turn = -d * (.115 * on - .022 * settle) + d * .03 * bump(D, -.38, .09); o.easy = 1 - on * .78; o.squash = -.004 * settle; }
    else if (S.kind === "kick") { const wind = both(clamp((D + .34) / .22)) * (1 - clamp((D + .09) / .08)), hit = clamp((D + .09) / .1), back = both(clamp((D - .16) / .34)), swing = hit * (1 - back); o.kick = d * (swing * .86 - wind * .28); o.turn = -d * swing * .12 + d * wind * .06; o.squash = wind * .035 + bump(D, .52, .06) * .03; o.dy = -swing * 16; o.easy = 1 - Math.max(wind, swing); }
    else if (S.kind === "catch") { const look = both(clamp((D + .3) / .2)) * (1 - clamp((D + .03) / .06)); o.squash = -.03 * look + (D > 0 ? Math.cos(D * 15) * Math.exp(-D * 7) * .075 : 0); o.easy = D > -.2 ? .45 : 1; }
    return o;
  }
  /** Out of the picture on the left, then flat out through the middle of it. */
  private dash(plan: Plan, a: Act, o: Moves, t: number): Moves {
    const at = a.stunt!.at - .1, far = -1350, stays = plan.acts!.ride || a === plan.acts!.list[0]; if (t < at) { o.dx = stays ? far * both(clamp((t - a.start - .05) / Math.min(.8, at - a.start - .2))) : far; o.free = true; }
    else { const u = clamp((t - at) / .6), back = 1 - (1 - u) ** 3; o.dx = far * (1 - back) + Math.sin(clamp((t - at - .22) / .9) * Math.PI) * 46; o.turn = -.07 * Math.sin(clamp((t - at) / .7) * Math.PI); o.free = u < 1; } return o;
  }
  private room(a: Act, act: Actor, p: Held): Room {
    const S = a.stunt!, B = act.face.body, half = B.w / B.h * p.size / 2;
    if (S.kind === "lean") { const inner = p.x - a.way * (half * .8 + p.size * .8 * .105), outer = 540 - a.way * 476, most = Math.abs(inner - outer); return { cx: (inner + outer) / 2, most, room: 900, lines: 7, stand: p.y - 6, big: 260, reach: p.size * .74 }; }
    if (S.kind === "smash") return { cx: 540, most: 850, room: 760, lines: 4, stand: 1596, big: 330 };
    if (S.kind === "catch") { const [, y] = Puppet.point(act, p, reach(act).x, reach(act).y); return { room: 330, skip: S.word, stand: y - 178 }; } return {};
  }
  /** The words rock when somebody lets their weight fall on them. */
  private nudge(a: Act, set: Layout, t: number) { const D = t - a.stunt!.at, since = t - a.start, tall = set.low - set.top, turn = D > 0 ? -a.way * (.022 * (1 - Math.exp(-D * 14)) + .035 * Math.sin(D * 14) * Math.exp(-D * 6)) : 0; return { turn, x: a.way > 0 ? set.left : set.right, y: set.low, high: clamp(set.reach / tall, 1, 1.7), built: since }; }
  private sung = (x: Text, n: number) => (x.cue ?? x.start) + (x.wordStarts?.[n] ?? n * (x.gap ?? .3));
  /** One word on its own, centred where it is now. */
  private lone(set: Layout, w: Spot, x: number, y: number, z: number, turn: number, t: number, wide = z) { const { c } = this; c.save(); c.translate(x, y); c.rotate(turn); c.scale(wide, z); c.font = set.font; c.letterSpacing = set.spacing; c.textBaseline = "alphabetic"; c.textAlign = "left"; c.lineJoin = c.lineCap = "round"; c.translate(-w.wide / 2, w.size * .3); this.letter(c, w.w, set.made, set.colour, w.size, 1, this.k, w.n, t); c.restore(); c.letterSpacing = "0px"; }
  /** A word drops beside their foot, and is kicked out of the picture. */
  private punt(set: Layout, a: Act, act: Actor, p: Held, t: number) {
    const S = a.stunt!, w = set.spots.find((q) => q.n === S.word); if (!w || t < S.at - .66) return; const { c } = this, d = a.way, B = act.face.body, half = B.w / B.h * p.size / 2, z = Math.min(1, 340 / w.wide), X = p.x + d * (Math.min(half * .78, p.size * .19) + w.wide * z / 2 + 46), Y = p.y - w.size * z * .5, D = t - S.at;
    if (D < -.02) { const u = clamp((D + .66) / .26), b = clamp((D + .4) / .2), hop = Math.sin(b * Math.PI) * 46 * (b < 1 ? 1 : 0), flat = bump(D, -.4, .035) * .22; this.lone(set, w, mix(w.x, X, u), mix(w.y, Y, u * u) - hop, mix(1, z, u) * (1 - flat), (chance(w.n + 3) - .5) * .5 * Math.sin(u * Math.PI) + d * .05 * u, t, mix(1, z, u) * (1 + flat * .5)); return; }
    const u = Math.max(D, 0), x = X + d * 1900 * u, y = Y - 1500 * u + 900 * u * u; if (Math.abs(x - 540) < 1500) this.lone(set, w, x, y, z * (1 + u * 2.6), d * u * 11, t);
    const e = clamp(D / .3); if (e < 1) { c.save(); c.translate(X - d * w.wide * z / 2, Y); c.lineCap = "round"; c.strokeStyle = "#fff"; c.globalAlpha = 1 - e; for (let i = 0; i < 9; i++) { const q = i / 9 * Math.PI * 2 + .3, r = 50 + out(e) * 120, l = (1 - e) * (i % 2 ? 60 : 90); c.lineWidth = 13 * (1 - e) + 2; c.beginPath(); c.moveTo(Math.cos(q) * r, Math.sin(q) * r); c.lineTo(Math.cos(q) * (r + l), Math.sin(q) * (r + l)); c.stroke(); } c.restore(); }
  }
  /** A word comes down from above and is caught on a raised hand, or on the head. */
  private land(set: Layout, a: Act, act: Actor, held: Held, t: number, plan: Plan) {
    const S = a.stunt!, w = set.spots.find((q) => q.n === S.word); if (!w || t < S.at - .34) return; const r = reach(act), D = t - S.at, [x, y0] = Puppet.point(act, held, r.x, r.y), y = y0 + (held.squash ?? 0) * held.size * .9 + (r.hand ? 0 : (held.bob ?? 0)), z = Math.min(1, 560 / w.wide, 165 / w.size), tall = w.size * z * .25, half = w.wide * z / 2, X = clamp(x, 84 + half, 996 - half), beat = (t - plan.drop) / plan.beat;
    if (D < 0) { const u = clamp((D + .34) / .34); this.lone(set, w, X, mix(-160, y - tall, u * u), z * .9, (chance(w.n) - .5) * .5 * (1 - u), t, z * .82); return; }
    const flat = Math.cos(D * 17) * Math.exp(-D * 8) * .3, sway = Math.sin(beat * Math.PI) * .045 + Math.sin(D * 9) * Math.exp(-D * 2.6) * .13; this.lone(set, w, X + sway * 60, y - tall * (1 - flat) - Math.abs(Math.sin(beat * Math.PI)) * 5, z * (1 - flat), sway, t, z * (1 + flat * .55));
  }
  /** Big words standing in the road. Once the bike has been through them, the letters are all over it. */
  private scatter(set: Layout, x: Text, t: number, a: Act, front: boolean) {
    const { c, k } = this, S = a.stunt!, near = clamp((t - S.at + .55) / .5); c.save(); c.textBaseline = "alphabetic"; c.textAlign = "left"; c.lineJoin = c.lineCap = "round"; c.font = set.font; c.letterSpacing = set.spacing;
    if (!front && t < S.at + .2 && near > 0 && !(this.cross)) glow(c, 60 + near * 160, 1330, 620, "#fff2c4", near * .5 * clamp((S.at + .2 - t) / .15));
    for (const w of set.spots) {
      const d = t - this.sung(x, w.n); if (d < 0) continue; const on = out(d / .16), parts = lettersOf(w.w); for (const [i, g] of parts.entries()) {
        const wide = c.measureText(g).width, off = c.measureText(parts.slice(0, i).join("")).width, luck = chance(w.n * 13 + i * 3.7 + 1), more = chance(w.n * 5.3 + i * 9.1 + 2), X = w.x - w.wide / 2 + off + wide / 2, Y = w.y, hit = S.at - .07 + clamp(X / W) * .13, u = t - hit, nearer = luck > .5 && more < .45, at = w.n * 3 + i; if (u <= 0 && front) continue; if (u > 0 && nearer !== front) continue;
        c.save(); if (u <= 0) { const buzz = near * 5; c.translate(X + Math.sin(t * 83 + at) * buzz, Y + (1 - on) * -120 + Math.cos(t * 71 + at * 2) * buzz * .6); const pop = 1 + .2 * (1 - on); c.scale(pop, pop); c.rotate((luck - .5) * .06); }
        else {
          // Thrown up and along, down onto the road, and carried away by it.
          const vx = 260 + luck * 820, vy = -(760 + more * 1150), G = 3300, floor = 1560 + luck * 170 - w.size * .2, fall = (-vy + Math.sqrt(vy * vy + 2 * G * Math.max(floor - Y, 0))) / G; let px: number, py: number; if (u < fall) { px = X + vx * u; py = Y + vy * u + G / 2 * u * u; } else { const e = u - fall, up = 430 + more * 320, b = 2 * up / G; px = X + vx * fall - 1250 * e; py = floor - (e < b ? up * e - G / 2 * e * e : 0); }
          if (px < -260) { c.restore(); continue; } const z = 1 + (nearer ? .45 : -.12) * out(u / .4); c.translate(px, py); c.rotate((luck - .5) * 2 * (4 + more * 9) * Math.min(u, fall + .35)); c.scale(z, z);
        }
        c.translate(-wide / 2, w.size * .3); this.letter(c, g, set.made, set.colour, w.size, 1, k, w.n + i, t); c.restore();
      }
    }
    // Dust off the road, and a white burst where the front wheel went in.
    const e = clamp((t - S.at) / .42); if (front && e > 0 && e < 1) { c.lineCap = "round"; c.strokeStyle = "#fff"; for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2 + .2, r = 150 + out(e) * (430 + chance(i) * 260), l = (1 - e) * (90 + chance(i * 3) * 150); c.globalAlpha = (1 - e) * .9; c.lineWidth = 16 * (1 - e) + 1; c.beginPath(); c.moveTo(560 + Math.cos(q) * r, 1180 + Math.sin(q) * r * .9); c.lineTo(560 + Math.cos(q) * (r + l), 1180 + Math.sin(q) * (r + l) * .9); c.stroke(); } }
    c.restore(); c.letterSpacing = "0px";
  }
  /** Ribbons and sparks around somebody changing clothes. */
  private swirl(held: Held, act: Actor, u: number, t: number, front: boolean) {
    const { c } = this, B = act.face.body, wide = Math.max(Math.min(B.w / B.h * held.size * .62, 440), 230), fades = Math.sin(clamp(u) * Math.PI) ** .7, low = held.y, tall = Math.min(held.size, 1300); if (!front) glow(c, held.x, low - tall * .52, tall * .7, "#ffffff", .5 * bump(u, .26, .12)); c.save(); c.lineCap = "round";
    for (let i = 0; i < 4; i++) { const y = low - tall * (.14 + i * .22) + (.5 - u) * 90, a = u * 17 + i * 1.7, p = a, q = a + 2.2; for (let s = 0; s < 14; s++) { const g = p + (q - p) * s / 14, h = ((g % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); if ((h < Math.PI) !== front) continue; c.globalAlpha = fades * (s / 14) * .95; c.strokeStyle = i % 2 ? "#fff" : this.key; c.lineWidth = 3 + s * 1.1; c.beginPath(); c.ellipse(held.x, y, wide * (1 + i * .04), wide * .2, -.09, g, g + .19); c.stroke(); } }
    if (front && u > .24) { const e = (u - .24) / .76; for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2 + chance(i), r = wide * (.7 + out(e) * (.7 + chance(i * 3) * .9)), x = held.x + Math.cos(q) * r, y = low - tall * .52 + Math.sin(q) * r * 1.35 + e * e * 120, z = (11 + chance(i * 7) * 17) * (1 - e); c.globalAlpha = 1 - e; c.fillStyle = i % 3 ? "#fff" : this.key; c.beginPath(); for (let j = 0; j < 8; j++) { const g = j / 8 * Math.PI * 2 + t, l = j % 2 ? z * .32 : z * 1.5; c.lineTo(x + Math.cos(g) * l, y + Math.sin(g) * l); } c.fill(); } } c.restore();
  }
  /** The screen itself, once somebody knocks on it from the other side. */
  private glass(plan: Plan, a: Act, act: Actor, held: Held, t: number) {
    const { c } = this, S = a.stunt!, hits = S.hits!, last = hits.at(-1)!, d = a.way, r = reach(act), F = act.face, spot = r.hand ? Puppet.point(act, held, r.x, r.y + (F.neck - F.body.y) * .16) : Puppet.point(act, held, F.head.x + (held.flip ? -1 : 1) * d * F.head.half * 1.25, F.neck - (F.neck - F.body.y) * .1), X = clamp(spot[0], 190, 890), Y = clamp(spot[1], 560, 1480), here = both((t - hits[0] + .6) / .4);
    c.save(); c.globalAlpha = here * .1; c.fillStyle = "#fff"; for (const [x, w] of [[90, 210], [360, 60]]) { c.beginPath(); c.moveTo(x + 620, -60); c.lineTo(x + 620 + w, -60); c.lineTo(x - 260 + w, H + 60); c.lineTo(x - 260, H + 60); c.fill(); }
    // Breath on the glass.
    if (F.mouth && a.frame === "close") { const [mx, my] = Puppet.point(act, held, F.mouth.x + F.mouth.w / 2, F.mouth.y + F.mouth.h * 1.6), puff = Math.max(0, Math.sin((t - hits[0]) * 3.2 + 1.2)) * here; if (puff > .02) { const g = c.createRadialGradient(mx, my, 0, mx, my, 150); g.addColorStop(0, "rgba(255,255,255,.42)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.globalAlpha = puff; c.fillStyle = g; c.fillRect(mx - 150, my - 150, 300, 300); } }
    if (t > last) {
      // The last knock cracks it.
      const grow = out((t - last) / .13), seed = plan.acts!.seed + a.start; const cracks = (dx: number, wide: number, col: string, alpha: number) => { c.strokeStyle = col; c.lineCap = "round"; c.lineJoin = "round"; c.globalAlpha = alpha; for (let i = 0; i < 11; i++) { let q = i / 11 * Math.PI * 2 + (chance(i + seed) - .5) * .4, x = X + dx, y = Y + dx; const n = 4 + Math.floor(chance(i * 3 + seed) * 4); for (let j = 0; j < n * grow; j++) { const l = 38 + chance(i * 7 + j + seed) * 78; const nx = x + Math.cos(q) * l, ny = y + Math.sin(q) * l; c.lineWidth = Math.max(wide * (1 - j / (n + 1)), 1); c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); if (chance(i * 11 + j * 5 + seed) > .62) { const b = q + (chance(i + j) > .5 ? .7 : -.7); c.lineWidth = Math.max(wide * .5 * (1 - j / n), 1); c.beginPath(); c.moveTo(nx, ny); c.lineTo(nx + Math.cos(b) * l * .8, ny + Math.sin(b) * l * .8); c.stroke(); } x = nx; y = ny; q += (chance(i * 5 + j * 3 + seed) - .5) * .55; } } for (const [R, from] of [[46, .3], [96, 2.2], [150, 4.1]]) { c.lineWidth = wide * .45; c.beginPath(); for (let i = 0; i < 6 * grow; i++) { const q = from + i * .42, z = R * (.86 + chance(i + R) * .3); c.lineTo(X + dx + Math.cos(q) * z, Y + dx + Math.sin(q) * z); } c.stroke(); } };
      cracks(4, 8, "#05070f", .4); cracks(0, 6, "#ffffff", .92); c.globalAlpha = .5; c.fillStyle = "#fff"; c.beginPath(); for (let i = 0; i < 9; i++) { const q = i / 9 * Math.PI * 2, z = 13 + chance(i + seed) * 17; c.lineTo(X + Math.cos(q) * z, Y + Math.sin(q) * z); } c.fill();
    }
    hits.forEach((h, i) => { const e = (t - h) / .34; if (e < 0) return; if (e < 1) { c.strokeStyle = "#fff"; c.lineCap = "round"; for (let j = 0; j < 10; j++) { const q = j / 10 * Math.PI * 2 + i, z = 74 + out(e) * 96, l = (1 - e) * 52; c.globalAlpha = 1 - e; c.lineWidth = 11 * (1 - e) + 1; c.beginPath(); c.moveTo(X + Math.cos(q) * z, Y + Math.sin(q) * z); c.lineTo(X + Math.cos(q) * (z + l), Y + Math.sin(q) * (z + l)); c.stroke(); } }
      const D = t - h, gone = clamp((last + .75 - t) / .2); if (gone <= 0) return; const side = X > 540 ? 1 : -1, z = 1 + .5 * (1 - out(D / .13)); c.save(); c.globalAlpha = gone; c.translate(540 + side * (326 - (i % 2) * 34), (a.frame === "close" ? Y - 560 : Y + 250) + i * 106); c.rotate(side * (.1 - i * .07)); c.scale(z, z); c.font = `400 92px "Anton"`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 18; c.strokeStyle = "#0d1022"; c.strokeText("KNOCK", 0, 0); c.fillStyle = i === hits.length - 1 ? this.key : "#fff"; c.fillText("KNOCK", 0, 0); c.restore(); });
    c.restore();
  }

  /** Sets the sung words out: as large as fits in the room there is, on a few lines. */
  private lay(x: Text, t: number, a: Act, foot: number, zoom: number, R: Room = {}): Layout {
    const { c } = this, P = this.place(a), L = this.look, own = L.font !== "auto", F = LETTERS[P.made], how = x.how ?? "words", big = how === "big", since = t - (x.cue ?? x.start), all = (L.caps === "auto" ? (F.caps && !own ? x.text.toUpperCase() : own ? cased(x.text, L, true) : x.text) : cased(x.text, L, false)).split(/\s+/), colour = L.color === "#ffffff" ? P.colour : L.color;
    const at = big ? (x.wordStarts ? Math.max(0, x.wordStarts.findLastIndex((at) => at <= since)) : Math.min(Math.floor(since / (x.gap ?? .3)), all.length - 1)) : 0, words = (big ? [all[at]] : all).filter((_, i) => i !== R.skip), css = own ? face(L, "song", true).font : (px: number) => F.font.replace("1px", `${px}px`), scale = own ? 1 : F.size, font = (px: number) => { c.font = css(px); c.letterSpacing = `${L.letter * px}px`; };
    // As large as fits in the room above their head, on no more than four lines.
    if (R.stand !== undefined) foot = R.stand; const top = 1056 - 756 / zoom, most = R.most ?? 930 / zoom, room = Math.max(R.room ? Math.min(R.room, foot - top) : Math.min(foot - top, 430), 90), lh = own ? L.line * .9 : F.line * (L.line / 1.2); let good = 0, best: { size: number; lines: string[] } = { size: 0, lines: [words.join(" ")] }; font(100);
    for (let n = 1; n <= Math.min(words.length, R.lines ?? 4); n++) { const total = c.measureText(words.join(" ")).width / n, lines: string[] = []; let line = ""; for (const w of words) { const next = line ? `${line} ${w}` : w; if (line && lines.length < n - 1 && c.measureText(next).width > total * 1.1) { lines.push(line); line = w; } else line = next; } lines.push(line); const wides = lines.map((l) => c.measureText(l).width), lone = Math.min(...wides) < Math.max(...wides) * .34 ? .7 : 1, size = Math.min(most / Math.max(...wides) * 100, room / lines.length / lh, (R.big ?? 250) * scale); const worth = size * (1 - n * (R.lines ? .02 : .07)) * lone; if (worth > good) { good = worth; best = { size, lines }; } }
    const size = best.size * Math.min(L.size, R.most ? 1 : 1.5); font(size); const tall = best.lines.length * size * lh, cy = R.stand !== undefined ? foot - tall / 2 : clamp(foot - tall / 2 - 10 + L.height * H, top + tall / 2, 1540), cx = R.cx ?? 540, spots: Spot[] = []; let i = big ? at : 0, left = Infinity, right = -Infinity;
    best.lines.forEach((line, j) => { const width = c.measureText(line).width; let px = cx + (L.align === "left" ? -most / 2 : L.align === "right" ? most / 2 - width : -width / 2); left = Math.min(left, px); right = Math.max(right, px + width); for (const w of line.split(" ")) { let n = i++; if (R.skip !== undefined && n >= R.skip) n++; const wide = c.measureText(w).width; spots.push({ w, n, x: px + wide / 2, y: cy + (j + .5) * size * lh - tall / 2 + size * .04, wide, tall: j, size }); px += c.measureText(w + " ").width; } });
    if (R.skip !== undefined && all[R.skip]) { let z = Math.min(size, 200 * scale); font(z); let wide = c.measureText(all[R.skip]).width; if (wide > 700) { z *= 700 / wide; font(z); wide = c.measureText(all[R.skip]).width; } const k = size / z; spots.push({ w: all[R.skip], n: R.skip, x: cx, y: cy, wide: wide * k, tall: 0, size }); font(size); }
    const made = { spots, font: c.font, spacing: c.letterSpacing, size, turn: P.made === "paint" && !own && !R.stand ? -.045 : 0, cx, cy, made: P.made, colour, left, right, top: cy - tall / 2, low: cy + tall / 2, reach: R.reach ?? 0 }; c.letterSpacing = "0px"; return made;
  }
  /** Sung words, made out of whatever the place would make them out of. `tip` rocks them all about one corner, and `away` says which words are somewhere else. */
  private spell(set: Layout, x: Text, t: number, tip?: { turn: number; x: number; y: number; high: number; built: number }, away?: (n: number) => boolean) {
    const { c, k } = this, { made, size } = set, how = x.how ?? "words", gone = clamp((x.end - t) / .12); c.save(); c.font = set.font; c.letterSpacing = set.spacing; c.textBaseline = "alphabetic"; c.textAlign = "left"; c.lineJoin = c.lineCap = "round"; if (tip) { c.translate(tip.x, tip.y); c.rotate(tip.turn); c.scale(1, tip.high); c.translate(-tip.x, -tip.y); } c.translate(set.cx, set.cy); c.rotate(set.turn);
    for (const w of set.spots) {
      if (away?.(w.n)) continue; const n = w.n, d = how === "line" ? t - (x.cue ?? x.start) - w.tall * .09 : t - this.sung(x, n), on = out(d / .16); if (tip) {
        // A pile of words has to be standing before anybody leans on it. Each one lights up when it is sung.
        const b = tip.built - .04 - (set.spots.length - 1 - set.spots.indexOf(w)) * Math.min(.09, .4 / set.spots.length); if (b <= 0) continue; const land = spring(b / .34), pop = d > 0 ? 1 + .1 * Math.exp(-d * 9) : 1; c.save(); c.globalAlpha = gone * (d < 0 ? .5 : 1); c.translate(w.x - set.cx, w.y - set.cy - (1 - land) * 300); c.scale(pop, pop); c.translate(-w.wide / 2, size * .3); this.letter(c, w.w, made, d < 0 && made !== "neon" ? "#e6e9f2" : set.colour, size, d, k, n, t); c.restore(); continue;
      }
      if (d < 0 && made !== "neon" && how !== "fill") continue; c.save(); c.globalAlpha = gone;
      const pop = d < 0 ? 1 : 1 + .26 * (1 - on), wob = made === "air" ? Math.sin(t * 1.8 + n) * 7 : 0; c.translate(w.x - set.cx, w.y - set.cy + wob + (made === "neon" ? 0 : (1 - on) * 34)); c.scale(pop, pop); if (made === "paint" || made === "ink") c.rotate((chance(n + x.start) - .5) * .05); c.translate(-w.wide / 2, size * .3); this.letter(c, w.w, made, set.colour, size, d, k, n, t); c.restore();
    }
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
  private frame(kind: "wakes" | "player" | "phone", grow: number, squeeze = 0): { path: () => void; x: number; y: number; r: number; low: number; round: boolean } {
    const { c } = this, g = grow ** 2.2; if (kind === "wakes") { const r = BASE.r * (1 - squeeze) + g * 1150; return { path: () => c.arc(BASE.x, BASE.y, r, 0, Math.PI * 2, true), x: BASE.x, y: BASE.y, r, low: BASE.y + r, round: true }; }
    if (kind === "phone") { const w = PHONE.w - 36 + g * 1200, h = PHONE.h - 36 + g * 1900, y = mix(PHONE.y, 960, g); return { path: () => c.roundRect(540 - w / 2, y - h / 2, w, h, 52), x: 540, y, r: w / 2, low: y + h / 2, round: false }; }
    const w = COVER.s * (1 - squeeze) + g * 1100, h = COVER.s * (1 - squeeze) + g * 1900, y = mix(COVER.y, 960, g); return { path: () => c.roundRect(COVER.x - w / 2, y - h / 2, w, h, 34), x: COVER.x, y, r: w / 2, low: y + h / 2, round: false };
  }
  /** The picture in its frame. `grow` is 0 in the frame and 1 when the scene has taken over the screen. */
  private portrait(plan: Plan, a: Act, t: number, grow: number, s: { awake: number; lit: number; squeeze: number; close: boolean; still: boolean; climb?: number; rock?: number }) {
    const { c } = this, A = plan.acts!, kind = A.open === "player" || A.open === "phone" ? A.open : "wakes", phone = kind === "phone", climb = s.climb ?? 0, rock = (s.rock ?? 0) * (1 - clamp(grow * 4)), tip = () => { c.translate(540, PHONE.y + PHONE.h / 2); c.rotate(rock); c.translate(-540, -PHONE.y - PHONE.h / 2); }, me = this.troupe.get(A.face), T = twos(t), f = this.frame(kind, grow, s.squeeze), back = kind === "wakes" ? "#0b0c10" : "#0b0a14", pose = this.cast[A.face];
    if (grow > 0) this.scene(plan, a, t, false); this.reset(); c.save(); c.globalAlpha = 1 - both(grow * 2.4); c.fillStyle = pose?.frame === "card" ? "#20242c" : pose?.back ?? "#555"; c.fillRect(0, 0, W, H); c.restore();
    if (phone) this.handset(plan, t, f, grow, s.awake, tip); else { c.fillStyle = back; c.beginPath(); c.rect(0, 0, W, H); f.path(); c.fill("evenodd"); } if (kind === "player") { c.save(); c.beginPath(); c.rect(0, 0, W, H); f.path(); c.clip("evenodd"); glow(c, 540, 780, 1000, this.key, .42); c.restore(); }
    const beat = (T - plan.drop) / plan.beat, pulse = Math.exp(-((((t - plan.drop) / plan.beat) % 1 + 1) % 1) * 5) * s.awake, fades = 1 - clamp(grow * 3);
    if (kind === "wakes") { c.lineCap = "round"; const r = f.r + 26 + pulse * 7; c.globalAlpha = clamp(1.4 - grow * 1.6); c.strokeStyle = "#333844"; c.lineWidth = 9; c.beginPath(); c.arc(f.x, f.y, r, 0, 7); c.stroke(); if (s.lit > 0) { const g = c.createLinearGradient(f.x - r, f.y + r, f.x + r, f.y - r); g.addColorStop(0, this.key); g.addColorStop(.55, "#ff7fc4"); g.addColorStop(1, "#ffd76a"); c.strokeStyle = g; c.lineWidth = 13; c.beginPath(); c.arc(f.x, f.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.lit); c.stroke(); } c.globalAlpha = fades; for (let i = 0; i < 17; i++) { const q = Math.abs(i - 8) / 9, h = 10 + s.awake * (1 - q * q) * (24 + 104 * Math.abs(Math.sin(T * 7.3 + i * 1.9) * Math.sin(T * 4.1 + i * .8)) + pulse * 44); c.fillStyle = s.awake > .02 ? this.key : "#333844"; c.beginPath(); c.roundRect(540 + (i - 8) * 27 - 6, 1505 - h / 2, 12, h, 6); c.fill(); } c.globalAlpha = 1; }
    else if (kind === "player" && fades > 0) this.controls(plan, t, s.lit, fades);
    if (!me) return; const B = me.face.body, card = pose?.frame === "card", box = kind === "wakes" ? BASE.r : phone ? (PHONE.w - 60) / 2 : COVER.s / 2, fit = card ? Math.max(box * 2 / B.w * B.h, box * 2) : pose?.frame === "close" ? Math.min(box * 1.93, box * 1.98 / B.w * B.h) : box * 1.8, inside: Held = { x: f.x - (pose?.frame === "close" ? ((me.face.head.x - B.x) / B.w - .5) * B.w / B.h * fit * .35 : 0), y: (phone ? f.low - box : kind === "wakes" ? BASE.y : COVER.y) + box * (1 - s.squeeze) - climb * PHONE_UP + (pose?.frame === "close" || card ? 5 : -box * .1), size: fit * (1 - s.squeeze * .6) * (1 + climb * .78) };
    const then = this.hold(a, this.actor(a, s.close ? a.end - .01 : Math.max(t, a.start)), t, plan), g = grow ** 1.5, now: Held = { x: mix(inside.x, then.x, g), y: mix(inside.y, then.y + (a.frame === "close" ? 0 : 60), g), size: mix(inside.size, a.frame === "close" ? then.size : Math.min(then.size, inside.size * 1.9), g) }, k = this.k;
    const nod = (1 - Math.cos(beat * Math.PI * 2)) / 2 * s.awake; Object.assign(now, { bob: nod * 15 * k, tilt: Math.sin(beat * Math.PI) * .05 * s.awake, lean: Math.sin(beat * Math.PI) * 9 * s.awake * k, breath: s.awake * (3 + Math.sin(T * 2.4) * 3) * k, blink: s.still ? 0 : this.wake(plan, T, s.close), squash: s.squeeze * .5, side: 1, rim: [1, 1, 1], tint: [1, 1, 1] }); if (pose?.frame === "close") { const y = Math.max(now.y, Math.min(f.low + 4, 1980)); const more = phone ? clamp(y - now.y, 0, PHONE_UP + 10) * (1 - clamp(grow * 1.5)) : 0; now.y = y - more; now.below = more * k; } if (rock) { const X = now.x - 540, Y = now.y - PHONE.y - PHONE.h / 2; now.x = 540 + X * Math.cos(rock) - Y * Math.sin(rock); now.y = PHONE.y + PHONE.h / 2 + X * Math.sin(rock) + Y * Math.cos(rock); now.turn = rock; } now.x *= k; now.y *= k; now.size *= k;
    // They stay behind the frame until they jump. Then their head and shoulders come out over it.
    c.save(); if (phone && grow < 1) { c.save(); tip(); c.beginPath(); f.path(); const top = f.y - f.r * .6; if (climb > 0 || grow > 0) c.rect(f.x - f.r + 6 * (1 - grow), -500, f.r * 2 - 12 * (1 - grow), top + 500); c.restore(); c.clip(); } else if (grow < 1) { c.beginPath(); if (grow > .02) { const low = f.y + f.r * .2; if (f.round) { c.moveTo(0, -400); c.lineTo(0, low); c.lineTo(W, low); c.lineTo(W, -400); c.closePath(); } else c.rect(0, -400, W, low + 400); c.moveTo(f.x + f.r, f.y); } f.path(); c.clip(); }
    if (card) { const w = B.w / B.h * now.size / k; c.drawImage(me.img, now.x / k - w / 2, (now.y - now.size) / k, w, now.size / k); } else { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.puppet.draw(me, now), 0, 0); if (s.awake > .3) drawBits(c, me, now, T, plan, { start: plan.turn, turn: 0 }); } c.restore(); this.reset();
  }
  /** The phone they live in: a story with their picture, until somebody inside starts pushing. */
  private handset(plan: Plan, t: number, f: { path: () => void; x: number; y: number; r: number; low: number }, grow: number, awake: number, tip: () => void) {
    const { c } = this, top = PHONE.y - PHONE.h / 2, left = 540 - PHONE.w / 2, fades = 1 - clamp(grow * 3); c.save(); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0d0f1a"); g.addColorStop(1, "#1c2036"); c.fillStyle = g; c.beginPath(); c.rect(0, 0, W, H); if (grow > 0) f.path(); c.fill("evenodd"); if (fades > 0) { c.globalAlpha = fades; glow(c, 540, PHONE.y, 760, this.key, .34 + awake * .2); c.fillStyle = "#05060c"; c.save(); c.translate(540, 1772); c.scale(1, .1); c.beginPath(); c.arc(0, 0, 330, 0, 7); c.fill(); c.restore(); }
    c.globalAlpha = fades; if (fades > 0) { tip(); c.fillStyle = "#3a3f55"; for (const [x, y, h] of [[left - 6, top + 190, 70], [left - 6, top + 280, 110], [left + PHONE.w - 4, top + 230, 130]]) { c.beginPath(); c.roundRect(x, y, 10, h, 5); c.fill(); } c.fillStyle = "#11131d"; c.strokeStyle = "#5b617c"; c.lineWidth = 5; c.beginPath(); c.roundRect(left, top, PHONE.w, PHONE.h, 70); f.path(); if (grow > 0) c.fill("evenodd"); else { c.beginPath(); c.roundRect(left, top, PHONE.w, PHONE.h, 70); c.fill(); } c.beginPath(); c.roundRect(left, top, PHONE.w, PHONE.h, 70); c.stroke();
      if (grow < .3) { const back = this.cast[plan.acts!.face], s = c.createLinearGradient(0, top, 0, top + PHONE.h); s.addColorStop(0, this.key); s.addColorStop(1, back?.frame === "card" ? "#20242c" : back?.back ?? "#555"); c.save(); c.beginPath(); f.path(); c.clip(); c.fillStyle = s; c.fillRect(left, top, PHONE.w, PHONE.h); c.fillStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 3; i++) { c.beginPath(); c.roundRect(left + 46 + i * 139, top + 72, 130, 7, 4); c.fill(); } c.fillStyle = "#fff"; c.beginPath(); c.roundRect(left + 46, top + 72, 130, 7, 4); c.fill(); c.beginPath(); c.roundRect(left + 185, top + 72, 130 * clamp(t / Math.max(plan.drop, .1)), 7, 4); c.fill(); c.beginPath(); c.arc(left + 76, top + 128, 27, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.92)"; c.beginPath(); c.roundRect(left + 120, top + 109, 150, 15, 8); c.fill(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.roundRect(left + 120, top + 135, 92, 11, 6); c.fill(); c.restore(); c.fillStyle = "#05060c"; c.beginPath(); c.roundRect(540 - 62, top + 28, 124, 30, 15); c.fill(); }
    } c.restore();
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
    if (A.open === "phone") {
      // First it buzzes. Then they push three times, a little further out each time, and slip back a bit before the next one.
      const from = turn + .2, until = drop - .5, step = (until - from) / 3; let climb = 0, rock = t > .25 && t < from ? Math.sin(t * 95) * .008 * (Math.sin(t * 7) > -.2 ? 1 : 0) : 0;
      for (let i = 0; i < 3; i++) { const q = t - from - i * step; if (q <= 0) continue; climb += (.34 * out(q / Math.min(.26, step)) - .035 * both((q - .26) / .25)) * (i === 2 ? 1.12 : 1); rock += (i % 2 ? -1 : 1) * Math.sin(q * 17) * Math.exp(-q * 6) * .085; }
      this.portrait(plan, a, t, into(clamp((t - drop + .42) / .42)), { awake: clamp((t - turn) / .3), lit: 0, squeeze: 0, close: false, still: t < .3, climb: Math.min(climb, 1), rock }); return;
    }
    const jump = into(clamp((t - drop + .42) / .42)), wind = both(clamp((t - drop + .72) / .26)) * (1 - clamp((t - drop + .42) / .1)); this.portrait(plan, a, t, jump, { awake: clamp((t - turn) / .3), lit: A.open === "player" ? (t > turn ? 1 : 0) : both((t - turn) / Math.max(drop - turn - .5, .4)), squeeze: wind * .08, close: false, still: t < .3 });
  }
  private finish(plan: Plan, t: number) {
    const A = plan.acts!, a = A.list.at(-1)!, q = t - plan.endingAt, left = plan.duration - t;
    if (A.open === "lights") { this.scene(plan, { ...a, end: plan.duration + .01, turn: Math.min(a.turn, plan.endingAt) }, t, true, both(q / .7)); return; }
    // The picture goes back where it came from and holds still, ready to begin again.
    const calm = clamp((left - .3) / .4); if (A.open === "phone") { const fall = into(clamp((q - .42) / .34)), rock = q > .76 ? Math.sin((q - .76) * 19) * Math.exp(-(q - .76) * 6) * .07 : 0; this.portrait(plan, a, t, 1 - both(q / .5), { awake: Math.min(clamp(q / .2), calm), lit: 0, squeeze: 0, close: true, still: left < .35, climb: 1 - fall, rock: left < .35 ? 0 : rock }); return; }
    this.portrait(plan, a, t, 1 - both(q / .5), { awake: Math.min(clamp(q / .2), calm), lit: A.open === "player" ? (left > .35 ? 1 : 0) : calm, squeeze: q > .5 ? Math.sin(clamp((q - .5) / .3) * Math.PI) * .035 : 0, close: true, still: left < .35 });
  }
}
