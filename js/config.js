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
  barrel: '#999999',
  guardian: '#f177dd',
  summoner: '#ffe869',
  defender: '#fc7677',
  arenaCloser: '#ffe869',
  voidBoss: '#292338',
  voidAccent: '#22d3ee',
  necroSquare: '#fcc376',
  triDrone: '#fc7677',
  pentaDrone: '#768dfc',
  octaDrone: '#5d6ee8',
  octagon: '#4c5bd4',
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
  { key: 'regen',     label: 'Health Regen',       color: '#eeb690', perPip: '+1.4% max HP/s', desc: 'Regenerates hull HP faster once you avoid damage for 2.5s (Hyper-Regen activates at 16s).' },
  { key: 'maxHp',     label: 'Max Health',         color: '#ec6cf0', perPip: '+48 base HP',    desc: 'Increases maximum hull health so you survive heavier clashes, rams, and barrages.' },
  { key: 'bodyDmg',   label: 'Body Damage',        color: '#9a6cf0', perPip: '+5.8 body dmg',  desc: 'Boosts ram impact power, armor collision strength, orbiting shield hits & shockwave slams.' },
  { key: 'bulletSpd', label: 'Bullet Speed',       color: '#6c96f0', perPip: '+52 proj spd',   desc: 'Increases projectile travel speed, extends beam length, and accelerates controlled drones.' },
  { key: 'bulletPen', label: 'Bullet Penetration', color: '#f0d96c', perPip: '+7.5 proj HP',   desc: 'Raises bullet, trap, and drone durability so shots punch through enemy fire and shapes.' },
  { key: 'bulletDmg', label: 'Bullet Damage',      color: '#f06c6c', perPip: '+4.2 base dmg',  desc: 'Increases impact damage dealt by bullets, rail slugs, beams, chain lightning & drones.' },
  { key: 'reload',    label: 'Reload',             color: '#98f06c', perPip: '+9.3% fire rate', desc: 'Speeds up weapon fire rate, drone respawn speed, and Necromancer revived drone cap.' },
  { key: 'moveSpd',   label: 'Movement Speed',     color: '#6cf0ec', perPip: '+21 move spd',   desc: 'Boosts tank movement speed, dodging agility, and Melee Dash lunge distance.' },
  { key: 'knockback', label: 'Bullet Knockback',   color: '#ff9c5a', perPip: '+100% push force', desc: 'Amplifies physics knockback dealt to enemy tanks, polygons, and colliding bullets.' },
];

export const SCAVENGER_STAT_DEFS = [
  { key: 'vacuumRange', label: 'Vacuum Range', color: '#38bdf8', perPip: '+22px parts · +64px shards', desc: 'Extends compact front vacuum reach for shapes & enemy bullets, plus wide pull for shards & dropped cannons.' },
  { key: 'eatSpeed',    label: 'Eat Speed',    color: '#4ade80', perPip: '+0.14 digest/s per slot',    desc: 'Speeds up digestion of active stomach items — upgrades with Eat Count [0] for more concurrent slots!' },
  { key: 'stomachSize', label: 'Stomach Size', color: '#facc15', perPip: '+8 storage space',           desc: 'Expands stomach storage capacity so you can hold more queued parts and swallow high-pen enemy bullets.' },
];

export const ALL_STAT_DEFS = [...STAT_DEFS, ...SCAVENGER_STAT_DEFS];
export const SMASHER_BLOCKED_STATS = new Set(['bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'knockback']);
export const SCAVENGER_BLOCKED_STATS = new Set(['bodyDmg', 'bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'knockback']);
export const SCAVENGER_ONLY_STATS = new Set(['vacuumRange', 'eatSpeed', 'stomachSize']);

export function getVisibleStatDefs(tankDef) {
  if (tankDef?.scavenger) {
    return [
      STAT_DEFS[0], // Health Regen
      STAT_DEFS[1], // Max Health
      STAT_DEFS[7], // Movement Speed
      ...SCAVENGER_STAT_DEFS, // Vacuum Range, Eat Speed, Stomach Size
    ];
  }
  if (tankDef?.smasher) {
    return STAT_DEFS.filter((s) => !SMASHER_BLOCKED_STATS.has(s.key));
  }
  return STAT_DEFS;
}

// Path-specific Special Stat upgrades (default max 5 pips, default 2 skill pts/pip; auto-swaps & refunds on path change!)
export const SPECIAL_STAT_MAX = 5;
export const SPECIAL_STAT_COST = 2;
export function getSpecialStatCost(key) {
  return SPECIAL_STAT_DEFS[key]?.cost ?? SPECIAL_STAT_COST;
}
export const SPECIAL_STAT_DEFS = {
  electricRange: {
    key: 'electricRange', label: 'Electric Range', color: '#67e8f9',
    desc: 'Expands chain-lightning jump reach & adds bonus chain hops.',
    debuff: '−4.5% reload speed per pip',
  },
  prismPierce: {
    key: 'prismPierce', label: 'Prism Pierce', color: '#facc15',
    desc: 'Allows laser beams to pierce through targets (+1 target per pip).',
    debuff: '−5% beam dmg & −3.5% reload speed per pip',
  },
  vortexPull: {
    key: 'vortexPull', label: 'Gravity Pull', color: '#c084fc',
    desc: 'Boosts vortex suction force & pull radius.',
    debuff: '−6% orb speed & −4% reload speed per pip',
  },
  railPierce: {
    key: 'railPierce', label: 'Rail Overcharge', color: '#38bdf8',
    desc: 'Supercharges rail slug velocity & armor penetration.',
    debuff: '−5% reload speed & +12% recoil per pip',
  },
  bladeArc: {
    key: 'bladeArc', label: 'Blade Return', color: '#fb923c',
    desc: 'Extends boomerang flight arc, durability & spin speed.',
    debuff: '−4% reload speed per pip',
  },
  clusterYield: {
    key: 'clusterYield', label: 'Blast Yield', color: '#ef4444',
    desc: 'Adds +1 shrapnel bomblet per pip & wider blast shockwave.',
    debuff: '−5.5% reload speed & −4% shell speed per pip',
  },
  droneCap: {
    key: 'droneCap', label: 'Swarm Capacity', color: '#768dfc',
    desc: 'Increases max drone/minion count & drone flight speed.',
    debuff: '−2.5% movement speed per pip',
  },
  necroCap: {
    key: 'necroCap', label: 'Soul Capacity', color: '#f59e0b',
    desc: 'Raises max revived geometric drone cap & drone durability.',
    debuff: '−2.5% movement speed per pip',
  },
  trapLife: {
    key: 'trapLife', label: 'Fortress Spikes', color: '#34d399',
    desc: 'Extends caltrop trap duration & trap HP.',
    debuff: '−4% reload speed per pip',
  },
  sniperZoom: {
    key: 'sniperZoom', label: 'Optics Scope', color: '#60a5fa',
    desc: 'Expands sniper Field of View & long-range round velocity.',
    debuff: '−3% movement speed per pip',
  },
  thrusterBoost: {
    key: 'thrusterBoost', label: 'Jet Thrust', color: '#f97316',
    desc: 'Amplifies rear jet recoil boost & top flight speed.',
    debuff: '−4% max hull HP per pip',
  },
  dashPower: {
    key: 'dashPower', label: 'Ram Charge', color: '#a78bfa',
    desc: 'Boosts Melee Dash lunge power & cuts Dash cooldown.',
    debuff: '−3.5% max hull HP per pip',
  },
  turretLock: {
    key: 'turretLock', label: 'Auto-Aim Optics', color: '#94a3b8',
    desc: 'Extends auto-turret lock range & fire cadence.',
    debuff: null,
  },
  bulletSpread: {
    key: 'bulletSpread', label: 'Focus Stream', color: '#5ad8ff',
    desc: 'Tightens bullet spread & boosts focused bullet penetration (+6%/pip) and speed (+4.5%/pip).',
    debuff: null,
  },
  rapidFire: {
    key: 'rapidFire', label: 'Overclock RoF', color: '#facc15',
    maxLevel: 5,
    desc: 'Overclocks fire rate (+9% faster reload/pip) & bullet velocity (+5%/pip) for relentless bullet hoses.',
    debuff: '+12% spread & −3% per-bullet damage per pip',
  },
  fanBarrage: {
    key: 'fanBarrage', label: 'Salvo Fan', color: '#fb923c',
    maxLevel: 5,
    desc: 'Reinforces wide multi-barrel salvos with +10% bullet penetration, +8% size & +6% speed per pip.',
    debuff: '−3.5% movement speed per pip',
  },
  ringStorm: {
    key: 'ringStorm', label: 'Cyclone Ring', color: '#2dd4bf',
    maxLevel: 5,
    desc: 'Expands 360° ring bullet range (+14%/pip), bullet penetration (+9%/pip) & agile strafe speed (+6%/pip).',
    debuff: '−3.5% reload speed per pip',
  },
  rocketSalvo: {
    key: 'rocketSalvo', label: 'Thruster Fuel', color: '#f97316',
    maxLevel: 5,
    desc: 'Supercharges rocket & skimmer exhaust fire rate (+16%/pip), exhaust bullet dmg/pen (+14%/pip) & flight range (+10%/pip).',
    debuff: '−4% main launcher reload speed per pip',
  },
  scaleMorph: {
    key: 'scaleMorph', label: 'Morph Power', color: '#34d399',
    maxLevel: 5,
    desc: 'Amplifies Scaler bullet size morphing (+14% max Grow/Pulse size, tighter Shrink needles), +12% morph dmg & +10% morph speed per pip.',
    debuff: '−3% reload speed per pip',
  },
  stallTempo: {
    key: 'stallTempo', label: 'Chrono Snap', color: '#38bdf8',
    maxLevel: 5,
    desc: 'Boosts Stallshot snap speed & dmg (+14%/pip), +4 Volley Hold cap/pip, +90 px Lock-On radar/pip & +22 px Blink-Skip hops/pip.',
    debuff: '−3% initial launch speed per pip',
  },
  amalgamFusion: {
    key: 'amalgamFusion', label: 'Fusion Core', color: '#f472b6',
    maxLevel: 5,
    desc: 'Adds +1 max bullet merge & devour stack/pip, +22% magnetic pull, +8% merge dmg & +14 px / +18% Bola slicing wire power per pip.',
    debuff: '−3% bullet speed per pip',
  },
  helixOrbit: {
    key: 'helixOrbit', label: 'Spiral Vortex', color: '#c084fc',
    maxLevel: 5,
    desc: 'Adds +5 Halo orbiting bullet cap/pip, +12% Right-Click fling burst, +10% bullet penetration & +12% helix weave/spiral sweep power per pip.',
    debuff: '−3% reload speed per pip',
  },
  reflectPower: {
    key: 'reflectPower', label: 'Mirror Aura', color: '#67e8f9',
    maxLevel: 5,
    desc: 'Boosts reflected bullet dmg/HP (+12%/pip), widens Mirror Walls (+10°/pip), expands Infinity-lite slowing Aura (+32 px/pip) & deepens bullet-time slow!',
    debuff: '−3% movement speed per pip',
  },
  bulletSize: {
    key: 'bulletSize', label: 'Mega Caliber', color: '#f43f5e',
    maxLevel: 5,
    desc: 'Enlarges bullets (+11% radius/pip) with +10% bullet HP & +8% impact damage per pip.',
    debuff: '−4% reload speed per pip',
  },
  bulletVelocity: {
    key: 'bulletVelocity', label: 'Hyper Velocity', color: '#38bdf8',
    maxLevel: 5,
    desc: 'Launches hyper-velocity rounds (+12% speed/pip, +10% flight range/pip & +8% armor penetration/pip).',
    debuff: '+8% recoil kick per pip',
  },
  stomachCap: {
    key: 'stomachCap', label: 'Mega Stomach', color: '#4ade80',
    maxLevel: 5,
    desc: 'Expands Scavenger stomach storage (+8 capacity/pip) & speeds up part digestion (+12%/pip).',
    debuff: null,
  },
  shellMass: {
    key: 'shellMass', label: 'Heavy Caliber', color: '#f87171',
    desc: 'Increases mega-shell size, impact damage & knockback.',
    debuff: '−6.5% reload speed & −3% bullet speed per pip',
  },
  splitterCount: {
    key: 'splitterCount', label: 'Splitter Count', color: '#38f2c2',
    maxLevel: 3,
    desc: 'Adds +1 extra split dart, trap, gate pylon, or tripwire stake per pip (max 3) across the Stratagier tactical tree.',
    debuff: '−5% reload speed per pip',
  },
  eatCount: {
    key: 'eatCount', label: 'Eat Count', color: '#4ade80',
    maxLevel: 5,
    cost: 2,
    desc: 'Increases how many stomach items Scavenger can actively digest at the same time (+1 concurrent slot per pip, up to 5 pips!).',
    debuff: null,
  },
  moreMinions: {
    key: 'moreMinions', label: 'More Minions', color: '#38bdf8',
    maxLevel: 5,
    cost: 4,
    desc: 'Adds +1 mini-tank to your Smol squad (+2 on Swarm up to 16, +3 on Micro up to 24, or +4 on Smol Legion / Giga Megaship up to 36! Costs 4 pts/pip, max +5).',
    debuff: null,
  },
  bloatReservoir: {
    key: 'bloatReservoir', label: 'Pressure Tank', color: '#22d3ee',
    maxLevel: 5,
    cost: 2,
    desc: 'Expands Bloat pressure capacity (longer burst drain), speeds up charge refill while idle, and packs extra bullets into full-pressure cluster spurts!',
    debuff: '−4% empty-bar fire rate & −2% movement speed per pip',
  },
  shotgunChoke: {
    key: 'shotgunChoke', label: 'Quick Charge', color: '#fbbf24',
    maxLevel: 5,
    cost: 2,
    desc: 'Speeds up Shotgun circular ring charge (+10%/pip) and packs +2 extra randomized pellets into full-charge shotgun blasts!',
    debuff: '+6% shotgun recoil kick per pip',
  },
};

export const GAME_MODES = {
  ffa: {
    id: 'ffa',
    label: 'FFA',
    desc: 'Massive 3× free-for-all arena — outfarm & outfight smart AI rivals and roaming bosses for #1.',
    arenaW: 12000,
    arenaH: 12000,
    botCount: 32,
    maxPolygons: 500,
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
    maxPolygons: 520,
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
    maxPolygons: 540,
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
    maxPolygons: 420,
    teams: 0,
    maze: true,
    bossInterval: 130,
  },
  royale: {
    id: 'royale',
    label: 'Battle Royale',
    desc: '32-tank survival showdown — shrinking storm zone, 2.5× XP rush, zero respawns. Last tank standing wins!',
    arenaW: 9600,
    arenaH: 9600,
    botCount: 31,
    maxPolygons: 440,
    teams: 0,
    maze: false,
    royale: true,
    xpMult: 2.5,
    bossInterval: 99999,
  },
  giant: {
    id: 'giant',
    label: 'Giant',
    desc: 'Colossal 3× mega-arena with 64 bots, 4 Purple Sanctuary zones, and a VERY DANGEROUS Green Shiny Middle — 95% shinies, 2× HP shapes, Radiation Burn, fierce Crashers & weird random Mutant tanks!',
    arenaW: 21600,
    arenaH: 21600,
    botCount: 64,
    maxPolygons: 920,
    teams: 0,
    maze: false,
    giant: true,
    bossInterval: 95,
  },
  sandbox: {
    id: 'sandbox',
    label: 'Sandbox',
    desc: 'Open testing grounds — press K to level up, L for the Admin Panel, and test every Tier 1–Final tank.',
    arenaW: 6400,
    arenaH: 6400,
    botCount: 0,
    maxPolygons: 160,
    teams: 0,
    maze: false,
    bossInterval: 99999,
  },
};

export const ARENA_EVENT_DEFS = {
  pentagon_surge: {
    id: 'pentagon_surge',
    title: 'Pentagon Nest Surge',
    short: 'NEST SURGE',
    desc: 'The central Nest erupts with Pentagons, Hexagons & Alpha Pentagons!',
    duration: 38,
    color: '#768dfc',
  },
  shiny_rain: {
    id: 'shiny_rain',
    title: 'Shiny Green Rain',
    short: 'SHINY RAIN',
    desc: 'Ultra-rare Shiny Green shapes are raining inside the pinged sector!',
    duration: 34,
    color: '#43ff91',
  },
  tesseract_rift: {
    id: 'tesseract_rift',
    title: '4D Tesseract Rift',
    short: '4D RIFT',
    desc: 'A dimensional fracture spawned 3D polyhedrons & 4D Tesseracts!',
    duration: 45,
    color: '#c084fc',
  },
  rogue_megaship: {
    id: 'rogue_megaship',
    title: 'Rogue Megaship Invasion',
    short: 'ROGUE MEGASHIP',
    desc: 'A colossal rogue Lv 200 Megaship has entered the arena — rally to bring it down!',
    duration: 85,
    color: '#ff4d6d',
  },
};

export const POLYGON_DEFS = {
  square:               { sides: 4, radius: 17, hp: 22,    bodyDmg: 8,  xp: 9,      color: COLORS.square,        spin: 0.35 },
  triangle:             { sides: 3, radius: 20, hp: 52,    bodyDmg: 10, xp: 22,     color: COLORS.triangle,      spin: 0.45 },
  pentagon:             { sides: 5, radius: 30, hp: 175,   bodyDmg: 14, xp: 105,    color: COLORS.pentagon,      spin: 0.25 },
  hexagon:              { sides: 6, radius: 46, hp: 740,   bodyDmg: 18, xp: 450,    color: COLORS.hexagon,       spin: 0.16 },
  octagon:              { sides: 8, radius: 56, hp: 1450,  bodyDmg: 20, xp: 920,    color: COLORS.octagon,       spin: 0.12 },
  alpha_pentagon:       { sides: 5, radius: 92, hp: 4300,  bodyDmg: 24, xp: 2400,   color: COLORS.alphaPentagon, spin: 0.08 },
  green_square:         { sides: 4, radius: 19, hp: 215,   bodyDmg: 10, xp: 900,    color: COLORS.shinyGreen,    spin: 0.65, shiny: true, label: 'Shiny Square' },
  green_triangle:       { sides: 3, radius: 22, hp: 460,   bodyDmg: 12, xp: 1950,   color: COLORS.shinyGreen,    spin: 0.70, shiny: true, label: 'Shiny Triangle' },
  green_pentagon:       { sides: 5, radius: 34, hp: 1700,  bodyDmg: 16, xp: 8800,   color: COLORS.shinyGreen,    spin: 0.55, shiny: true, label: 'Shiny Pentagon' },
  shiny_hexagon:        { sides: 6, radius: 48, hp: 3100,  bodyDmg: 20, xp: 14500,  color: COLORS.shinyGreen,    spin: 0.34, shiny: true, label: 'Shiny Hexagon' },
  shiny_octagon:        { sides: 8, radius: 58, hp: 5200,  bodyDmg: 23, xp: 24000,  color: COLORS.shinyGreen,    spin: 0.26, shiny: true, label: 'Shiny Octagon' },
  shiny_alpha_pentagon: { sides: 5, radius: 95, hp: 11500, bodyDmg: 28, xp: 45000,  color: COLORS.shinyGreen,    spin: 0.16, shiny: true, label: 'Shiny Alpha Pentagon' },
  shiny_crasher:        { sides: 3, radius: 15, hp: 165,   bodyDmg: 15, xp: 420,    color: COLORS.shinyGreen,    spin: 0, isCrasher: true, shiny: true, label: 'Shiny Crasher' },
  shiny_big_crasher:    { sides: 3, radius: 20, hp: 340,   bodyDmg: 18, xp: 920,    color: COLORS.shinyGreen,    spin: 0, isCrasher: true, shiny: true, label: 'Shiny Big Crasher' },
  crasher:              { sides: 3, radius: 13, hp: 36,    bodyDmg: 11, xp: 15,     color: COLORS.crasher,       spin: 0, isCrasher: true },
  big_crasher:          { sides: 3, radius: 18, hp: 85,    bodyDmg: 14, xp: 34,     color: COLORS.crasher,       spin: 0, isCrasher: true },
  // Radioactive Parts (kept available for Admin Spawner)
  rad_cell:             { sides: 6, radius: 26, hp: 420,   bodyDmg: 17, xp: 480,    color: '#4ade80', spin: 0.52, radioactive: true, radKind: 'cell',    label: 'Radioactive Cell' },
  rad_crystal:          { sides: 4, radius: 36, hp: 980,   bodyDmg: 21, xp: 1250,   color: '#22c55e', spin: 0.42, radioactive: true, radKind: 'crystal', label: 'Radioactive Crystal' },
  rad_isotope:          { sides: 8, radius: 52, hp: 2400,  bodyDmg: 24, xp: 3400,   color: '#84cc16', spin: 0.30, radioactive: true, radKind: 'isotope', label: 'Radioactive Isotope' },
  rad_core:             { sides: 10, radius: 88, hp: 7200, bodyDmg: 30, xp: 14500,  color: '#39ff14', spin: 0.18, radioactive: true, radKind: 'core',    label: 'Alpha Reactor Core' },
  rad_drone:            { sides: 3, radius: 16, hp: 165,   bodyDmg: 16, xp: 120,    color: '#43ff64', spin: 0, isCrasher: true, radioactive: true, radKind: 'drone', label: 'Mutant Rad-Crasher' },
  // Super-rare bigger, darker 3D shapes spawning in the center Pentagon Nest!
  cube3d:               { sides: 4, radius: 58, hp: 2500,  bodyDmg: 22, xp: 4200,   color: '#b89624', spin: 0.42, dim: 3, mesh: 'cube',      label: '3D Square' },
  tetra3d:              { sides: 3, radius: 64, hp: 3400,  bodyDmg: 24, xp: 6400,   color: '#a83236', spin: 0.48, dim: 3, mesh: 'pyramid',   label: '3D Triangle' },
  octa3d:               { sides: 8, radius: 80, hp: 5800,  bodyDmg: 28, xp: 12500,  color: '#3f4ca8', spin: 0.28, dim: 3, mesh: 'octaprism', label: '3D Octagon' },
  // Ultra-rare 4D Hypercube spawning in the center (DOUBLED XP reward!)
  tesseract4d:          { sides: 4, radius: 86, hp: 9500,  bodyDmg: 32, xp: 68000,  color: '#582aa3', spin: 0.36, dim: 4, mesh: 'tesseract', label: '4D Tesseract' },
  // Radiant SHINY 3D & 4D shapes spawning in the Giant map's Shiny Middle!
  shiny_cube3d:         { sides: 4, radius: 60, hp: 6200,  bodyDmg: 25, xp: 28000,  color: COLORS.shinyGreen, spin: 0.50, dim: 3, mesh: 'cube',      shiny: true, label: 'Shiny 3D Square' },
  shiny_tetra3d:        { sides: 3, radius: 66, hp: 8200,  bodyDmg: 27, xp: 38000,  color: COLORS.shinyGreen, spin: 0.56, dim: 3, mesh: 'pyramid',   shiny: true, label: 'Shiny 3D Triangle' },
  shiny_octa3d:         { sides: 8, radius: 82, hp: 13500, bodyDmg: 31, xp: 64000,  color: COLORS.shinyGreen, spin: 0.34, dim: 3, mesh: 'octaprism', shiny: true, label: 'Shiny 3D Octagon' },
  shiny_tesseract4d:    { sides: 4, radius: 90, hp: 22000, bodyDmg: 36, xp: 160000, color: COLORS.shinyGreen, spin: 0.44, dim: 4, mesh: 'tesseract', shiny: true, label: 'Shiny 4D Tesseract' },
};

// Level 1 -> 200 XP progression (T2 Lv15, T3 Lv30, T4 Lv45, T5 Apex Lv60, T6 Lv90, T7 Mythic Lv125, T8 Sovereign Lv150, T9 Titan Lv175, FINAL MEGASHIP Lv200!)
// Skill Point pips stop strictly at Level 80 (SKILL_CAP_LEVEL = 80)!
export const MAX_LEVEL = 200;
export const SKILL_CAP_LEVEL = 80;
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
      step = Math.round(1580 + (lvl - 45) * 86 + Math.pow(lvl - 45, 1.50) * 4.8);
    } else if (lvl <= 80) {
      step = Math.round(2850 + (lvl - 60) * 115 + Math.pow(lvl - 60, 1.40) * 5.2);
    } else if (lvl <= 125) {
      // Lv 81 -> 125 climb to Mythic Tier (no extra skill pips after Lv 80!)
      step = Math.round(4800 + (lvl - 80) * 140 + Math.pow(lvl - 80, 1.32) * 4.5);
    } else {
      // Lv 126 -> 200 epic climb through Sovereign (150), Titan (175), and Final Megaship (200)!
      step = Math.round(11800 + (lvl - 125) * 220 + Math.pow(lvl - 125, 1.24) * 3.6);
    }
    total += step;
    arr.push(total);
  }
  return arr;
})();

// Skill Point Schedule: +1 pt every level 2..45 (44 pts), +1 every 2 levels 46..80 (61 pts total).
// ZERO additional skill pips granted after Level 80!
export function skillPointsForLevel(level) {
  const lv = Math.max(1, Math.min(SKILL_CAP_LEVEL, level));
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

const _darkenCache = new Map();
const _lightenCache = new Map();

export function darkenHex(hex, amount = 0.25) {
  const q = Math.round(amount * 50);
  const key = `${hex}|${q}`;
  const hit = _darkenCache.get(key);
  if (hit !== undefined) return hit;
  const c = (hex || '#888888').replace('#', '');
  if (c.length !== 6) return '#555555';
  const a = q / 50;
  const r = Math.max(0, Math.round(parseInt(c.slice(0, 2), 16) * (1 - a)));
  const g = Math.max(0, Math.round(parseInt(c.slice(2, 4), 16) * (1 - a)));
  const b = Math.max(0, Math.round(parseInt(c.slice(4, 6), 16) * (1 - a)));
  const out = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  if (_darkenCache.size < 1500) _darkenCache.set(key, out);
  return out;
}

export function lightenHex(hex, amount = 0.25) {
  const q = Math.round(amount * 50);
  const key = `${hex}|${q}`;
  const hit = _lightenCache.get(key);
  if (hit !== undefined) return hit;
  const c = (hex || '#888888').replace('#', '');
  if (c.length !== 6) return '#ffffff';
  const a = q / 50;
  const r0 = parseInt(c.slice(0, 2), 16);
  const g0 = parseInt(c.slice(2, 4), 16);
  const b0 = parseInt(c.slice(4, 6), 16);
  const r = Math.min(255, Math.round(r0 + (255 - r0) * a));
  const g = Math.min(255, Math.round(g0 + (255 - g0) * a));
  const b = Math.min(255, Math.round(b0 + (255 - b0) * a));
  const out = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  if (_lightenCache.size < 1500) _lightenCache.set(key, out);
  return out;
}
