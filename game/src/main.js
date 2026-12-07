// Pocket Soccer — entry point. Wires input, match and rendering together
// and runs the loop. A `?scene=` query stages a real game state for the
// screenshots (kickoff / attack / goal / fulltime); without one the game
// opens on its title screen like any player would see it.

import { CANVAS_H, CANVAS_W } from './config.js';
import { Ball } from './ball.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const match = new Match(input);
const ball = new Ball();
match.attachBall(ball);

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
if (scene) {
  // Screenshot set-ups run the real loop from a staged state.
  match.applyScene(scene);
} else {
  match.phase = 'title';
}

// Debug handle for the playtest driver: score, clock, phase and ball state.
window.__soccer = {
  match,
  ball,
  state() {
    return {
      phase: match.phase,
      score: [...match.score],
      clock: match.clockText(),
      clockSeconds: Math.round(match.clock * 10) / 10,
      ball: { x: Math.round(ball.x), y: Math.round(ball.y), z: Math.round(ball.z), owner: ball.owner ? ball.owner.name : null },
      controlled: match.human.controlled ? match.human.controlled.name : null,
      paused: match.paused,
    };
  },
};

let last = performance.now();
let frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frames++;
  match.update(dt);
  drawGame(ctx, match, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Let the status line announce the score for screen readers.
const status = document.getElementById('status');
setInterval(() => {
  if (!status) return;
  status.textContent =
    match.phase === 'title'
      ? 'Pocket Soccer. Press Enter to kick off.'
      : `Foxes ${match.score[0]}, Herons ${match.score[1]}, ${match.clockText()}, ${match.phase}.`;
}, 1000);
