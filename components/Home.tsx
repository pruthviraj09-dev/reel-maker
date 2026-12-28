"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { dropSong, keepSong } from "@/lib/keep";
import { readChat, titleOf } from "@/lib/chat";
import { linesOf, timed } from "@/lib/lyrics";
import { dropped, pictures, sendCast, unreadable } from "@/lib/recruit";
import { SITE_NAMES } from "@/lib/hooks";
import { CAST_LENGTHS, DEFAULT_CAST_LENGTH, isActive, MOST_POSES, SITE_TYPES, type DrawnKind, type FilmSummary, type PhotoType, type SiteType } from "@/lib/types";
import { MOST_PHOTOS, PHOTO_TYPES } from "@/lib/photos";
import { isVideo } from "@/lib/clip";
import { sendPhotos, unread } from "@/lib/negative";
import { progress, send, Strip } from "./Strip";

export function Home() {
  const router = useRouter(), [films, setFilms] = useState<FilmSummary[] | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [url, setUrl] = useState(""), [type, setType] = useState<SiteType>("song"), [layout, setLayout] = useState("wide"), [click, setClick] = useState(""), [hide, setHide] = useState(""), [seconds, setSeconds] = useState("");
  const [from, setFrom] = useState<"site" | "photos" | "cast" | DrawnKind>("site"), [about, setAbout] = useState<PhotoType>("moments"), [adding, setAdding] = useState<[number, number] | null>(null), [over, setOver] = useState(false), [ready, setReady] = useState("");
  const [people, setPeople] = useState<{ file: File; url: string }[]>([]), [track, setTrack] = useState<File | null>(null), [lines, setLines] = useState(""), [talk, setTalk] = useState("");
  const [castLength, setCastLength] = useState<number>(DEFAULT_CAST_LENGTH);
  const load = useCallback(() => fetch("/api/films").then((r) => r.json()).then(setFilms).catch(() => setError("The app isn't answering. Is it still running?")), []);
  useEffect(() => { void load(); }, [load]);
  const active = films?.some(isActive);
  useEffect(() => { if (!active) return; const t = setInterval(load, 1200); return () => clearInterval(t); }, [active, load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { const f = await send("/api/films", "POST", { url, type, layout, click, hide, seconds }); router.push(`/film/${f.id}`); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  async function choose(all: File[]) {
    const files = all.filter((f) => f.type.startsWith("image/") || isVideo(f) || /\.hei[cf]$/i.test(f.name)).slice(0, MOST_PHOTOS); setOver(false); setError(""); setReady(""); if (adding) return;
    if (!files.length) return setError("Those aren't photos or videos. Choose JPG, PNG, WebP or MP4 files.");
    setAdding([0, files.length]);
    try {
      const set = await send("/api/photos", "POST", { about }), { bad, kept } = await sendPhotos(set.id, files, (n) => setAdding([n, files.length])).catch(async (e) => { await send(`/api/films/${set.id}`, "DELETE").catch(() => {}); throw e; });
      if (!kept) { await send(`/api/films/${set.id}`, "DELETE"); throw new Error(unread(bad)); }
      if (bad.length) { setError(unread(bad)); setReady(set.id); await load(); } else router.push(`/film/${set.id}`);
    } catch (e) { setError((e as Error).message); }
    setAdding(null);
  }
  const meet = (files: File[]) => { const got = pictures(files); setOver(false); setError(""); if (!got.length) return setError("Those aren't pictures. Choose PNG, JPG or WebP files."); setPeople((had) => [...had, ...got.filter((f) => !had.some((h) => h.file.name === f.name && h.file.size === f.size)).map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, MOST_POSES)); };
  async function perform(e: React.FormEvent) {
    e.preventDefault(); if (adding) return; if (!people.length) return setError("Add at least one picture of your character first."); setError(""); setReady(""); setAdding([0, people.length]);
    try {
      const set = await send("/api/cast", "POST", { title: track?.name.replace(/\.[^.]+$/, ""), seconds: castLength }), undo = () => send(`/api/films/${set.id}`, "DELETE").catch(() => {}), { bad, kept } = await sendCast(set.id, people.map((p) => p.file), (n) => setAdding([n, people.length])).catch(async (e) => { await undo(); throw e; });
      if (!kept) { await undo(); throw new Error(unreadable(bad)); }
      if (track) await keepSong(set.id, track); if (lines.trim()) try { localStorage.setItem(`dropcut:lines:${set.id}`, lines); } catch { /* storage is full or off */ }
      if (bad.length) { setError(unreadable(bad)); setReady(set.id); await load(); } else router.push(`/film/${set.id}`);
    } catch (e) { setError((e as Error).message); }
    setAdding(null);
  }
  async function write(e: React.FormEvent) {
    e.preventDefault(); if (busy || (from !== "lyrics" && from !== "chat")) return; const chat = from === "chat", said = readChat(talk);
    if (chat ? !said.length : !linesOf(timed(lines) ?? { text: lines }).length) return setError(chat ? "Write the chat first, one message on each row." : "Add the lyrics first, one line on each row."); setBusy(true); setError("");
    try {
      const song = track?.name.replace(/\.[^.]+$/, ""), f = await send("/api/drawn", "POST", { kind: from, song, seconds: castLength, title: chat ? `Chat: ${titleOf({ title: "", msgs: said })}` : song });
      if (track) await keepSong(f.id, track); try { localStorage.setItem(`dropcut:lines:${f.id}`, chat ? talk : lines); } catch { throw new Error("This browser won't keep the words. Allow it to store data for this page, then try again."); }
      router.push(`/film/${f.id}`);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  async function remove(f: FilmSummary) {
    if (!confirm(`Delete ${f.photos ? "the photos in" : f.cast ? "the pictures in" : f.drawn ? "the words in" : "the film of"} "${f.title}" and every reel saved from it? This can't be undone.`)) return;
    try { await send(`/api/films/${f.id}`, "DELETE"); if (f.cast || f.drawn) await dropSong(f.id); await load(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <main className="home">
      <header className="top"><span className="mark">Dropcut</span></header>
      <div className="ask">
      <div className="ways" role="group" aria-label="Make a reel from"><button aria-pressed={from === "site"} onClick={() => { setFrom("site"); setError(""); }}>From a website</button><button aria-pressed={from === "photos"} onClick={() => { setFrom("photos"); setError(""); }}>From photos</button><button aria-pressed={from === "cast"} onClick={() => { setFrom("cast"); setError(""); }}>From my character</button><button aria-pressed={from === "lyrics"} onClick={() => { setFrom("lyrics"); setError(""); }}>From lyrics</button><button aria-pressed={from === "chat"} onClick={() => { setFrom("chat"); setError(""); }}>From a chat</button></div>
      {from === "cast" ? <form key="cast" className="paste" onSubmit={perform}>
        <h1 className="big">Your pfp acts out the song.</h1>
        <div className={over ? "drop over" : "drop"} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); void dropped(e.dataTransfer.items).then(meet, () => meet([])); }}>
          <input type="file" accept="image/*" multiple disabled={!!adding} aria-label="Pictures of your character" onChange={(e) => { meet([...(e.target.files ?? [])]); e.target.value = ""; }} />
          {adding ? <><b role="status">Cutting out {Math.min(adding[0] + 1, adding[1])} of {adding[1]}</b><progress value={adding[0]} max={adding[1]} aria-label="Cutting out pictures" /></> : <><b>{people.length ? "Add more pictures" : "Choose pictures of your character"}</b><span>One is enough. More poses and faces give them more to act with. You can drop a whole folder here.</span></>}
        </div>
        <div className="troupe">{people.map((p, i) => <button key={p.url} type="button" disabled={!!adding} onClick={() => { URL.revokeObjectURL(p.url); setPeople(people.filter((_, k) => k !== i)); }} aria-label={`Take out ${p.file.name}`} title={`Take out ${p.file.name}`}><img src={p.url} alt="" /></button>)}{!adding && <label className="plain file">Choose a folder<input type="file" multiple {...{ webkitdirectory: "" }} onChange={(e) => { meet([...(e.target.files ?? [])]); e.target.value = ""; }} /></label>}</div>
        <div className="brief">
          <div className="songbox"><b>Song</b><label className="plain file">{track ? "Change the song" : "Choose a song or video"}<input type="file" accept="audio/*,video/*,.mov,.mkv" disabled={!!adding} onChange={(e) => { setTrack(e.target.files?.[0] ?? track); e.target.value = ""; }} /></label><p className="hint">{track ? track.name : "MP3, MP4 or similar. Without one, a built-in track plays."}</p></div>
          <label className="linebox"><b>Lyrics</b><textarea rows={5} value={lines} disabled={!!adding} onChange={(e) => setLines(e.target.value)} placeholder={"One line on each row.\nEnglish, Hindi or Hinglish."} /></label>
        </div>
        <label className="linebox"><b>Reel length</b><select value={castLength} onChange={(e) => setCastLength(Number(e.target.value))} disabled={!!adding}>{CAST_LENGTHS.map((length) => <option key={length} value={length}>{length === 60 ? "1 minute" : `${length} seconds`}</option>)}</select></label>
        {error && <p className="bad" role="alert">{error} {ready && <Link href={`/film/${ready}`}>Carry on with the rest</Link>}</p>}
        <button className="go wide" disabled={!!adding}>{adding ? "Getting them ready" : "Make the reel"}</button>
      </form> : from === "lyrics" || from === "chat" ? <form key={from} className="paste" onSubmit={write}>
        <h1 className="big">{from === "chat" ? "Tell a story in texts." : "Just the words, moving."}</h1>
        {from === "chat" ? <label className="linebox"><b>Chat</b><textarea rows={9} value={talk} disabled={busy} onChange={(e) => setTalk(e.target.value)} placeholder={"[Tuesday, 2:14 AM]\nMaya: are you up\nMe: no\nMaya: ...\nMaya: come outside"} /><span className="hint">One message on each row. &ldquo;Me&rdquo; is you, square brackets make a note in the middle, and three dots show somebody typing and stopping.</span></label>
        : <label className="linebox"><b>Lyrics</b><textarea rows={8} value={lines} disabled={busy} onChange={(e) => setLines(e.target.value)} placeholder={"One line on each row.\nEnglish, Hindi or Hinglish."} /></label>}
        <div className="songbox"><b>Song</b><label className="plain file">{track ? "Change the song" : "Choose a song or video"}<input type="file" accept="audio/*,video/*,.mov,.mkv" disabled={busy} onChange={(e) => { setTrack(e.target.files?.[0] ?? track); e.target.value = ""; }} /></label><p className="hint">{track ? track.name : "MP3, MP4 or similar. Without one, a built-in track plays."}</p></div>
        {from === "lyrics" && <label className="linebox"><b>Reel length</b><select value={castLength} onChange={(e) => setCastLength(Number(e.target.value))} disabled={busy}>{CAST_LENGTHS.map((length) => <option key={length} value={length}>{length === 60 ? "1 minute" : `${length} seconds`}</option>)}</select></label>}
        {error && <p className="bad" role="alert">{error}</p>}
        <button className="go wide" disabled={busy}>{busy ? "Getting it ready" : "Make the reel"}</button>
      </form> : from === "photos" ? <>
        <h1 className="big">Drop in photos. Get a reel.</h1>
        <label className={over ? "drop over" : "drop"} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); void choose([...e.dataTransfer.files]); }}>
          <input type="file" accept="image/*,video/*,.mov,.mkv" multiple disabled={!!adding} onChange={(e) => { void choose([...(e.target.files ?? [])]); e.target.value = ""; }} />
          {adding ? <><b role="status">Adding {Math.min(Math.floor(adding[0]) + 1, adding[1])} of {adding[1]}</b><progress value={adding[0]} max={adding[1]} aria-label="Adding photos" /></> : <><b>Choose photos and clips</b><span>or drop them here, up to {MOST_PHOTOS}. The first 15 seconds of each video are kept.</span></>}
        </label>
        {error && <p className="bad" role="alert">{error} {ready && <Link href={`/film/${ready}`}>Carry on with the rest</Link>}</p>}
        <fieldset className="row"><legend>What are they photos of?</legend>{PHOTO_TYPES.map(([id, name]) => <label key={id} className="pick"><input type="radio" name="about" checked={about === id} onChange={() => setAbout(id)} /><span>{name}</span></label>)}</fieldset>
      </> :
      <form key="site" className="paste" onSubmit={submit}>
        <label className="big" htmlFor="url">Paste a website. Get a reel.</label>
        <div className="link"><input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yoursite.com" inputMode="url" autoComplete="off" spellCheck={false} required /><button className="go" disabled={busy}>{busy ? "Starting" : "Film it"}</button></div>
        {error && <p className="bad" role="alert">{error}</p>}
        <fieldset className="row"><legend>What is the site about?</legend>{SITE_TYPES.map((t) => <label key={t} className="pick"><input type="radio" name="type" checked={type === t} onChange={() => setType(t)} /><span>{SITE_NAMES[t]}</span></label>)}</fieldset>
        <details>
          <summary>Filming options</summary>
          <div className="more">
            <label>Page layout<select value={layout} onChange={(e) => setLayout(e.target.value)}><option value="wide">Tablet, more of the scene</option><option value="phone">Phone, bigger text</option></select></label>
            <label>Length of the take<select value={seconds} onChange={(e) => setSeconds(e.target.value)}><option value="">Fit it to the page</option><option value="20">20 seconds</option><option value="40">40 seconds</option><option value="60">60 seconds</option><option value="90">90 seconds</option><option value="120">2 minutes</option><option value="180">3 minutes</option><option value="240">4 minutes</option><option value="300">5 minutes</option></select></label>
            <label>Click this first<input value={click} onChange={(e) => setClick(e.target.value)} placeholder="Enter" /></label>
            <label>Hide these parts<input value={hide} onChange={(e) => setHide(e.target.value)} placeholder="#menu, .player" spellCheck={false} /></label>
          </div>
        </details>
      </form>}
      </div>
      {films && films.length > 0 && <section className="shelf" aria-label="Your films">
        {films.map((f) => <article key={f.id}>
          <div className="edge"><Link href={`/film/${f.id}`}>{f.title}</Link><span>{f.drawn ? (f.drawn === "chat" ? "A chat" : "Lyrics") : f.cast ? "A character" : f.photos ? PHOTO_TYPES.find(([id]) => id === f.about)?.[1] : SITE_NAMES[f.type]}</span><span className="grow">{f.drawn ? f.song ?? "Built-in track" : f.cast ? `${f.frames} ${f.frames === 1 ? "picture" : "pictures"}` : f.photos ? `${f.frames} ${f.frames === 1 ? "photo" : "photos"}` : f.status === "done" ? `${Math.round(f.frames / 30)} seconds` : progress(f)}</span>{!isActive(f) && <button onClick={() => remove(f)} aria-label={`Delete ${f.title}`}>Delete</button>}</div>
          <Link href={`/film/${f.id}`} tabIndex={-1} aria-hidden="true"><Strip film={f} count={14} /></Link>
        </article>)}
      </section>}
    </main>
  );
}
