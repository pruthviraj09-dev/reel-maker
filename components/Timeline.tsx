"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { beatOf, best, drop, fine, FINE, leadOf, pull as pace, repeat, shift, split, startsOf, trim, type Piece } from "@/lib/cuts";
import type { Plan, Text } from "@/lib/director";
import type { Song } from "@/lib/song";

const clock = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`, exact = (s: number, places = 1) => { const x = +s.toFixed(places); return `${Math.floor(x / 60)}:${(x % 60).toFixed(places).padStart(3 + places, "0")}`; };
/** Reads "1:04.25" or "64.25" as seconds. */
const typed = (s: string) => { const m = s.trim().match(/^(?:(\d+):)?(\d+(?:\.\d*)?)$/); return m ? +(m[1] ?? 0) * 60 + +m[2] : null; };
/** Closest view, in pixels a second: one frame of the reel is then easy to hit. */
const CLOSEST = 420;
const ICONS = { cut: "M6 4l8 9M14 4L6 13M5 13a2 2 0 100 4 2 2 0 000-4M15 13a2 2 0 100 4 2 2 0 000-4", copy: "M4 4h8v8H4zM8 12v4h8V8h-4", left: "M12 5l-5 5 5 5", right: "M8 5l5 5-5 5", bin: "M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10", undo: "M5 8h7a4 4 0 010 8H8M5 8l3-3M5 8l3 3", add: "M10 4v12M4 10h12", out: "M5 10h10", in: "M10 5v10M5 10h10" };
const Icon = ({ d }: { d: keyof typeof ICONS }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={ICONS[d]} /></svg>;

/** Bars around a middle line, only for the part that is on screen. */
function bars(level: Float32Array, from: number, to: number, px: number, h: number, gain = 1) {
  let d = ""; for (let x = 1; x < (to - from) * px; x += 4) { let m = 0; for (let i = Math.floor((from + x / px) * FINE), e = Math.max(Math.floor((from + (x + 4) / px) * FINE), i + 1); i < e; i++) m = Math.max(m, level[i] ?? 0); const y = Math.max(m * m * gain * h * .46, 1); d += `M${x.toFixed(1)} ${(h / 2 - y).toFixed(1)}v${(y * 2).toFixed(1)}`; } return d;
}

type Props = {
  plan: Plan; /** Where in the pieces this reel begins, in seconds. */ origin: number; songs: Song[]; addSongs: (files: File[]) => void; reading: boolean; pieces: Piece[]; edit: (p: Piece[]) => void; undo: (() => void) | null; onBeat: boolean; setOnBeat: (x: boolean) => void; held: number | null; hold: (id: number | null) => void;
  shown: number; playing: boolean; seek: (t: number) => void; topic: string; scenes: ReactNode; pickText: (x: Text) => void;
};
/** Scenes, words and music on one time line. */
export function Timeline({ plan, origin, songs, addSongs, reading, pieces, edit, undo, onBeat, setOnBeat, held, hold, shown, playing, seek, topic, scenes, pickText }: Props) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(900), [close, setClose] = useState(0), pin = useRef<{ t: number; at: number } | null>(null), [pull, setPull] = useState<{ id: number; end: "from" | "to"; x: number; piece: Piece } | null>(null);
  useEffect(() => { const el = box.current!, o = new ResizeObserver(() => setWide(Math.max(el.clientWidth - 20, 200))); o.observe(el); return () => o.disconnect(); }, []);
  // Small screens start closer in and scroll, because a minute squeezed into a phone can't be touched.
  const D = plan.duration, fit = wide / D, px = Math.min(close || Math.max(fit, wide < 700 ? 30 : 0), CLOSEST), W = D * px, lead = leadOf(pieces, songs), places = px >= 90 ? 2 : 1;
  const x = Math.min(shown, D) * px;
  // Keep the playhead on screen while it moves, but leave the view alone when only the zoom changed.
  useEffect(() => { const el = box.current!; if (x < el.scrollLeft + 8 || x > el.scrollLeft + wide - (playing ? wide * .15 : 8)) el.scrollLeft = x - wide * (playing ? .2 : .5); }, [shown, playing]);
  /** Zooms around one spot, so whatever is under the pointer stays there. Without a spot it zooms around the playhead. */
  const zoom = useRef((_: number, __?: number) => {});
  zoom.current = (to, spot) => {
    const el = box.current!, seen = x - el.scrollLeft, at = spot === undefined ? (seen >= 0 && seen <= wide ? seen : wide / 2) : spot - el.getBoundingClientRect().left - 10, next = Math.min(Math.max(to, fit), CLOSEST);
    if (Math.abs(next - px) < .01) return; pin.current = { t: (el.scrollLeft + at) / px, at }; setClose(next <= fit * 1.001 ? fit : next);
  };
  useLayoutEffect(() => { if (pin.current) box.current!.scrollLeft = pin.current.t * px - pin.current.at; pin.current = null; }, [px]);
  const now = useRef(px); now.current = px;
  // Ctrl and the wheel, a pinch on a trackpad, or two fingers on a phone. These have to stop the browser's own zoom.
  useEffect(() => {
    const el = box.current!; let gap = 0, from = 0;
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom.current(now.current * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .006), e.clientX); };
    const far = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const down = (e: TouchEvent) => { if (e.touches.length === 2) { gap = far(e); from = now.current; } }, move = (e: TouchEvent) => { if (e.touches.length !== 2 || !gap) return; e.preventDefault(); zoom.current(from * far(e) / gap, (e.touches[0].clientX + e.touches[1].clientX) / 2); }, up = () => { gap = 0; };
    el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("touchstart", down, { passive: true }); el.addEventListener("touchmove", move, { passive: false }); el.addEventListener("touchend", up);
    return () => { el.removeEventListener("wheel", wheel); el.removeEventListener("touchstart", down); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", up); };
  }, []);
  // The slider moves by equal ratios, so each step looks the same.
  const range = Math.log(CLOSEST / fit), slid = Math.log(px / fit) / range;

  const ruler = useMemo(() => {
    const every = [.2, .5, 1, 2, 5, 10, 15].find((s) => s * px >= 54) ?? 30, beat = plan.beat * (plan.beat * px >= 7 ? 1 : 4); let small = "", tall = ""; for (let k = Math.ceil(-plan.drop / beat), t; (t = plan.drop + k * beat) < D; k++) if ((k * beat / plan.beat) % 4 === 0) tall += `M${(t * px).toFixed(1)} 16v8`; else small += `M${(t * px).toFixed(1)} 20v4`;
    return <><svg width={W} height="24" aria-hidden="true"><path className="beat" d={small} /><path className="bar" d={tall} /></svg>{Array.from({ length: Math.ceil(D / every) }, (_, i) => <span key={i} style={{ left: i * every * px }}>{every < 1 ? exact(i * every) : clock(i * every)}</span>)}</>;
  }, [px, W, D, plan.beat, plan.drop]);

  // Words that are up at the same time get rows of their own.
  const words = useMemo(() => { const ends: number[] = []; return [...plan.texts].filter((t) => t.text.trim()).sort((a, b) => a.start - b.start).map((t) => { let row = ends.findIndex((e) => e <= t.start + .02); if (row < 0) row = ends.length; ends[row] = t.end; return { t, row }; }); }, [plan.texts]), rows = Math.max(1, ...words.map((w) => w.row + 1));
  const chips = useMemo(() => words.map(({ t, row }, i) => <button key={i} className={`chip ${t.role}`} style={{ left: t.start * px, width: Math.max((t.end - t.start) * px - 2, 6), top: row * 24 }} title={t.text} onClick={() => pickText(t)}>{t.text}</button>), [words, px, pickText]);

  const at = startsOf(pieces), songEnd = at.at(-1)! + pieces.at(-1)!.to - pieces.at(-1)!.from - origin, H = 52;
  const music = useMemo(() => pieces.map((p, i) => {
    const start = at[i] - origin, a = Math.max(start, 0), b = Math.min(start + p.to - p.from, D); if (b - a < .01) return null;
    return { p, i, left: a * px, width: (b - a) * px, from: p.from + a - start, cutsIn: i > 0 && start > 0, cutsOut: start + p.to - p.from < D && (i < pieces.length - 1 || p.to < songs[p.song].buffer.duration - .01), d: bars(fine(songs[p.song].buffer), p.from + a - start, p.from + b - start, px, H, p.gain) };
  }).filter((x) => x !== null), [pieces, origin, D, px, songs]);

  const tug = (p: Piece, end: "from" | "to") => ({
    onPointerDown: (e: React.PointerEvent) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); hold(p.id); setPull({ id: p.id, end, x: e.clientX, piece: p }); },
    onPointerMove: (e: React.PointerEvent) => { if (!pull || pull.id !== p.id || pull.end !== end) return; setPull({ ...pull, piece: trim(p, end, (e.clientX - pull.x) / px, songs, lead, onBeat) }); },
    onPointerUp: () => { if (pull && (pull.piece.from !== p.from || pull.piece.to !== p.to)) edit(pieces.map((q) => (q.id === p.id ? pull.piece : q))); setPull(null); },
    onPointerCancel: () => setPull(null),
    onKeyDown: (e: React.KeyboardEvent) => { const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); edit(pieces.map((q) => (q.id === p.id ? trim(p, end, by * (onBeat ? beatOf(end === "from" ? songs[p.song] : lead) : e.shiftKey ? .1 : .01), songs, lead, onBeat) : q))); },
    role: "slider", tabIndex: 0, "aria-label": end === "from" ? "Start of this piece" : "End of this piece", "aria-valuemin": 0, "aria-valuemax": Math.round(songs[p.song].buffer.duration), "aria-valuenow": Math.round(p[end]), "aria-valuetext": exact(p[end], 2),
  });
  const cut = () => { const next = split(pieces, shown + origin, songs, onBeat); if (next !== pieces) edit(next); }, room = split(pieces, shown + origin, songs, onBeat) !== pieces, spot = pieces.findIndex((p) => p.id === held), remove = () => { if (held !== null && pieces.length > 1) { edit(drop(pieces, held)); hold(null); } };
  const keys = (e: React.KeyboardEvent) => { if ((e.target as HTMLElement).matches("input:not([type=range]),select,textarea")) return; if ((e.ctrlKey || e.metaKey) && e.key === "z" && undo) { e.preventDefault(); undo(); } else if (e.key === "s" && !e.ctrlKey && !e.metaKey) cut(); else if ((e.key === "Delete" || e.key === "Backspace") && held !== null) { e.preventDefault(); remove(); } else if (e.key === "Escape") hold(null); else if (!e.ctrlKey && !e.metaKey && (e.key === "+" || e.key === "=")) zoom.current(px * 1.5); else if (!e.ctrlKey && !e.metaKey && e.key === "-") zoom.current(px / 1.5); else if (e.key === "0" && !e.ctrlKey && !e.metaKey) zoom.current(0); };

  return (
    <div className="reel" data-topic={topic} onKeyDown={keys}>
      <div className="tools" role="toolbar" aria-label="Music tools">
        <button onClick={cut} disabled={!room} title="Cut the music at the playhead (S)"><Icon d="cut" />Split</button>
        <button onClick={() => held !== null && edit(repeat(pieces, held))} disabled={spot < 0}><Icon d="copy" />Repeat</button>
        <button onClick={() => held !== null && edit(shift(pieces, held, -1))} disabled={spot < 1}><Icon d="left" />Earlier</button>
        <button onClick={() => held !== null && edit(shift(pieces, held, 1))} disabled={spot < 0 || spot === pieces.length - 1}><Icon d="right" />Later</button>
        <button onClick={remove} disabled={spot < 0 || pieces.length < 2} title="Delete this piece (Del)"><Icon d="bin" />Delete</button>
        <label className="add-song" title="Puts another song in at the playhead"><Icon d="add" />{reading ? "Listening" : "Add a song"}<input type="file" accept="audio/*,video/*,.mov,.mkv" multiple disabled={reading} onChange={(e) => { addSongs([...(e.target.files ?? [])]); e.target.value = ""; }} /></label>
        <button onClick={() => undo?.()} disabled={!undo}><Icon d="undo" />Undo</button>
        <label><input type="checkbox" checked={onBeat} onChange={(e) => setOnBeat(e.target.checked)} />Cut on the beat</label>
        <span className="zoom"><button onClick={() => zoom.current(px / 1.5)} disabled={px <= fit * 1.01} aria-label="Zoom out" title="Zoom out (-)"><Icon d="out" /></button><input type="range" min={0} max={1} step={.01} value={slid} onChange={(e) => zoom.current(fit * Math.exp(+e.target.value * range))} aria-label="Zoom" title="Zoom. You can also hold Ctrl and scroll, or pinch" /><button onClick={() => zoom.current(px * 1.5)} disabled={px >= CLOSEST - .5} aria-label="Zoom in" title="Zoom in (+)"><Icon d="in" /></button><button onClick={() => zoom.current(0)} disabled={px <= fit * 1.01} title="Show the whole reel (0)">Fit</button></span>
      </div>
      <div className="tracks" ref={box}><div className="span" style={{ width: W }}>
        <div className="ruler">{ruler}<input className="head" type="range" min={0} max={D} step={places > 1 ? 1 / 60 : 1 / 30} value={shown} onChange={(e) => seek(+e.target.value)} aria-label="Playhead" aria-valuetext={exact(shown, places)} /></div>
        <div className="lane">{scenes}</div>
        <div className="say-lane" style={{ height: rows * 24 - 2 }}>{chips}</div>
        <div className="tune" style={{ height: H }}>
          {plan.drop > .3 && <i className="hush" style={{ width: plan.drop * px }} />}
          {music.map(({ p, i, left, width, from, d, cutsIn, cutsOut }) => { const on = held === p.id, mine = pull?.id === p.id ? pull.piece : p, l = left + (mine.from - p.from) * px, w = width + (p.from - mine.from + mine.to - p.to) * px;
            return <div key={p.id} className={`piece${on ? " on" : ""}${pull?.id === p.id ? " moving" : ""}`} data-song={p.song || undefined} style={{ left: l, width: Math.max(w - 2, 4), "--turn": p.song * 137 } as React.CSSProperties}>
              <button className="body" onClick={() => hold(on ? null : p.id)} aria-pressed={on} aria-label={`Music piece ${i + 1} of ${pieces.length}, ${exact(p.from)} to ${exact(p.to)}${songs.length > 1 ? ` of ${songs[p.song].name}` : ""}`}><svg width={width} height={H} style={{ marginLeft: (p.from - mine.from) * px }} aria-hidden="true"><path d={d} /></svg><span>{songs.length > 1 && `${songs[p.song].name} `}{exact(pull?.id === p.id ? mine[pull.end] : from, places)}</span></button>
              {cutsIn && <i className="tug from" {...tug(p, "from")} />}{cutsOut && <i className="tug to" {...tug(p, "to")} />}
            </div>; })}
          {songEnd < D - .05 && <p className="silent" style={{ left: Math.max(songEnd, 0) * px }}>No music here</p>}
        </div>
        <i className="line" style={{ left: x }} />
      </div></div>
    </div>
  );
}

/** A time that can be typed in exactly. */
function Moment({ name, value, set }: { name: string; value: number; set: (s: number) => void }) {
  const [text, setText] = useState<string | null>(null), done = () => { const s = text === null ? null : typed(text); if (s !== null) set(s); setText(null); };
  return <label className="moment">{name}<input value={text ?? exact(value, 2)} inputMode="decimal" onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") done(); }} /></label>;
}

type PanelProps = { piece: Piece; pieces: Piece[]; songs: Song[]; onBeat: boolean; change: (p: Piece) => void; swap: (f: File[]) => void; match: (on: boolean) => void; reading: boolean; listen: () => void; done: () => void; index: number; of: number };
/** Chooses which song a piece plays, and which part of it. */
export function PiecePanel({ piece, pieces, songs, onBeat, change, swap, match, reading, listen, done, index, of }: PanelProps) {
  const [move, setMove] = useState<{ end: "from" | "to" | "both"; x: number; piece: Piece } | null>(null), box = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), base = songs[piece.song], lead = leadOf(pieces, songs), D = base.buffer.duration, p = move?.piece ?? piece, e = base.energy, off = pace(base.own ?? base, lead) - 1;
  const nudge = (end: "from" | "to" | "both", by: number) => change(trim(piece, end, by, songs, lead, onBeat));
  const grip = (end: "from" | "to" | "both") => ({
    onPointerDown: (ev: React.PointerEvent) => { ev.stopPropagation(); ev.currentTarget.setPointerCapture(ev.pointerId); setMove({ end, x: ev.clientX, piece }); },
    onPointerMove: (ev: React.PointerEvent) => { if (move?.end === end) setMove({ ...move, piece: trim(piece, end, (ev.clientX - move.x) / box.current!.clientWidth * D, songs, lead, onBeat) }); },
    onPointerUp: () => { if (move && (move.piece.from !== piece.from || move.piece.to !== piece.to)) change(move.piece); setMove(null); }, onPointerCancel: () => setMove(null),
    onKeyDown: (ev: React.KeyboardEvent) => { const by = ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0; if (by) { ev.preventDefault(); ev.stopPropagation(); nudge(end, by * (onBeat ? beatOf(end === "to" ? lead : base) : ev.shiftKey ? .1 : .01)); } },
    role: "slider", tabIndex: 0, "aria-valuemin": 0, "aria-valuemax": Math.round(D), "aria-valuenow": Math.round(end === "to" ? p.to : p.from), "aria-valuetext": exact(end === "to" ? p.to : p.from, 2), "aria-label": end === "both" ? "Part of the song this piece plays" : end === "from" ? "Where it starts" : "Where it stops",
  });
  return (
    <div className="part-panel">
      <div className="pair"><p><b>Music piece {index + 1} of {of}</b></p>
        <label className="which">Song<select value={piece.song} disabled={reading} onChange={(ev) => { const v = +ev.target.value; if (v < 0) file.current!.click(); else change({ ...piece, ...best(songs, v, lead, piece.to - piece.from) }); }}>{songs.map((s, i) => <option key={i} value={i}>{s.name}</option>)}<option value={-1}>Another song from your files</option></select></label>
        <input ref={file} type="file" accept="audio/*,video/*,.mov,.mkv" hidden aria-label="Song for this piece" onChange={(ev) => { swap([...(ev.target.files ?? [])].slice(0, 1)); ev.target.value = ""; }} />
        {/* Typed times are taken as they are, even when cuts follow the beat. */}
        <Moment name="Starts at" value={p.from} set={(s) => change(trim(piece, "from", s - piece.from, songs, lead, false))} /><Moment name="Stops at" value={p.to} set={(s) => change(trim(piece, "to", s - piece.to, songs, lead, false))} /></div>
      <div className="whole" ref={box}><svg viewBox={`0 0 ${e.length} 100`} preserveAspectRatio="none" aria-hidden="true"><path d={`M0 100${e.map((v, i) => `L${i} ${100 - v * 92}`).join("")}L${e.length} 100Z`} /></svg>
        <div className="lit" style={{ left: `${p.from / D * 100}%`, width: `${(p.to - p.from) / D * 100}%` }} {...grip("both")}><i className="tug from" {...grip("from")} /><i className="tug to" {...grip("to")} /></div></div>
      <div className="pair"><label className="slide"><span>Volume<b>{Math.round(piece.gain * 100)}</b></span><input type="range" min={0} max={2} step={.05} value={piece.gain} onChange={(ev) => change({ ...piece, gain: +ev.target.value })} /></label>
        {index > 0 && <label className="check"><input type="checkbox" checked={!!piece.blend} onChange={(ev) => change({ ...piece, blend: ev.target.checked })} />Fade in over the piece before</label>}
        {lead !== base && Math.abs(off) > .002 && Math.abs(off) <= .12 && <label className="check"><input type="checkbox" checked={!!base.own} onChange={(ev) => match(ev.target.checked)} />Match the beat of {lead.name} ({Math.abs(off * 100).toFixed(1)}% {off > 0 ? "faster" : "slower"})</label>}
        <button className="plain" onClick={listen}>Hear it in the reel</button><button className="plain" onClick={done}>Done</button></div>
      <p className="hint">Drag the lit part to play somewhere else in the song, or drag its ends to trim.{lead !== base && Math.abs(off) > .12 && ` This song has a different beat, so scene changes keep to ${lead.name}.`}</p>
    </div>
  );
}
