[![Ember Cup on make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Play Ember Cup](https://make.fun/badge/best-soccer-game-20261207-1600/play.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/qsc985/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/qsc985/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Ember Cup — Foxes v Herons

A five-a-side soccer match under the lights, played in a desktop browser with no network. You are the **Ember Foxes** (orange) against the **Azure Herons** (blue): a full 90-minute match compressed into three minutes, with kickoff, half-time, goals, saves, a roaring crowd and a final whistle.

## How to play

- **WASD / Arrow keys** — run. You always drive the Fox nearest the ball; when a teammate wins it, control passes to them.
- **Space (hold, then release)** — charge a shot and let fly. A fuller bar means a harder, rising shot; aim with the mouse or let it fly at the far post.
- **X or Click** — pass. A key press passes upfield to the best-placed teammate; a click passes toward the point you clicked.
- **Shift** — sprint. It drains stamina (the bar under your player); below a quarter, you slow down until it recovers.
- **P / Esc** — pause. **M** — mute. **Enter** — kick off, or play again after full time.

## The match

- 5 v 5 with real roles: keeper, two defenders, a midfielder and a forward per side. The keeper guards the line and parries hard shots; defenders press the carrier and can win the ball back with a tackle; teammates spread out to offer a pass.
- The ball has weight: it rolls, bounces off the boards, lifts on a charged shot, and drops back to the grass. Goals open a celebration with confetti and a crowd that jumps to its feet.
- The scoreboard shows the score, the match clock (00:00–90:00) and the half. Half-time comes at 45:00; the match can end in a win, a loss or a draw.

## Play it

Serve `game/` with any static server — `node serve.ts`, then open http://localhost:8080 — and it plays offline in a desktop browser, mouse and keyboard, no network requests, no build step. The four screenshots in `screenshots/` are real renders of the game at `?shot=start`, `?shot=play`, `?shot=goal` and `?shot=end` (seed 1).

## Files

- `game/index.html` — the page; `game/src/` holds the game, one file per job: `config.js` (pitch, teams and tuning), `random.js` (seeded random), `input.js` (keyboard and mouse), `sound.js` (synthesised WebAudio: kicks, whistles, crowd), `ai.js` (formations, pressing, keeper, pass/shot decisions), `world.js` (ball physics, possession, goals, clock, match flow), `render.js` (stadium, pitch, kits, scoreboard, screens), `shots.js` (deterministic screenshot scenes), `main.js` (bootstrap and loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play-testing.
- `shots.json` — the four screenshot states, by name and query.
