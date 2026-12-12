# Lantern Labyrinth

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/lmt2026/lantern-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/lmt2026/lantern-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A hedge-maze treasure hunt after dark, built for the
[make.fun "best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
Open `game/index.html` in a desktop browser — it plays fully offline, no
network loads, no external assets; every leaf, wasp and lantern glow is
drawn procedurally on canvas.

## How it plays

Five night-garden mazes, each bigger and thornier than the last. You carry
a lantern: the passages it lights are painted onto your map forever, so
the side-panel **lantern map fills in as you explore**. The exit gate is
always marked by a beacon of light over the hedges — reaching it is the
easy part to aim for, the hard part is the route.

- **Timed, counted runs** — the HUD tracks time (tenths), steps, fireflies
  gathered, brass-key status and par for the maze.
- **Fireflies** hide off the solution path; gathering every one is half of
  a three-star run.
- **Thorns** cost +3 seconds a step; **wasps** patrol fixed loops and a
  sting costs +5 seconds plus a knockback.
- **Locked gates** from maze three on: the brass key hides in a dead end.
- **Stars** — one for finishing, two for beating par, three for par pace
  with every firefly in the jar.
- **Controls** — WASD / arrows (hold to keep walking), swipe, or the
  on-screen pad. `R` restarts, `M` mutes the tiny synth sound effects.

Mazes are generated with a seeded recursive backtracker plus braiding
(extra loops knocked through dead ends), so every run of a maze is a fresh
layout with fair escape routes from the wasps — and every layout is
reproducible from its seed for testing.

## Source layout

One clear job per file:

| File | Job |
| --- | --- |
| `game/index.html` + `game/style.css` | Page, HUD, overlays, night-garden theme |
| `game/src/rng.js` | Deterministic seeded random numbers |
| `game/src/maze.js` | Maze generation, BFS pathfinding, dead ends |
| `game/src/levels.js` | The five-maze campaign: sizes, hazards, pars, palettes |
| `game/src/game.js` | Rules and state: lantern reveal, hazards, pickups, clock, stars |
| `game/src/render.js` | All canvas painting: garden, night fog, beacon, minimap |
| `game/src/input.js` | Keyboard, swipe and direction pad |
| `game/src/main.js` | Bootstrap, HUD wiring, sound, screenshot staging |
| `main.ts` | Hand-in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |

## Screenshots

`screenshots/` holds the staged scenes judges see: the title over a
half-explored maze, a mid-run wasp dodge with the map filling in, the
three-star win card, and the great final labyrinth.
