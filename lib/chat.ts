import type { Extra, Plan } from "./director.ts";
import type { Words } from "./hooks.ts";
import type { FontId } from "./lettering.ts";
import type { Song } from "./song.ts";
import { shell } from "./verse.ts";

/** Stories told as a chat on a phone. Every message lands on the beat. */
export type SkinId = "blue" | "green" | "dusk" | "retro";
export type Msg = { who: "me" | "them" | "note"; name?: string; text: string; react?: string };
export type ChatEdit = { skin: SkinId; title: string; pace: number; typing: boolean; seen: boolean; msgs: Msg[] };
export const AS_CHAT: ChatEdit = { skin: "blue", title: "", pace: .5, typing: true, seen: true, msgs: [] };
export const REACTIONS = ["❤️", "😂", "😮", "😢", "🔥", "👍"];
export const MOST_MESSAGES = 60, LONGEST_MESSAGE = 240;
type Skin = { name: string; about: string; wall: [string, string, string]; ink: string; font: FontId; screen: string; head: string; text: string; soft: string; me: [string, string]; meInk: string; them: string; themInk: string; keys: string; key: string; round: number; line?: string };
export const SKINS: Record<SkinId, Skin> = {
  blue: { name: "Blue", about: "White screen, blue bubbles", wall: ["#a9d0ff", "#d9ccff", "#ffd9e6"], ink: "#14233f", font: "plain", screen: "#ffffff", head: "#f5f5f8", text: "#111318", soft: "#7b7f8a", me: ["#2d8bff", "#1a6df0"], meInk: "#ffffff", them: "#e8e9ee", themInk: "#111318", keys: "#d5d8df", key: "#ffffff", round: 44 },
  green: { name: "Green", about: "Paper screen, pale green bubbles", wall: ["#0b3c39", "#176b57", "#0a2a33"], ink: "#eafff3", font: "plain", screen: "#efe8dd", head: "#0f5c50", text: "#ffffff", soft: "#6d7770", me: ["#d6f7c5", "#d6f7c5"], meInk: "#13261a", them: "#ffffff", themInk: "#13201a", keys: "#dcdad4", key: "#ffffff", round: 22 },
  dusk: { name: "Dusk", about: "Dark screen, purple to pink bubbles", wall: ["#1a1040", "#6b2a7d", "#e8557a"], ink: "#ffffff", font: "plain", screen: "#0c0c11", head: "#0c0c11", text: "#ffffff", soft: "#8e8c9b", me: ["#7a52ff", "#f04f96"], meInk: "#ffffff", them: "#262631", themInk: "#ffffff", keys: "#17171f", key: "#33333f", round: 48 },
  retro: { name: "Old messenger", about: "Pixel letters in little windows", wall: ["#b9a8ff", "#ffc7e6", "#a8ecff"], ink: "#33224f", font: "pixel", screen: "#fffaf0", head: "#ff9ed2", text: "#33224f", soft: "#8a769f", me: ["#b9f3ff", "#b9f3ff"], meInk: "#33224f", them: "#fff0a8", themInk: "#33224f", keys: "#d9cdf5", key: "#fffaf0", round: 8, line: "#33224f" },
};
export type Said = Msg & { nth: number; /** When somebody starts typing it, and when it lands. */ from: number; at: number; /** They typed, and then thought better of it. */ gone?: boolean };
export type Chat = { kind: "chat"; skin: SkinId; title: string; group: boolean; typing: boolean; seen: boolean; said: Said[]; of: number };

const ME = /^(me|i|you|myself|main|mai|मैं)$/i, STAMP = /^\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}[:.]\d{2}(?::\d{2})?(?:\s?[ap]\.?m\.?)?\]?\s*(?:-\s*)?/i;
/** Reads "Maya: are you up?" line by line. Square brackets make a note in the middle, and lines with no name carry on from the last person. */
export function readChat(text: string): Msg[] {
  const rows = text.split("\n").map((r) => r.replace(/[\u200e\u200f\u202f]/g, " ").trim().replace(STAMP, "").trim()).filter(Boolean), out: Msg[] = []; let last: Pick<Msg, "who" | "name"> = { who: "them" }, named = false;
  for (const r of rows) {
    const note = r.match(/^\[(.+)\]$/), m = r.match(/^([^:：]{1,30}?)\s*[:：]\s*(\S.*)$/), name = m?.[1].trim() ?? "", speaks = !!m && !/^\d+$/.test(name) && !/^https?$/i.test(name) && name.split(/\s+/).length <= 4 && !(/\d$/.test(name) && /^\d\d\b/.test(m[2]));
    if (note) { out.push({ who: "note", text: note[1].slice(0, LONGEST_MESSAGE) }); continue; }
    if (speaks) { named = true; last = ME.test(name) ? { who: "me" } : { who: "them", name }; }
    out.push({ ...last, text: (speaks ? m![2] : r).slice(0, LONGEST_MESSAGE) });
  }
  // With no names anywhere, two people take turns.
  if (!named) { let turn = 0; for (const m of out) if (m.who !== "note") m.who = turn++ % 2 ? "me" : "them"; }
  return out.slice(0, MOST_MESSAGES);
}
export const namesIn = (msgs: Msg[]) => [...new Set(msgs.flatMap((m) => (m.who === "them" && m.name ? [m.name] : [])))];
export const titleOf = (e: Pick<ChatEdit, "title" | "msgs">) => { const n = namesIn(e.msgs); return e.title.trim() || (n.length > 1 ? n.slice(0, 3).join(", ") : n[0] ?? "Unknown number"); };
export const thinks = (s: string) => /^(\.{2,}|…)$/.test(s.trim());

export function directChat(song: Song, words: Words, edit: ChatEdit, extra: Extra = {}): Plan {
  const start = shell(song, words, extra, { beats: 4 }), { beat, drop } = start, msgs = edit.msgs.map((m, nth) => ({ ...m, nth })).filter((m) => m.text.trim()), room = Math.floor((59.5 - drop - (start.duration - start.endingAt)) / beat), up = (s: number, least: number) => Math.max(Math.ceil(s / beat - .15), least);
  const last = up(1.5, 3);
  /** Beats from the message before to this one: time to read that one, and to watch this one being typed. */
  const plot = (slow: number) => { let at = 0; return msgs.map((m, i) => {
    const before = msgs[i - 1], reads = before ? up((.45 + before.text.length * .036) * slow, 1) : 0, writes = m.who === "note" || (!i && drop > 0) ? 0 : thinks(m.text) ? up(1.7 * slow, 2) : edit.typing ? up(Math.min(.35 + m.text.length * (m.who === "me" ? .04 : .026), 2.6) * slow, 1) : 0;
    const calm = before && before.who !== m.who ? .5 : 0, gap = Math.max(reads, writes, i || writes ? 1 : 0) + (calm && slow > 1.15 ? 1 : 0); at += gap; return { ...m, at, writes: Math.min(writes, gap) }; }); };
  let slow = 1.5 - edit.pace, list = plot(slow); while (list.length && list.at(-1)!.at + last > room && slow > .2) list = plot(slow *= .92);
  const fits = list.filter((m) => m.at + last <= room), beats = Math.max((fits.at(-1)?.at ?? 0) + last, 4), plan = shell(song, words, extra, { beats });
  const said: Said[] = fits.map(({ writes, at, ...m }) => ({ ...m, at: drop + at * beat, from: drop + (at - writes) * beat + (writes ? Math.min(.12, beat * .2) : 0), ...(thinks(m.text) && m.who !== "note" ? { gone: true } : {}) }));
  for (const x of plan.texts) if (x.role === "first" || x.role === "second") x.y = .36;
  return { ...plan, board: { kind: "chat", skin: edit.skin, title: titleOf(edit), group: namesIn(edit.msgs).length > 1, typing: edit.typing, seen: edit.seen, said, of: msgs.length } };
}

// ---------- drawing ----------
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b), out = (x: number) => 1 - (1 - clamp(x)) ** 3, both = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, spring = (x: number) => (x >= 1 ? 1 : x <= 0 ? 0 : 1 - Math.exp(-6 * x) * Math.cos(x * 9)), mixed = (a: number, b: number, x: number) => a + (b - a) * x;
const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\s)+$/u, HUES = ["#ff6b5e", "#8a6bff", "#12a594", "#e08a00", "#e0479e", "#2f80ed"], hueOf = (s: string) => HUES[[...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % HUES.length];
/** The phone, in a frame 1080 wide. Its sides stay clear of Instagram's buttons, and only its keyboard sits under the caption. */
const PHONE = { x: 100, y: 312, w: 860, h: 1570, r: 86 }, HEAD = 190, TYPE = 1262, DOTS = 88;
const laid = new Map<string, { lines: string[]; w: number; h: number; size: number; step: number; bare: boolean }>();

export function drawChat(ctx: CanvasRenderingContext2D, w: number, h: number, plan: Plan, c: Chat, t: number) {
  const k = w / 1080, S = SKINS[c.skin], H = h / k, lap = t / plan.duration * Math.PI * 2, since = t - plan.drop, beat = Math.exp(-(((since % plan.beat) + plan.beat) % plan.beat) * 6), family = c.skin === "retro" ? `"Pixelify Sans"` : `"Archivo Variable"`, font = (px: number, weight = 500) => { ctx.font = `${weight} ${px}px ${family}, "Segoe UI", "Nirmala UI", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; };
  ctx.save(); ctx.scale(k, k); ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.letterSpacing = "0px";
  // The wallpaper drifts in whole laps, so a loop has no join.
  const wall = ctx.createLinearGradient(540 + 500 * Math.sin(lap), 0, 540 - 500 * Math.sin(lap), H); S.wall.forEach((x, i) => wall.addColorStop(i / 2, x)); ctx.fillStyle = wall; ctx.fillRect(0, 0, 1080, H);
  if (S.line) { ctx.fillStyle = "#ffffff50"; for (let y = 0; y < H; y += 72) for (let x = (y / 72 % 2) * 72; x < 1080; x += 144) ctx.fillRect(x, y, 72, 72); }
  const first = c.said.find((m) => m.who === "them" && !m.gone) ?? c.said[0], face = (x: number, y: number, r: number, name: string) => { ctx.fillStyle = hueOf(name); ctx.beginPath(); if (S.line) ctx.rect(x - r, y - r, r * 2, r * 2); else ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; font(r * .95, 700); ctx.textAlign = "center"; ctx.fillText(([...name.replace(/^[^\p{L}\p{N}]+/u, "")][0] ?? "?").toUpperCase(), x, y + r * .06); ctx.textAlign = "left"; };
  const cut = (s: string, most: number) => { if (ctx.measureText(s).width <= most) return s; let q = [...s]; while (q.length && ctx.measureText(`${q.join("")}…`).width > most) q = q.slice(0, -1); return `${q.join("")}…`; };
  // ---------- the opening: a notification, which becomes the phone on the drop ----------
  const N = { x: 90, y: 1010, w: 900, h: 210, r: S.line ? 10 : 52 }, grow = plan.drop ? out((since + .1) / .34) : 1, end = t - plan.endingAt, leave = plan.outro && end > 0 ? both(end / .5) : 0;
  if (plan.drop && since < .06 && first) {
    const a = t - Math.min(plan.turn || plan.beat, plan.drop - plan.beat), e = spring(a / .7); if (a > 0) {
      ctx.save(); ctx.globalAlpha = clamp(a / .12) * (1 - clamp((since + .02) / .08)); ctx.translate(540, N.y + N.h / 2 + (1 - e) * -160 + Math.sin(a * 60) * 5 * Math.exp(-a * 7)); const s = .9 + .1 * e + beat * .012; ctx.scale(s, s); ctx.translate(-540, -N.h / 2);
      ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 50 * k; ctx.shadowOffsetY = 18 * k; ctx.fillStyle = "#fffffff2"; ctx.beginPath(); ctx.roundRect(N.x, 0, N.w, N.h, N.r); ctx.fill(); ctx.shadowColor = "transparent"; if (S.line) { ctx.strokeStyle = S.line; ctx.lineWidth = 6; ctx.stroke(); }
      const from = first.who === "them" && first.name ? first.name : c.title; face(N.x + 100, N.h / 2, 58, from); font(42, 700); ctx.fillStyle = "#14161b"; ctx.fillText(cut(from, 520), N.x + 190, 74); font(30, 500); ctx.fillStyle = "#7b7f8a"; ctx.textAlign = "right"; ctx.fillText("now", N.x + N.w - 44, 74); ctx.textAlign = "left"; font(40, 500); ctx.fillStyle = "#33363e"; ctx.fillText(cut(first.who === "them" && !first.gone ? first.text : "New message", 650), N.x + 190, 136); ctx.restore();
    }
  }
  if (since < -.1 || leave >= 1) { ctx.restore(); return; }
  // ---------- the phone ----------
  const P = { x: mixed(N.x, PHONE.x, grow), y: mixed(N.y, PHONE.y, grow), w: mixed(N.w, PHONE.w, grow), h: mixed(N.h, PHONE.h, grow), r: mixed(N.r, S.line ? 14 : PHONE.r, grow) }, landed = c.said.findLast((m) => t >= m.at && !m.gone), bump = landed ? Math.exp(-(t - landed.at) * 9) : 0;
  ctx.globalAlpha = (plan.drop ? clamp((since + .1) / .1) : 1) * (1 - leave); ctx.translate(540, 1000 + leave * 900); const s = 1 + bump * .012 - leave * .1; ctx.scale(s, s); ctx.rotate(leave * .06); ctx.translate(-540, -1000);
  ctx.shadowColor = "rgba(0,0,0,.38)"; ctx.shadowBlur = 90 * k; ctx.shadowOffsetY = 34 * k; ctx.fillStyle = S.line ?? "#0b0c10"; ctx.beginPath(); ctx.roundRect(P.x - 14, P.y - 14, P.w + 28, P.h + 28, P.r + 12); ctx.fill(); ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, P.r); ctx.clip(); ctx.fillStyle = S.screen; ctx.fillRect(P.x, P.y, P.w, P.h); ctx.globalAlpha *= both((grow - .45) / .5); ctx.translate(PHONE.x, PHONE.y);
  if (c.skin === "green") { ctx.fillStyle = "#0000000a"; for (let i = 0; i < 90; i++) { ctx.beginPath(); ctx.arc((i * 211) % 860, 200 + (i * 367) % 1060, 9 + (i % 3) * 8, 0, 7); ctx.fill(); } }

  // ---------- messages ----------
  const size = c.skin === "retro" ? 45 : 48, left = 34, right = PHONE.w - 34, most = 640;
  const layout = (m: Said) => {
    const id = `${c.skin}|${m.text}|${m.who}`; let L = laid.get(id); if (L) return L;
    const note = m.who === "note", bare = !note && EMOJI.test(m.text) && [...new Intl.Segmenter().segment(m.text.replace(/\s/g, ""))].length <= 3, px = note ? 30 : bare ? 130 : size, step = px * 1.28, max = note ? 700 : most - 68; font(px); const lines: string[] = []; let line = "";
    for (let word of m.text.trim().split(/\s+/)) { if (line && ctx.measureText(`${line} ${word}`).width <= max) { line += ` ${word}`; continue; } if (line) lines.push(line); while (ctx.measureText(word).width > max) { let q = [...word], n = q.length; while (n > 1 && ctx.measureText(q.slice(0, n).join("")).width > max) n--; lines.push(q.slice(0, n).join("")); word = q.slice(n).join(""); } line = word; } lines.push(line);
    const wide = Math.max(...lines.map((x) => ctx.measureText(x).width)); L = { lines, w: wide + (bare ? 0 : 68), h: lines.length * step + (note ? 26 : bare ? 8 : 38), size: px, step, bare }; if (laid.size > 400) laid.clear(); laid.set(id, L); return L;
  };
  // Every message has a slot. It opens when the typing starts and settles at the message's own height, and everything above moves up with it.
  let y = 0; const all = c.said, slots = all.flatMap((m, i) => {
    const prev = all.slice(0, i).findLast((x) => !x.gone), L = layout(m), dots = m.who === "them" && m.from < m.at - .05, begin = dots ? m.from : m.at; if (t < begin || (!i && since < 0)) return []; const near = prev?.who === m.who && prev?.name === m.name, name = c.group && m.who === "them" && !near && m.name ? 44 : 0, reacts = m.react ? out((t - m.at - plan.beat) / .2) * 34 : 0;
    const gap = (m.who === "note" ? 30 : near ? 9 : 26) + name, open = out((t - begin) / .2), on = out((t - m.at) / .2), high = m.gone ? (DOTS + gap) * open * (1 - on) : (dots ? mixed((DOTS + gap) * open, L.h + gap, on) : (L.h + gap) * on) + reacts; if (high <= 0) return [];
    const slot = { m, L, name, top: y + gap, gap, dots, high }; y += high; return [slot];
  });
  const lastly = landed && landed.who === "me" && !all.some((m) => t >= m.from && m.at > landed.at && (!m.gone || t < m.at + .2)) && c.seen ? both((t - landed.at - .7) / .2) : 0, space = TYPE - HEAD - 62, total = y + 30 + lastly * 42, shift = HEAD + 14 - Math.max(total - space, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(0, HEAD, PHONE.w, TYPE - HEAD - 52); ctx.clip(); const base = ctx.globalAlpha;
  for (const { m, L, name, top, dots } of slots) {
    const y = top + shift, a = t - m.at; if (y > TYPE || y + L.h + 60 < HEAD) continue; const me = m.who === "me";
    if (name) { font(28, 650); ctx.fillStyle = S.line ?? hueOf(m.name!); ctx.globalAlpha = base * clamp((t - (dots ? m.from : m.at)) / .15); ctx.fillText(cut(m.name!, 500), left + 14, y - 22); ctx.globalAlpha = base; }
    if (a < 0 || m.gone) {
      if (!dots) continue; const e = spring((t - m.from) / .5) * (m.gone && a > 0 ? 1 - out(a / .16) : 1); if (e <= 0) continue; ctx.save(); ctx.translate(left, y + DOTS); ctx.scale(e, e); ctx.translate(0, -DOTS); bubble(0, 0, 150, DOTS, false); for (let q = 0; q < 3; q++) { const hop = Math.max(Math.sin((t - m.from) * 9 - q * .9), 0); ctx.globalAlpha = base * (.4 + .5 * hop); ctx.fillStyle = S.themInk; ctx.beginPath(); if (S.line) ctx.rect(41 + q * 28, DOTS / 2 - 7 - hop * 10, 14, 14); else ctx.arc(47 + q * 28, DOTS / 2 - hop * 10, 9, 0, 7); ctx.fill(); } ctx.globalAlpha = base; ctx.restore(); continue;
    }
    if (m.who === "note") { ctx.globalAlpha = base * clamp(a / .2); font(L.size, 600); ctx.textAlign = "center"; ctx.fillStyle = S.soft; L.lines.forEach((s, q) => ctx.fillText(s, PHONE.w / 2, y + 13 + (q + .5) * L.step)); ctx.textAlign = "left"; ctx.globalAlpha = base; continue; }
    const e = spring(a / .5), newest = m === landed ? beat * .014 : 0, sc = (dots ? .82 + .18 * e : .5 + .5 * e) + newest, x = me ? right - L.w : left; ctx.save(); ctx.globalAlpha = base * clamp(a / .05);
    // Sent messages fly up out of the box they were typed in.
    ctx.translate(me ? right : left, y + L.h + (me ? (1 - out(a / .24)) * 120 : 0)); ctx.scale(sc, sc); ctx.translate(me ? -L.w : 0, -L.h); if (!L.bare) bubble(0, 0, L.w, L.h, me, y); font(L.size, 500); ctx.fillStyle = me ? S.meInk : S.themInk; L.lines.forEach((s, q) => ctx.fillText(s, L.bare ? 0 : 34, (L.bare ? 4 : 19) + (q + .52) * L.step)); ctx.restore();
    if (m.react && a > plan.beat) { const p = spring((a - plan.beat) / .45), rx = me ? x + 26 : x + L.w - 26, ry = y + L.h + 6; ctx.save(); ctx.translate(rx, ry); ctx.scale(p, p); ctx.fillStyle = S.screen; ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill(); ctx.fillStyle = S.line ? S.them : c.skin === "dusk" ? "#33333f" : "#f0f1f5"; ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); ctx.fill(); font(36); ctx.textAlign = "center"; ctx.fillStyle = "#000"; ctx.fillText(m.react, 0, 3); ctx.restore(); }
  }
  if (lastly > 0) { ctx.globalAlpha = base * lastly; font(27, 550); ctx.fillStyle = S.soft; ctx.textAlign = "right"; ctx.fillText("Seen", right - 10, y + shift + 26); ctx.textAlign = "left"; ctx.globalAlpha = base; }
  ctx.restore();

  function bubble(x: number, y: number, bw: number, bh: number, me: boolean, at = 0) {
    const r = Math.min(S.round, bh / 2), tip = S.line ? 8 : 12; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, me ? [r, r, tip, r] : [r, r, r, tip]);
    // The colour runs down the whole screen, so each bubble shows its own part of it.
    if (me && S.me[0] !== S.me[1]) { const f = ctx.createLinearGradient(0, HEAD - at, 0, TYPE - at); f.addColorStop(0, S.me[0]); f.addColorStop(1, S.me[1]); ctx.fillStyle = f; } else ctx.fillStyle = me ? S.me[0] : S.them; ctx.fill(); if (S.line) { ctx.strokeStyle = S.line; ctx.lineWidth = 5; ctx.stroke(); }
  }
  // ---------- the top of the screen ----------
  const writing = all.find((m) => m.who === "them" && t >= m.from && t < m.at); ctx.fillStyle = S.head; ctx.fillRect(0, 0, PHONE.w, HEAD); ctx.fillStyle = S.line ?? "#80808030"; ctx.fillRect(0, HEAD - (S.line ? 5 : 2), PHONE.w, S.line ? 5 : 2);
  ctx.fillStyle = S.text; font(29, 650); ctx.fillText("9:41", 58, 42); ctx.globalAlpha = base * .9; ctx.lineWidth = 3; ctx.strokeStyle = S.text; ctx.beginPath(); ctx.roundRect(PHONE.w - 108, 30, 46, 24, 7); ctx.stroke(); ctx.fillRect(PHONE.w - 103, 35, 28, 14); [8, 13, 18, 24].forEach((n, i) => ctx.fillRect(PHONE.w - 164 + i * 11, 54 - n, 7, n)); ctx.globalAlpha = base;
  ctx.lineWidth = 7; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(58, 104); ctx.lineTo(40, 124); ctx.lineTo(58, 144); ctx.stroke(); face(130, 124, 42, c.title); ctx.fillStyle = S.text; font(38, 700); const status = writing ? (c.group && writing.name ? `${writing.name} is typing` : "typing") + ".".repeat(1 + Math.floor(t * 3) % 3) : c.group ? "" : "online"; ctx.fillText(cut(c.title, 560), 194, status ? 107 : 124); if (status) { font(27, 500); ctx.globalAlpha = base * .72; ctx.fillText(cut(status, 560), 194, 146); ctx.globalAlpha = base; }
  // ---------- the box they type in, and the keyboard ----------
  const mine = c.typing ? all.find((m) => m.who === "me" && t >= m.from && t < m.at) : undefined, chars = mine ? [...mine.text] : [], done = mine ? Math.min(Math.ceil((t - mine.from) / Math.max((mine.at - mine.from) * (mine.gone ? .5 : .88), .05) * chars.length), chars.length) : 0;
  let typed = mine && !mine.gone ? chars.slice(0, done).join("") : ""; const boxW = PHONE.w - 156;
  ctx.fillStyle = c.skin === "dusk" ? S.screen : S.keys; ctx.fillRect(0, TYPE - 50, PHONE.w, PHONE.h - TYPE + 50); ctx.fillStyle = c.skin === "dusk" ? S.them : "#ffffff"; ctx.beginPath(); ctx.roundRect(26, TYPE - 36, boxW, 78, S.line ? 8 : 39); ctx.fill(); if (S.line) { ctx.strokeStyle = S.line; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.save(); ctx.beginPath(); ctx.rect(50, TYPE - 36, boxW - 50, 78); ctx.clip(); font(37, 500); const tw = ctx.measureText(typed).width, tx = 60 - Math.max(tw - (boxW - 90), 0); ctx.fillStyle = typed ? S.themInk : S.soft; ctx.fillText(typed || "Message", typed ? tx : 60, TYPE + 4); if (mine && Math.floor(t * 4) % 2 === 0) { ctx.fillStyle = S.me[1] === "#d6f7c5" ? "#0f5c50" : S.me[1]; ctx.fillRect(typed ? tx + tw + 5 : 52, TYPE - 18, 5, 42); } ctx.restore();
  const sent = landed?.who === "me" ? Math.exp(-(t - landed.at) * 10) : 0, sx = PHONE.w - 68; ctx.fillStyle = c.skin === "green" ? "#0f8a6b" : S.line ? S.head : S.me[1]; ctx.globalAlpha = base * (typed || sent > .1 ? 1 : .45); ctx.beginPath(); if (S.line) ctx.rect(sx - 36, TYPE - 33, 72, 72); else ctx.arc(sx, TYPE + 3, 38 * (1 - sent * .14), 0, 7); ctx.fill(); ctx.strokeStyle = S.line ?? "#fff"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sx, TYPE + 20); ctx.lineTo(sx, TYPE - 13); ctx.moveTo(sx - 14, TYPE + 1); ctx.lineTo(sx, TYPE - 14); ctx.lineTo(sx + 14, TYPE + 1); ctx.stroke(); ctx.globalAlpha = base;
  const hit = (chars[done - 1] ?? "").toLowerCase(), kw = 74, kh = 60; ["qwertyuiop", "asdfghjkl", "zxcvbnm"].forEach((row, r) => [...row].forEach((ch, i) => { const x = PHONE.w / 2 - row.length * (kw + 8) / 2 + i * (kw + 8) + 4, y = TYPE + 66 + r * (kh + 11), down = !!mine && !mine.gone && hit === ch; ctx.fillStyle = down ? S.me[0] : S.key; ctx.beginPath(); ctx.roundRect(x, y, kw, kh, S.line ? 4 : 10); ctx.fill(); if (S.line) { ctx.strokeStyle = S.line; ctx.lineWidth = 3; ctx.stroke(); } ctx.fillStyle = down ? S.meInk : c.skin === "dusk" ? "#ffffff" : S.themInk; font(33, 500); ctx.textAlign = "center"; ctx.fillText(ch, x + kw / 2, y + kh / 2 + 1); ctx.textAlign = "left"; }));
  ctx.restore();
}
