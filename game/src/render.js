// Ember vs Tide — all drawing: floodlit pitch, stands, kits, ball,
// scoreboard/clock, banners. Reads world state, never mutates it.

import { W, H, PITCH, GOAL_HALF, GOAL_DEPTH, TEAMS, clamp } from './config.js';
import { clockText } from './world.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

// Deterministic crowd dots, generated once.
const CROWD = [];
{
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const palette = ['#f4d8b0', '#e8490f', '#ffb03a', '#bfefff', '#0e7fa8', '#f2f2f2', '#7a4a2b', '#ffd9e8'];
  for (let row = 0; row < 5; row++) {
    for (let x = 14; x < W - 10; x += 17) {
      CROWD.push({ x: x + rnd() * 7, y: 16 + row * 17 + rnd() * 5, c: palette[(rnd() * palette.length) | 0], ph: rnd() * 6.28, top: true });
      CROWD.push({ x: x + rnd() * 7, y: H - 88 + row * 17 + rnd() * 5, c: palette[(rnd() * palette.length) | 0], ph: rnd() * 6.28, top: false });
    }
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b2440');
  grad.addColorStop(0.5, '#141b30');
  grad.addColorStop(1, '#1b2440');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Ad boards around the pitch.
  ctx.fillStyle = '#0d2b45';
  ctx.fillRect(PITCH.x - 46, PITCH.y - 22, PITCH.w + 92, 16);
  ctx.fillRect(PITCH.x - 46, PITCH.y + PITCH.h + 6, PITCH.w + 92, 16);
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const boards = ['EMBER FOXES', 'TIDE HERONS', 'LANTERN LEAGUE', 'EMBER vs TIDE', 'FLOODLIT FINAL'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#ffb03a' : '#bfefff';
    const bx = PITCH.x + 110 + i * 220;
    ctx.fillText(boards[i], bx, PITCH.y - 14);
    ctx.fillText(boards[(i + 2) % 5], bx, PITCH.y + PITCH.h + 14);
  }
  // Crowd: bounce grows with excitement (goal = everyone up).
  const amp = 1 + world.crowd * 5;
  for (const f of CROWD) {
    const bounce = Math.abs(Math.sin(world.time * (2 + world.crowd * 5) + f.ph)) * amp;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y - bounce, 4.6, 0, 6.29);
    ctx.fill();
    ctx.fillRect(f.x - 4.6, f.y - bounce + 3.4, 9.2, 6);
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e8b3a' : '#35a143';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // Floodlight sheen.
  const sheen = ctx.createRadialGradient(CX, CY, 120, CX, CY, 760);
  sheen.addColorStop(0, 'rgba(255,255,220,0.13)');
  sheen.addColorStop(1, 'rgba(0,30,10,0.20)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath(); ctx.moveTo(CX, y); ctx.lineTo(CX, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 78, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(CX, CY, 4, 0, 6.29); ctx.fill();
  // Boxes, penalty spots, arcs, corners — both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? gx : gx - 150, CY - 150, 150, 300); // penalty box
    ctx.strokeRect(side === 0 ? gx : gx - 62, CY - 78, 62, 156);    // six-yard box
    ctx.beginPath(); ctx.arc(gx + dir * 104, CY, 4, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 104, CY, 62, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2); ctx.stroke();
  }
  drawGoal(ctx, x, -1);
  drawGoal(ctx, x + w, 1);
}

function drawGoal(ctx, lineX, outward) {
  const top = CY - GOAL_HALF, bot = CY + GOAL_HALF;
  const backX = lineX + outward * GOAL_DEPTH;
  // Net.
  ctx.fillStyle = 'rgba(240,248,255,0.20)';
  ctx.fillRect(Math.min(lineX, backX), top, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const nx = lineX + outward * (GOAL_DEPTH / 4) * i;
    ctx.beginPath(); ctx.moveTo(nx, top); ctx.lineTo(nx, bot); ctx.stroke();
  }
  for (let i = 1; i < 7; i++) {
    const ny = top + (GOAL_HALF * 2 / 7) * i;
    ctx.beginPath(); ctx.moveTo(lineX, ny); ctx.lineTo(backX, ny); ctx.stroke();
  }
  // Frame + posts.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(Math.min(lineX, backX), top, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.fillStyle = '#fff';
  for (const py of [top, bot]) {
    ctx.beginPath(); ctx.arc(lineX, py, 5.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#c33'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawPlayer(ctx, world, p) {
  const team = TEAMS[p.team];
  const isGk = p.role === 'GK';
  const shirt = isGk ? (p.team === 0 ? '#c6e02e' : '#c22e8f') : team.shirt;
  const trim = isGk ? '#20300a' : team.shirt2;
  const speed = Math.hypot(p.vx, p.vy);
  const stride = Math.sin(p.runPhase) * clamp(speed / 14, 0, 11);
  const celebrate = p.celebrateT > 0;
  const hop = celebrate ? Math.abs(Math.sin(world.time * 9 + p.slot)) * 12 : 0;
  const lean = p.lungeT > 0 ? 10 : p.diveT > 0 ? 14 : 0;
  const bx = p.x + p.faceX * lean;
  const by = p.y + p.faceY * lean - hop;

  // Shadow.
  ctx.fillStyle = 'rgba(0,40,10,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 17, 15, 5.5, 0, 0, 6.29); ctx.fill();

  // Active-player ring + direction tick.
  if (p === world.active && world.phase === 'play') {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 20, 8, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(bx + p.faceX * 26, by + p.faceY * 26);
    ctx.lineTo(bx + p.faceX * 17 - p.faceY * 6, by + p.faceY * 17 + p.faceX * 6);
    ctx.lineTo(bx + p.faceX * 17 + p.faceY * 6, by + p.faceY * 17 - p.faceX * 6);
    ctx.closePath(); ctx.fill();
  }
  // Pass-target marker.
  if (world.ball.passTarget === p) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 17, 7, 0, 0, 6.29); ctx.stroke();
  }

  // Legs (animated stride, team socks).
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 5.5; ctx.lineCap = 'round';
  const px = -p.faceY, py = p.faceX;
  for (const s of [-1, 1]) {
    const swing = celebrate ? 4 : stride * s;
    ctx.beginPath();
    ctx.moveTo(bx + px * 6 * s, by + 8 + py * 6 * s);
    ctx.lineTo(bx + px * 9 * s + p.faceX * swing, by + 20 + py * 9 * s + p.faceY * swing - (celebrate ? 6 : 0));
    ctx.stroke();
    // Boot.
    ctx.fillStyle = '#1c2430';
    ctx.beginPath();
    ctx.arc(bx + px * 9 * s + p.faceX * swing, by + 20 + py * 9 * s + p.faceY * swing - (celebrate ? 6 : 0), 3.4, 0, 6.29);
    ctx.fill();
  }
  // Shorts.
  ctx.fillStyle = isGk ? '#222' : team.shorts;
  ctx.beginPath(); ctx.ellipse(bx, by + 7, 12.5, 8.5, 0, 0, 6.29); ctx.fill();
  // Torso: shirt with sash stripe + number.
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.ellipse(bx, by - 4, 14.5, 13, 0, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(bx, by - 4, 14.5, 13, 0, 0, 6.29); ctx.clip();
  ctx.fillStyle = trim;
  ctx.save();
  ctx.translate(bx, by - 4); ctx.rotate(-0.6);
  ctx.fillRect(-18, -3.5, 36, 7);
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `800 11px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), bx, by - 3);
  // Arms: out wide when celebrating or diving.
  ctx.strokeStyle = team.skin[p.slot];
  ctx.lineWidth = 5;
  const armUp = celebrate || p.diveT > 0;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(bx + px * 13 * s, by - 6 + py * 13 * s);
    ctx.lineTo(bx + px * 20 * s + (armUp ? p.faceX * 4 : -p.faceX * stride * 0.5 * s),
      by + (armUp ? -20 : 3) + py * 20 * s);
    ctx.stroke();
  }
  // Head + hair.
  ctx.fillStyle = team.skin[p.slot];
  ctx.beginPath(); ctx.arc(bx, by - 20, 8, 0, 6.29); ctx.fill();
  ctx.fillStyle = team.hair[p.slot];
  ctx.beginPath(); ctx.arc(bx - p.faceX * 1.5, by - 22.5, 7.6, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Ground shadow shrinks as the ball rises.
  const shScale = clamp(1 - b.z / 130, 0.35, 1);
  ctx.fillStyle = 'rgba(0,40,10,0.4)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 6, 10 * shScale, 4 * shScale, 0, 0, 6.29); ctx.fill();
  const r = 9 + b.z * 0.045;
  const by = b.y - b.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, by, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#9aa4ae'; ctx.lineWidth = 1.4; ctx.stroke();
  // Pentagon patches rotating with spin.
  ctx.fillStyle = '#1c2430';
  for (let i = 0; i < 5; i++) {
    const a = b.spin + (i / 5) * 6.283;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * r * 0.58, by + Math.sin(a) * r * 0.58, r * 0.24, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(b.x, by, r * 0.3, 0, 6.29); ctx.fill();
}

function drawScoreboard(ctx, world) {
  const w = 560, h = 66, x = CX - w / 2, y = 8;
  ctx.fillStyle = 'rgba(8,14,28,0.92)';
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team chips.
  for (const [team, chipX] of [[0, x + 14], [1, x + w - 118]]) {
    ctx.fillStyle = TEAMS[team].shirt;
    rr(ctx, chipX, y + 13, 104, 40, 9); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `900 25px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(TEAMS[team].short, chipX + 52, y + 34);
  }
  // Score, huge.
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 44px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]} – ${world.score[1]}`, CX - 52, y + 35);
  // Clock in its own amber box.
  ctx.fillStyle = '#ffb03a';
  rr(ctx, CX + 62, y + 13, 108, 40, 9); ctx.fill();
  ctx.fillStyle = '#241300';
  ctx.font = `900 27px ${FONT}`;
  ctx.fillText(clockText(world), CX + 116, y + 34);
}

function banner(ctx, title, sub, color) {
  ctx.fillStyle = 'rgba(6,12,24,0.55)';
  ctx.fillRect(0, CY - 118, W, 236);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 96px ${FONT}`;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(title, CX + 4, CY - 34 + 4);
  ctx.fillStyle = color;
  ctx.fillText(title, CX, CY - 34);
  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sub, CX, CY + 44);
}

export function draw(ctx, world) {
  drawStands(ctx, world);
  drawPitch(ctx);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  // Confetti over everything on the pitch.
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  drawScoreboard(ctx, world);

  // Shot charge bar above the carrier.
  if (world.charge > 0.02 && world.ball.owner) {
    const o = world.ball.owner;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, o.x - 34, o.y - 52, 68, 11, 5); ctx.fill();
    ctx.fillStyle = world.charge > 0.8 ? '#ff4444' : '#ffe14d';
    rr(ctx, o.x - 32, o.y - 50, 64 * world.charge, 7, 4); ctx.fill();
  }
  // Referee message line under the scoreboard.
  if (world.messageT > 0 && world.phase === 'play') {
    ctx.font = `800 24px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(world.message).width + 36;
    ctx.fillStyle = 'rgba(8,14,28,0.85)';
    rr(ctx, CX - tw / 2, 84, tw, 36, 10); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(world.message, CX, 103);
  }
  // Stamina + controls footer.
  const active = world.active;
  if (active && world.phase === 'play') {
    ctx.fillStyle = 'rgba(8,14,28,0.85)';
    rr(ctx, 16, H - 44, 218, 32, 9); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('STAMINA', 28, H - 28);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, 104, H - 36, 118, 14, 6); ctx.fill();
    ctx.fillStyle = active.stamina > 0.3 ? '#7ee787' : '#ff7b72';
    rr(ctx, 104, H - 36, 118 * active.stamina, 14, 6); ctx.fill();
  }
  ctx.font = `600 16.5px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const controls = 'WASD move · Shift sprint · J / click pass · U through-ball · hold K / mouse shoot · L tackle · Q switch';
  const cw = ctx.measureText(controls).width + 34;
  ctx.fillStyle = 'rgba(8,14,28,0.88)';
  rr(ctx, CX + 90 - cw / 2, H - 44, cw, 32, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillText(controls, CX + 90, H - 27);

  if (world.phase === 'title') {
    banner(ctx, 'EMBER vs TIDE', 'Ember Foxes v Tide Herons — press ENTER or click to kick off', '#ffb03a');
  } else if (world.phase === 'goal') {
    const t = TEAMS[world.scorer];
    banner(ctx, 'GOAL!', `${t.name} score — ${TEAMS[0].short} ${world.score[0]} – ${world.score[1]} ${TEAMS[1].short} · ${clockText(world)}`,
      world.scorer === 0 ? '#ffb03a' : '#7fd8ff');
  } else if (world.phase === 'fulltime') {
    const [a, b] = world.score;
    const result = a === b ? 'Honours even' : `${TEAMS[a > b ? 0 : 1].name} win the Lantern League!`;
    banner(ctx, 'FULL TIME', `${TEAMS[0].name} ${a} – ${b} ${TEAMS[1].name} · ${result}`, '#ffffff');
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(`Shots ${world.stats.shots[0]}–${world.stats.shots[1]} · Passes ${world.stats.passes[0]}–${world.stats.passes[1]} · Tackles ${world.stats.tackles[0]}–${world.stats.tackles[1]} · ENTER for a rematch`,
      CX, CY + 92);
  }
}
