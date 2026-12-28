import type { PhotoType, SiteType } from "./types.ts";

/** Ready-made lines to pick from. An opening is two short lines: a set-up, then what it turns into. */
export type Ideas = { openings: [first: string, second: string][]; endings: string[] };

export const SITE_IDEAS: Record<SiteType, Ideas> = {
  song: {
    openings: [["i couldn't stop playing this song", "so i built it"], ["close your eyes", "now scroll"], ["three minutes long", "a whole world wide"], ["put your headphones on", "ready"], ["this song has weather", "come outside"], ["it was just a song", "until this"], ["on repeat since march", "here's why"], ["you've heard it", "never like this"]],
    endings: ["go walk around in it", "play it again", "which song should i do next", "send this to who you thought of", "same song tomorrow", "link's on my page"],
  },
  artist: {
    openings: [["some voices", "turn into places"], ["i grew up on this voice", "so i made it a home"], ["every fan knows this feeling", "come in"], ["one artist", "a hundred little rooms"], ["they'll never see this", "but you can"], ["the concert ended", "i didn't want to leave"], ["if their music", "had an address"], ["you know the voice", "meet the world"]],
    endings: ["who should i do next", "tag someone who'd cry", "which room is yours", "stay as long as you like", "now go play your favourite", "made by a fan, for fans"],
  },
  album: {
    openings: [["an album", "you can walk through"], ["track one", "is a door"], ["don't shuffle this one", "trust me"], ["twelve songs", "twelve rooms"], ["the cover was only", "the front page"], ["remember listening", "start to finish"], ["side a", "starts here"], ["i opened the booklet", "and fell in"]],
    endings: ["which track is yours", "no skips", "flip it over", "tell me your favourite track", "which album next", "now play it in order"],
  },
  solo: {
    openings: [["everyone else goes quiet", "listen"], ["one voice", "no hiding"], ["this part", "right here"], ["the lights go down", "just them"], ["wait for the high note", "wait"], ["thirty seconds", "i'll never get over"], ["they stepped forward", "and that was it"], ["you felt it too", "didn't you"]],
    endings: ["whose solo next", "rewind that", "stay till the last note", "go with headphones", "tell me you got chills", "stream the solo"],
  },
  fan: {
    openings: [["i made us a room", "come sit"], ["long day", "this is for you"], ["for everyone who", "stayed till the encore"], ["it's quiet in here", "just the music"], ["no shoes", "just songs"], ["if fans had", "a living room"], ["the kettle's on", "so is the album"], ["you're early", "come in anyway"]],
    endings: ["door's open", "come back whenever", "bring a friend", "send this to your concert friend", "save it for a bad day", "see you in here"],
  },
};

export const PHOTO_IDEAS: Record<PhotoType, Ideas> = {
  moments: {
    openings: [["nobody was posing", "that's why i kept these"], ["we didn't know", "these were the days"], ["found these today", "had to sit down"], ["a year", "in a few seconds"], ["just a normal week", "apparently not"], ["i almost deleted these", "glad i didn't"], ["before i forget", "look"], ["proof", "we were happy"]],
    endings: ["send this to them", "take me back", "print your photos", "more of this next year", "call your friends", "that's all of them"],
  },
  trip: {
    openings: [["we missed the train", "best mistake"], ["no plan", "all of this"], ["my boss thinks i'm sick", "i'm here"], ["three days", "felt like a month"], ["the group chat trip", "actually happened"], ["i said one photo", "sorry"], ["window seat", "worth it"], ["we got lost", "on purpose"]],
    endings: ["where should i go next", "save this for your trip", "book it", "tag who you'd take", "already planning the next one", "go before you're ready"],
  },
  artist: {
    openings: [["look at them", "just look"], ["every era", "still my favourite"], ["same person", "different century"], ["they walked on stage", "and i forgot my name"], ["this face", "that voice"], ["years apart", "same smile"], ["before the lights", "after the lights"], ["one artist", "too many good photos"]],
    endings: ["which era is yours", "stream the album", "see you at the show", "who's your first photo of them", "come back tomorrow", "send this to a fan"],
  },
  fan: {
    openings: [["i don't have a problem", "i have a collection"], ["my storage is full", "of this"], ["you had to be there", "row twelve"], ["ticket stubs", "and no regrets"], ["it started with one song", "now look"], ["my friends are worried", "i'm fine"], ["concert day", "still not over it"], ["for the ones", "who queued at 5am"]],
    endings: ["tell me what i missed", "who's coming next time", "send this to your concert friend", "same seats next year", "yes, i kept the ticket", "same time tomorrow"],
  },
  work: {
    openings: [["it started", "as a scribble"], ["nobody asked for this", "i made it anyway"], ["six versions later", "this one"], ["what i do", "all day"], ["here's what", "i've been hiding"], ["the brief said simple", "so"], ["small studio", "big year"], ["before you scroll", "one look"]],
    endings: ["more on my page", "which one would you pick", "let's make yours", "back to work", "tell me what to make next", "say hi"],
  },
};

export const VERSE_IDEAS: Ideas = {
  openings: [["read this", "with the sound on"], ["the line", "everyone skips"], ["whoever wrote this", "was not okay"], ["this verse", "found me at 2am"], ["you've sung it", "but have you read it"], ["headphones", "now"], ["for the one", "who needs this line"], ["just the words", "that's enough"]],
  endings: ["which line got you", "send this to them", "play it again", "which song next", "save it for tonight", "you know who this is about"],
};
export const CHAT_IDEAS: Ideas = {
  openings: [["i should have", "gone to sleep"], ["it's 2am", "and then this"], ["wait for", "the last message"], ["don't open it", "i opened it"], ["one text", "changed the week"], ["pov", "your phone lights up"], ["we hadn't talked", "in eight months"], ["read it", "to the end"]],
  endings: ["would you reply", "part two?", "send this to them", "what would you say", "to be continued", "tag who'd say this"],
};

export const CAST_IDEAS: Ideas = {
  openings: [["my pfp heard this song", "watch"], ["don't tap my profile picture", "you woke him up"], ["he's just a pfp", "until the chorus"], ["i drew him", "he learned the lyrics"], ["pov you're my pfp", "and this comes on"], ["he has one job", "sit still"], ["wait for the drop", "he can't"], ["my profile picture", "has main character energy"], ["press play", "and don't blink"]],
  endings: ["ok back to being a pfp", "which song next", "he's asleep again", "shh, act normal", "send this to your pfp", "same circle tomorrow", "tag who should be next"],
};
