// The living things: the castaway, the wolves, and the small sparks and
// floating numbers that make a hit or a pickup read instantly.
import {
  PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HP, PLAYER_MAX_HUNGER,
  HUNGER_DRAIN, STARVE_DPS, BERRY_HUNGER, BERRY_HEAL,
  WOLF_SPEED, WOLF_RADIUS, WOLF_HP, WOLF_BITE, WOLF_BITE_COOLDOWN,
  FIRE_REPEL_RADIUS, TORCH_REPEL_RADIUS, AXE_RANGE, AXE_ARC,
  SWING_COOLDOWN, BUSH_REGROW,
} from './config.js';
import { nearestNode, blockedAt } from './world.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y,
    hp: PLAYER_MAX_HP, hunger: PLAYER_MAX_HUNGER,
    facing: -Math.PI / 2, moving: false,
    swing: 0, swingAngle: 0, hurtFlash: 0,
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    torchLit: false, torchTime: 0,
    kills: 0, gathered: 0, built: 0,
  };
}

export function createWolf(x, y, random) {
  return {
    x, y, hp: WOLF_HP, biteTimer: 0, growlTimer: random.range(2, 6),
    wanderAngle: random.range(0, Math.PI * 2), wanderTimer: 0,
    flash: 0, state: 'hunt', speed: WOLF_SPEED * random.range(0.9, 1.1),
  };
}

export function createParticles() {
  return { sparks: [], floaters: [], embers: [] };
}

function addFloater(particles, x, y, text, color) {
  particles.floaters.push({ x, y, text, color, life: 1.1 });
}

function addSparks(particles, x, y, color, n) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 40 + Math.random() * 90;
    particles.sparks.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.35 + Math.random() * 0.25, color,
    });
  }
}

/**
 * One player step: move, swing the axe, gather, eat. Returns events the
 * game turns into sounds and floating text.
 */
export function updatePlayer(player, input, world, dt, time) {
  const events = [];
  const move = input.move();
  player.moving = move.x !== 0 || move.y !== 0;
  if (player.moving) {
    player.facing = Math.atan2(move.y, move.x);
    const nx = player.x + move.x * PLAYER_SPEED * dt;
    const ny = player.y + move.y * PLAYER_SPEED * dt;
    if (!blockedAt(world, nx, player.y)) player.x = nx;
    if (!blockedAt(world, player.x, ny)) player.y = ny;
    player.x = Math.max(40, Math.min(2360, player.x));
    player.y = Math.max(40, Math.min(1760, player.y));
  }

  player.swing = Math.max(0, player.swing - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - STARVE_DPS * dt);
    if (Math.floor(time * 2) !== Math.floor((time - dt) * 2)) events.push({ type: 'starve' });
  }
  if (player.torchLit) {
    player.torchTime -= dt;
    if (player.torchTime <= 0) player.torchLit = false;
  }

  // A click (or Space) swings the axe toward the mouse.
  const wantSwing = input.clicked() || input.actionHeld('confirm');
  if (wantSwing && player.swing <= 0) {
    player.swing = SWING_COOLDOWN;
    const dx = input.mouse.worldX - player.x;
    const dy = input.mouse.worldY - player.y;
    if (Math.hypot(dx, dy) > 8) player.swingAngle = Math.atan2(dy, dx);
    else player.swingAngle = player.facing;
    events.push({ type: 'swing', x: player.x, y: player.y, angle: player.swingAngle });
    const node = nearestNode(world, player.x, player.y, AXE_RANGE + 26);
    if (node) {
      const d = Math.hypot(node.x - player.x, node.y - player.y);
      let da = Math.atan2(node.y - player.y, node.x - player.x) - player.swingAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (d <= AXE_RANGE + 30 && Math.abs(da) < AXE_ARC) {
        events.push({ type: 'hitNode', node, x: node.x, y: node.y });
      }
    }
  }
  return events;
}

/** Apply one axe hit on a node: yields go to the inventory. */
export function applyNodeHit(player, node, particles) {
  const out = [];
  if (node.kind === 'bush') {
    const n = node.berries;
    node.berries = 0;
    node.regrow = BUSH_REGROW;
    player.inventory.berry += n;
    player.gathered += n;
    addFloater(particles, node.x, node.y - 20, `+${n} berries`, '#ff7d9c');
    addSparks(particles, node.x, node.y, '#ff7d9c', 6);
    out.push('pickup');
    return out;
  }
  node.hits -= 1;
  addSparks(particles, node.x, node.y, node.kind === 'tree' ? '#c98f4e' : '#b8c0cc', 7);
  if (node.hits > 0) { out.push('chop'); return out; }
  if (node.kind === 'tree') {
    player.inventory.wood += 3;
    player.gathered += 3;
    addFloater(particles, node.x, node.y - 30, '+3 wood', '#e8b25c');
  } else if (node.kind === 'rock') {
    player.inventory.stone += 3;
    player.gathered += 3;
    addFloater(particles, node.x, node.y - 30, '+3 stone', '#cdd5df');
  } else if (node.kind === 'grass') {
    player.inventory.fiber += 2;
    player.gathered += 2;
    addFloater(particles, node.x, node.y - 20, '+2 fiber', '#a8d97e');
  }
  out.push('pickup');
  return out;
}

/** Eat one berry: hunger back, a little health with it. */
export function eatBerry(player, particles) {
  if (player.inventory.berry <= 0) return false;
  if (player.hunger >= PLAYER_MAX_HUNGER && player.hp >= PLAYER_MAX_HP) return false;
  player.inventory.berry -= 1;
  player.hunger = Math.min(PLAYER_MAX_HUNGER, player.hunger + BERRY_HUNGER);
  player.hp = Math.min(PLAYER_MAX_HP, player.hp + BERRY_HEAL);
  addFloater(particles, player.x, player.y - 30, '+20 food', '#ff7d9c');
  return true;
}

/** A wolf hunts the player, wanders by day, and fears firelight. */
export function updateWolf(wolf, player, world, dt, isNight, random) {
  const events = [];
  wolf.flash = Math.max(0, wolf.flash - dt);
  wolf.biteTimer = Math.max(0, wolf.biteTimer - dt);
  wolf.growlTimer -= dt;
  if (wolf.growlTimer <= 0) {
    wolf.growlTimer = random.range(5, 9);
    events.push({ type: 'growl' });
  }
  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy);

  const nearFire = world.campfires.some(
    (f) => Math.hypot(f.x - wolf.x, f.y - wolf.y) < FIRE_REPEL_RADIUS,
  );
  const nearTorch = player.torchLit
    && Math.hypot(player.x - wolf.x, player.y - wolf.y) < TORCH_REPEL_RADIUS;
  if (nearFire || nearTorch) {
    // Back away from the light, snarling.
    const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    wolf.x += Math.cos(away) * wolf.speed * 0.8 * dt;
    wolf.y += Math.sin(away) * wolf.speed * 0.8 * dt;
    wolf.state = 'flee';
    return events;
  }
  if (!isNight) {
    // By day a wolf wanders off and keeps its distance.
    wolf.wanderTimer -= dt;
    if (wolf.wanderTimer <= 0) {
      wolf.wanderTimer = random.range(1.5, 3.5);
      wolf.wanderAngle = random.range(0, Math.PI * 2);
    }
    wolf.x += Math.cos(wolf.wanderAngle) * wolf.speed * 0.4 * dt;
    wolf.y += Math.sin(wolf.wanderAngle) * wolf.speed * 0.4 * dt;
    wolf.state = 'wander';
    return events;
  }
  wolf.state = 'hunt';
  if (dist > 4) {
    wolf.x += (dx / dist) * wolf.speed * dt;
    wolf.y += (dy / dist) * wolf.speed * dt;
  }
  if (dist < WOLF_RADIUS + PLAYER_RADIUS + 6 && wolf.biteTimer <= 0) {
    wolf.biteTimer = WOLF_BITE_COOLDOWN;
    events.push({ type: 'bite', damage: WOLF_BITE });
  }
  return events;
}

/** The axe swing can also land on a wolf in its arc. */
export function axeHitsWolf(player, wolf) {
  if (player.swing <= 0.05) return false;
  const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
  if (d > AXE_RANGE + 24) return false;
  let da = Math.atan2(wolf.y - player.y, wolf.x - player.x) - player.swingAngle;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  return Math.abs(da) < AXE_ARC;
}

export function updateParticles(particles, dt, time, view, random) {
  for (const s of particles.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
  }
  particles.sparks = particles.sparks.filter((s) => s.life > 0);
  for (const f of particles.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  particles.floaters = particles.floaters.filter((f) => f.life > 0);
  // Drifting embers ride the wind across the whole view.
  if (particles.embers.length < 26 && Math.random() < 0.3) {
    particles.embers.push({
      x: random.range(view.x - 40, view.x + view.w + 40),
      y: view.y + view.h + 10,
      vy: -(12 + random.range(0, 22)), vx: random.range(-14, 6),
      size: random.range(1.5, 3.5), life: random.range(4, 8),
    });
  }
  for (const e of particles.embers) {
    e.x += (e.vx + Math.sin(time * 0.7 + e.y * 0.02) * 8) * dt;
    e.y += e.vy * dt;
    e.life -= dt;
  }
  particles.embers = particles.embers.filter((e) => e.life > 0 && e.y > view.y - 20);
}

export { PLAYER_RADIUS, WOLF_RADIUS };
