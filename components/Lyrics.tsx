"use client";
import { useEffect, useRef, useState } from "react";
import { linesOf, SINGING, timed, UNSUNG, type Lyrics as Words, type Singing } from "@/lib/lyrics";

/** Paste the lines, then tap once as each one is sung. */
export function LyricsPanel({ matched, value, change, times, start, now, stop, jump, first = 0, bare }: {
  /** The reel has its own ways of moving the words, so those choices are left out. */
  bare?: boolean;
  /** Lines before this one come before the reel, so tapping starts here. */
  matched?: boolean; first?: number; value: Words; change: (x: Partial<Words>) => void; times: number[]; start: () => void; now: () => number; stop: () => void; jump: (t: number) => void }) {
  const lines = linesOf(value), [taps, setTaps] = useState<number[] | null>(null), pad = useRef<HTMLButtonElement>(null), clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
  const tapping = taps !== null; useEffect(() => { if (tapping) pad.current?.focus(); }, [tapping]);
  function tap() {
    if (!taps) return; const t = Math.max(now(), 0); if (!Number.isFinite(t) || (taps.length && t <= taps.at(-1)!)) return; // the reel came round again
    const next = [...(taps.length ? taps : Array<number>(first).fill(UNSUNG)), t]; if (next.length < lines.length) return setTaps(next); change({ times: next, offset: 0 }); setTaps(null); stop();
  }
  return (
    <div className="group">
      <textarea rows={5} value={value.text} disabled={tapping} placeholder={"Paste the lines you want,\none on each row"} aria-label="Lyrics" onChange={(e) => { const parsed = timed(e.target.value); change(parsed ? { ...parsed, offset: 0 } : { text: e.target.value }); }} />
      {lines.length > 0 && <>
        {!bare && <label className="check"><input type="checkbox" checked={!value.hidden} onChange={e => change({ hidden: !e.target.checked })} />Show lyrics on reel</label>}
        {!matched && !value.times.length && <p className="hint">Timing follows the beat until you tap each line or paste timestamped lyrics.</p>}
        {!bare && <label className="pickone">How they appear<select value={value.how} onChange={(e) => change({ how: e.target.value as Singing })}>{SINGING.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>}
        {tapping ? <>
          <button ref={pad} className="go pad" onPointerDown={(e) => { e.preventDefault(); tap(); }} onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); tap(); } }} onKeyUp={(e) => e.preventDefault()}><small>Tap when you hear</small>{lines[taps.length || first]}</button>
          <button className="reset" onClick={() => { setTaps(null); if (taps.length) change({ times: taps, offset: 0 }); stop(); }}>{taps.length ? `Stop, and keep the ${taps.length - first === 1 ? "line" : `${taps.length - first} lines`} so far` : "Cancel"}</button>
        </> : <>
          <label className="slide"><span>Lyric timing<b>{value.offset ? `${Math.abs(value.offset).toFixed(2)} s ${value.offset < 0 ? "earlier" : "later"}` : "No shift"}</b></span>
            <input type="range" min={-3} max={3} step={.05} value={value.offset ?? 0} onChange={e => change({ offset: Number(e.target.value) })} />
          </label>
          <button className="plain" onClick={() => { setTaps([]); start(); }}>{value.times.length ? "Tap the timing again" : "Tap along to time them"}</button>
          <ol className="lines">{lines.map((l, i) => times[i] === UNSUNG ? null : <li key={i}><button onClick={() => jump(times[i])}><span>{clock(times[i] ?? 0)}</span>{l}</button></li>)}</ol>
          {value.times.length > 0 && <button className="reset" onClick={() => change({ times: [] })}>Use automatic timing</button>}
        </>}
      </>}
    </div>
  );
}
