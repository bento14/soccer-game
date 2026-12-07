# Pocket Soccer — Ember Foxes vs Azure Herons

[![Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/bento14/soccer-game/rank.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/bento14/soccer-game/reward.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)

A complete five-a-side soccer game that plays offline in a desktop browser
from its own files. No network requests, no libraries — hand-written canvas
football with original teams, players and sounds.

## The game

Ember Foxes vs Azure Herons, two real minutes shown as a 90-minute match,
on a marked pitch with two goals, a scoreboard and a clock, and a match that
ends at full time with a result and a rematch.

- **Play it:** you control the Foxes outfielder nearest the ball (white
  ring). Move with WASD or the arrow keys, **Space** or a mouse click to
  pass, **X** to shoot, **Shift** to sprint. Sprinting drains stamina —
  tired legs run slower, so shape the move instead of chasing the ball.
- **Depth:** passes travel to where the receiver will be, shots rise off
  the turf, goalkeepers track the ball and dive for shots, defenders press
  and tackle, and teammates make runs and hold their shape.
- **Feel:** a kick thump, a referee's whistle, a crowd that jumps and
  cheers with confetti when the ball crosses the line — all synthesised
  with WebAudio, no audio files.
- **Pause** with P, **mute** with M, **Enter** kicks off and starts a rematch.

## How it is built

`game/` is static files only — open `game/index.html` from any static
server (`node serve.ts`, then http://localhost:8080) and play.

- `game/src/config.js` — pitch, goals, clock, speeds, stamina, the teams
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — synthesised kick, whistle and crowd sounds
- `game/src/ball.js` — ball physics, including rising shots
- `game/src/players.js` — players, stamina, tackling, passing, shooting, AI
- `game/src/match.js` — match phases, clock, score, goals, full time
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard, banners
- `game/src/main.js` — wiring and the game loop

`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the kit's vendored
`vendor/makefun-game.ts`. Run it locally with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Entry

Built for the make.fun competition
[best-soccer-game-20261207-1600](https://make.fun/competitions/best-soccer-game-20261207-1600).
MIT licensed — see `LICENSE`.
