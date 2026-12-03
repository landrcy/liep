// Instant Floating Rich Tooltip Controller for liep.io
// Powers hover tooltips on:
//  1) Bottom-left 1–9 Core Stats & [0] Class Special Stat bars
//  2) Top-left Evolution Upgrade Cards when leveling up
//  3) Skill Tree Nodes (Upward Tree, 360° Radial Wheel & Bosses/OP cards)

import { SPECIAL_STAT_DEFS, SPECIAL_STAT_COST } from './config.js?v=10';
import { TANKS, TIER_LEVELS } from './tanks.js?v=10';
import { renderTankPreview } from './renderer.js?v=10';

const NECRO_LABELS = {
  square: 'Revives Squares',
  triangle: 'Revives Triangles',
  octagon: 'Revives Octagons',
  everything: 'Revives Everything',
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

class LiepTooltip {
  constructor() {
    this.el = null;
    this.activeAnchor = null;
  }

  ensureEl() {
    if (this.el) return this.el;
    this.el = document.getElementById('liepTooltip');
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'liepTooltip';
      this.el.className = 'liep-tooltip';
      this.el.setAttribute('role', 'tooltip');
      this.el.hidden = true;
      document.body.appendChild(this.el);
    }
    return this.el;
  }

  hide() {
    this.activeAnchor = null;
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
      // If a tree node is zoomed tiny, anchor smoothly near pointer if inside/near viewport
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
      // 'auto': smart placement for Skill Tree nodes (prefer right -> left -> above -> below)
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
  }

  // ==================== 1. CORE STAT TOOLTIP (1–9) ====================
  showStat(anchorEl, statDef, hotkeyNum, player, engine) {
    if (!statDef || !player) return;
    const el = this.ensureEl();
    this.activeAnchor = anchorEl;
    const val = player.stats[statDef.key] || 0;
    const cap = engine.getStatCap(player);
    const def = TANKS[player.classId] || TANKS.tank;

    let liveBonus = '';
    if (statDef.key === 'maxHp') liveBonus = `Current Max HP: ${Math.round(player.maxHp)}`;
    else if (statDef.key === 'bodyDmg') liveBonus = `Current Body Dmg: ${Math.round(player.bodyDmg)}`;
    else if (statDef.key === 'regen') liveBonus = `Regen Rate: ${(0.8 + val * 1.4).toFixed(1)}% HP/s (after 2.5s)`;
    else if (statDef.key === 'knockback') liveBonus = `Knockback Force: ${Math.round((1 + val * 0.28) * 100)}%`;
    else if (statDef.key === 'reload') liveBonus = `Reload Mult: ${(1 / Math.pow(0.915, val)).toFixed(2)}×`;
    else if (statDef.key === 'moveSpd') liveBonus = `Move Bonus: +${val * 21} base spd`;
    else if (statDef.key === 'bulletDmg') liveBonus = `Bullet Dmg Base: ${(8 + val * 4.2).toFixed(1)}`;
    else if (statDef.key === 'bulletPen') liveBonus = `Bullet Pen HP: ${(10 + val * 7.5).toFixed(1)}`;
    else if (statDef.key === 'bulletSpd') liveBonus = `Bullet Base Spd: ${440 + val * 52}`;

    const capNote = (def.smasher || def.cap12) ? '12-pip class cap' : '8-pip cap';

    el.style.setProperty('--tt-accent', statDef.color);
    el.innerHTML = `
      <div class="tt-head">
        <span class="tt-title">${esc(statDef.label)}</span>
        <span class="tt-pill" style="color:${statDef.color};border-color:${statDef.color}">${val} / ${cap}</span>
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

  // ==================== 2. CLASS SPECIAL STAT TOOLTIP ([0]) ====================
  showSpecialStat(anchorEl, spDef, player, engine) {
    if (!spDef || !player) return;
    const el = this.ensureEl();
    this.activeAnchor = anchorEl;
    const val = player.specialLevel || 0;
    const cap = engine.getSpecialCap(player);
    const def = TANKS[player.classId] || TANKS.tank;
    const isOc = engine.admin.overclock;

    let liveDetail = '';
    if (spDef.key === 'electricRange') {
      const baseR = def.baseChainRange || 110;
      liveDetail = `Jump Range: ${baseR + val * 48}px (+48px/pip) · Chains through enemy bullets!`;
    } else if (spDef.key === 'prismPierce') {
      liveDetail = val === 0
        ? 'Current Pierce: 1 target (stops on first hit — upgrade to pierce!)'
        : `Current Pierce: ${1 + val} targets per beam`;
    } else if (spDef.key === 'necroCap') {
      liveDetail = `Bonus Revived Cap: +${val * 4} drones · +${val * 16}% drone HP`;
    } else if (spDef.key === 'droneCap') {
      liveDetail = `Bonus Drones: +${val * 2} · +${val * 9}% drone speed`;
    } else if (spDef.key === 'dashPower') {
      liveDetail = `Dash Boost: +${val * 18}% power · -${Math.round((1 - Math.pow(0.89, val)) * 100)}% cooldown`;
    } else if (spDef.key === 'clusterYield') {
      liveDetail = `Bonus Shrapnel: +${val} bomblets · +${val * 8}% blast power`;
    } else if (spDef.key === 'railPierce') {
      liveDetail = `Rail Bonus: +${val * 11}% speed · +${val * 24}% pierce HP`;
    } else if (spDef.key === 'sniperZoom') {
      liveDetail = `Scope Bonus: +${(val * 7.5).toFixed(1)}% FOV · +${val * 8}% bullet speed`;
    } else if (spDef.key === 'vortexPull') {
      liveDetail = `Gravity Pull: +${val * 24}% force · +${val * 14}% pull radius`;
    } else if (spDef.key === 'bladeArc') {
      liveDetail = `Boomerang Bonus: +${val * 18}% durability · +${val * 16}% flight time`;
    } else if (spDef.key === 'trapLife') {
      liveDetail = `Trap Bonus: +${val * 22}% duration · +${val * 18}% trap HP`;
    } else if (spDef.key === 'thrusterBoost') {
      liveDetail = `Jet Bonus: +${val * 18}% rear thrust · +${(val * 4.5).toFixed(1)}% speed`;
    } else if (spDef.key === 'turretLock') {
      liveDetail = `Turret Bonus: +${val * 16}% range · +${Math.round((1 / Math.pow(0.91, val) - 1) * 100)}% fire rate`;
    } else if (spDef.key === 'bulletSpread') {
      liveDetail = `Spread Tightness: -${Math.round((1 - Math.pow(0.76, val)) * 100)}% spread`;
    } else if (spDef.key === 'shellMass') {
      liveDetail = `Heavy Shell: +${(val * 7.5).toFixed(1)}% size · +${val * 9}% dmg · +${val * 16}% knockback`;
    }

    const costTxt = isOc ? 'FREE (Overclock)' : `${SPECIAL_STAT_COST} skill pts / pip`;
    el.style.setProperty('--tt-accent', spDef.color);
    el.innerHTML = `
      <div class="tt-head">
        <span class="tt-title" style="color:${spDef.color}">★ ${esc(spDef.label)}</span>
        <span class="tt-pill" style="color:${spDef.color};border-color:${spDef.color}">${val} / ${cap}</span>
      </div>
      <div class="tt-desc">${esc(spDef.desc)}</div>
      ${liveDetail ? `<div class="tt-meta-row"><span class="tt-chip">${esc(liveDetail)}</span></div>` : ''}
      <div class="tt-foot">Press <kbd>0</kbd> (${costTxt}) · Auto-swaps &amp; refunds pts if your class path changes</div>
    `;
    this.positionNear(anchorEl, 'right');
  }

  // ==================== 3. CLASS TOOLTIP (EVOLUTION CARDS & SKILL TREE!) ====================
  showTank(anchorEl, tankId, opts = {}) {
    const def = TANKS[tankId];
    if (!def) return;
    const el = this.ensureEl();
    this.activeAnchor = anchorEl;

    const {
      accent = '#5ad8ff',
      prefer = 'auto',
      pointer = null,
      anchorXEl = null,
      showPreview = true,
      pathNames = null,
      currentPlayer = null,
      contextHint = '',
    } = opts;

    const reqLv = typeof def.tier === 'number' ? (TIER_LEVELS[def.tier] || 1) : null;
    const tierBadge = def.tier === 7
      ? 'FINAL · LV 125'
      : def.tier === 6
      ? 'TIER 6 · LV 90'
      : def.tier === 5
      ? 'APEX · LV 60'
      : typeof def.tier === 'number'
      ? `TIER ${def.tier} · LV ${reqLv}`
      : (def.branch || 'SPECIAL').toUpperCase();

    const tierCls = def.tier === 7 ? 'is-mythic' : (def.tier === 5 || def.tier === 6) ? 'is-apex' : '';
    const spDef = def.specialStat ? SPECIAL_STAT_DEFS[def.specialStat] : null;

    // Derive crisp gameplay traits automatically from tank definition
    const traits = [];
    if (def.smasher || def.cap12) traits.push({ label: '12/12 Stat Cap', cls: 'is-gold' });
    if (def.meleeDash) traits.push({ label: 'Click: Melee Dash', cls: 'is-orange' });
    if (def.stealth) traits.push({ label: 'Stealth Cloak', cls: 'is-violet' });
    if (def.zoomAbility) traits.push({ label: 'R-Click: Scope Zoom', cls: 'is-cyan' });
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
      : def.tier === 7
      ? '<span class="tt-final-tag">★ MAX LEVEL 125 FINAL EVOLUTION</span>'
      : '';

    let swapWarn = '';
    if (currentPlayer && currentPlayer.specialKey && currentPlayer.specialLevel > 0 && def.specialStat !== currentPlayer.specialKey) {
      const refund = currentPlayer.specialLevel * SPECIAL_STAT_COST;
      swapWarn = `<div class="tt-swap-note">Swaps Special Stat → refunds +${refund} skill pts</div>`;
    }

    el.style.setProperty('--tt-accent', def.tier === 7 ? '#c084fc' : accent);
    el.innerHTML = `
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
        </div>
      ` : ''}
      ${traits.length ? `<div class="tt-meta-row">${traits.slice(0, 6).map((tr) => `<span class="tt-chip ${tr.cls}">${esc(tr.label)}</span>`).join('')}</div>` : ''}
      ${swapWarn}
      ${pathNames && pathNames.length > 1 ? `<div class="tt-path">${esc(pathNames.join(' → '))}</div>` : ''}
      ${nextLine ? `<div class="tt-next">${nextLine}</div>` : ''}
      ${contextHint ? `<div class="tt-foot">${esc(contextHint)}</div>` : ''}
    `;

    if (showPreview) {
      const cv = el.querySelector('.tt-preview');
      if (cv) {
        const previewColor = def.bodyColor || (currentPlayer ? currentPlayer.color : null);
        renderTankPreview(cv, tankId, -0.55, previewColor);
      }
    }

    this.positionNear(anchorEl, prefer, pointer, anchorXEl);
  }
}

export const tooltip = new LiepTooltip();
