export const FPS = 30;
/** One picture measurement is kept for every SAMPLE filmed frames. */
export const SAMPLE = 6;
export const SITE_TYPES = ["song", "artist", "album", "solo", "fan"] as const;
export type SiteType = (typeof SITE_TYPES)[number];
export const DRAWN_KINDS = ["lyrics", "chat"] as const;
export type DrawnKind = (typeof DRAWN_KINDS)[number];
export const PHOTO_KINDS = ["moments", "trip", "artist", "fan", "work"] as const;
export type PhotoType = (typeof PHOTO_KINDS)[number];
/** Its size, and the point that should stay in view, from 0 to 1. */
export type Photo = { w: number; h: number; x: number; y: number;
  /** For a video clip: how many frames it has. The picture itself is a still from it. */
  clip?: number };
/** One picture of a character. `back` is the colour that was behind them, and `wear` the colour at the bottom of the picture. */
export type Pose = { name: string; w: number; h: number; frame: "close" | "whole" | "ride" | "card"; back: string; wear: number[] };
export const MOST_POSES = 40;
export const CAST_LENGTHS = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60] as const;
export const DEFAULT_CAST_LENGTH = CAST_LENGTHS[0];
export const poseUrl = (id: string, n: number) => `/api/films/${id}/frames/${String(n).padStart(5, "0")}.png`;
export const poseThumb = (id: string, n: number) => `/_next/image?url=${encodeURIComponent(poseUrl(id, n))}&w=256&q=75`;
export const clipUrl = (id: string, n: number, f: number) => `/api/films/${id}/frames/${String(n).padStart(5, "0")}-${String(f).padStart(3, "0")}.jpg`;
export type Look = { light: number; colour: number; detail: number; change: number };
export type Film = {
  id: string; url: string; type: SiteType; layout: "wide" | "phone"; click: string; hide: string; seconds: number;
  status: "queued" | "opening" | "scouting" | "filming" | "done" | "failed" | "stopped";
  message: string; frames: number; total: number; title: string; created: number; reachedEnd: boolean;
  looks: Look[]; scroll: number[]; notes: string[];
  /** Only for a set of photos. Its pictures are kept the way filmed frames are. */
  photos?: Photo[]; about?: PhotoType;
  /** Only for a character: every picture of them, cut out of its background. */
  cast?: Pose[];
  /** Only for reels that are drawn from words alone. `song` is the name of the song that was chosen, if any. */
  drawn?: DrawnKind; song?: string;
};
export type FilmSummary = Omit<Film, "looks" | "scroll">;
export const isActive = (f: FilmSummary) => ["queued", "opening", "scouting", "filming"].includes(f.status);
export const frameUrl = (id: string, n: number) => `/api/films/${id}/frames/${String(n).padStart(5, "0")}.jpg`;
export const smallUrl = (id: string, n: number) => `/_next/image?url=${encodeURIComponent(frameUrl(id, n))}&w=640&q=75`;
/** A small version for strips and timelines. */
export const thumbUrl = (id: string, n: number) => `/_next/image?url=${encodeURIComponent(frameUrl(id, n))}&w=256&q=75`;
