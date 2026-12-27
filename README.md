# Dropcut

Paste a website link and get a 1080x1920 Instagram reel, cut to a song.

    npm install
    npm run dev      # http://localhost:5230

Needs Google Chrome installed. Films and saved reels are kept in `library/`.

It films the whole page top to bottom, one fully drawn frame at a time, then offers four cuts: three short ones with different hooks, and a longer one. After the hook, every cut is one unbroken scroll from top to bottom.

A long site is filmed for longer and split into parts at its own scene changes, so no reel has to rush. Each part has its own opening and ending, and the song carries on between them.

| File | What to change there |
|---|---|
| `lib/hooks.ts` | Opening and closing lines for each kind of site |
| `lib/director.ts` | How fast the scroll moves, and which scenes it slows down for |
| `lib/parts.ts` | When a site becomes several reels, and where it is split |
| `lib/render.ts` | Colour looks, effects, text style and motion |
| `lib/tune.ts` | The fine-tuning sliders and their starting values |
| `lib/lettering.ts` | Fonts, and how "Automatic" picks a text style |
| `lib/stage3d.ts` | The 3D browser window in "The twist" |
| `lib/mix.ts` | How the song is muffled and opened, hits and whooshes |
| `lib/song.ts` | Beat and drop detection, the built-in track |
| `lib/server/film.ts` | How a site is opened, scrolled and filmed |
| `lib/server/clock.js` | The page clock that keeps filming smooth |

Sites that time their visuals to playing audio won't match while filming, because the page clock runs slower than real time.
