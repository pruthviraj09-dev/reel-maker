import { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output } from "mediabunny";
import type { Plan } from "./director.ts";
import { frameCount, Frames, framesFor, photoFrames, Renderer, type Style } from "./render.ts";
import { loadFonts } from "./lettering.ts";
import { FPS, frameUrl } from "./types.ts";

export async function makeVideo(o: { film: { id: string; frames: number }; plan: Plan; style: Style; audio: AudioBuffer | null; progress: (x: number) => void; stopped: () => boolean }) {
  const W = 1080, H = 1920, bitrate = 14_000_000;
  if (!(await canEncodeVideo("avc", { width: W, height: H, bitrate }))) throw new Error("This browser can't save MP4 video. Try Chrome or Edge.");
  if (o.audio && !(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: o.audio.sampleRate, bitrate: 192_000 }))) throw new Error("This browser can't save MP4 sound. Try Chrome or Edge, or export without the song.");
  await loadFonts();
  if (o.plan.acts && o.style.troupe) await Promise.all([...new Set([o.plan.acts.face, ...o.plan.acts.list.flatMap((a) => [a.pose, ...(a.calm !== undefined ? [a.calm] : [])])])].map((n) => o.style.troupe!.want(n)));
  const canvas = document.createElement("canvas"), r = new Renderer(canvas, W, H), frames = o.plan.slides ? photoFrames(o.film.id, o.film.frames) : new Frames((n) => frameUrl(o.film.id, n), o.film.frames, W, 40);
  const target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new CanvasSource(canvas, { codec: "avc", bitrate, keyFrameInterval: 1 }); out.addVideoTrack(video, { frameRate: FPS });
  const sound = o.audio ? new AudioBufferSource({ codec: "aac", bitrate: 192_000 }) : null; if (sound) out.addAudioTrack(sound);
  try {
    await out.start(); if (sound) { await sound.add(o.audio!); sound.close(); }
    const total = frameCount(o.plan);
    for (let i = 0; i < total; i++) {
      if (o.stopped()) { await out.cancel(); return null; }
      const t = i / FPS; for (let j = 1; j < 4; j++) for (const n of framesFor(o.plan, t + j / FPS, 6, o.style.tune.blur)) frames.want(n).catch(() => {});
      await Promise.all(framesFor(o.plan, t, 6, o.style.tune.blur).map((n) => frames.want(n)));
      r.draw(o.plan, o.style, t, (n) => frames.get(n)); await video.add(t, 1 / FPS); o.progress((i + 1) / total);
    }
    video.close(); await out.finalize(); return new Blob([target.buffer!], { type: "video/mp4" });
  } finally { frames.close(); r.dispose(); }
}
