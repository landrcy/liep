// Core constants, exact Diep.io color palettes (Classic + Dark Mode),
// Level 1–60 XP progression, polygon specs, and 5 game mode presets.

export const THEMES = {
  classic: {
    bg: '#cdcdcd',
    grid: '#c2c2c2',
    borderBg: '#b8b8b8',
    stroke: '#555555',
    barrel: '#999999',
    barrelDark: '#7a7a7a',
    wall: '#bbbbbb',
    wallStroke: '#555555',
    minimapBg: 'rgba(205, 205, 205, 0.80)',
    nestTint: 'rgba(118, 141, 252, 0.07)',
  },
  dark: {
    bg: '#161a24',
    grid: '#1e2433',
    borderBg: '#0e1118',
    stroke: '#090b10',
    barrel: '#8b95a8',
    barrelDark: '#697284',
    wall: '#2b3245',
    wallStroke: '#10141e',
    minimapBg: 'rgba(22, 26, 36, 0.86)',
    nestTint: 'rgba(118, 141, 252, 0.09)',
  },
};

export const COLORS = {
  player: '#00b2e1',
  enemy: '#f14e54',
  teamBlue: '#00b2e1',
  teamRed: '#f14e54',
  teamGreen: '#00e16e',
  teamPurple: '#bf7ff5',
  square: '#ffe869',
  triangle: '#fc7677',
  pentagon: '#768dfc',
  hexagon: '#5972f5',
  alphaPentagon: '#768dfc',
  crasher: '#f177dd',
  shinyGreen: '#89ff69',
  fallen: '#c0c0c0',
  guardian: '#f177dd',
  summoner: '#ffe869',
  defender: '#fc7677',
  arenaCloser: '#ffe869',
  voidBoss: '#292338',
  voidAccent: '#22d3ee',
  necroSquare: '#fcc376',
  triDrone: '#fc7677',
  pentaDrone: '#768dfc',
  railGlow: '#38bdf8',
  plasmaGlow: '#facc15',
  vortexGlow: '#a855f7',
  teslaGlow: '#67e8f9',
  hpGreen: '#85e37d',
  hpBg: '#555555',
};

export const TEAM_COLORS = {
  blue: '#00b2e1',
  red: '#f14e54',
  green: '#00e16e',
  purple: '#bf7ff5',
};

export const UPGRADE_CARD_COLORS = [
  '#6ef2ff',
  '#7ff59c',
  '#ff7d7d',
  '#ffe873',
  '#7b9dff',
  '#d28cff',
  '#ffab6b',
];

export const STAT_DEFS = [
  { key: 'regen',     label: 'Health Regen',       color: '#eeb690' },
  { key: 'maxHp',     label: 'Max Health',         color: '#ec6cf0' },
  { key: 'bodyDmg',   label: 'Body Damage',        color: '#9a6cf0' },
  { key: 'bulletSpd', label: 'Bullet Speed',       color: '#6c96f0' },
  { key: 'bulletPen', label: 'Bullet Penetration', color: '#f0d96c' },
  { key: 'bulletDmg', label: 'Bullet Damage',      color: '#f06c6c' },
  { key: 'reload',    label: 'Reload',             color: '#98f06c' },
  { key: 'moveSpd',   label: 'Movement Speed',     color: '#6cf0ec' },
];

export const GAME_MODES = {
  ffa: {
    id: 'ffa',
    label: 'FFA',
    desc: 'Massive 3× free-for-all arena — outfarm & outfight smart AI rivals and roaming bosses for #1.',
    arenaW: 12000,
    arenaH: 12000,
    botCount: 32,
    maxPolygons: 760,
    teams: 0,
    maze: false,
    bossInterval: 110,
  },
  '2tdm': {
    id: '2tdm',
    label: '2 Teams',
    desc: 'Blue vs. Red across a massive battlefield — push from home bases to conquer the Pentagon Nest.',
    arenaW: 12600,
    arenaH: 10500,
    botCount: 34,
    maxPolygons: 780,
    teams: 2,
    maze: false,
    bossInterval: 120,
  },
  '4tdm': {
    id: '4tdm',
    label: '4 Teams',
    desc: '4 corner factions (Blue, Red, Green, Purple) waging war across a huge 12,000px arena.',
    arenaW: 12000,
    arenaH: 12000,
    botCount: 36,
    maxPolygons: 820,
    teams: 4,
    maze: false,
    bossInterval: 120,
  },
  maze: {
    id: 'maze',
    label: 'Maze',
    desc: 'Sprawling tactical labyrinth of solid Diep walls — ambushes, trappers, and bouncing boomerangs shine.',
    arenaW: 10800,
    arenaH: 10800,
    botCount: 28,
    maxPolygons: 680,
    teams: 0,
    maze: true,
    bossInterval: 130,
  },
  sandbox: {
    id: 'sandbox',
    label: 'Sandbox',
    desc: 'Open testing grounds — press K to level up, L for the Admin Panel, and test every Tier 1–6 tank.',
    arenaW: 6400,
    arenaH: 6400,
    botCount: 0,
    maxPolygons: 220,
    teams: 0,
    maze: false,
    bossInterval: 99999,
  },
};

export const POLYGON_DEFS = {
  square:         { sides: 4, radius: 17, hp: 14,   bodyDmg: 8,  xp: 12,    color: COLORS.square,        spin: 0.35 },
  triangle:       { sides: 3, radius: 20, hp: 34,   bodyDmg: 10, xp: 30,    color: COLORS.triangle,      spin: 0.45 },
  pentagon:       { sides: 5, radius: 30, hp: 115,  bodyDmg: 14, xp: 145,   color: COLORS.pentagon,      spin: 0.25 },
  hexagon:        { sides: 6, radius: 46, hp: 480,  bodyDmg: 18, xp: 620,   color: COLORS.hexagon,       spin: 0.16 },
  alpha_pentagon: { sides: 5, radius: 92, hp: 2800, bodyDmg: 24, xp: 3200,  color: COLORS.alphaPentagon, spin: 0.08 },
  green_square:   { sides: 4, radius: 19, hp: 140,  bodyDmg: 10, xp: 1200,  color: COLORS.shinyGreen,    spin: 0.65, shiny: true },
  green_triangle: { sides: 3, radius: 22, hp: 300,  bodyDmg: 12, xp: 2600,  color: COLORS.shinyGreen,    spin: 0.70, shiny: true },
  green_pentagon: { sides: 5, radius: 34, hp: 1100, bodyDmg: 16, xp: 12000, color: COLORS.shinyGreen,    spin: 0.55, shiny: true },
  crasher:        { sides: 3, radius: 13, hp: 24,   bodyDmg: 11, xp: 20,    color: COLORS.crasher,       spin: 0, isCrasher: true },
  big_crasher:    { sides: 3, radius: 18, hp: 56,   bodyDmg: 14, xp: 45,    color: COLORS.crasher,       spin: 0, isCrasher: true },
  // Super-rare bigger, darker 3D shapes spawning in the center Pentagon Nest!
  cube3d:         { sides: 4, radius: 58, hp: 1650, bodyDmg: 22, xp: 5500,  color: '#b89624', spin: 0.42, dim: 3, mesh: 'cube',      label: '3D Square' },
  tetra3d:        { sides: 3, radius: 64, hp: 2200, bodyDmg: 24, xp: 8500,  color: '#a83236', spin: 0.48, dim: 3, mesh: 'pyramid',   label: '3D Triangle' },
  octa3d:         { sides: 8, radius: 80, hp: 3800, bodyDmg: 28, xp: 16500, color: '#3f4ca8', spin: 0.28, dim: 3, mesh: 'octaprism', label: '3D Octagon' },
  // Ultra-rare 4D Hypercube spawning in the center!
  tesseract4d:    { sides: 4, radius: 86, hp: 6200, bodyDmg: 32, xp: 45000, color: '#582aa3', spin: 0.36, dim: 4, mesh: 'tesseract', label: '4D Tesseract' },
};

// Level 1 -> 75 XP progression (T2 Lv15, T3 Lv30, T4 Lv45, T5 Apex Lv60, T6 Mythic Lv75!)
export const MAX_LEVEL = 75;
export const LEVEL_XP = (() => {
  const arr = [0, 0]; // index = level (1-based)
  let total = 0;
  for (let lvl = 2; lvl <= MAX_LEVEL; lvl++) {
    let step;
    if (lvl <= 15) {
      step = Math.round(6 + (lvl - 1) * 14 + Math.pow(lvl - 1, 2.02) * 1.45);
    } else if (lvl <= 30) {
      step = Math.round(140 + (lvl - 15) * 32 + Math.pow(lvl - 15, 1.85) * 2.2);
    } else if (lvl <= 45) {
      step = Math.round(680 + (lvl - 30) * 52 + Math.pow(lvl - 30, 1.72) * 3.1);
    } else if (lvl <= 60) {
      // Lv 46 -> 60 Apex climb
      step = Math.round(1580 + (lvl - 45) * 90 + Math.pow(lvl - 45, 1.55) * 5.2);
    } else {
      // Lv 61 -> 75 Mythic Final Tier climb
      step = Math.round(3100 + (lvl - 60) * 135 + Math.pow(lvl - 60, 1.45) * 6.5);
    }
    total += step;
    arr.push(total);
  }
  return arr;
})();

// Expanded Skill Point Schedule for 10/10 stat bars (13/13 Melee):
// +1 pt every level from 2..45 (44 pts at Lv 45), then +1 every 2 levels from 47..75 (59 pts at Lv 75!)
export function skillPointsForLevel(level) {
  const lv = Math.max(1, Math.min(MAX_LEVEL, level));
  if (lv <= 45) return lv - 1;
  return 44 + Math.floor((lv - 45) / 2);
}

export function levelFromXp(xp) {
  let lo = 1;
  let hi = MAX_LEVEL;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (LEVEL_XP[mid] <= xp) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export const BOT_NAMES = [
  'Sinbadx', 'CorruptX', 'ArenaKing', 'Spin2Team', 'OverlordMain',
  'PentagonHunt', 'GlassCannon', 'RamGod', 'SunKnight', 'RailSniper',
  'VortexLord', 'TrapperFort', 'BoosterJet', 'PrismCore', 'LiepPro',
  'NecroSwarm', 'OctoStorm', 'MiniFactory', 'ApexHunter', 'SpikeRush',
  'ZeroRecoil', 'SparkArc', 'ClusterPop', 'GigaTank', 'GhostStalker',
  'MegaChakram', 'NovaBurst', 'PixelAce', 'NestRaider', 'BulletWall',
  'ShySquare', 'TurboTri', 'HyperBeam', 'GravityWell', 'IronSmasher',
  'SilentScope', 'DroneKing', 'ShrapnelX', 'VoltRunner', 'CornerCamp',
  'AlphaChaser', 'GridWalker', 'RecoilSurf', 'PentaGreed', 'BountySeeker',
  'SquareMuncher', 'OrbitShield', 'LancerPrime',
];

export function darkenHex(hex, amount = 0.25) {
  const c = (hex || '#888888').replace('#', '');
  if (c.length !== 6) return '#555555';
  const r = Math.max(0, Math.round(parseInt(c.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(c.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(c.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
