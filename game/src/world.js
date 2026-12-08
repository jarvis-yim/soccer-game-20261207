// Ember vs Tide — match simulation: players, ball physics, team AI,
// goalkeeper, tackling, stamina, clock and match phases. No drawing here.

import { PITCH, GOAL_HALF, MATCH_SECONDS, BALL_R, TEAMS, FORMATION, TUNING, clamp, dist } from './config.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;
const BAR_Z = 48; // crossbar height in ball-z pixels; higher shots fly over

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function homePos(team, slot) {
  const f = FORMATION[slot];
  const fx = team === 0 ? f.fx : 1 - f.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h };
}

export function createWorld(seed = 7) {
  const world = {
    rng: mulberry32(seed),
    players: [],
    ball: { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, passTarget: null, shotBy: -1, spin: 0 },
    score: [0, 0],
    clockMin: 0,
    phase: 'title', // title | play | goal | fulltime
    phaseT: 0,
    active: null,   // player the human controls (team 0)
    charge: 0,      // shot charge 0..1
    message: '',
    messageT: 0,
    crowd: 0.25,    // excitement 0..1, spikes on goals
    confetti: [],
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0] },
    scorer: null,
    events: [],     // sound cues drained by main: 'kick' | 'whistle' | 'goal' | 'tackle' | 'post'
    time: 0,
  };
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((f, slot) => {
      const h = homePos(team, slot);
      world.players.push({
        team, slot, role: f.role, pace: f.pace,
        x: h.x, y: h.y, vx: 0, vy: 0,
        faceX: TEAMS[team].dir, faceY: 0,
        stamina: 1, runPhase: world.rng() * 6.28,
        tackleCd: 0, lungeT: 0, diveT: 0, celebrateT: 0,
        decideT: world.rng() * 0.4, targetX: h.x, targetY: h.y,
        number: [1, 4, 5, 8, 10, 9][slot],
      });
    });
  }
  world.active = world.players.find((p) => p.team === 0 && p.role === 'FW');
  return world;
}

export function kickoff(world, toTeam) {
  for (const p of world.players) {
    const h = homePos(p.team, p.slot);
    p.x = h.x; p.y = h.y; p.vx = 0; p.vy = 0;
    p.faceX = TEAMS[p.team].dir; p.faceY = 0; p.celebrateT = 0; p.lungeT = 0;
  }
  const fw = world.players.find((p) => p.team === toTeam && p.role === 'FW');
  fw.x = CX - TEAMS[toTeam].dir * 26; fw.y = CY;
  const b = world.ball;
  b.x = CX; b.y = CY; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
  b.owner = fw; b.lastTouch = toTeam; b.passTarget = null; b.shotBy = -1;
  if (toTeam === 0) world.active = fw;
  world.phase = 'play'; world.phaseT = 0; world.charge = 0;
}

export function startMatch(world) {
  world.score = [0, 0];
  world.clockMin = 0;
  world.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0] };
  for (const p of world.players) p.stamina = 1;
  kickoff(world, 0);
  world.events.push('whistle');
  say(world, 'Kick off — Ember Foxes to play!');
}

function say(world, text) { world.message = text; world.messageT = 2.6; }

function goalX(team) { return team === 0 ? PITCH.x + PITCH.w : PITCH.x; } // goal this team attacks

function releaseBall(world, p, tx, ty, speed, lift = 0) {
  const b = world.ball;
  const d = Math.max(1, dist(p.x, p.y, tx, ty));
  b.x = p.x + ((tx - p.x) / d) * 18;
  b.y = p.y + ((ty - p.y) / d) * 18;
  b.vx = ((tx - p.x) / d) * speed;
  b.vy = ((ty - p.y) / d) * speed;
  b.vz = lift; b.z = Math.max(b.z, lift > 0 ? 2 : 0);
  b.owner = null; b.lastTouch = p.team; b.passTarget = null; b.shotBy = -1;
  p.faceX = (tx - p.x) / d; p.faceY = (ty - p.y) / d;
  world.events.push('kick');
}

function doPass(world, p, through) {
  const mates = world.players.filter((q) => q.team === p.team && q !== p && q.role !== 'GK');
  const dir = TEAMS[p.team].dir;
  // Best receiver: ahead of the ball, open, roughly toward the aim/facing.
  let best = null, bestScore = -1e9;
  for (const m of mates) {
    const ahead = (m.x - p.x) * dir;
    const d = dist(p.x, p.y, m.x, m.y);
    const facing = ((m.x - p.x) * p.faceX + (m.y - p.y) * p.faceY) / Math.max(1, d);
    const score = facing * 260 + ahead * 0.55 - d * 0.35 + world.rng() * 30;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return;
  const lead = through ? 0.55 : 0.22;
  const tx = best.x + best.vx * lead + (through ? dir * 90 : 0);
  const ty = best.y + best.vy * lead;
  releaseBall(world, p, tx, ty, through ? TUNING.throughSpeed : TUNING.passSpeed);
  world.ball.passTarget = best;
  world.stats.passes[p.team]++;
  if (p.team === 0) world.active = best;
}

function doShoot(world, p, power, aimY) {
  const gx = goalX(p.team);
  const ty = aimY !== undefined ? aimY : CY + (world.rng() * 2 - 1) * (GOAL_HALF - 14);
  const speed = TUNING.shotSpeedMin + (TUNING.shotSpeedMax - TUNING.shotSpeedMin) * power;
  releaseBall(world, p, gx, ty, speed, 70 + power * 150); // the shot rises
  world.ball.shotBy = p.team;
  world.ball.powerShot = speed > 720;
  world.ball.keeperRolled = false;
  world.ball.beatsKeeper = false;
  world.stats.shots[p.team]++;
  world.crowd = Math.min(1, world.crowd + 0.35);
}

function nearest(world, team, x, y, skipGk = true) {
  let best = null, bd = 1e9;
  for (const p of world.players) {
    if (p.team !== team || (skipGk && p.role === 'GK')) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = ((tx - p.x) / d) * s;
  p.vy = ((ty - p.y) / d) * s;
  p.faceX = (tx - p.x) / d; p.faceY = (ty - p.y) / d;
}

function aiDecide(world, p, dt) {
  const b = world.ball;
  const dir = TEAMS[p.team].dir;
  const home = homePos(p.team, p.slot);
  // Whole team shifts with the ball, forwards push up when we have it.
  const shiftX = (b.x - CX) * (p.role === 'FW' ? 0.34 : 0.26);
  const shiftY = (b.y - CY) * 0.22;
  let tx = clamp(home.x + shiftX, PITCH.x + 24, PITCH.x + PITCH.w - 24);
  let ty = clamp(home.y + shiftY, PITCH.y + 24, PITCH.y + PITCH.h - 24);
  let speed = TUNING.aiSpeed * p.pace;

  if (p.role === 'GK') {
    const lineX = p.team === 0 ? PITCH.x + 30 : PITCH.x + PITCH.w - 30;
    const ballThreat = Math.abs(b.x - lineX) < 340;
    tx = lineX + (ballThreat ? dir * 16 : 0);
    ty = clamp(CY + (b.y - CY) * 0.62, CY - GOAL_HALF - 26, CY + GOAL_HALF + 26);
    speed = 265;
    // Dive: a shot is flying at my goal — burst across its path.
    if (b.shotBy === 1 - p.team && Math.sign(b.vx) === -dir && Math.abs(b.x - lineX) < 300) {
      const tHit = Math.abs((lineX - b.x) / Math.max(1, Math.abs(b.vx)));
      ty = clamp(b.y + b.vy * tHit, CY - GOAL_HALF - 30, CY + GOAL_HALF + 30);
      tx = lineX + dir * 10;
      speed = 325; p.diveT = 0.45;
    }
    if (b.owner === p) { // keeper distributes after a catch
      p.decideT -= dt;
      if (p.decideT <= 0) { doPass(world, p, false); p.decideT = 0.5; }
    }
    moveToward(p, tx, ty, speed, dt);
    return;
  }

  if (b.owner === p) {
    // AI carrier: drive at goal, pass under pressure, shoot in range.
    const gx = goalX(p.team);
    const dGoal = dist(p.x, p.y, gx, CY);
    const presser = nearest(world, 1 - p.team, p.x, p.y);
    const pressure = presser ? dist(p.x, p.y, presser.x, presser.y) : 999;
    p.decideT -= dt;
    if (dGoal < 300 && p.decideT <= 0) { doShoot(world, p, 0.45 + world.rng() * 0.4); p.decideT = 0.6; return; }
    if (pressure < 74 && p.decideT <= 0) {
      if (world.rng() < 0.78) { doPass(world, p, world.rng() < 0.3); p.decideT = 0.5; return; }
      p.decideT = 0.35;
    }
    // Weave around the nearest presser.
    let wx = gx, wy = CY + Math.sin(world.time * 1.7 + p.slot * 2.1) * 90;
    if (presser && pressure < 110) wy += (p.y < presser.y ? -120 : 120);
    moveToward(p, wx, clamp(wy, PITCH.y + 40, PITCH.y + PITCH.h - 40),
      TUNING.aiSpeed * p.pace * TUNING.dribbleSpeed * 1.12, dt);
    return;
  }

  const ownerTeam = b.owner ? b.owner.team : -1;
  if (b.passTarget === p) { // run onto the pass
    moveToward(p, b.x + b.vx * 0.18, b.y + b.vy * 0.18, speed * 1.08, dt);
    return;
  }
  if (!b.owner && b.z < 26) { // loose ball: closest two chase
    const chaser = nearest(world, p.team, b.x, b.y);
    if (chaser === p) { moveToward(p, b.x, b.y, speed * 1.1, dt); return; }
  }
  if (ownerTeam === 1 - p.team) {
    // Defending: nearest presses the carrier, second contains goal-side.
    const carrier = b.owner;
    const sorted = world.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, c) => dist(a.x, a.y, carrier.x, carrier.y) - dist(c.x, c.y, carrier.x, carrier.y));
    if (sorted[0] === p) {
      const sprinting = dist(p.x, p.y, carrier.x, carrier.y) > 90 && p.stamina > 0.15;
      if (sprinting) p.stamina = Math.max(0, p.stamina - TUNING.staminaDrain * dt);
      moveToward(p, carrier.x + carrier.vx * 0.12, carrier.y + carrier.vy * 0.12,
        speed * (sprinting ? 1.42 : 1.05), dt);
      // AI tackle when close and goal-side-ish.
      p.tackleCd -= dt;
      if (dist(p.x, p.y, carrier.x, carrier.y) < TUNING.tackleRange && p.tackleCd <= 0) {
        p.tackleCd = 1.1; p.lungeT = 0.28;
        if (world.rng() < 0.52) steal(world, p, carrier);
        else world.events.push('tackle');
      }
      return;
    }
    if (sorted[1] === p) {
      tx = (carrier.x + (p.team === 0 ? PITCH.x : PITCH.x + PITCH.w)) / 2;
      ty = (carrier.y + CY) / 2;
    }
  }
  if (ownerTeam === p.team && p.role === 'FW') { // make a run in behind
    tx = clamp(b.x + dir * 230, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    ty = clamp(CY + (p.slot % 2 ? -110 : 110), PITCH.y + 50, PITCH.y + PITCH.h - 50);
  }
  moveToward(p, tx, ty, speed * 0.92, dt);
}

function steal(world, tackler, carrier) {
  const b = world.ball;
  b.owner = null; b.passTarget = null; b.shotBy = -1;
  b.x = carrier.x; b.y = carrier.y;
  b.vx = tackler.faceX * 270 + (world.rng() - 0.5) * 110;
  b.vy = tackler.faceY * 270 + (world.rng() - 0.5) * 110;
  // The dispossessed player cannot instantly re-collect the loose ball.
  b.noPickup = carrier; b.noPickupT = 0.6;
  b.z = 0; b.vz = 0; b.lastTouch = tackler.team;
  world.stats.tackles[tackler.team]++;
  world.events.push('tackle');
  if (tackler.team === 0) world.active = tackler;
}

function humanControl(world, input, dt) {
  const p = world.active;
  if (!p) return;
  const b = world.ball;
  if (input.switchPressed) {
    const cands = world.players.filter((q) => q.team === 0 && q.role !== 'GK' && q !== p)
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
    if (cands[0]) world.active = cands[0];
    return;
  }
  const mag = Math.hypot(input.mx, input.my);
  const sprinting = input.sprint && p.stamina > 0.02 && mag > 0.1;
  if (sprinting) p.stamina = Math.max(0, p.stamina - TUNING.staminaDrain * dt);
  let speed = sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed;
  if (b.owner === p) speed *= TUNING.dribbleSpeed + (sprinting ? 0.14 : 0);
  if (mag > 0.1) {
    p.vx = (input.mx / mag) * speed * Math.min(1, mag);
    p.vy = (input.my / mag) * speed * Math.min(1, mag);
    p.faceX = input.mx / mag; p.faceY = input.my / mag;
  } else { p.vx *= 0.75; p.vy *= 0.75; }
  // Mouse aim steers facing for passes/shots when the mouse is in use.
  if (input.aimActive && b.owner === p) {
    const d = dist(p.x, p.y, input.aimX, input.aimY);
    if (d > 30) { p.faceX = (input.aimX - p.x) / d; p.faceY = (input.aimY - p.y) / d; }
  }
  if (b.owner === p) {
    if (input.passPressed) doPass(world, p, false);
    else if (input.throughPressed) doPass(world, p, true);
    else if (input.shootHeld) world.charge = clamp(world.charge + dt / 0.85, 0, 1);
    else if (input.shootReleased && world.charge > 0.03) {
      const aimY = input.aimActive ? clamp(input.aimY, CY - GOAL_HALF + 6, CY + GOAL_HALF - 6) : undefined;
      doShoot(world, p, 0.25 + world.charge * 0.75, aimY);
      world.charge = 0;
    }
  } else {
    world.charge = 0;
    if (input.tacklePressed && p.tackleCd <= 0) {
      p.tackleCd = 0.85; p.lungeT = 0.3;
      p.vx += p.faceX * 260; p.vy += p.faceY * 260;
      p.stamina = Math.max(0, p.stamina - 0.05);
      const carrier = b.owner;
      if (carrier && carrier.team === 1 && dist(p.x, p.y, carrier.x, carrier.y) < TUNING.tackleRange + 8) {
        if (world.rng() < 0.72) steal(world, p, carrier);
        else world.events.push('tackle');
      }
    }
  }
}

function onGoal(world, scoringTeam) {
  world.score[scoringTeam]++;
  world.phase = 'goal';
  world.phaseT = TUNING.goalPause;
  world.crowd = 1;
  world.scorer = scoringTeam;
  world.events.push('goal', 'whistle');
  say(world, `GOAL! ${TEAMS[scoringTeam].name} score!`);
  for (const p of world.players) if (p.team === scoringTeam) p.celebrateT = TUNING.goalPause;
  // Confetti bursts from both stands.
  for (let i = 0; i < 130; i++) {
    world.confetti.push({
      x: world.rng() * 1280, y: world.rng() < 0.5 ? 30 + world.rng() * 60 : 630 + world.rng() * 60,
      vx: (world.rng() - 0.5) * 130, vy: (world.rng() - 0.2) * 160,
      rot: world.rng() * 6.28, vr: (world.rng() - 0.5) * 9,
      color: ['#ffb03a', '#e8490f', '#bfefff', '#0e7fa8', '#fff3c4'][i % 5],
      life: 2.4 + world.rng() * 1.4,
    });
  }
}

function restartBall(world, kind, toTeam) {
  // Throw-in / corner / goal kick, simplified: ball placed, nearest takes it.
  const b = world.ball;
  let x = clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  let y = clamp(b.y, PITCH.y + 16, PITCH.y + PITCH.h - 16);
  if (kind === 'corner') {
    x = toTeam === 0 ? PITCH.x + PITCH.w - 26 : PITCH.x + 26;
    y = b.y < CY ? PITCH.y + 26 : PITCH.y + PITCH.h - 26;
  }
  if (kind === 'goalkick') {
    const gk = world.players.find((p) => p.team === toTeam && p.role === 'GK');
    gk.x = toTeam === 0 ? PITCH.x + 70 : PITCH.x + PITCH.w - 70; gk.y = CY;
    b.owner = gk; b.x = gk.x; b.y = gk.y;
    say(world, 'Goal kick');
  } else {
    const taker = nearest(world, toTeam, x, y);
    taker.x = x; taker.y = y; taker.vx = 0; taker.vy = 0;
    b.owner = taker; b.x = x; b.y = y;
    if (toTeam === 0) world.active = taker;
    say(world, kind === 'corner' ? `Corner to ${TEAMS[toTeam].name}!` : `Throw-in, ${TEAMS[toTeam].name}`);
  }
  b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0; b.passTarget = null; b.shotBy = -1; b.lastTouch = toTeam;
}

function ballPhysics(world, dt) {
  const b = world.ball;
  if (b.owner) {
    const o = b.owner;
    const ahead = 20;
    b.x = o.x + o.faceX * ahead;
    b.y = o.y + o.faceY * ahead;
    b.vx = o.vx; b.vy = o.vy; b.z = 0; b.vz = 0;
    b.spin += Math.hypot(o.vx, o.vy) * dt * 0.05;
    return;
  }
  const prevX = b.x;
  b.x += b.vx * dt; b.y += b.vy * dt;
  const fr = Math.pow(TUNING.ballFriction, dt);
  b.vx *= fr; b.vy *= fr;
  if (b.z > 0 || b.vz > 0) {
    b.z += b.vz * dt; b.vz -= 620 * dt;
    if (b.z <= 0) { b.z = 0; b.vz = Math.abs(b.vz) > 90 ? -b.vz * 0.42 : 0; }
  }
  b.spin += Math.hypot(b.vx, b.vy) * dt * 0.06;

  const left = PITCH.x, right = PITCH.x + PITCH.w;
  const inMouth = Math.abs(b.y - CY) < GOAL_HALF;
  // Posts: clang off the uprights.
  for (const px of [left, right]) {
    for (const py of [CY - GOAL_HALF, CY + GOAL_HALF]) {
      if (dist(b.x, b.y, px, py) < BALL_R + 5 && b.z < BAR_Z) {
        b.vx = -b.vx * 0.62; b.vy += (b.y < py ? -70 : 70);
        b.x += b.vx * dt * 2;
        world.events.push('post'); world.crowd = Math.min(1, world.crowd + 0.3);
        say(world, 'Off the post!');
        return;
      }
    }
  }
  // Goals.
  if (inMouth && b.z < BAR_Z) {
    if (prevX >= left && b.x < left - 6) return onGoal(world, 1);
    if (prevX <= right && b.x > right + 6) return onGoal(world, 0);
  }
  // Out of play.
  if (b.y < PITCH.y - 6 || b.y > PITCH.y + PITCH.h + 6) {
    return restartBall(world, 'throw', 1 - b.lastTouch);
  }
  if (b.x < left - 10 || b.x > right + 10) {
    const defending = b.x < left ? 0 : 1; // team whose goal line it crossed
    if (b.lastTouch === defending) return restartBall(world, 'corner', 1 - defending);
    return restartBall(world, 'goalkick', defending);
  }
  // Pickups / interceptions / keeper saves.
  b.noPickupT = Math.max(0, (b.noPickupT || 0) - dt);
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of world.players) {
    if (p === b.noPickup && b.noPickupT > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const reach = p.role === 'GK' ? 25 : TUNING.pickupRange;
    if (d > reach || b.z > (p.role === 'GK' ? 52 : 30)) continue;
    if (p.role === 'GK' && b.shotBy === 1 - p.team && speed > 380) {
      // A truly struck shot can beat the keeper outright (rolled once).
      if (b.powerShot && !b.keeperRolled) {
        b.keeperRolled = true;
        b.beatsKeeper = world.rng() < 0.5;
      }
      if (b.beatsKeeper) continue;
      // Parry: strong shots are pushed wide, weak ones held.
      if (speed > 640 && world.rng() < 0.6) {
        b.vx = -b.vx * 0.35; b.vy = (b.y < CY ? -1 : 1) * (190 + world.rng() * 120);
        b.vz = 120; b.shotBy = -1; b.lastTouch = p.team;
        world.events.push('save'); say(world, 'Saved by the keeper!');
        world.crowd = Math.min(1, world.crowd + 0.3);
        return;
      }
      b.owner = p; b.shotBy = -1; p.decideT = 0.9;
      world.events.push('save'); say(world, 'Held by the keeper');
      return;
    }
    if (speed < 560 || b.passTarget === p) {
      b.owner = p; b.lastTouch = p.team; b.passTarget = null; b.shotBy = -1;
      if (p.team === 0 && p.role !== 'GK') world.active = p;
      if (p.role === 'GK') p.decideT = 0.9;
      return;
    }
    // Too hot to control: deflects off the player.
    b.vx = -b.vx * 0.3 + (world.rng() - 0.5) * 160;
    b.vy = -b.vy * 0.3 + (world.rng() - 0.5) * 160;
    b.lastTouch = p.team; b.shotBy = -1;
    return;
  }
}

export function update(world, input, dt) {
  world.time += dt;
  world.messageT = Math.max(0, world.messageT - dt);
  world.crowd = Math.max(0.22, world.crowd - dt * 0.16);
  for (const c of world.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 130 * dt; c.rot += c.vr * dt; c.life -= dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0);

  if (world.phase === 'title') {
    if (input.startPressed) startMatch(world);
    idlePlayers(world, dt);
    return;
  }
  if (world.phase === 'fulltime') {
    idlePlayers(world, dt);
    if (input.startPressed) startMatch(world);
    return;
  }
  if (world.phase === 'goal') {
    world.phaseT -= dt;
    // Ball nestles in the net; scorers celebrate, others trudge back.
    world.ball.vx *= 0.9; world.ball.vy *= 0.9;
    world.ball.x += world.ball.vx * dt; world.ball.y += world.ball.vy * dt;
    for (const p of world.players) {
      p.celebrateT = Math.max(0, p.celebrateT - dt);
      const h = homePos(p.team, p.slot);
      if (p.celebrateT <= 0) moveToward(p, h.x, h.y, 150, dt);
      else { p.vx *= 0.85; p.vy *= 0.85; }
      integrate(p, dt);
    }
    if (world.phaseT <= 0) kickoff(world, 1 - world.scorer);
    return;
  }

  // phase === 'play'
  world.clockMin += (dt / MATCH_SECONDS) * 90;
  if (world.clockMin >= 90) {
    world.clockMin = 90;
    world.phase = 'fulltime';
    world.events.push('whistle', 'whistle', 'whistle');
    const [a, c] = world.score;
    say(world, a === c ? 'Full time — honours even' : `Full time — ${TEAMS[a > c ? 0 : 1].name} win!`);
    return;
  }
  humanControl(world, input, dt);
  for (const p of world.players) {
    if (p === world.active) continue;
    aiDecide(world, p, dt);
  }
  for (const p of world.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.lungeT = Math.max(0, p.lungeT - dt);
    p.diveT = Math.max(0, p.diveT - dt);
    const sprinting = Math.hypot(p.vx, p.vy) > TUNING.aiSpeed * 1.25;
    if (!sprinting) p.stamina = Math.min(1, p.stamina + TUNING.staminaRegen * dt);
    integrate(p, dt);
  }
  ballPhysics(world, dt);
}

function integrate(p, dt) {
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 26, PITCH.x + PITCH.w + 26);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 10, PITCH.y + PITCH.h + 10);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 12) p.runPhase += dt * sp * 0.055;
}

function idlePlayers(world, dt) {
  for (const p of world.players) { p.vx *= 0.9; p.vy *= 0.9; integrate(p, dt); }
}

export function clockText(world) {
  const totalSec = Math.floor((world.clockMin / 90) * 90 * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
