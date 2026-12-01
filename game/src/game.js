// The game itself: screens, the day-night clock, the wolf director,
// crafting and sleeping, and the hints that teach as you play.
import {
  DAY_LENGTH, NIGHT_START, DAYS_TO_WIN, PLAYER_MAX_HP,
  COST_CAMPFIRE, COST_SHELTER, COST_TORCH, FIRE_HEAL_RADIUS,
  FIRE_HEAL_RATE, AXE_RANGE, BEST_KEY,
} from './config.js';
import { createWorld, updateWorld } from './world.js';
import {
  createPlayer, createWolf, createParticles, updatePlayer,
  applyNodeHit, eatBerry, updateWolf, axeHitsWolf, updateParticles,
} from './entities.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';
import {
  createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_EAT,
  ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_BUILD_TORCH,
  ACTION_SLEEP, ACTION_MUTE,
} from './input.js';
import { createAudio } from './audio.js';

export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(days) {
  try {
    const best = readBest();
    if (days > best) window.localStorage.setItem(BEST_KEY, String(days));
  } catch { /* a private window forgets; the game goes on */ }
}

export function createGame(canvas, seed, random) {
  const world = createWorld(random);
  const player = createPlayer(world.spawn);
  const particles = createParticles();
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  const audio = createAudio();
  const state = {
    screen: SCREEN_TITLE,
    time: 0,
    day: 1,
    timeOfDay: 0,
    isNight: false,
    wolves: [],
    paused: false,
    bestDays: readBest(),
    hints: [],
    slept: false,
  };

  function canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => player.inventory[k] >= v);
  }
  function pay(cost) {
    Object.entries(cost).forEach(([k, v]) => { player.inventory[k] -= v; });
  }
  function costText(cost) {
    return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
  }

  function spawnWolves() {
    // More wolves each night: night 1 brings 2, night 5 brings 6.
    const n = 1 + state.day;
    for (let i = 0; i < n; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const dist = random.range(520, 720);
      const x = player.x + Math.cos(angle) * dist;
      const y = player.y + Math.sin(angle) * dist;
      state.wolves.push(createWolf(
        Math.max(60, Math.min(2340, x)),
        Math.max(60, Math.min(1740, y)),
        random,
      ));
    }
  }

  function tryBuild(kind, cost, place) {
    if (!canAfford(cost)) {
      state.hints = [`Not enough — a ${kind} needs ${costText(cost)}.`];
      return false;
    }
    if (kind === 'campfire' && world.campfires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < 90)) {
      state.hints = ['Too close to another campfire.'];
      return false;
    }
    if (kind === 'shelter' && world.shelters.some((s) => Math.hypot(s.x - player.x, s.y - player.y) < 130)) {
      state.hints = ['Too close to another shelter.'];
      return false;
    }
    pay(cost);
    place();
    player.built += 1;
    audio.craft();
    particles.floaters.push({
      x: player.x, y: player.y - 34,
      text: kind === 'campfire' ? 'Campfire built — wolves fear its light' : kind === 'shelter' ? 'Shelter built — E to sleep the night away' : 'Torch lit — 60 seconds of light',
      color: '#ffd23e', life: 2.2,
    });
    return true;
  }

  function nearestShelter() {
    return world.shelters.find((s) => Math.hypot(s.x - player.x, s.y - player.y) < 90) ?? null;
  }

  function sleep() {
    const shelter = nearestShelter();
    if (!shelter || !state.isNight) {
      state.hints = [state.isNight ? 'Stand by your shelter and press E to sleep.' : 'You can only sleep at night, in a shelter.'];
      return;
    }
    // Sleep trades a night of danger for hunger: dawn comes at a cost.
    state.timeOfDay = 0;
    state.day += 1;
    state.isNight = false;
    state.wolves = [];
    player.hunger = Math.max(0, player.hunger - 15);
    player.hp = Math.min(PLAYER_MAX_HP, player.hp + 12);
    audio.dawn();
    state.hints = [`You wake at dawn of day ${state.day} — rested, but hungry.`];
  }

  function updatePlaying(dt) {
    state.time += dt;
    state.timeOfDay += dt;
    if (state.timeOfDay >= DAY_LENGTH) {
      state.timeOfDay = 0;
      state.day += 1;
      if (state.day > DAYS_TO_WIN) {
        state.screen = SCREEN_WIN;
        saveBest(DAYS_TO_WIN);
        audio.win();
        return;
      }
    }
    const wasNight = state.isNight;
    state.isNight = state.timeOfDay >= NIGHT_START;
    if (state.isNight && !wasNight) {
      spawnWolves();
      audio.night();
      audio.setNight(true);
    }
    if (!state.isNight && wasNight) {
      state.wolves = [];
      audio.dawn();
      audio.setNight(false);
      state.hints = [`Dawn of day ${state.day} — the wolves are gone. Gather while the sun is up.`];
    }

    const events = updatePlayer(player, input, world, dt, state.time);
    for (const ev of events) {
      if (ev.type === 'swing') audio.unlock();
      if (ev.type === 'hitNode') {
        const sounds = applyNodeHit(player, ev.node, particles);
        if (sounds.includes('chop')) audio.chop();
        if (sounds.includes('pickup')) audio.pickup();
      }
    }

    // The axe can also fell a wolf in its arc.
    if (player.swing > 0) {
      for (const wolf of state.wolves) {
        if (wolf.hp > 0 && axeHitsWolf(player, wolf)) {
          wolf.hp -= 1;
          wolf.flash = 0.25;
          particles.sparks.push({
            x: wolf.x, y: wolf.y, vx: 0, vy: 0, life: 0.3, color: '#ff8a8a',
          });
          audio.chop();
          if (wolf.hp <= 0) {
            player.kills += 1;
            audio.wolfDie();
            particles.floaters.push({ x: wolf.x, y: wolf.y - 20, text: 'Wolf driven off!', color: '#ffd23e', life: 1.4 });
          }
        }
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);

    for (const wolf of state.wolves) {
      const wEvents = updateWolf(wolf, player, world, dt, state.isNight, random);
      for (const ev of wEvents) {
        if (ev.type === 'bite') {
          player.hp = Math.max(0, player.hp - ev.damage);
          player.hurtFlash = 0.4;
          audio.hurt();
          particles.floaters.push({ x: player.x, y: player.y - 30, text: `-${ev.damage} HP`, color: '#ff6b6b', life: 1.2 });
        }
        if (ev.type === 'growl') audio.growl();
      }
    }

    // Standing by a campfire slowly mends the castaway.
    const nearFire = world.campfires.some(
      (f) => Math.hypot(f.x - player.x, f.y - player.y) < FIRE_HEAL_RADIUS,
    );
    if (nearFire && player.hp < PLAYER_MAX_HP) {
      player.hp = Math.min(PLAYER_MAX_HP, player.hp + FIRE_HEAL_RATE * dt);
    }

    updateWorld(world, dt);
    const cam = renderer.camera(player);
    const view = { x: cam.x, y: cam.y, w: 1280, h: 800 };
    updateParticles(particles, dt, state.time, view, random);

    if (player.hp <= 0) {
      state.screen = SCREEN_OVER;
      saveBest(state.day - 1);
      return;
    }

    // One-line contextual hints, refreshed each frame.
    const nearFireNow = world.campfires.some(
      (f) => Math.hypot(f.x - player.x, f.y - player.y) < 260,
    );
    const nearNode = (() => {
      let best = null;
      let bestD = AXE_RANGE + 40;
      const consider = (n) => {
        if (n.hits <= 0) return;
        const d = Math.hypot(n.x - player.x, n.y - player.y);
        if (d < bestD) { bestD = d; best = n; }
      };
      world.trees.forEach(consider);
      world.rocks.forEach(consider);
      world.bushes.forEach(consider);
      world.grass.forEach(consider);
      return best;
    })();
    const hints = [];
    if (state.isNight && state.wolves.length > 0) {
      hints.push('Night — stay near firelight, or fight with Click / Space.');
    } else if (nearNode) {
      const what = nearNode.kind === 'tree' ? 'chop this tree' : nearNode.kind === 'rock' ? 'mine this rock' : nearNode.kind === 'bush' ? 'pick these berries' : 'cut this grass';
      hints.push(`Click / Space — ${what}   ·   F — eat a berry   ·   1 campfire · 2 shelter · 3 torch`);
    } else if (nearFireNow) {
      hints.push('Campfire lit — its light keeps wolves back. Shelter (2) lets you sleep the night away.');
    } else if (player.inventory.wood < 5 || player.inventory.stone < 3) {
      hints.push('Gather wood and stone — a campfire (1) keeps the night wolves back.');
    } else {
      hints.push('Press 1 to build a campfire here   ·   F — eat a berry   ·   2 shelter · 3 torch');
    }
    if (nearestShelter() && state.isNight) hints.push('Press E to sleep in your shelter until dawn.');
    state.hints = hints;
  }

  function frame(dt) {
    const confirm = input.actionPressed(ACTION_CONFIRM) || input.clicked();
    if (input.actionPressed(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      state.hints = [muted ? 'Sound off (M to turn back on).' : 'Sound on.'];
    }
    if (state.screen === SCREEN_TITLE) {
      if (confirm) {
        audio.unlock();
        state.screen = SCREEN_PLAY;
        state.hints = ['Gather wood and stone before nightfall — click a tree to chop it.'];
      }
    } else if (state.screen === SCREEN_PLAY) {
      if (input.actionPressed(ACTION_PAUSE)) {
        state.paused = !state.paused;
      } else if (!state.paused) {
        if (input.actionPressed(ACTION_EAT) && eatBerry(player, particles)) audio.eat();
        if (input.actionPressed(ACTION_BUILD_FIRE)) {
          tryBuild('campfire', COST_CAMPFIRE, () => world.campfires.push({ x: player.x + 40, y: player.y + 30 }));
        }
        if (input.actionPressed(ACTION_BUILD_SHELTER)) {
          tryBuild('shelter', COST_SHELTER, () => world.shelters.push({ x: player.x + 60, y: player.y + 40 }));
        }
        if (input.actionPressed(ACTION_BUILD_TORCH)) {
          if (player.torchLit) {
            state.hints = ['Your torch is already lit.'];
          } else if (tryBuild('torch', COST_TORCH, () => { player.torchLit = true; player.torchTime = 60; })) {
            /* placed on the player */
          }
        }
        if (input.actionPressed(ACTION_SLEEP)) sleep();
        updatePlaying(dt);
      }
    } else if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) {
      if (confirm) {
        // A fresh run: a new island, a new castaway, the same rules.
        const fresh = createGame(canvas, Math.floor(Math.random() * 4294967296), random);
        state.screen = fresh.screen;
        return fresh;
      }
    }
    // Mouse position in world coordinates, for aiming the axe.
    const cam = renderer.camera(player);
    input.mouse.worldX = input.mouse.x + cam.x;
    input.mouse.worldY = input.mouse.y + cam.y;
    renderer.render({
      world, player, wolves: state.wolves, particles,
      time: state.time, day: state.day, timeOfDay: state.timeOfDay,
      isNight: state.isNight, screen: state.screen,
      hints: state.paused ? ['Paused — Esc to resume.'] : state.hints,
      bestDays: state.bestDays,
    });
    input.endFrame();
    return null;
  }

  return { frame, state, world, player };
}
