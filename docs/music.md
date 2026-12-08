# Background music: public-domain candidates and a generation prompt

The game's music is synthesised at runtime today (`src/ui/audio.ts`: a pentatonic loop, sea waves and gull calls). This document lists:
- public-domain and CC0 music that fits the game;
- three rules for using it safely;
- a prompt for generating new tracks.

Nothing is added to the game yet. Any track that gets added needs a `CREDITS.md` line, as the project rules require.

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
  | Night and results | |

- **The planned chain meter** (M16) raises the music's pitch and energy, so tracks with a steady tempo and few tempo changes work best.

## Licensing: three rules
1. **CC0 or public domain only, checked on the track's own page.** CC-BY tracks are usable too, but each needs credit; this list keeps them separate.
2. **A public-domain composition is not a public-domain recording.**
   - Grieg (died 1907) wrote music that is free. Most *recordings* of it are copyrighted.
   - Use a recording that is itself marked public domain or CC0, such as Musopen's own releases, but only where the track page says so.
   - Or **play the score ourselves**: the game already has a Web Audio synth, so an arrangement of a public-domain score rendered in code has no recording rights at all.
3. **Sibelius is not public domain yet** in most countries (he died in 1957). Avoid him until it is.

## Candidates (not yet verified)
This session's network blocks opengameart.org, freepd.com, musopen.org and commons.wikimedia.org, so I couldn't open the pages. The list below comes from search results. **Check each licence on its own page before adding anything.**

### CC0 game music (OpenGameArt)
| Track | Author | Licence (per search result) | Fits |
|---|---|---|---|
| [Snow Theme](https://opengameart.org/content/snow-theme) | CleytonKauffman | CC0, seamless loop, 0:24 | winter days, snow weather (short: needs variation) |
| Quaint Town | neonarkade | CC0, tagged town, village, peaceful, loopable | town by day |
| Hot Springs Town | Kistol | CC0, cozy and calm; "should loop relatively seamlessly" | sauna district, the shop screen |
| [Peaceful Village Loop](https://opengameart.org/content/peaceful-village-loop) | not checked | not checked | town by day |
| [Village Life Was Hard (looping)](https://opengameart.org/content/village-life-was-hard-looping) | not checked | not checked | evening, results |
| [Great CC0 music](https://opengameart.org/content/great-cc0-music) (collection, includes "Snowy Cozyness") | various | CC0 collection | a pool to browse |
| CC0 – Calm / Relaxing Music (collection) | various | CC0 collection | the shop, night |

**Not CC0** (credit needed, so kept separate):
- [Snowy Village](https://opengameart.org/content/snowy-village) (CC-BY 3.0);
- [Relaxed Village](https://opengameart.org/content/relaxed-village) (CC-BY 4.0);
- [Indie Meditations pack](https://opengameart.org/content/indie-meditations-free-music-pack) (CC-BY 4.0);
- [snowy cozyness calm piano/guitar](https://opengameart.org/content/snowy-cozyness-calm-pianoguitar) (CC-BY 3.0, per search).

### FreePD (CC0)
- FreePD states its music is CC0 1.0 and allows commercial use (from [a mirror of its README](https://a.ocv.me/pub/stuff/music/freepd/README.md); check the live site).
- Its "World" and "Upbeat" categories are the place to look for accordion, guitar and music-box pieces.
- I couldn't get a track list. Note that Kevin MacLeod's Incompetech tracks are **CC-BY, not CC0**.

### Public-domain compositions with a Nordic feel (play them ourselves, or find a PD recording)
These are well-known pieces whose scores are free on IMSLP.

| Piece | Use in game |
|---|---|
| **Grieg, *Morning Mood*** (Peer Gynt Suite No. 1) | the title screen or dawn. IMSLP lists a Musopen recording (Czech National Symphony Orchestra); check that its page marks it PD |
| **Grieg, *Lyric Pieces*** | short, gentle piano pieces. The shop screen (*Arietta*, Op. 12/1), the night and results (*Notturno*, Op. 54/4), the Festival (*Wedding Day at Troldhaugen*, Op. 65/6, a perfect fit for the Wedding Festival) |
| **Grieg, *Norwegian Dances*, Op. 35; *Holberg Suite*** | busy afternoons |
| **Traditional Nordic folk tunes** (polska, hambo, sea shanties) | town by day, Fog Point. Arranged by us for accordion, fiddle and kantele in the synth |

Grieg's own 1903 and 1906 piano recordings exist on IMSLP, but their pages show unclear or "Copyright" labels, so don't rely on them.

**Recommendation:** use CC0 game loops for the bulk of play. Add our own synth arrangements of Grieg and folk tunes for moments (dawn, the Wedding Festival, results). That avoids recording rights entirely, and the music can react to play (the chain meter).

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
| **Night / results** | "Quiet and content after a long day: soft piano and kantele, slow, lullaby-like, a little nostalgic." | 70 | F major |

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
- [FreePD README (mirror)](https://a.ocv.me/pub/stuff/music/freepd/README.md)
- [Kevin MacLeod on free-stock-music.com (CC BY 4.0)](https://www.free-stock-music.com/artist.kevin-macleod.html)
- [Musopen FAQ (composition vs recording rights)](https://musopen.org:443/faq/)
- [IMSLP: Peer Gynt Suite No. 1 (Musopen recording listed)](https://imslp.org/wiki/Peer_Gynt_Suite_No.1,_Op.46_(Grieg,_Edvard))
- [IMSLP: Lyric Pieces, Op. 65](https://imslp.org/wiki/Lyric_Pieces,_Op.65_(Grieg,_Edvard))
- [IMSLP: Lyric Pieces, Op. 71 (Grieg's 1903 recording, "Copyright" label)](https://imslp.org/wiki/Lyric_Pieces,_Op.71_(Grieg,_Edvard))
- [IMSLP: Lyric Pieces, Op. 43 (Grieg's 1906 Welte roll)](https://cn.imslp.org/wiki/Lyric_Pieces,_Op.43_(Grieg,_Edvard))
