// Canvas 2D renderer for Stadion Senja Merdeka, teams, 2.5D ball, HUD, and overlays.

import { CANVAS_H, CANVAS_W, PITCH, TEAMS } from './config.js';

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawStadiumBackdrop(ctx, state) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  skyGrad.addColorStop(0, '#1a0f26');
  skyGrad.addColorStop(0.5, '#2b1636');
  skyGrad.addColorStop(1, '#190e22');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Warm dusk horizon glow behind stadium
  const duskGlow = ctx.createRadialGradient(CANVAS_W / 2, PITCH.cy, 80, CANVAS_W / 2, PITCH.cy, 720);
  duskGlow.addColorStop(0, 'rgba(249, 115, 22, 0.14)');
  duskGlow.addColorStop(1, 'rgba(24, 14, 34, 0)');
  ctx.fillStyle = duskGlow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // North & South bleachers
  ctx.fillStyle = '#261c33';
  ctx.fillRect(PITCH.x - 10, 62, PITCH.w + 20, 46);
  ctx.fillRect(PITCH.x - 10, PITCH.bottom + 8, PITCH.w + 20, 48);

  // Kampung banners along the stands
  const banners = [
    { x: 160, y: 100, w: 150, text: 'GARUDA SENJA', bg: '#991b1b', fg: '#fde047' },
    { x: 545, y: 100, w: 190, text: 'STADION SENJA MERDEKA', bg: '#312e81', fg: '#f8fafc' },
    { x: 960, y: 100, w: 150, text: 'ELANG PANTAI', bg: '#1e3a8a', fg: '#e0f2fe' },
  ];
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const b of banners) {
    ctx.fillStyle = b.bg;
    ctx.fillRect(b.x, b.y, b.w, 13);
    ctx.fillStyle = b.fg;
    ctx.fillText(b.text, b.x + b.w / 2, b.y + 7);
  }

  // Animated spectators
  const excite = state.crowdExcitement;
  for (const spec of state.crowd) {
    const bounce = Math.abs(Math.sin(state.elapsed * (3 + excite * 9) + spec.phase)) * (1.2 + excite * 6.5);
    const sx = spec.x;
    const sy = spec.y - bounce;

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(sx, spec.y + 4, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(sx, sy - 5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (spec.hasFlag) {
      const wave = Math.sin(state.elapsed * (4 + excite * 10) + spec.phase) * 3;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + 6 + wave, sy - 13);
      ctx.stroke();
      ctx.fillStyle = spec.team === 'home' ? '#ef4444' : '#3b82f6';
      ctx.fillRect(sx + 6 + wave, sy - 13, 7, 5);
    }
  }
}

function drawPitch(ctx) {
  // Outer grass apron
  ctx.fillStyle = '#1f5c27';
  ctx.fillRect(PITCH.x - 14, PITCH.y - 8, PITCH.w + 28, PITCH.h + 16);

  // Mowing stripes
  const stripeCount = 12;
  const stripeW = PITCH.w / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2b7a35' : '#32873d';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 0.5, PITCH.h);
  }

  // Floodlight corner pools
  const corners = [
    [PITCH.x, PITCH.y],
    [PITCH.right, PITCH.y],
    [PITCH.x, PITCH.bottom],
    [PITCH.right, PITCH.bottom],
  ];
  for (const [cx, cy] of corners) {
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }

  // Pitch markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 2.5;

  // Outer lines
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  // Halfway line & centre circle
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.y);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty areas
  const penY = PITCH.cy - PITCH.penaltyH / 2;
  const sixY = PITCH.cy - PITCH.sixYardH / 2;
  ctx.strokeRect(PITCH.x, penY, PITCH.penaltyW, PITCH.penaltyH);
  ctx.strokeRect(PITCH.x, sixY, PITCH.sixYardW, PITCH.sixYardH);

  ctx.strokeRect(PITCH.right - PITCH.penaltyW, penY, PITCH.penaltyW, PITCH.penaltyH);
  ctx.strokeRect(PITCH.right - PITCH.sixYardW, sixY, PITCH.sixYardW, PITCH.sixYardH);

  // Penalty spots & arcs
  const leftSpotX = PITCH.x + 106;
  const rightSpotX = PITCH.right - 106;
  ctx.beginPath();
  ctx.arc(leftSpotX, PITCH.cy, 3.5, 0, Math.PI * 2);
  ctx.arc(rightSpotX, PITCH.cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(leftSpotX, PITCH.cy, 66, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rightSpotX, PITCH.cy, 66, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  // Corner arcs
  const r = PITCH.cornerRadius;
  ctx.beginPath(); ctx.arc(PITCH.x, PITCH.y, r, 0, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.right, PITCH.y, r, Math.PI / 2, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.right, PITCH.bottom, r, Math.PI, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.x, PITCH.bottom, r, Math.PI * 1.5, Math.PI * 2); ctx.stroke();
}

function drawGoal(ctx, side, ripple, elapsed) {
  const goalTop = PITCH.cy - PITCH.goalWidth / 2;
  const goalBottom = PITCH.cy + PITCH.goalWidth / 2;
  const depth = PITCH.goalDepth;
  const isLeft = side === 'left';
  const gx = isLeft ? PITCH.x - depth : PITCH.right;
  const bulge = Math.sin(elapsed * 22) * ripple * 7;

  // Goal interior shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(gx, goalTop, depth, PITCH.goalWidth);

  // Net mesh
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = gx; x <= gx + depth; x += 8) {
    ctx.moveTo(x, goalTop);
    ctx.lineTo(x + (isLeft ? -bulge * 0.4 : bulge * 0.4), goalBottom);
  }
  for (let y = goalTop; y <= goalBottom; y += 10) {
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + depth, y + bulge * 0.25);
  }
  ctx.stroke();

  // Goal frame & posts
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (isLeft) {
    ctx.moveTo(PITCH.x, goalTop);
    ctx.lineTo(gx, goalTop);
    ctx.lineTo(gx, goalBottom);
    ctx.lineTo(PITCH.x, goalBottom);
  } else {
    ctx.moveTo(PITCH.right, goalTop);
    ctx.lineTo(gx + depth, goalTop);
    ctx.lineTo(gx + depth, goalBottom);
    ctx.lineTo(PITCH.right, goalBottom);
  }
  ctx.stroke();

  // Post caps
  ctx.fillStyle = '#f8fafc';
  for (const py of [goalTop, goalBottom]) {
    ctx.beginPath();
    ctx.arc(isLeft ? PITCH.x : PITCH.right, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, isControlled, inputState, elapsed) {
  const palette = TEAMS[p.team];
  const radius = 14;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 10, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled player ring + stamina arc
  if (isControlled) {
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 2, 19, 0, Math.PI * 2);
    ctx.stroke();

    // Stamina arc
    const ratio = Math.max(0, Math.min(1, p.stamina / 100));
    ctx.strokeStyle = ratio > 0.3 ? '#4ade80' : '#f97316';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 2, 22.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();
  }

  // Calling for ball indicator
  if (p.callingForBall && !isControlled) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 8);
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.35 + pulse * 0.45})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 2, 18 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.diveTimer > 0) {
    ctx.rotate(p.diveDir * 0.55);
  } else if (p.tackleTimer > 0) {
    ctx.rotate(p.facing);
    ctx.scale(1.22, 0.85);
    ctx.rotate(-p.facing);
  }

  // Animated feet
  const stride = Math.sin(p.stridePhase) * 4;
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(Math.cos(p.facing + 0.6) * (7 + stride), Math.sin(p.facing + 0.6) * (7 + stride) + 5, 3.3, 0, Math.PI * 2);
  ctx.arc(Math.cos(p.facing - 0.6) * (7 - stride), Math.sin(p.facing - 0.6) * (7 - stride) + 5, 3.3, 0, Math.PI * 2);
  ctx.fill();

  // Jersey body
  ctx.fillStyle = p.role === 'GK' ? (p.team === 'home' ? '#f59e0b' : '#06b6d4') : palette.primary;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Jersey sash / trim
  ctx.strokeStyle = palette.secondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 1.5, -Math.PI * 0.75, -Math.PI * 0.25);
  ctx.stroke();

  // Outline
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Shirt number
  ctx.fillStyle = p.role === 'GK' ? '#0f172a' : palette.numberColor;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 1);

  ctx.restore();

  // Shot charge bar above controlled player
  if (isControlled && inputState && inputState.chargingShot) {
    const bw = 36;
    const bh = 6;
    const bx = p.x - bw / 2;
    const by = p.y - 28;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    const fill = inputState.shotCharge;
    ctx.fillStyle = fill > 0.75 ? '#ef4444' : fill > 0.45 ? '#facc15' : '#22c55e';
    ctx.fillRect(bx, by, bw * fill, bh);
  }
}

function drawBall(ctx, ball) {
  // Trail
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const alpha = ((i + 1) / ball.trail.length) * 0.35;
    const r = 4 + (i / ball.trail.length) * 4;
    ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.65, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow
  const shadowScale = Math.max(0.45, 1 - ball.z / 160);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 6, 9 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ball visual (rises with z)
  const drawY = ball.y - ball.z * 0.68;
  const r = 8.5 * (1 + Math.min(0.38, ball.z / 180));

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Pentagon markings
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x - r * 0.28, drawY - r * 0.2, r * 0.26, 0, Math.PI * 2);
  ctx.arc(ball.x + r * 0.32, drawY + r * 0.24, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const barW = 620;
  const barH = 44;
  const bx = (CANVAS_W - barW) / 2;
  const by = 10;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  drawRoundedRect(ctx, bx, by, barW, barH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Home badge & name
  ctx.fillStyle = TEAMS.home.primary;
  drawRoundedRect(ctx, bx + 8, by + 7, 10, barH - 14, 4);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(TEAMS.home.name, bx + 26, by + barH / 2);

  // Home score
  ctx.fillStyle = '#fde047';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(state.score.home), bx + 225, by + barH / 2 + 1);

  // Center clock box
  ctx.fillStyle = '#1e293b';
  drawRoundedRect(ctx, bx + 252, by + 5, 116, barH - 10, 7);
  ctx.fill();

  ctx.fillStyle = state.timeLeft <= 15 && state.phase === 'playing' ? '#f87171' : '#ffffff';
  ctx.font = '800 18px ui-monospace, monospace';
  ctx.fillText(formatClock(state.timeLeft), bx + 310, by + 19);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillText('SENJA MERDEKA', bx + 310, by + 35);

  // Away score
  ctx.fillStyle = '#93c5fd';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(String(state.score.away), bx + 395, by + barH / 2 + 1);

  // Away name & badge
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.away.name, bx + barW - 26, by + barH / 2);

  ctx.fillStyle = TEAMS.away.primary;
  drawRoundedRect(ctx, bx + barW - 18, by + 7, 10, barH - 14, 4);
  ctx.fill();
}

function drawBottomBar(ctx) {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  drawRoundedRect(ctx, 210, CANVAS_H - 30, CANVAS_W - 420, 22, 6);
  ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD/Panah: Gerak  •  Shift: Sprint  •  X / Klik Kiri: Oper  •  Spasi / Klik Kanan: Tembak  •  C: Tekel  •  Q: Ganti Pemain  •  P: Jeda  •  R: Ulang',
    CANVAS_W / 2,
    CANVAS_H - 19
  );
}

function drawOverlays(ctx, state) {
  if (state.phase === 'kickoff') {
    const count = Math.ceil(state.phaseTimer * 1.8);
    const label = count > 1 ? String(Math.min(3, count)) : 'KICKOFF!';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
    drawRoundedRect(ctx, CANVAS_W / 2 - 120, CANVAS_H / 2 - 42, 240, 84, 16);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, CANVAS_W / 2, CANVAS_H / 2);
  }

  if (state.phase === 'goal') {
    const isHome = state.lastScorerTeam === 'home';
    const team = isHome ? TEAMS.home : TEAMS.away;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    drawRoundedRect(ctx, CANVAS_W / 2 - 220, CANVAS_H / 2 - 66, 440, 128, 18);
    ctx.fill();
    ctx.strokeStyle = team.secondary;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOOOL!', CANVAS_W / 2, CANVAS_H / 2 - 20);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`${team.name} (#${state.lastScorerNum ?? 9})`, CANVAS_W / 2, CANVAS_H / 2 + 28);
  }

  if (state.phase === 'title') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
    drawRoundedRect(ctx, CANVAS_W / 2 - 270, CANVAS_H / 2 - 135, 540, 270, 20);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('STADION SENJA MERDEKA • 5v5', CANVAS_W / 2, CANVAS_H / 2 - 102);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText('DERBY SENJA', CANVAS_W / 2, CANVAS_H / 2 - 64);

    ctx.fillStyle = '#f87171';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('LIGA KAMPUNG', CANVAS_W / 2, CANVAS_H / 2 - 32);

    // Kickoff CTA pill
    ctx.fillStyle = '#d92638';
    drawRoundedRect(ctx, CANVAS_W / 2 - 165, CANVAS_H / 2 - 2, 330, 44, 10);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER untuk Kickoff', CANVAS_W / 2, CANVAS_H / 2 + 20);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Gerak: WASD / Panah  •  Sprint: Shift  •  Oper: X / Klik Kiri', CANVAS_W / 2, CANVAS_H / 2 + 68);
    ctx.fillText('Tembak: Spasi / Klik Kanan (tahan)  •  Tekel: C  •  Jeda: P', CANVAS_W / 2, CANVAS_H / 2 + 88);

    if (state.bestResult) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(
        `Rekor Terbaik: ${state.bestResult.result} (${state.bestResult.home} – ${state.bestResult.away})`,
        CANVAS_W / 2,
        CANVAS_H / 2 + 114
      );
    }
  }

  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    drawRoundedRect(ctx, CANVAS_W / 2 - 190, CANVAS_H / 2 - 75, 380, 150, 16);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JEDA PERTANDINGAN', CANVAS_W / 2, CANVAS_H / 2 - 24);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Tekan P / ESC untuk lanjut', CANVAS_W / 2, CANVAS_H / 2 + 16);
    ctx.fillText('Tekan R untuk mulai ulang', CANVAS_W / 2, CANVAS_H / 2 + 42);
  }

  if (state.phase === 'fulltime') {
    const diff = state.score.home - state.score.away;
    const verdict = diff > 0 ? 'MENANG!' : diff === 0 ? 'SERI!' : 'KALAH';
    const verdictColor = diff > 0 ? '#4ade80' : diff === 0 ? '#fde047' : '#f87171';

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    drawRoundedRect(ctx, CANVAS_W / 2 - 250, CANVAS_H / 2 - 140, 500, 280, 20);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('PELUIT PANJANG — WAKTU HABIS', CANVAS_W / 2, CANVAS_H / 2 - 108);

    ctx.fillStyle = verdictColor;
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(verdict, CANVAS_W / 2, CANVAS_H / 2 - 68);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(
      `GARUDA SENJA  ${state.score.home}  –  ${state.score.away}  ELANG PANTAI`,
      CANVAS_W / 2,
      CANVAS_H / 2 - 26
    );

    const totalPoss = state.stats.homePossessionTime + state.stats.awayPossessionTime;
    const homePoss = totalPoss > 0 ? Math.round((state.stats.homePossessionTime / totalPoss) * 100) : 50;
    const awayPoss = 100 - homePoss;

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Tembakan: ${state.stats.homeShots}  vs  ${state.stats.awayShots}`, CANVAS_W / 2, CANVAS_H / 2 + 16);
    ctx.fillText(`Penguasaan Bola: ${homePoss}%  vs  ${awayPoss}%`, CANVAS_W / 2, CANVAS_H / 2 + 40);
    ctx.fillText(`Operan: ${state.stats.homePasses}  vs  ${state.stats.awayPasses}`, CANVAS_W / 2, CANVAS_H / 2 + 64);

    ctx.fillStyle = '#d92638';
    drawRoundedRect(ctx, CANVAS_W / 2 - 135, CANVAS_H / 2 + 88, 270, 38, 9);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Main Lagi (Tekan R)', CANVAS_W / 2, CANVAS_H / 2 + 107);
  }
}

export function renderGame(ctx, state, inputState) {
  ctx.save();
  if (state.shake > 0.2) {
    const sx = (Math.random() - 0.5) * state.shake;
    const sy = (Math.random() - 0.5) * state.shake;
    ctx.translate(sx, sy);
  }

  drawStadiumBackdrop(ctx, state);
  drawPitch(ctx);
  drawGoal(ctx, 'left', state.netRipple.left, state.elapsed);
  drawGoal(ctx, 'right', state.netRipple.right, state.elapsed);

  // Dust particles
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sort players by y for clean depth overlap
  const sortedPlayers = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sortedPlayers) {
    drawPlayer(ctx, p, p.id === state.controlledId, inputState, state.elapsed);
  }

  drawBall(ctx, state.ball);

  // Confetti
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }

  // Goal flash overlay
  if (state.goalFlash > 0) {
    ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(0.28, state.goalFlash * 0.4)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  ctx.restore();

  drawScoreboard(ctx, state);
  drawBottomBar(ctx);
  drawOverlays(ctx, state);
}
