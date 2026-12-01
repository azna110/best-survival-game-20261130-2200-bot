// Screenshot staging: ?shot=title|day|night|craft (with &seed=N) paints
// one frozen frame of the game's own code, so a screenshot is a real
// render of the game and the same seed always stages the same island.
import { DAY_LENGTH, NIGHT_START, COST_CAMPFIRE, COST_SHELTER } from './config.js';
import { createWolf } from './entities.js';
import { SCREEN_PLAY } from './render.js';

function give(game, world, player, inv) {
  Object.assign(player.inventory, inv);
}

export function stageShot(game, shot, random) {
  const { world, player, state } = game;
  state.screen = SCREEN_PLAY;
  state.time = 4;
  state.paused = false;

  if (shot === 'title') {
    state.screen = 'title';
    return;
  }
  if (shot === 'day') {
    // Midday: the castaway chops a pine while berries wait nearby.
    state.day = 1;
    state.timeOfDay = 38;
    state.isNight = false;
    give(game, world, player, { wood: 4, stone: 2, berry: 3, fiber: 2 });
    const tree = world.trees.find((t) => Math.hypot(t.x - player.x, t.y - player.y) < 400) ?? world.trees[0];
    player.x = tree.x - 70;
    player.y = tree.y + 26;
    player.facing = 0;
    player.swing = 0.2;
    player.swingAngle = 0;
    return;
  }
  if (shot === 'night') {
    // Night: a campfire burns, the shelter stands, and wolves close in.
    state.day = 2;
    state.timeOfDay = NIGHT_START + 12;
    state.isNight = true;
    give(game, world, player, { wood: 6, stone: 4, berry: 5, fiber: 3 });
    world.campfires.push({ x: player.x + 90, y: player.y + 60 });
    world.shelters.push({ x: player.x - 180, y: player.y - 60 });
    player.torchLit = true;
    player.torchTime = 60;
    for (let i = 0; i < 3; i += 1) {
      const angle = -0.6 + i * 0.7;
      const dist = 260 + i * 60;
      state.wolves.push(createWolf(
        player.x + Math.cos(angle) * dist,
        player.y + Math.sin(angle) * dist,
        random,
      ));
    }
    return;
  }
  if (shot === 'craft') {
    // Golden dusk: fire and shelter built, a full pack, day 3 ahead.
    state.day = 3;
    state.timeOfDay = NIGHT_START - 6;
    state.isNight = false;
    give(game, world, player, { wood: 9, stone: 6, berry: 7, fiber: 5 });
    world.campfires.push({ x: player.x + 110, y: player.y + 40 });
    world.shelters.push({ x: player.x - 150, y: player.y + 70 });
    player.hp = 86;
    player.hunger = 74;
    return;
  }
  // Unknown shot: just play from the start.
  void DAY_LENGTH;
  void COST_CAMPFIRE;
  void COST_SHELTER;
}
