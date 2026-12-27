"use client";
import { useState } from "react";
import { doingIn, faceIn, frameIn, ridersIn, SCENE_CHANGES, tricksFor, sungFrom, type Act, type CastEdit, type Cue, type Into } from "@/lib/cast";
import { DOING_NAMES, DOINGS, PLACE_NAMES, PLACES, WEATHER_NAMES, WEATHERS, type Doing, type PlaceId, type Weather } from "@/lib/feeling";
import { firstSung, linesOf, type Lyrics } from "@/lib/lyrics";
import { pictures, sendCast, unreadable } from "@/lib/recruit";
import { TRICKS, type Trick } from "@/lib/tricks";
import { MOST_POSES, poseThumb, type Film } from "@/lib/types";

/** Who does what on each line: pick a scene, then change the picture, the place or the weather. */
export function CastPanel({ film, edit, change, acts, lyrics, pick, setPick, grown, say, write, ride, show }: { film: Film; edit: CastEdit; change: (x: Partial<CastEdit>) => void; acts: Act[]; lyrics: Lyrics; pick: number | null; setPick: (i: number | null) => void; grown: (f: Film) => void; say: (error: string) => void; write: () => void; ride: boolean; show: (i: number) => void }) {
  const cast = film.cast!, [adding, setAdding] = useState(""), a = pick !== null ? acts[pick] : undefined, cue: Cue = (a && edit.each[a.key]) || {}, lines = linesOf(lyrics), sung = sungFrom(lyrics, edit), first = firstSung(sung.times), shown = new Set(acts.map((x) => x.line).filter(Boolean)).size, face = faceIn(cast, edit);
  const set = (x: Cue) => { if (!a) return; const next = Object.fromEntries(Object.entries({ ...cue, ...x }).filter(([, v]) => v !== undefined)) as Cue, each = { ...edit.each }; if (Object.keys(next).length) each[a.key] = next; else delete each[a.key]; change({ each }); };
  // On the long ride one picture goes the whole way, so choosing it here chooses it for every scene.
  const troupe = cast.map((p, n) => ({ p, n })).filter(({ n }) => !ride || ridersIn(cast, edit).includes(n)), tricks = a ? tricksFor(cast, edit, a) : [], own = cue.trick, name = (k?: string) => TRICKS.find(([x]) => x === k)?.[1];
  async function add(files: File[]) {
    const got = pictures(files); if (!got.length) return; say(""); let now = film;
    try { const { bad } = await sendCast<Film>(film.id, got, (d) => setAdding(`Adding ${Math.min(d + 1, got.length)} of ${got.length}`), (f) => { now = f; }); if (bad.length) say(unreadable(bad)); } catch (e) { say((e as Error).message); }
    if (now !== film) grown(now); setAdding("");
  }
  return (
    <div className="castbox">
      {a ? <>
        <div className="act-top"><p><b>{a.line || (a.key === "intro" ? "Before the first line" : "Between lines")}</b>{/\db$/.test(a.key) && " (carries on)"}</p><button className="plain" onClick={() => setPick(null)}>Done</button></div>
        <div className="troupe pickers" role="group" aria-label="Picture for this scene"><button className="auto" aria-pressed={ride ? edit.rider === null : cue.pose === undefined} onClick={() => ride ? change({ rider: null }) : set({ pose: undefined })}>Auto</button>{troupe.map(({ p, n }) => <button key={n} aria-pressed={a.pose === n} onClick={() => ride ? change({ rider: n }) : set({ pose: n })} aria-label={p.name || `Picture ${n + 1}`} title={p.name}><img src={poseThumb(film.id, n)} alt="" loading="lazy" /></button>)}</div>
        <div className="fix">
          <label>Place<select value={cue.place ?? ""} onChange={(e) => set({ place: (e.target.value || undefined) as PlaceId | undefined })}><option value="">Auto ({PLACE_NAMES[a.place]})</option>{PLACES.map((x) => <option key={x} value={x}>{PLACE_NAMES[x]}</option>)}</select></label>
          <label>In the air<select value={cue.weather ?? ""} onChange={(e) => set({ weather: (e.target.value || undefined) as Weather | undefined })}><option value="">Auto ({WEATHER_NAMES[a.weather].toLowerCase()})</option>{WEATHERS.map((x) => <option key={x} value={x}>{WEATHER_NAMES[x]}</option>)}</select></label>
          <label>Trick<select value={own && (own === "none" || tricks.some(([k]) => k === own)) ? own : ""} onChange={(e) => { set({ trick: (e.target.value || undefined) as Trick | "none" | undefined, before: undefined }); if (e.target.value && e.target.value !== "none") show(pick!); }}><option value="">Auto ({(!own && name(a.stunt?.kind) || "None").toLowerCase()})</option><option value="none">None</option>{tricks.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>
          {a.stunt?.kind === "outfit" && a.calm !== undefined && <label>Starts in<select value={a.calm} onChange={(e) => { set({ trick: "outfit", before: +e.target.value }); show(pick!); }}>{cast.map((p, n) => n !== a.pose && frameIn(cast, edit, n) === a.frame && <option key={n} value={n}>{p.name || `Picture ${n + 1}`}</option>)}</select></label>}
          {acts[0] !== a && !ride && <label>Comes in with<select value={cue.into ?? ""} onChange={(e) => set({ into: (e.target.value || undefined) as Into | undefined })}><option value="">Auto ({(SCENE_CHANGES.find(([x]) => x === a.into)?.[1] ?? "Straight cut").toLowerCase()})</option>{SCENE_CHANGES.map(([x, name]) => <option key={x} value={x}>{name}</option>)}</select></label>}
          <label>This picture shows<select value={doingIn(cast, edit, a.pose)} onChange={(e) => change({ does: { ...edit.does, [a.pose]: e.target.value as Doing } })}>{DOINGS.map((x) => <option key={x} value={x}>{DOING_NAMES[x]}</option>)}</select></label>
          {a.frame !== "ride" && a.frame !== "card" && <label className="check"><input type="checkbox" checked={a.near} onChange={(e) => set({ near: e.target.checked })} />Close up</label>}
          <button className="plain" disabled={face === a.pose} onClick={() => change({ face: a.pose })}>{face === a.pose ? "This is the profile picture" : "Use as the profile picture"}</button>
        </div>
        {own && own !== "none" && !a.stunt && <p className="hint">There isn't enough time in this scene for that trick. Try a longer line, or another trick.</p>}
      </> : <>
        <div className="troupe">{cast.map((p, n) => <span key={n} className={face === n ? "me" : undefined} title={p.name}><img src={poseThumb(film.id, n)} alt={p.name || `Picture ${n + 1}`} loading="lazy" /></span>)}<label className="plain file">{adding || "Add pictures"}<input type="file" accept="image/*" multiple disabled={!!adding || cast.length >= MOST_POSES} onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} /></label></div>
        <p className="hint">{lines.length ? <>Pick a scene above to change who, where and what weather. {shown < lines.length && lyrics.times.length === 0 && `This length has room for ${shown} of your ${lines.length} lines. `}</> : <>No lyrics yet, so the scenes follow the music. <button className="reset" onClick={write}>Add the lyrics</button> and every line gets acted out.</>}
          {lines.length > shown && lyrics.times.length === 0 && <label className="from">Begin with<select value={first} onChange={(e) => change({ first: +e.target.value })}>{lines.map((l, i) => <option key={i} value={i}>{l.length > 46 ? `${l.slice(0, 45)}…` : l}</option>)}</select></label>}</p>
      </>}
    </div>
  );
}
