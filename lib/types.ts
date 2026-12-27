export const FPS = 30;
/** One picture measurement is kept for every SAMPLE filmed frames. */
export const SAMPLE = 6;
export const SITE_TYPES = ["song", "artist", "album", "solo", "fan"] as const;
export type SiteType = (typeof SITE_TYPES)[number];
export type Look = { light: number; colour: number; detail: number; change: number };
export type Film = {
  id: string; url: string; type: SiteType; layout: "wide" | "phone"; click: string; hide: string; seconds: number;
  status: "queued" | "opening" | "scouting" | "filming" | "done" | "failed" | "stopped";
  message: string; frames: number; total: number; title: string; created: number; reachedEnd: boolean;
  looks: Look[]; scroll: number[]; notes: string[];
};
export type FilmSummary = Omit<Film, "looks" | "scroll">;
export const isActive = (f: FilmSummary) => ["queued", "opening", "scouting", "filming"].includes(f.status);
export const frameUrl = (id: string, n: number) => `/api/films/${id}/frames/${String(n).padStart(5, "0")}.jpg`;
/** A small version for strips and timelines. */
export const thumbUrl = (id: string, n: number) => `/_next/image?url=${encodeURIComponent(frameUrl(id, n))}&w=256&q=75`;
