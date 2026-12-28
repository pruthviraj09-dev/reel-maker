import { mkdir, open, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { MOST_PHOTOS } from "../photos.ts";
import { CAST_LENGTHS, DEFAULT_CAST_LENGTH, DRAWN_KINDS, MOST_POSES, PHOTO_KINDS, SITE_TYPES, type Film, type Photo, type Pose } from "../types.ts";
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
    seconds: Number(b.seconds) ? Math.min(Math.max(Math.round(Number(b.seconds)), 8), 300) : 0,
    status: "queued", message: "Waiting for the film before it", frames: 0, total: 0, title: link.hostname, created: Date.now(), reachedEnd: false, looks: [], scroll: [], notes: [],
  };
  studio.films.set(f.id, f); studio.queue.push(f.id); await save(f); void next(); return f;
}

/** An empty set of photos. The pictures are sent one at a time after this. */
export async function addPhotos(b: Record<string, unknown>) {
  await studio.ready; const now = Date.now();
  const f: Film = { id: `photos-${now.toString(36)}`, url: "", type: "song", layout: "phone", click: "", hide: "", seconds: 0, status: "done", message: "Done", frames: 0, total: 0, title: String(b.title ?? "").trim().slice(0, 60) || `Photos, ${new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`, created: now, reachedEnd: true, looks: [], scroll: [], notes: [], about: PHOTO_KINDS.find((x) => x === b.about) ?? "moments", photos: [] };
  studio.films.set(f.id, f); await save(f); return f;
}
/** A character with no pictures yet. */
export async function addCast(b: Record<string, unknown>) {
  await studio.ready; const now = Date.now();
  const f: Film = { id: `cast-${now.toString(36)}`, url: "", type: "song", layout: "phone", click: "", hide: "", seconds: CAST_LENGTHS.find(length => length === Number(b.seconds)) ?? DEFAULT_CAST_LENGTH, status: "done", message: "Done", frames: 0, total: 0, title: String(b.title ?? "").trim().slice(0, 60) || `Character, ${new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`, created: now, reachedEnd: true, looks: [], scroll: [], notes: [], cast: [] };
  studio.films.set(f.id, f); await save(f); return f;
}
/** A reel made only of words. The words and the song stay in the browser. */
export async function addDrawn(b: Record<string, unknown>) {
  await studio.ready; const now = Date.now(), drawn = DRAWN_KINDS.find((x) => x === b.kind); if (!drawn) return null; const text = (x: unknown) => String(x ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 60);
  const f: Film = { id: `${drawn}-${now.toString(36)}`, url: "", type: "song", layout: "phone", click: "", hide: "", seconds: CAST_LENGTHS.find((length) => length === Number(b.seconds)) ?? DEFAULT_CAST_LENGTH, status: "done", message: "Done", frames: 1, total: 1, title: text(b.title) || `${drawn === "chat" ? "Chat" : "Lyrics"}, ${new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`, created: now, reachedEnd: true, looks: [], scroll: [], notes: [], drawn, ...(text(b.song) ? { song: text(b.song) } : {}) };
  studio.films.set(f.id, f); await save(f); return f;
}
let turn: Promise<unknown> = Promise.resolve();
/** Keeps one more picture. They take turns, so two sent at once never land on the same number. */
export function addPhoto(f: Film, data: Uint8Array, p: Photo, clip?: Uint8Array) {
  const job = turn.then(async () => {
    if (f.frames >= MOST_PHOTOS) throw new Error(`A reel can hold ${MOST_PHOTOS} photos.`);
    const dir = join(LIBRARY, f.id, "frames"); await mkdir(dir, { recursive: true }); await writeFile(join(dir, `${String(f.frames).padStart(5, "0")}.jpg`), data); if (clip) await writeFile(join(dir, `${String(f.frames).padStart(5, "0")}.clip`), clip);
    f.photos!.push(p); f.frames = f.total = f.photos!.length; await save(f); return f;
  });
  turn = job.catch(() => {}); return job;
}
/** Keeps one more picture of a character. */
export function addPose(f: Film, data: Uint8Array, p: Pose) {
  const job = turn.then(async () => {
    if (f.frames >= MOST_POSES) throw new Error(`A character can have ${MOST_POSES} pictures.`);
    const dir = join(LIBRARY, f.id, "frames"); await mkdir(dir, { recursive: true }); await writeFile(join(dir, `${String(f.frames).padStart(5, "0")}.png`), data);
    f.cast!.push(p); f.frames = f.total = f.cast!.length; await save(f); return f;
  });
  turn = job.catch(() => {}); return job;
}
/** One frame out of a stored clip, read without loading the rest of it. */
export async function clipFrame(f: Film, n: number, frame: number) {
  const count = f.photos?.[n]?.clip ?? 0; if (frame >= count) return null; const file = await open(join(LIBRARY, f.id, "frames", `${String(n).padStart(5, "0")}.clip`));
  try { const head = Buffer.alloc(count * 4); await file.read(head, 0, head.length, 0); let at = head.length; for (let i = 0; i < frame; i++) at += head.readUInt32LE(i * 4); const out = Buffer.alloc(head.readUInt32LE(frame * 4)); await file.read(out, 0, out.length, at); return out; } finally { await file.close(); }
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
