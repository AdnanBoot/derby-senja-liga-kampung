// AI behaviors for goalkeepers, home teammates, and away opponents.

import { PHYSICS, PITCH } from './config.js';
import { kickPass, kickShot, triggerTackle } from './physics.js';

function steerToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  p.vx = nx * speed;
  p.vy = ny * speed;
  p.facing = Math.atan2(ny, nx);
  if (speed > PHYSICS.playerBaseSpeed * 1.05) {
    p.stamina = Math.max(0, p.stamina - PHYSICS.staminaDrainRate * 0.55 * dt);
  } else {
    p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegenRate * dt);
  }
}

function updateGoalkeeper(state, gk, dt) {
  const isHome = gk.team === 'home';
  const goalX = isHome ? PITCH.x + 26 : PITCH.right - 26;
  const ball = state.ball;

  if (ball.ownerId === gk.id) {
    // Distribute ball to a teammate
    const target = state.players.find((p) => p.team === gk.team && p.role !== 'GK');
    const angle = target
      ? Math.atan2(target.y - gk.y, target.x - gk.x)
      : isHome
        ? 0
        : Math.PI;
    gk.facing = angle;
    kickPass(state, gk, angle);
    return;
  }

  const halfMouth = PITCH.goalWidth * 0.44;
  const targetY = Math.max(PITCH.cy - halfMouth, Math.min(PITCH.cy + halfMouth, ball.y));
  const advance = Math.abs(ball.x - goalX) < 160 ? (isHome ? 22 : -22) : 0;
  steerToward(gk, goalX + advance, targetY, PHYSICS.gkSpeed, dt);
  gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
}

export function autoSwitchHomePlayer(state) {
  const ball = state.ball;
  if (ball.ownerId && ball.ownerId.startsWith('h_')) {
    if (ball.ownerId !== 'h_1') state.controlledId = ball.ownerId;
    return;
  }
  let best = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best && best.id !== state.controlledId) {
    const current = state.players.find((p) => p.id === state.controlledId);
    const curDist = current ? Math.hypot(current.x - ball.x, current.y - ball.y) : Infinity;
    if (bestDist + 32 < curDist) {
      state.controlledId = best.id;
    }
  }
}

export function updateAI(state, dt) {
  const ball = state.ball;
  const owner = ball.ownerId ? state.players.find((p) => p.id === ball.ownerId) : null;
  const homeHasBall = owner ? owner.team === 'home' : ball.lastTouchTeam === 'home';
  const awayHasBall = owner ? owner.team === 'away' : ball.lastTouchTeam === 'away';

  // Find closest away outfielder to press the ball
  let closestAwayId = null;
  let closestAwayDist = Infinity;
  for (const p of state.players) {
    if (p.team !== 'away' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < closestAwayDist) {
      closestAwayDist = d;
      closestAwayId = p.id;
    }
  }

  for (const p of state.players) {
    p.callingForBall = false;
    if (p.tackleTimer > 0 || p.stunTimer > 0) continue;

    if (p.role === 'GK') {
      updateGoalkeeper(state, p, dt);
      continue;
    }

    // Controlled player is handled by player input (or demo autopilot)
    if (p.id === state.controlledId && !state.demoMode) {
      continue;
    }

    const isHome = p.team === 'home';

    // If this AI player currently owns the ball
    if (ball.ownerId === p.id) {
      const targetGoalX = isHome ? PITCH.right : PITCH.x;
      const targetGoalY = PITCH.cy + Math.sin(state.elapsed * 2.1 + p.num) * 28;
      const distToGoal = Math.hypot(targetGoalX - p.x, targetGoalY - p.y);
      const goalAngle = Math.atan2(targetGoalY - p.y, targetGoalX - p.x);

      // Check if an opponent is close in front
      const nearestOpp = state.players
        .filter((o) => o.team !== p.team)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      const oppDist = nearestOpp ? Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y) : 999;

      if (distToGoal < 265 && state.rng() < (isHome ? 0.12 : 0.08)) {
        p.facing = goalAngle;
        kickShot(state, p, goalAngle, 0.65 + state.rng() * 0.25);
        continue;
      }

      if (oppDist < 72 && state.rng() < 0.09) {
        // Look for an open teammate ahead
        const mate = state.players.find(
          (m) => m.team === p.team && m.id !== p.id && m.role !== 'GK' &&
            (isHome ? m.x > p.x - 30 : m.x < p.x + 30)
        );
        if (mate) {
          const passAngle = Math.atan2(mate.y - p.y, mate.x - p.x);
          p.facing = passAngle;
          kickPass(state, p, passAngle);
          continue;
        }
      }

      const runSpeed = p.stamina > 25 ? PHYSICS.playerBaseSpeed * 1.12 : PHYSICS.playerBaseSpeed * 0.92;
      steerToward(p, targetGoalX, targetGoalY, runSpeed, dt);
      continue;
    }

    // Off-ball movement
    if (isHome) {
      const attackShift = homeHasBall ? 170 : -45;
      const tx = Math.max(PITCH.x + 70, Math.min(PITCH.right - 90, p.homeX + attackShift));
      const ty = p.homeY + (ball.y - PITCH.cy) * 0.28;
      if (homeHasBall && p.role !== 'DEF' && Math.hypot(p.x - ball.x, p.y - ball.y) > 130) {
        p.callingForBall = true;
      }
      steerToward(p, tx, ty, PHYSICS.playerBaseSpeed * 0.92, dt);
    } else {
      // Away AI off-ball
      if (p.id === closestAwayId && !awayHasBall) {
        const pressSpeed = p.stamina > 20 ? PHYSICS.playerBaseSpeed * 1.08 : PHYSICS.playerBaseSpeed * 0.88;
        steerToward(p, ball.x, ball.y, pressSpeed, dt);
        if (owner && owner.team === 'home' && Math.hypot(owner.x - p.x, owner.y - p.y) < 38 && state.rng() < 0.035) {
          triggerTackle(state, p, Math.atan2(owner.y - p.y, owner.x - p.x));
        }
      } else {
        const shift = awayHasBall ? -160 : 50;
        const tx = Math.max(PITCH.x + 90, Math.min(PITCH.right - 70, p.homeX + shift));
        const ty = p.homeY + (ball.y - PITCH.cy) * 0.32;
        steerToward(p, tx, ty, PHYSICS.playerBaseSpeed * 0.88, dt);
      }
    }
  }
}
