// Game configuration, pitch geometry, team palettes, and formations.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const PITCH = {
  x: 110,
  y: 116,
  w: 1060,
  h: 536,
  get cx() { return this.x + this.w / 2; },
  get cy() { return this.y + this.h / 2; },
  get right() { return this.x + this.w; },
  get bottom() { return this.y + this.h; },
  goalWidth: 132,
  goalDepth: 40,
  penaltyW: 152,
  penaltyH: 292,
  sixYardW: 54,
  sixYardH: 176,
  centerRadius: 72,
  cornerRadius: 18,
};

export const MATCH_DURATION = 120; // 2 minutes (MM:SS)
export const KICKOFF_COUNTDOWN = 1.65;
export const GOAL_CELEBRATION_TIME = 2.1;

export const PHYSICS = {
  playerRadius: 14,
  ballRadius: 8.5,
  playerBaseSpeed: 218,
  playerSprintSpeed: 306,
  gkSpeed: 205,
  staminaDrainRate: 36,
  staminaRegenRate: 24,
  ballGroundFriction: 0.984,
  ballAirDrag: 0.994,
  gravity: 680,
  passSpeed: 540,
  shotMinSpeed: 560,
  shotMaxSpeed: 880,
  tackleSpeed: 420,
  tackleDuration: 0.24,
  tackleCooldown: 0.85,
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'GARUDA SENJA',
    short: 'GRD',
    primary: '#d92638',
    secondary: '#fbbf24',
    shorts: '#2a0b12',
    numberColor: '#fef3c7',
    ring: '#fde047',
  },
  away: {
    id: 'away',
    name: 'ELANG PANTAI',
    short: 'ELG',
    primary: '#1d4ed8',
    secondary: '#f8fafc',
    shorts: '#0f172a',
    numberColor: '#ffffff',
    ring: '#93c5fd',
  },
};

// Normalized positions (0..1 across pitch) when kicking off on left (home) or right (away)
export const HOME_FORMATION = [
  { num: 1, role: 'GK', nx: 0.035, ny: 0.50 },
  { num: 4, role: 'DEF', nx: 0.21, ny: 0.50 },
  { num: 7, role: 'MID', nx: 0.36, ny: 0.24 },
  { num: 10, role: 'MID', nx: 0.36, ny: 0.76 },
  { num: 9, role: 'FWD', nx: 0.46, ny: 0.50 },
];

export const AWAY_FORMATION = [
  { num: 1, role: 'GK', nx: 0.965, ny: 0.50 },
  { num: 5, role: 'DEF', nx: 0.79, ny: 0.50 },
  { num: 8, role: 'MID', nx: 0.64, ny: 0.24 },
  { num: 11, role: 'MID', nx: 0.64, ny: 0.76 },
  { num: 7, role: 'FWD', nx: 0.54, ny: 0.50 },
];

export const STORAGE_KEY = 'derby_senja_best_result_v1';
