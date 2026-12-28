"use client";
import type { CastEdit } from "@/lib/cast";
import { linesOf, type Lyrics } from "@/lib/lyrics";
import { MOVES, type LineEdit, type Moves, type VerseEdit, type VerseLine } from "@/lib/verse";

/** How each line moves, and which of its words stands out. */
export function VersePanel({ edit, change, lines, lyrics, pick, setPick, first, begin, write }: { edit: VerseEdit; change: (x: Partial<VerseEdit>) => void; lines: VerseLine[]; lyrics: Lyrics; pick: number | null; setPick: (i: number | null) => void; first: number; begin: (x: Pick<CastEdit, "first">) => void; write: () => void }) {
  const l = pick !== null ? lines[pick] : undefined, own: LineEdit = (l && edit.each[l.nth]) || {}, all = linesOf(lyrics);
  const set = (x: LineEdit) => { if (!l) return; const next = Object.fromEntries(Object.entries({ ...own, ...x }).filter(([, v]) => v !== undefined)) as LineEdit, each = { ...edit.each }; if (Object.keys(next).length) each[l.nth] = next; else delete each[l.nth]; change({ each }); };
  if (l) return <div className="castbox">
    <div className="act-top"><p><b>{l.text}</b></p><button className="plain" onClick={() => setPick(null)}>Done</button></div>
    <div className="fix"><label>This line<select value={own.move ?? ""} onChange={(e) => set({ move: (e.target.value || undefined) as Moves | undefined })}><option value="">Auto ({MOVES.find(([k]) => k === l.move)![1].toLowerCase()})</option>{MOVES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
      <div className="keys" role="group" aria-label="The word that stands out">{l.words.map((w, i) => <button key={i} aria-pressed={l.key === i} onClick={() => set({ key: own.key === i ? undefined : i })}>{w.text}</button>)}<button aria-pressed={l.key < 0} onClick={() => set({ key: own.key === -1 ? undefined : -1 })}>None</button></div></div>
    <p className="hint">Pick the word that stands out in this line.</p>
  </div>;
  return <div className="castbox"><p className="hint">{all.length ? <>Pick a line above to change how it moves and which word stands out. {lines.length < all.length && !lyrics.times.length && `This length has room for ${lines.length} of your ${all.length} lines. `}</> : <>No lyrics yet, so only the music moves. <button className="reset" onClick={write}>Add the lyrics</button></>}
    {all.length > lines.length && !lyrics.times.length && <label className="from">Begin with<select value={first} onChange={(e) => begin({ first: +e.target.value })}>{all.map((x, i) => <option key={i} value={i}>{x.length > 46 ? `${x.slice(0, 45)}…` : x}</option>)}</select></label>}</p></div>;
}
