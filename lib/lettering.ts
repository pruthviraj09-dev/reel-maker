import type { CutId } from "./hooks.ts";
import type { SiteType } from "./types.ts";

export type FontId = "auto" | "elegant" | "plain" | "poster" | "typed" | "written" | "pixel";
export type Lettering = {
  font: FontId; size: number; color: string; weight: "auto" | "regular" | "bold"; slant: "auto" | "upright" | "italic"; caps: "auto" | "typed" | "upper" | "lower";
  align: "left" | "center" | "right"; letter: number; line: number; height: number; shadow: number;
  /** A strip of colour behind the words. */
  mark: boolean; markColor: string;
  /** The screen behind everything. Empty means the cut chooses. */
  back: string;
};
export const PLAIN: Lettering = { font: "auto", size: 1, color: "#ffffff", weight: "auto", slant: "auto", caps: "auto", align: "center", letter: 0, line: 1.2, height: 0, shadow: .5, mark: false, markColor: "#d62a17", back: "" };
export type Letterings = { opening: Lettering; ending: Lettering; lyrics: Lettering; captions: Lettering };

const FAMILY: Record<Exclude<FontId, "auto">, { name: string; css: string; regular: number; bold: number; scale: number }> = {
  elegant: { name: "Elegant", css: `"Bodoni Moda"`, regular: 500, bold: 800, scale: 1 },
  plain: { name: "Plain", css: `"Archivo Variable"`, regular: 500, bold: 800, scale: .84 },
  poster: { name: "Tall poster", css: `"Anton"`, regular: 400, bold: 400, scale: 1.05 },
  typed: { name: "Typewriter", css: `"Courier Prime"`, regular: 400, bold: 700, scale: .8 },
  written: { name: "Handwritten", css: `"Reenie Beanie"`, regular: 400, bold: 400, scale: 1.42 },
  pixel: { name: "Pixel", css: `"Pixelify Sans"`, regular: 400, bold: 700, scale: .95 },
};
export const FONT_NAMES: [FontId, string][] = [["auto", "Automatic"], ...Object.entries(FAMILY).map(([k, f]) => [k as FontId, f.name] as [FontId, string])];
export const loadFonts = () => Promise.all(Object.values(FAMILY).flatMap((f) => [`${f.regular} 80px ${f.css}`, `${f.bold} 80px ${f.css}`, `italic ${f.regular} 80px ${f.css}`, `italic ${f.bold} 80px ${f.css}`]).concat(`900 80px "Archivo Variable"`, `600 80px "Archivo Variable"`).map((f) => document.fonts.load(f, "abcABC")));

/** Turns "automatic" into a real font for this kind of site. Heavy is for words that fill the screen. */
export function face(l: Lettering, type: SiteType, heavy: boolean) {
  const auto = l.font === "auto", id = auto ? (heavy ? "plain" : type === "fan" ? "written" : "elegant") : l.font as Exclude<FontId, "auto">, f = FAMILY[id];
  const weight = heavy && auto && l.weight !== "regular" ? 900 : l.weight === "bold" || (heavy && l.weight === "auto") ? f.bold : f.regular, italic = l.slant === "italic" || (l.slant === "auto" && id === "elegant" && !heavy);
  return { font: (px: number) => `${italic ? "italic " : ""}${weight} ${px}px ${f.css}`, scale: heavy ? 1 : f.scale };
}
export const cased = (text: string, l: Lettering, heavy: boolean) => (l.caps === "upper" || (l.caps === "auto" && heavy) ? text.toUpperCase() : l.caps === "lower" ? text.toLowerCase() : text);
export const backdrop = (l: Lettering, type: SiteType, cut: CutId) => l.back || (type === "fan" && cut !== "dare" ? "#170f12" : "#000000");
