"use client";
import { useRef, useState } from "react";
import { CHANGES, MOST_PHOTOS, type Change, type One, type PhotoEdit } from "@/lib/photos";
import { sortAlike, type Shape } from "@/lib/match";
import { sendPhotos, unread } from "@/lib/negative";
import { thumbUrl, type Film } from "@/lib/types";

/** Every photo in order: drag to rearrange, pick one to adjust it. */
export function Tray({ film, edit, change, pick, setPick, grown, grouped, left, say, shapes, style }: { film: Film; edit: PhotoEdit; change: (x: Partial<PhotoEdit>) => void; pick: number | null; setPick: (i: number | null) => void; grown: (f: Film) => void; grouped: boolean; style: () => void; shapes: Shape[] | null; left: number; say: (error: string) => void }) {
  const photos = film.photos!, clip = (n: number) => photos[n].clip, order = edit.order ?? photos.map((_, i) => i), dragged = useRef<number | null>(null), [over, setOver] = useState<number | null>(null), [adding, setAdding] = useState("");
  const n = pick !== null ? order[pick] : undefined, one: One = (n !== undefined && edit.each[n]) || {}, photo = n !== undefined ? photos[n] : null;
  const move = (from: number, to: number) => { if (to < 0 || to >= order.length || from === to) return; const next = [...order]; next.splice(to, 0, next.splice(from, 1)[0]); change({ order: next }); setPick(to); };
  const set = (x: Partial<One>) => n !== undefined && change({ each: { ...edit.each, [n]: { ...one, ...x } } });
  async function add(files: File[]) {
    if (!files.length) return; say(""); let now = film; const had = photos.length;
    try { const { bad } = await sendPhotos<Film>(film.id, files, (d) => setAdding(`Adding ${Math.min(Math.floor(d) + 1, files.length)} of ${files.length}`), (f) => { now = f; }); if (bad.length) say(unread(bad)); } catch (e) { say((e as Error).message); }
    if (now !== film) { if (edit.order) change({ order: [...edit.order, ...Array.from({ length: now.photos!.length - had }, (_, i) => had + i)] }); grown(now); } setAdding("");
  }
  const range = (k: "x" | "y" | "zoom", name: string, min: number, max: number, v: number) => <label className="slide"><span>{name}</span><input type="range" min={min} max={max} step={.01} value={v} onChange={(e) => set({ [k]: +e.target.value })} /></label>;
  return (
    <div className="tray">
      <ol>{order.map((id, i) => <li key={id} className={over === i ? "over" : ""} draggable onDragStart={(e) => { dragged.current = i; e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { dragged.current = null; setOver(null); }} onDragOver={(e) => { if (dragged.current === null) return; e.preventDefault(); setOver(i); }} onDrop={(e) => { if (dragged.current === null) return; e.preventDefault(); move(dragged.current, i); setOver(null); }}>
        <button aria-label={`Photo ${i + 1}`} aria-pressed={pick === i} onClick={() => setPick(pick === i ? null : i)}><img src={thumbUrl(film.id, id)} alt="" draggable={false} />{clip(id) && <i>{Math.round(clip(id)! / 30)}s</i>}{edit.each[id]?.say && <b aria-hidden="true">T</b>}</button></li>)}
        <li className="add"><label className="file">{adding || "Add photos or clips"}<input type="file" accept="image/*,video/*,.mov,.mkv" multiple disabled={!!adding || photos.length >= MOST_PHOTOS} onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} /></label></li></ol>
      {photo && pick !== null ? <div className="fix">
        <label className="say">Words on this {photo.clip ? "clip" : "photo"}<input value={one.say ?? ""} maxLength={90} placeholder="Type something" onChange={(e) => set({ say: e.target.value || undefined })} /></label>
        {one.say && <button className="plain" onClick={style}>Font and colour</button>}
        {one.say && <label>Where<select value={one.sayY === undefined ? "auto" : "own"} onChange={(e) => set(e.target.value === "auto" ? { sayX: undefined, sayY: undefined } : { sayX: .5, sayY: { top: .24, middle: .47, bottom: .7 }[e.target.value] })}><option value="auto">Clear of the subject</option><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option>{one.sayY !== undefined && <option value="own">Where you put it</option>}</select></label>}
        <button className="plain" disabled={!pick} onClick={() => move(pick, pick - 1)}>Earlier</button><button className="plain" disabled={pick === order.length - 1} onClick={() => move(pick, pick + 1)}>Later</button><button className="plain" disabled={order.length < 2} onClick={() => { change({ order: order.filter((_, i) => i !== pick) }); setPick(null); }}>Take out</button>
        <label>Comes in with<select disabled={!pick || grouped} value={one.change ?? ""} onChange={(e) => set({ change: (e.target.value || undefined) as Change | undefined })}><option value="">{grouped ? "Shown with others" : "Same as the reel"}</option>{CHANGES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Shape<select disabled={grouped} value={one.fit ?? "fill"} onChange={(e) => set({ fit: e.target.value as One["fit"] })}><option value="fill">Fill the screen</option><option value="whole">Whole photo</option></select></label>
        {one.fit !== "whole" && <>{range("x", "Left or right", 0, 1, one.x ?? photo.x)}{range("y", "Up or down", 0, 1, one.y ?? photo.y)}{!grouped && range("zoom", "Closer", 1, 2.5, one.zoom ?? 1)}{photo.clip && photo.clip > 30 && <label className="slide"><span>Start from<b>{(one.from ?? 0).toFixed(1)}s</b></span><input type="range" min={0} max={photo.clip / 30 - .5} step={.1} value={one.from ?? 0} onChange={(e) => set({ from: +e.target.value })} /></label>}</>}
      </div> : <p className="hint">{left > 0 ? `${left} of your ${order.length} photos ${left === 1 ? "doesn't" : "don't"} fit in this length. Choose a longer reel to show them all.` : <><span className="mouse">Drag photos to change the order. </span>Pick one to add words, reframe it, <span className="touch">move it </span>or change how it comes in.</>}{shapes && order.length > 2 && <> <button className="reset" onClick={() => change({ order: sortAlike(order, shapes, photos) })}>Put lookalikes side by side</button> for more match cuts.</>}</p>}
    </div>
  );
}
