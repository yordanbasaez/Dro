import { ElementType } from './types';

export const GAME_ASSETS = {
  roguePortrait: '/assets/aistudio/IMG-20261224-WA0008_24d3d0cd.jpg',
  magePortrait: '/src/assets/images/hero_portal_hood_portrait_1797999281995.jpg',
  archerPortrait: '/src/assets/images/hero_archer_portrait_1797993396309.jpg',
  gunslingerPortrait: '/src/assets/images/colt_skeleton_red_1798153116046.jpg',
  fireDragonPortrait: '/assets/aistudio/IMG-20261224-WA0007_948f8a3f.jpg',
  stormDragonPortrait: '/src/assets/images/dragon_storm_boss_1797993397723.jpg',
  arenaBackdrop: '/src/assets/images/arena_sky_backdrop_1797993396669.jpg',
  tymabotPortrait: '/src/assets/images/summon_tymabot_portrait_1798000551949.jpg',
  beastmasterPortrait: '/src/assets/images/hero_beastmaster_portrait_1798036887512.jpg',
  beastHoundPortrait: '/src/assets/images/summon_beast_hound_portrait_1798036889209.jpg',
  werebeastPortrait: '/src/assets/images/hero_werebeast_portrait_1798036888397.jpg',
  spartanPortrait: '/src/assets/images/hero_spartan_portrait_1798047400747.jpg',
  world1Map: '/src/assets/images/world1_open_map_1798003273690.jpg',
  world1EastMap: '/src/assets/images/world1_east_ruins_map_1798049088031.jpg',
  world1DungeonMap: '/src/assets/images/world1_dungeon_peak_map_1798049089076.jpg',
  griffinsValleyMap: '/src/assets/images/griffins_transition_map_1798326461575.jpg',
  griffinsSkyMap: '/src/assets/images/griffins_sky_map_1798211606635.jpg',
  griffinsGoldDungeonMap: '/src/assets/images/griffins_gold_dungeon_map_1798211604478.jpg',
  griffinGoldBossPortrait: '/assets/aistudio/ead26e3d7fa387b05d25d66b615b5ff0_0ba588e9.jpg',
  elementalMagePortrait: '/src/assets/images/hero_elemental_mage_portrait_1798221842646.jpg',
  volcanoArenaBackdrop: '/assets/aistudio/1798325151510_dfd5b2d0.jpg',
  dragonWorldWest: '/src/assets/images/dragon_map_west_v2_1798325764311.jpg',
  dragonWorldEast: '/src/assets/images/dragon_map_east_1798325747946.jpg',
  dragonWorldDungeon: '/assets/aistudio/1798325651300_ddb66c0a.jpg',
  goldTempleBackdrop: '/assets/aistudio/1798325158010_b41336d8.jpg',
  ninjaAssassinPortrait: '/src/assets/images/hero_ninja_assassin_portrait_1798327767483.jpg',
  bloodDancerPortrait: '/src/assets/images/hero_blood_dancer_portrait_1798386798203.jpg',
  reactionMagePortrait: '/src/assets/images/hero_reaction_mage_portrait_1798390076049.jpg',
  unicornRealmMap: '/src/assets/images/unicorn_realm_map_1798390781456.jpg',
  unicornCrystalMap: '/src/assets/images/unicorn_crystal_map_1798391707747.jpg',
  unicornLunarMap: '/src/assets/images/unicorn_lunar_map_1798391707022.jpg',
  unicornSolarMap: '/src/assets/images/unicorn_solar_map_1798391708314.jpg',
  unicornArenaBackdrop: '/src/assets/images/unicorn_arena_backdrop_1798390782476.jpg',
  unicornBossPortrait: '/src/assets/images/unicorn_boss_portrait_1798390782527.jpg',
  thestralBossPortrait: '/assets/aistudio/c931a3259b42b5c966e60b2f944d25fc_abd18248.jpg',
  cabbageFrogPortrait: '/assets/aistudio/67287b72163ae10fcbbb2e78600cfef5_c220c049.jpg',
  crystalLynxPortrait: '/assets/aistudio/7d0671a70de14662cb9549e0534dac23_ca78faa0.jpg',
  unicornPigPortrait: '/assets/aistudio/926c0dbf9440145e08443b37537e1796_2813baf0.jpg',
  unicornBunnyPortrait: '/assets/aistudio/6d86540ec9a2af3f7af7732b960a5f95_de609dae.jpg',
  mysticElkPortrait: '/assets/aistudio/4531a35b6adb14c32125f7ce2b599923_4972b123.jpg',
  whiteTigerPortrait: '/assets/aistudio/2448f13442301252bb661936ab12a220_cde6b4ae.jpg',
} as const;

export const ELEMENT_META: Record<
  ElementType,
  {
    label: string;
    color: string;
    dark: string;
    soft: string;
    glow: string;
    beats: ElementType;
    weakTo: ElementType;
  }
> = {
  fire: {
    label: 'Fuego',
    color: '#e85d2a',
    dark: '#9b2d14',
    soft: '#fde6dc',
    glow: '#ff9640',
    beats: 'air',
    weakTo: 'water',
  },
  water: {
    label: 'Agua',
    color: '#0e8ec9',
    dark: '#094e7a',
    soft: '#daf1fc',
    glow: '#4fd2ff',
    beats: 'fire',
    weakTo: 'earth',
  },
  earth: {
    label: 'Tierra',
    color: '#7c9a2e',
    dark: '#4a5f17',
    soft: '#eaf2d4',
    glow: '#b4d455',
    beats: 'water',
    weakTo: 'air',
  },
  air: {
    label: 'Aire',
    color: '#19a997',
    dark: '#0e695e',
    soft: '#d8f6f1',
    glow: '#5cebd7',
    beats: 'earth',
    weakTo: 'fire',
  },
};

export const ELEMENT_ADVANTAGE_MULTIPLIER = 1.25;
export const ELEMENT_RESIST_MULTIPLIER = 0.85;

export interface UnicornBossPhase {
  key: 'blue' | 'green' | 'red' | 'purple' | 'yellow' | 'gold';
  label: string;
  element: ElementType;
  isGold?: boolean;
  coat: string;
  shade: string;
  mane: string;
  maneAlt: string;
  horn: string;
  hoof: string;
  eye: string;
  outline: string;
  aura: string;
  badgeFill: string;
  badgeStroke: string;
}

export const UNICORN_BOSS_PHASES: UnicornBossPhase[] = [
  {
    key: 'blue',
    label: 'AZUL',
    element: 'water',
    coat: '#e0f2fe',
    shade: '#7dd3fc',
    mane: '#0284c7',
    maneAlt: '#38bdf8',
    horn: '#67e8f9',
    hoof: '#0369a1',
    eye: '#0ea5e9',
    outline: '#0c4a6e',
    aura: 'rgba(56,189,248,0.28)',
    badgeFill: '#bae6fd',
    badgeStroke: '#0c4a6e',
  },
  {
    key: 'green',
    label: 'VERDE',
    element: 'earth',
    coat: '#ecfccb',
    shade: '#86efac',
    mane: '#16a34a',
    maneAlt: '#4ade80',
    horn: '#a3e635',
    hoof: '#15803d',
    eye: '#166534',
    outline: '#14532d',
    aura: 'rgba(74,222,128,0.28)',
    badgeFill: '#bbf7d0',
    badgeStroke: '#14532d',
  },
  {
    key: 'red',
    label: 'ROJO',
    element: 'fire',
    coat: '#ffe4e6',
    shade: '#fca5a5',
    mane: '#dc2626',
    maneAlt: '#fb7185',
    horn: '#f87171',
    hoof: '#991b1b',
    eye: '#b91c1c',
    outline: '#450a0a',
    aura: 'rgba(248,113,113,0.30)',
    badgeFill: '#fecaca',
    badgeStroke: '#7f1d1d',
  },
  {
    key: 'purple',
    label: 'MORADO',
    element: 'air',
    coat: '#f3e8ff',
    shade: '#d8b4fe',
    mane: '#9333ea',
    maneAlt: '#e879f9',
    horn: '#c084fc',
    hoof: '#6b21a8',
    eye: '#7e22ce',
    outline: '#3b0764',
    aura: 'rgba(192,132,252,0.30)',
    badgeFill: '#e9d5ff',
    badgeStroke: '#581c87',
  },
  {
    key: 'gold',
    label: 'MODO ORO · +100% DAÑO',
    element: 'fire',
    isGold: true,
    coat: '#fef08a',
    shade: '#f59e0b',
    mane: '#fbbf24',
    maneAlt: '#ffffff',
    horn: '#fffbeb',
    hoof: '#b45309',
    eye: '#92400e',
    outline: '#78350f',
    aura: 'rgba(251,191,36,0.46)',
    badgeFill: '#fde047',
    badgeStroke: '#78350f',
  },
  {
    key: 'yellow',
    label: 'AMARILLO',
    element: 'air',
    coat: '#fefce8',
    shade: '#fef08a',
    mane: '#eab308',
    maneAlt: '#fde047',
    horn: '#facc15',
    hoof: '#ca8a04',
    eye: '#a16207',
    outline: '#713f12',
    aura: 'rgba(250,204,21,0.32)',
    badgeFill: '#fef08a',
    badgeStroke: '#713f12',
  },
];
