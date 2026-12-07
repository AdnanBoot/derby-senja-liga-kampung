// Match state creation, PRNG, resets, and staged screenshot states.

import {
  AWAY_FORMATION,
  CANVAS_H,
  CANVAS_W,
  HOME_FORMATION,
  KICKOFF_COUNTDOWN,
  MATCH_DURATION,
  PITCH,
  STORAGE_KEY,
} from './config.js';

export function createRng(seed = 1) {
  let a = (Number(seed) || 1) >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPlayers(rng) {
  const players = [];
  for (const slot of HOME_FORMATION) {
    players.push({
      id: `h_${slot.num}`,
      team: 'home',
      num: slot.num,
      role: slot.role,
      homeX: PITCH.x + slot.nx * PITCH.w,
      homeY: PITCH.y + slot.ny * PITCH.h,
      x: PITCH.x + slot.nx * PITCH.w,
      y: PITCH.y + slot.ny * PITCH.h,
      vx: 0,
      vy: 0,
      facing: 0,
      stamina: 100,
      tackleTimer: 0,
      tackleCd: 0,
      stunTimer: 0,
      diveTimer: 0,
      diveDir: 0,
      stridePhase: rng() * Math.PI * 2,
      callingForBall: false,
    });
  }
  for (const slot of AWAY_FORMATION) {
    players.push({
      id: `a_${slot.num}`,
      team: 'away',
      num: slot.num,
      role: slot.role,
      homeX: PITCH.x + slot.nx * PITCH.w,
      homeY: PITCH.y + slot.ny * PITCH.h,
      x: PITCH.x + slot.nx * PITCH.w,
      y: PITCH.y + slot.ny * PITCH.h,
      vx: 0,
      vy: 0,
      facing: Math.PI,
      stamina: 100,
      tackleTimer: 0,
      tackleCd: 0,
      stunTimer: 0,
      diveTimer: 0,
      diveDir: 0,
      stridePhase: rng() * Math.PI * 2,
      callingForBall: false,
    });
  }
  return players;
}

function buildCrowd(rng) {
  const spectators = [];
  const homeColors = ['#d92638', '#fbbf24', '#ef4444', '#f59e0b'];
  const awayColors = ['#1d4ed8', '#f8fafc', '#3b82f6', '#60a5fa'];
  const neutralColors = ['#eab308', '#10b981', '#f97316', '#ec4899', '#e2e8f0'];

  // Top stand (north)
  for (let row = 0; row < 2; row++) {
    const y = 78 + row * 18;
    for (let x = 132; x <= PITCH.right - 12; x += 22) {
      const side = x < PITCH.cx ? 'home' : 'away';
      const palette = rng() < 0.72 ? (side === 'home' ? homeColors : awayColors) : neutralColors;
      spectators.push({
        x: x + (rng() - 0.5) * 6,
        y: y + (rng() - 0.5) * 3,
        color: palette[Math.floor(rng() * palette.length)],
        hasFlag: rng() < 0.14,
        phase: rng() * Math.PI * 2,
        team: side,
      });
    }
  }
  // Bottom stand (south)
  for (let row = 0; row < 2; row++) {
    const y = PITCH.bottom + 20 + row * 18;
    for (let x = 132; x <= PITCH.right - 12; x += 22) {
      const side = x < PITCH.cx ? 'home' : 'away';
      const palette = rng() < 0.72 ? (side === 'home' ? homeColors : awayColors) : neutralColors;
      spectators.push({
        x: x + (rng() - 0.5) * 6,
        y: y + (rng() - 0.5) * 3,
        color: palette[Math.floor(rng() * palette.length)],
        hasFlag: rng() < 0.14,
        phase: rng() * Math.PI * 2,
        team: side,
      });
    }
  }
  return spectators;
}

export function loadBestResult() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveBestResult(state) {
  try {
    const diff = state.score.home - state.score.away;
    const prev = loadBestResult();
    if (!prev || diff > prev.diff || (diff === prev.diff && state.score.home > prev.home)) {
      const record = {
        home: state.score.home,
        away: state.score.away,
        diff,
        result: diff > 0 ? 'MENANG' : diff === 0 ? 'SERI' : 'KALAH',
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
      state.bestResult = record;
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function createMatchState(seed = 1) {
  const rng = createRng(seed);
  return {
    seed,
    rng,
    phase: 'title', // 'title' | 'kickoff' | 'playing' | 'goal' | 'paused' | 'fulltime'
    timeLeft: MATCH_DURATION,
    elapsed: 0,
    phaseTimer: 0,
    score: { home: 0, away: 0 },
    lastScorerTeam: null,
    lastScorerNum: null,
    stats: {
      homeShots: 0,
      awayShots: 0,
      homePasses: 0,
      awayPasses: 0,
      homeTackles: 0,
      awayTackles: 0,
      homePossessionTime: 0,
      awayPossessionTime: 0,
    },
    ball: {
      x: PITCH.cx,
      y: PITCH.cy,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      ownerId: null,
      lastTouchTeam: null,
      lastTouchId: null,
      pickupCooldown: 0,
      trail: [],
    },
    players: buildPlayers(rng),
    controlledId: 'h_9',
    crowd: buildCrowd(rng),
    crowdExcitement: 0,
    netRipple: { left: 0, right: 0 },
    shake: 0,
    goalFlash: 0,
    particles: [],
    confetti: [],
    bestResult: loadBestResult(),
    mouse: { x: PITCH.cx + 160, y: PITCH.cy, active: false },
    demoMode: false,
    shotMode: null,
  };
}

export function resetPositionsForKickoff(state, kickoffTeam = 'home') {
  for (const p of state.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    // Slight forward nudge for kickoff striker
    if (p.role === 'FWD' && p.team === kickoffTeam) {
      p.x = PITCH.cx + (kickoffTeam === 'home' ? -18 : 18);
      p.y = PITCH.cy;
    }
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.tackleTimer = 0;
    p.tackleCd = 0;
    p.stunTimer = 0;
    p.diveTimer = 0;
    p.stamina = Math.min(100, p.stamina + 35);
  }
  state.ball.x = PITCH.cx;
  state.ball.y = PITCH.cy;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.ownerId = null;
  state.ball.pickupCooldown = 0;
  state.ball.trail = [];
  state.controlledId = 'h_9';
  state.phase = 'kickoff';
  state.phaseTimer = KICKOFF_COUNTDOWN;
}

export function startNewMatch(state) {
  state.score.home = 0;
  state.score.away = 0;
  state.timeLeft = MATCH_DURATION;
  state.lastScorerTeam = null;
  state.lastScorerNum = null;
  state.stats = {
    homeShots: 0,
    awayShots: 0,
    homePasses: 0,
    awayPasses: 0,
    homeTackles: 0,
    awayTackles: 0,
    homePossessionTime: 0,
    awayPossessionTime: 0,
  };
  state.confetti = [];
  state.particles = [];
  state.crowdExcitement = 0;
  state.shake = 0;
  state.goalFlash = 0;
  for (const p of state.players) {
    p.stamina = 100;
  }
  resetPositionsForKickoff(state, 'home');
}

export function spawnGoalConfetti(state, teamColor) {
  const colors = [teamColor, '#fbbf24', '#ffffff', '#38bdf8', '#f43f5e'];
  for (let i = 0; i < 65; i++) {
    state.confetti.push({
      x: CANVAS_W * (0.2 + state.rng() * 0.6),
      y: -10 - state.rng() * 80,
      vx: (state.rng() - 0.5) * 210,
      vy: 90 + state.rng() * 190,
      size: 5 + state.rng() * 6,
      rot: state.rng() * Math.PI * 2,
      vrot: (state.rng() - 0.5) * 10,
      color: colors[Math.floor(state.rng() * colors.length)],
      life: 2.8 + state.rng() * 1.4,
    });
  }
}

export function applyStagedShot(state, shotName) {
  state.shotMode = shotName;
  if (shotName === 'start') {
    state.phase = 'title';
    state.timeLeft = MATCH_DURATION;
    state.score = { home: 0, away: 0 };
    return;
  }

  if (shotName === 'play') {
    state.phase = 'playing';
    state.timeLeft = 78;
    state.score = { home: 1, away: 1 };
    // Dynamic midfield/attacking move
    const positions = {
      h_1: [PITCH.x + 36, PITCH.cy + 8],
      h_4: [PITCH.x + 340, PITCH.cy + 40],
      h_7: [PITCH.x + 620, PITCH.cy - 135],
      h_10: [PITCH.x + 690, PITCH.cy + 115],
      h_9: [PITCH.x + 740, PITCH.cy - 18],
      a_1: [PITCH.right - 36, PITCH.cy - 10],
      a_5: [PITCH.x + 870, PITCH.cy + 25],
      a_8: [PITCH.x + 650, PITCH.cy - 95],
      a_11: [PITCH.x + 560, PITCH.cy + 140],
      a_7: [PITCH.x + 480, PITCH.cy + 10],
    };
    for (const p of state.players) {
      const pos = positions[p.id];
      if (pos) {
        p.x = pos[0];
        p.y = pos[1];
        p.facing = p.team === 'home' ? -0.15 : Math.PI - 0.2;
      }
    }
    state.controlledId = 'h_9';
    state.ball.x = PITCH.x + 762;
    state.ball.y = PITCH.cy - 14;
    state.ball.z = 8;
    state.ball.vx = 280;
    state.ball.vy = -45;
    state.ball.ownerId = 'h_9';
    state.ball.trail = [
      { x: PITCH.x + 710, y: PITCH.cy + 12, z: 2 },
      { x: PITCH.x + 735, y: PITCH.cy - 2, z: 5 },
      { x: PITCH.x + 752, y: PITCH.cy - 10, z: 7 },
    ];
    state.mouse = { x: PITCH.right - 20, y: PITCH.cy - 28, active: true };
    return;
  }

  if (shotName === 'goal') {
    state.phase = 'goal';
    state.phaseTimer = 1.4;
    state.timeLeft = 42;
    state.score = { home: 2, away: 1 };
    state.lastScorerTeam = 'home';
    state.lastScorerNum = 9;
    state.crowdExcitement = 1.0;
    state.netRipple.right = 1.0;
    state.goalFlash = 0.55;
    const positions = {
      h_1: [PITCH.x + 42, PITCH.cy],
      h_4: [PITCH.x + 450, PITCH.cy + 20],
      h_7: [PITCH.x + 860, PITCH.cy - 105],
      h_10: [PITCH.x + 880, PITCH.cy + 95],
      h_9: [PITCH.x + 935, PITCH.cy - 36],
      a_1: [PITCH.right - 24, PITCH.cy + 38],
      a_5: [PITCH.x + 960, PITCH.cy + 42],
      a_8: [PITCH.x + 810, PITCH.cy - 70],
      a_11: [PITCH.x + 770, PITCH.cy + 110],
      a_7: [PITCH.x + 640, PITCH.cy],
    };
    for (const p of state.players) {
      const pos = positions[p.id];
      if (pos) {
        p.x = pos[0];
        p.y = pos[1];
        p.facing = p.team === 'home' ? 0 : Math.PI;
      }
    }
    const gk = state.players.find((p) => p.id === 'a_1');
    if (gk) {
      gk.diveTimer = 0.2;
      gk.diveDir = 1;
    }
    state.controlledId = 'h_9';
    state.ball.x = PITCH.right + 18;
    state.ball.y = PITCH.cy - 22;
    state.ball.z = 16;
    state.ball.trail = [
      { x: PITCH.right - 90, y: PITCH.cy - 14, z: 22 },
      { x: PITCH.right - 45, y: PITCH.cy - 18, z: 24 },
      { x: PITCH.right - 10, y: PITCH.cy - 20, z: 20 },
    ];
    spawnGoalConfetti(state, '#d92638');
    return;
  }

  if (shotName === 'end') {
    state.phase = 'fulltime';
    state.timeLeft = 0;
    state.score = { home: 3, away: 1 };
    state.stats = {
      homeShots: 9,
      awayShots: 4,
      homePasses: 24,
      awayPasses: 15,
      homeTackles: 7,
      awayTackles: 5,
      homePossessionTime: 69,
      awayPossessionTime: 51,
    };
    state.crowdExcitement = 0.85;
    spawnGoalConfetti(state, '#fbbf24');
  }
}
