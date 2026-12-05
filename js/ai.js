// Multi-Tier Smart AI Bot & Roaming Boss Brain for liep.io
// 6 Smart Levels: None, Low, Medium, High, Expert, and rare God!
// 4 Distinct Mindsets: Aggressive, Farmer, Greedy, and Dumb.
// Realistic human-like imperfections: noobs accidentally strafe/freeze, pros occasionally whiff straight shots!

import { TANKS, getAvailableUpgrades } from './tanks.js?v=48';
import { getSpecialStatCost } from './config.js?v=48';

function assessUnwinnableThreat(tank, other, def, otherDef) {
  if (!other || !other.alive || other === tank || tank.isBoss) return false;
  if (tank.team && other.team && tank.team === other.team) return false;
  if (other.stealthAlpha < 0.22) return false;
  // Never flee from a nearly-dead enemy you can finish off in 1-2 shots!
  const otherHpFrac = other.hp / Math.max(1, other.maxHp);
  if (otherHpFrac < 0.22 && tank.hp > tank.maxHp * 0.45) return false;

  const myHpFrac = tank.hp / Math.max(1, tank.maxHp);
  const myTier = typeof def.tier === 'number' ? def.tier : 1;
  const otherTier = typeof otherDef.tier === 'number' ? otherDef.tier : 1;

  // Bosses are unwinnable for under-leveled or hurt bots!
  if (other.isBoss && (tank.level < 40 || myHpFrac < 0.55)) return true;
  // Massively higher tier (e.g. Basic Tank vs Auto 5 / Tier 4+ / Apex / Final!)
  if (otherTier >= myTier + 2 && otherHpFrac > 0.28) return true;
  // Huge level gap (14+ levels higher) and enemy is healthy
  if (other.level >= tank.level + 14 && otherHpFrac > 0.32) return true;
  // Overwhelming HP advantage + higher level
  if (other.hp > tank.hp * 2.25 && other.level >= tank.level + 7) return true;
  // Critically injured vs healthy opponent
  if (myHpFrac < 0.32 && otherHpFrac > 0.55 && other.level >= tank.level - 2) return true;
  return false;
}

export const BOT_SKILL_TIERS = {
  none: {
    id: 'none',
    label: 'None',
    weight: 8,
    aimJitter: 0.38,
    leadFactor: 0.05,
    dodgeRadius: 125,
    dodgeSmall: false,
    dodgeStrength: 0.85,
    retreatHp: 0.24,
    upgradeDelay: 3.5,
    statDelay: 2.8,
    visionMult: 0.80,
    useRepel: false,
    useRecoilEscape: false,
    whiffRate: 0.38,
    strafeSlipRate: 0.20,
    dodgeFumbleChance: 0.38,
    color: '#9ca3af',
  },
  low: {
    id: 'low',
    label: 'Low',
    weight: 20,
    aimJitter: 0.24,
    leadFactor: 0.16,
    dodgeRadius: 165,
    dodgeSmall: false,
    dodgeStrength: 1.05,
    retreatHp: 0.28,
    upgradeDelay: 2.0,
    statDelay: 1.5,
    visionMult: 0.88,
    useRepel: false,
    useRecoilEscape: false,
    whiffRate: 0.28,
    strafeSlipRate: 0.16,
    dodgeFumbleChance: 0.30,
    color: '#cbd5e1',
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    weight: 30,
    aimJitter: 0.11,
    leadFactor: 0.40,
    dodgeRadius: 190,
    dodgeSmall: false,
    dodgeStrength: 1.15,
    retreatHp: 0.28,
    upgradeDelay: 0.9,
    statDelay: 0.7,
    visionMult: 1.0,
    useRepel: false,
    useRecoilEscape: false,
    whiffRate: 0.20,
    strafeSlipRate: 0.14,
    dodgeFumbleChance: 0.28,
    color: '#ffffff',
  },
  high: {
    id: 'high',
    label: 'High',
    weight: 21,
    aimJitter: 0.05,
    leadFactor: 0.74,
    dodgeRadius: 245,
    dodgeSmall: true,
    dodgeStrength: 1.55,
    retreatHp: 0.34,
    upgradeDelay: 0.4,
    statDelay: 0.3,
    visionMult: 1.12,
    useRepel: true,
    useRecoilEscape: false,
    whiffRate: 0.14,
    strafeSlipRate: 0.055,
    dodgeFumbleChance: 0.16,
    color: '#86efac',
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    weight: 12,
    aimJitter: 0.024,
    leadFactor: 0.90,
    dodgeRadius: 290,
    dodgeSmall: true,
    dodgeStrength: 1.95,
    retreatHp: 0.39,
    upgradeDelay: 0.2,
    statDelay: 0.15,
    visionMult: 1.24,
    useRepel: true,
    useRecoilEscape: true,
    whiffRate: 0.10,
    strafeSlipRate: 0.025,
    dodgeFumbleChance: 0.09,
    color: '#67e8f9',
  },
  god: {
    id: 'god',
    label: 'God',
    weight: 3, // Rarest tier!
    aimJitter: 0.010,
    leadFactor: 0.98,
    dodgeRadius: 340,
    dodgeSmall: true,
    dodgeStrength: 2.30,
    retreatHp: 0.42,
    upgradeDelay: 0.08,
    statDelay: 0.08,
    visionMult: 1.35,
    useRepel: true,
    useRecoilEscape: true,
    whiffRate: 0.065, // Even God-tier pros occasionally whiff a straight shot like a real human!
    strafeSlipRate: 0.012,
    dodgeFumbleChance: 0.045,
    color: '#ffe869',
  },
};

export const BOT_MINDSETS = {
  aggressive: { id: 'aggressive', label: 'Aggressive' },
  farmer:     { id: 'farmer',     label: 'Farmer' },
  greedy:     { id: 'greedy',     label: 'Greedy' },
  dumb:       { id: 'dumb',       label: 'Dumb' },
};

// Distinct Multi-Tier Upgrade Paths covering Classic Diep + Shotgun + Bloated + Melee + Allmancer + Artificer + Stratagier + Scavenger + Smol -> 9 Level 200 Final Megaships!
const PATH_ARCHETYPES = [
  {
    name: 'Bullet Storm',
    mindsets: ['farmer', 'aggressive', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'knockback', 'maxHp', 'regen'],
    steps: [
      ['twin'], ['triple_shot', 'quad_tank'], ['triplet', 'penta_shot', 'spread_shot', 'octo_tank'],
      ['hyper_triplet', 'salvo_triplet', 'deca_shot', 'prism_fan', 'dodeca_tank', 'storm_octo'],
      ['colossus_twin', 'starburst', 'prism_archon'],
      ['omni_cannon', 'sovereign_barrage', 'bullet_nova', 'supernova_ring', 'chroma_core', 'hyper_prism'],
      ['twin_t8_salvo', 'twin_t8_nova', 'twin_t8_prism'],
      ['twin_t9_tempest', 'twin_t9_prismatic'],
      ['megaship_twin'],
    ],
  },
  {
    name: 'Shotgun Blast',
    mindsets: ['aggressive', 'greedy', 'farmer'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'knockback', 'maxHp', 'regen'],
    steps: [
      ['twin'],
      ['shotgun'],
      ['ricochet_buck', 'slug_breacher', 'scatter_trap', 'vortex_blast'],
      ['pinball_cannon', 'rail_scatter', 'minefield_blast', 'singularity_buck'],
      ['prism_scatter', 'siege_flak', 'eclipse_buck'],
      ['supernova_buck', 'void_blunderbuss'],
      ['twin_t8_flak'],
      ['twin_t9_scatter'],
      ['megaship_twin'],
    ],
  },
  {
    name: 'Sniper Assassin',
    mindsets: ['aggressive', 'greedy'],
    build: ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'moveSpd', 'knockback', 'maxHp', 'regen'],
    steps: [
      ['sniper'], ['assassin', 'hunter'], ['ranger', 'stalker', 'predator', 'streamliner'],
      ['rail_ranger', 'phantom', 'apex_predator', 'vulcan_sprayer'],
      ['longshot_rail', 'nightshade', 'tempest_rotary'],
      ['star_piercer', 'deadeye', 'wraith', 'eclipse_sniper', 'hurricane'],
      ['sniper_t8_rail', 'sniper_t8_specter', 'mg_t8_gatling'],
      ['sniper_t9_horizon', 'mg_t9_firestorm'],
      ['megaship_sniper', 'megaship_mg'],
    ],
  },
  {
    name: 'Drone Master',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['bulletSpd', 'bulletPen', 'bulletDmg', 'moveSpd', 'reload', 'maxHp', 'regen'],
    steps: [
      ['sniper'], ['overseer'], ['overlord', 'manager', 'factory', 'battleship'],
      ['emperor', 'specter_manager', 'foundry', 'dreadnought'],
      ['sovereign_drone', 'cyber_foundry', 'admiral'],
      ['overmind', 'automaton', 'carrier', 'armada_prime'],
      ['sniper_t8_mancer', 'sniper_t8_factory', 'twin_t8_carrier'],
      ['sniper_t9_hive', 'twin_t9_prismatic'],
      ['megaship_sniper', 'megaship_twin'],
    ],
  },
  {
    name: 'Allmancer Legion',
    mindsets: ['aggressive', 'greedy', 'farmer'],
    build: ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['sniper'], ['overseer'], ['necromancer'], ['abovemancer', 'lich_lord'],
      ['ascendmancer', 'trimancer', 'sovereign_drone'],
      ['allmancer', 'trifecta_prime', 'pharaoh', 'overmind'],
      ['sniper_t8_mancer'],
      ['sniper_t9_hive'],
      ['megaship_sniper'],
    ],
  },
  {
    name: 'Trapper Fortress',
    mindsets: ['farmer', 'dumb'],
    build: ['bulletPen', 'bulletDmg', 'reload', 'maxHp', 'regen', 'moveSpd', 'bulletSpd'],
    steps: [
      ['sniper'], ['trapper'], ['auto_trapper', 'mega_trapper', 'gunner_trapper', 'overtrapper'],
      ['fortress', 'aegis', 'sentinel_trapper'], ['warden_bastion'],
      ['bastion_prime', 'citadel', 'aegis_monolith'],
      ['sniper_t8_bastion'],
      ['sniper_t9_citadel'],
      ['megaship_sniper'],
    ],
  },
  {
    name: 'Heavy Destroyer',
    mindsets: ['aggressive', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'bulletSpd', 'knockback', 'reload', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['machine_gun'], ['destroyer', 'gunner'],
      ['hybrid', 'annihilator', 'skimmer', 'rocketeer', 'sprayer'],
      ['obliterator', 'supernova', 'hellfire_rocketeer', 'minigun', 'vulcan_sprayer'],
      ['titan_annihilator', 'cataclysm_cruiser', 'tempest_rotary'],
      ['world_breaker', 'armageddon', 'meteor_king', 'gatling_titan', 'hurricane'],
      ['mg_t8_breaker', 'mg_t8_gatling'],
      ['mg_t9_artillery', 'mg_t9_firestorm'],
      ['megaship_mg'],
    ],
  },
  {
    name: 'Bloated Surge',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'knockback', 'maxHp', 'regen'],
    steps: [
      ['machine_gun'],
      ['bloated'],
      ['geyser', 'burst_pod', 'swollen', 'rupture'],
      ['monsoon', 'hydro_cannon', 'abscess', 'eruption', 'deluge'],
      ['tsunami', 'leviathan_sac', 'tempest_bloat', 'caldera'],
      ['neptunus', 'maelstrom_surge', 'cataclysm_burst'],
      ['mg_t8_deluge', 'mg_t8_nova_sac'],
      ['mg_t9_leviathan'],
      ['megaship_mg'],
    ],
  },
  {
    name: 'Jet Fighter',
    mindsets: ['aggressive', 'greedy'],
    build: ['bulletPen', 'bulletDmg', 'reload', 'moveSpd', 'maxHp', 'bodyDmg', 'bulletSpd'],
    steps: [
      ['flank_guard'], ['tri_angle'], ['fighter', 'booster'], ['valkyrie', 'afterburner'],
      ['starfighter'], ['skybreaker', 'comet', 'nova_jet'],
      ['flank_t8_starjet'], ['flank_t9_valkyrie'], ['megaship_flank'],
    ],
  },
  {
    name: 'Scavenger Vacuum',
    mindsets: ['farmer', 'greedy'],
    preferLv20: true,
    build: ['vacuumRange', 'eatSpeed', 'stomachSize', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['scavenger'], ['gulper', 'recycler', 'siphon'],
      ['pelican', 'devourer', 'scrap_cannon', 'salvo_hopper', 'vortex_maw', 'swarm_feeder'],
      ['gorger', 'furnace', 'singularity_maw'],
      ['world_eater', 'abyssal_siphon'],
      ['ouroboros', 'void_gulper'],
      ['scav_t8_furnace', 'scav_t8_vortex', 'scav_t8_leviathan'],
      ['scav_t9_behemoth', 'scav_t9_singularity'],
      ['megaship_scavenger'],
    ],
  },
  {
    name: 'Smol Swarm',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    preferLv25: true,
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['smol'],
      ['smol_twin', 'smol_sniper', 'smol_machine_gun', 'smol_flank_guard', 'smol_smasher', 'smol_swarm'],
      [
        'smol_triple_shot', 'smol_quad_tank', 'smol_twin_flank',
        'smol_assassin', 'smol_hunter', 'smol_trapper', 'smol_spark',
        'smol_destroyer', 'smol_gunner', 'smol_sprayer', 'smol_tri_angle',
        'smol_spike', 'smol_landmine', 'smol_vanguard',
        'smol_twin_swarm', 'smol_piranha_swarm', 'smol_micro_swarm',
      ],
      [
        'smol_triplet', 'smol_octo', 'smol_triple_twin', 'smol_ranger', 'smol_rail',
        'smol_fortress', 'smol_storm', 'smol_annihilator', 'smol_streamliner',
        'smol_fighter', 'smol_sawblade', 'smol_phantom', 'smol_viper_swarm', 'smol_saw_swarm', 'smol_nano_swarm',
      ],
      ['smol_barrage', 'smol_tempest', 'smol_cataclysm', 'smol_hyperion', 'smol_dreadnought', 'smol_legion'],
      ['smol_omni_squad', 'smol_rail_storm', 'smol_nova_squad', 'smol_valkyrie_wing', 'smol_saw_titan', 'smol_ultra_swarm'],
      ['smol_t8_gunfleet', 'smol_t8_arcfleet', 'smol_t8_ironwing', 'smol_t8_hivecloud'],
      ['smol_t9_vanguard', 'smol_t9_armada'],
      ['smol_final_boss'],
    ],
  },
  {
    name: 'Melee Colossus',
    mindsets: ['aggressive', 'greedy', 'dumb'],
    preferSmasher: true,
    preferLv20: true,
    build: ['bodyDmg', 'maxHp', 'moveSpd', 'regen'],
    steps: [
      ['brawler'], ['smasher', 'vanguard'], ['colossus', 'mace_knight', 'auto_smasher'],
      ['juggernaut', 'titan'], ['ironclad_colossus'], ['leviathan', 'behemoth', 'colossus_prime'],
      ['melee_t8_flail', 'melee_t8_ram'], ['melee_t9_dreadnought'], ['megaship_melee'],
    ],
  },
  {
    name: 'Melee Assassin',
    mindsets: ['aggressive', 'greedy'],
    preferSmasher: true,
    preferLv20: true,
    build: ['moveSpd', 'bodyDmg', 'maxHp', 'regen'],
    steps: [
      ['brawler'], ['charger', 'smasher'], ['battering_ram', 'berserker', 'spike', 'landmine'],
      ['sawblade', 'reaper', 'mimic', 'dread_ram'], ['phantom_saw', 'ironclad_colossus'],
      ['shredder', 'doppelganger', 'colossus_prime'],
      ['melee_t8_reaper', 'melee_t8_ram'], ['melee_t9_wraith'], ['megaship_melee'],
    ],
  },
  {
    name: 'Auto Turret Cruiser',
    mindsets: ['farmer', 'dumb'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'maxHp', 'moveSpd', 'knockback', 'regen'],
    steps: [
      ['flank_guard'], ['auto_3', 'twin_flank'], ['auto_5', 'triple_twin', 'octo_tank'],
      ['auto_8', 'quad_twin', 'dodeca_tank', 'storm_octo'], ['auto_10', 'colossus_twin', 'starburst'],
      ['auto_12', 'orbital_nexus', 'bullet_nova', 'supernova_ring', 'sovereign_barrage'],
      ['flank_t8_orbital', 'flank_t8_broadside', 'twin_t8_nova'],
      ['flank_t9_constellation', 'twin_t9_tempest'],
      ['megaship_flank', 'megaship_twin'],
    ],
  },
  {
    name: 'Artificer Arc Tesla',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'knockback', 'maxHp', 'regen'],
    steps: [
      ['artificer'], ['arc_coil'], ['tesla', 'stormbringer'], ['tempest', 'prism_weaver'],
      ['storm_archon', 'prism_archon'], ['zeus', 'arc_monarch', 'chroma_core'],
      ['art_t8_thunder'], ['art_t9_plasma_storm'], ['megaship_artificer'],
    ],
  },
  {
    name: 'Artificer Prism Beam',
    mindsets: ['farmer', 'aggressive'],
    build: ['bulletDmg', 'bulletPen', 'bulletSpd', 'reload', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['artificer'], ['prism'], ['helios', 'refractor'], ['hyperion', 'prism_weaver'],
      ['aurora_spire'], ['solaris', 'hyper_prism'],
      ['art_t8_solar'], ['art_t9_plasma_storm'], ['megaship_artificer'],
    ],
  },
  {
    name: 'Artificer Gravity Well',
    mindsets: ['greedy', 'farmer', 'aggressive'],
    build: ['bulletPen', 'bulletDmg', 'reload', 'maxHp', 'moveSpd', 'bulletSpd', 'regen'],
    steps: [
      ['artificer'], ['graviton'], ['singularity', 'pulsar'], ['event_horizon', 'gravity_pulsar'],
      ['void_nexus'], ['black_hole', 'singularity_prime'],
      ['art_t8_void'], ['art_t9_cosmic_well'], ['megaship_artificer'],
    ],
  },
  {
    name: 'Sniper Javelin Railgun',
    mindsets: ['aggressive', 'greedy'],
    build: ['bulletSpd', 'bulletPen', 'bulletDmg', 'knockback', 'reload', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['sniper'], ['javelin'], ['railgun'], ['railcannon', 'gauss'], ['ion_lance'],
      ['rail_emperor', 'star_piercer'],
      ['sniper_t8_rail'], ['sniper_t9_horizon'], ['megaship_sniper'],
    ],
  },
  {
    name: 'Stratagier Trapmaster',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'knockback', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['stratagier'], ['grand_stratagier', 'electric_gate', 'snare_layer'],
      ['ricochet', 'caltrop', 'volt_cage', 'tether_snare', 'tripwire', 'decoy_mine'],
      ['prism_maze', 'faraday_grid', 'ambush_architect'], ['labyrinthine', 'gridlock'],
      ['grandmaster', 'volt_architect'],
      ['strat_t8_labyrinth', 'strat_t8_prism_gate', 'strat_t8_ambush'],
      ['strat_t9_matrix', 'strat_t9_trapsmith'],
      ['megaship_stratagier'],
    ],
  },
  {
    name: 'Sniper Javelin Boomerang & Mortar',
    mindsets: ['farmer', 'aggressive', 'greedy', 'dumb'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'knockback', 'moveSpd', 'maxHp', 'regen'],
    steps: [
      ['sniper'], ['javelin'], ['boomerang', 'mortar'], ['chakram', 'cyclone', 'cluster', 'barrage'],
      ['maelstrom', 'cataclysm'], ['razorstorm', 'armageddon', 'meteor_king'],
      ['flank_t8_broadside', 'mg_t8_breaker'], ['flank_t9_valkyrie', 'mg_t9_artillery'],
      ['megaship_flank', 'megaship_mg'],
    ],
  },
  {
    name: 'Trickster Scaler Morph',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'maxHp', 'knockback', 'regen'],
    steps: [
      ['trickster'], ['scaler'], ['grower', 'shrinker', 'pulsar_shot'],
      ['snowball_cannon', 'needle_press', 'heartbeat'],
      ['avalanche_gun', 'hyper_needle', 'super_pulsar'],
      ['colossus_grower', 'singularity_needle', 'cosmic_pulsar'],
      ['trick_t8_grower', 'trick_t8_shrinker'], ['trick_t9_scaler'], ['megaship_trickster_scaler'],
    ],
  },
  {
    name: 'Trickster Stallshot Chrono',
    mindsets: ['aggressive', 'greedy', 'farmer'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'maxHp', 'knockback', 'regen'],
    steps: [
      ['trickster'], ['stallshot'], ['snap_lock', 'volley_hold', 'skip_blink'],
      ['ambush_lock', 'firing_squad', 'phase_hopper'],
      ['deadlock_snap', 'grand_volley', 'quantum_skip'],
      ['chrono_snipe', 'armada_volley', 'blink_storm'],
      ['trick_t8_stall', 'trick_t8_blink'], ['trick_t9_chrono'], ['megaship_trickster_stall'],
    ],
  },
  {
    name: 'Trickster Amalgam Fusion',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'maxHp', 'moveSpd', 'knockback', 'regen'],
    steps: [
      ['trickster'], ['amalgam'], ['converger', 'glutton_shot', 'bola_twin'],
      ['tri_converger', 'feast_cannon', 'chain_whip'],
      ['forge_matrix', 'abyss_orb', 'cyclone_bola'],
      ['super_amalgam', 'world_devour_shot', 'reaper_bola'],
      ['trick_t8_amalgam', 'trick_t8_bola'], ['trick_t9_amalgam'], ['megaship_trickster_amalgam'],
    ],
  },
  {
    name: 'Trickster Helix Cosmos',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['bulletDmg', 'bulletPen', 'reload', 'bulletSpd', 'moveSpd', 'maxHp', 'knockback', 'regen'],
    steps: [
      ['trickster'], ['helix'], ['double_helix', 'halo_ring', 'spiro_arm'],
      ['dna_cannon', 'saturn_halo', 'galaxy_arm'],
      ['braid_storm', 'orbital_halo', 'nebula_spiro'],
      ['serpent_helix', 'celestial_halo', 'quasar_spiro'],
      ['trick_t8_helix', 'trick_t8_halo'], ['trick_t9_helix'], ['megaship_trickster_helix'],
    ],
  },
  {
    name: 'Reflecter Mirror Bastion',
    mindsets: ['aggressive', 'farmer', 'greedy'],
    build: ['maxHp', 'regen', 'bulletDmg', 'bulletPen', 'reload', 'moveSpd', 'bulletSpd', 'knockback'],
    steps: [
      ['reflecter'], ['aegis_mirror'], ['twin_mirror', 'fortress_wall'],
      ['bastion_mirror', 'titan_wall'], ['citadel_mirror', 'great_wall'],
      ['mirror_sanctum', 'aegis_horizon'], ['reflect_t8_fortress'], ['reflect_t9_citadel'],
      ['megaship_reflecter_bastion'],
    ],
  },
  {
    name: 'Reflecter Prism Parry',
    mindsets: ['aggressive', 'greedy', 'farmer'],
    build: ['bulletDmg', 'bulletPen', 'bulletSpd', 'reload', 'moveSpd', 'maxHp', 'regen', 'knockback'],
    steps: [
      ['reflecter'], ['prism_parry'], ['split_mirror', 'hyper_parry'],
      ['shatter_prism', 'perfect_parry'], ['fractal_mirror', 'counter_lance'],
      ['prism_cascade', 'perfect_counter'], ['reflect_t8_parry'], ['reflect_t9_prism'],
      ['megaship_reflecter_prism'],
    ],
  },
  {
    name: 'Reflecter Infinity Aura',
    mindsets: ['aggressive', 'greedy', 'farmer'],
    build: ['maxHp', 'bulletDmg', 'bulletPen', 'reload', 'moveSpd', 'regen', 'bulletSpd', 'knockback'],
    steps: [
      ['reflecter'], ['veil_warden'], ['chrono_veil', 'void_mirror'],
      ['infinity_veil', 'eclipse_aura'], ['domain_veil', 'astral_mirror'],
      ['true_veil', 'celestial_ward'], ['reflect_t8_infinity'], ['reflect_t9_infinity'],
      ['megaship_reflecter_infinity'],
    ],
  },
  {
    name: 'Sawgun Buzzsaw',
    mindsets: ['aggressive', 'farmer'],
    build: ['bulletPen', 'bulletDmg', 'reload', 'maxHp', 'moveSpd', 'bulletSpd', 'regen', 'knockback'],
    steps: [
      ['machine_gun'], ['saw_launcher'], ['twin_saw', 'mega_saw'], ['ripper_king'],
      ['shredder_storm'], ['buzzsaw_dreadnought'], ['saw_t8_reaper'], ['saw_t9_apex'], ['megaship_saw'],
    ],
  },
  {
    name: 'Ghost Phase Sniper',
    mindsets: ['aggressive', 'greedy'],
    build: ['bulletSpd', 'bulletDmg', 'bulletPen', 'reload', 'moveSpd', 'maxHp', 'regen', 'knockback'],
    steps: [
      ['sniper'], ['assassin'], ['phase_sniper'], ['wraith_shot'],
      ['spectral_lance'], ['phantom_piercer'], ['phase_t8_void'], ['phase_t9_eclipse'], ['megaship_phase'],
    ],
  },
  {
    name: 'Pinball Ricochet',
    mindsets: ['aggressive', 'greedy', 'farmer'],
    build: ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'moveSpd', 'maxHp', 'regen', 'knockback'],
    steps: [
      ['flank_guard'], ['pinball'], ['ricochet_twin', 'pinball_sniper'], ['carom_storm'],
      ['bankshot_ace'], ['pinball_monarch'], ['pinball_t8_cascade'], ['pinball_t9_prism'], ['megaship_pinball'],
    ],
  },
  {
    name: 'Orbital Satellite',
    mindsets: ['farmer', 'aggressive'],
    build: ['bulletPen', 'bulletDmg', 'reload', 'maxHp', 'moveSpd', 'bulletSpd', 'regen', 'knockback'],
    steps: [
      ['artificer'], ['satellite'], ['binary_star', 'ring_planet'], ['solar_system'],
      ['orbital_barrage'], ['cosmos_titan'], ['moon_t8_eclipse'], ['moon_t9_galaxy'], ['megaship_satellite'],
    ],
  },
  {
    name: 'Splash Zone Strategier',
    mindsets: ['farmer', 'greedy'],
    build: ['bulletPen', 'bulletDmg', 'reload', 'maxHp', 'regen', 'moveSpd', 'bulletSpd', 'knockback'],
    steps: [
      ['stratagier'], ['zone_layer'], ['zone_spread', 'mega_zone'], ['territory_lord'],
      ['field_marshal'], ['citadel_zone'], ['zone_t8_bastion'], ['zone_t9_dominion'], ['megaship_zone'],
    ],
  },
  {
    name: 'Afterimage Echo',
    mindsets: ['aggressive', 'greedy', 'farmer'],
    build: ['reload', 'bulletDmg', 'bulletPen', 'bulletSpd', 'moveSpd', 'maxHp', 'regen', 'knockback'],
    steps: [
      ['twin'], ['echo_twin'], ['echo_twin_gun', 'echo_burst'], ['reverb_cannon'],
      ['afterimage_storm'], ['chrono_barrage'], ['echo_t8_cascade'], ['echo_t9_paradox'], ['megaship_echo'],
    ],
  },
];

function pickWeightedSkill() {
  const list = Object.values(BOT_SKILL_TIERS);
  let total = 0;
  for (const t of list) total += t.weight;
  let roll = Math.random() * total;
  for (const t of list) {
    roll -= t.weight;
    if (roll <= 0) return t;
  }
  return BOT_SKILL_TIERS.medium;
}

function pickMindsetForSkill(skillId) {
  // Natural personality distribution weighted by intelligence tier, while still allowing wild combinations!
  const weights = {
    none:   { dumb: 60, farmer: 20, greedy: 10, aggressive: 10 },
    low:    { dumb: 32, farmer: 34, greedy: 18, aggressive: 16 },
    medium: { dumb: 12, farmer: 34, greedy: 26, aggressive: 28 },
    high:   { dumb: 4,  farmer: 28, greedy: 32, aggressive: 36 },
    expert: { dumb: 2,  farmer: 22, greedy: 34, aggressive: 42 },
    god:    { dumb: 0,  farmer: 20, greedy: 32, aggressive: 48 },
  }[skillId] || { dumb: 15, farmer: 35, greedy: 25, aggressive: 25 };

  let total = 0;
  for (const w of Object.values(weights)) total += w;
  let roll = Math.random() * total;
  for (const [id, w] of Object.entries(weights)) {
    roll -= w;
    if (roll <= 0) return BOT_MINDSETS[id];
  }
  return BOT_MINDSETS.farmer;
}

function pickArchetype(mindsetId, skillId) {
  const candidates = PATH_ARCHETYPES.filter((a) => !a.mindsets || a.mindsets.includes(mindsetId));
  const pool = candidates.length && Math.random() < 0.8 ? candidates : PATH_ARCHETYPES;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  // Build order: Dumb / None bots occasionally scramble their stat priority!
  let build = [...chosen.build];
  if (skillId === 'none' || mindsetId === 'dumb') {
    if (Math.random() < 0.65) {
      build = ['regen', 'maxHp', 'bodyDmg', 'bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'moveSpd']
        .sort(() => Math.random() - 0.5);
    }
  }
  return {
    pathName: chosen.name,
    preferSmasher: !!chosen.preferSmasher,
    preferLv20: !!chosen.preferLv20,
    preferLv25: !!chosen.preferLv25,
    steps: chosen.steps,
    build,
  };
}

export function initBotBrain(tank, forceSkill = null, forceMindset = null) {
  const skill = (forceSkill && BOT_SKILL_TIERS[forceSkill]) || pickWeightedSkill();
  const mindset = (forceMindset && BOT_MINDSETS[forceMindset]) || pickMindsetForSkill(skill.id);
  const arch = pickArchetype(mindset.id, skill.id);

  tank.ai = {
    skillId: skill.id,
    skill,
    mindsetId: mindset.id,
    mindset,
    pathName: arch.pathName,
    steps: arch.steps,
    build: arch.build,
    preferSmasher: arch.preferSmasher,
    preferLv20: arch.preferLv20,
    preferLv25: arch.preferLv25,
    wanderAngle: Math.random() * Math.PI * 2,
    wanderTimer: 1.0 + Math.random() * 2.4,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    strafeTimer: 1.2 + Math.random() * 2.2,
    aimOffset: (Math.random() - 0.5) * skill.aimJitter * 2,
    aimOffsetTimer: 0.25 + Math.random() * 0.45,
    upgradeTimer: skill.upgradeDelay,
    statTimer: skill.statDelay,
    distractTimer: 0,
    pauseFireTimer: 0,
    repelBurstTimer: 0,
    // Human-like mistake timers (accidental strafes, occasional straight-shot whiffs, damage flinches!)
    whiffTimer: 0,
    whiffAngle: 0,
    slipMoveTimer: 0,
    slipMoveX: 0,
    slipMoveY: 0,
    flinchTimer: 0,
    flinchAngle: 0,
    quirkRollTimer: 0.6 + Math.random() * 1.1,
    // Target commitment / tunnel-vision lock: bots sometimes fixate on one target and keep attacking it!
    focusTargetId: null,
    focusTargetKind: null, // 'tank' | 'poly'
    focusTimer: 0,
    prevHp: tank.hp || 100,
    damagePanicTimer: 0,
    commitBias: mindset.id === 'aggressive' ? 0.82
      : mindset.id === 'greedy' ? 0.74
      : mindset.id === 'farmer' ? 0.64
      : 0.52,
  };
}

function chooseUpgradeFromPath(tank, avail) {
  const ai = tank.ai;
  const def = TANKS[tank.classId];
  const nextTierIdx = typeof def?.tier === 'number' ? def.tier - 1 : 0;
  const preferred = ai.steps[nextTierIdx] || [];
  let matches = avail.filter((id) => preferred.includes(id));
  if (!matches.length) {
    // Also match across all archetype target steps (handles T5 -> T7 Final jumps cleanly!)
    const allPreferred = new Set(ai.steps.flat());
    matches = avail.filter((id) => allPreferred.has(id));
  }
  if (matches.length) {
    return matches[Math.floor(Math.random() * matches.length)];
  }
  return avail[Math.floor(Math.random() * avail.length)];
}

export function updateBotAI(tank, engine, dt) {
  if (!tank.ai) initBotBrain(tank);
  const ai = tank.ai;
  const sk = ai.skill;
  const mindset = ai.mindsetId;
  const def = TANKS[tank.classId] || TANKS.tank;

  // 1. Spend skill points & follow committed upgrade path as bot earns XP from breaking shapes/kills!
  if (!tank.isBoss && !tank.isMutant) {
    ai.statTimer -= dt;
    if (tank.skillPoints > 0 && ai.statTimer <= 0) {
      ai.statTimer = sk.statDelay * (mindset === 'dumb' ? 1.8 : 1.0);
      let spentCount = 0;
      const maxBatch = sk.id === 'none' ? 1 : sk.id === 'low' ? 2 : 6;
      while (tank.skillPoints > 0 && spentCount < maxBatch) {
        let spent = false;

        // Smart bots also invest pips into their class Special Stat (Eat Count, More Minions, Prism Pierce, Electric Range, etc.)!
        const spCap = engine.getSpecialCap(tank);
        const spCost = tank.specialKey ? getSpecialStatCost(tank.specialKey) : 2;
        const spDesired = Math.min(spCap, sk.id === 'god' || sk.id === 'expert' ? 5 : sk.id === 'high' ? 4 : 3);
        const spPriority = tank.specialKey === 'eatCount' ? 0.52
          : tank.specialKey === 'moreMinions' ? 0.45
          : (tank.specialKey === 'prismPierce' || tank.specialKey === 'electricRange' || tank.specialKey === 'splitterCount'
            || tank.specialKey === 'scaleMorph' || tank.specialKey === 'stallTempo' || tank.specialKey === 'amalgamFusion'
            || tank.specialKey === 'helixOrbit' || tank.specialKey === 'rapidFire' || tank.specialKey === 'rocketSalvo'
            || tank.specialKey === 'reflectPower') ? 0.38
          : 0.28;
        const wantSpecial = tank.specialKey
          && tank.skillPoints >= spCost
          && (tank.specialLevel || 0) < spDesired
          && (sk.id !== 'none' && (mindset !== 'dumb' || tank.specialKey === 'eatCount'))
          && Math.random() < spPriority;
        if (wantSpecial && engine.spendSpecialPoint(tank)) {
          spent = true;
          spentCount++;
          continue;
        }
        // Smol bots save up 4 skill pts for More Minions once they have a solid baseline of core stats
        if (tank.specialKey === 'moreMinions' && (tank.specialLevel || 0) < spDesired && tank.skillPoints < spCost && tank.level >= 32 && sk.id !== 'none' && mindset !== 'dumb') {
          break;
        }

        // High/Expert/God interleave stats evenly up to cap instead of dumping blindly into one stat
        const activeBuild = def.scavenger ? ['vacuumRange', 'eatSpeed', 'stomachSize', 'moveSpd', 'maxHp', 'regen'] : ai.build;
        if (sk.id === 'high' || sk.id === 'expert' || sk.id === 'god') {
          let bestKey = null;
          let bestScore = -Infinity;
          for (let i = 0; i < activeBuild.length; i++) {
            const key = activeBuild[i];
            const val = tank.stats[key] || 0;
            const cap = engine.getStatCap(tank);
            if (val >= cap) continue;
            if (def.smasher && ['bulletSpd', 'bulletPen', 'bulletDmg', 'reload', 'knockback'].includes(key)) continue;
            if (!def.scavenger && (key === 'vacuumRange' || key === 'eatSpeed' || key === 'stomachSize')) continue;
            const priorityScore = (activeBuild.length - i) * 1.4 - val * 1.15;
            if (priorityScore > bestScore) {
              bestScore = priorityScore;
              bestKey = key;
            }
          }
          if (bestKey && engine.spendStatPoint(tank, bestKey)) spent = true;
        } else {
          for (const statKey of activeBuild) {
            if (engine.spendStatPoint(tank, statKey)) {
              spent = true;
              break;
            }
          }
        }
        if (!spent) break;
        spentCount++;
      }
    }

    ai.upgradeTimer -= dt;
    if (ai.upgradeTimer <= 0) {
      ai.upgradeTimer = sk.upgradeDelay;
      const avail = getAvailableUpgrades(tank.classId, tank.level, tank.ignoredTier);
      if (avail.length) {
        // Dumb / None bots occasionally stall upgrading briefly
        if (sk.id === 'none' && Math.random() < 0.35) {
          // wait another cycle
        } else if (ai.preferLv25 && tank.classId === 'tank' && tank.level >= 15 && tank.level < 25) {
          tank.ignoredTier = tank.level >= 20 ? 3 : 2;
        } else if ((ai.preferLv20 || ai.preferSmasher) && tank.classId === 'tank' && tank.level >= 15 && tank.level < 20) {
          tank.ignoredTier = 2;
        } else {
          const pick = chooseUpgradeFromPath(tank, avail);
          engine.setTankClass(tank, pick);
        }
      }
    }
  }

  // Update organic & human-mistake timers!
  ai.wanderTimer -= dt;
  ai.strafeTimer -= dt;
  ai.aimOffsetTimer -= dt;
  ai.quirkRollTimer -= dt;
  if (ai.distractTimer > 0) ai.distractTimer -= dt;
  if (ai.pauseFireTimer > 0) ai.pauseFireTimer -= dt;
  if (ai.repelBurstTimer > 0) ai.repelBurstTimer -= dt;
  if (ai.whiffTimer > 0) ai.whiffTimer -= dt;
  if (ai.slipMoveTimer > 0) ai.slipMoveTimer -= dt;
  if (ai.flinchTimer > 0) ai.flinchTimer -= dt;
  if (ai.focusTimer > 0) ai.focusTimer = Math.max(0, ai.focusTimer - dt);
  if (ai.damagePanicTimer > 0) ai.damagePanicTimer = Math.max(0, ai.damagePanicTimer - dt);

  // Real-time Damage Awareness: whenever a bot takes damage, immediately cancel any freeze/slip & wake brain to evade!
  const tookDamageNow = !tank.isBoss && (tank.hp < (ai.prevHp ?? tank.hp) - 0.5 || tank.hitFlash > 0.05);
  ai.prevHp = tank.hp;
  if (tookDamageNow) {
    ai.damagePanicTimer = Math.max(ai.damagePanicTimer || 0, 0.80);
    ai.slipMoveTimer = 0; // Never stay frozen or stray-strafing while taking damage!
    ai.thinkTimer = 0;    // React on this exact frame!
  }

  // Taking sudden damage briefly jars aim (stronger on noobs, tiny on Expert/God!)
  if (!tank.isBoss && tank.hitFlash > 0.068 && ai.flinchTimer <= 0) {
    const flinchChance = sk.id === 'god' ? 0.14 : sk.id === 'expert' ? 0.24 : sk.id === 'high' ? 0.36 : 0.62;
    if (Math.random() < flinchChance) {
      const mag = sk.id === 'god' ? 0.10 : sk.id === 'expert' ? 0.15 : sk.id === 'high' ? 0.22 : 0.36;
      ai.flinchAngle = (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * mag);
      ai.flinchTimer = 0.14 + Math.random() * 0.16;
    }
  }

  // Periodic realistic human quirk roll:
  // - Noobs occasionally accidentally strafe wrong / bump a movement key / freeze briefly (never while taking damage!)
  // - Even Expert & God pros have a realistic chance to briefly whiff a straight shot!
  if (!tank.isBoss && ai.quirkRollTimer <= 0) {
    ai.quirkRollTimer = 0.75 + Math.random() * 1.15;
    if (ai.whiffTimer <= 0 && Math.random() < (sk.whiffRate || 0.1)) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const errMag = (sk.id === 'god' || sk.id === 'expert')
        ? (0.14 + Math.random() * 0.16)     // Pro misses a straight shot slightly off-axis!
        : (0.24 + Math.random() * 0.32);    // Noob/mid sprays noticeably wide
      ai.whiffAngle = side * errMag;
      ai.whiffTimer = (sk.id === 'god' || sk.id === 'expert')
        ? (0.18 + Math.random() * 0.16)
        : (0.35 + Math.random() * 0.40);
    }
    if (ai.damagePanicTimer <= 0 && ai.slipMoveTimer <= 0 && Math.random() < (sk.strafeSlipRate || 0.05)) {
      const a = Math.random() * Math.PI * 2;
      ai.slipMoveX = Math.cos(a);
      ai.slipMoveY = Math.sin(a);
      ai.slipMoveTimer = (sk.id === 'none' || sk.id === 'low')
        ? (0.24 + Math.random() * 0.30)
        : (0.14 + Math.random() * 0.18);
    }
  }

  if (ai.wanderTimer <= 0) {
    ai.wanderAngle += (Math.random() - 0.5) * (mindset === 'dumb' ? 3.2 : 1.7);
    ai.wanderTimer = mindset === 'dumb' ? (0.5 + Math.random() * 1.3) : (1.3 + Math.random() * 2.4);
    if (sk.id === 'none' && Math.random() < 0.25) ai.pauseFireTimer = 0.6 + Math.random() * 0.9;
    if (mindset === 'dumb' && Math.random() < 0.25) ai.distractTimer = 1.6 + Math.random() * 1.5;
  }
  if (ai.strafeTimer <= 0) {
    ai.strafeDir *= -1;
    ai.strafeTimer = (sk.id === 'god' || sk.id === 'expert') ? (0.85 + Math.random() * 1.2) : (1.6 + Math.random() * 2.2);
  }
  if (ai.aimOffsetTimer <= 0) {
    ai.aimOffset = (Math.random() - 0.5) * sk.aimJitter * 2;
    ai.aimOffsetTimer = (sk.id === 'god' || sk.id === 'expert') ? 0.16 : 0.38 + Math.random() * 0.4;
  }

  const vision = tank.isBoss ? 780 : 620 * def.fovMult * sk.visionMult;
  const vision2 = vision * vision;
  const polyScanRange = mindset === 'farmer' || mindset === 'greedy' ? 760 : 580;
  const polyScan2 = polyScanRange * polyScanRange;

  // Bosses patrol the central Pentagon Nest and do NOT roam to outer spawn zones to farm newbies!
  const mapMinDim = Math.min(engine.arenaW, engine.arenaH);
  const bossMaxR = mapMinDim * 0.32;
  const bossDistCenter = Math.hypot(tank.x - engine.arenaW * 0.5, tank.y - engine.arenaH * 0.5);
  const bossOutOfTerritory = tank.isBoss && bossDistCenter > bossMaxR;

  const retreatThresh = mindset === 'dumb'
    ? 0.24
    : mindset === 'aggressive' ? sk.retreatHp * 0.68
    : mindset === 'farmer' ? sk.retreatHp * 1.28
    : sk.retreatHp;
  const lowHp = !tank.isBoss && !tank.isMutant && tank.hp < tank.maxHp * retreatThresh;
  const provokedId = (engine.simTime - tank.lastDamageAt < 5.0) ? tank.lastAttackerId : null;

  // Staggered ~15Hz full spatial decision refresh (spreads 36 bots across frames for ~4x lower AI CPU with identical 60Hz feel!)
  if (ai.thinkTimer === undefined) ai.thinkTimer = Math.random() * 0.065;
  ai.thinkTimer -= dt;
  const distCam = Math.max(Math.abs(tank.x - engine.camera.x), Math.abs(tank.y - engine.camera.y));
  const thinkInterval = def.scavenger
    ? (distCam > 1500 ? 0.085 : 0.042)
    : (distCam > 1500 ? 0.11 : 0.065);
  if (ai.thinkTimer > 0 && ai._hasDecision) {
    // Keep aiming smoothly at current locked target every 60Hz tick between decision refreshes
    if (def.scavenger) {
      if (ai.scavMode === 'parry_bullet' && ai.scavParryProj && ai.scavParryProj.hp > 0 && ai.scavParryProj.life > 0) {
        tank.input.aimX = ai.scavParryProj.x + (ai.scavParryProj.vx || 0) * 0.03;
        tank.input.aimY = ai.scavParryProj.y + (ai.scavParryProj.vy || 0) * 0.03;
      } else if (ai.focusTargetKind === 'tank' && ai.focusTargetId != null) {
        const locked = engine.tankById.get(ai.focusTargetId);
        if (locked && locked.alive) {
          if (ai.scavMode === 'rear_blast') {
            tank.input.aimX = tank.x - (locked.x - tank.x);
            tank.input.aimY = tank.y - (locked.y - tank.y);
          } else if (ai.scavMode === 'homing_attack') {
            tank.input.aimX = locked.x;
            tank.input.aimY = locked.y;
          }
        }
      }
    } else if (ai.focusTargetKind === 'tank' && ai.focusTargetId != null) {
      const locked = engine.tankById.get(ai.focusTargetId);
      if (locked && locked.alive) {
        tank.input.aimX = locked.x;
        tank.input.aimY = locked.y;
      }
    }
    if (def.bloated && ai.bloatUnleashing && (tank.bloatCharge || 0) <= 0.03) {
      ai.bloatUnleashing = false;
      tank.input.fire = false;
    }
    if (def.shotgun && !def.shotgun.dualFire && ai.sgReleaseAt > 0 && (tank.shotgunCharge || 0) >= ai.sgReleaseAt) {
      tank.input.fire = false;
      ai.sgReleaseAt = 0;
    }
    return;
  }
  ai.thinkTimer = thinkInterval;
  ai._hasDecision = true;

  // 2A. Check for clearly UNWINNABLE threats nearby — bots smartly run away instead of suiciding!
  let fleeThreat = null;
  if (!tank.isBoss && !tank.isMutant) {
    const fleeRange = Math.min(600, vision * 0.92);
    let closestThreatD2 = fleeRange * fleeRange;
    engine.forEachNear('tanks', tank.x, tank.y, fleeRange, (other) => {
      const otherDef = TANKS[other.classId] || TANKS.tank;
      if (!assessUnwinnableThreat(tank, other, def, otherDef)) return;
      const dx = other.x - tank.x;
      const dy = other.y - tank.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < closestThreatD2) {
        closestThreatD2 = d2;
        fleeThreat = other;
      }
    });
    if (fleeThreat) {
      ai.focusTargetId = null;
      ai.focusTargetKind = null;
      ai.focusTimer = 0;
    }
  }

  // 2B. Target Commitment / Tunnel-Vision Lock:
  // If this bot is already locked onto a specific enemy tank or polygon, keep attacking IT
  // instead of constantly snapping to whichever random square or tank passes slightly closer!
  let bestEnemy = null;
  let bestPoly = null;

  if (!fleeThreat && ai.focusTargetId != null && ai.focusTimer > 0 && !lowHp) {
    if (ai.focusTargetKind === 'tank') {
      const locked = engine.tankById.get(ai.focusTargetId);
      let stillValid = !!(
        locked && locked.alive && locked !== tank && locked.stealthAlpha >= 0.22
        && !(tank.team && locked.team && tank.team === locked.team)
        && !engine.isInsideEnemyBase(locked.x, locked.y, tank.team)
        && !(tank.isBoss && bossOutOfTerritory && provokedId !== locked.id)
      );
      if (stillValid) {
        const d = Math.hypot(locked.x - tank.x, locked.y - tank.y);
        if (d > vision * 1.48) stillValid = false;
      }
      // Only break an active tank duel if a DIFFERENT attacker ambushes us up close (< 220px)!
      if (stillValid && provokedId && provokedId !== locked.id) {
        const prov = engine.tankById.get(provokedId);
        if (prov && prov.alive && Math.hypot(prov.x - tank.x, prov.y - tank.y) < 220) {
          stillValid = false;
        }
      }
      if (stillValid) {
        bestEnemy = locked;
        if (locked.hp < locked.maxHp * 0.78) {
          ai.focusTimer = Math.max(ai.focusTimer, 1.8);
        }
      } else {
        ai.focusTargetId = null;
        ai.focusTargetKind = null;
        ai.focusTimer = 0;
      }
    } else if (ai.focusTargetKind === 'poly' && !tank.isBoss) {
      const locked = engine.polyById.get(ai.focusTargetId);
      let stillValid = !!(locked && locked.hp > 0 && Math.hypot(locked.x - tank.x, locked.y - tank.y) <= polyScanRange * 1.42);
      // Break polygon tunnel-vision only if directly shot by a rival or if an enemy walks right into danger range!
      if (stillValid && provokedId != null) {
        stillValid = false;
      }
      if (stillValid) {
        const threatR = mindset === 'aggressive' ? 245 : 190;
        const threatR2 = threatR * threatR;
        engine.forEachNear('tanks', tank.x, tank.y, threatR, (other) => {
          if (!other.alive || other === tank || other.stealthAlpha < 0.22) return;
          if (tank.team && other.team && tank.team === other.team) return;
          const dx = other.x - tank.x;
          const dy = other.y - tank.y;
          if (dx * dx + dy * dy < threatR2) {
            stillValid = false;
            return false;
          }
        });
      }
      if (stillValid) {
        bestPoly = locked;
        if (locked.hp < locked.maxHp * 0.85) {
          ai.focusTimer = Math.max(ai.focusTimer, 1.5);
        }
      } else {
        ai.focusTargetId = null;
        ai.focusTargetKind = null;
        ai.focusTimer = 0;
      }
    }
  } else if (ai.focusTimer <= 0 || lowHp) {
    ai.focusTargetId = null;
    ai.focusTargetKind = null;
  }

  // 2B. Acquire a new target when not actively locked onto one (with natural non-nearest target variety!)
  if (!bestEnemy && !bestPoly) {
    const enemyCands = [];

    engine.forEachNear('tanks', tank.x, tank.y, vision, (other) => {
      if (!other.alive || other === tank) return;
      if (tank.team && other.team && tank.team === other.team) return;
      if (other.stealthAlpha < 0.22) return;
      // Bosses spare players under Level 20 unless directly provoked!
      if (tank.isBoss && !other.isBoss && other.level < 20 && provokedId !== other.id) return;
      // When boss is outside its Nest territory, only retaliate against active provokers
      if (bossOutOfTerritory && provokedId !== other.id) return;

      const dx = other.x - tank.x;
      const dy = other.y - tank.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > vision2) return;
      if (engine.isInsideEnemyBase(other.x, other.y, tank.team)) return;

      const dist = Math.sqrt(d2);
      const isProvoker = provokedId === other.id;

      // Farmers avoid picking fights with much stronger foes while low level unless provoked!
      if (!tank.isBoss && mindset === 'farmer' && !isProvoker) {
        if (tank.level < 22 && dist > 300) return;
        if (other.level > tank.level + 8 && other.hp > other.maxHp * 0.45 && dist > 260) return;
      }
      // Dumb bots randomly get distracted by polygons instead of fighting
      if (!tank.isBoss && mindset === 'dumb' && ai.distractTimer > 0 && !isProvoker) return;

      let score = (vision - dist * 0.72);
      if (isProvoker) score += 260;
      if (other.hp < other.maxHp * 0.45) score += (sk.id === 'god' || sk.id === 'expert' || mindset === 'greedy') ? 360 : 190;
      if (other.isBoss) score += mindset === 'greedy' ? 380 : (tank.level >= 30 ? 220 : -240);
      if (mindset === 'greedy') {
        // Greedy bots love high-score bounty kills!
        score += Math.min(420, other.score * 0.015);
      } else if (mindset === 'aggressive') {
        score += 220;
        if (other.level <= tank.level + 4) score += 90;
      }

      enemyCands.push({ tank: other, score });
    });

    if (enemyCands.length) {
      enemyCands.sort((a, b) => b.score - a.score);
      // Natural target variety: sometimes commit to a mid-range rival instead of always picking the nearest one!
      const pickSecond = enemyCands.length >= 2 && enemyCands[1].score > enemyCands[0].score * 0.65 && Math.random() < 0.28;
      bestEnemy = pickSecond ? enemyCands[1].tank : enemyCands[0].tank;
    }

    // 3. Scan nearby polygons via spatial grid (including rare 3D & 4D shapes!) to break & level up!
    const needPoly = !tank.isBoss && (!bestEnemy
      || (mindset === 'farmer' && Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) > 310)
      || (mindset === 'greedy' && Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) > 330)
      || (mindset === 'dumb' && ai.distractTimer > 0)
      || Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) > 460);

    if (needPoly) {
      const polyCands = [];
      engine.forEachNear('polys', tank.x, tank.y, polyScanRange, (poly) => {
        if (poly.hp <= 0) return;
        const dx = poly.x - tank.x;
        const dy = poly.y - tank.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > polyScan2) return;

        if ((poly.type === 'alpha_pentagon' || poly.dim >= 3) && tank.level < (mindset === 'greedy' ? 12 : 22) && mindset !== 'dumb') return;
        if ((poly.type === 'hexagon' || poly.type === 'octagon') && tank.level < (mindset === 'greedy' ? 8 : 14) && mindset !== 'dumb') return;

        const dist = Math.sqrt(d2);
        let value = poly.xp;
        if (poly.shiny) value *= (mindset === 'greedy' ? 10 : 5);
        if (poly.dim === 4) value *= 1.8;
        if (poly.hp < poly.maxHp * 0.60) value *= (mindset === 'greedy' || sk.id === 'god' || sk.id === 'expert') ? 2.8 : 1.7;

        let score;
        if (mindset === 'dumb') {
          score = 500 - dist * 0.78 + (poly.type === 'square' ? 120 : 0);
        } else if (mindset === 'greedy') {
          score = value * 4.4 - dist * 0.45;
        } else {
          const hpWeight = tank.level < 12 && poly.hp > 100 ? 0.35 : 1.0;
          score = value * 2.8 * hpWeight - dist * 0.65;
        }

        polyCands.push({ poly, score });
      });

      if (polyCands.length) {
        polyCands.sort((a, b) => b.score - a.score);
        // Often pick a juicy mid-range Pentagon/shape rather than always shooting whichever Square is closest!
        const pickAlt = polyCands.length >= 2 && polyCands[1].score > polyCands[0].score * 0.62 && Math.random() < 0.32;
        bestPoly = pickAlt ? polyCands[1].poly : polyCands[0].poly;
      }
    }

    // Lock onto the chosen rival or shape so this bot genuinely commits to finishing it!
    const greedySteal = mindset === 'greedy' && bestPoly
      && (bestPoly.shiny || bestPoly.dim >= 3 || bestPoly.type === 'alpha_pentagon' || bestPoly.type === 'hexagon' || bestPoly.type === 'octagon')
      && (!bestEnemy || Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) > 280);

    if (bestEnemy && !greedySteal) {
      if (Math.random() < ai.commitBias || bestEnemy.hp < bestEnemy.maxHp * 0.80 || provokedId === bestEnemy.id) {
        ai.focusTargetId = bestEnemy.id;
        ai.focusTargetKind = 'tank';
        ai.focusTimer = 3.2 + Math.random() * 4.2;
      }
    } else if (bestPoly) {
      if (Math.random() < ai.commitBias || bestPoly.hp < bestPoly.maxHp * 0.90 || bestPoly.xp >= 100) {
        ai.focusTargetId = bestPoly.id;
        ai.focusTargetKind = 'poly';
        ai.focusTimer = 2.8 + Math.random() * 3.8;
      }
    }
  }

  let moveX = Math.cos(ai.wanderAngle);
  let moveY = Math.sin(ai.wanderAngle);
  let aimX = tank.x + moveX * 220;
  let aimY = tank.y + moveY * 220;
  let fire = false;
  let repel = false;

  const isRammer = def.smasher || def.id === 'booster' || def.id === 'afterburner' || def.id === 'comet' || def.id === 'boss_fallen_booster';

  // Greedy bots will drop a distant fight to steal a shiny/Alpha/3D/4D shape right in front of them
  const preferGreedyPoly = mindset === 'greedy' && bestPoly
    && (bestPoly.shiny || bestPoly.dim >= 3 || bestPoly.type === 'alpha_pentagon' || bestPoly.type === 'hexagon' || bestPoly.type === 'octagon')
    && (!bestEnemy || Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) > 280);

  // Total realistic human aim error (steady jitter + occasional pro whiff + damage flinch!)
  const totalAimError = ai.aimOffset
    + (ai.whiffTimer > 0 ? ai.whiffAngle : 0)
    + (ai.flinchTimer > 0 ? ai.flinchAngle : 0);

  // Smart Scavenger Bot Perception (stomach space, bullet-parry opportunities, pink homing orbs, fitting shapes & shards!)
  let scavEatBullet = null;
  let scavHomingCount = 0;
  let scavPoly = null;
  let scavShard = null;
  let scavRemCap = 0;
  let scavStomachFill = 0;
  let scavHasAmmo = false;
  let scavHasBullet = false;
  let scavVacLen = 108;
  let scavShardReach = 340;
  if (def.scavenger) {
    const scavCfg = def.scavCfg || {};
    const stomachCap = tank.stomachCap || (12 + (scavCfg.stomachBonus || 0) + (tank.stats.stomachSize || 0) * 8);
    const stomachUsed = engine.getStomachUsed
      ? engine.getStomachUsed(tank)
      : (tank.stomach || []).reduce((s, it) => s + (it.size || 0), 0);
    scavRemCap = Math.max(0, stomachCap - stomachUsed);
    scavStomachFill = stomachUsed / Math.max(1, stomachCap);
    scavHasAmmo = !!(tank.stomach && tank.stomach.length > 0);
    scavHasBullet = scavHasAmmo && tank.stomach.some((it) => it.isBullet);
    scavVacLen = tank.vacuumRange || ((108 + (tank.stats.vacuumRange || 0) * 22) * (scavCfg.vacLenMult || 1));
    scavShardReach = tank.particleVacuumRange || ((340 + (tank.stats.vacuumRange || 0) * 64) * (scavCfg.shardReachMult || 1));

    // Count our live permanent pink homing orbs so we aim AT enemies with fire=true to guide them!
    for (let i = 0; i < engine.projectiles.length; i++) {
      const pr = engine.projectiles[i];
      if (pr.ownerId === tank.id && pr.kind === 'scavHoming' && pr.hp > 0 && pr.life > 0) {
        scavHomingCount++;
      }
    }

    // Ensure Scavenger stays aware of nearby enemies even while focused on a shape
    if (!bestEnemy) {
      let nearEn = null;
      let nearEnD2 = 580 * 580;
      engine.forEachNear('tanks', tank.x, tank.y, 580, (other) => {
        if (!other.alive || other === tank || other.stealthAlpha < 0.22) return;
        if (tank.team && other.team && tank.team === other.team) return;
        if (engine.isInsideEnemyBase(other.x, other.y, tank.team)) return;
        const dx = other.x - tank.x;
        const dy = other.y - tank.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < nearEnD2) {
          nearEnD2 = d2;
          nearEn = other;
        }
      });
      if (nearEn) bestEnemy = nearEn;
    }

    // 1. Detect approaching eatable enemy bullets we can inhale & reflect back!
    if (scavRemCap >= 0.9 && sk.id !== 'none') {
      const parryScan = scavVacLen + (sk.id === 'god' || sk.id === 'expert' ? 145 : sk.id === 'high' ? 125 : 95);
      const spaceMult = scavCfg.bulletSpaceMult || 1.0;
      let bestParryScore = -1e9;
      engine.forEachNear('projs', tank.x, tank.y, parryScan, (ep) => {
        if (ep.hp <= 0 || ep.life <= 0 || ep.ownerId === tank.id) return;
        if (tank.team && ep.team && tank.team === ep.team) return;
        if (ep.kind === 'vortexOrb' || (ep.kind === 'gateNode' && ep.gateState !== 'fly') || (ep.kind === 'tripwireNode' && ep.gateState !== 'fly')) return;
        const penRef = Math.max(4, ep.hp);
        const bulletSpace = Math.min(14.0, Math.max(0.9, 0.75 + penRef * 0.095)) * spaceMult;
        if (bulletSpace > scavRemCap + 0.01) return;

        const spd2 = (ep.vx || 0) * (ep.vx || 0) + (ep.vy || 0) * (ep.vy || 0);
        if (spd2 < 900) return;
        const toTx = tank.x - ep.x;
        const toTy = tank.y - ep.y;
        const dot = toTx * ep.vx + toTy * ep.vy;
        if (dot <= 0) return; // Moving away from us
        const tClosest = dot / spd2;
        if (tClosest > 0.72) return;
        const closestX = ep.x + ep.vx * tClosest;
        const closestY = ep.y + ep.vy * tClosest;
        const missD = Math.hypot(tank.x - closestX, tank.y - closestY);
        const catchBand = tank.radius + (ep.radius || 8) + 86;
        if (missD > catchBand) return;
        const dist = Math.hypot(toTx, toTy);
        if (dist > parryScan) return;

        const score = (parryScan - dist) * 2.2 + (catchBand - missD) * 1.4 + Math.min(80, penRef * 1.1);
        if (score > bestParryScore) {
          bestParryScore = score;
          scavEatBullet = ep;
        }
      });
    }

    // 2. Find best eatable polygon that ACTUALLY FITS in remaining stomach space (prioritizing Pink Crashers for homing orbs!)
    if (scavRemCap >= 1.2) {
      let bestScavPolyScore = -1e9;
      engine.forEachNear('polys', tank.x, tank.y, polyScanRange, (poly) => {
        if (poly.hp <= 0 || poly.alpha < 0.25 || (poly.scavImmune || 0) > 0) return;
        const pSpace = engine.getPolygonStomachSize ? engine.getPolygonStomachSize(poly) : 2.0;
        if (pSpace > scavRemCap + 0.01) return;
        const dx = poly.x - tank.x;
        const dy = poly.y - tank.y;
        const dist = Math.hypot(dx, dy);
        if (dist > polyScanRange) return;

        const isCrasher = poly.type === 'crasher' || poly.type === 'big_crasher';
        const isBigHoming = !!(scavCfg.bonusHomingOnBig && (poly.type === 'pentagon' || poly.type === 'hexagon' || poly.type === 'octagon'));
        let val = poly.xp * 2.2;
        if (isCrasher) val += (scavCfg.homingCount || 1) > 1 ? 650 : 440;
        if (isBigHoming) val += 340;
        if (poly.shiny) val += 460;
        if (poly.type === 'octagon' || poly.type === 'pentagon' || poly.type === 'hexagon') val += 140;
        const score = val - dist * 0.85;
        if (score > bestScavPolyScore) {
          bestScavPolyScore = score;
          scavPoly = poly;
        }
      });
    }

    // 3. Find nearby XP shards & dropped cannons (0 stomach space — always vacuumable even when stomach is full!)
    if (engine.shards && engine.shards.length) {
      const sScan = Math.max(scavShardReach + 80, 480);
      let bestShardScore = -1e9;
      engine.forEachNear('shards', tank.x, tank.y, sScan, (sh) => {
        if (sh.collected || sh.life <= 0 || sh.pickupDelay > 0.12) return;
        const sd = Math.hypot(sh.x - tank.x, sh.y - tank.y);
        if (sd > sScan) return;
        const isCannon = sh.kind === 'cannon';
        const score = (isCannon ? 420 : 60) + sh.xp * 4.5 - sd * 0.78;
        if (score > bestShardScore) {
          bestShardScore = score;
          scavShard = { x: sh.x, y: sh.y, xp: sh.xp, isCannon, dist: sd };
        }
      });
    }

    ai.scavParryProj = scavEatBullet || null;
  }

  if (fleeThreat) {
    // Definitely can't win — run away decisively with agile sidestepping & recoil boost!
    const fx = tank.x - fleeThreat.x;
    const fy = tank.y - fleeThreat.y;
    const fd = Math.max(1, Math.hypot(fx, fy));
    const fnx = fx / fd;
    const fny = fy / fd;
    moveX = fnx - fny * 0.28 * ai.strafeDir;
    moveY = fny + fnx * 0.28 * ai.strafeDir;

    if (def.scavenger) {
      if (scavEatBullet) {
        // Swallow incoming pursuer bullet while fleeing so we don't spill our stomach!
        aimX = scavEatBullet.x + (scavEatBullet.vx || 0) * 0.035;
        aimY = scavEatBullet.y + (scavEatBullet.vy || 0) * 0.035;
        fire = true;
        ai.scavMode = 'parry_bullet';
      } else if (scavHasAmmo) {
        // Point rear exhaust directly at pursuer so digesting/reflected shots blast behind us!
        aimX = tank.x + fnx * 260;
        aimY = tank.y + fny * 260;
        fire = !!(scavShard || (scavPoly && scavRemCap >= 1.5));
        ai.scavMode = 'rear_blast';
      } else if (scavHomingCount > 0) {
        // Send permanent pink homing orbs at the pursuer to peel them off!
        aimX = fleeThreat.x;
        aimY = fleeThreat.y;
        fire = true;
        ai.scavMode = 'homing_attack';
      } else {
        aimX = tank.x + fnx * 220;
        aimY = tank.y + fny * 220;
        fire = !!scavShard;
        ai.scavMode = 'full_roam';
      }
    } else if (def.meleeDash) {
      // Smashers aim AWAY from the threat and Dash to escape!
      aimX = tank.x + fnx * 260;
      aimY = tank.y + fny * 260;
      fire = fd < 420;
    } else if (def.barrels.length && (def.barrels[0].recoil || 0) >= 0.4) {
      // Shoot back at pursuer for recoil escape + defensive screen!
      aimX = fleeThreat.x;
      aimY = fleeThreat.y;
      fire = true;
    } else {
      aimX = fleeThreat.x;
      aimY = fleeThreat.y;
      fire = fd < 460;
    }
  } else if (def.scavenger) {
    // Full Smart Scavenger Brain: bullet-eating parry, pink homing orb guidance, rear-exhaust combat & stomach-fit farming!
    const ed = bestEnemy ? Math.max(1, Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y)) : Infinity;
    const combatEngageR = scavHomingCount > 0 ? 620 : (scavHasAmmo ? 520 : 410);

    if (scavEatBullet) {
      // Priority 1: Parry & swallow incoming enemy bullets right into our stomach to reflect them back!
      aimX = scavEatBullet.x + (scavEatBullet.vx || 0) * 0.035;
      aimY = scavEatBullet.y + (scavEatBullet.vy || 0) * 0.035;
      fire = true;
      ai.scavMode = 'parry_bullet';
      if (bestEnemy && ed < 300) {
        const edx = bestEnemy.x - tank.x;
        const edy = bestEnemy.y - tank.y;
        moveX = -(edx / ed) * 0.65 - (edy / ed) * 0.35 * ai.strafeDir;
        moveY = -(edy / ed) * 0.65 + (edx / ed) * 0.35 * ai.strafeDir;
      } else {
        // Hold steady along the bullet's path so the vacuum mouth cleanly inhales it!
        const bdx = scavEatBullet.x - tank.x;
        const bdy = scavEatBullet.y - tank.y;
        const bd = Math.max(1, Math.hypot(bdx, bdy));
        moveX = (bdx / bd) * 0.25;
        moveY = (bdy / bd) * 0.25;
      }
    } else if (bestEnemy && ed < combatEngageR) {
      const edx = bestEnemy.x - tank.x;
      const edy = bestEnemy.y - tank.y;
      const enx = edx / ed;
      const eny = edy / ed;
      const leadT = Math.min(0.32, (ed / 540) * sk.leadFactor);
      const leadX = bestEnemy.x + (bestEnemy.vx || 0) * leadT;
      const leadY = bestEnemy.y + (bestEnemy.vy || 0) * leadT;

      if (scavHomingCount > 0 && !(ed < 210 && scavHasBullet)) {
        // Priority 2: Actively steer permanent pink homing orbs straight onto the enemy (click/fire=true + aim AT enemy)!
        aimX = leadX;
        aimY = leadY;
        fire = true;
        ai.scavMode = 'homing_attack';
        const idealHomingD = 360;
        const radial = ed > idealHomingD + 60 ? 0.68 : ed < idealHomingD - 55 ? -0.88 : -0.10;
        moveX = enx * radial - eny * 0.66 * ai.strafeDir;
        moveY = eny * radial + enx * 0.66 * ai.strafeDir;
      } else if (scavHasAmmo && (scavHasBullet || scavStomachFill >= 0.30 || ed < 440)) {
        // Priority 3: Flip REAR exhaust directly at the enemy so digested/reflected shots hammer them!
        aimX = tank.x - (leadX - tank.x);
        aimY = tank.y - (leadY - tank.y);
        ai.scavMode = 'rear_blast';
        // Keep vacuum active only if there are nearby shards (0 space) or an eatable shape ahead of our nose
        fire = !!(scavShard && scavShard.dist < scavShardReach) || (scavRemCap >= 2.0 && !!scavPoly);
        const idealRearD = scavHasBullet ? 295 : 285;
        const radial = ed > idealRearD + 65 ? 0.65 : ed < idealRearD - 55 ? -0.86 : 0;
        moveX = enx * radial - eny * 0.58 * ai.strafeDir;
        moveY = eny * radial + enx * 0.58 * ai.strafeDir;
      } else if (scavPoly && Math.hypot(scavPoly.x - tank.x, scavPoly.y - tank.y) < 440 && Math.hypot(scavPoly.x - bestEnemy.x, scavPoly.y - bestEnemy.y) > 130) {
        // Priority 4A: Stomach empty during skirmish — quickly gulp a nearby fitting shape to load rear ammo!
        const pdx = scavPoly.x - tank.x;
        const pdy = scavPoly.y - tank.y;
        const pd = Math.max(1, Math.hypot(pdx, pdy));
        aimX = scavPoly.x;
        aimY = scavPoly.y;
        fire = true;
        ai.scavMode = 'eat_shape';
        moveX = (pdx / pd) * 0.85 - enx * 0.35;
        moveY = (pdy / pd) * 0.85 - eny * 0.35;
      } else {
        // Priority 4B: Stomach empty & no safe shape — face enemy at safe range with vacuum open to catch their next shot!
        aimX = leadX;
        aimY = leadY;
        fire = scavRemCap >= 1.0;
        ai.scavMode = 'parry_ready';
        const radial = ed < 320 ? -0.82 : ed > 400 ? 0.50 : 0;
        moveX = enx * radial - eny * 0.64 * ai.strafeDir;
        moveY = eny * radial + enx * 0.64 * ai.strafeDir;
      }
    } else if (scavShard && (scavShard.isCannon || scavShard.xp >= 14 || scavRemCap < 1.8 || !scavPoly || scavShard.dist < scavShardReach * 0.72)) {
      // Farming A: Vacuum nearby XP shards & dropped cannons (takes 0 stomach space — works even when 100% full!)
      const sdx = scavShard.x - tank.x;
      const sdy = scavShard.y - tank.y;
      const sd = Math.max(1, Math.hypot(sdx, sdy));
      aimX = scavShard.x;
      aimY = scavShard.y;
      fire = true;
      ai.scavMode = 'vac_shard';
      if (sd > scavShardReach * 0.42) {
        moveX = sdx / sd;
        moveY = sdy / sd;
      }
    } else if (scavPoly) {
      // Farming B: Boldly drive right up to fitting shapes / Pink Crashers (Scavenger is 100% contact-immune to polygons!)
      const pdx = scavPoly.x - tank.x;
      const pdy = scavPoly.y - tank.y;
      const pd = Math.max(1, Math.hypot(pdx, pdy));
      aimX = scavPoly.x;
      aimY = scavPoly.y;
      fire = true;
      ai.scavMode = 'eat_shape';
      if (pd > Math.min(scavVacLen * 0.58, tank.radius + scavPoly.radius + 34)) {
        moveX = pdx / pd;
        moveY = pdy / pd;
      }
    } else {
      // Farming C: Stomach full or no nearby shapes — roam toward center/enemies to unload rear exhaust cleanly!
      ai.scavMode = 'full_roam';
      const cx = engine.arenaW * 0.5 - tank.x;
      const cy = engine.arenaH * 0.5 - tank.y;
      const cd = Math.hypot(cx, cy) || 1;
      if (bestEnemy) {
        const edx = bestEnemy.x - tank.x;
        const edy = bestEnemy.y - tank.y;
        moveX = edx / ed;
        moveY = edy / ed;
        aimX = scavHasAmmo ? (tank.x - edx) : bestEnemy.x;
        aimY = scavHasAmmo ? (tank.y - edy) : bestEnemy.y;
        fire = scavHomingCount > 0;
      } else {
        if (cd > mapMinDim * 0.14) {
          moveX = moveX * 0.45 + (cx / cd) * 0.55;
          moveY = moveY * 0.45 + (cy / cd) * 0.55;
        }
        aimX = tank.x + moveX * 220;
        aimY = tank.y + moveY * 220;
        fire = false; // Don't pointlessly run vacuum when stomach is full & nothing is nearby!
      }
    }
  } else if (def.mimicCannon && !bestEnemy && Math.random() < 0.015) {
    // Mimic bots occasionally hold still to disguise as a fake cannon bait!
    moveX = 0;
    moveY = 0;
    fire = false;
  } else if (bestEnemy && !preferGreedyPoly) {
    const dx = bestEnemy.x - tank.x;
    const dy = bestEnemy.y - tank.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / dist;
    const ny = dy / dist;

    // Velocity lead prediction scaled cleanly by bot Smart Level!
    const estBulletSpd = 460 + tank.stats.bulletSpd * 52;
    const leadT = Math.min(0.62, (dist / estBulletSpd) * sk.leadFactor);
    let targetX = bestEnemy.x + bestEnemy.vx * leadT;
    let targetY = bestEnemy.y + bestEnemy.vy * leadT;

    // Apply realistic human aim error (even pros can whiff a straight shot occasionally!)
    if (Math.abs(totalAimError) > 0.004) {
      const baseA = Math.atan2(targetY - tank.y, targetX - tank.x) + totalAimError;
      targetX = tank.x + Math.cos(baseA) * dist;
      targetY = tank.y + Math.sin(baseA) * dist;
    }

    aimX = targetX;
    aimY = targetY;
    fire = ai.pauseFireTimer <= 0;

    // High / Expert / God Overlord-style drone claw-repel bursts & Predator zoom (dt-independent probability!)
    if (sk.useRepel) {
      if (def.zoomAbility && dist > 360) {
        repel = true;
      } else if (def.maxDrones >= 6 && dist < 440 && ai.repelBurstTimer > 0) {
        repel = true;
      } else if (def.maxDrones >= 6 && dist < 320 && Math.random() < (1 - Math.exp(-0.48 * thinkInterval))) {
        ai.repelBurstTimer = 0.45;
      }
    }

    if (lowHp) {
      moveX = -nx - ny * 0.35 * ai.strafeDir;
      moveY = -ny + nx * 0.35 * ai.strafeDir;
      if (sk.useRecoilEscape && !isRammer && def.barrels.length && def.barrels[0].recoil >= 1.2) {
        aimX = bestEnemy.x;
        aimY = bestEnemy.y;
        fire = true;
      }
    } else if (isRammer || (mindset === 'dumb' && Math.random() < 0.2)) {
      moveX = nx;
      moveY = ny;
      if (def.id === 'booster' || def.id === 'afterburner' || def.id === 'comet' || def.id === 'boss_fallen_booster') {
        aimX = bestEnemy.x;
        aimY = bestEnemy.y;
      }
    } else {
      const styleBias = mindset === 'aggressive' ? 0.80 : mindset === 'farmer' ? 1.24 : 1.0;
      const idealDist = tank.isBoss ? 290 : Math.min(460, 225 * def.fovMult * styleBias);
      const radial = dist > idealDist + 55 ? 0.72 : dist < idealDist - 55 ? -0.82 : 0;
      const strafeScale = sk.id === 'none' ? 0.15 : sk.id === 'low' ? 0.42 : sk.id === 'god' ? 0.96 : 0.78;
      moveX = nx * radial - ny * strafeScale * ai.strafeDir;
      moveY = ny * radial + nx * strafeScale * ai.strafeDir;
    }
  } else if (bestPoly) {
    const dx = bestPoly.x - tank.x;
    const dy = bestPoly.y - tank.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / dist;
    const ny = dy / dist;

    const baseA = Math.atan2(dy, dx) + totalAimError * 0.72;
    aimX = tank.x + Math.cos(baseA) * dist;
    aimY = tank.y + Math.sin(baseA) * dist;
    fire = ai.pauseFireTimer <= 0;

    if (def.smasher || def.necroConvert || (mindset === 'dumb' && bestPoly.type === 'square')) {
      moveX = nx;
      moveY = ny;
    } else {
      const ideal = bestPoly.radius + tank.radius + (mindset === 'greedy' ? 95 : 130);
      const radial = dist > ideal + 40 ? 0.78 : dist < ideal - 32 ? -0.60 : 0;
      moveX = nx * radial - ny * 0.55 * ai.strafeDir;
      moveY = ny * radial + nx * 0.55 * ai.strafeDir;
    }
  } else {
    // Roaming destination depends on mindset & level across the huge 3x map!
    const nestR = mapMinDim * 0.12;
    const cx = engine.arenaW * 0.5 - tank.x;
    const cy = engine.arenaH * 0.5 - tank.y;
    const cd = Math.hypot(cx, cy) || 1;

    if (tank.isBoss) {
      // Bosses patrol calmly around the Pentagon Nest instead of wandering to outer edges!
      if (cd > nestR * 1.4) {
        moveX = moveX * 0.25 + (cx / cd) * 0.85;
        moveY = moveY * 0.25 + (cy / cd) * 0.85;
      }
      fire = false;
    } else {
      if (mindset === 'greedy' && tank.level >= 10 && cd > nestR * 0.75) {
        moveX = moveX * 0.35 + (cx / cd) * 0.65;
        moveY = moveY * 0.35 + (cy / cd) * 0.65;
      } else if (mindset === 'farmer' && tank.level < 24 && cd < nestR * 1.45) {
        moveX = moveX * 0.45 - (cx / cd) * 0.55;
        moveY = moveY * 0.45 - (cy / cd) * 0.55;
      } else if (tank.level >= 22 && cd > nestR * 1.35) {
        moveX = moveX * 0.55 + (cx / cd) * 0.45;
        moveY = moveY * 0.55 + (cy / cd) * 0.45;
      }
      fire = def.id === 'octo_tank' || def.id === 'dodeca_tank' || def.id === 'bullet_nova' || (mindset === 'dumb' && Math.random() < 0.4);
    }
  }

  // 3B. Actively hunt & collect nearby XP pickups, launched cannons, AND get baited by Mimic fake cannons!
  if (!tank.isBoss && !lowHp && !fleeThreat && !def.scavenger) {
    const enemyClose = bestEnemy && Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) < (mindset === 'greedy' ? 190 : 260);
    if (!enemyClose) {
      const scanR = mindset === 'greedy' ? 620 : mindset === 'farmer' ? 540 : 460;
      const scanR2 = scanR * scanR;
      let bestPickup = null;
      let bestPickupScore = -1e9;

      if (engine.shards && engine.shards.length) {
        engine.forEachNear('shards', tank.x, tank.y, scanR, (sh) => {
          if (sh.collected || sh.life <= 0 || sh.pickupDelay > 0.14) return;
          const sdx = sh.x - tank.x;
          const sdy = sh.y - tank.y;
          const sd2 = sdx * sdx + sdy * sdy;
          if (sd2 > scanR2) return;
          const sd = Math.sqrt(sd2);
          const isCannon = sh.kind === 'cannon';
          const valueMult = isCannon ? 3.1 : 1.0;
          const sc = sh.xp * (mindset === 'greedy' ? 6.0 : 4.2) * valueMult + (isCannon ? 260 : 45) - sd * 0.72;
          if (sc > bestPickupScore) {
            bestPickupScore = sc;
            bestPickup = { x: sh.x, y: sh.y, xp: sh.xp, isCannon, dist: sd, isMimicBait: false };
          }
        });
      }

      // Bots also spot cloaked Mimic fake cannons ("food mode") and walk straight into the ambush!
      engine.forEachNear('tanks', tank.x, tank.y, scanR, (other) => {
        if (!other.alive || other === tank || !(other.mimicAlpha > 0.45)) return;
        if (tank.team && other.team && tank.team === other.team) return;
        const sdx = other.x - tank.x;
        const sdy = other.y - tank.y;
        const sd2 = sdx * sdx + sdy * sdy;
        if (sd2 > scanR2) return;
        const sd = Math.sqrt(sd2);
        const sc = 750 - sd * 0.72;
        if (sc > bestPickupScore) {
          bestPickupScore = sc;
          bestPickup = { x: other.x, y: other.y, xp: 350, isCannon: true, dist: sd, isMimicBait: true };
        }
      });

      if (bestPickup && (bestPickup.isCannon || bestPickup.xp >= 6 || !bestPoly || bestPickupScore > -80)) {
        const sdx = bestPickup.x - tank.x;
        const sdy = bestPickup.y - tank.y;
        const sd = Math.max(1, Math.hypot(sdx, sdy));
        const w = (bestPickup.isCannon || bestPickup.xp >= 50) ? 0.96 : 0.85;
        moveX = moveX * (1 - w) + (sdx / sd) * w;
        moveY = moveY * (1 - w) + (sdy / sd) * w;

        // If a juicy pickup/cannon is at mid-range and no enemy is fighting us, shoot it to pull it closer!
        if (!bestEnemy && !def.smasher && !def.scavenger && def.barrels.length && sd > 155 && sd < 420 && (bestPickup.isCannon || bestPickup.xp >= 25)) {
          aimX = bestPickup.x;
          aimY = bestPickup.y;
          fire = true;
        }
      }
    }
  }

  // Hard Boss Nest Tether: pull bosses back toward center if they drift outside 32% radius
  if (bossOutOfTerritory) {
    const cx = engine.arenaW * 0.5 - tank.x;
    const cy = engine.arenaH * 0.5 - tank.y;
    const cd = Math.hypot(cx, cy) || 1;
    moveX = moveX * 0.2 + (cx / cd) * 1.4;
    moveY = moveY * 0.2 + (cy / cd) * 1.4;
  }

  // Green-Zone Mutant Territorial Patrol + Weird Erratic Twitch/Spin Behavior!
  if (tank.isMutant) {
    if (engine.radioactiveZone) {
      const rz = engine.radioactiveZone;
      const mdx = rz.x - tank.x;
      const mdy = rz.y - tank.y;
      const mDist = Math.hypot(mdx, mdy) || 1;
      if (mDist > rz.r * 0.94) {
        const pull = mDist > rz.r * 1.15 ? 2.6 : 1.35;
        moveX = moveX * 0.35 + (mdx / mDist) * pull;
        moveY = moveY * 0.35 + (mdy / mDist) * pull;
      }
    }
    // Weird unpredictable twitch-swerves & erratic spinning bursts!
    ai.mutantTwitchTimer = (ai.mutantTwitchTimer || 0) - dt;
    if (ai.mutantTwitchTimer <= 0) {
      ai.mutantTwitchTimer = 0.25 + Math.random() * 0.65;
      const jA = Math.random() * Math.PI * 2;
      ai.mutantJukeX = Math.cos(jA);
      ai.mutantJukeY = Math.sin(jA);
      ai.mutantSpinBurst = (def.mutantSpin && Math.random() < 0.55) || Math.random() < 0.18;
    }
    const tw = (def.mutantTwitch || 0.5) * 0.52;
    moveX += (ai.mutantJukeX || 0) * tw;
    moveY += (ai.mutantJukeY || 0) * tw;
    if (ai.mutantSpinBurst) {
      const spinA = engine.simTime * 5.2 + (tank.id || 0);
      aimX = tank.x + Math.cos(spinA) * 320;
      aimY = tank.y + Math.sin(spinA) * 320;
      fire = true;
    }
  }

  // Apply subtle human-like stray movement ONLY when completely safe (never while taking damage or fleeing!)
  if (!tank.isBoss && !tank.isMutant && ai.slipMoveTimer > 0 && ai.damagePanicTimer <= 0 && !lowHp && !fleeThreat) {
    const blend = (sk.id === 'none' || sk.id === 'low') ? 0.45 : 0.30;
    moveX = moveX * (1 - blend) + ai.slipMoveX * blend;
    moveY = moveY * (1 - blend) + ai.slipMoveY * blend;
  }

  // 4. Steer away from arena borders cleanly
  const edgePad = 300;
  if (tank.x < edgePad) moveX += 1.6;
  if (tank.x > engine.arenaW - edgePad) moveX -= 1.6;
  if (tank.y < edgePad) moveY += 1.6;
  if (tank.y > engine.arenaH - edgePad) moveY -= 1.6;

  // 4B. Battle Royale Safe Zone Awareness — steer toward the shrinking safe circle before taking storm damage!
  if (engine.royale && !tank.isBoss) {
    const r = engine.royale;
    const dx = r.nextCenterX - tank.x;
    const dy = r.nextCenterY - tank.y;
    const dCur = Math.hypot(tank.x - r.centerX, tank.y - r.centerY);
    const safeMargin = r.radius * 0.86;
    if (dCur > safeMargin) {
      const len = Math.hypot(dx, dy) || 1;
      const urgency = dCur > r.radius ? 3.2 : 1.75;
      moveX += (dx / len) * urgency;
      moveY += (dy / len) * urgency;
    }
  }

  // 5. Incoming projectile, trap & Electric Gate fence dodging via spatial grid!
  const effDodgeR = Math.max(125, sk.dodgeRadius || 125) + (ai.damagePanicTimer > 0 ? 55 : 0);
  const effDodgeStr = Math.max(0.85, sk.dodgeStrength || 0.85) * (ai.damagePanicTimer > 0 ? 1.35 : 1.0);
  if (!tank.isBoss) {
    const dodgeR2 = effDodgeR * effDodgeR;
    const maxDodges = sk.id === 'god' ? 4 : sk.id === 'expert' ? 3 : 2;
    let dodged = 0;
    engine.forEachNear('projs', tank.x, tank.y, effDodgeR + 90, (p) => {
      if (p.ownerId === tank.id) return;
      if (tank.team && p.team && tank.team === p.team) return;
      // Don't dodge the exact incoming bullet our Scavenger vacuum is actively parrying & swallowing!
      if (scavEatBullet && p === scavEatBullet) return;

      // Active Electric Gate / Tripwire beam avoidance (steer cleanly away from the crackling/amber line!)
      if (
        (p.kind === 'gateNode' && p._partner && (p.gateState === 'zap' || p.gateState === 'flash')) ||
        (p.kind === 'tripwireNode' && p._partner && p.gateState === 'armed')
      ) {
        const b = p._partner;
        const segX = b.x - p.x;
        const segY = b.y - p.y;
        const len2 = segX * segX + segY * segY || 1;
        const tProj = Math.max(0, Math.min(1, ((tank.x - p.x) * segX + (tank.y - p.y) * segY) / len2));
        const cx = p.x + segX * tProj;
        const cy = p.y + segY * tProj;
        const bdx = tank.x - cx;
        const bdy = tank.y - cy;
        const bd = Math.hypot(bdx, bdy);
        const fenceClear = tank.radius + 95;
        if (bd < fenceClear && bd > 0.1) {
          const urg = ((fenceClear - bd) / fenceClear) * 3.4;
          moveX += (bdx / bd) * urg;
          moveY += (bdy / bd) * urg;
        }
        return;
      }

      const dx = tank.x - p.x;
      const dy = tank.y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > dodgeR2 || d2 < 1) return;

      // Static/slow hazards (traps, caltrops, armed spring mines, vortex orbs, gate/tripwire nodes)
      // Note: bots intentionally do NOT dodge decoyMine because it's disguised as a bait polygon!
      if (
        p.kind === 'trap' ||
        p.kind === 'caltropTrap' ||
        p.kind === 'springMine' ||
        p.kind === 'vortexOrb' ||
        p.kind === 'gateNode' ||
        p.kind === 'tripwireNode'
      ) {
        const d = Math.sqrt(d2);
        const safe = tank.radius + p.radius + (p.kind === 'vortexOrb' ? 145 : p.kind === 'springMine' ? 105 : 75);
        if (d < safe) {
          const urg = ((safe - d) / safe) * (p.kind === 'vortexOrb' ? 2.6 : 2.1);
          moveX += (dx / d) * urg;
          moveY += (dy / d) * urg;
        }
        return;
      }

      if (!sk.dodgeSmall && ai.damagePanicTimer <= 0 && p.radius < 14 && p.kind !== 'railSlug') return;
      const pSpd = Math.hypot(p.vx, p.vy) || 1;
      const approaching = (dx * p.vx + dy * p.vy) > 0;
      if (!approaching) return;

      const hash = ((p.id * 2654435761) ^ (tank.id * 2246822519)) >>> 0;
      const roll = (hash % 1000) / 1000;
      if (ai.damagePanicTimer <= 0 && roll < (sk.dodgeFumbleChance || 0) * 0.45) return;

      const px = -p.vy / pSpd;
      const py = p.vx / pSpd;
      const side = (dx * px + dy * py) >= 0 ? 1 : -1;
      moveX += px * side * effDodgeStr;
      moveY += py * side * effDodgeStr;
      if (++dodged >= maxDodges) return false;
    });
  }

  // 5B. Smart Spatial Polygon & Crasher Avoidance (stops bots from mindlessly running into shapes & dying!)
  let urgentBlocker = null;
  if (!tank.isBoss && !def.scavenger) {
    const canConvertKind = (poly) => {
      if (!def.necroConvert || lowHp) return false;
      if (def.necroConvert === 'everything') return poly.dim < 3 && poly.type !== 'alpha_pentagon';
      if (def.necroConvert === 'square') return poly.type === 'square' || poly.type === 'green_square';
      if (def.necroConvert === 'triangle') return poly.type === 'triangle' || poly.type === 'green_triangle' || poly.isCrasher;
      if (def.necroConvert === 'octagon') return poly.type === 'octagon';
      return false;
    };

    const panicBoost = ai.damagePanicTimer > 0 ? 1.55 : 1.0;
    let avoidX = 0;
    let avoidY = 0;
    let urgentBlockerDist = Infinity;

    engine.forEachNear('polys', tank.x, tank.y, tank.radius + 190, (poly) => {
      if (poly.hp <= 0 || poly.alpha < 0.25) return;
      if (canConvertKind(poly)) return;

      // Healthy Smashers can ram small shapes, but STILL avoid lethal Alpha Pentagons / 3D / 4D shapes or anything when low HP!
      const isGiantHazard = poly.type === 'alpha_pentagon' || poly.dim >= 3 || poly.type === 'octagon' || poly.type === 'hexagon';
      if (def.smasher && !lowHp && !isGiantHazard) return;

      const dx = tank.x - poly.x;
      const dy = tank.y - poly.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const extraPad = isGiantHazard ? 86 : poly.isCrasher ? 74 : poly.type === 'pentagon' ? 62 : 44;
      const safeR = tank.radius + poly.radius + extraPad;
      if (d < safeR) {
        const nx = dx / d;
        const ny = dy / d;
        const closeness = (safeR - d) / safeR;
        const weight = (1.65 + closeness * 3.4) * (isGiantHazard ? 1.45 : poly.isCrasher ? 1.35 : 1.0) * panicBoost;
        // Combine radial push-out with smooth tangential slide-around so bot curves cleanly past shapes!
        avoidX += (nx * 1.15 - ny * 0.42 * ai.strafeDir) * weight;
        avoidY += (ny * 1.15 + nx * 0.42 * ai.strafeDir) * weight;

        // If a shape/crasher is dangerously close to touching us, remember it so gunners shoot their way out!
        const touchMargin = tank.radius + poly.radius + 42;
        if (d < touchMargin && d < urgentBlockerDist) {
          urgentBlockerDist = d;
          urgentBlocker = poly;
        }
      }
    });

    if (avoidX !== 0 || avoidY !== 0) {
      moveX += avoidX;
      moveY += avoidY;
    }

    // Self-defense reflex: if a polygon/crasher is actively grinding into a non-melee bot, shoot it immediately!
    if (urgentBlocker && !def.smasher && def.barrels.length) {
      const enemyDangerClose = bestEnemy && Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) < 220;
      if (!enemyDangerClose || urgentBlocker.isCrasher || urgentBlockerDist < tank.radius + urgentBlocker.radius + 14) {
        aimX = urgentBlocker.x;
        aimY = urgentBlocker.y;
        fire = true;
      }
    }
  }

  // 5C. Close Enemy Tank / Rammer / Orbiting Shield Personal-Space Avoidance (non-rammers don't accidentally face-plant into enemies!)
  if (!tank.isBoss && !isRammer) {
    engine.forEachNear('tanks', tank.x, tank.y, tank.radius + 230, (other) => {
      if (!other.alive || other === tank || other.stealthAlpha < 0.22) return;
      if (tank.team && other.team && tank.team === other.team) return;
      const otherDef = TANKS[other.classId] || TANKS.tank;
      const otherDangerousBody = otherDef.smasher || other.isBoss || (other.shields && other.shields.length > 0);
      const keepOut = tank.radius + other.radius + (otherDangerousBody ? 170 : 95);
      const dx = tank.x - other.x;
      const dy = tank.y - other.y;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d < keepOut) {
        const urg = ((keepOut - d) / keepOut) * (otherDangerousBody ? 3.8 : 2.3) * (ai.damagePanicTimer > 0 ? 1.35 : 1.0);
        moveX += (dx / d) * urg;
        moveY += (dy / d) * urg;
      }
    });
  }

  // 6. Avoid getting stuck on Maze walls
  if (engine.walls.length) {
    for (const wall of engine.walls) {
      const cx = Math.max(wall.x, Math.min(tank.x, wall.x + wall.w));
      const cy = Math.max(wall.y, Math.min(tank.y, wall.y + wall.h));
      const dx = tank.x - cx;
      const dy = tank.y - cy;
      const d2 = dx * dx + dy * dy;
      const pad = tank.radius + 78;
      if (d2 < pad * pad && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = ((pad - d) / pad) * 3.2;
        moveX += (dx / d) * push;
        moveY += (dy / d) * push;
      }
    }
  }

  // 7. Smart Bloated Charge-and-Burst Fire Control: hold fire to fill the Pressure Bar, then unleash rapid cluster spurts!
  if (def.bloated) {
    const bc = tank.bloatCharge || 0;
    const enemyClose = bestEnemy && Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) < 180;
    const emergency = tank.hp < tank.maxHp * 0.28 && enemyClose;
    const readyThreshold = sk.id === 'god' || sk.id === 'expert' ? 0.90
      : sk.id === 'high' ? 0.80
      : sk.id === 'medium' ? 0.68
      : 0.55;
    if (ai.bloatUnleashing) {
      if (!fire || bc <= 0.03) {
        ai.bloatUnleashing = false;
        fire = false;
      }
    } else if (fire) {
      if (bc >= readyThreshold || (enemyClose && bc >= 0.34) || emergency) {
        ai.bloatUnleashing = true;
      } else {
        fire = false;
      }
    }
  }

  // 8. Smart Shotgun Circular-Charge & Release Fire Control: hold click to charge pellets, release straight into targets!
  if (def.shotgun && !def.shotgun.dualFire) {
    const sg = tank.shotgunCharge || 0;
    const enemyDist = bestEnemy ? Math.hypot(bestEnemy.x - tank.x, bestEnemy.y - tank.y) : Infinity;
    const polyHp = bestPoly ? (bestPoly.hp || 0) : 0;
    const desiredAim = Math.atan2(aimY - tank.y, aimX - tank.x);
    let aimErr = desiredAim - (tank.angle || 0);
    if (!Number.isFinite(aimErr)) aimErr = 0;
    else {
      aimErr = ((aimErr + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    }
    const aligned = Math.abs(aimErr) < 0.38;

    let targetCharge = 0.65;
    if (urgentBlocker || tank.hp < tank.maxHp * 0.45) {
      targetCharge = 0.22;
    } else if (bestEnemy) {
      if (enemyDist < 230) targetCharge = 0.32;
      else if (sk.id === 'god' || sk.id === 'expert') targetCharge = def.shotgun.slugCore ? 0.68 : 0.78;
      else if (sk.id === 'high') targetCharge = def.shotgun.slugCore ? 0.62 : 0.68;
      else targetCharge = 0.46;
    } else if (bestPoly) {
      targetCharge = polyHp >= 140 ? 0.65 : 0.28;
    }

    if (fire) {
      ai.sgReleaseAt = targetCharge;
      if (sg >= targetCharge && aligned) {
        // Release click to fire the charged shotgun blast!
        fire = false;
        ai.sgReleaseAt = 0;
      }
    } else if (sg > 0.05) {
      // Already charged while target left — release to clear ring
      fire = false;
      ai.sgReleaseAt = 0;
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
