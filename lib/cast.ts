import { settle, within } from "./cuts.ts";
import { opening, type Extra, type Plan } from "./director.ts";
import { DOES, doingOf, HOME, MOODS, PLACES, read, WEATHERS, type Doing, type Mood, type PlaceId, type Tag, type Weather } from "./feeling.ts";
import type { Words } from "./hooks.ts";
import { linesOf, UNSUNG, withLyrics, type Lyrics } from "./lyrics.ts";
import { JOURNEY, landOf } from "./lands.ts";
import { ENERGY_RATE, type Song } from "./song.ts";
import { able, choose, outfits, plot, TRICKS, type Stunt, type Trick } from "./tricks.ts";
import { DEFAULT_CAST_LENGTH, type Film, type Pose } from "./types.ts";

export type OpenId = "wakes" | "player" | "lights" | "phone";
export const OPENS: { id: OpenId; name: string; about: string }[] = [
  { id: "wakes", name: "The profile picture wakes up", about: "It sits still in its circle, hears the song, and jumps out" },
  { id: "player", name: "Now playing", about: "They are the cover of the song. Press play and fall in" },
  { id: "lights", name: "Lights on", about: "A dark shape, a title, then everything lights up on the drop" },
  { id: "phone", name: "Out of the phone", about: "The phone starts shaking, and they climb out of it" },
];
const HOOKS: Record<OpenId, [string, string, string]> = {
  wakes: ["my pfp heard this song", "watch", "ok back to being a pfp"],
  player: ["press play", "and don't blink", "again"],
  lights: ["this one's", "for the chorus", "which song next"],
  phone: ["why is my phone shaking", "wait. no way", "ok get back in there"],
};
export const castWords = (o: OpenId, page: string): Words => ({ first: HOOKS[o][0], second: HOOKS[o][1], ending: HOOKS[o][2], link: page.trim() });

/** Choices for one line. Anything left out is chosen from what the line says. */
export type Cue = { pose?: number; place?: PlaceId; weather?: Weather; near?: boolean; into?: Into; trick?: Trick | "none";
  /** For a change of clothes: the picture they begin in. */
  before?: number };
export type CastEdit = { open: OpenId; seconds: number;
  /** Words drawn into the scene, or on top of the picture. */
  words: "world" | "front"; lips: boolean; energy: number;
  /** The picture used in the circle, and what somebody said a picture shows. */
  face: number | null; does: Record<number, Doing>;
  /** The line the reel begins with. Null starts at the chorus. */
  first: number | null; each: Record<string, Cue>;
  /** How scenes change. Auto picks one to suit each line. */
  change: "auto" | Into;
  /** Which kinds of tricks may turn up by themselves. */
  wordplay: boolean; frame: boolean; outfit: boolean;
  /** One ride from place to place with no cuts. Auto rides when the song is about the road. */
  ride: "auto" | "on" | "off"; rider: number | null };
export const AS_CAST: CastEdit = { open: "wakes", seconds: DEFAULT_CAST_LENGTH, words: "world", lips: true, energy: .6, face: null, does: {}, first: null, each: {}, change: "auto", wordplay: true, frame: true, outfit: true, ride: "auto", rider: null };

export type Into = "none" | "cut" | "fade" | "swipe" | "zoom" | "circle" | "heart" | "dots" | "stripes" | "paint" | "glitch" | "flash" | "pull";
export const SCENE_CHANGES: [Into, string][] = [["fade", "Soft fade"], ["swipe", "Swipe"], ["zoom", "Zoom"], ["circle", "Circle"], ["heart", "Heart"], ["dots", "Comic dots"], ["stripes", "Stripes"], ["paint", "Paint drip"], ["pull", "Curtain pull"], ["glitch", "Glitch"], ["flash", "Flash"], ["cut", "Straight cut"]];
/** What suits a mood, before going round the rest. */
const SUITS: Partial<Record<Mood, Into>> = { love: "heart", sad: "fade", dreamy: "fade", hype: "glitch" };
export type Move = "in" | "out" | "left" | "right" | "up";
export type Act = { key: string; start: number; end: number; line: string; pose: number; does: Doing; frame: Pose["frame"];
  /** A calm version of the same picture, shown until the word that changes their face. */
  calm?: number; turn: number; place: PlaceId; weather: Weather; mood: Mood; night: boolean; move: Move; into: Into; way: 1 | -1;
  /** Closer than usual. */
  near: boolean; loud: number; stunt?: Stunt };
export type Acts = { list: Act[]; open: OpenId; face: number; title: string; lips: boolean; energy: number; seed: number;
  /** Everything happens on one road. */
  ride?: boolean };

export const doingIn = (cast: Pose[], e: CastEdit, n: number): Doing => e.does[n] ?? doingOf(cast[n]?.name ?? "");
/** Pictures on wheels are framed as a ride, whatever the cut-out looked like. */
export const frameIn = (cast: Pose[], e: CastEdit, n: number): Pose["frame"] => { const p = cast[n]; return p.frame === "whole" && doingIn(cast, e, n) === "ride" ? "ride" : p.frame; };
/** The pictures that can carry the long ride: anything on wheels, or a skateboard. */
export const ridersIn = (cast: Pose[], e: CastEdit) => { const all = cast.map((_, n) => n), bikes = all.filter((n) => frameIn(cast, e, n) === "ride"); return bikes.length ? bikes : all.filter((n) => doingIn(cast, e, n) === "skate" && cast[n].frame === "whole"); };
export const outfitsIn = (cast: Pose[], e: CastEdit) => outfits(cast, (n) => doingIn(cast, e, n), (n) => frameIn(cast, e, n));
/** What this scene could do if somebody asked for it. */
export const tricksFor = (cast: Pose[], e: CastEdit, a: Act) => { const words = a.line ? a.line.split(/\s+/).length : 0, dressed = cast.some((_, n) => n !== a.pose && frameIn(cast, e, n) === a.frame); return TRICKS.filter(([k]) => able(k, a, words, dressed)); };
export function faceIn(cast: Pose[], e: CastEdit) {
  if (e.face !== null && cast[e.face]) return e.face; const score = (p: Pose, n: number) => (/pfp|profile|avatar|\bdp\b/i.test(p.name) ? 4 : 0) + (p.frame === "close" ? 3 : p.frame === "ride" ? -2 : 0) + (doingIn(cast, e, n) === "stand" ? 2 : 0) + (/logo|main|default/i.test(p.name) ? .5 : 0) + (p.h > 700 ? .4 : 0);
  return cast.reduce((b, p, n) => (score(p, n) > score(cast[b], b) ? n : b), 0);
}

/** Where the chorus begins: the first line of the longest run that comes back later. */
export function chorus(lines: string[]) {
  const same = lines.map((l) => l.toLowerCase().replace(/[^\p{L}\p{M}\d ]/gu, "").trim()); let best = 0, top = 1;
  for (let i = 0; i < same.length; i++) for (let j = i + 1; j < same.length; j++) { if (!same[i] || same[i] !== same[j] || (i && same[i - 1] === same[j - 1])) continue; let n = 1; while (j + n < same.length && i + n < j && same[i + n] === same[j + n]) n++; if (n > top) { top = n; best = i; } }
  return best;
}
/** The lines from where the reel begins. Lines somebody has timed keep their times. */
export function sungFrom(l: Lyrics, e: CastEdit): Lyrics { if (l.times.length) return l; const lines = linesOf(l), first = Math.min(e.first ?? (lines.length > 8 ? chorus(lines) : 0), Math.max(lines.length - 1, 0)); return first ? { ...l, times: Array(first).fill(UNSUNG) } : l; }
/** The quickest a line may go by, in seconds, when nobody has timed it. */
export const LINE = 1.9;

/** Places with ground to stand on. */
const PLACE_FLOOR: PlaceId[] = ["room", "street", "road", "stage", "roof", "wall", "sea", "dark", "hill"];
const sameClothes = (a: Pose, b: Pose) => a.wear.every((v, i) => Math.abs(v - b.wear[i]) < 34);
const add = (a: Partial<Record<Tag, number>>, b: Partial<Record<Tag, number>>, by: number) => { for (const [k, v] of Object.entries(b)) a[k as Tag] = (a[k as Tag] ?? 0) + v! * by; return a; };
const ALIKE: Partial<Record<Doing, Doing[]>> = { smile: ["laugh", "wave", "peace", "thumbs"], laugh: ["smile", "jump"], adore: ["heart", "wink"], heart: ["adore", "wink"], cry: ["listen"], mad: ["arms"], sing: ["guitar"], guitar: ["sing"], listen: ["sleep", "sing"], ride: ["skate"], jump: ["laugh", "peace"], skate: ["ride"], tip: ["smirk", "arms"], arms: ["smirk", "tip"] };

export function directCast(film: Film, song: Song, words: Words, edit: CastEdit, lyrics: Lyrics, hand: number, extra: Extra = {}): Plan {
  const cast = film.cast!; if (!cast.length) throw new Error("Add a picture first.");
  let beat = 60 / song.bpm; if (beat > .8) beat /= 2; const o = opening("wall", words, beat);
  // Somebody has to see the picture sitting still before it moves.
  const drop = o.opens ? Math.max(o.drop, Math.ceil(2.2 / beat) * beat) : 0; if (o.opens && drop > o.drop) { const late = drop - o.drop, last = o.texts.at(-1)!; last.end += late; }
  const outro = !!(words.ending || words.link), tail = outro ? 2.4 : 0, wanted = extra.loop ? Math.max(Math.round(edit.seconds / beat), 1) * beat : edit.seconds, beats = Math.max(Math.round((wanted - tail - drop) / beat), Math.ceil(2.4 / beat));
  const endingAt = outro ? drop + beats * beat : Math.max(wanted, drop + 2.4) - .3, duration = Math.max(wanted, extra.loop ? (outro ? endingAt + Math.ceil(2 / beat) * beat : endingAt + .3) : Math.round((endingAt + (outro ? 2 : .3)) * 30) / 30), low = edit.open !== "lights";
  for (const x of o.texts) x.y = low ? .24 : .27;
  // The words leave before the frame grows over them.
  const lastly = o.texts.at(-1); if (low && lastly) lastly.end = Math.max(Math.min(lastly.end, drop - .44), lastly.start + .5);
  const texts = [...o.texts]; if (words.ending) texts.push({ role: "ending", text: words.ending, start: endingAt + beat, end: duration - (extra.loop ? .8 : .1), style: "rise", y: low ? .24 : .27 }); if (words.link) texts.push({ role: "link", text: words.link, start: endingAt + beat * 1.5, end: duration - (extra.loop ? .8 : .1), style: "rise", y: low ? (edit.open === "player" || edit.open === "phone" ? .335 : .725) : .4 });
  const bare: Plan = { cut: "wall", loop: extra.loop, heading: song.name, tint: 0, type: "song", duration, name: words.ending || words.link, link: words.link, hand, turn: o.one, outro, beat, drop, songStart: song.drop - drop, shots: [], stops: [], texts, endingAt, blackout: 0, whole: cast.length, tag: "" };
  const plan = withLyrics(within(settle(bare, song), song), lyrics, song, () => .25, LINE), sung = plan.texts.filter((x) => x.role === "lyric"), all = linesOf(lyrics), until = outro ? endingAt : duration;
  if (edit.words === "world") for (const x of sung) x.world = true;

  // ---------- one scene for each line; long lines and gaps get two ----------
  type Part = { key: string; start: number; end: number; line: string; from: number; gap: number; nth: number }; const parts: Part[] = [];
  const place = (key: string, start: number, end: number, line: string, from = start, gap = beat / 2) => { const long = end - start, n = long > 4.4 && !(line && long < 9 && asked(key)) ? Math.max(2, Math.round(long / 3.4)) : 1, cut = (i: number) => start + Math.round(i * long / n / beat) * beat; for (let i = 0; i < n; i++) parts.push({ key: i ? `${key}${"bcdefghijklmnopqrstuvwxyz"[(i - 1) % 25]}${i > 25 ? i : ""}` : key, start: cut(i), end: i === n - 1 ? end : cut(i + 1), line: i < 2 ? line : "", from, gap, nth: i }); };
  const riders = ridersIn(cast, edit), about = all.filter((l) => (read(l).tags.road ?? 0) > .5).length, travels = all.filter((l) => { const g = read(l).tags; return (["road", "street", "sea", "sky", "space", "hill"] as const).some((x) => (g[x] ?? 0) > .5); }).length, ride = riders.length > 0 && (edit.ride === "on" || (edit.ride === "auto" && ((about >= 2 && about >= all.length * .34) || (about && travels >= Math.max(all.length * .6, 3))))), asked = (key: string) => { const k = edit.each[key]?.trick; return !!k && k !== "none"; };
  const heads = sung.filter((x, i) => i === 0 || x.start - sung[i - 1].start > .5), kept: typeof sung = []; for (const x of heads) { if (x.start > until - 1) continue; if (kept.length && x.start - kept.at(-1)!.start < 1.05) continue; kept.push(x); }
  if (kept.length) {
    if (kept[0].start - drop > 1.1) place("intro", drop, kept[0].start, ""); else kept[0] = { ...kept[0], start: drop };
    kept.forEach((x, i) => { let n = all.indexOf(x.text); for (let k = 0; k < i; k++) if (kept[k].text === x.text) n = all.indexOf(x.text, n + 1) < 0 ? n : all.indexOf(x.text, n + 1); place(`${n}`, x.start, kept[i + 1]?.start ?? until, x.text, x.start, x.gap); });
  } else { const each = Math.max(Math.ceil(LINE / beat), 4) * beat, n = Math.max(1, Math.round((until - drop) / each)); for (let i = 0; i < n; i++) parts.push({ key: `s${i}`, start: drop + i * each, end: i === n - 1 ? until : drop + (i + 1) * each, line: "", from: drop + i * each, gap: beat, nth: 0 }); }

  // ---------- what each scene feels like ----------
  const loudest = Math.max(...song.energy, .01), loudAt = (a: number, b: number) => { const e = song.energy.slice(Math.max(Math.floor((plan.songStart + a) * ENERGY_RATE), 0), Math.max(Math.ceil((plan.songStart + b) * ENERGY_RATE), 1)); return e.length ? e.reduce((x, y) => x + y, 0) / e.length / loudest : .5; };
  const words0 = parts.map((p) => read(p.line)), song0 = all.reduce((sum, l) => add(sum, read(l).tags, 1 / Math.max(all.length, 1)), {} as Partial<Record<Tag, number>>), mood0 = Object.fromEntries(MOODS.map((m) => [m, song0[m] ?? 0])) as Record<Mood, number>;
  const used: number[] = [], places: PlaceId[] = [], list: Act[] = [], INTO: Into[] = ["circle", "stripes", "dots", "swipe", "paint", "zoom"], MOVE: Move[] = ["in", "right", "out", "left", "up"], seed = [...film.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  parts.forEach((p, i) => {
    const tags = { ...words0[i].tags }, loud = loudAt(p.start, p.end), own = edit.each[p.key] ?? {}, before = words0[i - 1]; for (const m of MOODS) tags[m] = (tags[m] ?? 0) + (before?.tags[m] ?? 0) * .25 + mood0[m] * .9;
    // A place picked by hand sets the mood too.
    if (own.place) for (const m of MOODS) if (HOME[m].at.includes(own.place)) tags[m] = (tags[m] ?? 0) + .7;
    if (loud > .66) tags.hype = (tags.hype ?? 0) + (loud - .5) * 1.4; else if (loud < .4) tags.calm = (tags.calm ?? 0) + .5; tags.cool = (tags.cool ?? 0) + .12;
    const mood = MOODS.reduce((b, m) => ((tags[m] ?? 0) > (tags[b] ?? 0) ? m : b), "cool" as Mood), last = list.at(-1);
    // The picture: what the line says they do, then how it feels, then something not seen yet.
    const score = (n: number) => { const d = doingIn(cast, edit, n), f = frameIn(cast, edit, n); let s = 0; for (const m of MOODS) s += (tags[m] ?? 0) * (DOES[d].mood[m] ?? -.12); s += (tags[d] ?? 0) * 3.2; for (const x of ALIKE[d] ?? []) s += (tags[x] ?? 0) * .9; const times = used.filter((x) => x === n).length, sameDoing = list.filter((a) => doingIn(cast, edit, a.pose) === d).length; s -= times * 3.4 + (last?.pose === n ? 6 : 0) + (sameDoing - times) * 1.1; if (last && frameIn(cast, edit, last.pose) === f) s -= .7; if (f === "card") s -= 1; if (n === face) s -= .4; return s + ((seed + n * 37 + i * 11) % 17) / 60; };
    const face = faceIn(cast, edit), best = cast.reduce((b, _, n) => (score(n) > score(b) ? n : b), 0), pose = own.pose !== undefined && cast[own.pose] ? own.pose : best, does = doingIn(cast, edit, pose), frame = frameIn(cast, edit, pose);
    // The place: the one that was sung, then where this picture belongs, then where the mood goes. A long line stays where it is.
    const at = (x: PlaceId) => (tags[x] ?? 0) * 3 + (DOES[does].at.includes(x) ? 1.5 - DOES[does].at.indexOf(x) * .35 : 0) + (HOME[mood].at.includes(x) ? 1.6 - HOME[mood].at.indexOf(x) * .4 : 0) - places.filter((q) => q === x).length * 2.2 - (places.at(-1) === x ? 1.5 : 0) + (frame === "ride" ? (x === "road" ? 50 : 0) : x === "road" ? -2 : 0);
    const stays = p.nth === 1 && last && frame !== "ride" && last.place !== "road", where = own.place ?? (stays ? last.place : PLACES.reduce((b, x) => (at(x) > at(b) ? x : b), PLACES[0]));
    const air = WEATHERS.reduce((b, x) => ((tags[x] ?? 0) > (b === "none" ? .5 : tags[b] ?? 0) ? x : b), "none" as Weather), natural = air !== "none" ? air : stays ? last.weather : HOME[mood].air[i % 3], fits = (natural === "rain" && ["stage", "cafe", "space", "glow", "fury", "sky"].includes(where)) || (natural === "confetti" && !["stage", "fury", "sky"].includes(where)) || (natural === "embers" && ["cafe", "sky", "room"].includes(where)) || (natural === "hearts" && where === "glow") ? "none" : natural, weather = own.weather ?? fits;
    const hit = words0[i].hit, turn = Math.min(Math.max(hit >= 0 ? p.from + hit * p.gap : p.start + .5, p.start + .4), p.end - .7);
    // The same drawing with a plain face, so the change of expression can be seen happening.
    const twins = frame === "close" && does !== "stand" && does !== "listen" ? cast.map((_, n) => n).filter((n) => cast[n].frame === "close" && doingIn(cast, edit, n) === "stand" && sameClothes(cast[n], cast[pose])).sort((a, b) => cast[b].h - cast[a].h) : [];
    used.push(pose); places.push(where);
    list.push({ key: p.key, start: p.start, end: p.end, line: p.line, pose, does, frame, ...(twins.length && p.end - p.start > 1.5 ? { calm: twins[0] } : {}), turn, place: where, weather, mood, night: (tags.night ?? 0) >= (tags.day ?? 0) && mood !== "happy", move: MOVE[(i * 2 + seed) % 5], into: i === 0 ? "none" : own.into ?? (edit.change !== "auto" ? edit.change : p.nth === 1 ? "cut" : loud > .8 && i % 3 === 2 ? "flash" : SUITS[mood] && list.at(-1)!.into !== SUITS[mood] ? SUITS[mood]! : INTO[(i - 1 + seed) % INTO.length]), way: i % 2 ? -1 : 1, near: own.near ?? (p.nth === 1 && frame !== "ride"), loud });
  });
  const sungIn = (p: Part) => (p.line ? plan.texts.find((x) => x.role === "lyric" && x.text === p.line && x.start < p.end - .3 && x.end > p.start + .3) : undefined), free = (i: number) => { const x = sungIn(parts[i]); return x && !x.hidden && x.end <= parts[i].end + .15 && x.end > parts[i].start + 1.2 && (x.world || edit.each[parts[i].key]?.trick) ? x : undefined; };
  if (ride) {
    // The same rider on the same road the whole way. Only the country around them changes, where the song says so or as the journey goes on.
    const rider = edit.rider !== null && riders.includes(edit.rider) ? edit.rider : riders[seed % riders.length]; let since = -9, now: PlaceId | null = null;
    list.forEach((a, i) => {
      const own = edit.each[a.key]?.place, tags = words0[i].tags, says = (x: PlaceId) => (tags[x] ?? 0) * (landOf(x) === "city" ? .6 : 1), named = PLACES.reduce((b, x) => (x !== "road" && says(x) > (b ? says(b) : .55) ? x : b), null as PlaceId | null), next = own ?? named ?? JOURNEY[Math.round(i * (JOURNEY.length - 1) / Math.max(list.length - 1, 1))]; let to: PlaceId = next;
      if (!own && now && a.start - since < 2.3) to = now; if (!now || landOf(to) !== landOf(now)) since = a.start; now = to; delete a.calm;
      Object.assign(a, { pose: rider, does: "ride", frame: "ride", place: to, night: false, way: 1, near: false, into: "none", move: "in", mood: a.mood === "sad" ? "calm" : a.mood, weather: edit.each[a.key]?.weather ?? (WEATHERS.find((w) => w !== "none" && (tags[w] ?? 0) > .7) ?? "none") });
    });
  }
  // ---------- a change of clothes, on the beat that lifts the most ----------
  const pairs = ride ? [] : outfitsIn(cast, edit), dress = (i: number, a: number, b: number) => {
    const act = list[i], x = [act.start + Math.min(.75, (act.end - act.start) * .4), act.end - .65]; let at = 0, top = -9; for (let t = drop + Math.ceil((x[0] - drop) / beat) * beat; t <= x[1]; t += beat) { const v = loudAt(t, t + beat) - loudAt(t - beat, t) - Math.abs(t - (x[0] + x[1]) / 2) * .04; if (v > top) { top = v; at = t; } } if (!at) at = (x[0] + x[1]) / 2;
    Object.assign(act, { calm: a, pose: b, does: doingIn(cast, edit, b), frame: frameIn(cast, edit, b), turn: at, stunt: { kind: "outfit", at, word: -1 } }); };
  list.forEach((a, i) => { const own = edit.each[a.key] ?? {}; if (ride || own.trick !== "outfit") return; const pair = pairs.find(([, b]) => b === a.pose) ?? pairs.find(([p]) => p === a.pose), b = own.pose === undefined || !pair ? a.pose : pair[1], first = own.before ?? pair?.[0] ?? pairs.find(([q]) => frameIn(cast, edit, q) === a.frame)?.[0]; if (first !== undefined && cast[first] && first !== b && frameIn(cast, edit, first) === a.frame) dress(i, first, b); });
  if (edit.outfit && pairs.length && list.length > 1 && !list.some((a) => a.stunt)) {
    const rise = (i: number) => loudAt(list[i].start, list[i].end) - (i ? loudAt(list[i - 1].start, list[i - 1].end) : .5), pick = list.map((a, i) => ({ i, pair: pairs.find(([p]) => frameIn(cast, edit, p) === a.frame) })).filter(({ i, pair }) => { const a = list[i], own = edit.each[a.key] ?? {}; return pair && own.pose === undefined && own.trick === undefined && a.end - a.start > 1.7; }).map((x) => { const a = list[x.i]; return { ...x, good: rise(x.i) + (x.i ? .25 : 0) + (a.frame === "whole" ? .3 : 0) - (a.near ? .3 : 0) - (a.mood === "sad" ? .4 : 0) - Math.min(words0[x.i].tags[a.does] ?? 0, 1) * .5 }; }).sort((x, y) => y.good - x.good)[0];
    if (pick) { list[pick.i].near = false; dress(pick.i, ...pick.pair!); const a = list[pick.i]; if (!edit.each[a.key]?.place && PLACE_FLOOR.includes(a.place) === false && a.frame === "whole") a.place = "stage"; }
  }
  // Nobody is back in the old clothes a moment later.
  const swap = list.findIndex((a) => a.stunt?.kind === "outfit"); if (swap >= 0) list.forEach((a, i) => { if (i === swap || edit.each[a.key]?.pose !== undefined || a.stunt) return; const to = i < swap ? pairs.find(([, b]) => b === a.pose)?.[0] : pairs.find(([p]) => p === a.pose)?.[1]; if (to !== undefined) { a.pose = to; delete a.calm; } });
  // ---------- tricks with the words and the screen ----------
  const auto = choose(list, { wordplay: edit.wordplay, frame: edit.frame }, list.map((_, i) => { const x = free(i); return x && x.how !== "big" ? x.text.split(/\s+/).length : 0; }), seed, (i) => !!list[i].stunt || edit.each[list[i].key]?.trick !== undefined);
  list.forEach((a, i) => { const own = edit.each[a.key]?.trick, k = own ?? auto[i]; if (!k || k === "none" || k === "outfit" || a.stunt || !able(k, a, free(i)?.text.split(/\s+/).length ?? 0, false)) return; const x = k === "knock" ? undefined : free(i), s = plot(k, a, x, beat, drop); if (!s) return; if (x) x.end = a.end; a.stunt = s; if (k !== "knock" && k !== "smash" && a.calm !== undefined) delete a.calm; if (k !== "knock") a.near = false; });
  // Once in a while they bring the next place in by hand.
  if (edit.frame && edit.change === "auto" && !ride) list.forEach((a, i) => { const b = list[i - 1]; if (i && (i + seed) % 4 === 2 && edit.each[a.key]?.into === undefined && parts[i].nth === 0 && a.frame !== "ride" && a.frame !== "card" && b.frame !== "ride" && a.end - a.start > 1.7 && b.end - b.start > 1.5 && a.stunt?.kind !== "smash") a.into = "pull"; });
  return { ...plan, acts: { ...(ride ? { ride } : {}), list, open: edit.open, face: faceIn(cast, edit), title: song.name, lips: edit.lips, energy: edit.energy, seed } };
}
