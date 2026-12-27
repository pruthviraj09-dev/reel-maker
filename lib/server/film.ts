import { chromium, type Browser, type CDPSession, type Page } from "playwright-core";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { FPS, SAMPLE, type Film, type Look } from "../types.ts";

const LAYOUT = {
  wide: { width: 720, height: 1280, scale: 1.5 },
  phone: { width: 432, height: 768, scale: 2.5 },
};
/** Seconds. A take this long becomes about five reels. */
const LONGEST_TAKE = 300;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clock = readFile(join(process.cwd(), "lib/server/clock.js"), "utf8");

declare const __film: any;

/** Measures pictures in a spare tab: brightness, colour, detail, and change since the last one. */
async function makeMeter(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 27; c.height = 48;
    const g = c.getContext("2d", { willReadFrequently: true })!; let last: Uint8ClampedArray | null = null;
    (window as any).measure = async (b64: string) => {
      const img = new Image(); img.src = "data:image/jpeg;base64," + b64; await img.decode();
      g.drawImage(img, 0, 0, 27, 48); const d = g.getImageData(0, 0, 27, 48).data, n = d.length / 4;
      let light = 0, sq = 0, colour = 0, change = 0, edge = 0;
      for (let i = 0; i < d.length; i += 4) {
        const y = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; light += y; sq += y * y;
        colour += (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255;
        if (i >= 4) edge += Math.abs(d[i + 1] - d[i - 3]) / 255;
        if (last) change += (Math.abs(d[i] - last[i]) + Math.abs(d[i + 1] - last[i + 1]) + Math.abs(d[i + 2] - last[i + 2])) / 765;
      }
      last = d; light /= n;
      const r = (x: number) => Math.round(x * 1e4) / 1e4;
      return { light: r(light), colour: r(colour / n), detail: r(Math.sqrt(Math.max(sq / n - light * light, 0)) + edge / n), change: r(change / n) };
    };
  });
  return (b64: string): Promise<Look> => page.evaluate((b) => (window as any).measure(b), b64);
}

type Gate = { sure: boolean; hold: boolean; says: boolean; id: string; ways: { x: number; y: number; name: string; start: boolean }[] };
/** Gets past "tap to enter" screens, which can sit on top of a page that already scrolls. */
async function enter(page: Page, film: Film, change: () => Promise<number>) {
  const gate = () => page.evaluate(() => __film.gate()).catch(() => null) as Promise<Gate | null>, note = (n: string) => { if (!film.notes.includes(n)) film.notes.push(n); };
  // A layer over the page is only in the way if scrolling underneath it changes nothing you can see.
  const hidden = async () => {
    if ((await page.evaluate(() => __film.scroller())).range < 40) return true;
    await change(); const still = await change(); await page.evaluate(() => __film.peek(.3)); await wait(1200); const moved = await change(); await page.evaluate(() => __film.peek(0)); await wait(500); return moved < Math.max(still * 2, .02);
  };
  for (let round = 0; round < 4; round++) {
    let g = await gate(); if (!g) return;
    // Loading screens leave by themselves, so give those time first.
    for (const end = Date.now() + 15_000; g && !g.ways.length && !g.says && Date.now() < end; g = await gate()) await wait(500);
    if (!g || !(g.sure || (await hidden()))) return;
    const locked = (await page.evaluate(() => __film.scroller())).range < 40, id = g.id, gone = async (ms: number) => { for (const end = Date.now() + ms; Date.now() < end; ) { await wait(300); if ((await gate())?.id !== id) return true; } return false; };
    // A page without a scrollbar may simply be one full-screen scene, so only press what clearly says it starts something.
    const ways = locked && !g.sure ? g.ways.filter((w) => w.start) : g.ways; if (locked && !g.sure && !ways.length && !g.says) return;
    const middle = { x: page.viewportSize()!.width / 2, y: page.viewportSize()!.height / 2, name: "", start: false }; let opened = false;
    for (const w of [...ways, middle]) {
      await page.mouse.move(w.x, w.y); await page.mouse.down(); await wait(g.hold ? 3500 : 60); await page.mouse.up();
      if ((opened = await gone(w.start ? 12_000 : 7000))) { note(w.name ? `Pressed "${w.name}" to get into the site.` : "Tapped the start screen to get into the site."); break; }
    }
    if (!opened) { await page.keyboard.press("Enter"); opened = await gone(4000); }
    if (!opened) { if (locked && !g.sure) return; throw new Error(`A start screen covers this site and nothing on it would open${g.ways[0]?.name ? ` (tried "${g.ways[0].name}")` : ""}. Under Filming options, type the words on its button in "Click this first".`); }
    await wait(1500);
  }
}

/** Downloads slip now and then. One missing font can push a title off the screen for the whole take, so try again. */
async function mend(page: Page, film: Film) {
  let left = 0; for (let i = 0; i < 3; i++) { left = await within(12_000, page.evaluate(() => __film.mend()) as Promise<number>).catch(() => left); if (!left) return; await wait(1200); }
  const n = "Some fonts or pictures wouldn't download, so parts of the site may look different."; if (!film.notes.includes(n)) film.notes.push(n);
}

async function open(page: Page, film: Film, change: () => Promise<number>) {
  await page.goto(film.url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForLoadState("load", { timeout: 30_000 }).catch(() => { if (!film.notes.some((n) => n.startsWith("The page was still"))) film.notes.push("The page was still loading files after 30 seconds."); });
  await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
  await wait(2500);
  // Turn down cookie banners so they don't sit in the shot.
  const no = page.getByRole("button", { name: /^\s*(reject|decline|deny|refuse|only necessary|necessary only|no,? thanks)/i }).first();
  if (await no.isVisible().catch(() => false)) await no.click({ timeout: 2000 }).catch(() => {});
  if (film.click) {
    // The name may be on the button itself, or only in its label for screen readers.
    const hit = page.getByRole("button", { name: film.click }).or(page.getByText(film.click, { exact: false })).locator("visible=true").first();
    await hit.click({ timeout: 8000 }).catch(() => { throw new Error(`Couldn't find anything on the page that says "${film.click}".`); });
    await wait(2500);
  }
  await enter(page, film, change);
  // Many sites lock scrolling behind a loading screen, so give them time to open up.
  const settle = async (ms: number) => {
    let s = await page.evaluate(() => __film.scroller());
    for (const end = Date.now() + ms; s.range < 40 && Date.now() < end; ) { await wait(400); s = await page.evaluate(() => __film.scroller()); }
    return s;
  };
  let s = await settle(film.click ? 15_000 : 12_000);
  if (s.range < 40 && !film.click) {
    const enter = page.getByRole("button", { name: /^\s*(enter|start|begin|explore|open|step inside|play)\b/i }).first();
    if (await enter.isVisible().catch(() => false)) { await enter.click({ timeout: 2000 }).catch(() => {}); s = await settle(8000); }
  }
  if (film.hide) await page.addStyleTag({ content: `${film.hide}{visibility:hidden!important}` });
  await page.addStyleTag({ content: "::-webkit-scrollbar{display:none!important}html{scrollbar-width:none!important}" });
  await mend(page, film); await wait(1200);
  return s as { range: number; screens: number };
}

/** Where the scroll should be at each frame: glides in and out, and lingers where the page looks best. */
function pace(weights: number[], count: number) {
  const lead = Math.round(FPS * 1.4), tail = Math.round(FPS * 2.4), n = Math.max(count - lead - tail, 1);
  const cost: number[] = [];
  for (let i = 0; i < 600; i++) {
    const x = i / 599, w = x * (weights.length - 1), k = Math.min(Math.floor(w), weights.length - 2), f = w - k;
    const edge = 1 + 2.2 * Math.exp(-x * 45) + 2.2 * Math.exp(-(1 - x) * 45);
    cost.push((weights.length > 1 ? weights[k] * (1 - f) + weights[k + 1] * f : 1) * edge);
  }
  const sum = [0]; for (const c of cost) sum.push(sum.at(-1)! + c);
  const out: number[] = Array(lead).fill(0); let k = 0;
  for (let i = 0; i < n; i++) {
    const want = sum.at(-1)! * i / Math.max(n - 1, 1);
    while (k < 599 && sum[k + 1] < want) k++;
    out.push(Math.min((k + (want - sum[k]) / (sum[k + 1] - sum[k])) / 600, 1));
  }
  while (out.length < count) out.push(1);
  return out;
}

/** Chrome can stop answering on heavy pages. Never wait on it forever. */
function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout; work.catch(() => {});
  return Promise.race([work, new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("Chrome stopped answering.")), ms); })]).finally(() => clearTimeout(timer));
}

/** Starts Chrome and opens the site, ready to film. */
export async function begin(film: Film) {
  const { width, height, scale } = LAYOUT[film.layout];
  const browser = await chromium.launch({
    channel: "chrome", headless: true,
    args: ["--mute-audio", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit", "--autoplay-policy=no-user-gesture-required"],
  }).catch((e) => { throw new Error(`Couldn't start Google Chrome. Is it installed? (${String(e).split("\n")[0]})`); });
  const close = () => within(8000, browser.close()).catch(() => {});
  try {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: "no-preference", acceptDownloads: false });
    await context.addInitScript({ content: await clock });
    const page = await context.newPage(), meter = await makeMeter(browser);
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    context.on("page", (p) => { if (p !== page) p.close().catch(() => {}); });
    const cdp: CDPSession = await context.newCDPSession(page);
    const snap = async (small = false) => (await within(15_000, cdp.send("Page.captureScreenshot", {
      // No clip here: it is measured from the top of the page, not the screen, so it goes blank once the page scrolls.
      format: "jpeg", quality: small ? 60 : 90, optimizeForSpeed: true,
    }))).data;
    const go = (at: number | null, steps: number, dt: number, perFrame: number) => within(30_000, page.evaluate(([at, steps, dt, per]) => __film.go(at, steps, dt, per), [at, steps, dt, perFrame] as [number | null, number, number, number]));
    const size = await within(180_000, open(page, film, async () => (await meter(await snap(true))).change)); await page.evaluate(() => __film.hold());
    return { page, meter: (b: string) => within(15_000, meter(b)), snap, go, size, close, middle: [width / 2, height / 2] as const };
  } catch (e) { await close(); throw e; }
}

/** How many times in a row the site may be reopened without filming at least two more seconds. */
const TRIES = 4;

export async function shoot(film: Film, dir: string, stopped: () => boolean, save: () => Promise<void>) {
  await mkdir(join(dir, "frames"), { recursive: true });
  film.status = "opening"; film.message = "Opening the site"; await save();
  let set = await begin(film);
  try {
    film.title = (await set.page.title()).trim().slice(0, 80) || new URL(film.url).hostname;
    const wheel = set.size.range < 40;
    if (wheel) film.notes.push("This page has no normal scrollbar, so it was filmed by turning the mouse wheel.");

    // Walk the page once so everything loads, and see where it looks best.
    let weights = [1, 1], screens = set.size.screens;
    if (!wheel) {
      film.status = "scouting"; const stops = 24, seen: Look[] = []; film.total = stops;
      for (let i = 0; i < stops && !stopped(); i++) {
        film.frames = i; film.message = "Walking the whole page once so everything loads";
        await set.go(i / (stops - 1), 24, 24, 4); await wait(40);
        seen.push(await set.meter(await set.snap(true)));
      }
      // Things further down only start downloading during that walk.
      await mend(set.page, film);
      if (seen.length > 1) {
        const score = seen.map((x) => x.colour * 1.2 + x.detail * 1.5 + (x.light < .04 ? -.4 : 0)), lo = Math.min(...score), hi = Math.max(...score);
        weights = score.map((x) => .75 + .7 * (x - lo) / Math.max(hi - lo, 1e-3));
      }
      screens = (await set.page.evaluate(() => __film.scroller())).screens; await set.go(0, 120, 24, 4);
    }

    // Long pages get a long take. The editor splits it into parts rather than rushing through it.
    const seconds = film.seconds || Math.round(Math.min(Math.max(screens * 2.2 + 6, 18), LONGEST_TAKE));
    film.seconds = seconds; film.total = seconds * FPS; film.frames = 0; film.status = "filming"; film.message = "Filming";
    const path = pace(weights, film.total); film.scroll = path.map((x) => Math.round(x * 1e4) / 1e4); await save();
    if (wheel) await set.page.mouse.move(...set.middle);

    let tries = 0, failedAt = -1;
    for (let i = 0; i < film.total; ) {
      if (stopped()) { film.status = "stopped"; film.message = "Stopped"; await save(); return; }
      try {
        if (wheel) await within(10_000, set.page.mouse.wheel(0, (path[i] - (path[i - 1] ?? 0)) * 14_000));
        await set.go(wheel ? null : path[i], 2, 500 / FPS, 2);
        const data = await set.snap(); if (i % SAMPLE === 0) film.looks[i / SAMPLE] = await set.meter(data);
        await writeFile(join(dir, "frames", `${String(i).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
        film.frames = ++i;
      } catch (e) {
        // Start Chrome again and pick the take up where it left off. A page scrolled by wheel can't be returned to the same spot.
        tries = failedAt >= 0 && i - failedAt < FPS * 2 ? tries + 1 : 1; failedAt = i; if (wheel || tries > TRIES) throw e;
        console.warn(`Reopening ${film.url} at frame ${i}: ${String((e as Error).message).split("\n")[0]}`);
        film.message = "Chrome stopped, so the site is being reopened where it left off"; await set.close(); set = await begin(film);
        const back = Math.max(i - 45, 0); await set.go(path[back], 40, 24, 4); for (let k = back; k < i; k++) await set.go(path[k], 2, 500 / FPS, 2); film.message = "Filming";
      }
    }
    film.reachedEnd = wheel || (await set.page.evaluate(() => __film.atEnd()));
    if (await set.page.evaluate(() => __film.tidied()).catch(() => 0)) film.notes.push("Hid a floating video player, because it would only film as a black box.");
    if (!film.reachedEnd) film.notes.push("The page grew while filming, so the very bottom may be missing.");
    film.status = "done"; film.message = "Done"; await save();
  } finally { await set.close(); }
}
