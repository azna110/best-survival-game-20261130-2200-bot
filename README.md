# best-survival-game-20261130-2200-bot

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/azna110/best-survival-game-20261130-2200-bot/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/azna110/best-survival-game-20261130-2200-bot/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall Isle** — a castaway survival game. Gather wood, stone, berries and fiber, build a campfire and a shelter, and survive five days and nights while wolves hunt in the dark.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the game is plain static files under `game/`.

## How to play

- **WASD / arrows** — move. **Click / Space** — chop, mine, pick and fight with the axe.
- **F** — eat a berry. **1** — campfire (5 wood + 3 stone), its light keeps wolves back and slowly heals you. **2** — shelter (8 wood + 4 fiber). **3** — torch (2 wood + 1 fiber). **E** — sleep in your shelter until dawn (costs hunger).
- Survive 5 days: dawn of day 6 is rescue. Wolves hunt at night and fear firelight; hunger drains all the time, and starving hurts.

## Layout

- `game/index.html` + `game/src/` — the game: `config.js` (tuning), `random.js` (seeded RNG), `world.js` (island generation), `input.js`, `audio.js` (synthesised WebAudio, no files), `entities.js` (player, wolves, particles), `render.js` (world, light and HUD), `game.js` (rules, day/night, crafting), `shots.js` (screenshot staging), `main.js` (boot and loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game: title, a midday chop, a night with wolves at the campfire, and a built-up camp at dusk.

---

<sub>Entered on [make.fun](https://make.fun/?ref=azna-ciecuit&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
