import type { Act, CastEdit } from "./cast.ts";
import type { Text } from "./director.ts";
import type { Doing } from "./feeling.ts";
import type { Pose } from "./types.ts";

/** Things a character does to the words, to the screen, or to themselves. */
export const TRICKS = [["lean", "Leans on the words"], ["kick", "Kicks a word away"], ["catch", "Catches a word"], ["smash", "Rides through the words"], ["knock", "Knocks on the screen"], ["outfit", "Changes clothes"]] as const;
export type Trick = (typeof TRICKS)[number][0];
/** `at` is the moment it happens, and `word` is the word it happens to. */
export type Stunt = { kind: Trick; at: number; word: number; hits?: number[] };

const GARMENT = /jacket|hoodie|suit|coat|blazer|sweater|shirt|\btee\b|dress|saree|sari|kurta|sherwani|lehenga|outfit|costume|uniform|gown|leather|kimono|formal/i, OUTER = /jacket|suit|coat|blazer|leather|sherwani|lehenga|gown|costume|formal/i;
/** The same pose in other clothes. The plainer one comes first. */
export function outfits(cast: Pose[], does: (n: number) => Doing, frame: (n: number) => Pose["frame"]): [number, number][] {
  const out: { pair: [number, number]; good: number }[] = [], plain = cast.map((_, n) => n).filter((n) => (frame(n) === "whole" || frame(n) === "close") && does(n) === "stand"), extras = (n: number) => cast[n].name.split(/[^a-z]+/i).length;
  for (const a of plain) for (const b of plain) {
    if (a === b || frame(a) !== frame(b)) continue; const named = GARMENT.test(cast[b].name) && cast[a].name.match(GARMENT)?.[0].toLowerCase() !== cast[b].name.match(GARMENT)?.[0].toLowerCase(), off = Math.max(...cast[a].wear.map((v, i) => Math.abs(v - cast[b].wear[i]))); if (!named && off < 48) continue;
    if (!named && a > b) continue; const shape = Math.abs(cast[a].w / cast[a].h - cast[b].w / cast[b].h); if (shape > .28) continue;
    out.push({ pair: [a, b], good: (named ? 2 : 0) + (OUTER.test(cast[b].name) ? 1 : 0) - (OUTER.test(cast[a].name) ? 2 : 0) - extras(a) * .1 - shape * 2 + Math.min(cast[a].h, cast[b].h) / 4000 });
  }
  return out.sort((x, y) => y.good - x.good).map((x) => x.pair);
}

/** What each picture is able to do. */
export function able(k: Trick, a: Pick<Act, "frame" | "does" | "start" | "end">, words: number, dressed: boolean) {
  const long = a.end - a.start; if (a.frame === "card") return false;
  if (k === "smash") return a.frame === "ride" && words > 0 && long > 1.7; if (k === "outfit") return dressed && a.frame !== "ride" && long > 1.4; if (k === "knock") return a.frame !== "ride" && long > 1.75;
  if (a.does === "ride" || !words) return false; if (k === "lean") return a.frame === "whole" && long > 1.5 && a.does !== "jump"; if (k === "kick") return a.frame === "whole" && long > 1.9 && words > 1; return words > 1 && long > 1.5;
}
const startOf = (x: Text, n: number) => (x.cue ?? x.start) + (x.wordStarts?.[n] ?? n * (x.gap ?? .3));
/** Finds the moment for it, on the beat. Null means the line leaves no time. */
export function plot(k: Trick, a: Act, x: Text | undefined, beat: number, drop: number): Stunt | null {
  const on = (t: number, step = beat) => drop + Math.round((t - drop) / step) * step, count = x ? x.text.split(/\s+/).length : 0;
  if (k === "knock") { const step = Math.min(Math.max(beat / 2, .2), .3); let at = on(a.start + Math.min(1, (a.end - a.start) * .4)); if (at < a.start + .62) at += beat; if (at + step * 2 > a.end - .4) at = a.end - .4 - step * 2; return at > a.start + .4 ? { kind: k, at, word: -1, hits: [at, at + step, at + step * 2] } : null; }
  if (k === "outfit") return null; if (!x) return null;
  // Nobody has timed these words, so they can come a little sooner and leave room for what happens to them.
  const need = k === "kick" ? 1.75 : k === "smash" ? 1.15 : k === "catch" ? .75 : 0; if (!x.wordStarts && need && count > 1) x.gap = Math.min(x.gap ?? .3, Math.max((a.end - need - (x.cue ?? x.start)) / (count - 1), .14), k === "smash" ? .36 : k === "catch" ? .5 : 9);
  if (x.how === "big" || x.how === "fill") x.how = "words"; x.world = true; const last = count - 1, sung = startOf(x, last);
  if (k === "smash") { const at = Math.max(on(sung + .45, beat / 2), a.start + .9, sung + .25); const by = Math.min(at, a.end - .75); return by >= sung + .1 ? { kind: k, at: by, word: -1 } : null; }
  if (k === "lean") return { kind: k, at: Math.min(a.start + .85, a.end - .7), word: -1 };
  if (k === "catch") return sung < a.end - .5 ? { kind: k, at: Math.max(sung + .1, a.start + .55), word: last } : null;
  for (let n = last; n > 0; n--) { const fall = Math.max(startOf(x, n) + .34, a.start + .5); if (fall + 1.3 < a.end) { let at = on(fall + .66, beat / 2); while (at < fall + .56) at += beat / 2; return { kind: k, at: Math.min(at, a.end - .72), word: n }; } } return null;
}

const SAYS: [Trick, RegExp][] = [["kick", /\b(kick|hate|leave me|go away|get out|shut|bye|move|dur|hat ja|nikal)/i], ["smash", /\b(crash|smash|break|broke|through|fast|speed|ride|tod|toot)/i], ["catch", /\b(catch|hold|fall|star|got you|take|thaam|pakad|gir)/i], ["lean", /\b(lean|rest|stand|wait|cool|chill|sahara|intezaar|ruk)/i], ["knock", /\b(knock|door|open|hello|hey|listen|look|see|let me|darwaza|khol|suno|dekh)/i]];
const LIKES: Partial<Record<Doing, Trick[]>> = { arms: ["lean"], stand: ["lean", "kick"], tip: ["lean"], smirk: ["lean", "knock"], listen: ["lean"], coffee: ["lean"], skate: ["kick"], jump: ["kick", "catch"], peace: ["knock", "catch"], wave: ["knock", "catch"], thumbs: ["knock", "catch"], gasp: ["catch", "knock"], mad: ["catch", "knock"], sing: ["catch"], ride: ["smash"], heart: ["catch"], wink: ["knock"] };
/** Spreads a few tricks over the reel. The first, best fitting one wins, and none comes twice until the others have had a turn. */
export function choose(list: Act[], e: Pick<CastEdit, "wordplay" | "frame">, counts: number[], seed: number, taken: (i: number) => boolean): (Trick | null)[] {
  const out: (Trick | null)[] = list.map(() => null), used = new Map<Trick, number>(), most = Math.max(1, Math.round(list.length * (list.every((a) => a.frame === "ride") ? .3 : .45))); let n = 0;
  const order = list.map((a, i) => ({ i, best: TRICKS.map(([k]) => k).filter((k) => (k === "knock" ? e.frame : k !== "outfit" && e.wordplay) && able(k, a, counts[i], false)) }));
  const worth = (i: number, k: Trick) => { const a = list[i], likes = LIKES[a.does] ?? []; return (SAYS.some(([q, r]) => q === k && r.test(a.line)) ? 3 : 0) + (likes[0] === k ? 1.6 : likes.includes(k) ? 1 : 0) + (k === "smash" ? 1.6 : 0) - (used.get(k) ?? 0) * 3 - (k === "knock" && a.near ? .4 : 0) + (i ? 0 : -.5) + ((seed + i * 13 + k.length * 7) % 10) / 14; };
  while (n < most) { let top: { i: number; k: Trick; v: number } | null = null; for (const { i, best } of order) { if (out[i] || taken(i)) continue; const beside = [i - 1, i + 1].filter((q) => out[q] || (q >= 0 && q < list.length && taken(q))).length; for (const k of best) { const v = worth(i, k) - beside * .9; if (!top || v > top.v) top = { i, k, v }; } } if (!top || top.v < .5) break; out[top.i] = top.k; used.set(top.k, (used.get(top.k) ?? 0) + 1); n++; }
  return out;
}
