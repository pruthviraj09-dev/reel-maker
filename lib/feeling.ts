/** What a line of a song is about, in terms a small theatre can act on. */
export const MOODS = ["sad", "love", "happy", "angry", "calm", "hype", "cool", "dreamy", "shocked"] as const;
export type Mood = (typeof MOODS)[number];
export const PLACES = ["room", "street", "road", "stage", "roof", "cafe", "sky", "glow", "wall", "fury", "sea", "space", "dark", "hill"] as const;
export type PlaceId = (typeof PLACES)[number];
export const PLACE_NAMES: Record<PlaceId, string> = { room: "Bedroom at night", street: "City street", road: "On the road", stage: "On stage", roof: "Rooftop", cafe: "Café", sky: "In the clouds", glow: "Hearts", wall: "Painted wall", fury: "Burst of lines", sea: "Beach", space: "Space", dark: "One light", hill: "Hill with a tree" };
export const WEATHERS = ["none", "rain", "snow", "petals", "hearts", "notes", "confetti", "leaves", "fireflies", "embers", "stars"] as const;
export type Weather = (typeof WEATHERS)[number];
export const WEATHER_NAMES: Record<Weather, string> = { none: "Nothing", rain: "Rain", snow: "Snow", petals: "Petals", hearts: "Hearts", notes: "Music notes", confetti: "Confetti", leaves: "Leaves", fireflies: "Fireflies", embers: "Sparks", stars: "Falling stars" };
export const DOINGS = ["stand", "smile", "laugh", "adore", "cry", "mad", "gasp", "sleep", "smirk", "wink", "sing", "guitar", "listen", "ride", "jump", "peace", "heart", "coffee", "skate", "tip", "thumbs", "arms", "wave"] as const;
export type Doing = (typeof DOINGS)[number];
export const DOING_NAMES: Record<Doing, string> = { stand: "Just being themselves", smile: "Smiling", laugh: "Laughing", adore: "In love", cry: "Sad", mad: "Angry", gasp: "Shocked", sleep: "Sleepy", smirk: "Smirking", wink: "Winking", sing: "Singing", guitar: "Playing guitar", listen: "Listening to music", ride: "Riding", jump: "Jumping", peace: "Peace sign", heart: "Finger heart", coffee: "Holding a drink", skate: "Skating", tip: "Touching the cap", thumbs: "Thumbs up", arms: "Arms crossed", wave: "Waving" };
export type Tag = Mood | PlaceId | Weather | Doing | "night" | "day";

/** Which words mean what. English first, then Hindi in both scripts. A star stands for any ending. */
const WORDS: [words: string, tags: string][] = [
  ["cry*|cried|tear|tears|teardrop*|sob*|weep*|wept|rona|ro diya|roya*|roye|roti|aansu*|aansoo*|ashk*|रो|रोना|रोया|रोये|आँसू|आंसू|अश्क", "sad cry rain"],
  ["sad*|hurt*|pain*|broken|break my|broke my|heartbr*|ache*|aching|wound*|scar*|sorrow*|grief|dard|dukh*|gham|gam|toota|tuta|tooti|toote|tod|toda|todi|tod ke|zakhm|ghayal|दर्द|दुख|ग़म|गम|टूटा|टूटे|ज़ख्म", "sad cry"],
  ["miss|missing|missed|gone|where did you go|where are you|where have you|come back|don't go|dont go|don't leave|dont leave|why did you|kahan ho|kahan gaye|kahan gayi|kaha ho|kaha gaye|laut aa*|wapas aa*|कहाँ हो|कहाँ गए|लौट आ|lost you|without you|left me|leaving me|goodbye*|good bye|bye|farewell|alvida|judaa*|judai|bichhd*|bichad*|yaad*|yaadein|chhod*|chod*|tere bin|tere bina|tujh bin|याद|यादें|जुदा|अलविदा|बिन|बिना|तेरे बिन|छोड़", "sad cry street night"],
  ["alone|lonely|loneliness|nobody|no one|by myself|empty|emptiness|solitude|tanha*|akel*|khaali|khali|soona|तन्हा|अकेला|अकेले|अकेली|खाली|सूना", "sad dark"],
  ["silence|silent|quiet|whisper*|hush|khamosh*|chup|chupke|ख़ामोश|खामोश|खामोशी|चुप", "calm dark listen"],
  ["love|loves|loved|loving|lover*|in love|adore*|darling|baby|babe|honey|sweetheart|valentine|pyaar|pyar|ishq|ishk|mohabbat|muhabbat|prem|aashiq*|ashiq*|chahat|chaahat|sanam|jaan|jaana|jaanu|janam|jaaneman|saathiya|mehboob*|dilbar|प्यार|इश्क़|इश्क|मोहब्बत|प्रेम|आशिक़|आशिक|सनम|जान|जाना|जानम", "love adore heart hearts glow"],
  ["heart|hearts|heartbeat*|dil|dhadk*|दिल|धड़कन", "love heart hearts"],
  ["kiss*|lips|hug*|hold me|hold you|hold my hand|in my arms|embrace|baahon|bahon|baahein|honth|labon|बाहों|होंठ", "love adore petals"],
  ["beautiful|pretty|gorgeous|your eyes|these eyes|your smile|haseen|khoobsurat|khubsurat|aankh*|nazar*|nain*|noor|हसीन|ख़ूबसूरत|खूबसूरत|आँखें|आँखों|आंखें|आंखों|नज़र|नैना|नूर", "love wink petals"],
  ["happy|happiness|smile*|smiling|joy*|laugh*|haha*|giggle*|fun|celebrat*|khush*|hasi|hans*|muskur*|muskaan|maza|masti|खुश|ख़ुश|खुशी|हँसी|हंसी|मुस्कान|मस्ती", "happy smile laugh hill"],
  ["party|dance|dancing|danced|tonight we|club|dj|turn it up|get up|jump*|bounce|crowd|louder|loud|nach*|naach*|jhoom*|thumka|dhamaal|नाच|नाचो|झूम", "hype jump stage confetti"],
  ["sing*|sang|song*|melody|music|tune|lullaby|gaana|gana|gaa*|geet|naghma*|dhun|sur|sargam|गाना|गाने|गीत|धुन|सुर", "sing stage notes"],
  ["mic|microphone|stage|spotlight|encore|concert|band|drums|rock|rockstar|superstar|celebrity|famous|legend*", "hype sing stage confetti"],
  ["guitar*|strum*|string|strings|chord*|sitar|गिटार", "guitar notes stage"],
  ["headphone*|earphone*|airpod*|listen*|radio|on repeat|playlist|record player|vinyl|suno|sun le|sunna|सुनो|सुन", "calm listen room notes"],
  ["angry|anger|rage|hate*|fight*|fought|war|scream*|shout*|yell*|burn it|revenge|enemy|enemies|mad at|furious|gussa*|nafrat|jung|ladai|badla|cheekh*|गुस्सा|नफ़रत|नफरत|जंग|चीख", "angry mad fury embers"],
  ["fire|flame*|burn*|blaze|lit|aag|jal*|shola|angaar*|आग|जल|शोला", "hype fury embers mad"],
  ["shock*|surprise*|suddenly|oh my god|omg|what the|wow|no way|unbelievable|can't believe|achanak|hairaan|अचानक|हैरान", "shocked gasp fury"],
  ["afraid|scared|fear*|ghost*|nightmare*|haunt*|monster*|darr|dar|khauf|डर|ख़ौफ", "shocked gasp dark night"],
  ["sleep*|asleep|dream*|bed|pillow|yawn*|tired|wake me|neend|khwab*|khwaab*|sapna|sapne|sapno|soja|so ja|नींद|ख़्वाब|ख्वाब|सपना|सपने|सपनों", "dreamy sleep sky stars"],
  ["insomnia|can't sleep|awake|3 ?am|4 ?am|2 ?am|midnight|late night|jaag*|जाग|जागे", "sad listen room night"],
  ["night|nights|tonight|dark|darkness|raat|raatein|raaton|andhera|andhere|shab|रात|रातें|रातों|अंधेरा", "night roof dreamy"],
  ["moon*|chaand|chand|chandni|mahtab|चाँद|चांद|चाँदनी", "dreamy night roof stars"],
  ["star|stars|starlight|shooting star|taara|taare|taaron|sitaar*|तारा|तारे|तारों|सितारे|सितारों", "dreamy night space stars"],
  ["space|galaxy|universe|planet*|infinity|forever|eternity|cosmic|orbit|gravity|jahaan|jahan|kaynaat|duniya|दुनिया|जहाँ|कायनात", "dreamy space stars"],
  ["sky|skies|cloud|clouds|fly*|flew|wings|bird|birds|high|higher|heaven*|float*|aasman|aasmaan|aasma|badal|baadal|udd*|ud|udna|udaan|parinda*|आसमान|बादल|उड़|उड़ान|परिंदे", "dreamy happy jump sky"],
  ["fall|falling|fell|drown*|sink*|deep|gira|girta|doob*|डूब|गिर", "sad dreamy space"],
  ["rain|raining|rains|rainy|storm*|thunder|umbrella|wet|barish|baarish|baarishon|sawan|saawan|bheeg*|barsa*|barse|barso|boond*|बारिश|सावन|भीग|बरसात|बूँद|बूंद", "sad rain street"],
  ["snow*|winter|cold|freez*|frozen|ice|december|christmas|barf|sardi*|thand*|बर्फ|सर्दी", "calm snow street"],
  ["autumn|fall leaves|leaves|september|october|november|patjhad|patte|पतझड़|पत्ते", "calm leaves hill"],
  ["flower*|rose|roses|bloom*|garden|spring|petal*|blossom*|phool*|gulab|bahaar|bahar|gulshan|फूल|गुलाब|बहार", "love petals hill"],
  ["sun|sunshine|morning|sunrise|daylight|bright|new day|hope*|tomorrow|suraj|sooraj|subah|savera|roshni|umeed|सूरज|सुबह|सवेरा|रोशनी|उम्मीद", "happy smile hill day"],
  ["sunset|evening|golden|dusk|shaam|sham|dhalta|शाम|ढलता", "calm sea roof"],
  ["sea|ocean*|beach|wave|waves|shore|summer|sand|island|river|samandar|samundar|dariya|lehar*|leher*|kinara|kinare|saahil|समंदर|समुंदर|दरिया|लहर|लहरें|किनारे|साहिल", "calm sea day"],
  ["road|roads|highway|drive|driving|drove|ride|riding|car|bike|motorcycle|engine|wheels|speed|fast|faster|race|racing|miles|journey|travel*|map|gaadi|gadi|raasta|raaste|rasta|raah|raahein|raahon|safar|musafir|manzil|रास्ता|रास्ते|राह|राहें|राहों|सफ़र|सफर|मुसाफ़िर|मुसाफिर|मंज़िल|मंजिल", "cool ride road"],
  ["run*|ran|chase*|escape*|run away|runaway|leave this|free|freedom|go home|heading|bhaag*|azaad*|aazaad*|chal|chalo|chale|chalte|nikal*|भाग|आज़ाद|आजाद|चल|चलो|चले|चलते", "hype ride road"],
  ["home|house|room|window|door|mirror|walls|ghar|kamra|khidki|darwaza|aaina|घर|कमरा|खिड़की", "calm room listen"],
  ["street*|city|cities|town|downtown|corner|lights|neon|gali|galiyon|sheher|shehar|shahar|गली|गलियों|शहर", "cool street night"],
  ["coffee|tea|cafe|café|cup|chai|breakfast|sip|चाय|कॉफ़ी", "calm coffee cafe"],
  ["cool|swag*|style|stylish|boss|king|queen|fresh|flex*|money|cash|rich|drip|gold chain|haters|raja|rani|baadshah|badshah|paisa|राजा|बादशाह|पैसा", "cool arms wall smirk"],
  ["skate*|sneaker*|shoes|kick*|hood|block|squad|crew|homies", "cool skate wall"],
  ["cap|hat|hood up", "cool tip wall"],
  ["friend*|together|yaar|yaari|yaaron|dost*|saath|साथ|यार|यारी|दोस्त|दोस्ती", "happy peace wall"],
  ["peace|chill*|relax*|slow down|easy|okay|alright|sukoon|sukun|chain|araam|सुकून|चैन|आराम", "calm peace sea"],
  ["win|winner*|winning|won|champion*|victory|made it|top of the world|best|jeet*|जीत", "hype thumbs jump stage confetti"],
  ["strong*|stand|never give up|survive*|rise|rising|brave|power*|himmat|junoon|हिम्मत|जुनून", "hype arms stage embers"],
  ["hello|welcome|namaste|salaam|नमस्ते|सलाम", "happy wave"],
  ["wink*|flirt*|secret*|sweet|cute|shy|sharm*|sharara*|शरारत|शर्म", "love wink"],
  ["magic*|wonder*|miracle*|jaadu|jadoo|kamaal|जादू", "dreamy space stars adore"],
  ["wait*|remember*|memory|memories|yesterday|used to|old days|photo*|intezaar|intezar|purani|purane|bachpan|इंतज़ार|इंतजार|पुरानी|बचपन", "sad dreamy room listen"],
  ["crazy|insane|wild|mad|madness|pagal|paagal|deewan*|diwan*|पागल|दीवाना|दीवानी", "hype jump laugh"],
  ["please|sorry|forgive*|regret*|mistake*|fault|maaf*|galti|माफ़|माफ|गलती", "sad cry"],
  ["die|died|dying|dead|death|grave|kill*|blood|marna|mar jaa*|maut|मर|मौत", "sad angry dark"],
  ["breathe|breath|air|wind|breeze|hawa|hawaa*|saans|saansein|साँस|सांस|हवा", "calm hill leaves"],
];
const L = "\\p{L}\\p{M}", RULES = WORDS.map(([words, tags]) => ({ find: new RegExp(`(?<![${L}])(?:${words.split("|").sort((a, b) => b.length - a.length).map((x) => x.replace(/\*/g, `[${L}]*`).replace(/ /g, "\\s+")).join("|")})(?![${L}])`, "giu"), tags: tags.split(" ") as Tag[] }));
const NOT = new RegExp(`(?<![${L}])(?:no|not|never|don'?t|won'?t|can'?t|cannot|isn'?t|ain'?t|without|nahi|nahin|na|mat|नहीं|मत|ना)(?:\\s+[${L}']+){0,1}\\s*$`, "iu");
/** "Don't cry" is a kind thing to say, and "no love" is a sad one. */
const TURNED: Partial<Record<Mood, Tag>> = { sad: "calm", angry: "calm", love: "sad", happy: "sad", hype: "calm", calm: "sad", shocked: "cool" };

export type Reading = { tags: Partial<Record<Tag, number>>;
  /** The word that carries the line, counted from 0, or -1. */
  hit: number };
export function read(line: string): Reading {
  const tags: Reading["tags"] = {}, text = line.replace(/[’‘]/g, "'"); let hit = -1, most = 0;
  for (const { find, tags: means } of RULES) for (const m of text.matchAll(find)) {
    const before = text.slice(0, m.index), turned = NOT.test(before) && !/^(can't|no way|no one|without|never)/i.test(m[0]);
    for (const [i, t] of means.entries()) { const mood = (MOODS as readonly string[]).includes(t); if (turned && !mood && ((DOINGS as readonly string[]).includes(t) || t === "hearts" || t === "glow")) continue; const tag = turned && mood ? TURNED[t as Mood] ?? t : t; tags[tag] = (tags[tag] ?? 0) + (i < 2 ? 1 : .8); }
    // Longer matches say more than short ones, and a later word is usually the point of the line.
    const said = m[0].length + m.index! * .02; if (said > most) { most = said; hit = before.split(/\s+/).filter(Boolean).length; }
  }
  if (/!/.test(line)) tags.hype = (tags.hype ?? 0) + .4;
  return { tags, hit };
}

/** What each kind of picture feels like, and where it belongs. */
export const DOES: Record<Doing, { mood: Partial<Record<Mood, number>>; at: PlaceId[] }> = {
  stand: { mood: { cool: .7, calm: .7, sad: .6, dreamy: .5 }, at: ["street", "roof", "wall"] },
  smile: { mood: { happy: 2.2, love: 1, calm: .6 }, at: ["hill", "sky", "sea"] },
  laugh: { mood: { happy: 2.4, hype: 1.2 }, at: ["wall", "sky", "hill"] },
  adore: { mood: { love: 2.6, happy: .6, dreamy: .4 }, at: ["glow", "hill"] },
  cry: { mood: { sad: 2.8 }, at: ["street", "dark", "room"] },
  mad: { mood: { angry: 3, hype: .3 }, at: ["fury"] },
  gasp: { mood: { shocked: 3 }, at: ["fury", "dark"] },
  sleep: { mood: { dreamy: 2, calm: 1 }, at: ["space", "room", "sky"] },
  smirk: { mood: { cool: 2, love: .5 }, at: ["wall", "street", "roof"] },
  wink: { mood: { love: 1.4, happy: 1.2, cool: 1 }, at: ["glow", "wall", "cafe"] },
  sing: { mood: { hype: 1.6, happy: .8, love: .6, sad: .5, calm: .3 }, at: ["stage"] },
  guitar: { mood: { love: 1, calm: .9, hype: .9, dreamy: .6, happy: .5 }, at: ["stage", "hill", "roof"] },
  listen: { mood: { calm: 2, dreamy: 1.5, sad: 1, cool: .4 }, at: ["room", "roof", "space"] },
  ride: { mood: { cool: 1.6, hype: 1.1, calm: .3 }, at: ["road"] },
  jump: { mood: { hype: 2.4, happy: 1.8 }, at: ["sky", "stage"] },
  peace: { mood: { happy: 1.3, cool: 1.1, calm: .6 }, at: ["wall", "sea", "sky"] },
  heart: { mood: { love: 2.2, happy: .7 }, at: ["glow", "hill"] },
  coffee: { mood: { calm: 1.9, happy: .7, love: .5 }, at: ["cafe"] },
  skate: { mood: { cool: 1.8, happy: .8, hype: .7 }, at: ["wall", "street"] },
  tip: { mood: { cool: 1.9, calm: .4 }, at: ["street", "wall", "roof"] },
  thumbs: { mood: { happy: 1.2, hype: .8 }, at: ["wall", "stage"] },
  arms: { mood: { cool: 1.8, angry: .8, hype: .5 }, at: ["wall", "roof"] },
  wave: { mood: { happy: 1.1, calm: .7, sad: .5 }, at: ["hill", "street", "sea"] },
};
/** Where a mood goes when the words don't name a place. */
export const HOME: Record<Mood, { at: PlaceId[]; air: Weather[] }> = {
  sad: { at: ["street", "dark", "room"], air: ["rain", "none", "rain"] }, love: { at: ["glow", "hill", "roof"], air: ["hearts", "petals", "fireflies"] }, happy: { at: ["hill", "sky", "wall"], air: ["petals", "none", "none"] },
  angry: { at: ["fury", "street", "dark"], air: ["embers", "rain", "embers"] }, calm: { at: ["room", "cafe", "sea"], air: ["notes", "none", "none"] }, hype: { at: ["stage", "sky", "fury"], air: ["confetti", "none", "embers"] },
  cool: { at: ["wall", "roof", "street"], air: ["none", "none", "none"] }, dreamy: { at: ["space", "roof", "sky"], air: ["stars", "stars", "none"] }, shocked: { at: ["fury", "dark", "street"], air: ["none", "none", "none"] },
};

// What people tend to call their files.
const NAMES: [RegExp, Doing][] = [
  [/bike|scooter|motor|ride|riding|car\b|cycle|drive/, "ride"], [/guitar|ukulele/, "guitar"], [/sing|mic\b|mic-|mic_|micro|karaoke/, "sing"], [/head.?phone|earphone|listen|music/, "listen"], [/jump|dance|party|yay/, "jump"], [/skate/, "skate"], [/coffee|tea\b|cup|drink|boba/, "coffee"],
  [/finger.?heart|heart.?hand|heart.?sign/, "heart"], [/peace|victory|v-sign/, "peace"], [/thumb|like\b|ok\b|approve/, "thumbs"], [/wave|waving|hello|\bhi\b|bye/, "wave"], [/arms|crossed|pose|boss/, "arms"], [/cap|hat|tip/, "tip"],
  [/sad|cry|tear|upset|heartbr/, "cry"], [/angry|mad|rage|furious/, "mad"], [/shock|surpris|scared|wow|omg/, "gasp"], [/sleep|tired|yawn|zzz|nap/, "sleep"], [/laugh|lol|haha/, "laugh"], [/love|adore|crush|heart.?eyes/, "adore"], [/wink|tongue/, "wink"], [/smirk|cool|sly/, "smirk"], [/happy|smil|joy|grin/, "smile"],
];
export const doingOf = (name: string): Doing => { const n = name.toLowerCase(); return NAMES.find(([r]) => r.test(n))?.[1] ?? "stand"; };
