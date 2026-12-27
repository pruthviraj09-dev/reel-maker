export const FPS = 30;
/** One picture measurement is kept for every SAMPLE filmed frames. */
export const SAMPLE = 6;
export const SITE_TYPES = ["song", "artist", "album", "solo", "fan"] as const;
export type SiteType = (typeof SITE_TYPES)[number];
export const PHOTO_KINDS = ["moments", "trip", "artist", "fan", "work"] as const;
export type PhotoType = (typeof PHOTO_KINDS)[number];
/** Its size, and the point that should stay in view, from 0 to 1. */
export type Photo = { w: number; h: number; x: number; y: number;
  /** For a video clip: how many frames it has. The picture itself is a still from it. */
  clip?: number };
export const clipUrl = (id: string, n: number, f: number) => `/api/films/${id}/frames/${String(n).padStart(5, "0")}-${String(f).padStart(3, "0")}.jpg`;
export type Look = { light: number; colour: number; detail: number; change: number };
export type Film = {
  id: string; url: string; type: SiteType; layout: "wide" | "phone"; click: string; hide: string; seconds: number;
  status: "queued" | "opening" | "scouting" | "filming" | "done" | "failed" | "stopped";
  message: string; frames: number; total: number; title: string; created: number; reachedEnd: boolean;
  looks: Look[]; scroll: number[]; notes: string[];
  /** Only for a set of photos. Its pictures are kept the way filmed frames are. */
  photos?: Photo[]; about?: PhotoType;
};
export type FilmSummary = Omit<Film, "looks" | "scroll">;
export const isActive = (f: FilmSummary) => ["queued", "opening", "scouting", "filming"].includes(f.status);
export const frameUrl = (id: string, n: number) => `/api/films/${id}/frames/${String(n).padStart(5, "0")}.jpg`;
export const smallUrl = (id: string, n: number) => `/_next/image?url=${encodeURIComponent(frameUrl(id, n))}&w=640&q=75`;
/** A small version for strips and timelines. */
export const thumbUrl = (id: string, n: number) => `/_next/image?url=${encodeURIComponent(frameUrl(id, n))}&w=256&q=75`;
