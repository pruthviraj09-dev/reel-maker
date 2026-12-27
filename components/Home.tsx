"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SITE_NAMES } from "@/lib/hooks";
import { isActive, SITE_TYPES, type FilmSummary, type PhotoType, type SiteType } from "@/lib/types";
import { MOST_PHOTOS, PHOTO_TYPES } from "@/lib/photos";
import { isVideo } from "@/lib/clip";
import { sendPhotos, unread } from "@/lib/negative";
import { progress, send, Strip } from "./Strip";

export function Home() {
  const router = useRouter(), [films, setFilms] = useState<FilmSummary[] | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [url, setUrl] = useState(""), [type, setType] = useState<SiteType>("song"), [layout, setLayout] = useState("wide"), [click, setClick] = useState(""), [hide, setHide] = useState(""), [seconds, setSeconds] = useState("");
  const [from, setFrom] = useState<"site" | "photos">("site"), [about, setAbout] = useState<PhotoType>("moments"), [adding, setAdding] = useState<[number, number] | null>(null), [over, setOver] = useState(false), [ready, setReady] = useState("");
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
  async function remove(f: FilmSummary) {
    if (!confirm(`Delete ${f.photos ? "the photos in" : "the film of"} "${f.title}" and every reel saved from it? This can't be undone.`)) return;
    try { await send(`/api/films/${f.id}`, "DELETE"); await load(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <main className="home">
      <header className="top"><span className="mark">Dropcut</span></header>
      <div className="ask">
      <div className="ways" role="group" aria-label="Make a reel from"><button aria-pressed={from === "site"} onClick={() => { setFrom("site"); setError(""); }}>From a website</button><button aria-pressed={from === "photos"} onClick={() => { setFrom("photos"); setError(""); }}>From photos</button></div>
      {from === "photos" ? <>
        <h1 className="big">Drop in photos. Get a reel.</h1>
        <label className={over ? "drop over" : "drop"} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); void choose([...e.dataTransfer.files]); }}>
          <input type="file" accept="image/*,video/*,.mov,.mkv" multiple disabled={!!adding} onChange={(e) => { void choose([...(e.target.files ?? [])]); e.target.value = ""; }} />
          {adding ? <><b role="status">Adding {Math.min(Math.floor(adding[0]) + 1, adding[1])} of {adding[1]}</b><progress value={adding[0]} max={adding[1]} aria-label="Adding photos" /></> : <><b>Choose photos and clips</b><span>or drop them here, up to {MOST_PHOTOS}. The first 15 seconds of each video are kept.</span></>}
        </label>
        {error && <p className="bad" role="alert">{error} {ready && <Link href={`/film/${ready}`}>Carry on with the rest</Link>}</p>}
        <fieldset className="row"><legend>What are they photos of?</legend>{PHOTO_TYPES.map(([id, name]) => <label key={id} className="pick"><input type="radio" name="about" checked={about === id} onChange={() => setAbout(id)} /><span>{name}</span></label>)}</fieldset>
      </> :
      <form className="paste" onSubmit={submit}>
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
          <div className="edge"><Link href={`/film/${f.id}`}>{f.title}</Link><span>{f.photos ? PHOTO_TYPES.find(([id]) => id === f.about)?.[1] : SITE_NAMES[f.type]}</span><span className="grow">{f.photos ? `${f.frames} ${f.frames === 1 ? "photo" : "photos"}` : f.status === "done" ? `${Math.round(f.frames / 30)} seconds` : progress(f)}</span>{!isActive(f) && <button onClick={() => remove(f)} aria-label={`Delete ${f.title}`}>Delete</button>}</div>
          <Link href={`/film/${f.id}`} tabIndex={-1} aria-hidden="true"><Strip film={f} count={14} /></Link>
        </article>)}
      </section>}
    </main>
  );
}
