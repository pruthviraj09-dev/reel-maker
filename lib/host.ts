import { doingIn, frameIn, type CastEdit } from "./cast.ts";
import type { Plan } from "./director.ts";
import { DOES, MOODS, read, type Doing, type Tag } from "./feeling.ts";
import type { Film, Pose, SiteType } from "./types.ts";

/** A character walking through a website. It is off until somebody turns it on. */
export type HostEdit = { on: boolean; who: string; size: number; moves: "walks" | "rides"; closer: boolean; lips: boolean;
  /** Pictures chosen by hand, by reel and scene. LEAVES means they aren't in that scene. */
  each: Record<string, Record<number, number>> };
export const AS_HOST: HostEdit = { on: false, who: "", size: 1, moves: "walks", closer: true, lips: true, each: {} };
export const LEAVES = -1;

/** What a moment of the site looks like. Colours run from 0 to 255, the rest from 0 to 1. */
export type Sense = { rgb: [number, number, number]; light: number; vivid: number; warm: number; pink: number; blue: number; change: number;
  /** How much is going on in the lower left and the lower right. */
  busy: [number, number] };
/** Moments close together share one look, so sliding things around doesn't ask for hundreds of pictures. */
export const senseAt = (frame: number, frames: number) => Math.min(Math.round(frame / 30) * 30, frames - 1);

/** One stretch of the reel: on the way somewhere, or stopped to look. */
export type Beat = { start: number; end: number; pose: number; x: number; near: boolean; does: Doing; frame: Pose["frame"]; going: boolean; calm?: number; turn: number; rgb: [number, number, number]; light: number; stop: number | null };
export type Host = { list: Beat[]; from: number; until: number; size: number; lips: boolean; seed: number };

/** Reads one small picture of the site. */
export function sense(d: Uint8ClampedArray, w: number, h: number, change: number): Sense {
  let r = 0, g = 0, b = 0, vivid = 0, warm = 0, pink = 0, blue = 0, n = 0; const busy: [number, number] = [0, 0], light = (i: number) => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), k = hi - lo; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
    if (k > 34) { const hue = ((hi === d[i] ? (d[i + 1] - d[i + 2]) / k + 6 : hi === d[i + 1] ? 2 + (d[i + 2] - d[i]) / k : 4 + (d[i] - d[i + 1]) / k) % 6) * 60; vivid += k / 255; if (hue > 295 || hue < 12) pink++; else if (hue < 65) warm++; else if (hue > 175 && hue < 265) blue++; }
    if (y > h * .45 && x) busy[x < w / 2 ? 0 : 1] += Math.abs(light(i) - light(i - 4));
  }
  const area = w * h * .55 / 2; return { rgb: [r / n, g / n, b / n], light: (r * .3 + g * .59 + b * .11) / n / 255, vivid: vivid / n, warm: warm / n, pink: pink / n, blue: blue / n, change, busy: [busy[0] / area / 255, busy[1] / area / 255] };
}

/** Everybody has a soft spot for something, depending on what the site is about. */
const ABOUT: Record<SiteType, Partial<Record<Tag, number>>> = { song: { listen: .8, sing: .7, cool: .3, guitar: .3 }, artist: { adore: .7, heart: .6, thumbs: .5, love: .3 }, album: { listen: .7, cool: .4, smile: .4, guitar: .3 }, solo: { cool: .5, calm: .4, listen: .4 }, fan: { heart: .7, adore: .6, smile: .5, love: .4 } };
function feels(s: Sense | undefined) {
  const t: Partial<Record<Tag, number>> = {}; if (!s) return t; const add = (k: Tag, x: number) => { if (x > 0) t[k] = (t[k] ?? 0) + x; };
  add("love", s.pink * 2.6); add("adore", s.pink * 1.5); add("happy", (s.light - .3) * 1.6 + s.vivid * 1.2); add("calm", s.warm * 1.2 + (s.vivid < .12 ? .4 : 0)); add("dreamy", s.blue * 1.1 + (s.light < .2 ? .3 : 0)); add("sad", s.blue * (s.light < .16 ? .9 : .15)); add("cool", s.light < .25 ? .5 : .15); add("hype", s.vivid * 2 - .3); add("shocked", s.change * 3 - .3); add("gasp", s.change * 1.6 - .2); return t;
}

export type Cast = { film: Pick<Film, "id"> & { cast: Pose[] }; edit: CastEdit };
/** Decides where they are, where they look and how they take it, for one reel. */
export function directHost(plan: Plan, type: SiteType, { film, edit: labels }: Cast, edit: HostEdit, slot: string, senses: Record<number, Sense>, part: number, frames: number): Plan {
  const cast = film.cast; if (!cast.length) return plan;
  const all = cast.map((_, n) => n), does = (n: number) => doingIn(cast, labels, n), frame = (n: number) => frameIn(cast, labels, n), pickBest = (list: number[], score: (n: number) => number) => list.reduce((b, n) => (score(n) > score(b) ? n : b), list[0]), apart = (a: number, b: number) => cast[a].wear.reduce((s, v, i) => s + Math.abs(v - cast[b].wear[i]), 0);
  const whole = all.filter((n) => frame(n) === "whole"), rides = all.filter((n) => frame(n) === "ride"), close = all.filter((n) => frame(n) === "close"), seed = [...film.id + plan.whole].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  // The picture for getting around: plain, whole and standing. Somebody with only a face gets around as a face.
  const foot = whole.length ? pickBest(whole, (n) => (does(n) === "stand" ? 3 : does(n) === "smile" ? 2 : does(n) === "skate" ? 1 : 0) + (/jacket/i.test(cast[n].name) ? .5 : 0) - n / 999) : null, wheels = rides.length ? rides[(seed + part) % rides.length] : null, base = (edit.moves === "rides" ? wheels ?? foot : foot ?? wheels) ?? (close.length ? pickBest(close, (n) => (does(n) === "stand" ? 2 : 0) - n / 999) : 0);

  // ---------- when they stop ----------
  const { beat, drop, endingAt } = plan, even = beat * Math.max(Math.round(4.2 / beat), 1), marks = plan.stops.length ? plan.stops.map((s, i) => ({ start: s.start, end: s.end, frame: (s.from + s.to) / 2, i: i as number | null })) : Array.from({ length: Math.max(Math.floor((endingAt - drop) / even), 1) }, (_, i) => ({ start: drop + i * even, end: drop + (i + .5) * even, frame: NaN, i: null }));
  const lyric = (a: number, b: number) => plan.texts.filter((x) => x.role === "lyric" && x.start < b && x.end > a).map((x) => x.text).join(" "), used: number[] = [], list: Beat[] = [], chosen = edit.each[slot] ?? {}; let x = 320, nears = 0;
  marks.forEach((m, k) => {
    const next = marks[k + 1]?.start ?? endingAt, s = Number.isNaN(m.frame) ? undefined : senses[senseAt(m.frame, frames)], start = k ? Math.max(m.start - .12, list.at(-1)!.start + .4) : drop, end = next - start < 1.9 ? next - .12 : Math.min(Math.max(m.end, start + 1.25), next - 1), own = m.i === null ? undefined : chosen[m.i];
    // They keep to the quieter side of the picture, unless it hardly matters.
    if (s) { const [l, r] = s.busy, side = Math.abs(l - r) < .012 ? (k % 2 ? 1 : 0) : l < r ? 0 : 1; x = side ? 760 : 320; } else x = k % 2 ? 760 : 320;
    const tags = feels(s); for (const [t, v] of Object.entries(ABOUT[type])) tags[t as Tag] = (tags[t as Tag] ?? 0) + v; const sung = read(lyric(start, end)).tags; for (const [t, v] of Object.entries(sung)) tags[t as Tag] = (tags[t as Tag] ?? 0) + v * 2; if (!k && !part) { tags.wave = 3; tags.peace = 1.5; tags.smile = 1; }
    const last = list.at(-1), before = used.at(-1), score = (n: number) => { const d = does(n), f = frame(n); let v = (tags[d] ?? 0) * 2.2; for (const mood of MOODS) v += (tags[mood] ?? 0) * (DOES[d].mood[mood] ?? -.1); v -= used.filter((u) => u === n).length * 2.6 + used.filter((u) => u !== n && does(u) === d).length * 1.2 + (before === n ? 4 : 0); if (f === "ride" || f === "card") v -= 4; if (f === "close") v -= !edit.closer && whole.length ? 99 : k === 0 ? 2 : nears > (k + 1) * .45 || (last?.near && whole.length > 2) ? 2.6 : -.35; if (d === "stand" || d === "sleep" || d === "mad") v -= sung[d] ? 0 : 1.2; if (d === "cry" && !(tags.sad ?? 0)) v -= 2; return v + ((seed + n * 37 + k * 11) % 17) / 50; };
    if (own === LEAVES) { list.push({ start, end: next, pose: -1, x, near: false, does: "stand", frame: "whole", going: false, turn: start, rgb: s?.rgb ?? [128, 128, 128], light: s?.light ?? .5, stop: m.i }); return; }
    const pose = own !== undefined && cast[own] ? own : pickBest(all, score), near = frame(pose) === "close"; used.push(pose); if (near) nears++;
    // First they look at it. The face changes on the next beat.
    // The same clothes, or the change would be of shirt rather than of heart.
    const look = near ? all.filter((n) => n !== pose && frame(n) === "close" && does(n) === "stand" && apart(n, pose) < 60).sort((a, b) => apart(a, pose) - apart(b, pose) || cast[b].h - cast[a].h)[0] : frame(base) === "whole" && base !== pose ? base : undefined, turn = look === undefined ? start : Math.min(drop + Math.ceil((start + .42 - drop) / beat) * beat, end - .8), mood = { rgb: s?.rgb ?? [128, 128, 128], light: s?.light ?? .5 } as const, rgb = [...mood.rgb] as [number, number, number];
    list.push({ start, end, pose, x, near, does: does(pose), frame: frame(pose), going: false, ...(look !== undefined && turn > start + .15 ? { calm: look } : {}), turn: turn > start + .15 ? turn : start, rgb, light: mood.light, stop: m.i });
    if (next - end > .3) list.push({ start: end, end: next - .12, pose: base, x, near: frame(base) === "close", does: does(base), frame: frame(base), going: true, turn: end, rgb, light: mood.light, stop: null });
  });
  // On the way, they head for where they will stand next.
  list.forEach((b, i) => { if (b.going) b.x = list[i + 1]?.x ?? b.x; b.end = list[i + 1]?.start ?? endingAt; });
  // ---------- goodbye ----------
  const last = list.at(-1)!, bye = pickBest(all, (n) => ({ wave: 4, peace: 3.4, heart: 3, thumbs: 2.8, wink: 2.2, smile: 2, laugh: 1.6, stand: 1 } as Partial<Record<Doing, number>>)[does(n)] ?? 0), leave = plan.loop ? endingAt + Math.min((plan.duration - endingAt) * .55, 1.6) : plan.duration;
  if (plan.outro || plan.loop) list.push({ start: endingAt, end: leave, pose: bye, x: 540, near: frame(bye) === "close", does: does(bye), frame: frame(bye), going: false, turn: endingAt, rgb: last.rgb, light: last.light * .7, stop: null }); else last.end = plan.duration;
  // The closing words go above them, and sung words stay up there too.
  const texts = plan.texts.map((x) => (plan.theme && plan.theme !== "plain" && x.role !== "lyric" ? x : x.role === "ending" ? { ...x, y: plan.cut === "twist" ? x.y : .25 } : x.role === "link" ? { ...x, y: .355 } : x.role === "lyric" ? { ...x, y: .27 } : x));
  return { ...plan, texts, host: { list, from: drop, until: leave, size: edit.size, lips: edit.lips, seed } };
}

/** Every picture a plan needs. */
export const posesOf = (plan: Plan | null) => [...new Set([...(plan?.acts ? [plan.acts.face, ...plan.acts.list.flatMap((a) => [a.pose, ...(a.calm !== undefined ? [a.calm] : [])])] : []), ...(plan?.host?.list.flatMap((b) => [b.pose, ...(b.calm !== undefined ? [b.calm] : [])]) ?? [])])].filter((n) => n >= 0);
