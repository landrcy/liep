// Interactive Diep.io-Style Branching Visual Upgrade Tree (Y Modal)
// High-performance cached-sprite DOM graph across Tiers 1 -> 10 (Lv 1..200 Final Megaship)
// + Secret Admin-Panel-Only 20-Stage Branching Tree, curved SVG branch connectors,
// Linear Upward Tree & 360° Radial Wheel modes, O(lineage) hover tracing, and progressive batched sprite hydration.

import { SPECIAL_STAT_DEFS } from './config.js?v=48';
import { TANKS, ALL_TANK_LIST, TIER_LEVELS, ADMIN_STAGE_LEVELS } from './tanks.js?v=48';
import { getTankPreviewDataURL } from './renderer.js?v=48';
import { tooltip } from './tooltip.js?v=48';
import { progression } from './progression.js?v=48';

export const BRANCH_TABS = [
  { id: 'all',          label: 'Full Tree',             color: '#ffffff' },
  { id: 'twin',         label: 'Twin',                  color: '#5ad8ff' },
  { id: 'sniper',       label: 'Sniper',                color: '#6be88b' },
  { id: 'machine_gun',  label: 'Machine Gun',           color: '#ff7d7d' },
  { id: 'flank_guard',  label: 'Flank',                 color: '#ffe869' },
  { id: 'artificer',    label: 'Artificer',             color: '#7b9dff' },
  { id: 'stratagier',   label: 'Stratagier',            color: '#38f2c2' },
  { id: 'trickster',    label: 'Trickster',             color: '#e879f9' },
  { id: 'reflecter',    label: 'Reflecter',             color: '#67e8f9' },
  { id: 'scavenger',    label: 'Scavenger',             color: '#34d399' },
  { id: 'smol',         label: 'Smol',                  color: '#38bdf8' },
  { id: 'brawler',      label: 'Melee',                 color: '#ffab6b' },
  { id: 'special',      label: 'Bosses & OP',           color: '#f59e0b' },
  { id: 'admin_secret', label: '★ Secret Admin (20T)',  color: '#facc15', secretAdmin: true },
];

const BRANCH_COLORS = {
  twin: '#5ad8ff',
  sniper: '#6be88b',
  machine_gun: '#ff7d7d',
  flank_guard: '#ffe869',
  artificer: '#7b9dff',
  stratagier: '#38f2c2',
  trickster: '#e879f9',
  reflecter: '#67e8f9',
  scavenger: '#34d399',
  smol: '#38bdf8',
  brawler: '#ffab6b',
  tank: '#00b2e1',
  // Secret Admin Path pillar hues
  admin_s01_seed: '#facc15',
  admin_s02_hellfire: '#fb7185',
  admin_s02_starlance: '#38bdf8',
  admin_s02_overhive: '#c084fc',
  admin_s02_chronoram: '#34d399',
};

const BRANCH_LABELS = {
  twin: 'TWIN, SHOTGUN & LAUNCHER',
  sniper: 'SNIPER, DRONE & JAVELIN',
  machine_gun: 'MACHINE GUN, LAUNCHER & BLOATED',
  flank_guard: 'FLANK, TRI-ANGLE & AUTO',
  artificer: 'ARTIFICER & DYNAMO',
  stratagier: 'STRATAGIER & SAPPER',
  trickster: 'TRICKSTER (LV 20) — SCALER, STALL, AMALGAM & HELIX',
  reflecter: 'REFLECTER (LV 20) — MIRROR WALLS & INFINITY AURA',
  scavenger: 'SCAVENGER & HARVESTER',
  smol: 'SMOL SQUAD (LV 25 SKIP)',
  brawler: 'MELEE & SMASHER (LV 20)',
  admin_s02_hellfire: 'I · BULLET HELL',
  admin_s02_starlance: 'II · HYPER-RAIL',
  admin_s02_overhive: 'III · COSMIC HIVE',
  admin_s02_chronoram: 'IV · CHRONO-SIEGE',
};

const TIER_META = [
  { tier: 1,  title: 'TIER 1',   sub: 'LV 1' },
  { tier: 2,  title: 'TIER 2',   sub: 'LV 15' },
  { tier: 3,  title: 'TIER 3',   sub: 'LV 30' },
  { tier: 4,  title: 'TIER 4',   sub: 'LV 45' },
  { tier: 5,  title: 'TIER 5',   sub: 'LV 60 APEX' },
  { tier: 6,  title: 'TIER 6',   sub: 'LV 90' },
  { tier: 7,  title: 'TIER 7',   sub: 'LV 125 MYTHIC' },
  { tier: 8,  title: 'TIER 8',   sub: 'LV 150 SOVEREIGN' },
  { tier: 9,  title: 'TIER 9',   sub: 'LV 175 TITAN' },
  { tier: 10, title: 'MEGASHIP', sub: 'LV 200 FINAL' },
];

const ADMIN_TIER_META = Array.from({ length: 20 }, (_, i) => {
  const s = i + 1;
  const lv = ADMIN_STAGE_LEVELS[s] || 1;
  const title = s === 20 ? 'GODHEAD' : s === 19 ? 'DEMIURGE' : s === 1 ? 'SEED' : `STAGE ${s}`;
  const sub = s === 20 ? `LV ${lv} FINAL` : `LV ${lv}`;
  return { tier: s, title, sub };
});

const MAX_TIER = 10;
const ADMIN_MAX_TIER = 20;
const NODE_W = 112;
const NODE_H = 82;
const TIER_STEP_Y = 152;
const ADMIN_TIER_STEP_Y = 138;
const TRUNK_LIFT = 26;
const PAD_TOP = 64;
const PAD_BOTTOM = 66;
const PAD_LEFT = 76;
const PAD_RIGHT = 76;
const LEAF_STEP_X = 126;
const BRANCH_GAP_X = 52;
const MIN_ZOOM = 0.04;
const MAX_ZOOM = 1.55;

function tierStageY(tier, maxTier = MAX_TIER, stepY = TIER_STEP_Y) {
  const base = PAD_TOP + NODE_H * 0.5 + (maxTier - tier) * stepY;
  return tier === 1 ? base + TRUNK_LIFT : base;
}

// Concentric ring radii for 360° Radial Tree mode (guaranteed 0 overlaps across all ~568 playable tanks!)
const RADIAL_R = [0, 0, 310, 740, 1520, 1980, 2320, 2680, 3000, 3290, 3580];
const RADIAL_PAD = 185;

export class ClassTreeView {
  constructor(engine, ui) {
    this.engine = engine;
    this.ui = ui;
    this.activeBranch = 'all';
    this.layoutMode = 'linear'; // 'linear' | 'radial'
    this.query = '';

    // Pan & Zoom camera transform for the tree stage
    this.scale = 0.65;
    this.panX = 0;
    this.panY = 0;
    this.targetScale = 0.65;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.animFrame = null;
    this.lastAnimTime = 0;
    this.stageW = 1280;
    this.stageH = 1150;
    this.dragging = false;
    this.dragMoved = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.panStartX = 0;
    this.panStartY = 0;

    this.nodeMap = new Map(); // id -> { x, y, el, branchRoot }
    this.edgeEls = [];        // { from, to, isPrimary, el }
    this.rulerItems = [];     // { el, stageY }
    this.rulerKind = '';
    this._litEls = [];        // Active O(lineage) highlighted elements for instant clear!
    this._matchEls = [];      // Active search highlighted elements
    this._hydrateGen = 0;     // Monotonic batch hydration token
    this._hydrateRaf = null;
    this._searchTimer = null;

    this.el = {
      modal: document.getElementById('treeModal'),
      tabs: document.getElementById('treeBranchTabs'),
      search: document.getElementById('treeSearch'),
      closeBtn: document.getElementById('treeCloseBtn'),
      layoutLinearBtn: document.getElementById('treeLayoutLinear'),
      layoutRadialBtn: document.getElementById('treeLayoutRadial'),
      zoomOutBtn: document.getElementById('treeZoomOut'),
      zoomInBtn: document.getElementById('treeZoomIn'),
      zoomResetBtn: document.getElementById('treeZoomReset'),
      zoomFitBtn: document.getElementById('treeZoomFit'),
      viewport: document.getElementById('treeViewport'),
      tierRuler: document.getElementById('treeTierRuler'),
      stage: document.getElementById('treeStage'),
      specialView: document.getElementById('treeSpecialView'),
      inspector: document.getElementById('treeInspector'),
    };

    this.buildBranchTabs();
    this.buildTierRuler(false);
    this.bindEvents();
  }

  isAdminUnlocked() {
    const adm = this.ui?.adminPanel;
    const p = this.engine?.player;
    return !!(
      (adm && (adm.isOpen || adm.openedOnce))
      || (p && TANKS[p.classId]?.adminOnly)
    );
  }

  isOpen() {
    return !this.el.modal.hidden;
  }

  open(branchOverride = null) {
    if (branchOverride) {
      this.activeBranch = branchOverride;
      if (branchOverride !== 'all' && branchOverride !== 'special') {
        this.layoutMode = 'linear';
      }
    }
    this.syncSecretTabVisibility();
    this.el.modal.hidden = false;
    this.render();
  }

  openAdminSecretTree() {
    this.open('admin_secret');
  }

  close() {
    tooltip.hide();
    this.stopCameraAnim();
    this.cancelHydration();
    this.el.modal.hidden = true;
    this.el.search.blur();
  }

  toggle(force) {
    const show = typeof force === 'boolean' ? force : this.el.modal.hidden;
    if (show) this.open();
    else this.close();
  }

  cancelHydration() {
    this._hydrateGen++;
    if (this._hydrateRaf !== null) {
      cancelAnimationFrame(this._hydrateRaf);
      this._hydrateRaf = null;
    }
  }

  // Time-budgeted progressive sprite hydration: paints closest visible icons within ~7ms on frame 0,
  // then streams remaining offscreen icons in <=7ms chunks per frame so UI stays locked at 60fps!
  hydrateSprites(items) {
    this.cancelHydration();
    if (!items || !items.length) return;
    const gen = this._hydrateGen;
    let idx = 0;

    const drainBudget = (budgetMs) => {
      const start = performance.now();
      while (idx < items.length) {
        const it = items[idx++];
        it.img.src = getTankPreviewDataURL(it.id, it.size);
        if (idx % 4 === 0 && (performance.now() - start) >= budgetMs) break;
      }
    };

    drainBudget(7);
    if (idx >= items.length) return;

    const step = () => {
      if (gen !== this._hydrateGen || this.el.modal.hidden) {
        this._hydrateRaf = null;
        return;
      }
      drainBudget(7);
      if (idx < items.length) {
        this._hydrateRaf = requestAnimationFrame(step);
      } else {
        this._hydrateRaf = null;
      }
    };
    this._hydrateRaf = requestAnimationFrame(step);
  }

  stopCameraAnim() {
    if (this.animFrame !== null) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
    this.lastAnimTime = 0;
  }

  setCameraImmediate(scale, panX, panY) {
    this.stopCameraAnim();
    this.scale = this.targetScale = scale;
    this.panX = this.targetPanX = panX;
    this.panY = this.targetPanY = panY;
    this.applyTransform();
  }

  animateCameraTo(scale, panX, panY) {
    this.targetScale = scale;
    this.targetPanX = panX;
    this.targetPanY = panY;
    this.startCameraAnim();
  }

  startCameraAnim() {
    if (this.animFrame !== null) return;
    this.lastAnimTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.12, Math.max(0.001, (now - this.lastAnimTime) / 1000));
      this.lastAnimTime = now;
      const alpha = 1 - Math.exp(-9.0 * dt);
      this.scale += (this.targetScale - this.scale) * alpha;
      this.panX += (this.targetPanX - this.panX) * alpha;
      this.panY += (this.targetPanY - this.panY) * alpha;

      const done = Math.abs(this.targetScale - this.scale) < 0.0008
        && Math.abs(this.targetPanX - this.panX) < 0.6
        && Math.abs(this.targetPanY - this.panY) < 0.6;

      if (done) {
        this.scale = this.targetScale;
        this.panX = this.targetPanX;
        this.panY = this.targetPanY;
        this.applyTransform();
        this.animFrame = null;
        this.lastAnimTime = 0;
        return;
      }

      this.applyTransform();
      this.animFrame = requestAnimationFrame(tick);
    };
    this.animFrame = requestAnimationFrame(tick);
  }

  buildBranchTabs() {
    this.el.tabs.innerHTML = '';
    for (const tab of BRANCH_TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tree-btab${tab.id === this.activeBranch ? ' is-active' : ''}${tab.secretAdmin ? ' is-secret-admin' : ''}`;
      btn.dataset.branch = tab.id;
      btn.style.setProperty('--bc', tab.color);
      btn.textContent = tab.label;
      if (tab.secretAdmin) btn.hidden = true;
      btn.addEventListener('click', () => {
        tooltip.hide();
        this.activeBranch = tab.id;
        if (tab.id !== 'all' && tab.id !== 'special' && this.layoutMode === 'radial') {
          this.layoutMode = 'linear';
        }
        this.syncHeaderControls();
        this.render();
      });
      this.el.tabs.appendChild(btn);
    }
  }

  syncSecretTabVisibility() {
    const unlocked = this.isAdminUnlocked();
    const secretBtn = this.el.tabs.querySelector('[data-branch="admin_secret"]');
    if (secretBtn) secretBtn.hidden = !unlocked;
    if (!unlocked && this.activeBranch === 'admin_secret') {
      this.activeBranch = 'all';
    }
  }

  buildTierRuler(isAdminTree = false) {
    const kind = isAdminTree ? 'admin' : 'normal';
    if (this.rulerKind === kind && this.rulerItems.length) return;
    this.rulerKind = kind;
    this.el.tierRuler.innerHTML = '';
    const meta = isAdminTree ? ADMIN_TIER_META : TIER_META;
    const maxT = isAdminTree ? ADMIN_MAX_TIER : MAX_TIER;
    const stepY = isAdminTree ? ADMIN_TIER_STEP_Y : TIER_STEP_Y;
    this.rulerItems = meta.map((tm) => {
      const el = document.createElement('div');
      const cls = isAdminTree
        ? (tm.tier >= 16 ? ' is-mythic' : tm.tier >= 10 ? ' is-apex' : '')
        : (tm.tier >= 8 ? ' is-mythic' : (tm.tier >= 5 && tm.tier <= 7) ? ' is-apex' : '');
      el.className = `tree-ruler-col${cls}`;
      el.innerHTML = `<span>${tm.title}</span><small>${tm.sub}</small>`;
      this.el.tierRuler.appendChild(el);
      return { el, stageY: tierStageY(tm.tier, maxT, stepY) };
    });
  }

  syncHeaderControls() {
    this.syncSecretTabVisibility();
    for (const b of this.el.tabs.querySelectorAll('.tree-btab')) {
      b.classList.toggle('is-active', b.dataset.branch === this.activeBranch);
    }
    const isRadial = this.layoutMode === 'radial' && this.activeBranch === 'all';
    this.el.layoutLinearBtn.classList.toggle('is-active', !isRadial);
    this.el.layoutRadialBtn.classList.toggle('is-active', isRadial);
  }

  bindEvents() {
    this.el.closeBtn.addEventListener('click', () => this.close());
    this.el.modal.addEventListener('click', (e) => {
      if (e.target === this.el.modal) this.close();
    });

    this.el.search.addEventListener('input', () => {
      clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => {
        this.query = this.el.search.value.trim().toLowerCase();
        if (this.activeBranch === 'special') {
          this.renderSpecialGrid();
        } else {
          this.applySearchFilter();
        }
      }, 75);
    });

    this.el.layoutLinearBtn.addEventListener('click', () => {
      tooltip.hide();
      if (this.activeBranch === 'special') this.activeBranch = 'all';
      this.layoutMode = 'linear';
      this.syncHeaderControls();
      this.render();
    });

    this.el.layoutRadialBtn.addEventListener('click', () => {
      tooltip.hide();
      this.activeBranch = 'all';
      this.layoutMode = 'radial';
      this.syncHeaderControls();
      this.render();
    });

    this.el.zoomInBtn.addEventListener('click', () => this.zoomBy(1.14));
    this.el.zoomOutBtn.addEventListener('click', () => this.zoomBy(1 / 1.14));
    this.el.zoomResetBtn.addEventListener('click', () => this.focusSmart(0.85, true));
    this.el.zoomFitBtn.addEventListener('click', () => this.fitAll(true));

    const vp = this.el.viewport;
    vp.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || this.activeBranch === 'special') return;
      tooltip.hide();
      this.stopCameraAnim();
      this.targetScale = this.scale;
      this.targetPanX = this.panX;
      this.targetPanY = this.panY;
      this.dragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.panStartX = this.panX;
      this.panStartY = this.panY;
      vp.classList.add('is-dragging');
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) this.dragMoved = true;
      this.panX = this.targetPanX = this.panStartX + dx;
      this.panY = this.targetPanY = this.panStartY + dy;
      this.applyTransform();
    });

    window.addEventListener('mouseup', () => {
      if (!this.dragging) return;
      this.dragging = false;
      this.el.viewport.classList.remove('is-dragging');
    });

    vp.addEventListener('dblclick', (e) => {
      if (e.target.closest('.tree-node') || this.activeBranch === 'special') return;
      this.fitAll(true);
    });

    vp.addEventListener('wheel', (e) => {
      if (this.activeBranch === 'special') return;
      e.preventDefault();
      tooltip.hide();
      const rect = vp.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const rawDy = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaMode === 2 ? e.deltaY * 320 : e.deltaY;
      const dy = Math.max(-90, Math.min(90, rawDy));
      const sensitivity = e.ctrlKey ? 0.0016 : 0.00105;
      const factor = Math.exp(-dy * sensitivity);
      const nextScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.targetScale * factor));
      const ratio = nextScale / this.targetScale;
      const nextPanX = mx - (mx - this.targetPanX) * ratio;
      const nextPanY = my - (my - this.targetPanY) * ratio;
      this.animateCameraTo(nextScale, nextPanX, nextPanY);
    }, { passive: false });
  }

  zoomBy(factor) {
    if (this.activeBranch === 'special') return;
    tooltip.hide();
    const rect = this.el.viewport.getBoundingClientRect();
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.5;
    const nextScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.targetScale * factor));
    const ratio = nextScale / this.targetScale;
    const nextPanX = cx - (cx - this.targetPanX) * ratio;
    const nextPanY = cy - (cy - this.targetPanY) * ratio;
    this.animateCameraTo(nextScale, nextPanX, nextPanY);
  }

  applyTransform() {
    this.el.stage.style.transform = `translate3d(${this.panX.toFixed(1)}px, ${this.panY.toFixed(1)}px, 0) scale(${this.scale.toFixed(4)})`;
    this.el.zoomResetBtn.textContent = `${Math.round(this.scale * 100)}%`;

    const isLinear = !(this.layoutMode === 'radial' && this.activeBranch === 'all');
    const showRuler = isLinear && this.scale >= 0.14;
    this.el.tierRuler.hidden = !showRuler;
    this.el.tierRuler.classList.toggle('is-compact', this.scale < 0.34);
    if (showRuler) {
      for (let i = 0; i < this.rulerItems.length; i++) {
        const item = this.rulerItems[i];
        const vy = this.panY + item.stageY * this.scale;
        item.el.style.transform = `translate3d(0, ${vy.toFixed(1)}px, 0) translateY(-50%)`;
      }
    }
  }

  fitAll(animate = false) {
    const rect = this.el.viewport.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const isRadial = this.layoutMode === 'radial' && this.activeBranch === 'all';
    const estScale = Math.min((rect.width - 36) / this.stageW, (rect.height - 28) / this.stageH);
    const leftPad = (isRadial || estScale < 0.14) ? 18 : 104;
    const rightPad = 18;
    const availW = Math.max(120, rect.width - leftPad - rightPad);
    const availH = Math.max(120, rect.height - 28);
    const sx = availW / this.stageW;
    const sy = availH / this.stageH;
    const nextScale = Math.max(MIN_ZOOM, Math.min(1.02, Math.min(sx, sy)));
    const nextPanX = leftPad + Math.max(0, (availW - this.stageW * nextScale) * 0.5);
    const nextPanY = 14 + Math.max(0, (availH - this.stageH * nextScale) * 0.5);
    if (animate) this.animateCameraTo(nextScale, nextPanX, nextPanY);
    else this.setCameraImmediate(nextScale, nextPanX, nextPanY);
  }

  focusSmart(preferredScale = null, animate = false) {
    const rect = this.el.viewport.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    if (this.activeBranch === 'admin_secret' && !preferredScale) {
      // Focus cleanly on the bottom Seed -> Stage 8 view (or current Admin tank!) at readable scale
      const leftPad = 104;
      const nextScale = 0.56;
      const curId = this.engine.player?.classId;
      const targetNode = (curId && this.nodeMap.get(curId)) || this.nodeMap.get('admin_s01_seed');
      const centerX = leftPad + (rect.width - leftPad) * 0.5;
      const nextPanX = targetNode ? (centerX - targetNode.x * nextScale) : (centerX - this.stageW * 0.5 * nextScale);
      const anchorY = targetNode === this.nodeMap.get('admin_s01_seed') ? rect.height * 0.85 : rect.height * 0.5;
      const nextPanY = targetNode ? (anchorY - targetNode.y * nextScale) : 14;
      if (animate) this.animateCameraTo(nextScale, nextPanX, nextPanY);
      else this.setCameraImmediate(nextScale, nextPanX, nextPanY);
      return;
    }

    if ((this.activeBranch !== 'all' || this.layoutMode === 'radial') && !preferredScale) {
      this.fitAll(animate);
      return;
    }

    const leftPad = 104;
    const fitHScale = (rect.height - 26) / this.stageH;
    const nextScale = preferredScale || Math.max(0.42, Math.min(0.86, fitHScale));
    const curId = this.engine.player?.classId;
    const rootId = this.activeBranch === 'admin_secret' ? 'admin_s01_seed' : 'tank';
    const targetNode = (curId && this.nodeMap.get(curId)) || this.nodeMap.get(rootId);
    const centerX = leftPad + (rect.width - leftPad) * 0.5;
    let nextPanX, nextPanY;
    if (targetNode) {
      nextPanX = centerX - targetNode.x * nextScale;
      if (preferredScale) {
        const anchorY = targetNode === this.nodeMap.get(rootId) ? rect.height * 0.84 : rect.height * 0.5;
        nextPanY = anchorY - targetNode.y * nextScale;
      } else {
        nextPanY = (rect.height - this.stageH * nextScale) * 0.5;
      }
    } else {
      nextPanX = centerX - this.stageW * 0.5 * nextScale;
      nextPanY = (rect.height - this.stageH * nextScale) * 0.5;
    }
    if (animate) this.animateCameraTo(nextScale, nextPanX, nextPanY);
    else this.setCameraImmediate(nextScale, nextPanX, nextPanY);
  }

  panToNode(id) {
    const node = this.nodeMap.get(id);
    if (!node) return;
    const rect = this.el.viewport.getBoundingClientRect();
    const isLinear = !(this.layoutMode === 'radial' && this.activeBranch === 'all');
    const leftPad = isLinear ? 104 : 0;
    const nextScale = Math.max(this.targetScale, 0.72);
    const nextPanX = leftPad + (rect.width - leftPad) * 0.5 - node.x * nextScale;
    const nextPanY = rect.height * 0.5 - node.y * nextScale;
    this.animateCameraTo(nextScale, nextPanX, nextPanY);
  }

  // ==================== CANONICAL BRANCH OWNERSHIP ====================
  getCanonicalBranchMap() {
    if (this._canonicalBranchMap) return this._canonicalBranchMap;
    const home = new Map(Object.entries({
      twin: 'twin', triple_shot: 'twin', twin_flank: 'twin', shotgun: 'twin', twin_launcher: 'twin',
      sniper: 'sniper', assassin: 'sniper', hunter: 'sniper', overseer: 'sniper', trapper: 'sniper', javelin: 'sniper',
      machine_gun: 'machine_gun', destroyer: 'machine_gun', gunner: 'machine_gun', sprayer: 'machine_gun', bloated: 'machine_gun', launcher: 'machine_gun',
      flank_guard: 'flank_guard', tri_angle: 'flank_guard', quad_tank: 'flank_guard', auto_3: 'flank_guard', hexa_tank: 'flank_guard', jet_guard: 'flank_guard',
      artificer: 'artificer', arc_coil: 'artificer', prism: 'artificer', graviton: 'artificer', dynamo: 'artificer', propulsor: 'artificer',
      stratagier: 'stratagier', grand_stratagier: 'stratagier', electric_gate: 'stratagier', snare_layer: 'stratagier', sapper: 'stratagier', tactician: 'stratagier',
      trickster: 'trickster', scaler: 'trickster', stallshot: 'trickster', amalgam: 'trickster', helix: 'trickster',
      reflecter: 'reflecter', aegis_mirror: 'reflecter', prism_parry: 'reflecter', veil_warden: 'reflecter',
      scavenger: 'scavenger', gulper: 'scavenger', recycler: 'scavenger', siphon: 'scavenger', combustor: 'scavenger', harvester: 'scavenger',
      brawler: 'brawler', smasher: 'brawler', charger: 'brawler', vanguard: 'brawler', rocket_ram: 'brawler', aegis_ram: 'brawler',
      smol: 'smol',
      megaship_twin: 'twin', megaship_twin_flak: 'twin', megaship_twin_barrage: 'twin', megaship_twin_shotgun: 'twin', megaship_twin_armada: 'twin',
      megaship_sniper: 'sniper', megaship_sniper_hive: 'sniper', megaship_sniper_rail: 'sniper', megaship_sniper_necro: 'sniper', megaship_sniper_fortress: 'sniper',
      megaship_mg: 'machine_gun', megaship_mg_deluge: 'machine_gun', megaship_mg_vulcan: 'machine_gun', megaship_mg_annihilator: 'machine_gun', megaship_mg_rocketry: 'machine_gun',
      megaship_flank: 'flank_guard', megaship_flank_comet: 'flank_guard', megaship_flank_booster: 'flank_guard', megaship_flank_octo: 'flank_guard',
      megaship_artificer: 'artificer', megaship_artificer_void: 'artificer', megaship_artificer_tesla: 'artificer', megaship_artificer_prism: 'artificer', megaship_artificer_gravity: 'artificer',
      megaship_stratagier: 'stratagier', megaship_stratagier_web: 'stratagier', megaship_stratagier_splitter: 'stratagier', megaship_stratagier_minefield: 'stratagier',
      megaship_trickster_scaler: 'trickster', megaship_trickster_stall: 'trickster', megaship_trickster_amalgam: 'trickster', megaship_trickster_helix: 'trickster',
      megaship_reflecter_bastion: 'reflecter', megaship_reflecter_prism: 'reflecter', megaship_reflecter_infinity: 'reflecter',
      megaship_scavenger: 'scavenger', megaship_scavenger_reactor: 'scavenger', megaship_scavenger_maw: 'scavenger', megaship_scavenger_carrier: 'scavenger',
      megaship_melee: 'brawler', megaship_melee_eclipse: 'brawler', megaship_melee_spike: 'brawler', megaship_melee_aegis: 'brawler',
      smol_final_boss: 'smol', smol_final_eclipse: 'smol', smol_final_gunfleet: 'smol', smol_final_ironwing: 'smol',
      zeus: 'artificer', arc_monarch: 'artificer', storm_archon: 'artificer',
    }));

    for (const [id, def] of Object.entries(TANKS)) {
      if (def.adminOnly || typeof def.tier !== 'number') continue;
      if (def.treeBranch) home.set(id, def.treeBranch);
      else if (id.startsWith('twin_t')) home.set(id, 'twin');
      else if (id.startsWith('sniper_t')) home.set(id, 'sniper');
      else if (id.startsWith('mg_t')) home.set(id, 'machine_gun');
      else if (id.startsWith('flank_t')) home.set(id, 'flank_guard');
      else if (id.startsWith('art_t')) home.set(id, 'artificer');
      else if (id.startsWith('strat_t')) home.set(id, 'stratagier');
      else if (id.startsWith('trick_t')) home.set(id, 'trickster');
      else if (id.startsWith('reflect_t')) home.set(id, 'reflecter');
      else if (id.startsWith('scav_t')) home.set(id, 'scavenger');
      else if (id.startsWith('melee_t')) home.set(id, 'brawler');
      else if (id.startsWith('smol_')) home.set(id, 'smol');
    }

    const q = [...home.keys()].filter((id) => TANKS[id]);
    while (q.length) {
      const id = q.shift();
      const bRoot = home.get(id);
      for (const u of (TANKS[id]?.upgrades || [])) {
        if (!home.has(u) && TANKS[u] && !TANKS[u].adminOnly && typeof TANKS[u].tier === 'number') {
          home.set(u, bRoot);
          q.push(u);
        }
      }
    }
    this._canonicalBranchMap = home;
    return home;
  }

  // ==================== GRAPH SPANNING TREE ====================
  buildSpanningGraph(branchKey) {
    const isAdminTree = branchKey === 'admin_secret';
    const rootNodeId = isAdminTree ? 'admin_s01_seed' : 'tank';
    const visible = new Set([rootNodeId]);
    const branchOf = new Map([[rootNodeId, rootNodeId]]);
    const primaryParent = new Map();
    const primaryChildren = new Map();
    const canonical = isAdminTree ? null : this.getCanonicalBranchMap();

    const addChild = (p, c) => {
      if (!primaryChildren.has(p)) primaryChildren.set(p, []);
      primaryChildren.get(p).push(c);
    };

    let roots;
    if (isAdminTree) {
      roots = [...(TANKS.admin_s01_seed?.upgrades || [])];
    } else {
      const ignoreRoots = TANKS.tank.ignoreUpgrades
        ? Object.values(TANKS.tank.ignoreUpgrades).flat()
        : [];
      roots = branchKey === 'all'
        ? [...TANKS.tank.upgrades, ...ignoreRoots.filter((id) => !TANKS.tank.upgrades.includes(id))]
        : TANKS[branchKey] ? [branchKey] : [];
    }

    const queue = [];
    for (const rId of roots) {
      if (!TANKS[rId]) continue;
      visible.add(rId);
      branchOf.set(rId, rId);
      primaryParent.set(rId, rootNodeId);
      addChild(rootNodeId, rId);
      queue.push(rId);
    }

    // Pass 1: Strict same-branch BFS so every branch cleanly owns its own column & Lv 200 Megaship!
    const deferredCross = [];
    while (queue.length) {
      const id = queue.shift();
      const def = TANKS[id];
      if (!def) continue;
      const myBranch = branchOf.get(id);
      for (const childId of def.upgrades) {
        const cDef = TANKS[childId];
        if (!cDef) continue;
        if (isAdminTree ? !cDef.adminOnly : typeof cDef.tier !== 'number') continue;
        if (!isAdminTree) {
          const childHome = canonical.get(childId);
          if (childHome && childHome !== myBranch) {
            if (branchKey === 'all') deferredCross.push([id, childId]);
            continue;
          }
        }
        if (!visible.has(childId)) {
          visible.add(childId);
          branchOf.set(childId, myBranch);
          primaryParent.set(childId, id);
          addChild(id, childId);
          queue.push(childId);
        }
      }
    }

    // Pass 2 (Full Tree safety fallback): attach any node reachable only via cross-branch hop
    if (branchKey === 'all' && deferredCross.length) {
      const q2 = [];
      for (const [pId, childId] of deferredCross) {
        if (!visible.has(childId)) {
          visible.add(childId);
          branchOf.set(childId, canonical?.get(childId) || branchOf.get(pId));
          primaryParent.set(childId, pId);
          addChild(pId, childId);
          q2.push(childId);
        }
      }
      while (q2.length) {
        const id = q2.shift();
        for (const childId of (TANKS[id]?.upgrades || [])) {
          const cDef = TANKS[childId];
          if (!cDef || typeof cDef.tier !== 'number' || cDef.adminOnly) continue;
          if (!visible.has(childId)) {
            visible.add(childId);
            branchOf.set(childId, canonical?.get(childId) || branchOf.get(id));
            primaryParent.set(childId, id);
            addChild(id, childId);
            q2.push(childId);
          }
        }
      }
    }

    const edges = [];
    for (const id of visible) {
      const def = TANKS[id];
      const fromTier = isAdminTree ? (def.adminStage || 1) : def.tier;
      for (const childId of def.upgrades) {
        if (!visible.has(childId)) continue;
        const sameBranch = isAdminTree || branchOf.get(childId) === branchOf.get(id);
        edges.push({
          from: id,
          to: childId,
          fromTier,
          isPrimary: primaryParent.get(childId) === id || (sameBranch && !!TANKS[childId]?.convergeBoss),
          branchRoot: branchOf.get(childId) || branchOf.get(id),
        });
      }
      if (!isAdminTree && def.ignoreUpgrades) {
        for (const list of Object.values(def.ignoreUpgrades)) {
          for (const childId of list) {
            if (visible.has(childId)) {
              edges.push({ from: id, to: childId, fromTier, isPrimary: true, isSecret: true, branchRoot: branchOf.get(childId) || childId });
            }
          }
        }
      }
    }

    return { rootNodeId, isAdminTree, visible, branchOf, primaryParent, primaryChildren, edges };
  }

  // ==================== LAYOUT 1: UPWARD BRANCHING TREE ====================
  computeLinearLayout(branchKey) {
    const { rootNodeId, isAdminTree, branchOf, primaryChildren, edges } = this.buildSpanningGraph(branchKey);
    const maxT = isAdminTree ? ADMIN_MAX_TIER : MAX_TIER;
    const stepY = isAdminTree ? ADMIN_TIER_STEP_Y : TIER_STEP_Y;
    const pos = new Map();
    const branchRoots = primaryChildren.get(rootNodeId) || [];

    const getNodeTier = (def) => (isAdminTree ? (def.adminStage || 1) : def.tier);

    let cursorX = PAD_LEFT + NODE_W * 0.5;
    const place = (id) => {
      const def = TANKS[id];
      const t = getNodeTier(def);
      const kids = primaryChildren.get(id) || [];
      const y = tierStageY(t, maxT, stepY);
      if (!kids.length) {
        const x = cursorX;
        cursorX += LEAF_STEP_X;
        pos.set(id, { x, y, tier: t, branchRoot: branchOf.get(id) });
        return x;
      }
      const xs = [];
      for (let i = 0; i < kids.length; i++) {
        xs.push(place(kids[i]));
        if (id === rootNodeId && i < kids.length - 1) {
          cursorX += BRANCH_GAP_X;
        }
      }
      const midX = (xs[0] + xs[xs.length - 1]) * 0.5;
      pos.set(id, { x: midX, y, tier: t, branchRoot: branchOf.get(id) });
      return midX;
    };

    place(rootNodeId);

    // Per-row horizontal non-overlap pass
    for (let t = 1; t <= maxT; t++) {
      const row = Array.from(pos.entries())
        .filter(([, p]) => p.tier === t)
        .sort((a, b) => a[1].x - b[1].x);
      for (let i = 1; i < row.length; i++) {
        const prev = row[i - 1][1];
        const cur = row[i][1];
        const minGap = prev.branchRoot !== cur.branchRoot ? LEAF_STEP_X + 18 : LEAF_STEP_X;
        if (cur.x < prev.x + minGap) cur.x = prev.x + minGap;
      }
    }

    // Center multi-parent convergence rows cleanly above ALL converging parents!
    const convStart = isAdminTree ? 4 : 8;
    for (let t = convStart; t <= maxT; t++) {
      for (const [id, p] of pos.entries()) {
        if (p.tier !== t) continue;
        let minPx = Infinity;
        let maxPx = -Infinity;
        let inCount = 0;
        for (const edge of edges) {
          if (edge.to === id && pos.has(edge.from)) {
            const px = pos.get(edge.from).x;
            if (px < minPx) minPx = px;
            if (px > maxPx) maxPx = px;
            inCount++;
          }
        }
        if ((TANKS[id]?.convergeBoss || inCount >= 2) && minPx <= maxPx) {
          p.x = (minPx + maxPx) * 0.5;
        }
      }
      const row = Array.from(pos.entries())
        .filter(([, p]) => p.tier === t)
        .sort((a, b) => a[1].x - b[1].x);
      for (let i = 1; i < row.length; i++) {
        const prev = row[i - 1][1];
        const cur = row[i][1];
        const minGap = t === maxT
          ? (LEAF_STEP_X + 54)
          : (prev.branchRoot !== cur.branchRoot ? LEAF_STEP_X + 18 : LEAF_STEP_X);
        if (cur.x < prev.x + minGap) cur.x = prev.x + minGap;
      }
    }

    const t2Kids = branchRoots.map((id) => pos.get(id)).filter(Boolean);
    if (t2Kids.length && pos.has(rootNodeId)) {
      pos.get(rootNodeId).x = (t2Kids[0].x + t2Kids[t2Kids.length - 1].x) * 0.5;
    }

    const branchBands = [];
    for (const rootId of branchRoots) {
      let minX = Infinity;
      let maxX = -Infinity;
      let count = 0;
      for (const p of pos.values()) {
        if (p.branchRoot === rootId) {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          count++;
        }
      }
      if (count > 0) {
        branchBands.push({
          rootId,
          minX: minX - NODE_W * 0.5 - 14,
          maxX: maxX + NODE_W * 0.5 + 14,
          count,
        });
      }
    }

    let maxX = 0;
    for (const p of pos.values()) maxX = Math.max(maxX, p.x);
    const width = Math.max(640, maxX + NODE_W * 0.5 + PAD_RIGHT);
    const height = tierStageY(1, maxT, stepY) + NODE_H * 0.5 + PAD_BOTTOM;

    return { pos, edges, branchBands, width, height, mode: 'linear', isAdminTree, rootNodeId, maxT, stepY };
  }

  // ==================== LAYOUT 2: 360° DIEP.IO RADIAL TREE ====================
  computeRadialLayout() {
    const { branchOf, primaryChildren, edges } = this.buildSpanningGraph('all');
    const maxR = RADIAL_R[MAX_TIER];
    const size = (maxR + RADIAL_PAD) * 2;
    const cx = size * 0.5;
    const cy = size * 0.5;

    const leafCount = new Map();
    const countLeaves = (id) => {
      const kids = primaryChildren.get(id) || [];
      if (!kids.length) {
        leafCount.set(id, 1);
        return 1;
      }
      let sum = 0;
      for (const k of kids) sum += countLeaves(k);
      leafCount.set(id, sum);
      return sum;
    };
    const totalLeaves = countLeaves('tank');
    const branchRoots = primaryChildren.get('tank') || [];
    const gapWeight = 0.85;
    const totalWeight = totalLeaves + branchRoots.length * gapWeight;

    const angleMap = new Map();
    let cursor = -Math.PI * 0.5 + 0.075;

    const assignAngles = (id) => {
      const kids = primaryChildren.get(id) || [];
      if (!kids.length) {
        const a = cursor + (0.5 / totalWeight) * Math.PI * 2;
        cursor += (1 / totalWeight) * Math.PI * 2;
        angleMap.set(id, a);
        return a;
      }
      const childAngles = [];
      for (let i = 0; i < kids.length; i++) {
        childAngles.push(assignAngles(kids[i]));
        if (id === 'tank') cursor += (gapWeight / totalWeight) * Math.PI * 2;
      }
      const midA = (childAngles[0] + childAngles[childAngles.length - 1]) * 0.5;
      angleMap.set(id, midA);
      return midA;
    };
    assignAngles('tank');

    const pos = new Map();
    pos.set('tank', { x: cx, y: cy, tier: 1, angle: 0, branchRoot: 'tank' });

    for (let t = 2; t <= MAX_TIER; t++) {
      const r = RADIAL_R[t];
      const ringIds = Array.from(angleMap.keys())
        .filter((id) => TANKS[id]?.tier === t)
        .sort((a, b) => angleMap.get(a) - angleMap.get(b));
      const minStep = (Math.hypot(NODE_W, NODE_H) + 8) / r;
      const angles = ringIds.map((id) => angleMap.get(id));

      for (let pass = 0; pass < 80; pass++) {
        for (let i = 0; i < angles.length; i++) {
          const j = (i + 1) % angles.length;
          let diff = angles[j] - angles[i];
          if (j === 0) diff += Math.PI * 2;
          if (diff < minStep) {
            const push = (minStep - diff) * 0.52;
            angles[i] -= push;
            angles[j] += push;
          }
        }
      }

      ringIds.forEach((id, idx) => {
        const a = angles[idx];
        pos.set(id, {
          x: cx + Math.cos(a) * r,
          y: cy + Math.sin(a) * r,
          tier: t,
          angle: a,
          branchRoot: branchOf.get(id),
        });
      });
    }

    return { pos, edges, cx, cy, width: size, height: size, mode: 'radial', isAdminTree: false, rootNodeId: 'tank', maxT: MAX_TIER, stepY: TIER_STEP_Y };
  }

  // ==================== RENDERING (ULTRA-FAST CACHED SPRITES!) ====================
  render() {
    this.cancelHydration();
    this.syncHeaderControls();

    if (this.activeBranch === 'special') {
      this.el.viewport.hidden = true;
      this.el.specialView.hidden = false;
      this.renderSpecialGrid();
      this.setInspector(null);
      return;
    }

    this.el.viewport.hidden = false;
    this.el.specialView.hidden = true;

    const isRadial = this.layoutMode === 'radial' && this.activeBranch === 'all';
    const layout = isRadial
      ? this.computeRadialLayout()
      : this.computeLinearLayout(this.activeBranch);

    const { pos, edges, width, height, isAdminTree, rootNodeId, maxT, stepY } = layout;
    this.buildTierRuler(isAdminTree);

    this.stageW = width;
    this.stageH = height;
    this.nodeMap.clear();
    this.edgeEls = [];
    this._litEls = [];
    this._matchEls = [];

    const stage = this.el.stage;
    stage.innerHTML = '';
    stage.classList.remove('has-lineage', 'has-search');
    stage.classList.toggle('is-radial', isRadial);
    stage.classList.toggle('is-admin-tree', !!isAdminTree);
    stage.style.width = `${width}px`;
    stage.style.height = `${height}px`;

    const svgNS = 'http://www.w3.org/2000/svg';

    // 1. Background Guides
    if (!isRadial) {
      const meta = isAdminTree ? ADMIN_TIER_META : TIER_META;
      for (const tm of meta) {
        const guide = document.createElement('div');
        const cls = isAdminTree
          ? (tm.tier >= 16 ? ' is-mythic' : tm.tier >= 10 ? ' is-apex' : '')
          : (tm.tier >= 8 ? ' is-mythic' : (tm.tier >= 5 && tm.tier <= 7) ? ' is-apex' : '');
        guide.className = `tree-col-guide${cls}`;
        guide.style.top = `${tierStageY(tm.tier, maxT, stepY)}px`;
        guide.style.width = `${width}px`;
        stage.appendChild(guide);
      }

      if ((this.activeBranch === 'all' || isAdminTree) && layout.branchBands) {
        const laneBottom = tierStageY(2, maxT, stepY) + NODE_H * 0.5 + 18;
        const laneHeight = Math.max(140, laneBottom - 26);
        for (const band of layout.branchBands) {
          const col = BRANCH_COLORS[band.rootId] || '#94a3b8';
          const lane = document.createElement('div');
          lane.className = 'tree-branch-lane';
          lane.style.left = `${band.minX}px`;
          lane.style.width = `${Math.max(128, band.maxX - band.minX)}px`;
          lane.style.height = `${laneHeight}px`;
          lane.style.setProperty('--bc', col);
          lane.innerHTML = `<span class="tree-branch-tag">${BRANCH_LABELS[band.rootId] || band.rootId} · ${band.count}</span>`;
          stage.appendChild(lane);
        }
      }
    }

    // 2. Curved SVG Branch Connectors Layer
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'tree-svg');
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    if (isRadial) {
      const { cx, cy } = layout;
      for (let t = 2; t <= MAX_TIER; t++) {
        const r = RADIAL_R[t];
        const ring = document.createElementNS(svgNS, 'circle');
        ring.setAttribute('cx', String(cx));
        ring.setAttribute('cy', String(cy));
        ring.setAttribute('r', String(r));
        ring.setAttribute('class', `tree-radial-ring${t >= 8 ? ' is-mythic' : (t >= 5 && t <= 7) ? ' is-apex' : ''}`);
        svg.appendChild(ring);

        const lbl = document.createElementNS(svgNS, 'text');
        lbl.setAttribute('x', String(cx));
        lbl.setAttribute('y', String(cy - r - 18));
        lbl.setAttribute('text-anchor', 'middle');
        lbl.setAttribute('class', `tree-radial-label${t >= 8 ? ' is-mythic' : (t >= 5 && t <= 7) ? ' is-apex' : ''}`);
        lbl.textContent = `${TIER_META[t - 1].title} · ${TIER_META[t - 1].sub}`;
        svg.appendChild(lbl);
      }
    }

    const sortedEdges = [...edges].sort((a, b) => Number(a.isPrimary) - Number(b.isPrimary));
    const portDots = [];

    for (const edge of sortedEdges) {
      const p1 = pos.get(edge.from);
      const p2 = pos.get(edge.to);
      if (!p1 || !p2) continue;

      let d;
      if (isRadial) {
        const { cx, cy } = layout;
        const r1 = Math.hypot(p1.x - cx, p1.y - cy);
        const r2 = Math.hypot(p2.x - cx, p2.y - cy);
        const rMid = (r1 + r2) * 0.5;
        const a1 = r1 < 1 ? p2.angle : p1.angle;
        const a2 = p2.angle;
        const c1x = cx + Math.cos(a1) * rMid;
        const c1y = cy + Math.sin(a1) * rMid;
        const c2x = cx + Math.cos(a2) * rMid;
        const c2y = cy + Math.sin(a2) * rMid;
        d = `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      } else {
        const x1 = p1.x;
        const y1 = p1.y - NODE_H * 0.5;
        const x2 = p2.x;
        const y2 = p2.y + NODE_H * 0.5;
        const span = Math.max(24, y1 - y2);
        const c1y = edge.fromTier === 1 ? y1 - span * 0.42 : y1 - Math.max(44, span * 0.52);
        const c2y = edge.fromTier === 1 ? y2 + span * 0.54 : y2 + Math.max(44, span * 0.52);
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${c1y.toFixed(1)}, ${x2.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        if (edge.isPrimary) {
          portDots.push({ x: x1, y: y1, col: BRANCH_COLORS[edge.branchRoot] || '#00b2e1' });
          portDots.push({ x: x2, y: y2, col: BRANCH_COLORS[edge.branchRoot] || '#00b2e1' });
        }
      }

      const tierClass = edge.isPrimary
        ? (edge.fromTier === 1 ? ' is-primary is-trunk' : edge.fromTier === 2 ? ' is-primary is-bough' : ' is-primary')
        : ' is-cross';

      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', `tree-edge${tierClass}`);
      const col = BRANCH_COLORS[edge.branchRoot] || '#94a3b8';
      path.style.setProperty('--ec', col);
      svg.appendChild(path);
      this.edgeEls.push({ from: edge.from, to: edge.to, isPrimary: edge.isPrimary, el: path });
    }

    if (!isRadial && portDots.length) {
      const seen = new Set();
      for (const pt of portDots) {
        const key = `${Math.round(pt.x)},${Math.round(pt.y)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('cx', pt.x.toFixed(1));
        dot.setAttribute('cy', pt.y.toFixed(1));
        dot.setAttribute('r', '3.4');
        dot.setAttribute('class', 'tree-port');
        dot.style.setProperty('--ec', pt.col);
        svg.appendChild(dot);
      }
    }

    stage.appendChild(svg);

    // 3. Tank Nodes Layer (lightweight <img> sprites hydrated progressively from shared preview cache — ZERO live <canvas> lag!)
    const currentId = this.engine.player?.classId || 'tank';
    const frag = document.createDocumentFragment();
    const toHydrate = [];

    for (const [id, p] of pos.entries()) {
      const def = TANKS[id];
      const col = def.adminOnly
        ? (def.bodyColor || BRANCH_COLORS[p.branchRoot] || '#facc15')
        : (BRANCH_COLORS[p.branchRoot] || '#00b2e1');
      const isCrown = !!def.convergeBoss;
      const tierClass = isCrown
        ? ' is-boss-crown'
        : def.adminOnly
        ? (def.adminStage >= 16 ? ' is-mythic' : def.adminStage >= 10 ? ' is-apex' : '')
        : (def.tier >= 7 ? ' is-mythic' : (def.tier === 5 || def.tier === 6) ? ' is-apex' : '');

      const btn = document.createElement('button');
      btn.type = 'button';
      const isDisc = progression.isDiscovered(id);
      btn.className = `tree-node${id === rootNodeId ? ' is-root' : ''}${id === currentId ? ' is-current' : ''}${isDisc ? ' is-discovered' : ''}${tierClass}`;
      btn.dataset.tankId = id;
      btn.style.left = `${p.x}px`;
      btn.style.top = `${p.y}px`;
      btn.style.setProperty('--bc', col);

      const img = document.createElement('img');
      img.className = 'tree-node-img';
      img.alt = def.name;
      img.decoding = 'async';
      img.draggable = false;
      const spriteSize = isCrown ? 112 : 76;
      toHydrate.push({ img, id, size: spriteSize, x: p.x, y: p.y });

      const nameEl = document.createElement('span');
      nameEl.className = 'tree-node-name';
      nameEl.textContent = def.name;

      btn.append(img, nameEl);

      if (id === currentId) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-you';
        tag.textContent = 'YOU';
        btn.appendChild(tag);
      } else if (def.adminOnly) {
        const tag = document.createElement('span');
        tag.className = `tree-node-badge ${def.adminStage >= 16 ? 'is-mythic' : 'is-apex'}`;
        tag.textContent = def.adminStage === 20 ? 'GODHEAD' : `S${def.adminStage}`;
        btn.appendChild(tag);
      } else if (def.convergeBoss || def.tier === 10) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-mythic';
        tag.textContent = 'MEGASHIP';
        btn.appendChild(tag);
      } else if (def.tier === 9) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-mythic';
        tag.textContent = 'T9';
        btn.appendChild(tag);
      } else if (def.tier === 8) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-mythic';
        tag.textContent = 'T8';
        btn.appendChild(tag);
      } else if (def.tier === 7) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-mythic';
        tag.textContent = 'T7';
        btn.appendChild(tag);
      } else if (def.tier === 6) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-apex';
        tag.textContent = 'T6';
        btn.appendChild(tag);
      } else if (def.tier === 5) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-apex';
        tag.textContent = 'T5';
        btn.appendChild(tag);
      }

      btn.addEventListener('mouseenter', (ev) => {
        if (this.dragging) return;
        this.highlightLineage(id);
        this.setInspector(id);
        const pathNames = this.findSamplePathTo(id).map((pid) => TANKS[pid]?.name || pid);
        const canEquip = this.engine.mode.id === 'sandbox'
          || (this.ui.adminPanel && (this.ui.adminPanel.isOpen || this.ui.adminPanel.openedOnce));
        tooltip.showTank(btn, id, {
          accent: col,
          prefer: 'auto',
          pointer: { x: ev.clientX, y: ev.clientY },
          showPreview: true,
          darkSurface: true,
          pathNames,
          contextHint: canEquip ? 'Click to equip directly (Sandbox / Admin)' : 'Open Admin [L] or Sandbox to equip directly',
        });
      });
      btn.addEventListener('mouseleave', () => {
        this.clearLineage();
        if (tooltip.activeAnchor === btn) tooltip.hide();
      });
      btn.addEventListener('click', () => {
        if (this.dragMoved) return;
        tooltip.hide();
        this.handleNodeClick(def);
      });

      this.nodeMap.set(id, { x: p.x, y: p.y, el: btn, branchRoot: p.branchRoot });
      frag.appendChild(btn);
    }
    stage.appendChild(frag);

    const anchorId = this.nodeMap.has(currentId) ? currentId : rootNodeId;
    const anchorPos = this.nodeMap.get(anchorId);
    if (anchorPos) {
      toHydrate.sort((a, b) => Math.hypot(a.x - anchorPos.x, a.y - anchorPos.y) - Math.hypot(b.x - anchorPos.x, b.y - anchorPos.y));
    }

    this.setInspector(anchorId);
    this.focusSmart();
    if (this.query) this.applySearchFilter();
    this.hydrateSprites(toHydrate);
  }

  renderSpecialGrid() {
    this.cancelHydration();
    const allowAdmin = this.isAdminUnlocked();
    const specials = ALL_TANK_LIST.filter((def) => {
      if (def.tier !== 'special') return false;
      if (def.adminOnly && !allowAdmin) return false;
      if (!this.query) return true;
      return `${def.name} ${def.branch || ''} ${def.desc || ''}`.toLowerCase().includes(this.query);
    });
    this.el.specialView.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'tree-tier-head';
    head.textContent = `Bosses, Dominators, Mothership & Admin OP (${specials.length})`;
    const grid = document.createElement('div');
    grid.className = 'tree-cards';
    const toHydrate = [];

    for (const def of specials) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'tree-card';
      const img = document.createElement('img');
      img.className = 'tree-card-img';
      img.alt = def.name;
      img.decoding = 'async';
      img.draggable = false;
      toHydrate.push({ img, id: def.id, size: 120 });

      const nameEl = document.createElement('div');
      nameEl.className = 'tree-card-name';
      nameEl.textContent = def.name;
      const pathEl = document.createElement('div');
      pathEl.className = 'tree-card-path';
      pathEl.textContent = def.desc;
      card.append(img, nameEl, pathEl);
      card.addEventListener('mouseenter', (ev) => {
        this.setInspector(def.id);
        tooltip.showTank(card, def.id, {
          accent: '#f59e0b',
          prefer: 'auto',
          pointer: { x: ev.clientX, y: ev.clientY },
          showPreview: true,
          darkSurface: true,
          contextHint: 'Admin / Boss special class — equip via Admin [L] or Sandbox',
        });
      });
      card.addEventListener('mouseleave', () => {
        if (tooltip.activeAnchor === card) tooltip.hide();
      });
      card.addEventListener('click', () => {
        tooltip.hide();
        this.handleNodeClick(def);
      });
      grid.appendChild(card);
    }
    this.el.specialView.append(head, grid);
    this.hydrateSprites(toHydrate);
  }

  handleNodeClick(def) {
    const canEquip = this.engine.mode.id === 'sandbox'
      || (this.ui.adminPanel && (this.ui.adminPanel.isOpen || this.ui.adminPanel.openedOnce));
    if (def.adminOnly && !(this.ui.adminPanel && (this.ui.adminPanel.isOpen || this.ui.adminPanel.openedOnce))) {
      this.ui.pushToast('Secret Admin Path requires the Admin Panel [L]!', 'is-apex');
      return;
    }
    if (canEquip) {
      this.ui.ensurePlayingForAdmin();
      if (def.adminOnly && def.unlockLevel && this.engine.player.level < def.unlockLevel) {
        this.engine.setPlayerLevel(def.unlockLevel);
      }
      this.engine.setTankClass(this.engine.player, def.id);
      this.close();
      this.ui.pushToast(`Equipped ${def.name}!`, def.adminOnly || def.tier >= 5 || def.tier === 'special' ? 'is-apex' : '');
      if (this.ui.adminPanel) this.ui.adminPanel.syncFromEngine();
    } else {
      const chain = this.findSamplePathTo(def.id);
      const pathTxt = chain.length > 1 ? chain.map((id) => TANKS[id]?.name).join(' → ') : def.name;
      this.ui.pushToast(`Path: ${pathTxt} (Press L for Admin or Sandbox to equip directly!)`);
    }
  }

  findSamplePathTo(targetId) {
    const isAdmin = !!TANKS[targetId]?.adminOnly;
    const startId = isAdmin ? 'admin_s01_seed' : 'tank';
    if (targetId === startId) return [startId];
    const visited = new Set([startId]);
    const queue = [[startId]];
    while (queue.length) {
      const path = queue.shift();
      const last = path[path.length - 1];
      const def = TANKS[last];
      if (!def) continue;
      const kids = [...(def.upgrades || [])];
      if (!isAdmin && def.ignoreUpgrades) {
        for (const list of Object.values(def.ignoreUpgrades)) kids.push(...list);
      }
      for (const next of kids) {
        if (next === targetId) return [...path, next];
        if (!visited.has(next)) {
          visited.add(next);
          queue.push([...path, next]);
        }
      }
    }
    return [targetId];
  }

  // ==================== O(LINEAGE) FAST HOVER & SEARCH HIGHLIGHTING ====================
  highlightLineage(focusId) {
    this.clearLineage(false);
    const ancestors = new Set([focusId]);
    const descendants = new Set([focusId]);

    const upQ = [focusId];
    while (upQ.length) {
      const cur = upQ.shift();
      for (const p of (TANKS[cur]?.parents || [])) {
        if (this.nodeMap.has(p) && !ancestors.has(p)) {
          ancestors.add(p);
          upQ.push(p);
        }
      }
    }
    const dnQ = [focusId];
    while (dnQ.length) {
      const cur = dnQ.shift();
      for (const c of (TANKS[cur]?.upgrades || [])) {
        if (this.nodeMap.has(c) && !descendants.has(c)) {
          descendants.add(c);
          dnQ.push(c);
        }
      }
    }

    this.el.stage.classList.add('has-lineage');
    const lit = [];
    for (const id of ancestors) {
      const n = this.nodeMap.get(id);
      if (n) { n.el.classList.add('is-lit'); lit.push(n.el); }
    }
    for (const id of descendants) {
      if (ancestors.has(id)) continue;
      const n = this.nodeMap.get(id);
      if (n) { n.el.classList.add('is-lit'); lit.push(n.el); }
    }
    for (let i = 0; i < this.edgeEls.length; i++) {
      const e = this.edgeEls[i];
      if ((ancestors.has(e.from) && ancestors.has(e.to)) || (descendants.has(e.from) && descendants.has(e.to))) {
        e.el.classList.add('is-lit');
        lit.push(e.el);
      }
    }
    this._litEls = lit;
  }

  clearLineage(reapplySearch = true) {
    this.el.stage.classList.remove('has-lineage');
    for (let i = 0; i < this._litEls.length; i++) {
      this._litEls[i].classList.remove('is-lit');
    }
    this._litEls = [];
    if (reapplySearch && this.query) this.applySearchFilter(false);
  }

  applySearchFilter(autoPan = true) {
    for (let i = 0; i < this._matchEls.length; i++) {
      this._matchEls[i].classList.remove('is-match', 'is-lit');
    }
    this._matchEls = [];

    if (!this.query) {
      this.el.stage.classList.remove('has-search');
      return;
    }

    let bestMatch = null;
    let bestRank = 99;
    const matchedIds = new Set();
    const matchedEls = [];

    for (const [id, node] of this.nodeMap.entries()) {
      const def = TANKS[id];
      const nameL = def.name.toLowerCase();
      const hay = `${def.name} ${def.branch || ''} ${def.desc || ''}`.toLowerCase();
      if (hay.includes(this.query)) {
        node.el.classList.add('is-match');
        matchedEls.push(node.el);
        matchedIds.add(id);
        const rank = nameL === this.query ? 0 : nameL.startsWith(this.query) ? 1 : nameL.includes(this.query) ? 2 : 3;
        if (rank < bestRank) {
          bestRank = rank;
          bestMatch = id;
        }
      }
    }
    for (let i = 0; i < this.edgeEls.length; i++) {
      const e = this.edgeEls[i];
      if (matchedIds.has(e.from) && matchedIds.has(e.to)) {
        e.el.classList.add('is-lit');
        matchedEls.push(e.el);
      }
    }
    this.el.stage.classList.add('has-search');
    this._matchEls = matchedEls;

    if (bestMatch) {
      this.setInspector(bestMatch);
      if (autoPan) this.panToNode(bestMatch);
    }
  }

  setInspector(tankId) {
    const insp = this.el.inspector;
    if (!tankId || !TANKS[tankId]) {
      insp.innerHTML = '<span class="tree-insp-hint">Hover any tank to trace its evolution path · Drag to pan · Scroll to zoom · Click in Admin/Sandbox mode to equip</span>';
      return;
    }
    const def = TANKS[tankId];
    const reqLv = def.unlockLevel || (typeof def.tier === 'number' ? (TIER_LEVELS[def.tier] || 1) : 'Special');
    const chain = def.tier === 'special' ? [def.name] : this.findSamplePathTo(tankId).map((id) => TANKS[id]?.name || id);
    const nexts = (def.upgrades || []).map((id) => TANKS[id]?.name).filter(Boolean);
    const spDef = def.specialStat ? SPECIAL_STAT_DEFS[def.specialStat] : null;
    const spPill = spDef ? `<span class="tree-insp-pill" style="border-color:${spDef.color};color:${spDef.color}">★ ${spDef.label}</span>` : '';
    const capPill = (def.smasher || def.cap12) ? '<span class="tree-insp-pill">Cap 12</span>' : '';

    insp.innerHTML = '';
    const img = document.createElement('img');
    img.className = 'tree-insp-icon';
    img.alt = def.name;
    img.src = getTankPreviewDataURL(tankId, 92);

    const textWrap = document.createElement('div');
    textWrap.className = 'tree-insp-info';

    const top = document.createElement('div');
    top.className = 'tree-insp-top';
    const tierLabel = def.gojo
      ? '∞ Secret Admin · Gojo Path (Standalone)'
      : def.adminOnly
      ? (def.adminStage === 20 ? '★ Admin Stage 20 · GODHEAD (Lv 200)' : `★ Admin Stage ${def.adminStage}/20 · Lv ${reqLv}`)
      : def.tier === 10
      ? 'Final Megaship · Lv 200'
      : def.tier === 9
      ? 'Tier 9 Titan · Lv 175'
      : def.tier === 8
      ? 'Tier 8 Sovereign · Lv 150'
      : def.tier === 7
      ? 'Tier 7 Mythic · Lv 125'
      : typeof def.tier === 'number'
      ? `Tier ${def.tier} · Lv ${reqLv}`
      : def.branch;
    const shownChain = chain.length > 7 ? [...chain.slice(0, 3), '…', ...chain.slice(-3)] : chain;
    top.innerHTML = `<strong>${def.name}</strong><span class="tree-insp-pill">${tierLabel}</span>${spPill}${capPill}<span class="tree-insp-chain">${shownChain.join(' → ')}</span>`;

    const desc = document.createElement('div');
    desc.className = 'tree-insp-desc';
    desc.textContent = `${def.desc}${nexts.length ? `  •  Upgrades to: ${nexts.join(', ')}` : ''}`;

    textWrap.append(top, desc);
    insp.append(img, textWrap);
  }
}
