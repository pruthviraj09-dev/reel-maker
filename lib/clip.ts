import { ALL_FORMATS, BlobSource, CanvasSink, Input } from "mediabunny";
import { FPS } from "./types.ts";

/** Only the first part of a long video is kept. */
export const LONGEST_CLIP = 15;
export const isVideo = (f: File) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name);

/** Unpacks a video into a run of still pictures, so a clip can be cut, slowed and saved frame by frame. */
export async function unpack(file: File, progress?: (x: number) => void): Promise<{ frames: Blob[]; w: number; h: number; poster: HTMLCanvasElement }> {
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) }), track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) throw new Error(file.name);
  const W = await track.getDisplayWidth(), H = await track.getDisplayHeight(), k = Math.min(1, 1600 / H, 2400 / W), w = Math.max(Math.round(W * k / 2) * 2, 2), h = Math.max(Math.round(H * k / 2) * 2, 2);
  const from = Math.max(await track.getFirstTimestamp(), 0), length = Math.min(await track.computeDuration() - from, LONGEST_CLIP), n = Math.floor(length * FPS); if (n < 6) throw new Error(file.name);
  const sink = new CanvasSink(track, { width: w, height: h, fit: "fill", poolSize: 2 }), poster = document.createElement("canvas"), c = document.createElement("canvas"); poster.width = c.width = w; poster.height = c.height = h; const g = c.getContext("2d")!, frames: Blob[] = [];
  for await (const x of sink.canvasesAtTimestamps(Array.from({ length: n }, (_, i) => from + (i + .5) / FPS))) {
    if (x) g.drawImage(x.canvas, 0, 0); if (frames.length === Math.floor(n / 3)) poster.getContext("2d")!.drawImage(c, 0, 0);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", .84)); if (!b) throw new Error(file.name); frames.push(b); progress?.(frames.length / n);
  }
  return { frames, w, h, poster };
}
/** One body: the poster, then every frame, with their sizes in front. */
export function bundle(poster: Blob, frames: Blob[]) { const head = new Uint32Array([poster.size, frames.length, ...frames.map((f) => f.size)]); return new Blob([head, poster, ...frames]); }
