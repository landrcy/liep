// Authentic Diep.io HUD Controller, Title & Death Overlays, and Interactive Class Tree Modal (Y)

import {
  GAME_MODES, STAT_DEFS, UPGRADE_CARD_COLORS, TEAM_COLORS, LEVEL_XP, MAX_LEVEL,
} from './config.js';
import { TANKS, ALL_TANK_LIST, getAvailableUpgrades } from './tanks.js';
import { renderTankPreview } from './renderer.js';
import { sfx } from './audio.js';

export function formatScore(n) {
  const v = Math.round(n || 0);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}m`;
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}k`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(2)}k`;
  return String(v);
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

const SMASHER_HIDDEN_STATS = new Set(['bulletSpd', 'bulletPen', 'bulletDmg', 'reload']);

export class GameUI {
  constructor(engine, renderer) {
    this.engine = engine;
    this.renderer = renderer;
    this.adminPanel = null;
    this.selectedMode = engine.mode.id;

    // Cache DOM refs
    this.el = {
      titleOverlay: document.getElementById('titleOverlay'),
      modeStrip: document.getElementById('modeStrip'),
      modeDesc: document.getElementById('modeDesc'),
      nickInput: document.getElementById('nickInput'),
      playBtn: document.getElementById('playBtn'),
      titleThemeBtn: document.getElementById('titleThemeBtn'),
      titleSoundBtn: document.getElementById('titleSoundBtn'),
      titleTreeBtn: document.getElementById('titleTreeBtn'),

      deathOverlay: document.getElementById('deathOverlay'),
      deathKillerLine: document.getElementById('deathKillerLine'),
      deathClassTitle: document.getElementById('deathClassTitle'),
      deathScore: document.getElementById('deathScore'),
      deathLevel: document.getElementById('deathLevel'),
      deathKills: document.getElementById('deathKills'),
      deathTime: document.getElementById('deathTime'),
      deathRespawnNote: document.getElementById('deathRespawnNote'),
      respawnBtn: document.getElementById('respawnBtn'),
      menuBtn: document.getElementById('menuBtn'),

      gameHud: document.getElementById('gameHud'),
      upgradeBox: document.getElementById('upgradeBox'),
      upgradeTitle: document.getElementById('upgradeTitle'),
      ignoreUpgradeBtn: document.getElementById('ignoreUpgradeBtn'),
      upgradeGrid: document.getElementById('upgradeGrid'),
      toastFeed: document.getElementById('toastFeed'),

      hudAutoFireBtn: document.getElementById('hudAutoFireBtn'),
      hudAutoSpinBtn: document.getElementById('hudAutoSpinBtn'),
      hudTreeBtn: document.getElementById('hudTreeBtn'),
      hudThemeBtn: document.getElementById('hudThemeBtn'),
      hudAdminBtn: document.getElementById('hudAdminBtn'),
      lbRows: document.getElementById('lbRows'),

      statPanel: document.getElementById('statPanel'),
      statPointsBadge: document.getElementById('statPointsBadge'),
      statBars: document.getElementById('statBars'),

      hudPlayerName: document.getElementById('hudPlayerName'),
      scoreFill: document.getElementById('scoreFill'),
      scoreText: document.getElementById('scoreText'),
      levelFill: document.getElementById('levelFill'),
      levelText: document.getElementById('levelText'),
      hudModePill: document.getElementById('hudModePill'),
      hudFps: document.getElementById('hudFps'),

      treeModal: document.getElementById('treeModal'),
      treeSearch: document.getElementById('treeSearch'),
      treeCloseBtn: document.getElementById('treeCloseBtn'),
      treeBody: document.getElementById('treeBody'),
    };

    // Cached upgrade card items for smooth continuous rotation
    this.upgradeSig = '';
    this.upgradePreviews = [];
    this.statRows = [];
    this.lastStatSig = '';
    this.treeRendered = false;

    this.restorePrefs();
    this.buildStatBars();
    this.bindEvents();
    this.syncThemeUI();
    this.syncSoundUI();
  }

  attachAdmin(adminPanel) {
    this.adminPanel = adminPanel;
  }

  restorePrefs() {
    try {
      const savedNick = localStorage.getItem('liep_nick');
      if (savedNick) this.el.nickInput.value = savedNick;
      const savedTheme = localStorage.getItem('liep_theme');
      if (savedTheme === 'dark' || savedTheme === 'classic') {
        this.renderer.themeName = savedTheme;
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  bindEvents() {
    // Mode selector buttons
    this.el.modeStrip.addEventListener('click', (e) => {
      const btn = e.target.closest('.mode-btn');
      if (!btn) return;
      const modeId = btn.dataset.mode;
      if (!GAME_MODES[modeId]) return;
      this.selectMode(modeId);
    });

    // Play / Respawn / Menu
    this.el.playBtn.addEventListener('click', () => this.startGame());
    this.el.nickInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.startGame();
      }
    });

    this.el.respawnBtn.addEventListener('click', () => {
      sfx.ensure();
      const startLv = Math.max(1, Math.floor(this.engine.lastDeathLevel / 2));
      this.el.deathOverlay.hidden = true;
      this.el.gameHud.hidden = false;
      this.engine.spawnPlayer(this.engine.playerNick, startLv);
      this.updateHud();
    });

    this.el.menuBtn.addEventListener('click', () => {
      this.el.deathOverlay.hidden = true;
      this.el.gameHud.hidden = true;
      this.el.titleOverlay.hidden = false;
      this.el.nickInput.focus();
    });

    // Theme & Sound toggles
    const toggleTheme = () => {
      this.renderer.themeName = this.renderer.themeName === 'classic' ? 'dark' : 'classic';
      try { localStorage.setItem('liep_theme', this.renderer.themeName); } catch {}
      this.syncThemeUI();
    };
    this.el.titleThemeBtn.addEventListener('click', toggleTheme);
    this.el.hudThemeBtn.addEventListener('click', toggleTheme);

    this.el.titleSoundBtn.addEventListener('click', () => {
      sfx.enabled = !sfx.enabled;
      if (sfx.enabled) sfx.ensure();
      this.syncSoundUI();
    });

    // Quick HUD buttons
    this.el.hudAutoFireBtn.addEventListener('click', () => {
      this.engine.autoFire = !this.engine.autoFire;
      this.syncQuickChips();
    });
    this.el.hudAutoSpinBtn.addEventListener('click', () => {
      this.engine.autoSpin = !this.engine.autoSpin;
      this.syncQuickChips();
    });
    this.el.hudAdminBtn.addEventListener('click', () => {
      if (this.adminPanel) this.adminPanel.toggle();
    });

    // Upgrade Ignore button (enables classic Level 30 Smasher path from Basic Tank!)
    this.el.ignoreUpgradeBtn.addEventListener('click', () => {
      const p = this.engine.player;
      if (!p || !p.alive) return;
      const curDef = TANKS[p.classId];
      const nextTier = typeof curDef?.tier === 'number' ? curDef.tier + 1 : 99;
      p.ignoredTier = nextTier;
      this.upgradeSig = '';
      this.updateUpgrades();
      if (p.classId === 'tank' && nextTier === 2) {
        this.pushToast('Tier 2 ignored — reach Lv 30 as Basic Tank to unlock Smasher!');
      }
    });

    // Class Tree Modal (Y)
    this.el.titleTreeBtn.addEventListener('click', () => this.toggleTreeModal(true));
    this.el.hudTreeBtn.addEventListener('click', () => this.toggleTreeModal());
    this.el.treeCloseBtn.addEventListener('click', () => this.toggleTreeModal(false));
    this.el.treeModal.addEventListener('click', (e) => {
      if (e.target === this.el.treeModal) this.toggleTreeModal(false);
    });
    this.el.treeSearch.addEventListener('input', () => {
      this.renderTreeModal(this.el.treeSearch.value);
    });
  }

  selectMode(modeId) {
    const mode = GAME_MODES[modeId];
    if (!mode) return;
    this.selectedMode = modeId;
    for (const btn of this.el.modeStrip.querySelectorAll('.mode-btn')) {
      btn.classList.toggle('is-active', btn.dataset.mode === modeId);
    }
    this.el.modeDesc.textContent = mode.desc;
    this.engine.initArena(modeId, false);
    this.el.hudModePill.textContent = mode.label.toUpperCase();
    if (this.adminPanel) this.adminPanel.syncFromEngine();
  }

  startGame(startLevel = 1) {
    sfx.ensure();
    const rawNick = this.el.nickInput.value.trim();
    const nick = rawNick || 'Player';
    try { localStorage.setItem('liep_nick', rawNick); } catch {}

    this.el.titleOverlay.hidden = true;
    this.el.deathOverlay.hidden = true;
    this.el.gameHud.hidden = false;
    this.el.nickInput.blur();

    if (this.engine.mode.id !== this.selectedMode) {
      this.engine.initArena(this.selectedMode, false);
    }
    this.engine.spawnPlayer(nick, startLevel);
    this.el.hudModePill.textContent = this.engine.mode.label.toUpperCase();
    this.upgradeSig = '';
    this.lastStatSig = '';
    this.updateHud();
    if (this.adminPanel) this.adminPanel.syncFromEngine();

    if (this.engine.mode.id === 'sandbox') {
      this.pushToast('Sandbox Mode — Press K to level up, L for Admin Panel!', 'is-apex');
    }
  }

  ensurePlayingForAdmin() {
    if (!this.engine.player || !this.engine.player.alive) {
      this.startGame(1);
    }
  }

  syncThemeUI() {
    const isDark = this.renderer.themeName === 'dark';
    document.body.classList.toggle('theme-dark', isDark);
    this.el.titleThemeBtn.textContent = isDark ? 'Theme: Dark' : 'Theme: Classic';
    this.el.hudThemeBtn.textContent = isDark ? 'Dark' : 'Classic';
  }

  syncSoundUI() {
    this.el.titleSoundBtn.textContent = sfx.enabled ? 'Sound: On' : 'Sound: Off';
  }

  syncQuickChips() {
    this.el.hudAutoFireBtn.classList.toggle('is-on', this.engine.autoFire);
    this.el.hudAutoSpinBtn.classList.toggle('is-on', this.engine.autoSpin);
    if (this.adminPanel) {
      this.el.hudAdminBtn.classList.toggle('is-on', this.adminPanel.isOpen);
    }
  }

  setFps(fps) {
    this.el.hudFps.textContent = `${Math.round(fps)} FPS`;
  }

  pushToast(text, style = '') {
    const el = document.createElement('div');
    el.className = `toast-msg${style ? ` ${style}` : ''}`;
    el.textContent = text;
    this.el.toastFeed.appendChild(el);
    while (this.el.toastFeed.children.length > 4) {
      this.el.toastFeed.firstChild.remove();
    }
    setTimeout(() => {
      el.style.transition = 'opacity 0.28s ease';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, 4200);
  }

  showDeath(summary) {
    this.el.gameHud.hidden = true;
    this.el.deathOverlay.hidden = false;
    this.el.deathKillerLine.textContent = `Destroyed by ${summary.killer}`;
    this.el.deathClassTitle.textContent = `Lv. ${summary.level} ${summary.className}`;
    this.el.deathScore.textContent = summary.score.toLocaleString();
    this.el.deathLevel.textContent = String(summary.level);
    this.el.deathKills.textContent = String(summary.kills);
    this.el.deathTime.textContent = formatDuration(summary.survivedSec);
    const nextLv = Math.max(1, Math.floor(summary.level / 2));
    this.el.deathRespawnNote.textContent = nextLv > 1
      ? `You will respawn at Level ${nextLv} (half your previous level).`
      : 'Click Continue to jump right back into the arena.';
  }

  // ==================== 8 DIEP.IO STAT BARS ====================
  buildStatBars() {
    this.el.statBars.innerHTML = '';
    this.statRows = STAT_DEFS.map((stat, idx) => {
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.style.setProperty('--sc', stat.color);

      const keyEl = document.createElement('span');
      keyEl.className = 'stat-key';
      keyEl.textContent = String(idx + 1);

      const segs = document.createElement('div');
      segs.className = 'stat-segs';

      const lbl = document.createElement('span');
      lbl.className = 'stat-label';
      lbl.textContent = stat.label;

      const plus = document.createElement('button');
      plus.type = 'button';
      plus.className = 'stat-plus';
      plus.textContent = '+';
      plus.setAttribute('aria-label', `Upgrade ${stat.label}`);
      plus.addEventListener('click', () => {
        const p = this.engine.player;
        if (p && p.alive) {
          this.engine.spendStatPoint(p, stat.key);
        }
      });

      row.append(keyEl, segs, lbl, plus);
      this.el.statBars.appendChild(row);
      return { stat, row, segs, plus, segCount: 0 };
    });
  }

  updateStats() {
    const p = this.engine.player;
    if (!p || !p.alive) return;
    const def = TANKS[p.classId] || TANKS.tank;
    const cap = this.engine.getStatCap(p);
    const isOc = this.engine.admin.overclock;
    const sig = `${cap}|${p.skillPoints}|${isOc ? 1 : 0}|${def.smasher ? 1 : 0}|${STAT_DEFS.map((s) => p.stats[s.key]).join(',')}`;
    if (sig === this.lastStatSig) return;
    this.lastStatSig = sig;

    if (isOc) {
      this.el.statPointsBadge.hidden = false;
      this.el.statPointsBadge.textContent = p.skillPoints > 0 ? `x${p.skillPoints} · OC` : '∞ OC';
    } else if (p.skillPoints > 0) {
      this.el.statPointsBadge.hidden = false;
      this.el.statPointsBadge.textContent = `x${p.skillPoints}`;
    } else {
      this.el.statPointsBadge.hidden = true;
    }

    const canSpendAny = p.skillPoints > 0 || isOc;
    for (const item of this.statRows) {
      const hiddenForSmasher = !!(def.smasher && SMASHER_HIDDEN_STATS.has(item.stat.key));
      item.row.hidden = hiddenForSmasher;
      if (hiddenForSmasher) continue;

      // Rebuild segment divs only when cap changes (7 -> 10 -> 15)
      if (item.segCount !== cap) {
        item.segs.innerHTML = '';
        for (let i = 0; i < cap; i++) {
          const seg = document.createElement('div');
          seg.className = 'stat-seg';
          item.segs.appendChild(seg);
        }
        item.segCount = cap;
      }

      const val = p.stats[item.stat.key] || 0;
      const children = item.segs.children;
      for (let i = 0; i < children.length; i++) {
        const filled = i < val;
        children[i].classList.toggle('is-filled', filled);
        children[i].classList.toggle('is-overclock', filled && i >= (def.smasher ? 13 : 10));
      }

      item.plus.disabled = !canSpendAny || val >= cap;
    }
  }

  // ==================== CLASS UPGRADE CARDS (TOP-LEFT) ====================
  updateUpgrades() {
    const p = this.engine.player;
    if (!p || !p.alive) {
      this.el.upgradeBox.hidden = true;
      return;
    }
    const avail = getAvailableUpgrades(p.classId, p.level, p.ignoredTier);
    if (!avail.length) {
      if (!this.el.upgradeBox.hidden) {
        this.el.upgradeBox.hidden = true;
        this.upgradeSig = '';
        this.upgradePreviews = [];
      }
      return;
    }

    this.el.upgradeBox.hidden = false;
    const sig = `${p.classId}:${avail.join(',')}:${p.color}`;
    if (sig === this.upgradeSig) return;
    this.upgradeSig = sig;
    this.upgradePreviews = [];
    this.el.upgradeGrid.innerHTML = '';

    const firstDef = TANKS[avail[0]];
    const tierNum = firstDef?.tier;
    this.el.upgradeTitle.textContent = tierNum === 6
      ? 'Mythic Final (Lv 75)'
      : tierNum === 5
      ? 'Apex Evolution (Lv 60)'
      : 'Upgrades';

    avail.forEach((id, idx) => {
      const def = TANKS[id];
      if (!def) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upg-card';
      btn.style.setProperty('--uc', UPGRADE_CARD_COLORS[idx % UPGRADE_CARD_COLORS.length]);
      btn.title = `${def.name} — ${def.desc}`;

      const cv = document.createElement('canvas');
      cv.width = 156;
      cv.height = 156;

      const nameEl = document.createElement('span');
      nameEl.className = 'upg-card-name';
      nameEl.textContent = def.name;

      btn.append(cv, nameEl);

      if (def.tier === 6) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag upg-tier-tag--mythic';
        tag.textContent = 'MYTHIC';
        btn.appendChild(tag);
      } else if (def.tier === 5) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'APEX';
        btn.appendChild(tag);
      } else if (def.branch && def.branch.includes('Liep')) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'NEW';
        btn.appendChild(tag);
      }

      btn.addEventListener('click', () => {
        if (this.engine.player && this.engine.player.alive) {
          this.engine.setTankClass(this.engine.player, id);
          this.pushToast(`Upgraded to ${def.name}!`, def.tier >= 5 ? 'is-apex' : '');
        }
      });

      this.el.upgradeGrid.appendChild(btn);
      this.upgradePreviews.push({ cv, id, color: def.bodyColor || p.color });
      renderTankPreview(cv, id, -0.55, def.bodyColor || p.color);
    });
  }

  animateUpgradePreviews(nowSec) {
    if (this.el.upgradeBox.hidden || !this.upgradePreviews.length) return;
    const angle = nowSec * 0.85;
    for (let i = 0; i < this.upgradePreviews.length; i++) {
      const item = this.upgradePreviews[i];
      renderTankPreview(item.cv, item.id, angle + i * 0.4, item.color);
    }
  }

  // ==================== SCOREBOARD & BOTTOM BARS ====================
  updateHud() {
    const p = this.engine.player;
    this.syncQuickChips();

    if (p && p.alive) {
      const def = TANKS[p.classId] || TANKS.tank;
      this.el.hudPlayerName.textContent = p.name;

      // Leaderboard
      const lb = this.engine.getLeaderboard();
      const topScore = Math.max(100, lb.length ? lb[0].score : p.score);

      const scorePct = Math.max(p.score > 0 ? 6 : 0, Math.min(100, (p.score / topScore) * 100));
      this.el.scoreFill.style.width = `${scorePct.toFixed(1)}%`;
      this.el.scoreText.textContent = `Score: ${Math.round(p.score).toLocaleString()}`;

      // Level XP progress
      let lvPct = 100;
      if (p.level < MAX_LEVEL) {
        const curFloor = LEVEL_XP[p.level] || 0;
        const nextFloor = LEVEL_XP[p.level + 1] || curFloor + 1;
        lvPct = Math.max(0, Math.min(100, ((p.xp - curFloor) / Math.max(1, nextFloor - curFloor)) * 100));
      }
      this.el.levelFill.style.width = `${lvPct.toFixed(1)}%`;
      this.el.levelText.textContent = p.level >= MAX_LEVEL
        ? `Lvl ${p.level} ${def.name} · MAX`
        : `Lvl ${p.level} ${def.name}`;

      this.renderLeaderboard(lb, topScore, p);
      this.updateStats();
      this.updateUpgrades();
    }
  }

  renderLeaderboard(lb, topScore, player) {
    const frag = document.createDocumentFragment();
    for (const t of lb) {
      const row = document.createElement('div');
      row.className = `lb-row${t === player ? ' is-player' : ''}`;

      const fill = document.createElement('div');
      fill.className = 'lb-fill';
      const pct = Math.max(8, Math.min(100, (t.score / topScore) * 100));
      fill.style.width = `${pct.toFixed(1)}%`;
      if (this.engine.mode.teams > 0 && t.team && TEAM_COLORS[t.team]) {
        fill.style.background = TEAM_COLORS[t.team];
      }

      const txt = document.createElement('span');
      txt.className = 'lb-text';
      txt.textContent = `${t.name} - ${formatScore(t.score)}`;

      row.append(fill, txt);
      frag.appendChild(row);
    }
    this.el.lbRows.innerHTML = '';
    this.el.lbRows.appendChild(frag);
  }

  // ==================== INTERACTIVE CLASS TREE MODAL (Y) ====================
  isTreeOpen() {
    return !this.el.treeModal.hidden;
  }

  toggleTreeModal(force) {
    const show = typeof force === 'boolean' ? force : this.el.treeModal.hidden;
    this.el.treeModal.hidden = !show;
    if (show) {
      this.renderTreeModal(this.el.treeSearch.value);
      this.el.treeSearch.focus();
    }
  }

  renderTreeModal(query = '') {
    const q = (query || '').trim().toLowerCase();
    const groups = [
      { key: 1, title: 'Tier 1 — Starter (Level 1)' },
      { key: 2, title: 'Tier 2 — Level 15 Branches (Classic + Artificer, Javelin & Melee)' },
      { key: 3, title: 'Tier 3 — Level 30 Specializations' },
      { key: 4, title: 'Tier 4 — Level 45 Masters (Includes Aboveseer & Melee)' },
      { key: 5, title: 'Tier 5 — Level 60 Apex Evolutions' },
      { key: 6, title: 'Tier 6 — Level 75 Mythic Final Evolutions' },
      { key: 'special', title: 'Bosses, Dominators & Admin OP' },
    ];

    this.el.treeBody.innerHTML = '';
    let totalMatches = 0;

    for (const grp of groups) {
      const items = ALL_TANK_LIST.filter((def) => {
        if (def.tier !== grp.key) return false;
        if (!q) return true;
        const parentNames = (def.parents || []).map((pid) => TANKS[pid]?.name || '').join(' ');
        const hay = `${def.name} ${def.branch || ''} ${def.desc || ''} ${parentNames}`.toLowerCase();
        return hay.includes(q);
      });
      if (!items.length) continue;
      totalMatches += items.length;

      const section = document.createElement('section');
      section.className = 'tree-tier-group';

      const head = document.createElement('div');
      head.className = 'tree-tier-head';
      head.textContent = `${grp.title} (${items.length})`;

      const grid = document.createElement('div');
      grid.className = 'tree-cards';

      for (const def of items) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'tree-card';
        card.title = def.desc || def.name;

        const cv = document.createElement('canvas');
        cv.width = 132;
        cv.height = 132;
        renderTankPreview(cv, def.id, -0.55);

        const nameEl = document.createElement('div');
        nameEl.className = 'tree-card-name';
        nameEl.textContent = def.name;

        const pathEl = document.createElement('div');
        pathEl.className = 'tree-card-path';
        const fromStr = def.parents && def.parents.length
          ? `From: ${def.parents.slice(0, 2).map((pid) => TANKS[pid]?.name || pid).join(', ')}`
          : (def.branch || 'Base Class');
        const nextStr = def.upgrades && def.upgrades.length
          ? ` → ${def.upgrades.length} upgrade${def.upgrades.length > 1 ? 's' : ''}`
          : '';
        pathEl.textContent = `${fromStr}${nextStr}`;

        card.append(cv, nameEl, pathEl);
        card.addEventListener('click', () => {
          const canEquip = this.engine.mode.id === 'sandbox'
            || (this.adminPanel && (this.adminPanel.isOpen || this.adminPanel.openedOnce));
          if (canEquip) {
            this.ensurePlayingForAdmin();
            this.engine.setTankClass(this.engine.player, def.id);
            this.toggleTreeModal(false);
            this.pushToast(`Equipped ${def.name}!`, def.tier === 5 ? 'is-apex' : '');
            if (this.adminPanel) this.adminPanel.syncFromEngine();
          } else {
            this.pushToast(`Press L (Admin Panel) or use Sandbox to equip ${def.name} directly!`);
          }
        });
        grid.appendChild(card);
      }

      section.append(head, grid);
      this.el.treeBody.appendChild(section);
    }

    if (!totalMatches) {
      const empty = document.createElement('p');
      empty.className = 'tree-sub';
      empty.textContent = `No tank classes match "${query}".`;
      this.el.treeBody.appendChild(empty);
    }
    this.treeRendered = true;
  }
}
