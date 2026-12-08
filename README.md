# Ember vs Tide — Lantern League Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/jarvis-yim/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/jarvis-yim/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 6v6 soccer game for the [make.fun](https://make.fun) "best
soccer game" bounty. Under the floodlights of the Lantern League, the
orange **Ember Foxes** (you) face the blue **Tide Herons** in a full
90-minute match compressed into three real minutes: marked pitch, two
goals with nets, two full teams, a live scoreboard and match clock, and
a full-time result screen with shots/passes/tackles stats.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
Press Enter or click to kick off. You attack right; the yellow ring marks
the player you control, and control follows the ball.

- **WASD / arrows** — move
- **Shift** — sprint (drains the stamina bar; it refills as you jog)
- **J / Z or left click** — pass to the best-placed teammate (mouse aims)
- **U** — through-ball into space ahead of a runner
- **Hold K / X / Space or right mouse, release** — charged shot; the ball
  rises, so overcharge and you sky it over the bar. Mouse aims the corner.
- **L / C** — tackle / press when defending
- **Q / Tab** — switch controlled player

Depth under the hood: teammates shift with the ball and make runs in
behind, the Herons press in pairs and counter-attack, both goalkeepers
track the ball, dive across shots, parry power and hold weak efforts.
Posts clang, throw-ins/corners/goal kicks restart play, the crowd rises
as attacks build and erupts with confetti on a goal. All art is canvas,
all sound is synthesized WebAudio — no assets, no network.

## Layout

- `game/index.html`, `game/style.css` — page frame
- `game/src/config.js` — pitch geometry, teams, formation, tuning
- `game/src/world.js` — simulation: ball physics, team AI, keeper,
  tackling, stamina, clock, match phases
- `game/src/render.js` — pitch, stands, kits, scoreboard, banners
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized kicks, whistle, post, crowd
- `game/src/main.js` — boot, frame loop, screenshot scenes (`?shot=`)
- `main.ts` + `vendor/makefun-game.ts` — make.fun hand-in (copies `game/`
  and `screenshots/` to `/output`, writes `dossier.json`)
- `screenshots/` — real browser renders of the game
