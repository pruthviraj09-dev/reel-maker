import { thumbUrl, poseThumb, isActive, type FilmSummary } from "@/lib/types";

/** The film laid out as a strip of negatives. Slots fill in while it is being filmed. */
export function Strip({ film, count }: { film: FilmSummary; count: number }) {
  if (film.drawn) { const words = film.title.split(/\s+/).slice(0, 7); return <div className={`strip said ${film.drawn}`} aria-hidden="true">{words.map((w, i) => <span key={i}>{w}</span>)}</div>; }
  if (film.photos || film.cast) count = Math.min(count, Math.max(film.frames, 1));
  const total = film.status === "done" ? film.frames : Math.max(film.total, 1), shown = film.status === "scouting" ? 0 : film.frames;
  return (
    <div className={film.cast ? "strip people" : "strip"} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const n = Math.round((i / Math.max(count - 1, 1)) * (total - 1)), here = n < shown;
        return <div key={i} className={here ? "neg on" : isActive(film) ? "neg wait" : "neg"}>{here && <img src={film.cast ? poseThumb(film.id, n) : thumbUrl(film.id, n)} alt="" loading="lazy" decoding="async" />}</div>;
      })}
    </div>
  );
}
export function progress(f: FilmSummary) {
  if (f.status === "filming" && f.message === "Filming") { const left = Math.ceil((f.total - f.frames) / 30); return `Filming: ${left} ${left === 1 ? "second" : "seconds"} of footage to go`; }
  return f.message;
}
export async function send(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Something went wrong. Try again."); return d;
}
