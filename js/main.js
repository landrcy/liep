// liep.io Entry Point — True Delta-Time Fixed-Step Loop, Keyboard/Mouse Input & Module Wiring

import { STAT_DEFS, SPECIAL_STAT_DEFS, MAX_LEVEL, getVisibleStatDefs } from './config.js?v=41';
import { TANKS } from './tanks.js?v=41';
import { GameEngine } from './engine.js?v=41';
import { ArenaRenderer } from './renderer.js?v=41';
import { GameUI } from './ui.js?v=41';
import { AdminPanel } from './admin.js?v=41';
import { sfx } from './audio.js?v=41';
import { OnlineSession } from './net.js?v=41';
import { progression } from './progression.js?v=41';
import { CustomTankBuilder } from './custom_tank.js?v=41';

const canvas = document.getElementById('gameCanvas');
const minimapCanvas = document.getElementById('minimapCanvas');

const engine = new GameEngine();
const renderer = new ArenaRenderer(canvas, minimapCanvas);
const ui = new GameUI(engine, renderer);
const admin = new AdminPanel(engine, ui);
const customBuilder = new CustomTankBuilder(engine, ui);
const net = new OnlineSession(engine);
ui.attachAdmin(admin);
ui.attachCustomBuilder(customBuilder);
ui.attachNet(net);

renderer.cosmetics = progression.getCosmetics();
progression.onChange = () => {
  renderer.cosmetics = progression.getCosmetics();
  hudDirty = true;
};
progression.onAchievementUnlock = (ach) => {
  ui.pushToast(`★ ACHIEVEMENT UNLOCKED: ${ach.icon} ${ach.name} — ${ach.desc}`, 'is-apex');
};
progression.onStreakBanner = (banner) => {
  ui.showStreakBanner(banner);
};

let hudDirty = true;

engine.onToast = (text, style) => ui.pushToast(text, style);
engine.onPlayerDeath = (summary) => ui.showDeath(summary);
engine.onRoyaleVictory = (summary) => ui.showDeath(summary);
engine.onProgressionEvent = (type, payload) => progression.handleEvent(type, payload);
engine.onHudDirty = () => {
  hudDirty = true;
  if (admin.isOpen) admin.syncFromEngine();
};

// ==================== INPUT HANDLING ====================
const heldKeys = new Set();
let mouseLeftDown = false;
let mouseRightDown = false;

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
  if (mouseLeftDown) p.input.fire = true;
  if (mouseRightDown) p.input.repel = true;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (customBuilder.isOpen) {
      customBuilder.close();
      return;
    }
    if (progression.isOpen) {
      progression.close();
      return;
    }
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

  // Never intercept game hotkeys while typing in nickname / room / search inputs!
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

  if (ui.isTreeOpen() || customBuilder.isOpen || progression.isOpen) return;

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

  // V — Toggle Smol's transparent blue anchor circle visibility
  if (e.code === 'KeyV' && !e.repeat) {
    const def = TANKS[p.classId];
    if (def?.smol) {
      let nextVis;
      if (net.isGuest()) {
        p.smolAnchorVisible = p.smolAnchorVisible === false;
        nextVis = p.smolAnchorVisible;
        net.sendAction('toggleAnchor');
      } else {
        nextVis = engine.toggleSmolAnchor(p);
      }
      ui.syncQuickChips();
      ui.pushToast(`Smol Anchor Circle: ${nextVis ? 'VISIBLE' : 'HIDDEN'}`);
      return;
    }
  }

  // Gojo (JJK) Secret Admin Path Hotkeys: [F]/[Q] Hollow Purple · [R]/[Space] Domain Expansion: Unlimited Void
  if ((e.code === 'KeyF' || e.code === 'KeyQ') && !e.repeat) {
    if (TANKS[p.classId]?.gojo) {
      e.preventDefault();
      sfx.ensure();
      if (net.isGuest()) net.sendAction('gojoPurple');
      else engine.triggerGojoPurple(p);
      hudDirty = true;
      return;
    }
  }
  if ((e.code === 'KeyR' || e.code === 'Space') && !e.repeat) {
    if (TANKS[p.classId]?.gojo) {
      e.preventDefault();
      sfx.ensure();
      if (net.isGuest()) net.sendAction('gojoDomain');
      else engine.triggerGojoDomain(p);
      hudDirty = true;
      return;
    }
  }

  // 1–9 — Upgrade Regular Stat | 0 — Upgrade Path Special Stat (2pt / 4pt) | Hold M + key to auto-max!
  if (e.code.startsWith('Digit') && !e.repeat) {
    const digit = Number(e.code.slice(5));
    if (digit === 0) {
      if (p.specialKey) {
        const wantMax = heldKeys.has('KeyM');
        if (net.isGuest()) {
          net.sendAction('spendSpecial', { max: wantMax });
        } else if (wantMax) {
          engine.statMaxQueue = '__special__';
          while (engine.spendSpecialPoint(p)) {
            if (engine.admin.overclock && p.skillPoints <= 0) break;
          }
          const lbl = SPECIAL_STAT_DEFS[p.specialKey]?.label || 'Special';
          ui.pushToast(`Auto-Max queued: ${lbl}`);
        } else {
          engine.spendSpecialPoint(p);
        }
        hudDirty = true;
      }
      return;
    }
    const idx = digit - 1;
    const def = TANKS[p.classId] || TANKS.tank;
    const activeDefs = def.scavenger ? getVisibleStatDefs(def) : STAT_DEFS;
    if (idx >= 0 && idx < activeDefs.length) {
      const statDef = activeDefs[idx];
      const statKey = statDef.key;
      const wantMax = heldKeys.has('KeyM');
      if (net.isGuest()) {
        net.sendAction('spendStat', { statKey, max: wantMax });
      } else if (wantMax) {
        engine.statMaxQueue = statKey;
        while (engine.spendStatPoint(p, statKey)) {
          if (engine.admin.overclock && p.skillPoints <= 0) break;
        }
        ui.pushToast(`Auto-Max queued: ${statDef.label}`);
      } else {
        engine.spendStatPoint(p, statKey);
      }
      hudDirty = true;
    }
    return;
  }

  // K — Classic Diep Sandbox instant +1 Level (+5 with Shift+K, up to Lv 200 Final!)
  if (e.code === 'KeyK') {
    if (engine.mode.id === 'sandbox' || admin.isOpen || admin.openedOnce) {
      const delta = e.shiftKey ? 5 : 1;
      if (net.isGuest()) {
        net.sendAction('sandboxLevel', { delta });
      } else {
        engine.setPlayerLevel(Math.min(MAX_LEVEL, p.level + delta));
      }
      hudDirty = true;
    }
    return;
  }

  // T — Admin / Sandbox Teleport to Cursor
  if (e.code === 'KeyT' && !e.repeat) {
    if (!net.isGuest() && (engine.mode.id === 'sandbox' || admin.isOpen || admin.openedOnce)) {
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
  mouseLeftDown = false;
  mouseRightDown = false;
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
  if (e.button === 0) mouseLeftDown = true;
  else if (e.button === 2) mouseRightDown = true;
  const p = engine.player;
  if (!p || !p.alive) return;
  if (e.button === 0) {
    p.input.fire = true;
  } else if (e.button === 2) {
    p.input.repel = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseLeftDown = false;
  else if (e.button === 2) mouseRightDown = false;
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

// ==================== TRUE DELTA-TIME FIXED-STEP LOOP ====================
// Fixed 60Hz simulation step with delta-time accumulator ensures identical speed,
// recoil, reload, and physics on 30Hz, 60Hz, 120Hz, 144Hz, and 240Hz displays!
const FIXED_DT = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();
let lastHudTime = 0;
let lastPreviewTime = 0;
let lastBgRenderTime = 0;
let fpsFrames = 0;
let fpsLastSample = performance.now();

let lastLoopErrAt = 0;
function logLoopErr(stage, err) {
  const now = performance.now();
  if (now - lastLoopErrAt > 1500) {
    lastLoopErrAt = now;
    console.error(`[liep.io] ${stage} error:`, err);
  }
}

function frame(nowMs) {
  try {
    const rawDt = Math.min(0.1, Math.max(0, (nowMs - lastTime) / 1000));
    lastTime = nowMs;
    const nowSec = nowMs / 1000;
    const treeOpen = ui.isTreeOpen() || customBuilder.isOpen || progression.isOpen;

    // Keep player movement continuously synced with held keys
    syncMovementInput();

    // Accumulate elapsed real time and advance simulation in crisp fixed delta-time steps
    // When Class Tree is open offline, throttle background simulation slightly so panning/zooming stays 60fps locked!
    accumulator += rawDt;
    const maxSteps = (treeOpen && !net.isOnline()) ? 1 : 5;
    let substeps = 0;
    while (accumulator >= FIXED_DT && substeps < maxSteps) {
      try {
        if (net.isGuest()) {
          engine.stepRemoteClient(FIXED_DT);
        } else {
          engine.step(FIXED_DT);
        }
      } catch (err) {
        logLoopErr('engine.step', err);
      }
      try {
        net.tick(FIXED_DT);
      } catch (err) {
        logLoopErr('net.tick', err);
      }
      accumulator -= FIXED_DT;
      substeps++;
    }
    if (substeps === maxSteps && accumulator > FIXED_DT) {
      accumulator = 0;
    }

    // Pause 60fps full-arena redraw behind fullscreen Class Tree modal (redraw at ~4fps only!) — eliminates upgrade screen lag!
    if (!treeOpen) {
      try {
        renderer.render(engine, nowSec);
      } catch (err) {
        logLoopErr('renderer.render', err);
      }
      try {
        ui.updateBloatHud();
      } catch (err) {
        logLoopErr('ui.updateBloatHud', err);
      }

      // Smooth rotating miniature vector icons in top-left upgrade cards (~16fps saves 2D canvas CPU!)
      if (nowMs - lastPreviewTime >= 62) {
        try {
          ui.animateUpgradePreviews(nowSec);
        } catch (err) {
          logLoopErr('ui.animateUpgradePreviews', err);
        }
        lastPreviewTime = nowMs;
      }
    } else if (nowMs - lastBgRenderTime >= 250) {
      try {
        renderer.render(engine, nowSec);
      } catch (err) {
        logLoopErr('renderer.render(bg)', err);
      }
      lastBgRenderTime = nowMs;
    }

    // Throttled HUD refresh (~10Hz) + instant refresh on stat/upgrade events
    if (!treeOpen && (hudDirty || nowMs - lastHudTime > 100)) {
      try {
        ui.updateHud();
      } catch (err) {
        logLoopErr('ui.updateHud', err);
      }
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
  } finally {
    requestAnimationFrame(frame);
  }
}

requestAnimationFrame(frame);

// Expose clean handle for debugging & automated verification
window.__LIEP__ = { engine, renderer, ui, admin, customBuilder, progression, net };
