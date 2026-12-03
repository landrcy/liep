// Core 60fps Diep.io + Liep.io Simulation Engine
// Spatial-hash physics, authentic penetration/body-damage clashing, recoil propulsion,
// 13 projectile & energy weapon mechanics, 5 game modes, roaming bosses, and Admin Panel API.

import {
  COLORS, TEAM_COLORS, STAT_DEFS, GAME_MODES, POLYGON_DEFS,
  LEVEL_XP, MAX_LEVEL, BOT_NAMES, skillPointsForLevel, levelFromXp,
} from './config.js';
import { TANKS, getAvailableUpgrades } from './tanks.js';
import { initBotBrain, updateBotAI } from './ai.js';
import { sfx } from './audio.js';

let NEXT_ID = 1;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class GameEngine {
  constructor() {
    this.mode = GAME_MODES.ffa;
    this.arenaW = this.mode.arenaW;
    this.arenaH = this.mode.arenaH;

    this.tanks = [];
    this.polygons = [];
    this.projectiles = [];
    this.particles = [];
    this.fx = [];
    this.walls = [];
    this.teamBases = [];
    this.toasts = [];

    this.player = null;
    this.playing = false;
    this.playerNick = 'Player';
    this.lastDeathLevel = 1;

    this.camera = { x: 6000, y: 6000, zoom: 1.0, targetZoom: 1.0, offX: 0, offY: 0 };
    this.mouseScreen = { x: 0, y: 0 };
    this.mouseWorld = { x: 6000, y: 6000 };

    this.autoFire = false;
    this.autoSpin = false;
    this.statMaxQueue = null; // M + 1-8 hotkey support

    this.bossTimer = 55;
    this.crasherTimer = 2.0;
    this.rareShapeTimer = 18;
    this.botRespawnTimer = 0.8;
    this.simTime = 0;

    // Live Admin Panel state & physics modifiers
    this.admin = {
      godMode: false,
      infReload: false,
      noRecoil: false,
      invisible: false,
      overclock: false,
      rainbow: false,
      showBotAi: false,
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

    // Callbacks wired by UI/Main
    this.onToast = null;
    this.onPlayerDeath = null;
    this.onHudDirty = null;

    this.initArena('ffa', false);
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
    this.projectiles = [];
    this.particles = [];
    this.fx = [];
    this.walls = [];
    this.teamBases = [];
    this.player = null;
    this.bossTimer = this.mode.bossInterval * 0.65;
    this.rareShapeTimer = 16 + Math.random() * 14;
    this.simTime = 0;

    this.buildTeamBases();
    if (this.mode.maze) this.buildMazeWalls();

    // Populate initial polygons across the massive 3× arena + central Pentagon Nest
    for (let i = 0; i < this.mode.maxPolygons; i++) {
      this.spawnRandomPolygon();
    }
    // Guarantee iconic Alpha Pentagons in the spacious central Pentagon Nest
    const nestR = Math.min(this.arenaW, this.arenaH) * 0.12;
    const alphaCount = this.mode.id === 'sandbox' ? 4 : 14;
    for (let i = 0; i < alphaCount; i++) {
      const ang = (i / alphaCount) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 120 + Math.random() * (nestR * 0.68);
      this.spawnPolygon('alpha_pentagon', this.arenaW * 0.5 + Math.cos(ang) * dist, this.arenaH * 0.5 + Math.sin(ang) * dist);
    }

    // Rare chance to seed 1 darker 3D polyhedron deep inside the center Pentagon Nest!
    if (this.mode.id !== 'sandbox' && Math.random() < 0.25) {
      const a = Math.random() * Math.PI * 2;
      const d = 60 + Math.random() * (nestR * 0.42);
      const r3 = Math.random();
      const t3 = r3 < 0.44 ? 'cube3d' : r3 < 0.78 ? 'tetra3d' : 'octa3d';
      this.spawnPolygon(t3, this.arenaW * 0.5 + Math.cos(a) * d, this.arenaH * 0.5 + Math.sin(a) * d);
    }

    // Bots spawn with a realistic mix of Lv 1 rookies & higher-level rivals up to Lv 20, then farm & fight upward!
    for (let i = 0; i < this.admin.botCount; i++) {
      this.spawnBot(this.pickBotStartLevel(true));
    }

    this.camera.x = this.arenaW * 0.5;
    this.camera.y = this.arenaH * 0.5;
    this.camera.zoom = 0.85;

    if (spawnPlayerNow) {
      this.spawnPlayer(this.playerNick, 1);
    }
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

  isInsideWall(x, y, pad = 20) {
    for (const w of this.walls) {
      if (x + pad > w.x && x - pad < w.x + w.w && y + pad > w.y && y - pad < w.y + w.h) return true;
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
    const def = TANKS[classId] || TANKS.tank;
    const pos = x != null ? { x, y } : this.findSpawnPos(team, 26, { isPlayer, isBoss });
    const stats = {};
    for (const s of STAT_DEFS) stats[s.key] = 0;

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
      hp: 50,
      maxHp: 50,
      bodyDmg: 18,
      lastDamageAt: -999,
      lastAttackerId: null,
      lastAttackerName: '',
      hitFlash: 0,
      invuln: isPlayer ? 2.5 : isBoss ? 0 : 1.5,
      stealthAlpha: 1,
      alive: true,
      kills: 0,
      spawnedAt: this.simTime,
      ignoredTier: 0,
      barrelTimers: [],
      barrelRecoil: [],
      turretAngles: [],
      turretTimers: [],
      shields: [],
      pulseTimer: 0,
      input: { mx: 0, my: 0, aimX: pos.x + 100, aimY: pos.y, fire: false, repel: false },
    };

    this.applyTankDef(tank, def, true);
    this.tanks.push(tank);
    return tank;
  }

  applyTankDef(tank, def, refillHp = false) {
    tank.classId = def.id;
    tank.barrelTimers = def.barrels.map((br) => br.delay * br.reload * 0.55);
    tank.barrelRecoil = def.barrels.map(() => 0);
    tank.turretAngles = (def.turrets || []).map((t) => tank.angle + t.offsetAngle);
    tank.turretTimers = (def.turrets || []).map((_, i) => i * 0.12);

    // If upgrading to Smasher, refund bullet stats cleanly so user can pour them into 13/13 body stats!
    if (def.smasher) {
      for (const bk of ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload']) {
        if (tank.stats[bk] > 0) {
          tank.skillPoints += tank.stats[bk];
          tank.spentPoints = Math.max(0, tank.spentPoints - tank.stats[bk]);
          tank.stats[bk] = 0;
        }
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

    if (def.bodyColor && (!tank.isPlayer || !this.admin.bodyColor)) {
      tank.color = def.bodyColor;
    } else if (tank.isPlayer && this.admin.bodyColor) {
      tank.color = this.admin.bodyColor;
    } else if (tank.team) {
      tank.color = TEAM_COLORS[tank.team];
    } else {
      tank.color = tank.isPlayer ? COLORS.player : COLORS.enemy;
    }

    this.recalcTankStats(tank, refillHp);
  }

  recalcTankStats(tank, refillHp = false) {
    const def = TANKS[tank.classId] || TANKS.tank;
    const isMe = tank === this.player;
    const sizeMod = isMe ? this.admin.sizeMult : 1.0;

    const oldMax = tank.maxHp || 50;
    const lvScale = 1 + (tank.level - 1) * 0.011;
    tank.radius = 22 * lvScale * def.sizeMult * sizeMod;
    tank.maxHp = (50 + (tank.level - 1) * 2.2 + tank.stats.maxHp * 24) * def.hpMult;
    tank.bodyDmg = (18 + tank.stats.bodyDmg * 4.8) * def.bodyDmgMult;

    if (refillHp) {
      tank.hp = tank.maxHp;
    } else if (tank.maxHp > oldMax) {
      tank.hp = Math.min(tank.maxHp, tank.hp + (tank.maxHp - oldMax));
    } else {
      tank.hp = Math.min(tank.hp, tank.maxHp);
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
        if (bot.ai.preferSmasher && bot.classId === 'tank' && bot.level >= 30 && bot.ignoredTier < 2) {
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
        // Spread points across top archetype stats cleanly
        const def = TANKS[bot.classId] || TANKS.tank;
        let bestKey = null;
        let bestScore = -Infinity;
        for (let i = 0; i < bot.ai.build.length; i++) {
          const k = bot.ai.build[i];
          if (def.smasher && ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload'].includes(k)) continue;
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
    const keys = ['boss_guardian', 'boss_summoner', 'boss_defender', 'boss_fallen_booster', 'boss_fallen_overlord', 'boss_void_sovereign'];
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

  spawnPolygon(type, x, y) {
    const def = POLYGON_DEFS[type] || POLYGON_DEFS.square;
    const dim = def.dim || 2;
    const poly = {
      id: NEXT_ID++,
      type,
      sides: def.sides,
      radius: def.radius,
      hp: def.hp,
      maxHp: def.hp,
      bodyDmg: def.bodyDmg,
      xp: def.xp,
      color: def.color,
      shiny: !!def.shiny,
      isCrasher: !!def.isCrasher,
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
      alpha: 1,
    };
    this.polygons.push(poly);
    return poly;
  }

  trySpawnRareDimensionalShape() {
    if (this.mode.id === 'sandbox') return;
    const nestR = Math.min(this.arenaW, this.arenaH) * 0.105;
    let count3d = 0;
    let count4d = 0;
    for (const p of this.polygons) {
      if (p.dim === 3) count3d++;
      else if (p.dim === 4) count4d++;
    }

    // Ultra-rare 4D Tesseract in the dead center!
    if (count4d === 0 && Math.random() < 0.032) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * nestR * 0.45;
      this.spawnPolygon('tesseract4d', this.arenaW * 0.5 + Math.cos(a) * d, this.arenaH * 0.5 + Math.sin(a) * d);
      this.pushToast('ULTRA RARE: A 4D Tesseract has materialized in the center!', 'is-apex');
      return;
    }

    // Super-rare bigger, darker 3D Square, 3D Triangle, or 3D Octagon in the center Nest!
    if (count3d < 2 && Math.random() < 0.14) {
      const a = Math.random() * Math.PI * 2;
      const d = 40 + Math.random() * nestR * 0.72;
      const r = Math.random();
      const type = r < 0.40 ? 'cube3d' : r < 0.74 ? 'tetra3d' : 'octa3d';
      const poly = this.spawnPolygon(type, this.arenaW * 0.5 + Math.cos(a) * d, this.arenaH * 0.5 + Math.sin(a) * d);
      this.pushToast(`RARE: A giant ${poly.label} appeared in the center Nest!`);
    }
  }

  spawnRandomPolygon() {
    const inNest = Math.random() < 0.24;
    let x, y, type;
    if (inNest) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * Math.min(this.arenaW, this.arenaH) * 0.12;
      x = this.arenaW * 0.5 + Math.cos(a) * d;
      y = this.arenaH * 0.5 + Math.sin(a) * d;
      const roll = Math.random();
      if (roll < 0.004) type = 'green_pentagon';
      else if (roll < 0.075) type = 'hexagon';
      else type = 'pentagon';
    } else {
      x = 90 + Math.random() * (this.arenaW - 180);
      y = 90 + Math.random() * (this.arenaH - 180);
      if (this.isInsideWall(x, y, 42)) return;
      const roll = Math.random();
      if (roll < 0.0025) type = 'green_square';
      else if (roll < 0.0038) type = 'green_triangle';
      else if (roll < 0.54) type = 'square';
      else if (roll < 0.86) type = 'triangle';
      else type = 'pentagon';
    }
    this.spawnPolygon(type, x, y);
  }

  grantXp(tank, amount) {
    if (!tank || !tank.alive || amount <= 0) return;
    const prevLv = tank.level;
    tank.xp += amount;
    tank.score += amount;
    const newLv = levelFromXp(tank.xp);
    if (newLv > prevLv) {
      const oldPts = skillPointsForLevel(prevLv);
      const newPts = skillPointsForLevel(newLv);
      tank.level = newLv;
      tank.skillPoints += Math.max(0, newPts - oldPts);
      this.recalcTankStats(tank, false);
      if (tank === this.player) {
        if (newLv === 75) {
          this.pushToast('LEVEL 75 MYTHIC FINAL TIER UNLOCKED!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (newLv === 60) {
          this.pushToast('LEVEL 60 APEX EVOLUTION UNLOCKED!', 'is-apex');
          sfx.playLevelUp(true);
        } else if (newLv === 15 || newLv === 30 || newLv === 45) {
          this.pushToast(`Level ${newLv} — New Tank Upgrades Available!`);
          sfx.playLevelUp(false);
        }
        // Apply M+stat max queue if set
        if (this.statMaxQueue) {
          while (tank.skillPoints > 0 && this.spendStatPoint(tank, this.statMaxQueue)) {}
        }
        if (this.onHudDirty) this.onHudDirty();
      }
    }
  }

  getStatCap(tank) {
    if (tank === this.player && this.admin.overclock) return 15;
    const def = TANKS[tank.classId] || TANKS.tank;
    return def.smasher ? 13 : 10;
  }

  spendStatPoint(tank, statKey) {
    if (!tank || !tank.alive) return false;
    const def = TANKS[tank.classId] || TANKS.tank;
    if (def.smasher && ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload'].includes(statKey)) return false;
    const cap = this.getStatCap(tank);
    if (tank.stats[statKey] >= cap) return false;
    if (tank.skillPoints <= 0 && !(tank === this.player && this.admin.overclock)) return false;
    if (tank.skillPoints > 0) tank.skillPoints--;
    tank.spentPoints++;
    tank.stats[statKey]++;
    this.recalcTankStats(tank, false);
    if (tank === this.player && this.onHudDirty) this.onHudDirty();
    return true;
  }

  setTankClass(tank, classId) {
    const def = TANKS[classId];
    if (!tank || !def) return;
    // Clear existing drones belonging to old class if switching away from drone/minion class
    if ((TANKS[tank.classId]?.maxDrones || 0) !== (def.maxDrones || 0)) {
      this.projectiles = this.projectiles.filter((p) => !(p.ownerId === tank.id && ['drone', 'necroDrone', 'triDrone', 'pentaDrone', 'swarm', 'minion'].includes(p.kind)));
    }
    tank.ignoredTier = 0;
    this.applyTankDef(tank, def, false);

    // Give reviver classes (Necromancer, Trimancer, Lich Lord, Pentamancer) a starter squad on upgrade!
    if (def.necroConvert) {
      const starterCount = 5;
      for (let i = 0; i < starterCount; i++) {
        const a = (i / starterCount) * Math.PI * 2;
        const kind = def.necroConvert === 'omega'
          ? (i < 2 ? 'pentaDrone' : 'triDrone')
          : (def.necroConvert === 'tri_sq' || def.necroConvert === 'triangle')
          ? 'triDrone'
          : 'necroDrone';
        this.spawnRevivedDrone(tank, kind, tank.x + Math.cos(a) * (tank.radius + 32), tank.y + Math.sin(a) * (tank.radius + 32), a);
      }
    }

    if (tank === this.player) {
      sfx.playLevelUp(def.tier === 5 || def.tier === 6 || def.tier === 'special');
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

  maxPlayerStats(cap = 10) {
    if (!this.player) return;
    const def = TANKS[this.player.classId] || TANKS.tank;
    const effCap = cap === 10 && def.smasher ? 13 : cap;
    for (const s of STAT_DEFS) {
      if (def.smasher && ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload'].includes(s.key)) {
        this.player.stats[s.key] = 0;
      } else {
        this.player.stats[s.key] = effCap;
      }
    }
    this.player.skillPoints = 0;
    this.recalcTankStats(this.player, true);
    if (this.onHudDirty) this.onHudDirty();
  }

  resetPlayerStats() {
    if (!this.player) return;
    for (const s of STAT_DEFS) this.player.stats[s.key] = 0;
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
      this.spawnBoss(`boss_${kind}`, { x: ox, y: oy });
    } else if (cat === 'poly') {
      if (kind === 'pentagon_cluster') {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          this.spawnPolygon('pentagon', ox + Math.cos(a) * 65, oy + Math.sin(a) * 65);
        }
      } else if (kind === 'crasher_swarm') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.spawnPolygon(i % 2 === 0 ? 'crasher' : 'big_crasher', ox + Math.cos(a) * 80, oy + Math.sin(a) * 80);
        }
      } else {
        this.spawnPolygon(kind, ox, oy);
      }
      sfx.playPop(true);
    } else if (cat === 'bot') {
      if (kind === 'wave5') {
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
      if (t !== this.player && t.alive) {
        t.alive = false;
        this.spawnRingFx(t.x, t.y, t.radius, t.radius * 2.8, t.color);
        this.removeTankEntities(t.id);
      }
    }
    this.tanks = this.tanks.filter((t) => t.alive);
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

  resetAdminPhysics() {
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
  fireBarrel(tank, barrel, barrelIdx) {
    if (barrel.decorative) return;
    const def = TANKS[tank.classId] || TANKS.tank;
    const isMe = tank === this.player;

    // Drone cap check
    const isDroneType = ['drone', 'necroDrone', 'swarm', 'minion'].includes(barrel.proj);
    if (isDroneType) {
      const cap = (def.maxDrones || 8) + (barrel.proj === 'necroDrone' ? tank.stats.reload * 2 : 0);
      const owned = this.projectiles.filter((p) => p.ownerId === tank.id && ['drone', 'necroDrone', 'swarm', 'minion'].includes(p.kind)).length;
      if (owned >= cap) return;
    }

    const angle = tank.angle + barrel.angle + (Math.random() - 0.5) * barrel.spread;
    const cosA = Math.cos(tank.angle + barrel.angle);
    const sinA = Math.sin(tank.angle + barrel.angle);
    const perpX = -sinA;
    const perpY = cosA;

    const muzzleDist = (barrel.length + (barrel.offsetX || 0)) * tank.radius;
    const oy = (barrel.offsetY || 0) * tank.radius;
    const mx = tank.x + cosA * muzzleDist + perpX * oy;
    const my = tank.y + sinA * muzzleDist + perpY * oy;

    // Barrel kick animation + authentic Diep.io tank recoil propulsion!
    tank.barrelRecoil[barrelIdx] = 1.0;
    const recoilScale = isMe ? (this.admin.noRecoil ? 0 : this.admin.recoilMult) : 1.0;
    if (barrel.recoil > 0 && recoilScale !== 0) {
      const kick = (barrel.recoil * 58 * recoilScale) / Math.max(0.7, tank.radius / 22);
      tank.vx -= Math.cos(angle) * kick;
      tank.vy -= Math.sin(angle) * kick;
    }

    // Firing breaks stealth!
    if (def.stealth && !(isMe && this.admin.invisible)) {
      tank.stealthAlpha = 1;
    }

    const dmg = (8 + tank.stats.bulletDmg * 4.2) * barrel.dmg;
    const penHp = (10 + tank.stats.bulletPen * 7.5) * barrel.pen;
    const bSpd = (440 + tank.stats.bulletSpd * 52) * barrel.spd * (isMe ? this.admin.bulletSpdMult : 1);
    const bSize = Math.max(5.5, tank.radius * 0.41 * barrel.size * (isMe ? this.admin.bulletSizeMult : 1));

    if (isMe) {
      sfx.playShot(barrel.size >= 1.6 ? 'heavy' : barrel.proj, 0.065);
    }

    // Continuous Plasma Beam raycast weapon (Prism, Helios, Refractor, Hyperion)
    if (barrel.proj === 'plasmaBeam') {
      this.firePlasmaBeam(tank, mx, my, angle, dmg, penHp, barrel, bSize);
      return;
    }

    const lifeMap = {
      bullet: 2.25,
      railSlug: 1.5,
      teslaArc: 1.85,
      boomerang: 3.6,
      clusterBomb: 1.65,
      vortexOrb: 4.2,
      missile: 2.6,
      trap: 10.5,
      swarm: 3.4,
      drone: 999,
      necroDrone: 999,
      minion: 999,
    };

    const proj = {
      id: NEXT_ID++,
      kind: barrel.proj,
      ownerId: tank.id,
      ownerName: tank.name,
      team: tank.team,
      color: barrel.proj === 'necroDrone' ? COLORS.necroSquare : tank.color,
      accent: barrel.accent || null,
      x: mx,
      y: my,
      vx: Math.cos(angle) * bSpd,
      vy: Math.sin(angle) * bSpd,
      angle,
      radius: bSize,
      hp: penHp,
      maxHp: penHp,
      dmg,
      life: lifeMap[barrel.proj] || 2.3,
      maxLife: lifeMap[barrel.proj] || 2.3,
      alpha: 1,
      clusterCount: barrel.clusterCount || 6,
      chainCount: barrel.chainCount || 3,
      vortexPull: barrel.vortexPull || 1.0,
      subFireTimer: 0.25,
      hitCooldowns: barrel.proj === 'railSlug' || barrel.proj === 'boomerang' || barrel.proj === 'vortexOrb' ? new Map() : null,
      returnPhase: false,
      age: 0,
    };
    this.projectiles.push(proj);
  }

  firePlasmaBeam(tank, sx, sy, angle, dmg, penHp, barrel, width) {
    const maxLen = 580 + tank.stats.bulletSpd * 48;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let endDist = maxLen;

    // Stop at Maze walls
    for (const w of this.walls) {
      const hitD = this.rayIntersectAABB(sx, sy, dx, dy, endDist, w);
      if (hitD !== null && hitD < endDist) endDist = hitD;
    }

    const ex = sx + dx * endDist;
    const ey = sy + dy * endDist;
    this.fx.push({
      type: 'beam',
      x1: sx, y1: sy, x2: ex, y2: ey,
      width: Math.max(7, width * 1.05),
      color: tank.color,
      life: 0.14,
      maxLife: 0.14,
    });

    const beamDmg = dmg * (1 + penHp * 0.014);
    const hitPad = width * 0.65;

    // Damage polygons along beam
    for (const poly of this.polygons) {
      if (this.pointToSegmentDist(poly.x, poly.y, sx, sy, ex, ey) <= poly.radius + hitPad) {
        this.damagePolygon(poly, beamDmg, tank);
      }
    }
    // Damage enemy tanks along beam
    for (const other of this.tanks) {
      if (!other.alive || other === tank) continue;
      if (tank.team && other.team && tank.team === other.team) continue;
      if (this.pointToSegmentDist(other.x, other.y, sx, sy, ex, ey) <= other.radius + hitPad) {
        this.damageTank(other, beamDmg, tank);
      }
    }
  }

  fireAutoTurret(tank, turret, tIdx, target) {
    const worldOff = tank.angle + turret.offsetAngle;
    const tx = tank.x + Math.cos(worldOff) * turret.offsetR * tank.radius;
    const ty = tank.y + Math.sin(worldOff) * turret.offsetR * tank.radius;
    const ang = Math.atan2(target.y - ty, target.x - tx);
    tank.turretAngles[tIdx] = ang;

    const muzzle = turret.size * tank.radius * 1.75;
    const bSpd = (430 + tank.stats.bulletSpd * 48) * turret.spd;
    const dmg = (8 + tank.stats.bulletDmg * 4.0) * turret.dmg;
    const penHp = (10 + tank.stats.bulletPen * 7.0) * turret.pen;
    this.projectiles.push({
      id: NEXT_ID++,
      kind: turret.proj || 'bullet',
      ownerId: tank.id,
      ownerName: tank.name,
      team: tank.team,
      color: tank.color,
      accent: null,
      x: tx + Math.cos(ang) * muzzle,
      y: ty + Math.sin(ang) * muzzle,
      vx: Math.cos(ang) * bSpd,
      vy: Math.sin(ang) * bSpd,
      angle: ang,
      radius: Math.max(5.5, turret.size * tank.radius * 0.56),
      hp: penHp,
      maxHp: penHp,
      dmg,
      life: 1.9,
      maxLife: 1.9,
      alpha: 1,
      chainCount: 3,
      age: 0,
    });
  }

  triggerChainLightning(proj, hitX, hitY, firstTargetId) {
    const owner = this.tanks.find((t) => t.id === proj.ownerId);
    const visited = new Set([firstTargetId]);
    let curX = hitX;
    let curY = hitY;
    let jumpDmg = proj.dmg * 0.72;

    for (let hop = 0; hop < (proj.chainCount || 3); hop++) {
      let best = null;
      let bestDist = 230;
      let bestIsTank = false;

      for (const other of this.tanks) {
        if (!other.alive || other.id === proj.ownerId || visited.has(other.id)) continue;
        if (proj.team && other.team && proj.team === other.team) continue;
        const d = Math.hypot(other.x - curX, other.y - curY);
        if (d < bestDist) { bestDist = d; best = other; bestIsTank = true; }
      }
      if (!best) {
        for (const poly of this.polygons) {
          if (poly.hp <= 0 || visited.has(poly.id)) continue;
          const d = Math.hypot(poly.x - curX, poly.y - curY);
          if (d < bestDist) { bestDist = d; best = poly; bestIsTank = false; }
        }
      }
      if (!best) break;
      visited.add(best.id);

      // Build crisp jagged lightning polyline
      const pts = [[curX, curY]];
      for (let s = 1; s < 5; s++) {
        const u = s / 5;
        pts.push([
          curX + (best.x - curX) * u + (Math.random() - 0.5) * 18,
          curY + (best.y - curY) * u + (Math.random() - 0.5) * 18,
        ]);
      }
      pts.push([best.x, best.y]);
      this.fx.push({ type: 'lightning', pts, color: proj.color, life: 0.18, maxLife: 0.18 });

      if (bestIsTank) this.damageTank(best, jumpDmg, owner);
      else this.damagePolygon(best, jumpDmg, owner);

      curX = best.x;
      curY = best.y;
      jumpDmg *= 0.8;
    }
  }

  detonateCluster(proj) {
    if (proj._detonated) return;
    proj._detonated = true;
    const count = proj.clusterCount || 6;
    this.spawnRingFx(proj.x, proj.y, proj.radius, proj.radius * 3.8, proj.color);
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
        hp: proj.maxHp * 0.36,
        maxHp: proj.maxHp * 0.36,
        dmg: proj.dmg * 0.42,
        life: 0.95,
        maxLife: 0.95,
        alpha: 1,
        age: 0,
      });
    }
  }

  spawnRingFx(x, y, r0, r1, color) {
    this.fx.push({ type: 'ring', x, y, r0, r1, color, life: 0.28, maxLife: 0.28 });
  }

  spawnBulletParticles(proj) {
    if (!proj || proj._caught) return;
    // Skip off-screen bullet bursts on the giant 3x map to stay locked at 60 FPS
    const dx = proj.x - this.camera.x;
    const dy = proj.y - this.camera.y;
    if (dx * dx + dy * dy > 1550 * 1550) return;
    if (this.particles.length >= 280) return;

    // Subtle 3–7 tiny Diep-colored dots that pop softly & fade out fast!
    const count = 3 + Math.floor(Math.random() * 5);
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
    const cap = (def.maxDrones || 24) + ownerTank.stats.reload * 2;
    const owned = this.projectiles.filter(
      (p) => p.ownerId === ownerTank.id && ['necroDrone', 'triDrone', 'pentaDrone'].includes(p.kind)
    ).length;
    if (owned >= cap) return;

    const isTri = kind === 'triDrone';
    const isPenta = kind === 'pentaDrone';
    const radius = isPenta ? 23 : isTri ? 17 : 15;
    const hpBase = isPenta ? 78 : isTri ? 34 : 26;
    const hpScale = isPenta ? 22 : isTri ? 14 : 12;
    const dmgBase = isPenta ? 24 : isTri ? 19 : 14;
    const dmgScale = isPenta ? 7.5 : isTri ? 6.2 : 5;
    const col = ownerTank === this.player
      ? (isPenta ? COLORS.pentaDrone : isTri ? COLORS.triDrone : COLORS.necroSquare)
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
      hp: hpBase + ownerTank.stats.bulletPen * hpScale,
      maxHp: hpBase + ownerTank.stats.bulletPen * hpScale,
      dmg: dmgBase + ownerTank.stats.bulletDmg * dmgScale,
      life: 999,
      maxLife: 999,
      alpha: 1,
      age: 0,
    });
  }

  // ==================== DAMAGE & DEATH ====================
  damagePolygon(poly, amount, attackerTank) {
    if (poly.hp <= 0) return;
    poly.hp -= amount;
    poly.hitFlash = 0.08;
    if (poly.hp <= 0) {
      this.spawnRingFx(poly.x, poly.y, poly.radius * 0.7, poly.radius * (poly.dim >= 3 ? 2.6 : 1.9), poly.color);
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
        this.grantXp(attackerTank, poly.xp);
        if (attackerTank === this.player) {
          sfx.playPop(poly.radius >= 45);
          if (poly.dim === 4) {
            this.pushToast(`YOU SHATTERED A 4D TESSERACT! (+${poly.xp.toLocaleString()} XP)`, 'is-apex');
          } else if (poly.dim === 3) {
            this.pushToast(`Shattered a rare ${poly.label}! (+${poly.xp.toLocaleString()} XP)`, 'is-apex');
          }
        }

        // Shape revival! Necromancer (squares), Trimancer (triangles/crashers + squares), Lich Lord (sq+tri), Pentamancer (sq+tri+pent!)
        const def = TANKS[attackerTank.classId];
        const mode = def?.necroConvert;
        if (mode) {
          const isSq = poly.type === 'square' || poly.type === 'green_square' || poly.type === 'cube3d';
          const isTri = poly.type === 'triangle' || poly.type === 'green_triangle' || poly.type === 'crasher' || poly.type === 'big_crasher' || poly.type === 'tetra3d';
          const isPent = poly.type === 'pentagon' || poly.type === 'green_pentagon' || poly.type === 'octa3d';

          if (isSq && (mode === 'square' || mode === 'tri_sq' || mode === 'all' || mode === 'omega')) {
            this.spawnRevivedDrone(attackerTank, 'necroDrone', poly.x, poly.y, poly.angle);
          } else if (isTri && (mode === 'triangle' || mode === 'tri_sq' || mode === 'all' || mode === 'omega')) {
            this.spawnRevivedDrone(attackerTank, 'triDrone', poly.x, poly.y, poly.angle);
          } else if (isPent && mode === 'omega') {
            this.spawnRevivedDrone(attackerTank, 'pentaDrone', poly.x, poly.y, poly.angle);
          }
        }
      }
    }
  }

  damageTank(victim, amount, attackerTank, sourceName = '') {
    if (!victim.alive || victim.invuln > 0) return;
    if (victim === this.player && this.admin.godMode) return;

    victim.hp -= amount;
    victim.lastDamageAt = this.simTime;
    victim.hitFlash = 0.09;
    if (attackerTank) {
      victim.lastAttackerId = attackerTank.id;
      victim.lastAttackerName = attackerTank.name;
    } else if (sourceName) {
      victim.lastAttackerName = sourceName;
    }

    if (victim.hp <= 0) {
      victim.alive = false;
      this.spawnRingFx(victim.x, victim.y, victim.radius, victim.radius * 3.0, victim.color);
      this.removeTankEntities(victim.id);

      const xpReward = victim.isBoss ? 30000 : Math.min(24000, Math.round(120 + victim.score * 0.45));
      if (attackerTank && attackerTank.alive && attackerTank !== victim) {
        attackerTank.kills++;
        this.grantXp(attackerTank, xpReward);
        if (attackerTank === this.player) {
          sfx.playPop(true);
          this.pushToast(victim.isBoss ? `BOSS SLAIN: ${victim.name}! (+30,000 XP)` : `You destroyed ${victim.name}!`, victim.isBoss ? 'is-apex' : '');
        } else if (victim.isBoss) {
          this.pushToast(`${attackerTank.name} defeated ${victim.name}!`, 'is-boss');
        }
      }

      if (victim === this.player) {
        this.playing = false;
        this.lastDeathLevel = victim.level;
        sfx.playPop(true);
        if (this.onPlayerDeath) {
          this.onPlayerDeath({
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
  }

  removeTankEntities(tankId) {
    this.projectiles = this.projectiles.filter((p) => p.ownerId !== tankId);
  }

  // ==================== MAIN SIMULATION TICK ====================
  step(rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.simTime += dt;

    // Update world mouse coordinates
    this.updateMouseWorld();

    // 1. Maintain Polygons, Nest Crashers, Rare 3D/4D Shapes, Bots, and Roaming Bosses across the 3× arena
    for (let k = 0; k < 2; k++) {
      if (this.polygons.length < this.mode.maxPolygons && Math.random() < 0.62) {
        this.spawnRandomPolygon();
      }
    }
    this.crasherTimer -= dt;
    if (this.crasherTimer <= 0) {
      this.crasherTimer = 1.9;
      const crashers = this.polygons.filter((p) => p.isCrasher).length;
      if (crashers < 26) {
        const nestR = Math.min(this.arenaW, this.arenaH) * 0.11;
        const a = Math.random() * Math.PI * 2;
        const d = 80 + Math.random() * nestR;
        this.spawnPolygon(Math.random() < 0.28 ? 'big_crasher' : 'crasher', this.arenaW * 0.5 + Math.cos(a) * d, this.arenaH * 0.5 + Math.sin(a) * d);
      }
    }

    this.rareShapeTimer -= dt;
    if (this.rareShapeTimer <= 0) {
      this.rareShapeTimer = 18 + Math.random() * 14;
      this.trySpawnRareDimensionalShape();
    }

    this.botRespawnTimer -= dt;
    if (this.botRespawnTimer <= 0) {
      this.botRespawnTimer = 1.4;
      const bots = this.tanks.filter((t) => t.alive && !t.isPlayer && !t.isBoss).length;
      if (bots < this.admin.botCount) {
        // Bots respawn safely far from the player at realistic Lv 1–20 levels!
        this.spawnBot(this.pickBotStartLevel(false));
      } else if (bots > this.admin.botCount) {
        // Trim excess bots when Admin slider lowers bot count
        const victim = this.tanks.find((t) => t.alive && !t.isPlayer && !t.isBoss);
        if (victim) { victim.alive = false; this.removeTankEntities(victim.id); }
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

    // 2. Update Tanks (movement, aim, stealth, shields, firing, auto-turrets, regen, base safety)
    const drag = Math.pow(0.86, dt * 60);
    for (const tank of this.tanks) {
      if (!tank.alive) continue;
      const def = TANKS[tank.classId] || TANKS.tank;
      const isMe = tank === this.player;

      if (tank.invuln > 0) tank.invuln = Math.max(0, tank.invuln - dt);
      if (tank.hitFlash > 0) tank.hitFlash = Math.max(0, tank.hitFlash - dt);

      if (!isMe) {
        updateBotAI(tank, this, dt);
      } else {
        tank.input.aimX = this.mouseWorld.x;
        tank.input.aimY = this.mouseWorld.y;
        tank.rainbow = this.admin.rainbow;
      }

      // Movement acceleration
      const moveSpeed = (230 + tank.stats.moveSpd * 21) * (1 - (tank.level - 1) * 0.0022) * def.speedMult * (isMe ? this.admin.speedMult : 1);
      const accel = moveSpeed * 8.2;
      tank.vx += tank.input.mx * accel * dt;
      tank.vy += tank.input.my * accel * dt;
      tank.vx *= drag;
      tank.vy *= drag;
      tank.x += tank.vx * dt;
      tank.y += tank.vy * dt;

      // Arena boundary clamp
      tank.x = clamp(tank.x, tank.radius, this.arenaW - tank.radius);
      tank.y = clamp(tank.y, tank.radius, this.arenaH - tank.radius);

      // Maze wall circle-vs-AABB resolution
      this.resolveCircleWalls(tank);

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

      // Aiming / Auto-Spin
      if (isMe && this.autoSpin) {
        tank.angle = wrapAngle(tank.angle + 1.85 * dt);
      } else {
        const targetAng = Math.atan2(tank.input.aimY - tank.y, tank.input.aimX - tank.x);
        const diff = wrapAngle(targetAng - tank.angle);
        tank.angle = wrapAngle(tank.angle + diff * Math.min(1, dt * 20));
      }
      tank.spinAngle += ((def.body === 'star' || def.body === 'double_star') ? 2.8 : 1.15) * dt;

      // Active Melee Ram-Dash (Left-Click lunge for Brawler, Smasher, Charger, Battering Ram, Berserker, Mace, Titan, Reaper, Dread Ram, Leviathan, Shredder!)
      if (tank.dashTimer > 0) tank.dashTimer = Math.max(0, tank.dashTimer - dt);
      const wantsDash = def.meleeDash && (tank.input.fire || (isMe && this.autoFire));
      if (wantsDash && !(tank.dashTimer > 0)) {
        const dashPower = def.meleeDash.power * (1 + tank.stats.moveSpd * 0.045) * (isMe ? this.admin.speedMult : 1);
        tank.vx += Math.cos(tank.angle) * dashPower;
        tank.vy += Math.sin(tank.angle) * dashPower;
        tank.dashTimer = def.meleeDash.cd / (isMe && this.admin.infReload ? 3 : 1);
        if (def.stealth && !(isMe && this.admin.invisible)) tank.stealthAlpha = 1;
        this.spawnRingFx(tank.x, tank.y, tank.radius * 0.7, tank.radius * 2.1, tank.color);
        if (isMe) sfx.playShot('heavy', 0.06);
      }

      // Stealth Cloak (Stalker / Manager / Landmine / Phantom / Reaper / Shredder / Admin Ghost)
      if (isMe && this.admin.invisible) {
        tank.stealthAlpha = 0.08;
      } else if (def.stealth) {
        const spd = Math.hypot(tank.vx, tank.vy);
        if (spd < 28 && !tank.input.fire) {
          tank.stealthAlpha = Math.max(0.02, tank.stealthAlpha - def.stealth * 0.45 * dt);
        } else {
          tank.stealthAlpha = Math.min(1, tank.stealthAlpha + 2.8 * dt);
        }
      } else {
        tank.stealthAlpha = 1;
      }

      // Orbiting Defense & Melee Wrecking Shields
      if (tank.shields.length) {
        const orbitR = tank.radius * (def.smasher ? 2.05 : 1.92);
        const orbitSpd = def.smasher ? 2.9 : 2.15;
        for (const sh of tank.shields) {
          sh.orbitAngle += orbitSpd * dt;
          sh.x = tank.x + Math.cos(sh.orbitAngle) * orbitR;
          sh.y = tank.y + Math.sin(sh.orbitAngle) * orbitR;
          sh.angle = sh.orbitAngle * 1.6;
        }
        // Melee orbiting wrecking shields smash shapes & rival tanks on contact!
        if (def.smasher) {
          const hitDmg = tank.bodyDmg * 2.4 * dt;
          for (const sh of tank.shields) {
            for (const poly of this.polygons) {
              if (poly.hp <= 0) continue;
              const dx = poly.x - sh.x;
              const dy = poly.y - sh.y;
              const rs = sh.radius + poly.radius;
              if (dx * dx + dy * dy <= rs * rs) {
                this.damagePolygon(poly, hitDmg, tank);
                const d = Math.hypot(dx, dy) || 1;
                poly.vx += (dx / d) * 160 * dt;
                poly.vy += (dy / d) * 160 * dt;
              }
            }
            for (const other of this.tanks) {
              if (!other.alive || other === tank || (tank.team && other.team === tank.team)) continue;
              const dx = other.x - sh.x;
              const dy = other.y - sh.y;
              const rs = sh.radius + other.radius;
              if (dx * dx + dy * dy <= rs * rs) {
                this.damageTank(other, hitDmg * 0.9, tank);
                const d = Math.hypot(dx, dy) || 1;
                other.vx += (dx / d) * 260 * dt;
                other.vy += (dy / d) * 260 * dt;
              }
            }
          }
        }
      }

      // Colossus / Juggernaut / Titan / Leviathan Periodic Radial Shockwave Pulse
      if (def.shockwavePulse) {
        tank.pulseTimer += dt;
        if (tank.pulseTimer >= (def.tier === 6 ? 1.9 : 2.5)) {
          tank.pulseTimer = 0;
          const pr = tank.radius * (def.tier === 6 ? 5.2 : 4.5);
          this.spawnRingFx(tank.x, tank.y, tank.radius, pr, tank.color);
          for (const other of this.tanks) {
            if (!other.alive || other === tank || (tank.team && other.team === tank.team)) continue;
            const d = Math.hypot(other.x - tank.x, other.y - tank.y);
            if (d < pr && d > 1) {
              other.vx += ((other.x - tank.x) / d) * 480;
              other.vy += ((other.y - tank.y) / d) * 480;
              this.damageTank(other, 22 + tank.stats.bodyDmg * 4.8, tank);
            }
          }
          for (const poly of this.polygons) {
            if (poly.hp <= 0) continue;
            const d = Math.hypot(poly.x - tank.x, poly.y - tank.y);
            if (d < pr && d > 1) {
              this.damagePolygon(poly, 24 + tank.stats.bodyDmg * 5, tank);
            }
          }
          for (const p of this.projectiles) {
            if (p.ownerId === tank.id || (tank.team && p.team === tank.team)) continue;
            const d = Math.hypot(p.x - tank.x, p.y - tank.y);
            if (d < pr && d > 1) {
              p.vx += ((p.x - tank.x) / d) * 360;
              p.vy += ((p.y - tank.y) / d) * 360;
            }
          }
        }
      }

      // Barrel firing & recoil recovery
      const wantsFire = tank.input.fire || (isMe && this.autoFire);
      const basePeriod = 0.56 * Math.pow(0.915, tank.stats.reload) / (isMe ? (this.admin.infReload ? 3.5 : 1) * this.admin.reloadMult : 1);

      for (let i = 0; i < def.barrels.length; i++) {
        const br = def.barrels[i];
        tank.barrelRecoil[i] = Math.max(0, (tank.barrelRecoil[i] || 0) - dt * 6.5);
        tank.barrelTimers[i] -= dt;
        const autoSpawnDrone = ['drone', 'necroDrone', 'triDrone', 'pentaDrone', 'swarm', 'minion'].includes(br.proj);
        if ((wantsFire || autoSpawnDrone) && tank.barrelTimers[i] <= 0) {
          this.fireBarrel(tank, br, i);
          tank.barrelTimers[i] = Math.max(0.045, basePeriod * br.reload);
        }
      }

      // Auto-Turrets (Auto 3, Auto 5, Auto 8, Auto Gunner, Auto Trapper, Auto Smasher, Defender, Void Sovereign)
      if (def.turrets && def.turrets.length) {
        for (let i = 0; i < def.turrets.length; i++) {
          const tur = def.turrets[i];
          tank.turretTimers[i] -= dt;
          const target = this.findNearestTarget(tank, tur.range || 520);
          if (target) {
            const worldOff = tank.angle + tur.offsetAngle;
            const tx = tank.x + Math.cos(worldOff) * tur.offsetR * tank.radius;
            const ty = tank.y + Math.sin(worldOff) * tur.offsetR * tank.radius;
            const desired = Math.atan2(target.y - ty, target.x - tx);
            tank.turretAngles[i] = wrapAngle(tank.turretAngles[i] + wrapAngle(desired - tank.turretAngles[i]) * Math.min(1, dt * 14));
            if (tank.turretTimers[i] <= 0) {
              this.fireAutoTurret(tank, tur, i, target);
              tank.turretTimers[i] = Math.max(0.08, basePeriod * tur.reload);
            }
          } else {
            tank.turretAngles[i] = wrapAngle(tank.turretAngles[i] + 0.8 * dt);
          }
        }
      }

      // Authentic Diep.io Health Regen + Hyper-Regen after 16s without damage
      if (tank.hp < tank.maxHp && tank.hp > 0) {
        const noDmgSec = this.simTime - tank.lastDamageAt;
        const hyper = noDmgSec >= 16 ? 0.14 : 0;
        const baseReg = 0.002 + tank.stats.regen * 0.011;
        tank.hp = Math.min(tank.maxHp, tank.hp + tank.maxHp * (baseReg + hyper) * dt);
      }
    }

    // 3. Update Polygons & Nest Crashers
    for (const poly of this.polygons) {
      if (poly.hitFlash > 0) poly.hitFlash = Math.max(0, poly.hitFlash - dt);
      if (poly.isCrasher) {
        // Pink Crashers chase any nearby tank inside or near the Pentagon Nest!
        let chase = null;
        let chaseD = 430;
        for (const t of this.tanks) {
          if (!t.alive || t.isBoss || t.stealthAlpha < 0.25) continue;
          const d = Math.hypot(t.x - poly.x, t.y - poly.y);
          if (d < chaseD) { chaseD = d; chase = t; }
        }
        if (chase) {
          const a = Math.atan2(chase.y - poly.y, chase.x - poly.x);
          poly.vx += Math.cos(a) * 420 * dt;
          poly.vy += Math.sin(a) * 420 * dt;
          poly.angle = a;
        }
        poly.vx *= Math.pow(0.92, dt * 60);
        poly.vy *= Math.pow(0.92, dt * 60);
      } else {
        poly.angle += poly.spin * dt;
        if (poly.dim >= 3) {
          poly.rotX += poly.spinX * dt;
          poly.rotY += poly.spinY * dt;
          poly.rotZ += poly.spin * 0.55 * dt;
          if (poly.dim === 4) poly.rotW += poly.spinW * dt;
        }
        poly.vx *= Math.pow(0.96, dt * 60);
        poly.vy *= Math.pow(0.96, dt * 60);
      }
      poly.x = clamp(poly.x + poly.vx * dt, poly.radius + 8, this.arenaW - poly.radius - 8);
      poly.y = clamp(poly.y + poly.vy * dt, poly.radius + 8, this.arenaH - poly.radius - 8);
      this.resolveCircleWalls(poly);
    }

    // 4. Update Projectiles (Drones, Revived Triangles/Pentagons, Minions, Traps, Missiles, Vortexes, Boomerangs, Bullets)
    const ownerMap = new Map(this.tanks.map((t) => [t.id, t]));
    for (const p of this.projectiles) {
      p.age += dt;
      p.life -= dt;
      if (p.hitCooldowns) {
        for (const [k, v] of p.hitCooldowns.entries()) {
          if (v - dt <= 0) p.hitCooldowns.delete(k);
          else p.hitCooldowns.set(k, v - dt);
        }
      }

      const owner = ownerMap.get(p.ownerId);

      if (p.kind === 'drone' || p.kind === 'necroDrone' || p.kind === 'triDrone' || p.kind === 'pentaDrone' || p.kind === 'swarm' || p.kind === 'minion') {
        if (!owner || !owner.alive) { p.life = 0; continue; }
        const baseDroneSpd = p.kind === 'swarm' ? 420 : p.kind === 'triDrone' ? 335 : p.kind === 'pentaDrone' ? 235 : 275;
        const maxSpd = baseDroneSpd + owner.stats.bulletSpd * 34;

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

        // Soft separation from sibling drones so swarms spread naturally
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
              life: 1.25,
              maxLife: 1.25,
              alpha: 1,
              age: 0,
            });
          }
        }
      } else if (p.kind === 'trap') {
        p.vx *= Math.pow(0.88, dt * 60);
        p.vy *= Math.pow(0.88, dt * 60);
        p.angle += 0.35 * dt;
      } else if (p.kind === 'boomerang') {
        p.angle += 11.5 * dt;
        if (owner && owner.alive && p.age > 0.42) {
          // Curve back smoothly toward owner!
          const dx = owner.x - p.x;
          const dy = owner.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          p.vx += (dx / d) * 980 * dt;
          p.vy += (dy / d) * 980 * dt;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 640) { p.vx = (p.vx / spd) * 640; p.vy = (p.vy / spd) * 640; }
          if (p.age > 0.9 && d < owner.radius + p.radius + 14) {
            p._caught = true;
            p.life = 0; // caught cleanly!
          }
        }
      } else if (p.kind === 'vortexOrb') {
        p.vx *= Math.pow(0.975, dt * 60);
        p.vy *= Math.pow(0.975, dt * 60);
        // Real gravitational radial pull on nearby polygons and enemy tanks!
        const pullR = p.radius * 5.6;
        const pullR2 = pullR * pullR;
        const strength = 440 * (p.vortexPull || 1);
        for (const poly of this.polygons) {
          const dx = p.x - poly.x;
          const dy = p.y - poly.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2 && d2 > 64) {
            const d = Math.sqrt(d2);
            const f = (1 - d / pullR) * strength * dt;
            poly.vx += (dx / d) * f;
            poly.vy += (dy / d) * f;
          }
        }
        for (const other of this.tanks) {
          if (!other.alive || other.id === p.ownerId || (p.team && other.team === p.team)) continue;
          const dx = p.x - other.x;
          const dy = p.y - other.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pullR2 && d2 > 100) {
            const d = Math.sqrt(d2);
            const f = (1 - d / pullR) * strength * 0.72 * dt;
            other.vx += (dx / d) * f;
            other.vy += (dy / d) * f;
          }
        }
        if (p.life <= 0) {
          this.spawnRingFx(p.x, p.y, p.radius, pullR * 0.65, p.color);
        }
      } else if (p.kind === 'missile') {
        // Accelerate forward + eject small propulsion bullets backward!
        p.angle = Math.atan2(p.vy, p.vx);
        p.vx += Math.cos(p.angle) * 260 * dt;
        p.vy += Math.sin(p.angle) * 260 * dt;
        p.subFireTimer -= dt;
        if (p.subFireTimer <= 0) {
          p.subFireTimer = 0.17;
          const back = p.angle + Math.PI + (Math.random() - 0.5) * 0.4;
          this.projectiles.push({
            id: NEXT_ID++,
            kind: 'bullet',
            ownerId: p.ownerId,
            ownerName: p.ownerName,
            team: p.team,
            color: p.color,
            x: p.x + Math.cos(back) * p.radius,
            y: p.y + Math.sin(back) * p.radius,
            vx: Math.cos(back) * 260,
            vy: Math.sin(back) * 260,
            angle: back,
            radius: Math.max(5, p.radius * 0.42),
            hp: p.maxHp * 0.2,
            maxHp: p.maxHp * 0.2,
            dmg: p.dmg * 0.28,
            life: 0.75,
            maxLife: 0.75,
            alpha: 1,
            age: 0,
          });
        }
      } else if (p.kind === 'clusterBomb') {
        p.angle += 2.2 * dt;
        p.vx *= Math.pow(0.985, dt * 60);
        p.vy *= Math.pow(0.985, dt * 60);
        if (p.life <= 0) this.detonateCluster(p);
      } else {
        // Classic subtle bullet drag
        p.vx *= Math.pow(0.992, dt * 60);
        p.vy *= Math.pow(0.992, dt * 60);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Arena bounds & Maze wall handling
      if (p.x < 0 || p.x > this.arenaW || p.y < 0 || p.y > this.arenaH) {
        if (['drone', 'necroDrone', 'triDrone', 'pentaDrone', 'minion', 'trap'].includes(p.kind)) {
          p.x = clamp(p.x, p.radius, this.arenaW - p.radius);
          p.y = clamp(p.y, p.radius, this.arenaH - p.radius);
        } else {
          p.life = 0;
        }
      }
      if (this.walls.length && p.life > 0) {
        for (const w of this.walls) {
          if (p.x + p.radius > w.x && p.x - p.radius < w.x + w.w && p.y + p.radius > w.y && p.y - p.radius < w.y + w.h) {
            if (p.kind === 'boomerang') {
              // Boomerangs ricochet cleanly off Maze walls!
              const cx = clamp(p.x, w.x, w.x + w.w);
              const cy = clamp(p.y, w.y, w.y + w.h);
              if (Math.abs(p.x - cx) > Math.abs(p.y - cy)) p.vx *= -1;
              else p.vy *= -1;
              this.resolveCircleWallSingle(p, w);
            } else if (['drone', 'necroDrone', 'triDrone', 'pentaDrone', 'minion', 'trap'].includes(p.kind)) {
              this.resolveCircleWallSingle(p, w);
            } else {
              if (p.kind === 'clusterBomb') this.detonateCluster(p);
              p.hp = 0;
              p.life = 0;
            }
            break;
          }
        }
      }

      // Smooth fade-out right before expiration
      if (p.life < 0.25 && p.maxLife < 500) {
        p.alpha = Math.max(0, p.life / 0.25);
      }
    }

    // 5. Spatial-Hash Collisions (Authentic Diep.io Penetration vs Body Damage clashing!)
    this.handleCollisions(dt, ownerMap);

    // 6. Update FX, subtle bullet-pop micro-particles & cleanup dead entities
    for (const f of this.fx) f.life -= dt;
    this.fx = this.fx.filter((f) => f.life > 0);

    const pDrag = Math.pow(0.88, dt * 60);
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= pDrag;
      pt.vy *= pDrag;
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
    this.tanks = this.tanks.filter((t) => t.alive || t === this.player);

    // 7. Smooth Camera Follow + FoV Scaling + Predator Right-Click Zoom!
    this.updateCamera(dt);
  }

  handleCollisions(dt, ownerMap) {
    const cellSize = 180;
    const grid = new Map();
    const put = (obj, kind) => {
      const x0 = Math.floor((obj.x - obj.radius) / cellSize);
      const x1 = Math.floor((obj.x + obj.radius) / cellSize);
      const y0 = Math.floor((obj.y - obj.radius) / cellSize);
      const y1 = Math.floor((obj.y + obj.radius) / cellSize);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const key = (gx + 500) * 10000 + (gy + 500);
          let bucket = grid.get(key);
          if (!bucket) { bucket = { tanks: [], polys: [], projs: [] }; grid.set(key, bucket); }
          bucket[kind].push(obj);
        }
      }
    };

    for (const t of this.tanks) if (t.alive) put(t, 'tanks');
    for (const poly of this.polygons) if (poly.hp > 0) put(poly, 'polys');
    for (const p of this.projectiles) if (p.life > 0 && p.hp > 0) put(p, 'projs');

    const checkedPairs = new Set();
    const pairKey = (a, b) => (a.id < b.id ? a.id * 1000000 + b.id : b.id * 1000000 + a.id);

    for (const bucket of grid.values()) {
      // A. Projectile vs Polygon
      for (const p of bucket.projs) {
        if (p.hp <= 0 || p.life <= 0) continue;
        const owner = ownerMap.get(p.ownerId);
        for (const poly of bucket.polys) {
          if (poly.hp <= 0) continue;
          const pk = pairKey(p, poly);
          if (checkedPairs.has(pk)) continue;
          const dx = poly.x - p.x;
          const dy = poly.y - p.y;
          const rSum = p.radius + poly.radius;
          if (dx * dx + dy * dy <= rSum * rSum) {
            checkedPairs.add(pk);
            if (p.hitCooldowns && p.hitCooldowns.has(poly.id)) continue;

            const ratio = clamp(p.hp / Math.max(1, p.maxHp), 0.25, 1);
            const dealt = p.dmg * ratio * (p.kind === 'vortexOrb' ? dt * 6 : 1);
            this.damagePolygon(poly, dealt, owner);
            if (p.kind !== 'vortexOrb') {
              p.hp -= poly.bodyDmg * (p.kind === 'railSlug' ? 0.35 : 0.85);
            }
            if (p.hitCooldowns) p.hitCooldowns.set(poly.id, p.kind === 'vortexOrb' ? 0.14 : 0.22);

            // Soft knockback
            const d = Math.hypot(dx, dy) || 1;
            poly.vx += (dx / d) * 65;
            poly.vy += (dy / d) * 65;

            if (p.kind === 'teslaArc') {
              this.triggerChainLightning(p, poly.x, poly.y, poly.id);
              p.hp = 0;
            } else if (p.kind === 'clusterBomb' && p.hp <= 0) {
              this.detonateCluster(p);
            }
          }
        }

        // B. Projectile vs Enemy Tank (+ Orbiting Shields!)
        for (const t of bucket.tanks) {
          if (!t.alive || t.id === p.ownerId) continue;
          if (p.team && t.team && p.team === t.team) continue;

          // Check orbiting shields first
          let blockedByShield = false;
          if (t.shields.length && p.kind !== 'vortexOrb') {
            for (const sh of t.shields) {
              const sdx = p.x - sh.x;
              const sdy = p.y - sh.y;
              const sr = p.radius + sh.radius;
              if (sdx * sdx + sdy * sdy <= sr * sr) {
                p.hp -= 18 + t.stats.bodyDmg * 4;
                if (p.hp > 0) {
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
          const dx = t.x - p.x;
          const dy = t.y - p.y;
          const rSum = p.radius + t.radius;
          if (dx * dx + dy * dy <= rSum * rSum) {
            checkedPairs.add(pk);
            if (p.hitCooldowns && p.hitCooldowns.has(t.id)) continue;

            const ratio = clamp(p.hp / Math.max(1, p.maxHp), 0.25, 1);
            const dealt = p.dmg * ratio * (p.kind === 'vortexOrb' ? dt * 6 : 1);
            this.damageTank(t, dealt, owner, p.ownerName);
            if (p.kind !== 'vortexOrb') {
              p.hp -= t.bodyDmg * (p.kind === 'railSlug' ? 0.42 : 0.72);
            }
            if (p.hitCooldowns) p.hitCooldowns.set(t.id, p.kind === 'vortexOrb' ? 0.14 : 0.22);

            const d = Math.hypot(dx, dy) || 1;
            const kb = p.kind === 'railSlug' ? 140 : 75;
            t.vx += (dx / d) * kb;
            t.vy += (dy / d) * kb;

            if (p.kind === 'teslaArc') {
              this.triggerChainLightning(p, t.x, t.y, t.id);
              p.hp = 0;
            } else if (p.kind === 'clusterBomb' && p.hp <= 0) {
              this.detonateCluster(p);
            }
          }
        }

        // C. Projectile vs Opposing Projectile (authentic Diep bullet clashing!)
        for (const p2 of bucket.projs) {
          if (p2 === p || p2.hp <= 0 || p2.life <= 0) continue;
          if (p.ownerId === p2.ownerId) {
            // Gentle drone separation for same-owner drones
            const isD1 = ['drone', 'necroDrone', 'triDrone', 'pentaDrone', 'minion'].includes(p.kind);
            const isD2 = ['drone', 'necroDrone', 'triDrone', 'pentaDrone', 'minion'].includes(p2.kind);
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
          const pk = pairKey(p, p2);
          if (checkedPairs.has(pk)) continue;
          const dx = p2.x - p.x;
          const dy = p2.y - p.y;
          const rSum = p.radius + p2.radius;
          if (dx * dx + dy * dy <= rSum * rSum) {
            checkedPairs.add(pk);
            const d1 = p.dmg * 0.65;
            const d2 = p2.dmg * 0.65;
            p.hp -= d2;
            p2.hp -= d1;
            if (p.kind === 'clusterBomb' && p.hp <= 0) this.detonateCluster(p);
            if (p2.kind === 'clusterBomb' && p2.hp <= 0) this.detonateCluster(p2);
          }
        }
      }

      // D. Tank vs Polygon (Body Damage Ramming!)
      for (const t of bucket.tanks) {
        if (!t.alive) continue;
        for (const poly of bucket.polys) {
          if (poly.hp <= 0) continue;
          const pk = pairKey(t, poly);
          if (checkedPairs.has(pk)) continue;
          const dx = poly.x - t.x;
          const dy = poly.y - t.y;
          const rSum = t.radius + poly.radius;
          const d2 = dx * dx + dy * dy;
          if (d2 <= rSum * rSum && d2 > 0.01) {
            checkedPairs.add(pk);
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = rSum - d;
            poly.x += nx * overlap * 0.65;
            poly.y += ny * overlap * 0.65;
            t.x -= nx * overlap * 0.35;
            t.y -= ny * overlap * 0.35;
            poly.vx += nx * 165;
            poly.vy += ny * 165;
            t.vx -= nx * 95;
            t.vy -= ny * 95;

            this.damagePolygon(poly, t.bodyDmg * 0.9, t);
            this.damageTank(t, poly.bodyDmg * 0.55, null, poly.type.replace('_', ' '));
          }
        }

        // E. Tank vs Tank (Rammer battles!)
        for (const t2 of bucket.tanks) {
          if (t2 === t || !t2.alive) continue;
          const pk = pairKey(t, t2);
          if (checkedPairs.has(pk)) continue;
          const dx = t2.x - t.x;
          const dy = t2.y - t.y;
          const rSum = t.radius + t2.radius;
          const d2 = dx * dx + dy * dy;
          if (d2 <= rSum * rSum && d2 > 0.01) {
            checkedPairs.add(pk);
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = rSum - d;
            t.x -= nx * overlap * 0.5;
            t.y -= ny * overlap * 0.5;
            t2.x += nx * overlap * 0.5;
            t2.y += ny * overlap * 0.5;
            t.vx -= nx * 180;
            t.vy -= ny * 180;
            t2.vx += nx * 180;
            t2.vy += ny * 180;

            if (!(t.team && t2.team && t.team === t2.team)) {
              const bd1 = t.bodyDmg * 1.1;
              const bd2 = t2.bodyDmg * 1.1;
              this.damageTank(t2, bd1, t);
              this.damageTank(t, bd2, t2);
            }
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
    let best = null;
    let bestD = range;
    for (const other of this.tanks) {
      if (!other.alive || other === tank || other.stealthAlpha < 0.22) continue;
      if (tank.team && other.team && tank.team === other.team) continue;
      const d = Math.hypot(other.x - tank.x, other.y - tank.y);
      if (d < bestD) { bestD = d; best = other; }
    }
    if (best) return best;
    for (const poly of this.polygons) {
      if (poly.hp <= 0) continue;
      const d = Math.hypot(poly.x - tank.x, poly.y - tank.y);
      if (d < bestD) { bestD = d; best = poly; }
    }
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
      const lvZoom = 1 / (1 + (me.level - 1) * 0.0052);
      const desiredZoom = clamp((lvZoom / def.fovMult) * this.admin.fovMult, 0.34, 1.85);
      this.camera.zoom += (desiredZoom - this.camera.zoom) * Math.min(1, dt * 5);

      // Predator / Apex Predator Right-Click sniper camera offset!
      let wantOffX = 0;
      let wantOffY = 0;
      if (def.zoomAbility && me.input.repel) {
        const ang = Math.atan2(this.mouseWorld.y - me.y, this.mouseWorld.x - me.x);
        wantOffX = Math.cos(ang) * def.zoomAbility;
        wantOffY = Math.sin(ang) * def.zoomAbility;
      }
      this.camera.offX += (wantOffX - this.camera.offX) * Math.min(1, dt * 7);
      this.camera.offY += (wantOffY - this.camera.offY) * Math.min(1, dt * 7);

      const tx = me.x + this.camera.offX;
      const ty = me.y + this.camera.offY;
      this.camera.x += (tx - this.camera.x) * Math.min(1, dt * 11);
      this.camera.y += (ty - this.camera.y) * Math.min(1, dt * 11);
    } else {
      // Gentle scenic pan across the live arena behind the Title Screen
      const tx = this.arenaW * 0.5 + Math.cos(this.simTime * 0.14) * 520;
      const ty = this.arenaH * 0.5 + Math.sin(this.simTime * 0.11) * 420;
      this.camera.x += (tx - this.camera.x) * Math.min(1, dt * 2);
      this.camera.y += (ty - this.camera.y) * Math.min(1, dt * 2);
      this.camera.zoom += (0.82 - this.camera.zoom) * Math.min(1, dt * 2);
    }
  }

  updateMouseWorld() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    this.mouseWorld.x = this.camera.x + (this.mouseScreen.x - W * 0.5) / this.camera.zoom;
    this.mouseWorld.y = this.camera.y + (this.mouseScreen.y - H * 0.5) / this.camera.zoom;
  }

  getLeaderboard() {
    return this.tanks
      .filter((t) => t.alive && !t.isBoss)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getLeader() {
    const lb = this.getLeaderboard();
    return lb.length ? lb[0] : null;
  }
}
