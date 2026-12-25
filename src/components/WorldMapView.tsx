import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Backpack, RotateCcw, ShoppingBag, Swords } from 'lucide-react';
import { ELEMENT_META, GAME_ASSETS } from '../game/assets';
import { getHeroDef } from '../game/data';
import { sfx } from '../game/sound';
import { DragonVariant, ElementType, ProgressionState } from '../game/types';
import { DragonSprite, HeroSprite } from './UnitSprites';

export type WorldZoneId =
  | 'map_west'
  | 'map_east'
  | 'map_dungeon'
  | 'map_griffins_west'
  | 'map_griffins_east'
  | 'map_griffins_dungeon';

export interface WorldEncounter {
  id: string;
  zoneId: WorldZoneId;
  name: string;
  element: ElementType;
  variant: DragonVariant;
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
    indexLabel: 'Zona 1/6',
    name: 'Pradera del Alba',
    subtitle: 'Dragones Niv. 1–2',
    image: GAME_ASSETS.world1Map,
    rightZone: {
      id: 'map_east',
      label: 'Ruinas (Niv. 3–4)',
      entryPos: { x: 465, y: 585 },
    },
    bounds: { minX: 200, maxX: 1390, minY: 155, maxY: 770, cx: 805, cy: 485, rx: 640, ry: 335 },
  },
  map_east: {
    id: 'map_east',
    indexLabel: 'Zona 2/6',
    name: 'Ruinas de la Tempestad',
    subtitle: 'Dragones Niv. 3–4',
    image: GAME_ASSETS.world1EastMap,
    leftZone: {
      id: 'map_west',
      label: 'Pradera del Alba',
      entryPos: { x: 1185, y: 505 },
    },
    downZone: {
      id: 'map_dungeon',
      label: 'Mazmorra del Jefe',
      entryPos: { x: 645, y: 495 },
    },
    bounds: { minX: 290, maxX: 1360, minY: 195, maxY: 750, cx: 810, cy: 490, rx: 560, ry: 300 },
  },
  map_dungeon: {
    id: 'map_dungeon',
    indexLabel: 'Zona 3/6',
    name: 'Cima del Archidragón',
    subtitle: 'Mazmorra · Niv. 5+',
    image: GAME_ASSETS.world1DungeonMap,
    upZone: {
      id: 'map_east',
      label: 'Ruinas de la Tempestad',
      entryPos: { x: 830, y: 590 },
    },
    downZone: {
      id: 'map_griffins_west',
      label: 'Valle de los Grifos',
      entryPos: { x: 790, y: 520 },
    },
    bounds: { minX: 340, maxX: 1290, minY: 230, maxY: 710, cx: 805, cy: 475, rx: 490, ry: 270 },
  },
  map_griffins_west: {
    id: 'map_griffins_west',
    indexLabel: 'Zona 4/6',
    name: 'Valle de los Grifos',
    subtitle: 'Grifos · 5 PM',
    image: GAME_ASSETS.griffinsValleyMap,
    upZone: {
      id: 'map_dungeon',
      label: 'Cima del Archidragón',
      entryPos: { x: 645, y: 520 },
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
    indexLabel: 'Zona 5/6',
    name: 'Santuario Celeste',
    subtitle: 'Grifos · 5 PM',
    image: GAME_ASSETS.griffinsSkyMap,
    leftZone: {
      id: 'map_griffins_west',
      label: 'Valle de los Grifos',
      entryPos: { x: 1120, y: 500 },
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
    indexLabel: 'Zona 6/6',
    name: 'Templo del Grifo Dorado',
    subtitle: 'Mazmorra · Jefe Dorado',
    image: GAME_ASSETS.griffinsGoldDungeonMap,
    upZone: {
      id: 'map_griffins_east',
      label: 'Santuario Celeste',
      entryPos: { x: 800, y: 545 },
    },
    bounds: { minX: 360, maxX: 1240, minY: 235, maxY: 705, cx: 800, cy: 475, rx: 455, ry: 255 },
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
    x: 415,
    y: 625,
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
    x: 645,
    y: 275,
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
    x: 565,
    y: 395,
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
    x: 1125,
    y: 315,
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
  // Zona 4: Valle de los Grifos (2 mobs: 2 azules & 2 rojos, 5 PM)
  {
    id: 'w2_griffin_blue',
    zoneId: 'map_griffins_west',
    name: 'Grifos Azules',
    element: 'water',
    variant: 'griffin_blue',
    level: 6,
    x: 515,
    y: 350,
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
    x: 1095,
    y: 605,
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
  onOpenShop: (defaultTier: 'dragon' | 'griffin') => void;
  onOpenInventory: () => void;
}

function clampToZone(rawX: number, rawY: number, zone: WorldZoneMeta): { x: number; y: number } {
  const b = zone.bounds;
  const x = Math.max(b.minX, Math.min(b.maxX, rawX));
  const y = Math.max(b.minY, Math.min(b.maxY, rawY));
  const nx = (x - b.cx) / b.rx;
  const ny = (y - b.cy) / b.ry;
  const norm = nx * nx + ny * ny;
  if (norm <= 1) return { x, y };
  const s = 1 / Math.sqrt(norm);
  return { x: b.cx + nx * s * b.rx, y: b.cy + ny * s * b.ry };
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
  const svgRef = useRef<SVGSVGElement | null>(null);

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
  const lockTimerRef = useRef<number | null>(null);
  const zoneRef = useRef(zone);
  const playerPosRef = useRef(playerPos);
  playerPosRef.current = playerPos;

  useEffect(() => { posRef.current = pos; }, [pos]);
  useEffect(() => { targetRef.current = target; }, [target]);
  useEffect(() => { pendingEncRef.current = pendingEncounterId; }, [pendingEncounterId]);
  useEffect(() => { zoneRef.current = zone; }, [zone]);

  // Reset position cleanly only when switching between maps (not on every position update)
  useEffect(() => {
    const startPos = playerPosRef.current;
    engagingRef.current = false;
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

      if (tgt && !engagingRef.current) {
        const dx = tgt.x - cur.x;
        const dy = tgt.y - cur.y;
        const dist = Math.hypot(dx, dy);
        const encId = pendingEncRef.current;
        const enc = encId ? WORLD1_ENCOUNTERS.find((e) => e.id === encId && e.zoneId === zoneRef.current.id) : null;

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
            setIsWalking(false);
            setTarget(null);
            onPlayerPosChange(cur);
            if (enc.isBoss) sfx.dragonRoar();
            else sfx.selectSpell();
            setTimeout(() => onStartEncounter(enc), 180);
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
      const clamped = clampToZone(posRef.current.x + dx, posRef.current.y + dy, zoneRef.current);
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
    if (engagingRef.current) return;
    const raw = toWorldCoords(e.clientX, e.clientY);
    if (!raw) return;

    const tappedEnc = zoneEncounters.find(
      (enc) => !defeatedSet.has(enc.id) && Math.hypot(raw.x - enc.x, raw.y - (enc.y - 22)) <= 64
    );
    if (tappedEnc) {
      handleSelectEncounter(tappedEnc);
      return;
    }

    const dest = clampToZone(raw.x, raw.y, zone);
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
      setIsWalking(false);
      setTarget(null);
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
    for (const enc of zoneEncounters) {
      items.push({ kind: 'enemy', y: enc.y, enc, key: enc.id });
    }
    return items.sort((a, b) => a.y - b.y);
  }, [pos.y, zoneEncounters]);

  const activeTargetLine = target && Math.hypot(target.x - pos.x, target.y - pos.y) > 12;

  const shopPos =
    zone.id === 'map_griffins_dungeon'
      ? { x: 330, y: 545, tier: 'griffin' as const, label: 'TIENDA · Grifos 6–10' }
      : zone.id === 'map_dungeon'
        ? { x: 310, y: 550, tier: 'dragon' as const, label: 'TIENDA · Dragones 1–5' }
        : null;

  return (
    <div className="relative w-full h-[calc(100vh-2.75rem)] flex items-center justify-center p-2 sm:p-3 overflow-hidden bg-[#123349]/65 select-none">
      <div className="relative w-full max-w-[1060px] h-full max-h-[610px] rounded-2xl overflow-hidden border-[3px] border-[#2c1d13] shadow-[0_12px_32px_rgba(0,0,0,0.48)] bg-[#1e5f87]">
      {/* Framed compact interactive open-world painted canvas */}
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
        {zoneEncounters.map((enc) => {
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
              <ellipse cx="0" cy="4" rx={enc.isBoss ? 44 : 25} ry={enc.isBoss ? 18 : 10} fill="rgba(18,12,8,0.48)" />
              <g transform={`scale(${isHov ? 1.14 : enc.isBoss ? 1.08 : 1.02})`} style={{ transition: 'transform 160ms ease' }}>
                <DragonSprite
                  variant={enc.variant}
                  element={enc.element}
                  facing={dragonFacing}
                  isBoss={enc.isBoss}
                />
              </g>

              {/* Floating compact encounter / Mazmorra badge */}
              <g transform={`translate(0, ${enc.isBoss ? -126 : -78})`} pointerEvents="none">
                <rect
                  x={enc.isDungeon ? -118 : isHov ? -88 : -76}
                  y="-18"
                  width={enc.isDungeon ? 236 : isHov ? 176 : 152}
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
                        ? 'Entrar Mazmorra · 3 Oleadas'
                        : enc.variant === 'griffin_gold_boss'
                          ? 'MAZMORRA · Grifo Dorado'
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
            {/* Floating badge */}
            <g transform="translate(0, -86)" pointerEvents="none">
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

      {/* Subtle bottom hint (hidden when Down arrow occupies bottom-center) */}
      {!zone.downZone && (
        <div
          aria-hidden={!hintVisible || (hasMovedOnce && remainingCount > 0)}
          className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 transition-opacity duration-500 ${
            !hintVisible || (hasMovedOnce && remainingCount > 0) ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="pointer-events-none panel-wood rounded-xl px-3.5 py-1.5 text-[11px] font-bold text-[#fff8e6] flex items-center gap-2 whitespace-nowrap shadow-lg">
            {remainingCount === 0
              ? '¡Todos los dragones, grifos y mazmorras completados! Reinicia para pelear de nuevo.'
              : zone.id === 'map_west'
                ? 'Toca el suelo para caminar · Usa → para ir a los dragones Niv. 3–4'
                : zone.id === 'map_griffins_west'
                  ? 'Grifos Azules y Rojos (5 PM) · Usa → para Verdes y Morados'
                  : zone.id === 'map_griffins_dungeon'
                    ? 'Toca la Tienda o la Mazmorra de Aurelios'
                    : 'Toca la Tienda o la Mazmorra de Aetherion'}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
