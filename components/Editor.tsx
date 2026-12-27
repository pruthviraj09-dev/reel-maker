"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { frameAt, type Plan } from "@/lib/director";
import { CUTS, SITE_NAMES, wordsFor, type CutId, type Words } from "@/lib/hooks";
import { mix } from "@/lib/mix";
import { mostParts, series, split, wantedParts, wordsForPart } from "@/lib/parts";
import { Frames, framesFor, Renderer, VIBES, type VibeId } from "@/lib/render";
import { makeVideo } from "@/lib/save";
import { backdrop, loadFonts, PLAIN, type Letterings } from "@/lib/lettering";
import { TextStyle } from "./TextStyle";
import { GENTLE, LIGHT, MOTION, NO_MARK, type PageMark, type Slider, type Tune } from "@/lib/tune";
import { builtIn, ENERGY_RATE, readSong, type Song } from "@/lib/song";
import { frameUrl, thumbUrl, SITE_TYPES, type Film, type SiteType } from "@/lib/types";

type Edits = { cut: CutId; type: SiteType; vibe: VibeId; effects: boolean; starts: boolean; ends: boolean; text: Letterings; tune: Tune; parts: number; words: Record<string, Partial<Words>>; moved: Record<string, Record<number, number>> };
const clock = (s: number) => `${Math.floor(Math.max(s, 0) / 60)}:${(Math.max(s, 0) % 60).toFixed(1).padStart(4, "0")}`;
const FIELDS: [keyof Words, string][] = [["first", "First line"], ["second", "Second line"], ["ending", "Last line"], ["link", "Link"]];

export function Editor({ film }: { film: Film }) {
  const key = `dropcut3:${film.id}`;
  const [ed, setEd] = useState<Edits>(() => { const base: Edits = { cut: "place", type: film.type, vibe: "cinema", effects: true, starts: true, ends: true, text: { opening: PLAIN, ending: PLAIN }, tune: GENTLE, parts: 0, words: {}, moved: {} }; try { const kept = JSON.parse(localStorage.getItem(key) ?? "{}"); return { ...base, ...kept, tune: { ...GENTLE, ...kept.tune }, text: { opening: { ...PLAIN, ...kept.text?.opening }, ending: { ...PLAIN, ...kept.text?.ending } } }; } catch { return base; } });
  const change = (x: Partial<Edits>) => setEd((e) => ({ ...e, ...x }));
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(ed)); } catch { /* storage is full or off */ } }, [ed, key]);

  const set = (x: Partial<Tune>) => setEd((e) => ({ ...e, tune: { ...e.tune, ...x } })), { tune } = ed;
  // The page name belongs to the person, not to one film, so every film shares it.
  const [mark, setMark] = useState<PageMark>(() => { try { return { ...NO_MARK, ...JSON.parse(localStorage.getItem("dropcut:page") ?? "{}") }; } catch { return NO_MARK; } }), [guide, setGuide] = useState(false);
  useEffect(() => { try { localStorage.setItem("dropcut:page", JSON.stringify(mark)); } catch { /* storage is full or off */ } }, [mark]);

  const [song, setSong] = useState<Song | null>(null), [error, setError] = useState(""), [reading, setReading] = useState(true), [pick, setPick] = useState<number | null>(null);
  useEffect(() => { builtIn().then(setSong, (e) => setError(e.message)).finally(() => setReading(false)); }, []);
  // ---------- one reel, or several ----------
  const wanted = wantedParts(film.frames, ed.type, ed.cut, tune.speed), of = Math.min(ed.parts || wanted, mostParts(film.frames)), [chosen, setPart] = useState(0), part = Math.min(chosen, of - 1), [drops, setDrops] = useState<Record<number, number>>({});
  const parts = useMemo(() => split(film, of), [film, of]), slotOf = (i: number) => (of > 1 ? `${ed.type}:${ed.cut}:${i + 1}/${of}` : `${ed.type}:${ed.cut}`), slot = slotOf(part);
  const autoOf = (i: number) => wordsForPart(wordsFor(ed.type, ed.cut, film.url, film.title), ed.cut, i, of), auto = autoOf(part);
  // Anything left blank is filled in for them.
  const wordsOf = (i: number) => ({ ...autoOf(i), ...Object.fromEntries(Object.entries(ed.words[slotOf(i)] ?? {}).filter(([, v]) => v?.trim())) }) as Words, words = wordsOf(part);
  const plans = useMemo(() => (song ? series({ ...film, type: ed.type }, song, ed.cut, parts, { speed: tune.speed, linger: tune.linger, hand: tune.hand }, (i) => ({ ...wordsOf(i), ...(ed.starts ? {} : { first: "", second: "" }), ...(ed.ends ? {} : { ending: "", link: "" }) }), (i) => ed.moved[slotOf(i)] ?? {}, drops) : []), [film, song, ed.type, ed.cut, ed.words, ed.starts, ed.ends, ed.moved, parts, drops, tune.speed, tune.linger, tune.hand]);
  const plan: Plan | null = plans[part] ?? null, dropAt = plan ? plan.songStart + plan.drop : 0;
  const open = (i: number) => { setPart(i); setPick(null); pause(); touched.current = false; };

  // ---------- playing ----------
  const canvas = useRef<HTMLCanvasElement>(null), at = useRef(0), touched = useRef(false), live = useRef({ plan, style: { vibe: ed.vibe, tune, mark, text: ed.text } }); live.current = { plan, style: { vibe: ed.vibe, tune, mark, text: ed.text } };
  const audio = useRef<{ ctx: AudioContext; node: AudioBufferSourceNode | null; from: number; buffer: AudioBuffer | null } | null>(null);
  const [playing, setPlaying] = useState(false), playingRef = useRef(false), [shown, setShown] = useState(0);
  const quiet = () => { const a = audio.current; if (a?.node) { a.node.onended = null; try { a.node.stop(); } catch { /* already ended */ } a.node = null; } };
  function sound(t: number) { const a = audio.current; if (!a) return; quiet(); a.from = a.ctx.currentTime - t; if (a.buffer && t < a.buffer.duration) { a.node = a.ctx.createBufferSource(); a.node.buffer = a.buffer; a.node.connect(a.ctx.destination); a.node.start(0, t); } }
  function pause() { quiet(); playingRef.current = false; setPlaying(false); }
  async function play() {
    if (!plan) return; const a = (audio.current ??= { ctx: new AudioContext({ sampleRate: 48_000 }), node: null, from: 0, buffer: null });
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
    let r: Renderer, id = 0, last = ""; const frames = new Frames((n) => frameUrl(film.id, n), film.frames, 540, 90);
    try { r = new Renderer(canvas.current!, 540, 960); } catch (e) { setError((e as Error).message); return; }
    let ready = false; void loadFonts().then(() => { ready = true; });
    const tick = () => {
      id = requestAnimationFrame(tick); const { plan, style } = live.current; if (!plan || !ready) return;
      if (playingRef.current && audio.current) { at.current = audio.current.ctx.currentTime - audio.current.from; if (at.current >= plan.duration) { at.current = 0; sound(0); } setShown(at.current); }
      const t = at.current; if (frames.waiting < 10) for (let j = 0; j < 20; j++) for (const n of framesFor(plan, t + j / 30, 3, style.tune.blur)) if (frames.waiting < 14) frames.want(n).catch(() => {});
      const need = framesFor(plan, t, 3, style.tune.blur), have = need.every((n) => frames.get(n)), sign = `${t}|${JSON.stringify(style)}|${have}`;
      if (sign === last && last && lastPlan === plan) return; last = sign; lastPlan = plan; r.draw(plan, style, t, (n) => frames.near(n), 3);
    }; let lastPlan: unknown = null; tick();
    return () => { cancelAnimationFrame(id); frames.close(); r.dispose(); quiet(); playingRef.current = false; };
  }, [film]);
  useEffect(() => () => { void audio.current?.ctx.close(); audio.current = null; }, []);
  const toggle = useRef(() => {}); toggle.current = () => (playing ? pause() : void play());
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.code === "Space" && !(e.target as HTMLElement).closest("input,button,select,summary,a")) { e.preventDefault(); toggle.current(); } }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);

  // ---------- song and saving ----------
  async function choose(file?: File) { if (!file) return; setReading(true); setError(""); try { setSong(await readSong(file)); setDrops({}); } catch (e) { setError((e as Error).message); } setReading(false); }
  const setDrop = (t: number) => { if (!song) return; const step = 30 / song.bpm, drop = song.firstBeat + Math.max(Math.round((t - song.firstBeat) / step), 0) * step; if (part) setDrops({ ...drops, [part]: drop }); else setSong({ ...song, drop }); };
  type Saved = { url: string; path: string; name: string; start: number | null };
  const [saving, setSaving] = useState<number | null>(null), cancel = useRef(false), [saved, setSaved] = useState<Saved[]>([]);
  async function save(withSong: boolean, which: number[]) {
    pause(); setError(""); setSaved([]); setSaving(0); cancel.current = false;
    try {
      for (const [done, i] of which.entries()) {
        const plan = plans[i], sound = withSong || ed.effects ? await mix(plan, withSong ? song : null, ed.effects) : null;
        const blob = await makeVideo({ film, plan, style: { vibe: ed.vibe, tune, mark, text: ed.text }, audio: sound, progress: (x) => setSaving((done + x) / which.length), stopped: () => cancel.current }); if (!blob) break;
        const url = `/api/films/${film.id}/reels/${ed.cut}-${ed.vibe}${of > 1 ? `-part${i + 1}of${of}` : ""}${withSong ? "" : "-no-song"}.mp4`, r = await fetch(url, { method: "PUT", body: blob }), d = await r.json(); if (!r.ok) throw new Error(d.error);
        setSaved((s) => [...s, { url, path: d.path, name: of > 1 ? `Part ${i + 1}` : "the reel", start: withSong ? null : plan.songStart }]);
      }
    } catch (e) { setError((e as Error).message); }
    setSaving(null);
  }
  const every = plans.map((_, i) => i);

  const stop = pick !== null && plan ? plan.stops[pick] ?? null : null, now = plan ? frameAt(plan, shown) : null, peaks = song ? song.energy : [];
  const move = (v: number) => pick !== null && change({ moved: { ...ed.moved, [slot]: { ...ed.moved[slot], [pick]: v } } });
  const fields = (a: number, b: number) => FIELDS.slice(a, b).map(([k, name]) => <label key={k}>{name}<input value={ed.words[slot]?.[k] ?? ""} placeholder={auto[k]} maxLength={70} onChange={(e) => change({ words: { ...ed.words, [slot]: { ...ed.words[slot], [k]: e.target.value } } })} /></label>);
  const sheet = 20;
  const readout = ([k]: Slider, v: number) => (k === "speed" ? `${v.toFixed(2)}x` : `${Math.round(v * 100)}`);
  const sliders = (list: Slider[]) => list.map((s) => <label key={s[0]} className="slide"><span>{s[1]}<b>{readout(s, tune[s[0]])}</b></span><input type="range" min={s[2]} max={s[3]} step={.01} value={tune[s[0]]} onDoubleClick={() => set({ [s[0]]: GENTLE[s[0]] })} onChange={(e) => set({ [s[0]]: +e.target.value })} /></label>);

  return (
    <main className="edit">
      <header className="top"><Link href="/" className="mark">Dropcut</Link><span className="name">{film.title}</span>{film.notes.length > 0 && <span className="note">{film.notes.join(" ")}</span>}</header>

      <section className="side" aria-label="Cut and words">
        <fieldset className="cuts"><legend>Cut</legend>{CUTS.map((c) => <label key={c.id}><input type="radio" name="cut" checked={ed.cut === c.id} onChange={() => { change({ cut: c.id }); open(0); at.current = 0; }} /><span><b>{c.name}</b>{c.about}</span></label>)}</fieldset>
        <div className="words">
          <label>Site is about<select value={ed.type} onChange={(e) => { change({ type: e.target.value as SiteType }); open(0); }}>{SITE_TYPES.map((t) => <option key={t} value={t}>{SITE_NAMES[t]}</option>)}</select></label>
          {mostParts(film.frames) > 1 && <label>Number of reels<select value={ed.parts} onChange={(e) => { change({ parts: +e.target.value }); open(0); }}><option value={0}>Automatic ({wanted})</option>{Array.from({ length: mostParts(film.frames) }, (_, i) => <option key={i} value={i + 1}>{i ? `${i + 1} parts` : "1 reel"}{i + 1 < wanted ? ", faster" : ""}</option>)}</select></label>}
          <label className="check switch"><input type="checkbox" checked={ed.starts} onChange={(e) => { change({ starts: e.target.checked }); touched.current = false; }} />Opening</label>
          {ed.starts ? <>{fields(0, 2)}<details><summary>Style the opening</summary><TextStyle back={backdrop(PLAIN, ed.type, ed.cut)} value={ed.text.opening} change={(x) => change({ text: { ...ed.text, opening: { ...ed.text.opening, ...x } } })} /></details></> : <p className="hint">No opening. The reel starts straight on the site.</p>}
          <label className="check switch"><input type="checkbox" checked={ed.ends} onChange={(e) => change({ ends: e.target.checked })} />Ending</label>
          {ed.ends ? <>{fields(2, 4)}<details><summary>Style the ending</summary><TextStyle back={backdrop(PLAIN, ed.type, ed.cut)} value={ed.text.ending} change={(x) => change({ text: { ...ed.text, ending: { ...ed.text.ending, ...x } } })} /></details></> : <p className="hint">No ending. The reel finishes on the last scene.</p>}
        </div>
      </section>

      <section className="stage" aria-label="Preview">
        {of > 1 && <div className="parts" role="group" aria-label="Parts">{every.map((i) => <button key={i} aria-pressed={i === part} onClick={() => open(i)}>Part {i + 1}</button>)}</div>}
        <div className="screen"><canvas ref={canvas} onClick={() => toggle.current()} aria-label="Reel preview" />{guide && <div className="guide" aria-hidden="true"><i>Instagram covers this</i><i>Instagram covers this</i><i /></div>}</div>
        <div className="run"><button className="plain" onClick={() => toggle.current()} disabled={!plan}>{playing ? "Pause" : "Play"}</button><span>{clock(shown)} of {clock(plan?.duration ?? 0)}</span><label className="check"><input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} />Show what Instagram covers</label></div>
      </section>

      <section className="right" aria-label="Song, look and saving">
        <div className="side">
        <div className="song">
          <h2>Song</h2>
          <p className="track">{reading ? "Listening for the beat" : song?.name}{song && !reading && <span>{Math.round(song.bpm)} BPM</span>}</p>
          {song && <div className="wave"><svg viewBox={`0 0 ${peaks.length} 100`} preserveAspectRatio="none" aria-hidden="true"><path d={`M0 100${peaks.map((p, i) => `L${i} ${100 - p * 92}`).join("")}L${peaks.length} 100Z`} /></svg><i style={{ left: `${dropAt * ENERGY_RATE / peaks.length * 100}%` }} /><input type="range" min={0} max={song.buffer.duration} step={.1} value={dropAt} onChange={(e) => setDrop(+e.target.value)} aria-label="Where the song drops" aria-valuetext={clock(dropAt)} /></div>}
          {song && <p className="hint">{of > 1 ? `Part ${part + 1}` : "The world"} opens at {clock(dropAt)}. Drag the red line to move it.</p>}
          <label className="plain file">Use your own song<input type="file" accept="audio/*" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <label className="check"><input type="checkbox" checked={ed.effects} onChange={(e) => change({ effects: e.target.checked })} />Add hits and whooshes</label>
        </div>
        <fieldset className="vibes"><legend>Look</legend>{VIBES.map((v) => <label key={v.id} title={v.about}><input type="radio" name="vibe" checked={ed.vibe === v.id} onChange={() => change({ vibe: v.id })} /><span>{v.name}</span></label>)}</fieldset>
        <details><summary>Page name</summary><div className="group">
          <input value={mark.name} maxLength={40} placeholder="@yourpage" onChange={(e) => setMark({ ...mark, name: e.target.value })} aria-label="Page name shown on the reel" spellCheck={false} />
          <div className="two"><label className="check"><input type="radio" name="mark" checked={mark.mode === "float"} onChange={() => setMark({ ...mark, mode: "float" })} />Floats around</label><label className="check"><input type="radio" name="mark" checked={mark.mode === "still"} onChange={() => setMark({ ...mark, mode: "still" })} />Stays still</label></div>
          <label className="slide"><span>Strength<b>{Math.round(mark.strength * 100)}</b></span><input type="range" min={0} max={1} step={.01} value={mark.strength} onChange={(e) => setMark({ ...mark, strength: +e.target.value })} /></label>
        </div></details>
        <details><summary>Scroll and camera</summary><div className="group">{sliders(MOTION)}<label className="check"><input type="checkbox" checked={tune.bar} onChange={(e) => set({ bar: e.target.checked })} />Show a scroll bar</label></div></details>
        <details><summary>Light and beat</summary><div className="group">{sliders(LIGHT)}</div></details>
        <button className="reset" onClick={() => { change({ tune: GENTLE, text: { opening: PLAIN, ending: PLAIN }, starts: true, ends: true, parts: 0, words: { ...ed.words, [slot]: {} }, moved: { ...ed.moved, [slot]: {} } }); setDrops({}); open(0); }}>Go back to the automatic edit</button>
        </div>
        <div className="save">
          {saving !== null ? <><progress value={saving} max={1} aria-label="Saving" /><button className="plain" onClick={() => { cancel.current = true; }}>Cancel, {Math.round(saving * 100)}% saved</button></>
            : of > 1 ? <><button className="go" disabled={!plan} onClick={() => save(true, every)}>Save all {of} parts</button><button className="plain" disabled={!plan} onClick={() => save(true, [part])}>Save part {part + 1} only</button><button className="plain" disabled={!plan} onClick={() => save(false, every)}>Save all without the song</button></>
            : <><button className="go" disabled={!plan} onClick={() => save(true, [0])}>Save reel</button><button className="plain" disabled={!plan} onClick={() => save(false, [0])}>Save without the song</button></>}
          {saved.length > 0 && <div className="hint" role="status">{saved.map((s) => <p key={s.url}><a href={s.url} download>Download {s.name}</a>{s.start !== null && `. In Instagram, start the song at ${clock(s.start)}.`}</p>)}<p>Saved in {saved[0].path.replace(/[\\/][^\\/]+$/, "")}</p></div>}
          {error && <p className="bad" role="alert">{error}</p>}
        </div>
      </section>

      {plan && <section className="bench" aria-label="Timeline">
        <div className="reel">
          <div className="lane">
            {plan.drop > 0 && <div className="black" style={{ flexGrow: plan.drop }}><span>{words.first} {words.second}</span></div>}
            {(plan.stops.length ? plan.stops : Array.from({ length: 10 }, (_, i) => { const n = (plan.endingAt - plan.drop) / 10, start = plan.drop + i * n; return { start, end: start + n }; })).map((s, i, all) => {
              const until = all[i + 1]?.start ?? plan.endingAt, at = Math.round(frameAt(plan, (s.start + s.end) / 2)?.frame ?? 0), style = { flexGrow: until - s.start, backgroundImage: `url("${thumbUrl(film.id, at)}")` };
              return plan.stops.length ? <button key={i} className={pick === i ? "cell picked" : "cell"} style={style} aria-label={`Scene ${i + 1}`} aria-pressed={pick === i} onClick={() => { setPick(pick === i ? null : i); if (playing) pause(); seek((s.start + s.end) / 2); }} /> : <div key={i} className="cell" style={style} />;
            })}
            <div className="black" style={{ flexGrow: plan.duration - plan.endingAt }}><span>{ed.ends && words.ending}</span></div>
          </div>
          <input className="head" type="range" min={0} max={plan.duration} step={1 / 30} value={shown} onChange={(e) => seek(+e.target.value)} aria-label="Playhead" aria-valuetext={clock(shown)} />
        </div>
        <div className="sheet">
          {Array.from({ length: sheet }, (_, i) => <img key={i} src={thumbUrl(film.id, Math.round(i / (sheet - 1) * (film.frames - 1)))} alt="" decoding="async" />)}
          {of > 1 && <><i className="off" style={{ left: 0, width: `${parts[part].from / film.frames * 100}%` }} /><i className="off" style={{ right: 0, width: `${(1 - (parts[part].to + 1) / film.frames) * 100}%` }} /></>}
          {stop && <i className="ring" style={{ left: `${stop.from / film.frames * 100}%`, width: `${(stop.to - stop.from) / film.frames * 100}%` }} />}
          {now && !stop && <i className="here" style={{ left: `${now.frame / film.frames * 100}%` }} />}
          {stop && <input type="range" min={0} max={film.frames - 1} step={3} value={(stop.from + stop.to) / 2} onChange={(e) => move(+e.target.value - (stop.to - stop.from) / 2)} aria-label={`Where scene ${pick! + 1} slows down`} />}
        </div>
        <p className="hint">{stop ? "Drag along the film to slow down somewhere else." : plan.stops.length ? "The scroll never cuts. Pick a scene to change where it slows down." : "This cut scrolls at an even pace."}</p>
      </section>}
    </main>
  );
}
