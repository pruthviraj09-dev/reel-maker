import { opening, placeTexts, tintOf, type Extra, type Plan, type Text } from "./director.ts";
import type { CutId, Words } from "./hooks.ts";
import type { Song } from "./song.ts";
import type { Lettering } from "./lettering.ts";
import type { Singing } from "./lyrics.ts";
import { ALIKE, likeness, lineUp, type Shape } from "./match.ts";
import { THEME } from "./themes.ts";
import type { Group } from "./table.ts";
import type { Film, PhotoType } from "./types.ts";

export type Change = "cut" | "whip" | "punch" | "melt" | "light" | "paper" | "print" | "strips" | "match";
export const CHANGES: [Change, string][] = [["cut", "Straight cut"], ["whip", "Whip across"], ["punch", "Punch through"], ["melt", "Melt"], ["light", "Light leak"], ["paper", "Torn paper"], ["print", "Thrown print"], ["strips", "Sliding strips"], ["match", "Match cut"]];
/** How the reel is put together, all of it optional. */
export type PhotoEdit = { change: Change | "auto"; seconds: number; drift: number; length: number;
  /** Show several photos at once when there are too many to give each its own moment. */
  together: boolean;
  /** How words on photos arrive. */
  how: Singing; order: number[] | null; each: Record<number, One> };
/** Settings for a single photo. x and y are the point that stays in view. */
export type One = { change?: Change; fit?: "fill" | "whole"; x?: number; y?: number; zoom?: number;
  /** For a clip: the second it starts from. */
  from?: number;
  /** Words on this photo. Without a place of their own they stay clear of the subject. */
  say?: string; sayX?: number; sayY?: number; look?: Lettering };
export const AS_SHOT: PhotoEdit = { change: "auto", seconds: 15, drift: .5, length: .5, together: true, how: "words", order: null, each: {} };
/** A reel can be any whole number of seconds between these. */
export const SHORTEST = 15, MINUTE = 60;
export const MOST_PHOTOS = 60;
/** From here on, a set opens on moving film instead of a single picture. */
export const MANY = 10;

export type Slide = {
  photo: number; start: number; end: number; change: Change; took: number; way: number;
  x: number; y: number; zoom: number; whole: boolean; move: number; drift: number;
  /** Its place in the user's order, or -1 for the ones that flicker behind the opening words. */
  place: number;
  /** Set when several photos are shown together. */
  group?: Group;
  /** For a video clip: the frame it starts on, how many it has, and how fast it runs. */
  clip?: { from: number; count: number; rate: number };
};

export const PHOTO_CUTS: { id: CutId; name: string; about: string }[] = [
  { id: "place", name: "Through the letters", about: "Photos show inside big words, then you fly in" },
  { id: "dare", name: "Big words", about: "One word on each beat, then it opens like an eye" },
  { id: "journey", name: "Swipe up", about: "A quiet title, swiped away" },
  { id: "wall", name: "Rolling film", about: "All your photos run past behind the title. Best for big sets" },
];
export const PHOTO_TYPES: [PhotoType, string][] = [["moments", "Memories"], ["trip", "A trip"], ["artist", "An artist"], ["fan", "Fan collection"], ["work", "My work"]];
const HOOKS: Record<PhotoType, Partial<Record<CutId, [string, string, string]>>> = {
  moments: { place: ["if i could stay anywhere", "right here", "take me back"], dare: ["wait for the last one", "ok look", "which one is your favourite"], journey: ["a few good days", "one after another", "that's all of them"], wall: ["everything i want to remember", "in one place", "save the good ones"] },
  trip: { place: ["what if you just", "went", "go before you're ready"], dare: ["you should have come", "look at this", "where should i go next"], journey: ["everywhere i went", "in one go", "save this for your trip"], wall: ["too many photos", "from one trip", "where should i go next"] },
  artist: { place: ["what if your favourite artist", "was right here", "come back tomorrow"], dare: ["you know this face", "now look again", "which era is yours"], journey: ["every era", "one after another", "which one's yours"], wall: ["every photo i saved", "for a reason", "which one's yours"] },
  fan: { place: ["my camera roll", "has a favourite", "same time tomorrow"], dare: ["my camera roll", "is just this now", "send this to your concert friend"], journey: ["a small collection", "for the fans", "tell me what i missed"], wall: ["my camera roll", "needs help", "send this to your concert friend"] },
  work: { place: ["what if your idea", "looked like this", "go have a look"], dare: ["i made this", "all of it", "which one would you pick"], journey: ["some things i made", "one after another", "more on my page"], wall: ["everything i made", "so far", "more on my page"] },
};
export function photoWords(about: PhotoType, cut: CutId, page: string): Words { const [first, second, ending] = HOOKS[about][cut] ?? HOOKS[about].place!; return { first, second, ending, link: page.trim() }; }

// Mostly plain cuts, the way a person would do it, with something special now and then.
const TASTE: Change[] = ["whip", "cut", "paper", "cut", "punch", "print", "cut", "melt", "cut", "strips"];
const TAKES: Record<Change, number> = { cut: 0, whip: .42, punch: .44, melt: .7, light: .75, paper: .62, print: .8, strips: .6, match: .13 };
/** The shortest a photo may stay up, in seconds. Anything quicker is a flicker. */
const QUICKEST = .3;

/** For photos too brief for anything slow. */
const BRISK: Change[] = ["whip", "cut", "punch", "cut", "cut", "strips", "cut"];
const PLAIN_SLIDE: Slide = { photo: -1, start: 0, end: 0, change: "cut", took: 0, way: 1, x: .5, y: .5, zoom: 1, whole: false, move: 0, drift: 0, place: -1 };
const HOLDS = { pile: 7, wall: 24, rolls: 30 }, MIXES: Group["kind"][][] = [["pile"], ["wall"], ["rolls"], ["pile", "rolls"], ["wall", "rolls"], ["pile", "rolls", "wall"], ["rolls", "wall", "rolls"], ["pile", "rolls", "wall", "rolls"], ["pile", "rolls", "pile", "wall", "rolls"]];

/** Shares a big set between photos on their own and groups. Null when every photo can have its own moment. */
function gather(n: number, room: number, beat: number) {
  if (n < MANY || n <= room * .6) return null;
  const beats = Math.max(4, Math.round(2.3 / beat / 2) * 2); let best: { alone: number; beats: number; groups: { kind: Group["kind"]; count: number }[] } | null = null, most = 0;
  for (const mix of MIXES) {
    const free = room - beats * mix.length, need = mix.length + 1; if (free < need + 1) continue;
    const holds = mix.reduce((x, k) => x + HOLDS[k], 0), least = mix.reduce((x, k) => x + (k === "pile" ? 4 : k === "wall" ? 8 : 9), 0), alone = Math.min(free - 1, Math.max(Math.round(free / 1.5), need, n - holds)), rest = Math.min(n - alone, holds); if (rest < least) continue;
    // Prefer a mix that shows everything, and a longer reel deserves more than one group.
    const score = Math.min(alone + rest, n) * 10 + Math.min(mix.length, Math.max(1, Math.round(room / 16))); if (score <= most) continue; most = score;
    const counts = mix.map((k) => (k === "pile" ? 4 : k === "wall" ? 8 : 9)); for (let left = rest - least, i = 0; left > 0; i++) { const j = i % mix.length; if (counts[j] < HOLDS[mix[j]]) { counts[j]++; left--; } }
    best = { alone, beats, groups: mix.map((kind, i) => ({ kind, count: counts[i] })) };
  }
  return best;
}

export function directPhotos(film: Film, about: PhotoType, song: Song, cut: CutId, words: Words, edit: PhotoEdit, hand: number, extra: Extra & { shapes?: (Shape | undefined)[] } = {}): Plan & { left: number; matched: number } {
  const themed = extra.theme && extra.theme !== "plain" ? THEME[extra.theme] : null, moods = themed?.changes; if (themed) cut = "wall";
  let beat = 60 / song.bpm; if (beat > .8) beat /= 2;
  const open = opening(cut, words, beat), { drop, one, two } = open, order = (edit.order ?? film.photos!.map((_, i) => i)).filter((i) => film.photos![i]);
  const texts: Text[] = [...open.texts], outro = !!(words.ending || words.link), least = Math.max(3, Math.ceil(1.8 / beat));
  // A loop has to last a whole number of beats, or the song stumbles where it starts again.
  const wanted = extra.loop ? Math.max(Math.round(edit.seconds / beat), 1) * beat : edit.seconds, beats = Math.max(Math.round((wanted - (outro ? 2.5 : 0) - drop) / beat), least), endingAt = outro ? drop + beats * beat : Math.max(wanted, drop + least * beat) - .5;
  const duration = Math.max(wanted, extra.loop ? (outro ? endingAt + Math.ceil(2 / beat) * beat : endingAt + .5) : Math.round((endingAt + (outro ? 2 : .5)) * 30) / 30), room = outro ? beats : Math.max(Math.floor((duration - drop) / beat), least);

  // Big sets: some photos get their own moment, the rest share a pile, strips of film or a wall.
  const shared = edit.together ? gather(order.length, room, beat) : null;
  // Half beats only when there are more photos than beats, and only if that isn't a flicker.
  const alone = shared ? shared.alone : order.length, space = shared ? room - shared.beats * shared.groups.length : room;
  const unit = alone > space && beat / 2 >= QUICKEST ? beat / 2 : beat, slots = Math.round(space * beat / unit), fit = Math.min(alone, slots), all = Math.min(order.length, fit + (shared?.groups.reduce((n, g) => n + g.count, 0) ?? 0));
  // Too few photos for the length: come back to them, closer in.
  const views = Math.max(fit, Math.min(Math.ceil(slots * unit / 3.2), fit * 3)), base = Math.floor(slots / views); let spare = slots - base * views;
  const long = Array.from({ length: views }, () => base), first = [0, ...Array.from({ length: views }, (_, i) => i).filter((i) => i && i % 2 === 0), ...Array.from({ length: views }, (_, i) => i).filter((i) => i % 2)];
  for (const i of first) if (spare > 0 && long[i] === base) { long[i]++; spare--; } for (let i = 0; spare > 0; i++, spare--) long[i % views]++;
  // An even pulse sounds like a machine. Let some photos stay a beat longer than their neighbours.
  if (base >= 3 && hand > .05) for (let i = 1; i + 1 < views; i += 3) { long[i]--; long[i + 1]++; }

  const shown = Array.from({ length: all }, (_, i) => (all === 1 ? 0 : Math.round(i * (order.length - 1) / (all - 1))));
  // Clips and photos with words need longer, so they borrow beats from the longest photos.
  const moving = (place: number) => !!film.photos![order[place]]?.clip || !!edit.each[order[place]]?.say?.trim(), needs = (place: number) => { const words = edit.each[order[place]]?.say?.trim().split(/\s+/).length ?? 0; return Math.max(film.photos![order[place]]?.clip ? 1.7 : 0, words ? Math.min(.8 + words * .24, 3.6) : 0); };
  // A photo somebody wrote on is never the one left out.
  const worded = (place: number) => !!edit.each[order[place]]?.say?.trim(); order.forEach((_, place) => { if (!worded(place) || shown.includes(place)) return; let near = -1; shown.forEach((q, j) => { if (!worded(q) && (near < 0 || Math.abs(q - place) < Math.abs(shown[near] - place))) near = j; }); if (near >= 0) shown[near] = place; });
  if (shared && shown.some(moving)) {
    // Inside a pile a clip would only be a still and words would be lost, so those trade places with the nearest photo that stands alone. Words come first.
    const own: boolean[] = [], N = shared.groups.length; let v = 0; for (let g = 0; g <= N; g++) { for (const until = N ? Math.round(views * (g + 1) / (N + 1)) : views; v < until; v++) own.push(true); if (g < N) own.push(...Array.from({ length: shared.groups[g].count }, () => false)); }
    for (const wants of [worded, moving]) shown.forEach((p, i) => { if (own[i] || !wants(p)) return; let best = -1; shown.forEach((q, j) => { if (own[j] && !wants(q) && (best < 0 || Math.abs(j - i) < Math.abs(best - i))) best = j; }); if (best >= 0) [shown[i], shown[best]] = [shown[best], shown[i]]; });
    let at = 0, view = 0; const lone: number[] = []; own.forEach((o) => { if (o) lone[view++] = shown[at]; at++; }); borrow((i) => lone[i]);
  } else borrow((i) => shown[i % fit]);
  function borrow(at: (view: number) => number) {
    // One beat at a time to whoever is shortest of what they need. Words may take from clips, but clips only take from plain photos.
    for (const wants of [worded, moving]) for (let guard = 0; guard < slots; guard++) {
      let poor = -1, rich = -1, lack = .05; for (let i = 0; i < views; i++) { const p = at(i), short = Math.ceil(needs(p) / unit - .1) - long[i]; if (wants(p) && short / long[i] > lack) { lack = short / long[i]; poor = i; } if (!wants(p) && !worded(p) && long[i] > 1 && (rich < 0 || long[i] > long[rich])) rich = i; }
      if (poor < 0 || rich < 0) break; long[rich]--; long[poor]++;
    }
  }

  const slides: Slide[] = [], put = (place: number, start: number, end: number, i: number, change: Change, tag = place) => {
    const n = order[place], p = film.photos![n], o = edit.each[n] ?? {}, close = tag >= 0 && i >= fit ? 1.35 + .25 * (Math.floor(i / fit) - 1) : 1;
    slides.push({ photo: n, start, end, change, took: 0, way: [1, -1, 2, -2][(i * 7 + 1) % 4], x: o.x ?? p.x, y: o.y ?? p.y, zoom: (o.zoom ?? 1) * close, whole: o.fit === "whole", move: i % 4, drift: edit.drift, place: tag, ...(p.clip ? { clip: { from: Math.min(Math.round((o.from ?? 0) * 30), p.clip - 6), count: p.clip, rate: 1 } } : {}) });
  };
  if (!order.length) throw new Error("Add a photo first.");
  // Behind the letters, a few photos go by on the beat before the first one settles.
  const crowd = !themed && edit.together && order.length >= MANY, from = drop ? (cut === "wall" ? 0 : cut === "place" ? (two ? one : drop - .4) : drop - .6) : 0;
  let settle = from; if (drop && crowd && (cut === "wall" || (cut === "place" && two))) {
    // Film runs past behind the words, then the first photo takes over.
    settle = cut === "wall" ? drop : drop - beat * 1.5; const some = shown.filter((_, i) => i % Math.ceil(all / 21) === 0);
    slides.push({ ...PLAIN_SLIDE, start: from, end: settle, group: { kind: "rolls", photos: some.map((i) => order[i]), places: [], beat }, place: -1 });
  } else if (cut === "wall" && drop) { settle = drop; put(shown[0], 0, drop, 0, "cut", -1); }
  else if (cut === "place" && two && fit > 2) for (let i = 1; settle < drop - beat * 1.6 - .1; i++) { put(shown[i % (fit - 1) + 1], settle, settle + beat, i, "cut", -1); settle += beat; }
  // Lone photos and groups take turns, beginning and ending on a photo of its own.
  let t = drop, next = 0, done = 0, count = 0; const groups = shared?.groups ?? [];
  const change = (kind: Slide["change"], own?: Change) => own ?? (edit.change === "auto" ? (moods ? moods[count % moods.length] : kind) : edit.change);
  for (let g = 0; g <= groups.length; g++) {
    for (const until = groups.length ? Math.round(views * (g + 1) / (groups.length + 1)) : views; next < until; next++) {
      const place = shared ? shown[done++] : shown[next % fit], length = long[next] * unit, after = count && slides.at(-1)!.group;
      const kind = after ? "whip" : length < .75 ? BRISK[(next - 1 + BRISK.length) % BRISK.length] : TASTE[(next - 1 + TASTE.length) % TASTE.length];
      put(place, count ? t : settle, t + length, next, count ? change(kind, edit.each[order[place]]?.change) : cut === "wall" && drop && !themed ? change("punch") : "cut"); count++; t += length;
    }
    const G = groups[g]; if (!G) continue;
    const places = shown.slice(done, done + G.count); done += G.count; const length = shared!.beats * beat;
    slides.push({ ...PLAIN_SLIDE, start: t, end: t + length, change: change(({ pile: "cut", rolls: "punch", wall: "paper" } as const)[G.kind]), way: g % 2 ? 1 : -2, drift: G.kind === "wall" ? 0 : edit.drift * .6, move: g % 4, place: places[0], group: { kind: G.kind, photos: places.map((i) => order[i]), places, beat: G.kind === "pile" ? (G.count > shared!.beats - 1 ? beat / 2 : beat) : beat } }); t += length;
  }
  if (cut === "wall" && outro && crowd) { slides.at(-1)!.end = endingAt; const some = shown.filter((_, i) => i % Math.ceil(all / 21) === 0).reverse(); slides.push({ ...PLAIN_SLIDE, start: endingAt, end: duration, change: change("punch"), group: { kind: "rolls", photos: some.map((i) => order[i]), places: [], beat }, place: -1 }); }
  slides.at(-1)!.end = duration;
  // The first photo's time only counts from the moment the words are gone.
  const lasts = (s: Slide) => s.end - (s.end > drop ? Math.max(s.start, drop) : s.start);
  // Photos that look alike are lined up, so one shape turns into the next.
  let matched = 0; const S = extra.shapes; if (S) slides.forEach((s, i) => {
    const p = slides[i - 1]; if (!p || s.place < 0 || p.place < 0 || s.group || p.group || s.photo === p.photo) return; const a = S[p.photo], b = S[s.photo], pa = film.photos![p.photo], pb = film.photos![s.photo]; if (!a || !b) return;
    const own = edit.each[s.photo]?.change, asked = s.change === "match"; if (!asked && (own || edit.change !== "auto" || likeness(a, b, pa, pb) < ALIKE)) return;
    s.change = "match"; if (!p.whole && edit.each[s.photo]?.fit !== "whole") { lineUp(p, a, pa, s, b, pb); matched++; }
  });
  slides.forEach((s, i) => { if (i) s.took = Math.min(TAKES[s.change] * (.55 + .9 * edit.length), .8 * Math.min(lasts(s), lasts(slides[i - 1]))); });

  slides.forEach((s, i) => { if (!s.clip) return; const need = (s.end - s.start + s.took / 2 + (slides[i + 1]?.took ?? 0) / 2) * 30; s.clip.rate = Math.min(1, Math.max((s.clip.count - s.clip.from) / need, .5)); });

  const end = duration, [yEnd, yLink] = { place: [.24, .72], twist: [0, 0], dare: [.46, .6], journey: [.64, .75], wall: [.46, .6] }[extra.loop ? "wall" : cut];
  // Through the letters, the last line itself is what the photos show through.
  if (words.ending && (cut !== "place" || extra.loop)) texts.push({ role: "ending", text: words.ending, start: endingAt + beat * .5, end: end - .15, style: "rise", y: yEnd });
  if (words.link) texts.push({ role: "link", text: words.link, start: endingAt + beat, end: end - .15, style: "rise", y: yLink });
  // Words on photos, each for as long as its photo is up.
  const said = new Set<number>(); slides.forEach((s, i) => {
    const o = edit.each[s.photo], say = o?.say?.trim(); if (!say || s.place < 0 || s.group || said.has(s.photo)) return; said.add(s.photo);
    let start = Math.max(s.start, drop) + (i ? s.took * .25 : .15), stop = Math.min(s.end - (slides[i + 1]?.took ?? 0) * .4, endingAt); if (stop - start < .5) { start = Math.max(s.start, drop); stop = Math.min(s.end, endingAt); } if (stop - start < .2) return;
    texts.push({ role: "caption", text: say, start, end: stop, style: "rise", x: o!.sayX ?? .5, y: o!.sayY ?? clearSpot(film, s, extra.shapes?.[s.photo]), how: edit.how, gap: Math.min(beat / 2, (stop - start) * .5 / say.split(/\s+/).length), look: o!.look });
  });
  if (themed) placeTexts(texts, extra.theme!, drop);
  return { cut, theme: extra.theme, loop: extra.loop, heading: "", tint: tintOf(film.id), matched, type: about === "fan" ? "fan" : "song", duration, name: words.ending || words.link, link: words.link, hand, turn: one, outro, beat, drop, songStart: song.drop - drop, shots: [], stops: [], texts, endingAt, blackout: outro && !extra.loop ? .1 : 0, whole: film.frames, tag: "", slides, from, left: order.length - all };
}

/** The photos on screen at a moment: the one showing, the one it is changing from, and how far along. */
export function slidesAt(plan: Plan, t: number) {
  const S = plan.slides!; let i = 0; while (i < S.length - 1 && t >= S[i + 1].start - S[i + 1].took / 2) i++;
  const now = S[i], x = now.took ? Math.min(Math.max((t - now.start) / now.took + .5, 0), 1) : 1;
  return { now, before: i && x < 1 ? S[i - 1] : null, x };
}
/** How far through its time on screen a photo is, counting the changes on both sides. */
export function along(plan: Plan, s: Slide, t: number) { const next = plan.slides![plan.slides!.indexOf(s) + 1], a = s.start - s.took / 2, b = s.end + (next?.took ?? (plan.loop ? LOOP * 2 : 0)) / 2; return Math.min(Math.max((t - a) / (b - a), 0), 1); }
/** A height on screen that keeps words off the subject, and clear of what Instagram covers. */
export function clearSpot(film: Film, s: Slide, shape?: Shape) {
  if (s.whole) return .775; const p = film.photos![s.photo], tall = Math.min(1, p.w / p.h / (9 / 16)) / s.zoom, middle = Math.min(Math.max(s.y, tall / 2), 1 - tall / 2), at = ((shape && shape.clear > .4 ? shape.y : p.y) - middle) / tall + .5; return at < .47 ? .7 : .235;
}

/** How long the last scene lingers under the start of a loop. */
export const LOOP = .75;
/** The pictures a moment needs. After the full-size photos come small copies, then the frames of any clips. */
export function picturesFor(plan: Plan, s: Slide, t: number) {
  if (s.group) return s.group.photos.map((n) => n + plan.whole); if (!s.clip) return [s.photo];
  return [clipAt(plan.whole, s.photo, Math.min(s.clip.from + Math.max(Math.floor((t - s.start + s.took / 2) * 30 * s.clip.rate), 0), s.clip.count - 1))];
}
export const clipAt = (whole: number, photo: number, frame: number) => whole * 2 + photo * 1000 + frame;
