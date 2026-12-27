import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE_TYPES, type Film } from "../types.ts";
import { shoot } from "./film.ts";

export const LIBRARY = join(process.cwd(), "library");
type Studio = { films: Map<string, Film>; queue: string[]; stops: Set<string>; busy: string | null; ready: Promise<void> };
const store = globalThis as unknown as { studio?: Studio };
const studio: Studio = (store.studio ??= { films: new Map(), queue: [], stops: new Set(), busy: null, ready: load() });

async function load() {
  await mkdir(LIBRARY, { recursive: true });
  for (const id of await readdir(LIBRARY)) {
    try {
      const f: Film = JSON.parse(await readFile(join(LIBRARY, id, "film.json"), "utf8"));
      if (!["done", "failed", "stopped"].includes(f.status)) { f.status = "stopped"; f.message = "The app closed while this was filming"; }
      studio.films.set(f.id, f);
    } catch { /* not a film folder */ }
  }
}
const save = async (f: Film) => { await mkdir(join(LIBRARY, f.id), { recursive: true }); await writeFile(join(LIBRARY, f.id, "film.json"), JSON.stringify(f)); };

async function next() {
  if (studio.busy || !studio.queue.length) return;
  const id = studio.queue.shift()!, f = studio.films.get(id)!; studio.busy = id;
  try { await shoot(f, join(LIBRARY, id), () => studio.stops.has(id), () => save(f)); }
  catch (e) { console.error(e); f.status = "failed"; f.message = String((e as Error).message ?? e).split("\n")[0].slice(0, 300); await save(f); }
  studio.busy = null; studio.stops.delete(id); void next();
}

export async function list() {
  await studio.ready;
  return [...studio.films.values()].sort((a, b) => b.created - a.created).map(({ looks: _l, scroll: _s, ...f }) => f);
}
export async function get(id: string) { await studio.ready; return studio.films.get(id); }

export async function add(b: Record<string, unknown>) {
  await studio.ready;
  const raw = String(b.url ?? "").trim(); let link: URL;
  try { link = new URL(/^https?:\/\//i.test(raw) ? raw : /^(localhost|127\.)/i.test(raw) ? `http://${raw}` : `https://${raw}`); } catch { return null; }
  if (!/^(localhost|.+\..+)$/.test(link.hostname)) return null;
  const f: Film = {
    id: `${link.hostname.replace(/[^a-z0-9]+/gi, "-")}-${Date.now().toString(36)}`, url: link.href,
    type: SITE_TYPES.find((t) => t === b.type) ?? "song", layout: b.layout === "phone" ? "phone" : "wide",
    click: String(b.click ?? "").trim().slice(0, 80), hide: String(b.hide ?? "").replace(/[{}<>]/g, "").trim().slice(0, 300),
    seconds: Number(b.seconds) ? Math.min(Math.max(Math.round(Number(b.seconds)), 8), 240) : 0,
    status: "queued", message: "Waiting for the film before it", frames: 0, total: 0, title: link.hostname, created: Date.now(), reachedEnd: false, looks: [], scroll: [], notes: [],
  };
  studio.films.set(f.id, f); studio.queue.push(f.id); await save(f); void next(); return f;
}
const unqueue = (id: string) => { const q = studio.queue.indexOf(id); if (q >= 0) studio.queue.splice(q, 1); return q >= 0; };
export async function stop(f: Film) {
  if (unqueue(f.id)) { f.status = "stopped"; f.message = "Stopped"; await save(f); } else if (studio.busy === f.id) studio.stops.add(f.id);
}
export async function remove(f: Film) {
  if (studio.busy === f.id) return false;
  unqueue(f.id); studio.films.delete(f.id); await rm(join(LIBRARY, f.id), { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); return true;
}
/** Only this app's own page may change things. */
export const own = (req: Request) => /^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.get("host") ?? "") && req.headers.get("origin") === `http://${req.headers.get("host")}`;
export const no = (status: number, error: string) => Response.json({ error }, { status });
