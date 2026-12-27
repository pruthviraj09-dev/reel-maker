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

/** The colour behind each pixel. Most backgrounds are one colour; a soft fade from side to side or top to bottom is followed too. */
function behind(d: Uint8ClampedArray, w: number, h: number) {
  // The bottom edge usually belongs to the body, so only the other three say what the background is.
  const rim: number[] = []; for (let x = 0; x < w; x += 2) rim.push(x, w + x); for (let y = 0; y < h * .7; y += 2) rim.push(y * w, y * w + w - 1);
  const flat = [0, 1, 2].map((c) => median(rim.map((i) => d[i * 4 + c]))), off = (i: number, at: (c: number) => number) => Math.max(Math.abs(d[i * 4] - at(0)), Math.abs(d[i * 4 + 1] - at(1)), Math.abs(d[i * 4 + 2] - at(2))), high = (v: number[]) => v.sort((x, y) => x - y)[Math.floor(v.length * .8)];
  // Judged on the top and the sides apart, so a fade down a wide picture isn't outvoted by its long top edge.
  const parts = (v: number[]) => Math.max(high(v.slice(0, w)), high(v.slice(w))), miss = rim.map((i) => off(i, (c) => flat[c])), each = parts(miss), plain = high(miss); if (each <= 9) return { flat, fit: null, loose: plain };
  const terms = (i: number) => { const x = (i % w) / w * 2 - 1, y = Math.floor(i / w) / h * 2 - 1; return [1, x, y, x * x, y * y]; }, T = rim.map(terms), fit = flat.map((v) => [v, 0, 0, 0, 0]), see = (t: number[], c: number) => fit[c].reduce((n, v, k) => n + v * t[k], 0);
  // Fit, then trust each point less the worse it fits, so a hand or a hat touching the edge doesn't bend the result.
  for (let pass = 0; pass < 14; pass++) { const sure = rim.map((i, k) => { if (!pass) return i < w * 2 ? h / w : 1; const e = off(i, (c) => see(T[k], c)) / (pass < 5 ? 40 : 14); return (i < w * 2 ? h / w : 1) / (1 + e * e) ** 2; });
    for (let c = 0; c < 3; c++) { const M = Array.from({ length: 5 }, () => new Array(6).fill(0)); rim.forEach((i, k) => { const t = T[k], u = sure[k]; for (let p = 0; p < 5; p++) { for (let q = 0; q < 5; q++) M[p][q] += u * t[p] * t[q]; M[p][5] += u * t[p] * d[i * 4 + c]; } }); for (let p = 0; p < 5; p++) M[p][p] += rim.length * (p > 2 ? 2e-3 : 1e-6);
      for (let p = 0; p < 5; p++) { let m = p; for (let q = p + 1; q < 5; q++) if (Math.abs(M[q][p]) > Math.abs(M[m][p])) m = q; [M[p], M[m]] = [M[m], M[p]]; for (let q = 0; q < 5; q++) if (q !== p) { const f = M[q][p] / M[p][p]; for (let z = p; z < 6; z++) M[q][z] -= f * M[p][z]; } } fit[c] = M.map((r, p) => r[5] / r[p]); } }
  const left = rim.map((i, k) => off(i, (c) => see(T[k], c))), soft = high([...left]); return parts(left) < each * .7 ? { flat, fit, loose: soft } : { flat, fit: null, loose: plain };
}

/** Lifts a drawn character off a plain background, with its soft edges. `back` is the colour that was behind it. */
export function cutOut(p: Pixels): Pixels & { frame: Frame; back: string; wear: number[] } {
  const { data: d, w, h } = p, N = w * h; let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++;
  let back = [90, 90, 90]; const css = () => `rgb(${back.map(Math.round).join()})`;
  if (clear < N * .02) {
    const { flat, fit, loose } = behind(d, w, h); back = flat; if (loose > 34) return { ...p, frame: "card", back: css(), wear: [0, 0, 0] };
    const bg = new Uint8ClampedArray(N * 3); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) for (let c = 0; c < 3; c++) { const X = x / w * 2 - 1, Y = y / h * 2 - 1; bg[i * 3 + c] = fit ? fit[c][0] + fit[c][1] * X + fit[c][2] * Y + fit[c][3] * X * X + fit[c][4] * Y * Y : flat[c]; }
    const away = new Uint8Array(N); for (let i = 0; i < N; i++) away[i] = Math.max(Math.abs(d[i * 4] - bg[i * 3]), Math.abs(d[i * 4 + 1] - bg[i * 3 + 1]), Math.abs(d[i * 4 + 2] - bg[i * 3 + 2]));
    const T = clamp(loose + 12, 18, 44), light = (flat[0] + flat[1] + flat[2]) / 3;
    // A drawn shadow is the background again, only darker, and it lies flat on the ground. Dark clothes are the same colour but taller.
    const shade = (i: number) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / Math.max(bg[i * 3] + bg[i * 3 + 1] + bg[i * 3 + 2], 3);
    const shadow = (i: number) => { const s = shade(i); return light > 50 && s > .56 && s < 1 && Math.max(Math.abs(d[i * 4] - bg[i * 3] * s), Math.abs(d[i * 4 + 1] - bg[i * 3 + 1] * s), Math.abs(d[i * 4 + 2] - bg[i * 3 + 2] * s)) < 9; };
    const near = new Uint8Array(N), dim = new Uint8Array(N), soil = new Uint8Array(N); for (let i = 0; i < N; i++) { near[i] = away[i] < T ? 1 : 0; dim[i] = !near[i] && shadow(i) ? 1 : 0; }
    // The rest of a shadow, seen between the feet, has its colour and is at its height.
    const S = groups(dim, w, h), tone = new Float64Array(S.found.length); for (let i = 0; i < N; i++) if (dim[i]) tone[S.id[i]] += shade(i); const lies = S.found.map((f, k) => k > 0 && f.n > N * .0006 && f.y > h * .7 && f.h < f.w * .4), floor = S.found.filter((_, k) => lies[k]).map((f) => ({ ...f, tone: tone[S.found.indexOf(f)] / f.n }));
    const under = S.found.map((f, k) => k > 0 && (lies[k] || f.n < 60 || (f.y > h * .7 && f.h < f.w * .4) || floor.some((s) => Math.abs(tone[k] / f.n - s.tone) < .035 && f.y + f.h > s.y - s.h * .3 && f.y > s.y - s.h && f.x > s.x && f.x + f.w < s.x + s.w))); for (let i = 0; i < N; i++) if (dim[i] && under[S.id[i]]) { near[i] = 1; if (S.found[S.id[i]].n >= 60) soil[i] = 1; }

    // The background comes in from the edges, but not through a crack: a brush this wide has to fit. Otherwise it would leak into hair and pale clothes through a thin spot in the outline.
    const R = Math.max(2, Math.round(Math.max(w, h) / 520)), deep = new Uint8Array(N); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) deep[i] = near[i] ? Math.min(255, 1 + Math.min(x ? deep[i - 1] : 254, y ? deep[i - w] : 254, x && y ? deep[i - w - 1] : 254, y && x < w - 1 ? deep[i - w + 1] : 254)) : 0; for (let y = h - 1, i = N - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) if (near[i]) deep[i] = Math.min(deep[i], 1 + Math.min(x < w - 1 ? deep[i + 1] : 254, y < h - 1 ? deep[i + w] : 254, x < w - 1 && y < h - 1 ? deep[i + w + 1] : 254, x && y < h - 1 ? deep[i + w - 1] : 254));
    const sure = Math.max(9, loose * 1.5 + 5), wide = new Uint8Array(N); for (let i = 0; i < N; i++) wide[i] = deep[i] > R && (away[i] <= sure || soil[i]) ? 1 : 0; const A = groups(wide, w, h), edge = new Set<number>(); for (let x = 0; x < w; x++) edge.add(A.id[x]); for (let y = 0; y < h; y++) { edge.add(A.id[y * w]); edge.add(A.id[y * w + w - 1]); } edge.delete(0);
    const gone = new Uint8Array(N); let last: number[] = []; const seen = new Uint32Array(256); let many = 0; for (let i = 0; i < N; i++) if (wide[i] && edge.has(A.id[i])) { gone[i] = 1; seen[away[i]]++; many++; const x = i % w; if ((x && !wide[i - 1]) || (x < w - 1 && !wide[i + 1]) || (i >= w && !wide[i - w]) || (i < N - w && !wide[i + w])) last.push(i); }
    for (let step = 0; step <= R; step++) { const more: number[] = []; for (const i of last) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && near[j] && !gone[j]) { gone[j] = 1; more.push(j); } } last = more; }
    const at = (v: Uint32Array, n: number, part: number) => { let s = 0, k = 0; while (k < 255 && (s += v[k]) < n * part) k++; return k; }, usual = many ? at(seen, many, .5) : loose, wild = many ? at(seen, many, .9) : loose;

    // What is left is closed in: a gap the background shows through, or a part that happens to look like it. A gap has exactly the background's colour.
    const rest = new Uint8Array(N); for (let i = 0; i < N; i++) rest[i] = near[i] && !gone[i] ? 1 : 0; const P = groups(rest, w, h), told = P.found.map((f) => (f.n > 5 ? new Uint32Array(256) : null)); for (let i = 0; i < N; i++) if (rest[i]) { const t = told[P.id[i]]; if (t) t[away[i]]++; }
    const same = P.found.map((f, k) => { const t = told[k]; return !!t && k > 0 && at(t, f.n, .3) <= usual + 2 && at(t, f.n, .5) <= Math.max(usual + 4, wild) && at(t, f.n, .75) < T * .8; });
    // A real gap has the drawing's dark outline all the way round. A part of the character runs into its own shading or stitching somewhere, or has something drawn on it.
    const lum = (i: number) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3, ink = Math.min(light * .55, 70), rim = new Uint32Array(P.found.length), inked = new Uint32Array(P.found.length), isles = new Uint32Array(P.found.length);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, k = P.id[i]; if (!k) continue; for (const s of [1, -1, w, -w]) if (!near[i + s]) { rim[k]++; for (let z = 1; z <= R + 3; z++) { const j = i + s * z; if (j < 0 || j >= N) break; if (lum(j) < ink) { inked[k]++; break; } } break; } }
    { const O = new Uint8Array(N); for (let i = 0; i < N; i++) O[i] = near[i] ? 0 : 1; const Q = groups(O, w, h), by = Q.found.map(() => -1); for (let i = 0; i < N; i++) { const q = Q.id[i]; if (!q || !by[q]) continue; const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= N) by[q] = 0; else if (!O[j]) { const k = P.id[j]; by[q] = by[q] === -1 || by[q] === k ? k : 0; } } } Q.found.forEach((f, q) => { if (by[q] > 0 && f.n > 40) isles[by[q]]++; }); }
    const framed = P.found.map((_, k) => !isles[k] && inked[k] >= rim[k] * (light > 222 ? .9 : .7)), exact = P.found.map((f, k) => same[k] && at(told[k]!, f.n, .5) <= usual + 2); const most = new Uint8Array(P.found.length), heart = P.found.map(() => [] as number[]); for (let i = 0; i < N; i++) if (rest[i] && deep[i] > most[P.id[i]]) most[P.id[i]] = deep[i]; for (let i = 0; i < N; i++) if (rest[i] && most[P.id[i]] > 4 && deep[i] >= most[P.id[i]] * .6) heart[P.id[i]].push(away[i]);
    // A small gap is mostly blurred edge, so its middle decides.
    const clean = heart.map((v, k) => framed[k] && v.length > 6 && v.sort((x, y) => x - y)[Math.floor(v.length * .8)] <= usual + 3), sealed = P.found.map((f, k) => !isles[k] && inked[k] >= rim[k] * .965 && !!told[k] && f.n > N * .00015 && at(told[k]!, f.n, .5) <= usual + 9); let own = 0; P.found.forEach((f, k) => { if (k && f.n > N * .0004 && !(framed[k] && same[k])) own += f.n; });
    // White and black are in most drawings (eyes, teeth, shirts), and sometimes the clothes have the background's colour. Then only a big, clearly outlined gap is opened. A little background left in is better than a hole in somebody.
    const shared = light > 222 || light < 34 || own > N * .0015, hole = P.found.map((f, k) => same[k] && (shared ? framed[k] && exact[k] && light >= 34 && (f.n > N * (light > 222 ? .006 : light < 60 ? .008 : .0006) ) : f.n > N * .00001) || (light >= 60 && light <= 222 && (clean[k] || (sealed[k] && (own <= N * .0015 || (inked[k] >= rim[k] * .99 && most[k] > 6 && at(told[k]!, P.found[k].n, .5) <= usual + 5)))))); for (let i = 0; i < N; i++) if (rest[i] && hole[P.id[i]]) gone[i] = 1;
    // On a dark background the outline itself can't be told apart, so it is put back: a dark line of the usual width around everything, which also closes narrow cracks.
    if (light < 34) { const k = Math.max(3, Math.round(Math.max(w, h) / 260)), O = new Uint8Array(N), far = new Uint8Array(N).fill(255); for (let i = 0; i < N; i++) O[i] = gone[i] ? 0 : 1; const L = groups(O, w, h), real = L.found.map((f, q) => q > 0 && f.n > N * .0004); let ring: number[] = []; for (let i = 0; i < N; i++) if (real[L.id[i]]) { far[i] = 0; ring.push(i); } for (let z = 1; z <= k; z++) { const more: number[] = []; for (const i of ring) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && far[j] === 255) { far[j] = z; more.push(j); } } ring = more; } for (let i = 0; i < N; i++) if (far[i] <= k) gone[i] = 0; const open = new Uint8Array(N); for (let i = 0; i < N; i++) open[i] = gone[i]; const E = groups(open, w, h), out = new Set<number>(); for (let x = 0; x < w; x++) out.add(E.id[x]); for (let y = 0; y < h; y++) { out.add(E.id[y * w]); out.add(E.id[y * w + w - 1]); } for (let i = 0; i < N; i++) if (E.id[i] && !out.has(E.id[i]) && E.found[E.id[i]].n < N * .012) gone[i] = 0; }

    // A drawn shadow also collects in corners, beside the neck for one. It lies open to the background, clothes and hair have a line between.
    if (light >= 60) for (const [G, clear] of [[S, (k: number, n: number) => tone[k] / n > .68], [P, (k: number, n: number) => !!told[k] && at(told[k]!, n, .5) < T * .85]] as [ReturnType<typeof groups>, (k: number, n: number) => boolean][]) { const open = new Uint32Array(G.found.length), around = new Uint32Array(G.found.length); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, k = G.id[i]; if (!k || gone[i]) continue; for (const j of [i - 1, i + 1, i - w, i + w]) if (G.id[j] !== k) { around[k]++; if (gone[j]) open[k]++; } }
      const spill = G.found.map((f, k) => k > 0 && f.n < N * .0012 && open[k] > around[k] * .22 && clear(k, f.n)); for (let i = 0; i < N; i++) if (G.id[i] && spill[G.id[i]]) gone[i] = 1; }
    // JPGs leave crumbs of the background along an outline. Peel off pale pixels that have the strong outline right behind them.
    if (light >= 60) { let ring: number[] = []; const next = (i: number) => { const x = i % w; return [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]; }; for (let i = 0; i < N; i++) if (!gone[i] && next(i).some((j) => j >= 0 && j < N && gone[j])) ring.push(i);
      for (let pass = 0; pass <= R; pass++) { const off: number[] = []; for (const i of ring) { if (gone[i]) continue; const own = Math.max(away[i], 8), x = i % w, y = (i - x) / w; if (own > 60) continue; let strong = 0; for (let v = -3; v <= 3 && !strong; v++) for (let u = -3; u <= 3; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < w && Y < h && !gone[Y * w + X] && away[Y * w + X] > Math.max(own * 2.6, light * .42)) { strong = 1; break; } } if (strong) off.push(i); } if (!off.length) break; ring = []; for (const i of off) gone[i] = 1; for (const i of off) for (const j of next(i)) if (j >= 0 && j < N && !gone[j]) ring.push(j); } }

    const keep = new Uint8Array(N); for (let i = 0; i < N; i++) keep[i] = gone[i] ? 0 : 1;
    // Loose marks stay if they were drawn on purpose, with an outline or a colour, or if they are big. Speed lines and specks go.
    const B = groups(keep, w, h), body = biggest(B.found), dark = new Uint32Array(B.found.length), vivid = new Uint32Array(B.found.length);
    for (let i = 0; i < N; i++) { const k = B.id[i]; if (!k || k === body) continue; const a = d[i * 4], q = d[i * 4 + 1], c = d[i * 4 + 2], most = Math.max(a, q, c); if (most < Math.min(48, light * .6) || (light < 60 && most > 170)) dark[k]++; if (most - Math.min(a, q, c) > 60) vivid[k]++; }
    for (let i = 0; i < N; i++) { const k = B.id[i]; if (k && k !== body) { const f = B.found[k], big = f.n > N * .004 && f.h > f.w * .3, line = light < 60 && Math.min(f.w, f.h) < Math.max(w, h) * .012; if (!big && (line || f.n < N * .00006 || (dark[k] < f.n * .12 && vivid[k] < f.n * .3))) keep[i] = 0; } }
    // Pixels on the edge are part character, part background. Find the nearby colour that explains each one best, work out how much of it there is, and take the background back out.
    const out = new Uint8ClampedArray(d); for (let i = 0; i < N; i++) out[i * 4 + 3] = keep[i] ? 255 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, on = keep[i], l = x ? keep[i - 1] : on, r = x < w - 1 ? keep[i + 1] : on, u = y ? keep[i - w] : on, b = y < h - 1 ? keep[i + w] : on, n = l + r + u + b; if (!on && !n) continue;
      // One step further in is only touched where a JPG has smeared the background over the outline: it fades towards the outside.
      if (on && n === 4) { let fades = false; for (const [q, v] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + q, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h || keep[Y * w + X]) continue; const j = (y + (Math.abs(v) > 1 ? v / 2 : v)) * w + x + (Math.abs(q) > 1 ? q / 2 : q), k = (y - v) * w + x - q; if (y - v >= 0 && y - v < h && x - q >= 0 && x - q < w && away[j] <= away[i] && keep[k] && away[k] > Math.max(away[i] * 1.25, 60)) { fades = true; break; } } if (!fades) continue; }
      const c0 = d[i * 4] - bg[i * 3], c1 = d[i * 4 + 1] - bg[i * 3 + 1], c2 = d[i * 4 + 2] - bg[i * 3 + 2]; let best = Infinity, from = -1, part = 1;
      for (let v = -2; v <= 2; v++) for (let q = -2; q <= 2; q++) { const X = x + q, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!keep[j] || away[j] < 12) continue; const f0 = d[j * 4] - bg[j * 3], f1 = d[j * 4 + 1] - bg[j * 3 + 1], f2 = d[j * 4 + 2] - bg[j * 3 + 2], a = clamp((c0 * f0 + c1 * f1 + c2 * f2) / (f0 * f0 + f1 * f1 + f2 * f2)), miss = Math.hypot(c0 - a * f0, c1 - a * f1, c2 - a * f2), cost = Math.max(miss - (away[j] > away[i] * 2 ? 30 : 10), 0) - Math.min(away[j], 90) * .12; if (cost < best) { best = cost; from = j; part = a; } }
      if (from < 0) continue; if (on && best > 14 && n > 2 && away[i] > 60) continue; if (!on && best > 14) part = 0;
      out[i * 4 + 3] = part * 255; for (let c = 0; c < 3; c++) out[i * 4 + c] = d[from * 4 + c];
    }
    p = { data: out, w, h };
  }
  // Keep only what has something in it.
  const on = new Uint8Array(N); let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < N; i++) if (p.data[i * 4 + 3] > 24) { on[i] = 1; const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0 || y1 <= y0) return { data: d, w, h, frame: "card", back: css(), wear: [0, 0, 0] };
  const G = groups(on, w, h); for (let i = 0; i < N; i++) if (on[i] && G.found[G.id[i]].n < Math.max(12, N * .00002)) p.data[i * 4 + 3] = 0;
  const main = G.found[biggest(G.found)]; if (main.n < N * .03 || main.n > N * .985) return { data: d, w, h, frame: "card", back: css(), wear: [0, 0, 0] };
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

/** Whether there is more than one person: somebody standing apart, or a second face. One face can be made to blink and sing; two are kept exactly as drawn. */
export function several(p: Pixels) {
  const { w, h } = p, on = new Uint8Array(w * h); for (let i = 0; i < on.length; i++) on[i] = p.data[i * 4 + 3] > 20 ? 1 : 0; const G = groups(on, w, h), b = biggest(G.found), main = G.found[b]; if (G.found.some((f, k) => k > 0 && k !== b && f.n > main.n * .16 && f.h > main.h * .35)) return true;
  // Under the hair a face is wide, or full of drawing: eyes, brows and a mouth. Hands are smaller, squarer and plainer.
  const { data: d } = p, skin = new Uint8Array(w * h), warm = (i: number) => { const r = d[i * 4], g = d[i * 4 + 1], u = d[i * 4 + 2], hi = Math.max(r, g, u), lo = Math.min(r, g, u), s = hi ? (hi - lo) / hi : 0; if (d[i * 4 + 3] < 200 || hi < 80 || s < .1 || s > .72 || hi !== r) return 0; const hue = ((g - u) / (hi - lo) * 60 + 360) % 360; return hue > 9 && hue < 48 ? 1 : 0; }; for (let i = 0; i < skin.length; i++) skin[i] = warm(i);
  const S = groups(skin, w, h), big = S.found.map((f, k) => ({ ...f, k })).filter((f) => f.k && f.n > main.n * .004 && f.w > main.w * .06 && f.w < f.h * 2.4 && f.h < f.w * 2.4).sort((x, y) => y.n - x.n).slice(0, 12);
  // Marks closed in by the skin, or biting into it, seen as gaps inside its box.
  const marks = big.map((f) => { const W = Math.round(f.w), H = Math.round(f.h), hole = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y + f.y) * w + x + f.x; hole[y * W + x] = S.id[i] !== f.k && d[i * 4 + 3] > 200 ? 1 : 0; } const Q = groups(hole, W, H).found.filter((q, k) => k && q.x > 0 && q.y > 0 && q.x + q.w < W && q.y + q.h < H && q.n > f.n * .0012); return { f, n: Q.length, area: Q.reduce((s, q) => s + q.n, 0) / f.n }; });
  const one = marks[0]; return !!one && marks.slice(1).some((m) => m.f.n > one.f.n * .45 && (m.f.w > m.f.h * 1.3 || (m.n >= 3 && m.area > .06)) && Math.abs(m.f.y + m.f.h / 2 - one.f.y - one.f.h / 2) < Math.max(one.f.w, one.f.h) * 1.3);
}

/** Everything to paint over when the mouth changes: what is inside it too, like a tongue, and the soft or smudged rim around it. */
function mend(dots: number[], d: Uint8ClampedArray, w: number, h: number) {
  const row = new Map<number, [number, number]>(), all = new Set(dots), r = Math.max(2, Math.round(Math.max(w, h) / 320)); for (const i of dots) { const x = i % w, y = (i - x) / w, s = row.get(y); if (s) { s[0] = Math.min(s[0], x); s[1] = Math.max(s[1], x); } else row.set(y, [x, x]); }
  for (const [y, [a, b]] of row) for (let x = a; x <= b; x++) all.add(y * w + x);
  for (const i of [...all]) { const x = i % w, y = (i - x) / w; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const X = x + u, Y = y + v, j = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || u * u + v * v > r * r + 1 || all.has(j)) continue; if (d[j * 4 + 3] > 250 && d[j * 4] + d[j * 4 + 1] + d[j * 4 + 2] > 240) all.add(j); } }
  dots.length = 0; for (const i of all) dots.push(i);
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
  if (hit) { const f = I.found[hit], dots: number[] = []; for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) if (I.id[y * w + x] === hit) dots.push(y * w + x); mend(dots, d, w, h); face.mouth = { x: f.x, y: f.y, w: f.w, h: f.h, dots, found: true }; }
  return face;
}
