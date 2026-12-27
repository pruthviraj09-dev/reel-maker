import type { Photo } from "./types.ts";
import type { Slide } from "./photos.ts";

/** What stands out in a photo: where it is, how big, its colour, and the colour around it. */
export type Shape = { x: number; y: number; wide: number; tall: number; colour: number[]; around: number[]; clear: number };
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b), R = 9 / 16;

export function shapeOf(img: ImageBitmap): Shape {
  const n = 40, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, n, n); return readShape(g.getImageData(0, 0, n, n).data, n);
}
export function readShape(d: ArrayLike<number>, n: number): Shape {
  const around = [0, 0, 0]; let edge = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (x < 4 || y < 4 || x >= n - 4 || y >= n - 4) { const i = (y * n + x) * 4; for (let k = 0; k < 3; k++) around[k] += d[i + k]; edge++; }
  for (let k = 0; k < 3; k++) around[k] /= edge;
  const far = new Float32Array(n * n); let mean = 0; for (let i = 0; i < n * n; i++) { far[i] = Math.hypot(d[i * 4] - around[0], d[i * 4 + 1] - around[1], d[i * 4 + 2] - around[2]) / 441; mean += far[i] / (n * n); }
  let sum = 1e-6, sx = 0, sy = 0; const colour = [0, 0, 0], weight = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, v = Math.max(far[i] - mean * 1.25, 0) * Math.exp(-(((x / n - .5) / .42) ** 2) - ((y / n - .48) / .46) ** 2); weight[i] = v; sum += v; sx += v * x; sy += v * y; for (let k = 0; k < 3; k++) colour[k] += v * d[i * 4 + k]; }
  sx /= sum; sy /= sum; let vx = 0, vy = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = weight[y * n + x]; vx += v * (x - sx) ** 2; vy += v * (y - sy) ** 2; }
  return { x: (sx + .5) / n, y: (sy + .5) / n, wide: Math.max(Math.sqrt(vx / sum) / n, .03), tall: Math.max(Math.sqrt(vy / sum) / n, .03), colour: colour.map((x) => x / sum), around, clear: clamp(sum / (n * n) / .035, 0, 1) };
}

/** 1 for twins, 0 for nothing in common. */
export function likeness(a: Shape, b: Shape, pa: Photo, pb: Photo) {
  const gap = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 441, size = (s: Shape, p: Photo) => Math.sqrt(s.wide * p.w * s.tall * p.h) / p.h, form = (s: Shape, p: Photo) => s.wide * p.w / (s.tall * p.h);
  return clamp(1 - 1.25 * gap(a.colour, b.colour) - .7 * gap(a.around, b.around) - .3 * Math.abs(Math.log(size(a, pa) / size(b, pb))) - .22 * Math.abs(Math.log(form(a, pa) / form(b, pb))), 0, 1) * (.4 + .6 * Math.min(a.clear, b.clear));
}
export const ALIKE = .7;

/** Moves and scales the incoming photo so its subject sits exactly where the last one was. */
export function lineUp(prev: Slide, a: Shape, pa: Photo, next: Slide, b: Shape, pb: Photo) {
  const see = (p: Photo, z: number) => { const r = p.w / p.h; return [Math.min(1, R / r) / z / 1.02, Math.min(1, r / R) / z / 1.02]; };
  const [w, h] = see(pa, prev.zoom), at = [(a.x - clamp(prev.x, w / 2, 1 - w / 2)) / w, (a.y - clamp(prev.y, h / 2, 1 - h / 2)) / h], [, h0] = see(pb, next.zoom), zoom = next.zoom * clamp(a.tall / h / (b.tall / h0), 1, 1.8), [w1, h1] = see(pb, zoom);
  next.zoom = zoom; next.x = clamp(b.x - at[0] * w1, w1 / 2, 1 - w1 / 2); next.y = clamp(b.y - at[1] * h1, h1 / 2, 1 - h1 / 2); next.whole = false; prev.drift = Math.min(prev.drift, .12); next.drift = Math.min(next.drift, .12);
}

/** Keeps the first photo first, then always moves to the one most like it. */
export function sortAlike(order: number[], shapes: Shape[], photos: Photo[]) {
  const left = [...order], out = [left.shift()!];
  while (left.length) { const last = out.at(-1)!; let best = 0, top = -1; left.forEach((n, i) => { const s = likeness(shapes[last], shapes[n], photos[last], photos[n]); if (s > top) { top = s; best = i; } }); out.push(left.splice(best, 1)[0]); }
  return out;
}
