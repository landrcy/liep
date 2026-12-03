// Smart AI Bot & Roaming Boss Brain for liep.io
// Bots farm polygons, upgrade stats & evolve across Tiers 1–5, dodge heavy shells,
// respect team home bases, navigate maze corridors, and challenge bosses & leaders.

import { TANKS, getAvailableUpgrades } from './tanks.js';

const BOT_BUILD_ORDERS = [
  ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'maxHp', 'regen'],      // Glass Cannon
  ['bulletPen', 'bulletDmg', 'reload', 'maxHp', 'bodyDmg', 'bulletSpd', 'moveSpd'],    // Brawler
  ['bodyDmg', 'maxHp', 'moveSpd', 'regen', 'reload', 'bulletPen', 'bulletDmg'],        // Rammer
  ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'moveSpd', 'maxHp', 'regen'],      // Sniper / Rail
];

export function initBotBrain(tank) {
  tank.ai = {
    build: BOT_BUILD_ORDERS[Math.floor(Math.random() * BOT_BUILD_ORDERS.length)],
    wanderAngle: Math.random() * Math.PI * 2,
    wanderTimer: 1 + Math.random() * 2.5,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    strafeTimer: 1.5 + Math.random() * 2,
    preferSmasher: Math.random() < 0.11,
    targetId: null,
  };
}

export function updateBotAI(tank, engine, dt) {
  if (!tank.ai) initBotBrain(tank);
  const ai = tank.ai;
  const def = TANKS[tank.classId] || TANKS.tank;

  // 1. Spend unspent stat points & auto-upgrade tank classes as bot levels up!
  if (!tank.isBoss) {
    let guard = 0;
    while (tank.skillPoints > 0 && guard++ < 8) {
      let spent = false;
      for (const statKey of ai.build) {
        if (engine.spendStatPoint(tank, statKey)) {
          spent = true;
          break;
        }
      }
      if (!spent) break;
    }

    const avail = getAvailableUpgrades(tank.classId, tank.level, tank.ignoredTier);
    if (avail.length) {
      if (ai.preferSmasher && tank.classId === 'tank' && tank.level >= 15 && tank.level < 30) {
        tank.ignoredTier = 2;
      } else {
        const pick = avail[Math.floor(Math.random() * avail.length)];
        engine.setTankClass(tank, pick);
      }
    }
  }

  ai.wanderTimer -= dt;
  ai.strafeTimer -= dt;
  if (ai.wanderTimer <= 0) {
    ai.wanderAngle += (Math.random() - 0.5) * 1.8;
    ai.wanderTimer = 1.2 + Math.random() * 2.4;
  }
  if (ai.strafeTimer <= 0) {
    ai.strafeDir *= -1;
    ai.strafeTimer = 1.6 + Math.random() * 2.2;
  }

  const vision = tank.isBoss ? 860 : 620 * def.fovMult;
  let bestEnemy = null;
  let bestEnemyScore = -Infinity;

  // 2. Scan for enemy tanks
  for (const other of engine.tanks) {
    if (!other.alive || other === tank) continue;
    if (tank.team && other.team && tank.team === other.team) continue;
    if (other.stealthAlpha < 0.22) continue;
    // Bosses ignore low-level (< 12) players unless provoked
    if (tank.isBoss && !other.isBoss && other.level < 12 && tank.lastAttackerId !== other.id) continue;

    const dx = other.x - tank.x;
    const dy = other.y - tank.y;
    const dist = Math.hypot(dx, dy);
    if (dist > vision) continue;
    // Avoid chasing inside enemy team safe base
    if (engine.isInsideEnemyBase(other.x, other.y, tank.team)) continue;

    const score = (vision - dist) + (other.isBoss ? 220 : 0) + (other.hp < other.maxHp * 0.45 ? 160 : 0);
    if (score > bestEnemyScore) {
      bestEnemyScore = score;
      bestEnemy = other;
    }
  }

  // 3. Scan for juicy polygons if no close enemy
  let bestPoly = null;
  let bestPolyScore = -Infinity;
  if (!bestEnemy || Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) > 420) {
    for (const poly of engine.polygons) {
      const dx = poly.x - tank.x;
      const dy = poly.y - tank.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 520) continue;
      if (poly.type === 'alpha_pentagon' && tank.level < 22) continue;
      const value = poly.xp * (poly.shiny ? 4 : 1);
      const score = value * 2.5 - dist * 0.85;
      if (score > bestPolyScore) {
        bestPolyScore = score;
        bestPoly = poly;
      }
    }
  }

  let moveX = Math.cos(ai.wanderAngle);
  let moveY = Math.sin(ai.wanderAngle);
  let aimX = tank.x + moveX * 220;
  let aimY = tank.y + moveY * 220;
  let fire = false;
  let repel = false;

  const lowHp = !tank.isBoss && tank.hp < tank.maxHp * 0.30;
  const isRammer = def.smasher || def.id === 'booster' || def.id === 'afterburner' || def.id === 'boss_fallen_booster';

  if (bestEnemy) {
    const dx = bestEnemy.x - tank.x;
    const dy = bestEnemy.y - tank.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / dist;
    const ny = dy / dist;

    // Slight predictive velocity lead
    const leadT = Math.min(0.42, dist / 950);
    aimX = bestEnemy.x + bestEnemy.vx * leadT;
    aimY = bestEnemy.y + bestEnemy.vy * leadT;
    fire = true;

    if (lowHp) {
      // Retreat while firing defensive stream!
      moveX = -nx + -ny * 0.35 * ai.strafeDir;
      moveY = -ny + nx * 0.35 * ai.strafeDir;
    } else if (isRammer) {
      moveX = nx;
      moveY = ny;
      if (def.id === 'booster' || def.id === 'afterburner' || def.id === 'boss_fallen_booster') {
        // Point nose toward target to jet-boost directly at them
        aimX = bestEnemy.x;
        aimY = bestEnemy.y;
      }
    } else {
      const idealDist = tank.isBoss ? 250 : Math.min(390, 210 * def.fovMult);
      const radial = dist > idealDist + 50 ? 0.65 : dist < idealDist - 55 ? -0.75 : 0;
      moveX = nx * radial - ny * 0.78 * ai.strafeDir;
      moveY = ny * radial + nx * 0.78 * ai.strafeDir;
    }
  } else if (bestPoly) {
    const dx = bestPoly.x - tank.x;
    const dy = bestPoly.y - tank.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / dist;
    const ny = dy / dist;
    aimX = bestPoly.x;
    aimY = bestPoly.y;
    fire = true;

    if (def.smasher || def.necroConvert) {
      moveX = nx;
      moveY = ny;
    } else {
      const ideal = bestPoly.radius + tank.radius + 115;
      const radial = dist > ideal + 40 ? 0.72 : dist < ideal - 30 ? -0.55 : 0;
      moveX = nx * radial - ny * 0.55 * ai.strafeDir;
      moveY = ny * radial + nx * 0.55 * ai.strafeDir;
    }
  } else {
    // Drift gently toward Pentagon Nest if level >= 18, else roam arena
    if (tank.level >= 18 && !tank.isBoss) {
      const cx = engine.arenaW * 0.5 - tank.x;
      const cy = engine.arenaH * 0.5 - tank.y;
      const cd = Math.hypot(cx, cy);
      if (cd > 650) {
        moveX = moveX * 0.55 + (cx / cd) * 0.45;
        moveY = moveY * 0.55 + (cy / cd) * 0.45;
      }
    }
    fire = def.id === 'octo_tank' || def.id === 'dodeca_tank' || tank.isBoss;
  }

  // 4. Steer away from arena borders & enemy bases
  const edgePad = 240;
  if (tank.x < edgePad) moveX += 1.4;
  if (tank.x > engine.arenaW - edgePad) moveX -= 1.4;
  if (tank.y < edgePad) moveY += 1.4;
  if (tank.y > engine.arenaH - edgePad) moveY -= 1.4;

  // Dodge nearby massive incoming projectiles (Destroyer / Railgun / Vortex)
  for (const p of engine.projectiles) {
    if (p.ownerId === tank.id) continue;
    if (tank.team && p.team && tank.team === p.team) continue;
    if (p.radius < 15 && p.kind !== 'railSlug' && p.kind !== 'vortexOrb') continue;
    const dx = tank.x - p.x;
    const dy = tank.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 220 || dist < 1) continue;
    // Perpendicular dodge
    const pSpd = Math.hypot(p.vx, p.vy) || 1;
    const px = -p.vy / pSpd;
    const py = p.vx / pSpd;
    const side = (dx * px + dy * py) >= 0 ? 1 : -1;
    moveX += px * side * 1.45;
    moveY += py * side * 1.45;
    break;
  }

  // Avoid getting stuck on Maze walls
  for (const wall of engine.walls) {
    const cx = Math.max(wall.x, Math.min(tank.x, wall.x + wall.w));
    const cy = Math.max(wall.y, Math.min(tank.y, wall.y + wall.h));
    const dx = tank.x - cx;
    const dy = tank.y - cy;
    const d = Math.hypot(dx, dy);
    if (d < tank.radius + 58 && d > 0.1) {
      moveX += (dx / d) * 1.8;
      moveY += (dy / d) * 1.8;
    }
  }

  const mLen = Math.hypot(moveX, moveY) || 1;
  tank.input.mx = moveX / mLen;
  tank.input.my = moveY / mLen;
  tank.input.aimX = aimX;
  tank.input.aimY = aimY;
  tank.input.fire = fire;
  tank.input.repel = repel;
}
