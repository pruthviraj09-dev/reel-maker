import { linesOf, UNSUNG } from "./lyrics.ts";

export type Chunk = { text: string; timestamp: [number, number | null] };
export type Match = { times: number[]; words: number[][]; ends: number[]; heard: number };

// Hindi script and Roman spellings are both boiled down to the same consonants, so "प्यार", "pyaar" and "pyar" are all "pyr".
const HINDI = "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहंँ", LATIN = "kkggnccjjnttddnttddnpfbbmyrlwssshnn";
export const key = (word: string) => word.toLowerCase().normalize("NFD").replace(/[क-हंँ]/g, (c) => LATIN[HINDI.indexOf(c)] ?? c)
  .replace(/ph/g, "f").replace(/([csktdgbj])h/g, "$1").replace(/v/g, "w").replace(/z/g, "j").replace(/q/g, "k").replace(/[aeiou\p{M}\u0904-\u0914]|[^\p{L}]/gu, "").replace(/(.)\1+/gu, "$1");
/** Sounds that are easily heard as each other. */
const NEAR = ["td", "kgc", "bpfw", "scj", "mn", "rl"], close = (a: string, b: string) => NEAR.some((x) => x.includes(a) && x.includes(b));

const COMMON = new Set("hai hain hoon hun ho hoga tum tera teri tere mera meri mere mujhe tujhe tujhko mujhko humko dil nahi nahin nai kya kyun kyu kaise kahan jahan yahan pyaar pyar ishq ka ki ke ko mein aur bhi jo woh yeh ye hum ab koi kuch jab tab phir fir raha rahi rahe tha thi zindagi jaan aaj kal raat baat saath bina apna apni apne karta karti karun kar gaya gayi gaye jaana aana wala wali".split(" "));
/** Hindi can be told from the words themselves, in either script. That is surer than guessing it through the music. */
export function isHindi(text: string) {
  if (/[\u0900-\u097f]/.test(text)) return true; const words = text.toLowerCase().match(/\p{L}+/gu) ?? [], known = words.filter((w) => COMMON.has(w));
  return new Set(known).size >= 2 && known.length / words.length > .15;
}

/** Finds the lyrics in what was heard, sound by sound, so misheard, joined and split words still line up. Times are seconds into the song. */
export function align(text: string, chunks: Chunk[], from: number, to: number): Match | null {
  const lines = linesOf({ text }).map((l) => l.split(/\s+/)), A = lines.flatMap((l, i) => l.flatMap((w, j) => [...key(w)].map((c) => ({ i, j, c }))));
  const B = chunks.filter((c) => Number.isFinite(c.timestamp[0])).flatMap((c) => { const k = [...key(c.text)], at = from + c.timestamp[0], long = Math.max((c.timestamp[1] ?? c.timestamp[0] + .25) - c.timestamp[0], .05); return k.map((x, n) => ({ c: x, at: at + n / k.length * long, end: at + (n + 1) / k.length * long })); });
  const n = A.length, m = B.length, w = m + 1; if (!n || !m) return null;
  // The best stretch where both run side by side. Leaving out one sound costs more than leaving out the rest of a verse.
  const OPEN = 3, MORE = .15, best = new Float32Array((n + 1) * w), up = new Float32Array((n + 1) * w).fill(-1e9), left = new Float32Array((n + 1) * w).fill(-1e9), way = new Uint8Array((n + 1) * w); let top = 0, end = 0;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const at = i * w + j, a = A[i - 1].c, b = B[j - 1].c, side = best[at - w - 1] + (a === b ? 3 : close(a, b) ? 1 : -2); up[at] = Math.max(best[at - w] - OPEN, up[at - w] - MORE); left[at] = Math.max(best[at - 1] - OPEN, left[at - 1] - MORE);
    const v = Math.max(0, side, up[at], left[at]); best[at] = v; way[at] = v === 0 ? 0 : v === side ? 1 : v === up[at] ? 2 : 3; if (v > top) { top = v; end = at; }
  }
  if (top < 15) return null;
  const at = lines.map((l) => l.map(() => NaN)), ends = lines.map(() => 0), hits = lines.map(() => 0), all = lines.map((l) => l.reduce((s, x) => s + key(x).length, 0));
  let steps = 0; for (let p = end, gap = 0; p > 0;) {
    if (gap === 2) { if (up[p] !== up[p - w] - MORE) gap = 0; p -= w; continue; } if (gap === 3) { if (left[p] !== left[p - 1] - MORE) gap = 0; p -= 1; continue; }
    if (!way[p]) break; steps++; if (way[p] > 1) { gap = way[p]; continue; }
    const a = A[Math.floor(p / w) - 1], b = B[p % w - 1]; if (a.c === b.c || close(a.c, b.c)) { hits[a.i] += a.c === b.c ? 1 : .5; at[a.i][a.j] = b.at; if (a.j === lines[a.i].length - 1) ends[a.i] = Math.max(ends[a.i], b.end + .18); } p -= w + 1;
  }
  // Any two texts share a few sounds. The right words score well all the way along.
  if (top / steps < .9) return null;
  let past = from; const times = at.map((row, i) => {
    const first = row.findIndex(Number.isFinite); if (first < 0 || hits[i] < Math.max(all[i] * .5, 1)) return UNSUNG;
    const t = Math.max(past, row[first] - first * .3); past = Math.max(...row.filter(Number.isFinite)); return t < to ? t : UNSUNG;
  });
  const heard = times.filter((t) => t !== UNSUNG).length; if (!heard) return null;
  // A line that wasn't made out, but comes between two that were, is still sung there.
  for (let i = 1; i < times.length; i++) if (times[i] === UNSUNG && times[i - 1] !== UNSUNG) {
    let next = i; while (next < times.length && times[next] === UNSUNG) next++; if (next === times.length) break;
    const share = lines.slice(i - 1, next).map((l) => l.length), total = share.reduce((a, b) => a + b, 0), start = times[i - 1], room = times[next] - start; if (room / (next - i + 1) < .9 || room / (next - i + 1) > 9) { i = next; continue; }
    // The line before may be known to end later than its share.
    const spoken = Math.max(...at[i - 1].filter(Number.isFinite)) - start; let sum = 0; const cut = Math.max(share[0] / total * room, Math.min(spoken + .3, room * .8)), rest = total - share[0];
    for (let k = i; k < next; k++) { times[k] = start + cut + sum / rest * (room - cut); at[k].fill(NaN); ends[k] = 0; sum += lines[k].length; } i = next;
  }
  at.forEach((row, i) => {
    if (times[i] === UNSUNG) return; row[0] = times[i]; const stop = ends[i] || Math.min(times.slice(i + 1).find((t) => t !== UNSUNG) ?? to, times[i] + row.length * .6);
    for (let k = 1; k < row.length; k++) if (!Number.isFinite(row[k])) { let next = k + 1; while (next < row.length && !Number.isFinite(row[next])) next++; row[k] = row[k - 1] + Math.max((row[next] ?? stop) - row[k - 1], 0) / (next - k + 1); }
  });
  return { times, words: at, ends, heard };
}
