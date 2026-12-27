import type { Plan } from "./director.ts";
import { PLAIN, type Lettering } from "./lettering.ts";
import type { Change } from "./photos.ts";
import type { VibeId } from "./render.ts";

export type ThemeId = "plain" | "camcorder" | "ticket" | "scrapbook" | "booklet";
export const THEMES: { id: ThemeId; name: string; about: string }[] = [
  { id: "plain", name: "None", about: "Your chosen opening, full screen" }, { id: "camcorder", name: "90s camcorder", about: "Blue tape screen, tracking lines, a running counter" }, { id: "ticket", name: "Concert ticket", about: "Your words on a ticket that tears open" },
  { id: "scrapbook", name: "Scrapbook", about: "Prints taped to brown paper, handwritten notes" }, { id: "booklet", name: "Album booklet", about: "A cover that turns, then page after page" },
];
type Theme = { vibe: VibeId; changes: Change[]; text: Partial<Lettering>; ending?: Partial<Lettering>; lyrics?: Partial<Lettering>; y: [opening: number, ending: number, link: number]; wrap: number;
  /** The height the opening and ending words have to fit in. */
  tall: number };
const INK = "#211c18", CREAM = "#f0e4c9";
export const THEME: Record<Exclude<ThemeId, "plain">, Theme> = {
  camcorder: { vibe: "clean", changes: ["cut"], text: { font: "pixel", caps: "upper", weight: "regular", shadow: 0, letter: .03 }, lyrics: { shadow: .6 }, y: [.45, .45, .58], wrap: 860, tall: 900 },
  ticket: { vibe: "night", changes: ["cut", "paper", "whip"], text: { font: "poster", caps: "upper", color: INK, shadow: 0, line: 1.06, letter: .01, size: 1.25 }, lyrics: { color: CREAM, shadow: .6 }, y: [.385, .385, .635], wrap: 700, tall: 470 },
  scrapbook: { vibe: "dream", changes: ["print", "cut", "paper"], text: { font: "written", color: INK, shadow: 0, line: 1, size: 1.1 }, lyrics: { color: "#ffffff", shadow: .8 }, y: [.45, .44, .54], wrap: 680, tall: 520 },
  booklet: { vibe: "cinema", changes: ["melt", "cut", "melt", "whip"], text: { font: "elegant", slant: "upright", color: CREAM, shadow: 0, letter: .01 }, lyrics: { color: "#ffffff", shadow: .7 }, y: [.42, .42, .72], wrap: 760, tall: 800 },
};
/** The theme's lettering, except wherever the person has chosen their own. */
export function dressed(l: Lettering, theme: ThemeId | undefined, part: "opening" | "ending" | "lyrics"): Lettering {
  if (!theme || theme === "plain") return l; const T = THEME[theme], t = { ...PLAIN, ...T.text, ...(part === "lyrics" ? T.lyrics : {}) }, out = { ...t } as Record<string, unknown>;
  for (const k of Object.keys(PLAIN) as (keyof Lettering)[]) if (l[k] !== PLAIN[k]) out[k] = l[k]; return out as Lettering;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b), out = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * clamp(x))), into = (x: number) => clamp(x) ** 3, chance = (n: number) => { const x = Math.sin(n * 91.7 + 4.1) * 43758.5; return x - Math.floor(x); };
const COVERS = ["#6d1f1c", "#1d3a4a", "#27402f", "#4b2346", "#22242c", "#7a4a1c"];
const made = new Map<string, HTMLCanvasElement>();
/** Paper with fibres and uneven tone, made once for each size. */
function paper(w: number, h: number, base: [number, number, number], rough: number) {
  const id = [w, h, base, rough].join(); let c = made.get(id); if (c) return c; c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!, d = g.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const v = (chance(x * 1.7 + y * 311.3) - .5) * rough + (chance(Math.floor(x / 9) * 3.1 + y * 17.7) - .5) * rough * .7 + Math.sin(x * .011 + y * .006) * rough * .22; for (let k = 0; k < 3; k++) d.data[i + k] = base[k] + v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); made.set(id, c); return c;
}
/** A sheet with a torn lower edge. */
function sheet(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, k: number) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); for (let i = 40; i >= 0; i--) c.lineTo(x + w * i / 40, y + h + (chance(i + seed) - .5) * 20 * k + Math.sin(i * .6) * 7 * k); c.closePath(); }
function tape(c: CanvasRenderingContext2D, x: number, y: number, a: number, k: number, colour = "rgba(226,206,130,.78)") { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = colour; c.shadowColor = "rgba(0,0,0,.22)"; c.shadowBlur = 5 * k; c.beginPath(); const w = 176 * k, h = 50 * k; c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); for (let i = 1; i <= 5; i++) c.lineTo(w / 2 - (i % 2 ? 7 * k : 0), -h / 2 + h * i / 5); c.lineTo(-w / 2, h / 2); for (let i = 4; i >= 0; i--) c.lineTo(-w / 2 + (i % 2 ? 7 * k : 0), -h / 2 + h * i / 5); c.fill(); c.restore(); }

/** Draws the theme around the picture, along with its opening and ending. `picture` is null while there is nothing to show yet. */
export function dress(c: CanvasRenderingContext2D, picture: HTMLCanvasElement | null, plan: Plan, t: number) {
  const { width: w, height: h } = c.canvas, k = w / 1080, D = plan.drop, end = plan.outro ? t - plan.endingAt : -1, before = t < D, full = () => { if (picture) c.drawImage(picture, 0, 0); else { c.fillStyle = "#000"; c.fillRect(0, 0, w, h); } };
  let shot = 0; if (plan.slides) { const real = plan.slides.filter((s) => s.place >= 0); shot = Math.max(real.findLastIndex((s) => t >= s.start), 0); } else shot = Math.max(plan.stops.findLastIndex((s) => t >= s.start), 0);
  c.save();
  if (plan.theme === "camcorder") {
    const blue = (before && t < D - .12) || end > .14; full(); if (blue) { c.fillStyle = "#1620c0"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(0,0,0,.13)"; for (let y = 0; y < h; y += 6 * k) c.fillRect(0, y, w, 2 * k); }
    const say = (s: string, x: number, y: number, right = false) => { c.font = `400 ${54 * k}px "Pixelify Sans"`; c.textBaseline = "middle"; c.textAlign = right ? "right" : "left"; c.fillStyle = "rgba(0,0,0,.5)"; c.fillText(s, x + 4 * k, y + 4 * k); c.fillStyle = "#fff"; c.fillText(s, x, y); }, X = 76 * k, top = h * .145, low = h * .79, s = Math.floor(t);
    if (blue) { say(before ? "PLAY" : "STOP", X, top); c.fillStyle = "#fff"; const x = X + 168 * k; if (before) { c.beginPath(); c.moveTo(x, top - 20 * k); c.lineTo(x + 34 * k, top); c.lineTo(x, top + 20 * k); c.fill(); } else c.fillRect(x, top - 17 * k, 34 * k, 34 * k); }
    else { if (t % 1 < .62) { c.fillStyle = "#ff2a1f"; c.beginPath(); c.arc(X + 18 * k, top, 17 * k, 0, 7); c.fill(); } say("REC", X + 54 * k, top); c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 4 * k; const a = 58 * k; for (const [x, y, i, j] of [[X, h * .185, 1, 1], [w - X, h * .185, -1, 1], [X, h * .755, 1, -1], [w - X, h * .755, -1, -1]]) { c.beginPath(); c.moveTo(x + a * i, y); c.lineTo(x, y); c.lineTo(x, y + a * j); c.stroke(); } }
    say("SP", X, low); say(`0:${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`, w - X, low, true);
  } else if (plan.theme === "ticket") {
    full(); const rip = before ? clamp((t - D + .42) / .42) : 1, W = 860 * k, H = 1180 * k, cy = h * .46, cut = H * .7;
    const piece = (part: "top" | "stub", dx: number, dy: number, turn: number) => {
      c.save(); c.translate(w / 2 + dx, cy + dy); c.rotate(-.035 + turn); c.translate(-W / 2, -H / 2); const n = 26 * k, a = part === "top" ? 0 : cut, b = part === "top" ? cut : H;
      c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 50 * k; c.shadowOffsetY = 18 * k; c.beginPath();
      if (part === "top") { c.moveTo(0, 0); for (let x = n; x < W; x += n * 2) c.arc(x, 0, n * .42, Math.PI, 0, true); c.lineTo(W, 0); c.lineTo(W, b - n); c.arc(W, b, n, -Math.PI / 2, Math.PI, true); for (let i = 40; i >= 0; i--) c.lineTo(n + (W - 2 * n) * i / 40, b + (rip > 0 ? (chance(i) - .5) * 13 * k : 0)); c.arc(0, b, n, 0, -Math.PI / 2, true); }
      else { c.moveTo(n, a); for (let i = 0; i <= 40; i++) c.lineTo(n + (W - 2 * n) * i / 40, a + (rip > 0 ? (chance(i) - .5) * 13 * k : 0)); c.arc(W, a, n, Math.PI, Math.PI / 2, true); c.lineTo(W, b); for (let x = W - n; x > 0; x -= n * 2) c.arc(x, b, n * .42, 0, Math.PI, true); c.lineTo(0, b); c.lineTo(0, a + n); c.arc(0, a, n, Math.PI / 2, 0, true); }
      c.closePath(); c.fillStyle = CREAM; c.fill(); c.shadowColor = "transparent"; c.save(); c.clip(); c.globalAlpha = .55; c.globalCompositeOperation = "multiply"; c.drawImage(paper(540, 740, [246, 240, 226], 16), 0, 0, W, H); c.restore();
      c.fillStyle = "#c5301d"; c.textAlign = "center"; c.textBaseline = "middle";
      if (part === "top") { c.fillRect(46 * k, 62 * k, W - 92 * k, 104 * k); c.fillStyle = CREAM; c.font = `400 ${66 * k}px "Anton"`; c.letterSpacing = `${14 * k}px`; c.fillText("ADMIT ONE", W / 2 + 7 * k, 118 * k); c.letterSpacing = "0px"; c.strokeStyle = "#c5301d"; c.lineWidth = 5 * k; c.strokeRect(46 * k, 190 * k, W - 92 * k, cut - 240 * k); }
      else { c.fillStyle = INK; let x = 150 * k; for (let i = 0; x < W - 150 * k; i++) { const bar = (2 + Math.floor(chance(i * 3 + 7) * 4) * 3) * k; c.fillRect(x, cut + 200 * k, bar, 96 * k); x += bar + (3 + Math.floor(chance(i * 5) * 3) * 3) * k; } }
      if (!rip) { c.strokeStyle = "rgba(33,28,24,.5)"; c.setLineDash([11 * k, 11 * k]); c.lineWidth = 3 * k; c.beginPath(); c.moveTo(n * 1.4, cut); c.lineTo(W - n * 1.4, cut); c.stroke(); } c.restore();
    };
    if (before) { c.globalAlpha = 1 - clamp(rip * 2.2); const g = c.createRadialGradient(w / 2, h * .3, 0, w / 2, h * .45, h * .62); g.addColorStop(0, "#5b1712"); g.addColorStop(1, "#110807"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1; const up = (1 - out(t / .5)) * h, go = into(rip * 1.02); piece("stub", 160 * k * go, up + (rip ? 26 * k : 0) + h * .85 * go, .5 * go + rip * .04); piece("top", -190 * k * go, up - h * .95 * go, -.42 * go - rip * .03); }
    else if (end >= 0) { c.fillStyle = `rgba(12,6,5,${.55 * clamp(end / .4)})`; c.fillRect(0, 0, w, h); const up = (1 - out(end / .55)) * h; piece("stub", 0, up, 0); piece("top", 0, up, 0); }
  } else if (plan.theme === "scrapbook") {
    c.drawImage(paper(w, h, [181, 148, 106], 26), 0, 0); const rise = before ? 1 - out((t - D + .5) / .5) : 0, lean = [-.014, .011, -.007, .016][shot % 4], pw = 900 * k, ph = 1500 * k, rim = 26 * k;
    if (picture && (!before || t > D - .5)) { c.save(); c.translate(w / 2, h * .49 + rise * h * 1.05); c.rotate(lean + rise * .12); c.shadowColor = "rgba(30,18,8,.5)"; c.shadowBlur = 34 * k; c.shadowOffsetY = 12 * k; c.fillStyle = "#f6f2e9"; c.fillRect(-pw / 2 - rim, -ph / 2 - rim, pw + 2 * rim, ph + 2 * rim); c.shadowColor = "transparent"; const s = Math.max(pw / w, ph / h), sw = pw / s, sh = ph / s; c.drawImage(picture, (w - sw) / 2, (h - sh) / 2, sw, sh, -pw / 2, -ph / 2, pw, ph); tape(c, -pw / 2 + 30 * k, -ph / 2 - 4 * k, -.62, k); tape(c, pw / 2 - 30 * k, -ph / 2 + 2 * k, .55, k, "rgba(190,120,108,.72)"); tape(c, pw / 2 - 40 * k, ph / 2, -.5, k); c.restore(); }
    const note = before ? (t < .34 ? 1 - out(t / .4) : into((t - D + .5) / .42) * -1) : end >= 0 ? 1 - out(end / .45) : 9; if (note < 5 && note > -1) { const nw = 800 * k, nh = 640 * k; c.save(); c.translate(w / 2 + (note < 0 ? note * -240 * k : 0), h * (before ? .45 : .47) + note * h * .85); c.rotate(.022 + note * .3); c.shadowColor = "rgba(30,18,8,.45)"; c.shadowBlur = 30 * k; c.shadowOffsetY = 10 * k; c.fillStyle = "#f7efd9"; sheet(c, -nw / 2, -nh / 2, nw, nh, 5, k); c.fill(); c.shadowColor = "transparent"; c.strokeStyle = "rgba(90,120,160,.28)"; c.lineWidth = 2 * k; for (let y = -nh / 2 + 110 * k; y < nh / 2 - 30 * k; y += 78 * k) { c.beginPath(); c.moveTo(-nw / 2 + 30 * k, y); c.lineTo(nw / 2 - 30 * k, y); c.stroke(); } tape(c, 0, -nh / 2, .05, k); c.restore(); }
  } else if (plan.theme === "booklet") {
    c.drawImage(paper(w, h, [240, 235, 224], 7), 0, 0); const x = 62 * k, y = h * .115, W = w - 124 * k, H = h * .665;
    if (picture) { const s = Math.max(W / w, H / h), sw = W / s, sh = H / s; c.drawImage(picture, (w - sw) / 2, (h - sh) * .45, sw, sh, x, y, W, H); }
    c.fillStyle = INK; c.textBaseline = "middle"; c.textAlign = "left"; const name = plan.heading ?? ""; if (name) { c.font = `500 ${46 * k}px "Bodoni Moda"`; c.fillText(name, x, y + H + 58 * k, W * .7); } c.textAlign = "right"; c.font = `500 ${46 * k}px "Bodoni Moda"`; c.fillText(String(shot + 1).padStart(2, "0"), x + W, y + H + 58 * k); c.fillRect(x, y + H + 100 * k, W, 2 * k);
    const fold = c.createLinearGradient(0, 0, 90 * k, 0); fold.addColorStop(0, "rgba(40,30,20,.34)"); fold.addColorStop(1, "rgba(40,30,20,0)"); c.fillStyle = fold; c.fillRect(0, 0, 90 * k, h);
    const turn = before ? clamp((t - D + .55) / .55) : end >= 0 ? 1 - clamp(end / .6) : 1; if (turn < 1) {
      const e = turn * turn * (3 - 2 * turn), sx = Math.cos(e * Math.PI / 2), edge = w * sx; c.fillStyle = `rgba(20,14,8,${.4 * (1 - e)})`; c.fillRect(edge, 0, w - edge, h);
      // The far edge of the cover swings up towards the viewer, so it is drawn in narrow slices that grow.
      const N = 48, tint = COVERS[plan.tint ?? 0]; for (let i = 0; i < N; i++) { const a = i / N, grow = 1 + a * Math.sin(e * Math.PI) * .14, x0 = edge * a; c.fillStyle = tint; c.fillRect(x0, h * (1 - grow) / 2, edge / N + 1, h * grow); }
      if (edge > 2) { c.globalAlpha = .5; c.globalCompositeOperation = "multiply"; c.drawImage(paper(540, 960, [228, 224, 218], 20), 0, 0, edge, h); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.fillStyle = `rgba(0,0,0,${.45 * e})`; c.fillRect(0, 0, edge, h); c.strokeStyle = CREAM; c.lineWidth = 3 * k; c.globalAlpha = 1 - e; c.strokeRect(70 * k * sx, h * .125, edge - 140 * k * sx, h * .67); c.globalAlpha = 1; c.fillStyle = fold; c.fillRect(0, 0, 90 * k * sx, h); }
    }
  }
  c.restore();
}
/** How hard the tape is struggling: a little all the time, a lot at every cut. */
export function tapeNoise(plan: Plan, t: number) {
  if (plan.theme !== "camcorder") return 0; const marks = [plan.drop, plan.outro ? plan.endingAt : -9, ...(plan.slides ?? []).filter((s) => s.place > 0).map((s) => s.start)]; let hit = 0; for (const m of marks) { const d = t - m; if (d > -.14 && d < .5) hit = Math.max(hit, d < 0 ? 1 + d / .14 : Math.exp(-d * 9)); } return .4 + hit * 1.6;
}
