"use client";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { frameAt, type Plan, type Text } from "@/lib/director";
import { CUTS, SITE_NAMES, wordsFor, type CutId, type Words } from "@/lib/hooks";
import { mix } from "@/lib/mix";
import { mostParts, series, split, wantedParts, wordsForPart } from "@/lib/parts";
import { AS_SHOT, CHANGES, clearSpot, directPhotos, MANY, MINUTE, picturesFor, PHOTO_CUTS, PHOTO_TYPES, photoWords, SHORTEST, slidesAt, type One, type PhotoEdit, type Slide } from "@/lib/photos";
import { Frames, framesFor, photoFrames, Renderer, VIBES, type VibeId } from "@/lib/render";
import { makeVideo } from "@/lib/save";
import { backdrop, loadFonts, PLAIN, type Letterings } from "@/lib/lettering";
import { useVocals } from "@/lib/vocals";
import { firstSung, lineTimes, NO_LYRICS, SINGING, timed, UNSUNG, withLyrics, type Lyrics, type Singing } from "@/lib/lyrics";
import { shapeOf, type Shape } from "@/lib/match";
import { THEME, THEMES, type ThemeId } from "@/lib/themes";
import { assemble, best, insert, leadOf, lengthOf, pull, settle, within, startsOf, toEdited, toSource, whole, type Piece } from "@/lib/cuts";
import { CAST_IDEAS, CHAT_IDEAS, PHOTO_IDEAS, SITE_IDEAS, VERSE_IDEAS } from "@/lib/ideas";
import { IdeaList } from "./Ideas";
import { LyricsPanel } from "./Lyrics";
import { PiecePanel, Timeline } from "./Timeline";
import { TextStyle } from "./TextStyle";
import { Tray } from "./Tray";
import { CastPanel } from "./Cast";
import { TRICKS } from "@/lib/tricks";
import { AS_CAST, castWords, directCast, frameIn, LINE, OPENS, outfitsIn, ridersIn, SCENE_CHANGES, sungFrom, type CastEdit } from "@/lib/cast";
import { PLACE_NAMES } from "@/lib/feeling";
import { keepSong, keptSong } from "@/lib/keep";
import { Troupe } from "@/lib/puppet";
import { HostPanel, HostPicks } from "./Host";
import { VersePanel } from "./Verse";
import { ChatPanel } from "./Chat";
import { AS_VERSE, directVerse, MOVES, swatch, VERSE_STYLES, type VerseEdit } from "@/lib/verse";
import { AS_CHAT, directChat, readChat, SKINS, titleOf, type ChatEdit, type SkinId } from "@/lib/chat";
import { AS_HOST, directHost, posesOf, sense, senseAt, type HostEdit, type Sense } from "@/lib/host";
import { GENTLE, LIGHT, MOTION, NO_MARK, type PageMark, type Slider, type Tune } from "@/lib/tune";
import { builtIn, ENERGY_RATE, paced, readSong, type Song } from "@/lib/song";
import { CAST_LENGTHS, frameUrl, poseThumb, smallUrl, thumbUrl, SITE_TYPES, type Film, type PhotoType, type SiteType, SAMPLE, type FilmSummary } from "@/lib/types";

// The output clock follows the samples reaching the speakers, including device latency.
function audibleTime(ctx: AudioContext) {
  const stamp = ctx.getOutputTimestamp?.();
  if (stamp?.performanceTime && stamp.contextTime !== undefined) {
    const elapsed = Math.max(0, performance.now() - stamp.performanceTime) / 1000;
    return Math.min(ctx.currentTime, stamp.contextTime + elapsed);
  }
  return Math.max(0, ctx.currentTime - (ctx.outputLatency || 0));
}

type Edits = { theme: ThemeId; loop: boolean; lyrics: Lyrics; about: PhotoType; photo: PhotoEdit; cast: CastEdit; verse: VerseEdit; chat: ChatEdit; host: HostEdit; cut: CutId; type: SiteType; vibe: VibeId; effects: boolean; starts: boolean; ends: boolean; text: Letterings; tune: Tune; parts: number; words: Record<string, Partial<Words>>; moved: Record<string, Record<number, number>> };
const holds = (s: Slide, place: number | null) => place !== null && (s.place === place || !!s.group?.places.includes(place));
const clock = (s: number) => `${Math.floor(Math.max(s, 0) / 60)}:${(Math.max(s, 0) % 60).toFixed(1).padStart(4, "0")}`;
const FRESH: Letterings = { opening: PLAIN, ending: PLAIN, lyrics: PLAIN, captions: PLAIN };
const FIELDS: [keyof Words, string][] = [["first", "First line"], ["second", "Second line"], ["ending", "Last line"], ["link", "Link"]];

/** Small frames side by side, like a strip of film. */
const Tiles = memo(({ id, at }: { id: string; at: string }) => <span className="tiles" aria-hidden="true">{at.split(",").map((n, i) => <img key={i} src={thumbUrl(id, +n)} alt="" decoding="async" draggable={false} />)}</span>);
Tiles.displayName = "Tiles";

export function Editor({ film, grown }: { film: Film; grown: (f: Film) => void }) {
  const shots = film.photos, cast = film.cast, verse = film.drawn === "lyrics", chat = film.drawn === "chat", drawn = verse || chat;
  /** Reels that keep their song in this browser and are always one part. */
  const solo = !!cast || drawn;
  const key = `dropcut3:${film.id}`;
  const [ed, setEd] = useState<Edits>(() => { const base: Edits = { theme: "plain", loop: false, lyrics: NO_LYRICS, about: film.about ?? "moments", photo: AS_SHOT, cast: { ...AS_CAST, seconds: solo && film.seconds > 0 ? film.seconds : AS_CAST.seconds }, verse: AS_VERSE, chat: AS_CHAT, host: AS_HOST, cut: solo || (shots?.length ?? 0) >= MANY ? "wall" : "place", type: film.type, vibe: drawn ? "clean" : "cinema", effects: true, starts: true, ends: true, text: FRESH, tune: GENTLE, parts: 0, words: {}, moved: {} }; if (solo) try { const text = localStorage.getItem(`dropcut:lines:${film.id}`); if (text && chat) base.chat = { ...AS_CHAT, msgs: readChat(text) }; else if (text) base.lyrics = { ...base.lyrics, ...(timed(text) ?? { text }) }; } catch { /* storage is off */ } try { const kept = JSON.parse(localStorage.getItem(key) ?? "{}"); return { ...base, ...kept, photo: { ...AS_SHOT, ...kept.photo }, cast: { ...base.cast, ...kept.cast }, verse: { ...base.verse, ...kept.verse }, chat: { ...base.chat, ...kept.chat }, host: { ...AS_HOST, ...kept.host }, tune: { ...GENTLE, ...kept.tune }, text: { opening: { ...PLAIN, ...kept.text?.opening }, ending: { ...PLAIN, ...kept.text?.ending }, lyrics: { ...PLAIN, ...kept.text?.lyrics }, captions: { ...PLAIN, ...kept.text?.captions } } }; } catch { return base; } });
  const change = (x: Partial<Edits>) => setEd((e) => ({ ...e, ...x }));
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(ed)); } catch { /* storage is full or off */ } }, [ed, key]);

  const set = (x: Partial<Tune>) => setEd((e) => ({ ...e, tune: { ...e.tune, ...x } })), { tune } = ed;
  // The page name belongs to the person, not to one film, so every film shares it.
  const [mark, setMark] = useState<PageMark>(() => { try { return { ...NO_MARK, ...JSON.parse(localStorage.getItem("dropcut:page") ?? "{}") }; } catch { return NO_MARK; } }), [guide, setGuide] = useState(false), [tab, setTab] = useState<"scenes" | "words" | "song" | "save">("scenes");
  useEffect(() => { try { localStorage.setItem("dropcut:page", JSON.stringify(mark)); } catch { /* storage is full or off */ } }, [mark]);

  // The songs as they were given, and once they have been cut, the pieces of them that play one after another. `start` is where in those pieces the reel begins.
  type Cut = { pieces: Piece[]; start: number };
  const [songs, setSongs] = useState<Song[]>([]), [cutting, setCutting] = useState<Cut | null>(null), [past, setPast] = useState<{ cut: Cut | null; songs: Song[]; times: number[]; drops: Record<number, number> }[]>([]), [held, setHeld] = useState<number | null>(null), [onBeat, setOnBeat] = useState(true), base = songs[0] ?? null;
  const song = useMemo(() => (songs.length && cutting ? assemble(songs, cutting.pieces, cutting.start) : songs[0] ?? null), [songs, cutting]);
  const load = (x: Song) => { setSongs([x]); setCutting(null); setPast([]); setHeld(null); };
  const [error, setError] = useState(""), [reading, setReading] = useState(true), [pick, setPick] = useState<number | null>(null);
  const [missingSong, setMissingSong] = useState(false);
  useEffect(() => {
    let gone = false;
    async function restore() {
      try {
        const file = solo ? await keptSong(film.id) : undefined;
        if (gone) return;
        // Older cast projects use the uploaded filename as their title.
        if (drawn ? film.song && !file : cast && !file && !/^Character, \d+ /.test(film.title)) {
          setMissingSong(true);
          return;
        }
        const restored = file ? await readSong(file) : await builtIn();
        if (!gone) load(restored);
      } catch (e) {
        if (!gone) { setError((e as Error).message); setMissingSong(solo); }
      } finally {
        if (!gone) setReading(false);
      }
    }
    void restore();
    return () => { gone = true; };
  }, [film.id]);
  async function useBuiltIn() {
    setReading(true);
    try { load(await builtIn()); setMissingSong(false); setError(""); }
    catch (e) { setError((e as Error).message); }
    finally { setReading(false); }
  }
  // ---------- one reel, or several ----------
  const wanted = solo ? 1 : wantedParts(film.frames, ed.cut, tune.speed), of = solo ? 1 : Math.min(ed.parts || wanted, mostParts(film.frames)), [chosen, setPart] = useState(0), part = Math.min(chosen, of - 1), [drops, setDrops] = useState<Record<number, number>>({});
  const parts = useMemo(() => split(film, of), [film, of]), slotOf = (i: number) => (film.drawn ? film.drawn : cast ? `cast:${ed.cast.open}` : shots ? `${ed.about}:${ed.cut}` : of > 1 ? `${ed.type}:${ed.cut}:${i + 1}/${of}` : `${ed.type}:${ed.cut}`), slot = slotOf(part);
  const autoOf = (i: number) => verse ? { first: "read this", second: "with the sound on", ending: "which line got you", link: mark.name.trim() } : chat ? { first: "it's 2am", second: "and then this", ending: "would you reply", link: mark.name.trim() } : cast ? castWords(ed.cast.open, mark.name) : shots ? photoWords(ed.about, ed.cut, mark.name) : wordsForPart(wordsFor(ed.type, ed.cut, film.url, film.title), ed.cut, i, of), auto = autoOf(part);
  // Anything left blank is filled in for them.
  const wordsOf = (i: number) => ({ ...autoOf(i), ...Object.fromEntries(Object.entries(ed.words[slotOf(i)] ?? {}).filter(([, v]) => v?.trim())) }) as Words, words = wordsOf(part);
  const spoken = (i: number) => ({ ...wordsOf(i), ...(ed.starts ? {} : { first: "", second: "" }), ...(ed.ends ? {} : { ending: "", link: "" }) });
  // What stands out in each photo, worked out once. Match cuts and the placing of words rely on it.
  const [shapes, setShapes] = useState<Shape[] | null>(null);
  useEffect(() => {
    if (!shots?.length) return; let gone = false;
    void (async () => { const all: Shape[] = []; for (let n = 0; n < shots.length; n++) { const img = await createImageBitmap(await (await fetch(smallUrl(film.id, n))).blob()); all.push(shapeOf(img)); img.close(); if (gone) return; } setShapes(all); })().catch(() => { /* without shapes there are simply no automatic match cuts */ });
    return () => { gone = true; };
  }, [film.id, shots]);
  // ---------- a character walking through the site, if they are asked for ----------
  const hosted = !solo && !shots && ed.host.on, [folk, setFolk] = useState<FilmSummary[] | null>(null), [senses, setSenses] = useState<Record<number, Sense>>({});
  useEffect(() => { if (!hosted || folk) return; let gone = false; fetch("/api/films").then((r) => r.json()).then((l: FilmSummary[]) => { if (!gone) setFolk(l.filter((f) => f.cast?.length)); }, () => { if (!gone) { setFolk([]); setError("Your characters couldn't be loaded. Reload the page to try again."); } }); return () => { gone = true; }; }, [hosted, folk]);
  const who = hosted ? folk?.find((f) => f.id === ed.host.who) ?? folk?.[0] : undefined;
  // What each picture shows is decided where the character was made.
  const labels: CastEdit = useMemo(() => { if (!who) return AS_CAST; try { return { ...AS_CAST, ...JSON.parse(localStorage.getItem(`dropcut3:${who.id}`) ?? "{}").cast }; } catch { return AS_CAST; } }, [who]);
  const drafts: Plan[] = useMemo(() => {
    if (!song || (shots && !shots.length) || (cast && !cast.length)) return []; const extra = { theme: ed.theme, loop: ed.loop };
    if (verse) return [directVerse(song, spoken(0), ed.verse, sungFrom(ed.lyrics, ed.cast), ed.cast.seconds, { loop: ed.loop })];
    if (chat) return [directChat(song, spoken(0), ed.chat, { loop: ed.loop })];
    if (cast) return [directCast(film, song, spoken(0), ed.cast, sungFrom(ed.lyrics, ed.cast), tune.hand, { loop: ed.loop })];
    if (shots) {
      const p = within(settle(directPhotos(film, ed.about, song, ed.cut, spoken(0), ed.photo, tune.hand, { ...extra, shapes: shapes ?? undefined }), song), song);
      // Lyrics keep off the subject too, and out of the way of any words on the photo itself.
      return [withLyrics(p, ed.lyrics, song, (t) => { const own = p.texts.find((x) => x.role === "caption" && t >= x.start - .3 && t < x.end + .3), { now } = slidesAt(p, t); return own ? (own.y > .47 ? .25 : .7) : now.group ? .46 : clearSpot(film, now, shapes?.[now.photo]); })];
    }
    return series({ ...film, type: ed.type }, song, ed.cut, parts, { speed: tune.speed, linger: tune.linger, hand: tune.hand }, spoken, (i) => ed.moved[slotOf(i)] ?? {}, drops, extra).map((p) => withLyrics(p, ed.lyrics, song));
  }, [film, shapes, ed.cast, ed.verse, ed.chat, ed.theme, ed.loop, ed.lyrics, ed.about, ed.photo, mark.name, song, ed.type, ed.cut, ed.words, ed.starts, ed.ends, ed.moved, parts, drops, tune.speed, tune.linger, tune.hand]);
  const draft = drafts[part];
  const autoSync = (cast || verse) && !ed.lyrics.times.length && ed.cast.first == null && song?.name !== "Built-in track";
  const vocals = useVocals(autoSync ? song?.buffer : undefined,
    draft ? Math.max(0, draft.songStart + draft.drop - 2) : 0,
    draft && song ? Math.min(song.buffer.duration, draft.songStart + draft.endingAt + 2) : 0,
    ed.lyrics.text);
  const synced = useMemo(() => vocals.match ? { ...ed.lyrics, times: vocals.match.times, wordTimes: vocals.match.words, lineEnds: vocals.match.ends } : ed.lyrics, [vocals.match, ed.lyrics]);
  const plans = useMemo(() => {
    if (who?.cast) return drafts.map((p, i) => directHost(p, ed.type, { film: { id: who.id, cast: who.cast! }, edit: labels }, ed.host, slotOf(i), senses, i, film.frames));
    if (verse && song && vocals.match) return [directVerse(song, spoken(0), ed.verse, synced, ed.cast.seconds, { loop: ed.loop })];
    if (!cast || !song || !vocals.match) return drafts;
    return [directCast(film, song, spoken(0), ed.cast, synced, tune.hand, { loop: ed.loop })];
  }, [drafts, synced, vocals.match, who, labels, ed.host, senses, film.frames]);
  // A small look at the site wherever they stop, so they can react to it.
  const sights = hosted ? [...new Set([...drafts.slice(part, part + 1), ...drafts].flatMap((p) => p.stops.map((s) => senseAt((s.from + s.to) / 2, film.frames))))].filter((n) => !senses[n]).join() : "";
  useEffect(() => {
    if (!sights) return; let gone = false; const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true })!; c.width = 36; c.height = 64;
    const t = setTimeout(() => void (async () => { const got: Record<number, Sense> = {}, queue = sights.split(",").map(Number); await Promise.all(Array.from({ length: 5 }, async () => { for (let n = queue.shift(); n !== undefined; n = queue.shift()) { const img = await createImageBitmap(await (await fetch(thumbUrl(film.id, n))).blob()); if (gone) return; g.drawImage(img, 0, 0, 36, 64); img.close(); const k = Math.round(n / SAMPLE); got[n] = sense(g.getImageData(0, 0, 36, 64).data, 36, 64, Math.max(0, ...film.looks.slice(Math.max(k - 6, 0), k + 7).map((l) => l.change))); } })); if (!gone) setSenses((s) => ({ ...s, ...got })); })().catch(() => { /* they still react, only without seeing the colours */ }), 250);
    return () => { gone = true; clearTimeout(t); };
  }, [sights, film]);
  const plan: Plan | null = plans[part] ?? null;
  // Before the first cut there is one piece, running from where the first reel begins to the end of the song.
  const lead = plans[0]?.songStart ?? 0, early = Math.min(lead, 0), pieces: Piece[] = useMemo(() => cutting?.pieces ?? (base ? [{ ...whole(base)[0], from: Math.max(lead, 0) }] : []), [cutting, base, lead]), origin = plan ? plan.songStart - (cutting ? 0 : Math.max(lead, 0)) : 0;
  const dropAt = plan ? plan.songStart + plan.drop : 0;
  const open = (i: number) => { setPart(i); setPick(null); pause(); touched.current = false; };

  // The pictures, taken apart so they can move. Only the ones on screen are loaded.
  const people = cast ?? who?.cast, house = cast ? film.id : who?.id ?? "", roles = cast ? ed.cast : labels, troupe = useMemo(() => (people ? new Troupe(house, people, people.map((_, n) => frameIn(people, roles, n))) : undefined), [house, people, JSON.stringify(roles.does)]);
  const acts = plan?.acts, needs = posesOf(plan).join(); useEffect(() => { if (!troupe || !needs) return; void (async () => { for (const n of needs.split(",")) await troupe.want(+n); })().catch((e) => setError((e as Error).message)); }, [troupe, needs]);

  // ---------- playing ----------
  const canvas = useRef<HTMLCanvasElement>(null), at = useRef(0), touched = useRef(false), live = useRef({ plan, style: { vibe: ed.vibe, tune, mark, text: ed.text, photos: shots, cast: people, troupe } }); live.current = { plan, style: { vibe: ed.vibe, tune, mark, text: ed.text, photos: shots, cast: people, troupe } };
  const audio = useRef<{ ctx: AudioContext; node: AudioBufferSourceNode | null; from: number; start: number; buffer: AudioBuffer | null } | null>(null);
  const [playing, setPlaying] = useState(false), playingRef = useRef(false), [shown, setShown] = useState(0);
  const quiet = () => { const a = audio.current; if (a?.node) { a.node.onended = null; try { a.node.stop(); } catch { /* already ended */ } a.node = null; } };
  function sound(t: number) { const a = audio.current; if (!a) return; quiet(); a.from = a.ctx.currentTime - t; a.start = t; if (a.buffer && t < a.buffer.duration) { a.node = a.ctx.createBufferSource(); a.node.buffer = a.buffer; a.node.connect(a.ctx.destination); a.node.start(0, t); } }
  function pause() { quiet(); playingRef.current = false; setPlaying(false); }
  async function play() {
    if (!plan) return; const a = (audio.current ??= { ctx: new AudioContext({ sampleRate: 48_000 }), node: null, from: 0, start: 0, buffer: null });
    await a.ctx.resume(); if (!touched.current || at.current > plan.duration - .1) at.current = 0; touched.current = true;
    a.buffer = mixed.current?.plan === plan ? mixed.current.buffer : await mix(plan, song, ed.effects); sound(at.current); playingRef.current = true; setPlaying(true);
  }
  function seek(t: number) { touched.current = true; at.current = t; setShown(t); if (playingRef.current) sound(t); }

  const mixed = useRef<{ plan: typeof plan; buffer: AudioBuffer } | null>(null);
  useEffect(() => {
    if (!plan) return; let old = false; if (!touched.current) { at.current = plan.drop * .42; setShown(at.current); } else at.current = Math.min(at.current, plan.duration - .05);
    const t = setTimeout(() => mix(plan, song, ed.effects).then((buffer) => { if (old) return; mixed.current = { plan, buffer }; if (audio.current) { audio.current.buffer = buffer; if (playingRef.current) sound(at.current); } }), 200);
    return () => { old = true; clearTimeout(t); };
  }, [plan, song, ed.effects]);

  useEffect(() => {
    let r: Renderer, id = 0, last = ""; const frames = solo ? new Frames((n) => frameUrl(film.id, n), 1, 540) : shots ? photoFrames(film.id, film.frames, true) : new Frames((n) => frameUrl(film.id, n), film.frames, 540, 90);
    try { r = new Renderer(canvas.current!, 540, 960); } catch (e) { setError((e as Error).message); return; }
    const lost = new Set<number>(); let ready = false; void loadFonts().then(() => { ready = true; });
    const tick = () => {
      id = requestAnimationFrame(tick); const { plan, style } = live.current; if (!plan || !ready) return;
      if (playingRef.current && audio.current) { at.current = Math.max(audio.current.start, audibleTime(audio.current.ctx) - audio.current.from); if (at.current >= plan.duration) { at.current = 0; sound(0); } setShown(at.current); }
      const t = at.current; if (frames.waiting < 10) for (let j = 0; j < 20; j++) for (const n of framesFor(plan, t + j / 30, 3, style.tune.blur)) if (frames.waiting < 14) frames.want(n).catch(() => {});
      // Groups need many pictures at once, so fetch those early.
      if (plan.slides && frames.waiting < 4) { const n = plan.slides.filter((s) => s.group).flatMap((s) => picturesFor(plan, s, 0)).find((n) => !frames.get(n) && !lost.has(n)); if (n !== undefined) frames.want(n).catch(() => lost.add(n)); }
      const need = framesFor(plan, t, 3, style.tune.blur), have = need.every((n) => frames.get(n)), sign = `${t}|${JSON.stringify(style)}|${have}`;
      // After a jump, keep the last picture up until the new one has loaded.
      if (!shots && last && need.length && !need.some((n) => frames.near(n))) return;
      if (sign === last && last && lastPlan === plan) return; last = sign; lastPlan = plan; r.draw(plan, style, t, (n) => (shots ? frames.get(n) ?? (n >= film.frames * 2 ? frames.near(n) : null) : frames.near(n)), 3);
    }; let lastPlan: unknown = null; tick();
    return () => { cancelAnimationFrame(id); frames.close(); r.dispose(); quiet(); playingRef.current = false; };
  }, [film]);
  useEffect(() => () => { void audio.current?.ctx.close(); audio.current = null; }, []);
  const toggle = useRef(() => {}); toggle.current = () => (playing ? pause() : void play());
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.code === "Space" && !(e.target as HTMLElement).closest("input,button,select,summary,a")) { e.preventDefault(); toggle.current(); } }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);

  // ---------- moving words by dragging them on the preview ----------
  const photo = shots && pick !== null ? (ed.photo.order ?? shots.map((_, i) => i))[pick] : undefined, one: One | undefined = photo !== undefined ? ed.photo.each[photo] : undefined, drag = useRef<{ x: number; y: number; atX: number; atY: number; moved: boolean } | null>(null);
  const spoke = plan?.texts.find((x) => x.role === "caption" && x.text === one?.say?.trim() && shown >= x.start - .05 && shown <= x.end);
  // While somebody types, the preview waits at the moment when all of their words are up.
  const typed = photo !== undefined ? plan?.texts.find((x) => x.role === "caption" && x.text === one?.say?.trim()) : undefined, ready = typed ? Math.max(typed.end - .16, typed.start) : null;
  useEffect(() => { if (ready !== null && !playingRef.current) seek(ready); }, [ready, photo]);
  const grip = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => { drag.current = { x: e.clientX, y: e.clientY, atX: spoke?.x ?? .5, atY: spoke?.y ?? .5, moved: false }; if (spoke) e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => { const h = drag.current; if (!h || !spoke || photo === undefined) return; const b = e.currentTarget.getBoundingClientRect(), dx = (e.clientX - h.x) / b.width, dy = (e.clientY - h.y) / b.height; if (!h.moved && Math.hypot(dx, dy) < .015) return; h.moved = true; if (playing) pause(); adjust({ each: { ...ed.photo.each, [photo]: { ...one, sayX: Math.min(Math.max(h.atX + dx, .1), .9), sayY: Math.min(Math.max(h.atY + dy, .16), .8) } } }); },
    onPointerCancel: () => { drag.current = null; },
    onClick: () => { const moved = drag.current?.moved; drag.current = null; if (!moved) toggle.current(); },
  };

  // ---------- song and saving ----------
  async function choose(file?: File) { if (!file) return; setReading(true); setError(""); try { load(await readSong(file)); if (solo) void keepSong(film.id, file); setDrops({}); if (!missingSong || file.name.replace(/\.[^.]+$/, "").trim().slice(0, 60) !== (film.song ?? film.title)) change({ lyrics: { ...ed.lyrics, times: [], offset: 0 }, cast: { ...ed.cast, first: null } }); setMissingSong(false); } catch (e) { setError((e as Error).message); } setReading(false); }
  const setDrop = (t: number) => { if (!song) return; const step = 30 / song.bpm, drop = song.firstBeat + Math.max(Math.round((t - song.firstBeat) / step), 0) * step; if (part) setDrops({ ...drops, [part]: drop }); else if (cutting) setCutting({ ...cutting, start: drop - plan!.drop }); else setSongs([{ ...song, drop }]); };
  /** Changes the pieces and takes everything that was timed to the song along with them. */
  function recut(next: Piece[], list = songs) {
    if (!base || (list === songs && JSON.stringify(next) === JSON.stringify(pieces))) return; const old = cutting?.pieces ?? whole(base), end = lengthOf(next), follow = (t: number) => { const a = toSource(old, t); return toEdited(next, { ...a, at: a.at * list[a.song].buffer.duration / songs[a.song].buffer.duration }) ?? Math.min(t, end); };
    setSongs(list);
    setPast((p) => [...p.slice(-40), { cut: cutting, songs, times: ed.lyrics.times, drops }]); setCutting({ pieces: next, start: cutting?.start ?? early }); setDrops(Object.fromEntries(Object.entries(drops).map(([k, t]) => [k, follow(t)]))); if (ed.lyrics.times.length) change({ lyrics: { ...ed.lyrics, times: ed.lyrics.times.map(t => {
      if (t === UNSUNG) return UNSUNG;
      const source = toSource(old, t);
      const at = source.at * list[source.song].buffer.duration / songs[source.song].buffer.duration;
      return next.some(piece => piece.song === source.song && at >= piece.from && at < piece.to) ? follow(t) : UNSUNG;
    }) } });
  }
  /** Reads more songs and puts each one on the timeline, at the playhead or in place of the piece being edited. */
  async function addSongs(files: File[], swap: Piece | null = null) {
    if (!files.length || !base) return; setReading(true); setError(""); const got: Song[] = [], failed: string[] = [];
    for (const f of files) try { const s = await readSong(f), by = pull(s, leadOf(latest.current.pieces, latest.current.songs)); got.push(Math.abs(by - 1) > .002 && Math.abs(by - 1) <= .04 ? await paced(s, by) : s); } catch (e) { failed.push(files.length > 1 ? `${f.name}: ${(e as Error).message}` : (e as Error).message); }
    setReading(false); setError(failed.join(" ")); if (got.length) latest.current.place(got, swap?.id ?? null);
  }
  const latest = useRef({ pieces, songs, place: (_: Song[], __: number | null) => {} });
  latest.current = { pieces, songs, place: (got, swap) => {
    const list = [...songs], lead = leadOf(pieces, songs); let next = pieces, t = Math.max(shown + origin, 0), id = 0;
    for (const s of got) {
      let i = list.findIndex((x) => x.name === s.name && Math.abs((x.own ?? x).buffer.duration - (s.own ?? s).buffer.duration) < .01); if (i < 0) i = list.push(s) - 1; const old = next.find((x) => x.id === swap);
      if (old) { id = old.id; next = next.map((x) => (x === old ? { ...old, ...best(list, i, lead, old.to - old.from) } : x)); }
      // The piece just put in always has the highest number.
      else { next = insert(next, t, best(list, i, lead), list, onBeat); id = Math.max(...next.map((x) => x.id)); const k = next.findIndex((x) => x.id === id); t = startsOf(next)[k] + next[k].to - next[k].from; }
    }
    recut(next, list); hold(id);
  } };
  /** Switches a song between its own speed and the leading song's beat. Its pieces keep the same music. */
  async function match(which: number, on: boolean) {
    const s = songs[which], lead = leadOf(pieces, songs), to = on ? await paced(s, pull(s, lead)) : s.own; if (!to) return; const k = to.buffer.duration / s.buffer.duration, beat = 60 / lead.bpm;
    recut(pieces.map((x) => { if (x.song !== which) return x; const from = x.from * k, n = x.to * k - from; return { ...x, from, to: Math.min(from + (onBeat ? Math.max(Math.round(n / beat), 1) * beat : n), to.buffer.duration) }; }), songs.map((x, i) => (i === which ? to : x)));
  }
  const undoCut = () => { const last = past.at(-1); if (!last) return; setPast(past.slice(0, -1)); setCutting(last.cut); setSongs(last.songs); setDrops(last.drops); change({ lyrics: { ...ed.lyrics, times: last.times } }); if (last.cut && !last.cut.pieces.some((x) => x.id === held)) setHeld(null); };
  const hold = (id: number | null) => { setHeld(id); if (id !== null) setPick(null); };
  type Saved = { url: string; path: string; name: string; start: number | null };
  const [saving, setSaving] = useState<number | null>(null), cancel = useRef(false), [saved, setSaved] = useState<Saved[]>([]);
  async function save(withSong: boolean, which: number[]) {
    pause(); setError(""); setSaved([]); setSaving(0); cancel.current = false;
    try {
      for (const [done, i] of which.entries()) {
        const plan = plans[i], sound = withSong || ed.effects ? await mix(plan, withSong ? song : null, ed.effects) : null;
        const blob = await makeVideo({ film, plan, style: { vibe: ed.vibe, tune, mark, text: ed.text, photos: shots, cast: people, troupe }, audio: sound, progress: (x) => setSaving((done + x) / which.length), stopped: () => cancel.current }); if (!blob) break;
        const url = `/api/films/${film.id}/reels/${verse ? `lyrics-${ed.verse.style}` : chat ? `chat-${ed.chat.skin}` : cast ? ed.cast.open : ed.theme === "plain" ? ed.cut : ed.theme}-${ed.vibe}${ed.loop ? "-loop" : ""}${shots || solo ? `-${Math.round(plan.duration)}s` : ""}${of > 1 ? `-part${i + 1}of${of}` : ""}${withSong ? "" : "-no-song"}.mp4`, r = await fetch(url, { method: "PUT", body: blob }), d = await r.json(); if (!r.ok) throw new Error(d.error);
        setSaved((s) => [...s, { url, path: d.path, name: of > 1 ? `Part ${i + 1}` : "the reel", start: withSong || cutting ? null : plan.songStart }]);
      }
    } catch (e) { setError((e as Error).message); }
    setSaving(null);
  }
  const every = plans.map((_, i) => i);

  const stop = !solo && pick !== null && plan ? plan.stops[pick] ?? null : null, now = plan ? frameAt(plan, shown) : null, peaks = song ? song.energy : [];
  const move = (v: number) => pick !== null && change({ moved: { ...ed.moved, [slot]: { ...ed.moved[slot], [pick]: v } } });
  const say = (x: Partial<Words>) => change({ words: { ...ed.words, [slot]: { ...ed.words[slot], ...x } } }), ideas = verse ? VERSE_IDEAS : chat ? CHAT_IDEAS : cast ? CAST_IDEAS : shots ? PHOTO_IDEAS[ed.about] : SITE_IDEAS[ed.type];
  const fields = (a: number, b: number) => FIELDS.slice(a, b).map(([k, name]) => <label key={k}>{(shots || solo) && k === "link" ? "Your page" : name}<input value={ed.words[slot]?.[k] ?? ""} placeholder={auto[k] || (k === "link" ? "@yourpage" : "")} maxLength={70} onChange={(e) => change({ words: { ...ed.words, [slot]: { ...ed.words[slot], [k]: e.target.value } } })} /></label>);
  const riders = cast ? ridersIn(cast, ed.cast).length > 0 : false, dressed = cast ? outfitsIn(cast, ed.cast).length > 0 : false;
  const sheet = 20, act = (x: Partial<CastEdit>) => setEd((e) => ({ ...e, cast: { ...e.cast, ...x } })), adjust = (x: Partial<PhotoEdit>) => setEd((e) => ({ ...e, photo: { ...e.photo, ...x } })), cells = plan?.slides?.filter((s) => s.place >= 0);
  const timing = (s: number, change: (s: number) => void) => <label className="slide time"><span>Length<b>{s >= MINUTE ? "1 minute" : `${s} seconds`}</b></span><input type="range" min={Math.min(SHORTEST, s)} max={MINUTE} step={1} value={s} onDoubleClick={() => change(15)} onChange={(e) => change(+e.target.value)} aria-valuetext={s >= MINUTE ? "1 minute" : `${s} seconds`} /></label>;
  const knob = (k: "drift" | "length", name: string) => <label className="slide"><span>{name}<b>{Math.round(ed.photo[k] * 100)}</b></span><input type="range" min={0} max={1} step={.01} value={ed.photo[k]} onDoubleClick={() => adjust({ [k]: AS_SHOT[k] })} onChange={(e) => adjust({ [k]: +e.target.value })} /></label>;
  const readout = ([k]: Slider, v: number) => (k === "speed" ? `${v.toFixed(2)}x` : `${Math.round(v * 100)}`);
  const sliders = (list: Slider[]) => list.map((s) => <label key={s[0]} className="slide"><span>{s[1]}<b>{readout(s, tune[s[0]])}</b></span><input type="range" min={s[2]} max={s[3]} step={.01} value={tune[s[0]]} onDoubleClick={() => set({ [s[0]]: GENTLE[s[0]] })} onChange={(e) => set({ [s[0]]: +e.target.value })} /></label>);

  // On a phone the preview stays put and these switch what is under it. Wider screens show everything at once.
  const goTo = (i: number | null) => { setHeld(null); setPick(i); const s = plan?.stops[i ?? pick ?? 0]; if (s) { if (playing) pause(); const b = plan?.host?.list.find((b) => b.stop === (i ?? pick ?? 0)); seek(b ? Math.min(b.turn + .5, b.end - .1) : (s.start + s.end) / 2); } }, scenes = plan?.stops.length ?? 0;
  const goAct = (i: number | null) => { setHeld(null); setPick(i); const a = i !== null ? acts?.list[i] : null; if (a) { if (playing) pause(); seek(a.stunt ? a.stunt.at + (a.stunt.kind === "outfit" ? .5 : .04) : Math.min(Math.max(a.turn + .5, (a.start + a.end) / 2), a.end - .1)); } };
  // ---------- picking a line or a message ----------
  const board = plan?.board, pickCell = (i: number | null) => { setHeld(null); setPick(i); }, style = (x: Partial<VerseEdit>) => setEd((e) => ({ ...e, verse: { ...e.verse, ...x } })), talk = (x: Partial<ChatEdit>) => setEd((e) => ({ ...e, chat: { ...e.chat, ...x } }));
  const lit = board && pick !== null ? (board.kind === "verse" ? ((l) => l && Math.min(l.words.at(-1)!.at + .4, l.end - .2))(board.lines[pick]) : ((m) => m && (m.gone ? (m.from + m.at) / 2 : m.at + Math.max(.55, m.react ? plan.beat + .45 : 0)))(board.said.find((m) => m.nth === pick))) : undefined;
  // The preview shows whichever one is being changed.
  useEffect(() => { if (lit === undefined) return; if (playingRef.current) pause(); seek(lit); }, [lit, pick]);
  // Tapping words on the timeline goes to where they are edited.
  const onText = useRef((_: Text) => {}), pickText = useCallback((x: Text) => onText.current(x), []);
  onText.current = (x) => {
    if (playing) pause(); seek(Math.min(x.start + Math.min(.6, (x.end - x.start) * .7), plan!.duration - .05)); setHeld(null);
    if (x.role === "caption" && shots) { const n = Object.entries(ed.photo.each).find(([, o]) => o.say?.trim() === x.text)?.[0], i = (ed.photo.order ?? shots.map((_, i) => i)).indexOf(Number(n)); if (i >= 0) setPick(i); show("scenes"); } else if (board?.kind === "verse" && x.role === "lyric") { pickCell(board.lines.findIndex((l) => l.nth === x.nth)); show("scenes"); } else show(x.role === "lyric" ? "song" : "words");
  };
  const TABS = [["scenes", "Timeline"], ["words", "Words"], ["song", "Song and look"], ["save", "Save"]] as const;
  const head = useRef<HTMLElement>(null), show = (t: typeof tab) => { setTab(t); if (matchMedia("(max-width:900px)").matches) scrollTo(0, Math.min(scrollY, (head.current?.offsetTop ?? 0) + (head.current?.offsetHeight ?? 0))); };
  const toLyrics = () => { show("song"); setTimeout(() => { const d = document.getElementById("lyrics") as HTMLDetailsElement | null; if (d) { d.open = true; d.scrollIntoView({ block: "nearest" }); d.querySelector("textarea")?.focus(); } }); };
  return (
    <main className="edit" data-tab={tab}>
      <header className="top" ref={head}><Link href="/" className="mark">Dropcut</Link><span className="name">{film.title}</span>{film.notes.length > 0 && <span className="note">{film.notes.join(" ")}</span>}</header>

      <section className="side" aria-label="Cut and words">
        {verse ? <fieldset className="cuts"><legend>Style</legend>{VERSE_STYLES.map((s) => <label key={s.id}><input type="radio" name="cut" checked={ed.verse.style === s.id} onChange={() => style({ style: s.id })} /><span><b>{s.name}</b>{s.about}</span></label>)}</fieldset>
        : chat ? <fieldset className="cuts"><legend>Style</legend>{(Object.keys(SKINS) as SkinId[]).map((id) => <label key={id}><input type="radio" name="cut" checked={ed.chat.skin === id} onChange={() => talk({ skin: id })} /><span><b>{SKINS[id].name}</b>{SKINS[id].about}</span></label>)}</fieldset>
        : cast ? <fieldset className="cuts"><legend>Opening style</legend>{OPENS.map((c) => <label key={c.id}><input type="radio" name="cut" checked={ed.cast.open === c.id} onChange={() => { act({ open: c.id }); open(0); at.current = 0; }} /><span><b>{c.name}</b>{c.about}</span></label>)}</fieldset> : <fieldset className="cuts"><legend>{shots ? "Opening style" : "Cut"}</legend>{ed.theme !== "plain" && <p className="hint">Your theme has its own opening and ending. {shots ? "This only picks the suggested words." : "This sets the pace and the suggested words."}</p>}{(shots ? PHOTO_CUTS : CUTS).map((c) => <label key={c.id}><input type="radio" name="cut" checked={ed.cut === c.id} onChange={() => { change({ cut: c.id }); open(0); at.current = 0; }} /><span><b>{c.name}</b>{c.about}</span></label>)}</fieldset>}
        {cast && <fieldset className="vibes"><legend>Transition</legend>{([["auto", "Mixed for you"], ...SCENE_CHANGES] as [CastEdit["change"], string][]).map(([id, name]) => <label key={id}><input type="radio" name="change" checked={ed.cast.change === id} onChange={() => { act({ change: id }); const a = acts?.list[1]; if (a && !playing) { seek(Math.max(a.start - .8, 0)); void play(); } }} /><span>{name}</span></label>)}</fieldset>}
        {cast && <fieldset className="vibes"><legend>Story</legend>{([["auto", "Mixed for you"], ["off", "New scenes"], ["on", "One long ride"]] as [CastEdit["ride"], string][]).map(([id, name]) => <label key={id}><input type="radio" name="ride" disabled={id === "on" && !riders} checked={(ed.cast.ride === "on" && !riders ? "auto" : ed.cast.ride) === id} onChange={() => { act({ ride: id }); setPick(null); if (plan && !playing) { seek(plan.drop); void play(); } }} /><span>{name}</span></label>)}<p className="hint">{!riders ? "For the long ride, add a picture on a bike, a scooter or a skateboard." : acts?.ride ? "One road the whole way, with no cuts. The places follow the words." : "The long ride goes from the city to the beach to space with no cuts."}</p></fieldset>}
        {cast && <fieldset className="vibes"><legend>Tricks</legend>{([["wordplay", "Plays with the words"], ["frame", "Breaks the frame"], ["outfit", "Changes clothes"]] as ["wordplay" | "frame" | "outfit", string][]).map(([id, name]) => <label key={id}><input type="checkbox" disabled={id === "outfit" && !dressed} checked={ed.cast[id] && (id !== "outfit" || dressed)} onChange={(e) => act({ [id]: e.target.checked })} /><span>{name}</span></label>)}<p className="hint">{!dressed ? "To change clothes, add the same pose in a jacket or another outfit. " : ""}These turn up where they suit the song. Pick a scene to choose its trick yourself.</p></fieldset>}
        {shots && <fieldset className="vibes"><legend>Transition</legend>{([["auto", "Mixed for you"], ...CHANGES] as [PhotoEdit["change"], string][]).map(([id, name]) => <label key={id}><input type="radio" name="change" checked={ed.photo.change === id} onChange={() => { adjust({ change: id }); const s = plan?.slides?.filter((x) => x.place >= 0)[1]; if (s && id !== "auto" && !playing) seek(s.start); }} /><span>{name}</span></label>)}</fieldset>}
        <div className="words">
          {chat ? <><label>Name at the top<input value={ed.chat.title} maxLength={40} placeholder={titleOf({ ...ed.chat, title: "" })} onChange={(e) => talk({ title: e.target.value })} /></label>
            <label className="slide"><span>How fast they text<b>{Math.round(ed.chat.pace * 100)}</b></span><input type="range" min={0} max={1} step={.05} value={ed.chat.pace} onDoubleClick={() => talk({ pace: AS_CHAT.pace })} onChange={(e) => talk({ pace: +e.target.value })} /></label>
            <label className="check together"><input type="checkbox" checked={ed.chat.typing} onChange={(e) => talk({ typing: e.target.checked })} />Show them typing</label><label className="check together"><input type="checkbox" checked={ed.chat.seen} onChange={(e) => talk({ seen: e.target.checked })} />Show &ldquo;Seen&rdquo;</label></>
          : cast || verse ? <><label>Reel length<select value={ed.cast.seconds} onChange={(e) => act({ seconds: Number(e.target.value) })}>{[...new Set<number>([...CAST_LENGTHS, ed.cast.seconds])].sort((a, b) => a - b).map((length) => <option key={length} value={length}>{length === 60 ? "1 minute" : `${length} seconds`}</option>)}</select></label>
            {verse && <label>How the lines move<select value={ed.verse.move} onChange={(e) => style({ move: e.target.value as VerseEdit["move"] })}><option value="auto">Mixed for you</option>{MOVES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>}
            {cast && <label>Lyrics appear<select value={ed.cast.words} onChange={(e) => act({ words: e.target.value as CastEdit["words"] })}><option value="world">In the scene, behind them</option><option value="front">On top of the picture</option></select></label>}</>
          : shots ? <>{timing(ed.photo.seconds, (seconds) => adjust({ seconds }))}
            {shots.length >= MANY && <label className="check together"><input type="checkbox" checked={ed.photo.together} onChange={(e) => adjust({ together: e.target.checked })} />Show some photos together</label>}
            <label>Photos of<select value={ed.about} onChange={(e) => { change({ about: e.target.value as PhotoType }); open(0); }}>{PHOTO_TYPES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label></>
          : <label>Site is about<select value={ed.type} onChange={(e) => { change({ type: e.target.value as SiteType }); open(0); }}>{SITE_TYPES.map((t) => <option key={t} value={t}>{SITE_NAMES[t]}</option>)}</select></label>}
          {!solo && mostParts(film.frames) > 1 && <label>Number of reels<select value={ed.parts} onChange={(e) => { change({ parts: +e.target.value }); open(0); }}><option value={0}>Automatic ({wanted})</option>{Array.from({ length: mostParts(film.frames) }, (_, i) => <option key={i} value={i + 1}>{i ? `${i + 1} parts` : "1 reel"}{i + 1 < wanted ? ", faster" : ""}</option>)}</select></label>}
          {!solo && !shots && <HostPanel edit={ed.host} change={(x) => change({ host: { ...ed.host, ...x } })} folk={folk} who={who} labels={labels} />}
          <label className="check switch"><input type="checkbox" checked={ed.starts} onChange={(e) => { change({ starts: e.target.checked }); touched.current = false; }} />Opening</label>
          {ed.starts ? <>{fields(0, 2)}<IdeaList name="Ideas for the opening" lines={ideas.openings} chosen={`${words.first}|${words.second}`} pick={([first, second]) => { say({ first, second }); if (playing) pause(); if (plan && plan.drop > .3) seek(plan.drop * .42); }} /><details><summary>Style the opening</summary><TextStyle back={backdrop(PLAIN, ed.type, ed.cut)} value={ed.text.opening} change={(x) => change({ text: { ...ed.text, opening: { ...ed.text.opening, ...x } } })} /></details></> : <p className="hint">No opening. The reel starts straight on {chat ? "the first message" : solo ? "the first line" : shots ? "the first photo" : "the site"}.</p>}
          {shots && Object.values(ed.photo.each).some((o) => o.say) && <details id="photo-words"><summary>Style the words on photos</summary>
            <label className="pickone">How they appear<select value={ed.photo.how} onChange={(e) => adjust({ how: e.target.value as Singing })}>{SINGING.map(([id, name]) => <option key={id} value={id}>{id === "fill" ? "Fill in word by word" : name}</option>)}</select></label>
            {photo !== undefined && one?.say && <label className="check"><input type="checkbox" checked={!!one.look} onChange={(e) => adjust({ each: { ...ed.photo.each, [photo]: { ...one, look: e.target.checked ? ed.text.captions : undefined } } })} />Style only the photo I picked</label>}
            <TextStyle back={null} value={one?.look ?? ed.text.captions} change={(x) => (one?.look && photo !== undefined ? adjust({ each: { ...ed.photo.each, [photo]: { ...one, look: { ...one.look, ...x } } } }) : change({ text: { ...ed.text, captions: { ...ed.text.captions, ...x } } }))} /></details>}
          <label className="check switch"><input type="checkbox" checked={ed.ends} onChange={(e) => change({ ends: e.target.checked })} />Ending</label>
          {ed.ends ? <>{fields(2, 4)}<IdeaList name="Ideas for the ending" lines={ideas.endings.map((x) => [x])} chosen={words.ending} pick={([ending]) => { say({ ending }); if (playing) pause(); if (plan) seek(Math.min(plan.endingAt + 1.2, plan.duration - .15)); }} /><details><summary>Style the ending</summary><TextStyle back={backdrop(PLAIN, ed.type, ed.cut)} value={ed.text.ending} change={(x) => change({ text: { ...ed.text, ending: { ...ed.text.ending, ...x } } })} /></details></> : <p className="hint">No ending. The reel finishes on the last {chat ? "message" : verse ? "line" : shots ? "photo" : "scene"}.</p>}
          <label className="check loop"><input type="checkbox" checked={ed.loop} onChange={(e) => change({ loop: e.target.checked })} />Loop with no visible join</label>
          {ed.loop && <p className="hint">{drawn ? "The ending fades into your first words, and the song stays on the beat." : cast && ed.cast.open !== "lights" ? "They end up back in the frame exactly as they began, and the song stays on the beat." : "The last scene carries on under your first words, and the song stays on the beat."}</p>}
        </div>
      </section>

      <section className="stage" aria-label="Preview">
        <nav className="tabs" aria-label="Editor sections">{TABS.map(([id, name]) => <button key={id} aria-pressed={tab === id} onClick={() => show(id)}>{name}</button>)}</nav>
        {of > 1 && <div className="parts" role="group" aria-label="Parts">{every.map((i) => <button key={i} aria-pressed={i === part} onClick={() => open(i)}>Part {i + 1}</button>)}</div>}
        <div className="screen"><canvas ref={canvas} {...grip} className={spoke ? "grab" : undefined} aria-label={spoke ? "Reel preview. Drag the words to move them." : "Reel preview"} />{guide && <div className="guide" aria-hidden="true"><i>Instagram covers this</i><i>Instagram covers this</i><i /></div>}</div>
        <div className="run"><button className="plain" onClick={() => toggle.current()} disabled={!plan}>{playing ? "Pause" : "Play"}</button><span>{clock(shown)} of {clock(plan?.duration ?? 0)}</span><label className="check"><input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} />Show what Instagram covers</label></div>
      </section>

      <section className="right" aria-label="Song, look and saving">
        <div className="side">
        <div className="song">
          <h2>Song</h2>
          <p className="track">{reading ? "Listening for the beat" : song?.name}{song && !reading && <span>{Math.round(song.bpm)} BPM</span>}</p>
          {song && <div className="wave"><svg viewBox={`0 0 ${peaks.length} 100`} preserveAspectRatio="none" aria-hidden="true"><path d={`M0 100${peaks.map((p, i) => `L${i} ${100 - p * 92}`).join("")}L${peaks.length} 100Z`} /></svg>{cutting && startsOf(pieces).slice(1).map((t) => <u key={t} style={{ left: `${t / song.buffer.duration * 100}%` }} />)}{plan && <s style={{ left: `${Math.max(plan.songStart, 0) / song.buffer.duration * 100}%`, width: `${(Math.min(plan.songStart + plan.duration, song.buffer.duration) - Math.max(plan.songStart, 0)) / song.buffer.duration * 100}%` }} />}<i style={{ left: `${dropAt * ENERGY_RATE / peaks.length * 100}%` }} /><input type="range" min={0} max={song.buffer.duration} step={.1} value={dropAt} onChange={(e) => setDrop(+e.target.value)} aria-label="Where the song drops" aria-valuetext={clock(dropAt)} /></div>}
          {song && <p className="hint">{of > 1 ? `Part ${part + 1}` : chat ? "The chat" : verse ? "The first line" : cast ? "The first scene" : shots ? "The first photo" : "The world"} opens at {clock(dropAt)}. Drag the red line to move it.{plan && (song.buffer.duration < plan.duration ? ` The song is only ${clock(song.buffer.duration)} long, so the end of the reel is quiet. Pick a shorter length, or repeat a piece of the song on the timeline.` : ` The reel uses the shaded part, ${clock(plan.songStart)} to ${clock(plan.songStart + plan.duration)}.`)}</p>}
          {missingSong && <p className="hint" role="status">The original song is unavailable in this browser. Select the original audio or video to restore it, or choose the built-in track.</p>}
          {missingSong && <button className="plain" disabled={reading} onClick={() => void useBuiltIn()}>Use built-in track</button>}
          <label className="plain file">{missingSong ? "Select song file" : "Use your own song"}<input disabled={reading} type="file" accept="audio/*,video/*,.mov,.mkv" title="A song, or a video to take the sound from" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {plan && song && <button className="plain" onClick={() => { hold(toSource(pieces, Math.max(shown + origin, 0)).id); show("scenes"); }}>Cut or trim the song</button>}
          <label className="check"><input type="checkbox" checked={ed.effects} onChange={(e) => change({ effects: e.target.checked })} />Add hits and whooshes</label>
        </div>
        <fieldset className="vibes"><legend>Look</legend>{VIBES.map((v) => <label key={v.id} title={v.about}><input type="radio" name="vibe" checked={ed.vibe === v.id} onChange={() => change({ vibe: v.id })} /><span>{(shots || solo) && v.id === "clean" ? "Untouched" : v.name}</span></label>)}</fieldset>
        {!solo && <fieldset className="vibes"><legend>Theme</legend>{THEMES.map((x) => <label key={x.id} title={x.about}><input type="radio" name="theme" checked={ed.theme === x.id} onChange={() => { change({ theme: x.id, vibe: x.id === "plain" ? "cinema" : THEME[x.id].vibe }); touched.current = false; }} /><span>{x.name}</span></label>)}</fieldset>}
        {!chat && <details id="lyrics" open={solo ? true : undefined}><summary>Lyrics on the beat</summary>{plan && song && <>{vocals.status && <p role="status" className="hint">{vocals.status}</p>}{(cast || verse) && !ed.lyrics.times.length && ed.lyrics.text.trim() && <label className="check"><input type="checkbox" checked={ed.cast.first == null} onChange={e => act({ first: e.target.checked ? null : 0 })} />Auto-sync to vocals</label>}<LyricsPanel bare={verse} matched={!!vocals.match || !!vocals.pending} value={ed.lyrics} change={(x) => change({ lyrics: { ...ed.lyrics, ...x } })} times={cast || verse ? lineTimes(sungFrom(synced, ed.cast), plan, song, LINE) : lineTimes(ed.lyrics, plan, song)} first={cast || verse ? Math.min(firstSung(sungFrom(synced, ed.cast).times), Math.max(lineTimes(ed.lyrics, plan, song).length - 1, 0)) : 0} start={() => { seek(Math.max(plan.drop - 2, 0)); void play(); }} now={() => playingRef.current && audio.current?.node ? Math.max(audio.current.start, audibleTime(audio.current.ctx) - audio.current.from) + plan.songStart : NaN} stop={pause} jump={(x) => { if (playing) pause(); seek(Math.min(Math.max(x - plan.songStart, 0), plan.duration - .1)); }} />
          {ed.lyrics.text.trim() && <details><summary>Style the lyrics</summary><TextStyle back={null} value={ed.text.lyrics} change={(x) => change({ text: { ...ed.text, lyrics: { ...ed.text.lyrics, ...x } } })} /></details>}</>}</details>}
        <details><summary>Page name</summary><div className="group">
          <input value={mark.name} maxLength={40} placeholder="@yourpage" onChange={(e) => setMark({ ...mark, name: e.target.value })} aria-label="Page name shown on the reel" spellCheck={false} />
          <div className="two"><label className="check"><input type="radio" name="mark" checked={mark.mode === "float"} onChange={() => setMark({ ...mark, mode: "float" })} />Floats around</label><label className="check"><input type="radio" name="mark" checked={mark.mode === "still"} onChange={() => setMark({ ...mark, mode: "still" })} />Stays still</label></div>
          <label className="slide"><span>Strength<b>{Math.round(mark.strength * 100)}</b></span><input type="range" min={0} max={1} step={.01} value={mark.strength} onChange={(e) => setMark({ ...mark, strength: +e.target.value })} /></label>
        </div></details>
        {!chat && <details><summary>{verse ? "Movement" : cast ? "Acting" : shots ? "Movement" : "Scroll and camera"}</summary><div className="group">{verse ? <label className="slide"><span>How much the words move<b>{Math.round(ed.verse.energy * 100)}</b></span><input type="range" min={0} max={1.4} step={.01} value={ed.verse.energy} onDoubleClick={() => style({ energy: AS_VERSE.energy })} onChange={(e) => style({ energy: +e.target.value })} /></label> : cast ? <><label className="slide"><span>How much they move<b>{Math.round(ed.cast.energy * 100)}</b></span><input type="range" min={0} max={1.4} step={.01} value={ed.cast.energy} onDoubleClick={() => act({ energy: AS_CAST.energy })} onChange={(e) => act({ energy: +e.target.value })} /></label><label className="check"><input type="checkbox" checked={ed.cast.lips} onChange={(e) => act({ lips: e.target.checked })} />Mouth moves with the words</label>{sliders(MOTION.filter(([k]) => k === "hand"))}</> : shots ? <>{knob("drift", "Drift across photos")}{knob("length", "Transition length")}{sliders(MOTION.filter(([k]) => k === "hand" || k === "blur"))}</> : <>{sliders(MOTION)}<label className="check"><input type="checkbox" checked={tune.bar} onChange={(e) => set({ bar: e.target.checked })} />Show a scroll bar</label></>}</div></details>}
        <details><summary>Light and beat</summary><div className="group">{sliders(LIGHT)}</div></details>
        <button className="reset" onClick={() => { change({ cast: { ...AS_CAST, open: ed.cast.open, seconds: ed.cast.seconds, does: ed.cast.does, face: ed.cast.face }, verse: { ...AS_VERSE, style: ed.verse.style }, chat: { ...AS_CHAT, skin: ed.chat.skin, title: ed.chat.title, msgs: ed.chat.msgs }, host: { ...AS_HOST, on: ed.host.on, who: ed.host.who }, photo: { ...AS_SHOT, seconds: ed.photo.seconds, each: Object.fromEntries(Object.entries(ed.photo.each).flatMap(([n, o]) => (o.say ? [[n, { say: o.say }]] : []))) }, tune: GENTLE, text: FRESH, theme: "plain", loop: false, starts: true, ends: true, parts: 0, words: { ...ed.words, [slot]: {} }, moved: { ...ed.moved, [slot]: {} } }); setDrops({}); open(0); }}>Go back to the automatic edit</button>
        </div>
        <div className="save">
          {vocals.pending && <p className="hint" role="status">Syncing lyrics before export…</p>}
          {saving !== null ? <><progress value={saving} max={1} aria-label="Saving" /><button className="plain" onClick={() => { cancel.current = true; }}>Cancel, {Math.round(saving * 100)}% saved</button></>
            : of > 1 ? <><button className="go" disabled={!plan || vocals.pending} onClick={() => save(true, every)}>Save all {of} parts</button><button className="plain" disabled={!plan || vocals.pending} onClick={() => save(true, [part])}>Save part {part + 1} only</button><button className="plain" disabled={!plan || vocals.pending} onClick={() => save(false, every)}>Save all without the song</button></>
            : <><button className="go" disabled={!plan || vocals.pending} onClick={() => save(true, [0])}>Save reel</button><button className="plain" disabled={!plan || vocals.pending} onClick={() => save(false, [0])}>Save without the song</button></>}
          {saved.length > 0 && <div className="hint" role="status">{saved.map((s) => <p key={s.url}><a href={s.url} download>Download {s.name}</a>{s.start !== null && `. In Instagram, start the song at ${clock(s.start)}.`}</p>)}<p>Saved in {saved[0].path.replace(/[\\/][^\\/]+$/, "")}</p></div>}
          {error && <p className="bad" role="alert">{error}</p>}
        </div>
      </section>

      {plan && <section className="bench" aria-label="Timeline">
        {base && song && <Timeline plan={plan} origin={origin} songs={songs} addSongs={addSongs} reading={reading} pieces={pieces} edit={recut} undo={past.length ? undoCut : null} onBeat={onBeat} setOnBeat={setOnBeat} held={held} hold={hold} shown={shown} playing={playing} seek={seek} topic={film.drawn ?? (cast ? "cast" : shots ? ed.about : ed.type)} pickText={pickText}
          scenes={<>
            {plan.drop > 0 && <div className="black" style={{ flexGrow: plan.drop }}><span>{ed.starts && `${words.first} ${words.second}`}</span></div>}
            {board?.kind === "verse" ? (board.lines.length ? board.lines : [null]).map((l, i, all) => { const until = all[i + 1]?.start ?? plan.endingAt, start = i ? l!.start : plan.drop; return l ? <button key={l.nth} className={`cell worded${pick === i ? " picked" : ""}`} style={{ flexGrow: until - start, background: swatch(board, l).back, color: swatch(board, l).ink }} aria-label={`${l.text}, ${clock(l.start)}`} aria-pressed={pick === i} onClick={() => pickCell(pick === i ? null : i)}><b>{l.text}</b></button> : <div key="none" className="cell" style={{ flexGrow: until - start }} />; })
            : board ? board.said.map((m, i, all) => <button key={m.nth} className={`cell worded ${m.who}${pick === m.nth ? " picked" : ""}`} style={{ flexGrow: Math.max((all[i + 1]?.at ?? plan.endingAt) - (i ? m.at : plan.drop), .01) }} aria-label={`${m.text}, ${clock(m.at)}`} aria-pressed={pick === m.nth} onClick={() => pickCell(pick === m.nth ? null : m.nth)}><b>{m.text}</b></button>)
            : acts ? acts.list.map((a, i) => <button key={i} className={`cell role${pick === i ? " picked" : ""}${i && a.into !== "cut" ? " via" : ""}`} data-place={a.place} data-trick={a.stunt ? `${a.stunt.kind} ${a.stunt.at.toFixed(2)}` : undefined} title={TRICKS.find(([k]) => k === a.stunt?.kind)?.[1]} style={{ flexGrow: a.end - a.start }} aria-label={`${a.line || "Scene"}, ${PLACE_NAMES[a.place]}, ${clock(a.start)}`} aria-pressed={pick === i} onClick={() => goAct(pick === i ? null : i)}><img src={poseThumb(film.id, a.pose)} alt="" draggable={false} /></button>)
            : cells ? cells.map((s, i) => <button key={i} className={`cell${holds(s, pick) ? " picked" : ""}${i && s.change !== "cut" ? " via" : ""}`} style={{ flexGrow: Math.min(s.end, plan.endingAt) - Math.max(s.start, plan.drop), backgroundImage: `url("${thumbUrl(film.id, s.group ? s.group.photos[0] : s.photo)}")` }} aria-label={s.group ? `${s.group.photos.length} photos together, ${clock(s.start)}` : `Photo ${s.place + 1}, ${clock(s.start)}`} aria-pressed={holds(s, pick)} onClick={() => { setHeld(null); setPick(s.place); if (playing) pause(); seek((Math.max(s.start, plan.drop) + Math.min(s.end, plan.endingAt)) / 2); }}>{s.group && <span>{s.group.photos.length} photos</span>}</button>)
            : (plan.stops.length ? plan.stops : Array.from({ length: 10 }, (_, i) => { const n = (plan.endingAt - plan.drop) / 10, start = plan.drop + i * n; return { start, end: start + n }; })).map((s, i, all) => {
              const until = all[i + 1]?.start ?? plan.endingAt, many = Math.max(1, Math.round((until - s.start) / 1.1)), strip = <Tiles id={film.id} at={Array.from({ length: many }, (_, k) => Math.round(frameAt(plan, s.start + (until - s.start) * (k + .5) / many)?.frame ?? 0)).join(",")} />, style = { flexGrow: until - s.start };
              return plan.stops.length ? <button key={i} className={pick === i ? "cell picked" : "cell"} style={style} aria-label={`Scene ${i + 1}`} aria-pressed={pick === i} onClick={() => goTo(pick === i ? null : i)}>{strip}{who && plan.host && ((b) => b && b.pose >= 0 && <img className="visitor" src={poseThumb(who.id, b.pose)} alt="" draggable={false} />)(plan.host.list.find((b) => b.stop === i))}</button> : <div key={i} className="cell" style={style}>{strip}</div>;
            })}
            <div className="black" style={{ flexGrow: plan.duration - plan.endingAt }}><span>{ed.ends && words.ending}</span></div>
          </>} />}
        {base && pieces.some((x) => x.id === held) ? <PiecePanel key={held} piece={pieces.find((x) => x.id === held)!} pieces={pieces} songs={songs} reading={reading} swap={(f) => void addSongs(f, pieces.find((x) => x.id === held))} match={(on) => void match(pieces.find((x) => x.id === held)!.song, on)} onBeat={onBeat} index={pieces.findIndex((x) => x.id === held)} of={pieces.length} done={() => setHeld(null)} change={(x) => recut(pieces.map((q) => (q.id === x.id ? x : q)))} listen={() => { const i = pieces.findIndex((x) => x.id === held); seek(Math.min(Math.max(startsOf(pieces)[i] - origin - .8, 0), plan.duration - 1)); if (!playing) void play(); }} />
        : <>        {verse ? <VersePanel edit={ed.verse} change={style} lines={board?.kind === "verse" ? board.lines : []} lyrics={synced} pick={pick} setPick={pickCell} first={Math.min(firstSung(sungFrom(synced, ed.cast).times), 149)} begin={act} write={toLyrics} />
        : chat ? <ChatPanel edit={ed.chat} change={talk} pick={pick} setPick={pickCell} fits={board?.kind === "chat" ? board.said.length : 0} />
        : cast ? <CastPanel ride={!!acts?.ride} show={(i) => { const a = acts?.list[i]; if (a && !playing) { seek(Math.max(a.start - .3, 0)); void play(); } }} film={film} edit={ed.cast} change={act} acts={acts?.list ?? []} lyrics={synced} pick={pick} setPick={goAct} grown={grown} say={setError} write={toLyrics} /> : shots ? <Tray style={() => { setTab("words"); setTimeout(() => { const d = document.getElementById("photo-words") as HTMLDetailsElement | null; if (d) { d.open = true; d.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); d.querySelector("summary")?.focus({ preventScroll: true }); } }); }} film={film} edit={ed.photo} change={adjust} pick={pick} setPick={(i) => { setHeld(null); setPick(i); const s = i !== null && cells?.find((s) => holds(s, i)); if (s) { if (playing) pause(); seek((Math.max(s.start, plan.drop) + Math.min(s.end, plan.endingAt)) / 2); } }} grown={grown} shapes={shapes} grouped={!!cells?.find((s) => holds(s, pick))?.group} left={(plan as Plan & { left?: number }).left ?? 0} say={setError} /> : <>
        <div className="sheet">
          {Array.from({ length: sheet }, (_, i) => <img key={i} src={thumbUrl(film.id, Math.round(i / (sheet - 1) * (film.frames - 1)))} alt="" decoding="async" />)}
          {of > 1 && <><i className="off" style={{ left: 0, width: `${parts[part].from / film.frames * 100}%` }} /><i className="off" style={{ right: 0, width: `${(1 - (parts[part].to + 1) / film.frames) * 100}%` }} /></>}
          {stop && <i className="ring" style={{ left: `${stop.from / film.frames * 100}%`, width: `${(stop.to - stop.from) / film.frames * 100}%` }} />}
          {now && !stop && <i className="here" style={{ left: `${now.frame / film.frames * 100}%` }} />}
          {stop && <input type="range" min={0} max={film.frames - 1} step={3} value={(stop.from + stop.to) / 2} onChange={(e) => move(+e.target.value - (stop.to - stop.from) / 2)} aria-label={`Where scene ${pick! + 1} slows down`} />}
        </div>
        {who && plan.host && pick !== null && stop && <HostPicks who={who} labels={labels} beat={plan.host.list.find((b) => b.stop === pick)} own={ed.host.each[slot]?.[pick]} set={(n) => { const here = { ...ed.host.each[slot] }; if (n === undefined) delete here[pick]; else here[pick] = n; change({ host: { ...ed.host, each: { ...ed.host.each, [slot]: here } } }); }} />}
        {scenes > 1 && <div className="step"><button className="plain" disabled={pick === 0} onClick={() => goTo(pick === null ? 0 : pick - 1)}>Previous scene</button><button className="plain" disabled={pick === scenes - 1} onClick={() => goTo(pick === null ? 0 : pick + 1)}>Next scene</button></div>}
        <p className="hint">{stop ? "Drag along the film to slow down somewhere else." : plan.stops.length ? "The scroll never cuts. Pick a scene to change where it slows down" + (who ? " and what your character does." : ".") : "This cut scrolls at an even pace."}</p></>}</>}
      </section>}
    </main>
  );
}
