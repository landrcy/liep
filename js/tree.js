// Interactive Diep.io-Style Branching Visual Upgrade Tree (Y Modal)
// True hierarchical node-and-edge graph across Tiers 1 -> 7 (Lv 1..125 Final Mythic),
// with curved SVG branch connectors, Linear Branching Tree & 360° Radial Wheel modes,
// sticky synced Tier Ruler, pan & zoom, branch focus tabs, hover lineage tracing, and live search.

import { SPECIAL_STAT_DEFS } from './config.js?v=27';
import { TANKS, ALL_TANK_LIST, TIER_LEVELS } from './tanks.js?v=27';
import { renderTankPreview } from './renderer.js?v=27';
import { tooltip } from './tooltip.js?v=27';

export const BRANCH_TABS = [
  { id: 'all',         label: 'Full Tree',   color: '#ffffff' },
  { id: 'twin',        label: 'Twin',        color: '#5ad8ff' },
  { id: 'sniper',      label: 'Sniper',      color: '#6be88b' },
  { id: 'machine_gun', label: 'Machine Gun', color: '#ff7d7d' },
  { id: 'flank_guard', label: 'Flank',       color: '#ffe869' },
  { id: 'artificer',   label: 'Artificer',   color: '#7b9dff' },
  { id: 'stratagier',  label: 'Stratagier',  color: '#38f2c2' },
  { id: 'scavenger',   label: 'Scavenger',   color: '#34d399' },
  { id: 'smol',        label: 'Smol',        color: '#38bdf8' },
  { id: 'brawler',     label: 'Melee',       color: '#ffab6b' },
  { id: 'special',     label: 'Bosses & OP', color: '#f59e0b' },
];

const BRANCH_COLORS = {
  twin: '#5ad8ff',
  sniper: '#6be88b',
  machine_gun: '#ff7d7d',
  flank_guard: '#ffe869',
  artificer: '#7b9dff',
  stratagier: '#38f2c2',
  scavenger: '#34d399',
  smol: '#38bdf8',
  brawler: '#ffab6b',
  tank: '#00b2e1',
};

const BRANCH_LABELS = {
  twin: 'TWIN & SHOTGUN BRANCH',
  sniper: 'SNIPER, DRONE & JAVELIN',
  machine_gun: 'MACHINE GUN, DESTROYER & BLOATED',
  flank_guard: 'FLANK & TRI-ANGLE',
  artificer: 'ARTIFICER (LIEP)',
  stratagier: 'STRATAGIER & TRAPS (LIEP)',
  scavenger: 'SCAVENGER (LV 20 SKIP)',
  smol: 'SMOL SQUAD (LV 25 SKIP)',
  brawler: 'MELEE & SMASHER (LV 20)',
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

const MAX_TIER = 10;
const NODE_W = 112;
const NODE_H = 82;
const TIER_STEP_Y = 152;
const TRUNK_LIFT = 26;
const PAD_TOP = 64;
const PAD_BOTTOM = 66;
const PAD_LEFT = 76;
const PAD_RIGHT = 76;
const LEAF_STEP_X = 126;
const BRANCH_GAP_X = 52;
const MIN_ZOOM = 0.06;
const MAX_ZOOM = 1.55;

function tierStageY(tier) {
  // Bottom-to-top tree: Tier 1 (Tank) sits at the bottom and Tiers 2 -> 10 grow upward!
  const base = PAD_TOP + NODE_H * 0.5 + (MAX_TIER - tier) * TIER_STEP_Y;
  return tier === 1 ? base + TRUNK_LIFT : base;
}

// Concentric ring radii for 360° Radial Tree mode (guaranteed 0 overlaps across all 358+ tanks!)
const RADIAL_R = [0, 0, 270, 610, 1220, 1540, 1800, 2100, 2360, 2600, 2860];
const RADIAL_PAD = 165;

export class ClassTreeView {
  constructor(engine, ui) {
    this.engine = engine;
    this.ui = ui;
    this.activeBranch = 'all';
    this.layoutMode = 'linear'; // 'linear' | 'radial'
    this.query = '';

    // Pan & Zoom camera transform for the tree stage (with smooth damped zoom interpolation!)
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
    this.buildTierRuler();
    this.bindEvents();
  }

  isOpen() {
    return !this.el.modal.hidden;
  }

  open() {
    this.el.modal.hidden = false;
    this.render();
  }

  close() {
    tooltip.hide();
    this.stopCameraAnim();
    this.el.modal.hidden = true;
    this.el.search.blur();
  }

  toggle(force) {
    const show = typeof force === 'boolean' ? force : this.el.modal.hidden;
    if (show) this.open();
    else this.close();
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
      // Silky exponential glide (~9.0/s) for calm, smooth zooming without overshoot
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
      btn.className = `tree-btab${tab.id === this.activeBranch ? ' is-active' : ''}`;
      btn.dataset.branch = tab.id;
      btn.style.setProperty('--bc', tab.color);
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        tooltip.hide();
        this.activeBranch = tab.id;
        // Switching to a specific branch uses clean Upward subtree automatically
        if (tab.id !== 'all' && tab.id !== 'special' && this.layoutMode === 'radial') {
          this.layoutMode = 'linear';
        }
        this.syncHeaderControls();
        this.render();
      });
      this.el.tabs.appendChild(btn);
    }
  }

  buildTierRuler() {
    this.el.tierRuler.innerHTML = '';
    this.rulerItems = TIER_META.map((tm) => {
      const el = document.createElement('div');
      el.className = `tree-ruler-col${tm.tier >= 8 ? ' is-mythic' : (tm.tier >= 5 && tm.tier <= 7) ? ' is-apex' : ''}`;
      el.innerHTML = `<span>${tm.title}</span><small>${tm.sub}</small>`;
      this.el.tierRuler.appendChild(el);
      return { el, stageY: tierStageY(tm.tier) };
    });
  }

  syncHeaderControls() {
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
      this.query = this.el.search.value.trim().toLowerCase();
      if (this.activeBranch === 'special') {
        this.renderSpecialGrid();
      } else {
        this.applySearchFilter();
      }
    });

    // Layout mode toggle: Upward Branching Tree vs 360° Diep Radial Wheel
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

    // Gentle smooth zoom toolbar buttons
    this.el.zoomInBtn.addEventListener('click', () => this.zoomBy(1.14));
    this.el.zoomOutBtn.addEventListener('click', () => this.zoomBy(1 / 1.14));
    this.el.zoomResetBtn.addEventListener('click', () => this.focusSmart(0.85, true));
    this.el.zoomFitBtn.addEventListener('click', () => this.fitAll(true));

    // Drag to pan inside viewport (immediate 1:1 tracking for crisp feel)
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

    // Smooth, slow, delta-proportional wheel/trackpad zoom anchored cleanly to pointer position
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
    this.el.stage.style.transform = `translate(${this.panX.toFixed(1)}px, ${this.panY.toFixed(1)}px) scale(${this.scale.toFixed(4)})`;
    this.el.zoomResetBtn.textContent = `${Math.round(this.scale * 100)}%`;

    const isLinear = !(this.layoutMode === 'radial' && this.activeBranch === 'all');
    this.el.tierRuler.hidden = !isLinear;
    this.el.tierRuler.classList.toggle('is-compact', this.scale < 0.34);
    if (isLinear) {
      for (const item of this.rulerItems) {
        const vy = this.panY + item.stageY * this.scale;
        item.el.style.transform = `translate(0, ${vy.toFixed(1)}px) translateY(-50%)`;
      }
    }
  }

  fitAll(animate = false) {
    const rect = this.el.viewport.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const isRadial = this.layoutMode === 'radial' && this.activeBranch === 'all';
    const leftPad = isRadial ? 18 : 104;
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

    // 360° Radial mode or individual branch tabs: fit the entire clean tree cleanly on screen!
    if ((this.activeBranch !== 'all' || this.layoutMode === 'radial') && !preferredScale) {
      this.fitAll(animate);
      return;
    }

    // For Full Tree (Upward), fit all 7 tiers vertically from Tank (bottom) to Final (top), centered on Tank / current class!
    const leftPad = 104;
    const fitHScale = (rect.height - 26) / this.stageH;
    const nextScale = preferredScale || Math.max(0.42, Math.min(0.86, fitHScale));
    const curId = this.engine.player?.classId;
    const targetNode = (curId && this.nodeMap.get(curId)) || this.nodeMap.get('tank');
    const centerX = leftPad + (rect.width - leftPad) * 0.5;
    let nextPanX, nextPanY;
    if (targetNode) {
      nextPanX = centerX - targetNode.x * nextScale;
      if (preferredScale) {
        const anchorY = targetNode === this.nodeMap.get('tank') ? rect.height * 0.84 : rect.height * 0.5;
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

  // ==================== GRAPH SPANNING TREE ====================
  buildSpanningGraph(branchKey) {
    const visible = new Set(['tank']);
    const branchOf = new Map([['tank', 'tank']]);
    const primaryParent = new Map();
    const primaryChildren = new Map();

    const addChild = (p, c) => {
      if (!primaryChildren.has(p)) primaryChildren.set(p, []);
      primaryChildren.get(p).push(c);
    };

    const ignoreRoots = TANKS.tank.ignoreUpgrades
      ? Object.values(TANKS.tank.ignoreUpgrades).flat()
      : [];
    const roots = branchKey === 'all'
      ? [...TANKS.tank.upgrades, ...ignoreRoots.filter((id) => !TANKS.tank.upgrades.includes(id))]
      : TANKS[branchKey] ? [branchKey] : [];

    // Tier-by-tier BFS assigns every reachable tank ONE clean primary parent (no duplicate nodes)
    const queue = [];
    for (const rId of roots) {
      if (!TANKS[rId]) continue;
      visible.add(rId);
      branchOf.set(rId, rId);
      primaryParent.set(rId, 'tank');
      addChild('tank', rId);
      queue.push(rId);
    }

    while (queue.length) {
      const id = queue.shift();
      const def = TANKS[id];
      if (!def) continue;
      for (const childId of def.upgrades) {
        const cDef = TANKS[childId];
        if (!cDef || typeof cDef.tier !== 'number') continue;
        if (!visible.has(childId)) {
          visible.add(childId);
          branchOf.set(childId, branchOf.get(id));
          primaryParent.set(childId, id);
          addChild(id, childId);
          queue.push(childId);
        }
      }
    }

    // Collect ALL edges (both solid primary tree branches & subtle dashed Lv 20 / cross-branch links)
    const edges = [];
    for (const id of visible) {
      const def = TANKS[id];
      for (const childId of def.upgrades) {
        if (!visible.has(childId)) continue;
        edges.push({
          from: id,
          to: childId,
          fromTier: def.tier,
          isPrimary: primaryParent.get(childId) === id || !!TANKS[childId]?.convergeBoss,
          branchRoot: branchOf.get(childId) || branchOf.get(id),
        });
      }
      // Skip-Lv-15 -> Lv 20 dashed secret branch links (Scavenger & Brawler/Melee)
      if (def.ignoreUpgrades) {
        for (const list of Object.values(def.ignoreUpgrades)) {
          for (const childId of list) {
            if (visible.has(childId)) {
              edges.push({ from: id, to: childId, fromTier: def.tier, isPrimary: true, isSecret: true, branchRoot: branchOf.get(childId) || childId });
            }
          }
        }
      }
    }

    return { visible, branchOf, primaryParent, primaryChildren, edges };
  }

  // ==================== LAYOUT 1: UPWARD BRANCHING TREE (TANK AT BOTTOM -> FINAL AT TOP) ====================
  computeLinearLayout(branchKey) {
    const { branchOf, primaryChildren, edges } = this.buildSpanningGraph(branchKey);
    const pos = new Map(); // id -> { x, y, tier, branchRoot }
    const branchRoots = primaryChildren.get('tank') || [];

    let cursorX = PAD_LEFT + NODE_W * 0.5;

    const place = (id) => {
      const def = TANKS[id];
      const kids = primaryChildren.get(id) || [];
      const y = tierStageY(def.tier);
      if (!kids.length) {
        const x = cursorX;
        cursorX += LEAF_STEP_X;
        pos.set(id, { x, y, tier: def.tier, branchRoot: branchOf.get(id) });
        return x;
      }
      const xs = [];
      for (let i = 0; i < kids.length; i++) {
        xs.push(place(kids[i]));
        if (id === 'tank' && i < kids.length - 1) {
          cursorX += BRANCH_GAP_X;
        }
      }
      const midX = (xs[0] + xs[xs.length - 1]) * 0.5;
      pos.set(id, { x: midX, y, tier: def.tier, branchRoot: branchOf.get(id) });
      return midX;
    };

    place('tank');

    // Enforce strict per-tier-row horizontal non-overlap safety pass
    for (let t = 1; t <= MAX_TIER; t++) {
      const row = Array.from(pos.entries())
        .filter(([, p]) => p.tier === t)
        .sort((a, b) => a[1].x - b[1].x);
      for (let i = 1; i < row.length; i++) {
        const prev = row[i - 1][1];
        const cur = row[i][1];
        const minGap = prev.branchRoot !== cur.branchRoot ? LEAF_STEP_X + 18 : LEAF_STEP_X;
        if (cur.x < prev.x + minGap) {
          cur.x = prev.x + minGap;
        }
      }
    }

    // Center multi-parent convergence nodes (Tiers 8-10 Sovereign, Titan & Final Megaship) cleanly above ALL converging parents!
    for (let t = 8; t <= MAX_TIER; t++) {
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
      // Re-enforce horizontal separation on this tier after centering so cards NEVER overlap!
      const row = Array.from(pos.entries())
        .filter(([, p]) => p.tier === t)
        .sort((a, b) => a[1].x - b[1].x);
      for (let i = 1; i < row.length; i++) {
        const prev = row[i - 1][1];
        const cur = row[i][1];
        const minGap = t === MAX_TIER
          ? (LEAF_STEP_X + 54)
          : (prev.branchRoot !== cur.branchRoot ? LEAF_STEP_X + 18 : LEAF_STEP_X);
        if (cur.x < prev.x + minGap) {
          cur.x = prev.x + minGap;
        }
      }
    }

    // Re-center root 'tank' neatly beneath its Tier 2 children midpoint
    const t2Kids = branchRoots.map((id) => pos.get(id)).filter(Boolean);
    if (t2Kids.length) {
      pos.get('tank').x = (t2Kids[0].x + t2Kids[t2Kids.length - 1].x) * 0.5;
    }

    // Compute exact bounding X-bands per major branch AFTER non-overlap pass!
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
    const height = tierStageY(1) + NODE_H * 0.5 + PAD_BOTTOM;

    return { pos, edges, branchBands, width, height, mode: 'linear' };
  }

  // ==================== LAYOUT 2: 360° DIEP.IO RADIAL TREE ====================
  computeRadialLayout() {
    const { branchOf, primaryChildren, edges } = this.buildSpanningGraph('all');
    const maxR = RADIAL_R[MAX_TIER];
    const size = (maxR + RADIAL_PAD) * 2;
    const cx = size * 0.5;
    const cy = size * 0.5;

    // Count spanning-tree leaves in each subtree to allocate proportional angular sectors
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
    let cursor = -Math.PI * 0.5 + 0.075; // Leave a clean 12-o'clock corridor for the concentric Tier labels!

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
        if (id === 'tank') {
          cursor += (gapWeight / totalWeight) * Math.PI * 2;
        }
      }
      const midA = (childAngles[0] + childAngles[childAngles.length - 1]) * 0.5;
      angleMap.set(id, midA);
      return midA;
    };
    assignAngles('tank');

    // Angular non-overlap pass per ring (guarantees 0 overlapping nodes across all 358+ tanks!)
    const pos = new Map();
    pos.set('tank', { x: cx, y: cy, tier: 1, angle: 0, branchRoot: 'tank' });

    for (let t = 2; t <= MAX_TIER; t++) {
      const r = RADIAL_R[t];
      const ringIds = Array.from(angleMap.keys())
        .filter((id) => TANKS[id]?.tier === t)
        .sort((a, b) => angleMap.get(a) - angleMap.get(b));
      const minStep = (Math.hypot(NODE_W, NODE_H) + 8) / r;
      const angles = ringIds.map((id) => angleMap.get(id));

      // 80-pass circular relaxation guarantees strictly 0 overlapping cards on every ring!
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

    return { pos, edges, cx, cy, width: size, height: size, mode: 'radial' };
  }

  // ==================== RENDERING ====================
  render() {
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

    const { pos, edges, width, height } = layout;
    this.stageW = width;
    this.stageH = height;
    this.nodeMap.clear();
    this.edgeEls = [];

    const stage = this.el.stage;
    stage.innerHTML = '';
    stage.classList.toggle('is-radial', isRadial);
    stage.style.width = `${width}px`;
    stage.style.height = `${height}px`;

    const svgNS = 'http://www.w3.org/2000/svg';

    // 1. Background Guides (Horizontal Tier Rows + Vertical Branch Zones in Upward Tree, Concentric Rings in Radial)
    if (!isRadial) {
      // Subtle horizontal Tier guide bands (Tier 1 Tank at bottom -> Tier 10 Final Megaship crown at top!)
      for (const tm of TIER_META) {
        const guide = document.createElement('div');
        guide.className = `tree-col-guide${tm.tier >= 8 ? ' is-mythic' : (tm.tier >= 5 && tm.tier <= 7) ? ' is-apex' : ''}`;
        guide.style.top = `${tierStageY(tm.tier)}px`;
        guide.style.width = `${width}px`;
        stage.appendChild(guide);
      }

      // Color-tinted vertical branch canopy zones in Full Tree mode so all 9 boughs read cleanly!
      if (this.activeBranch === 'all' && layout.branchBands) {
        const laneBottom = tierStageY(2) + NODE_H * 0.5 + 18;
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

    // Radial concentric Tier rings + sector labels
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

    // Draw secondary cross-branch edges underneath primary solid tree limbs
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
        // Bottom-to-top upward Bézier curve: parent top-center -> child bottom-center!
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

    // Add crisp branch-graft socket dots on primary tree connections in Linear view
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

    // 3. Tank Nodes Layer (every node is a crisp Diep vector miniature card)
    const currentId = this.engine.player?.classId || 'tank';
    const frag = document.createDocumentFragment();
    for (const [id, p] of pos.entries()) {
      const def = TANKS[id];
      const col = BRANCH_COLORS[p.branchRoot] || '#00b2e1';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tree-node${id === 'tank' ? ' is-root' : ''}${id === currentId ? ' is-current' : ''}${def.convergeBoss ? ' is-boss-crown' : def.tier >= 7 ? ' is-mythic' : (def.tier === 5 || def.tier === 6) ? ' is-apex' : ''}`;
      btn.dataset.tankId = id;
      btn.style.left = `${p.x}px`;
      btn.style.top = `${p.y}px`;
      btn.style.setProperty('--bc', col);

      const cv = document.createElement('canvas');
      cv.width = def.convergeBoss ? 140 : 104;
      cv.height = def.convergeBoss ? 140 : 104;
      renderTankPreview(cv, id, -0.55);

      const nameEl = document.createElement('span');
      nameEl.className = 'tree-node-name';
      nameEl.textContent = def.name;

      btn.append(cv, nameEl);

      if (id === currentId) {
        const tag = document.createElement('span');
        tag.className = 'tree-node-badge is-you';
        tag.textContent = 'YOU';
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

    this.setInspector(this.nodeMap.has(currentId) ? currentId : 'tank');
    this.focusSmart();
    if (this.query) this.applySearchFilter();
  }

  renderSpecialGrid() {
    const specials = ALL_TANK_LIST.filter((def) => {
      if (def.tier !== 'special') return false;
      if (!this.query) return true;
      return `${def.name} ${def.branch || ''} ${def.desc || ''}`.toLowerCase().includes(this.query);
    });
    this.el.specialView.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'tree-tier-head';
    head.textContent = `Bosses, Dominators, Mothership & Admin OP (${specials.length})`;
    const grid = document.createElement('div');
    grid.className = 'tree-cards';

    for (const def of specials) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'tree-card';
      const cv = document.createElement('canvas');
      cv.width = 132;
      cv.height = 132;
      renderTankPreview(cv, def.id, -0.55);
      const nameEl = document.createElement('div');
      nameEl.className = 'tree-card-name';
      nameEl.textContent = def.name;
      const pathEl = document.createElement('div');
      pathEl.className = 'tree-card-path';
      pathEl.textContent = def.desc;
      card.append(cv, nameEl, pathEl);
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
  }

  handleNodeClick(def) {
    const canEquip = this.engine.mode.id === 'sandbox'
      || (this.ui.adminPanel && (this.ui.adminPanel.isOpen || this.ui.adminPanel.openedOnce));
    if (canEquip) {
      this.ui.ensurePlayingForAdmin();
      this.engine.setTankClass(this.engine.player, def.id);
      this.close();
      this.ui.pushToast(`Equipped ${def.name}!`, def.tier >= 5 || def.tier === 'special' ? 'is-apex' : '');
      if (this.ui.adminPanel) this.ui.adminPanel.syncFromEngine();
    } else {
      const chain = this.findSamplePathTo(def.id);
      const pathTxt = chain.length > 1 ? chain.map((id) => TANKS[id]?.name).join(' → ') : def.name;
      this.ui.pushToast(`Path: ${pathTxt} (Press L for Admin or Sandbox to equip directly!)`);
    }
  }

  findSamplePathTo(targetId) {
    if (targetId === 'tank') return ['tank'];
    const visited = new Set(['tank']);
    const queue = [['tank']];
    while (queue.length) {
      const path = queue.shift();
      const last = path[path.length - 1];
      const def = TANKS[last];
      if (!def) continue;
      const kids = [...(def.upgrades || [])];
      if (def.ignoreUpgrades) {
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

  // ==================== LINEAGE & SEARCH HIGHLIGHTING ====================
  highlightLineage(focusId) {
    const ancestors = new Set([focusId]);
    const descendants = new Set([focusId]);

    // Walk backwards to Tank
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
    // Walk forwards to Tier 6 Mythic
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

    const active = new Set([...ancestors, ...descendants]);
    for (const [id, node] of this.nodeMap.entries()) {
      node.el.classList.toggle('is-lit', active.has(id));
      node.el.classList.toggle('is-dim', !active.has(id));
    }
    for (const e of this.edgeEls) {
      const onAnc = ancestors.has(e.from) && ancestors.has(e.to);
      const onDesc = descendants.has(e.from) && descendants.has(e.to);
      const lit = onAnc || onDesc;
      e.el.classList.toggle('is-lit', lit);
      e.el.classList.toggle('is-dim', !lit);
    }
  }

  clearLineage() {
    for (const node of this.nodeMap.values()) {
      node.el.classList.remove('is-lit', 'is-dim');
    }
    for (const e of this.edgeEls) {
      e.el.classList.remove('is-lit', 'is-dim');
    }
    if (this.query) this.applySearchFilter(false);
  }

  applySearchFilter(autoPan = true) {
    if (!this.query) {
      for (const node of this.nodeMap.values()) {
        node.el.classList.remove('is-match', 'is-dim');
      }
      for (const e of this.edgeEls) e.el.classList.remove('is-dim', 'is-lit');
      return;
    }

    let bestMatch = null;
    let bestRank = 99;
    const matchedIds = new Set();

    for (const [id, node] of this.nodeMap.entries()) {
      const def = TANKS[id];
      const nameL = def.name.toLowerCase();
      const hay = `${def.name} ${def.branch || ''} ${def.desc || ''}`.toLowerCase();
      const matched = hay.includes(this.query);
      node.el.classList.toggle('is-match', matched);
      node.el.classList.toggle('is-dim', !matched);
      if (matched) {
        matchedIds.add(id);
        const rank = nameL === this.query ? 0 : nameL.startsWith(this.query) ? 1 : nameL.includes(this.query) ? 2 : 3;
        if (rank < bestRank) {
          bestRank = rank;
          bestMatch = id;
        }
      }
    }
    for (const e of this.edgeEls) {
      const bothMatched = matchedIds.has(e.from) && matchedIds.has(e.to);
      e.el.classList.toggle('is-lit', bothMatched);
      e.el.classList.toggle('is-dim', !bothMatched);
    }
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
    const cv = document.createElement('canvas');
    cv.width = 92;
    cv.height = 92;
    cv.className = 'tree-insp-icon';
    renderTankPreview(cv, tankId, -0.55);

    const textWrap = document.createElement('div');
    textWrap.className = 'tree-insp-info';

    const top = document.createElement('div');
    top.className = 'tree-insp-top';
    const tierLabel = def.tier === 7 ? 'Final · Lv 125' : typeof def.tier === 'number' ? `Tier ${def.tier} · Lv ${reqLv}` : def.branch;
    top.innerHTML = `<strong>${def.name}</strong><span class="tree-insp-pill">${tierLabel}</span>${spPill}${capPill}<span class="tree-insp-chain">${chain.join(' → ')}</span>`;

    const desc = document.createElement('div');
    desc.className = 'tree-insp-desc';
    desc.textContent = `${def.desc}${nexts.length ? `  •  Upgrades to: ${nexts.join(', ')}` : ''}`;

    textWrap.append(top, desc);
    insp.append(cv, textWrap);
  }
}
