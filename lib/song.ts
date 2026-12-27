import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from "mediabunny";
import { isVideo } from "./clip.ts";

export const RATE = 48_000;
export type Song = { name: string; buffer: AudioBuffer; bpm: number; firstBeat: number; drop: number; energy: number[];
  /** Set once the song has been cut: the reel then plays it in order from here, instead of lining its drop up with the opening. */
  start?: number;
  /** The same song at its own speed, when it has been sped up or slowed to share another song's beat. */
  own?: Song };
/** `energy` holds this many values a second. */
export const ENERGY_RATE = 10;

export async function readSong(file: File): Promise<Song> {
  const ctx = new OfflineAudioContext(2, 1, RATE);
  let buffer: AudioBuffer;
  try { buffer = isVideo(file) ? await soundOf(file) : await ctx.decodeAudioData(await file.arrayBuffer()); } catch { throw new Error(isVideo(file) ? "No sound could be read from that video. Try an MP4 that plays with sound." : "That file couldn't be read as music. Try an MP3, WAV or M4A."); }
  if (buffer.duration < 8) throw new Error("That song is too short. It needs to be at least 8 seconds.");
  return { name: file.name.replace(/\.[^.]+$/, ""), buffer, ...listen(buffer) };
}

/** Plays a song a little faster or slower, the way a DJ matches two records. */
export async function paced(song: Song, by: number): Promise<Song> {
  const c = new OfflineAudioContext(2, Math.ceil(song.buffer.length / by), RATE), s = c.createBufferSource(); s.buffer = song.buffer; s.playbackRate.value = by; s.connect(c.destination); s.start();
  const buffer = await c.startRendering(), energy = Array.from({ length: Math.ceil(song.energy.length / by) }, (_, i) => song.energy[Math.min(Math.floor(i * by), song.energy.length - 1)]);
  return { ...song, buffer, energy, bpm: song.bpm * by, firstBeat: song.firstBeat / by, drop: song.drop / by, own: song };
}

/** Longest stretch of a video's sound that is used, in seconds. */
const MOST = 600;
/** The sound of a video file, without loading its pictures. */
async function soundOf(file: File) {
  const track = await new Input({ formats: ALL_FORMATS, source: new BlobSource(file) }).getPrimaryAudioTrack(); if (!track || !(await track.canDecode())) throw new Error("silent");
  const first = await track.getFirstTimestamp(), length = Math.min(await track.computeDuration() - first, MOST), out = new OfflineAudioContext(2, Math.max(Math.ceil(length * RATE), 1), RATE);
  for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(first, first + length)) { const s = out.createBufferSource(); s.buffer = buffer; s.connect(out.destination); s.start(Math.max(timestamp - first, 0)); }
  return out.startRendering();
}

/** Finds the tempo, where the beats fall, and the moment the song opens up. */
export function listen(buffer: AudioBuffer) {
  const L = buffer.getChannelData(0), R = buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0), sr = buffer.sampleRate;
  const hop = 480, fps = sr / hop, n = Math.floor(L.length / hop);
  const low = new Float32Array(n), mid = new Float32Array(n), high = new Float32Array(n), all = new Float32Array(n);
  const kLow = 1 - Math.exp(-2 * Math.PI * 150 / sr), kMid = 1 - Math.exp(-2 * Math.PI * 2500 / sr); let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    let l = 0, m = 0, h = 0, t = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) { const x = (L[j] + R[j]) / 2; a += (x - a) * kLow; b += (x - b) * kMid; l += a * a; m += (b - a) ** 2; h += (x - b) ** 2; t += x * x; }
    low[i] = l; mid[i] = m; high[i] = h; all[i] = Math.sqrt(t / hop);
  }
  const hits = new Float32Array(n), db = (x: number) => Math.log10(1e-4 + x);
  for (let i = 2; i < n; i++) hits[i] = Math.max(0, db(low[i]) - db(low[i - 2])) * 1.4 + Math.max(0, db(mid[i]) - db(mid[i - 2])) + Math.max(0, db(high[i]) - db(high[i - 2])) * .6;
  const mean = hits.reduce((x, y) => x + y, 0) / n; for (let i = 0; i < n; i++) hits[i] = Math.max(0, hits[i] - mean);

  // Score each tempo by how much of the attack lands on its best-aligned grid.
  const span = Math.min(n, Math.floor(fps * 90)), begin = Math.floor((n - span) / 2);
  const at = (x: number) => { const i = Math.floor(x), f = x - i; return (hits[i] ?? 0) * (1 - f) + (hits[i + 1] ?? 0) * f; };
  const align = (bpm: number) => {
    const p = fps * 60 / bpm; let best = 0, phase = 0;
    for (let o = 0; o < p; o += 1) { let s = 0, c = 0; for (let x = begin + o; x < begin + span; x += p) { s += Math.max(at(x), at(x - 1), at(x + 1)); c++; } if (s / c > best) { best = s / c; phase = begin + o; } }
    return { best, phase, p };
  };
  let bpm = 100, top = 0;
  const taste = (x: number) => Math.exp(-.5 * (Math.log2(x / 112) / .55) ** 2);
  for (let x = 72; x <= 168; x += .5) { const s = align(x).best * taste(x); if (s > top) { top = s; bpm = x; } }
  top = 0; for (let x = bpm - .5, c = bpm; x <= c + .5; x += .05) { const s = align(x).best; if (s > top) { top = s; bpm = x; } }
  const g = align(bpm), beat = 60 / bpm, firstBeat = (((g.phase / fps) % beat) + beat) % beat;

  const energy: number[] = [], per = fps / ENERGY_RATE;
  for (let i = 0; i < n / per; i++) { let s = 0, c = 0; for (let j = Math.floor(i * per); j < Math.min((i + 1) * per, n); j++) { s += all[j]; c++; } energy.push(c ? s / c : 0); }
  const peak = Math.max(...energy, 1e-6); for (let i = 0; i < energy.length; i++) energy[i] /= peak;
  const avg = (from: number, to: number) => { const s = energy.slice(Math.max(0, Math.round(from * ENERGY_RATE)), Math.max(1, Math.round(to * ENERGY_RATE))); return s.reduce((x, y) => x + y, 0) / Math.max(s.length, 1); };
  let drop = firstBeat, best = -9;
  for (let t = firstBeat; t < Math.max(buffer.duration - 14, firstBeat + beat); t += bpm < 90 ? beat / 2 : beat) {
    if (t < 3 && buffer.duration > 24) continue;
    const s = avg(t, t + 6) * 1.2 - avg(t - 4, t) + (avg(t, t + .5) - avg(t - .5, t)) * .5;
    if (s > best) { best = s; drop = t; }
  }
  return { bpm: Math.round(bpm * 100) / 100, firstBeat, drop, energy };
}

/** An original track made in code, so a reel can be made without a song. */
let made: Promise<Song> | null = null;
export const builtIn = () => (made ??= compose());
async function compose(): Promise<Song> {
  // Two four-bar sections, each with room for its echo, laid end to end.
  const b = .6, part = 16 * b, order = [0, 1, 1, 1, 0, 1, 1], [quiet, full] = await Promise.all([section(false), section(true)]);
  const buffer = new AudioBuffer({ numberOfChannels: 2, length: Math.round((order.length * part + 2) * RATE), sampleRate: RATE });
  for (let ch = 0; ch < 2; ch++) { const out = buffer.getChannelData(ch); order.forEach((k, i) => { const d = (k ? full : quiet).getChannelData(ch), at = Math.round(i * part * RATE); for (let j = 0; j < d.length && at + j < out.length; j++) out[at + j] += d[j]; }); }
  return { name: "Built-in track", buffer, bpm: 60 / b, firstBeat: 0, drop: part, energy: listen(buffer).energy };
}

async function section(full: boolean) {
  const b = .6, bars = 4, c = new OfflineAudioContext(2, RATE * (bars * 4 * b + 2), RATE), out = c.createDynamicsCompressor(); out.connect(c.destination);
  const noise = c.createBuffer(1, RATE * 2, RATE), nd = noise.getChannelData(0); let s = 7; for (let i = 0; i < nd.length; i++) { s = (s * 16807) % 2147483647; nd[i] = s / 1073741823 - 1; }
  const room = c.createConvolver(), ir = c.createBuffer(2, RATE * 2.4, RATE); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823 - 1) * Math.exp(-i / RATE * 2.6); } } room.buffer = ir;
  const wet = c.createGain(); wet.gain.value = .22; room.connect(wet).connect(out);
  const tone = (t: number, len: number, hz: number, type: OscillatorType, vol: number, cut: number, attack = .005, send = true) => {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = hz; f.type = "lowpass"; f.frequency.value = cut;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.setTargetAtTime(0, t + Math.max(attack, len * .55), len * .22);
    o.connect(f).connect(g); g.connect(out); if (send) g.connect(room); o.start(t); o.stop(t + len * 2);
  };
  const hiss = (t: number, len: number, vol: number, hz: number, send = false) => { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = noise; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = .8; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); n.connect(f).connect(g).connect(out); if (send) g.connect(room); n.start(t, (t * 7) % 1); n.stop(t + len); };
  const kick = (t: number) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + .09); g.gain.setValueAtTime(.95, t); g.gain.exponentialRampToValueAtTime(.001, t + .36); o.connect(g).connect(out); o.start(t); o.stop(t + .4); };
  const chords = [[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 64, 67], [55, 59, 62, 69]], hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
  for (let bar = 0; bar < bars; bar++) {
    const t = bar * 4 * b, ch = chords[bar % 4], open = full ? 2600 : 700 + bar % 4 * 180;
    ch.forEach((m, i) => { tone(t, 4 * b, hz(m), "sawtooth", full ? .05 : .034, open, .25); tone(t, 4 * b, hz(m) * 1.004, "sawtooth", .03, open, .4, i > 1); });
    const run = [0, 2, 1, 3, 2, 1, 3, 2]; run.forEach((k, i) => { if (full || bar % 2) tone(t + i * b / 2, .3, hz(ch[k] + 12 + (i === 5 ? 12 : 0)), "triangle", full ? .13 : .06, 4200); });
    if (full) for (let i = 0; i < 4; i++) { kick(t + i * b); if (i % 2) { hiss(t + i * b, .17, .5, 1900, true); } hiss(t + (i + .5) * b, .06, .22, 9000); tone(t + i * b + b / 2, .26, hz(ch[0] - 24), "sawtooth", .3, 420, .01, false); }
  }
  return c.startRendering();
}
