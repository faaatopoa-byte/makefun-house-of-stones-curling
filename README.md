# House of Stones — Championship Curling

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/faaatopoa-byte/makefun-house-of-stones-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/faaatopoa-byte/makefun-house-of-stones-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling championship in the browser, built for the
[make.fun best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125).
Static, offline, no dependencies — open `game/index.html` or run `node serve.ts`
and play at http://localhost:8080. Hand the entry in with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

You skip **Crimson House** (red) against M. Frost's **Golden Button** (gold)
over 8 ends, inside an 8-team tournament bracket. Win and the next skipper is
sharper.

## How to play

- **Mouse** aims (the dashed line previews the exact curl), **click / Enter**
  delivers. Time your release in the green.
- **Hold SPACE** (or the mouse) while your stone slides to **sweep**: the
  brush trail polishes the ice, the stone carries farther and curls less.
  Watch the skipper's call — HARD! / YES! / WHOA!
- **1–4** shot type: Draw, Takeout, Guard, Freeze. **A/D** turn (curl
  direction), **W/S** or mouse wheel weight.
- **R** replay the last delivery's ghost line · **B** tournament bracket ·
  **T** practice target drill · **C** championship · **P** pause · **M** mute ·
  **H** help.

## What's in the game

- Real curling structure: 8 stones per team per end, hammer passes to the
  team that didn't score, blank ends keep hammer, extra end when tied,
  hog-line and back-line removal, and the **free guard zone** rule — guards
  can't be removed for the first five stones.
- Physics with weight: sliding friction, curl that grows as the stone slows,
  elastic stone-on-stone collisions, takeouts that clear the house, freezes
  that stick.
- Sweeping that visibly bends the line, with sweeper stamina and skipper
  calls, plus a glossy brush trail on the pebble.
- An AI skipper whose thinking is on screen — READ ICE → CALL SHOT → AIM →
  SWEEP CALL → REACT — choosing draw/guard/takeout/freeze from the house,
  score, end and hammer, with a written reason for every call.
- Ice that changes every end (pebble wear, frost, speed rating) and really
  changes friction; per-player draw/takeout/sweep stats; an 8-team bracket;
  a 10-stone practice target drill; trajectory replay; synthesized WebAudio
  rumble, clack, brush and crowd. No audio or image files.

## Layout

- `game/index.html` + `game/src/*.js` — the game, one module per job
  (`stones-physics.js`, `ai-skipper.js`, `scoring.js`, `sweeping.js`,
  `tournament.js`, `hud-scoreboard.js`, …).
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` via `vendor/makefun-game.ts`.
- `tests/physics-and-rules.test.mjs` — `node tests/physics-and-rules.test.mjs`
  asserts draws land in the house, takeouts clear it, sweeping extends and
  straightens, scoring/hammer/AI/bracket behave.
- `screenshots/` — staged scenes via `?shot=cover|takeout|bracket|practice&seed=1`
  (see `shots.json`).
