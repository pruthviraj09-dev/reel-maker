import type { Slide } from "./photos.ts";
import type { Photo } from "./types.ts";

/** Several photos on screen at once. */
export type Group = { kind: "rolls" | "wall" | "pile"; photos: number[]; places: number[]; beat: number };

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b), out = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * clamp(x))), soft = (x: number) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const chance = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Draws a group onto a canvas at time t. `pic` gives a small picture of each photo. */
export function lay(c: CanvasRenderingContext2D, s: Slide, t: number, photos: Photo[], pic: (n: number) => ImageBitmap | null) {
  const { width: w, height: h } = c.canvas, G = s.group!, n = G.photos.length, since = t - s.start, len = s.end - s.start, k = w / 1080;
  const print = (id: number, x: number, y: number, cw: number, ch: number) => { const img = pic(id); if (!img) return; const p = photos[id], r = Math.max(cw / img.width, ch / img.height), sw = cw / r, sh = ch / r; c.drawImage(img, clamp(p.x * img.width - sw / 2, 0, img.width - sw), clamp(p.y * img.height - sh / 2, 0, img.height - sh), sw, sh, x, y, cw, ch); };
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.shadowColor = "transparent"; c.imageSmoothingQuality = "medium"; c.fillStyle = "#0b0b0c"; c.fillRect(0, 0, w, h);
  if (G.kind === "rolls") {
    // Three strips of film running past each other, quick at first and then slowing so each frame can be seen.
    c.translate(w / 2, h / 2); c.rotate(-.075); c.scale(1.17, 1.17); c.translate(-w / 2, -h / 2);
    const cw = w / 3, pw = cw * .8, ph = pw * 1.36, step = ph + 14 * k, at = (x: number) => .2 * x + .8 * (1 - (1 - clamp(x)) ** 2.4);
    for (let col = 0; col < 3; col++) {
      const mine = G.photos.filter((_, i) => i % 3 === col), list = mine.length ? mine : G.photos, loop = list.length * step, way = col === 1 ? 1 : -1, travel = Math.max(loop, h * .8), x = col * cw + (cw - pw) / 2;
      const pos = (time: number) => way * travel * at(time / len) + col * step * .37, moved = Math.abs(pos(since) - pos(since - 1 / 60)), looks = Math.min(Math.max(Math.round(moved / (9 * k)), 1), 5);
      c.fillStyle = "#050505"; c.fillRect(col * cw + 5 * k, -h * .2, cw - 10 * k, h * 1.4);
      for (let j = 0; j < looks; j++) {
        c.globalAlpha = 1 / (j + 1); const y0 = pos(since - j / looks / 60);
        for (let y = ((y0 % loop) + loop) % loop - loop * Math.ceil((h * .2 + loop) / loop), i = 0; y < h * 1.2; y += step, i++) if (y + step > -h * .2) print(list[i % list.length], x, y, pw, ph);
        const hole = 34 * k; c.fillStyle = "#d9d3c4"; for (let y = ((y0 % hole) + hole) % hole - h * .2 - hole; y < h * 1.2; y += hole) { c.beginPath(); c.roundRect(col * cw + 12 * k, y, 15 * k, 19 * k, 4 * k); c.roundRect((col + 1) * cw - 27 * k, y, 15 * k, 19 * k, 4 * k); c.fill(); }
      }
      c.globalAlpha = 1;
    }
  } else if (G.kind === "wall") {
    // Starts close on one photo and pulls back until every one is in view.
    const cols = n <= 6 ? 2 : n <= 12 ? 3 : 4, rows = Math.ceil(n / cols), gap = 9 * k, cw = (w - gap * (cols - 1)) / cols, ch = (h - gap * (rows - 1)) / rows, hero = Math.floor(rows / 2) * cols + Math.floor((cols - 1) / 2);
    const X = (i: number) => (i % cols) * (cw + gap), Y = (i: number) => Math.floor(i / cols) * (ch + gap), pull = soft(since / (len * .66)), z = (Math.max(w / cw, h / ch) * 1.02) ** (1 - pull), hx = X(hero) + cw / 2, hy = Y(hero) + ch / 2, f = z > 1.0001 ? (z - 1) / (Math.max(w / cw, h / ch) * 1.02 - 1) : 0;
    c.translate(w / 2, h / 2); c.scale(z, z); c.translate(-(w / 2 + (hx - w / 2) * f), -(h / 2 + (hy - h / 2) * f));
    for (let i = 0; i < cols * rows; i++) { const seen = i === hero ? 1 : out((since - chance(i) * len * .24) / .28); if (seen <= 0) continue; c.globalAlpha = seen; print(G.photos[i % n], X(i), Y(i), cw, ch); } c.globalAlpha = 1;
  } else {
    // Prints dropped onto a table, one on every beat.
    const g = c.createRadialGradient(w / 2, h * .42, 0, w / 2, h / 2, h * .7); g.addColorStop(0, "#75665a"); g.addColorStop(1, "#332a24"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    G.photos.forEach((id, i) => {
      const age = since - i * G.beat; if (age < 0 && i) return; const p = photos[id], drop = i ? out(age / .22) : 1, wide = p.w > p.h * 1.12, pw = w * (wide ? .8 : .64), ph = pw * clamp(p.h / p.w, .66, 1.36), rim = 22 * k, side = i % 2 ? 1 : -1;
      const x = w * (.5 + side * (.05 + .1 * chance(i + 3)) * (i ? 1 : .3)), y = h * (.47 + (chance(i * 3 + 1) - .5) * .34 * (i ? 1 : .3)), a = side * (.02 + .12 * chance(i * 5 + 2)) + (1 - drop) * side * .16, z = 1 + (1 - drop) * .55;
      c.save(); c.globalAlpha = clamp(age / .05 + (i ? 0 : 1)); c.translate(x, y); c.rotate(a); c.scale(z, z); c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = (18 + 60 * (1 - drop)) * k; c.shadowOffsetY = (8 + 46 * (1 - drop)) * k; c.fillStyle = "#f3f0e8"; c.fillRect(-pw / 2 - rim, -ph / 2 - rim, pw + rim * 2, ph + rim * 2.9); c.shadowColor = "transparent"; print(id, -pw / 2, -ph / 2, pw, ph); c.restore();
    });
  }
}
