// Keyboard and mouse input handling with shot-power charging.

import { CANVAS_H, CANVAS_W } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const justPressed = new Set();

  const input = {
    keys,
    mouseX: CANVAS_W * 0.65,
    mouseY: CANVAS_H * 0.5,
    mouseActive: false,
    passQueued: false,
    tackleQueued: false,
    switchQueued: false,
    chargingShot: false,
    shotCharge: 0,
    shootReleasedPower: null,
    onAction: null,
  };

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    input.mouseX = ((clientX - rect.left) / rect.width) * CANVAS_W;
    input.mouseY = ((clientY - rect.top) / rect.height) * CANVAS_H;
    input.mouseActive = true;
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      justPressed.add(code);
      if (code === 'KeyX') input.passQueued = true;
      if (code === 'KeyC') input.tackleQueued = true;
      if (code === 'KeyQ') input.switchQueued = true;
      if (code === 'Space') {
        input.chargingShot = true;
        input.shotCharge = 0.15;
      }
      if (input.onAction) input.onAction(code);
    }
    keys.add(code);
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    keys.delete(code);
    if (code === 'Space' && input.chargingShot) {
      input.chargingShot = false;
      input.shootReleasedPower = Math.max(0.25, Math.min(1, input.shotCharge));
      input.shotCharge = 0;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    toCanvasCoords(e.clientX, e.clientY);
  });

  canvas.addEventListener('mousedown', (e) => {
    toCanvasCoords(e.clientX, e.clientY);
    if (input.onAction) input.onAction('Mouse');
    if (e.button === 0) {
      input.passQueued = true;
    } else if (e.button === 2) {
      input.chargingShot = true;
      input.shotCharge = 0.2;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 2 && input.chargingShot) {
      input.chargingShot = false;
      input.shootReleasedPower = Math.max(0.25, Math.min(1, input.shotCharge));
      input.shotCharge = 0;
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    state: input,
    update(dt) {
      if (input.chargingShot) {
        input.shotCharge = Math.min(1, input.shotCharge + dt * 1.45);
      }
    },
    getMoveVector() {
      let dx = 0;
      let dy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
      const len = Math.hypot(dx, dy);
      if (len > 0) {
        dx /= len;
        dy /= len;
      }
      return {
        dx,
        dy,
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      };
    },
    consumeTriggers() {
      const res = {
        pass: input.passQueued,
        tackle: input.tackleQueued,
        switchPlayer: input.switchQueued,
        shootPower: input.shootReleasedPower,
      };
      input.passQueued = false;
      input.tackleQueued = false;
      input.switchQueued = false;
      input.shootReleasedPower = null;
      return res;
    },
  };
}
