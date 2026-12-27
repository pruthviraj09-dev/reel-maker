import type { Plan } from "./director.ts";
import { ENERGY_RATE, type Song } from "./song.ts";

/** One stretch of a song, in seconds of the original file. The reel plays the pieces one after another. `song` is its place in the list of songs, and `blend` fades it in over the piece before. */
export type Piece = { id: number; song: number; from: number; to: number; gain: number; blend?: boolean };
/** A moment in the original file, and the piece it was picked in. It survives trimming, moving and deleting. */
export type Anchor = { id: number; song: number; at: number };

export const whole = (song: Song): Piece[] => [{ id: 1, song: 0, from: 0, to: song.buffer.duration, gain: 1 }];
export const beatOf = (song: Song) => 60 / song.bpm;
/** The song whose beat the reel follows: the first one, for as long as any of it is used. */
export const leadOf = (p: Piece[], songs: Song[]) => (p.some((x) => x.song === 0) ? songs[0] : songs[p[0].song]);
export const startsOf = (p: Piece[]) => { let t = 0; return p.map((x) => { const s = t; t += x.to - x.from; return s; }); };
export const lengthOf = (p: Piece[]) => p.reduce((s, x) => s + x.to - x.from, 0);
/** The nearest beat of the original song. Pieces cut on beats always join in time. */
export const snap = (song: Song, t: number, on = true) => { const b = beatOf(song), x = on ? song.firstBeat + Math.round((t - song.firstBeat) / b) * b : t; return Math.min(Math.max(x, 0), song.buffer.duration); };
const id = (p: Piece[]) => Math.max(0, ...p.map((x) => x.id)) + 1;

export function toSource(p: Piece[], t: number): Anchor {
  const s = startsOf(p); let i = p.length - 1; while (i > 0 && s[i] > t + 1e-6) i--;
  return { id: p[i].id, song: p[i].song, at: Math.min(Math.max(p[i].from + t - s[i], p[i].from), p[i].to) };
}
/** Where a moment is now, or null when none of its song is left. */
export function toEdited(p: Piece[], a: Anchor): number | null {
  const s = startsOf(p), holds = (x: Piece) => x.song === a.song && a.at >= x.from - 1e-6 && a.at < x.to - 1e-6; let i = p.findIndex((x) => x.id === a.id && holds(x)); if (i < 0) i = p.findIndex(holds);
  // The moment was cut away, so use the join it left behind.
  if (i < 0) { const far = (x: Piece) => (x.song !== a.song ? Infinity : a.at < x.from ? x.from - a.at : a.at - x.to); i = p.reduce((best, x, k) => (far(x) < far(p[best]) - 1e-6 ? k : best), 0); if (p[i].song !== a.song) return null; }
  return s[i] + Math.min(Math.max(a.at, p[i].from), p[i].to) - p[i].from;
}

/** Shortest piece when cuts are free of the beat, in seconds. */
const LEAST = .1;
/** Cuts a piece in two at a moment of the edited song. Gives the same list back when there is no room. */
export function split(p: Piece[], t: number, songs: Song[], onBeat: boolean): Piece[] {
  const a = toSource(p, t), i = p.findIndex((x) => x.id === a.id), x = p[i], lead = leadOf(p, songs), song = songs[x.song], beat = beatOf(lead), at = song === lead || !onBeat ? snap(song, a.at, onBeat) : x.from + Math.round((a.at - x.from) / beat) * beat, least = onBeat ? beat - .01 : LEAST; if (at - x.from < least || x.to - at < least) return p;
  return [...p.slice(0, i), { ...x, to: at }, { ...x, id: id(p), from: at, blend: false }, ...p.slice(i + 1)];
}
export const drop = (p: Piece[], which: number) => (p.length > 1 ? p.filter((x) => x.id !== which) : p);
export const repeat = (p: Piece[], which: number) => p.flatMap((x) => (x.id === which ? [x, { ...x, id: id(p) }] : [x]));
export function shift(p: Piece[], which: number, by: number) { const i = p.findIndex((x) => x.id === which), j = i + by; if (i < 0 || j < 0 || j >= p.length) return p; const q = [...p]; [q[i], q[j]] = [q[j], q[i]]; return q; }
/** Eight beats of a song's best part, or as many seconds as asked for. Its volume is set to sit level with the first song. */
export function best(songs: Song[], which: number, lead: Song, seconds?: number): Omit<Piece, "id"> {
  const song = songs[which], D = song.buffer.duration, beat = beatOf(lead), n = Math.min(seconds ?? beat * 8, Math.floor(D / beat + 1e-6) * beat); let from = snap(song, song.drop); while (from + n > D + 1e-6 && from > 0) from = Math.max(from - beatOf(song), 0);
  return { song: which, from, to: Math.min(from + n, D), gain: which ? Math.round(Math.min(Math.max(loud(songs[0]) / loud(song), .2), 2) * 20) / 20 : 1 };
}
/** Puts a new piece in at a moment of the edited song, and everything after it moves later. */
export function insert(p: Piece[], t: number, piece: Omit<Piece, "id">, songs: Song[], onBeat: boolean): Piece[] {
  const spot = toSource(p, t), q = split(p, t, songs, onBeat); let i = q.findIndex((x) => x.id === spot.id); const x = p.find((x) => x.id === spot.id)!; if (q !== p || spot.at - x.from > x.to - spot.at) i++;
  return [...q.slice(0, i), { ...piece, id: id(q) }, ...q.slice(i)];
}
/** Moves one end of a piece, or the whole window it plays when `end` is "both". A song with a tempo of its own starts on its own beat, but lasts whole beats of the leading song, so the music after it stays in time. */
export function trim(x: Piece, end: "from" | "to" | "both", by: number, songs: Song[], lead: Song, onBeat: boolean): Piece {
  const song = songs[x.song], D = song.buffer.duration, least = onBeat ? beatOf(lead) : LEAST;
  if (end === "both") { const n = x.to - x.from; let from = snap(song, x.from + by, onBeat); from = Math.min(Math.max(from, 0), D - n); return { ...x, from, to: from + n }; }
  if (onBeat && song !== lead) {
    const from = end === "from" ? Math.max(Math.min(snap(song, x.from + by), D - least), 0) : x.from, n = Math.min(Math.max(Math.round(((end === "to" ? x.to + by : x.to) - from) / least), 1), Math.max(Math.floor((D - from) / least + 1e-6), 1)) * least; return { ...x, from, to: Math.min(from + n, D) };
  }
  if (end === "from") return { ...x, from: Math.max(Math.min(snap(song, x.from + by, onBeat), x.to - least), 0) };
  return { ...x, to: Math.min(Math.max(snap(song, x.to + by, onBeat), x.from + least), D) };
}

const heard = new WeakMap<AudioBuffer, number>();
/** How loud the louder quarter of a song is. */
export function loud(song: Song) {
  const known = heard.get(song.buffer); if (known) return known; const L = song.buffer.getChannelData(0), W = Math.floor(song.buffer.sampleRate / 5), all: number[] = [];
  for (let i = 0; i + W <= L.length; i += W) { let s = 0, n = 0; for (let j = i; j < i + W; j += 6) { s += L[j] * L[j]; n++; } all.push(s / n); } all.sort((a, b) => b - a);
  const top = all.slice(0, Math.max(Math.ceil(all.length / 4), 1)), x = Math.max(Math.sqrt(top.reduce((a, b) => a + b, 0) / top.length), 1e-4); heard.set(song.buffer, x); return x;
}
/** How much faster a song would have to play to share the leading song's beat. Half and double time count as the same beat. */
export const pull = (song: Song, lead: Song) => { const k = lead.bpm / song.bpm; return k / 2 ** Math.round(Math.log2(k)); };

/** Seconds the next piece fades up before a join, so its first beat lands at full strength. */
const BLEND = .012;
/** The pieces laid end to end. Everything after this treats them as one ordinary song. */
export function assemble(songs: Song[], p: Piece[], start: number): Song {
  const lead = leadOf(p, songs), b = beatOf(lead), sr = lead.buffer.sampleRate, S = startsOf(p), at = S.map((t) => Math.round(t * sr)), total = Math.round(lengthOf(p) * sr), buffer = new AudioBuffer({ numberOfChannels: 2, length: Math.max(total, 1), sampleRate: sr });
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    p.forEach((x, i) => {
      const own = songs[x.song].buffer, src = own.getChannelData(Math.min(ch, own.numberOfChannels - 1)), a = Math.round(x.from * sr), end = at[i + 1] ?? total, cut = src.subarray(a, Math.min(a + end - at[i], src.length)); out.set(cut, at[i]); if (x.gain !== 1) for (let j = at[i]; j < end; j++) out[j] *= x.gain;
      const before = p[i - 1]; if (!before || (before.song === x.song && Math.abs(before.to - x.from) < 1e-4 && before.gain === x.gain)) return;
      const n = Math.min(Math.round((x.blend ? b * 2 : BLEND) * sr), at[i] - at[i - 1]); for (let j = 1; j <= n; j++) { const k = 1 - j / (n + 1), o = at[i] - j; out[o] = out[o] * Math.cos(k * Math.PI / 2) + (src[a - j] ?? 0) * x.gain * Math.sin(k * Math.PI / 2); }
    });
    const tail = Math.min(Math.round(.25 * sr), total), end = p.at(-1)!; if (end.to < songs[end.song].buffer.duration - .01) for (let j = 0; j < tail; j++) out[total - 1 - j] *= j / tail;
  }
  const top = loud(songs[0]), level = songs.map((s) => (s === songs[0] ? 1 : loud(s) / top)), energy = Array.from({ length: Math.max(Math.floor(lengthOf(p) * ENERGY_RATE), 1) }, (_, k) => { const a = toSource(p, (k + .5) / ENERGY_RATE), x = p.find((x) => x.id === a.id)!; return Math.min((songs[x.song].energy[Math.floor(a.at * ENERGY_RATE)] ?? 0) * x.gain * level[x.song], 1); });
  const k = p.findIndex((x) => songs[x.song] === lead);
  return { ...lead, name: [...new Set(p.map((x) => songs[x.song].name))].join(", "), buffer, energy, firstBeat: (((S[k] + lead.firstBeat - p[k].from) % b) + b) % b, drop: 0, start };
}
/** Puts a finished plan at its place in a cut song, with a beat falling where the reel opens. */
export function settle<T extends Plan>(plan: T, song: Song): T { if (song.start === undefined) return plan; const b = beatOf(song); return { ...plan, songStart: Math.round((song.start + plan.drop - song.firstBeat) / b) * b + song.firstBeat - plan.drop }; }

/** Moves the start back, whole bars at a time, when the song would run out before the reel does. */
export function within<T extends Plan>(plan: T, song: Song): T { const over = plan.songStart + plan.duration - song.buffer.duration, bar = beatOf(song) * 4; if (over <= .05 || song.buffer.duration < plan.duration + bar) return plan; return { ...plan, songStart: plan.songStart - Math.ceil(over / bar) * bar }; }

/** Loudest moments of a song, for drawing it closely. */
export const FINE = 200;
const drawn = new WeakMap<AudioBuffer, Float32Array>();
export function fine(buffer: AudioBuffer) {
  const known = drawn.get(buffer); if (known) return known;
  const L = buffer.getChannelData(0), hop = buffer.sampleRate / FINE, n = Math.floor(L.length / hop), out = new Float32Array(n); let top = 1e-6;
  for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(i * hop), e = Math.floor((i + 1) * hop); j < e; j += 4) { const x = Math.abs(L[j]); if (x > m) m = x; } out[i] = m; if (m > top) top = m; }
  for (let i = 0; i < n; i++) out[i] /= top; drawn.set(buffer, out); return out;
}
