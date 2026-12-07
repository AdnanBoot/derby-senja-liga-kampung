// Ball 2.5D physics, player movement, passing, shooting, tackling, and goal detection.

import { GOAL_CELEBRATION_TIME, PHYSICS, PITCH } from './config.js';
import { playGoalHorn, playKick, playPostClang, playWhistle } from './audio.js';
import { spawnGoalConfetti } from './state.js';

export function clampPlayerToPitch(p) {
  const margin = 10;
  p.x = Math.max(PITCH.x - margin, Math.min(PITCH.right + margin, p.x));
  p.y = Math.max(PITCH.y - margin, Math.min(PITCH.bottom + margin, p.y));
}

export function spawnDust(state, x, y, count = 4) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (state.rng() - 0.5) * 8,
      y: y + (state.rng() - 0.5) * 6,
      vx: (state.rng() - 0.5) * 45,
      vy: (state.rng() - 0.5) * 35 - 10,
      size: 2.5 + state.rng() * 3,
      color: 'rgba(226, 232, 240, 0.55)',
      life: 0.35 + state.rng() * 0.2,
      maxLife: 0.55,
    });
  }
}

export function findPassTarget(state, passer, aimAngle) {
  let best = null;
  let bestScore = -Infinity;
  const ax = Math.cos(aimAngle);
  const ay = Math.sin(aimAngle);

  for (const p of state.players) {
    if (p.team !== passer.team || p.id === passer.id) continue;
    const dx = p.x - passer.x;
    const dy = p.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 24 || dist > 680) continue;
    const dot = (dx / dist) * ax + (dy / dist) * ay;
    if (dot < 0.35) continue;
    const score = dot * 2.2 - dist / 520;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function kickPass(state, passer, aimAngle) {
  const target = findPassTarget(state, passer, aimAngle);
  let angle = aimAngle;
  let speed = PHYSICS.passSpeed;

  if (target) {
    const leadX = target.x + target.vx * 0.16;
    const leadY = target.y + target.vy * 0.16;
    const dx = leadX - state.ball.x;
    const dy = leadY - state.ball.y;
    const dist = Math.hypot(dx, dy);
    angle = Math.atan2(dy, dx);
    speed = Math.max(360, Math.min(620, dist * 1.65 + 170));
  }

  state.ball.ownerId = null;
  state.ball.pickupCooldown = 0.18;
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  state.ball.vz = 75 + (speed / 620) * 65;
  state.ball.lastTouchTeam = passer.team;
  state.ball.lastTouchId = passer.id;

  if (passer.team === 'home') {
    state.stats.homePasses++;
    if (target && target.role !== 'GK') {
      state.controlledId = target.id;
    }
  } else {
    state.stats.awayPasses++;
  }

  playKick(0.45);
  spawnDust(state, state.ball.x, state.ball.y, 5);
}

export function kickShot(state, shooter, aimAngle, power = 0.7) {
  const p = Math.max(0.2, Math.min(1, power));
  const speed = PHYSICS.shotMinSpeed + (PHYSICS.shotMaxSpeed - PHYSICS.shotMinSpeed) * p;
  const spread = (state.rng() - 0.5) * 0.06;
  const angle = aimAngle + spread;

  state.ball.ownerId = null;
  state.ball.pickupCooldown = 0.22;
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  state.ball.vz = 155 + p * 185; // Shot rises into the air!
  state.ball.lastTouchTeam = shooter.team;
  state.ball.lastTouchId = shooter.id;

  if (shooter.team === 'home') state.stats.homeShots++;
  else state.stats.awayShots++;

  playKick(0.95);
  spawnDust(state, state.ball.x, state.ball.y, 8);
}

export function triggerTackle(state, player, dirAngle) {
  if (player.tackleCd > 0 || player.tackleTimer > 0 || player.stunTimer > 0) return;
  player.tackleTimer = PHYSICS.tackleDuration;
  player.tackleCd = PHYSICS.tackleCooldown;
  player.facing = dirAngle;
  player.vx = Math.cos(dirAngle) * PHYSICS.tackleSpeed;
  player.vy = Math.sin(dirAngle) * PHYSICS.tackleSpeed;
  if (player.team === 'home') state.stats.homeTackles++;
  else state.stats.awayTackles++;
  spawnDust(state, player.x, player.y, 6);
}

export function stepPlayersAndBall(state, dt) {
  const ball = state.ball;
  if (ball.pickupCooldown > 0) ball.pickupCooldown = Math.max(0, ball.pickupCooldown - dt);

  // Move players
  for (const p of state.players) {
    if (p.tackleCd > 0) p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);

    if (p.tackleTimer > 0) {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampPlayerToPitch(p);

    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 20) {
      p.stridePhase += dt * (speed / 28);
    }
  }

  // Player-to-player soft separation & tackle steals
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = PHYSICS.playerRadius * 2;
      if (dist > 0 && dist < minDist) {
        const push = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;

        if (a.team !== b.team) {
          if (a.tackleTimer > 0 && ball.ownerId === b.id) {
            ball.ownerId = a.id;
            b.stunTimer = 0.35;
            playKick(0.4);
          } else if (b.tackleTimer > 0 && ball.ownerId === a.id) {
            ball.ownerId = b.id;
            a.stunTimer = 0.35;
            playKick(0.4);
          }
        }
      }
    }
  }

  // Possession & ball physics
  const owner = ball.ownerId ? state.players.find((p) => p.id === ball.ownerId) : null;
  if (owner) {
    if (owner.team === 'home') state.stats.homePossessionTime += dt;
    else state.stats.awayPossessionTime += dt;

    const dribbleDist = PHYSICS.playerRadius + PHYSICS.ballRadius + 3;
    const targetX = owner.x + Math.cos(owner.facing) * dribbleDist;
    const targetY = owner.y + Math.sin(owner.facing) * dribbleDist;
    ball.x += (targetX - ball.x) * Math.min(1, dt * 22);
    ball.y += (targetY - ball.y) * Math.min(1, dt * 22);
    ball.z = Math.max(0, ball.z - dt * 40);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.vz = 0;
  } else {
    // Free ball motion (2.5D)
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= PHYSICS.gravity * dt;

    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -90) {
        ball.vz = -ball.vz * 0.52;
      } else {
        ball.vz = 0;
      }
      const friction = Math.pow(PHYSICS.ballGroundFriction, dt * 60);
      ball.vx *= friction;
      ball.vy *= friction;
    } else {
      const drag = Math.pow(PHYSICS.ballAirDrag, dt * 60);
      ball.vx *= drag;
      ball.vy *= drag;
    }

    // Check pickup or goalkeeper save
    if (ball.pickupCooldown <= 0 && ball.z < 34) {
      for (const p of state.players) {
        if (p.stunTimer > 0) continue;
        const reach = p.role === 'GK' ? PHYSICS.playerRadius + 15 : PHYSICS.playerRadius + PHYSICS.ballRadius + 4;
        const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (dist <= reach) {
          const ballSpeed = Math.hypot(ball.vx, ball.vy);
          if (p.role === 'GK' && ballSpeed > 420 && p.team !== ball.lastTouchTeam) {
            // Keeper parry/save!
            const outAngle = p.team === 'home' ? (state.rng() - 0.5) * 1.1 : Math.PI + (state.rng() - 0.5) * 1.1;
            ball.vx = Math.cos(outAngle) * 320;
            ball.vy = Math.sin(outAngle) * 320;
            ball.vz = 90;
            ball.pickupCooldown = 0.22;
            p.diveTimer = 0.35;
            p.diveDir = ball.y < p.y ? -1 : 1;
            playKick(0.6);
            spawnDust(state, ball.x, ball.y, 6);
            break;
          }
          ball.ownerId = p.id;
          ball.lastTouchTeam = p.team;
          ball.lastTouchId = p.id;
          if (p.team === 'home' && p.role !== 'GK') {
            state.controlledId = p.id;
          }
          break;
        }
      }
    }
  }

  // Ball trail for high-speed shots/passes
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (!owner && ballSpeed > 320) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 9) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }

  // Goal & boundary checks
  const goalTop = PITCH.cy - PITCH.goalWidth / 2;
  const goalBottom = PITCH.cy + PITCH.goalWidth / 2;
  const inGoalMouth = ball.y > goalTop + PHYSICS.ballRadius && ball.y < goalBottom - PHYSICS.ballRadius;

  // Goalposts collision
  const posts = [
    { x: PITCH.x, y: goalTop },
    { x: PITCH.x, y: goalBottom },
    { x: PITCH.right, y: goalTop },
    { x: PITCH.right, y: goalBottom },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const hitDist = PHYSICS.ballRadius + 5;
    if (dist > 0 && dist < hitDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = post.x + nx * hitDist;
      ball.y = post.y + ny * hitDist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * 0.78;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.78;
        ball.ownerId = null;
        state.shake = Math.max(state.shake, 7);
        playPostClang();
      }
    }
  }

  // Top & bottom touchlines
  if (ball.y - PHYSICS.ballRadius < PITCH.y) {
    ball.y = PITCH.y + PHYSICS.ballRadius;
    ball.vy = Math.abs(ball.vy) * 0.74;
    if (ball.ownerId) ball.ownerId = null;
  } else if (ball.y + PHYSICS.ballRadius > PITCH.bottom) {
    ball.y = PITCH.bottom - PHYSICS.ballRadius;
    ball.vy = -Math.abs(ball.vy) * 0.74;
    if (ball.ownerId) ball.ownerId = null;
  }

  // Left goal / left goal line
  if (ball.x - PHYSICS.ballRadius < PITCH.x) {
    if (inGoalMouth && ball.z < 52) {
      if (ball.x < PITCH.x - 10) {
        scoreGoal(state, 'away');
        return;
      }
    } else {
      ball.x = PITCH.x + PHYSICS.ballRadius;
      ball.vx = Math.abs(ball.vx) * 0.72;
      if (ball.ownerId) ball.ownerId = null;
    }
  }

  // Right goal / right goal line
  if (ball.x + PHYSICS.ballRadius > PITCH.right) {
    if (inGoalMouth && ball.z < 52) {
      if (ball.x > PITCH.right + 10) {
        scoreGoal(state, 'home');
        return;
      }
    } else {
      ball.x = PITCH.right - PHYSICS.ballRadius;
      ball.vx = -Math.abs(ball.vx) * 0.72;
      if (ball.ownerId) ball.ownerId = null;
    }
  }
}

function scoreGoal(state, scoringTeam) {
  state.score[scoringTeam]++;
  state.lastScorerTeam = scoringTeam;
  state.lastScorerNum = state.ball.lastTouchTeam === scoringTeam && state.ball.lastTouchId
    ? Number(state.ball.lastTouchId.split('_')[1]) || 9
    : 9;
  state.phase = 'goal';
  state.phaseTimer = GOAL_CELEBRATION_TIME;
  state.ball.ownerId = null;
  state.ball.vx *= 0.25;
  state.ball.vy *= 0.25;
  state.crowdExcitement = 1.0;
  state.shake = 14;
  state.goalFlash = 0.65;
  if (scoringTeam === 'home') {
    state.netRipple.right = 1.0;
    spawnGoalConfetti(state, '#d92638');
  } else {
    state.netRipple.left = 1.0;
    spawnGoalConfetti(state, '#1d4ed8');
  }
  playGoalHorn();
  playWhistle(false);
}
