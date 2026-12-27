import type { Plan, Text } from "./director.ts";
import type { Song } from "./song.ts";

export type Singing = "words" | "fill" | "big" | "line";
export const SINGING: [Singing, string][] = [["words", "Word by word"], ["fill", "Fills in as it's sung"], ["big", "One big word at a time"], ["line", "Whole line"]];
/** Times are seconds into the song, so they hold when the reel's opening or length changes. */
export type Lyrics = { text: string; times: number[]; how: Singing };
export const NO_LYRICS: Lyrics = { text: "", times: [], how: "words" };
export const linesOf = (l: Lyrics) => l.text.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 60);

/** When each line is sung, in song time. Lines nobody has timed yet are spread along the beat. */
export function lineTimes(l: Lyrics, plan: Plan, song: Song) {
  const lines = linesOf(l), beat = plan.beat, from = plan.songStart + plan.drop, room = plan.endingAt - plan.drop, own = l.times.slice(0, lines.length);
  const step = Math.max(2, Math.min(8, Math.floor(room / beat / Math.max(lines.length, 1) / 2) * 2)) * beat, out = [...own];
  while (out.length < lines.length) out.push(out.length ? out.at(-1)! + step : from);
  return out.map((t) => Math.min(t, song.buffer.duration));
}

/** Adds the lines to a finished plan. They only show between the opening and the ending. */
export function withLyrics(plan: Plan, l: Lyrics, song: Song, calm?: (t: number) => number): Plan {
  const lines = linesOf(l); if (!lines.length) return plan;
  const times = lineTimes(l, plan, song), texts: Text[] = [], high = [.3, .64, .32, .66, .5];
  lines.forEach((text, i) => {
    // Cutting the song can move lines past each other, or leave several on the same join. Only the last of those is sung.
    if (times.some((t, k) => k > i && Math.abs(t - times[i]) < .05)) return; const after = Math.min(Infinity, ...times.filter((t) => t > times[i] + .05));
    const start = Math.max(times[i] - plan.songStart, plan.drop + .05), end = Math.min(after - plan.songStart, times[i] - plan.songStart + 4, plan.endingAt - .05); if (end - start < .35) return;
    texts.push({ role: "lyric", text, start, end, style: "rise", y: calm ? calm((start + end) / 2) : high[i % high.length], how: l.how, gap: Math.min(plan.beat / 2, (end - start) * .7 / text.split(/\s+/).length) });
  });
  return { ...plan, texts: [...plan.texts, ...texts] };
}
