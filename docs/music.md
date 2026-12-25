# Background music: public-domain candidates and a generation prompt

> **History.** This was written before the game had recorded music. Today it plays 11 tracks from `src/assets/music/`, listed in `CREDITS.md`; the sea, the gulls and the sound effects are still synthesised in `src/ui/audio.ts`.

This document lists:
- public-domain and CC0 music that fits the game;
- three rules for using it safely;
- a prompt for generating new tracks.

Any track that gets added needs a `CREDITS.md` line, as the project rules require.

## What the music needs to do
- **The mood:** cosy Nordic harbour town. Warm, light, a little whimsical; never epic, never tense.
- **Loops:** 1–3 minutes, seamless, without a loud intro or ending.
- **Sections and situations it must cover:**

  | Need | When |
  |---|---|
  | Town by day | |
  | The busy afternoon | later days of a round |
  | Golden hour | the last 30 s of a 3-minute day |
  | Festival day | day 5 |
  | The shop screen | between days |
  | Fog Point | the region |
  | The Skerries | the region (reached by the ferry) |
  | Chinatown | the region (behind the Hill) |
  | Night and results | |

- **The planned chain meter** (M16) raises the music's pitch and energy, so tracks with a steady tempo and few tempo changes work best.

## Licensing: three rules
1. **CC0 or public domain only, checked on the track's own page.** CC-BY tracks are usable too, but each needs credit; this list keeps them separate.
2. **A public-domain composition is not a public-domain recording.**
   - Grieg (died 1907) wrote music that is free. Most *recordings* of it are copyrighted.
   - Use a recording that is itself marked public domain or CC0, such as Musopen's own releases, but only where the track page says so.
   - Or **play the score ourselves**: the game already has a Web Audio synth, so an arrangement of a public-domain score rendered in code has no recording rights at all.
3. **Sibelius is not public domain yet** in most countries (he died in 1957). Avoid him until it is.

## Candidates (checked on their pages, 2026-12-08)
Each licence below was read on the track's own page, and every file was downloaded and checked with ffprobe.

Two sources dropped out:
- **FreePD closed for good in 2025** ("FreePD.com is now permanently closed").
- **musopen.org refuses automated requests.** Its Grieg recordings are mirrored on Wikimedia Commons, below.

The files are in the session scratchpad and **not in the repo yet**.

### CC0 (no credit needed), OpenGameArt
| Track | Author | Length | Loop | Fits |
|---|---|---|---|---|
| [Quaint Town](https://opengameart.org/content/quaint-town) (LOOPABLE version) | neonarkade | 1:43 | yes, a loop file | **town by day** |
| [Apple Cider](https://opengameart.org/content/apple-cider) + [Apple Cider Juiced!](https://opengameart.org/content/apple-cider-juiced) (10 tracks: course themes, results, victory and failure fanfares, loop versions) | Zane Little Music | 3:20 (main) | yes, loop versions | **a whole set**: town, results, Festival win |
| [Hush Hamlet](https://opengameart.org/content/hush-hamlet) | Zane Little Music | 1:36 | yes, a loop file | night, results |
| [Hot Springs Town](https://opengameart.org/content/hot-springs-town) | Kistol | 2:40 | "relatively seamless" | the shop screen, the sauna |
| [Snow Theme](https://opengameart.org/content/snow-theme) ("Through the Snow"; zip: normal and slowed loops in WAV, OGG, FLAC; readme says CC0) | CleytonKauffman | 0:25 / 0:34 | yes | snow days |
| [Medieval: Market Day](https://opengameart.org/content/medieval-market-day) | RandomMind | 1:05 | yes, a loop file | busy afternoon, market event |
| [Medieval: King's Feast](https://opengameart.org/content/medieval-kings-feast) | RandomMind | 1:21 | yes, a loop file | **Festival day** |
| [Medieval: Rejoicing](https://opengameart.org/content/medieval-rejoicing) | RandomMind | 0:42 | yes, a loop file | Festival win, golden hour |
| [Medieval: The Old Tower Inn](https://opengameart.org/content/medieval-the-old-tower-inn) | RandomMind | 0:50 | yes, a loop file | the shop screen, evening |
| [A sailor's chant](https://opengameart.org/content/a-sailors-chant) (sea-shanty folk: harpsichord, flutes, voice) | Thimras | 1:08 | yes | **Fog Point** |
| [Pirate's Orchestra](https://opengameart.org/content/pirates-orchestra-208) (orchestra and accordion, "a little bit silly") | Dizzy Crow | 2:08 | not stated | harbour, gull raid |
| [Seaside Village](https://opengameart.org/content/seaside-village) | KarateStudios | 1:16 | not stated | harbour |
| [Cozy Puzzle In-Game 1](https://opengameart.org/content/cozy-puzzle-in-game-1) (118 BPM) | MintoDog | 2:10 | yes | busy afternoon |
| [Cozy Puzzle Stage Select](https://opengameart.org/content/cozy-puzzle-stage-select) (100 BPM) | MintoDog | 1:17 | yes | the shop screen, character select |
| [Town Theme RPG](https://opengameart.org/content/town-theme-rpg) (harps and recorders) | cynicmusic | 1:38 | not stated | town alternative |
| [SummerTown](https://opengameart.org/content/summertown) | LushoGames | 1:43 | "perfectly loopable" | summer town alternative |
| [Homely Arcade](https://opengameart.org/content/homely-arcade) | Spring Spring | 2:15 | not stated | title screen |
| [A Small Fire Will Do](https://opengameart.org/content/a-small-fire-will-do-calming-loop) | Trex0n | 1:04 | yes | night |

Some authors ask for credit even on CC0 tracks: cynicmusic, KarateStudios, Thimras. CC0 doesn't require it, but `CREDITS.md` should credit every track anyway.

### Public domain recordings of Grieg (Wikimedia Commons)
| Recording | Licence on Commons | Length | Use |
|---|---|---|---|
| *Morning Mood*, Musopen Symphony Orchestra (`Musopen - Morning.ogg`; FLAC also on Commons) | Public domain | 3:49 | **title screen / dawn** |
| *Holberg Suite*, I. Praeludium, US Marine Band chamber orchestra | Public domain (US government work) | 2:41 | Festival opening |
| *Holberg Suite*, V. Rigaudon, US Marine Band chamber orchestra | Public domain | 4:27 | busy afternoon |

These three are **not downloaded yet**. Commons serves its audio from `upload.wikimedia.org`. That host is now allowed in the environment, but the download was stopped by a permission check in this session.

**Credit needed (CC-BY / CC-BY-SA) on Commons:**
- *Wedding Day at Troldhaugen*, Harald Vetter (CC BY 4.0, 6:56);
- *Notturno* Op. 54/4, Mark Gasser (CC BY-SA 3.0);
- *Folkevise* Op. 12/5 and *Sommeraften* Op. 71/2, Constantin Stephan (CC BY-SA 4.0);
- *Kobold*, *Little Bird*, *Album Leaf*, *Wedding Day* (CC BY-SA 2.0/3.0 de).

**Credit needed (CC-BY) on OpenGameArt:**
- Peaceful Village Loop (CC-BY 3.0);
- Village Life Was Hard, Eric Matyas (CC-BY 3.0);
- Squirrel Village (CC-BY 4.0);
- Snowy Village (CC-BY 3.0);
- Relaxed Village (CC-BY 4.0).

### Recommended set
| Situation | Track |
|---|---|
| Title / dawn | Grieg, *Morning Mood* (Musopen, PD) |
| Town by day | Quaint Town (loop), with Apple Cider as a second track |
| Busy afternoon | Medieval: Market Day (loop), or Cozy Puzzle In-Game 1 |
| Golden hour | Medieval: Rejoicing (loop) |
| Festival day | Medieval: King's Feast (loop); Festival win: the Apple Cider Juiced victory fanfare |
| Shop screen | Hot Springs Town, or Cozy Puzzle Stage Select |
| Fog Point | A sailor's chant |
| The Skerries | own track `skerries.ogg` (supplied 2026-12-14) |
| Chinatown | own track `chinatown.ogg` (supplied 2026-12-14) |
| A countdown in story mode | `chase.ogg` (CC0, OpenGameArt; 2026-12-24) |
| Snow days | Snow Theme (slowed loop) |
| Night / results | Hush Hamlet (loop) |

The instruments differ (medieval lute and flute, chiptune-flavoured cozy, orchestral), so the set will not sound like one composer. The generation prompt below, or our own synth arrangements, can fill gaps or replace tracks later.

**Size:** re-encode to OGG at 96–128 kbps (about 1 MB a minute). The full set comes to about 15–20 MB.

## 2026-12-11: custom tracks
The project owner supplied seven custom tracks (town day, afternoon, golden hour, festival, shop, Fog Point, night). They replace the CC0 picks above for those situations; title and snow keep theirs. See `CREDITS.md`.

## A prompt for generated background music
These prompts are for a text-to-music tool. They are written to give seamless loops in one consistent style, as a set.

**Check the tool's terms:** whether you own the output and may use it commercially differs by service and plan. Record the tool and the terms in `CREDITS.md`.

### Main prompt (town by day)
> Cozy instrumental background music for a gentle video game about a mail courier in a small Nordic harbour town. Warm, light and a little whimsical, like a sunny morning by the sea. 100 BPM, 4/4, in G major, a steady relaxed tempo with no tempo changes. Instruments: button accordion and acoustic guitar carrying a simple folk melody, plucked kantele or harp arpeggios, soft upright bass, brushed snare and light hand percussion, a glockenspiel sparkle now and then. Inspired by Scandinavian folk dance (polska, hambo) but simple and catchy. No vocals, no lyrics, no epic orchestra, no heavy drums, no sad or tense moments. Seamless loop: begin and end on the same chord at the same energy, no intro swell, no fade-out, no final cadence. Length 2 minutes. Mix: soft and in the background, so speech and sound effects sit on top.

### Variations (same style, keep the key family and instruments)
Add one line to the main prompt, and change the BPM and key where given:

| Situation | Added line | BPM | Key |
|---|---|---|---|
| **Busy afternoon / rush** | "Busier and bouncier: faster accordion runs, a fiddle joins, a stronger beat, still cheerful, never stressful." | 118 | G major |
| **Golden hour** (30 s) | "Warm and glowing like a sunset: sustained strings swell under the melody, chimes, an uplifting lift, steady tempo for a 30-second loop." | 100 | D major |
| **Festival day** | "A village celebration: lively fiddle and accordion folk dance, hand claps, a tambourine, joyful and a little silly." | 126 | A major |
| **Shop screen** | "Calm and cosy, like a warm shop on a winter evening: solo piano and music box, soft and slow, a gentle loop to browse to." | 80 | C major |
| **Fog Point (fishing village)** | "Misty and salty: a sea-shanty feel in 6/8, low accordion drones, a lonely tin whistle, creaking-wood percussion, calm, not scary." | 90 | E minor |
| **The Skerries (windswept islets)** | "Open and breezy, salt wind over bare rock: a solo fiddle and a low whistle over a slow, rocking 3/4 swell of accordion and soft bowed bass, a distant buoy bell for percussion, lonely but warm, never scary." | 84 | D Dorian |
| **Chinatown (lantern lanes behind the Hill)** | "Warm and festive but unhurried, like lantern-lit lanes at dusk: a plucked guzheng and pipa carry a simple pentatonic melody, an erhu and a bamboo flute answer it, soft hand drum and wood block, a little temple-bell sparkle. Gentle and cosy, not epic, no gongs crashing." | 96 | D major pentatonic |
| **Night / results** | "Quiet and content after a long day: soft piano and kantele, slow, lullaby-like, a little nostalgic." | 70 | F major |

**Where the files go:** save them as `src/assets/music/skerries.ogg` and `src/assets/music/chinatown.ogg` (OGG, 96–128 kbps, seamless loops). Both were supplied on 2026-12-14 and are wired in; if a file is ever missing, the Skerries fall back to the Fog Point track and Chinatown to the town track. Add the tool and terms to `CREDITS.md`.

### Stems (if the tool supports them)
Ask for separate stems: melody, harmony, bass, percussion. The game can then add layers as the chain meter climbs. At ×2.0 everything plays; when the chain breaks, it falls back to the base layer.

## Sources
- [OpenGameArt: Snow Theme](https://opengameart.org/content/snow-theme)
- [OpenGameArt: Peaceful Village Loop](https://opengameart.org/content/peaceful-village-loop)
- [OpenGameArt: Village Life Was Hard (looping)](https://opengameart.org/content/village-life-was-hard-looping)
- [OpenGameArt: Great CC0 music](https://opengameart.org/content/great-cc0-music)
- [OpenGameArt: Snowy Village](https://opengameart.org/content/snowy-village)
- [OpenGameArt: Relaxed Village](https://opengameart.org/content/relaxed-village)
- [OpenGameArt: Indie Meditations free music pack](https://opengameart.org/content/indie-meditations-free-music-pack)
- [OpenGameArt: Snowy Cozyness calm piano/guitar](https://opengameart.org/content/snowy-cozyness-calm-pianoguitar)
- [FreePD (closed 2025)](https://freepd.com/)
- [FreePD README (mirror)](https://a.ocv.me/pub/stuff/music/freepd/README.md)
- [Kevin MacLeod on free-stock-music.com (CC BY 4.0)](https://www.free-stock-music.com/artist.kevin-macleod.html)
- [Musopen FAQ (composition vs recording rights)](https://musopen.org:443/faq/)
- [IMSLP: Peer Gynt Suite No. 1 (Musopen recording listed)](https://imslp.org/wiki/Peer_Gynt_Suite_No.1,_Op.46_(Grieg,_Edvard))
- [IMSLP: Lyric Pieces, Op. 65](https://imslp.org/wiki/Lyric_Pieces,_Op.65_(Grieg,_Edvard))
- [IMSLP: Lyric Pieces, Op. 71 (Grieg's 1903 recording, "Copyright" label)](https://imslp.org/wiki/Lyric_Pieces,_Op.71_(Grieg,_Edvard))
- [IMSLP: Lyric Pieces, Op. 43 (Grieg's 1906 Welte roll)](https://cn.imslp.org/wiki/Lyric_Pieces,_Op.43_(Grieg,_Edvard))

## 2026-12-12: the title
The title screen now plays the owner's Golden hour track (`golden.ogg`), shared in `src/ui/audio.ts` (`SHARED`). The Grieg `title.ogg` was removed.
