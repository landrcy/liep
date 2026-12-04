// liep.io High-Tier Branch Expansion (+45 Tier 8–10 Classes & 9 Alternate Level 200 Final Megaships)
// + Canonical Mechanical Cannon Silhouette Pass (v35)
// Ensures every projectile archetype has a distinct Diep.io vector cannon shape (no look-alike tubes!)
// and gives every single Tier 7, Tier 8, and Tier 9 tank meaningful multi-path branching choices!

function link(TANKS, parentId, ...childIds) {
  const parent = TANKS[parentId];
  if (!parent) return;
  if (!parent.upgrades) parent.upgrades = [];
  for (const cid of childIds) {
    if (TANKS[cid] && !parent.upgrades.includes(cid)) {
      parent.upgrades.push(cid);
    }
  }
}

export function applyHighTierExpansions(TANKS, { b, ringBarrels, autoTurret }) {
  const HIGH_TIER_TANKS = {
    // =========================================================================
    // 1. TWIN HIGH-TIER EXPANSION (Tier 8 -> Tier 9 -> Alternate Lv 200 Megaship)
    // =========================================================================
    twin_t8_ricochet: {
      name: 'Ricochet Imperator',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'twin',
      branch: 'Twin Sovereign (Lv 150)',
      desc: 'Level 150 Ricochet Sovereign — quad chamfered deflector cannons fire high-energy bouncing shells alongside twin scatter barrels!',
      body: 'octagon',
      cap12: true,
      specialStat: 'bulletVelocity',
      sizeMult: 1.24,
      hpMult: 1.55,
      fovMult: 1.24,
      speedMult: 0.98,
      barrels: [
        b({ shape: 'ricochet', angle: -18, length: 2.04, width: 0.56, proj: 'ricochetShell', delay: 0.0, reload: 0.92, dmg: 1.32, pen: 1.58, spd: 1.36, recoil: 0.22 }),
        b({ shape: 'ricochet', angle: 18, length: 2.04, width: 0.56, proj: 'ricochetShell', delay: 0.5, reload: 0.92, dmg: 1.32, pen: 1.58, spd: 1.36, recoil: 0.22 }),
        b({ shape: 'ricochet', angle: -42, length: 1.82, width: 0.48, proj: 'ricochetShell', delay: 0.25, reload: 0.98, dmg: 1.15, pen: 1.42, spd: 1.30, recoil: 0.16 }),
        b({ shape: 'ricochet', angle: 42, length: 1.82, width: 0.48, proj: 'ricochetShell', delay: 0.75, reload: 0.98, dmg: 1.15, pen: 1.42, spd: 1.30, recoil: 0.16 }),
        b({ shape: 'gatling', angle: 0, length: 2.18, width: 0.46, delay: 0.15, reload: 0.62, dmg: 1.08, pen: 1.32, spd: 1.42, recoil: 0.18 }),
        b({ shape: 'normal', angle: 155, length: 1.55, width: 0.50, reload: 0.85, dmg: 0.78, pen: 0.96, recoil: 0.88 }),
        b({ shape: 'normal', angle: -155, length: 1.55, width: 0.50, reload: 0.85, dmg: 0.78, pen: 0.96, recoil: 0.88 }),
      ],
      upgrades: ['twin_t9_ricochet_nova', 'twin_t9_scatter'],
    },
    twin_t8_dual_armada: {
      name: 'Dual Armada',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'twin',
      branch: 'Twin Sovereign (Lv 150)',
      desc: 'Level 150 Rocket-Twin Sovereign — paired delta-wing Glider launchers flank twin rotary Skimmer tubes and dual Swarm-Pod bays!',
      body: 'hex_heavy',
      cap12: true,
      maxDrones: 16,
      specialStat: 'droneCap',
      sizeMult: 1.26,
      hpMult: 1.60,
      fovMult: 1.26,
      speedMult: 0.96,
      barrels: [
        b({ shape: 'glider', angle: -24, length: 2.02, width: 0.88, proj: 'gliderShell', delay: 0.0, reload: 1.45, dmg: 1.65, pen: 1.95, spd: 0.96, size: 1.34, recoil: 0.45 }),
        b({ shape: 'glider', angle: 24, length: 2.02, width: 0.88, proj: 'gliderShell', delay: 0.5, reload: 1.45, dmg: 1.65, pen: 1.95, spd: 0.96, size: 1.34, recoil: 0.45 }),
        b({ shape: 'skimmer', offsetY: -0.34, length: 2.12, width: 0.76, proj: 'skimmerShell', subBarrels: 2, delay: 0.25, reload: 1.62, dmg: 1.72, pen: 2.05, spd: 0.88, size: 1.36, recoil: 0.48 }),
        b({ shape: 'skimmer', offsetY: 0.34, length: 2.12, width: 0.76, proj: 'skimmerShell', subBarrels: 2, delay: 0.75, reload: 1.62, dmg: 1.72, pen: 2.05, spd: 0.88, size: 1.36, recoil: 0.48 }),
        b({ shape: 'swarmpod', angle: 120, length: 1.64, width: 0.82, proj: 'swarmPod', delay: 0.2, reload: 1.55, dmg: 1.28, pen: 1.55, spd: 0.92, size: 1.22, recoil: 0.22 }),
        b({ shape: 'swarmpod', angle: -120, length: 1.64, width: 0.82, proj: 'swarmPod', delay: 0.7, reload: 1.55, dmg: 1.28, pen: 1.55, spd: 0.92, size: 1.22, recoil: 0.22 }),
      ],
      turrets: [autoTurret({ radius: 0.38, length: 1.45, reload: 0.78, dmg: 0.88, pen: 1.15 })],
      upgrades: ['twin_t9_armada_carrier', 'twin_t9_prismatic'],
    },
    twin_t9_ricochet_nova: {
      name: 'Supernova Deflector',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'twin',
      branch: 'Twin Titan (Lv 175)',
      desc: 'Level 175 Titan — 6 Ricochet Deflectors, hold-charge Flak Shotgun core & twin side Crystal Prisms turn every corner into a crossfire!',
      body: 'behemoth_oct',
      cap12: true,
      beamRange: 520,
      specialStat: 'shotgunChoke',
      sizeMult: 1.44,
      hpMult: 2.05,
      fovMult: 1.34,
      speedMult: 0.94,
      shotgun: { dualFire: true, chargeTime: 5.8, minPellets: 1, maxPellets: 18, coneDeg: 26, pelletKind: 'bouncePellet', bounces: 3, splitOnBounce: true, slugCore: true },
      barrels: [
        b({ shape: 'shotgun', angle: 0, length: 2.28, width: 0.94, accent: '#fbbf24', reload: 1.25, dmg: 1.45, pen: 1.75, spd: 1.38, recoil: 0.55 }),
        ...[-28, 28, -56, 56, -138, 138].map((a, i) => b({
          shape: 'ricochet', angle: a, length: 2.05, width: 0.52, proj: 'ricochetShell', delay: (i % 3) * 0.33,
          reload: 0.92, dmg: 1.36, pen: 1.65, spd: 1.38, recoil: 0.14,
        })),
        b({ shape: 'prism', angle: -90, length: 1.88, width: 0.60, proj: 'plasmaBeam', accent: '#facc15', reload: 1.28, dmg: 1.55, pen: 2.05, recoil: 0.08 }),
        b({ shape: 'prism', angle: 90, length: 1.88, width: 0.60, proj: 'plasmaBeam', accent: '#facc15', reload: 1.28, dmg: 1.55, pen: 2.05, recoil: 0.08 }),
      ],
      turrets: [autoTurret({ radius: 0.40, length: 1.50, reload: 0.72, dmg: 0.95, pen: 1.25 })],
      upgrades: ['megaship_twin_flak', 'megaship_twin'],
    },
    twin_t9_armada_carrier: {
      name: 'Skyburst Armada',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'twin',
      branch: 'Twin Titan (Lv 175)',
      desc: 'Level 175 Titan Carrier — unleashes synchronized volleys of Gliders, Skimmers, Swarm-Pods & Auto-Shells with dual deck turrets!',
      body: 'double_hex',
      cap12: true,
      maxDrones: 24,
      specialStat: 'droneCap',
      sizeMult: 1.46,
      hpMult: 2.10,
      fovMult: 1.36,
      speedMult: 0.93,
      barrels: [
        b({ shape: 'autoshell', angle: 0, length: 2.24, width: 0.96, proj: 'autoShell', delay: 0.0, reload: 1.48, dmg: 1.92, pen: 2.25, spd: 0.94, size: 1.45, recoil: 0.45 }),
        b({ shape: 'glider', angle: -24, length: 2.08, width: 0.86, proj: 'gliderShell', delay: 0.2, reload: 1.38, dmg: 1.72, pen: 2.05, spd: 0.98, size: 1.36, recoil: 0.36 }),
        b({ shape: 'glider', angle: 24, length: 2.08, width: 0.86, proj: 'gliderShell', delay: 0.7, reload: 1.38, dmg: 1.72, pen: 2.05, spd: 0.98, size: 1.36, recoil: 0.36 }),
        b({ shape: 'skimmer', angle: -52, length: 1.96, width: 0.80, proj: 'skimmerShell', subBarrels: 3, delay: 0.35, reload: 1.58, dmg: 1.75, pen: 2.10, spd: 0.88, size: 1.38, recoil: 0.30 }),
        b({ shape: 'skimmer', angle: 52, length: 1.96, width: 0.80, proj: 'skimmerShell', subBarrels: 3, delay: 0.85, reload: 1.58, dmg: 1.75, pen: 2.10, spd: 0.88, size: 1.38, recoil: 0.30 }),
        b({ shape: 'swarmpod', angle: 130, length: 1.74, width: 0.82, proj: 'swarmPod', delay: 0.15, reload: 1.35, dmg: 1.35, pen: 1.65, spd: 0.94, size: 1.25, recoil: 0.22 }),
        b({ shape: 'swarmpod', angle: -130, length: 1.74, width: 0.82, proj: 'swarmPod', delay: 0.65, reload: 1.35, dmg: 1.35, pen: 1.65, spd: 0.94, size: 1.25, recoil: 0.22 }),
      ],
      turrets: [
        autoTurret({ orbitR: 0.45, orbitAngle: -90, radius: 0.32, length: 1.38, reload: 0.74, dmg: 0.92, pen: 1.20 }),
        autoTurret({ orbitR: 0.45, orbitAngle: 90, radius: 0.32, length: 1.38, reload: 0.74, dmg: 0.92, pen: 1.20 }),
      ],
      upgrades: ['megaship_twin_flak', 'megaship_twin'],
    },
    megaship_twin_flak: {
      name: 'Supernova Flak Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'twin',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE TWIN MEGASHIP — Super-Shotgun flagship backed by 6 Ricochet Deflectors, twin Glider wings, twin Skimmer batteries, 4 Swarm-Pod hangars & 4 Auto-Turrets!',
      body: 'megaship_twin',
      megaship: true,
      convergeBoss: true,
      cap12: true,
      maxDrones: 36,
      specialStat: 'shotgunChoke',
      sizeMult: 2.95,
      hpMult: 5.05,
      fovMult: 1.60,
      speedMult: 0.87,
      shotgun: { dualFire: true, chargeTime: 5.2, minPellets: 1, maxPellets: 24, coneDeg: 30, pelletKind: 'bouncePellet', bounces: 4, splitOnBounce: true, slugCore: true, railSlugCore: true, airburstSlug: true },
      barrels: [
        b({ shape: 'shotgun', angle: 0, length: 1.96, width: 0.76, accent: '#fbbf24', reload: 1.15, dmg: 1.65, pen: 2.05, spd: 1.42, recoil: 0.25 }),
        ...[-22, 22, -46, 46, -152, 152].map((a, i) => b({
          shape: 'ricochet', angle: a, length: 1.72, width: 0.38, proj: 'ricochetShell', delay: (i % 3) * 0.33,
          reload: 0.84, dmg: 1.48, pen: 1.85, spd: 1.40, recoil: 0.08,
        })),
        b({ shape: 'glider', angle: -72, length: 1.64, width: 0.56, proj: 'gliderShell', delay: 0.0, reload: 1.38, dmg: 1.85, pen: 2.20, spd: 0.98, size: 1.38, recoil: 0.12 }),
        b({ shape: 'glider', angle: 72, length: 1.64, width: 0.56, proj: 'gliderShell', delay: 0.5, reload: 1.38, dmg: 1.85, pen: 2.20, spd: 0.98, size: 1.38, recoil: 0.12 }),
        b({ shape: 'skimmer', angle: -102, length: 1.62, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.25, reload: 1.48, dmg: 1.88, pen: 2.25, spd: 0.90, size: 1.40, recoil: 0.10 }),
        b({ shape: 'skimmer', angle: 102, length: 1.62, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.75, reload: 1.48, dmg: 1.88, pen: 2.25, spd: 0.90, size: 1.40, recoil: 0.10 }),
        ...[128, -128, 174, -174].map((a, i) => b({
          shape: 'swarmpod', angle: a, length: 1.44, width: 0.48, proj: 'swarmPod', delay: i * 0.25,
          reload: 1.42, dmg: 1.45, pen: 1.75, spd: 0.94, size: 1.24, recoil: 0.06,
        })),
      ],
      turrets: [45, 135, -135, -45].map((a) => autoTurret({ orbitR: 0.56, orbitAngle: a, radius: 0.22, length: 1.38, reload: 0.68, dmg: 1.05, pen: 1.38 })),
      upgrades: [],
    },

    // =========================================================================
    // 2. SNIPER HIGH-TIER EXPANSION
    // =========================================================================
    sniper_t8_void_stalker: {
      name: 'Void Stalker',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'sniper',
      branch: 'Sniper Sovereign (Lv 150)',
      desc: 'Level 150 Stealth Rail Sovereign — fades nearly invisible when still, firing twin piercing Rail Slugs with a hooded Decoy rear mine!',
      body: 'pentagon_hull',
      cap12: true,
      stealth: 1.35,
      specialStat: 'sniperZoom',
      sizeMult: 1.18,
      hpMult: 1.45,
      fovMult: 1.46,
      speedMult: 1.02,
      barrels: [
        b({ shape: 'rail', offsetY: -0.28, length: 2.86, width: 0.46, proj: 'railSlug', delay: 0.0, reload: 1.24, dmg: 2.55, pen: 3.10, spd: 2.45, recoil: 0.58 }),
        b({ shape: 'rail', offsetY: 0.28, length: 2.86, width: 0.46, proj: 'railSlug', delay: 0.5, reload: 1.24, dmg: 2.55, pen: 3.10, spd: 2.45, recoil: 0.58 }),
        b({ shape: 'stalker', angle: 0, length: 2.15, width: 0.82, decorative: true }),
        b({ shape: 'decoy', angle: 180, length: 1.62, width: 0.78, proj: 'decoyMine', reload: 1.95, dmg: 1.65, pen: 2.05, spd: 0.65, recoil: 0.25 }),
      ],
      upgrades: ['sniper_t9_eclipse_rail', 'sniper_t9_horizon'],
    },
    sniper_t8_swarm_lord: {
      name: 'Hive Sovereign',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'sniper',
      branch: 'Sniper Sovereign (Lv 150)',
      desc: 'Level 150 Carrier Sovereign — combines triple Foundry minion bays, quad Swarm chutes, and a frontal Auto-Shell turret launcher!',
      body: 'double_hex',
      cap12: true,
      maxDrones: 28,
      specialStat: 'droneCap',
      sizeMult: 1.28,
      hpMult: 1.68,
      fovMult: 1.32,
      speedMult: 0.94,
      barrels: [
        b({ shape: 'autoshell', angle: 0, length: 2.14, width: 0.92, proj: 'autoShell', reload: 1.55, dmg: 1.85, pen: 2.25, spd: 0.92, size: 1.42, recoil: 0.35 }),
        ...[-60, 60, 180].map((a, i) => b({ shape: 'factory', angle: a, length: 1.64, width: 0.88, proj: 'minion', maxChildren: 4, delay: i * 0.33, reload: 1.95, dmg: 1.25, pen: 1.55, spd: 1.10, recoil: 0.12 })),
        ...[-120, 120, -32, 32].map((a, i) => b({ shape: 'swarm', angle: a, length: 1.60, width: 0.56, proj: 'swarm', delay: i * 0.25, reload: 0.68, dmg: 0.95, pen: 1.18, spd: 1.45, size: 0.74, recoil: 0.05 })),
      ],
      upgrades: ['sniper_t9_overmind', 'sniper_t9_hive'],
    },
    sniper_t9_eclipse_rail: {
      name: 'Eclipse Rail-King',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'sniper',
      branch: 'Sniper Titan (Lv 175)',
      desc: 'Level 175 Cloaked Sniper Titan — triple supersonic Railguns + ultra-long Stalker optics + twin flanking Trap-Shell defenders!',
      body: 'octagon',
      cap12: true,
      stealth: 1.45,
      specialStat: 'sniperZoom',
      sizeMult: 1.38,
      hpMult: 1.92,
      fovMult: 1.56,
      speedMult: 0.98,
      barrels: [
        b({ shape: 'rail', angle: 0, length: 3.12, width: 0.54, proj: 'railSlug', delay: 0.0, reload: 1.18, dmg: 3.15, pen: 3.65, spd: 2.65, recoil: 0.65 }),
        b({ shape: 'rail', angle: -11, length: 2.84, width: 0.42, proj: 'railSlug', delay: 0.33, reload: 1.22, dmg: 2.45, pen: 3.05, spd: 2.50, recoil: 0.42 }),
        b({ shape: 'rail', angle: 11, length: 2.84, width: 0.42, proj: 'railSlug', delay: 0.66, reload: 1.22, dmg: 2.45, pen: 3.05, spd: 2.50, recoil: 0.42 }),
        b({ shape: 'trapshell', angle: -142, length: 1.72, width: 0.78, proj: 'trapShell', delay: 0.2, reload: 1.65, dmg: 1.55, pen: 2.05, spd: 0.88, size: 1.25, recoil: 0.25 }),
        b({ shape: 'trapshell', angle: 142, length: 1.72, width: 0.78, proj: 'trapShell', delay: 0.7, reload: 1.65, dmg: 1.55, pen: 2.05, spd: 0.88, size: 1.25, recoil: 0.25 }),
      ],
      upgrades: ['megaship_sniper', 'megaship_sniper_hive'],
    },
    sniper_t9_overmind: {
      name: 'Arch-Foundry',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'sniper',
      branch: 'Sniper Titan (Lv 175)',
      desc: 'Level 175 Titan Foundry — deploys an entire mechanical army of Minions, Overlord Drones, Swarm-Pods & Auto-Turret support!',
      body: 'behemoth_oct',
      cap12: true,
      maxDrones: 34,
      specialStat: 'droneCap',
      sizeMult: 1.46,
      hpMult: 2.15,
      fovMult: 1.40,
      speedMult: 0.92,
      barrels: [
        ...[0, 90, 180, -90].map((a, i) => b({ shape: 'factory', angle: a, length: 1.70, width: 0.92, proj: 'minion', maxChildren: 4, delay: i * 0.25, reload: 1.85, dmg: 1.38, pen: 1.72, spd: 1.15, recoil: 0.10 })),
        ...[45, 135, -135, -45].map((a, i) => b({ shape: 'drone', angle: a, length: 1.62, width: 0.88, proj: 'drone', maxChildren: 4, delay: i * 0.25, reload: 1.60, dmg: 1.55, pen: 1.88, spd: 1.24, recoil: 0.08 })),
        b({ shape: 'swarmpod', angle: -22, length: 1.86, width: 0.78, proj: 'swarmPod', delay: 0.15, reload: 1.42, dmg: 1.42, pen: 1.75, spd: 0.95, size: 1.24, recoil: 0.18 }),
        b({ shape: 'swarmpod', angle: 22, length: 1.86, width: 0.78, proj: 'swarmPod', delay: 0.65, reload: 1.42, dmg: 1.42, pen: 1.75, spd: 0.95, size: 1.24, recoil: 0.18 }),
      ],
      turrets: [
        autoTurret({ orbitR: 0.48, orbitAngle: 0, radius: 0.30, length: 1.42, reload: 0.72, dmg: 0.98, pen: 1.32, proj: 'railSlug', spd: 1.95 }),
        autoTurret({ orbitR: 0.48, orbitAngle: 180, radius: 0.30, length: 1.42, reload: 0.72, dmg: 0.98, pen: 1.32 }),
      ],
      upgrades: ['megaship_sniper_hive', 'megaship_sniper'],
    },
    megaship_sniper_hive: {
      name: 'Overmind Foundry Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'sniper',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE SNIPER MEGASHIP — stealth-capable Carrier Dreadnought uniting 4 Minion Foundries, 4 Drone bays, 4 Swarm chutes, dual heavy Railguns & 4 Rail Auto-Turrets!',
      body: 'megaship_sniper',
      megaship: true,
      convergeBoss: true,
      cap12: true,
      stealth: 1.10,
      maxDrones: 46,
      specialStat: 'droneCap',
      sizeMult: 2.95,
      hpMult: 5.10,
      fovMult: 1.72,
      speedMult: 0.86,
      barrels: [
        b({ shape: 'rail', offsetY: -0.24, length: 2.32, width: 0.34, proj: 'railSlug', delay: 0.0, reload: 1.05, dmg: 3.20, pen: 3.85, spd: 2.70, recoil: 0.22 }),
        b({ shape: 'rail', offsetY: 0.24, length: 2.32, width: 0.34, proj: 'railSlug', delay: 0.5, reload: 1.05, dmg: 3.20, pen: 3.85, spd: 2.70, recoil: 0.22 }),
        ...[45, 135, -135, -45].map((a, i) => b({ shape: 'factory', angle: a, length: 1.46, width: 0.62, proj: 'minion', maxChildren: 4, delay: i * 0.25, reload: 1.72, dmg: 1.50, pen: 1.88, spd: 1.22, recoil: 0.05 })),
        ...[90, -90, 162, -162].map((a, i) => b({ shape: 'drone', angle: a, length: 1.44, width: 0.56, proj: 'drone', maxChildren: 4, delay: i * 0.25, reload: 1.45, dmg: 1.65, pen: 2.02, spd: 1.30, recoil: 0.04 })),
        ...[22, -22, 114, -114].map((a, i) => b({ shape: 'swarm', angle: a, length: 1.50, width: 0.40, proj: 'swarm', delay: i * 0.25, reload: 0.60, dmg: 1.05, pen: 1.32, spd: 1.52, size: 0.78, recoil: 0.03 })),
      ],
      turrets: [0, 90, 180, -90].map((a) => autoTurret({ orbitR: 0.56, orbitAngle: a, radius: 0.22, length: 1.48, reload: 0.82, dmg: 1.25, pen: 1.65, proj: 'railSlug', spd: 2.15 })),
      upgrades: [],
    },

    // =========================================================================
    // 3. MACHINE GUN HIGH-TIER EXPANSION
    // =========================================================================
    mg_t8_mortar_titan: {
      name: 'Cataclysm Mortar',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'machine_gun',
      branch: 'Machine Gun Sovereign (Lv 150)',
      desc: 'Level 150 Siege Sovereign — triple bulged Cluster Bomb mortars backed by twin Trap-Shell flankers saturate the entire battlefield!',
      body: 'hex_heavy',
      cap12: true,
      specialStat: 'bulletSize',
      sizeMult: 1.30,
      hpMult: 1.75,
      fovMult: 1.24,
      speedMult: 0.93,
      barrels: [
        b({ shape: 'cluster', angle: 0, length: 2.16, width: 1.32, proj: 'clusterBomb', clusterCount: 8, delay: 0.0, reload: 1.72, dmg: 2.95, pen: 3.15, spd: 0.92, size: 1.72, recoil: 0.95 }),
        b({ shape: 'cluster', angle: -28, length: 1.92, width: 0.96, proj: 'clusterBomb', clusterCount: 6, delay: 0.35, reload: 1.82, dmg: 2.15, pen: 2.45, spd: 0.96, size: 1.45, recoil: 0.55 }),
        b({ shape: 'cluster', angle: 28, length: 1.92, width: 0.96, proj: 'clusterBomb', clusterCount: 6, delay: 0.70, reload: 1.82, dmg: 2.15, pen: 2.45, spd: 0.96, size: 1.45, recoil: 0.55 }),
        b({ shape: 'trapshell', angle: -135, length: 1.78, width: 0.88, proj: 'trapShell', delay: 0.2, reload: 1.58, dmg: 1.65, pen: 2.10, spd: 0.88, size: 1.32, recoil: 0.38 }),
        b({ shape: 'trapshell', angle: 135, length: 1.78, width: 0.88, proj: 'trapShell', delay: 0.7, reload: 1.58, dmg: 1.65, pen: 2.10, spd: 0.88, size: 1.32, recoil: 0.38 }),
      ],
      upgrades: ['mg_t9_siege_mortar', 'mg_t9_artillery'],
    },
    mg_t8_geyser: {
      name: 'Abyssal Geyser',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'machine_gun',
      branch: 'Machine Gun Sovereign (Lv 150)',
      desc: 'Level 150 Bloated-Rocket Sovereign — twin pressurized pressure-bladders unleash surging bullet floods backed by Rocketeer thrusters!',
      body: 'bloated_core',
      cap12: true,
      bloated: { fillRate: 0.52, drainRate: 0.44, maxSpeedMult: 2.85, emptySpeedMult: 0.42 },
      specialStat: 'bloatReservoir',
      sizeMult: 1.28,
      hpMult: 1.68,
      fovMult: 1.22,
      speedMult: 0.96,
      barrels: [
        b({ shape: 'bloat', offsetY: -0.34, length: 2.14, width: 0.86, accent: '#38bdf8', spurtCap: 5, delay: 0.0, reload: 0.74, dmg: 1.18, pen: 1.42, spd: 1.24, spread: 0.22, recoil: 0.26 }),
        b({ shape: 'bloat', offsetY: 0.34, length: 2.14, width: 0.86, accent: '#38bdf8', spurtCap: 5, delay: 0.5, reload: 0.74, dmg: 1.18, pen: 1.42, spd: 1.24, spread: 0.22, recoil: 0.26 }),
        b({ shape: 'rocket', angle: -34, length: 1.98, width: 0.82, proj: 'missile', delay: 0.25, reload: 1.42, dmg: 1.75, pen: 2.05, spd: 1.05, size: 1.32, recoil: 0.40 }),
        b({ shape: 'rocket', angle: 34, length: 1.98, width: 0.82, proj: 'missile', delay: 0.75, reload: 1.42, dmg: 1.75, pen: 2.05, spd: 1.05, size: 1.32, recoil: 0.40 }),
        b({ shape: 'gatling', angle: 180, length: 1.56, width: 0.54, reload: 0.65, dmg: 0.85, pen: 1.05, recoil: 0.95 }),
      ],
      upgrades: ['mg_t9_hydra_rockets', 'mg_t9_leviathan'],
    },
    mg_t9_siege_mortar: {
      name: 'Doomsday Mortar',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'machine_gun',
      branch: 'Machine Gun Titan (Lv 175)',
      desc: 'Level 175 Artillery Titan — Heavy Annihilator nose flanked by quad Cluster Mortars and rear Trap-Shell siege tubes!',
      body: 'juggernaut_oct',
      cap12: true,
      specialStat: 'bulletSize',
      sizeMult: 1.48,
      hpMult: 2.25,
      fovMult: 1.34,
      speedMult: 0.90,
      barrels: [
        b({ shape: 'heavy', angle: 0, length: 2.34, width: 1.54, delay: 0.0, reload: 1.58, dmg: 4.35, pen: 4.45, spd: 1.18, size: 1.92, recoil: 1.05 }),
        b({ shape: 'cluster', angle: -28, length: 2.06, width: 1.06, proj: 'clusterBomb', clusterCount: 8, delay: 0.25, reload: 1.65, dmg: 2.45, pen: 2.75, spd: 0.94, size: 1.54, recoil: 0.50 }),
        b({ shape: 'cluster', angle: 28, length: 2.06, width: 1.06, proj: 'clusterBomb', clusterCount: 8, delay: 0.75, reload: 1.65, dmg: 2.45, pen: 2.75, spd: 0.94, size: 1.54, recoil: 0.50 }),
        b({ shape: 'cluster', angle: -62, length: 1.88, width: 0.86, proj: 'clusterBomb', clusterCount: 6, delay: 0.50, reload: 1.72, dmg: 1.95, pen: 2.25, spd: 0.96, size: 1.38, recoil: 0.35 }),
        b({ shape: 'cluster', angle: 62, length: 1.88, width: 0.86, proj: 'clusterBomb', clusterCount: 6, delay: 0.10, reload: 1.72, dmg: 1.95, pen: 2.25, spd: 0.96, size: 1.38, recoil: 0.35 }),
        b({ shape: 'trapshell', angle: 150, length: 1.74, width: 0.86, proj: 'trapShell', delay: 0.3, reload: 1.55, dmg: 1.75, pen: 2.20, spd: 0.88, size: 1.32, recoil: 0.45 }),
        b({ shape: 'trapshell', angle: -150, length: 1.74, width: 0.86, proj: 'trapShell', delay: 0.8, reload: 1.55, dmg: 1.75, pen: 2.20, spd: 0.88, size: 1.32, recoil: 0.45 }),
      ],
      upgrades: ['megaship_mg_deluge', 'megaship_mg'],
    },
    mg_t9_hydra_rockets: {
      name: 'Hydra Salvo',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'machine_gun',
      branch: 'Machine Gun Titan (Lv 175)',
      desc: 'Level 175 Rocket-Deluge Titan — merges every rocketry family (Rocketeer, Glider, Skimmer, Sidewinder) with a central Bloated pressure core!',
      body: 'neptunus_hull',
      cap12: true,
      bloated: { fillRate: 0.56, drainRate: 0.42, maxSpeedMult: 2.95, emptySpeedMult: 0.45 },
      specialStat: 'bloatReservoir',
      sizeMult: 1.46,
      hpMult: 2.15,
      fovMult: 1.36,
      speedMult: 0.93,
      barrels: [
        b({ shape: 'bloat', angle: 0, length: 2.28, width: 1.12, accent: '#38bdf8', spurtCap: 6, delay: 0.0, reload: 0.68, dmg: 1.38, pen: 1.65, spd: 1.28, spread: 0.24, recoil: 0.30 }),
        b({ shape: 'rocket', angle: -24, length: 2.08, width: 0.84, proj: 'missile', delay: 0.15, reload: 1.32, dmg: 1.92, pen: 2.25, spd: 1.08, size: 1.38, recoil: 0.32 }),
        b({ shape: 'rocket', angle: 24, length: 2.08, width: 0.84, proj: 'missile', delay: 0.65, reload: 1.32, dmg: 1.92, pen: 2.25, spd: 1.08, size: 1.38, recoil: 0.32 }),
        b({ shape: 'sidewinder', angle: -52, length: 1.98, width: 0.84, proj: 'sidewinderShell', delay: 0.35, reload: 1.45, dmg: 1.85, pen: 2.15, spd: 0.94, size: 1.36, recoil: 0.24 }),
        b({ shape: 'sidewinder', angle: 52, length: 1.98, width: 0.84, proj: 'sidewinderShell', delay: 0.85, reload: 1.45, dmg: 1.85, pen: 2.15, spd: 0.94, size: 1.36, recoil: 0.24 }),
        b({ shape: 'glider', angle: -110, length: 1.82, width: 0.78, proj: 'gliderShell', delay: 0.25, reload: 1.50, dmg: 1.72, pen: 2.05, spd: 0.98, size: 1.30, recoil: 0.22 }),
        b({ shape: 'glider', angle: 110, length: 1.82, width: 0.78, proj: 'gliderShell', delay: 0.75, reload: 1.50, dmg: 1.72, pen: 2.05, spd: 0.98, size: 1.30, recoil: 0.22 }),
      ],
      upgrades: ['megaship_mg_deluge', 'megaship_mg'],
    },
    megaship_mg_deluge: {
      name: 'Leviathan Siege Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'machine_gun',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE MACHINE GUN MEGASHIP — colossal Bloated pressure bow flanked by triple Cluster Mortars, Gliders, Sidewinders, Skimmers, Gatling batteries & 4 Auto-Turrets!',
      body: 'megaship_mg',
      megaship: true,
      convergeBoss: true,
      cap12: true,
      bloated: { fillRate: 0.62, drainRate: 0.38, maxSpeedMult: 3.1, emptySpeedMult: 0.48 },
      specialStat: 'bloatReservoir',
      sizeMult: 3.00,
      hpMult: 5.25,
      fovMult: 1.62,
      speedMult: 0.85,
      barrels: [
        b({ shape: 'bloat', angle: 0, length: 1.96, width: 0.88, accent: '#38bdf8', spurtCap: 7, delay: 0.0, reload: 0.62, dmg: 1.55, pen: 1.88, spd: 1.32, spread: 0.26, recoil: 0.16 }),
        b({ shape: 'cluster', angle: -24, length: 1.76, width: 0.68, proj: 'clusterBomb', clusterCount: 9, delay: 0.15, reload: 1.55, dmg: 2.85, pen: 3.15, spd: 0.96, size: 1.62, recoil: 0.18 }),
        b({ shape: 'cluster', angle: 24, length: 1.76, width: 0.68, proj: 'clusterBomb', clusterCount: 9, delay: 0.65, reload: 1.55, dmg: 2.85, pen: 3.15, spd: 0.96, size: 1.62, recoil: 0.18 }),
        b({ shape: 'glider', angle: -54, length: 1.66, width: 0.56, proj: 'gliderShell', delay: 0.25, reload: 1.38, dmg: 1.95, pen: 2.30, spd: 1.00, size: 1.40, recoil: 0.10 }),
        b({ shape: 'glider', angle: 54, length: 1.66, width: 0.56, proj: 'gliderShell', delay: 0.75, reload: 1.38, dmg: 1.95, pen: 2.30, spd: 1.00, size: 1.40, recoil: 0.10 }),
        b({ shape: 'sidewinder', angle: -86, length: 1.62, width: 0.54, proj: 'sidewinderShell', delay: 0.1, reload: 1.42, dmg: 1.92, pen: 2.25, spd: 0.95, size: 1.38, recoil: 0.08 }),
        b({ shape: 'sidewinder', angle: 86, length: 1.62, width: 0.54, proj: 'sidewinderShell', delay: 0.6, reload: 1.42, dmg: 1.92, pen: 2.25, spd: 0.95, size: 1.38, recoil: 0.08 }),
        b({ shape: 'skimmer', angle: -124, length: 1.58, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.35, reload: 1.48, dmg: 1.95, pen: 2.28, spd: 0.90, size: 1.40, recoil: 0.10 }),
        b({ shape: 'skimmer', angle: 124, length: 1.58, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.85, reload: 1.48, dmg: 1.95, pen: 2.28, spd: 0.90, size: 1.40, recoil: 0.10 }),
        ...[-156, 156, -172, 172].map((a, i) => b({ shape: 'gatling', angle: a, length: 1.48, width: 0.34, delay: i * 0.25, reload: 0.56, dmg: 0.95, pen: 1.25, recoil: 0.22 })),
      ],
      turrets: [40, 140, -140, -40].map((a) => autoTurret({ orbitR: 0.56, orbitAngle: a, radius: 0.22, length: 1.38, reload: 0.65, dmg: 1.05, pen: 1.38, proj: 'missile', spd: 1.05 })),
      upgrades: [],
    },

    // =========================================================================
    // 4. FLANK GUARD HIGH-TIER EXPANSION
    // =========================================================================
    flank_t8_gyro_blade: {
      name: 'Tempest Sawjet',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'flank_guard',
      branch: 'Flank Sovereign (Lv 150)',
      desc: 'Level 150 Interceptor Sovereign — supersonic 4-jet booster hurling twin Boomerang chutes forward and delta Gliders on its wings!',
      body: 'triangle_ram',
      cap12: true,
      specialStat: 'thrusterBoost',
      sizeMult: 1.20,
      hpMult: 1.52,
      fovMult: 1.26,
      speedMult: 1.24,
      barrels: [
        b({ shape: 'blade', offsetY: -0.32, length: 2.02, width: 0.62, proj: 'boomerang', delay: 0.0, reload: 0.94, dmg: 1.52, pen: 1.92, spd: 1.35, recoil: 0.16 }),
        b({ shape: 'blade', offsetY: 0.32, length: 2.02, width: 0.62, proj: 'boomerang', delay: 0.5, reload: 0.94, dmg: 1.52, pen: 1.92, spd: 1.35, recoil: 0.16 }),
        b({ shape: 'glider', angle: -86, length: 1.74, width: 0.74, proj: 'gliderShell', delay: 0.25, reload: 1.45, dmg: 1.55, pen: 1.88, spd: 0.96, size: 1.26, recoil: 0.18 }),
        b({ shape: 'glider', angle: 86, length: 1.74, width: 0.74, proj: 'gliderShell', delay: 0.75, reload: 1.45, dmg: 1.55, pen: 1.88, spd: 0.96, size: 1.26, recoil: 0.18 }),
        ...[-142, 142, -162, 162].map((a, i) => b({ shape: 'normal', angle: a, length: 1.66, width: 0.52, delay: (i % 2) * 0.4, reload: 0.58, dmg: 0.78, pen: 0.98, recoil: 1.18 })),
      ],
      upgrades: ['flank_t9_hyper_sawjet', 'flank_t9_valkyrie'],
    },
    flank_t8_pulsar_octo: {
      name: 'Pulsar Octo',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'flank_guard',
      branch: 'Flank Sovereign (Lv 150)',
      desc: 'Level 150 360° Energy Sovereign — alternates 4 Crystal Plasma Beams with 4 Chain-Tesla Coils around a spinning octagonal fortress!',
      body: 'octagon',
      cap12: true,
      beamRange: 500,
      baseChainRange: 175,
      specialStat: 'bulletVelocity',
      sizeMult: 1.28,
      hpMult: 1.72,
      fovMult: 1.26,
      speedMult: 0.94,
      barrels: [
        ...[0, 90, 180, -90].map((a, i) => b({ shape: 'prism', angle: a, length: 1.98, width: 0.62, proj: 'plasmaBeam', accent: '#facc15', delay: i * 0.25, reload: 1.18, dmg: 1.55, pen: 2.05, recoil: 0.04 })),
        ...[45, 135, -135, -45].map((a, i) => b({ shape: 'tesla', angle: a, length: 1.92, width: 0.52, proj: 'teslaArc', chainCount: 4, accent: '#67e8f9', delay: i * 0.25, reload: 0.92, dmg: 1.22, pen: 1.55, spd: 1.52, recoil: 0.04 })),
      ],
      turrets: [autoTurret({ radius: 0.42, length: 1.50, reload: 0.68, dmg: 0.96, pen: 1.28 })],
      upgrades: ['flank_t9_solar_octo', 'flank_t9_constellation'],
    },
    flank_t9_hyper_sawjet: {
      name: 'Mach Sawjet',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'flank_guard',
      branch: 'Flank Titan (Lv 175)',
      desc: 'Level 175 Supersonic Titan — 6 jet thrusters propel quad Boomerang launchers, twin wing Skimmers, and a central Rocketeer nose!',
      body: 'dread_ram',
      cap12: true,
      specialStat: 'thrusterBoost',
      sizeMult: 1.38,
      hpMult: 1.98,
      fovMult: 1.36,
      speedMult: 1.26,
      barrels: [
        b({ shape: 'rocket', angle: 0, length: 2.22, width: 0.88, proj: 'missile', reload: 1.22, dmg: 2.15, pen: 2.48, spd: 1.15, size: 1.42, recoil: 0.35 }),
        ...[-22, 22, -48, 48].map((a, i) => b({ shape: 'blade', angle: a, length: 2.02, width: 0.56, proj: 'boomerang', delay: (i % 2) * 0.5, reload: 0.90, dmg: 1.58, pen: 1.98, spd: 1.38, recoil: 0.14 })),
        b({ shape: 'skimmer', angle: -90, length: 1.84, width: 0.78, proj: 'skimmerShell', subBarrels: 3, delay: 0.2, reload: 1.48, dmg: 1.78, pen: 2.12, spd: 0.88, size: 1.34, recoil: 0.16 }),
        b({ shape: 'skimmer', angle: 90, length: 1.84, width: 0.78, proj: 'skimmerShell', subBarrels: 3, delay: 0.7, reload: 1.48, dmg: 1.78, pen: 2.12, spd: 0.88, size: 1.34, recoil: 0.16 }),
        ...[-136, 136, -152, 152, -168, 168].map((a, i) => b({ shape: 'normal', angle: a, length: 1.70, width: 0.46, delay: (i % 3) * 0.33, reload: 0.56, dmg: 0.82, pen: 1.05, recoil: 1.08 })),
      ],
      upgrades: ['megaship_flank_comet', 'megaship_flank'],
    },
    flank_t9_solar_octo: {
      name: 'Solar Octo-Core',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'flank_guard',
      branch: 'Flank Titan (Lv 175)',
      desc: 'Level 175 360° Titan — radiates 4 Plasma Beams, 4 Tesla Coils, 4 Auto-Shell tubes & 3 orbital deck Auto-Turrets in every direction!',
      body: 'behemoth_oct',
      cap12: true,
      beamRange: 540,
      baseChainRange: 185,
      specialStat: 'bulletVelocity',
      sizeMult: 1.46,
      hpMult: 2.20,
      fovMult: 1.38,
      speedMult: 0.92,
      barrels: [
        ...[0, 90, 180, -90].map((a, i) => b({ shape: 'prism', angle: a, length: 2.02, width: 0.62, proj: 'plasmaBeam', accent: '#facc15', delay: i * 0.25, reload: 1.12, dmg: 1.65, pen: 2.15, recoil: 0.04 })),
        ...[30, 120, -150, -60].map((a, i) => b({ shape: 'tesla', angle: a, length: 1.94, width: 0.48, proj: 'teslaArc', chainCount: 5, accent: '#67e8f9', delay: i * 0.25, reload: 0.88, dmg: 1.30, pen: 1.65, spd: 1.56, recoil: 0.03 })),
        ...[60, 150, -120, -30].map((a, i) => b({ shape: 'autoshell', angle: a, length: 1.84, width: 0.78, proj: 'autoShell', delay: i * 0.25, reload: 1.58, dmg: 1.68, pen: 2.05, spd: 0.90, size: 1.34, recoil: 0.06 })),
      ],
      turrets: [0, 120, -120].map((a) => autoTurret({ orbitR: 0.50, orbitAngle: a, radius: 0.28, length: 1.40, reload: 0.72, dmg: 0.98, pen: 1.30 })),
      upgrades: ['megaship_flank_comet', 'megaship_flank'],
    },
    megaship_flank_comet: {
      name: 'Hypernova Jet Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'flank_guard',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE FLANK MEGASHIP — high-velocity jet flagship packing Boomerang chutes, dual Skimmers, dual Gliders, quad Auto-Shell launchers, 6 afterburner thrusters & 4 Auto-Turrets!',
      body: 'megaship_flank',
      megaship: true,
      convergeBoss: true,
      cap12: true,
      specialStat: 'thrusterBoost',
      sizeMult: 2.90,
      hpMult: 4.95,
      fovMult: 1.64,
      speedMult: 1.04,
      barrels: [
        b({ shape: 'rocket', angle: 0, length: 1.96, width: 0.64, proj: 'missile', reload: 1.08, dmg: 2.45, pen: 2.85, spd: 1.22, size: 1.48, recoil: 0.14 }),
        b({ shape: 'blade', angle: -22, length: 1.78, width: 0.44, proj: 'boomerang', delay: 0.0, reload: 0.84, dmg: 1.72, pen: 2.15, spd: 1.42, recoil: 0.08 }),
        b({ shape: 'blade', angle: 22, length: 1.78, width: 0.44, proj: 'boomerang', delay: 0.5, reload: 0.84, dmg: 1.72, pen: 2.15, spd: 1.42, recoil: 0.08 }),
        b({ shape: 'glider', angle: -54, length: 1.68, width: 0.54, proj: 'gliderShell', delay: 0.2, reload: 1.35, dmg: 1.92, pen: 2.25, spd: 1.02, size: 1.38, recoil: 0.08 }),
        b({ shape: 'glider', angle: 54, length: 1.68, width: 0.54, proj: 'gliderShell', delay: 0.7, reload: 1.35, dmg: 1.92, pen: 2.25, spd: 1.02, size: 1.38, recoil: 0.08 }),
        b({ shape: 'skimmer', angle: -86, length: 1.64, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.3, reload: 1.44, dmg: 1.95, pen: 2.28, spd: 0.92, size: 1.40, recoil: 0.08 }),
        b({ shape: 'skimmer', angle: 86, length: 1.64, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.8, reload: 1.44, dmg: 1.95, pen: 2.28, spd: 0.92, size: 1.40, recoil: 0.08 }),
        b({ shape: 'autoshell', angle: -116, length: 1.56, width: 0.56, proj: 'autoShell', delay: 0.15, reload: 1.52, dmg: 1.85, pen: 2.20, spd: 0.94, size: 1.38, recoil: 0.08 }),
        b({ shape: 'autoshell', angle: 116, length: 1.56, width: 0.56, proj: 'autoShell', delay: 0.65, reload: 1.52, dmg: 1.85, pen: 2.20, spd: 0.94, size: 1.38, recoil: 0.08 }),
        ...[-142, 142, -156, 156, -170, 170].map((a, i) => b({ shape: 'gatling', angle: a, length: 1.50, width: 0.34, delay: (i % 3) * 0.33, reload: 0.54, dmg: 0.95, pen: 1.22, recoil: 0.36 })),
      ],
      turrets: [45, 135, -135, -45].map((a) => autoTurret({ orbitR: 0.56, orbitAngle: a, radius: 0.22, length: 1.40, reload: 0.66, dmg: 1.05, pen: 1.38 })),
      upgrades: [],
    },

    // =========================================================================
    // 5. ARTIFICER HIGH-TIER EXPANSION
    // =========================================================================
    art_t8_obelisk: {
      name: 'Prism Obelisk',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'artificer',
      branch: 'Artificer Sovereign (Lv 150)',
      desc: 'Level 150 Optical Sovereign — quad converging Crystal Plasma Beams paired with twin hourglass Stasis Containment emitters!',
      body: 'double_hex',
      cap12: true,
      beamRange: 580,
      specialStat: 'bulletVelocity',
      sizeMult: 1.24,
      hpMult: 1.58,
      fovMult: 1.32,
      speedMult: 0.96,
      barrels: [
        b({ shape: 'prism', angle: -12, length: 2.24, width: 0.58, proj: 'plasmaBeam', accent: '#facc15', delay: 0.0, reload: 1.08, dmg: 1.62, pen: 2.25, recoil: 0.14 }),
        b({ shape: 'prism', angle: 12, length: 2.24, width: 0.58, proj: 'plasmaBeam', accent: '#facc15', delay: 0.5, reload: 1.08, dmg: 1.62, pen: 2.25, recoil: 0.14 }),
        b({ shape: 'prism', angle: -34, length: 1.98, width: 0.50, proj: 'plasmaBeam', accent: '#38bdf8', delay: 0.25, reload: 1.18, dmg: 1.45, pen: 1.98, recoil: 0.12 }),
        b({ shape: 'prism', angle: 34, length: 1.98, width: 0.50, proj: 'plasmaBeam', accent: '#38bdf8', delay: 0.75, reload: 1.18, dmg: 1.45, pen: 1.98, recoil: 0.12 }),
        b({ shape: 'stasis', angle: -128, length: 1.78, width: 0.76, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.2, reload: 1.65, dmg: 1.38, pen: 1.85, spd: 1.08, recoil: 0.16 }),
        b({ shape: 'stasis', angle: 128, length: 1.78, width: 0.76, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.7, reload: 1.65, dmg: 1.38, pen: 1.85, spd: 1.08, recoil: 0.16 }),
      ],
      upgrades: ['art_t9_prism_monolith', 'art_t9_plasma_storm'],
    },
    art_t8_gravity_saw: {
      name: 'Singularity Saw',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'artificer',
      branch: 'Artificer Sovereign (Lv 150)',
      desc: 'Level 150 Gravity-Blade Sovereign — dual Vortex dishes pull targets straight into sweeping Boomerang blades & Tesla chain arcs!',
      body: 'scythe_star',
      cap12: true,
      baseChainRange: 185,
      specialStat: 'bulletSize',
      sizeMult: 1.26,
      hpMult: 1.68,
      fovMult: 1.28,
      speedMult: 0.98,
      barrels: [
        b({ shape: 'vortex', offsetY: -0.34, length: 2.08, width: 0.88, proj: 'vortexOrb', vortexPull: 250, delay: 0.0, reload: 1.52, dmg: 1.65, pen: 2.05, spd: 0.98, size: 1.42, recoil: 0.24 }),
        b({ shape: 'vortex', offsetY: 0.34, length: 2.08, width: 0.88, proj: 'vortexOrb', vortexPull: 250, delay: 0.5, reload: 1.52, dmg: 1.65, pen: 2.05, spd: 0.98, size: 1.42, recoil: 0.24 }),
        b({ shape: 'blade', angle: -42, length: 1.92, width: 0.62, proj: 'boomerang', delay: 0.25, reload: 0.95, dmg: 1.52, pen: 1.92, spd: 1.34, recoil: 0.14 }),
        b({ shape: 'blade', angle: 42, length: 1.92, width: 0.62, proj: 'boomerang', delay: 0.75, reload: 0.95, dmg: 1.52, pen: 1.92, spd: 1.34, recoil: 0.14 }),
        b({ shape: 'tesla', angle: -135, length: 1.82, width: 0.50, proj: 'teslaArc', chainCount: 5, accent: '#67e8f9', delay: 0.2, reload: 0.96, dmg: 1.28, pen: 1.62, spd: 1.55, recoil: 0.12 }),
        b({ shape: 'tesla', angle: 135, length: 1.82, width: 0.50, proj: 'teslaArc', chainCount: 5, accent: '#67e8f9', delay: 0.7, reload: 0.96, dmg: 1.28, pen: 1.62, spd: 1.55, recoil: 0.12 }),
      ],
      upgrades: ['art_t9_maelstrom_well', 'art_t9_cosmic_well'],
    },
    art_t9_prism_monolith: {
      name: 'Solar Monolith',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'artificer',
      branch: 'Artificer Titan (Lv 175)',
      desc: 'Level 175 Optical Titan — 6 Crystal Plasma Beams + heavy central Railgun + twin Stasis Containment emitters vaporize distant targets!',
      body: 'behemoth_oct',
      cap12: true,
      beamRange: 640,
      specialStat: 'bulletVelocity',
      sizeMult: 1.44,
      hpMult: 2.08,
      fovMult: 1.42,
      speedMult: 0.93,
      barrels: [
        b({ shape: 'rail', angle: 0, length: 2.68, width: 0.54, proj: 'railSlug', reload: 1.18, dmg: 2.95, pen: 3.55, spd: 2.55, recoil: 0.35 }),
        ...[-18, 18, -42, 42, -74, 74].map((a, i) => b({ shape: 'prism', angle: a, length: 2.12, width: 0.52, proj: 'plasmaBeam', accent: i % 2 === 0 ? '#facc15' : '#38bdf8', delay: (i % 3) * 0.33, reload: 1.06, dmg: 1.58, pen: 2.18, recoil: 0.08 })),
        b({ shape: 'stasis', angle: -140, length: 1.82, width: 0.78, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.25, reload: 1.52, dmg: 1.48, pen: 1.98, spd: 1.10, recoil: 0.12 }),
        b({ shape: 'stasis', angle: 140, length: 1.82, width: 0.78, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.75, reload: 1.52, dmg: 1.48, pen: 1.98, spd: 1.10, recoil: 0.12 }),
      ],
      upgrades: ['megaship_artificer', 'megaship_artificer_void'],
    },
    art_t9_maelstrom_well: {
      name: 'Abyssal Quasar',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'artificer',
      branch: 'Artificer Titan (Lv 175)',
      desc: 'Level 175 Singularity Titan — triple Vortex wells collapse enemies into 4 Tesla prongs and 4 orbiting Boomerang chutes!',
      body: 'octagon',
      cap12: true,
      baseChainRange: 205,
      specialStat: 'bulletSize',
      sizeMult: 1.46,
      hpMult: 2.18,
      fovMult: 1.38,
      speedMult: 0.94,
      barrels: [
        ...[0, -34, 34].map((a, i) => b({ shape: 'vortex', angle: a, length: 2.14, width: 0.88, proj: 'vortexOrb', vortexPull: 280, delay: i * 0.33, reload: 1.46, dmg: 1.82, pen: 2.25, spd: 1.00, size: 1.48, recoil: 0.20 })),
        ...[75, -75, 138, -138].map((a, i) => b({ shape: 'tesla', angle: a, length: 1.96, width: 0.50, proj: 'teslaArc', chainCount: 6, accent: '#67e8f9', delay: i * 0.25, reload: 0.88, dmg: 1.38, pen: 1.75, spd: 1.60, recoil: 0.08 })),
        ...[108, -108, 172, -172].map((a, i) => b({ shape: 'blade', angle: a, length: 1.86, width: 0.56, proj: 'boomerang', delay: i * 0.25, reload: 0.94, dmg: 1.55, pen: 1.95, spd: 1.36, recoil: 0.08 })),
      ],
      upgrades: ['megaship_artificer_void', 'megaship_artificer'],
    },
    megaship_artificer_void: {
      name: 'Event Horizon Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'artificer',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE ARTIFICER MEGASHIP — gravity singularity dreadnought uniting 3 Vortex wells, 4 Stasis Containment emitters, 4 Chain-Tesla prongs, dual Plasma Beams & 4 Tesla Auto-Turrets!',
      body: 'megaship_artificer',
      megaship: true,
      convergeBoss: true,
      cap12: true,
      beamRange: 660,
      baseChainRange: 230,
      specialStat: 'bulletSize',
      sizeMult: 2.95,
      hpMult: 5.15,
      fovMult: 1.65,
      speedMult: 0.86,
      barrels: [
        ...[0, -28, 28].map((a, i) => b({ shape: 'vortex', angle: a, length: 1.86, width: 0.64, proj: 'vortexOrb', vortexPull: 310, delay: i * 0.33, reload: 1.38, dmg: 2.15, pen: 2.65, spd: 1.04, size: 1.56, recoil: 0.12 })),
        b({ shape: 'prism', angle: -56, length: 1.82, width: 0.44, proj: 'plasmaBeam', accent: '#facc15', delay: 0.0, reload: 1.02, dmg: 1.85, pen: 2.45, recoil: 0.06 }),
        b({ shape: 'prism', angle: 56, length: 1.82, width: 0.44, proj: 'plasmaBeam', accent: '#facc15', delay: 0.5, reload: 1.02, dmg: 1.85, pen: 2.45, recoil: 0.06 }),
        ...[84, -84, 148, -148].map((a, i) => b({ shape: 'stasis', angle: a, length: 1.62, width: 0.54, proj: 'stasisGateShell', accent: '#a78bfa', delay: i * 0.25, reload: 1.48, dmg: 1.62, pen: 2.15, spd: 1.12, recoil: 0.06 })),
        ...[116, -116, 174, -174].map((a, i) => b({ shape: 'tesla', angle: a, length: 1.68, width: 0.42, proj: 'teslaArc', chainCount: 7, accent: '#67e8f9', delay: i * 0.25, reload: 0.84, dmg: 1.52, pen: 1.95, spd: 1.64, recoil: 0.05 })),
      ],
      turrets: [45, 135, -135, -45].map((a) => autoTurret({ orbitR: 0.56, orbitAngle: a, radius: 0.22, length: 1.42, reload: 0.78, dmg: 1.20, pen: 1.58, proj: 'teslaArc', spd: 1.68 })),
      upgrades: [],
    },

    // =========================================================================
    // 6. STRATAGIER HIGH-TIER EXPANSION
    // =========================================================================
    strat_t8_caltrop_king: {
      name: 'Thorn Fortress',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'stratagier',
      branch: 'Stratagier Sovereign (Lv 150)',
      desc: 'Level 150 Hazard Sovereign — quad serrated Caltrop dispensers, dual hooded Decoy mines & twin Tripwire stakes lock down entire zones!',
      body: 'hex_heavy',
      cap12: true,
      specialStat: 'bulletSize',
      sizeMult: 1.28,
      hpMult: 1.85,
      fovMult: 1.28,
      speedMult: 0.94,
      barrels: [
        ...[0, 90, 180, -90].map((a, i) => b({ shape: 'caltrop', angle: a, length: 1.86, width: 0.88, proj: 'caltropShell', delay: i * 0.25, reload: 1.32, dmg: 1.65, pen: 2.25, spd: 1.05, size: 1.28, recoil: 0.14 })),
        b({ shape: 'decoy', angle: -45, length: 1.72, width: 0.84, proj: 'decoyMine', delay: 0.2, reload: 1.68, dmg: 1.85, pen: 2.35, spd: 0.78, recoil: 0.14 }),
        b({ shape: 'decoy', angle: 45, length: 1.72, width: 0.84, proj: 'decoyMine', delay: 0.7, reload: 1.68, dmg: 1.85, pen: 2.35, spd: 0.78, recoil: 0.14 }),
        b({ shape: 'tripwire', angle: -135, length: 1.88, width: 0.56, proj: 'tripwireShell', accent: '#fb923c', delay: 0.3, reload: 1.48, dmg: 1.55, pen: 2.05, spd: 1.15, recoil: 0.12 }),
        b({ shape: 'tripwire', angle: 135, length: 1.88, width: 0.56, proj: 'tripwireShell', accent: '#fb923c', delay: 0.8, reload: 1.48, dmg: 1.55, pen: 2.05, spd: 1.15, recoil: 0.12 }),
      ],
      upgrades: ['strat_t9_bramble_keep', 'strat_t9_trapsmith'],
    },
    strat_t8_stasis_nexus: {
      name: 'Stasis Nexus',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'stratagier',
      branch: 'Stratagier Sovereign (Lv 150)',
      desc: 'Level 150 Grid Sovereign — projects freezing Stasis Containment gates while firing Ricochet Deflectors & tactical Splitter shells!',
      body: 'octagon',
      cap12: true,
      specialStat: 'bulletVelocity',
      sizeMult: 1.26,
      hpMult: 1.72,
      fovMult: 1.32,
      speedMult: 0.96,
      barrels: [
        b({ shape: 'stasis', angle: -24, length: 1.98, width: 0.80, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.0, reload: 1.42, dmg: 1.55, pen: 2.05, spd: 1.15, recoil: 0.16 }),
        b({ shape: 'stasis', angle: 24, length: 1.98, width: 0.80, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.5, reload: 1.42, dmg: 1.55, pen: 2.05, spd: 1.15, recoil: 0.16 }),
        b({ shape: 'splitter', angle: 0, length: 2.12, width: 0.84, proj: 'splitShell', splitBase: 4, splitDelay: 1.35, reload: 1.36, dmg: 1.78, pen: 2.15, spd: 1.18, size: 1.35, recoil: 0.24 }),
        b({ shape: 'ricochet', angle: -115, length: 1.88, width: 0.54, proj: 'ricochetShell', delay: 0.25, reload: 0.96, dmg: 1.32, pen: 1.68, spd: 1.36, recoil: 0.12 }),
        b({ shape: 'ricochet', angle: 115, length: 1.88, width: 0.54, proj: 'ricochetShell', delay: 0.75, reload: 0.96, dmg: 1.32, pen: 1.68, spd: 1.36, recoil: 0.12 }),
      ],
      upgrades: ['strat_t9_prism_labyrinth', 'strat_t9_matrix'],
    },
    strat_t9_bramble_keep: {
      name: 'Bramble Citadel',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'stratagier',
      branch: 'Stratagier Titan (Lv 175)',
      desc: 'Level 175 Fortress Titan — encircles itself in Caltrop thorns, Trap-Shell walls, hooded Decoys, Tripwires & twin deck Auto-Turrets!',
      body: 'juggernaut_oct',
      cap12: true,
      specialStat: 'bulletSize',
      sizeMult: 1.48,
      hpMult: 2.35,
      fovMult: 1.36,
      speedMult: 0.90,
      barrels: [
        ...[0, 120, -120].map((a, i) => b({ shape: 'caltrop', angle: a, length: 1.90, width: 0.90, proj: 'caltropShell', delay: i * 0.33, reload: 1.24, dmg: 1.78, pen: 2.42, spd: 1.08, size: 1.32, recoil: 0.12 })),
        ...[60, 180, -60].map((a, i) => b({ shape: 'trapshell', angle: a, length: 1.86, width: 0.88, proj: 'trapShell', delay: i * 0.33, reload: 1.42, dmg: 1.82, pen: 2.38, spd: 0.90, size: 1.34, recoil: 0.12 })),
        b({ shape: 'decoy', angle: -30, length: 1.74, width: 0.78, proj: 'decoyMine', delay: 0.25, reload: 1.58, dmg: 1.92, pen: 2.45, spd: 0.80, recoil: 0.10 }),
        b({ shape: 'decoy', angle: 30, length: 1.74, width: 0.78, proj: 'decoyMine', delay: 0.75, reload: 1.58, dmg: 1.92, pen: 2.45, spd: 0.80, recoil: 0.10 }),
      ],
      turrets: [
        autoTurret({ orbitR: 0.48, orbitAngle: -90, radius: 0.30, length: 1.42, reload: 0.70, dmg: 1.02, pen: 1.35 }),
        autoTurret({ orbitR: 0.48, orbitAngle: 90, radius: 0.30, length: 1.42, reload: 0.70, dmg: 1.02, pen: 1.35 }),
      ],
      upgrades: ['megaship_stratagier_web', 'megaship_stratagier'],
    },
    strat_t9_prism_labyrinth: {
      name: 'Chrono Labyrinth',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'stratagier',
      branch: 'Stratagier Titan (Lv 175)',
      desc: 'Level 175 Grid Titan — weaves dual Electric Gates + dual Stasis Gates around quad Ricochet Splitters to trap & shred enemies!',
      body: 'double_hex',
      cap12: true,
      specialStat: 'bulletVelocity',
      sizeMult: 1.46,
      hpMult: 2.18,
      fovMult: 1.40,
      speedMult: 0.92,
      barrels: [
        b({ shape: 'gate', angle: -24, length: 2.02, width: 0.80, proj: 'gateShell', accent: '#38bdf8', delay: 0.0, reload: 1.36, dmg: 1.62, pen: 2.18, spd: 1.16, recoil: 0.14 }),
        b({ shape: 'gate', angle: 24, length: 2.02, width: 0.80, proj: 'gateShell', accent: '#38bdf8', delay: 0.5, reload: 1.36, dmg: 1.62, pen: 2.18, spd: 1.16, recoil: 0.14 }),
        b({ shape: 'stasis', angle: -66, length: 1.94, width: 0.78, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.25, reload: 1.42, dmg: 1.62, pen: 2.18, spd: 1.14, recoil: 0.12 }),
        b({ shape: 'stasis', angle: 66, length: 1.94, width: 0.78, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.75, reload: 1.42, dmg: 1.62, pen: 2.18, spd: 1.14, recoil: 0.12 }),
        b({ shape: 'splitter', angle: 0, length: 2.18, width: 0.86, proj: 'splitShell', splitBase: 5, splitDelay: 1.25, reload: 1.32, dmg: 1.92, pen: 2.35, spd: 1.22, size: 1.38, recoil: 0.20 }),
        ...[-130, 130, 180].map((a, i) => b({ shape: 'ricochet', angle: a, length: 1.88, width: 0.54, proj: 'ricochetShell', delay: i * 0.33, reload: 0.92, dmg: 1.42, pen: 1.78, spd: 1.38, recoil: 0.10 })),
      ],
      upgrades: ['megaship_stratagier_web', 'megaship_stratagier'],
    },
    megaship_stratagier_web: {
      name: 'Chrono Labyrinth Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'stratagier',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE STRATAGIER MEGASHIP — battlefield fortress weaving Stasis & Electric Gates, 4 Caltrop dispensers, 4 Trap-Shell bays, Decoy hoods, Tripwires & 4 Auto-Turrets!',
      body: 'megaship_stratagier',
      megaship: true,
      convergeBoss: true,
      cap12: true,
      specialStat: 'bulletSize',
      sizeMult: 2.98,
      hpMult: 5.45,
      fovMult: 1.64,
      speedMult: 0.85,
      barrels: [
        b({ shape: 'gate', angle: -18, length: 1.80, width: 0.54, proj: 'gateShell', accent: '#38bdf8', delay: 0.0, reload: 1.28, dmg: 1.85, pen: 2.45, spd: 1.18, recoil: 0.08 }),
        b({ shape: 'gate', angle: 18, length: 1.80, width: 0.54, proj: 'gateShell', accent: '#38bdf8', delay: 0.5, reload: 1.28, dmg: 1.85, pen: 2.45, spd: 1.18, recoil: 0.08 }),
        b({ shape: 'stasis', angle: -52, length: 1.74, width: 0.54, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.25, reload: 1.32, dmg: 1.85, pen: 2.45, spd: 1.16, recoil: 0.08 }),
        b({ shape: 'stasis', angle: 52, length: 1.74, width: 0.54, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.75, reload: 1.32, dmg: 1.85, pen: 2.45, spd: 1.16, recoil: 0.08 }),
        ...[86, -86, 152, -152].map((a, i) => b({ shape: 'caltrop', angle: a, length: 1.64, width: 0.58, proj: 'caltropShell', delay: i * 0.25, reload: 1.20, dmg: 1.92, pen: 2.55, spd: 1.10, size: 1.34, recoil: 0.06 })),
        ...[118, -118].map((a, i) => b({ shape: 'trapshell', angle: a, length: 1.64, width: 0.58, proj: 'trapShell', delay: i * 0.5, reload: 1.34, dmg: 1.95, pen: 2.52, spd: 0.92, size: 1.36, recoil: 0.06 })),
        b({ shape: 'decoy', angle: 180, length: 1.60, width: 0.62, proj: 'decoyMine', reload: 1.48, dmg: 2.15, pen: 2.65, spd: 0.84, recoil: 0.06 }),
        b({ shape: 'tripwire', angle: 0, length: 1.88, width: 0.42, proj: 'tripwireShell', accent: '#fb923c', reload: 1.32, dmg: 1.78, pen: 2.35, spd: 1.22, recoil: 0.06 }),
      ],
      turrets: [45, 135, -135, -45].map((a) => autoTurret({ orbitR: 0.56, orbitAngle: a, radius: 0.22, length: 1.42, reload: 0.68, dmg: 1.12, pen: 1.48 })),
      upgrades: [],
    },

    // =========================================================================
    // 7. SCAVENGER HIGH-TIER EXPANSION
    // =========================================================================
    scav_t8_plasma_maw: {
      name: 'Core Devourer',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'scavenger',
      branch: 'Scavenger Sovereign (Lv 150)',
      desc: 'Level 150 Plasma-Maw Sovereign — twin wide vacuum funnels inhale shapes & feed dual Plasma Prisms + a heavy rear exhaust bore!',
      body: 'hex_heavy',
      cap12: true,
      scavenger: { stomachCap: 22, vacuumRange: 270, eatSlots: 6 },
      beamRange: 520,
      specialStat: 'stomachCap',
      sizeMult: 1.28,
      hpMult: 1.76,
      fovMult: 1.28,
      speedMult: 0.96,
      barrels: [
        b({ shape: 'vacuum', angle: -24, length: 1.92, width: 1.05, decorative: true }),
        b({ shape: 'vacuum', angle: 24, length: 1.92, width: 1.05, decorative: true }),
        b({ shape: 'prism', angle: -10, length: 2.12, width: 0.52, proj: 'plasmaBeam', accent: '#facc15', delay: 0.0, reload: 1.14, dmg: 1.58, pen: 2.12, recoil: 0.14 }),
        b({ shape: 'prism', angle: 10, length: 2.12, width: 0.52, proj: 'plasmaBeam', accent: '#facc15', delay: 0.5, reload: 1.14, dmg: 1.58, pen: 2.12, recoil: 0.14 }),
        b({ shape: 'exhaust', angle: 180, length: 1.88, width: 1.16, reload: 1.05, dmg: 2.25, pen: 2.55, spd: 1.16, size: 1.48, recoil: 0.65 }),
      ],
      upgrades: ['scav_t9_abyss_maw', 'scav_t9_behemoth'],
    },
    scav_t8_scrap_carrier: {
      name: 'Scrap Carrier',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'scavenger',
      branch: 'Scavenger Sovereign (Lv 150)',
      desc: 'Level 150 Recycler Sovereign — devours polygon fields and repurposes scrap directly into Swarm-Pods, Auto-Shells & Foundry Minions!',
      body: 'double_hex',
      cap12: true,
      scavenger: { stomachCap: 22, vacuumRange: 260, eatSlots: 5 },
      maxDrones: 20,
      specialStat: 'stomachCap',
      sizeMult: 1.28,
      hpMult: 1.72,
      fovMult: 1.28,
      speedMult: 0.95,
      barrels: [
        b({ shape: 'vacuum', angle: 0, length: 1.98, width: 1.22, decorative: true }),
        b({ shape: 'swarmpod', angle: -42, length: 1.92, width: 0.84, proj: 'swarmPod', delay: 0.0, reload: 1.42, dmg: 1.45, pen: 1.78, spd: 0.94, size: 1.28, recoil: 0.18 }),
        b({ shape: 'swarmpod', angle: 42, length: 1.92, width: 0.84, proj: 'swarmPod', delay: 0.5, reload: 1.42, dmg: 1.45, pen: 1.78, spd: 0.94, size: 1.28, recoil: 0.18 }),
        b({ shape: 'autoshell', angle: -135, length: 1.84, width: 0.88, proj: 'autoShell', delay: 0.25, reload: 1.56, dmg: 1.75, pen: 2.15, spd: 0.92, size: 1.38, recoil: 0.24 }),
        b({ shape: 'autoshell', angle: 135, length: 1.84, width: 0.88, proj: 'autoShell', delay: 0.75, reload: 1.56, dmg: 1.75, pen: 2.15, spd: 0.92, size: 1.38, recoil: 0.24 }),
        b({ shape: 'exhaust', angle: 180, length: 1.82, width: 1.04, reload: 1.10, dmg: 1.95, pen: 2.25, spd: 1.12, size: 1.38, recoil: 0.45 }),
      ],
      upgrades: ['scav_t9_fleet_recycler', 'scav_t9_foundry'],
    },
    scav_t9_abyss_maw: {
      name: 'Abyssal Devourer',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'scavenger',
      branch: 'Scavenger Titan (Lv 175)',
      desc: 'Level 175 Devourer Titan — triple wide Vacuum maws pull everything into twin Cluster Mortar exhausts and quad Plasma Prisms!',
      body: 'behemoth_oct',
      cap12: true,
      scavenger: { stomachCap: 28, vacuumRange: 320, eatSlots: 7 },
      beamRange: 560,
      specialStat: 'stomachCap',
      sizeMult: 1.48,
      hpMult: 2.28,
      fovMult: 1.38,
      speedMult: 0.93,
      barrels: [
        b({ shape: 'vacuum', angle: 0, length: 2.02, width: 1.28, decorative: true }),
        b({ shape: 'vacuum', angle: -42, length: 1.86, width: 0.92, decorative: true }),
        b({ shape: 'vacuum', angle: 42, length: 1.86, width: 0.92, decorative: true }),
        b({ shape: 'prism', angle: -18, length: 2.16, width: 0.50, proj: 'plasmaBeam', accent: '#facc15', delay: 0.0, reload: 1.08, dmg: 1.65, pen: 2.22, recoil: 0.12 }),
        b({ shape: 'prism', angle: 18, length: 2.16, width: 0.50, proj: 'plasmaBeam', accent: '#facc15', delay: 0.5, reload: 1.08, dmg: 1.65, pen: 2.22, recoil: 0.12 }),
        b({ shape: 'cluster', angle: -145, length: 1.94, width: 0.96, proj: 'clusterBomb', clusterCount: 7, delay: 0.25, reload: 1.58, dmg: 2.35, pen: 2.68, spd: 0.96, size: 1.48, recoil: 0.42 }),
        b({ shape: 'cluster', angle: 145, length: 1.94, width: 0.96, proj: 'clusterBomb', clusterCount: 7, delay: 0.75, reload: 1.58, dmg: 2.35, pen: 2.68, spd: 0.96, size: 1.48, recoil: 0.42 }),
        b({ shape: 'exhaust', angle: 180, length: 1.96, width: 1.22, reload: 0.98, dmg: 2.55, pen: 2.85, spd: 1.18, size: 1.54, recoil: 0.65 }),
      ],
      upgrades: ['megaship_scavenger_reactor', 'megaship_scavenger'],
    },
    scav_t9_fleet_recycler: {
      name: 'Armada Recycler',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'scavenger',
      branch: 'Scavenger Titan (Lv 175)',
      desc: 'Level 175 Foundry-Scavenger Titan — dual Vacuum maws feed 4 Swarm-Pod & Foundry minion hangars plus dual deck Auto-Turrets!',
      body: 'juggernaut_oct',
      cap12: true,
      scavenger: { stomachCap: 28, vacuumRange: 300, eatSlots: 6 },
      maxDrones: 28,
      specialStat: 'stomachCap',
      sizeMult: 1.46,
      hpMult: 2.22,
      fovMult: 1.38,
      speedMult: 0.93,
      barrels: [
        b({ shape: 'vacuum', angle: -22, length: 1.94, width: 1.04, decorative: true }),
        b({ shape: 'vacuum', angle: 22, length: 1.94, width: 1.04, decorative: true }),
        b({ shape: 'swarmpod', angle: -64, length: 1.90, width: 0.84, proj: 'swarmPod', delay: 0.0, reload: 1.34, dmg: 1.55, pen: 1.88, spd: 0.96, size: 1.30, recoil: 0.14 }),
        b({ shape: 'swarmpod', angle: 64, length: 1.90, width: 0.84, proj: 'swarmPod', delay: 0.5, reload: 1.34, dmg: 1.55, pen: 1.88, spd: 0.96, size: 1.30, recoil: 0.14 }),
        b({ shape: 'factory', angle: -120, length: 1.72, width: 0.92, proj: 'minion', maxChildren: 4, delay: 0.25, reload: 1.82, dmg: 1.38, pen: 1.72, spd: 1.14, recoil: 0.10 }),
        b({ shape: 'factory', angle: 120, length: 1.72, width: 0.92, proj: 'minion', maxChildren: 4, delay: 0.75, reload: 1.82, dmg: 1.38, pen: 1.72, spd: 1.14, recoil: 0.10 }),
        b({ shape: 'autoshell', angle: 0, length: 2.10, width: 0.92, proj: 'autoShell', reload: 1.48, dmg: 1.95, pen: 2.30, spd: 0.94, size: 1.44, recoil: 0.24 }),
        b({ shape: 'exhaust', angle: 180, length: 1.88, width: 1.12, reload: 1.00, dmg: 2.35, pen: 2.65, spd: 1.15, size: 1.48, recoil: 0.50 }),
      ],
      turrets: [
        autoTurret({ orbitR: 0.46, orbitAngle: -90, radius: 0.28, length: 1.40, reload: 0.70, dmg: 0.98, pen: 1.30 }),
        autoTurret({ orbitR: 0.46, orbitAngle: 90, radius: 0.28, length: 1.40, reload: 0.70, dmg: 0.98, pen: 1.30 }),
      ],
      upgrades: ['megaship_scavenger_reactor', 'megaship_scavenger'],
    },
    megaship_scavenger_reactor: {
      name: 'Singularity Reactor Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'scavenger',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE SCAVENGER MEGASHIP — monstrous quad Vacuum maws feed Cluster Mortars, Swarm-Pod hangars, Auto-Shell tubes, Plasma Prisms & 4 Auto-Turrets!',
      body: 'megaship_scavenger',
      megaship: true,
      convergeBoss: true,
      cap12: true,
      scavenger: { stomachCap: 42, vacuumRange: 420, eatSlots: 10 },
      beamRange: 620,
      maxDrones: 36,
      specialStat: 'stomachCap',
      sizeMult: 3.00,
      hpMult: 5.35,
      fovMult: 1.64,
      speedMult: 0.87,
      barrels: [
        ...[-22, 22, -56, 56].map((a) => b({ shape: 'vacuum', angle: a, length: 1.68, width: 0.68, decorative: true })),
        b({ shape: 'prism', angle: 0, length: 1.92, width: 0.46, proj: 'plasmaBeam', accent: '#facc15', reload: 0.98, dmg: 1.95, pen: 2.55, recoil: 0.08 }),
        b({ shape: 'swarmpod', angle: -92, length: 1.62, width: 0.56, proj: 'swarmPod', delay: 0.0, reload: 1.30, dmg: 1.65, pen: 1.98, spd: 0.96, size: 1.34, recoil: 0.06 }),
        b({ shape: 'swarmpod', angle: 92, length: 1.62, width: 0.56, proj: 'swarmPod', delay: 0.5, reload: 1.30, dmg: 1.65, pen: 1.98, spd: 0.96, size: 1.34, recoil: 0.06 }),
        b({ shape: 'autoshell', angle: -124, length: 1.60, width: 0.58, proj: 'autoShell', delay: 0.25, reload: 1.44, dmg: 2.05, pen: 2.42, spd: 0.94, size: 1.44, recoil: 0.08 }),
        b({ shape: 'autoshell', angle: 124, length: 1.60, width: 0.58, proj: 'autoShell', delay: 0.75, reload: 1.44, dmg: 2.05, pen: 2.42, spd: 0.94, size: 1.44, recoil: 0.08 }),
        b({ shape: 'cluster', angle: -156, length: 1.62, width: 0.64, proj: 'clusterBomb', clusterCount: 8, delay: 0.15, reload: 1.48, dmg: 2.65, pen: 2.95, spd: 0.96, size: 1.56, recoil: 0.12 }),
        b({ shape: 'cluster', angle: 156, length: 1.62, width: 0.64, proj: 'clusterBomb', clusterCount: 8, delay: 0.65, reload: 1.48, dmg: 2.65, pen: 2.95, spd: 0.96, size: 1.56, recoil: 0.12 }),
        b({ shape: 'exhaust', angle: 180, length: 1.72, width: 0.84, reload: 0.88, dmg: 2.85, pen: 3.15, spd: 1.22, size: 1.62, recoil: 0.26 }),
      ],
      turrets: [40, 140, -140, -40].map((a) => autoTurret({ orbitR: 0.56, orbitAngle: a, radius: 0.22, length: 1.40, reload: 0.68, dmg: 1.12, pen: 1.48 })),
      upgrades: [],
    },

    // =========================================================================
    // 8. MELEE / BRAWLER HIGH-TIER EXPANSION
    // =========================================================================
    melee_t8_vortex_ram: {
      name: 'Gravity Juggernaut',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'brawler',
      branch: 'Melee Sovereign (Lv 150)',
      desc: 'Level 150 Vortex-Ram Sovereign — armored juggernaut with 4 orbiting wrecking shields, melee dash & a front Gravity Vortex puller!',
      body: 'juggernaut_oct',
      smasher: true,
      cap12: true,
      shieldCount: 4,
      meleeDash: { power: 520, cd: 1.9 },
      specialStat: 'dashPower',
      sizeMult: 1.32,
      hpMult: 3.15,
      bodyDmgMult: 3.35,
      fovMult: 1.24,
      speedMult: 1.18,
      barrels: [
        b({ shape: 'vortex', angle: 0, length: 1.88, width: 0.92, proj: 'vortexOrb', vortexPull: 290, reload: 1.58, dmg: 1.35, pen: 1.85, spd: 1.05, size: 1.38, recoil: 0.08 }),
        ...[-148, 148, -168, 168].map((a, i) => b({ shape: 'normal', angle: a, length: 1.56, width: 0.54, delay: (i % 2) * 0.4, reload: 0.62, dmg: 0.72, pen: 0.95, recoil: 1.22 })),
      ],
      upgrades: ['melee_t9_gravity_titan', 'melee_t9_dreadnought'],
    },
    melee_t8_eclipse_saw: {
      name: 'Eclipse Cutter',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'brawler',
      branch: 'Melee Sovereign (Lv 150)',
      desc: 'Level 150 Stealth Saw Sovereign — cloaked double-star rammer that dashes out of invisibility while dropping Boomerangs & Decoys!',
      body: 'phantom_saw',
      smasher: true,
      cap12: true,
      stealth: 1.55,
      meleeDash: { power: 580, cd: 1.65 },
      specialStat: 'dashPower',
      sizeMult: 1.24,
      hpMult: 2.75,
      bodyDmgMult: 3.45,
      fovMult: 1.28,
      speedMult: 1.28,
      barrels: [
        b({ shape: 'blade', angle: -135, length: 1.76, width: 0.58, proj: 'boomerang', delay: 0.0, reload: 0.96, dmg: 1.48, pen: 1.88, spd: 1.32, recoil: 0.58 }),
        b({ shape: 'blade', angle: 135, length: 1.76, width: 0.58, proj: 'boomerang', delay: 0.5, reload: 0.96, dmg: 1.48, pen: 1.88, spd: 1.32, recoil: 0.58 }),
        b({ shape: 'decoy', angle: 180, length: 1.60, width: 0.78, proj: 'decoyMine', reload: 1.72, dmg: 1.75, pen: 2.15, spd: 0.70, recoil: 0.45 }),
      ],
      upgrades: ['melee_t9_phantom_reaper', 'melee_t9_wraith'],
    },
    melee_t9_gravity_titan: {
      name: 'Singularity Ram',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'brawler',
      branch: 'Melee Titan (Lv 175)',
      desc: 'Level 175 Vortex-Colossus Titan — 5 heavy orbiting wrecking shields, twin Gravity Vortex pull dishes, ram-dash & 4 rear jets!',
      body: 'world_ram_hull',
      smasher: true,
      cap12: true,
      shieldCount: 5,
      meleeDash: { power: 580, cd: 1.75 },
      specialStat: 'dashPower',
      sizeMult: 1.48,
      hpMult: 3.85,
      bodyDmgMult: 3.95,
      fovMult: 1.34,
      speedMult: 1.20,
      barrels: [
        b({ shape: 'vortex', angle: -22, length: 1.92, width: 0.88, proj: 'vortexOrb', vortexPull: 320, delay: 0.0, reload: 1.48, dmg: 1.55, pen: 2.05, spd: 1.08, size: 1.44, recoil: 0.06 }),
        b({ shape: 'vortex', angle: 22, length: 1.92, width: 0.88, proj: 'vortexOrb', vortexPull: 320, delay: 0.5, reload: 1.48, dmg: 1.55, pen: 2.05, spd: 1.08, size: 1.44, recoil: 0.06 }),
        ...[-140, 140, -162, 162].map((a, i) => b({ shape: 'normal', angle: a, length: 1.66, width: 0.56, delay: (i % 2) * 0.4, reload: 0.58, dmg: 0.85, pen: 1.12, recoil: 1.28 })),
      ],
      upgrades: ['megaship_melee_eclipse', 'megaship_melee'],
    },
    melee_t9_phantom_reaper: {
      name: 'Wraith Cutter',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'brawler',
      branch: 'Melee Titan (Lv 175)',
      desc: 'Level 175 Cloaked Saw Titan — ultra-fast invisible sawblade ambusher shredding foes with melee dashes, Caltrop wakes & Boomerangs!',
      body: 'specter_saw_hull',
      smasher: true,
      cap12: true,
      stealth: 1.65,
      meleeDash: { power: 640, cd: 1.52 },
      specialStat: 'dashPower',
      sizeMult: 1.42,
      hpMult: 3.45,
      bodyDmgMult: 4.10,
      fovMult: 1.38,
      speedMult: 1.30,
      barrels: [
        b({ shape: 'blade', angle: -128, length: 1.86, width: 0.58, proj: 'boomerang', delay: 0.0, reload: 0.88, dmg: 1.65, pen: 2.08, spd: 1.38, recoil: 0.55 }),
        b({ shape: 'blade', angle: 128, length: 1.86, width: 0.58, proj: 'boomerang', delay: 0.5, reload: 0.88, dmg: 1.65, pen: 2.08, spd: 1.38, recoil: 0.55 }),
        b({ shape: 'caltrop', angle: -158, length: 1.70, width: 0.78, proj: 'caltropShell', delay: 0.25, reload: 1.28, dmg: 1.75, pen: 2.25, spd: 0.95, size: 1.24, recoil: 0.45 }),
        b({ shape: 'caltrop', angle: 158, length: 1.70, width: 0.78, proj: 'caltropShell', delay: 0.75, reload: 1.28, dmg: 1.75, pen: 2.25, spd: 0.95, size: 1.24, recoil: 0.45 }),
      ],
      upgrades: ['megaship_melee_eclipse', 'megaship_melee'],
    },
    megaship_melee_eclipse: {
      name: 'Eclipse Colossus Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'brawler',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE MELEE MEGASHIP — cloaking Singularity Dreadnought with 6 orbiting wrecking shields, hyper ram-dash, dual Gravity Vortex pullers, rear Boomerangs, Caltrops & 6 jets!',
      body: 'megaship_melee',
      megaship: true,
      convergeBoss: true,
      smasher: true,
      cap12: true,
      stealth: 1.25,
      shieldCount: 6,
      meleeDash: { power: 680, cd: 1.45 },
      specialStat: 'dashPower',
      sizeMult: 2.85,
      hpMult: 7.40,
      bodyDmgMult: 5.20,
      fovMult: 1.60,
      speedMult: 1.12,
      barrels: [
        b({ shape: 'vortex', angle: -24, length: 1.68, width: 0.58, proj: 'vortexOrb', vortexPull: 340, delay: 0.0, reload: 1.38, dmg: 1.95, pen: 2.45, spd: 1.10, size: 1.50, recoil: 0.04 }),
        b({ shape: 'vortex', angle: 24, length: 1.68, width: 0.58, proj: 'vortexOrb', vortexPull: 340, delay: 0.5, reload: 1.38, dmg: 1.95, pen: 2.45, spd: 1.10, size: 1.50, recoil: 0.04 }),
        b({ shape: 'blade', angle: -98, length: 1.58, width: 0.46, proj: 'boomerang', delay: 0.2, reload: 0.84, dmg: 1.85, pen: 2.25, spd: 1.42, recoil: 0.06 }),
        b({ shape: 'blade', angle: 98, length: 1.58, width: 0.46, proj: 'boomerang', delay: 0.7, reload: 0.84, dmg: 1.85, pen: 2.25, spd: 1.42, recoil: 0.06 }),
        b({ shape: 'caltrop', angle: -128, length: 1.54, width: 0.54, proj: 'caltropShell', delay: 0.25, reload: 1.22, dmg: 1.92, pen: 2.45, spd: 0.98, size: 1.30, recoil: 0.12 }),
        b({ shape: 'caltrop', angle: 128, length: 1.54, width: 0.54, proj: 'caltropShell', delay: 0.75, reload: 1.22, dmg: 1.92, pen: 2.45, spd: 0.98, size: 1.30, recoil: 0.12 }),
        ...[-148, 148, -162, 162, -174, 174].map((a, i) => b({ shape: 'gatling', angle: a, length: 1.48, width: 0.34, delay: (i % 3) * 0.33, reload: 0.56, dmg: 0.98, pen: 1.28, recoil: 0.42 })),
      ],
      upgrades: [],
    },

    // =========================================================================
    // 9. SMOL HIGH-TIER EXPANSION
    // =========================================================================
    smol_t8_prismfleet: {
      name: 'Smol Prism Armada',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'smol',
      branch: 'Smol Sovereign (Lv 150)',
      desc: 'Level 150 Sovereign Laser Fleet — 8 base up to 18 agile mini-tanks firing Crystal Plasma Beams & freezing Stasis bolts!',
      body: 'double_hex',
      smol: true,
      cap12: true,
      beamRange: 480,
      smolBaseCount: 4,
      smolCountMult: 2,
      smolStatScale: 1 / 4,
      smolSizeMult: 0.68,
      specialStat: 'moreMinions',
      fovMult: 1.34,
      hpMult: 1.50,
      speedMult: 1.24,
      sizeMult: 0.98,
      barrels: [
        b({ shape: 'prism', offsetY: -0.28, length: 2.02, width: 0.46, proj: 'plasmaBeam', accent: '#facc15', delay: 0.0, reload: 1.05, dmg: 1.42, pen: 1.88, recoil: 0.08 }),
        b({ shape: 'stasis', offsetY: 0.28, length: 1.86, width: 0.54, proj: 'stasisGateShell', accent: '#a78bfa', delay: 0.5, reload: 1.42, dmg: 1.28, pen: 1.65, spd: 1.15, recoil: 0.08 }),
      ],
      upgrades: ['smol_t9_starwing', 'smol_t9_armada'],
    },
    smol_t8_siegefleet: {
      name: 'Smol Artillery Wing',
      tier: 8,
      unlockLevel: 150,
      treeBranch: 'smol',
      branch: 'Smol Sovereign (Lv 150)',
      desc: 'Level 150 Sovereign Siege Fleet — 8 base up to 18 heavy mini-tanks launching Cluster Mortars & Rocketeer Missiles in unison!',
      body: 'hex_heavy',
      smol: true,
      cap12: true,
      smolBaseCount: 4,
      smolCountMult: 2,
      smolStatScale: 1 / 4,
      smolSizeMult: 0.72,
      specialStat: 'moreMinions',
      fovMult: 1.32,
      hpMult: 1.75,
      speedMult: 1.18,
      sizeMult: 1.02,
      barrels: [
        b({ shape: 'cluster', angle: 0, length: 1.98, width: 1.02, proj: 'clusterBomb', clusterCount: 6, delay: 0.0, reload: 1.68, dmg: 2.25, pen: 2.55, spd: 0.94, size: 1.42, recoil: 0.35 }),
        b({ shape: 'rocket', angle: -34, length: 1.84, width: 0.68, proj: 'missile', delay: 0.35, reload: 1.42, dmg: 1.55, pen: 1.88, spd: 1.04, size: 1.22, recoil: 0.22 }),
        b({ shape: 'rocket', angle: 34, length: 1.84, width: 0.68, proj: 'missile', delay: 0.75, reload: 1.42, dmg: 1.55, pen: 1.88, spd: 1.04, size: 1.22, recoil: 0.22 }),
      ],
      upgrades: ['smol_t9_siegewing', 'smol_t9_vanguard'],
    },
    smol_t9_starwing: {
      name: 'Smol Starfleet',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'smol',
      branch: 'Smol Titan (Lv 175)',
      desc: 'Level 175 Titan Starfleet — 8 base up to 18 elite mini-tanks wielding Glider wings, Skimmer rotors & Crystal Plasma Prisms!',
      body: 'octagon',
      smol: true,
      cap12: true,
      beamRange: 520,
      smolBaseCount: 4,
      smolCountMult: 2,
      smolStatScale: 1 / 4,
      smolSizeMult: 0.70,
      specialStat: 'moreMinions',
      fovMult: 1.42,
      hpMult: 1.78,
      speedMult: 1.28,
      sizeMult: 1.02,
      barrels: [
        b({ shape: 'prism', angle: 0, length: 2.12, width: 0.50, proj: 'plasmaBeam', accent: '#facc15', delay: 0.0, reload: 1.02, dmg: 1.58, pen: 2.08, recoil: 0.08 }),
        b({ shape: 'glider', angle: -28, length: 1.92, width: 0.74, proj: 'gliderShell', delay: 0.25, reload: 1.38, dmg: 1.62, pen: 1.95, spd: 0.98, size: 1.28, recoil: 0.16 }),
        b({ shape: 'glider', angle: 28, length: 1.92, width: 0.74, proj: 'gliderShell', delay: 0.75, reload: 1.38, dmg: 1.62, pen: 1.95, spd: 0.98, size: 1.28, recoil: 0.16 }),
      ],
      upgrades: ['smol_final_eclipse', 'smol_final_boss'],
    },
    smol_t9_siegewing: {
      name: 'Smol Siege Armada',
      tier: 9,
      unlockLevel: 175,
      treeBranch: 'smol',
      branch: 'Smol Titan (Lv 175)',
      desc: 'Level 175 Titan Siege Fleet — 8 base up to 18 heavily armored mini-tanks packing Heavy Annihilator bores, Cluster Mortars & Trap-Shells!',
      body: 'behemoth_oct',
      smolUnitBody: 'hex_heavy',
      smol: true,
      cap12: true,
      smolBaseCount: 4,
      smolCountMult: 2,
      smolStatScale: 1 / 4,
      smolSizeMult: 0.74,
      specialStat: 'moreMinions',
      fovMult: 1.40,
      hpMult: 2.05,
      bodyDmgMult: 2.10,
      speedMult: 1.22,
      sizeMult: 1.04,
      barrels: [
        b({ shape: 'heavy', angle: 0, length: 2.18, width: 1.30, delay: 0.0, reload: 1.44, dmg: 3.35, pen: 3.55, spd: 1.18, size: 1.66, recoil: 0.55 }),
        b({ shape: 'cluster', angle: -38, length: 1.88, width: 0.88, proj: 'clusterBomb', clusterCount: 6, delay: 0.25, reload: 1.62, dmg: 2.05, pen: 2.38, spd: 0.94, size: 1.38, recoil: 0.25 }),
        b({ shape: 'cluster', angle: 38, length: 1.88, width: 0.88, proj: 'clusterBomb', clusterCount: 6, delay: 0.75, reload: 1.62, dmg: 2.05, pen: 2.38, spd: 0.94, size: 1.38, recoil: 0.25 }),
        b({ shape: 'trapshell', angle: 180, length: 1.68, width: 0.80, proj: 'trapShell', reload: 1.52, dmg: 1.58, pen: 2.02, spd: 0.88, size: 1.25, recoil: 0.30 }),
      ],
      upgrades: ['smol_final_eclipse', 'smol_final_boss'],
    },
    smol_final_eclipse: {
      name: 'Giga Starfleet',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'smol',
      branch: 'Final Megaship (Lv 200)',
      desc: 'LEVEL 200 ALTERNATE SMOL MEGASHIP — colossal Star-Carrier Mothership commanding 16–36 elite little Smol Starfleet guys wielding Prisms, Rockets, Gliders, Rails & Swarm-Pods, actively repairing their flagship!',
      body: 'giga_mothership',
      smol: true,
      smolBossCore: true,
      smolLittleGuysOnly: true,
      megaship: true,
      convergeBoss: true,
      cap12: true,
      smolBaseCount: 4,
      smolCountMult: 4,
      smolStatScale: 1 / 3,
      baseChainRange: 205,
      beamRange: 580,
      specialStat: 'moreMinions',
      fovMult: 1.72,
      sizeMult: 3.15,
      hpMult: 5.90,
      bodyDmgMult: 1.90,
      speedMult: 0.88,
      barrels: ringBarrels(12, { shape: 'swarmpod', length: 1.28, width: 0.46, accent: '#facc15', decorative: true }),
      turrets: [],
      upgrades: [],
    },

    // =========================================================================
    // PATH-FAITHFUL LV 200 FINAL EVOLUTIONS (+22 PURE FOCUSED MEGASHIPS!)
    // =========================================================================
    megaship_twin_barrage: {
      name: 'Omni-Barrage Dreadnought',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'twin',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE BULLET FINAL (Lv 200) — 100% pure rapid bullets, ZERO shotgun charge or beams! 9-barrel focused Triplet/Penta nose + 12-barrel radial bullet storm + 4 rapid bullet deck turrets!',
      body: 'megaship_twin',
      megaship: true,
      cap12: true,
      specialStat: 'bulletSpread',
      sizeMult: 2.85,
      hpMult: 5.05,
      fovMult: 1.60,
      speedMult: 0.90,
      barrels: [
        ...ringBarrels(12, { length: 1.32, width: 0.30, stagger: true, reload: 0.78, dmg: 0.88, pen: 1.22, spd: 1.32, size: 0.30, recoil: 0.01 }, 15),
        b({ angle: -24, length: 1.48, width: 0.34, delay: 0.60, reload: 0.68, dmg: 1.05, pen: 1.38, spd: 1.34, size: 0.34, recoil: 0.02 }),
        b({ angle: 24,  length: 1.48, width: 0.34, delay: 0.60, reload: 0.68, dmg: 1.05, pen: 1.38, spd: 1.34, size: 0.34, recoil: 0.02 }),
        b({ angle: -13, length: 1.66, width: 0.38, delay: 0.40, reload: 0.64, dmg: 1.14, pen: 1.46, spd: 1.38, size: 0.36, recoil: 0.03 }),
        b({ angle: 13,  length: 1.66, width: 0.38, delay: 0.40, reload: 0.64, dmg: 1.14, pen: 1.46, spd: 1.38, size: 0.36, recoil: 0.03 }),
        b({ offsetY: -0.46, length: 1.82, width: 0.40, delay: 0.20, reload: 0.60, dmg: 1.24, pen: 1.54, spd: 1.42, size: 0.38, recoil: 0.03 }),
        b({ offsetY: 0.46,  length: 1.82, width: 0.40, delay: 0.20, reload: 0.60, dmg: 1.24, pen: 1.54, spd: 1.42, size: 0.38, recoil: 0.03 }),
        b({ offsetY: -0.22, length: 1.94, width: 0.42, delay: 0.50, reload: 0.58, dmg: 1.30, pen: 1.60, spd: 1.44, size: 0.40, recoil: 0.04 }),
        b({ offsetY: 0.22,  length: 1.94, width: 0.42, delay: 0.50, reload: 0.58, dmg: 1.30, pen: 1.60, spd: 1.44, size: 0.40, recoil: 0.04 }),
        b({ angle: 0,       length: 2.08, width: 0.48, delay: 0.0,  reload: 0.56, dmg: 1.42, pen: 1.70, spd: 1.46, size: 0.44, recoil: 0.05 }),
      ],
      turrets: [45, 135, 225, 315].map((a) => autoTurret({ offsetR: 0.68, offsetAngle: a, size: 0.25, reload: 0.48, dmg: 0.96, pen: 1.24, spd: 1.36, range: 680 })),
      upgrades: [],
    },
    megaship_twin_shotgun: {
      name: 'Apex Blunderbuss Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'twin',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE SHOTGUN FINAL (Lv 200) — dedicated hold-forever 1–26 pellet Flak Colossus fusing ricochet-splitting pellets, piercing Rail-Howitzer airburst slug & 360° blast wave!',
      body: 'megaship_twin',
      megaship: true,
      cap12: true,
      specialStat: 'shotgunChoke',
      sizeMult: 2.80,
      hpMult: 5.15,
      fovMult: 1.58,
      speedMult: 0.90,
      shotgun: {
        chargeTime: 4.8,
        minPellets: 1,
        maxPellets: 26,
        coneDeg: 26,
        pelletKind: 'bouncePellet',
        bounces: 3,
        splitOnBounce: true,
        slugCore: true,
        railSlugCore: true,
        airburstSlug: true,
        blastShockwave: true,
        pelletSizeMult: 0.40,
        ringColor: '#fbbf24',
      },
      barrels: [
        b({ shape: 'shotgun', angle: -24, length: 1.68, width: 0.66, accent: '#fbbf24', decorative: true }),
        b({ shape: 'shotgun', angle: 24,  length: 1.68, width: 0.66, accent: '#fbbf24', decorative: true }),
        b({ shape: 'shotgun', angle: 0,   length: 2.12, width: 1.18, accent: '#38f2c2', reload: 1.0, dmg: 1.85, pen: 2.05, spd: 1.36, size: 0.46, spread: 26, recoil: 1.4 }),
      ],
      turrets: [120, -120].map((a) => autoTurret({ offsetR: 0.64, offsetAngle: a, size: 0.24, reload: 0.56, dmg: 0.92, pen: 1.18, range: 620 })),
      upgrades: [],
    },
    megaship_twin_armada: {
      name: 'Skycarrier Armada Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'twin',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE LAUNCHER CARRIER FINAL (Lv 200) — zero shotgun charge! Launches synchronized Glider, Skimmer, Auto-Shell & Swarm-Pod broadsides plus Cruiser swarm hangars!',
      body: 'megaship_twin',
      megaship: true,
      cap12: true,
      specialStat: 'droneCap',
      maxDrones: 36,
      sizeMult: 2.85,
      hpMult: 5.00,
      fovMult: 1.62,
      speedMult: 0.88,
      barrels: [
        b({ shape: 'autoshell', angle: 0, length: 1.98, width: 0.66, proj: 'autoShell', delay: 0.0, reload: 1.20, dmg: 1.95, pen: 2.45, spd: 0.96, size: 0.72, recoil: 0.05 }),
        b({ shape: 'glider', angle: -24, length: 1.86, width: 0.56, proj: 'gliderShell', delay: 0.25, reload: 1.24, dmg: 1.80, pen: 2.25, spd: 1.02, size: 0.66, recoil: 0.04 }),
        b({ shape: 'glider', angle: 24,  length: 1.86, width: 0.56, proj: 'gliderShell', delay: 0.75, reload: 1.24, dmg: 1.80, pen: 2.25, spd: 1.02, size: 0.66, recoil: 0.04 }),
        b({ shape: 'skimmer', angle: -56, length: 1.74, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.50, reload: 1.38, dmg: 1.75, pen: 2.20, spd: 0.90, size: 0.66, recoil: 0.03 }),
        b({ shape: 'skimmer', angle: 56,  length: 1.74, width: 0.54, proj: 'skimmerShell', subBarrels: 3, delay: 0.0,  reload: 1.38, dmg: 1.75, pen: 2.20, spd: 0.90, size: 0.66, recoil: 0.03 }),
        b({ shape: 'swarmpod', angle: 120, length: 1.56, width: 0.54, proj: 'swarmPod', delay: 0.33, reload: 1.48, dmg: 1.55, pen: 1.98, spd: 0.94, size: 0.62, recoil: 0.02 }),
        b({ shape: 'swarmpod', angle: -120, length: 1.56, width: 0.54, proj: 'swarmPod', delay: 0.66, reload: 1.48, dmg: 1.55, pen: 1.98, spd: 0.94, size: 0.62, recoil: 0.02 }),
        b({ shape: 'swarm', angle: 162, length: 1.40, width: 0.44, proj: 'swarm', reload: 0.64, dmg: 1.05, pen: 1.35, spd: 1.38, size: 0.36, maxChildren: 8, recoil: 0 }),
        b({ shape: 'swarm', angle: -162, length: 1.40, width: 0.44, proj: 'swarm', reload: 0.64, dmg: 1.05, pen: 1.35, spd: 1.38, size: 0.36, maxChildren: 8, recoil: 0 }),
      ],
      turrets: [90, -90].map((a) => autoTurret({ offsetR: 0.66, offsetAngle: a, size: 0.24, reload: 0.52, dmg: 0.95, pen: 1.22, range: 640 })),
      upgrades: [],
    },
    megaship_sniper_rail: {
      name: 'Apex Rail-Sovereign',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'sniper',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE SNIPER/RAIL FINAL (Lv 200) — zero drones, zero traps! Stealth cloak, colossal 1.82× sniper vision, twin stacked Hyper-Rail lances & flanking high-velocity Assassin barrels!',
      body: 'megaship_sniper',
      megaship: true,
      cap12: true,
      stealth: 1.25,
      specialStat: 'railPierce',
      sizeMult: 2.72,
      hpMult: 4.55,
      fovMult: 1.82,
      speedMult: 0.94,
      barrels: [
        b({ shape: 'stalker', angle: 0, length: 1.56, width: 0.72, decorative: true }),
        b({ shape: 'rail', offsetY: -0.26, length: 2.38, width: 0.32, proj: 'railSlug', delay: 0.0, reload: 1.18, dmg: 2.45, pen: 3.15, spd: 2.18, size: 0.40, recoil: 0.14 }),
        b({ shape: 'rail', offsetY: 0.26,  length: 2.38, width: 0.32, proj: 'railSlug', delay: 0.5, reload: 1.18, dmg: 2.45, pen: 3.15, spd: 2.18, size: 0.40, recoil: 0.14 }),
        b({ shape: 'rail', angle: 0, length: 2.66, width: 0.42, proj: 'railSlug', delay: 0.25, reload: 1.32, dmg: 3.10, pen: 3.85, spd: 2.35, size: 0.46, recoil: 0.18 }),
        b({ angle: -18, length: 2.08, width: 0.34, delay: 0.15, reload: 0.96, dmg: 1.65, pen: 2.10, spd: 1.82, size: 0.36, recoil: 0.06 }),
        b({ angle: 18,  length: 2.08, width: 0.34, delay: 0.65, reload: 0.96, dmg: 1.65, pen: 2.10, spd: 1.82, size: 0.36, recoil: 0.06 }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_sniper_necro: {
      name: 'Eternal Allmancer Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'sniper',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE DRONE & NECRO FINAL (Lv 200) — zero railguns or traps! Revives ALL destroyed polygons into up to 64 spectral drones alongside 4 Factory Minion bays & 4 Overseer spawners!',
      body: 'megaship_sniper',
      megaship: true,
      cap12: true,
      necroConvert: 'everything',
      maxDrones: 64,
      specialStat: 'necroCap',
      sizeMult: 2.82,
      hpMult: 4.95,
      fovMult: 1.68,
      speedMult: 0.88,
      barrels: [
        ...ringBarrels(4, { shape: 'factory', length: 1.48, width: 0.66, proj: 'minion', reload: 1.24, dmg: 1.45, pen: 1.98, spd: 1.28, size: 0.42, maxChildren: 4, recoil: 0 }, 0),
        ...ringBarrels(4, { shape: 'drone',   length: 1.42, width: 0.64, proj: 'drone',  reload: 0.95, dmg: 1.48, pen: 2.02, spd: 1.38, size: 0.42, maxChildren: 6, recoil: 0 }, 45),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_sniper_fortress: {
      name: 'Aegis Blade Citadel',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'sniper',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE TRAPPER & BOOMERANG FINAL (Lv 200) — zero drones! 8 heavy orbiting hexagonal shields, 6 Mega-Trapper launchers, 4 razor Boomerang blades & 4 defensive Auto-Turrets!',
      body: 'megaship_sniper',
      megaship: true,
      cap12: true,
      orbitShields: 8,
      specialStat: 'trapLife',
      sizeMult: 2.85,
      hpMult: 5.55,
      fovMult: 1.60,
      speedMult: 0.86,
      barrels: [
        ...ringBarrels(6, { shape: 'trapper', length: 1.56, width: 0.62, proj: 'trap', reload: 1.05, dmg: 1.82, pen: 2.65, spd: 0.94, size: 0.56, recoil: 0.02 }, 0),
        ...ringBarrels(4, { shape: 'blade',   length: 1.72, width: 0.50, proj: 'boomerang', reload: 1.15, dmg: 2.15, pen: 2.80, spd: 1.38, size: 0.54, recoil: 0.03 }, 45),
      ],
      turrets: [0, 90, 180, 270].map((a) => autoTurret({ offsetR: 0.62, offsetAngle: a, size: 0.25, reload: 0.48, dmg: 1.00, pen: 1.28, range: 640 })),
      upgrades: [],
    },
    megaship_mg_vulcan: {
      name: 'Hyper-Vulcan Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'machine_gun',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE GATLING BULLET-HOSE FINAL (Lv 200) — ZERO bloat bar, ZERO rockets! Colossal 7-barrel rotary Sprayer snout + dual Streamliner wing banks drowning the arena in nonstop bullets!',
      body: 'megaship_mg',
      megaship: true,
      cap12: true,
      specialStat: 'bulletSpread',
      sizeMult: 2.82,
      hpMult: 5.10,
      fovMult: 1.56,
      speedMult: 0.90,
      barrels: [
        b({ shape: 'gatling', angle: -34, length: 1.54, width: 0.28, delay: 0.14, reload: 0.48, dmg: 0.82, pen: 1.12, spd: 1.38, size: 0.28, spread: 8, recoil: 0.01 }),
        b({ shape: 'gatling', angle: 34,  length: 1.54, width: 0.28, delay: 0.64, reload: 0.48, dmg: 0.82, pen: 1.12, spd: 1.38, size: 0.28, spread: 8, recoil: 0.01 }),
        b({ shape: 'gatling', angle: -18, length: 1.72, width: 0.30, delay: 0.28, reload: 0.44, dmg: 0.88, pen: 1.18, spd: 1.42, size: 0.30, spread: 6, recoil: 0.01 }),
        b({ shape: 'gatling', angle: 18,  length: 1.72, width: 0.30, delay: 0.78, reload: 0.44, dmg: 0.88, pen: 1.18, spd: 1.42, size: 0.30, spread: 6, recoil: 0.01 }),
        b({ shape: 'gatling', offsetY: -0.36, length: 1.88, width: 0.34, delay: 0.42, reload: 0.40, dmg: 0.96, pen: 1.26, spd: 1.46, size: 0.32, spread: 5, recoil: 0.02 }),
        b({ shape: 'gatling', offsetY: 0.36,  length: 1.88, width: 0.34, delay: 0.92, reload: 0.40, dmg: 0.96, pen: 1.26, spd: 1.46, size: 0.32, spread: 5, recoil: 0.02 }),
        b({ shape: 'gatling', offsetY: -0.16, length: 2.02, width: 0.34, delay: 0.18, reload: 0.38, dmg: 1.00, pen: 1.30, spd: 1.48, size: 0.34, spread: 4, recoil: 0.02 }),
        b({ shape: 'gatling', offsetY: 0.16,  length: 2.02, width: 0.34, delay: 0.68, reload: 0.38, dmg: 1.00, pen: 1.30, spd: 1.48, size: 0.34, spread: 4, recoil: 0.02 }),
        b({ shape: 'trap', angle: 0, length: 2.12, width: 0.62, delay: 0.0, reload: 0.56, dmg: 1.28, pen: 1.56, spd: 1.38, size: 0.44, spread: 9, recoil: 0.03 }),
        b({ shape: 'gatling', angle: 148, length: 1.38, width: 0.30, delay: 0.3, reload: 0.66, dmg: 0.75, pen: 1.05, spd: 1.26, size: 0.28, recoil: 0.06 }),
        b({ shape: 'gatling', angle: -148, length: 1.38, width: 0.30, delay: 0.8, reload: 0.66, dmg: 0.75, pen: 1.05, spd: 1.26, size: 0.28, recoil: 0.06 }),
      ],
      turrets: [120, -120].map((a) => autoTurret({ offsetR: 0.64, offsetAngle: a, size: 0.24, reload: 0.44, dmg: 0.90, pen: 1.18, range: 620 })),
      upgrades: [],
    },
    megaship_mg_annihilator: {
      name: 'World-Ender Annihilator',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'machine_gun',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE DESTROYER/ANNIHILATOR FINAL (Lv 200) — ZERO bloat bar! Gargantuan frontal Mega-Annihilator bore + twin heavy Destroyer shoulders blasting colossal one-shot siege shells!',
      body: 'megaship_mg',
      megaship: true,
      cap12: true,
      specialStat: 'shellMass',
      sizeMult: 2.88,
      hpMult: 5.35,
      fovMult: 1.58,
      speedMult: 0.88,
      barrels: [
        b({ shape: 'heavy', angle: -34, length: 1.72, width: 0.72, delay: 0.33, reload: 1.38, dmg: 2.85, pen: 3.35, spd: 1.14, size: 0.82, recoil: 0.16 }),
        b({ shape: 'heavy', angle: 34,  length: 1.72, width: 0.72, delay: 0.66, reload: 1.38, dmg: 2.85, pen: 3.35, spd: 1.14, size: 0.82, recoil: 0.16 }),
        b({ shape: 'heavy', angle: 0,   length: 2.12, width: 1.24, delay: 0.0,  reload: 1.48, dmg: 4.50, pen: 5.10, spd: 1.18, size: 1.22, recoil: 0.28 }),
        b({ shape: 'heavy', angle: 180, length: 1.56, width: 0.68, delay: 0.50, reload: 1.45, dmg: 2.30, pen: 2.80, spd: 1.06, size: 0.72, recoil: 0.22 }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_mg_rocketry: {
      name: 'Stratosphere Missile Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'machine_gun',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE ROCKETEER & LAUNCHER FINAL (Lv 200) — ZERO bloat bar! Fires relentless salvos of Rocketeer missiles, Skimmers, Gliders, Sidewinders & Auto-Shells!',
      body: 'megaship_mg',
      megaship: true,
      cap12: true,
      specialStat: 'shellMass',
      sizeMult: 2.85,
      hpMult: 5.15,
      fovMult: 1.62,
      speedMult: 0.88,
      barrels: [
        b({ shape: 'rocket',     angle: 0,    length: 2.08, width: 0.78, proj: 'missile',         delay: 0.0,  reload: 1.18, dmg: 2.45, pen: 2.95, spd: 1.12, size: 0.84, recoil: 0.08 }),
        b({ shape: 'glider',     angle: -26,  length: 1.88, width: 0.60, proj: 'gliderShell',     delay: 0.25, reload: 1.26, dmg: 1.95, pen: 2.42, spd: 1.02, size: 0.70, recoil: 0.05 }),
        b({ shape: 'glider',     angle: 26,   length: 1.88, width: 0.60, proj: 'gliderShell',     delay: 0.75, reload: 1.26, dmg: 1.95, pen: 2.42, spd: 1.02, size: 0.70, recoil: 0.05 }),
        b({ shape: 'sidewinder', angle: -56,  length: 1.78, width: 0.56, proj: 'sidewinderShell', delay: 0.40, reload: 1.34, dmg: 1.85, pen: 2.32, spd: 0.98, size: 0.66, recoil: 0.04 }),
        b({ shape: 'sidewinder', angle: 56,   length: 1.78, width: 0.56, proj: 'sidewinderShell', delay: 0.90, reload: 1.34, dmg: 1.85, pen: 2.32, spd: 0.98, size: 0.66, recoil: 0.04 }),
        b({ shape: 'skimmer',    angle: -110, length: 1.66, width: 0.58, proj: 'skimmerShell', subBarrels: 3, delay: 0.15, reload: 1.44, dmg: 1.80, pen: 2.28, spd: 0.88, size: 0.66, recoil: 0.03 }),
        b({ shape: 'skimmer',    angle: 110,  length: 1.66, width: 0.58, proj: 'skimmerShell', subBarrels: 3, delay: 0.65, reload: 1.44, dmg: 1.80, pen: 2.28, spd: 0.88, size: 0.66, recoil: 0.03 }),
        b({ shape: 'autoshell',  angle: 180,  length: 1.72, width: 0.62, proj: 'autoShell',       delay: 0.50, reload: 1.40, dmg: 1.85, pen: 2.35, spd: 0.92, size: 0.68, recoil: 0.08 }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_flank_booster: {
      name: 'Supersonic Fighter Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'flank_guard',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE TRI-ANGLE / FIGHTER / BOOSTER FINAL (Lv 200) — 100% pure bullets & blistering 1.24× thruster speed! 5 frontal Fighter guns, twin broadside cannons & 6 rear afterburners!',
      body: 'megaship_flank',
      megaship: true,
      cap12: true,
      specialStat: 'thrusterBoost',
      sizeMult: 2.68,
      hpMult: 4.85,
      fovMult: 1.62,
      speedMult: 1.24,
      barrels: [
        b({ angle: 0, length: 2.06, width: 0.46, delay: 0.0, reload: 0.58, dmg: 1.48, pen: 1.78, spd: 1.48, size: 0.44, recoil: 0.04 }),
        b({ offsetY: -0.34, length: 1.88, width: 0.38, delay: 0.25, reload: 0.62, dmg: 1.26, pen: 1.56, spd: 1.44, size: 0.38, recoil: 0.03 }),
        b({ offsetY: 0.34,  length: 1.88, width: 0.38, delay: 0.25, reload: 0.62, dmg: 1.26, pen: 1.56, spd: 1.44, size: 0.38, recoil: 0.03 }),
        b({ angle: -90, length: 1.78, width: 0.42, delay: 0.15, reload: 0.64, dmg: 1.28, pen: 1.58, spd: 1.38, size: 0.38, recoil: 0.02 }),
        b({ angle: 90,  length: 1.78, width: 0.42, delay: 0.65, reload: 0.64, dmg: 1.28, pen: 1.58, spd: 1.38, size: 0.38, recoil: 0.02 }),
        b({ angle: 132, length: 1.50, width: 0.36, delay: 0.2, reload: 0.60, dmg: 0.92, pen: 1.20, spd: 1.22, size: 0.32, recoil: 0.18 }),
        b({ angle: -132, length: 1.50, width: 0.36, delay: 0.2, reload: 0.60, dmg: 0.92, pen: 1.20, spd: 1.22, size: 0.32, recoil: 0.18 }),
        b({ angle: 152, length: 1.66, width: 0.38, delay: 0.5, reload: 0.56, dmg: 0.98, pen: 1.26, spd: 1.26, size: 0.34, recoil: 0.22 }),
        b({ angle: -152, length: 1.66, width: 0.38, delay: 0.5, reload: 0.56, dmg: 0.98, pen: 1.26, spd: 1.26, size: 0.34, recoil: 0.22 }),
        b({ angle: 170, length: 1.82, width: 0.42, delay: 0.0, reload: 0.54, dmg: 1.06, pen: 1.34, spd: 1.30, size: 0.36, recoil: 0.26 }),
        b({ angle: -170, length: 1.82, width: 0.42, delay: 0.0, reload: 0.54, dmg: 1.06, pen: 1.34, spd: 1.30, size: 0.36, recoil: 0.26 }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_flank_octo: {
      name: 'Omni-Octo Constellation',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'flank_guard',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE OCTO & AUTO-TURRET FINAL (Lv 200) — 100% pure 360° bullets! 16 staggered radial rapid cannons + 8 independent tracking roof Auto-Turrets covering every angle!',
      body: 'megaship_flank',
      megaship: true,
      cap12: true,
      specialStat: 'turretLock',
      sizeMult: 2.82,
      hpMult: 5.15,
      fovMult: 1.60,
      speedMult: 0.92,
      barrels: ringBarrels(16, { length: 1.56, width: 0.34, stagger: true, reload: 0.72, dmg: 1.02, pen: 1.34, spd: 1.34, size: 0.34, recoil: 0.01 }),
      turrets: [0, 45, 90, 135, 180, 225, 270, 315].map((a) => autoTurret({ offsetR: 0.68, offsetAngle: a, size: 0.22, reload: 0.46, dmg: 0.92, pen: 1.20, spd: 1.36, range: 680 })),
      upgrades: [],
    },
    megaship_artificer_tesla: {
      name: 'Zeus Storm-Core Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'artificer',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE TESLA LIGHTNING FINAL (Lv 200) — 100% pure chain-lightning coils! 8 radial Storm Coils + 4 roof Arc Turrets jumping 10× across the battlefield!',
      body: 'megaship_artificer',
      megaship: true,
      cap12: true,
      baseChainRange: 270,
      specialStat: 'electricRange',
      sizeMult: 2.82,
      hpMult: 5.00,
      fovMult: 1.62,
      speedMult: 0.90,
      barrels: ringBarrels(8, { shape: 'tesla', length: 1.72, width: 0.44, proj: 'teslaArc', chainCount: 10, accent: '#38bdf8', stagger: true, reload: 0.96, dmg: 1.48, pen: 2.05, spd: 1.45, size: 0.42, recoil: 0.02 }),
      turrets: [45, 135, 225, 315].map((a) => autoTurret({ offsetR: 0.64, offsetAngle: a, size: 0.26, proj: 'teslaArc', chainCount: 7, reload: 0.64, dmg: 1.15, pen: 1.55, range: 700 })),
      upgrades: [],
    },
    megaship_artificer_prism: {
      name: 'Hyper-Solaris Prism Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'artificer',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE PRISM LASER FINAL (Lv 200) — 100% pure piercing plasma beams! 10 radial crystalline beam emitters + twin forward mega-solaris lances slicing through everything!',
      body: 'megaship_artificer',
      megaship: true,
      cap12: true,
      beamRange: 840,
      specialStat: 'prismPierce',
      sizeMult: 2.82,
      hpMult: 4.95,
      fovMult: 1.66,
      speedMult: 0.90,
      barrels: [
        ...ringBarrels(10, { shape: 'prism', length: 1.56, width: 0.36, proj: 'plasmaBeam', accent: '#facc15', stagger: true, reload: 0.92, dmg: 1.38, pen: 2.00, spd: 1.0, size: 0.38, recoil: 0.01 }, 18),
        b({ shape: 'prism', offsetY: -0.28, length: 2.05, width: 0.44, proj: 'plasmaBeam', accent: '#fde047', delay: 0.0, reload: 0.84, dmg: 1.85, pen: 2.65, spd: 1.0, size: 0.46, recoil: 0.02 }),
        b({ shape: 'prism', offsetY: 0.28,  length: 2.05, width: 0.44, proj: 'plasmaBeam', accent: '#fde047', delay: 0.5, reload: 0.84, dmg: 1.85, pen: 2.65, spd: 1.0, size: 0.46, recoil: 0.02 }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_artificer_gravity: {
      name: 'Singularity Sovereign',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'artificer',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE GRAVITY BLACK-HOLE FINAL (Lv 200) — 100% pure Vortex singularities! 6 colossal pulling black-hole projectors dragging whole squads into crushing gravity wells!',
      body: 'megaship_artificer',
      megaship: true,
      cap12: true,
      specialStat: 'vortexPull',
      sizeMult: 2.88,
      hpMult: 5.30,
      fovMult: 1.62,
      speedMult: 0.88,
      barrels: [
        b({ shape: 'vortex', angle: 0, length: 2.06, width: 0.84, proj: 'vortexOrb', vortexPull: 2.35, accent: '#c084fc', delay: 0.0, reload: 1.48, dmg: 2.55, pen: 3.40, spd: 0.82, size: 0.88, recoil: 0.05 }),
        ...ringBarrels(5, { shape: 'vortex', length: 1.70, width: 0.62, proj: 'vortexOrb', vortexPull: 1.85, accent: '#a855f7', stagger: true, reload: 1.62, dmg: 1.95, pen: 2.65, spd: 0.78, size: 0.72, recoil: 0.03 }, 72),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_stratagier_splitter: {
      name: 'Prism Splitter Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'stratagier',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE SPLITTER & RICOCHET FINAL (Lv 200) — zero tripwires or decoy mines! 8 heavy Splitter & Ricochet cannons flooding the arena with geometric bouncing split-dart storms!',
      body: 'megaship_stratagier',
      megaship: true,
      cap12: true,
      specialStat: 'splitterCount',
      sizeMult: 2.82,
      hpMult: 5.05,
      fovMult: 1.62,
      speedMult: 0.90,
      barrels: [
        b({ shape: 'splitter', angle: 0,    length: 2.04, width: 0.68, proj: 'splitShell', splitDelay: 1.35, splitBase: 5, delay: 0.0,  reload: 1.05, dmg: 2.05, pen: 2.55, spd: 1.24, size: 0.66, recoil: 0.05 }),
        b({ shape: 'splitter', angle: -32,  length: 1.86, width: 0.58, proj: 'splitShell', splitDelay: 1.45, splitBase: 4, delay: 0.25, reload: 1.12, dmg: 1.75, pen: 2.25, spd: 1.20, size: 0.58, recoil: 0.04 }),
        b({ shape: 'splitter', angle: 32,   length: 1.86, width: 0.58, proj: 'splitShell', splitDelay: 1.45, splitBase: 4, delay: 0.75, reload: 1.12, dmg: 1.75, pen: 2.25, spd: 1.20, size: 0.58, recoil: 0.04 }),
        ...ringBarrels(5, { shape: 'ricochet', length: 1.68, width: 0.50, proj: 'ricochetShell', stagger: true, reload: 1.02, dmg: 1.65, pen: 2.15, spd: 1.36, size: 0.50, recoil: 0.02 }, 72),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_stratagier_minefield: {
      name: 'Bramble Fortress Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'stratagier',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE MINEFIELD & TRAP FINAL (Lv 200) — zero splitters! Surrounds your sector with spiky Caltrops, Trap-Shell launchers, Tripwires & explosive Decoy Mines!',
      body: 'megaship_stratagier',
      megaship: true,
      cap12: true,
      specialStat: 'trapLife',
      sizeMult: 2.86,
      hpMult: 5.45,
      fovMult: 1.58,
      speedMult: 0.86,
      barrels: [
        ...ringBarrels(4, { shape: 'caltrop',   length: 1.68, width: 0.58, proj: 'caltropShell',  stagger: true, reload: 1.18, dmg: 1.75, pen: 2.40, spd: 0.96, size: 0.58, recoil: 0.02 }, 0),
        ...ringBarrels(4, { shape: 'trapshell', length: 1.62, width: 0.56, proj: 'trapShell',     stagger: true, reload: 1.28, dmg: 1.70, pen: 2.35, spd: 0.92, size: 0.58, recoil: 0.02 }, 45),
        b({ shape: 'decoy', angle: 120,  length: 1.56, width: 0.54, proj: 'decoyMine',     delay: 0.25, reload: 1.48, dmg: 1.95, pen: 2.45, spd: 0.94, size: 0.56, recoil: 0.02 }),
        b({ shape: 'decoy', angle: -120, length: 1.56, width: 0.54, proj: 'decoyMine',     delay: 0.75, reload: 1.48, dmg: 1.95, pen: 2.45, spd: 0.94, size: 0.56, recoil: 0.02 }),
        b({ shape: 'tripwire', angle: 180, length: 1.62, width: 0.52, proj: 'tripwireShell', delay: 0.50, reload: 1.32, dmg: 1.65, pen: 2.25, spd: 1.02, size: 0.52, recoil: 0.02 }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_scavenger_maw: {
      name: 'Apex World-Eater',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'scavenger',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE VACUUM SCAVENGER FINAL (Lv 200) — zero random beams or turrets! Gigantic 115° 820px suction maw, 8 stomach slots, 2.35× copied bullet damage & triple Crasher homing orbs!',
      body: 'megaship_scavenger',
      megaship: true,
      scavenger: true,
      cap12: true,
      specialStat: 'eatCount',
      sizeMult: 2.86,
      hpMult: 5.55,
      fovMult: 1.64,
      speedMult: 0.92,
      scavCfg: {
        rangeBonus: 360,
        coneBonus: 0.42,
        pullBonus: 1.85,
        eatSpeedBonus: 1.75,
        extraEatSlots: 5,
        copyDmgMult: 2.35,
        copySpdMult: 1.32,
        homingCount: 3,
        homingBoost: 1.55,
        bonusHomingOnBig: true,
      },
      barrels: [
        b({ shape: 'trap', angle: 0, length: 1.64, width: 1.24, decorative: true }),
        b({ shape: 'heavy', angle: 180, length: 1.62, width: 0.82, decorative: true }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_scavenger_carrier: {
      name: 'Scrap Armada Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'scavenger',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE SCAVENGER CARRIER FINAL (Lv 200) — heavy Vacuum scoop paired with 4 Swarm-Pod launchers & 2 Factory minion hangars built from recycled scrap!',
      body: 'megaship_scavenger',
      megaship: true,
      scavenger: true,
      cap12: true,
      maxDrones: 36,
      specialStat: 'eatCount',
      sizeMult: 2.86,
      hpMult: 5.30,
      fovMult: 1.62,
      speedMult: 0.88,
      scavCfg: {
        rangeBonus: 260,
        coneBonus: 0.28,
        pullBonus: 1.45,
        eatSpeedBonus: 1.40,
        extraEatSlots: 4,
        copyDmgMult: 1.85,
        copySpdMult: 1.22,
        homingCount: 2,
        homingBoost: 1.35,
      },
      barrels: [
        b({ shape: 'trap', angle: 0, length: 1.52, width: 1.08, decorative: true }),
        b({ shape: 'swarmpod', angle: -52,  length: 1.66, width: 0.56, proj: 'swarmPod', delay: 0.0,  reload: 1.30, dmg: 1.68, pen: 2.15, spd: 0.96, size: 0.62, recoil: 0.02 }),
        b({ shape: 'swarmpod', angle: 52,   length: 1.66, width: 0.56, proj: 'swarmPod', delay: 0.50, reload: 1.30, dmg: 1.68, pen: 2.15, spd: 0.96, size: 0.62, recoil: 0.02 }),
        b({ shape: 'swarmpod', angle: -118, length: 1.58, width: 0.54, proj: 'swarmPod', delay: 0.25, reload: 1.38, dmg: 1.62, pen: 2.08, spd: 0.94, size: 0.60, recoil: 0.02 }),
        b({ shape: 'swarmpod', angle: 118,  length: 1.58, width: 0.54, proj: 'swarmPod', delay: 0.75, reload: 1.38, dmg: 1.62, pen: 2.08, spd: 0.94, size: 0.60, recoil: 0.02 }),
        b({ shape: 'factory',  angle: -156, length: 1.48, width: 0.64, proj: 'minion',   delay: 0.0,  reload: 1.35, dmg: 1.50, pen: 1.98, spd: 1.22, size: 0.42, maxChildren: 5, recoil: 0 }),
        b({ shape: 'factory',  angle: 156,  length: 1.48, width: 0.64, proj: 'minion',   delay: 0.50, reload: 1.35, dmg: 1.50, pen: 1.98, spd: 1.22, size: 0.42, maxChildren: 5, recoil: 0 }),
      ],
      turrets: [],
      upgrades: [],
    },
    megaship_melee_spike: {
      name: 'Phantom Spike Juggernaut',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'brawler',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE GUNLESS SPIKE/SMASHER FINAL (Lv 200) — zero barrels, zero turrets! Blistering 1.36× speed, Stealth Cloak, 3.15× body damage & rapid 0.72s shockwave ram-dash!',
      body: 'double_star',
      megaship: true,
      smasher: true,
      cap12: true,
      stealth: 1.40,
      shockwavePulse: true,
      meleeDash: { power: 1120, cd: 0.72 },
      specialStat: 'dashPower',
      sizeMult: 2.45,
      hpMult: 5.95,
      bodyDmgMult: 3.15,
      speedMult: 1.36,
      fovMult: 1.58,
      barrels: [],
      turrets: [],
      upgrades: [],
    },
    megaship_melee_aegis: {
      name: 'Aegis Citadel Megaship',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'brawler',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE SHIELD FORTRESS FINAL (Lv 200) — 16 massive heavy hexagonal orbiting wrecking shields, 6.4× HP armor wall & 0.88s shockwave slam dash — zero random vortexes or saws!',
      body: 'megaship_melee',
      megaship: true,
      smasher: true,
      cap12: true,
      orbitShields: 16,
      shockwavePulse: true,
      meleeDash: { power: 980, cd: 0.88 },
      specialStat: 'dashPower',
      sizeMult: 2.68,
      hpMult: 6.40,
      bodyDmgMult: 2.85,
      speedMult: 1.14,
      fovMult: 1.56,
      barrels: [],
      turrets: [],
      upgrades: [],
    },
    smol_final_gunfleet: {
      name: 'Giga Bullet Legion',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'smol',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE BULLET SMOL FINAL (Lv 200) — Mothership commanding 16–36 pure bullet-firing Smol Triplets, Streamliners, Fighters & Octo mini-tanks (zero beams or traps)!',
      body: 'giga_mothership',
      smol: true,
      smolBossCore: true,
      smolLittleGuysOnly: true,
      smolBossRoles: ['smol_triplet', 'smol_streamliner', 'smol_octo', 'smol_fighter', 'smol_triple_twin', 'smol_barrage'],
      megaship: true,
      cap12: true,
      smolBaseCount: 4,
      smolCountMult: 4,
      smolStatScale: 1 / 3,
      specialStat: 'moreMinions',
      fovMult: 1.70,
      sizeMult: 3.10,
      hpMult: 5.85,
      bodyDmgMult: 1.90,
      speedMult: 0.90,
      barrels: ringBarrels(12, { shape: 'normal', length: 1.32, width: 0.42, decorative: true }),
      turrets: [],
      upgrades: [],
    },
    smol_final_ironwing: {
      name: 'Giga Rammer Pack',
      tier: 10,
      unlockLevel: 200,
      treeBranch: 'smol',
      branch: 'Final Megaship (Lv 200)',
      desc: 'PURE RAMMER SMOL FINAL (Lv 200) — Mothership unleashing 16–36 ferocious armored Spike, Sawblade & Landmine Smol mini-tanks that swarm and crush prey directly!',
      body: 'giga_mothership',
      smol: true,
      smolBossCore: true,
      smolLittleGuysOnly: true,
      smolBossRoles: ['smol_spike', 'smol_sawblade', 'smol_phantom', 'smol_landmine', 'smol_vanguard', 'smol_saw_titan'],
      megaship: true,
      cap12: true,
      smolBaseCount: 4,
      smolCountMult: 4,
      smolStatScale: 0.38,
      specialStat: 'moreMinions',
      fovMult: 1.68,
      sizeMult: 3.05,
      hpMult: 6.25,
      bodyDmgMult: 2.35,
      speedMult: 0.96,
      barrels: ringBarrels(12, { shape: 'blade', length: 1.24, width: 0.42, decorative: true }),
      turrets: [],
      upgrades: [],
    },
  };

  Object.assign(TANKS, HIGH_TIER_TANKS);

  // =========================================================================
  // WIRE RICH HIGH-LEVEL BRANCHING ACROSS TIERS 7 -> 8 -> 9 -> 10!
  // Eliminates single-choice bottlenecks so Levels 125, 150, 175 & 200 ALL offer real choices!
  // =========================================================================

  // --- Tier 7 -> Tier 8 (ensure EVERY major Tier 7 class has 2–3 distinct Lv 150 upgrades!) ---
  // Twin
  link(TANKS, 'omni_cannon', 'twin_t8_ricochet');
  link(TANKS, 'bullet_nova', 'twin_t8_ricochet');
  link(TANKS, 'sovereign_barrage', 'twin_t8_dual_armada');
  link(TANKS, 'supernova_ring', 'twin_t8_ricochet');
  link(TANKS, 'supernova_buck', 'twin_t8_ricochet');
  link(TANKS, 'void_blunderbuss', 'twin_t8_ricochet');
  link(TANKS, 'armada_prime', 'twin_t8_dual_armada');
  link(TANKS, 'chroma_core', 'twin_t8_ricochet');
  link(TANKS, 'twin_arsenal', 'twin_t8_dual_armada');
  link(TANKS, 'twin_sentinel', 'twin_t8_dual_armada');

  // Sniper
  link(TANKS, 'wraith', 'sniper_t8_void_stalker');
  link(TANKS, 'eclipse_sniper', 'sniper_t8_void_stalker');
  link(TANKS, 'deadeye', 'sniper_t8_void_stalker');
  link(TANKS, 'rail_emperor', 'sniper_t8_void_stalker');
  link(TANKS, 'star_piercer', 'sniper_t8_void_stalker');
  link(TANKS, 'overmind', 'sniper_t8_swarm_lord');
  link(TANKS, 'allmancer', 'sniper_t8_swarm_lord');
  link(TANKS, 'trifecta_prime', 'sniper_t8_swarm_lord');
  link(TANKS, 'pharaoh', 'sniper_t8_swarm_lord');
  link(TANKS, 'automaton', 'sniper_t8_swarm_lord');
  link(TANKS, 'carrier', 'sniper_t8_swarm_lord');
  link(TANKS, 'citadel', 'sniper_t8_swarm_lord');
  link(TANKS, 'aegis_monolith', 'sniper_t8_void_stalker');
  link(TANKS, 'bastion_prime', 'sniper_t8_swarm_lord');

  // Machine Gun
  link(TANKS, 'world_breaker', 'mg_t8_mortar_titan');
  link(TANKS, 'armageddon', 'mg_t8_mortar_titan');
  link(TANKS, 'meteor_king', 'mg_t8_mortar_titan');
  link(TANKS, 'gatling_titan', 'mg_t8_geyser');
  link(TANKS, 'hurricane', 'mg_t8_geyser');
  link(TANKS, 'neptunus', 'mg_t8_geyser');
  link(TANKS, 'maelstrom_surge', 'mg_t8_geyser');
  link(TANKS, 'cataclysm_burst', 'mg_t8_mortar_titan');
  link(TANKS, 'vortex_skimmer', 'mg_t8_mortar_titan');
  link(TANKS, 'comet_glider', 'mg_t8_geyser');
  link(TANKS, 'serpent_sovereign', 'mg_t8_geyser');
  link(TANKS, 'sentinel_artillery', 'mg_t8_mortar_titan');

  // Flank Guard
  link(TANKS, 'comet', 'flank_t8_gyro_blade');
  link(TANKS, 'skybreaker', 'flank_t8_gyro_blade');
  link(TANKS, 'nova_jet', 'flank_t8_gyro_blade');
  link(TANKS, 'supersonic_jet', 'flank_t8_gyro_blade');
  link(TANKS, 'gyro_winder', 'flank_t8_gyro_blade');
  link(TANKS, 'razorstorm', 'flank_t8_gyro_blade');
  link(TANKS, 'dodeca_storm', 'flank_t8_pulsar_octo');
  link(TANKS, 'fortress_octo', 'flank_t8_pulsar_octo');
  link(TANKS, 'auto_9', 'flank_t8_pulsar_octo');
  link(TANKS, 'auto_12', 'flank_t8_pulsar_octo');
  link(TANKS, 'orbital_nexus', 'flank_t8_pulsar_octo');
  link(TANKS, 'armada_cruiser', 'flank_t8_pulsar_octo');

  // Artificer
  link(TANKS, 'zeus', 'art_t8_gravity_saw');
  link(TANKS, 'arc_monarch', 'art_t8_gravity_saw');
  link(TANKS, 'solaris', 'art_t8_obelisk');
  link(TANKS, 'hyper_prism', 'art_t8_obelisk');
  link(TANKS, 'prism_halo', 'art_t8_obelisk');
  link(TANKS, 'black_hole', 'art_t8_gravity_saw');
  link(TANKS, 'singularity_prime', 'art_t8_gravity_saw');
  link(TANKS, 'quasar_core', 'art_t8_gravity_saw');
  link(TANKS, 'omni_dynamo', 'art_t8_obelisk');
  link(TANKS, 'star_propulsor', 'art_t8_obelisk');
  link(TANKS, 'ion_armada', 'art_t8_obelisk');

  // Stratagier
  link(TANKS, 'grandmaster', 'strat_t8_stasis_nexus');
  link(TANKS, 'volt_architect', 'strat_t8_stasis_nexus');
  link(TANKS, 'kaleido_splitter', 'strat_t8_stasis_nexus');
  link(TANKS, 'master_tactician', 'strat_t8_stasis_nexus');
  link(TANKS, 'grand_wallsmith', 'strat_t8_caltrop_king');
  link(TANKS, 'tesla_labyrinth', 'strat_t8_stasis_nexus');
  link(TANKS, 'apex_minefield', 'strat_t8_caltrop_king');
  link(TANKS, 'phantom_hive', 'strat_t8_caltrop_king');

  // Scavenger
  link(TANKS, 'ouroboros', 'scav_t8_plasma_maw');
  link(TANKS, 'void_gulper', 'scav_t8_plasma_maw');
  link(TANKS, 'star_furnace', 'scav_t8_plasma_maw');
  link(TANKS, 'serpent_maw', 'scav_t8_plasma_maw');
  link(TANKS, 'prime_harvester', 'scav_t8_scrap_carrier');
  link(TANKS, 'void_siphon', 'scav_t8_plasma_maw');
  link(TANKS, 'grand_recycler', 'scav_t8_scrap_carrier');
  link(TANKS, 'maelstrom_maw', 'scav_t8_scrap_carrier');

  // Melee / Brawler
  link(TANKS, 'leviathan', 'melee_t8_vortex_ram');
  link(TANKS, 'shredder', 'melee_t8_eclipse_saw');
  link(TANKS, 'behemoth', 'melee_t8_vortex_ram');
  link(TANKS, 'colossus_prime', 'melee_t8_vortex_ram');
  link(TANKS, 'doppelganger', 'melee_t8_eclipse_saw');
  link(TANKS, 'meteor_ram', 'melee_t8_vortex_ram');
  link(TANKS, 'hornet_ram', 'melee_t8_eclipse_saw');
  link(TANKS, 'aegis_sovereign', 'melee_t8_vortex_ram');
  link(TANKS, 'golem_fortress', 'melee_t8_vortex_ram');

  // Smol
  link(TANKS, 'smol_omni_squad', 'smol_t8_siegefleet');
  link(TANKS, 'smol_rail_storm', 'smol_t8_prismfleet');
  link(TANKS, 'smol_nova_squad', 'smol_t8_prismfleet');
  link(TANKS, 'smol_valkyrie_wing', 'smol_t8_siegefleet');
  link(TANKS, 'smol_saw_titan', 'smol_t8_siegefleet');
  link(TANKS, 'smol_ultra_swarm', 'smol_t8_prismfleet');
  link(TANKS, 'smol_rocket_armada', 'smol_t8_siegefleet');
  link(TANKS, 'smol_swarm_pods', 'smol_t8_prismfleet');

  // --- Tier 8 -> Tier 9 (give EVERY existing Tier 8 class a 2nd Lv 175 choice!) ---
  link(TANKS, 'twin_t8_nova', 'twin_t9_ricochet_nova');
  link(TANKS, 'twin_t8_prism', 'twin_t9_armada_carrier');
  link(TANKS, 'twin_t8_carrier', 'twin_t9_armada_carrier');
  link(TANKS, 'twin_t8_flak', 'twin_t9_ricochet_nova');

  link(TANKS, 'sniper_t8_specter', 'sniper_t9_eclipse_rail');
  link(TANKS, 'sniper_t8_mancer', 'sniper_t9_overmind');
  link(TANKS, 'sniper_t8_factory', 'sniper_t9_overmind');
  link(TANKS, 'sniper_t8_bastion', 'sniper_t9_eclipse_rail');

  link(TANKS, 'mg_t8_gatling', 'mg_t9_hydra_rockets');
  link(TANKS, 'mg_t8_deluge', 'mg_t9_hydra_rockets');
  link(TANKS, 'mg_t8_rocketry', 'mg_t9_siege_mortar', 'mg_t9_hydra_rockets');

  link(TANKS, 'flank_t8_starjet', 'flank_t9_hyper_sawjet');
  link(TANKS, 'flank_t8_orbital', 'flank_t9_solar_octo');
  link(TANKS, 'flank_t8_skymaster', 'flank_t9_hyper_sawjet');
  link(TANKS, 'flank_t8_autoswarm', 'flank_t9_solar_octo');

  link(TANKS, 'art_t8_thunder', 'art_t9_maelstrom_well');
  link(TANKS, 'art_t8_void', 'art_t9_maelstrom_well');
  link(TANKS, 'art_t8_dynamo', 'art_t9_prism_monolith');
  link(TANKS, 'art_t8_propulsor', 'art_t9_prism_monolith');

  link(TANKS, 'strat_t8_labyrinth', 'strat_t9_prism_labyrinth');
  link(TANKS, 'strat_t8_ambush', 'strat_t9_bramble_keep');
  link(TANKS, 'strat_t8_sapper', 'strat_t9_bramble_keep');
  link(TANKS, 'strat_t8_tactician', 'strat_t9_prism_labyrinth');

  link(TANKS, 'scav_t8_furnace', 'scav_t9_abyss_maw');
  link(TANKS, 'scav_t8_vortex', 'scav_t9_abyss_maw');
  link(TANKS, 'scav_t8_combustor', 'scav_t9_abyss_maw');
  link(TANKS, 'scav_t8_harvester', 'scav_t9_fleet_recycler');

  link(TANKS, 'melee_t8_flail', 'melee_t9_gravity_titan');
  link(TANKS, 'melee_t8_reaper', 'melee_t9_phantom_reaper');
  link(TANKS, 'melee_t8_meteor', 'melee_t9_gravity_titan');
  link(TANKS, 'melee_t8_aegis', 'melee_t9_gravity_titan');

  link(TANKS, 'smol_t8_gunfleet', 'smol_t9_siegewing');
  link(TANKS, 'smol_t8_arcfleet', 'smol_t9_starwing');
  link(TANKS, 'smol_t8_ironwing', 'smol_t9_siegewing');
  link(TANKS, 'smol_t8_hivecloud', 'smol_t9_starwing');

  // --- Tier 9 -> Tier 10 (PATH-FAITHFUL LV 200 FINALS!) ---
  const T9_FINAL_MAP = {
    // Twin
    twin_t9_tempest:          ['megaship_twin_barrage', 'megaship_twin'],
    twin_t9_prismatic:        ['megaship_twin', 'megaship_twin_barrage'],
    twin_t9_scatter:          ['megaship_twin_shotgun', 'megaship_twin_flak'],
    twin_t9_ricochet_nova:    ['megaship_twin_shotgun', 'megaship_twin_flak'],
    twin_t9_armada_carrier:   ['megaship_twin_armada', 'megaship_twin_flak'],
    // Sniper
    sniper_t9_horizon:        ['megaship_sniper_rail', 'megaship_sniper'],
    sniper_t9_eclipse_rail:   ['megaship_sniper_rail', 'megaship_sniper_fortress'],
    sniper_t9_hive:           ['megaship_sniper_necro', 'megaship_sniper_hive'],
    sniper_t9_overmind:       ['megaship_sniper_necro', 'megaship_sniper_hive'],
    sniper_t9_citadel:        ['megaship_sniper_fortress', 'megaship_sniper'],
    // Machine Gun
    mg_t9_firestorm:          ['megaship_mg_vulcan', 'megaship_mg_annihilator'],
    mg_t9_artillery:          ['megaship_mg_annihilator', 'megaship_mg'],
    mg_t9_siege_mortar:       ['megaship_mg_annihilator', 'megaship_mg_deluge'],
    mg_t9_rocket_titan:       ['megaship_mg_rocketry', 'megaship_mg_deluge'],
    mg_t9_hydra_rockets:      ['megaship_mg_rocketry', 'megaship_mg_deluge'],
    mg_t9_leviathan:          ['megaship_mg', 'megaship_mg_deluge'],
    // Flank Guard
    flank_t9_valkyrie:        ['megaship_flank_booster', 'megaship_flank'],
    flank_t9_constellation:   ['megaship_flank_octo', 'megaship_flank'],
    flank_t9_tempest:         ['megaship_flank_octo', 'megaship_flank_comet'],
    flank_t9_hyper_sawjet:    ['megaship_flank_booster', 'megaship_flank_comet'],
    flank_t9_solar_octo:      ['megaship_flank_octo', 'megaship_flank_comet'],
    // Artificer
    art_t9_plasma_storm:      ['megaship_artificer_tesla', 'megaship_artificer'],
    art_t9_radiant:           ['megaship_artificer_prism', 'megaship_artificer'],
    art_t9_prism_monolith:    ['megaship_artificer_prism', 'megaship_artificer_void'],
    art_t9_cosmic_well:       ['megaship_artificer_gravity', 'megaship_artificer'],
    art_t9_maelstrom_well:    ['megaship_artificer_gravity', 'megaship_artificer_void'],
    // Stratagier
    strat_t9_matrix:          ['megaship_stratagier_splitter', 'megaship_stratagier'],
    strat_t9_citadel:         ['megaship_stratagier_splitter', 'megaship_stratagier'],
    strat_t9_prism_labyrinth: ['megaship_stratagier_web', 'megaship_stratagier_splitter'],
    strat_t9_trapsmith:       ['megaship_stratagier_minefield', 'megaship_stratagier_web'],
    strat_t9_bramble_keep:    ['megaship_stratagier_minefield', 'megaship_stratagier_web'],
    // Scavenger
    scav_t9_behemoth:         ['megaship_scavenger_maw', 'megaship_scavenger'],
    scav_t9_singularity:      ['megaship_scavenger_maw', 'megaship_scavenger'],
    scav_t9_abyss_maw:        ['megaship_scavenger_maw', 'megaship_scavenger_reactor'],
    scav_t9_foundry:          ['megaship_scavenger_carrier', 'megaship_scavenger_reactor'],
    scav_t9_fleet_recycler:   ['megaship_scavenger_carrier', 'megaship_scavenger_reactor'],
    // Brawler / Melee
    melee_t9_wraith:          ['megaship_melee_spike', 'megaship_melee_eclipse'],
    melee_t9_phantom_reaper:  ['megaship_melee_spike', 'megaship_melee_eclipse'],
    melee_t9_dreadnought:     ['megaship_melee_aegis', 'megaship_melee'],
    melee_t9_colossus:        ['megaship_melee_aegis', 'megaship_melee'],
    melee_t9_gravity_titan:   ['megaship_melee_eclipse', 'megaship_melee'],
    // Smol
    smol_t9_vanguard:         ['smol_final_gunfleet', 'smol_final_boss'],
    smol_t9_siegewing:        ['smol_final_ironwing', 'smol_final_boss'],
    smol_t9_armada:           ['smol_final_eclipse', 'smol_final_boss'],
    smol_t9_starwing:         ['smol_final_eclipse', 'smol_final_gunfleet'],
  };
  for (const [pid, finals] of Object.entries(T9_FINAL_MAP)) {
    if (TANKS[pid]) {
      TANKS[pid].upgrades = finals.filter((fid) => !!TANKS[fid]);
    }
  }
}

// =========================================================================
// CANONICAL MECHANICAL BARREL SILHOUETTE PASS
// Gives every distinct projectile type its own unmistakable Diep.io cannon silhouette
// and fixes legacy typos (e.g. 'traper') so tanks with different bullets never look identical!
// =========================================================================
const PROJ_TO_SHAPE = {
  missile: 'rocket',
  skimmerShell: 'skimmer',
  gliderShell: 'glider',
  sidewinderShell: 'sidewinder',
  autoShell: 'autoshell',
  trapShell: 'trapshell',
  swarmPod: 'swarmpod',
  clusterBomb: 'cluster',
  ricochetShell: 'ricochet',
  caltropShell: 'caltrop',
  decoyMine: 'decoy',
  stasisGateShell: 'stasis',
};

const GATLING_NAME_RE = /gunner|streamliner|gatling|vulcan|hurricane|minigun|rotary/i;

export function applyCanonicalBarrelShapes(TANKS) {
  for (const [id, def] of Object.entries(TANKS)) {
    if (!def || !def.barrels || !def.barrels.length) continue;
    const isGatlingClass = GATLING_NAME_RE.test(id) || GATLING_NAME_RE.test(def.name || '');
    const tier = typeof def.tier === 'number' ? def.tier : 5;

    for (let i = 0; i < def.barrels.length; i++) {
      const br = def.barrels[i];
      if (!br) continue;

      // Fix legacy 'traper' typo cleanly (including decorative collar barrels)
      if (br.shape === 'traper') {
        br.shape = br.proj === 'caltropShell' ? 'caltrop' : 'trapper';
      }
      if (br.decorative) continue;

      const proj = br.proj || 'bullet';
      const sh = br.shape || 'normal';

      // Assign unique mechanical barrel shapes to specialized projectile classes
      if (PROJ_TO_SHAPE[proj]) {
        if (sh === 'launcher' || sh === 'normal' || sh === 'snare' || sh === 'splitter' || sh === 'gate' || sh === 'trapper') {
          br.shape = PROJ_TO_SHAPE[proj];
        }
        continue;
      }

      // Distinguish Cruiser Swarm chutes & Factory Minion foundries from standard Overseer Drone bays
      if (proj === 'swarm' && (sh === 'drone' || sh === 'normal')) {
        br.shape = 'swarm';
        continue;
      }
      if (proj === 'minion' && (sh === 'drone' || sh === 'normal')) {
        br.shape = 'factory';
        continue;
      }

      // Give Tier 3+ Heavy Siege cannons (Destroyer/Hybrid/Annihilator/Breaker) & Gatling barrels distinct mechanical profiles
      if (proj === 'bullet' && sh === 'normal' && tier >= 3 && !def.adminOnly) {
        if ((br.width || 0.72) >= 1.15 && (br.size || 1) >= 1.45) {
          br.shape = 'heavy';
        } else if (isGatlingClass && (br.width || 0.72) <= 0.48 && (br.reload || 1) <= 0.80) {
          br.shape = 'gatling';
        }
      }
    }
  }
}
