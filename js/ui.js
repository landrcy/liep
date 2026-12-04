// Authentic Diep.io HUD Controller, Title & Death Overlays, and Interactive Class Tree Modal (Y)

import {
  GAME_MODES, STAT_DEFS, ALL_STAT_DEFS, SMASHER_BLOCKED_STATS, SCAVENGER_BLOCKED_STATS, SCAVENGER_ONLY_STATS,
  SPECIAL_STAT_DEFS, SPECIAL_STAT_COST, getSpecialStatCost,
  UPGRADE_CARD_COLORS, TEAM_COLORS, LEVEL_XP, MAX_LEVEL, SKILL_CAP_LEVEL,
} from './config.js?v=35';
import { TANKS, TIER_LEVELS, getAvailableUpgrades } from './tanks.js?v=35';
import { renderTankPreview } from './renderer.js?v=35';
import { sfx } from './audio.js?v=35';
import { ClassTreeView } from './tree.js?v=35';
import { tooltip } from './tooltip.js?v=35';
import { sanitizeRoomCode, generateRoomCode } from './net.js?v=35';
import { progression } from './progression.js?v=35';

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

export class GameUI {
  constructor(engine, renderer) {
    this.engine = engine;
    this.renderer = renderer;
    this.adminPanel = null;
    this.customBuilder = null;
    this.net = null;
    this.onlineEnabled = true;
    this.selectedMode = engine.mode.id;
    this._lastKillerId = null;
    this._streakTimeout = null;

    // Cache DOM refs
    this.el = {
      titleOverlay: document.getElementById('titleOverlay'),
      modeStrip: document.getElementById('modeStrip'),
      modeDesc: document.getElementById('modeDesc'),
      nickInput: document.getElementById('nickInput'),
      playBtn: document.getElementById('playBtn'),
      netOnlineBtn: document.getElementById('netOnlineBtn'),
      netSoloBtn: document.getElementById('netSoloBtn'),
      roomControls: document.getElementById('roomControls'),
      roomCodeInput: document.getElementById('roomCodeInput'),
      roomGenBtn: document.getElementById('roomGenBtn'),
      roomCopyBtn: document.getElementById('roomCopyBtn'),
      onlineHint: document.getElementById('onlineHint'),
      titleThemeBtn: document.getElementById('titleThemeBtn'),
      titleSoundBtn: document.getElementById('titleSoundBtn'),
      titleTreeBtn: document.getElementById('titleTreeBtn'),
      titleCustomBtn: document.getElementById('titleCustomBtn'),
      titleProfileBtn: document.getElementById('titleProfileBtn'),

      deathOverlay: document.getElementById('deathOverlay'),
      deathCard: document.getElementById('deathCard'),
      deathPreviewWrap: document.getElementById('deathPreviewWrap'),
      deathPreviewCanvas: document.getElementById('deathPreviewCanvas'),
      deathKillerBadge: document.getElementById('deathKillerBadge'),
      deathBadgesRow: document.getElementById('deathBadgesRow'),
      deathKillerLine: document.getElementById('deathKillerLine'),
      deathClassTitle: document.getElementById('deathClassTitle'),
      deathScore: document.getElementById('deathScore'),
      deathLevel: document.getElementById('deathLevel'),
      deathKills: document.getElementById('deathKills'),
      deathShapes: document.getElementById('deathShapes'),
      deathDamage: document.getElementById('deathDamage'),
      deathTime: document.getElementById('deathTime'),
      deathRespawnNote: document.getElementById('deathRespawnNote'),
      respawnBtn: document.getElementById('respawnBtn'),
      spectateKillerBtn: document.getElementById('spectateKillerBtn'),
      deathProfileBtn: document.getElementById('deathProfileBtn'),
      menuBtn: document.getElementById('menuBtn'),

      spectateBar: document.getElementById('spectateBar'),
      spectateLabel: document.getElementById('spectateLabel'),
      spectateNextBtn: document.getElementById('spectateNextBtn'),
      spectateRespawnBtn: document.getElementById('spectateRespawnBtn'),
      spectateMenuBtn: document.getElementById('spectateMenuBtn'),

      gameHud: document.getElementById('gameHud'),
      upgradeBox: document.getElementById('upgradeBox'),
      upgradeTitle: document.getElementById('upgradeTitle'),
      ignoreUpgradeBtn: document.getElementById('ignoreUpgradeBtn'),
      upgradeGrid: document.getElementById('upgradeGrid'),
      arenaStatusBar: document.getElementById('arenaStatusBar'),
      royalePill: document.getElementById('royalePill'),
      eventPill: document.getElementById('eventPill'),
      streakAnnouncer: document.getElementById('streakAnnouncer'),
      streakTitle: document.getElementById('streakTitle'),
      streakSub: document.getElementById('streakSub'),
      toastFeed: document.getElementById('toastFeed'),
      killFeed: document.getElementById('killFeed'),

      hudOnlineChip: document.getElementById('hudOnlineChip'),
      hudOnlineText: document.getElementById('hudOnlineText'),
      hudAutoFireBtn: document.getElementById('hudAutoFireBtn'),
      hudAutoSpinBtn: document.getElementById('hudAutoSpinBtn'),
      hudAnchorBtn: document.getElementById('hudAnchorBtn'),
      hudTreeBtn: document.getElementById('hudTreeBtn'),
      hudCustomBtn: document.getElementById('hudCustomBtn'),
      hudProfileBtn: document.getElementById('hudProfileBtn'),
      hudThemeBtn: document.getElementById('hudThemeBtn'),
      hudAdminBtn: document.getElementById('hudAdminBtn'),
      lbRows: document.getElementById('lbRows'),

      statPanel: document.getElementById('statPanel'),
      statPointsBadge: document.getElementById('statPointsBadge'),
      statBars: document.getElementById('statBars'),

      hudPlayerName: document.getElementById('hudPlayerName'),
      gojoHud: document.getElementById('gojoHud'),
      gojoRedBtn: document.getElementById('gojoRedBtn'),
      gojoPurpleBtn: document.getElementById('gojoPurpleBtn'),
      gojoDomainBtn: document.getElementById('gojoDomainBtn'),
      bloatHudWrap: document.getElementById('bloatHudWrap'),
      bloatFill: document.getElementById('bloatFill'),
      bloatText: document.getElementById('bloatText'),
      scoreFill: document.getElementById('scoreFill'),
      scoreText: document.getElementById('scoreText'),
      levelFill: document.getElementById('levelFill'),
      levelText: document.getElementById('levelText'),
      hudModePill: document.getElementById('hudModePill'),
      hudFps: document.getElementById('hudFps'),
    };

    // Cached upgrade card items for smooth continuous rotation
    this.upgradeSig = '';
    this.upgradePreviews = [];
    this.statRows = [];
    this.lastStatSig = '';
    this.lastKillFeedSig = '';
    this.treeView = new ClassTreeView(engine, this);

    this.restorePrefs();
    this.buildStatBars();
    this.bindEvents();
    this.syncThemeUI();
    this.syncSoundUI();
    this.syncOnlineTitleUI();
  }

  attachAdmin(adminPanel) {
    this.adminPanel = adminPanel;
  }

  attachCustomBuilder(builder) {
    this.customBuilder = builder;
  }

  attachNet(net) {
    this.net = net;
    if (!net) return;
    net.onStatusChange = (st) => this.syncOnlineHud(st);
    net.onGuestDeath = (summary) => this.showDeath(summary);
    net.onToast = (text, style) => this.pushToast(text, style);
    net.onModeSync = (modeId) => {
      const m = GAME_MODES[modeId];
      if (m && this.el.hudModePill) {
        this.el.hudModePill.textContent = m.label.toUpperCase();
      }
    };
  }

  restorePrefs() {
    try {
      const savedNick = localStorage.getItem('liep_nick');
      if (savedNick) this.el.nickInput.value = savedNick;
      const savedTheme = localStorage.getItem('liep_theme');
      if (savedTheme === 'dark' || savedTheme === 'classic') {
        this.renderer.themeName = savedTheme;
      }
      const savedOnline = localStorage.getItem('liep_online');
      if (savedOnline === '0') this.onlineEnabled = false;
    } catch {
      // Ignore storage failures in restricted contexts
    }

    // Parse direct invite links (?mode=sandbox&room=A7K2)
    try {
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get('mode');
      const urlRoom = params.get('room');
      if (urlMode && GAME_MODES[urlMode]) {
        this.selectMode(urlMode);
      }
      if (urlRoom) {
        const clean = sanitizeRoomCode(urlRoom);
        if (clean && this.el.roomCodeInput) {
          this.el.roomCodeInput.value = clean;
          this.onlineEnabled = true;
        }
      }
    } catch {
      // Ignore URL parse issues
    }
  }

  setOnlineMode(enabled) {
    this.onlineEnabled = !!enabled;
    try { localStorage.setItem('liep_online', this.onlineEnabled ? '1' : '0'); } catch {}
    this.syncOnlineTitleUI();
  }

  syncOnlineTitleUI() {
    if (this.el.netOnlineBtn) this.el.netOnlineBtn.classList.toggle('is-active', this.onlineEnabled);
    if (this.el.netSoloBtn) this.el.netSoloBtn.classList.toggle('is-active', !this.onlineEnabled);
    if (this.el.roomControls) this.el.roomControls.hidden = !this.onlineEnabled;
    if (this.el.onlineHint) this.el.onlineHint.hidden = !this.onlineEnabled;
  }

  syncOnlineHud(status) {
    if (!this.el.hudOnlineChip || !this.el.hudOnlineText) return;
    if (!status || !status.online) {
      this.el.hudOnlineChip.hidden = true;
      return;
    }
    this.el.hudOnlineChip.hidden = false;
    const roleTag = status.role === 'host' ? 'HOST' : 'LIVE';
    const hasPing = status.role === 'guest' && typeof status.pingMs === 'number';
    const netTag = hasPing
      ? `${status.pingMs}ms`
      : status.rtcReady
      ? `WebRTC${status.role === 'host' && status.playerCount > 1 ? ` · ${status.tickHz}Hz` : ''}`
      : status.rtcConnecting
      ? 'Connecting...'
      : 'LAN';
    this.el.hudOnlineText.textContent = `${roleTag} · ${status.playerCount}P · ${status.roomLabel} · ${netTag}`;
    this.el.hudOnlineChip.classList.toggle('is-connecting', !status.rtcReady && !!status.rtcConnecting);
    this.el.hudOnlineChip.classList.toggle('is-lan', !status.rtcReady && !status.rtcConnecting);
    this.el.hudOnlineChip.classList.toggle('is-ping-med', hasPing && status.pingMs >= 75 && status.pingMs < 150);
    this.el.hudOnlineChip.classList.toggle('is-ping-high', hasPing && status.pingMs >= 150);
    const pingNote = hasPing ? ` · ${status.pingMs}ms ping` : ` · ${status.tickHz || 30}Hz delta sync`;
    this.el.hudOnlineChip.title = `Online (${status.transport}${pingNote}) — ${status.playerCount} player(s) in ${status.roomLabel}. Click to copy invite link!`;
  }

  buildShareUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', this.selectedMode || this.engine.mode.id);
    const code = sanitizeRoomCode(this.el.roomCodeInput?.value || this.net?.roomCode || '');
    if (code) url.searchParams.set('room', code);
    else url.searchParams.delete('room');
    return url.toString();
  }

  copyInviteLink(btnEl = null) {
    const shareUrl = this.net?.isOnline() ? this.net.getInviteUrl() : this.buildShareUrl();
    const done = () => {
      if (btnEl) {
        const prev = btnEl.textContent;
        btnEl.textContent = 'Copied!';
        setTimeout(() => { btnEl.textContent = prev; }, 1400);
      }
      this.pushToast(`Invite link copied! Share it so friends join your arena.`, 'is-online');
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).then(done).catch(() => {
        this.pushToast(`Share link: ${shareUrl}`, 'is-online');
      });
    } else {
      this.pushToast(`Share link: ${shareUrl}`, 'is-online');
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

    // Online / Solo toggle + Room code helpers
    this.el.netOnlineBtn?.addEventListener('click', () => this.setOnlineMode(true));
    this.el.netSoloBtn?.addEventListener('click', () => this.setOnlineMode(false));
    this.el.roomCodeInput?.addEventListener('input', () => {
      const clean = sanitizeRoomCode(this.el.roomCodeInput.value);
      if (this.el.roomCodeInput.value !== clean) this.el.roomCodeInput.value = clean;
    });
    this.el.roomCodeInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.startGame();
      }
    });
    this.el.roomGenBtn?.addEventListener('click', () => {
      if (this.el.roomCodeInput) {
        this.el.roomCodeInput.value = generateRoomCode();
        this.setOnlineMode(true);
      }
    });
    this.el.roomCopyBtn?.addEventListener('click', () => {
      if (this.el.roomCodeInput && !this.el.roomCodeInput.value.trim()) {
        this.el.roomCodeInput.value = generateRoomCode();
      }
      this.copyInviteLink(this.el.roomCopyBtn);
    });
    this.el.hudOnlineChip?.addEventListener('click', () => {
      this.copyInviteLink(null);
    });

    // Play / Respawn / Menu
    this.el.playBtn.addEventListener('click', () => this.startGame());
    this.el.nickInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.startGame();
      }
    });

    const doRespawn = () => {
      sfx.ensure();
      this.engine.stopSpectating();
      if (this.el.spectateBar) this.el.spectateBar.hidden = true;
      this.el.deathOverlay.hidden = true;
      this.el.gameHud.hidden = false;
      if (this.engine.mode.royale && !this.net?.isGuest()) {
        this.engine.initArena('royale', true);
      } else {
        const startLv = Math.max(1, Math.floor(this.engine.lastDeathLevel / 2));
        if (this.net?.isGuest()) {
          this.net.sendAction('respawn', {
            nick: this.engine.playerNick || this.el.nickInput.value.trim() || 'Player',
            startLevel: startLv,
          });
        } else {
          this.engine.spawnPlayer(this.engine.playerNick, startLv);
        }
      }
      this.updateHud();
    };
    const goMenu = () => {
      this.engine.stopSpectating();
      if (this.el.spectateBar) this.el.spectateBar.hidden = true;
      if (this.net?.isOnline()) {
        this.net.leave();
        this.engine.initArena(this.selectedMode, false);
      }
      this.el.deathOverlay.hidden = true;
      this.el.gameHud.hidden = true;
      this.el.titleOverlay.hidden = false;
      this.el.nickInput.focus();
    };

    this.el.respawnBtn.addEventListener('click', doRespawn);
    this.el.menuBtn.addEventListener('click', goMenu);
    this.el.spectateRespawnBtn?.addEventListener('click', doRespawn);
    this.el.spectateMenuBtn?.addEventListener('click', goMenu);
    this.el.spectateKillerBtn?.addEventListener('click', () => {
      const target = this.engine.startSpectating(this._lastKillerId);
      if (!target) {
        this.pushToast('No live tanks left to spectate!');
        return;
      }
      this.el.deathOverlay.hidden = true;
      this.el.gameHud.hidden = true;
      if (this.el.spectateBar) this.el.spectateBar.hidden = false;
      this.updateSpectateBar();
    });
    this.el.spectateNextBtn?.addEventListener('click', () => {
      this.engine.cycleSpectateTarget();
      this.updateSpectateBar();
    });

    // Custom Tank Workshop & Profile / Achievements / Cosmetics buttons
    const openCustom = () => { if (this.customBuilder) this.customBuilder.open(); };
    const openProfile = () => { progression.open(); };
    this.el.titleCustomBtn?.addEventListener('click', openCustom);
    this.el.hudCustomBtn?.addEventListener('click', openCustom);
    this.el.titleProfileBtn?.addEventListener('click', openProfile);
    this.el.hudProfileBtn?.addEventListener('click', openProfile);
    this.el.deathProfileBtn?.addEventListener('click', openProfile);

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
    this.el.hudAnchorBtn?.addEventListener('click', () => {
      const p = this.engine.player;
      if (!p || !p.alive || !TANKS[p.classId]?.smol) return;
      if (this.net?.isGuest()) {
        p.smolAnchorVisible = p.smolAnchorVisible === false;
        this.net.sendAction('toggleAnchor');
      } else {
        this.engine.toggleSmolAnchor(p);
      }
      this.syncQuickChips();
    });
    this.el.hudAdminBtn.addEventListener('click', () => {
      if (this.adminPanel) this.adminPanel.toggle();
    });

    // Clickable Gojo (JJK) Technique HUD buttons
    this.el.gojoRedBtn?.addEventListener('click', () => {
      const p = this.engine.player;
      if (!p || !p.alive || !TANKS[p.classId]?.gojo) return;
      sfx.ensure();
      if (!this.net?.isGuest()) this.engine.fireGojoRed(p);
      this.updateGojoHud();
    });
    this.el.gojoPurpleBtn?.addEventListener('click', () => {
      const p = this.engine.player;
      if (!p || !p.alive || !TANKS[p.classId]?.gojo) return;
      sfx.ensure();
      if (this.net?.isGuest()) this.net.sendAction('gojoPurple');
      else this.engine.triggerGojoPurple(p);
      this.updateGojoHud();
    });
    this.el.gojoDomainBtn?.addEventListener('click', () => {
      const p = this.engine.player;
      if (!p || !p.alive || !TANKS[p.classId]?.gojo) return;
      sfx.ensure();
      if (this.net?.isGuest()) this.net.sendAction('gojoDomain');
      else this.engine.triggerGojoDomain(p);
      this.updateGojoHud();
    });

    // Upgrade Ignore button (skip Lv 15 -> Lv 20 Scavenger/Brawler -> Lv 25 Smol!)
    this.el.ignoreUpgradeBtn.addEventListener('click', () => {
      const p = this.engine.player;
      if (!p || !p.alive) return;
      if (this.net?.isGuest()) {
        this.net.sendAction('ignoreUpgrade');
        if (p.classId === 'tank' && p.ignoredTier < 2) {
          this.pushToast('Lv 15 upgrades skipped — reach Lv 20 for Scavenger / Brawler, or Lv 25 for Smol!');
        } else if (p.classId === 'tank' && p.ignoredTier === 2) {
          this.pushToast('Lv 20 upgrades skipped — reach Lv 25 as Basic Tank to unlock Smol!');
        }
        return;
      }
      const avail = getAvailableUpgrades(p.classId, p.level, p.ignoredTier);
      const firstDef = avail.length ? TANKS[avail[0]] : null;
      const curDef = TANKS[p.classId];
      const tierLv = typeof firstDef?.tier === 'number' ? TIER_LEVELS[firstDef.tier] : null;
      const nextTier = firstDef?.adminOnly
        ? (firstDef.adminStage || ((curDef?.adminStage || 1) + 1))
        : typeof firstDef?.tier === 'number'
        ? ((firstDef.unlockLevel && tierLv && firstDef.unlockLevel < tierLv && p.level < tierLv) ? (firstDef.tier - 0.5) : firstDef.tier)
        : (typeof curDef?.tier === 'number' ? curDef.tier + 1 : 99);
      p.ignoredTier = p.classId === 'tank'
        ? Math.max(nextTier, p.ignoredTier + 1)
        : Math.max(nextTier, p.ignoredTier);
      this.upgradeSig = '';
      this.updateUpgrades();
      if (p.classId === 'tank' && p.ignoredTier === 2) {
        this.pushToast('Lv 15 upgrades skipped — reach Lv 20 for Scavenger / Brawler, or Lv 25 for Smol!');
      } else if (p.classId === 'tank' && p.ignoredTier === 3) {
        this.pushToast('Lv 20 upgrades skipped — reach Lv 25 as Basic Tank to unlock Smol!');
      }
    });

    // Class Tree Modal (Y)
    this.el.titleTreeBtn.addEventListener('click', () => this.toggleTreeModal(true));
    this.el.hudTreeBtn.addEventListener('click', () => this.toggleTreeModal());
  }

  selectMode(modeId) {
    const mode = GAME_MODES[modeId];
    if (!mode) return;
    this.selectedMode = modeId;
    for (const btn of this.el.modeStrip.querySelectorAll('.mode-btn')) {
      btn.classList.toggle('is-active', btn.dataset.mode === modeId);
    }
    if (this.el.modeDesc) this.el.modeDesc.textContent = mode.desc;
    this.engine.initArena(modeId, false);
    this.el.hudModePill.textContent = mode.label.toUpperCase();
    if (this.adminPanel) this.adminPanel.syncFromEngine();
  }

  startGame(startLevel = 1) {
    sfx.ensure();
    const rawNick = this.el.nickInput.value.trim();
    const nick = rawNick || 'Player';
    try { localStorage.setItem('liep_nick', rawNick); } catch {}
    this.engine.playerNick = nick;

    this.el.titleOverlay.hidden = true;
    this.el.deathOverlay.hidden = true;
    this.el.gameHud.hidden = false;
    this.el.nickInput.blur();

    if (this.net?.isOnline()) {
      this.net.leave(true);
    }

    if (this.engine.mode.id !== this.selectedMode || this.engine._remoteLeaderboard) {
      this.engine.initArena(this.selectedMode, false);
    }
    this.engine.spawnPlayer(nick, startLevel);
    this.el.hudModePill.textContent = this.engine.mode.label.toUpperCase();
    this.upgradeSig = '';
    this.lastStatSig = '';

    if (this.onlineEnabled && this.net) {
      const code = sanitizeRoomCode(this.el.roomCodeInput?.value || '');
      this.net.join(this.selectedMode, code, nick, startLevel);
      this.syncOnlineHud(this.net.getStatus());
    } else {
      this.syncOnlineHud(null);
    }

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
    if (this.el.hudAnchorBtn) {
      const p = this.engine.player;
      const isSmol = !!(p && p.alive && TANKS[p.classId]?.smol);
      this.el.hudAnchorBtn.hidden = !isSmol;
      if (isSmol) {
        this.el.hudAnchorBtn.classList.toggle('is-on', p.smolAnchorVisible !== false);
      }
    }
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

  showStreakBanner({ title, sub = '', color = '#facc15' }) {
    const el = this.el.streakAnnouncer;
    if (!el) return;
    this.el.streakTitle.textContent = title;
    this.el.streakTitle.style.color = color;
    this.el.streakSub.textContent = sub;
    el.hidden = false;
    el.classList.remove('is-pop');
    void el.offsetWidth;
    el.classList.add('is-pop');
    if (this._streakTimeout) clearTimeout(this._streakTimeout);
    this._streakTimeout = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  updateSpectateBar() {
    if (!this.el.spectateBar || this.el.spectateBar.hidden) return;
    const t = this.engine.getSpectateTarget();
    if (!t) {
      this.el.spectateLabel.textContent = 'Spectating: Arena';
      return;
    }
    const def = TANKS[t.classId] || TANKS.tank;
    this.el.spectateLabel.textContent = `Spectating: ${t.name} (Lv. ${t.level} ${def.name})`;
  }

  showDeath(summary) {
    tooltip.hide();
    this.engine.stopSpectating();
    if (this.el.spectateBar) this.el.spectateBar.hidden = true;
    this.el.gameHud.hidden = true;
    this.el.deathOverlay.hidden = false;

    const isWin = !!summary.isVictory;
    this.el.deathCard?.classList.toggle('is-victory', isWin);
    this._lastKillerId = summary.killerId || null;

    // Record Personal Bests & detect any new records!
    const newRecords = progression.handleEvent('runEnd', summary) || [];

    if (isWin) {
      this.el.deathKillerLine.textContent = `♛ VICTORY ROYALE — #1 / ${summary.totalEntrants || 32} LAST TANK STANDING!`;
      this.el.deathClassTitle.textContent = `Champion: Lv. ${summary.level} ${summary.className}`;
    } else if (summary.isRoyale && summary.placement) {
      this.el.deathKillerLine.textContent = `Placed #${summary.placement} / ${summary.totalEntrants || 32} · Destroyed by ${summary.killer}`;
      this.el.deathClassTitle.textContent = `Lv. ${summary.level} ${summary.className}`;
    } else {
      this.el.deathKillerLine.textContent = `Destroyed by ${summary.killer}`;
      this.el.deathClassTitle.textContent = `Lv. ${summary.level} ${summary.className}`;
    }

    // Render Killer Tank (or Champion Tank) live vector preview!
    if (this.el.deathPreviewCanvas && this.el.deathPreviewWrap) {
      const previewId = summary.killerClassId && TANKS[summary.killerClassId] ? summary.killerClassId : null;
      if (previewId) {
        this.el.deathPreviewWrap.hidden = false;
        renderTankPreview(this.el.deathPreviewCanvas, previewId, -0.5, summary.killerColor || '#f14e54');
        if (this.el.deathKillerBadge) {
          this.el.deathKillerBadge.textContent = isWin
            ? `♛ Lv.${summary.level}`
            : (summary.killerLevel ? `Lv.${summary.killerLevel} ${summary.killerClassName || ''}` : (summary.killerClassName || ''));
        }
      } else {
        this.el.deathPreviewWrap.hidden = true;
      }
    }

    // Highlight Best Streak + New Personal Best badges
    if (this.el.deathBadgesRow) {
      const badges = [];
      if ((summary.bestStreak || 0) >= 2) badges.push(`<span class="dbadge dbadge--streak">⚡ ${summary.bestStreak} Streak</span>`);
      if (newRecords.includes('score')) badges.push('<span class="dbadge dbadge--best">★ NEW BEST SCORE</span>');
      if (newRecords.includes('kills') && (summary.kills || 0) > 0) badges.push('<span class="dbadge dbadge--best">★ NEW BEST KILLS</span>');
      if (newRecords.includes('time') && (summary.survivedSec || 0) >= 30) badges.push('<span class="dbadge dbadge--best">★ LONGEST RUN</span>');
      this.el.deathBadgesRow.innerHTML = badges.join('');
    }

    this.el.deathScore.textContent = (summary.score || 0).toLocaleString();
    this.el.deathLevel.textContent = String(summary.level || 1);
    this.el.deathKills.textContent = String(summary.kills || 0);
    if (this.el.deathShapes) this.el.deathShapes.textContent = String(summary.shapes || 0);
    if (this.el.deathDamage) this.el.deathDamage.textContent = formatScore(summary.damageDealt || 0);
    this.el.deathTime.textContent = formatDuration(summary.survivedSec);

    // Spectate Killer button (shown when a living rival tank exists!)
    if (this.el.spectateKillerBtn) {
      const hasAliveRival = !isWin && this.engine.tanks.some((t) => t.alive && t !== this.engine.player);
      this.el.spectateKillerBtn.hidden = !hasAliveRival;
      this.el.spectateKillerBtn.textContent = summary.killerId ? '👁 Spectate Killer' : '👁 Spectate Arena';
    }

    if (summary.isRoyale) {
      this.el.respawnBtn.textContent = 'Play New Royale';
      this.el.deathRespawnNote.textContent = isWin
        ? 'You conquered the Battle Royale! Click Play New Royale to defend your crown.'
        : 'Battle Royale has no respawns — spectate the endgame or launch a fresh match!';
    } else {
      this.el.respawnBtn.textContent = 'Continue';
      const nextLv = Math.max(1, Math.floor((summary.level || 1) / 2));
      this.el.deathRespawnNote.textContent = nextLv > 1
        ? `You will respawn at Level ${nextLv} (half your previous level).`
        : 'Click Continue to jump right back into the arena.';
    }
  }

  // ==================== CORE STAT BARS (9 STANDARD / 6 SCAVENGER) + CLASS SPECIAL BAR [0] ====================
  buildStatBars() {
    this.el.statBars.innerHTML = '';

    // Hold-to-upgrade helper: pressing & holding any '+' button immediately upgrades once, then rapidly repeats until released or capped!
    const bindHoldRepeat = (btn, stepFn) => {
      let delayTimer = null;
      let repeatTimer = null;
      let suppressNextClick = false;
      const stopHold = () => {
        if (delayTimer !== null) { clearTimeout(delayTimer); delayTimer = null; }
        if (repeatTimer !== null) { clearInterval(repeatTimer); repeatTimer = null; }
        window.removeEventListener('pointerup', stopHold);
        window.removeEventListener('pointercancel', stopHold);
        window.removeEventListener('blur', stopHold);
      };
      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (btn.disabled) return;
        e.preventDefault();
        e.stopPropagation();
        stopHold();
        suppressNextClick = true;
        stepFn();
        window.addEventListener('pointerup', stopHold);
        window.addEventListener('pointercancel', stopHold);
        window.addEventListener('blur', stopHold);
        delayTimer = setTimeout(() => {
          delayTimer = null;
          if (btn.disabled) { stopHold(); return; }
          repeatTimer = setInterval(() => {
            if (btn.disabled) { stopHold(); return; }
            stepFn();
          }, 72);
        }, 220);
      });
      btn.addEventListener('pointerleave', stopHold);
      btn.addEventListener('click', (e) => {
        if (suppressNextClick) {
          suppressNextClick = false;
          e.preventDefault();
          return;
        }
        stepFn();
      });
    };

    this.statRows = ALL_STAT_DEFS.map((stat, idx) => {
      const item = { stat, hotkey: idx + 1, row: null, keyEl: null, segs: null, plus: null, segCount: 0 };
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.style.setProperty('--sc', stat.color);

      const keyEl = document.createElement('span');
      keyEl.className = 'stat-key';
      keyEl.textContent = String(item.hotkey);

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
      bindHoldRepeat(plus, () => {
        const p = this.engine.player;
        if (p && p.alive) {
          if (this.net?.isGuest()) {
            this.net.sendAction('spendStat', { statKey: stat.key });
          } else {
            this.engine.spendStatPoint(p, stat.key);
          }
          if (tooltip.activeAnchor === row) {
            tooltip.showStat(row, stat, item.hotkey, p, this.engine);
          }
        }
      });

      row.addEventListener('mouseenter', () => {
        const p = this.engine.player;
        if (p && p.alive) tooltip.showStat(row, stat, item.hotkey, p, this.engine);
      });
      row.addEventListener('mouseleave', () => {
        if (tooltip.activeAnchor === row) tooltip.hide();
      });

      row.append(keyEl, segs, lbl, plus);
      this.el.statBars.appendChild(row);
      item.row = row;
      item.keyEl = keyEl;
      item.segs = segs;
      item.plus = plus;
      return item;
    });

    // Dedicated Path-Specific Special Stat bar ([0], costs 2 or 4 skill points per pip, max 5!)
    const sRow = document.createElement('div');
    sRow.className = 'stat-row stat-row--special';
    sRow.id = 'specialStatRow';
    sRow.hidden = true;

    const sKey = document.createElement('span');
    sKey.className = 'stat-key';
    sKey.textContent = '0';

    const sSegs = document.createElement('div');
    sSegs.className = 'stat-segs';

    const sLbl = document.createElement('span');
    sLbl.className = 'stat-label';
    sLbl.textContent = 'Special';

    const sCost = document.createElement('span');
    sCost.className = 'stat-cost-tag';
    sCost.textContent = `${SPECIAL_STAT_COST}pt`;

    const sPlus = document.createElement('button');
    sPlus.type = 'button';
    sPlus.className = 'stat-plus';
    sPlus.textContent = '+';
    sPlus.setAttribute('aria-label', 'Upgrade Path Special Stat (costs 2 skill points)');
    bindHoldRepeat(sPlus, () => {
      const p = this.engine.player;
      if (p && p.alive) {
        if (this.net?.isGuest()) {
          this.net.sendAction('spendSpecial');
        } else {
          this.engine.spendSpecialPoint(p);
        }
        const spDef = p.specialKey ? SPECIAL_STAT_DEFS[p.specialKey] : null;
        if (spDef && tooltip.activeAnchor === sRow) {
          tooltip.showSpecialStat(sRow, spDef, p, this.engine);
        }
      }
    });

    sRow.addEventListener('mouseenter', () => {
      const p = this.engine.player;
      const spDef = p && p.alive && p.specialKey ? SPECIAL_STAT_DEFS[p.specialKey] : null;
      if (spDef) tooltip.showSpecialStat(sRow, spDef, p, this.engine);
    });
    sRow.addEventListener('mouseleave', () => {
      if (tooltip.activeAnchor === sRow) tooltip.hide();
    });

    sRow.append(sKey, sSegs, sLbl, sCost, sPlus);
    this.el.statBars.appendChild(sRow);
    this.specialRow = { row: sRow, segs: sSegs, lbl: sLbl, cost: sCost, plus: sPlus, segCount: 0 };
  }

  updateStats() {
    const p = this.engine.player;
    if (!p || !p.alive) return;
    const def = TANKS[p.classId] || TANKS.tank;
    const cap = this.engine.getStatCap(p);
    const spCap = this.engine.getSpecialCap(p);
    const isOc = this.engine.admin.overclock;
    const baseCap = (def.smasher || def.cap12) ? 12 : 8;
    const sig = `${cap}|${spCap}|${p.skillPoints}|${p.level >= SKILL_CAP_LEVEL ? 1 : 0}|${isOc ? 1 : 0}|${def.smasher ? 1 : 0}|${def.scavenger ? 1 : 0}|${p.specialKey || ''}:${p.specialLevel || 0}|${ALL_STAT_DEFS.map((s) => p.stats[s.key] || 0).join(',')}`;
    if (sig === this.lastStatSig) return;
    this.lastStatSig = sig;

    if (isOc) {
      this.el.statPointsBadge.hidden = false;
      this.el.statPointsBadge.textContent = p.skillPoints > 0 ? `x${p.skillPoints} · OC` : '∞ OC';
    } else if (p.skillPoints > 0) {
      this.el.statPointsBadge.hidden = false;
      this.el.statPointsBadge.textContent = p.level >= SKILL_CAP_LEVEL ? `x${p.skillPoints} (Lv 80 Cap)` : `x${p.skillPoints}`;
    } else {
      this.el.statPointsBadge.hidden = true;
    }

    const canSpendAny = p.skillPoints > 0 || isOc;
    let visibleIdx = 0;
    for (let idx = 0; idx < this.statRows.length; idx++) {
      const item = this.statRows[idx];
      const key = item.stat.key;
      const hidden = def.scavenger
        ? SCAVENGER_BLOCKED_STATS.has(key)
        : (SCAVENGER_ONLY_STATS.has(key) || !!(def.smasher && SMASHER_BLOCKED_STATS.has(key)));
      item.row.hidden = hidden;
      if (hidden) continue;

      visibleIdx++;
      const hk = def.scavenger ? visibleIdx : (idx + 1);
      item.hotkey = hk;
      item.keyEl.textContent = String(hk);

      // Rebuild segment divs only when cap changes (8 -> 12 -> 15)
      if (item.segCount !== cap) {
        item.segs.innerHTML = '';
        for (let i = 0; i < cap; i++) {
          const seg = document.createElement('div');
          seg.className = 'stat-seg';
          item.segs.appendChild(seg);
        }
        item.segCount = cap;
      }

      const val = p.stats[key] || 0;
      const children = item.segs.children;
      for (let i = 0; i < children.length; i++) {
        const filled = i < val;
        children[i].classList.toggle('is-filled', filled);
        children[i].classList.toggle('is-overclock', filled && i >= baseCap);
      }

      item.plus.disabled = !canSpendAny || val >= cap;
      if (tooltip.activeAnchor === item.row) {
        tooltip.showStat(item.row, item.stat, item.hotkey, p, this.engine);
      }
    }

    // Update Path-Specific Special Stat bar ([0], costs 2 or 4 skill points per pip depending on class!)
    const sr = this.specialRow;
    const spDef = p.specialKey ? SPECIAL_STAT_DEFS[p.specialKey] : null;
    if (!spDef) {
      sr.row.hidden = true;
      if (tooltip.activeAnchor === sr.row) tooltip.hide();
    } else {
      const spCost = getSpecialStatCost(p.specialKey);
      sr.row.hidden = false;
      sr.row.style.setProperty('--sc', spDef.color);
      sr.lbl.textContent = `★ ${spDef.label}`;
      sr.cost.textContent = isOc ? 'FREE' : `${spCost}pt`;
      sr.plus.setAttribute('aria-label', `Upgrade ${spDef.label} (costs ${spCost} skill points)`);

      if (sr.segCount !== spCap) {
        sr.segs.innerHTML = '';
        for (let i = 0; i < spCap; i++) {
          const seg = document.createElement('div');
          seg.className = 'stat-seg';
          sr.segs.appendChild(seg);
        }
        sr.segCount = spCap;
      }

      const sVal = p.specialLevel || 0;
      const baseSpecialCap = spDef.maxLevel || 5;
      const kids = sr.segs.children;
      for (let i = 0; i < kids.length; i++) {
        const filled = i < sVal;
        kids[i].classList.toggle('is-filled', filled);
        kids[i].classList.toggle('is-overclock', filled && i >= baseSpecialCap);
      }

      const canAffordSpecial = isOc || p.skillPoints >= spCost;
      sr.plus.disabled = !canAffordSpecial || sVal >= spCap;
      if (tooltip.activeAnchor === sr.row) {
        tooltip.showSpecialStat(sr.row, spDef, p, this.engine);
      }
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
        this.el.upgradeGrid.innerHTML = '';
        if (tooltip.activeAnchor && tooltip.activeAnchor.classList?.contains('upg-card')) {
          tooltip.hide();
        }
      }
      return;
    }

    this.el.upgradeBox.hidden = false;
    const sig = `${p.classId}:${avail.join(',')}:${p.color}:${p.ignoredTier}`;
    if (sig === this.upgradeSig) return;
    this.upgradeSig = sig;
    this.upgradePreviews = [];
    this.el.upgradeGrid.innerHTML = '';

    const firstDef = TANKS[avail[0]];
    const tierNum = firstDef?.tier;
    const isAdminPath = !!firstDef?.adminOnly;
    const isLv25Only = avail.every((cid) => TANKS[cid]?.unlockLevel === 25);
    const isLv20Only = avail.every((cid) => TANKS[cid]?.unlockLevel === 20);
    const isShotgunOnly = avail.length === 1 && !!TANKS[avail[0]]?.shotgun && TANKS[avail[0]]?.unlockLevel === 20;
    const isLv35Smol = avail.every((cid) => TANKS[cid]?.unlockLevel === 35 && TANKS[cid]?.smol);
    const isLv50Smol = avail.every((cid) => TANKS[cid]?.unlockLevel === 50 && TANKS[cid]?.smol);
    const isFinalMegaship = avail.length === 1 && (!!TANKS[avail[0]]?.megaship || !!TANKS[avail[0]]?.convergeBoss);
    this.el.upgradeTitle.textContent = isAdminPath
      ? (firstDef.adminStage === 20
        ? '★ Stage 20 Godhead (Lv 200)'
        : `★ Admin Stage ${firstDef.adminStage}/20 (Lv ${firstDef.unlockLevel || 1})`)
      : isFinalMegaship
      ? 'Final Megaship (Lv 200)'
      : tierNum === 10
      ? 'Final Megaship (Lv 200)'
      : tierNum === 9
      ? 'Titan Tier (Lv 175)'
      : tierNum === 8
      ? 'Sovereign Tier (Lv 150)'
      : tierNum === 7
      ? 'Mythic Tier (Lv 125)'
      : tierNum === 6
      ? 'Ascended (Lv 90)'
      : tierNum === 5
      ? 'Apex Evolution (Lv 60)'
      : isShotgunOnly
      ? 'Shotgun (Lv 20)'
      : isLv50Smol
      ? 'Smol Tier 4 (Lv 50)'
      : isLv35Smol
      ? 'Smol Evolutions (Lv 35)'
      : isLv25Only
      ? 'Lv 25 Path Choice'
      : isLv20Only
      ? 'Lv 20 Path Choice'
      : 'Upgrades';
    this.el.ignoreUpgradeBtn.textContent = (p.classId === 'tank' && p.ignoredTier < 2)
      ? 'Skip → Lv 20'
      : (p.classId === 'tank' && p.ignoredTier === 2)
      ? 'Skip → Lv 25'
      : 'Ignore';

    avail.forEach((id, idx) => {
      const def = TANKS[id];
      if (!def) return;
      const cardColor = def.adminOnly
        ? (def.bodyColor || '#facc15')
        : UPGRADE_CARD_COLORS[idx % UPGRADE_CARD_COLORS.length];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `upg-card${def.adminOnly ? ' is-secret-admin' : ''}`;
      btn.style.setProperty('--uc', cardColor);

      const cv = document.createElement('canvas');
      cv.width = 120;
      cv.height = 120;

      const nameEl = document.createElement('span');
      nameEl.className = 'upg-card-name';
      nameEl.textContent = def.name;
      if (def.name.length >= 14) nameEl.style.fontSize = '10.5px';

      btn.append(cv, nameEl);

      if (def.adminOnly) {
        const tag = document.createElement('span');
        tag.className = `upg-tier-tag ${def.adminStage >= 16 ? 'upg-tier-tag--mythic' : ''}`;
        tag.textContent = def.adminStage === 20 ? 'S20 GODHEAD' : `ADMIN S${def.adminStage}`;
        btn.appendChild(tag);
      } else if (def.megaship || def.convergeBoss || def.tier === 10) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag upg-tier-tag--mythic';
        tag.textContent = 'MEGASHIP';
        btn.appendChild(tag);
      } else if (def.tier === 9) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag upg-tier-tag--mythic';
        tag.textContent = 'T9 TITAN';
        btn.appendChild(tag);
      } else if (def.tier === 8) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag upg-tier-tag--mythic';
        tag.textContent = 'T8';
        btn.appendChild(tag);
      } else if (def.tier === 7) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag upg-tier-tag--mythic';
        tag.textContent = 'MYTHIC';
        btn.appendChild(tag);
      } else if (def.tier === 6) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag upg-tier-tag--mythic';
        tag.textContent = 'T6';
        btn.appendChild(tag);
      } else if (def.tier === 5) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'APEX';
        btn.appendChild(tag);
      } else if (def.unlockLevel === 50) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'LV 50';
        btn.appendChild(tag);
      } else if (def.unlockLevel === 35) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'LV 35';
        btn.appendChild(tag);
      } else if (def.unlockLevel === 25) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'LV 25';
        btn.appendChild(tag);
      } else if (def.unlockLevel === 20) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'LV 20';
        btn.appendChild(tag);
      } else if (def.branch && def.branch.includes('Liep')) {
        const tag = document.createElement('span');
        tag.className = 'upg-tier-tag';
        tag.textContent = 'NEW';
        btn.appendChild(tag);
      }

      btn.addEventListener('mouseenter', () => {
        tooltip.showTank(btn, id, {
          accent: cardColor,
          prefer: 'right',
          anchorXEl: this.el.upgradeGrid,
          showPreview: true,
          currentPlayer: this.engine.player,
          contextHint: 'Click to evolve into this class',
        });
      });
      btn.addEventListener('mouseleave', () => {
        if (tooltip.activeAnchor === btn) tooltip.hide();
      });
      btn.addEventListener('click', () => {
        tooltip.hide();
        if (this.engine.player && this.engine.player.alive) {
          if (this.net?.isGuest()) {
            this.net.sendAction('upgradeClass', { classId: id });
          } else {
            this.engine.setTankClass(this.engine.player, id);
          }
          this.pushToast(`Upgraded to ${def.name}!`, (def.adminOnly || def.tier >= 5) ? 'is-apex' : '');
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

  updateGojoHud() {
    const hud = this.el.gojoHud;
    if (!hud) return;
    const p = this.engine.player;
    const isGojo = !!(p && p.alive && TANKS[p.classId]?.gojo);
    if (!isGojo) {
      if (!hud.hidden) hud.hidden = true;
      return;
    }
    if (hud.hidden) hud.hidden = false;

    const redBtn = this.el.gojoRedBtn;
    if (redBtn) {
      const rCd = p.gojoRedCd || 0;
      redBtn.classList.toggle('is-cd', rCd > 0.05);
      const html = rCd > 0.05 ? `Red ${rCd.toFixed(1)}s` : 'Red <kbd>RMB</kbd>';
      if (redBtn._lastHtml !== html) { redBtn._lastHtml = html; redBtn.innerHTML = html; }
    }

    const pBtn = this.el.gojoPurpleBtn;
    if (pBtn) {
      const pChg = p.gojoPurpleCharge || 0;
      const pCd = p.gojoPurpleCd || 0;
      pBtn.classList.toggle('is-cd', pCd > 0.05 && pChg <= 0);
      const html = pChg > 0 ? 'FUSING...' : (pCd > 0.05 ? `Purple ${pCd.toFixed(1)}s` : 'Purple <kbd>F</kbd>');
      if (pBtn._lastHtml !== html) { pBtn._lastHtml = html; pBtn.innerHTML = html; }
    }

    const dBtn = this.el.gojoDomainBtn;
    if (dBtn) {
      const active = !!p.gojoDomainActive;
      dBtn.classList.toggle('is-active', active);
      const html = active
        ? `∞ VOID ${(p.gojoDomainTimer || 0).toFixed(1)}s`
        : 'Domain <kbd>R</kbd>';
      if (dBtn._lastHtml !== html) { dBtn._lastHtml = html; dBtn.innerHTML = html; }
    }
  }

  updateBloatHud() {
    this.updateGojoHud();
    const wrap = this.el.bloatHudWrap;
    if (!wrap) return;
    const p = this.engine.player;
    const def = p && p.alive ? TANKS[p.classId] : null;
    if (def?.shotgun) {
      if (wrap.hidden) wrap.hidden = false;
      const sg = def.shotgun;
      const ratio = Math.max(0, Math.min(1, p.shotgunCharge || 0));
      const pct = Math.round(ratio * 100);
      const spChoke = p.specialKey === 'shotgunChoke' ? (p.specialLevel || 0) : 0;
      const minP = sg.minPellets ?? 1;
      const maxP = (sg.maxPellets ?? 20) + spChoke * 2;
      const estPellets = Math.max(minP, Math.min(maxP, minP + Math.floor((maxP - minP) * ratio + 0.0001)));
      const col = sg.ringColor || '#fbbf24';
      wrap.style.setProperty('--bloat-col', col);
      this.el.bloatFill.style.setProperty('--bloat-col', col);
      this.el.bloatFill.style.width = `${(ratio * 100).toFixed(1)}%`;
      wrap.classList.toggle('is-full', ratio >= 0.995);
      wrap.classList.toggle('is-empty', ratio <= 0.005);
      const slugTag = (sg.slugCore && ratio >= 0.58) ? ' + SLUG' : '';
      const pelletWord = estPellets === 1 ? 'Bullet' : 'Pellets';
      this.el.bloatText.textContent = ratio <= 0.005
        ? `Hold Click to Charge (${minP}–${maxP} Pellets · Hold Forever)`
        : ratio >= 0.995
        ? `READY 100% — Release to Blast ${maxP} Pellets${slugTag}!`
        : `Shotgun: ${pct}% (${estPellets} ${pelletWord}${slugTag})`;
      return;
    }
    if (!def?.bloated) {
      if (!wrap.hidden) wrap.hidden = true;
      return;
    }
    if (wrap.hidden) wrap.hidden = false;
    const ratio = Math.max(0, Math.min(1, p.bloatCharge || 0));
    const pct = Math.round(ratio * 100);
    const col = def.bloated.color || '#38bdf8';
    wrap.style.setProperty('--bloat-col', col);
    this.el.bloatFill.style.setProperty('--bloat-col', col);
    this.el.bloatFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    wrap.classList.toggle('is-full', ratio >= 0.98);
    wrap.classList.toggle('is-empty', ratio <= 0.01);
    this.el.bloatText.textContent = ratio >= 0.98
      ? 'PRESSURE FULL — SHOOT TO BURST!'
      : ratio <= 0.01
      ? 'Empty (Slow Fire) — Pause to Fill'
      : `Pressure: ${pct}%`;
  }

  // ==================== CORNER KILL FEED ====================
  renderKillFeed() {
    const feedEl = this.el.killFeed;
    if (!feedEl) return;
    const list = this.engine.killFeed || [];
    const sig = list.map((k) => k.id).join(',');
    if (sig === this.lastKillFeedSig) return;
    this.lastKillFeedSig = sig;

    feedEl.innerHTML = '';
    if (!list.length) return;

    const frag = document.createDocumentFragment();
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      const row = document.createElement('div');
      row.className = `kf-item${k.killerIsPlayer ? ' is-player-kill' : ''}${k.victimIsPlayer ? ' is-player-death' : ''}${(k.victimIsBoss || k.killerIsBoss) ? ' is-boss-kill' : ''}`;

      const killerEl = document.createElement('span');
      killerEl.className = 'kf-name kf-killer';
      killerEl.style.color = k.killerIsPlayer ? '#7dd3fc' : k.killerIsBoss ? '#ffe869' : (k.killerColor || '#f14e54');
      killerEl.textContent = k.killer;

      const iconEl = document.createElement('span');
      iconEl.className = 'kf-sep';
      iconEl.textContent = '⚔';

      const victimEl = document.createElement('span');
      victimEl.className = 'kf-name kf-victim';
      victimEl.style.color = k.victimIsPlayer ? '#7dd3fc' : k.victimIsBoss ? '#ffe869' : (k.victimColor || '#f14e54');
      victimEl.textContent = k.victim;

      row.append(killerEl);
      if (k.killerClass) {
        const kCls = document.createElement('span');
        kCls.className = 'kf-cls';
        kCls.textContent = `[${k.killerClass}]`;
        row.append(kCls);
      }
      row.append(iconEl, victimEl);
      if (k.victimClass) {
        const vCls = document.createElement('span');
        vCls.className = 'kf-cls';
        vCls.textContent = `[${k.victimClass}]`;
        row.append(vCls);
      }
      frag.appendChild(row);
    }
    feedEl.appendChild(frag);
  }

  updateArenaStatusHud() {
    const bar = this.el.arenaStatusBar;
    const rPill = this.el.royalePill;
    const ePill = this.el.eventPill;
    if (!bar) return;
    let any = false;

    if (this.engine.royale && rPill) {
      const r = this.engine.royale;
      any = true;
      rPill.hidden = false;
      const timerTxt = r.shrinking
        ? `STORM CLOSING (${Math.max(0, Math.ceil(r.shrinkDuration - r.shrinkElapsed))}s)`
        : `SAFE ZONE ${formatDuration(r.phaseTimer)}`;
      rPill.classList.toggle('is-closing', !!r.shrinking);
      rPill.textContent = `ALIVE ${r.aliveCount}/${r.totalEntrants} · P${r.phase} ${timerTxt}`;
    } else if (rPill) {
      rPill.hidden = true;
    }

    if (this.engine.activeEvent && ePill) {
      const ev = this.engine.activeEvent;
      any = true;
      ePill.hidden = false;
      ePill.style.setProperty('--ev-col', ev.color);
      ePill.textContent = `★ ${ev.short} · ${formatDuration(ev.timeLeft)}`;
    } else if (ePill) {
      ePill.hidden = true;
    }

    bar.hidden = !any;
  }

  // ==================== SCOREBOARD & BOTTOM BARS ====================
  updateHud() {
    const p = this.engine.player;
    this.syncQuickChips();
    this.updateBloatHud();
    this.updateArenaStatusHud();
    this.updateSpectateBar();
    this.renderKillFeed();
    if (this.el.hudModePill && this.engine.mode) {
      const mLabel = this.engine.mode.label.toUpperCase();
      if (this.el.hudModePill.textContent !== mLabel) {
        this.el.hudModePill.textContent = mLabel;
      }
    }

    if (p && p.alive) {
      const def = TANKS[p.classId] || TANKS.tank;
      const badgePrefix = progression.getBadgePrefix();
      this.el.hudPlayerName.textContent = `${badgePrefix}${p.name}`;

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
    const myBadge = progression.getBadgePrefix();
    for (const t of lb) {
      const isMe = !!(player && (t === player || t.id === player.id));
      const isOtherHuman = !isMe && !!(t.isHuman || t.isRemotePlayer);
      const row = document.createElement('div');
      row.className = `lb-row${isMe ? ' is-player' : ''}${isOtherHuman ? ' is-human-other' : ''}`;

      const fill = document.createElement('div');
      fill.className = 'lb-fill';
      const pct = Math.max(8, Math.min(100, (t.score / topScore) * 100));
      fill.style.width = `${pct.toFixed(1)}%`;
      if (this.engine.mode.teams > 0 && t.team && TEAM_COLORS[t.team]) {
        fill.style.background = TEAM_COLORS[t.team];
      }

      const txt = document.createElement('span');
      txt.className = 'lb-text';
      const prefix = isMe ? myBadge : (isOtherHuman ? '★ ' : '');
      txt.textContent = `${prefix}${t.name} - ${formatScore(t.score)}`;

      row.append(fill, txt);
      frag.appendChild(row);
    }
    this.el.lbRows.innerHTML = '';
    this.el.lbRows.appendChild(frag);
  }

  // ==================== INTERACTIVE CLASS TREE MODAL (Y) ====================
  isTreeOpen() {
    return this.treeView.isOpen();
  }

  toggleTreeModal(force) {
    this.treeView.toggle(force);
  }
}
