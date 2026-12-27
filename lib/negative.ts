import { bundle, isVideo, unpack } from "./clip.ts";
import type { Photo } from "./types.ts";

/** Turns a chosen file into an upright JPEG no larger than the reel needs. Location and camera details don't survive this. */
export async function develop(file: File, progress?: (x: number) => void): Promise<{ blob: Blob; photo: Photo }> {
  if (isVideo(file)) { const { frames, w, h, poster } = await unpack(file, progress), [x, y] = subject(poster), still = await new Promise<Blob | null>((r) => poster.toBlob(r, "image/jpeg", .9)); if (!still) throw new Error(file.name); return { blob: bundle(still, frames), photo: { w, h, x, y, clip: frames.length } }; }
  let img: ImageBitmap; try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error(file.name); }
  // Enough height to fill the frame with room to move closer.
  const k = Math.min(1, 2200 / img.height, 3300 / img.width), w = Math.max(Math.round(img.width * k), 1), h = Math.max(Math.round(img.height * k), 1), c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h); img.close();
  const [x, y] = subject(c), blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", .92)); if (!blob) throw new Error(file.name);
  return { blob, photo: { w, h, x, y } };
}

/** Where the interesting part is: sharp, colourful areas count most, with a pull towards the middle. */
function subject(from: HTMLCanvasElement): [number, number] {
  const n = 48, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(from, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data, light = (x: number, y: number) => { const i = (y * n + x) * 4; return d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; }; let sx = 0, sy = 0, sum = 1e-6;
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = (y * n + x) * 4, edge = Math.abs(light(x + 1, y) - light(x - 1, y)) + Math.abs(light(x, y + 1) - light(x, y - 1)), colour = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
    const v = (edge + colour * .25) ** 2 * Math.exp(-(((x / n - .5) / .32) ** 2) - ((y / n - .45) / .4) ** 2); sx += v * x; sy += v * y; sum += v;
  }
  const at = (s: number) => Math.round(Math.min(Math.max((s / sum + .5) / n, .1), .9) * 1000) / 1000; return sum < 1 ? [.5, .5] : [at(sx), at(sy)];
}

/** Sends the photos one after another. Returns the names of any that couldn't be read. */
export async function sendPhotos<T>(id: string, files: File[], progress: (done: number) => void, each?: (f: T) => void) {
  const bad: string[] = []; let kept = 0;
  for (const [i, file] of files.entries()) {
    let made; try { made = await develop(file, (x) => progress(i + x * .95)); } catch { bad.push(file.name); progress(i + 1); continue; }
    const { w, h, x, y, clip } = made.photo, r = await fetch(`/api/films/${id}/photos?w=${w}&h=${h}&x=${x}&y=${y}${clip ? `&clip=${clip}` : ""}`, { method: "POST", headers: { "content-type": clip ? "application/octet-stream" : "image/jpeg" }, body: made.blob }), d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error ?? "The photos couldn't be saved. Try again."); kept++; each?.(d); progress(i + 1);
  }
  return { bad, kept };
}
export const unread = (bad: string[]) => (bad.length ? `${bad.length === 1 ? "This file" : "These files"} couldn't be read: ${bad.slice(0, 3).join(", ")}${bad.length > 3 ? ` and ${bad.length - 3} more` : ""}. Save photos as JPG or PNG, and videos as MP4 (H.264).` : "");
