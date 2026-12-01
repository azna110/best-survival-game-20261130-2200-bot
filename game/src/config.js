// Emberfall Isle — tuning constants. One place holds every number the
// game balances on, so a balance change never means hunting through files.
export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const VIEW_W = 1280;
export const VIEW_H = 800;

// A full day is 120 seconds: 75 s of daylight, 45 s of night.
export const DAY_LENGTH = 120;
export const NIGHT_START = 75;
export const DAYS_TO_WIN = 5;

export const PLAYER_SPEED = 235;
export const PLAYER_RADIUS = 18;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;
// Hunger falls slowly; a berry is worth about a minute of it.
export const HUNGER_DRAIN = 0.32;
export const STARVE_DPS = 4;
export const BERRY_HUNGER = 20;
export const BERRY_HEAL = 5;
export const AXE_RANGE = 92;
export const AXE_ARC = 1.9;
export const AXE_DAMAGE = 1;
export const SWING_COOLDOWN = 0.38;

export const WOLF_SPEED = 168;
export const WOLF_RADIUS = 17;
export const WOLF_HP = 2;
export const WOLF_BITE = 12;
export const WOLF_BITE_COOLDOWN = 1.1;
// Wolves will not step inside a campfire's warm circle.
export const FIRE_REPEL_RADIUS = 150;
export const TORCH_REPEL_RADIUS = 90;

// Gathering yields and build costs: every craft spends one thing to save another.
export const TREE_HITS = 3;
export const TREE_WOOD = 3;
export const ROCK_HITS = 3;
export const ROCK_STONE = 3;
export const BUSH_BERRIES = 3;
export const BUSH_REGROW = 45;
export const GRASS_FIBER = 2;

export const COST_CAMPFIRE = { wood: 5, stone: 3 };
export const COST_SHELTER = { wood: 8, fiber: 4 };
export const COST_TORCH = { wood: 2, fiber: 1 };
export const CAMPFIRE_LIGHT = 260;
export const TORCH_LIGHT = 150;
export const FIRE_HEAL_RADIUS = 130;
export const FIRE_HEAL_RATE = 2.5;

// World dressing counts, all placed by the seeded generator.
export const COUNT_TREES = 46;
export const COUNT_ROCKS = 22;
export const COUNT_BUSHES = 16;
export const COUNT_GRASS = 70;
export const COUNT_FLOWERS = 40;

export const BEST_KEY = 'emberfall-isle-best-days';
