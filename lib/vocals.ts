import { useEffect, useMemo, useState } from "react";
import { linesOf, UNSUNG } from "./lyrics";

type Chunk = { text: string; timestamp: [number, number | null] };
type Match = { times: number[]; words: number[][]; ends: number[] };

// Compare consonants across Hindi script and common Roman spellings.
const hindi = "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह";
const latin = "kkggnccjjnttddnttddnpfbbmyrlwsssh";
function key(word: string) {
  return word.toLowerCase().replace(/[क-ह]/g, c => latin[hindi.indexOf(c)] ?? c)
    .replace(/ch|sh/g, m => m[0]).replace(/v/g, "w").replace(/([ktdgbpj])h/g, "$1")
    .replace(/[aeiou\p{M}]|[^\p{L}]/gu, "").replace(/(.)\1+/g, "$1");
}

// Align in sequence so repeated words don't all seek to their first occurrence.
function align(text: string, chunks: Chunk[], from: number, to: number): Match | null {
  const lines = linesOf({ text }).map(line => line.split(/\s+/));
  const tokens = lines.flatMap((line, i) => line.map((word, j) => ({ i, j, value: key(word) })));
  const heard = chunks.filter(c => Number.isFinite(c.timestamp[0])).map(c => ({
    value: key(c.text), at: from + c.timestamp[0], end: from + (c.timestamp[1] ?? c.timestamp[0] + .25),
  }));
  const score = Array.from({ length: tokens.length + 1 }, () => new Uint16Array(heard.length + 1));
  tokens.forEach(({ value }, i) => heard.forEach((word, j) => {
    const weight = value && value === word.value ? Math.min(value.length, 4) : 0;
    score[i + 1][j + 1] = Math.max(score[i][j + 1], score[i + 1][j], score[i][j] + weight);
  }));
  const anchors = lines.map(line => Array<number>(line.length).fill(NaN));
  const ends = lines.map(() => 0);
  let i = tokens.length, j = heard.length;
  if (score[i][j] < 4) return null;
  while (i && j) {
    if (score[i][j] === score[i - 1][j]) i--;
    else if (score[i][j] === score[i][j - 1]) j--;
    else {
      const token = tokens[--i];
      const word = heard[--j];
      anchors[token.i][token.j] = word.at;
      if (token.j === lines[token.i].length - 1) ends[token.i] = word.end + .18;
    }
  }
  const times = anchors.map(row => {
    const first = row.findIndex(Number.isFinite);
    if (first < 0 || row.filter(Number.isFinite).length < Math.ceil(row.length / 2)) return UNSUNG;
    return Math.max(from, row[first] - first * .3);
  });
  if (!times.some(t => t !== UNSUNG && t < to)) return null;
  anchors.forEach((row, index) => {
    if (times[index] === UNSUNG) return;
    row[0] = times[index];
    const end = times.slice(index + 1).find(t => t !== UNSUNG) ?? to;
    for (let k = 1; k < row.length; k++) {
      if (Number.isFinite(row[k])) continue;
      let next = k + 1;
      while (next < row.length && !Number.isFinite(row[next])) next++;
      row[k] = row[k - 1] + ((row[next] ?? end) - row[k - 1]) / (next - k + 1);
    }
  });
  return { times, words: anchors, ends };
}

export function useVocals(buffer: AudioBuffer | undefined, from: number, to: number, text: string) {
  const active = !!text.trim();
  const request = useMemo(() => buffer && active && to > from ? { buffer, from, to } : null, [buffer, active, from, to]);
  const [result, setResult] = useState<{ request: typeof request; chunks: Chunk[] | null }>();
  useEffect(() => {
    if (!request) return;
    let disposed = false, worker: Worker | undefined;
    function finish(chunks: Chunk[] | null) {
      clearTimeout(timeout);
      worker?.terminate();
      if (!disposed) setResult({ request, chunks });
    }
    async function listen() {
      if (!request) return;
      const { buffer, from, to } = request;
      const ctx = new OfflineAudioContext(1, Math.ceil((to - from) * 16000), 16000);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0, from);
      const samples = (await ctx.startRendering()).getChannelData(0);
      if (disposed) return;
      worker = new Worker(new URL("./vocals.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = event => finish(event.data.chunks ?? null);
      worker.onerror = () => finish(null);
      worker.postMessage(samples);
    }
    const timeout = setTimeout(() => finish(null), 180000);
    const timer = setTimeout(() => void listen().catch(() => finish(null)), 600);
    return () => { disposed = true; clearTimeout(timeout); clearTimeout(timer); worker?.terminate(); };
  }, [request]);
  return useMemo(() => {
    if (!request) return { match: null, status: "" };
    if (result?.request !== request) return { pending: true, match: null, status: "Matching vocals on this device… The first use downloads a speech model." };
    const match = result.chunks && align(text, result.chunks, from, to);
    const count = match?.times.filter(t => t !== UNSUNG).length;
    return { match, status: match ? `Matched ${count} lines in this excerpt. Unmatched lines are hidden.` : "Couldn’t match the vocals. Using estimated timing." };
  }, [request, result, text, from, to]);
}
