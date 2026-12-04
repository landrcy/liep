// liep.io Progression, Achievements, Tank Discovery Tracker, Unlockable Cosmetics & Profile Modal (v33)

import { TANKS } from './tanks.js?v=36';
import { sfx } from './audio.js?v=36';

const STORAGE_KEY = 'liep_profile_v1';

export const ACHIEVEMENTS = [
  { id: 'first_blood',      icon: '⚔', name: 'First Blood',       desc: 'Destroy your first enemy tank.' },
  { id: 'pentagon_hunter',  icon: '⬟', name: 'Pentagon Hunter',   desc: 'Destroy 10 Pentagons, Hexagons, or Alpha Pentagons.' },
  { id: 'shiny_finder',     icon: '✦', name: 'Shiny Hunter',      desc: 'Destroy a rare Shiny Green polygon.' },
  { id: 'fourth_dim',       icon: '◈', name: '4th Dimension',     desc: 'Destroy a 3D polyhedron or 4D Tesseract.' },
  { id: 'killing_spree',    icon: '⚡', name: 'Rampage',           desc: 'Reach a 5-kill streak in a single life.' },
  { id: 'unstoppable',      icon: '★', name: 'Unstoppable',       desc: 'Reach a 12-kill streak in a single life.' },
  { id: 'boss_slayer',      icon: '☠', name: 'Boss Slayer',       desc: 'Eliminate any roaming Arena Boss.' },
  { id: 'rogue_vanquisher', icon: '❖', name: 'Megaship Hunter',   desc: 'Defeat a Rogue Megaship Invasion event boss.' },
  { id: 'megaship_captain', icon: '▲', name: 'Megaship Captain',  desc: 'Evolve into any Level 200 Final Megaship.' },
  { id: 'demolitionist',    icon: '▣', name: 'Demolitionist',     desc: 'Shatter 5 Destructible Asteroid Walls.' },
  { id: 'portal_jumper',    icon: '◎', name: 'Warp Runner',       desc: 'Jump through Teleporter Portals 10 times.' },
  { id: 'speed_demon',      icon: '❖', name: 'Apex Sovereign',    desc: 'Reach Level 150 and unlock a Tier 8 Sovereign class.' },
  { id: 'royale_champ',     icon: '♛', name: 'Royale Champion',   desc: 'Win a Battle Royale match (#1 Last Tank Standing).' },
  { id: 'tank_collector',   icon: '◧', name: 'Tank Collector',    desc: 'Discover 25 unique playable tank classes.' },
  { id: 'master_arsenal',   icon: '◩', name: 'Master Arsenal',    desc: 'Discover 100 unique playable tank classes.' },
  { id: 'architect',        icon: '⚒', name: 'Tank Architect',    desc: 'Build and deploy a Custom Tank.' },
  { id: 'high_roller',      icon: '◆', name: 'High Roller',       desc: 'Reach 50,000 score in a single run.' },
  { id: 'survivor',         icon: '⏱', name: 'Veteran Survivor',  desc: 'Survive 5 minutes in a single life.' },
];

export const BARREL_TRIMS = [
  { id: 'steel',     name: 'Classic Steel',  desc: 'Authentic Diep.io grey barrels.',       req: null,              fill: null,      cuff: null,      swatch: '#999999' },
  { id: 'titanium',  name: 'Dark Titanium',  desc: 'Brushed gunmetal steel barrels.',       req: 'first_blood',     fill: '#7d8590', cuff: '#b5bec9', swatch: '#7d8590' },
  { id: 'brass',     name: 'Brass Collar',   desc: 'Grey barrels with warm brass cuff.',    req: 'pentagon_hunter', fill: null,      cuff: '#d4a64a', swatch: '#d4a64a' },
  { id: 'cobalt',    name: 'Cobalt Sleeve',  desc: 'Grey barrels with cyan-steel trim.',    req: 'portal_jumper',   fill: null,      cuff: '#38bdf8', swatch: '#38bdf8' },
  { id: 'gold',      name: 'Gilded Rim',     desc: 'Polished gold muzzle collars.',         req: 'high_roller',     fill: '#a6a192', cuff: '#facc15', swatch: '#facc15' },
  { id: 'obsidian',  name: 'Obsidian Edge',  desc: 'Deep charcoal barrels + crimson cuff.', req: 'boss_slayer',     fill: '#565c66', cuff: '#f43f5e', swatch: '#565c66' },
  { id: 'champion',  name: 'Champion Trim',  desc: 'Bright platinum + royal gold collar.',  req: 'royale_champ',    fill: '#b9c2ce', cuff: '#fde047', swatch: '#fde047' },
];

export const HULL_TRIMS = [
  { id: 'classic',        name: 'Classic Diep',    desc: 'Pure flat Diep.io hull.',              req: null,             swatch: '#00b2e1' },
  { id: 'double_rim',     name: 'Double Bezel',    desc: 'Subtle crisp inner hull ring.',        req: 'tank_collector', swatch: '#38bdf8' },
  { id: 'hex_bezel',      name: 'Armored Collar',  desc: 'Tactical octagonal steel inner ring.', req: 'demolitionist',  swatch: '#94a3b8' },
  { id: 'tesseract_halo', name: '4D Ring Halo',    desc: 'Fine dashed hyper-ring around hull.',  req: 'fourth_dim',     swatch: '#c084fc' },
  { id: 'crown_crest',    name: 'Champion Crest',  desc: 'Crisp mini crown above nameplate.',    req: 'royale_champ',   swatch: '#facc15' },
];

export const NAME_BADGES = [
  { id: 'none',      label: 'None',        symbol: '',   req: null },
  { id: 'sword',     label: 'Duelist',     symbol: '⚔',  req: 'first_blood' },
  { id: 'bolt',      label: 'Rampage',     symbol: '⚡', req: 'killing_spree' },
  { id: 'diamond',   label: '4D Seeker',   symbol: '◈',  req: 'fourth_dim' },
  { id: 'skull',     label: 'Boss Slayer', symbol: '☠',  req: 'boss_slayer' },
  { id: 'architect', label: 'Architect',   symbol: '⚒',  req: 'architect' },
  { id: 'star',      label: 'Captain',     symbol: '★',  req: 'megaship_captain' },
  { id: 'crown',     label: 'Champion',    symbol: '♛',  req: 'royale_champ' },
];

function defaultProfile() {
  return {
    bests: {
      bestScore: 0,
      bestLevel: 1,
      bestKills: 0,
      bestTimeSec: 0,
      bestStreak: 0,
      bestDamage: 0,
    },
    totals: {
      kills: 0,
      shapes: 0,
      pentagons: 0,
      shinies: 0,
      shapes3d4d: 0,
      bosses: 0,
      rogueMegaships: 0,
      asteroids: 0,
      portals: 0,
      boostPads: 0,
      royaleWins: 0,
      royaleMatches: 0,
      customDeployed: 0,
      damage: 0,
    },
    discovered: ['tank'],
    achievements: [],
    cosmetics: {
      barrelTrim: 'steel',
      hullTrim: 'classic',
      badge: 'none',
    },
  };
}

function getPlayableClassIds() {
  return Object.entries(TANKS)
    .filter(([, d]) => !d.adminOnly && !d.customTank && typeof d.tier === 'number' && d.tier >= 1 && d.tier <= 10)
    .map(([id]) => id);
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export class ProgressionManager {
  constructor() {
    this.data = this.load();
    this.playableIds = getPlayableClassIds();
    this.playableSet = new Set(this.playableIds);
    this.discoveredSet = new Set(this.data.discovered.filter((id) => this.playableSet.has(id)));
    this.unlockedSet = new Set(this.data.achievements);
    this.onAchievementUnlock = null; // (ach) => void
    this.onStreakBanner = null;      // ({ title, sub, color, tier }) => void
    this.onChange = null;            // () => void

    // Modal DOM state
    this.modal = null;
    this.activeTab = 'stats';
    this.isOpen = false;
  }

  load() {
    const base = defaultProfile();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        bests: { ...base.bests, ...(parsed.bests || {}) },
        totals: { ...base.totals, ...(parsed.totals || {}) },
        discovered: Array.isArray(parsed.discovered) ? parsed.discovered : ['tank'],
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        cosmetics: { ...base.cosmetics, ...(parsed.cosmetics || {}) },
      };
    } catch {
      return base;
    }
  }

  save() {
    this.data.discovered = [...this.discoveredSet];
    this.data.achievements = [...this.unlockedSet];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota / private mode
    }
  }

  getCosmetics() {
    const c = this.data.cosmetics || { barrelTrim: 'steel', hullTrim: 'classic', badge: 'none' };
    const bDef = BARREL_TRIMS.find((x) => x.id === c.barrelTrim) || BARREL_TRIMS[0];
    const hDef = HULL_TRIMS.find((x) => x.id === c.hullTrim) || HULL_TRIMS[0];
    const badgeDef = NAME_BADGES.find((x) => x.id === c.badge) || NAME_BADGES[0];
    return {
      barrelTrim: bDef.id,
      barrelFill: bDef.fill,
      barrelCuff: bDef.cuff,
      hullTrim: hDef.id,
      badge: badgeDef.id,
      badgeSymbol: badgeDef.symbol,
    };
  }

  getBadgePrefix() {
    const sym = this.getCosmetics().badgeSymbol;
    return sym ? `${sym} ` : '';
  }

  isCosmeticUnlocked(item) {
    if (!item.req) return true;
    return this.unlockedSet.has(item.req);
  }

  equipCosmetic(kind, id) {
    const list = kind === 'barrelTrim' ? BARREL_TRIMS : kind === 'hullTrim' ? HULL_TRIMS : NAME_BADGES;
    const item = list.find((x) => x.id === id);
    if (!item || !this.isCosmeticUnlocked(item)) return false;
    this.data.cosmetics[kind] = id;
    this.save();
    if (this.onChange) this.onChange();
    return true;
  }

  isDiscovered(classId) {
    return this.discoveredSet.has(classId);
  }

  getDiscoveryStats() {
    return {
      discovered: this.discoveredSet.size,
      total: this.playableIds.length,
      pct: this.playableIds.length ? Math.round((this.discoveredSet.size / this.playableIds.length) * 100) : 0,
    };
  }

  unlock(id) {
    if (this.unlockedSet.has(id)) return false;
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return false;
    this.unlockedSet.add(id);
    this.save();
    sfx.playAchievement();
    if (this.onAchievementUnlock) this.onAchievementUnlock(ach);
    if (this.isOpen) this.renderModal();
    if (this.onChange) this.onChange();
    return true;
  }

  recordClass(classId) {
    const def = TANKS[classId];
    if (!def) return;
    let changed = false;
    if (this.playableSet.has(classId) && !this.discoveredSet.has(classId)) {
      this.discoveredSet.add(classId);
      changed = true;
    }
    if (def.tier >= 8 && !def.adminOnly && !def.customTank) {
      this.unlock('speed_demon');
    }
    if (def.megaship && !def.adminOnly && !def.customTank) {
      this.unlock('megaship_captain');
    }
    if (this.discoveredSet.size >= 25) this.unlock('tank_collector');
    if (this.discoveredSet.size >= 100) this.unlock('master_arsenal');
    if (changed) {
      this.save();
      if (this.onChange) this.onChange();
    }
  }

  handleEvent(type, payload = {}) {
    const t = this.data.totals;
    const b = this.data.bests;

    if (type === 'class') {
      this.recordClass(payload.classId);
      return;
    }

    if (type === 'kill') {
      t.kills++;
      this.unlock('first_blood');
      if (payload.isBoss) {
        t.bosses++;
        this.unlock('boss_slayer');
      }
      if (payload.isRogueMegaship) {
        t.rogueMegaships++;
        this.unlock('rogue_vanquisher');
      }
      const lifeStreak = payload.lifeStreak || 1;
      const rapidStreak = payload.rapidStreak || 1;
      if (lifeStreak > b.bestStreak) b.bestStreak = lifeStreak;
      if (lifeStreak >= 5) this.unlock('killing_spree');
      if (lifeStreak >= 12) this.unlock('unstoppable');

      // Kill-streak & rapid multi-kill announcer!
      let banner = null;
      if (rapidStreak >= 5) {
        banner = { title: 'PENTA KILL!', sub: `${rapidStreak}× RAPID ELIMINATION`, color: '#f43f5e', tier: 5 };
      } else if (rapidStreak === 4) {
        banner = { title: 'QUADRA KILL!', sub: '4× RAPID ELIMINATION', color: '#fb7185', tier: 4 };
      } else if (rapidStreak === 3) {
        banner = { title: 'TRIPLE KILL!', sub: '3× RAPID ELIMINATION', color: '#facc15', tier: 3 };
      } else if (rapidStreak === 2) {
        banner = { title: 'DOUBLE KILL!', sub: '2× RAPID ELIMINATION', color: '#38bdf8', tier: 2 };
      } else if (lifeStreak === 5) {
        banner = { title: 'RAMPAGE!', sub: '5-KILL STREAK', color: '#fb923c', tier: 3 };
      } else if (lifeStreak === 8) {
        banner = { title: 'DOMINATING!', sub: '8-KILL STREAK', color: '#f59e0b', tier: 4 };
      } else if (lifeStreak === 12) {
        banner = { title: 'UNSTOPPABLE!', sub: '12-KILL STREAK', color: '#e879f9', tier: 5 };
      } else if (lifeStreak >= 18 && lifeStreak % 6 === 0) {
        banner = { title: 'GODLIKE!', sub: `${lifeStreak}-KILL STREAK`, color: '#fde047', tier: 6 };
      }
      if (banner) {
        sfx.playStreak(banner.tier);
        if (this.onStreakBanner) this.onStreakBanner(banner);
      }
      this.save();
      return;
    }

    if (type === 'shape') {
      t.shapes++;
      const pt = payload.polyType || '';
      if (pt === 'pentagon' || pt === 'alpha_pentagon' || pt === 'hexagon' || pt === 'green_pentagon') {
        t.pentagons++;
        if (t.pentagons >= 10) this.unlock('pentagon_hunter');
      }
      if (payload.shiny || pt.startsWith('green_')) {
        t.shinies++;
        this.unlock('shiny_finder');
      }
      if (payload.dim >= 3 || pt === 'cube3d' || pt === 'tetra3d' || pt === 'octa3d' || pt === 'tesseract4d') {
        t.shapes3d4d++;
        this.unlock('fourth_dim');
      }
      if (t.shapes % 5 === 0) this.save();
      return;
    }

    if (type === 'asteroid') {
      t.asteroids++;
      if (t.asteroids >= 5) this.unlock('demolitionist');
      this.save();
      return;
    }

    if (type === 'portal') {
      t.portals++;
      if (t.portals >= 10) this.unlock('portal_jumper');
      this.save();
      return;
    }

    if (type === 'boostPad') {
      t.boostPads++;
      if (t.boostPads >= 10) this.unlock('speed_demon');
      if (t.boostPads % 2 === 0) this.save();
      return;
    }

    if (type === 'customDeploy') {
      t.customDeployed++;
      this.unlock('architect');
      this.save();
      return;
    }

    if (type === 'royaleWin') {
      t.royaleWins++;
      t.royaleMatches++;
      this.unlock('royale_champ');
      this.save();
      return;
    }

    if (type === 'scoreMilestone') {
      const sc = Math.round(payload.score || 0);
      if (sc > b.bestScore) b.bestScore = sc;
      if (sc >= 50000) this.unlock('high_roller');
      if ((payload.survivedSec || 0) >= 300) this.unlock('survivor');
      return;
    }

    if (type === 'runEnd') {
      const newRecords = [];
      const sc = Math.round(payload.score || 0);
      const lv = Math.round(payload.level || 1);
      const kl = Math.round(payload.kills || 0);
      const tm = Math.round(payload.survivedSec || 0);
      const st = Math.round(payload.bestStreak || 0);
      const dm = Math.round(payload.damageDealt || 0);
      t.damage += dm;
      if (payload.isRoyale && !payload.isVictory) t.royaleMatches++;

      if (sc > b.bestScore) { b.bestScore = sc; newRecords.push('score'); }
      if (lv > b.bestLevel) { b.bestLevel = lv; newRecords.push('level'); }
      if (kl > b.bestKills) { b.bestKills = kl; newRecords.push('kills'); }
      if (tm > b.bestTimeSec) { b.bestTimeSec = tm; newRecords.push('time'); }
      if (st > b.bestStreak) { b.bestStreak = st; newRecords.push('streak'); }
      if (dm > b.bestDamage) { b.bestDamage = dm; newRecords.push('damage'); }
      if (sc >= 50000) this.unlock('high_roller');
      if (tm >= 300) this.unlock('survivor');
      this.save();
      return newRecords;
    }
  }

  // ==================== PROFILE, ACHIEVEMENTS & COSMETICS MODAL ====================
  mountModal() {
    if (this.modal) return;
    const backdrop = document.createElement('div');
    backdrop.id = 'profileModal';
    backdrop.className = 'modal-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML = `
      <div class="prof-sheet" role="dialog" aria-modal="true" aria-labelledby="profModalTitle">
        <header class="prof-header">
          <div>
            <h2 id="profModalTitle" class="prof-title">Pilot Profile &amp; Cosmetics</h2>
            <p class="prof-sub" id="profSubLine">Personal Bests · Tank Discovery · Achievements · Diep-Clean Trims</p>
          </div>
          <button type="button" class="panel-close" id="profCloseBtn" aria-label="Close">×</button>
        </header>
        <nav class="prof-tabs" role="tablist">
          <button type="button" class="prof-tab is-active" data-ptab="stats">Stats &amp; Discovery</button>
          <button type="button" class="prof-tab" data-ptab="achievements">Achievements</button>
          <button type="button" class="prof-tab" data-ptab="cosmetics">Cosmetics</button>
        </nav>
        <div class="prof-body" id="profBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);
    this.modal = backdrop;

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close();
    });
    backdrop.querySelector('#profCloseBtn').addEventListener('click', () => this.close());
    backdrop.querySelectorAll('.prof-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.ptab;
        backdrop.querySelectorAll('.prof-tab').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.renderModal();
      });
    });
  }

  open(tab = null) {
    this.mountModal();
    if (tab) {
      this.activeTab = tab;
      this.modal.querySelectorAll('.prof-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.ptab === tab));
    }
    this.isOpen = true;
    this.modal.hidden = false;
    this.renderModal();
  }

  close() {
    if (!this.modal) return;
    this.isOpen = false;
    this.modal.hidden = true;
  }

  toggle(tab = null) {
    if (this.isOpen) this.close();
    else this.open(tab);
  }

  renderModal() {
    if (!this.modal) return;
    const body = this.modal.querySelector('#profBody');
    const sub = this.modal.querySelector('#profSubLine');
    const disc = this.getDiscoveryStats();
    sub.textContent = `Discovered ${disc.discovered} / ${disc.total} Classes (${disc.pct}%) · Achievements ${this.unlockedSet.size} / ${ACHIEVEMENTS.length}`;

    if (this.activeTab === 'stats') {
      const b = this.data.bests;
      const t = this.data.totals;
      body.innerHTML = `
        <div class="prof-disc-card">
          <div class="prof-disc-head">
            <span class="prof-disc-lbl">Tank Discovery Progress</span>
            <strong class="prof-disc-val">${disc.discovered} / ${disc.total} (${disc.pct}%)</strong>
          </div>
          <div class="prof-disc-bar"><div class="prof-disc-fill" style="width:${disc.pct}%"></div></div>
          <div class="prof-disc-hint">Every playable Tier 1–10 class you evolve into is permanently logged here and marked with a green check in the Upgrade Tree [Y].</div>
        </div>

        <div class="prof-section-lbl">Personal Bests</div>
        <div class="prof-stat-grid">
          <div class="prof-stat"><span>Best Score</span><strong>${b.bestScore.toLocaleString()}</strong></div>
          <div class="prof-stat"><span>Peak Level</span><strong>Lv. ${b.bestLevel}</strong></div>
          <div class="prof-stat"><span>Most Kills (1 Run)</span><strong>${b.bestKills}</strong></div>
          <div class="prof-stat"><span>Best Kill Streak</span><strong>${b.bestStreak}</strong></div>
          <div class="prof-stat"><span>Longest Survival</span><strong>${formatDuration(b.bestTimeSec)}</strong></div>
          <div class="prof-stat"><span>Best Run Damage</span><strong>${b.bestDamage.toLocaleString()}</strong></div>
        </div>

        <div class="prof-section-lbl">Career Totals</div>
        <div class="prof-stat-grid">
          <div class="prof-stat"><span>Total Kills</span><strong>${t.kills.toLocaleString()}</strong></div>
          <div class="prof-stat"><span>Royale Victories</span><strong>${t.royaleWins}</strong></div>
          <div class="prof-stat"><span>Bosses Slain</span><strong>${t.bosses}</strong></div>
          <div class="prof-stat"><span>Shapes Farmed</span><strong>${t.shapes.toLocaleString()}</strong></div>
          <div class="prof-stat"><span>3D / 4D Destroyed</span><strong>${t.shapes3d4d}</strong></div>
          <div class="prof-stat"><span>Asteroids Shattered</span><strong>${t.asteroids}</strong></div>
          <div class="prof-stat"><span>Portals Jumped</span><strong>${t.portals}</strong></div>
          <div class="prof-stat"><span>Custom Tanks Built</span><strong>${t.customDeployed}</strong></div>
        </div>
      `;
      return;
    }

    if (this.activeTab === 'achievements') {
      const cards = ACHIEVEMENTS.map((a) => {
        const done = this.unlockedSet.has(a.id);
        return `
          <div class="ach-card ${done ? 'is-unlocked' : ''}">
            <div class="ach-icon">${a.icon}</div>
            <div class="ach-meta">
              <div class="ach-name">${a.name} ${done ? '<span class="ach-tag">UNLOCKED</span>' : ''}</div>
              <div class="ach-desc">${a.desc}</div>
            </div>
          </div>
        `;
      }).join('');
      body.innerHTML = `<div class="ach-grid">${cards}</div>`;
      return;
    }

    // Cosmetics tab
    const cur = this.data.cosmetics;
    const reqName = (reqId) => ACHIEVEMENTS.find((a) => a.id === reqId)?.name || reqId;

    const renderGroup = (title, kind, items, isBadge = false) => {
      const html = items.map((item) => {
        const unlocked = this.isCosmeticUnlocked(item);
        const equipped = cur[kind] === item.id;
        return `
          <button type="button" class="cosm-card ${equipped ? 'is-equipped' : ''} ${unlocked ? '' : 'is-locked'}"
                  data-cosm-kind="${kind}" data-cosm-id="${item.id}" ${unlocked ? '' : 'disabled'}>
            <div class="cosm-swatch" style="${isBadge ? '' : `background:${item.swatch}`}">${isBadge ? (item.symbol || '—') : ''}</div>
            <div class="cosm-info">
              <div class="cosm-name">${item.name || item.label}</div>
              <div class="cosm-desc">${unlocked ? (equipped ? 'Equipped' : (item.desc || 'Click to equip')) : `Unlock: ${reqName(item.req)}`}</div>
            </div>
          </button>
        `;
      }).join('');
      return `<div class="prof-section-lbl">${title}</div><div class="cosm-grid">${html}</div>`;
    };

    body.innerHTML =
      renderGroup('Barrel Trims (Diep-Clean)', 'barrelTrim', BARREL_TRIMS) +
      renderGroup('Hull Rim & Crest', 'hullTrim', HULL_TRIMS) +
      renderGroup('Leaderboard & Kill Feed Badge', 'badge', NAME_BADGES, true);

    body.querySelectorAll('.cosm-card:not([disabled])').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.equipCosmetic(btn.dataset.cosmKind, btn.dataset.cosmId);
        sfx.playPickup(false);
        this.renderModal();
      });
    });
  }
}

export const progression = new ProgressionManager();
