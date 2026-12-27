import { useEffect, useMemo, useState } from "react";
import { align, isHindi, type Chunk } from "./align.ts";

export function useVocals(buffer: AudioBuffer | undefined, from: number, to: number, text: string) {
  const active = !!text.trim(), language = isHindi(text) ? "hi" : null;
  const request = useMemo(() => buffer && active && to > from ? { buffer, from, to, language } : null, [buffer, active, from, to, language]);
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
      const { buffer, from, to, language } = request;
      const ctx = new OfflineAudioContext(1, Math.ceil((to - from) * 16000), 16000);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0, from);
      const samples = (await ctx.startRendering()).getChannelData(0);
      if (disposed) return;
      worker = new Worker(new URL("./vocals.worker.ts", import.meta.url), { type: "module" });
      // A slow download is fine as long as it keeps coming.
      worker.onmessage = event => { if (!event.data.busy) return finish(event.data.chunks ?? null); clearTimeout(timeout); timeout = setTimeout(() => finish(null), 180000); };
      worker.onerror = () => finish(null);
      worker.postMessage({ sound: samples, language });
    }
    let timeout = setTimeout(() => finish(null), 180000);
    const timer = setTimeout(() => void listen().catch(() => finish(null)), 600);
    return () => { disposed = true; clearTimeout(timeout); clearTimeout(timer); worker?.terminate(); };
  }, [request]);
  return useMemo(() => {
    if (!request) return { match: null, status: "" };
    if (result?.request !== request) return { pending: true, match: null, status: "Matching vocals on this device… The first use downloads a speech model." };
    const match = result.chunks && align(text, result.chunks, from, to);
    return { match, status: match ? `Matched ${match.heard} ${match.heard === 1 ? "line" : "lines"} to the singing. Lines that aren’t in this part of the song are hidden.` : "Couldn’t match the vocals. Using estimated timing." };
  }, [request, result, text, from, to]);
}
