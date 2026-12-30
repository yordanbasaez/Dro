import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Backpack, Lock, RotateCcw, ShoppingBag, Swords } from 'lucide-react';
import { ELEMENT_META, GAME_ASSETS } from '../game/assets';
import { getHeroDef } from '../game/data';
import { sfx } from '../game/sound';
import { DUO_REQUIRED_LEVEL, isDuoActive } from '../game/storage';
import { DragonVariant, ElementType, ProgressionState } from '../game/types';
import { DragonSprite, HeroSprite } from './UnitSprites';

export type WorldZoneId =
  | 'map_west'
  | 'map_east'
  | 'map_dungeon'
  | 'map_griffins_west'
  | 'map_griffins_east'
  | 'map_griffins_dungeon'
  | 'map_unicorns_crystal'
  | 'map_unicorns_lunar'
  | 'map_unicorns_solar'
  | 'map_unicorns_dungeon'
  | 'map_shadows_valley'
  | 'map_shadows_forest'
  | 'map_shadows_citadel'
  | 'map_heaven_gates'
  | 'map_heaven_halls'
  | 'map_heaven_sanctum';

export interface WorldEncounter {
  id: string;
  zoneId: WorldZoneId;
  name: string;
  element: ElementType;
  variant: DragonVariant;
  secondaryVariant?: DragonVariant;
  secondaryElement?: ElementType;
  isBoss?: boolean;
  isDungeon?: boolean;
  requiredLevel?: number;
  level: number;
  x: number; // in 1600x900 SVG world space
  y: number;
  dungeonId: string;
  stageIdx: number;
  packLabel: string;
}

interface WorldZoneMeta {
  id: WorldZoneId;
  indexLabel: string;
  name: string;
  subtitle: string;
  image: string;
  rightZone?: { id: WorldZoneId; label: string; entryPos: { x: number; y: number } };
  leftZone?: { id: WorldZoneId; label: string; entryPos: { x: number; y: number } };
  downZone?: { id: WorldZoneId; label: string; entryPos: { x: number; y: number } };
  upZone?: { id: WorldZoneId; label: string; entryPos: { x: number; y: number } };
  bounds: { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number; rx: number; ry: number };
}

export const WORLD_ZONES: Record<WorldZoneId, WorldZoneMeta> = {
  map_west: {
    id: 'map_west',
    indexLabel: 'Zona 1/16',
    name: 'Pradera del Alba',
    subtitle: 'Dragones Niv. 1–2',
    image: GAME_ASSETS.dragonWorldWest,
    rightZone: {
      id: 'map_east',
      label: 'Ruinas (Niv. 3–4)',
      entryPos: { x: 380, y: 710 },
    },
    bounds: { minX: 200, maxX: 1390, minY: 155, maxY: 770, cx: 805, cy: 485, rx: 640, ry: 335 },
  },
  map_east: {
    id: 'map_east',
    indexLabel: 'Zona 2/16',
    name: 'Ruinas de la Tempestad',
    subtitle: 'Dragones Niv. 3–4',
    image: GAME_ASSETS.dragonWorldEast,
    leftZone: {
      id: 'map_west',
      label: 'Pradera del Alba',
      entryPos: { x: 1185, y: 505 },
    },
    downZone: {
      id: 'map_dungeon',
      label: 'Mazmorra del Jefe',
      entryPos: { x: 650, y: 630 },
    },
    bounds: { minX: 260, maxX: 1390, minY: 195, maxY: 775, cx: 815, cy: 500, rx: 590, ry: 315 },
  },
  map_dungeon: {
    id: 'map_dungeon',
    indexLabel: 'Zona 3/16',
    name: 'Cima del Archidragón',
    subtitle: 'Mazmorra · Niv. 5+',
    image: GAME_ASSETS.dragonWorldDungeon,
    upZone: {
      id: 'map_east',
      label: 'Ruinas de la Tempestad',
      entryPos: { x: 1210, y: 580 },
    },
    downZone: {
      id: 'map_griffins_west',
      label: 'Valle de los Grifos',
      entryPos: { x: 795, y: 365 },
    },
    bounds: { minX: 260, maxX: 1290, minY: 230, maxY: 775, cx: 790, cy: 505, rx: 540, ry: 295 },
  },
  map_griffins_west: {
    id: 'map_griffins_west',
    indexLabel: 'Zona 4/16',
    name: 'Valle de los Grifos',
    subtitle: 'Grifos · 5 PM',
    image: GAME_ASSETS.griffinsValleyMap,
    upZone: {
      id: 'map_dungeon',
      label: 'Cima del Archidragón',
      entryPos: { x: 650, y: 630 },
    },
    rightZone: {
      id: 'map_griffins_east',
      label: 'Santuario Celeste',
      entryPos: { x: 480, y: 505 },
    },
    bounds: { minX: 240, maxX: 1350, minY: 175, maxY: 755, cx: 800, cy: 475, rx: 560, ry: 300 },
  },
  map_griffins_east: {
    id: 'map_griffins_east',
    indexLabel: 'Zona 5/16',
    name: 'Santuario Celeste',
    subtitle: 'Grifos · 5 PM',
    image: GAME_ASSETS.griffinsSkyMap,
    leftZone: {
      id: 'map_griffins_west',
      label: 'Valle de los Grifos',
      entryPos: { x: 1045, y: 625 },
    },
    downZone: {
      id: 'map_griffins_dungeon',
      label: 'Templo del Grifo Dorado',
      entryPos: { x: 660, y: 520 },
    },
    bounds: { minX: 260, maxX: 1340, minY: 185, maxY: 745, cx: 800, cy: 475, rx: 540, ry: 290 },
  },
  map_griffins_dungeon: {
    id: 'map_griffins_dungeon',
    indexLabel: 'Zona 6/16',
    name: 'Templo del Grifo Dorado',
    subtitle: 'Mazmorra · Jefe Dorado',
    image: GAME_ASSETS.griffinsGoldDungeonMap,
    upZone: {
      id: 'map_griffins_east',
      label: 'Santuario Celeste',
      entryPos: { x: 800, y: 545 },
    },
    rightZone: {
      id: 'map_unicorns_crystal',
      label: 'Claro de Cristal (Niv. 11–12)',
      entryPos: { x: 350, y: 560 },
    },
    bounds: { minX: 360, maxX: 1240, minY: 235, maxY: 705, cx: 800, cy: 475, rx: 455, ry: 255 },
  },
  map_unicorns_crystal: {
    id: 'map_unicorns_crystal',
    indexLabel: 'Zona 7/16',
    name: 'Claro de Cristal',
    subtitle: 'Unicornios · Niv. 11–12',
    image: GAME_ASSETS.unicornCrystalMap,
    leftZone: {
      id: 'map_griffins_dungeon',
      label: 'Templo del Grifo Dorado',
      entryPos: { x: 1090, y: 470 },
    },
    rightZone: {
      id: 'map_unicorns_lunar',
      label: 'Sendero Lunar (Niv. 12–13)',
      entryPos: { x: 340, y: 495 },
    },
    bounds: { minX: 240, maxX: 1360, minY: 195, maxY: 755, cx: 800, cy: 485, rx: 560, ry: 290 },
  },
  map_unicorns_lunar: {
    id: 'map_unicorns_lunar',
    indexLabel: 'Zona 8/16',
    name: 'Sendero Lunar',
    subtitle: 'Alce Místico · Niv. 13',
    image: GAME_ASSETS.unicornLunarMap,
    leftZone: {
      id: 'map_unicorns_crystal',
      label: 'Claro de Cristal',
      entryPos: { x: 1220, y: 495 },
    },
    rightZone: {
      id: 'map_unicorns_solar',
      label: 'Pradera Solar (Niv. 14)',
      entryPos: { x: 350, y: 510 },
    },
    bounds: { minX: 240, maxX: 1360, minY: 185, maxY: 755, cx: 800, cy: 485, rx: 560, ry: 295 },
  },
  map_unicorns_solar: {
    id: 'map_unicorns_solar',
    indexLabel: 'Zona 9/16',
    name: 'Pradera Solar',
    subtitle: 'Tigre Blanco · Niv. 14',
    image: GAME_ASSETS.unicornSolarMap,
    leftZone: {
      id: 'map_unicorns_lunar',
      label: 'Sendero Lunar',
      entryPos: { x: 1220, y: 485 },
    },
    rightZone: {
      id: 'map_unicorns_dungeon',
      label: 'Mazmorra · Unicornio y Thestral',
      entryPos: { x: 360, y: 545 },
    },
    bounds: { minX: 240, maxX: 1360, minY: 185, maxY: 755, cx: 800, cy: 485, rx: 560, ry: 295 },
  },
  map_unicorns_dungeon: {
    id: 'map_unicorns_dungeon',
    indexLabel: 'Zona 10/16',
    name: 'Trono Celestial',
    subtitle: 'Mazmorra · 2 Jefes (Niv. 15)',
    image: GAME_ASSETS.unicornRealmMap,
    leftZone: {
      id: 'map_unicorns_solar',
      label: 'Pradera Solar',
      entryPos: { x: 1210, y: 505 },
    },
    upZone: {
      id: 'map_shadows_valley',
      label: 'Valle de las Sombras (Niv. 16–17)',
      entryPos: { x: 800, y: 650 },
    },
    bounds: { minX: 280, maxX: 1320, minY: 205, maxY: 745, cx: 800, cy: 480, rx: 520, ry: 280 },
  },
  map_shadows_valley: {
    id: 'map_shadows_valley',
    indexLabel: 'Zona 11/16',
    name: 'Valle de las Sombras',
    subtitle: 'Sombras · Niv. 16–17',
    image: GAME_ASSETS.shadowValleyMap,
    downZone: {
      id: 'map_unicorns_dungeon',
      label: 'Trono Celestial',
      entryPos: { x: 800, y: 360 },
    },
    upZone: {
      id: 'map_shadows_forest',
      label: 'Bosque del Eclipse (Niv. 18–19)',
      entryPos: { x: 800, y: 650 },
    },
    bounds: { minX: 280, maxX: 1320, minY: 225, maxY: 740, cx: 800, cy: 495, rx: 500, ry: 265 },
  },
  map_shadows_forest: {
    id: 'map_shadows_forest',
    indexLabel: 'Zona 12/16',
    name: 'Bosque del Eclipse',
    subtitle: 'Espectros · Niv. 18–19',
    image: GAME_ASSETS.shadowForestMap,
    downZone: {
      id: 'map_shadows_valley',
      label: 'Valle de las Sombras',
      entryPos: { x: 800, y: 360 },
    },
    upZone: {
      id: 'map_shadows_citadel',
      label: 'Ciudadela del Eclipse (Niv. 20)',
      entryPos: { x: 800, y: 650 },
    },
    bounds: { minX: 290, maxX: 1310, minY: 215, maxY: 740, cx: 800, cy: 485, rx: 490, ry: 270 },
  },
  map_shadows_citadel: {
    id: 'map_shadows_citadel',
    indexLabel: 'Zona 13/16',
    name: 'Ciudadela del Eclipse',
    subtitle: 'Mazmorra · Umbrion (Niv. 20)',
    image: GAME_ASSETS.shadowCitadelMap,
    downZone: {
      id: 'map_shadows_forest',
      label: 'Bosque del Eclipse',
      entryPos: { x: 800, y: 360 },
    },
    upZone: {
      id: 'map_heaven_gates',
      label: 'Puertas del Cielo (Niv. 21–22)',
      entryPos: { x: 800, y: 650 },
    },
    bounds: { minX: 300, maxX: 1300, minY: 235, maxY: 725, cx: 800, cy: 485, rx: 485, ry: 255 },
  },
  map_heaven_gates: {
    id: 'map_heaven_gates',
    indexLabel: 'Zona 14/16',
    name: 'Puertas del Cielo',
    subtitle: 'Luz · Niv. 21–22',
    image: GAME_ASSETS.heavenGatesMap,
    downZone: {
      id: 'map_shadows_citadel',
      label: 'Ciudadela del Eclipse',
      entryPos: { x: 800, y: 360 },
    },
    upZone: {
      id: 'map_heaven_halls',
      label: 'Pasillos de Luz (Niv. 23–24)',
      entryPos: { x: 800, y: 650 },
    },
    bounds: { minX: 290, maxX: 1310, minY: 215, maxY: 735, cx: 800, cy: 480, rx: 500, ry: 265 },
  },
  map_heaven_halls: {
    id: 'map_heaven_halls',
    indexLabel: 'Zona 15/16',
    name: 'Pasillos de Luz',
    subtitle: 'Luz · Niv. 23–24',
    image: GAME_ASSETS.heavenHallsMap,
    downZone: {
      id: 'map_heaven_gates',
      label: 'Puertas del Cielo',
      entryPos: { x: 800, y: 360 },
    },
    upZone: {
      id: 'map_heaven_sanctum',
      label: 'Santuario Celestial (Niv. 25)',
      entryPos: { x: 800, y: 650 },
    },
    bounds: { minX: 290, maxX: 1310, minY: 215, maxY: 735, cx: 800, cy: 480, rx: 500, ry: 265 },
  },
  map_heaven_sanctum: {
    id: 'map_heaven_sanctum',
    indexLabel: 'Zona 16/16',
    name: 'Santuario Celestial',
    subtitle: 'Mazmorra · Elohim, Ser de Luz (Niv. 25)',
    image: GAME_ASSETS.heavenSanctumMap,
    downZone: {
      id: 'map_heaven_halls',
      label: 'Pasillos de Luz',
      entryPos: { x: 800, y: 360 },
    },
    bounds: { minX: 290, maxX: 1310, minY: 225, maxY: 725, cx: 800, cy: 485, rx: 490, ry: 260 },
  },
};

export const WORLD1_ENCOUNTERS: WorldEncounter[] = [
  // Zona 1: Pradera del Alba (Niv. 1 y 2)
  {
    id: 'w1_ember',
    zoneId: 'map_west',
    name: 'Cría Ígnea',
    element: 'fire',
    variant: 'fire_drake',
    level: 1,
    x: 475,
    y: 585,
    dungeonId: 'cripta_brasas',
    stageIdx: 0,
    packLabel: 'Caldera · Niv. 1',
  },
  {
    id: 'w1_tide',
    zoneId: 'map_west',
    name: 'Vívora de Marea',
    element: 'water',
    variant: 'water_drake',
    level: 2,
    x: 660,
    y: 350,
    dungeonId: 'santuario_marea',
    stageIdx: 0,
    packLabel: 'Laguna · Niv. 2',
  },
  // Zona 2: Ruinas de la Tempestad (Niv. 3 y 4)
  {
    id: 'w1_amber',
    zoneId: 'map_east',
    name: 'Colmillo de Roca',
    element: 'earth',
    variant: 'earth_drake',
    level: 3,
    x: 665,
    y: 600,
    dungeonId: 'bastion_ambar',
    stageIdx: 0,
    packLabel: 'Ruinas · Niv. 3',
  },
  {
    id: 'w1_storm',
    zoneId: 'map_east',
    name: 'Garra de Tempestad',
    element: 'air',
    variant: 'air_drake',
    level: 4,
    x: 1115,
    y: 345,
    dungeonId: 'nido_tempestad',
    stageIdx: 0,
    packLabel: 'Cornisa · Niv. 4',
  },
  // Zona 3: Cima del Archidragón (Mazmorra con jefe, Niv. 5+)
  {
    id: 'w1_dungeon',
    zoneId: 'map_dungeon',
    name: 'Mazmorra · Aetherion',
    element: 'fire',
    variant: 'fire_boss',
    isBoss: true,
    isDungeon: true,
    requiredLevel: 5,
    level: 5,
    x: 1035,
    y: 365,
    dungeonId: 'cumbre_tempestad',
    stageIdx: 0,
    packLabel: '3 Oleadas · Requiere Niv. 5',
  },
  // Zona 4: Valle de los Grifos (transición volcán → valle: rojos lado volcánico, azules lado valle/agua)
  {
    id: 'w2_griffin_blue',
    zoneId: 'map_griffins_west',
    name: 'Grifos Azules',
    element: 'water',
    variant: 'griffin_blue',
    level: 6,
    x: 1095,
    y: 465,
    dungeonId: 'nido_grifo_azul',
    stageIdx: 0,
    packLabel: '2 Azules + 1 Aleatorio · 5 PM',
  },
  {
    id: 'w2_griffin_red',
    zoneId: 'map_griffins_west',
    name: 'Grifos Rojos',
    element: 'fire',
    variant: 'griffin_red',
    level: 6,
    x: 505,
    y: 575,
    dungeonId: 'nido_grifo_rojo',
    stageIdx: 0,
    packLabel: '2 Rojos + 1 Aleatorio · 5 PM',
  },
  // Zona 5: Santuario Celeste (2 mobs: 2 verdes & 2 celestes, 5 PM)
  {
    id: 'w2_griffin_green',
    zoneId: 'map_griffins_east',
    name: 'Grifos Verdes',
    element: 'earth',
    variant: 'griffin_green',
    level: 7,
    x: 560,
    y: 365,
    dungeonId: 'nido_grifo_verde',
    stageIdx: 0,
    packLabel: '2 Verdes + 1 Aleatorio · 5 PM',
  },
  {
    id: 'w2_griffin_sky',
    zoneId: 'map_griffins_east',
    name: 'Grifos Morados',
    element: 'air',
    variant: 'griffin_sky',
    level: 7,
    x: 1085,
    y: 355,
    dungeonId: 'nido_grifo_celeste',
    stageIdx: 0,
    packLabel: '2 Morados + 1 Aleatorio · 5 PM',
  },
  // Zona 6: Templo del Grifo Dorado (Mazmorra con Jefe Dorado, 3 oleadas)
  {
    id: 'w2_griffin_dungeon',
    zoneId: 'map_griffins_dungeon',
    name: 'Mazmorra · Grifo Dorado',
    element: 'air',
    variant: 'griffin_gold_boss',
    isBoss: true,
    isDungeon: true,
    requiredLevel: 5,
    level: 8,
    x: 995,
    y: 380,
    dungeonId: 'mazmorra_grifo_dorado',
    stageIdx: 0,
    packLabel: '3 Oleadas · Jefe Dorado',
  },
  // Zona 7: Claro de Cristal (Unicornios Niv. 11–12)
  {
    id: 'w3_unicorn_crystal_a',
    zoneId: 'map_unicorns_crystal',
    name: 'Sapo y Lince',
    element: 'earth',
    variant: 'cabbage_frog',
    secondaryVariant: 'crystal_lynx',
    secondaryElement: 'fire',
    level: 11,
    x: 690,
    y: 540,
    dungeonId: 'claro_bestias_niv11',
    stageIdx: 0,
    packLabel: '1 Sapo + 1 Lince · Niv. 11',
  },
  {
    id: 'w3_unicorn_crystal_b',
    zoneId: 'map_unicorns_crystal',
    name: 'Cerdo y Conejo',
    element: 'air',
    variant: 'unicorn_pig',
    secondaryVariant: 'unicorn_bunny',
    secondaryElement: 'earth',
    level: 12,
    x: 1015,
    y: 430,
    dungeonId: 'claro_bestias_niv12',
    stageIdx: 0,
    packLabel: '1 Cerdo + 1 Conejo · Niv. 12',
  },
  // Zona 8: Sendero Lunar (Alce Místico Niv. 13)
  {
    id: 'w3_unicorn_lunar_a',
    zoneId: 'map_unicorns_lunar',
    name: 'Alce Místico',
    element: 'earth',
    variant: 'mystic_elk',
    level: 13,
    x: 660,
    y: 545,
    dungeonId: 'arboleda_alce_niv13',
    stageIdx: 0,
    packLabel: 'Alce + Sapo + Lince · Niv. 13',
  },
  {
    id: 'w3_unicorn_lunar_b',
    zoneId: 'map_unicorns_lunar',
    name: 'Alce Místico',
    element: 'earth',
    variant: 'mystic_elk',
    level: 13,
    x: 990,
    y: 405,
    dungeonId: 'arboleda_alce_niv13',
    stageIdx: 0,
    packLabel: 'Alce + Sapo + Lince · Niv. 13',
  },
  // Zona 9: Pradera Solar (Tigre Blanco Niv. 14)
  {
    id: 'w3_unicorn_solar_a',
    zoneId: 'map_unicorns_solar',
    name: 'Tigre Blanco',
    element: 'water',
    variant: 'white_tiger',
    level: 14,
    x: 685,
    y: 540,
    dungeonId: 'pradera_tigre_niv14',
    stageIdx: 0,
    packLabel: 'Tigre + Cerdo + Conejo · Niv. 14',
  },
  {
    id: 'w3_unicorn_solar_b',
    zoneId: 'map_unicorns_solar',
    name: 'Tigre de Ojos Azules',
    element: 'water',
    variant: 'white_tiger',
    level: 14,
    x: 1005,
    y: 425,
    dungeonId: 'pradera_tigre_niv14',
    stageIdx: 0,
    packLabel: 'Tigre + Cerdo + Conejo · Niv. 14',
  },
  // Zona 10: Mazmorra · Trono Celestial (2 Jefes: Unicornio Prismático y Thestral)
  {
    id: 'w3_unicorn_dungeon',
    zoneId: 'map_unicorns_dungeon',
    name: 'Mazmorra · Unicornio y Thestral',
    element: 'air',
    variant: 'unicorn_boss',
    isBoss: true,
    isDungeon: true,
    requiredLevel: 11,
    level: 15,
    x: 960,
    y: 430,
    dungeonId: 'mazmorra_unicornio_celestial',
    stageIdx: 0,
    packLabel: '3 Oleadas · 2 Jefes',
  },
  // Zona 11: Valle de las Sombras (Niv. 16–17)
  {
    id: 'w4_shadow_valley_a',
    zoneId: 'map_shadows_valley',
    name: 'Cuarteto Umbrío',
    element: 'air',
    variant: 'shadow_steed',
    secondaryVariant: 'shadow_drake',
    secondaryElement: 'fire',
    level: 16,
    x: 615,
    y: 485,
    dungeonId: 'valle_sombras_niv16',
    stageIdx: 0,
    packLabel: 'Corcel + Mastín + Cuervo + Dragón · Niv. 16',
  },
  {
    id: 'w4_shadow_valley_b',
    zoneId: 'map_shadows_valley',
    name: 'Mastín y Cuervo',
    element: 'earth',
    variant: 'shadow_hound',
    secondaryVariant: 'shadow_raven',
    secondaryElement: 'air',
    level: 17,
    x: 1005,
    y: 410,
    dungeonId: 'valle_sombras_niv17',
    stageIdx: 0,
    packLabel: 'Mastín + Corcel + Cuervo + Dragón · Niv. 17',
  },
  // Zona 12: Bosque del Eclipse (Niv. 18–19)
  {
    id: 'w4_shadow_forest_a',
    zoneId: 'map_shadows_forest',
    name: 'Bandada Espectral',
    element: 'air',
    variant: 'shadow_raven',
    secondaryVariant: 'shadow_steed',
    secondaryElement: 'water',
    level: 18,
    x: 625,
    y: 495,
    dungeonId: 'bosque_eclipse_niv18',
    stageIdx: 0,
    packLabel: 'Cuervo + Corcel + Mastín + Dragón · Niv. 18',
  },
  {
    id: 'w4_shadow_forest_b',
    zoneId: 'map_shadows_forest',
    name: 'Guardia Umbría',
    element: 'water',
    variant: 'shadow_steed',
    secondaryVariant: 'shadow_hound',
    secondaryElement: 'earth',
    level: 19,
    x: 995,
    y: 415,
    dungeonId: 'bosque_eclipse_niv19',
    stageIdx: 0,
    packLabel: 'Corcel + Mastín + Cuervo + Dragón · Niv. 19',
  },
  // Zona 13: Ciudadela del Eclipse (Mazmorra · Jefe Umbrion Niv. 20)
  {
    id: 'w4_shadow_dungeon',
    zoneId: 'map_shadows_citadel',
    name: 'Mazmorra · Ciudadela del Eclipse',
    element: 'air',
    variant: 'shadow_boss',
    isBoss: true,
    isDungeon: true,
    requiredLevel: 15,
    level: 20,
    x: 930,
    y: 425,
    dungeonId: 'mazmorra_sombras_eclipse',
    stageIdx: 0,
    packLabel: '3 Oleadas · Jefe Umbrion',
  },
  // Zona 14: Puertas del Cielo (2 mobs · Niv. 21–22)
  {
    id: 'w5_heaven_gates_a',
    zoneId: 'map_heaven_gates',
    name: 'Dragón de Luz Dorado',
    element: 'fire',
    variant: 'light_gold_dragon',
    level: 21,
    x: 615,
    y: 495,
    dungeonId: 'puertas_cielo_luz_niv21',
    stageIdx: 0,
    packLabel: 'Dragón Luz + Unicornio + Elemental + Sapo Luz · Niv. 21',
  },
  {
    id: 'w5_heaven_gates_b',
    zoneId: 'map_heaven_gates',
    name: 'Bestias de Luz',
    element: 'water',
    variant: 'crystal_lynx',
    secondaryVariant: 'unicorn_bunny',
    secondaryElement: 'air',
    level: 22,
    x: 1005,
    y: 415,
    dungeonId: 'puertas_cielo_luz_niv22',
    stageIdx: 0,
    packLabel: 'Lince + Sapo + Cerdo + Conejo (Modo Luz) · Niv. 22',
  },
  // Zona 15: Pasillos de Luz (Niv. 23–24)
  {
    id: 'w5_heaven_halls_a',
    zoneId: 'map_heaven_halls',
    name: 'Cazadores Solares',
    element: 'earth',
    variant: 'mystic_elk',
    secondaryVariant: 'white_tiger',
    secondaryElement: 'water',
    level: 23,
    x: 625,
    y: 495,
    dungeonId: 'pasillos_luz_niv23',
    stageIdx: 0,
    packLabel: 'Alce + Tigre + Grifo + Dragón (Modo Luz) · Niv. 23',
  },
  {
    id: 'w5_heaven_halls_b',
    zoneId: 'map_heaven_halls',
    name: 'Eclipse Redimido',
    element: 'air',
    variant: 'shadow_steed',
    secondaryVariant: 'light_unicorn',
    secondaryElement: 'air',
    level: 24,
    x: 995,
    y: 420,
    dungeonId: 'pasillos_luz_niv24',
    stageIdx: 0,
    packLabel: 'Corcel + Sabueso + Cuervo + Unicornio (Modo Luz) · Niv. 24',
  },
  // Zona 16: Santuario Celestial (Mazmorra · Elohim, Ser de Luz Niv. 25)
  {
    id: 'w5_heaven_dungeon',
    zoneId: 'map_heaven_sanctum',
    name: 'Mazmorra · Santuario de la Luz',
    element: 'fire',
    variant: 'light_deity_boss',
    isBoss: true,
    isDungeon: true,
    requiredLevel: 20,
    level: 25,
    x: 935,
    y: 430,
    dungeonId: 'mazmorra_cielo_luz',
    stageIdx: 0,
    packLabel: '5 Oleadas · 9 Héroes + Mobs + Elohim (Niv. 25)',
  },
];

const WORLD_W = 1600;
const WORLD_H = 900;
const WALK_SPEED = 360; // world units per second
const ENGAGE_DIST = 92;

interface WorldMapViewProps {
  progression: ProgressionState;
  zoneId: WorldZoneId;
  onZoneChange: (nextZone: WorldZoneId, entryPos: { x: number; y: number }) => void;
  playerPos: { x: number; y: number };
  onPlayerPosChange: (pos: { x: number; y: number }) => void;
  defeatedIds: string[];
  respawnAt?: Record<string, number>;
  nowMs?: number;
  onResetEncounters: () => void;
  onStartEncounter: (encounter: WorldEncounter) => void;
  onOpenShop: (defaultTier: 'dragon' | 'griffin' | 'unicorn' | 'darkness' | 'light') => void;
  onOpenInventory: () => void;
}

interface VisibleRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

function clampToZone(
  rawX: number,
  rawY: number,
  zone: WorldZoneMeta,
  vis?: VisibleRect
): { x: number; y: number } {
  const b = zone.bounds;
  let x = Math.max(b.minX, Math.min(b.maxX, rawX));
  let y = Math.max(b.minY, Math.min(b.maxY, rawY));
  const nx = (x - b.cx) / b.rx;
  const ny = (y - b.cy) / b.ry;
  const norm = nx * nx + ny * ny;
  if (norm > 1) {
    const s = 1 / Math.sqrt(norm);
    x = b.cx + nx * s * b.rx;
    y = b.cy + ny * s * b.ry;
  }
  if (vis && vis.width > 120 && vis.height > 160) {
    const padX = Math.min(54, vis.width * 0.1);
    const padTop = Math.min(92, vis.height * 0.15);
    const padBot = Math.min(82, vis.height * 0.14);
    const minX = vis.left + padX;
    const maxX = vis.right - padX;
    const minY = vis.top + padTop;
    const maxY = vis.bottom - padBot;
    if (minX <= maxX) x = Math.max(minX, Math.min(maxX, x));
    if (minY <= maxY) y = Math.max(minY, Math.min(maxY, y));
  }
  return { x, y };
}

export const WorldMapView: React.FC<WorldMapViewProps> = ({
  progression,
  zoneId,
  onZoneChange,
  playerPos,
  onPlayerPosChange,
  defeatedIds,
  respawnAt,
  nowMs,
  onResetEncounters,
  onStartEncounter,
  onOpenShop,
  onOpenInventory,
}) => {
  const zone = WORLD_ZONES[zoneId];
  const heroDef = getHeroDef(progression.selectedHeroId);
  const heroLevel = progression.heroes[progression.selectedHeroId]?.level ?? 1;
  const frameRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 1060, h: 610 });

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setFrameSize((prev) =>
          Math.abs(prev.w - r.width) < 1 && Math.abs(prev.h - r.height) < 1
            ? prev
            : { w: r.width, h: r.height }
        );
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const visibleRect = useMemo<VisibleRect>(() => {
    const worldAspect = WORLD_W / WORLD_H;
    const containerAspect = frameSize.w / Math.max(1, frameSize.h);
    let width = WORLD_W;
    let height = WORLD_H;
    if (containerAspect < worldAspect) {
      width = WORLD_H * containerAspect;
    } else {
      height = WORLD_W / containerAspect;
    }
    const left = (WORLD_W - width) / 2;
    const top = (WORLD_H - height) / 2;
    return { left, right: left + width, top, bottom: top + height, width, height };
  }, [frameSize]);

  const spriteScale = useMemo(
    () => Math.max(0.8, Math.min(1, visibleRect.width / 620)),
    [visibleRect.width]
  );
  const badgeScale = useMemo(
    () => Math.max(0.7, Math.min(1, visibleRect.width / 780)),
    [visibleRect.width]
  );

  const [pos, setPos] = useState<{ x: number; y: number }>(playerPos);
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [target, setTarget] = useState<{ x: number; y: number } | null>(null);
  const [pendingEncounterId, setPendingEncounterId] = useState<string | null>(null);
  const [hoveredEncId, setHoveredEncId] = useState<string | null>(null);
  const [ripple, setRipple] = useState<{ x: number; y: number; key: number } | null>(null);
  const [isWalking, setIsWalking] = useState(false);
  const [hasMovedOnce, setHasMovedOnce] = useState(false);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  const posRef = useRef(pos);
  const targetRef = useRef(target);
  const pendingEncRef = useRef<string | null>(pendingEncounterId);
  const lastStepSoundRef = useRef(0);
  const engagingRef = useRef(false);
  const engagingAtRef = useRef(0);
  const lockTimerRef = useRef<number | null>(null);
  const zoneRef = useRef(zone);
  const visibleRectRef = useRef(visibleRect);
  const placedEncountersRef = useRef<WorldEncounter[]>([]);
  const playerPosRef = useRef(playerPos);
  playerPosRef.current = playerPos;

  useEffect(() => { posRef.current = pos; }, [pos]);
  useEffect(() => { targetRef.current = target; }, [target]);
  useEffect(() => { pendingEncRef.current = pendingEncounterId; }, [pendingEncounterId]);
  useEffect(() => { zoneRef.current = zone; }, [zone]);
  useEffect(() => { visibleRectRef.current = visibleRect; }, [visibleRect]);

  // Reset position cleanly only when switching between maps (not on every position update)
  useEffect(() => {
    const startPos = clampToZone(
      playerPosRef.current.x,
      playerPosRef.current.y,
      zoneRef.current,
      visibleRectRef.current
    );
    engagingRef.current = false;
    engagingAtRef.current = 0;
    setPos(startPos);
    posRef.current = startPos;
    setTarget(null);
    targetRef.current = null;
    setPendingEncounterId(null);
    pendingEncRef.current = null;
    setHoveredEncId(null);
    setRipple(null);
    setIsWalking(false);
    setLockNotice(null);
  }, [zoneId]);

  // Safety: never allow walking to stay locked when returning from focus/tab switch
  useEffect(() => {
    const resetWalkLock = () => {
      engagingRef.current = false;
      engagingAtRef.current = 0;
    };
    window.addEventListener('focus', resetWalkLock);
    document.addEventListener('visibilitychange', resetWalkLock);
    return () => {
      window.removeEventListener('focus', resetWalkLock);
      document.removeEventListener('visibilitychange', resetWalkLock);
    };
  }, []);

  // Keep player hero inside visible frame when viewport resizes (e.g., mobile rotation)
  useEffect(() => {
    setPos((prev) => {
      const clamped = clampToZone(prev.x, prev.y, zoneRef.current, visibleRect);
      if (Math.abs(clamped.x - prev.x) < 0.5 && Math.abs(clamped.y - prev.y) < 0.5) {
        return prev;
      }
      posRef.current = clamped;
      return clamped;
    });
  }, [visibleRect]);

  const [hintVisible, setHintVisible] = useState(true);

  useEffect(() => {
    setHintVisible(true);
    const t = window.setTimeout(() => setHintVisible(false), 3000);
    return () => window.clearTimeout(t);
  }, [zoneId]);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  const defeatedSet = useMemo(() => new Set(defeatedIds), [defeatedIds]);
  const zoneEncounters = useMemo(
    () => WORLD1_ENCOUNTERS.filter((e) => e.zoneId === zoneId),
    [zoneId]
  );

  const rawShopPos = useMemo(
    () =>
      zone.id === 'map_heaven_sanctum'
        ? { x: 430, y: 545, tier: 'light' as const, label: 'TIENDA · Luz 16–25' }
        : zone.id === 'map_shadows_citadel'
          ? { x: 430, y: 545, tier: 'darkness' as const, label: 'TIENDA · Oscuridad 16–25' }
          : zone.id === 'map_unicorns_dungeon'
            ? { x: 430, y: 560, tier: 'unicorn' as const, label: 'TIENDA · Unicornios 11–15' }
            : zone.id === 'map_griffins_dungeon'
              ? { x: 330, y: 545, tier: 'griffin' as const, label: 'TIENDA · Grifos 6–10' }
              : zone.id === 'map_dungeon'
                ? { x: 350, y: 730, tier: 'dragon' as const, label: 'TIENDA · Dragones 1–5' }
                : null,
    [zone.id]
  );

  // Project encounters & shop stall strictly inside the visible frame on narrow/mobile screens,
  // while keeping exact authored painted-terrain coordinates on desktop / wide viewports.
  const { placedEncounters, placedShopPos } = useMemo(() => {
    type BoxItem = {
      id: string;
      x: number;
      y: number;
      padX: number;
      padTop: number;
      padBot: number;
    };

    const items: BoxItem[] = zoneEncounters.map((enc) => {
      const halfBadgeW = (enc.isDungeon ? 118 : 88) * badgeScale;
      const halfSpriteW = (enc.isBoss ? 70 : 48) * spriteScale;
      const padX = Math.min(
        visibleRect.width * 0.44,
        Math.max(halfBadgeW, halfSpriteW) + 18
      );
      const padTop = enc.isBoss ? Math.max(210, 146 * badgeScale + 82) : Math.max(190, 98 * badgeScale + 98);
      const padBot = enc.isBoss ? 118 : 112;
      return { id: enc.id, x: enc.x, y: enc.y, padX, padTop, padBot };
    });

    if (rawShopPos) {
      const halfBadgeW = 92 * badgeScale;
      const halfStallW = 58 * spriteScale;
      items.push({
        id: '__shop__',
        x: rawShopPos.x,
        y: rawShopPos.y,
        padX: Math.min(visibleRect.width * 0.44, Math.max(halfBadgeW, halfStallW) + 18),
        padTop: Math.max(190, 102 * badgeScale + 86),
        padBot: 138,
      });
    }

    const needsXRemap = items.some(
      (it) => it.x < visibleRect.left + it.padX || it.x > visibleRect.right - it.padX
    );
    const needsYRemap = items.some(
      (it) => it.y < visibleRect.top + it.padTop || it.y > visibleRect.bottom - it.padBot
    );

    const mapped = new Map<string, { x: number; y: number }>();

    if (needsXRemap && items.length > 0) {
      const minAuthX = Math.min(...items.map((it) => it.x));
      const maxAuthX = Math.max(...items.map((it) => it.x));
      const spanAuth = maxAuthX - minAuthX;
      const safeLeft = Math.max(...items.map((it) => visibleRect.left + it.padX));
      const safeRight = Math.min(...items.map((it) => visibleRect.right - it.padX));
      const targetLeft = Math.min(safeLeft, (visibleRect.left + visibleRect.right) / 2);
      const targetRight = Math.max(safeRight, targetLeft);
      const inset = spanAuth > 1 ? Math.min(18, (targetRight - targetLeft) * 0.06) : 0;

      for (const it of items) {
        const t = spanAuth > 1 ? (it.x - minAuthX) / spanAuth : 0.5;
        let nx = targetLeft + inset + t * Math.max(0, targetRight - targetLeft - inset * 2);
        nx = Math.max(visibleRect.left + it.padX, Math.min(visibleRect.right - it.padX, nx));
        mapped.set(it.id, { x: nx, y: it.y });
      }
    } else {
      for (const it of items) {
        mapped.set(it.id, { x: it.x, y: it.y });
      }
    }

    if (needsYRemap && items.length > 0) {
      const minAuthY = Math.min(...items.map((it) => it.y));
      const maxAuthY = Math.max(...items.map((it) => it.y));
      const spanAuthY = maxAuthY - minAuthY;
      const safeTop = Math.max(...items.map((it) => visibleRect.top + it.padTop));
      const safeBot = Math.min(...items.map((it) => visibleRect.bottom - it.padBot));

      for (const it of items) {
        const cur = mapped.get(it.id)!;
        const t = spanAuthY > 1 ? (it.y - minAuthY) / spanAuthY : 0.5;
        let ny = safeTop + t * Math.max(0, safeBot - safeTop);
        ny = Math.max(visibleRect.top + it.padTop, Math.min(visibleRect.bottom - it.padBot, ny));
        mapped.set(it.id, { x: cur.x, y: ny });
      }
    } else {
      for (const it of items) {
        const cur = mapped.get(it.id)!;
        const ny = Math.max(visibleRect.top + it.padTop, Math.min(visibleRect.bottom - it.padBot, cur.y));
        mapped.set(it.id, { x: cur.x, y: ny });
      }
    }

    // Extra clearance away from vertical-center side arrow buttons when viewport is narrow
    if (visibleRect.width < 1050) {
      for (const it of items) {
        const cur = mapped.get(it.id)!;
        let { x, y } = cur;
        const nearArrowY = Math.abs(y - (visibleRect.top + visibleRect.bottom) / 2) < 62;
        if (zone.rightZone && nearArrowY && x > visibleRect.right - it.padX - 38) {
          y = y < 450 ? Math.max(visibleRect.top + it.padTop, 365) : Math.min(visibleRect.bottom - it.padBot, 545);
        }
        if (zone.leftZone && nearArrowY && x < visibleRect.left + it.padX + 38) {
          y = y < 450 ? Math.max(visibleRect.top + it.padTop, 365) : Math.min(visibleRect.bottom - it.padBot, 545);
        }
        mapped.set(it.id, { x, y });
      }
    }

    // Prevent sprite/badge overlap when two entities get projected horizontally closer on narrow screens
    if (items.length === 2) {
      const a = items[0];
      const b = items[1];
      const pa = mapped.get(a.id)!;
      const pb = mapped.get(b.id)!;
      const dx = Math.abs(pa.x - pb.x);
      const dy = Math.abs(pa.y - pb.y);
      if (dx < 210 && dy < 175) {
        const upper = pa.y <= pb.y ? a : b;
        const lower = pa.y <= pb.y ? b : a;
        const pu = mapped.get(upper.id)!;
        const pl = mapped.get(lower.id)!;
        mapped.set(upper.id, {
          x: pu.x,
          y: Math.max(visibleRect.top + upper.padTop, Math.min(pu.y, 345)),
        });
        mapped.set(lower.id, {
          x: pl.x,
          y: Math.min(visibleRect.bottom - lower.padBot, Math.max(pl.y, 625)),
        });
      }
    }

    const nextEncounters = zoneEncounters.map((enc) => {
      const p = mapped.get(enc.id)!;
      return { ...enc, x: p.x, y: p.y };
    });

    const nextShop = rawShopPos
      ? { ...rawShopPos, ...mapped.get('__shop__')! }
      : null;

    return { placedEncounters: nextEncounters, placedShopPos: nextShop };
  }, [zoneEncounters, rawShopPos, visibleRect, spriteScale, badgeScale, zone.leftZone, zone.rightZone]);

  useEffect(() => {
    placedEncountersRef.current = placedEncounters;
  }, [placedEncounters]);

  const mobEncounters = WORLD1_ENCOUNTERS.filter((e) => !e.isDungeon);
  const mobsCleared = mobEncounters.filter((e) => defeatedSet.has(e.id)).length;
  const dungeonEncounters = WORLD1_ENCOUNTERS.filter((e) => e.isDungeon);
  const dungeonsCleared = dungeonEncounters.filter((e) => defeatedSet.has(e.id)).length;
  const remainingCount = WORLD1_ENCOUNTERS.filter((e) => !defeatedSet.has(e.id)).length;

  // Smooth continuous movement loop toward clicked/tapped point (or enemy pack)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = posRef.current;
      const tgt = targetRef.current;

      // Auto-release engagement lock if still on the map after 1s so walking never freezes
      if (engagingRef.current && engagingAtRef.current > 0 && now - engagingAtRef.current > 1000) {
        engagingRef.current = false;
        engagingAtRef.current = 0;
      }

      if (tgt && !engagingRef.current) {
        const dx = tgt.x - cur.x;
        const dy = tgt.y - cur.y;
        const dist = Math.hypot(dx, dy);
        const encId = pendingEncRef.current;
        const enc = encId ? placedEncountersRef.current.find((e) => e.id === encId) : null;

        if (enc && dist <= ENGAGE_DIST && !defeatedSet.has(enc.id)) {
          if (enc.requiredLevel && heroLevel < enc.requiredLevel) {
            setIsWalking(false);
            setTarget(null);
            setPendingEncounterId(null);
            onPlayerPosChange(cur);
            sfx.click();
            setLockNotice(
              `Necesitas Nivel ${enc.requiredLevel} para entrar a la Mazmorra (tu héroe es Nivel ${heroLevel}).`
            );
            if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
            lockTimerRef.current = window.setTimeout(() => setLockNotice(null), 3200);
          } else {
            engagingRef.current = true;
            engagingAtRef.current = now;
            setIsWalking(false);
            setTarget(null);
            setPendingEncounterId(null);
            onPlayerPosChange(cur);
            if (enc.isBoss) sfx.dragonRoar();
            else sfx.selectSpell();
            setTimeout(() => onStartEncounter(enc), 180);
            rafId = requestAnimationFrame(tick);
            return;
          }
        }

        if (dist <= 6) {
          const snapped = { x: tgt.x, y: tgt.y };
          posRef.current = snapped;
          setPos(snapped);
          onPlayerPosChange(snapped);
          setTarget(null);
          setIsWalking(false);
        } else {
          const step = Math.min(dist, WALK_SPEED * dt);
          const next = {
            x: cur.x + (dx / dist) * step,
            y: cur.y + (dy / dist) * step,
          };
          posRef.current = next;
          setPos(next);
          if (Math.abs(dx) > 1.5) setFacing(dx > 0 ? 'right' : 'left');
          setIsWalking(true);

          if (now - lastStepSoundRef.current > 290) {
            lastStepSoundRef.current = now;
            sfx.step();
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [defeatedSet, heroLevel, onPlayerPosChange, onStartEncounter]);

  // Optional keyboard WASD / Arrow movement alongside click/tap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (engagingRef.current) return;
      const step = 95;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dx = -step;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dx = step;
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dy = -step;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dy = step;
      else return;

      e.preventDefault();
      const clamped = clampToZone(
        posRef.current.x + dx,
        posRef.current.y + dy,
        zoneRef.current,
        visibleRectRef.current
      );
      setPendingEncounterId(null);
      setTarget(clamped);
      setHasMovedOnce(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toWorldCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const worldPt = pt.matrixTransform(ctm.inverse());
    return { x: worldPt.x, y: worldPt.y };
  };

  const handleGroundClick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (engagingRef.current) {
      if (performance.now() - engagingAtRef.current < 1000) return;
      engagingRef.current = false;
      engagingAtRef.current = 0;
    }
    const raw = toWorldCoords(e.clientX, e.clientY);
    if (!raw) return;

    const tappedEnc = placedEncounters.find(
      (enc) => !defeatedSet.has(enc.id) && Math.hypot(raw.x - enc.x, raw.y - (enc.y - 22)) <= 64
    );
    if (tappedEnc) {
      handleSelectEncounter(tappedEnc);
      return;
    }

    const dest = clampToZone(raw.x, raw.y, zone, visibleRect);
    setPendingEncounterId(null);
    setTarget(dest);
    setHasMovedOnce(true);
    setRipple({ x: dest.x, y: dest.y, key: Date.now() });
  };

  const handleSelectEncounter = (enc: WorldEncounter) => {
    if (engagingRef.current || defeatedSet.has(enc.id)) return;
    setHasMovedOnce(true);

    if (enc.requiredLevel && heroLevel < enc.requiredLevel) {
      sfx.click();
      setLockNotice(
        `Necesitas Nivel ${enc.requiredLevel} para entrar a la Mazmorra (tu héroe es Nivel ${heroLevel}).`
      );
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = window.setTimeout(() => setLockNotice(null), 3200);
      return;
    }

    setLockNotice(null);
    setPendingEncounterId(enc.id);
    setTarget({ x: enc.x, y: enc.y });
    setRipple({ x: enc.x, y: enc.y, key: Date.now() });

    const dist = Math.hypot(enc.x - posRef.current.x, enc.y - posRef.current.y);
    if (dist <= ENGAGE_DIST) {
      engagingRef.current = true;
      engagingAtRef.current = performance.now();
      setIsWalking(false);
      setTarget(null);
      setPendingEncounterId(null);
      if (enc.isBoss) sfx.dragonRoar();
      else sfx.selectSpell();
      setTimeout(() => onStartEncounter(enc), 160);
    }
  };

  const handleChangeMap = (targetZone: { id: WorldZoneId; entryPos: { x: number; y: number } }) => {
    if (engagingRef.current) return;
    sfx.click();
    onZoneChange(targetZone.id, targetZone.entryPos);
  };

  // Depth-sort hero + active dragons in this zone
  const renderOrder = useMemo(() => {
    type Item =
      | { kind: 'hero'; y: number; key: string }
      | { kind: 'enemy'; y: number; enc: WorldEncounter; key: string };

    const items: Item[] = [{ kind: 'hero', y: pos.y, key: 'hero' }];
    for (const enc of placedEncounters) {
      items.push({ kind: 'enemy', y: enc.y, enc, key: enc.id });
    }
    return items.sort((a, b) => a.y - b.y);
  }, [pos.y, placedEncounters]);

  const activeTargetLine = target && Math.hypot(target.x - pos.x, target.y - pos.y) > 12;

  const shopPos = placedShopPos;

  const isVolcanicZone =
    zone.id === 'map_west' || zone.id === 'map_east' || zone.id === 'map_dungeon';
  const isTransitionZone = zone.id === 'map_griffins_west';
  const isHeavenZone =
    zone.id === 'map_heaven_gates' ||
    zone.id === 'map_heaven_halls' ||
    zone.id === 'map_heaven_sanctum';

  return (
    <div
      className={`relative w-full h-[calc(100vh-2.75rem)] flex items-center justify-center p-2 sm:p-3 overflow-hidden select-none ${
        isHeavenZone
          ? 'bg-gradient-to-b from-[#fef9c3]/45 via-[#e0f2fe]/35 to-[#fde68a]/35'
          : isVolcanicZone
            ? 'bg-[#1a0805]/75'
            : isTransitionZone
              ? 'bg-gradient-to-r from-[#3b120b]/80 via-[#6b3410]/70 to-[#123349]/75'
              : 'bg-[#123349]/65'
      }`}
    >
      <div
        ref={frameRef}
        className={`relative w-full max-w-[1060px] h-full max-h-[610px] rounded-2xl overflow-hidden border-[3px] shadow-[0_12px_32px_rgba(0,0,0,0.58)] ${
          isHeavenZone
            ? 'border-[#f59e0b] bg-[#fef9c3]'
            : isVolcanicZone
              ? 'border-[#5c2312] bg-[#1c0905]'
              : isTransitionZone
                ? 'border-[#5c361e] bg-[#2a1d14]'
                : 'border-[#2c1d13] bg-[#1e5f87]'
        }`}
      >
      {/* Framed compact interactive open-world canvas */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
        preserveAspectRatio="xMidYMid slice"
        onPointerDown={handleGroundClick}
        className="w-full h-full cursor-pointer touch-none"
        role="img"
        aria-label={`Mundo 1: ${zone.name}`}
      >
        <image
          key={zone.id}
          href={zone.image}
          x="0"
          y="0"
          width={WORLD_W}
          height={WORLD_H}
          preserveAspectRatio="xMidYMid slice"
        />

        {/* Subtle dashed walk path preview while moving */}
        {activeTargetLine && target && (
          <g pointerEvents="none">
            <line
              x1={pos.x}
              y1={pos.y}
              x2={target.x}
              y2={target.y}
              stroke={pendingEncounterId ? '#fde047' : '#ffffff'}
              strokeWidth="4"
              strokeDasharray="10 9"
              strokeLinecap="round"
              opacity="0.72"
              className="animate-dash-arc"
            />
          </g>
        )}

        {/* Click/tap destination ripple */}
        {ripple && (
          <g key={ripple.key} transform={`translate(${ripple.x}, ${ripple.y})`} pointerEvents="none">
            <ellipse
              cx="0"
              cy="0"
              rx="28"
              ry="13"
              fill="none"
              stroke={pendingEncounterId ? '#fde047' : '#6ee7b7'}
              strokeWidth="4"
              className="animate-ring-expand"
            />
            <circle cx="0" cy="0" r="5" fill={pendingEncounterId ? '#fde047' : '#ecfdf5'} opacity="0.9" />
          </g>
        )}

        {/* Ground rings & cleared markers for this zone's encounters */}
        {placedEncounters.map((enc) => {
          const cleared = defeatedSet.has(enc.id);
          const isHov = hoveredEncId === enc.id || pendingEncounterId === enc.id;
          const elColor = enc.isDungeon ? '#a855f7' : ELEMENT_META[enc.element].color;
          if (cleared) {
            const targetAt = respawnAt?.[enc.id];
            const secsLeft =
              !enc.isDungeon && targetAt && targetAt > 0
                ? Math.max(0, Math.ceil((targetAt - (nowMs ?? Date.now())) / 1000))
                : null;
            return (
              <g key={`clr-${enc.id}`} transform={`translate(${enc.x}, ${enc.y})`} pointerEvents="none" opacity="0.9">
                <ellipse
                  cx="0"
                  cy="0"
                  rx={enc.isDungeon ? 48 : secsLeft !== null ? 46 : 34}
                  ry={enc.isDungeon ? 20 : secsLeft !== null ? 18 : 15}
                  fill={secsLeft !== null ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.24)'}
                  stroke={secsLeft !== null ? '#fcd34d' : '#6ee7b7'}
                  strokeWidth="2.5"
                  strokeDasharray="6 5"
                />
                <text
                  x="0"
                  y={secsLeft !== null ? -2 : 4}
                  textAnchor="middle"
                  fontSize={secsLeft !== null ? 11.5 : 13}
                  fontWeight="900"
                  fill={secsLeft !== null ? '#fef3c7' : '#ecfdf5'}
                  stroke={secsLeft !== null ? '#78350f' : '#064e3b'}
                  strokeWidth="3.5"
                  paintOrder="stroke"
                >
                  {enc.isDungeon ? 'COMPLETADA' : 'VENCIDO'}
                </text>
                {secsLeft !== null && (
                  <text
                    x="0"
                    y="12"
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="800"
                    fill="#fde047"
                    stroke="#451a03"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    Reaparece {secsLeft}s
                  </text>
                )}
              </g>
            );
          }
          return (
            <g key={`ring-${enc.id}`} transform={`translate(${enc.x}, ${enc.y})`} pointerEvents="none">
              <ellipse
                cx="0"
                cy="2"
                rx={enc.isDungeon ? 64 : 42}
                ry={enc.isDungeon ? 28 : 18}
                fill={elColor}
                fillOpacity={isHov ? 0.42 : enc.isDungeon ? 0.26 : 0.16}
                stroke={isHov ? '#fde047' : elColor}
                strokeWidth={isHov ? 4 : enc.isDungeon ? 3.2 : 2.2}
                className={isHov || enc.isDungeon ? 'animate-portal-pulse' : ''}
              />
              {enc.isDungeon && (
                <ellipse
                  cx="0"
                  cy="2"
                  rx="44"
                  ry="19"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="2.4"
                  strokeDasharray="8 6"
                  className="animate-dash-arc"
                />
              )}
            </g>
          );
        })}

        {/* Depth-sorted hero & zone dragons */}
        {renderOrder.map((item) => {
          if (item.kind === 'hero') {
            return (
              <g key="world-hero" transform={`translate(${pos.x}, ${pos.y})`} pointerEvents="none">
                <ellipse cx="0" cy="4" rx="22" ry="9.5" fill="rgba(15, 23, 20, 0.42)" />
                <g transform="scale(1.08)">
                  <g className={isWalking ? 'animate-hop-arc' : ''}>
                    <HeroSprite archetype={heroDef.archetype} facing={facing} isActive={true} />
                  </g>
                </g>
                <text
                  x="0"
                  y="-76"
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="900"
                  fill="#fffaf0"
                  stroke="#1c120d"
                  strokeWidth="4"
                  paintOrder="stroke"
                >
                  {heroDef.name} · Niv. {heroLevel}
                </text>
              </g>
            );
          }

          const enc = item.enc;
          if (defeatedSet.has(enc.id)) return null;
          const isHov = hoveredEncId === enc.id || pendingEncounterId === enc.id;
          const isLocked = Boolean(enc.requiredLevel && heroLevel < enc.requiredLevel);
          const elMeta = ELEMENT_META[enc.element];
          const dragonFacing = pos.x > enc.x ? 'right' : 'left';

          return (
            <g
              key={enc.id}
              transform={`translate(${enc.x}, ${enc.y})`}
              onPointerEnter={() => setHoveredEncId(enc.id)}
              onPointerLeave={() => setHoveredEncId(null)}
              onPointerDown={(e) => {
                e.stopPropagation();
                handleSelectEncounter(enc);
              }}
              className={isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}
              opacity={isLocked ? 0.86 : 1}
            >
              <ellipse
                cx="0"
                cy="4"
                rx={(enc.isBoss ? 44 : enc.secondaryVariant ? 46 : 25) * spriteScale}
                ry={(enc.isBoss ? 18 : enc.secondaryVariant ? 13 : 10) * spriteScale}
                fill="rgba(18,12,8,0.48)"
              />
              {enc.secondaryVariant ? (
                <g
                  transform={`scale(${(isHov ? 1.12 : 1.0) * spriteScale})`}
                  style={{
                    transition: 'transform 160ms ease',
                    filter: zone.id.startsWith('map_heaven_')
                      ? 'brightness(1.16) saturate(0.82) drop-shadow(0 0 8px rgba(254,240,138,0.88))'
                      : undefined,
                  }}
                >
                  <g transform="translate(-24, 2)">
                    <DragonSprite
                      variant={enc.variant}
                      element={enc.element}
                      facing={dragonFacing}
                    />
                  </g>
                  <g transform="translate(24, -2)">
                    <DragonSprite
                      variant={enc.secondaryVariant}
                      element={enc.secondaryElement ?? enc.element}
                      facing={dragonFacing}
                    />
                  </g>
                </g>
              ) : (
                <g
                  transform={`scale(${(isHov ? 1.14 : enc.isBoss ? 1.08 : 1.02) * spriteScale})`}
                  style={{
                    transition: 'transform 160ms ease',
                    filter: zone.id.startsWith('map_heaven_')
                      ? 'brightness(1.14) saturate(0.88) drop-shadow(0 0 10px rgba(254,240,138,0.9))'
                      : undefined,
                  }}
                >
                  <DragonSprite
                    variant={enc.variant}
                    element={enc.element}
                    facing={dragonFacing}
                    isBoss={enc.isBoss}
                  />
                </g>
              )}

              {/* Floating compact encounter / Mazmorra badge */}
              <g transform={`translate(0, ${(enc.isBoss ? -126 : -78) * spriteScale}) scale(${badgeScale})`} pointerEvents="none">
                <rect
                  x={enc.isDungeon ? -128 : isHov ? -88 : -76}
                  y="-18"
                  width={enc.isDungeon ? 256 : isHov ? 176 : 152}
                  height={enc.isDungeon || isHov ? 28 : 22}
                  rx="8"
                  fill={enc.isDungeon ? (isLocked ? '#1f2937' : '#2e1065') : '#1f1713'}
                  fillOpacity="0.94"
                  stroke={isLocked ? '#94a3b8' : isHov ? '#fde047' : enc.isDungeon ? '#c084fc' : elMeta.color}
                  strokeWidth={isHov || enc.isDungeon ? 2.6 : 1.8}
                />
                <text
                  x="0"
                  y={enc.isDungeon || isHov ? 1 : -1}
                  textAnchor="middle"
                  fontSize={enc.isDungeon || isHov ? 12.2 : 11.2}
                  fontWeight="800"
                  fill={isLocked ? '#cbd5e1' : enc.isDungeon ? '#fef08a' : isHov ? '#fef08a' : '#fffaf0'}
                >
                  {enc.isDungeon
                    ? isLocked
                      ? `Bloqueada · Requiere Niv. ${enc.requiredLevel}`
                      : isHov
                        ? enc.dungeonId === 'mazmorra_cielo_luz'
                          ? 'Entrar Mazmorra · 5 Oleadas'
                          : 'Entrar Mazmorra · 3 Oleadas'
                        : enc.variant === 'griffin_gold_boss'
                          ? 'MAZMORRA · Grifo Dorado'
                          : enc.variant === 'unicorn_boss'
                            ? 'MAZMORRA · Unicornio y Thestral'
                            : zone.id === 'map_heaven_sanctum' || enc.variant === 'light_deity_boss' || enc.variant === 'light_seraph_boss'
                              ? 'MAZMORRA · Elohim, Ser de Luz'
                              : enc.variant === 'shadow_boss'
                                ? 'MAZMORRA · Umbrion del Eclipse'
                                : 'MAZMORRA · Jefe Aetherion'
                    : isHov
                      ? `Pelear · ${enc.name} (Niv. ${enc.level})`
                      : `${enc.name} · Niv. ${enc.level}`}
                </text>
              </g>
            </g>
          );
        })}

        {/* Interactive Shop Stall inside Dungeon maps */}
        {shopPos && (
          <g
            transform={`translate(${shopPos.x}, ${shopPos.y})`}
            onPointerDown={(e) => {
              e.stopPropagation();
              sfx.click();
              onOpenShop(shopPos.tier);
            }}
            className="cursor-pointer"
          >
            <g transform={`scale(${spriteScale})`}>
              <ellipse
                cx="0"
                cy="14"
                rx="64"
                ry="24"
                fill="rgba(245, 158, 11, 0.24)"
                stroke="#fde047"
                strokeWidth="2.6"
                strokeDasharray="8 5"
                className="animate-portal-pulse"
              />
              {/* Wooden guild stall */}
              <rect x="-42" y="-36" width="84" height="46" rx="6" fill="#5c3a21" stroke="#23140b" strokeWidth="3" />
              <rect x="-34" y="-22" width="68" height="22" rx="4" fill="#2b190d" />
              {/* Counter shelf with glowing potions/gear */}
              <rect x="-46" y="-2" width="92" height="12" rx="4" fill="#92400e" stroke="#23140b" strokeWidth="2.5" />
              <circle cx="-22" cy="-8" r="6" fill="#38bdf8" stroke="#082f49" strokeWidth="1.6" />
              <circle cx="0" cy="-9" r="7" fill="#fde047" stroke="#78350f" strokeWidth="1.6" />
              <circle cx="22" cy="-8" r="6" fill="#c084fc" stroke="#3b0764" strokeWidth="1.6" />
              {/* Striped awning roof */}
              <polygon points="-54,-34 0,-68 54,-34" fill="#b45309" stroke="#23140b" strokeWidth="3" strokeLinejoin="round" />
              <polygon points="-32,-34 0,-68 32,-34" fill="#fbbf24" opacity="0.9" />
              <rect x="-52" y="-36" width="104" height="10" rx="4" fill="#991b1b" stroke="#23140b" strokeWidth="2.4" />
            </g>
            {/* Floating badge */}
            <g transform={`translate(0, ${-86 * spriteScale}) scale(${badgeScale})`} pointerEvents="none">
              <rect x="-92" y="-14" width="184" height="26" rx="8" fill="#451a03" fillOpacity="0.94" stroke="#fde047" strokeWidth="2.4" />
              <text x="0" y="3" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fef08a">
                {shopPos.label}
              </text>
            </g>
          </g>
        )}
      </svg>

      {/* Compact icon-only directional map transition arrows */}
      {zone.rightZone && (
        <button
          type="button"
          onClick={() => handleChangeMap(zone.rightZone!)}
          className="btn-tactile absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-[#f59e0b]/92 hover:bg-[#fbbf24] text-[#241608] border-2 border-[#3c2b1f] shadow-[0_3px_10px_rgba(0,0,0,0.4)] flex items-center justify-center cursor-pointer"
          title={`Ir a ${zone.rightZone.label}`}
          aria-label={`Ir a ${zone.rightZone.label}`}
        >
          <ArrowRight className="w-5 h-5 stroke-[2.8]" />
        </button>
      )}

      {zone.leftZone && (
        <button
          type="button"
          onClick={() => handleChangeMap(zone.leftZone!)}
          className="btn-tactile absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-[#f59e0b]/92 hover:bg-[#fbbf24] text-[#241608] border-2 border-[#3c2b1f] shadow-[0_3px_10px_rgba(0,0,0,0.4)] flex items-center justify-center cursor-pointer"
          title={`Volver a ${zone.leftZone.label}`}
          aria-label={`Volver a ${zone.leftZone.label}`}
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.8]" />
        </button>
      )}

      {zone.downZone && (
        <button
          type="button"
          onClick={() => handleChangeMap(zone.downZone!)}
          className="btn-tactile absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 w-10 h-10 rounded-full bg-[#a855f7]/92 hover:bg-[#c084fc] text-white border-2 border-[#2e1065] shadow-[0_3px_10px_rgba(0,0,0,0.45)] flex items-center justify-center cursor-pointer"
          title={
            heroLevel < 5 && (zone.downZone.id === 'map_dungeon' || zone.downZone.id === 'map_griffins_dungeon')
              ? `${zone.downZone.label} (Requiere Niv. 5)`
              : zone.downZone.label
          }
          aria-label={`Bajar a ${zone.downZone.label}`}
        >
          <ArrowDown className="w-5 h-5 stroke-[2.8]" />
        </button>
      )}

      {zone.upZone && (
        <button
          type="button"
          onClick={() => handleChangeMap(zone.upZone!)}
          className="btn-tactile absolute top-2.5 left-1/2 -translate-x-1/2 z-30 w-10 h-10 rounded-full bg-[#f59e0b]/92 hover:bg-[#fbbf24] text-[#241608] border-2 border-[#3c2b1f] shadow-[0_3px_10px_rgba(0,0,0,0.4)] flex items-center justify-center cursor-pointer"
          title={`Subir a ${zone.upZone.label}`}
          aria-label={`Subir a ${zone.upZone.label}`}
        >
          <ArrowUp className="w-5 h-5 stroke-[2.8]" />
        </button>
      )}

      {/* Compact top-left zone & counters bar */}
      <div className="pointer-events-auto absolute top-2 left-2 z-20 panel-wood rounded-xl px-2.5 py-1.5 text-[#fbf4e4] flex items-center gap-2">
        <div>
          <div className="text-[9.5px] font-bold text-[#fde047] leading-tight">
            {zone.indexLabel}
          </div>
          <div className="font-display text-xs sm:text-sm font-bold leading-tight">
            {zone.name}
          </div>
        </div>
        <div className="pl-2 border-l border-white/15 flex items-center gap-2 text-[10.5px] font-extrabold tabular-nums">
          <span className="inline-flex items-center gap-1 text-[#fca5a5]">
            <Swords className="w-3 h-3 text-[#f87171]" />
            {mobsCleared}/{mobEncounters.length}
          </span>
          <span className="inline-flex items-center gap-1 text-[#d8b4fe]">
            Maz. {dungeonsCleared}/{dungeonEncounters.length}
          </span>
        </div>
        {shopPos && (
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onOpenShop(shopPos.tier);
            }}
            className="ml-0.5 px-2 py-1 rounded-lg bg-[#d97706] hover:bg-[#f59e0b] text-white text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer border border-[#fde047]/60"
          >
            <ShoppingBag className="w-3 h-3" />
            Tienda
          </button>
        )}
        {defeatedIds.length > 0 && (
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onResetEncounters();
            }}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#fde68a] cursor-pointer"
            title="Reaparecer dragones y mazmorra"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Lock notice when tapping the dungeon before Level 5 */}
      {lockNotice && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-40 animate-fade-in-scale">
          <div className="pointer-events-none panel-wood rounded-2xl px-5 py-2.5 text-sm font-bold text-[#fef08a] border-2 border-[#f59e0b] shadow-xl whitespace-nowrap">
            {lockNotice}
          </div>
        </div>
      )}

      {/* Bottom-left in-map Inventory button */}
      <button
        type="button"
        onClick={() => {
          sfx.click();
          onOpenInventory();
        }}
        className="btn-tactile absolute bottom-2.5 left-2.5 z-30 px-3.5 py-2 rounded-xl bg-[#2a1d14]/94 hover:bg-[#3b291c] text-[#fef08a] border-2 border-[#f59e0b] shadow-[0_3px_10px_rgba(0,0,0,0.45)] flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
        aria-label="Abrir inventario"
      >
        <Backpack className="w-4 h-4 text-[#fde047]" />
        <span>Inventario</span>
      </button>

      {/* Bottom-right animated Duo character button */}
      {(() => {
        const duoOn = isDuoActive(progression) && Boolean(progression.secondHeroId);
        const secondDef = duoOn && progression.secondHeroId ? getHeroDef(progression.secondHeroId) : null;
        return (
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onOpenInventory();
            }}
            className={`btn-tactile absolute bottom-2.5 right-2.5 z-30 rounded-2xl border-2 shadow-[0_4px_14px_rgba(0,0,0,0.5)] cursor-pointer overflow-visible flex items-end justify-center transition-colors ${
              duoOn
                ? 'w-[104px] h-[74px] bg-[#14532d]/90 hover:bg-[#166534]/95 border-[#4ade80]'
                : 'w-[68px] h-[70px] bg-[#2a1d14]/90 hover:bg-[#3b291c]/95 border-[#f59e0b]/70'
            }`}
            title={
              duoOn && secondDef
                ? `Equipo Dúo: ${heroDef.name} + ${secondDef.name}`
                : `Desbloquea el Equipo Dúo en Nivel ${DUO_REQUIRED_LEVEL}`
            }
            aria-label={
              duoOn && secondDef
                ? `Abrir equipo dúo: ${heroDef.name} y ${secondDef.name}`
                : `Abrir equipo dúo (requiere nivel ${DUO_REQUIRED_LEVEL})`
            }
          >
            {duoOn && secondDef ? (
              <svg
                viewBox="-60 -74 120 88"
                className="w-full h-full overflow-visible pointer-events-none"
                aria-hidden="true"
              >
                <ellipse cx="-24" cy="4" rx="18" ry="6.5" fill="rgba(5, 25, 14, 0.55)" />
                <ellipse cx="24" cy="4" rx="18" ry="6.5" fill="rgba(5, 25, 14, 0.55)" />
                <g transform="translate(-24, 1) scale(0.84)">
                  <HeroSprite archetype={heroDef.archetype} facing="right" isActive />
                </g>
                <g transform="translate(24, 1) scale(0.84)">
                  <HeroSprite archetype={secondDef.archetype} facing="left" isActive />
                </g>
              </svg>
            ) : (
              <>
                <svg
                  viewBox="-36 -74 72 88"
                  className="w-full h-full overflow-visible pointer-events-none"
                  aria-hidden="true"
                >
                  <ellipse cx="0" cy="4" rx="18" ry="6.5" fill="rgba(12, 8, 5, 0.55)" />
                  <g transform="translate(0, 1) scale(0.86)">
                    <HeroSprite archetype={heroDef.archetype} facing="right" isActive />
                  </g>
                </svg>
                <span className="pointer-events-none absolute -top-2 -left-2 px-1.5 py-0.5 rounded-lg bg-[#241608] border border-[#f59e0b] text-[#fde047] text-[9px] font-extrabold inline-flex items-center gap-0.5 shadow">
                  <Lock className="w-2.5 h-2.5" />
                  N.{DUO_REQUIRED_LEVEL}
                </span>
              </>
            )}
          </button>
        );
      })()}

      {/* Subtle bottom hint (hidden when Down arrow occupies bottom-center) */}
      {!zone.downZone && (
        <div
          aria-hidden={!hintVisible || (hasMovedOnce && remainingCount > 0)}
          className={`hidden sm:block pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 transition-opacity duration-500 ${
            !hintVisible || (hasMovedOnce && remainingCount > 0) ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="pointer-events-none panel-wood rounded-xl px-3.5 py-1.5 text-[11px] font-bold text-[#fff8e6] flex items-center gap-2 whitespace-nowrap shadow-lg">
            {remainingCount === 0
              ? '¡Todos los combates completados! Reinicia para pelear de nuevo.'
              : zone.id === 'map_west'
                ? 'Toca el suelo para caminar · Usa → para ir a los dragones Niv. 3–4'
                : zone.id === 'map_griffins_west'
                  ? 'Grifos Azules y Rojos (5 PM) · Usa → para Verdes y Morados'
                  : zone.id === 'map_griffins_dungeon'
                    ? 'Toca la Tienda o la Mazmorra de Aurelios'
                    : zone.id === 'map_unicorns_crystal'
                      ? 'Unicornios de Cristal (Niv. 11–12) · Usa → para Sendero Lunar'
                      : zone.id === 'map_unicorns_lunar'
                        ? 'Unicornios Lunares (Niv. 12–13) · Usa → para Pradera Solar'
                        : zone.id === 'map_unicorns_solar'
                          ? 'Unicornios Solares (Niv. 14) · Usa → para la Mazmorra de los 2 Jefes'
                          : zone.id === 'map_unicorns_dungeon'
                            ? 'Toca la Tienda, la Mazmorra o usa ↑ para entrar al Valle de las Sombras'
                            : zone.id === 'map_shadows_valley'
                              ? 'Valle de las Sombras (Niv. 16–17) · Usa ↑ para Bosque del Eclipse'
                              : zone.id === 'map_shadows_forest'
                                ? 'Bosque del Eclipse (Niv. 18–19) · Usa ↑ para la Ciudadela del Eclipse'
                                : zone.id === 'map_shadows_citadel'
                                  ? 'Toca la Tienda, la Mazmorra o usa ↑ para subir a las Puertas del Cielo'
                                  : zone.id === 'map_heaven_gates'
                                    ? 'Puertas del Cielo (Niv. 21–22) · Usa ↑ para los Pasillos de Luz'
                                    : zone.id === 'map_heaven_halls'
                                      ? 'Pasillos de Luz (Niv. 23–24) · Usa ↑ para el Santuario Celestial'
                                      : zone.id === 'map_heaven_sanctum'
                                        ? 'Toca la Tienda o la Mazmorra · 9 Héroes, Mobs de Luz y Elohim (Niv. 25)'
                                        : 'Toca la Tienda o la Mazmorra de Aetherion'}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
