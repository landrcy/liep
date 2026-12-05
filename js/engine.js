// Core 60fps Diep.io + Liep.io Simulation Engine
// Spatial-hash physics, authentic penetration/body-damage clashing, recoil propulsion,
// 13 projectile & energy weapon mechanics, 5 game modes, roaming bosses, and Admin Panel API.

import {
  COLORS, TEAM_COLORS, STAT_DEFS, ALL_STAT_DEFS, SMASHER_BLOCKED_STATS, SCAVENGER_BLOCKED_STATS, SCAVENGER_ONLY_STATS,
  SPECIAL_STAT_DEFS, SPECIAL_STAT_MAX, SPECIAL_STAT_COST, getSpecialStatCost,
  GAME_MODES, ARENA_EVENT_DEFS, POLYGON_DEFS, LEVEL_XP, MAX_LEVEL, SKILL_CAP_LEVEL, BOT_NAMES,
  skillPointsForLevel, levelFromXp, lightenHex,
} from './config.js?v=48';
import { TANKS, getAvailableUpgrades, BOT_UPGRADE_CLASSES, createRandomMutantClassId, ensureMutantTankDef } from './tanks.js?v=48';
import { initBotBrain, updateBotAI } from './ai.js?v=48';
import { sfx } from './audio.js?v=48';

let NEXT_ID = 1;

const ALL_DRONE_KINDS = new Set(['drone', 'necroDrone', 'triDrone', 'pentaDrone', 'octaDrone', 'swarm', 'minion']);
const REVIVED_DRONE_KINDS = new Set(['necroDrone', 'triDrone', 'pentaDrone', 'octaDrone']);
const NON_SLOWING_PROJS = new Set([
  'drone', 'necroDrone', 'triDrone', 'pentaDrone', 'octaDrone', 'swarm', 'minion',
  'trap', 'caltropTrap', 'vortexOrb', 'gateNode', 'tripwireNode', 'springMine', 'decoyMine', 'scavHoming',
  'gojoBlue', 'gojoRed', 'gojoPurple', 'hazardZone', 'pinballBullet',
]);
const ADMIN_OP_CLASSES = new Set(['admin_hypernova', 'admin_omega_rail', 'arena_closer']);
const MAX_SHARDS = 340;
const MAX_PARTICLES = 140;
const MAX_FX = 130;
const COARSE_CELL = 480;
const AREA_SIZE = 960;
const AREA_MAX_OUTER = 7;
const AREA_MAX_MID = 10;
const AREA_MAX_INNER = 14;
const AREA_MAX_CORNER = 16;
const AREA_MAX_NEST = 18;
const POLYGON_STOMACH_SIZE = {
  square: 3,
  green_square: 3,
  triangle: 5,
  green_triangle: 5,
  crasher: 5,
  shiny_crasher: 5,
  big_crasher: 9,
  shiny_big_crasher: 9,
  pentagon: 10,
  green_pentagon: 10,
  hexagon: 16,
  shiny_hexagon: 16,
  octagon: 24,
  shiny_octagon: 24,
  alpha_pentagon: 44,
  shiny_alpha_pentagon: 44,
  rad_cell: 12,
  rad_crystal: 18,
  rad_isotope: 28,
  rad_core: 54,
  rad_drone: 8,
  cube3d: 60,
  shiny_cube3d: 60,
  tetra3d: 60,
  shiny_tetra3d: 60,
  octa3d: 64,
  shiny_octa3d: 64,
  tesseract4d: 88,
  shiny_tesseract4d: 88,
};

// Promotes any normal polygon type to its exact Shiny equivalent when spawning inside Giant map's Shiny Middle!
const SHINY_PROMOTE_MAP = {
  square: 'green_square',
  triangle: 'green_triangle',
  pentagon: 'green_pentagon',
  hexagon: 'shiny_hexagon',
  octagon: 'shiny_octagon',
  alpha_pentagon: 'shiny_alpha_pentagon',
  crasher: 'shiny_crasher',
  big_crasher: 'shiny_big_crasher',
  rad_cell: 'shiny_hexagon',
  rad_crystal: 'green_square',
  rad_isotope: 'shiny_octagon',
  rad_core: 'shiny_alpha_pentagon',
  rad_drone: 'shiny_crasher',
  cube3d: 'shiny_cube3d',
  tetra3d: 'shiny_tetra3d',
  octa3d: 'shiny_octa3d',
  tesseract4d: 'shiny_tesseract4d',
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  if (!Number.isFinite(a)) return 0;
  const tau = Math.PI * 2;
  let r = (a + Math.PI) % tau;
  if (r < 0) r += tau;
  return r - Math.PI;
}

function tankLvScale(level) {
  const lv = Math.max(1, level || 1);
  return 1 + Math.min(lv - 1, 124) * 0.011 + Math.max(0, lv - 125) * 0.004;
}

export class GameEngine {
  constructor() {
    this.mode = GAME_MODES.ffa;
    this.arenaW = this.mode.arenaW;
    this.arenaH = this.mode.arenaH;

    this.tanks = [];
    this.polygons = [];
    this.shards = [];
    this.projectiles = [];
    this.pendingEchoes = [];
    this.particles = [];
    this.fx = [];
    this.walls = [];
    this.teamBases = [];
    this.purpleZones = [];
    this.radioactiveZone = null;
    this.toasts = [];

    // Zero-GC reusable spatial indexes & per-step lookup caches (massive FPS boost!)
    this._coarseGrid = new Map();
    this._coarseActive = [];
    this._colGrid = new Map();
    this._colActive = [];
    this._checkedPairs = new Set();
    this.tankById = new Map();
    this.polyById = new Map();
    this._droneCounts = new Map();
    this.cachedLeader = null;

    this.player = null;
    this.playing = false;
    this.playerNick = 'Player';
    this.lastDeathLevel = 1;

    this.camera = { x: 6000, y: 6000, zoom: 1.0, targetZoom: 1.0, offX: 0, offY: 0 };
    this.mouseScreen = { x: 0, y: 0 };
    this.mouseWorld = { x: 6000, y: 6000 };

    this.autoFire = false;
    this.autoSpin = false;
    this.statMaxQueue = null; // M + 1-9 / 0 hotkey support

    this.bossTimer = 55;
    this.crasherTimer = 2.0;
    this.rareShapeTimer = 18;
    this.polySpawnTimer = 0;
    this.botRespawnTimer = 0.8;
    this.mutantRespawnTimer = 4.5;
    this.radWarnTimer = 0;
    this.simTime = 0;

    // Environmental Map Tiles (Linked Teleporter Portals & Destructible Asteroid Walls)
    this.boostPads = [];
    this.portals = [];
    this.asteroids = [];

    // Random Arena Events & Battle Royale Storm State
    this.activeEvent = null;
    this.eventTimer = 240;
    this.royale = null;
    this.spectateTargetId = null;
    this.onRoyaleVictory = null;
    this.onProgressionEvent = null;
    this._milestoneCheckAt = 0;

    // Corner Kill Feed (recent tank & boss eliminations, synced across online rooms!)
    this.killFeed = [];
    this._nextKillFeedId = 1;

    // Live Admin Panel state & physics modifiers
    this.admin = {
      godMode: false,
      infReload: false,
      noRecoil: false,
      invisible: false,
      overclock: false,
      rainbow: false,
      showBotAi: false,
      oneShot: false,
      magnetAll: false,
      freezeBots: false,
      shieldAura: false,
      icePhysics: false,
      timeScale: 1.0,
      dmgMult: 1.0,
      sizeMult: 1.0,
      speedMult: 1.0,
      reloadMult: 1.0,
      bulletSpdMult: 1.0,
      bulletSizeMult: 1.0,
      recoilMult: 1.0,
      fovMult: 1.0,
      botCount: 32,
      bodyColor: null,
      barrelColor: null,
    };

    // Netcode v3 (v41): per-peer delta/meta cache, static map versioning, Guest prediction + adaptive Host sim-rate sync
    this._staticVer = 0;
    this._peerSync = new Map();
    this._predSeq = 0;
    this._pendingInputs = [];
    this._remoteIcePhysics = false;
    this._remotePolyMap = new Map();
    this._hostSimRate = 1.0;
    this._lastRemoteSnapT = null;
    this._lastRemoteSnapWall = 0;
    this._lastHudSig = '';

    // Callbacks wired by UI/Main
    this.onToast = null;
    this.onPlayerDeath = null;
    this.onHudDirty = null;

    this.initArena('ffa', false);
  }

  isNearCamera(x, y, pad = 380) {
    const z = Math.max(0.28, this.camera.zoom || 1);
    const hw = ((typeof window !== 'undefined' ? window.innerWidth : 1366) / (2 * z)) + pad;
    const hh = ((typeof window !== 'undefined' ? window.innerHeight : 840) / (2 * z)) + pad;
    return Math.abs(x - this.camera.x) <= hw && Math.abs(y - this.camera.y) <= hh;
  }

  rebuildCoarseGrid() {
    for (let i = 0; i < this._coarseActive.length; i++) {
      const b = this._coarseActive[i];
      b.tanks.length = 0;
      b.polys.length = 0;
      b.projs.length = 0;
      b.shards.length = 0;
      b._active = false;
    }
    this._coarseActive.length = 0;
    this.tankById.clear();
    this.polyById.clear();
    this._droneCounts.clear();

    const add = (obj, kind) => {
      const gx = Math.floor(obj.x / COARSE_CELL);
      const gy = Math.floor(obj.y / COARSE_CELL);
      const key = (gx + 256) * 2048 + (gy + 256);
      let b = this._coarseGrid.get(key);
      if (!b) {
        b = { tanks: [], polys: [], projs: [], shards: [], _active: false };
        this._coarseGrid.set(key, b);
      }
      if (!b._active) {
        b._active = true;
        this._coarseActive.push(b);
      }
      b[kind].push(obj);
    };

    let leader = null;
    let leaderScore = -1;
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      if (!t.alive) continue;
      this.tankById.set(t.id, t);
      add(t, 'tanks');
      if (!t.isBoss && t.score > leaderScore) {
        leaderScore = t.score;
        leader = t;
      }
    }
    this.cachedLeader = leader;

    for (let i = 0; i < this.polygons.length; i++) {
      const poly = this.polygons[i];
      if (poly.hp <= 0) continue;
      this.polyById.set(poly.id, poly);
      add(poly, 'polys');
    }
    for (let i = 0; i < this.shards.length; i++) {
      const sh = this.shards[i];
      if (sh.collected || sh.life <= 0) continue;
      add(sh, 'shards');
    }
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.hp <= 0 || p.life <= 0) continue;
      add(p, 'projs');
      if (ALL_DRONE_KINDS.has(p.kind)) {
        this._droneCounts.set(p.ownerId, (this._droneCounts.get(p.ownerId) || 0) + 1);
      }
    }
  }

  forEachNear(kind, x, y, radius, fn) {
    const x0 = Math.floor((x - radius) / COARSE_CELL);
    const x1 = Math.floor((x + radius) / COARSE_CELL);
    const y0 = Math.floor((y - radius) / COARSE_CELL);
    const y1 = Math.floor((y + radius) / COARSE_CELL);
    for (let gx = x0; gx <= x1; gx++) {
      const row = (gx + 256) * 2048;
      for (let gy = y0; gy <= y1; gy++) {
        const b = this._coarseGrid.get(row + (gy + 256));
        if (!b || !b._active) continue;
        const arr = b[kind];
        for (let i = 0; i < arr.length; i++) {
          if (fn(arr[i]) === false) return;
        }
      }
    }
  }

  pushToast(text, style = '') {
    if (this.onToast) this.onToast(text, style);
  }

  initArena(modeId = 'ffa', spawnPlayerNow = false) {
    this.mode = GAME_MODES[modeId] || GAME_MODES.ffa;
    this.arenaW = this.mode.arenaW;
    this.arenaH = this.mode.arenaH;
    this.admin.botCount = this.mode.botCount;

    this.tanks = [];
    this.polygons = [];
    this.shards = [];
    this.projectiles = [];
    this.pendingEchoes = [];
    this.particles = [];
    this.fx = [];
    this.killFeed = [];
    this.walls = [];
    this.teamBases = [];
    this.purpleZones = [];
    this.radioactiveZone = null;
    this.boostPads = [];
    this.portals = [];
    this.asteroids = [];
    this.activeEvent = null;
    this.eventTimer = this.mode.id === 'sandbox' ? 99999 : (210 + Math.random() * 90);
    this.royale = null;
    this.spectateTargetId = null;
    this.cachedLeader = null;
    this._remoteLeaderboard = null;
    this._remoteLeader = null;
    this.remoteHumanCount = 1;
    this._staticVer++;
    this._peerSync.clear();
    this._remotePolyMap.clear();
    this._pendingInputs.length = 0;
    this._predSeq = 0;
    this._remoteIcePhysics = false;
    this.player = null;
    this.bossTimer = this.mode.bossInterval * 0.65;
    this.rareShapeTimer = 16 + Math.random() * 14;
    this.polySpawnTimer = 0;
    this.simTime = 0;

    // Giant 3x Mega-Arena: 4 Purple Sanctuary Places (NW/NE/SW/SE) + glowing Green Radioactive Middle!
    if (this.mode.giant) {
      const pR = Math.round(Math.min(this.arenaW, this.arenaH) * 0.105);
      const rR = Math.round(Math.min(this.arenaW, this.arenaH) * 0.128);
      this.purpleZones = [
        { x: Math.round(this.arenaW * 0.24), y: Math.round(this.arenaH * 0.24), r: pR },
        { x: Math.round(this.arenaW * 0.76), y: Math.round(this.arenaH * 0.24), r: pR },
        { x: Math.round(this.arenaW * 0.24), y: Math.round(this.arenaH * 0.76), r: pR },
        { x: Math.round(this.arenaW * 0.76), y: Math.round(this.arenaH * 0.76), r: pR },
      ];
      this.radioactiveZone = {
        x: Math.round(this.arenaW * 0.5),
        y: Math.round(this.arenaH * 0.5),
        r: rR,
      };
    }

    this.buildTeamBases();
    if (this.mode.maze) this.buildMazeWalls();
    this.buildEnvironmentalTiles();
    if (this.mode.royale) this.initBattleRoyale();

    // Populate initial polygons: dedicated corner square fields + progressively denser clumps toward the middle!
    const cornerPatches = this.mode.id === 'sandbox' ? 2 : this.mode.giant ? 4 : 3;
    for (let c = 0; c < 4; c++) {
      for (let p = 0; p < cornerPatches; p++) {
        this.spawnPolygonClump(false, 'corner', c);
      }
    }
    let clumpAttempts = 0;
    const maxClumpAttempts = this.mode.giant ? 460 : 240;
    while (this.polygons.length < this.mode.maxPolygons - 48 && clumpAttempts < maxClumpAttempts) {
      clumpAttempts++;
      this.spawnPolygonClump(false);
    }

    if (this.mode.giant && this.radioactiveZone) {
      // Seed the 4 Purple Sanctuary Places with Alpha Pentagons, Octagons, Hexagons & Pentagons!
      for (const pz of this.purpleZones) {
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.5;
          const dist = 160 + Math.random() * (pz.r * 0.62);
          this.spawnPolygon('alpha_pentagon', pz.x + Math.cos(ang) * dist, pz.y + Math.sin(ang) * dist, false);
        }
        for (let i = 0; i < 4; i++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 120 + Math.random() * (pz.r * 0.78);
          this.spawnPolygon('octagon', pz.x + Math.cos(ang) * dist, pz.y + Math.sin(ang) * dist, false);
        }
        for (let i = 0; i < 12; i++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 80 + Math.random() * (pz.r * 0.88);
          this.spawnPolygon(i < 5 ? 'hexagon' : 'pentagon', pz.x + Math.cos(ang) * dist, pz.y + Math.sin(ang) * dist, false);
        }
      }
      // Seed the glowing Green Shiny Middle with 2D, 3D & 4D shapes (spawnPolygon rolls 95% shiny inside this green zone!)
      const rz = this.radioactiveZone;
      for (let i = 0; i < 2; i++) {
        const ang = (i / 2) * Math.PI * 2 + Math.random() * 0.6;
        const dist = 120 + Math.random() * (rz.r * 0.28);
        this.spawnPolygon('tesseract4d', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 210 + Math.random() * (rz.r * 0.46);
        this.spawnPolygon('cube3d', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4 + Math.random() * 0.4;
        const dist = 220 + Math.random() * (rz.r * 0.50);
        this.spawnPolygon('tetra3d', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 200 + Math.random() * (rz.r * 0.48);
        this.spawnPolygon('octa3d', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 240 + Math.random() * (rz.r * 0.56);
        this.spawnPolygon('alpha_pentagon', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 8; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 180 + Math.random() * (rz.r * 0.72);
        this.spawnPolygon('octagon', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 140 + Math.random() * (rz.r * 0.80);
        this.spawnPolygon('hexagon', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 110 + Math.random() * (rz.r * 0.86);
        this.spawnPolygon('pentagon', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 90 + Math.random() * (rz.r * 0.90);
        this.spawnPolygon('triangle', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 20; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 80 + Math.random() * (rz.r * 0.92);
        this.spawnPolygon('square', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 150 + Math.random() * (rz.r * 0.72);
        this.spawnPolygon(i < 4 ? 'big_crasher' : 'crasher', rz.x + Math.cos(ang) * dist, rz.y + Math.sin(ang) * dist, false);
      }
    } else {
      // Guarantee iconic Alpha Pentagons & Octagons in the central Pentagon Nest (respecting area cap!)
      const nestR = Math.min(this.arenaW, this.arenaH) * 0.12;
      const alphaCount = this.mode.id === 'sandbox' ? 3 : 8;
      for (let i = 0; i < alphaCount; i++) {
        const ang = (i / alphaCount) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 120 + Math.random() * (nestR * 0.68);
        const ax = this.arenaW * 0.5 + Math.cos(ang) * dist;
        const ay = this.arenaH * 0.5 + Math.sin(ang) * dist;
        if (this.countPolysInArea(ax, ay) < this.getAreaLimit(ax, ay)) {
          this.spawnPolygon('alpha_pentagon', ax, ay, false);
        }
      }
      const octaCount = this.mode.id === 'sandbox' ? 3 : 6;
      for (let i = 0; i < octaCount; i++) {
        const ang = (i / octaCount) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 150 + Math.random() * (nestR * 0.78);
        const ox = this.arenaW * 0.5 + Math.cos(ang) * dist;
        const oy = this.arenaH * 0.5 + Math.sin(ang) * dist;
        if (this.countPolysInArea(ox, oy) < this.getAreaLimit(ox, oy)) {
          this.spawnPolygon('octagon', ox, oy, false);
        }
      }
    }

    // Rare chance to seed 1 extra 3D polyhedron deep inside the center nest (95% shiny in Giant green middle, 5% elsewhere!)
    if (this.mode.id !== 'sandbox' && Math.random() < 0.25) {
      const centerSeedR = this.radioactiveZone ? this.radioactiveZone.r : Math.min(this.arenaW, this.arenaH) * 0.12;
      const a = Math.random() * Math.PI * 2;
      const d = 60 + Math.random() * (centerSeedR * 0.42);
      const r3 = Math.random();
      const t3 = r3 < 0.44 ? 'cube3d' : r3 < 0.78 ? 'tetra3d' : 'octa3d';
      const x3 = this.arenaW * 0.5 + Math.cos(a) * d;
      const y3 = this.arenaH * 0.5 + Math.sin(a) * d;
      if (this.countPolysInArea(x3, y3) < this.getAreaLimit(x3, y3)) {
        this.spawnPolygon(t3, x3, y3, false);
      }
    }

    // Bots spawn with a realistic mix of Lv 1 rookies & higher-level rivals up to Lv 20, then farm & fight upward!
    for (let i = 0; i < this.admin.botCount; i++) {
      this.spawnBot(this.pickBotStartLevel(true));
    }

    // Seed a fierce pack of weird random Mutant tanks patrolling Giant map's dangerous Green Area!
    if (this.mode.giant && this.radioactiveZone) {
      for (let i = 0; i < 9; i++) {
        this.spawnMutant();
      }
    }

    this.camera.x = this.arenaW * 0.5;
    this.camera.y = this.arenaH * 0.5;
    this.camera.zoom = 0.85;

    if (spawnPlayerNow) {
      this.spawnPlayer(this.playerNick, 1);
    }
    this.rebuildCoarseGrid();
  }

  buildTeamBases() {
    if (this.mode.teams === 2) {
      const bw = 920;
      this.teamBases = [
        { team: 'blue', color: TEAM_COLORS.blue, x: 0, y: 0, w: bw, h: this.arenaH },
        { team: 'red', color: TEAM_COLORS.red, x: this.arenaW - bw, y: 0, w: bw, h: this.arenaH },
      ];
    } else if (this.mode.teams === 4) {
      const bs = 1380;
      this.teamBases = [
        { team: 'blue',   color: TEAM_COLORS.blue,   x: 0, y: 0, w: bs, h: bs },
        { team: 'green',  color: TEAM_COLORS.green,  x: this.arenaW - bs, y: 0, w: bs, h: bs },
        { team: 'purple', color: TEAM_COLORS.purple, x: 0, y: this.arenaH - bs, w: bs, h: bs },
        { team: 'red',    color: TEAM_COLORS.red,    x: this.arenaW - bs, y: this.arenaH - bs, w: bs, h: bs },
      ];
    }
  }

  buildMazeWalls() {
    // Authentic Diep.io chunky corridor blocks scaled for the 3× Maze arena, leaving central Nest open!
    const cell = 360;
    const cols = Math.floor(this.arenaW / cell);
    const rows = Math.floor(this.arenaH / cell);
    const cx = cols * 0.5;
    const cy = rows * 0.5;
    const nestClearR = Math.min(this.arenaW, this.arenaH) * 0.145;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (Math.hypot(c - cx, r - cy) < 4.2) continue;
        if (Math.random() < 0.115) {
          const spanX = Math.random() < 0.35 ? 2 : 1;
          const spanY = spanX === 1 && Math.random() < 0.35 ? 2 : 1;
          const wx = c * cell;
          const wy = r * cell;
          const ww = spanX * cell;
          const wh = spanY * cell;
          if (Math.hypot(wx + ww * 0.5 - this.arenaW * 0.5, wy + wh * 0.5 - this.arenaH * 0.5) < nestClearR) continue;
          this.walls.push({ x: wx, y: wy, w: ww, h: wh });
        }
      }
    }
  }

  // ==================== ENVIRONMENTAL MAP TILES (BOOST PADS · PORTALS · ASTEROIDS) ====================
  isValidTileSpot(x, y, pad = 160, avoidNest = true) {
    if (x < pad || x > this.arenaW - pad || y < pad || y > this.arenaH - pad) return false;
    if (avoidNest) {
      const nestR = Math.min(this.arenaW, this.arenaH) * 0.14;
      if (Math.hypot(x - this.arenaW * 0.5, y - this.arenaH * 0.5) < nestR) return false;
    }
    for (const base of this.teamBases) {
      if (x + pad > base.x && x - pad < base.x + base.w && y + pad > base.y && y - pad < base.y + base.h) return false;
    }
    if (this.isInsideWall(x, y, pad)) return false;
    for (const pt of this.portals) {
      if (Math.hypot(x - pt.x, y - pt.y) < pad + 210) return false;
    }
    for (const ast of this.asteroids) {
      if (Math.hypot(x - ast.x, y - ast.y) < ast.radius + pad + 90) return false;
    }
    return true;
  }

  buildEnvironmentalTiles() {
    this.boostPads = [];
    this.portals = [];
    this.asteroids = [];
    const isSandbox = this.mode.id === 'sandbox';
    const isRoyale = !!this.mode.royale;
    const cx = this.arenaW * 0.5;
    const cy = this.arenaH * 0.5;
    const span = Math.min(this.arenaW, this.arenaH);

    // 1. Linked Teleporter Portal Pairs (Cyan, Gold, Violet)
    const pairColors = isSandbox ? ['#00b2e1'] : ['#00b2e1', '#eab308', '#a855f7'];
    const portalRingR = span * (isSandbox ? 0.30 : 0.35);
    for (let pi = 0; pi < pairColors.length; pi++) {
      const baseAng = (pi / pairColors.length) * Math.PI + 0.35;
      let ax = cx + Math.cos(baseAng) * portalRingR;
      let ay = cy + Math.sin(baseAng) * portalRingR;
      let bx = cx + Math.cos(baseAng + Math.PI) * portalRingR;
      let by = cy + Math.sin(baseAng + Math.PI) * portalRingR;
      // Nudge if blocked by maze walls or team base
      for (let t = 0; t < 18 && !this.isValidTileSpot(ax, ay, 130, true); t++) {
        ax = 700 + Math.random() * (this.arenaW - 1400);
        ay = 700 + Math.random() * (this.arenaH - 1400);
      }
      for (let t = 0; t < 18 && (!this.isValidTileSpot(bx, by, 130, true) || Math.hypot(bx - ax, by - ay) < span * 0.34); t++) {
        bx = 700 + Math.random() * (this.arenaW - 1400);
        by = 700 + Math.random() * (this.arenaH - 1400);
      }
      if (this.isValidTileSpot(ax, ay, 110, true) && this.isValidTileSpot(bx, by, 110, true)) {
        const pairId = pi + 1;
        const color = pairColors[pi];
        this.portals.push(
          { id: NEXT_ID++, pairId, slot: 0, x: ax, y: ay, radius: 64, color, pulse: 0 },
          { id: NEXT_ID++, pairId, slot: 1, x: bx, y: by, radius: 64, color, pulse: 0 }
        );
      }
    }

    // 3. Destructible Asteroid Walls (faceted Diep rock cover that fractures & shatters into XP!)
    const astTarget = isSandbox ? 6 : (isRoyale ? 22 : (this.mode.maze ? 12 : 18));
    let attempts = 0;
    while (this.asteroids.length < astTarget && attempts < astTarget * 12) {
      attempts++;
      const radius = 58 + Math.random() * 36;
      const x = 520 + Math.random() * (this.arenaW - 1040);
      const y = 520 + Math.random() * (this.arenaH - 1040);
      if (!this.isValidTileSpot(x, y, radius + 95, true)) continue;
      this.spawnAsteroid(x, y, radius);
    }
  }

  spawnAsteroid(x, y, radius = 72) {
    const sides = 7 + Math.floor(Math.random() * 3);
    const verts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const r = radius * (0.82 + Math.random() * 0.24);
      verts.push({ a, r });
    }
    const maxHp = Math.round(780 + radius * 11.5);
    const ast = {
      id: NEXT_ID++,
      x,
      y,
      radius,
      hp: maxHp,
      maxHp,
      rot: Math.random() * Math.PI * 2,
      verts,
      hitFlash: 0,
      xp: Math.round(320 + radius * 6),
    };
    this.asteroids.push(ast);
    return ast;
  }

  damageAsteroid(ast, amount, attackerTank) {
    if (!ast || ast.hp <= 0) return;
    const hitAmt = (attackerTank === this.player && this.admin.oneShot) ? Math.max(amount, ast.maxHp + 1) : amount;
    ast.hp -= hitAmt;
    ast.hitFlash = 0.08;
    if (attackerTank && attackerTank.alive) {
      attackerTank.damageDealt = (attackerTank.damageDealt || 0) + hitAmt;
    }
    if (ast.hp <= 0) {
      this.spawnRingFx(ast.x, ast.y, ast.radius * 0.55, ast.radius * 2.1, '#94a3b8');
      // Rocky shatter burst + bonus XP shards
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.35;
        const spd = 75 + Math.random() * 170;
        const maxLife = 0.36 + Math.random() * 0.28;
        this.particles.push({
          x: ast.x + Math.cos(a) * ast.radius * 0.45,
          y: ast.y + Math.sin(a) * ast.radius * 0.45,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: 4.5 + Math.random() * 4.5,
          color: i % 3 === 0 ? '#64748b' : '#94a3b8',
          life: maxLife,
          maxLife,
        });
      }
      const shardCount = 5;
      const perShardXp = Math.max(40, Math.round(ast.xp / shardCount));
      for (let i = 0; i < shardCount; i++) {
        const a = (i / shardCount) * Math.PI * 2 + Math.random() * 0.5;
        const spd = 70 + Math.random() * 110;
        this.shards.push({
          id: NEXT_ID++,
          x: ast.x + Math.cos(a) * ast.radius * 0.3,
          y: ast.y + Math.sin(a) * ast.radius * 0.3,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: 10,
          sides: 5,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 4,
          color: '#cbd5e1',
          xp: perShardXp,
          life: 16,
          maxLife: 16,
          collected: false,
        });
      }
      if (attackerTank === this.player) {
        sfx.playPop(true);
        if (this.onProgressionEvent) this.onProgressionEvent('asteroid', { radius: ast.radius });
      }
    }
  }

  updateEnvironmentalTiles(dt) {
    // Decay portal pulse & asteroid hitFlash
    for (let i = 0; i < this.portals.length; i++) {
      if (this.portals[i].pulse > 0) this.portals[i].pulse = Math.max(0, this.portals[i].pulse - dt * 2.5);
    }
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const a = this.asteroids[i];
      if (a.hp <= 0) {
        this.asteroids.splice(i, 1);
      } else if (a.hitFlash > 0) {
        a.hitFlash = Math.max(0, a.hitFlash - dt);
      }
    }

    // Tank interactions with Portals and Asteroid Walls
    for (let ti = 0; ti < this.tanks.length; ti++) {
      const t = this.tanks[ti];
      if (!t.alive) continue;
      if (t.portalCd > 0) t.portalCd = Math.max(0, t.portalCd - dt);

      // 1. Linked Teleporter Portals
      if (t.portalCd <= 0 && this.portals.length >= 2) {
        for (let pi = 0; pi < this.portals.length; pi++) {
          const pt = this.portals[pi];
          const d = Math.hypot(t.x - pt.x, t.y - pt.y);
          if (d < pt.radius * 0.78 + t.radius * 0.35) {
            const twin = this.portals.find((o) => o.pairId === pt.pairId && o.id !== pt.id);
            if (twin) {
              this.spawnRingFx(pt.x, pt.y, pt.radius * 0.5, pt.radius * 1.9, pt.color);
              t.x = twin.x;
              t.y = twin.y;
              t.portalCd = 2.6;
              pt.pulse = 1;
              twin.pulse = 1;
              this.spawnRingFx(twin.x, twin.y, twin.radius * 0.5, twin.radius * 2.2, twin.color);
              // Snap Smol squad along with player if warping!
              if (t.smolUnits && t.smolUnits.length) {
                for (const u of t.smolUnits) {
                  if (!u.alive) continue;
                  u.x = twin.x + (Math.random() - 0.5) * 60;
                  u.y = twin.y + (Math.random() - 0.5) * 60;
                }
              }
              if (t === this.player) {
                sfx.playPortal();
                if (this.onProgressionEvent) this.onProgressionEvent('portal', {});
              }
              break;
            }
          }
        }
      }

      // 2. Destructible Asteroid Wall Collisions (solid cover + ramming damage)
      for (let ai = 0; ai < this.asteroids.length; ai++) {
        const ast = this.asteroids[ai];
        if (ast.hp <= 0) continue;
        const dx = t.x - ast.x;
        const dy = t.y - ast.y;
        const minD = ast.radius + t.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD * minD && d2 > 0.001) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const overlap = minD - d;
          t.x += nx * overlap;
          t.y += ny * overlap;
          const vn = t.vx * nx + t.vy * ny;
          if (vn < 0) {
            t.vx -= nx * vn * 1.25;
            t.vy -= ny * vn * 1.25;
            // Ramming damages asteroids cleanly!
            this.damageAsteroid(ast, (16 + t.bodyDmg * 1.1) * dt * 22, t);
          }
        }
      }
    }

    // Projectiles interacting with Portals and Destructible Asteroid Walls
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.hp <= 0 || p.life <= 0) continue;
      if (p.portalCd > 0) p.portalCd = Math.max(0, p.portalCd - dt);

      // Portals warp projectiles cleanly from Ring A -> Ring B!
      if ((p.portalCd || 0) <= 0 && this.portals.length >= 2 && p.kind !== 'gojoPurple' && !ALL_DRONE_KINDS.has(p.kind)) {
        for (let pi = 0; pi < this.portals.length; pi++) {
          const pt = this.portals[pi];
          const dx = p.x - pt.x;
          const dy = p.y - pt.y;
          const r = pt.radius * 0.72;
          if (dx * dx + dy * dy < r * r) {
            const twin = this.portals.find((o) => o.pairId === pt.pairId && o.id !== pt.id);
            if (twin) {
              p.x = twin.x + (p.vx ? Math.cos(Math.atan2(p.vy, p.vx)) * (twin.radius * 0.35) : 0);
              p.y = twin.y + (p.vy ? Math.sin(Math.atan2(p.vy, p.vx)) * (twin.radius * 0.35) : 0);
              p.portalCd = 0.85;
              twin.pulse = Math.max(twin.pulse, 0.55);
              break;
            }
          }
        }
      }

      // Asteroid Walls block & absorb projectiles (ricochets bounce off!)
      if (this.asteroids.length && p.kind !== 'gojoPurple') {
        const owner = this.tankById.get(p.ownerId);
        for (let ai = 0; ai < this.asteroids.length; ai++) {
          const ast = this.asteroids[ai];
          if (ast.hp <= 0) continue;
          const dx = p.x - ast.x;
          const dy = p.y - ast.y;
          const hr = ast.radius + (p.radius || 8);
          if (dx * dx + dy * dy <= hr * hr) {
            const d = Math.hypot(dx, dy) || 1;
            const nx = dx / d;
            const ny = dy / d;
            if (p.kind === 'scavHoming') {
              const scavActive = !!(owner && owner.alive && (owner.input.fire || (owner === this.player && this.autoFire) || (owner.isRemotePlayer && owner.input.autoFire)));
              p.x = ast.x + nx * (hr + 1);
              p.y = ast.y + ny * (hr + 1);
              if (scavActive) {
                this.damageAsteroid(ast, p.dmg * 1.15, owner);
                p.hp -= 14;
                if (p.hp <= 0) p.life = 0;
              }
              break;
            }
            this.damageAsteroid(ast, p.dmg * 1.15, owner);
            if ((p.bouncesLeft || 0) > 0 || p.kind === 'boomerang') {
              p.x = ast.x + nx * (hr + 2);
              p.y = ast.y + ny * (hr + 2);
              if (p.kind === 'bouncePellet' && (p.bouncesLeft || 0) > 0) {
                this.bounceShotgunPellet(p, nx, ny);
              } else {
                const dot = p.vx * nx + p.vy * ny;
                p.vx -= 2 * dot * nx;
                p.vy -= 2 * dot * ny;
                if ((p.bouncesLeft || 0) > 0) p.bouncesLeft--;
                p.angle = Math.atan2(p.vy, p.vx);
              }
            } else if (p.kind === 'railSlug') {
              p.hp -= 35;
              if (p.hp <= 0) p.life = 0;
            } else if (p.kind === 'vortexOrb') {
              p.x = ast.x + nx * (hr + 2);
              p.y = ast.y + ny * (hr + 2);
            } else if (ALL_DRONE_KINDS.has(p.kind)) {
              p.x = ast.x + nx * (hr + 1);
              p.y = ast.y + ny * (hr + 1);
            } else {
              p.hp = 0;
              p.life = 0;
            }
            break;
          }
        }
      }
    }
  }

  // ==================== RANDOM ARENA EVENTS ====================
  triggerArenaEvent(eventId = null) {
    const keys = this.mode.royale
      ? ['pentagon_surge', 'shiny_rain', 'tesseract_rift']
      : ['pentagon_surge', 'shiny_rain', 'tesseract_rift', 'rogue_megaship'];
    const id = (eventId && ARENA_EVENT_DEFS[eventId]) ? eventId : keys[Math.floor(Math.random() * keys.length)];
    const def = ARENA_EVENT_DEFS[id];
    if (!def) return null;

    let zoneX = this.arenaW * 0.5;
    let zoneY = this.arenaH * 0.5;
    let zoneR = Math.min(this.arenaW, this.arenaH) * 0.13;

    if (id === 'shiny_rain' || id === 'tesseract_rift') {
      if (this.royale) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * Math.max(200, this.royale.radius * 0.55);
        zoneX = clamp(this.royale.centerX + Math.cos(ang) * dist, 900, this.arenaW - 900);
        zoneY = clamp(this.royale.centerY + Math.sin(ang) * dist, 900, this.arenaH - 900);
      } else {
        for (let k = 0; k < 20; k++) {
          const tx = 1400 + Math.random() * (this.arenaW - 2800);
          const ty = 1400 + Math.random() * (this.arenaH - 2800);
          if (this.isValidTileSpot(tx, ty, 240, true)) { zoneX = tx; zoneY = ty; break; }
        }
      }
      zoneR = id === 'shiny_rain' ? 1150 : 950;
    }

    const ev = {
      id,
      title: def.title,
      short: def.short,
      color: def.color,
      timeLeft: def.duration,
      duration: def.duration,
      zoneX,
      zoneY,
      zoneR,
      spawnTick: 0.4,
      bossTankId: null,
    };
    this.activeEvent = ev;

    if (id === 'pentagon_surge') {
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 80 + Math.random() * zoneR * 0.85;
        const kind = i < 2 ? 'alpha_pentagon' : i < 6 ? 'hexagon' : 'pentagon';
        this.spawnPolygon(kind, zoneX + Math.cos(a) * d, zoneY + Math.sin(a) * d, true);
      }
    } else if (id === 'shiny_rain') {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * zoneR * 0.88;
        const r = Math.random();
        const kind = r < 0.52 ? 'green_square' : r < 0.84 ? 'green_triangle' : 'green_pentagon';
        this.spawnPolygon(kind, zoneX + Math.cos(a) * d, zoneY + Math.sin(a) * d, true);
      }
    } else if (id === 'tesseract_rift') {
      this.spawnPolygon('tesseract4d', zoneX, zoneY, true);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const d = 180 + Math.random() * 260;
        const kind = i % 3 === 0 ? 'cube3d' : i % 3 === 1 ? 'tetra3d' : 'octa3d';
        this.spawnPolygon(kind, zoneX + Math.cos(a) * d, zoneY + Math.sin(a) * d, true);
      }
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 120 + Math.random() * 380;
        this.spawnPolygon('big_crasher', zoneX + Math.cos(a) * d, zoneY + Math.sin(a) * d, true);
      }
    } else if (id === 'rogue_megaship') {
      const megaIds = [
        'megaship_twin', 'megaship_twin_flak',
        'megaship_sniper', 'megaship_sniper_hive',
        'megaship_mg', 'megaship_mg_deluge',
        'megaship_flank', 'megaship_flank_comet',
        'megaship_artificer', 'megaship_artificer_void',
        'megaship_stratagier', 'megaship_stratagier_web',
        'megaship_scavenger', 'megaship_scavenger_reactor',
        'megaship_melee', 'megaship_melee_eclipse',
      ].filter((mid) => !!TANKS[mid]);
      const pick = megaIds.length ? megaIds[Math.floor(Math.random() * megaIds.length)] : 'megaship_twin';
      const mDef = TANKS[pick] || TANKS.megaship_twin;
      const pos = this.findSpawnPos(null, 54, { preferFarFromPlayer: true });
      const boss = this.createTank({
        name: `ROGUE ${mDef.name.toUpperCase()}`,
        isPlayer: false,
        isBoss: true,
        classId: pick,
        team: 'boss',
        level: 200,
        x: clamp(pos.x, 180, this.arenaW - 180),
        y: clamp(pos.y, 180, this.arenaH - 180),
      });
      boss.color = '#ff3b5c';
      boss.isRogueMegaship = true;
      boss.stats.bulletDmg = 6;
      boss.stats.bulletPen = 6;
      boss.stats.reload = 5;
      boss.stats.bulletSpd = 5;
      boss.stats.moveSpd = 4;
      boss.stats.bodyDmg = 6;
      this.recalcTankStats(boss, true);
      boss.maxHp = Math.min(boss.maxHp, 6800);
      boss.hp = boss.maxHp;
      initBotBrain(boss, 'high', 'aggressive');
      ev.bossTankId = boss.id;
      ev.zoneX = boss.x;
      ev.zoneY = boss.y;
      ev.zoneR = 420;
    }

    sfx.playBossWarn();
    this.pushToast(`★ ARENA EVENT: ${def.title.toUpperCase()} — ${def.desc}`, 'is-apex');
    if (this.onHudDirty) this.onHudDirty();
    return ev;
  }

  updateArenaEvents(dt) {
    if (this.activeEvent) {
      const ev = this.activeEvent;
      ev.timeLeft -= dt;
      ev.spawnTick -= dt;

      if (ev.id === 'rogue_megaship') {
        const boss = this.tankById.get(ev.bossTankId);
        if (!boss || !boss.alive) {
          this.activeEvent = null;
          this.eventTimer = 260 + Math.random() * 120;
          if (this.onHudDirty) this.onHudDirty();
          return;
        }
        ev.zoneX = boss.x;
        ev.zoneY = boss.y;
      } else if (ev.spawnTick <= 0 && this.polygons.length < this.mode.maxPolygons + 55) {
        ev.spawnTick = ev.id === 'shiny_rain' ? 2.6 : ev.id === 'pentagon_surge' ? 2.4 : 4.5;
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * ev.zoneR * 0.88;
        const sx = clamp(ev.zoneX + Math.cos(a) * d, 200, this.arenaW - 200);
        const sy = clamp(ev.zoneY + Math.sin(a) * d, 200, this.arenaH - 200);
        if (!this.isInsideWall(sx, sy, 48)) {
          if (ev.id === 'pentagon_surge') {
            this.spawnPolygon(Math.random() < 0.2 ? 'hexagon' : 'pentagon', sx, sy, true);
          } else if (ev.id === 'shiny_rain') {
            const r = Math.random();
            this.spawnPolygon(r < 0.55 ? 'green_square' : r < 0.85 ? 'green_triangle' : 'green_pentagon', sx, sy, true);
          } else if (ev.id === 'tesseract_rift') {
            const r = Math.random();
            this.spawnPolygon(r < 0.45 ? 'cube3d' : r < 0.80 ? 'tetra3d' : 'octa3d', sx, sy, true);
          }
        }
      }

      if (ev.timeLeft <= 0) {
        this.pushToast(`Arena Event ended: ${ev.title}.`);
        this.activeEvent = null;
        this.eventTimer = 260 + Math.random() * 120;
        if (this.onHudDirty) this.onHudDirty();
      }
    } else if (this.mode.id !== 'sandbox') {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.triggerArenaEvent();
      }
    }
  }

  // ==================== BATTLE ROYALE SHRINKING STORM ====================
  initBattleRoyale() {
    const cx = this.arenaW * 0.5;
    const cy = this.arenaH * 0.5;
    const startR = Math.hypot(cx, cy) * 0.96;
    const finalOffA = Math.random() * Math.PI * 2;
    const finalOffD = Math.min(this.arenaW, this.arenaH) * (0.08 + Math.random() * 0.14);
    const nextCx = cx + Math.cos(finalOffA) * finalOffD * 0.35;
    const nextCy = cy + Math.sin(finalOffA) * finalOffD * 0.35;
    this.royale = {
      phase: 1,
      maxPhases: 5,
      shrinking: false,
      phaseTimer: 26,
      centerX: cx,
      centerY: cy,
      radius: startR,
      startCenterX: cx,
      startCenterY: cy,
      startRadius: startR,
      nextCenterX: nextCx,
      nextCenterY: nextCy,
      nextRadius: startR * 0.62,
      finalCenterX: cx + Math.cos(finalOffA) * finalOffD,
      finalCenterY: cy + Math.sin(finalOffA) * finalOffD,
      shrinkDuration: 28,
      shrinkElapsed: 0,
      dps: 7,
      totalEntrants: (this.mode.botCount || 31) + 1,
      aliveCount: (this.mode.botCount || 31) + 1,
      victoryTriggered: false,
    };
  }

  forceNextRoyaleStorm() {
    if (!this.royale) return;
    this.royale.phaseTimer = 0.1;
  }

  updateBattleRoyale(dt) {
    const r = this.royale;
    if (!r) return;

    // Count living combatants
    let alive = 0;
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      if (t.alive && !t.isBoss) alive++;
    }
    r.aliveCount = alive;

    // Check Victory Royale!
    if (!r.victoryTriggered && this.playing && this.player && this.player.alive && alive <= 1) {
      r.victoryTriggered = true;
      this.playing = false;
      sfx.playVictory();
      if (this.onProgressionEvent) this.onProgressionEvent('royaleWin', {});
      if (this.onRoyaleVictory) {
        const p = this.player;
        this.onRoyaleVictory({
          isVictory: true,
          isRoyale: true,
          placement: 1,
          totalEntrants: r.totalEntrants,
          killer: p.name,
          killerClassId: p.classId,
          killerClassName: (TANKS[p.classId] || TANKS.tank).name,
          killerLevel: p.level,
          killerColor: p.color,
          className: (TANKS[p.classId] || TANKS.tank).name,
          score: Math.round(p.score),
          level: p.level,
          kills: p.kills,
          shapes: p.shapesDestroyed || 0,
          damageDealt: Math.round(p.damageDealt || 0),
          bestStreak: p.bestStreak || 0,
          survivedSec: Math.max(1, Math.round(this.simTime - p.spawnedAt)),
        });
      }
      return;
    }

    // Advance Storm phases
    if (!r.shrinking) {
      r.phaseTimer -= dt;
      if (r.phaseTimer <= 0) {
        r.shrinking = true;
        r.shrinkElapsed = 0;
        r.startCenterX = r.centerX;
        r.startCenterY = r.centerY;
        r.startRadius = r.radius;
        r.shrinkDuration = Math.max(16, 30 - r.phase * 2.5);
        this.pushToast(`⚠ STORM PHASE ${r.phase} CLOSING! Move inside the safe circle!`, 'is-boss');
      }
    } else {
      r.shrinkElapsed += dt;
      const frac = clamp(r.shrinkElapsed / r.shrinkDuration, 0, 1);
      r.centerX = r.startCenterX + (r.nextCenterX - r.startCenterX) * frac;
      r.centerY = r.startCenterY + (r.nextCenterY - r.startCenterY) * frac;
      r.radius = r.startRadius + (r.nextRadius - r.startRadius) * frac;
      if (frac >= 1) {
        r.shrinking = false;
        r.phase = Math.min(r.maxPhases + 1, r.phase + 1);
        r.dps = 6 + r.phase * 4.5;
        r.phaseTimer = r.phase > r.maxPhases ? 14 : Math.max(12, 24 - r.phase * 2.2);
        const ratios = [0.62, 0.58, 0.52, 0.44, 0.25, 0.0];
        const mult = ratios[Math.min(ratios.length - 1, r.phase - 1)];
        r.nextRadius = Math.max(r.phase > r.maxPhases ? 0 : 280, r.radius * mult);
        const blend = 0.45;
        r.nextCenterX = r.centerX + (r.finalCenterX - r.centerX) * blend;
        r.nextCenterY = r.centerY + (r.finalCenterY - r.centerY) * blend;
      }
    }

    // Apply Storm tick damage outside the Safe Circle
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      if (!t.alive || t.isBoss) continue;
      const d = Math.hypot(t.x - r.centerX, t.y - r.centerY);
      if (d > r.radius + t.radius * 0.25) {
        this.damageTank(t, r.dps * dt, null, 'The Storm', false, true);
      }
    }
  }

  // ==================== SPECTATE KILLER HELPERS ====================
  startSpectating(tankId = null) {
    let target = tankId ? this.tankById.get(tankId) : null;
    if (!target || !target.alive) {
      target = this.tanks.find((t) => t.alive && t !== this.player && !t.isBoss)
        || this.tanks.find((t) => t.alive && t !== this.player);
    }
    this.spectateTargetId = target ? target.id : null;
    return target || null;
  }

  cycleSpectateTarget() {
    const alive = this.tanks.filter((t) => t.alive && t !== this.player);
    if (!alive.length) {
      this.spectateTargetId = null;
      return null;
    }
    const idx = alive.findIndex((t) => t.id === this.spectateTargetId);
    const next = alive[(idx + 1) % alive.length];
    this.spectateTargetId = next.id;
    return next;
  }

  stopSpectating() {
    this.spectateTargetId = null;
  }

  getSpectateTarget() {
    if (!this.spectateTargetId) return null;
    let target = this.tankById.get(this.spectateTargetId);
    if (!target || !target.alive) {
      target = this.tanks.find((t) => t.alive && t !== this.player && !t.isBoss) || null;
      this.spectateTargetId = target ? target.id : null;
    }
    return target;
  }

  isInsideWall(x, y, pad = 20) {
    for (const w of this.walls) {
      if (x + pad > w.x && x - pad < w.x + w.w && y + pad > w.y && y - pad < w.y + w.h) return true;
    }
    for (const ast of this.asteroids) {
      if (ast.hp > 0 && Math.hypot(x - ast.x, y - ast.y) < ast.radius + pad) return true;
    }
    return false;
  }

  isInsideEnemyBase(x, y, myTeam) {
    if (!this.teamBases.length) return false;
    for (const base of this.teamBases) {
      if (base.team !== myTeam && x >= base.x && x <= base.x + base.w && y >= base.y && y <= base.y + base.h) {
        return true;
      }
    }
    return false;
  }

  pickBotStartLevel(initialSeed = false) {
    const r = Math.random();
    if (initialSeed) {
      // Realistic arena mix: mostly low-level rookies + mid-level contenders up to Lv 20!
      if (r < 0.42) return 1 + Math.floor(Math.random() * 4);       // Lv 1–4
      if (r < 0.68) return 5 + Math.floor(Math.random() * 6);       // Lv 5–10
      if (r < 0.86) return 11 + Math.floor(Math.random() * 5);      // Lv 11–15
      return 16 + Math.floor(Math.random() * 5);                    // Lv 16–20
    }
    // Mid-match respawns: mostly Lv 1–5, occasionally up to Lv 20 (like Diep half-level respawns!)
    if (r < 0.60) return 1 + Math.floor(Math.random() * 4);         // Lv 1–4
    if (r < 0.82) return 5 + Math.floor(Math.random() * 7);         // Lv 5–11
    if (r < 0.94) return 12 + Math.floor(Math.random() * 5);        // Lv 12–16
    return 17 + Math.floor(Math.random() * 4);                      // Lv 17–20
  }

  findSpawnPos(team = null, radius = 26, opts = {}) {
    const { isPlayer = false, isBoss = false } = opts;
    const base = team ? this.teamBases.find((b) => b.team === team) : null;
    const nestClear = Math.min(this.arenaW, this.arenaH) * 0.17;

    // Hard minimum clearance rules: NO tank can EVER spawn on top of you or right beside high-level threats!
    const playerSafeR = isPlayer ? 0 : 1520;         // Bots never pop into existence near/on the player!
    const highLvSafeR = isPlayer ? 1850 : 900;       // Players avoid spawning near high-level (Lv 10+) bots & bosses!
    const anyTankSafeR = isPlayer ? 1180 : 720;      // Never spawn on top of ANY other tank!

    let bestPos = null;
    let bestScore = -Infinity;

    for (let tries = 0; tries < 68; tries++) {
      let x, y;
      if (base) {
        x = base.x + 80 + Math.random() * Math.max(60, base.w - 160);
        y = base.y + 80 + Math.random() * Math.max(60, base.h - 160);
      } else {
        x = 240 + Math.random() * (this.arenaW - 480);
        y = 240 + Math.random() * (this.arenaH - 480);
        if (this.isInsideWall(x, y, radius + 36)) continue;
        // Keep fresh spawns out of the deadly central Pentagon Nest (unless boss)
        if (!isBoss && tries < 52 && Math.hypot(x - this.arenaW * 0.5, y - this.arenaH * 0.5) < nestClear) continue;
      }

      let minAny = Infinity;
      let minThreat = Infinity;
      let distToPlayer = Infinity;
      let hardBlocked = false;

      for (const other of this.tanks) {
        if (!other.alive) continue;
        const d = Math.hypot(other.x - x, other.y - y);
        const sameTeam = !!(team && other.team && team === other.team);

        // Even teammates shouldn't spawn literally stacked on top of each other
        if (d < Math.max(150, other.radius + radius + 90)) {
          hardBlocked = true;
          break;
        }
        if (sameTeam) {
          minAny = Math.min(minAny, d + 400);
          continue;
        }

        if (other.isPlayer) {
          distToPlayer = d;
          if (!isPlayer && d < playerSafeR) {
            hardBlocked = true;
            break;
          }
        }
        minAny = Math.min(minAny, d);
        if (other.level >= 10 || other.isBoss) {
          minThreat = Math.min(minThreat, d);
        }
      }

      if (hardBlocked) continue;

      // Score candidate by worst-case clearance (heavily prioritizing distance from high-level enemies & bosses!)
      const threatCap = Math.min(minThreat, 2600);
      const anyCap = Math.min(minAny, 2200);
      const playerBonus = !isPlayer ? Math.min(distToPlayer, 2600) * 0.35 : 0;
      const score = anyCap + threatCap * 1.45 + playerBonus;

      if (score > bestScore) {
        bestScore = score;
        bestPos = { x, y };
      }

      // Accept early once we find a genuinely roomy, safe spot!
      if (minAny >= anyTankSafeR && minThreat >= highLvSafeR && distToPlayer >= playerSafeR) {
        return { x, y };
      }
    }

    if (bestPos) return bestPos;
    if (base) {
      return {
        x: base.x + base.w * 0.5,
        y: base.y + base.h * 0.5,
      };
    }
    return { x: this.arenaW * 0.16, y: this.arenaH * 0.16 };
  }

  createTank({ name, isPlayer = false, isBoss = false, classId = 'tank', team = null, level = 1, x, y }) {
    const def = ensureMutantTankDef(classId) || TANKS[classId] || TANKS.tank;
    const pos = x != null ? { x, y } : this.findSpawnPos(team, 26, { isPlayer, isBoss });
    const stats = {};
    for (const s of ALL_STAT_DEFS) stats[s.key] = 0;

    let color = def.bodyColor || (isPlayer ? COLORS.player : COLORS.enemy);
    if (team && !def.bodyColor) color = TEAM_COLORS[team] || color;

    const tank = {
      id: NEXT_ID++,
      name: name || 'Tank',
      isPlayer,
      isBoss,
      classId: def.id,
      team,
      color,
      barrelColor: null,
      rainbow: false,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      angle: Math.random() * Math.PI * 2,
      spinAngle: 0,
      radius: 23,
      xp: LEVEL_XP[clamp(level, 1, MAX_LEVEL)] || 0,
      score: LEVEL_XP[clamp(level, 1, MAX_LEVEL)] || 0,
      level: clamp(level, 1, MAX_LEVEL),
      skillPoints: skillPointsForLevel(clamp(level, 1, MAX_LEVEL)),
      spentPoints: 0,
      stats,
      specialKey: def.specialStat || null,
      specialLevel: 0,
      stomach: [],
      stomachCap: 12,
      vacuumActive: false,
      vacuumRange: 108,
      bloatCharge: 0,
      bloatRefillDelay: 0,
      bloatSpurtPhase: 0,
      shotgunCharge: 0,
      shotgunCooldown: 0,
      hp: 95,
      maxHp: 95,
      bodyDmg: 14,
      lastDamageAt: -999,
      lastAttackerId: null,
      lastAttackerName: '',
      lastAttackerClassId: null,
      lastAttackerLevel: 1,
      lastAttackerColor: '#f14e54',
      hitFlash: 0,
      invuln: isPlayer ? 2.5 : isBoss ? 0 : 1.5,
      stealthAlpha: 1,
      mimicAlpha: 0,
      mimicSpin: Math.random() * Math.PI * 2,
      alive: true,
      kills: 0,
      shapesDestroyed: 0,
      damageDealt: 0,
      currentStreak: 0,
      rapidStreak: 0,
      bestStreak: 0,
      lastKillAt: -99,
      portalCd: 0,
      boostCd: 0,
      spawnedAt: this.simTime,
      ignoredTier: 0,
      barrelTimers: [],
      barrelRecoil: [],
      wasFiring: false,
      lastBarrelPeriod: 0,
      turretAngles: [],
      turretTimers: [],
      shields: [],
      orbitPods: [],
      smolUnits: [],
      smolAnchorVisible: true,
      slowTimer: 0,
      slowFactor: 1,
      ramCooldowns: new Map(),
      pulseTimer: 0,
      isRemotePlayer: false,
      peerId: null,
      input: { mx: 0, my: 0, aimX: pos.x + 100, aimY: pos.y, fire: false, repel: false },
    };

    this.applyTankDef(tank, def, true);
    this.tanks.push(tank);
    return tank;
  }

  applyTankDef(tank, def, refillHp = false) {
    const prevDef = TANKS[tank.classId] || null;
    tank.classId = def.id;
    const initBase = 0.56 * Math.pow(0.915, tank.stats?.reload || 0);
    tank.barrelTimers = def.barrels.map((br) => (br.delay || 0) * Math.max(0.045, initBase * br.reload));
    tank.barrelRecoil = def.barrels.map(() => 0);
    tank.wasFiring = false;
    tank.lastBarrelPeriod = initBase;
    tank.turretAngles = (def.turrets || []).map((t) => tank.angle + t.offsetAngle);
    tank.turretTimers = (def.turrets || []).map((_, i) => i * 0.12);
    if (!def.mimicCannon) tank.mimicAlpha = 0;
    if (def.bloated) {
      tank.bloatCharge = prevDef?.bloated ? clamp(tank.bloatCharge || 0, 0, 1) : 0;
      tank.bloatRefillDelay = 0;
      tank.bloatSpurtPhase = 0;
    } else {
      tank.bloatCharge = 0;
      tank.bloatRefillDelay = 0;
      tank.bloatSpurtPhase = 0;
    }
    if (def.shotgun) {
      tank.shotgunCharge = prevDef?.shotgun ? clamp(tank.shotgunCharge || 0, 0, 1) : 0;
      tank.shotgunCooldown = 0;
    } else {
      tank.shotgunCharge = 0;
      tank.shotgunCooldown = 0;
    }
    if (def.gojo) {
      tank.gojoRedCd = tank.gojoRedCd || 0;
      tank.gojoPurpleCd = tank.gojoPurpleCd || 0;
      tank.gojoPurpleCharge = 0;
      tank.gojoDomainActive = !!tank.gojoDomainActive;
      tank.gojoDomainTimer = tank.gojoDomainTimer || 0;
      tank.gojoDomainRadius = tank.gojoDomainRadius || 0;
      tank.gojoDomainMaxRadius = 960;
      tank.gojoBandanaOff = !!tank.gojoDomainActive;
    } else {
      tank.gojoRedCd = 0;
      tank.gojoPurpleCd = 0;
      tank.gojoPurpleCharge = 0;
      tank.gojoDomainActive = false;
      tank.gojoDomainTimer = 0;
      tank.gojoDomainRadius = 0;
      tank.gojoBandanaOff = false;
    }

    // Track every refunded skill point from lost stat pips or special-stat changes/clamps
    let refundedRegular = 0;
    let refundedSpecial = 0;
    let specialSwappedLabel = null;

    // Swap class-specific Special Stat & refund exact cost per pip if path changed!
    const nextSpecial = def.specialStat || null;
    if (tank.specialKey !== nextSpecial) {
      if ((tank.specialLevel || 0) > 0) {
        const refund = tank.specialLevel * getSpecialStatCost(tank.specialKey);
        refundedSpecial += refund;
        tank.skillPoints += refund;
        tank.specialLevel = 0;
        specialSwappedLabel = nextSpecial && SPECIAL_STAT_DEFS[nextSpecial] ? SPECIAL_STAT_DEFS[nextSpecial].label : 'None';
      }
      tank.specialKey = nextSpecial;
    }

    // If the new class has a lower cap on the same Special Stat, clamp & refund excess special pips
    if (tank.specialKey && (tank.specialLevel || 0) > 0) {
      const spCap = this.getSpecialCap(tank);
      if (tank.specialLevel > spCap) {
        const excessSp = tank.specialLevel - spCap;
        const refund = excessSp * getSpecialStatCost(tank.specialKey);
        refundedSpecial += refund;
        tank.skillPoints += refund;
        tank.specialLevel = spCap;
      }
    }

    // If upgrading to Smasher/Melee, refund bullet + knockback stats cleanly so player can pour them into 12/12 body stats!
    if (def.smasher) {
      for (const bk of SMASHER_BLOCKED_STATS) {
        if ((tank.stats[bk] || 0) > 0) {
          refundedRegular += tank.stats[bk];
          tank.skillPoints += tank.stats[bk];
          tank.stats[bk] = 0;
        }
      }
    }

    // If upgrading to Scavenger, refund bullet/body/reload/knockback stats cleanly for Range, Eat Speed & Stomach Size!
    if (def.scavenger) {
      for (const bk of SCAVENGER_BLOCKED_STATS) {
        if ((tank.stats[bk] || 0) > 0) {
          refundedRegular += tank.stats[bk];
          tank.skillPoints += tank.stats[bk];
          tank.stats[bk] = 0;
        }
      }
    } else {
      // Switching away from Scavenger refunds Scavenger-only stats and clears stomach
      for (const sk of SCAVENGER_ONLY_STATS) {
        if ((tank.stats[sk] || 0) > 0) {
          refundedRegular += tank.stats[sk];
          tank.skillPoints += tank.stats[sk];
          tank.stats[sk] = 0;
        }
      }
      tank.stomach = [];
      tank.vacuumActive = false;
    }

    if (!def.smol) {
      tank.smolUnits = [];
    } else if (tank.smolAnchorVisible === undefined) {
      tank.smolAnchorVisible = true;
    }

    // If switching from a higher-cap class (e.g. cap-12 or Overclock 15) down to a lower-cap class, refund every excess pip cleanly
    const newCap = this.getStatCap(tank);
    for (const s of ALL_STAT_DEFS) {
      if ((tank.stats[s.key] || 0) > newCap) {
        const extra = tank.stats[s.key] - newCap;
        tank.stats[s.key] = newCap;
        refundedRegular += extra;
        tank.skillPoints += extra;
      }
    }

    // Strictly reconcile spentPoints from remaining allocated pips so points can never drift or vanish across swaps
    tank.spentPoints = this.calcAllocatedPoints(tank);
    if (!refillHp) {
      const earnedTotal = skillPointsForLevel(tank.level);
      if (tank.spentPoints + tank.skillPoints < earnedTotal) {
        tank.skillPoints = earnedTotal - tank.spentPoints;
      }
    }

    const totalRefunded = refundedRegular + refundedSpecial;
    if (tank === this.player && !refillHp && totalRefunded > 0) {
      if (refundedRegular > 0 && refundedSpecial > 0) {
        this.pushToast(`${def.name}: +${totalRefunded} skill pts refunded (${refundedRegular} stat + ${refundedSpecial} special)!`);
      } else if (refundedSpecial > 0) {
        if (specialSwappedLabel) {
          this.pushToast(`Special Upgrade swapped to ${specialSwappedLabel} (+${refundedSpecial} pts refunded)!`);
        } else {
          this.pushToast(`${def.name}: +${refundedSpecial} special skill pts refunded!`);
        }
      } else if (def.scavenger) {
        this.pushToast(`Scavenger evolved — +${refundedRegular} pts refunded for Range, Eat Speed & Stomach Size!`);
      } else if (def.smasher) {
        this.pushToast(`${def.name} evolved — +${refundedRegular} bullet pts refunded for 12/12 body stats!`);
      } else {
        this.pushToast(`${def.name}: +${refundedRegular} skill pts refunded from lost pips!`);
      }
    }

    // Initialize orbiting defense shields if class has them
    tank.shields = [];
    const shCount = def.orbitShields || 0;
    for (let i = 0; i < shCount; i++) {
      tank.shields.push({
        orbitAngle: (i / shCount) * Math.PI * 2,
        x: tank.x,
        y: tank.y,
        angle: 0,
        radius: 13,
        color: def.bodyColor || tank.color,
      });
    }

    // Initialize orbiting hitbox turret circles (Auto 12 — real hitboxes carrying mounted cannons!)
    tank.orbitPods = [];
    const podCount = def.orbitTurretPods || 0;
    for (let i = 0; i < podCount; i++) {
      const a = (i / podCount) * Math.PI * 2;
      const orbitR = (tank.radius || 32) * 2.25;
      tank.orbitPods.push({
        orbitAngle: a,
        x: tank.x + Math.cos(a) * orbitR,
        y: tank.y + Math.sin(a) * orbitR,
        radius: Math.max(12, (tank.radius || 32) * 0.48),
        turretAngle: a,
        turretTimer: i * 0.14,
        recoil: 0,
      });
    }

    if (def.bodyColor && (!tank.isPlayer || !this.admin.bodyColor)) {
      tank.color = def.bodyColor;
    } else if (tank.isPlayer && this.admin.bodyColor) {
      tank.color = this.admin.bodyColor;
    } else if (tank.team && TEAM_COLORS[tank.team]) {
      tank.color = TEAM_COLORS[tank.team];
    } else {
      tank.color = tank.isPlayer ? COLORS.player : COLORS.enemy;
    }

    this.recalcTankStats(tank, refillHp);
  }

  toggleSmolAnchor(tank = this.player) {
    if (!tank || !TANKS[tank.classId]?.smol) return false;
    tank.smolAnchorVisible = tank.smolAnchorVisible === false;
    return tank.smolAnchorVisible;
  }

  syncSmolUnits(tank, unitMaxHp, refillHp = false) {
    const def = TANKS[tank.classId] || TANKS.smol;
    const isBossCore = !!def.smolBossCore;
    const bossRoles = Array.isArray(def.smolBossRoles) && def.smolBossRoles.length
      ? def.smolBossRoles
      : def.smolLittleGuysOnly
      ? ['smol_triplet', 'smol_rail', 'smol_storm', 'smol_annihilator', 'smol_fortress', 'smol_sawblade', 'smol_fighter', 'smol_streamliner']
      : ['smol_spark', 'smol_destroyer', 'smol_trapper', 'smol_spike', 'smol_assassin', 'smol_triplet'];
    const statScale = def.smolStatScale || (1 / 3);
    const countMult = def.smolCountMult || 1;
    const lvScale = tankLvScale(tank.level);
    if (!Number.isFinite(unitMaxHp) || unitMaxHp <= 0) {
      const baseFullHp = (95 + (tank.level - 1) * 3.2 + (tank.stats?.maxHp || 0) * 48) * (isBossCore ? 1 : (def.hpMult || 1));
      unitMaxHp = baseFullHp * statScale;
    }
    const targetCount = ((def.smolBaseCount || 3) + this.getSpecialLevel(tank, 'moreMinions')) * countMult;
    const unitR = isBossCore
      ? Math.max(10.5, 22 * Math.min(lvScale, 2.36) * (def.smolLittleGuysOnly ? 0.44 : 0.56))
      : Math.max(5.2, tank.radius * 0.56 * (def.smolSizeMult || 1));
    const initBase = 0.56 * Math.pow(0.915, tank.stats?.reload || 0);
    if (!Array.isArray(tank.smolUnits)) tank.smolUnits = [];

    // Trim if downgraded via Admin switcher
    if (tank.smolUnits.length > targetCount) {
      tank.smolUnits.length = targetCount;
    }

    // Update existing units' radius, barrel state & maxHp proportionally
    for (let i = 0; i < tank.smolUnits.length; i++) {
      const u = tank.smolUnits[i];
      const prevMax = u.maxHp || unitMaxHp;
      const roleId = isBossCore ? bossRoles[i % bossRoles.length] : null;
      const roleDef = (roleId && TANKS[roleId]) ? TANKS[roleId] : def;
      const brs = roleDef.barrels || [];
      u.slotIdx = i;
      u.bossRole = roleId;
      u.radius = unitR;
      u.maxHp = unitMaxHp;
      if (u._classId !== roleDef.id || !Array.isArray(u.barrelTimers) || u.barrelTimers.length !== brs.length) {
        u._classId = roleDef.id;
        u.barrelTimers = brs.map((br) => (br.delay || 0) * Math.max(0.045, initBase * (br.reload || 1)) + (i / Math.max(1, targetCount)) * 0.14);
        u.barrelRecoil = brs.map(() => 0);
        u.wasShooting = false;
      }
      if (refillHp) {
        u.alive = true;
        u.hp = unitMaxHp;
        u.regenCharge = 0;
        u.lastDamageAt = -999;
      } else if (u.alive) {
        if (unitMaxHp > prevMax) u.hp = Math.min(unitMaxHp, u.hp + (unitMaxHp - prevMax));
        else if (unitMaxHp < prevMax && prevMax > 0) u.hp = clamp((u.hp / prevMax) * unitMaxHp, 0, unitMaxHp);
        else u.hp = Math.min(u.hp, unitMaxHp);
        if (u.lastDamageAt === undefined) u.lastDamageAt = -999;
      } else {
        u.regenCharge = prevMax > 0 && unitMaxHp < prevMax
          ? clamp(((u.regenCharge || 0) / prevMax) * unitMaxHp, 0, unitMaxHp)
          : Math.min(unitMaxHp, u.regenCharge || 0);
        if (u.lastDamageAt === undefined) u.lastDamageAt = this.simTime;
      }
    }

    // Spawn any newly added Smol mini-tanks (initial 3, Swarm/Micro/Legion multiplier, More Minions, or Boss Escorts!)
    while (tank.smolUnits.length < targetCount) {
      const i = tank.smolUnits.length;
      const roleId = isBossCore ? bossRoles[i % bossRoles.length] : null;
      const roleDef = (roleId && TANKS[roleId]) ? TANKS[roleId] : def;
      const brs = roleDef.barrels || [];
      const ang = (i / Math.max(1, targetCount)) * Math.PI * 2 + 0.4;
      const dist = isBossCore
        ? (tank.radius + unitR + 38 + (i % 3) * 28)
        : (28 + (i % 3) * (countMult > 1 ? 18 : 14));
      const ux = clamp(tank.x + Math.cos(ang) * dist, unitR + 6, this.arenaW - unitR - 6);
      const uy = clamp(tank.y + Math.sin(ang) * dist, unitR + 6, this.arenaH - unitR - 6);
      tank.smolUnits.push({
        id: NEXT_ID++,
        slotIdx: i,
        bossRole: roleId,
        _classId: roleDef.id,
        alive: true,
        x: ux,
        y: uy,
        vx: 0,
        vy: 0,
        angle: tank.angle || 0,
        radius: unitR,
        hp: unitMaxHp,
        maxHp: unitMaxHp,
        regenCharge: 0,
        lastDamageAt: -999,
        recoil: 0,
        fireTimer: (i / Math.max(1, targetCount)) * 0.18,
        barrelTimers: brs.map((br) => (br.delay || 0) * Math.max(0.045, initBase * (br.reload || 1)) + (i / Math.max(1, targetCount)) * 0.14),
        barrelRecoil: brs.map(() => 0),
        wasShooting: false,
        wanderAng: ang,
        wanderR: dist,
        wanderTimer: 0.5 + Math.random() * 1.3,
        strafeDir: i % 2 === 0 ? 1 : -1,
        hitFlash: 0,
      });
      if (!refillHp) {
        this.spawnRingFx(ux, uy, unitR * 0.5, unitR * 2.2, '#38bdf8');
      }
    }

    // For pure Smol squads, main tank.maxHp & tank.hp represent the segmented squad total!
    // (For Giga Mothership smolBossCore, the giant Mothership maintains its own massive Boss HP pool!)
    if (!isBossCore) {
      tank.maxHp = targetCount * unitMaxHp;
      let sumHp = 0;
      for (let i = 0; i < tank.smolUnits.length; i++) {
        const u = tank.smolUnits[i];
        sumHp += u.alive ? Math.max(0, u.hp) : Math.max(0, u.regenCharge || 0);
      }
      tank.hp = clamp(sumHp, 0, tank.maxHp);
    }
  }

  recalcTankStats(tank, refillHp = false) {
    const def = TANKS[tank.classId] || TANKS.tank;
    const isMe = tank === this.player;
    const sizeMod = isMe ? this.admin.sizeMult : 1.0;

    const oldMax = tank.maxHp || 95;
    const lvScale = tankLvScale(tank.level);
    const spThrust = this.getSpecialLevel(tank, 'thrusterBoost');
    const spDash = this.getSpecialLevel(tank, 'dashPower');
    const specialHpMult = Math.pow(0.96, spThrust) * Math.pow(0.965, spDash);
    const scavCfg = def.scavCfg || {};
    const smolScale = (def.smol && !def.smolBossCore) ? (def.smolStatScale || (1 / 3)) : 1;
    tank.radius = 22 * lvScale * def.sizeMult * sizeMod;
    const baseFullHp = (95 + (tank.level - 1) * 3.2 + tank.stats.maxHp * 48) * def.hpMult * specialHpMult;
    tank.bodyDmg = (14 + tank.stats.bodyDmg * 5.8) * def.bodyDmgMult * smolScale * (isMe ? this.getPlayerDmgMult() : 1);
    tank.stomachCap = 12 + (scavCfg.stomachBonus || 0) + (tank.stats.stomachSize || 0) * 8 + this.getSpecialLevel(tank, 'stomachCap') * 8;
    tank.vacuumRange = (108 + (tank.stats.vacuumRange || 0) * 22) * (scavCfg.vacLenMult || 1);

    if (def.smol && !def.smolBossCore) {
      // Every Smol mini-tank has exact smolStatScale (1/3 on Smol, 1/6 on Swarm, 1/9 Micro, 1/10 Legion!) of normal max HP!
      const unitMaxHp = baseFullHp * smolScale;
      this.syncSmolUnits(tank, unitMaxHp, refillHp);
    } else {
      tank.maxHp = baseFullHp;
      if (refillHp) {
        tank.hp = tank.maxHp;
      } else if (tank.maxHp > oldMax) {
        tank.hp = Math.min(tank.maxHp, tank.hp + (tank.maxHp - oldMax));
      } else {
        tank.hp = Math.min(tank.hp, tank.maxHp);
      }
      if (def.smolBossCore) {
        const escortUnitMaxHp = (95 + (tank.level - 1) * 3.2 + tank.stats.maxHp * 48) * 0.45;
        this.syncSmolUnits(tank, escortUnitMaxHp, refillHp);
      }
    }

    // Update shield radii proportionally
    for (const sh of tank.shields) {
      sh.radius = Math.max(10, tank.radius * 0.42);
    }
  }

  spawnPlayer(nick = 'Player', startLevel = 1) {
    this.playerNick = (nick || 'Player').trim().slice(0, 18) || 'Player';
    const team = this.mode.teams === 2 ? 'blue' : this.mode.teams === 4 ? 'blue' : null;
    if (this.player) {
      this.removeTankEntities(this.player.id);
      this.tanks = this.tanks.filter((t) => t !== this.player);
    }
    this.player = this.createTank({
      name: this.playerNick,
      isPlayer: true,
      classId: 'tank',
      team,
      level: startLevel,
    });
    if (this.admin.bodyColor) this.player.color = this.admin.bodyColor;
    if (this.admin.barrelColor) this.player.barrelColor = this.admin.barrelColor;
    this.player.rainbow = this.admin.rainbow;
    this.playing = true;
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    if (this.onHudDirty) this.onHudDirty();
  }

  spawnBot(startLevel = 1, pos = null, forceSkill = null, forceMindset = null) {
    let team = null;
    if (this.mode.teams === 2) {
      const blues = this.tanks.filter((t) => t.alive && t.team === 'blue').length;
      const reds = this.tanks.filter((t) => t.alive && t.team === 'red').length;
      team = blues <= reds ? 'blue' : 'red';
    } else if (this.mode.teams === 4) {
      const order = ['blue', 'red', 'green', 'purple'];
      order.sort((a, b) => this.tanks.filter((t) => t.alive && t.team === a).length - this.tanks.filter((t) => t.alive && t.team === b).length);
      team = order[0];
    }
    const used = new Set(this.tanks.filter((t) => t.alive && !t.isPlayer).map((t) => t.name));
    const pool = BOT_NAMES.filter((n) => !used.has(n));
    const source = pool.length ? pool : BOT_NAMES;
    const name = source[Math.floor(Math.random() * source.length)];
    const bot = this.createTank({
      name,
      isPlayer: false,
      classId: 'tank',
      team,
      level: startLevel,
      x: pos ? pos.x : undefined,
      y: pos ? pos.y : undefined,
    });
    initBotBrain(bot, forceSkill, forceMindset);

    // Pre-evolve class & spend initial stat points when spawning above Level 1 (up to Lv 20, or Admin higher levels)
    if (startLevel >= 15) {
      let guard = 0;
      while (guard++ < 6) {
        const avail = getAvailableUpgrades(bot.classId, bot.level, bot.ignoredTier);
        if (!avail.length) break;
        if ((bot.ai.preferLv20 || bot.ai.preferSmasher) && bot.classId === 'tank' && bot.level >= 20 && bot.ignoredTier < 2) {
          bot.ignoredTier = 2;
          continue;
        }
        const def = TANKS[bot.classId];
        const idx = typeof def?.tier === 'number' ? def.tier - 1 : 0;
        const pref = (bot.ai.steps[idx] || []).filter((id) => avail.includes(id));
        const pick = pref.length ? pref[Math.floor(Math.random() * pref.length)] : avail[Math.floor(Math.random() * avail.length)];
        this.setTankClass(bot, pick);
      }
    }
    if (startLevel > 1 && bot.skillPoints > 0) {
      let guard = 0;
      while (bot.skillPoints > 0 && guard++ < 60) {
        let spent = false;
        const def = TANKS[bot.classId] || TANKS.tank;
        const spCost = getSpecialStatCost(bot.specialKey);
        if (bot.specialKey && bot.skillPoints >= spCost && bot.specialLevel < 3 && Math.random() < 0.18) {
          if (this.spendSpecialPoint(bot)) { spent = true; continue; }
        }
        // Spread points across top archetype stats cleanly
        let bestKey = null;
        let bestScore = -Infinity;
        for (let i = 0; i < bot.ai.build.length; i++) {
          const k = bot.ai.build[i];
          if (def.smasher && SMASHER_BLOCKED_STATS.has(k)) continue;
          if ((bot.stats[k] || 0) >= this.getStatCap(bot)) continue;
          const sc = (bot.ai.build.length - i) * 1.3 - (bot.stats[k] || 0) * 1.1;
          if (sc > bestScore) { bestScore = sc; bestKey = k; }
        }
        if (bestKey && this.spendStatPoint(bot, bestKey)) spent = true;
        if (!spent) break;
      }
      bot.hp = bot.maxHp;
    }
    return bot;
  }

  spawnBoss(bossKey = null, pos = null) {
    const keys = [
      'boss_guardian', 'boss_summoner', 'boss_defender', 'boss_void_sovereign',
      'boss_fallen_booster', 'boss_fallen_overlord', 'boss_fallen_annihilator',
      'boss_fallen_penta', 'boss_fallen_ranger', 'boss_fallen_rocketeer',
      'boss_fallen_skimmer', 'boss_fallen_octo', 'boss_fallen_factory', 'boss_fallen_spike',
    ];
    const id = bossKey && TANKS[bossKey] ? bossKey : keys[Math.floor(Math.random() * keys.length)];
    const def = TANKS[id];
    const nestR = Math.min(this.arenaW, this.arenaH) * 0.14;
    const p = pos || {
      x: this.arenaW * 0.5 + (Math.random() - 0.5) * nestR * 2,
      y: this.arenaH * 0.5 + (Math.random() - 0.5) * nestR * 2,
    };
    const boss = this.createTank({
      name: def.name,
      isPlayer: false,
      isBoss: true,
      classId: id,
      team: 'boss',
      level: 60,
      x: clamp(p.x, 140, this.arenaW - 140),
      y: clamp(p.y, 140, this.arenaH - 140),
    });
    boss.xp = 35000;
    boss.score = 35000;
    // Give bosses strong core stats
    boss.stats.bulletDmg = 6;
    boss.stats.bulletPen = 6;
    boss.stats.reload = 5;
    boss.stats.bulletSpd = 5;
    boss.stats.moveSpd = 4;
    boss.stats.bodyDmg = 6;
    this.recalcTankStats(boss, true);
    initBotBrain(boss, 'high', 'aggressive');

    const banner = id === 'boss_guardian'
      ? 'The Guardian of the Pentagons has spawned!'
      : id === 'boss_void_sovereign'
      ? 'APEX BOSS: The Void Sovereign has torn open the arena!'
      : `${def.name} has entered the arena!`;
    this.pushToast(banner, 'is-boss');
    sfx.playBossWarn();
    return boss;
  }

  spawnMutant(pos = null) {
    const classId = createRandomMutantClassId();
    const def = ensureMutantTankDef(classId) || TANKS.tank;
    let sx = pos ? pos.x : this.arenaW * 0.5;
    let sy = pos ? pos.y : this.arenaH * 0.5;
    if (!pos && this.radioactiveZone) {
      const rz = this.radioactiveZone;
      const a = Math.random() * Math.PI * 2;
      const d = 160 + Math.random() * (rz.r * 0.78);
      sx = rz.x + Math.cos(a) * d;
      sy = rz.y + Math.sin(a) * d;
    }
    const level = 55 + Math.floor(Math.random() * 60); // Lv 55–114 fierce Green-Zone guardians!
    const mutant = this.createTank({
      name: `☢ ${def.name}`,
      isPlayer: false,
      isBoss: false,
      classId,
      team: 'mutant',
      level,
      x: clamp(sx, 120, this.arenaW - 120),
      y: clamp(sy, 120, this.arenaH - 120),
    });
    mutant.isMutant = true;
    mutant.color = def.bodyColor || '#39ff14';
    mutant.barrelColor = def.barrelColor || '#1e293b';
    // Allocate dangerous combat stats on every Mutant (high HP, damage, pen, reload & speed)
    mutant.stats.regen = 5;
    mutant.stats.maxHp = 7;
    mutant.stats.bodyDmg = 5;
    mutant.stats.bulletSpd = 6;
    mutant.stats.bulletPen = 7;
    mutant.stats.bulletDmg = 7;
    mutant.stats.reload = 7;
    mutant.stats.moveSpd = 6;
    mutant.stats.knockback = 4;
    mutant.skillPoints = 0;
    mutant.spentPoints = this.calcAllocatedPoints(mutant);
    this.recalcTankStats(mutant, true);
    initBotBrain(mutant, Math.random() < 0.45 ? 'god' : 'expert', 'aggressive');
    return mutant;
  }

  pickGiantShinyMiddleType() {
    const roll = Math.random();
    if (roll < 0.015) return 'tesseract4d';
    if (roll < 0.042) return 'octa3d';
    if (roll < 0.078) return 'tetra3d';
    if (roll < 0.118) return 'cube3d';
    if (roll < 0.175) return 'alpha_pentagon';
    if (roll < 0.265) return 'octagon';
    if (roll < 0.380) return 'hexagon';
    if (roll < 0.560) return 'pentagon';
    if (roll < 0.750) return 'triangle';
    if (roll < 0.935) return 'square';
    return roll < 0.975 ? 'crasher' : 'big_crasher';
  }

  spawnPolygon(type, x, y, fadeIn = false, exactType = false) {
    const inGreenArea = !!(
      this.mode?.giant &&
      this.radioactiveZone &&
      Math.hypot(x - this.radioactiveZone.x, y - this.radioactiveZone.y) <= this.radioactiveZone.r
    );
    let resolvedType = type;
    if (!exactType) {
      const rawDef = POLYGON_DEFS[resolvedType];
      if (!rawDef || !rawDef.shiny) {
        const shinyChance = inGreenArea ? 0.95 : 0.05;
        if (Math.random() < shinyChance && SHINY_PROMOTE_MAP[resolvedType]) {
          resolvedType = SHINY_PROMOTE_MAP[resolvedType];
        }
      }
    }
    const def = POLYGON_DEFS[resolvedType] || POLYGON_DEFS.square;
    const dim = def.dim || 2;
    // Everything inside Giant map's dangerous Green Area has DOUBLE HP (2x) and 1.35x body damage!
    const hpMult = inGreenArea ? 2.0 : 1.0;
    const dmgMult = inGreenArea ? 1.35 : 1.0;
    const poly = {
      id: NEXT_ID++,
      type: resolvedType,
      sides: def.sides,
      radius: def.radius,
      hp: def.hp * hpMult,
      maxHp: def.hp * hpMult,
      bodyDmg: Math.round(def.bodyDmg * dmgMult),
      xp: def.xp,
      color: def.color,
      shiny: !!def.shiny,
      radioactive: !!def.radioactive,
      radKind: def.radKind || null,
      isCrasher: !!def.isCrasher,
      inGreenZone: inGreenArea,
      dim,
      mesh: def.mesh || null,
      label: def.label || null,
      x: clamp(x, 45, this.arenaW - 45),
      y: clamp(y, 45, this.arenaH - 45),
      vx: (Math.random() - 0.5) * (dim >= 3 ? 8 : 18),
      vy: (Math.random() - 0.5) * (dim >= 3 ? 8 : 18),
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() < 0.5 ? -1 : 1) * (def.spin + Math.random() * 0.2),
      rotX: Math.random() * Math.PI * 2,
      rotY: Math.random() * Math.PI * 2,
      rotZ: Math.random() * Math.PI * 2,
      rotW: Math.random() * Math.PI * 2,
      spinX: (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.25),
      spinY: (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.30),
      spinW: (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.25),
      hitFlash: 0,
      alpha: fadeIn ? 0.01 : 1,
    };
    this.polygons.push(poly);
    return poly;
  }

  getRadialNorm(x, y) {
    const hw = Math.max(1, this.arenaW * 0.5);
    const hh = Math.max(1, this.arenaH * 0.5);
    return Math.hypot((x - hw) / hw, (y - hh) / hh);
  }

  isCornerField(x, y) {
    const span = Math.min(this.arenaW, this.arenaH) * 0.16;
    const edgeX = Math.min(x, this.arenaW - x);
    const edgeY = Math.min(y, this.arenaH - y);
    return edgeX <= span && edgeY <= span;
  }

  getAreaLimit(x, y) {
    const rNorm = this.getRadialNorm(x, y);
    if (rNorm <= 0.24) return AREA_MAX_NEST;
    if (rNorm <= 0.52) return AREA_MAX_INNER;
    if (rNorm <= 0.80) return AREA_MAX_MID;
    if (this.isCornerField(x, y)) return AREA_MAX_CORNER;
    return AREA_MAX_OUTER;
  }

  countPolysInArea(x, y) {
    const ax = Math.floor(x / AREA_SIZE);
    const ay = Math.floor(y / AREA_SIZE);
    let count = 0;
    for (let i = 0; i < this.polygons.length; i++) {
      const p = this.polygons[i];
      if (p.hp <= 0) continue;
      if (Math.floor(p.x / AREA_SIZE) === ax && Math.floor(p.y / AREA_SIZE) === ay) {
        count++;
      }
    }
    return count;
  }

  trySpawnRareDimensionalShape() {
    if (this.mode.id === 'sandbox') return;
    const isGiantShinyCore = !!(this.mode.giant && this.radioactiveZone);
    const nestR = isGiantShinyCore ? this.radioactiveZone.r : Math.min(this.arenaW, this.arenaH) * 0.105;
    let count3d = 0;
    let count4d = 0;
    for (const p of this.polygons) {
      if (p.dim === 3) count3d++;
      else if (p.dim === 4) count4d++;
    }

    // Ultra-rare 4D Tesseract in the dead center (95% shiny in Giant green middle, 5% shiny elsewhere!)
    const max4d = isGiantShinyCore ? 2 : 1;
    const chance4d = isGiantShinyCore ? 0.14 : 0.032;
    if (count4d < max4d && Math.random() < chance4d) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * nestR * 0.45;
      const poly = this.spawnPolygon('tesseract4d', this.arenaW * 0.5 + Math.cos(a) * d, this.arenaH * 0.5 + Math.sin(a) * d, true);
      this.pushToast(
        poly.shiny
          ? `ULTRA RARE: A ${poly.label} has materialized in the center!`
          : 'ULTRA RARE: A 4D Tesseract has materialized in the center!',
        'is-apex'
      );
      return;
    }

    // Super-rare 3D Square, 3D Triangle, or 3D Octagon in the center Nest (95% shiny in Giant green middle, 5% elsewhere!)
    const max3d = isGiantShinyCore ? 10 : 2;
    const chance3d = isGiantShinyCore ? 0.42 : 0.14;
    if (count3d < max3d && Math.random() < chance3d) {
      const a = Math.random() * Math.PI * 2;
      const d = 40 + Math.random() * nestR * 0.72;
      const r = Math.random();
      const type = r < 0.40 ? 'cube3d' : r < 0.74 ? 'tetra3d' : 'octa3d';
      const poly = this.spawnPolygon(type, this.arenaW * 0.5 + Math.cos(a) * d, this.arenaH * 0.5 + Math.sin(a) * d, true);
      this.pushToast(
        poly.shiny
          ? `SHINY RARE: A ${poly.label} materialized in the center!`
          : `RARE: A giant ${poly.label} appeared in the center Nest!`
      );
    }
  }

  spawnPolygonClump(fadeIn = true, forcedZone = null, forcedCorner = -1) {
    if (this.polygons.length >= this.mode.maxPolygons) return 0;

    let zone = forcedZone;
    if (!zone) {
      const zr = Math.random();
      zone = zr < 0.18 ? 'corner' : zr < 0.93 ? 'radial' : 'outer';
    }

    const hw = this.arenaW * 0.5;
    const hh = this.arenaH * 0.5;
    const cornerSpan = Math.min(this.arenaW, this.arenaH) * 0.155;
    let cx = 0;
    let cy = 0;
    let limit = AREA_MAX_OUTER;
    let areaCount = 0;
    let found = false;

    for (let attempt = 0; attempt < 10; attempt++) {
      if (zone === 'corner') {
        const cIdx = forcedCorner >= 0 ? (forcedCorner % 4) : Math.floor(Math.random() * 4);
        const minPad = 165;
        const maxPad = Math.max(minPad + 140, cornerSpan);
        const ox = minPad + Math.random() * (maxPad - minPad);
        const oy = minPad + Math.random() * (maxPad - minPad);
        cx = (cIdx === 0 || cIdx === 2) ? ox : (this.arenaW - ox);
        cy = (cIdx === 0 || cIdx === 1) ? oy : (this.arenaH - oy);
      } else if (zone === 'radial') {
        // Center-biased radial distribution: smoothly spawns MORE shapes the closer you get to the middle!
        const ang = Math.random() * Math.PI * 2;
        const rNorm = Math.pow(Math.random(), 1.15) * 0.82;
        cx = clamp(hw + Math.cos(ang) * rNorm * hw, 150, this.arenaW - 150);
        cy = clamp(hh + Math.sin(ang) * rNorm * hh, 150, this.arenaH - 150);
      } else {
        cx = 145 + Math.random() * (this.arenaW - 290);
        cy = 145 + Math.random() * (this.arenaH - 290);
      }

      if (this.isInsideWall(cx, cy, 78)) continue;
      limit = this.getAreaLimit(cx, cy);
      areaCount = this.countPolysInArea(cx, cy);
      if (areaCount >= limit) continue;

      // Prefer clump centers clearly separated from neighboring clumps on the first 6 attempts
      if (attempt < 6) {
        const rCenter = this.getRadialNorm(cx, cy);
        const minSep = rCenter <= 0.26 ? 125 : zone === 'corner' ? 140 : rCenter <= 0.55 ? 165 : 225;
        const minSep2 = minSep * minSep;
        let tooClose = false;
        for (let i = 0; i < this.polygons.length; i++) {
          const p = this.polygons[i];
          const dx = p.x - cx;
          const dy = p.y - cy;
          if (dx * dx + dy * dy < minSep2) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
      }

      found = true;
      break;
    }

    if (!found) return 0;

    const slotsLeft = Math.min(limit - areaCount, this.mode.maxPolygons - this.polygons.length);
    if (slotsLeft <= 0) return 0;

    const rNorm = this.getRadialNorm(cx, cy);
    const inRadioactive = !!(this.radioactiveZone && Math.hypot(cx - this.radioactiveZone.x, cy - this.radioactiveZone.y) <= this.radioactiveZone.r);
    const inPurple = !inRadioactive && !!(this.purpleZones && this.purpleZones.some((pz) => Math.hypot(cx - pz.x, cy - pz.y) <= pz.r));
    const inNest = !inRadioactive && (inPurple || (!this.mode.giant && rNorm <= 0.24));
    const inInner = !inRadioactive && !inNest && rNorm <= 0.52;
    const inCorner = zone === 'corner' || this.isCornerField(cx, cy);

    // Corner fields spawn wide square meadows (7-10); center/inner spawn denser clumps (4-6); outer spawn calmer clumps (3-4)
    const rawDesired = inCorner
      ? (7 + Math.floor(Math.random() * 4))
      : (inRadioactive || inNest || inInner)
      ? (4 + Math.floor(Math.random() * 3))
      : (3 + Math.floor(Math.random() * 2));
    const desired = Math.min(slotsLeft, rawDesired);

    const clumpRoll = Math.random();
    const baseAngle = Math.random() * Math.PI * 2;
    let spawned = 0;

    for (let i = 0; i < desired; i++) {
      let type;
      if (inRadioactive) {
        type = this.pickGiantShinyMiddleType();
      } else if (inNest) {
        const roll = Math.random();
        if (roll < 0.025 && inPurple) type = 'alpha_pentagon';
        else if (roll < 0.095) type = 'octagon';
        else if (roll < 0.26) type = 'hexagon';
        else type = 'pentagon';
      } else if (inCorner) {
        // Lush corner fields of yellow squares (with occasional triangles — 5% shiny rolled in spawnPolygon!)
        const roll = Math.random();
        if (roll < 0.10) type = 'triangle';
        else type = 'square';
      } else if (inInner) {
        // Inner ring ramping into the center Nest: strong mix of pentagons, triangles, and occasional hexagons
        const roll = Math.random();
        if (roll < 0.032) type = 'hexagon';
        else if (clumpRoll < 0.46) type = roll < 0.72 ? 'pentagon' : 'triangle';
        else if (clumpRoll < 0.80) type = roll < 0.68 ? 'triangle' : 'pentagon';
        else type = roll < 0.66 ? 'square' : 'triangle';
      } else {
        const roll = Math.random();
        if (clumpRoll < 0.54) type = roll < 0.78 ? 'square' : 'triangle';
        else if (clumpRoll < 0.85) type = roll < 0.72 ? 'triangle' : 'square';
        else type = roll < 0.58 ? 'pentagon' : 'triangle';
      }

      const ang = baseAngle + (i / desired) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const dist = inCorner
        ? (i === 0 ? Math.random() * 24 : (42 + Math.random() * 102))
        : (i === 0 ? Math.random() * 20 : (40 + Math.random() * 68));
      let px = clamp(cx + Math.cos(ang) * dist, 55, this.arenaW - 55);
      let py = clamp(cy + Math.sin(ang) * dist, 55, this.arenaH - 55);
      if (inRadioactive && this.radioactiveZone) {
        const rz = this.radioactiveZone;
        const dx = px - rz.x;
        const dy = py - rz.y;
        const d = Math.hypot(dx, dy);
        if (d > rz.r - 45) {
          const sc = (rz.r - 45) / (d || 1);
          px = rz.x + dx * sc;
          py = rz.y + dy * sc;
        }
      }
      if (this.isInsideWall(px, py, 34)) continue;
      if (this.countPolysInArea(px, py) >= this.getAreaLimit(px, py)) continue;
      this.spawnPolygon(type, px, py, fadeIn);
      spawned++;
    }
    return spawned;
  }

  spawnRandomPolygon(fadeIn = true) {
    return this.spawnPolygonClump(fadeIn);
  }

  grantXp(tank, amount) {
    if (!tank || !tank.alive || amount <= 0) return;
    const xpGain = amount * (this.mode?.xpMult || 1);
    const prevLv = tank.level;
    tank.xp += xpGain;
    tank.score += xpGain;
    const newLv = levelFromXp(tank.xp);
    if (newLv > prevLv) {
      const oldPts = skillPointsForLevel(prevLv);
      const newPts = skillPointsForLevel(newLv);
      tank.level = newLv;
      tank.skillPoints += Math.max(0, newPts - oldPts);
      this.recalcTankStats(tank, false);
      if (tank === this.player) {
        if (prevLv < 200 && newLv >= 200) {
          this.pushToast('LEVEL 200 FINAL MEGASHIP UNLOCKED!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (prevLv < 175 && newLv >= 175) {
          this.pushToast('LEVEL 175 TITAN EVOLUTION TIER UNLOCKED!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (prevLv < 150 && newLv >= 150) {
          this.pushToast('LEVEL 150 SOVEREIGN EVOLUTION TIER UNLOCKED!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (prevLv < 125 && newLv >= 125) {
          this.pushToast('LEVEL 125 MYTHIC TIER UNLOCKED!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (prevLv < 90 && newLv >= 90) {
          this.pushToast('Level 90 — Ascended Evolution Tier Reached!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (prevLv < SKILL_CAP_LEVEL && newLv >= SKILL_CAP_LEVEL) {
          this.pushToast(`Level ${SKILL_CAP_LEVEL} — Max Skill Pips Reached! Climb to Lv 125–200 Final Megaship!`);
          sfx.playLevelUp(false);
        } else if (prevLv < 60 && newLv >= 60) {
          this.pushToast('LEVEL 60 APEX EVOLUTION UNLOCKED!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (prevLv < 25 && newLv >= 25 && tank.classId === 'tank') {
          this.pushToast('Level 25 — Smol Squad Path Unlocked!');
          sfx.playLevelUp(false);
        } else if (prevLv < 50 && newLv >= 50 && TANKS[tank.classId]?.smol && TANKS[tank.classId]?.tier === 3) {
          this.pushToast('Level 50 — Smol Tier 4 Evolutions Available!');
          sfx.playLevelUp(false);
        } else if (prevLv < 35 && newLv >= 35 && tank.classId === 'smol') {
          this.pushToast('Level 35 — Smol Evolutions Available!');
          sfx.playLevelUp(false);
        } else if ((prevLv < 15 && newLv >= 15) || (prevLv < 30 && newLv >= 30) || (prevLv < 45 && newLv >= 45)) {
          this.pushToast(`Level ${newLv} — New Tank Upgrades Available!`);
          sfx.playLevelUp(false);
        }
        // Apply M+stat max queue if set
        if (this.statMaxQueue === '__special__') {
          let guard = 0;
          while (guard++ < 24 && this.spendSpecialPoint(tank)) {}
        } else if (this.statMaxQueue) {
          let guard = 0;
          while (guard++ < 24 && tank.skillPoints > 0 && this.spendStatPoint(tank, this.statMaxQueue)) {}
        }
        if (this.onHudDirty) this.onHudDirty();
      }
    }
  }

  getStatCap(tank) {
    if (tank === this.player && this.admin.overclock) return 15;
    const def = TANKS[tank.classId] || TANKS.tank;
    return (def.smasher || def.cap12) ? 12 : 8;
  }

  getSpecialCap(tank) {
    const defMax = SPECIAL_STAT_DEFS[tank?.specialKey]?.maxLevel || SPECIAL_STAT_MAX;
    if (tank === this.player && this.admin.overclock) {
      return defMax < SPECIAL_STAT_MAX ? defMax : 8;
    }
    return defMax;
  }

  getSpecialLevel(tank, key) {
    if (!tank || !key) return 0;
    return tank.specialKey === key ? (tank.specialLevel || 0) : 0;
  }

  calcAllocatedPoints(tank) {
    if (!tank) return 0;
    let total = 0;
    for (const s of ALL_STAT_DEFS) total += (tank.stats?.[s.key] || 0);
    if (tank.specialKey && (tank.specialLevel || 0) > 0) {
      total += tank.specialLevel * getSpecialStatCost(tank.specialKey);
    }
    return total;
  }

  spendStatPoint(tank, statKey) {
    if (!tank || !tank.alive) return false;
    const def = TANKS[tank.classId] || TANKS.tank;
    if (def.scavenger && SCAVENGER_BLOCKED_STATS.has(statKey)) return false;
    if (!def.scavenger && SCAVENGER_ONLY_STATS.has(statKey)) return false;
    if (def.smasher && SMASHER_BLOCKED_STATS.has(statKey)) return false;
    const cap = this.getStatCap(tank);
    if ((tank.stats[statKey] || 0) >= cap) return false;
    if (tank.skillPoints <= 0 && !(tank === this.player && this.admin.overclock)) return false;
    if (tank.skillPoints > 0) tank.skillPoints--;
    tank.spentPoints++;
    tank.stats[statKey] = (tank.stats[statKey] || 0) + 1;
    this.recalcTankStats(tank, false);
    if (tank === this.player && this.onHudDirty) this.onHudDirty();
    return true;
  }

  spendSpecialPoint(tank) {
    if (!tank || !tank.alive || !tank.specialKey) return false;
    const cap = this.getSpecialCap(tank);
    if ((tank.specialLevel || 0) >= cap) return false;
    const isOC = tank === this.player && this.admin.overclock;
    const cost = isOC ? 0 : getSpecialStatCost(tank.specialKey);
    if (tank.skillPoints < cost) return false;
    tank.skillPoints -= cost;
    tank.spentPoints += cost;
    tank.specialLevel = (tank.specialLevel || 0) + 1;
    this.recalcTankStats(tank, false);
    if (tank === this.player && this.onHudDirty) this.onHudDirty();
    return true;
  }

  setTankClass(tank, classId) {
    const def = TANKS[classId];
    if (!tank || !def) return;
    // Clear existing drones belonging to old class if switching away from drone/reviver/minion class
    const prevDef = TANKS[tank.classId];
    if ((prevDef?.maxDrones || 0) !== (def.maxDrones || 0) || prevDef?.necroConvert !== def.necroConvert) {
      this.projectiles = this.projectiles.filter((p) => !(p.ownerId === tank.id && ALL_DRONE_KINDS.has(p.kind)));
    }
    tank.ignoredTier = 0;
    this.applyTankDef(tank, def, false);
    if (tank === this.player && this.onProgressionEvent) {
      this.onProgressionEvent('class', { classId });
    }

    // Give reviver classes (Necromancer, Lich Lord, Abovemancer, Ascendmancer, Trimancer, Allmancer) a matching starter squad!
    if (def.necroConvert) {
      const starterList = def.necroConvert === 'everything'
        ? ['necroDrone', 'necroDrone', 'triDrone', 'triDrone', 'pentaDrone', 'octaDrone']
        : def.necroConvert === 'octagon'
        ? ['octaDrone', 'octaDrone', 'octaDrone', 'octaDrone']
        : def.necroConvert === 'triangle'
        ? ['triDrone', 'triDrone', 'triDrone', 'triDrone', 'triDrone']
        : ['necroDrone', 'necroDrone', 'necroDrone', 'necroDrone', 'necroDrone'];
      for (let i = 0; i < starterList.length; i++) {
        const a = (i / starterList.length) * Math.PI * 2;
        this.spawnRevivedDrone(tank, starterList[i], tank.x + Math.cos(a) * (tank.radius + 34), tank.y + Math.sin(a) * (tank.radius + 34), a);
      }
    }

    if (tank === this.player) {
      sfx.playLevelUp((typeof def.tier === 'number' && def.tier >= 5) || def.tier === 'special');
      if (this.onHudDirty) this.onHudDirty();
    }
  }

  // ==================== ADMIN PANEL API ====================
  setPlayerLevel(targetLv) {
    if (!this.player || !this.player.alive) return;
    const lv = clamp(Math.round(targetLv), 1, MAX_LEVEL);
    this.player.level = lv;
    this.player.xp = Math.max(this.player.xp, LEVEL_XP[lv]);
    this.player.score = Math.max(this.player.score, LEVEL_XP[lv]);
    const totalPts = skillPointsForLevel(lv);
    this.player.skillPoints = Math.max(0, totalPts - this.player.spentPoints);
    this.recalcTankStats(this.player, false);
    if (this.onHudDirty) this.onHudDirty();
  }

  maxPlayerStats(cap = 8) {
    if (!this.player) return;
    const def = TANKS[this.player.classId] || TANKS.tank;
    const effCap = cap === 8 ? ((def.smasher || def.cap12) ? 12 : 8) : cap;
    for (const s of ALL_STAT_DEFS) {
      const blocked = def.scavenger
        ? SCAVENGER_BLOCKED_STATS.has(s.key)
        : (SCAVENGER_ONLY_STATS.has(s.key) || !!(def.smasher && SMASHER_BLOCKED_STATS.has(s.key)));
      this.player.stats[s.key] = blocked ? 0 : effCap;
    }
    const defMax = SPECIAL_STAT_DEFS[this.player.specialKey]?.maxLevel || SPECIAL_STAT_MAX;
    const spCap = cap >= 15 ? (defMax < SPECIAL_STAT_MAX ? defMax : 8) : defMax;
    this.player.specialLevel = this.player.specialKey ? spCap : 0;
    this.player.spentPoints = this.calcAllocatedPoints(this.player);
    this.player.skillPoints = 0;
    this.recalcTankStats(this.player, true);
    if (this.onHudDirty) this.onHudDirty();
  }

  resetPlayerStats() {
    if (!this.player) return;
    for (const s of ALL_STAT_DEFS) this.player.stats[s.key] = 0;
    this.player.specialLevel = 0;
    this.player.spentPoints = 0;
    this.player.skillPoints = skillPointsForLevel(this.player.level);
    this.recalcTankStats(this.player, true);
    if (this.onHudDirty) this.onHudDirty();
  }

  spawnAdminEntity(spec, useCursor = false) {
    const [cat, kind] = spec.split(':');
    const origin = useCursor
      ? { x: this.mouseWorld.x, y: this.mouseWorld.y }
      : this.player && this.player.alive
      ? { x: this.player.x + Math.cos(this.player.angle) * 260, y: this.player.y + Math.sin(this.player.angle) * 260 }
      : { x: this.arenaW * 0.5, y: this.arenaH * 0.5 };

    const ox = clamp(origin.x, 90, this.arenaW - 90);
    const oy = clamp(origin.y, 90, this.arenaH - 90);

    if (cat === 'boss') {
      if (kind === 'rush') {
        this.spawnAdminBossRush(useCursor);
      } else {
        this.spawnBoss(`boss_${kind}`, { x: ox, y: oy });
      }
    } else if (cat === 'poly') {
      if (kind === 'tesseract10') {
        this.spawnAdminTesseractBurst(useCursor);
      } else if (kind === 'pentagon_cluster') {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          this.spawnPolygon('pentagon', ox + Math.cos(a) * 65, oy + Math.sin(a) * 65, false, true);
        }
      } else if (kind === 'crasher_swarm') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.spawnPolygon(i % 2 === 0 ? 'crasher' : 'big_crasher', ox + Math.cos(a) * 80, oy + Math.sin(a) * 80, false, true);
        }
      } else {
        this.spawnPolygon(kind, ox, oy, false, true);
      }
      sfx.playPop(true);
    } else if (cat === 'bot') {
      if (kind === 'megaship') {
        this.spawnMegashipRival(useCursor);
      } else if (kind === 'mutant') {
        const mut = this.spawnMutant({ x: ox, y: oy });
        this.spawnRingFx(mut.x, mut.y, mut.radius * 0.6, mut.radius * 2.5, '#39ff14');
        this.pushToast(`Spawned weird Mutant: ${mut.name} (Lv ${mut.level})!`, 'is-apex');
        sfx.playPop(true);
      } else if (kind === 'wave5') {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          this.spawnBot(30 + Math.floor(Math.random() * 25), { x: ox + Math.cos(a) * 160, y: oy + Math.sin(a) * 160 });
        }
        this.pushToast('Spawned 5 Rival AI Bots!');
      } else if (kind === 'god') {
        this.spawnBot(60, { x: ox, y: oy }, 'god', 'aggressive');
        this.pushToast('Spawned RARE GOD-TIER Apex Bot (Lv 60)!', 'is-apex');
      } else {
        const lv = Number(kind) || 30;
        this.spawnBot(lv, { x: ox, y: oy });
        this.pushToast(`Spawned Lv ${lv} AI Bot!`);
      }
    }
  }

  killAllBots() {
    for (const t of this.tanks) {
      if (t !== this.player && !t.isRemotePlayer && t.alive) {
        t.alive = false;
        this.spawnRingFx(t.x, t.y, t.radius, t.radius * 2.8, t.color);
        this.removeTankEntities(t.id);
      }
    }
    this.tanks = this.tanks.filter((t) => t.alive || t === this.player || t.isRemotePlayer);
    this.pushToast('Eliminated all AI tanks & bosses.');
    sfx.playPop(true);
  }

  nukeArena() {
    this.killAllBots();
    for (const poly of this.polygons) {
      if (Math.random() < 0.25) this.spawnRingFx(poly.x, poly.y, poly.radius, poly.radius * 2.2, poly.color);
    }
    this.polygons = [];
    this.projectiles = [];
    this.particles = [];
    this.pushToast('ARENA NUKED!', 'is-boss');
  }

  getPlayerDmgMult() {
    return (this.admin.dmgMult || 1) * (this.admin.oneShot ? 10 : 1);
  }

  isAdminOpTank(tank) {
    if (!tank) return false;
    if (ADMIN_OP_CLASSES.has(tank.classId)) return true;
    if (TANKS[tank.classId]?.adminOnly) return true;
    if (tank === this.player && this.admin.oneShot) return true;
    return false;
  }

  pushKillFeed(entry) {
    if (!entry) return;
    const item = {
      id: this._nextKillFeedId++,
      killer: String(entry.killer || 'Arena').slice(0, 22),
      killerClass: entry.killerClass || '',
      killerColor: entry.killerColor || '#f14e54',
      killerIsPlayer: !!entry.killerIsPlayer,
      killerIsBoss: !!entry.killerIsBoss,
      killerId: entry.killerId || 0,
      victim: String(entry.victim || 'Tank').slice(0, 22),
      victimClass: entry.victimClass || '',
      victimColor: entry.victimColor || '#f14e54',
      victimIsPlayer: !!entry.victimIsPlayer,
      victimIsBoss: !!entry.victimIsBoss,
      victimId: entry.victimId || 0,
      time: this.simTime,
      ttl: 8.5,
    };
    this.killFeed.push(item);
    while (this.killFeed.length > 6) {
      this.killFeed.shift();
    }
    if (this.onHudDirty) this.onHudDirty();
  }

  renamePlayer(rawName) {
    const clean = String(rawName || '').trim().slice(0, 18) || 'Player';
    this.playerNick = clean;
    if (this.player) {
      this.player.name = clean;
      if (this.onHudDirty) this.onHudDirty();
    }
    this.pushToast(`Renamed to "${clean}"`);
  }

  spawnPlayerClone(isAlly = true) {
    const p = this.player;
    if (!p || !p.alive) return null;
    const ang = p.angle + (isAlly ? 0.65 : 0);
    const dist = Math.max(140, p.radius * 3.4);
    const ox = clamp(p.x + Math.cos(ang) * dist, 90, this.arenaW - 90);
    const oy = clamp(p.y + Math.sin(ang) * dist, 90, this.arenaH - 90);

    let team = null;
    if (isAlly) {
      if (!p.team) p.team = 'player_ally';
      team = p.team;
    } else if (this.mode.teams === 2) {
      team = p.team === 'blue' ? 'red' : 'blue';
    } else if (this.mode.teams === 4) {
      team = p.team === 'red' ? 'green' : 'red';
    }

    const tag = isAlly ? ' (Ally)' : ' (Rival)';
    const baseName = String(p.name || 'Player').slice(0, Math.max(4, 18 - tag.length));
    const clone = this.createTank({
      name: `${baseName}${tag}`,
      isPlayer: false,
      classId: p.classId,
      team,
      level: p.level,
      x: ox,
      y: oy,
    });
    initBotBrain(clone, 'god', 'aggressive');
    for (const k of Object.keys(p.stats || {})) {
      clone.stats[k] = p.stats[k];
    }
    clone.specialKey = p.specialKey;
    clone.specialLevel = p.specialLevel || 0;
    clone.skillPoints = 0;
    this.applyTankDef(clone, TANKS[p.classId] || TANKS.tank, true);
    clone.color = isAlly ? (p.color || COLORS.player) : COLORS.enemy;
    clone.rainbow = isAlly && p.rainbow;
    this.spawnRingFx(clone.x, clone.y, clone.radius, clone.radius * 2.8, clone.color);
    this.pushToast(
      `Spawned ${isAlly ? 'ALLY' : 'HOSTILE RIVAL'} clone of ${TANKS[p.classId]?.name || 'Tank'} (Lv ${p.level})!`,
      isAlly ? '' : 'is-apex'
    );
    sfx.playPop(true);
    return clone;
  }

  spawnAdminBossRush(useCursor = false) {
    const origin = useCursor
      ? { x: this.mouseWorld.x, y: this.mouseWorld.y }
      : this.player && this.player.alive
      ? { x: this.player.x, y: this.player.y }
      : { x: this.arenaW * 0.5, y: this.arenaH * 0.5 };
    const bosses = [
      'boss_guardian', 'boss_summoner', 'boss_defender', 'boss_void_sovereign',
      'boss_fallen_booster', 'boss_fallen_overlord', 'boss_fallen_annihilator',
      'boss_fallen_penta', 'boss_fallen_ranger', 'boss_fallen_rocketeer',
      'boss_fallen_skimmer', 'boss_fallen_octo', 'boss_fallen_factory', 'boss_fallen_spike',
    ];
    for (let i = 0; i < bosses.length; i++) {
      const a = (i / bosses.length) * Math.PI * 2;
      const bx = clamp(origin.x + Math.cos(a) * 420, 120, this.arenaW - 120);
      const by = clamp(origin.y + Math.sin(a) * 420, 120, this.arenaH - 120);
      this.spawnBoss(bosses[i], { x: bx, y: by });
    }
    this.pushToast('BOSS RUSH: ALL 6 ARENA BOSSES SPAWNED!', 'is-boss');
  }

  spawnAdminTesseractBurst(useCursor = false) {
    const origin = useCursor
      ? { x: this.mouseWorld.x, y: this.mouseWorld.y }
      : this.player && this.player.alive
      ? { x: this.player.x + Math.cos(this.player.angle) * 280, y: this.player.y + Math.sin(this.player.angle) * 280 }
      : { x: this.arenaW * 0.5, y: this.arenaH * 0.5 };
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const tx = clamp(origin.x + Math.cos(a) * 165, 90, this.arenaW - 90);
      const ty = clamp(origin.y + Math.sin(a) * 165, 90, this.arenaH - 90);
      this.spawnPolygon('tesseract4d', tx, ty, false, true);
    }
    sfx.playPop(true);
    this.pushToast('Spawned 10× 4D Tesseracts (68,000 XP each)!', 'is-apex');
  }

  spawnMegashipRival(useCursor = false) {
    const origin = useCursor
      ? { x: this.mouseWorld.x, y: this.mouseWorld.y }
      : this.player && this.player.alive
      ? { x: this.player.x + Math.cos(this.player.angle) * 340, y: this.player.y + Math.sin(this.player.angle) * 340 }
      : { x: this.arenaW * 0.5, y: this.arenaH * 0.5 };
    const ox = clamp(origin.x, 120, this.arenaW - 120);
    const oy = clamp(origin.y, 120, this.arenaH - 120);
    const pool = BOT_UPGRADE_CLASSES[10] || ['megaship_twin'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const bot = this.spawnBot(MAX_LEVEL, { x: ox, y: oy }, 'god', 'aggressive');
    this.setTankClass(bot, pick);
    bot.hp = bot.maxHp;
    this.pushToast(`Spawned Lv 200 Rival: ${TANKS[pick]?.name || pick}!`, 'is-boss');
    return bot;
  }

  clearAllPolygons() {
    this.polygons = [];
    this.shards = [];
    this.pushToast('Cleared all arena shapes & XP shards.');
  }

  refillArenaPolygons() {
    let attempts = 0;
    while (this.polygons.length < this.mode.maxPolygons && attempts < 180) {
      attempts++;
      this.spawnPolygonClump(true);
    }
    this.pushToast(`Arena shapes refilled (${this.polygons.length} shapes)!`);
  }

  switchModeLive(modeId) {
    if (!GAME_MODES[modeId]) return;
    const prev = this.player;
    const saved = prev && prev.alive ? {
      name: prev.name,
      classId: prev.classId,
      level: prev.level,
      xp: prev.xp,
      score: prev.score,
      kills: prev.kills,
      stats: { ...prev.stats },
      specialKey: prev.specialKey,
      specialLevel: prev.specialLevel,
      skillPoints: prev.skillPoints,
      spentPoints: prev.spentPoints,
      ignoredTier: prev.ignoredTier,
    } : null;

    this.initArena(modeId, true);
    if (saved && this.player) {
      this.player.name = saved.name;
      this.player.level = saved.level;
      this.player.xp = saved.xp;
      this.player.score = saved.score;
      this.player.kills = saved.kills;
      this.player.stats = saved.stats;
      this.player.specialKey = saved.specialKey;
      this.player.specialLevel = saved.specialLevel;
      this.player.skillPoints = saved.skillPoints;
      this.player.spentPoints = saved.spentPoints;
      this.player.ignoredTier = saved.ignoredTier;
      this.applyTankDef(this.player, TANKS[saved.classId] || TANKS.tank, true);
    }
    this.pushToast(`Switched mode to ${GAME_MODES[modeId].label}!`, 'is-apex');
    if (this.onHudDirty) this.onHudDirty();
  }

  resetAdminPhysics() {
    this.admin.timeScale = 1.0;
    this.admin.dmgMult = 1.0;
    this.admin.oneShot = false;
    this.admin.magnetAll = false;
    this.admin.freezeBots = false;
    this.admin.shieldAura = false;
    this.admin.icePhysics = false;
    this.admin.sizeMult = 1.0;
    this.admin.speedMult = 1.0;
    this.admin.reloadMult = 1.0;
    this.admin.bulletSpdMult = 1.0;
    this.admin.bulletSizeMult = 1.0;
    this.admin.recoilMult = 1.0;
    this.admin.fovMult = 1.0;
    this.admin.bodyColor = null;
    this.admin.barrelColor = null;
    this.admin.rainbow = false;
    if (this.player) {
      this.player.rainbow = false;
      this.player.barrelColor = null;
      this.applyTankDef(this.player, TANKS[this.player.classId] || TANKS.tank, false);
    }
  }

  // ==================== WEAPON FIRING & SPECIAL MECHANICS ====================
  fireBarrel(tank, barrel, barrelIdx, subDt = 0, bloatShot = null) {
    if (barrel.decorative) return;
    const def = TANKS[tank.classId] || TANKS.tank;
    const isMe = tank === this.player;

    // Drone cap check (O(1) cached per-step count + Swarm Capacity / Soul Capacity special stat bonus!)
    const isDroneType = ALL_DRONE_KINDS.has(barrel.proj);
    if (isDroneType) {
      const cap = (def.maxDrones || 8)
        + (barrel.proj === 'necroDrone' ? tank.stats.reload * 2 : 0)
        + this.getSpecialLevel(tank, 'droneCap') * 2
        + this.getSpecialLevel(tank, 'necroCap') * 4;
      const owned = this._droneCounts.get(tank.id) || 0;
      if (owned >= cap) return;
      this._droneCounts.set(tank.id, owned + 1);
    }

    // Class-specific Special Stat modifiers
    const spSpread = this.getSpecialLevel(tank, 'bulletSpread');
    const spShell = this.getSpecialLevel(tank, 'shellMass');
    const spRail = this.getSpecialLevel(tank, 'railPierce');
    const spSniper = this.getSpecialLevel(tank, 'sniperZoom');
    const spBlade = this.getSpecialLevel(tank, 'bladeArc');
    const spTrap = this.getSpecialLevel(tank, 'trapLife');
    const spVortex = this.getSpecialLevel(tank, 'vortexPull');
    const spCluster = this.getSpecialLevel(tank, 'clusterYield');
    const spElectric = this.getSpecialLevel(tank, 'electricRange');
    const spThrust = this.getSpecialLevel(tank, 'thrusterBoost');
    const spSplit = this.getSpecialLevel(tank, 'splitterCount');
    const spMorph = this.getSpecialLevel(tank, 'scaleMorph');
    const spStall = this.getSpecialLevel(tank, 'stallTempo');
    const spAmalgam = this.getSpecialLevel(tank, 'amalgamFusion');
    const spHelix = this.getSpecialLevel(tank, 'helixOrbit');
    const spRapid = this.getSpecialLevel(tank, 'rapidFire');
    const spFan = this.getSpecialLevel(tank, 'fanBarrage');
    const spRing = this.getSpecialLevel(tank, 'ringStorm');
    const spRocket = this.getSpecialLevel(tank, 'rocketSalvo');
    const spBSize = this.getSpecialLevel(tank, 'bulletSize');
    const spBVel = this.getSpecialLevel(tank, 'bulletVelocity');

    const spurtCount = (bloatShot && !isDroneType && barrel.proj !== 'plasmaBeam')
      ? Math.max(1, bloatShot.spurtCount || 1)
      : 1;
    const bCharge = bloatShot ? clamp(bloatShot.charge || 0, 0, 1) : 0;
    const bCfg = bloatShot ? (bloatShot.cfg || {}) : null;

    const effSpread = barrel.spread * Math.pow(0.76, spSpread) * (1 + spRapid * 0.12);
    const baseAimAngle = tank.angle + barrel.angle;
    const angle = baseAimAngle + (Math.random() - 0.5) * effSpread;
    const cosA = Math.cos(baseAimAngle);
    const sinA = Math.sin(baseAimAngle);
    const perpX = -sinA;
    const perpY = cosA;

    const muzzleDist = ((barrel.spawnLength ?? barrel.length) + (barrel.offsetX || 0)) * tank.radius;
    const oy = (barrel.offsetY || 0) * tank.radius;
    const mx = tank.x + cosA * muzzleDist + perpX * oy;
    const my = tank.y + sinA * muzzleDist + perpY * oy;

    // Barrel kick animation + authentic Diep.io tank recoil propulsion!
    tank.barrelRecoil[barrelIdx] = 1.0;
    const recoilScale = isMe ? (this.admin.noRecoil ? 0 : this.admin.recoilMult) : 1.0;
    if (barrel.recoil > 0 && recoilScale !== 0) {
      const isRearJet = Math.abs(wrapAngle(barrel.angle)) > Math.PI * 0.55;
      const thrustMult = isRearJet ? (1 + spThrust * 0.20) : 1;
      const railRecoil = (spRail > 0 && barrel.proj === 'railSlug') ? (1 + spRail * 0.12) : 1;
      const velRecoil = spBVel > 0 ? (1 + spBVel * 0.08) : 1;
      const spurtRecoil = spurtCount > 1 ? (1 + Math.min(0.65, (spurtCount - 1) * 0.16)) : 1;
      const kick = (barrel.recoil * 58 * recoilScale * thrustMult * railRecoil * velRecoil * spurtRecoil) / Math.max(0.7, tank.radius / 22);
      tank.vx -= Math.cos(angle) * kick;
      tank.vy -= Math.sin(angle) * kick;
    }

    // Firing breaks stealth!
    if (def.stealth && !(isMe && this.admin.invisible)) {
      tank.stealthAlpha = 1;
    }

    const dmgScale = isMe ? this.getPlayerDmgMult() : 1;
    let dmg = (8 + tank.stats.bulletDmg * 4.2) * barrel.dmg * dmgScale;
    let penHp = (10 + tank.stats.bulletPen * 7.5) * barrel.pen * (dmgScale > 1 ? Math.sqrt(dmgScale) : 1);
    let bSpd = (440 + tank.stats.bulletSpd * 52) * barrel.spd * (isMe ? this.admin.bulletSpdMult : 1);
    let bSize = Math.max(5.5, tank.radius * 0.41 * barrel.size * (isMe ? this.admin.bulletSizeMult : 1));

    if (spShell > 0 && !isDroneType) {
      bSize *= 1 + spShell * 0.085;
      dmg *= 1 + spShell * 0.11;
      bSpd *= Math.pow(0.97, spShell);
    }
    if (spRail > 0 && barrel.proj === 'railSlug') {
      bSpd *= 1 + spRail * 0.12;
      penHp *= 1 + spRail * 0.26;
    }
    if (spSniper > 0) {
      bSpd *= 1 + spSniper * 0.09;
    }
    if (spCluster > 0 && barrel.proj === 'clusterBomb') {
      bSpd *= Math.pow(0.96, spCluster);
    }
    if (spVortex > 0 && barrel.proj === 'vortexOrb') {
      bSpd *= Math.pow(0.94, spVortex);
    }
    if (spSpread > 0) {
      bSpd *= 1 + spSpread * 0.045;
      penHp *= 1 + spSpread * 0.06;
    }
    if (spRapid > 0) {
      bSpd *= 1 + spRapid * 0.05;
      dmg *= Math.pow(0.97, spRapid);
    }
    if (spFan > 0) {
      penHp *= 1 + spFan * 0.10;
      bSize *= 1 + spFan * 0.08;
      bSpd *= 1 + spFan * 0.06;
    }
    if (spRing > 0) {
      penHp *= 1 + spRing * 0.09;
    }
    if (spBSize > 0 && !isDroneType) {
      bSize *= 1 + spBSize * 0.11;
      penHp *= 1 + spBSize * 0.10;
      dmg *= 1 + spBSize * 0.08;
    }
    if (spBVel > 0) {
      bSpd *= 1 + spBVel * 0.12;
      penHp *= 1 + spBVel * 0.08;
    }
    if (spStall > 0 && barrel.proj === 'stallBullet') {
      bSpd *= Math.pow(0.97, spStall);
    }
    if (spAmalgam > 0 && barrel.proj === 'amalgamBullet') {
      bSpd *= Math.pow(0.97, spAmalgam);
    }
    if (spHelix > 0 && barrel.proj === 'helixBullet') {
      penHp *= 1 + spHelix * 0.10;
    }
    if (spBlade > 0 && barrel.proj === 'boomerang') {
      penHp *= 1 + spBlade * 0.18;
      bSpd *= 1 + spBlade * 0.06;
    }
    if (spTrap > 0 && barrel.proj === 'trap') {
      penHp *= 1 + spTrap * 0.18;
    }

    // Bullet Knockback stat (0..8 / 12, gentle normal 0-pip knockback; +100% of base per pip!) + Heavy Caliber synergy
    const kbMult = (0.42 + (tank.stats.knockback || 0) * 0.42) * (1 + spShell * 0.18);
    const kbPower = clamp(barrel.size || 1, 0.5, 2.8) * kbMult
      * (barrel.proj === 'railSlug' ? 1.45 : barrel.proj === 'vortexOrb' ? 0.25 : 1.0);

    if (isMe) {
      sfx.playShot((barrel.size >= 1.6 || spurtCount >= 4) ? 'heavy' : barrel.proj, 0.065);
    }

    // Continuous Plasma Beam raycast weapon (Prism, Helios, Refractor, Hyperion, Solaris)
    if (barrel.proj === 'plasmaBeam') {
      this.firePlasmaBeam(tank, mx, my, angle, dmg, penHp, barrel, bSize, kbPower);
      return;
    }

    // Gojo Lapse: Blue (Azure Singularity Orb on Left-Click!)
    if (barrel.proj === 'gojoBlue') {
      this.fireGojoBlue(tank, mx, my, angle, dmg, penHp, bSpd);
      return;
    }

    const lifeMap = {
      bullet: 2.25,
      railSlug: 1.55,
      teslaArc: 1.85,
      boomerang: 3.6 * (1 + spBlade * 0.16),
      clusterBomb: 1.65,
      splitShell: (barrel.splitDelay || 2.0) + 0.08,
      gateShell: (barrel.splitDelay || 2.0) + 0.08,
      stasisGateShell: (barrel.splitDelay || 1.9) + 0.08,
      caltropShell: (barrel.splitDelay || 1.8) + 0.08,
      ricochetShell: (barrel.splitDelay || 2.0) + 0.08,
      tripwireShell: (barrel.splitDelay || 1.5) + 0.08,
      mineShell: 12.0,
      decoyMine: 14.0,
      vortexOrb: tank.isBoss ? 2.15 : 3.8,
      missile: 2.75 * (1 + spRocket * 0.10),
      skimmerShell: 3.15 * (1 + spRocket * 0.10),
      gliderShell: 3.10 * (1 + spRocket * 0.10),
      sidewinderShell: 3.25 * (1 + spRocket * 0.10),
      autoShell: 3.35,
      trapShell: 3.10,
      swarmPod: 3.15,
      trap: 10.5 * (1 + spTrap * 0.22),
      swarm: 3.4,
      drone: 999,
      necroDrone: 999,
      minion: 999,
      scaleBullet: barrel.scaleMode === 'grow' ? 2.65 : barrel.scaleMode === 'shrink' ? 2.35 : 2.55,
      stallBullet: barrel.stallMode === 'hold' ? (6.2 + spStall * 0.4) : barrel.stallMode === 'blink' ? 2.45 : 2.85,
      amalgamBullet: barrel.amalgamMode === 'bola' ? 2.95 : 2.75,
      helixBullet: barrel.helixMode === 'halo' ? 12.0 : barrel.helixMode === 'spiro' ? 2.95 : 2.65,
      sawBullet: 2.85,
      phaseBullet: 2.35,
      pinballBullet: 2.65,
      moonBullet: 2.90,
      zoneBullet: 1.45,
      echoBullet: 2.25,
    };

    const baseRange = def.baseChainRange || 110;
    let projLife = lifeMap[barrel.proj] || 2.3;
    if (!isDroneType && projLife < 500) {
      if (spRing > 0) projLife *= 1 + spRing * 0.14;
      if (spBVel > 0) projLife *= 1 + spBVel * 0.10;
    }
    const actualKind = barrel.proj === 'mineShell' ? 'springMine' : barrel.proj;

    // Balanced per-pellet scaling for multi-pellet Bloated cluster spurts (punchy burst while pressurized, slow trickle when empty — not 8x OP!)
    const bloatPelletDmgScale = spurtCount > 1 ? Math.max(0.38, Math.pow(0.76, spurtCount - 1)) : 1.0;
    const bloatChargePower = bCfg
      ? (bCfg.chargeScaleSize ? (0.84 + bCharge * 0.26) : (0.84 + bCharge * 0.18))
      : 1.0;

    for (let k = 0; k < spurtCount; k++) {
      let shotAngle = angle;
      let shotSpd = bSpd;
      let shotSize = bSize;
      let sx = mx;
      let sy = my;

      if (bCfg) {
        // Organic Gaussian-like cluster spread + staggered speeds & droplet sizes so spurts burst out like pressurized liquid globs!
        const spreadBoost = 1 + bCharge * ((bCfg.spreadBoost || 1.5) - 1);
        const gauss = spurtCount > 1 ? (Math.random() + Math.random() - 1) : (Math.random() - 0.5);
        shotAngle = baseAimAngle + gauss * effSpread * spreadBoost;

        const surgeSpd = 0.90 + bCharge * 0.20;
        const spdJitter = spurtCount > 1
          ? (1 + (Math.random() - 0.5) * 2 * (bCfg.speedVar || 0.22) * (0.45 + 0.55 * bCharge))
          : 1.0;
        shotSpd = bSpd * surgeSpd * spdJitter;

        const chargeSizeMult = bCfg.chargeScaleSize ? (0.82 + bCharge * 0.54) : (0.92 + bCharge * 0.14);
        const sizeJitter = spurtCount > 1
          ? (1 + (Math.random() - 0.5) * 2 * (bCfg.sizeVar || 0.18) * (0.40 + 0.60 * bCharge))
          : 1.0;
        shotSize = Math.max(4.5, bSize * chargeSizeMult * sizeJitter);

        if (spurtCount > 1) {
          // Stagger pellets slightly along & across the muzzle throat so each cluster burst is immediately readable!
          const staggerBack = (k / spurtCount) * tank.radius * 0.34 + Math.random() * tank.radius * 0.10;
          const lat = (Math.random() - 0.5) * tank.radius * Math.min(0.48, (barrel.width || 0.84) * 0.34);
          sx = mx - cosA * staggerBack + perpX * lat;
          sy = my - sinA * staggerBack + perpY * lat;
        }
      }

      const waveSign = actualKind === 'sidewinderShell' ? (tank._waveFlip = -(tank._waveFlip || 1)) : 1;
      const initScaleR = actualKind === 'scaleBullet'
        ? (barrel.scaleMode === 'grow'
            ? Math.max(4.2, shotSize * (barrel.scaleMin ?? 0.44))
            : barrel.scaleMode === 'shrink'
            ? shotSize * (barrel.scaleMax ?? 2.15) * (1 + spMorph * 0.14)
            : shotSize)
        : shotSize;
      const effHoldCap = (barrel.holdCap || 0) + spStall * 4;
      const effHaloCap = (barrel.haloCap || 0) + spHelix * 5;
      const proj = {
        id: NEXT_ID++,
        kind: actualKind,
        ownerId: tank.id,
        ownerName: tank.name,
        ownerClass: tank.classId,
        team: tank.team,
        color: barrel.proj === 'necroDrone' ? COLORS.necroSquare : tank.color,
        accent: barrel.accent || null,
        x: sx,
        y: sy,
        vx: Math.cos(shotAngle) * shotSpd,
        vy: Math.sin(shotAngle) * shotSpd,
        angle: shotAngle,
        baseAngle: shotAngle,
        spinAngle: shotAngle,
        turretAngle: shotAngle,
        waveSign,
        cruiseSpd: shotSpd,
        subBarrels: barrel.subBarrels || 2,
        radius: initScaleR,
        baseRadius: shotSize,
        hp: penHp * bloatPelletDmgScale * bloatChargePower,
        maxHp: penHp * bloatPelletDmgScale * bloatChargePower,
        baseHp: penHp * bloatPelletDmgScale * bloatChargePower,
        dmg: dmg * bloatPelletDmgScale * bloatChargePower,
        baseDmg: dmg * bloatPelletDmgScale * bloatChargePower,
        baseSpd: shotSpd,
        kbPower: kbPower * (spurtCount > 1 ? 0.72 : 1.0),
        life: projLife,
        maxLife: projLife,
        alpha: actualKind === 'phaseBullet' ? 0.36 : 1,
        clusterCount: (barrel.clusterCount || 6) + spCluster,
        clusterBonus: 1 + spCluster * 0.09,
        splitDelay: barrel.splitDelay || 2.0,
        splitCount: (barrel.splitBase || 2) + spSplit,
        bouncesLeft: barrel.proj === 'ricochetShell' ? 3 : barrel.proj === 'pinballBullet' ? Math.max(2, barrel.pinballBounces || 2) : 0,
        dropCaltropOnBounce: barrel.proj === 'ricochetShell' && (tank.classId === 'prism_maze' || tank.classId === 'labyrinthine'),
        isStasis: barrel.proj === 'stasisGateShell',
        decoyShape: barrel.proj === 'decoyMine' ? (Math.random() < 0.45 ? 'pentagon' : 'square') : null,
        mineArmed: false,
        chainCount: (barrel.chainCount || 2) + Math.floor((spElectric + 1) / 2),
        chainRange: baseRange + spElectric * 48,
        vortexPull: (barrel.vortexPull || 1.0) * (1 + spVortex * 0.26),
        vortexRadiusMult: 1 + spVortex * 0.15,
        bladeBonus: spBlade,
        railBonus: spRail,
        rocketBonus: spRocket,
        morphBonus: spMorph,
        stallBonus: spStall,
        amalgamBonus: spAmalgam,
        helixBonus: spHelix,
        subFireTimer: actualKind === 'trapShell' ? 0.20 : 0.14,
        hitCooldowns: (barrel.proj === 'railSlug' || barrel.proj === 'boomerang' || barrel.proj === 'vortexOrb' || barrel.proj === 'sawBullet' || barrel.proj === 'pinballBullet') ? new Map() : null,
        returnPhase: false,
        // Trickster bullet properties
        scaleMode: barrel.scaleMode || null,
        scaleMin: barrel.scaleMin ?? null,
        scaleMax: barrel.scaleMax ?? null,
        stallMode: barrel.stallMode || null,
        stallPhase: actualKind === 'stallBullet' ? (barrel.stallMode === 'blink' ? 'blink' : 'launch') : null,
        stallTimer: actualKind === 'stallBullet' ? (barrel.stallMode === 'hold' ? (0.18 + Math.random() * 0.14) : 0.18) : 0,
        blinkTimer: actualKind === 'stallBullet' && barrel.stallMode === 'blink' ? 0.24 : 0,
        amalgamMode: barrel.amalgamMode || null,
        maxMerges: (barrel.maxMerges || 5) + spAmalgam,
        mergeCount: 0,
        gluttonStacks: 0,
        bolaSpan: barrel.bolaSpan || 88,
        helixMode: barrel.helixMode || null,
        helixAmp: (barrel.helixAmp || 235) * (1 + spHelix * 0.12),
        helixFreq: (barrel.helixFreq || 7.6) * (1 + spHelix * 0.06),
        helixPhase: barrel.helixPhase != null ? barrel.helixPhase : ((tank._helixFlip = !(tank._helixFlip)) ? 0 : Math.PI),
        haloRadius: barrel.haloRadius || 2.35,
        haloOrbitAngle: shotAngle,
        haloReleased: false,
        spiroTurn: (barrel.spiroTurn ?? 1.45) * (1 + spHelix * 0.08),
        // v48 Diep bullet properties (Sawblade, Phase, Pinball, Satellite, Splash Zone, Echo)
        sawSpin: 0,
        sawGrind: 0,
        phaseCharges: actualKind === 'phaseBullet' ? Math.max(1, barrel.phaseCharges || 1) : 0,
        phaseCd: 0,
        pinballBounces: actualKind === 'pinballBullet' ? Math.max(2, barrel.pinballBounces || 2) : 0,
        moonCount: actualKind === 'moonBullet' ? Math.max(2, barrel.moonCount || 2) : 0,
        moonOrbitR: actualKind === 'moonBullet' ? (barrel.moonOrbitR || 28) * clamp(shotSize / 12, 0.85, 1.9) : 0,
        moonAngle: actualKind === 'moonBullet' ? Math.random() * Math.PI * 2 : 0,
        moonHitCd: actualKind === 'moonBullet' ? new Map() : null,
        zoneRadius: actualKind === 'zoneBullet' ? (barrel.zoneRadius || 58) * (1 + spTrap * 0.08) : 0,
        zoneDuration: actualKind === 'zoneBullet' ? (barrel.zoneDuration || 3.2) * (1 + spTrap * 0.16) : 0,
        zoneSpin: 0,
        echoIndex: 0,
        age: 0,
      };

      // Afterimage Echo Bullet: queue delayed translucent Diep ghost clones replaying the exact same trajectory!
      if (actualKind === 'echoBullet' && this.pendingEchoes.length < 220) {
        const eCount = Math.max(1, Math.min(4, barrel.echoCount || 2));
        const eDelay = Math.max(0.06, barrel.echoDelay || 0.13);
        const echoMults = [1, 0.62, 0.48, 0.38, 0.32];
        for (let ei = 1; ei <= eCount; ei++) {
          const em = echoMults[ei] || 0.32;
          this.pendingEchoes.push({
            timer: eDelay * ei,
            ownerId: tank.id,
            ownerName: tank.name,
            ownerClass: tank.classId,
            team: tank.team,
            color: tank.color,
            x: mx,
            y: my,
            vx: proj.vx,
            vy: proj.vy,
            angle: shotAngle,
            cruiseSpd: shotSpd,
            radius: Math.max(4.5, proj.radius * (1 - ei * 0.05)),
            hp: Math.max(2, proj.hp * em),
            maxHp: Math.max(2, proj.maxHp * em),
            dmg: Math.max(1.5, proj.dmg * em),
            kbPower: proj.kbPower * 0.65,
            life: projLife,
            maxLife: projLife,
            echoIndex: ei,
          });
        }
      }

      // Volley Hold cap: if holding >= effHoldCap suspended bullets, snap-release the oldest held shot cleanly!
      if (actualKind === 'stallBullet' && barrel.stallMode === 'hold' && effHoldCap > 0) {
        let heldCount = 0;
        let oldest = null;
        for (let hi = 0; hi < this.projectiles.length; hi++) {
          const hp = this.projectiles[hi];
          if (hp.ownerId === tank.id && hp.kind === 'stallBullet' && hp.stallMode === 'hold' && hp.stallPhase !== 'snapped' && hp.hp > 0 && hp.life > 0) {
            heldCount++;
            if (!oldest || hp.age > oldest.age) oldest = hp;
          }
        }
        if (heldCount >= effHoldCap && oldest) {
          const aimX = tank.input?.aimX ?? (oldest.x + Math.cos(tank.angle) * 300);
          const aimY = tank.input?.aimY ?? (oldest.y + Math.sin(tank.angle) * 300);
          const ang = Math.atan2(aimY - oldest.y, aimX - oldest.x);
          const snapSpd = (oldest.cruiseSpd || 460) * 2.85 * (1 + (oldest.stallBonus || 0) * 0.14);
          oldest.stallPhase = 'snapped';
          oldest.angle = ang;
          oldest.vx = Math.cos(ang) * snapSpd;
          oldest.vy = Math.sin(ang) * snapSpd;
          oldest.life = Math.min(oldest.life, 1.65);
        }
      }

      // Halo Ring cap: if orbiting >= effHaloCap bullets, slingshot the oldest orbiting bullet outward cleanly!
      if (actualKind === 'helixBullet' && barrel.helixMode === 'halo' && effHaloCap > 0) {
        let orbitCount = 0;
        let oldest = null;
        for (let hi = 0; hi < this.projectiles.length; hi++) {
          const hp = this.projectiles[hi];
          if (hp.ownerId === tank.id && hp.kind === 'helixBullet' && hp.helixMode === 'halo' && !hp.haloReleased && hp.hp > 0 && hp.life > 0) {
            orbitCount++;
            if (!oldest || hp.age > oldest.age) oldest = hp;
          }
        }
        if (orbitCount >= effHaloCap && oldest) {
          const aimX = tank.input?.aimX ?? (oldest.x + Math.cos(tank.angle) * 300);
          const aimY = tank.input?.aimY ?? (oldest.y + Math.sin(tank.angle) * 300);
          const ang = Math.atan2(aimY - oldest.y, aimX - oldest.x);
          const flingSpd = (oldest.cruiseSpd || 480) * 2.45 * (1 + (oldest.helixBonus || 0) * 0.10);
          oldest.haloReleased = true;
          oldest.angle = ang;
          oldest.vx = Math.cos(ang) * flingSpd;
          oldest.vy = Math.sin(ang) * flingSpd;
          oldest.life = 2.0;
          oldest.maxLife = 2.0;
        }
      }

      if (subDt > 0 && !isDroneType) {
        proj.x += proj.vx * subDt;
        proj.y += proj.vy * subDt;
      }

      // Bola Twin Pair: spawn a linked partner ball offset laterally & spinning around their shared center!
      if (actualKind === 'amalgamBullet' && barrel.amalgamMode === 'bola') {
        const span = barrel.bolaSpan || 88;
        const spinDir = (tank._bolaSpinFlip = -(tank._bolaSpinFlip || 1));
        const px = -Math.sin(shotAngle);
        const py = Math.cos(shotAngle);
        const halfOff = Math.min(span * 0.42, tank.radius * 0.85 + 14);
        const spinKick = 210 * spinDir;
        proj.x = sx - px * halfOff;
        proj.y = sy - py * halfOff;
        proj.vx = Math.cos(shotAngle) * shotSpd - Math.cos(shotAngle) * spinKick * 0.5;
        proj.vy = Math.sin(shotAngle) * shotSpd - Math.sin(shotAngle) * spinKick * 0.5;
        proj.bolaSpinDir = spinDir;

        const projB = {
          ...proj,
          id: NEXT_ID++,
          x: sx + px * halfOff,
          y: sy + py * halfOff,
          vx: Math.cos(shotAngle) * shotSpd + Math.cos(shotAngle) * spinKick * 0.5,
          vy: Math.sin(shotAngle) * shotSpd + Math.sin(shotAngle) * spinKick * 0.5,
          partnerId: proj.id,
          _partner: proj,
        };
        proj.partnerId = projB.id;
        proj._partner = projB;
        this.projectiles.push(proj);
        this.projectiles.push(projB);
      } else {
        this.projectiles.push(proj);
      }
    }
  }

  fireShotgunBlast(tank, def, rawCharge = 1.0) {
    const cfg = def?.shotgun;
    if (!cfg || !tank || !tank.alive) return;
    const isMe = tank === this.player;
    const charge = clamp(rawCharge, 0, 1);
    const spChoke = this.getSpecialLevel(tank, 'shotgunChoke');

    // Pick primary shotgun muzzle (or center-aligned firing barrel) & animate recoil on all companion shotgun muzzles
    let primaryIdx = def.barrels.findIndex((br) => !br.decorative && br.shape === 'shotgun');
    if (primaryIdx < 0) primaryIdx = def.barrels.findIndex((br) => !br.decorative && Math.abs(br.angle || 0) < 0.01);
    if (primaryIdx < 0) primaryIdx = def.barrels.findIndex((br) => !br.decorative);
    if (primaryIdx < 0) primaryIdx = 0;
    const br = def.barrels[primaryIdx] || { length: 1.92, width: 1.38, dmg: 0.90, pen: 0.92, spd: 1.12, size: 0.78, recoil: 2.3 };

    const recoilKick = 0.65 + charge * 0.85;
    for (let i = 0; i < def.barrels.length; i++) {
      if (i === primaryIdx || def.barrels[i].shape === 'shotgun' || def.barrels[i].shape === 'trapper') {
        tank.barrelRecoil[i] = Math.max(tank.barrelRecoil[i] || 0, recoilKick);
      }
    }

    // Firing breaks stealth!
    if (def.stealth && !(isMe && this.admin.invisible)) {
      tank.stealthAlpha = 1;
    }

    const baseAngle = tank.angle + (br.angle || 0);
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);
    const perpX = -sinA;
    const perpY = cosA;
    const muzzleDist = tank.radius * Math.max(1.25, br.length || 1.92);
    const mx = tank.x + cosA * muzzleDist;
    const my = tank.y + sinA * muzzleDist;

    // Single punchy shotgun recoil kick (+6% kick per Quick Charge pip!)
    const recoilScale = isMe ? (this.admin.noRecoil ? 0 : this.admin.recoilMult) : 1.0;
    const kickForce = (br.recoil || 2.3) * (0.35 + 0.95 * charge) * (1 + spChoke * 0.06) * 58 * recoilScale;
    tank.vx -= cosA * kickForce;
    tank.vy -= sinA * kickForce;

    // Pellet count scales smoothly from 1 bullet (quick tap) up to 20+ pellets at full charge (+2 max per Quick Charge pip)
    const minP = cfg.minPellets ?? 1;
    const maxP = (cfg.maxPellets ?? 20) + spChoke * 2;
    let count = Math.max(minP, Math.min(maxP, minP + Math.floor((maxP - minP) * charge + 0.0001)));
    if (count > 24 && this.projectiles.length + count > 1350) {
      count = Math.max(24, Math.min(count, 1350 - this.projectiles.length));
    }

    const dmgScale = isMe ? this.getPlayerDmgMult() : 1;
    const powerScale = 0.96 + 0.16 * charge;
    const baseDmg = (8 + tank.stats.bulletDmg * 4.2) * (br.dmg ?? 1.24) * powerScale * dmgScale;
    const basePen = (10 + tank.stats.bulletPen * 7.5) * (br.pen ?? 1.28) * powerScale * (dmgScale > 1 ? Math.sqrt(dmgScale) : 1);
    const baseSpd = (440 + tank.stats.bulletSpd * 52) * (br.spd ?? 1.12) * (isMe ? this.admin.bulletSpdMult : 1);
    const pelletSizeScale = cfg.pelletSizeMult != null ? cfg.pelletSizeMult : (br.size ?? 0.78);
    const baseSize = Math.max(5.5, tank.radius * 0.41 * pelletSizeScale * (isMe ? this.admin.bulletSizeMult : 1));
    const baseKb = clamp(pelletSizeScale, 0.55, 2.0) * (0.42 + (tank.stats.knockback || 0) * 0.42);

    const pelletKind = cfg.pelletKind || 'bullet';
    const halfCone = ((cfg.coneDeg || 22) * Math.PI) / 180;
    const lifeByKind = {
      bouncePellet: 2.75,
      shrapnelPellet: 3.15,
      curvePellet: cfg.shrapnelStop ? 3.20 : 2.55,
      bullet: 1.95,
    };
    const baseLife = lifeByKind[pelletKind] || 2.0;
    const accent = cfg.ringColor || br.accent || '#fbbf24';

    const aimDx = (tank.input?.aimX ?? (tank.x + cosA * 380)) - tank.x;
    const aimDy = (tank.input?.aimY ?? (tank.y + sinA * 380)) - tank.y;
    const aimDist = clamp(Math.hypot(aimDx, aimDy), 160, 620);
    const curveTargetX = tank.x + cosA * aimDist;
    const curveTargetY = tank.y + sinA * aimDist;

    if (isMe) {
      sfx.playShot(charge >= 0.55 ? 'heavy' : 'bullet', 0.08 + charge * 0.06);
    }
    this.spawnRingFx(mx, my, tank.radius * 0.25, tank.radius * (0.85 + charge * 0.75), accent);

    for (let k = 0; k < count; k++) {
      // Exact ±25% randomized pellet size & ±10% independently randomized stats!
      const sizeRand = 0.75 + Math.random() * 0.50;
      const dmgRand = 0.90 + Math.random() * 0.20;
      const penRand = 0.90 + Math.random() * 0.20;
      const spdRand = 0.90 + Math.random() * 0.20;
      const kbRand = 0.90 + Math.random() * 0.20;

      let shotAngle;
      let curveSide = 0;
      if (pelletKind === 'curvePellet') {
        curveSide = k % 2 === 0 ? 1 : -1;
        const frac = 0.24 + (count > 1 ? ((k >> 1) / Math.max(1, Math.ceil(count / 2) - 1)) * 0.62 : 0.45) + (Math.random() - 0.5) * 0.20;
        shotAngle = baseAngle + curveSide * clamp(frac, 0.14, 1.05) * halfCone;
      } else {
        // Stratified random spread across cone so full 20-pellet clouds feel rich & organic (single quick-tap stays accurate!)
        const slot = count > 1 ? ((k + 0.5) / count) * 2 - 1 : 0;
        const jitter = (Math.random() - 0.5) * (count === 1 ? 0.14 : count > 4 ? 0.52 : 0.95);
        shotAngle = baseAngle + clamp(slot * 0.78 + jitter, -1.08, 1.08) * halfCone;
      }

      const shotSpd = baseSpd * spdRand;
      const shotSize = Math.max(4.5, baseSize * sizeRand);
      const staggerBack = Math.random() * tank.radius * 0.34;
      const lat = (Math.random() - 0.5) * tank.radius * Math.min(0.62, (br.width || 1.38) * 0.36);
      const sx = mx - cosA * staggerBack + perpX * lat;
      const sy = my - sinA * staggerBack + perpY * lat;
      const projLife = baseLife * (0.90 + Math.random() * 0.20);

      this.projectiles.push({
        id: NEXT_ID++,
        kind: pelletKind,
        ownerId: tank.id,
        ownerName: tank.name,
        ownerClass: tank.classId,
        team: tank.team,
        color: tank.color,
        accent,
        x: sx,
        y: sy,
        vx: Math.cos(shotAngle) * shotSpd,
        vy: Math.sin(shotAngle) * shotSpd,
        angle: shotAngle,
        radius: shotSize,
        hp: basePen * penRand,
        maxHp: basePen * penRand,
        dmg: baseDmg * dmgRand,
        kbPower: baseKb * kbRand * 0.68,
        life: projLife,
        maxLife: projLife,
        alpha: 1,
        bouncesLeft: pelletKind === 'bouncePellet' ? (cfg.bounces || 2) : 0,
        splitOnBounce: !!cfg.splitOnBounce,
        hasSplitOnBounce: false,
        shrapnelStop: pelletKind === 'shrapnelPellet' || !!cfg.shrapnelStop,
        shrapnelArmed: false,
        snareSlow: !!cfg.snareSlow,
        curveTargetX,
        curveTargetY,
        curveSide,
        curvePullTarget: !!cfg.pullTarget,
        cruiseSpd: shotSpd,
        hitCooldowns: pelletKind === 'bouncePellet' ? new Map() : null,
        age: 0,
      });
    }

    // Bonus Gimmick: Breacher / Rail-Slug / Airburst Core past 58% charge!
    if (cfg.slugCore && charge >= 0.58) {
      const isRail = !!cfg.railSlugCore;
      const slugSpd = baseSpd * (isRail ? 2.05 : 1.38);
      const slugSize = Math.max(11, baseSize * (1.72 + charge * 0.42));
      const slugDmg = baseDmg * (2.5 + charge * 1.4);
      const slugPen = basePen * (3.5 + charge * 1.9);
      this.projectiles.push({
        id: NEXT_ID++,
        kind: isRail ? 'railSlug' : 'bullet',
        ownerId: tank.id,
        ownerName: tank.name,
        ownerClass: tank.classId,
        team: tank.team,
        color: tank.color,
        accent: isRail ? '#38bdf8' : accent,
        x: mx,
        y: my,
        vx: cosA * slugSpd,
        vy: sinA * slugSpd,
        angle: baseAngle,
        radius: slugSize,
        hp: slugPen,
        maxHp: slugPen,
        dmg: slugDmg,
        kbPower: baseKb * 1.75,
        life: isRail ? 1.55 : 2.15,
        maxLife: isRail ? 1.55 : 2.15,
        alpha: 1,
        airburstSlug: !!cfg.airburstSlug,
        airburstAt: 0.62,
        airburstKind: cfg.pelletKind === 'shrapnelPellet' ? 'shrapnelPellet' : (cfg.pelletKind === 'bouncePellet' ? 'bouncePellet' : 'bullet'),
        airburstSnare: !!cfg.snareSlow,
        airburstAccent: accent,
        hitCooldowns: isRail ? new Map() : null,
        age: 0,
      });
    }

    // Bonus Gimmick: 360° Full-Charge Kinetic Blast Shockwave (clears nearby enemy bullets & knocks back rivals!)
    if (cfg.blastShockwave && charge >= 0.72) {
      const waveR = tank.radius * (3.6 + charge * 1.6);
      this.spawnRingFx(tank.x, tank.y, tank.radius * 0.9, waveR, accent);
      this.forEachNear('tanks', tank.x, tank.y, waveR + 80, (t) => {
        if (!t.alive || t.id === tank.id) return;
        if (tank.team && t.team && tank.team === t.team) return;
        const dx = t.x - tank.x;
        const dy = t.y - tank.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.1 && d <= waveR + t.radius) {
          const push = (1 - d / (waveR + t.radius)) * 420;
          t.vx += (dx / d) * push;
          t.vy += (dy / d) * push;
          this.damageTank(t, baseDmg * 1.15, tank, tank.name);
        }
      });
      this.forEachNear('projs', tank.x, tank.y, waveR + 36, (ep) => {
        if (ep.hp <= 0 || ep.life <= 0 || ep.ownerId === tank.id) return;
        if (tank.team && ep.team && tank.team === ep.team) return;
        if (ALL_DRONE_KINDS.has(ep.kind) || ep.kind === 'vortexOrb') return;
        const dx = ep.x - tank.x;
        const dy = ep.y - tank.y;
        const d = Math.hypot(dx, dy);
        if (d <= waveR + ep.radius) {
          ep.hp -= baseDmg * 1.85;
          if (ep.hp > 0 && d > 0.1) {
            const spd = Math.max(260, Math.hypot(ep.vx, ep.vy));
            ep.vx = (dx / d) * spd;
            ep.vy = (dy / d) * spd;
          }
        }
      });
    }
  }

  bounceShotgunPellet(p, nx, ny) {
    const dot = p.vx * nx + p.vy * ny;
    if (dot < 0) {
      p.vx -= 2 * dot * nx;
      p.vy -= 2 * dot * ny;
    } else {
      const spd = Math.max(240, Math.hypot(p.vx, p.vy));
      p.vx = nx * spd;
      p.vy = ny * spd;
    }
    p.bouncesLeft = Math.max(0, (p.bouncesLeft || 0) - 1);
    p.dmg *= 1.15;
    p.angle = Math.atan2(p.vy, p.vx);
    this.spawnRingFx(p.x, p.y, p.radius * 0.4, p.radius * 1.9, p.accent || '#38f2c2');

    // Pinball / Kaleidoscope / Ricochet Prime: split into 2 crisp diagonal bank-shot mini-pellets on first bounce!
    if (p.splitOnBounce && !p.hasSplitOnBounce) {
      p.hasSplitOnBounce = true;
      const spd = Math.max(280, Math.hypot(p.vx, p.vy));
      const baseA = p.angle;
      for (const sgn of [-1, 1]) {
        const a = baseA + sgn * 0.42;
        this.projectiles.push({
          id: NEXT_ID++,
          kind: 'bouncePellet',
          ownerId: p.ownerId,
          ownerName: p.ownerName,
          ownerClass: p.ownerClass,
          team: p.team,
          color: p.color,
          accent: p.accent || '#38f2c2',
          x: p.x + Math.cos(a) * (p.radius * 0.8),
          y: p.y + Math.sin(a) * (p.radius * 0.8),
          vx: Math.cos(a) * spd * 1.04,
          vy: Math.sin(a) * spd * 1.04,
          angle: a,
          radius: Math.max(4.5, p.radius * 0.74),
          hp: p.maxHp * 0.62,
          maxHp: p.maxHp * 0.62,
          dmg: p.dmg * 0.62,
          kbPower: (p.kbPower || 0.7) * 0.72,
          life: Math.max(0.85, p.life * 0.8),
          maxLife: Math.max(0.85, p.life * 0.8),
          alpha: 1,
          bouncesLeft: Math.max(0, p.bouncesLeft),
          splitOnBounce: false,
          hasSplitOnBounce: true,
          hitCooldowns: new Map(),
          age: 0,
        });
      }
    }
  }

  detonateAirburstSlug(p) {
    if (!p || p._airburstDone) return;
    p._airburstDone = true;
    const accent = p.airburstAccent || p.accent || '#f97316';
    this.spawnRingFx(p.x, p.y, p.radius * 0.6, p.radius * 3.4, accent);
    const baseA = Math.hypot(p.vx, p.vy) > 20 ? Math.atan2(p.vy, p.vx) : p.angle;
    const baseSpd = clamp(Math.hypot(p.vx, p.vy) * 0.92, 340, 760);
    const baseR = Math.max(5.5, p.radius * 0.46);
    const subKind = p.airburstKind || 'bullet';
    for (let i = 0; i < 8; i++) {
      const slot = ((i + 0.5) / 8) * 2 - 1;
      const a = baseA + (slot * 0.46 + (Math.random() - 0.5) * 0.14);
      const sizeRand = 0.75 + Math.random() * 0.50;
      const dmgRand = 0.90 + Math.random() * 0.20;
      const penRand = 0.90 + Math.random() * 0.20;
      const spdRand = 0.90 + Math.random() * 0.20;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: subKind,
        ownerId: p.ownerId,
        ownerName: p.ownerName,
        ownerClass: p.ownerClass,
        team: p.team,
        color: p.color,
        accent,
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * baseSpd * spdRand,
        vy: Math.sin(a) * baseSpd * spdRand,
        angle: a,
        radius: Math.max(4.5, baseR * sizeRand),
        hp: p.maxHp * 0.34 * penRand,
        maxHp: p.maxHp * 0.34 * penRand,
        dmg: p.dmg * 0.34 * dmgRand,
        kbPower: (p.kbPower || 1) * 0.55,
        life: subKind === 'shrapnelPellet' ? 2.5 : 1.75,
        maxLife: subKind === 'shrapnelPellet' ? 2.5 : 1.75,
        alpha: 1,
        bouncesLeft: subKind === 'bouncePellet' ? 2 : 0,
        shrapnelStop: subKind === 'shrapnelPellet',
        shrapnelArmed: false,
        snareSlow: !!p.airburstSnare,
        hitCooldowns: subKind === 'bouncePellet' ? new Map() : null,
        age: 0,
      });
    }
  }

  // ==================== SECRET ADMIN GOJO PATH (JJK: LIMITLESS, BLUE, RED, HOLLOW PURPLE & UNLIMITED VOID) ====================
  fireGojoBlue(tank, mx, my, angle, dmg, penHp, bSpd) {
    if (!tank || !tank.alive) return;
    const speed = Math.max(540, bSpd * 0.96);
    const orbR = Math.max(22, tank.radius * 0.94);
    this.projectiles.push({
      id: NEXT_ID++,
      kind: 'gojoBlue',
      ownerId: tank.id,
      ownerName: tank.name,
      team: tank.team,
      color: '#0ea5e9',
      accent: '#bae6fd',
      x: mx,
      y: my,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      radius: orbR,
      hp: 999999,
      maxHp: 999999,
      dmg: dmg * 1.9,
      kbPower: 0.2,
      life: 3.6,
      maxLife: 3.6,
      alpha: 1,
      vortexPull: 4.8,
      hitCooldowns: new Map(),
      tankHitCooldowns: new Map(),
      age: 0,
    });
    this.spawnRingFx(mx, my, orbR * 0.6, orbR * 2.2, '#38bdf8');
  }

  fireGojoRed(tank) {
    if (!tank || !tank.alive) return false;
    const def = TANKS[tank.classId];
    if (!def?.gojo) return false;
    if ((tank.gojoRedCd || 0) > 0) return false;

    const isMe = tank === this.player;
    const reloadScale = isMe ? ((this.admin.infReload ? 3.5 : 1) * (this.admin.reloadMult || 1)) : 1;
    tank.gojoRedCd = Math.max(0.16, 0.56 / reloadScale);
    if (tank.barrelRecoil && tank.barrelRecoil.length) tank.barrelRecoil[0] = 1.0;

    const angle = tank.angle;
    const dist = tank.radius * 1.95;
    const mx = tank.x + Math.cos(angle) * dist;
    const my = tank.y + Math.sin(angle) * dist;
    const dmgScale = isMe ? this.getPlayerDmgMult() : 1;
    const redDmg = (8 + (tank.stats?.bulletDmg || 0) * 4.2) * 16.0 * dmgScale;
    const spd = (1080 + (tank.stats?.bulletSpd || 0) * 65) * (isMe ? (this.admin.bulletSpdMult || 1) : 1);
    const orbR = Math.max(16, tank.radius * 0.66);

    this.projectiles.push({
      id: NEXT_ID++,
      kind: 'gojoRed',
      ownerId: tank.id,
      ownerName: tank.name,
      team: tank.team,
      color: '#ef4444',
      accent: '#fecaca',
      x: mx,
      y: my,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      angle,
      radius: orbR,
      hp: 999999,
      maxHp: 999999,
      dmg: redDmg,
      kbPower: 7.5,
      life: 1.55,
      maxLife: 1.55,
      alpha: 1,
      age: 0,
    });
    this.spawnRingFx(mx, my, orbR * 0.5, orbR * 2.8, '#f87171');
    if (isMe) sfx.playShot('gojoRed', 0.09);
    return true;
  }

  detonateGojoRed(p, owner) {
    if (!p || p._redDetonated) return;
    p._redDetonated = true;
    p.life = 0;
    p.hp = 0;

    const blastR = 370;
    this.spawnRingFx(p.x, p.y, p.radius, blastR, '#ef4444');
    this.spawnRingFx(p.x, p.y, p.radius * 0.5, blastR * 0.65, '#fecaca');
    if (owner === this.player) sfx.playPop(true);

    // Massive repulsive crimson shockwave blasting tanks, bosses, polygons & enemy bullets flying outward!
    this.forEachNear('tanks', p.x, p.y, blastR + 90, (other) => {
      if (!other.alive || other.id === p.ownerId) return;
      if (p.team && other.team && p.team === other.team) return;
      const dx = other.x - p.x;
      const dy = other.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d <= blastR + other.radius) {
        const falloff = clamp(1 - d / (blastR + other.radius + 40), 0.35, 1);
        this.damageTank(other, p.dmg * falloff, owner, p.ownerName);
        if (!other.domainStunned) {
          const push = 1950 * falloff;
          other.vx += (dx / d) * push;
          other.vy += (dy / d) * push;
        }
      }
    });

    this.forEachNear('polys', p.x, p.y, blastR + 90, (poly) => {
      if (poly.hp <= 0) return;
      const dx = poly.x - p.x;
      const dy = poly.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d <= blastR + poly.radius) {
        this.damagePolygon(poly, p.dmg * 1.4, owner);
        poly.vx += (dx / d) * 1450;
        poly.vy += (dy / d) * 1450;
      }
    });

    this.forEachNear('projs', p.x, p.y, blastR + 60, (ep) => {
      if (ep === p || ep.hp <= 0 || ep.life <= 0 || ep.ownerId === p.ownerId) return;
      if (p.team && ep.team && p.team === ep.team) return;
      const dx = ep.x - p.x;
      const dy = ep.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d <= blastR + (ep.radius || 10)) {
        ep.vx += (dx / d) * 1650;
        ep.vy += (dy / d) * 1650;
        ep.hp -= p.dmg * 0.5;
      }
    });
  }

  triggerGojoPurple(tank) {
    if (!tank || !tank.alive) return false;
    const def = TANKS[tank.classId];
    if (!def?.gojo) return false;
    if ((tank.gojoPurpleCd || 0) > 0 || (tank.gojoPurpleCharge || 0) > 0) return false;

    const isMe = tank === this.player;
    const reloadScale = isMe ? ((this.admin.infReload ? 3.5 : 1) * (this.admin.reloadMult || 1)) : 1;
    tank.gojoPurpleCharge = 0.30;
    tank.gojoPurpleCd = Math.max(0.65, 2.4 / reloadScale);
    if (isMe) {
      sfx.playGojoPurple();
      this.pushToast('Imaginary Technique: HOLLOW PURPLE!', 'is-apex');
    }
    if (this.onHudDirty) this.onHudDirty();
    return true;
  }

  launchGojoPurple(tank, originX = null, originY = null, angleOverride = null) {
    if (!tank || !tank.alive) return;
    const isMe = tank === this.player;
    const angle = angleOverride !== null ? angleOverride : tank.angle;
    const r = Math.max(88, tank.radius * 3.15);
    const sx = originX !== null ? originX : (tank.x + Math.cos(angle) * (tank.radius + r * 0.85));
    const sy = originY !== null ? originY : (tank.y + Math.sin(angle) * (tank.radius + r * 0.85));
    const dmgScale = isMe ? this.getPlayerDmgMult() : 1;
    const purpleDmg = (8 + (tank.stats?.bulletDmg || 0) * 4.2) * 48.0 * dmgScale;
    const spd = 720 * (isMe ? (this.admin.bulletSpdMult || 1) : 1);

    if (tank.barrelRecoil && tank.barrelRecoil.length) tank.barrelRecoil[0] = 1.0;

    this.projectiles.push({
      id: NEXT_ID++,
      kind: 'gojoPurple',
      ownerId: tank.id,
      ownerName: tank.name,
      team: tank.team,
      color: '#a855f7',
      accent: '#f5d0fe',
      x: sx,
      y: sy,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      angle,
      radius: r,
      hp: 9999999,
      maxHp: 9999999,
      dmg: purpleDmg,
      kbPower: 9.0,
      life: 3.6,
      maxLife: 3.6,
      alpha: 1,
      hitCooldowns: new Map(),
      tankHitCooldowns: new Map(),
      trailTimer: 0,
      age: 0,
    });
    this.spawnRingFx(sx, sy, r * 0.5, r * 2.4, '#c084fc');
    this.spawnRingFx(sx, sy, r * 0.25, r * 1.7, '#38bdf8');
    this.spawnRingFx(sx, sy, r * 0.25, r * 1.4, '#f87171');
  }

  triggerGojoDomain(tank) {
    if (!tank || !tank.alive) return false;
    const def = TANKS[tank.classId];
    if (!def?.gojo) return false;

    const isMe = tank === this.player;
    if (tank.gojoDomainActive) {
      // Collapse Unlimited Void early & put Gojo's black bandana back on!
      tank.gojoDomainActive = false;
      tank.gojoDomainTimer = 0;
      tank.gojoDomainRadius = 0;
      tank.gojoBandanaOff = false;
      if (isMe) this.pushToast('Unlimited Void collapsed — Bandana back on.');
      if (this.onHudDirty) this.onHudDirty();
      return true;
    }

    tank.gojoDomainActive = true;
    tank.gojoDomainTimer = 12.0;
    tank.gojoDomainRadius = tank.radius * 1.6;
    tank.gojoDomainMaxRadius = 960;
    tank.gojoBandanaOff = true;

    this.spawnRingFx(tank.x, tank.y, tank.radius, 960, '#e0f2fe');
    this.spawnRingFx(tank.x, tank.y, tank.radius * 0.8, 620, '#38bdf8');
    this.spawnRingFx(tank.x, tank.y, tank.radius * 0.5, 360, '#a855f7');
    if (isMe) {
      sfx.playDomainExpansion();
      this.pushToast('∞ DOMAIN EXPANSION: UNLIMITED VOID ∞ — Everyone inside is permanently stunned!', 'is-apex');
    }
    if (this.onHudDirty) this.onHudDirty();
    return true;
  }

  updateGojoTechniques(tank, dt) {
    if ((tank.gojoRedCd || 0) > 0) tank.gojoRedCd = Math.max(0, tank.gojoRedCd - dt);
    if ((tank.gojoPurpleCd || 0) > 0) tank.gojoPurpleCd = Math.max(0, tank.gojoPurpleCd - dt);

    // Right-Click triggers Reversal: Red!
    if (tank.input.repel && (tank.gojoRedCd || 0) <= 0) {
      this.fireGojoRed(tank);
    }

    // Hollow Purple convergence windup -> Unstoppable Launch!
    if ((tank.gojoPurpleCharge || 0) > 0) {
      tank.gojoPurpleCharge -= dt;
      if (tank.gojoPurpleCharge <= 0) {
        tank.gojoPurpleCharge = 0;
        this.launchGojoPurple(tank);
      }
    }

    // Domain Expansion: Unlimited Void — giant cosmic dome centered on Gojo permanently stuns ALL enemies inside!
    if (tank.gojoDomainActive) {
      tank.gojoBandanaOff = true;
      tank.gojoDomainTimer = Math.max(0, (tank.gojoDomainTimer || 0) - dt);
      const maxR = tank.gojoDomainMaxRadius || 960;
      tank.gojoDomainRadius = Math.min(maxR, (tank.gojoDomainRadius || tank.radius) + 2800 * dt);

      // Permanently stun every hostile tank & boss inside the Unlimited Void dome!
      const domR = tank.gojoDomainRadius;
      for (let i = 0; i < this.tanks.length; i++) {
        const other = this.tanks[i];
        if (!other.alive || other === tank) continue;
        if (tank.team && other.team && tank.team === other.team) continue;
        const dx = other.x - tank.x;
        const dy = other.y - tank.y;
        const reach = domR + other.radius;
        if (dx * dx + dy * dy <= reach * reach) {
          if (!other.domainStunned) {
            other.domainStunned = true;
            other.vx = 0;
            other.vy = 0;
            this.spawnRingFx(other.x, other.y, other.radius * 0.6, other.radius * 2.4, '#e0f2fe');
          }
        }
      }

      // Also freeze crashers inside Unlimited Void
      for (let i = 0; i < this.polygons.length; i++) {
        const poly = this.polygons[i];
        if (!poly.isCrasher || poly.hp <= 0) continue;
        const dx = poly.x - tank.x;
        const dy = poly.y - tank.y;
        if (dx * dx + dy * dy <= domR * domR) {
          poly.vx *= 0.5;
          poly.vy *= 0.5;
        }
      }

      if (tank.gojoDomainTimer <= 0) {
        tank.gojoDomainActive = false;
        tank.gojoDomainRadius = 0;
        tank.gojoBandanaOff = false;
        if (tank === this.player) {
          this.pushToast('Unlimited Void ended — Bandana back on.');
          if (this.onHudDirty) this.onHudDirty();
        }
      }
    } else if (tank.gojoBandanaOff) {
      tank.gojoBandanaOff = false;
    }
  }

  // Gojo's Passive Limitless / Infinity: asymptotically slows incoming bullets closer & closer until they STOP dead right before him!
  updateGojoInfinity(dt) {
    // Track which projectiles are actively inside any Gojo's Limitless field this tick
    for (let pi = 0; pi < this.projectiles.length; pi++) {
      this.projectiles[pi]._infTouched = false;
    }

    for (let ti = 0; ti < this.tanks.length; ti++) {
      const gojo = this.tanks[ti];
      if (!gojo.alive || !TANKS[gojo.classId]?.gojo) continue;

      const stopR = gojo.radius + 16;
      const infinityR = stopR + 120;

      // 1. Asymptotic Bullet / Drone / Trap deceleration -> Complete Mid-Air Freeze right before Gojo!
      for (let pi = 0; pi < this.projectiles.length; pi++) {
        const p = this.projectiles[pi];
        if (p.hp <= 0 || p.life <= 0 || p.ownerId === gojo.id) continue;
        if (gojo.team && p.team && gojo.team === p.team) continue;
        // Rival Gojo's Hollow Purple can pierce Limitless!
        if (p.kind === 'gojoPurple' || p.kind === 'hazardZone') continue;

        const dx = p.x - gojo.x;
        const dy = p.y - gojo.y;
        const d2 = dx * dx + dy * dy;
        const pr = p.radius || 8;
        const outerR = infinityR + pr;
        if (d2 > outerR * outerR) continue;

        const dist = Math.sqrt(d2) || 0.001;
        const barrierR = stopR + pr;
        const nx = dx / dist;
        const ny = dy / dist;
        p._infTouched = true;
        if (!p._infEntrySpd) {
          p._infEntrySpd = Math.max(260, Math.hypot(p.vx, p.vy));
        }

        if (dist <= barrierR + 6) {
          // Completely halted right before touching Gojo!
          p.vx = 0;
          p.vy = 0;
          p.infinityFrozen = true;
          p.infinitySlowed = true;
          p.infinityFreezeAge = (p.infinityFreezeAge || 0) + dt;
          // Keep bullet right outside the Infinity boundary if Gojo walks toward it so it NEVER touches him!
          if (dist < barrierR + 2) {
            p.x = gojo.x + nx * (barrierR + 2);
            p.y = gojo.y + ny * (barrierR + 2);
          }
          // Hold suspended dramatically in midair for ~3.5s, then dissolve in a cyan spark
          if (p.infinityFreezeAge < 3.5 && p.life < 0.85) {
            p.life = 0.85;
          } else if (p.infinityFreezeAge >= 3.5) {
            p.life = 0;
            this.spawnRingFx(p.x, p.y, Math.max(3, pr * 0.5), pr * 1.9, '#bae6fd');
          }
        } else {
          // Achilles & the Tortoise asymptotic slowdown: the closer a bullet gets, the slower it creeps!
          const frac = clamp((dist - barrierR) / Math.max(1, infinityR - stopR), 0, 1);
          const inward = -(p.vx * nx + p.vy * ny);
          p.infinitySlowed = true;
          p.infinityFrozen = false;
          p.infinitySlowAge = (p.infinitySlowAge || 0) + dt;
          if (p.infinitySlowAge < 4.5 && p.life < 0.9) p.life = 0.9;

          if (inward > 0) {
            // Smooth asymptotic speed ceiling creeping slower & slower until freezing right at barrierR
            const targetInward = Math.max(34, p._infEntrySpd * Math.pow(frac, 1.2));
            if (inward > targetInward) {
              const shave = inward - targetInward;
              p.vx += nx * shave;
              p.vy += ny * shave;
            }
          }
          // Gently damp tangential drift as bullets approach the inner Infinity shell
          const tx = -ny;
          const ty = nx;
          const tang = p.vx * tx + p.vy * ty;
          const tangKeep = Math.exp(-(1 - frac) * 5.5 * dt);
          const tangDrop = tang * (1 - tangKeep);
          p.vx -= tx * tangDrop;
          p.vy -= ty * tangDrop;
        }
      }

      // 2. Halt hostile ramming tanks & crashers right before Gojo's hull!
      const tankBarrierPad = stopR + 14;
      for (let oi = 0; oi < this.tanks.length; oi++) {
        const other = this.tanks[oi];
        if (!other.alive || other === gojo) continue;
        if (gojo.team && other.team && gojo.team === other.team) continue;
        const dx = other.x - gojo.x;
        const dy = other.y - gojo.y;
        const minD = tankBarrierPad + other.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < (minD + 55) * (minD + 55) && d2 > 0.01) {
          const dist = Math.sqrt(d2);
          const nx = dx / dist;
          const ny = dy / dist;
          const inward = -(other.vx * nx + other.vy * ny);
          if (inward > 0) {
            const frac = clamp((dist - minD) / 55, 0, 1);
            const shave = inward * (1 - frac * frac);
            other.vx += nx * shave;
            other.vy += ny * shave;
          }
          if (dist < minD) {
            other.x = gojo.x + nx * minD;
            other.y = gojo.y + ny * minD;
          }
        }
      }

      // 3. Also halt hostile Crashers right outside Limitless!
      for (let ci = 0; ci < this.polygons.length; ci++) {
        const poly = this.polygons[ci];
        if (!poly.isCrasher || poly.hp <= 0) continue;
        const dx = poly.x - gojo.x;
        const dy = poly.y - gojo.y;
        const minD = stopR + poly.radius + 6;
        const d2 = dx * dx + dy * dy;
        if (d2 < (minD + 60) * (minD + 60) && d2 > 0.01) {
          const dist = Math.sqrt(d2);
          const nx = dx / dist;
          const ny = dy / dist;
          const frac = clamp((dist - minD) / 60, 0, 1);
          poly.vx *= 0.25 + 0.75 * frac;
          poly.vy *= 0.25 + 0.75 * frac;
          if (dist < minD) {
            poly.x = gojo.x + nx * minD;
            poly.y = gojo.y + ny * minD;
            poly.vx = 0;
            poly.vy = 0;
          }
        }
      }
    }

    // Clear Infinity state for projectiles Gojo walked away from
    for (let pi = 0; pi < this.projectiles.length; pi++) {
      const p = this.projectiles[pi];
      if (!p._infTouched && (p.infinitySlowed || p.infinityFrozen)) {
        p.infinitySlowed = false;
        p.infinityFrozen = false;
      }
    }
  }

  // Reflecter Path Mechanics:
  //   1. Infinity-lite Aura Field — smoothly slows incoming enemy bullets as they get closer (bullet-time, never permanently frozen!)
  //   2. Curved Mirror Wall(s)    — reflects hostile bullets back cleanly (starting weaker at Lv 20, scaling stronger / aimed / splitting on higher tiers!)
  updateReflecterAurasAndWalls(dt) {
    const reflecters = [];
    for (let ti = 0; ti < this.tanks.length; ti++) {
      const t = this.tanks[ti];
      if (t.wallFlash > 0) t.wallFlash = Math.max(0, t.wallFlash - dt * 3.8);
      if (t._reflectSfxCd > 0) t._reflectSfxCd = Math.max(0, t._reflectSfxCd - dt);
      if (!t.alive) continue;
      const def = TANKS[t.classId];
      if (def && (def.reflectWall || def.reflectAura)) {
        reflecters.push({ tank: t, def });
      }
    }

    for (let pi = 0; pi < this.projectiles.length; pi++) {
      const p = this.projectiles[pi];
      p._auraTouched = false;
      if (p._reflectCd > 0) p._reflectCd = Math.max(0, p._reflectCd - dt);
      if (p.auraSlowed > 0) p.auraSlowed = Math.max(0, p.auraSlowed - dt);
    }

    const extraReflected = [];
    const DEG_TO_RAD = Math.PI / 180;

    for (let ri = 0; ri < reflecters.length; ri++) {
      const { tank, def } = reflecters[ri];
      const spRef = this.getSpecialLevel(tank, 'reflectPower');

      // --- A. Infinity-lite Bullet-Slowing Aura ---
      const auraCfg = def.reflectAura;
      if (auraCfg && !auraCfg.visualOnly) {
        const auraR = (auraCfg.radius + spRef * 32) * clamp(tank.radius / 25, 0.90, 1.50);
        const minSlow = clamp(auraCfg.minSlow - spRef * 0.03, 0.10, 0.85);
        const dampK = 1 - Math.exp(-11.5 * dt);

        for (let pi = 0; pi < this.projectiles.length; pi++) {
          const p = this.projectiles[pi];
          if (p.hp <= 0 || p.life <= 0 || p.ownerId === tank.id) continue;
          if (tank.team && p.team && tank.team === p.team) continue;
          if (p.kind === 'gojoPurple' || p.kind === 'hazardZone') continue;
          if ((p.kind === 'gateNode' || p.kind === 'tripwireNode') && p.gateState !== 'fly') continue;

          const pr = p.radius || 8;
          const maxD = auraR + pr;
          const dx = p.x - tank.x;
          const dy = p.y - tank.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > maxD * maxD) continue;

          const curSpd = Math.hypot(p.vx, p.vy);
          if (curSpd <= 22) continue;

          const dist = Math.sqrt(d2);
          p._auraOrigSpd = Math.max(p._auraOrigSpd || 0, curSpd);
          const u = clamp(1 - dist / Math.max(1, maxD), 0, 1);
          const slowFactor = 1 - (1 - minSlow) * Math.pow(u, 1.25);
          const wantSpd = Math.max(38, p._auraOrigSpd * slowFactor);
          if (curSpd > wantSpd) {
            const nextSpd = curSpd + (wantSpd - curSpd) * dampK;
            const scale = nextSpd / curSpd;
            p.vx *= scale;
            p.vy *= scale;
          }
          p._auraTouched = true;
          p.auraSlowed = 0.24;
          // Extend lifetime modestly while slowed so bullets linger visibly in dramatic bullet-time
          if ((p._auraLifeBonus || 0) < 1.8 && p.life < 1.1) {
            const add = Math.min(dt * 0.85, 1.8 - (p._auraLifeBonus || 0));
            p.life += add;
            p._auraLifeBonus = (p._auraLifeBonus || 0) + add;
          }
        }
      }

      // --- B. Curved Crystalline Mirror Wall Reflection ---
      const wCfg = def.reflectWall;
      if (wCfg && Array.isArray(wCfg.walls) && wCfg.walls.length) {
        const wallR = tank.radius * (wCfg.distMult || 2.15) + 8;
        const halfArc = Math.min(Math.PI, ((wCfg.arcDeg || 108) + spRef * 10) * 0.5 * DEG_TO_RAD);
        const band = Math.max(14, tank.radius * 0.42);
        const totalMult = (wCfg.powerMult ?? 0.62) * (1 + spRef * 0.12);
        const splits = Math.max(1, wCfg.splitCount || 1);
        const shardMult = splits > 1 ? totalMult / Math.pow(splits, 0.55) : totalMult;
        const spdMult = wCfg.spdMult || 1.05;
        const mirrorColor = wCfg.color || '#67e8f9';

        for (let pi = 0; pi < this.projectiles.length; pi++) {
          const p = this.projectiles[pi];
          if (p.hp <= 0 || p.life <= 0 || p.ownerId === tank.id || p._reflectCd > 0) continue;
          if (tank.team && p.team && tank.team === p.team) continue;
          if (p.kind === 'gojoPurple' || p.kind === 'hazardZone') continue;
          if ((p.kind === 'gateNode' || p.kind === 'tripwireNode') && p.gateState !== 'fly') continue;

          const pr = p.radius || 8;
          const minHitR = Math.max(tank.radius * 0.85, wallR - band - pr);
          const maxHitR = wallR + band + pr;

          // Check current position + half-tick swept midpoint so high-velocity sniper/rail shots never tunnel through!
          let hitX = p.x;
          let hitY = p.y;
          let dx = hitX - tank.x;
          let dy = hitY - tank.y;
          let dist = Math.hypot(dx, dy);
          if (dist < minHitR || dist > maxHitR) {
            const mx = p.x - p.vx * dt * 0.5;
            const my = p.y - p.vy * dt * 0.5;
            const mdx = mx - tank.x;
            const mdy = my - tank.y;
            const mdist = Math.hypot(mdx, mdy);
            if (mdist < minHitR || mdist > maxHitR) continue;
            hitX = mx; hitY = my; dx = mdx; dy = mdy; dist = mdist;
          }

          if (dist < 0.001) continue;
          const ang = Math.atan2(dy, dx);
          let matchedWall = false;
          for (let wi = 0; wi < wCfg.walls.length; wi++) {
            if (Math.abs(wrapAngle(ang - (tank.angle + wCfg.walls[wi]))) <= halfArc) {
              matchedWall = true;
              break;
            }
          }
          if (!matchedWall) continue;

          // Ghost Phase Bullet slips straight through the Mirror Wall untouched!
          if (p.kind === 'phaseBullet' && ((p.phaseCharges || 0) > 0 || (p.phaseCd || 0) > 0)) {
            if ((p.phaseCd || 0) <= 0) {
              p.phaseCharges = Math.max(0, (p.phaseCharges || 0) - 1);
              p.phaseCd = 0.22;
              this.spawnRingFx(p.x, p.y, Math.max(4, pr * 0.45), pr * 2.2, p.color);
            }
            continue;
          }

          const nx = dx / dist;
          const ny = dy / dist;
          const radialVel = p.vx * nx + p.vy * ny;
          if (radialVel > 95) continue; // Already flying sharply outward away from the mirror

          // Push cleanly outside the reflective crystal face
          const outR = wallR + band * 0.55 + pr + 2;
          p.x = tank.x + nx * outR;
          p.y = tank.y + ny * outR;

          // Restore full speed (clearing any Aura slowdown) and apply reflection speed multiplier
          const rawSpd = Math.max(p._auraOrigSpd || 0, Math.hypot(p.vx, p.vy), p.cruiseSpd || 0, 340);
          const outSpd = clamp(rawSpd * spdMult, 320, 1650);

          // Compute reflected heading: cursor-aimed Parry OR true curved specular bounce!
          let baseAngle;
          if (wCfg.aimReflect) {
            const aimDx = (tank.input?.aimX ?? (tank.x + Math.cos(tank.angle) * 200)) - p.x;
            const aimDy = (tank.input?.aimY ?? (tank.y + Math.sin(tank.angle) * 200)) - p.y;
            baseAngle = (aimDx * aimDx + aimDy * aimDy > 36 * 36) ? Math.atan2(aimDy, aimDx) : tank.angle;
          } else {
            let rvx = p.vx - 2 * radialVel * nx;
            let rvy = p.vy - 2 * radialVel * ny;
            const rLen = Math.hypot(rvx, rvy) || 1;
            const outDot = (rvx * nx + rvy * ny) / rLen;
            if (outDot < 0.42) {
              rvx = rvx / rLen + nx * 0.9;
              rvy = rvy / rLen + ny * 0.9;
            }
            baseAngle = Math.atan2(rvy, rvx);
          }

          // Convert AI-guided minions/drones into clean high-speed reflected bolts so they don't snap back to their old master
          if (p.kind === 'drone' || p.kind === 'necroDrone' || p.kind === 'swarm' || p.kind === 'minion' || p.kind === 'decoyMine' || p.kind === 'trap' || p.kind === 'gateNode' || p.kind === 'tripwireNode') {
            p.kind = 'bullet';
          }
          if (p.kind === 'stallBullet') {
            p.stallPhase = 'snapped';
            p.stallTimer = 0;
          }
          if (p.kind === 'helixBullet' && p.helixMode === 'halo') {
            p.haloReleased = true;
          }

          const newDmg = Math.max(1.5, (p.dmg || 8) * shardMult);
          const newHp = Math.max(2, (p.hp || 10) * shardMult);
          const newMaxHp = Math.max(newHp, (p.maxHp || newHp) * shardMult);
          const spreadStep = splits > 1 ? 13 * DEG_TO_RAD : 0;
          const startAng = baseAngle - spreadStep * (splits - 1) * 0.5;

          // Update primary projectile (slot 0)
          p.ownerId = tank.id;
          p.ownerName = tank.name;
          p.ownerClass = tank.classId;
          p.team = tank.team;
          p.color = tank.color;
          p.accent = mirrorColor;
          p.dmg = newDmg;
          p.baseDmg = newDmg;
          p.hp = newHp;
          p.maxHp = newMaxHp;
          p.baseHp = newMaxHp;
          p.vx = Math.cos(startAng) * outSpd;
          p.vy = Math.sin(startAng) * outSpd;
          p.angle = startAng;
          p.cruiseSpd = outSpd;
          p.baseSpd = outSpd;
          p._auraOrigSpd = 0;
          p._auraTouched = false;
          p.auraSlowed = 0;
          p.infinitySlowed = false;
          p.infinityFrozen = false;
          p.reflected = true;
          p._reflectCd = 0.20;
          p.life = Math.max(p.life, 1.75);
          p.maxLife = Math.max(p.maxLife || 1.75, p.life);
          p.alpha = 1;
          if (p.hitCooldowns) p.hitCooldowns.clear();

          // Spawn additional Kaleidoscope / Prism split shards (slots 1..splits-1)
          for (let si = 1; si < splits && this.projectiles.length + extraReflected.length < 950; si++) {
            const sAng = startAng + spreadStep * si;
            extraReflected.push({
              id: NEXT_ID++,
              kind: 'bullet',
              ownerId: tank.id,
              ownerName: tank.name,
              ownerClass: tank.classId,
              team: tank.team,
              color: tank.color,
              accent: mirrorColor,
              x: p.x + Math.cos(sAng) * 4,
              y: p.y + Math.sin(sAng) * 4,
              vx: Math.cos(sAng) * outSpd,
              vy: Math.sin(sAng) * outSpd,
              angle: sAng,
              cruiseSpd: outSpd,
              baseSpd: outSpd,
              radius: Math.max(5.5, pr * 0.92),
              baseRadius: Math.max(5.5, pr * 0.92),
              hp: newHp,
              maxHp: newMaxHp,
              baseHp: newMaxHp,
              dmg: newDmg,
              baseDmg: newDmg,
              kbPower: p.kbPower ?? 0.85,
              life: Math.max(1.65, p.life),
              maxLife: Math.max(1.65, p.maxLife || 1.65),
              alpha: 1,
              reflected: true,
              _reflectCd: 0.20,
              age: 0,
            });
          }

          tank.wallFlash = 1.0;
          this.spawnRingFx(p.x, p.y, Math.max(4, pr * 0.5), Math.max(16, pr * 2.4), mirrorColor);
          if (tank === this.player && (!tank._reflectSfxCd || tank._reflectSfxCd <= 0)) {
            sfx.playShot('railSlug', 0.045);
            tank._reflectSfxCd = 0.065;
          }
        }

        // Physical crystalline wall bumper against hostile tanks & polygons ramming straight into the Mirror Wall
        this.forEachNear('tanks', tank.x, tank.y, wallR + 115, (other) => {
          if (!other.alive || other === tank) return;
          if (tank.team && other.team && tank.team === other.team) return;
          const dx = other.x - tank.x;
          const dy = other.y - tank.y;
          const minD = wallR + band * 0.45 + other.radius;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD || d2 < 0.01) return;
          const dist = Math.sqrt(d2);
          const ang = Math.atan2(dy, dx);
          let hitArc = false;
          for (let wi = 0; wi < wCfg.walls.length; wi++) {
            if (Math.abs(wrapAngle(ang - (tank.angle + wCfg.walls[wi]))) <= halfArc) {
              hitArc = true;
              break;
            }
          }
          if (!hitArc) return;
          const nx = dx / dist;
          const ny = dy / dist;
          other.x = tank.x + nx * minD;
          other.y = tank.y + ny * minD;
          const inward = -(other.vx * nx + other.vy * ny);
          if (inward > 0) {
            other.vx += nx * (inward * 1.45 + 95);
            other.vy += ny * (inward * 1.45 + 95);
          }
          tank.wallFlash = Math.max(tank.wallFlash || 0, 0.55);
          if (other.invuln <= 0) {
            other.hp -= (14 + tank.stats.bodyDmg * 4) * dt;
            other.hitFlash = Math.max(other.hitFlash, 0.35);
            other.lastHitBy = tank;
          }
        });

        this.forEachNear('polys', tank.x, tank.y, wallR + 100, (poly) => {
          if (poly.hp <= 0) return;
          const dx = poly.x - tank.x;
          const dy = poly.y - tank.y;
          const minD = wallR + band * 0.40 + poly.radius;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD || d2 < 0.01) return;
          const dist = Math.sqrt(d2);
          const ang = Math.atan2(dy, dx);
          let hitArc = false;
          for (let wi = 0; wi < wCfg.walls.length; wi++) {
            if (Math.abs(wrapAngle(ang - (tank.angle + wCfg.walls[wi]))) <= halfArc) {
              hitArc = true;
              break;
            }
          }
          if (!hitArc) return;
          const nx = dx / dist;
          const ny = dy / dist;
          poly.x = tank.x + nx * minD;
          poly.y = tank.y + ny * minD;
          poly.vx += nx * 130 * dt * 8;
          poly.vy += ny * 130 * dt * 8;
          poly.hp -= (22 + tank.stats.bodyDmg * 6) * dt;
          poly.hitFlash = Math.max(poly.hitFlash || 0, 0.3);
          poly.lastHitBy = tank;
        });
      }
    }

    if (extraReflected.length) {
      for (let i = 0; i < extraReflected.length; i++) {
        this.projectiles.push(extraReflected[i]);
      }
    }

    // Smoothly restore velocity of projectiles that passed cleanly out of all Reflecter slow Auras
    const restoreK = Math.min(1, dt * 6.5);
    for (let pi = 0; pi < this.projectiles.length; pi++) {
      const p = this.projectiles[pi];
      if (!p._auraTouched && p._auraOrigSpd && !p.infinitySlowed && !p.infinityFrozen) {
        const curSpd = Math.hypot(p.vx, p.vy);
        if (curSpd > 15 && curSpd < p._auraOrigSpd * 0.985) {
          const nextSpd = curSpd + (p._auraOrigSpd - curSpd) * restoreK;
          const s = nextSpd / curSpd;
          p.vx *= s;
          p.vy *= s;
        } else {
          p._auraOrigSpd = 0;
        }
      }
    }
  }

  // Splash Zone Bullet -> Flat translucent Diep territory hazard pool with spinning mini-traps!
  spawnHazardZone(p) {
    if (!p || p._zoneSpawned) return;
    p._zoneSpawned = true;
    const zRad = Math.max(36, p.zoneRadius || 58);
    const zDur = Math.max(1.8, p.zoneDuration || 3.2);
    // Keep arena hazard zones cleanly bounded for smooth FPS
    let zoneCount = 0;
    let oldestZone = null;
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (pr.kind === 'hazardZone' && pr.life > 0) {
        zoneCount++;
        if (!oldestZone || pr.life < oldestZone.life) oldestZone = pr;
      }
    }
    if (zoneCount >= 48 && oldestZone) oldestZone.life = 0;
    this.projectiles.push({
      id: NEXT_ID++,
      kind: 'hazardZone',
      ownerId: p.ownerId,
      ownerName: p.ownerName,
      ownerClass: p.ownerClass,
      team: p.team,
      color: p.color,
      accent: null,
      x: clamp(p.x, zRad * 0.4, this.arenaW - zRad * 0.4),
      y: clamp(p.y, zRad * 0.4, this.arenaH - zRad * 0.4),
      vx: 0,
      vy: 0,
      angle: 0,
      seed: Math.random() * Math.PI * 2,
      radius: zRad,
      baseRadius: zRad,
      hp: 9999,
      maxHp: 9999,
      dmg: Math.max(2.5, (p.dmg || 10) * 0.34),
      kbPower: 0.1,
      life: zDur,
      maxLife: zDur,
      alpha: 1,
      hitCooldowns: new Map(),
      tankHitCooldowns: new Map(),
      age: 0,
    });
    this.spawnRingFx(p.x, p.y, Math.max(8, p.radius || 10), zRad, p.color);
  }

  // Pinball Ricochet Bullet -> Smart enemy-to-enemy carom bounce accelerating +14% per hit!
  ricochetPinball(p, skipId, owner, fallbackNx = 0, fallbackNy = 0) {
    if (!p || (p.pinballBounces || 0) <= 0) return false;
    p.pinballBounces--;
    p.bouncesLeft = Math.max(0, p.pinballBounces);
    const searchR = 480;
    let bestX = null;
    let bestY = null;
    let bestDist = searchR;
    let foundTank = false;

    // Prefer chaining to nearby enemy tanks first, then nearby polygons!
    this.forEachNear('tanks', p.x, p.y, searchR, (t) => {
      if (!t.alive || t.id === p.ownerId || t.id === skipId) return;
      if (p.team && t.team && p.team === t.team) return;
      if ((t.stealthAlpha ?? 1) < 0.25) return;
      if (p.tankHitCooldowns && p.tankHitCooldowns.has(t.id)) return;
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestX = t.x;
        bestY = t.y;
        foundTank = true;
      }
    });

    if (!foundTank) {
      this.forEachNear('polys', p.x, p.y, searchR, (poly) => {
        if (poly.hp <= 0 || poly.id === skipId || poly.alpha < 0.25) return;
        if (p.hitCooldowns && p.hitCooldowns.has(poly.id)) return;
        const d = Math.hypot(poly.x - p.x, poly.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          bestX = poly.x;
          bestY = poly.y;
        }
      });
    }

    const curSpd = Math.max(320, Math.hypot(p.vx, p.vy), p.cruiseSpd || 440);
    const nextSpd = clamp(curSpd * 1.14, 340, 1220);
    let nextAng;
    if (bestX !== null) {
      nextAng = Math.atan2(bestY - p.y, bestX - p.x);
    } else if (fallbackNx !== 0 || fallbackNy !== 0) {
      const dot = p.vx * fallbackNx + p.vy * fallbackNy;
      nextAng = Math.atan2(p.vy - 2 * dot * fallbackNy, p.vx - 2 * dot * fallbackNx);
    } else {
      nextAng = p.angle + Math.PI * 0.72;
    }

    p.vx = Math.cos(nextAng) * nextSpd;
    p.vy = Math.sin(nextAng) * nextSpd;
    p.angle = nextAng;
    p.cruiseSpd = nextSpd;
    p.x += Math.cos(nextAng) * Math.max(4, (p.radius || 8) * 0.45);
    p.y += Math.sin(nextAng) * Math.max(4, (p.radius || 8) * 0.45);
    p.hp = Math.max(p.hp, (p.maxHp || 12) * 0.48);
    p.life = Math.max(p.life, 1.35);
    this.spawnRingFx(p.x, p.y, Math.max(4, (p.radius || 8) * 0.4), Math.max(16, (p.radius || 8) * 2.0), p.color);
    return true;
  }

  // Updates v48 Diep bullet specials: delayed Echo clones, Orbiting Satellite mini-bullet hits, and Splash Zone DoT pools!
  updateNewBulletSpecials(dt, ownerMap) {
    // 1. Delayed Afterimage Echo clones spawning cleanly along the original muzzle line
    if (this.pendingEchoes.length) {
      const keep = [];
      for (let i = 0; i < this.pendingEchoes.length; i++) {
        const e = this.pendingEchoes[i];
        e.timer -= dt;
        if (e.timer <= 0) {
          if (this.projectiles.length < 980) {
            const ghostAlpha = e.echoIndex === 1 ? 0.58 : e.echoIndex === 2 ? 0.38 : 0.28;
            this.projectiles.push({
              id: NEXT_ID++,
              kind: 'echoBullet',
              ownerId: e.ownerId,
              ownerName: e.ownerName,
              ownerClass: e.ownerClass,
              team: e.team,
              color: e.color,
              accent: null,
              x: e.x,
              y: e.y,
              vx: e.vx,
              vy: e.vy,
              angle: e.angle,
              cruiseSpd: e.cruiseSpd,
              baseSpd: e.cruiseSpd,
              radius: e.radius,
              baseRadius: e.radius,
              hp: e.hp,
              maxHp: e.maxHp,
              dmg: e.dmg,
              kbPower: e.kbPower,
              life: e.life,
              maxLife: e.maxLife,
              alpha: ghostAlpha,
              echoIndex: e.echoIndex,
              age: 0,
            });
          }
        } else {
          keep.push(e);
        }
      }
      this.pendingEchoes = keep;
    }

    // 2. Orbiting Satellite mini-bullets & Splash Zone floor pools
    for (let pi = 0; pi < this.projectiles.length; pi++) {
      const p = this.projectiles[pi];
      if (p.hp <= 0 || p.life <= 0) continue;

      if (p.kind === 'moonBullet') {
        const mCount = Math.max(2, p.moonCount || 2);
        const orbitR = p.moonOrbitR || 28;
        const miniR = Math.max(4.5, (p.radius || 11) * 0.42);
        const owner = ownerMap.get(p.ownerId);
        if (p.moonHitCd) {
          for (const [k, v] of p.moonHitCd.entries()) {
            if (v - dt <= 0) p.moonHitCd.delete(k);
            else p.moonHitCd.set(k, v - dt);
          }
        } else {
          p.moonHitCd = new Map();
        }

        const moons = [];
        for (let mi = 0; mi < mCount; mi++) {
          const ma = (p.moonAngle || 0) + (mi / mCount) * Math.PI * 2;
          moons.push({ x: p.x + Math.cos(ma) * orbitR, y: p.y + Math.sin(ma) * orbitR });
        }

        // Mini-moons shred incoming enemy bullets!
        this.forEachNear('projs', p.x, p.y, orbitR + 30, (ep) => {
          if (ep === p || ep.hp <= 0 || ep.life <= 0 || ep.ownerId === p.ownerId) return;
          if (p.team && ep.team && p.team === ep.team) return;
          if (ep.kind === 'hazardZone' || ep.kind === 'gojoPurple') return;
          const ck = `p:${ep.id}`;
          if (p.moonHitCd.has(ck)) return;
          for (let mi = 0; mi < moons.length; mi++) {
            const dx = ep.x - moons[mi].x;
            const dy = ep.y - moons[mi].y;
            const rr = miniR + (ep.radius || 7);
            if (dx * dx + dy * dy <= rr * rr) {
              ep.hp -= p.dmg * 0.42;
              p.hp -= (ep.dmg || 6) * 0.14;
              p.moonHitCd.set(ck, 0.14);
              this.spawnRingFx(moons[mi].x, moons[mi].y, 3, miniR * 1.8, p.color);
              break;
            }
          }
        });

        // Mini-moons chip polygons!
        this.forEachNear('polys', p.x, p.y, orbitR + 75, (poly) => {
          if (poly.hp <= 0 || poly.alpha < 0.25) return;
          const ck = `y:${poly.id}`;
          if (p.moonHitCd.has(ck)) return;
          for (let mi = 0; mi < moons.length; mi++) {
            const dx = poly.x - moons[mi].x;
            const dy = poly.y - moons[mi].y;
            const rr = miniR + poly.radius;
            if (dx * dx + dy * dy <= rr * rr) {
              this.damagePolygon(poly, p.dmg * 0.38, owner);
              p.hp -= poly.bodyDmg * 0.16;
              p.moonHitCd.set(ck, 0.18);
              break;
            }
          }
        });

        // Mini-moons clip enemy tanks!
        this.forEachNear('tanks', p.x, p.y, orbitR + 85, (t) => {
          if (!t.alive || t.id === p.ownerId) return;
          if (p.team && t.team && p.team === t.team) return;
          const ck = `t:${t.id}`;
          if (p.moonHitCd.has(ck)) return;
          for (let mi = 0; mi < moons.length; mi++) {
            const hitC = this.getTankHitCircle(t, moons[mi].x, moons[mi].y, miniR);
            if (hitC) {
              if (hitC.isSmolUnit) this.damageSmolUnit(t, hitC.unit, p.dmg * 0.32, owner, p.ownerName);
              else this.damageTank(t, p.dmg * 0.32, owner, p.ownerName);
              p.hp -= t.bodyDmg * 0.14;
              p.moonHitCd.set(ck, 0.20);
              break;
            }
          }
        });
      } else if (p.kind === 'hazardZone') {
        const owner = ownerMap.get(p.ownerId);
        const zR = p.radius || 58;
        this.forEachNear('tanks', p.x, p.y, zR + 70, (t) => {
          if (!t.alive || t.id === p.ownerId) return;
          if (p.team && t.team && p.team === t.team) return;
          const hitC = this.getTankHitCircle(t, p.x, p.y, zR);
          if (!hitC) return;
          const cdId = hitC.isSmolUnit ? `u:${hitC.unit.id}` : t.id;
          if (!p.tankHitCooldowns) p.tankHitCooldowns = new Map();
          if (p.tankHitCooldowns.has(cdId)) return;
          if (hitC.isSmolUnit) this.damageSmolUnit(t, hitC.unit, p.dmg * 0.72, owner, p.ownerName);
          else this.damageTank(t, p.dmg * 0.72, owner, p.ownerName);
          this.applyTankSlow(t, 0.74, 0.45);
          p.tankHitCooldowns.set(cdId, 0.25);
        });
        this.forEachNear('polys', p.x, p.y, zR + 70, (poly) => {
          if (poly.hp <= 0 || poly.alpha < 0.25) return;
          const dx = poly.x - p.x;
          const dy = poly.y - p.y;
          const rr = zR + poly.radius;
          if (dx * dx + dy * dy > rr * rr) return;
          if (!p.hitCooldowns) p.hitCooldowns = new Map();
          if (p.hitCooldowns.has(poly.id)) return;
          this.damagePolygon(poly, p.dmg * 0.90, owner);
          p.hitCooldowns.set(poly.id, 0.25);
        });
      }
    }
  }

  firePlasmaBeam(tank, sx, sy, angle, dmg, penHp, barrel, width, kbPower = 1) {
    const def = TANKS[tank.classId] || TANKS.tank;
    const maxLen = (def.beamRange || 440) + tank.stats.bulletSpd * 34;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let endDist = maxLen;

    // Stop at Maze walls
    for (const w of this.walls) {
      const hitD = this.rayIntersectAABB(sx, sy, dx, dy, endDist, w);
      if (hitD !== null && hitD < endDist) endDist = hitD;
    }

    // Collect EVERY candidate hit along the ray (polygons, enemy tanks, AND enemy projectiles), sorted nearest-first!
    // At 0 Prism Pierce, beam hits ONLY 1 target and stops dead (NO PIERCE!). Each Prism Pierce pip adds +1 target!
    const pierceLevel = this.getSpecialLevel(tank, 'prismPierce');
    const maxTargets = 1 + pierceLevel;
    const hitPad = width * 0.55;
    const candidates = [];

    const checkCircle = (kind, obj, radius) => {
      const rx = obj.x - sx;
      const ry = obj.y - sy;
      const t = rx * dx + ry * dy;
      const hr = radius + hitPad;
      if (t < -hr || t > endDist + hr) return;
      const perp = Math.abs(rx * -dy + ry * dx);
      if (perp > hr) return;
      const entryD = Math.max(0, t - Math.sqrt(Math.max(0, hr * hr - perp * perp)));
      if (entryD <= endDist) {
        candidates.push({ kind, obj, entryD, hitDist: clamp(t, 0, endDist) });
      }
    };

    const midX = sx + dx * endDist * 0.5;
    const midY = sy + dy * endDist * 0.5;
    const scanR = endDist * 0.55 + 110;
    this.forEachNear('polys', midX, midY, scanR, (poly) => {
      if (poly.hp > 0) checkCircle('poly', poly, poly.radius);
    });
    for (let ai = 0; ai < this.asteroids.length; ai++) {
      const ast = this.asteroids[ai];
      if (ast.hp > 0) checkCircle('asteroid', ast, ast.radius);
    }
    this.forEachNear('tanks', midX, midY, scanR + 170, (other) => {
      if (!other.alive || other === tank) return;
      if (tank.team && other.team && tank.team === other.team) return;
      if (TANKS[other.classId]?.smol && other.smolUnits && other.smolUnits.length) {
        for (const u of other.smolUnits) {
          if (!u.alive) continue;
          const rx = u.x - sx;
          const ry = u.y - sy;
          const t = rx * dx + ry * dy;
          const hr = u.radius + hitPad;
          if (t < -hr || t > endDist + hr) continue;
          const perp = Math.abs(rx * -dy + ry * dx);
          if (perp > hr) continue;
          const entryD = Math.max(0, t - Math.sqrt(Math.max(0, hr * hr - perp * perp)));
          if (entryD <= endDist) {
            candidates.push({ kind: 'smolUnit', obj: other, unit: u, entryD, hitDist: clamp(t, 0, endDist) });
          }
        }
        if (!TANKS[other.classId]?.smolBossCore) return;
      }
      checkCircle('tank', other, other.radius);
      if (other.orbitPods && other.orbitPods.length) {
        for (const pod of other.orbitPods) {
          const rx = pod.x - sx;
          const ry = pod.y - sy;
          const t = rx * dx + ry * dy;
          const hr = pod.radius + hitPad;
          if (t < -hr || t > endDist + hr) continue;
          const perp = Math.abs(rx * -dy + ry * dx);
          if (perp > hr) continue;
          const entryD = Math.max(0, t - Math.sqrt(Math.max(0, hr * hr - perp * perp)));
          if (entryD <= endDist) {
            candidates.push({ kind: 'tank', obj: other, entryD, hitDist: clamp(t, 0, endDist) });
          }
        }
      }
      if (other.shields && other.shields.length) {
        for (const sh of other.shields) {
          const rx = sh.x - sx;
          const ry = sh.y - sy;
          const t = rx * dx + ry * dy;
          const hr = sh.radius + hitPad;
          if (t < -hr || t > endDist + hr) continue;
          const perp = Math.abs(rx * -dy + ry * dx);
          if (perp > hr) continue;
          const entryD = Math.max(0, t - Math.sqrt(Math.max(0, hr * hr - perp * perp)));
          if (entryD <= endDist) {
            candidates.push({ kind: 'shield', obj: other, entryD, hitDist: clamp(t, 0, endDist) });
          }
        }
      }
    });
    this.forEachNear('projs', midX, midY, scanR, (ep) => {
      if (ep.hp <= 0 || ep.life <= 0 || ep.ownerId === tank.id || ep.kind === 'vortexOrb') return;
      if (tank.team && ep.team && tank.team === ep.team) return;
      checkCircle('proj', ep, ep.radius);
    });

    candidates.sort((a, b) => a.entryD - b.entryD);

    // Balanced Prism beam damage (Prism Pierce adds multi-target pierce at -5% single-target beam dmg per pip!)
    const beamDmg = dmg * (1 + penHp * 0.0052) * Math.pow(0.95, pierceLevel);
    let visualEndDist = endDist;
    const hitCount = Math.min(candidates.length, maxTargets);

    for (let i = 0; i < hitCount; i++) {
      const c = candidates[i];
      const falloff = i === 0 ? 1.0 : Math.max(0.55, 1.0 - i * 0.1);
      const dealt = beamDmg * falloff;

      if (c.kind === 'poly') {
        this.damagePolygon(c.obj, dealt, tank);
        const kb = 40 * kbPower * clamp(28 / Math.max(16, c.obj.radius), 0.35, 1.2);
        c.obj.vx += dx * kb;
        c.obj.vy += dy * kb;
      } else if (c.kind === 'asteroid') {
        this.damageAsteroid(c.obj, dealt, tank);
        visualEndDist = Math.min(endDist, c.entryD);
        break;
      } else if (c.kind === 'smolUnit') {
        this.damageSmolUnit(c.obj, c.unit, dealt * 0.78, tank);
        c.unit.vx += dx * 60 * kbPower;
        c.unit.vy += dy * 60 * kbPower;
      } else if (c.kind === 'tank') {
        if (TANKS[c.obj.classId]?.gojo) {
          visualEndDist = Math.min(endDist, Math.max(0, c.entryD - 20));
          this.spawnRingFx(sx + dx * visualEndDist, sy + dy * visualEndDist, 5, 22, '#bae6fd');
          break;
        }
        this.damageTank(c.obj, dealt * 0.78, tank);
        const kb = 50 * kbPower * clamp(26 / Math.max(20, c.obj.radius), 0.38, 1.15) * (c.obj.isBoss ? 0.45 : 1);
        if (!c.obj.domainStunned) {
          c.obj.vx += dx * kb;
          c.obj.vy += dy * kb;
        }
      } else if (c.kind === 'shield') {
        // Orbiting shields transmit 25% of normal beam damage instead of 0%!
        this.damageTank(c.obj, dealt * 0.78 * 0.25, tank);
      } else if (c.kind === 'proj') {
        c.obj.hp -= dealt * 1.1;
        c.obj.vx += dx * 56 * kbPower;
        c.obj.vy += dy * 56 * kbPower;
        if (c.obj.kind === 'clusterBomb' && c.obj.hp <= 0) this.detonateCluster(c.obj);
        else if (c.obj.kind === 'springMine' && c.obj.hp <= 0) this.detonateSpringMine(c.obj);
        else if (c.obj.kind === 'decoyMine' && c.obj.hp <= 0) this.detonateDecoyMine(c.obj);
      }

      if (i === maxTargets - 1) {
        visualEndDist = Math.min(endDist, c.hitDist);
      }
    }

    const ex = sx + dx * visualEndDist;
    const ey = sy + dy * visualEndDist;
    if (this.fx.length < MAX_FX && (this.isNearCamera(sx, sy, 520) || this.isNearCamera(ex, ey, 520))) {
      this.fx.push({
        type: 'beam',
        x1: sx, y1: sy, x2: ex, y2: ey,
        width: Math.max(6, width * 0.96),
        color: tank.color,
        life: 0.13,
        maxLife: 0.13,
      });
    }
    if (candidates.length >= maxTargets) {
      this.spawnRingFx(ex, ey, 3, Math.max(10, width * 1.15), tank.color);
    }
  }

  fireAutoTurret(tank, turret, tIdx, target) {
    const def = TANKS[tank.classId] || TANKS.tank;
    const worldOff = tank.angle + turret.offsetAngle;
    const tx = tank.x + Math.cos(worldOff) * turret.offsetR * tank.radius;
    const ty = tank.y + Math.sin(worldOff) * turret.offsetR * tank.radius;
    const ang = Math.atan2(target.y - ty, target.x - tx);
    tank.turretAngles[tIdx] = ang;

    const spElectric = this.getSpecialLevel(tank, 'electricRange');
    const muzzle = turret.size * tank.radius * 1.75;
    const bSpd = (430 + tank.stats.bulletSpd * 48) * turret.spd;
    const dmg = (8 + tank.stats.bulletDmg * 4.0) * turret.dmg;
    const penHp = (10 + tank.stats.bulletPen * 7.0) * turret.pen;
    const kbPower = 0.78 * (0.42 + (tank.stats.knockback || 0) * 0.38);

    const tKind = turret.proj || 'bullet';
    const mx = tx + Math.cos(ang) * muzzle;
    const my = ty + Math.sin(ang) * muzzle;
    const rad = Math.max(5.5, turret.size * tank.radius * 0.56);
    const tProj = {
      id: NEXT_ID++,
      kind: tKind,
      ownerId: tank.id,
      ownerName: tank.name,
      team: tank.team,
      color: tank.color,
      accent: null,
      x: mx,
      y: my,
      vx: Math.cos(ang) * bSpd,
      vy: Math.sin(ang) * bSpd,
      angle: ang,
      cruiseSpd: bSpd,
      baseSpd: bSpd,
      radius: rad,
      baseRadius: rad,
      hp: penHp,
      maxHp: penHp,
      dmg,
      kbPower,
      life: 1.9,
      maxLife: 1.9,
      alpha: tKind === 'phaseBullet' ? 0.36 : 1,
      chainCount: 2 + Math.floor((spElectric + 1) / 2),
      chainRange: (def.baseChainRange || 125) + spElectric * 48,
      hitCooldowns: (tKind === 'railSlug' || tKind === 'sawBullet' || tKind === 'pinballBullet') ? new Map() : null,
      bouncesLeft: tKind === 'pinballBullet' ? 2 : 0,
      pinballBounces: tKind === 'pinballBullet' ? 2 : 0,
      phaseCharges: tKind === 'phaseBullet' ? 1 : 0,
      phaseCd: 0,
      sawSpin: 0,
      sawGrind: 0,
      echoIndex: 0,
      age: 0,
    };
    this.projectiles.push(tProj);
    if (tKind === 'echoBullet' && this.pendingEchoes.length < 220) {
      this.pendingEchoes.push({
        timer: 0.13,
        ownerId: tank.id,
        ownerName: tank.name,
        ownerClass: tank.classId,
        team: tank.team,
        color: tank.color,
        x: mx,
        y: my,
        vx: tProj.vx,
        vy: tProj.vy,
        angle: ang,
        cruiseSpd: bSpd,
        radius: Math.max(4.5, rad * 0.92),
        hp: penHp * 0.58,
        maxHp: penHp * 0.58,
        dmg: dmg * 0.58,
        kbPower: kbPower * 0.65,
        life: 1.9,
        maxLife: 1.9,
        echoIndex: 1,
      });
    }
  }

  fireOrbitPodTurret(tank, pod, target) {
    const ang = Math.atan2(target.y - pod.y, target.x - pod.x);
    pod.turretAngle = ang;
    pod.recoil = 1;
    const muzzle = pod.radius * 1.48;
    const bSpd = (440 + tank.stats.bulletSpd * 48) * 1.06;
    const dmg = (8 + tank.stats.bulletDmg * 4.0) * 0.74;
    const penHp = (10 + tank.stats.bulletPen * 7.0) * 0.96;
    const kbPower = 0.78 * (0.42 + (tank.stats.knockback || 0) * 0.38);

    this.projectiles.push({
      id: NEXT_ID++,
      kind: 'bullet',
      ownerId: tank.id,
      ownerName: tank.name,
      team: tank.team,
      color: tank.color,
      accent: null,
      x: pod.x + Math.cos(ang) * muzzle,
      y: pod.y + Math.sin(ang) * muzzle,
      vx: Math.cos(ang) * bSpd,
      vy: Math.sin(ang) * bSpd,
      angle: ang,
      radius: Math.max(5.8, pod.radius * 0.42),
      hp: penHp,
      maxHp: penHp,
      dmg,
      kbPower,
      life: 1.95,
      maxLife: 1.95,
      alpha: 1,
      age: 0,
    });
  }

  // Returns the colliding circle ({ x, y, radius }) on a tank, checking Smol units (no anchor hitbox!), main hull, AND Auto 12's orbiting hitbox circles!
  getTankHitCircle(t, px, py, pr = 0) {
    const tDef = TANKS[t.classId];
    if (tDef?.smol && t.smolUnits && t.smolUnits.length) {
      if (tDef.smolBossCore) {
        const dx0 = t.x - px;
        const dy0 = t.y - py;
        const r0 = t.radius + pr;
        if (dx0 * dx0 + dy0 * dy0 <= r0 * r0) {
          return { x: t.x, y: t.y, radius: t.radius, isPod: false };
        }
      }
      for (let i = 0; i < t.smolUnits.length; i++) {
        const u = t.smolUnits[i];
        if (!u.alive) continue;
        const dx = u.x - px;
        const dy = u.y - py;
        const rSum = u.radius + pr;
        if (dx * dx + dy * dy <= rSum * rSum) {
          return { x: u.x, y: u.y, radius: u.radius, isPod: false, isSmolUnit: true, unit: u };
        }
      }
      return null;
    }
    const dx0 = t.x - px;
    const dy0 = t.y - py;
    const r0 = t.radius + pr;
    if (dx0 * dx0 + dy0 * dy0 <= r0 * r0) {
      return { x: t.x, y: t.y, radius: t.radius, isPod: false };
    }
    if (t.orbitPods && t.orbitPods.length) {
      for (let i = 0; i < t.orbitPods.length; i++) {
        const pod = t.orbitPods[i];
        const dx = pod.x - px;
        const dy = pod.y - py;
        const rSum = pod.radius + pr;
        if (dx * dx + dy * dy <= rSum * rSum) {
          return { x: pod.x, y: pod.y, radius: pod.radius, isPod: true, pod };
        }
      }
    }
    return null;
  }

  triggerChainLightning(proj, hitX, hitY, firstTargetId) {
    const owner = this.tankById.get(proj.ownerId) || this.tanks.find((t) => t.id === proj.ownerId);
    const visited = new Set([firstTargetId, proj.id]);
    let curX = hitX;
    let curY = hitY;
    // Lightning arcs deal 25% of your shot's damage!
    let jumpDmg = proj.dmg * 0.25;
    const maxRange = proj.chainRange || 115;

    for (let hop = 0; hop < (proj.chainCount || 2); hop++) {
      let best = null;
      let bestScore = maxRange;
      let bestKind = null;

      // 1. Enemy tanks (spatial lookup — fast!)
      this.forEachNear('tanks', curX, curY, maxRange, (other) => {
        if (!other.alive || other.id === proj.ownerId || visited.has(other.id)) return;
        if (proj.team && other.team && proj.team === other.team) return;
        if (TANKS[other.classId]?.gojo) return; // Limitless blocks chain lightning!
        const d = Math.hypot(other.x - curX, other.y - curY);
        if (d <= maxRange && d * 0.85 < bestScore) {
          bestScore = d * 0.85;
          best = other;
          bestKind = 'tank';
        }
      });

      // 2. Enemy projectiles (bullets, drones, traps, missiles!)
      this.forEachNear('projs', curX, curY, maxRange, (ep) => {
        if (ep.hp <= 0 || ep.life <= 0 || ep.ownerId === proj.ownerId || visited.has(ep.id)) return;
        if (ep.kind === 'vortexOrb' || ep.kind === 'gojoBlue' || ep.kind === 'gojoRed' || ep.kind === 'gojoPurple') return;
        if (proj.team && ep.team && proj.team === ep.team) return;
        const d = Math.hypot(ep.x - curX, ep.y - curY);
        if (d <= maxRange && d * 0.95 < bestScore) {
          bestScore = d * 0.95;
          best = ep;
          bestKind = 'proj';
        }
      });

      // 3. Polygons (fallback if no enemy tank or enemy bullet is closer)
      this.forEachNear('polys', curX, curY, maxRange, (poly) => {
        if (poly.hp <= 0 || visited.has(poly.id)) return;
        const d = Math.hypot(poly.x - curX, poly.y - curY);
        if (d <= maxRange && d * 1.15 < bestScore) {
          bestScore = d * 1.15;
          best = poly;
          bestKind = 'poly';
        }
      });

      if (!best) break;
      visited.add(best.id);

      // Build crisp jagged lightning polyline only if near camera
      if (this.fx.length < MAX_FX && (this.isNearCamera(curX, curY, 380) || this.isNearCamera(best.x, best.y, 380))) {
        const pts = [[curX, curY]];
        for (let s = 1; s < 5; s++) {
          const u = s / 5;
          pts.push([
            curX + (best.x - curX) * u + (Math.random() - 0.5) * 16,
            curY + (best.y - curY) * u + (Math.random() - 0.5) * 16,
          ]);
        }
        pts.push([best.x, best.y]);
        this.fx.push({ type: 'lightning', pts, color: proj.color, life: 0.2, maxLife: 0.2 });
      }

      if (bestKind === 'tank') {
        this.damageTank(best, jumpDmg, owner);
      } else if (bestKind === 'proj') {
        best.hp -= jumpDmg;
        if (best.kind === 'clusterBomb' && best.hp <= 0) this.detonateCluster(best);
        this.spawnRingFx(best.x, best.y, 3, Math.max(10, best.radius * 1.5), COLORS.teslaGlow);
      } else {
        this.damagePolygon(best, jumpDmg, owner);
      }

      curX = best.x;
      curY = best.y;
      jumpDmg *= 0.85;
    }
  }

  detonateCluster(proj) {
    if (proj._detonated) return;
    proj._detonated = true;
    const count = proj.clusterCount || 6;
    const bonus = proj.clusterBonus || 1;
    this.spawnRingFx(proj.x, proj.y, proj.radius, proj.radius * (3.8 * bonus), proj.color);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 340 + Math.random() * 140;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'bullet',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        x: proj.x + Math.cos(a) * proj.radius * 0.6,
        y: proj.y + Math.sin(a) * proj.radius * 0.6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        angle: a,
        radius: Math.max(6, proj.radius * 0.44),
        hp: proj.maxHp * 0.36 * bonus,
        maxHp: proj.maxHp * 0.36 * bonus,
        dmg: proj.dmg * 0.42 * bonus,
        kbPower: (proj.kbPower || 1) * 0.65,
        life: 0.95,
        maxLife: 0.95,
        alpha: 1,
        age: 0,
      });
    }
  }

  splitStratagierShell(proj) {
    if (!proj || proj._splitDone) return;
    proj._splitDone = true;
    const count = Math.max(2, proj.splitCount || 2);
    const curSpd = Math.hypot(proj.vx, proj.vy);
    const baseAngle = curSpd > 10 ? Math.atan2(proj.vy, proj.vx) : proj.angle;
    const dartSpd = clamp(Math.max(curSpd * 1.42, 430), 380, 960);
    const maxDeg = count === 2 ? 34 : Math.min(52, 26 + count * 5);
    const maxRad = (maxDeg * Math.PI) / 180;
    const dartRadius = clamp(proj.radius * 0.46, 6.2, 13.5);

    this.spawnRingFx(proj.x, proj.y, proj.radius * 0.7, proj.radius * 2.4, proj.accent || '#38f2c2');
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const ang = baseAngle + t * maxRad;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'splitDart',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        accent: proj.accent || '#38f2c2',
        x: proj.x + Math.cos(ang) * proj.radius * 0.55,
        y: proj.y + Math.sin(ang) * proj.radius * 0.55,
        vx: Math.cos(ang) * dartSpd,
        vy: Math.sin(ang) * dartSpd,
        angle: ang,
        radius: dartRadius,
        hp: proj.maxHp * 0.62,
        maxHp: proj.maxHp * 0.62,
        dmg: proj.dmg * 0.68,
        kbPower: (proj.kbPower || 1) * 0.72,
        life: 1.45,
        maxLife: 1.45,
        alpha: 1,
        age: 0,
      });
    }
  }

  applyTankSlow(tank, factor = 0.55, duration = 0.8) {
    if (!tank || !tank.alive || tank.isBoss) return;
    tank.slowFactor = Math.min(tank.slowTimer > 0 ? tank.slowFactor : 1, factor);
    tank.slowTimer = Math.max(tank.slowTimer || 0, duration);
  }

  splitCaltropShell(proj) {
    if (!proj || proj._splitDone) return;
    proj._splitDone = true;
    const count = Math.max(2, proj.splitCount || 3);
    const curSpd = Math.hypot(proj.vx, proj.vy);
    const baseAngle = curSpd > 10 ? Math.atan2(proj.vy, proj.vx) : proj.angle;
    const trapSpd = clamp(Math.max(curSpd * 0.92, 300), 260, 560);
    const maxRad = ((count <= 3 ? 44 : 58) * Math.PI) / 180;
    const trapR = clamp(proj.radius * 0.62, 10, 18);
    this.spawnRingFx(proj.x, proj.y, proj.radius * 0.5, proj.radius * 2.2, proj.accent || '#fbbf24');
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const ang = baseAngle + t * maxRad;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'caltropTrap',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        accent: proj.accent || '#fbbf24',
        x: proj.x + Math.cos(ang) * proj.radius * 0.45,
        y: proj.y + Math.sin(ang) * proj.radius * 0.45,
        vx: Math.cos(ang) * trapSpd,
        vy: Math.sin(ang) * trapSpd,
        angle: ang,
        radius: trapR,
        hp: proj.maxHp * 1.15,
        maxHp: proj.maxHp * 1.15,
        dmg: proj.dmg * 0.65,
        kbPower: (proj.kbPower || 1) * 0.65,
        life: 8.5,
        maxLife: 8.5,
        alpha: 1,
        age: 0,
      });
    }
  }

  splitRicochetShell(proj) {
    if (!proj || proj._splitDone) return;
    proj._splitDone = true;
    const count = Math.max(2, proj.splitCount || 3);
    const curSpd = Math.hypot(proj.vx, proj.vy);
    const baseAngle = curSpd > 10 ? Math.atan2(proj.vy, proj.vx) : proj.angle;
    const dartSpd = clamp(Math.max(curSpd * 1.32, 500), 460, 920);
    const maxRad = ((count === 2 ? 32 : Math.min(54, 24 + count * 6)) * Math.PI) / 180;
    const dartR = clamp(proj.radius * 0.48, 7.5, 14.5);
    this.spawnRingFx(proj.x, proj.y, proj.radius * 0.5, proj.radius * 2.2, proj.accent || '#34d399');
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const ang = baseAngle + t * maxRad;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'splitDart',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        accent: proj.accent || '#34d399',
        x: proj.x + Math.cos(ang) * proj.radius * 0.55,
        y: proj.y + Math.sin(ang) * proj.radius * 0.55,
        vx: Math.cos(ang) * dartSpd,
        vy: Math.sin(ang) * dartSpd,
        angle: ang,
        radius: dartR,
        hp: proj.maxHp * 0.68,
        maxHp: proj.maxHp * 0.68,
        dmg: proj.dmg * 0.72,
        kbPower: (proj.kbPower || 1) * 0.72,
        bouncesLeft: 1,
        life: 1.75,
        maxLife: 1.75,
        alpha: 1,
        age: 0,
      });
    }
  }

  splitTripwireShell(proj) {
    if (!proj || proj._splitDone) return;
    proj._splitDone = true;
    const count = Math.max(2, proj.splitCount || 2);
    const curSpd = Math.hypot(proj.vx, proj.vy);
    const baseAngle = curSpd > 10 ? Math.atan2(proj.vy, proj.vx) : proj.angle;
    const nodeSpd = clamp(Math.max(curSpd * 1.05, 360), 320, 680);
    const maxRad = ((count === 2 ? 42 : 56) * Math.PI) / 180;
    const nodeR = clamp(proj.radius * 0.52, 8, 14);
    this.spawnRingFx(proj.x, proj.y, proj.radius * 0.5, proj.radius * 2.0, proj.accent || '#fb923c');
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const ang = baseAngle + t * maxRad;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'tripwireNode',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        accent: proj.accent || '#fb923c',
        x: proj.x + Math.cos(ang) * proj.radius * 0.45,
        y: proj.y + Math.sin(ang) * proj.radius * 0.45,
        vx: Math.cos(ang) * nodeSpd,
        vy: Math.sin(ang) * nodeSpd,
        angle: ang,
        radius: nodeR,
        hp: proj.maxHp * 1.1,
        maxHp: proj.maxHp * 1.1,
        dmg: proj.dmg * 0.95,
        kbPower: (proj.kbPower || 1) * 0.85,
        life: 8.8,
        maxLife: 8.8,
        gateState: 'fly',
        partnerId: null,
        _partner: null,
        snapped: false,
        alpha: 1,
        age: 0,
      });
    }
  }

  detonateSpringMine(proj) {
    if (!proj || proj._detonated) return;
    proj._detonated = true;
    proj.life = 0;
    proj.hp = 0;
    const owner = this.tankById.get(proj.ownerId) || null;
    const count = Math.max(4, proj.splitCount || 4);
    this.spawnRingFx(proj.x, proj.y, proj.radius * 0.5, 130, proj.accent || '#f59e0b');
    // Knockback & snare pulse on nearby enemy tanks
    this.forEachNear('tanks', proj.x, proj.y, 135, (t) => {
      if (!t.alive || t.id === proj.ownerId) return;
      if (proj.team && t.team && proj.team === t.team) return;
      const d = Math.hypot(t.x - proj.x, t.y - proj.y) || 1;
      if (d <= 125 + t.radius) {
        this.damageTank(t, proj.dmg * 0.72, owner, proj.ownerName);
        this.applyTankSlow(t, 0.50, 1.5);
        t.vx += ((t.x - proj.x) / d) * 260;
        t.vy += ((t.y - proj.y) / d) * 260;
      }
    });
    // Burst into radial slowing caltrop traps!
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.35;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'caltropTrap',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        accent: proj.accent || '#f59e0b',
        x: proj.x + Math.cos(ang) * 14,
        y: proj.y + Math.sin(ang) * 14,
        vx: Math.cos(ang) * 320,
        vy: Math.sin(ang) * 320,
        angle: ang,
        radius: clamp(proj.radius * 0.58, 9.5, 16),
        hp: proj.maxHp * 0.85,
        maxHp: proj.maxHp * 0.85,
        dmg: proj.dmg * 0.55,
        kbPower: (proj.kbPower || 1) * 0.6,
        life: 7.5,
        maxLife: 7.5,
        alpha: 1,
        age: 0,
      });
    }
  }

  detonateDecoyMine(proj) {
    if (!proj || proj._detonated) return;
    proj._detonated = true;
    proj.life = 0;
    proj.hp = 0;
    const owner = this.tankById.get(proj.ownerId) || null;
    const count = Math.max(5, proj.splitCount || 5);
    this.spawnRingFx(proj.x, proj.y, proj.radius * 0.5, 145, '#ffe869');
    this.forEachNear('tanks', proj.x, proj.y, 130, (t) => {
      if (!t.alive || t.id === proj.ownerId) return;
      if (proj.team && t.team && proj.team === t.team) return;
      if (Math.hypot(t.x - proj.x, t.y - proj.y) <= 125 + t.radius) {
        this.applyTankSlow(t, 0.48, 1.4);
      }
    });
    // Pop disguise into high-speed radial ambush darts!
    const baseA = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const ang = baseA + (i / count) * Math.PI * 2;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'splitDart',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        accent: '#ffe869',
        x: proj.x + Math.cos(ang) * 12,
        y: proj.y + Math.sin(ang) * 12,
        vx: Math.cos(ang) * 560,
        vy: Math.sin(ang) * 560,
        angle: ang,
        radius: clamp(proj.radius * 0.46, 7.5, 13.5),
        hp: proj.maxHp * 0.65,
        maxHp: proj.maxHp * 0.65,
        dmg: proj.dmg * 0.78,
        kbPower: (proj.kbPower || 1) * 0.85,
        life: 1.55,
        maxLife: 1.55,
        alpha: 1,
        age: 0,
      });
    }
  }

  splitElectricGateShell(proj) {
    if (!proj || proj._splitDone) return;
    proj._splitDone = true;
    const count = Math.max(2, proj.splitCount || 2);
    const curSpd = Math.hypot(proj.vx, proj.vy);
    const baseAngle = curSpd > 10 ? Math.atan2(proj.vy, proj.vx) : proj.angle;
    const nodeSpd = clamp(Math.max(curSpd * 1.12, 390), 340, 740);
    const maxDeg = count === 2 ? 36 : Math.min(56, 26 + count * 6);
    const maxRad = (maxDeg * Math.PI) / 180;
    const nodeRadius = clamp(proj.radius * 0.50, 7.5, 14.5);
    const isStasis = !!proj.isStasis || proj.kind === 'stasisGateShell';
    // After splitting (at 2.0s like Stratagier): fly 0.60s -> stop & flash 0.40s -> at 1.00s make electric fence for 2.00s (2.6s for Stasis)!
    const gateStopAt = 0.60;
    const gateFlashEnd = 1.00;
    const gateZapEnd = isStasis ? 3.55 : 3.00;

    this.spawnRingFx(proj.x, proj.y, proj.radius * 0.5, proj.radius * 2.1, proj.accent || (isStasis ? '#c084fc' : '#38bdf8'));
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const ang = baseAngle + t * maxRad;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'gateNode',
        ownerId: proj.ownerId,
        ownerName: proj.ownerName,
        team: proj.team,
        color: proj.color,
        accent: proj.accent || (isStasis ? '#c084fc' : '#38bdf8'),
        isStasis,
        x: proj.x + Math.cos(ang) * proj.radius * 0.45,
        y: proj.y + Math.sin(ang) * proj.radius * 0.45,
        vx: Math.cos(ang) * nodeSpd,
        vy: Math.sin(ang) * nodeSpd,
        angle: ang,
        radius: nodeRadius,
        hp: proj.maxHp * 1.15,
        maxHp: proj.maxHp * 1.15,
        dmg: proj.dmg * 0.72,
        kbPower: (proj.kbPower || 1) * 0.55,
        life: gateZapEnd + 0.05,
        maxLife: gateZapEnd,
        gateStopAt,
        gateFlashEnd,
        gateZapEnd,
        gateState: 'fly',
        flashProgress: 0,
        zapProgress: 0,
        partnerId: null,
        _partner: null,
        hitCooldowns: new Map(),
        zapHitCooldowns: new Map(),
        alpha: 1,
        age: 0,
      });
    }
  }

  updateElectricGates(dt, ownerMap) {
    const nodes = [];
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.kind === 'gateNode' && p.life > 0 && p.hp > 0) {
        p.partnerId = null;
        p._partner = null;
        nodes.push(p);
      }
    }
    if (nodes.length < 2) return;

    // Group active Electric Gate nodes by owner and pair the FURTHEST nodes apart into wide electric gates!
    const maxLinkD2 = 1280 * 1280;
    const byOwner = new Map();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      let arr = byOwner.get(n.ownerId);
      if (!arr) { arr = []; byOwner.set(n.ownerId, arr); }
      arr.push(n);
    }

    for (const group of byOwner.values()) {
      if (group.length < 2) continue;
      const pairs = [];
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const a = group[i];
          const b = group[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 <= maxLinkD2) {
            pairs.push({ a, b, d2 });
          }
        }
      }
      // Sort descending so the FURTHEST nodes from each other form the primary electric gates!
      pairs.sort((p1, p2) => p2.d2 - p1.d2);
      const paired = new Set();
      for (const pair of pairs) {
        if (paired.has(pair.a) || paired.has(pair.b)) continue;
        pair.a.partnerId = pair.b.id;
        pair.a._partner = pair.b;
        pair.b.partnerId = pair.a.id;
        pair.b._partner = pair.a;
        paired.add(pair.a);
        paired.add(pair.b);
      }
      // If odd number of nodes, link any remaining node to its FURTHEST active partner!
      for (const n of group) {
        if (n._partner) continue;
        let best = null;
        let bestD2 = -1;
        for (const other of group) {
          if (other === n) continue;
          const dx = other.x - n.x;
          const dy = other.y - n.y;
          const d2 = dx * dx + dy * dy;
          if (d2 <= maxLinkD2 && d2 > bestD2) {
            bestD2 = d2;
            best = other;
          }
        }
        if (best) {
          n.partnerId = best.id;
          n._partner = best;
        }
      }
    }

    // Apply continuous lethal electric gate beam damage for active zapping pairs!
    const beamPad = 16;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const b = a._partner;
      if (!b || a.gateState !== 'zap' || b.gateState !== 'zap') continue;
      if (b._partner === a && a.id > b.id) continue;

      const owner = ownerMap.get(a.ownerId) || null;
      if (!a.zapHitCooldowns) a.zapHitCooldowns = new Map();
      const isStasis = !!(a.isStasis || b.isStasis);
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const halfLen = Math.hypot(b.x - a.x, b.y - a.y) * 0.5;

      this.forEachNear('tanks', mx, my, halfLen + 210, (t) => {
        if (!t.alive || t.id === a.ownerId) return;
        if (a.team && t.team && a.team === t.team) return;
        let hitMult = 0;
        let hitUnit = null;
        if (TANKS[t.classId]?.smol && t.smolUnits && t.smolUnits.length) {
          for (const u of t.smolUnits) {
            if (u.alive && this.pointToSegmentDist(u.x, u.y, a.x, a.y, b.x, b.y) <= u.radius + beamPad) {
              hitMult = 1.0;
              hitUnit = u;
              break;
            }
          }
        } else if (this.pointToSegmentDist(t.x, t.y, a.x, a.y, b.x, b.y) <= t.radius + beamPad) {
          hitMult = 1.0;
        } else if (t.orbitPods && t.orbitPods.length) {
          for (const pod of t.orbitPods) {
            if (this.pointToSegmentDist(pod.x, pod.y, a.x, a.y, b.x, b.y) <= pod.radius + beamPad) {
              hitMult = 1.0;
              break;
            }
          }
        } else if (t.shields && t.shields.length) {
          for (const sh of t.shields) {
            if (this.pointToSegmentDist(sh.x, sh.y, a.x, a.y, b.x, b.y) <= sh.radius + beamPad) {
              hitMult = 0.25;
              break;
            }
          }
        }
        if (hitMult > 0) {
          const cdKey = hitUnit ? `u:${hitUnit.id}` : `t:${t.id}`;
          if (!a.zapHitCooldowns.has(cdKey)) {
            a.zapHitCooldowns.set(cdKey, 0.11);
            if (hitUnit) this.damageSmolUnit(t, hitUnit, a.dmg * 0.30 * hitMult, owner, a.ownerName);
            else this.damageTank(t, a.dmg * 0.30 * hitMult, owner, a.ownerName);
          }
          if (isStasis) {
            this.applyTankSlow(t, 0.45, 0.55);
            const tx = hitUnit ? hitUnit.x : t.x;
            const ty = hitUnit ? hitUnit.y : t.y;
            const toMidX = mx - tx;
            const toMidY = my - ty;
            const md = Math.hypot(toMidX, toMidY) || 1;
            const tgt = hitUnit || t;
            tgt.vx += (toMidX / md) * 190 * dt;
            tgt.vy += (toMidY / md) * 190 * dt;
          }
        }
      });

      this.forEachNear('polys', mx, my, halfLen + 96, (poly) => {
        if (poly.hp <= 0 || poly.alpha < 0.25) return;
        if (this.pointToSegmentDist(poly.x, poly.y, a.x, a.y, b.x, b.y) <= poly.radius + beamPad) {
          const cdKey = `p:${poly.id}`;
          if (!a.zapHitCooldowns.has(cdKey)) {
            a.zapHitCooldowns.set(cdKey, 0.11);
            this.damagePolygon(poly, a.dmg * 0.42, owner);
          }
        }
      });

      // Electric Gate lightning actively fries & destroys enemy bullets/projectiles crossing the gate!
      this.forEachNear('projs', mx, my, halfLen + 56, (ep) => {
        if (ep.hp <= 0 || ep.life <= 0 || ep.ownerId === a.ownerId || ep.kind === 'gateNode' || ep.kind === 'tripwireNode') return;
        if (a.team && ep.team && a.team === ep.team) return;
        if (this.pointToSegmentDist(ep.x, ep.y, a.x, a.y, b.x, b.y) <= ep.radius + beamPad) {
          const bKey = `b:${ep.id}`;
          if (!a.zapHitCooldowns.has(bKey)) {
            a.zapHitCooldowns.set(bKey, 0.085);
            const zapHit = Math.max(18, a.dmg * 1.45);
            ep.hp -= zapHit;
            ep.vx *= 0.84;
            ep.vy *= 0.84;
            this.spawnRingFx(ep.x, ep.y, ep.radius * 0.35, ep.radius * 2.3, isStasis ? '#e879f9' : '#67e8f9');
            if (ep.kind === 'clusterBomb' && ep.hp <= 0) this.detonateCluster(ep);
          } else {
            ep.hp -= a.dmg * 4.5 * dt;
          }
        }
      });
    }
  }

  updateTripwires(dt, ownerMap) {
    const stakes = [];
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.kind === 'tripwireNode' && p.life > 0 && p.hp > 0 && !p.snapped) {
        p.partnerId = null;
        p._partner = null;
        stakes.push(p);
      }
    }
    if (stakes.length < 2) return;

    const maxLinkD2 = 960 * 960;
    const byOwner = new Map();
    for (const s of stakes) {
      let arr = byOwner.get(s.ownerId);
      if (!arr) { arr = []; byOwner.set(s.ownerId, arr); }
      arr.push(s);
    }

    for (const group of byOwner.values()) {
      if (group.length < 2) continue;
      const pairs = [];
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const a = group[i];
          const b = group[j];
          const d2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
          if (d2 <= maxLinkD2) pairs.push({ a, b, d2 });
        }
      }
      pairs.sort((p1, p2) => p2.d2 - p1.d2);
      const paired = new Set();
      for (const pair of pairs) {
        if (paired.has(pair.a) || paired.has(pair.b)) continue;
        pair.a.partnerId = pair.b.id;
        pair.a._partner = pair.b;
        pair.b.partnerId = pair.a.id;
        pair.b._partner = pair.a;
        paired.add(pair.a);
        paired.add(pair.b);
      }
    }

    // Trigger SNAP whenever an enemy crosses an armed amber tripwire beam!
    for (const a of stakes) {
      const b = a._partner;
      if (!b || a.snapped || b.snapped || a.gateState !== 'armed' || b.gateState !== 'armed') continue;
      if (a.id > b.id) continue;
      const owner = ownerMap.get(a.ownerId) || null;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const halfLen = Math.hypot(b.x - a.x, b.y - a.y) * 0.5;

      let victim = null;
      let victimUnit = null;
      this.forEachNear('tanks', mx, my, halfLen + 180, (t) => {
        if (victim || !t.alive || t.id === a.ownerId) return;
        if (a.team && t.team && a.team === t.team) return;
        if (TANKS[t.classId]?.smol && t.smolUnits && t.smolUnits.length) {
          for (const u of t.smolUnits) {
            if (u.alive && this.pointToSegmentDist(u.x, u.y, a.x, a.y, b.x, b.y) <= u.radius + 12) {
              victim = t;
              victimUnit = u;
              return;
            }
          }
          return;
        }
        if (this.pointToSegmentDist(t.x, t.y, a.x, a.y, b.x, b.y) <= t.radius + 12) {
          victim = t;
        }
      });

      if (victim) {
        a.snapped = true;
        b.snapped = true;
        a.life = 0;
        b.life = 0;
        const vx = victimUnit ? victimUnit.x : victim.x;
        const vy = victimUnit ? victimUnit.y : victim.y;
        this.spawnRingFx(vx, vy, 14, 115, '#fb923c');
        this.fx.push({ type: 'arc', x1: a.x, y1: a.y, x2: vx, y2: vy, color: '#fb923c', life: 0.24, maxLife: 0.24 });
        this.fx.push({ type: 'arc', x1: b.x, y1: b.y, x2: vx, y2: vy, color: '#fb923c', life: 0.24, maxLife: 0.24 });
        if (victimUnit) this.damageSmolUnit(victim, victimUnit, a.dmg * 1.15, owner, a.ownerName);
        else this.damageTank(victim, a.dmg * 1.15, owner, a.ownerName);
        this.applyTankSlow(victim, 0.35, 1.85);
        // Drop 2 snapping caltrops right around the tripped victim!
        for (const sign of [-1, 1]) {
          const ang = Math.atan2(b.y - a.y, b.x - a.x) + sign * (Math.PI * 0.5);
          this.projectiles.push({
            id: NEXT_ID++,
            kind: 'caltropTrap',
            ownerId: a.ownerId,
            ownerName: a.ownerName,
            team: a.team,
            color: a.color,
            accent: '#fb923c',
            x: vx + Math.cos(ang) * 26,
            y: vy + Math.sin(ang) * 26,
            vx: Math.cos(ang) * 140,
            vy: Math.sin(ang) * 140,
            angle: ang,
            radius: 11,
            hp: a.maxHp * 0.75,
            maxHp: a.maxHp * 0.75,
            dmg: a.dmg * 0.55,
            kbPower: 0.6,
            life: 6.5,
            maxLife: 6.5,
            alpha: 1,
            age: 0,
          });
        }
      }
    }
  }

  growGluttonBullet(p) {
    if (!p || p.hp <= 0 || p.life <= 0) return;
    const aB = p.amalgamBonus || 0;
    const maxStacks = 10 + aB;
    if ((p.gluttonStacks || 0) >= maxStacks) return;
    p.gluttonStacks = (p.gluttonStacks || 0) + 1;
    p.radius = Math.min(58, p.radius * 1.15);
    p.dmg *= 1.24 + aB * 0.03;
    const bonusHp = (p.maxHp || 12) * 0.38;
    p.maxHp = (p.maxHp || 12) * (1.24 + aB * 0.03);
    p.hp = Math.min(p.maxHp, p.hp + bonusHp);
    p.life = Math.min(p.maxLife + 1.8, p.life + 0.45);
    this.spawnRingFx(p.x, p.y, p.radius * 0.55, p.radius * 2.0, p.accent || '#fb7185');
  }

  updateTricksterControls(tank, dt) {
    if (!tank || !tank.alive) return;
    if (tank._trickReleaseCd > 0) tank._trickReleaseCd = Math.max(0, tank._trickReleaseCd - dt);
    const isHuman = tank.isPlayer || tank.isRemotePlayer;
    let wantRelease = !!(tank.input && tank.input.repel);
    // Smart bots automatically unleash Volley-Hold walls & Orbital Halos when stocked up near an enemy!
    if (!isHuman && !(tank._trickReleaseCd > 0)) {
      let stocked = 0;
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        if (pr.ownerId !== tank.id || pr.hp <= 0 || pr.life <= 0) continue;
        if ((pr.kind === 'stallBullet' && pr.stallMode === 'hold' && pr.stallPhase === 'hover') ||
            (pr.kind === 'helixBullet' && pr.helixMode === 'halo' && !pr.haloReleased && pr.age > 0.65)) {
          stocked++;
        }
      }
      if (stocked >= 6 && tank.input?.fire) wantRelease = true;
    }
    if (!wantRelease || (tank._trickReleaseCd > 0)) return;

    const aimX = tank.input?.aimX ?? (tank.x + Math.cos(tank.angle) * 400);
    const aimY = tank.input?.aimY ?? (tank.y + Math.sin(tank.angle) * 400);
    let released = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.ownerId !== tank.id || p.hp <= 0 || p.life <= 0) continue;
      if (p.kind === 'stallBullet' && p.stallMode === 'hold' && p.stallPhase !== 'snapped') {
        const sB = p.stallBonus || 0;
        const ang = Math.atan2(aimY - p.y, aimX - p.x);
        const snapSpd = (p.cruiseSpd || 460) * 2.85 * (1 + sB * 0.14);
        p.stallPhase = 'snapped';
        p.angle = ang;
        p.vx = Math.cos(ang) * snapSpd;
        p.vy = Math.sin(ang) * snapSpd;
        p.dmg *= 1.40 * (1 + sB * 0.14);
        p.life = Math.min(p.life, 1.75);
        this.spawnRingFx(p.x, p.y, p.radius * 0.45, p.radius * 2.0, p.accent || '#facc15');
        released++;
      } else if (p.kind === 'helixBullet' && p.helixMode === 'halo' && !p.haloReleased) {
        const hB = p.helixBonus || 0;
        const ang = Math.atan2(aimY - p.y, aimX - p.x) + (Math.random() - 0.5) * 0.08;
        const flingSpd = (p.cruiseSpd || 480) * 2.45 * (1 + hB * 0.10);
        p.haloReleased = true;
        p.angle = ang;
        p.vx = Math.cos(ang) * flingSpd;
        p.vy = Math.sin(ang) * flingSpd;
        p.dmg *= 1.35 * (1 + hB * 0.12);
        p.life = 2.10;
        p.maxLife = 2.10;
        this.spawnRingFx(p.x, p.y, p.radius * 0.45, p.radius * 1.9, p.accent || '#e879f9');
        released++;
      }
    }
    if (released > 0) {
      tank._trickReleaseCd = isHuman ? 0.20 : 1.25;
      if (tank === this.player) sfx.playShot('railSlug', 0.075);
    }
  }

  updateTricksterLinks(dt, ownerMap) {
    // 1. Amalgam Bullet Merging (friendly merge/glutton bullets magnetically pull & fuse on contact!)
    const mergeByOwner = new Map();
    const bolas = [];
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.kind !== 'amalgamBullet' || p.hp <= 0 || p.life <= 0) continue;
      if (p.amalgamMode === 'bola') {
        bolas.push(p);
      } else {
        let arr = mergeByOwner.get(p.ownerId);
        if (!arr) { arr = []; mergeByOwner.set(p.ownerId, arr); }
        arr.push(p);
      }
    }

    for (const list of mergeByOwner.values()) {
      const n = list.length;
      if (n < 2) continue;
      for (let i = 0; i < n; i++) {
        const a = list[i];
        if (a.hp <= 0 || a.life <= 0) continue;
        for (let j = i + 1; j < n; j++) {
          const b = list[j];
          if (b.hp <= 0 || b.life <= 0) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          const aB = Math.max(a.amalgamBonus || 0, b.amalgamBonus || 0);
          const touchR = a.radius + b.radius + 9 + aB * 1.5;
          const maxM = Math.max(a.maxMerges || 5, b.maxMerges || 5);
          const totalM = (a.mergeCount || 0) + (b.mergeCount || 0) + 1;
          if (totalM > maxM) continue;
          const pullR = 155 + aB * 24;
          if (d2 <= touchR * touchR && a.age >= 0.05 && b.age >= 0.05) {
            // FUSE b into a (preserving 95%+ dmg & 100% HP!)
            const wA = a.radius * a.radius;
            const wB = b.radius * b.radius;
            const wSum = wA + wB || 1;
            a.x = (a.x * wA + b.x * wB) / wSum;
            a.y = (a.y * wA + b.y * wB) / wSum;
            a.vx = (a.vx * wA + b.vx * wB) / wSum * 1.05;
            a.vy = (a.vy * wA + b.vy * wB) / wSum * 1.05;
            a.radius = Math.min(56, Math.hypot(a.radius, b.radius) * 0.97);
            a.dmg += b.dmg * (0.95 + aB * 0.08);
            a.hp += b.hp;
            a.maxHp += b.maxHp;
            a.kbPower = Math.min(2.8, (a.kbPower || 0.5) + (b.kbPower || 0.5) * 0.60);
            a.life = Math.min(a.maxLife + 1.6, Math.max(a.life, b.life) + 0.38);
            a.mergeCount = totalM;
            a.gluttonStacks = Math.min(10 + aB, (a.gluttonStacks || 0) + (b.gluttonStacks || 0));
            b.hp = 0;
            b.life = 0;
            b._caught = true;
            this.spawnRingFx(a.x, a.y, a.radius * 0.55, a.radius * 2.1, a.accent || '#f472b6');
          } else if (d2 < pullR * pullR && d2 > 9) {
            // Magnetic convergence pull so converging streams weld cleanly!
            const d = Math.sqrt(d2);
            const pull = (1 - d / pullR) * (460 * (1 + aB * 0.22)) * dt;
            const nx = dx / d;
            const ny = dy / d;
            a.vx += nx * pull;
            a.vy += ny * pull;
            b.vx -= nx * pull;
            b.vy -= ny * pull;
          }
        }
      }
    }

    // 2. Spinning Bola Tether Pairs (spring-linked twin balls + high-power slicing energy wire!)
    for (let i = 0; i < bolas.length; i++) {
      const a = bolas[i];
      const b = a._partner;
      if (!b || b.hp <= 0 || b.life <= 0 || a.id > b.id) continue;
      const aB = Math.max(a.amalgamBonus || 0, b.amalgamBonus || 0);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const targetSpan = (a.bolaSpan || 88) + aB * 14;
      // Spring-enforce tether length & maintain crisp rotary whip spin
      const err = dist - targetSpan;
      const corr = err * 0.42;
      a.x += nx * corr;
      a.y += ny * corr;
      b.x -= nx * corr;
      b.y -= ny * corr;
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const radVel = relVx * nx + relVy * ny;
      a.vx += nx * radVel * 0.45;
      a.vy += ny * radVel * 0.45;
      b.vx -= nx * radVel * 0.45;
      b.vy -= ny * radVel * 0.45;
      // Tangential spin sustain
      const spinDir = a.bolaSpinDir || 1;
      const tx = -ny * spinDir;
      const ty = nx * spinDir;
      const curSpin = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
      const wantSpin = 470 + aB * 35;
      const spinBoost = clamp((wantSpin - curSpin) * 4.5, -260, 260) * dt;
      a.vx -= tx * spinBoost * 0.5;
      a.vy -= ty * spinBoost * 0.5;
      b.vx += tx * spinBoost * 0.5;
      b.vy += ty * spinBoost * 0.5;

      // Slicing energy wire damage along segment a <-> b!
      const owner = ownerMap.get(a.ownerId) || null;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const halfSpan = dist * 0.5 + 26;
      const sliceDps = (a.dmg + b.dmg) * 3.4 * (1 + aB * 0.18);

      this.forEachNear('tanks', mx, my, halfSpan + 60, (t) => {
        if (!t.alive || t.id === a.ownerId || (a.team && t.team === a.team)) return;
        if (this.pointToSegmentDist(t.x, t.y, a.x, a.y, b.x, b.y) <= t.radius + 10) {
          this.damageTank(t, sliceDps * dt, owner, a.ownerName);
        }
      });
      this.forEachNear('polys', mx, my, halfSpan + 60, (poly) => {
        if (poly.hp <= 0 || poly.alpha < 0.25) return;
        if (this.pointToSegmentDist(poly.x, poly.y, a.x, a.y, b.x, b.y) <= poly.radius + 10) {
          this.damagePolygon(poly, sliceDps * 1.25 * dt, owner);
        }
      });
    }
  }

  spawnRingFx(x, y, r0, r1, color) {
    if (this.fx.length >= MAX_FX || !this.isNearCamera(x, y, 300)) return;
    this.fx.push({ type: 'ring', x, y, r0, r1, color, life: 0.28, maxLife: 0.28 });
  }

  spawnBulletParticles(proj) {
    if (!proj || proj._caught) return;
    if (this.particles.length >= MAX_PARTICLES || !this.isNearCamera(proj.x, proj.y, 260)) return;

    const count = 3 + Math.floor(Math.random() * 4);
    const baseR = clamp(proj.radius * 0.28, 2.1, 4.4);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 95;
      const maxLife = 0.18 + Math.random() * 0.16;
      this.particles.push({
        x: proj.x + Math.cos(a) * proj.radius * 0.28,
        y: proj.y + Math.sin(a) * proj.radius * 0.28,
        vx: Math.cos(a) * spd + proj.vx * 0.16,
        vy: Math.sin(a) * spd + proj.vy * 0.16,
        radius: baseR * (0.72 + Math.random() * 0.52),
        color: proj.color || COLORS.player,
        life: maxLife,
        maxLife,
      });
    }
  }

  spawnRevivedDrone(ownerTank, kind, x, y, angle = 0) {
    const def = TANKS[ownerTank.classId] || TANKS.tank;
    const spNecro = this.getSpecialLevel(ownerTank, 'necroCap');
    const cap = (def.maxDrones || 24) + ownerTank.stats.reload * 2 + spNecro * 4;
    const owned = this._droneCounts.get(ownerTank.id) || 0;
    if (owned >= cap) return;
    this._droneCounts.set(ownerTank.id, owned + 1);

    const isTri = kind === 'triDrone';
    const isPenta = kind === 'pentaDrone';
    const isOcta = kind === 'octaDrone';
    const radius = isOcta ? 26 : isPenta ? 23 : isTri ? 17 : 15;
    const hpBase = isOcta ? 112 : isPenta ? 78 : isTri ? 34 : 26;
    const hpScale = isOcta ? 28 : isPenta ? 22 : isTri ? 14 : 12;
    const dmgBase = isOcta ? 30 : isPenta ? 24 : isTri ? 19 : 14;
    const dmgScale = isOcta ? 8.5 : isPenta ? 7.5 : isTri ? 6.2 : 5;
    const hpMult = 1 + spNecro * 0.16;
    const col = ownerTank === this.player
      ? (isOcta ? COLORS.octaDrone : isPenta ? COLORS.pentaDrone : isTri ? COLORS.triDrone : COLORS.necroSquare)
      : ownerTank.color;

    this.projectiles.push({
      id: NEXT_ID++,
      kind,
      ownerId: ownerTank.id,
      ownerName: ownerTank.name,
      team: ownerTank.team,
      color: col,
      x,
      y,
      vx: 0,
      vy: 0,
      angle,
      radius,
      hp: (hpBase + ownerTank.stats.bulletPen * hpScale) * hpMult,
      maxHp: (hpBase + ownerTank.stats.bulletPen * hpScale) * hpMult,
      dmg: dmgBase + ownerTank.stats.bulletDmg * dmgScale,
      kbPower: (isOcta ? 1.45 : isPenta ? 1.2 : 0.9) * (0.45 + (ownerTank.stats.knockback || 0) * 0.32),
      life: 999,
      maxLife: 999,
      alpha: 1,
      age: 0,
    });
  }

  getDropLifetime(xpValue, { isCannon = false, shiny = false, dim = 2 } = {}) {
    const v = Math.max(1, xpValue || 1);
    // Base 5.0s for small low-value Square shards (~2-3 XP), smoothly lasting much longer for valuable drops!
    let life = 5.0 + Math.max(0, Math.log10(v / 2.5)) * 4.4;
    if (isCannon) life += 2.5;
    if (shiny) life += 2.5;
    if (dim >= 3) life += (dim - 2) * 2.0;
    return clamp(Math.round(life * 10) / 10, 5.0, 28.0);
  }

  trimExcessShards() {
    while (this.shards.length > MAX_SHARDS) {
      // Evict the lowest-value non-cannon shard first so valuable drops & launched cannons are preserved!
      let dropIdx = -1;
      let lowestScore = Infinity;
      for (let i = 0; i < this.shards.length; i++) {
        const s = this.shards[i];
        const score = (s.xp || 1) + (s.kind === 'cannon' ? 50000 : 0) + (s.shiny ? 20000 : 0) + ((s.dim || 2) >= 3 ? 40000 : 0);
        if (score < lowestScore) {
          lowestScore = score;
          dropIdx = i;
        }
      }
      this.shards.splice(dropIdx >= 0 ? dropIdx : 0, 1);
    }
  }

  spawnBrokenShards(poly) {
    const count = 3 + Math.floor(Math.random() * 4); // Strictly 3 to 6 random broken pieces!
    const totalXp = Math.max(count, Math.round(poly.xp || 1));

    // Random uneven size weights so some pieces are chunky slabs and others are rough splinters
    const weights = [];
    let wSum = 0;
    for (let i = 0; i < count; i++) {
      const w = 0.62 + Math.random() * 0.95;
      weights.push(w);
      wSum += w;
    }

    // Split poly.xp proportionally across the 3-6 pieces (exact sum === totalXp, min 1 XP per piece!)
    const xpParts = [];
    let assigned = 0;
    for (let i = 0; i < count; i++) {
      if (i === count - 1) {
        xpParts.push(Math.max(1, totalXp - assigned));
      } else {
        const share = Math.max(1, Math.round((weights[i] / wSum) * totalXp));
        const maxAllowed = Math.max(1, totalXp - assigned - (count - 1 - i));
        const val = Math.min(share, maxAllowed);
        xpParts.push(val);
        assigned += val;
      }
    }

    const baseAng0 = (poly.angle || 0) + Math.random() * Math.PI * 2;
    const dim = poly.dim || 2;
    const shiny = !!poly.shiny;

    for (let i = 0; i < count; i++) {
      const frac = weights[i] / (wSum / count); // ~0.65..1.45
      const r = clamp(poly.radius * (0.31 + frac * 0.14), 7.5, 29);

      // Build an irregular, jagged, poorly broken-off polygon silhouette (5-8 asymmetric vertices + chipped notches!)
      const nVerts = 5 + Math.floor(Math.random() * 4);
      const steps = [];
      let sSum = 0;
      for (let k = 0; k < nVerts; k++) {
        const st = 0.45 + Math.random() * 1.15;
        steps.push(st);
        sSum += st;
      }

      const stretchX = 1.12 + Math.random() * 0.56;
      const stretchY = 0.56 + Math.random() * 0.38;
      const chipIdxA = Math.floor(Math.random() * nVerts);
      const chipIdxB = (chipIdxA + 2) % nVerts;
      const sharpIdx = (chipIdxA + 1) % nVerts;

      const verts = [];
      let accA = 0;
      let notchPt = null;
      for (let k = 0; k < nVerts; k++) {
        const ang = (accA / sSum) * Math.PI * 2;
        accA += steps[k];
        let radMult;
        if (k === chipIdxA) {
          radMult = 0.36 + Math.random() * 0.24; // deep jagged broken bite/notch!
        } else if (k === chipIdxB && nVerts >= 6) {
          radMult = 0.48 + Math.random() * 0.24; // secondary chipped edge
        } else if (k === sharpIdx) {
          radMult = 1.14 + Math.random() * 0.30; // sharp jagged splinter point!
        } else {
          radMult = 0.78 + Math.random() * 0.44;
        }
        const vx = Math.cos(ang) * r * radMult * stretchX;
        const vy = Math.sin(ang) * r * radMult * stretchY;
        verts.push({ x: vx, y: vy });
        if (k === chipIdxA) notchPt = [vx, vy];
      }

      // Internal jagged fracture crack line radiating from the chipped notch
      const crack = notchPt
        ? [
            notchPt,
            [notchPt[0] * 0.35 + (Math.random() - 0.5) * r * 0.28, notchPt[1] * 0.35 + (Math.random() - 0.5) * r * 0.28],
            [-notchPt[0] * 0.18 + (Math.random() - 0.5) * r * 0.32, -notchPt[1] * 0.18 + (Math.random() - 0.5) * r * 0.32],
          ]
        : null;

      const dirA = baseAng0 + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.72;
      const spawnDist = poly.radius * (0.24 + Math.random() * 0.42);
      const burstSpd = (90 + Math.random() * 145) * (poly.radius >= 50 ? 1.25 : 1.0);
      const col = dim === 4 && i % 2 === 0 ? '#7c3aed' : poly.color;
      // More valuable shapes & bigger XP shards stay on the ground longer before despawning!
      const shardLife = this.getDropLifetime(Math.max(xpParts[i], totalXp * 0.25), { shiny, dim });

      this.shards.push({
        id: NEXT_ID++,
        kind: 'shard',
        x: clamp(poly.x + Math.cos(dirA) * spawnDist, r + 8, this.arenaW - r - 8),
        y: clamp(poly.y + Math.sin(dirA) * spawnDist, r + 8, this.arenaH - r - 8),
        vx: Math.cos(dirA) * burstSpd + (poly.vx || 0) * 0.35,
        vy: Math.sin(dirA) * burstSpd + (poly.vy || 0) * 0.35,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 5.2),
        radius: r,
        xp: xpParts[i],
        color: col,
        shiny,
        dim,
        verts,
        crack,
        phase: Math.random() * Math.PI * 2,
        pickupDelay: 0.22,
        life: shardLife,
        maxLife: shardLife,
        collected: false,
      });
    }

    this.trimExcessShards();
  }

  spawnTankCannonDrops(victim, totalXp) {
    const def = TANKS[victim.classId] || TANKS.tank;
    const activeBarrels = (def.barrels || []).filter((br) => !br.decorative);
    const rawBarrels = activeBarrels.length > 0 ? activeBarrels : (def.barrels || []);
    const pieces = [];

    if (rawBarrels.length > 0) {
      // Launch up to 12 of the dying tank's actual cannons flying off radially!
      const maxDrops = Math.min(rawBarrels.length, 12);
      const step = rawBarrels.length / maxDrops;
      for (let i = 0; i < maxDrops; i++) {
        const br = rawBarrels[Math.floor(i * step)];
        const worldAng = victim.angle + (br.angle || 0);
        const cosA = Math.cos(worldAng);
        const sinA = Math.sin(worldAng);
        const offX = ((br.offsetX || 0) + (br.length || 1.85) * 0.55) * victim.radius;
        const offY = (br.offsetY || 0) * victim.radius;
        pieces.push({
          x: victim.x + cosA * offX - sinA * offY,
          y: victim.y + sinA * offX + cosA * offY,
          worldAng,
          cannonShape: br.shape || 'normal',
          cannonLen: clamp((br.length || 1.85) * victim.radius, 18, 68),
          cannonWid: clamp((br.width || 0.84) * victim.radius, 11, 40),
          accent: br.accent || null,
        });
      }
    } else if (def.turrets && def.turrets.length > 0) {
      // Auto-turret tanks launch their turret cannons!
      const maxDrops = Math.min(def.turrets.length, 8);
      for (let i = 0; i < maxDrops; i++) {
        const tur = def.turrets[i];
        const worldAng = victim.angle + (tur.offsetAngle || 0);
        const dist = (tur.offsetR || 0.7) * victim.radius;
        pieces.push({
          x: victim.x + Math.cos(worldAng) * dist,
          y: victim.y + Math.sin(worldAng) * dist,
          worldAng,
          cannonShape: 'normal',
          cannonLen: clamp(victim.radius * 1.15, 20, 46),
          cannonWid: clamp(victim.radius * 0.48, 11, 24),
          accent: null,
        });
      }
    } else {
      // Barrel-less melee/Smasher hulls shatter & launch 4 armored hull plates for their kill XP!
      for (let i = 0; i < 4; i++) {
        const worldAng = victim.angle + (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        pieces.push({
          x: victim.x + Math.cos(worldAng) * victim.radius * 0.7,
          y: victim.y + Math.sin(worldAng) * victim.radius * 0.7,
          worldAng,
          cannonShape: 'plate',
          cannonLen: clamp(victim.radius * 1.15, 20, 48),
          cannonWid: clamp(victim.radius * 0.62, 13, 28),
          accent: null,
        });
      }
    }

    const count = pieces.length;
    const total = Math.max(count, Math.round(totalXp || 120));
    const baseXp = Math.floor(total / count);
    const remXp = total - baseXp * count;

    for (let i = 0; i < count; i++) {
      const pc = pieces[i];
      const scatter = (Math.random() - 0.5) * 0.42;
      const launchAng = pc.worldAng + scatter;
      const launchSpd = 175 + Math.random() * 145;
      const r = clamp(Math.max(pc.cannonLen, pc.cannonWid) * 0.36, 12, 28);
      const xpVal = baseXp + (i < remXp ? 1 : 0);
      const cannonLife = this.getDropLifetime(Math.max(xpVal, total * 0.22), { isCannon: true, shiny: !!victim.isBoss });
      this.shards.push({
        id: NEXT_ID++,
        kind: 'cannon',
        cannonShape: pc.cannonShape,
        cannonLen: pc.cannonLen,
        cannonWid: pc.cannonWid,
        accent: pc.accent,
        barrelColor: victim.barrelColor || null,
        x: clamp(pc.x, r + 10, this.arenaW - r - 10),
        y: clamp(pc.y, r + 10, this.arenaH - r - 10),
        vx: Math.cos(launchAng) * launchSpd + (victim.vx || 0) * 0.32,
        vy: Math.sin(launchAng) * launchSpd + (victim.vy || 0) * 0.32,
        angle: pc.worldAng,
        vAngle: (Math.random() < 0.5 ? -1 : 1) * (4.4 + Math.random() * 5.2),
        radius: r,
        xp: xpVal,
        color: victim.barrelColor || COLORS.barrel,
        shiny: !!victim.isBoss,
        dim: 2,
        verts: null,
        crack: null,
        phase: Math.random() * Math.PI * 2,
        pickupDelay: 0.28,
        life: cannonLife,
        maxLife: cannonLife,
        collected: false,
      });
    }
    this.trimExcessShards();
  }

  // ==================== DAMAGE & DEATH ====================
  damagePolygon(poly, amount, attackerTank) {
    if (poly.hp <= 0) return;
    const hitAmt = (attackerTank === this.player && this.admin.oneShot) ? Math.max(amount, poly.maxHp + 1) : amount;
    poly.hp -= hitAmt;
    poly.hitFlash = 0.08;
    if (attackerTank && attackerTank.alive) {
      attackerTank.damageDealt = (attackerTank.damageDealt || 0) + hitAmt;
    }
    if (poly.hp <= 0) {
      this.spawnRingFx(poly.x, poly.y, poly.radius * 0.7, poly.radius * (poly.dim >= 3 ? 2.6 : 1.9), poly.color);
      // Split broken block into 3–6 jagged collectible XP pieces!
      this.spawnBrokenShards(poly);

      // Celebratory micro-shard burst when shattering a rare 3D or 4D shape!
      if (poly.dim >= 3) {
        const count = poly.dim === 4 ? 22 : 14;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 85 + Math.random() * 190;
          const maxLife = 0.35 + Math.random() * 0.25;
          this.particles.push({
            x: poly.x + Math.cos(a) * poly.radius * 0.4,
            y: poly.y + Math.sin(a) * poly.radius * 0.4,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: 3.6 + Math.random() * 3.0,
            color: poly.dim === 4 && i % 2 === 0 ? '#a855f7' : poly.color,
            life: maxLife,
            maxLife,
          });
        }
      }
      if (attackerTank && attackerTank.alive) {
        attackerTank.shapesDestroyed = (attackerTank.shapesDestroyed || 0) + 1;
        if (attackerTank === this.player) {
          sfx.playPop(poly.radius >= 45);
          if (this.onProgressionEvent) {
            this.onProgressionEvent('shape', { polyType: poly.type, shiny: !!poly.shiny, dim: poly.dim || 2 });
          }
          if (poly.dim === 4) {
            this.pushToast(`YOU SHATTERED A 4D TESSERACT! Grab the pieces (+${poly.xp.toLocaleString()} XP)!`, 'is-apex');
          } else if (poly.dim === 3) {
            this.pushToast(`Shattered a rare ${poly.label}! Grab the pieces (+${poly.xp.toLocaleString()} XP)!`, 'is-apex');
          }
        }

        // Strict shape revival rules:
        // - Necromancer / Lich Lord ('square'): Squares ONLY (cannot revive triangles!)
        // - Abovemancer / Trimancer ('triangle'): Triangles & Crashers ONLY (NOT Squares!)
        // - Ascendmancer ('octagon'): Octagons & 3D Octagons ONLY!
        // - Allmancer ('everything'): Revives EVERY polygon shape!
        const def = TANKS[attackerTank.classId];
        const mode = def?.necroConvert;
        if (mode) {
          const isSq = poly.type === 'square' || poly.type === 'green_square' || poly.type === 'cube3d' || poly.type === 'shiny_cube3d';
          const isTri = poly.type === 'triangle' || poly.type === 'green_triangle' || poly.type === 'crasher' || poly.type === 'big_crasher' || poly.type === 'shiny_crasher' || poly.type === 'shiny_big_crasher' || poly.type === 'tetra3d' || poly.type === 'shiny_tetra3d';
          const isPent = poly.type === 'pentagon' || poly.type === 'green_pentagon' || poly.type === 'alpha_pentagon' || poly.type === 'shiny_alpha_pentagon';
          const isOcta = poly.type === 'octagon' || poly.type === 'shiny_octagon' || poly.type === 'octa3d' || poly.type === 'shiny_octa3d';

          if (mode === 'square' && isSq) {
            this.spawnRevivedDrone(attackerTank, 'necroDrone', poly.x, poly.y, poly.angle);
          } else if (mode === 'triangle' && isTri) {
            this.spawnRevivedDrone(attackerTank, 'triDrone', poly.x, poly.y, poly.angle);
          } else if (mode === 'octagon' && isOcta) {
            this.spawnRevivedDrone(attackerTank, 'octaDrone', poly.x, poly.y, poly.angle);
          } else if (mode === 'everything') {
            if (isSq) this.spawnRevivedDrone(attackerTank, 'necroDrone', poly.x, poly.y, poly.angle);
            else if (isTri) this.spawnRevivedDrone(attackerTank, 'triDrone', poly.x, poly.y, poly.angle);
            else if (isPent) this.spawnRevivedDrone(attackerTank, 'pentaDrone', poly.x, poly.y, poly.angle);
            else this.spawnRevivedDrone(attackerTank, 'octaDrone', poly.x, poly.y, poly.angle);
          }
        }
      }
    }
  }

  // ==================== SCAVENGER VACUUM & COLORED MULTI-PART STOMACH ====================
  getPolygonStomachSize(poly) {
    if (!poly) return 3;
    return POLYGON_STOMACH_SIZE[poly.type] || Math.max(3, Math.round((poly.radius || 18) * 0.22));
  }

  getStomachUsed(tank) {
    if (!tank || !tank.stomach || !tank.stomach.length) return 0;
    let sum = 0;
    for (let i = 0; i < tank.stomach.length; i++) sum += tank.stomach[i].size;
    return sum;
  }

  getScavengerEatSlots(tank) {
    const def = TANKS[tank?.classId];
    const extra = def?.scavCfg?.extraEatSlots || 0;
    return 3 + extra + this.getSpecialLevel(tank, 'eatCount');
  }

  spawnScavengerHomingOrb(tank, ox, oy, backAng, big = false, lvScale = 1, cfg = {}) {
    const boost = cfg.homingBoost || 1.0;
    const count = cfg.homingCount || 1;
    // Cap permanent homing orbs per Scavenger at 16 (removing oldest if over cap)
    const owned = this.projectiles.filter((pr) => pr.ownerId === tank.id && pr.kind === 'scavHoming' && pr.hp > 0 && pr.life > 0);
    while (owned.length > 0 && owned.length + count > 16) {
      const oldest = owned.shift();
      if (oldest) { oldest.life = 0; oldest.hp = 0; }
    }
    for (let k = 0; k < count; k++) {
      const spreadA = count === 1 ? 0 : ((k / (count - 1)) * 2 - 1) * 0.34;
      const ang = backAng + spreadA;
      const spd = (big ? 470 : 515) * (0.85 + 0.15 * boost);
      const radius = big ? 12.2 : 9.6;
      const dmg = (big ? 30 : 21) * lvScale * boost;
      const penHp = (big ? 34 : 24) * lvScale * boost;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'scavHoming',
        scavSource: big ? 'big_crasher' : 'crasher',
        ownerId: tank.id,
        ownerName: tank.name,
        team: tank.team,
        color: '#f177dd',
        accent: '#fbcfe8',
        x: ox + Math.cos(ang) * 8,
        y: oy + Math.sin(ang) * 8,
        vx: Math.cos(ang) * spd + (tank.vx || 0) * 0.14,
        vy: Math.sin(ang) * spd + (tank.vy || 0) * 0.14,
        angle: ang,
        cruiseSpd: spd,
        radius,
        hp: penHp,
        maxHp: penHp,
        dmg,
        kbPower: 1.05,
        life: 999999,
        maxLife: 999999,
        orbitPhase: Math.random() * Math.PI * 2,
        alpha: 1,
        age: 0,
      });
    }
  }

  fireScavengerBackBullet(tank, entry, stagedNormal = false) {
    if (!tank) return;
    const def = TANKS[tank.classId] || TANKS.scavenger;
    const cfg = def.scavCfg || {};
    const backAng = tank.angle + Math.PI;
    const ox = tank.x + Math.cos(backAng) * (tank.radius * 1.42);
    const oy = tank.y + Math.sin(backAng) * (tank.radius * 1.42);
    const tp = entry.type || 'square';
    const eatLv = tank.stats.eatSpeed || 0;
    const lvScale = 1 + Math.min(tank.level || 20, 65) * 0.022 + eatLv * 0.09;
    const rearCount = Math.max(1, cfg.rearBarrels || 1);
    const rearSpread = cfg.rearSpread || 0.16;

    if (tank.barrelRecoil && tank.barrelRecoil.length > 0) {
      tank.barrelRecoil[0] = 1;
    }

    // Case 1: Eaten Enemy Bullet -> shoot an IDENTICAL copy straight out Scavenger's back!
    if (entry.isBullet && entry.bulletData) {
      const bd = entry.bulletData;
      const refMult = cfg.bulletReflectMult || 1.0;
      const spd = bd.spd * (1 + (refMult - 1) * 0.45);
      const dmg = bd.dmg * refMult;
      const penHp = bd.hp * refMult;
      const maxPenHp = Math.max(penHp, (bd.maxHp || bd.hp) * refMult);
      this.spawnRingFx(ox, oy, bd.radius * 0.45, bd.radius * 1.85, bd.bulletColor || tank.color);
      if (tank === this.player) sfx.playShot(bd.radius >= 16 ? 'heavy' : 'bullet', 0.055);

      // Fire identical reflected bullet (or twin/triple for Recycler/Ouroboros!)
      const copies = rearCount > 1 ? Math.min(rearCount, 2) : 1;
      for (let i = 0; i < copies; i++) {
        const fan = copies === 1 ? 0 : ((i / (copies - 1)) * 2 - 1) * (rearSpread * 0.65);
        const ang = backAng + fan;
        const perpX = -Math.sin(backAng);
        const perpY = Math.cos(backAng);
        const latOff = copies === 1 ? 0 : ((i / (copies - 1)) * 2 - 1) * tank.radius * 0.34;
        this.projectiles.push({
          id: NEXT_ID++,
          kind: bd.kind || 'bullet',
          scavReflected: true,
          ownerId: tank.id,
          ownerName: tank.name,
          team: tank.team,
          color: tank.color,
          accent: bd.accent || null,
          x: ox + perpX * latOff,
          y: oy + perpY * latOff,
          vx: Math.cos(ang) * spd + (tank.vx || 0) * 0.14,
          vy: Math.sin(ang) * spd + (tank.vy || 0) * 0.14,
          angle: ang,
          cruiseSpd: spd,
          radius: bd.radius,
          hp: penHp,
          maxHp: maxPenHp,
          dmg,
          kbPower: bd.kbPower || 1.0,
          life: bd.life || 2.25,
          maxLife: bd.life || 2.25,
          splitDelay: bd.splitDelay || 2.0,
          splitCount: bd.splitCount || 2,
          clusterCount: bd.clusterCount || 6,
          chainCount: bd.chainCount || 2,
          chainRange: bd.chainRange || 115,
          hitCooldowns: bd.kind === 'railSlug' || bd.kind === 'boomerang' ? new Map() : null,
          alpha: 1,
          age: 0,
        });
      }
      return;
    }

    // Case 2: Crashers & Shiny Crashers -> permanent cursor-guided homing orb(s) (hitting enemies & blocks)!
    if (!stagedNormal && (tp === 'crasher' || tp === 'big_crasher' || tp === 'shiny_crasher' || tp === 'shiny_big_crasher')) {
      const big = tp === 'big_crasher' || tp === 'shiny_big_crasher';
      this.spawnRingFx(ox, oy, 8, 22, tp.startsWith('shiny_') ? '#89ff69' : '#f177dd');
      if (tank === this.player) sfx.playShot('bullet', 0.055);
      this.spawnScavengerHomingOrb(tank, ox, oy, backAng, big, lvScale, cfg);
      return;
    }

    // Case 3: Staged normal bullets for squares (2), triangles (3), normal pentagons/hexagons/octagons (4), OR mega heavy bullet for Alphas/3D/4D!
    let radius = 10.5 * (cfg.bulletSizeMult || 1);
    let spd = 485;
    let dmg = 16.5 * lvScale * (cfg.bulletDmgMult || 1);
    let penHp = 19 * lvScale * (cfg.bulletDmgMult || 1);
    let life = 2.25;
    let kbPower = 0.48 * (cfg.bulletKbMult || 1);

    if (stagedNormal) {
      const shinyBoost = (POLYGON_DEFS[tp]?.shiny) ? 1.45 : 1.0;
      dmg *= shinyBoost;
      penHp *= shinyBoost;
    } else {
      // Larger octagons / Alpha Pentagons / 3D & 4D shapes (and radiant Shiny versions!) -> colossal ultra-strong bullets!
      const isShinyMega = !!POLYGON_DEFS[tp]?.shiny;
      const baseMega = (tp === 'tesseract4d' || tp === 'shiny_tesseract4d')
        ? 2.1
        : (tp === 'octa3d' || tp === 'tetra3d' || tp === 'cube3d' || tp === 'shiny_octa3d' || tp === 'shiny_tetra3d' || tp === 'shiny_cube3d')
        ? 1.55
        : 1.30;
      const megaBoost = baseMega * (isShinyMega ? 1.25 : 1.0);
      radius = clamp(25.5 * ((tp === 'tesseract4d' || tp === 'shiny_tesseract4d') ? 1.18 : 1.0) * (cfg.bulletSizeMult || 1), 24, 34);
      spd = 395;
      dmg = 78 * lvScale * megaBoost * (cfg.bulletDmgMult || 1);
      penHp = 104 * lvScale * megaBoost * (cfg.bulletDmgMult || 1);
      life = 3.1;
      kbPower = 1.85 * (cfg.bulletKbMult || 1);
    }

    this.spawnRingFx(ox, oy, radius * 0.45, radius * 1.85, entry.color || tank.color);
    if (tank === this.player) {
      sfx.playShot(radius >= 18 ? 'heavy' : 'bullet', 0.055);
    }

    for (let i = 0; i < rearCount; i++) {
      const fan = rearCount === 1 ? 0 : ((i / (rearCount - 1)) * 2 - 1) * rearSpread;
      const ang = backAng + fan;
      const perpX = -Math.sin(backAng);
      const perpY = Math.cos(backAng);
      const latOff = rearCount === 1 ? 0 : ((i / (rearCount - 1)) * 2 - 1) * tank.radius * 0.34;
      this.projectiles.push({
        id: NEXT_ID++,
        kind: 'bullet',
        scavSource: tp,
        ownerId: tank.id,
        ownerName: tank.name,
        team: tank.team,
        color: tank.color,
        accent: null,
        x: ox + perpX * latOff,
        y: oy + perpY * latOff,
        vx: Math.cos(ang) * spd + (tank.vx || 0) * 0.16,
        vy: Math.sin(ang) * spd + (tank.vy || 0) * 0.16,
        angle: ang,
        cruiseSpd: spd,
        radius,
        hp: penHp,
        maxHp: penHp,
        dmg,
        kbPower,
        life,
        maxLife: life,
        alpha: 1,
        age: 0,
      });
    }
  }

  ejectScavengerStomach(tank) {
    if (!tank || !tank.stomach || !tank.stomach.length) return;
    const backBase = tank.angle + Math.PI;
    const ox = tank.x + Math.cos(backBase) * (tank.radius * 1.48);
    const oy = tank.y + Math.sin(backBase) * (tank.radius * 1.48);
    const items = tank.stomach;
    const n = items.length;
    this.spawnRingFx(ox, oy, tank.radius * 0.4, tank.radius * 1.9, '#facc15');
    if (tank.barrelRecoil && tank.barrelRecoil.length > 0) tank.barrelRecoil[0] = 1;

    // Launch the ACTUAL eaten parts (or eaten enemy bullets!) straight out the wider back barrel!
    for (let i = 0; i < n; i++) {
      const entry = items[i];
      const fan = n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * 0.62;
      const launchAng = backBase + fan + (Math.random() - 0.5) * 0.18;
      if (entry.isBullet && entry.bulletData) {
        const bd = entry.bulletData;
        const spd = Math.max(260, bd.spd * 0.72);
        this.projectiles.push({
          id: NEXT_ID++,
          kind: bd.kind || 'bullet',
          ownerId: tank.id,
          ownerName: tank.name,
          team: tank.team,
          color: bd.bulletColor || tank.color,
          accent: bd.accent || null,
          x: ox + Math.cos(launchAng) * 14,
          y: oy + Math.sin(launchAng) * 14,
          vx: Math.cos(launchAng) * spd,
          vy: Math.sin(launchAng) * spd,
          angle: launchAng,
          radius: bd.radius,
          hp: Math.max(4, bd.hp * 0.6),
          maxHp: bd.maxHp || bd.hp,
          dmg: bd.dmg * 0.6,
          kbPower: bd.kbPower || 1,
          life: 1.5,
          maxLife: 1.5,
          alpha: 1,
          age: 0,
        });
        continue;
      }
      const launchSpd = 260 + Math.random() * 175;
      const spawnX = ox + Math.cos(launchAng) * (10 + (entry.radius || 18) * 0.45);
      const spawnY = oy + Math.sin(launchAng) * (10 + (entry.radius || 18) * 0.45);
      const poly = this.spawnPolygon(entry.type || 'square', spawnX, spawnY, false, true);
      const frac = clamp((entry.size || 1) / Math.max(0.1, entry.maxSize || 1), 0.25, 1);
      poly.hp = Math.max(8, Math.round(poly.maxHp * frac));
      poly.xp = Math.max(1, Math.round(entry.xpRemaining || poly.xp));
      poly.vx = Math.cos(launchAng) * launchSpd + (tank.vx || 0) * 0.28;
      poly.vy = Math.sin(launchAng) * launchSpd + (tank.vy || 0) * 0.28;
      poly.scavImmune = 1.25;
      poly.ejectedFromStomach = true;
    }

    tank.stomach = [];
  }

  getStagedShotCount(polyType) {
    if (polyType === 'square' || polyType === 'green_square') return 2;
    if (polyType === 'triangle' || polyType === 'green_triangle') return 3;
    if (polyType === 'pentagon' || polyType === 'green_pentagon' || polyType === 'hexagon' || polyType === 'octagon') return 4;
    return 1;
  }

  updateScavenger(tank, dt, wantsFire) {
    const def = TANKS[tank.classId] || TANKS.scavenger;
    const cfg = def.scavCfg || {};
    const rangeLv = tank.stats.vacuumRange || 0;
    const eatLv = tank.stats.eatSpeed || 0;
    // Compact vacuum cone for whole parts & enemy bullets, PLUS larger reach for little particles/shards!
    const vacLen = (108 + rangeLv * 22) * (cfg.vacLenMult || 1);
    const vacHalfAng = Math.min(72, (34 + Math.min(rangeLv, 12) * 1.4) * (cfg.vacConeMult || 1)) * (Math.PI / 180);
    const shardReach = (340 + rangeLv * 64) * (cfg.shardReachMult || 1);
    tank.vacuumRange = vacLen;
    tank.particleVacuumRange = shardReach;
    tank.vacuumActive = !!wantsFire;

    // 1. Active Vacuum: wide pull for shards + compact cone for polygons AND enemy bullets!
    if (wantsFire) {
      const cosA = Math.cos(tank.angle);
      const sinA = Math.sin(tank.angle);
      const mouthX = tank.x + cosA * tank.radius * 1.52;
      const mouthY = tank.y + sinA * tank.radius * 1.52;

      // 1A. Large-range vacuum pull for little particles (broken shards & dropped XP cannons!)
      const shardPull = 1280 + rangeLv * 140;
      this.forEachNear('shards', tank.x, tank.y, shardReach + 48, (sh) => {
        if (sh.collected || sh.life <= 0 || sh.pickupDelay > 0) return;
        const dx = sh.x - tank.x;
        const dy = sh.y - tank.y;
        const dist = Math.hypot(dx, dy);
        if (dist > shardReach || dist < 1) return;
        const angDiff = Math.abs(wrapAngle(Math.atan2(dy, dx) - tank.angle));
        if (angDiff <= vacHalfAng + 0.48 || dist < tank.radius * 4.4) {
          const toMx = mouthX - sh.x;
          const toMy = mouthY - sh.y;
          const md = Math.max(1, Math.hypot(toMx, toMy));
          const boost = 1 + (1 - dist / shardReach) * 1.05;
          sh.vx += (toMx / md) * shardPull * boost * dt;
          sh.vy += (toMy / md) * shardPull * boost * dt;
        }
      });

      // 1B. Whole-part suction & swallowing (when full, simply stops pulling/eating!)
      let used = this.getStomachUsed(tank);
      const cap = tank.stomachCap || (12 + (cfg.stomachBonus || 0) + (tank.stats.stomachSize || 0) * 8);
      if (used < cap - 0.001) {
        const polyPullBase = 680 + rangeLv * 96;
        this.forEachNear('polys', tank.x, tank.y, vacLen + 96, (poly) => {
          if (poly.hp <= 0 || poly.alpha < 0.25 || (poly.scavImmune || 0) > 0) return;
          const itemSpace = this.getPolygonStomachSize(poly);
          if (used + itemSpace > cap + 0.001) return;

          const dx = poly.x - tank.x;
          const dy = poly.y - tank.y;
          const dist = Math.hypot(dx, dy);
          if (dist > vacLen + poly.radius || dist < 1) return;
          const angDiff = Math.abs(wrapAngle(Math.atan2(dy, dx) - tank.angle));
          const coneSlack = Math.atan2(poly.radius + 12, Math.max(24, dist));
          if (angDiff > vacHalfAng + coneSlack) return;

          const toMx = mouthX - poly.x;
          const toMy = mouthY - poly.y;
          const md = Math.max(1, Math.hypot(toMx, toMy));
          const massScale = clamp(32 / Math.max(18, poly.radius), 0.45, 1.50);
          const proxBoost = 1 + (1 - Math.min(1, dist / (vacLen + poly.radius))) * 0.90;
          poly.vx += (toMx / md) * polyPullBase * massScale * proxBoost * dt;
          poly.vy += (toMy / md) * polyPullBase * massScale * proxBoost * dt;

          const swallowDist = tank.radius + poly.radius + 16;
          if (dist <= swallowDist || md <= poly.radius + tank.radius * 0.78) {
            poly.hp = 0;
            const shotsTotal = this.getStagedShotCount(poly.type);
            tank.stomach.push({
              id: NEXT_ID++,
              type: poly.type,
              color: poly.color,
              sides: poly.sides,
              radius: poly.radius,
              size: itemSpace,
              maxSize: itemSpace,
              totalXp: poly.xp,
              xpRemaining: poly.xp,
              shotsTotal,
              shotsFired: 0,
            });
            used += itemSpace;
            this.spawnRingFx(mouthX, mouthY, poly.radius * 0.35, poly.radius * 1.15, poly.color);
            if (tank === this.player) sfx.playPickup(poly.radius >= 45);
          }
        });

        // 1C. Eat Enemy Bullets! Higher penetration = larger stomach space, low XP, fires back identically!
        const bulletPullBase = 920 + rangeLv * 120;
        const spaceMult = cfg.bulletSpaceMult || 1.0;
        this.forEachNear('projs', tank.x, tank.y, vacLen + 68, (ep) => {
          if (ep.hp <= 0 || ep.life <= 0 || ep.ownerId === tank.id) return;
          if (tank.team && ep.team && tank.team === ep.team) return;
          if (ep.kind === 'vortexOrb' || (ep.kind === 'gateNode' && ep.gateState !== 'fly') || (ep.kind === 'tripwireNode' && ep.gateState !== 'fly')) return;

          const penRef = Math.max(4, ep.hp);
          const bulletSpace = clamp(0.75 + penRef * 0.095, 0.9, 14.0) * spaceMult;
          if (used + bulletSpace > cap + 0.001) return;

          const dx = ep.x - tank.x;
          const dy = ep.y - tank.y;
          const dist = Math.hypot(dx, dy);
          if (dist > vacLen + ep.radius + 10 || dist < 1) return;
          const angDiff = Math.abs(wrapAngle(Math.atan2(dy, dx) - tank.angle));
          const coneSlack = Math.atan2(ep.radius + 16, Math.max(22, dist));
          if (angDiff > vacHalfAng + coneSlack) return;

          const toMx = mouthX - ep.x;
          const toMy = mouthY - ep.y;
          const md = Math.max(1, Math.hypot(toMx, toMy));
          ep.vx += (toMx / md) * bulletPullBase * dt;
          ep.vy += (toMy / md) * bulletPullBase * dt;

          const swallowDist = tank.radius + ep.radius + 22;
          if (dist <= swallowDist || md <= ep.radius + tank.radius * 0.92) {
            const origSpd = Math.max(240, Math.hypot(ep.vx, ep.vy) || ep.cruiseSpd || 460);
            const bulletXp = clamp(Math.round(3 + penRef * 0.14), 4, 22);
            const savedData = {
              kind: ep.kind === 'springMine' || ep.kind === 'decoyMine' ? 'bullet' : ep.kind,
              radius: ep.radius,
              dmg: ep.dmg,
              hp: ep.hp,
              maxHp: ep.maxHp || ep.hp,
              spd: origSpd,
              life: Math.max(1.75, Math.min(4.0, ep.maxLife || 2.25)),
              kbPower: ep.kbPower || 1.0,
              accent: ep.accent || null,
              bulletColor: ep.color || '#f14e54',
              splitDelay: ep.splitDelay || 2.0,
              splitCount: ep.splitCount || 2,
              clusterCount: ep.clusterCount || 6,
              chainCount: ep.chainCount || 2,
              chainRange: ep.chainRange || 115,
            };
            ep.hp = 0;
            ep.life = 0;
            ep._caught = true;
            tank.stomach.push({
              id: NEXT_ID++,
              type: 'enemy_bullet',
              isBullet: true,
              bulletData: savedData,
              color: ep.color || '#f14e54',
              sides: 0,
              radius: ep.radius,
              size: bulletSpace,
              maxSize: bulletSpace,
              totalXp: bulletXp,
              xpRemaining: bulletXp,
              shotsTotal: 1,
              shotsFired: 0,
            });
            used += bulletSpace;
            this.spawnRingFx(mouthX, mouthY, ep.radius * 0.4, ep.radius * 1.6, ep.color || '#f14e54');
            if (tank === this.player) sfx.playPickup(false);
          }
        });
      }
    }

    // 2. Stomach Digestion: active slots = 3 + class bonus + Eat Count [0] (extra stored items wait in queue!)
    if (tank.stomach && tank.stomach.length > 0) {
      const ratePerItem = (0.275 + eatLv * 0.14) * (cfg.eatSpeedMult || 1.0) * (1 + this.getSpecialLevel(tank, 'stomachCap') * 0.12);
      const activeCount = Math.min(this.getScavengerEatSlots(tank), tank.stomach.length);
      let anyFinished = false;
      for (let i = 0; i < activeCount; i++) {
        const entry = tank.stomach[i];
        const delta = Math.min(entry.size, ratePerItem * dt);
        entry.size -= delta;
        const xpSlice = Math.min(entry.xpRemaining, entry.totalXp * (delta / Math.max(0.01, entry.maxSize)));
        if (xpSlice > 0) {
          entry.xpRemaining -= xpSlice;
          this.grantXp(tank, xpSlice);
        }

        // Staged normal bullet triggers: Squares = 2 (1/2, done), Triangles = 3 (1/3, 2/3, done), Normal Pentagons/Hexagons/Octagons = 4!
        const shotsTotal = entry.shotsTotal || 1;
        if (shotsTotal > 1 && !entry.isBullet) {
          const progress = 1 - clamp(entry.size / Math.max(0.01, entry.maxSize), 0, 1);
          const targetShots = entry.size <= 0.001
            ? shotsTotal
            : Math.min(shotsTotal - 1, Math.floor(progress * shotsTotal + 1e-6));
          while ((entry.shotsFired || 0) < targetShots) {
            entry.shotsFired = (entry.shotsFired || 0) + 1;
            this.fireScavengerBackBullet(tank, entry, true);
          }
        }

        if (entry.size <= 0.001) {
          if (entry.xpRemaining > 0.01) {
            this.grantXp(tank, entry.xpRemaining);
            entry.xpRemaining = 0;
          }
          entry._done = true;
          anyFinished = true;
          if (shotsTotal <= 1 || entry.isBullet) {
            this.fireScavengerBackBullet(tank, entry, false);
          }
          if (cfg.bonusHomingOnBig && (entry.type === 'pentagon' || entry.type === 'hexagon' || entry.type === 'octagon')) {
            const backAng = tank.angle + Math.PI;
            const ox = tank.x + Math.cos(backAng) * (tank.radius * 1.42);
            const oy = tank.y + Math.sin(backAng) * (tank.radius * 1.42);
            const lvScale = 1 + Math.min(tank.level || 20, 65) * 0.022 + eatLv * 0.09;
            this.spawnScavengerHomingOrb(tank, ox, oy, backAng, false, lvScale, { homingBoost: cfg.homingBoost || 1, homingCount: 1 });
          }
        }
      }
      if (anyFinished) {
        tank.stomach = tank.stomach.filter((e) => !e._done);
      }
    }
  }

  // ==================== SMOL MINI-TANK SQUAD (LV 25 → TIER 7 GIGA MOTHERSHIP!) ====================
  fireSmolUnit(tank, unit, br = null, brIdx = 0, unitDefOverride = null) {
    const def = unitDefOverride || TANKS[tank.classId] || TANKS.smol;
    const ownerDef = TANKS[tank.classId] || def;
    const barrel = br || (def.barrels && def.barrels[0]);
    if (!barrel || barrel.decorative) return;
    const isMe = tank === this.player;
    const statScale = ownerDef.smolBossCore ? 0.36 : (def.smolStatScale || (1 / 3));
    const brAngle = unit.angle + (barrel.angle || 0);
    const spreadRad = barrel.spread ?? 0.035;
    const shotAngle = brAngle + (Math.random() - 0.5) * spreadRad;
    const cosA = Math.cos(brAngle);
    const sinA = Math.sin(brAngle);
    const perpX = -sinA;
    const perpY = cosA;
    const offX = (barrel.offsetX || 0) * unit.radius;
    const offY = (barrel.offsetY || 0) * unit.radius;
    const muzzle = (barrel.length || 1.72) * unit.radius;
    const mx = unit.x + cosA * (offX + muzzle) + perpX * offY;
    const my = unit.y + sinA * (offX + muzzle) + perpY * offY;

    unit.recoil = 1.0;
    if (Array.isArray(unit.barrelRecoil) && brIdx < unit.barrelRecoil.length) {
      unit.barrelRecoil[brIdx] = 1.0;
    }

    // Exact smolStatScale (1/3 Smol, 1/6 Swarm, 1/9 Micro, 1/10 Legion, 0.36 Boss Escorts!) for Damage, Penetration & Knockback!
    const projKind = barrel.proj || 'bullet';
    const isTrap = projKind === 'trap';
    const isTesla = projKind === 'teslaArc';
    const isRail = projKind === 'railSlug';
    const dmg = (8 + tank.stats.bulletDmg * 4.2) * (barrel.dmg ?? 1) * statScale;
    const penHp = (10 + tank.stats.bulletPen * 7.5) * (barrel.pen ?? 1) * statScale;
    const bSpd = (isTrap ? (260 + tank.stats.bulletSpd * 34) : (440 + tank.stats.bulletSpd * 52)) * (barrel.spd ?? 1) * (isMe ? this.admin.bulletSpdMult : 1);
    const bSize = Math.max(isTrap ? 5.0 : 2.9, unit.radius * (isTrap ? 0.56 : isRail ? 0.38 : 0.44) * (barrel.size ?? 1) * (isMe ? this.admin.bulletSizeMult : 1));
    const kbPower = ((0.42 + (tank.stats.knockback || 0) * 0.42) * 0.95) * statScale * (isRail ? 1.45 : 1.0);
    const bLife = isTrap ? 9.0 : isTesla ? 1.85 : isRail ? 1.55 : ((barrel.spd ?? 1) >= 1.3 ? 2.65 : 2.15);

    // Subtle recoil kick on the individual mini-tank
    const kick = (barrel.recoil ?? 0.42) * 74 * (def.smolSizeMult || 1);
    unit.vx -= Math.cos(shotAngle) * kick;
    unit.vy -= Math.sin(shotAngle) * kick;
    if (isMe) {
      sfx.playShot(
        isTrap ? 'trap' : isTesla ? 'teslaArc' : isRail ? 'railSlug' : (barrel.size >= 1.6 ? 'heavy' : 'bullet'),
        (ownerDef.smolCountMult || 1) > 1 ? 0.015 : 0.024
      );
    }

    this.projectiles.push({
      id: NEXT_ID++,
      kind: projKind,
      ownerId: tank.id,
      ownerName: tank.name,
      ownerClass: tank.classId,
      team: tank.team,
      color: tank.color,
      accent: barrel.accent || null,
      x: mx,
      y: my,
      vx: Math.cos(shotAngle) * bSpd,
      vy: Math.sin(shotAngle) * bSpd,
      angle: shotAngle,
      radius: bSize,
      hp: penHp,
      maxHp: penHp,
      dmg,
      kbPower,
      life: bLife,
      maxLife: bLife,
      alpha: 1,
      chainCount: isTesla ? (barrel.chainCount || 2) : 0,
      chainRange: isTesla ? (def.baseChainRange || 108) : 0,
      hitCooldowns: isRail ? new Map() : null,
      age: 0,
    });
  }

  damageSmolUnit(tank, unit, amount, attackerTank, sourceName = '') {
    if (!tank || !tank.alive || tank.invuln > 0 || !unit || !unit.alive) return;
    if (tank === this.player && this.admin.godMode) return;
    const isBossCore = !!TANKS[tank.classId]?.smolBossCore;

    let finalAmt = amount;
    const isAdminOp = this.isAdminOpTank(attackerTank);
    if (!isAdminOp && !tank.isBoss) {
      finalAmt = Math.min(finalAmt, unit.maxHp * 0.92);
    }
    if (attackerTank === this.player && this.admin.oneShot) {
      finalAmt = Math.max(finalAmt, unit.maxHp * 1.15);
    }

    unit.hp -= finalAmt;
    unit.hitFlash = 0.14;
    unit.lastDamageAt = this.simTime;
    if (!isBossCore) {
      tank.lastDamageAt = this.simTime;
      tank.hitFlash = 0.09;
      if (attackerTank) {
        tank.lastAttackerId = attackerTank.id;
        tank.lastAttackerName = attackerTank.name;
      } else if (sourceName) {
        tank.lastAttackerName = sourceName;
      }
    }

    if (unit.hp <= 0) {
      unit.alive = false;
      unit.hp = 0;
      unit.regenCharge = 0;
      unit.lastDamageAt = this.simTime;
      this.spawnRingFx(unit.x, unit.y, unit.radius * 0.5, unit.radius * 2.5, tank.color);
      if (tank === this.player) sfx.playPop(false);
    }

    // For Giga Mothership smolBossCore, losing escort mini-tanks does NOT drain or kill the giant Mothership!
    if (isBossCore) return;

    // Recompute segmented squad HP and check if ALL mini-tanks died!
    let aliveCount = 0;
    let sumHp = 0;
    for (let i = 0; i < tank.smolUnits.length; i++) {
      const u = tank.smolUnits[i];
      if (u.alive) {
        aliveCount++;
        sumHp += Math.max(0, u.hp);
      } else {
        sumHp += Math.max(0, u.regenCharge || 0);
      }
    }
    tank.hp = clamp(sumHp, 0, tank.maxHp);

    if (aliveCount <= 0) {
      this.damageTank(tank, tank.maxHp + 100, attackerTank, sourceName, true);
    }
  }

  updateSmolSquad(tank, dt, wantsFire, basePeriod) {
    const units = tank.smolUnits;
    if (!units || !units.length) return;
    const def = TANKS[tank.classId] || TANKS.smol;
    const isBossCore = !!def.smolBossCore;
    const isMe = tank === this.player;
    const baseUnitSpeed = (240 + tank.stats.moveSpd * 22) * (isBossCore ? 1.18 : (def.speedMult || 1)) * (tank.slowTimer > 0 ? (tank.slowFactor || 0.55) : 1) * (isMe ? this.admin.speedMult : 1);
    const drag = Math.pow(0.84, dt * 60);
    const aimLerp = 1 - Math.exp(-15 * dt);
    const baseLeashR = isBossCore
      ? (tank.radius + 95)
      : (54 + Math.min(units.length, 32) * (units.length > 24 ? 3.8 : units.length > 16 ? 4.2 : units.length > 8 ? 5.0 : 7.0));
    // Venture WAY farther out when you are NOT clicking; tighten cleanly around anchor/cursor when clicking!
    const leashR = wantsFire
      ? baseLeashR
      : (isBossCore ? (tank.radius + 295) : (baseLeashR * 2.35 + 125));
    // Smol Landmine / Smol Phantom cloak when anchor holds still & doesn't click — wait hushed in ambush until an enemy enters close range!
    const isStealthAmbush = !!def.smasher && !!def.stealth && !wantsFire && tank.stealthAlpha < 0.78;

    // Detect visible enemy tanks currently ON YOUR SCREEN once per squad tick (gates Priority 2 vs Priority 3!)
    const z = Math.max(0.30, this.camera.zoom || 0.85);
    const screenHalfX = isMe
      ? ((typeof window !== 'undefined' ? window.innerWidth : 1366) / (2 * z)) + 60
      : 720 * (def.fovMult || 1);
    const screenHalfY = isMe
      ? ((typeof window !== 'undefined' ? window.innerHeight : 768) / (2 * z)) + 60
      : 480 * (def.fovMult || 1);
    const camX = isMe ? this.camera.x : tank.x;
    const camY = isMe ? this.camera.y : tank.y;
    const scanR = Math.hypot(screenHalfX, screenHalfY) + 180;
    const screenEnemies = [];
    this.forEachNear('tanks', camX, camY, scanR, (other) => {
      if (!other.alive || other === tank || other.stealthAlpha < 0.22) return;
      if (tank.team && other.team && tank.team === other.team) return;
      const otherDef = TANKS[other.classId];
      if (otherDef?.smol && other.smolUnits && other.smolUnits.length) {
        if (otherDef.smolBossCore && Math.abs(other.x - camX) <= screenHalfX && Math.abs(other.y - camY) <= screenHalfY) {
          screenEnemies.push({ x: other.x, y: other.y, vx: other.vx || 0, vy: other.vy || 0, radius: other.radius, id: other.id });
        }
        for (let k = 0; k < other.smolUnits.length; k++) {
          const eu = other.smolUnits[k];
          if (!eu.alive) continue;
          if (Math.abs(eu.x - camX) <= screenHalfX && Math.abs(eu.y - camY) <= screenHalfY) {
            screenEnemies.push({ x: eu.x, y: eu.y, vx: eu.vx || 0, vy: eu.vy || 0, radius: eu.radius, id: eu.id });
          }
        }
        return;
      }
      if (Math.abs(other.x - camX) <= screenHalfX && Math.abs(other.y - camY) <= screenHalfY) {
        screenEnemies.push({ x: other.x, y: other.y, vx: other.vx || 0, vy: other.vy || 0, radius: other.radius, id: other.id });
      }
    });
    const hasEnemyOnScreen = screenEnemies.length > 0;
    const closeEnemyRange = def.fovMult >= 1.15 ? 840 : 720;
    const closeEnemyRange2 = closeEnemyRange * closeEnemyRange;
    const farmRange = def.fovMult >= 1.15 ? 820 : 720;
    const maxActionLeash = wantsFire
      ? (isBossCore ? tank.radius + 360 : 350)
      : (isBossCore ? tank.radius + 680 : 660);
    const maxShardAnchorD2 = (isBossCore ? tank.radius + 700 : 700) ** 2;
    const maxPolyAnchorD2 = (isBossCore ? tank.radius + 800 : 800) ** 2;

    let aliveCount = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      aliveCount++;
      const unitDef = (isBossCore && u.bossRole && TANKS[u.bossRole]) ? TANKS[u.bossRole] : def;
      const brs = unitDef.barrels || [];
      const isSmasher = !!unitDef.smasher;
      const unitSpeed = baseUnitSpeed * (isBossCore && isSmasher ? 1.14 : 1);

      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      u.recoil = Math.max(0, (u.recoil || 0) - dt * 6.5);
      if (!Array.isArray(u.barrelTimers) || u.barrelTimers.length !== brs.length) {
        u.barrelTimers = brs.map((br) => (br.delay || 0) * Math.max(0.045, basePeriod * (br.reload || 1)));
        u.barrelRecoil = brs.map(() => 0);
      }
      for (let bi = 0; bi < brs.length; bi++) {
        u.barrelRecoil[bi] = Math.max(0, (u.barrelRecoil[bi] || 0) - dt * 6.5);
      }

      // 1. Wide autonomous scouting waypoint around anchor (ventures FAR out when NOT clicking!)
      u.wanderTimer = (u.wanderTimer || 0) - dt;
      const minW = isBossCore ? (tank.radius + u.radius + 46) : (wantsFire ? 22 : 82);
      if (u.wanderTimer <= 0 || (!wantsFire && !isStealthAmbush && (u.wanderR || 0) < minW)) {
        u.wanderTimer = wantsFire ? (0.65 + Math.random() * 1.15) : (1.1 + Math.random() * 1.8);
        u.wanderAng = (u.wanderAng || ((i / Math.max(1, units.length)) * Math.PI * 2)) + (Math.random() - 0.5) * (wantsFire ? 1.8 : 2.3);
        u.wanderR = minW + Math.random() * Math.max(40, leashR - minW);
      }
      u.wanderAng += (isStealthAmbush ? 0.14 : (i % 2 === 0 ? 0.42 : -0.42)) * dt;
      const effWanderR = isStealthAmbush
        ? Math.min(u.wanderR, 48)
        : (wantsFire ? Math.min(u.wanderR, baseLeashR) : u.wanderR);
      let goalX = tank.x + Math.cos(u.wanderAng) * effWanderR;
      let goalY = tank.y + Math.sin(u.wanderAng) * effWanderR;
      let customGoal = false;
      let chargingBoost = false;
      let ramTargetPoly = null;
      u._ambushCharging = false;

      // 2. Determine EXACT 3-Tier AI Priority:
      //    Priority 1: Where you're clicking (wantsFire)
      //    Priority 2: Close-ish enemies on screen — venture out, track & shoot (or ram for Smashers!)
      //    Priority 3: NO enemies on screen — venture way out to farm polygons & scoop up dropped materials!
      let shouldShoot = false;
      let aimTargetX = null;
      let aimTargetY = null;

      if (wantsFire) {
        u.aiPriority = 1;
        aimTargetX = tank.input.aimX;
        aimTargetY = tank.input.aimY;
        if (isSmasher) {
          // Smol Smasher charges aggressively toward your cursor within squad combat tether!
          const cdx = tank.input.aimX - tank.x;
          const cdy = tank.input.aimY - tank.y;
          const cd = Math.hypot(cdx, cdy);
          const clampD = Math.min(cd, maxActionLeash);
          const spreadAng = (i / Math.max(1, units.length)) * Math.PI * 2;
          const spreadR = units.length > 1 ? u.radius * 0.9 : 0;
          goalX = tank.x + (cd > 1 ? (cdx / cd) * clampD : 0) + Math.cos(spreadAng) * spreadR;
          goalY = tank.y + (cd > 1 ? (cdy / cd) * clampD : 0) + Math.sin(spreadAng) * spreadR;
          customGoal = true;
          chargingBoost = true;
        } else {
          shouldShoot = true;
        }
      } else if (hasEnemyOnScreen) {
        // Priority 2: Enemies are visible on screen — venture boldly out to intercept & NEVER get distracted by polygons!
        u.aiPriority = 2;
        let closeEn = null;
        let closeD2 = closeEnemyRange2;
        let anyEn = null;
        let anyD2 = Infinity;
        for (let k = 0; k < screenEnemies.length; k++) {
          const en = screenEnemies[k];
          const dx = en.x - u.x;
          const dy = en.y - u.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < anyD2) { anyD2 = d2; anyEn = en; }
          if (d2 <= closeD2) { closeD2 = d2; closeEn = en; }
        }
        if (closeEn) {
          aimTargetX = closeEn.x + closeEn.vx * 0.11;
          aimTargetY = closeEn.y + closeEn.vy * 0.11;
          if (isSmasher) {
            if (!isStealthAmbush || closeD2 <= 245 * 245) {
              if (def.stealth && closeD2 <= 245 * 245 && !(isMe && this.admin.invisible)) {
                tank.stealthAlpha = 1; // Spring the Smol Landmine / Phantom ambush!
                u._ambushCharging = true;
              }
              const edx = closeEn.x - tank.x;
              const edy = closeEn.y - tank.y;
              const ed = Math.hypot(edx, edy);
              const clampD = Math.min(ed, maxActionLeash);
              goalX = ed > 1 ? (tank.x + (edx / ed) * clampD) : closeEn.x;
              goalY = ed > 1 ? (tank.y + (edy / ed) * clampD) : closeEn.y;
              customGoal = true;
              chargingBoost = true;
            }
          } else {
            const desired = Math.atan2(aimTargetY - u.y, aimTargetX - u.x);
            if (Math.abs(wrapAngle(desired - u.angle)) < 0.48) {
              shouldShoot = true;
            }
            // Shooters also venture out toward enemies into strong skirmish range (220-290px standoff!)
            const edU = Math.sqrt(closeD2);
            const idealCombatD = (unitDef.fovMult || 1) >= 1.2 ? 320 : 230;
            const spreadA = Math.atan2(u.y - closeEn.y, u.x - closeEn.x) + (u.strafeDir || 1) * 0.35;
            const candX = closeEn.x + Math.cos(spreadA) * idealCombatD;
            const candY = closeEn.y + Math.sin(spreadA) * idealCombatD;
            const adx = candX - tank.x;
            const ady = candY - tank.y;
            const ad = Math.hypot(adx, ady);
            if (edU > idealCombatD * 0.65) {
              const clampAd = Math.min(ad, maxActionLeash);
              goalX = ad > 1 ? (tank.x + (adx / ad) * clampAd) : candX;
              goalY = ad > 1 ? (tank.y + (ady / ad) * clampAd) : candY;
              customGoal = true;
              chargingBoost = true;
            }
          }
        } else if (anyEn) {
          // Enemy on screen outside close range: venture outward toward them to intercept!
          aimTargetX = anyEn.x;
          aimTargetY = anyEn.y;
          if (!isStealthAmbush) {
            const edx = anyEn.x - tank.x;
            const edy = anyEn.y - tank.y;
            const ed = Math.hypot(edx, edy);
            const clampD = Math.min(Math.max(120, ed - 240), maxActionLeash);
            if (ed > 1) {
              goalX = tank.x + (edx / ed) * clampD;
              goalY = tank.y + (edy / ed) * clampD;
              customGoal = true;
            }
          }
        }
      } else if (!isStealthAmbush) {
        // Priority 3: NO enemies on screen & NOT clicking — venture FAR out to farm polygons & scoop up dropped materials!
        u.aiPriority = 3;

        // 3A. Look for nearby dropped materials (XP shards & tank cannons) to venture out & collect for you!
        let nearShard = null;
        let nearShardD2 = 540 * 540;
        if (this.shards.length) {
          this.forEachNear('shards', u.x, u.y, 540, (sh) => {
            if (sh.collected || sh.life <= 0 || sh.pickupDelay > 0.15) return;
            const adx = sh.x - tank.x;
            const ady = sh.y - tank.y;
            if (adx * adx + ady * ady > maxShardAnchorD2) return;
            const dx = sh.x - u.x;
            const dy = sh.y - u.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < nearShardD2) {
              nearShardD2 = d2;
              nearShard = sh;
            }
          });
        }

        // 3B. Look for farmable polygons far and wide around your anchor!
        let nearPoly = null;
        let nearPolyD2 = farmRange * farmRange;
        this.forEachNear('polys', u.x, u.y, farmRange, (poly) => {
          if (poly.hp <= 0 || poly.alpha < 0.25) return;
          const adx = poly.x - tank.x;
          const ady = poly.y - tank.y;
          if (adx * adx + ady * ady > maxPolyAnchorD2) return;
          const dx = poly.x - u.x;
          const dy = poly.y - u.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < nearPolyD2) {
            nearPolyD2 = d2;
            nearPoly = poly;
          }
        });

        if (nearShard) {
          // Actively venture out to scoop up dropped materials!
          goalX = nearShard.x;
          goalY = nearShard.y;
          customGoal = true;
          chargingBoost = true;
        }

        if (nearPoly) {
          aimTargetX = nearPoly.x;
          aimTargetY = nearPoly.y;
          if (isSmasher) {
            // Smasher prioritizes scooping super-close shards (< 130px), otherwise charges right into the polygon!
            if (!nearShard || nearShardD2 > 130 * 130) {
              const pdx = nearPoly.x - tank.x;
              const pdy = nearPoly.y - tank.y;
              const pd = Math.hypot(pdx, pdy);
              const clampD = Math.min(pd, maxActionLeash);
              goalX = pd > 1 ? (tank.x + (pdx / pd) * clampD) : nearPoly.x;
              goalY = pd > 1 ? (tank.y + (pdy / pd) * clampD) : nearPoly.y;
              customGoal = true;
              chargingBoost = true;
              ramTargetPoly = nearPoly;
            }
          } else {
            const desired = Math.atan2(nearPoly.y - u.y, nearPoly.x - u.x);
            if (Math.abs(wrapAngle(desired - u.angle)) < 0.48) {
              shouldShoot = true;
            }
            // If not scooping a shard right now, venture out into strong farming range (without ramming the shape!)
            if (!nearShard) {
              const pd = Math.sqrt(nearPolyD2);
              const idealD = nearPoly.radius + u.radius + 108;
              if (pd > idealD + 24) {
                const moveToD = Math.min(pd - idealD, 340);
                const candX = u.x + ((nearPoly.x - u.x) / Math.max(1, pd)) * moveToD;
                const candY = u.y + ((nearPoly.y - u.y) / Math.max(1, pd)) * moveToD;
                const adx = candX - tank.x;
                const ady = candY - tank.y;
                const ad = Math.hypot(adx, ady);
                const clampAd = Math.min(ad, maxActionLeash);
                goalX = ad > 1 ? (tank.x + (adx / ad) * clampAd) : candX;
                goalY = ad > 1 ? (tank.y + (ady / ad) * clampAd) : candY;
                customGoal = true;
                chargingBoost = true;
              }
            }
          }
        }
      } else {
        // Cloaked Smol Landmine / Smol Phantom waiting quietly in stealth ambush
        u.aiPriority = 0;
      }

      let steerX = (goalX - u.x) * (customGoal ? 4.4 : 3.4);
      let steerY = (goalY - u.y) * (customGoal ? 4.4 : 3.4);

      // Keep Giga Mothership escort units cleanly outside the giant central Mothership hull!
      const distAnchor = Math.hypot(tank.x - u.x, tank.y - u.y);
      if (isBossCore) {
        const hullClear = tank.radius + u.radius + 44;
        if (distAnchor < hullClear && distAnchor > 0.1) {
          const pushOut = ((hullClear - distAnchor) / hullClear) * 620;
          steerX += ((u.x - tank.x) / distAnchor) * pushOut;
          steerY += ((u.y - tank.y) / distAnchor) * pushOut;
        }
      }

      // Stronger pull back if far behind the anchor
      const softLeash = customGoal ? Math.max(leashR + 55, maxActionLeash + 28) : (leashR + 55);
      if (distAnchor > softLeash) {
        const pull = (distAnchor - softLeash + 30) * 4.6;
        steerX += ((tank.x - u.x) / distAnchor) * pull;
        steerY += ((tank.y - u.y) / distAnchor) * pull;
      }

      // 3. Soft separation from sibling mini-tanks
      for (let j = 0; j < units.length; j++) {
        if (i === j || !units[j].alive) continue;
        const o = units[j];
        const sx = u.x - o.x;
        const sy = u.y - o.y;
        const minSep = u.radius * (units.length > 24 ? 2.0 : units.length > 16 ? 2.15 : units.length > 8 ? 2.35 : 2.65);
        const d2 = sx * sx + sy * sy;
        if (d2 < minSep * minSep && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = ((minSep - d) / minSep) * 340;
          steerX += (sx / d) * push;
          steerY += (sy / d) * push;
        }
      }

      // 4. Incoming Enemy Bullet Strafing! Actively dodge perpendicular to incoming threats!
      let strafeX = 0;
      let strafeY = 0;
      this.forEachNear('projs', u.x, u.y, 230, (ep) => {
        if (ep.hp <= 0 || ep.life <= 0 || ep.ownerId === tank.id) return;
        if (tank.team && ep.team && tank.team === ep.team) return;
        const spd2 = ep.vx * ep.vx + ep.vy * ep.vy;
        if (spd2 < 900) return;
        const rx = u.x - ep.x;
        const ry = u.y - ep.y;
        const dot = rx * ep.vx + ry * ep.vy;
        if (dot <= 0) return; // Moving away
        const tClosest = dot / spd2;
        if (tClosest > 0.65) return;
        const closestX = ep.x + ep.vx * tClosest;
        const closestY = ep.y + ep.vy * tClosest;
        const missX = u.x - closestX;
        const missY = u.y - closestY;
        const missD = Math.hypot(missX, missY);
        const dangerR = u.radius + ep.radius + 42;
        if (missD < dangerR) {
          const spd = Math.sqrt(spd2);
          const urgency = (1 - missD / dangerR) * (1 - tClosest / 0.65 + 0.35);
          let px, py;
          if (missD > 10) {
            px = missX / missD;
            py = missY / missD;
          } else {
            px = (-ep.vy / spd) * (u.strafeDir || 1);
            py = (ep.vx / spd) * (u.strafeDir || 1);
          }
          strafeX += px * 780 * urgency;
          strafeY += py * 780 * urgency;
        }
      });

      // 5. Gently steer clear of heavy polygons for shooters (Smol Smasher rams through shapes on purpose!)
      if (!isSmasher) {
        this.forEachNear('polys', u.x, u.y, u.radius + 95, (poly) => {
          if (poly.hp <= 0 || poly.alpha < 0.25 || poly === ramTargetPoly) return;
          const ox = u.x - poly.x;
          const oy = u.y - poly.y;
          const clearR = u.radius + poly.radius + 26;
          const d2 = ox * ox + oy * oy;
          if (d2 < clearR * clearR && d2 > 0.1) {
            const d = Math.sqrt(d2);
            const push = ((clearR - d) / clearR) * 320;
            steerX += (ox / d) * push;
            steerY += (oy / d) * push;
          }
        });
      }

      const strafeMag = Math.hypot(strafeX, strafeY);
      const wanderWeight = strafeMag > 60 ? 0.30 : 1.0;
      const totalX = steerX * wanderWeight + strafeX;
      const totalY = steerY * wanderWeight + strafeY;
      const totalLen = Math.hypot(totalX, totalY);
      const maxSpd = unitSpeed * (strafeMag > 40 ? 1.24 : chargingBoost ? 1.22 : 1.08);
      const tvx = totalLen > maxSpd ? (totalX / totalLen) * maxSpd : totalX;
      const tvy = totalLen > maxSpd ? (totalY / totalLen) * maxSpd : totalY;

      u.vx = u.vx * drag + tvx * (1 - drag);
      u.vy = u.vy * drag + tvy * (1 - drag);
      u.x = clamp(u.x + u.vx * dt, u.radius + 4, this.arenaW - u.radius - 4);
      u.y = clamp(u.y + u.vy * dt, u.radius + 4, this.arenaH - u.radius - 4);
      this.resolveCircleWalls(u);

      // 6. Smooth Aiming & Multi-Barrel Staggered Firing
      if (aimTargetX !== null && aimTargetY !== null) {
        const desired = Math.atan2(aimTargetY - u.y, aimTargetX - u.x);
        u.angle = wrapAngle(u.angle + wrapAngle(desired - u.angle) * aimLerp);
      } else {
        const curSpd = Math.hypot(u.vx, u.vy);
        if (curSpd > 24) {
          const desired = Math.atan2(u.vy, u.vx);
          u.angle = wrapAngle(u.angle + wrapAngle(desired - u.angle) * (aimLerp * 0.45));
        }
      }

      const startedShoot = shouldShoot && !u.wasShooting;
      u.wasShooting = shouldShoot;
      for (let bi = 0; bi < brs.length; bi++) {
        const br = brs[bi];
        if (br.decorative) continue;
        const period = Math.max(0.055, basePeriod * (br.reload || 1));
        if (startedShoot && u.barrelTimers[bi] <= 0) {
          u.barrelTimers[bi] = (br.delay || 0) * period;
        }
        u.barrelTimers[bi] -= dt;
        if (shouldShoot && u.barrelTimers[bi] <= 0) {
          this.fireSmolUnit(tank, u, br, bi, unitDef);
          u.barrelTimers[bi] += period;
          if (u.barrelTimers[bi] < -period * 0.5) u.barrelTimers[bi] = period * 0.5;
        } else if (!shouldShoot && u.barrelTimers[bi] < 0) {
          u.barrelTimers[bi] = 0;
        }
      }
    }

    // 7. Per-Minion Independent Regeneration & 2× Slower Independent Revival!
    if (aliveCount > 0 || isBossCore) {
      const baseReg = 0.008 + tank.stats.regen * 0.014;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        const uNoDmg = this.simTime - (u.lastDamageAt ?? -999);
        if (uNoDmg < 2.5) continue;
        const uHyper = uNoDmg >= 16 ? 0.14 : 0;
        const ownRegenRate = u.maxHp * (baseReg + uHyper);

        if (u.alive) {
          if (u.hp < u.maxHp) {
            u.hp = Math.min(u.maxHp, u.hp + ownRegenRate * dt);
          }
        } else {
          // Reviving charges this dead minion's full health pool independently, at 2× slower speed (0.5×)!
          u.regenCharge = (u.regenCharge || 0) + ownRegenRate * 0.5 * dt;
          if (u.regenCharge >= u.maxHp) {
            u.alive = true;
            u.hp = u.maxHp;
            u.regenCharge = 0;
            u.lastDamageAt = -999;
            const ang = Math.random() * Math.PI * 2;
            const spawnR = isBossCore ? (tank.radius + u.radius + 26) : 24;
            u.x = clamp(tank.x + Math.cos(ang) * spawnR, u.radius + 6, this.arenaW - u.radius - 6);
            u.y = clamp(tank.y + Math.sin(ang) * spawnR, u.radius + 6, this.arenaH - u.radius - 6);
            u.vx = 0;
            u.vy = 0;
            this.spawnRingFx(u.x, u.y, u.radius * 0.5, u.radius * 2.4, '#38bdf8');
          }
        }
      }
    }

    // Giga Megaship (smolLittleGuysOnly): every alive little Smol guy actively helps repair & sustain the big Mothership!
    if (isBossCore && def.smolLittleGuysOnly && aliveCount > 0 && tank.hp > 0 && tank.hp < tank.maxHp) {
      const repairPerSec = Math.min(tank.maxHp * 0.065, aliveCount * tank.maxHp * 0.0022);
      tank.hp = Math.min(tank.maxHp, tank.hp + repairPerSec * dt);
    }

    // Keep tank.hp synced to total segmented HP (pure Smol squads only — Giga Mothership owns its giant Boss HP bar!)
    if (!isBossCore) {
      let sumHp = 0;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        sumHp += u.alive ? Math.max(0, u.hp) : Math.max(0, u.regenCharge || 0);
      }
      tank.hp = clamp(sumHp, 0, tank.maxHp);
    }
  }

  damageTank(victim, amount, attackerTank, sourceName = '', forceSmolKill = false, bypassInfinity = false) {
    if (!victim.alive || victim.invuln > 0) return;
    if (victim === this.player && this.admin.godMode) return;

    // Route untargeted AoE damage on pure Smol squads to an alive mini-tank so each mini-tank owns its own life!
    const vDef = TANKS[victim.classId];
    // Gojo's Limitless Infinity makes him invincible against normal attacks!
    if (vDef?.gojo && !bypassInfinity) {
      if (!victim._lastInfFx || (this.simTime - victim._lastInfFx) > 0.18) {
        victim._lastInfFx = this.simTime;
        this.spawnRingFx(victim.x, victim.y, victim.radius + 14, victim.radius + 32, '#bae6fd');
      }
      return;
    }
    if (!forceSmolKill && vDef?.smol && !vDef.smolBossCore && victim.smolUnits && victim.smolUnits.length) {
      const targetUnit = victim.smolUnits.find((u) => u.alive);
      if (targetUnit) {
        this.damageSmolUnit(victim, targetUnit, amount, attackerTank, sourceName);
        return;
      }
    }

    let finalAmt = amount;
    const isAdminOp = this.isAdminOpTank(attackerTank);
    if (!isAdminOp && !victim.isBoss && !forceSmolKill) {
      // Anti-one-shot protection: no single normal attack or ram can remove more than 52% of max HP at once!
      finalAmt = Math.min(finalAmt, victim.maxHp * 0.52);
    }
    if (attackerTank === this.player && this.admin.oneShot) {
      finalAmt = Math.max(finalAmt, victim.maxHp * 1.15);
    }

    victim.hp -= finalAmt;
    victim.lastDamageAt = this.simTime;
    victim.hitFlash = 0.09;
    // If Scavenger takes ANY real damage, all eaten parts in its stomach launch violently out the back!
    if (finalAmt > 0 && victim.stomach && victim.stomach.length > 0) {
      this.ejectScavengerStomach(victim);
    }
    if (attackerTank) {
      attackerTank.damageDealt = (attackerTank.damageDealt || 0) + finalAmt;
      victim.lastAttackerId = attackerTank.id;
      victim.lastAttackerName = attackerTank.name;
      victim.lastAttackerClassId = attackerTank.classId;
      victim.lastAttackerLevel = attackerTank.level;
      victim.lastAttackerColor = attackerTank.color;
    } else if (sourceName) {
      victim.lastAttackerId = null;
      victim.lastAttackerName = sourceName;
      victim.lastAttackerClassId = null;
    }

    if (victim.hp <= 0) {
      victim.alive = false;
      this.spawnRingFx(victim.x, victim.y, victim.radius, victim.radius * 3.0, victim.color);
      this.removeTankEntities(victim.id);

      // Launch the dying tank's cannons off — players & bots pick them up for the kill XP!
      const xpReward = victim.isRogueMegaship ? 60000 : victim.isBoss ? 30000 : Math.min(24000, Math.round(120 + victim.score * 0.45));
      this.spawnTankCannonDrops(victim, xpReward);

      const victimDef = TANKS[victim.classId] || TANKS.tank;
      if (attackerTank && attackerTank !== victim) {
        const attackerDef = TANKS[attackerTank.classId] || TANKS.tank;
        this.pushKillFeed({
          killer: attackerTank.name,
          killerClass: attackerDef.name,
          killerColor: attackerTank.color,
          killerIsPlayer: attackerTank === this.player,
          killerIsBoss: !!attackerTank.isBoss,
          killerId: attackerTank.id,
          victim: victim.name,
          victimClass: victimDef.name,
          victimColor: victim.color,
          victimIsPlayer: victim === this.player,
          victimIsBoss: !!victim.isBoss,
          victimId: victim.id,
        });
      } else {
        this.pushKillFeed({
          killer: victim.lastAttackerName || sourceName || 'Polygon',
          killerClass: '',
          killerColor: sourceName === 'The Storm' ? '#ff4d6d' : '#ffe869',
          killerIsPlayer: false,
          killerIsBoss: false,
          killerId: 0,
          victim: victim.name,
          victimClass: victimDef.name,
          victimColor: victim.color,
          victimIsPlayer: victim === this.player,
          victimIsBoss: !!victim.isBoss,
          victimId: victim.id,
        });
      }

      if (attackerTank && attackerTank.alive && attackerTank !== victim) {
        attackerTank.kills++;
        attackerTank.currentStreak = (attackerTank.currentStreak || 0) + 1;
        attackerTank.rapidStreak = (this.simTime - (attackerTank.lastKillAt ?? -99) <= 8.5)
          ? (attackerTank.rapidStreak || 0) + 1
          : 1;
        attackerTank.lastKillAt = this.simTime;
        if (attackerTank.currentStreak > (attackerTank.bestStreak || 0)) {
          attackerTank.bestStreak = attackerTank.currentStreak;
        }
        if (attackerTank === this.player) {
          sfx.playPop(true);
          if (this.onProgressionEvent) {
            this.onProgressionEvent('kill', {
              isBoss: !!victim.isBoss,
              isRogueMegaship: !!victim.isRogueMegaship,
              lifeStreak: attackerTank.currentStreak,
              rapidStreak: attackerTank.rapidStreak,
            });
          }
          this.pushToast(
            victim.isRogueMegaship
              ? `ROGUE MEGASHIP DESTROYED: ${victim.name}! Collect its launched cannons (+60,000 XP)!`
              : victim.isBoss
              ? `BOSS SLAIN: ${victim.name}! Collect its launched cannons (+30,000 XP)!`
              : `Destroyed ${victim.name}! Pick up their launched cannons for +${xpReward.toLocaleString()} XP!`,
            victim.isBoss ? 'is-apex' : ''
          );
        } else if (victim.isBoss) {
          this.pushToast(`${attackerTank.name} defeated ${victim.name}!`, 'is-boss');
        }
      }

      if (victim === this.player) {
        this.playing = false;
        this.lastDeathLevel = victim.level;
        sfx.playPop(true);
        const killerTank = victim.lastAttackerId ? this.tankById.get(victim.lastAttackerId) : null;
        const killerClassId = killerTank?.classId || victim.lastAttackerClassId || null;
        const killerDef = killerClassId ? (TANKS[killerClassId] || null) : null;
        const aliveLeft = this.royale ? Math.max(2, this.tanks.filter((t) => t.alive && !t.isBoss).length + 1) : null;
        if (this.onPlayerDeath) {
          this.onPlayerDeath({
            isVictory: false,
            isRoyale: !!this.mode.royale,
            placement: aliveLeft,
            totalEntrants: this.royale ? this.royale.totalEntrants : null,
            killer: victim.lastAttackerName || 'a Polygon',
            killerId: killerTank && killerTank.alive ? killerTank.id : null,
            killerClassId,
            killerClassName: killerDef ? killerDef.name : null,
            killerLevel: killerTank?.level || victim.lastAttackerLevel || null,
            killerColor: killerTank?.color || victim.lastAttackerColor || '#f14e54',
            className: (TANKS[victim.classId] || TANKS.tank).name,
            score: Math.round(victim.score),
            level: victim.level,
            kills: victim.kills,
            shapes: victim.shapesDestroyed || 0,
            damageDealt: Math.round(victim.damageDealt || 0),
            bestStreak: victim.bestStreak || 0,
            survivedSec: Math.max(1, Math.round(this.simTime - victim.spawnedAt)),
          });
        }
      } else if (victim.isRemotePlayer && this.onRemotePlayerDeath) {
        this.onRemotePlayerDeath(victim, {
          killer: victim.lastAttackerName || 'a Polygon',
          className: (TANKS[victim.classId] || TANKS.tank).name,
          score: Math.round(victim.score),
          level: victim.level,
          kills: victim.kills,
          survivedSec: Math.max(1, Math.round(this.simTime - victim.spawnedAt)),
        });
      }
    }
  }

  removeTankEntities(tankId) {
    this.projectiles = this.projectiles.filter((p) => p.ownerId !== tankId);
  }

  // ==================== MAIN SIMULATION TICK ====================
  step(rawDt) {
    const timeScale = clamp(this.admin.timeScale || 1.0, 0.15, 3.0);
    const dt = Math.min(0.06, Math.max(0.0005, rawDt * timeScale));
    this.simTime += dt;

    // Expire aged corner kill feed items
    if (this.killFeed.length) {
      const beforeLen = this.killFeed.length;
      this.killFeed = this.killFeed.filter((k) => (this.simTime - k.time) <= (k.ttl || 8.5));
      if (this.killFeed.length !== beforeLen && this.onHudDirty) this.onHudDirty();
    }

    // Update world mouse coordinates
    this.updateMouseWorld();

    // 1. Maintain Polygons in fading-in separated clumps (corner square fields + denser radial middle, per-area capped!), Nest Crashers, Rare 3D/4D Shapes, Bots & Bosses
    this.polySpawnTimer += dt;
    const polyInterval = 0.85;
    if (this.polySpawnTimer >= polyInterval) {
      this.polySpawnTimer -= polyInterval;
      if (this.polygons.length < this.mode.maxPolygons) {
        this.spawnPolygonClump(true);
      }
    }
    if (this.polySpawnTimer > 2.0) this.polySpawnTimer = 0;

    this.crasherTimer -= dt;
    if (this.crasherTimer <= 0) {
      this.crasherTimer = 3.8;
      let crashers = 0;
      for (let i = 0; i < this.polygons.length; i++) if (this.polygons[i].isCrasher) crashers++;
      const maxCrashers = this.mode.giant ? 28 : 14;
      if (crashers < maxCrashers && this.polygons.length < this.mode.maxPolygons) {
        if (this.mode.giant && this.radioactiveZone && this.purpleZones && this.purpleZones.length) {
          const inShinyCore = Math.random() < 0.5;
          const zone = inShinyCore
            ? this.radioactiveZone
            : this.purpleZones[Math.floor(Math.random() * this.purpleZones.length)];
          const a = Math.random() * Math.PI * 2;
          const d = 90 + Math.random() * (zone.r * 0.80);
          const cx = zone.x + Math.cos(a) * d;
          const cy = zone.y + Math.sin(a) * d;
          if (this.countPolysInArea(cx, cy) < this.getAreaLimit(cx, cy)) {
            this.spawnPolygon(Math.random() < 0.28 ? 'big_crasher' : 'crasher', cx, cy, true);
          }
        } else {
          const nestR = Math.min(this.arenaW, this.arenaH) * 0.11;
          const a = Math.random() * Math.PI * 2;
          const d = 80 + Math.random() * nestR;
          const cx = this.arenaW * 0.5 + Math.cos(a) * d;
          const cy = this.arenaH * 0.5 + Math.sin(a) * d;
          if (this.countPolysInArea(cx, cy) < this.getAreaLimit(cx, cy)) {
            this.spawnPolygon(Math.random() < 0.28 ? 'big_crasher' : 'crasher', cx, cy, true);
          }
        }
      }
    }

    this.rareShapeTimer -= dt;
    if (this.rareShapeTimer <= 0) {
      this.rareShapeTimer = 18 + Math.random() * 14;
      this.trySpawnRareDimensionalShape();
    }

    this.botRespawnTimer -= dt;
    if (this.botRespawnTimer <= 0 && !this.mode.royale) {
      this.botRespawnTimer = 1.4;
      const bots = this.tanks.filter((t) => t.alive && !t.isPlayer && !t.isRemotePlayer && !t.isBoss && !t.isMutant).length;
      if (bots < this.admin.botCount) {
        // Bots respawn safely far from the player at realistic Lv 1–20 levels!
        this.spawnBot(this.pickBotStartLevel(false));
      } else if (bots > this.admin.botCount) {
        // Trim excess bots when Admin slider lowers bot count
        const victim = this.tanks.find((t) => t.alive && !t.isPlayer && !t.isRemotePlayer && !t.isBoss && !t.isMutant);
        if (victim) { victim.alive = false; this.removeTankEntities(victim.id); }
      }
    }

    // Maintain a dangerous pack of 9 random weird Mutant tanks guarding Giant map's Green Area!
    if (this.radWarnTimer > 0) this.radWarnTimer = Math.max(0, this.radWarnTimer - dt);
    if (this.mode.giant && this.radioactiveZone) {
      this.mutantRespawnTimer -= dt;
      if (this.mutantRespawnTimer <= 0) {
        this.mutantRespawnTimer = 5.5;
        let mutantCount = 0;
        for (let i = 0; i < this.tanks.length; i++) {
          if (this.tanks[i].alive && this.tanks[i].isMutant) mutantCount++;
        }
        if (mutantCount < 9) {
          this.spawnMutant();
        }
      }
    }

    if (this.mode.bossInterval < 9000) {
      this.bossTimer -= dt;
      if (this.bossTimer <= 0) {
        this.bossTimer = this.mode.bossInterval;
        const activeBosses = this.tanks.filter((t) => t.alive && t.isBoss).length;
        if (activeBosses < 2) this.spawnBoss();
      }
    }

    // 1B. Rebuild zero-GC coarse spatial grid & O(1) lookup maps once per step (massive FPS boost!)
    this.rebuildCoarseGrid();

    // 1B2. Random Arena Events, Environmental Map Tiles (Boost Pads / Portals / Asteroids) & Battle Royale Storm!
    this.updateArenaEvents(dt);
    this.updateEnvironmentalTiles(dt);
    if (this.royale) this.updateBattleRoyale(dt);

    // Periodic live milestone checks (High Roller 50k score & 5-minute Survivor achievements)
    if (this.player && this.player.alive && this.simTime - this._milestoneCheckAt >= 1.2) {
      this._milestoneCheckAt = this.simTime;
      if (this.onProgressionEvent) {
        this.onProgressionEvent('scoreMilestone', {
          score: this.player.score,
          survivedSec: this.simTime - this.player.spawnedAt,
        });
      }
    }

    // 1C. Admin World Auras: Magnet Vacuum (pulls shards & polygons within 920px) + Bullet-Clearing Shield Aura!
    if (this.player && this.player.alive) {
      const p = this.player;
      if (this.admin.magnetAll) {
        const magR = 920;
        const magR2 = magR * magR;
        for (let i = 0; i < this.shards.length; i++) {
          const s = this.shards[i];
          if (s.collected || s.life <= 0) continue;
          const dx = p.x - s.x;
          const dy = p.y - s.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < magR2 && d2 > 4) {
            const d = Math.sqrt(d2);
            const pull = 1280 * dt;
            s.vx += (dx / d) * pull;
            s.vy += (dy / d) * pull;
          }
        }
        for (let i = 0; i < this.polygons.length; i++) {
          const poly = this.polygons[i];
          if (poly.hp <= 0) continue;
          const dx = p.x - poly.x;
          const dy = p.y - poly.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < magR2 && d2 > (p.radius + poly.radius) * (p.radius + poly.radius)) {
            const d = Math.sqrt(d2);
            const pull = 680 * dt;
            poly.vx += (dx / d) * pull;
            poly.vy += (dy / d) * pull;
          }
        }
      }
      if (this.admin.shieldAura) {
        const auraR = p.radius * 2.55 + 42;
        for (let i = 0; i < this.projectiles.length; i++) {
          const pr = this.projectiles[i];
          if (pr.hp <= 0 || pr.life <= 0 || pr.ownerId === p.id) continue;
          if (p.team && pr.team && p.team === pr.team) continue;
          const dx = pr.x - p.x;
          const dy = pr.y - p.y;
          const hitR = auraR + (pr.radius || 8);
          if (dx * dx + dy * dy <= hitR * hitR) {
            pr.hp = 0;
            pr.life = 0;
            this.spawnRingFx(pr.x, pr.y, Math.max(4, pr.radius || 6), (pr.radius || 8) * 2.2, '#67e8f9');
          }
        }
      }
    }

    // 2. Update Tanks (movement, aim, stealth, shields, firing, auto-turrets, regen, base safety)
    const dragK = this.admin.icePhysics ? 0.95 : 9.05; // exact continuous rate of 0.86/frame at 60Hz (or slippery ice!)
    const dragDecay = Math.exp(-dragK * dt);
    const aimLerp = 1 - Math.exp(-20 * dt);
    const turretLerp = 1 - Math.exp(-14 * dt);

    for (const tank of this.tanks) {
      if (!tank.alive) continue;
      const def = TANKS[tank.classId] || TANKS.tank;
      const isMe = tank === this.player;

      if (tank.invuln > 0) tank.invuln = Math.max(0, tank.invuln - dt);
      if (tank.hitFlash > 0) tank.hitFlash = Math.max(0, tank.hitFlash - dt);
      if (tank.ramCooldowns && tank.ramCooldowns.size) {
        for (const [k, v] of tank.ramCooldowns.entries()) {
          if (v - dt <= 0) tank.ramCooldowns.delete(k);
          else tank.ramCooldowns.set(k, v - dt);
        }
      }

      // Gojo Domain Expansion (Unlimited Void): permanently stunned targets cannot move, aim, fire, or act!
      if (tank.domainStunned) {
        tank.vx = 0;
        tank.vy = 0;
        tank.input.mx = 0;
        tank.input.my = 0;
        tank.input.fire = false;
        tank.input.repel = false;
        if (tank.smolUnits && tank.smolUnits.length) {
          for (let ui = 0; ui < tank.smolUnits.length; ui++) {
            tank.smolUnits[ui].vx = 0;
            tank.smolUnits[ui].vy = 0;
          }
        }
        continue;
      }

      // Admin Freeze Bots & Bosses toggle
      if (this.admin.freezeBots && !isMe && !tank.isRemotePlayer) {
        tank.vx *= 0.8;
        tank.vy *= 0.8;
        tank.input.mx = 0;
        tank.input.my = 0;
        tank.input.fire = false;
        continue;
      }

      if (!isMe && !tank.isRemotePlayer) {
        updateBotAI(tank, this, dt);
      } else if (isMe) {
        tank.input.aimX = this.mouseWorld.x;
        tank.input.aimY = this.mouseWorld.y;
        tank.rainbow = this.admin.rainbow;
      }

      // Exact dt-invariant exponential acceleration & damping (preserves recoil, dash & knockback impulses!)
      const spThrust = this.getSpecialLevel(tank, 'thrusterBoost');
      const spSniper = this.getSpecialLevel(tank, 'sniperZoom');
      const spSwarmWeight = this.getSpecialLevel(tank, 'necroCap') + this.getSpecialLevel(tank, 'droneCap');
      const spBloatWeight = this.getSpecialLevel(tank, 'bloatReservoir');
      const spRingSpd = this.getSpecialLevel(tank, 'ringStorm');
      const spFanWeight = this.getSpecialLevel(tank, 'fanBarrage');
      const spReflect = this.getSpecialLevel(tank, 'reflectPower');
      const specialSpdMult = (1 + spThrust * 0.05 + spRingSpd * 0.06) * Math.pow(0.97, spSniper) * Math.pow(0.975, spSwarmWeight) * Math.pow(0.98, spBloatWeight) * Math.pow(0.965, spFanWeight) * Math.pow(0.97, spReflect);
      const lvSlow = Math.max(0.76, 1 - (tank.level - 1) * 0.0020);
      if (tank.slowTimer > 0) {
        tank.slowTimer = Math.max(0, tank.slowTimer - dt);
        if (tank.slowTimer <= 0) tank.slowFactor = 1;
      }
      const slowMult = tank.slowTimer > 0 ? clamp(tank.slowFactor || 0.55, 0.25, 1) : 1;
      const moveSpeed = (230 + tank.stats.moveSpd * 21) * lvSlow * def.speedMult * specialSpdMult * slowMult * (isMe ? this.admin.speedMult : 1);
      const targetVx = tank.input.mx * moveSpeed * 0.92;
      const targetVy = tank.input.my * moveSpeed * 0.92;
      const prevVx = tank.vx;
      const prevVy = tank.vy;
      tank.vx = tank.vx * dragDecay + targetVx * (1 - dragDecay);
      tank.vy = tank.vy * dragDecay + targetVy * (1 - dragDecay);
      tank.x += (prevVx + tank.vx) * 0.5 * dt;
      tank.y += (prevVy + tank.vy) * 0.5 * dt;

      // Arena boundary clamp
      tank.x = clamp(tank.x, tank.radius, this.arenaW - tank.radius);
      tank.y = clamp(tank.y, tank.radius, this.arenaH - tank.radius);

      // Maze wall circle-vs-AABB resolution
      this.resolveCircleWalls(tank);

      // Mark the latest Guest input sequence as acknowledged ONLY after Host actually simulated this tick!
      if (tank.isRemotePlayer && tank._recvInputSeq) {
        tank._ackedInputSeq = tank._recvInputSeq;
      }

      // Team Base protection (enemies pushed out & damaged sharply inside opposing base!)
      if (this.teamBases.length && tank.team) {
        for (const base of this.teamBases) {
          if (base.team !== tank.team && tank.x > base.x - 10 && tank.x < base.x + base.w + 10 && tank.y > base.y - 10 && tank.y < base.y + base.h + 10) {
            this.damageTank(tank, 90 * dt, null, `${base.team.toUpperCase()} Base Defense`);
            const bx = base.x + base.w * 0.5;
            const by = base.y + base.h * 0.5;
            const pushA = Math.atan2(tank.y - by, tank.x - bx);
            tank.vx += Math.cos(pushA) * 520 * dt;
            tank.vy += Math.sin(pushA) * 520 * dt;
          }
        }
      }

      // Giant Map Radioactive Green Zone Hazard: deadly pulsing Radiation Burn for non-Mutant/non-Boss intruders!
      if (tank.radBurnTimer > 0) tank.radBurnTimer = Math.max(0, tank.radBurnTimer - dt);
      if (this.mode.giant && this.radioactiveZone && !tank.isMutant && !tank.isBoss && !(isMe && this.admin.godMode)) {
        const rz = this.radioactiveZone;
        const rzDist = Math.hypot(tank.x - rz.x, tank.y - rz.y);
        if (rzDist <= rz.r) {
          tank.radBurnTimer = 0.45;
          tank._radPulse = (tank._radPulse || 0) - dt;
          if (tank._radPulse <= 0) {
            tank._radPulse = 0.28;
            const deepCore = rzDist <= rz.r * 0.52;
            const pulseDmg = deepCore
              ? (tank.maxHp * 0.062 + 13) * 0.28
              : (tank.maxHp * 0.030 + 6) * 0.28;
            this.damageTank(tank, pulseDmg, null, 'Green Zone Radiation');
            if (this.isNearCamera(tank.x, tank.y, 120)) {
              this.spawnRingFx(tank.x, tank.y, tank.radius * 0.65, tank.radius * 1.75, '#39ff14');
            }
          }
          if (isMe && this.radWarnTimer <= 0) {
            this.radWarnTimer = 18;
            this.pushToast('☢ DANGER: Radioactive Green Zone — 2× HP shapes, Radiation Burn & Weird Mutants!', 'is-boss');
          }
        }
      }

      // Aiming / Auto-Spin
      if ((isMe && this.autoSpin) || (tank.isRemotePlayer && tank.input.autoSpin)) {
        tank.angle = wrapAngle(tank.angle + 1.85 * dt);
      } else {
        const targetAng = Math.atan2(tank.input.aimY - tank.y, tank.input.aimX - tank.x);
        const diff = wrapAngle(targetAng - tank.angle);
        tank.angle = wrapAngle(tank.angle + diff * aimLerp);
      }
      tank.spinAngle += ((def.body === 'star' || def.body === 'double_star' || def.body === 'phantom_saw' || def.smolUnitBody === 'star' || def.smolUnitBody === 'double_star' || def.smolUnitBody === 'phantom_saw') ? 2.8 : 1.15) * dt;

      // Gojo Cursed Techniques: Reversal Red (RMB), Hollow Purple windup, Domain Expansion: Unlimited Void
      if (def.gojo) {
        this.updateGojoTechniques(tank, dt);
      }

      // Trickster Right-Click Controls: Volley-Hold simultaneous snap barrage & Halo Ring slingshot!
      this.updateTricksterControls(tank, dt);

      // Active Melee Ram-Dash (with Ram Charge special stat bonus!)
      if (tank.dashTimer > 0) tank.dashTimer = Math.max(0, tank.dashTimer - dt);
      if (!Number.isFinite(tank.dashTimer)) tank.dashTimer = 0;
      const wantsDash = def.meleeDash && (tank.input.fire || (isMe && this.autoFire) || (tank.isRemotePlayer && tank.input.autoFire));
      if (wantsDash && !(tank.dashTimer > 0)) {
        const spDash = this.getSpecialLevel(tank, 'dashPower');
        const dashCfg = typeof def.meleeDash === 'object' ? def.meleeDash : { power: 540, cd: 1.55 };
        const basePower = Number.isFinite(dashCfg.power) ? dashCfg.power : 540;
        const baseCd = Number.isFinite(dashCfg.cd) ? dashCfg.cd : 1.55;
        const dashPower = basePower * (1 + tank.stats.moveSpd * 0.045) * (1 + spDash * 0.20) * (isMe ? this.admin.speedMult : 1);
        tank.vx += Math.cos(tank.angle) * dashPower;
        tank.vy += Math.sin(tank.angle) * dashPower;
        tank.dashTimer = (baseCd * Math.pow(0.89, spDash)) / (isMe && this.admin.infReload ? 3 : 1);
        if (def.stealth && !(isMe && this.admin.invisible)) tank.stealthAlpha = 1;
        if (def.mimicCannon) tank.mimicAlpha = 0;
        this.spawnRingFx(tank.x, tank.y, tank.radius * 0.7, tank.radius * 2.1, tank.color);
        if (isMe) sfx.playShot('heavy', 0.06);
      }

      // Defensive NaN guard on tank physics so a malformed modifier can never corrupt position or camera
      if (!Number.isFinite(tank.vx) || !Number.isFinite(tank.vy)) {
        tank.vx = 0;
        tank.vy = 0;
      }
      if (!Number.isFinite(tank.x) || !Number.isFinite(tank.y)) {
        tank.x = this.arenaW * 0.5;
        tank.y = this.arenaH * 0.5;
      }
      if (!Number.isFinite(tank.angle)) tank.angle = 0;

      // Stealth Cloak & Mimic Fake-Cannon ("Food Mode") Ambush!
      if (isMe && this.admin.invisible) {
        tank.stealthAlpha = 0.08;
      } else if (def.stealth) {
        const stealthRate = typeof def.stealth === 'number' ? def.stealth : 1.35;
        const spd = Math.hypot(tank.vx, tank.vy);
        const movingInput = Math.hypot(tank.input.mx || 0, tank.input.my || 0) > 0.05;
        const smolCharging = !!(def.smol && tank.smolUnits && tank.smolUnits.some((u) => u.alive && u._ambushCharging));
        if (spd < 28 && !movingInput && !tank.input.fire && !smolCharging) {
          tank.stealthAlpha = Math.max(0.02, tank.stealthAlpha - stealthRate * 0.45 * dt);
          if (def.mimicCannon) {
            tank.mimicAlpha = Math.min(1, (tank.mimicAlpha || 0) + 2.4 * dt);
            tank.mimicSpin = (tank.mimicSpin || 0) + 0.38 * dt;
          }
        } else {
          tank.stealthAlpha = Math.min(1, tank.stealthAlpha + 2.8 * dt);
          if (def.mimicCannon) tank.mimicAlpha = 0; // Fake cannon disappears instantly when you move!
        }
      } else {
        tank.stealthAlpha = 1;
        tank.mimicAlpha = 0;
      }

      // Orbiting Defense & Melee Wrecking Shields (spatial-grid accelerated!)
      if (tank.shields.length) {
        const orbitR = tank.radius * (def.smasher ? 2.05 : 1.92);
        const orbitSpd = def.smasher ? 2.9 : 2.15;
        for (const sh of tank.shields) {
          sh.orbitAngle += orbitSpd * dt;
          sh.x = tank.x + Math.cos(sh.orbitAngle) * orbitR;
          sh.y = tank.y + Math.sin(sh.orbitAngle) * orbitR;
          sh.angle = sh.orbitAngle * 1.6;
        }
        if (def.smasher) {
          const polyHitDmg = tank.bodyDmg * 2.2 * dt;
          const tankHitDmg = tank.bodyDmg * 0.95 * dt;
          for (const sh of tank.shields) {
            this.forEachNear('polys', sh.x, sh.y, sh.radius + 98, (poly) => {
              if (poly.hp <= 0) return;
              const dx = poly.x - sh.x;
              const dy = poly.y - sh.y;
              const rs = sh.radius + poly.radius;
              if (dx * dx + dy * dy <= rs * rs) {
                this.damagePolygon(poly, polyHitDmg, tank);
                // Orbiters transmit 25% of normal contact damage back to the tank instead of 0%!
                this.damageTank(tank, poly.bodyDmg * 0.45 * 0.25 * (dt * 60), null, poly.type.replace('_', ' '));
                const d = Math.hypot(dx, dy) || 1;
                poly.vx += (dx / d) * 160 * dt;
                poly.vy += (dy / d) * 160 * dt;
              }
            });
            this.forEachNear('tanks', sh.x, sh.y, sh.radius + 95, (other) => {
              if (!other.alive || other === tank || (tank.team && other.team === tank.team)) return;
              const dx = other.x - sh.x;
              const dy = other.y - sh.y;
              const rs = sh.radius + other.radius;
              if (dx * dx + dy * dy <= rs * rs) {
                this.damageTank(other, tankHitDmg, tank);
                // Orbiters transmit 25% of normal enemy body damage back to the tank instead of 0%!
                this.damageTank(tank, other.bodyDmg * 0.95 * 0.25 * dt, other);
                const d = Math.hypot(dx, dy) || 1;
                other.vx += (dx / d) * 240 * dt;
                other.vy += (dy / d) * 240 * dt;
              }
            });
          }
        }
      }

      // Colossus / Juggernaut / Titan / Leviathan / Behemoth / Admin Godhead Periodic Radial Shockwave Pulse (spatial-grid accelerated!)
      if (def.shockwavePulse) {
        tank.pulseTimer += dt;
        const spObj = typeof def.shockwavePulse === 'object' ? def.shockwavePulse : null;
        const isFinal = typeof def.tier === 'number' && def.tier >= 6;
        const pulseCd = spObj?.cd || (isFinal ? 2.1 : 2.6);
        if (tank.pulseTimer >= pulseCd) {
          tank.pulseTimer = 0;
          const pr = spObj?.radius || (tank.radius * (isFinal ? 5.0 : 4.4));
          const dmgScale = isMe ? this.getPlayerDmgMult() : 1;
          const tankDmg = (spObj?.dmg ?? (16 + tank.stats.bodyDmg * 3.6)) * dmgScale;
          const polyDmg = (spObj?.dmg ? spObj.dmg * 1.35 : (24 + tank.stats.bodyDmg * 6.2)) * dmgScale;
          const tankKb = spObj?.kb ?? 440;
          const projKb = spObj?.kb ? spObj.kb * 0.65 : 340;
          this.spawnRingFx(tank.x, tank.y, tank.radius, pr, tank.color);
          this.forEachNear('tanks', tank.x, tank.y, pr, (other) => {
            if (!other.alive || other === tank || (tank.team && other.team === tank.team)) return;
            const d = Math.hypot(other.x - tank.x, other.y - tank.y);
            if (d < pr && d > 1) {
              other.vx += ((other.x - tank.x) / d) * tankKb;
              other.vy += ((other.y - tank.y) / d) * tankKb;
              this.damageTank(other, tankDmg, tank);
            }
          });
          this.forEachNear('polys', tank.x, tank.y, pr, (poly) => {
            if (poly.hp <= 0) return;
            const d = Math.hypot(poly.x - tank.x, poly.y - tank.y);
            if (d < pr && d > 1) {
              this.damagePolygon(poly, polyDmg, tank);
            }
          });
          this.forEachNear('projs', tank.x, tank.y, pr, (p) => {
            if (p.ownerId === tank.id || (tank.team && p.team === tank.team)) return;
            const d = Math.hypot(p.x - tank.x, p.y - tank.y);
            if (d < pr && d > 1) {
              p.vx += ((p.x - tank.x) / d) * projKb;
              p.vy += ((p.y - tank.y) / d) * projKb;
            }
          });
        }
      }

      // Barrel firing & recoil recovery (or Scavenger Vacuum & Stomach Digestion, or Smol Mini-Tank Squad!)
      const wantsFire = tank.input.fire || (isMe && this.autoFire) || (tank.isRemotePlayer && tank.input.autoFire);
      if (def.scavenger) {
        this.updateScavenger(tank, dt, wantsFire);
      } else {
        tank.vacuumActive = false;
      }
      const specialReloadMult = Math.pow(1.0695, this.getSpecialLevel(tank, 'shellMass'))
        * Math.pow(1.058, this.getSpecialLevel(tank, 'clusterYield'))
        * Math.pow(1.052, this.getSpecialLevel(tank, 'railPierce') + this.getSpecialLevel(tank, 'splitterCount'))
        * Math.pow(1.047, this.getSpecialLevel(tank, 'electricRange'))
        * Math.pow(1.042, this.getSpecialLevel(tank, 'vortexPull') + this.getSpecialLevel(tank, 'bladeArc') + this.getSpecialLevel(tank, 'trapLife') + this.getSpecialLevel(tank, 'rocketSalvo') + this.getSpecialLevel(tank, 'bulletSize'))
        * Math.pow(1.036, this.getSpecialLevel(tank, 'prismPierce') + this.getSpecialLevel(tank, 'ringStorm'))
        * Math.pow(1.031, this.getSpecialLevel(tank, 'scaleMorph') + this.getSpecialLevel(tank, 'helixOrbit'))
        * Math.pow(0.915, this.getSpecialLevel(tank, 'rapidFire'));
      const basePeriod = (0.56 * Math.pow(0.915, tank.stats.reload) * specialReloadMult)
        / (isMe ? (this.admin.infReload ? 3.5 : 1) * this.admin.reloadMult : 1);

      if (def.smol) {
        this.updateSmolSquad(tank, dt, wantsFire, basePeriod);
        if (!def.smolBossCore) continue;
      }

      // Shotgun Mini Circular Charge Dial: fills smoothly while holding click (7s base to full),
      // holds 100% FOREVER while holding click, and blasts 1 -> 20+ randomized pellets on click release!
      const sgCfg = def.shotgun || null;
      if (sgCfg) {
        if (!tank.barrelRecoil || tank.barrelRecoil.length !== def.barrels.length) {
          tank.barrelRecoil = def.barrels.map(() => 0);
        }
        tank.shotgunCooldown = Math.max(0, (tank.shotgunCooldown || 0) - dt);
        const spChoke = this.getSpecialLevel(tank, 'shotgunChoke');
        const reloadHelp = 1 + (tank.stats.reload || 0) * 0.045;
        const adminBoost = isMe ? ((this.admin.infReload ? 3.5 : 1) * (this.admin.reloadMult || 1)) : 1;
        const sgRate = (1 / (sgCfg.chargeTime || 7.0)) * reloadHelp * (1 + spChoke * 0.10) * adminBoost;

        if (wantsFire) {
          if (tank.shotgunCooldown <= 0) {
            tank.shotgunCharge = Math.min(1, (tank.shotgunCharge || 0) + dt * sgRate);
            const handsFreeAuto = isMe && this.autoFire && !tank.input.fire;
            const botDualRelease = !isMe && !tank.isRemotePlayer && !!sgCfg.dualFire;
            if (tank.shotgunCharge >= 1 && (handsFreeAuto || botDualRelease)) {
              this.fireShotgunBlast(tank, def, 1.0);
              tank.shotgunCharge = 0;
              tank.shotgunCooldown = 0.24;
            }
          }
        } else if ((tank.shotgunCharge || 0) > 0.001) {
          this.fireShotgunBlast(tank, def, tank.shotgunCharge);
          tank.shotgunCharge = 0;
          tank.shotgunCooldown = 0.20;
        }
      }

      const skipMainBarrels = (def.smol && def.smolLittleGuysOnly) || (sgCfg && !sgCfg.dualFire);

      // Bloated Pressure Bar: fills while NOT shooting, drains while shooting in rapid cluster spurts that slow down as ammo runs out, firing slowly when empty!
      let bloatPeriodMult = 1;
      let bloatShotCharge = 0;
      const bCfg = def.bloated || null;
      const spBloat = bCfg ? this.getSpecialLevel(tank, 'bloatReservoir') : 0;
      if (bCfg && !skipMainBarrels) {
        const reloadHelp = 1 + (tank.stats.reload || 0) * 0.055;
        const infBoost = (isMe && this.admin.infReload) ? 3.2 : 1;
        const chargeRate = (1 / (bCfg.chargeTime || 2.30)) * reloadHelp * (1 + spBloat * 0.14) * infBoost;
        const drainRate = (1 / (bCfg.drainTime || 1.75)) / (1 + spBloat * 0.16);
        const emptyMult = (bCfg.emptyMult ?? bCfg.slowMult ?? 2.05) * (1 + spBloat * 0.04);
        const burstMult = bCfg.burstMult ?? bCfg.fastMult ?? 0.34;
        const prevCharge = clamp(tank.bloatCharge || 0, 0, 1);

        if (!wantsFire) {
          if ((tank.bloatRefillDelay || 0) > 0) {
            tank.bloatRefillDelay = Math.max(0, tank.bloatRefillDelay - dt);
          } else {
            tank.bloatCharge = Math.min(1, prevCharge + dt * chargeRate);
            if (prevCharge < 0.995 && tank.bloatCharge >= 0.995) {
              this.spawnRingFx(tank.x, tank.y, tank.radius * 0.72, tank.radius * 1.92, bCfg.color || '#38bdf8');
            }
          }
          tank.bloatSpurtPhase = 0;
        } else {
          tank.bloatRefillDelay = 0.16;
          bloatShotCharge = prevCharge;
          if (prevCharge > 0.001) {
            tank.bloatSpurtPhase = (tank.bloatSpurtPhase || 0) + dt * (10 + prevCharge * 11);
            tank.bloatCharge = Math.max(0, prevCharge - dt * drainRate);
          } else {
            tank.bloatCharge = 0;
          }
        }

        const effC = wantsFire ? bloatShotCharge : (tank.bloatCharge || 0);
        if (effC <= 0.002) {
          bloatPeriodMult = emptyMult;
        } else {
          const curve = Math.pow(effC, 0.70);
          bloatPeriodMult = emptyMult - (emptyMult - burstMult) * curve;
        }
      }

      // Keep multi-barrel phase spacing (e.g. Streamliner 0.0 / 0.2 / 0.4 / 0.6 / 0.8) rock-solid even when Reload changes!
      if (!bCfg && !skipMainBarrels && tank.lastBarrelPeriod > 0 && Math.abs(basePeriod - tank.lastBarrelPeriod) > 0.0005) {
        const scale = basePeriod / tank.lastBarrelPeriod;
        for (let i = 0; i < def.barrels.length; i++) {
          if (tank.barrelTimers[i] > 0) tank.barrelTimers[i] *= scale;
        }
      }
      tank.lastBarrelPeriod = basePeriod;

      // On fresh fire trigger (idle -> firing), phase-lock all ready barrels to their exact delay phase (even after brief pauses!) so Streamliner NEVER collapses into bursts!
      if (!tank.barrelTimers || tank.barrelTimers.length !== def.barrels.length) {
        tank.barrelTimers = def.barrels.map(() => 0);
      }
      if (!tank.barrelRecoil || tank.barrelRecoil.length !== def.barrels.length) {
        tank.barrelRecoil = def.barrels.map(() => 0);
      }
      const startedFiring = wantsFire && !tank.wasFiring;
      tank.wasFiring = wantsFire;

      // Bloated fresh click with stored pressure: unleash the opening cluster spurt right away & apply honest tap-fire drain floor!
      if (bCfg && !skipMainBarrels && startedFiring && bloatShotCharge >= 0.12) {
        tank.bloatCharge = Math.max(0, tank.bloatCharge - 0.035 / (1 + spBloat * 0.16));
        for (let i = 0; i < def.barrels.length; i++) {
          const br0 = def.barrels[i];
          if (br0.decorative || ALL_DRONE_KINDS.has(br0.proj)) continue;
          const p0 = Math.max(0.045, basePeriod * bloatPeriodMult * br0.reload);
          tank.barrelTimers[i] = Math.min(tank.barrelTimers[i], (br0.delay || 0) * Math.min(0.14, p0 * 0.45));
        }
      }

      // If starting to fire while some staggered barrels are still cooling down, anchor ready barrels to the same modulo phase
      let startPhase = 0;
      if (startedFiring && !bCfg && !skipMainBarrels) {
        for (let i = 0; i < def.barrels.length; i++) {
          const br0 = def.barrels[i];
          if (br0.decorative || ALL_DRONE_KINDS.has(br0.proj)) continue;
          if (tank.barrelTimers[i] > 0) {
            const p0 = Math.max(0.045, basePeriod * br0.reload);
            startPhase = (((tank.barrelTimers[i] - (br0.delay || 0) * p0) % p0) + p0) % p0;
            break;
          }
        }
      }

      for (let i = 0; i < def.barrels.length; i++) {
        const br = def.barrels[i];
        tank.barrelRecoil[i] = Math.max(0, (tank.barrelRecoil[i] || 0) - dt * 6.5);
        if (skipMainBarrels || br.decorative) continue;
        const period = Math.max(0.045, basePeriod * bloatPeriodMult * br.reload);
        const autoSpawnDrone = ALL_DRONE_KINDS.has(br.proj);
        if (startedFiring && !autoSpawnDrone && !bCfg && tank.barrelTimers[i] <= 0) {
          tank.barrelTimers[i] = ((br.delay || 0) * period + startPhase) % period;
        }
        tank.barrelTimers[i] -= dt;
        if ((wantsFire || autoSpawnDrone) && tank.barrelTimers[i] <= 0) {
          // Carry sub-frame remainder & interpolate bullet spawn so staggered stream barrels never drift or clump!
          const rem = Math.max(-period * 0.45, tank.barrelTimers[i]);
          let bloatShot = null;
          if (bCfg) {
            const maxSp = br.spurtCap != null ? br.spurtCap : (bCfg.spurtMax || 4);
            let spurtCount = 1;
            if (bloatShotCharge > 0.02 && maxSp > 1) {
              const isStarterBloat = typeof def.tier === 'number' && def.tier <= 3;
              const bonus = maxSp >= 3 ? spBloat * 0.38 : spBloat * 0.22;
              const raw = 1 + (maxSp - 1 + bonus) * Math.pow(bloatShotCharge, 0.65);
              const flutter = 0.28 * Math.sin((tank.bloatSpurtPhase || 0) + i * 1.4);
              const capSp = isStarterBloat ? maxSp : (maxSp + 2);
              spurtCount = Math.max(1, Math.min(capSp, Math.round(raw + flutter)));
              if (!isStarterBloat && startedFiring && bloatShotCharge >= 0.72 && maxSp >= 2) {
                spurtCount = Math.min(capSp, spurtCount + 1);
              }
            }
            bloatShot = { charge: bloatShotCharge, spurtCount, cfg: bCfg };
          }
          this.fireBarrel(tank, br, i, Math.min(dt, Math.max(0, -rem)), bloatShot);
          if (bCfg && bloatShotCharge > 0.04) {
            // Rhythmic pressurized spurt cadence that progressively widens & slows down as the bar empties!
            const rhythm = 0.84 + 0.32 * (0.5 + 0.5 * Math.sin((tank.bloatSpurtPhase || 0) * 1.35 + i * 0.9));
            tank.barrelTimers[i] = Math.max(0.045, period * rhythm) + rem * 0.5;
          } else {
            tank.barrelTimers[i] = period + rem;
          }
        } else if (!wantsFire && !autoSpawnDrone && tank.barrelTimers[i] < 0) {
          tank.barrelTimers[i] = 0;
        }
      }

      // Auto-Turrets (with Auto-Aim Optics special stat bonus!)
      if (def.turrets && def.turrets.length) {
        if (!tank.turretTimers || tank.turretTimers.length !== def.turrets.length) {
          tank.turretTimers = def.turrets.map(() => 0);
        }
        if (!tank.turretAngles || tank.turretAngles.length !== def.turrets.length) {
          tank.turretAngles = def.turrets.map((tur) => tank.angle + tur.offsetAngle);
        }
        const spTurret = this.getSpecialLevel(tank, 'turretLock');
        const rangeMult = 1 + spTurret * 0.16;
        const reloadMult = Math.pow(0.91, spTurret);
        for (let i = 0; i < def.turrets.length; i++) {
          const tur = def.turrets[i];
          tank.turretTimers[i] -= dt;
          const target = this.findNearestTarget(tank, (tur.range || 520) * rangeMult);
          if (target) {
            const worldOff = tank.angle + tur.offsetAngle;
            const tx = tank.x + Math.cos(worldOff) * tur.offsetR * tank.radius;
            const ty = tank.y + Math.sin(worldOff) * tur.offsetR * tank.radius;
            const desired = Math.atan2(target.y - ty, target.x - tx);
            tank.turretAngles[i] = wrapAngle(tank.turretAngles[i] + wrapAngle(desired - tank.turretAngles[i]) * turretLerp);
            if (tank.turretTimers[i] <= 0) {
              this.fireAutoTurret(tank, tur, i, target);
              tank.turretTimers[i] = Math.max(0.08, basePeriod * tur.reload * reloadMult);
            }
          } else {
            tank.turretAngles[i] = wrapAngle(tank.turretAngles[i] + 0.8 * dt);
          }
        }
      }

      // Auto 12 Orbiting Hitbox Circles (each orbits around the hull, acts as part of tank hitbox, and auto-fires its own cannon!)
      if (tank.orbitPods && tank.orbitPods.length) {
        const spTurret = this.getSpecialLevel(tank, 'turretLock');
        const rangeMult = 1 + spTurret * 0.16;
        const reloadMult = Math.pow(0.91, spTurret);
        const orbitR = tank.radius * 2.25;
        const podR = Math.max(12, tank.radius * 0.48);
        for (let i = 0; i < tank.orbitPods.length; i++) {
          const pod = tank.orbitPods[i];
          pod.orbitAngle = wrapAngle(pod.orbitAngle + 1.05 * dt);
          pod.x = clamp(tank.x + Math.cos(pod.orbitAngle) * orbitR, podR, this.arenaW - podR);
          pod.y = clamp(tank.y + Math.sin(pod.orbitAngle) * orbitR, podR, this.arenaH - podR);
          pod.radius = podR;
          pod.recoil = Math.max(0, (pod.recoil || 0) - dt * 6.5);
          pod.turretTimer -= dt;
          const target = this.findNearestTargetFrom(tank, pod.x, pod.y, 580 * rangeMult);
          if (target) {
            const desired = Math.atan2(target.y - pod.y, target.x - pod.x);
            pod.turretAngle = wrapAngle(pod.turretAngle + wrapAngle(desired - pod.turretAngle) * turretLerp);
            if (pod.turretTimer <= 0) {
              this.fireOrbitPodTurret(tank, pod, target);
              pod.turretTimer = Math.max(0.08, basePeriod * 0.80 * reloadMult);
            }
          } else {
            pod.turretAngle = wrapAngle(pod.turretAngle + 0.95 * dt);
          }
        }
      }

      // Combat Healing Lockout: tanks cannot heal until 2.5s after taking any damage (Hyper-Regen kicks in at 16s!)
      if (tank.hp < tank.maxHp && tank.hp > 0) {
        const noDmgSec = this.simTime - tank.lastDamageAt;
        if (noDmgSec >= 2.5) {
          const hyper = noDmgSec >= 16 ? 0.14 : 0;
          const baseReg = 0.008 + tank.stats.regen * 0.014;
          tank.hp = Math.min(tank.maxHp, tank.hp + tank.maxHp * (baseReg + hyper) * dt);
        }
      }
    }

    // 3. Update Polygons & Nest Crashers (with smooth spawn fade-in!)
    const crashDrag = Math.pow(0.92, dt * 60);
    const polyDrag = Math.pow(0.96, dt * 60);
    for (const poly of this.polygons) {
      if (poly.alpha < 1) poly.alpha = Math.min(1, poly.alpha + dt * 1.35);
      if (poly.hitFlash > 0) poly.hitFlash = Math.max(0, poly.hitFlash - dt);
      if (poly.scavImmune > 0) poly.scavImmune = Math.max(0, poly.scavImmune - dt);
      if (poly.isCrasher) {
        // Pink Crashers chase any nearby tank inside or near the Pentagon Nest (Green-Zone Crashers are much fiercer & ignore Mutants!)
        let chase = null;
        let chaseD = poly.inGreenZone ? 720 : 430;
        for (const t of this.tanks) {
          if (!t.alive || t.isBoss || t.stealthAlpha < 0.25 || (poly.inGreenZone && t.isMutant)) continue;
          const d = Math.hypot(t.x - poly.x, t.y - poly.y);
          if (d < chaseD) { chaseD = d; chase = t; }
        }
        if (chase) {
          const a = Math.atan2(chase.y - poly.y, chase.x - poly.x);
          const crashAccel = poly.inGreenZone ? 580 : 420;
          poly.vx += Math.cos(a) * crashAccel * dt;
          poly.vy += Math.sin(a) * crashAccel * dt;
          poly.angle = a;
        }
        poly.vx *= crashDrag;
        poly.vy *= crashDrag;
      } else {
        poly.angle += poly.spin * dt;
        if (poly.dim >= 3) {
          poly.rotX += poly.spinX * dt;
          poly.rotY += poly.spinY * dt;
          poly.rotZ += poly.spin * 0.55 * dt;
          if (poly.dim === 4) poly.rotW += poly.spinW * dt;
        }
        poly.vx *= polyDrag;
        poly.vy *= polyDrag;
      }
      poly.x = clamp(poly.x + poly.vx * dt, poly.radius + 8, this.arenaW - poly.radius - 8);
      poly.y = clamp(poly.y + poly.vy * dt, poly.radius + 8, this.arenaH - poly.radius - 8);
      this.resolveCircleWalls(poly);
    }

    // 3B. Update Broken XP Shards & Launched Tank Cannons (collectible XP drops!)
    if (this.shards.length) {
      const shardDrag = Math.pow(0.92, dt * 60);
      const shardSpinDrag = Math.pow(0.955, dt * 60);
      let anyRemoved = false;

      for (const sh of this.shards) {
        sh.life -= dt;
        if (sh.life <= 0) {
          sh.collected = true;
          anyRemoved = true;
          continue;
        }
        if (sh.pickupDelay > 0) sh.pickupDelay = Math.max(0, sh.pickupDelay - dt);

        // Magnetic pickup pull & collection by nearby alive non-boss tanks (including every alive Smol mini-tank!)
        let pulled = false;
        if (sh.pickupDelay <= 0) {
          let nearestTank = null;
          let nearestDist = Infinity;
          let nearestPullR = 0;
          let nearestX = 0;
          let nearestY = 0;
          let nearestCollectR = 0;

          for (const t of this.tanks) {
            if (!t.alive || t.isBoss) continue;
            const tDef = TANKS[t.classId];
            if (tDef?.smol && t.smolUnits && t.smolUnits.length) {
              for (let ui = 0; ui < t.smolUnits.length; ui++) {
                const u = t.smolUnits[ui];
                if (!u.alive) continue;
                const pullR = u.radius * 2.6 + sh.radius + (sh.kind === 'cannon' ? 58 : 46);
                const dx = u.x - sh.x;
                const dy = u.y - sh.y;
                const d2 = dx * dx + dy * dy;
                if (d2 <= pullR * pullR) {
                  const d = Math.sqrt(d2);
                  if (d < nearestDist) {
                    nearestDist = d;
                    nearestTank = t;
                    nearestPullR = pullR;
                    nearestX = u.x;
                    nearestY = u.y;
                    nearestCollectR = u.radius + sh.radius + 9;
                  }
                }
              }
              if (!tDef.smolBossCore) continue;
            }
            const scavBonus = tDef?.scavenger ? (95 + (t.stats.vacuumRange || 0) * 18) : 0;
            const pullR = t.radius * 2.35 + sh.radius + (sh.kind === 'cannon' ? 68 : 54) + scavBonus;
            const dx = t.x - sh.x;
            const dy = t.y - sh.y;
            const d2 = dx * dx + dy * dy;
            if (d2 <= pullR * pullR) {
              const d = Math.sqrt(d2);
              if (d < nearestDist) {
                nearestDist = d;
                nearestTank = t;
                nearestPullR = pullR;
                nearestX = t.x;
                nearestY = t.y;
                nearestCollectR = t.radius + sh.radius + 8;
              }
            }
          }

          if (nearestTank) {
            if (nearestDist <= nearestCollectR) {
              this.grantXp(nearestTank, sh.xp);
              const popCol = sh.kind === 'cannon' ? lightenHex(sh.barrelColor || sh.color || COLORS.barrel, 0.48) : lightenHex(sh.color, 0.48);
              this.spawnRingFx(sh.x, sh.y, sh.radius * 0.4, sh.radius * 1.9, popCol);
              if (nearestTank === this.player) {
                sfx.playPickup(sh.xp >= 150 || sh.kind === 'cannon');
              }
              sh.collected = true;
              anyRemoved = true;
              continue;
            }
            // Smooth responsive magnetic scoop pull into the tank or Smol mini-tank!
            const d = Math.max(1, nearestDist);
            const pullStrength = 760 + (1 - d / nearestPullR) * 1480;
            sh.vx += ((nearestX - sh.x) / d) * pullStrength * dt;
            sh.vy += ((nearestY - sh.y) / d) * pullStrength * dt;
            pulled = true;
          }
        }

        if (!pulled) {
          sh.vx *= shardDrag;
          sh.vy *= shardDrag;
        } else {
          const spd = Math.hypot(sh.vx, sh.vy);
          if (spd > 680) {
            sh.vx = (sh.vx / spd) * 680;
            sh.vy = (sh.vy / spd) * 680;
          }
        }
        sh.vAngle *= shardSpinDrag;
        // Subtle idle drift-wobble spin so broken pieces & detached cannons feel alive on the floor
        sh.angle += (sh.vAngle + Math.sin(this.simTime * 1.6 + sh.phase) * 0.14) * dt;
        sh.x = clamp(sh.x + sh.vx * dt, sh.radius + 6, this.arenaW - sh.radius - 6);
        sh.y = clamp(sh.y + sh.vy * dt, sh.radius + 6, this.arenaH - sh.radius - 6);
        this.resolveCircleWalls(sh);
      }

      if (anyRemoved) {
        this.shards = this.shards.filter((s) => !s.collected && s.life > 0);
      }
    }

    // 4. Update Projectiles (Drones, Revived Shapes, Minions, Traps, Missiles, Vortexes, Boomerangs, Splitters, Electric Gates, Bullets)
    const ownerMap = this.tankById;
    const trapDrag = Math.pow(0.88, dt * 60);
    const vortexDrag = Math.pow(0.975, dt * 60);
    const clusterDrag = Math.pow(0.985, dt * 60);
    const bulletDrag = Math.pow(0.992, dt * 60);
    const projCount = this.projectiles.length;

    for (let pi = 0; pi < projCount; pi++) {
      const p = this.projectiles[pi];
      p.age += dt;
      if (p.kind !== 'scavHoming') p.life -= dt;
      if (p.hitCooldowns) {
        for (const [k, v] of p.hitCooldowns.entries()) {
          if (v - dt <= 0) p.hitCooldowns.delete(k);
          else p.hitCooldowns.set(k, v - dt);
        }
      }
      if (p.tankHitCooldowns) {
        for (const [k, v] of p.tankHitCooldowns.entries()) {
          if (v - dt <= 0) p.tankHitCooldowns.delete(k);
          else p.tankHitCooldowns.set(k, v - dt);
        }
      }
      if (p.zapHitCooldowns) {
        for (const [k, v] of p.zapHitCooldowns.entries()) {
          if (v - dt <= 0) p.zapHitCooldowns.delete(k);
          else p.zapHitCooldowns.set(k, v - dt);
        }
      }

      const owner = ownerMap.get(p.ownerId);

      if (ALL_DRONE_KINDS.has(p.kind)) {
        if (!owner || !owner.alive) { p.life = 0; continue; }
        if (owner.domainStunned) { p.vx *= 0.7; p.vy *= 0.7; continue; }
        const baseDroneSpd = p.kind === 'swarm' ? 420
          : p.kind === 'triDrone' ? 335
          : p.kind === 'octaDrone' ? 215
          : p.kind === 'pentaDrone' ? 235
          : 275;
        const droneSpdBonus = 1 + this.getSpecialLevel(owner, 'droneCap') * 0.09;
        const maxSpd = (baseDroneSpd + owner.stats.bulletSpd * 34) * droneSpdBonus;

        let tx, ty;
        let repelling = false;
        if (p.kind === 'swarm') {
          const foe = this.findNearestTarget(owner, 620);
          if (foe) { tx = foe.x; ty = foe.y; }
          else { tx = owner.input.aimX; ty = owner.input.aimY; }
        } else if (owner.input.repel) {
          repelling = true;
          tx = owner.input.aimX;
          ty = owner.input.aimY;
        } else if (owner.input.fire || (owner === this.player && this.autoFire)) {
          tx = owner.input.aimX;
          ty = owner.input.aimY;
        } else {
          // Smart idle: auto-attack close enemy/polygon, else orbit owner cleanly!
          const foe = this.findNearestTarget(owner, 380);
          if (foe) {
            tx = foe.x;
            ty = foe.y;
          } else {
            const orbitA = this.simTime * 1.4 + p.id * 1.1;
            const orbitR = owner.radius * 2.5 + 24;
            tx = owner.x + Math.cos(orbitA) * orbitR;
            ty = owner.y + Math.sin(orbitA) * orbitR;
          }
        }

        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const dir = repelling ? -1 : 1;
        p.vx += (dx / dist) * dir * maxSpd * 4.8 * dt;
        p.vy += (dy / dist) * dir * maxSpd * 4.8 * dt;

        // Clamp top flight speed
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > maxSpd) { p.vx = (p.vx / spd) * maxSpd; p.vy = (p.vy / spd) * maxSpd; }
        p.angle = Math.atan2(p.vy, p.vx);

        // Factory / Foundry Armed Minions shoot mini-bullets at nearest target!
        if (p.kind === 'minion') {
          p.subFireTimer -= dt;
          if (p.subFireTimer <= 0) {
            p.subFireTimer = 0.55;
            const mTarget = this.findNearestTarget(owner, 460) || { x: tx, y: ty };
            const ma = Math.atan2(mTarget.y - p.y, mTarget.x - p.x);
            p.angle = ma;
            this.projectiles.push({
              id: NEXT_ID++,
              kind: 'bullet',
              ownerId: p.ownerId,
              ownerName: p.ownerName,
              team: p.team,
              color: p.color,
              x: p.x + Math.cos(ma) * p.radius * 1.4,
              y: p.y + Math.sin(ma) * p.radius * 1.4,
              vx: Math.cos(ma) * 430,
              vy: Math.sin(ma) * 430,
              angle: ma,
              radius: 6.5,
              hp: p.maxHp * 0.32,
              maxHp: p.maxHp * 0.32,
              dmg: p.dmg * 0.44,
              kbPower: 0.65 * (0.42 + (owner.stats.knockback || 0) * 0.28),
              life: 1.25,
              maxLife: 1.25,
              alpha: 1,
              age: 0,
            });
          }
        }
      } else if (p.kind === 'trap') {
        p.vx *= trapDrag;
        p.vy *= trapDrag;
        p.angle += 0.35 * dt;
      } else if (p.kind === 'boomerang') {
        const bBonus = p.bladeBonus || 0;
        p.angle += (11.5 + bBonus * 1.4) * dt;
        if (owner && owner.alive && p.age > 0.42 + bBonus * 0.04) {
          // Curve back smoothly toward owner!
          const dx = owner.x - p.x;
          const dy = owner.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          p.vx += (dx / d) * (980 + bBonus * 90) * dt;
          p.vy += (dy / d) * (980 + bBonus * 90) * dt;
          const spd = Math.hypot(p.vx, p.vy);
          const capSpd = 640 + bBonus * 60;
          if (spd > capSpd) { p.vx = (p.vx / spd) * capSpd; p.vy = (p.vy / spd) * capSpd; }
          if (p.age > 0.9 && d < owner.radius + p.radius + 14) {
            p._caught = true;
            p.life = 0; // caught cleanly!
          }
        }
      } else if (p.kind === 'vortexOrb') {
        p.vx *= vortexDrag;
        p.vy *= vortexDrag;
        // Real gravitational radial pull on nearby polygons, broken shards & enemy tanks (spatial-grid accelerated!)
        const pullR = p.radius * 5.2 * (p.vortexRadiusMult || 1);
        const pullR2 = pullR * pullR;
        const strength = 420 * (p.vortexPull || 1);
        this.forEachNear('polys', p.x, p.y, pullR, (poly) => {
          const dx = p.x - poly.x;
          const dy = p.y - poly.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2 && d2 > 64) {
            const d = Math.sqrt(d2);
            const f = (1 - d / pullR) * strength * dt;
            poly.vx += (dx / d) * f;
            poly.vy += (dy / d) * f;
          }
        });
        this.forEachNear('shards', p.x, p.y, pullR, (sh) => {
          const dx = p.x - sh.x;
          const dy = p.y - sh.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2 && d2 > 36) {
            const d = Math.sqrt(d2);
            const f = (1 - d / pullR) * strength * 1.15 * dt;
            sh.vx += (dx / d) * f;
            sh.vy += (dy / d) * f;
          }
        });
        this.forEachNear('tanks', p.x, p.y, pullR, (other) => {
          if (!other.alive || other.id === p.ownerId || (p.team && other.team === p.team)) return;
          const dx = p.x - other.x;
          const dy = p.y - other.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2 && d2 > 100) {
            const d = Math.sqrt(d2);
            const f = (1 - d / pullR) * strength * 0.72 * dt;
            other.vx += (dx / d) * f;
            other.vy += (dy / d) * f;
          }
        });
        if (p.life <= 0) {
          this.spawnRingFx(p.x, p.y, p.radius, pullR * 0.65, p.color);
        }
      } else if (p.kind === 'missile') {
        // Authentic Diep.io Rocketeer: accelerates forward + fires rapid propulsion bullets out its rear grey thruster!
        p.angle = Math.atan2(p.vy, p.vx);
        const curSpd = Math.hypot(p.vx, p.vy);
        if (curSpd < 880) {
          p.vx += Math.cos(p.angle) * 270 * dt;
          p.vy += Math.sin(p.angle) * 270 * dt;
        }
        p.subFireTimer -= dt;
        if (p.subFireTimer <= 0 && this.projectiles.length < 950) {
          const rB = p.rocketBonus || 0;
          const rPow = 1 + rB * 0.14;
          p.subFireTimer = 0.15 / (1 + rB * 0.16);
          const back = p.angle + Math.PI + (Math.random() - 0.5) * 0.34;
          this.projectiles.push({
            id: NEXT_ID++,
            kind: 'bullet',
            ownerId: p.ownerId,
            ownerName: p.ownerName,
            ownerClass: p.ownerClass,
            team: p.team,
            color: p.color,
            x: p.x + Math.cos(back) * p.radius * 1.15,
            y: p.y + Math.sin(back) * p.radius * 1.15,
            vx: Math.cos(back) * 270,
            vy: Math.sin(back) * 270,
            angle: back,
            radius: Math.max(4.5, p.radius * 0.42),
            hp: p.maxHp * 0.22 * rPow,
            maxHp: p.maxHp * 0.22 * rPow,
            dmg: p.dmg * 0.28 * rPow,
            kbPower: (p.kbPower || 1) * 0.42,
            life: 0.72,
            maxLife: 0.72,
            alpha: 1,
            age: 0,
          });
        }
      } else if (p.kind === 'skimmerShell') {
        // Authentic Diep.io Skimmer: spins mounted grey side barrels (2/3/4) spraying spiral flank bullets mid-flight!
        p.vx *= Math.pow(0.996, dt * 60);
        p.vy *= Math.pow(0.996, dt * 60);
        const nB = p.subBarrels || 2;
        p.spinAngle = (p.spinAngle ?? p.angle) + (nB >= 3 ? 5.6 : 6.4) * dt;
        p.angle = p.spinAngle;
        p.subFireTimer -= dt;
        if (p.subFireTimer <= 0 && this.projectiles.length < 950) {
          const rB = p.rocketBonus || 0;
          const rPow = 1 + rB * 0.14;
          p.subFireTimer = (nB >= 4 ? 0.19 : nB >= 3 ? 0.17 : 0.14) / (1 + rB * 0.16);
          for (let sb = 0; sb < nB; sb++) {
            const ba = p.spinAngle + (sb * Math.PI * 2) / nB;
            const c = Math.cos(ba), s = Math.sin(ba);
            this.projectiles.push({
              id: NEXT_ID++,
              kind: 'bullet',
              ownerId: p.ownerId,
              ownerName: p.ownerName,
              ownerClass: p.ownerClass,
              team: p.team,
              color: p.color,
              x: p.x + c * p.radius * 1.25,
              y: p.y + s * p.radius * 1.25,
              vx: p.vx * 0.28 + c * 330,
              vy: p.vy * 0.28 + s * 330,
              angle: ba,
              radius: Math.max(4.5, p.radius * 0.40),
              hp: p.maxHp * 0.22 * rPow,
              maxHp: p.maxHp * 0.22 * rPow,
              dmg: p.dmg * 0.26 * rPow,
              kbPower: (p.kbPower || 1) * 0.36,
              life: 0.72,
              maxLife: 0.72,
              alpha: 1,
              age: 0,
            });
          }
        }
      } else if (p.kind === 'gliderShell') {
        // Authentic Diep.io Glider: accelerates smoothly while twin angled rear thruster barrels fire a crisp V-wake!
        p.angle = Math.atan2(p.vy, p.vx);
        const curSpd = Math.hypot(p.vx, p.vy);
        if (curSpd < 740) {
          p.vx += Math.cos(p.angle) * 215 * dt;
          p.vy += Math.sin(p.angle) * 215 * dt;
        }
        p.subFireTimer -= dt;
        if (p.subFireTimer <= 0 && this.projectiles.length < 950) {
          const rB = p.rocketBonus || 0;
          const rPow = 1 + rB * 0.14;
          p.subFireTimer = 0.16 / (1 + rB * 0.16);
          for (const side of [-1, 1]) {
            const ba = p.angle + side * 2.48; // ±142° classic Glider angled thrusters
            const c = Math.cos(ba), s = Math.sin(ba);
            this.projectiles.push({
              id: NEXT_ID++,
              kind: 'bullet',
              ownerId: p.ownerId,
              ownerName: p.ownerName,
              ownerClass: p.ownerClass,
              team: p.team,
              color: p.color,
              x: p.x + c * p.radius * 1.22,
              y: p.y + s * p.radius * 1.22,
              vx: c * 310,
              vy: s * 310,
              angle: ba,
              radius: Math.max(4.5, p.radius * 0.38),
              hp: p.maxHp * 0.20 * rPow,
              maxHp: p.maxHp * 0.20 * rPow,
              dmg: p.dmg * 0.25 * rPow,
              kbPower: (p.kbPower || 1) * 0.36,
              life: 0.76,
              maxLife: 0.76,
              alpha: 1,
              age: 0,
            });
          }
        }
      } else if (p.kind === 'sidewinderShell') {
        // Authentic Sidewinder Rocket: surges forward while weaving in a crisp sinusoidal S-curve & blasting exhaust bullets!
        const bAng = p.baseAngle ?? p.angle;
        const fwd = Math.min(720, (p.cruiseSpd || 380) + p.age * 165);
        const lat = Math.cos(p.age * 7.2) * 255 * (p.waveSign || 1);
        const cf = Math.cos(bAng), sf = Math.sin(bAng);
        p.vx = cf * fwd - sf * lat;
        p.vy = sf * fwd + cf * lat;
        p.angle = Math.atan2(p.vy, p.vx);
        p.subFireTimer -= dt;
        if (p.subFireTimer <= 0 && this.projectiles.length < 950) {
          const rB = p.rocketBonus || 0;
          const rPow = 1 + rB * 0.14;
          p.subFireTimer = 0.15 / (1 + rB * 0.16);
          const back = p.angle + Math.PI + (Math.random() - 0.5) * 0.22;
          this.projectiles.push({
            id: NEXT_ID++,
            kind: 'bullet',
            ownerId: p.ownerId,
            ownerName: p.ownerName,
            ownerClass: p.ownerClass,
            team: p.team,
            color: p.color,
            x: p.x + Math.cos(back) * p.radius * 1.20,
            y: p.y + Math.sin(back) * p.radius * 1.20,
            vx: Math.cos(back) * 250,
            vy: Math.sin(back) * 250,
            angle: back,
            radius: Math.max(4.5, p.radius * 0.40),
            hp: p.maxHp * 0.21 * rPow,
            maxHp: p.maxHp * 0.21 * rPow,
            dmg: p.dmg * 0.26 * rPow,
            kbPower: (p.kbPower || 1) * 0.40,
            life: 0.68,
            maxLife: 0.68,
            alpha: 1,
            age: 0,
          });
        }
      } else if (p.kind === 'autoShell') {
        // Diep Auto-Bullet / Turret Shell: cruises smoothly while its mounted roof mini-turret tracks & shoots nearby enemies!
        p.vx *= Math.pow(0.996, dt * 60);
        p.vy *= Math.pow(0.996, dt * 60);
        p.angle = Math.atan2(p.vy, p.vx);
        const scanR = 320;
        const scanR2 = scanR * scanR;
        let target = null;
        let bestD2 = scanR2;
        for (const t of this.tanks) {
          if (!t.alive || t.id === p.ownerId || (p.team && t.team === p.team) || (t.stealthAlpha ?? 1) < 0.22) continue;
          const d2 = (t.x - p.x) ** 2 + (t.y - p.y) ** 2;
          if (d2 < bestD2) { bestD2 = d2; target = t; }
        }
        if (!target) {
          for (const sh of this.polygons) {
            if (sh.hp <= 0) continue;
            const d2 = (sh.x - p.x) ** 2 + (sh.y - p.y) ** 2;
            if (d2 < bestD2) { bestD2 = d2; target = sh; }
          }
        }
        if (target) {
          const wantA = Math.atan2(target.y - p.y, target.x - p.x);
          const diff = Math.atan2(Math.sin(wantA - (p.turretAngle ?? p.angle)), Math.cos(wantA - (p.turretAngle ?? p.angle)));
          p.turretAngle = (p.turretAngle ?? p.angle) + diff * Math.min(1, dt * 14);
        } else {
          p.turretAngle = (p.turretAngle ?? p.angle) + 2.4 * dt;
        }
        p.subFireTimer -= dt;
        if (target && p.subFireTimer <= 0 && this.projectiles.length < 950) {
          p.subFireTimer = 0.24;
          const ta = p.turretAngle;
          const c = Math.cos(ta), s = Math.sin(ta);
          this.projectiles.push({
            id: NEXT_ID++,
            kind: 'bullet',
            ownerId: p.ownerId,
            ownerName: p.ownerName,
            ownerClass: p.ownerClass,
            team: p.team,
            color: p.color,
            x: p.x + c * p.radius * 1.15,
            y: p.y + s * p.radius * 1.15,
            vx: p.vx * 0.22 + c * 490,
            vy: p.vy * 0.22 + s * 490,
            angle: ta,
            radius: Math.max(4.5, p.radius * 0.38),
            hp: p.maxHp * 0.24,
            maxHp: p.maxHp * 0.24,
            dmg: p.dmg * 0.30,
            kbPower: (p.kbPower || 1) * 0.34,
            life: 0.90,
            maxLife: 0.90,
            alpha: 1,
            age: 0,
          });
        }
      } else if (p.kind === 'trapShell') {
        // Diep Trap-Shell: cruises smoothly while its rear flared Trapper barrel drops interlocking mini Diep Traps!
        p.vx *= Math.pow(0.995, dt * 60);
        p.vy *= Math.pow(0.995, dt * 60);
        p.angle = Math.atan2(p.vy, p.vx);
        p.subFireTimer -= dt;
        if (p.subFireTimer <= 0 && this.projectiles.length < 950) {
          p.subFireTimer = 0.26;
          const back = p.angle + Math.PI + (Math.random() - 0.5) * 0.45;
          this.projectiles.push({
            id: NEXT_ID++,
            kind: 'trap',
            ownerId: p.ownerId,
            ownerName: p.ownerName,
            ownerClass: p.ownerClass,
            team: p.team,
            color: p.color,
            x: p.x + Math.cos(back) * p.radius * 1.15,
            y: p.y + Math.sin(back) * p.radius * 1.15,
            vx: Math.cos(back) * 145,
            vy: Math.sin(back) * 145,
            angle: Math.random() * Math.PI * 2,
            radius: Math.max(7.5, p.radius * 0.62),
            hp: p.maxHp * 0.42,
            maxHp: p.maxHp * 0.42,
            dmg: p.dmg * 0.36,
            kbPower: (p.kbPower || 1) * 0.45,
            life: 5.2,
            maxLife: 5.2,
            alpha: 1,
            age: 0,
          });
        }
      } else if (p.kind === 'swarmPod') {
        // Diep Carrier Swarm-Pod: cruises forward while its twin angled side Drone bays hatch homing mini Swarm triangles!
        p.vx *= Math.pow(0.996, dt * 60);
        p.vy *= Math.pow(0.996, dt * 60);
        p.angle = Math.atan2(p.vy, p.vx);
        p.subFireTimer -= dt;
        if (p.subFireTimer <= 0 && this.projectiles.length < 950) {
          p.subFireTimer = 0.30;
          for (const side of [-1, 1]) {
            const ba = p.angle + side * 2.20;
            const c = Math.cos(ba), s = Math.sin(ba);
            this.projectiles.push({
              id: NEXT_ID++,
              kind: 'swarm',
              ownerId: p.ownerId,
              ownerName: p.ownerName,
              ownerClass: p.ownerClass,
              team: p.team,
              color: p.color,
              x: p.x + c * p.radius * 1.18,
              y: p.y + s * p.radius * 1.18,
              vx: c * 320,
              vy: s * 320,
              angle: ba,
              radius: Math.max(5.5, p.radius * 0.44),
              hp: p.maxHp * 0.24,
              maxHp: p.maxHp * 0.24,
              dmg: p.dmg * 0.28,
              kbPower: (p.kbPower || 1) * 0.32,
              life: 2.35,
              maxLife: 2.35,
              alpha: 1,
              age: 0,
            });
          }
        }
      } else if (p.kind === 'clusterBomb') {
        p.angle += 2.2 * dt;
        p.vx *= clusterDrag;
        p.vy *= clusterDrag;
        if (p.life <= 0) this.detonateCluster(p);
      } else if (p.kind === 'splitShell') {
        // Stratagier / Grand Stratagier large shell: flies cleanly, then splits at 2.0s into pointy diagonal darts!
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        if (Math.hypot(p.vx, p.vy) > 10) p.angle = Math.atan2(p.vy, p.vx);
        if (p.age >= (p.splitDelay || 2.0) || p.life <= 0) {
          this.splitStratagierShell(p);
          p.life = 0;
          p._caught = true;
          continue;
        }
      } else if (p.kind === 'caltropShell') {
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        p.angle += 2.6 * dt;
        if (p.age >= (p.splitDelay || 1.8) || p.life <= 0) {
          this.splitCaltropShell(p);
          p.life = 0;
          p._caught = true;
          continue;
        }
      } else if (p.kind === 'ricochetShell') {
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        if (Math.hypot(p.vx, p.vy) > 10) p.angle = Math.atan2(p.vy, p.vx);
        if (p.age >= (p.splitDelay || 2.0) || p.life <= 0) {
          this.splitRicochetShell(p);
          p.life = 0;
          p._caught = true;
          continue;
        }
      } else if (p.kind === 'tripwireShell') {
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        if (Math.hypot(p.vx, p.vy) > 10) p.angle = Math.atan2(p.vy, p.vx);
        if (p.age >= (p.splitDelay || 1.5) || p.life <= 0) {
          this.splitTripwireShell(p);
          p.life = 0;
          p._caught = true;
          continue;
        }
      } else if (p.kind === 'caltropTrap') {
        const trapDrag = Math.pow(0.90, dt * 60);
        p.vx *= trapDrag;
        p.vy *= trapDrag;
        p.angle += 1.4 * dt;
      } else if (p.kind === 'springMine' || p.kind === 'decoyMine') {
        const mineDrag = Math.pow(0.91, dt * 60);
        p.vx *= mineDrag;
        p.vy *= mineDrag;
        p.angle += (p.kind === 'decoyMine' ? 0.35 : 1.1) * dt;
        if (p.age >= 0.45) {
          p.mineArmed = true;
          const trigR = p.kind === 'decoyMine' ? 118 : 112;
          let tripped = false;
          this.forEachNear('tanks', p.x, p.y, trigR + 75, (t) => {
            if (tripped || !t.alive || t.id === p.ownerId) return;
            if (p.team && t.team && p.team === t.team) return;
            if (this.getTankHitCircle(t, p.x, p.y, trigR)) tripped = true;
          });
          if (tripped) {
            if (p.kind === 'decoyMine') this.detonateDecoyMine(p);
            else this.detonateSpringMine(p);
            p._caught = true;
            continue;
          }
        }
      } else if (p.kind === 'tripwireNode') {
        if (p.age < 0.55) {
          p.gateState = 'fly';
          p.vx *= bulletDrag;
          p.vy *= bulletDrag;
        } else {
          p.gateState = 'armed';
          p.vx = 0;
          p.vy = 0;
        }
      } else if (p.kind === 'splitDart') {
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        if (Math.hypot(p.vx, p.vy) > 10) p.angle = Math.atan2(p.vy, p.vx);
      } else if (p.kind === 'gateShell' || p.kind === 'stasisGateShell') {
        // Electric Gate / Stasis Gate large shell: 2.0s split into linked nodes!
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        if (Math.hypot(p.vx, p.vy) > 10) p.angle = Math.atan2(p.vy, p.vx);
        if (p.age >= (p.splitDelay || 2.0) || p.life <= 0) {
          this.splitElectricGateShell(p);
          p.life = 0;
          p._caught = true;
          continue;
        }
      } else if (p.kind === 'gateNode') {
        // Electric Gate node: flies 0.60s -> stops & flashes until 1.00s -> makes electric fence for 2.00s -> vanishes!
        const stopAt = p.gateStopAt || 0.60;
        const flashEnd = p.gateFlashEnd || 1.00;
        const zapEnd = p.gateZapEnd || 3.00;
        if (p.age < stopAt) {
          p.gateState = 'fly';
          p.vx *= bulletDrag;
          p.vy *= bulletDrag;
          if (Math.hypot(p.vx, p.vy) > 10) p.angle = Math.atan2(p.vy, p.vx);
        } else if (p.age < flashEnd) {
          p.gateState = 'flash';
          p.vx = 0;
          p.vy = 0;
          p.flashProgress = (p.age - stopAt) / Math.max(0.01, flashEnd - stopAt);
        } else if (p.age < zapEnd) {
          p.gateState = 'zap';
          p.vx = 0;
          p.vy = 0;
          p.zapProgress = (p.age - flashEnd) / Math.max(0.01, zapEnd - flashEnd);
        } else {
          this.spawnRingFx(p.x, p.y, p.radius * 0.5, p.radius * 2.1, p.accent || '#38bdf8');
          p.life = 0;
          p._caught = true;
          continue;
        }
      } else if (p.kind === 'scavHoming') {
        // Permanent Scavenger pink orb: NEVER disappears over time!
        // When NOT clicking: gently orbits Scavenger without attacking anything.
        // When clicking: homes straight toward the player's cursor and smashes BOTH enemies and blocks!
        if (!owner || !owner.alive) {
          p.life = 0;
          continue;
        }
        if (owner.domainStunned) { p.vx *= 0.7; p.vy *= 0.7; continue; }
        const wantsHome = owner.input.fire || (owner === this.player && this.autoFire) || (owner.isRemotePlayer && owner.input.autoFire);
        const topSpd = p.cruiseSpd || 500;
        if (wantsHome) {
          const hx = owner.input.aimX - p.x;
          const hy = owner.input.aimY - p.y;
          const hd = Math.hypot(hx, hy);
          if (hd > 14) {
            const desiredVx = (hx / hd) * topSpd;
            const desiredVy = (hy / hd) * topSpd;
            const steer = 1 - Math.exp(-9.5 * dt);
            p.vx += (desiredVx - p.vx) * steer;
            p.vy += (desiredVy - p.vy) * steer;
            p.angle = Math.atan2(p.vy, p.vx);
          } else {
            p.vx *= Math.pow(0.84, dt * 60);
            p.vy *= Math.pow(0.84, dt * 60);
          }
        } else {
          // Passive idle orbit around Scavenger — does NOT attack anything!
          const orbitA = this.simTime * 1.65 + (p.orbitPhase || (p.id * 1.13));
          const orbitR = owner.radius * 2.45 + 32;
          const tx = owner.x + Math.cos(orbitA) * orbitR;
          const ty = owner.y + Math.sin(orbitA) * orbitR;
          const ox = tx - p.x;
          const oy = ty - p.y;
          const od = Math.hypot(ox, oy);
          const wantSpd = Math.min(topSpd * 0.78, od * 4.2);
          const tvx = od > 1 ? (ox / od) * wantSpd : 0;
          const tvy = od > 1 ? (oy / od) * wantSpd : 0;
          const lerp = 1 - Math.exp(-7.5 * dt);
          p.vx += (tvx - p.vx) * lerp;
          p.vy += (tvy - p.vy) * lerp;
          if (Math.hypot(p.vx, p.vy) > 12) p.angle = Math.atan2(p.vy, p.vx);
        }
      } else if (p.kind === 'shrapnelPellet') {
        if (p.age >= 0.38) {
          if (!p.shrapnelArmed) {
            p.shrapnelArmed = true;
            this.spawnRingFx(p.x, p.y, p.radius * 0.4, p.radius * 1.55, p.accent || '#4ade80');
          }
          const brake = Math.pow(0.84, dt * 60);
          p.vx *= brake;
          p.vy *= brake;
          p.angle += 2.2 * dt;
        } else {
          p.vx *= bulletDrag;
          p.vy *= bulletDrag;
        }
      } else if (p.kind === 'curvePellet') {
        if (p.shrapnelStop && p.age >= 0.68) {
          if (!p.shrapnelArmed) {
            p.shrapnelArmed = true;
            this.spawnRingFx(p.x, p.y, p.radius * 0.4, p.radius * 1.55, p.accent || '#c084fc');
          }
          const brake = Math.pow(0.84, dt * 60);
          p.vx *= brake;
          p.vy *= brake;
          p.angle += 2.4 * dt;
        } else {
          // Bow outward initially, then curve sharply inward onto recorded cursor target!
          if (p.age > 0.08 && p.age < 0.78 && Number.isFinite(p.curveTargetX)) {
            const tx = p.curveTargetX - p.x;
            const ty = p.curveTargetY - p.y;
            const td = Math.hypot(tx, ty);
            if (td > 26) {
              const spd = Math.max(180, Math.hypot(p.vx, p.vy));
              const desiredA = Math.atan2(ty, tx);
              const curA = Math.atan2(p.vy, p.vx);
              const diff = wrapAngle(desiredA - curA);
              const turnGain = 3.2 + Math.min(1, (p.age - 0.08) / 0.42) * 5.2;
              const nextA = curA + clamp(diff, -turnGain * dt, turnGain * dt);
              p.vx = Math.cos(nextA) * spd;
              p.vy = Math.sin(nextA) * spd;
              p.angle = nextA;
            }
          }
          p.vx *= bulletDrag;
          p.vy *= bulletDrag;
          if (p.curvePullTarget) {
            const pullR = p.radius + 95;
            this.forEachNear('tanks', p.x, p.y, pullR + 40, (t) => {
              if (!t.alive || t.id === p.ownerId) return;
              if (p.team && t.team && p.team === t.team) return;
              const rx = p.x - t.x;
              const ry = p.y - t.y;
              const rd = Math.hypot(rx, ry);
              if (rd > 12 && rd < pullR + t.radius) {
                t.vx += (rx / rd) * 145 * dt;
                t.vy += (ry / rd) * 145 * dt;
              }
            });
          }
        }
      } else if (p.kind === 'gojoBlue') {
        // Gojo Lapse: Blue — violent gravitational singularity pulling enemies, polygons, shards & bullets inward!
        const blueDrag = Math.pow(0.955, dt * 60);
        p.vx *= blueDrag;
        p.vy *= blueDrag;
        p.angle += 6.2 * dt;
        const pullR = 390;
        const pullR2 = pullR * pullR;
        const crushPolyR = p.radius + 85;
        const crushTankR = p.radius + 95;
        this.forEachNear('polys', p.x, p.y, pullR + 60, (poly) => {
          if (poly.hp <= 0) return;
          const dx = p.x - poly.x;
          const dy = p.y - poly.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2) {
            const d = Math.sqrt(d2) || 1;
            if (d > 10) {
              const f = (1 - (d / pullR) * 0.55) * 2800 * dt;
              poly.vx += (dx / d) * f;
              poly.vy += (dy / d) * f;
            }
            if (d <= crushPolyR + poly.radius && (!p.hitCooldowns || !p.hitCooldowns.has(poly.id))) {
              this.damagePolygon(poly, p.dmg * 0.85, owner);
              if (p.hitCooldowns) p.hitCooldowns.set(poly.id, 0.10);
            }
          }
        });
        this.forEachNear('shards', p.x, p.y, pullR, (sh) => {
          if (sh.collected || sh.life <= 0) return;
          const dx = p.x - sh.x;
          const dy = p.y - sh.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2 && d2 > 25) {
            const d = Math.sqrt(d2);
            const f = (1 - (d / pullR) * 0.5) * 2200 * dt;
            sh.vx += (dx / d) * f;
            sh.vy += (dy / d) * f;
          }
        });
        this.forEachNear('tanks', p.x, p.y, pullR + 80, (other) => {
          if (!other.alive || other.id === p.ownerId) return;
          if (p.team && other.team && p.team === other.team) return;
          const dx = p.x - other.x;
          const dy = p.y - other.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2) {
            const d = Math.sqrt(d2) || 1;
            if (d > 14 && !other.domainStunned && !TANKS[other.classId]?.gojo) {
              const f = (1 - (d / pullR) * 0.55) * 2650 * dt;
              other.vx += (dx / d) * f;
              other.vy += (dy / d) * f;
            }
            if (d <= crushTankR + other.radius && (!p.tankHitCooldowns || !p.tankHitCooldowns.has(other.id))) {
              this.damageTank(other, p.dmg * 0.42, owner, p.ownerName);
              if (p.tankHitCooldowns) p.tankHitCooldowns.set(other.id, 0.11);
            }
          }
        });
        this.forEachNear('projs', p.x, p.y, pullR, (ep) => {
          if (ep === p || ep.hp <= 0 || ep.life <= 0 || ep.ownerId === p.ownerId) return;
          if (p.team && ep.team && p.team === ep.team) return;
          if (ep.kind === 'gojoPurple') return;
          const dx = p.x - ep.x;
          const dy = p.y - ep.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2) {
            const d = Math.sqrt(d2) || 1;
            const f = (1 - (d / pullR) * 0.5) * 2400 * dt;
            ep.vx += (dx / d) * f;
            ep.vy += (dy / d) * f;
            if (d <= p.radius + (ep.radius || 8) + 26) {
              ep.hp -= p.dmg * 2.2 * dt;
            }
          }
        });
        if (p.life <= 0) {
          this.spawnRingFx(p.x, p.y, p.radius * 2.2, p.radius * 0.25, '#38bdf8');
        }
      } else if (p.kind === 'gojoRed') {
        // Gojo Reversal: Red — scorching crimson repulsion orb (+ Blue+Red fusion into instant Hollow Purple!)
        const redDrag = Math.pow(0.994, dt * 60);
        p.vx *= redDrag;
        p.vy *= redDrag;
        if (Math.hypot(p.vx, p.vy) > 10) p.angle = Math.atan2(p.vy, p.vx);

        // Signature JJK synergy: hitting your own active Lapse: Blue fuses them into an instant Hollow Purple!
        let fusedPurple = false;
        for (let bi = 0; bi < this.projectiles.length; bi++) {
          const bp = this.projectiles[bi];
          if (bp === p || bp.kind !== 'gojoBlue' || bp.ownerId !== p.ownerId || bp.hp <= 0 || bp.life <= 0) continue;
          const fdx = bp.x - p.x;
          const fdy = bp.y - p.y;
          const fuseR = p.radius + bp.radius + 32;
          if (fdx * fdx + fdy * fdy <= fuseR * fuseR) {
            const fx = (p.x + bp.x) * 0.5;
            const fy = (p.y + bp.y) * 0.5;
            bp.life = 0;
            bp.hp = 0;
            bp._caught = true;
            p.life = 0;
            p.hp = 0;
            p._redDetonated = true;
            p._caught = true;
            if (owner && owner.alive) {
              this.launchGojoPurple(owner, fx, fy, p.angle);
              if (owner === this.player) {
                sfx.playGojoPurple();
                this.pushToast('Blue + Red Fused → HOLLOW PURPLE!', 'is-apex');
              }
            }
            fusedPurple = true;
            break;
          }
        }
        if (fusedPurple) continue;

        if (p.life <= 0) {
          this.detonateGojoRed(p, owner);
          p._caught = true;
          continue;
        }
      } else if (p.kind === 'gojoPurple') {
        // Gojo Imaginary Technique: Hollow Purple — gigantic unstoppable sphere erasing bullets, polygons & tanks!
        p.angle += 7.5 * dt;
        p.trailTimer = (p.trailTimer || 0) - dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.11;
          this.spawnRingFx(p.x, p.y, p.radius * 0.55, p.radius * 1.65, '#c084fc');
          this.spawnRingFx(p.x, p.y, p.radius * 0.25, p.radius * 1.15, Math.random() < 0.5 ? '#38bdf8' : '#f87171');
        }
        // Erase all hostile projectiles/drones/traps in its path
        const eraseR = p.radius + 26;
        for (let ei = 0; ei < this.projectiles.length; ei++) {
          const ep = this.projectiles[ei];
          if (ep === p || ep.hp <= 0 || ep.life <= 0 || ep.ownerId === p.ownerId) continue;
          if (p.team && ep.team && p.team === ep.team) continue;
          const edx = ep.x - p.x;
          const edy = ep.y - p.y;
          const er = eraseR + (ep.radius || 8);
          if (edx * edx + edy * edy <= er * er) {
            if (ep.kind === 'gojoPurple') {
              // Two rival Hollow Purples clash dramatically!
              ep.hp -= p.dmg * 4 * dt;
              p.hp -= ep.dmg * 4 * dt;
            } else {
              ep.hp = 0;
              ep.life = 0;
              ep._caught = true;
            }
          }
        }
        // Shatter all polygons in its path (including Alpha Pentagons & 4D Tesseracts!)
        this.forEachNear('polys', p.x, p.y, p.radius + 110, (poly) => {
          if (poly.hp <= 0) return;
          const pdx = poly.x - p.x;
          const pdy = poly.y - p.y;
          const pr = p.radius + poly.radius + 8;
          if (pdx * pdx + pdy * pdy <= pr * pr) {
            if (!p.hitCooldowns || !p.hitCooldowns.has(poly.id)) {
              this.damagePolygon(poly, p.dmg * 1.6, owner);
              if (p.hitCooldowns) p.hitCooldowns.set(poly.id, 0.06);
            }
          }
        });
        // Devastate every hostile tank, Smol unit & boss in its path (bypassing rival Infinity!)
        this.forEachNear('tanks', p.x, p.y, p.radius + 140, (t) => {
          if (!t.alive || t.id === p.ownerId) return;
          if (p.team && t.team && p.team === t.team) return;
          const hitCircle = this.getTankHitCircle(t, p.x, p.y, p.radius + 10);
          if (hitCircle) {
            const cdId = hitCircle.isSmolUnit ? `u:${hitCircle.unit.id}` : t.id;
            if (!p.tankHitCooldowns || !p.tankHitCooldowns.has(cdId)) {
              if (hitCircle.isSmolUnit) {
                this.damageSmolUnit(t, hitCircle.unit, p.dmg * 0.95, owner, p.ownerName);
              } else {
                this.damageTank(t, p.dmg * 0.85, owner, p.ownerName, true);
              }
              if (p.tankHitCooldowns) p.tankHitCooldowns.set(cdId, 0.08);
            }
          }
        });
      } else if (p.kind === 'scaleBullet') {
        // Trickster Scaler: Growing snowballs, Shrinking hyper-needles, or Rhythmic Pulsar orbs!
        const mB = p.morphBonus || 0;
        const morphRate = 1 + mB * 0.10;
        const u = clamp((p.age * morphRate) / Math.max(0.25, p.maxLife), 0, 1);
        const sMin = (p.scaleMin ?? 0.44) * Math.pow(0.92, mB);
        const sMax = (p.scaleMax ?? 2.60) * (1 + mB * 0.14);
        const mDmgMult = 1 + mB * 0.12;
        const baseR = p.baseRadius || p.radius;
        const baseD = p.baseDmg || p.dmg;
        const baseH = p.baseHp || p.maxHp;
        const baseS = p.baseSpd || p.cruiseSpd || 480;
        let mult = 1;
        if (p.scaleMode === 'grow') {
          mult = sMin + (sMax - sMin) * Math.pow(u, 0.72);
          p.dmg = baseD * (0.74 + mult * 0.54) * mDmgMult;
          const prevMax = p.maxHp || baseH;
          const nextMax = baseH * (0.78 + mult * 0.54) * (1 + mB * 0.08);
          if (nextMax > prevMax) {
            p.hp += (nextMax - prevMax) * 0.92;
            p.maxHp = nextMax;
          }
          p.vx *= Math.pow(0.994, dt * 60);
          p.vy *= Math.pow(0.994, dt * 60);
        } else if (p.scaleMode === 'shrink') {
          mult = sMax - (sMax - sMin) * Math.pow(u, 0.85);
          const normShrink = clamp((sMax - mult) / Math.max(0.1, sMax - sMin), 0, 1);
          const wantSpd = baseS * (0.84 + normShrink * (1.56 + mB * 0.16));
          const curSpd = Math.hypot(p.vx, p.vy) || 1;
          p.vx = (p.vx / curSpd) * wantSpd;
          p.vy = (p.vy / curSpd) * wantSpd;
          p.dmg = baseD * (1.14 + normShrink * 0.68) * mDmgMult;
        } else {
          // Pulsar: rhythmic breathing expansion/contraction mid-flight!
          const wave = 0.5 + 0.5 * Math.sin(p.age * (9.5 + mB * 0.9) + (p.helixPhase || 0));
          mult = sMin + (sMax - sMin) * wave;
          p.dmg = baseD * (0.88 + wave * 0.86) * mDmgMult;
          p.vx *= bulletDrag;
          p.vy *= bulletDrag;
        }
        p.radius = clamp(baseR * mult, 3.8, 66);
        if (Math.hypot(p.vx, p.vy) > 12) p.angle = Math.atan2(p.vy, p.vx);
      } else if (p.kind === 'stallBullet') {
        // Trickster Stallshot: Hover-Snap, Hover-Lock, Right-Click Volley Hold, or Blink-Skip!
        const sB = p.stallBonus || 0;
        if (p.stallMode === 'blink') {
          p.vx *= bulletDrag;
          p.vy *= bulletDrag;
          p.blinkTimer = (p.blinkTimer ?? 0.24) - dt;
          if (p.blinkTimer <= 0) {
            p.blinkTimer = Math.max(0.16, 0.25 - sB * 0.015);
            const bSpd = Math.hypot(p.vx, p.vy);
            const ang = bSpd > 10 ? Math.atan2(p.vy, p.vx) : p.angle;
            const jumpDist = 132 + sB * 22;
            const nx = clamp(p.x + Math.cos(ang) * jumpDist, p.radius + 4, this.arenaW - p.radius - 4);
            const ny = clamp(p.y + Math.sin(ang) * jumpDist, p.radius + 4, this.arenaH - p.radius - 4);
            let blocked = false;
            for (let wi = 0; wi < this.walls.length; wi++) {
              const w = this.walls[wi];
              if (nx + p.radius > w.x && nx - p.radius < w.x + w.w && ny + p.radius > w.y && ny - p.radius < w.y + w.h) {
                blocked = true;
                break;
              }
            }
            if (!blocked) {
              this.spawnRingFx(p.x, p.y, p.radius * 0.4, p.radius * 1.9, p.accent || '#22d3ee');
              p.x = nx;
              p.y = ny;
              this.spawnRingFx(p.x, p.y, p.radius * 0.5, p.radius * 1.6, '#ffffff');
            }
          }
        } else if (p.stallPhase === 'launch') {
          p.stallTimer = (p.stallTimer ?? 0.18) - dt;
          if (p.stallTimer <= 0) {
            p.stallPhase = 'hover';
            p.stallTimer = p.stallMode === 'hold' ? (5.6 + sB * 0.4) : Math.max(0.14, 0.22 - sB * 0.014);
          }
        } else if (p.stallPhase === 'hover') {
          const brake = Math.pow(0.74, dt * 60);
          p.vx *= brake;
          p.vy *= brake;
          p.stallTimer -= dt;
          if (owner && owner.alive) {
            let aimX = owner.input?.aimX ?? (p.x + Math.cos(p.angle) * 200);
            let aimY = owner.input?.aimY ?? (p.y + Math.sin(p.angle) * 200);
            if (p.stallMode === 'lock') {
              const lockR = 780 + sB * 90;
              let bestD = lockR;
              this.forEachNear('tanks', p.x, p.y, lockR, (t) => {
                if (!t.alive || t.id === p.ownerId || (p.team && t.team === p.team) || (t.stealthAlpha ?? 1) < 0.25) return;
                const d = Math.hypot(t.x - p.x, t.y - p.y);
                if (d < bestD) { bestD = d; aimX = t.x; aimY = t.y; }
              });
            }
            p.angle = Math.atan2(aimY - p.y, aimX - p.x);
          }
          if (p.stallTimer <= 0 || !owner || !owner.alive) {
            p.stallPhase = 'snapped';
            const snapSpd = (p.cruiseSpd || 460) * (p.stallMode === 'hold' ? 2.85 : p.stallMode === 'lock' ? 2.75 : 2.65) * (1 + sB * 0.14);
            p.vx = Math.cos(p.angle) * snapSpd;
            p.vy = Math.sin(p.angle) * snapSpd;
            p.dmg *= 1.38 * (1 + sB * 0.14);
            p.life = Math.min(p.life, 1.65);
            this.spawnRingFx(p.x, p.y, p.radius * 0.45, p.radius * 2.1, p.accent || '#38bdf8');
          }
        } else {
          p.vx *= Math.pow(0.996, dt * 60);
          p.vy *= Math.pow(0.996, dt * 60);
        }
      } else if (p.kind === 'amalgamBullet') {
        // Trickster Amalgam: Merge/Glutton shells cruise cleanly; Bola pairs spin via updateTricksterLinks!
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        if (Math.hypot(p.vx, p.vy) > 12) p.angle = Math.atan2(p.vy, p.vx);
      } else if (p.kind === 'helixBullet') {
        // Trickster Helix: Intertwined Sine-Waves, Spinning Orbital Halo Rings (RMB fling!), or Galaxy Spiro Arms!
        if (p.helixMode === 'halo') {
          if (!p.haloReleased && owner && owner.alive) {
            const orbitR = owner.radius * (p.haloRadius || 2.35);
            const omega = p.spiroTurn || 3.6;
            p.haloOrbitAngle = (p.haloOrbitAngle ?? p.baseAngle) + omega * dt;
            const tx = owner.x + Math.cos(p.haloOrbitAngle) * orbitR;
            const ty = owner.y + Math.sin(p.haloOrbitAngle) * orbitR;
            const pull = Math.min(1, dt * 16);
            p.x += (tx - p.x) * pull;
            p.y += (ty - p.y) * pull;
            const tanA = p.haloOrbitAngle + (omega >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
            const tanSpd = Math.abs(omega) * orbitR;
            p.vx = Math.cos(tanA) * tanSpd;
            p.vy = Math.sin(tanA) * tanSpd;
            p.angle = tanA;
            p.life = Math.max(p.life, 1.2);
          } else {
            if (!p.haloReleased) {
              p.haloReleased = true;
              const spd = (p.cruiseSpd || 480) * 1.9;
              p.vx = Math.cos(p.angle) * spd;
              p.vy = Math.sin(p.angle) * spd;
              p.life = Math.min(p.life, 1.95);
            }
            p.vx *= bulletDrag;
            p.vy *= bulletDrag;
          }
        } else if (p.helixMode === 'spiro') {
          const curSpd = Math.hypot(p.vx, p.vy) || (p.cruiseSpd || 460);
          const turn = (p.spiroTurn || 1.45) / (1 + p.age * 0.65);
          const nextAng = Math.atan2(p.vy, p.vx) + turn * dt;
          const decayed = curSpd * Math.pow(0.996, dt * 60);
          p.vx = Math.cos(nextAng) * decayed;
          p.vy = Math.sin(nextAng) * decayed;
          p.angle = nextAng;
        } else {
          const bAng = p.baseAngle ?? p.angle;
          const fwd = p.cruiseSpd || 480;
          const lat = Math.cos(p.age * (p.helixFreq || 7.6) + (p.helixPhase || 0)) * (p.helixAmp || 235);
          const cf = Math.cos(bAng), sf = Math.sin(bAng);
          p.vx = cf * fwd - sf * lat;
          p.vy = sf * fwd + cf * lat;
          p.angle = Math.atan2(p.vy, p.vx);
        }
      } else if (p.kind === 'sawBullet') {
        // Sawblade Bullet: spinning grey Spike gear that slows down while grinding, then accelerates cleanly back!
        p.sawSpin = (p.sawSpin || 0) + dt * ((p.sawGrind || 0) > 0 ? 22 : 12);
        if (p.sawGrind > 0) p.sawGrind = Math.max(0, p.sawGrind - dt);
        const curS = Math.hypot(p.vx, p.vy) || 1;
        const baseS = p.baseSpd || p.cruiseSpd || 420;
        const wantS = (p.sawGrind || 0) > 0 ? Math.max(78, baseS * 0.28) : baseS * 0.96;
        const nextS = curS + (wantS - curS) * Math.min(1, dt * 8.5);
        p.vx = (p.vx / curS) * nextS;
        p.vy = (p.vy / curS) * nextS;
      } else if (p.kind === 'phaseBullet') {
        // Ghost Phase Bullet: Stalker 36% stealth alpha while phased, snapping 100% solid after passing an obstacle!
        if (p.phaseCd > 0) p.phaseCd = Math.max(0, p.phaseCd - dt);
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
      } else if (p.kind === 'pinballBullet') {
        // Pinball Ricochet Bullet: crisp low-drag diamond bolt keeping forward angle synced
        p.vx *= Math.pow(0.997, dt * 60);
        p.vy *= Math.pow(0.997, dt * 60);
        if (Math.hypot(p.vx, p.vy) > 12) p.angle = Math.atan2(p.vy, p.vx);
      } else if (p.kind === 'moonBullet') {
        // Orbiting Satellite Bullet: spins orbiting mini-bullets smoothly while cruising
        p.moonAngle = (p.moonAngle || 0) + dt * 7.2;
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
      } else if (p.kind === 'zoneBullet') {
        // Splash Zone Bullet: rotates inner trap emblem and pops into a floor territory pool on max range!
        p.zoneSpin = (p.zoneSpin || 0) + dt * 5.2;
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
        if (p.life <= dt * 1.15 && !p._zoneSpawned) {
          this.spawnHazardZone(p);
          p.hp = 0;
          p.life = 0;
        }
      } else if (p.kind === 'hazardZone') {
        // Flat translucent Diep territory pool — stationary on floor!
        p.vx = 0;
        p.vy = 0;
      } else if (p.kind === 'echoBullet') {
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
      } else {
        // Classic subtle bullet drag
        p.vx *= bulletDrag;
        p.vy *= bulletDrag;
      }

      // Howitzer / Ricochet Prime / Rift Flak / Megaship Airburst Slug mid-flight detonation!
      if (p.airburstSlug && !p._airburstDone && p.age >= (p.airburstAt || 0.62)) {
        this.detonateAirburstSlug(p);
      }

      if (!p.infinityFrozen) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      const maybeDropBounceCaltrop = () => {
        if (!p.dropCaltropOnBounce) return;
        this.projectiles.push({
          id: NEXT_ID++,
          kind: 'caltropTrap',
          ownerId: p.ownerId,
          ownerName: p.ownerName,
          team: p.team,
          color: p.color,
          accent: '#fbbf24',
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          angle: Math.random() * Math.PI * 2,
          radius: 11,
          hp: p.maxHp * 0.65,
          maxHp: p.maxHp * 0.65,
          dmg: p.dmg * 0.52,
          kbPower: 0.6,
          life: 6.5,
          maxLife: 6.5,
          alpha: 1,
          age: 0,
        });
      };

      // Arena bounds & Maze wall handling (+ Ricochet bouncing!)
      const staysInBounds = p.kind === 'trap' || p.kind === 'caltropTrap' || p.kind === 'springMine' || p.kind === 'decoyMine'
        || p.kind === 'gateNode' || p.kind === 'tripwireNode' || p.kind === 'scavHoming' || p.kind === 'hazardZone'
        || (p.kind === 'helixBullet' && p.helixMode === 'halo' && !p.haloReleased)
        || (p.kind === 'stallBullet' && p.stallMode === 'hold' && p.stallPhase !== 'snapped')
        || p.shrapnelArmed
        || (ALL_DRONE_KINDS.has(p.kind) && p.kind !== 'swarm');
      if (p.x < p.radius || p.x > this.arenaW - p.radius || p.y < p.radius || p.y > this.arenaH - p.radius) {
        if ((p.bouncesLeft || 0) > 0) {
          let nx = 0;
          let ny = 0;
          if (p.x < p.radius) { nx = 1; p.x = p.radius; }
          else if (p.x > this.arenaW - p.radius) { nx = -1; p.x = this.arenaW - p.radius; }
          if (p.y < p.radius) { ny = 1; p.y = p.radius; }
          else if (p.y > this.arenaH - p.radius) { ny = -1; p.y = this.arenaH - p.radius; }
          if (p.kind === 'bouncePellet') {
            const nl = Math.hypot(nx, ny) || 1;
            this.bounceShotgunPellet(p, nx / nl, ny / nl);
          } else {
            if (nx !== 0) p.vx *= -1;
            if (ny !== 0) p.vy *= -1;
            p.bouncesLeft--;
            if (p.kind === 'pinballBullet' && p.pinballBounces > 0) p.pinballBounces--;
            p.angle = Math.atan2(p.vy, p.vx);
            this.spawnRingFx(p.x, p.y, p.radius * 0.4, p.radius * 1.9, p.accent || p.color);
            maybeDropBounceCaltrop();
          }
        } else if (staysInBounds) {
          p.x = clamp(p.x, p.radius, this.arenaW - p.radius);
          p.y = clamp(p.y, p.radius, this.arenaH - p.radius);
        } else if (p.x < 0 || p.x > this.arenaW || p.y < 0 || p.y > this.arenaH) {
          if (p.kind === 'gojoRed') this.detonateGojoRed(p, owner);
          if (p.kind === 'zoneBullet') this.spawnHazardZone(p);
          p.life = 0;
        }
      }
      if (this.walls.length && p.life > 0 && p.kind !== 'gojoPurple' && p.kind !== 'hazardZone') {
        for (const w of this.walls) {
          if (p.x + p.radius > w.x && p.x - p.radius < w.x + w.w && p.y + p.radius > w.y && p.y - p.radius < w.y + w.h) {
            // Ghost Phase Bullet passes right through Maze Walls untouched!
            if (p.kind === 'phaseBullet' && ((p.phaseCharges || 0) > 0 || (p.phaseCd || 0) > 0)) {
              if ((p.phaseCd || 0) <= 0) {
                p.phaseCharges = Math.max(0, (p.phaseCharges || 0) - 1);
                p.phaseCd = 0.24;
                this.spawnRingFx(p.x, p.y, Math.max(4, p.radius * 0.45), p.radius * 2.1, p.color);
              }
              break;
            }
            if (p.kind === 'boomerang' || (p.bouncesLeft || 0) > 0) {
              const cx = clamp(p.x, w.x, w.x + w.w);
              const cy = clamp(p.y, w.y, w.y + w.h);
              const horiz = Math.abs(p.x - cx) > Math.abs(p.y - cy);
              this.resolveCircleWallSingle(p, w);
              if (p.kind === 'bouncePellet' && (p.bouncesLeft || 0) > 0) {
                const nx = horiz ? (p.x >= cx ? 1 : -1) : 0;
                const ny = horiz ? 0 : (p.y >= cy ? 1 : -1);
                this.bounceShotgunPellet(p, nx, ny);
              } else {
                if (horiz) p.vx *= -1;
                else p.vy *= -1;
                if ((p.bouncesLeft || 0) > 0) {
                  p.bouncesLeft--;
                  if (p.kind === 'pinballBullet' && p.pinballBounces > 0) p.pinballBounces--;
                  p.angle = Math.atan2(p.vy, p.vx);
                  this.spawnRingFx(p.x, p.y, p.radius * 0.4, p.radius * 1.9, p.accent || p.color);
                  maybeDropBounceCaltrop();
                }
              }
            } else if (staysInBounds) {
              this.resolveCircleWallSingle(p, w);
            } else {
              if (p.kind === 'clusterBomb') this.detonateCluster(p);
              if (p.kind === 'gojoRed') this.detonateGojoRed(p, owner);
              if (p.kind === 'zoneBullet') this.spawnHazardZone(p);
              if (p.airburstSlug && !p._airburstDone) this.detonateAirburstSlug(p);
              p.hp = 0;
              p.life = 0;
            }
            break;
          }
        }
      }

      // Smooth fade-out right before expiration (preserving Stalker-fade on phased bullets & Echo afterimages!)
      if (p.kind === 'phaseBullet') {
        const baseA = (p.phaseCharges || 0) > 0 ? 0.36 : 1;
        p.alpha = p.life < 0.25 ? Math.max(0, (p.life / 0.25) * baseA) : baseA;
      } else if (p.kind === 'echoBullet' && (p.echoIndex || 0) > 0) {
        const baseA = p.echoIndex === 1 ? 0.58 : p.echoIndex === 2 ? 0.38 : 0.28;
        p.alpha = p.life < 0.25 ? Math.max(0, (p.life / 0.25) * baseA) : baseA;
      } else if (p.life < 0.25 && p.maxLife < 500 && p.kind !== 'splitShell' && p.kind !== 'gateShell' && p.kind !== 'stasisGateShell' && p.kind !== 'caltropShell' && p.kind !== 'ricochetShell' && p.kind !== 'tripwireShell') {
        p.alpha = Math.max(0, p.life / 0.25);
      }
    }

    // 4B. Update Electric Gate, Tripwire & Trickster Amalgam/Bola links!
    this.updateElectricGates(dt, ownerMap);
    this.updateTripwires(dt, ownerMap);
    this.updateTricksterLinks(dt, ownerMap);

    // 4C. Gojo's Passive Limitless / Infinity — asymptotically decelerates & freezes incoming enemy bullets right before Gojo!
    this.updateGojoInfinity(dt);
    // 4D. Reflecter Path — Infinity-lite bullet-slowing Aura & curved crystalline Mirror Wall reflection!
    this.updateReflecterAurasAndWalls(dt);
    // 4E. v48 Diep Bullet Specials — delayed Echo clones, Orbiting Satellite mini-moons & Splash Zone DoT pools!
    this.updateNewBulletSpecials(dt, ownerMap);

    // 5. Spatial-Hash Collisions (Authentic Diep.io Penetration vs Body Damage clashing!)
    this.handleCollisions(dt, ownerMap);

    // 6. Update FX, subtle bullet-pop micro-particles & cleanup dead entities
    for (const f of this.fx) f.life -= dt;
    this.fx = this.fx.filter((f) => f.life > 0);

    const pDrag = Math.pow(0.88, dt * 60);
    const pelletDrag = Math.pow(0.955, dt * 60);
    for (const pt of this.particles) {
      const d = pt.isPellet ? pelletDrag : pDrag;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= d;
      pt.vy *= d;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    this.polygons = this.polygons.filter((p) => p.hp > 0);

    const aliveProjs = [];
    for (const p of this.projectiles) {
      if (p.life > 0 && p.hp > 0) {
        aliveProjs.push(p);
      } else {
        this.spawnBulletParticles(p);
      }
    }
    this.projectiles = aliveProjs;
    this.tanks = this.tanks.filter((t) => t.alive || t === this.player || t.isRemotePlayer);

    // 7. Smooth Camera Follow + FoV Scaling + Predator Right-Click Zoom!
    this.updateCamera(dt);
  }

  handleCollisions(dt, ownerMap) {
    const dtScale = dt * 60;
    const cellSize = 180;
    const grid = this._colGrid;
    const active = this._colActive;
    for (let i = 0; i < active.length; i++) {
      const b = active[i];
      b.tanks.length = 0;
      b.polys.length = 0;
      b.projs.length = 0;
      b._active = false;
    }
    active.length = 0;

    const put = (obj, kind) => {
      let boundR = obj.radius;
      if (kind === 'tanks') {
        if (obj.smolUnits && obj.smolUnits.length) {
          let maxD = obj.radius + 120;
          for (let i = 0; i < obj.smolUnits.length; i++) {
            const u = obj.smolUnits[i];
            if (!u.alive) continue;
            const ud = Math.hypot(u.x - obj.x, u.y - obj.y) + (u.radius || 14) + 18;
            if (ud > maxD) maxD = ud;
          }
          boundR = maxD;
        } else if (obj.orbitPods && obj.orbitPods.length) {
          boundR = obj.radius * 2.95;
        } else if (obj.shields && obj.shields.length) {
          boundR = obj.radius * 2.55;
        }
      }
      const x0 = Math.floor((obj.x - boundR) / cellSize);
      const x1 = Math.floor((obj.x + boundR) / cellSize);
      const y0 = Math.floor((obj.y - boundR) / cellSize);
      const y1 = Math.floor((obj.y + boundR) / cellSize);
      for (let gx = x0; gx <= x1; gx++) {
        const row = (gx + 500) * 10000;
        for (let gy = y0; gy <= y1; gy++) {
          const key = row + (gy + 500);
          let bucket = grid.get(key);
          if (!bucket) {
            bucket = { tanks: [], polys: [], projs: [], _active: false };
            grid.set(key, bucket);
          }
          if (!bucket._active) {
            bucket._active = true;
            active.push(bucket);
          }
          bucket[kind].push(obj);
        }
      }
    };

    for (const t of this.tanks) if (t.alive) put(t, 'tanks');
    for (const poly of this.polygons) if (poly.hp > 0) put(poly, 'polys');
    for (const p of this.projectiles) if (p.life > 0 && p.hp > 0) put(p, 'projs');

    const checkedPairs = this._checkedPairs;
    checkedPairs.clear();
    const pairKey = (a, b) => (a.id < b.id ? a.id * 1000000 + b.id : b.id * 1000000 + a.id);

    // Real momentum loss when a bullet pierces/breaks through a block or another bullet and keeps flying!
    const slowPiercingProj = (proj, factor) => {
      if (proj.hp <= 0 || NON_SLOWING_PROJS.has(proj.kind)) return;
      const spd = Math.hypot(proj.vx, proj.vy);
      if (spd <= 75) return;
      const nextSpd = Math.max(75, spd * factor);
      const sc = nextSpd / spd;
      proj.vx *= sc;
      proj.vy *= sc;
    };

    for (let bi = 0; bi < active.length; bi++) {
      const bucket = active[bi];
      // A. Projectile vs Polygon (Scavenger pink homing orbs hit blocks too when active!)
      for (const p of bucket.projs) {
        if (p.hp <= 0 || p.life <= 0 || p.kind === 'hazardZone') continue;
        const owner = ownerMap.get(p.ownerId);
        const scavHomingActive = p.kind !== 'scavHoming' || !!(owner && owner.alive && (owner.input.fire || (owner === this.player && this.autoFire) || (owner.isRemotePlayer && owner.input.autoFire)));
        if (scavHomingActive && p.kind !== 'springMine' && p.kind !== 'decoyMine' && p.kind !== 'gojoPurple') {
          for (const poly of bucket.polys) {
          if (poly.hp <= 0 || poly.alpha < 0.25) continue;
          const pk = pairKey(p, poly);
          if (checkedPairs.has(pk)) continue;
          const dx = poly.x - p.x;
          const dy = poly.y - p.y;
          const rSum = p.radius + poly.radius;
          if (dx * dx + dy * dy <= rSum * rSum) {
            checkedPairs.add(pk);
            if (p.kind === 'gojoRed') {
              this.detonateGojoRed(p, owner);
              break;
            }
            if (p.hitCooldowns && p.hitCooldowns.has(poly.id)) continue;

            const ratio = clamp(p.hp / Math.max(1, p.maxHp), 0.25, 1);
            const sawTickScale = p.kind === 'sawBullet' ? 0.58 : 1;
            const dealt = p.dmg * ratio * sawTickScale * (p.kind === 'vortexOrb' || p.kind === 'gojoBlue' ? dt * 6 : 1);
            this.damagePolygon(poly, dealt, owner);
            if (p.kind !== 'vortexOrb' && p.kind !== 'gojoBlue') {
              const railDrain = 0.35 * Math.pow(0.88, p.railBonus || 0);
              const drainMult = p.kind === 'railSlug' ? railDrain : p.kind === 'sawBullet' ? 0.42 : p.kind === 'gateNode' ? 0.16 : 0.85;
              p.hp -= poly.bodyDmg * drainMult;
            }
            if (p.kind === 'sawBullet') p.sawGrind = 0.16;
            if (p.hitCooldowns) p.hitCooldowns.set(poly.id, (p.kind === 'sawBullet') ? 0.11 : (p.kind === 'vortexOrb' || p.kind === 'gojoBlue') ? 0.14 : 0.22);

            // Physics-driven Bullet Knockback on polygons!
            const d = Math.hypot(dx, dy) || 1;
            const bSpd = Math.hypot(p.vx, p.vy);
            const dirX = bSpd > 40 ? (dx / d) * 0.45 + (p.vx / bSpd) * 0.55 : dx / d;
            const dirY = bSpd > 40 ? (dy / d) * 0.45 + (p.vy / bSpd) * 0.55 : dy / d;
            const dirLen = Math.hypot(dirX, dirY) || 1;
            const kb = 64 * (p.kbPower || 1) * clamp(28 / Math.max(16, poly.radius), 0.32, 1.45);
            poly.vx += (dirX / dirLen) * kb;
            poly.vy += (dirY / dirLen) * kb;

            // Slow down surviving bullet that broke or pierced through the block!
            if (p.hp > 0 && !NON_SLOWING_PROJS.has(p.kind)) {
              if (poly.hp <= 0) {
                let slow = clamp(0.84 - (poly.radius / 160) * 0.22, 0.56, 0.82);
                if (p.kind === 'railSlug') slow = Math.min(0.90, slow + 0.08);
                slowPiercingProj(p, slow);
              } else if (p.hitCooldowns) {
                const slow = clamp(0.86 - (poly.radius / 180) * 0.18, 0.62, 0.86);
                slowPiercingProj(p, slow);
              } else {
                slowPiercingProj(p, 0.92);
              }
            }

            if (p.kind === 'teslaArc') {
              this.triggerChainLightning(p, poly.x, poly.y, poly.id);
              p.hp = 0;
            } else if (p.kind === 'zoneBullet') {
              this.spawnHazardZone(p);
              p.hp = 0;
            } else if (p.kind === 'pinballBullet' && p.hp > 0 && (p.pinballBounces || 0) > 0) {
              if (p.hitCooldowns) p.hitCooldowns.set(poly.id, 0.24);
              this.ricochetPinball(p, poly.id, owner, -dx / d, -dy / d);
            } else if (p.kind === 'clusterBomb' && p.hp <= 0) {
              this.detonateCluster(p);
            } else if (p.airburstSlug && !p._airburstDone && p.hp <= 0) {
              this.detonateAirburstSlug(p);
            } else if (p.kind === 'bouncePellet' && p.hp > 0 && (p.bouncesLeft || 0) > 0) {
              this.bounceShotgunPellet(p, -dx / d, -dy / d);
              if (p.hitCooldowns) p.hitCooldowns.set(poly.id, 0.16);
            }
            if (poly.hp <= 0 && p.hp > 0 && p.kind === 'amalgamBullet' && p.amalgamMode === 'glutton') {
              this.growGluttonBullet(p);
            }
          }
          }
        }

        // A2. Projectile vs Collectible Pickups (Shards & Dropped Cannons): shooting a pickup pulls/pushes it TOWARD you!
        if (this.shards.length && p.kind !== 'vortexOrb' && p.kind !== 'gojoBlue' && p.kind !== 'gojoRed' && p.kind !== 'gojoPurple' && p.kind !== 'trap' && p.kind !== 'caltropTrap' && p.kind !== 'scavHoming' && p.kind !== 'springMine' && p.kind !== 'decoyMine' && !ALL_DRONE_KINDS.has(p.kind)) {
          this.forEachNear('shards', p.x, p.y, p.radius + 32, (sh) => {
            if (sh.collected || sh.life <= 0) return;
            const dx = sh.x - p.x;
            const dy = sh.y - p.y;
            const rSum = p.radius + sh.radius + 3;
            if (dx * dx + dy * dy <= rSum * rSum) {
              if (!p._pulledShards) p._pulledShards = new Set();
              if (p._pulledShards.has(sh.id)) return;
              p._pulledShards.add(sh.id);
              let toX = owner && owner.alive ? (owner.x - sh.x) : -p.vx;
              let toY = owner && owner.alive ? (owner.y - sh.y) : -p.vy;
              const td = Math.hypot(toX, toY) || 1;
              const pullSpd = clamp(275 + p.radius * 8 + (p.kbPower || 1) * 65, 270, 560);
              sh.vx += (toX / td) * pullSpd;
              sh.vy += (toY / td) * pullSpd;
              sh.pickupDelay = 0;
              this.spawnRingFx(sh.x, sh.y, sh.radius * 0.45, sh.radius * 1.65, '#ffffff');
            }
          });
        }

        // B. Projectile vs Enemy Tank (+ Orbiting Shields + Auto 12 Pods + Smol Mini-Tank Units!)
        if (scavHomingActive && p.kind !== 'gojoPurple' && p.hp > 0 && p.life > 0) {
          for (const t of bucket.tanks) {
            if (!t.alive || t.id === p.ownerId) continue;
            if (p.team && t.team && p.team === t.team) continue;

            // Check orbiting shields first — orbiters reduce incoming hits to 25% damage (instead of 0%!)
            let blockedByShield = false;
            if (t.shields.length && p.kind !== 'vortexOrb' && p.kind !== 'gojoBlue') {
              for (const sh of t.shields) {
                const sdx = p.x - sh.x;
                const sdy = p.y - sh.y;
                const sr = p.radius + sh.radius;
                if (sdx * sdx + sdy * sdy <= sr * sr) {
                  // Ghost Phase Bullet slips untouched through orbiting shields!
                  if (p.kind === 'phaseBullet' && ((p.phaseCharges || 0) > 0 || (p.phaseCd || 0) > 0)) {
                    if ((p.phaseCd || 0) <= 0) {
                      p.phaseCharges = Math.max(0, (p.phaseCharges || 0) - 1);
                      p.phaseCd = 0.20;
                      this.spawnRingFx(p.x, p.y, Math.max(4, p.radius * 0.45), p.radius * 2.1, p.color);
                    }
                    break;
                  }
                  if (p.kind === 'gojoRed') {
                    this.detonateGojoRed(p, owner);
                    blockedByShield = true;
                    break;
                  }
                  if (!p.tankHitCooldowns || !p.tankHitCooldowns.has(t.id)) {
                    const ratio = clamp(p.hp / Math.max(1, p.maxHp), 0.25, 1);
                    const normalDealt = p.dmg * ratio * 0.68;
                    this.damageTank(t, normalDealt * 0.25, owner, p.ownerName);
                    if (!p.tankHitCooldowns) p.tankHitCooldowns = new Map();
                    p.tankHitCooldowns.set(t.id, 0.20);
                    this.spawnRingFx(sh.x, sh.y, sh.radius * 0.5, sh.radius * 1.8, sh.color || t.color);
                  }
                  p.hp -= 18 + t.stats.bodyDmg * 4.6;
                  if (p.hp > 0 && !(p.kind === 'gateNode' && p.gateState !== 'fly')) {
                    const sd = Math.hypot(sdx, sdy) || 1;
                    p.vx = (sdx / sd) * Math.hypot(p.vx, p.vy) * 0.7;
                    p.vy = (sdy / sd) * Math.hypot(p.vx, p.vy) * 0.7;
                  }
                  blockedByShield = true;
                  break;
                }
              }
            }
            if (blockedByShield) continue;

            const pk = pairKey(p, t);
            if (checkedPairs.has(pk)) continue;
            const hitCircle = this.getTankHitCircle(t, p.x, p.y, p.radius);
            if (hitCircle) {
              checkedPairs.add(pk);
              if (p.kind === 'gojoRed') {
                this.detonateGojoRed(p, owner);
                break;
              }
              const cdId = hitCircle.isSmolUnit ? `u:${hitCircle.unit.id}` : t.id;
              if (p.tankHitCooldowns && p.tankHitCooldowns.has(cdId)) continue;

              const ratio = clamp(p.hp / Math.max(1, p.maxHp), 0.25, 1);
              const sawTickScale = p.kind === 'sawBullet' ? 0.58 : 1;
              const dealt = p.dmg * ratio * sawTickScale * (p.kind === 'vortexOrb' || p.kind === 'gojoBlue' ? dt * 6 : 1) * 0.68;
              if (hitCircle.isSmolUnit) {
                this.damageSmolUnit(t, hitCircle.unit, dealt, owner, p.ownerName);
              } else {
                this.damageTank(t, dealt, owner, p.ownerName);
              }
              if (p.kind === 'caltropTrap') {
                this.applyTankSlow(t, 0.52, 1.15);
              } else if (p.snareSlow) {
                this.applyTankSlow(t, 0.56, 1.05);
              }
              if (p.kind !== 'vortexOrb' && p.kind !== 'gojoBlue') {
                const railDrain = 0.42 * Math.pow(0.88, p.railBonus || 0);
                const drainMult = p.kind === 'railSlug' ? railDrain : p.kind === 'sawBullet' ? 0.40 : p.kind === 'gateNode' ? 0.35 : 0.72;
                p.hp -= t.bodyDmg * drainMult;
              }
              if (p.kind === 'sawBullet') p.sawGrind = 0.16;
              if (!p.tankHitCooldowns) p.tankHitCooldowns = new Map();
              const tankHitCd = (p.kind === 'sawBullet') ? 0.13 : (p.kind === 'vortexOrb' || p.kind === 'gojoBlue') ? 0.14 : ALL_DRONE_KINDS.has(p.kind) ? 0.18 : 0.30;
              p.tankHitCooldowns.set(cdId, tankHitCd);

              // Physics-driven Bullet Knockback on enemy tanks / Smol units!
              const dx = hitCircle.x - p.x;
              const dy = hitCircle.y - p.y;
              const d = Math.hypot(dx, dy) || 1;
              if (!t.domainStunned && !TANKS[t.classId]?.gojo) {
                const bSpd = Math.hypot(p.vx, p.vy);
                const dirX = bSpd > 40 ? (dx / d) * 0.4 + (p.vx / bSpd) * 0.6 : dx / d;
                const dirY = bSpd > 40 ? (dy / d) * 0.4 + (p.vy / bSpd) * 0.6 : dy / d;
                const dirLen = Math.hypot(dirX, dirY) || 1;
                const massResist = clamp(26 / Math.max(20, hitCircle.radius), 0.38, 1.25) * (t.isBoss ? 0.45 : 1);
                const kb = 78 * (p.kbPower || 1) * massResist;
                const kbTarget = hitCircle.isSmolUnit ? hitCircle.unit : t;
                kbTarget.vx += (dirX / dirLen) * kb;
                kbTarget.vy += (dirY / dirLen) * kb;
              }

              if (p.kind === 'teslaArc') {
                this.triggerChainLightning(p, hitCircle.x, hitCircle.y, t.id);
                p.hp = 0;
              } else if (p.kind === 'zoneBullet') {
                this.spawnHazardZone(p);
                p.hp = 0;
              } else if (p.kind === 'pinballBullet' && p.hp > 0 && (p.pinballBounces || 0) > 0) {
                this.ricochetPinball(p, t.id, owner, -dx / d, -dy / d);
              } else if (p.kind === 'clusterBomb' && p.hp <= 0) {
                this.detonateCluster(p);
              } else if (p.airburstSlug && !p._airburstDone && p.hp <= 0) {
                this.detonateAirburstSlug(p);
              } else if (p.kind === 'bouncePellet' && p.hp > 0 && (p.bouncesLeft || 0) > 0) {
                this.bounceShotgunPellet(p, -dx / d, -dy / d);
              } else if (p.kind === 'springMine') {
                this.detonateSpringMine(p);
              } else if (p.kind === 'decoyMine') {
                this.detonateDecoyMine(p);
              }
            }
          }
        }

        // C. Projectile vs Opposing Projectile (Bullet clashing, knockback, piercing slowdown & Electric Bullet-Chaining!)
        if (p.hp <= 0 || p.life <= 0) continue;
        for (const p2 of bucket.projs) {
          if (p2 === p || p2.hp <= 0 || p2.life <= 0 || p2.kind === 'hazardZone') continue;
          if (p.ownerId === p2.ownerId) {
            const isD1 = (ALL_DRONE_KINDS.has(p.kind) && p.kind !== 'swarm') || p.kind === 'scavHoming';
            const isD2 = (ALL_DRONE_KINDS.has(p2.kind) && p2.kind !== 'swarm') || p2.kind === 'scavHoming';
            if (isD1 && isD2) {
              const dx = p2.x - p.x;
              const dy = p2.y - p.y;
              const rSum = p.radius + p2.radius + 4;
              const d2 = dx * dx + dy * dy;
              if (d2 < rSum * rSum && d2 > 0.1) {
                const d = Math.sqrt(d2);
                const push = (rSum - d) * 6 * dt;
                p.vx -= (dx / d) * push * 22;
                p.vy -= (dy / d) * push * 22;
                p2.vx += (dx / d) * push * 22;
                p2.vy += (dy / d) * push * 22;
              }
            }
            continue;
          }
          if (p.team && p2.team && p.team === p2.team) continue;
          if (p.kind === 'gojoPurple' || p2.kind === 'gojoPurple') continue;
          // Passive scavHoming orbs (when owner is NOT clicking) do NOT attack opposing bullets either!
          if (p.kind === 'scavHoming' && !scavHomingActive) continue;
          if (p2.kind === 'scavHoming') {
            const o2 = ownerMap.get(p2.ownerId);
            const o2Click = !!(o2 && o2.alive && (o2.input.fire || (o2 === this.player && this.autoFire) || (o2.isRemotePlayer && o2.input.autoFire)));
            if (!o2Click) continue;
          }
          const pk = pairKey(p, p2);
          if (checkedPairs.has(pk)) continue;
          const dx = p2.x - p.x;
          const dy = p2.y - p.y;
          const rSum = p.radius + p2.radius;
          if (dx * dx + dy * dy <= rSum * rSum) {
            checkedPairs.add(pk);
            // Ghost Phase Bullet slips untouched through opposing enemy bullets!
            if (p.kind === 'phaseBullet' && ((p.phaseCharges || 0) > 0 || (p.phaseCd || 0) > 0)) {
              if ((p.phaseCd || 0) <= 0) {
                p.phaseCharges = Math.max(0, (p.phaseCharges || 0) - 1);
                p.phaseCd = 0.16;
                this.spawnRingFx(p.x, p.y, Math.max(4, p.radius * 0.45), p.radius * 2.0, p.color);
              }
              continue;
            }
            if (p2.kind === 'phaseBullet' && ((p2.phaseCharges || 0) > 0 || (p2.phaseCd || 0) > 0)) {
              if ((p2.phaseCd || 0) <= 0) {
                p2.phaseCharges = Math.max(0, (p2.phaseCharges || 0) - 1);
                p2.phaseCd = 0.16;
                this.spawnRingFx(p2.x, p2.y, Math.max(4, p2.radius * 0.45), p2.radius * 2.0, p2.color);
              }
              continue;
            }
            const d1 = p.dmg * 0.65;
            const d2 = p2.dmg * 0.65;
            const p1Gojo = p.kind === 'gojoBlue' || p.kind === 'gojoRed';
            const p2Gojo = p2.kind === 'gojoBlue' || p2.kind === 'gojoRed';
            if (!p1Gojo) p.hp -= d2;
            if (!p2Gojo) p2.hp -= d1;

            const d = Math.hypot(dx, dy) || 1;
            const nx = dx / d;
            const ny = dy / d;
            if (!p2Gojo && !p2.infinityFrozen && !((p2.kind === 'gateNode' || p2.kind === 'tripwireNode') && p2.gateState !== 'fly')) {
              p2.vx += nx * 44 * (p.kbPower || 1);
              p2.vy += ny * 44 * (p.kbPower || 1);
            }
            if (!p1Gojo && !p.infinityFrozen && !((p.kind === 'gateNode' || p.kind === 'tripwireNode') && p.gateState !== 'fly')) {
              p.vx -= nx * 44 * (p2.kbPower || 1);
              p.vy -= ny * 44 * (p2.kbPower || 1);
            }

            if (p.hp > 0 && !NON_SLOWING_PROJS.has(p.kind)) {
              if (p2.hp <= 0) {
                let slow = clamp(0.84 - (p2.radius / Math.max(12, p.radius)) * 0.14, 0.58, 0.84);
                if (p.kind === 'railSlug') slow = Math.min(0.90, slow + 0.06);
                slowPiercingProj(p, slow);
              } else {
                slowPiercingProj(p, 0.91);
              }
            }
            if (p2.hp > 0 && !NON_SLOWING_PROJS.has(p2.kind)) {
              if (p.hp <= 0) {
                let slow = clamp(0.84 - (p.radius / Math.max(12, p2.radius)) * 0.14, 0.58, 0.84);
                if (p2.kind === 'railSlug') slow = Math.min(0.90, slow + 0.06);
                slowPiercingProj(p2, slow);
              } else {
                slowPiercingProj(p2, 0.91);
              }
            }

            if (p.kind === 'teslaArc') {
              this.triggerChainLightning(p, p2.x, p2.y, p2.id);
              p.hp = 0;
            }
            if (p2.kind === 'teslaArc') {
              this.triggerChainLightning(p2, p.x, p.y, p.id);
              p2.hp = 0;
            }

            if (p.kind === 'clusterBomb' && p.hp <= 0) this.detonateCluster(p);
            if (p2.kind === 'clusterBomb' && p2.hp <= 0) this.detonateCluster(p2);
            if (p.kind === 'zoneBullet' && p.hp <= 0) this.spawnHazardZone(p);
            if (p2.kind === 'zoneBullet' && p2.hp <= 0) this.spawnHazardZone(p2);
            if (p.kind === 'springMine' && p.hp <= 0) this.detonateSpringMine(p);
            if (p2.kind === 'springMine' && p2.hp <= 0) this.detonateSpringMine(p2);
            if (p.kind === 'decoyMine' && p.hp <= 0) this.detonateDecoyMine(p);
            if (p2.kind === 'decoyMine' && p2.hp <= 0) this.detonateDecoyMine(p2);
            if (p.hp > 0 && p2.hp <= 0 && p.kind === 'amalgamBullet' && p.amalgamMode === 'glutton') this.growGluttonBullet(p);
            if (p2.hp > 0 && p.hp <= 0 && p2.kind === 'amalgamBullet' && p2.amalgamMode === 'glutton') this.growGluttonBullet(p2);
          }
        }
      }

      // D. Tank vs Polygon (Body Damage Ramming — Scavenger is mutually contact-immune with arena parts; Auto 12 pods & Smol units count as hitboxes!)
      for (const t of bucket.tanks) {
        if (!t.alive) continue;
        const isScav = !!TANKS[t.classId]?.scavenger;
        for (const poly of bucket.polys) {
          if (poly.hp <= 0 || poly.alpha < 0.25) continue;
          const pk = pairKey(t, poly);
          if (checkedPairs.has(pk)) continue;
          const hitCircle = this.getTankHitCircle(t, poly.x, poly.y, poly.radius);
          if (hitCircle) {
            const dx = poly.x - hitCircle.x;
            const dy = poly.y - hitCircle.y;
            const rSum = hitCircle.radius + poly.radius;
            const d2 = dx * dx + dy * dy;
            if (d2 <= rSum * rSum && d2 > 0.01) {
              checkedPairs.add(pk);
              const d = Math.sqrt(d2);
              const nx = dx / d;
              const ny = dy / d;
              const overlap = rSum - d;
              poly.x += nx * overlap * 0.65;
              poly.y += ny * overlap * 0.65;
              const pushTgt = hitCircle.isSmolUnit ? hitCircle.unit : t;
              if (!hitCircle.isPod) {
                pushTgt.x -= nx * overlap * 0.35;
                pushTgt.y -= ny * overlap * 0.35;
              }
              poly.vx += nx * (isScav ? 75 : 165) * dtScale;
              poly.vy += ny * (isScav ? 75 : 165) * dtScale;
              pushTgt.vx -= nx * (isScav ? 42 : 95) * dtScale;
              pushTgt.vy -= ny * (isScav ? 42 : 95) * dtScale;

              // Scavenger: arena parts deal ZERO damage to it and it deals ZERO contact damage to objects!
              if (!isScav) {
                this.damagePolygon(poly, t.bodyDmg * 0.78 * dtScale, t);
                if (hitCircle.isSmolUnit) {
                  this.damageSmolUnit(t, hitCircle.unit, poly.bodyDmg * 0.45 * dtScale, null, poly.type.replace('_', ' '));
                } else {
                  this.damageTank(t, poly.bodyDmg * 0.45 * dtScale, null, poly.type.replace('_', ' '));
                }
              }
            }
          }
        }

        // E. Tank vs Tank (Balanced Rammer Clashes + Auto 12 orbiting circles + Smol units as real hitboxes!)
        for (const t2 of bucket.tanks) {
          if (t2 === t || !t2.alive) continue;
          const pk = pairKey(t, t2);
          if (checkedPairs.has(pk)) continue;
          let hitA = null;
          let hitB = null;
          const tDefColl = TANKS[t.classId];
          if (tDefColl?.smol && t.smolUnits && t.smolUnits.length) {
            if (tDefColl.smolBossCore) {
              const bossHit = this.getTankHitCircle(t2, t.x, t.y, t.radius);
              if (bossHit) {
                hitA = { x: t.x, y: t.y, radius: t.radius, isPod: false };
                hitB = bossHit;
              }
            }
            if (!hitB) {
              for (const u of t.smolUnits) {
                if (!u.alive) continue;
                const cand = this.getTankHitCircle(t2, u.x, u.y, u.radius);
                if (cand) {
                  hitA = { x: u.x, y: u.y, radius: u.radius, isPod: false, isSmolUnit: true, unit: u };
                  hitB = cand;
                  break;
                }
              }
            }
          } else {
            hitA = { x: t.x, y: t.y, radius: t.radius, isPod: false };
            hitB = this.getTankHitCircle(t2, t.x, t.y, t.radius);
            if (!hitB && t.orbitPods && t.orbitPods.length) {
              for (const pod of t.orbitPods) {
                const cand = this.getTankHitCircle(t2, pod.x, pod.y, pod.radius);
                if (cand) {
                  hitA = { x: pod.x, y: pod.y, radius: pod.radius, isPod: true };
                  hitB = cand;
                  break;
                }
              }
            }
          }
          if (hitA && hitB) {
            const dx = hitB.x - hitA.x;
            const dy = hitB.y - hitA.y;
            const rSum = hitA.radius + hitB.radius;
            const d2 = dx * dx + dy * dy;
            if (d2 <= rSum * rSum && d2 > 0.01) {
              checkedPairs.add(pk);
              const d = Math.sqrt(d2);
              const nx = dx / d;
              const ny = dy / d;
              const overlap = rSum - d;
              const tgtA = hitA.isSmolUnit ? hitA.unit : t;
              const tgtB = hitB.isSmolUnit ? hitB.unit : t2;
              if (!hitA.isPod && !hitB.isPod) {
                tgtA.x -= nx * overlap * 0.52;
                tgtA.y -= ny * overlap * 0.52;
                tgtB.x += nx * overlap * 0.52;
                tgtB.y += ny * overlap * 0.52;
              }

              const isEnemy = !(t.team && t2.team && t.team === t2.team);
              const canRamHit = isEnemy && !t.ramCooldowns.has(t2.id);

              if (canRamHit) {
                t.ramCooldowns.set(t2.id, 0.18);
                t2.ramCooldowns.set(t.id, 0.18);
                tgtA.vx -= nx * 215;
                tgtA.vy -= ny * 215;
                tgtB.vx += nx * 215;
                tgtB.vy += ny * 215;
                const bd1 = t.bodyDmg * 0.65;
                const bd2 = t2.bodyDmg * 0.65;
                if (hitB.isSmolUnit) this.damageSmolUnit(t2, hitB.unit, bd1, t);
                else this.damageTank(t2, bd1, t);
                if (hitA.isSmolUnit) this.damageSmolUnit(t, hitA.unit, bd2, t2);
                else this.damageTank(t, bd2, t2);
              } else {
                tgtA.vx -= nx * 95 * dtScale;
                tgtA.vy -= ny * 95 * dtScale;
                tgtB.vx += nx * 95 * dtScale;
                tgtB.vy += ny * 95 * dtScale;
              }
            }
          }
        }
      }

      // F. Soft Polygon vs Polygon Separation (gentle cushioned drift apart, zero damage!)
      const polys = bucket.polys;
      for (let i = 0; i < polys.length; i++) {
        const p1 = polys[i];
        if (p1.hp <= 0) continue;
        for (let j = i + 1; j < polys.length; j++) {
          const p2 = polys[j];
          if (p2.hp <= 0) continue;
          const pk = pairKey(p1, p2);
          if (checkedPairs.has(pk)) continue;
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const rSum = p1.radius + p2.radius + 3;
          const d2 = dx * dx + dy * dy;
          if (d2 < rSum * rSum) {
            checkedPairs.add(pk);
            const d = d2 > 0.001 ? Math.sqrt(d2) : 0.001;
            const nx = d2 > 0.001 ? dx / d : Math.cos((p1.id + p2.id) * 1.7);
            const ny = d2 > 0.001 ? dy / d : Math.sin((p1.id + p2.id) * 1.7);
            const overlap = rSum - d;
            const totalR = p1.radius + p2.radius || 1;
            const w1 = p2.radius / totalR;
            const w2 = p1.radius / totalR;
            const nudge = overlap * 0.14;
            p1.x -= nx * nudge * w1;
            p1.y -= ny * nudge * w1;
            p2.x += nx * nudge * w2;
            p2.y += ny * nudge * w2;
            const softPush = Math.min(overlap, 22) * 2.8 * dtScale;
            p1.vx -= nx * softPush * w1;
            p1.vy -= ny * softPush * w1;
            p2.vx += nx * softPush * w2;
            p2.vy += ny * softPush * w2;
          }
        }
      }
    }
  }

  resolveCircleWalls(ent) {
    for (const w of this.walls) {
      this.resolveCircleWallSingle(ent, w);
    }
  }

  resolveCircleWallSingle(ent, w) {
    const cx = clamp(ent.x, w.x, w.x + w.w);
    const cy = clamp(ent.y, w.y, w.y + w.h);
    const dx = ent.x - cx;
    const dy = ent.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < ent.radius * ent.radius) {
      if (d2 < 0.001) {
        ent.x = w.x - ent.radius;
        return;
      }
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      ent.x = cx + nx * ent.radius;
      ent.y = cy + ny * ent.radius;
      const vn = ent.vx * nx + ent.vy * ny;
      if (vn < 0) {
        ent.vx -= nx * vn * 1.15;
        ent.vy -= ny * vn * 1.15;
      }
    }
  }

  findNearestTarget(tank, range) {
    return this.findNearestTargetFrom(tank, tank.x, tank.y, range);
  }

  findNearestTargetFrom(tank, ox, oy, range) {
    let best = null;
    let bestD2 = range * range;
    this.forEachNear('tanks', ox, oy, range, (other) => {
      if (!other.alive || other === tank || other.stealthAlpha < 0.22) return;
      if (tank.team && other.team && tank.team === other.team) return;
      // Boss turrets spare low-level (< Lv 20) tanks unless provoked!
      if (tank.isBoss && other.level < 20 && other.id !== tank.lastAttackerId) return;
      if (TANKS[other.classId]?.smol && other.smolUnits && other.smolUnits.length) {
        for (const u of other.smolUnits) {
          if (!u.alive) continue;
          const dx = u.x - ox;
          const dy = u.y - oy;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; best = u; }
        }
        return;
      }
      const dx = other.x - ox;
      const dy = other.y - oy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = other; }
    });
    if (best || tank.isBoss) return best;
    this.forEachNear('polys', ox, oy, range, (poly) => {
      if (poly.hp <= 0 || poly.alpha < 0.25) return;
      const dx = poly.x - ox;
      const dy = poly.y - oy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = poly; }
    });
    return best;
  }

  pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  rayIntersectAABB(ox, oy, dx, dy, maxD, w) {
    const invX = dx !== 0 ? 1 / dx : 1e9;
    const invY = dy !== 0 ? 1 / dy : 1e9;
    const t1 = (w.x - ox) * invX;
    const t2 = (w.x + w.w - ox) * invX;
    const t3 = (w.y - oy) * invY;
    const t4 = (w.y + w.h - oy) * invY;
    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
    if (tmax < 0 || tmin > tmax || tmin > maxD) return null;
    return Math.max(0, tmin);
  }

  updateCamera(dt) {
    const me = this.player;
    if (me && me.alive) {
      const def = TANKS[me.classId] || TANKS.tank;
      const spZoom = this.getSpecialLevel(me, 'sniperZoom');
      const effFov = def.fovMult * (1 + spZoom * 0.08);
      const lvZoom = 1 / (1 + Math.min(me.level - 1, 90) * 0.0046);
      const desiredZoom = clamp((lvZoom / effFov) * this.admin.fovMult, 0.30, 1.85);
      const zLerp = 1 - Math.exp(-2.8 * dt);
      const oLerp = 1 - Math.exp(-4.5 * dt);
      const cLerp = 1 - Math.exp(-11 * dt);
      this.camera.zoom += (desiredZoom - this.camera.zoom) * zLerp;

      // Predator / Apex Predator Right-Click sniper camera offset!
      let wantOffX = 0;
      let wantOffY = 0;
      if (def.zoomAbility && me.input.repel) {
        const ang = Math.atan2(this.mouseWorld.y - me.y, this.mouseWorld.x - me.x);
        wantOffX = Math.cos(ang) * def.zoomAbility;
        wantOffY = Math.sin(ang) * def.zoomAbility;
      }
      this.camera.offX += (wantOffX - this.camera.offX) * oLerp;
      this.camera.offY += (wantOffY - this.camera.offY) * oLerp;

      const tx = me.x + this.camera.offX;
      const ty = me.y + this.camera.offY;
      this.camera.x += (tx - this.camera.x) * cLerp;
      this.camera.y += (ty - this.camera.y) * cLerp;
    } else if (this.spectateTargetId) {
      const target = this.getSpectateTarget();
      if (target) {
        const def = TANKS[target.classId] || TANKS.tank;
        const desiredZoom = clamp(0.92 / Math.max(0.95, def.fovMult || 1), 0.36, 1.05);
        const sLerp = 1 - Math.exp(-7 * dt);
        this.camera.x += (target.x - this.camera.x) * sLerp;
        this.camera.y += (target.y - this.camera.y) * sLerp;
        this.camera.zoom += (desiredZoom - this.camera.zoom) * (1 - Math.exp(-3 * dt));
      } else {
        this.spectateTargetId = null;
      }
    } else {
      // Gentle scenic pan across the live arena behind the Title Screen
      const sLerp = 1 - Math.exp(-2 * dt);
      const tx = this.arenaW * 0.5 + Math.cos(this.simTime * 0.14) * 520;
      const ty = this.arenaH * 0.5 + Math.sin(this.simTime * 0.11) * 420;
      this.camera.x += (tx - this.camera.x) * sLerp;
      this.camera.y += (ty - this.camera.y) * sLerp;
      this.camera.zoom += (0.82 - this.camera.zoom) * sLerp;
    }
    if (!Number.isFinite(this.camera.x)) this.camera.x = this.arenaW * 0.5;
    if (!Number.isFinite(this.camera.y)) this.camera.y = this.arenaH * 0.5;
    if (!Number.isFinite(this.camera.offX)) this.camera.offX = 0;
    if (!Number.isFinite(this.camera.offY)) this.camera.offY = 0;
    if (!Number.isFinite(this.camera.zoom) || this.camera.zoom <= 0.05) this.camera.zoom = 0.85;
  }

  updateMouseWorld() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const z = (Number.isFinite(this.camera.zoom) && this.camera.zoom > 0.05) ? this.camera.zoom : 0.85;
    this.mouseWorld.x = (Number.isFinite(this.camera.x) ? this.camera.x : this.arenaW * 0.5) + (this.mouseScreen.x - W * 0.5) / z;
    this.mouseWorld.y = (Number.isFinite(this.camera.y) ? this.camera.y : this.arenaH * 0.5) + (this.mouseScreen.y - H * 0.5) / z;
  }

  getLeaderboard() {
    if (this._remoteLeaderboard) return this._remoteLeaderboard;
    return this.tanks
      .filter((t) => t.alive && !t.isBoss)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getLeader() {
    if (this._remoteLeader) return this._remoteLeader;
    if (this.cachedLeader && this.cachedLeader.alive) return this.cachedLeader;
    const lb = this.getLeaderboard();
    return lb.length ? lb[0] : null;
  }

  // ==================== ONLINE MULTIPLAYER HOST & GUEST SYNC ====================
  spawnRemotePlayer(peerId, nick = 'Player', startLevel = 1) {
    this.removeRemotePlayer(peerId);
    const cleanNick = (nick || 'Player').trim().slice(0, 18) || 'Player';
    const team = this.mode.teams === 2
      ? (Math.random() < 0.5 ? 'blue' : 'red')
      : this.mode.teams === 4
      ? ['blue', 'red', 'green', 'purple'][Math.floor(Math.random() * 4)]
      : null;
    const tank = this.createTank({
      name: cleanNick,
      isPlayer: false,
      classId: 'tank',
      team,
      level: Math.max(1, startLevel),
    });
    tank.isRemotePlayer = true;
    tank.peerId = peerId;
    tank.invuln = 2.5;
    if (!tank.team) tank.color = COLORS.enemy;
    this.pushToast(`${cleanNick} joined the arena online!`, 'is-online');
    return tank;
  }

  removeRemotePlayer(peerId) {
    this._peerSync.delete(peerId);
    for (let i = this.tanks.length - 1; i >= 0; i--) {
      const t = this.tanks[i];
      if (t.isRemotePlayer && t.peerId === peerId) {
        this.removeTankEntities(t.id);
        this.tanks.splice(i, 1);
      }
    }
  }

  getRemotePlayerTank(peerId) {
    return this.tanks.find((t) => t.isRemotePlayer && t.peerId === peerId) || null;
  }

  resetGuestPrediction() {
    this._predSeq = 0;
    this._pendingInputs.length = 0;
    this._remotePolyMap.clear();
    this._hostSimRate = 1.0;
    this._lastRemoteSnapT = null;
    this._lastRemoteSnapWall = 0;
    this._lastHudSig = '';
    if (this.player) {
      this.player._px = this.player.x;
      this.player._py = this.player.y;
      this.player._pvx = this.player.vx || 0;
      this.player._pvy = this.player.vy || 0;
      this.player._reconOffX = 0;
      this.player._reconOffY = 0;
    }
  }

  _getPeerSync(peerId) {
    let st = this._peerSync.get(peerId);
    if (!st) {
      st = {
        staticVer: -1,
        metaHash: '',
        polySigs: new Map(),
        tankMeta: new Map(),
        snapCount: 0,
        hadShards: false,
      };
      this._peerSync.set(peerId, st);
    }
    return st;
  }

  // Static arena data sent ONCE on join or mode/arena change via reliable channel
  exportStaticArena() {
    return {
      v: this._staticVer,
      m: this.mode.id,
      aw: this.arenaW,
      ah: this.arenaH,
      w: this.walls.length ? this.walls : null,
      b: this.teamBases.length ? this.teamBases : null,
      pt: this.portals.length ? this.portals : null,
      pz: this.purpleZones.length ? this.purpleZones : null,
      rz: this.radioactiveZone || null,
    };
  }

  applyRemoteStatic(st) {
    if (!st) return;
    if (st.m && this.mode.id !== st.m && GAME_MODES[st.m]) {
      this.mode = GAME_MODES[st.m];
    }
    if (st.aw) this.arenaW = st.aw;
    if (st.ah) this.arenaH = st.ah;
    this.walls = st.w || [];
    this.teamBases = st.b || [];
    this.boostPads = [];
    this.portals = st.pt || [];
    this.purpleZones = st.pz || [];
    this.radioactiveZone = st.rz || null;
  }

  // Low-frequency metadata (leaderboard, kill feed, active arena event) sent ONLY when changed via reliable channel
  exportMetaIfChanged(peerId, force = false) {
    const sync = this._getPeerSync(peerId);
    const lb = this.getLeaderboard().map((t) => [
      t.id, t.name, Math.round(t.score), t.classId, t.team || '', t.color, (t.isPlayer || t.isRemotePlayer) ? 1 : 0,
    ]);
    const kf = this.killFeed.length
      ? this.killFeed.map((k) => [
          k.id, k.killer, k.killerClass, k.killerColor, k.killerIsBoss ? 1 : 0,
          k.victim, k.victimClass, k.victimColor, k.victimIsBoss ? 1 : 0,
          k.killerId || 0, k.victimId || 0,
        ])
      : null;
    const ev = this.activeEvent
      ? [
          this.activeEvent.id,
          Math.round(this.activeEvent.timeLeft || 0),
          Math.round(this.activeEvent.duration || 30),
          Math.round(this.activeEvent.zoneX || this.arenaW * 0.5),
          Math.round(this.activeEvent.zoneY || this.arenaH * 0.5),
          Math.round(this.activeEvent.zoneR || 420),
        ]
      : null;

    // Fast lightweight digest so unchanged frames skip serialization & bandwidth completely
    let hash = `${ev ? ev[0] + ':' + ev[1] + ':' + ev[3] + ':' + ev[4] : ''}|${kf ? kf.length + ':' + kf[0][0] : ''}|`;
    for (let i = 0; i < lb.length; i++) {
      hash += `${lb[i][0]}:${lb[i][2]}:${lb[i][3]};`;
    }
    if (!force && hash === sync.metaHash) return null;
    sync.metaHash = hash;
    return { lb, kf, ev };
  }

  applyRemoteMeta(meta, myId = null) {
    if (!meta) return;
    const pid = myId || this.player?.id || null;
    if (meta.lb) {
      this._remoteLeaderboard = meta.lb.map((e) => ({
        id: e[0],
        name: e[1],
        score: e[2],
        classId: e[3],
        team: e[4] || null,
        color: e[4] ? (TEAM_COLORS[e[4]] || e[5]) : (e[0] === pid ? COLORS.player : COLORS.enemy),
        isHuman: !!e[6],
      }));
    }
    if (meta.kf !== undefined) {
      this.killFeed = (meta.kf || []).map((e) => ({
        id: e[0],
        killer: e[1],
        killerClass: e[2],
        killerColor: e[3],
        killerIsBoss: !!e[4],
        killerIsPlayer: !!(pid && e[9] === pid),
        victim: e[5],
        victimClass: e[6],
        victimColor: e[7],
        victimIsBoss: !!e[8],
        victimIsPlayer: !!(pid && e[10] === pid),
        time: this.simTime,
        ttl: 8.5,
      }));
    }
    if (meta.ev !== undefined) {
      if (meta.ev && ARENA_EVENT_DEFS[meta.ev[0]]) {
        const def = ARENA_EVENT_DEFS[meta.ev[0]];
        this.activeEvent = {
          ...def,
          id: meta.ev[0],
          timeLeft: meta.ev[1],
          duration: meta.ev[2],
          zoneX: meta.ev[3] ?? this.arenaW * 0.5,
          zoneY: meta.ev[4] ?? this.arenaH * 0.5,
          zoneR: meta.ev[5] ?? 420,
        };
      } else {
        this.activeEvent = null;
      }
    }
    if (this.onHudDirty) this.onHudDirty();
  }

  exportSnapshotForPeer(peerId, opts = {}) {
    const me = this.getRemotePlayerTank(peerId);
    const sync = this._getPeerSync(peerId);
    sync.snapCount++;
    // Full keyframe ONLY on join/respawn/recovery or every ~9s (180 snaps at 20Hz) so normal ticks stay tiny (<4KB)!
    const isKeyframe = !!opts.forceFull || (sync.snapCount % 180 === 1);

    const cx = me ? me.x : this.arenaW * 0.5;
    const cy = me ? me.y : this.arenaH * 0.5;
    const viewX = 1280;
    const viewY = 860;

    const r0 = Math.round;
    const r1 = (v) => Math.round(v * 10) / 10;
    const r2 = (v) => Math.round(v * 100) / 100;
    const r3 = (v) => Math.round(v * 1000) / 1000;

    // 1. Compact positional tank tuples (caches unchanging name/class/team/color per peer!)
    const tanksOut = [];
    const seenTankIds = new Set();
    let humanCount = 0;
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      if (!t.alive) continue;
      if (t.isPlayer || t.isRemotePlayer) humanCount++;
      if (t !== me && (Math.abs(t.x - cx) > viewX || Math.abs(t.y - cy) > viewY)) continue;
      seenTankIds.add(t.id);

      const metaKey = `${t.name}|${t.classId}|${t.team || ''}|${t.color}|${t.barrelColor || ''}`;
      let meta = null;
      if (isKeyframe || sync.tankMeta.get(t.id) !== metaKey) {
        sync.tankMeta.set(t.id, metaKey);
        meta = [t.name, t.classId, t.team || null, t.color, t.barrelColor || null];
      }

      const flags =
        ((t.isPlayer || t.isRemotePlayer) ? 1 : 0) |
        (t.isBoss ? 2 : 0) |
        (t.rainbow ? 4 : 0) |
        (t.vacuumActive ? 8 : 0) |
        (t.slowTimer > 0 ? 16 : 0) |
        (t.domainStunned ? 32 : 0) |
        (t.smolAnchorVisible !== false ? 64 : 0) |
        (t.radBurnTimer > 0 ? 128 : 0);

      // Omit barrelRecoil when every barrel is resting at 0
      let br = null;
      if (t.barrelRecoil && t.barrelRecoil.length) {
        for (let bi = 0; bi < t.barrelRecoil.length; bi++) {
          if (t.barrelRecoil[bi] > 0.01) {
            br = t.barrelRecoil.map(r2);
            break;
          }
        }
      }
      const ta = (t.turretAngles && t.turretAngles.length) ? t.turretAngles.map(r2) : null;

      // Sparse extras object ONLY when this tank actually uses special abilities/units
      const def = TANKS[t.classId];
      let ex = null;
      const setEx = (k, v) => {
        if (!ex) ex = {};
        ex[k] = v;
      };
      if (t.mimicAlpha > 0.01) {
        setEx('ma', r2(t.mimicAlpha));
        setEx('ms', r2(t.mimicSpin || 0));
      }
      if (t.vacuumActive) setEx('vr', r0(t.vacuumRange || 108));
      if (t.shields && t.shields.length) {
        setEx('sh', t.shields.map((s) => [r0(s.x), r0(s.y), r1(s.radius), r2(s.angle), s.color]));
      }
      if (t.orbitPods && t.orbitPods.length) {
        setEx('op', t.orbitPods.map((p) => [r0(p.x), r0(p.y), r1(p.radius), r2(p.turretAngle), r2(p.recoil || 0)]));
      }
      if (t.stomach && t.stomach.length) {
        setEx('sm', t.stomach.map((e) => [e.color, r2(e.size), r2(e.maxSize)]));
        setEx('smc', t.stomachCap || 12);
      }
      if (def?.scavenger) setEx('ec', this.getScavengerEatSlots(t));
      if (def?.bloated && t.bloatCharge > 0.005) setEx('bl', r2(t.bloatCharge));
      if (def?.shotgun && t.shotgunCharge > 0.005) setEx('sg', r2(t.shotgunCharge));
      if (def?.gojo) {
        setEx('gj', [
          t.gojoDomainActive ? 1 : 0, r0(t.gojoDomainRadius || 0), t.gojoBandanaOff ? 1 : 0,
          r2(t.gojoPurpleCharge || 0), r2(t.gojoRedCd || 0), r2(t.gojoPurpleCd || 0), r1(t.gojoDomainTimer || 0),
        ]);
      }
      if (def?.reflectWall || def?.reflectAura) {
        if (t.wallFlash > 0.02) setEx('wf', r2(t.wallFlash));
        const spRef = this.getSpecialLevel(t, 'reflectPower');
        if (spRef > 0) setEx('rl', spRef);
      }
      if (t.smolUnits && t.smolUnits.length) {
        setEx('su', t.smolUnits.map((u) => [
          r0(u.x), r0(u.y), r1(u.radius), r2(u.angle), u.alive ? 1 : 0,
          r2(u.hp / Math.max(1, u.maxHp)), r2((u.regenCharge || 0) / Math.max(1, u.maxHp)),
          r2(u.recoil || 0), r2(u.hitFlash || 0), u.bossRole || '',
        ]));
      }

      const row = [
        t.id, r0(t.x), r0(t.y), r0(t.vx), r0(t.vy), r2(t.angle), r2(t.spinAngle),
        r1(t.radius), r1(t.hp), r1(t.maxHp), r2(t.hitFlash), r2(t.invuln), r2(t.stealthAlpha),
        t.level, r0(t.score), flags, br, ta, meta,
      ];
      if (ex) row.push(ex);
      tanksOut.push(row);
    }
    for (const tid of sync.tankMeta.keys()) {
      if (!seenTankIds.has(tid)) sync.tankMeta.delete(tid);
    }

    // 2. Delta-encoded Polygons (2px quantized & no rotX churn — cuts Giant Shiny Middle delta traffic by ~85%!)
    const nextPolySigs = new Map();
    const polyOut = [];
    const maxPolysSnap = 135;
    let polyKept = 0;
    for (let i = 0; i < this.polygons.length; i++) {
      const p = this.polygons[i];
      if (p.hp <= 0 || Math.abs(p.x - cx) > viewX || Math.abs(p.y - cy) > viewY) continue;
      if (++polyKept > maxPolysSnap) break;
      const qx = Math.round(p.x * 0.5) * 2;
      const qy = Math.round(p.y * 0.5) * 2;
      const php = r0(p.hp);
      const hf = p.hitFlash > 0.04 ? 1 : 0;
      const al = p.alpha < 0.96 ? r1(p.alpha) : 1;
      const sig = `${qx},${qy},${php},${hf},${al}`;
      nextPolySigs.set(p.id, sig);
      if (isKeyframe || sync.polySigs.get(p.id) !== sig) {
        const tuple = [p.id, p.type, qx, qy, r1(p.radius), r2(p.angle), php, r0(p.maxHp), al, p.hitFlash > 0.04 ? r2(p.hitFlash) : 0];
        if (p.dim >= 3) tuple.push(r2(p.rotX), r2(p.rotY), p.dim >= 4 ? r2(p.rotW) : 0);
        polyOut.push(tuple);
      }
    }
    let polyRem = null;
    if (!isKeyframe) {
      for (const oldId of sync.polySigs.keys()) {
        if (!nextPolySigs.has(oldId)) {
          if (!polyRem) polyRem = [];
          polyRem.push(oldId);
        }
      }
    }
    sync.polySigs = nextPolySigs;

    // 3. Compact Projectiles (hard-capped to 120 nearest so snapshots ALWAYS stay under WebRTC's 16KiB single-frame ceiling!)
    const visibleProjs = [];
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.hp <= 0 || p.life <= 0 || Math.abs(p.x - cx) > viewX || Math.abs(p.y - cy) > viewY) continue;
      visibleProjs.push(p);
    }
    const maxProjsSnap = 120;
    if (visibleProjs.length > maxProjsSnap) {
      visibleProjs.sort((a, b) => {
        const da = (a.x - cx) * (a.x - cx) + (a.y - cy) * (a.y - cy);
        const db = (b.x - cx) * (b.x - cx) + (b.y - cy) * (b.y - cy);
        return da - db;
      });
      visibleProjs.length = maxProjsSnap;
    }
    const projsOut = [];
    for (let i = 0; i < visibleProjs.length; i++) {
      const p = visibleProjs[i];
      const row = [
        p.id, p.kind, p.ownerId, p.team || null, p.color, p.accent || null,
        r0(p.x), r0(p.y), r0(p.vx), r0(p.vy), r1(p.radius), r2(p.angle),
      ];
      let pex = null;
      const setPex = (k, v) => {
        if (!pex) pex = {};
        pex[k] = v;
      };
      if ((p.alpha ?? 1) < 0.99) setPex('al', r2(p.alpha));
      if (p.gateState) setPex('gs', p.gateState);
      if (p.partnerId) setPex('pt', p.partnerId);
      if (p.flashProgress > 0.01) setPex('fp', r2(p.flashProgress));
      if (p.kind === 'splitter' || p.kind === 'cluster' || p.kind === 'tripwireNode' || p.kind === 'gateNode') {
        setPex('ag', r2(p.age || 0));
        if (p.splitDelay && p.splitDelay !== 2) setPex('sd', r2(p.splitDelay));
      }
      if (p.isStasis) setPex('st', 1);
      if (p.decoyShape) setPex('dc', p.decoyShape);
      if (p.mineArmed || p.shrapnelArmed) setPex('ar', 1);
      if (p.infinityFrozen || p.infinitySlowed || p.auraSlowed > 0) setPex('inf', p.infinityFrozen ? 2 : 1);
      if (p.reflected) setPex('rf', 1);
      if (p.kind === 'scaleBullet') {
        setPex('tm', p.scaleMode === 'grow' ? 'g' : p.scaleMode === 'shrink' ? 's' : 'p');
      } else if (p.kind === 'stallBullet') {
        setPex('tm', p.stallPhase === 'hover' ? 'hv' : p.stallPhase === 'snapped' ? 'sn' : p.stallMode === 'blink' ? 'bl' : 'la');
      } else if (p.kind === 'amalgamBullet') {
        setPex('tm', p.amalgamMode === 'bola' ? 'bo' : p.amalgamMode === 'glutton' ? 'gl' : 'mg');
        const mc = (p.mergeCount || 0) + (p.gluttonStacks || 0);
        if (mc > 0) setPex('mc', mc);
      } else if (p.kind === 'helixBullet') {
        setPex('tm', p.helixMode === 'halo' ? (p.haloReleased ? 'hr' : 'ha') : p.helixMode === 'spiro' ? 'sp' : 'wv');
      } else if (p.kind === 'phaseBullet') {
        if ((p.phaseCharges || 0) > 0) setPex('ph', p.phaseCharges);
      } else if (p.kind === 'moonBullet') {
        setPex('mc', p.moonCount || 2);
        setPex('mr', r0(p.moonOrbitR || 28));
        setPex('ag', r2(p.moonAngle || 0));
      } else if (p.kind === 'sawBullet') {
        setPex('ag', r2(p.sawSpin || 0));
      } else if (p.kind === 'zoneBullet') {
        setPex('ag', r2(p.zoneSpin || 0));
      } else if (p.kind === 'hazardZone') {
        setPex('ag', r2(p.seed || 0));
      } else if (p.kind === 'echoBullet' && (p.echoIndex || 0) > 0) {
        setPex('ei', p.echoIndex);
      }
      if (pex) row.push(pex);
      projsOut.push(row);
    }

    // 4. Shards (capped to 48 nearest, omitted completely when none are visible)
    const shardsOut = [];
    const maxShardsSnap = 48;
    for (let i = 0; i < this.shards.length && shardsOut.length < maxShardsSnap; i++) {
      const s = this.shards[i];
      if (s.collected || s.life <= 0 || Math.abs(s.x - cx) > viewX || Math.abs(s.y - cy) > viewY) continue;
      shardsOut.push([
        s.id, s.kind, r0(s.x), r0(s.y), r1(s.radius), r2(s.angle),
        s.color, r1(s.life), r1(s.maxLife), r1(s.phase || 0),
        s.cannonShape || null, r0(s.cannonLen || 0), r0(s.cannonWid || 0), s.accent || null, s.barrelColor || null,
        s.dim || 2,
      ]);
    }

    const leader = this.getLeader();
    const snap = {
      v: 2,
      s: opts.snapSeq || sync.snapCount,
      a: opts.ack || 0,
      t: r3(this.simTime),
      myId: me ? me.id : null,
      me: me ? {
        id: me.id, alive: me.alive, classId: me.classId, team: me.team,
        level: me.level, xp: r0(me.xp), score: r0(me.score), kills: me.kills,
        skillPoints: me.skillPoints, spentPoints: me.spentPoints, ignoredTier: me.ignoredTier,
        specialKey: me.specialKey, specialLevel: me.specialLevel,
        stats: { ...me.stats }, stomachCap: me.stomachCap,
        bloatCharge: r2(me.bloatCharge || 0), shotgunCharge: r2(me.shotgunCharge || 0),
      } : null,
      tk: tanksOut,
      pj: projsOut,
      ldr: leader ? [leader.id, r0(leader.x), r0(leader.y), leader.name] : null,
      hum: humanCount || 1,
    };

    if (isKeyframe) {
      snap.pf = 1;
      snap.po = polyOut;
    } else {
      if (polyOut.length) snap.pa = polyOut;
      if (polyRem && polyRem.length) snap.pr = polyRem;
    }
    if (shardsOut.length || sync.hadShards) {
      snap.sh = shardsOut;
      sync.hadShards = shardsOut.length > 0;
    }
    if (this.admin.icePhysics) snap.ice = 1;
    if (this.royale) {
      snap.roy = [
        r0(this.royale.centerX), r0(this.royale.centerY), r0(this.royale.radius),
        r0(this.royale.nextCenterX), r0(this.royale.nextCenterY), r0(this.royale.nextRadius),
        this.royale.aliveCount || 0, this.royale.phase || 1,
      ];
    }
    return snap;
  }

  // Exact dt-invariant tank movement step shared by Guest client-side prediction & server reconciliation
  _predictStepCoords(state, tank, mx, my, dt) {
    const def = TANKS[tank.classId] || TANKS.tank;
    const dragK = this._remoteIcePhysics ? 0.95 : 9.05;
    const dragDecay = Math.exp(-dragK * dt);
    const spThrust = this.getSpecialLevel(tank, 'thrusterBoost');
    const spSniper = this.getSpecialLevel(tank, 'sniperZoom');
    const spSwarmWeight = this.getSpecialLevel(tank, 'necroCap') + this.getSpecialLevel(tank, 'droneCap');
    const spBloatWeight = this.getSpecialLevel(tank, 'bloatReservoir');
    const spRingSpd = this.getSpecialLevel(tank, 'ringStorm');
    const spFanWeight = this.getSpecialLevel(tank, 'fanBarrage');
    const spReflect = this.getSpecialLevel(tank, 'reflectPower');
    const specialSpdMult = (1 + spThrust * 0.05 + spRingSpd * 0.06) * Math.pow(0.97, spSniper) * Math.pow(0.975, spSwarmWeight) * Math.pow(0.98, spBloatWeight) * Math.pow(0.965, spFanWeight) * Math.pow(0.97, spReflect);
    const lvSlow = Math.max(0.76, 1 - ((tank.level || 1) - 1) * 0.0020);
    const slowMult = (tank.slowTimer || 0) > 0 ? clamp(tank.slowFactor || 0.55, 0.25, 1) : 1;
    const moveSpd = tank.stats?.moveSpd || 0;
    const moveSpeed = (230 + moveSpd * 21) * lvSlow * (def.speedMult || 1) * specialSpdMult * slowMult;
    const targetVx = mx * moveSpeed * 0.92;
    const targetVy = my * moveSpeed * 0.92;
    const prevVx = state.vx;
    const prevVy = state.vy;
    state.vx = state.vx * dragDecay + targetVx * (1 - dragDecay);
    state.vy = state.vy * dragDecay + targetVy * (1 - dragDecay);
    state.x += (prevVx + state.vx) * 0.5 * dt;
    state.y += (prevVy + state.vy) * 0.5 * dt;
    state.x = clamp(state.x, state.radius, this.arenaW - state.radius);
    state.y = clamp(state.y, state.radius, this.arenaH - state.radius);
    if (this.walls.length) this.resolveCircleWalls(state);
  }

  applyRemoteSnapshot(snap) {
    if (!snap) return;
    if (snap.m && this.mode.id !== snap.m && GAME_MODES[snap.m]) {
      this.mode = GAME_MODES[snap.m];
    }
    if (snap.aw) this.arenaW = snap.aw;
    if (snap.ah) this.arenaH = snap.ah;
    const nowWall = performance.now();
    if (typeof snap.t === 'number' && this._lastRemoteSnapT !== null && this._lastRemoteSnapWall > 0) {
      const dtWall = (nowWall - this._lastRemoteSnapWall) / 1000;
      const dtSim = snap.t - this._lastRemoteSnapT;
      if (dtWall >= 0.025 && dtWall <= 0.5 && dtSim > 0 && dtSim <= 0.6) {
        const instRate = clamp(dtSim / dtWall, 0.45, 1.05);
        this._hostSimRate = this._hostSimRate * 0.84 + instRate * 0.16;
      }
    }
    if (typeof snap.t === 'number') {
      this._lastRemoteSnapT = snap.t;
      this._lastRemoteSnapWall = nowWall;
    }
    this.simTime = snap.t || this.simTime;
    if (snap.walls) this.walls = snap.walls;
    if (snap.bases) this.teamBases = snap.bases;
    this._remoteIcePhysics = !!snap.ice;

    if (snap.roy) {
      if (!this.royale) {
        this.royale = {
          centerX: snap.roy[0], centerY: snap.roy[1], radius: snap.roy[2],
          nextCenterX: snap.roy[3], nextCenterY: snap.roy[4], nextRadius: snap.roy[5],
          aliveCount: snap.roy[6], phase: snap.roy[7], maxPhases: 5, dps: 12,
        };
      } else {
        this.royale.centerX = snap.roy[0];
        this.royale.centerY = snap.roy[1];
        this.royale.radius = snap.roy[2];
        this.royale.nextCenterX = snap.roy[3];
        this.royale.nextCenterY = snap.roy[4];
        this.royale.nextRadius = snap.roy[5];
        this.royale.aliveCount = snap.roy[6];
        this.royale.phase = snap.roy[7];
      }
    } else if (!this.mode.royale) {
      this.royale = null;
    }

    const prevTankMap = new Map(this.tanks.map((t) => [t.id, t]));
    const myId = snap.myId;
    const nextTanks = [];
    let myTank = null;
    let missingMeta = false;

    const rawTanks = snap.tk || snap.tanks || [];
    for (let i = 0; i < rawTanks.length; i++) {
      const row = rawTanks[i];
      const isCompact = Array.isArray(row);
      const id = isCompact ? row[0] : row.id;
      const prev = prevTankMap.get(id);
      const isMe = id === myId;

      let name, classId, team, rawColor, barrelColor;
      let sx, sy, svx, svy, sa, spinA, rad, hp, mhp, hf, iv, stAlpha, lv, sc, flags, br, ta, ex;
      if (isCompact) {
        sx = row[1]; sy = row[2]; svx = row[3]; svy = row[4];
        sa = row[5]; spinA = row[6]; rad = row[7]; hp = row[8]; mhp = row[9];
        hf = row[10]; iv = row[11]; stAlpha = row[12]; lv = row[13]; sc = row[14];
        flags = row[15] || 0; br = row[16]; ta = row[17];
        const meta = row[18];
        ex = row[19] || null;
        if (meta) {
          name = meta[0]; classId = meta[1]; team = meta[2]; rawColor = meta[3]; barrelColor = meta[4];
        } else if (prev) {
          name = prev.name; classId = prev.classId; team = prev.team; rawColor = prev._rawColor || prev.color; barrelColor = prev.barrelColor;
        } else {
          name = 'Player'; classId = 'tank'; team = null; rawColor = COLORS.enemy; barrelColor = null;
          missingMeta = true;
        }
      } else {
        name = row.n; classId = row.c; team = row.tm; rawColor = row.col; barrelColor = row.bc;
        sx = row.x; sy = row.y; svx = row.vx; svy = row.vy;
        sa = row.a; spinA = row.sa; rad = row.r; hp = row.hp; mhp = row.mhp;
        hf = row.hf; iv = row.iv; stAlpha = row.st; lv = row.lv; sc = row.sc;
        flags = (row.hu ? 1 : 0) | (row.bs ? 2 : 0) | (row.rb ? 4 : 0) | (row.va ? 8 : 0) | (row.sl ? 16 : 0) | (row.ds ? 32 : 0) | (row.sav !== 0 ? 64 : 0);
        br = row.br; ta = row.ta;
        ex = row;
      }

      const isHuman = !!(flags & 1);
      const isBoss = !!(flags & 2);
      const mutDef = ensureMutantTankDef(classId);
      const isMutant = !!(mutDef?.isMutant || team === 'mutant');
      const col = team
        ? (TEAM_COLORS[team] || rawColor)
        : isBoss
        ? rawColor
        : isMe
        ? COLORS.player
        : COLORS.enemy;

      const tk = prev || {
        id,
        x: sx,
        y: sy,
        angle: sa,
        stats: {},
        input: { mx: 0, my: 0, aimX: sx + 100, aimY: sy, fire: false, repel: false },
      };

      const prevVisX = tk.x;
      const prevVisY = tk.y;

      tk.name = name;
      tk.classId = classId;
      tk.team = team;
      tk._rawColor = rawColor;
      tk.isPlayer = isMe;
      tk.isRemotePlayer = !isMe && isHuman;
      tk.isBoss = isBoss;
      tk.isMutant = isMutant;
      tk.alive = true;
      tk.level = lv;
      tk.score = sc;
      tk.radius = rad;
      tk.hp = hp;
      tk.maxHp = mhp;
      tk.color = col;
      tk.barrelColor = barrelColor;
      tk.rainbow = !!(flags & 4);
      tk.hitFlash = hf;
      tk.invuln = iv;
      tk.stealthAlpha = stAlpha;
      tk.vacuumActive = !!(flags & 8);
      tk.slowTimer = (flags & 16) ? 0.5 : 0;
      tk.domainStunned = !!(flags & 32);
      tk.radBurnTimer = (flags & 128) ? 0.45 : 0;
      tk.barrelRecoil = br || [];
      tk.turretAngles = ta || [];

      tk.mimicAlpha = ex?.ma || 0;
      tk.mimicSpin = ex?.ms || 0;
      tk.vacuumRange = ex?.vr || 108;
      tk.shields = ex?.sh ? ex.sh.map((s) => ({ x: s[0], y: s[1], radius: s[2], angle: s[3], color: s[4] })) : [];
      tk.orbitPods = ex?.op ? ex.op.map((p) => ({ x: p[0], y: p[1], radius: p[2], turretAngle: p[3], recoil: p[4] })) : [];
      tk.stomach = ex?.sm ? ex.sm.map((e) => ({ color: e[0], size: e[1], maxSize: e[2] })) : [];
      tk.stomachCap = ex?.smc || 12;
      tk.eatSlots = ex?.ec || 3;
      tk.bloatCharge = ex?.bl || 0;
      tk.shotgunCharge = ex?.sg || 0;
      if (ex?.gj) {
        tk.gojoDomainActive = !!ex.gj[0];
        tk.gojoDomainRadius = ex.gj[1] || 0;
        tk.gojoBandanaOff = !!ex.gj[2];
        tk.gojoPurpleCharge = ex.gj[3] || 0;
        tk.gojoRedCd = ex.gj[4] || 0;
        tk.gojoPurpleCd = ex.gj[5] || 0;
        tk.gojoDomainTimer = ex.gj[6] || 0;
      } else {
        tk.gojoDomainActive = false;
        tk.gojoDomainRadius = 0;
        tk.gojoBandanaOff = false;
        tk.gojoPurpleCharge = 0;
      }
      tk.wallFlash = ex?.wf || 0;
      tk.reflectPowerLevel = ex?.rl || 0;
      if (!isMe || tk.smolAnchorVisible === undefined) tk.smolAnchorVisible = !!(flags & 64);

      if (ex?.su) {
        const prevUnits = prev?.smolUnits || [];
        tk.smolUnits = ex.su.map((u, idx) => {
          const pu = prevUnits[idx];
          const snapDist = pu ? Math.hypot(u[0] - pu.x, u[1] - pu.y) : 999;
          const keepPos = pu && snapDist < 220;
          return {
            slotIdx: idx,
            x: keepPos ? pu.x : u[0],
            y: keepPos ? pu.y : u[1],
            _tx: u[0],
            _ty: u[1],
            _ta: u[3],
            radius: u[2],
            angle: keepPos ? pu.angle : u[3],
            alive: !!u[4],
            hp: u[5],
            maxHp: 1,
            regenCharge: u[6],
            recoil: u[7],
            hitFlash: u[8],
            bossRole: u[9] || null,
          };
        });
      } else {
        tk.smolUnits = [];
      }

      if (isMe && snap.me) {
        tk.xp = snap.me.xp;
        tk.kills = snap.me.kills;
        tk.skillPoints = snap.me.skillPoints;
        tk.spentPoints = snap.me.spentPoints;
        tk.ignoredTier = snap.me.ignoredTier;
        tk.specialKey = snap.me.specialKey;
        tk.specialLevel = snap.me.specialLevel;
        tk.stats = snap.me.stats;
        tk.stomachCap = snap.me.stomachCap;
        tk.bloatCharge = snap.me.bloatCharge ?? tk.bloatCharge ?? 0;
        tk.shotgunCharge = snap.me.shotgunCharge ?? tk.shotgunCharge ?? 0;
        myTank = tk;

        // ---- Client-Side Prediction Server Reconciliation (Zero-Latency Controls!) ----
        const ack = snap.a || 0;
        if (ack > 0 && this._pendingInputs.length) {
          let cut = 0;
          while (cut < this._pendingInputs.length && this._pendingInputs[cut].seq <= ack) cut++;
          if (cut > 0) this._pendingInputs.splice(0, cut);
        }
        // Cap unacked input replay to 18 ticks (~300ms) so a brief network hiccup never rubberbands wildly
        if (this._pendingInputs.length > 18) {
          this._pendingInputs.splice(0, this._pendingInputs.length - 18);
        }

        const st = { x: sx, y: sy, vx: svx, vy: svy, radius: rad };
        if (!tk.domainStunned) {
          for (let pi = 0; pi < this._pendingInputs.length; pi++) {
            const inp = this._pendingInputs[pi];
            this._predictStepCoords(st, tk, inp.mx, inp.my, inp.dt);
          }
        }
        tk._px = st.x;
        tk._py = st.y;
        tk._pvx = st.vx;
        tk._pvy = st.vy;
        tk.vx = st.vx;
        tk.vy = st.vy;

        if (!prev) {
          tk._reconOffX = 0;
          tk._reconOffY = 0;
          tk.x = st.x;
          tk.y = st.y;
          tk.angle = sa;
          tk.spinAngle = spinA;
        } else {
          const errX = prevVisX - st.x;
          const errY = prevVisY - st.y;
          const errDist = Math.hypot(errX, errY);
          if (errDist > 260) {
            // Hard snap on respawn, portal teleport, or huge displacement
            tk._reconOffX = 0;
            tk._reconOffY = 0;
          } else {
            // Preserve visual continuity on snapshot arrival and glide smoothly toward authoritative state
            tk._reconOffX = errX;
            tk._reconOffY = errY;
          }
          tk.x = tk._px + tk._reconOffX;
          tk.y = tk._py + tk._reconOffY;
          if (tk.domainStunned) tk.angle = sa;
        }
      } else {
        // Remote tank: store authoritative target + velocity for smooth 60fps dead-reckoning
        tk._tx = sx;
        tk._ty = sy;
        tk._ta = sa;
        tk._extrapAge = 0;
        if (!prev || Math.hypot(sx - tk.x, sy - tk.y) > 420) {
          tk.x = sx;
          tk.y = sy;
          tk.angle = sa;
          tk.spinAngle = spinA;
        }
        tk.vx = svx;
        tk.vy = svy;
      }

      nextTanks.push(tk);
    }

    this.cachedLeader = null;
    this.tanks = nextTanks;
    if (myTank) {
      this.player = myTank;
      this.playing = true;
    } else if (snap.me && !snap.me.alive && this.player) {
      this.player.alive = false;
    }

    // ---- Polygons: full keyframe (pf) OR delta patch (pa + pr) ----
    const snapT = typeof snap.t === 'number' ? snap.t : this.simTime;
    const upsertPoly = (a) => {
      const def = POLYGON_DEFS[a[1]] || POLYGON_DEFS.square;
      const prev = this._remotePolyMap.get(a[0]);
      const p = prev || {
        id: a[0], x: a[2], y: a[3], angle: a[5],
        rotX: a[10] || 0, rotY: a[11] || 0, rotZ: 0, rotW: a[12] || 0,
        _vx: 0, _vy: 0, _extrapAge: 0, _lastSnapT: snapT,
      };
      if (prev && prev._tx !== undefined && prev._lastSnapT !== undefined) {
        const dtPoly = snapT - prev._lastSnapT;
        const dx = a[2] - prev._tx;
        const dy = a[3] - prev._ty;
        if (dtPoly >= 0.03 && dtPoly <= 0.35 && Math.hypot(dx, dy) < 120) {
          p._vx = clamp(dx / dtPoly, -340, 340);
          p._vy = clamp(dy / dtPoly, -340, 340);
        } else {
          p._vx = 0;
          p._vy = 0;
        }
      }
      p._lastSnapT = snapT;
      p.type = a[1];
      p.sides = def.sides;
      p.color = def.color;
      p.shiny = !!def.shiny;
      p.radioactive = !!def.radioactive;
      p.radKind = def.radKind || null;
      p.isCrasher = !!def.isCrasher;
      p.dim = def.dim || 2;
      p.mesh = def.mesh || null;
      p.label = def.label || null;
      p._tx = a[2]; p._ty = a[3]; p._ta = a[5];
      p._extrapAge = 0;
      if (!prev || Math.hypot(a[2] - p.x, a[3] - p.y) > 240) {
        p.x = a[2]; p.y = a[3]; p.angle = a[5];
      }
      p.radius = a[4];
      p.hp = a[6];
      p.maxHp = a[7];
      p.alpha = a[8];
      p.hitFlash = a[9];
      if (a.length > 10) {
        p.rotX = a[10]; p.rotY = a[11]; p.rotW = a[12] || 0;
      }
      this._remotePolyMap.set(p.id, p);
      return p;
    };

    if (snap.pf || snap.polys) {
      const src = snap.po || snap.polys || [];
      const nextIds = new Set();
      const nextList = [];
      for (let i = 0; i < src.length; i++) {
        const p = upsertPoly(src[i]);
        nextIds.add(p.id);
        nextList.push(p);
      }
      for (const oldId of this._remotePolyMap.keys()) {
        if (!nextIds.has(oldId)) this._remotePolyMap.delete(oldId);
      }
      this.polygons = nextList;
    } else {
      if (snap.pr) {
        for (let i = 0; i < snap.pr.length; i++) {
          this._remotePolyMap.delete(snap.pr[i]);
        }
      }
      if (snap.pa) {
        for (let i = 0; i < snap.pa.length; i++) {
          upsertPoly(snap.pa[i]);
        }
      }
      this.polygons = Array.from(this._remotePolyMap.values());
    }

    // ---- Projectiles (compact v2 + partner linking for Electric Gates & Tripwires) ----
    const projById = new Map();
    const prevProjMap = new Map(this.projectiles.map((p) => [p.id, p]));
    const rawProjs = snap.pj || snap.projs || [];
    this.projectiles = rawProjs.map((a) => {
      const prev = prevProjMap.get(a[0]);
      const pex = (snap.v === 2 && a.length > 12 && a[12] && typeof a[12] === 'object') ? a[12] : null;
      const col = a[3]
        ? (TEAM_COLORS[a[3]] || a[4])
        : (a[1] === 'scavHoming' || a[1] === 'gojoBlue' || a[1] === 'gojoRed' || a[1] === 'gojoPurple')
        ? a[4]
        : (a[2] === myId ? COLORS.player : COLORS.enemy);
      const p = prev || { id: a[0], x: a[6], y: a[7], angle: a[11] };
      p.kind = a[1];
      p.ownerId = a[2];
      p.team = a[3];
      p.color = col;
      p.accent = a[5];
      p._tx = a[6]; p._ty = a[7];
      p._extrapAge = 0;
      if (!prev || Math.hypot(a[6] - p.x, a[7] - p.y) > 260) {
        p.x = a[6]; p.y = a[7];
      }
      p.vx = a[8]; p.vy = a[9];
      p.radius = a[10];
      p.angle = a[11];
      if (snap.v === 2) {
        p.alpha = pex?.al ?? 1;
        p.gateState = pex?.gs || null;
        p.partnerId = pex?.pt || null;
        p.flashProgress = pex?.fp || 0;
        p.age = pex?.ag || 0;
        p.splitDelay = pex?.sd ?? 2;
        p.isStasis = !!pex?.st;
        p.decoyShape = pex?.dc || null;
        p.mineArmed = !!pex?.ar;
        p.shrapnelArmed = !!pex?.ar;
        const inf = pex?.inf || 0;
        p.infinitySlowed = inf >= 1;
        p.infinityFrozen = inf >= 2;
        p.reflected = !!pex?.rf;
        p.trickMode = pex?.tm || null;
        p.mergeCount = pex?.mc || 0;
        p.phaseCharges = pex?.ph || 0;
        p.moonCount = p.kind === 'moonBullet' ? (pex?.mc || 2) : 0;
        p.moonOrbitR = p.kind === 'moonBullet' ? (pex?.mr || 28) : 0;
        p.moonAngle = p.kind === 'moonBullet' ? (pex?.ag || 0) : 0;
        p.sawSpin = p.kind === 'sawBullet' ? (pex?.ag || 0) : 0;
        p.zoneSpin = p.kind === 'zoneBullet' ? (pex?.ag || 0) : 0;
        p.seed = p.kind === 'hazardZone' ? (pex?.ag || 0) : 0;
        p.echoIndex = pex?.ei || 0;
      } else {
        p.alpha = a[12] ?? 1;
        p.gateState = a[13] || null;
        p.partnerId = a[14] || null;
        p.flashProgress = a[15] || 0;
        p.age = a[16] || 0;
        p.splitDelay = a[17] ?? 2;
        p.isStasis = !!a[18];
        p.decoyShape = a[19] || null;
        p.mineArmed = !!a[20];
        p.shrapnelArmed = !!a[20];
        p.infinitySlowed = (a[21] || 0) >= 1;
        p.infinityFrozen = (a[21] || 0) >= 2;
      }
      p._partner = null;
      p.hp = 10;
      p.life = 10;
      projById.set(p.id, p);
      return p;
    });
    for (const p of this.projectiles) {
      if (p.partnerId && projById.has(p.partnerId)) {
        p._partner = projById.get(p.partnerId);
      }
    }

    // ---- Shards & Launched Cannons ----
    const rawShards = snap.sh !== undefined ? snap.sh : snap.shards;
    if (rawShards !== undefined) {
      const prevShardMap = new Map(this.shards.map((s) => [s.id, s]));
      this.shards = (rawShards || []).map((a) => {
        const prev = prevShardMap.get(a[0]);
        let verts = prev?.verts || null;
        if (a[1] !== 'cannon' && !verts) {
          const r = a[4];
          verts = [];
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2;
            const seed = Math.sin(a[0] * 12.9898 + k * 78.233) * 43758.5453;
            const frac = seed - Math.floor(seed);
            const rm = k === 0 ? 0.45 : (0.76 + frac * 0.42);
            verts.push({ x: Math.cos(ang) * r * rm * 1.15, y: Math.sin(ang) * r * rm * 0.85 });
          }
        }
        return {
          id: a[0], kind: a[1], x: a[2], y: a[3], radius: a[4], angle: a[5],
          color: a[6], life: a[7], maxLife: a[8], phase: a[9],
          cannonShape: a[10], cannonLen: a[11], cannonWid: a[12], accent: a[13], barrelColor: a[14],
          dim: a[15], verts, crack: null, _path: prev?._path || null,
        };
      });
    }

    // Legacy fallback if lb/kf were embedded directly
    if (snap.lb) {
      this._remoteLeaderboard = snap.lb.map((e) => ({
        ...e,
        color: e.team ? (TEAM_COLORS[e.team] || e.color) : (e.id === myId ? COLORS.player : COLORS.enemy),
      }));
    }
    if (snap.kf) {
      this.killFeed = snap.kf.map((e) => ({
        id: e[0], killer: e[1], killerClass: e[2], killerColor: e[3], killerIsBoss: !!e[4],
        killerIsPlayer: !!(myId && e[9] === myId),
        victim: e[5], victimClass: e[6], victimColor: e[7], victimIsBoss: !!e[8],
        victimIsPlayer: !!(myId && e[10] === myId),
        time: this.simTime, ttl: 8.5,
      }));
    }
    if (snap.ldr) {
      this._remoteLeader = Array.isArray(snap.ldr)
        ? { id: snap.ldr[0], x: snap.ldr[1], y: snap.ldr[2], name: snap.ldr[3] }
        : snap.ldr;
    } else {
      this._remoteLeader = null;
    }
    this.remoteHumanCount = snap.hum || 1;
    if (this.onHudDirty) {
      const m = snap.me;
      const hudSig = m
        ? `${m.alive ? 1 : 0}|${m.classId}|${m.level}|${m.score}|${m.kills}|${m.skillPoints}|${m.ignoredTier}|${m.specialKey || ''}:${m.specialLevel || 0}|${this.remoteHumanCount}|${this.royale ? this.royale.aliveCount : 0}`
        : `dead|${this.remoteHumanCount}`;
      if (hudSig !== this._lastHudSig) {
        this._lastHudSig = hudSig;
        this.onHudDirty();
      }
    }
    return missingMeta;
  }

  stepRemoteClient(dt) {
    const simRate = clamp(this._hostSimRate || 1.0, 0.45, 1.05);
    const predDt = dt * simRate;
    this.simTime += predDt;
    this.updateMouseWorld();

    const aimLerp = 1 - Math.exp(-20 * dt);
    const reconDecay = Math.exp(-8.5 * dt);
    const tankLerp = 1 - Math.exp(-13 * dt);
    const polyLerp = 1 - Math.exp(-12 * dt);
    const projLerp = 1 - Math.exp(-20 * dt);

    // 1. Local Guest Tank: 0ms Client-Side Movement Prediction synced to Host sim rate + Instant Local Aim!
    const me = this.player;
    if (me && me.alive) {
      const def = TANKS[me.classId] || TANKS.tank;
      if (me._px === undefined) {
        me._px = me.x;
        me._py = me.y;
        me._pvx = me.vx || 0;
        me._pvy = me.vy || 0;
        me._reconOffX = 0;
        me._reconOffY = 0;
      }
      if (!me.domainStunned) {
        const mx = me.input?.mx || 0;
        const my = me.input?.my || 0;
        const seq = ++this._predSeq;
        this._pendingInputs.push({ seq, dt: predDt, mx, my });
        if (this._pendingInputs.length > 40) {
          this._pendingInputs.splice(0, this._pendingInputs.length - 40);
        }
        const st = { x: me._px, y: me._py, vx: me._pvx, vy: me._pvy, radius: me.radius || 22 };
        this._predictStepCoords(st, me, mx, my, predDt);
        me._px = st.x;
        me._py = st.y;
        me._pvx = st.vx;
        me._pvy = st.vy;
        me.vx = st.vx;
        me.vy = st.vy;

        // Instant zero-delay gun turret rotation
        if (this.autoSpin) {
          me.angle = wrapAngle(me.angle + 1.85 * dt);
        } else {
          const targetAng = Math.atan2(this.mouseWorld.y - me.y, this.mouseWorld.x - me.x);
          me.angle = wrapAngle(me.angle + wrapAngle(targetAng - me.angle) * aimLerp);
        }
      }

      // Gently bleed away any reconciliation offset (smooth glide, zero rubberband snap!)
      me._reconOffX = (me._reconOffX || 0) * reconDecay;
      me._reconOffY = (me._reconOffY || 0) * reconDecay;
      if (Math.abs(me._reconOffX) < 0.08) me._reconOffX = 0;
      if (Math.abs(me._reconOffY) < 0.08) me._reconOffY = 0;
      me.x = me._px + me._reconOffX;
      me.y = me._py + me._reconOffY;
      me.spinAngle = (me.spinAngle || 0) + ((def.body === 'star' || def.body === 'double_star' || def.body === 'phantom_saw') ? 2.8 : 1.15) * dt;
    }

    // 2. Remote Tanks & Smol Swarms: Damped Velocity Dead-Reckoning + Smooth Interpolation (never freezes on jitter!)
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      if (t !== me && t._tx !== undefined) {
        t._extrapAge = (t._extrapAge || 0) + dt;
        if (t._extrapAge <= 0.28) {
          const damp = t._extrapAge > 0.07 ? Math.exp(-6.0 * (t._extrapAge - 0.07)) : 1;
          const stepDt = predDt * damp;
          t._tx = clamp(t._tx + (t.vx || 0) * stepDt, t.radius || 20, this.arenaW - (t.radius || 20));
          t._ty = clamp(t._ty + (t.vy || 0) * stepDt, t.radius || 20, this.arenaH - (t.radius || 20));
        }
        t.x += (t._tx - t.x) * tankLerp;
        t.y += (t._ty - t.y) * tankLerp;
        t.angle = wrapAngle(t.angle + wrapAngle(t._ta - t.angle) * tankLerp);
        t.spinAngle = (t.spinAngle || 0) + 1.15 * dt;
      }
      if (t.smolUnits && t.smolUnits.length) {
        for (let ui = 0; ui < t.smolUnits.length; ui++) {
          const u = t.smolUnits[ui];
          if (u._tx !== undefined) {
            u.x += (u._tx - u.x) * tankLerp;
            u.y += (u._ty - u.y) * tankLerp;
            u.angle = wrapAngle(u.angle + wrapAngle(u._ta - u.angle) * tankLerp);
          }
        }
      }
    }

    // 3. Polygons: Damped drift extrapolation + gentle 60fps spin
    for (let i = 0; i < this.polygons.length; i++) {
      const p = this.polygons[i];
      if (p._tx !== undefined) {
        p._extrapAge = (p._extrapAge || 0) + dt;
        if (p._extrapAge <= 0.22 && (p._vx || p._vy)) {
          const damp = p._extrapAge > 0.06 ? Math.exp(-7.0 * (p._extrapAge - 0.06)) : 1;
          p._tx += p._vx * predDt * damp;
          p._ty += p._vy * predDt * damp;
        }
        p.x += (p._tx - p.x) * polyLerp;
        p.y += (p._ty - p.y) * polyLerp;
        p.angle = wrapAngle(p.angle + wrapAngle(p._ta - p.angle) * polyLerp);
        if (p.dim >= 3) {
          p.rotX = (p.rotX || 0) + 0.55 * dt;
          p.rotY = (p.rotY || 0) + 0.42 * dt;
          if (p.dim >= 4) p.rotW = (p.rotW || 0) + 0.48 * dt;
        }
      }
    }

    // 4. Projectiles: Damped velocity dead-reckoning (bounded so lost frames never overshoot or freeze!)
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (pr._tx !== undefined) {
        pr._extrapAge = (pr._extrapAge || 0) + dt;
        if (pr._extrapAge <= 0.28) {
          const damp = pr._extrapAge > 0.09 ? Math.exp(-5.0 * (pr._extrapAge - 0.09)) : 1;
          pr._tx += (pr.vx || 0) * predDt * damp;
          pr._ty += (pr.vy || 0) * predDt * damp;
        }
        pr.x += (pr._tx - pr.x) * projLerp;
        pr.y += (pr._ty - pr.y) * projLerp;
      }
    }

    for (let i = 0; i < this.fx.length; i++) this.fx[i].life -= dt;
    this.fx = this.fx.filter((f) => f.life > 0);
    this.updateCamera(dt);
  }
}
