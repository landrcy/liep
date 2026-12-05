// liep.io Interactive Custom Tank Builder (v33)
// Snap Diep barrels, auto-turrets, hulls, modules & mechanical projectile types onto your own tank and deploy live!

import { TANKS } from './tanks.js?v=48';
import { renderTankPreview } from './renderer.js?v=48';
import { progression } from './progression.js?v=48';
import { sfx } from './audio.js?v=48';

const SAVES_KEY = 'liep_custom_tanks_v1';
const DEG = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const BODY_SHAPES = [
  { id: 'circle', name: 'Classic Circle' },
  { id: 'square', name: 'Square (Factory)' },
  { id: 'triangle', name: 'Triangle' },
  { id: 'pentagon', name: 'Pentagon' },
  { id: 'hexagon', name: 'Hexagon' },
  { id: 'octagon', name: 'Octagon' },
  { id: 'smasher', name: 'Smasher Hex' },
  { id: 'star', name: 'Spike Star' },
  { id: 'double_hex', name: 'Double Hex' },
  { id: 'hex_heavy', name: 'Heavy Hex' },
  { id: 'double_star', name: 'Double Star' },
  { id: 'behemoth_oct', name: 'Behemoth Octagon' },
  { id: 'diamond', name: 'Diamond' },
  { id: 'megaship_twin', name: 'Megaship Hull' },
  { id: 'admin_omnipotent_hull', name: 'Godhead Hull' },
];

const BARREL_SHAPES = [
  { id: 'normal', name: 'Standard Cannon' },
  { id: 'heavy', name: 'Heavy Siege Bore' },
  { id: 'gatling', name: 'Gatling Jacket' },
  { id: 'trap', name: 'Flared Machine Gun' },
  { id: 'trapper', name: 'Trapper Flared' },
  { id: 'drone', name: 'Drone Bay' },
  { id: 'swarm', name: 'Swarm Chute' },
  { id: 'factory', name: 'Foundry Hangar' },
  { id: 'rocket', name: 'Rocket Thruster' },
  { id: 'skimmer', name: 'Skimmer Rotor' },
  { id: 'glider', name: 'Glider Delta Wing' },
  { id: 'sidewinder', name: 'Sidewinder Vane' },
  { id: 'autoshell', name: 'Auto-Shell Turret' },
  { id: 'trapshell', name: 'Trap-Shell Flange' },
  { id: 'swarmpod', name: 'Swarm-Pod Bay' },
  { id: 'cluster', name: 'Cluster Mortar' },
  { id: 'rail', name: 'Railgun' },
  { id: 'beam', name: 'Prism Beam' },
  { id: 'prism', name: 'Crystal Prism' },
  { id: 'tesla', name: 'Tesla Coil' },
  { id: 'vortex', name: 'Vortex Coil' },
  { id: 'splitter', name: 'Splitter Barrel' },
  { id: 'ricochet', name: 'Ricochet Deflector' },
  { id: 'blade', name: 'Boomerang Chute' },
  { id: 'gate', name: 'Gate Emitter' },
  { id: 'stasis', name: 'Stasis Emitter' },
  { id: 'caltrop', name: 'Caltrop Serrated' },
  { id: 'decoy', name: 'Decoy Stealth Hood' },
  { id: 'shotgun', name: 'Shotgun Choke' },
  { id: 'bloat', name: 'Pressure Bladder' },
];

const PROJ_TYPES = [
  { id: 'bullet', name: 'Bullet (Standard)' },
  { id: 'missile', name: 'Rocketeer Missile' },
  { id: 'skimmerShell', name: 'Skimmer Shell (Spinning)' },
  { id: 'gliderShell', name: 'Glider Shell (V-Wing)' },
  { id: 'sidewinderShell', name: 'Sidewinder (S-Curve)' },
  { id: 'autoShell', name: 'Auto-Turret Shell' },
  { id: 'trapShell', name: 'Trap-Layer Shell' },
  { id: 'swarmPod', name: 'Swarm-Pod Shell' },
  { id: 'railSlug', name: 'Piercing Rail Slug' },
  { id: 'plasmaBeam', name: 'Prism Plasma Beam' },
  { id: 'vortexOrb', name: 'Gravity Vortex Orb' },
  { id: 'clusterBomb', name: 'Cluster Bomb' },
  { id: 'teslaArc', name: 'Tesla Chain Arc' },
  { id: 'boomerang', name: 'Boomerang Blade' },
  { id: 'splitShell', name: 'Splitter Shell' },
  { id: 'ricochetShell', name: 'Ricochet Shell' },
  { id: 'sawBullet', name: 'Sawblade Bullet (Grinder)' },
  { id: 'phaseBullet', name: 'Ghost Phase Bullet' },
  { id: 'pinballBullet', name: 'Pinball Ricochet Bullet' },
  { id: 'moonBullet', name: 'Orbiting Satellite Bullet' },
  { id: 'zoneBullet', name: 'Splash Zone Bullet' },
  { id: 'echoBullet', name: 'Afterimage Echo Bullet' },
  { id: 'trap', name: 'Diep Trap' },
  { id: 'drone', name: 'Control Drone' },
  { id: 'swarm', name: 'Homing Swarm' },
  { id: 'minion', name: 'Auto Minion Tank' },
];

const TURRET_PROJS = [
  { id: 'bullet', name: 'Standard Bullet' },
  { id: 'railSlug', name: 'Rail Slug' },
  { id: 'teslaArc', name: 'Tesla Arc' },
  { id: 'missile', name: 'Mini Rocket' },
  { id: 'sawBullet', name: 'Sawblade Bullet' },
  { id: 'phaseBullet', name: 'Ghost Phase Bullet' },
  { id: 'pinballBullet', name: 'Pinball Ricochet' },
  { id: 'echoBullet', name: 'Echo Afterimage' },
];

const COLOR_SWATCHES = [
  '#00b2e1', '#f14e54', '#00e16e', '#bf7ff5', '#ffe869',
  '#fb923c', '#38bdf8', '#f472b6', '#22d3ee', '#94a3b8',
];

function makeBarrel(o = {}) {
  return {
    angleDeg: o.angleDeg ?? 0,
    length: o.length ?? 1.9,
    width: o.width ?? 0.82,
    offsetX: o.offsetX ?? 0,
    offsetY: o.offsetY ?? 0,
    shape: o.shape || 'normal',
    proj: o.proj || 'bullet',
    reload: o.reload ?? 0.85,
    dmg: o.dmg ?? 1.2,
    pen: o.pen ?? 1.25,
    spd: o.spd ?? 1.15,
    size: o.size ?? 0.95,
    spreadDeg: o.spreadDeg ?? 2,
    delay: o.delay ?? 0,
    recoil: o.recoil ?? 0.35,
    subBarrels: o.subBarrels ?? 2,
    maxChildren: o.maxChildren ?? 6,
  };
}

function makeTurret(o = {}) {
  return {
    offsetR: o.offsetR ?? 0,
    offsetAngleDeg: o.offsetAngleDeg ?? 0,
    size: o.size ?? 0.45,
    reload: o.reload ?? 0.65,
    dmg: o.dmg ?? 1.0,
    pen: o.pen ?? 1.1,
    spd: o.spd ?? 1.25,
    proj: o.proj || 'bullet',
    range: o.range ?? 680,
  };
}

function makeBlueprint(o = {}) {
  return {
    name: o.name || 'Custom Tank',
    body: o.body || 'circle',
    bodyColor: o.bodyColor || '#00b2e1',
    sizeMult: o.sizeMult ?? 1.08,
    speedMult: o.speedMult ?? 1.08,
    hpMult: o.hpMult ?? 1.4,
    fovMult: o.fovMult ?? 1.18,
    bodyDmgMult: o.bodyDmgMult ?? 1.2,
    maxDrones: o.maxDrones ?? 12,
    orbitShields: o.orbitShields ?? 0,
    orbitTurretPods: o.orbitTurretPods ?? 0,
    stealth: !!o.stealth,
    shockwavePulse: !!o.shockwavePulse,
    meleeDash: !!o.meleeDash,
    necroConvert: o.necroConvert || '',
    barrels: (o.barrels || [makeBarrel()]).map((br) => makeBarrel(br)),
    turrets: (o.turrets || []).map((tu) => makeTurret(tu)),
  };
}

const PRESETS = [
  {
    id: 'starter',
    label: 'Twin Blaster',
    bp: makeBlueprint({
      name: 'Custom Twin',
      body: 'circle',
      bodyColor: '#00b2e1',
      barrels: [
        makeBarrel({ offsetY: -0.44, length: 1.95, width: 0.72, delay: 0 }),
        makeBarrel({ offsetY: 0.44, length: 1.95, width: 0.72, delay: 0.5 }),
      ],
    }),
  },
  {
    id: 'quad_skimmer',
    label: 'Quad Skimmer',
    bp: makeBlueprint({
      name: 'Quad Skimmer',
      body: 'octagon',
      bodyColor: '#00b2e1',
      sizeMult: 1.22,
      hpMult: 1.8,
      fovMult: 1.26,
      barrels: [0, 90, 180, 270].map((a, i) =>
        makeBarrel({
          angleDeg: a,
          shape: 'skimmer',
          proj: 'skimmerShell',
          length: 2.15,
          width: 1.1,
          reload: 1.35,
          dmg: 1.5,
          pen: 1.8,
          spd: 0.9,
          size: 1.45,
          delay: (i % 2) * 0.5,
          subBarrels: 3,
        })
      ),
      turrets: [makeTurret({ offsetR: 0, size: 0.48, reload: 0.55, dmg: 1.1 })],
    }),
  },
  {
    id: 'glider_rail',
    label: 'Glider Rail-Twin',
    bp: makeBlueprint({
      name: 'Glider Rail-Twin',
      body: 'hexagon',
      bodyColor: '#38bdf8',
      sizeMult: 1.18,
      speedMult: 1.15,
      fovMult: 1.35,
      barrels: [
        makeBarrel({ angleDeg: 0, shape: 'rail', proj: 'railSlug', length: 2.75, width: 0.52, reload: 1.15, dmg: 2.2, pen: 2.6, spd: 2.35, size: 0.8 }),
        makeBarrel({ angleDeg: -26, shape: 'glider', proj: 'gliderShell', length: 2.0, width: 0.92, reload: 1.35, dmg: 1.4, pen: 1.7, spd: 0.92, size: 1.3, delay: 0.25 }),
        makeBarrel({ angleDeg: 26, shape: 'glider', proj: 'gliderShell', length: 2.0, width: 0.92, reload: 1.35, dmg: 1.4, pen: 1.7, spd: 0.92, size: 1.3, delay: 0.75 }),
        makeBarrel({ angleDeg: 150, shape: 'normal', proj: 'bullet', length: 1.55, width: 0.58, reload: 0.7, dmg: 0.7, recoil: 1.2 }),
        makeBarrel({ angleDeg: -150, shape: 'normal', proj: 'bullet', length: 1.55, width: 0.58, reload: 0.7, dmg: 0.7, recoil: 1.2 }),
      ],
    }),
  },
  {
    id: 'swarm_carrier',
    label: 'Pod Carrier',
    bp: makeBlueprint({
      name: 'Pod Carrier',
      body: 'double_hex',
      bodyColor: '#bf7ff5',
      sizeMult: 1.28,
      hpMult: 2.2,
      fovMult: 1.32,
      maxDrones: 24,
      barrels: [
        makeBarrel({ angleDeg: -20, shape: 'swarmpod', proj: 'swarmPod', length: 2.05, width: 1.0, reload: 1.25, dmg: 1.4, pen: 1.7, spd: 0.95, size: 1.35, delay: 0 }),
        makeBarrel({ angleDeg: 20, shape: 'swarmpod', proj: 'swarmPod', length: 2.05, width: 1.0, reload: 1.25, dmg: 1.4, pen: 1.7, spd: 0.95, size: 1.35, delay: 0.5 }),
        makeBarrel({ angleDeg: 90, shape: 'swarm', proj: 'swarm', length: 1.5, width: 0.85, reload: 0.65, dmg: 0.95, pen: 1.15, spd: 1.4, size: 0.75 }),
        makeBarrel({ angleDeg: -90, shape: 'swarm', proj: 'swarm', length: 1.5, width: 0.85, reload: 0.65, dmg: 0.95, pen: 1.15, spd: 1.4, size: 0.75 }),
      ],
      turrets: [
        makeTurret({ offsetR: 0.55, offsetAngleDeg: 140, size: 0.36, proj: 'teslaArc' }),
        makeTurret({ offsetR: 0.55, offsetAngleDeg: -140, size: 0.36, proj: 'teslaArc' }),
      ],
    }),
  },
  {
    id: 'fortress',
    label: 'Auto-Shell Fortress',
    bp: makeBlueprint({
      name: 'Auto-Shell Fortress',
      body: 'behemoth_oct',
      bodyColor: '#fb923c',
      sizeMult: 1.35,
      hpMult: 2.8,
      fovMult: 1.3,
      orbitShields: 6,
      barrels: [
        makeBarrel({ angleDeg: 0, shape: 'autoshell', proj: 'autoShell', length: 2.25, width: 1.18, reload: 1.25, dmg: 1.65, pen: 2.1, spd: 0.85, size: 1.5 }),
        makeBarrel({ angleDeg: 120, shape: 'trapshell', proj: 'trapShell', length: 1.95, width: 1.05, reload: 1.3, dmg: 1.35, pen: 1.85, spd: 0.9, size: 1.3, delay: 0.33 }),
        makeBarrel({ angleDeg: -120, shape: 'trapshell', proj: 'trapShell', length: 1.95, width: 1.05, reload: 1.3, dmg: 1.35, pen: 1.85, spd: 0.9, size: 1.3, delay: 0.66 }),
      ],
      turrets: [
        makeTurret({ offsetR: 0, size: 0.5, reload: 0.5, dmg: 1.25, proj: 'railSlug' }),
      ],
    }),
  },
];

export function compileBlueprintToTankDef(bp) {
  const safeName = String(bp.name || 'Custom Tank').trim().slice(0, 26) || 'Custom Tank';
  const barrels = (bp.barrels || []).slice(0, 32).map((br) => ({
    angle: (Number(br.angleDeg) || 0) * DEG,
    length: clamp(Number(br.length) || 1.9, 0.7, 4.2),
    spawnLength: null,
    width: clamp(Number(br.width) || 0.82, 0.22, 2.5),
    offsetX: clamp(Number(br.offsetX) || 0, -1.0, 1.0),
    offsetY: clamp(Number(br.offsetY) || 0, -1.4, 1.4),
    shape: br.shape || 'normal',
    delay: clamp(Number(br.delay) || 0, 0, 0.98),
    reload: clamp(Number(br.reload) || 0.85, 0.14, 3.5),
    dmg: clamp(Number(br.dmg) || 1.1, 0.15, 8.0),
    pen: clamp(Number(br.pen) || 1.2, 0.15, 8.0),
    spd: clamp(Number(br.spd) || 1.1, 0.35, 4.2),
    size: clamp(Number(br.size) || 0.95, 0.25, 2.5),
    spread: clamp(Number(br.spreadDeg) || 2, 0, 50) * DEG,
    recoil: clamp(Number(br.recoil) || 0.35, 0, 2.8),
    proj: br.proj || 'bullet',
    maxChildren: clamp(Math.round(Number(br.maxChildren) || 6), 1, 24),
    accent: null,
    clusterCount: 6,
    chainCount: 4,
    vortexPull: 1.8,
    splitDelay: 0.36,
    splitBase: 3,
    spurtCap: null,
    subBarrels: clamp(Math.round(Number(br.subBarrels) || 2), 2, 4),
    decorative: false,
  }));

  const turrets = (bp.turrets || []).slice(0, 10).map((tu) => ({
    offsetR: clamp(Number(tu.offsetR) || 0, 0, 1.05),
    offsetAngle: (Number(tu.offsetAngleDeg) || 0) * DEG,
    size: clamp(Number(tu.size) || 0.45, 0.2, 0.85),
    reload: clamp(Number(tu.reload) || 0.65, 0.16, 2.5),
    dmg: clamp(Number(tu.dmg) || 1.0, 0.2, 6.0),
    pen: clamp(Number(tu.pen) || 1.1, 0.2, 6.0),
    spd: clamp(Number(tu.spd) || 1.25, 0.5, 3.5),
    proj: tu.proj || 'bullet',
    barrels: 1,
    range: clamp(Number(tu.range) || 680, 320, 1300),
  }));

  const def = {
    id: 'custom_tank',
    name: safeName,
    tier: 'special',
    adminOnly: true,
    customTank: true,
    cap12: true,
    branch: 'Custom Workshop',
    desc: `Custom-built tank (${barrels.length} barrels, ${turrets.length} turrets) forged in the liep.io Workshop.`,
    body: bp.body || 'circle',
    bodyColor: bp.bodyColor || '#00b2e1',
    sizeMult: clamp(Number(bp.sizeMult) || 1.08, 0.55, 2.6),
    speedMult: clamp(Number(bp.speedMult) || 1.08, 0.45, 2.6),
    hpMult: clamp(Number(bp.hpMult) || 1.4, 0.5, 8.0),
    fovMult: clamp(Number(bp.fovMult) || 1.18, 0.8, 2.5),
    bodyDmgMult: clamp(Number(bp.bodyDmgMult) || 1.2, 0.5, 5.0),
    beamRange: 640,
    maxDrones: clamp(Math.round(Number(bp.maxDrones) || 12), 0, 48),
    orbitShields: clamp(Math.round(Number(bp.orbitShields) || 0), 0, 16),
    orbitTurretPods: clamp(Math.round(Number(bp.orbitTurretPods) || 0), 0, 8),
    stealth: !!bp.stealth,
    shockwavePulse: bp.shockwavePulse ? { cd: 2.0, radius: 420, dmg: 95, kb: 900 } : false,
    meleeDash: bp.meleeDash ? { cd: 1.15, power: 720 } : null,
    necroConvert: bp.necroConvert || null,
    barrels,
    turrets,
    upgrades: [],
  };
  return def;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function extractBlueprintFromTankDef(def) {
  if (!def) return makeBlueprint();
  return makeBlueprint({
    name: `${def.name} Mod`.slice(0, 26),
    body: BODY_SHAPES.some((s) => s.id === def.body) ? def.body : 'circle',
    bodyColor: def.bodyColor || '#00b2e1',
    sizeMult: clamp(def.sizeMult || 1.0, 0.55, 2.6),
    speedMult: clamp(def.speedMult || 1.0, 0.45, 2.6),
    hpMult: clamp(def.hpMult || 1.2, 0.5, 8.0),
    fovMult: clamp(def.fovMult || 1.1, 0.8, 2.5),
    bodyDmgMult: clamp(def.bodyDmgMult || 1.0, 0.5, 5.0),
    maxDrones: clamp(def.maxDrones || 12, 0, 48),
    orbitShields: clamp(def.orbitShields || 0, 0, 16),
    orbitTurretPods: clamp(def.orbitTurretPods || 0, 0, 8),
    stealth: !!def.stealth,
    shockwavePulse: !!def.shockwavePulse,
    meleeDash: !!def.meleeDash,
    necroConvert: def.necroConvert || '',
    barrels: (def.barrels || []).filter((br) => !br.decorative).slice(0, 24).map((br) => makeBarrel({
      angleDeg: Math.round(((br.angle || 0) * RAD2DEG) * 10) / 10,
      length: Math.round((br.length || 1.9) * 100) / 100,
      width: Math.round((br.width || 0.82) * 100) / 100,
      offsetX: Math.round((br.offsetX || 0) * 100) / 100,
      offsetY: Math.round((br.offsetY || 0) * 100) / 100,
      shape: BARREL_SHAPES.some((s) => s.id === br.shape) ? br.shape : 'normal',
      proj: PROJ_TYPES.some((p) => p.id === br.proj) ? br.proj : 'bullet',
      reload: Math.round((br.reload || 0.85) * 100) / 100,
      dmg: Math.round((br.dmg || 1.1) * 100) / 100,
      pen: Math.round((br.pen || 1.2) * 100) / 100,
      spd: Math.round((br.spd || 1.1) * 100) / 100,
      size: Math.round((br.size || 0.95) * 100) / 100,
      spreadDeg: Math.round(((br.spread || 0) * RAD2DEG) * 10) / 10,
      delay: Math.round((br.delay || 0) * 100) / 100,
      recoil: Math.round((br.recoil || 0.35) * 100) / 100,
      subBarrels: br.subBarrels || 2,
      maxChildren: br.maxChildren || 6,
    })),
    turrets: (def.turrets || []).slice(0, 8).map((tu) => makeTurret({
      offsetR: Math.round((tu.offsetR || 0) * 100) / 100,
      offsetAngleDeg: Math.round(((tu.offsetAngle || 0) * RAD2DEG) * 10) / 10,
      size: Math.round((tu.size || 0.45) * 100) / 100,
      reload: Math.round((tu.reload || 0.65) * 100) / 100,
      dmg: Math.round((tu.dmg || 1.0) * 100) / 100,
      pen: Math.round((tu.pen || 1.1) * 100) / 100,
      spd: Math.round((tu.spd || 1.25) * 100) / 100,
      proj: TURRET_PROJS.some((p) => p.id === tu.proj) ? tu.proj : 'bullet',
      range: tu.range || 680,
    })),
  });
}

export class CustomTankBuilder {
  constructor(engine, ui) {
    this.engine = engine;
    this.ui = ui;
    this.bp = makeBlueprint(PRESETS[0].bp);
    this.selBarrelIdx = 0;
    this.selTurretIdx = -1;
    this.saves = this.loadSaves();
    this.modal = null;
    this.previewCanvas = null;
    this.previewAngle = -0.35;
    this.autoRotate = true;
    this.rafId = null;
    this.isOpen = false;
  }

  loadSaves() {
    try {
      const raw = localStorage.getItem(SAVES_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  persistSaves() {
    try {
      localStorage.setItem(SAVES_KEY, JSON.stringify(this.saves.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }

  mount() {
    if (this.modal) return;
    const backdrop = document.createElement('div');
    backdrop.id = 'customTankModal';
    backdrop.className = 'modal-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML = `
      <div class="ctb-sheet" role="dialog" aria-modal="true" aria-labelledby="ctbTitle">
        <header class="ctb-header">
          <div>
            <h2 id="ctbTitle" class="ctb-title">Custom Tank Workshop</h2>
            <p class="ctb-sub">Snap authentic Diep.io barrels, Rocketeer shells, auto-turrets &amp; hull modules onto your tank, then deploy live!</p>
          </div>
          <div class="ctb-head-actions">
            <button type="button" class="adm-btn" id="ctbCloneBtn" title="Import the tank you are currently playing">Clone Current</button>
            <button type="button" class="adm-btn adm-btn--gold" id="ctbSaveBtn" title="Save blueprint to local slots">Save Slot</button>
            <button type="button" class="adm-btn adm-btn--accent" id="ctbDeployBtn">▶ Deploy &amp; Play!</button>
            <button type="button" class="panel-close" id="ctbCloseBtn" aria-label="Close">×</button>
          </div>
        </header>

        <div class="ctb-body">
          <!-- LEFT: Live Preview + Presets + Saved Blueprints -->
          <div class="ctb-col ctb-col--left">
            <div class="ctb-preview-box">
              <canvas id="ctbPreviewCanvas" width="240" height="240"></canvas>
              <div class="ctb-preview-meta">
                <span id="ctbPreviewStats">2 Barrels · 0 Turrets</span>
                <label class="ctb-spin-toggle"><input type="checkbox" id="ctbSpinChk" checked /> Spin</label>
              </div>
            </div>

            <div class="ctb-block">
              <div class="ctb-sec-lbl">Quick Presets</div>
              <div class="ctb-preset-row" id="ctbPresetRow"></div>
            </div>

            <div class="ctb-block">
              <div class="ctb-sec-lbl">Saved Blueprints (<span id="ctbSaveCount">0</span>/12)</div>
              <div class="ctb-save-list" id="ctbSaveList"></div>
              <div class="ctb-share-row">
                <button type="button" class="adm-btn" id="ctbExportBtn">Copy Code</button>
                <button type="button" class="adm-btn" id="ctbImportBtn">Import Code</button>
              </div>
            </div>
          </div>

          <!-- MIDDLE: Hull, Color, Core Stats & Modules -->
          <div class="ctb-col ctb-col--mid">
            <div class="ctb-block">
              <div class="ctb-sec-lbl">Hull &amp; Identity</div>
              <div class="ctb-field-row">
                <label>Name</label>
                <input type="text" id="ctbName" class="panel-input" maxlength="26" />
              </div>
              <div class="ctb-field-row">
                <label>Body Shape</label>
                <select id="ctbBody" class="panel-select"></select>
              </div>
              <div class="ctb-field-row">
                <label>Body Color</label>
                <div class="ctb-color-wrap">
                  <div class="ctb-swatches" id="ctbSwatches"></div>
                  <input type="color" id="ctbColor" value="#00b2e1" />
                </div>
              </div>
            </div>

            <div class="ctb-block">
              <div class="ctb-sec-lbl">Core Performance</div>
              <div id="ctbHullSliders" class="ctb-sliders"></div>
            </div>

            <div class="ctb-block">
              <div class="ctb-sec-lbl">Special Hull Modules</div>
              <div class="ctb-mod-sliders" id="ctbModSliders"></div>
              <div class="ctb-toggle-row">
                <label class="toggle-chip"><input type="checkbox" id="ctbStealth" /><span>Stealth Cloak</span></label>
                <label class="toggle-chip"><input type="checkbox" id="ctbShockwave" /><span>Shockwave Pulse</span></label>
                <label class="toggle-chip"><input type="checkbox" id="ctbDash" /><span>Melee Dash</span></label>
              </div>
              <div class="ctb-field-row" style="margin-top:6px">
                <label>Necro Revive</label>
                <select id="ctbNecro" class="panel-select">
                  <option value="">Off</option>
                  <option value="square">Squares (Necro)</option>
                  <option value="triangle">Triangles (Abovemancer)</option>
                  <option value="everything">All Shapes (Allmancer)</option>
                </select>
              </div>
            </div>
          </div>

          <!-- RIGHT: Snap-On Barrels & Auto-Turrets Editor -->
          <div class="ctb-col ctb-col--right">
            <div class="ctb-block">
              <div class="ctb-sec-head">
                <span class="ctb-sec-lbl">Barrels (<span id="ctbBarrelCount">0</span>/32)</span>
                <div class="ctb-mini-btns">
                  <button type="button" class="adm-btn adm-btn--accent" id="ctbAddBarrel">+ Barrel</button>
                  <button type="button" class="adm-btn" id="ctbAddPair">+ Pair</button>
                  <button type="button" class="adm-btn" id="ctbAddRing4">+ 4-Ring</button>
                  <button type="button" class="adm-btn" id="ctbAddRing6">+ 6-Ring</button>
                  <button type="button" class="adm-btn adm-btn--danger" id="ctbClearBarrels">Clear</button>
                </div>
              </div>
              <div class="ctb-chip-rack" id="ctbBarrelRack"></div>
              <div id="ctbBarrelEditor" class="ctb-subeditor"></div>
            </div>

            <div class="ctb-block">
              <div class="ctb-sec-head">
                <span class="ctb-sec-lbl">Auto-Turrets (<span id="ctbTurretCount">0</span>/10)</span>
                <div class="ctb-mini-btns">
                  <button type="button" class="adm-btn adm-btn--accent" id="ctbAddTurret">+ Auto-Turret</button>
                </div>
              </div>
              <div class="ctb-chip-rack" id="ctbTurretRack"></div>
              <div id="ctbTurretEditor" class="ctb-subeditor"></div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    this.modal = backdrop;
    this.previewCanvas = backdrop.querySelector('#ctbPreviewCanvas');

    this.bindStaticControls();
  }

  bindStaticControls() {
    const m = this.modal;
    m.addEventListener('click', (e) => { if (e.target === m) this.close(); });
    m.querySelector('#ctbCloseBtn').addEventListener('click', () => this.close());
    m.querySelector('#ctbDeployBtn').addEventListener('click', () => this.deployAndPlay());
    m.querySelector('#ctbCloneBtn').addEventListener('click', () => {
      const p = this.engine.player;
      const curDef = p ? TANKS[p.classId] : TANKS.tank;
      this.bp = extractBlueprintFromTankDef(curDef);
      this.selBarrelIdx = this.bp.barrels.length ? 0 : -1;
      this.selTurretIdx = -1;
      this.syncUI();
      sfx.playPickup(false);
    });
    m.querySelector('#ctbSaveBtn').addEventListener('click', () => {
      const clone = JSON.parse(JSON.stringify(this.bp));
      const idx = this.saves.findIndex((s) => s.name === clone.name);
      if (idx >= 0) this.saves[idx] = clone;
      else this.saves.unshift(clone);
      this.saves = this.saves.slice(0, 12);
      this.persistSaves();
      this.renderSaves();
      sfx.playPickup(true);
      this.ui.pushToast(`Saved blueprint "${clone.name}"!`);
    });
    m.querySelector('#ctbExportBtn').addEventListener('click', () => {
      const code = JSON.stringify(this.bp);
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).then(() => {
          this.ui.pushToast('Custom Tank blueprint JSON copied to clipboard!');
        }).catch(() => {
          window.prompt('Copy this Custom Tank code:', code);
        });
      } else {
        window.prompt('Copy this Custom Tank code:', code);
      }
    });
    m.querySelector('#ctbImportBtn').addEventListener('click', () => {
      const raw = window.prompt('Paste a Custom Tank blueprint JSON code:');
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        this.bp = makeBlueprint(parsed);
        this.selBarrelIdx = this.bp.barrels.length ? 0 : -1;
        this.selTurretIdx = -1;
        this.syncUI();
        sfx.playPickup(true);
        this.ui.pushToast(`Imported "${this.bp.name}"!`);
      } catch {
        this.ui.pushToast('Invalid blueprint JSON code.');
      }
    });

    const spinChk = m.querySelector('#ctbSpinChk');
    spinChk.addEventListener('change', () => { this.autoRotate = spinChk.checked; });

    this.previewCanvas.addEventListener('mousemove', (e) => {
      if (this.autoRotate) return;
      const r = this.previewCanvas.getBoundingClientRect();
      this.previewAngle = Math.atan2(e.clientY - (r.top + r.height * 0.5), e.clientX - (r.left + r.width * 0.5));
    });

    // Presets
    const presetRow = m.querySelector('#ctbPresetRow');
    PRESETS.forEach((pr) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'adm-btn';
      btn.textContent = pr.label;
      btn.addEventListener('click', () => {
        this.bp = makeBlueprint(JSON.parse(JSON.stringify(pr.bp)));
        this.selBarrelIdx = this.bp.barrels.length ? 0 : -1;
        this.selTurretIdx = -1;
        this.syncUI();
        sfx.playPickup(false);
      });
      presetRow.appendChild(btn);
    });

    // Body shapes
    const bodySel = m.querySelector('#ctbBody');
    BODY_SHAPES.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.name;
      bodySel.appendChild(opt);
    });
    bodySel.addEventListener('change', () => { this.bp.body = bodySel.value; this.drawPreview(); });

    const nameIn = m.querySelector('#ctbName');
    nameIn.addEventListener('input', () => { this.bp.name = nameIn.value; });

    const colorIn = m.querySelector('#ctbColor');
    colorIn.addEventListener('input', () => { this.bp.bodyColor = colorIn.value; this.drawPreview(); });

    const swWrap = m.querySelector('#ctbSwatches');
    COLOR_SWATCHES.forEach((hex) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ctb-swatch';
      b.style.background = hex;
      b.title = hex;
      b.addEventListener('click', () => {
        this.bp.bodyColor = hex;
        colorIn.value = hex;
        this.drawPreview();
      });
      swWrap.appendChild(b);
    });

    // Modules
    m.querySelector('#ctbStealth').addEventListener('change', (e) => { this.bp.stealth = e.target.checked; });
    m.querySelector('#ctbShockwave').addEventListener('change', (e) => { this.bp.shockwavePulse = e.target.checked; });
    m.querySelector('#ctbDash').addEventListener('change', (e) => { this.bp.meleeDash = e.target.checked; });
    m.querySelector('#ctbNecro').addEventListener('change', (e) => { this.bp.necroConvert = e.target.value; });

    // Barrel Add Actions
    m.querySelector('#ctbAddBarrel').addEventListener('click', () => {
      if (this.bp.barrels.length >= 32) return;
      const base = this.selBarrelIdx >= 0 && this.bp.barrels[this.selBarrelIdx]
        ? { ...this.bp.barrels[this.selBarrelIdx], angleDeg: ((this.bp.barrels[this.selBarrelIdx].angleDeg + 30 + 180) % 360) - 180 }
        : makeBarrel();
      this.bp.barrels.push(makeBarrel(base));
      this.selBarrelIdx = this.bp.barrels.length - 1;
      this.renderBarrels();
    });
    m.querySelector('#ctbAddPair').addEventListener('click', () => {
      if (this.bp.barrels.length > 30) return;
      const ref = this.selBarrelIdx >= 0 && this.bp.barrels[this.selBarrelIdx] ? this.bp.barrels[this.selBarrelIdx] : makeBarrel();
      const ang = Math.abs(ref.angleDeg) > 4 ? Math.abs(ref.angleDeg) : 24;
      this.bp.barrels.push(makeBarrel({ ...ref, angleDeg: -ang, offsetY: 0, delay: 0 }));
      this.bp.barrels.push(makeBarrel({ ...ref, angleDeg: ang, offsetY: 0, delay: 0.5 }));
      this.selBarrelIdx = this.bp.barrels.length - 1;
      this.renderBarrels();
    });
    const addRing = (n) => {
      const ref = this.selBarrelIdx >= 0 && this.bp.barrels[this.selBarrelIdx] ? this.bp.barrels[this.selBarrelIdx] : makeBarrel();
      for (let i = 0; i < n && this.bp.barrels.length < 32; i++) {
        this.bp.barrels.push(makeBarrel({
          ...ref,
          angleDeg: Math.round(((i * (360 / n) + 180) % 360) - 180),
          offsetY: 0,
          delay: (i % 2) * 0.5,
        }));
      }
      this.selBarrelIdx = this.bp.barrels.length - 1;
      this.renderBarrels();
    };
    m.querySelector('#ctbAddRing4').addEventListener('click', () => addRing(4));
    m.querySelector('#ctbAddRing6').addEventListener('click', () => addRing(6));
    m.querySelector('#ctbClearBarrels').addEventListener('click', () => {
      this.bp.barrels = [];
      this.selBarrelIdx = -1;
      this.renderBarrels();
    });

    // Turret Add
    m.querySelector('#ctbAddTurret').addEventListener('click', () => {
      if (this.bp.turrets.length >= 10) return;
      const idx = this.bp.turrets.length;
      this.bp.turrets.push(makeTurret({
        offsetR: idx === 0 ? 0 : 0.58,
        offsetAngleDeg: idx === 0 ? 0 : (idx * 90) % 360,
      }));
      this.selTurretIdx = this.bp.turrets.length - 1;
      this.renderTurrets();
    });
  }

  buildSlider(container, label, min, max, step, val, fmt, onChange) {
    const row = document.createElement('div');
    row.className = 'ctb-slider-row';
    const lbl = document.createElement('label');
    const out = document.createElement('strong');
    out.textContent = fmt(val);
    lbl.append(document.createTextNode(`${label}: `), out);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(val);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      out.textContent = fmt(v);
      onChange(v);
      this.drawPreview();
    });
    row.append(lbl, input);
    container.appendChild(row);
  }

  syncUI() {
    const m = this.modal;
    if (!m) return;
    m.querySelector('#ctbName').value = this.bp.name;
    m.querySelector('#ctbBody').value = this.bp.body;
    m.querySelector('#ctbColor').value = this.bp.bodyColor;
    m.querySelector('#ctbStealth').checked = !!this.bp.stealth;
    m.querySelector('#ctbShockwave').checked = !!this.bp.shockwavePulse;
    m.querySelector('#ctbDash').checked = !!this.bp.meleeDash;
    m.querySelector('#ctbNecro').value = this.bp.necroConvert || '';

    const hullSl = m.querySelector('#ctbHullSliders');
    hullSl.innerHTML = '';
    this.buildSlider(hullSl, 'Tank Size', 0.6, 2.4, 0.05, this.bp.sizeMult, (v) => `${v.toFixed(2)}×`, (v) => { this.bp.sizeMult = v; });
    this.buildSlider(hullSl, 'Move Speed', 0.5, 2.4, 0.05, this.bp.speedMult, (v) => `${v.toFixed(2)}×`, (v) => { this.bp.speedMult = v; });
    this.buildSlider(hullSl, 'Max HP', 0.5, 8.0, 0.1, this.bp.hpMult, (v) => `${v.toFixed(1)}×`, (v) => { this.bp.hpMult = v; });
    this.buildSlider(hullSl, 'FOV Zoom', 0.8, 2.4, 0.05, this.bp.fovMult, (v) => `${v.toFixed(2)}×`, (v) => { this.bp.fovMult = v; });
    this.buildSlider(hullSl, 'Body Damage', 0.5, 5.0, 0.1, this.bp.bodyDmgMult, (v) => `${v.toFixed(1)}×`, (v) => { this.bp.bodyDmgMult = v; });

    const modSl = m.querySelector('#ctbModSliders');
    modSl.innerHTML = '';
    this.buildSlider(modSl, 'Orbit Shields', 0, 16, 1, this.bp.orbitShields, (v) => `${v}`, (v) => { this.bp.orbitShields = v; });
    this.buildSlider(modSl, 'Orbit Turret Pods', 0, 8, 1, this.bp.orbitTurretPods, (v) => `${v}`, (v) => { this.bp.orbitTurretPods = v; });
    this.buildSlider(modSl, 'Max Drones', 0, 40, 2, this.bp.maxDrones, (v) => `${v}`, (v) => { this.bp.maxDrones = v; });

    this.renderBarrels();
    this.renderTurrets();
    this.renderSaves();
    this.drawPreview();
  }

  renderBarrels() {
    const m = this.modal;
    const rack = m.querySelector('#ctbBarrelRack');
    const ed = m.querySelector('#ctbBarrelEditor');
    m.querySelector('#ctbBarrelCount').textContent = String(this.bp.barrels.length);
    rack.innerHTML = '';

    this.bp.barrels.forEach((br, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `ctb-chip ${idx === this.selBarrelIdx ? 'is-active' : ''}`;
      chip.textContent = `#${idx + 1} ${Math.round(br.angleDeg)}°`;
      chip.title = `${br.shape} · ${br.proj}`;
      chip.addEventListener('click', () => {
        this.selBarrelIdx = idx;
        this.renderBarrels();
      });
      rack.appendChild(chip);
    });

    ed.innerHTML = '';
    const br = this.bp.barrels[this.selBarrelIdx];
    if (!br) {
      ed.innerHTML = '<div class="ctb-empty">Click "+ Barrel", "+ Pair", or "+ 4-Ring" to mount cannons!</div>';
      this.drawPreview();
      return;
    }

    const topRow = document.createElement('div');
    topRow.className = 'ctb-ed-top';
    topRow.innerHTML = `
      <strong>Barrel #${this.selBarrelIdx + 1}</strong>
      <div class="ctb-mini-btns">
        <button type="button" class="adm-btn" id="ctbDupB">Duplicate</button>
        <button type="button" class="adm-btn adm-btn--danger" id="ctbDelB">Delete</button>
      </div>
    `;
    ed.appendChild(topRow);
    topRow.querySelector('#ctbDupB').addEventListener('click', () => {
      if (this.bp.barrels.length >= 32) return;
      this.bp.barrels.splice(this.selBarrelIdx + 1, 0, makeBarrel({ ...br, angleDeg: -br.angleDeg }));
      this.selBarrelIdx++;
      this.renderBarrels();
    });
    topRow.querySelector('#ctbDelB').addEventListener('click', () => {
      this.bp.barrels.splice(this.selBarrelIdx, 1);
      this.selBarrelIdx = Math.min(this.selBarrelIdx, this.bp.barrels.length - 1);
      this.renderBarrels();
    });

    const selRow = document.createElement('div');
    selRow.className = 'ctb-two-col';
    const shapeSel = document.createElement('select');
    shapeSel.className = 'panel-select';
    BARREL_SHAPES.forEach((s) => {
      const o = document.createElement('option');
      o.value = s.id; o.textContent = s.name;
      if (s.id === br.shape) o.selected = true;
      shapeSel.appendChild(o);
    });
    shapeSel.addEventListener('change', () => { br.shape = shapeSel.value; this.drawPreview(); });

    const projSel = document.createElement('select');
    projSel.className = 'panel-select';
    PROJ_TYPES.forEach((p) => {
      const o = document.createElement('option');
      o.value = p.id; o.textContent = p.name;
      if (p.id === br.proj) o.selected = true;
      projSel.appendChild(o);
    });
    projSel.addEventListener('change', () => { br.proj = projSel.value; this.renderBarrels(); });
    selRow.append(shapeSel, projSel);
    ed.appendChild(selRow);

    const grid = document.createElement('div');
    grid.className = 'ctb-sliders ctb-sliders--two';
    this.buildSlider(grid, 'Angle', -180, 180, 1, br.angleDeg, (v) => `${v}°`, (v) => { br.angleDeg = v; });
    this.buildSlider(grid, 'Length', 0.8, 3.8, 0.05, br.length, (v) => v.toFixed(2), (v) => { br.length = v; });
    this.buildSlider(grid, 'Width', 0.25, 2.2, 0.05, br.width, (v) => v.toFixed(2), (v) => { br.width = v; });
    this.buildSlider(grid, 'Side Offset', -1.2, 1.2, 0.04, br.offsetY, (v) => v.toFixed(2), (v) => { br.offsetY = v; });
    this.buildSlider(grid, 'Reload', 0.16, 2.5, 0.04, br.reload, (v) => `${v.toFixed(2)}×`, (v) => { br.reload = v; });
    this.buildSlider(grid, 'Damage', 0.25, 5.0, 0.05, br.dmg, (v) => `${v.toFixed(2)}×`, (v) => { br.dmg = v; });
    this.buildSlider(grid, 'Penetration', 0.25, 5.0, 0.05, br.pen, (v) => `${v.toFixed(2)}×`, (v) => { br.pen = v; });
    this.buildSlider(grid, 'Bullet Speed', 0.4, 3.5, 0.05, br.spd, (v) => `${v.toFixed(2)}×`, (v) => { br.spd = v; });
    this.buildSlider(grid, 'Bullet Size', 0.3, 2.2, 0.05, br.size, (v) => `${v.toFixed(2)}×`, (v) => { br.size = v; });
    this.buildSlider(grid, 'Delay Phase', 0, 0.95, 0.05, br.delay, (v) => v.toFixed(2), (v) => { br.delay = v; });
    this.buildSlider(grid, 'Spread', 0, 40, 1, br.spreadDeg, (v) => `${v}°`, (v) => { br.spreadDeg = v; });
    this.buildSlider(grid, 'Recoil', 0, 2.2, 0.05, br.recoil, (v) => v.toFixed(2), (v) => { br.recoil = v; });
    if (br.proj === 'skimmerShell') {
      this.buildSlider(grid, 'Skimmer Barrels', 2, 4, 1, br.subBarrels, (v) => `${v}`, (v) => { br.subBarrels = v; });
    }
    ed.appendChild(grid);
    this.drawPreview();
  }

  renderTurrets() {
    const m = this.modal;
    const rack = m.querySelector('#ctbTurretRack');
    const ed = m.querySelector('#ctbTurretEditor');
    m.querySelector('#ctbTurretCount').textContent = String(this.bp.turrets.length);
    rack.innerHTML = '';

    this.bp.turrets.forEach((tu, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `ctb-chip ${idx === this.selTurretIdx ? 'is-active' : ''}`;
      chip.textContent = `T#${idx + 1}`;
      chip.addEventListener('click', () => {
        this.selTurretIdx = idx;
        this.renderTurrets();
      });
      rack.appendChild(chip);
    });

    ed.innerHTML = '';
    const tu = this.bp.turrets[this.selTurretIdx];
    if (!tu) {
      ed.innerHTML = '<div class="ctb-empty">Optional: click "+ Auto-Turret" to mount independent roof/deck turrets.</div>';
      this.drawPreview();
      return;
    }

    const topRow = document.createElement('div');
    topRow.className = 'ctb-ed-top';
    topRow.innerHTML = `<strong>Auto-Turret #${this.selTurretIdx + 1}</strong><button type="button" class="adm-btn adm-btn--danger" id="ctbDelT">Delete</button>`;
    ed.appendChild(topRow);
    topRow.querySelector('#ctbDelT').addEventListener('click', () => {
      this.bp.turrets.splice(this.selTurretIdx, 1);
      this.selTurretIdx = Math.min(this.selTurretIdx, this.bp.turrets.length - 1);
      this.renderTurrets();
    });

    const projSel = document.createElement('select');
    projSel.className = 'panel-select';
    TURRET_PROJS.forEach((p) => {
      const o = document.createElement('option');
      o.value = p.id; o.textContent = p.name;
      if (p.id === tu.proj) o.selected = true;
      projSel.appendChild(o);
    });
    projSel.addEventListener('change', () => { tu.proj = projSel.value; });
    ed.appendChild(projSel);

    const grid = document.createElement('div');
    grid.className = 'ctb-sliders ctb-sliders--two';
    this.buildSlider(grid, 'Offset Radius', 0, 0.95, 0.05, tu.offsetR, (v) => v.toFixed(2), (v) => { tu.offsetR = v; });
    this.buildSlider(grid, 'Mount Angle', -180, 180, 5, tu.offsetAngleDeg, (v) => `${v}°`, (v) => { tu.offsetAngleDeg = v; });
    this.buildSlider(grid, 'Size', 0.22, 0.75, 0.02, tu.size, (v) => v.toFixed(2), (v) => { tu.size = v; });
    this.buildSlider(grid, 'Reload', 0.18, 2.0, 0.04, tu.reload, (v) => `${v.toFixed(2)}×`, (v) => { tu.reload = v; });
    this.buildSlider(grid, 'Damage', 0.25, 4.5, 0.05, tu.dmg, (v) => `${v.toFixed(2)}×`, (v) => { tu.dmg = v; });
    ed.appendChild(grid);
    this.drawPreview();
  }

  renderSaves() {
    const m = this.modal;
    const list = m.querySelector('#ctbSaveList');
    m.querySelector('#ctbSaveCount').textContent = String(this.saves.length);
    if (!this.saves.length) {
      list.innerHTML = '<div class="ctb-empty">No saved tanks yet — click "Save Slot" above!</div>';
      return;
    }
    list.innerHTML = '';
    this.saves.forEach((s, idx) => {
      const row = document.createElement('div');
      row.className = 'ctb-save-item';
      row.innerHTML = `
        <button type="button" class="ctb-save-load" title="Load blueprint">${s.name} (${(s.barrels || []).length}B)</button>
        <button type="button" class="ctb-save-del" aria-label="Delete">×</button>
      `;
      row.querySelector('.ctb-save-load').addEventListener('click', () => {
        this.bp = makeBlueprint(JSON.parse(JSON.stringify(s)));
        this.selBarrelIdx = this.bp.barrels.length ? 0 : -1;
        this.selTurretIdx = -1;
        this.syncUI();
        sfx.playPickup(false);
      });
      row.querySelector('.ctb-save-del').addEventListener('click', () => {
        this.saves.splice(idx, 1);
        this.persistSaves();
        this.renderSaves();
      });
      list.appendChild(row);
    });
  }

  drawPreview() {
    if (!this.previewCanvas) return;
    const def = compileBlueprintToTankDef(this.bp);
    TANKS.custom_tank = def;
    const statsEl = this.modal?.querySelector('#ctbPreviewStats');
    if (statsEl) {
      statsEl.textContent = `${def.barrels.length} Barrel${def.barrels.length === 1 ? '' : 's'} · ${def.turrets.length} Turret${def.turrets.length === 1 ? '' : 's'}${def.orbitShields ? ` · ${def.orbitShields} Shields` : ''}`;
    }
    renderTankPreview(this.previewCanvas, 'custom_tank', this.previewAngle, def.bodyColor);
  }

  startPreviewLoop() {
    this.stopPreviewLoop();
    const tick = () => {
      if (!this.isOpen) return;
      if (this.autoRotate) {
        this.previewAngle += 0.012;
      }
      this.drawPreview();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopPreviewLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  deployAndPlay() {
    const def = compileBlueprintToTankDef(this.bp);
    TANKS.custom_tank = def;
    this.ui.ensurePlayingForAdmin();
    const p = this.engine.player;
    if (p) {
      if (p.level < 45) this.engine.setPlayerLevel(45);
      this.engine.setTankClass(p, 'custom_tank');
      this.engine.admin.bodyColor = null;
      p.color = def.bodyColor;
    }
    progression.handleEvent('customDeploy', { name: def.name });
    sfx.playLevelUp(true);
    this.ui.pushToast(`⚒ DEPLOYED CUSTOM TANK: ${def.name}!`, 'is-apex');
    this.close();
  }

  open() {
    this.mount();
    this.isOpen = true;
    this.modal.hidden = false;
    this.syncUI();
    this.startPreviewLoop();
  }

  close() {
    this.isOpen = false;
    this.stopPreviewLoop();
    if (this.modal) this.modal.hidden = true;
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }
}
