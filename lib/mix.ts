import type { Plan } from "./director.ts";
import { RATE, type Song } from "./song.ts";

/** Renders the reel's sound: the song muffled behind the hook, then wide open on the drop. */
export async function mix(plan: Plan, song: Song | null, effects: boolean) {
  const c = new OfflineAudioContext(2, Math.round(plan.duration * RATE), RATE), end = plan.duration, D = plan.drop, bus = c.createDynamicsCompressor(); bus.threshold.value = -6; bus.ratio.value = 6; bus.attack.value = .002; bus.release.value = .12; const out = c.createGain(); out.gain.value = .8; bus.connect(out).connect(c.destination); // room to spare, so nothing distorts
  if (song) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), hush = Math.max(D - .2, .05); s.buffer = song.buffer; f.type = "lowpass"; f.Q.value = .7;
    const round = plan.loop && D >= .3; // a loop goes back under the muffle it began with, so nothing jumps
    if (D < .3) g.gain.setValueAtTime(.92, 0); // no opening text, so the song starts wide open
    else {
      f.frequency.setValueAtTime(320, 0); f.frequency.exponentialRampToValueAtTime(520, hush); f.frequency.setValueAtTime(21000, D);
      g.gain.setValueAtTime(round ? .8 : 0, 0); if (!round) g.gain.linearRampToValueAtTime(.8, Math.min(.35, hush / 2)); g.gain.setValueAtTime(.8, hush); g.gain.linearRampToValueAtTime(0, Math.max(D - .1, hush + .01)); g.gain.setValueAtTime(0, D - .004); g.gain.linearRampToValueAtTime(.92, D);
    }
    if (plan.loop) { if (round) { f.frequency.setValueAtTime(21000, end - .7); f.frequency.exponentialRampToValueAtTime(320, end - .02); g.gain.setValueAtTime(.92, end - .7); g.gain.linearRampToValueAtTime(.8, end - .02); } }
    else { g.gain.setValueAtTime(.92, Math.max(plan.endingAt + .2, D)); g.gain.linearRampToValueAtTime(.7, end - plan.blackout); g.gain.linearRampToValueAtTime(0, end - .02); }
    s.connect(f).connect(g).connect(bus); s.start(Math.max(-plan.songStart, 0), Math.max(plan.songStart, 0));
  }
  if (effects) {
    const noise = c.createBuffer(1, RATE * 2, RATE), d = noise.getChannelData(0); let k = 11; for (let i = 0; i < d.length; i++) { k = (k * 16807) % 2147483647; d[i] = k / 1073741823 - 1; }
    const thump = (t: number, vol: number, from: number, len: number) => { if (t < 0) return; const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(34, t + len * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(bus); o.start(t); o.stop(t + len); };
    const air = (t: number, len: number, vol: number, a: number, b: number, rise: number) => { if (t < 0) { len += t; t = 0; } if (len < .05) return; const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = noise; n.loop = true; f.type = "bandpass"; f.Q.value = 1.1; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(.0005, t); g.gain.exponentialRampToValueAtTime(vol, t + len * rise); g.gain.exponentialRampToValueAtTime(.0005, t + len); n.connect(f).connect(g).connect(bus); n.start(t); n.stop(t + len); };
    if (D >= .3) {
    const click = (t: number, vol: number) => { air(t, .05, vol, 2600, 1800, .06); thump(t, vol * .5, 300, .05); };
    const first = plan.texts.find((x) => x.role === "first");
    if (plan.cut === "dare") for (const x of plan.texts.filter((x) => x.style === "slam")) { const n = x.role === "first" ? x.text.split(/\s+/).length : 1, gap = (x.end - x.start - .25) / n; for (let i = 0; i < n; i++) thump(x.start + i * gap, .7, 120, .22); }
    else if (plan.cut === "place" && first) [...first.text].forEach((ch, i) => { if (ch !== " ") click(first.start + i * .052, .1 + (i * 37 % 11) / 160); });
    else if (plan.cut === "twist") { click(D - .46, .5); }
    else if (plan.cut === "journey") air(D - .5, .5, .22, 400, 2600, .6);
    air(D - 1.1, 1.05, .3, 300, 5200, .93); thump(D, .8, 110, 1.1); air(D, .9, .3, 5000, 500, .02);
    }
    if (plan.theme === "ticket" && D > 1) for (let i = 0; i < 9; i++) air(D - .42 + i * .045, .06, .12 + (i * 5 % 3) * .04, 2600 + (i * 731 % 1900), 4600, .3);
    if (plan.cut === "twist" && plan.outro && !plan.loop) air(plan.endingAt + 1.65, .05, .4, 2600, 1800, .06);
    // Photos: a shutter on plain cuts, moving air or tearing paper on the rest.
    plan.slides?.forEach((s, i) => { if (s.group?.kind === "pile") s.group.photos.forEach((_, k) => { if (k) { thump(s.start + k * s.group!.beat, .2, 170, .09); air(s.start + k * s.group!.beat - .03, .07, .1, 1900, 900, .3); } }); else if (s.group?.kind === "rolls" && s.place >= 0) air(s.start, Math.min(s.end - s.start, 1.6), .07, 2400, 700, .15); if (!i || s.place < 0 || s.start < D + .2) return; if (s.change === "cut") { air(s.start - .02, .045, .1, 3400, 2200, .08); air(s.start + .045, .04, .06, 2400, 1700, .08); } else if (s.change === "paper") { for (let k = 0; k < 7; k++) air(s.start - s.took * .4 + k * s.took * .11, .07, .07 + (k * 5 % 3) * .025, 2600 + (k * 731 % 1900), 4200, .3); } else if (s.change === "melt" || s.change === "light") air(s.start - s.took / 2, s.took, .05, 500, 1800, .5); else air(s.start - s.took / 2, s.took, .15, 500, 3600, .5); });
    // Characters: air on the moving cuts, and a small pop when their face changes.
    plan.host?.list.forEach((b) => { if (b.pose >= 0 && !b.going && b.start < plan.endingAt) thump(b.turn, .2, 420, .08); });
    plan.acts?.list.forEach((a, i) => { if (i && a.start > D + .2) { if (a.into === "swipe" || a.into === "stripes") air(a.start - .22, .36, .15, 500, 3600, .5); else if (a.into === "zoom" || a.into === "circle" || a.into === "heart" || a.into === "dots") air(a.start - .2, .34, .1, 400, 2600, .4); else if (a.into === "paint") air(a.start - .22, .4, .11, 300, 1100, .4); else if (a.into === "glitch") for (let k = 0; k < 4; k++) air(a.start - .2 + k * .055, .03, .07, 5200 - k * 700, 2200, .05); else if (a.into === "fade") air(a.start - .2, .4, .035, 500, 1500, .5); else if (a.into === "flash") { thump(a.start, .4, 100, .4); air(a.start, .4, .14, 5000, 700, .03); } else air(a.start - .02, .045, .08, 3400, 2200, .08); } if (a.calm !== undefined) thump(a.turn, .22, 420, .1); });
    plan.stops.forEach((s, i) => { const next = plan.stops[i + 1]?.start ?? plan.endingAt; air(s.end - .05, next - s.end + .1, .045, 500, 2000, .5); });
  }
  return c.startRendering();
}
