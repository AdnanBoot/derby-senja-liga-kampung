// Main entry point: loop, URL parameter modes (?shot, ?demo, ?seed), and input wiring.

import { autoSwitchHomePlayer, updateAI } from './ai.js';
import { playWhistle, unlockAudio } from './audio.js';
import { PHYSICS, PITCH } from './config.js';
import { stepDemoAutopilot } from './demo.js';
import { createInput } from './input.js';
import { kickPass, kickShot, stepPlayersAndBall, triggerTackle } from './physics.js';
import { renderGame } from './renderer.js';
import {
  applyStagedShot,
  createMatchState,
  resetPositionsForKickoff,
  saveBestResult,
  spawnGoalConfetti,
  startNewMatch,
} from './state.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed')) || 1;
const shotParam = params.get('shot');
const demoParam = params.get('demo') === '1';

const state = createMatchState(seedParam);
state.demoMode = demoParam;

const input = createInput(canvas);

if (shotParam) {
  applyStagedShot(state, shotParam);
} else if (demoParam) {
  startNewMatch(state);
}

input.state.onAction = (code) => {
  unlockAudio();
  if (code === 'Enter' && state.phase === 'title') {
    startNewMatch(state);
    playWhistle(false);
    return;
  }
  if (code === 'KeyR') {
    startNewMatch(state);
    playWhistle(false);
    return;
  }
  if ((code === 'KeyP' || code === 'Escape') && (state.phase === 'playing' || state.phase === 'paused')) {
    state.phase = state.phase === 'playing' ? 'paused' : 'playing';
  }
};

function handleControlledPlayer(dt) {
  const controlled = state.players.find((p) => p.id === state.controlledId);
  if (!controlled || controlled.tackleTimer > 0 || controlled.stunTimer > 0) {
    input.consumeTriggers();
    return;
  }

  const move = input.getMoveVector();
  const sprinting = move.sprint && controlled.stamina > 4;
  const speed = sprinting ? PHYSICS.playerSprintSpeed : PHYSICS.playerBaseSpeed;

  controlled.vx = move.dx * speed;
  controlled.vy = move.dy * speed;

  if (move.dx !== 0 || move.dy !== 0) {
    controlled.facing = Math.atan2(move.dy, move.dx);
    if (sprinting) {
      controlled.stamina = Math.max(0, controlled.stamina - PHYSICS.staminaDrainRate * dt);
    } else {
      controlled.stamina = Math.min(100, controlled.stamina + PHYSICS.staminaRegenRate * 0.65 * dt);
    }
  } else {
    controlled.stamina = Math.min(100, controlled.stamina + PHYSICS.staminaRegenRate * dt);
  }

  const triggers = input.consumeTriggers();
  if (triggers.switchPlayer) {
    const others = state.players
      .filter((p) => p.team === 'home' && p.role !== 'GK' && p.id !== state.controlledId)
      .sort((a, b) => Math.hypot(a.x - state.ball.x, a.y - state.ball.y) - Math.hypot(b.x - state.ball.x, b.y - state.ball.y));
    if (others[0]) state.controlledId = others[0].id;
  }

  const aimAngle = input.state.mouseActive
    ? Math.atan2(input.state.mouseY - controlled.y, input.state.mouseX - controlled.x)
    : controlled.facing;

  if (state.ball.ownerId === controlled.id) {
    if (triggers.pass) {
      controlled.facing = aimAngle;
      kickPass(state, controlled, aimAngle);
    } else if (triggers.shootPower !== null) {
      const goalAim = Math.atan2(PITCH.cy - controlled.y, PITCH.right - controlled.x);
      const finalAim = input.state.mouseActive && input.state.mouseX > controlled.x ? aimAngle : goalAim;
      controlled.facing = finalAim;
      kickShot(state, controlled, finalAim, triggers.shootPower);
    }
  } else if (triggers.tackle) {
    triggerTackle(state, controlled, move.dx !== 0 || move.dy !== 0 ? controlled.facing : aimAngle);
  }
}

function updateEffects(dt) {
  state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.45);
  state.netRipple.left = Math.max(0, state.netRipple.left - dt * 0.8);
  state.netRipple.right = Math.max(0, state.netRipple.right - dt * 0.8);
  state.shake = Math.max(0, state.shake - dt * 28);
  state.goalFlash = Math.max(0, state.goalFlash - dt * 1.4);

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.confetti.length - 1; i >= 0; i--) {
    const c = state.confetti[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vrot * dt;
    c.life -= dt;
    if (c.life <= 0) state.confetti.splice(i, 1);
  }
}

function step(dt) {
  state.elapsed += dt;
  input.update(dt);
  updateEffects(dt);

  if (shotParam) {
    return;
  }

  if (state.phase === 'kickoff') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = 'playing';
      playWhistle(false);
    }
    return;
  }

  if (state.phase === 'goal') {
    state.phaseTimer -= dt;
    stepPlayersAndBall(state, dt * 0.35);
    if (state.phaseTimer <= 0) {
      const kickoffTeam = state.lastScorerTeam === 'home' ? 'away' : 'home';
      resetPositionsForKickoff(state, kickoffTeam);
    }
    return;
  }

  if (state.phase !== 'playing') {
    return;
  }

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft <= 0) {
    state.phase = 'fulltime';
    state.crowdExcitement = 0.9;
    playWhistle(true);
    saveBestResult(state);
    if (state.score.home > state.score.away) {
      spawnGoalConfetti(state, '#fbbf24');
    }
    return;
  }

  if (state.demoMode) {
    stepDemoAutopilot(state, dt);
  } else {
    handleControlledPlayer(dt);
  }

  updateAI(state, dt);
  stepPlayersAndBall(state, dt);
  if (!state.demoMode) {
    autoSwitchHomePlayer(state);
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  step(dt);
  renderGame(ctx, state, input.state);
  requestAnimationFrame(loop);
}

// Expose state hook for headless verification
window.__DERBY_STATE__ = state;

renderGame(ctx, state, input.state);
requestAnimationFrame(loop);
