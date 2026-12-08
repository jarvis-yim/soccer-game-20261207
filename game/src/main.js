// Ember vs Tide — boot, frame loop, canvas scaling, and the staged
// screenshot scenes (?shot=play|attack|goal|end) used for the entry's
// real browser renders. Staging only arranges the same world the game
// simulates; rendering is identical to live play.

import { W, H, PITCH } from './config.js';
import { createWorld, update, startMatch, kickoff } from './world.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, playCue } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let scale = 1, offX = 0, offY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  scale = Math.min(canvas.width / W, canvas.height / H);
  offX = (canvas.width - W * scale) / 2;
  offY = (canvas.height - H * scale) / 2;
}
addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = createWorld(seed);
const input = createInput(canvas, (clientX, clientY) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((clientX - rect.left) / rect.width) * canvas.width;
  const py = ((clientY - rect.top) / rect.height) * canvas.height;
  return { x: (px - offX) / scale, y: (py - offY) / scale };
});
addEventListener('pointerdown', ensureAudio);
addEventListener('keydown', ensureAudio);

const CY = PITCH.y + PITCH.h / 2;
function place(team, slot, x, y, faceX = 1, faceY = 0) {
  const p = world.players.find((q) => q.team === team && q.slot === slot);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.faceX = faceX; p.faceY = faceY;
  return p;
}

// Arrange a lively, readable match moment for screenshots / attract mode.
function stage(name) {
  startMatch(world);
  world.events.length = 0;
  if (name === 'play') {
    world.score = [1, 1]; world.clockMin = 34.2;
    // Ember #10 dribbles through midfield, Herons press, pass on.
    place(0, 0, 140, CY); place(0, 1, 330, 250); place(0, 2, 320, 500);
    place(0, 3, 520, 300); place(0, 5, 760, 250);
    const carrier = place(0, 4, 610, 420, 0.9, -0.35);
    place(1, 0, 1145, CY, -1); place(1, 1, 960, 260, -1); place(1, 2, 950, 500, -1);
    place(1, 3, 700, 360, -0.8, 0.4); place(1, 4, 820, 470, -1); place(1, 5, 470, 380, -1);
    world.ball.owner = carrier; world.ball.lastTouch = 0;
    world.ball.x = carrier.x + 18; world.ball.y = carrier.y - 7;
    world.active = carrier;
    world.crowd = 0.55;
    world.message = 'Ember break through midfield!'; world.messageT = 3;
  } else if (name === 'attack') {
    world.score = [2, 1]; world.clockMin = 71.6;
    // A rising shot beats the diving Herons keeper.
    place(0, 0, 140, CY); place(0, 1, 430, 260); place(0, 2, 420, 510);
    place(0, 3, 700, 470); place(0, 4, 820, 300);
    const shooter = place(0, 5, 905, 395, 1, -0.15);
    place(1, 0, 1152, CY - 34, -1, 0.5).diveT = 0.5;
    place(1, 1, 1010, 300, -1); place(1, 2, 990, 505, -1);
    place(1, 3, 860, 350, -0.9, 0.3); place(1, 4, 760, 520, -1); place(1, 5, 540, 390, -1);
    const b = world.ball;
    b.owner = null; b.x = 1065; b.y = CY - 18; b.z = 34; b.vz = 60;
    b.vx = 620; b.vy = -40; b.shotBy = 0; b.lastTouch = 0; b.spin = 2.2;
    world.active = shooter;
    world.crowd = 0.9;
    world.message = 'The shot is rising…'; world.messageT = 3;
  } else if (name === 'goal') {
    world.score = [2, 1]; world.clockMin = 72.05;
    world.phase = 'goal'; world.phaseT = 3.2; world.scorer = 0; world.crowd = 1;
    place(0, 0, 150, CY); place(0, 1, 520, 280); place(0, 2, 510, 500);
    place(0, 3, 800, 470); place(0, 4, 880, 300);
    const scorer = place(0, 5, 975, 360, 0.6, -0.8);
    place(1, 0, 1148, CY + 30, -1); place(1, 1, 1020, 290, -1); place(1, 2, 1000, 510, -1);
    place(1, 3, 850, 390, -1); place(1, 4, 740, 500, -1); place(1, 5, 560, 380, -1);
    for (const p of world.players) if (p.team === 0) p.celebrateT = 3;
    const b = world.ball;
    b.owner = null; b.x = PITCH.x + PITCH.w + 20; b.y = CY - 22; b.z = 6;
    b.vx = 30; b.vy = 0; b.lastTouch = 0;
    world.active = scorer;
    for (let i = 0; i < 150; i++) {
      world.confetti.push({
        x: (i * 173) % W, y: 40 + ((i * 97) % 560),
        vx: ((i * 31) % 90) - 45, vy: 30 + ((i * 17) % 80),
        rot: i * 0.7, vr: ((i % 7) - 3),
        color: ['#ffb03a', '#e8490f', '#bfefff', '#0e7fa8', '#fff3c4'][i % 5],
        life: 3,
      });
    }
  } else if (name === 'end') {
    world.score = [3, 2]; world.clockMin = 90;
    world.phase = 'fulltime'; world.crowd = 0.95;
    world.stats = { shots: [11, 8], passes: [64, 57], tackles: [9, 12] };
    place(0, 0, 180, CY); place(0, 1, 430, 270); place(0, 2, 430, 500);
    place(0, 3, 590, 330); place(0, 4, 590, 460); place(0, 5, 720, CY);
    place(1, 0, 1100, CY, -1); place(1, 1, 900, 280, -1); place(1, 2, 900, 500, -1);
    place(1, 3, 760, 320, -1); place(1, 4, 760, 470, -1); place(1, 5, 620, 390, -1);
    world.ball.owner = null; world.ball.x = 640; world.ball.y = CY + 40;
    world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0;
  }
}

const shot = params.get('shot');
if (shot) stage(shot);
const frozen = params.has('freeze'); // screenshot harness: render, don't simulate play

let last = performance.now();
let announced = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    update(world, input.poll(), dt);
    input.consume();
    for (const cue of world.events.splice(0)) playCue(cue);
  } else {
    world.time += dt; // crowd + confetti still breathe in staged shots
    for (const c of world.confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; }
  }
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scale, scale);
  draw(ctx, world);
  ctx.restore();
  const line = `Ember Foxes ${world.score[0]}, Tide Herons ${world.score[1]}, ${world.phase}`;
  if (line !== announced) { announced = line; status.textContent = line; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small hook for headless verification of the real game.
window.__game = { world, startMatch: () => startMatch(world), kickoff: (t) => kickoff(world, t), stage };
