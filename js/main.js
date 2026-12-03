// liep.io Entry Point — Main 60fps Loop, Keyboard/Mouse Input & Module Wiring

import { STAT_DEFS, MAX_LEVEL } from './config.js';
import { GameEngine } from './engine.js';
import { ArenaRenderer } from './renderer.js';
import { GameUI } from './ui.js';
import { AdminPanel } from './admin.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('gameCanvas');
const minimapCanvas = document.getElementById('minimapCanvas');

const engine = new GameEngine();
const renderer = new ArenaRenderer(canvas, minimapCanvas);
const ui = new GameUI(engine, renderer);
const admin = new AdminPanel(engine, ui);
ui.attachAdmin(admin);

let hudDirty = true;

engine.onToast = (text, style) => ui.pushToast(text, style);
engine.onPlayerDeath = (summary) => ui.showDeath(summary);
engine.onHudDirty = () => {
  hudDirty = true;
  if (admin.isOpen) admin.syncFromEngine();
};

// ==================== INPUT HANDLING ====================
const heldKeys = new Set();

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function syncMovementInput() {
  const p = engine.player;
  if (!p || !p.alive) return;
  let mx = 0;
  let my = 0;
  if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) mx -= 1;
  if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) mx += 1;
  if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) my -= 1;
  if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) my += 1;
  if (mx !== 0 && my !== 0) {
    const inv = 1 / Math.SQRT2;
    mx *= inv;
    my *= inv;
  }
  p.input.mx = mx;
  p.input.my = my;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (ui.isTreeOpen()) {
      ui.toggleTreeModal(false);
      return;
    }
    if (admin.isOpen) {
      admin.close();
      return;
    }
    if (isTypingTarget(document.activeElement)) {
      document.activeElement.blur();
    }
    return;
  }

  // Never intercept game hotkeys while typing in nickname / search inputs!
  if (isTypingTarget(document.activeElement)) return;

  // L — Toggle Admin Panel (works anytime, on Title Screen or mid-combat!)
  if (e.code === 'KeyL' && !e.repeat) {
    e.preventDefault();
    admin.toggle();
    return;
  }

  // Y — Toggle Full Interactive Class Tree Modal
  if (e.code === 'KeyY' && !e.repeat) {
    e.preventDefault();
    ui.toggleTreeModal();
    return;
  }

  if (ui.isTreeOpen()) return;

  heldKeys.add(e.code);
  syncMovementInput();

  const p = engine.player;
  if (!p || !p.alive) return;

  // E — Toggle Auto-Fire
  if (e.code === 'KeyE' && !e.repeat) {
    engine.autoFire = !engine.autoFire;
    ui.syncQuickChips();
    ui.pushToast(`Auto-Fire: ${engine.autoFire ? 'ON' : 'OFF'}`);
    return;
  }

  // C — Toggle Auto-Spin
  if (e.code === 'KeyC' && !e.repeat) {
    engine.autoSpin = !engine.autoSpin;
    ui.syncQuickChips();
    ui.pushToast(`Auto-Spin: ${engine.autoSpin ? 'ON' : 'OFF'}`);
    return;
  }

  // 1–8 — Upgrade Stat (Hold M + 1–8 for classic Diep auto-max stat queue!)
  if (e.code.startsWith('Digit') && !e.repeat) {
    const idx = Number(e.code.slice(5)) - 1;
    if (idx >= 0 && idx < STAT_DEFS.length) {
      const statKey = STAT_DEFS[idx].key;
      if (heldKeys.has('KeyM')) {
        engine.statMaxQueue = statKey;
        while (engine.spendStatPoint(p, statKey)) {
          if (engine.admin.overclock && p.skillPoints <= 0) break;
        }
        ui.pushToast(`Auto-Max queued: ${STAT_DEFS[idx].label}`);
      } else {
        engine.spendStatPoint(p, statKey);
      }
      hudDirty = true;
    }
    return;
  }

  // K — Classic Diep Sandbox instant +1 Level (up to Lv 75 Mythic!)
  if (e.code === 'KeyK') {
    if (engine.mode.id === 'sandbox' || admin.isOpen || admin.openedOnce) {
      engine.setPlayerLevel(Math.min(MAX_LEVEL, p.level + 1));
      hudDirty = true;
    }
    return;
  }

  // T — Admin / Sandbox Teleport to Cursor
  if (e.code === 'KeyT' && !e.repeat) {
    if (engine.mode.id === 'sandbox' || admin.isOpen || admin.openedOnce) {
      admin.teleportToCursor();
    }
  }
});

window.addEventListener('keyup', (e) => {
  heldKeys.delete(e.code);
  syncMovementInput();
});

window.addEventListener('blur', () => {
  heldKeys.clear();
  const p = engine.player;
  if (p) {
    p.input.mx = 0;
    p.input.my = 0;
    p.input.fire = false;
    p.input.repel = false;
  }
});

// Mouse tracking & firing
engine.mouseScreen.x = window.innerWidth * 0.65;
engine.mouseScreen.y = window.innerHeight * 0.5;

window.addEventListener('mousemove', (e) => {
  engine.mouseScreen.x = e.clientX;
  engine.mouseScreen.y = e.clientY;
});

canvas.addEventListener('mousedown', (e) => {
  sfx.ensure();
  const p = engine.player;
  if (!p || !p.alive) return;
  if (e.button === 0) {
    p.input.fire = true;
  } else if (e.button === 2) {
    p.input.repel = true;
  }
});

window.addEventListener('mouseup', (e) => {
  const p = engine.player;
  if (!p) return;
  if (e.button === 0) {
    p.input.fire = false;
  } else if (e.button === 2) {
    p.input.repel = false;
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

// ==================== MAIN 60FPS ANIMATION LOOP ====================
let lastTime = performance.now();
let lastHudTime = 0;
let fpsFrames = 0;
let fpsLastSample = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
  lastTime = nowMs;
  const nowSec = nowMs / 1000;

  // Keep player movement continuously synced with held keys
  syncMovementInput();

  // Simulation step & render
  engine.step(dt);
  renderer.render(engine, nowSec);

  // Smooth rotating miniature vector icons in upgrade cards
  ui.animateUpgradePreviews(nowSec);

  // Throttled HUD refresh (~10Hz) + instant refresh on stat/upgrade events
  if (hudDirty || nowMs - lastHudTime > 100) {
    ui.updateHud();
    hudDirty = false;
    lastHudTime = nowMs;
  }

  // FPS counter
  fpsFrames++;
  if (nowMs - fpsLastSample >= 500) {
    const fps = (fpsFrames * 1000) / (nowMs - fpsLastSample);
    ui.setFps(fps);
    fpsFrames = 0;
    fpsLastSample = nowMs;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Expose clean handle for debugging & automated verification
window.__LIEP__ = { engine, renderer, ui, admin };
