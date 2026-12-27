"use client";
import { useEffect, useRef, useState } from "react";
import { linesOf, SINGING, timed, UNSUNG, type Lyrics as Words, type Singing } from "@/lib/lyrics";

/** Paste the lines, then tap once as each one is sung. */
export function LyricsPanel({ value, change, times, start, now, stop, jump, first = 0 }: {
  /** Lines before this one come before the reel, so tapping starts here. */
  first?: number; value: Words; change: (x: Partial<Words>) => void; times: number[]; start: () => void; now: () => number; stop: () => void; jump: (t: number) => void }) {
  const lines = linesOf(value), [taps, setTaps] = useState<number[] | null>(null), pad = useRef<HTMLButtonElement>(null), clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
  const tapping = taps !== null; useEffect(() => { if (tapping) pad.current?.focus(); }, [tapping]);
  function tap() {
    if (!taps) return; const t = Math.max(now() - .07, 0); if (taps.length && t <= taps.at(-1)!) return; // the reel came round again
    const next = [...(taps.length ? taps : Array<number>(first).fill(UNSUNG)), t]; if (next.length < lines.length) return setTaps(next); change({ times: next }); setTaps(null); stop();
  }
  return (
    <div className="group">
      <textarea rows={5} value={value.text} disabled={tapping} placeholder={"Paste the lines you want,\none on each row"} aria-label="Lyrics" onChange={(e) => change(timed(e.target.value) ?? { text: e.target.value })} />
      {lines.length > 0 && <>
        <label className="pickone">How they appear<select value={value.how} onChange={(e) => change({ how: e.target.value as Singing })}>{SINGING.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        {tapping ? <>
          <button ref={pad} className="go pad" onPointerDown={(e) => { e.preventDefault(); tap(); }} onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); tap(); } }} onKeyUp={(e) => e.preventDefault()}><small>Tap when you hear</small>{lines[taps.length || first]}</button>
          <button className="reset" onClick={() => { setTaps(null); if (taps.length) change({ times: taps }); stop(); }}>{taps.length ? `Stop, and keep the ${taps.length - first === 1 ? "line" : `${taps.length - first} lines`} so far` : "Cancel"}</button>
        </> : <>
          <button className="plain" onClick={() => { setTaps([]); start(); }}>{value.times.length ? "Tap the timing again" : "Tap along to time them"}</button>
          <ol className="lines">{lines.map((l, i) => times[i] === UNSUNG ? null : <li key={i}><button onClick={() => jump(times[i])}><span>{clock(times[i] ?? 0)}</span>{l}</button></li>)}</ol>
          {value.times.length > 0 && <button className="reset" onClick={() => change({ times: [] })}>Spread them along the beat instead</button>}
        </>}
      </>}
    </div>
  );
}
