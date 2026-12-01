// Boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between four
// screens: title, play, game over and win.
//
// ?seed=N fixes the island. ?shot=title|day|night|craft (with &seed=N)
// stages that scene instead of running the loop, paints it, and sets
// window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createGame } from './game.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const random = createRandom(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

let game = createGame(canvas, seed, random);

function announce(text) {
  status.textContent = text;
}

if (shot) {
  stageShot(game, shot, random);
  game.frame(0);
  announce(`Emberfall Isle, ${shot} scene, seed ${seed}.`);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  announce('Emberfall Isle. Press Enter to begin.');
  function loop(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    acc += elapsed;
    while (acc >= STEP) {
      const next = game.frame(STEP);
      if (next && next.frame) game = next;
      acc -= STEP;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
