// Diep.io / liep.io Themed Floating Rich Tooltip Controller
// Features live animated drifting Diep polygons (Octagons, Pentagons, Triangles, Squares, Hexagons)
// behind crisp Diep-themed Classic & Dark Mode cards, plus live stat/Special tradeoff readouts!

import { SPECIAL_STAT_DEFS, SPECIAL_STAT_COST, getSpecialStatCost, COLORS, darkenHex } from './config.js?v=32';
import { TANKS, TIER_LEVELS } from './tanks.js?v=32';
import { renderTankPreview } from './renderer.js?v=32';

const NECRO_LABELS = {
  square: 'Revives Squares',
  triangle: 'Revives Triangles',
  octagon: 'Revives Octagons',
  everything: 'Revives Everything',
};

// Authentic Diep / liep.io floating background shapes (featured Octagons + Pentagons + Triangles + Squares + Hexagons!)
const BG_SHAPE_SPECS = [
  { sides: 8, r: 21, color: COLORS.octagon,   vx: 12,  vy: -7,  spin: 0.30 },
  { sides: 8, r: 15, color: COLORS.octaDrone, vx: -10, vy: 8,   spin: -0.42 },
  { sides: 8, r: 17, color: COLORS.octagon,   vx: 8,   vy: 10,  spin: 0.26 },
  { sides: 5, r: 16, color: COLORS.pentagon,  vx: -11, vy: -8,  spin: 0.40 },
  { sides: 5, r: 12, color: COLORS.pentagon,  vx: 9,   vy: -6,  spin: -0.36 },
  { sides: 6, r: 15, color: COLORS.hexagon,   vx: -8,  vy: 7,   spin: 0.34 },
  { sides: 3, r: 12, color: COLORS.triangle,  vx: 13,  vy: 8,   spin: 0.60 },
  { sides: 3, r: 10, color: COLORS.triangle,  vx: -12, vy: -9,  spin: -0.56 },
  { sides: 4, r: 12, color: COLORS.square,    vx: 10,  vy: -11, spin: 0.48 },
];

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function drawPolygon(ctx, x, y, r, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

class LiepTooltip {
  constructor() {
    this.el = null;
    this.bgCanvas = null;
    this.contentEl = null;
    this.activeAnchor = null;
    this.bgAnimFrame = null;
    this.lastBgTime = 0;
    this.isDarkSurface = false;
    this.shapes = BG_SHAPE_SPECS.map((s, i) => ({
      ...s,
      stroke: darkenHex(s.color, 0.30),
      x: ((i * 73 + 29) % 310),
      y: ((i * 59 + 19) % 210),
      angle: i * 0.9,
    }));
  }

  ensureEl() {
    if (this.el && this.bgCanvas && this.contentEl) return this.el;
    this.el = document.getElementById('liepTooltip');
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'liepTooltip';
      this.el.className = 'liep-tooltip';
      this.el.setAttribute('role', 'tooltip');
      this.el.hidden = true;
      document.body.appendChild(this.el);
    }
    this.bgCanvas = this.el.querySelector('.tt-bg-canvas');
    this.contentEl = this.el.querySelector('.tt-content');
    if (!this.bgCanvas || !this.contentEl) {
      this.el.innerHTML = '<canvas class="tt-bg-canvas" aria-hidden="true"></canvas><div class="tt-content"></div>';
      this.bgCanvas = this.el.querySelector('.tt-bg-canvas');
      this.contentEl = this.el.querySelector('.tt-content');
    }
    return this.el;
  }

  applyThemeSurface(forceDark = false) {
    const el = this.ensureEl();
    this.isDarkSurface = forceDark || document.body.classList.contains('theme-dark');
    el.classList.toggle('is-dark', this.isDarkSurface);
  }

  startBgAnim() {
    if (this.bgAnimFrame !== null) return;
    this.lastBgTime = performance.now();
    const tick = (now) => {
      if (!this.el || this.el.hidden) {
        this.bgAnimFrame = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastBgTime) / 1000));
      this.lastBgTime = now;
      this.renderBg(dt);
      this.bgAnimFrame = requestAnimationFrame(tick);
    };
    this.renderBg(0);
    this.bgAnimFrame = requestAnimationFrame(tick);
  }

  stopBgAnim() {
    if (this.bgAnimFrame !== null) {
      cancelAnimationFrame(this.bgAnimFrame);
      this.bgAnimFrame = null;
    }
  }

  renderBg(dt) {
    if (!this.el || !this.bgCanvas) return;
    const w = Math.max(100, this.el.clientWidth || 312);
    const h = Math.max(80, this.el.clientHeight || 160);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (this.bgCanvas.width !== cw || this.bgCanvas.height !== ch) {
      this.bgCanvas.width = cw;
      this.bgCanvas.height = ch;
    }
    const ctx = this.bgCanvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle moving Diep graph-paper grid drift + floating outlined Octagons, Pentagons, Triangles & Squares!
    const pad = 28;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.3;
    ctx.globalAlpha = this.isDarkSurface ? 0.27 : 0.30;

    for (const sh of this.shapes) {
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.angle += sh.spin * dt;
      if (sh.x < -pad) sh.x = w + pad;
      else if (sh.x > w + pad) sh.x = -pad;
      if (sh.y < -pad) sh.y = h + pad;
      else if (sh.y > h + pad) sh.y = -pad;

      drawPolygon(ctx, sh.x, sh.y, sh.r, sh.sides, sh.angle);
      ctx.fillStyle = sh.color;
      ctx.fill();
      ctx.strokeStyle = this.isDarkSurface ? '#0b0e16' : '#555555';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  hide() {
    this.activeAnchor = null;
    this.stopBgAnim();
    if (this.el) {
      this.el.hidden = true;
      this.el.classList.remove('is-visible');
    }
  }

  positionNear(anchorEl, prefer = 'right', pointer = null, anchorXEl = null) {
    const el = this.ensureEl();
    el.hidden = false;
    el.style.left = '-9999px';
    el.style.top = '-9999px';

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;
    const gap = 12;
    const tw = el.offsetWidth;
    const th = el.offsetHeight;

    let rect;
    if (anchorEl && anchorEl.getBoundingClientRect) {
      rect = anchorEl.getBoundingClientRect();
      if (pointer && rect.width < 34) {
        rect = {
          left: pointer.x - 12,
          right: pointer.x + 12,
          top: pointer.y - 12,
          bottom: pointer.y + 12,
          width: 24,
          height: 24,
        };
      } else if (anchorXEl && anchorXEl.getBoundingClientRect) {
        const xr = anchorXEl.getBoundingClientRect();
        rect = {
          left: xr.left,
          right: xr.right,
          top: rect.top,
          bottom: rect.bottom,
          width: xr.width,
          height: rect.height,
        };
      }
    } else if (pointer) {
      rect = { left: pointer.x, right: pointer.x, top: pointer.y, bottom: pointer.y, width: 0, height: 0 };
    } else {
      rect = { left: vw * 0.5, right: vw * 0.5, top: vh * 0.5, bottom: vh * 0.5, width: 0, height: 0 };
    }

    let x, y;
    if (prefer === 'right') {
      if (rect.right + gap + tw <= vw - pad) {
        x = rect.right + gap;
        y = rect.top + (rect.height - th) * 0.5;
      } else if (rect.left - gap - tw >= pad) {
        x = rect.left - gap - tw;
        y = rect.top + (rect.height - th) * 0.5;
      } else {
        x = rect.left;
        y = rect.bottom + gap;
      }
    } else if (prefer === 'below') {
      x = rect.left;
      y = rect.bottom + gap;
      if (y + th > vh - pad && rect.top - gap - th >= pad) {
        y = rect.top - gap - th;
      }
    } else {
      if (rect.right + gap + tw <= vw - pad) {
        x = rect.right + gap;
        y = rect.top + (rect.height - th) * 0.5;
      } else if (rect.left - gap - tw >= pad) {
        x = rect.left - gap - tw;
        y = rect.top + (rect.height - th) * 0.5;
      } else if (rect.top - gap - th >= pad) {
        x = rect.left + (rect.width - tw) * 0.5;
        y = rect.top - gap - th;
      } else {
        x = rect.left + (rect.width - tw) * 0.5;
        y = rect.bottom + gap;
      }
    }

    x = Math.max(pad, Math.min(vw - tw - pad, x));
    y = Math.max(pad, Math.min(vh - th - pad, y));

    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    el.classList.add('is-visible');
    this.startBgAnim();
  }

  // ==================== 1. CORE STAT TOOLTIP (1–9) ====================
  showStat(anchorEl, statDef, hotkeyNum, player, engine) {
    if (!statDef || !player) return;
    const el = this.ensureEl();
    this.applyThemeSurface(false);
    this.activeAnchor = anchorEl;
    const val = player.stats[statDef.key] || 0;
    const cap = engine.getStatCap(player);
    const def = TANKS[player.classId] || TANKS.tank;

    let liveBonus = '';
    if (statDef.key === 'maxHp') liveBonus = `Current Max HP: ${Math.round(player.maxHp)}`;
    else if (statDef.key === 'bodyDmg') liveBonus = `Current Body Dmg: ${Math.round(player.bodyDmg)}`;
    else if (statDef.key === 'regen') liveBonus = `Regen Rate: ${(0.8 + val * 1.4).toFixed(1)}% HP/s (after 2.5s)`;
    else if (statDef.key === 'knockback') liveBonus = `Knockback Force: ${Math.round((1 + val * 0.42) * 100)}%`;
    else if (statDef.key === 'reload') liveBonus = `Reload Mult: ${(1 / Math.pow(0.915, val)).toFixed(2)}×`;
    else if (statDef.key === 'moveSpd') liveBonus = `Move Bonus: +${val * 21} base spd`;
    else if (statDef.key === 'bulletDmg') liveBonus = `Bullet Dmg Base: ${(8 + val * 4.2).toFixed(1)}`;
    else if (statDef.key === 'bulletPen') liveBonus = `Bullet Pen HP: ${(10 + val * 7.5).toFixed(1)}`;
    else if (statDef.key === 'bulletSpd') liveBonus = `Bullet Base Spd: ${440 + val * 52}`;
    else if (statDef.key === 'vacuumRange') liveBonus = `Part Vacuum: ${108 + val * 22}px · Particle Pull: ${340 + val * 64}px`;
    else if (statDef.key === 'eatSpeed') {
      const slots = engine.getScavengerEatSlots ? engine.getScavengerEatSlots(player) : 3;
      liveBonus = `Digest Rate: ${(0.275 + val * 0.14).toFixed(2)} space/s (max ${slots} eating)`;
    } else if (statDef.key === 'stomachSize') {
      const used = (player.stomach || []).reduce((s, it) => s + it.size, 0);
      liveBonus = `Storage: ${used.toFixed(1)} / ${player.stomachCap || (12 + val * 8)} space (${(player.stomach || []).length} items)`;
    }

    const capNote = (def.smasher || def.cap12) ? '12-pip class cap' : '8-pip cap';

    el.style.setProperty('--tt-accent', statDef.color);
    this.contentEl.innerHTML = `
      <div class="tt-head">
        <span class="tt-title">${esc(statDef.label)}</span>
        <span class="tt-pill tt-pill--accent">${val} / ${cap}</span>
      </div>
      <div class="tt-desc">${esc(statDef.desc)}</div>
      <div class="tt-meta-row">
        <span class="tt-chip">${esc(statDef.perPip)}</span>
        <span class="tt-chip tt-chip--muted">${esc(liveBonus)}</span>
      </div>
      <div class="tt-foot">Press <kbd>${hotkeyNum}</kbd> to upgrade · <kbd>M</kbd>+<kbd>${hotkeyNum}</kbd> to max · ${capNote}</div>
    `;
    this.positionNear(anchorEl, 'right');
  }

  // ==================== 2. CLASS SPECIAL STAT TOOLTIP ([0] WITH TRADEOFFS!) ====================
  showSpecialStat(anchorEl, spDef, player, engine) {
    if (!spDef || !player) return;
    const el = this.ensureEl();
    this.applyThemeSurface(false);
    this.activeAnchor = anchorEl;
    const val = player.specialLevel || 0;
    const cap = engine.getSpecialCap(player);
    const def = TANKS[player.classId] || TANKS.tank;
    const isOc = engine.admin.overclock;
    const spCost = getSpecialStatCost(spDef.key);

    let liveDetail = '';
    if (spDef.key === 'electricRange') {
      const baseR = def.baseChainRange || 110;
      liveDetail = `Jump Range: ${baseR + val * 48}px (+48px/pip) · Chains through enemy bullets!`;
    } else if (spDef.key === 'prismPierce') {
      liveDetail = val === 0
        ? 'Current Pierce: 1 target (stops on first hit — upgrade to pierce!)'
        : `Current Pierce: ${1 + val} targets per beam (${Math.round(Math.pow(0.95, val) * 100)}% beam dmg)`;
    } else if (spDef.key === 'necroCap') {
      liveDetail = `Bonus Revived Cap: +${val * 4} drones · +${val * 16}% drone HP`;
    } else if (spDef.key === 'droneCap') {
      liveDetail = `Bonus Drones: +${val * 2} · +${val * 9}% drone speed`;
    } else if (spDef.key === 'dashPower') {
      liveDetail = `Dash Boost: +${val * 20}% power · -${Math.round((1 - Math.pow(0.89, val)) * 100)}% cooldown`;
    } else if (spDef.key === 'clusterYield') {
      liveDetail = `Bonus Shrapnel: +${val} bomblets · +${val * 9}% blast power`;
    } else if (spDef.key === 'railPierce') {
      liveDetail = `Rail Bonus: +${val * 12}% speed · +${val * 26}% pierce HP`;
    } else if (spDef.key === 'sniperZoom') {
      liveDetail = `Scope Bonus: +${(val * 8.0).toFixed(0)}% FOV · +${val * 9}% bullet speed`;
    } else if (spDef.key === 'vortexPull') {
      liveDetail = `Gravity Pull: +${val * 26}% force · +${val * 15}% pull radius`;
    } else if (spDef.key === 'bladeArc') {
      liveDetail = `Boomerang Bonus: +${val * 18}% durability · +${val * 16}% flight time`;
    } else if (spDef.key === 'trapLife') {
      liveDetail = `Trap Bonus: +${val * 22}% duration · +${val * 18}% trap HP`;
    } else if (spDef.key === 'thrusterBoost') {
      liveDetail = `Jet Bonus: +${val * 20}% rear thrust · +${(val * 5.0).toFixed(0)}% speed`;
    } else if (spDef.key === 'turretLock') {
      liveDetail = `Turret Bonus: +${val * 16}% range · +${Math.round((1 / Math.pow(0.91, val) - 1) * 100)}% fire rate`;
    } else if (spDef.key === 'bulletSpread') {
      liveDetail = `Spread Tightness: -${Math.round((1 - Math.pow(0.76, val)) * 100)}% spread`;
    } else if (spDef.key === 'shellMass') {
      liveDetail = `Heavy Shell: +${(val * 8.5).toFixed(1)}% size · +${val * 11}% dmg · +${val * 18}% knockback`;
    } else if (spDef.key === 'eatCount') {
      const slots = engine.getScavengerEatSlots ? engine.getScavengerEatSlots(player) : (3 + val);
      liveDetail = `Active Eating Slots: ${slots} items digesting simultaneously (+1/pip · max +${cap})`;
    } else if (spDef.key === 'moreMinions') {
      const baseCount = def.smolBaseCount || 3;
      const mult = def.smolCountMult || 1;
      const maxUnits = (baseCount + val) * mult;
      const aliveCount = (player.smolUnits || []).filter((u) => u.alive).length;
      if (def.smolBossCore) {
        const capTxt = def.smolLittleGuysOnly ? '+4/pip · up to 36!' : '+2/pip · up to 16!';
        liveDetail = `Elite Little Smol Fleet: ${aliveCount} / ${maxUnits} mixed elite Smol units (${capTxt})`;
      } else {
        const sc = def.smolStatScale || (1 / 3);
        const fracLabel = sc <= 0.105 ? '1/10' : sc <= 0.12 ? '1/9' : sc <= 0.2 ? '1/6' : '1/3';
        const multNote = mult >= 4 ? ' · Legion ×4!' : mult >= 3 ? ' · Micro ×3!' : mult > 1 ? ' · Swarm ×2!' : '';
        liveDetail = `Mini-Tank Squad: ${aliveCount} / ${maxUnits} units (${fracLabel} HP, Dmg, Pen & KB${multNote})`;
      }
    } else if (spDef.key === 'shotgunChoke') {
      const tankDef = TANKS[player?.classId] || null;
      const sg = tankDef?.shotgun;
      if (sg) {
        const reloadHelp = 1 + (player.stats?.reload || 0) * 0.045;
        const fullSec = ((sg.chargeTime || 7.0) / (reloadHelp * (1 + val * 0.10))).toFixed(2);
        const maxPel = (sg.maxPellets || 20) + val * 2;
        liveDetail = `Full Ring: ${fullSec}s · Max Blast: ${maxPel} pellets (±25% size, ±10% stats)`;
      }
    } else if (spDef.key === 'bloatReservoir') {
      const def = TANKS[player?.classId] || null;
      const cfg = def?.bloated;
      if (cfg) {
        const pct = Math.round(Math.max(0, Math.min(1, player.bloatCharge || 0)) * 100);
        const reloadHelp = 1 + (player.stats?.reload || 0) * 0.055;
        const chargeSec = ((cfg.chargeTime || 2.3) / (reloadHelp * (1 + val * 0.14))).toFixed(2);
        const drainSec = ((cfg.drainTime || 1.75) * (1 + val * 0.16)).toFixed(2);
        liveDetail = `Pressure: ${pct}% · Fill ${chargeSec}s · Burst Drain ${drainSec}s (+${Math.round(val * 16)}% capacity)`;
      }
    } else if (spDef.key === 'splitterCount') {
      const tankDef = TANKS[player?.classId] || null;
      const baseSplit = tankDef?.barrels?.find((br) => br.splitBase)?.splitBase || 2;
      const totalSplit = baseSplit + val;
      const unit = tankDef?.barrels?.some((br) => br.proj === 'gateShell' || br.proj === 'stasisGateShell')
        ? 'linked gate nodes'
        : tankDef?.barrels?.some((br) => br.proj === 'tripwireShell')
        ? 'snapping tripwire stakes'
        : tankDef?.barrels?.some((br) => br.proj === 'caltropShell' || br.proj === 'springMine' || br.proj === 'decoyMine')
        ? 'snare caltrops / darts'
        : 'diagonal darts';
      liveDetail = `Split Output: ${totalSplit} ${unit} per shot (+1/pip · max ${cap})`;
    }

    const costTxt = isOc ? 'FREE (Overclock)' : `${spCost} skill pts / pip`;
    el.style.setProperty('--tt-accent', spDef.color);
    this.contentEl.innerHTML = `
      <div class="tt-head">
        <span class="tt-title">★ ${esc(spDef.label)}</span>
        <span class="tt-pill tt-pill--accent">${val} / ${cap}</span>
      </div>
      <div class="tt-desc">${esc(spDef.desc)}</div>
      ${liveDetail ? `<div class="tt-meta-row"><span class="tt-chip">${esc(liveDetail)}</span></div>` : ''}
      ${spDef.debuff ? `<div class="tt-debuff-box"><span class="tt-debuff-lbl">▼ Tradeoff:</span> ${esc(spDef.debuff)}</div>` : ''}
      <div class="tt-foot">Press <kbd>0</kbd> (${costTxt}) · Auto-swaps &amp; refunds pts if your class path changes</div>
    `;
    this.positionNear(anchorEl, 'right');
  }

  // ==================== 3. CLASS TOOLTIP (EVOLUTION CARDS & SKILL TREE!) ====================
  showTank(anchorEl, tankId, opts = {}) {
    const def = TANKS[tankId];
    if (!def) return;
    const el = this.ensureEl();
    this.applyThemeSurface(!!opts.darkSurface);
    this.activeAnchor = anchorEl;

    const {
      accent = '#00b2e1',
      prefer = 'auto',
      pointer = null,
      anchorXEl = null,
      showPreview = true,
      pathNames = null,
      currentPlayer = null,
      contextHint = '',
    } = opts;

    const reqLv = def.unlockLevel || (typeof def.tier === 'number' ? (TIER_LEVELS[def.tier] || 1) : null);
    const tierBadge = def.gojo
      ? '∞ SECRET ADMIN · GOJO PATH'
      : def.adminOnly
      ? (def.adminStage === 20 ? '★ ADMIN STAGE 20 · GODHEAD' : `★ SECRET ADMIN · S${def.adminStage}/20 · LV ${reqLv || 1}`)
      : (def.megaship || def.tier === 10)
      ? 'FINAL MEGASHIP · LV 200'
      : def.tier === 9
      ? 'TITAN · LV 175'
      : def.tier === 8
      ? 'SOVEREIGN · LV 150'
      : def.tier === 7
      ? 'MYTHIC · LV 125'
      : def.tier === 6
      ? 'TIER 6 · LV 90'
      : def.tier === 5
      ? 'APEX · LV 60'
      : def.unlockLevel === 25
      ? 'SKIP → LV 25'
      : def.unlockLevel === 20
      ? (def.shotgun ? 'TWIN → LV 20' : 'SKIP LV 15 · LV 20')
      : typeof def.tier === 'number'
      ? `TIER ${def.tier} · LV ${reqLv}`
      : (def.branch || 'SPECIAL').toUpperCase();

    const tierCls = def.gojo
      ? 'is-mythic'
      : def.adminOnly
      ? (def.adminStage >= 16 ? 'is-mythic' : 'is-apex')
      : (typeof def.tier === 'number' && def.tier >= 7) ? 'is-mythic' : (def.tier === 5 || def.tier === 6) ? 'is-apex' : '';
    const spDef = def.specialStat ? SPECIAL_STAT_DEFS[def.specialStat] : null;

    const traits = [];
    if (def.gojo) {
      traits.push({ label: '∞ Limitless Infinity (Bullets Stop Before Touching You)', cls: 'is-cyan' });
      traits.push({ label: 'LMB Blue · RMB Red (Fuse = Purple!) · F/Q Hollow Purple', cls: 'is-violet' });
      traits.push({ label: 'R/Space Domain: Unlimited Void (Perm Stun + Blue Eyes)', cls: 'is-gold' });
    } else if (def.adminOnly) {
      traits.push({ label: `Secret Admin Path (Stage ${def.adminStage}/20 · Anti-One-Shot Bypass)`, cls: 'is-gold' });
    }
    if (def.smolBossCore && def.smolLittleGuysOnly) {
      traits.push({ label: 'Little Guys ONLY · 16–36 Elite Smol Fleet + Repairing Mothership!', cls: 'is-gold' });
    } else if (def.smolBossCore) {
      traits.push({ label: 'Humongous 3.15× Mothership + Mixed Elite Smol Escorts!', cls: 'is-gold' });
    } else if (def.smol) {
      const baseUnitCount = (def.smolBaseCount || 3) * (def.smolCountMult || 1);
      const sc = def.smolStatScale || (1 / 3);
      const fracLabel = sc <= 0.105 ? '1/10' : sc <= 0.12 ? '1/9' : sc <= 0.2 ? '1/6' : '1/3';
      traits.push({ label: `${baseUnitCount}× Mini-Tanks (${fracLabel} Stats · Ventures Out · [V] Anchor)`, cls: 'is-cyan' });
    }
    if (def.megaship && !def.smolBossCore) {
      traits.push({ label: 'Lv 200 Final Megaship (Merges Full Path!)', cls: 'is-gold' });
    }
    if (def.shotgun) {
      const sg = def.shotgun;
      const gimmick = sg.pelletKind === 'bouncePellet'
        ? (sg.splitOnBounce ? 'Bounce + Split Pellets' : 'Ricochet Pellets')
        : sg.pelletKind === 'shrapnelPellet'
        ? 'Hover-Mine Shrapnel'
        : sg.pelletKind === 'curvePellet'
        ? 'Cursor-Pincer Arcs'
        : '±25% Size · ±10% Stats';
      traits.push({ label: `Mini Charge Dial (Hold Forever) · ${sg.minPellets ?? 1}–${sg.maxPellets || 20} Pellets (${gimmick})`, cls: 'is-orange' });
    }
    if (def.bloated) {
      traits.push({ label: 'Pressure Bar · Cluster Spurts (Slow Empty)', cls: 'is-cyan' });
    }
    if (def.scavenger) traits.push({ label: 'Vacuum & Rear Typed Shots', cls: 'is-cyan' });
    const projSet = new Set((def.barrels || []).filter((br) => !br.decorative).map((br) => br.proj));
    if (projSet.has('skimmerShell')) traits.push({ label: 'Skimmer Spinning Shells', cls: 'is-orange' });
    if (projSet.has('gliderShell')) traits.push({ label: 'Glider V-Wake Rockets', cls: 'is-cyan' });
    if (projSet.has('sidewinderShell')) traits.push({ label: 'Sidewinder Weaving Rockets', cls: 'is-orange' });
    if (projSet.has('autoShell')) traits.push({ label: 'Auto-Shell Turret Bullets', cls: 'is-gold' });
    if (projSet.has('trapShell')) traits.push({ label: 'Trap-Shell Wall Layer', cls: 'is-cyan' });
    if (projSet.has('swarmPod')) traits.push({ label: 'Swarm-Pod Carrier Shells', cls: 'is-violet' });
    if (def.smasher || def.cap12) traits.push({ label: '12/12 Stat Cap', cls: 'is-gold' });
    if (def.meleeDash) traits.push({ label: 'Click: Melee Dash', cls: 'is-orange' });
    if (def.mimicCannon) traits.push({ label: 'Fake Cannon Bait', cls: 'is-gold' });
    if (def.stealth) traits.push({ label: 'Stealth Cloak', cls: 'is-violet' });
    if (def.zoomAbility) traits.push({ label: 'R-Click: Scope Zoom', cls: 'is-cyan' });
    if (def.orbitTurretPods) traits.push({ label: `${def.orbitTurretPods}× Orbit Hitbox Cannons`, cls: 'is-gold' });
    if (def.necroConvert && NECRO_LABELS[def.necroConvert]) {
      traits.push({ label: `${NECRO_LABELS[def.necroConvert]} (${def.maxDrones || 24})`, cls: 'is-gold' });
    } else if (def.maxDrones) {
      traits.push({ label: `Max Drones: ${def.maxDrones}`, cls: 'is-cyan' });
    }
    if (def.orbitShields) traits.push({ label: `${def.orbitShields}× Orbit Shields`, cls: 'is-cyan' });
    if (def.shockwavePulse) traits.push({ label: 'Shockwave Slam', cls: 'is-orange' });
    if (def.hpMult >= 1.15) traits.push({ label: `HP ${Math.round(def.hpMult * 100)}%`, cls: '' });
    if (def.speedMult >= 1.10) traits.push({ label: `Speed ${Math.round(def.speedMult * 100)}%`, cls: '' });
    if (def.fovMult >= 1.15) traits.push({ label: `FOV ${Math.round(def.fovMult * 100)}%`, cls: '' });

    const nextNames = (def.upgrades || []).map((cid) => TANKS[cid]?.name).filter(Boolean);
    const nextLine = nextNames.length
      ? `Evolves into: <strong>${esc(nextNames.join(', '))}</strong>`
      : def.gojo
      ? '<span class="tt-final-tag">∞ STANDALONE ADMIN PATH · NO UPGRADES</span>'
      : def.tier === 10
      ? '<span class="tt-final-tag">★ MAX LEVEL 200 FINAL MEGASHIP</span>'
      : '';

    let swapWarn = '';
    if (currentPlayer && currentPlayer.specialKey && currentPlayer.specialLevel > 0 && def.specialStat !== currentPlayer.specialKey) {
      const refund = currentPlayer.specialLevel * getSpecialStatCost(currentPlayer.specialKey);
      swapWarn = `<div class="tt-swap-note">Swaps Special Stat → refunds +${refund} skill pts</div>`;
    }

    el.style.setProperty('--tt-accent', (typeof def.tier === 'number' && def.tier >= 7) ? '#b366ff' : accent);
    this.contentEl.innerHTML = `
      <div class="tt-tank-top">
        ${showPreview ? '<canvas class="tt-preview" width="84" height="84"></canvas>' : ''}
        <div class="tt-tank-hdr">
          <div class="tt-head">
            <span class="tt-title">${esc(def.name)}</span>
            <span class="tt-pill ${tierCls}">${esc(tierBadge)}</span>
          </div>
          ${def.branch ? `<div class="tt-branch">${esc(def.branch)}</div>` : ''}
        </div>
      </div>
      <div class="tt-desc">${esc(def.desc)}</div>
      ${spDef ? `
        <div class="tt-special-box" style="--sc:${spDef.color}">
          <span class="tt-special-lbl">★ Special: ${esc(spDef.label)}</span>
          <span class="tt-special-desc">${esc(spDef.desc)}</span>
          ${spDef.debuff ? `<span class="tt-special-debuff">▼ Tradeoff: ${esc(spDef.debuff)}</span>` : ''}
        </div>
      ` : ''}
      ${traits.length ? `<div class="tt-meta-row">${traits.slice(0, 6).map((tr) => `<span class="tt-chip ${tr.cls}">${esc(tr.label)}</span>`).join('')}</div>` : ''}
      ${swapWarn}
      ${pathNames && pathNames.length > 1 ? `<div class="tt-path">${esc(pathNames.join(' → '))}</div>` : ''}
      ${nextLine ? `<div class="tt-next">${nextLine}</div>` : ''}
      ${contextHint ? `<div class="tt-foot">${esc(contextHint)}</div>` : ''}
    `;

    if (showPreview) {
      const cv = this.contentEl.querySelector('.tt-preview');
      if (cv) {
        const previewColor = def.bodyColor || (currentPlayer ? currentPlayer.color : null);
        renderTankPreview(cv, tankId, -0.55, previewColor);
      }
    }

    this.positionNear(anchorEl, prefer, pointer, anchorXEl);
  }
}

export const tooltip = new LiepTooltip();
