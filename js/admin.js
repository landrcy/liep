// L-Key Interactive Admin Panel — Instant 184-Class Switcher, God/Overclock Powers, Entity Spawner & Live Physics

import { TANKS, ALL_TANK_LIST } from './tanks.js?v=27';
import { renderTankPreview } from './renderer.js?v=27';
import { sfx } from './audio.js?v=27';

export class AdminPanel {
  constructor(engine, ui) {
    this.engine = engine;
    this.ui = ui;
    this.isOpen = false;
    this.openedOnce = false;

    this.el = {
      panel: document.getElementById('adminPanel'),
      closeBtn: document.getElementById('adminCloseBtn'),
      tabs: Array.from(document.querySelectorAll('.admin-tab')),
      panes: Array.from(document.querySelectorAll('.admin-pane')),

      classSearch: document.getElementById('adminClassSearch'),
      tierFilter: document.getElementById('adminTierFilter'),
      classGrid: document.getElementById('adminClassGrid'),

      godMode: document.getElementById('admGodMode'),
      infReload: document.getElementById('admInfReload'),
      noRecoil: document.getElementById('admNoRecoil'),
      invisible: document.getElementById('admInvisible'),
      overclock: document.getElementById('admOverclock'),
      rainbow: document.getElementById('admRainbow'),
      showBotAi: document.getElementById('admShowBotAi'),

      levelSlider: document.getElementById('admLevelSlider'),
      levelVal: document.getElementById('admLevelVal'),

      sizeSlider: document.getElementById('admSizeSlider'),
      sizeVal: document.getElementById('admSizeVal'),
      speedSlider: document.getElementById('admSpeedSlider'),
      speedVal: document.getElementById('admSpeedVal'),
      reloadSlider: document.getElementById('admReloadSlider'),
      reloadVal: document.getElementById('admReloadVal'),
      bspdSlider: document.getElementById('admBspdSlider'),
      bspdVal: document.getElementById('admBspdVal'),
      bsizeSlider: document.getElementById('admBsizeSlider'),
      bsizeVal: document.getElementById('admBsizeVal'),
      recoilSlider: document.getElementById('admRecoilSlider'),
      recoilVal: document.getElementById('admRecoilVal'),
      fovSlider: document.getElementById('admFovSlider'),
      fovVal: document.getElementById('admFovVal'),
      botsSlider: document.getElementById('admBotsSlider'),
      botsVal: document.getElementById('admBotsVal'),

      bodyColor: document.getElementById('admBodyColor'),
      barrelColor: document.getElementById('admBarrelColor'),
    };

    this.classButtons = new Map();
    this.gridRendered = false;
    this.bindEvents();
    this.syncFromEngine();
  }

  toggle(force) {
    const next = typeof force === 'boolean' ? force : !this.isOpen;
    this.isOpen = next;
    if (next) this.openedOnce = true;
    this.el.panel.hidden = !next;
    this.ui.syncQuickChips();
    if (next) {
      if (!this.gridRendered) {
        this.renderClassGrid();
        this.gridRendered = true;
      }
      this.syncFromEngine();
    }
  }

  close() {
    this.toggle(false);
  }

  switchTab(tabName) {
    for (const btn of this.el.tabs) {
      btn.classList.toggle('is-active', btn.dataset.atab === tabName);
    }
    for (const pane of this.el.panes) {
      pane.classList.toggle('is-active', pane.id === `adminPane-${tabName}`);
    }
  }

  bindEvents() {
    this.el.closeBtn.addEventListener('click', () => this.close());

    // Tabs
    for (const btn of this.el.tabs) {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.atab));
    }

    // Class search & tier filter
    this.el.classSearch.addEventListener('input', () => this.renderClassGrid());
    this.el.tierFilter.addEventListener('change', () => this.renderClassGrid());

    // Power checkboxes
    this.el.godMode.addEventListener('change', () => {
      this.engine.admin.godMode = this.el.godMode.checked;
      this.ui.pushToast(`God Mode: ${this.engine.admin.godMode ? 'ON' : 'OFF'}`);
    });
    this.el.infReload.addEventListener('change', () => {
      this.engine.admin.infReload = this.el.infReload.checked;
      this.ui.pushToast(`Hyper Reload: ${this.engine.admin.infReload ? 'ON' : 'OFF'}`);
    });
    this.el.noRecoil.addEventListener('change', () => {
      this.engine.admin.noRecoil = this.el.noRecoil.checked;
    });
    this.el.invisible.addEventListener('change', () => {
      this.engine.admin.invisible = this.el.invisible.checked;
    });
    this.el.overclock.addEventListener('change', () => {
      this.engine.admin.overclock = this.el.overclock.checked;
      this.ui.updateStats();
      this.ui.pushToast(`Overclock Stats (15/7): ${this.engine.admin.overclock ? 'ON' : 'OFF'}`, this.engine.admin.overclock ? 'is-apex' : '');
    });
    this.el.rainbow.addEventListener('change', () => {
      this.engine.admin.rainbow = this.el.rainbow.checked;
      if (this.engine.player) this.engine.player.rainbow = this.engine.admin.rainbow;
    });
    this.el.showBotAi.addEventListener('change', () => {
      this.engine.admin.showBotAi = this.el.showBotAi.checked;
      this.ui.pushToast(`Bot AI Tags: ${this.engine.admin.showBotAi ? 'VISIBLE' : 'HIDDEN'}`);
    });

    // Level slider
    this.el.levelSlider.addEventListener('input', () => {
      this.ui.ensurePlayingForAdmin();
      const lv = Number(this.el.levelSlider.value);
      this.el.levelVal.textContent = String(lv);
      this.engine.setPlayerLevel(lv);
    });

    // Action buttons ([data-adm-act])
    this.el.panel.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-adm-act]');
      if (actBtn) {
        this.runAction(actBtn.dataset.admAct);
        return;
      }
      const spawnBtn = e.target.closest('[data-spawn]');
      if (spawnBtn) {
        this.engine.spawnAdminEntity(spawnBtn.dataset.spawn, e.shiftKey);
      }
    });

    // Physics sliders
    const bindMult = (slider, label, prop, recalc = false) => {
      slider.addEventListener('input', () => {
        const val = Number(slider.value);
        this.engine.admin[prop] = val;
        label.textContent = `${val.toFixed(prop === 'fovMult' ? 2 : 1)}×`;
        if (recalc && this.engine.player) {
          this.engine.recalcTankStats(this.engine.player, false);
        }
      });
    };

    bindMult(this.el.sizeSlider, this.el.sizeVal, 'sizeMult', true);
    bindMult(this.el.speedSlider, this.el.speedVal, 'speedMult', false);
    bindMult(this.el.reloadSlider, this.el.reloadVal, 'reloadMult', false);
    bindMult(this.el.bspdSlider, this.el.bspdVal, 'bulletSpdMult', false);
    bindMult(this.el.bsizeSlider, this.el.bsizeVal, 'bulletSizeMult', false);
    bindMult(this.el.recoilSlider, this.el.recoilVal, 'recoilMult', false);
    bindMult(this.el.fovSlider, this.el.fovVal, 'fovMult', false);

    this.el.botsSlider.addEventListener('input', () => {
      const count = Number(this.el.botsSlider.value);
      this.engine.admin.botCount = count;
      this.el.botsVal.textContent = String(count);
    });

    // Custom Tank Colors
    this.el.bodyColor.addEventListener('input', () => {
      this.engine.admin.bodyColor = this.el.bodyColor.value;
      if (this.engine.player) {
        this.engine.player.color = this.el.bodyColor.value;
      }
    });
    this.el.barrelColor.addEventListener('input', () => {
      this.engine.admin.barrelColor = this.el.barrelColor.value;
      if (this.engine.player) {
        this.engine.player.barrelColor = this.el.barrelColor.value;
      }
    });
  }

  runAction(act) {
    const needPlayer = ['lvl15', 'lvl30', 'lvl45', 'lvl60', 'lvl90', 'lvl125', 'lvl150', 'lvl175', 'lvl200', 'addXp', 'maxStats8', 'maxStats15', 'resetStats', 'heal', 'tpCenter', 'tpCursor'];
    if (needPlayer.includes(act)) {
      this.ui.ensurePlayingForAdmin();
    }
    const p = this.engine.player;

    switch (act) {
      case 'lvl15':
        this.engine.setPlayerLevel(15);
        this.syncFromEngine();
        break;
      case 'lvl30':
        this.engine.setPlayerLevel(30);
        this.syncFromEngine();
        break;
      case 'lvl45':
        this.engine.setPlayerLevel(45);
        this.syncFromEngine();
        break;
      case 'lvl60':
        this.engine.setPlayerLevel(60);
        this.ui.pushToast('ADMIN: Level 60 Apex Unlocked!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'lvl90':
        this.engine.setPlayerLevel(90);
        this.ui.pushToast('ADMIN: Level 90 Ascended Tier Reached!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'lvl125':
        this.engine.setPlayerLevel(125);
        this.ui.pushToast('ADMIN: Level 125 Mythic Tier Unlocked!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'lvl150':
        this.engine.setPlayerLevel(150);
        this.ui.pushToast('ADMIN: Level 150 Sovereign Tier Unlocked!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'lvl175':
        this.engine.setPlayerLevel(175);
        this.ui.pushToast('ADMIN: Level 175 Titan Tier Unlocked!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'lvl200':
        this.engine.setPlayerLevel(200);
        this.ui.pushToast('ADMIN: Level 200 FINAL MEGASHIP Tier Unlocked!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'addXp':
        this.engine.grantXp(p, 50000);
        this.ui.pushToast('+50,000 XP granted!');
        this.syncFromEngine();
        break;
      case 'maxStats8':
        this.engine.maxPlayerStats(8);
        this.ui.pushToast('All stats maxed to 8 (12 for Destroyer/Melee) + Special 5!');
        break;
      case 'maxStats15':
        this.engine.admin.overclock = true;
        this.el.overclock.checked = true;
        this.engine.maxPlayerStats(15);
        this.ui.pushToast('ALL STATS OVERCLOCKED TO 15!', 'is-apex');
        break;
      case 'resetStats':
        this.engine.resetPlayerStats();
        this.ui.pushToast('Skill points refunded.');
        break;
      case 'heal':
        if (p) {
          p.hp = p.maxHp;
          this.engine.spawnRingFx(p.x, p.y, p.radius, p.radius * 2.4, '#85e37d');
          sfx.playLevelUp(false);
        }
        break;
      case 'tpCenter':
        if (p) {
          p.x = this.engine.arenaW * 0.5;
          p.y = this.engine.arenaH * 0.5;
          p.vx = 0;
          p.vy = 0;
          this.engine.spawnRingFx(p.x, p.y, p.radius, p.radius * 2.6, '#38bdf8');
          this.ui.pushToast('Teleported to Pentagon Nest!');
        }
        break;
      case 'tpCursor':
        this.teleportToCursor();
        break;
      case 'clearBullets':
        this.engine.projectiles = [];
        this.ui.pushToast('Cleared all projectiles & drones.');
        break;
      case 'killBots':
        this.engine.killAllBots();
        break;
      case 'nukeArena':
        this.engine.nukeArena();
        break;
      case 'resetPhysics':
        this.engine.resetAdminPhysics();
        this.engine.admin.botCount = this.engine.mode.botCount;
        this.syncFromEngine();
        this.ui.pushToast('Physics & custom colors reset to defaults.');
        break;
      default:
        break;
    }
  }

  teleportToCursor() {
    const p = this.engine.player;
    if (!p || !p.alive) return;
    const x = Math.max(p.radius + 10, Math.min(this.engine.arenaW - p.radius - 10, this.engine.mouseWorld.x));
    const y = Math.max(p.radius + 10, Math.min(this.engine.arenaH - p.radius - 10, this.engine.mouseWorld.y));
    this.engine.spawnRingFx(p.x, p.y, p.radius, p.radius * 2.0, '#67e8f9');
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    this.engine.spawnRingFx(p.x, p.y, p.radius * 0.5, p.radius * 2.4, '#38bdf8');
  }

  renderClassGrid() {
    const q = (this.el.classSearch.value || '').trim().toLowerCase();
    const tierVal = this.el.tierFilter.value;
    const currentId = this.engine.player?.classId || '';

    this.el.classGrid.innerHTML = '';
    this.classButtons.clear();

    const filtered = ALL_TANK_LIST.filter((def) => {
      if (tierVal !== 'all') {
        if (tierVal === 'special' && def.tier !== 'special') return false;
        if (tierVal !== 'special' && String(def.tier) !== tierVal) return false;
      }
      if (!q) return true;
      const hay = `${def.name} ${def.id} ${def.branch || ''} ${def.desc || ''}`.toLowerCase();
      return hay.includes(q);
    });

    const frag = document.createDocumentFragment();
    for (const def of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `adm-tank-btn${def.id === currentId ? ' is-current' : ''}`;
      btn.title = `${def.name} (${def.branch || 'Classic'}) — ${def.desc}`;

      const cv = document.createElement('canvas');
      cv.width = 100;
      cv.height = 100;
      renderTankPreview(cv, def.id, -0.55);

      const nameEl = document.createElement('span');
      nameEl.className = 'adm-tank-name';
      nameEl.textContent = def.name;

      const tierEl = document.createElement('span');
      tierEl.className = 'adm-tank-tier';
      tierEl.textContent = def.tier === 'special'
        ? (def.isBoss ? 'BOSS' : 'OP')
        : def.tier === 10
        ? 'MEGASHIP 200'
        : def.tier === 9
        ? 'T9 TITAN 175'
        : def.tier === 8
        ? 'T8 SOV 150'
        : def.tier === 7
        ? 'T7 MYTHIC 125'
        : def.tier === 6
        ? 'T6 LV 90'
        : def.tier === 5
        ? 'T5 APEX'
        : `TIER ${def.tier}`;

      btn.append(cv, nameEl, tierEl);
      btn.addEventListener('click', () => {
        this.ui.ensurePlayingForAdmin();
        this.engine.setTankClass(this.engine.player, def.id);
        this.highlightCurrentClass(def.id);
        this.ui.pushToast(`Admin: Equipped ${def.name}`, def.tier >= 5 || def.tier === 'special' ? 'is-apex' : '');
      });

      this.classButtons.set(def.id, btn);
      frag.appendChild(btn);
    }

    this.el.classGrid.appendChild(frag);
  }

  highlightCurrentClass(classId) {
    for (const [id, btn] of this.classButtons.entries()) {
      btn.classList.toggle('is-current', id === classId);
    }
  }

  syncFromEngine() {
    const a = this.engine.admin;
    const p = this.engine.player;

    this.el.godMode.checked = a.godMode;
    this.el.infReload.checked = a.infReload;
    this.el.noRecoil.checked = a.noRecoil;
    this.el.invisible.checked = a.invisible;
    this.el.overclock.checked = a.overclock;
    this.el.rainbow.checked = a.rainbow;
    this.el.showBotAi.checked = a.showBotAi;

    const lv = p ? p.level : 1;
    this.el.levelSlider.value = String(lv);
    this.el.levelVal.textContent = String(lv);

    this.el.sizeSlider.value = String(a.sizeMult);
    this.el.sizeVal.textContent = `${a.sizeMult.toFixed(1)}×`;
    this.el.speedSlider.value = String(a.speedMult);
    this.el.speedVal.textContent = `${a.speedMult.toFixed(1)}×`;
    this.el.reloadSlider.value = String(a.reloadMult);
    this.el.reloadVal.textContent = `${a.reloadMult.toFixed(1)}×`;
    this.el.bspdSlider.value = String(a.bulletSpdMult);
    this.el.bspdVal.textContent = `${a.bulletSpdMult.toFixed(1)}×`;
    this.el.bsizeSlider.value = String(a.bulletSizeMult);
    this.el.bsizeVal.textContent = `${a.bulletSizeMult.toFixed(1)}×`;
    this.el.recoilSlider.value = String(a.recoilMult);
    this.el.recoilVal.textContent = `${a.recoilMult.toFixed(1)}×`;
    this.el.fovSlider.value = String(a.fovMult);
    this.el.fovVal.textContent = `${a.fovMult.toFixed(2)}×`;
    this.el.botsSlider.value = String(a.botCount);
    this.el.botsVal.textContent = String(a.botCount);

    this.el.bodyColor.value = a.bodyColor || '#00b2e1';
    this.el.barrelColor.value = a.barrelColor || '#999999';

    if (p) this.highlightCurrentClass(p.classId);
  }
}
