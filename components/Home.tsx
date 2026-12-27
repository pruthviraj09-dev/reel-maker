"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SITE_NAMES } from "@/lib/hooks";
import { isActive, SITE_TYPES, type FilmSummary, type SiteType } from "@/lib/types";
import { progress, send, Strip } from "./Strip";

export function Home() {
  const router = useRouter(), [films, setFilms] = useState<FilmSummary[] | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [url, setUrl] = useState(""), [type, setType] = useState<SiteType>("song"), [layout, setLayout] = useState("wide"), [click, setClick] = useState(""), [hide, setHide] = useState(""), [seconds, setSeconds] = useState("");
  const load = useCallback(() => fetch("/api/films").then((r) => r.json()).then(setFilms).catch(() => setError("The app isn't answering. Is it still running?")), []);
  useEffect(() => { void load(); }, [load]);
  const active = films?.some(isActive);
  useEffect(() => { if (!active) return; const t = setInterval(load, 1200); return () => clearInterval(t); }, [active, load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { const f = await send("/api/films", "POST", { url, type, layout, click, hide, seconds }); router.push(`/film/${f.id}`); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  async function remove(f: FilmSummary) {
    if (!confirm(`Delete the film of "${f.title}" and every reel saved from it? This can't be undone.`)) return;
    try { await send(`/api/films/${f.id}`, "DELETE"); await load(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <main className="home">
      <header className="top"><span className="mark">Dropcut</span></header>
      <form className="ask" onSubmit={submit}>
        <label className="big" htmlFor="url">Paste a website. Get a reel.</label>
        <div className="link"><input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yoursite.com" inputMode="url" autoComplete="off" spellCheck={false} required /><button className="go" disabled={busy}>{busy ? "Starting" : "Film it"}</button></div>
        {error && <p className="bad" role="alert">{error}</p>}
        <fieldset className="row"><legend>What is the site about?</legend>{SITE_TYPES.map((t) => <label key={t} className="pick"><input type="radio" name="type" checked={type === t} onChange={() => setType(t)} /><span>{SITE_NAMES[t]}</span></label>)}</fieldset>
        <details>
          <summary>Filming options</summary>
          <div className="more">
            <label>Page layout<select value={layout} onChange={(e) => setLayout(e.target.value)}><option value="wide">Tablet, more of the scene</option><option value="phone">Phone, bigger text</option></select></label>
            <label>Length of the take<select value={seconds} onChange={(e) => setSeconds(e.target.value)}><option value="">Fit it to the page</option><option value="20">20 seconds</option><option value="40">40 seconds</option><option value="60">60 seconds</option><option value="90">90 seconds</option><option value="120">2 minutes</option><option value="180">3 minutes</option><option value="240">4 minutes</option></select></label>
            <label>Click this first<input value={click} onChange={(e) => setClick(e.target.value)} placeholder="Enter" /></label>
            <label>Hide these parts<input value={hide} onChange={(e) => setHide(e.target.value)} placeholder="#menu, .player" spellCheck={false} /></label>
          </div>
        </details>
      </form>
      {films && films.length > 0 && <section className="shelf" aria-label="Your films">
        {films.map((f) => <article key={f.id}>
          <div className="edge"><Link href={`/film/${f.id}`}>{f.title}</Link><span>{SITE_NAMES[f.type]}</span><span className="grow">{f.status === "done" ? `${Math.round(f.frames / 30)} seconds` : progress(f)}</span>{!isActive(f) && <button onClick={() => remove(f)} aria-label={`Delete ${f.title}`}>Delete</button>}</div>
          <Link href={`/film/${f.id}`} tabIndex={-1} aria-hidden="true"><Strip film={f} count={14} /></Link>
        </article>)}
      </section>}
    </main>
  );
}
