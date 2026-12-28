# Dropcut

Paste a website link, drop in photos and video clips, bring your own cartoon character, or just type some words, and get a 1080x1920 Instagram reel, cut to a song.

    npm install
    npm run dev      # http://localhost:5230

Needs Google Chrome installed. Films and saved reels are kept in `library/`.

It films the whole page top to bottom, one fully drawn frame at a time, then offers four cuts: three short ones with different hooks, and a longer one. After the hook, every cut is one unbroken scroll from top to bottom.

Sites that start with a "tap to enter" screen are opened first: it presses the button that looks like the way in, or taps the screen, and checks that the page behind it shows. If it can't get in, it stops and says so. "Click this first" under Filming options names a button yourself. The longest take is 5 minutes.

A reel runs up to 59 seconds with its opening and ending. A site that needs longer is split into parts at its own scene changes, so no reel has to rush. Each part has its own opening and ending, and the song carries on between them.

Photo reels are 15 seconds unless you choose otherwise. Photos change on the beat, with nine transitions. Video clips play in between, without their own sound, and the first 15 seconds of each are kept. Any photo can carry its own words, kept clear of the subject unless you drag them somewhere else. Sets of ten or more open on rolling film, and some of the photos share a pile of prints, strips of film or a wall so they all get seen. Photos are resized and stripped of location data before they are kept.

Character reels take pictures of one character (one is enough, up to 40), a song and its lyrics. The background is cut away in the browser, and each line picks a picture, a place and the weather from what it says, in English, Hindi or Hinglish. The character blinks, breathes, moves on the beat and mouths the words. Any scene can be changed by hand. Lyrics with times in them (LRC) are used as they are; otherwise lines are spread over the beat and can be tapped in. The song stays in your browser.

Website reels can have a character in them too. Turn on "My character walks through it" and pick one: they walk or ride from scene to scene, stop, look, and react to the colours of the site and any lyrics. It is off unless you turn it on, and each scene can be changed or left without them.

Lyrics reels need only a song and its words. There are five styles (loud poster, night lights, notebook, typewriter and film titles), and each line is laid out to fill the screen. Pick a line on the timeline to change how it moves or which word stands out. Lines are synced to the vocals, or can be tapped in.

Chat reels tell a story in texts. Write one message on each row, like `Maya: are you up`. "Me" is you, `[Tuesday, 2:14 AM]` makes a note in the middle, and `...` shows somebody typing and stopping. Every message lands on the beat, and the chat sets the length, up to a minute. Messages, reactions and speed can be changed in the editor. The words of both kinds are kept in your browser, not in `library/`.

Photo and character reels can be any length from 15 seconds to 1 minute, and use the same length of the song.

Website and photo reels can use all of these. The others can use all but the themes, and chats have no lyrics:

- **Themes**: 90s camcorder, concert ticket, scrapbook or album booklet, each with its own opening, ending, fonts and transitions.
- **Lyrics**: paste the lines, then tap along once to time them.
- **Ideas**: ready-made opening and ending lines for each topic. Pick one, change it, or write your own.
- **Music cutting**: on the timeline, split the song, then trim, delete, repeat or reorder the pieces, or point one at another part of the song. Cuts land on the beat unless you turn that off. The song can also be the sound of a video file.
- **More songs**: "Add a song" puts another song in at the playhead, and any piece can switch songs. New songs are set to the same loudness, and to the same beat when they are within 4% of it. Pieces can fade into each other.
- **Zoom**: the slider, Ctrl and the wheel, or a pinch. Up close you can hit a single frame, and start and stop times can be typed.
- **Loop**: the last scene carries on under the first words, so the reel repeats with no visible join.

Photos with a similar shape or colour in them are lined up and cut together.

The editor fits phone screens, but `npm run dev` only answers this computer.

| File | What to change there |
|---|---|
| `lib/hooks.ts` | Opening and closing lines for each kind of site |
| `lib/director.ts` | How fast the scroll moves, and which scenes it slows down for |
| `lib/parts.ts` | When a site becomes several reels, and where it is split |
| `lib/photos.ts` | Photo reels: opening lines, how long each photo stays, which transitions are mixed |
| `lib/darkroom.ts` | The photo transitions themselves, and how photos drift |
| `lib/table.ts` | The pile, film strips and wall for big sets |
| `lib/themes.ts` | The themes: cards, frames, fonts and transitions |
| `lib/match.ts` | How alike two photos must be for a match cut, and how they are lined up |
| `lib/cast.ts` | Character reels: which picture, place and weather each line gets, and when |
| `lib/feeling.ts` | What the words of a line mean, in English and Hindi |
| `lib/cutout.ts`, `lib/puppet.ts` | Cutting a character out, finding the face, and making it move |
| `lib/host.ts`, `lib/walker.ts` | A character walking through a website: where they stop, how they react, how they are lit |
| `lib/places.ts`, `lib/theatre.ts` | The fourteen places and weather, and the camera, words, opening and ending |
| `lib/verse.ts` | Lyrics reels: the styles, their colours, and how lines move |
| `lib/chat.ts` | Chat reels: how a chat is read, its timing, and how the phone looks |
| `lib/lyrics.ts` | Where lyric lines go and how long they stay |
| `lib/clip.ts` | How video clips are read, and their longest length |
| `lib/render.ts` | Colour looks, effects, text style and motion |
| `lib/tune.ts` | The fine-tuning sliders and their starting values |
| `lib/lettering.ts` | Fonts, and how "Automatic" picks a text style |
| `lib/stage3d.ts` | The 3D browser window in "The twist" |
| `lib/ideas.ts` | The opening and ending lines people can pick from |
| `lib/cuts.ts` | How the song is split, trimmed and joined |
| `components/Timeline.tsx` | The timeline. Its colours for each topic are in `app/globals.css` |
| `lib/mix.ts` | How the song is muffled and opened, hits and whooshes |
| `lib/song.ts` | Beat and drop detection, the built-in track |
| `lib/server/film.ts` | How a site is opened, scrolled and filmed |
| `lib/server/clock.js` | The page clock that keeps filming smooth |

Sites that time their visuals to playing audio won't match while filming, because the page clock runs slower than real time.
