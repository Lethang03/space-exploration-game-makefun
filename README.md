# FARLIGHT — Survey of the Veridian Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Lethang03/space-exploration-game-makefun/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Lethang03/space-exploration-game-makefun/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Build](https://github.com/Lethang03/space-exploration-game-makefun/actions/workflows/ci.yml/badge.svg)](https://github.com/Lethang03/space-exploration-game-makefun/actions/workflows/ci.yml)
[![Tests](https://github.com/Lethang03/space-exploration-game-makefun/actions/workflows/test.yml/badge.svg)](https://github.com/Lethang03/space-exploration-game-makefun/actions/workflows/test.yml)

A complete, original space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — it plays offline in a desktop browser from its own static files, keyboard and mouse, no network requests, no libraries.

## The game

You are **Captain Mara Venn** of the survey skiff **Farlight**, charting the unmapped Veridian Reach: seven worlds, a derelict colony ship, an asteroid belt and three unknown signals. Survey every planet, salvage the derelict and chase the anomalies — reach **100 Science** and the sector is yours.

- **Thrust and drift you can feel** — Newtonian flight with visible engine flame and exhaust, a brake, and click-to-fly autopilot that steers itself to any world.
- **Fuel makes every route a decision** — thrust burns fuel; refuel free at Orion Gate, scoop Helium-3 from the gas giant Zephyr, or call a rescue drone when the tanks run dry.
- **Discoveries change the next move** — each world yields a unique resource, credits and lore; the rogue world Nadir broadcasts a Signal worth the whole trip.
- **A map that rewards going further** — the outer worlds pay more, and the anomalies hide the biggest finds.
- **Hazards with fair warning** — asteroid strikes, and solar flares that punish anyone lingering near the star.
- **A log of what was found** — every survey is stamped into the captain's log, with a mission clock and an S/A/B/C rank at the end.

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | Thrust (burns fuel) |
| Click | Fly to a world, a site, or a point |
| E | Survey in range · hold E to mine an asteroid |
| Space | Brake |
| X | Cancel autopilot |
| P | Pause · M mute · R rescue drone (50 cr) |

## Play it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open `game/index.html` in desktop Chrome — or run the server above and play at `http://localhost:8080`. No build step, no network.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.

## Layout

```
main.ts            hand-in program (Node 22)
serve.ts           tiny static server for local play
shots.json         screenshot manifest (?shot=start|play|survey|win)
game/
  index.html       page + cockpit HUD
  style.css        cockpit styling
  src/
    config.js      tuning + every named place in the Reach
    random.js      seeded RNG
    world.js       sector generation (orbits, belt, anomalies)
    ship.js        thrust, drift, fuel, hull, autopilot
    input.js       keyboard + mouse
    audio.js       synthesized WebAudio sounds
    render.js      canvas: starfield, planets, ship, effects
    log.js         the captain's log
    hud.js         status bars, minimap, prompts
    game.js        surveys, mining, docking, flares, win/lose
    shots.js       deterministic screenshot states
    main.js        boot + game loop + overlays
screenshots/      4 real renders of the game's own code
```

## License

MIT — see [LICENSE](LICENSE).
