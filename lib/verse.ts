import { LINE } from "./cast.ts";
import { settle, within } from "./cuts.ts";
import { opening, type Extra, type Plan } from "./director.ts";
import type { Words } from "./hooks.ts";
import { cased, face, PLAIN, type FontId, type Lettering } from "./lettering.ts";
import { linesOf, withLyrics, type Lyrics } from "./lyrics.ts";
import { ENERGY_RATE, type Song } from "./song.ts";

/** Reels made only of moving words. Nothing here needs a picture. */
export type VerseStyle = "poster" | "night" | "paper" | "typed" | "titles";
export const VERSE_STYLES: { id: VerseStyle; name: string; about: string }[] = [
  { id: "poster", name: "Loud poster", about: "Huge letters, and a new colour for each line" },
  { id: "night", name: "Night lights", about: "Heavy white words over slow coloured light" },
  { id: "paper", name: "Notebook", about: "Written by hand as it is sung, key words underlined" },
  { id: "typed", name: "Typewriter", about: "Typed out letter by letter on plain paper" },
  { id: "titles", name: "Film titles", about: "Quiet, elegant words that fade up on black" },
];
export type Moves = "stack" | "big" | "sides" | "echo" | "wave" | "write" | "fade";
export const MOVES: [Moves, string][] = [["stack", "Stacks up to fill the screen"], ["big", "One word at a time"], ["sides", "Slides in from both sides"], ["echo", "Repeats up the screen"], ["wave", "Rides a wave"], ["write", "Written out"], ["fade", "Fades up softly"]];
/** Choices for one line. Anything left out is picked from the line and the music. */
export type LineEdit = { move?: Moves; key?: number };
export type VerseEdit = { style: VerseStyle; move: "auto" | Moves; energy: number; each: Record<number, LineEdit> };
export const AS_VERSE: VerseEdit = { style: "poster", move: "auto", energy: .7, each: {} };

type Ground = { back: string; ink: string; key: string };
const LOOKS: Record<VerseStyle, { font: Exclude<FontId, "auto">; grounds: Ground[]; pool: Moves[] }> = {
  poster: { font: "poster", grounds: [{ back: "#ff4a26", ink: "#fff1dc", key: "#1a0d08" }, { back: "#1a0d08", ink: "#ffd447", key: "#ff4a26" }, { back: "#ffd447", ink: "#1a0d08", key: "#e2330f" }, { back: "#2442ff", ink: "#fff1dc", key: "#ffd447" }, { back: "#fff1dc", ink: "#1a0d08", key: "#ff4a26" }], pool: ["stack", "sides", "big", "stack"] },
  night: { font: "plain", grounds: [{ back: "#05060f", ink: "#ffffff", key: "#8fe3ff" }], pool: ["stack", "wave", "big", "sides"] },
  paper: { font: "written", grounds: [{ back: "#f4eedd", ink: "#20315f", key: "#d23a24" }], pool: ["write"] },
  typed: { font: "typed", grounds: [{ back: "#e9e6df", ink: "#1b1a18", key: "#c22a1c" }], pool: ["write"] },
  titles: { font: "elegant", grounds: [{ back: "#070707", ink: "#f3ead9", key: "#e0b35c" }], pool: ["fade"] },
};
export type VerseLine = { nth: number; start: number; end: number; text: string; words: { text: string; at: number }[]; move: Moves; ground: number; key: number; loud: number };
export type Verse = { kind: "verse"; style: VerseStyle; lines: VerseLine[]; energy: number; level: number[] };

const SMALL = new Set("a an the and or but of to in on at for from with by is am are was were be been it its it's i i'm im me my we us our you your he she they them this that so if as not no do does did don't can just like when what all oh ooh yeah la na hey hai hain hoon ho tha thi the ka ki ke ko se mein main tu tum mera meri mere tera teri tere ye yeh wo woh jo na aur bhi hi है हैं हूँ हो था थी का की के को से में मैं तू तुम ये वो जो और भी ही".split(" "));
const plain = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{M}\d']/gu, "");
/** The word worth looking at: the longest one that isn't filler, and the later one when two are equal. */
export function keyWord(words: string[]) { let best = -1, top = 0; words.forEach((w, i) => { const p = plain(w), s = SMALL.has(p) ? 0 : p.length + i * .05; if (s > top) { top = s; best = i; } }); return best; }

/** A reel with an opening, an ending and room between them, on the beat. Give it `beats` when the middle sets its own length. */
export function shell(song: Song, words: Words, extra: Extra, size: { seconds: number } | { beats: number }): Plan {
  let beat = 60 / song.bpm; if (beat > .8) beat /= 2; const o = opening("wall", words, beat), drop = o.drop, outro = !!(words.ending || words.link), own = "beats" in size;
  const wanted = own ? 0 : extra.loop ? Math.max(Math.round(size.seconds / beat), 1) * beat : size.seconds, beats = own ? size.beats : Math.max(Math.round((wanted - (outro ? 2.4 : 0) - drop) / beat), Math.ceil(2.4 / beat));
  const endingAt = outro || own ? drop + beats * beat : Math.max(wanted, drop + 2.4) - .3, tail = extra.loop ? (outro ? Math.ceil(2 / beat) * beat : own ? 0 : .3) : outro ? 2 : .3, duration = Math.max(wanted, extra.loop ? endingAt + tail : Math.round((endingAt + tail) * 30) / 30), until = duration - (extra.loop ? .8 : .1);
  const texts = [...o.texts]; if (words.ending) texts.push({ role: "ending", text: words.ending, start: endingAt + Math.min(beat, .5), end: until, style: "rise", y: .45 }); if (words.link) texts.push({ role: "link", text: words.link, start: endingAt + Math.min(beat * 1.5, .75), end: until, style: "rise", y: .6 });
  return within(settle({ cut: "wall", loop: extra.loop, heading: song.name, tint: 0, type: "song", duration, name: words.ending || words.link, link: words.link, hand: 0, turn: o.one, outro, beat, drop, songStart: song.drop - drop, shots: [], stops: [], texts, endingAt, blackout: 0, whole: 1, tag: "" } satisfies Plan, song), song);
}

export function directVerse(song: Song, words: Words, edit: VerseEdit, lyrics: Lyrics, seconds: number, extra: Extra = {}): Plan {
  const plan = withLyrics(shell(song, words, extra, { seconds }), { ...lyrics, hidden: false }, song, () => .46, LINE), look = LOOKS[edit.style], sung = plan.texts.filter((x) => x.role === "lyric").sort((a, b) => a.start - b.start), all = linesOf(lyrics).map((l) => l.split(/\s+/).map(plain).join(" "));
  const top = Math.max(...song.energy, .01), level = Array.from({ length: Math.ceil(plan.duration * ENERGY_RATE) + 1 }, (_, i) => (song.energy[Math.round((plan.songStart + i / ENERGY_RATE) * ENERGY_RATE)] ?? 0) / top), loudAt = (a: number, b: number) => { const e = level.slice(Math.floor(a * ENERGY_RATE), Math.max(Math.ceil(b * ENERGY_RATE), Math.floor(a * ENERGY_RATE) + 1)); return e.reduce((x, y) => x + y, 0) / Math.max(e.length, 1); };
  const lines: VerseLine[] = [];
  for (const x of sung) {
    // They are drawn by the scene, not on top of it.
    x.world = true; const ws = x.text.split(/\s+/), cue = x.cue ?? x.start, gap = Math.min(x.gap ?? .3, .5), at = ws.map((_, i) => Math.max(cue + (x.wordStarts?.[i] ?? i * gap), 0)), nth = x.nth ?? 0, own = edit.each[nth] ?? {}, last = lines.at(-1), loud = loudAt(x.start, x.end), quickest = Math.min(...at.slice(1).map((t, i) => t - at[i]), 9);
    let move = own.move ?? (edit.move === "auto" ? undefined : edit.move);
    if (!move) {
      const again = all.indexOf(all[nth]) < nth, roomy = quickest >= .17, pool = look.pool;
      move = pool.length === 1 ? pool[0] : again && ws.length <= 5 && last?.move !== "echo" ? "echo" : ws.length <= 3 && loud > .6 && roomy ? "big" : pool[lines.length % pool.length];
      if (pool.length > 1 && ((move === "big" && !roomy) || (move === "wave" && x.text.length > 34) || move === last?.move)) move = last?.move === "stack" ? "sides" : "stack";
    }
    lines.push({ nth, start: x.start, end: x.end, text: x.text, words: ws.map((text, i) => ({ text, at: at[i] })), move, ground: (lines.length + 1) % look.grounds.length, key: own.key ?? keyWord(ws), loud });
  }
  return { ...plan, board: { kind: "verse", style: edit.style, lines, energy: edit.energy, level } };
}

const groundsOf = (v: Verse) => LOOKS[v.style].grounds;
/** The colours at one moment. The opening and the ending share the first, so a loop has no join. */
export function groundAt(plan: Plan, v: Verse, t: number): Ground { const g = groundsOf(v); if (t < plan.drop || t >= plan.endingAt) return g[0]; return g[v.lines.findLast((l) => t >= l.start)?.ground ?? 0]; }
/** How the opening, the ending and the lines look unless somebody has changed them. */
export const lettered = (L: Lettering, font: FontId, ink: string): Lettering => ({ ...L, font: L.font === "auto" ? font : L.font, color: L.color === PLAIN.color ? ink : L.color, shadow: L.shadow === PLAIN.shadow ? 0 : L.shadow });
export const verseText = (plan: Plan, v: Verse, L: Lettering, t: number) => lettered(L, LOOKS[v.style].font, groundAt(plan, v, t).ink);
export const swatch = (v: Verse, l: VerseLine) => groundsOf(v)[l.ground];

// ---------- drawing ----------
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b), out = (x: number) => 1 - (1 - clamp(x)) ** 4, both = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, back = (x: number) => { x = clamp(x) - 1; return 1 + 2.4 * x ** 3 + 1.4 * x ** 2; };
type Row = { from: number; to: number; size: number; y: number; tall: number };
/** The space words may use, in a frame 1080 wide: clear of what Instagram puts at the top, bottom and side. */
const WIDE = 900, TALL = 1080, MIDDLE = 880;
const rows = new Map<string, Row[]>();
const tallScript = /[\u0900-\u0dff\u0e00-\u0eff]/;

export function drawVerse(ctx: CanvasRenderingContext2D, w: number, h: number, plan: Plan, v: Verse, L0: Lettering, t: number) {
  const k = w / 1080, grounds = groundsOf(v), on = t >= plan.drop && t < plan.endingAt, i = on ? v.lines.findLastIndex((l) => t >= l.start) : -1, line = v.lines[i], g = groundAt(plan, v, t), since = t - plan.drop, beat = Math.exp(-(((since % plan.beat) + plan.beat) % plan.beat) * 6);
  ctx.save(); ctx.scale(k, k); const H = h / k; ctx.fillStyle = g.back; ctx.fillRect(0, 0, 1080, H);
  if (v.style === "poster") {
    // Each new colour sweeps in over the last one.
    const from = line && i ? grounds[v.lines[i - 1].ground] : grounds[0], at = line ? line.start : t >= plan.endingAt ? plan.endingAt : -9, was = t >= plan.endingAt && v.lines.length ? grounds[v.lines.at(-1)!.ground] : from, e = out((t - at) / .3);
    if (e < 1) { ctx.fillStyle = was.back; const n = Math.max(i, 0) % 4; if (n === 0) ctx.fillRect(0, 0, 1080, H * (1 - e)); else if (n === 1) ctx.fillRect(1080 * e, 0, 1080, H); else if (n === 2) ctx.fillRect(0, H * e, 1080, H); else ctx.fillRect(0, 0, 1080 * (1 - e), H); }
  } else if (v.style === "night") {
    const loud = v.level[Math.floor(clamp(t, 0, plan.duration) * ENERGY_RATE)] ?? .5, lap = t / plan.duration * Math.PI * 2; ctx.globalCompositeOperation = "lighter";
    ([[300, 520, 760, "38,70,255"], [860, 980, 700, "255,44,120"], [360, 1500, 820, "0,170,190"]] as const).forEach(([x, y, r, c], n) => { const cx = x + 190 * Math.sin(lap * (n + 1) + n * 2), cy = y + 170 * Math.cos(lap * (2 - (n % 2)) + n), R = r * (.86 + .2 * loud + .05 * beat), f = ctx.createRadialGradient(cx, cy, 0, cx, cy, R), a = .3 + .22 * loud; f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(.5, `rgba(${c},${a * .36})`); f.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = f; ctx.fillRect(0, 0, 1080, H); });
    ctx.globalCompositeOperation = "source-over";
  } else if (v.style === "paper") {
    ctx.fillStyle = "#8fb0cf66"; for (let y = 210; y < H; y += 118) ctx.fillRect(0, y, 1080, 3); ctx.fillStyle = "#d9705f80"; ctx.fillRect(96, 0, 4, H);
    ctx.fillStyle = "#0000001c"; for (const y of [300, 960, 1620]) { ctx.beginPath(); ctx.arc(44, y, 24, 0, 7); ctx.fill(); }
  } else if (v.style === "typed") { ctx.fillStyle = "#00000009"; for (let n = 0; n < 60; n++) ctx.fillRect((n * 377) % 1080, (n * 733) % H, 5 + (n % 4) * 60, 2); }
  if (on) {
    // Between lines, and in songs without any, bars follow how loud the song is.
    const next = v.lines[i + 1]?.start ?? plan.endingAt, quiet = line ? line.end : plan.drop, gap = next - quiet;
    if ((!line || t >= line.end) && gap > .9) { const a = both((t - quiet) / .3) * both((next - t) / .2); ctx.globalAlpha = a; ctx.fillStyle = g.ink; for (let n = 0; n < 7; n++) { const e = v.level[Math.max(Math.floor(t * ENERGY_RATE) - Math.abs(n - 3), 0)] ?? 0, tall = 60 + 520 * e * (.45 + .55 * Math.abs(Math.sin(t * (3 + n * .7) + n * 1.9))) + 50 * beat; ctx.fillRect(540 - 3.5 * 104 + n * 104 + 17, MIDDLE - tall / 2, 70, tall); } ctx.globalAlpha = 1; }
    if (line && t < line.end) sayLine(ctx, plan, v, line, lettered(L0, LOOKS[v.style].font, g.ink), g, t, beat, i, H);
  }
  ctx.restore();
}

function sayLine(ctx: CanvasRenderingContext2D, plan: Plan, v: Verse, l: VerseLine, L: Lettering, g: Ground, t: number, beat: number, i: number, H: number) {
  const { style, energy } = v, heavy = style === "poster" || style === "night", F = face(L, "song", heavy), scale = L.size, words = l.words.map((x) => cased(x.text, L, heavy)), n = words.length, since = t - l.start, left = l.end - t, way = i % 2 ? 1 : -1;
  let size = 0; const font = (px: number) => { size = px; ctx.font = F.font(px); ctx.letterSpacing = `${L.letter * px}px`; }, wide = (s: string) => ctx.measureText(s).width - L.letter * size, hue = (j: number) => (j === l.key ? g.key : L.color), tall = words.some((x) => tallScript.test(x)), lead = (tall ? 1.3 : heavy && L.caps !== "lower" && L.caps !== "typed" ? (L.font === "poster" ? 1.02 : .86) : 1.02) * L.line / 1.2;
  const cy = MIDDLE + L.height * H, shade = () => { ctx.shadowColor = `rgba(0,0,0,${.8 * L.shadow})`; ctx.shadowBlur = L.shadow ? 30 * L.shadow * ctx.getTransform().a : 0; };
  ctx.textBaseline = "middle"; ctx.textAlign = "left"; shade();
  const strip = (j: number, x: number, y: number, width: number) => { if (!L.mark || j !== l.key) return; ctx.save(); ctx.shadowColor = "transparent"; ctx.fillStyle = L.markColor; ctx.fillRect(x - 16, y - size * .56, width + 32, size * 1.1); ctx.restore(); };
  // The whole line leans and breathes a little, then leaves as the next one lands.
  const go = both((.14 - left) / .14), lively = energy * (style === "titles" ? .5 : 1); ctx.translate(540, cy); ctx.scale(1 + (since * .012 + beat * .014) * lively, 1 + (since * .012 + beat * .014) * lively); if (heavy && (l.move === "stack" || l.move === "sides")) ctx.rotate(way * .035 * energy); ctx.translate(0, -go * 60 * energy); const seen = 1 - go;

  if (l.move === "big") {
    const j = Math.max(l.words.findLastIndex((x) => t >= x.at), 0), a = t - Math.max(l.words[j].at, l.start), s = 1 + .5 * energy * (1 - out(a / .2)); font(200); font(Math.min(200 * WIDE / wide(words[j]), 620) * Math.min(scale, 1.15));
    // Every other word swaps the colours, but only on the loud style.
    if (style === "poster" && j % 2) { ctx.save(); ctx.setTransform(ctx.canvas.width / 1080, 0, 0, ctx.canvas.width / 1080, 0, 0); ctx.fillStyle = g.ink; ctx.shadowColor = "transparent"; ctx.fillRect(0, 0, 1080, H); ctx.restore(); }
    ctx.rotate(way * (1 - out(a / .25)) * .09 * energy); ctx.scale(s, s); ctx.globalAlpha = seen * clamp(a / .04); const x = -wide(words[j]) / 2; strip(j, x, 0, wide(words[j])); ctx.fillStyle = style === "poster" && j % 2 ? g.back : hue(j); shade(); ctx.fillText(words[j], x, 0); return;
  }
  if (l.move === "write" || l.move === "fade" || l.move === "wave") {
    // Ordinary lines of text, as large as they fit.
    const letters = l.move === "wave", most = letters ? 230 : style === "paper" ? 250 : 190; const fit = style === "paper" ? WIDE - 60 : WIDE; let block: number[][] = [], lh = 0; font(100);
    for (let px = most * Math.min(scale, 1.5) * (letters ? 1 : F.scale); px > 24; px *= .94) { font(px); lh = px * (tall ? 1.4 : 1.12) * L.line / 1.2; const space = ctx.measureText(" ").width; block = [[]]; let x = 0; words.forEach((s, j) => { const wd = ctx.measureText(s).width; if (x && x + wd > fit) { block.push([]); x = 0; } block.at(-1)!.push(j); x += wd + space; }); if (block.length * lh <= TALL * (letters ? .8 : .9) && Math.max(...words.map(wide)) <= fit) break; }
    const space = ctx.measureText(" ").width, lefty = L.align === "left" || (L.align === "center" && l.move === "write"), typing = style === "typed";
    let caret: [number, number] | null = null;
    block.forEach((row, r) => {
      const whole = row.reduce((s, j) => s + ctx.measureText(words[j]).width + space, -space); let x = lefty ? -WIDE / 2 + (style === "paper" ? 50 : 0) : L.align === "right" ? WIDE / 2 - whole : -whole / 2; const y = (r - (block.length - 1) / 2) * lh;
      for (const j of row) {
        const a = t - l.words[j].at, wd = ctx.measureText(words[j]).width, until = l.words[j + 1]?.at ?? l.end; if (a >= 0) {
          ctx.fillStyle = hue(j); ctx.globalAlpha = seen;
          if (l.move === "write") {
            const chars = [...words[j]], took = Math.min((until - l.words[j].at) * .85, chars.length * .07), done = Math.min(Math.floor(a / took * chars.length) + 1, chars.length), text = chars.slice(0, done).join(""); strip(j, x, y, wide(text)); ctx.fillText(text, x, y); caret = [x + ctx.measureText(text).width, y];
            // The key word gets underlined by hand once it is finished.
            if (j === l.key && !L.mark) { const e = both((a - took) / .28); if (e > 0) { ctx.strokeStyle = g.key; ctx.lineWidth = typing ? 7 : 9; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); for (let q = 0; q <= 24 * e; q++) { const f = q / 24, X = x - 8 + (wd + 16) * f, Y = y + size * .46 + (typing ? 0 : Math.sin(f * 7 + j) * 7 - f * 8); if (q) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke(); } }
          } else if (letters) {
            let px = x; const e = back(a / .3); [...new Intl.Segmenter().segment(words[j])].forEach(({ segment: c }, q) => { const cw = ctx.measureText(c).width, up = Math.sin(t * 4.2 - (px + cw / 2) / 170) * 34 * energy; ctx.save(); ctx.globalAlpha = seen * clamp((a - q * .018) / .08); ctx.translate(px + cw / 2, y + up + (1 - e) * 70); ctx.rotate(Math.cos(t * 4.2 - px / 170) * -.07 * energy); ctx.fillText(c, -cw / 2, 0); ctx.restore(); px += cw; });
          } else { const e = out(a / .8), soft = (1 - clamp(a / .45)) * 14; ctx.globalAlpha = seen * both(a / .5); strip(j, x, y, wide(words[j])); if (soft > .4) ctx.filter = `blur(${soft * ctx.canvas.width / 1080}px)`; ctx.fillText(words[j], x, y + (1 - e) * 34 * energy); ctx.filter = "none"; }
        }
        x += wd + space;
      }
    });
    if (typing && l.move === "write" && Math.floor(t * 3) % 2 === 0) { const [x, y] = (caret as [number, number] | null) ?? [-WIDE / 2, -(block.length - 1) / 2 * lh]; ctx.globalAlpha = seen; ctx.fillStyle = L.color; ctx.fillRect(x + 8, y - size * .42, size * .1, size * .78); }
    return;
  }
  // ---------- rows stretched to the full width ----------
  const echo = l.move === "echo", room = echo ? 520 : TALL, id = [l.text, l.key, echo, F.font(1), L.caps, L.letter, L.line, style].join("|"); let lay = rows.get(id);
  if (!lay) {
    font(100); const w1 = words.map((s) => ctx.measureText(s).width), sp = ctx.measureText(" ").width, sizeOf = (a: number, b: number) => { let s = -L.letter * 100 - sp; for (let j = a; j < b; j++) s += w1[j] + sp; return Math.min(100 * WIDE / s, echo ? 330 : tall ? 300 : 470); };
    let best = -Infinity; const parts = Math.min(n - 1, 11), steps = Array.from({ length: n - 1 }, (_, j) => j + 1).filter((j) => n <= 12 || j % Math.ceil((n - 1) / 11) === 0).slice(0, parts);
    for (let mask = 0; mask < 1 << steps.length; mask++) {
      const cuts = [0, ...steps.filter((_, b) => mask >> b & 1), n], made = cuts.slice(1).map((b, r) => ({ from: cuts[r], to: b, size: sizeOf(cuts[r], b) })), total = made.reduce((s, x) => s + x.size * lead, 0), fit = Math.min(1, room / total), small = Math.min(...made.map((x) => x.size)) * fit, alone = made.some((x) => x.from === l.key && x.to === l.key + 1);
      const good = Math.min(total / room, 1) + Math.min(small, 170) / 170 * .8 + (alone && n > 2 ? .22 : 0) - (1 - fit) * 1.4 - (echo ? made.length * .2 : 0) - (n > 2 ? made.filter((x) => x.to === x.from + 1 && x.from !== l.key && SMALL.has(plain(words[x.from]))).length * .3 : 0); if (good > best) { best = good; let y = -total * fit / 2; lay = made.map((x) => { const tall = x.size * fit * lead, row = { ...x, size: x.size * fit, y: y + tall / 2, tall }; y += tall; return row; }); }
    }
    if (rows.size > 300) rows.clear(); rows.set(id, lay!);
  }
  const shrink = Math.min(scale, 1.2), high = lay!.reduce((s, r) => s + r.tall, 0) * shrink, copies = echo ? Math.ceil(H / high / 2) + 1 : 0;
  for (let c = -copies; c <= copies; c++) {
    // The copies spread out from the middle, and slide against each other.
    const spread = echo && c ? out((t - Math.min(l.words.at(-1)!.at, l.start + 1.2) - (Math.abs(c) - 1) * .07) / .3) : 1; if (spread <= 0) continue; const slide = echo && c ? Math.sin(t * 1.6 + c) * 46 * energy : 0;
    for (const [r, row] of lay!.entries()) {
      font(row.size * shrink); const space = ctx.measureText(" ").width, whole = words.slice(row.from, row.to).reduce((s, x) => s + ctx.measureText(x).width + space, -space) - L.letter * size; let x = (L.align === "left" ? -WIDE / 2 : L.align === "right" ? WIDE / 2 - whole : -whole / 2) + slide; const y = row.y * shrink + c * high * (.8 + .2 * spread);
      for (let j = row.from; j < row.to; j++) {
        const a = t - l.words[j].at, wd = ctx.measureText(words[j]).width; if (a < 0) { x += wd + space; continue; } ctx.save(); ctx.fillStyle = hue(j);
        if (c) { ctx.globalAlpha = seen * spread * .85; ctx.shadowColor = "transparent"; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.strokeStyle = hue(j); ctx.strokeText(words[j], x, y); }
        else if (l.move === "sides") { const e = out(a / .34), from = ((r + j) % 2 ? 1 : -1) * 1100 * (1 - e); ctx.globalAlpha = seen; for (let q = e < .97 ? 3 : 0; q >= 0; q--) { ctx.globalAlpha = seen * (q ? .16 : 1); ctx.fillText(words[j], x + from * (1 + q * .22), y); } if (e > .97) { strip(j, x, y, wd); ctx.fillStyle = hue(j); ctx.fillText(words[j], x, y); } }
        else {
          // Each word comes up from behind the line under it.
          const e = out(a / .26), s = 1 + .16 * energy * (1 - out(a / .3)); ctx.globalAlpha = seen; if (a < .3 && !tall) { ctx.beginPath(); ctx.rect(x - 60, y - row.tall * shrink * .62, wd + 120, row.tall * shrink * 1.2); ctx.clip(); } ctx.translate(x + wd / 2, y + (1 - e) * row.tall * shrink); ctx.scale(s, s); strip(j, -wd / 2, 0, wd); ctx.fillText(words[j], -wd / 2, 0);
        }
        ctx.restore(); x += wd + space;
      }
    }
  }
}
