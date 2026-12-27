/** Plain pixels, so the same code runs in the browser and in tests. */
export type Pixels = { data: Uint8ClampedArray; w: number; h: number };
/** close: cut off at the waist or chest. whole: head to toe. ride: on something with wheels. card: a picture that couldn't be cut out. */
export type Frame = "close" | "whole" | "ride" | "card";
export type Box = { x: number; y: number; w: number; h: number };

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const median = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1] ?? 0;

/** Groups touching pixels. `of` is 1 for pixels that count. Returns a number for each pixel (0 for none) and the size and box of each group. */
export function groups(of: Uint8Array, w: number, h: number) {
  const id = new Int32Array(w * h), found: (Box & { n: number })[] = [{ x: 0, y: 0, w: 0, h: 0, n: 0 }], stack = new Int32Array(w * h);
  for (let s = 0; s < of.length; s++) {
    if (!of[s] || id[s]) continue; const k = found.length; let top = 0, n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; stack[top++] = s; id[s] = k;
    while (top) {
      const i = stack[--top], x = i % w, y = (i - x) / w; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x && of[i - 1] && !id[i - 1]) { id[i - 1] = k; stack[top++] = i - 1; } if (x < w - 1 && of[i + 1] && !id[i + 1]) { id[i + 1] = k; stack[top++] = i + 1; }
      if (y && of[i - w] && !id[i - w]) { id[i - w] = k; stack[top++] = i - w; } if (y < h - 1 && of[i + w] && !id[i + w]) { id[i + w] = k; stack[top++] = i + w; }
    }
    found.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
  }
  return { id, found };
}
const biggest = (found: { n: number }[]) => found.reduce((b, f, i) => (i && f.n > (found[b]?.n ?? 0) ? i : b), 0);

/** Lifts a drawn character off a plain background, with its soft edges. `back` is the colour that was behind it. */
export function cutOut(p: Pixels): Pixels & { frame: Frame; back: string; wear: number[] } {
  const { data: d, w, h } = p, N = w * h; let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++;
  let back = [90, 90, 90]; const css = () => `rgb(${back.map(Math.round).join()})`;
  if (clear < N * .02) {
    // The bottom edge usually belongs to the body, so only the other three say what the background is.
    const rim: number[] = []; for (let x = 0; x < w; x += 2) rim.push(x, w + x); for (let y = 0; y < h * .7; y += 2) rim.push(y * w, y * w + w - 1);
    back = [0, 1, 2].map((c) => median(rim.map((i) => d[i * 4 + c]))); const [r, g, b] = back, far = (i: number) => Math.max(Math.abs(d[i * 4] - r), Math.abs(d[i * 4 + 1] - g), Math.abs(d[i * 4 + 2] - b));
    const apart = rim.map(far).sort((x, y) => x - y); if (apart[Math.floor(apart.length * .8)] > 34) return { ...p, frame: "card", back: css(), wear: [0, 0, 0] };
    const T = clamp(apart[Math.floor(apart.length * .8)] + 12, 18, 44), light = (r + g + b) / 3;
    // A drawn shadow is the background again, only darker, and it lies flat on the ground. Dark clothes are the same colour but taller.
    const shadow = (i: number) => { const s = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3 / Math.max(light, 1); return light > 50 && s > .56 && s < 1 && Math.max(Math.abs(d[i * 4] - r * s), Math.abs(d[i * 4 + 1] - g * s), Math.abs(d[i * 4 + 2] - b * s)) < 9; };
    const near = new Uint8Array(N), dim = new Uint8Array(N); for (let i = 0; i < N; i++) { near[i] = far(i) < T ? 1 : 0; dim[i] = !near[i] && shadow(i) ? 1 : 0; }
    const S = groups(dim, w, h); for (let i = 0; i < N; i++) if (dim[i]) { const f = S.found[S.id[i]]; if (f.n < 60 || (f.y > h * .7 && f.h < f.w * .4)) near[i] = 1; }
    const A = groups(near, w, h), edge = new Set<number>(); for (let x = 0; x < w; x++) { edge.add(A.id[x]); edge.add(A.id[(h - 1) * w + x]); } for (let y = 0; y < h; y++) { edge.add(A.id[y * w]); edge.add(A.id[y * w + w - 1]); } edge.delete(0);
    // Gaps the background shows through: between an arm and the body, or the spokes of a wheel.
    const sum = new Float64Array(A.found.length); for (let i = 0; i < N; i++) if (A.id[i]) sum[A.id[i]] += far(i);
    const gone = A.found.map((f, k) => k > 0 && ((edge.has(k) && f.n > 40) || (f.n > N * .00012 && sum[k] / f.n < T * .42)));
    const keep = new Uint8Array(N); for (let i = 0; i < N; i++) keep[i] = gone[A.id[i]] ? 0 : 1;
    // Loose marks stay if they were drawn on purpose, with an outline or a colour. Speed lines and specks go.
    const B = groups(keep, w, h), body = biggest(B.found), dark = new Uint32Array(B.found.length), vivid = new Uint32Array(B.found.length);
    for (let i = 0; i < N; i++) { const k = B.id[i]; if (!k || k === body) continue; const a = d[i * 4], q = d[i * 4 + 1], c = d[i * 4 + 2], most = Math.max(a, q, c); if (most < Math.min(48, light * .6)) dark[k]++; if (most - Math.min(a, q, c) > 60) vivid[k]++; }
    for (let i = 0; i < N; i++) { const k = B.id[i]; if (k && k !== body) { const f = B.found[k]; if (f.n < N * .00006 || (dark[k] < f.n * .12 && vivid[k] < f.n * .3)) keep[i] = 0; } }
    // Pixels on the edge are part character, part background. Work out how much of each, and take the background back out.
    const out = new Uint8ClampedArray(d); for (let i = 0; i < N; i++) out[i * 4 + 3] = keep[i] ? 255 : 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, on = keep[i], n = keep[i - 1] + keep[i + 1] + keep[i - w] + keep[i + w]; if (on ? n === 4 : n === 0) continue;
      let top = 0, at = i; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (keep[j] && far(j) > top) { top = far(j); at = j; } }
      if (top < 12) continue; const F = [d[at * 4] - r, d[at * 4 + 1] - g, d[at * 4 + 2] - b], a = clamp(((d[i * 4] - r) * F[0] + (d[i * 4 + 1] - g) * F[1] + (d[i * 4 + 2] - b) * F[2]) / (F[0] ** 2 + F[1] ** 2 + F[2] ** 2));
      out[i * 4 + 3] = a * 255; for (let c = 0; c < 3; c++) out[i * 4 + c] = d[at * 4 + c];
    }
    p = { data: out, w, h };
  }
  // Keep only what has something in it.
  const on = new Uint8Array(N); let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < N; i++) if (p.data[i * 4 + 3] > 24) { on[i] = 1; const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0 || y1 <= y0) return { data: d, w, h, frame: "card", back: css(), wear: [0, 0, 0] };
  const G = groups(on, w, h), main = G.found[biggest(G.found)]; if (main.n < N * .03 || main.n > N * .985) return { data: d, w, h, frame: "card", back: css(), wear: [0, 0, 0] };
  const W = x1 - x0 + 1, H = y1 - y0 + 1, data = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) data.set(p.data.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + W) * 4), y * W * 4);
  const wear = [0, 0, 0]; let n = 0; for (let y = Math.floor(H * .86); y < H * .985; y += 3) for (let x = Math.floor((main.x - x0) + main.w * .3); x < main.x - x0 + main.w * .7; x += 3) { const i = (y * W + x) * 4; if (data[i + 3] < 200) continue; n++; for (let c = 0; c < 3; c++) wear[c] += data[i + c]; } if (n) for (let c = 0; c < 3; c++) wear[c] = Math.round(wear[c] / n);
  return { data, w: W, h: H, frame: main.y + main.h >= h - 3 ? "close" : "whole", back: css(), wear };
}

/** One eye: where its open part starts and stops in each column. */
export type Eye = Box & { top: number[]; low: number[] };
export type Face = {
  body: Box; skin: string; neck: number; head: { x: number; half: number };
  eyes: Eye[]; mouth: (Box & { dots: number[]; found: boolean }) | null; lash: number;
};
/** The character without the little marks around it, and each mark by itself. */
export function takeApart(p: Pixels) {
  const { w, h } = p, on = new Uint8Array(w * h); for (let i = 0; i < on.length; i++) on[i] = p.data[i * 4 + 3] > 20 ? 1 : 0;
  const G = groups(on, w, h), body = biggest(G.found), bits: (Box & { data: Uint8ClampedArray })[] = [], data = new Uint8ClampedArray(p.data);
  G.found.forEach((f, k) => { if (!k || k === body || f.n < 30) return; const own = new Uint8ClampedArray(f.w * f.h * 4); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = (y + f.y) * w + x + f.x; if (G.id[i] === k) own.set(p.data.subarray(i * 4, i * 4 + 4), (y * f.w + x) * 4); } bits.push({ x: f.x, y: f.y, w: f.w, h: f.h, data: own }); });
  for (let i = 0; i < on.length; i++) if (G.id[i] && G.id[i] !== body) data[i * 4 + 3] = 0;
  return { body: G.found[body] as Box, bits, data };
}

/** Finds the face: skin, two eyes that can blink, and the mouth. Anything it isn't sure of is left out, so nothing is drawn in the wrong place. */
export function faceOf(p: Pixels, body: Box, frame: Frame): Face {
  const { data: d, w, h } = p, tall = frame === "close" ? .8 : frame === "ride" ? .42 : .34, limit = body.y + body.h * tall;
  const kind = (i: number) => { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b), s = hi ? (hi - lo) / hi : 0; return { hi, s, hue: hi === lo ? 0 : hi === r ? ((g - b) / (hi - lo) * 60 + 360) % 360 : hi === g ? 120 + (b - r) / (hi - lo) * 60 : 240 + (r - g) / (hi - lo) * 60 }; };
  const skin = new Uint8Array(w * h); for (let y = body.y; y < Math.min(limit, h); y++) for (let x = body.x; x < body.x + body.w; x++) { const i = y * w + x; if (d[i * 4 + 3] < 200) continue; const k = kind(i); skin[i] = k.hi > 95 && k.s > .14 && k.s < .72 && k.hue > 9 && k.hue < 48 ? 1 : 0; }
  const G = groups(skin, w, h), at = biggest(G.found), F = G.found[at], plain: Face = { body, skin: "#e8bd98", neck: body.y + body.h * (frame === "close" ? .72 : frame === "ride" ? .3 : .25), head: { x: body.x + body.w * (frame === "ride" ? .42 : .5), half: body.w * (frame === "close" ? .42 : frame === "ride" ? .2 : .45) }, eyes: [], mouth: null, lash: Math.max(body.w * .008, 2) };
  if (!at || F.n < body.w * body.h * .004) return plain;
  const tone = [0, 1, 2].map((c) => { const v: number[] = []; for (let i = F.y * w; i < (F.y + F.h) * w; i += 3) if (G.id[i] === at) v.push(d[i * 4 + c]); return median(v); });
  // The bottom of the face is where the neck starts. Below the chin the skin is much narrower.
  const wide = (y: number) => { let a = w, b = 0; for (let x = F.x; x < F.x + F.w; x++) if (G.id[y * w + x] === at) { a = Math.min(a, x); b = Math.max(b, x); } return [a, b]; };
  let chin = F.y + F.h - 1; const most = Math.max(...Array.from({ length: F.h }, (_, i) => { const [a, b] = wide(F.y + i); return b - a; })); while (chin > F.y + F.h * .5) { const [a, b] = wide(chin); if (b - a > most * .3) break; chin--; }
  const mid = (wide(Math.round((F.y + chin) / 2))[0] + wide(Math.round((F.y + chin) / 2))[1]) / 2, tallF = chin - F.y, face: Face = { ...plain, skin: `rgb(${tone.join()})`, neck: chin + tallF * .06, head: { x: mid, half: Math.min(most * 1.05, body.w * .5) }, lash: Math.max(most * .022, 2) };

  // Eyes: bright white, or a colour that isn't skin, in a matching pair at the same height.
  const look = new Uint8Array(w * h), y0 = Math.max(Math.round(F.y - tallF * .1), 0), y1 = Math.round(F.y + tallF * .85); for (let y = y0; y < y1; y++) { const [a, b] = wide(clamp(y, F.y, chin)); for (let x = Math.max(a, F.x); x <= Math.min(b, F.x + F.w); x++) { const i = y * w + x; if (d[i * 4 + 3] < 200) continue; const k = kind(i); look[i] = (k.hi > 185 && k.s < .16) || (k.s > .3 && k.hi > 60 && k.hue > 75 && k.hue < 320) ? 1 : 0; } }
  const E = groups(look, w, h).found.map((f, k) => ({ ...f, k })).filter((f) => f.k && f.n > most * most * .003 && f.h > most * .035 && f.w > most * .045 && f.w < most * .5 && f.h < most * .5), id = groups(look, w, h).id;
  // The white and the colour of one eye can come apart where a lash or a strand of hair crosses it.
  let best: [number[], number[]] | null = null, top = 0; const joined: { ks: number[]; box: Box; n: number }[] = [];
  for (const e of E.sort((a, b) => b.n - a.n)) { const near = joined.find((j) => e.y < j.box.y + j.box.h * .7 && e.x < j.box.x + j.box.w + most * .035 && e.x + e.w > j.box.x - most * .035 && e.y < j.box.y + j.box.h + most * .035 && e.y + e.h > j.box.y - most * .035); if (near) { const x = Math.min(near.box.x, e.x), y = Math.min(near.box.y, e.y); near.box = { x, y, w: Math.max(near.box.x + near.box.w, e.x + e.w) - x, h: Math.max(near.box.y + near.box.h, e.y + e.h) - y }; near.ks.push(e.k); near.n += e.n; } else joined.push({ ks: [e.k], box: { ...e }, n: e.n }); }
  for (const a of joined) for (const b of joined) { const dx = b.box.x + b.box.w / 2 - a.box.x - a.box.w / 2, dy = Math.abs(b.box.y + b.box.h / 2 - a.box.y - a.box.h / 2); if (dx < most * .24 || dx > most * .75 || dy > most * .13 || a.box.w > most * .34 || b.box.w > most * .34) continue; const alike = Math.min(a.n, b.n) / Math.max(a.n, b.n), score = (a.n + b.n) * (.3 + alike) * (1 - dy / most); if (alike > .22 && score > top) { top = score; best = [a.ks, b.ks]; } }
  if (best) face.eyes = best.map((ks) => { const box = joined.find((j) => j.ks === ks)!.box, a: number[] = [], b: number[] = []; for (let x = box.x; x < box.x + box.w; x++) { let t = -1, l = -1; for (let y = box.y; y < box.y + box.h; y++) if (ks.includes(id[y * w + x])) { if (t < 0) t = y; l = y; } a.push(t); b.push(l); } return { ...box, top: a, low: b }; });

  // Closed eyes still show where the mouth should be.
  const ink = new Uint8Array(w * h); for (let y = F.y; y < chin; y++) for (let x = F.x; x < F.x + F.w; x++) { const i = y * w + x, k = kind(i); ink[i] = d[i * 4 + 3] > 200 && (k.hi < 90 || ((k.hue < 14 || k.hue > 335) && k.s > .5)) ? 1 : 0; }
  const I = groups(ink, w, h), line = face.eyes.length ? face.eyes.reduce((s, e) => s + e.y + e.h / 2, 0) / 2 : F.y + tallF * .45, gap = face.eyes.length ? face.eyes[1].x + face.eyes[1].w / 2 - face.eyes[0].x - face.eyes[0].w / 2 : most * .5, cx = face.eyes.length ? (face.eyes[0].x + face.eyes[0].w / 2 + face.eyes[1].x + face.eyes[1].w / 2) / 2 : mid;
  let hit = 0, close = 1e9; I.found.forEach((f, k) => { if (!k || f.n < most * most * .00025 || f.w > most * .5 || f.h > most * .42) return; const x = f.x + f.w / 2, y = f.y + f.h / 2, away = Math.hypot((x - cx) * .8, y - (line + gap * .72)) - Math.min(f.n / (most * most * .02), 1) * most * .06; if (y < line + gap * .3 || Math.abs(x - cx) > gap * .55 || f.y + f.h > chin - 2) return; if (away < close) { close = away; hit = k; } });
  if (hit) { const f = I.found[hit], dots: number[] = []; for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) if (I.id[y * w + x] === hit) dots.push(y * w + x); face.mouth = { x: f.x, y: f.y, w: f.w, h: f.h, dots, found: true }; }
  return face;
}
