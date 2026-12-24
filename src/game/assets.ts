import { ElementType } from './types';

export const GAME_ASSETS = {
  roguePortrait: '/src/assets/images/hero_rogue_portrait_1797999591119.jpg',
  magePortrait: '/src/assets/images/hero_portal_hood_portrait_1797999281995.jpg',
  archerPortrait: '/src/assets/images/hero_archer_portrait_1797993396309.jpg',
  gunslingerPortrait: '/src/assets/images/hero_gunslinger_portrait_1798036210222.jpg',
  fireDragonPortrait: '/src/assets/images/dragon_fire_boss_1797993394219.jpg',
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
