// Ember vs Tide — shared constants: pitch geometry, teams, match tuning.
// One job: every number the other modules agree on lives here.

export const W = 1280;
export const H = 720;

// Pitch rectangle inside the stands. Goals sit on the left/right lines.
export const PITCH = { x: 92, y: 118, w: 1096, h: 512 };
export const GOAL_HALF = 58;          // half the goal mouth, px
export const GOAL_DEPTH = 34;         // net depth drawn behind the line
export const MATCH_SECONDS = 180;     // real seconds for a full 90-minute match
export const BALL_R = 9;
export const PLAYER_R = 15;

export const TEAMS = [
  {
    id: 0, short: 'EMB', name: 'Ember Foxes', dir: 1, // attacks right
    shirt: '#e8490f', shirt2: '#ffb03a', shorts: '#7a1d05', socks: '#ffb03a',
    skin: ['#f2c79b', '#c98a5a', '#8a5a3b', '#f7d7b0', '#a06a42', '#e8b98a'],
    hair: ['#2b1a10', '#101010', '#5a3a1a', '#222', '#3a2410', '#111'],
  },
  {
    id: 1, short: 'TID', name: 'Tide Herons', dir: -1, // attacks left
    shirt: '#0e7fa8', shirt2: '#bfefff', shorts: '#06384d', socks: '#bfefff',
    skin: ['#e8b98a', '#8a5a3b', '#f2c79b', '#a06a42', '#c98a5a', '#f7d7b0'],
    hair: ['#101010', '#2b1a10', '#111', '#5a3a1a', '#222', '#3a2410'],
  },
];

// 6v6 formation, as fractions of pitch width/height for a team attacking right.
// role: GK goalkeeper, DF defender, MF midfielder, FW forward.
export const FORMATION = [
  { role: 'GK', fx: 0.045, fy: 0.50, pace: 0.92 },
  { role: 'DF', fx: 0.20, fy: 0.24, pace: 0.97 },
  { role: 'DF', fx: 0.20, fy: 0.76, pace: 0.97 },
  { role: 'MF', fx: 0.38, fy: 0.38, pace: 1.0 },
  { role: 'MF', fx: 0.38, fy: 0.64, pace: 1.02 },
  { role: 'FW', fx: 0.47, fy: 0.50, pace: 1.06 },
];

export const TUNING = {
  walkSpeed: 205,        // px/s, controlled player jog
  sprintSpeed: 318,      // px/s while Shift held and stamina remains
  aiSpeed: 196,
  dribbleSpeed: 0.82,    // carrier is slower with the ball
  ballFriction: 0.55,    // velocity retained per second (exponential)
  passSpeed: 470,
  throughSpeed: 540,
  shotSpeedMin: 560,
  shotSpeedMax: 980,
  tackleRange: 34,
  stealRange: 26,
  pickupRange: 24,
  staminaDrain: 0.30,    // per second sprinting
  staminaRegen: 0.16,    // per second not sprinting
  goalPause: 3.2,        // celebration seconds before kickoff
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;
