// Authentic Diep.io Vector Canvas2D Renderer + Miniature Tank Preview Renderer
// Crisp 3px darkened vector outlines, animated recoiling barrels, spinning Smasher hulls,
// glowing plasma beams, chain lightning arcs, gravity vortex wells, boomerangs, and live minimap.

import { THEMES, COLORS, TEAM_COLORS, darkenHex, lightenHex } from './config.js?v=48';
import { TANKS, ensureMutantTankDef } from './tanks.js?v=48';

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

// ==================== 3D POLYHEDRA & 4D TESSERACT VECTOR RENDERERS ====================
function shadeHex(hex, factor) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return hex || '#888888';
  const n = parseInt(m[1], 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function hexToRgba(hex, alpha = 1) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return `rgba(103, 232, 249, ${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const MESH_3D = (() => {
  // 1. 3D Square (Cube): 8 vertices, 6 quad faces
  const c = 0.72;
  const cubeV = [
    [-c, -c, -c], [c, -c, -c], [c, c, -c], [-c, c, -c],
    [-c, -c,  c], [c, -c,  c], [c, c,  c], [-c, c,  c],
  ];
  const cubeF = [
    [4, 5, 6, 7], [1, 0, 3, 2],
    [5, 1, 2, 6], [0, 4, 7, 3],
    [7, 6, 2, 3], [0, 1, 5, 4],
  ];

  // 2. 3D Triangle (Apex-Forward Triangular Pyramid): base triangle + raised 3D peak so 3 crisp shaded ridges always show!
  const tetraV = [
    [0, 0, 0.92], // 0: Front 3D apex peak!
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    tetraV.push([Math.cos(a) * 1.06, Math.sin(a) * 1.06, -0.38]);
  }
  const tetraF = [
    [1, 3, 2],       // Back base triangle
    [0, 1, 2],       // 3D slope 1
    [0, 2, 3],       // 3D slope 2
    [0, 3, 1],       // 3D slope 3
  ];

  // 3. 3D Octagon (Thick Octagonal Prism): 16 vertices, 2 octagonal caps + 8 crisp side facets
  const octV = [];
  const octF = [];
  const h = 0.48;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    octV.push([Math.cos(a) * 0.96, Math.sin(a) * 0.96, h]);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    octV.push([Math.cos(a) * 0.96, Math.sin(a) * 0.96, -h]);
  }
  octF.push([0, 1, 2, 3, 4, 5, 6, 7]);
  octF.push([15, 14, 13, 12, 11, 10, 9, 8]);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    octF.push([i, i + 8, j + 8, j]);
  }

  return {
    cube: { v: cubeV, f: cubeF },
    pyramid: { v: tetraV, f: tetraF },
    octaprism: { v: octV, f: octF },
  };
})();

const TESSERACT_4D = (() => {
  // 16 vertices of the unit 4D Hypercube: (±1, ±1, ±1, ±1)
  const v = [];
  for (let i = 0; i < 16; i++) {
    v.push([
      (i & 1) ? 1 : -1,
      (i & 2) ? 1 : -1,
      (i & 4) ? 1 : -1,
      (i & 8) ? 1 : -1,
    ]);
  }
  // 32 edges (pairs differing in exactly 1 bit)
  const edges = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit);
      if (i < j) edges.push([i, j, bit]);
    }
  }
  // 24 square hyper-faces (pairs of axes varying, other 2 fixed)
  const faces = [];
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      const rest = [0, 1, 2, 3].filter((k) => k !== a && k !== b);
      for (let m = 0; m < 4; m++) {
        let base = 0;
        if (m & 1) base |= (1 << rest[0]);
        if (m & 2) base |= (1 << rest[1]);
        faces.push([
          base,
          base | (1 << a),
          base | (1 << a) | (1 << b),
          base | (1 << b),
        ]);
      }
    }
  }
  return { v, edges, faces };
})();

function drawShinySparkle(ctx, x, y, r, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#f7fee7';
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.26;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function draw3DPolygon(ctx, poly, baseColor) {
  const mesh = MESH_3D[poly.mesh] || MESH_3D.cube;
  const tSpin = poly.rotY || 0;
  const tWobble = poly.rotX || 0;
  const isShiny = !!poly.shiny;

  // Radiant neon shiny-green halo behind Shiny 3D shapes!
  if (isShiny) {
    const pulse = 0.5 + 0.5 * Math.sin(tSpin * 4.5 + (poly.id || 0));
    ctx.save();
    ctx.fillStyle = `rgba(137, 255, 105, ${(0.20 + pulse * 0.14).toFixed(2)})`;
    ctx.strokeStyle = `rgba(74, 222, 128, ${(0.45 + pulse * 0.25).toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(poly.x, poly.y, poly.radius * (1.20 + pulse * 0.07), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Keep every 3D shape tilted so multiple faceted sides are ALWAYS clearly visible (never flat edge-on!)
  let rx, ry, rz;
  if (poly.mesh === 'octaprism') {
    // Showcase the iconic 8-sided Octagon cap face + 3–4 beveled 3D side facets at all times!
    rx = 0.62 + Math.sin(tWobble * 0.65) * 0.20;
    ry = 0.34 * Math.cos(tWobble * 0.5);
    rz = tSpin;
  } else if (poly.mesh === 'pyramid') {
    // Keep the 3D apex cleanly inside the triangle silhouette so all 3 shaded slopes ALWAYS show!
    rx = 0.24 + Math.sin(tWobble * 0.72) * 0.14;
    ry = 0.22 * Math.cos(tWobble * 0.58);
    rz = tSpin;
  } else {
    // Classic isometric-tumbling 3D Cube always showing 3 shaded square faces!
    rx = 0.56 + Math.sin(tWobble * 0.75) * 0.32;
    ry = tSpin;
    rz = 0.28 * Math.sin(tWobble * 0.55);
  }

  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  // Transform 3D vertices & project with subtle Diep-clean perspective
  const pts = mesh.v.map(([vx, vy, vz]) => {
    // Rotate Z first (spins prism/pyramid cleanly around its front axis!), then X tilt, then Y yaw
    const x1 = vx * cz - vy * sz;
    const y1 = vx * sz + vy * cz;
    const y2 = y1 * cx - vz * sx;
    const z2 = y1 * sx + vz * cx;
    const x3 = x1 * cy + z2 * sy;
    const z3 = -x1 * sy + z2 * cy;
    const persp = 3.2 / (3.8 - z3);
    return {
      x: poly.x + x3 * poly.radius * persp,
      y: poly.y + y2 * poly.radius * persp,
      x3, y3: y2, z3,
    };
  });

  // Sort faces back-to-front (painter's algorithm) + crisp flat-facet Diep directional shading
  const drawList = [];
  for (const face of mesh.f) {
    let avgZ = 0;
    for (const idx of face) avgZ += pts[idx].z3;
    avgZ /= face.length;

    const a = pts[face[0]];
    const b = pts[face[1]];
    const c = pts[face[2]];
    const ux = b.x3 - a.x3, uy = b.y3 - a.y3, uz = b.z3 - a.z3;
    const vx = c.x3 - a.x3, vy = c.y3 - a.y3, vz = c.z3 - a.z3;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    const sign = nz >= 0 ? 1 : -1;
    const lDot = ((nx * -0.44 + ny * -0.66 + nz * 0.61) * sign) / nLen;
    // Bold faceted Diep shading contrast so top/left/right faces read unmistakably 3D!
    const shade = (isShiny ? 0.58 : 0.54) + Math.max(0, lDot) * (isShiny ? 0.58 : 0.64);
    drawList.push({ face, avgZ, shade });
  }
  drawList.sort((a, b) => a.avgZ - b.avgZ);

  const strokeCol = isShiny ? '#14532d' : darkenHex(baseColor, 0.45);
  ctx.lineWidth = poly.radius > 70 ? 4.4 : 3.8;
  ctx.lineJoin = 'round';

  for (const item of drawList) {
    ctx.fillStyle = shadeHex(poly.hitFlash > 0 ? '#ff6b6b' : baseColor, item.shade);
    ctx.strokeStyle = strokeCol;
    ctx.beginPath();
    item.face.forEach((idx, k) => {
      const p = pts[idx];
      if (k === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (isShiny && poly.hitFlash <= 0) {
    const gl = 0.72 + 0.28 * Math.sin(tSpin * 6.0 + (poly.id || 0));
    drawShinySparkle(ctx, poly.x + poly.radius * 0.58, poly.y - poly.radius * 0.56, 11 * gl, tSpin * 0.6);
  }
}

function draw4DTesseract(ctx, poly, baseColor) {
  const isShiny = !!poly.shiny;
  const aXW = poly.rotW || 0;
  const aYW = (poly.rotW || 0) * 0.68;
  const aXZ = poly.rotY || 0;
  const aXY = poly.rotX || 0;

  const cXW = Math.cos(aXW), sXW = Math.sin(aXW);
  const cYW = Math.cos(aYW), sYW = Math.sin(aYW);
  const cXZ = Math.cos(aXZ), sXZ = Math.sin(aXZ);
  const cXY = Math.cos(aXY), sXY = Math.sin(aXY);

  // Rotate all 16 vertices in 4D space, project 4D -> 3D -> 2D!
  const pts = TESSERACT_4D.v.map(([vx, vy, vz, vw]) => {
    // 4D XW plane rotation
    const x1 = vx * cXW - vw * sXW;
    const w1 = vx * sXW + vw * cXW;
    // 4D YW plane rotation
    const y2 = vy * cYW - w1 * sYW;
    const w2 = vy * sYW + w1 * cYW;
    // 3D XZ rotation
    const x3 = x1 * cXZ - vz * sXZ;
    const z3 = x1 * sXZ + vz * cXZ;
    // 3D XY rotation
    const x4 = x3 * cXY - y2 * sXY;
    const y4 = x3 * sXY + y2 * cXY;

    // 4D perspective -> 3D
    const s4 = 1.52 / (2.75 - w2);
    const px3 = x4 * s4;
    const py3 = y4 * s4;
    const pz3 = z3 * s4;

    // 3D perspective -> 2D
    const s3 = 2.45 / (3.45 - pz3);
    return {
      x: poly.x + px3 * poly.radius * s3 * 0.88,
      y: poly.y + py3 * poly.radius * s3 * 0.88,
      z: pz3,
      w: w2,
    };
  });

  // Subtle translucent outer hyper-aura ring (crisp flat vector, radiant neon green when Shiny!)
  ctx.save();
  if (isShiny) {
    const pulse = 0.5 + 0.5 * Math.sin(aXW * 3.5 + (poly.id || 0));
    ctx.fillStyle = `rgba(137, 255, 105, ${(0.16 + pulse * 0.12).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(poly.x, poly.y, poly.radius * (1.24 + pulse * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = poly.hitFlash > 0
    ? 'rgba(255, 100, 100, 0.22)'
    : isShiny
    ? 'rgba(74, 222, 128, 0.22)'
    : 'rgba(88, 42, 163, 0.14)';
  ctx.strokeStyle = isShiny ? '#4ade80' : darkenHex(baseColor, 0.42);
  ctx.lineWidth = isShiny ? 3.0 : 2.2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.arc(poly.x, poly.y, poly.radius * 1.06, aXZ, aXZ + Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 1. Translucent depth-sorted 4D hyper-faces so you see the inner cube folding through the outer cube!
  const sortedFaces = TESSERACT_4D.faces.map((f) => ({
    f,
    depth: (pts[f[0]].z + pts[f[1]].z + pts[f[2]].z + pts[f[3]].z) * 0.25,
    wAvg: (pts[f[0]].w + pts[f[1]].w + pts[f[2]].w + pts[f[3]].w) * 0.25,
  })).sort((a, b) => a.depth - b.depth);

  for (const item of sortedFaces) {
    const isInner = item.wAvg > 0.15;
    ctx.fillStyle = poly.hitFlash > 0
      ? 'rgba(255, 110, 110, 0.28)'
      : isShiny
      ? (isInner ? 'rgba(137, 255, 105, 0.30)' : 'rgba(34, 197, 94, 0.22)')
      : isInner
      ? 'rgba(139, 92, 246, 0.22)'
      : 'rgba(59, 32, 118, 0.20)';
    ctx.beginPath();
    item.f.forEach((idx, k) => {
      const p = pts[idx];
      if (k === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
  }

  // 2. Depth-sorted 32 crisp Diep-outlined 4D edges!
  const sortedEdges = TESSERACT_4D.edges.map(([i, j, bit]) => ({
    i, j, bit,
    depth: (pts[i].z + pts[j].z) * 0.5,
    wAvg: (pts[i].w + pts[j].w) * 0.5,
  })).sort((a, b) => a.depth - b.depth);

  ctx.lineCap = 'round';
  const darkOutline = isShiny ? '#0b3b18' : '#1c1036';
  for (const e of sortedEdges) {
    const a = pts[e.i];
    const b = pts[e.j];
    const innerCol = poly.hitFlash > 0
      ? '#ff6464'
      : isShiny
      ? (e.bit === 3 ? '#ecfccb' : e.wAvg > 0 ? '#89ff69' : '#22c55e')
      : e.bit === 3
      ? '#c084fc'     // 4D W-axis connecting struts!
      : e.wAvg > 0
      ? '#38bdf8'     // Front/inner 4D hyper-cell
      : '#6d3cc7';    // Outer/back 4D hyper-cell
    const lw = e.wAvg > 0 ? 3.8 : 2.8;

    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = lw + 3.0;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = innerCol;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  // 3. Crisp vertex joints on all 16 4D corners
  for (const p of pts) {
    const vr = p.w > 0 ? 4.2 : 3.0;
    ctx.fillStyle = isShiny
      ? (p.w > 0 ? '#f7fee7' : '#89ff69')
      : (p.w > 0 ? '#e0f2fe' : '#a855f7');
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, vr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (isShiny && poly.hitFlash <= 0) {
    const gl = 0.78 + 0.22 * Math.sin(aXW * 5.0 + (poly.id || 0));
    drawShinySparkle(ctx, poly.x + poly.radius * 0.72, poly.y - poly.radius * 0.72, 14 * gl, -aXZ * 0.5);
    drawShinySparkle(ctx, poly.x - poly.radius * 0.66, poly.y + poly.radius * 0.64, 9.5 * gl, aXZ * 0.7);
  }
}

export function drawBarrel(ctx, barrel, radius, recoilOffset, barrelColor, strokeColor, lineWidth = 2.8, bloatCharge = 0.55, simpleStarter = false) {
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
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.16);
      ctx.beginPath();
      ctx.rect(len * 0.62, -hw * 1.06, len * 0.24, wid * 1.06);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'rail') {
    if (simpleStarter) {
      // Clean minimalist Diep starter rail rectangle
      ctx.beginPath();
      ctx.rect(0, -hw, len, wid);
      ctx.fill();
      ctx.stroke();
    } else {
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
    }
  } else if (barrel.shape === 'beam') {
    if (simpleStarter) {
      // Clean minimalist Diep tapered barrel for low-tier Artificer
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.92);
      ctx.lineTo(len, -hw * 0.64);
      ctx.lineTo(len, hw * 0.64);
      ctx.lineTo(0, hw * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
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
    }
  } else if (barrel.shape === 'vortex') {
    if (simpleStarter) {
      // Clean single-piece flared funnel for low-tier Graviton
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.68);
      ctx.lineTo(len, -hw * 1.08);
      ctx.lineTo(len, hw * 1.08);
      ctx.lineTo(0, hw * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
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
    }
  } else if (barrel.shape === 'splitter') {
    // Stratagier / Grand Stratagier tactical splitter cannon (clean single-piece silhouette for Tier <= 3!)
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.88);
    ctx.lineTo(len, -hw * 1.04);
    ctx.lineTo(len * 0.86, 0);
    ctx.lineTo(len, hw * 1.04);
    ctx.lineTo(0, hw * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      // Angled splitter stabilizer collar (Tier 4+ evolved detail)
      ctx.fillStyle = darkenHex(barrelColor, 0.20);
      ctx.beginPath();
      ctx.moveTo(len * 0.34, -hw * 0.96);
      ctx.lineTo(len * 0.56, -hw * 0.98);
      ctx.lineTo(len * 0.70, 0);
      ctx.lineTo(len * 0.56, hw * 0.98);
      ctx.lineTo(len * 0.34, hw * 0.96);
      ctx.lineTo(len * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'gate') {
    if (simpleStarter) {
      // Clean single-piece flat-grey forked gate barrel for low-tier Electric Gate
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.76);
      ctx.lineTo(len * 0.48, -hw * 0.76);
      ctx.lineTo(len * 0.48, -hw * 1.02);
      ctx.lineTo(len, -hw * 1.02);
      ctx.lineTo(len, -hw * 0.42);
      ctx.lineTo(len * 0.64, -hw * 0.42);
      ctx.lineTo(len * 0.64, hw * 0.42);
      ctx.lineTo(len, hw * 0.42);
      ctx.lineTo(len, hw * 1.02);
      ctx.lineTo(len * 0.48, hw * 1.02);
      ctx.lineTo(len * 0.48, hw * 0.76);
      ctx.lineTo(0, hw * 0.76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Electric Gate twin-prong conductor cannon: central coil housing + dual outer electric gate prongs
      ctx.beginPath();
      ctx.rect(0, -hw * 0.72, len * 0.74, wid * 0.72);
      ctx.fill();
      ctx.stroke();
      // Upper and lower forked gate conductor prongs
      ctx.fillStyle = darkenHex(barrelColor, 0.14);
      ctx.beginPath();
      ctx.rect(len * 0.42, -hw * 1.04, len * 0.58, wid * 0.30);
      ctx.rect(len * 0.42, hw * 0.44, len * 0.58, wid * 0.30);
      ctx.fill();
      ctx.stroke();
      // Bright cyan capacitor arc bridge between the prongs
      ctx.fillStyle = barrel.accent || '#38bdf8';
      ctx.beginPath();
      ctx.rect(len * 0.54, -hw * 0.36, len * 0.24, wid * 0.36);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'vacuum') {
    // Classic Diep-clean widened suction funnel (single clean flared trapezoid like normal Diep barrels!)
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.62);
    ctx.lineTo(len, -hw * 1.12);
    ctx.lineTo(len, hw * 1.12);
    ctx.lineTo(0, hw * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'stalker') {
    // Authentic Diep Stalker reverse-tapered stealth sniper barrel (wide breech -> sleek narrow muzzle!)
    ctx.beginPath();
    ctx.moveTo(0, -hw * 1.18);
    ctx.lineTo(len, -hw * 0.64);
    ctx.lineTo(len, hw * 0.64);
    ctx.lineTo(0, hw * 1.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'tesla') {
    if (simpleStarter) {
      // Clean single-piece flat-grey stepped coil barrel for low-tier Arc Coil
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.86);
      ctx.lineTo(len * 0.70, -hw * 0.78);
      ctx.lineTo(len, -hw * 0.46);
      ctx.lineTo(len, hw * 0.46);
      ctx.lineTo(len * 0.70, hw * 0.78);
      ctx.lineTo(0, hw * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Stepped electric Tesla coil prong barrel: insulated shaft + dual darker coil rings + glowing cyan emitter tip
      ctx.beginPath();
      ctx.rect(0, -hw * 0.78, len * 0.88, wid * 0.78);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.rect(len * 0.26, -hw * 1.08, len * 0.14, wid * 1.08);
      ctx.rect(len * 0.56, -hw * 1.04, len * 0.14, wid * 1.04);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = barrel.accent || '#67e8f9';
      ctx.beginPath();
      ctx.arc(len * 0.92, 0, hw * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'prism') {
    // Faceted crystalline Prism optical cannon (clean flat-grey silhouette on Tier <= 3; golden crystal on Tier 4+!)
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.74);
    ctx.lineTo(len * 0.78, -hw * 1.02);
    ctx.lineTo(len * 1.02, 0);
    ctx.lineTo(len * 0.78, hw * 1.02);
    ctx.lineTo(0, hw * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = barrel.accent || '#facc15';
      ctx.beginPath();
      ctx.moveTo(len * 0.66, -hw * 0.58);
      ctx.lineTo(len * 1.02, 0);
      ctx.lineTo(len * 0.66, hw * 0.58);
      ctx.lineTo(len * 0.52, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'blade') {
    // Curved boomerang blade chute: sleek wide slot + beveled outer blade-guide rails
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.86);
    ctx.lineTo(len * 0.96, -hw * 1.12);
    ctx.lineTo(len * 0.78, -hw * 0.34);
    ctx.lineTo(len * 0.78, hw * 0.34);
    ctx.lineTo(len * 0.96, hw * 1.12);
    ctx.lineTo(0, hw * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.18);
      ctx.beginPath();
      ctx.rect(len * 0.24, -hw * 0.42, len * 0.42, wid * 0.42);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'snare') {
    // Wide armored mine/decoy bay chute (clean single-piece flat-grey on Tier <= 3; amber cap on Tier 4+!)
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.88);
    ctx.lineTo(len * 0.72, -hw * 1.18);
    ctx.lineTo(len, -hw * 0.92);
    ctx.lineTo(len, hw * 0.92);
    ctx.lineTo(len * 0.72, hw * 1.18);
    ctx.lineTo(0, hw * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = barrel.accent || '#f59e0b';
      ctx.beginPath();
      ctx.rect(len * 0.62, -hw * 0.56, len * 0.24, wid * 0.56);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'tripwire') {
    // Slender stake-launcher rail with glowing amber tip fork
    ctx.beginPath();
    ctx.rect(0, -hw * 0.72, len * 0.84, wid * 0.72);
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = barrel.accent || '#fb923c';
      ctx.beginPath();
      ctx.moveTo(len * 0.82, -hw * 1.12);
      ctx.lineTo(len * 1.04, -hw * 0.44);
      ctx.lineTo(len * 1.04, hw * 0.44);
      ctx.lineTo(len * 0.82, hw * 1.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'exhaust') {
    // Classic Diep-clean wider rear output barrel (fires digested bullets & ejects eaten parts!)
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.96);
    ctx.lineTo(len, -hw * 0.84);
    ctx.lineTo(len, hw * 0.84);
    ctx.lineTo(0, hw * 0.96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'bloat') {
    if (simpleStarter) {
      // Classic minimalist Diep.io starter Bloated barrel: clean single-piece flat-grey chunky flared trapezoid!
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.84);
      ctx.lineTo(len, -hw * 1.08);
      ctx.lineTo(len, hw * 1.08);
      ctx.lineTo(0, hw * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Evolved Tier 4+ Bloated pressurized bladder-flask nozzle: swells past hull + glowing pressure gauge band!
      const bc = Math.max(0, Math.min(1, bloatCharge ?? 0.55));
      const visStart = Math.min(len * 0.54, radius * 0.92);
      const bulgeX = visStart + (len - visStart) * 0.44;
      const neckX = visStart + (len - visStart) * 0.78;
      const belly = hw * (1.20 + bc * 0.18);
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.72);
      ctx.lineTo(visStart, -hw * 0.76);
      ctx.quadraticCurveTo(bulgeX, -belly, neckX, -hw * 0.78);
      ctx.lineTo(len, -hw * 1.06);
      ctx.lineTo(len, hw * 1.06);
      ctx.lineTo(neckX, hw * 0.78);
      ctx.quadraticCurveTo(bulgeX, belly, visStart, hw * 0.76);
      ctx.lineTo(0, hw * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing pressure-gauge chamber band clearly visible on the exposed bulging belly
      const acc = barrel.accent || '#38bdf8';
      const bandW = Math.max(radius * 0.16, (len - visStart) * 0.28);
      const bandX = bulgeX - bandW * 0.52;
      const bandH = belly * 1.38;
      ctx.fillStyle = bc >= 0.92 ? lightenHex(acc, 0.35) : acc;
      ctx.beginPath();
      ctx.roundRect(bandX, -bandH * 0.5, bandW, bandH, Math.max(2, hw * 0.24));
      ctx.fill();
      ctx.stroke();

      // Reinforced neck collar ring just before the flared nozzle lip
      ctx.fillStyle = darkenHex(barrelColor, 0.20);
      ctx.beginPath();
      ctx.rect(neckX - Math.max(2, (len - visStart) * 0.08), -hw * 0.88, Math.max(3, (len - visStart) * 0.13), wid * 0.88);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'shotgun') {
    if (simpleStarter) {
      // Classic minimalist Diep.io starter Shotgun barrel: clean single-piece flat-grey stepped scatter flare!
      const neck = len * 0.68;
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.74);
      ctx.lineTo(neck, -hw * 0.74);
      ctx.lineTo(len, -hw * 1.12);
      ctx.lineTo(len, hw * 1.12);
      ctx.lineTo(neck, hw * 0.74);
      ctx.lineTo(0, hw * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Evolved Tier 4+ Shotgun choke barrel: stepped breech -> colored choke band -> wide flared scatter muzzle!
      const chokeX = len * 0.62;
      const flareStart = len * 0.72;
      ctx.beginPath();
      ctx.moveTo(0, -hw * 0.74);
      ctx.lineTo(chokeX, -hw * 0.74);
      ctx.lineTo(flareStart, -hw * 0.86);
      ctx.lineTo(len, -hw * 1.14);
      ctx.lineTo(len, hw * 1.14);
      ctx.lineTo(flareStart, hw * 0.86);
      ctx.lineTo(chokeX, hw * 0.74);
      ctx.lineTo(0, hw * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp colored choke band + dark steel muzzle reinforcement collar
      const bandW = Math.max(3.2, len * 0.12);
      ctx.fillStyle = barrel.accent || '#fbbf24';
      ctx.beginPath();
      ctx.rect(chokeX - bandW * 0.5, -hw * 0.84, bandW, hw * 1.68);
      ctx.fill();
      ctx.stroke();

      const lipW = Math.max(2.6, len * 0.085);
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.rect(len - lipW, -hw * 1.12, lipW, hw * 2.24);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'rocket') {
    // Rocketeer thruster launcher: sleek breech + flared hexagonal rocket-bell muzzle!
    const bellX = len * 0.68;
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.84);
    ctx.lineTo(bellX, -hw * 0.78);
    ctx.lineTo(len, -hw * 1.14);
    ctx.lineTo(len, hw * 1.14);
    ctx.lineTo(bellX, hw * 0.78);
    ctx.lineTo(0, hw * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      // Rear exhaust vent collar & twin side guide fins
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.rect(len * 0.28, -hw * 0.98, len * 0.16, wid * 0.98);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkenHex(barrelColor, 0.14);
      ctx.beginPath();
      ctx.moveTo(bellX - len * 0.04, -hw * 0.78);
      ctx.lineTo(len * 0.92, -hw * 1.08);
      ctx.lineTo(len * 0.92, -hw * 0.78);
      ctx.closePath();
      ctx.moveTo(bellX - len * 0.04, hw * 0.78);
      ctx.lineTo(len * 0.92, hw * 1.08);
      ctx.lineTo(len * 0.92, hw * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'skimmer') {
    // Skimmer rotary-shell launcher: wide heavy tube + flanking grey side-rotor guide pods!
    ctx.beginPath();
    ctx.rect(0, -hw * 0.92, len * 0.94, wid * 0.92);
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.18);
      ctx.beginPath();
      ctx.rect(len * 0.56, -hw * 1.18, len * 0.42, wid * 0.28);
      ctx.rect(len * 0.56, hw * 0.62, len * 0.42, wid * 0.28);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkenHex(barrelColor, 0.26);
      ctx.beginPath();
      ctx.rect(len * 0.42, -hw * 0.98, len * 0.14, wid * 0.98);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = darkenHex(barrelColor, 0.14);
      ctx.beginPath();
      ctx.rect(len * 0.62, -hw * 1.10, len * 0.34, wid * 0.22);
      ctx.rect(len * 0.62, hw * 0.66, len * 0.34, wid * 0.22);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'glider') {
    // Glider aero-wing launcher: swept delta-wing side shrouds framing central launch rail!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 1.24);
    ctx.lineTo(len * 0.54, -hw * 1.06);
    ctx.lineTo(len, -hw * 0.76);
    ctx.lineTo(len, hw * 0.76);
    ctx.lineTo(len * 0.54, hw * 1.06);
    ctx.lineTo(0, hw * 1.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.18);
      ctx.beginPath();
      ctx.rect(len * 0.18, -hw * 0.56, len * 0.80, wid * 0.56);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'sidewinder') {
    // Sidewinder serpentine launcher: stepped breech + notched directional yaw vanes + tapered muzzle!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.96);
    ctx.lineTo(len * 0.46, -hw * 1.12);
    ctx.lineTo(len * 0.66, -hw * 0.78);
    ctx.lineTo(len, -hw * 0.96);
    ctx.lineTo(len, hw * 0.96);
    ctx.lineTo(len * 0.66, hw * 0.78);
    ctx.lineTo(len * 0.46, hw * 1.12);
    ctx.lineTo(0, hw * 0.96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.moveTo(len * 0.36, -hw * 0.62);
      ctx.lineTo(len * 0.76, 0);
      ctx.lineTo(len * 0.36, hw * 0.62);
      ctx.lineTo(len * 0.50, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'autoshell') {
    // Auto-Sheller turret-carrier cannon: wide shell tube + dorsal mini-turret cup seated on the breech!
    ctx.beginPath();
    ctx.rect(0, -hw * 0.96, len, wid * 0.96);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = darkenHex(barrelColor, 0.20);
    ctx.beginPath();
    ctx.rect(len * 0.74, -hw * 1.04, len * 0.14, wid * 1.04);
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      // Built-in dorsal mini auto-turret ring silhouette
      const tx = len * 0.50;
      const tr = Math.max(3.5, hw * 0.48);
      ctx.fillStyle = darkenHex(barrelColor, 0.10);
      ctx.beginPath();
      ctx.rect(tx, -tr * 0.45, tr * 1.35, tr * 0.90);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = barrelColor;
      ctx.beginPath();
      ctx.arc(tx, 0, tr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'trapshell') {
    // Trap-Launcher hybrid cannon: reinforced heavy launcher neck + wide flared Trapper muzzle lip!
    const neck = len * 0.68;
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.86);
    ctx.lineTo(neck, -hw * 0.86);
    ctx.lineTo(len, -hw * 1.24);
    ctx.lineTo(len, hw * 1.24);
    ctx.lineTo(neck, hw * 0.86);
    ctx.lineTo(0, hw * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.20);
      ctx.beginPath();
      ctx.rect(len * 0.44, -hw * 0.96, len * 0.20, wid * 0.96);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'swarmpod') {
    // Swarm-Pod carrier launcher: heavy split twin-hatch bay chute with angled drone-pod side rails!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.80);
    ctx.lineTo(len * 0.52, -hw * 1.16);
    ctx.lineTo(len, -hw * 1.06);
    ctx.lineTo(len, hw * 1.06);
    ctx.lineTo(len * 0.52, hw * 1.16);
    ctx.lineTo(0, hw * 0.80);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.rect(len * 0.36, -hw * 0.24, len * 0.64, wid * 0.24);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'cluster') {
    // Cluster Mortar cannon: bulged heavy mortar drum + thick steel pressure band + wide beveled bore!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.82);
    ctx.lineTo(len * 0.34, -hw * 1.16);
    ctx.lineTo(len * 0.74, -hw * 1.12);
    ctx.lineTo(len, -hw * 0.94);
    ctx.lineTo(len, hw * 0.94);
    ctx.lineTo(len * 0.74, hw * 1.12);
    ctx.lineTo(len * 0.34, hw * 1.16);
    ctx.lineTo(0, hw * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.rect(len * 0.44, -hw * 1.18, len * 0.18, wid * 1.18);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'ricochet') {
    // Ricochet deflector cannon: faceted twin angled bumper jaws at the muzzle!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.84);
    ctx.lineTo(len * 0.72, -hw * 0.84);
    ctx.lineTo(len, -hw * 1.16);
    ctx.lineTo(len * 0.90, -hw * 0.42);
    ctx.lineTo(len * 0.90, hw * 0.42);
    ctx.lineTo(len, hw * 1.16);
    ctx.lineTo(len * 0.72, hw * 0.84);
    ctx.lineTo(0, hw * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.20);
      ctx.beginPath();
      ctx.rect(len * 0.38, -hw * 0.94, len * 0.14, wid * 0.94);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'caltrop') {
    // Caltrop dispenser: serrated 3-tooth spiked muzzle chute!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.78);
    ctx.lineTo(len * 0.76, -hw * 1.12);
    ctx.lineTo(len, -hw * 0.78);
    ctx.lineTo(len * 0.84, -hw * 0.36);
    ctx.lineTo(len, 0);
    ctx.lineTo(len * 0.84, hw * 0.36);
    ctx.lineTo(len, hw * 0.78);
    ctx.lineTo(len * 0.76, hw * 1.12);
    ctx.lineTo(0, hw * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'decoy') {
    // Decoy/Ambush hooded cowl barrel: sleek reverse-tapered armored hood!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 1.14);
    ctx.lineTo(len * 0.64, -hw * 1.04);
    ctx.lineTo(len, -hw * 0.68);
    ctx.lineTo(len, hw * 0.68);
    ctx.lineTo(len * 0.64, hw * 1.04);
    ctx.lineTo(0, hw * 1.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.20);
      ctx.beginPath();
      ctx.rect(len * 0.46, -hw * 0.74, len * 0.26, wid * 0.74);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'stasis') {
    // Stasis Gate containment emitter: hourglass pinched waist + twin cryo-violet containment rings!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.94);
    ctx.lineTo(len * 0.54, -hw * 0.66);
    ctx.lineTo(len, -hw * 1.08);
    ctx.lineTo(len, hw * 1.08);
    ctx.lineTo(len * 0.54, hw * 0.66);
    ctx.lineTo(0, hw * 0.94);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = barrel.accent || '#a78bfa';
      ctx.beginPath();
      ctx.rect(len * 0.48, -hw * 0.74, len * 0.14, wid * 0.74);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.rect(len * 0.80, -hw * 1.04, len * 0.14, wid * 1.04);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'swarm') {
    // Cruiser/Carrier Swarm bay: sleek sharp narrow trapezoid with recessed launch channel!
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.58);
    ctx.lineTo(len, -hw * 0.96);
    ctx.lineTo(len * 0.90, 0);
    ctx.lineTo(len, hw * 0.96);
    ctx.lineTo(0, hw * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'factory') {
    // Factory/Spawner armored minion foundry bay: stepped square-muzzle hangar with structural ribs!
    const step = len * 0.64;
    ctx.beginPath();
    ctx.moveTo(0, -hw * 0.76);
    ctx.lineTo(step, -hw * 0.76);
    ctx.lineTo(step, -hw * 1.06);
    ctx.lineTo(len, -hw * 1.06);
    ctx.lineTo(len, hw * 1.06);
    ctx.lineTo(step, hw * 1.06);
    ctx.lineTo(step, hw * 0.76);
    ctx.lineTo(0, hw * 0.76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (barrel.shape === 'heavy') {
    // Heavy Destroyer / Annihilator bore: reinforced wide tube + heavy breech jacket & muzzle collar!
    ctx.beginPath();
    ctx.rect(0, -hw, len, wid);
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.18);
      ctx.beginPath();
      ctx.rect(len * 0.14, -hw * 1.08, len * 0.34, wid * 1.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkenHex(barrelColor, 0.24);
      ctx.beginPath();
      ctx.rect(len * 0.84, -hw * 1.06, len * 0.14, wid * 1.06);
      ctx.fill();
      ctx.stroke();
    }
  } else if (barrel.shape === 'gatling') {
    // Rapid-fire Gatling / Vulcan / Streamliner barrel: sleek ribbed cooling jacket with dual rings!
    ctx.beginPath();
    ctx.rect(0, -hw * 0.92, len, wid * 0.92);
    ctx.fill();
    ctx.stroke();
    if (!simpleStarter) {
      ctx.fillStyle = darkenHex(barrelColor, 0.22);
      ctx.beginPath();
      ctx.rect(len * 0.34, -hw * 1.08, len * 0.12, wid * 1.08);
      ctx.rect(len * 0.68, -hw * 1.08, len * 0.12, wid * 1.08);
      ctx.fill();
      ctx.stroke();
    }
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
    stomach = null,
    stomachCap = 12,
    bloatCharge = def?.bloated ? 0.55 : 0,
    bandanaOff = false,
    alpha = 1,
    hitFlash = 0,
    lineWidth = 3,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.max(0.06, Math.min(1, alpha));

  const fillCol = hitFlash > 0.05 ? '#ff5555' : color;
  const bodyStroke = hitFlash > 0.05 ? '#aa2222' : darkenHex(color, 0.28);

  // 0. Toxic radioactive aura behind weird Green-Zone Mutants!
  if (def.isMutant) {
    const pulse = 0.5 + 0.5 * Math.sin(spinAngle * 3.2);
    ctx.save();
    ctx.fillStyle = `rgba(57, 255, 20, ${(0.16 + pulse * 0.12).toFixed(2)})`;
    ctx.strokeStyle = `rgba(132, 204, 22, ${(0.38 + pulse * 0.22).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (1.28 + pulse * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 1. Smasher / Melee / Mythic outer rotating armor hulls (drawn behind body)
  if (def.body === 'pentagon_hull') {
    // Brawler (Lv 20 starter melee): clean 5-sided rotating armor frame
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.24, 5, spinAngle);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'hexagon') {
    // Classic Diep Smasher: 6-sided rotating armor frame
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.24, 6, spinAngle);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'double_hex') {
    // Classic Diep Landmine: twin counter-rotating 12-corner hexagons
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.24, 6, spinAngle);
    ctx.fill();
    drawRegularPoly(ctx, 0, 0, radius * 1.24, 6, -spinAngle * 0.7 + Math.PI / 6);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'mimic_hex') {
    // Mimic (Stealth Bait Apex): notched 6-sided stealth frame with metallic bait-projector nodes
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.25, 6, spinAngle * 0.65);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.75);
    drawRegularPoly(ctx, 0, 0, radius * 1.15, 3, -spinAngle * 0.9);
    ctx.fill();
    ctx.stroke();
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
  } else if (def.body === 'juggernaut_oct') {
    // Juggernaut (T5 Heavy Shield-Plate Melee): heavy octagon + 4 chunky cardinal ramming bumpers
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.26, 8, spinAngle * 0.35);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.85);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(spinAngle * 0.35 + i * (Math.PI / 2));
      ctx.beginPath();
      ctx.rect(radius * 0.88, -radius * 0.34, radius * 0.42, radius * 0.68);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (def.body === 'behemoth_oct') {
    // Behemoth (Lv 125 Seismic Armor Colossus): massive triple-layered octagon + 8 heavy steel bumper plates (no orbiters!)
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.34, 8, spinAngle * 0.32);
    ctx.fill();
    ctx.fillStyle = darkenHex(barrelColor, 0.08);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.85);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(spinAngle * 0.32 + i * (Math.PI / 4));
      ctx.beginPath();
      ctx.moveTo(radius * 0.96, -radius * 0.28);
      ctx.lineTo(radius * 1.38, -radius * 0.18);
      ctx.lineTo(radius * 1.38, radius * 0.18);
      ctx.lineTo(radius * 0.96, radius * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (def.body === 'leviathan_hull') {
    // Leviathan (Lv 125 Ultimate Flail Titan): 12-sided armored ring + counter-rotating octagon core!
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.32, 12, spinAngle * 0.42);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.85);
    drawRegularPoly(ctx, 0, 0, radius * 1.18, 8, -spinAngle * 0.52);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'star') {
    // Classic Diep Spike: 12-spike star
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.32, radius * 0.94, 12, spinAngle);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'sawblade') {
    // Sawblade (T5): hooked asymmetric rotary buzzsaw teeth + metallic collar
    ctx.save();
    ctx.rotate(spinAngle * 2.5);
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    const teeth = 12;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const aTip = a0 + (0.28 / teeth) * Math.PI * 2;
      const aNext = ((i + 1) / teeth) * Math.PI * 2;
      const rIn = radius * 0.98;
      const rOut = radius * 1.36;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.lineTo(Math.cos(aTip) * rOut, Math.sin(aTip) * rOut);
      ctx.lineTo(Math.cos(aNext) * rIn, Math.sin(aNext) * rIn);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.75);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'double_star') {
    // Berserker (T4): counter-rotating twin 10-point razor stars
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.36, radius * 0.96, 10, spinAngle * 2.0);
    ctx.fill();
    ctx.fillStyle = darkenHex(barrelColor, 0.12);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.75);
    drawStarPoly(ctx, 0, 0, radius * 1.22, radius * 0.92, 10, -spinAngle * 1.7 + Math.PI / 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'scythe_star') {
    // Reaper (T5): 6 sweeping curved crescent scythe blades!
    ctx.save();
    ctx.rotate(spinAngle * 2.1);
    ctx.fillStyle = strokeColor;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i / 6) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(radius * 0.78, -radius * 0.24);
      ctx.quadraticCurveTo(radius * 1.48, -radius * 0.56, radius * 1.46, radius * 0.34);
      ctx.quadraticCurveTo(radius * 1.14, -radius * 0.04, radius * 0.78, radius * 0.20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  } else if (def.body === 'triple_saw') {
    // Shredder (Lv 125 Hyper-Sawblade Melee Final, no orbiters!): 16-tooth outer buzzsaw + 8-spike inner metallic crown!
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.44, radius * 1.02, 16, spinAngle * 2.8);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.8);
    drawStarPoly(ctx, 0, 0, radius * 1.32, radius * 0.96, 8, -spinAngle * 2.2 + Math.PI / 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'triangle_ram') {
    // Charger (T3): sleek forward-pointing spearhead ram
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
  } else if (def.body === 'battering_ram') {
    // Battering Ram (T4): heavy blunt armored siege prow + dual iron side cheek guards
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.moveTo(radius * 1.54, -radius * 0.52);
    ctx.lineTo(radius * 1.54, radius * 0.52);
    ctx.lineTo(radius * 0.52, radius * 1.24);
    ctx.lineTo(-radius * 0.98, radius * 1.08);
    ctx.lineTo(-radius * 0.72, 0);
    ctx.lineTo(-radius * 0.98, -radius * 1.08);
    ctx.lineTo(radius * 0.52, -radius * 1.24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.85);
    ctx.beginPath();
    ctx.rect(radius * 0.94, -radius * 0.62, radius * 0.50, radius * 1.24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'dread_ram') {
    // Dread Ram (T5): winged triple-horned dreadnought lance with twin swept side scythes & rear fin!
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.moveTo(radius * 1.78, 0);
    ctx.lineTo(radius * 0.42, -radius * 1.38);
    ctx.lineTo(-radius * 1.18, -radius * 1.24);
    ctx.lineTo(-radius * 0.68, -radius * 0.48);
    ctx.lineTo(-radius * 1.24, 0);
    ctx.lineTo(-radius * 0.68, radius * 0.48);
    ctx.lineTo(-radius * 1.18, radius * 1.24);
    ctx.lineTo(radius * 0.42, radius * 1.38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.8);
    // Twin side ram horns + central steel spike
    ctx.beginPath();
    ctx.moveTo(radius * 1.66, 0);
    ctx.lineTo(radius * 0.46, -radius * 0.46);
    ctx.lineTo(radius * 0.46, radius * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(radius * 1.22, -radius * 0.78);
    ctx.lineTo(radius * 0.22, -radius * 1.26);
    ctx.lineTo(-radius * 0.18, -radius * 0.72);
    ctx.closePath();
    ctx.moveTo(radius * 1.22, radius * 0.78);
    ctx.lineTo(radius * 0.22, radius * 1.26);
    ctx.lineTo(-radius * 0.18, radius * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'phantom_saw') {
    // Phantom Saw (T6 Stealth Scythe): 12-tooth swept outer stealth rotor + counter-rotating 6-blade inner crescent collar
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.40, radius * 0.98, 12, spinAngle * 2.4);
    ctx.fill();
    ctx.fillStyle = darkenHex(barrelColor, 0.14);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    drawStarPoly(ctx, 0, 0, radius * 1.24, radius * 0.88, 6, -spinAngle * 1.9);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'phantom_mimic') {
    // Doppelganger (T7 Final Mimic Ambush): twin counter-rotating 8-point notched stealth hex shells + bait emitter ring
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.32, 8, spinAngle * 0.75);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    drawStarPoly(ctx, 0, 0, radius * 1.26, radius * 0.96, 6, -spinAngle * 1.15);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'siege_ram') {
    // Colossus Prime (T7 Pure Siege Rammer): colossal armored twin-horned fortress siege prow + octagon rear armor
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, -radius * 0.12, 0, radius * 1.30, 8, spinAngle * 0.25);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(radius * 1.90, 0);
    ctx.lineTo(radius * 0.72, -radius * 1.34);
    ctx.lineTo(-radius * 0.56, -radius * 1.22);
    ctx.lineTo(-radius * 0.56, radius * 1.22);
    ctx.lineTo(radius * 0.72, radius * 1.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.82);
    ctx.beginPath();
    ctx.moveTo(radius * 1.76, 0);
    ctx.lineTo(radius * 0.62, -radius * 0.54);
    ctx.lineTo(radius * 0.62, radius * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(radius * 0.48, -radius * 1.18, radius * 0.54, radius * 0.36);
    ctx.rect(radius * 0.48, radius * 0.82, radius * 0.54, radius * 0.36);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'octagon') {
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.20, 8, spinAngle * 0.4);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'giga_mothership') {
    // Humongous 16-tooth counter-rotating boss sawblade armor crown!
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.15, radius * 0.96, 16, -spinAngle * 0.45);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'phantom_reaper_hull') {
    // Mirage Saw (T8 Stealth Buzzsaw): 10-tooth shadow crown + sweeping twin metallic side scythes!
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.32, radius * 1.00, 10, spinAngle * 1.15);
    ctx.fill();
    ctx.rotate(angle);
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(radius * 1.36, sgn * radius * 0.28);
      ctx.quadraticCurveTo(radius * 0.45, sgn * radius * 1.38, -radius * 0.95, sgn * radius * 0.82);
      ctx.quadraticCurveTo(radius * 0.15, sgn * radius * 0.92, radius * 1.36, sgn * radius * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (def.body === 'world_ram_hull') {
    // World Ram (T8 Armored Siege Juggernaut): triple-prong fortress battering wedge + heavy 10-sided rear armor!
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, -radius * 0.14, 0, radius * 1.34, 10, spinAngle * 0.22);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(radius * 2.02, 0);
    ctx.lineTo(radius * 1.18, -radius * 0.62);
    ctx.lineTo(radius * 1.48, -radius * 1.08);
    ctx.lineTo(-radius * 0.45, -radius * 1.24);
    ctx.lineTo(-radius * 0.45, radius * 1.24);
    ctx.lineTo(radius * 1.48, radius * 1.08);
    ctx.lineTo(radius * 1.18, radius * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.8);
    ctx.beginPath();
    ctx.moveTo(radius * 1.84, 0);
    ctx.lineTo(radius * 0.82, -radius * 0.44);
    ctx.lineTo(radius * 0.82, radius * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'specter_saw_hull') {
    // Specter Sawblade (T9 Ambush Shredder): counter-rotating 16-tooth outer saw + 8-point inner notched blade ring!
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.38, radius * 1.04, 16, spinAngle * 1.45);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    drawStarPoly(ctx, 0, 0, radius * 1.24, radius * 0.94, 8, -spinAngle * 1.1);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_twin') {
    // Prism Barrage Megaship: 12-sided armored dreadnought collar
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.14, 12, spinAngle * 0.25);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_sniper') {
    // Omnisight Megaship: 10-point sleek rangefinder crown
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.18, radius * 0.98, 10, -spinAngle * 0.22);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_mg') {
    // Cataclysm Megaship: 12-lobe pressurized blast-crown (expands subtly with bloatCharge!)
    ctx.save();
    const bc = Math.max(0, Math.min(1, bloatCharge || 0));
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * (1.17 + bc * 0.04), radius * 1.00, 12, spinAngle * 0.30);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_flank') {
    // Star Carrier Megaship: 12-point rotating starfighter halo
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.19, radius * 0.96, 12, spinAngle * 0.45);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_artificer') {
    // Celestial Megaship: counter-rotating 12-point arcane star + inner octagon crystal frame
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.22, radius * 0.98, 12, spinAngle * 0.36);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.72);
    drawRegularPoly(ctx, 0, 0, radius * 1.10, 8, -spinAngle * 0.28);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_stratagier') {
    // Architect Megaship: fortified 8-sided tactical bastion collar with 4 diagonal buttresses
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.16, 8, angle + Math.PI / 8);
    ctx.fill();
    ctx.rotate(angle);
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.72);
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.rotate(k * Math.PI * 0.5 + Math.PI * 0.25);
      ctx.beginPath();
      ctx.rect(radius * 0.82, -radius * 0.22, radius * 0.38, radius * 0.44);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (def.body === 'megaship_trickster') {
    // Trickster Megaship: counter-spinning 8-point jester star collar + beveled diamond ring
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.24, radius * 0.96, 8, spinAngle * 0.45);
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.72);
    drawStarPoly(ctx, 0, 0, radius * 1.14, radius * 0.92, 8, -spinAngle * 0.32);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_reflecter') {
    // Reflecter Megaship: 12-point faceted crystal prism crown + mirrored bevel ring
    const accent = def.reflectWall?.color || '#67e8f9';
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.26, radius * 0.99, 12, spinAngle * 0.35);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.70);
    drawStarPoly(ctx, 0, 0, radius * 1.16, radius * 0.95, 12, -spinAngle * 0.25);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_scavenger') {
    // Devourer Megaship: 14-tooth armored crusher-jaw dreadnought crown
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.18, radius * 0.98, 14, -spinAngle * 0.38);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_melee') {
    // Titan Ram Megaship: colossal 16-tooth counter-rotating buzzsaw + massive forward twin-horned siege prow!
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * 1.24, radius * 0.99, 16, spinAngle * 1.25);
    ctx.fill();
    ctx.rotate(angle);
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.moveTo(radius * 1.72, 0);
    ctx.lineTo(radius * 0.88, -radius * 1.08);
    ctx.lineTo(radius * 0.25, -radius * 1.08);
    ctx.lineTo(radius * 0.25, radius * 1.08);
    ctx.lineTo(radius * 0.88, radius * 1.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, lineWidth * 0.78);
    ctx.beginPath();
    ctx.moveTo(radius * 1.56, 0);
    ctx.lineTo(radius * 0.76, -radius * 0.46);
    ctx.lineTo(radius * 0.76, radius * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'bloated_sac') {
    // Plump 10-lobe pressurized bladder cushion ring behind the body
    ctx.save();
    const bc = Math.max(0, Math.min(1, bloatCharge || 0));
    const outerR = radius * (1.13 + bc * 0.05);
    const innerR = radius * 1.01;
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    const lobes = 10;
    for (let i = 0; i < lobes * 2; i++) {
      const a = spinAngle * 0.25 + (i * Math.PI) / lobes;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'bloated_core') {
    // Heavy 8-sided bolted containment armor frame behind pressurized siege hulls
    ctx.save();
    ctx.fillStyle = strokeColor;
    drawRegularPoly(ctx, 0, 0, radius * 1.17, 8, spinAngle * 0.30);
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'neptunus_hull') {
    // Regal 12-point oceanic pressure crown behind Tier 7 Neptunus!
    ctx.save();
    const bc = Math.max(0, Math.min(1, bloatCharge || 0));
    ctx.fillStyle = strokeColor;
    drawStarPoly(ctx, 0, 0, radius * (1.19 + bc * 0.04), radius * 1.01, 12, spinAngle * 0.35);
    ctx.fill();
    ctx.restore();
  }

  // 2. Barrels (oriented to tank aim angle; Tier 1-3 starter classes use clean flat-grey Diep silhouettes!)
  const simpleStarter = typeof def.tier === 'number' && def.tier <= 3;
  ctx.save();
  ctx.rotate(angle);
  for (let i = 0; i < def.barrels.length; i++) {
    const rec = recoilArr ? (recoilArr[i] || 0) * radius * 0.26 : 0;
    drawBarrel(ctx, def.barrels[i], radius, rec, barrelColor, strokeColor, lineWidth, bloatCharge, simpleStarter);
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
  } else if (def.body === 'giga_mothership') {
    // Massive 12-sided Boss Mothership Fortress Hull + inner rotating citadel deck + glowing Smol Hive Reactor!
    drawRegularPoly(ctx, 0, 0, radius * 1.03, 12, angle);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.62, 6, spinAngle * 0.35);
    ctx.fillStyle = darkenHex(fillCol, 0.16);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(2, lineWidth * 0.8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.55);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_twin') {
    drawRegularPoly(ctx, 0, 0, radius * 1.04, 8, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.56, 8, -spinAngle * 0.3);
    ctx.fillStyle = darkenHex(fillCol, 0.16);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#38f2c2';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_sniper') {
    drawRegularPoly(ctx, 0, 0, radius * 1.06, 6, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
    ctx.fillStyle = darkenHex(fillCol, 0.16);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.76);
    ctx.fill();
    ctx.stroke();
    // Diep precision reticle hub
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1.6, lineWidth * 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.moveTo(-radius * 0.42, 0); ctx.lineTo(radius * 0.42, 0);
    ctx.moveTo(0, -radius * 0.42); ctx.lineTo(0, radius * 0.42);
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_mg') {
    const bc = Math.max(0, Math.min(1, bloatCharge || 0));
    const acc = def.bloated?.color || '#38bdf8';
    drawRegularPoly(ctx, 0, 0, radius * 1.04, 10, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = darkenHex(fillCol, 0.18);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.20 + bc * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = bc >= 0.92 ? lightenHex(acc, 0.35) : acc;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_flank') {
    drawRegularPoly(ctx, 0, 0, radius * 1.04, 10, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.58, 5, spinAngle * 0.4);
    ctx.fillStyle = darkenHex(fillCol, 0.16);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.76);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = '#fb923c';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_artificer') {
    drawRegularPoly(ctx, 0, 0, radius * 1.04, 12, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = '#c084fc';
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.75);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#67e8f9';
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_stratagier') {
    drawRegularPoly(ctx, 0, 0, radius * 1.05, 8, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.rotate(angle + Math.PI / 4);
    const s = radius * 0.88;
    ctx.fillStyle = darkenHex(fillCol, 0.16);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.76);
    ctx.beginPath();
    ctx.rect(-s * 0.5, -s * 0.5, s, s);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = '#38f2c2';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_trickster') {
    // Trickster Megaship: 12-sided prismatic hull with counter-rotating diamond core
    drawRegularPoly(ctx, 0, 0, radius * 1.06, 12, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawStarPoly(ctx, 0, 0, radius * 0.64, radius * 0.34, 4, spinAngle * 0.75);
    ctx.fillStyle = darkenHex(fillCol, 0.16);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.76);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.20, 0, Math.PI * 2);
    ctx.fillStyle = '#e879f9';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_reflecter') {
    // Reflecter Megaship: 12-sided crystalline hull + layered spinning 6-point prism star + mirrored white core
    const accent = def.reflectWall?.color || '#67e8f9';
    drawRegularPoly(ctx, 0, 0, radius * 1.06, 12, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.72, 6, -spinAngle * 0.42);
    ctx.fillStyle = darkenHex(fillCol, 0.14);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.76);
    ctx.fill();
    ctx.stroke();
    drawStarPoly(ctx, 0, 0, radius * 0.46, radius * 0.22, 4, spinAngle * 0.9);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'megaship_scavenger') {
    drawRegularPoly(ctx, 0, 0, radius * 1.04, 10, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.58, 6, -spinAngle * 0.4);
    ctx.fillStyle = darkenHex(fillCol, 0.18);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#facc15';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'megaship_melee') {
    drawRegularPoly(ctx, 0, 0, radius * 1.03, 12, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.58, 8, spinAngle * 0.5);
    ctx.fillStyle = darkenHex(fillCol, 0.18);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'admin_cube_core') {
    // Armored beveled square frame + counter-rotating diamond core + radiant center jewel
    ctx.save();
    ctx.rotate(angle);
    const s = radius * 1.88;
    ctx.beginPath();
    ctx.roundRect(-s * 0.5, -s * 0.5, s, s, radius * 0.22);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-spinAngle * 0.65);
    const d = radius * 0.96;
    ctx.fillStyle = darkenHex(fillCol, 0.22);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.beginPath();
    ctx.rect(-d * 0.5, -d * 0.5, d, d);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'admin_star_god') {
    // 8-point crisp radiant star polygon + counter-spinning inner hexagon + solar core
    drawStarPoly(ctx, 0, 0, radius * 1.14, radius * 0.84, 8, spinAngle * 0.45);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.64, 6, -spinAngle * 0.75);
    ctx.fillStyle = darkenHex(fillCol, 0.20);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'admin_prism_crown') {
    // 12-faceted diamond prism hull + inner crystal triangle + bright core
    drawRegularPoly(ctx, 0, 0, radius * 1.08, 12, angle);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.72, 3, angle);
    ctx.fillStyle = lightenHex(fillCol, 0.26);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'admin_void_eye') {
    // Deep cosmic decagon + dark event horizon ring + glowing vertical eye prism
    drawRegularPoly(ctx, 0, 0, radius * 1.07, 10, -spinAngle * 0.35);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.64, 0, Math.PI * 2);
    ctx.fillStyle = '#1e1233';
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.38, radius * 0.20, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f5d0fe';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(radius * 0.08, 0, radius * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = '#6b21a8';
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'admin_saw_titan') {
    // 12-tooth jagged buzzsaw hull + armored octagonal core + metallic cap
    drawStarPoly(ctx, 0, 0, radius * 1.16, radius * 0.86, 12, spinAngle * 1.1);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.68, 8, angle);
    ctx.fillStyle = darkenHex(fillCol, 0.18);
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = barrelColor;
    ctx.strokeStyle = strokeColor;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'admin_omnipotent_hull') {
    // Stage 20 Final Admin Godhead: dual counter-spinning golden 12-star + cosmic octagonal crown + tri-ring core!
    drawStarPoly(ctx, 0, 0, radius * 1.18, radius * 0.90, 12, spinAngle * 0.55);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    drawRegularPoly(ctx, 0, 0, radius * 0.82, 8, -spinAngle * 0.65);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = Math.max(1.8, lineWidth * 0.80);
    ctx.fill();
    ctx.stroke();
    drawRegularPoly(ctx, 0, 0, radius * 0.56, 6, spinAngle * 0.9);
    ctx.fillStyle = '#a855f7';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.30, 0, Math.PI * 2);
    ctx.fillStyle = '#fef9c3';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (def.body === 'neptunus_hull') {
    // Regal 12-faceted crystalline oceanic hull + charge-reactive glowing Trident Core!
    const bc = Math.max(0, Math.min(1, bloatCharge || 0));
    const acc = def.bloated?.color || '#38bdf8';
    drawRegularPoly(ctx, 0, 0, radius * 1.03, 12, angle);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.44 + bc * 0.14), 0, Math.PI * 2);
    ctx.fillStyle = darkenHex(fillCol, 0.16);
    ctx.strokeStyle = bc >= 0.92 ? '#e0f2fe' : acc;
    ctx.lineWidth = Math.max(2, lineWidth * 0.78);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.18 + bc * 0.16), 0, Math.PI * 2);
    ctx.fillStyle = bc >= 0.92 ? '#e0f2fe' : acc;
    ctx.fill();

    // Subtle gleaming oceanic bubble highlight
    ctx.beginPath();
    ctx.arc(-radius * 0.10, -radius * 0.10, radius * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    ctx.restore();
  } else if (def.body === 'octagon' || def.body === 'behemoth_oct') {
    drawRegularPoly(ctx, 0, 0, radius * 1.05, 8, angle);
    ctx.fill();
    ctx.stroke();
    if (def.body === 'behemoth_oct') {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.46, 0, Math.PI * 2);
      ctx.fillStyle = darkenHex(fillCol, 0.18);
      ctx.fill();
      ctx.stroke();
    }
  } else if (def.body === 'mutant_blob') {
    // Organic lumpy asymmetric radioactive mutant hull with pulsing toxic core!
    const lobes = def.mutantLobes && def.mutantLobes.length ? def.mutantLobes : [1.08, 0.86, 1.15, 0.90, 1.12, 0.88, 1.05, 0.92];
    const n = lobes.length;
    ctx.save();
    ctx.rotate(angle);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wobble = 1 + Math.sin(spinAngle * 2.8 + i * 2.1) * 0.055;
      const rr = radius * lobes[i] * wobble;
      pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
    }
    ctx.beginPath();
    const startX = (pts[n - 1].x + pts[0].x) * 0.5;
    const startY = (pts[n - 1].y + pts[0].y) * 0.5;
    ctx.moveTo(startX, startY);
    for (let i = 0; i < n; i++) {
      const next = pts[(i + 1) % n];
      const midX = (pts[i].x + next.x) * 0.5;
      const midY = (pts[i].y + next.y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pulsing dark-acid bio-vein core inside the mutated body
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.42 + 0.06 * Math.sin(spinAngle * 4)), 0, Math.PI * 2);
    ctx.fillStyle = darkenHex(fillCol, 0.24);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (def.body === 'mimic_hex' || def.body === 'phantom_mimic' || def.body === 'phantom_reaper_hull' || def.body === 'specter_saw_hull') {
      ctx.beginPath();
      ctx.arc(0, 0, radius * (def.body === 'specter_saw_hull' ? 0.48 : 0.42), 0, Math.PI * 2);
      ctx.fillStyle = def.body === 'specter_saw_hull' ? '#a78bfa' : barrelColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(1.8, lineWidth * 0.72);
      ctx.fill();
      ctx.stroke();
    } else if (def.body === 'world_ram_hull') {
      drawRegularPoly(ctx, 0, 0, radius * 0.56, 6, angle);
      ctx.fillStyle = darkenHex(fillCol, 0.20);
      ctx.strokeStyle = bodyStroke;
      ctx.lineWidth = Math.max(1.8, lineWidth * 0.72);
      ctx.fill();
      ctx.stroke();
    } else if (def.body === 'bloated_sac') {
      // Expanding pressurized inner liquid sac ring that visually fills with bloatCharge!
      const bc = Math.max(0, Math.min(1, bloatCharge || 0));
      const acc = def.bloated?.color || '#38bdf8';
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.30 + bc * 0.28), 0, Math.PI * 2);
      ctx.fillStyle = bc >= 0.92 ? lightenHex(acc, 0.30) : acc;
      ctx.globalAlpha *= (0.42 + bc * 0.45);
      ctx.fill();
      ctx.strokeStyle = bodyStroke;
      ctx.lineWidth = Math.max(1.6, lineWidth * 0.65);
      ctx.stroke();
      ctx.restore();
    } else if (def.body === 'bloated_core') {
      // Armored pressure chamber core with glowing expanding inner valve!
      const bc = Math.max(0, Math.min(1, bloatCharge || 0));
      const acc = def.bloated?.color || '#38bdf8';
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = darkenHex(fillCol, 0.20);
      ctx.strokeStyle = bodyStroke;
      ctx.lineWidth = Math.max(1.8, lineWidth * 0.72);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.18 + bc * 0.20), 0, Math.PI * 2);
      ctx.fillStyle = bc >= 0.92 ? lightenHex(acc, 0.35) : acc;
      ctx.fill();
      ctx.restore();
    } else if (def.body === 'gojo_hull') {
      // Satoru Gojo (JJK): normal circular Diep tank + black blindfold bandana (comes off during Domain Expansion to show glowing blue Six Eyes!) + bright white spiky hair on top!
      const lw = Math.max(1.5, lineWidth * 0.78);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (!bandanaOff) {
        // 1A. Tied fluttering black bandana ribbon tails trailing cleanly off the left edge
        ctx.fillStyle = '#141824';
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = lw * 0.9;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.92, -radius * 0.14);
        ctx.quadraticCurveTo(-radius * 1.18, -radius * 0.26, -radius * 1.36, -radius * 0.12);
        ctx.lineTo(-radius * 1.24, -radius * 0.01);
        ctx.quadraticCurveTo(-radius * 1.08, -radius * 0.06, -radius * 0.90, -radius * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-radius * 0.92, -radius * 0.02);
        ctx.quadraticCurveTo(-radius * 1.16, radius * 0.06, -radius * 1.32, radius * 0.22);
        ctx.lineTo(-radius * 1.16, radius * 0.22);
        ctx.quadraticCurveTo(-radius * 1.04, radius * 0.10, -radius * 0.88, radius * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 1B. Crisp black blindfold bandana wrapped across the face (clipped neatly to the circular tank!)
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, radius - lineWidth * 0.3), 0, Math.PI * 2);
        ctx.clip();

        ctx.fillStyle = '#151926';
        ctx.beginPath();
        ctx.moveTo(-radius * 1.12, -radius * 0.36);
        ctx.quadraticCurveTo(0, -radius * 0.29, radius * 1.12, -radius * 0.36);
        ctx.lineTo(radius * 1.12, radius * 0.16);
        ctx.quadraticCurveTo(0, radius * 0.23, -radius * 1.12, radius * 0.16);
        ctx.closePath();
        ctx.fill();

        // Subtle dark-slate cloth fold highlight
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = Math.max(1.0, radius * 0.055);
        ctx.beginPath();
        ctx.moveTo(-radius * 0.96, -radius * 0.14);
        ctx.quadraticCurveTo(0, -radius * 0.08, radius * 0.96, -radius * 0.14);
        ctx.stroke();

        // Crisp black bandana rim outlines
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(-radius * 1.08, -radius * 0.36);
        ctx.quadraticCurveTo(0, -radius * 0.29, radius * 1.08, -radius * 0.36);
        ctx.moveTo(-radius * 1.08, radius * 0.16);
        ctx.quadraticCurveTo(0, radius * 0.23, radius * 1.08, radius * 0.16);
        ctx.stroke();
        ctx.restore();
      } else {
        // 1C. Bandana OFF (Domain Expansion: Unlimited Void!) — Piercing Glowing Electric-Blue Six Eyes!
        const gx = Math.cos(angle) * radius * 0.055;
        const gy = Math.sin(angle) * radius * 0.04;
        for (const side of [-1, 1]) {
          const ex = side * radius * 0.35;
          const ey = -radius * 0.04;
          const erx = radius * 0.23;
          const ery = radius * 0.165;

          // Luminous sky-blue Six Eyes aura halo (reads clearly even zoomed out in Unlimited Void!)
          ctx.fillStyle = 'rgba(56, 189, 248, 0.52)';
          ctx.beginPath();
          ctx.ellipse(ex, ey, erx * 1.50, ery * 1.58, 0, 0, Math.PI * 2);
          ctx.fill();

          // White almond eye sclera
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(1.2, lw * 0.72);
          ctx.beginPath();
          ctx.ellipse(ex, ey, erx, ery, side * -0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Clipped glowing Six Eyes electric-blue iris + crystal inner ring + pupil + glint
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(ex, ey, erx * 0.96, ery * 0.94, side * -0.08, 0, Math.PI * 2);
          ctx.clip();

          const ix = ex + gx;
          const iy = ey + gy;
          const ir = radius * 0.145;
          ctx.fillStyle = '#0284c7';
          ctx.beginPath();
          ctx.arc(ix, iy, ir, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(ix, iy, ir * 0.82, 0, Math.PI * 2);
          ctx.fill();

          // Icy luminous Six Eyes crystal ring
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(ix, iy + ir * 0.18, ir * 0.56, 0, Math.PI * 2);
          ctx.fill();

          // Deep blue pupil
          ctx.fillStyle = '#0369a1';
          ctx.beginPath();
          ctx.arc(ix, iy, ir * 0.34, 0, Math.PI * 2);
          ctx.fill();

          // Crisp anime catchlight sparkle
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ix - ir * 0.32, iy - ir * 0.32, ir * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Sharp anime upper lash line + iconic snowy-white Gojo lashes
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(1.5, lw * 0.88);
          ctx.beginPath();
          ctx.moveTo(ex - erx * 1.05, ey - ery * 0.12);
          ctx.quadraticCurveTo(ex, ey - ery * 1.15, ex + erx * 1.05, ey - ery * 0.12);
          ctx.stroke();

          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = Math.max(1.1, lw * 0.60);
          ctx.beginPath();
          ctx.moveTo(ex - erx * 0.85, ey - ery * 1.05);
          ctx.quadraticCurveTo(ex, ey - ery * 1.38, ex + erx * 0.85, ey - ery * 1.05);
          ctx.stroke();
        }
      }

      // 2. Signature Bright-White Spiky Gojo Hair crowning the top of the tank (cleanly covering the entire upper scalp!)
      const hairPath = () => {
        ctx.beginPath();
        ctx.moveTo(-radius * 0.96, -radius * 0.22);
        ctx.lineTo(-radius * 1.18, -radius * 0.56);
        ctx.lineTo(-radius * 0.88, -radius * 0.64);
        ctx.lineTo(-radius * 0.98, -radius * 1.04);
        ctx.lineTo(-radius * 0.56, -radius * 0.96);
        ctx.lineTo(-radius * 0.44, -radius * 1.32);
        ctx.lineTo(-radius * 0.12, -radius * 1.05);
        ctx.lineTo(radius * 0.14, -radius * 1.36);
        ctx.lineTo(radius * 0.34, -radius * 1.04);
        ctx.lineTo(radius * 0.70, -radius * 1.24);
        ctx.lineTo(radius * 0.72, -radius * 0.88);
        ctx.lineTo(radius * 1.06, -radius * 0.94);
        ctx.lineTo(radius * 0.90, -radius * 0.58);
        ctx.lineTo(radius * 1.14, -radius * 0.46);
        ctx.lineTo(radius * 0.96, -radius * 0.20);
        // Jagged stylish bangs sweeping along the forehead / top of bandana
        ctx.lineTo(radius * 0.62, -radius * 0.38);
        ctx.lineTo(radius * 0.44, -radius * 0.22);
        ctx.lineTo(radius * 0.18, -radius * 0.40);
        ctx.lineTo(-radius * 0.04, -radius * 0.20);
        ctx.lineTo(-radius * 0.26, -radius * 0.40);
        ctx.lineTo(-radius * 0.54, -radius * 0.22);
        ctx.lineTo(-radius * 0.72, -radius * 0.38);
        ctx.closePath();
      };

      ctx.fillStyle = '#f8fafc';
      hairPath();
      ctx.fill();

      // Subtle icy-silver inner lock shading for crisp anime volume
      ctx.save();
      hairPath();
      ctx.clip();
      ctx.fillStyle = '#dbeafe';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.94, -radius * 0.20);
      ctx.quadraticCurveTo(0, -radius * 0.60, radius * 0.94, -radius * 0.20);
      ctx.lineTo(radius * 1.0, -radius * 0.12);
      ctx.lineTo(-radius * 1.0, -radius * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Classic Diep vector outline around the spiky white hair!
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lw;
      hairPath();
      ctx.stroke();

      ctx.restore();
    } else if (def.bloated && !(typeof def.tier === 'number' && def.tier <= 3)) {
      // Subtle pressurized core gauge dot on Tier 4+ evolved circular Bloated hulls (starter Bloated stays classic Diep-clean!)
      const bc = Math.max(0, Math.min(1, bloatCharge || 0));
      if (bc > 0.04) {
        const acc = def.bloated.color || '#38bdf8';
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius * (0.16 + bc * 0.26), 0, Math.PI * 2);
        ctx.fillStyle = bc >= 0.92 ? lightenHex(acc, 0.35) : acc;
        ctx.globalAlpha *= (0.28 + bc * 0.45);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // 3C. Crooked glowing mutant eyes on weird Green-Zone Mutants!
  if (def.isMutant && def.mutantEyes && def.mutantEyes.length) {
    ctx.save();
    ctx.rotate(angle);
    for (let ei = 0; ei < def.mutantEyes.length; ei++) {
      const eye = def.mutantEyes[ei];
      const ex = eye.x * radius;
      const ey = eye.y * radius;
      const er = Math.max(2.6, eye.r * radius);
      ctx.fillStyle = '#f7fee7';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = Math.max(1.2, lineWidth * 0.48);
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const lookA = (eye.pupilA || 0) + Math.sin(spinAngle * 2.2 + ei * 1.7) * 0.7;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(ex + Math.cos(lookA) * er * 0.34, ey + Math.sin(lookA) * er * 0.34, er * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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

  const col = colorOverride || def.bodyColor || COLORS.player;
  if (def.smolBossCore) {
    // Iconic Giga Megaship preview: massive central Mothership + 8 orbiting mixed elite little Smol guys!
    const cx = w * 0.5;
    const cy = h * 0.5;
    const bossR = Math.min(w, h) * 0.21;
    const orbitR = Math.min(w, h) * 0.405;
    const escortR = Math.max(3.2, Math.min(w, h) * 0.050);
    const roles = def.smolLittleGuysOnly
      ? ['smol_triplet', 'smol_rail', 'smol_storm', 'smol_annihilator', 'smol_fortress', 'smol_sawblade', 'smol_fighter', 'smol_streamliner']
      : ['smol_spark', 'smol_destroyer', 'smol_trapper', 'smol_spike', 'smol_assassin', 'smol_triplet'];
    const strokeCol = '#555555';

    ctx.save();
    // Subtle golden-cyan boss aura ring
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = Math.max(1.2, w * 0.014);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw the massive central Mothership Boss
    drawTankVector(ctx, {
      def,
      x: cx,
      y: cy,
      radius: bossR,
      angle,
      spinAngle: angle * 1.2,
      color: col,
      barrelColor: '#999999',
      strokeColor: strokeCol,
      recoilArr: null,
      turretAngles: null,
      alpha: 1,
      hitFlash: 0,
      lineWidth: Math.max(1.4, w * 0.017),
    });

    // Draw mixed elite little Smol guys orbiting around it
    for (let i = 0; i < roles.length; i++) {
      const rDef = TANKS[roles[i]] || def;
      const miniDef = {
        body: rDef.smolUnitBody || (rDef.smasher ? 'hexagon' : 'circle'),
        barrels: rDef.barrels || [],
      };
      const a = angle * 0.65 + (i / roles.length) * Math.PI * 2;
      drawTankVector(ctx, {
        def: miniDef,
        x: cx + Math.cos(a) * orbitR,
        y: cy + Math.sin(a) * orbitR,
        radius: escortR,
        angle: a,
        spinAngle: angle * 1.8 + i,
        color: col,
        barrelColor: '#999999',
        strokeColor: strokeCol,
        recoilArr: null,
        turretAngles: null,
        alpha: 1,
        hitFlash: 0,
        lineWidth: Math.max(1.0, w * 0.011),
      });
    }
    ctx.restore();
    return;
  }

  if (def.smol) {
    // Iconic Smol squad preview: translucent blue anchor circle + authentic orbiting mini-tanks (3 normal, 6 Swarm, 9 Micro, 12 Legion!)
    const cx = w * 0.5;
    const cy = h * 0.5;
    const count = Math.min(12, (def.smolBaseCount || 3) * (def.smolCountMult || 1));
    const isLegion = count >= 12;
    const isMicro = count >= 9;
    const isSwarm = count >= 6;
    const anchorR = Math.min(w, h) * (isLegion ? 0.32 : isMicro ? 0.31 : isSwarm ? 0.30 : 0.27);
    const unitR = Math.max(3.2, Math.min(w, h) * (isLegion ? 0.056 : isMicro ? 0.068 : isSwarm ? 0.088 : (def.fovMult >= 1.15 ? 0.114 : 0.125)));
    const orbitR = anchorR * (isLegion ? 1.20 : isMicro ? 1.18 : isSwarm ? 1.15 : 1.08);
    const miniDef = {
      body: def.smolUnitBody || (def.smasher ? 'hexagon' : 'circle'),
      barrels: def.barrels || [],
    };
    const strokeCol = '#555555';
    ctx.save();
    ctx.fillStyle = 'rgba(0, 178, 225, 0.20)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = Math.max(1.5, w * 0.022);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, anchorR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < count; i++) {
      const a = angle * 0.55 + (i / count) * Math.PI * 2;
      const ux = cx + Math.cos(a) * orbitR;
      const uy = cy + Math.sin(a) * orbitR;
      drawTankVector(ctx, {
        def: miniDef,
        x: ux,
        y: uy,
        radius: unitR,
        angle,
        spinAngle: angle * 1.4 + i * 0.6,
        color: col,
        barrelColor: '#999999',
        strokeColor: strokeCol,
        recoilArr: null,
        turretAngles: null,
        alpha: 1,
        hitFlash: 0,
        lineWidth: Math.max(0.95, w * (isLegion ? 0.010 : isMicro ? 0.012 : isSwarm ? 0.014 : 0.018)),
      });
    }
    ctx.restore();
    return;
  }

  // Fit radius nicely even for long Railguns, Orbiting Shields, Auto 12 Orbiting Hitbox Pods, giant Megaships, or Gojo's spiky hair
  let maxReach = def.orbitTurretPods ? 2.85 : def.orbitShields ? 2.45 : def.megaship ? 1.95 : def.gojo ? 1.82 : 1.45;
  for (const br of def.barrels) {
    maxReach = Math.max(maxReach, br.length + Math.abs(br.offsetX || 0) + 0.15);
  }
  const r = Math.min(w, h) * 0.41 / Math.max(1.35, maxReach * 0.56);

  // Subtle Limitless Infinity ring cue on Gojo's preview card!
  if (def.gojo) {
    const ringR = Math.min(w, h) * 0.45;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
    ctx.lineWidth = Math.max(1.6, w * 0.024);
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.52, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (def.orbitShields) {
    ctx.save();
    ctx.fillStyle = col;
    ctx.strokeStyle = darkenHex(col, 0.30);
    ctx.lineWidth = Math.max(1.4, w * 0.022);
    const orbitR = r * 1.95;
    const visShields = Math.min(12, def.orbitShields);
    const sr = Math.max(3.0, r * (visShields >= 10 ? 0.28 : 0.38));
    for (let i = 0; i < visShields; i++) {
      const a = angle * 1.3 + (i / visShields) * Math.PI * 2;
      drawRegularPoly(ctx, w * 0.5 + Math.cos(a) * orbitR, h * 0.5 + Math.sin(a) * orbitR, sr, 6, a);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (def.orbitTurretPods) {
    ctx.save();
    const orbitR = r * 2.15;
    const visPods = Math.min(12, def.orbitTurretPods);
    const pr = Math.max(3.6, r * (visPods >= 10 ? 0.34 : 0.46));
    const lw = Math.max(1.2, w * 0.020);
    for (let i = 0; i < visPods; i++) {
      const a = angle * 0.9 + (i / visPods) * Math.PI * 2;
      const px = w * 0.5 + Math.cos(a) * orbitR;
      const py = h * 0.5 + Math.sin(a) * orbitR;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = col;
      ctx.strokeStyle = darkenHex(col, 0.30);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Mounted cannon turret on orbiting circle
      ctx.rotate(a);
      ctx.fillStyle = '#999999';
      ctx.strokeStyle = '#555555';
      ctx.lineWidth = Math.max(1.0, lw * 0.75);
      ctx.beginPath();
      ctx.rect(0, -pr * 0.34, pr * 1.35, pr * 0.68);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, pr * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Reflecter Preview Radiant Aura Ring (behind preview tank!)
  if (def.reflectAura) {
    const auraCol = def.reflectAura.color || '#67e8f9';
    const auraR = Math.min(w, h) * (def.reflectAura.visualOnly ? 0.36 : 0.45);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    const g = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, auraR);
    g.addColorStop(0, hexToRgba(auraCol, 0.24));
    g.addColorStop(0.65, hexToRgba(auraCol, 0.10));
    g.addColorStop(1, hexToRgba(auraCol, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(auraCol, def.reflectAura.visualOnly ? 0.45 : 0.72);
    ctx.lineWidth = Math.max(1.2, w * 0.018);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, auraR * 0.94, angle * 0.7, angle * 0.7 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  const drawR = def.reflectWall ? r * 0.84 : r;
  drawTankVector(ctx, {
    def,
    x: w * 0.5,
    y: def.shotgun ? h * 0.45 : h * 0.5,
    radius: drawR,
    angle,
    spinAngle: angle * 0.6,
    color: col,
    barrelColor: '#999999',
    strokeColor: '#555555',
    lineWidth: Math.max(1.8, w * 0.032),
  });

  // Reflecter Preview Curved Mirror Wall Arc(s) — unmistakable in upgrade cards & Class Tree!
  if (def.reflectWall && Array.isArray(def.reflectWall.walls)) {
    const wCfg = def.reflectWall;
    const mCol = wCfg.color || '#67e8f9';
    const wallR = Math.min(Math.min(w, h) * 0.41, drawR * 1.92);
    const halfArc = Math.min(Math.PI, (wCfg.arcDeg || 108) * 0.5 * (Math.PI / 180));
    const lwBase = Math.max(2.6, w * 0.044);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.lineCap = 'round';
    for (let wi = 0; wi < wCfg.walls.length; wi++) {
      const a0 = angle + wCfg.walls[wi] - halfArc;
      const a1 = angle + wCfg.walls[wi] + halfArc;
      // Outer aura bloom
      ctx.strokeStyle = hexToRgba(mCol, 0.34);
      ctx.lineWidth = lwBase * 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, wallR, a0, a1);
      ctx.stroke();
      // Dark metallic bevel
      ctx.strokeStyle = darkenHex(mCol, 0.45);
      ctx.lineWidth = lwBase * 1.35;
      ctx.beginPath();
      ctx.arc(0, 0, wallR, a0, a1);
      ctx.stroke();
      // Crystalline mirror core
      ctx.strokeStyle = mCol;
      ctx.lineWidth = lwBase * 0.82;
      ctx.beginPath();
      ctx.arc(0, 0, wallR, a0, a1);
      ctx.stroke();
      // Bright specular glint
      const midA = (a0 + a1) * 0.5;
      const glintSpan = Math.min(0.32, halfArc * 0.45);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.0, lwBase * 0.34);
      ctx.beginPath();
      ctx.arc(0, 0, wallR, midA - glintSpan, midA + glintSpan);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Compact mini Shotgun charge circle tucked neatly underneath the preview tank!
  if (def.shotgun) {
    const dialR = Math.max(4.5, Math.min(w, h) * 0.088);
    const dcx = w * 0.5;
    const dcy = h - dialR - Math.max(3.5, h * 0.055);
    const acc = def.shotgun.ringColor || '#fbbf24';
    ctx.save();
    ctx.fillStyle = 'rgba(34, 39, 49, 0.74)';
    ctx.beginPath();
    ctx.arc(dcx, dcy, dialR + 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1.8, dialR * 0.34);
    ctx.beginPath();
    ctx.arc(dcx, dcy, dialR * 0.76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(dcx, dcy, dialR * 0.76, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  // Mimic preview badge: subtle floating fake XP cannon icon above the stealth Smasher hull!
  if (def.mimicCannon) {
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5 - r * 0.35);
    ctx.rotate(angle * 0.45);
    ctx.fillStyle = '#b4b4b4';
    ctx.strokeStyle = '#555555';
    ctx.lineWidth = Math.max(1.4, w * 0.022);
    ctx.beginPath();
    ctx.rect(-r * 0.52, -r * 0.24, r * 1.04, r * 0.48);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// Single shared offscreen canvas + LRU cache so the Class Tree & Admin Panel NEVER allocate 400+ live <canvas> elements!
let _sharedPreviewCanvas = null;
let _previewMime = null;
const _previewDataCache = new Map();

export function getTankPreviewDataURL(tankId, size = 76, colorOverride = null) {
  const key = `${tankId}|${size}|${colorOverride || ''}`;
  const hit = _previewDataCache.get(key);
  if (hit) return hit;

  if (!_sharedPreviewCanvas) {
    _sharedPreviewCanvas = document.createElement('canvas');
  }
  if (_sharedPreviewCanvas.width !== size || _sharedPreviewCanvas.height !== size) {
    _sharedPreviewCanvas.width = size;
    _sharedPreviewCanvas.height = size;
  }
  renderTankPreview(_sharedPreviewCanvas, tankId, -0.55, colorOverride);
  if (_previewMime === null) {
    const testUrl = _sharedPreviewCanvas.toDataURL('image/webp', 0.90);
    _previewMime = testUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/png';
    if (_previewMime === 'image/webp') {
      _previewDataCache.set(key, testUrl);
      return testUrl;
    }
  }
  const url = _previewMime === 'image/webp'
    ? _sharedPreviewCanvas.toDataURL('image/webp', 0.90)
    : _sharedPreviewCanvas.toDataURL('image/png');
  // Cap cache gently so memory stays tiny even across hundreds of custom colors
  if (_previewDataCache.size > 1200) {
    const firstKey = _previewDataCache.keys().next().value;
    if (firstKey !== undefined) _previewDataCache.delete(firstKey);
  }
  _previewDataCache.set(key, url);
  return url;
}

export class ArenaRenderer {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.miniCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this._miniLogical = 160;
    this._miniDpr = 2;
    this._miniStaticCanvas = null;
    this._miniStaticKey = '';
    if (this.miniCanvas) {
      const phys = this._miniLogical * this._miniDpr;
      if (this.miniCanvas.width !== phys || this.miniCanvas.height !== phys) {
        this.miniCanvas.width = phys;
        this.miniCanvas.height = phys;
      }
    }
    this.themeName = 'classic';
    this.lastMiniTime = -1;
    this.cosmetics = null;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    // Camera transform (defensively sanitized so NaN can never blank or lock the canvas)
    const cam = engine.camera;
    const zoom = (Number.isFinite(cam.zoom) && cam.zoom > 0.05) ? cam.zoom : 0.85;
    const camX = Number.isFinite(cam.x) ? cam.x : (engine.arenaW * 0.5);
    const camY = Number.isFinite(cam.y) ? cam.y : (engine.arenaH * 0.5);
    if (!Number.isFinite(cam.x)) cam.x = camX;
    if (!Number.isFinite(cam.y)) cam.y = camY;
    if (!Number.isFinite(cam.zoom) || cam.zoom <= 0.05) cam.zoom = zoom;
    const halfW = W / (2 * zoom);
    const halfH = H / (2 * zoom);
    const minX = camX - halfW - 140;
    const maxX = camX + halfW + 140;
    const minY = camY - halfH - 140;
    const maxY = camY + halfH + 140;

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

    // Subtle Pentagon Nest (or Giant Map's 4 Purple Sanctuaries + Green Radioactive Core!)
    if (engine.mode?.giant && engine.purpleZones && engine.purpleZones.length) {
      for (let i = 0; i < engine.purpleZones.length; i++) {
        const pz = engine.purpleZones[i];
        if (pz.x + pz.r < minX || pz.x - pz.r > maxX || pz.y + pz.r < minY || pz.y - pz.r > maxY) continue;
        ctx.save();
        ctx.fillStyle = this.themeName === 'dark' ? 'rgba(147, 51, 234, 0.16)' : 'rgba(139, 92, 246, 0.15)';
        ctx.beginPath();
        ctx.arc(pz.x, pz.y, pz.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.36)';
        ctx.lineWidth = 6;
        ctx.setLineDash([36, 22]);
        ctx.beginPath();
        ctx.arc(pz.x, pz.y, pz.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (engine.radioactiveZone) {
        const rz = engine.radioactiveZone;
        if (rz.x + rz.r >= minX && rz.x - rz.r <= maxX && rz.y + rz.r >= minY && rz.y - rz.r <= maxY) {
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 2.2);
          ctx.save();
          ctx.fillStyle = this.themeName === 'dark' ? 'rgba(34, 197, 94, 0.17)' : 'rgba(57, 255, 20, 0.14)';
          ctx.beginPath();
          ctx.arc(rz.x, rz.y, rz.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = this.themeName === 'dark' ? 'rgba(74, 222, 128, 0.12)' : 'rgba(34, 197, 94, 0.11)';
          ctx.beginPath();
          ctx.arc(rz.x, rz.y, rz.r * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(34, 197, 94, ${(0.38 + pulse * 0.18).toFixed(2)})`;
          ctx.lineWidth = 7;
          ctx.setLineDash([42, 22]);
          ctx.beginPath();
          ctx.arc(rz.x, rz.y, rz.r, nowSec * 0.05, nowSec * 0.05 + Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(132, 204, 22, 0.32)';
          ctx.lineWidth = 4;
          ctx.setLineDash([24, 18]);
          ctx.beginPath();
          ctx.arc(rz.x, rz.y, rz.r * 0.52, -nowSec * 0.08, -nowSec * 0.08 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    } else {
      const nestR = Math.min(engine.arenaW, engine.arenaH) * 0.12;
      ctx.fillStyle = theme.nestTint;
      ctx.beginPath();
      ctx.arc(engine.arenaW * 0.5, engine.arenaH * 0.5, nestR, 0, Math.PI * 2);
      ctx.fill();
    }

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

    // 4A. Active Random Arena Event Zone Marker (Pentagon Surge, Shiny Rain, 4D Tesseract Rift)
    if (engine.activeEvent && engine.activeEvent.id !== 'rogue_megaship') {
      const ev = engine.activeEvent;
      if (ev.zoneX + ev.zoneR >= minX && ev.zoneX - ev.zoneR <= maxX && ev.zoneY + ev.zoneR >= minY && ev.zoneY - ev.zoneR <= maxY) {
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.4);
        ctx.save();
        ctx.fillStyle = ev.color + '14';
        ctx.beginPath();
        ctx.arc(ev.zoneX, ev.zoneY, ev.zoneR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ev.color;
        ctx.globalAlpha = 0.52 + pulse * 0.28;
        ctx.lineWidth = 4.2;
        ctx.setLineDash([28, 18]);
        ctx.beginPath();
        ctx.arc(ev.zoneX, ev.zoneY, ev.zoneR, nowSec * 0.16, nowSec * 0.16 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 4A2. Linked Teleporter Portals (Diep mechanical steel rings + color-paired aperture!)
    if (engine.portals && engine.portals.length) {
      for (let i = 0; i < engine.portals.length; i++) {
        const pt = engine.portals[i];
        if (pt.x + pt.radius + 20 < minX || pt.x - pt.radius - 20 > maxX || pt.y + pt.radius + 20 < minY || pt.y - pt.radius - 20 > maxY) continue;
        const pulse = pt.pulse || 0;
        const r = pt.radius * (1 + pulse * 0.14);
        ctx.save();
        ctx.translate(pt.x, pt.y);

        // Inner soft vortex aperture
        ctx.fillStyle = pt.color + '2e';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
        ctx.fill();

        // Rotating inner pair-colored dashed energy ring
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4.5;
        ctx.setLineDash([18, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.66, nowSec * 1.4, nowSec * 1.4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Outer Diep #999999 grey mechanical steel collar with 6 radial clamp blocks
        ctx.strokeStyle = theme.stroke;
        ctx.fillStyle = theme.barrel;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.arc(0, 0, r * 0.80, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.80, 0, Math.PI * 2);
        ctx.stroke();

        // 6 outer grey stabilizer lugs
        const lugRot = nowSec * 0.35 * (pt.slot === 0 ? 1 : -1);
        for (let k = 0; k < 6; k++) {
          const a = lugRot + (k / 6) * Math.PI * 2;
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = pt.color;
          ctx.strokeStyle = theme.stroke;
          ctx.lineWidth = 2.4;
          ctx.fillRect(r * 0.76, -5, r * 0.30, 10);
          ctx.strokeRect(r * 0.76, -5, r * 0.30, 10);
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 4A4. Destructible Asteroid Walls (chunky faceted grey Diep rock blocks with progressive cracks!)
    if (engine.asteroids && engine.asteroids.length) {
      for (let i = 0; i < engine.asteroids.length; i++) {
        const ast = engine.asteroids[i];
        if (ast.hp <= 0) continue;
        if (ast.x + ast.radius + 20 < minX || ast.x - ast.radius - 20 > maxX || ast.y + ast.radius + 20 < minY || ast.y - ast.radius - 20 > maxY) continue;
        const hpRatio = Math.max(0, Math.min(1, ast.hp / ast.maxHp));
        ctx.save();
        ctx.translate(ast.x, ast.y);
        ctx.rotate(ast.rot);
        ctx.lineJoin = 'round';

        const baseRock = ast.hitFlash > 0 ? '#fca5a5' : (this.themeName === 'dark' ? '#5c6472' : '#8e96a2');
        ctx.fillStyle = baseRock;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        for (let k = 0; k < ast.verts.length; k++) {
          const v = ast.verts[k];
          const px = Math.cos(v.a) * v.r;
          const py = Math.sin(v.a) * v.r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // Crisp inner bevel plate for classic Diep rock weight
        ctx.fillStyle = darkenHex(baseRock, 0.14);
        ctx.beginPath();
        for (let k = 0; k < ast.verts.length; k++) {
          const v = ast.verts[k];
          const px = Math.cos(v.a) * v.r * 0.62;
          const py = Math.sin(v.a) * v.r * 0.62;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // Re-stroke outer edge crisp
        ctx.beginPath();
        for (let k = 0; k < ast.verts.length; k++) {
          const v = ast.verts[k];
          const px = Math.cos(v.a) * v.r;
          const py = Math.sin(v.a) * v.r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        // Progressive structural crack lines as the asteroid breaks down!
        if (hpRatio < 0.85) {
          ctx.strokeStyle = darkenHex(baseRock, 0.48);
          ctx.lineWidth = 2.6;
          const cracks = hpRatio < 0.30 ? 4 : hpRatio < 0.58 ? 3 : 2;
          for (let c = 0; c < cracks; c++) {
            const v = ast.verts[(c * 2) % ast.verts.length];
            const ex = Math.cos(v.a) * v.r * 0.92;
            const ey = Math.sin(v.a) * v.r * 0.92;
            const mx = Math.cos(v.a + 0.18) * v.r * 0.42;
            const my = Math.sin(v.a + 0.18) * v.r * 0.42;
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(mx, my);
            ctx.lineTo(0, 0);
            ctx.stroke();
          }
        }
        ctx.restore();

        if (hpRatio < 0.995) {
          this.drawHealthBar(ctx, ast.x, ast.y + ast.radius + 10, Math.max(46, ast.radius * 1.45), hpRatio);
        }
      }
    }

    // 4B. Gojo Domain Expansion: Unlimited Void — giant starry cosmic void dome!
    for (let ti = 0; ti < engine.tanks.length; ti++) {
      const gt = engine.tanks[ti];
      if (!gt.alive || !gt.gojoDomainActive || !((gt.gojoDomainRadius || 0) > 12)) continue;
      const domR = gt.gojoDomainRadius;
      if (gt.x + domR < minX || gt.x - domR > maxX || gt.y + domR < minY || gt.y - domR > maxY) continue;

      ctx.save();
      // Deep cosmic void radial fill (pitch-black center -> midnight indigo -> starry event horizon)
      const grad = ctx.createRadialGradient(gt.x, gt.y, gt.radius * 0.5, gt.x, gt.y, domR);
      grad.addColorStop(0, 'rgba(3, 6, 20, 0.90)');
      grad.addColorStop(0.58, 'rgba(7, 11, 30, 0.86)');
      grad.addColorStop(0.90, 'rgba(14, 24, 56, 0.80)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.42)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gt.x, gt.y, domR, 0, Math.PI * 2);
      ctx.fill();

      // Clipped starry space, luminous spatial rings & cosmic sparkles
      ctx.save();
      ctx.beginPath();
      ctx.arc(gt.x, gt.y, domR, 0, Math.PI * 2);
      ctx.clip();

      // Subtle concentric rotating white-cyan spatial horizon arcs
      const rings = [0.22, 0.46, 0.72, 0.92];
      for (let ri = 0; ri < rings.length; ri++) {
        const rr = domR * rings[ri];
        const rot = nowSec * (ri % 2 === 0 ? 0.24 : -0.18) + ri * 1.4;
        ctx.strokeStyle = ri === 0 ? 'rgba(224, 242, 254, 0.28)' : (ri === 2 ? 'rgba(168, 85, 247, 0.24)' : 'rgba(56, 189, 248, 0.22)');
        ctx.lineWidth = ri === 3 ? 3.2 : 2.0;
        ctx.setLineDash([42, 26, 12, 22]);
        ctx.beginPath();
        ctx.arc(gt.x, gt.y, rr, rot, rot + Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Deterministic twinkling cosmic starfield inside Unlimited Void (zero GC!)
      const starCount = 68;
      for (let si = 0; si < starCount; si++) {
        const sAng = si * 2.3999632 + nowSec * (0.035 + (si % 5) * 0.009) * (si % 2 === 0 ? 1 : -1);
        const sDist = Math.sqrt((si + 0.5) / starCount) * domR * 0.96;
        const sx = gt.x + Math.cos(sAng) * sDist;
        const sy = gt.y + Math.sin(sAng) * sDist;
        const tw = 0.45 + 0.55 * Math.sin(nowSec * (2.6 + (si % 7) * 0.6) + si * 1.9);
        const sr = 1.6 + (si % 4) * 1.05;
        ctx.globalAlpha = 0.35 + tw * 0.60;
        ctx.fillStyle = si % 5 === 0 ? '#c084fc' : (si % 3 === 0 ? '#7dd3fc' : '#f8fafc');
        if (si % 6 === 0) {
          // 4-point cosmic diamond star sparkle
          const sp = sr * (1.8 + tw * 0.7);
          ctx.beginPath();
          ctx.moveTo(sx, sy - sp);
          ctx.lineTo(sx + sr * 0.45, sy - sr * 0.45);
          ctx.lineTo(sx + sp, sy);
          ctx.lineTo(sx + sr * 0.45, sy + sr * 0.45);
          ctx.lineTo(sx, sy + sp);
          ctx.lineTo(sx - sr * 0.45, sy + sr * 0.45);
          ctx.lineTo(sx - sp, sy);
          ctx.lineTo(sx - sr * 0.45, sy - sr * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Luminous infinite white-hole glare halo around Gojo at the center of Unlimited Void
      const corePulse = 0.5 + 0.5 * Math.sin(nowSec * 4.2);
      ctx.globalAlpha = 0.32 + corePulse * 0.14;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(gt.x, gt.y, gt.radius * 2.3 + corePulse * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Blazing white-cyan event-horizon border rim
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.90)';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(gt.x, gt.y, domR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(gt.x, gt.y, domR + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Polygons (Squares, Triangles, Pentagons, Hexagons, Alpha Pentagons, Crashers, Shinies, Rare 3D & Ultra-Rare 4D Shapes!)
    ctx.lineJoin = 'round';
    for (const poly of engine.polygons) {
      if (poly.x < minX || poly.x > maxX || poly.y < minY || poly.y > maxY) continue;
      const pAlpha = poly.alpha ?? 1;
      if (pAlpha <= 0.01) continue;
      const fill = poly.hitFlash > 0 ? '#ff6464' : poly.color;

      ctx.save();
      if (pAlpha < 0.999) ctx.globalAlpha = pAlpha;
      if (poly.dim === 4) {
        draw4DTesseract(ctx, poly, poly.color);
      } else if (poly.dim === 3) {
        draw3DPolygon(ctx, poly, poly.color);
      } else if (poly.radioactive) {
        const drawR = pAlpha < 0.999 ? poly.radius * (0.84 + 0.16 * pAlpha) : poly.radius;
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 4.5 + poly.id);
        const strokeCol = darkenHex(fill, 0.36);

        // Soft glowing radioactive aura halo
        ctx.save();
        ctx.globalAlpha = pAlpha * (0.20 + pulse * 0.14);
        ctx.fillStyle = '#39ff14';
        ctx.beginPath();
        ctx.arc(poly.x, poly.y, drawR * (1.26 + pulse * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(poly.x, poly.y);
        ctx.rotate(poly.angle);
        ctx.fillStyle = fill;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = poly.radius > 60 ? 4.4 : 3.0;

        if (poly.radKind === 'crystal') {
          // Sharp elongated 4-point Radioactive Crystal diamond + bright inner facet
          ctx.beginPath();
          ctx.moveTo(drawR * 1.28, 0);
          ctx.lineTo(0, drawR * 0.72);
          ctx.lineTo(-drawR * 1.28, 0);
          ctx.lineTo(0, -drawR * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#bbf7d0';
          ctx.beginPath();
          ctx.moveTo(drawR * 0.62, 0);
          ctx.lineTo(0, drawR * 0.30);
          ctx.lineTo(-drawR * 0.62, 0);
          ctx.lineTo(0, -drawR * 0.30);
          ctx.closePath();
          ctx.fill();
        } else if (poly.radKind === 'isotope') {
          // 8-sided glowing Isotope + rotating electron ring with 3 orbiting pips
          drawRegularPoly(ctx, 0, 0, drawR, 8, 0);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#14532d';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#bef264';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.20, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(190, 242, 100, 0.72)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 1.26, 0, Math.PI * 2);
          ctx.stroke();
          for (let k = 0; k < 3; k++) {
            const ea = nowSec * 2.4 + (k / 3) * Math.PI * 2;
            ctx.fillStyle = '#d9f99d';
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(Math.cos(ea) * drawR * 1.26, Math.sin(ea) * drawR * 1.26, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (poly.radKind === 'core') {
          // Colossal 10-sided Alpha Reactor Core with segmented radiation trefoil & 4 orbiting electrons!
          drawRegularPoly(ctx, 0, 0, drawR, 10, 0);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#14532d';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.60, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 3 iconic radioactive hazard blades inside core
          ctx.fillStyle = '#bef264';
          for (let k = 0; k < 3; k++) {
            const a0 = -nowSec * 0.8 + (k / 3) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, drawR * 0.50, a0, a0 + Math.PI / 3);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = '#14532d';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.19, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ecfccb';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.11, 0, Math.PI * 2);
          ctx.fill();
          for (let k = 0; k < 4; k++) {
            const ea = nowSec * 1.6 + (k / 4) * Math.PI * 2;
            ctx.fillStyle = '#39ff14';
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(Math.cos(ea) * drawR * 1.22, Math.sin(ea) * drawR * 1.22, 8.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (poly.radKind === 'drone') {
          // Aggressive toxic-green Mutant Rad-Crasher with sharp inner core
          drawRegularPoly(ctx, 0, 0, drawR, 3, 0);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#d9f99d';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.28, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Radioactive Cell (6-sided glowing hex cell with inner nucleus ring)
          drawRegularPoly(ctx, 0, 0, drawR, 6, 0);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#166534';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.44, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#bef264';
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        const drawR = pAlpha < 0.999 ? poly.radius * (0.84 + 0.16 * pAlpha) : poly.radius;
        // Fast flat vector halo for Shiny Green shapes (avoids expensive Canvas2D shadowBlur pass!)
        if (poly.shiny) {
          const haloPulse = 0.5 + 0.5 * Math.sin(nowSec * 5 + poly.id);
          ctx.save();
          ctx.globalAlpha = pAlpha * (0.24 + haloPulse * 0.16);
          ctx.fillStyle = '#89ff69';
          drawRegularPoly(ctx, poly.x, poly.y, drawR + 6 + haloPulse * 3, poly.sides, poly.angle);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = fill;
        ctx.strokeStyle = darkenHex(fill, 0.28);
        ctx.lineWidth = poly.radius > 60 ? 4.5 : 3;
        drawRegularPoly(ctx, poly.x, poly.y, drawR, poly.sides, poly.angle);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      if (poly.hp < poly.maxHp && poly.hp > 0 && pAlpha >= 0.4) {
        const barOff = poly.dim >= 3 ? poly.radius + 18 : poly.radius + 9;
        this.drawHealthBar(ctx, poly.x, poly.y + barOff, Math.max(28, poly.radius * 1.45), poly.hp / poly.maxHp);
      }
    }

    // 5B. Broken XP Shards & Launched Tank Cannons (value-scaled lifetimes + animated lighter highlights)
    if (engine.shards && engine.shards.length) {
      for (const sh of engine.shards) {
        if (sh.x < minX || sh.x > maxX || sh.y < minY || sh.y > maxY) continue;

        const isCannon = sh.kind === 'cannon';
        const maxLife = Math.max(2, sh.maxLife || 5);
        const fadeWin = Math.min(maxLife * 0.34, isCannon ? 2.8 : 2.0);
        const blinkWin = Math.min(maxLife * 0.18, isCannon ? 1.3 : 0.95);
        let alpha = 1;
        if (sh.life < fadeWin) {
          const fade = Math.max(0, Math.min(1, sh.life / fadeWin));
          alpha = sh.life < blinkWin ? fade * (0.55 + 0.45 * Math.sin(nowSec * 16 + sh.id)) : fade;
        }
        if (alpha <= 0.02) continue;

        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.8 + sh.phase);
        const sweep = Math.sin(nowSec * 2.1 + sh.phase * 1.7);

        if (isCannon) {
          // Detached tumbling Diep tank cannon (or Smasher armor plate) in exact original cannon colors — NO red!
          const len = sh.cannonLen || 34;
          const wid = sh.cannonWid || 16;
          const hl = len * 0.5;
          const hw = wid * 0.5;
          const rawMetal = sh.barrelColor || theme.barrel;
          const baseMetal = lightenHex(rawMetal, 0.08 + pulse * 0.12);
          const plateMetal = lightenHex(darkenHex(rawMetal, 0.32), 0.08 + pulse * 0.10);
          const darkMetal = darkenHex(rawMetal, 0.22);
          const haloCol = lightenHex(rawMetal, 0.62);
          const strokeCol = theme.stroke;

          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.angle);
          ctx.lineJoin = 'round';

          const traceCannon = () => {
            ctx.beginPath();
            if (sh.cannonShape === 'plate') {
              ctx.moveTo(hl, 0);
              ctx.lineTo(hl * 0.2, -hw);
              ctx.lineTo(-hl, -hw * 0.85);
              ctx.lineTo(-hl * 0.72, 0);
              ctx.lineTo(-hl, hw * 0.85);
              ctx.lineTo(hl * 0.2, hw);
            } else if (sh.cannonShape === 'vacuum') {
              ctx.moveTo(-hl, -hw * 0.62);
              ctx.lineTo(hl, -hw * 1.12);
              ctx.lineTo(hl, hw * 1.12);
              ctx.lineTo(-hl, hw * 0.62);
            } else if (sh.cannonShape === 'exhaust') {
              ctx.moveTo(-hl, -hw * 0.96);
              ctx.lineTo(hl, -hw * 0.84);
              ctx.lineTo(hl, hw * 0.84);
              ctx.lineTo(-hl, hw * 0.96);
            } else if (sh.cannonShape === 'splitter') {
              ctx.moveTo(-hl, -hw * 0.88);
              ctx.lineTo(hl, -hw * 1.04);
              ctx.lineTo(hl - len * 0.14, 0);
              ctx.lineTo(hl, hw * 1.04);
              ctx.lineTo(-hl, hw * 0.88);
            } else if (sh.cannonShape === 'trap' || sh.cannonShape === 'drone' || sh.cannonShape === 'vortex') {
              ctx.moveTo(-hl, -hw * 0.7);
              ctx.lineTo(hl, -hw * 1.06);
              ctx.lineTo(hl, hw * 1.06);
              ctx.lineTo(-hl, hw * 0.7);
            } else if (sh.cannonShape === 'trapper') {
              ctx.moveTo(-hl, -hw * 0.62);
              ctx.lineTo(hl * 0.42, -hw * 0.62);
              ctx.lineTo(hl, -hw * 1.1);
              ctx.lineTo(hl, hw * 1.1);
              ctx.lineTo(hl * 0.42, hw * 0.62);
              ctx.lineTo(-hl, hw * 0.62);
            } else {
              ctx.rect(-hl, -hw, len, wid);
            }
            ctx.closePath();
          };

          // 1. Subtle neutral silver animated highlight halo so collectible cannons read cleanly without any red tint
          ctx.globalAlpha = alpha * (0.28 + pulse * 0.24);
          ctx.strokeStyle = haloCol;
          ctx.lineWidth = 4.6 + pulse * 2.6;
          traceCannon();
          ctx.stroke();

          // 2. Original metallic cannon body (or dark-grey armor plate for barrel-less Smashers)
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sh.cannonShape === 'plate' ? plateMetal : baseMetal;
          traceCannon();
          ctx.fill();

          // 3. Matching original barrel accent/collar details + subtle animated metallic sheen
          ctx.save();
          traceCannon();
          ctx.clip();
          if (sh.cannonShape === 'splitter') {
            ctx.fillStyle = darkMetal;
            ctx.fillRect(-hl + len * 0.36, -hw, len * 0.22, wid);
          } else if (sh.cannonShape === 'gate') {
            ctx.fillStyle = darkMetal;
            ctx.fillRect(-hl + len * 0.42, -hw, len * 0.58, wid * 0.28);
            ctx.fillRect(-hl + len * 0.42, hw - wid * 0.28, len * 0.58, wid * 0.28);
            ctx.fillStyle = sh.accent || '#38bdf8';
            ctx.fillRect(-hl + len * 0.54, -hw * 0.34, len * 0.24, wid * 0.34);
          } else if (sh.cannonShape !== 'plate') {
            // Subtle darker steel breech collar matching standard Diep cannon metal (no red!)
            ctx.fillStyle = darkMetal;
            ctx.globalAlpha = alpha * 0.52;
            ctx.fillRect(-hl, -hw * 1.15, Math.max(5, len * 0.20), wid * 2.3);
          }
          ctx.rotate(-0.45);
          const bandX = sweep * len * 0.62;
          const bandW = Math.max(6, wid * 0.58);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
          ctx.globalAlpha = alpha * (0.50 + pulse * 0.42);
          ctx.fillRect(bandX - bandW * 0.5, -len, bandW, len * 2);
          ctx.restore();

          // 4. Crisp Diep outline matching live cannons
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 2.6;
          traceCannon();
          ctx.stroke();

          // 5. Fractured breech notch detail on broken-off end
          ctx.globalAlpha = alpha * 0.62;
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-hl, -hw * 0.42);
          ctx.lineTo(-hl + Math.min(8, len * 0.18), 0);
          ctx.lineTo(-hl, hw * 0.42);
          ctx.stroke();

          ctx.restore();
          continue;
        }

        if (!sh.verts || sh.verts.length < 3) continue;

        // Build and cache Path2D once per shard for blazing-fast rendering!
        let path = sh._path;
        if (!path && typeof Path2D !== 'undefined') {
          path = new Path2D();
          for (let i = 0; i < sh.verts.length; i++) {
            const v = sh.verts[i];
            if (i === 0) path.moveTo(v.x, v.y);
            else path.lineTo(v.x, v.y);
          }
          path.closePath();
          sh._path = path;
        }

        const baseFill = lightenHex(sh.color, 0.20 + pulse * 0.14);
        const haloCol = sh.dim === 4 ? '#d8b4fe' : lightenHex(sh.color, 0.64);
        const rimCol = sh.dim === 4 ? '#bae6fd' : lightenHex(sh.color, 0.80);
        const strokeCol = darkenHex(sh.color, 0.30);

        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.angle);

        // 1. Gently breathing lighter-color highlight halo around the broken piece
        ctx.globalAlpha = alpha * (0.28 + pulse * 0.26);
        ctx.strokeStyle = haloCol;
        ctx.lineWidth = 4.6 + pulse * 3.2;
        ctx.lineJoin = 'round';
        ctx.stroke(path);

        // 2. Lighter highlighted broken shard fill
        ctx.globalAlpha = alpha;
        ctx.fillStyle = baseFill;
        ctx.fill(path);

        // 3. Clipped animated lighter sheen sweep + inner broken-edge highlight glint
        ctx.save();
        ctx.clip(path);
        ctx.rotate(-0.55);
        const bandX = sweep * sh.radius * 1.18;
        const bandW = Math.max(5, sh.radius * 0.66);
        ctx.fillStyle = sh.dim === 4 ? 'rgba(224, 242, 254, 0.42)' : 'rgba(255, 255, 255, 0.34)';
        ctx.globalAlpha = alpha * (0.55 + pulse * 0.45);
        ctx.fillRect(bandX - bandW * 0.5, -sh.radius * 2.2, bandW, sh.radius * 4.4);
        ctx.rotate(0.55);
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 2.8;
        ctx.globalAlpha = alpha * (0.30 + pulse * 0.24);
        ctx.stroke(path);
        ctx.restore();

        // 4. Crisp Diep jagged broken-edge outline (bevel keeps chipped teeth sharp!)
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = sh.radius > 16 ? 2.6 : 2.1;
        ctx.lineJoin = 'bevel';
        ctx.stroke(path);

        // 5. Internal jagged crack hairline so it clearly looks poorly broken off!
        if (sh.crack && sh.crack.length >= 2) {
          ctx.globalAlpha = alpha * 0.52;
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 1.45;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i < sh.crack.length; i++) {
            const [cx, cy] = sh.crack[i];
            if (i === 0) ctx.moveTo(cx, cy);
            else ctx.lineTo(cx, cy);
          }
          ctx.stroke();
        }

        ctx.restore();
      }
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
        const u = Math.max(0, Math.min(1, 1 - (fx.life / Math.max(0.001, fx.maxLife || 0.28))));
        const col = fx.color || COLORS.player;
        const ringR = Math.max(0.5, fx.r0 + (fx.r1 - fx.r0) * u);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - u) * 0.65);
        ctx.strokeStyle = darkenHex(col, 0.22);
        ctx.lineWidth = Math.max(0.5, 3.2 * (1 - u * 0.55));
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6.5 Electric Gate, Stasis Gate, Tripwire & Trickster Bola Links
    for (const a of engine.projectiles) {
      const isBolaLink = a.kind === 'amalgamBullet' && (a.amalgamMode === 'bola' || a.trickMode === 'bo');
      if ((!isBolaLink && a.kind !== 'gateNode' && a.kind !== 'tripwireNode') || a.life <= 0 || a.hp <= 0) continue;
      const b = a._partner;
      if (!b || b.life <= 0 || b.hp <= 0) continue;
      if (b._partner === a && a.id > b.id) continue;
      if (Math.max(a.x, b.x) < minX || Math.min(a.x, b.x) > maxX || Math.max(a.y, b.y) < minY || Math.min(a.y, b.y) > maxY) continue;

      const alphaLink = Math.min(a.alpha ?? 1, b.alpha ?? 1);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (isBolaLink) {
        // Spinning glowing plasma-magenta Bola slicing tether!
        const wireCol = a.accent || '#f472b6';
        ctx.globalAlpha = alphaLink * 0.34;
        ctx.strokeStyle = wireCol;
        ctx.lineWidth = 10.5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.globalAlpha = alphaLink * 0.92;
        ctx.strokeStyle = wireCol;
        ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.restore();
        continue;
      }

      if (a.kind === 'tripwireNode') {
        // Amber laser tripwire line (subtle dashed beam when armed, ready to SNAP!)
        const isArmed = a.gateState === 'armed' && b.gateState === 'armed';
        const pulse = 0.65 + 0.35 * Math.sin(nowSec * 8 + a.id);
        ctx.globalAlpha = alphaLink * (isArmed ? 0.82 * pulse : 0.35);
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = isArmed ? 3.2 : 1.8;
        ctx.setLineDash(isArmed ? [10, 6] : [5, 8]);
        ctx.lineDashOffset = -nowSec * 32;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (isArmed) {
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
        continue;
      }

      const isStasis = !!(a.isStasis || b.isStasis);
      const glowCol = isStasis ? '#c084fc' : '#38bdf8';
      const darkCol = isStasis ? '#7e22ce' : '#0284c7';
      const deepCol = isStasis ? '#581c87' : '#0369a1';
      const liteCol = isStasis ? '#f3e8ff' : '#bae6fd';

      if (a.gateState === 'zap' && b.gateState === 'zap') {
        const segs = Math.max(5, Math.min(12, Math.round(dist / 32)));
        const pts1 = [[a.x, a.y]];
        const pts2 = [[a.x, a.y]];
        const tick = Math.floor(nowSec * 30);
        for (let s = 1; s < segs; s++) {
          const u = s / segs;
          const bx = a.x + dx * u;
          const by = a.y + dy * u;
          const jag1 = Math.sin(tick * 2.7 + s * 4.1 + a.id) * 9.5 + Math.cos(nowSec * 48 + s * 2.3) * 4.5;
          const jag2 = Math.cos(tick * 3.3 + s * 5.7 + b.id) * 7.5;
          pts1.push([bx + nx * jag1, by + ny * jag1]);
          pts2.push([bx - nx * jag2, by - ny * jag2]);
        }
        pts1.push([b.x, b.y]);
        pts2.push([b.x, b.y]);

        ctx.globalAlpha = alphaLink * 0.28;
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        const railOff = 7.5;
        ctx.globalAlpha = alphaLink * 0.72;
        ctx.strokeStyle = darkCol;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(a.x + nx * railOff, a.y + ny * railOff);
        ctx.lineTo(b.x + nx * railOff, b.y + ny * railOff);
        ctx.moveTo(a.x - nx * railOff, a.y - ny * railOff);
        ctx.lineTo(b.x - nx * railOff, b.y - ny * railOff);
        ctx.stroke();
        ctx.strokeStyle = liteCol;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.globalAlpha = alphaLink * 0.96;
        ctx.beginPath();
        for (let i = 0; i < pts1.length; i++) {
          if (i === 0) ctx.moveTo(pts1[i][0], pts1[i][1]);
          else ctx.lineTo(pts1[i][0], pts1[i][1]);
        }
        ctx.strokeStyle = deepCol;
        ctx.lineWidth = 10.0;
        ctx.stroke();
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = 5.6;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.globalAlpha = alphaLink * 0.72;
        ctx.beginPath();
        for (let i = 0; i < pts2.length; i++) {
          if (i === 0) ctx.moveTo(pts2[i][0], pts2[i][1]);
          else ctx.lineTo(pts2[i][0], pts2[i][1]);
        }
        ctx.strokeStyle = liteCol;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      } else if (a.gateState === 'flash' || b.gateState === 'flash') {
        const blink = 0.5 + 0.5 * Math.sin(nowSec * 42 + a.id);
        ctx.globalAlpha = alphaLink * (0.45 + blink * 0.5);
        ctx.strokeStyle = darkCol;
        ctx.lineWidth = 6.5;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -nowSec * 90;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.strokeStyle = blink > 0.5 ? '#ffffff' : glowCol;
        ctx.lineWidth = 3.0;
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.globalAlpha = alphaLink * 0.42;
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -nowSec * 45;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // 6.8 Flat Diep.io Splash Zone Hazard Pools (drawn cleanly on arena floor under bullets & tanks!)
    for (const p of engine.projectiles) {
      if (p.kind !== 'hazardZone') continue;
      const zR = p.radius || 58;
      if (p.x < minX - zR || p.x > maxX + zR || p.y < minY - zR || p.y > maxY + zR) continue;
      const zCol = p.color;
      const zStroke = darkenHex(zCol, 0.28);
      const fade = Math.min(1, p.alpha ?? 1);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = hexToRgba(zCol, 0.21);
      ctx.strokeStyle = zStroke;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, zR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 3 classic miniature team-colored Diep traps slowly orbiting inside the territory circle
      ctx.fillStyle = zCol;
      ctx.strokeStyle = zStroke;
      ctx.lineWidth = 2.0;
      const seed = p.seed || 0;
      for (let ti = 0; ti < 3; ti++) {
        const ta = seed + (ti / 3) * Math.PI * 2 + nowSec * 0.45;
        const tx = p.x + Math.cos(ta) * zR * 0.48;
        const ty = p.y + Math.sin(ta) * zR * 0.48;
        ctx.save();
        ctx.translate(tx, ty);
        drawTrapShape(ctx, Math.max(5.5, zR * 0.11), ta);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 7. Projectiles (Bullets, Drones, Minions, Traps, Missiles, Rail Slugs, Vortex Orbs, Boomerangs, Cluster Bombs, Tesla Bolts, Splitters, Electric Gates)
    for (const p of engine.projectiles) {
      if (p.kind === 'hazardZone') continue;
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha ?? 1;
      const pCol = p.color;
      const pStroke = darkenHex(pCol, 0.28);
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';

      if (p.kind === 'vortexOrb') {
        // Pure Diep-native Gravity Well: flat translucent pull zone + rotating dashed ring + Smasher-style hex collar
        const pullR = p.radius * 4.8 * (p.vortexRadiusMult || 1);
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
      } else if (p.kind === 'splitShell') {
        // Pure Diep.io Rocket-style Splitting Shell: two angled front grey mini-barrels + solid owner-colored shell!
        const timeLeft = Math.max(0, (p.splitDelay || 2.0) - (p.age || 0));
        const pulse = timeLeft < 0.42 && Math.sin(nowSec * 36) > 0;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.rotate(side * 0.56);
          ctx.beginPath();
          ctx.rect(p.radius * 0.25, -p.radius * 0.30, p.radius * 1.10, p.radius * 0.60);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pulse ? lightenHex(pCol, 0.24) : pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'splitDart') {
        // Stratagier sleek Diep pointed triangle-dart bullet (pure geometry, no painted interior icon!)
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(p.radius * 1.85, 0);
        ctx.lineTo(-p.radius * 1.10, -p.radius * 0.88);
        ctx.lineTo(-p.radius * 0.62, 0);
        ctx.lineTo(-p.radius * 1.10, p.radius * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'gateShell') {
        // Pure Diep.io Rocket-style Electric Gate Shell: two lateral grey pylon-ejector barrels + owner-colored hull!
        const timeLeft = Math.max(0, (p.splitDelay || 2.0) - (p.age || 0));
        const pulse = timeLeft < 0.42 && Math.sin(nowSec * 36) > 0;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.rect(-p.radius * 0.32, -p.radius * 1.38, p.radius * 0.64, p.radius * 2.76);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pulse ? lightenHex(pCol, 0.24) : pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'gateNode') {
        // Electric Gate linked pylon node: fly -> stop & flash -> 2s zap -> disappear!
        ctx.save();
        ctx.translate(p.x, p.y);
        const isFlash = p.gateState === 'flash';
        const isZap = p.gateState === 'zap';
        const flashOn = isFlash && Math.sin(nowSec * 44 + p.id) > 0;

        if (isFlash) {
          // Expanding bright warning flash halo while stopped & charging!
          const u = p.flashProgress || 0;
          ctx.save();
          ctx.globalAlpha = (p.alpha ?? 1) * (0.65 - u * 0.35);
          ctx.strokeStyle = flashOn ? '#ffffff' : '#38bdf8';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius * (1.25 + u * 1.15), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (isZap) {
          // Electrified spinning spark collar while actively zapping!
          ctx.save();
          ctx.rotate(nowSec * 9 + p.id);
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#0369a1';
          ctx.lineWidth = 2.0;
          drawStarPoly(ctx, 0, 0, p.radius * 1.52, p.radius * 0.88, 4, 0);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Main Diep pylon body (flashes bright white/cyan during stop-flash phase!)
        ctx.fillStyle = flashOn ? '#ffffff' : isZap ? '#7dd3fc' : pCol;
        ctx.strokeStyle = isZap || flashOn ? '#0284c7' : pStroke;
        ctx.lineWidth = 2.6;
        drawRegularPoly(ctx, 0, 0, p.radius * 1.12, 6, isZap ? nowSec * 4 : p.angle);
        ctx.fill();
        ctx.stroke();

        // Inner charged capacitor core
        ctx.fillStyle = isZap ? '#ffffff' : flashOn ? '#38bdf8' : '#e0f2fe';
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.44, 0, Math.PI * 2);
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
        // Abovemancer / Trimancer / Allmancer revived Triangle drone
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.32, 3, p.angle);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = darkenHex(pCol, 0.22);
        drawRegularPoly(ctx, p.x, p.y, p.radius * 0.56, 3, p.angle);
        ctx.fill();
      } else if (p.kind === 'pentaDrone') {
        // Allmancer revived heavy Pentagon drone
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 3;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.18, 5, p.angle);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = darkenHex(pCol, 0.24);
        drawRegularPoly(ctx, p.x, p.y, p.radius * 0.52, 5, p.angle);
        ctx.fill();
      } else if (p.kind === 'octaDrone') {
        // Ascendmancer / Allmancer heavy armored 8-sided Octagon drone!
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 3.2;
        drawRegularPoly(ctx, p.x, p.y, p.radius * 1.16, 8, p.angle);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = darkenHex(pCol, 0.26);
        drawRegularPoly(ctx, p.x, p.y, p.radius * 0.58, 8, p.angle + Math.PI / 8);
        ctx.fill();
        ctx.stroke();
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
        // Authentic Diep.io Rocketeer Missile: flared grey rear thruster barrel + owner-colored bullet hull!
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-p.radius * 0.45, -p.radius * 0.44);
        ctx.lineTo(-p.radius * 1.48, -p.radius * 0.66);
        ctx.lineTo(-p.radius * 1.48, p.radius * 0.66);
        ctx.lineTo(-p.radius * 0.45, p.radius * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'skimmerShell') {
        // Authentic Diep.io Skimmer Shell: 2/3/4 spinning grey mini-barrels + owner-colored bullet hull!
        const nB = p.subBarrels || 2;
        const sa = p.spinAngle ?? p.angle;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        for (let sb = 0; sb < nB; sb++) {
          ctx.save();
          ctx.rotate(sa + (sb * Math.PI * 2) / nB);
          ctx.beginPath();
          ctx.rect(0, -p.radius * 0.36, p.radius * 1.52, p.radius * 0.72);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'gliderShell') {
        // Authentic Diep.io Glider Shell: twin angled rear V-wing grey thruster barrels + owner-colored bullet hull!
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.rotate(side * 2.48); // ±142° classic Glider angled thrusters
          ctx.beginPath();
          ctx.moveTo(0, -p.radius * 0.34);
          ctx.lineTo(p.radius * 1.48, -p.radius * 0.48);
          ctx.lineTo(p.radius * 1.48, p.radius * 0.48);
          ctx.lineTo(0, p.radius * 0.34);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'sidewinderShell') {
        // Authentic Sidewinder Rocket: tapered grey nozzle + sleek twin side stabilizer fins + owner-colored hull!
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.1;
        ctx.lineJoin = 'round';
        // Twin swept stabilizer fins
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-p.radius * 0.10, side * p.radius * 0.65);
          ctx.lineTo(-p.radius * 1.18, side * p.radius * 1.12);
          ctx.lineTo(-p.radius * 1.05, side * p.radius * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Rear rocket thruster nozzle
        ctx.beginPath();
        ctx.moveTo(-p.radius * 0.42, -p.radius * 0.40);
        ctx.lineTo(-p.radius * 1.56, -p.radius * 0.56);
        ctx.lineTo(-p.radius * 1.56, p.radius * 0.56);
        ctx.lineTo(-p.radius * 0.42, p.radius * 0.40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'autoShell') {
        // Authentic Diep.io Auto-Shell: owner-colored heavy bullet topped with a live tracking grey mini Auto-Turret!
        const ta = p.turretAngle ?? p.angle;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Mounted live-aiming grey mini Auto-Turret!
        ctx.rotate(ta);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.rect(0, -p.radius * 0.28, p.radius * 1.24, p.radius * 0.56);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'trapShell') {
        // Authentic Diep.io Trap-Shell: rear flared grey Trapper mouth + owner-colored bullet hull!
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle + Math.PI);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -p.radius * 0.40);
        ctx.lineTo(p.radius * 1.04, -p.radius * 0.40);
        ctx.lineTo(p.radius * 1.52, -p.radius * 0.78);
        ctx.lineTo(p.radius * 1.52, p.radius * 0.78);
        ctx.lineTo(p.radius * 1.04, p.radius * 0.40);
        ctx.lineTo(0, p.radius * 0.40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'swarmPod') {
        // Authentic Diep.io Carrier Swarm-Pod: twin angled flared grey Drone bays + owner-colored hull!
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.rotate(side * 2.20);
          ctx.beginPath();
          ctx.moveTo(0, -p.radius * 0.32);
          ctx.lineTo(p.radius * 1.44, -p.radius * 0.64);
          ctx.lineTo(p.radius * 1.44, p.radius * 0.64);
          ctx.lineTo(0, p.radius * 0.32);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'scavHoming') {
        // Scavenger Pink Crasher Homing Bullet: sleek pink Diep Crasher triangle!
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(p.radius * 1.38, 0);
        ctx.lineTo(-p.radius * 0.95, -p.radius * 0.92);
        ctx.lineTo(-p.radius * 0.52, 0);
        ctx.lineTo(-p.radius * 0.95, p.radius * 0.92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'caltropTrap') {
        // Pure Diep spiky 4-point caltrop star trap + metallic grey rivet cap
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        drawStarPoly(ctx, 0, 0, p.radius * 1.28, p.radius * 0.56, 4, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'tripwireNode') {
        // Pure Diep diamond stake pylon + grey hub cap
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        drawRegularPoly(ctx, 0, 0, p.radius * 1.10, 4, Math.PI * 0.25);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'springMine') {
        // Pure Diep Smasher-style proximity mine with grey hub cap
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.mineArmed) {
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 7 + p.id);
          ctx.save();
          ctx.globalAlpha = (p.alpha ?? 1) * (0.14 + pulse * 0.14);
          ctx.strokeStyle = pStroke;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, 112, nowSec * 0.6, nowSec * 0.6 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.stroke;
        drawRegularPoly(ctx, 0, 0, p.radius * 1.22, 6, 0);
        ctx.fill();
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.40, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'decoyMine') {
        // Bait Mine disguised as a tempting golden Square or blue Pentagon!
        const isPent = p.decoyShape === 'pentagon';
        const dCol = isPent ? COLORS.pentagon : COLORS.square;
        const dStroke = darkenHex(dCol, 0.28);
        const dR = isPent ? 24 : 16;
        ctx.save();
        ctx.translate(p.x, p.y);
        // Subtle dashed owner-only trap indicator so YOU know which shapes are your traps!
        if (engine.player && p.ownerId === engine.player.id) {
          ctx.save();
          ctx.globalAlpha = 0.48;
          ctx.strokeStyle = '#38f2c2';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, dR + 7, nowSec, nowSec + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        ctx.fillStyle = dCol;
        ctx.strokeStyle = dStroke;
        ctx.lineWidth = 2.8;
        drawRegularPoly(ctx, 0, 0, dR, isPent ? 5 : 4, p.angle);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'caltropShell' || p.kind === 'ricochetShell' || p.kind === 'tripwireShell' || p.kind === 'stasisGateShell') {
        // Pure Diep.io tactical canister shells with grey mechanical ejector barrels (ZERO painted neon dots!)
        const timeLeft = Math.max(0, (p.splitDelay || 1.9) - (p.age || 0));
        const pulse = timeLeft < 0.42 && Math.sin(nowSec * 36) > 0;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.rect(-p.radius * 0.28, -p.radius * 1.28, p.radius * 0.56, p.radius * 2.56);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pulse ? lightenHex(pCol, 0.24) : pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.5;
        if (p.kind === 'caltropShell') {
          drawStarPoly(ctx, 0, 0, p.radius * 1.16, p.radius * 0.72, 4, 0);
        } else if (p.kind === 'stasisGateShell') {
          drawRegularPoly(ctx, 0, 0, p.radius * 1.06, 6, 0);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'bouncePellet') {
        // Pure Diep.io Ricochet Bumper Slug: Smasher-style dark-grey octagonal bumper collar + solid bullet circle (NO neon ring!)
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = theme.stroke;
        drawRegularPoly(ctx, 0, 0, p.radius * 1.22, 8, nowSec * 5.2 + p.id);
        ctx.fill();
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.94, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'shrapnelPellet') {
        // Pure Diep.io Shrapnel Trap Pellet: crisp Diep mini-triangle in flight -> spiky Diep Trap star when armed (NO colored dot!)
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.2;
        if (p.shrapnelArmed) {
          drawTrapShape(ctx, p.radius * 1.12, 0);
        } else {
          drawRegularPoly(ctx, 0, 0, p.radius * 1.18, 3, 0);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'curvePellet') {
        // Pure Diep.io Rocketeer-style Curved Pellet: mini grey rear steering thruster + solid owner-colored bullet (NO chevron symbol!)
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        if (p.shrapnelArmed) {
          ctx.fillStyle = pCol;
          ctx.strokeStyle = pStroke;
          ctx.lineWidth = 2.2;
          drawTrapShape(ctx, p.radius * 1.12, 0);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = theme.barrel;
          ctx.strokeStyle = theme.stroke;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.rect(-p.radius * 1.38, -p.radius * 0.36, p.radius * 0.86, p.radius * 0.72);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pCol;
          ctx.strokeStyle = pStroke;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'scaleBullet') {
        // Trickster Scaler: Diep-clean bullet with unmistakable size-morphing ring (Grow / Shrink / Pulse)!
        const mode = p.scaleMode || (p.trickMode === 'g' ? 'grow' : p.trickMode === 's' ? 'shrink' : 'pulse');
        const accent = p.accent || (mode === 'grow' ? '#34d399' : mode === 'shrink' ? '#fb7185' : '#a855f7');
        ctx.save();
        ctx.translate(p.x, p.y);
        // Subtle outer morph ring showing expansion / compression energy
        ctx.globalAlpha = (p.alpha ?? 1) * 0.42;
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(1.8, Math.min(3.4, p.radius * 0.14));
        if (mode === 'grow') {
          const ringR = p.radius * (1.20 + 0.16 * ((nowSec * 3.5 + p.id * 0.2) % 1));
          ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
        } else if (mode === 'shrink') {
          const ringR = p.radius * (1.40 - 0.28 * ((nowSec * 4.5 + p.id * 0.2) % 1));
          ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const ringR = p.radius * (1.18 + 0.14 * Math.sin(nowSec * 9.5 + p.id));
          ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = p.alpha ?? 1;
        // Core solid Diep bullet + inner contrast ring
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = lightenHex(pCol, 0.32);
        ctx.lineWidth = Math.max(1.4, p.radius * 0.12);
        ctx.beginPath(); ctx.arc(0, 0, Math.max(2, p.radius * 0.56), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'stallBullet') {
        // Trickster Stallshot: Hover-Snap / Hover-Lock / Volley-Hold aiming dart + Blink-Skip warp bolt!
        const isHover = p.stallPhase === 'hover' || p.trickMode === 'hv';
        const isSnapped = p.stallPhase === 'snapped' || p.trickMode === 'sn';
        const isBlink = p.stallMode === 'blink' || p.trickMode === 'bl';
        const accent = p.accent || (isBlink ? '#22d3ee' : '#38bdf8');
        ctx.save();
        ctx.translate(p.x, p.y);
        if (isHover) {
          // Pulsing target reticle + short aim preview line pointing toward snap direction!
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 18 + p.id);
          ctx.save();
          ctx.globalAlpha = (p.alpha ?? 1) * (0.45 + pulse * 0.40);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(0, 0, p.radius * (1.35 + pulse * 0.22), 0, Math.PI * 2); ctx.stroke();
          ctx.rotate(p.angle);
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(p.radius * 1.15, 0);
          ctx.lineTo(p.radius * 3.4, 0);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        } else if (isSnapped || isBlink) {
          // Crisp speed echo chevron trailing snapped/blinking bullet
          ctx.save();
          ctx.rotate(p.angle);
          ctx.globalAlpha = (p.alpha ?? 1) * 0.34;
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.moveTo(-p.radius * 0.4, 0);
          ctx.lineTo(-p.radius * 2.3, -p.radius * 0.72);
          ctx.lineTo(-p.radius * 1.7, 0);
          ctx.lineTo(-p.radius * 2.3, p.radius * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // Sleek bullet body with pointed directional nose
        ctx.rotate(p.angle);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.94, Math.PI * 0.35, Math.PI * 1.65);
        ctx.lineTo(p.radius * 1.38, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Bright inner timing dot
        ctx.fillStyle = isHover ? '#ffffff' : accent;
        ctx.beginPath(); ctx.arc(p.radius * 0.14, 0, Math.max(2.2, p.radius * 0.30), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'amalgamBullet') {
        // Trickster Amalgam: Layered fusion-weld rings showing merge/devour stacks, or metallic swivel hub on Bola ends!
        const isBola = p.amalgamMode === 'bola' || p.trickMode === 'bo';
        const stacks = (p.mergeCount || 0) + (p.gluttonStacks || 0);
        const accent = p.accent || '#f472b6';
        ctx.save();
        ctx.translate(p.x, p.y);
        if (isBola) {
          // Grey metallic swivel collar + solid owner-colored bola weight
          ctx.fillStyle = theme.barrel;
          ctx.strokeStyle = theme.stroke;
          ctx.lineWidth = 2.0;
          drawRegularPoly(ctx, 0, 0, p.radius * 1.18, 6, nowSec * 6.5 + p.id);
          ctx.fill();
          ctx.stroke();
        } else if (stacks > 0) {
          // Glowing weld-halo pulsing brighter with every fused bullet!
          ctx.save();
          ctx.globalAlpha = (p.alpha ?? 1) * Math.min(0.55, 0.22 + stacks * 0.06);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(0, 0, p.radius * 1.16, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Concentric internal fusion-core rings (1 per merge/devour stack, capped at 4)
        const ringCount = Math.min(4, isBola ? 1 : stacks);
        for (let rk = 1; rk <= ringCount; rk++) {
          ctx.strokeStyle = rk === ringCount ? '#ffffff' : accent;
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius * (1 - rk * 0.20), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'helixBullet') {
        // Trickster Helix: Sleek weaving/orbiting/spiral bullet with curved luminous wake!
        const isHalo = (p.helixMode === 'halo' && !p.haloReleased) || p.trickMode === 'ha';
        const accent = p.accent || '#e879f9';
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        // Sleek trailing comet wake
        ctx.save();
        ctx.globalAlpha = (p.alpha ?? 1) * 0.34;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(-p.radius * 0.95, 0, p.radius * 1.15, p.radius * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Outer spinning ring on active Halo orbiter
        if (isHalo) {
          ctx.save();
          ctx.globalAlpha = (p.alpha ?? 1) * 0.55;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(0, 0, p.radius * 1.24, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = lightenHex(pCol, 0.38);
        ctx.beginPath(); ctx.arc(p.radius * 0.22, 0, Math.max(2.0, p.radius * 0.34), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'gojoBlue') {
        // Gojo Lapse: Blue — radiant azure singularity with rotating inward suction vortex arcs!
        ctx.save();
        ctx.translate(p.x, p.y);
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 12 + p.id);
        // Translucent gravitational suction field halo
        ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (2.25 + pulse * 0.25), 0, Math.PI * 2);
        ctx.fill();

        // 3 spinning inward vortex spiral arcs
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = Math.max(2.2, p.radius * 0.13);
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const sa = p.angle + k * ((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, p.radius * 1.48, sa, sa + 1.15);
          ctx.stroke();
        }

        // Vivid azure core + bright icy-white singularity center
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.72, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (0.36 + pulse * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'gojoRed') {
        // Gojo Reversal: Red — blazing hyper-compressed crimson repulsion orb!
        ctx.save();
        ctx.translate(p.x, p.y);
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 18 + p.id);
        // Blazing crimson shock halo
        ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (2.05 + pulse * 0.30), 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(252, 165, 165, 0.88)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.42, -nowSec * 6, -nowSec * 6 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.68, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (0.38 + pulse * 0.10), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'gojoPurple') {
        // Gojo Imaginary Technique: Hollow Purple — gigantic unstoppable violet annihilation sphere!
        ctx.save();
        ctx.translate(p.x, p.y);
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 16 + p.id);

        // Massive radiant violet erasure aura
        ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (1.38 + pulse * 0.10), 0, Math.PI * 2);
        ctx.fill();

        // Dual counter-spinning Blue & Red cursed energy helix arcs!
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(4, p.radius * 0.07);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.16, p.angle, p.angle + 1.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.16, p.angle + Math.PI, p.angle + Math.PI + 1.8);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.09, -p.angle * 1.25, -p.angle * 1.25 + 1.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.09, -p.angle * 1.25 + Math.PI, -p.angle * 1.25 + Math.PI + 1.6);
        ctx.stroke();

        // Main Hollow Purple body
        ctx.fillStyle = '#7e22ce';
        ctx.strokeStyle = '#3b0764';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.80, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (0.54 + pulse * 0.06), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (0.30 + pulse * 0.06), 0, Math.PI * 2);
        ctx.fill();

        // Crackling violet-white lightning streaks around the sphere rim
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 2.6;
        for (let k = 0; k < 6; k++) {
          const ba = p.angle * 0.9 + (k / 6) * Math.PI * 2;
          const r1 = p.radius * 0.78;
          const r2 = p.radius * (1.20 + (k % 2) * 0.14);
          const midA = ba + 0.18 * (k % 2 === 0 ? 1 : -1);
          ctx.beginPath();
          ctx.moveTo(Math.cos(ba) * r1, Math.sin(ba) * r1);
          ctx.lineTo(Math.cos(midA) * (r1 + r2) * 0.5, Math.sin(midA) * (r1 + r2) * 0.5);
          ctx.lineTo(Math.cos(ba + 0.05) * r2, Math.sin(ba + 0.05) * r2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'sawBullet') {
        // Authentic Diep.io Sawblade Bullet: spinning grey Spike/Smasher gear + crisp team-colored circle core
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.save();
        ctx.rotate(p.sawSpin || (nowSec * 12 + p.id));
        drawStarPoly(ctx, 0, 0, p.radius * 1.38, p.radius * 0.92, 10, 0);
        ctx.fillStyle = theme.stroke;
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'phaseBullet') {
        // Authentic Diep.io Ghost Phase Bullet: Stalker-opacity circle + subtle dashed ring while phaseCharges remain!
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if ((p.phaseCharges || 0) > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, (p.alpha ?? 0.36) + 0.16);
          ctx.strokeStyle = pStroke;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius + 3.4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      } else if (p.kind === 'pinballBullet') {
        // Authentic Diep.io Pinball Ricochet: sharp kite/diamond drone-bullet with subtle flat team wake
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > 60) {
          const tail = Math.min(26, p.radius * 2.2);
          ctx.save();
          ctx.strokeStyle = hexToRgba(pCol, 0.32);
          ctx.lineWidth = Math.max(2.4, p.radius * 0.36);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - (p.vx / spd) * tail, p.y - (p.vy / spd) * tail);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p.radius * 1.42, 0);
        ctx.lineTo(-p.radius * 0.10, -p.radius * 0.86);
        ctx.lineTo(-p.radius * 1.12, 0);
        ctx.lineTo(-p.radius * 0.10, p.radius * 0.86);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'moonBullet') {
        // Authentic Diep.io Orbiting Satellite Bullet: grey stabilizer ring + core bullet + 2-4 orbiting mini-bullets!
        const orbitR = p.moonOrbitR || 28;
        const mCount = Math.max(2, p.moonCount || 2);
        const mAng = p.moonAngle ?? (nowSec * 7.2 + p.id);
        const miniR = Math.max(4.4, p.radius * 0.42);
        ctx.save();
        // Faint dashed grey orbit track
        ctx.strokeStyle = 'rgba(85, 85, 85, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, orbitR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Mechanical grey collar around core
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Core Diep team-colored bullet
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.86, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Orbiting classic Diep mini-bullets
        ctx.lineWidth = 2.2;
        for (let mi = 0; mi < mCount; mi++) {
          const ma = mAng + (mi / mCount) * Math.PI * 2;
          const mx = p.x + Math.cos(ma) * orbitR;
          const my = p.y + Math.sin(ma) * orbitR;
          ctx.beginPath();
          ctx.arc(mx, my, miniR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'zoneBullet') {
        // Authentic Diep.io Splash Zone Shell: team-colored round shell with inset spinning grey Diep Trap emblem
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = theme.barrel;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 1.8;
        drawTrapShape(ctx, p.radius * 0.52, p.zoneSpin || (nowSec * 5.2 + p.id));
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        // Classic crisp Diep bullet (also renders Echo Afterimage lead & ghost bullets cleanly via p.alpha!)
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pStroke;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Limitless / Infinity & Reflecter Aura cyan spatial slow refraction ring on slowed or halted enemy projectiles!
      if (p.infinityFrozen || p.infinitySlowed || (p.auraSlowed || 0) > 0) {
        ctx.save();
        ctx.strokeStyle = p.infinityFrozen ? '#e0f2fe' : 'rgba(125, 211, 252, 0.78)';
        ctx.lineWidth = p.infinityFrozen ? 2.6 : 1.9;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + (p.infinityFrozen ? 4.2 : 2.8), 0, Math.PI * 2);
        ctx.stroke();
        if (p.infinityFrozen) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius + 7.5, nowSec * 3.5, nowSec * 3.5 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
      // Reflected Bullet prismatic mirror-glint halo!
      if (p.reflected) {
        ctx.save();
        const rCol = p.accent || '#67e8f9';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 2.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = hexToRgba(rCol, 0.72);
        ctx.lineWidth = 1.4;
        drawStarPoly(ctx, p.x, p.y, p.radius + 5.2, p.radius + 1.8, 4, nowSec * 5.2 + p.id);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 7.5 Subtle Quick-Fading Destroyed-Bullet Micro-Particles (3–7 tiny Diep dots)
    if (engine.particles && engine.particles.length) {
      ctx.save();
      ctx.lineWidth = 1.4;
      for (const pt of engine.particles) {
        if (pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) continue;
        const t = Math.max(0, Math.min(1, pt.life / Math.max(0.001, pt.maxLife || 0.3)));
        const r = Math.max(0.5, (pt.radius || 2) * (0.45 + 0.55 * t));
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
      const def = ensureMutantTankDef(tank.classId) || TANKS[tank.classId] || TANKS.tank;
      const cullPad = (def.reflectAura && !def.reflectAura.visualOnly) ? 680 : 120;
      if (tank.x < minX - cullPad || tank.x > maxX + cullPad || tank.y < minY - cullPad || tank.y > maxY + cullPad) continue;
      if (tank.radBurnTimer > 0 && tank.alive) {
        const rp = 0.5 + 0.5 * Math.sin(nowSec * 14 + tank.id);
        ctx.save();
        ctx.strokeStyle = `rgba(57, 255, 20, ${(0.38 + rp * 0.35).toFixed(2)})`;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius * (1.28 + rp * 0.12), nowSec * 2.5, nowSec * 2.5 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      const isMe = tank === engine.player;
      const visAlpha = isMe ? Math.max(0.28, tank.stealthAlpha) : tank.stealthAlpha;
      const hasMimicBait = !!(def.mimicCannon && (tank.mimicAlpha || 0) > 0.03);
      if (!isMe && visAlpha < 0.03 && !hasMimicBait) continue;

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

      // Scavenger Compact 1/2-Size Vacuum Cone (classic clean Diep look!)
      if (def.scavenger && tank.vacuumActive) {
        const vacLen = tank.vacuumRange || (108 + (tank.stats?.vacuumRange || 0) * 22);
        const halfAng = (34 + Math.min(tank.stats?.vacuumRange || 0, 12) * 1.4) * (Math.PI / 180);
        ctx.save();
        ctx.translate(tank.x, tank.y);
        ctx.rotate(tank.angle);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = nowSec * 82;
        ctx.beginPath();
        ctx.moveTo(tank.radius * 1.25, -tank.radius * 0.56);
        ctx.arc(0, 0, vacLen, -halfAng, halfAng);
        ctx.lineTo(tank.radius * 1.25, tank.radius * 0.56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // 2 subtle inward airflow arcs
        ctx.lineCap = 'round';
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 2; k++) {
          const phase = ((nowSec * 1.85 + k * 0.5) % 1);
          const dist = vacLen - phase * Math.max(12, vacLen - tank.radius * 1.45);
          const fade = Math.sin(phase * Math.PI);
          const arcSpan = halfAng * 0.64;
          ctx.strokeStyle = `rgba(224, 242, 254, ${(fade * 0.45).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, dist, -arcSpan, arcSpan);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Auto 12 Orbiting Hitbox Circles carrying mounted auto-aiming cannons!
      if (tank.orbitPods && tank.orbitPods.length) {
        const podFill = tank.hitFlash > 0 ? lightenHex(bodyColor, 0.55) : bodyColor;
        const podStroke = darkenHex(bodyColor, 0.30);
        const podBarrel = tank.barrelColor || theme.barrel;
        ctx.save();
        ctx.globalAlpha = visAlpha;
        for (const pod of tank.orbitPods) {
          const pr = pod.radius || (tank.radius * 0.48);
          // Tank-colored orbiting hitbox circle
          ctx.fillStyle = podFill;
          ctx.strokeStyle = podStroke;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pod.x, pod.y, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Mounted rotating grey Diep cannon turret on top of the orbiting circle!
          ctx.save();
          ctx.translate(pod.x, pod.y);
          ctx.rotate(pod.turretAngle || 0);
          const rec = (pod.recoil || 0) * pr * 0.22;
          ctx.fillStyle = podBarrel;
          ctx.strokeStyle = theme.stroke;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.rect(-rec, -pr * 0.34, pr * 1.38, pr * 0.68);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, pr * 0.56, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      const isSmolSquad = !!(def.smol && Array.isArray(tank.smolUnits) && tank.smolUnits.length > 0);
      if (isSmolSquad) {
        const units = tank.smolUnits;
        const isBossCore = !!def.smolBossCore;
        const anchorR = isBossCore
          ? (tank.radius + 54)
          : Math.max(46, tank.radius * (units.length > 24 ? 2.85 : units.length > 16 ? 2.65 : units.length > 8 ? 2.45 : 2.15));
        // Toggleable transparent blue anchor circle (or subtle Boss command ring on Giga Mothership — toggle with [V]!)
        if (tank.smolAnchorVisible !== false) {
          ctx.save();
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.0 + tank.id);
          ctx.globalAlpha = visAlpha * (isMe ? 1 : 0.42);
          if (!isBossCore) {
            ctx.fillStyle = isMe
              ? `rgba(56, 189, 248, ${(0.11 + pulse * 0.05).toFixed(3)})`
              : 'rgba(56, 189, 248, 0.06)';
            ctx.beginPath();
            ctx.arc(tank.x, tank.y, anchorR, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.strokeStyle = isBossCore
            ? `rgba(250, 204, 21, ${(0.34 + pulse * 0.18).toFixed(3)})`
            : isMe
            ? `rgba(56, 189, 248, ${(0.56 + pulse * 0.22).toFixed(3)})`
            : 'rgba(56, 189, 248, 0.34)';
          ctx.lineWidth = isBossCore ? 2.6 : (isMe ? 2.4 : 1.8);
          ctx.setLineDash(isBossCore ? [14, 9] : [9, 6]);
          ctx.lineDashOffset = -nowSec * 14;
          ctx.beginPath();
          ctx.arc(tank.x, tank.y, anchorR, 0, Math.PI * 2);
          ctx.stroke();

          if (isMe && !isBossCore) {
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
            ctx.beginPath();
            ctx.arc(tank.x, tank.y, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // For Giga Megaship (Tier 10 Final Boss), draw the MASSIVE, HUMONGOUS central Boss Mothership hull!
        if (isBossCore && visAlpha >= 0.03) {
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
            lineWidth: 4.8,
          });
        }

        // For Giga Megaship (smolLittleGuysOnly), draw crisp green repair tethers from close alive little Smol guys into the Mothership core whenever healing!
        if (isBossCore && def.smolLittleGuysOnly && tank.hp > 0 && tank.hp < tank.maxHp * 0.995 && visAlpha >= 0.05) {
          ctx.save();
          ctx.globalAlpha = visAlpha * 0.62;
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = nowSec * 48;
          let drawn = 0;
          for (let ui = 0; ui < units.length && drawn < 12; ui++) {
            const u = units[ui];
            if (!u.alive) continue;
            const dx = tank.x - u.x;
            const dy = tank.y - u.y;
            const d = Math.hypot(dx, dy);
            if (d < 1 || d > tank.radius + 360) continue;
            const endX = tank.x - (dx / d) * (tank.radius * 0.26);
            const endY = tank.y - (dy / d) * (tank.radius * 0.26);
            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            drawn++;
          }
          ctx.restore();
        }

        // Draw each alive mini-tank with its actual class barrels / custom Smasher body (or rotating elite bossRole on Giga Mothership!)
        if (visAlpha >= 0.03) {
          const defaultMiniDef = {
            body: def.smolUnitBody || (def.smasher ? 'hexagon' : 'circle'),
            barrels: def.barrels || [],
          };
          for (let ui = 0; ui < units.length; ui++) {
            const u = units[ui];
            if (!u.alive) continue;
            const roleDef = (isBossCore && u.bossRole && TANKS[u.bossRole]) ? TANKS[u.bossRole] : null;
            const miniDef = roleDef
              ? { body: roleDef.smolUnitBody || (roleDef.smasher ? 'hexagon' : 'circle'), barrels: roleDef.barrels || [] }
              : defaultMiniDef;
            const ur = u.radius || Math.max(5.2, tank.radius * 0.54 * (def.smolSizeMult || 1));
            const recArr = (Array.isArray(u.barrelRecoil) && u.barrelRecoil.length === miniDef.barrels.length)
              ? u.barrelRecoil
              : miniDef.barrels.map(() => u.recoil || 0);
            drawTankVector(ctx, {
              def: miniDef,
              x: u.x,
              y: u.y,
              radius: ur,
              angle: u.angle || 0,
              spinAngle: tank.spinAngle + ui * 0.5,
              color: bodyColor,
              barrelColor: tank.barrelColor || theme.barrel,
              strokeColor: theme.stroke,
              recoilArr: recArr,
              turretAngles: null,
              alpha: visAlpha,
              hitFlash: u.hitFlash || 0,
              lineWidth: Math.max(1.35, Math.min(2.6, ur * 0.19)),
            });
            if (tank.invuln > 0) {
              ctx.save();
              const pulse = 0.45 + 0.35 * Math.sin(nowSec * 14);
              ctx.strokeStyle = `rgba(255, 255, 255, ${pulse.toFixed(2)})`;
              ctx.lineWidth = 2.2;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.arc(u.x, u.y, ur + 5, nowSec * 2.0, nowSec * 2.0 + Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            if ((tank.slowTimer || 0) > 0) {
              ctx.save();
              ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
              ctx.lineWidth = 2.4;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.arc(u.x, u.y, ur + 4.5, -nowSec * 3.0, -nowSec * 3.0 + Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            // Mini individual HP sliver if this specific minion is hurt
            if (u.hp < u.maxHp * 0.995) {
              this.drawHealthBar(ctx, u.x, u.y + ur + 6, Math.max(22, ur * 1.9), u.hp / Math.max(0.01, u.maxHp));
            }
          }
        }
      } else {
        const bloatRatio = def.bloated ? Math.max(0, Math.min(1, tank.bloatCharge || 0)) : 0;
        const visualRadius = def.bloated ? tank.radius * (1 + bloatRatio * (def.bloated.maxSwell ?? 0.14)) : tank.radius;
        if (visAlpha >= 0.03) {
          // Gojo Passive Limitless / Infinity shimmering spatial boundary around his hull!
          if (def.gojo) {
            const stopR = visualRadius + 16;
            const outerHintR = stopR + 120;
            const pulse = 0.5 + 0.5 * Math.sin(nowSec * 4.6 + tank.id);
            ctx.save();
            // Subtle outer deceleration field ring
            ctx.strokeStyle = `rgba(125, 211, 252, ${(0.11 + pulse * 0.05).toFixed(2)})`;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([12, 14]);
            ctx.beginPath();
            ctx.arc(tank.x, tank.y, outerHintR, nowSec * 0.35, nowSec * 0.35 + Math.PI * 2);
            ctx.stroke();

            // Inner Limitless freeze barrier where bullets stop dead right before touching Gojo!
            ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
            ctx.beginPath();
            ctx.arc(tank.x, tank.y, stopR, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `rgba(224, 242, 254, ${(0.42 + pulse * 0.22).toFixed(2)})`;
            ctx.lineWidth = 2.4;
            ctx.setLineDash([10, 7]);
            ctx.beginPath();
            ctx.arc(tank.x, tank.y, stopR, -nowSec * 1.1, -nowSec * 1.1 + Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          // Reflecter Path — Unmistakable Radiant Protagonist Aura + Infinity-Lite Bullet-Slowing Field!
          const spRef = tank.specialKey === 'reflectPower'
            ? (tank.specialLevel || 0)
            : (tank.reflectPowerLevel || 0);
          if (def.reflectAura) {
            const auraCfg = def.reflectAura;
            const auraCol = auraCfg.color || '#67e8f9';
            const auraAcc = auraCfg.accent || '#e0f2fe';
            const auraTier = Math.max(1, auraCfg.tier || 1);
            const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.8 + tank.id * 1.7);
            const flashBoost = Math.max(0, Math.min(1, tank.wallFlash || 0));

            ctx.save();
            ctx.globalAlpha = visAlpha;

            // 1. Infinity-lite Slowing Aura Zone (when unlocked on Tier 3+ Veil / Tier 4+ evolutions!)
            if (!auraCfg.visualOnly) {
              const auraR = (auraCfg.radius + spRef * 32) * Math.max(0.90, Math.min(1.50, tank.radius / 25));
              const fieldGrad = ctx.createRadialGradient(tank.x, tank.y, visualRadius * 0.9, tank.x, tank.y, auraR);
              fieldGrad.addColorStop(0, hexToRgba(auraCol, 0.16 + pulse * 0.05 + flashBoost * 0.08));
              fieldGrad.addColorStop(0.55, hexToRgba(auraCol, 0.075 + pulse * 0.03));
              fieldGrad.addColorStop(0.88, hexToRgba(auraAcc, 0.045));
              fieldGrad.addColorStop(1, hexToRgba(auraCol, 0));
              ctx.fillStyle = fieldGrad;
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, auraR, 0, Math.PI * 2);
              ctx.fill();

              // Outer rotating crystalline boundary ring
              ctx.strokeStyle = hexToRgba(auraCol, 0.34 + pulse * 0.16 + flashBoost * 0.22);
              ctx.lineWidth = 2.2 + Math.min(1.4, auraTier * 0.14);
              ctx.setLineDash([16, 11]);
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, auraR, nowSec * 0.42, nowSec * 0.42 + Math.PI * 2);
              ctx.stroke();

              // Counter-rotating mid-field spatial refraction ring
              ctx.strokeStyle = hexToRgba(auraAcc, 0.22 + pulse * 0.10);
              ctx.lineWidth = 1.5;
              ctx.setLineDash([8, 14]);
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, auraR * 0.68, -nowSec * 0.65, -nowSec * 0.65 + Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);

              // Sweeping luminous energy-ribbon arcs along the Aura perimeter
              const ribbonCount = Math.min(5, 2 + Math.floor(auraTier / 2));
              ctx.lineCap = 'round';
              ctx.strokeStyle = hexToRgba(auraAcc, 0.48 + pulse * 0.20);
              ctx.lineWidth = 2.6;
              for (let ri = 0; ri < ribbonCount; ri++) {
                const rStart = nowSec * (0.75 + (ri % 2) * 0.22) + (ri / ribbonCount) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(tank.x, tank.y, auraR - 3, rStart, rStart + 0.46);
                ctx.stroke();
              }
            }

            // 2. Signature Protagonist Aura Halo & Orbiting Diamond Sparks (on EVERY Reflecter from Lv 20 → Lv 200!)
            const haloR = visualRadius * (1.68 + Math.min(0.55, auraTier * 0.055) + pulse * 0.10);
            const haloGrad = ctx.createRadialGradient(tank.x, tank.y, visualRadius * 0.72, tank.x, tank.y, haloR);
            haloGrad.addColorStop(0, hexToRgba(auraCol, 0.34 + pulse * 0.12 + flashBoost * 0.18));
            haloGrad.addColorStop(0.58, hexToRgba(auraCol, 0.14 + pulse * 0.06));
            haloGrad.addColorStop(1, hexToRgba(auraCol, 0));
            ctx.fillStyle = haloGrad;
            ctx.beginPath();
            ctx.arc(tank.x, tank.y, haloR, 0, Math.PI * 2);
            ctx.fill();

            // Crisp counter-rotating inner aura ring hugging the hull
            ctx.strokeStyle = hexToRgba(auraAcc, 0.42 + pulse * 0.24 + flashBoost * 0.24);
            ctx.lineWidth = 1.9 + Math.min(1.2, auraTier * 0.12);
            ctx.setLineDash([7, 6]);
            ctx.beginPath();
            ctx.arc(tank.x, tank.y, visualRadius * (1.28 + pulse * 0.05), -nowSec * 1.45, -nowSec * 1.45 + Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            // Orbiting radiant Aura diamond sparks & rising energy motes
            const sparkCount = Math.min(10, 3 + auraTier);
            for (let si = 0; si < sparkCount; si++) {
              const frac = si / sparkCount;
              const orbAng = nowSec * (1.15 + (si % 3) * 0.28) * (si % 2 === 0 ? 1 : -1) + frac * Math.PI * 2 + tank.id;
              const wave = 0.5 + 0.5 * Math.sin(nowSec * 3.4 + si * 2.1);
              const orbR = visualRadius * (1.22 + wave * (0.48 + auraTier * 0.045));
              const sx = tank.x + Math.cos(orbAng) * orbR;
              const sy = tank.y + Math.sin(orbAng) * orbR;
              const sz = 2.6 + Math.min(2.6, auraTier * 0.26) * (0.65 + wave * 0.5);
              ctx.fillStyle = si % 2 === 0 ? auraAcc : auraCol;
              drawStarPoly(ctx, sx, sy, sz * 1.35, sz * 0.45, 4, orbAng);
              ctx.fill();
            }
            ctx.restore();
          }

          const cosm = isMe ? this.cosmetics : null;
          const effBarrelColor = tank.barrelColor || (cosm && cosm.barrelFill) || theme.barrel;
          drawTankVector(ctx, {
            def,
            x: tank.x,
            y: tank.y,
            radius: visualRadius,
            angle: tank.angle,
            spinAngle: tank.spinAngle,
            color: bodyColor,
            barrelColor: effBarrelColor,
            strokeColor: theme.stroke,
            recoilArr: tank.barrelRecoil,
            turretAngles: tank.turretAngles,
            bloatCharge: bloatRatio,
            bandanaOff: !!tank.gojoBandanaOff,
            alpha: visAlpha,
            hitFlash: tank.hitFlash,
            lineWidth: visualRadius > 42 ? 4 : 3,
          });

          // Reflecter Path — Curved Crystalline Mirror Wall Arc(s) with sliding specular glare & impact flash!
          if (def.reflectWall && Array.isArray(def.reflectWall.walls) && def.reflectWall.walls.length) {
            const wCfg = def.reflectWall;
            const mCol = wCfg.color || '#67e8f9';
            const wallR = tank.radius * (wCfg.distMult || 2.15) + 8;
            const halfArc = Math.min(Math.PI, ((wCfg.arcDeg || 108) + spRef * 10) * 0.5 * (Math.PI / 180));
            const flash = Math.max(0, Math.min(1, tank.wallFlash || 0));
            const coreCol = flash > 0.08 ? lightenHex(mCol, 0.35 + flash * 0.55) : mCol;

            ctx.save();
            ctx.globalAlpha = visAlpha;
            ctx.lineCap = 'round';
            for (let wi = 0; wi < wCfg.walls.length; wi++) {
              const centerA = tank.angle + wCfg.walls[wi];
              const a0 = centerA - halfArc;
              const a1 = centerA + halfArc;

              // 1. Soft prismatic outer glow (flares dramatically on parry impact!)
              ctx.strokeStyle = hexToRgba(flash > 0.3 ? '#ffffff' : mCol, 0.24 + flash * 0.42);
              ctx.lineWidth = 17 + flash * 9;
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, wallR, a0, a1);
              ctx.stroke();

              // 2. Dark crystal bevel rim (Diep-crisp outline)
              ctx.strokeStyle = darkenHex(mCol, 0.46);
              ctx.lineWidth = 10.6;
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, wallR, a0, a1);
              ctx.stroke();

              // 3. Reflective crystal glass body
              ctx.strokeStyle = coreCol;
              ctx.lineWidth = 6.2;
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, wallR, a0, a1);
              ctx.stroke();

              // 4. Animated sliding white mirror-sheen glint sweeping back & forth along the curved glass!
              const sweep = Math.sin(nowSec * 2.6 + wi * 1.9 + tank.id) * 0.55;
              const gMid = centerA + sweep * halfArc;
              const gSpan = Math.max(0.10, Math.min(0.42, halfArc * 0.36));
              ctx.strokeStyle = `rgba(255, 255, 255, ${(0.70 + flash * 0.30).toFixed(2)})`;
              ctx.lineWidth = 2.8 + flash * 1.4;
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, wallR, Math.max(a0, gMid - gSpan), Math.min(a1, gMid + gSpan));
              ctx.stroke();

              // 5. Crisp diamond crystal end-caps on open mirror arcs
              if (halfArc < Math.PI * 0.96) {
                const capSize = 6.2 + flash * 2.2;
                const endAngles = [a0, a1];
                for (let ei = 0; ei < 2; ei++) {
                  const ea = endAngles[ei];
                  const ex = tank.x + Math.cos(ea) * wallR;
                  const ey = tank.y + Math.sin(ea) * wallR;
                  ctx.fillStyle = '#ffffff';
                  ctx.strokeStyle = darkenHex(mCol, 0.46);
                  ctx.lineWidth = 1.8;
                  drawRegularPoly(ctx, ex, ey, capSize, 4, ea);
                  ctx.fill();
                  ctx.stroke();
                }
              }
            }
            ctx.restore();
          }

          // Unlockable Diep-Clean Player Cosmetics (crisp muzzle cuff + subtle hull rim / crest)
          if (cosm && visAlpha >= 0.12) {
            if (cosm.barrelCuff && def.barrels && def.barrels.length && def.barrels.length <= 14) {
              ctx.save();
              ctx.globalAlpha = visAlpha;
              ctx.translate(tank.x, tank.y);
              ctx.rotate(tank.angle);
              for (let bi = 0; bi < def.barrels.length; bi++) {
                const br = def.barrels[bi];
                if (br.decorative) continue;
                const rec = (tank.barrelRecoil && tank.barrelRecoil[bi]) ? tank.barrelRecoil[bi] * visualRadius * 0.18 : 0;
                const len = visualRadius * (br.length || 1.85) - rec;
                const wid = visualRadius * (br.width || 0.84);
                const cuffW = Math.max(4, Math.min(8, len * 0.16));
                ctx.save();
                ctx.rotate(br.angle || 0);
                ctx.translate((br.offsetX || 0) * visualRadius, (br.offsetY || 0) * visualRadius);
                ctx.fillStyle = cosm.barrelCuff;
                ctx.strokeStyle = theme.stroke;
                ctx.lineWidth = 2.0;
                ctx.fillRect(Math.max(visualRadius * 0.72, len - cuffW - 3), -wid * 0.5, cuffW, wid);
                ctx.strokeRect(Math.max(visualRadius * 0.72, len - cuffW - 3), -wid * 0.5, cuffW, wid);
                ctx.restore();
              }
              ctx.restore();
            }
            if (cosm.hullTrim === 'double_rim') {
              ctx.save();
              ctx.globalAlpha = visAlpha * 0.55;
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, visualRadius * 0.74, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            } else if (cosm.hullTrim === 'hex_bezel') {
              ctx.save();
              ctx.globalAlpha = visAlpha * 0.62;
              ctx.strokeStyle = theme.stroke;
              ctx.lineWidth = 2.4;
              drawRegularPoly(ctx, tank.x, tank.y, visualRadius * 0.76, 8, tank.spinAngle * 0.45);
              ctx.stroke();
              ctx.restore();
            } else if (cosm.hullTrim === 'tesseract_halo') {
              ctx.save();
              ctx.globalAlpha = visAlpha * 0.65;
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = 2.2;
              ctx.setLineDash([7, 6]);
              ctx.beginPath();
              ctx.arc(tank.x, tank.y, visualRadius + 7.5, nowSec * 0.9, nowSec * 0.9 + Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            } else if (cosm.hullTrim === 'crown_crest') {
              ctx.save();
              ctx.globalAlpha = visAlpha;
              const cy = tank.y - visualRadius - 14;
              ctx.translate(tank.x, cy);
              ctx.fillStyle = '#facc15';
              ctx.strokeStyle = '#555555';
              ctx.lineWidth = 2.0;
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(-9, 5);
              ctx.lineTo(-10, -5);
              ctx.lineTo(-4, 0);
              ctx.lineTo(0, -7);
              ctx.lineTo(4, 0);
              ctx.lineTo(10, -5);
              ctx.lineTo(9, 5);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
          }

          // Gojo Hollow Purple Convergence Windup: Blue & Red orbs spiraling rapidly together in front of Gojo!
          if (def.gojo && (tank.gojoPurpleCharge || 0) > 0) {
            const prog = Math.max(0, Math.min(1, 1 - tank.gojoPurpleCharge / 0.30));
            const fx = tank.x + Math.cos(tank.angle) * (visualRadius * 2.45);
            const fy = tank.y + Math.sin(tank.angle) * (visualRadius * 2.45);
            const sep = (1 - prog) * (visualRadius * 1.9 + 24);
            const spin = nowSec * 18 + prog * 9;
            const orbR = 13 + prog * 15;
            ctx.save();
            // Expanding violet fusion core at midpoint
            ctx.fillStyle = `rgba(168, 85, 247, ${(0.25 + prog * 0.55).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(fx, fy, 10 + prog * 46, 0, Math.PI * 2);
            ctx.fill();
            // Spiraling Lapse: Blue orb
            const bx = fx + Math.cos(spin) * sep;
            const by = fy + Math.sin(spin) * sep;
            ctx.fillStyle = '#38bdf8';
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(bx, by, orbR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Spiraling Reversal: Red orb
            const rx = fx - Math.cos(spin) * sep;
            const ry = fy - Math.sin(spin) * sep;
            ctx.fillStyle = '#ef4444';
            ctx.strokeStyle = '#fecaca';
            ctx.beginPath();
            ctx.arc(rx, ry, orbR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        // Full-pressure pulsing halo ring when Tier 4+ evolved Bloated bar reaches 100% (starter Tier 3 Bloated stays minimalist Diep-clean!)
        if (def.bloated && !(typeof def.tier === 'number' && def.tier <= 3) && bloatRatio >= 0.96 && visAlpha >= 0.08) {
          ctx.save();
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 9.0 + tank.id);
          ctx.globalAlpha = visAlpha * (0.42 + pulse * 0.36);
          ctx.strokeStyle = lightenHex(def.bloated.color || '#38bdf8', 0.25);
          ctx.lineWidth = 2.6 + pulse * 1.2;
          ctx.beginPath();
          ctx.arc(tank.x, tank.y, visualRadius + 5.5 + pulse * 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Mimic Fake Collectible XP Cannon ("Food Mode"): appears right above cloaked Mimic while standing still, vanishes when moving!
        if (def.mimicCannon && (tank.mimicAlpha || 0) > 0.03) {
          const mAlpha = tank.mimicAlpha;
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.8 + tank.id);
          const sweep = Math.sin(nowSec * 2.1 + tank.id * 1.7);
          const len = Math.max(32, tank.radius * 1.42);
          const wid = Math.max(16, tank.radius * 0.66);
          const hl = len * 0.5;
          const hw = wid * 0.5;
          const rawMetal = theme.barrel;
          const baseMetal = lightenHex(rawMetal, 0.08 + pulse * 0.12);
          const darkMetal = darkenHex(rawMetal, 0.22);
          const haloCol = lightenHex(rawMetal, 0.62);

          ctx.save();
          ctx.translate(tank.x, tank.y - tank.radius * 0.22);
          ctx.rotate(tank.mimicSpin || 0);
          ctx.lineJoin = 'round';

          // Exact match to real broken-off XP cannon pickups (neutral silver shimmer, ZERO red!)
          ctx.globalAlpha = mAlpha * (0.28 + pulse * 0.24);
          ctx.strokeStyle = haloCol;
          ctx.lineWidth = 4.6 + pulse * 2.4;
          ctx.beginPath();
          ctx.rect(-hl, -hw, len, wid);
          ctx.stroke();

          ctx.globalAlpha = mAlpha;
          ctx.fillStyle = baseMetal;
          ctx.beginPath();
          ctx.rect(-hl, -hw, len, wid);
          ctx.fill();

          ctx.save();
          ctx.beginPath();
          ctx.rect(-hl, -hw, len, wid);
          ctx.clip();
          ctx.fillStyle = darkMetal;
          ctx.globalAlpha = mAlpha * 0.52;
          ctx.fillRect(-hl, -hw * 1.15, Math.max(5, len * 0.20), wid * 2.3);
          ctx.rotate(-0.45);
          const bandX = sweep * len * 0.62;
          const bandW = Math.max(6, wid * 0.58);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
          ctx.globalAlpha = mAlpha * (0.50 + pulse * 0.42);
          ctx.fillRect(bandX - bandW * 0.5, -len, bandW, len * 2);
          ctx.restore();

          ctx.globalAlpha = mAlpha;
          ctx.strokeStyle = theme.stroke;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.rect(-hl, -hw, len, wid);
          ctx.stroke();

          ctx.globalAlpha = mAlpha * 0.62;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-hl, -hw * 0.42);
          ctx.lineTo(-hl + Math.min(8, len * 0.18), 0);
          ctx.lineTo(-hl, hw * 0.42);
          ctx.stroke();
          ctx.restore();
        }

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

        // Purple snare/slow ring when caught in Stratagier traps, tripwires, or stasis gates!
        if ((tank.slowTimer || 0) > 0 && visAlpha >= 0.08) {
          ctx.save();
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
          ctx.lineWidth = 3.0;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.arc(tank.x, tank.y, tank.radius + 6, -nowSec * 2.8, -nowSec * 2.8 + Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Admin Bullet-Clearing Shield Aura halo
        if (isMe && engine.admin.shieldAura) {
          const auraR = tank.radius * 2.55 + 42;
          ctx.save();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
          ctx.beginPath();
          ctx.arc(tank.x, tank.y, auraR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.78)';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([16, 10]);
          ctx.beginPath();
          ctx.arc(tank.x, tank.y, auraR, nowSec * 1.4, nowSec * 1.4 + Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([8, 12]);
          ctx.beginPath();
          ctx.arc(tank.x, tank.y, auraR - 6, -nowSec * 1.9, -nowSec * 1.9 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Admin Magnet Vacuum subtle inward-pulsing ring
        if (isMe && engine.admin.magnetAll) {
          const pulseT = 1 - ((nowSec * 0.9) % 1);
          const magVisR = tank.radius + 32 + pulseT * 145;
          ctx.save();
          ctx.strokeStyle = `rgba(192, 132, 252, ${(0.45 * (1 - pulseT)).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(tank.x, tank.y, magVisR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Unlimited Void Permanent Stun VFX on frozen victims (rings + ∞ STUNNED indicator!)
      if (tank.domainStunned && visAlpha >= 0.08) {
        const sr = tank.radius + 9;
        ctx.save();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
        ctx.lineWidth = 3.0;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, sr, nowSec * 1.2, nowSec * 1.2 + Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, sr + 6, -nowSec * 1.6, -nowSec * 1.6 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '800 11px Ubuntu, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#0f172a';
        ctx.fillStyle = '#e0f2fe';
        const tagY = tank.y - tank.radius - 33;
        ctx.strokeText('∞ STUNNED', tank.x, tagY);
        ctx.fillText('∞ STUNNED', tank.x, tagY);
        ctx.restore();
      }

      // Name, Boss Tag, Online Human Badge, Optional Admin Bot AI Tag, Health Bar & Scavenger Colored Stomach Bar
      if (visAlpha > 0.14) {
        ctx.save();
        ctx.globalAlpha = visAlpha;
        const isBossCore = !!def.smolBossCore;
        const labelOffsetR = isBossCore
          ? (tank.radius + 14)
          : isSmolSquad
          ? Math.max(46, tank.radius * (tank.smolUnits.length > 24 ? 2.85 : tank.smolUnits.length > 16 ? 2.65 : tank.smolUnits.length > 8 ? 2.45 : 2.15))
          : tank.radius;
        if (!isMe || tank.isBoss) {
          ctx.font = `700 ${(tank.isBoss || isBossCore) ? 18 : 13}px Ubuntu, sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#333333';
          ctx.fillStyle = (tank.isBoss || isBossCore) ? '#ffe869' : tank.isRemotePlayer ? '#7dd3fc' : '#ffffff';
          const ny = tank.y - labelOffsetR - ((tank.isBoss || isBossCore) ? 14 : 10);
          const dispName = tank.isRemotePlayer ? `★ ${tank.name}` : tank.name;
          ctx.strokeText(dispName, tank.x, ny);
          ctx.fillText(dispName, tank.x, ny);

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

        if (isSmolSquad && isBossCore) {
          // Massive Boss HP bar + Escort Fleet segmented status bar beneath Giga Mothership!
          const bossBarW = Math.max(118, tank.radius * 1.72);
          this.drawHealthBar(ctx, tank.x, tank.y + tank.radius + 18, bossBarW, tank.hp / Math.max(1, tank.maxHp));
          const anyEscortHurt = tank.smolUnits.some((u) => !u.alive || u.hp < u.maxHp * 0.995);
          if (isMe || anyEscortHurt) {
            const escortBarW = Math.max(82, Math.min(180, tank.smolUnits.length * 10.5));
            this.drawSegmentedHealthBar(ctx, tank.x, tank.y + tank.radius + 30, escortBarW, tank.smolUnits);
          }
        } else if (isSmolSquad) {
          const anyDamagedOrDead = tank.smolUnits.some((u) => !u.alive || u.hp < u.maxHp * 0.995);
          if (isMe || anyDamagedOrDead) {
            const nUnits = tank.smolUnits.length;
            const barW = Math.max(58, Math.min(216, nUnits * (nUnits > 24 ? 6.6 : nUnits > 16 ? 7.6 : nUnits > 8 ? 10 : 18)));
            this.drawSegmentedHealthBar(ctx, tank.x, tank.y + labelOffsetR + 12, barW, tank.smolUnits);
          }
        } else {
          const bloatRatio = def.bloated ? Math.max(0, Math.min(1, tank.bloatCharge || 0)) : 0;
          const barAnchorR = def.bloated ? tank.radius * (1 + bloatRatio * (def.bloated.maxSwell ?? 0.14)) : tank.radius;
          const showHp = tank.hp < tank.maxHp || tank.isBoss;
          if (showHp) {
            this.drawHealthBar(ctx, tank.x, tank.y + barAnchorR + 11, Math.max(38, tank.radius * 1.9), tank.hp / tank.maxHp);
          }
          // Pressurized Bloat / Charge Bar right beneath Bloated tanks (fills when idle, drains on burst!)
          if (def.bloated) {
            const bw = Math.max(46, tank.radius * 2.15);
            const by = tank.y + barAnchorR + (showHp ? 21 : 11);
            this.drawBloatBar(ctx, tank.x, by, bw, bloatRatio, def.bloated.color || '#38bdf8', nowSec);
          }
          // Compact Mini Circular Shotgun Charge Dial neatly UNDER the tank (fills 0° -> 360°, holds 100% forever!)
          if (def.shotgun) {
            const sgRatio = Math.max(0, Math.min(1, tank.shotgunCharge || 0));
            if (isMe || sgRatio > 0.01) {
              const dialR = Math.max(7.5, Math.min(tank.radius > 70 ? 13.0 : 10.5, tank.radius * 0.30));
              const extraY = (showHp ? 23 : 8) + (def.bloated ? 11 : 0);
              const dialY = tank.y + barAnchorR + extraY + dialR + 2.5;
              this.drawShotgunRing(
                ctx,
                tank.x,
                dialY,
                dialR,
                sgRatio,
                def.shotgun.ringColor || '#fbbf24',
                nowSec,
                !!def.shotgun.slugCore,
                visAlpha,
              );
            }
          }
          // Clean Multi-Colored Stomach Storage Bar below Scavenger (first eatSlots items actively digesting, extras queued!)
          if (def.scavenger && tank.stomach && tank.stomach.length > 0) {
            const bw = Math.max(46, tank.radius * 2.15);
            const bh = 6.5;
            const bx = tank.x - bw * 0.5;
            const by = tank.y + tank.radius + (showHp ? 21 : 11);
            const cap = Math.max(1, tank.stomachCap || 12);
            const eatSlots = tank.eatSlots || (3 + (def.scavCfg?.extraEatSlots || 0) + (tank.specialKey === 'eatCount' ? (tank.specialLevel || 0) : 0));

            ctx.fillStyle = '#333842';
            ctx.beginPath();
            ctx.roundRect(bx - 1.5, by - 1.5, bw + 3, bh + 3, 4);
            ctx.fill();

            let curX = bx;
            for (let i = 0; i < tank.stomach.length; i++) {
              const it = tank.stomach[i];
              const segW = Math.min(bx + bw - curX, (it.size / cap) * bw);
              if (segW <= 0.4) continue;
              // Queued items beyond active eatSlots render darker; white bar marks the active-digestion boundary!
              ctx.fillStyle = i < eatSlots ? (it.color || '#ffe869') : darkenHex(it.color || '#ffe869', 0.28);
              ctx.fillRect(curX, by, segW, bh);
              if (i > 0) {
                ctx.fillStyle = i === eatSlots ? '#ffffff' : 'rgba(0,0,0,0.45)';
                ctx.fillRect(curX, by, i === eatSlots ? 1.6 : 1.2, bh);
              }
              curX += segW;
            }
          }
        }
        ctx.restore();
      }
    }

    // 8B. Battle Royale Shrinking Storm Danger Zone (single crisp evenodd mask + next safe zone ring!)
    if (engine.royale) {
      const r = engine.royale;
      ctx.save();
      ctx.fillStyle = 'rgba(225, 29, 72, 0.22)';
      ctx.beginPath();
      const pad = 2600;
      ctx.rect(-pad, -pad, engine.arenaW + pad * 2, engine.arenaH + pad * 2);
      ctx.arc(r.centerX, r.centerY, Math.max(2, r.radius), 0, Math.PI * 2, true);
      ctx.fill('evenodd');

      // Bold storm edge line
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(r.centerX, r.centerY, Math.max(2, r.radius), 0, Math.PI * 2);
      ctx.stroke();

      // Next safe circle preview ring
      if (r.nextRadius > 10 && r.nextRadius < r.radius - 12) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([22, 16]);
        ctx.beginPath();
        ctx.arc(r.nextCenterX, r.nextCenterY, r.nextRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    ctx.restore(); // end world camera

    // 9. Leader Arrow pointing toward #1 tank (classic Diep.io HUD cue!)
    const leader = engine.getLeader();
    if (leader && engine.player && engine.player.alive && leader.id !== engine.player.id) {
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

    // 10. Live Minimap (silky 30Hz using cached HiDPI static walls/bases backdrop!)
    if (this.miniCtx && (this.lastMiniTime < 0 || nowSec - this.lastMiniTime >= 0.032)) {
      this.lastMiniTime = nowSec;
      this.renderMinimap(engine, nowSec);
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

  // Dedicated Pressurized Bloat Bar (fills smoothly while idle, drains during cluster spurts, shows spurt-zone notches!)
  drawBloatBar(ctx, cx, y, width, ratio, accent = '#38bdf8', nowSec = 0) {
    const r = Math.max(0, Math.min(1, ratio));
    const h = 6.5;
    const x = cx - width * 0.5;
    const isFull = r >= 0.98;
    const pulse = isFull ? (0.5 + 0.5 * Math.sin(nowSec * 10)) : 0;

    ctx.fillStyle = '#2d333f';
    ctx.beginPath();
    ctx.roundRect(x - 1.5, y - 1.5, width + 3, h + 3, 4);
    ctx.fill();

    if (r > 0.005) {
      ctx.fillStyle = isFull ? lightenHex(accent, 0.25 + pulse * 0.20) : accent;
      ctx.beginPath();
      ctx.roundRect(x, y, Math.max(3, width * r), h, 3);
      ctx.fill();
    }

    // Crisp spurt-pressure zone tick marks at 25%, 50%, 75%
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    for (let k = 1; k <= 3; k++) {
      ctx.fillRect(x + width * (k * 0.25) - 0.5, y, 1, h);
    }

    if (isFull) {
      ctx.strokeStyle = `rgba(224, 242, 254, ${(0.55 + pulse * 0.40).toFixed(2)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x - 1.5, y - 1.5, width + 3, h + 3, 4);
      ctx.stroke();
    }
  }

  // Compact Mini Circular Shotgun Charge Dial underneath the tank: fills smoothly 0° -> 360° while holding click, pulses READY at 100%!
  drawShotgunRing(ctx, cx, cy, dialR, ratio, accent = '#fbbf24', nowSec = 0, hasSlugCore = false, alpha = 1) {
    const r = Math.max(0, Math.min(1, ratio));
    const ringR = Math.max(6.5, dialR);
    const trackW = Math.max(2.6, Math.min(4.0, ringR * 0.34));
    const startA = -Math.PI * 0.5;
    const isFull = r >= 0.995;
    const nearFull = r >= 0.85;
    const pulse = nearFull ? (0.5 + 0.5 * Math.sin(nowSec * (isFull ? 11 : 14))) : 0;

    ctx.save();
    ctx.globalAlpha = alpha * (r > 0.005 ? 0.96 : 0.62);

    // Compact recessed dark circular dial disc behind the ring
    ctx.fillStyle = 'rgba(34, 39, 49, 0.78)';
    ctx.beginPath();
    ctx.arc(cx, cy, ringR + trackW * 0.5 + 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Subtle pulsing outer rim glow when holding a 100% READY blast!
    if (isFull) {
      ctx.strokeStyle = lightenHex(accent, 0.30);
      ctx.lineWidth = 1.6 + pulse * 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR + trackW * 0.5 + 2.1 + pulse * 0.9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Inner subtle empty ring track
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = trackW * 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Active clockwise charge arc!
    if (r > 0.005) {
      ctx.strokeStyle = isFull ? lightenHex(accent, 0.24 + pulse * 0.22) : nearFull ? lightenHex(accent, 0.14) : accent;
      ctx.lineWidth = trackW + (isFull ? 0.4 + pulse * 0.5 : 0);
      ctx.lineCap = isFull ? 'butt' : 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, startA, startA + Math.PI * 2 * r);
      ctx.stroke();
    }

    // Subtle quarter tick notches (12, 3, 6, 9 o'clock)
    ctx.strokeStyle = 'rgba(18, 22, 30, 0.60)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'butt';
    for (let k = 0; k < 4; k++) {
      const a = startA + k * Math.PI * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (ringR - trackW * 0.52), cy + Math.sin(a) * (ringR - trackW * 0.52));
      ctx.lineTo(cx + Math.cos(a) * (ringR + trackW * 0.52), cy + Math.sin(a) * (ringR + trackW * 0.52));
      ctx.stroke();
    }

    // Glowing center pip when held at 100% READY (hold forever -> release to blast!)
    if (isFull) {
      ctx.fillStyle = lightenHex(accent, 0.35 + pulse * 0.25);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.4, ringR * (0.34 + pulse * 0.08)), 0, Math.PI * 2);
      ctx.fill();
    } else if (r > 0.005) {
      // Subtle center dot scaling slightly while charging
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.4, ringR * 0.18), 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional Breacher / Rail / Howitzer Slug lock-in dot at 58% charge!
    if (hasSlugCore) {
      const sa = startA + Math.PI * 2 * 0.58;
      ctx.fillStyle = r >= 0.58 ? '#ffffff' : 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(sa) * ringR, cy + Math.sin(sa) * ringR, r >= 0.58 ? 2.1 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Visually split segmented HP bar for Smol squads (alive segments glow green; dead regenerating slots charge sky-blue!)
  drawSegmentedHealthBar(ctx, cx, y, width, units) {
    const n = Math.max(1, units.length);
    const h = 7;
    const x = cx - width * 0.5;
    ctx.fillStyle = COLORS.hpBg;
    ctx.beginPath();
    ctx.roundRect(x - 1.5, y - 1.5, width + 3, h + 3, 4);
    ctx.fill();

    const segW = width / n;
    const divW = n > 24 ? 0.6 : n > 16 ? 0.8 : n > 10 ? 1.0 : 1.6;
    const halfDiv = divW * 0.5;
    for (let i = 0; i < n; i++) {
      const u = units[i];
      const sx = x + i * segW;
      const innerW = Math.max(1, segW - divW);
      const maxH = Math.max(0.01, u.maxHp || 1);
      if (u.alive) {
        const frac = Math.max(0, Math.min(1, (u.hp || 0) / maxH));
        if (frac > 0) {
          ctx.fillStyle = COLORS.hpGreen;
          ctx.fillRect(sx + halfDiv, y, innerW * frac, h);
        }
      } else {
        const regenFrac = Math.max(0, Math.min(1, (u.regenCharge || 0) / maxH));
        if (regenFrac > 0) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sx + halfDiv, y, innerW * regenFrac, h);
        }
      }
      if (i > 0) {
        ctx.fillStyle = '#1e222a';
        ctx.fillRect(sx - halfDiv, y - 0.5, divW, h + 1);
      }
    }
  }

  _ensureMiniStaticCache(engine, mw, mh, dpr) {
    const wCount = engine.walls ? engine.walls.length : 0;
    const bCount = engine.teamBases ? engine.teamBases.length : 0;
    const firstWall = wCount ? `${Math.round(engine.walls[0].x)},${Math.round(engine.walls[0].y)}` : '';
    const key = `${engine.arenaW}x${engine.arenaH}|${engine.mode?.id}|${wCount}:${firstWall}|${bCount}|${this.themeName}|${engine._staticVer || 0}`;
    if (this._miniStaticCanvas && this._miniStaticKey === key) return this._miniStaticCanvas;

    const physW = mw * dpr;
    const physH = mh * dpr;
    if (!this._miniStaticCanvas) {
      this._miniStaticCanvas = document.createElement('canvas');
    }
    this._miniStaticCanvas.width = physW;
    this._miniStaticCanvas.height = physH;
    this._miniStaticKey = key;

    const sctx = this._miniStaticCanvas.getContext('2d');
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, mw, mh);

    const sx = mw / Math.max(1, engine.arenaW);
    const sy = mh / Math.max(1, engine.arenaH);

    // Subtle Pentagon nest marker — or Giant map's 4 Purple Sanctuaries + Green Radioactive Core!
    if (engine.mode?.giant && engine.purpleZones && engine.purpleZones.length) {
      for (let i = 0; i < engine.purpleZones.length; i++) {
        const pz = engine.purpleZones[i];
        const px = pz.x * sx;
        const py = pz.y * sy;
        const pr = Math.max(4, pz.r * sx);
        sctx.fillStyle = 'rgba(168, 85, 247, 0.30)';
        sctx.beginPath();
        sctx.arc(px, py, pr, 0, Math.PI * 2);
        sctx.fill();
        sctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
        sctx.lineWidth = 1.2;
        sctx.stroke();
      }
      if (engine.radioactiveZone) {
        const rz = engine.radioactiveZone;
        const rx = rz.x * sx;
        const ry = rz.y * sy;
        const rr = Math.max(6, rz.r * sx);
        sctx.fillStyle = 'rgba(57, 255, 20, 0.28)';
        sctx.beginPath();
        sctx.arc(rx, ry, rr, 0, Math.PI * 2);
        sctx.fill();
        sctx.strokeStyle = 'rgba(34, 197, 94, 0.85)';
        sctx.lineWidth = 1.4;
        sctx.stroke();
      }
    } else {
      sctx.fillStyle = 'rgba(118, 141, 252, 0.16)';
      sctx.beginPath();
      sctx.arc(mw * 0.5, mh * 0.5, mw * 0.12, 0, Math.PI * 2);
      sctx.fill();
    }

    // Team bases (pixel-snapped so edges never shimmer!)
    if (bCount) {
      for (let i = 0; i < bCount; i++) {
        const base = engine.teamBases[i];
        sctx.fillStyle = (base.color || '#00b2e1') + '55';
        sctx.fillRect(
          Math.round(base.x * sx),
          Math.round(base.y * sy),
          Math.max(1, Math.round(base.w * sx)),
          Math.max(1, Math.round(base.h * sy))
        );
      }
    }

    // Maze walls (pixel-snapped clean rectangles — zero sub-pixel flicker!)
    if (wCount) {
      sctx.fillStyle = this.themeName === 'dark' ? 'rgba(148, 163, 184, 0.58)' : 'rgba(78, 82, 92, 0.74)';
      for (let i = 0; i < wCount; i++) {
        const wall = engine.walls[i];
        const wx = Math.floor(wall.x * sx);
        const wy = Math.floor(wall.y * sy);
        const ww = Math.max(2, Math.ceil((wall.x + wall.w) * sx) - wx);
        const wh = Math.max(2, Math.ceil((wall.y + wall.h) * sy) - wy);
        sctx.fillRect(wx, wy, ww, wh);
      }
    }

    return this._miniStaticCanvas;
  }

  renderMinimap(engine, nowSec = 0) {
    const mctx = this.miniCtx;
    if (!mctx || !engine.arenaW || !engine.arenaH) return;
    const mw = this._miniLogical || 160;
    const mh = this._miniLogical || 160;
    const dpr = this._miniDpr || 2;
    const sx = mw / engine.arenaW;
    const sy = mh / engine.arenaH;
    const clampM = (v, lim) => (v < 2 ? 2 : v > lim - 2 ? lim - 2 : v);

    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mctx.clearRect(0, 0, mw, mh);

    // Clip every dynamic indicator strictly inside minimap frame so nothing overflows or glitches!
    mctx.save();
    mctx.beginPath();
    mctx.rect(0, 0, mw, mh);
    mctx.clip();

    // 1. Blit cached HiDPI static arena layer (Nest, Bases, Maze Walls) in 1 crisp draw call
    const staticBg = this._ensureMiniStaticCache(engine, mw, mh, dpr);
    mctx.drawImage(staticBg, 0, 0, mw, mh);

    // 2. Destructible Asteroids
    if (engine.asteroids && engine.asteroids.length) {
      mctx.fillStyle = 'rgba(120, 128, 142, 0.78)';
      for (let i = 0; i < engine.asteroids.length; i++) {
        const ast = engine.asteroids[i];
        if (ast.hp <= 0 || !Number.isFinite(ast.x) || !Number.isFinite(ast.y)) continue;
        mctx.beginPath();
        mctx.arc(ast.x * sx, ast.y * sy, Math.max(1.5, ast.radius * sx), 0, Math.PI * 2);
        mctx.fill();
      }
    }

    // 3. Linked Teleporter Portals
    if (engine.portals && engine.portals.length) {
      mctx.lineWidth = 1.5;
      for (let i = 0; i < engine.portals.length; i++) {
        const pt = engine.portals[i];
        if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
        mctx.strokeStyle = pt.color || '#00b2e1';
        mctx.beginPath();
        mctx.arc(pt.x * sx, pt.y * sy, 2.7, 0, Math.PI * 2);
        mctx.stroke();
      }
    }

    // 4. Battle Royale Storm Circle & Next Safe Circle (guarded against NaN on Guests!)
    if (engine.royale) {
      const r = engine.royale;
      const rcx = Number.isFinite(r.centerX) ? r.centerX : (engine.arenaW * 0.5);
      const rcy = Number.isFinite(r.centerY) ? r.centerY : (engine.arenaH * 0.5);
      const rr = Number.isFinite(r.radius) ? Math.max(1, r.radius * sx) : mw;
      mctx.save();
      mctx.fillStyle = 'rgba(225, 29, 72, 0.24)';
      mctx.beginPath();
      mctx.rect(0, 0, mw, mh);
      mctx.arc(rcx * sx, rcy * sy, rr, 0, Math.PI * 2, true);
      mctx.fill('evenodd');
      mctx.strokeStyle = '#ff3b5c';
      mctx.lineWidth = 1.5;
      mctx.beginPath();
      mctx.arc(rcx * sx, rcy * sy, rr, 0, Math.PI * 2);
      mctx.stroke();
      if (Number.isFinite(r.nextCenterX) && Number.isFinite(r.nextCenterY) && Number.isFinite(r.nextRadius) && r.nextRadius > 10 && r.nextRadius < r.radius - 10) {
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        mctx.lineWidth = 1.1;
        mctx.setLineDash([3, 3]);
        mctx.beginPath();
        mctx.arc(r.nextCenterX * sx, r.nextCenterY * sy, r.nextRadius * sx, 0, Math.PI * 2);
        mctx.stroke();
        mctx.setLineDash([]);
      }
      mctx.restore();
    }

    // 5. Active Arena Event pulsing minimap ping (finite-checked!)
    if (engine.activeEvent && Number.isFinite(engine.activeEvent.zoneX) && Number.isFinite(engine.activeEvent.zoneY)) {
      const ev = engine.activeEvent;
      const pulse = 0.5 + 0.5 * Math.sin((nowSec || performance.now() * 0.001) * 5.2);
      const ex = clampM(ev.zoneX * sx, mw);
      const ey = clampM(ev.zoneY * sy, mh);
      const er = Math.max(5.0, (ev.zoneR || 420) * sx);
      mctx.save();
      mctx.strokeStyle = ev.color || '#facc15';
      mctx.lineWidth = 1.8;
      mctx.beginPath();
      mctx.arc(ex, ey, er + pulse * 3.0, 0, Math.PI * 2);
      mctx.stroke();
      mctx.fillStyle = ev.color || '#facc15';
      mctx.beginPath();
      mctx.arc(ex, ey, 3.0, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();
    }

    // 6. Teammates & Boss Pings
    const leader = engine._remoteLeader || engine.getLeader();
    const myId = engine.player ? engine.player.id : null;
    for (let i = 0; i < engine.tanks.length; i++) {
      const tank = engine.tanks[i];
      if (!tank.alive || !Number.isFinite(tank.x) || !Number.isFinite(tank.y)) continue;
      if (tank.isBoss) {
        mctx.fillStyle = '#ff3b5c';
        mctx.strokeStyle = '#ffe869';
        mctx.lineWidth = 1.4;
        mctx.beginPath();
        mctx.arc(clampM(tank.x * sx, mw), clampM(tank.y * sy, mh), 4.2, 0, Math.PI * 2);
        mctx.fill();
        mctx.stroke();
      } else if (tank.isMutant || tank.team === 'mutant') {
        mctx.fillStyle = '#39ff14';
        mctx.strokeStyle = '#14532d';
        mctx.lineWidth = 1.1;
        mctx.beginPath();
        mctx.arc(clampM(tank.x * sx, mw), clampM(tank.y * sy, mh), 2.8, 0, Math.PI * 2);
        mctx.fill();
        mctx.stroke();
      } else if (engine.mode.teams > 0 && engine.player && tank.team === engine.player.team && tank !== engine.player) {
        mctx.fillStyle = TEAM_COLORS[tank.team] || '#00b2e1';
        mctx.beginPath();
        mctx.arc(clampM(tank.x * sx, mw), clampM(tank.y * sy, mh), 2.2, 0, Math.PI * 2);
        mctx.fill();
      }
    }

    // 7. Reliable Full-Arena Leader Dot (works identically on Host AND Guests even outside viewport!)
    if (leader && leader.id !== myId && Number.isFinite(leader.x) && Number.isFinite(leader.y)) {
      mctx.fillStyle = '#ffe869';
      mctx.strokeStyle = '#333333';
      mctx.lineWidth = 1.2;
      mctx.beginPath();
      mctx.arc(clampM(leader.x * sx, mw), clampM(leader.y * sy, mh), 3.4, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();
    }

    // 8. Player directional triangle pointer (smooth 30Hz HiDPI!)
    const me = engine.player;
    if (me && me.alive && Number.isFinite(me.x) && Number.isFinite(me.y)) {
      const px = clampM(me.x * sx, mw);
      const py = clampM(me.y * sy, mh);
      mctx.save();
      mctx.translate(px, py);
      mctx.rotate(Number.isFinite(me.angle) ? me.angle : 0);
      mctx.fillStyle = '#111111';
      mctx.strokeStyle = '#ffffff';
      mctx.lineWidth = 1.2;
      mctx.beginPath();
      mctx.moveTo(5.2, 0);
      mctx.lineTo(-3.8, -3.4);
      mctx.lineTo(-3.8, 3.4);
      mctx.closePath();
      mctx.fill();
      mctx.stroke();
      mctx.restore();
    }

    mctx.restore();
  }
}
