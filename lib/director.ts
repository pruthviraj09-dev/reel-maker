import { shortName, type CutId, type Words } from "./hooks.ts";
import type { Lettering } from "./lettering.ts";
import type { Singing } from "./lyrics.ts";
import type { Acts } from "./cast.ts";
import type { Host } from "./host.ts";
import type { Slide } from "./photos.ts";
import type { Chat } from "./chat.ts";
import type { Verse } from "./verse.ts";
import { THEME, type ThemeId } from "./themes.ts";
import type { Song } from "./song.ts";
import type { Tune } from "./tune.ts";
import { FPS, SAMPLE, type Film, type SiteType } from "./types.ts";

/** The scroll passes through each key at time t, on filmed frame f, moving at v frames a second. */
export type Key = { t: number; f: number; v: number };
export type Shot = { start: number; end: number; enter: "drop" | "cut"; drift: number; keys: Key[] };
/** A scene the scroll slows down for. */
export type Stop = { start: number; end: number; from: number; to: number };
export type Text = { hidden?: boolean; cue?: number; wordStarts?: number[]; role: "first" | "second" | "ending" | "link" | "lyric" | "caption"; text: string; start: number; end: number; style: "type" | "rise" | "slam" | "window";
  /** Height on screen, from 0 at the top to 1. */
  y: number;
  /** For sung lines: which line of the lyrics it is, how it arrives, and the time between words. */
  nth?: number;
  how?: Singing; gap?: number;
  /** Drawn as part of the scene, behind the character, instead of on top of the picture. */
  world?: boolean;
  /** For words on one photo: how far across, and lettering of their own. */
  x?: number; look?: Lettering };
export type Plan = {
  cut: CutId; type: SiteType; duration: number; name: string; link: string; hand: number;
  /** The last frame of the whole film, and which part this is, when the site is told over several reels. */
  whole: number; tag: string;
  /** When the first line gives way to the second. */
  turn: number;
  /** False when the reel should end on the last scene with no words. */
  outro: boolean; beat: number; drop: number;
  /** Where in the song the reel begins. Below zero means the song comes in late. */
  songStart: number;
  shots: Shot[]; stops: Stop[]; texts: Text[]; endingAt: number; blackout: number;
  /** For photo reels: the photos in turn, and when the first one is allowed to show. */
  slides?: Slide[]; from?: number;
  /** For character reels: who does what, where. */
  acts?: Acts;
  /** For reels made only of words: moving lyrics, or a chat. */
  board?: Verse | Chat;
  /** For website reels with a character walking through them. */
  host?: Host;
  /** A theme brings its own opening and ending. `heading` and `tint` are for its cover and captions. */
  theme?: ThemeId; heading?: string; tint?: number;
  /** The last scene carries on underneath the start, so the reel has no visible seam. */
  loop?: boolean;
};

// Seconds of scrolling for a short site, beats from one scene to the next, and how many of those are spent gliding.
const RIDE = { song: [19, 4, 2], artist: [18, 4, 2], album: [22, 4, 2], solo: [20, 8, 4], fan: [26, 8, 4] } as const;
/** No reel runs longer than this, with its opening and ending. */
export const LONGEST = 59;
/** Seconds of filmed scrolling that go by in one second of the reel at a normal pace. */
export const PACE = { ride: 1.37, journey: 1 };
/** The fastest the scroll may go between scenes, as a multiple of the speed it was filmed at: about one screen a second. */
const FASTEST = 2.3;
// Nobody scrolls like a metronome, so some scenes get a beat more or less.
const UNEVEN = [0, -1, 1, 0, 0, -1, 1];

/** How good each filmed moment looks, and where the site itself jumps to another scene. */
function judge(film: Film) {
  const L = film.looks, sorted = L.map((x) => x.change).sort((a, b) => a - b), mid = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return L.map((x) => ({ good: x.colour * .8 + x.detail * 2.5 - (x.detail < .07 ? .6 : 0) - (x.light < .05 ? 1 : 0) - (x.light > .95 ? 1 : 0), jump: x.change > Math.max(mid * 5, .09) }));
}

export type Extra = { theme?: ThemeId; loop?: boolean };
export const tintOf = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % 6;
/** Moves the words to where the theme has room for them, and lets its card land first. */
export function placeTexts(texts: Text[], theme: ThemeId, drop: number) {
  const T = THEME[theme as Exclude<ThemeId, "plain">]; for (const x of texts) { if (x.role === "first") x.start = Math.min(x.start + .22, x.end - .4); if (x.role === "first" || x.role === "second") { x.y = T.y[0]; if (Math.abs(x.end - drop) < .01) x.end = drop - (theme === "camcorder" ? .14 : .42); } else if (x.role === "ending") x.y = T.y[1]; else if (x.role === "link") x.y = T.y[2]; }
}

/** The opening words and how long they take. It always ends exactly on the drop. */
export function opening(cut: CutId, words: Words, beat: number) {
  const snap = (s: number) => Math.max(1, Math.round(s / beat)) * beat;
  const letters = words.first.length, read = cut === "dare" ? .34 * words.first.split(" ").length + .5 : cut === "twist" ? 2 : Math.max(1.5, letters * .052 + .55);
  const one = words.first ? snap(read) : 0, two = words.second ? snap(cut === "dare" ? 1.2 : cut === "twist" ? 2.3 : 1.7) : 0, opens = one + two > 0, drop = opens ? Math.max(one + two, beat * 2) : 0;
  const texts: Text[] = [];
  if (words.first) texts.push({ role: "first", text: words.first, start: cut === "journey" ? 0 : .12, end: one, style: cut === "place" ? "type" : cut === "dare" ? "slam" : "rise", y: cut === "twist" ? .5 : .46 });
  if (words.second) texts.push({ role: "second", text: words.second, start: one, end: cut === "journey" ? drop + .2 : cut === "dare" ? drop - .02 : drop, style: cut === "place" ? "window" : cut === "dare" ? "slam" : "rise", y: cut === "twist" ? .17 : .46 });
  return { one, two, opens, drop, texts };
}

export function direct(film: Film, song: Song, cut: CutId, words: Words, moved: Record<number, number>, tune: Pick<Tune, "speed" | "linger" | "hand">, extra: Extra = {}): Plan {
  // A theme replaces the cut's own opening and ending, but the scroll keeps the cut's pace.
  const themed = !!extra.theme && extra.theme !== "plain", look: CutId = themed ? "wall" : cut;
  const last = film.frames - 1; let beat = 60 / song.bpm; if (beat > .8) beat /= 2;
  const marks = judge(film), snap = (s: number) => Math.max(1, Math.round(s / beat)) * beat;

  const { one, two, opens, drop, texts } = opening(look, words, beat), shots: Shot[] = [];
  const best = (from: number, to: number, need: number) => {
    let at = from, top = -99;
    for (let f = from; f <= Math.max(from, to - need); f += SAMPLE) {
      let s = 0, n = 0, jump = 0; for (let k = Math.ceil(f / SAMPLE); k * SAMPLE < f + need; k++) { const m = marks[k]; if (!m) break; s += m.good; n++; if (m.jump && k * SAMPLE > f + 3) jump = 1; }
      const v = s / Math.max(n, 1) - jump * .8; if (v > top) { top = v; at = f; }
    }
    return at;
  };
  // The site is already moving behind the opening, and the scroll carries straight on from there.
  const early = look === "twist" ? 0 : look === "place" ? (two ? one : drop - .4) : drop - .6, lead = opens ? Math.min((drop - early) * FPS * .9, last * .06) : 0;
  if (opens) shots.push({ start: early, end: drop, enter: "cut", drift: 0, keys: [{ t: early, f: 0, v: lead / (drop - early) }, { t: drop, f: lead, v: lead / (drop - early) }] });

  // ---------- the site: one unbroken scroll from the top to the very end ----------
  const outro = !!(words.ending || words.link), close = Math.max(4, Math.ceil((outro ? 3 : 1.8) / beat)) * beat, stops: Stop[] = []; let endingAt: number, keys: Key[];
  if (cut === "journey") {
    endingAt = drop + Math.min(snap(last / FPS / PACE.journey / tune.speed), Math.floor((LONGEST - drop - close) / beat) * beat); const far = last - Math.min(close * FPS * .5, last * .1), v = (far - lead) / (endingAt - drop);
    keys = [{ t: drop, f: lead, v }, { t: endingAt, f: far, v }, { t: endingAt + close, f: last, v: 0 }];
  } else {
    const [most, step, rest] = cut === "dare" ? [16, 4, 2] as const : RIDE[film.type], seconds = last / FPS, secs = Math.max(Math.min(most, seconds * 1.05), seconds / PACE.ride), leg = step * beat, n = Math.max(3, Math.min(Math.round(secs / tune.speed / leg), Math.floor((LONGEST - drop - close) / leg)));
    endingAt = drop + n * leg;
    // Slow down enough to see each scene, but not so much that the rest has to race.
    const slow = 1.12 - tune.linger * .84, share = (last - lead) / (n + close * slow * .4 / leg), v = share * slow / leg, ideal: number[] = [];
    for (let i = 0; i < n; i++) {
      const hold = Math.min(Math.max(rest + (tune.hand > .05 ? UNEVEN[i % UNEVEN.length] : 0), 1), step / 2) * beat, glide = v * hold;
      const a = lead + share * i; ideal.push(i ? best(Math.round(a - share * .3), Math.round(a + share * .5), Math.ceil(glide)) : lead);
      stops.push({ start: drop + i * leg, end: drop + i * leg + hold, from: a, to: a + glide });
    }
    // Pull each scene towards its best-looking moment, but only as far as the scroll can get there without rushing.
    const finish = last - close * v * .4, room = (i: number, from: number, to: number) => { const next = i + 1 < n ? stops[i + 1].start : endingAt, h = next - stops[i].end, d = to - from; return d > 0 && 1.5 * d / h - .5 * v <= Math.max(FASTEST * tune.speed * FPS, 1.5 * (share - v * (stops[i].end - stops[i].start)) / h - .5 * v + .01); };
    for (let i = 1; i < n; i++) for (let pull = 1; pull > .05; pull -= .1) {
      const s = stops[i], from = s.from + (ideal[i] - s.from) * pull, to = from + s.to - s.from;
      if (room(i - 1, stops[i - 1].to, from) && room(i, to, i + 1 < n ? stops[i + 1].from : finish)) { s.from = from; s.to = to; break; }
    }
    // Moved scenes keep their order, so the scroll never runs backwards.
    stops.forEach((s, i) => { if (moved[i] === undefined) return; const glide = s.to - s.from; if (!i) return; const lo = stops[i - 1].to + 2, hi = (stops[i + 1]?.from ?? last - close * FPS * .3) - glide - 2; s.from = Math.min(Math.max(moved[i], lo), Math.max(hi, lo)); s.to = s.from + glide; });
    keys = stops.flatMap((s) => [{ t: s.start, f: s.from, v }, { t: s.end, f: s.to, v }]);
    keys.push({ t: endingAt, f: Math.max(finish, stops.at(-1)!.to + 1), v: v * .8 }, { t: endingAt + close, f: last, v: 0 });
  }
  const t = endingAt; shots.push({ start: drop, end: t + close, enter: "drop", drift: 0, keys });

  // ---------- ending ----------
  const end = t + close, name = shortName(film.title, words.link), same = look === "place" && !extra.loop && words.link.toLowerCase() === name.toLowerCase();
  const [yEnd, yLink] = { place: [.24, .7], twist: [.17, 0], dare: [.46, .6], journey: [.64, .75], wall: [.46, .6] }[extra.loop ? "wall" : look];
  if (words.ending) texts.push({ role: "ending", text: words.ending, start: t + beat, end: end - .2, style: "rise", y: yEnd });
  if (words.link && yLink && !same) texts.push({ role: "link", text: words.link, start: t + beat * 2, end: end - .2, style: "rise", y: yLink });
  if (themed) placeTexts(texts, extra.theme!, drop);
  return { cut: look, theme: extra.theme, loop: extra.loop, heading: name, tint: tintOf(film.title), type: film.type, duration: Math.round(end * FPS) / FPS, name, link: words.link, hand: tune.hand, turn: one, outro, beat, drop, songStart: song.drop - drop, shots, stops, texts, endingAt, blackout: outro && !extra.loop ? .12 : 0, whole: last, tag: "" };
}

/** Which filmed frame is on screen at a moment of the reel, and how many film frames go by per reel frame. Null means black. */
export function frameAt(plan: Plan, t: number): { frame: number; speed: number } | null {
  if (plan.acts || plan.board) return t < plan.duration - plan.blackout ? { frame: 0, speed: 1 } : null;
  if (plan.slides) { if (t < plan.from! - 1e-4 || t >= plan.duration - plan.blackout) return null; let i = 0; while (i < plan.slides.length - 1 && t >= plan.slides[i + 1].start) i++; const s = plan.slides[i]; return { frame: s.group ? s.group.photos[0] : s.photo, speed: 1 }; }
  const index = plan.shots.findIndex((s) => t >= s.start - 1e-4 && t < s.end - 1e-4); if (index < 0 || t >= plan.duration - plan.blackout) return null;
  const shot = plan.shots[index], K = shot.keys, calm = (x: number) => Math.min(Math.max(x / .7, 0), 1);
  // Small pushes and hesitations, the way a thumb moves. Never enough to go backwards.
  const push = (t: number) => plan.hand * calm(t - plan.drop) * calm(plan.endingAt - t) * (.075 * Math.sin(t * 2.3 + 1) + .04 * Math.sin(t * 5.1) + .012 * Math.sin(t * 11.7)); let haste = 1;
  if (shot.enter === "drop") { haste = 1 + (push(t + .01) - push(t - .01)) / .02; t += push(t); }
  let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++;
  // A smooth curve through the keys that never turns back.
  const a = K[i], b = K[i + 1], h = b.t - a.t, x = Math.min(Math.max((t - a.t) / h, 0), 1), d = b.f - a.f, most = 3 * d / h, m = Math.min(a.v, most) * h, n = Math.min(b.v, most) * h;
  const frame = a.f + m * x + (3 * d - 2 * m - n) * x * x + (m + n - 2 * d) * x ** 3, rate = (m + 2 * (3 * d - 2 * m - n) * x + 3 * (m + n - 2 * d) * x * x) / h;
  return { frame, speed: rate * haste / FPS };
}
