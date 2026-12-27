# Trailer scripts

Film the game picture by picture and join the pictures into the trailers. Plans: `docs/plans/T1-trailer.md`, `docs/plans/T2-trailer-three-modes.md`. No videos in the repository: everything made here goes to `work/`, which git ignores.

    ./make.sh 960 540 2      # a quick look: small, every second picture
    ./make.sh 1920 1080 1    # the real thing: work/trailer.mp4 (88 s) and work/trailer-short.mp4 (17 s)

Needs `npm install`, Playwright's Chromium, `ffmpeg`, `patch`, and Python with Pillow for `sheet.py`.

| File | What it does |
|---|---|
| `hooks.patch` | camera, time of day, faces, people and button presses for the camera. Goes into a **copy** of `src/` (`work/game`), never into the game. If it no longer fits after a change in the game, put the pieces in by hand and make it again with `diff -ruN` |
| `lib.cjs`, `film.cjs`, `run.sh` | open a shot with a clock of its own, save its pictures; several lanes at once |
| `page.js` | camera, light, beam and models, inside the page |
| `shots.1.js`, `shots.2.js` | every shot of the first and second trailer |
| `text.cjs`, `cards.cjs` | words on the screen; the three Stamps |
| `sfx.cjs`, `mix.sh` | sounds, made in code like the game's; the music under them |
| `edit.cjs` | the order, the words' times, bars and light; `main` or `short` |
| `sheet.py` | three stills of each shot side by side, to check them |

One shot again: `./run.sh 960 540 work/shots 2 1 shots.2.js t17`. **Look at the stills at a good size**: feet in the ground, someone in a roof or on the water don't show in small ones.
