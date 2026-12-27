import type { SiteType } from "./types.ts";

export type SiteCut = "place" | "twist" | "dare" | "journey";
/** "wall" is only for photos. */
export type CutId = SiteCut | "wall";
export type Words = { first: string; second: string; ending: string; link: string };
type Lines = [first: string, second: string, ending: string];

export const SITE_NAMES: Record<SiteType, string> = { song: "One song", artist: "An artist", album: "An album", solo: "A solo", fan: "A fan space" };
export const CUTS: { id: CutId; name: string; about: string }[] = [
  { id: "place", name: "The place", about: "See the site through the letters, then fly through them" },
  { id: "twist", name: "The twist", about: "Plays like a video until a cursor clicks it open" },
  { id: "dare", name: "The dare", about: "Big words on the beat, then it opens like an eye" },
  { id: "journey", name: "Full journey", about: "Swipe the title away and scroll the whole site slowly" },
];

// Written the way people post: short, lower case, no slogans.
const HOOKS: Record<SiteType, Record<SiteCut, Lines>> = {
  song: {
    place: ["what if your favourite song", "was a place", "go walk around in it"],
    twist: ["looks like a music video", "but you can scroll it", "try it yourself"],
    dare: ["you know this song by heart", "bet you haven't seen it", "which song should i do next"],
    journey: ["one song", "keep scrolling", "that's the whole song"],
  },
  artist: {
    place: ["what if your favourite artist", "had a whole world", "go look around"],
    twist: ["looks like a film", "but you can scroll it", "try it yourself"],
    dare: ["you know every lyric", "ok but have you been here", "who should i do next"],
    journey: ["all the eras", "in one scroll", "which one's yours"],
  },
  album: {
    place: ["what if an album", "had a front door", "start at track one"],
    twist: ["looks like the album trailer", "but you can scroll it", "try it yourself"],
    dare: ["no skips on this album", "so walk through it", "which album next"],
    journey: ["every track", "top to bottom", "tell me your favourite track"],
  },
  solo: {
    place: ["what if one voice", "had its own sky", "go with headphones"],
    twist: ["looks like a teaser", "but you can scroll it", "try it yourself"],
    dare: ["everyone say thank you", "for this solo", "whose solo next"],
    journey: ["the whole solo", "in one scroll", "stay till the end"],
  },
  fan: {
    place: ["what if your favourite artist had a room", "you could sit in", "door's open"],
    twist: ["looks like a daydream", "but you can scroll it", "come hang out"],
    dare: ["long day", "come sit here", "send this to your concert friend"],
    journey: ["a quiet corner", "for the fans", "come by whenever"],
  },
};

export function wordsFor(type: SiteType, cut: CutId, url: string, title: string): Words {
  const [first, second, ending] = HOOKS[type][cut === "wall" ? "place" : cut], u = new URL(url);
  const local = /^(localhost|127\.|192\.168\.|10\.)/.test(u.hostname);
  return { first, second, ending, link: local ? title.toLowerCase() : u.hostname.replace(/^www\./, "") + (u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "")) };
}

/** A short name for the big letters at the end. */
export function shortName(title: string, link: string) {
  const name = title.split(/\s[|–—-]\s|:\s/)[0].trim(); return name && name.length <= 20 ? name : link.split("/")[0].split(".")[0].slice(0, 20) || name.slice(0, 20);
}
