import type { PlaceId } from "./feeling.ts";
import { box, chance, disc, fade, glow, H, heart, PLACE, puff, SIDE, town, W, wash, type Now, type Place } from "./places.ts";

/** The countries of the one long ride. Each is a stretch of the same road, so one can roll into the next without a cut. */
type C = CanvasRenderingContext2D;
export type LandId = "city" | "hills" | "beach" | "clouds" | "space" | "love" | "tunnel";
export type Land = { like: PlaceId; sky: (c: C, key: string) => void;
  /** Strips that repeat, back to front, and how fast each one slides past. */
  strips: { run: number; draw: (c: C, key: string) => void }[]; live?: (c: C, n: Now) => void };
/** How long a strip is before it repeats. */
export const STRIP = 1480;
const TAU = Math.PI * 2, L0 = -SIDE, R0 = W + SIDE;

const LANDS_OF: Record<PlaceId, LandId> = { street: "city", road: "city", room: "city", stage: "city", roof: "city", cafe: "city", wall: "city", hill: "hills", sea: "beach", sky: "clouds", space: "space", glow: "love", dark: "tunnel", fury: "tunnel" };
export const landOf = (p: PlaceId): LandId => LANDS_OF[p];
/** The order of the journey when the song doesn't name a place. */
export const JOURNEY: PlaceId[] = ["street", "hill", "sea", "sky", "space"];

/** Draws something three times over, so whatever hangs off one end comes back in at the other. */
const round = (c: C, draw: () => void) => { for (const x of [-STRIP, 0, STRIP]) { c.save(); c.translate(x, 0); draw(); c.restore(); } };
/** A line of hills whose ends meet. */
function ridge(c: C, y: number, up: number, waves: number, seed: number, f: string | CanvasGradient) { c.fillStyle = f; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= STRIP; x += 10) { const a = x / STRIP * TAU; c.lineTo(x, y - (Math.sin(a * waves + seed) * .62 + Math.sin(a * (waves + 2) + seed * 2.3) * .38) * up); } c.lineTo(STRIP, H); c.fill(); }
const hillAt = (x: number, y: number, up: number, waves: number, seed: number) => { const a = x / STRIP * TAU; return y - (Math.sin(a * waves + seed) * .62 + Math.sin(a * (waves + 2) + seed * 2.3) * .38) * up; };
/** The road itself is always in the same place, whatever it is made of. */
function road(c: C, top: string, low: string, edge: string, dash: string, grain = "#fff") { c.fillStyle = fade(c, 1380, H, top, low); c.fillRect(0, 1380, STRIP, H - 1380); box(c, 0, 1380, STRIP, 8, edge); for (let x = 0; x < STRIP; x += 370) box(c, x + 40, 1668, 220, 17, dash, 3); c.globalAlpha = .1; c.fillStyle = grain; for (let i = 0; i < 60; i++) c.fillRect(chance(i) * 1400, 1400 + chance(i * 3) * 500, 30 + chance(i * 7) * 50, 2); c.globalAlpha = 1; }
function tree(c: C, x: number, y: number, s: number, dark: string, light: string, trunk: string, seed: number) { c.fillStyle = trunk; c.beginPath(); c.moveTo(x - s * .07, y + 6); c.lineTo(x - s * .035, y - s * .7); c.lineTo(x + s * .035, y - s * .7); c.lineTo(x + s * .08, y + 6); c.fill(); for (const [col, dx, dy, k] of [[dark, 0, 0, 1], [light, -.06, -.07, .82]] as [string, number, number, number][]) { c.fillStyle = col; for (let i = 0; i < 6; i++) disc(c, x + (Math.cos(i * 1.05 + seed) * .27 + dx) * s, y - s * (.92 - dy) + Math.sin(i * 1.05 + seed) * s * .2, s * (.23 + chance(i + seed) * .08) * k); } }
function palm(c: C, x: number, y: number, s: number, d: number, dark: string) {
  c.strokeStyle = c.fillStyle = dark; c.lineCap = "round"; for (let i = 0; i < 20; i++) { c.lineWidth = (34 - i * .9) * s; c.beginPath(); c.moveTo(x + d * (i / 20) ** 2 * 120 * s, y - i * 38 * s); c.lineTo(x + d * ((i + 1) / 20) ** 2 * 120 * s, y - (i + 1) * 38 * s); c.stroke(); }
  const X = x + d * 120 * s, Y = y - 760 * s; for (let i = 0; i < 9; i++) { const a = -Math.PI + i * .42 - .15, l = 270 * s; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a) * l * .6, Y + Math.sin(a) * l * .7 - 60 * s, X + Math.cos(a) * l, Y + Math.sin(a) * l * .5 + 120 * s); c.quadraticCurveTo(X + Math.cos(a) * l * .5, Y + Math.sin(a) * l * .5 + 10 * s, X, Y + 26 * s); c.fill(); }
}
/** Air rushing past, always behind the rider. */
const wind = (c: C, t: number, colour: string, a = 1) => { c.fillStyle = colour; for (let i = 0; i < 13; i++) { const v = 1900 + chance(i) * 1700, l = 130 + chance(i * 3) * 280, at = R0 - ((t * v + chance(i * 7) * 3000) % 2300); c.globalAlpha = (.08 + .18 * chance(i * 5)) * a; c.fillRect(at, 420 + chance(i * 11) * 1400, l, 3); } c.globalAlpha = 1; };
const night = { key: "", night: true };

export const LANDS: Record<LandId, Land> = {
  city: { like: "street", sky: (c) => PLACE.road.layers[0].draw(c, night), strips: [
    { run: 60, draw: (c) => PLACE.road.layers[1].draw(c, night) },
    { run: 230, draw(c, key) {
      town(c, 0, STRIP, 1310, 150, 560, "#141338", ["#ffd98a", "#ff9fb8", "#8fe0ff"], 52, .3, 1.25);
      // Signs and shop windows light the lower floors.
      for (let i = 0; i < 7; i++) { const x = 60 + i * 208, y = 1090 + chance(i * 3) * 90, col = [key, "#ff5fa8", "#ffc24d", "#6fe3ff"][i % 4]; glow(c, x + 45, y + 30, 170, col, .4); box(c, x, y, 90 + chance(i) * 40, 44, "#0b0a24", 8); c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.roundRect(x, y, 90 + chance(i) * 40, 44, 8); c.stroke(); box(c, x + 16, y + 18, 54, 8, col, 4); }
    } },
    { run: 620, draw: (c) => PLACE.road.layers[3].draw(c, night) }, { run: 1500, draw: (c) => PLACE.road.layers[4].draw(c, night) },
  ], live: (c, n) => PLACE.road.live!(c, n) },

  hills: { like: "hill", sky(c) { wash(c, "#3f8fe0", "#7fc4f5", "#cdeefa", "#fff3cf", "#fff3cf"); glow(c, 820, 520, 520, "#fff4c4", .9); disc(c, 820, 520, 92, "#fffbe6"); }, strips: [
    { run: 34, draw(c) { round(c, () => { for (let i = 0; i < 4; i++) puff(c, 180 + i * 380, 640 + chance(i * 3) * 330, 120 + chance(i) * 80, "#ffffff", "#cfe3f5", i + 3); }); ridge(c, 1190, 120, 2, 1, fade(c, 1040, 1320, "#8fb8d8", "#b9dbe0")); } },
    { run: 120, draw(c) { ridge(c, 1260, 90, 3, 2.4, fade(c, 1150, 1400, "#6fb389", "#8fca8d")); for (let i = 0; i < 16; i++) { const x = 40 + i * 90, y = hillAt(x, 1260, 90, 3, 2.4); tree(c, x, y + 6, 74 + chance(i) * 40, "#3f8a63", "#5fa876", "#54503f", i); } } },
    { run: 420, draw(c) { ridge(c, 1350, 34, 2, .6, fade(c, 1300, 1400, "#5faa52", "#417f3f")); round(c, () => { for (let i = 0; i < 5; i++) tree(c, 130 + i * 296 + chance(i) * 70, 1384, 290 + chance(i * 3) * 130, "#2f7a43", "#5cb256", "#5a4030", i * 2); }); } },
    { run: 900, draw(c) { for (let i = 0; i < 230; i++) { const x = chance(i) * STRIP, h = 16 + chance(i * 3) * 34; c.fillStyle = i % 3 ? "#3d8a3d" : "#6cbc4f"; c.beginPath(); c.moveTo(x - 6, 1392); c.quadraticCurveTo(x, 1384 - h * .5, x + 8 * (chance(i * 5) - .3), 1388 - h); c.quadraticCurveTo(x + 5, 1384 - h * .4, x + 7, 1392); c.fill(); if (i % 9 === 0) disc(c, x, 1384 - h, 6, ["#ffd84d", "#ff8fa8", "#fff"][i % 3]); } } },
    { run: 1500, draw: (c) => road(c, "#8a8791", "#4f4c5a", "#fff4cf", "#fffbe8") },
  ], live: (c, n) => wind(c, n.t, "#fff", .8) },

  beach: { like: "sea", sky: (c) => { PLACE.sea.layers[0].draw(c, night); c.fillStyle = fade(c, 1200, 1400, "#f0785f", "#7a3f8a", "#54357f"); c.fillRect(L0, 1200, R0 - L0, 260); }, strips: [
    { run: 30, draw(c) { c.fillStyle = "#8a3f78"; c.beginPath(); c.moveTo(900, 1204); c.quadraticCurveTo(1010, 1130, 1090, 1150); c.quadraticCurveTo(1170, 1110, 1260, 1170); c.lineTo(1330, 1204); c.fill(); c.fillStyle = "#fff3e2"; for (const [x, s] of [[320, 1], [610, .7]]) { c.beginPath(); c.moveTo(x, 1140 - 40 * s); c.lineTo(x, 1206); c.lineTo(x + 46 * s, 1206); c.fill(); c.fillRect(x - 30 * s, 1210, 84 * s, 8 * s); } } },
    { run: 330, draw(c) { ridge(c, 1352, 12, 3, 1, fade(c, 1330, 1400, "#f7c08a", "#d08a78")); round(c, () => { for (const [x, s, d] of [[150, 1, 1], [560, .78, -1], [1040, 1.08, 1], [1280, .8, 1]]) palm(c, x, 1384, s, d, "#331a4c"); for (const [x, col] of [[360, "#ff5f7f"], [860, "#3fb8c4"]] as [number, string][]) { c.strokeStyle = "#5a2f57"; c.lineWidth = 7; c.beginPath(); c.moveTo(x, 1380); c.lineTo(x + 16, 1220); c.stroke(); c.fillStyle = col; c.beginPath(); c.moveTo(x - 92, 1252); c.quadraticCurveTo(x + 10, 1130, x + 124, 1232); c.quadraticCurveTo(x + 10, 1212, x - 92, 1252); c.fill(); } }); } },
    { run: 760, draw(c) { for (let x = 24; x < STRIP; x += 185) { box(c, x, 1322, 17, 72, "#4a2650", 5); disc(c, x + 8, 1322, 13, "#ffe0b0"); } c.strokeStyle = "#6d3a66"; c.lineWidth = 7; c.beginPath(); for (let x = -161; x < STRIP + 185; x += 185) { c.moveTo(x + 8, 1336); c.quadraticCurveTo(x + 100, 1374, x + 193, 1336); } c.stroke(); } },
    { run: 1500, draw: (c) => road(c, "#8d5a78", "#3a2350", "#ffd9a0", "#ffeccb") },
  ], live(c, n) { c.save(); c.globalCompositeOperation = "screen"; for (let i = 0; i < 46; i++) { const q = i / 46, y = 1212 + q * 118, w = (24 + 120 * q) * (.5 + chance(i)), x = 560 + (chance(i * 3) - .5) * (260 + q * 700) + Math.sin(n.t * 1.6 + i) * 16; c.globalAlpha = .25 + .45 * Math.sin(n.t * 3.1 + i * 2.7) ** 2; c.fillStyle = "#ffe4a6"; c.fillRect(x - w / 2, y, w, 2.5 + q * 3); } c.restore(); } },

  clouds: { like: "sky", sky(c) { wash(c, "#4aa3f0", "#8fd0fb", "#d9f1ff", "#ffe6ee", "#ffd0dd"); glow(c, 300, 560, 620, "#fff6da", .8); c.lineWidth = 26; c.globalAlpha = .34; for (const [i, col] of ["#ff8f9f", "#ffc27a", "#fff09a", "#a8e8a8", "#9fd0ff", "#c9b0ff"].entries()) { c.strokeStyle = col; c.beginPath(); c.arc(620, 1360, 640 - i * 26, Math.PI, TAU); c.stroke(); } c.globalAlpha = 1; }, strips: [
    { run: 70, draw(c) { round(c, () => { for (let i = 0; i < 6; i++) puff(c, 120 + i * 246, 760 + chance(i * 3) * 460, 130 + chance(i) * 90, "#ffffff", "#bcdcf6", i + 20); }); } },
    { run: 300, draw(c) { round(c, () => { for (let i = 0; i < 6; i++) puff(c, 90 + i * 250, 1330 + chance(i * 5) * 50, 230 + chance(i) * 70, "#ffffff", "#d5e3fa", i + 40); }); } },
    { run: 1500, draw(c) { c.fillStyle = fade(c, 1380, H, "#fdf3ff", "#a9b8f0"); c.fillRect(0, 1380, STRIP, H - 1380); for (const [i, col] of ["#ffb3c1", "#ffd6a0", "#fff3a8", "#b9ecc0", "#a9d6ff", "#d0bcff"].entries()) { c.globalAlpha = .85; c.fillStyle = col; c.fillRect(0, 1384 + i * 17, STRIP, 17); } c.globalAlpha = 1; for (let x = 0; x < STRIP; x += 370) box(c, x + 40, 1668, 220, 17, "#fff", 8); } },
    { run: 1800, draw(c) { round(c, () => { for (let i = 0; i < 6; i++) puff(c, 100 + i * 250, 1905 + chance(i) * 40, 190, "#ffffff", "#dbe4fb", i + 60); }); } },
  ], live: (c, n) => wind(c, n.t, "#fff", 1.3) },

  space: { like: "space", sky: (c) => PLACE.space.layers[0].draw(c, night), strips: [
    { run: 24, draw(c) { round(c, () => { for (let i = 0; i < 70; i++) { c.globalAlpha = .4 + .6 * chance(i * 5); disc(c, chance(i + 90) * STRIP, chance(i * 3.7) * 1370, 1.5 + chance(i * 9) ** 4 * 5, "#eaf2ff"); } c.globalAlpha = 1; }); } },
    { run: 80, draw(c) { round(c, () => {
      const x = 900, y = 700; c.save(); c.translate(x, y); c.rotate(-.35); const ring = (from: number, to: number) => { for (const [r, w, col] of [[292, 26, "#ffd9b0"], [246, 14, "#ff9fb4"], [332, 8, "#c4a6ff"]] as [number, number, string][]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, r, r * .26, 0, from, to); c.stroke(); } }; ring(Math.PI, TAU); const g = c.createLinearGradient(-150, -150, 150, 150); g.addColorStop(0, "#ffd1a0"); g.addColorStop(.5, "#ff7f9f"); g.addColorStop(1, "#5a2f9f"); disc(c, 0, 0, 176, g); ring(0, Math.PI); c.restore();
      const e = c.createLinearGradient(180, 980, 330, 1160); e.addColorStop(0, "#9fe0ff"); e.addColorStop(1, "#2f4fb0"); disc(c, 260, 1070, 96, e); c.save(); c.beginPath(); c.arc(260, 1070, 96, 0, TAU); c.clip(); c.fillStyle = "#6fd09a"; for (const [a, b, r] of [[210, 1040, 40], [300, 1100, 46], [280, 1010, 24]]) disc(c, a, b, r); c.restore();
    }); } },
    { run: 380, draw(c) { round(c, () => { for (let i = 0; i < 8; i++) { const x = 60 + i * 185, y = 1130 + chance(i * 3) * 190, r = 16 + chance(i * 5) * 34; c.save(); c.translate(x, y); c.rotate(i); c.fillStyle = "#4a3a8f"; c.beginPath(); for (let k = 0; k < 7; k++) c.lineTo(Math.cos(k / 7 * TAU) * r * (.75 + chance(i + k) * .4), Math.sin(k / 7 * TAU) * r * (.75 + chance(i + k) * .4)); c.fill(); c.fillStyle = "#8a78d8"; c.beginPath(); c.ellipse(-r * .2, -r * .25, r * .42, r * .25, .4, 0, TAU); c.fill(); c.restore(); } }); } },
    { run: 1500, draw(c, key) { glow(c, 740, 1380, 700, "#7a5cff", .5); c.fillStyle = fade(c, 1380, H, "#34208f", "#0b0630"); c.fillRect(0, 1380, STRIP, H - 1380); box(c, 0, 1376, STRIP, 12, "#d7c8ff"); box(c, 0, 1392, STRIP, 5, key); c.globalAlpha = .34; c.fillStyle = "#a78fff"; for (let x = 0; x < STRIP; x += 185) c.fillRect(x, 1396, 4, H); for (const y of [1440, 1520, 1650, 1830]) c.fillRect(0, y, STRIP, 4); c.globalAlpha = 1; for (let x = 0; x < STRIP; x += 370) box(c, x + 40, 1668, 220, 17, "#f0e8ff", 8); } },
  ], live: (c, n) => { wind(c, n.t, "#cfc0ff", 1.5); glow(c, 540, 1380, 520, "#a88cff", .18 + n.pulse * .22); } },

  love: { like: "glow", sky(c) { wash(c, "#ff7fae", "#ffa3bf", "#ffd0cf", "#ffe9d6", "#ffe9d6"); glow(c, 700, 760, 620, "#fff2dc", .9); disc(c, 700, 760, 130, "#fff6e6"); }, strips: [
    { run: 44, draw(c) { round(c, () => { for (let i = 0; i < 5; i++) puff(c, 130 + i * 300, 560 + chance(i * 3) * 420, 110 + chance(i) * 70, "#fff5f5", "#ffc3d4", i + 9); }); ridge(c, 1220, 80, 2, 2, fade(c, 1130, 1340, "#ff9fbd", "#ffc4c9")); } },
    { run: 340, draw(c) { ridge(c, 1346, 30, 2, 1.2, fade(c, 1300, 1400, "#f07fa4", "#d85f8f")); round(c, () => { for (let i = 0; i < 5; i++) { const x = 120 + i * 296, s = 330 + chance(i) * 110; tree(c, x, 1384, s, "#ff7fa8", "#ffc0d4", "#8a4560", i * 3); c.fillStyle = "#fff0f4"; for (let k = 0; k < 6; k++) { heart(c, x + (chance(i * 7 + k) - .5) * s * .7, 1384 - s * (.75 + chance(i + k * 3) * .36), 24, chance(k) - .5); c.fill(); } } }); } },
    { run: 1500, draw: (c) => road(c, "#d86f98", "#7f3562", "#ffe3e0", "#fff2f0") },
  ], live(c, n) { for (let i = 0; i < 18; i++) { const x = R0 - ((n.t * (380 + chance(i) * 420) + chance(i * 7) * 1600) % 1500), y = 520 + chance(i * 3) * 860 + Math.sin(n.t * 2 + i) * 40; c.fillStyle = i % 2 ? "#fff" : "#ff9fbb"; c.globalAlpha = .8; c.save(); c.translate(x, y); c.rotate(n.t * 2 + i); c.beginPath(); c.ellipse(0, 0, 14, 7, 0, 0, TAU); c.fill(); c.restore(); } c.globalAlpha = 1; } },

  tunnel: { like: "dark", sky(c) { wash(c, "#2a1f28", "#1f1620", "#241a26", "#0a0810"); }, strips: [
    { run: 900, draw(c) { c.fillStyle = fade(c, 300, 1384, "#1a1420", "#3a2a2c", "#241a22"); c.fillRect(0, 300, STRIP, 1084); for (let x = 0; x < STRIP; x += 185) { c.fillStyle = "#0c0910"; c.fillRect(x, 300, 7, 1084); } for (const y of [620, 940, 1210]) { c.fillStyle = "#0c0910"; c.fillRect(0, y, STRIP, 6); } for (let x = 0; x < STRIP; x += 370) { c.fillStyle = "#171019"; c.fillRect(x, 0, 74, 300); c.fillStyle = "#3a2b30"; c.fillRect(x + 74, 0, 8, 300); } c.fillStyle = "#0c0910"; c.fillRect(0, 280, STRIP, 40); for (let x = 92; x < STRIP; x += 370) { glow(c, x + 70, 470, 330, "#ffb35a", .75); box(c, x, 452, 140, 34, "#fff0cf", 10); } box(c, 0, 1296, STRIP, 88, "#15101a"); for (let x = 0; x < STRIP; x += 74) { c.fillStyle = "#ffcf4d"; c.beginPath(); c.moveTo(x, 1384); c.lineTo(x + 26, 1350); c.lineTo(x + 62, 1350); c.lineTo(x + 36, 1384); c.fill(); } } },
    { run: 1500, draw(c) { road(c, "#4a3a3c", "#120d16", "#ffcf8a", "#ffe9c4"); } },
  ], live: (c, n) => wind(c, n.t, "#ffd9a0", 1.2) },
};
/** What a stretch of road does to the light on the rider, and how the words are made there. */
export const roadside = (id: LandId): Place => { const p = PLACE[LANDS[id].like]; return { ...PLACE.road, made: id === "tunnel" ? "bulbs" : id === "love" ? "ink" : id === "city" ? "neon" : "air", colour: p.colour, tint: p.tint, rim: p.rim, side: 1 }; };
