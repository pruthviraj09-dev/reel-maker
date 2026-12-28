import type { Plan, Text } from "./director.ts";
import type { Song } from "./song.ts";

export type Singing = "words" | "fill" | "big" | "line";
export const SINGING: [Singing, string][] = [["words", "Word by word"], ["fill", "Fills in as it's sung"], ["big", "One big word at a time"], ["line", "Whole line"]];
/** Times are seconds into the song, so they hold when the reel's opening or length changes. */
export type Lyrics = { text: string; times: number[]; hidden?: boolean; offset?: number; wordTimes?: number[][]; lineEnds?: number[]; how: Singing };
export const NO_LYRICS: Lyrics = { text: "", times: [], how: "words" };
/** Headings such as [Chorus] are left out. */
export const linesOf = (l: Pick<Lyrics, "text">) => l.text.split("\n").map((x) => x.trim()).filter((x) => x && !/^[[(][^\])]*[\])]:?$/.test(x)).slice(0, 150);
/** Lyrics copied with their times, like "[01:12.30] a line", don't need tapping. */
export function timed(text: string): { text: string; times: number[] } | null {
  const rows = text.split("\n").flatMap((row) => { const at = [...row.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)], say = row.replace(/\[[^\]]*\]|<[^>]*>/g, "").trim(); return say ? at.map((m) => ({ t: +m[1] * 60 + +m[2].replace(":", "."), say })) : []; }).sort((a, b) => a.t - b.t).slice(0, 150);
  return rows.length > 0 ? { text: rows.map((r) => r.say).join("\n"), times: rows.map((r) => r.t) } : null;
}
/** A line that comes before the reel begins. */
export const UNSUNG = -9;
export function firstSung(times: number[]) {
  const first = times.findIndex(t => t !== UNSUNG);
  return first < 0 ? times.length : first;
}

/** When each line is sung, in song time. Lines nobody has timed yet are spread along the beat. */
export function lineTimes(l: Lyrics, plan: Plan, song: Song, least = 0) {
  const lines = linesOf(l), beat = plan.beat, from = plan.songStart + plan.drop, room = plan.endingAt - plan.drop, own = l.times.slice(0, lines.length);
  const left = lines.length - own.filter((t) => t === UNSUNG).length, step = Math.max(2, Math.ceil(least / beat / 2) * 2, Math.min(8, Math.floor(room / beat / Math.max(left, 1) / 2) * 2)) * beat, out = [...own];
  while (out.length < lines.length) out.push(out.length && out.at(-1) !== UNSUNG ? out.at(-1)! + step : from);
  return out.map((t) => t === UNSUNG ? UNSUNG : Math.min(Math.max(0, t + (l.offset ?? 0)), song.buffer.duration));
}

/** Adds the lines to a finished plan. They only show between the opening and the ending. */
export function withLyrics(plan: Plan, l: Lyrics, song: Song, calm?: (t: number) => number, least = 0): Plan {
  const lines = linesOf(l); if (!lines.length) return plan;
  const times = lineTimes(l, plan, song, least), texts: Text[] = [], high = [.3, .64, .32, .66, .5];
  lines.forEach((text, i) => {
    // Cutting the song can move lines past each other, or leave several on the same join. Only the last of those is sung.
    if (times[i] === UNSUNG || times.some((t, k) => k > i && Math.abs(t - times[i]) < .05)) return; const after = Math.min(Infinity, ...times.filter((t) => t > times[i] + .05));
    const cue = times[i] - plan.songStart;
    const timedNext = Number.isFinite(after) && times.slice(0, l.times.length).includes(after);
    const vocalEnd = l.lineEnds?.[i];
    const limit = vocalEnd ? vocalEnd + (l.offset ?? 0) - plan.songStart : timedNext ? Infinity : cue + 4;
    const until = Math.min(after - plan.songStart, limit, song.buffer.duration - plan.songStart);
    const start = Math.max(cue, plan.drop), end = Math.min(until, plan.endingAt);
    if (end <= start) return;
    const wordStarts = l.wordTimes?.[i]?.map(t => Math.max(0, t - l.times[i]));
    texts.push({ role: "lyric", nth: i, wordStarts, hidden: l.hidden, cue, text, start, end, style: "rise", y: calm ? calm((start + end) / 2) : high[i % high.length], how: l.how, gap: (until - cue) / text.split(/\s+/).length });
  });
  return { ...plan, texts: [...plan.texts, ...texts] };
}
