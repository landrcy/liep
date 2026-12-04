// L-Key Interactive Admin Panel — Instant 467-Class Switcher (incl. Secret 20-Tier Admin Path),
// God/Overclock/One-Shot/Aura Powers, Boss Rush & Entity Spawner, Live Physics & World Chaos Tools

import { GAME_MODES, MAX_LEVEL } from './config.js?v=40';
import { TANKS, ALL_TANK_LIST } from './tanks.js?v=40';
import { getTankPreviewDataURL } from './renderer.js?v=40';
import { sfx } from './audio.js?v=40';

export class AdminPanel {
  constructor(engine, ui) {
    this.engine = engine;
    this.ui = ui;
    this.isOpen = false;
    this.openedOnce = false;
    this._searchTimer = null;
    this._imgObserver = null;
    this._hydrateGen = 0;

    this.el = {
      panel: document.getElementById('adminPanel'),
      closeBtn: document.getElementById('adminCloseBtn'),
      tabs: Array.from(document.querySelectorAll('.admin-tab')),
      panes: Array.from(document.querySelectorAll('.admin-pane')),

      classSearch: document.getElementById('adminClassSearch'),
      tierFilter: document.getElementById('adminTierFilter'),
      classGrid: document.getElementById('adminClassGrid'),
      classesPane: document.getElementById('adminPane-classes'),

      godMode: document.getElementById('admGodMode'),
      infReload: document.getElementById('admInfReload'),
      oneShot: document.getElementById('admOneShot'),
      shieldAura: document.getElementById('admShieldAura'),
      magnetAll: document.getElementById('admMagnetAll'),
      noRecoil: document.getElementById('admNoRecoil'),
      invisible: document.getElementById('admInvisible'),
      overclock: document.getElementById('admOverclock'),
      rainbow: document.getElementById('admRainbow'),
      showBotAi: document.getElementById('admShowBotAi'),
      freezeBots: document.getElementById('admFreezeBots'),
      icePhysics: document.getElementById('admIcePhysics'),

      levelSlider: document.getElementById('admLevelSlider'),
      levelVal: document.getElementById('admLevelVal'),

      sizeSlider: document.getElementById('admSizeSlider'),
      sizeVal: document.getElementById('admSizeVal'),
      speedSlider: document.getElementById('admSpeedSlider'),
      speedVal: document.getElementById('admSpeedVal'),
      reloadSlider: document.getElementById('admReloadSlider'),
      reloadVal: document.getElementById('admReloadVal'),
      dmgSlider: document.getElementById('admDmgSlider'),
      dmgVal: document.getElementById('admDmgVal'),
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
      timeSlider: document.getElementById('admTimeSlider'),
      timeVal: document.getElementById('admTimeVal'),

      renameInput: document.getElementById('admRenameInput'),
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
    if (this.ui.treeView) this.ui.treeView.syncSecretTabVisibility();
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

    for (const btn of this.el.tabs) {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.atab));
    }

    // Debounced search & instant tier filter
    this.el.classSearch.addEventListener('input', () => {
      clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => this.renderClassGrid(), 80);
    });
    this.el.tierFilter.addEventListener('change', () => this.renderClassGrid());

    // Power & World toggles
    this.el.godMode.addEventListener('change', () => {
      this.engine.admin.godMode = this.el.godMode.checked;
      this.ui.pushToast(`God Mode: ${this.engine.admin.godMode ? 'ON' : 'OFF'}`);
    });
    this.el.infReload.addEventListener('change', () => {
      this.engine.admin.infReload = this.el.infReload.checked;
      this.ui.pushToast(`Hyper Reload: ${this.engine.admin.infReload ? 'ON' : 'OFF'}`);
    });
    this.el.oneShot.addEventListener('change', () => {
      this.engine.admin.oneShot = this.el.oneShot.checked;
      if (this.engine.player) this.engine.recalcTankStats(this.engine.player, false);
      this.ui.pushToast(`One-Shot Mode (10×): ${this.engine.admin.oneShot ? 'ON' : 'OFF'}`, this.engine.admin.oneShot ? 'is-apex' : '');
    });
    this.el.shieldAura.addEventListener('change', () => {
      this.engine.admin.shieldAura = this.el.shieldAura.checked;
      this.ui.pushToast(`Bullet-Clearing Shield Aura: ${this.engine.admin.shieldAura ? 'ON' : 'OFF'}`, this.engine.admin.shieldAura ? 'is-apex' : '');
    });
    this.el.magnetAll.addEventListener('change', () => {
      this.engine.admin.magnetAll = this.el.magnetAll.checked;
      this.ui.pushToast(`Magnet Vacuum: ${this.engine.admin.magnetAll ? 'ON' : 'OFF'}`);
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
    this.el.freezeBots.addEventListener('change', () => {
      this.engine.admin.freezeBots = this.el.freezeBots.checked;
      this.ui.pushToast(`Bots & Bosses: ${this.engine.admin.freezeBots ? 'FROZEN' : 'UNFROZEN'}`, this.engine.admin.freezeBots ? 'is-apex' : '');
    });
    this.el.icePhysics.addEventListener('change', () => {
      this.engine.admin.icePhysics = this.el.icePhysics.checked;
      this.ui.pushToast(`Ice Arena Physics: ${this.engine.admin.icePhysics ? 'ON' : 'OFF'}`);
    });

    // Level slider
    this.el.levelSlider.addEventListener('input', () => {
      this.ui.ensurePlayingForAdmin();
      const lv = Number(this.el.levelSlider.value);
      this.el.levelVal.textContent = String(lv);
      this.engine.setPlayerLevel(lv);
    });

    // Live rename enter key
    this.el.renameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.runAction('renamePlayer');
      }
    });

    // Delegated clicks for [data-adm-act], [data-spawn], and [data-adm-mode]
    this.el.panel.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-adm-act]');
      if (actBtn) {
        this.runAction(actBtn.dataset.admAct);
        return;
      }
      const spawnBtn = e.target.closest('[data-spawn]');
      if (spawnBtn) {
        this.engine.spawnAdminEntity(spawnBtn.dataset.spawn, e.shiftKey);
        return;
      }
      const modeBtn = e.target.closest('[data-adm-mode]');
      if (modeBtn) {
        const modeId = modeBtn.dataset.admMode;
        if (GAME_MODES[modeId]) {
          this.ui.ensurePlayingForAdmin();
          this.engine.switchModeLive(modeId);
          this.ui.selectedMode = modeId;
          if (this.ui.el.hudModePill) {
            this.ui.el.hudModePill.textContent = GAME_MODES[modeId].label.toUpperCase();
          }
          this.syncFromEngine();
        }
      }
    });

    // Physics & World sliders
    const bindMult = (slider, label, prop, recalc = false, decimals = 1) => {
      slider.addEventListener('input', () => {
        const val = Number(slider.value);
        this.engine.admin[prop] = val;
        label.textContent = `${val.toFixed(decimals)}×`;
        if (recalc && this.engine.player) {
          this.engine.recalcTankStats(this.engine.player, false);
        }
      });
    };

    bindMult(this.el.sizeSlider, this.el.sizeVal, 'sizeMult', true, 1);
    bindMult(this.el.speedSlider, this.el.speedVal, 'speedMult', false, 1);
    bindMult(this.el.reloadSlider, this.el.reloadVal, 'reloadMult', false, 1);
    bindMult(this.el.dmgSlider, this.el.dmgVal, 'dmgMult', true, 1);
    bindMult(this.el.bspdSlider, this.el.bspdVal, 'bulletSpdMult', false, 1);
    bindMult(this.el.bsizeSlider, this.el.bsizeVal, 'bulletSizeMult', false, 1);
    bindMult(this.el.recoilSlider, this.el.recoilVal, 'recoilMult', false, 1);
    bindMult(this.el.fovSlider, this.el.fovVal, 'fovMult', false, 2);
    bindMult(this.el.timeSlider, this.el.timeVal, 'timeScale', false, 2);

    this.el.botsSlider.addEventListener('input', () => {
      const count = Number(this.el.botsSlider.value);
      this.engine.admin.botCount = count;
      this.el.botsVal.textContent = String(count);
    });

    // Custom Tank Colors
    this.el.bodyColor.addEventListener('input', () => {
      this.engine.admin.bodyColor = this.el.bodyColor.value;
      if (this.engine.player) this.engine.player.color = this.el.bodyColor.value;
    });
    this.el.barrelColor.addEventListener('input', () => {
      this.engine.admin.barrelColor = this.el.barrelColor.value;
      if (this.engine.player) this.engine.player.barrelColor = this.el.barrelColor.value;
    });
  }

  runAction(act) {
    const needPlayer = [
      'enterAdminPath', 'jumpAdminGodhead', 'equipGojo',
      'lvlPlus10', 'lvl15', 'lvl30', 'lvl45', 'lvl60', 'lvl90', 'lvl125', 'lvl150', 'lvl175', 'lvl200',
      'addXp', 'addXp500k', 'maxStats8', 'maxStats15', 'resetStats', 'heal', 'tpCenter', 'tpCursor',
      'cloneAlly', 'cloneRival', 'renamePlayer',
    ];
    if (needPlayer.includes(act)) {
      this.ui.ensurePlayingForAdmin();
    }
    const p = this.engine.player;

    switch (act) {
      case 'enterAdminPath':
        this.engine.setTankClass(p, 'admin_s01_seed');
        this.highlightCurrentClass('admin_s01_seed');
        this.ui.pushToast('★ ENTERED SECRET ADMIN PATH (Stage 1/20: Admin Seed) — Level up to branch across all 20 OP tiers!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'jumpAdminGodhead':
        this.engine.setPlayerLevel(MAX_LEVEL);
        this.engine.setTankClass(p, 'admin_s20_omnipotent');
        this.highlightCurrentClass('admin_s20_omnipotent');
        this.ui.pushToast('★ STAGE 20 GODHEAD UNLOCKED: Admin Omnipotent!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'equipGojo':
        this.engine.setTankClass(p, 'admin_gojo');
        this.highlightCurrentClass('admin_gojo');
        this.ui.pushToast('∞ EQUIPPED GOJO (JJK)! Limitless Passive · [LMB] Blue · [RMB] Red · [F/Q] Hollow Purple · [R/Space] Domain Expansion!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'openAdminTree':
        if (this.ui.treeView) {
          this.ui.treeView.openAdminSecretTree();
        }
        break;
      case 'openCustomTank':
        if (this.ui.customBuilder) {
          this.ui.customBuilder.open();
        }
        break;
      case 'evPentagon':
        this.engine.triggerArenaEvent('pentagon_surge');
        break;
      case 'evShiny':
        this.engine.triggerArenaEvent('shiny_rain');
        break;
      case 'evRift':
        this.engine.triggerArenaEvent('tesseract_rift');
        break;
      case 'evRogue':
        this.engine.triggerArenaEvent('rogue_megaship');
        break;
      case 'evStorm':
        if (!this.engine.royale) {
          this.ui.ensurePlayingForAdmin();
          this.engine.switchModeLive('royale');
          this.ui.selectedMode = 'royale';
        }
        this.engine.forceNextRoyaleStorm();
        this.ui.pushToast('⚠ Storm advancing to next phase!', 'is-boss');
        break;
      case 'lvlPlus10':
        this.engine.setPlayerLevel(Math.min(MAX_LEVEL, (p?.level || 1) + 10));
        this.syncFromEngine();
        break;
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
      case 'addXp500k':
        this.engine.grantXp(p, 500000);
        this.ui.pushToast('+500,000 XP granted!', 'is-apex');
        this.syncFromEngine();
        break;
      case 'maxStats8':
        this.engine.maxPlayerStats(8);
        this.ui.pushToast('All stats maxed to 8 (12 for Destroyer/Melee/Admin) + Special 5!');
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
      case 'cloneAlly':
        this.engine.spawnPlayerClone(true);
        break;
      case 'cloneRival':
        this.engine.spawnPlayerClone(false);
        break;
      case 'renamePlayer': {
        const val = (this.el.renameInput?.value || '').trim();
        if (val) {
          this.engine.renamePlayer(val);
        }
        break;
      }
      case 'clearPolys':
        this.engine.clearAllPolygons();
        break;
      case 'refillPolys':
        this.engine.refillArenaPolygons();
        break;
      case 'clearKillFeed':
        this.engine.killFeed = [];
        if (this.engine.onHudDirty) this.engine.onHudDirty();
        this.ui.pushToast('Kill feed cleared.');
        break;
      case 'resetPhysics':
        this.engine.resetAdminPhysics();
        this.engine.admin.botCount = this.engine.mode.botCount;
        this.syncFromEngine();
        this.ui.pushToast('All physics, world toggles & custom colors reset.');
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

    this._hydrateGen++;
    if (this._imgObserver) {
      this._imgObserver.disconnect();
      this._imgObserver = null;
    }

    this.el.classGrid.innerHTML = '';
    this.classButtons.clear();

    const filtered = ALL_TANK_LIST.filter((def) => {
      if (tierVal === 'admin_secret') {
        if (!def.adminOnly) return false;
      } else if (tierVal !== 'all') {
        if (tierVal === 'special' && def.tier !== 'special') return false;
        if (tierVal !== 'special' && String(def.tier) !== tierVal) return false;
      }
      if (!q) return true;
      const hay = `${def.name} ${def.id} ${def.branch || ''} ${def.desc || ''} ${def.adminStage ? `stage ${def.adminStage} s${def.adminStage}` : ''}`.toLowerCase();
      return hay.includes(q);
    });

    const frag = document.createDocumentFragment();
    const lazyImgs = [];

    for (let i = 0; i < filtered.length; i++) {
      const def = filtered[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `adm-tank-btn${def.id === currentId ? ' is-current' : ''}${def.adminOnly ? ' is-secret-admin' : ''}${def.gojo ? ' is-gojo' : ''}`;
      btn.title = `${def.name} (${def.branch || 'Classic'}) — ${def.desc}`;

      const img = document.createElement('img');
      img.className = 'adm-tank-img';
      img.alt = def.name;
      img.decoding = 'async';
      img.draggable = false;
      img.dataset.tankId = def.id;

      // Paint first 18 visible grid cells immediately; lazy-load remaining via IntersectionObserver!
      if (i < 18) {
        img.src = getTankPreviewDataURL(def.id, 76);
      } else {
        lazyImgs.push(img);
      }

      const nameEl = document.createElement('span');
      nameEl.className = 'adm-tank-name';
      nameEl.textContent = def.name;

      const tierEl = document.createElement('span');
      tierEl.className = 'adm-tank-tier';
      tierEl.textContent = def.gojo
        ? '∞ GOJO (JJK)'
        : def.adminOnly
        ? (def.adminStage === 20 ? '★ S20 GODHEAD' : `★ ADMIN S${def.adminStage}`)
        : def.tier === 'special'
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

      btn.append(img, nameEl, tierEl);
      btn.addEventListener('click', () => {
        this.ui.ensurePlayingForAdmin();
        if (def.adminOnly && def.unlockLevel && this.engine.player.level < def.unlockLevel) {
          this.engine.setPlayerLevel(def.unlockLevel);
        }
        this.engine.setTankClass(this.engine.player, def.id);
        this.highlightCurrentClass(def.id);
        this.ui.pushToast(
          def.gojo
            ? '∞ EQUIPPED GOJO (JJK)! Limitless Passive · [LMB] Blue · [RMB] Red · [F/Q] Hollow Purple · [R/Space] Domain Expansion!'
            : `Admin: Equipped ${def.name}`,
          def.adminOnly || def.tier >= 5 || def.tier === 'special' ? 'is-apex' : '',
        );
      });

      this.classButtons.set(def.id, btn);
      frag.appendChild(btn);
    }

    this.el.classGrid.appendChild(frag);

    if (lazyImgs.length && typeof IntersectionObserver !== 'undefined') {
      const gen = this._hydrateGen;
      const obs = new IntersectionObserver((entries) => {
        if (gen !== this._hydrateGen) {
          obs.disconnect();
          return;
        }
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target;
            const id = el.dataset.tankId;
            if (id && !el.src) {
              el.src = getTankPreviewDataURL(id, 76);
            }
            obs.unobserve(el);
          }
        }
      }, { root: this.el.classesPane, rootMargin: '180px 0px' });
      for (const im of lazyImgs) obs.observe(im);
      this._imgObserver = obs;
    } else if (lazyImgs.length) {
      for (const im of lazyImgs) im.src = getTankPreviewDataURL(im.dataset.tankId, 76);
    }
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
    this.el.oneShot.checked = a.oneShot;
    this.el.shieldAura.checked = a.shieldAura;
    this.el.magnetAll.checked = a.magnetAll;
    this.el.noRecoil.checked = a.noRecoil;
    this.el.invisible.checked = a.invisible;
    this.el.overclock.checked = a.overclock;
    this.el.rainbow.checked = a.rainbow;
    this.el.showBotAi.checked = a.showBotAi;
    this.el.freezeBots.checked = a.freezeBots;
    this.el.icePhysics.checked = a.icePhysics;

    const lv = p ? p.level : 1;
    this.el.levelSlider.value = String(lv);
    this.el.levelVal.textContent = String(lv);

    this.el.sizeSlider.value = String(a.sizeMult);
    this.el.sizeVal.textContent = `${a.sizeMult.toFixed(1)}×`;
    this.el.speedSlider.value = String(a.speedMult);
    this.el.speedVal.textContent = `${a.speedMult.toFixed(1)}×`;
    this.el.reloadSlider.value = String(a.reloadMult);
    this.el.reloadVal.textContent = `${a.reloadMult.toFixed(1)}×`;
    this.el.dmgSlider.value = String(a.dmgMult);
    this.el.dmgVal.textContent = `${a.dmgMult.toFixed(1)}×`;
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
    this.el.timeSlider.value = String(a.timeScale);
    this.el.timeVal.textContent = `${a.timeScale.toFixed(2)}×`;

    if (p && document.activeElement !== this.el.renameInput) {
      this.el.renameInput.placeholder = p.name || 'New tank name...';
    }

    this.el.bodyColor.value = a.bodyColor || '#00b2e1';
    this.el.barrelColor.value = a.barrelColor || '#999999';

    if (p) this.highlightCurrentClass(p.classId);
  }
}
