export type Tune = {
  speed: number; linger: number; hand: number; blur: number;
  pulse: number; punch: number; lean: number; grain: number; glow: number; bar: boolean;
};
/** Kept gentle on purpose. Heavy effects are what make a reel look machine-made. */
export const GENTLE: Tune = { speed: 1, linger: .5, hand: .5, blur: .45, pulse: .35, punch: .45, lean: .4, grain: .5, glow: .6, bar: true };
export type PageMark = { name: string; mode: "float" | "still"; strength: number };
export const NO_MARK: PageMark = { name: "", mode: "float", strength: .4 };
export type Slider = [key: "speed" | "linger" | "hand" | "blur" | "pulse" | "punch" | "lean" | "grain" | "glow", name: string, min: number, max: number];
export const MOTION: Slider[] = [["speed", "Scroll speed", .6, 1.6], ["linger", "Slow down on scenes", 0, 1], ["hand", "Uneven, like a hand", 0, 1], ["blur", "Motion blur", 0, 1.2], ["lean", "Camera lean", 0, 1]];
export const LIGHT: Slider[] = [["pulse", "Pulse on the beat", 0, 1], ["punch", "Hit on the drop", 0, 1], ["grain", "Film grain", 0, 1.5], ["glow", "Glow", 0, 1.5]];
