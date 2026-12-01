// The island itself: terrain, resource nodes and the things the player
// builds. The generator only places things; the game owns what happens
// to them afterwards.
import {
  WORLD_W, WORLD_H, COUNT_TREES, COUNT_ROCKS, COUNT_BUSHES,
  COUNT_GRASS, COUNT_FLOWERS, TREE_HITS, ROCK_HITS, BUSH_BERRIES,
} from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

function farFromSpawn(x, y) {
  const dx = x - WORLD_W / 2;
  const dy = y - WORLD_H / 2;
  return Math.hypot(dx, dy) > 170;
}

function scatter(random, count, margin, minGap, placed) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = random.range(margin, WORLD_W - margin);
    const y = random.range(margin, WORLD_H - margin);
    if (!farFromSpawn(x, y)) continue;
    // Keep the pond clear: it sits in the north-west quarter.
    if (Math.hypot(x - 560, y - 420) < 190) continue;
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) continue;
    const spot = { x, y };
    spots.push(spot);
    placed.push(spot);
  }
  return spots;
}

export function createWorld(random) {
  const placed = [];
  const trees = scatter(random, COUNT_TREES, 90, 70, placed).map((s) => ({
    kind: KIND_TREE, x: s.x, y: s.y, hits: TREE_HITS,
    sway: random.range(0, Math.PI * 2), pine: random.next() < 0.55,
    size: random.range(0.85, 1.25),
  }));
  const rocks = scatter(random, COUNT_ROCKS, 90, 80, placed).map((s) => ({
    kind: KIND_ROCK, x: s.x, y: s.y, hits: ROCK_HITS,
    size: random.range(0.8, 1.3), tone: random.pick([0, 1, 2]),
  }));
  const bushes = scatter(random, COUNT_BUSHES, 90, 90, placed).map((s) => ({
    kind: KIND_BUSH, x: s.x, y: s.y, berries: BUSH_BERRIES,
    regrow: 0, size: random.range(0.9, 1.2),
  }));
  const grass = scatter(random, COUNT_GRASS, 70, 34, placed).map((s) => ({
    kind: KIND_GRASS, x: s.x, y: s.y, hits: 1,
    sway: random.range(0, Math.PI * 2),
  }));
  const flowers = scatter(random, COUNT_FLOWERS, 70, 30, placed).map((s) => ({
    x: s.x, y: s.y, hue: random.pick(['#e86a92', '#f2c14e', '#c9a7eb']),
  }));
  return {
    trees, rocks, bushes, grass, flowers,
    campfires: [],
    shelters: [],
    torches: [],
    pond: { x: 560, y: 420, r: 150 },
    spawn: { x: WORLD_W / 2, y: WORLD_H / 2 },
  };
}

/** The nearest living node of any gatherable kind within reach of (x, y). */
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (node) => {
    if (node.hits <= 0) return;
    if (node.kind === KIND_BUSH && node.berries <= 0) return;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestD) { bestD = d; best = node; }
  };
  world.trees.forEach(consider);
  world.rocks.forEach(consider);
  world.bushes.forEach(consider);
  world.grass.forEach(consider);
  return best;
}

/** True when (x, y) is blocked by solid terrain or a solid node. */
export function blockedAt(world, x, y) {
  if (x < 46 || x > WORLD_W - 46 || y < 46 || y > WORLD_H - 46) return true;
  const p = world.pond;
  if (Math.hypot(x - p.x, y - p.y) < p.r - 6) return true;
  for (const t of world.trees) {
    if (t.hits > 0 && Math.hypot(x - t.x, y - t.y) < 20) return true;
  }
  for (const r of world.rocks) {
    if (r.hits > 0 && Math.hypot(x - r.x, y - r.y) < 24) return true;
  }
  return false;
}

/** Bushes slowly grow their berries back while the player survives. */
export function updateWorld(world, dt) {
  for (const b of world.bushes) {
    if (b.berries <= 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = BUSH_BERRIES;
    }
  }
}
