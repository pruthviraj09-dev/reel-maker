"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { frameUrl, isActive, type Film } from "@/lib/types";
import { Editor } from "./Editor";
import { progress, send, Strip } from "./Strip";

export function FilmPage({ id }: { id: string }) {
  const [film, setFilm] = useState<Film | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let gone = false, timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try { const r = await fetch(`/api/films/${id}`), d = await r.json(); if (gone) return; if (!r.ok) return setError(d.error); setFilm(d); if (isActive(d)) timer = setTimeout(load, 700); }
      catch { if (!gone) timer = setTimeout(load, 2000); }
    };
    void load(); return () => { gone = true; clearTimeout(timer); };
  }, [id]);
  if (film?.status === "done") return <Editor film={film} grown={setFilm} />;
  const shots = film?.status === "filming" && film.frames > 0;
  return (
    <main className="shoot">
      <header className="top"><Link href="/" className="mark">Dropcut</Link>{film && <span className="name">{film.title}</span>}</header>
      {error && <p className="bad" role="alert">{error}</p>}
      {film && <>
        <div className="live">{shots ? <img src={frameUrl(film.id, film.frames - 1)} alt="The newest filmed frame" /> : <div />}</div>
        <div className="say">
          <p className="big" role="status">{progress(film)}</p>
          {film.total > 0 && isActive(film) && <progress value={film.frames} max={film.total} aria-label={film.message} />}
          {isActive(film) ? <><p>Every frame is drawn in full before it is kept, so this takes longer than the reel. You can leave this page open and do something else.</p><button className="plain" onClick={() => send(`/api/films/${id}/stop`, "POST").catch((e) => setError(e.message))}>Stop filming</button></> : <Link className="plain" href="/">Film it again</Link>}
        </div>
        <Strip film={film} count={14} />
      </>}
    </main>
  );
}
