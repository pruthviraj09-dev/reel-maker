import { cutOut, faceOf, several, takeApart, type Box, type Face, type Frame, type Pixels } from "./cutout.ts";
import { poseUrl, type Pose } from "./types.ts";

export type Bit = Box & { img: HTMLCanvasElement };
/** `open` is white where the wheel itself shows, and clear where a fork, a pipe, a bag or a leg is in front of it. */
export type Wheel = { x: number; y: number; r: number; open?: HTMLCanvasElement };
/** One picture, taken apart so it can move. All positions are in its own pixels. */
export type Actor = { w: number; h: number; img: HTMLCanvasElement; bits: Bit[]; face: Face; wheels: Wheel[]; patch: Box | null; intact?: boolean;
  /** The line between the two legs. */
  mid: number };
/** How somebody holds themselves at one moment. Angles are in radians, sizes in pixels of the screen. */
export type Held = { x: number; y: number; size: number; flip?: boolean; turn?: number; tilt?: number; bob?: number; lean?: number; breath?: number; squash?: number; blink?: number; mouth?: number; tint?: [number, number, number]; rim?: [number, number, number]; side?: number; dark?: number; spin?: number;
  /** Where they are in a step, in radians, and how big a step it is. Only for pictures with legs. */
  step?: number; stride?: number;
  /** One leg swinging out to the right (above zero) or to the left, and how wide they look while spinning on the spot: 1 is facing us, 0 is edge on, -1 is turned round. */
  kick?: number; wide?: number;
  /** How much further down a cut-off body carries on, so its lower edge never shows. */
  below?: number };

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const sheet = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(Math.round(w), 1); c.height = Math.max(Math.round(h), 1); return c; };
const fromPixels = (data: Uint8ClampedArray, w: number, h: number) => { const c = sheet(w, h); c.getContext("2d")!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0); return c; };

/** Reads a chosen file and cuts the character out of it. */
export async function develop(file: File): Promise<{ blob: Blob; pose: Omit<Pose, "name"> }> {
  let img: ImageBitmap; try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error(file.name); }
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), w = Math.max(Math.round(img.width * k), 1), h = Math.max(Math.round(img.height * k), 1), c = sheet(w, h), g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h); img.close();
  if (w < 40 || h < 40) throw new Error(file.name); const cut = cutOut({ data: g.getImageData(0, 0, w, h).data, w, h }), blob = await new Promise<Blob | null>((r) => fromPixels(cut.data, cut.w, cut.h).toBlob(r, "image/png")); if (!blob) throw new Error(file.name);
  return { blob, pose: { w: cut.w, h: cut.h, frame: cut.frame, back: cut.back, wear: cut.wear } };
}

/** The tyres: dark rings standing on the ground. */
function wheelsOf(p: Pixels, body: Box): Wheel[] {
  const { data: d, w } = p, ground = body.y + body.h, dark = (x: number, y: number) => { const i = (Math.round(y) * w + Math.round(x)) * 4; return d[i + 3] > 200 && Math.max(d[i], d[i + 1], d[i + 2]) < 62 ? 1 : 0; }, tries: (Wheel & { s: number })[] = [];
  for (let r = body.h * .1; r < body.h * .24; r += body.h * .006) for (let x = body.x + r; x < body.x + body.w - r; x += body.w * .006) {
    const y = ground - r * 1.01; let s = 0, n = 0; for (let a = .1 * Math.PI; a < .9 * Math.PI; a += .09) for (const q of [.86, .94]) { s += dark(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); n++; } if (s / n > .82) tries.push({ x, y, r, s: s / n + r / body.h * .4 });
  }
  const out: Wheel[] = []; for (const t of tries.sort((a, b) => b.s - a.s)) if (out.length < 2 && out.every((o) => Math.abs(o.x - t.x) > (o.r + t.r) * .8)) out.push({ x: t.x, y: t.y, r: t.r }); return out;
}

/** A wheel looks the same all the way round. Anything that breaks the ring is in front of it, and must not be painted over. */
function clearing(img: HTMLCanvasElement, wheels: Wheel[]) {
  const n = 72, R = n / 2, soft = 2, looks = wheels.map((w) => {
    const c = sheet(n, n), g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; const half = sheet(n * 3, n * 3), q = half.getContext("2d")!; q.imageSmoothingQuality = "high"; q.drawImage(img, w.x - w.r, w.y - w.r, w.r * 2, w.r * 2, 0, 0, n * 3, n * 3); g.drawImage(half, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data;
    // Blurred a little, so spokes melt together and only solid things stand out.
    const v = Array.from({ length: n * n }, (_, i) => { const x = i % n, y = (i - x) / n, s = [0, 0, 0]; let k = 0; for (let b = -soft; b <= soft; b++) for (let a = -soft; a <= soft; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const j = (Y * n + X) * 4; for (let z = 0; z < 3; z++) s[z] += d[j + z] * d[j + 3] / 255; k++; } return s.map((z) => z / k); });
    const rings: number[][][] = Array.from({ length: R + 1 }, () => []); v.forEach((p, i) => { const r = Math.round(Math.hypot(i % n - R + .5, Math.floor(i / n) - R + .5)); if (r <= R) rings[r].push(p); }); const usual = rings.map((l) => [0, 1, 2].map((z) => l.map((p) => p[z]).sort((x, y) => x - y)[l.length >> 1] ?? 0)); return { v, usual };
  });
  const differs = (p: number[], q: number[]) => Math.max(...p.map((x, z) => Math.abs(x - q[z]))), away = (at: (typeof looks)[number], ring: number[][]) => at.v.reduce((s, p, i) => { const r = Math.round(Math.hypot(i % n - R + .5, Math.floor(i / n) - R + .5)); return r < R * .76 ? s + differs(p, ring[r]) : s; }, 0);
  // The wheel with less in front of it shows what the other one should look like.
  const best = looks.length ? looks.reduce((x, y) => (away(y, y.usual) < away(x, x.usual) ? y : x)) : null;
  return wheels.map((w, k) => { const at = looks[k], ring = best && away(at, best.usual) < away(at, at.usual) * 1.6 ? best.usual : at.usual, c = sheet(n, n), g = c.getContext("2d")!, out = g.createImageData(n, n), shut = new Uint8Array(n * n);
    at.v.forEach((p, i) => { const r = Math.round(Math.hypot(i % n - R + .5, Math.floor(i / n) - R + .5)); if (r <= R && differs(p, ring[r]) > 30) shut[i] = 1; }); for (let i = 0; i < n * n; i++) { let hit = 0; const x = i % n, y = (i - x) / n; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < n && Y < n && shut[Y * n + X]) hit = 1; } out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = 255; out.data[i * 4 + 3] = hit ? 0 : 255; } g.putImageData(out, 0, 0); return { ...w, open: c }; });
}

/** Looks for the gap between the feet. Without one, the middle of the feet will do. */
function legsOf(p: Pixels, b: Box) {
  const { data: d, w } = p, thick: number[] = []; for (let x = b.x; x < b.x + b.w; x++) { let n = 0; for (let y = Math.round(b.y + b.h * .74); y < b.y + b.h * .97; y++) if (d[(y * w + x) * 4 + 3] > 128) n++; thick.push(n); }
  const total = thick.reduce((x, y) => x + y, 0) || 1, middle = thick.reduce((x, n, i) => x + n * i, 0) / total; let best = middle, low = Infinity; thick.forEach((n, i) => { const off = Math.abs(i - middle) / b.w; if (off < .16 && n + off * b.h * .3 < low) { low = n + off * b.h * .3; best = i; } }); return b.x + best;
}

function meet(img: ImageBitmap, frame: Frame, pose: Pose): Actor {
  const w = img.width, h = img.height, c = sheet(w, h), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(img, 0, 0); const p = { data: g.getImageData(0, 0, w, h).data, w, h };
  if (frame === "card") return { w, h, img: c, bits: [], wheels: [], patch: null, mid: w / 2, face: { body: { x: 0, y: 0, w, h }, skin: "#000", neck: h * .7, head: { x: w / 2, half: w / 2 }, eyes: [], mouth: null, lash: 2 } };
  const intact = /(?:^|[^a-z])(duo|couple|pair|together|group|friends|two)(?:[^a-z]|$)/i.test(pose.name) || several(p);
  const { body, bits, data } = takeApart(p);
  const q = { data, w, h }, face = faceOf(q, body, frame);
  if (intact) {
    // A single-face rig cannot safely animate two faces in the same illustration.
    return {
      w, h, img: c, intact: true, bits: [], wheels: [], patch: null, mid: w / 2,
      face: { ...face, body: { x: 0, y: 0, w, h }, head: { x: w / 2, half: w / 2 }, eyes: [], mouth: null },
    };
  }
  const parts: Box[] = [...face.eyes, ...(face.mouth ? [face.mouth] : [])];
  let patch: Box | null = null;
  if (parts.length) {
    const m = body.w * .06;
    const x = Math.max(Math.floor(Math.min(...parts.map(b => b.x)) - m), 0);
    const y = Math.max(Math.floor(Math.min(...parts.map(b => b.y)) - m), 0);
    patch = { x, y, w: Math.min(Math.ceil(Math.max(...parts.map(b => b.x + b.w)) + m), w) - x,
      h: Math.min(Math.ceil(Math.max(...parts.map(b => b.y + b.h)) + m), h) - y };
  }
  const plain = fromPixels(data, w, h); return { w, h, img: plain, bits: bits.map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h, img: fromPixels(b.data, b.w, b.h) })), face, wheels: frame === "ride" ? clearing(plain, wheelsOf(q, body)) : [], patch, mid: legsOf(q, body) };
}

/** Draws the face again with its lids part way down and its mouth part way open. */
function express(a: Actor, into: HTMLCanvasElement, blink: number, mouth: number) {
  const P = a.patch!, F = a.face; if (into.width !== P.w || into.height !== P.h) { into.width = P.w; into.height = P.h; } const g = into.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, P.w, P.h); g.drawImage(a.img, -P.x, -P.y); g.translate(-P.x, -P.y); g.lineCap = "round"; g.lineJoin = "round";
  if (blink > .05) for (const e of F.eyes) {
    // One smooth lid. Strands of hair in front of the eye are bridged, so nothing is left standing when it shuts.
    const near = Math.max(Math.round(e.w * .16), 2), edge = (l: number[], far: (...n: number[]) => number) => l.map((_, i) => { for (let r = near; r < e.w * 2; r += near) { const seen = l.slice(Math.max(i - r, 0), i + r + 1).filter((v) => v >= 0); if (seen.length) return far(...seen); } return e.y; }), top = edge(e.top, Math.min), low = edge(e.low, Math.max), last = e.w - 1, wide = F.lash * 1.2;
    // The lid comes down to a narrow slit. Closing it fully would mean painting out lashes and hair that cross the eye.
    const from = e.y + e.h * (.2 + blink * .38), sag = e.h * .08, lid = (i: number) => from + Math.sin(i / last * Math.PI) * sag; g.fillStyle = F.skin; g.beginPath(); for (let i = 0; i <= last; i++) g.lineTo(e.x + i, top[i] + 1); for (let i = last; i >= 0; i--) g.lineTo(e.x + i, Math.max(Math.min(lid(i), low[i]), top[i])); g.closePath(); g.fill();
    g.strokeStyle = "#17120f"; g.lineWidth = wide; g.beginPath(); g.moveTo(e.x - 1, from); g.quadraticCurveTo(e.x + e.w / 2, from + sag * 2, e.x + e.w, from); g.stroke();
  }
  const M = F.mouth; if (M && mouth > .08) {
    const wide = F.eyes.length ? (F.eyes[1].x - F.eyes[0].x) * .27 : Math.max(M.w * .9, F.head.half * .2), W = Math.max(wide, Math.min(M.w, wide * 1.35)) * (1 - mouth * .12), H = W * (.22 + mouth * .72), x = M.x + M.w / 2, y = M.y + M.h / 2;
    g.fillStyle = F.skin;
    for (const i of M.dots) g.fillRect(i % a.w, Math.floor(i / a.w), 1, 1);
    const lips = new Path2D(); lips.moveTo(x - W / 2, y - H * .38); lips.quadraticCurveTo(x, y - H * .5, x + W / 2, y - H * .42); lips.bezierCurveTo(x + W * .52, y + H * .35, x + W * .2, y + H * .62, x, y + H * .6); lips.bezierCurveTo(x - W * .24, y + H * .6, x - W * .52, y + H * .3, x - W / 2, y - H * .38); lips.closePath();
    g.fillStyle = "#6d1f2c"; g.fill(lips); g.save(); g.clip(lips); g.fillStyle = "#f0717d"; g.beginPath(); g.ellipse(x, y + H * .62, W * .34, H * .36, 0, 0, 7); g.fill(); g.restore(); g.strokeStyle = "#17120f"; g.lineWidth = F.lash * .8; g.stroke(lips);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(a.img, -P.x, -P.y);
  g.globalCompositeOperation = "source-over";
}

const VERT = `#version 300 es
in vec2 p; out vec2 uv; out vec2 web; uniform vec2 size,anchor,place,screen; uniform float scale,flip,turn,tilt,bob,lean,breath,squash,neck,headx,half_,step_,stride,kick,mid,below; uniform vec2 body;
mat2 rot(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
void main(){ web=vec2(0.); uv=below>0.?vec2(p.x,min(p.y,1.-3./size.y)):p; vec2 q=p*size;
  // The head moves on the neck. Hands held up beside it stay with the arms.
  float up=(1.-smoothstep(neck-size.y*.05,neck+size.y*.045,q.y))*(1.-smoothstep(half_*1.05,half_*1.7,abs(q.x-headx)));
  vec2 pivot=vec2(headx,neck); q=mix(q,pivot+rot(tilt)*(q-pivot),up); q.y+=bob*up;
  float high=clamp((body.y-q.y)/max(body.y-body.x,1.),0.,1.2); q.y-=breath*high*(1.-up*.35); q.x+=lean*high*high; q.x+=(q.x-headx)*breath*.0016*(1.-up);
  // Walking: below the hips each half of the picture swings its own way, and the foot coming forward lifts.
  if(stride>0.){ float tall=body.y-body.x, low=clamp((p.y*size.y-(body.x+tall*.6))/(tall*.4),0.,1.), leg=smoothstep(-tall*.03,tall*.03,p.x*size.x-mid)*2.-1.; q.x+=leg*sin(step_)*stride*tall*.062*low; q.y-=max(leg*cos(step_),0.)*stride*tall*.055*low*low; }
  // Kicking: one leg swings from the hip, bending softly where it joins.
  if(kick!=0.){ float tall=body.y-body.x, k=sign(kick), one=smoothstep(-tall*.004,tall*.004,(p.x*size.x-mid)*k), low=smoothstep(.5,.68,(p.y*size.y-body.x)/tall); vec2 hip=vec2(mid+k*tall*.03,body.x+tall*.55); q=mix(q,hip+rot(-kick)*(q-hip),one*low); web=vec2(one,low); }
  if(p.y>.999) q.y+=below;
  q-=anchor; q*=vec2(1.+squash*.6,1.-squash); q.x*=flip; q=rot(turn)*q*scale+place; gl_Position=vec4(q/screen*2.-1.,0,1); gl_Position.y*=-1.; }`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; in vec2 web; out vec4 o; uniform sampler2D img,facet; uniform vec4 patch_; uniform vec3 tint,rim; uniform vec2 px; uniform float side,dark,blur;
void main(){ vec4 c=texture(img,uv,blur); vec2 f=(uv-patch_.xy)/max(patch_.zw,vec2(1e-6)); if(patch_.z>0.&&all(greaterThan(f,vec2(0.)))&&all(lessThan(f,vec2(1.)))) {
    vec2 edge=min(f,1.-f); float mixPatch=smoothstep(0.,.04,min(edge.x,edge.y));
    c=mix(c,texture(facet,f),mixPatch);
  }
  if(c.a<.002||(web.y>.6&&web.x>.03&&web.x<.97)) discard; vec3 k=c.rgb/c.a; float l=dot(k,vec3(.3,.59,.11));
  // Light from the scene: it tints him, falls from one side and catches the edge. The black outline stays black, or the shape would melt into a bright background.
  k=mix(k,k*tint,.85); k*=1.+.13*side*(uv.x-.5)-.1*(uv.y-.4);
  float a=1.; for(int i=1;i<=4;i++) a=min(a,texture(img,uv+vec2(side,-.55)*px*float(i)*2.4).a); float edge=(1.-a)*c.a; k=mix(k,rim,edge*mix(.16,.8,smoothstep(.1,.34,l)));
  k=mix(k,vec3(.012,.014,.03)+rim*edge*.95+l*.02,dark); o=vec4(k*c.a,c.a); }`;

/** Holds every picture of the character, and draws any of them in any position. */
export class Troupe {
  private actors = new Map<number, Actor>(); private asked = new Map<number, Promise<void>>(); version = 0;
  constructor(private id: string, private cast: Pose[], private frames: Frame[]) {}
  get(n: number) { return this.actors.get(n) ?? null; }
  want(n: number) {
    let p = this.asked.get(n); if (!p) { p = fetch(poseUrl(this.id, n), { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("A picture of the character is missing."); return r.blob(); }).then((b) => createImageBitmap(b)).then((img) => { this.actors.set(n, meet(img, this.frames[n] ?? this.cast[n].frame, this.cast[n])); img.close(); this.version++; }); p.catch(() => this.asked.delete(n)); this.asked.set(n, p); } return p;
  }
  private keys = new Map<number, string>();
  /** The colour a picture is known for, once skin, greys and blacks are left out. */
  key(n: number) {
    const had = this.keys.get(n), a = this.actors.get(n); if (had || !a) return had ?? "#5bb8ef"; const c = sheet(48, 48), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(a.img, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data, bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
    for (let i = 0; i < d.length; i += 4) { const r = d[i], q = d[i + 1], b = d[i + 2], hi = Math.max(r, q, b), lo = Math.min(r, q, b); if (d[i + 3] < 200 || hi < 90 || (hi - lo) / hi < .3) continue; const hue = (hi === r ? (q - b) / (hi - lo) + 6 : hi === q ? 2 + (b - r) / (hi - lo) : 4 + (r - q) / (hi - lo)) % 6 * 60; if (hue > 9 && hue < 44 && (hi - lo) / hi < .65) continue; const s = bins[Math.floor(hue / 15) % 24]; s[0] += r; s[1] += q; s[2] += b; s[3]++; }
    const top = bins.reduce((x, y) => (y[3] > x[3] ? y : x)), hex = top[3] > 12 ? `#${top.slice(0, 3).map((v) => Math.round(v / top[3]).toString(16).padStart(2, "0")).join("")}` : "#5bb8ef"; this.keys.set(n, hex); return hex;
  }
  /** Settings are compared as text, so only the number of loaded pictures matters. */
  toJSON() { return this.version; }
}

const reached = new WeakMap<Actor, { x: number; y: number; hand: boolean }>();
/** The highest thing they hold up: a hand beside the head if there is one, or the top of the head. */
export function reach(a: Actor) {
  const had = reached.get(a); if (had) return had; const F = a.face, B = F.body, k = 96 / Math.max(B.w, 1), w = 96, h = Math.max(Math.round(B.h * k), 1), c = sheet(w, h), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(a.img, B.x, B.y, B.w, B.h, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data;
  const topOf = (from: number, to: number) => { let best = { x: (from + to) / 2, y: h }; for (let x = Math.max(Math.round(from), 0); x < Math.min(to, w); x++) for (let y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] > 160) { let deep = 0; while (deep < 5 && y + deep < h && d[((y + deep) * w + x) * 4 + 3] > 160) deep++; if (deep < 5) continue; if (y < best.y) best = { x, y }; break; } return best; };
  const hx = (F.head.x - B.x) * k, half = F.head.half * k, neck = (F.neck - B.y) * k, head = topOf(hx - half * .5, hx + half * .5), sides = [topOf(0, hx - half * 1.25), topOf(hx + half * 1.25, w)].sort((x, y) => x.y - y.y), up = sides[0], hand = !a.intact && up.y < neck * .92, at = hand && up.y < head.y + neck * .3 ? up : head;
  const out = { x: B.x + at.x / k, y: B.y + at.y / k, hand: hand && at === up }; reached.set(a, out); return out;
}
export class Puppet {
  readonly canvas: HTMLCanvasElement; private gl: WebGL2RenderingContext; private u: Record<string, WebGLUniformLocation | null> = {}; private skins = new Map<Actor, WebGLTexture>(); private patch: WebGLTexture; private drawn = ""; private last: Actor | null = null; private mask = sheet(1, 1); private count: number;
  constructor(readonly w: number, readonly h: number) {
    this.canvas = sheet(w, h); const gl = this.canvas.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true }); if (!gl) throw new Error("This browser can't draw the character. Try Chrome or Edge with graphics acceleration on."); this.gl = gl;
    const p = gl.createProgram()!; for (const [k, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader"); gl.attachShader(p, s); } gl.linkProgram(p); gl.useProgram(p);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; this.u[n] = gl.getUniformLocation(p, n); }
    const X = 28, Y = 52, v: number[] = []; for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const a = x / X, b = (x + 1) / X, c = y / Y, d = (y + 1) / Y; v.push(a, c, b, c, a, d, a, d, b, c, b, d); } this.count = v.length / 2;
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); const at = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, w, h); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.uniform1i(this.u.img, 0); gl.uniform1i(this.u.facet, 1); gl.activeTexture(gl.TEXTURE1);
    this.patch = this.texture(false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.activeTexture(gl.TEXTURE0);
  }
  private texture(mips: boolean) { const { gl } = this, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  dispose() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  /** Draws one picture and returns the canvas it is on. x and y are where its feet, or its lower edge, go; size is how tall it stands. */
  draw(a: Actor, p: Held) {
    if (a.intact) p = { ...p, tilt: 0, bob: 0, lean: 0, breath: 0, squash: 0, blink: 0, mouth: 0, stride: 0, kick: 0 };
    const { gl, u } = this, F = a.face, B = F.body, scale = p.size / B.h, set = (k: string, x: number) => gl.uniform1f(u[k], x); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0);
    let t = this.skins.get(a); if (!t) { if (this.skins.size > 14) { const [k, old] = this.skins.entries().next().value!; gl.deleteTexture(old); this.skins.delete(k); } t = this.texture(true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a.img); gl.generateMipmap(gl.TEXTURE_2D); this.skins.set(a, t); } gl.bindTexture(gl.TEXTURE_2D, t);
    const blink = F.eyes.length ? Math.round((p.blink ?? 0) * 2) / 2 : 0, mouth = F.mouth ? Math.round((p.mouth ?? 0) * 5) / 5 : 0, P = a.patch, live = !!P && (blink > 0 || mouth > 0);
    if (live) { const id = `${a.w},${a.h},${P.x},${P.y},${blink},${mouth},${this.skins.size}`; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.patch); if (id !== this.drawn || a !== this.last) { express(a, this.mask, blink, mouth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mask); this.drawn = id; this.last = a; } gl.uniform4f(u.patch_, P.x / a.w, P.y / a.h, P.w / a.w, P.h / a.h); } else gl.uniform4f(u.patch_, 0, 0, 0, 0);
    gl.uniform2f(u.size, a.w, a.h); gl.uniform2f(u.anchor, B.x + B.w / 2, B.y + B.h); gl.uniform2f(u.place, p.x, p.y); gl.uniform2f(u.screen, this.w, this.h); gl.uniform2f(u.body, B.y, B.y + B.h); gl.uniform2f(u.px, 1 / a.w / Math.max(scale, .2) * this.w / 1080, 1 / a.h / Math.max(scale, .2) * this.w / 1080);
    set("scale", scale); set("flip", (p.flip ? -1 : 1) * (p.wide ?? 1)); set("kick", (p.kick ?? 0) * (p.flip ? -1 : 1)); set("turn", p.turn ?? 0); set("tilt", p.tilt ?? 0); set("bob", (p.bob ?? 0) / scale); set("lean", (p.lean ?? 0) / scale); set("breath", (p.breath ?? 0) / scale); set("squash", p.squash ?? 0); set("neck", F.neck); set("headx", F.head.x); set("half_", F.head.half); set("side", (p.side ?? 1) * (p.flip ? -1 : 1)); set("dark", p.dark ?? 0); set("step_", p.step ?? 0); set("stride", p.stride ?? 0); set("mid", a.mid); set("below", (p.below ?? 0) / scale); set("blur", scale < .6 ? -.5 : 0);
    gl.uniform3f(u.tint, ...(p.tint ?? [1, 1, 1])); gl.uniform3f(u.rim, ...(p.rim ?? [1, 1, 1])); gl.drawArrays(gl.TRIANGLES, 0, this.count); return this.canvas;
  }
  /** Where a point of the picture ends up on screen, leaving out the small movements. */
  static point(a: Actor, p: Held, x: number, y: number): [number, number] { const B = a.face.body, k = p.size / B.h, X = (x - B.x - B.w / 2) * k * (p.flip ? -1 : 1), Y = (y - B.y - B.h) * k, c = Math.cos(p.turn ?? 0), s = Math.sin(p.turn ?? 0); return [p.x + X * c - Y * s, p.y + X * s + Y * c]; }
}
export { clamp, sheet };
