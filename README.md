# DUEL ARENA — Two-Player Fighting Game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/irfanirawan1108-spec/best-two-player-fighting-game-01/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/irfanirawan1108-spec/best-two-player-fighting-game-01/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game for [make.fun's best-two-player-fighting-game-20261129-1200 competition](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
("Make the best two-player fighting game"). Two fighters share one keyboard on one screen:
**RAKA** (blue) versus **SINTA** (red), best of three rounds, 60 seconds a round.

## The fight

- **Move:** walk, jump, and block (blocking still takes a little chip damage).
- **Strikes:** a fast punch and a longer, harder kick, each with startup, active and recovery
  frames, hitstun, blockstun and knockback — plus the same buttons in the air.
- **Meter:** landing hits, taking hits and blocking all build meter; a full meter buys a
  **fireball** special (H for Raka, ; for Sinta) that flies across the stage.
- **Feel:** hit-stop freeze frames, screen shake, hit particles, and synthesized WebAudio
  sounds (no audio assets). A round ends on KO or on the timer; the match ends at two rounds.
- **Modes:** two players on one keyboard, or a CPU opponent (press 2 on the title screen).

## Controls

| | Move | Jump | Block | Punch | Kick | Fireball |
|---|---|---|---|---|---|---|
| **Player 1 — RAKA** | A / D | W | S | F | G | H |
| **Player 2 — SINTA** | ← / → | ↑ | ↓ | K | L | ; |

P pauses, Enter confirms / rematches, M mutes, 1 picks two players, 2 picks the CPU.

## Play it

Serve `game/` locally and open it in a desktop browser:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

No build step, no network requests, no libraries — plain static files (`game/index.html`
and its ES modules). `main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library.

## Screenshots

Four real renders of the game's own code, taken in headless Chromium: the title screen,
a mid-fight exchange, a fireball in flight, and the KO.
