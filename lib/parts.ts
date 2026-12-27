import { direct, LONGEST, PACE, type Extra, type Plan } from "./director.ts";
import type { CutId, Words } from "./hooks.ts";
import { settle } from "./cuts.ts";
import type { Song } from "./song.ts";
import type { Tune } from "./tune.ts";
import { FPS, SAMPLE, type Film } from "./types.ts";

export type Part = { from: number; to: number };
/** A part shorter than this isn't worth posting on its own. */
const SHORTEST = 9;
export const mostParts = (frames: number) => Math.max(1, Math.min(12, Math.floor(frames / FPS / SHORTEST)));

/** Roughly what the opening and ending take out of a full-length reel. */
const WORDS = 7.5;
/** One reel for as long as it fits. A second part only once the site needs more than a full-length reel. */
export function wantedParts(frames: number, cut: CutId, speed: number) {
  const fits = (LONGEST - WORDS) * (cut === "journey" ? PACE.journey : PACE.ride) * Math.min(speed, 1.6);
  return Math.min(Math.max(Math.ceil(frames / FPS / fits - .08), 1), mostParts(frames));
}

/** Divides the film where the site itself changes scene, as near as possible to equal lengths. */
export function split(film: Film, count: number): Part[] {
  const last = film.frames - 1, cuts = [0];
  for (let i = 1; i < count; i++) {
    const ideal = film.frames * i / count, reach = film.frames / count * .22; let at = Math.round(ideal), top = -1;
    for (let k = Math.ceil((ideal - reach) / SAMPLE); k * SAMPLE <= ideal + reach; k++) { const x = film.looks[k]; if (!x) break; const score = x.change * (1 - .5 * Math.abs(k * SAMPLE - ideal) / reach); if (score > top) { top = score; at = k * SAMPLE; } }
    cuts.push(at);
  }
  // Each part begins a moment before the last one ended, so nothing is missed between posts.
  return cuts.map((from, i) => ({ from: i ? Math.max(Math.floor((from - FPS * .7) / SAMPLE) * SAMPLE, 0) : 0, to: Math.min((cuts[i + 1] ?? film.frames) - 1, last) }));
}

const AGAIN: Record<CutId, string> = { wall: "keep going", place: "keep going", twist: "still just a website", dare: "keep going", journey: "keep scrolling" };
/** Later parts say where they are, and every part but the last points to the next. */
export function wordsForPart(words: Words, cut: CutId, part: number, of: number): Words {
  if (of < 2) return words;
  return { ...words, ...(part ? { first: `${cut === "dare" ? "ok " : ""}part ${part + 1}`, second: AGAIN[cut] } : {}), ...(part < of - 1 ? { ending: `part ${part + 2} is on my page` } : {}) };
}

/** Directs every part. The song carries on from one part to the next while there is enough of it left. */
export function series(film: Film, song: Song, cut: CutId, parts: Part[], tune: Pick<Tune, "speed" | "linger" | "hand">, words: (part: number) => Words, moved: (part: number) => Record<number, number>, drops: Record<number, number>, extra: Extra = {}): Plan[] {
  const plans: Plan[] = []; let next = song.drop, home = song.drop;
  parts.forEach((p, i) => {
    const piece: Film = { ...film, frames: p.to - p.from + 1, looks: film.looks.slice(p.from / SAMPLE, Math.floor(p.to / SAMPLE) + 1) };
    const own = Object.fromEntries(Object.entries(moved(i)).map(([k, v]) => [k, v - p.from]));
    const at = (drop: number) => direct(piece, { ...song, drop }, cut, words(i), own, tune, extra);
    // A cut song plays in order from its start, so the first part decides where the opening falls.
    if (!i && song.start !== undefined) home = (({ songStart, drop }) => songStart + drop)(settle(at(0), song));
    let drop = i ? drops[i] ?? next : home, plan = at(drop);
    if (i && drops[i] === undefined && drop + plan.duration - plan.drop > song.buffer.duration) { drop = home; plan = at(drop); }
    const bar = 240 / song.bpm; next = drop + Math.round((plan.endingAt - plan.drop) / bar) * bar;
    // Back to frame numbers of the whole film.
    plans.push({ ...plan, shots: plan.shots.map((s) => ({ ...s, keys: s.keys.map((k) => ({ ...k, f: k.f + p.from })) })), stops: plan.stops.map((s) => ({ ...s, from: s.from + p.from, to: s.to + p.from })), whole: film.frames - 1, tag: parts.length > 1 ? `part ${i + 1} of ${parts.length}` : "" });
  });
  return plans;
}
