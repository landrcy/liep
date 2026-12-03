// Authentic Diep.io Vector Canvas2D Renderer + Miniature Tank Preview Renderer
// Crisp 3px darkened vector outlines, animated recoiling barrels, spinning Smasher hulls,
// glowing plasma beams, chain lightning arcs, gravity vortex wells, boomerangs, and live minimap.

import { THEMES, COLORS, TEAM_COLORS, darkenHex } from './config.js';
import { TANKS } from './tanks.js';

function drawRegularPoly(ctx, x, y, r, sides, angle = 0) {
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

function drawStarPoly(ctx, x, y, rOuter, rInner, points, angle = 0) {
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const a = angle + (i / total) * Math.PI * 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawTrapShape(ctx, r, angle = 0) {
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2;
    const aMid = a0 + Math.PI / 3;
    ctx.lineTo(Math.cos(a0) * r * 1.25, Math.sin(a0) * r * 1.25);
    ctx.lineTo(Math.cos(aMid) * r * 0.56, Math.sin(aMid) * r * 0.56);
  }
  ctx.closePath();
  ctx.restore();
}

export function drawBarrel(ctx, barrel, radius, recoilOffset, barrelColor, strokeColor, lineWidth = 2.8) {
  const len = barrel.length * radius;
  const wid = barrel.width * radius;
  const hw = wid * 0.5;
  const ox = (barrel.offsetX || 0) * radius - recoilOffset;
  const oy = (barrel.offsetY || 0) * radius;

  ctx.save();
  ctx.rotate(barrel.angle);
  ctx.translate(ox, oy);
  ctx.fillStyle = barrelColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';

  if (barrel.shape === 'trap') {
    // Machine Gun / Sprayer outward flared trapezoid
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.72);
    ctx.lineTo(len, -hw * 1.05);
    ctx.lineTo(len, hw * 1.05);
    ctx.lineTo(0, hw * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'drone') {
    // Overseer / Overlord flared spawner bay
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.65);
    ctx.lineTo(len, -hw * 1.08);
    ctx.lineTo(len, hw * 1.08);
    ctx.lineTo(0, hw * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'trapper') {
    // Diep Trapper straight neck + wide flared muzzle lip
    const neck = len * 0.72;
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.62);
    ctx.lineTo(neck, -hw * 0.62);
    ctx.lineTo(len, -hw * 1.12);
    ctx.lineTo(len, hw * 1.12);
    ctx.lineTo(neck, hw * 0.62);
    ctx.lineTo(0, hw * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'launcher') {
    // Authentic Diep-style reinforced launcher sleeve (two-tone grey hardware)
    ctx.beginPath();
    ctx.rect(0, -hw, len, wid);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = darkenHex(barrelColor, 0.16);
    ctx.beginPath();
    ctx.rect(len * 0.62, -hw * 1.06, len * 0.24, wid * 1.06);
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'rail') {
    // Diep-native twin-rail barrel: sleek recessed grey center channel + outer rails
    ctx.beginPath();
    ctx.rect(0, -hw, len, wid);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = darkenHex(barrelColor, 0.24);
    ctx.beginPath();
    ctx.rect(len * 0.16, -hw * 0.30, len * 0.84, wid * 0.30);
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.6, lineWidth * 0.7);
    ctx.stroke();
    // Subtle muzzle collar notch
    ctx.fillStyle = barrelColor;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.rect(len * 0.36, -hw * 1.06, len * 0.16, wid * 1.06);
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'beam') {
    // Diep-native emitter barrel: tapered housing + mechanical grey condenser cap
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.92);
    ctx.lineTo(len * 0.86, -hw * 0.68);
    ctx.lineTo(len * 0.86, hw * 0.68);
    ctx.lineTo(0, hw * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = darkenHex(barrelColor, 0.18);
    ctx.beginPath();
    ctx.arc(len * 0.88, 0, hw * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'vortex') {
    // Diep-native gravity dish: flared trapezoid + stepped darker grey focusing collar
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.68);
    ctx.lineTo(len * 0.88, -hw * 1.08);
    ctx.lineTo(len * 0.88, hw * 1.08);
    ctx.lineTo(0, hw * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = darkenHex(barrelColor, 0.22);
    ctx.beginPath();
    ctx.rect(len * 0.72, -hw * 0.96, len * 0.18, wid * 0.96);
    ctx.fill();
    ctx.stroke();
  } else {
    // Classic Diep.io crisp rectangle barrel
    ctx.beginPath();
    ctx.rect(0, -hw, len, wid);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawTankVector(ctx, opts) {
  const {
    def,
    x,
    y,
    radius,
    angle,
    spinAngle = 0,
    color = COLORS.player,
    barrelColor = '#999999',
    strokeColor = '#555555',
    recoilArr = null,
    turretAngles = null,
    alpha = 1,
    hitFlash = 0,
    lineWidth = 3,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.max(0.06, Math.min(1, alpha));

  const fillCol = hitFlash > 0.05 ? '#ff5555' : color;
  const bodyStroke = hitFlash > 0.05 ? '#aa2222' : darkenHex(color, 0.28);

  // 1. Smasher / Melee / Mythic outer rotating armor hulls (drawn behind body)
  if (def.body === 'hexagon') {
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.24, 6, spinAngle);
    ctx.fill();
    if (def.id === 'landmine') {
      drawRegularPoly(ctx, 0, 0, radius * 1.24, 6, -spinAngle * 0.7 + Math.PI / 6);
      ctx.fill();
    }
    ctx.restore();
  } else if (def.body === 'hex_heavy') {
    // Double-layered armored octagonal fortress shell (Colossus, Titan, Leviathan, World Breaker, Bastion Prime)
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.28, 8, spinAngle * 0.45);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.85);
    drawRegularPoly(ctx, 0, 0, radius * 1.15, 8, -spinAngle * 0.35 + Math.PI / 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'star') {
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.32, radius * 0.94, 12, spinAngle * (def.id === 'sawblade' ? 2.4 : 1.0));
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'double_star') {
    // Counter-rotating twin razor sawblade hull (Berserker, Reaper, Shredder)
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.38, radius * 0.96, 10, spinAngle * 2.2);
    ctx.fill();
    ctx.fillStyle = darkenHex(barrelColor, 0.12);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.75);
    drawStarPoly(ctx, 0, 0, radius * 1.24, radius * 0.92, 10, -spinAngle * 1.8 + Math.PI / 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'triangle_ram') {
    // Armored melee spear-prow pointing forward along aim angle (Charger, Battering Ram, Dread Ram)
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.moveTo(radius * 1.62, 0);
    ctx.lineTo(-radius * 0.92, -radius * 1.16);
    ctx.lineTo(-radius * 0.52, 0);
    ctx.lineTo(-radius * 0.92, radius * 1.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.8);
    ctx.beginPath();
    ctx.moveTo(radius * 1.44, 0);
    ctx.lineTo(radius * 0.35, -radius * 0.74);
    ctx.lineTo(radius * 0.35, radius * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'octagon') {
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.20, 8, spinAngle * 0.4);
    ctx.fill();
    ctx.restore();
  }

  // 2. Barrels (oriented to tank aim angle)
  ctx.save();
  ctx.rotate(angle);
  for (let i = 0; i < def.barrels.length; i++) {
    const rec = recoilArr ? (recoilArr[i] || 0) * radius * 0.26 : 0;
    drawBarrel(ctx, def.barrels[i], radius, rec, barrelColor, strokeColor, lineWidth);
  }
  ctx.restore();

  // 3. Tank Body
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = bodyStroke;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  if (def.body === 'square') {
    ctx.save();
    ctx.rotate(angle);
    const s = radius * 1.88;
    ctx.beginPath();
    ctx.rect(-s * 0.5, -s * 0.5, s, s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'triangle') {
    drawRegularPoly(ctx, 0, 0, radius * 1.28, 3, angle);
    ctx.fill();
    ctx.stroke();
  } else if (def.body === 'pentagon') {
    drawRegularPoly(ctx, 0, 0, radius * 1.18, 5, angle);
    ctx.fill();
    ctx.stroke();
  } else if (def.body === 'octagon') {
    drawRegularPoly(ctx, 0, 0, radius * 1.05, 8, angle);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 4. Mounted Auto-Turrets (drawn cleanly on top of tank body!)
  if (def.turrets && def.turrets.length) {
    for (let i = 0; i < def.turrets.length; i++) {
      const t = def.turrets[i];
      const worldOffsetAngle = angle + t.offsetAngle;
      const tx = Math.cos(worldOffsetAngle) * t.offsetR * radius;
      const ty = Math.sin(worldOffsetAngle) * t.offsetR * radius;
      const aim = turretAngles ? (turretAngles[i] ?? worldOffsetAngle) : worldOffsetAngle;
      const tr = t.size * radius;

      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(aim);
      ctx.fillStyle = barrelColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(1.8, lineWidth * 0.75);
      ctx.beginPath();
      ctx.rect(0, -tr * 0.44, tr * 1.75, tr * 0.88);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, tr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

// Render a crisp miniature rotating vector tank icon inside Upgrade Cards, Class Tree, and Admin Panel!
export function renderTankPreview(canvas, tankId, angle = -0.55, colorOverride = null) {
  const def = TANKS[tankId];
  if (!def || !canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Fit radius nicely even for long Railguns, Orbiting Shields, or giant Bosses
  let maxReach = def.orbitShields ? 2.45 : 1.45;
  for (const br of def.barrels) {
    maxReach = Math.max(maxReach, br.length + Math.abs(br.offsetX || 0) + 0.15);
  }
  const r = Math.min(w, h) * 0.41 / Math.max(1.35, maxReach * 0.56);
  const col = colorOverride || def.bodyColor || COLORS.player;

  if (def.orbitShields) {
    ctx.save();
    ctx.fillStyle = col;
    ctx.strokeStyle = darkenHex(col, 0.30);
    ctx.lineWidth = Math.max(1.4, w * 0.022);
    const orbitR = r * 1.95;
    const sr = Math.max(3.5, r * 0.38);
    for (let i = 0; i < def.orbitShields; i++) {
      const a = angle * 1.3 + (i / def.orbitShields) * Math.PI * 2;
      drawRegularPoly(ctx, w * 0.5 + Math.cos(a) * orbitR, h * 0.5 + Math.sin(a) * orbitR, sr, 6, a);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTankVector(ctx, {
    def,
    x: w * 0.5,
    y: h * 0.5,
    radius: r,
    angle,
    spinAngle: angle * 0.6,
    color: col,
    barrelColor: '#999999',
    strokeColor: '#555555',
    lineWidth: Math.max(1.8, w * 0.028),
  });
}

export class ArenaRenderer {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.miniCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.themeName = 'classic';
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.dpr = dpr;
    this.viewW = w;
    this.viewH = h;
  }

  render(engine, nowSec) {
    this.resize();
    const ctx = this.ctx;
    const theme = THEMES[this.themeName] || THEMES.classic;
    const W = this.viewW;
    const H = this.viewH;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Camera transform
    const cam = engine.camera;
    const zoom = cam.zoom;
    const halfW = W / (2 * zoom);
    const halfH = H / (2 * zoom);
    const minX = cam.x - halfW - 140;
    const maxX = cam.x + halfW + 140;
    const minY = cam.y - halfH - 140;
    const maxY = cam.y + halfH + 140;

    // 1. Out-of-bounds background
    ctx.fillStyle = theme.borderBg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);

    // 2. Arena interior floor
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, engine.arenaW, engine.arenaH);

    // Subtle Pentagon Nest central tint
    const nestR = Math.min(engine.arenaW, engine.arenaH) * 0.12;
    ctx.fillStyle = theme.nestTint;
    ctx.beginPath();
    ctx.arc(engine.arenaW * 0.5, engine.arenaH * 0.5, nestR, 0, Math.PI * 2);
    ctx.fill();

    // Team safe bases (2TDM / 4TDM)
    for (const base of engine.teamBases) {
      ctx.fillStyle = base.color + '33';
      ctx.fillRect(base.x, base.y, base.w, base.h);
    }

    // 3. Authentic Diep.io 32px Square Grid
    const gridStep = 34;
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1.25 / Math.max(0.65, zoom);
    const gx0 = Math.floor(Math.max(-240, minX) / gridStep) * gridStep;
    const gx1 = Math.ceil(Math.min(engine.arenaW + 240, maxX) / gridStep) * gridStep;
    const gy0 = Math.floor(Math.max(-240, minY) / gridStep) * gridStep;
    const gy1 = Math.ceil(Math.min(engine.arenaH + 240, maxY) / gridStep) * gridStep;
    ctx.beginPath();
    for (let x = gx0; x <= gx1; x += gridStep) {
      ctx.moveTo(x, gy0);
      ctx.lineTo(x, gy1);
    }
    for (let y = gy0; y <= gy1; y += gridStep) {
      ctx.moveTo(gx0, y);
      ctx.lineTo(gx1, y);
    }
    ctx.stroke();

    // Arena Boundary outline
    ctx.strokeStyle = theme.stroke;
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, engine.arenaW, engine.arenaH);

    // 4. Maze Walls (solid grey Diep blocks!)
    if (engine.walls.length) {
      ctx.fillStyle = theme.wall;
      ctx.strokeStyle = theme.wallStroke;
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      for (const wall of engine.walls) {
        if (wall.x + wall.w < minX || wall.x > maxX || wall.y + wall.h < minY || wall.y > maxY) continue;
        ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
        ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
      }
    }

    // 5. Polygons (Squares, Triangles, Pentagons, Hexagons, Alpha Pentagons, Crashers, Shinies)
    for (const poly of engine.polygons) {
      if (poly.x < minX || poly.x > maxX || poly.y < minY || poly.y > maxY) continue;
      ctx.save();
      ctx.globalAlpha = poly.alpha ?? 1;
      const fill = poly.hitFlash > 0 ? '#ff6464' : poly.color;
      ctx.fillStyle = fill;
      ctx.strokeStyle = darkenHex(fill, 0.28);
      ctx.lineWidth = poly.radius > 60 ? 4.5 : 3;
      ctx.lineJoin = 'round';

      if (poly.shiny) {
        ctx.shadowColor = '#89ff69';
        ctx.shadowBlur = 14 + Math.sin(nowSec * 5 + poly.id) * 5;
      }
      drawRegularPoly(ctx, poly.x, poly.y, poly.radius, poly.sides, poly.angle);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      if (poly.hp < poly.maxHp && poly.hp > 0) {
        this.drawHealthBar(ctx, poly.x, poly.y + poly.radius + 9, Math.max(28, poly.radius * 1.45), poly.hp / poly.maxHp);
      }
      ctx.restore();
    }

    // 6. Visual Beam & Lightning FX (under/over projectiles)
    for (const fx of engine.fx) {
      if (fx.type === 'beam') {
        const a = Math.max(0, fx.life / fx.maxLife);
        const col = fx.color || COLORS.player;
        const stroke = darkenHex(col, 0.30);
        ctx.save();
        ctx.globalAlpha = a * 0.9;
        ctx.lineCap = 'round';
        // Crisp Diep-style outer stroke capsule
        ctx.strokeStyle = stroke;
        ctx.lineWidth = fx.width + 5;
        ctx.beginPath(); ctx.moveTo(fx.x1, fx.y1); ctx.lineTo(fx.x2, fx.y2); ctx.stroke();
        // Flat solid owner-colored beam fill
        ctx.strokeStyle = col;
        ctx.lineWidth = fx.width;
        ctx.stroke();
        // Subtle flat highlight core
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = Math.max(2, fx.width * 0.32);
        ctx.stroke();
        // Clean flat Diep circular impact cap
        ctx.fillStyle = col;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(fx.x2, fx.y2, fx.width * 0.65, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (fx.type === 'lightning') {
        const col = fx.color || COLORS.player;
        const stroke = darkenHex(col, 0.32);
        ctx.save();
        ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < fx.pts.length; i++) {
          const [px, py] = fx.pts[i];
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        // Crisp Diep darkened outline + solid owner-color bolt + subtle bright spine
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 6.5;
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === 'ring') {
        const u = 1 - fx.life / fx.maxLife;
        const col = fx.color || COLORS.player;
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - u) * 0.65);
        ctx.strokeStyle = darkenHex(col, 0.22);
        ctx.lineWidth = 3.2 * (1 - u * 0.55);
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r0 + (fx.r1 - fx.r0) * u, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. Projectiles (Bullets, Drones, Minions, Traps, Missiles, Rail Slugs, Vortex Orbs, Boomerangs, Cluster Bombs, Tesla Bolts)
    for (const p of engine.projectiles) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha ?? 1;
      const pCol = p.color;
      const pStroke = darkenHex(pCol, 0.28);
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';

      if (p.kind === 'vortexOrb') {
        // Pure Diep-native Gravity Well: flat translucent pull zone + rotating dashed ring + Smasher-style hex collar
        const pullR = p.radius * 4.4;
        ctx.save();
        ctx.fillStyle = pCol;
        ctx.globalAlpha = (p.alpha ?? 1) * 0.08;
        ctx.beginPath(); ctx.arc(p.x, p.y, pullR, 0, Math.PI * 2); ctx.fill();

        // Rotating dashed pull boundary ring
        ctx.globalAlpha = (p.alpha ?? 1) * 0.34;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([10, 9]);
        ctx.beginPath(); ctx.arc(p.x, p.y, pullR, nowSec * 1.4, nowSec * 1.4 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        // Three spinning inward-pull vector arcs around orb
        ctx.globalAlpha = (p.alpha ?? 1) * 0.42;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const a0 = -nowSec * 3.8 + (k * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.65, a0, a0 + 0.85);
          ctx.stroke();
        }
        ctx.restore();

        // Spinning Smasher-style dark grey hexagonal outer housing
        ctx.fillStyle = theme.stroke;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.24, 6, -nowSec * 3.2);
        ctx.fill();

        // Solid owner-colored body + darkened core eye
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.fillStyle = darkenHex(pCol, 0.36);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'railSlug') {
        // Pure Diep-native High-Velocity Rail Dart: flat geometric afterimages + grey stabilizer tail + owner-colored spearhead
        const a = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(a);

        // Two crisp flat speed-echo chevrons (no blurry neon gradient!)
        for (let g = 1; g <= 2; g++) {
          ctx.save();
          ctx.globalAlpha = (p.alpha ?? 1) * (g === 1 ? 0.28 : 0.12);
          const ox = -p.radius * (g * 2.1);
          const sc = 1 - g * 0.14;
          ctx.fillStyle = pCol;
          ctx.strokeStyle = pStroke;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox + p.radius * 1.5 * sc, 0);
          ctx.lineTo(ox - p.radius * 1.1 * sc, -p.radius * 0.62 * sc);
          ctx.lineTo(ox - p.radius * 0.7 * sc, 0);
          ctx.lineTo(ox - p.radius * 1.1 * sc, p.radius * 0.62 * sc);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Classic Diep #999999 grey metallic fin collar (like Rocketeer/Skimmer)
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.rect(-p.radius * 1.45, -p.radius * 0.48, p.radius * 0.85, p.radius * 0.96);
        ctx.fill();
        ctx.stroke();

        // Sleek owner-colored pointed slug body with crisp darkened outline
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p.radius * 1.95, 0);
        ctx.lineTo(p.radius * 0.35, -p.radius * 0.72);
        ctx.lineTo(-p.radius * 0.95, -p.radius * 0.72);
        ctx.lineTo(-p.radius * 0.95, p.radius * 0.72);
        ctx.lineTo(p.radius * 0.35, p.radius * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'boomerang') {
        // Pure Diep-native Spinning 3-Blade Shuriken / Trapper-Cousin Boomerang in owner color + grey center hub
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a0 = (i / 3) * Math.PI * 2;
          const aTip = a0 + 0.34;
          const aIn = a0 + Math.PI / 3;
          const tipX = Math.cos(aTip) * p.radius * 1.42;
          const tipY = Math.sin(aTip) * p.radius * 1.42;
          const midX = Math.cos(a0) * p.radius * 1.15;
          const midY = Math.sin(a0) * p.radius * 1.15;
          const inX = Math.cos(aIn) * p.radius * 0.52;
          const inY = Math.sin(aIn) * p.radius * 0.52;
          if (i === 0) ctx.moveTo(midX, midY);
          else ctx.lineTo(midX, midY);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(inX, inY);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Mechanical grey center hub rivet
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, p.radius * 0.38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'trap') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        drawTrapShape(ctx, p.radius, p.angle);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'drone' || p.kind === 'swarm') {
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.25, 3, p.angle);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'necroDrone') {
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.28, 4, p.angle);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'triDrone') {
        // Aboveseer / Ascendant revived Triangle drone (sharp Diep triangle + inner chevron badge)
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.32, 3, p.angle);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = darkenHex(pCol, 0.22);
        drawRegularPoly(ctx, p.x, p.y, p.radius * 0.56, 3, p.angle);
        ctx.fill();
      } else if (p.kind === 'pentaDrone') {
        // Ascendant / Overmind revived heavy Pentagon drone
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 3;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.18, 5, p.angle);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = darkenHex(pCol, 0.24);
        drawRegularPoly(ctx, p.x, p.y, p.radius * 0.52, 5, p.angle);
        ctx.fill();
      } else if (p.kind === 'minion') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.fillRect(0, -p.radius * 0.42, p.radius * 1.65, p.radius * 0.84);
        ctx.strokeRect(0, -p.radius * 0.42, p.radius * 1.65, p.radius * 0.84);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'clusterBomb') {
        // Pure Diep-native Cluster Warhead: 4 stubby #999999 grey barrels around an owner-colored shell (just like Skimmer/Minion!)
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 4; k++) {
          ctx.save();
          ctx.rotate((k * Math.PI) / 2);
          ctx.beginPath();
          ctx.rect(p.radius * 0.45, -p.radius * 0.28, p.radius * 0.85, p.radius * 0.56);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Inner core cap (subtly pulses slightly darker right before bursting!)
        const fusePulse = p.life < 0.42 && Math.sin(nowSec * 36) > 0;
        ctx.fillStyle = fusePulse ? darkenHex(pCol, 0.30) : theme.barrel;
        ctx.strokeStyle = fusePulse ? pStroke : theme.stroke;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.radius * 0.40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'teslaArc') {
        // Pure Diep-native Charged Arc Orb: owner-colored 4-point spiky capacitor star + grey core node
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle + nowSec * 6.5);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        drawStarPoly(ctx, 0, 0, p.radius * 1.32, p.radius * 0.74, 4, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.radius * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'missile') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.fillRect(-p.radius * 1.35, -p.radius * 0.45, p.radius * 0.9, p.radius * 0.9);
        ctx.strokeRect(-p.radius * 1.35, -p.radius * 0.45, p.radius * 0.9, p.radius * 0.9);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else {
        // Classic crisp Diep bullet
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7.5 Subtle Quick-Fading Destroyed-Bullet Micro-Particles (3–7 tiny Diep dots)
    if (engine.particles && engine.particles.length) {
      ctx.save();
      ctx.lineWidth = 1.4;
      for (const pt of engine.particles) {
        if (pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) continue;
        const t = Math.max(0, pt.life / pt.maxLife);
        const r = pt.radius * (0.45 + 0.55 * t);
        ctx.globalAlpha = t * 0.78;
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = darkenHex(pt.color, 0.28);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. Tanks & Orbiting Defense Shields
    for (const tank of engine.tanks) {
      if (!tank.alive) continue;
      if (tank.x < minX - 100 || tank.x > maxX + 100 || tank.y < minY - 100 || tank.y > maxY + 100) continue;

      const def = TANKS[tank.classId] || TANKS.tank;
      const isMe = tank === engine.player;
      const visAlpha = isMe ? Math.max(0.28, tank.stealthAlpha) : tank.stealthAlpha;
      if (!isMe && visAlpha < 0.03) continue;

      let bodyColor = tank.color;
      if (tank.rainbow) {
        const h = (nowSec * 140) % 360;
        const c = 0.88 * (1 - Math.abs(2 * 0.55 - 1));
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const m = 0.55 - c / 2;
        let r = 0, g = 0, b = 0;
        if (h < 60) [r, g, b] = [c, x, 0];
        else if (h < 120) [r, g, b] = [x, c, 0];
        else if (h < 180) [r, g, b] = [0, c, x];
        else if (h < 240) [r, g, b] = [0, x, c];
        else if (h < 300) [r, g, b] = [x, 0, c];
        else [r, g, b] = [c, 0, x];
        const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
        bodyColor = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
      }

      // Orbiting shields (Aegis, Stormbringer, Tempest, Dodeca, Juggernaut, Event Horizon, Void Sovereign)
      if (tank.shields && tank.shields.length) {
        ctx.save();
        ctx.globalAlpha = visAlpha;
        for (const sh of tank.shields) {
          ctx.fillStyle = sh.color || bodyColor;
          ctx.strokeStyle = darkenHex(sh.color || bodyColor, 0.3);
          ctx.lineWidth = 2.4;
          drawRegularPoly(ctx, sh.x, sh.y, sh.radius, 6, sh.angle);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      drawTankVector(ctx, {
        def,
        x: tank.x,
        y: tank.y,
        radius: tank.radius,
        angle: tank.angle,
        spinAngle: tank.spinAngle,
        color: bodyColor,
        barrelColor: tank.barrelColor || theme.barrel,
        strokeColor: theme.stroke,
        recoilArr: tank.barrelRecoil,
        turretAngles: tank.turretAngles,
        alpha: visAlpha,
        hitFlash: tank.hitFlash,
        lineWidth: tank.radius > 42 ? 4 : 3,
      });

      // Crisp pulsing spawn invulnerability halo (keeps tank body solid!)
      if (tank.invuln > 0) {
        ctx.save();
        const pulse = 0.45 + 0.35 * Math.sin(nowSec * 14);
        ctx.strokeStyle = `rgba(255, 255, 255, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 7, nowSec * 1.8, nowSec * 1.8 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Name, Boss Tag, Optional Admin Bot AI Tag & Health Bar
      if (visAlpha > 0.14) {
        ctx.save();
        ctx.globalAlpha = visAlpha;
        if (!isMe || tank.isBoss) {
          ctx.font = `700 ${tank.isBoss ? 18 : 13}px Ubuntu, sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#333333';
          ctx.fillStyle = tank.isBoss ? '#ffe869' : '#ffffff';
          const ny = tank.y - tank.radius - (tank.isBoss ? 14 : 10);
          ctx.strokeText(tank.name, tank.x, ny);
          ctx.fillText(tank.name, tank.x, ny);

          if (!tank.isBoss && engine.admin.showBotAi && tank.ai) {
            const tag = `${tank.ai.skill.label.toUpperCase()} · ${tank.ai.mindset.label}`;
            ctx.font = '700 10px "JetBrains Mono", monospace';
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#222222';
            ctx.fillStyle = tank.ai.skill.color || '#ffffff';
            ctx.strokeText(tag, tank.x, ny - 15);
            ctx.fillText(tag, tank.x, ny - 15);
          }
        }
        if (tank.hp < tank.maxHp || tank.isBoss) {
          this.drawHealthBar(ctx, tank.x, tank.y + tank.radius + 11, Math.max(38, tank.radius * 1.9), tank.hp / tank.maxHp);
        }
        ctx.restore();
      }
    }

    ctx.restore(); // end world camera

    // 9. Leader Arrow pointing toward #1 tank (classic Diep.io HUD cue!)
    const leader = engine.getLeader();
    if (leader && leader !== engine.player && engine.player && engine.player.alive) {
      const dx = leader.x - engine.player.x;
      const dy = leader.y - engine.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > halfW * 0.95) {
        const ang = Math.atan2(dy, dx);
        const pad = 42;
        const ax = Math.max(pad, Math.min(W - pad, W * 0.5 + Math.cos(ang) * Math.min(W, H) * 0.42));
        const ay = Math.max(pad, Math.min(H - pad, H * 0.5 + Math.sin(ang) * Math.min(W, H) * 0.42));
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(40, 44, 52, 0.55)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-9, -8);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-9, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore(); // end DPR

    // 10. Live Minimap
    if (this.miniCtx) {
      this.renderMinimap(engine);
    }
  }

  drawHealthBar(ctx, cx, y, width, ratio) {
    const r = Math.max(0, Math.min(1, ratio));
    const h = 6;
    const x = cx - width * 0.5;
    ctx.fillStyle = COLORS.hpBg;
    ctx.beginPath();
    ctx.roundRect(x - 1, y - 1, width + 2, h + 2, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.hpGreen;
    if (r > 0) {
      ctx.beginPath();
      ctx.roundRect(x, y, width * r, h, 3);
      ctx.fill();
    }
  }

  renderMinimap(engine) {
    const mctx = this.miniCtx;
    const mw = this.miniCanvas.width;
    const mh = this.miniCanvas.height;
    const sx = mw / engine.arenaW;
    const sy = mh / engine.arenaH;

    mctx.clearRect(0, 0, mw, mh);

    // Pentagon nest faint marker
    mctx.fillStyle = 'rgba(118, 141, 252, 0.16)';
    mctx.beginPath();
    mctx.arc(mw * 0.5, mh * 0.5, mw * 0.12, 0, Math.PI * 2);
    mctx.fill();

    // Team bases
    for (const base of engine.teamBases) {
      mctx.fillStyle = base.color + '55';
      mctx.fillRect(base.x * sx, base.y * sy, base.w * sx, base.h * sy);
    }

    // Maze walls
    if (engine.walls.length) {
      mctx.fillStyle = 'rgba(78, 82, 92, 0.72)';
      for (const wall of engine.walls) {
        mctx.fillRect(wall.x * sx, wall.y * sy, wall.w * sx, wall.h * sy);
      }
    }

    // Leader dot & Boss pings
    const leader = engine.getLeader();
    for (const tank of engine.tanks) {
      if (!tank.alive) continue;
      if (tank.isBoss) {
        mctx.fillStyle = '#ff3b5c';
        mctx.strokeStyle = '#ffe869';
        mctx.lineWidth = 1.5;
        mctx.beginPath();
        mctx.arc(tank.x * sx, tank.y * sy, 4.5, 0, Math.PI * 2);
        mctx.fill();
        mctx.stroke();
      } else if (tank === leader && tank !== engine.player) {
        mctx.fillStyle = '#ffe869';
        mctx.strokeStyle = '#333333';
        mctx.lineWidth = 1.2;
        mctx.beginPath();
        mctx.arc(tank.x * sx, tank.y * sy, 3.6, 0, Math.PI * 2);
        mctx.fill();
        mctx.stroke();
      } else if (engine.mode.teams > 0 && engine.player && tank.team === engine.player.team && tank !== engine.player) {
        mctx.fillStyle = TEAM_COLORS[tank.team] || '#00b2e1';
        mctx.beginPath();
        mctx.arc(tank.x * sx, tank.y * sy, 2.2, 0, Math.PI * 2);
        mctx.fill();
      }
    }

    // Player directional triangle pointer
    const me = engine.player;
    if (me && me.alive) {
      const px = me.x * sx;
      const py = me.y * sy;
      mctx.save();
      mctx.translate(px, py);
      mctx.rotate(me.angle);
      mctx.fillStyle = '#111111';
      mctx.strokeStyle = '#ffffff';
      mctx.lineWidth = 1.2;
      mctx.beginPath();
      mctx.moveTo(5.5, 0);
      mctx.lineTo(-4, -3.6);
      mctx.lineTo(-4, 3.6);
      mctx.closePath();
      mctx.fill();
      mctx.stroke();
      mctx.restore();
    }
  }
}
