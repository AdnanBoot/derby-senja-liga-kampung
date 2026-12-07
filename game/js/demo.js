// Demo autopilot (?demo=1) for headless verification of full match loop.

import { PHYSICS, PITCH } from './config.js';
import { kickPass, kickShot, triggerTackle } from './physics.js';
import { startNewMatch } from './state.js';

export function stepDemoAutopilot(state, dt) {
  if (state.phase === 'title') {
    startNewMatch(state);
    return;
  }
  if (state.phase !== 'playing') return;

  const controlled = state.players.find((p) => p.id === state.controlledId);
  if (!controlled || controlled.tackleTimer > 0 || controlled.stunTimer > 0) return;

  const ball = state.ball;
  if (ball.ownerId === controlled.id) {
    const goalX = PITCH.right;
    const goalY = PITCH.cy + Math.sin(state.elapsed * 3) * 28;
    const dx = goalX - controlled.x;
    const dy = goalY - controlled.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    controlled.facing = angle;

    if (dist < 250) {
      kickShot(state, controlled, angle, 0.82);
      return;
    }

    const oppClose = state.players.some(
      (o) => o.team === 'away' && Math.hypot(o.x - controlled.x, o.y - controlled.y) < 62
    );
    if (oppClose && state.rng() < 0.14) {
      kickPass(state, controlled, angle);
      return;
    }

    const spd = PHYSICS.playerSprintSpeed * 0.92;
    controlled.vx = Math.cos(angle) * spd;
    controlled.vy = Math.sin(angle) * spd;
    controlled.stamina = Math.max(0, controlled.stamina - PHYSICS.staminaDrainRate * 0.4 * dt);
  } else {
    const dx = ball.x - controlled.x;
    const dy = ball.y - controlled.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const angle = Math.atan2(dy, dx);
      controlled.facing = angle;
      const spd = controlled.stamina > 25 ? PHYSICS.playerSprintSpeed : PHYSICS.playerBaseSpeed;
      controlled.vx = Math.cos(angle) * spd;
      controlled.vy = Math.sin(angle) * spd;
      if (dist < 42 && ball.ownerId && ball.ownerId.startsWith('a_')) {
        triggerTackle(state, controlled, angle);
      }
    }
  }
}
