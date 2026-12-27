"use client";
import Link from "next/link";
import { doingIn, frameIn, type CastEdit } from "@/lib/cast";
import { DOING_NAMES } from "@/lib/feeling";
import { LEAVES, type Beat, type HostEdit } from "@/lib/host";
import { poseThumb, type FilmSummary } from "@/lib/types";

/** The switch for walking a character through a website, and how they go about it. */
export function HostPanel({ edit, change, folk, who, labels }: { edit: HostEdit; change: (x: Partial<HostEdit>) => void; folk: FilmSummary[] | null; who: FilmSummary | undefined; labels: CastEdit }) {
  const cast = who?.cast ?? [], rides = cast.some((_, n) => frameIn(cast, labels, n) === "ride"), whole = cast.some((_, n) => frameIn(cast, labels, n) === "whole"), close = cast.some((_, n) => frameIn(cast, labels, n) === "close");
  return <>
    <label className="check switch"><input type="checkbox" checked={edit.on} onChange={(e) => change({ on: e.target.checked })} />My character walks through it</label>
    {edit.on && (folk === null ? <p className="hint">Looking for your characters.</p> : !who ? <p className="hint">You have no characters yet. <Link href="/">Add one on the front page</Link> under “From my character”, then come back.</p> : <div className="group hosting">
      {folk.length > 1 ? <label>Character<select value={who.id} onChange={(e) => change({ who: e.target.value, each: {} })}>{folk.map((f) => <option key={f.id} value={f.id}>{f.title}, {f.frames} {f.frames === 1 ? "picture" : "pictures"}</option>)}</select></label> : <p className="hint">{who.title}, {who.frames} {who.frames === 1 ? "picture" : "pictures"}</p>}
      {rides && whole && <label>Between scenes they<select value={edit.moves} onChange={(e) => change({ moves: e.target.value as HostEdit["moves"] })}><option value="walks">Walk</option><option value="rides">Ride</option></select></label>}
      <label className="slide"><span>Size<b>{Math.round(edit.size * 100)}</b></span><input type="range" min={.6} max={1.4} step={.01} value={edit.size} onDoubleClick={() => change({ size: 1 })} onChange={(e) => change({ size: +e.target.value })} /></label>
      {close && whole && <label className="check"><input type="checkbox" checked={edit.closer} onChange={(e) => change({ closer: e.target.checked })} />Sometimes leans in close</label>}
      <label className="check"><input type="checkbox" checked={edit.lips} onChange={(e) => change({ lips: e.target.checked })} />Sings along when there are lyrics</label>
    </div>)}
  </>;
}

/** What they do in one scene. */
export function HostPicks({ who, labels, beat, own, set }: { who: FilmSummary; labels: CastEdit; beat: Beat | undefined; own: number | undefined; set: (n: number | undefined) => void }) {
  const cast = who.cast!; return <div className="castbox"><p className="hint">What your character does here{own === undefined && beat && beat.pose >= 0 ? `: ${DOING_NAMES[beat.does].toLowerCase()}` : ""}</p>
    <div className="troupe pickers" role="group" aria-label="What your character does in this scene"><button className="auto" aria-pressed={own === undefined} onClick={() => set(undefined)}>Auto</button><button className="auto" aria-pressed={own === LEAVES} onClick={() => set(LEAVES)}>Not here</button>
      {cast.map((p, n) => <button key={n} aria-pressed={own !== LEAVES && beat?.pose === n} onClick={() => set(n)} aria-label={p.name || `Picture ${n + 1}`} title={DOING_NAMES[doingIn(cast, labels, n)]}><img src={poseThumb(who.id, n)} alt="" loading="lazy" /></button>)}</div></div>;
}
