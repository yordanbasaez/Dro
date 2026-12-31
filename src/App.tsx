import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Coins,
  Footprints,
  Heart,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { HeroSkillPreviewModal } from './components/HeroSkillPreviewModal';
import { InventoryModal } from './components/InventoryModal';
import { IsometricBoard } from './components/IsometricBoard';
import { ShopModal } from './components/ShopModal';
import { SpellGlyph } from './components/SpellIcons';
import { ElementIcon } from './components/UnitSprites';
import { VictoryCelebration } from './components/VictoryCelebration';
import { WorldEncounter, WorldMapView, WorldZoneId } from './components/WorldMapView';
import { ELEMENT_META, GAME_ASSETS, UNICORN_BOSS_PHASES } from './game/assets';
import { BEAST_HOUND_DEF, CURSED_SHROOM_DEF, DARKNESS_BOSS_DROP_IDS, DARKNESS_GEAR_DROP_IDS, DRAGON_BOSS_DROP_IDS, DRAGON_GEAR_DROP_IDS, DUNGEONS, getDungeonById, getHeroDef, getRelicById, GIANT_MUSHROOM_DEF, GRID_COLS, GRID_ROWS, HEROES, KRAKEN_TENTACLE_DEF, LIGHT_BOSS_DROP_IDS, LIGHT_GEAR_DROP_IDS, LIVING_SHROOM_DEF, MONSTER_SHARK_DEF, MORWEN_MUSHROOM_FORM_SPELLS, RELICS, REVIVED_ENEMY_SPELLS, SHADOW_CLONE_DEF, SPARTAN_BONUS_LEAP_SPELL, sumEquipmentStats, TORIN_BEAST_FORM_SPELLS, TYMABOT_DEF, UNICORN_BOSS_DROP_IDS, UNICORN_GEAR_DROP_IDS, WAR_SHIP_DEF } from './game/data';
import { setSoundMuted, sfx } from './game/sound';
import { DUO_REQUIRED_LEVEL, getActivePartyHeroIds, goldCostForNextLevel, isDuoActive, loadProgression, saveProgression, xpForNextLevel } from './game/storage';
import {
  bombAt,
  buildMapObstacleOptions,
  buildMapPrepFormations,
  chooseDragonAction,
  computeBombGlyphs,
  computeDamage,
  computeReachableTiles,
  computeSmokeTiles,
  computeSpellTargetTiles,
  computeWindBouncePath,
  evaluateTimingShot,
  findNearestFreeTile,
  getActivePortals,
  getAoeTiles,
  getGreatWallTiles,
  getShotgunBlastTiles,
  getWavePushTiles,
  inBounds,
  isObstacle,
  isTileInSmoke,
  isWindDodgedTile,
  manhattan,
  neighbors4,
  portalAt,
  posKey,
  PREP_FORMATIONS,
  resolveBombPushPull,
  resolvePortalTarget,
  resolvePushPull,
  unitAt,
  wallAt,
  WIND_MAX_BONUS_PM_PER_TURN,
} from './game/tactics';
import {
  ActiveVfx,
  BattlePhase,
  Bomb,
  CombatLogEntry,
  DungeonDefinition,
  EquipmentSlot,
  FloatingPopup,
  GameScreen,
  GridPos,
  InfestedZone,
  ObstacleLayout,
  Portal,
  PrepFormation,
  ProgressionState,
  Relic,
  ShurikenMark,
  SmokeZone,
  SpartanWall,
  Spell,
  StatusEffect,
  TideMarker,
  TimingShotState,
  TimingZone,
  Unit,
  VfxKind,
} from './game/types';

let uidCounter = 1;
const nextId = (prefix: string) => `${prefix}_${uidCounter++}`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function applyBombElementDebuff(statuses: StatusEffect[], element?: 'fire' | 'water' | 'earth' | 'air'): StatusEffect[] {
  if (element === 'earth') {
    const idx = statuses.findIndex((s) => s.type === 'root');
    if (idx >= 0) {
      const copy = [...statuses];
      copy[idx] = { type: 'root', turns: Math.max(copy[idx].turns, 2), value: copy[idx].value + 1 };
      return copy;
    }
    return [...statuses, { type: 'root', turns: 2, value: 1 }];
  }
  if (element === 'water') {
    const idx = statuses.findIndex((s) => s.type === 'pa_loss');
    if (idx >= 0) {
      const copy = [...statuses];
      copy[idx] = { type: 'pa_loss', turns: Math.max(copy[idx].turns, 2), value: copy[idx].value + 1 };
      return copy;
    }
    return [...statuses, { type: 'pa_loss', turns: 2, value: 1 }];
  }
  return statuses;
}

function applyGlyphWeaken(statuses: StatusEffect[], element?: 'fire' | 'water' | 'earth' | 'air'): StatusEffect[] {
  const withEl = applyBombElementDebuff(statuses, element);
  const idx = withEl.findIndex((s) => s.type === 'frost');
  const next: StatusEffect = { type: 'frost', turns: 2, value: 15 };
  if (idx >= 0) {
    if (withEl[idx].value > 15) return withEl;
    const copy = [...withEl];
    copy[idx] = next;
    return copy;
  }
  return [...withEl, next];
}

function applyCabbageWeaken(statuses: StatusEffect[]): { next: StatusEffect[]; appliedVal: number } {
  const idx = statuses.findIndex((s) => s.type === 'frost');
  if (idx === -1) {
    return {
      next: [...statuses, { type: 'frost', turns: 2, value: 10 }],
      appliedVal: 10,
    };
  }
  const curVal = statuses[idx].value;
  // First hit: -10%. Second+ hit: -15% cap for 2 turns (never downgrade higher debuffs).
  const appliedVal = curVal < 15 ? 15 : curVal;
  const copy = [...statuses];
  copy[idx] = { type: 'frost', turns: 2, value: appliedVal };
  return { next: copy, appliedVal };
}

function applyPigVulnerable(statuses: StatusEffect[]): StatusEffect[] {
  const idx = statuses.findIndex((s) => s.type === 'vulnerable');
  if (idx === -1) {
    return [...statuses, { type: 'vulnerable', turns: 2, value: 10 }];
  }
  const curVal = statuses[idx].value;
  const copy = [...statuses];
  copy[idx] = { type: 'vulnerable', turns: 2, value: Math.max(curVal, 10) };
  return copy;
}

function applyEnemyShieldAndHpDamage(
  target: Unit,
  rawDmg: number,
  ignoresShield: boolean
): { shieldAbsorb: number; hpDamage: number; nextShield: number; nextHp: number; spartanShieldHit: boolean } {
  if (ignoresShield || target.shield <= 0) {
    const nextHp = Math.max(0, target.hp - rawDmg);
    return { shieldAbsorb: 0, hpDamage: rawDmg, nextShield: target.shield, nextHp, spartanShieldHit: false };
  }
  if (target.archetype === 'spartan') {
    // Enemies deal +125% more damage (2.25x) to Leonidas's shield
    const shieldHit = Math.round(rawDmg * 2.25);
    const shieldAbsorb = Math.min(target.shield, shieldHit);
    const fractionAbsorbed = Math.min(1, target.shield / Math.max(1, shieldHit));
    const hpDamage = Math.round(rawDmg * (1 - fractionAbsorbed));
    return {
      shieldAbsorb,
      hpDamage,
      nextShield: target.shield - shieldAbsorb,
      nextHp: Math.max(0, target.hp - hpDamage),
      spartanShieldHit: true,
    };
  }
  const shieldAbsorb = Math.min(target.shield, rawDmg);
  const hpDamage = rawDmg - shieldAbsorb;
  return {
    shieldAbsorb,
    hpDamage,
    nextShield: target.shield - shieldAbsorb,
    nextHp: Math.max(0, target.hp - hpDamage),
    spartanShieldHit: false,
  };
}

function buildHeroUnits(progression: ProgressionState, spawns: GridPos[]): Unit[] {
  const partyIds = getActivePartyHeroIds(progression);
  return partyIds.map((heroId, idx) => {
    const def = getHeroDef(heroId);
    const p = progression.heroes[def.id];
    const eqBonus = sumEquipmentStats(p?.equipment);
    // Solo hero boost kept consistent across both heroes when playing Duo (Level 14+ each)
    const rawHp = def.baseHp + ((p?.level ?? 1) - 1) * def.hpPerLevel + eqBonus.bonusHp;
    const maxHp = Math.round(rawHp * 1.35);
    const maxPa = def.basePa + 1 + eqBonus.bonusPa;
    const maxPm = def.basePm + eqBonus.bonusPm;
    const atk = def.baseAtk + ((p?.level ?? 1) - 1) * def.atkPerLevel + eqBonus.bonusAtk;
    const shield = eqBonus.bonusShield + 25;
    const spawn =
      partyIds.length === 1
        ? spawns[1] ?? spawns[0] ?? { x: 1, y: 3 }
        : spawns[idx] ?? { x: 1, y: 3 + idx };

    return {
      id: def.id,
      name: def.name,
      title: def.title,
      team: 'player',
      archetype: def.archetype,
      element:
        def.archetype === 'rogue' || def.archetype === 'elemental_mage' || def.archetype === 'blood_dancer'
          ? 'fire'
          : def.archetype === 'portal_mage' || def.archetype === 'ninja_assassin' || def.archetype === 'reaction_mage' || def.archetype === 'wind_monk'
            ? 'air'
            : 'earth',
      pos: { ...spawn },
      facing: 'right',
      hp: maxHp,
      maxHp,
      shield,
      pa: maxPa,
      maxPa,
      pm: maxPm,
      maxPm,
      atk,
      equipBonusAtk: eqBonus.bonusAtk,
      pushDmg: eqBonus.bonusPushDmg,
      level: p.level,
      portrait: def.portrait,
      statuses: [],
      cooldowns: {},
      spellStacks: {},
      alive: true,
      ...(def.archetype === 'gunslinger'
        ? { coltMode: 'diablo' as const, shotgunAmmo: 0, shotgunUnlocked: false }
        : {}),
    };
  });
}

const NORMAL_GRIFFIN_POOL: Array<{
  variant: 'griffin_blue' | 'griffin_red' | 'griffin_green' | 'griffin_sky';
  name: string;
  title: string;
  element: Unit['element'];
  hp: number;
  atk: number;
  pm: number;
}> = [
  { variant: 'griffin_blue', name: 'Grifo Azul', title: 'Grifo de Agua', element: 'water', hp: 215, atk: 38, pm: 5 },
  { variant: 'griffin_red', name: 'Grifo Rojo', title: 'Grifo de Fuego', element: 'fire', hp: 225, atk: 42, pm: 5 },
  { variant: 'griffin_green', name: 'Grifo Verde', title: 'Grifo de Tierra', element: 'earth', hp: 245, atk: 44, pm: 3 },
  { variant: 'griffin_sky', name: 'Grifo Morado', title: 'Grifo de Aire', element: 'air', hp: 235, atk: 46, pm: 5 },
];

const EXTRA_GRIFFIN_SPAWNS: Record<string, GridPos> = {
  nido_grifo_azul: { x: 9, y: 4 },
  nido_grifo_rojo: { x: 10, y: 4 },
  nido_grifo_verde: { x: 10, y: 4 },
  nido_grifo_celeste: { x: 10, y: 4 },
};

function buildEnemyUnits(dungeon: DungeonDefinition, stageIdx: number): Unit[] {
  const stage = dungeon.stages[stageIdx];
  const baseEnemies: Unit[] = stage.enemies.map((e, idx) => {
    const isGriffin = e.variant.startsWith('griffin_');
    const level =
      dungeon.id === 'mazmorra_unicornio_celestial'
        ? 15
        : dungeon.id === 'mazmorra_cielo_luz'
          ? e.isBoss
            ? 25
            : 24
          : dungeon.recommendedLevel + (e.isBoss ? 1 : 0);
    const enemyLvMult =
      level >= 16 && level <= 25 ? 3.5 : level >= 6 && level <= 15 ? 2.2 : 1;
    const scaledHp = Math.round(e.hp * 2.8 * (isGriffin ? 1.3 : 1) * enemyLvMult);
    return {
      id: `enemy_${stageIdx}_${idx}_${e.variant}`,
      name: e.name,
      title: e.title,
      team: 'enemy',
      dragonVariant: e.variant,
      isLightMode: e.isLightMode,
      lightHeroArchetype: e.lightHeroArchetype,
      isBoss: e.isBoss,
      element: e.element,
      pos: { ...e.pos },
      facing: 'left',
      hp: scaledHp,
      maxHp: scaledHp,
      shield: e.isBoss ? 25 : 0,
      pa: 6,
      maxPa: 6,
      pm: e.pm,
      maxPm: e.pm,
      atk: Math.round(e.atk * 0.85 * (isGriffin ? 1.1 : 1) * enemyLvMult),
      level,
      portrait: e.portrait ?? (e.isBoss ? dungeon.bossPortrait : undefined),
      statuses: e.variant === 'griffin_gold_boss' ? [{ type: 'invulnerable', turns: 99, value: 1 }] : [],
      cooldowns: (e.variant === 'griffin_gold_boss' ? { gold_invuln: 3 } : {}) as Record<string, number>,
      unicornPhaseIndex: e.variant === 'unicorn_boss' ? -1 : undefined,
      unicornGoldMode: false,
      alive: true,
    };
  });

  // Normal Griffin encounters: 2 of the entered color + 1 random other normal griffin (never golden boss)
  if (dungeon.id.startsWith('nido_grifo_') && stage.enemies.length > 0) {
    const primaryVariant = stage.enemies[0].variant;
    const candidates = NORMAL_GRIFFIN_POOL.filter((g) => g.variant !== primaryVariant);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const extraPos = EXTRA_GRIFFIN_SPAWNS[dungeon.id] ?? { x: 10, y: 4 };
    if (chosen) {
      const extraLevel = dungeon.recommendedLevel;
      const extraLvMult =
        extraLevel >= 16 && extraLevel <= 25
          ? 3.5
          : extraLevel >= 6 && extraLevel <= 15
            ? 2.2
            : 1;
      const extraHp = Math.round(chosen.hp * 2.8 * 1.3 * extraLvMult);
      baseEnemies.push({
        id: `enemy_${stageIdx}_2_${chosen.variant}`,
        name: chosen.name,
        title: chosen.title,
        team: 'enemy',
        dragonVariant: chosen.variant,
        isBoss: false,
        element: chosen.element,
        pos: { ...extraPos },
        facing: 'left',
        hp: extraHp,
        maxHp: extraHp,
        shield: 0,
        pa: 6,
        maxPa: 6,
        pm: chosen.pm,
        maxPm: chosen.pm,
        atk: Math.round(chosen.atk * 0.85 * 1.1 * extraLvMult),
        level: extraLevel,
        portrait: undefined,
        statuses: [],
        cooldowns: {},
        alive: true,
      });
    }
  }

  return baseEnemies;
}

interface RewardDropEntry {
  name: string;
  label: string;
  slot?: EquipmentSlot;
  element?: Relic['element'];
  theme?: Relic['theme'];
}

interface HeroXpProgressEntry {
  heroId: string;
  name: string;
  portrait: string;
  accent: string;
  levelBefore: number;
  levelAfter: number;
  xpBefore: number;
  xpAfter: number;
  neededAfter: number;
  xpEarned: number;
  leveledUp: boolean;
}

interface RewardSummary {
  gold: number;
  totalGold: number;
  xp: number;
  relicName: string | null;
  relicDrop: RewardDropEntry | null;
  drops: RewardDropEntry[];
  levelUps: string[];
  heroXpProgress: HeroXpProgressEntry[];
  dungeonName: string;
}

export default function App() {
  const [progression, setProgression] = useState<ProgressionState>(() => {
    const loaded = loadProgression();
    setSoundMuted(loaded.muted);
    return loaded;
  });

  const [screen, setScreen] = useState<GameScreen>('title');
  const [activeDungeonId, setActiveDungeonId] = useState<string>(DUNGEONS[0].id);
  const [stageIdx, setStageIdx] = useState<number>(0);

  const [units, setUnits] = useState<Unit[]>([]);
  const [turnOrder, setTurnOrder] = useState<string[]>([]);
  const [turnCursor, setTurnCursor] = useState<number>(0);
  const [round, setRound] = useState<number>(1);
  const [portals, setPortals] = useState<Portal[]>([]);
  const [bombs, setBombs] = useState<Bomb[]>([]);
  const [spartanWalls, setSpartanWalls] = useState<SpartanWall[]>([]);
  const [smokeZone, setSmokeZone] = useState<SmokeZone | null>(null);
  const [infestedZones, setInfestedZones] = useState<InfestedZone[]>([]);
  const [tideMarkers, setTideMarkers] = useState<TideMarker[]>([]);
  const [shurikenMark, setShurikenMark] = useState<ShurikenMark | null>(null);
  const [carrots, setCarrots] = useState<GridPos[]>([]);
  const [phase, setPhase] = useState<BattlePhase>('player_turn');
  const [selectedSpellId, setSelectedSpellId] = useState<string | null>(null);
  const [hoveredSpellId, setHoveredSpellId] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState<GridPos | null>(null);
  const [pendingCastPos, setPendingCastPos] = useState<GridPos | null>(null);
  const [inspectedUnitId, setInspectedUnitId] = useState<string | null>(null);
  const [timingShot, setTimingShot] = useState<TimingShotState | null>(null);
  const portraitHoldTimerRef = useRef<number | null>(null);
  const portraitHoldFiredRef = useRef(false);

  const clearPortraitHold = useCallback(() => {
    if (portraitHoldTimerRef.current !== null) {
      window.clearTimeout(portraitHoldTimerRef.current);
      portraitHoldTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearPortraitHold(), [clearPortraitHold]);

  useEffect(() => {
    setPendingCastPos(null);
  }, [selectedSpellId, phase, screen]);

  useEffect(() => {
    if (screen !== 'battle') setInspectedUnitId(null);
  }, [screen]);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [vfxList, setVfxList] = useState<ActiveVfx[]>([]);
  const [shaking, setShaking] = useState<boolean>(false);
  const [heavyShaking, setHeavyShaking] = useState<boolean>(false);
  const [combatLog, setCombatLog] = useState<CombatLogEntry[]>([]);
  const [showLog, setShowLog] = useState<boolean>(false);
  const [rewardSummary, setRewardSummary] = useState<RewardSummary | null>(null);
  const [defeatGoldEarned, setDefeatGoldEarned] = useState<number>(0);
  const defeatRewardGrantedRef = useRef<boolean>(false);
  const [selectedPrepId, setSelectedPrepId] = useState<number>(1);
  const [mapPrepFormations, setMapPrepFormations] = useState<PrepFormation[]>(PREP_FORMATIONS);
  const [mapObstacleOptions, setMapObstacleOptions] = useState<ObstacleLayout[]>([]);
  const [activeObstacleLayout, setActiveObstacleLayout] = useState<ObstacleLayout>({
    id: 'pilares',
    code: 'A',
    label: 'A · Pilares',
    shortLabel: 'Pilares',
    obstacles: [],
  });

  // Open-world Mundo 1 state (defeated dragons respawn 40s after combat ends)
  const [worldZoneId, setWorldZoneId] = useState<WorldZoneId>('map_west');
  const [worldPlayerPos, setWorldPlayerPos] = useState<{ x: number; y: number }>({ x: 755, y: 485 });
  const [worldRespawnAt, setWorldRespawnAt] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeWorldEncounter, setActiveWorldEncounter] = useState<WorldEncounter | null>(null);
  const [shopTier, setShopTier] = useState<'dragon' | 'griffin' | 'unicorn' | 'darkness' | 'light' | null>(null);
  const [inventoryOpen, setInventoryOpen] = useState<boolean>(false);
  const [previewHeroId, setPreviewHeroId] = useState<string | null>(null);
  const heroHoldTimerRef = useRef<number | null>(null);
  const heroHoldFiredRef = useRef<boolean>(false);

  const worldDefeatedIds = useMemo(
    () =>
      Object.entries(worldRespawnAt)
        .filter(([, at]) => at === -1 || at > nowMs)
        .map(([id]) => id),
    [worldRespawnAt, nowMs]
  );

  useEffect(() => {
    const hasTimed = Object.values(worldRespawnAt).some((at) => at > 0);
    if (!hasTimed) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setWorldRespawnAt((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [k, at] of Object.entries(prev)) {
          if (at === -1 || at > now) {
            next[k] = at;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [worldRespawnAt]);

  const unitsRef = useRef<Unit[]>(units);
  const portalsRef = useRef<Portal[]>(portals);
  const bombsRef = useRef<Bomb[]>(bombs);
  const spartanWallsRef = useRef<SpartanWall[]>(spartanWalls);
  const smokeZoneRef = useRef<SmokeZone | null>(smokeZone);
  const infestedZonesRef = useRef<InfestedZone[]>(infestedZones);
  const tideMarkersRef = useRef<TideMarker[]>(tideMarkers);
  const lastDeadUnitRef = useRef<Unit | null>(null);
  const prevAliveUnitsRef = useRef<Map<string, Unit>>(new Map());
  const carrotsRef = useRef<GridPos[]>(carrots);
  const shurikenMarkRef = useRef<ShurikenMark | null>(shurikenMark);
  const turnOrderRef = useRef<string[]>(turnOrder);
  const turnCursorRef = useRef<number>(turnCursor);
  const roundRef = useRef<number>(round);
  const phaseRef = useRef<BattlePhase>(phase);
  const battleTokenRef = useRef<number>(0);
  const timingShotRef = useRef<TimingShotState | null>(timingShot);
  const timingValueRef = useRef<number>(0);
  const activeWorldEncounterRef = useRef<WorldEncounter | null>(activeWorldEncounter);
  const progressionRef = useRef<ProgressionState>(progression);
  const stageIdxRef = useRef<number>(stageIdx);
  const prevObstacleIdsRef = useRef<string[] | null>(null);
  const prevFormationKeysRef = useRef<string[] | null>(null);
  const mapPrepFormationsRef = useRef<PrepFormation[]>(PREP_FORMATIONS);
  const mapObstacleOptionsRef = useRef<ObstacleLayout[]>([]);
  const activeObstaclesRef = useRef<GridPos[]>([]);

  useEffect(() => { unitsRef.current = units; }, [units]);
  useEffect(() => { portalsRef.current = portals; }, [portals]);
  useEffect(() => { bombsRef.current = bombs; }, [bombs]);
  useEffect(() => { spartanWallsRef.current = spartanWalls; }, [spartanWalls]);
  useEffect(() => { smokeZoneRef.current = smokeZone; }, [smokeZone]);
  useEffect(() => { infestedZonesRef.current = infestedZones; }, [infestedZones]);
  useEffect(() => { tideMarkersRef.current = tideMarkers; }, [tideMarkers]);
  useEffect(() => {
    const prev = prevAliveUnitsRef.current;
    const currentAlive = new Map<string, Unit>();
    for (const u of units) {
      if (u.alive && !u.isSummon) {
        currentAlive.set(u.id, u);
      } else if (!u.alive && !u.isSummon && prev.has(u.id)) {
        lastDeadUnitRef.current = { ...(prev.get(u.id) as Unit) };
      }
    }
    prevAliveUnitsRef.current = currentAlive;
  }, [units]);
  useEffect(() => { carrotsRef.current = carrots; }, [carrots]);
  useEffect(() => { shurikenMarkRef.current = shurikenMark; }, [shurikenMark]);
  useEffect(() => { turnOrderRef.current = turnOrder; }, [turnOrder]);
  useEffect(() => { turnCursorRef.current = turnCursor; }, [turnCursor]);
  useEffect(() => { roundRef.current = round; }, [round]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { timingShotRef.current = timingShot; }, [timingShot]);
  useEffect(() => { activeWorldEncounterRef.current = activeWorldEncounter; }, [activeWorldEncounter]);
  useEffect(() => { stageIdxRef.current = stageIdx; }, [stageIdx]);
  useEffect(() => { mapPrepFormationsRef.current = mapPrepFormations; }, [mapPrepFormations]);
  useEffect(() => { mapObstacleOptionsRef.current = mapObstacleOptions; }, [mapObstacleOptions]);

  useEffect(() => {
    progressionRef.current = progression;
    saveProgression(progression);
    setSoundMuted(progression.muted);
  }, [progression]);

  const dungeon = getDungeonById(activeDungeonId);

  useEffect(() => {
    if (phase !== 'defeat' || defeatRewardGrantedRef.current) return;
    defeatRewardGrantedRef.current = true;
    const worldEnc = activeWorldEncounterRef.current;
    const rewardScale = worldEnc ? (worldEnc.isBoss ? 1 : 0.7) : 1;
    const goldEarned = Math.max(1, Math.round(dungeon.goldReward * rewardScale * 0.5));
    const prev = progressionRef.current;
    const nextProgression: ProgressionState = { ...prev, gold: prev.gold + goldEarned };
    progressionRef.current = nextProgression;
    setProgression(nextProgression);
    setDefeatGoldEarned(goldEarned);
  }, [phase, dungeon]);
  const stage = dungeon.stages[stageIdx] ?? dungeon.stages[0];
  const obstacleOptions = mapObstacleOptions;
  const obstacles = useMemo(
    () => (activeObstacleLayout.obstacles.length > 0 ? activeObstacleLayout.obstacles : stage.obstacles),
    [activeObstacleLayout.obstacles, stage.obstacles]
  );
  useEffect(() => {
    activeObstaclesRef.current = obstacles;
  }, [obstacles]);
  const combinedObstacles = useMemo(
    () => [...obstacles, ...spartanWalls.map((w) => w.pos)],
    [obstacles, spartanWalls]
  );

  const activeUnitId = turnOrder[turnCursor] ?? null;
  const activeUnit = units.find((u) => u.id === activeUnitId && u.alive) ?? null;
  const activeHeroDef = useMemo(() => {
    if (!activeUnit || activeUnit.team !== 'player') return null;
    if (activeUnit.isSummon) {
      if (activeUnit.archetype === 'shadow_clone') {
        const owner = units.find((u) => u.id === activeUnit.ownerId);
        const ownerDef = getHeroDef(owner?.id ?? 'akane');
        const copiedSpell =
          ownerDef.spells.find((sp) => sp.id === owner?.lastSpellId && !sp.summonCloneAction && Boolean(sp.baseDamage)) ??
          ownerDef.spells.find((sp) => sp.id === 'corte_sombrio') ??
          SHADOW_CLONE_DEF.spells[0];
        return {
          ...SHADOW_CLONE_DEF,
          spells: [
            {
              ...copiedSpell,
              id: 'clon_eco',
              name: `Eco: ${copiedSpell.name}`,
              paCost: 2,
              cooldown: undefined,
              maxCastsPerTurn: undefined,
              maxCastsPerTarget: undefined,
              cloneCopyAction: true,
              appliesBleedMark: true,
              shortTag: '50% · +2 gotas',
              description: `Copia ${copiedSpell.name} (última habilidad de ${owner?.name ?? 'Akane'}) al 50% de daño y siempre añade +2 marcas de sangrado.`,
            },
            SHADOW_CLONE_DEF.spells[1],
          ],
        };
      }
      if (activeUnit.archetype === 'spore_living_shroom') {
        const growth = Math.min(5, activeUnit.fungalGrowth ?? 0);
        return {
          ...LIVING_SHROOM_DEF,
          spells: MORWEN_MUSHROOM_FORM_SPELLS.map((sp) =>
            sp.mushroomBurstAction
              ? {
                  ...sp,
                  shortTag: `r3 · ${65 + growth * 40} + ${20 + growth * 14}/t`,
                  description: `Estalla esparciendo veneno en radio 3. Inflige ${65 + growth * 40} de daño y veneno de ${20 + growth * 14}/turno (3t) gracias a +${growth} crecimiento.`,
                }
              : sp
          ),
        };
      }
      if (activeUnit.archetype === 'cursed_kamikaze_shroom') {
        const growth = activeUnit.fungalGrowth ?? 0;
        const dmg = 150 + growth * 100;
        const psn = 24 + growth * 15;
        return {
          ...CURSED_SHROOM_DEF,
          spells: CURSED_SHROOM_DEF.spells.map((sp) =>
            sp.cursedKamikazeHitAction
              ? {
                  ...sp,
                  shortTag: `${dmg} daño · Muere`,
                  description: `Golpea a un enemigo causando ${dmg} de daño masivo y veneno (${psn}/t, 3t) en radio 2 gracias a +${growth} hongos devorados. Luego explota y muere.`,
                }
              : sp
          ),
        };
      }
      if (activeUnit.archetype === 'giant_mushroom') {
        const deadName = lastDeadUnitRef.current?.name;
        return {
          ...GIANT_MUSHROOM_DEF,
          spells: GIANT_MUSHROOM_DEF.spells.map((sp) => {
            if (sp.giantReviveLastDeadAction) {
              return {
                ...sp,
                shortTag: deadName ? `Revive: ${deadName}` : 'Sin caídos aún',
                description: deadName
                  ? `Sacrifica el Hongo Ancestral para revivir a ${deadName} en tu bando con sus mismos PA, PM, daño, nivel y equipamiento.`
                  : 'Este Hongo Gigante desaparece y se transforma en el último enemigo o aliado que murió en el combate, conservando sus PA, PM, daño, nivel y equipamiento.',
              };
            }
            if (sp.giantVitalSacrificeAction) {
              const halfHp = Math.max(1, Math.round(activeUnit.hp * 0.5));
              return {
                ...sp,
                shortTag: `Muere · ${halfHp} PV r3`,
                description: `El Hongo Ancestral muere y libera ${halfHp} PV (la mitad de su vida actual) en radio 3: cura a los aliados cercanos e inflige ${halfHp} de daño a los enemigos cercanos.`,
              };
            }
            return sp;
          }),
        };
      }
      if (activeUnit.archetype === 'monster_shark') {
        const sharkInGlyph = tideMarkers.some(
          (m) => m.kind === 'anchor' && (!activeUnit.ownerId || m.ownerId === activeUnit.ownerId) && manhattan(activeUnit.pos, m.pos) <= (m.radius ?? 3)
        );
        if (sharkInGlyph) {
          return {
            ...MONSTER_SHARK_DEF,
            spells: MONSTER_SHARK_DEF.spells.map((sp) =>
              sp.id === 'tiburon_mordisco'
                ? {
                    ...sp,
                    maxRange: 3,
                    shortTag: '2 PA · Alc. 3 (Glifo)',
                    description: 'Mordisco brutal de mandíbulas abisales mejorado por el Glifo Acuático: ¡alcance 3, +20% daño y -1 PM por 1 turno!',
                  }
                : sp
            ),
          };
        }
        return MONSTER_SHARK_DEF;
      }
      if (activeUnit.archetype === 'kraken_tentacle') {
        const tentInGlyph = tideMarkers.some(
          (m) => m.kind === 'anchor' && (!activeUnit.ownerId || m.ownerId === activeUnit.ownerId) && manhattan(activeUnit.pos, m.pos) <= (m.radius ?? 3)
        );
        if (tentInGlyph) {
          return {
            ...KRAKEN_TENTACLE_DEF,
            spells: KRAKEN_TENTACLE_DEF.spells.map((sp) =>
              sp.id === 'tentaculo_tinta'
                ? {
                    ...sp,
                    aoe: 'diamond2' as const,
                    shortTag: 'Glifo · r2 -1 PA -2 PM',
                    description: 'Potenciado por el Glifo Acuático: tinta en radio 2, +20% daño, quita -1 PA y -2 PM y atrae 1 casilla al centro.',
                  }
                : sp.id === 'tentaculo_azote'
                  ? {
                      ...sp,
                      shortTag: 'Glifo · +20% Atrae 2',
                      description: 'Potenciado por el Glifo Acuático: +20% de daño y atrae 2 casillas hacia el centro.',
                    }
                  : sp
            ),
          };
        }
        return KRAKEN_TENTACLE_DEF;
      }
      if (activeUnit.archetype === 'war_ship') {
        return WAR_SHIP_DEF;
      }
      return activeUnit.archetype === 'beast_hound' ? BEAST_HOUND_DEF : TYMABOT_DEF;
    }
    if (activeUnit.isRevivedUnit) {
      if (activeUnit.revivedSourceHeroId) {
        return getHeroDef(activeUnit.revivedSourceHeroId);
      }
      return {
        id: activeUnit.id,
        archetype: activeUnit.archetype ?? 'mage',
        name: activeUnit.name,
        title: activeUnit.title,
        role: 'Revivido · Espectro',
        passiveName: 'Alma Atada',
        passiveDesc: 'Revivido por el Hongo Ancestral con sus estadísticas originales.',
        portrait: activeUnit.portrait ?? GAME_ASSETS.sporeNecromancerPortrait,
        accent: '#06b6d4',
        baseHp: activeUnit.maxHp,
        hpPerLevel: 0,
        baseAtk: activeUnit.atk,
        atkPerLevel: 0,
        basePa: activeUnit.maxPa,
        basePm: activeUnit.maxPm,
        spells: REVIVED_ENEMY_SPELLS,
      };
    }
    const baseDef = getHeroDef(activeUnit.id);
    if (activeUnit.archetype === 'beastmaster' && activeUnit.beastFormTurns && activeUnit.beastFormTurns > 0) {
      return {
        ...baseDef,
        portrait: GAME_ASSETS.werebeastPortrait,
        spells: [
          TORIN_BEAST_FORM_SPELLS[0],
          TORIN_BEAST_FORM_SPELLS[1],
          ...baseDef.spells.slice(2),
        ],
      };
    }
    if (activeUnit.archetype === 'spore_necromancer' && activeUnit.sporeFormTurns && activeUnit.sporeFormTurns > 0) {
      const growth = Math.min(5, activeUnit.fungalGrowth ?? 0);
      return {
        ...baseDef,
        spells: MORWEN_MUSHROOM_FORM_SPELLS.map((sp) =>
          sp.mushroomBurstAction
            ? {
                ...sp,
                shortTag: `r3 · ${65 + growth * 40} + ${20 + growth * 14}/t`,
                description: `Estallas esparciendo veneno en radio 3. Inflige ${65 + growth * 40} de daño y veneno de ${20 + growth * 14}/turno (3t) gracias a +${growth} crecimiento. Vuelves a tu forma normal.`,
              }
            : sp
        ),
      };
    }
    if (activeUnit.archetype === 'spartan' && (activeUnit.bonusLeapCharges ?? 0) > 0) {
      return {
        ...baseDef,
        spells: [...baseDef.spells, SPARTAN_BONUS_LEAP_SPELL],
      };
    }
    if (activeUnit.archetype === 'gunslinger') {
      const mode = activeUnit.coltMode ?? 'diablo';
      const ammo = Math.min(4, Math.max(0, activeUnit.shotgunAmmo ?? 0));
      const shotgunReady = Boolean(activeUnit.shotgunUnlocked) && ammo > 0;
      return {
        ...baseDef,
        spells: baseDef.spells.map((sp) => {
          if (sp.id === 'recarga_escopeta') {
            if (!shotgunReady) {
              return {
                ...sp,
                shortTag: `${ammo}/4 Cart. · +1 PM`,
              };
            }
            return {
              ...sp,
              id: 'escopeta_colt',
              name: 'Escopeta',
              element: 'fire' as const,
              paCost: 2,
              minRange: 1,
              maxRange: 3,
              linear: true,
              requiresLos: true,
              targetMode: 'any' as const,
              aoe: 'single' as const,
              baseDamage: 68,
              maxCastsPerTurn: undefined,
              coltReloadAction: false,
              coltShotgunBlast: true,
              shortTag: `Alc 3 · 1+3 · ${ammo} cart.`,
              description: `Dispara en línea recta (alcance 3): golpea 1 casilla delante y las 3 de atrás. Cuanto más cerca estés, más daño inflige (hasta ×1.75). Gasta 1 cartucho por disparo (${ammo} restante${ammo === 1 ? '' : 's'}).`,
            };
          }
          if (sp.id === 'cambio_modo_colt') {
            return {
              ...sp,
              name: mode === 'halcon' ? 'Ojo de Halcón' : 'Modo: Diablo',
              shortTag: mode === 'halcon' ? '+2 Alcance' : '+15% Daño',
              description:
                mode === 'halcon'
                  ? 'Activo: Ojo de Halcón (+2 de alcance). Pulsa para cambiar a Modo Diablo (+15% de daño a todos los hechizos). 1 PA · 2/turno.'
                  : 'Activo: Modo Diablo (+15% de daño a todos los hechizos). Pulsa para cambiar a Ojo de Halcón (+2 de alcance). 1 PA · 2/turno.',
            };
          }
          return sp;
        }),
      };
    }
    if (activeUnit.archetype === 'ninja_assassin') {
      const akaneInSmoke = isTileInSmoke(activeUnit.pos, smokeZone, shurikenMark);
      const ownSmokeActive = Boolean(
        smokeZone && smokeZone.ownerId === activeUnit.id && smokeZone.turnsLeft > 0
      );
      const canKatonSmoke = ownSmokeActive;
      const eqAtk = activeUnit.equipBonusAtk ?? 0;
      const hasLiveMark = Boolean(
        shurikenMark &&
          shurikenMark.ownerId === activeUnit.id &&
          shurikenMark.turnsLeft > 0 &&
          (shurikenMark.kind === 'smoke' || units.some((u) => u.id === shurikenMark.targetUnitId && u.alive))
      );
      if (akaneInSmoke || canKatonSmoke || hasLiveMark) {
        return {
          ...baseDef,
          spells: baseDef.spells.map((sp) => {
            if (sp.id === 'corte_sombrio' && akaneInSmoke) {
              const poisonVal = 50 + eqAtk;
              const dartTotal = 100 + eqAtk;
              return {
                ...sp,
                name: 'Dardo de Veneno',
                element: 'earth' as const,
                paCost: 2,
                minRange: 3,
                maxRange: 9,
                requiresLos: true,
                targetMode: 'any' as const,
                aoe: 'diamond2' as const,
                baseDamage: undefined,
                fixedDamage: 100,
                appliesBleedMark: false,
                applyStatus: { type: 'poison' as const, turns: 2, value: poisonVal },
                shortTag: `Área r2 · Ven ${poisonVal}/t`,
                description:
                  `Desde el humo lanza un dardo venenoso en área circular de radio 2 (estilo Ojo de Topo, alcance 3–9 con línea de visión) que inflige ${dartTotal} de daño y envenena durante 2 turnos a todos los enemigos alcanzados (${poisonVal} de daño al final de cada turno, no acumulable).`,
              };
            }
            if (sp.id === 'danza_espadas' && hasLiveMark && shurikenMark) {
              return {
                ...sp,
                name: shurikenMark.kind === 'enemy' ? 'Danza: Emboscar' : 'Danza: Al Kunai',
                paCost: 0,
                minRange: 0,
                maxRange: 0,
                linear: false,
                requiresLos: false,
                targetMode: 'self' as const,
                shurikenFlipAction: false,
                shurikenRecastAction: true,
                baseDamage: shurikenMark.kind === 'enemy' ? 56 : undefined,
                appliesBleedMark: shurikenMark.kind === 'enemy',
                shortTag: shurikenMark.kind === 'enemy' ? `Kunai · ${shurikenMark.turnsLeft}t` : `TP kunai · ${shurikenMark.turnsLeft}t`,
                description:
                  shurikenMark.kind === 'enemy'
                    ? 'Pulsa para teletransportarte al instante detrás del enemigo marcado con kunai e infligir daño + marca de sangrado.'
                    : 'Pulsa para teletransportarte al instante al kunai grande clavado en el humo.',
              };
            }
            if (sp.id === 'bomba_humo' && canKatonSmoke) {
              const katonDmg = 150 + eqAtk;
              const katonBurn = 25 + Math.round(eqAtk * 0.25);
              return {
                ...sp,
                name: 'Katon: Gran Explosión',
                element: 'fire' as const,
                paCost: 2,
                minRange: 0,
                maxRange: 0,
                requiresLos: false,
                targetMode: 'self' as const,
                smokeBombAction: false,
                katonSmokeAction: true,
                shortTag: `${katonDmg} + Quem. · 5t CD`,
                description:
                  `Detona todo el rango del humo con un Katon de fuego: ${katonDmg} de daño y Quemadura (${katonBurn}/t por 2t) a todos los enemigos dentro del humo o alrededor. Luego deberás esperar 5 turnos para volver a usar Bomba de Humo.`,
              };
            }
            return sp;
          }),
        };
      }
    }
    if (activeUnit.archetype === 'blood_dancer') {
      const pts = Math.min(3, Math.max(0, activeUnit.stylePoints ?? 0));
      if (pts > 0) {
        const spendTxt = pts === 3 ? 'gasta 3 de golpe' : 'gasta 1';
        return {
          ...baseDef,
          spells: baseDef.spells.map((sp) => {
            if (sp.id === 'molino_carmesi') {
              const expandedAoe: Spell['aoe'] = pts === 1 ? 'diamond2' : pts === 2 ? 'diamond3' : 'diamond4';
              const totalRadius = 1 + pts;
              return {
                ...sp,
                minRange: 0,
                maxRange: 0,
                targetMode: 'self' as const,
                aoe: expandedAoe,
                requiresLos: false,
                shortTag: `Área ${totalRadius} · +${pts * 10}%`,
                description: `Estilo (${pts}/3 · ${spendTxt}): Giro molino de breakdance sobre ti mismo que crea un remolino (+${pts} casilla${pts === 1 ? '' : 's'} de daño en todas las direcciones) y +${pts * 10}% de daño. Escala con Pulso del 50% y chupa 60% de vida.`,
              };
            }
            if (sp.id === 'meia_lua_sangre') {
              const totalPush = 2 + pts;
              return {
                ...sp,
                pushDistance: totalPush,
                shortTag: `Emp ${totalPush} · Avanza`,
                description: `Estilo (${pts}/3 · ${spendTxt}): Patada media luna que empuja ${totalPush} casillas y avanza la misma distancia detrás del enemigo. Chupa 35% de vida.`,
              };
            }
            if (sp.id === 'martelo_sangriento') {
              const reducedPct = Math.max(0.05, Number((0.2 - pts * 0.05).toFixed(2)));
              const reducedLabel = Math.round(reducedPct * 100);
              return {
                ...sp,
                selfDamagePercent: reducedPct,
                shortTag: `-${reducedLabel}% PV · 30% Act`,
                description: `Estilo (${pts}/3 · ${spendTxt}): Patada martelo que ahora solo sacrifica ${reducedLabel}% de tu vida actual (-${pts * 5}%) e inflige 30% de la vida actual del enemigo.`,
              };
            }
            if (sp.id === 'giro_flare') {
              return {
                ...sp,
                shortTag: `Máx 50% · +${pts * 15}%`,
                description: `Estilo (${pts}/3 · ${spendTxt}): Giro de breakdance con +${pts * 15}% de daño extra. Además pega más cuanto más cerca estés del 50% de tu vida (×2.0 justo al 50%).`,
              };
            }
            return sp;
          }),
        };
      }
    }
    if (activeUnit.archetype === 'tide_crossbow') {
      const inAnchorGlyph = tideMarkers.some(
        (m) => m.kind === 'anchor' && m.ownerId === activeUnit.id && manhattan(activeUnit.pos, m.pos) <= (m.radius ?? 3)
      );
      if (inAnchorGlyph) {
        return {
          ...baseDef,
          spells: baseDef.spells.map((sp) =>
            sp.id === 'varek_torrente_abismal'
              ? {
                  ...sp,
                  name: 'Tifón Abismal',
                  aoe: 'diamond3' as const,
                  baseDamage: 94,
                  tideTyphoon: true,
                  shortTag: 'TIFÓN · Activa Rastreo',
                  description:
                    'Desde tu Glifo Acuático desata un gigantesco TIFÓN ABISMAL (94 daño en radio 3 y -1 PM) que ACTIVA AL INSTANTE el Rastreo Abisal de tu Tiburón Monstruo.',
                }
              : sp
          ),
        };
      }
    }
    return baseDef;
  }, [activeUnit, units, shurikenMark, smokeZone, tideMarkers]);

  const selectedSpell = useMemo(() => {
    if (!activeHeroDef || !selectedSpellId) return null;
    return activeHeroDef.spells.find((s) => s.id === selectedSpellId) ?? null;
  }, [activeHeroDef, selectedSpellId]);

  const inspectedSpell = useMemo(() => {
    if (!activeHeroDef) return null;
    if (hoveredSpellId) return activeHeroDef.spells.find((s) => s.id === hoveredSpellId) ?? null;
    return selectedSpell;
  }, [activeHeroDef, hoveredSpellId, selectedSpell]);

  const [showSpellTooltip, setShowSpellTooltip] = useState<boolean>(false);

  useEffect(() => {
    if (!selectedSpell) {
      setShowSpellTooltip(false);
      return;
    }
    setShowSpellTooltip(true);
  }, [selectedSpell?.id]);

  const addLog = useCallback((text: string, tone: CombatLogEntry['tone'] = 'neutral', element?: CombatLogEntry['element']) => {
    setCombatLog((prev) => [{ id: nextId('log'), text, tone, element }, ...prev].slice(0, 32));
  }, []);

  const spawnPopup = useCallback((pos: GridPos, text: string, kind: FloatingPopup['kind']) => {
    const id = nextId('pop');
    setPopups((prev) => [...prev, { id, pos, text, kind }]);
    setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 1260);
  }, []);

  const spawnVfx = useCallback((kind: VfxKind, element: ActiveVfx['element'], from: GridPos, to: GridPos, via?: GridPos[]) => {
    const id = nextId('vfx');
    const duration =
      kind === 'spartan_leap_crack'
        ? 1950
        : kind === 'powder_cross' || kind === 'dimensional_tornado' || kind === 'elem_convergence'
          ? 1480
          : kind === 'beast_roar_leap'
            ? 1420
            : kind === 'comic_kboom'
              ? 1220
              : kind === 'spartan_guard' || kind === 'beast_wolf_aura' || kind === 'beast_fusion_bond' || kind === 'ofuscacion_kamehameha' || kind === 'elem_fireball' || kind === 'elem_ice_lance'
                ? 1280
                : kind === 'spartan_spear_drag'
                  ? 980
                  : kind === 'hawk_eye' || kind === 'rogue_burrow_swap' || kind === 'rogue_detonator'
                    ? 960
                    : kind === 'bullet_rain'
                      ? 920
                      : kind === 'spartan_fire_charge' || kind === 'beast_big_bite' || kind === 'elem_rock_pillar' || kind === 'griffin_feather_leap' || kind === 'griffin_sky_buff' || kind === 'griffin_red_fury'
                        ? 860
                        : kind === 'molino_whirlwind'
                          ? 980
                          : kind === 'meia_lua_kick' || kind === 'martelo_kick' || kind === 'flare_combo' || kind === 'rodado_kick'
                            ? 620
                            : kind === 'queixada_kick'
                              ? 520
                              : kind === 'reaction_acid' || kind === 'reaction_glacial' || kind === 'reaction_magma' || kind === 'reaction_storm' || kind === 'reaction_inferno' || kind === 'reaction_sandstorm'
                                ? 880
                                : kind === 'reaction_geyser'
                                  ? 1080
                                  : kind === 'nyx_great_wall'
                                    ? 1220
                                    : kind === 'wind_bounce_trail'
                                      ? 960
                                      : kind === 'colt_shotgun_blast'
                                        ? 760
                                        : kind === 'colt_cannon_bounce'
                                          ? 960
                                          : kind === 'coffin_chain_transfer'
                                            ? 820
                                            : kind === 'spore_contagion'
                                              ? 920
                                              : kind === 'spore_cloud'
                                                ? 960
                                                : kind === 'kunai_rain' || kind === 'spear_rain' || kind === 'cannon_rain' || kind === 'spore_rain'
                                                  ? 1120
                                                  : kind === 'hourglass_time' || kind === 'astral_rift' || kind === 'wolf_howl' || kind === 'spartan_war_cry' || kind === 'solar_flare' || kind === 'blizzard_storm' || kind === 'seismic_spikes' || kind === 'wind_cyclone_slash'
                                                    ? 980
                                                    : kind === 'bone_trap' || kind === 'shield_shatter' || kind === 'magnet_pull' || kind === 'shrapnel_burst' || kind === 'aura_shield_dome'
                                                      ? 900
                                                      : kind === 'poison_needle' || kind === 'crimson_thrust' || kind === 'fang_bite' || kind === 'bronze_javelin' || kind === 'kick_arc' || kind === 'harpoon_shot' || kind === 'shark_bite'
                                                        ? 760
                                                        : kind === 'buoy_deploy' || kind === 'anchor_drop' || kind === 'abyss_torrent' || kind === 'shark_fin_rush' || kind === 'shark_ambush_drop' || kind === 'typhoon_vortex' || kind === 'ink_blast' || kind === 'giant_cannon_blast'
                                                          ? 1120
                                                          : kind === 'bleed_dagger_burst'
                                  ? 1050
                                  : kind === 'poison_dart'
                                    ? 780
                                    : kind === 'katon_explosion'
                                      ? 1350
                                      : kind === 'spartan_wall_slam'
                          ? 760
                          : kind === 'breath' || kind === 'rogue_giant_kick' || kind === 'elem_cyclone' || kind === 'griffin_fire_wings'
                            ? 720
                            : kind === 'lightning' || kind === 'storm' || kind === 'beast_triple_claw' || kind === 'portal_dash_trail'
                              ? 660
                              : kind === 'portal_burst' || kind === 'spartan_thrust' || kind === 'beast_fang_strike' || kind === 'portal_vanish_down' || kind === 'portal_emerge' || kind === 'griffin_peck' || kind === 'griffin_claw'
                                ? 560
                                : 500;
    setVfxList((prev) => [...prev, { id, kind, element, from, to, via }]);
    setTimeout(() => {
      setVfxList((prev) => prev.filter((v) => v.id !== id));
    }, duration);
  }, []);

  const triggerShake = useCallback(() => {
    setShaking(true);
    setTimeout(() => setShaking(false), 260);
  }, []);

  const triggerHeavyShake = useCallback(() => {
    setHeavyShaking(true);
    setTimeout(() => setHeavyShaking(false), 640);
  }, []);

  const flashUnit = useCallback((unitId: string) => {
    setUnits((prev) => prev.map((u) => (u.id === unitId ? { ...u, hitFlash: Date.now() } : u)));
    setTimeout(() => {
      setUnits((prev) => prev.map((u) => (u.id === unitId ? { ...u, hitFlash: 0 } : u)));
    }, 300);
  }, []);

  const triggerAttackAnim = useCallback((unitId: string) => {
    setUnits((prev) => prev.map((u) => (u.id === unitId ? { ...u, attackAnim: Date.now() } : u)));
    setTimeout(() => {
      setUnits((prev) => prev.map((u) => (u.id === unitId ? { ...u, attackAnim: 0 } : u)));
    }, 300);
  }, []);

  const triggerHopAnim = useCallback((unitId: string) => {
    setUnits((prev) => prev.map((u) => (u.id === unitId ? { ...u, hopAnim: Date.now() } : u)));
    setTimeout(() => {
      setUnits((prev) => prev.map((u) => (u.id === unitId ? { ...u, hopAnim: 0 } : u)));
    }, 200);
  }, []);

  const checkBattleOutcome = useCallback(
    (currentUnits: Unit[], currentDungeon: DungeonDefinition, currentStageIdx: number): 'ongoing' | 'stage_clear' | 'victory' | 'defeat' => {
      const playersAlive = currentUnits.some((u) => u.team === 'player' && !u.isSummon && u.alive);
      const enemiesAlive = currentUnits.some((u) => u.team === 'enemy' && !u.isThestralIllusion && u.alive);
      if (!playersAlive) return 'defeat';
      if (!enemiesAlive) {
        if ((!activeWorldEncounterRef.current || activeWorldEncounterRef.current.isDungeon) && currentStageIdx < currentDungeon.stages.length - 1) return 'stage_clear';
        return 'victory';
      }
      return 'ongoing';
    },
    []
  );

  const applyVictoryRewards = useCallback(
    (completedDungeon: DungeonDefinition) => {
      const worldEnc = activeWorldEncounterRef.current;
      const rewardScale = worldEnc ? (worldEnc.isBoss ? 1 : 0.7) : 1;
      const goldEarned = Math.round(completedDungeon.goldReward * rewardScale);
      const xpEarned = Math.round(completedDungeon.xpReward * rewardScale);
      const prev = progressionRef.current;
      const nextGold = prev.gold + goldEarned;
      const nextOwned = [...prev.ownedRelics];
      const levelUps: string[] = [];
      const drops: RewardDropEntry[] = [];
      const heroXpProgress: HeroXpProgressEntry[] = [];
      let relicName: string | null = null;
      let relicDrop: RewardDropEntry | null = null;

      if (worldEnc) {
        const now = Date.now();
        // Defeated dragons respawn after 40 seconds; dungeons stay cleared until manual reset
        const respawnTime = worldEnc.isDungeon ? -1 : now + 40_000;
        setNowMs(now);
        setWorldRespawnAt((old) => ({ ...old, [worldEnc.id]: respawnTime }));
      }

      if (
        (!worldEnc || worldEnc.isBoss) &&
        completedDungeon.relicDropId &&
        !nextOwned.includes(completedDungeon.relicDropId)
      ) {
        nextOwned.push(completedDungeon.relicDropId);
        const relicItem = getRelicById(completedDungeon.relicDropId);
        relicName = relicItem?.name ?? null;
        if (relicItem) {
          relicDrop = {
            name: relicItem.name,
            label: relicItem.slot === 'rune' ? 'Runa desbloqueada' : 'Reliquia desbloqueada',
            slot: relicItem.slot,
            element: relicItem.element,
            theme: relicItem.theme,
          };
        }
      }

      // Enemies defeated: all stages when clearing a dungeon, current stage for roaming Mundo 1 encounters
      const defeatedEnemies =
        worldEnc && !worldEnc.isDungeon
          ? completedDungeon.stages[stageIdxRef.current]?.enemies ?? []
          : completedDungeon.stages.flatMap((st) => st.enemies);

      const isLightDungeon =
        completedDungeon.id.startsWith('puertas_cielo_') ||
        completedDungeon.id.startsWith('pasillos_luz_') ||
        completedDungeon.id === 'mazmorra_cielo_luz';

      const isUnicornDungeon =
        completedDungeon.id.startsWith('claro_unicornio_') ||
        completedDungeon.id === 'mazmorra_unicornio_celestial';

      for (const enemy of defeatedEnemies) {
        if (enemy.isBoss) {
          // 10% boss drop chance: dragon relic (Escama / Diente) or Runa de Dragón
          if (Math.random() < 0.1) {
            const bossDropPool = isLightDungeon
              ? LIGHT_BOSS_DROP_IDS
              : isUnicornDungeon
                ? UNICORN_BOSS_DROP_IDS
                : completedDungeon.recommendedLevel >= 16
                  ? DARKNESS_BOSS_DROP_IDS
                  : DRAGON_BOSS_DROP_IDS;
            const unownedBossDrops = bossDropPool.filter((id) => !nextOwned.includes(id));
            if (unownedBossDrops.length > 0) {
              const pickedId = unownedBossDrops[Math.floor(Math.random() * unownedBossDrops.length)];
              const item = getRelicById(pickedId);
              if (item) {
                nextOwned.push(pickedId);
                drops.push({
                  name: item.name,
                  label: item.slot === 'rune' ? 'Runa de Jefe' : 'Reliquia de Jefe',
                  slot: item.slot,
                  element: item.element,
                  theme: item.theme,
                });
              }
            }
          }
        } else {
          // 25% non-boss equipment drop chance: Light gear in Heaven zone, Unicorn gear in Unicorn zone, Darkness gear in Shadow zone, Dragon gear otherwise
          if (Math.random() < 0.25) {
            const gearDropPool = isLightDungeon
              ? LIGHT_GEAR_DROP_IDS
              : isUnicornDungeon
                ? UNICORN_GEAR_DROP_IDS
                : completedDungeon.recommendedLevel >= 16
                  ? DARKNESS_GEAR_DROP_IDS
                  : DRAGON_GEAR_DROP_IDS;
            const unownedGear = gearDropPool.filter((id) => !nextOwned.includes(id));
            if (unownedGear.length > 0) {
              const matchingElementGear = unownedGear.filter(
                (id) => getRelicById(id)?.element === enemy.element
              );
              const pool = matchingElementGear.length > 0 ? matchingElementGear : unownedGear;
              const pickedId = pool[Math.floor(Math.random() * pool.length)];
              const item = getRelicById(pickedId);
              if (item) {
                nextOwned.push(pickedId);
                const slotLabel =
                  item.slot === 'helmet'
                    ? 'Casco'
                    : item.slot === 'chest'
                      ? 'Pechera / Capa'
                      : 'Botas';
                drops.push({
                  name: item.name,
                  label: `Equipo · ${slotLabel}`,
                  slot: item.slot,
                  element: item.element,
                  theme: item.theme,
                });
              }
            }
          }
        }
      }

      const nextHeroes: ProgressionState['heroes'] = { ...prev.heroes };
      const partyIds = getActivePartyHeroIds(prev);
      for (const hId of partyIds) {
        const activeHero = getHeroDef(hId);
        const cur = nextHeroes[activeHero.id];
        if (!cur) continue;
        const levelBefore = cur.level;
        const xpBefore = cur.xp;
        let level = cur.level;
        let xp = cur.xp + xpEarned;
        while (xp >= xpForNextLevel(level)) {
          xp -= xpForNextLevel(level);
          level += 1;
          levelUps.push(`${activeHero.name} (Niv. ${level})`);
        }
        nextHeroes[activeHero.id] = { ...cur, level, xp };
        heroXpProgress.push({
          heroId: activeHero.id,
          name: activeHero.name,
          portrait: activeHero.portrait,
          accent: activeHero.accent,
          levelBefore,
          levelAfter: level,
          xpBefore,
          xpAfter: xp,
          neededAfter: xpForNextLevel(level),
          xpEarned,
          leveledUp: level > levelBefore,
        });
      }

      const nextProgression: ProgressionState = {
        ...prev,
        gold: nextGold,
        ownedRelics: nextOwned,
        heroes: nextHeroes,
        clearedDungeons:
          worldEnc && !worldEnc.isDungeon
            ? prev.clearedDungeons
            : {
                ...prev.clearedDungeons,
                [completedDungeon.id]: (prev.clearedDungeons[completedDungeon.id] ?? 0) + 1,
              },
      };

      progressionRef.current = nextProgression;
      setProgression(nextProgression);

      if (levelUps.length > 0) sfx.levelUp();
      else sfx.victory();

      setRewardSummary({
        gold: goldEarned,
        totalGold: nextGold,
        xp: xpEarned,
        relicName,
        relicDrop,
        drops,
        levelUps,
        heroXpProgress,
        dungeonName: worldEnc && !worldEnc.isDungeon ? `Mundo 1 · ${worldEnc.name}` : completedDungeon.name,
      });
    },
    []
  );

  const applyFormationPositions = useCallback(
    (sourceUnits: Unit[], formationId: number, obs: GridPos[], formationsList?: PrepFormation[]): Unit[] => {
      const list = formationsList && formationsList.length > 0 ? formationsList : mapPrepFormationsRef.current;
      const form = list.find((f) => f.id === formationId) ?? list[0] ?? PREP_FORMATIONS[0];
      const occupied = new Set<string>();
      const heroes = sourceUnits.filter((u) => u.team === 'player' && !u.isSummon);
      const enemies = sourceUnits.filter((u) => u.team === 'enemy');
      const posMap = new Map<string, { pos: GridPos; facing: 'left' | 'right' }>();

      heroes.forEach((h, idx) => {
        const desired = form.heroSpawns[idx] ?? form.anchor;
        const pos = findNearestFreeTile(desired, obs, occupied);
        occupied.add(posKey(pos));
        posMap.set(h.id, { pos, facing: form.heroFacing });
      });

      enemies.forEach((en, idx) => {
        const desired = form.enemySpawns[idx] ?? form.enemySpawns[form.enemySpawns.length - 1];
        const pos = findNearestFreeTile(desired, obs, occupied);
        occupied.add(posKey(pos));
        posMap.set(en.id, { pos, facing: form.enemyFacing });
      });

      return sourceUnits.map((u) => {
        const next = posMap.get(u.id);
        return next ? { ...u, pos: next.pos, facing: next.facing } : u;
      });
    },
    []
  );

  const handleSelectPrepFormation = useCallback(
    (formationId: number) => {
      if (phaseRef.current !== 'prep') return;
      const form = mapPrepFormationsRef.current.find((f) => f.id === formationId);
      if (!form) return;
      sfx.step();
      setSelectedPrepId(formationId);
      setUnits((prev) => applyFormationPositions(prev, formationId, activeObstaclesRef.current));
    },
    [applyFormationPositions]
  );

  const handleSelectObstacleOption = useCallback(
    (code: 'A' | 'B' | 'C') => {
      if (phaseRef.current !== 'prep') return;
      const nextLayout = mapObstacleOptionsRef.current.find((l) => l.code === code);
      if (!nextLayout) return;
      activeObstaclesRef.current = nextLayout.obstacles;
      setActiveObstacleLayout(nextLayout);
      setUnits((prev) => applyFormationPositions(prev, selectedPrepId, nextLayout.obstacles));
      sfx.click();
      addLog(`Muros cambiados: ${nextLayout.label}.`, 'neutral');
    },
    [addLog, applyFormationPositions, selectedPrepId]
  );

  const startBattleFromPrep = useCallback(() => {
    if (phaseRef.current !== 'prep') return;
    sfx.selectSpell();
    setPhase('player_turn');
    addLog('¡Formación confirmada! Comienza el combate.', 'neutral');
  }, [addLog]);

  const setupBattleStage = useCallback(
    (dungeonId: string, newStageIdx: number, carryHeroes?: Unit[]) => {
      battleTokenRef.current += 1;
      const d = getDungeonById(dungeonId);
      const st = d.stages[newStageIdx];

      // Each map gets 3 wall options (A/B/C) repeating exactly 1 from the previous map,
      // and 4 formation options (1/2/3/4) repeating exactly 1 from the previous map.
      const nextWallOptions = buildMapObstacleOptions(prevObstacleIdsRef.current);
      prevObstacleIdsRef.current = nextWallOptions.map((o) => o.id);
      mapObstacleOptionsRef.current = nextWallOptions;
      setMapObstacleOptions(nextWallOptions);

      const initialLayout = nextWallOptions[0];
      activeObstaclesRef.current = initialLayout.obstacles;
      setActiveObstacleLayout(initialLayout);

      const nextFormations = buildMapPrepFormations(prevFormationKeysRef.current);
      prevFormationKeysRef.current = nextFormations.map((f) => f.key);
      mapPrepFormationsRef.current = nextFormations;
      setMapPrepFormations(nextFormations);

      const defaultPrepId = nextFormations[0].id;
      setSelectedPrepId(defaultPrepId);

      const heroes = carryHeroes
        ? carryHeroes
            .filter((h) => !h.isSummon)
            .map((h, idx) => {
            const reviveHp = h.alive ? Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.5)) : Math.round(h.maxHp * 0.5);
            return {
              ...h,
              pos: st.playerSpawns[idx] ? { ...st.playerSpawns[idx] } : { x: 1, y: 2 + idx },
              facing: 'right' as const,
              hp: reviveHp,
              pa: h.maxPa,
              pm: h.maxPm,
              shield: sumEquipmentStats(progression.heroes[h.id]?.equipment).bonusShield,
              statuses: [],
              cooldowns: {},
              alive: true,
              hitFlash: 0,
              attackAnim: 0,
              hopAnim: 0,
            };
          })
        : buildHeroUnits(progression, st.playerSpawns);

      const enemies = buildEnemyUnits(d, newStageIdx);
      const positionedUnits = applyFormationPositions([...heroes, ...enemies], defaultPrepId, initialLayout.obstacles, nextFormations);
      const order: string[] = [];
      // Interleave heroes & enemies for snappy Waven-like pacing
      const maxLen = Math.max(heroes.length, enemies.length);
      for (let i = 0; i < maxLen; i++) {
        if (heroes[i]) order.push(heroes[i].id);
        if (enemies[i]) order.push(enemies[i].id);
      }

      setActiveDungeonId(dungeonId);
      setStageIdx(newStageIdx);
      setUnits(positionedUnits);
      setTurnOrder(order);
      setTurnCursor(0);
      setRound(1);
      setPortals([]);
      setBombs([]);
      setSpartanWalls([]);
      setSmokeZone(null);
      smokeZoneRef.current = null;
      setInfestedZones([]);
      infestedZonesRef.current = [];
      setTideMarkers([]);
      tideMarkersRef.current = [];
      lastDeadUnitRef.current = null;
      prevAliveUnitsRef.current = new Map();
      defeatRewardGrantedRef.current = false;
      setDefeatGoldEarned(0);
      setShurikenMark(null);
      shurikenMarkRef.current = null;
      setCarrots([]);
      carrotsRef.current = [];
      setSelectedSpellId(null);
      setHoveredSpellId(null);
      setHoverPos(null);
      setTimingShot(null);
      setPopups([]);
      setVfxList([]);
      setCombatLog([
        {
          id: nextId('log'),
          text: `${d.name} — ${st.name}. Elige espacio (1–4) y muros (A/B/C) · Activo: ${initialLayout.label}.`,
          tone: 'neutral',
        },
      ]);
      setRewardSummary(null);
      setPhase('prep');
      setScreen('battle');
    },
    [applyFormationPositions, progression]
  );

  // Reachable movement tiles & valid spell target tiles
  const reachableTiles = useMemo(() => {
    if (phase !== 'player_turn' || !activeUnit || activeUnit.team !== 'player' || selectedSpell) {
      return new Map<string, { cost: number; path: GridPos[]; viaPortal?: boolean }>();
    }
    return computeReachableTiles(activeUnit, units, combinedObstacles, portals, bombs);
  }, [phase, activeUnit, selectedSpell, units, combinedObstacles, portals, bombs]);

  const spellTargets = useMemo(() => {
    if (phase !== 'player_turn' || !activeUnit || activeUnit.team !== 'player' || !selectedSpell) {
      return [];
    }
    return computeSpellTargetTiles(
      activeUnit,
      selectedSpell,
      selectedSpell.spartanBonusLeap || selectedSpell.teleport ? obstacles : combinedObstacles,
      units,
      portals,
      bombs,
      spartanWalls
    );
  }, [phase, activeUnit, selectedSpell, obstacles, combinedObstacles, units, portals, bombs, spartanWalls]);

  const advanceTurnRef = useRef<() => void>(() => {});

  const runEnemyTurn = useCallback(
    async (dragonId: string, token: number) => {
      setPhase('enemy_turn');
      await sleep(420);
      if (battleTokenRef.current !== token) return;

      let localUnits = unitsRef.current.map((u) => ({ ...u, statuses: [...u.statuses] }));
      const dragonIdx = localUnits.findIndex((u) => u.id === dragonId);
      if (dragonIdx === -1 || !localUnits[dragonIdx].alive) {
        advanceTurnRef.current();
        return;
      }

      const dragon = localUnits[dragonIdx];
      const aiObstacles = [...activeObstaclesRef.current, ...spartanWallsRef.current.map((w) => w.pos)];

      // Dissolve orphaned Thestral illusions if the real Nocturnis is already defeated
      if (dragon.isThestralIllusion && dragon.thestralOwnerId) {
        const ownerAlive = localUnits.some((u) => u.id === dragon.thestralOwnerId && u.alive);
        if (!ownerAlive) {
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, alive: false, hp: 0 } : u));
          setUnits(localUnits);
          spawnVfx('portal_burst', 'air', dragon.pos, dragon.pos);
          advanceTurnRef.current();
          return;
        }
      }

      // Custom Thestral Boss mechanics: Split into 4 horses (1 real + 3 illusions at 1 HP) at <= 50% HP,
      // and activate Invisibility (2 turns, 5-turn cooldown)
      if (dragon.dragonVariant === 'thestral_boss' && !dragon.isThestralIllusion) {
        // 1. Split at half HP (once per battle)
        if (!dragon.thestralSplitDone && dragon.hp <= Math.floor(dragon.maxHp * 0.5)) {
          const nearFree: GridPos[] = [];
          for (let y = 0; y < GRID_ROWS; y++) {
            for (let x = 0; x < GRID_COLS; x++) {
              const p = { x, y };
              if (p.x === dragon.pos.x && p.y === dragon.pos.y) continue;
              if (isObstacle(p, aiObstacles)) continue;
              if (localUnits.some((u) => u.alive && u.pos.x === x && u.pos.y === y)) continue;
              if (bombAt(p, bombsRef.current)) continue;
              nearFree.push(p);
            }
          }
          nearFree.sort((a, b) => manhattan(a, dragon.pos) - manhattan(b, dragon.pos));
          const chosenSpots = nearFree.slice(0, Math.min(3, nearFree.length));
          // Shuffle real Thestral's position with the spawned illusion positions so all 4 mix up!
          const allSpots: GridPos[] = [{ ...dragon.pos }, ...chosenSpots];
          for (let i = allSpots.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = allSpots[i];
            allSpots[i] = allSpots[j];
            allSpots[j] = tmp;
          }

          const realPos = allSpots[0];
          const illusionSpots = allSpots.slice(1);
          const originPos = { ...dragon.pos };

          const newIllusions: Unit[] = illusionSpots.map((sp) => ({
            id: `thestral_ill_${nextId('ill')}`,
            name: dragon.name,
            title: 'Ilusión Sombría',
            team: 'enemy',
            dragonVariant: 'thestral_boss',
            isBoss: false,
            isThestralIllusion: true,
            thestralOwnerId: dragonId,
            element: 'air',
            pos: { ...sp },
            facing: dragon.facing,
            hp: 1,
            maxHp: 1,
            shield: 0,
            pa: dragon.maxPa,
            maxPa: dragon.maxPa,
            pm: dragon.maxPm,
            maxPm: dragon.maxPm,
            atk: Math.max(20, Math.round(dragon.atk * 0.5)),
            level: dragon.level,
            portrait: dragon.portrait,
            statuses: [],
            cooldowns: {},
            alive: true,
          }));

          localUnits = [
            ...localUnits.map((u) =>
              u.id === dragonId ? { ...u, pos: { ...realPos }, thestralSplitDone: true } : u
            ),
            ...newIllusions,
          ];
          setUnits(localUnits);
          if (newIllusions.length > 0) {
            const illIds = newIllusions.map((ill) => ill.id);
            const curOrder = turnOrderRef.current;
            const ownerIdx = curOrder.indexOf(dragonId);
            const nextOrder =
              ownerIdx >= 0
                ? [...curOrder.slice(0, ownerIdx + 1), ...illIds, ...curOrder.slice(ownerIdx + 1)]
                : [...curOrder, ...illIds];
            turnOrderRef.current = nextOrder;
            setTurnOrder(nextOrder);
          }
          sfx.portalOpen();
          sfx.dragonRoar();
          triggerHeavyShake();
          for (const sp of allSpots) {
            spawnVfx('portal_burst', 'air', originPos, sp);
          }
          spawnPopup(originPos, '¡DIVISIÓN ×4!', 'crit');
          addLog(
            `¡${dragon.name} llega a la mitad de su vida y se divide en 4 caballos! 3 son ilusiones de 1 PV (+33% daño del real por cada golpe).`,
            'enemy',
            'air'
          );
          await sleep(420);
          if (battleTokenRef.current !== token) return;
        }

        // 2. Invisibility for 2 turns (5-turn cooldown)
        const curThestral = localUnits.find((u) => u.id === dragonId && u.alive);
        if (
          curThestral &&
          (curThestral.invisibleTurns ?? 0) <= 0 &&
          (curThestral.cooldowns.thestral_invis ?? 0) <= 0
        ) {
          localUnits = localUnits.map((u) =>
            u.id === dragonId
              ? {
                  ...u,
                  invisibleTurns: 2,
                  invisibleLastPos: { ...curThestral.pos },
                  cooldowns: { ...u.cooldowns, thestral_invis: 5 },
                }
              : u
          );
          setUnits(localUnits);
          sfx.portalOpen();
          spawnVfx('portal_burst', 'air', curThestral.pos, curThestral.pos);
          spawnPopup(curThestral.pos, '¡INVISIBLE (2T)!', 'status');
          addLog(
            `¡${curThestral.name} se desvanece en las sombras durante 2 turnos (CD 5 turnos)!`,
            'enemy',
            'air'
          );
          await sleep(320);
          if (battleTokenRef.current !== token) return;
        }
      }

      // Custom Carrot-planting & Teleport + Pull + Heal + 33% 1-turn Beast transformation AI for Conejo Unicornio (unicorn_bunny)
      if (dragon.dragonVariant === 'unicorn_bunny') {
        const prevCarrots = carrotsRef.current;
        const freshFreeTiles: GridPos[] = [];
        const fallbackFreeTiles: GridPos[] = [];
        for (let y = 0; y < GRID_ROWS; y++) {
          for (let x = 0; x < GRID_COLS; x++) {
            const p = { x, y };
            if (isObstacle(p, aiObstacles)) continue;
            if (unitAt(p, localUnits)) continue;
            if (bombAt(p, bombsRef.current)) continue;
            if (portalAt(p, portalsRef.current)) continue;
            fallbackFreeTiles.push(p);
            if (!prevCarrots.some((c) => c.x === x && c.y === y)) {
              freshFreeTiles.push(p);
            }
          }
        }
        // Always place exactly 3 carrots per turn, repositioning old ones instead of stacking more
        const pool = freshFreeTiles.length >= 3 ? [...freshFreeTiles] : [...fallbackFreeTiles];
        const nextCarrots: GridPos[] = [];
        const countToPlace = Math.min(3, pool.length);
        for (let i = 0; i < countToPlace; i++) {
          const rIdx = Math.floor(Math.random() * pool.length);
          nextCarrots.push(pool.splice(rIdx, 1)[0]);
        }
        const hadPrev = prevCarrots.length > 0;
        if (nextCarrots.length > 0) {
          carrotsRef.current = nextCarrots;
          setCarrots(nextCarrots);
          sfx.heal();
          for (const cp of nextCarrots) {
            spawnVfx('heal', 'earth', dragon.pos, cp);
          }
          spawnPopup(dragon.pos, hadPrev ? '3 ZANAHORIAS MOVIDAS' : '3 ZANAHORIAS PLANTADAS', 'heal');
          addLog(
            hadPrev
              ? `${dragon.name} cambia de posición sus ${nextCarrots.length} zanahorias bajo tierra.`
              : `${dragon.name} planta ${nextCarrots.length} zanahorias bajo tierra en la arena.`,
            'enemy',
            'earth'
          );
          await sleep(320);
          if (battleTokenRef.current !== token) return;
        }

        // Teleport to one of the 3 carrots (preferring closest to a visible hero!), pull it out of the ground, heal, and 33% chance to transform into Beast for 1 turn!
        const availableCarrots = nextCarrots.filter(
          (c) => !isObstacle(c, aiObstacles) && !localUnits.some((u) => u.alive && u.pos.x === c.x && u.pos.y === c.y)
        );
        if (availableCarrots.length > 0) {
          const curSmokeB = smokeZoneRef.current;
          const visHeroes = localUnits.filter(
            (u) =>
              u.alive &&
              u.team === 'player' &&
              !u.isShadowClone &&
              !isTileInSmoke(u.pos, curSmokeB, shurikenMarkRef.current)
          );
          let chosenCarrot = availableCarrots[Math.floor(Math.random() * availableCarrots.length)];
          if (visHeroes.length > 0) {
            let bestDist = Infinity;
            for (const c of availableCarrots) {
              const minD = Math.min(...visHeroes.map((h) => manhattan(c, h.pos)));
              if (minD < bestDist) {
                bestDist = minD;
                chosenCarrot = c;
              }
            }
          }

          const originPos = { ...dragon.pos };
          sfx.portalOpen();
          spawnVfx('portal_burst', 'earth', originPos, chosenCarrot);
          await sleep(220);
          if (battleTokenRef.current !== token) return;

          // Pull the carrot out of the ground (remove it from board)
          const remainingCarrots = nextCarrots.filter((c) => !(c.x === chosenCarrot.x && c.y === chosenCarrot.y));
          carrotsRef.current = remainingCarrots;
          setCarrots(remainingCarrots);

          const curBunny = localUnits.find((u) => u.id === dragonId) ?? dragon;
          const healAmt = Math.max(25, Math.round(curBunny.maxHp * 0.14));
          const healedHp = Math.min(curBunny.maxHp, curBunny.hp + healAmt);
          const transformedNow = !curBunny.bunnyBeastMode && Math.random() < 0.33;
          const nextStatuses = transformedNow
            ? [...curBunny.statuses.filter((s) => s.type !== 'fury'), { type: 'fury' as const, turns: 1, value: 20 }]
            : curBunny.statuses;
          const nextMaxPm = transformedNow ? curBunny.maxPm + 2 : curBunny.maxPm;
          const nextPm = transformedNow ? curBunny.pm + 2 : curBunny.pm;
          const nextName = transformedNow ? 'Conejo Bestia' : curBunny.name;
          const facingTp: 'left' | 'right' =
            chosenCarrot.x > originPos.x ? 'right' : chosenCarrot.x < originPos.x ? 'left' : curBunny.facing;

          localUnits = localUnits.map((u) =>
            u.id === dragonId
              ? {
                  ...u,
                  pos: { ...chosenCarrot },
                  facing: facingTp,
                  hp: healedHp,
                  statuses: nextStatuses,
                  maxPm: nextMaxPm,
                  pm: nextPm,
                  name: nextName,
                  bunnyBeastMode: transformedNow ? true : u.bunnyBeastMode,
                  title: transformedNow ? 'Unicornio Bestia' : u.title,
                }
              : u
          );
          setUnits(localUnits);
          spawnVfx('heal', 'earth', chosenCarrot, chosenCarrot);
          spawnPopup(chosenCarrot, `ARRANCA +${healAmt} PV`, 'heal');
          addLog(`${curBunny.name} se teletransporta, arranca una zanahoria de la tierra y recupera +${healAmt} PV.`, 'enemy', 'earth');

          if (transformedNow) {
            await sleep(260);
            if (battleTokenRef.current !== token) return;
            sfx.dragonRoar();
            triggerHeavyShake();
            spawnVfx('explosion', 'fire', chosenCarrot, chosenCarrot);
            spawnPopup(chosenCarrot, '¡BESTIA! +20% DAÑO · +2 PM (1T)', 'crit');
            addLog(`¡La zanahoria despierta a ${nextName}! Se transforma durante 1 turno (+20% daño y +2 PM).`, 'enemy', 'fire');
          }
          await sleep(320);
          if (battleTokenRef.current !== token) return;
        }

        // 1. Ranged attack (ALWAYS: both normal Conejo Unicornio and transformed Conejo Bestia)
        const curBunnyAfterTp = localUnits.find((u) => u.id === dragonId && u.alive);
        const isBeast = Boolean(curBunnyAfterTp?.bunnyBeastMode);
        if (curBunnyAfterTp) {
          const curSmokeR = smokeZoneRef.current;
          const rangedCandidates = localUnits
            .filter(
              (u) =>
                u.alive &&
                u.team === 'player' &&
                !u.isShadowClone &&
                !isTileInSmoke(u.pos, curSmokeR, shurikenMarkRef.current) &&
                manhattan(curBunnyAfterTp.pos, u.pos) <= 8
            )
            .sort((a, b) => manhattan(curBunnyAfterTp.pos, a.pos) - manhattan(curBunnyAfterTp.pos, b.pos));

          const rangedTarget = rangedCandidates[0];
          if (rangedTarget) {
            const dist = manhattan(curBunnyAfterTp.pos, rangedTarget.pos);
            const facingR: 'left' | 'right' =
              rangedTarget.pos.x >= curBunnyAfterTp.pos.x ? 'right' : 'left';
            localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing: facingR } : u));
            setUnits(localUnits);
            triggerAttackAnim(dragonId);
            sfx.earth();
            spawnVfx('breath', 'earth', curBunnyAfterTp.pos, rangedTarget.pos);
            spawnVfx('elem_rock_pillar', 'earth', curBunnyAfterTp.pos, rangedTarget.pos);
            await sleep(240);
            if (battleTokenRef.current !== token) return;

            const rangedDmg = computeDamage({
              baseDamage: isBeast ? 24 : 22,
              attacker: curBunnyAfterTp,
              defender: rangedTarget,
              element: 'earth',
              distance: dist,
            });
            const { shieldAbsorb: rShieldAbsorb, nextHp: rNextHp, nextShield: rNextShield } = applyEnemyShieldAndHpDamage(rangedTarget, rangedDmg.amount, false);

            localUnits = localUnits.map((u) =>
              u.id === rangedTarget.id
                ? { ...u, hp: rNextHp, shield: rNextShield, alive: rNextHp > 0 }
                : u
            );
            setUnits(localUnits);
            flashUnit(rangedTarget.id);
            if (rangedDmg.isCrit || isBeast) triggerShake();

            spawnPopup(rangedTarget.pos, isBeast ? '¡DISPARO BESTIA!' : '¡ZANAHORIAZO!', 'status');
            spawnPopup(
              rangedTarget.pos,
              `-${rangedDmg.amount}${rangedDmg.isCrit ? '!' : ''}`,
              rangedDmg.isCrit || isBeast ? 'crit' : 'damage'
            );
            addLog(
              `${curBunnyAfterTp.name} lanza un ataque a distancia contra ${rangedTarget.name} (-${rangedDmg.amount}${rShieldAbsorb > 0 ? `, ${rShieldAbsorb} escudo` : ''}).`,
              'enemy',
              'earth'
            );

            await sleep(340);
            if (battleTokenRef.current !== token) return;

            const rangedOutcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
            if (rangedOutcome === 'defeat') {
              sfx.defeat();
              setPhase('defeat');
              return;
            }
          }
        }

        // 2. When transformed (Conejo Bestia): move with +2 PM boost and perform 1 stronger melee attack
        if (isBeast) {
          const curBunnyMove = localUnits.find((u) => u.id === dragonId && u.alive);
          const curSmokeM = smokeZoneRef.current;
          const meleeHeroes = localUnits.filter(
            (u) =>
              u.alive &&
              u.team === 'player' &&
              !u.isShadowClone &&
              !isTileInSmoke(u.pos, curSmokeM, shurikenMarkRef.current)
          );

          if (curBunnyMove && meleeHeroes.length > 0) {
            const reachable = computeReachableTiles(
              curBunnyMove,
              localUnits,
              aiObstacles,
              portalsRef.current,
              bombsRef.current
            );

            // Evaluate current position + all reachable tiles: prioritize reaching melee (dist === 1) with lowest path cost, else get as close as possible
            let bestPath: GridPos[] = [curBunnyMove.pos];
            let bestCanMelee = meleeHeroes.some((h) => manhattan(curBunnyMove.pos, h.pos) === 1);
            let bestMinDist = Math.min(...meleeHeroes.map((h) => manhattan(curBunnyMove.pos, h.pos)));
            let bestCost = 0;

            for (const [key, entry] of reachable.entries()) {
              const [sx, sy] = key.split(',').map(Number);
              const tile = { x: sx, y: sy };
              const minD = Math.min(...meleeHeroes.map((h) => manhattan(tile, h.pos)));
              const canMelee = minD === 1;
              const isBetter =
                (canMelee && !bestCanMelee) ||
                (canMelee && bestCanMelee && entry.cost < bestCost) ||
                (!canMelee &&
                  !bestCanMelee &&
                  (minD < bestMinDist || (minD === bestMinDist && entry.cost < bestCost)));
              if (isBetter) {
                bestCanMelee = canMelee;
                bestMinDist = minD;
                bestCost = entry.cost;
                bestPath = entry.path;
              }
            }

            if (bestPath.length > 1) {
              const activeOwnerAtkB = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
              const glyphsB = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, activeOwnerAtkB);
              for (let i = 1; i < bestPath.length; i++) {
                if (battleTokenRef.current !== token) return;
                const nextStep = bestPath[i];
                const prevX = localUnits.find((u) => u.id === dragonId)?.pos.x ?? nextStep.x;
                localUnits = localUnits.map((u) =>
                  u.id === dragonId
                    ? {
                        ...u,
                        pos: { ...nextStep },
                        pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + 1,
                        facing: nextStep.x > prevX ? 'right' : nextStep.x < prevX ? 'left' : u.facing,
                      }
                    : u
                );
                setUnits(localUnits);
                triggerHopAnim(dragonId);
                sfx.step();
                await sleep(175);

                const gTile = glyphsB.tiles.get(posKey(nextStep));
                if (gTile) {
                  const curDragon = localUnits.find((u) => u.id === dragonId && u.alive);
                  if (curDragon) {
                    const shieldAbs = Math.min(curDragon.shield, gTile.damage);
                    const nextHp = Math.max(0, curDragon.hp - (gTile.damage - shieldAbs));
                    localUnits = localUnits.map((u) =>
                      u.id === dragonId
                        ? {
                            ...u,
                            hp: nextHp,
                            shield: curDragon.shield - shieldAbs,
                            alive: nextHp > 0,
                            statuses: applyGlyphWeaken(u.statuses, gTile.element),
                          }
                        : u
                    );
                    setUnits(localUnits);
                    flashUnit(dragonId);
                    triggerShake();
                    if (gTile.element === 'fire') sfx.fire();
                    else sfx.air();
                    spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, nextStep, nextStep);
                    spawnPopup(nextStep, `GLIFO -${gTile.damage} · -15%`, 'crit');
                    addLog(
                      `${curDragon.name} cruza un Glifo (${gTile.isDiagonal ? 'diagonal' : 'recto'}) (-${gTile.damage} y -15% daño).`,
                      'player',
                      gTile.element
                    );
                    await sleep(220);
                    if (nextHp <= 0) {
                      const gOutcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
                      if (gOutcome === 'stage_clear') {
                        sfx.victory();
                        setPhase('stage_clear');
                        return;
                      }
                      if (gOutcome === 'victory') {
                        applyVictoryRewards(dungeon);
                        setPhase('victory');
                        return;
                      }
                      advanceTurnRef.current();
                      return;
                    }
                  }
                }
              }
            }

            // Stronger close-range melee attack if adjacent to a visible hero
            const freshMeleeBunny = localUnits.find((u) => u.id === dragonId && u.alive);
            if (freshMeleeBunny) {
              const adjTarget = localUnits
                .filter(
                  (u) =>
                    u.alive &&
                    u.team === 'player' &&
                    !u.isShadowClone &&
                    !isTileInSmoke(u.pos, smokeZoneRef.current, shurikenMarkRef.current) &&
                    manhattan(freshMeleeBunny.pos, u.pos) === 1
                )
                .sort((a, b) => a.hp - b.hp)[0];

              if (adjTarget) {
                const facingM: 'left' | 'right' =
                  adjTarget.pos.x >= freshMeleeBunny.pos.x ? 'right' : 'left';
                localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing: facingM } : u));
                setUnits(localUnits);
                triggerAttackAnim(dragonId);
                sfx.dragonRoar();
                triggerHeavyShake();
                spawnVfx('beast_big_bite', 'earth', freshMeleeBunny.pos, adjTarget.pos);
                await sleep(230);
                if (battleTokenRef.current !== token) return;

                const meleeDmg = computeDamage({
                  baseDamage: 38,
                  attacker: freshMeleeBunny,
                  defender: adjTarget,
                  element: 'earth',
                  distance: 1,
                });
                const { shieldAbsorb: mShieldAbsorb, nextHp: mNextHp, nextShield: mNextShield } = applyEnemyShieldAndHpDamage(adjTarget, meleeDmg.amount, false);

                localUnits = localUnits.map((u) =>
                  u.id === adjTarget.id
                    ? { ...u, hp: mNextHp, shield: mNextShield, alive: mNextHp > 0 }
                    : u
                );
                setUnits(localUnits);
                flashUnit(adjTarget.id);
                spawnPopup(adjTarget.pos, '¡ZARPAZO BESTIA!', 'status');
                spawnPopup(adjTarget.pos, `-${meleeDmg.amount}${meleeDmg.isCrit ? '!' : ''}`, 'crit');
                addLog(
                  `¡${freshMeleeBunny.name} embiste de cerca a ${adjTarget.name} con un golpe brutal (-${meleeDmg.amount}${mShieldAbsorb > 0 ? `, ${mShieldAbsorb} escudo` : ''})!`,
                  'enemy',
                  'earth'
                );

                await sleep(380);
                if (battleTokenRef.current !== token) return;

                const meleeOutcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
                if (meleeOutcome === 'defeat') {
                  sfx.defeat();
                  setPhase('defeat');
                  return;
                }
              }
            }
          }
        }

        if (battleTokenRef.current !== token) return;
        advanceTurnRef.current();
        return;
      }

      // Custom Charging Line-Rush AI for Alce Místico (mystic_elk)
      // Starts charging a straight-line rush; each turn it doesn't trigger it, stacks +15% damage up to +105% max!
      if (dragon.dragonVariant === 'mystic_elk') {
        const curSmokeElk = smokeZoneRef.current;
        const visibleHeroes = localUnits.filter(
          (u) =>
            u.alive &&
            u.team === 'player' &&
            !u.isShadowClone &&
            !isTileInSmoke(u.pos, curSmokeElk, shurikenMarkRef.current)
        );
        const prevCharge = dragon.elkChargeBonus ?? 0;

        const findLineChargeTarget = (origin: GridPos): {
          hero: Unit;
          path: GridPos[];
          stopPos: GridPos;
          dist: number;
        } | null => {
          const dirs: GridPos[] = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 },
          ];
          let best: { hero: Unit; path: GridPos[]; stopPos: GridPos; dist: number } | null = null;
          for (const dir of dirs) {
            const linePath: GridPos[] = [];
            let cx = origin.x + dir.x;
            let cy = origin.y + dir.y;
            let step = 1;
            while (inBounds({ x: cx, y: cy })) {
              if (isObstacle({ x: cx, y: cy }, aiObstacles)) break;
              const occ = localUnits.find(
                (u) => u.alive && u.id !== dragonId && u.pos.x === cx && u.pos.y === cy
              );
              if (occ) {
                if (
                  occ.team === 'player' &&
                  !occ.isShadowClone &&
                  !isTileInSmoke(occ.pos, curSmokeElk, shurikenMarkRef.current)
                ) {
                  const stopPos = linePath.length > 0 ? linePath[linePath.length - 1] : { ...origin };
                  if (!best || step < best.dist) {
                    best = { hero: occ, path: linePath, stopPos, dist: step };
                  }
                }
                break;
              }
              linePath.push({ x: cx, y: cy });
              cx += dir.x;
              cy += dir.y;
              step++;
            }
          }
          return best;
        };

        const lineHit = prevCharge > 0 ? findLineChargeTarget(dragon.pos) : null;

        if (lineHit) {
          // ACTIVATE THE CHARGED LINE RUSH!
          const startPos = { ...dragon.pos };
          const facingCharge: 'left' | 'right' =
            lineHit.hero.pos.x > startPos.x ? 'right' : lineHit.hero.pos.x < startPos.x ? 'left' : dragon.facing;
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing: facingCharge } : u));
          setUnits(localUnits);
          sfx.dragonRoar();
          spawnPopup(startPos, `¡EMBESTIDA +${prevCharge}%!`, 'crit');
          addLog(
            `¡${dragon.name} desata su embestida en línea cargada (+${prevCharge}% de daño) contra ${lineHit.hero.name}!`,
            'enemy',
            'earth'
          );

          const activeOwnerAtkE = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
          const glyphsE = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, activeOwnerAtkE);

          for (const stepTile of lineHit.path) {
            if (battleTokenRef.current !== token) return;
            localUnits = localUnits.map((u) =>
              u.id === dragonId
                ? {
                    ...u,
                    pos: { ...stepTile },
                    pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + 1,
                  }
                : u
            );
            setUnits(localUnits);
            triggerHopAnim(dragonId);
            sfx.step();
            await sleep(95);

            const gTile = glyphsE.tiles.get(posKey(stepTile));
            if (gTile) {
              const curElk = localUnits.find((u) => u.id === dragonId && u.alive);
              if (curElk) {
                const shieldAbs = Math.min(curElk.shield, gTile.damage);
                const nextHp = Math.max(0, curElk.hp - (gTile.damage - shieldAbs));
                localUnits = localUnits.map((u) =>
                  u.id === dragonId
                    ? {
                        ...u,
                        hp: nextHp,
                        shield: curElk.shield - shieldAbs,
                        alive: nextHp > 0,
                        statuses: applyGlyphWeaken(u.statuses, gTile.element),
                        elkChargeBonus: nextHp <= 0 ? 0 : u.elkChargeBonus,
                      }
                    : u
                );
                setUnits(localUnits);
                flashUnit(dragonId);
                triggerShake();
                if (gTile.element === 'fire') sfx.fire();
                else sfx.air();
                spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, stepTile, stepTile);
                spawnPopup(stepTile, `GLIFO -${gTile.damage} · -15%`, 'crit');
                if (nextHp <= 0) {
                  const gOut = checkBattleOutcome(localUnits, dungeon, stageIdx);
                  if (gOut === 'stage_clear') {
                    sfx.victory();
                    setPhase('stage_clear');
                    return;
                  }
                  if (gOut === 'victory') {
                    applyVictoryRewards(dungeon);
                    setPhase('victory');
                    return;
                  }
                  advanceTurnRef.current();
                  return;
                }
              }
            }
          }

          // Impact! Deal boosted damage and reset elk charge to 0
          const freshElk = localUnits.find((u) => u.id === dragonId && u.alive);
          const freshTarget = localUnits.find((u) => u.id === lineHit.hero.id && u.alive);
          if (freshElk && freshTarget) {
            triggerAttackAnim(dragonId);
            triggerHeavyShake();
            sfx.earth();
            spawnVfx('spartan_fire_charge', 'earth', startPos, freshTarget.pos);
            spawnVfx('elem_rock_pillar', 'earth', freshElk.pos, freshTarget.pos);
            await sleep(220);
            if (battleTokenRef.current !== token) return;

            const chargeMult = 1 + prevCharge / 100;
            const rushDmg = computeDamage({
              baseDamage: Math.round(30 * chargeMult),
              attacker: freshElk,
              defender: freshTarget,
              element: 'earth',
              distance: 1,
            });
            const { shieldAbsorb, nextHp, nextShield } = applyEnemyShieldAndHpDamage(freshTarget, rushDmg.amount, false);

            localUnits = localUnits.map((u) => {
              if (u.id === freshTarget.id) {
                return { ...u, hp: nextHp, shield: nextShield, alive: nextHp > 0 };
              }
              if (u.id === dragonId) {
                return { ...u, elkChargeBonus: 0 };
              }
              return u;
            });
            setUnits(localUnits);
            flashUnit(freshTarget.id);
            spawnPopup(freshTarget.pos, `EMBESTIDA +${prevCharge}%`, 'status');
            spawnPopup(freshTarget.pos, `-${rushDmg.amount}${rushDmg.isCrit ? '!' : ''}`, 'crit');
            addLog(
              `¡${freshElk.name} arrolla a ${freshTarget.name} (-${rushDmg.amount}${shieldAbsorb > 0 ? `, ${shieldAbsorb} escudo` : ''}) y reinicia su carga!`,
              'enemy',
              'earth'
            );

            await sleep(380);
            if (battleTokenRef.current !== token) return;

            const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
            if (out === 'defeat') {
              sfx.defeat();
              setPhase('defeat');
              return;
            }
          } else {
            localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, elkChargeBonus: 0 } : u));
            setUnits(localUnits);
          }
        } else {
          // Charge NOT triggered: accumulate +15% up to 105% max!
          const nextCharge = Math.min(105, prevCharge + 15);
          localUnits = localUnits.map((u) =>
            u.id === dragonId ? { ...u, elkChargeBonus: nextCharge } : u
          );
          setUnits(localUnits);
          sfx.earth();
          spawnVfx('heal', 'earth', dragon.pos, dragon.pos);
          spawnPopup(
            dragon.pos,
            prevCharge === 0
              ? 'CARGA EMBESTIDA +15%'
              : nextCharge >= 105
                ? '¡CARGA MÁX +105%!'
                : `CARGA +15% (+${nextCharge}%)`,
            nextCharge >= 75 ? 'crit' : 'status'
          );
          addLog(
            prevCharge === 0
              ? `${dragon.name} empieza a cargar una embestida en línea (+15% de daño).`
              : nextCharge === prevCharge
                ? `${dragon.name} mantiene su embestida al máximo (+105% de daño).`
                : `${dragon.name} no activa la embestida y acumula más fuerza (+15% → +${nextCharge}% de daño).`,
            'enemy',
            'earth'
          );
          await sleep(320);
          if (battleTokenRef.current !== token) return;

          // Reposition to try lining up on the same row/column as a visible hero
          const curElkMove = localUnits.find((u) => u.id === dragonId && u.alive);
          if (curElkMove && visibleHeroes.length > 0) {
            const reachable = computeReachableTiles(
              curElkMove,
              localUnits,
              aiObstacles,
              portalsRef.current,
              bombsRef.current
            );

            const hasClearLineFrom = (p: GridPos): boolean => {
              const dirs: GridPos[] = [
                { x: 1, y: 0 },
                { x: -1, y: 0 },
                { x: 0, y: 1 },
                { x: 0, y: -1 },
              ];
              for (const d of dirs) {
                let cx = p.x + d.x;
                let cy = p.y + d.y;
                while (inBounds({ x: cx, y: cy })) {
                  if (isObstacle({ x: cx, y: cy }, aiObstacles)) break;
                  const occ = localUnits.find(
                    (u) => u.alive && u.id !== dragonId && u.pos.x === cx && u.pos.y === cy
                  );
                  if (occ) {
                    if (
                      occ.team === 'player' &&
                      !occ.isShadowClone &&
                      !isTileInSmoke(occ.pos, curSmokeElk, shurikenMarkRef.current)
                    ) {
                      return true;
                    }
                    break;
                  }
                  cx += d.x;
                  cy += d.y;
                }
              }
              return false;
            };

            let bestPath: GridPos[] = [curElkMove.pos];
            let bestAligned = hasClearLineFrom(curElkMove.pos);
            let bestDist = Math.min(...visibleHeroes.map((h) => manhattan(curElkMove.pos, h.pos)));
            let bestCost = 0;

            for (const [key, entry] of reachable.entries()) {
              const [sx, sy] = key.split(',').map(Number);
              const tile = { x: sx, y: sy };
              const aligned = hasClearLineFrom(tile);
              const d = Math.min(...visibleHeroes.map((h) => manhattan(tile, h.pos)));
              const isBetter =
                (aligned && !bestAligned) ||
                (aligned === bestAligned && (d < bestDist || (d === bestDist && entry.cost < bestCost)));
              if (isBetter) {
                bestAligned = aligned;
                bestDist = d;
                bestCost = entry.cost;
                bestPath = entry.path;
              }
            }

            if (bestPath.length > 1) {
              const activeOwnerAtkE = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
              const glyphsE = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, activeOwnerAtkE);
              for (let i = 1; i < bestPath.length; i++) {
                if (battleTokenRef.current !== token) return;
                const nextStep = bestPath[i];
                const prevX = localUnits.find((u) => u.id === dragonId)?.pos.x ?? nextStep.x;
                localUnits = localUnits.map((u) =>
                  u.id === dragonId
                    ? {
                        ...u,
                        pos: { ...nextStep },
                        pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + 1,
                        facing: nextStep.x > prevX ? 'right' : nextStep.x < prevX ? 'left' : u.facing,
                      }
                    : u
                );
                setUnits(localUnits);
                triggerHopAnim(dragonId);
                sfx.step();
                await sleep(165);

                const gTile = glyphsE.tiles.get(posKey(nextStep));
                if (gTile) {
                  const curDragon = localUnits.find((u) => u.id === dragonId && u.alive);
                  if (curDragon) {
                    const shieldAbs = Math.min(curDragon.shield, gTile.damage);
                    const nextHp = Math.max(0, curDragon.hp - (gTile.damage - shieldAbs));
                    localUnits = localUnits.map((u) =>
                      u.id === dragonId
                        ? {
                            ...u,
                            hp: nextHp,
                            shield: curDragon.shield - shieldAbs,
                            alive: nextHp > 0,
                            statuses: applyGlyphWeaken(u.statuses, gTile.element),
                          }
                        : u
                    );
                    setUnits(localUnits);
                    flashUnit(dragonId);
                    triggerShake();
                    if (gTile.element === 'fire') sfx.fire();
                    else sfx.air();
                    spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, nextStep, nextStep);
                    spawnPopup(nextStep, `GLIFO -${gTile.damage} · -15%`, 'crit');
                    await sleep(220);
                    if (nextHp <= 0) {
                      const gOut = checkBattleOutcome(localUnits, dungeon, stageIdx);
                      if (gOut === 'stage_clear') {
                        sfx.victory();
                        setPhase('stage_clear');
                        return;
                      }
                      if (gOut === 'victory') {
                        applyVictoryRewards(dungeon);
                        setPhase('victory');
                        return;
                      }
                      advanceTurnRef.current();
                      return;
                    }
                  }
                }
              }
            }
          }
        }

        if (battleTokenRef.current !== token) return;
        advanceTurnRef.current();
        return;
      }

      // Custom Magical Horn Pull + Close-Range Claws & Fangs AI for Tigre Blanco de Ojos Azules (white_tiger)
      if (dragon.dragonVariant === 'white_tiger') {
        const curSmokeTiger = smokeZoneRef.current;
        const getVisibleHeroes = () =>
          localUnits.filter(
            (u) =>
              u.alive &&
              u.team === 'player' &&
              !u.isShadowClone &&
              !isTileInSmoke(u.pos, curSmokeTiger, shurikenMarkRef.current)
          );

        // 1. Magical Horns Pull: pull a visible hero (distance 2..7) toward the tiger!
        const pullCandidates = getVisibleHeroes()
          .filter((h) => {
            const d = manhattan(dragon.pos, h.pos);
            return d >= 2 && d <= 7;
          })
          .sort((a, b) => manhattan(dragon.pos, a.pos) - manhattan(dragon.pos, b.pos));

        if (pullCandidates.length > 0) {
          const pullTarget = pullCandidates[0];
          const adjTiles: GridPos[] = [
            { x: dragon.pos.x + 1, y: dragon.pos.y },
            { x: dragon.pos.x - 1, y: dragon.pos.y },
            { x: dragon.pos.x, y: dragon.pos.y + 1 },
            { x: dragon.pos.x, y: dragon.pos.y - 1 },
          ].filter(
            (p) =>
              inBounds(p) &&
              !isObstacle(p, aiObstacles) &&
              !localUnits.some((u) => u.alive && u.pos.x === p.x && u.pos.y === p.y)
          );

          let destTile: GridPos | null = null;
          if (adjTiles.length > 0) {
            adjTiles.sort((a, b) => manhattan(a, pullTarget.pos) - manhattan(b, pullTarget.pos));
            destTile = adjTiles[0];
          } else {
            // Fallback: pick any free tile closer to tiger than hero currently is
            const curDist = manhattan(dragon.pos, pullTarget.pos);
            let bestDist = curDist;
            for (let y = 0; y < GRID_ROWS; y++) {
              for (let x = 0; x < GRID_COLS; x++) {
                const p = { x, y };
                if (isObstacle(p, aiObstacles)) continue;
                if (localUnits.some((u) => u.alive && u.pos.x === x && u.pos.y === y)) continue;
                const dToTiger = manhattan(dragon.pos, p);
                if (dToTiger < bestDist) {
                  bestDist = dToTiger;
                  destTile = p;
                }
              }
            }
          }

          if (destTile) {
            const originHeroPos = { ...pullTarget.pos };
            const tigerFacing: 'left' | 'right' =
              originHeroPos.x >= dragon.pos.x ? 'right' : 'left';
            const heroFacing: 'left' | 'right' =
              dragon.pos.x >= destTile.x ? 'right' : 'left';

            localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing: tigerFacing } : u));
            setUnits(localUnits);
            triggerAttackAnim(dragonId);
            sfx.portalOpen();
            sfx.water();
            spawnVfx('breath', 'water', dragon.pos, originHeroPos);
            spawnVfx('portal_burst', 'water', originHeroPos, destTile);
            await sleep(230);
            if (battleTokenRef.current !== token) return;

            localUnits = localUnits.map((u) =>
              u.id === pullTarget.id
                ? { ...u, pos: { ...destTile! }, facing: heroFacing }
                : u
            );
            setUnits(localUnits);
            triggerHopAnim(pullTarget.id);
            flashUnit(pullTarget.id);
            triggerShake();
            spawnPopup(destTile, '¡CUERNOS MÁGICOS!', 'status');
            spawnPopup(destTile, '¡ATRAÍDO!', 'status');
            addLog(
              `¡${dragon.name} hace brillar sus cuernos mágicos y atrae a ${pullTarget.name} hacia sus garras!`,
              'enemy',
              'water'
            );
            await sleep(320);
            if (battleTokenRef.current !== token) return;
          }
        }

        // 2. Move toward closest visible hero if not yet adjacent
        const curTigerMove = localUnits.find((u) => u.id === dragonId && u.alive);
        const visForMove = getVisibleHeroes();
        if (
          curTigerMove &&
          visForMove.length > 0 &&
          !visForMove.some((h) => manhattan(curTigerMove.pos, h.pos) === 1)
        ) {
          const reachable = computeReachableTiles(
            curTigerMove,
            localUnits,
            aiObstacles,
            portalsRef.current,
            bombsRef.current
          );
          let bestPath: GridPos[] = [curTigerMove.pos];
          let bestCanMelee = false;
          let bestMinDist = Math.min(...visForMove.map((h) => manhattan(curTigerMove.pos, h.pos)));
          let bestCost = 0;

          for (const [key, entry] of reachable.entries()) {
            const [sx, sy] = key.split(',').map(Number);
            const tile = { x: sx, y: sy };
            const minD = Math.min(...visForMove.map((h) => manhattan(tile, h.pos)));
            const canMelee = minD === 1;
            const isBetter =
              (canMelee && !bestCanMelee) ||
              (canMelee && bestCanMelee && entry.cost < bestCost) ||
              (!canMelee &&
                !bestCanMelee &&
                (minD < bestMinDist || (minD === bestMinDist && entry.cost < bestCost)));
            if (isBetter) {
              bestCanMelee = canMelee;
              bestMinDist = minD;
              bestCost = entry.cost;
              bestPath = entry.path;
            }
          }

          if (bestPath.length > 1) {
            const activeOwnerAtkT = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
            const glyphsT = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, activeOwnerAtkT);
            for (let i = 1; i < bestPath.length; i++) {
              if (battleTokenRef.current !== token) return;
              const nextStep = bestPath[i];
              const prevX = localUnits.find((u) => u.id === dragonId)?.pos.x ?? nextStep.x;
              localUnits = localUnits.map((u) =>
                u.id === dragonId
                  ? {
                      ...u,
                      pos: { ...nextStep },
                      pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + 1,
                      facing: nextStep.x > prevX ? 'right' : nextStep.x < prevX ? 'left' : u.facing,
                    }
                  : u
              );
              setUnits(localUnits);
              triggerHopAnim(dragonId);
              sfx.step();
              await sleep(165);

              const gTile = glyphsT.tiles.get(posKey(nextStep));
              if (gTile) {
                const curDragon = localUnits.find((u) => u.id === dragonId && u.alive);
                if (curDragon) {
                  const shieldAbs = Math.min(curDragon.shield, gTile.damage);
                  const nextHp = Math.max(0, curDragon.hp - (gTile.damage - shieldAbs));
                  localUnits = localUnits.map((u) =>
                    u.id === dragonId
                      ? {
                          ...u,
                          hp: nextHp,
                          shield: curDragon.shield - shieldAbs,
                          alive: nextHp > 0,
                          statuses: applyGlyphWeaken(u.statuses, gTile.element),
                        }
                      : u
                  );
                  setUnits(localUnits);
                  flashUnit(dragonId);
                  triggerShake();
                  if (gTile.element === 'fire') sfx.fire();
                  else sfx.air();
                  spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, nextStep, nextStep);
                  spawnPopup(nextStep, `GLIFO -${gTile.damage} · -15%`, 'crit');
                  await sleep(220);
                  if (nextHp <= 0) {
                    const gOut = checkBattleOutcome(localUnits, dungeon, stageIdx);
                    if (gOut === 'stage_clear') {
                      sfx.victory();
                      setPhase('stage_clear');
                      return;
                    }
                    if (gOut === 'victory') {
                      applyVictoryRewards(dungeon);
                      setPhase('victory');
                      return;
                    }
                    advanceTurnRef.current();
                    return;
                  }
                }
              }
            }
          }
        }

        // 3. Close-range combo: Claws (Garras) + Fangs (Dientes/Colmillos)
        const freshTiger = localUnits.find((u) => u.id === dragonId && u.alive);
        if (freshTiger) {
          const adjTarget = getVisibleHeroes()
            .filter((h) => manhattan(freshTiger.pos, h.pos) === 1)
            .sort((a, b) => a.hp - b.hp)[0];

          if (adjTarget) {
            const facingAtk: 'left' | 'right' =
              adjTarget.pos.x >= freshTiger.pos.x ? 'right' : 'left';
            localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing: facingAtk } : u));
            setUnits(localUnits);

            // Strike 1: Garras (Claws)
            triggerAttackAnim(dragonId);
            sfx.water();
            spawnVfx('slash', 'water', freshTiger.pos, adjTarget.pos);
            await sleep(180);
            if (battleTokenRef.current !== token) return;

            const clawDmg = computeDamage({
              baseDamage: 20,
              attacker: freshTiger,
              defender: adjTarget,
              element: 'water',
              distance: 1,
            });
            const { shieldAbsorb: cShieldAbs, nextHp: cNextHp, nextShield: cNextShield } = applyEnemyShieldAndHpDamage(adjTarget, clawDmg.amount, false);

            localUnits = localUnits.map((u) =>
              u.id === adjTarget.id
                ? { ...u, hp: cNextHp, shield: cNextShield, alive: cNextHp > 0 }
                : u
            );
            setUnits(localUnits);
            flashUnit(adjTarget.id);
            triggerShake();
            spawnPopup(adjTarget.pos, '¡GARRAS!', 'status');
            spawnPopup(
              adjTarget.pos,
              `-${clawDmg.amount}${clawDmg.isCrit ? '!' : ''}`,
              clawDmg.isCrit ? 'crit' : 'damage'
            );
            addLog(
              `${freshTiger.name} desgarra de cerca a ${adjTarget.name} con sus garras (-${clawDmg.amount}${cShieldAbs > 0 ? `, ${cShieldAbs} escudo` : ''}).`,
              'enemy',
              'water'
            );

            await sleep(260);
            if (battleTokenRef.current !== token) return;

            const clawOutcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
            if (clawOutcome === 'defeat') {
              sfx.defeat();
              setPhase('defeat');
              return;
            }

            // Strike 2: Colmillos / Dientes (Fangs bite)
            const freshTarget2 = localUnits.find((u) => u.id === adjTarget.id && u.alive);
            if (freshTarget2) {
              triggerAttackAnim(dragonId);
              sfx.dragonRoar();
              triggerHeavyShake();
              spawnVfx('beast_big_bite', 'water', freshTiger.pos, freshTarget2.pos);
              await sleep(220);
              if (battleTokenRef.current !== token) return;

              const biteDmg = computeDamage({
                baseDamage: 26,
                attacker: freshTiger,
                defender: freshTarget2,
                element: 'water',
                distance: 1,
              });
              const { shieldAbsorb: bShieldAbs, nextHp: bNextHp, nextShield: bNextShield } = applyEnemyShieldAndHpDamage(freshTarget2, biteDmg.amount, false);

              localUnits = localUnits.map((u) =>
                u.id === freshTarget2.id
                  ? { ...u, hp: bNextHp, shield: bNextShield, alive: bNextHp > 0 }
                  : u
              );
              setUnits(localUnits);
              flashUnit(freshTarget2.id);
              spawnPopup(freshTarget2.pos, '¡COLMILLOS!', 'status');
              spawnPopup(freshTarget2.pos, `-${biteDmg.amount}${biteDmg.isCrit ? '!' : ''}`, 'crit');
              addLog(
                `¡${freshTiger.name} muerde con sus dientes a ${freshTarget2.name} (-${biteDmg.amount}${bShieldAbs > 0 ? `, ${bShieldAbs} escudo` : ''})!`,
                'enemy',
                'water'
              );

              await sleep(360);
              if (battleTokenRef.current !== token) return;

              const biteOutcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
              if (biteOutcome === 'defeat') {
                sfx.defeat();
                setPhase('defeat');
                return;
              }
            }
          }
        }

        if (battleTokenRef.current !== token) return;
        advanceTurnRef.current();
        return;
      }

      // Custom line-rolling ball attack for Sapo Lechuga (cabbage_frog) & Sapo Lechuga Luz (light_lettuce_toad)
      if (dragon.dragonVariant === 'cabbage_frog' || dragon.dragonVariant === 'light_lettuce_toad') {
        const curSmokeFrog = smokeZoneRef.current;
        const visibleHeroes = localUnits.filter(
          (u) =>
            u.alive &&
            u.team === 'player' &&
            !u.isShadowClone &&
            !isTileInSmoke(u.pos, curSmokeFrog, shurikenMarkRef.current)
        );
        const reachable = computeReachableTiles(dragon, localUnits, aiObstacles, portalsRef.current, bombsRef.current);

        const traceRoll = (origin: GridPos, dir: GridPos): {
          line: GridPos[];
          heroesHit: Unit[];
          stopIndex: number;
          hitWall: boolean;
        } => {
          const line: GridPos[] = [];
          const heroesHit: Unit[] = [];
          let hitWall = false;
          let cx = origin.x + dir.x;
          let cy = origin.y + dir.y;
          while (inBounds({ x: cx, y: cy })) {
            if (isObstacle({ x: cx, y: cy }, aiObstacles)) {
              hitWall = true;
              break;
            }
            const pt = { x: cx, y: cy };
            line.push(pt);
            const occ = localUnits.find((u) => u.alive && u.pos.x === cx && u.pos.y === cy && u.id !== dragonId);
            if (occ && occ.team === 'player' && !occ.isShadowClone) {
              heroesHit.push(occ);
            }
            cx += dir.x;
            cy += dir.y;
          }
          // Stop on the furthest unoccupied tile before the wall / board edge so frog passes through heroes
          let stopIndex = -1;
          for (let i = line.length - 1; i >= 0; i--) {
            const tile = line[i];
            const blockedByUnit = localUnits.some(
              (u) => u.alive && u.id !== dragonId && u.pos.x === tile.x && u.pos.y === tile.y
            );
            const blockedByBomb = Boolean(bombAt(tile, bombsRef.current));
            if (!blockedByUnit && !blockedByBomb) {
              stopIndex = i;
              break;
            }
          }
          return { line, heroesHit, stopIndex, hitWall };
        };

        const dirs: GridPos[] = [
          { x: 1, y: 0 },
          { x: -1, y: 0 },
          { x: 0, y: 1 },
          { x: 0, y: -1 },
        ];
        type RollCandidate = {
          movePath: GridPos[];
          dir: GridPos;
          line: GridPos[];
          stopIndex: number;
          hitsCount: number;
          score: number;
        };
        const candidateOrigins: Array<{ pos: GridPos; path: GridPos[]; cost: number }> = [
          { pos: dragon.pos, path: [dragon.pos], cost: 0 },
        ];
        reachable.forEach((entry) => {
          const endPos = entry.path[entry.path.length - 1];
          candidateOrigins.push({ pos: endPos, path: entry.path, cost: entry.cost });
        });

        let bestRoll: RollCandidate | null = null;
        if (visibleHeroes.length > 0) {
          for (const orig of candidateOrigins) {
            for (const dir of dirs) {
              const traced = traceRoll(orig.pos, dir);
              if (traced.heroesHit.length === 0 || traced.line.length === 0 || traced.stopIndex < 0) continue;
              const hitsVisible = traced.heroesHit.filter((h) => visibleHeroes.some((vh) => vh.id === h.id)).length;
              if (hitsVisible === 0) continue;
              const score = hitsVisible * 100 + traced.stopIndex * 2 - orig.cost * 6;
              if (!bestRoll || score > bestRoll.score) {
                bestRoll = {
                  movePath: orig.path,
                  dir,
                  line: traced.line,
                  stopIndex: traced.stopIndex,
                  hitsCount: hitsVisible,
                  score,
                };
              }
            }
          }
        }

        if (bestRoll) {
          const activeOwnerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
          const glyphs = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, activeOwnerAtk);

          // Step to alignment tile first (if needed)
          if (bestRoll.movePath.length > 1) {
            for (let i = 1; i < bestRoll.movePath.length; i++) {
              if (battleTokenRef.current !== token) return;
              const nextStep = bestRoll.movePath[i];
              const prevX = localUnits.find((u) => u.id === dragonId)?.pos.x ?? nextStep.x;
              localUnits = localUnits.map((u) =>
                u.id === dragonId
                  ? {
                      ...u,
                      pos: { ...nextStep },
                      pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + 1,
                      facing: nextStep.x > prevX ? 'right' : nextStep.x < prevX ? 'left' : u.facing,
                    }
                  : u
              );
              setUnits(localUnits);
              triggerHopAnim(dragonId);
              sfx.step();
              await sleep(160);

              const gTile = glyphs.tiles.get(posKey(nextStep));
              if (gTile) {
                const curF = localUnits.find((u) => u.id === dragonId && u.alive);
                if (curF) {
                  const sAbs = Math.min(curF.shield, gTile.damage);
                  const nHp = Math.max(0, curF.hp - (gTile.damage - sAbs));
                  localUnits = localUnits.map((u) =>
                    u.id === dragonId
                      ? { ...u, hp: nHp, shield: curF.shield - sAbs, alive: nHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                      : u
                  );
                  setUnits(localUnits);
                  flashUnit(dragonId);
                  triggerShake();
                  spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, nextStep, nextStep);
                  spawnPopup(nextStep, `GLIFO -${gTile.damage}`, 'crit');
                  if (nHp <= 0) {
                    const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
                    if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
                    if (out === 'victory') { applyVictoryRewards(dungeon); setPhase('victory'); return; }
                    advanceTurnRef.current();
                    return;
                  }
                }
              }
            }
          }

          // Curl into a cabbage ball and ROLL straight through heroes until hitting the wall/edge!
          const rollStart = localUnits.find((u) => u.id === dragonId)?.pos ?? dragon.pos;
          const rollFacing: 'left' | 'right' = bestRoll.dir.x > 0 ? 'right' : bestRoll.dir.x < 0 ? 'left' : dragon.facing;
          localUnits = localUnits.map((u) =>
            u.id === dragonId ? { ...u, facing: rollFacing, portalAnim: 'cabbage_roll' } : u
          );
          setUnits(localUnits);
          triggerAttackAnim(dragonId);
          sfx.earth();
          spawnPopup(rollStart, '¡RUEDA LECHUGA!', 'status');
          addLog(`${dragon.name} se enrolla como una pelota de lechuga y rueda en línea recta.`, 'enemy', 'earth');
          await sleep(160);

          const alreadyHit = new Set<string>();
          let visualPrev = { ...rollStart };
          const rollTiles = bestRoll.line.slice(0, bestRoll.stopIndex + 1);
          const extraImpactTiles = bestRoll.line.slice(bestRoll.stopIndex + 1);

          for (let i = 0; i < rollTiles.length; i++) {
            if (battleTokenRef.current !== token) return;
            const tile = rollTiles[i];
            const occupiedNow = localUnits.find(
              (u) => u.alive && u.id !== dragonId && u.pos.x === tile.x && u.pos.y === tile.y
            );

            // Only leave visual roll trail & update position to non-overlapping tiles, or pass swiftly visually over hero
            if (!occupiedNow) {
              localUnits = localUnits.map((u) =>
                u.id === dragonId ? { ...u, pos: { ...tile }, portalAnim: 'cabbage_roll' } : u
              );
              setUnits(localUnits);
            }
            spawnVfx('cabbage_roll', 'earth', visualPrev, tile);
            visualPrev = { ...tile };
            await sleep(95);

            // Hit any player hero standing along the rolling line!
            if (occupiedNow && occupiedNow.team === 'player' && !alreadyHit.has(occupiedNow.id)) {
              alreadyHit.add(occupiedNow.id);
              const curFrog = localUnits.find((u) => u.id === dragonId) ?? dragon;
              const dmgCalc = computeDamage({
                baseDamage: 24,
                attacker: curFrog,
                defender: occupiedNow,
                element: 'earth',
                distance: Math.max(1, i + 1),
              });
              const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(occupiedNow, dmgCalc.amount, false);
              const weakened = applyCabbageWeaken(occupiedNow.statuses);
              localUnits = localUnits.map((u) =>
                u.id === occupiedNow.id
                  ? {
                      ...u,
                      hp: nextHp,
                      shield: occupiedNow.shield - shieldAbsorb,
                      alive: nextHp > 0,
                      statuses: nextHp > 0 ? weakened.next : occupiedNow.statuses,
                    }
                  : u
              );
              setUnits(localUnits);
              flashUnit(occupiedNow.id);
              triggerShake();
              sfx.earth();
              spawnPopup(
                occupiedNow.pos,
                `-${dmgCalc.amount} · -${weakened.appliedVal}% DAÑO`,
                'crit'
              );
              addLog(
                `¡${dragon.name} arrolla a ${occupiedNow.name} (-${dmgCalc.amount}) y reduce su daño en ${weakened.appliedVal}% por 2 turnos!`,
                'enemy',
                'earth'
              );
              await sleep(110);
              const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
              if (out === 'defeat') {
                sfx.defeat();
                setPhase('defeat');
                return;
              }
            }
          }

          // Also hit any hero trapped directly between final free tile and the wall!
          for (const tailTile of extraImpactTiles) {
            const victim = localUnits.find(
              (u) => u.alive && u.team === 'player' && !alreadyHit.has(u.id) && u.pos.x === tailTile.x && u.pos.y === tailTile.y
            );
            if (!victim) continue;
            alreadyHit.add(victim.id);
            const curFrog = localUnits.find((u) => u.id === dragonId) ?? dragon;
            const dmgCalc = computeDamage({
              baseDamage: 24,
              attacker: curFrog,
              defender: victim,
              element: 'earth',
              distance: Math.max(1, bestRoll.line.length),
            });
            const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(victim, dmgCalc.amount, false);
            const weakened = applyCabbageWeaken(victim.statuses);
            localUnits = localUnits.map((u) =>
              u.id === victim.id
                ? {
                    ...u,
                    hp: nextHp,
                    shield: victim.shield - shieldAbsorb,
                    alive: nextHp > 0,
                    statuses: nextHp > 0 ? weakened.next : victim.statuses,
                  }
                : u
            );
            setUnits(localUnits);
            flashUnit(victim.id);
            triggerShake();
            sfx.earth();
            spawnVfx('cabbage_roll', 'earth', visualPrev, tailTile);
            spawnPopup(victim.pos, `-${dmgCalc.amount} · -${weakened.appliedVal}% DAÑO`, 'crit');
            addLog(
              `¡${dragon.name} impacta a ${victim.name} (-${dmgCalc.amount}) y reduce su daño en ${weakened.appliedVal}% por 2 turnos!`,
              'enemy',
              'earth'
            );
            const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
            if (out === 'defeat') {
              sfx.defeat();
              setPhase('defeat');
              return;
            }
          }

          // Crash into the wall / board edge and uncurl!
          const stopPos = localUnits.find((u) => u.id === dragonId)?.pos ?? rollTiles[rollTiles.length - 1];
          localUnits = localUnits.map((u) =>
            u.id === dragonId ? { ...u, portalAnim: undefined } : u
          );
          setUnits(localUnits);
          triggerShake();
          sfx.earth();
          spawnVfx('quake', 'earth', stopPos, stopPos);
          spawnPopup(stopPos, '¡CRASH!', 'collision');
          await sleep(340);
          if (battleTokenRef.current !== token) return;
          advanceTurnRef.current();
          return;
        }
      }

      // Custom tactical AI for the 4 normal Griffin colors
      const isNormalGriffin =
        dragon.dragonVariant === 'griffin_blue' ||
        dragon.dragonVariant === 'griffin_green' ||
        dragon.dragonVariant === 'griffin_sky' ||
        dragon.dragonVariant === 'griffin_red';

      if (isNormalGriffin) {
        const variant = dragon.dragonVariant!;
        const activeOwnerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
        const glyphs = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, activeOwnerAtk);

        const moveAlongPath = async (movePath: GridPos[]): Promise<boolean> => {
          if (movePath.length <= 1) return true;
          for (let i = 1; i < movePath.length; i++) {
            if (battleTokenRef.current !== token) return false;
            const nextStep = movePath[i];
            const prevX = localUnits.find((u) => u.id === dragonId)?.pos.x ?? nextStep.x;
            localUnits = localUnits.map((u) =>
              u.id === dragonId
                ? {
                    ...u,
                    pos: { ...nextStep },
                    pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + 1,
                    facing: nextStep.x > prevX ? 'right' : nextStep.x < prevX ? 'left' : u.facing,
                  }
                : u
            );
            setUnits(localUnits);
            triggerHopAnim(dragonId);
            sfx.step();
            await sleep(165);

            const gTile = glyphs.tiles.get(posKey(nextStep));
            if (gTile) {
              const curUnit = localUnits.find((u) => u.id === dragonId && u.alive);
              if (curUnit) {
                const shieldAbs = Math.min(curUnit.shield, gTile.damage);
                const nextHp = Math.max(0, curUnit.hp - (gTile.damage - shieldAbs));
                localUnits = localUnits.map((u) =>
                  u.id === dragonId
                    ? {
                        ...u,
                        hp: nextHp,
                        shield: curUnit.shield - shieldAbs,
                        alive: nextHp > 0,
                        statuses: applyGlyphWeaken(u.statuses, gTile.element),
                      }
                    : u
                );
                setUnits(localUnits);
                flashUnit(dragonId);
                triggerShake();
                if (gTile.element === 'fire') sfx.fire();
                else sfx.air();
                spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, nextStep, nextStep);
                spawnPopup(nextStep, `GLIFO -${gTile.damage} · -15%`, 'crit');
                addLog(
                  `${curUnit.name} cruza un Glifo (${gTile.isDiagonal ? 'diagonal' : 'recto'}) (-${gTile.damage} y -15% daño).`,
                  'player',
                  gTile.element
                );
                await sleep(220);
                if (nextHp <= 0) {
                  const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
                  if (outcome === 'stage_clear') {
                    sfx.victory();
                    setPhase('stage_clear');
                    return false;
                  }
                  if (outcome === 'victory') {
                    applyVictoryRewards(dungeon);
                    setPhase('victory');
                    return false;
                  }
                  advanceTurnRef.current();
                  return false;
                }
              }
            }
          }
          return true;
        };

        const pickMoveTowardHeroes = (cur: Unit): GridPos[] => {
          const curSmoke = smokeZoneRef.current;
          const curMark = shurikenMarkRef.current;
          const visibleHeroes = localUnits.filter(
            (u) => u.alive && u.team === 'player' && !u.isShadowClone && !isTileInSmoke(u.pos, curSmoke, curMark)
          );
          const reachable = computeReachableTiles(cur, localUnits, aiObstacles, portalsRef.current, bombsRef.current);
          const candidates: Array<{ pos: GridPos; path: GridPos[] }> = [{ pos: cur.pos, path: [cur.pos] }];
          reachable.forEach((info, key) => {
            const [x, y] = key.split(',').map(Number);
            candidates.push({ pos: { x, y }, path: info.path });
          });

          if (visibleHeroes.length === 0) {
            if (curSmoke && curSmoke.turnsLeft > 0 && curSmoke.tiles.length > 0) {
              let bestDist = Infinity;
              let bestSmokePath: GridPos[] = [cur.pos];
              for (const cand of candidates) {
                for (const st of curSmoke.tiles) {
                  const d = manhattan(cand.pos, st);
                  if (d < bestDist) {
                    bestDist = d;
                    bestSmokePath = cand.path;
                  }
                }
              }
              return bestSmokePath;
            }
            return [cur.pos];
          }

          let bestScore = -Infinity;
          let bestPath: GridPos[] = [cur.pos];
          for (const cand of candidates) {
            for (const hero of visibleHeroes) {
              const dist = manhattan(cand.pos, hero.pos);
              let score = dist === 1 ? 220 : -dist * 24;
              if (dist === 1) {
                score += hero.isSummon ? -15 : 25;
                score += Math.max(0, 1 - hero.hp / hero.maxHp) * 60;
              }
              if (score > bestScore) {
                bestScore = score;
                bestPath = cand.path;
              }
            }
          }
          return bestPath;
        };

        const findBestLinearLeap = (cur: Unit): { landPos: GridPos; score: number } | null => {
          const curSmoke = smokeZoneRef.current;
          const curMark = shurikenMarkRef.current;
          const heroes = localUnits.filter(
            (u) => u.alive && u.team === 'player' && !u.isShadowClone && !isTileInSmoke(u.pos, curSmoke, curMark)
          );
          if (heroes.length === 0) return null;
          const dirs = [
            { dx: 1, dy: 0 },
            { dx: -1, dy: 0 },
            { dx: 0, dy: 1 },
            { dx: 0, dy: -1 },
          ];
          let best: { landPos: GridPos; score: number } | null = null;
          for (const d of dirs) {
            for (let step = 1; step <= 8; step++) {
              const cand = { x: cur.pos.x + d.dx * step, y: cur.pos.y + d.dy * step };
              if (!inBounds(cand)) break;
              if (isObstacle(cand, aiObstacles)) continue;
              if (bombAt(cand, bombsRef.current)) continue;
              if (unitAt(cand, localUnits)) continue;

              const adjHeroes = heroes.filter((h) => manhattan(cand, h.pos) === 1);
              if (adjHeroes.length === 0) continue;

              let score = adjHeroes.length * 100 + step * 3;
              for (const h of adjHeroes) {
                const pushPreview = resolvePushPull(cand, h, 1, localUnits, aiObstacles, bombsRef.current, spartanWallsRef.current);
                if (pushPreview.collidedUnit) score += 160;
                else if (pushPreview.collisions > 0) score += 95;
                score += Math.max(0, 1 - h.hp / h.maxHp) * 40;
              }
              if (!best || score > best.score) {
                best = { landPos: cand, score };
              }
            }
          }
          return best;
        };

        const getNearestAdjHero = (cur: Unit): Unit | null => {
          const curSmoke = smokeZoneRef.current;
          const curMark = shurikenMarkRef.current;
          const adj = localUnits.filter(
            (u) => u.alive && u.team === 'player' && !u.isShadowClone && !isTileInSmoke(u.pos, curSmoke, curMark) && manhattan(cur.pos, u.pos) === 1
          );
          if (adj.length === 0) return null;
          adj.sort((a, b) => {
            if (Boolean(a.isSummon) !== Boolean(b.isSummon)) return a.isSummon ? 1 : -1;
            return a.hp / a.maxHp - b.hp / b.maxHp;
          });
          return adj[0];
        };

        const checkDefeatOrContinue = async (): Promise<boolean> => {
          await sleep(360);
          if (battleTokenRef.current !== token) return false;
          const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (outcome === 'defeat') {
            sfx.defeat();
            setPhase('defeat');
            return false;
          }
          return true;
        };

        // 1. Move closer with PM first
        const curStart = localUnits.find((u) => u.id === dragonId && u.alive);
        if (!curStart) {
          advanceTurnRef.current();
          return;
        }
        const initialPath = pickMoveTowardHeroes(curStart);
        // If green griffin can reach via Salto de Plumas instead of walking away from alignment, keep position if already aligned & far
        if (variant === 'griffin_green') {
          const currentLeap = findBestLinearLeap(curStart);
          const alreadyAdj = Boolean(getNearestAdjHero(curStart));
          if (alreadyAdj || !currentLeap) {
            const moved = await moveAlongPath(initialPath);
            if (!moved) return;
          }
        } else {
          const moved = await moveAlongPath(initialPath);
          if (!moved) return;
        }

        let remainingPa = localUnits.find((u) => u.id === dragonId)?.pa ?? dragon.pa;
        let featherLeapUsed = false;
        let fireWingsUses = 0;

        // 2. Multi-action PA skill loop
        for (let guard = 0; guard < 6; guard++) {
          if (battleTokenRef.current !== token) return;
          const cur = localUnits.find((u) => u.id === dragonId && u.alive);
          if (!cur || remainingPa <= 0) break;

          // --- PURPLE GRIFFIN: Viento Arcano (4 PA, cd 4) + Garras (2 PA) ---
          if (variant === 'griffin_sky') {
            if (remainingPa >= 4 && !(cur.cooldowns.sky_wind_buff > 0)) {
              const otherGriffins = localUnits.filter(
                (u) =>
                  u.alive &&
                  u.team === 'enemy' &&
                  u.id !== cur.id &&
                  (u.dragonVariant?.startsWith('griffin_') ?? false)
              );
              otherGriffins.sort((a, b) => {
                const aBuff = a.statuses.some((s) => s.type === 'griffin_buff') ? 1 : 0;
                const bBuff = b.statuses.some((s) => s.type === 'griffin_buff') ? 1 : 0;
                return aBuff - bBuff;
              });
              const allyTarget = otherGriffins[0];
              const buffIds = new Set<string>([cur.id]);
              if (allyTarget) buffIds.add(allyTarget.id);

              remainingPa -= 4;
              // Immediate +1 PA bonus for self so the buff takes effect right away
              remainingPa += 1;

              localUnits = localUnits.map((u) => {
                if (buffIds.has(u.id)) {
                  const otherSt = u.statuses.filter((s) => s.type !== 'griffin_buff');
                  return {
                    ...u,
                    pa: u.id === cur.id ? remainingPa : u.pa,
                    cooldowns: u.id === cur.id ? { ...u.cooldowns, sky_wind_buff: 4 } : u.cooldowns,
                    statuses: [...otherSt, { type: 'griffin_buff', turns: 2, value: 10 }],
                  };
                }
                return u;
              });
              setUnits(localUnits);
              sfx.air();
              spawnVfx('griffin_sky_buff', 'air', cur.pos, cur.pos);
              spawnPopup(cur.pos, '+1 PA +1 PM +10%', 'portal');
              if (allyTarget) {
                spawnVfx('griffin_sky_buff', 'air', cur.pos, allyTarget.pos);
                spawnPopup(allyTarget.pos, '+1 PA +1 PM +10%', 'portal');
              }
              addLog(
                allyTarget
                  ? `${cur.name} lanza Viento Arcano sobre sí mismo y ${allyTarget.name} (+1 PA, +1 PM, +10% daño · 2t).`
                  : `${cur.name} lanza Viento Arcano (+1 PA, +1 PM, +10% daño · 2t).`,
                'enemy',
                'air'
              );
              await sleep(560);
              continue;
            }

            const target = getNearestAdjHero(cur);
            if (target && remainingPa >= 2) {
              remainingPa -= 2;
              const facing = target.pos.x >= cur.pos.x ? 'right' : 'left';
              localUnits = localUnits.map((u) => (u.id === cur.id ? { ...u, facing, pa: remainingPa } : u));
              setUnits(localUnits);
              triggerAttackAnim(cur.id);
              sfx.air();
              spawnVfx('griffin_claw', 'air', cur.pos, target.pos);
              await sleep(220);

              const dmgCalc = computeDamage({
                baseDamage: 20,
                attacker: cur,
                defender: target,
                element: 'air',
                distance: 1,
              });
              const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(target, dmgCalc.amount, false);
              localUnits = localUnits.map((u) =>
                u.id === target.id ? { ...u, hp: nextHp, shield: target.shield - shieldAbsorb, alive: nextHp > 0 } : u
              );
              setUnits(localUnits);
              flashUnit(target.id);
              if (dmgCalc.isCrit) triggerShake();
              spawnPopup(target.pos, `-${dmgCalc.amount}${dmgCalc.isCrit ? '!' : ''}`, dmgCalc.isCrit ? 'crit' : 'damage');
              addLog(`${cur.name} golpea a ${target.name} con Garras (-${dmgCalc.amount}).`, 'enemy', 'air');
              if (!(await checkDefeatOrContinue())) return;
              continue;
            }
            break;
          }

          // --- RED GRIFFIN: Furia Carmesí (2 PA, cd 3) + Alas de Fuego (2 PA, max 2/turn) ---
          if (variant === 'griffin_red') {
            const target = getNearestAdjHero(cur);
            if (target && remainingPa >= 2 && !(cur.cooldowns.red_fury > 0)) {
              remainingPa -= 2;
              localUnits = localUnits.map((u) => {
                if (u.id !== cur.id) return u;
                const clean = u.statuses.filter((s) => s.type !== 'fury' && s.type !== 'vulnerable');
                return {
                  ...u,
                  pa: remainingPa,
                  cooldowns: { ...u.cooldowns, red_fury: 3 },
                  statuses: [
                    ...clean,
                    { type: 'fury', turns: 1, value: 30 },
                    { type: 'vulnerable', turns: 2, value: 20 },
                  ],
                };
              });
              setUnits(localUnits);
              sfx.fire();
              triggerShake();
              spawnVfx('griffin_red_fury', 'fire', cur.pos, cur.pos);
              spawnPopup(cur.pos, 'FURIA +30% / +20% REC.', 'crit');
              addLog(`${cur.name} entra en Furia Carmesí (+30% daño 1t · +20% daño recibido 2t).`, 'enemy', 'fire');
              await sleep(580);
              continue;
            }

            if (target && fireWingsUses < 2 && remainingPa >= 2) {
              remainingPa -= 2;
              fireWingsUses += 1;
              const facing = target.pos.x >= cur.pos.x ? 'right' : 'left';
              localUnits = localUnits.map((u) => (u.id === cur.id ? { ...u, facing, pa: remainingPa } : u));
              setUnits(localUnits);
              triggerAttackAnim(cur.id);
              sfx.fire();
              spawnVfx('griffin_fire_wings', 'fire', cur.pos, target.pos);
              await sleep(250);

              const dmgCalc = computeDamage({
                baseDamage: 24,
                attacker: localUnits.find((u) => u.id === cur.id) ?? cur,
                defender: target,
                element: 'fire',
                distance: 1,
              });
              const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(target, dmgCalc.amount, false);
              localUnits = localUnits.map((u) =>
                u.id === target.id ? { ...u, hp: nextHp, shield: target.shield - shieldAbsorb, alive: nextHp > 0 } : u
              );
              setUnits(localUnits);
              flashUnit(target.id);
              triggerShake();
              spawnPopup(target.pos, `-${dmgCalc.amount}${dmgCalc.isCrit ? '!' : ''}`, dmgCalc.isCrit ? 'crit' : 'damage');
              addLog(`${cur.name} golpea a ${target.name} con Alas de Fuego (-${dmgCalc.amount}).`, 'enemy', 'fire');
              if (!(await checkDefeatOrContinue())) return;
              continue;
            }
            break;
          }

          // --- BLUE GRIFFIN: Garras de Empuje (4 PA, cd 3, push 2 + 50/50 -1/-2 PA on wall/edge) + Picotazo (3 PA) ---
          if (variant === 'griffin_blue') {
            const target = getNearestAdjHero(cur);
            if (!target) break;

            if (remainingPa >= 4 && !(cur.cooldowns.blue_push_claws > 0)) {
              remainingPa -= 4;
              const facing = target.pos.x >= cur.pos.x ? 'right' : 'left';
              localUnits = localUnits.map((u) =>
                u.id === cur.id
                  ? { ...u, facing, pa: remainingPa, cooldowns: { ...u.cooldowns, blue_push_claws: 3 } }
                  : u
              );
              setUnits(localUnits);
              triggerAttackAnim(cur.id);
              sfx.water();
              spawnVfx('griffin_claw', 'water', cur.pos, target.pos);
              await sleep(230);

              const dmgCalc = computeDamage({
                baseDamage: 22,
                attacker: cur,
                defender: target,
                element: 'water',
                distance: 1,
              });
              const pushRes = resolvePushPull(cur.pos, target, 2, localUnits, aiObstacles, bombsRef.current, spartanWallsRef.current);
              const hitWallOrEdge = pushRes.collisions > 0 && !pushRes.collidedUnit;
              const collisionDmg = pushRes.collisions > 0 ? 13 * pushRes.collisions : 0;
              const totalDmg = dmgCalc.amount + collisionDmg;
              const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(target, totalDmg, false);
              const paDrain = hitWallOrEdge && nextHp > 0 ? (Math.random() < 0.5 ? 1 : 2) : 0;

              localUnits = localUnits.map((u) => {
                if (u.id !== target.id) return u;
                const nextStatuses =
                  paDrain > 0
                    ? [...u.statuses.filter((s) => s.type !== 'pa_loss'), { type: 'pa_loss' as const, turns: 1, value: paDrain }]
                    : u.statuses;
                return {
                  ...u,
                  pos: pushRes.finalPos,
                  hp: nextHp,
                  shield: target.shield - shieldAbsorb,
                  alive: nextHp > 0,
                  statuses: nextStatuses,
                };
              });
              setUnits(localUnits);
              flashUnit(target.id);
              triggerShake();
              spawnPopup(
                pushRes.finalPos,
                `-${totalDmg}${dmgCalc.isCrit ? '!' : ''}`,
                pushRes.collisions > 0 ? 'collision' : dmgCalc.isCrit ? 'crit' : 'damage'
              );
              if (paDrain > 0) {
                spawnPopup(pushRes.finalPos, `-${paDrain} PA (1t)`, 'status');
                addLog(
                  `¡${cur.name} empuja a ${target.name} contra el muro/borde con Garras (-${totalDmg}) y le quita ${paDrain} PA por 1 turno!`,
                  'enemy',
                  'water'
                );
              } else {
                addLog(`${cur.name} golpea y empuja a ${target.name} con Garras (-${totalDmg}).`, 'enemy', 'water');
              }
              if (!(await checkDefeatOrContinue())) return;
              continue;
            }

            if (remainingPa >= 3) {
              remainingPa -= 3;
              const facing = target.pos.x >= cur.pos.x ? 'right' : 'left';
              localUnits = localUnits.map((u) => (u.id === cur.id ? { ...u, facing, pa: remainingPa } : u));
              setUnits(localUnits);
              triggerAttackAnim(cur.id);
              sfx.water();
              spawnVfx('griffin_peck', 'water', cur.pos, target.pos);
              await sleep(220);

              const dmgCalc = computeDamage({
                baseDamage: 20,
                attacker: cur,
                defender: target,
                element: 'water',
                distance: 1,
              });
              const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(target, dmgCalc.amount, false);
              localUnits = localUnits.map((u) =>
                u.id === target.id ? { ...u, hp: nextHp, shield: target.shield - shieldAbsorb, alive: nextHp > 0 } : u
              );
              setUnits(localUnits);
              flashUnit(target.id);
              if (dmgCalc.isCrit) triggerShake();
              spawnPopup(target.pos, `-${dmgCalc.amount}${dmgCalc.isCrit ? '!' : ''}`, dmgCalc.isCrit ? 'crit' : 'damage');
              addLog(`${cur.name} ataca a ${target.name} con Picotazo (-${dmgCalc.amount}).`, 'enemy', 'water');
              if (!(await checkDefeatOrContinue())) return;
              continue;
            }
            break;
          }

          // --- GREEN GRIFFIN: Salto de Plumas (3 PA, 1/turn, linear, no LoS, range 8, push 1, +1 PA on collision) + Picotazo (2 PA) ---
          if (variant === 'griffin_green') {
            const adjTarget = getNearestAdjHero(cur);
            if (!featherLeapUsed && remainingPa >= 3) {
              const leapPlan = findBestLinearLeap(cur);
              if (leapPlan && (!adjTarget || leapPlan.score >= 180)) {
                featherLeapUsed = true;
                remainingPa -= 3;
                const oldPos = { ...cur.pos };
                const facing = leapPlan.landPos.x >= oldPos.x ? 'right' : 'left';

                spawnVfx('griffin_feather_leap', 'earth', oldPos, leapPlan.landPos);
                sfx.earth();
                localUnits = localUnits.map((u) =>
                  u.id === cur.id ? { ...u, pos: { ...leapPlan.landPos }, facing, pa: remainingPa } : u
                );
                setUnits(localUnits);
                triggerHopAnim(cur.id);
                triggerShake();
                await sleep(340);

                // Push all adjacent living player units 1 tile away
                const adjHeroes = localUnits.filter(
                  (u) => u.alive && u.team === 'player' && manhattan(leapPlan.landPos, u.pos) === 1
                );
                let grantedPa = false;
                for (const h of adjHeroes) {
                  const pushRes = resolvePushPull(leapPlan.landPos, h, 1, localUnits, aiObstacles, bombsRef.current, spartanWallsRef.current);
                  const collided = pushRes.collisions > 0;
                  const cDmg = collided ? 15 : 0;
                  const { shieldAbsorb: shieldAbs, nextHp } = applyEnemyShieldAndHpDamage(h, cDmg, false);
                  localUnits = localUnits.map((u) =>
                    u.id === h.id
                      ? { ...u, pos: pushRes.finalPos, hp: nextHp, shield: h.shield - shieldAbs, alive: nextHp > 0 }
                      : u
                  );
                  if (collided) {
                    grantedPa = true;
                    flashUnit(h.id);
                    spawnPopup(pushRes.finalPos, `CHOQUE -${cDmg}`, 'collision');
                  }
                }
                if (grantedPa) {
                  remainingPa += 1;
                  localUnits = localUnits.map((u) => (u.id === cur.id ? { ...u, pa: remainingPa } : u));
                  spawnPopup(leapPlan.landPos, '+1 PA', 'portal');
                }
                setUnits(localUnits);
                addLog(
                  grantedPa
                    ? `${cur.name} usa Salto de Plumas, empuja al aterrizar y provoca choque (+1 PA).`
                    : `${cur.name} usa Salto de Plumas y empuja a los objetivos cercanos.`,
                  'enemy',
                  'earth'
                );
                if (!(await checkDefeatOrContinue())) return;
                continue;
              }
            }

            const target = getNearestAdjHero(cur);
            if (target && remainingPa >= 2) {
              remainingPa -= 2;
              const facing = target.pos.x >= cur.pos.x ? 'right' : 'left';
              localUnits = localUnits.map((u) => (u.id === cur.id ? { ...u, facing, pa: remainingPa } : u));
              setUnits(localUnits);
              triggerAttackAnim(cur.id);
              sfx.earth();
              spawnVfx('griffin_peck', 'earth', cur.pos, target.pos);
              await sleep(210);

              const dmgCalc = computeDamage({
                baseDamage: 18,
                attacker: cur,
                defender: target,
                element: 'earth',
                distance: 1,
              });
              const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(target, dmgCalc.amount, false);
              localUnits = localUnits.map((u) =>
                u.id === target.id ? { ...u, hp: nextHp, shield: target.shield - shieldAbsorb, alive: nextHp > 0 } : u
              );
              setUnits(localUnits);
              flashUnit(target.id);
              if (dmgCalc.isCrit) triggerShake();
              spawnPopup(target.pos, `-${dmgCalc.amount}${dmgCalc.isCrit ? '!' : ''}`, dmgCalc.isCrit ? 'crit' : 'damage');
              addLog(`${cur.name} ataca a ${target.name} con Picotazo (-${dmgCalc.amount}).`, 'enemy', 'earth');
              if (!(await checkDefeatOrContinue())) return;
              continue;
            }
            break;
          }
        }

        // Blind-search strike into Akane's smoke shroud when no hero is visible
        const curAfterLoop = localUnits.find((u) => u.id === dragonId && u.alive);
        const curSmokeEnd = smokeZoneRef.current;
        if (
          curAfterLoop &&
          remainingPa >= 2 &&
          curSmokeEnd &&
          curSmokeEnd.turnsLeft > 0 &&
          !localUnits.some((u) => u.alive && u.team === 'player' && !u.isShadowClone && !isTileInSmoke(u.pos, curSmokeEnd, shurikenMarkRef.current))
        ) {
          const nearSmoke = curSmokeEnd.tiles.filter((t) => manhattan(curAfterLoop.pos, t) <= 3);
          const pool = nearSmoke.length > 0 ? nearSmoke : curSmokeEnd.tiles;
          if (pool.length > 0) {
            const targetTile = pool[Math.floor(Math.random() * pool.length)];
            const facing = targetTile.x >= curAfterLoop.pos.x ? 'right' : 'left';
            localUnits = localUnits.map((u) => (u.id === curAfterLoop.id ? { ...u, facing, pa: remainingPa - 2 } : u));
            setUnits(localUnits);
            triggerAttackAnim(curAfterLoop.id);
            sfx.air();
            spawnVfx('griffin_claw', curAfterLoop.element, curAfterLoop.pos, targetTile);
            await sleep(240);
            const victim = localUnits.find(
              (u) => u.alive && u.team === 'player' && !u.isShadowClone && u.pos.x === targetTile.x && u.pos.y === targetTile.y
            );
            if (victim) {
              const dmgCalc = computeDamage({
                baseDamage: 20,
                attacker: curAfterLoop,
                defender: victim,
                element: curAfterLoop.element,
                distance: Math.max(1, manhattan(curAfterLoop.pos, targetTile)),
              });
              const { shieldAbsorb, nextHp } = applyEnemyShieldAndHpDamage(victim, dmgCalc.amount, false);
              localUnits = localUnits.map((u) =>
                u.id === victim.id ? { ...u, hp: nextHp, shield: victim.shield - shieldAbsorb, alive: nextHp > 0 } : u
              );
              setUnits(localUnits);
              flashUnit(victim.id);
              triggerShake();
              spawnPopup(targetTile, `¡EN HUMO! -${dmgCalc.amount}`, 'crit');
              addLog(`¡${curAfterLoop.name} ataca a ciegas en el humo y alcanza a ${victim.name} (-${dmgCalc.amount})!`, 'enemy', curAfterLoop.element);
              if (!(await checkDefeatOrContinue())) return;
            } else {
              spawnPopup(targetTile, '¡FALLA EN HUMO!', 'portal');
              addLog(`${curAfterLoop.name} busca a ciegas en el humo y falla.`, 'enemy', 'air');
            }
          }
        }

        if (battleTokenRef.current !== token) return;
        advanceTurnRef.current();
        return;
      }

      // Golden Griffin boss dive-bomb attack when airborne!
      if (dragon.dragonVariant === 'griffin_gold_boss' && dragon.airborne) {
        const curSmokeDive = smokeZoneRef.current;
        const livingPlayers = localUnits.filter(
          (u) => u.alive && u.team === 'player' && !u.isShadowClone && !isTileInSmoke(u.pos, curSmokeDive, shurikenMarkRef.current)
        );
        if (livingPlayers.length > 0) {
          livingPlayers.sort((a, b) => {
            if (Boolean(a.isSummon) !== Boolean(b.isSummon)) return a.isSummon ? 1 : -1;
            const dDiff = manhattan(dragon.pos, a.pos) - manhattan(dragon.pos, b.pos);
            if (dDiff !== 0) return dDiff;
            return a.hp / a.maxHp - b.hp / b.maxHp;
          });
          const target = livingPlayers[0];
          const oldPos = { ...dragon.pos };
          const bombKeys = new Set(bombsRef.current.map((b) => posKey(b.pos)));
          const obsKeys = new Set(aiObstacles.map((p) => posKey(p)));

          const adjCandidates = neighbors4(target.pos).filter(
            (p) =>
              inBounds(p) &&
              !obsKeys.has(posKey(p)) &&
              !bombKeys.has(posKey(p)) &&
              (!unitAt(p, localUnits) || posKey(p) === posKey(oldPos))
          );

          let landPos: GridPos = oldPos;
          if (adjCandidates.length > 0) {
            adjCandidates.sort((a, b) => manhattan(oldPos, a) - manhattan(oldPos, b));
            landPos = adjCandidates[0];
          } else {
            const fallbackCandidates: GridPos[] = [];
            for (let dx = -2; dx <= 2; dx++) {
              for (let dy = -2; dy <= 2; dy++) {
                if (dx === 0 && dy === 0) continue;
                const cand = { x: target.pos.x + dx, y: target.pos.y + dy };
                if (
                  inBounds(cand) &&
                  !obsKeys.has(posKey(cand)) &&
                  !bombKeys.has(posKey(cand)) &&
                  (!unitAt(cand, localUnits) || posKey(cand) === posKey(oldPos))
                ) {
                  fallbackCandidates.push(cand);
                }
              }
            }
            if (fallbackCandidates.length > 0) {
              fallbackCandidates.sort((a, b) => {
                const td = manhattan(target.pos, a) - manhattan(target.pos, b);
                if (td !== 0) return td;
                return manhattan(oldPos, a) - manhattan(oldPos, b);
              });
              landPos = fallbackCandidates[0];
            }
          }

          const facing = target.pos.x >= landPos.x ? 'right' : 'left';
          sfx.dragonRoar();
          spawnVfx('griffin_feather_leap', 'air', oldPos, landPos);
          await sleep(220);
          if (battleTokenRef.current !== token) return;

          localUnits = localUnits.map((u) =>
            u.id === dragonId ? { ...u, pos: { ...landPos }, airborne: false, facing } : u
          );
          setUnits(localUnits);
          triggerAttackAnim(dragonId);
          triggerHeavyShake();
          spawnVfx('explosion', 'fire', target.pos, target.pos);
          await sleep(240);
          if (battleTokenRef.current !== token) return;

          const diveDragon = localUnits.find((u) => u.id === dragonId);
          if (diveDragon) {
            const dmgCalc = computeDamage({
              baseDamage: 31,
              attacker: diveDragon,
              defender: target,
              element: diveDragon.element,
              distance: Math.max(1, manhattan(landPos, target.pos)),
            });
            const doubleDmg = Math.max(1, dmgCalc.amount * 2);
            const { shieldAbsorb, nextHp, nextShield } = applyEnemyShieldAndHpDamage(target, doubleDmg, false);

            localUnits = localUnits.map((u) =>
              u.id === target.id ? { ...u, hp: nextHp, shield: nextShield, alive: nextHp > 0 } : u
            );
            setUnits(localUnits);
            flashUnit(target.id);
            triggerHeavyShake();
            spawnPopup(target.pos, `PICADA ×2 -${doubleDmg}!`, 'crit');
            addLog(
              `¡${diveDragon.name} cae en picada desde el cielo sobre ${target.name} con daño doble (-${doubleDmg}${shieldAbsorb > 0 ? `, ${shieldAbsorb} escudo` : ''})!`,
              'enemy',
              diveDragon.element
            );
          }

          await sleep(460);
          if (battleTokenRef.current !== token) return;

          const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (outcome === 'defeat') {
            sfx.defeat();
            setPhase('defeat');
            return;
          }
        } else if (curSmokeDive && curSmokeDive.turnsLeft > 0 && curSmokeDive.tiles.length > 0) {
          // Blind dive-bomb into the smoke shroud!
          const blindTile = curSmokeDive.tiles[Math.floor(Math.random() * curSmokeDive.tiles.length)];
          const oldPos = { ...dragon.pos };
          sfx.dragonRoar();
          spawnVfx('griffin_feather_leap', 'air', oldPos, blindTile);
          await sleep(220);
          if (battleTokenRef.current !== token) return;
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, airborne: false } : u));
          setUnits(localUnits);
          triggerHeavyShake();
          spawnVfx('explosion', 'fire', blindTile, blindTile);
          await sleep(240);
          const victim = localUnits.find(
            (u) => u.alive && u.team === 'player' && !u.isShadowClone && u.pos.x === blindTile.x && u.pos.y === blindTile.y
          );
          if (victim) {
            const dmgCalc = computeDamage({
              baseDamage: 31,
              attacker: dragon,
              defender: victim,
              element: dragon.element,
              distance: Math.max(1, manhattan(oldPos, blindTile)),
            });
            const doubleDmg = Math.max(1, dmgCalc.amount * 2);
            const { shieldAbsorb: shieldAbs, nextHp } = applyEnemyShieldAndHpDamage(victim, doubleDmg, false);
            localUnits = localUnits.map((u) =>
              u.id === victim.id ? { ...u, hp: nextHp, shield: victim.shield - shieldAbs, alive: nextHp > 0 } : u
            );
            setUnits(localUnits);
            flashUnit(victim.id);
            spawnPopup(blindTile, `¡EN HUMO ×2! -${doubleDmg}`, 'crit');
            addLog(`¡${dragon.name} cae en picada a ciegas en el humo y golpea a ${victim.name} (-${doubleDmg})!`, 'enemy', dragon.element);
          } else {
            spawnPopup(blindTile, '¡FALLA EN HUMO!', 'portal');
            addLog(`${dragon.name} cae en picada a ciegas en el humo y falla.`, 'enemy', 'air');
          }
        } else {
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, airborne: false } : u));
          setUnits(localUnits);
        }

        if (battleTokenRef.current !== token) return;
        advanceTurnRef.current();
        return;
      }

      const freshDragon = localUnits.find((u) => u.id === dragonId) ?? dragon;
      const action = chooseDragonAction(
        freshDragon,
        localUnits,
        aiObstacles,
        portalsRef.current,
        bombsRef.current,
        smokeZoneRef.current,
        shurikenMarkRef.current
      );

      // Step-by-step dragon movement (triggers Tymador straight & diagonal bomb glyphs!)
      const activeOwnerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
      const glyphs = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, activeOwnerAtk);
      if (action.movePath.length > 1) {
        for (let i = 1; i < action.movePath.length; i++) {
          if (battleTokenRef.current !== token) return;
          const nextStep = action.movePath[i];
          const prevX = localUnits.find((u) => u.id === dragonId)?.pos.x ?? nextStep.x;
          localUnits = localUnits.map((u) =>
            u.id === dragonId
              ? {
                  ...u,
                  pos: { ...nextStep },
                  pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + 1,
                  facing: nextStep.x > prevX ? 'right' : nextStep.x < prevX ? 'left' : u.facing,
                }
              : u
          );
          setUnits(localUnits);
          const isSteppingInvis = (localUnits.find((u) => u.id === dragonId)?.invisibleTurns ?? 0) > 0;
          if (!isSteppingInvis) {
            triggerHopAnim(dragonId);
            sfx.step();
          }
          await sleep(175);

          // Check if the dragon stepped into a Bomb Glyph Wall tile!
          const gTile = glyphs.tiles.get(posKey(nextStep));
          if (gTile) {
            const curDragon = localUnits.find((u) => u.id === dragonId && u.alive);
            if (curDragon) {
              const shieldAbs = Math.min(curDragon.shield, gTile.damage);
              const nextHp = Math.max(0, curDragon.hp - (gTile.damage - shieldAbs));
              localUnits = localUnits.map((u) =>
                u.id === dragonId
                  ? {
                      ...u,
                      hp: nextHp,
                      shield: curDragon.shield - shieldAbs,
                      alive: nextHp > 0,
                      statuses: applyGlyphWeaken(u.statuses, gTile.element),
                    }
                  : u
              );
              setUnits(localUnits);
              flashUnit(dragonId);
              triggerShake();
              if (gTile.element === 'fire') sfx.fire();
              else sfx.air();
              spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, nextStep, nextStep);
              spawnPopup(nextStep, `GLIFO -${gTile.damage} · -15%`, 'crit');
              addLog(
                `${curDragon.name} cruza un Glifo (${gTile.isDiagonal ? 'diagonal' : 'recto'}) (-${gTile.damage} y -15% daño).`,
                'player',
                gTile.element
              );
              await sleep(220);
              if (nextHp <= 0) {
                const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
                if (outcome === 'stage_clear') {
                  sfx.victory();
                  setPhase('stage_clear');
                  return;
                }
                if (outcome === 'victory') {
                  applyVictoryRewards(dungeon);
                  setPhase('victory');
                  return;
                }
                advanceTurnRef.current();
                return;
              }
            }
          }
        }
      }

      // Dragon attack (on player unit OR on a bomb with HP)
      if (action.targetBombId) {
        if (battleTokenRef.current !== token) return;
        const targetBomb = bombsRef.current.find((b) => b.id === action.targetBombId);
        const atkDragon = localUnits.find((u) => u.id === dragonId);
        if (targetBomb && atkDragon) {
          const facing = targetBomb.pos.x >= atkDragon.pos.x ? 'right' : 'left';
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing } : u));
          setUnits(localUnits);
          triggerAttackAnim(atkDragon.id);

          const isBreath = action.attackKind === 'breath';
          if (atkDragon.isBoss) sfx.dragonRoar();
          else if (atkDragon.element === 'fire') sfx.fire();
          else if (atkDragon.element === 'water') sfx.water();
          else if (atkDragon.element === 'earth') sfx.earth();
          else sfx.air();

          spawnVfx(isBreath || atkDragon.isBoss ? 'breath' : 'slash', atkDragon.element, atkDragon.pos, targetBomb.pos);
          await sleep(isBreath || atkDragon.isBoss ? 250 : 165);

          const baseBombRaw = isBreath ? (atkDragon.isBoss ? 34 : 22) : (atkDragon.isBoss ? 28 : 18);
          const scaledBombBase = atkDragon.dragonVariant?.startsWith('griffin_')
            ? Math.round(baseBombRaw * 1.1)
            : baseBombRaw;
          const rawBombDmg = scaledBombBase + Math.round(atkDragon.atk * 0.7);
          const frost = atkDragon.statuses.find((s) => s.type === 'frost');
          const goldMult = atkDragon.unicornGoldMode ? 2 : 1;
          const bombDmg = Math.max(1, Math.round(rawBombDmg * (frost ? 1 - frost.value / 100 : 1) * goldMult * 0.9));
          const nextBombHp = Math.max(0, targetBomb.hp - bombDmg);

          if (nextBombHp <= 0) {
            setBombs(bombsRef.current.filter((b) => b.id !== targetBomb.id));
            spawnVfx('explosion', targetBomb.element, targetBomb.pos, targetBomb.pos);
            spawnPopup(targetBomb.pos, '¡DESTRUIDA!', 'crit');
            addLog(`${atkDragon.name} destruye una bomba (-${bombDmg}, −10% daño a bomba).`, 'enemy', atkDragon.element);
          } else {
            setBombs(bombsRef.current.map((b) => (b.id === targetBomb.id ? { ...b, hp: nextBombHp } : b)));
            spawnPopup(targetBomb.pos, `-${bombDmg}`, 'damage');
            addLog(`${atkDragon.name} golpea una bomba (-${bombDmg}, −10% daño · ${nextBombHp}/${targetBomb.maxHp} PV).`, 'enemy', atkDragon.element);
          }
          triggerShake();
          await sleep(360);
        }
      } else if (action.targetId) {
        if (battleTokenRef.current !== token) return;
        const target = localUnits.find((u) => u.id === action.targetId && u.alive);
        const atkDragon = localUnits.find((u) => u.id === dragonId);
        if (target && atkDragon) {
          const facing = target.pos.x >= atkDragon.pos.x ? 'right' : 'left';
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing } : u));
          setUnits(localUnits);
          triggerAttackAnim(atkDragon.id);

          const isBreath = action.attackKind === 'breath';
          if (atkDragon.isBoss) sfx.dragonRoar();
          else if (atkDragon.element === 'fire') sfx.fire();
          else if (atkDragon.element === 'water') sfx.water();
          else if (atkDragon.element === 'earth') sfx.earth();
          else sfx.air();

          const isAtkInvis = (atkDragon.invisibleTurns ?? 0) > 0;
          const isElohim = atkDragon.dragonVariant === 'light_deity_boss';
          const isLightBeamHero =
            atkDragon.lightHeroArchetype === 'portal_mage' ||
            atkDragon.lightHeroArchetype === 'elemental_mage' ||
            atkDragon.lightHeroArchetype === 'reaction_mage' ||
            atkDragon.lightHeroArchetype === 'gunslinger';
          spawnVfx(
            isAtkInvis
              ? 'slash'
              : isElohim || isLightBeamHero
                ? 'beam'
                : isBreath || atkDragon.isBoss
                  ? 'breath'
                  : 'slash',
            atkDragon.element,
            isAtkInvis ? target.pos : atkDragon.pos,
            target.pos
          );
          await sleep(isAtkInvis ? 165 : isBreath || atkDragon.isBoss || isElohim ? 250 : 165);

          const dmgCalc = computeDamage({
            baseDamage: Math.round(
              (isBreath ? (atkDragon.isBoss ? 34 : 20) : (atkDragon.isBoss ? 28 : 16)) *
                (atkDragon.dragonVariant?.startsWith('griffin_') ? 1.1 : 1)
            ),
            attacker: atkDragon,
            defender: target,
            element: atkDragon.element,
            distance: manhattan(atkDragon.pos, target.pos),
          });

          const ignoresShield = atkDragon.dragonVariant === 'crystal_lynx';
          const lynxBoostedDmg = ignoresShield ? Math.round(dmgCalc.amount * 2.23) : dmgCalc.amount;
          const rawIncomingDmg = target.archetype === 'bot' ? Math.max(1, Math.round(lynxBoostedDmg * 0.9)) : lynxBoostedDmg;
          const { shieldAbsorb, nextHp, nextShield, spartanShieldHit } = applyEnemyShieldAndHpDamage(target, rawIncomingDmg, ignoresShield);
          const cabbageDebuff =
            (atkDragon.dragonVariant === 'cabbage_frog' || atkDragon.dragonVariant === 'light_lettuce_toad') && nextHp > 0
              ? applyCabbageWeaken(target.statuses)
              : null;
          const pigVuln = atkDragon.dragonVariant === 'unicorn_pig' && nextHp > 0;
          const nextTargetStatuses = cabbageDebuff
            ? cabbageDebuff.next
            : pigVuln
              ? applyPigVulnerable(target.statuses)
              : target.statuses;

          localUnits = localUnits.map((u) =>
            u.id === target.id
              ? {
                  ...u,
                  hp: nextHp,
                  shield: nextShield,
                  alive: nextHp > 0,
                  statuses: nextTargetStatuses,
                }
              : u
          );
          setUnits(localUnits);
          flashUnit(target.id);
          if (dmgCalc.isCrit || atkDragon.isBoss || ignoresShield || pigVuln) triggerShake();

          const uniPhase =
            atkDragon.dragonVariant === 'unicorn_boss' && (atkDragon.unicornPhaseIndex ?? -1) >= 0
              ? UNICORN_BOSS_PHASES[(atkDragon.unicornPhaseIndex ?? 0) % UNICORN_BOSS_PHASES.length]
              : null;
          const isRealThestralWithStacks =
            atkDragon.dragonVariant === 'thestral_boss' &&
            !atkDragon.isThestralIllusion &&
            (target.thestralIllusionHits ?? 0) > 0;
          const isThestralIllusionHit = Boolean(atkDragon.isThestralIllusion) && nextHp > 0;

          if (ignoresShield && target.shield > 0) {
            spawnPopup(target.pos, '¡IGNORA ESCUDO!', 'status');
          } else if (ignoresShield) {
            spawnPopup(target.pos, 'PERFORA', 'status');
          } else if (cabbageDebuff) {
            spawnPopup(target.pos, `-${cabbageDebuff.appliedVal}% DAÑO`, 'status');
          } else if (pigVuln) {
            spawnPopup(target.pos, '+10% DAÑO REC.', 'status');
          } else if (atkDragon.unicornGoldMode) {
            spawnPopup(target.pos, 'ORO ×2', 'status');
          } else if (spartanShieldHit && shieldAbsorb > 0) {
            spawnPopup(target.pos, `ESCUDO ×2.25 (-${shieldAbsorb})`, 'status');
          } else if (isRealThestralWithStacks) {
            spawnPopup(target.pos, `SOMBRA +${(target.thestralIllusionHits ?? 0) * 33}%`, 'status');
          }
          spawnPopup(
            target.pos,
            `-${rawIncomingDmg}${dmgCalc.isCrit ? '!' : ''}`,
            dmgCalc.isCrit || atkDragon.unicornGoldMode || ignoresShield || Boolean(cabbageDebuff) || pigVuln || isRealThestralWithStacks ? 'crit' : 'damage'
          );
          addLog(
            ignoresShield && target.shield > 0
              ? `¡${atkDragon.name} ignora el escudo de ${target.name} y golpea directo a su vida (-${rawIncomingDmg})!`
              : ignoresShield
                ? `¡${atkDragon.name} perfora directo a la vida de ${target.name} (-${rawIncomingDmg})!`
                : cabbageDebuff
                  ? `¡${atkDragon.name} golpea a ${target.name} (-${rawIncomingDmg}) y reduce su daño en ${cabbageDebuff.appliedVal}% por 2 turnos!`
                  : pigVuln
                    ? `¡${atkDragon.name} golpea a ${target.name} (-${rawIncomingDmg}) y le aplica +10% daño recibido de todas las fuentes (2t)!`
                    : `${atkDragon.name}${atkDragon.unicornGoldMode ? ' [MODO ORO ×2]' : ''} golpea a ${target.name} con ${isBreath ? 'aliento' : 'garra'} de ${ELEMENT_META[atkDragon.element].label} (-${rawIncomingDmg}${target.archetype === 'bot' ? ', −10% daño a bomba' : ''}${shieldAbsorb > 0 ? `, ${shieldAbsorb} escudo` : ''}).`,
            'enemy',
            atkDragon.element
          );

          // Thestral illusion hit: stacks +33% bonus damage taken from the real Thestral!
          if (isThestralIllusionHit) {
            const nextStacks = (target.thestralIllusionHits ?? 0) + 1;
            localUnits = localUnits.map((u) =>
              u.id === target.id ? { ...u, thestralIllusionHits: nextStacks } : u
            );
            setUnits(localUnits);
            spawnPopup(target.pos, `ILUSIÓN +${nextStacks * 33}%`, 'status');
            addLog(
              `¡Una ilusión de Nocturnis marca a ${target.name}! El daño del Thestral real contra él sube a +${nextStacks * 33}%.`,
              'enemy',
              'air'
            );
          }

          // Unicorn Boss Phase Effects:
          // - Red: always applies Burn (2 turns)
          // - Green: grants 50% of damage dealt as shield to Celestia
          // - Blue (replaced yellow, isPaDrain): non-stacking -2 PA (1 turn)
          if (uniPhase && uniPhase.key === 'red' && nextHp > 0) {
            const burnVal = Math.max(15, Math.round(dmgCalc.amount * 0.2));
            const curTarget = localUnits.find((u) => u.id === target.id);
            if (curTarget) {
              const otherStatuses = curTarget.statuses.filter((s) => s.type !== 'burn');
              const prevBurn = curTarget.statuses.find((s) => s.type === 'burn');
              const nextBurnVal = prevBurn ? Math.max(prevBurn.value, burnVal) : burnVal;
              localUnits = localUnits.map((u) =>
                u.id === target.id
                  ? { ...u, statuses: [...otherStatuses, { type: 'burn', turns: 2, value: nextBurnVal }] }
                  : u
              );
              setUnits(localUnits);
              spawnPopup(target.pos, `QUEMADURA ${nextBurnVal}`, 'status');
              addLog(
                `¡${atkDragon.name} [ROJO] quema a ${target.name} (${nextBurnVal} daño/turno · 2 turnos)!`,
                'enemy',
                'fire'
              );
            }
          } else if (uniPhase && uniPhase.key === 'green') {
            const shieldGain = Math.max(1, Math.round(dmgCalc.amount * 0.5));
            localUnits = localUnits.map((u) =>
              u.id === atkDragon.id ? { ...u, shield: u.shield + shieldGain } : u
            );
            setUnits(localUnits);
            spawnPopup(atkDragon.pos, `+${shieldGain} ESC.`, 'heal');
            addLog(
              `¡${atkDragon.name} [VERDE] absorbe la mitad del daño y gana +${shieldGain} de escudo!`,
              'enemy',
              'earth'
            );
          } else if (uniPhase && uniPhase.isPaDrain && nextHp > 0) {
            const curTarget = localUnits.find((u) => u.id === target.id);
            if (curTarget) {
              // Non-stacking -2 PA penalty
              const otherStatuses = curTarget.statuses.filter((s) => s.type !== 'pa_loss');
              localUnits = localUnits.map((u) =>
                u.id === target.id
                  ? { ...u, statuses: [...otherStatuses, { type: 'pa_loss', turns: 1, value: 2 }] }
                  : u
              );
              setUnits(localUnits);
              spawnPopup(target.pos, '-2 PA (1T)', 'status');
              addLog(
                `¡${atkDragon.name} [AZUL] drena 2 PA a ${target.name} por 1 turno (no acumulable)!`,
                'enemy',
                'water'
              );
            }
          } else if (
            atkDragon.isBoss &&
            atkDragon.dragonVariant !== 'unicorn_boss' &&
            atkDragon.element === 'fire' &&
            nextHp > 0 &&
            Math.random() < 0.25
          ) {
            // Red boss dragon has 25% chance to inflict Burn (15% of ability damage for 2 turns)
            const burnVal = Math.max(1, Math.round(dmgCalc.amount * 0.15));
            const curTarget = localUnits.find((u) => u.id === target.id);
            if (curTarget) {
              const otherStatuses = curTarget.statuses.filter((s) => s.type !== 'burn');
              const prevBurn = curTarget.statuses.find((s) => s.type === 'burn');
              const nextBurnVal = prevBurn ? Math.max(prevBurn.value, burnVal) : burnVal;
              localUnits = localUnits.map((u) =>
                u.id === target.id
                  ? { ...u, statuses: [...otherStatuses, { type: 'burn', turns: 2, value: nextBurnVal }] }
                  : u
              );
              setUnits(localUnits);
              spawnPopup(target.pos, `QUEMADURA ${nextBurnVal}`, 'status');
              addLog(
                `¡${atkDragon.name} aplica Quemadura a ${target.name} (${nextBurnVal} daño/turno · 2 turnos)!`,
                'enemy',
                'fire'
              );
            }
          }

          // Elohim (light_deity_boss): Divine Light Judgment — self grace shield/heal + radiant AoE splash + -1 PA awe
          if (atkDragon.dragonVariant === 'light_deity_boss') {
            const graceShield = 85;
            const graceHeal = Math.max(25, Math.round(rawIncomingDmg * 0.15));
            localUnits = localUnits.map((u) =>
              u.id === atkDragon.id
                ? {
                    ...u,
                    shield: u.shield + graceShield,
                    hp: Math.min(u.maxHp, u.hp + graceHeal),
                  }
                : u
            );
            setUnits(localUnits);
            spawnPopup(atkDragon.pos, `GRACIA +${graceHeal} · +${graceShield} ESC.`, 'heal');
            addLog(
              `¡${atkDragon.name} irradia Gracia Divina (+${graceHeal} PV · +${graceShield} escudo)!`,
              'enemy',
              'fire'
            );

            // Radiant awe: -1 PA (1T) on crit or 35% chance
            if (nextHp > 0 && (dmgCalc.isCrit || Math.random() < 0.35)) {
              const curT = localUnits.find((u) => u.id === target.id && u.alive);
              if (curT) {
                const otherS = curT.statuses.filter((s) => s.type !== 'pa_loss');
                localUnits = localUnits.map((u) =>
                  u.id === target.id ? { ...u, statuses: [...otherS, { type: 'pa_loss', turns: 1, value: 1 }] } : u
                );
                setUnits(localUnits);
                spawnPopup(target.pos, '-1 PA LUZ', 'status');
              }
            }

            // Splash 50% divine damage to other player units within distance 2
            const splashTargets = localUnits.filter(
              (u) => u.alive && u.team === 'player' && u.id !== target.id && manhattan(u.pos, target.pos) <= 2
            );
            if (splashTargets.length > 0) {
              const splashRaw = Math.max(1, Math.round(rawIncomingDmg * 0.5));
              for (const st of splashTargets) {
                const splashFinal = st.archetype === 'bot' ? Math.max(1, Math.round(splashRaw * 0.9)) : splashRaw;
                const spRes = applyEnemyShieldAndHpDamage(st, splashFinal, false);
                localUnits = localUnits.map((u) =>
                  u.id === st.id ? { ...u, hp: spRes.nextHp, shield: spRes.nextShield, alive: spRes.nextHp > 0 } : u
                );
                spawnVfx('beam', 'fire', atkDragon.pos, st.pos);
                spawnPopup(st.pos, `JUICIO -${splashFinal}`, 'crit');
              }
              setUnits(localUnits);
              addLog(`¡El Juicio de Luz de ${atkDragon.name} alcanza a ${splashTargets.length} aliado(s) cercano(s)!`, 'enemy', 'fire');
            }
          }

          // Light Mode Hero signature powers (all 9 playable characters in Modo Luz)
          if (atkDragon.lightHeroArchetype) {
            const lArch = atkDragon.lightHeroArchetype;
            if (lArch === 'rogue') {
              // Rax de Luz: Bomba Solar — splash 45% + Burn
              if (nextHp > 0) {
                const curT = localUnits.find((u) => u.id === target.id && u.alive);
                if (curT) {
                  const burnVal = Math.max(20, Math.round(rawIncomingDmg * 0.15));
                  localUnits = localUnits.map((u) =>
                    u.id === target.id
                      ? { ...u, statuses: [...u.statuses.filter((s) => s.type !== 'burn'), { type: 'burn', turns: 2, value: burnVal }] }
                      : u
                  );
                }
              }
              const adj = localUnits.filter(
                (u) => u.alive && u.team === 'player' && u.id !== target.id && manhattan(u.pos, target.pos) === 1
              );
              const splashAmt = Math.max(1, Math.round(rawIncomingDmg * 0.45));
              for (const a of adj) {
                const spRes = applyEnemyShieldAndHpDamage(a, splashAmt, false);
                localUnits = localUnits.map((u) =>
                  u.id === a.id ? { ...u, hp: spRes.nextHp, shield: spRes.nextShield, alive: spRes.nextHp > 0 } : u
                );
                spawnVfx('explosion', 'fire', target.pos, a.pos);
                spawnPopup(a.pos, `BOMBA -${splashAmt}`, 'damage');
              }
              setUnits(localUnits);
              addLog(`¡${atkDragon.name} lanza Bomba Solar y quema a ${target.name}!`, 'enemy', 'fire');
            } else if (lArch === 'portal_mage') {
              // Lira de Luz: Rayo de Alba — self shield +55
              localUnits = localUnits.map((u) =>
                u.id === atkDragon.id ? { ...u, shield: u.shield + 55 } : u
              );
              setUnits(localUnits);
              spawnPopup(atkDragon.pos, '+55 ESC. ALBA', 'shield');
            } else if (lArch === 'gunslinger' && nextHp > 0) {
              // Colt de Luz: Tiro Solar — push target 1 tile away
              const dx = Math.sign(target.pos.x - atkDragon.pos.x);
              const dy = Math.sign(target.pos.y - atkDragon.pos.y);
              const pushTo = { x: target.pos.x + (Math.abs(dx) >= Math.abs(dy) ? dx : 0), y: target.pos.y + (Math.abs(dx) >= Math.abs(dy) ? 0 : dy) };
              if (inBounds(pushTo) && !isObstacle(pushTo, combinedObstacles) && !unitAt(pushTo, localUnits)) {
                localUnits = localUnits.map((u) => (u.id === target.id ? { ...u, pos: pushTo } : u));
                setUnits(localUnits);
                spawnPopup(pushTo, 'EMPUJE SOLAR', 'status');
              }
            } else if (lArch === 'beastmaster') {
              // Torin de Luz: Colmillo Radiante — heals 25% of damage
              const healAmt = Math.max(15, Math.round(rawIncomingDmg * 0.25));
              localUnits = localUnits.map((u) =>
                u.id === atkDragon.id ? { ...u, hp: Math.min(u.maxHp, u.hp + healAmt) } : u
              );
              setUnits(localUnits);
              spawnPopup(atkDragon.pos, `+${healAmt} PV`, 'heal');
            } else if (lArch === 'spartan') {
              // Leonidas de Luz: Égida de Oro — self shield +95
              localUnits = localUnits.map((u) =>
                u.id === atkDragon.id ? { ...u, shield: u.shield + 95 } : u
              );
              setUnits(localUnits);
              spawnPopup(atkDragon.pos, 'ÉGIDA +95 ESC.', 'shield');
            } else if (lArch === 'elemental_mage' && nextHp > 0) {
              // Orin de Luz: Convergencia Solar — Burn + Frost (-10% dmg)
              const curT = localUnits.find((u) => u.id === target.id && u.alive);
              if (curT) {
                const burnVal = Math.max(18, Math.round(rawIncomingDmg * 0.18));
                const nextSt = curT.statuses.filter((s) => s.type !== 'burn' && s.type !== 'frost');
                nextSt.push({ type: 'burn', turns: 2, value: burnVal });
                nextSt.push({ type: 'frost', turns: 1, value: 10 });
                localUnits = localUnits.map((u) => (u.id === target.id ? { ...u, statuses: nextSt } : u));
                setUnits(localUnits);
                spawnPopup(target.pos, 'QUEMA + HIELO', 'status');
              }
            } else if (lArch === 'ninja_assassin' && nextHp > 0) {
              // Akane de Luz: Filo de Luz — applies Poison
              const curT = localUnits.find((u) => u.id === target.id && u.alive);
              if (curT) {
                const nextSt = curT.statuses.filter((s) => s.type !== 'poison');
                nextSt.push({ type: 'poison', turns: 2, value: 45 });
                localUnits = localUnits.map((u) => (u.id === target.id ? { ...u, statuses: nextSt } : u));
                setUnits(localUnits);
                spawnPopup(target.pos, 'VENENO LUZ', 'status');
              }
            } else if (lArch === 'blood_dancer') {
              // Kairo de Luz: Danza del Alba — lifesteals 40% of damage
              const healAmt = Math.max(20, Math.round(rawIncomingDmg * 0.4));
              localUnits = localUnits.map((u) =>
                u.id === atkDragon.id ? { ...u, hp: Math.min(u.maxHp, u.hp + healAmt) } : u
              );
              setUnits(localUnits);
              spawnPopup(atkDragon.pos, `ROBO +${healAmt} PV`, 'heal');
            } else if (lArch === 'reaction_mage' && nextHp > 0) {
              // Nyx de Luz: Reacción Divina — +10% Vulnerable & -1 PA
              const curT = localUnits.find((u) => u.id === target.id && u.alive);
              if (curT) {
                const withVuln = applyPigVulnerable(curT.statuses).filter((s) => s.type !== 'pa_loss');
                withVuln.push({ type: 'pa_loss', turns: 1, value: 1 });
                localUnits = localUnits.map((u) => (u.id === target.id ? { ...u, statuses: withVuln } : u));
                setUnits(localUnits);
                spawnPopup(target.pos, '+10% · -1 PA', 'status');
              }
            } else if (lArch === 'wind_monk') {
              // Zephir de Luz: Ráfaga Celestial — pushes target + grants Wind Shield
              const windShield = Math.max(40, Math.round(atkDragon.maxHp * 0.08));
              localUnits = localUnits.map((u) =>
                u.id === atkDragon.id ? { ...u, shield: u.shield + windShield } : u
              );
              setUnits(localUnits);
              spawnPopup(atkDragon.pos, `ESCUDO LUZ +${windShield}`, 'shield');
            }
          }

          await sleep(420);
          if (battleTokenRef.current !== token) return;

          const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (outcome === 'defeat') {
            sfx.defeat();
            setPhase('defeat');
            return;
          }
        }
      } else if (action.blindSmokeTargetPos) {
        // Dragon blind-searches inside Akane's smoke shroud!
        const blindPos = action.blindSmokeTargetPos;
        const atkDragon = localUnits.find((u) => u.id === dragonId);
        if (atkDragon) {
          const facing = blindPos.x >= atkDragon.pos.x ? 'right' : 'left';
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, facing } : u));
          setUnits(localUnits);
          triggerAttackAnim(atkDragon.id);
          const isBreath = action.attackKind === 'breath';
          if (atkDragon.isBoss) sfx.dragonRoar();
          else if (atkDragon.element === 'fire') sfx.fire();
          else if (atkDragon.element === 'water') sfx.water();
          else if (atkDragon.element === 'earth') sfx.earth();
          else sfx.air();
          spawnVfx(isBreath || atkDragon.isBoss ? 'breath' : 'slash', atkDragon.element, atkDragon.pos, blindPos);
          await sleep(isBreath || atkDragon.isBoss ? 250 : 180);

          const victim = localUnits.find(
            (u) => u.alive && u.team === 'player' && !u.isShadowClone && u.pos.x === blindPos.x && u.pos.y === blindPos.y
          );
          if (victim) {
            const dmgCalc = computeDamage({
              baseDamage: Math.round(
                (isBreath ? (atkDragon.isBoss ? 34 : 20) : (atkDragon.isBoss ? 28 : 16)) *
                  (atkDragon.dragonVariant?.startsWith('griffin_') ? 1.1 : 1)
              ),
              attacker: atkDragon,
              defender: victim,
              element: atkDragon.element,
              distance: Math.max(1, manhattan(atkDragon.pos, blindPos)),
            });
            const ignoresShield = atkDragon.dragonVariant === 'crystal_lynx';
            const lynxBlindDmg = ignoresShield ? Math.round(dmgCalc.amount * 2.23) : dmgCalc.amount;
            const { shieldAbsorb, nextHp, spartanShieldHit } = applyEnemyShieldAndHpDamage(victim, lynxBlindDmg, ignoresShield);
            const cabbageDebuff =
              (atkDragon.dragonVariant === 'cabbage_frog' || atkDragon.dragonVariant === 'light_lettuce_toad') && nextHp > 0
                ? applyCabbageWeaken(victim.statuses)
                : null;
            const pigVuln = atkDragon.dragonVariant === 'unicorn_pig' && nextHp > 0;
            localUnits = localUnits.map((u) =>
              u.id === victim.id
                ? {
                    ...u,
                    hp: nextHp,
                    shield: victim.shield - shieldAbsorb,
                    alive: nextHp > 0,
                    statuses: cabbageDebuff
                      ? cabbageDebuff.next
                      : pigVuln
                        ? applyPigVulnerable(victim.statuses)
                        : u.statuses,
                  }
                : u
            );
            setUnits(localUnits);
            flashUnit(victim.id);
            triggerShake();
            spawnPopup(
              blindPos,
              ignoresShield && victim.shield > 0
                ? `¡IGNORA ESCUDO! -${lynxBlindDmg}`
                : spartanShieldHit && shieldAbsorb > 0
                  ? `ESCUDO ×2.25 -${shieldAbsorb}`
                  : cabbageDebuff
                    ? `¡EN HUMO! -${lynxBlindDmg} · -${cabbageDebuff.appliedVal}%`
                  : pigVuln
                    ? `¡EN HUMO! -${dmgCalc.amount} · +10% VULN.`
                    : `¡EN HUMO! -${dmgCalc.amount}`,
              'crit'
            );
            addLog(
              ignoresShield && victim.shield > 0
                ? `¡${atkDragon.name} ataca a ciegas en el humo, ignora el escudo de ${victim.name} y golpea su vida (-${dmgCalc.amount})!`
                : pigVuln
                  ? `¡${atkDragon.name} golpea a ciegas a ${victim.name} (-${dmgCalc.amount}) y aplica +10% daño recibido!`
                  : `¡${atkDragon.name} ataca a ciegas en el humo y alcanza a ${victim.name} (-${dmgCalc.amount})!`,
              'enemy',
              atkDragon.element
            );
            const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
            if (outcome === 'defeat') {
              sfx.defeat();
              setPhase('defeat');
              return;
            }
          } else {
            spawnPopup(blindPos, '¡FALLA EN HUMO!', 'portal');
            addLog(`${atkDragon.name} busca a ciegas en el humo y falla.`, 'enemy', 'air');
          }
        }
        await sleep(320);
      } else {
        addLog(`${dragon.name} reposiciona sus alas.`, 'enemy');
        await sleep(240);
      }

      if (battleTokenRef.current !== token) return;
      advanceTurnRef.current();
    },
    [addLog, applyVictoryRewards, checkBattleOutcome, dungeon, flashUnit, spawnPopup, spawnVfx, stageIdx, triggerAttackAnim, triggerHeavyShake, triggerHopAnim, triggerShake]
  );

  const advanceTurn = useCallback(() => {
    const token = battleTokenRef.current;
    const order = turnOrderRef.current;
    let localUnits = unitsRef.current;
    if (order.length === 0) return;

    // Clear temporary end-of-turn Spartan bonus leap & trigger end-of-turn burns on enemy units
    const prevUnitId = order[turnCursorRef.current];
    const prevUnit = prevUnitId ? localUnits.find((u) => u.id === prevUnitId) : undefined;
    const endTurnBurnTriggers: Array<{ pos: GridPos; name: string; dmg: number; pmUsed: number; isPmBurn: boolean; isPoison?: boolean }> = [];
    const curSmokeAtEnd = smokeZoneRef.current;
    const prevCloneInSmoke = Boolean(
      prevUnit && prevUnit.isShadowClone && prevUnit.alive && isTileInSmoke(prevUnit.pos, curSmokeAtEnd, shurikenMarkRef.current)
    );
    const despawnedClone =
      prevUnit && prevUnit.isShadowClone && prevUnit.alive && !prevCloneInSmoke
        ? { pos: { ...prevUnit.pos }, name: prevUnit.name }
        : null;
    const persistedClone =
      prevUnit && prevUnit.isShadowClone && prevUnit.alive && prevCloneInSmoke
        ? { pos: { ...prevUnit.pos }, name: prevUnit.name }
        : null;
    if (prevUnitId) {
      localUnits = localUnits.map((u) => {
        let updated = u;
        if (u.id === prevUnitId && u.isShadowClone && u.alive && !prevCloneInSmoke) {
          return { ...updated, alive: false, cloneTurnsLeft: 0 };
        }
        if (u.id === prevUnitId && (u.bonusLeapCharges ?? 0) > 0) {
          updated = { ...updated, bonusLeapCharges: 0 };
        }
        // End-of-turn Quemadura & Quemadura de PM for the enemy whose turn just ended
        if (u.id === prevUnitId && u.alive && u.team === 'enemy') {
          const isInv = u.statuses.some((s) => s.type === 'invulnerable');
          const enemyPmUsed = u.pmSpentThisTurn ?? 0;
          let totalEndBurn = 0;
          let pmBurnHit = 0;
          let normalBurnHit = 0;
          let poisonHit = 0;
          const nextStatuses = u.statuses
            .map((st) => {
              if (st.type === 'pm_burn') {
                if (!isInv) {
                  const effPm = Math.max(1, enemyPmUsed);
                  const d = st.value * effPm;
                  totalEndBurn += d;
                  pmBurnHit += d;
                }
                return { ...st, turns: st.turns - 1, pendingTurn: false };
              }
              if (st.type === 'burn') {
                if (!isInv) {
                  const d = st.percentCurrentHp && st.percentCurrentHp > 0
                    ? Math.max(1, Math.round(u.hp * st.percentCurrentHp))
                    : st.value;
                  totalEndBurn += d;
                  normalBurnHit += d;
                }
                return { ...st, turns: st.turns - 1 };
              }
              if (st.type === 'poison') {
                if (!isInv) {
                  totalEndBurn += st.value;
                  poisonHit += st.value;
                }
                return { ...st, turns: st.turns - 1 };
              }
              return st;
            })
            .filter((st) => st.turns > 0);
          const nextHp = Math.max(0, u.hp - totalEndBurn);
          updated = { ...updated, hp: nextHp, alive: nextHp > 0, statuses: nextStatuses };
          if (pmBurnHit > 0) {
            endTurnBurnTriggers.push({ pos: u.pos, name: u.name, dmg: pmBurnHit, pmUsed: Math.max(1, enemyPmUsed), isPmBurn: true });
          }
          if (normalBurnHit > 0) {
            endTurnBurnTriggers.push({ pos: u.pos, name: u.name, dmg: normalBurnHit, pmUsed: 0, isPmBurn: false });
          }
          if (poisonHit > 0) {
            endTurnBurnTriggers.push({ pos: u.pos, name: u.name, dmg: poisonHit, pmUsed: 0, isPmBurn: false, isPoison: true });
          }
        }
        return updated;
      });
    }

    // Giant Ancestral Mushroom passive: every time it ends its turn, auto-cast Epidemia (2 hits) on all poisoned enemies!
    if (prevUnit && prevUnit.alive && prevUnit.isGiantMushroom) {
      const poisonedSources = localUnits.filter(
        (u) => u.alive && u.team === 'enemy' && u.statuses.some((s) => s.type === 'poison')
      );
      if (poisonedSources.length > 0) {
        const spreadTargets = new Set<string>();
        const instantDmgMap = new Map<string, number>();
        poisonedSources.forEach((src) => {
          const pSt = src.statuses.find((s) => s.type === 'poison');
          const hitTick = Math.max(14, pSt?.value ?? 14) * 2;
          instantDmgMap.set(src.id, hitTick);
          const near = localUnits.filter(
            (e) => e.alive && e.team === 'enemy' && e.id !== src.id && manhattan(e.pos, src.pos) <= 2
          );
          if (near.length > 0) {
            spawnVfx('spore_contagion', 'air', src.pos, src.pos, near.map((n) => n.pos));
            near.forEach((n) => spreadTargets.add(n.id));
          } else {
            spawnVfx('spore_cloud', 'air', src.pos, src.pos, getAoeTiles(src.pos, 'diamond1'));
          }
        });
        localUnits = localUnits.map((u) => {
          if (!u.alive || u.team !== 'enemy') return u;
          const singleHit = instantDmgMap.get(u.id) ?? 0;
          const getsSpread = spreadTargets.has(u.id);
          if (singleHit === 0 && !getsSpread) return u;
          let curShield = u.shield;
          let curHp = u.hp;
          if (singleHit > 0) {
            // Hit 1
            const s1 = Math.min(curShield, singleHit);
            curShield -= s1;
            curHp = Math.max(0, curHp - (singleHit - s1));
            // Hit 2
            if (curHp > 0) {
              const s2 = Math.min(curShield, singleHit);
              curShield -= s2;
              curHp = Math.max(0, curHp - (singleHit - s2));
            }
          }
          const nextSt = getsSpread && curHp > 0
            ? [...u.statuses.filter((s) => s.type !== 'poison'), { type: 'poison' as const, turns: 3, value: 16 }]
            : u.statuses;
          return { ...u, hp: curHp, shield: curShield, alive: curHp > 0, statuses: nextSt };
        });
        setUnits(localUnits);
        sfx.water();
        triggerHeavyShake();
        spawnPopup(prevUnit.pos, '¡EPIDEMIA AUTO!', 'portal');
        instantDmgMap.forEach((hitDmg, enId) => {
          const en = localUnits.find((u) => u.id === enId);
          if (en) spawnPopup(en.pos, `EPIDEMIA 2× -${hitDmg}`, 'crit');
        });
        spreadTargets.forEach((enId) => {
          if (instantDmgMap.has(enId)) return;
          const en = localUnits.find((u) => u.id === enId);
          if (en) spawnPopup(en.pos, '¡CONTAGIO 16/t!', 'status');
        });
        addLog(
          `¡El Hongo Ancestral pasa turno y activa Epidemia (×2) en ${poisonedSources.length} enemigo(s) envenenado(s)!`,
          'player',
          'air'
        );
        const autoOut = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (autoOut === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (autoOut === 'victory') {
          sfx.victory();
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
      }
    }

    let cursor = turnCursorRef.current;
    let nextRound = roundRef.current;
    let nextUnit: Unit | undefined;

    for (let step = 0; step < order.length; step++) {
      cursor += 1;
      if (cursor >= order.length) {
        cursor = 0;
        nextRound += 1;
      }
      const cand = localUnits.find((u) => u.id === order[cursor]);
      if (cand && cand.alive) {
        nextUnit = cand;
        break;
      }
    }

    if (!nextUnit) return;

    setRound(nextRound);
    setTurnCursor(cursor);
    setSelectedSpellId(null);
    setHoveredSpellId(null);

    // Process start-of-turn cooldowns, PA/PM refresh, Burn damage, Root PM penalty, PA loss, Griffin Buff
    let pmPenalty = 0;
    let paPenalty = 0;
    let griffinBuffPa = 0;
    let griffinBuffPm = 0;
    let burnDmg = 0;
    const isNextInvuln = nextUnit.statuses.some((s) => s.type === 'invulnerable');
    const nextEnemyPmUsed = nextUnit.pmSpentThisTurn ?? 0;
    const updatedStatuses = nextUnit.statuses
      .map((st) => {
        if (st.type === 'burn') {
          if (!isNextInvuln) {
            if (st.percentCurrentHp && st.percentCurrentHp > 0) {
              burnDmg += Math.max(1, Math.round(nextUnit!.hp * st.percentCurrentHp));
            } else {
              burnDmg += st.value;
            }
          }
          // For enemies, burn duration ticks once per full turn at end-of-turn
          if (nextUnit!.team === 'enemy') return st;
        }
        if (st.type === 'pm_burn') {
          if (nextUnit!.team === 'enemy' && !isNextInvuln) {
            const effPm = Math.max(1, nextEnemyPmUsed);
            burnDmg += st.value * effPm;
          }
          return st;
        }
        if (st.type === 'root') pmPenalty += st.value;
        if (st.type === 'pa_loss') paPenalty += st.value;
        if (st.type === 'griffin_buff') {
          griffinBuffPa += 1;
          griffinBuffPm += 1;
        }
        if (st.type === 'poison' && nextUnit!.team === 'enemy') return st;
        if (st.type === 'invulnerable' || st.type === 'bleed_mark' || st.type === 'elem_mark' || st.type === 'shark_mark') return st;
        return { ...st, turns: st.turns - 1 };
      })
      .filter((st) => st.turns > 0);

    const updatedCooldowns: Record<string, number> = {};
    Object.entries(nextUnit.cooldowns).forEach(([k, v]) => {
      if (v > 1) updatedCooldowns[k] = v - 1;
    });

    // Akane's Bomba de Humo persists until detonated with Katon (only expires if turnsLeft < 90)
    let smokeExpiredPos: GridPos | null = null;
    const curSmokeNext = smokeZoneRef.current;
    if (curSmokeNext && curSmokeNext.ownerId === nextUnit.id && curSmokeNext.turnsLeft < 90) {
      const nextSmokeTurns = curSmokeNext.turnsLeft - 1;
      if (nextSmokeTurns <= 0) {
        smokeExpiredPos = { ...curSmokeNext.center };
        smokeZoneRef.current = null;
        setSmokeZone(null);
        updatedCooldowns.bomba_humo = 3;
      } else {
        const updatedSmoke = { ...curSmokeNext, turnsLeft: nextSmokeTurns };
        smokeZoneRef.current = updatedSmoke;
        setSmokeZone(updatedSmoke);
      }
    }

    // Tick Akane's Shuriken Mark duration (independent of smoke expiry so smoke-shuriken keeps its tile smoke for 2 turns!)
    const curShurikenNext = shurikenMarkRef.current;
    if (curShurikenNext && curShurikenNext.ownerId === nextUnit.id) {
      const enemyGone =
        curShurikenNext.kind === 'enemy' &&
        !localUnits.some((u) => u.id === curShurikenNext.targetUnitId && u.alive);
      const nextMarkTurns = curShurikenNext.turnsLeft - 1;
      if (enemyGone || nextMarkTurns <= 0) {
        shurikenMarkRef.current = null;
        setShurikenMark(null);
        if (!updatedCooldowns.danza_espadas) updatedCooldowns.danza_espadas = 2;
      } else {
        const updatedMark = { ...curShurikenNext, turnsLeft: nextMarkTurns };
        shurikenMarkRef.current = updatedMark;
        setShurikenMark(updatedMark);
      }
    }

    // Tick Morwen's Infested Zones duration at the start of Morwen's turn
    if (nextUnit.archetype === 'spore_necromancer' && infestedZonesRef.current.length > 0) {
      const nextZones = infestedZonesRef.current
        .map((z) => (z.ownerId === nextUnit.id ? { ...z, turnsLeft: z.turnsLeft - 1 } : z))
        .filter((z) => z.turnsLeft > 0);
      infestedZonesRef.current = nextZones;
      setInfestedZones(nextZones);
    }

    // Golden Griffin boss reactivates invulnerability every 3 turns
    let reactivatedGoldInvuln = false;
    if (nextUnit.dragonVariant === 'griffin_gold_boss' && !updatedCooldowns.gold_invuln) {
      reactivatedGoldInvuln = true;
      updatedCooldowns.gold_invuln = 3;
    }

    // Prismatic Unicorn boss starts Rainbow (all colors), then shifts on each turn:
    // Turn 1: Blue → Turn 2: Green → Turn 3: Red → Turn 4: Purple → Turn 5: Gold (+100% dmg, 1 turn) → Turn 6: Yellow → repeats
    let nextUnicornPhaseIndex = nextUnit.unicornPhaseIndex;
    let nextUnicornGoldMode = Boolean(nextUnit.unicornGoldMode);
    let nextUnicornElement = nextUnit.element;
    let shiftedUnicornPhase: (typeof UNICORN_BOSS_PHASES)[number] | null = null;
    if (nextUnit.dragonVariant === 'unicorn_boss') {
      const curIdx = nextUnit.unicornPhaseIndex ?? -1;
      const nextIdx = curIdx < 0 ? 0 : (curIdx + 1) % UNICORN_BOSS_PHASES.length;
      const phase = UNICORN_BOSS_PHASES[nextIdx];
      nextUnicornPhaseIndex = nextIdx;
      nextUnicornGoldMode = Boolean(phase.isGold);
      nextUnicornElement = phase.element;
      shiftedUnicornPhase = phase;
    }

    // Check start-of-turn Tymador Glyph Wall damage for enemies
    let glyphDmg = 0;
    let glyphEl: ActiveVfx['element'] = 'fire';
    if (nextUnit.team === 'enemy' && bombsRef.current.length >= 2) {
      const ownerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
      const gMap = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, ownerAtk).tiles;
      const gTile = gMap.get(posKey(nextUnit.pos));
      if (gTile) {
        glyphDmg = gTile.damage;
        glyphEl = gTile.element;
      }
    }

    // Check start-of-turn Infested Zone damage & poison refresh for enemies
    let infestedDmg = 0;
    let infestedPoisonVal = 18;
    if (nextUnit.team === 'enemy' && infestedZonesRef.current.length > 0) {
      const hitZone = infestedZonesRef.current.find(
        (z) => z.turnsLeft > 0 && z.tiles.some((t) => t.x === nextUnit!.pos.x && t.y === nextUnit!.pos.y)
      );
      if (hitZone) {
        infestedDmg = hitZone.tickDamage;
        infestedPoisonVal = hitZone.poisonValue;
      }
    }

    const totalStartDmg = burnDmg + glyphDmg + infestedDmg;
    const shieldAbsorbStart = glyphDmg + infestedDmg > 0 ? Math.min(nextUnit.shield, glyphDmg + infestedDmg) : 0;
    const hpLostStart = Math.max(0, totalStartDmg - shieldAbsorbStart);
    const newHp = Math.max(0, nextUnit.hp - hpLostStart);
    const newShieldStart = nextUnit.shield - shieldAbsorbStart;

    // Tick down Hombre Bestia fusion duration & Furia Salvaje duration
    let nextBeastTurns = nextUnit.beastFormTurns ?? 0;
    let revertedFromBeast = false;
    if (nextBeastTurns > 0) {
      nextBeastTurns -= 1;
      if (nextBeastTurns === 0) revertedFromBeast = true;
    }

    let nextSporeFormTurns = nextUnit.sporeFormTurns ?? 0;
    let nextFungalGrowth = nextUnit.fungalGrowth ?? 0;
    if (nextSporeFormTurns > 0) {
      nextSporeFormTurns -= 1;
      if (nextSporeFormTurns === 0) nextFungalGrowth = 0;
    }

    let nextBuffTurns = nextUnit.beastBuffTurns ?? 0;
    if (nextUnit.archetype === 'beast_hound' && nextBuffTurns > 0) {
      nextBuffTurns -= 1;
    }
    if (revertedFromBeast) {
      nextBuffTurns = 0;
    }

    const keepBeastBuff =
      !revertedFromBeast &&
      ((nextUnit.archetype === 'beast_hound' && nextBuffTurns > 0) ||
        (nextUnit.archetype === 'beastmaster' && nextBeastTurns > 0));
    const activeBuffPa = keepBeastBuff ? Math.min(2, nextUnit.beastBuffPa ?? 0) : 0;
    const activeBuffPm = keepBeastBuff ? Math.min(2, nextUnit.beastBuffPm ?? 0) : 0;
    const nextEagleEyeTurns = Math.max(0, (nextUnit.eagleEyeTurns ?? 0) - 1);
    let nextStatusesStart = glyphDmg > 0 ? applyGlyphWeaken(updatedStatuses, glyphEl) : updatedStatuses;
    if (infestedDmg > 0) {
      nextStatusesStart = [
        ...nextStatusesStart.filter((s) => s.type !== 'poison'),
        { type: 'poison', turns: 3, value: infestedPoisonVal },
      ];
    }
    if (reactivatedGoldInvuln) {
      nextStatusesStart = [
        ...nextStatusesStart.filter((s) => s.type !== 'invulnerable'),
        { type: 'invulnerable', turns: 99, value: 1 },
      ];
    }

    const revertedFromBunnyBeast =
      nextUnit.dragonVariant === 'unicorn_bunny' && Boolean(nextUnit.bunnyBeastMode);
    if (revertedFromBunnyBeast) {
      nextStatusesStart = nextStatusesStart.filter((s) => s.type !== 'fury');
    }

    const prevInvisibleTurns = nextUnit.invisibleTurns ?? 0;
    const nextInvisibleTurns = Math.max(0, prevInvisibleTurns - 1);

    localUnits = localUnits.map((u) =>
      u.id === nextUnit!.id
        ? {
            ...u,
            pa: Math.max(0, u.maxPa + activeBuffPa + griffinBuffPa - paPenalty),
            pm: Math.max(
              0,
              (revertedFromBunnyBeast ? Math.max(1, u.maxPm - 2) : u.maxPm) - pmPenalty + activeBuffPm + griffinBuffPm
            ),
            maxPm: revertedFromBunnyBeast ? Math.max(1, u.maxPm - 2) : u.maxPm,
            name: revertedFromBunnyBeast ? 'Conejo Unicornio' : u.name,
            title: revertedFromBunnyBeast ? 'Señor de Zanahorias' : u.title,
            bunnyBeastMode: revertedFromBunnyBeast ? false : u.bunnyBeastMode,
            invisibleTurns: nextInvisibleTurns,
            invisibleLastPos: nextInvisibleTurns > 0 ? u.invisibleLastPos : undefined,
            hp: newHp,
            shield: newShieldStart,
            alive: newHp > 0,
            statuses: nextStatusesStart,
            cooldowns: updatedCooldowns,
            beastFormTurns: nextBeastTurns,
            sporeFormTurns: nextSporeFormTurns,
            fungalGrowth: nextFungalGrowth,
            beastBuffPa: activeBuffPa,
            beastBuffPm: activeBuffPm,
            beastBuffTurns: nextBuffTurns,
            eagleEyeTurns: nextEagleEyeTurns,
            castsThisTurn: 0,
            spellCastsThisTurn: {},
            hitsByTarget: {},
            pmSpentLastTurn: u.pmSpentThisTurn ?? 0,
            pmSpentThisTurn: 0,
            windDistance: 0,
            windPmGainedThisTurn: 0,
            element: u.dragonVariant === 'unicorn_boss' ? nextUnicornElement : u.element,
            unicornPhaseIndex: nextUnicornPhaseIndex,
            unicornGoldMode: nextUnicornGoldMode,
            portrait: revertedFromBeast ? GAME_ASSETS.beastmasterPortrait : u.portrait,
          }
        : u
    );
    setUnits(localUnits);

    // Morwen's Hongos Malditos pulse toxic spores at the start of Morwen's turn (diamond1 poison!)
    if (nextUnit.archetype === 'spore_necromancer' && nextUnit.team === 'player') {
      const mushrooms = localUnits.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === nextUnit.id);
      if (mushrooms.length > 0) {
        const poisonedNow = new Set<string>();
        mushrooms.forEach((mush) => {
          const sporeTiles = getAoeTiles(mush.pos, 'diamond1');
          spawnVfx('spore_cloud', 'earth', mush.pos, mush.pos, sporeTiles);
          localUnits.forEach((en) => {
            if (en.alive && en.team === 'enemy' && manhattan(en.pos, mush.pos) <= 1) {
              poisonedNow.add(en.id);
            }
          });
        });
        if (poisonedNow.size > 0) {
          localUnits = localUnits.map((u) => {
            if (!poisonedNow.has(u.id)) return u;
            const filtered = u.statuses.filter((s) => s.type !== 'poison');
            return { ...u, statuses: [...filtered, { type: 'poison', turns: 3, value: 14 }] };
          });
          setUnits(localUnits);
          localUnits
            .filter((u) => poisonedNow.has(u.id))
            .forEach((en) => spawnPopup(en.pos, 'ESPORAS 14/t', 'status'));
          addLog(
            `Los Hongos Malditos de ${nextUnit.name} esparcen esporas venenosas en ${poisonedNow.size} enemigo(s).`,
            'player',
            'earth'
          );
        }
      }
    }

    // Varek's Glifo Acuático del Ancla: grants +10% shield and +2 PM at start of Varek's turn while inside!
    if (nextUnit.archetype === 'tide_crossbow' && nextUnit.team === 'player') {
      const inGlyph = tideMarkersRef.current.some(
        (m) => m.kind === 'anchor' && m.ownerId === nextUnit!.id && manhattan(nextUnit!.pos, m.pos) <= (m.radius ?? 3)
      );
      if (inGlyph) {
        const shieldGain = Math.round(nextUnit.maxHp * 0.1);
        localUnits = localUnits.map((u) =>
          u.id === nextUnit!.id
            ? { ...u, shield: u.shield + shieldGain, pm: u.pm + 2 }
            : u
        );
        setUnits(localUnits);
        sfx.shield();
        spawnPopup(nextUnit.pos, `+${shieldGain} ESC · +2 PM`, 'shield');
        addLog(
          `${nextUnit.name} está dentro de su Glifo Acuático del Ancla: +${shieldGain} escudo (10%), +2 PM y Torrente listo como Tifón.`,
          'player',
          'water'
        );
      }
    }

    // Monster Shark's Rastreo Abisal delayed ambush drop triggers at the start of the shark's next turn!
    if (nextUnit.archetype === 'monster_shark' && nextUnit.team === 'player') {
      const markedEnemies = localUnits.filter(
        (u) =>
          u.alive &&
          u.team === 'enemy' &&
          u.statuses.some((s) => s.type === 'shark_mark' && (!s.sourceId || s.sourceId === nextUnit!.id))
      );
      if (markedEnemies.length > 0) {
        const prey = markedEnemies[0];
        const markSt = prey.statuses.find(
          (s) => s.type === 'shark_mark' && (!s.sourceId || s.sourceId === nextUnit!.id)
        );
        const sharkNow = localUnits.find((u) => u.id === nextUnit!.id) ?? nextUnit;
        const sharkGlyphBoost = tideMarkersRef.current.some(
          (m) => m.kind === 'anchor' && (!sharkNow.ownerId || m.ownerId === sharkNow.ownerId) && manhattan(sharkNow.pos, m.pos) <= (m.radius ?? 3)
        );
        const dropCandidates: GridPos[] = [
          { x: prey.pos.x + 1, y: prey.pos.y },
          { x: prey.pos.x - 1, y: prey.pos.y },
          { x: prey.pos.x, y: prey.pos.y + 1 },
          { x: prey.pos.x, y: prey.pos.y - 1 },
          { x: prey.pos.x + 1, y: prey.pos.y + 1 },
          { x: prey.pos.x - 1, y: prey.pos.y - 1 },
          { x: prey.pos.x + 1, y: prey.pos.y - 1 },
          { x: prey.pos.x - 1, y: prey.pos.y + 1 },
        ];
        const landingPos =
          dropCandidates.find(
            (pt) =>
              inBounds(pt) &&
              !isObstacle(pt, activeObstaclesRef.current) &&
              !localUnits.some((u) => u.alive && u.id !== sharkNow.id && u.pos.x === pt.x && u.pos.y === pt.y) &&
              !bombAt(pt, bombsRef.current)
          ) ?? sharkNow.pos;
        const ambushDmg = computeDamage({
          baseDamage: Math.round((markSt?.value ?? 118) * (sharkGlyphBoost ? 1.2 : 1)),
          attacker: sharkNow,
          defender: prey,
          element: 'water',
          distance: 1,
        }).amount;
        const sAbs = Math.min(prey.shield, ambushDmg);
        const nHp = Math.max(0, prey.hp - (ambushDmg - sAbs));
        const clearMark = (sts: StatusEffect[]) =>
          sts.filter((s) => !(s.type === 'shark_mark' && (!s.sourceId || s.sourceId === nextUnit!.id)));
        localUnits = localUnits.map((u) => {
          if (u.id === sharkNow.id) {
            return { ...u, pos: { ...landingPos }, facing: prey.pos.x >= landingPos.x ? 'right' : 'left' };
          }
          if (u.id === prey.id) {
            return {
              ...u,
              hp: nHp,
              shield: prey.shield - sAbs,
              alive: nHp > 0,
              statuses: nHp > 0 ? clearMark(u.statuses) : [],
            };
          }
          return u;
        });
        setUnits(localUnits);
        sfx.water();
        triggerHeavyShake();
        spawnVfx('shark_ambush_drop', 'water', sharkNow.pos, prey.pos);
        spawnPopup(prey.pos, `¡EMBOSCADA! -${ambushDmg}`, 'crit');
        addLog(
          `¡${sharkNow.name} cae desde las profundidades sobre ${prey.name} gracias a Rastreo Abisal (-${ambushDmg})!`,
          'player',
          'water'
        );
        const ambushOut = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (ambushOut === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (ambushOut === 'victory') {
          sfx.victory();
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
      }
    }

    if (prevInvisibleTurns > 0 && nextInvisibleTurns === 0) {
      spawnPopup(nextUnit.pos, 'VISIBLE DE NUEVO', 'status');
      addLog(`${nextUnit.name} vuelve a hacerse visible.`, 'enemy', 'air');
    }

    if (revertedFromBunnyBeast) {
      spawnPopup(nextUnit.pos, 'FIN MODO BESTIA', 'status');
      addLog('Conejo Unicornio vuelve a su forma normal tras 1 turno en modo Bestia.', 'enemy', 'earth');
    }

    if (despawnedClone) {
      spawnVfx('portal_burst', 'air', despawnedClone.pos, despawnedClone.pos);
      spawnPopup(despawnedClone.pos, 'SOMBRA DISIPADA', 'portal');
      addLog(`${despawnedClone.name} desaparece al terminar su turno.`, 'player', 'air');
    }
    if (persistedClone) {
      spawnVfx('portal_burst', 'air', persistedClone.pos, persistedClone.pos);
      spawnPopup(persistedClone.pos, '¡PERSISTE EN HUMO!', 'portal');
      addLog(`¡${persistedClone.name} se oculta en el humo y sobrevive otro turno!`, 'player', 'air');
    }
    if (smokeExpiredPos) {
      spawnPopup(smokeExpiredPos, 'HUMO DISIPADO (3t CD)', 'status');
      addLog('La Bomba de Humo se disipa. Enfriamiento iniciado (3 turnos para volver a usarla).', 'player', 'air');
    }
    if (revertedFromBeast) {
      spawnPopup(nextUnit.pos, 'FORMA HUMANA', 'status');
      addLog(`${nextUnit.name} regresa a su forma humana.`, 'player', 'earth');
    }
    if (reactivatedGoldInvuln) {
      sfx.shield();
      spawnVfx('shield', 'air', nextUnit.pos, nextUnit.pos);
      spawnPopup(nextUnit.pos, '¡INVULNERABLE!', 'shield');
      addLog(`¡${nextUnit.name} reactiva su Invulnerabilidad dorada! El próximo hechizo se la romperá.`, 'enemy', 'air');
    }
    if (shiftedUnicornPhase) {
      if (shiftedUnicornPhase.isGold) {
        sfx.dragonRoar();
        triggerHeavyShake();
        spawnVfx('explosion', 'fire', nextUnit.pos, nextUnit.pos);
        spawnPopup(nextUnit.pos, '¡MODO ORO! +100% DAÑO', 'crit');
        addLog(`¡${nextUnit.name} entra en MODO ORO! +100% de daño durante este turno.`, 'enemy', 'fire');
      } else {
        sfx.portalOpen();
        spawnVfx('portal_burst', shiftedUnicornPhase.element, nextUnit.pos, nextUnit.pos);
        spawnPopup(nextUnit.pos, `COLOR · ${shiftedUnicornPhase.label}`, 'status');
        addLog(`${nextUnit.name} cambia a color ${shiftedUnicornPhase.label} (${ELEMENT_META[shiftedUnicornPhase.element].label}).`, 'enemy', shiftedUnicornPhase.element);
      }
    }

    if (endTurnBurnTriggers.length > 0) {
      triggerShake();
      for (const bt of endTurnBurnTriggers) {
        if (bt.isPoison) {
          sfx.water();
          spawnVfx('poison_dart', 'earth', bt.pos, bt.pos);
          spawnPopup(bt.pos, 'VENENO', 'status');
          spawnPopup(bt.pos, `-${bt.dmg}`, 'damage');
          addLog(`${bt.name} sufre ${bt.dmg} de Veneno al final de su turno.`, 'player', 'earth');
        } else {
          sfx.fire();
          spawnVfx('explosion', 'fire', bt.pos, bt.pos);
          spawnPopup(bt.pos, bt.isPmBurn ? 'QUEM. PM' : 'QUEMADURA', 'status');
          spawnPopup(bt.pos, `-${bt.dmg}`, 'damage');
          addLog(
            bt.isPmBurn
              ? `${bt.name} sufre ${bt.dmg} de Quemadura de PM al terminar turno (${bt.pmUsed} PM usados).`
              : `${bt.name} sufre ${bt.dmg} de Quemadura al terminar turno.`,
            'player',
            'fire'
          );
        }
      }
    }

    if (burnDmg > 0) {
      sfx.fire();
      spawnVfx('explosion', 'fire', nextUnit.pos, nextUnit.pos);
      spawnPopup(nextUnit.pos, `-${burnDmg} QUEM.`, 'damage');
      addLog(`${nextUnit.name} sufre ${burnDmg} de Quemadura al iniciar turno.`, nextUnit.team === 'enemy' ? 'player' : 'enemy', 'fire');
    }
    if (glyphDmg > 0) {
      if (glyphEl === 'fire') sfx.fire();
      else if (glyphEl === 'earth') sfx.earth();
      else sfx.water();
      const extraTag = glyphEl === 'earth' ? ' · -1 PM' : glyphEl === 'water' ? ' · -1 PA' : '';
      spawnVfx(glyphEl === 'fire' ? 'explosion' : glyphEl === 'earth' ? 'quake' : 'storm', glyphEl, nextUnit.pos, nextUnit.pos);
      spawnPopup(nextUnit.pos, `GLIFO -${glyphDmg}${extraTag}`, 'crit');
      addLog(`${nextUnit.name} inicia turno en un Glifo de ${glyphEl === 'earth' ? 'Tierra (-1 PM acum.)' : glyphEl === 'water' ? 'Agua (-1 PA acum.)' : 'Fuego'} y sufre ${glyphDmg} de daño.`, 'player', glyphEl);
    }
    if (infestedDmg > 0) {
      sfx.earth();
      spawnVfx('spore_cloud', 'water', nextUnit.pos, nextUnit.pos, getAoeTiles(nextUnit.pos, 'diamond1'));
      spawnPopup(nextUnit.pos, `INFESTADO -${infestedDmg}`, 'crit');
      addLog(`${nextUnit.name} inicia turno en Zona Infestada: -${infestedDmg} y Veneno (${infestedPoisonVal}/t).`, 'player', 'water');
    }
    if (pmPenalty > 0) {
      spawnPopup(nextUnit.pos, `-${pmPenalty} PM`, 'status');
    }
    if (paPenalty > 0) {
      spawnPopup(nextUnit.pos, `-${paPenalty} PA`, 'status');
      addLog(`${nextUnit.name} inicia turno con -${paPenalty} PA.`, nextUnit.team === 'enemy' ? 'player' : 'enemy', 'water');
    }

    const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
    if (outcome === 'stage_clear') {
      sfx.victory();
      setPhase('stage_clear');
      return;
    }
    if (outcome === 'victory') {
      applyVictoryRewards(dungeon);
      setPhase('victory');
      return;
    }
    if (outcome === 'defeat') {
      sfx.defeat();
      setPhase('defeat');
      return;
    }

    if (newHp <= 0) {
      // Died from burn, advance again!
      setTimeout(() => {
        if (battleTokenRef.current === token) advanceTurnRef.current();
      }, 300);
      return;
    }

    if (nextUnit.team === 'enemy') {
      runEnemyTurn(nextUnit.id, token);
    } else {
      // Every time the player's turn starts, their bombs grow bigger & gain +25% damage per turn (up to +100%)
      if (bombsRef.current.some((bm) => bm.ownerId === nextUnit!.id && (bm.charge ?? 0) < 4)) {
        const grown = bombsRef.current.map((bm) =>
          bm.ownerId === nextUnit!.id && (bm.charge ?? 0) < 4
            ? { ...bm, charge: (bm.charge ?? 0) + 1 }
            : bm
        );
        setBombs(grown);
        grown.forEach((bm) => {
          if (bm.ownerId === nextUnit!.id) {
            const prevCharge = bombsRef.current.find((b) => b.id === bm.id)?.charge ?? 0;
            if (bm.charge > prevCharge) {
              spawnPopup(bm.pos, `+${bm.charge * 25}% DAÑO`, 'portal');
            }
          }
        });
        addLog(`Tus bombas crecen y ganan +25% de daño.`, 'player', 'fire');
      }
      setPhase('player_turn');
    }
  }, [addLog, applyVictoryRewards, checkBattleOutcome, dungeon, runEnemyTurn, spawnPopup, spawnVfx, stageIdx]);

  useEffect(() => {
    advanceTurnRef.current = advanceTurn;
  }, [advanceTurn]);

  const handleMoveAlongPath = useCallback(
    async (unitId: string, path: GridPos[], cost: number, viaPortal?: boolean) => {
      const token = battleTokenRef.current;
      setPhase('animating');
      setSelectedSpellId(null);

      let localUnits = unitsRef.current;
      const movingUnit = localUnits.find((u) => u.id === unitId);
      const isPortalMage = movingUnit?.archetype === 'portal_mage';

      // When Portal Mage teleports through a portal, dash smoothly between portals with a celeste Wakfu trail instead of walking!
      if (isPortalMage && viaPortal && path.length > 1) {
        for (let i = 1; i < path.length; i++) {
          if (battleTokenRef.current !== token) return;
          const step = path[i];
          const prev = localUnits.find((u) => u.id === unitId)?.pos ?? step;
          const isTeleportJump = manhattan(prev, step) > 1;

          sfx.portalDash();
          spawnVfx('portal_dash_trail', 'air', prev, step);
          if (isTeleportJump) {
            spawnPopup(step, '¡PORTAL!', 'portal');
          }

          localUnits = localUnits.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  pos: { ...step },
                  facing: step.x > prev.x ? 'right' : step.x < prev.x ? 'left' : u.facing,
                  portalAnim: 'dash',
                }
              : u
          );
          setUnits(localUnits);
          await sleep(isTeleportJump ? 260 : 140);
          if (battleTokenRef.current !== token) return;
          localUnits = localUnits.map((u) => (u.id === unitId ? { ...u, portalAnim: undefined } : u));
          setUnits(localUnits);
        }
      } else {
        for (let i = 1; i < path.length; i++) {
          if (battleTokenRef.current !== token) return;
          const step = path[i];
          const prev = localUnits.find((u) => u.id === unitId)?.pos ?? step;
          const isTeleportJump = manhattan(prev, step) > 1;

          if (isTeleportJump) {
            sfx.portalDash();
            spawnVfx('portal_dash_trail', 'air', prev, step);
            spawnPopup(step, '¡PORTAL!', 'portal');
          } else {
            sfx.step();
          }

          localUnits = localUnits.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  pos: { ...step },
                  facing: step.x > prev.x ? 'right' : step.x < prev.x ? 'left' : u.facing,
                  portalAnim: isTeleportJump ? 'dash' : undefined,
                }
              : u
          );
          setUnits(localUnits);
          if (!isTeleportJump) {
            triggerHopAnim(unitId);
          }
          await sleep(isTeleportJump ? 230 : 155);
          if (isTeleportJump) {
            localUnits = localUnits.map((u) => (u.id === unitId ? { ...u, portalAnim: undefined } : u));
            setUnits(localUnits);
          }
        }
      }

      if (battleTokenRef.current !== token) return;
      const movedUnit = localUnits.find((u) => u.id === unitId);
      let windBonusPm = 0;
      let totalWindDist = 0;
      if (movedUnit?.archetype === 'wind_monk') {
        let dodged = 0;
        for (let i = 1; i < path.length; i++) {
          if (isWindDodgedTile(path[i], activeObstaclesRef.current, spartanWallsRef.current, localUnits, unitId)) {
            dodged += 1;
          }
        }
        const alreadyGained = movedUnit.windPmGainedThisTurn ?? 0;
        windBonusPm = Math.min(Math.max(0, WIND_MAX_BONUS_PM_PER_TURN - alreadyGained), dodged);
        totalWindDist = (movedUnit.windDistance ?? 0) + cost;
      }

      setUnits((prev) =>
        prev.map((u) =>
          u.id === unitId
            ? {
                ...u,
                pm: Math.max(0, u.pm - cost) + windBonusPm,
                pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + cost,
                ...(u.archetype === 'wind_monk'
                  ? {
                      windDistance: (u.windDistance ?? 0) + cost,
                      windPmGainedThisTurn: (u.windPmGainedThisTurn ?? 0) + windBonusPm,
                    }
                  : {}),
                portalAnim: undefined,
              }
            : u
        )
      );
      if (movedUnit?.archetype === 'wind_monk' && (windBonusPm > 0 || cost > 0)) {
        if (windBonusPm > 0) {
          spawnPopup(path[path.length - 1], `+${windBonusPm} PM ESQUIVA · ${totalWindDist}m`, 'portal');
          addLog(`${movedUnit.name} esquiva obstáculos: +${windBonusPm} PM y ${totalWindDist}m de impulso de viento.`, 'player', 'air');
        }
      }
      if (viaPortal) {
        addLog(`${unitsRef.current.find((u) => u.id === unitId)?.name ?? 'Héroe'} atravesó un Portal Astral.`, 'portal', 'air');
      }
      setPhase('player_turn');
    },
    [addLog, spawnPopup, spawnVfx, triggerHopAnim]
  );

  const handleCastSpell = useCallback(
    async (
      caster: Unit,
      spell: Spell,
      clickedPos: GridPos,
      timingOutcome?: { zone: TimingZone; multiplier: number; label: string; bonusText: string }
    ) => {
      const token = battleTokenRef.current;
      setPhase('animating');
      setSelectedSpellId(null);

      let localUnits = unitsRef.current.map((u) => ({ ...u, statuses: [...u.statuses], cooldowns: { ...u.cooldowns } }));
      let localPortals = [...portalsRef.current];

      // Deduct PA, apply cooldown, handle Kairo's Puntos de Estilo (1–2 spend 1; 3 spends all 3 at once), and track Akane's last spell
      const isStyledSpell = Boolean(
        caster.archetype === 'blood_dancer' &&
          (spell.styleDmgPctPerPoint ||
            spell.styleRangePerPoint ||
            spell.stylePushPerPoint ||
            spell.styleSelfDmgReductionPct)
      );
      const stylePtsAtCast = isStyledSpell ? Math.min(3, Math.max(0, caster.stylePoints ?? 0)) : 0;
      const styleToSpend = stylePtsAtCast === 3 ? 3 : stylePtsAtCast > 0 ? 1 : 0;
      const reactionCombosAtCast = Math.max(0, caster.reactionCombos ?? 0);
      const catalizadorMult = spell.detonateReactionAction ? 1 + reactionCombosAtCast * 0.2 : 1;
      const shouldTrackLastSpell =
        caster.archetype === 'ninja_assassin' &&
        !spell.summonCloneAction &&
        !spell.cloneCopyAction &&
        !spell.cloneSwapAction &&
        !spell.shurikenRecastAction &&
        Boolean(spell.baseDamage);
      localUnits = localUnits.map((u) =>
        u.id === caster.id
          ? {
              ...u,
              pa: Math.max(0, u.pa - spell.paCost),
              facing: clickedPos.x > u.pos.x ? 'right' : clickedPos.x < u.pos.x ? 'left' : u.facing,
              cooldowns: spell.cooldown ? { ...u.cooldowns, [spell.id]: spell.cooldown } : u.cooldowns,
              castsThisTurn: spell.maxCastsPerTurn ? (u.castsThisTurn ?? 0) + 1 : u.castsThisTurn,
              spellCastsThisTurn: spell.maxCastsPerTurn
                ? { ...(u.spellCastsThisTurn ?? {}), [spell.id]: (u.spellCastsThisTurn?.[spell.id] ?? 0) + 1 }
                : u.spellCastsThisTurn,
              lastSpellId: shouldTrackLastSpell ? spell.id : u.lastSpellId,
              ...(styleToSpend > 0 ? { stylePoints: Math.max(0, stylePtsAtCast - styleToSpend) } : {}),
            }
          : u
      );
      setUnits(localUnits);
      if (styleToSpend > 0) {
        const leftPts = Math.max(0, stylePtsAtCast - styleToSpend);
        spawnPopup(
          caster.pos,
          styleToSpend === 3 ? 'ESTILO -3 ¡MAX!' : `ESTILO -1 (${leftPts}/3)`,
          'portal'
        );
        addLog(
          styleToSpend === 3
            ? `${caster.name} desata sus 3 Puntos de Estilo de golpe con ${spell.name}.`
            : `${caster.name} gasta 1 Punto de Estilo (bono ×${stylePtsAtCast} · quedan ${leftPts}/3) con ${spell.name}.`,
          'player',
          'fire'
        );
      }

      // 1. Selotrop Portal Action (open/close portal)
      if (spell.portalAction) {
        const existing = portalAt(clickedPos, localPortals);
        if (existing) {
          localPortals = localPortals.filter((p) => p.id !== existing.id);
          localPortals = localPortals.map((p, idx) => ({ ...p, order: idx + 1 }));
          sfx.click();
          spawnPopup(clickedPos, 'Portal cerrado', 'portal');
          addLog(`${caster.name} cierra un Portal Astral.`, 'portal', 'air');
        } else {
          if (localPortals.length >= 4) {
            localPortals = localPortals.slice(1);
          }
          localPortals.push({
            id: nextId('portal'),
            order: localPortals.length + 1,
            pos: { ...clickedPos },
            ownerId: caster.id,
          });
          localPortals = localPortals.map((p, idx) => ({ ...p, order: idx + 1 }));
          sfx.portalOpen();
          spawnVfx('portal_burst', 'air', clickedPos, clickedPos);
          spawnPopup(clickedPos, `Portal #${localPortals.length}`, 'portal');
          addLog(`${caster.name} abre el Portal Astral #${localPortals.length}.`, 'portal', 'air');
        }
        setPortals(localPortals);
        await sleep(260);
        setPhase('player_turn');
        return;
      }

      // 1b. Tymador Bomb Placement (creates straight & diagonal Glyph Walls!)
      if (spell.bombAction) {
        let localBombs = [...bombsRef.current];
        if (localBombs.length >= 4) {
          localBombs = localBombs.slice(1);
        }
        const maxBombHp = Math.round(80 + caster.atk * 2 + caster.maxHp * 0.37);
        const newBomb: Bomb = {
          id: nextId('bomb'),
          pos: { ...clickedPos },
          element: spell.bombElement ?? spell.element,
          ownerId: caster.id,
          createdAt: Date.now(),
          charge: 0,
          hp: maxBombHp,
          maxHp: maxBombHp,
        };
        localBombs.push(newBomb);
        setBombs(localBombs);
        triggerAttackAnim(caster.id);
        if (newBomb.element === 'fire') sfx.fire();
        else sfx.air();
        spawnVfx(newBomb.element === 'fire' ? 'explosion' : 'wind', newBomb.element, caster.pos, clickedPos);
        spawnPopup(clickedPos, 'BOMBA', 'portal');

        const glyphRes = computeBombGlyphs(localBombs, activeObstaclesRef.current, caster.atk);
        const newLinks = glyphRes.links.filter((l) => l.from.id === newBomb.id || l.to.id === newBomb.id);
        if (newLinks.length > 0) {
          const hasDiag = newLinks.some((l) => l.isDiagonal);
          const hasStraight = newLinks.some((l) => !l.isDiagonal);
          const label = hasDiag && hasStraight ? '¡GLIFO MIXTO!' : hasDiag ? '¡GLIFO DIAGONAL!' : '¡GLIFO RECTO!';
          spawnPopup(clickedPos, label, 'crit');
          addLog(`${caster.name} activa un ${label.toLowerCase()} con sus bombas.`, 'player', newBomb.element);

          // Immediately hurt any enemy currently standing inside the newly formed glyph!
          for (const lnk of newLinks) {
            for (const gtPos of lnk.tiles) {
              const gTile = glyphRes.tiles.get(posKey(gtPos));
              const occ = unitAt(gtPos, localUnits);
              if (occ && occ.team === 'enemy' && gTile) {
                const shieldAbs = Math.min(occ.shield, gTile.damage);
                const nextHp = Math.max(0, occ.hp - (gTile.damage - shieldAbs));
                localUnits = localUnits.map((u) =>
                  u.id === occ.id
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                    : u
                );
                flashUnit(occ.id);
                triggerShake();
                spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, gtPos, gtPos);
                spawnPopup(gtPos, `GLIFO -${gTile.damage} · -15%`, 'crit');
                addLog(`${occ.name} queda atrapado en el Glifo (-${gTile.damage} y -15% daño).`, 'player', gTile.element);
              }
            }
          }
          setUnits(localUnits);
        } else {
          addLog(`${caster.name} coloca una ${spell.name}.`, 'player', newBomb.element);
        }

        await sleep(300);
        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 1b-bot. Summon Bomba Ambulante (replaces any previous walking bomb, 6 PM, 1 PA -> Estallar or Empujar)
      if (spell.summonBotAction) {
        const prevOrder = turnOrderRef.current.filter((id) => {
          const u = localUnits.find((unit) => unit.id === id);
          return !(u && u.isSummon && u.ownerId === caster.id);
        });
        localUnits = localUnits.filter((u) => !(u.isSummon && u.ownerId === caster.id));

        const botHp = Math.round(120 + caster.level * 12 + caster.maxHp * 0.37);
        const botId = nextId('bomba_amb');
        const newBot: Unit = {
          id: botId,
          name: TYMABOT_DEF.name,
          title: TYMABOT_DEF.title,
          team: 'player',
          archetype: 'bot',
          isSummon: true,
          ownerId: caster.id,
          element: 'fire',
          pos: { ...clickedPos },
          facing: clickedPos.x >= caster.pos.x ? 'right' : 'left',
          hp: botHp,
          maxHp: botHp,
          shield: 0,
          pa: TYMABOT_DEF.basePa,
          maxPa: TYMABOT_DEF.basePa,
          pm: TYMABOT_DEF.basePm,
          maxPm: TYMABOT_DEF.basePm,
          atk: Math.max(12, Math.round(caster.atk * 0.85)),
          level: caster.level,
          portrait: TYMABOT_DEF.portrait,
          statuses: [],
          cooldowns: {},
          alive: true,
        };
        localUnits.push(newBot);

        const casterIdxInOrder = prevOrder.indexOf(caster.id);
        const nextOrder = [...prevOrder];
        if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, botId);
        else nextOrder.push(botId);

        setUnits(localUnits);
        setTurnOrder(nextOrder);
        triggerAttackAnim(caster.id);
        sfx.fire();
        spawnVfx('explosion', 'fire', clickedPos, clickedPos);
        spawnPopup(clickedPos, '¡BOMBA MÓVIL!', 'portal');
        addLog(`${caster.name} invoca una Bomba Ambulante (${botHp} PV · 6 PM).`, 'player', 'fire');
        await sleep(300);
        setPhase('player_turn');
        return;
      }

      // 1b-beast. Summon Perro Bestia (2 abilities, 4 PA, 5 PM)
      if (spell.summonBeastAction) {
        const prevOrder = turnOrderRef.current.filter((id) => {
          const u = localUnits.find((unit) => unit.id === id);
          return !(u && u.isSummon && u.archetype === 'beast_hound' && u.ownerId === caster.id);
        });
        localUnits = localUnits.filter((u) => !(u.isSummon && u.archetype === 'beast_hound' && u.ownerId === caster.id));

        const houndHp = BEAST_HOUND_DEF.baseHp + caster.level * BEAST_HOUND_DEF.hpPerLevel;
        const houndAtk = BEAST_HOUND_DEF.baseAtk + caster.level * BEAST_HOUND_DEF.atkPerLevel;
        const houndId = nextId('perro');
        const newHound: Unit = {
          id: houndId,
          name: BEAST_HOUND_DEF.name,
          title: BEAST_HOUND_DEF.title,
          team: 'player',
          archetype: 'beast_hound',
          isSummon: true,
          ownerId: caster.id,
          element: 'earth',
          pos: { ...clickedPos },
          facing: clickedPos.x >= caster.pos.x ? 'right' : 'left',
          hp: houndHp,
          maxHp: houndHp,
          shield: 0,
          pa: BEAST_HOUND_DEF.basePa,
          maxPa: BEAST_HOUND_DEF.basePa,
          pm: BEAST_HOUND_DEF.basePm,
          maxPm: BEAST_HOUND_DEF.basePm,
          atk: houndAtk,
          level: caster.level,
          portrait: BEAST_HOUND_DEF.portrait,
          statuses: [],
          cooldowns: {},
          alive: true,
        };
        localUnits.push(newHound);

        const casterIdxInOrder = prevOrder.indexOf(caster.id);
        const nextOrder = [...prevOrder];
        if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, houndId);
        else nextOrder.push(houndId);

        setUnits(localUnits);
        setTurnOrder(nextOrder);
        triggerAttackAnim(caster.id);
        sfx.howl();
        spawnVfx('quake', 'earth', clickedPos, clickedPos);
        spawnPopup(clickedPos, '¡PERRO BESTIA!', 'crit');
        addLog(`${caster.name} invoca un Perro Bestia (${houndHp} PV · 4 PA · 5 PM).`, 'player', 'earth');
        await sleep(320);
        setPhase('player_turn');
        return;
      }

      // 1b-clone. Summon Akane's Shadow Clone (no HP, lasts 1 turn, 4 PA, 4 PM)
      if (spell.summonCloneAction) {
        const prevOrder = turnOrderRef.current.filter((id) => {
          const u = localUnits.find((unit) => unit.id === id);
          return !(u && u.isShadowClone && u.ownerId === caster.id);
        });
        localUnits = localUnits.filter((u) => !(u.isShadowClone && u.ownerId === caster.id));

        const cloneId = nextId('sombra');
        const newClone: Unit = {
          id: cloneId,
          name: SHADOW_CLONE_DEF.name,
          title: SHADOW_CLONE_DEF.title,
          team: 'player',
          archetype: 'shadow_clone',
          isSummon: true,
          isShadowClone: true,
          cloneTurnsLeft: 1,
          ownerId: caster.id,
          element: 'air',
          pos: { ...clickedPos },
          facing: clickedPos.x >= caster.pos.x ? 'right' : 'left',
          hp: 1,
          maxHp: 1,
          shield: 0,
          pa: 4,
          maxPa: 4,
          pm: 4,
          maxPm: 4,
          atk: caster.atk,
          equipBonusAtk: caster.equipBonusAtk,
          level: caster.level,
          portrait: GAME_ASSETS.ninjaAssassinPortrait,
          statuses: [{ type: 'invulnerable', turns: 99, value: 1 }],
          cooldowns: {},
          alive: true,
        };
        localUnits.push(newClone);

        const casterIdxInOrder = prevOrder.indexOf(caster.id);
        const nextOrder = [...prevOrder];
        if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, cloneId);
        else nextOrder.push(cloneId);

        setUnits(localUnits);
        setTurnOrder(nextOrder);
        triggerAttackAnim(caster.id);
        sfx.portalOpen();
        spawnVfx('portal_burst', 'air', clickedPos, clickedPos);
        spawnPopup(clickedPos, '¡SOMBRA! · 1t', 'portal');
        addLog(`${caster.name} invoca su Sombra Gemela (sin vida · 1 turno · 4 PA · 4 PM).`, 'player', 'air');
        await sleep(300);
        setPhase('player_turn');
        return;
      }

      // 1b-clone-swap. Swap positions between Shadow Clone and Akane
      if (spell.cloneSwapAction) {
        const owner = localUnits.find((u) => u.id === caster.ownerId && u.alive);
        const cloneUnit = localUnits.find((u) => u.id === caster.id && u.alive);
        if (owner && cloneUnit) {
          const clonePos = { ...cloneUnit.pos };
          const ownerPos = { ...owner.pos };
          localUnits = localUnits.map((u) => {
            if (u.id === cloneUnit.id) return { ...u, pos: ownerPos };
            if (u.id === owner.id) return { ...u, pos: clonePos };
            return u;
          });
          setUnits(localUnits);
          sfx.portalOpen();
          spawnVfx('portal_burst', 'air', clonePos, ownerPos);
          spawnVfx('portal_burst', 'air', ownerPos, clonePos);
          spawnPopup(clonePos, '¡PERMUTA!', 'portal');
          spawnPopup(ownerPos, '¡PERMUTA!', 'portal');
          addLog(`${cloneUnit.name} intercambia su posición con ${owner.name}.`, 'player', 'air');
          await sleep(280);
        }
        setPhase('player_turn');
        return;
      }

      // 1b-smoke-katon. Akane's Katon detonation across the ENTIRE smoke range (150 + equip ATK + burn, 5t cooldown)
      if (spell.katonSmokeAction) {
        const curSmoke = smokeZoneRef.current;
        if (curSmoke && curSmoke.tiles.length > 0) {
          const smokeTiles = [...curSmoke.tiles];
          const smokeCenter = { ...curSmoke.center };
          const katonEqAtk = caster.equipBonusAtk ?? 0;
          const katonDmg = 150 + katonEqAtk;
          const katonBurn = 25 + Math.round(katonEqAtk * 0.25);

          // Full blast zone: every tile in smoke + its inner center hole + 1-tile outer rim (deduplicated)
          const blastTileMap = new Map<string, GridPos>();
          for (const st of smokeTiles) {
            blastTileMap.set(`${st.x},${st.y}`, st);
          }
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              const p = { x: smokeCenter.x + dx, y: smokeCenter.y + dy };
              if (inBounds(p)) blastTileMap.set(`${p.x},${p.y}`, p);
            }
          }
          const blastVisualTiles = Array.from(blastTileMap.values());

          smokeZoneRef.current = null;
          setSmokeZone(null);
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, cooldowns: { ...u.cooldowns, bomba_humo: 5 } } : u
          );
          setUnits(localUnits);
          triggerAttackAnim(caster.id);
          triggerHeavyShake();
          sfx.dragonRoar();
          sfx.fire();
          spawnVfx('katon_explosion', 'fire', caster.pos, smokeCenter, blastVisualTiles);
          await sleep(320);

          const isNearSmoke = (pos: GridPos) =>
            smokeTiles.some((t) => Math.max(Math.abs(t.x - pos.x), Math.abs(t.y - pos.y)) <= 1);
          let hitCount = 0;
          localUnits = localUnits.map((u) => {
            if (!u.alive || u.team !== 'enemy' || !isNearSmoke(u.pos)) return u;
            hitCount += 1;
            const isInv = u.statuses.some((s) => s.type === 'invulnerable');
            const nextSt = [
              ...u.statuses.filter((s) => s.type !== 'invulnerable' && s.type !== 'burn'),
              { type: 'burn' as const, turns: 2, value: katonBurn },
            ];
            if (isInv) {
              spawnPopup(u.pos, 'INMUNIDAD ROTA', 'shield');
              spawnPopup(u.pos, 'QUEMADURA 2t', 'status');
              return { ...u, statuses: nextSt };
            }
            const shieldAbs = Math.min(u.shield, katonDmg);
            const nextHp = Math.max(0, u.hp - (katonDmg - shieldAbs));
            flashUnit(u.id);
            spawnPopup(u.pos, '¡KATON! + QUEM.', 'status');
            spawnPopup(u.pos, `-${katonDmg}`, 'crit');
            return { ...u, hp: nextHp, shield: u.shield - shieldAbs, alive: nextHp > 0, statuses: nextSt };
          });
          setUnits(localUnits);
          addLog(
            hitCount > 0
              ? `¡${caster.name} detona todo el humo con KATON! Alcanza a ${hitCount} enemigo${hitCount > 1 ? 's' : ''} (${katonDmg} de daño + Quemadura ${katonBurn}/t · 2t). Bomba de Humo recarga 5 turnos.`
              : `¡${caster.name} detona todo el humo con KATON! Ningún enemigo estaba en el rango. Bomba de Humo recarga 5 turnos.`,
            'player',
            'fire'
          );
          await sleep(420);
          const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (outcome === 'stage_clear') {
            sfx.victory();
            setPhase('stage_clear');
            return;
          }
          if (outcome === 'victory') {
            applyVictoryRewards(dungeon);
            setPhase('victory');
            return;
          }
        }
        setPhase('player_turn');
        return;
      }

      // 1b-smoke. Akane's Bomba de Humo (persists on the board until detonated with Katon!)
      if (spell.smokeBombAction) {
        const smokeTiles = computeSmokeTiles(caster.pos);
        const katonDmg = 150 + (caster.equipBonusAtk ?? 0);
        const nextSmoke: SmokeZone = {
          center: { ...caster.pos },
          tiles: smokeTiles,
          turnsLeft: 99,
          ownerId: caster.id,
        };
        smokeZoneRef.current = nextSmoke;
        setSmokeZone(nextSmoke);
        triggerAttackAnim(caster.id);
        sfx.portalOpen();
        spawnVfx('portal_burst', 'air', caster.pos, caster.pos);
        spawnPopup(caster.pos, '¡HUMO · KATON LISTO!', 'portal');
        addLog(
          `${caster.name} lanza Bomba de Humo (permanece hasta detonar). Dentro Corte cambia a Dardo de Veneno y puedes activar Katon para explotar todo el rango (${katonDmg} + Quemadura, 5t CD).`,
          'player',
          'air'
        );
        await sleep(320);
        setPhase('player_turn');
        return;
      }

      // 1b-shuriken-recast. Danza de Espadas Recast (TP behind marked enemy OR into smoke shuriken tile!)
      if (spell.shurikenRecastAction) {
        const mark = shurikenMarkRef.current;
        shurikenMarkRef.current = null;
        setShurikenMark(null);

        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, cooldowns: { ...u.cooldowns, danza_espadas: 2 } } : u
        );

        if (mark && mark.kind === 'enemy') {
          const enemy = localUnits.find((u) => u.id === mark.targetUnitId && u.alive);
          if (enemy) {
            const desiredBehind: GridPos = { x: enemy.pos.x + mark.throwDir.x, y: enemy.pos.y + mark.throwDir.y };
            const isFree = (p: GridPos) =>
              inBounds(p) &&
              !isObstacle(p, activeObstaclesRef.current) &&
              !wallAt(p, spartanWallsRef.current) &&
              !bombAt(p, bombsRef.current) &&
              !unitAt(p, localUnits);

            let dest: GridPos = caster.pos;
            if (isFree(desiredBehind)) {
              dest = desiredBehind;
            } else {
              const adjFree = neighbors4(enemy.pos).filter(isFree);
              if (adjFree.length > 0) {
                adjFree.sort((a, b) => manhattan(desiredBehind, a) - manhattan(desiredBehind, b));
                dest = adjFree[0];
              }
            }

            const facing = enemy.pos.x >= dest.x ? 'right' : 'left';
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, pos: { ...dest }, facing } : u
            );
            setUnits(localUnits);
            triggerAttackAnim(caster.id);
            sfx.air();
            spawnVfx('portal_burst', 'air', caster.pos, dest);
            spawnVfx('slash', 'air', dest, enemy.pos);
            await sleep(220);

            const freshAkane = localUnits.find((u) => u.id === caster.id) ?? caster;
            const freshEnemy = localUnits.find((u) => u.id === enemy.id && u.alive);
            if (freshEnemy) {
              const inSmokeNow = isTileInSmoke(freshAkane.pos, smokeZoneRef.current, shurikenMarkRef.current);
              if (freshEnemy.statuses.some((s) => s.type === 'invulnerable')) {
                const willFly = freshEnemy.dragonVariant === 'griffin_gold_boss';
                let nextSt = freshEnemy.statuses.filter((s) => s.type !== 'invulnerable');
                const prevBleed = nextSt.find((s) => s.type === 'bleed_mark')?.value ?? 0;
                const addDrops = inSmokeNow && Math.random() < 0.5 ? 2 : 1;
                const nextBleed = prevBleed + addDrops;
                let burst = 0;
                if (nextBleed >= 3) {
                  nextSt = nextSt.filter((s) => s.type !== 'bleed_mark');
                  burst = 70 + (freshAkane.equipBonusAtk ?? 0) + Math.round(freshEnemy.hp * 0.1);
                } else {
                  nextSt = [...nextSt.filter((s) => s.type !== 'bleed_mark'), { type: 'bleed_mark', turns: 99, value: nextBleed }];
                }
                const nextHp = Math.max(0, freshEnemy.hp - burst);
                localUnits = localUnits.map((u) =>
                  u.id === freshEnemy.id
                    ? { ...u, hp: nextHp, alive: nextHp > 0, statuses: nextSt, ...(willFly ? { airborne: true } : {}) }
                    : u
                );
                setUnits(localUnits);
                sfx.shield();
                spawnPopup(freshEnemy.pos, 'INMUNIDAD ROTA', 'shield');
                if (burst > 0) {
                  spawnVfx('bleed_dagger_burst', 'fire', freshEnemy.pos, freshEnemy.pos);
                  spawnPopup(freshEnemy.pos, 'SANGRADO', 'status');
                  spawnPopup(freshEnemy.pos, `-${burst}!`, 'crit');
                }
              } else {
                const dmgCalc = computeDamage({
                  baseDamage: 56,
                  attacker: freshAkane,
                  defender: freshEnemy,
                  element: 'air',
                  distance: 1,
                });
                const shieldAbs = Math.min(freshEnemy.shield, dmgCalc.amount);
                let nextHp = Math.max(0, freshEnemy.hp - (dmgCalc.amount - shieldAbs));
                const nextSt = [...freshEnemy.statuses];
                const bIdx = nextSt.findIndex((s) => s.type === 'bleed_mark');
                const prevBleed = bIdx >= 0 ? nextSt[bIdx].value : 0;
                const addDrops = inSmokeNow && Math.random() < 0.5 ? 2 : 1;
                const nextBleed = prevBleed + addDrops;
                let burst = 0;
                if (nextBleed >= 3) {
                  if (bIdx >= 0) nextSt.splice(bIdx, 1);
                  burst = 70 + (freshAkane.equipBonusAtk ?? 0) + Math.round(freshEnemy.hp * 0.1);
                  nextHp = Math.max(0, nextHp - burst);
                } else if (bIdx >= 0) {
                  nextSt[bIdx] = { type: 'bleed_mark', turns: 99, value: nextBleed };
                } else {
                  nextSt.push({ type: 'bleed_mark', turns: 99, value: nextBleed });
                }
                localUnits = localUnits.map((u) =>
                  u.id === freshEnemy.id
                    ? { ...u, hp: nextHp, shield: freshEnemy.shield - shieldAbs, alive: nextHp > 0, statuses: nextSt }
                    : u
                );
                setUnits(localUnits);
                flashUnit(freshEnemy.id);
                triggerShake();
                spawnPopup(freshEnemy.pos, '¡EMBOSCADA!', 'status');
                spawnPopup(freshEnemy.pos, `-${dmgCalc.amount}`, 'crit');
                if (burst > 0) {
                  sfx.fire();
                  spawnVfx('bleed_dagger_burst', 'fire', freshEnemy.pos, freshEnemy.pos);
                  spawnPopup(freshEnemy.pos, 'SANGRADO', 'status');
                  spawnPopup(freshEnemy.pos, `-${burst}!`, 'crit');
                  addLog(`¡3 marcas en ${freshEnemy.name}! Cuchillo sangrante (-${burst}, 70 + 10% vida actual).`, 'player', 'fire');
                } else {
                  spawnPopup(freshEnemy.pos, `${addDrops === 2 ? 'DOBLE ' : ''}GOTA ${nextBleed}/3`, 'status');
                }
                addLog(`${freshAkane.name} se teletransporta detrás de ${freshEnemy.name} y golpea (-${dmgCalc.amount}).`, 'player', 'air');
              }
            }
          }
        } else if (mark && mark.kind === 'smoke') {
          const isFree = (p: GridPos) =>
            inBounds(p) &&
            !isObstacle(p, activeObstaclesRef.current) &&
            !wallAt(p, spartanWallsRef.current) &&
            !bombAt(p, bombsRef.current) &&
            !unitAt(p, localUnits);
          const occupiedKeys = new Set<string>([
            ...localUnits.filter((u) => u.alive).map((u) => posKey(u.pos)),
            ...spartanWallsRef.current.map((w) => posKey(w.pos)),
            ...bombsRef.current.map((b) => posKey(b.pos)),
          ]);
          const dest = isFree(mark.pos)
            ? mark.pos
            : findNearestFreeTile(mark.pos, activeObstaclesRef.current, occupiedKeys);
          if (dest) {
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, pos: { ...dest } } : u
            );
            setUnits(localUnits);
            sfx.portalOpen();
            spawnVfx('portal_burst', 'air', caster.pos, dest);
            spawnPopup(dest, '¡AL HUMO!', 'portal');
            addLog(`${caster.name} se teletransporta hacia el shuriken en el humo.`, 'player', 'air');
          }
        }

        await sleep(280);
        const outcomeRecast = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcomeRecast === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcomeRecast === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 1b-shuriken-flip. Danza de Espadas (throw shuriken in straight line + jump back 2 + mark enemy or smoke tile!)
      if (spell.shurikenFlipAction) {
        const dx = Math.sign(clickedPos.x - caster.pos.x);
        const dy = Math.sign(clickedPos.y - caster.pos.y);
        const maxSteps = Math.min(5, manhattan(caster.pos, clickedPos));

        let impactPos: GridPos = { x: caster.pos.x + dx, y: caster.pos.y + dy };
        let hitEnemy: Unit | null = null;
        for (let s = 1; s <= maxSteps; s++) {
          const p = { x: caster.pos.x + dx * s, y: caster.pos.y + dy * s };
          if (!inBounds(p) || isObstacle(p, activeObstaclesRef.current) || wallAt(p, spartanWallsRef.current)) {
            break;
          }
          impactPos = p;
          const occ = unitAt(p, localUnits);
          if (occ && occ.team === 'enemy' && occ.alive) {
            hitEnemy = occ;
            break;
          }
        }

        // Jump backwards 2 tiles opposite the throw direction
        const isFreeBack = (p: GridPos) =>
          inBounds(p) &&
          !isObstacle(p, activeObstaclesRef.current) &&
          !wallAt(p, spartanWallsRef.current) &&
          !bombAt(p, bombsRef.current) &&
          !unitAt(p, localUnits);
        let backPos: GridPos = { ...caster.pos };
        for (let b = 1; b <= 2; b++) {
          const cand = { x: caster.pos.x - dx * b, y: caster.pos.y - dy * b };
          if (isFreeBack(cand)) backPos = cand;
          else break;
        }

        const castStartInSmoke = isTileInSmoke(caster.pos, smokeZoneRef.current, shurikenMarkRef.current);
        const landedInSmoke = !hitEnemy && isTileInSmoke(impactPos, smokeZoneRef.current, shurikenMarkRef.current);
        const cloneMult = spell.cloneCopyAction ? 0.5 : 1;

        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, pos: { ...backPos } } : u
        );
        setUnits(localUnits);
        triggerAttackAnim(caster.id);
        triggerHopAnim(caster.id);
        sfx.air();
        spawnVfx('slash', 'air', caster.pos, impactPos);
        await sleep(230);

        let enemySurvived = false;
        if (hitEnemy) {
          const freshCaster = localUnits.find((u) => u.id === caster.id) ?? caster;
          const target = localUnits.find((u) => u.id === hitEnemy!.id && u.alive);
          if (target) {
            if (target.statuses.some((s) => s.type === 'invulnerable')) {
              const willFly = target.dragonVariant === 'griffin_gold_boss';
              let nextSt = target.statuses.filter((s) => s.type !== 'invulnerable');
              const prevBleed = nextSt.find((s) => s.type === 'bleed_mark')?.value ?? 0;
              const addDrops = caster.isShadowClone || spell.cloneCopyAction ? 2 : castStartInSmoke && Math.random() < 0.5 ? 2 : 1;
              const nextBleed = prevBleed + addDrops;
              let burst = 0;
              if (nextBleed >= 3) {
                nextSt = nextSt.filter((s) => s.type !== 'bleed_mark');
                burst = 70 + (freshCaster.equipBonusAtk ?? 0) + Math.round(target.hp * 0.1);
              } else {
                nextSt = [...nextSt.filter((s) => s.type !== 'bleed_mark'), { type: 'bleed_mark', turns: 99, value: nextBleed }];
              }
              const nextHp = Math.max(0, target.hp - burst);
              enemySurvived = nextHp > 0;
              localUnits = localUnits.map((u) =>
                u.id === target.id
                  ? { ...u, hp: nextHp, alive: nextHp > 0, statuses: nextSt, ...(willFly ? { airborne: true } : {}) }
                  : u
              );
              setUnits(localUnits);
              sfx.shield();
              spawnPopup(target.pos, 'INMUNIDAD ROTA', 'shield');
              if (burst > 0) {
                spawnVfx('bleed_dagger_burst', 'fire', target.pos, target.pos);
                spawnPopup(target.pos, 'SANGRADO', 'status');
                spawnPopup(target.pos, `-${burst}!`, 'crit');
              }
            } else {
              const dmgCalc = computeDamage({
                baseDamage: spell.baseDamage ?? 48,
                attacker: freshCaster,
                defender: target,
                element: 'air',
                distance: Math.max(1, manhattan(caster.pos, target.pos)),
                portalMultiplier: cloneMult,
              });
              const shieldAbs = Math.min(target.shield, dmgCalc.amount);
              let nextHp = Math.max(0, target.hp - (dmgCalc.amount - shieldAbs));
              const nextSt = [...target.statuses];
              const bIdx = nextSt.findIndex((s) => s.type === 'bleed_mark');
              const prevBleed = bIdx >= 0 ? nextSt[bIdx].value : 0;
              const addDrops = caster.isShadowClone || spell.cloneCopyAction ? 2 : castStartInSmoke && Math.random() < 0.5 ? 2 : 1;
              const nextBleed = prevBleed + addDrops;
              let burst = 0;
              if (nextBleed >= 3) {
                if (bIdx >= 0) nextSt.splice(bIdx, 1);
                burst = 70 + (freshCaster.equipBonusAtk ?? 0) + Math.round(target.hp * 0.1);
                nextHp = Math.max(0, nextHp - burst);
              } else if (bIdx >= 0) {
                nextSt[bIdx] = { type: 'bleed_mark', turns: 99, value: nextBleed };
              } else {
                nextSt.push({ type: 'bleed_mark', turns: 99, value: nextBleed });
              }
              enemySurvived = nextHp > 0;
              localUnits = localUnits.map((u) =>
                u.id === target.id
                  ? { ...u, hp: nextHp, shield: target.shield - shieldAbs, alive: nextHp > 0, statuses: nextSt }
                  : u
              );
              setUnits(localUnits);
              flashUnit(target.id);
              triggerShake();
              spawnPopup(target.pos, `-${dmgCalc.amount}${dmgCalc.isCrit ? '!' : ''}`, dmgCalc.isCrit ? 'crit' : 'damage');
              if (burst > 0) {
                sfx.fire();
                spawnVfx('bleed_dagger_burst', 'fire', target.pos, target.pos);
                spawnPopup(target.pos, 'SANGRADO', 'status');
                spawnPopup(target.pos, `-${burst}!`, 'crit');
                addLog(`¡3 marcas en ${target.name}! Cuchillo sangrante (-${burst}, 70 + 10% vida actual).`, 'player', 'fire');
              } else {
                spawnPopup(target.pos, `${addDrops === 2 ? 'DOBLE ' : ''}GOTA ${nextBleed}/3`, 'status');
              }
            }
          }
        }

        if (!caster.isShadowClone) {
          if (hitEnemy && enemySurvived) {
            const newMark: ShurikenMark = {
              kind: 'enemy',
              targetUnitId: hitEnemy.id,
              pos: { ...hitEnemy.pos },
              turnsLeft: 2,
              ownerId: caster.id,
              throwDir: { x: dx, y: dy },
            };
            shurikenMarkRef.current = newMark;
            setShurikenMark(newMark);
            spawnPopup(hitEnemy.pos, 'KUNAI · 2t', 'portal');
            addLog(`${caster.name} clava un kunai en ${hitEnemy.name}, retrocede 2 y lo marca (pulsa Danza para saltar detrás).`, 'player', 'air');
          } else if (landedInSmoke) {
            const newMark: ShurikenMark = {
              kind: 'smoke',
              pos: { ...impactPos },
              turnsLeft: 2,
              ownerId: caster.id,
              persistsSmoke: true,
              throwDir: { x: dx, y: dy },
            };
            shurikenMarkRef.current = newMark;
            setShurikenMark(newMark);
            spawnPopup(impactPos, 'KUNAI EN HUMO · 2t', 'portal');
            addLog(`${caster.name} clava un kunai grande en el humo (dura 2t, conserva esa casilla). Pulsa Danza para volver.`, 'player', 'air');
          } else {
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, cooldowns: { ...u.cooldowns, danza_espadas: 2 } } : u
            );
            setUnits(localUnits);
            addLog(`${caster.name} lanza un kunai y retrocede 2 casillas.`, 'player', 'air');
          }
        }

        await sleep(280);
        const outcomeFlip = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcomeFlip === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcomeFlip === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 1b-buff. Furia Salvaje (+2 PA and +1 PM to active Perro Bestia for 2 turns, non-stacking)
      if (spell.buffBeastAction) {
        const hound = localUnits.find(
          (u) => u.isSummon && u.archetype === 'beast_hound' && u.ownerId === caster.id && u.alive
        );
        if (hound) {
          const alreadyBuffed = (hound.beastBuffTurns ?? 0) > 0;
          localUnits = localUnits.map((u) =>
            u.id === hound.id
              ? {
                  ...u,
                  pa: alreadyBuffed ? u.pa : u.pa + 2,
                  pm: alreadyBuffed ? u.pm : u.pm + 1,
                  beastBuffPa: 2,
                  beastBuffPm: 1,
                  beastBuffTurns: 2,
                }
              : u
          );
          setUnits(localUnits);
          triggerAttackAnim(caster.id);
          sfx.howl();
          spawnVfx('beast_wolf_aura', 'fire', caster.pos, hound.pos);
          spawnPopup(
            hound.pos,
            alreadyBuffed ? 'FURIA RENOVADA (2t)' : '+2 PA · +1 PM (2t)',
            'crit'
          );
          addLog(
            alreadyBuffed
              ? `${caster.name} renueva Furia Salvaje en el Perro Bestia (2 turnos).`
              : `${caster.name} potencia al Perro Bestia (+2 PA y +1 PM durante 2 turnos).`,
            'player',
            'fire'
          );
        }
        await sleep(300);
        setPhase('player_turn');
        return;
      }

      // 1b-fuse. Fusión Bestial -> Hombre Bestia (2 turns, shield 50% hound HP, +50% dmg; if buff active: +2 PA & +2 PM!)
      if (spell.fuseBeastAction) {
        const hound = localUnits.find(
          (u) => u.isSummon && u.archetype === 'beast_hound' && u.ownerId === caster.id && u.alive
        );
        if (hound) {
          const fusionShield = Math.round(hound.hp * 0.5);
          const hasActiveBuff = (hound.beastBuffTurns ?? 0) > 0;
          const carriedPa = hasActiveBuff ? 2 : 0;
          const carriedPm = hasActiveBuff ? 2 : 0;
          const nextOrder = turnOrderRef.current.filter((id) => id !== hound.id);
          localUnits = localUnits
            .filter((u) => u.id !== hound.id)
            .map((u) =>
              u.id === caster.id
                ? {
                    ...u,
                    pa: u.pa + carriedPa,
                    pm: u.pm + carriedPm,
                    shield: u.shield + fusionShield,
                    beastFormTurns: 2,
                    beastBuffPa: carriedPa,
                    beastBuffPm: carriedPm,
                    beastBuffTurns: hasActiveBuff ? 2 : 0,
                    portrait: GAME_ASSETS.werebeastPortrait,
                  }
                : u
            );
          setUnits(localUnits);
          setTurnOrder(nextOrder);
          sfx.fusionRoar();
          triggerHeavyShake();
          spawnVfx('beast_fusion_bond', 'fire', hound.pos, caster.pos);
          spawnVfx('shield', 'earth', caster.pos, caster.pos);
          spawnPopup(caster.pos, '¡HOMBRE BESTIA!', 'crit');
          spawnPopup(
            caster.pos,
            hasActiveBuff
              ? `+${fusionShield} Esc · +2PA/+2PM`
              : `+${fusionShield} Escudo`,
            'shield'
          );
          const buffLog = hasActiveBuff ? ' y gana +2 PA / +2 PM por Furia activa' : '';
          addLog(
            `¡${caster.name} se fusiona con el Perro Bestia! Hombre Bestia por 2 turnos (+50% daño, +${fusionShield} escudo${buffLog} y 2 habilidades nuevas).`,
            'player',
            'fire'
          );
        }
        await sleep(460);
        setPhase('player_turn');
        return;
      }

      // 1b-leap. Perro Bestia's Salto Feroz (leap + bite all adjacent enemies)
      if (spell.beastLeapAction) {
        const oldPos = { ...caster.pos };
        sfx.air();
        spawnVfx('wind', 'air', oldPos, clickedPos);
        localUnits = localUnits.map((u) => (u.id === caster.id ? { ...u, pos: { ...clickedPos } } : u));
        setUnits(localUnits);
        await sleep(170);

        const freshHound = localUnits.find((u) => u.id === caster.id)!;
        const adj = neighbors4(clickedPos);
        for (const p of adj) {
          const occ = unitAt(p, localUnits);
          if (!occ || occ.team !== 'enemy') continue;
          const casterNow = localUnits.find((u) => u.id === caster.id)!;
          if (spell.maxCastsPerTarget && (casterNow.hitsByTarget?.[occ.id] ?? 0) >= spell.maxCastsPerTarget) {
            continue;
          }
          if (occ.statuses.some((s) => s.type === 'invulnerable')) {
            const willFly = occ.dragonVariant === 'griffin_gold_boss';
            localUnits = localUnits.map((u) => {
              if (u.id === occ.id) {
                return {
                  ...u,
                  statuses: u.statuses.filter((s) => s.type !== 'invulnerable'),
                  ...(willFly ? { airborne: true } : {}),
                };
              }
              if (u.id === caster.id && spell.maxCastsPerTarget) {
                const prevHits = u.hitsByTarget ?? {};
                return { ...u, hitsByTarget: { ...prevHits, [occ.id]: (prevHits[occ.id] ?? 0) + 1 } };
              }
              return u;
            });
            setUnits(localUnits);
            sfx.shield();
            spawnPopup(p, 'INMUNIDAD ROTA', 'shield');
            addLog(`¡${caster.name} rompe la Invulnerabilidad de ${occ.name}!`, 'player', 'air');
            if (willFly) {
              sfx.air();
              spawnVfx('griffin_sky_buff', 'air', p, p);
              spawnPopup(p, '¡ALZA EL VUELO!', 'status');
              addLog(`¡Al perder su Invulnerabilidad, ${occ.name} alza el vuelo! En su turno caerá en picada con daño ×2.`, 'enemy', 'air');
            }
            continue;
          }
          const res = computeDamage({
            baseDamage: spell.baseDamage ?? 30,
            attacker: freshHound,
            defender: occ,
            element: spell.element,
            distance: 1,
          });
          const shieldAbs = Math.min(occ.shield, res.amount);
          const nextHp = Math.max(0, occ.hp - (res.amount - shieldAbs));
          localUnits = localUnits.map((u) => {
            if (u.id === occ.id) {
              return { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0 };
            }
            if (u.id === caster.id && spell.maxCastsPerTarget) {
              const prevHits = u.hitsByTarget ?? {};
              return { ...u, hitsByTarget: { ...prevHits, [occ.id]: (prevHits[occ.id] ?? 0) + 1 } };
            }
            return u;
          });
          flashUnit(occ.id);
          triggerShake();
          spawnVfx('slash', 'air', clickedPos, p);
          spawnPopup(p, `-${res.amount}${res.isCrit ? '!' : ''}`, res.isCrit ? 'crit' : 'damage');
          addLog(`${caster.name} cae con Salto Feroz sobre ${occ.name} (-${res.amount}).`, 'player', 'air');
        }

        setUnits(localUnits);
        await sleep(300);
        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 1b-act-stabilize. Bomba Ambulante turns into a fixed glyph-linking Bomb on its tile!
      if (spell.botStabilizeAction) {
        const ownerId = caster.ownerId ?? caster.id;
        const ownerUnit = localUnits.find((u) => u.id === ownerId && u.alive);
        const ownerAtk = ownerUnit?.atk ?? caster.atk;
        const newBomb: Bomb = {
          id: nextId('bomb'),
          pos: { ...caster.pos },
          element: 'fire',
          ownerId,
          createdAt: Date.now(),
          charge: 0,
          hp: caster.hp,
          maxHp: caster.maxHp,
        };
        const nextBombs = [...bombsRef.current, newBomb];
        setBombs(nextBombs);

        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, hp: 0, alive: false } : u
        );
        const nextOrder = turnOrderRef.current.filter((id) => id !== caster.id);
        setTurnOrder(nextOrder);

        sfx.earth();
        spawnVfx('explosion', 'fire', caster.pos, caster.pos);
        spawnPopup(caster.pos, '¡ESTABILIZADA!', 'portal');

        const glyphRes = computeBombGlyphs(nextBombs, activeObstaclesRef.current, ownerAtk);
        const newLinks = glyphRes.links.filter((l) => l.from.id === newBomb.id || l.to.id === newBomb.id);
        if (newLinks.length > 0) {
          addLog(`¡Bomba Ambulante se estabiliza y forma un Glifo!`, 'player', 'fire');
          for (const lnk of newLinks) {
            for (const gtPos of lnk.tiles) {
              const gTile = glyphRes.tiles.get(posKey(gtPos));
              const occ = unitAt(gtPos, localUnits);
              if (occ && occ.team === 'enemy' && gTile) {
                const shieldAbs = Math.min(occ.shield, gTile.damage);
                const nextHp = Math.max(0, occ.hp - (gTile.damage - shieldAbs));
                localUnits = localUnits.map((u) =>
                  u.id === occ.id
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                    : u
                );
                flashUnit(occ.id);
                triggerShake();
                spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, gtPos, gtPos);
                spawnPopup(gtPos, `GLIFO -${gTile.damage} · -15%`, 'crit');
                addLog(`${occ.name} queda atrapado en el Glifo (-${gTile.damage} y -15% daño).`, 'player', gTile.element);
              }
            }
          }
        } else {
          addLog(`Bomba Ambulante se estabiliza en bomba fija.`, 'player', 'fire');
        }
        setUnits(localUnits);
        await sleep(320);
        if (battleTokenRef.current !== token) return;
        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        advanceTurnRef.current();
        return;
      }

      // 1b-act-explode. Bomba Ambulante self-detonation in diamond1!
      if (spell.botExplodeAction) {
        triggerShake();
        sfx.fire();
        spawnVfx('explosion', 'fire', caster.pos, caster.pos);
        spawnPopup(caster.pos, '¡BOOM!', 'crit');
        const blastTiles = getAoeTiles(caster.pos, 'diamond1');
        for (const bt of blastTiles) {
          const occ = unitAt(bt, localUnits);
          if (!occ || occ.team !== 'enemy') continue;
          if (occ.statuses.some((s) => s.type === 'invulnerable')) {
            const willFly = occ.dragonVariant === 'griffin_gold_boss';
            localUnits = localUnits.map((u) =>
              u.id === occ.id
                ? {
                    ...u,
                    statuses: u.statuses.filter((s) => s.type !== 'invulnerable'),
                    ...(willFly ? { airborne: true } : {}),
                  }
                : u
            );
            setUnits(localUnits);
            sfx.shield();
            spawnPopup(occ.pos, 'INMUNIDAD ROTA', 'shield');
            addLog(`¡Bomba Ambulante rompe la Invulnerabilidad de ${occ.name}!`, 'player', 'fire');
            if (willFly) {
              sfx.air();
              spawnVfx('griffin_sky_buff', 'air', occ.pos, occ.pos);
              spawnPopup(occ.pos, '¡ALZA EL VUELO!', 'status');
              addLog(`¡Al perder su Invulnerabilidad, ${occ.name} alza el vuelo! En su turno caerá en picada con daño ×2.`, 'enemy', 'air');
            }
            continue;
          }
          const calc = computeDamage({
            baseDamage: spell.baseDamage ?? 72,
            attacker: caster,
            defender: occ,
            element: 'fire',
            distance: 1,
          });
          const shieldAbs = Math.min(occ.shield, calc.amount);
          const nextHp = Math.max(0, occ.hp - (calc.amount - shieldAbs));
          localUnits = localUnits.map((u) =>
            u.id === occ.id ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0 } : u
          );
          flashUnit(occ.id);
          spawnPopup(occ.pos, `-${calc.amount}${calc.isCrit ? '!' : ''}`, 'crit');
          addLog(`¡Bomba Ambulante explota sobre ${occ.name} (-${calc.amount})!`, 'player', 'fire');
        }
        // Consume the walking bomb itself
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, hp: 0, alive: false } : u
        );
        const nextOrder = turnOrderRef.current.filter((id) => id !== caster.id);
        setTurnOrder(nextOrder);
        setUnits(localUnits);
        await sleep(360);
        if (battleTokenRef.current !== token) return;
        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        advanceTurnRef.current();
        return;
      }

      // 1b-act. Bomba Ambulante linear Push (works on enemies, player hero, AND bombs!)
      if (spell.botPush || spell.botPull) {
        const distArg = spell.botPush ? spell.botPush : -(spell.botPull ?? 2);
        const isPush = distArg > 0;
        triggerAttackAnim(caster.id);
        if (isPush) sfx.air();
        else sfx.water();
        spawnVfx(isPush ? 'wind' : 'frost', spell.element, caster.pos, clickedPos);

        const hitBomb = bombAt(clickedPos, bombsRef.current);
        const hitUnit = unitAt(clickedPos, localUnits);

        if (hitBomb) {
          const res = resolveBombPushPull(
            caster.pos,
            hitBomb,
            distArg,
            localUnits,
            activeObstaclesRef.current,
            bombsRef.current
          );
          const updatedBombs = bombsRef.current.map((b) =>
            b.id === hitBomb.id ? { ...b, pos: res.finalPos } : b
          );
          setBombs(updatedBombs);
          spawnPopup(res.finalPos, isPush ? 'EMPUJE' : 'ATRAIGO', 'portal');
          addLog(`Bomba Ambulante ${isPush ? 'empuja' : 'atrae'} una bomba en línea recta.`, 'player', spell.element);

          // Check newly created/shifted glyphs and damage any enemy caught inside!
          const ownerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
          const gRes = computeBombGlyphs(updatedBombs, activeObstaclesRef.current, ownerAtk);
          for (const lnk of gRes.links) {
            if (lnk.from.id !== hitBomb.id && lnk.to.id !== hitBomb.id) continue;
            for (const gtPos of lnk.tiles) {
              const gTile = gRes.tiles.get(posKey(gtPos));
              const occ = unitAt(gtPos, localUnits);
              if (occ && occ.team === 'enemy' && gTile) {
                const shieldAbs = Math.min(occ.shield, gTile.damage);
                const nextHp = Math.max(0, occ.hp - (gTile.damage - shieldAbs));
                localUnits = localUnits.map((u) =>
                  u.id === occ.id
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                    : u
                );
                flashUnit(occ.id);
                triggerShake();
                spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, gtPos, gtPos);
                spawnPopup(gtPos, `GLIFO -${gTile.damage} · -15%`, 'crit');
                addLog(`${occ.name} queda atrapado en el Glifo (-${gTile.damage} y -15% daño).`, 'player', gTile.element);
              }
            }
          }
          setUnits(localUnits);
        } else if (hitUnit && hitUnit.id !== caster.id) {
          const res = resolvePushPull(
            caster.pos,
            hitUnit,
            distArg,
            localUnits,
            activeObstaclesRef.current,
            bombsRef.current,
            spartanWallsRef.current
          );
          localUnits = localUnits.map((u) =>
            u.id === hitUnit.id ? { ...u, pos: res.finalPos } : u
          );
          if (res.hitWall) {
            const brokenWall = res.hitWall;
            const nextWalls = spartanWallsRef.current.filter((w) => w.id !== brokenWall.id);
            spartanWallsRef.current = nextWalls;
            setSpartanWalls(nextWalls);
            localUnits = localUnits.map((u) =>
              u.id === brokenWall.ownerId
                ? { ...u, bonusLeapCharges: (u.bonusLeapCharges ?? 0) + 1 }
                : u
            );
            sfx.earth();
            triggerShake();
            spawnVfx('quake', 'earth', brokenWall.pos, brokenWall.pos);
            spawnPopup(brokenWall.pos, '¡MURO ROTO!', 'crit');
            addLog(`¡${hitUnit.name} destruye un Muro Espartano! Leonidas gana Salto de Falange.`, 'player', 'earth');
          }
          spawnPopup(res.finalPos, isPush ? 'EMPUJE' : 'ATRAIGO', 'portal');
          addLog(
            `Bomba Ambulante ${isPush ? 'empuja' : 'atrae'} a ${hitUnit.name} en línea recta.`,
            'player',
            spell.element
          );

          // Enemies dragged/pushed across Tymador Glyph Walls take glyph damage!
          if (hitUnit.team === 'enemy' && res.path.length > 0 && bombsRef.current.length >= 2) {
            const ownerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? 10;
            const gTiles = computeBombGlyphs(bombsRef.current, activeObstaclesRef.current, ownerAtk).tiles;
            for (const stepped of res.path) {
              const gTile = gTiles.get(posKey(stepped));
              if (!gTile) continue;
              const curT = localUnits.find((u) => u.id === hitUnit.id);
              if (!curT || !curT.alive) break;
              const shieldAbs = Math.min(curT.shield, gTile.damage);
              const nextHp = Math.max(0, curT.hp - (gTile.damage - shieldAbs));
              localUnits = localUnits.map((u) =>
                u.id === hitUnit.id
                  ? { ...u, hp: nextHp, shield: curT.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                  : u
              );
              flashUnit(hitUnit.id);
              triggerShake();
              spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, stepped, stepped);
              spawnPopup(stepped, `GLIFO -${gTile.damage} · -15%`, 'crit');
              addLog(`${curT.name} cruza un Glifo (${gTile.isDiagonal ? 'diagonal' : 'recto'}) (-${gTile.damage} y -15% daño).`, 'player', gTile.element);
            }
          }

          if (res.collisions > 0 && isPush && hitUnit.team === 'enemy') {
            const curM = localUnits.find((u) => u.id === hitUnit.id);
            if (curM && curM.alive) {
              const ownerPush = localUnits.find((u) => u.id === caster.ownerId)?.pushDmg ?? 0;
              const colDmg = res.collisions * 18 + ownerPush;
              const cHp = Math.max(0, curM.hp - colDmg);
              localUnits = localUnits.map((u) =>
                u.id === hitUnit.id ? { ...u, hp: cHp, alive: cHp > 0 } : u
              );
              triggerShake();
              spawnPopup(res.finalPos, `CHOQUE -${colDmg}`, 'collision');
            }
          }
          setUnits(localUnits);
        }

        await sleep(320);
        if (battleTokenRef.current !== token) return;
        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 1c. Tymador Chain Detonation!
      if (spell.detonateAction) {
        const startBomb = bombAt(clickedPos, bombsRef.current);
        if (!startBomb) {
          setPhase('player_turn');
          return;
        }
        triggerAttackAnim(caster.id);
        const allBombs = [...bombsRef.current];
        const links = computeBombGlyphs(allBombs, activeObstaclesRef.current, caster.atk).links;

        // BFS to find all bombs connected in straight/diagonal glyph chain
        const chainIds = new Set<string>([startBomb.id]);
        const queue: Bomb[] = [startBomb];
        while (queue.length > 0) {
          const cur = queue.shift()!;
          for (const lnk of links) {
            if (lnk.from.id === cur.id && !chainIds.has(lnk.to.id)) {
              chainIds.add(lnk.to.id);
              queue.push(lnk.to);
            } else if (lnk.to.id === cur.id && !chainIds.has(lnk.from.id)) {
              chainIds.add(lnk.from.id);
              queue.push(lnk.from);
            }
          }
        }

        const detonatedBombs = allBombs.filter((b) => chainIds.has(b.id));
        const remainingBombs = allBombs.filter((b) => !chainIds.has(b.id));

        const chainMult = 1 + Math.max(0, detonatedBombs.length - 1) * 0.25;
        sfx.rogueDetonate();
        spawnVfx('rogue_detonator', 'fire', caster.pos, startBomb.pos);
        await sleep(220);
        if (battleTokenRef.current !== token) return;
        setBombs(remainingBombs);
        triggerHeavyShake();

        for (const bm of detonatedBombs) {
          spawnVfx('comic_kboom', bm.element, bm.pos, bm.pos);
          spawnPopup(bm.pos, detonatedBombs.length > 1 ? `¡CADENA x${chainMult.toFixed(2)}!` : '¡KBOOM!', 'crit');
          const blastTiles = getAoeTiles(bm.pos, 'diamond1');
          for (const bt of blastTiles) {
            const occ = unitAt(bt, localUnits);
            if (!occ || occ.team !== 'enemy') continue;
            if (occ.statuses.some((s) => s.type === 'invulnerable')) {
              const willFly = occ.dragonVariant === 'griffin_gold_boss';
              localUnits = localUnits.map((u) =>
                u.id === occ.id
                  ? {
                      ...u,
                      statuses: u.statuses.filter((s) => s.type !== 'invulnerable'),
                      ...(willFly ? { airborne: true } : {}),
                    }
                  : u
              );
              setUnits(localUnits);
              sfx.shield();
              spawnPopup(occ.pos, 'INMUNIDAD ROTA', 'shield');
              addLog(`¡La detonación rompe la Invulnerabilidad de ${occ.name}!`, 'player', bm.element);
              if (willFly) {
                sfx.air();
                spawnVfx('griffin_sky_buff', 'air', occ.pos, occ.pos);
                spawnPopup(occ.pos, '¡ALZA EL VUELO!', 'status');
                addLog(`¡Al perder su Invulnerabilidad, ${occ.name} alza el vuelo! En su turno caerá en picada con daño ×2.`, 'enemy', 'air');
              }
              continue;
            }
            const chargeMult = 1 + (bm.charge ?? 0) * 0.25 + (bm.bonusDmgPct ?? 0);
            const calc = computeDamage({
              baseDamage: spell.baseDamage ?? 48,
              attacker: localUnits.find((u) => u.id === caster.id)!,
              defender: occ,
              element: bm.element,
              distance: 1,
              portalMultiplier: chainMult * chargeMult,
            });
            const shieldAbs = Math.min(occ.shield, calc.amount);
            const nextHp = Math.max(0, occ.hp - (calc.amount - shieldAbs));
            const nextStatuses = nextHp > 0 ? applyBombElementDebuff(occ.statuses, bm.element) : occ.statuses;
            const debuffTag = bm.element === 'earth' ? ' · -1 PM' : bm.element === 'water' ? ' · -1 PA' : '';
            localUnits = localUnits.map((u) =>
              u.id === occ.id ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: nextStatuses } : u
            );
            flashUnit(occ.id);
            spawnPopup(occ.pos, `-${calc.amount}${calc.isCrit ? '!' : ''}${debuffTag}`, 'crit');
            addLog(`Detonación en ${occ.name} (-${calc.amount}${debuffTag}${detonatedBombs.length > 1 ? `, cadena de ${detonatedBombs.length}` : ''}).`, 'player', bm.element);
          }
        }

        setUnits(localUnits);
        await sleep(340);
        if (battleTokenRef.current !== token) return;
        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 2. Check Portal Redirection for eligible spells!
      let finalPos = clickedPos;
      let portalMult = 1;
      let usedPortal = false;
      let via: GridPos[] | undefined;

      if (spell.canUsePortal && localPortals.length >= 2) {
        const redir = resolvePortalTarget(
          caster.pos,
          clickedPos,
          localPortals,
          localUnits,
          activeObstaclesRef.current,
          spell.requiresLos
        );
        if (redir.usedPortal && redir.entryPortal && redir.exitPortal) {
          usedPortal = true;
          finalPos = redir.targetPos;
          portalMult = redir.damageMultiplier;
          via = redir.chain.map((pt) => pt.pos);
          sfx.portalWarp();
          spawnVfx('portal_burst', 'air', redir.entryPortal.pos, redir.entryPortal.pos);
          spawnVfx('portal_burst', 'air', redir.exitPortal.pos, redir.exitPortal.pos);
          spawnPopup(redir.exitPortal.pos, `PORTAL x${portalMult.toFixed(2)}`, 'portal');
        }
      }

      // 3. Self damage (Kael's Martyr / Kairo's Martelo Sangriento)
      if (spell.selfDamagePercent) {
        const selfDmg = Math.max(10, Math.round(caster.hp * spell.selfDamagePercent));
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, hp: Math.max(1, u.hp - selfDmg) } : u
        );
        setUnits(localUnits);
        spawnPopup(caster.pos, `-${selfDmg}`, 'damage');
        addLog(
          `${caster.name} sacrifica ${selfDmg} PV (${Math.round(spell.selfDamagePercent * 100)}% de su vida actual) con ${spell.name}.`,
          'player',
          'fire'
        );
      }

      // 3b. Colt's Ojo de Halcón buff (+3 range, +15% dmg, no LoS for 2 turns)
      if (spell.eagleEyeBuff) {
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, eagleEyeTurns: spell.eagleEyeBuff } : u
        );
        setUnits(localUnits);
        sfx.shield();
        spawnVfx('hawk_eye', 'fire', caster.pos, caster.pos);
        spawnPopup(caster.pos, `OJO DE HALCÓN (${spell.eagleEyeBuff}t)`, 'portal');
        addLog(
          `${caster.name} activa Ojo de Halcón: +3 alcance, +15% daño y sin línea de visión (${spell.eagleEyeBuff} turnos).`,
          'player',
          'fire'
        );
        await sleep(280);
        setPhase('player_turn');
        return;
      }

      // 3c. Colt: Recargar Escopeta (+1 cartucho máx. 4, +1 PM, +5% escudo, 2/turno)
      if (spell.coltReloadAction) {
        const nextAmmo = Math.min(4, (caster.shotgunAmmo ?? 0) + 1);
        const nextUnlocked = nextAmmo >= 4 ? true : Boolean(caster.shotgunUnlocked);
        const shieldGain = Math.max(10, Math.round(caster.maxHp * 0.05));
        localUnits = localUnits.map((u) =>
          u.id === caster.id
            ? {
                ...u,
                shotgunAmmo: nextAmmo,
                shotgunUnlocked: nextUnlocked,
                shield: u.shield + shieldGain,
                pm: u.pm + 1,
              }
            : u
        );
        setUnits(localUnits);
        sfx.shield();
        spawnVfx('shield', 'fire', caster.pos, caster.pos);
        const readyText =
          nextAmmo >= 4
            ? '¡4/4! ESCOPETA +1 PM'
            : `CART. ${nextAmmo}/4 · +1 PM · +${shieldGain} ESC.`;
        spawnPopup(caster.pos, readyText, nextAmmo >= 4 ? 'crit' : 'shield');
        addLog(
          `${caster.name} recarga un cartucho (${nextAmmo}/4), gana +1 PM y +${shieldGain} de escudo (5%).${nextAmmo >= 4 ? ' ¡Escopeta lista!' : ''}`,
          'player',
          'fire'
        );
        await sleep(240);
        setPhase('player_turn');
        return;
      }

      // 3d. Colt: Cambio de Modo (Modo Diablo +15% daño / Ojo de Halcón +2 alcance)
      if (spell.coltToggleModeAction) {
        const nextMode: 'diablo' | 'halcon' =
          (caster.coltMode ?? 'diablo') === 'halcon' ? 'diablo' : 'halcon';
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, coltMode: nextMode } : u
        );
        setUnits(localUnits);
        sfx.portalWarp();
        spawnVfx(nextMode === 'halcon' ? 'hawk_eye' : 'shield', nextMode === 'halcon' ? 'air' : 'fire', caster.pos, caster.pos);
        spawnPopup(
          caster.pos,
          nextMode === 'halcon' ? 'OJO DE HALCÓN (+2 ALC.)' : 'MODO DIABLO (+15% DAÑO)',
          'portal'
        );
        addLog(
          nextMode === 'halcon'
            ? `${caster.name} activa Ojo de Halcón: +2 de alcance en sus hechizos.`
            : `${caster.name} activa Modo Diablo: +15% de daño en todos sus hechizos.`,
          'player',
          nextMode === 'halcon' ? 'air' : 'fire'
        );
        await sleep(220);
        setPhase('player_turn');
        return;
      }

      // 3e. Colt: Ataúd Maldito (invoca ataúd con glifo radio 3 que repite daño a hasta 4 enemigos encadenados)
      if (spell.coltSummonCoffinAction) {
        const coffinHp = Math.max(120, Math.round(caster.maxHp * 0.65));
        const newCoffin: Unit = {
          id: nextId('coffin'),
          name: 'Ataúd Maldito',
          title: 'Glifo · 4 Cadenas',
          team: 'player',
          archetype: 'colt_coffin',
          isSummon: true,
          isColtCoffin: true,
          ownerId: caster.id,
          element: 'earth',
          pos: { ...finalPos },
          facing: 'right',
          hp: coffinHp,
          maxHp: coffinHp,
          shield: 0,
          pa: 0,
          maxPa: 0,
          pm: 0,
          maxPm: 0,
          atk: 0,
          level: caster.level,
          portrait: GAME_ASSETS.gunslingerPortrait,
          statuses: [],
          cooldowns: {},
          alive: true,
        };
        // Replace any previous coffin owned by Colt
        localUnits = [...localUnits.filter((u) => !(u.isColtCoffin && u.ownerId === caster.id)), newCoffin];
        setUnits(localUnits);
        sfx.earth();
        triggerHeavyShake();
        spawnVfx('quake', 'earth', finalPos, finalPos);
        spawnPopup(finalPos, '¡ATAÚD MALDITO!', 'portal');
        addLog(
          `${caster.name} invoca el Ataúd Maldito (glifo radio 3): todo daño que reciba se repite hasta en 4 enemigos encadenados.`,
          'player',
          'earth'
        );
        await sleep(260);
        setPhase('player_turn');
        return;
      }

      // 3f. Morwen: Hongo Maldito (max 4, poisons enemies in diamond1 immediately & each turn!)
      if (spell.sporePlantMushroom) {
        const mushHp = Math.max(85, Math.round(caster.maxHp * 0.4));
        const newMush: Unit = {
          id: nextId('mush'),
          name: 'Hongo Maldito',
          title: 'Esporas · Veneno r1',
          team: 'player',
          archetype: 'spore_mushroom',
          isSummon: true,
          isSporeMushroom: true,
          ownerId: caster.id,
          element: 'earth',
          pos: { ...finalPos },
          facing: 'right',
          hp: mushHp,
          maxHp: mushHp,
          shield: 0,
          pa: 0,
          maxPa: 0,
          pm: 0,
          maxPm: 0,
          atk: 0,
          level: caster.level,
          portrait: GAME_ASSETS.sporeNecromancerPortrait,
          statuses: [],
          cooldowns: {},
          alive: true,
        };
        const existingMush = localUnits.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === caster.id);
        const keptMushIds = new Set(existingMush.slice(-14).map((m) => m.id));
        localUnits = [
          ...localUnits.filter((u) => !(u.isSporeMushroom && u.ownerId === caster.id) || keptMushIds.has(u.id)),
          newMush,
        ];
        const sporeTiles = getAoeTiles(finalPos, 'diamond1');
        let poisonedCount = 0;
        localUnits = localUnits.map((u) => {
          if (!u.alive || u.team !== 'enemy' || manhattan(u.pos, finalPos) > 1) return u;
          poisonedCount += 1;
          const filtered = u.statuses.filter((s) => s.type !== 'poison');
          return { ...u, statuses: [...filtered, { type: 'poison', turns: 3, value: 14 }] };
        });
        setUnits(localUnits);
        sfx.earth();
        spawnVfx('spore_cloud', 'earth', finalPos, finalPos, sporeTiles);
        spawnPopup(finalPos, poisonedCount > 0 ? `¡HONGO! (${poisonedCount} ven.)` : '¡HONGO PLANTADO!', 'portal');
        addLog(
          `${caster.name} planta un Hongo Maldito${poisonedCount > 0 ? ` y sus esporas envenenan a ${poisonedCount} enemigo(s)` : ''}.`,
          'player',
          'earth'
        );
        await sleep(240);
        setPhase('player_turn');
        return;
      }

      // 3g. Morwen: Coraza de Raíces (+25% shield + +10% per active mushroom)
      if (spell.sporeBoneArmor) {
        const mushCount = localUnits.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === caster.id).length;
        const pct = 0.25 + mushCount * 0.1;
        const shieldGain = Math.round(caster.maxHp * pct);
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, shield: u.shield + shieldGain } : u
        );
        setUnits(localUnits);
        sfx.shield();
        spawnVfx('shield', 'earth', caster.pos, caster.pos);
        spawnPopup(caster.pos, `+${shieldGain} ESC. (${Math.round(pct * 100)}%)`, 'shield');
        addLog(
          `${caster.name} invoca Coraza de Raíces: +${shieldGain} de escudo (${mushCount} hongo(s) activo(s)).`,
          'player',
          'earth'
        );
        await sleep(240);
        setPhase('player_turn');
        return;
      }

      // 3h. Morwen: Estallido Fúngico (detonates ALL planted mushrooms in diamond2 for 42 dmg + poison 18/t 3t)
      if (spell.sporeDetonateMushrooms) {
        const mushrooms = localUnits.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === caster.id);
        if (mushrooms.length === 0) {
          spawnPopup(caster.pos, '¡SIN HONGOS!', 'status');
          addLog(`${caster.name} no tiene Hongos Malditos plantados para detonar.`, 'player', 'earth');
          await sleep(180);
          setPhase('player_turn');
          return;
        }
        const dmgByEnemy = new Map<string, number>();
        mushrooms.forEach((mush) => {
          const tiles = getAoeTiles(mush.pos, 'diamond2');
          spawnVfx('spore_cloud', 'fire', mush.pos, mush.pos, tiles);
          spawnVfx('explosion', 'fire', mush.pos, mush.pos);
          localUnits.forEach((en) => {
            if (en.alive && en.team === 'enemy' && manhattan(en.pos, mush.pos) <= 2) {
              dmgByEnemy.set(en.id, (dmgByEnemy.get(en.id) ?? 0) + 42);
            }
          });
        });
        const mushIds = new Set(mushrooms.map((m) => m.id));
        localUnits = localUnits
          .filter((u) => !mushIds.has(u.id))
          .map((u) => {
            const totalDmg = dmgByEnemy.get(u.id);
            if (!totalDmg) return u;
            const sAbs = Math.min(u.shield, totalDmg);
            const hDmg = totalDmg - sAbs;
            const nHp = Math.max(0, u.hp - hDmg);
            const filtered = u.statuses.filter((s) => s.type !== 'poison');
            return {
              ...u,
              hp: nHp,
              shield: u.shield - sAbs,
              alive: nHp > 0,
              statuses: nHp > 0 ? [...filtered, { type: 'poison', turns: 3, value: 18 }] : filtered,
            };
          });
        setUnits(localUnits);
        sfx.fire();
        triggerHeavyShake();
        dmgByEnemy.forEach((dmg, enId) => {
          const en = localUnits.find((u) => u.id === enId);
          if (en) spawnPopup(en.pos, `-${dmg} · VENENO 18/t`, 'crit');
        });
        addLog(
          `¡${caster.name} detona ${mushrooms.length} Hongo(s) Maldito(s) propagando esporas tóxicas a ${dmgByEnemy.size} enemigo(s)!`,
          'player',
          'fire'
        );
        await sleep(320);
        const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
        if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
        setPhase('player_turn');
        return;
      }

      // 3i. Morwen: Epidemia (hits EVERY poisoned enemy TWICE + spreads poison radius 2)
      if (spell.sporeEpidemicAction) {
        const poisonedSources = localUnits.filter(
          (u) => u.alive && u.team === 'enemy' && u.statuses.some((s) => s.type === 'poison')
        );
        if (poisonedSources.length === 0) {
          spawnPopup(caster.pos, '¡SIN ENVENENADOS!', 'status');
          addLog('No hay enemigos envenenados para desatar la Epidemia.', 'player', 'air');
          await sleep(180);
          setPhase('player_turn');
          return;
        }
        const spreadTargets = new Set<string>();
        const instantDmgMap = new Map<string, number>();
        poisonedSources.forEach((src) => {
          const pSt = src.statuses.find((s) => s.type === 'poison');
          const tick = Math.max(14, pSt?.value ?? 14) * 2;
          instantDmgMap.set(src.id, tick);
          const near = localUnits.filter(
            (e) => e.alive && e.team === 'enemy' && e.id !== src.id && manhattan(e.pos, src.pos) <= 2
          );
          if (near.length > 0) {
            spawnVfx('spore_contagion', 'air', src.pos, src.pos, near.map((n) => n.pos));
            near.forEach((n) => spreadTargets.add(n.id));
          } else {
            spawnVfx('spore_cloud', 'air', src.pos, src.pos, getAoeTiles(src.pos, 'diamond1'));
          }
        });
        // Hit 1
        localUnits = localUnits.map((u) => {
          if (!u.alive || u.team !== 'enemy') return u;
          const dmg = instantDmgMap.get(u.id) ?? 0;
          if (dmg === 0) return u;
          const sAbs = Math.min(u.shield, dmg);
          const hDmg = dmg - sAbs;
          const nHp = Math.max(0, u.hp - hDmg);
          return { ...u, hp: nHp, shield: u.shield - sAbs, alive: nHp > 0 };
        });
        setUnits(localUnits);
        sfx.water();
        triggerShake();
        instantDmgMap.forEach((dmg, enId) => {
          const en = localUnits.find((u) => u.id === enId);
          if (en) spawnPopup(en.pos, `EPIDEMIA 1/2 -${dmg}`, 'crit');
        });
        await sleep(240);
        // Hit 2 + Contagion spread
        localUnits = localUnits.map((u) => {
          if (!u.alive || u.team !== 'enemy') return u;
          const dmg = instantDmgMap.get(u.id) ?? 0;
          const getsSpread = spreadTargets.has(u.id);
          if (dmg === 0 && !getsSpread) return u;
          const sAbs = Math.min(u.shield, dmg);
          const hDmg = dmg - sAbs;
          const nHp = Math.max(0, u.hp - hDmg);
          const nextSt = getsSpread && nHp > 0
            ? [...u.statuses.filter((s) => s.type !== 'poison'), { type: 'poison' as const, turns: 3, value: 16 }]
            : u.statuses;
          return { ...u, hp: nHp, shield: u.shield - sAbs, alive: nHp > 0, statuses: nextSt };
        });
        setUnits(localUnits);
        sfx.water();
        triggerHeavyShake();
        instantDmgMap.forEach((dmg, enId) => {
          const en = localUnits.find((u) => u.id === enId);
          if (en) spawnPopup(en.pos, `EPIDEMIA 2/2 -${dmg}`, 'crit');
        });
        spreadTargets.forEach((enId) => {
          if (instantDmgMap.has(enId)) return;
          const en = localUnits.find((u) => u.id === enId);
          if (en) spawnPopup(en.pos, '¡CONTAGIO 16/t!', 'status');
        });
        addLog(
          `¡Epidemia golpea 2 VECES a ${poisonedSources.length} enemigo(s) envenenado(s) y contagia a ${spreadTargets.size} más!`,
          'player',
          'air'
        );
        await sleep(340);
        const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
        if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
        setPhase('player_turn');
        return;
      }

      // 3j. Morwen: Invocar Espora (summons playable Hongo Viviente with its own turn!)
      if (spell.sporeSummonLivingAction) {
        const livingId = nextId('espora');
        const prevOrder = [...turnOrderRef.current].filter((id) => {
          const u = localUnits.find((x) => x.id === id);
          return !(u && u.isSummon && u.archetype === 'spore_living_shroom' && u.ownerId === caster.id);
        });
        localUnits = localUnits.filter(
          (u) => !(u.isSummon && u.archetype === 'spore_living_shroom' && u.ownerId === caster.id)
        );
        const livingHp = LIVING_SHROOM_DEF.baseHp + caster.level * LIVING_SHROOM_DEF.hpPerLevel;
        const livingShroom: Unit = {
          id: livingId,
          name: LIVING_SHROOM_DEF.name,
          title: LIVING_SHROOM_DEF.title,
          team: 'player',
          archetype: 'spore_living_shroom',
          isSummon: true,
          ownerId: caster.id,
          element: 'earth',
          pos: { ...finalPos },
          facing: finalPos.x >= caster.pos.x ? 'right' : 'left',
          hp: livingHp,
          maxHp: livingHp,
          shield: 0,
          pa: LIVING_SHROOM_DEF.basePa,
          maxPa: LIVING_SHROOM_DEF.basePa,
          pm: LIVING_SHROOM_DEF.basePm,
          maxPm: LIVING_SHROOM_DEF.basePm,
          atk: LIVING_SHROOM_DEF.baseAtk + caster.level * LIVING_SHROOM_DEF.atkPerLevel,
          level: caster.level,
          fungalGrowth: 0,
          portrait: LIVING_SHROOM_DEF.portrait,
          statuses: [],
          cooldowns: {},
          alive: true,
        };
        localUnits.push(livingShroom);
        const casterIdxInOrder = prevOrder.indexOf(caster.id);
        const nextOrder = [...prevOrder];
        if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, livingId);
        else nextOrder.push(livingId);
        setUnits(localUnits);
        setTurnOrder(nextOrder);
        sfx.portalWarp();
        spawnVfx('spore_cloud', 'earth', finalPos, finalPos, getAoeTiles(finalPos, 'diamond2'));
        spawnPopup(finalPos, '¡HONGO VIVIENTE!', 'portal');
        addLog(
          `¡${caster.name} invoca un Hongo Viviente (${livingHp} PV · 6 PA · 3 PM) con turno propio!`,
          'player',
          'earth'
        );
        await sleep(260);
        setPhase('player_turn');
        return;
      }

      // 3j-tide. Varek (Marea-Ballesta): Invocar Tiburón Monstruo, Anclas de Fosa & Haces Alineados
      if (
        spell.tideSummonShark ||
        spell.tideSummonTentacle ||
        spell.tideSummonShip ||
        spell.tidePlaceAnchor ||
        spell.tideBeamShot ||
        spell.tideCrossBurst ||
        spell.tideBrassArmor ||
        spell.tideChainStrike ||
        spell.tideHookDash ||
        spell.tideDetonateBeams
      ) {
        const myMarkers = tideMarkersRef.current.filter((m) => m.ownerId === caster.id);
        const getBeamHits = (fromPos: GridPos, toPos: GridPos, list: TideMarker[]) => {
          const sampledKeys = new Set<string>();
          const steps = Math.max(1, Math.abs(toPos.x - fromPos.x), Math.abs(toPos.y - fromPos.y));
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const sx = Math.round(fromPos.x + (toPos.x - fromPos.x) * t);
            const sy = Math.round(fromPos.y + (toPos.y - fromPos.y) * t);
            sampledKeys.add(posKey({ x: sx, y: sy }));
          }
          let buoyCount = 0;
          let anchorCount = 0;
          let nearestAnchor: TideMarker | null = null;
          let bestDist = Infinity;
          for (const m of list) {
            let aligned = false;
            for (const key of sampledKeys) {
              const [kx, ky] = key.split(',').map(Number);
              if (kx === m.pos.x || ky === m.pos.y) {
                aligned = true;
                break;
              }
            }
            if (!aligned) continue;
            if (m.kind === 'buoy') {
              buoyCount += 1;
            } else {
              anchorCount += 1;
              const d = manhattan(toPos, m.pos);
              if (d < bestDist) {
                bestDist = d;
                nearestAnchor = m;
              }
            }
          }
          return {
            buoyCount,
            anchorCount,
            hasBuoy: buoyCount > 0,
            hasAnchor: anchorCount > 0,
            both: buoyCount > 0 && anchorCount > 0,
            nearestAnchor,
          };
        };

        const addRootMinusPm = (statuses: StatusEffect[]) => [
          ...statuses,
          { type: 'root' as const, turns: 2, value: 1 },
        ];

        const isTileOnAnyBeam = (pos: GridPos, list: TideMarker[]) =>
          list.some((m) => m.pos.x === pos.x || m.pos.y === pos.y);

        // Invocar Tiburón Monstruo (replaces previous shark owned by Varek, gets its own turn!)
        if (spell.tideSummonShark) {
          const sharkId = nextId('tiburon');
          const prevOrder = [...turnOrderRef.current].filter((id) => {
            const u = localUnits.find((x) => x.id === id);
            return !(u && u.isSummon && u.archetype === 'monster_shark' && u.ownerId === caster.id);
          });
          localUnits = localUnits.filter(
            (u) => !(u.isSummon && u.archetype === 'monster_shark' && u.ownerId === caster.id)
          );
          const sharkHp = MONSTER_SHARK_DEF.baseHp + caster.level * MONSTER_SHARK_DEF.hpPerLevel;
          const sharkUnit: Unit = {
            id: sharkId,
            name: MONSTER_SHARK_DEF.name,
            title: MONSTER_SHARK_DEF.title,
            team: 'player',
            archetype: 'monster_shark',
            isSummon: true,
            ownerId: caster.id,
            element: 'water',
            pos: { ...finalPos },
            facing: finalPos.x >= caster.pos.x ? 'right' : 'left',
            hp: sharkHp,
            maxHp: sharkHp,
            shield: 0,
            pa: MONSTER_SHARK_DEF.basePa,
            maxPa: MONSTER_SHARK_DEF.basePa,
            pm: MONSTER_SHARK_DEF.basePm,
            maxPm: MONSTER_SHARK_DEF.basePm,
            atk: MONSTER_SHARK_DEF.baseAtk + caster.level * MONSTER_SHARK_DEF.atkPerLevel,
            level: caster.level,
            portrait: MONSTER_SHARK_DEF.portrait,
            statuses: [],
            cooldowns: {},
            alive: true,
          };
          localUnits.push(sharkUnit);
          const casterIdxInOrder = prevOrder.indexOf(caster.id);
          const nextOrder = [...prevOrder];
          if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, sharkId);
          else nextOrder.push(sharkId);
          setUnits(localUnits);
          setTurnOrder(nextOrder);
          sfx.water();
          triggerHeavyShake();
          spawnVfx('shark_ambush_drop', 'water', caster.pos, finalPos);
          spawnPopup(finalPos, '¡TIBURÓN MONSTRUO!', 'portal');
          addLog(
            `¡${caster.name} invoca un Tiburón Monstruo (${sharkHp} PV · 6 PA · 4 PM)! Tiene Rastreo Abisal, Surco Submarino y Mordisco Feroz.`,
            'player',
            'water'
          );
          await sleep(300);
          setPhase('player_turn');
          return;
        }

        // Place Glifo Acuático del Ancla (4 PA, big diamond3 aquatic zone with central anchor; max 1)
        if (spell.tidePlaceAnchor) {
          const id = nextId('ancla');
          const radius = 3;
          const others = tideMarkersRef.current.filter((m) => !(m.ownerId === caster.id && m.kind === 'anchor'));
          const next = [...others, { id, ownerId: caster.id, kind: 'anchor' as const, pos: { ...finalPos }, radius }];
          tideMarkersRef.current = next;
          setTideMarkers(next);
          const casterInside = manhattan(caster.pos, finalPos) <= radius;
          if (casterInside) {
            const shieldGain = Math.round(caster.maxHp * 0.1);
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, shield: u.shield + shieldGain, pm: u.pm + 2 } : u
            );
            setUnits(localUnits);
            spawnPopup(caster.pos, `+${shieldGain} ESC · +2 PM`, 'shield');
          }
          sfx.water();
          triggerHeavyShake();
          spawnVfx('anchor_drop', 'water', caster.pos, finalPos);
          spawnVfx('abyss_torrent', 'water', finalPos, finalPos, getAoeTiles(finalPos, 'diamond3'));
          spawnPopup(finalPos, '¡GLIFO DE ANCLA r3!', 'portal');
          addLog(
            `${caster.name} crea un gran Glifo Acuático (radio 3) con Ancla en el centro: dentro otorga +10% escudo, +2 PM, +20% daño a tus invocaciones y transforma Torrente en Tifón${casterInside ? ' (¡bonificación aplicada al instante!).' : '.'}`,
            'player',
            'water'
          );
          await sleep(300);
          setPhase('player_turn');
          return;
        }

        // Escafandra de Latón (+30% max HP shield + +10% per active buoy/anchor)
        if (spell.tideBrassArmor) {
          const pct = 0.3 + myMarkers.length * 0.1;
          const shieldGain = Math.round(caster.maxHp * pct);
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, shield: u.shield + shieldGain } : u
          );
          setUnits(localUnits);
          sfx.shield();
          spawnVfx('aura_shield_dome', 'water', caster.pos, caster.pos);
          spawnPopup(caster.pos, `+${shieldGain} ESC. (${Math.round(pct * 100)}%)`, 'shield');
          addLog(`${caster.name} activa Escafandra de Latón: +${shieldGain} de escudo (${myMarkers.length} ancla(s) activa(s)).`, 'player', 'water');
          await sleep(240);
          setPhase('player_turn');
          return;
        }

        // Cable de Escape (hook dash; +1 PM & +15% shield if landing on a beam!)
        if (spell.tideHookDash) {
          const onBeam = isTileOnAnyBeam(finalPos, myMarkers);
          const shieldGain = onBeam ? Math.round(caster.maxHp * 0.15) : 0;
          localUnits = localUnits.map((u) =>
            u.id === caster.id
              ? {
                  ...u,
                  pos: { ...finalPos },
                  pm: u.pm + (onBeam ? 1 : 0),
                  shield: u.shield + shieldGain,
                  facing: finalPos.x >= caster.pos.x ? 'right' : 'left',
                }
              : u
          );
          setUnits(localUnits);
          sfx.air();
          spawnVfx('harpoon_shot', onBeam ? 'air' : 'water', caster.pos, finalPos);
          spawnPopup(finalPos, onBeam ? '¡EN HAZ! +1 PM +ESC' : '¡DESLIZAMIENTO!', onBeam ? 'crit' : 'portal');
          addLog(
            `${caster.name} se desliza con su Cable de Escape${onBeam ? ` hacia un haz alineado (+1 PM y +${shieldGain} escudo)` : ''}.`,
            'player',
            'air'
          );
          await sleep(240);
          setPhase('player_turn');
          return;
        }

        // Invocar Barco de Guerra (5 PA, own turn with 5 PA & 2 PM!)
        if (spell.tideSummonShip) {
          const shipId = nextId('barco');
          const prevOrder = [...turnOrderRef.current].filter((id) => {
            const u = localUnits.find((x) => x.id === id);
            return !(u && u.isSummon && u.archetype === 'war_ship' && u.ownerId === caster.id);
          });
          localUnits = localUnits.filter(
            (u) => !(u.isSummon && u.archetype === 'war_ship' && u.ownerId === caster.id)
          );
          const shipHp = WAR_SHIP_DEF.baseHp + caster.level * WAR_SHIP_DEF.hpPerLevel;
          const shipUnit: Unit = {
            id: shipId,
            name: WAR_SHIP_DEF.name,
            title: WAR_SHIP_DEF.title,
            team: 'player',
            archetype: 'war_ship',
            isSummon: true,
            ownerId: caster.id,
            element: 'water',
            pos: { ...finalPos },
            facing: finalPos.x >= caster.pos.x ? 'right' : 'left',
            hp: shipHp,
            maxHp: shipHp,
            shield: 0,
            pa: WAR_SHIP_DEF.basePa,
            maxPa: WAR_SHIP_DEF.basePa,
            pm: WAR_SHIP_DEF.basePm,
            maxPm: WAR_SHIP_DEF.basePm,
            atk: WAR_SHIP_DEF.baseAtk + caster.level * WAR_SHIP_DEF.atkPerLevel,
            level: caster.level,
            portrait: WAR_SHIP_DEF.portrait,
            statuses: [],
            cooldowns: {},
            alive: true,
          };
          localUnits.push(shipUnit);
          const casterIdxInOrder = prevOrder.indexOf(caster.id);
          const nextOrder = [...prevOrder];
          if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, shipId);
          else nextOrder.push(shipId);
          setUnits(localUnits);
          setTurnOrder(nextOrder);
          sfx.water();
          triggerHeavyShake();
          spawnVfx('anchor_drop', 'water', caster.pos, finalPos);
          spawnPopup(finalPos, '¡BARCO DE GUERRA!', 'portal');
          addLog(
            `¡${caster.name} invoca un Barco de Guerra (${shipHp} PV · 5 PA · 2 PM) con Arrastre (6 casillas), Cañonazo y Descarga del Coloso!`,
            'player',
            'water'
          );
          await sleep(300);
          setPhase('player_turn');
          return;
        }

        // Arpón Articulado (beam-reactive signature shot!)
        if (spell.tideBeamShot) {
          const target = localUnits.find((u) => u.alive && u.team === 'enemy' && u.pos.x === finalPos.x && u.pos.y === finalPos.y);
          if (!target) { setPhase('player_turn'); return; }
          const beams = getBeamHits(caster.pos, target.pos, myMarkers);
          const mult = beams.both ? 1.85 : beams.hasBuoy ? 1.45 : beams.hasAnchor ? 1.35 : 1;
          const base = Math.round((spell.baseDamage ?? 52) * mult);
          const calc = computeDamage({ baseDamage: base, attacker: caster, defender: target, element: 'water', distance: manhattan(caster.pos, target.pos) });
          const sAbs = Math.min(target.shield, calc.amount);
          const nHp = Math.max(0, target.hp - (calc.amount - sAbs));
          let nextTargetPos = target.pos;
          if (beams.hasAnchor && beams.nearestAnchor && nHp > 0) {
            const pr = resolvePushPull(beams.nearestAnchor.pos, target, -2, localUnits, activeObstaclesRef.current, bombsRef.current, spartanWallsRef.current);
            nextTargetPos = pr.finalPos;
          }
          const casterBonusShield = beams.both ? Math.round(caster.maxHp * 0.15) : 0;
          localUnits = localUnits.map((u) => {
            if (u.id === target.id) {
              return {
                ...u,
                pos: nextTargetPos,
                hp: nHp,
                shield: target.shield - sAbs,
                alive: nHp > 0,
                statuses: beams.hasBuoy || beams.hasAnchor ? addRootMinusPm(u.statuses) : u.statuses,
              };
            }
            if (u.id === caster.id && casterBonusShield > 0) {
              return { ...u, shield: u.shield + casterBonusShield };
            }
            return u;
          });
          spawnVfx('harpoon_shot', beams.both ? 'air' : beams.hasAnchor ? 'earth' : 'water', caster.pos, target.pos);
          spawnPopup(
            target.pos,
            beams.both
              ? `¡CONVERGENCIA! -${calc.amount}`
              : beams.hasBuoy
                ? `¡BOYA! -${calc.amount} · -1 PM`
                : beams.hasAnchor
                  ? `¡ANCLA! -${calc.amount} · ATRAE`
                  : `-${calc.amount}`,
            beams.both || beams.hasBuoy || beams.hasAnchor ? 'crit' : 'damage'
          );
          if (beams.hasBuoy) {
            const bounceTarget = localUnits
              .filter((u) => u.alive && u.team === 'enemy' && u.id !== target.id && manhattan(u.pos, target.pos) <= 4)
              .sort((a, b) => manhattan(a.pos, target.pos) - manhattan(b.pos, target.pos))[0];
            if (bounceTarget) {
              const bDmg = Math.max(1, Math.round(calc.amount * 0.6));
              const bs = Math.min(bounceTarget.shield, bDmg);
              const bh = Math.max(0, bounceTarget.hp - (bDmg - bs));
              localUnits = localUnits.map((u) =>
                u.id === bounceTarget.id ? { ...u, hp: bh, shield: bounceTarget.shield - bs, alive: bh > 0, statuses: addRootMinusPm(u.statuses) } : u
              );
              spawnVfx('harpoon_shot', 'air', target.pos, bounceTarget.pos);
              spawnPopup(bounceTarget.pos, `REBOTE -${bDmg} · -1 PM`, 'crit');
            }
          }
          setUnits(localUnits);
          sfx.water();
          if (beams.both || beams.hasBuoy || beams.hasAnchor) triggerHeavyShake();
          else triggerShake();
          addLog(
            `${caster.name} dispara Arpón Articulado a ${target.name} (-${calc.amount})${beams.both ? ' ¡DOBLE CONVERGENCIA Boya+Ancla (+85%, rebote, atrae y escudo)!' : beams.hasBuoy ? ' atravesando Boya (+45%, rebote y -1 PM)!' : beams.hasAnchor ? ' atravesando Ancla (+35%, atrae 2 y -1 PM)!' : '.'}`,
            'player',
            beams.hasAnchor && !beams.hasBuoy ? 'earth' : 'water'
          );
          await sleep(300);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }

        // Invocar Tentáculo de Kraken (3 PA, immobile giant ink tentacle with own turn!)
        if (spell.tideSummonTentacle) {
          const tentId = nextId('tentaculo');
          const prevOrder = [...turnOrderRef.current].filter((id) => {
            const u = localUnits.find((x) => x.id === id);
            return !(u && u.isSummon && u.archetype === 'kraken_tentacle' && u.ownerId === caster.id);
          });
          localUnits = localUnits.filter(
            (u) => !(u.isSummon && u.archetype === 'kraken_tentacle' && u.ownerId === caster.id)
          );
          const tentHp = KRAKEN_TENTACLE_DEF.baseHp + caster.level * KRAKEN_TENTACLE_DEF.hpPerLevel;
          const tentUnit: Unit = {
            id: tentId,
            name: KRAKEN_TENTACLE_DEF.name,
            title: KRAKEN_TENTACLE_DEF.title,
            team: 'player',
            archetype: 'kraken_tentacle',
            isSummon: true,
            ownerId: caster.id,
            element: 'water',
            pos: { ...finalPos },
            facing: finalPos.x >= caster.pos.x ? 'right' : 'left',
            hp: tentHp,
            maxHp: tentHp,
            shield: 0,
            pa: KRAKEN_TENTACLE_DEF.basePa,
            maxPa: KRAKEN_TENTACLE_DEF.basePa,
            pm: 0,
            maxPm: 0,
            atk: KRAKEN_TENTACLE_DEF.baseAtk + caster.level * KRAKEN_TENTACLE_DEF.atkPerLevel,
            level: caster.level,
            portrait: KRAKEN_TENTACLE_DEF.portrait,
            statuses: [],
            cooldowns: {},
            alive: true,
          };
          localUnits.push(tentUnit);
          const casterIdxInOrder = prevOrder.indexOf(caster.id);
          const nextOrder = [...prevOrder];
          if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, tentId);
          else nextOrder.push(tentId);
          setUnits(localUnits);
          setTurnOrder(nextOrder);
          sfx.water();
          triggerHeavyShake();
          spawnVfx('ink_blast', 'water', caster.pos, finalPos, getAoeTiles(finalPos, 'diamond1'));
          spawnPopup(finalPos, '¡TENTÁCULO DE KRAKEN!', 'portal');
          addLog(
            `¡${caster.name} invoca un Tentáculo de Kraken (${tentHp} PV · 4 PA · 0 PM) que lanza tinta oscura!`,
            'player',
            'water'
          );
          await sleep(280);
          setPhase('player_turn');
          return;
        }

        // Cruce de Marea (corridor cross3 burst + push!)
        if (spell.tideCrossBurst) {
          const onBeam = isTileOnAnyBeam(finalPos, myMarkers);
          const crossTiles = getAoeTiles(finalPos, 'cross3');
          const pushDist = onBeam ? 2 : 1;
          const hitEnemies = localUnits.filter((u) => u.alive && u.team === 'enemy' && crossTiles.some((ct) => ct.x === u.pos.x && ct.y === u.pos.y));
          hitEnemies.forEach((en) => {
            const calc = computeDamage({ baseDamage: spell.baseDamage ?? 46, attacker: caster, defender: en, element: 'water', distance: manhattan(caster.pos, en.pos) });
            const pr = resolvePushPull(finalPos, en, pushDist, localUnits, activeObstaclesRef.current, bombsRef.current, spartanWallsRef.current);
            const sAbs = Math.min(en.shield, calc.amount);
            const nHp = Math.max(0, en.hp - (calc.amount - sAbs));
            localUnits = localUnits.map((u) =>
              u.id === en.id
                ? { ...u, pos: pr.finalPos, hp: nHp, shield: en.shield - sAbs, alive: nHp > 0, statuses: onBeam ? addRootMinusPm(u.statuses) : u.statuses }
                : u
            );
            spawnPopup(pr.finalPos, `-${calc.amount} · EMP ${pushDist}`, onBeam ? 'crit' : 'damage');
          });
          setUnits(localUnits);
          sfx.water();
          triggerHeavyShake();
          spawnVfx('abyss_torrent', 'water', caster.pos, finalPos, crossTiles);
          addLog(`${caster.name} lanza Cruce de Marea en cruz (${hitEnemies.length} objetivo(s), empuja ${pushDist}${onBeam ? ' + -1 PM por haz' : ''}).`, 'player', 'water');
          await sleep(300);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }

        // Cadena de Fosa (+28% damage per deployed buoy/anchor + -1 PM)
        if (spell.tideChainStrike) {
          const target = localUnits.find((u) => u.alive && u.team === 'enemy' && u.pos.x === finalPos.x && u.pos.y === finalPos.y);
          if (!target) { setPhase('player_turn'); return; }
          const mult = 1 + myMarkers.length * 0.28;
          const base = Math.round((spell.baseDamage ?? 50) * mult);
          const calc = computeDamage({ baseDamage: base, attacker: caster, defender: target, element: 'air', distance: manhattan(caster.pos, target.pos) });
          const sAbs = Math.min(target.shield, calc.amount);
          const nHp = Math.max(0, target.hp - (calc.amount - sAbs));
          localUnits = localUnits.map((u) =>
            u.id === target.id ? { ...u, hp: nHp, shield: target.shield - sAbs, alive: nHp > 0, statuses: addRootMinusPm(u.statuses) } : u
          );
          myMarkers.forEach((m) => spawnVfx('harpoon_shot', m.kind === 'buoy' ? 'air' : 'earth', m.pos, target.pos));
          spawnVfx('harpoon_shot', 'air', caster.pos, target.pos);
          setUnits(localUnits);
          sfx.air();
          triggerHeavyShake();
          spawnPopup(target.pos, `CADENA (${myMarkers.length}) -${calc.amount} · -1 PM`, 'crit');
          addLog(`${caster.name} descarga Cadena de Fosa sobre ${target.name} (-${calc.amount}, +${myMarkers.length * 28}% por ${myMarkers.length} ancla(s)).`, 'player', 'air');
          await sleep(300);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }

        // Torrente de Fosa / TIFÓN ABISMAL (when inside anchor glyph: diamond3 + immediately triggers Monster Shark's Rastreo Abisal!)
        if (spell.tideDetonateBeams) {
          const isTyphoon = Boolean(spell.tideTyphoon);
          const rad = isTyphoon ? 3 : 2;
          const areaTiles = getAoeTiles(finalPos, isTyphoon ? 'diamond3' : 'diamond2');
          const mult = 1 + myMarkers.length * 0.3;
          const base = Math.round((spell.baseDamage ?? (isTyphoon ? 94 : 74)) * mult);
          const hitEnemies = localUnits.filter((u) => u.alive && u.team === 'enemy' && manhattan(u.pos, finalPos) <= rad);
          hitEnemies.forEach((en) => {
            const calc = computeDamage({ baseDamage: base, attacker: caster, defender: en, element: 'water', distance: manhattan(caster.pos, en.pos) });
            const sAbs = Math.min(en.shield, calc.amount);
            const nHp = Math.max(0, en.hp - (calc.amount - sAbs));
            localUnits = localUnits.map((u) =>
              u.id === en.id ? { ...u, hp: nHp, shield: en.shield - sAbs, alive: nHp > 0, statuses: addRootMinusPm(u.statuses) } : u
            );
            spawnPopup(en.pos, `${isTyphoon ? 'TIFÓN' : 'TORRENTE'} -${calc.amount} · -1 PM`, 'crit');
          });
          spawnVfx(isTyphoon ? 'typhoon_vortex' : 'abyss_torrent', 'water', caster.pos, finalPos, areaTiles);
          sfx.water();
          sfx.dimensionalTornado();
          triggerHeavyShake();

          // If cast as TIFÓN, immediately activate Monster Shark's Rastreo Abisal ambush drop!
          if (isTyphoon) {
            const sharkUnit = localUnits.find((u) => u.alive && u.archetype === 'monster_shark' && u.ownerId === caster.id);
            if (sharkUnit) {
              const markedPrey = localUnits.find(
                (u) => u.alive && u.team === 'enemy' && u.statuses.some((s) => s.type === 'shark_mark' && (!s.sourceId || s.sourceId === sharkUnit.id))
              );
              const fallbackPrey =
                markedPrey ??
                localUnits
                  .filter((u) => u.alive && u.team === 'enemy')
                  .sort((a, b) => manhattan(a.pos, finalPos) - manhattan(b.pos, finalPos))[0];
              if (fallbackPrey) {
                const markSt = fallbackPrey.statuses.find((s) => s.type === 'shark_mark' && (!s.sourceId || s.sourceId === sharkUnit.id));
                const sharkInGlyph = tideMarkersRef.current.some(
                  (m) => m.kind === 'anchor' && m.ownerId === caster.id && manhattan(sharkUnit.pos, m.pos) <= (m.radius ?? 3)
                );
                const dropCandidates: GridPos[] = [
                  { x: fallbackPrey.pos.x + 1, y: fallbackPrey.pos.y },
                  { x: fallbackPrey.pos.x - 1, y: fallbackPrey.pos.y },
                  { x: fallbackPrey.pos.x, y: fallbackPrey.pos.y + 1 },
                  { x: fallbackPrey.pos.x, y: fallbackPrey.pos.y - 1 },
                  { x: fallbackPrey.pos.x + 1, y: fallbackPrey.pos.y + 1 },
                  { x: fallbackPrey.pos.x - 1, y: fallbackPrey.pos.y - 1 },
                ];
                const landPos =
                  dropCandidates.find(
                    (pt) =>
                      inBounds(pt) &&
                      !isObstacle(pt, activeObstaclesRef.current) &&
                      !localUnits.some((u) => u.alive && u.id !== sharkUnit.id && u.pos.x === pt.x && u.pos.y === pt.y) &&
                      !bombAt(pt, bombsRef.current)
                  ) ?? sharkUnit.pos;
                const ambushCalc = computeDamage({
                  baseDamage: Math.round((markSt?.value ?? 118) * (sharkInGlyph ? 1.2 : 1)),
                  attacker: sharkUnit,
                  defender: fallbackPrey,
                  element: 'water',
                  distance: 1,
                }).amount;
                const ps = Math.min(fallbackPrey.shield, ambushCalc);
                const ph = Math.max(0, fallbackPrey.hp - (ambushCalc - ps));
                localUnits = localUnits.map((u) => {
                  if (u.id === sharkUnit.id) return { ...u, pos: { ...landPos }, facing: fallbackPrey.pos.x >= landPos.x ? 'right' : 'left' };
                  if (u.id === fallbackPrey.id) {
                    return {
                      ...u,
                      hp: ph,
                      shield: fallbackPrey.shield - ps,
                      alive: ph > 0,
                      statuses: ph > 0 ? u.statuses.filter((s) => !(s.type === 'shark_mark' && (!s.sourceId || s.sourceId === sharkUnit.id))) : [],
                    };
                  }
                  return u;
                });
                spawnVfx('shark_ambush_drop', 'water', sharkUnit.pos, fallbackPrey.pos);
                spawnPopup(fallbackPrey.pos, `¡RASTREO TIFÓN! -${ambushCalc}`, 'crit');
                addLog(
                  `¡TIFÓN ABISMAL activa al instante el Rastreo de ${sharkUnit.name} sobre ${fallbackPrey.name} (-${ambushCalc}${sharkInGlyph ? ' · +20% Glifo' : ''})!`,
                  'player',
                  'water'
                );
              }
            }
          }

          setUnits(localUnits);
          addLog(
            isTyphoon
              ? `${caster.name} desata TIFÓN ABISMAL en radio 3 sobre ${hitEnemies.length} enemigo(s) y dispara el rastreo del Tiburón!`
              : `${caster.name} desata Torrente de Fosa en radio 2 (+${myMarkers.length * 30}% por ${myMarkers.length} ancla(s)) sobre ${hitEnemies.length} enemigo(s)!`,
            'player',
            'water'
          );
          await sleep(380);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }
      }

      // 3j-shark. Tiburón Monstruo: Rastreo Abisal (5 PA), Surco Submarino (4 PA, línea punta a punta), Mordisco Feroz (2 PA)
      if (spell.sharkTrackMark || spell.sharkUnderwaterRush || spell.sharkBite) {
        if (spell.sharkTrackMark) {
          const target = localUnits.find(
            (u) => u.alive && u.team === 'enemy' && u.pos.x === finalPos.x && u.pos.y === finalPos.y
          );
          if (!target) {
            setPhase('player_turn');
            return;
          }
          localUnits = localUnits.map((u) =>
            u.id === target.id
              ? {
                  ...u,
                  statuses: [
                    ...u.statuses.filter((s) => !(s.type === 'shark_mark' && s.sourceId === caster.id)),
                    { type: 'shark_mark' as const, turns: 1, value: spell.baseDamage ?? 118, sourceId: caster.id },
                  ],
                }
              : u
          );
          setUnits(localUnits);
          sfx.water();
          triggerShake();
          spawnVfx('shark_fin_rush', 'water', caster.pos, target.pos, [caster.pos, target.pos]);
          spawnPopup(target.pos, '¡MARCA TIBURÓN · 1t!', 'portal');
          addLog(
            `${caster.name} marca a ${target.name} con Rastreo Abisal: ¡caerá sobre él tras 1 turno desde cualquier parte del mapa!`,
            'player',
            'water'
          );
          await sleep(280);
          setPhase('player_turn');
          return;
        }

        if (spell.sharkUnderwaterRush) {
          const dxRaw = finalPos.x - caster.pos.x;
          const dyRaw = finalPos.y - caster.pos.y;
          const dir: GridPos =
            Math.abs(dxRaw) >= Math.abs(dyRaw)
              ? { x: dxRaw >= 0 ? 1 : -1, y: 0 }
              : { x: 0, y: dyRaw >= 0 ? 1 : -1 };
          const line: GridPos[] = [];
          let cx = caster.pos.x + dir.x;
          let cy = caster.pos.y + dir.y;
          while (inBounds({ x: cx, y: cy })) {
            if (isObstacle({ x: cx, y: cy }, activeObstaclesRef.current)) break;
            line.push({ x: cx, y: cy });
            cx += dir.x;
            cy += dir.y;
          }
          let stopIndex = -1;
          for (let i = line.length - 1; i >= 0; i--) {
            const tile = line[i];
            const blockedByUnit = localUnits.some(
              (u) => u.alive && u.id !== caster.id && u.pos.x === tile.x && u.pos.y === tile.y
            );
            const blockedByBomb = Boolean(bombAt(tile, bombsRef.current));
            if (!blockedByUnit && !blockedByBomb) {
              stopIndex = i;
              break;
            }
          }
          const destPos = stopIndex >= 0 ? line[stopIndex] : caster.pos;
          const endOfLine = line.length > 0 ? line[line.length - 1] : destPos;
          const sharkInGlyph = tideMarkersRef.current.some(
            (m) => m.kind === 'anchor' && (!caster.ownerId || m.ownerId === caster.ownerId) && manhattan(caster.pos, m.pos) <= (m.radius ?? 3)
          );
          const rushBase = Math.round((spell.baseDamage ?? 74) * (sharkInGlyph ? 1.2 : 1));
          // Hit EVERYTHING it crosses: every alive enemy along the entire line + bombs!
          const hitEnemies = localUnits.filter(
            (u) => u.alive && u.team === 'enemy' && line.some((pt) => pt.x === u.pos.x && pt.y === u.pos.y)
          );
          const hitBombs = bombsRef.current.filter((bm) =>
            line.some((pt) => pt.x === bm.pos.x && pt.y === bm.pos.y)
          );
          if (hitBombs.length > 0) {
            const remainingBombs = bombsRef.current.filter(
              (bm) => !hitBombs.some((hb) => hb.id === bm.id)
            );
            bombsRef.current = remainingBombs;
            setBombs(remainingBombs);
            hitBombs.forEach((bm) => spawnPopup(bm.pos, '¡ARRASADA!', 'damage'));
          }
          const dmgMap = new Map<string, number>();
          hitEnemies.forEach((en) => {
            const calc = computeDamage({
              baseDamage: rushBase,
              attacker: caster,
              defender: en,
              element: 'water',
              distance: manhattan(caster.pos, en.pos),
            });
            dmgMap.set(en.id, calc.amount);
          });
          localUnits = localUnits.map((u) => {
            if (u.id === caster.id) {
              return { ...u, pos: { ...destPos }, facing: dir.x >= 0 ? 'right' : 'left' };
            }
            const dmg = dmgMap.get(u.id);
            if (dmg !== undefined) {
              const sAbs = Math.min(u.shield, dmg);
              const nHp = Math.max(0, u.hp - (dmg - sAbs));
              return { ...u, hp: nHp, shield: u.shield - sAbs, alive: nHp > 0 };
            }
            return u;
          });
          setUnits(localUnits);
          sfx.water();
          triggerHeavyShake();
          spawnVfx('shark_fin_rush', 'water', caster.pos, endOfLine, line.length > 0 ? line : [destPos]);
          hitEnemies.forEach((en) => {
            const dmg = dmgMap.get(en.id) ?? 0;
            spawnVfx('shark_bite', 'water', caster.pos, en.pos);
            spawnPopup(en.pos, `SURCO -${dmg}${sharkInGlyph ? ' (+20%)' : ''}`, 'crit');
          });
          if (hitEnemies.length === 0 && hitBombs.length === 0) {
            spawnPopup(destPos, '¡BAJO EL AGUA!', 'portal');
          }
          addLog(
            `${caster.name} se sumerge y arrasa todo a su paso con Surco Submarino (${hitEnemies.length} enemigo(s)${hitBombs.length > 0 ? ` y ${hitBombs.length} bomba(s)` : ''}${sharkInGlyph ? ' · +20% Glifo' : ''}).`,
            'player',
            'water'
          );
          await sleep(340);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }

        if (spell.sharkBite) {
          const target = localUnits.find(
            (u) => u.alive && u.team === 'enemy' && u.pos.x === finalPos.x && u.pos.y === finalPos.y
          );
          if (!target) {
            setPhase('player_turn');
            return;
          }
          const sharkInGlyph = tideMarkersRef.current.some(
            (m) => m.kind === 'anchor' && (!caster.ownerId || m.ownerId === caster.ownerId) && manhattan(caster.pos, m.pos) <= (m.radius ?? 3)
          );
          const calc = computeDamage({
            baseDamage: Math.round((spell.baseDamage ?? 46) * (sharkInGlyph ? 1.2 : 1)),
            attacker: caster,
            defender: target,
            element: 'water',
            distance: manhattan(caster.pos, target.pos),
          });
          const sAbs = Math.min(target.shield, calc.amount);
          const nHp = Math.max(0, target.hp - (calc.amount - sAbs));
          localUnits = localUnits.map((u) => {
            if (u.id === caster.id) return { ...u, facing: target.pos.x >= caster.pos.x ? 'right' : 'left' };
            if (u.id === target.id) {
              return {
                ...u,
                hp: nHp,
                shield: target.shield - sAbs,
                alive: nHp > 0,
                statuses: nHp > 0 ? [...u.statuses, { type: 'root' as const, turns: 1, value: 1 }] : [],
              };
            }
            return u;
          });
          setUnits(localUnits);
          sfx.water();
          triggerShake();
          spawnVfx('shark_bite', 'water', caster.pos, target.pos);
          spawnPopup(target.pos, `MORDISCO -${calc.amount}${sharkInGlyph ? ' (+20%)' : ''} · -1 PM`, 'damage');
          addLog(`${caster.name} desgarra a ${target.name} con Mordisco Feroz (-${calc.amount} y -1 PM${sharkInGlyph ? ' · +20% Glifo' : ''}).`, 'player', 'water');
          await sleep(240);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }
      }

      // 3j-kraken. Tentáculo de Kraken: Chorro de Tinta & Azote Abisal
      if (spell.tentacleInkBlast || spell.tentacleWhip) {
        const tentInGlyph = tideMarkersRef.current.some(
          (m) => m.kind === 'anchor' && (!caster.ownerId || m.ownerId === caster.ownerId) && manhattan(caster.pos, m.pos) <= (m.radius ?? 3)
        );
        if (spell.tentacleInkBlast) {
          const rad = tentInGlyph ? 2 : 1;
          const areaTiles = getAoeTiles(finalPos, tentInGlyph ? 'diamond2' : 'diamond1');
          const base = Math.round((spell.baseDamage ?? 44) * (tentInGlyph ? 1.2 : 1));
          const hitEnemies = localUnits.filter((u) => u.alive && u.team === 'enemy' && manhattan(u.pos, finalPos) <= rad);
          hitEnemies.forEach((en) => {
            const calc = computeDamage({ baseDamage: base, attacker: caster, defender: en, element: 'water', distance: manhattan(caster.pos, en.pos) });
            const pr = tentInGlyph
              ? resolvePushPull(finalPos, en, -1, localUnits, activeObstaclesRef.current, bombsRef.current, spartanWallsRef.current)
              : null;
            const sAbs = Math.min(en.shield, calc.amount);
            const nHp = Math.max(0, en.hp - (calc.amount - sAbs));
            const nextSt = nHp > 0
              ? [
                  ...en.statuses,
                  { type: 'root' as const, turns: 2, value: 2 },
                  ...(tentInGlyph ? [{ type: 'pa_loss' as const, turns: 1, value: 1 }] : []),
                ]
              : [];
            localUnits = localUnits.map((u) =>
              u.id === en.id
                ? { ...u, pos: pr ? pr.finalPos : u.pos, hp: nHp, shield: en.shield - sAbs, alive: nHp > 0, statuses: nextSt }
                : u
            );
            spawnPopup(
              pr ? pr.finalPos : en.pos,
              tentInGlyph ? `TINTA -${calc.amount} · -1 PA -2 PM` : `TINTA -${calc.amount} · -2 PM`,
              tentInGlyph ? 'crit' : 'damage'
            );
          });
          setUnits(localUnits);
          sfx.water();
          triggerHeavyShake();
          spawnVfx('ink_blast', 'water', caster.pos, finalPos, areaTiles);
          addLog(
            `${caster.name} lanza Chorro de Tinta sobre ${hitEnemies.length} enemigo(s) (-2 PM${tentInGlyph ? ', ¡GLIFO: radio 2, +20% daño, -1 PA y atrae!' : ''}).`,
            'player',
            'water'
          );
          await sleep(300);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }

        if (spell.tentacleWhip) {
          const target = localUnits.find((u) => u.alive && u.team === 'enemy' && u.pos.x === finalPos.x && u.pos.y === finalPos.y);
          if (!target) { setPhase('player_turn'); return; }
          const base = Math.round((spell.baseDamage ?? 54) * (tentInGlyph ? 1.2 : 1));
          const calc = computeDamage({ baseDamage: base, attacker: caster, defender: target, element: 'water', distance: manhattan(caster.pos, target.pos) });
          const pullDist = tentInGlyph ? -2 : -1;
          const pr = resolvePushPull(caster.pos, target, pullDist, localUnits, activeObstaclesRef.current, bombsRef.current, spartanWallsRef.current);
          const sAbs = Math.min(target.shield, calc.amount);
          const nHp = Math.max(0, target.hp - (calc.amount - sAbs));
          localUnits = localUnits.map((u) =>
            u.id === target.id ? { ...u, pos: pr.finalPos, hp: nHp, shield: target.shield - sAbs, alive: nHp > 0 } : u
          );
          setUnits(localUnits);
          sfx.water();
          triggerShake();
          spawnVfx('ink_blast', 'water', caster.pos, target.pos, [target.pos]);
          spawnPopup(pr.finalPos, `AZOTE -${calc.amount}${tentInGlyph ? ' (+20% · ATRAE 2)' : ''}`, tentInGlyph ? 'crit' : 'damage');
          addLog(`${caster.name} golpea a ${target.name} con Azote Abisal (-${calc.amount}${tentInGlyph ? ' · +20% Glifo y atrae 2' : ''}).`, 'player', 'water');
          await sleep(260);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }
      }

      // 3j-ship. Barco de Guerra: Anclaje de Arrastre (6 casillas), Cañonazo & Descarga del Coloso (5 PA, autodestruye!)
      if (spell.shipPull6 || spell.shipCannonShot || spell.shipGiantSelfDestruct) {
        const shipInGlyph = tideMarkersRef.current.some(
          (m) => m.kind === 'anchor' && (!caster.ownerId || m.ownerId === caster.ownerId) && manhattan(caster.pos, m.pos) <= (m.radius ?? 3)
        );
        if (spell.shipPull6) {
          const target = unitAt(finalPos, localUnits);
          if (!target) { setPhase('player_turn'); return; }
          const pullRes = resolvePushPull(caster.pos, target, -6, localUnits, activeObstaclesRef.current, bombsRef.current, spartanWallsRef.current);
          if (target.team === 'enemy') {
            const dmg = computeDamage({
              baseDamage: Math.round(36 * (shipInGlyph ? 1.2 : 1)),
              attacker: caster,
              defender: target,
              element: 'earth',
              distance: manhattan(caster.pos, target.pos),
            }).amount;
            const sAbs = Math.min(target.shield, dmg);
            const nHp = Math.max(0, target.hp - (dmg - sAbs));
            localUnits = localUnits.map((u) =>
              u.id === target.id
                ? {
                    ...u,
                    pos: pullRes.finalPos,
                    hp: nHp,
                    shield: target.shield - sAbs,
                    alive: nHp > 0,
                    statuses: nHp > 0 ? [...u.statuses, { type: 'root' as const, turns: 1, value: 1 }] : [],
                  }
                : u
            );
            spawnPopup(pullRes.finalPos, `ARRASTRA 6 · -${dmg}`, 'crit');
            addLog(`${caster.name} atrae a ${target.name} hasta 6 casillas con Anclaje de Arrastre (-${dmg} y -1 PM).`, 'player', 'earth');
          } else {
            const allyShield = Math.round(target.maxHp * 0.15);
            localUnits = localUnits.map((u) =>
              u.id === target.id ? { ...u, pos: pullRes.finalPos, shield: u.shield + allyShield } : u
            );
            spawnPopup(pullRes.finalPos, `ARRASTRA 6 · +${allyShield} ESC`, 'shield');
            addLog(`${caster.name} acerca a su aliado ${target.name} hasta 6 casillas y le da +${allyShield} escudo.`, 'player', 'water');
          }
          setUnits(localUnits);
          sfx.earth();
          triggerShake();
          spawnVfx('harpoon_shot', 'earth', caster.pos, target.pos);
          await sleep(280);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }

        if (spell.shipCannonShot) {
          const target = localUnits.find((u) => u.alive && u.team === 'enemy' && u.pos.x === finalPos.x && u.pos.y === finalPos.y);
          if (!target) { setPhase('player_turn'); return; }
          const calc = computeDamage({
            baseDamage: Math.round((spell.baseDamage ?? 56) * (shipInGlyph ? 1.2 : 1)),
            attacker: caster,
            defender: target,
            element: 'fire',
            distance: manhattan(caster.pos, target.pos),
          });
          const sAbs = Math.min(target.shield, calc.amount);
          const nHp = Math.max(0, target.hp - (calc.amount - sAbs));
          localUnits = localUnits.map((u) =>
            u.id === target.id ? { ...u, hp: nHp, shield: target.shield - sAbs, alive: nHp > 0 } : u
          );
          setUnits(localUnits);
          sfx.fire();
          triggerShake();
          spawnVfx('cannon_rain', 'fire', caster.pos, target.pos, [target.pos]);
          spawnPopup(target.pos, `CAÑONAZO -${calc.amount}${shipInGlyph ? ' (+20%)' : ''}`, 'damage');
          addLog(`${caster.name} dispara un Cañonazo a ${target.name} (-${calc.amount}${shipInGlyph ? ' · +20% Glifo' : ''}).`, 'player', 'fire');
          await sleep(260);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          setPhase('player_turn');
          return;
        }

        if (spell.shipGiantSelfDestruct) {
          const areaTiles = getAoeTiles(finalPos, 'diamond3');
          const base = Math.round((spell.baseDamage ?? 145) * (shipInGlyph ? 1.2 : 1));
          const hitEnemies = localUnits.filter((u) => u.alive && u.team === 'enemy' && manhattan(u.pos, finalPos) <= 3);
          hitEnemies.forEach((en) => {
            const calc = computeDamage({ baseDamage: base, attacker: caster, defender: en, element: 'fire', distance: manhattan(caster.pos, en.pos) });
            const pr = resolvePushPull(finalPos, en, 2, localUnits, activeObstaclesRef.current, bombsRef.current, spartanWallsRef.current);
            const sAbs = Math.min(en.shield, calc.amount);
            const nHp = Math.max(0, en.hp - (calc.amount - sAbs));
            localUnits = localUnits.map((u) =>
              u.id === en.id ? { ...u, pos: pr.finalPos, hp: nHp, shield: en.shield - sAbs, alive: nHp > 0 } : u
            );
            spawnPopup(pr.finalPos, `¡COLOSO! -${calc.amount}`, 'crit');
          });
          // Destroy the Ship after firing its giant cannonball!
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, hp: 0, pa: 0, alive: false } : u
          );
          setUnits(localUnits);
          sfx.fire();
          triggerHeavyShake();
          spawnVfx('giant_cannon_blast', 'fire', caster.pos, finalPos, areaTiles);
          spawnPopup(caster.pos, '¡BARCO DESTRUIDO!', 'collision');
          addLog(
            `¡${caster.name} gasta sus 5 PA, SE DESTRUYE y dispara una BALA DE CAÑÓN GIGANTE en radio 3 sobre ${hitEnemies.length} enemigo(s)${shipInGlyph ? ' (+20% Glifo)' : ''}!`,
            'player',
            'fire'
          );
          await sleep(420);
          const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
          if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
          advanceTurnRef.current();
          return;
        }
      }

      // 3j-bis. Morwen: Coraza de Raíces (4 PA) — transforms a planted mushroom into playable kamikaze Hongo Maldito!
      if (spell.sporeTransformAction) {
        const targetMush = localUnits.find(
          (u) => u.alive && u.isSporeMushroom && u.ownerId === caster.id && u.pos.x === finalPos.x && u.pos.y === finalPos.y
        );
        if (!targetMush) {
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, pa: u.pa + spell.paCost } : u
          );
          setUnits(localUnits);
          spawnPopup(finalPos, '¡ELIGE UN HONGO!', 'status');
          addLog('Coraza de Raíces debe lanzarse sobre un Hongo Maldito tuyo plantado en el mapa.', 'player', 'earth');
          await sleep(180);
          setPhase('player_turn');
          return;
        }
        const cursedId = nextId('maldito');
        const shieldGain = Math.round(caster.maxHp * 0.2);
        const cursedHp = CURSED_SHROOM_DEF.baseHp + caster.level * CURSED_SHROOM_DEF.hpPerLevel;
        const cursedShroom: Unit = {
          id: cursedId,
          name: CURSED_SHROOM_DEF.name,
          title: CURSED_SHROOM_DEF.title,
          team: 'player',
          archetype: 'cursed_kamikaze_shroom',
          isSummon: true,
          isSporeMushroom: false,
          ownerId: caster.id,
          element: 'fire',
          pos: { ...targetMush.pos },
          facing: targetMush.pos.x >= caster.pos.x ? 'right' : 'left',
          hp: cursedHp,
          maxHp: cursedHp,
          shield: 0,
          pa: CURSED_SHROOM_DEF.basePa,
          maxPa: CURSED_SHROOM_DEF.basePa,
          pm: CURSED_SHROOM_DEF.basePm,
          maxPm: CURSED_SHROOM_DEF.basePm,
          atk: CURSED_SHROOM_DEF.baseAtk + caster.level * CURSED_SHROOM_DEF.atkPerLevel,
          level: caster.level,
          fungalGrowth: 0,
          portrait: CURSED_SHROOM_DEF.portrait,
          statuses: [],
          cooldowns: {},
          alive: true,
        };
        const prevOrder = [...turnOrderRef.current].filter((id) => id !== targetMush.id);
        const casterIdxInOrder = prevOrder.indexOf(caster.id);
        const nextOrder = [...prevOrder];
        if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, cursedId);
        else nextOrder.push(cursedId);

        localUnits = localUnits
          .filter((u) => u.id !== targetMush.id)
          .map((u) => (u.id === caster.id ? { ...u, shield: u.shield + shieldGain } : u));
        localUnits.push(cursedShroom);

        setUnits(localUnits);
        setTurnOrder(nextOrder);
        sfx.portalWarp();
        sfx.shield();
        triggerHeavyShake();
        spawnVfx('aura_shield_dome', 'earth', caster.pos, caster.pos);
        spawnVfx('spore_cloud', 'fire', targetMush.pos, targetMush.pos, getAoeTiles(targetMush.pos, 'diamond2'));
        spawnPopup(caster.pos, `+${shieldGain} ESC.`, 'shield');
        spawnPopup(targetMush.pos, '¡HONGO MALDITO!', 'crit');
        addLog(
          `¡${caster.name} transforma un hongo en Hongo Maldito Devorador (${cursedHp} PV · 6 PA · 4 PM) y gana +${shieldGain} de escudo! Come otros hongos para multiplicar su explosión kamikaze.`,
          'player',
          'fire'
        );
        await sleep(300);
        setPhase('player_turn');
        return;
      }

      // 3j-ter. Hongo Maldito Devorador: Impacto Explosivo (massive damage scaled by eaten mushrooms, then EXPLODES & DIES!)
      if (spell.cursedKamikazeHitAction) {
        const growth = caster.fungalGrowth ?? 0;
        const blastDmg = 150 + growth * 100;
        const poisonVal = 24 + growth * 15;
        const blastTiles = getAoeTiles(finalPos, 'diamond2');
        const hitEnemies = localUnits.filter(
          (u) => u.alive && u.team === 'enemy' && manhattan(u.pos, finalPos) <= 2
        );
        const hitIds = new Set(hitEnemies.map((e) => e.id));
        spawnVfx('solar_flare', 'fire', caster.pos, finalPos, blastTiles);
        spawnVfx('spore_cloud', 'fire', finalPos, finalPos, blastTiles);
        spawnVfx('explosion', 'fire', caster.pos, finalPos);
        sfx.fire();
        sfx.dimensionalTornado();
        triggerHeavyShake();
        localUnits = localUnits.map((u) => {
          if (u.id === caster.id) {
            return { ...u, hp: 0, alive: false, fungalGrowth: 0 };
          }
          if (!hitIds.has(u.id)) return u;
          const sAbs = Math.min(u.shield, blastDmg);
          const hDmg = blastDmg - sAbs;
          const nHp = Math.max(0, u.hp - hDmg);
          const filtered = u.statuses.filter((s) => s.type !== 'poison');
          return {
            ...u,
            hp: nHp,
            shield: u.shield - sAbs,
            alive: nHp > 0,
            statuses: [...filtered, { type: 'poison', turns: 3, value: poisonVal }],
          };
        });
        setUnits(localUnits);
        spawnPopup(caster.pos, '¡EXPLOTA Y MUERE!', 'crit');
        hitEnemies.forEach((en) => {
          spawnPopup(en.pos, `-${blastDmg} · VEN ${poisonVal}/t`, 'crit');
        });
        addLog(
          `¡El Hongo Maldito (+${growth} devorados) golpea y EXPLOTA infligiendo ${blastDmg} de daño y Veneno (${poisonVal}/t, 3t) a ${hitEnemies.length} enemigo(s), y muere en el estallido!`,
          'player',
          'fire'
        );
        await sleep(380);
        const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
        if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
        advanceTurnRef.current();
        return;
      }

      // 3j2. Morwen: Hongo Ancestral (5 PA, immobile giant mushroom with its own turn!)
      if (spell.sporeSummonGiantAction) {
        const giantId = nextId('ancestral');
        const prevOrder = [...turnOrderRef.current].filter((id) => {
          const u = localUnits.find((x) => x.id === id);
          return !(u && u.isSummon && u.isGiantMushroom && u.ownerId === caster.id);
        });
        localUnits = localUnits.filter(
          (u) => !(u.isSummon && u.isGiantMushroom && u.ownerId === caster.id)
        );
        const giantHp = GIANT_MUSHROOM_DEF.baseHp + caster.level * GIANT_MUSHROOM_DEF.hpPerLevel;
        const giantShroom: Unit = {
          id: giantId,
          name: GIANT_MUSHROOM_DEF.name,
          title: GIANT_MUSHROOM_DEF.title,
          team: 'player',
          archetype: 'giant_mushroom',
          isSummon: true,
          isGiantMushroom: true,
          ownerId: caster.id,
          element: 'earth',
          pos: { ...finalPos },
          facing: 'right',
          hp: giantHp,
          maxHp: giantHp,
          shield: 0,
          pa: GIANT_MUSHROOM_DEF.basePa,
          maxPa: GIANT_MUSHROOM_DEF.basePa,
          pm: 0,
          maxPm: 0,
          atk: 0,
          level: caster.level,
          portrait: GIANT_MUSHROOM_DEF.portrait,
          statuses: [],
          cooldowns: {},
          alive: true,
        };
        localUnits.push(giantShroom);
        const casterIdxInOrder = prevOrder.indexOf(caster.id);
        const nextOrder = [...prevOrder];
        if (casterIdxInOrder >= 0) nextOrder.splice(casterIdxInOrder + 1, 0, giantId);
        else nextOrder.push(giantId);
        setUnits(localUnits);
        setTurnOrder(nextOrder);
        sfx.earth();
        triggerHeavyShake();
        spawnVfx('spore_cloud', 'earth', finalPos, finalPos, getAoeTiles(finalPos, 'diamond2'));
        spawnPopup(finalPos, '¡HONGO ANCESTRAL!', 'portal');
        addLog(
          `¡${caster.name} invoca un Hongo Ancestral gigante (${giantHp} PV · 5 PA · 0 PM)! Usa Revivir Alma en su turno.`,
          'player',
          'earth'
        );
        await sleep(280);
        setPhase('player_turn');
        return;
      }

      // 3j3. Hongo Ancestral: Revivir Alma (5 PA, sacrifices itself to transform into the last dead enemy OR ally!)
      if (spell.giantReviveLastDeadAction) {
        const deadSnap = lastDeadUnitRef.current;
        if (!deadSnap) {
          // Refund PA so player doesn't waste the turn
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, pa: u.pa + spell.paCost } : u
          );
          setUnits(localUnits);
          spawnPopup(caster.pos, '¡NADIE HA MUERTO AÚN!', 'status');
          addLog('El Hongo Ancestral aún no siente ningún alma caída para revivir.', 'player', 'air');
          await sleep(200);
          setPhase('player_turn');
          return;
        }
        const isHeroSnap = deadSnap.team === 'player' && !deadSnap.isSummon;
        const revivedUnit: Unit = {
          ...deadSnap,
          id: caster.id,
          team: 'player',
          pos: { ...caster.pos },
          facing: caster.facing,
          hp: deadSnap.maxHp,
          shield: 0,
          pa: deadSnap.maxPa,
          maxPa: deadSnap.maxPa,
          pm: deadSnap.maxPm,
          maxPm: deadSnap.maxPm,
          alive: true,
          isSummon: false,
          isGiantMushroom: false,
          isRevivedUnit: true,
          ownerId: caster.ownerId,
          revivedSourceHeroId: isHeroSnap ? deadSnap.id : undefined,
          statuses: [],
          cooldowns: {},
          castsThisTurn: 0,
          spellCastsThisTurn: {},
          hitsByTarget: {},
        };
        localUnits = localUnits.map((u) => (u.id === caster.id ? revivedUnit : u));
        setUnits(localUnits);
        sfx.portalWarp();
        triggerHeavyShake();
        spawnVfx('portal_burst', 'air', caster.pos, caster.pos);
        spawnVfx('spore_cloud', 'water', caster.pos, caster.pos, getAoeTiles(caster.pos, 'diamond2'));
        spawnPopup(caster.pos, `¡REVIVE: ${deadSnap.name.toUpperCase()}!`, 'portal');
        addLog(
          `¡El Hongo Ancestral se sacrifica y se transforma en ${deadSnap.name} (${deadSnap.maxHp} PV · ${deadSnap.maxPa} PA · ${deadSnap.maxPm} PM · ATK ${deadSnap.atk + (deadSnap.equipBonusAtk ?? 0)}) en tu bando!`,
          'player',
          'air'
        );
        await sleep(320);
        setPhase('player_turn');
        return;
      }

      // 3j4. Hongo Ancestral: Sacrificio Vital (dies, releasing 50% of current HP in diamond3: heals allies / damages enemies)
      if (spell.giantVitalSacrificeAction) {
        const halfHp = Math.max(1, Math.round(caster.hp * 0.5));
        const blastTiles = getAoeTiles(caster.pos, 'diamond3');
        let healedCount = 0;
        let damagedCount = 0;
        const popupsToSpawn: Array<{ pos: GridPos; text: string; tone: FloatingPopup['kind'] }> = [];
        localUnits = localUnits.map((u) => {
          if (u.id === caster.id) {
            return { ...u, hp: 0, alive: false };
          }
          if (!u.alive || u.isSporeMushroom) return u;
          if (manhattan(u.pos, caster.pos) > 3) return u;
          if (u.team === 'player') {
            const nextHp = Math.min(u.maxHp, u.hp + halfHp);
            const actualHeal = nextHp - u.hp;
            healedCount += 1;
            popupsToSpawn.push({ pos: u.pos, text: `+${actualHeal} PV`, tone: 'heal' });
            return { ...u, hp: nextHp };
          }
          const sAbs = Math.min(u.shield, halfHp);
          const hDmg = halfHp - sAbs;
          const nHp = Math.max(0, u.hp - hDmg);
          damagedCount += 1;
          popupsToSpawn.push({ pos: u.pos, text: `-${halfHp}`, tone: 'crit' });
          return { ...u, hp: nHp, shield: u.shield - sAbs, alive: nHp > 0 };
        });
        setUnits(localUnits);
        sfx.heal();
        triggerHeavyShake();
        spawnVfx('spore_cloud', 'earth', caster.pos, caster.pos, blastTiles);
        spawnVfx('explosion', 'earth', caster.pos, caster.pos);
        spawnPopup(caster.pos, `¡SACRIFICIO (${halfHp} PV)!`, 'portal');
        popupsToSpawn.forEach((p) => spawnPopup(p.pos, p.text, p.tone));
        addLog(
          `¡El Hongo Ancestral se sacrifica y libera ${halfHp} PV en radio 3: cura a ${healedCount} aliado(s) e inflige ${halfHp} daño a ${damagedCount} enemigo(s)!`,
          'player',
          'earth'
        );
        await sleep(340);
        const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
        if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
        advanceTurnRef.current();
        return;
      }

      // 3k. Hongo Viviente: Devorar Hongos (eats ALL other mushrooms, grows bigger, heals +15% each, boosts burst!)
      if (spell.mushroomDevourAction) {
        const mushOwner = caster.ownerId ?? caster.id;
        const otherMush = localUnits.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === mushOwner);
        if (otherMush.length === 0) {
          spawnPopup(caster.pos, '¡NO HAY MÁS HONGOS!', 'status');
          addLog('No hay otros Hongos Malditos en el mapa para devorar.', 'player', 'earth');
          await sleep(180);
          setPhase('player_turn');
          return;
        }
        const eatenCount = otherMush.length;
        const eatenIds = new Set(otherMush.map((m) => m.id));
        const nextGrowth = (caster.fungalGrowth ?? 0) + eatenCount;
        const healGain = Math.round(caster.maxHp * 0.15 * eatenCount);
        spawnVfx(
          'spore_contagion',
          'earth',
          caster.pos,
          caster.pos,
          otherMush.map((m) => m.pos)
        );
        localUnits = localUnits
          .filter((u) => !eatenIds.has(u.id))
          .map((u) =>
            u.id === caster.id
              ? {
                  ...u,
                  hp: Math.min(u.maxHp, u.hp + healGain),
                  fungalGrowth: nextGrowth,
                  sporeFormTurns: Math.max(u.sporeFormTurns ?? 1, 2),
                }
              : u
          );
        setUnits(localUnits);
        sfx.heal();
        triggerHeavyShake();
        spawnPopup(caster.pos, `¡CRECE +${eatenCount}! +${healGain} PV`, 'crit');
        addLog(
          `¡${caster.name} devora ${eatenCount} Hongo(s) Maldito(s)! Crece (+${nextGrowth} total), recupera +${healGain} PV y potencia el estallido y veneno.`,
          'player',
          'earth'
        );
        await sleep(260);
        setPhase('player_turn');
        return;
      }

      // 3l. Hongo Viviente: Estallar Esporas (massive diamond3 poison burst scaled by fungalGrowth!)
      if (spell.mushroomBurstAction) {
        const growth = caster.fungalGrowth ?? 0;
        const blastDmg = 65 + growth * 40;
        const poisonVal = 20 + growth * 14;
        const blastTiles = getAoeTiles(caster.pos, 'diamond3');
        spawnVfx('spore_cloud', 'fire', caster.pos, caster.pos, blastTiles);
        spawnVfx('explosion', 'fire', caster.pos, caster.pos);
        const hitEnemies = localUnits.filter(
          (u) => u.alive && u.team === 'enemy' && manhattan(u.pos, caster.pos) <= 3
        );
        const hitIds = new Set(hitEnemies.map((e) => e.id));
        const isLivingSummon = caster.archetype === 'spore_living_shroom';
        localUnits = localUnits.map((u) => {
          if (u.id === caster.id) {
            return { ...u, sporeFormTurns: 0, fungalGrowth: 0, alive: isLivingSummon ? false : u.alive };
          }
          if (!hitIds.has(u.id)) return u;
          const sAbs = Math.min(u.shield, blastDmg);
          const hDmg = blastDmg - sAbs;
          const nHp = Math.max(0, u.hp - hDmg);
          const filtered = u.statuses.filter((s) => s.type !== 'poison');
          return {
            ...u,
            hp: nHp,
            shield: u.shield - sAbs,
            alive: nHp > 0,
            statuses: nHp > 0 ? [...filtered, { type: 'poison', turns: 3, value: poisonVal }] : filtered,
          };
        });
        setUnits(localUnits);
        sfx.fire();
        triggerHeavyShake();
        spawnPopup(caster.pos, `¡ESTALLIDO +${growth}!`, 'crit');
        hitEnemies.forEach((en) => spawnPopup(en.pos, `-${blastDmg} · VEN ${poisonVal}/t`, 'crit'));
        addLog(
          `¡${caster.name} estalla (+${growth}): ${blastDmg} daño y veneno ${poisonVal}/t (3t) en ${hitEnemies.length} enemigo(s)!`,
          'player',
          'fire'
        );
        await sleep(340);
        const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
        if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
        if (isLivingSummon) {
          advanceTurnRef.current();
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 3m. Forma Hongo: Replantar Lluvia (leaves a fresh mushroom, activates Lluvia de Esporas diamond2 + spawns 2 mushrooms, reverts Morwen)
      if (spell.mushroomReplantRainAction) {
        const rainCenter = { ...finalPos };
        const rainTiles = getAoeTiles(rainCenter, 'diamond2');
        spawnVfx('spore_rain', 'air', rainCenter, rainCenter, rainTiles);
        const dmgVal = 26;
        const hitEnemies = localUnits.filter(
          (u) => u.alive && u.team === 'enemy' && manhattan(u.pos, rainCenter) <= 2
        );
        const hitIds = new Set(hitEnemies.map((e) => e.id));
        localUnits = localUnits.map((u) => {
          if (u.id === caster.id) {
            return { ...u, sporeFormTurns: 0, fungalGrowth: 0 };
          }
          if (!hitIds.has(u.id)) return u;
          const sAbs = Math.min(u.shield, dmgVal);
          const hDmg = dmgVal - sAbs;
          const nHp = Math.max(0, u.hp - hDmg);
          const filtered = u.statuses.filter((s) => s.type !== 'poison');
          return {
            ...u,
            hp: nHp,
            shield: u.shield - sAbs,
            alive: nHp > 0,
            statuses: nHp > 0 ? [...filtered, { type: 'poison', turns: 2, value: 12 }] : filtered,
          };
        });
        const freeRainTiles = rainTiles.filter(
          (t) =>
            !obstacles.some((o) => o.x === t.x && o.y === t.y) &&
            !unitAt(t, localUnits)
        );
        const toSpawn = freeRainTiles.slice(0, 2);
        if (toSpawn.length > 0) {
          const mushOwner = caster.ownerId ?? caster.id;
          const existingMush = localUnits.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === mushOwner);
          const mushHp = Math.max(85, Math.round(caster.maxHp * 0.4));
          const created = toSpawn.map((pos) => ({
            id: nextId('mush'),
            name: 'Hongo Maldito',
            title: 'Esporas · Veneno r1',
            team: 'player' as const,
            archetype: 'spore_mushroom' as const,
            isSummon: true,
            isSporeMushroom: true,
            ownerId: mushOwner,
            element: 'earth' as const,
            pos: { ...pos },
            facing: 'right' as const,
            hp: mushHp,
            maxHp: mushHp,
            shield: 0,
            pa: 0,
            maxPa: 0,
            pm: 0,
            maxPm: 0,
            atk: 0,
            level: caster.level,
            portrait: GAME_ASSETS.sporeNecromancerPortrait,
            statuses: [],
            cooldowns: {},
            alive: true,
          }));
          const combined = [...existingMush, ...created];
          const keepIds = new Set(combined.slice(-15).map((m) => m.id));
          localUnits = [
            ...localUnits.filter((u) => !(u.isSporeMushroom && u.ownerId === mushOwner)),
            ...combined.filter((m) => keepIds.has(m.id)),
          ];
          created.forEach((m) => spawnPopup(m.pos, '¡HONGO BROTA!', 'portal'));
        }
        setUnits(localUnits);
        sfx.water();
        triggerShake();
        hitEnemies.forEach((en) => spawnPopup(en.pos, `-${dmgVal} · VEN 12/t`, 'status'));
        addLog(
          `¡${caster.name} se replanta y desata Lluvia de Esporas (radio 2): ${hitEnemies.length} enemigo(s) envenenados y brotan ${toSpawn.length} hongo(s)!`,
          'player',
          'air'
        );
        await sleep(320);
        const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (out === 'stage_clear') { sfx.victory(); setPhase('stage_clear'); return; }
        if (out === 'victory') { sfx.victory(); applyVictoryRewards(dungeon); setPhase('victory'); return; }
        setPhase('player_turn');
        return;
      }

      // 4. Shield gain for caster (flat or % of max HP) + optional cardinal knockback (Leonidas's Guardia de Escudo)
      if (spell.shieldGain || spell.shieldSelfPercent) {
        const gain = spell.shieldSelfPercent
          ? Math.max(1, Math.round(caster.maxHp * spell.shieldSelfPercent))
          : (spell.shieldGain ?? 0);
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, shield: u.shield + gain } : u
        );
        if (spell.id === 'guardia_escudo') {
          sfx.spartanGuard();
          spawnVfx('spartan_guard', 'earth', caster.pos, caster.pos);
          triggerHeavyShake();
        } else if (spell.id === 'grito_esparta') {
          sfx.spartanGuard();
          spawnVfx('spartan_war_cry', 'fire', caster.pos, caster.pos);
          triggerHeavyShake();
        } else if (spell.id === 'aullido_manada') {
          sfx.beastRoarLeap();
          spawnVfx('wolf_howl', 'air', caster.pos, caster.pos);
          triggerShake();
        } else if (
          spell.id === 'coraza_hollin' ||
          spell.id === 'estasis_crono' ||
          spell.id === 'infusion_arcana' ||
          spell.id === 'velo_escarlata' ||
          spell.id === 'pacto_ritmo' ||
          spell.id === 'ginga_esquiva' ||
          spell.id === 'escudo_prisma' ||
          spell.id === 'respiro_viento' ||
          spell.id === 'morwen_coraza'
        ) {
          sfx.shield();
          spawnVfx('aura_shield_dome', spell.element, caster.pos, caster.pos);
        } else {
          sfx.shield();
          spawnVfx('shield', 'water', caster.pos, caster.pos);
        }
        spawnPopup(caster.pos, `+${gain} Escudo`, 'shield');
        if (spell.shieldSelfPercent) {
          addLog(
            `${caster.name} gana +${gain} de escudo (${Math.round(spell.shieldSelfPercent * 100)}% de su vida máxima).`,
            'player',
            'earth'
          );
        }
      }

      if (!spell.teleport && spell.targetMode === 'self') {
        if (spell.healSelfPercent) {
          const selfCaster = localUnits.find((u) => u.id === caster.id);
          if (selfCaster && selfCaster.alive) {
            const healAmt = Math.max(1, Math.round(selfCaster.maxHp * spell.healSelfPercent));
            const nextHp = Math.min(selfCaster.maxHp, selfCaster.hp + healAmt);
            const actualHeal = nextHp - selfCaster.hp;
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, hp: nextHp } : u
            );
            sfx.heal();
            spawnVfx('heal', 'water', caster.pos, caster.pos);
            spawnPopup(caster.pos, `+${actualHeal > 0 ? actualHeal : healAmt} PV`, 'heal');
            addLog(`${caster.name} se cura +${healAmt} PV (${Math.round(spell.healSelfPercent * 100)}%) con ${spell.name}.`, 'player', 'water');
          }
        }
        if (spell.applyStatus) {
          const st = spell.applyStatus;
          localUnits = localUnits.map((u) =>
            u.id === caster.id
              ? {
                  ...u,
                  statuses: [...u.statuses.filter((s) => s.type !== st.type), { ...st }],
                }
              : u
          );
          if (!spell.shieldGain && !spell.shieldSelfPercent) {
            if (spell.id === 'grito_esparta') {
              sfx.spartanGuard();
              spawnVfx('spartan_war_cry', 'fire', caster.pos, caster.pos);
              triggerHeavyShake();
            } else if (spell.id === 'aullido_manada') {
              sfx.beastRoarLeap();
              spawnVfx('wolf_howl', 'air', caster.pos, caster.pos);
              triggerShake();
            } else {
              spawnVfx('aura_shield_dome', spell.element, caster.pos, caster.pos);
            }
          }
          spawnPopup(caster.pos, `${st.type === 'fury' ? `FURIA +${st.value}%` : st.type.toUpperCase()}`, 'crit');
          addLog(`${caster.name} activa ${spell.name}: ${st.type === 'fury' ? `+${st.value}% daño (${st.turns}t)` : `${st.type} (${st.turns}t)`}.`, 'player', spell.element);
        }
        if (spell.gainsStylePoint) {
          const curU = localUnits.find((u) => u.id === caster.id);
          if (curU) {
            const nextSt = Math.min(3, (curU.stylePoints ?? 0) + 1);
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, stylePoints: nextSt } : u
            );
            spawnPopup(caster.pos, `ESTILO ${nextSt}/3`, 'portal');
          }
        }
      }

      if (spell.selfKnockback && spell.selfKnockback > 0) {
        const pushDist = spell.selfKnockback;
        let localWalls = [...spartanWallsRef.current];
        let wallsChanged = false;
        const freshC = localUnits.find((u) => u.id === caster.id)!;
        const adjDirs = neighbors4(freshC.pos);
        for (const adjPos of adjDirs) {
          const adjEnemy = unitAt(adjPos, localUnits);
          if (!adjEnemy || adjEnemy.team === caster.team) continue;
          const res = resolvePushPull(
            freshC.pos,
            adjEnemy,
            pushDist,
            localUnits,
            activeObstaclesRef.current,
            bombsRef.current,
            localWalls
          );
          localUnits = localUnits.map((u) =>
            u.id === adjEnemy.id ? { ...u, pos: res.finalPos } : u
          );
          spawnPopup(res.finalPos, `EMPUJE ${pushDist}`, 'portal');
          if (res.hitWall) {
            const brokenWall = res.hitWall;
            localWalls = localWalls.filter((w) => w.id !== brokenWall.id);
            wallsChanged = true;
            const colDmg = Math.max(1, 20 + (freshC.pushDmg ?? 0));
            const curM = localUnits.find((u) => u.id === adjEnemy.id);
            if (curM && curM.alive) {
              const sAbs = Math.min(curM.shield, colDmg);
              const nHp = Math.max(0, curM.hp - (colDmg - sAbs));
              localUnits = localUnits.map((u) =>
                u.id === adjEnemy.id ? { ...u, hp: nHp, shield: curM.shield - sAbs, alive: nHp > 0 } : u
              );
              sfx.earth();
              triggerShake();
              spawnVfx('quake', 'earth', brokenWall.pos, brokenWall.pos);
              spawnPopup(brokenWall.pos, `MURO -${colDmg}`, 'crit');
            }
            localUnits = localUnits.map((u) =>
              u.id === brokenWall.ownerId ? { ...u, bonusLeapCharges: (u.bonusLeapCharges ?? 0) + 1 } : u
            );
          } else if (res.collisions > 0) {
            const colDmg = Math.max(1, res.collisions * 14 + (freshC.pushDmg ?? 0));
            const curM = localUnits.find((u) => u.id === adjEnemy.id);
            if (curM && curM.alive) {
              const sAbs = Math.min(curM.shield, colDmg);
              const nHp = Math.max(0, curM.hp - (colDmg - sAbs));
              localUnits = localUnits.map((u) =>
                u.id === adjEnemy.id ? { ...u, hp: nHp, shield: curM.shield - sAbs, alive: nHp > 0 } : u
              );
              triggerShake();
              spawnPopup(res.finalPos, `CHOQUE -${colDmg}`, 'collision');
            }
          }
          addLog(`${caster.name} empuja a ${adjEnemy.name} ${pushDist} casillas con su escudo.`, 'player', 'earth');
        }
        if (wallsChanged) {
          spartanWallsRef.current = localWalls;
          setSpartanWalls(localWalls);
        }
        setUnits(localUnits);
        await sleep(300);
        if (battleTokenRef.current !== token) return;
        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 4b. Infinite-range swap with bomb (Tymador's Cambio de Bomba: +1 turn growth & +25% bonus dmg!)
      if (spell.swapWithBomb) {
        const targetBomb = bombAt(clickedPos, bombsRef.current);
        if (targetBomb) {
          const oldCaster = { ...caster.pos };
          const oldBomb = { ...targetBomb.pos };
          const nextCharge = Math.min(4, (targetBomb.charge ?? 0) + 1);
          const nextBonus = (targetBomb.bonusDmgPct ?? 0) + 0.25;
          const nextBombs = bombsRef.current.map((b) =>
            b.id === targetBomb.id
              ? { ...b, pos: oldCaster, charge: nextCharge, bonusDmgPct: nextBonus }
              : b
          );
          setBombs(nextBombs);
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, pos: oldBomb } : u
          );
          sfx.rogueBurrow();
          spawnVfx('rogue_burrow_swap', 'earth', oldCaster, oldBomb);
          triggerShake();
          spawnPopup(oldCaster, `CRECE +25%`, 'portal');
          addLog(
            `${caster.name} intercambia lugar con su bomba: crece 1 turno (+${nextCharge * 75 + Math.round(nextBonus * 100)}% daño total).`,
            'player',
            'water'
          );

          const glyphRes = computeBombGlyphs(nextBombs, activeObstaclesRef.current, caster.atk);
          const newLinks = glyphRes.links.filter((l) => l.from.id === targetBomb.id || l.to.id === targetBomb.id);
          for (const lnk of newLinks) {
            for (const gtPos of lnk.tiles) {
              const gTile = glyphRes.tiles.get(posKey(gtPos));
              const occ = unitAt(gtPos, localUnits);
              if (occ && occ.team === 'enemy' && gTile) {
                const shieldAbs = Math.min(occ.shield, gTile.damage);
                const nextHp = Math.max(0, occ.hp - (gTile.damage - shieldAbs));
                localUnits = localUnits.map((u) =>
                  u.id === occ.id
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                    : u
                );
                flashUnit(occ.id);
                triggerShake();
                spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, gtPos, gtPos);
                spawnPopup(gtPos, `GLIFO -${gTile.damage} · -15%`, 'crit');
                addLog(`${occ.name} queda atrapado en el Glifo (-${gTile.damage} y -15% daño).`, 'player', gTile.element);
              }
            }
          }
          setUnits(localUnits);
          await sleep(300);
          setPhase('player_turn');
          return;
        }
      }

      // 5. Swap positions (Kael's Transposition)
      if (spell.swap) {
        const target = unitAt(clickedPos, localUnits);
        if (target && target.id !== caster.id) {
          const oldCaster = { ...caster.pos };
          const oldTarget = { ...target.pos };
          localUnits = localUnits.map((u) => {
            if (u.id === caster.id) return { ...u, pos: oldTarget };
            if (u.id === target.id) return { ...u, pos: oldCaster };
            return u;
          });
          setUnits(localUnits);
          sfx.portalWarp();
          spawnVfx('portal_burst', 'air', oldCaster, oldCaster);
          spawnVfx('portal_burst', 'air', oldTarget, oldTarget);
          spawnPopup(oldTarget, '¡Cambio!', 'portal');
          addLog(`${caster.name} intercambia posición con ${target.name}.`, 'player', spell.element);
          await sleep(280);
          setPhase('player_turn');
          return;
        }
      }

      // 5b. Zephir — Rebote Acrobático & Impulso de Pared (non-teleport wall-bouncing mobility)
      if (spell.windBounceAction || spell.windWallJumpAction) {
        const isWallJump = Boolean(spell.windWallJumpAction);
        const bounceRes = computeWindBouncePath(
          caster.pos,
          finalPos,
          activeObstaclesRef.current,
          spartanWallsRef.current,
          bombsRef.current,
          localUnits,
          caster.id,
          isWallJump ? 4 : 7,
          isWallJump ? 2 : 3,
          isWallJump
        );

        const prevGained = caster.windPmGainedThisTurn ?? 0;
        const pmGained = Math.min(Math.max(0, WIND_MAX_BONUS_PM_PER_TURN - prevGained), bounceRes.dodgedTiles);
        const newWindDist = (caster.windDistance ?? 0) + bounceRes.distance;

        if (bounceRes.path.length >= 2) {
          spawnVfx('wind_bounce_trail', 'air', caster.pos, bounceRes.landingPos, bounceRes.path);
        }

        const bounceKeySet = new Set(bounceRes.bounces.map((b) => posKey(b)));
        for (let i = 1; i < bounceRes.path.length; i++) {
          const prev = bounceRes.path[i - 1];
          const step = bounceRes.path[i];
          const isBounceCorner = bounceKeySet.has(posKey(step));
          sfx.air();
          localUnits = localUnits.map((u) =>
            u.id === caster.id
              ? {
                  ...u,
                  pos: { ...step },
                  facing: step.x > prev.x ? 'right' : step.x < prev.x ? 'left' : u.facing,
                  portalAnim: isBounceCorner ? 'kairo_leap' : 'dash',
                }
              : u
          );
          setUnits(localUnits);
          if (isBounceCorner) {
            triggerShake();
            spawnPopup(step, '¡REBOTE!', 'portal');
          }
          await sleep(isBounceCorner ? 140 : 95);
          if (battleTokenRef.current !== token) return;
        }

        // Apply grazing wind damage proportional to distance traveled to any enemy brushed along the path
        if (bounceRes.passedEnemyIds.length > 0 && bounceRes.distance > 0) {
          const grazeBase = 16 + bounceRes.distance * 7;
          const freshZ = localUnits.find((u) => u.id === caster.id) ?? caster;
          for (const eId of bounceRes.passedEnemyIds) {
            const target = localUnits.find((u) => u.id === eId && u.alive && u.team === 'enemy');
            if (!target) continue;
            const calc = computeDamage({
              baseDamage: grazeBase,
              attacker: freshZ,
              defender: target,
              element: 'air',
              distance: 1,
              portalMultiplier: 1 + newWindDist * 0.08,
            });
            const shieldAbs = Math.min(target.shield, calc.amount);
            const hpDmg = calc.amount - shieldAbs;
            const nextHp = Math.max(0, target.hp - hpDmg);
            const nextShield = target.shield - shieldAbs;
            localUnits = localUnits.map((u) =>
              u.id === target.id ? { ...u, hp: nextHp, shield: nextShield, alive: nextHp > 0 } : u
            );
            flashUnit(target.id);
            spawnPopup(target.pos, `-${calc.amount} VIENTO`, 'damage');
          }
          setUnits(localUnits);
        }

        localUnits = localUnits.map((u) =>
          u.id === caster.id
            ? {
                ...u,
                pos: { ...bounceRes.landingPos },
                pm: u.pm + pmGained,
                windDistance: newWindDist,
                windPmGainedThisTurn: prevGained + pmGained,
                portalAnim: undefined,
              }
            : u
        );
        setUnits(localUnits);

        spawnPopup(
          bounceRes.landingPos,
          `${bounceRes.distance}m${pmGained > 0 ? ` · +${pmGained} PM` : ''}`,
          pmGained > 0 ? 'portal' : 'status'
        );
        addLog(
          `${caster.name} ejecuta ${spell.name}: recorre ${bounceRes.distance}m (${bounceRes.bounces.length} rebote${bounceRes.bounces.length === 1 ? '' : 's'})${pmGained > 0 ? `, +${pmGained} PM por esquiva` : ''}${bounceRes.passedEnemyIds.length > 0 ? `, roza a ${bounceRes.passedEnemyIds.length} enemigo(s)` : ''}.`,
          'player',
          'air'
        );

        const out = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (out === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (out === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 6. Teleport + AoE Heal/Burn (Lira's Salto de Éter, Leonidas's Salto Espartano & Salto de Falange)
      if (spell.teleport) {
        const oldPos = { ...caster.pos };
        const isSpartanLeap = spell.id === 'salto_espartano';
        const isPortalLeap = spell.id === 'salto_eter';
        if (isSpartanLeap) {
          sfx.spartanAuu();
          triggerHopAnim(caster.id);
        } else if (isPortalLeap) {
          // Portal sweeps top-to-bottom over Lira, vanishing her inside!
          sfx.portalSweep();
          spawnVfx('portal_vanish_down', 'air', oldPos, oldPos);
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, portalAnim: 'vanish' } : u
          );
          setUnits(localUnits);
          await sleep(340);
          if (battleTokenRef.current !== token) return;
        } else {
          sfx.portalWarp();
          spawnVfx('portal_burst', spell.element, oldPos, oldPos);
        }
        localUnits = localUnits.map((u) =>
          u.id === caster.id
            ? {
                ...u,
                pos: { ...finalPos },
                portalAnim: isPortalLeap ? 'emerge' : undefined,
                bonusLeapCharges: spell.spartanBonusLeap
                  ? Math.max(0, (u.bonusLeapCharges ?? 1) - 1)
                  : u.bonusLeapCharges,
              }
            : u
        );
        setUnits(localUnits);
        if (isSpartanLeap) {
          spawnVfx('spartan_leap_crack', spell.element, oldPos, finalPos);
          triggerHeavyShake();
        } else if (isPortalLeap) {
          // New portal opens at destination and Lira materializes from it!
          sfx.portalWarp();
          spawnVfx('portal_emerge', 'air', finalPos, finalPos);
        } else {
          spawnVfx('portal_burst', spell.element, finalPos, finalPos);
        }
        await sleep(isSpartanLeap ? 260 : isPortalLeap ? 380 : 180);
        if (isPortalLeap) {
          if (battleTokenRef.current !== token) return;
          localUnits = localUnits.map((u) => (u.id === caster.id ? { ...u, portalAnim: undefined } : u));
          setUnits(localUnits);
        }

        if (spell.gainsStylePoint) {
          const styleCaster = localUnits.find((u) => u.id === caster.id);
          if (styleCaster && styleCaster.alive) {
            const prevSt = Math.min(3, Math.max(0, styleCaster.stylePoints ?? 0));
            const nextSt = Math.min(3, prevSt + 1);
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, stylePoints: nextSt } : u
            );
            setUnits(localUnits);
            spawnPopup(finalPos, nextSt >= 3 ? '¡ESTILO MÁX 3/3!' : `ESTILO +1 (${nextSt}/3)`, 'crit');
            addLog(
              nextSt >= 3
                ? `${caster.name} alcanza 3/3 Puntos de Estilo: la próxima habilidad gastará los 3 de una.`
                : `${caster.name} gana +1 Punto de Estilo (${nextSt}/3) con ${spell.name}.`,
              'player',
              'fire'
            );
          }
        }

        if (spell.healSelfPercent) {
          const selfCaster = localUnits.find((u) => u.id === caster.id);
          if (selfCaster && selfCaster.alive) {
            const healAmt = Math.max(1, Math.round(selfCaster.maxHp * spell.healSelfPercent));
            const nextHp = Math.min(selfCaster.maxHp, selfCaster.hp + healAmt);
            const actualHeal = nextHp - selfCaster.hp;
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, hp: nextHp } : u
            );
            spawnVfx('heal', 'water', finalPos, finalPos);
            spawnPopup(finalPos, `+${actualHeal > 0 ? actualHeal : healAmt}`, 'heal');
            sfx.heal();
            addLog(`${caster.name} se cura +${healAmt} PV (${Math.round(spell.healSelfPercent * 100)}%) con ${spell.name}.`, 'player', 'water');
          }
        } else {
          const adj = neighbors4(finalPos);
          for (const p of adj) {
            const occ = unitAt(p, localUnits);
            if (!occ) continue;
            if (occ.team === 'player' && spell.baseHeal) {
              const nextHp = Math.min(occ.maxHp, occ.hp + spell.baseHeal);
              localUnits = localUnits.map((u) => (u.id === occ.id ? { ...u, hp: nextHp } : u));
              spawnVfx('heal', 'water', p, p);
              spawnPopup(p, `+${spell.baseHeal}`, 'heal');
              sfx.heal();
            } else if (occ.team === 'enemy' && spell.baseDamage) {
              if (occ.statuses.some((s) => s.type === 'invulnerable')) {
                const willFly = occ.dragonVariant === 'griffin_gold_boss';
                localUnits = localUnits.map((u) =>
                  u.id === occ.id
                    ? {
                        ...u,
                        statuses: u.statuses.filter((s) => s.type !== 'invulnerable'),
                        ...(willFly ? { airborne: true } : {}),
                      }
                    : u
                );
                setUnits(localUnits);
                sfx.shield();
                spawnPopup(p, 'INMUNIDAD ROTA', 'shield');
                addLog(`¡${spell.name} rompe la Invulnerabilidad de ${occ.name}!`, 'player', spell.element);
                if (willFly) {
                  sfx.air();
                  spawnVfx('griffin_sky_buff', 'air', p, p);
                  spawnPopup(p, '¡ALZA EL VUELO!', 'status');
                  addLog(`¡Al perder su Invulnerabilidad, ${occ.name} alza el vuelo! En su turno caerá en picada con daño ×2.`, 'enemy', 'air');
                }
                continue;
              }
              const res = computeDamage({
                baseDamage: spell.baseDamage,
                attacker: localUnits.find((u) => u.id === caster.id)!,
                defender: occ,
                element: spell.element,
                distance: 1,
              });
              const shieldAbs = Math.min(occ.shield, res.amount);
              const nextHp = Math.max(0, occ.hp - (res.amount - shieldAbs));
              localUnits = localUnits.map((u) =>
                u.id === occ.id ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0 } : u
              );
              flashUnit(occ.id);
              spawnVfx('explosion', 'fire', finalPos, p);
              spawnPopup(p, `-${res.amount}`, res.isCrit ? 'crit' : 'damage');
            }
          }
        }
        setUnits(localUnits);
        if (!spell.healSelfPercent) addLog(`${caster.name} salta con ${spell.name}.`, 'player', spell.element);
        await sleep(320);

        const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
        if (outcome === 'stage_clear') {
          sfx.victory();
          setPhase('stage_clear');
          return;
        }
        if (outcome === 'victory') {
          applyVictoryRewards(dungeon);
          setPhase('victory');
          return;
        }
        setPhase('player_turn');
        return;
      }

      // 7. Play spell VFX + Sound + Caster Lunge
      triggerAttackAnim(caster.id);
      if (spell.id === 'lanza_arrastre') {
        const dx = finalPos.x - caster.pos.x;
        const dy = finalPos.y - caster.pos.y;
        const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
        const stepY = Math.abs(dx) >= Math.abs(dy) ? 0 : Math.sign(dy);
        let lineEnd: GridPos = { ...finalPos };
        for (let step = 1; step <= spell.maxRange; step++) {
          const cand: GridPos = { x: caster.pos.x + stepX * step, y: caster.pos.y + stepY * step };
          if (!inBounds(cand)) break;
          lineEnd = cand;
        }
        sfx.spartanDrag();
        spawnVfx('spartan_spear_drag', spell.element, caster.pos, finalPos, [lineEnd]);
        triggerShake();
      } else if (spell.id === 'embate_escudo') {
        const waveTiles = getWavePushTiles(caster.pos, finalPos);
        const waveEnd = waveTiles.length > 0 ? waveTiles[waveTiles.length - 1].pos : finalPos;
        sfx.spartanFireCharge();
        spawnVfx('spartan_fire_charge', 'fire', caster.pos, waveEnd);
        triggerShake();
      } else if (spell.id === 'estocada_hoplita') {
        sfx.spartanThrust();
        spawnVfx('spartan_thrust', spell.element, caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'tajo_cazador') {
        sfx.beastClaw();
        spawnVfx('beast_triple_claw', spell.element, caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'lanza_colmillos') {
        sfx.slash();
        spawnVfx('beast_fang_strike', spell.element, caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'garra_salvaje') {
        sfx.beastBite();
        spawnVfx('beast_big_bite', spell.element, caster.pos, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'rugido_sismico') {
        const leapOrigin = { ...caster.pos };
        sfx.beastRoarLeap();
        triggerHopAnim(caster.id);
        const canLeapToCenter =
          inBounds(finalPos) &&
          !isObstacle(finalPos, activeObstaclesRef.current) &&
          !unitAt(finalPos, localUnits) &&
          !bombAt(finalPos, bombsRef.current) &&
          !wallAt(finalPos, spartanWallsRef.current);
        if (canLeapToCenter) {
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, pos: { ...finalPos } } : u
          );
          setUnits(localUnits);
        }
        spawnVfx('beast_roar_leap', spell.element, leapOrigin, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'patada_tactica') {
        sfx.rogueKick();
        spawnVfx('rogue_giant_kick', spell.element, caster.pos, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'tiro_polvoriento') {
        sfx.gunshot('miss');
        sfx.fire();
        spawnVfx('bullet', spell.element, caster.pos, finalPos, via);
        spawnVfx('powder_cross', 'fire', caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'castigo') {
        sfx.gunshot('green');
        spawnVfx('bullet_rain', spell.element, caster.pos, finalPos);
        triggerShake();
      } else if (spell.id.includes('tiro_') || spell.id.includes('bala_') || spell.id.includes('duelo_')) {
        sfx.gunshot(timingOutcome?.zone ?? 'miss');
        spawnVfx('bullet', spell.element, caster.pos, finalPos, via);
        if (timingOutcome?.zone === 'yellow') triggerHeavyShake();
      } else if (spell.id.includes('flecha') || spell.id.includes('disparo')) {
        sfx.arrow();
        spawnVfx('arrow', spell.element, caster.pos, finalPos, via);
      } else if (spell.id === 'bola_fuego' || spell.id === 'lanza_hielo' || spell.id === 'pilar_roca' || spell.id === 'ciclon_arcano') {
        if (spell.id === 'bola_fuego') {
          sfx.fire();
          spawnVfx('elem_fireball', 'fire', caster.pos, finalPos, via);
          window.setTimeout(() => triggerShake(), 360);
        } else if (spell.id === 'lanza_hielo') {
          sfx.water();
          spawnVfx('elem_ice_lance', 'water', caster.pos, finalPos, via);
          window.setTimeout(() => triggerShake(), 320);
        } else if (spell.id === 'pilar_roca') {
          sfx.earth();
          spawnVfx('elem_rock_pillar', 'earth', caster.pos, finalPos, via);
        } else {
          sfx.air();
          spawnVfx('elem_cyclone', 'air', caster.pos, finalPos, via);
        }
        const prevAuras = caster.elementalAuras ?? [];
        const nextAuras = [...prevAuras, spell.element].slice(-4);
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, elementalAuras: nextAuras } : u
        );
        spawnPopup(caster.pos, `AURA ${nextAuras.length}/4 (+${nextAuras.length * 20}%)`, 'portal');
        addLog(
          `${caster.name} acumula Aura de ${ELEMENT_META[spell.element].label} (${nextAuras.length}/4 · +${nextAuras.length * 20}% daño en Convergencia Elemental).`,
          'player',
          spell.element
        );
        triggerShake();
      } else if (spell.id === 'convergencia_elemental') {
        const auraCount = Math.min(4, caster.elementalAuras?.length ?? 0);
        if (auraCount > 0) {
          localUnits = localUnits.map((u) =>
            u.id === caster.id ? { ...u, elementalAuras: [] } : u
          );
          spawnPopup(caster.pos, `CONVERGENCIA +${auraCount * 20}%`, 'crit');
          addLog(
            `${caster.name} consume ${auraCount} Aura${auraCount === 1 ? '' : 's'} Elemental${auraCount === 1 ? '' : 'es'} (+${auraCount * 20}% daño en Convergencia Elemental).`,
            'player',
            'fire'
          );
        }
        sfx.fire();
        sfx.dimensionalTornado();
        spawnVfx('elem_convergence', 'fire', caster.pos, finalPos, via);
        triggerHeavyShake();
      } else if (spell.id === 'ofuscacion') {
        sfx.wakfuKamehameha();
        spawnVfx('ofuscacion_kamehameha', 'air', caster.pos, finalPos, via);
        triggerHeavyShake();
      } else if (spell.id === 'tormenta_dimensional' || spell.id.includes('tormenta')) {
        if (spell.id === 'tormenta_dimensional') {
          sfx.dimensionalTornado();
          spawnVfx('dimensional_tornado', 'air', caster.pos, finalPos, via);
          triggerHeavyShake();
        } else {
          sfx.air();
          spawnVfx('storm', spell.element, caster.pos, finalPos, via);
        }
      } else if (spell.id === 'lluvia_kunais') {
        const kunaiTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.slash();
        sfx.air();
        spawnVfx('kunai_rain', 'fire', caster.pos, finalPos, kunaiTiles);
        triggerHeavyShake();
      } else if (spell.id === 'dardo_venenoso_akane') {
        sfx.slash();
        sfx.water();
        spawnVfx('poison_needle', 'earth', caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'estocada_carmesi') {
        sfx.slash();
        spawnVfx('crimson_thrust', 'fire', caster.pos, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'lluvia_lanzas') {
        const spearTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.slash();
        sfx.earth();
        spawnVfx('spear_rain', 'earth', caster.pos, finalPos, spearTiles);
        triggerHeavyShake();
      } else if (spell.id === 'trampa_cazador') {
        const trapTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.earth();
        spawnVfx('bone_trap', 'earth', caster.pos, finalPos, trapTiles);
        triggerShake();
      } else if (spell.id === 'mordida_vampirica') {
        sfx.beastBite();
        spawnVfx('fang_bite', 'fire', caster.pos, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'jabalina_bronce') {
        sfx.spartanThrust();
        spawnVfx('bronze_javelin', 'earth', caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'carga_falange') {
        sfx.spartanFireCharge();
        spawnVfx('spartan_fire_charge', 'fire', caster.pos, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'rompe_escudos') {
        const shatterTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.spartanGuard();
        sfx.earth();
        spawnVfx('shield_shatter', 'earth', caster.pos, finalPos, shatterTiles);
        triggerHeavyShake();
      } else if (spell.id === 'imantacion_polvora') {
        sfx.air();
        spawnVfx('magnet_pull', 'water', caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'metralla_humo') {
        const shardTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.fire();
        spawnVfx('shrapnel_burst', 'fire', caster.pos, finalPos, shardTiles);
        triggerHeavyShake();
      } else if (spell.id === 'reloj_arena') {
        sfx.air();
        spawnVfx('hourglass_time', 'air', caster.pos, finalPos);
        triggerShake();
      } else if (spell.id === 'fisura_astral' || spell.id === 'paradoja_wakfu') {
        sfx.dimensionalTornado();
        spawnVfx('astral_rift', spell.element, caster.pos, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'ojo_plomo_colt') {
        const rainTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.gunshot('yellow');
        sfx.fire();
        spawnVfx('cannon_rain', 'earth', caster.pos, finalPos, rainTiles);
        triggerHeavyShake();
      } else if (spell.id === 'rayo_ignea' || spell.id === 'erupcion_ceniza') {
        const solarTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.fire();
        spawnVfx('solar_flare', 'fire', caster.pos, finalPos, solarTiles);
        triggerHeavyShake();
      } else if (spell.id === 'ventisca_glacial' || spell.id === 'oleada_alquimica') {
        const frostTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.water();
        spawnVfx('blizzard_storm', spell.element, caster.pos, finalPos, frostTiles);
        triggerShake();
      } else if (spell.id === 'terremoto_runico' || spell.id === 'temblor_mineral') {
        const spikeTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.earth();
        spawnVfx('seismic_spikes', 'earth', caster.pos, finalPos, spikeTiles);
        triggerHeavyShake();
      } else if (spell.id === 'headspin_carmesi') {
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, portalAnim: 'spin' } : u
        );
        setUnits(localUnits);
        sfx.slash();
        sfx.fire();
        spawnVfx('kick_arc', 'fire', caster.pos, finalPos);
        triggerHeavyShake();
      } else if (spell.id === 'armada_dupla' || spell.id === 'chapa_vampirica') {
        sfx.slash();
        spawnVfx('kick_arc', 'fire', caster.pos, finalPos);
        triggerShake();
      } else if (
        spell.id === 'patada_ciclonica' ||
        spell.id === 'rafaga_circular' ||
        spell.id === 'danza_tempestad' ||
        spell.id === 'remolino_etereo'
      ) {
        const windTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        sfx.air();
        spawnVfx('wind_cyclone_slash', 'air', caster.pos, finalPos, windTiles);
        triggerHeavyShake();
      } else if (spell.id.includes('rayo')) {
        if (spell.element === 'water') sfx.water();
        else sfx.air();
        spawnVfx('lightning', spell.element, caster.pos, finalPos, via);
      } else if (usedPortal) {
        if (spell.element === 'water') sfx.water();
        else sfx.air();
        spawnVfx('lightning', spell.element, caster.pos, finalPos, via);
      } else if (spell.greatWallLine) {
        sfx.earth();
        triggerHeavyShake();
        const wallTiles = getGreatWallTiles(caster.pos, finalPos, 2);
        spawnVfx('nyx_great_wall', 'earth', caster.pos, finalPos, wallTiles);
      } else if (spell.applyStatus?.type === 'poison') {
        sfx.water();
        const poisonTiles = spell.aoe === 'single' ? [finalPos] : getAoeTiles(finalPos, spell.aoe);
        spawnVfx('poison_dart', 'earth', caster.pos, finalPos, poisonTiles);
      } else if (spell.id.includes('asalto') || spell.id.includes('espada')) {
        sfx.slash();
        spawnVfx('slash', spell.element, caster.pos, finalPos);
      } else if (spell.spinWhirlwind) {
        const vortexRadius = 1 + stylePtsAtCast;
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, portalAnim: 'spin' } : u
        );
        setUnits(localUnits);
        sfx.dimensionalTornado();
        sfx.fire();
        spawnVfx('molino_whirlwind', 'fire', caster.pos, finalPos, [{ x: vortexRadius, y: 0 }]);
        if (stylePtsAtCast >= 2) triggerHeavyShake();
        else triggerShake();
        await sleep(360);
        if (battleTokenRef.current !== token) return;
      } else if (spell.id === 'meia_lua_sangre') {
        // Jump -> arrive in front of target -> Meia Lua crescent kick -> THEN push fires!
        const dxL = finalPos.x - caster.pos.x;
        const dyL = finalPos.y - caster.pos.y;
        const stepX = Math.abs(dxL) >= Math.abs(dyL) ? (dxL === 0 ? 1 : Math.sign(dxL)) : 0;
        const stepY = Math.abs(dxL) >= Math.abs(dyL) ? 0 : Math.sign(dyL);
        const approachPos: GridPos = { x: finalPos.x - stepX, y: finalPos.y - stepY };
        const canApproach =
          (approachPos.x !== caster.pos.x || approachPos.y !== caster.pos.y) &&
          inBounds(approachPos) &&
          !isObstacle(approachPos, activeObstaclesRef.current) &&
          !wallAt(approachPos, spartanWallsRef.current) &&
          !bombAt(approachPos, bombsRef.current) &&
          !unitAt(approachPos, localUnits);
        localUnits = localUnits.map((u) =>
          u.id === caster.id
            ? { ...u, ...(canApproach ? { pos: approachPos } : {}), portalAnim: 'kairo_leap' }
            : u
        );
        setUnits(localUnits);
        sfx.air();
        spawnVfx('meia_lua_kick', 'earth', caster.pos, finalPos);
        await sleep(300);
        if (battleTokenRef.current !== token) return;
        sfx.slash();
        triggerShake();
        spawnPopup(finalPos, 'MEIA LUA!', 'status');
      } else if (spell.id === 'martelo_sangriento') {
        // Whipping overhead Martelo capoeira kick!
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, portalAnim: 'kairo_martelo' } : u
        );
        setUnits(localUnits);
        sfx.slash();
        spawnVfx('martelo_kick', 'fire', caster.pos, finalPos);
        await sleep(260);
        if (battleTokenRef.current !== token) return;
        sfx.fire();
        triggerHeavyShake();
        spawnPopup(finalPos, 'MARTELO!', 'crit');
      } else if (spell.id === 'giro_flare') {
        // 3-stage breakdance & capoeira combo: Flare multi-hit -> Martelo de Queixada -> Martelo Rodado!
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, portalAnim: 'kairo_flare' } : u
        );
        setUnits(localUnits);
        sfx.air();
        spawnVfx('flare_combo', 'air', caster.pos, finalPos);
        spawnPopup(finalPos, 'FLARE!', 'status');
        await sleep(340);
        if (battleTokenRef.current !== token) return;

        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, portalAnim: 'kairo_martelo' } : u
        );
        setUnits(localUnits);
        sfx.slash();
        spawnVfx('queixada_kick', 'fire', caster.pos, finalPos);
        spawnPopup(finalPos, 'QUEIXADA!', 'portal');
        await sleep(280);
        if (battleTokenRef.current !== token) return;

        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, portalAnim: 'kairo_rodado' } : u
        );
        setUnits(localUnits);
        sfx.fire();
        triggerHeavyShake();
        spawnVfx('rodado_kick', 'fire', caster.pos, finalPos);
        spawnPopup(finalPos, '¡RODADO!', 'crit');
        await sleep(240);
        if (battleTokenRef.current !== token) return;
      } else if (spell.windBounceDashStrike) {
        // Zephir's Dragón de Viento: linear dash up to target, add dash distance to windDistance, then rebound adjacent!
        const dxW = finalPos.x - caster.pos.x;
        const dyW = finalPos.y - caster.pos.y;
        const stepX = Math.abs(dxW) >= Math.abs(dyW) ? (dxW === 0 ? 1 : Math.sign(dxW)) : 0;
        const stepY = Math.abs(dxW) >= Math.abs(dyW) ? 0 : Math.sign(dyW);
        const dashDist = Math.max(0, manhattan(caster.pos, finalPos) - 1);
        const approachPos: GridPos = { x: finalPos.x - stepX, y: finalPos.y - stepY };
        const canApproach =
          (approachPos.x !== caster.pos.x || approachPos.y !== caster.pos.y) &&
          inBounds(approachPos) &&
          !isObstacle(approachPos, activeObstaclesRef.current) &&
          !wallAt(approachPos, spartanWallsRef.current) &&
          !bombAt(approachPos, bombsRef.current) &&
          !unitAt(approachPos, localUnits);
        const dashTrail: GridPos[] = [caster.pos];
        if (canApproach) {
          for (let i = 1; i <= dashDist; i++) {
            const p = { x: caster.pos.x + stepX * i, y: caster.pos.y + stepY * i };
            if (inBounds(p)) dashTrail.push(p);
          }
        }
        dashTrail.push(finalPos);
        spawnVfx('wind_bounce_trail', 'air', caster.pos, finalPos, dashTrail);
        sfx.air();
        const prevGainedW = caster.windPmGainedThisTurn ?? 0;
        const dodgedDash = canApproach && isWindDodgedTile(approachPos, activeObstaclesRef.current, spartanWallsRef.current, localUnits, caster.id) ? 1 : 0;
        const bonusPmDash = Math.min(Math.max(0, WIND_MAX_BONUS_PM_PER_TURN - prevGainedW), dodgedDash);
        localUnits = localUnits.map((u) =>
          u.id === caster.id
            ? {
                ...u,
                ...(canApproach ? { pos: approachPos } : {}),
                pm: u.pm + bonusPmDash,
                windDistance: (u.windDistance ?? 0) + Math.max(1, dashDist),
                windPmGainedThisTurn: prevGainedW + bonusPmDash,
                portalAnim: 'kairo_leap',
              }
            : u
        );
        setUnits(localUnits);
        triggerHeavyShake();
        spawnPopup(finalPos, `¡DRAGÓN ${(caster.windDistance ?? 0) + Math.max(1, dashDist)}m!`, 'crit');
        await sleep(260);
        if (battleTokenRef.current !== token) return;
      } else if (spell.element === 'fire') {
        sfx.fire();
        spawnVfx('explosion', 'fire', caster.pos, finalPos, via);
      } else if (spell.element === 'water') {
        sfx.water();
        spawnVfx('frost', 'water', caster.pos, finalPos, via);
      } else if (spell.element === 'earth') {
        sfx.earth();
        spawnVfx('quake', 'earth', caster.pos, finalPos, via);
      } else {
        sfx.air();
        spawnVfx('wind', 'air', caster.pos, finalPos, via);
      }

      await sleep(spell.spinWhirlwind ? 220 : 170);
      if (battleTokenRef.current !== token) return;
      if (
        spell.spinWhirlwind ||
        spell.windBounceDashStrike ||
        spell.id === 'meia_lua_sangre' ||
        spell.id === 'martelo_sangriento' ||
        spell.id === 'giro_flare' ||
        spell.id === 'headspin_carmesi'
      ) {
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, portalAnim: undefined } : u
        );
        setUnits(localUnits);
      }

      // 8. Resolve damage, lifesteal, status effects, and push/pull across AoE tiles (or 3-tile Spartan wavePush / Colt shotgun)
      let freshCaster = localUnits.find((u) => u.id === caster.id)!;
      let shotgunDistMult = 1;
      let waveEntries: Array<{ pos: GridPos; push: number }>;

      if (spell.coltShotgunBlast) {
        const effRange =
          spell.maxRange +
          ((freshCaster.eagleEyeTurns ?? 0) > 0 ? 3 : 0) +
          (freshCaster.coltMode === 'halcon' ? 2 : 0);
        const blast = getShotgunBlastTiles(freshCaster.pos, finalPos, localUnits, effRange);
        shotgunDistMult = blast.distance <= 1 ? 1.75 : blast.distance === 2 ? 1.45 : 1.15;
        const nextAmmo = Math.max(0, (freshCaster.shotgunAmmo ?? 0) - 1);
        localUnits = localUnits.map((u) =>
          u.id === freshCaster.id ? { ...u, shotgunAmmo: nextAmmo, shotgunUnlocked: nextAmmo > 0 } : u
        );
        setUnits(localUnits);
        freshCaster = localUnits.find((u) => u.id === caster.id)!;
        sfx.gunshot('yellow');
        triggerHeavyShake();
        spawnVfx('colt_shotgun_blast', 'fire', freshCaster.pos, blast.firstHit, blast.spreadTiles);
        spawnPopup(blast.firstHit, `ESCOPETA ×${shotgunDistMult.toFixed(2)} (${nextAmmo}/4)`, 'crit');
        waveEntries = blast.spreadTiles.map((pos) => ({ pos, push: 0 }));
      } else if (spell.coltCannonBounce) {
        localUnits = localUnits.map((u) =>
          u.id === freshCaster.id ? { ...u, shotgunAmmo: 0, shotgunUnlocked: false } : u
        );
        setUnits(localUnits);
        freshCaster = localUnits.find((u) => u.id === caster.id)!;
        waveEntries = [{ pos: finalPos, push: 0 }];
      } else if (spell.wavePush) {
        waveEntries = getWavePushTiles(freshCaster.pos, finalPos);
      } else if (spell.greatWallLine) {
        waveEntries = getGreatWallTiles(freshCaster.pos, finalPos, 2).map((pos) => ({ pos, push: spell.pushDistance ?? 0 }));
      } else {
        waveEntries = getAoeTiles(finalPos, spell.aoe).map((pos) => ({ pos, push: spell.pushDistance ?? 0 }));
      }
      let totalLifesteal = 0;

      let hitAnyEnemy = false;
      let movedAnyBomb = false;
      let wallsChanged = false;
      let localBombs = [...bombsRef.current];
      let localWalls = [...spartanWallsRef.current];
      const movedBombIds = new Set<string>();
      const hitUnitIds = new Set<string>();

      for (const entry of waveEntries) {
        const tile = entry.pos;
        const effectivePush = spell.wavePush ? entry.push : spell.pushDistance ?? 0;

        if ((spell.pushFromCenter && spell.pushDistance) || (spell.pullDistance && !spell.botPull)) {
          const hitBomb = bombAt(tile, localBombs);
          if (hitBomb && !movedBombIds.has(hitBomb.id)) {
            const isPullBomb = !(spell.pushFromCenter && spell.pushDistance);
            const origin = isPullBomb ? freshCaster.pos : finalPos;
            const distArg = isPullBomb ? -(spell.pullDistance ?? 2) : (spell.pushDistance ?? 3);
            const bRes = resolveBombPushPull(
              origin,
              hitBomb,
              distArg,
              localUnits,
              [...activeObstaclesRef.current, ...localWalls.map((w) => w.pos)],
              localBombs
            );
            movedBombIds.add(hitBomb.id);
            localBombs = localBombs.map((b) =>
              b.id === hitBomb.id ? { ...b, pos: bRes.finalPos } : b
            );
            movedAnyBomb = true;
            if (bRes.path.length > 0) {
              spawnPopup(bRes.finalPos, isPullBomb ? 'ATRAIGO' : 'EMPUJE', 'portal');
              addLog(
                `${caster.name} ${isPullBomb ? 'atrae' : 'patea'} una bomba sin dañarla.`,
                'player',
                spell.element
              );
            }
            continue;
          }
        }

        const target = unitAt(tile, localUnits);
        if (!target || (target.team === caster.team && !target.isColtCoffin) || hitUnitIds.has(target.id)) continue;
        hitUnitIds.add(target.id);
        hitAnyEnemy = true;

        if (spell.baseDamage || spell.fixedDamage !== undefined || spell.targetCurrentHpDmgPct) {
          const curStacks = freshCaster.spellStacks?.[spell.id] ?? 0;
          const scaleMult = spell.infiniteScalePct ? 1 + curStacks * spell.infiniteScalePct : 1;
          const isElementalMastery =
            freshCaster.archetype === 'elemental_mage' &&
            Boolean(freshCaster.lastElementCast && freshCaster.lastElementCast !== spell.element);
          const masteryMult = isElementalMastery ? 1.2 : 1;
          const auraBonusCount =
            spell.id === 'convergencia_elemental'
              ? Math.min(4, caster.elementalAuras?.length ?? 0)
              : 0;
          const auraMult = 1 + auraBonusCount * 0.2;
          const cloneMult = spell.cloneCopyAction ? 0.5 : 1;
          if (isElementalMastery && hitUnitIds.size === 1) {
            spawnPopup(freshCaster.pos, 'MAESTRÍA +20%', 'portal');
          }
          if (target.statuses.some((s) => s.type === 'invulnerable')) {
            const applyPmBurnAnyway = spell.applyStatus?.type === 'pm_burn';
            const willFly = target.dragonVariant === 'griffin_gold_boss';
            let invulnBleedBurst = 0;
            let invulnBleedStacks = 0;
            let invulnDoubleDrop = false;
            const invulnInSmoke = isTileInSmoke(freshCaster.pos, smokeZoneRef.current, shurikenMarkRef.current);
            localUnits = localUnits.map((u) => {
              if (u.id === target.id) {
                let nextSt = u.statuses.filter((s) => s.type !== 'invulnerable');
                if (applyPmBurnAnyway && spell.applyStatus) {
                  nextSt = [...nextSt.filter((s) => s.type !== 'pm_burn'), { ...spell.applyStatus }];
                }
                if (spell.appliesBleedMark && u.team === 'enemy') {
                  const prevBleed = nextSt.find((s) => s.type === 'bleed_mark')?.value ?? 0;
                  const addDrops = freshCaster.isShadowClone || spell.cloneCopyAction ? 2 : invulnInSmoke && Math.random() < 0.5 ? 2 : 1;
                  if (addDrops === 2) invulnDoubleDrop = true;
                  const nextBleed = prevBleed + addDrops;
                  if (nextBleed >= 3) {
                    nextSt = nextSt.filter((s) => s.type !== 'bleed_mark');
                    invulnBleedBurst = 70 + (freshCaster.equipBonusAtk ?? 0) + Math.round(u.hp * 0.1);
                  } else {
                    invulnBleedStacks = nextBleed;
                    nextSt = [...nextSt.filter((s) => s.type !== 'bleed_mark'), { type: 'bleed_mark', turns: 99, value: nextBleed }];
                  }
                }
                const nextHpAfterBleed = Math.max(0, u.hp - invulnBleedBurst);
                return {
                  ...u,
                  hp: nextHpAfterBleed,
                  alive: nextHpAfterBleed > 0,
                  statuses: nextSt,
                  ...(willFly ? { airborne: true } : {}),
                };
              }
              if (u.id === freshCaster.id) {
                const nextLastEl = u.archetype === 'elemental_mage' ? spell.element : u.lastElementCast;
                if (spell.maxCastsPerTarget && target.team === 'enemy') {
                  const prevHits = u.hitsByTarget ?? {};
                  return {
                    ...u,
                    lastElementCast: nextLastEl,
                    hitsByTarget: { ...prevHits, [target.id]: (prevHits[target.id] ?? 0) + 1 },
                  };
                }
                return { ...u, lastElementCast: nextLastEl };
              }
              return u;
            });
            setUnits(localUnits);
            sfx.shield();
            triggerShake();
            spawnPopup(target.pos, 'INMUNIDAD ROTA', 'shield');
            addLog(
              `¡${spell.name} impacta y rompe la Invulnerabilidad de ${target.name}! Ya recibe daño normal.`,
              'player',
              spell.element
            );
            if (invulnBleedBurst > 0) {
              spawnVfx('bleed_dagger_burst', 'fire', target.pos, target.pos);
              spawnPopup(target.pos, `${invulnDoubleDrop ? '×2 GOTAS · ' : ''}SANGRADO`, 'status');
              spawnPopup(target.pos, `-${invulnBleedBurst}!`, 'crit');
              addLog(`¡3 marcas de sangre en ${target.name}! Cuchillo sangrante (-${invulnBleedBurst}, 70 + 10% vida actual).`, 'player', 'fire');
            } else if (invulnBleedStacks > 0) {
              spawnPopup(target.pos, `${invulnDoubleDrop ? 'DOBLE ' : ''}GOTA ${invulnBleedStacks}/3`, 'status');
            }
            if (willFly) {
              sfx.air();
              spawnVfx('griffin_sky_buff', 'air', target.pos, target.pos);
              spawnPopup(target.pos, '¡ALZA EL VUELO!', 'status');
              addLog(
                `¡Al perder su Invulnerabilidad, ${target.name} alza el vuelo! En su turno caerá en picada con daño ×2.`,
                'enemy',
                'air'
              );
            }
            continue;
          }

          const isFixedDamageSpell = spell.fixedDamage !== undefined;
          const isTargetCurrentHpPct = spell.targetCurrentHpDmgPct !== undefined;
          const equipAtkBonus = freshCaster.equipBonusAtk ?? 0;
          const calc = isFixedDamageSpell
            ? {
                amount: Math.max(0, Math.round((spell.fixedDamage ?? 0) + equipAtkBonus)),
                isCrit: false,
                elementRelation: 'neutral' as const,
                furyBonus: 0,
                rangeBonus: false,
                sweetSpot50Pct: 0,
              }
            : isTargetCurrentHpPct
              ? {
                  amount: Math.max(1, Math.round(target.hp * (spell.targetCurrentHpDmgPct ?? 0))),
                  isCrit: false,
                  elementRelation: 'neutral' as const,
                  furyBonus: 0,
                  rangeBonus: false,
                  sweetSpot50Pct: 0,
                }
              : computeDamage({
                  baseDamage: spell.baseDamage ?? 0,
                  attacker: freshCaster,
                  defender: target,
                  element: spell.element,
                  distance: manhattan(freshCaster.pos, target.pos),
                  portalMultiplier:
                    portalMult *
                    scaleMult *
                    masteryMult *
                    auraMult *
                    cloneMult *
                    catalizadorMult *
                    (stylePtsAtCast > 0 && spell.styleDmgPctPerPoint
                      ? 1 + stylePtsAtCast * spell.styleDmgPctPerPoint
                      : 1) *
                    (spell.windDistanceScalePct && (freshCaster.windDistance ?? 0) > 0
                      ? 1 + (freshCaster.windDistance ?? 0) * spell.windDistanceScalePct
                      : 1) *
                    shotgunDistMult *
                    (freshCaster.archetype === 'gunslinger' && (freshCaster.coltMode ?? 'diablo') === 'diablo'
                      ? 1.15
                      : 1) *
                    (spell.sporeBrambleBonus && target.statuses.some((s) => s.type === 'poison')
                      ? 1.3
                      : 1) *
                    (spell.sporeSoulHarvest
                      ? Math.min(
                          2,
                          1 +
                            localUnits.filter(
                              (e) => e.alive && e.team === 'enemy' && e.statuses.some((s) => s.type === 'poison')
                            ).length *
                              0.25
                        )
                      : 1),
                  timingMultiplier: timingOutcome?.multiplier ?? 1,
                  distanceBonus: spell.distanceBonus,
                  missingHpBonus: spell.missingHpBonus,
                  sweetSpot50HpBonus: spell.sweetSpot50HpBonus,
                });

          // Leonidas: Embate de Escudo & Carga de Falange consume 20% of current shield on each hit and add it as bonus damage
          let shieldBonusDmg = 0;
          if (
            (spell.id === 'embate_escudo' || spell.id === 'carga_falange') &&
            caster.archetype === 'spartan'
          ) {
            const curLeonidas = localUnits.find((u) => u.id === caster.id);
            if (curLeonidas && curLeonidas.shield > 0) {
              shieldBonusDmg = Math.max(1, Math.round(curLeonidas.shield * 0.2));
              calc.amount += shieldBonusDmg;
              localUnits = localUnits.map((u) =>
                u.id === caster.id ? { ...u, shield: Math.max(0, u.shield - shieldBonusDmg) } : u
              );
              spawnPopup(curLeonidas.pos, `-${shieldBonusDmg} ESC → +${shieldBonusDmg}`, 'shield');
              addLog(
                `${caster.name} consume ${shieldBonusDmg} de escudo (20%) para sumar +${shieldBonusDmg} de daño adicional con ${spell.name}.`,
                'player',
                'fire'
              );
            }
          }

          const shieldAbs = Math.min(target.shield, calc.amount);
          const hpDmg = calc.amount - shieldAbs;
          let nextHp = Math.max(0, target.hp - hpDmg);
          const nextShield = target.shield - shieldAbs;

          const nextStatuses = [...target.statuses];
          if (spell.applyStatus) {
            const chance = spell.statusChance ?? 1;
            if (Math.random() < chance) {
              const idx = nextStatuses.findIndex((s) => s.type === spell.applyStatus!.type);
              if (idx >= 0) nextStatuses[idx] = { ...spell.applyStatus };
              else nextStatuses.push({ ...spell.applyStatus });
              if (spell.applyStatus.type === 'root') {
                spawnPopup(target.pos, `-${spell.applyStatus.value} PM`, 'status');
                addLog(`${target.name} pierde ${spell.applyStatus.value} PM (${spell.name}).`, 'player', spell.element);
              } else if (spell.applyStatus.type === 'pm_burn') {
                spawnPopup(target.pos, `QUEM. PM ${spell.applyStatus.turns}t`, 'status');
                addLog(
                  `${target.name} sufre Quemadura de PM (${spell.applyStatus.value} daño/PM al pasar turno · ${spell.applyStatus.turns}t).`,
                  'player',
                  'fire'
                );
              } else if (spell.applyStatus.type === 'poison') {
                spawnPopup(target.pos, `VENENO ${spell.applyStatus.value}/t (${spell.applyStatus.turns}t)`, 'status');
                addLog(
                  `${target.name} queda envenenado (${spell.applyStatus.value} daño al final del turno · ${spell.applyStatus.turns}t, no acumulable).`,
                  'player',
                  'earth'
                );
              } else if (spell.applyStatus.percentCurrentHp) {
                spawnPopup(target.pos, `QUEMA ${Math.round(spell.applyStatus.percentCurrentHp * 100)}%`, 'status');
              }
            }
          }

          // Akane's passive: Hoja Sangrante (+1 drop, shadow clone always +2, 50% +2 inside smoke; at 3 drops, bleeding knife burst: 70 + 10% current HP!)
          let bleedBurstDmg = 0;
          let bleedMarkCount = 0;
          let bleedDoubleDrop = false;
          if (spell.appliesBleedMark && target.team === 'enemy') {
            const existingIdx = nextStatuses.findIndex((s) => s.type === 'bleed_mark');
            const prevCount = existingIdx >= 0 ? nextStatuses[existingIdx].value : 0;
            const casterInSmoke = isTileInSmoke(freshCaster.pos, smokeZoneRef.current, shurikenMarkRef.current);
            const addDrops = freshCaster.isShadowClone || spell.cloneCopyAction ? 2 : casterInSmoke && Math.random() < 0.5 ? 2 : 1;
            if (addDrops === 2) bleedDoubleDrop = true;
            const nextCount = prevCount + addDrops;
            if (nextCount >= 3) {
              if (existingIdx >= 0) nextStatuses.splice(existingIdx, 1);
              bleedBurstDmg = 70 + equipAtkBonus + Math.round(target.hp * 0.1);
              nextHp = Math.max(0, nextHp - bleedBurstDmg);
            } else {
              bleedMarkCount = nextCount;
              if (existingIdx >= 0) {
                nextStatuses[existingIdx] = { type: 'bleed_mark', turns: 99, value: nextCount };
              } else {
                nextStatuses.push({ type: 'bleed_mark', turns: 99, value: nextCount });
              }
            }
          }

          // Nyx's Alquimia de Estados: prime elemental states & trigger all 6 unique elemental reactions!
          let reactionTitle = '';
          let reactionBonusDmg = 0;
          let reactionVfx: VfxKind | null = null;
          let reactionSplashDmg = 0;
          let reactionSplashEl: Spell['element'] = spell.element;
          let geyserTiles: GridPos[] = [];
          let geyserHitOthers: Unit[] = [];
          let geyserTotalHits = 0;
          let primedElemLabel = '';
          let triggeredElementalCombo = false;

          if (target.team === 'enemy' && (spell.appliesElementStatus || spell.detonateReactionAction)) {
            const elemIdx = nextStatuses.findIndex((s) => s.type === 'elem_mark');
            const prevEl = elemIdx >= 0 ? nextStatuses[elemIdx].element : undefined;

            const upsertStatus = (st: StatusEffect) => {
              const sIdx = nextStatuses.findIndex((s) => s.type === st.type);
              if (sIdx >= 0) nextStatuses[sIdx] = { ...st };
              else nextStatuses.push({ ...st });
            };

            if (spell.detonateReactionAction && prevEl) {
              nextStatuses.splice(elemIdx, 1);
              reactionBonusDmg = Math.round(38 * catalizadorMult);
              reactionTitle =
                reactionCombosAtCast > 0
                  ? `¡CATALIZADOR +${reactionCombosAtCast * 20}%!`
                  : '¡CATALIZADOR!';
              reactionVfx = 'elem_convergence';
              upsertStatus({ type: 'vulnerable', turns: 2, value: 20 });
              nextHp = Math.max(0, nextHp - reactionBonusDmg);
            } else if (spell.appliesElementStatus) {
              const newEl = spell.appliesElementStatus;
              if (prevEl && prevEl !== newEl) {
                triggeredElementalCombo = true;
                nextStatuses.splice(elemIdx, 1);
                const pair = [prevEl, newEl].sort().join('+');
                if (pair === 'fire+water') {
                  // Agua + Fuego -> GÉISER en área (Ojo de Topo / diamond2; si golpea a 2+, deja estado Agua en todos!)
                  reactionBonusDmg = 68 + Math.round(freshCaster.atk * 0.5);
                  geyserTiles = getAoeTiles(target.pos, 'diamond2');
                  const geyserSet = new Set(geyserTiles.map(posKey));
                  geyserHitOthers = localUnits.filter(
                    (u) => u.alive && u.team === 'enemy' && u.id !== target.id && geyserSet.has(posKey(u.pos))
                  );
                  geyserTotalHits = 1 + geyserHitOthers.length;
                  reactionTitle = geyserTotalHits >= 2 ? '¡GÉISER! AGUA' : '¡GÉISER!';
                  reactionVfx = 'reaction_geyser';
                  upsertStatus({ type: 'vulnerable', turns: 2, value: 20 });
                  if (geyserTotalHits >= 2) {
                    upsertStatus({ type: 'elem_mark', turns: 99, value: 1, element: 'water' });
                  }
                } else if (pair === 'earth+water') {
                  // Agua + Tierra -> GLACIAL (-2 PA!)
                  reactionBonusDmg = 38;
                  reactionTitle = '¡GLACIAL! -2 PA';
                  reactionVfx = 'reaction_glacial';
                  upsertStatus({ type: 'pa_loss', turns: 1, value: 2 });
                } else if (pair === 'earth+fire') {
                  // Tierra + Fuego -> MAGMA (-2 PM!)
                  reactionBonusDmg = 38;
                  reactionTitle = '¡MAGMA! -2 PM';
                  reactionVfx = 'reaction_magma';
                  upsertStatus({ type: 'root', turns: 2, value: 2 });
                } else if (pair === 'air+water') {
                  // Agua + Aire -> TORMENTA ELÉCTRICA (cadena!)
                  reactionBonusDmg = 48;
                  reactionSplashDmg = 28;
                  reactionSplashEl = 'air';
                  reactionTitle = '¡TORMENTA!';
                  reactionVfx = 'reaction_storm';
                } else if (pair === 'air+fire') {
                  // Fuego + Aire -> INFERNO (área + Quemadura!)
                  reactionBonusDmg = 45;
                  reactionSplashDmg = 26;
                  reactionSplashEl = 'fire';
                  reactionTitle = '¡INFERNO!';
                  reactionVfx = 'reaction_inferno';
                  upsertStatus({ type: 'burn', turns: 2, value: 18 });
                } else {
                  // Tierra + Aire -> TORMENTA DE ARENA (-25% daño + -1 PM!)
                  reactionBonusDmg = 36;
                  reactionTitle = '¡ARENA! -25% · -1 PM';
                  reactionVfx = 'reaction_sandstorm';
                  upsertStatus({ type: 'frost', turns: 2, value: 25 });
                  upsertStatus({ type: 'root', turns: 2, value: 1 });
                }
                nextHp = Math.max(0, nextHp - reactionBonusDmg);
              } else {
                const elemObj: StatusEffect = { type: 'elem_mark', turns: 99, value: 1, element: newEl };
                if (elemIdx >= 0) nextStatuses[elemIdx] = elemObj;
                else nextStatuses.push(elemObj);
                primedElemLabel =
                  newEl === 'water' ? 'AGUA' : newEl === 'fire' ? 'FUEGO' : newEl === 'earth' ? 'TIERRA' : 'AIRE';
              }
            }
          }

          localUnits = localUnits.map((u) => {
            if (u.id === target.id) {
              return { ...u, hp: nextHp, shield: nextShield, alive: nextHp > 0, statuses: nextStatuses };
            }
            if (u.id === freshCaster.id) {
              const nextLastEl = u.archetype === 'elemental_mage' ? spell.element : u.lastElementCast;
              const nextCombos = triggeredElementalCombo ? (u.reactionCombos ?? 0) + 1 : u.reactionCombos;
              if (spell.maxCastsPerTarget && target.team === 'enemy') {
                const prevHits = u.hitsByTarget ?? {};
                return {
                  ...u,
                  lastElementCast: nextLastEl,
                  reactionCombos: nextCombos,
                  hitsByTarget: { ...prevHits, [target.id]: (prevHits[target.id] ?? 0) + 1 },
                };
              }
              return { ...u, lastElementCast: nextLastEl, reactionCombos: nextCombos };
            }
            return u;
          });

          flashUnit(target.id);

          // Colt's Ataúd Maldito: mirror 100% of damage dealt to the coffin to up to 4 enemies inside its 3-tile glyph!
          if (target.isColtCoffin && calc.amount > 0) {
            const chainedEnemies = localUnits
              .filter(
                (u) =>
                  u.alive &&
                  u.team === 'enemy' &&
                  manhattan(u.pos, target.pos) <= 3
              )
              .sort((a, b) => manhattan(a.pos, target.pos) - manhattan(b.pos, target.pos))
              .slice(0, 4);
            if (chainedEnemies.length > 0) {
              const chainSet = new Set(chainedEnemies.map((c) => c.id));
              spawnVfx(
                'coffin_chain_transfer',
                'fire',
                target.pos,
                chainedEnemies[0].pos,
                chainedEnemies.map((c) => c.pos)
              );
              triggerHeavyShake();
              sfx.fire();
              localUnits = localUnits.map((u) => {
                if (!chainSet.has(u.id)) return u;
                const cShield = Math.min(u.shield, calc.amount);
                const cHpDmg = calc.amount - cShield;
                const cNextHp = Math.max(0, u.hp - cHpDmg);
                return { ...u, hp: cNextHp, shield: u.shield - cShield, alive: cNextHp > 0 };
              });
              chainedEnemies.forEach((ce) => {
                flashUnit(ce.id);
                spawnPopup(ce.pos, `-${calc.amount} CADENA`, 'crit');
              });
              addLog(
                `¡Las cadenas del Ataúd Maldito transmiten ${calc.amount} de daño a ${chainedEnemies.length} enemigo(s)!`,
                'player',
                'fire'
              );
            }
          }

          // Colt's Tiro Rebote (or legacy Bala de Cañón): bounce to nearest other enemy
          // With shotgun bullets (>0): +125% more damage (x2.25). Without bullets (0): same damage as first target.
          if ((spell.coltCannonBounce || spell.coltRicochetSpell) && calc.amount > 0) {
            const bounceTarget = localUnits
              .filter((u) => u.alive && u.team === 'enemy' && u.id !== target.id)
              .sort((a, b) => manhattan(a.pos, target.pos) - manhattan(b.pos, target.pos))[0];
            if (bounceTarget) {
              const hasBullets = (freshCaster.shotgunAmmo ?? 0) > 0;
              const bounceDmg = spell.coltRicochetSpell
                ? hasBullets
                  ? Math.round(calc.amount * 2.25)
                  : calc.amount
                : calc.amount * 2;
              spawnVfx('colt_cannon_bounce', 'fire', freshCaster.pos, bounceTarget.pos, [target.pos, bounceTarget.pos]);
              triggerHeavyShake();
              sfx.gunshot('yellow');
              localUnits = localUnits.map((u) => {
                if (u.id !== bounceTarget.id) return u;
                const bShield = Math.min(u.shield, bounceDmg);
                const bHpDmg = bounceDmg - bShield;
                const bNextHp = Math.max(0, u.hp - bHpDmg);
                return { ...u, hp: bNextHp, shield: u.shield - bShield, alive: bNextHp > 0 };
              });
              flashUnit(bounceTarget.id);
              const bouncePopup = spell.coltRicochetSpell
                ? hasBullets
                  ? `¡REBOTE +125%! -${bounceDmg}`
                  : `¡REBOTE! -${bounceDmg}`
                : `¡REBOTE ×2! -${bounceDmg}`;
              spawnPopup(bounceTarget.pos, bouncePopup, 'crit');
              addLog(
                spell.coltRicochetSpell
                  ? hasBullets
                    ? `¡Tiro Rebote golpea a ${bounceTarget.name} con ${bounceDmg} de daño (+125% por balas de escopeta)!`
                    : `¡Tiro Rebote golpea a ${bounceTarget.name} con ${bounceDmg} de daño (mismo daño, sin balas)!`
                  : `¡Bala de Cañón rebota en ${bounceTarget.name} infligiendo ${bounceDmg} de daño (+100%)!`,
                'player',
                'fire'
              );
            } else {
              spawnVfx('colt_cannon_bounce', 'fire', freshCaster.pos, target.pos, [target.pos]);
            }
          }

          // Morwen's Contagio: spread poison up to 3 other enemies within radius 3!
          if (spell.sporeContagion && target.team === 'enemy') {
            const spreadTargets = localUnits
              .filter(
                (u) =>
                  u.alive &&
                  u.team === 'enemy' &&
                  u.id !== target.id &&
                  manhattan(u.pos, target.pos) <= 3
              )
              .sort((a, b) => manhattan(a.pos, target.pos) - manhattan(b.pos, target.pos))
              .slice(0, 3);
            if (spreadTargets.length > 0) {
              const spreadIds = new Set(spreadTargets.map((s) => s.id));
              spawnVfx(
                'spore_contagion',
                'earth',
                target.pos,
                target.pos,
                spreadTargets.map((s) => s.pos)
              );
              localUnits = localUnits.map((u) => {
                if (!spreadIds.has(u.id)) return u;
                const filtered = u.statuses.filter((s) => s.type !== 'poison');
                return { ...u, statuses: [...filtered, { type: 'poison', turns: 3, value: 16 }] };
              });
              spreadTargets.forEach((st) => spawnPopup(st.pos, '¡CONTAGIO 16/t!', 'status'));
              addLog(
                `¡Contagio propaga veneno desde ${target.name} a ${spreadTargets.length} enemigo(s) cercano(s)!`,
                'player',
                'earth'
              );
            }
          }

          if (calc.isCrit || usedPortal || reactionVfx || spell.aoe !== 'single' || spell.wavePush || timingOutcome?.zone === 'yellow' || timingOutcome?.zone === 'green') {
            triggerShake();
          }

          if (reactionVfx && reactionBonusDmg > 0) {
            if (reactionVfx === 'reaction_geyser' || reactionVfx === 'reaction_glacial') {
              triggerHeavyShake();
            }
            if (reactionVfx === 'reaction_geyser') sfx.water();
            else if (reactionVfx === 'reaction_glacial') sfx.water();
            else if (reactionVfx === 'reaction_magma') sfx.earth();
            else if (reactionVfx === 'reaction_inferno') sfx.fire();
            else sfx.air();
            spawnVfx(
              reactionVfx,
              reactionVfx === 'reaction_geyser' ? 'water' : spell.element,
              target.pos,
              target.pos,
              reactionVfx === 'reaction_geyser' ? geyserTiles : undefined
            );
            spawnPopup(target.pos, reactionTitle, 'status');
            spawnPopup(target.pos, `-${reactionBonusDmg}`, 'crit');
            addLog(
              reactionVfx === 'reaction_geyser'
                ? geyserTotalHits >= 2
                  ? `¡Géiser de ${freshCaster.name} golpea a ${geyserTotalHits} objetivos en área (-${reactionBonusDmg}) y deja el estado AGUA en todos!`
                  : `¡Géiser de ${freshCaster.name} estalla en ${target.name} (-${reactionBonusDmg} + Vulnerable)!`
                : spell.detonateReactionAction && reactionCombosAtCast > 0
                  ? `¡${reactionTitle} en ${target.name} (-${reactionBonusDmg} daño extra, +${reactionCombosAtCast * 20}% por ${reactionCombosAtCast} comb.)!`
                  : `¡Reacción elemental en ${target.name}: ${reactionTitle} (-${reactionBonusDmg} daño extra)!`,
              'player',
              reactionVfx === 'reaction_geyser' ? 'water' : spell.element
            );
            if (reactionVfx === 'reaction_geyser' && geyserHitOthers.length > 0) {
              for (const gEnemy of geyserHitOthers) {
                const curG = localUnits.find((u) => u.id === gEnemy.id && u.alive);
                if (!curG) continue;
                const gAbs = Math.min(curG.shield, reactionBonusDmg);
                const gHp = Math.max(0, curG.hp - (reactionBonusDmg - gAbs));
                const gStatuses = [...curG.statuses].filter((s) => s.type !== 'vulnerable');
                gStatuses.push({ type: 'vulnerable', turns: 2, value: 20 });
                if (geyserTotalHits >= 2) {
                  const emIdx = gStatuses.findIndex((s) => s.type === 'elem_mark');
                  const waterMark: StatusEffect = { type: 'elem_mark', turns: 99, value: 1, element: 'water' };
                  if (emIdx >= 0) gStatuses[emIdx] = waterMark;
                  else gStatuses.push(waterMark);
                }
                localUnits = localUnits.map((u) =>
                  u.id === curG.id
                    ? { ...u, hp: gHp, shield: curG.shield - gAbs, alive: gHp > 0, statuses: gStatuses }
                    : u
                );
                flashUnit(curG.id);
                spawnPopup(curG.pos, geyserTotalHits >= 2 ? 'ESTADO AGUA' : 'GÉISER', 'status');
                spawnPopup(curG.pos, `-${reactionBonusDmg}`, 'crit');
              }
            } else if (reactionSplashDmg > 0) {
              for (const nPos of neighbors4(target.pos)) {
                const adjEn = unitAt(nPos, localUnits);
                if (!adjEn || adjEn.team !== 'enemy' || adjEn.id === target.id || !adjEn.alive) continue;
                const spAbs = Math.min(adjEn.shield, reactionSplashDmg);
                const spHp = Math.max(0, adjEn.hp - (reactionSplashDmg - spAbs));
                localUnits = localUnits.map((u) =>
                  u.id === adjEn.id ? { ...u, hp: spHp, shield: adjEn.shield - spAbs, alive: spHp > 0 } : u
                );
                spawnVfx(reactionSplashEl === 'fire' ? 'explosion' : 'lightning', reactionSplashEl, target.pos, nPos);
                spawnPopup(nPos, `-${reactionSplashDmg}`, 'damage');
              }
            }
          } else if (primedElemLabel) {
            spawnPopup(target.pos, `ESTADO ${primedElemLabel}`, 'status');
          }

          const suffix =
            calc.elementRelation === 'weak'
              ? ' ▲'
              : calc.elementRelation === 'resist'
                ? ' ▼'
                : '';
          const timingBadge = timingOutcome && timingOutcome.bonusText ? ` ${timingOutcome.bonusText}` : '';
          if (spell.detonateReactionAction && !reactionVfx && reactionCombosAtCast > 0) {
            spawnPopup(target.pos, `CATALIZADOR +${reactionCombosAtCast * 20}%`, 'status');
          }
          spawnPopup(
            target.pos,
            `-${calc.amount}${calc.isCrit ? '!' : ''}${timingBadge}${suffix}`,
            calc.isCrit || calc.sweetSpot50Pct >= 98 || isTargetCurrentHpPct || timingOutcome?.zone === 'yellow' ? 'crit' : 'damage'
          );

          if (isTargetCurrentHpPct) {
            triggerShake();
            addLog(
              `${freshCaster.name} conecta ${spell.name} e inflige -${calc.amount} (${Math.round((spell.targetCurrentHpDmgPct ?? 0) * 100)}% de la vida actual de ${target.name}).`,
              'player',
              'fire'
            );
          } else if (calc.sweetSpot50Pct >= 98) {
            triggerShake();
            spawnPopup(freshCaster.pos, '¡PUNTO 50%! ×2', 'crit');
            addLog(`¡Pulso del 50% al máximo! ${freshCaster.name} golpea con ×2.0 de daño.`, 'player', 'fire');
          } else if (calc.sweetSpot50Pct >= 25) {
            spawnPopup(freshCaster.pos, `PULSO +${calc.sweetSpot50Pct}%`, 'status');
          }

          if (bleedBurstDmg > 0) {
            triggerShake();
            sfx.fire();
            spawnVfx('bleed_dagger_burst', 'fire', target.pos, target.pos);
            spawnPopup(target.pos, `${bleedDoubleDrop ? '×2 GOTAS · ' : ''}SANGRADO`, 'status');
            spawnPopup(target.pos, `-${bleedBurstDmg}!`, 'crit');
            addLog(
              `¡3 marcas de sangre en ${target.name}${bleedDoubleDrop ? ' (Doble marca)' : ''}! Cuchillo sangrante (-${bleedBurstDmg}, 70 + 10% de su Vida Actual).`,
              'player',
              'fire'
            );
          } else if (bleedMarkCount > 0) {
            spawnPopup(target.pos, `${bleedDoubleDrop ? 'DOBLE ' : ''}GOTA ${bleedMarkCount}/3`, 'status');
            if (bleedDoubleDrop) {
              addLog(`¡${freshCaster.name} aplica 2 marcas de sangre a ${target.name}!`, 'player', 'air');
            }
          }

          if (spell.lifestealRatio) {
            totalLifesteal += Math.round(calc.amount * spell.lifestealRatio);
          }

          if (spell.shieldPercentOnHit && calc.amount > 0) {
            const portalCount = usedPortal ? (via?.length ?? 2) : 0;
            const shieldPct =
              portalCount >= 4 ? 1.0 : portalCount === 3 ? 0.85 : portalCount === 2 ? 0.65 : 0.5;
            const shieldBonus = Math.max(1, Math.round(calc.amount * shieldPct));
            const casterNow = localUnits.find((u) => u.id === freshCaster.id);
            if (casterNow && casterNow.alive) {
              localUnits = localUnits.map((u) =>
                u.id === freshCaster.id ? { ...u, shield: u.shield + shieldBonus } : u
              );
              sfx.shield();
              spawnPopup(casterNow.pos, `ESCUDO +${shieldBonus}`, 'shield');
              addLog(
                `${casterNow.name} gana +${shieldBonus} de escudo (${Math.round(shieldPct * 100)}%${portalCount >= 2 ? ` · ${portalCount} portales` : ''}).`,
                'player',
                'earth'
              );
            }
          }

          addLog(
            `${caster.name} usa ${spell.name} en ${target.name} (-${calc.amount}${spell.wavePush ? `, empuja ${effectivePush}` : ''}${timingOutcome && timingOutcome.bonusText ? `, ${timingOutcome.label}` : ''}${usedPortal ? `, portal x${portalMult.toFixed(2)}` : ''}${calc.elementRelation === 'weak' ? ', ¡efectivo!' : ''}).`,
            usedPortal ? 'portal' : 'player',
            spell.element
          );

          // Coordinated Perro Bestia extra bite whenever Torin hits with Lanza Colmillos!
          if (spell.id === 'lanza_colmillos') {
            const hound = localUnits.find(
              (u) => u.isSummon && u.archetype === 'beast_hound' && u.ownerId === freshCaster.id && u.alive
            );
            const curTarget = localUnits.find((u) => u.id === target.id);
            if (hound && curTarget && curTarget.alive) {
              await sleep(160);
              if (battleTokenRef.current !== token) return;
              triggerAttackAnim(hound.id);
              sfx.beastBite();
              spawnVfx('beast_big_bite', 'earth', hound.pos, curTarget.pos);
              if (curTarget.statuses.some((s) => s.type === 'invulnerable')) {
                const willFly = curTarget.dragonVariant === 'griffin_gold_boss';
                localUnits = localUnits.map((u) =>
                  u.id === curTarget.id
                    ? {
                        ...u,
                        statuses: u.statuses.filter((s) => s.type !== 'invulnerable'),
                        ...(willFly ? { airborne: true } : {}),
                      }
                    : u
                );
                setUnits(localUnits);
                sfx.shield();
                spawnPopup(curTarget.pos, 'INMUNIDAD ROTA', 'shield');
                addLog(`¡El Perro Bestia rompe la Invulnerabilidad de ${curTarget.name}!`, 'player', 'earth');
                if (willFly) {
                  sfx.air();
                  spawnVfx('griffin_sky_buff', 'air', curTarget.pos, curTarget.pos);
                  spawnPopup(curTarget.pos, '¡ALZA EL VUELO!', 'status');
                  addLog(
                    `¡Al perder su Invulnerabilidad, ${curTarget.name} alza el vuelo! En su turno caerá en picada con daño ×2.`,
                    'enemy',
                    'air'
                  );
                }
              } else {
                const biteCalc = computeDamage({
                  baseDamage: 38,
                  attacker: hound,
                  defender: curTarget,
                  element: 'earth',
                  distance: 1,
                });
                const bShieldAbs = Math.min(curTarget.shield, biteCalc.amount);
                const bNextHp = Math.max(0, curTarget.hp - (biteCalc.amount - bShieldAbs));
                localUnits = localUnits.map((u) =>
                  u.id === curTarget.id
                    ? { ...u, hp: bNextHp, shield: curTarget.shield - bShieldAbs, alive: bNextHp > 0 }
                    : u
                );
                setUnits(localUnits);
                flashUnit(curTarget.id);
                triggerShake();
                spawnPopup(curTarget.pos, `MORDISCO -${biteCalc.amount}!`, 'crit');
                addLog(
                  `¡El Perro Bestia se lanza con Torin y muerde a ${curTarget.name} (-${biteCalc.amount} extra)!`,
                  'player',
                  'earth'
                );
              }
            }
          }

          // Push / Pull physics (with collision & destructible Spartan Wall bonus damage!)
          const movedTarget = localUnits.find((u) => u.id === target.id);
          if (movedTarget && movedTarget.alive && (effectivePush > 0 || spell.pullDistance || spell.pullToCenter)) {
            const origin = spell.pullToCenter || spell.pushFromCenter ? finalPos : freshCaster.pos;
            const origDx = movedTarget.pos.x - origin.x;
            const origDy = movedTarget.pos.y - origin.y;
            const awayX = Math.abs(origDx) >= Math.abs(origDy) ? (origDx === 0 ? 1 : Math.sign(origDx)) : 0;
            const awayY = Math.abs(origDx) >= Math.abs(origDy) ? 0 : Math.sign(origDy);

            const distArg =
              effectivePush > 0
                ? effectivePush
                : spell.pullDistance
                  ? -spell.pullDistance
                  : -1;
            if (!(spell.pullToCenter && tile.x === finalPos.x && tile.y === finalPos.y)) {
              const res = resolvePushPull(
                origin,
                movedTarget,
                distArg,
                localUnits,
                activeObstaclesRef.current,
                localBombs,
                localWalls
              );
              localUnits = localUnits.map((u) =>
                u.id === movedTarget.id ? { ...u, pos: res.finalPos } : u
              );

              // Trigger Tymador Glyph Wall damage on every glyph tile crossed while pushed/pulled!
              if (movedTarget.team === 'enemy' && res.path.length > 0 && localBombs.length >= 2) {
                const ownerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? freshCaster.atk;
                const gTiles = computeBombGlyphs(localBombs, activeObstaclesRef.current, ownerAtk).tiles;
                for (const stepped of res.path) {
                  const gTile = gTiles.get(posKey(stepped));
                  if (!gTile) continue;
                  const curT = localUnits.find((u) => u.id === movedTarget.id);
                  if (!curT || !curT.alive) break;
                  const shieldAbs = Math.min(curT.shield, gTile.damage);
                  const nextHp = Math.max(0, curT.hp - (gTile.damage - shieldAbs));
                  localUnits = localUnits.map((u) =>
                    u.id === movedTarget.id
                      ? { ...u, hp: nextHp, shield: curT.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                      : u
                  );
                  triggerShake();
                  spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, stepped, stepped);
                  spawnPopup(stepped, `GLIFO -${gTile.damage} · -15%`, 'crit');
                  addLog(`¡${curT.name} atraviesa un Glifo (${gTile.isDiagonal ? 'diagonal' : 'recto'}) (-${gTile.damage} y -15% daño)!`, 'player', gTile.element);
                }
              }

              // Collision damage scales by push distance: 1 tile = 15%, 2 tiles = 25%, 3 tiles = 40%, 4+ = 50%
              const pushTiles = Math.abs(distArg);
              const colPct =
                pushTiles === 1 ? 0.15 : pushTiles === 2 ? 0.25 : pushTiles === 3 ? 0.4 : 0.5;
              const colPctLabel = `${Math.round(colPct * 100)}%`;

              // Spartan Wall shatter collision: destroys wall, deals scaled collision + 25% wall bonus + fixed pushDmg, grants bonus leap!
              if (res.hitWall) {
                const brokenWall = res.hitWall;
                localWalls = localWalls.filter((w) => w.id !== brokenWall.id);
                wallsChanged = true;

                const curM = localUnits.find((u) => u.id === movedTarget.id);
                if (curM && curM.alive) {
                  const baseColDmg = Math.round(calc.amount * colPct);
                  const wallBonusDmg = Math.round(calc.amount * 0.25);
                  const pushBonus = freshCaster.pushDmg ?? 0;
                  const totalWallDmg = Math.max(1, baseColDmg + wallBonusDmg + pushBonus);
                  const wShieldAbs = Math.min(curM.shield, totalWallDmg);
                  const wNextHp = Math.max(0, curM.hp - (totalWallDmg - wShieldAbs));
                  localUnits = localUnits.map((u) =>
                    u.id === movedTarget.id
                      ? { ...u, hp: wNextHp, shield: curM.shield - wShieldAbs, alive: wNextHp > 0 }
                      : u
                  );
                  sfx.earth();
                  triggerShake();
                  spawnVfx('quake', 'earth', brokenWall.pos, brokenWall.pos);
                  spawnPopup(brokenWall.pos, `CHOQUE + MURO -${totalWallDmg}`, 'crit');
                  addLog(
                    `¡${curM.name} choca contra el Muro Espartano, lo destruye (-${totalWallDmg}: ${colPctLabel} [${baseColDmg}] + 25% muro [${wallBonusDmg}]${pushBonus > 0 ? ` + Empuje [${pushBonus}]` : ''}) y desbloquea Salto de Falange!`,
                    'player',
                    'earth'
                  );
                  if (spell.shieldOnCollision && totalWallDmg > 0) {
                    const casterNow = localUnits.find((u) => u.id === freshCaster.id);
                    if (casterNow && casterNow.alive) {
                      localUnits = localUnits.map((u) =>
                        u.id === freshCaster.id ? { ...u, shield: u.shield + totalWallDmg } : u
                      );
                      spawnPopup(casterNow.pos, `ESCUDO +${totalWallDmg}`, 'shield');
                      addLog(`${casterNow.name} gana +${totalWallDmg} de escudo por el daño de colisión.`, 'player', 'earth');
                    }
                  }
                }
                localUnits = localUnits.map((u) =>
                  u.id === brokenWall.ownerId
                    ? { ...u, bonusLeapCharges: (u.bonusLeapCharges ?? 0) + 1 }
                    : u
                );
              } else if (res.collisions > 0 && distArg > 0) {
                const curM = localUnits.find((u) => u.id === movedTarget.id);
                const pushBonus = freshCaster.pushDmg ?? 0;
                const baseColDmg = Math.round(calc.amount * colPct);
                const colDmg = Math.max(1, baseColDmg + pushBonus);
                let totalCollisionDealt = 0;
                if (curM && curM.alive) {
                  totalCollisionDealt += colDmg;
                  const cShieldAbs = Math.min(curM.shield, colDmg);
                  const cHp = Math.max(0, curM.hp - (colDmg - cShieldAbs));
                  localUnits = localUnits.map((u) =>
                    u.id === movedTarget.id ? { ...u, hp: cHp, shield: curM.shield - cShieldAbs, alive: cHp > 0 } : u
                  );
                  triggerShake();
                  spawnPopup(res.finalPos, `CHOQUE -${colDmg}`, 'collision');
                  addLog(
                    `¡Daño de colisión contra ${curM.name} (-${colDmg}: ${colPctLabel} [${baseColDmg}]${pushBonus > 0 ? ` + Empuje [${pushBonus}]` : ''})!`,
                    'player',
                    'air'
                  );
                }
                if (res.collidedUnit && res.collidedUnit.team === 'enemy') {
                  const otherDmg = Math.round(colDmg * 0.65);
                  totalCollisionDealt += otherDmg;
                  const oShieldAbs = Math.min(res.collidedUnit.shield, otherDmg);
                  const oHp = Math.max(0, res.collidedUnit.hp - (otherDmg - oShieldAbs));
                  localUnits = localUnits.map((u) =>
                    u.id === res.collidedUnit!.id ? { ...u, hp: oHp, shield: res.collidedUnit!.shield - oShieldAbs, alive: oHp > 0 } : u
                  );
                  spawnPopup(res.collidedUnit.pos, `-${otherDmg}`, 'collision');
                }
                if (spell.shieldOnCollision && totalCollisionDealt > 0) {
                  const casterNow = localUnits.find((u) => u.id === freshCaster.id);
                  if (casterNow && casterNow.alive) {
                    localUnits = localUnits.map((u) =>
                      u.id === freshCaster.id ? { ...u, shield: u.shield + totalCollisionDealt } : u
                    );
                    spawnPopup(casterNow.pos, `ESCUDO +${totalCollisionDealt}`, 'shield');
                    addLog(`${casterNow.name} gana +${totalCollisionDealt} de escudo por el daño de colisión.`, 'player', 'earth');
                  }
                }
              }

              // Kairo's Meia Lua de Sangre: advance the exact number of tiles the enemy was pushed
              if (spell.followPush && res.path.length > 0 && movedTarget.team === 'enemy') {
                const casterNow = localUnits.find((u) => u.id === freshCaster.id);
                if (casterNow && casterNow.alive) {
                  let curPos: GridPos = { ...casterNow.pos };
                  for (let s = 0; s < res.path.length; s++) {
                    const nextStep: GridPos = { x: curPos.x + awayX, y: curPos.y + awayY };
                    if (
                      !inBounds(nextStep) ||
                      isObstacle(nextStep, activeObstaclesRef.current) ||
                      wallAt(nextStep, localWalls) ||
                      bombAt(nextStep, localBombs) ||
                      unitAt(nextStep, localUnits)
                    ) {
                      break;
                    }
                    curPos = nextStep;
                  }
                  if (curPos.x !== casterNow.pos.x || curPos.y !== casterNow.pos.y) {
                    const movedDist = manhattan(casterNow.pos, curPos);
                    localUnits = localUnits.map((u) =>
                      u.id === freshCaster.id ? { ...u, pos: curPos } : u
                    );
                    spawnVfx('wind', spell.element, casterNow.pos, curPos);
                    spawnPopup(curPos, `AVANZA ${movedDist}`, 'portal');
                    addLog(
                      `${casterNow.name} avanza ${movedDist} casilla${movedDist === 1 ? '' : 's'} tras la patada.`,
                      'player',
                      spell.element
                    );
                  }
                }
              }

              // Zephir's Dragón de Viento: rebound laterally off the target to a free adjacent tile
              if (spell.windBounceDashStrike && movedTarget.team === 'enemy') {
                const casterNow = localUnits.find((u) => u.id === freshCaster.id);
                if (casterNow && casterNow.alive) {
                  const perpCandidates: GridPos[] = [
                    { x: casterNow.pos.x - awayY, y: casterNow.pos.y + awayX },
                    { x: casterNow.pos.x + awayY, y: casterNow.pos.y - awayX },
                    { x: casterNow.pos.x - awayX, y: casterNow.pos.y - awayY },
                  ].filter(
                    (p) =>
                      inBounds(p) &&
                      !isObstacle(p, activeObstaclesRef.current) &&
                      !wallAt(p, localWalls) &&
                      !bombAt(p, localBombs) &&
                      !unitAt(p, localUnits)
                  );
                  if (perpCandidates.length > 0) {
                    const reboundPos = perpCandidates[0];
                    localUnits = localUnits.map((u) =>
                      u.id === freshCaster.id ? { ...u, pos: reboundPos, windDistance: (u.windDistance ?? 0) + 1 } : u
                    );
                    spawnVfx('wind', 'air', casterNow.pos, reboundPos);
                    spawnPopup(reboundPos, '¡REBOTE!', 'portal');
                  }
                }
              }

              // Spawn destructible Spartan Wall right behind the enemy after pull finishes!
              if (spell.spawnWallBehind) {
                const behindPos: GridPos = { x: res.finalPos.x + awayX, y: res.finalPos.y + awayY };
                if (
                  inBounds(behindPos) &&
                  !isObstacle(behindPos, activeObstaclesRef.current) &&
                  !unitAt(behindPos, localUnits) &&
                  !bombAt(behindPos, localBombs) &&
                  !wallAt(behindPos, localWalls)
                ) {
                  const newWall: SpartanWall = {
                    id: nextId('wall'),
                    pos: behindPos,
                    ownerId: freshCaster.id,
                    element: 'earth',
                  };
                  localWalls = [...localWalls, newWall];
                  wallsChanged = true;
                  sfx.earth();
                  spawnVfx('spartan_wall_slam', 'earth', behindPos, behindPos);
                  triggerShake();
                  spawnPopup(behindPos, '¡MURO!', 'shield');
                  addLog(`¡Se alza un Muro Espartano detrás de ${movedTarget.name}!`, 'player', 'earth');
                }
              }
            }
          }
        }
      }

      // Increment infinite-scaling spell stacks (e.g. Colt's Castigo +50% forever this battle)
      if (spell.infiniteScalePct && hitAnyEnemy) {
        const curStacks = freshCaster.spellStacks?.[spell.id] ?? 0;
        const nextStacks = curStacks + 1;
        const pctTotal = Math.round(nextStacks * spell.infiniteScalePct * 100);
        localUnits = localUnits.map((u) =>
          u.id === freshCaster.id
            ? { ...u, spellStacks: { ...(u.spellStacks ?? {}), [spell.id]: nextStacks } }
            : u
        );
        spawnPopup(freshCaster.pos, `${spell.name.toUpperCase()} +${pctTotal}%`, 'portal');
        addLog(
          `${freshCaster.name} carga ${spell.name}: próximo uso infligirá +${pctTotal}% de daño (∞).`,
          'player',
          spell.element
        );
      }

      if (wallsChanged) {
        spartanWallsRef.current = localWalls;
        setSpartanWalls(localWalls);
      }

      if (movedAnyBomb) {
        setBombs(localBombs);
        // Immediately hurt enemies standing inside any newly formed/shifted glyph!
        const ownerAtk = localUnits.find((u) => u.archetype === 'rogue' && u.alive)?.atk ?? freshCaster.atk;
        const gRes = computeBombGlyphs(localBombs, activeObstaclesRef.current, ownerAtk);
        for (const lnk of gRes.links) {
          if (!movedBombIds.has(lnk.from.id) && !movedBombIds.has(lnk.to.id)) continue;
          for (const gtPos of lnk.tiles) {
            const gTile = gRes.tiles.get(posKey(gtPos));
            const occ = unitAt(gtPos, localUnits);
            if (occ && occ.team === 'enemy' && gTile) {
              const shieldAbs = Math.min(occ.shield, gTile.damage);
              const nextHp = Math.max(0, occ.hp - (gTile.damage - shieldAbs));
              localUnits = localUnits.map((u) =>
                u.id === occ.id
                  ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses, gTile.element) }
                  : u
              );
              flashUnit(occ.id);
              triggerShake();
              spawnVfx(gTile.element === 'fire' ? 'explosion' : 'storm', gTile.element, gtPos, gtPos);
              spawnPopup(gtPos, `GLIFO -${gTile.damage} · -15%`, 'crit');
              addLog(`${occ.name} queda atrapado en el Glifo (-${gTile.damage} y -15% daño).`, 'player', gTile.element);
            }
          }
        }
      }

      if (!hitAnyEnemy && !movedAnyBomb && spell.id === 'patada_tactica') {
        addLog(`${caster.name} lanza ${spell.name} al aire.`, 'player', spell.element);
      }

      if (totalLifesteal > 0) {
        const curCaster = localUnits.find((u) => u.id === caster.id);
        if (curCaster) {
          const healed = Math.min(curCaster.maxHp - curCaster.hp, totalLifesteal);
          if (healed > 0) {
            localUnits = localUnits.map((u) =>
              u.id === caster.id ? { ...u, hp: u.hp + healed } : u
            );
            sfx.heal();
            spawnPopup(caster.pos, `+${healed} PV`, 'heal');
          }
        }
      }

      if (spell.sporeRainAction) {
        const rainTiles = getAoeTiles(finalPos, 'diamond2').filter(
          (t) =>
            !obstacles.some((o) => o.x === t.x && o.y === t.y) &&
            !unitAt(t, localUnits)
        );
        spawnVfx('spore_rain', 'air', finalPos, finalPos, getAoeTiles(finalPos, 'diamond2'));
        const toSpawn = rainTiles.slice(0, 2);
        if (toSpawn.length > 0) {
          const existingMush = localUnits.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === caster.id);
          const mushHp = Math.max(85, Math.round(caster.maxHp * 0.4));
          const created = toSpawn.map((pos) => ({
            id: nextId('mush'),
            name: 'Hongo Maldito',
            title: 'Esporas · Veneno r1',
            team: 'player' as const,
            archetype: 'spore_mushroom' as const,
            isSummon: true,
            isSporeMushroom: true,
            ownerId: caster.id,
            element: 'earth' as const,
            pos: { ...pos },
            facing: 'right' as const,
            hp: mushHp,
            maxHp: mushHp,
            shield: 0,
            pa: 0,
            maxPa: 0,
            pm: 0,
            maxPm: 0,
            atk: 0,
            level: caster.level,
            portrait: GAME_ASSETS.sporeNecromancerPortrait,
            statuses: [],
            cooldowns: {},
            alive: true,
          }));
          const combined = [...existingMush, ...created];
          const keepIds = new Set(combined.slice(-15).map((m) => m.id));
          localUnits = [
            ...localUnits.filter((u) => !(u.isSporeMushroom && u.ownerId === caster.id)),
            ...combined.filter((m) => keepIds.has(m.id)),
          ];
          created.forEach((m) => spawnPopup(m.pos, '¡HONGO BROTA!', 'portal'));
          addLog(`Lluvia de Esporas hace brotar ${created.length} Hongo(s) Maldito(s).`, 'player', 'earth');
        }
      }

      if (spell.sporeInfestZoneAction) {
        const zoneTiles = getAoeTiles(finalPos, 'diamond2');
        const newZone: InfestedZone = {
          id: nextId('infest'),
          ownerId: caster.id,
          center: { ...finalPos },
          tiles: zoneTiles,
          turnsLeft: 3,
          poisonValue: 18,
          tickDamage: 22,
        };
        const nextZones = [...infestedZonesRef.current, newZone];
        infestedZonesRef.current = nextZones;
        setInfestedZones(nextZones);
        sfx.water();
        spawnVfx('spore_cloud', 'water', finalPos, finalPos, zoneTiles);
        spawnPopup(finalPos, '¡ZONA INFESTADA (3t)!', 'portal');
        addLog(
          `${caster.name} infesta el área (radio 2) durante 3 turnos: cada enemigo dentro sufre 22 daño y Veneno (18/t).`,
          'player',
          'water'
        );
      }

      setUnits(localUnits);
      await sleep(280);
      if (battleTokenRef.current !== token) return;

      const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
      if (outcome === 'stage_clear') {
        sfx.victory();
        setPhase('stage_clear');
        return;
      }
      if (outcome === 'victory') {
        applyVictoryRewards(dungeon);
        setPhase('victory');
        return;
      }
      if (outcome === 'defeat') {
        sfx.defeat();
        setPhase('defeat');
        return;
      }

      setPhase('player_turn');
    },
    [addLog, applyVictoryRewards, checkBattleOutcome, dungeon, flashUnit, spawnPopup, spawnVfx, stageIdx, triggerAttackAnim, triggerHeavyShake, triggerShake]
  );

  const lockTimingShot = useCallback(() => {
    const current = timingShotRef.current;
    if (!current || current.locked) return;
    const lockedValue = timingValueRef.current;
    const result = evaluateTimingShot(lockedValue);
    const caster = unitsRef.current.find((u) => u.id === current.casterId && u.alive);
    if (!caster) {
      setTimingShot(null);
      return;
    }

    sfx.click();
    if (result.zone === 'yellow') {
      triggerHeavyShake();
    }
    setTimingShot({
      ...current,
      locked: true,
      lockedValue,
      lockedZone: result.zone,
    });

    const token = battleTokenRef.current;
    setTimeout(() => {
      if (battleTokenRef.current !== token) return;
      setTimingShot(null);
      handleCastSpell(caster, current.spell, current.targetPos, result);
    }, 420);
  }, [handleCastSpell, triggerHeavyShake]);

  const confirmPendingCast = useCallback(() => {
    if (!pendingCastPos || phase !== 'player_turn' || !activeUnit || activeUnit.team !== 'player' || !selectedSpell) {
      setPendingCastPos(null);
      return;
    }
    const targetPos = pendingCastPos;
    setPendingCastPos(null);
    if (selectedSpell.timingShot) {
      sfx.selectSpell();
      setUnits((prev) =>
        prev.map((u) =>
          u.id === activeUnit.id
            ? {
                ...u,
                facing: targetPos.x > u.pos.x ? 'right' : targetPos.x < u.pos.x ? 'left' : u.facing,
              }
            : u
        )
      );
      setSelectedSpellId(null);
      setTimingShot({
        casterId: activeUnit.id,
        spell: selectedSpell,
        targetPos,
        locked: false,
        lockedValue: null,
        lockedZone: null,
      });
      return;
    }
    handleCastSpell(activeUnit, selectedSpell, targetPos);
  }, [activeUnit, handleCastSpell, pendingCastPos, phase, selectedSpell]);

  const cancelPendingCast = useCallback(() => {
    sfx.click();
    setPendingCastPos(null);
  }, []);

  const handleClickTile = useCallback(
    (pos: GridPos) => {
      if (timingShotRef.current) {
        lockTimingShot();
        return;
      }
      if (inspectedUnitId) {
        setInspectedUnitId(null);
      }
      if (phase !== 'player_turn' || !activeUnit || activeUnit.team !== 'player') return;

      if (selectedSpell) {
        const isValid = spellTargets.some((t) => t.x === pos.x && t.y === pos.y);
        if (isValid) {
          // Lock the chosen tile and ask confirmation with ✓ / ✕
          sfx.click();
          setPendingCastPos(pos);
        } else {
          setPendingCastPos(null);
          setSelectedSpellId(null);
        }
        return;
      }

      const moveInfo = reachableTiles.get(posKey(pos));
      if (moveInfo) {
        handleMoveAlongPath(activeUnit.id, moveInfo.path, moveInfo.cost, moveInfo.viaPortal);
      }
    },
    [activeUnit, handleMoveAlongPath, inspectedUnitId, lockTimingShot, phase, reachableTiles, selectedSpell, spellTargets]
  );

  // Keyboard shortcuts during battle: 1-5 spells, Space end turn (or fire duel shot), Enter confirm cast, Escape cancel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'battle') return;
      if (timingShotRef.current) {
        if (!timingShotRef.current.locked) {
          if (e.code === 'Space' || e.key === 'Enter') {
            e.preventDefault();
            lockTimingShot();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setTimingShot(null);
          }
        }
        return;
      }
      if (phase === 'prep') {
        const num = Number(e.key);
        if (num >= 1 && num <= 4) {
          e.preventDefault();
          handleSelectPrepFormation(num);
          return;
        }
        const upper = e.key.toUpperCase();
        if (upper === 'A' || upper === 'B' || upper === 'C') {
          e.preventDefault();
          handleSelectObstacleOption(upper as 'A' | 'B' | 'C');
          return;
        }
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          startBattleFromPrep();
          return;
        }
        return;
      }
      if (phase !== 'player_turn' || !activeHeroDef || !activeUnit) return;
      if (e.key === 'Escape') {
        if (inspectedUnitId) {
          setInspectedUnitId(null);
        } else if (pendingCastPos) {
          setPendingCastPos(null);
        } else {
          setSelectedSpellId(null);
        }
        return;
      }
      if (e.key === 'Enter' && pendingCastPos) {
        e.preventDefault();
        confirmPendingCast();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        sfx.click();
        advanceTurn();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= 5) {
        const sp = activeHeroDef.spells[num - 1];
        if (!sp) return;
        const cd = activeUnit.cooldowns[sp.id] ?? 0;
        const hasBeast = unitsRef.current.some(
          (u) => u.isSummon && u.archetype === 'beast_hound' && u.ownerId === activeUnit.id && u.alive
        );
        const isFused = Boolean(activeUnit.beastFormTurns && activeUnit.beastFormTurns > 0);
        const beastBlocked =
          (sp.summonBeastAction && isFused) ||
          ((sp.buffBeastAction || sp.fuseBeastAction) && (!hasBeast || isFused));
        const castLimitHit = Boolean(sp.maxCastsPerTurn && (activeUnit.spellCastsThisTurn?.[sp.id] ?? 0) >= sp.maxCastsPerTurn);
        if (cd > 0 || activeUnit.pa < sp.paCost || beastBlocked || castLimitHit) return;
        sfx.selectSpell();
        setSelectedSpellId((prev) => (prev === sp.id ? null : sp.id));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeHeroDef, activeUnit, advanceTurn, confirmPendingCast, handleSelectObstacleOption, handleSelectPrepFormation, inspectedUnitId, lockTimingShot, pendingCastPos, phase, screen, startBattleFromPrep]);

  // Economy & equipment handlers

  const handleBuyRelic = (relicId: string) => {
    const relic = RELICS.find((r) => r.id === relicId);
    if (!relic || progression.gold < relic.cost || progression.ownedRelics.includes(relicId)) return;
    sfx.heal();
    setProgression((prev) => ({
      ...prev,
      gold: prev.gold - relic.cost,
      ownedRelics: [...prev.ownedRelics, relicId],
    }));
  };

  const handleEquipItem = (heroId: string, slot: EquipmentSlot, itemId: string | null) => {
    if (itemId) {
      const item = RELICS.find((r) => r.id === itemId);
      const heroLevel = progression.heroes[heroId]?.level ?? 1;
      if (item && heroLevel < (item.minLevel ?? 1)) return;
    }
    sfx.click();
    setProgression((prev) => {
      const heroProg = prev.heroes[heroId];
      const nextEquipment = { ...heroProg.equipment, [slot]: itemId };
      return {
        ...prev,
        heroes: {
          ...prev.heroes,
          [heroId]: {
            ...heroProg,
            relicId: nextEquipment.rune ?? nextEquipment.relic ?? null,
            equipment: nextEquipment,
          },
        },
      };
    });
  };

  const handleBuyLevelUp = (heroId: string) => {
    const heroProg = progression.heroes[heroId];
    if (!heroProg) return;
    const cost = goldCostForNextLevel(heroProg.level);
    if (progression.gold < cost) return;
    sfx.levelUp();
    setProgression((prev) => {
      const cur = prev.heroes[heroId];
      if (!cur) return prev;
      const curCost = goldCostForNextLevel(cur.level);
      if (prev.gold < curCost) return prev;
      return {
        ...prev,
        gold: prev.gold - curCost,
        heroes: {
          ...prev.heroes,
          [heroId]: {
            ...cur,
            level: cur.level + 1,
            xp: 0,
          },
        },
      };
    });
  };

  const handleResetHeroLevel = (heroId: string) => {
    sfx.click();
    setProgression((prev) => {
      const cur = prev.heroes[heroId];
      if (!cur) return prev;
      // Safely unequip items requiring level > 1 (items remain in ownedRelics)
      const nextEquipment = { ...cur.equipment };
      (['helmet', 'chest', 'boots', 'relic', 'rune'] as EquipmentSlot[]).forEach((slot) => {
        const id = nextEquipment[slot];
        if (!id) return;
        const item = RELICS.find((r) => r.id === id);
        if (item && (item.minLevel ?? 1) > 1) {
          nextEquipment[slot] = null;
        }
      });
      return {
        ...prev,
        heroes: {
          ...prev.heroes,
          [heroId]: {
            ...cur,
            level: 1,
            xp: 0,
            relicId: nextEquipment.rune ?? nextEquipment.relic ?? null,
            equipment: nextEquipment,
          },
        },
      };
    });
  };

  const handleSelectSecondHero = (heroId: string | null) => {
    sfx.click();
    setProgression((prev) => {
      if (!heroId) {
        return { ...prev, secondHeroId: null };
      }
      if (heroId === prev.selectedHeroId) return prev;
      const firstLvl = prev.heroes[prev.selectedHeroId]?.level ?? 1;
      const secondLvl = prev.heroes[heroId]?.level ?? 1;
      if (firstLvl < DUO_REQUIRED_LEVEL || secondLvl < DUO_REQUIRED_LEVEL) return prev;
      return { ...prev, secondHeroId: heroId };
    });
  };

  const toggleMute = () => {
    setProgression((prev) => ({ ...prev, muted: !prev.muted }));
  };

  // Compute active Tymador glyph walls count for display
  const activeGlyphCount = useMemo(() => {
    if (activeUnit?.archetype !== 'rogue' || bombs.length < 2) return 0;
    return computeBombGlyphs(bombs, obstacles, activeUnit.atk).links.length;
  }, [activeUnit, bombs, obstacles]);

  const isUnicornBattle =
    dungeon.id.includes('unicornio') ||
    dungeon.id === 'claro_bestias_niv11' ||
    dungeon.id === 'claro_bestias_niv12' ||
    dungeon.id === 'arboleda_alce_niv13' ||
    dungeon.id === 'pradera_tigre_niv14';
  const isShadowBattle =
    dungeon.id === 'valle_sombras_niv16' ||
    dungeon.id === 'valle_sombras_niv17' ||
    dungeon.id === 'bosque_eclipse_niv18' ||
    dungeon.id === 'bosque_eclipse_niv19' ||
    dungeon.id === 'mazmorra_sombras_eclipse';
  const isHeavenBattle =
    dungeon.id === 'puertas_cielo_luz_niv21' ||
    dungeon.id === 'puertas_cielo_luz_niv22' ||
    dungeon.id === 'pasillos_luz_niv23' ||
    dungeon.id === 'pasillos_luz_niv24' ||
    dungeon.id === 'mazmorra_cielo_luz';
  const isDragonBattle = !dungeon.id.includes('grifo') && !isUnicornBattle && !isShadowBattle && !isHeavenBattle;
  const isGoldTempleBattle = dungeon.id === 'mazmorra_grifo_dorado';
  const isDragonWorldZone =
    worldZoneId === 'map_west' || worldZoneId === 'map_east' || worldZoneId === 'map_dungeon';
  const showVolcanoBackdrop =
    (screen === 'battle' && isDragonBattle) || (screen === 'world' && isDragonWorldZone);
  const showGoldTempleBackdrop = screen === 'battle' && isGoldTempleBattle;
  const showHeavenBackdrop =
    (screen === 'battle' && isHeavenBattle) ||
    (screen === 'world' &&
      (worldZoneId === 'map_heaven_gates' ||
        worldZoneId === 'map_heaven_halls' ||
        worldZoneId === 'map_heaven_sanctum'));
  const showShadowBackdrop =
    (screen === 'battle' && isShadowBattle) ||
    (screen === 'world' &&
      (worldZoneId === 'map_shadows_valley' ||
        worldZoneId === 'map_shadows_forest' ||
        worldZoneId === 'map_shadows_citadel'));
  const showUnicornBackdrop =
    (screen === 'battle' && isUnicornBattle) ||
    (screen === 'world' &&
      (worldZoneId === 'map_unicorns_crystal' ||
        worldZoneId === 'map_unicorns_lunar' ||
        worldZoneId === 'map_unicorns_solar' ||
        worldZoneId === 'map_unicorns_dungeon'));

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-hidden">
      {/* Full-bleed sky / volcanic magma / golden temple / unicorn sanctuary / shadow eclipse / heavenly light backdrop */}
      <div className="fixed inset-0 -z-10">
        <img
          src={
            showHeavenBackdrop
              ? GAME_ASSETS.heavenArenaBackdrop
              : showShadowBackdrop
                ? GAME_ASSETS.shadowArenaBackdrop
                : showUnicornBackdrop
                  ? GAME_ASSETS.unicornArenaBackdrop
                  : showGoldTempleBackdrop
                    ? GAME_ASSETS.goldTempleBackdrop
                    : showVolcanoBackdrop
                      ? GAME_ASSETS.volcanoArenaBackdrop
                      : GAME_ASSETS.arenaBackdrop
          }
          alt=""
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover transition-all duration-500 ${
            showHeavenBackdrop
              ? 'blur-[3px] scale-105 brightness-105'
              : showShadowBackdrop
                ? 'blur-[2px] scale-105 brightness-95'
                : showUnicornBackdrop
                  ? 'blur-[2.5px] scale-105 brightness-95'
                  : showVolcanoBackdrop
                    ? 'blur-[4px] scale-105 brightness-75'
                    : showGoldTempleBackdrop
                      ? 'blur-[2.5px] scale-105 brightness-95'
                      : ''
          }`}
        />
        <div
          className={`absolute inset-0 transition-colors duration-500 ${
            showHeavenBackdrop
              ? 'bg-gradient-to-b from-[#fef9c3]/32 via-[#bae6fd]/16 to-[#92400e]/28'
              : showShadowBackdrop
                ? 'bg-gradient-to-b from-[#1e1b4b]/55 via-[#3b0764]/20 to-[#090714]/72'
                : showUnicornBackdrop
                  ? 'bg-gradient-to-b from-[#e0e7ff]/28 via-[#c4b5fd]/14 to-[#312e81]/48'
                  : showGoldTempleBackdrop
                    ? 'bg-gradient-to-b from-[#fff3c4]/28 via-[#f59e0b]/12 to-[#78350f]/48'
                    : showVolcanoBackdrop
                      ? 'bg-gradient-to-b from-[#2b0c06]/65 via-[#1c0804]/45 to-[#140503]/78'
                      : screen === 'battle'
                        ? 'bg-gradient-to-b from-[#0e2d42]/35 via-transparent to-[#0f2334]/55'
                        : 'bg-gradient-to-b from-[#0d273a]/52 via-[#0f2d42]/32 to-[#0b1f2e]/68'
          }`}
        />
      </div>

      {/* Top Bar Contract (3 zones) — hidden on title screen for clean full-viewport splash */}
      {screen !== 'title' && (
        <header className="relative z-20 flex items-center justify-between gap-3 md:gap-6 px-3 md:px-5 h-11 bg-[#221812]/90 backdrop-blur-sm border-b-2 border-[#120c09] text-[#fbf4e4]">
          <button
            onClick={() => {
              sfx.click();
              setTimingShot(null);
              setActiveWorldEncounter(null);
              setScreen('title');
            }}
            className="font-display text-lg font-bold tracking-tight text-[#ffe8ad] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Drakoa
          </button>

          <nav className="flex items-center gap-3.5 sm:gap-4 text-xs sm:text-sm font-semibold text-[#ede2cc]">
            <button
              onClick={() => {
                sfx.click();
                setTimingShot(null);
                setActiveWorldEncounter(null);
                setScreen('title');
              }}
              className="hover:text-[#ffd166] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Personajes
            </button>
            <button
              onClick={() => {
                sfx.click();
                setActiveWorldEncounter(null);
                setScreen('world');
              }}
              className={`hover:text-[#ffd166] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'world' ? 'text-[#ffd166] underline underline-offset-4' : ''
              }`}
            >
              Mundo 1
            </button>
            {screen === 'battle' && (
              <button
                onClick={() => {
                  sfx.click();
                  setShowLog((v) => !v);
                }}
                className="hover:text-[#ffd166] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Registro</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs sm:text-sm font-bold text-[#fde047] flex items-center gap-1 tabular-nums whitespace-nowrap">
              <Coins className="w-3.5 h-3.5" />
              {progression.gold}
            </span>
            <button
              onClick={toggleMute}
              aria-label={progression.muted ? 'Activar sonido' : 'Silenciar'}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#f3e6cb] cursor-pointer"
            >
              {progression.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>
      )}

      {/* TITLE SCREEN */}
      {screen === 'title' && (
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 text-center">
          <div className="max-w-4xl w-full space-y-7 animate-fade-in-scale">
            <div className="space-y-3">
              <h1 className="font-display text-5xl sm:text-6xl md:text-7xl font-extrabold text-[#fff8e6] drop-shadow-[0_5px_0_#382112] tracking-tight">
                Drakoa
              </h1>
              <p className="text-base sm:text-lg font-medium text-[#fff4dd] max-w-xl mx-auto drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)]">
                Combate táctico por turnos con un tymador de bombas, una maga de portales, un pistolero del Oeste y un señor de la bestia que se fusiona en Hombre Bestia.
              </p>
            </div>

            {/* 4 Hero Selector Cards (Choose 1 playable champion) */}
            <div className="space-y-2.5">
              <p className="text-xs sm:text-sm font-bold text-[#ffe8a8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                Toca o mantén un personaje para ver sus habilidades
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5 max-w-6xl mx-auto">
                {HEROES.map((h) => {
                  const selected = progression.selectedHeroId === h.id;
                  const clearHold = () => {
                    if (heroHoldTimerRef.current !== null) {
                      window.clearTimeout(heroHoldTimerRef.current);
                      heroHoldTimerRef.current = null;
                    }
                  };
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onPointerDown={() => {
                        heroHoldFiredRef.current = false;
                        clearHold();
                        heroHoldTimerRef.current = window.setTimeout(() => {
                          heroHoldFiredRef.current = true;
                          sfx.selectSpell();
                          setProgression((prev) => ({
                            ...prev,
                            selectedHeroId: h.id,
                            secondHeroId: prev.secondHeroId === h.id ? null : prev.secondHeroId,
                          }));
                          setPreviewHeroId(h.id);
                        }, 320);
                      }}
                      onPointerUp={clearHold}
                      onPointerCancel={clearHold}
                      onPointerLeave={clearHold}
                      onClick={() => {
                        if (heroHoldFiredRef.current) {
                          heroHoldFiredRef.current = false;
                          return;
                        }
                        sfx.selectSpell();
                        setProgression((prev) => ({
                          ...prev,
                          selectedHeroId: h.id,
                          secondHeroId: prev.secondHeroId === h.id ? null : prev.secondHeroId,
                        }));
                        setPreviewHeroId(h.id);
                      }}
                      className={`panel-parchment rounded-2xl p-2 sm:p-2.5 flex flex-col items-center gap-2 transition-transform cursor-pointer ${
                        selected
                          ? 'ring-4 ring-[#fde047] -translate-y-1.5 shadow-[0_8px_20px_rgba(253,224,71,0.35)]'
                          : 'opacity-80 hover:opacity-100 hover:-translate-y-1'
                      }`}
                    >
                      <div className="w-full aspect-square rounded-xl overflow-hidden border-2 border-[#3c2b1f] bg-[#2a1f18]">
                        <img
                          src={h.portrait}
                          alt={h.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="text-center pb-0.5">
                        <div className="font-display font-bold text-sm sm:text-base text-[#2b1d14] leading-tight">
                          {h.name}
                        </div>
                        <div className="text-[11px] font-semibold text-[#6b4f3d] truncate">
                          {selected ? 'Ver habilidades' : h.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary CTA */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
              <button
                onClick={() => {
                  sfx.selectSpell();
                  setActiveWorldEncounter(null);
                  setScreen('world');
                }}
                className="btn-tactile px-8 py-3.5 rounded-2xl bg-[#c9382b] text-[#fffaf0] font-display text-xl font-bold border-3 border-[#3b1c0f] shadow-[0_5px_0_#3b1c0f] cursor-pointer"
              >
                Entrar a Mundo 1 (
                {isDuoActive(progression) && progression.secondHeroId
                  ? `${getHeroDef(progression.selectedHeroId).name} + ${getHeroDef(progression.secondHeroId).name}`
                  : getHeroDef(progression.selectedHeroId).name}
                )
              </button>
            </div>
          </div>
        </main>
      )}

      {/* OPEN-WORLD MUNDO 1 SCREEN */}
      {screen === 'world' && (
        <main className="flex-1 overflow-hidden">
          <WorldMapView
            progression={progression}
            zoneId={worldZoneId}
            onZoneChange={(nextZone, entryPos) => {
              setWorldZoneId(nextZone);
              setWorldPlayerPos(entryPos);
            }}
            playerPos={worldPlayerPos}
            onPlayerPosChange={setWorldPlayerPos}
            defeatedIds={worldDefeatedIds}
            respawnAt={worldRespawnAt}
            nowMs={nowMs}
            onResetEncounters={() => setWorldRespawnAt({})}
            onOpenShop={(tier) => {
              sfx.click();
              setShopTier(tier);
            }}
            onOpenInventory={() => {
              sfx.click();
              setInventoryOpen(true);
            }}
            onStartEncounter={(enc) => {
              const curLevel = progressionRef.current.heroes[progressionRef.current.selectedHeroId]?.level ?? 1;
              if (enc.requiredLevel && curLevel < enc.requiredLevel) return;
              setActiveWorldEncounter(enc);
              activeWorldEncounterRef.current = enc;
              setupBattleStage(enc.dungeonId, enc.stageIdx);
            }}
          />
        </main>
      )}

      {/* TACTICAL BATTLE SCREEN */}
      {screen === 'battle' && (
        <main className="flex-1 flex flex-col justify-between relative overflow-hidden">
          {/* Top Battle Strip: Turn Order + Stage Info */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 md:px-5 pt-2">
            <div className="panel-wood rounded-xl px-3.5 py-1.5 text-[#fbf4e4] flex flex-wrap items-center gap-3">
              <div>
                <div className="text-[11px] font-semibold text-[#f3cb78] leading-tight">
                  {dungeon.name} · {stage.subtitle}
                </div>
                <div className="font-display text-sm font-bold leading-tight">
                  {stage.name} · {phase === 'prep' ? 'Preparación' : `Turno ${round}`}
                </div>
                <div className="text-[10.5px] font-semibold text-[#d6c3a3] leading-tight">
                  Muros: {activeObstacleLayout.label}
                </div>
              </div>
              {activeUnit && (
                <div className="pl-3 border-l border-white/15 flex items-center gap-3 text-xs sm:text-sm font-extrabold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-[#60a5fa]">
                    <Sparkles className="w-4 h-4" />
                    {activeUnit.pa}/{activeUnit.maxPa} PA
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#34d399]">
                    <Footprints className="w-4 h-4" />
                    {activeUnit.pm}/{activeUnit.maxPm} PM
                  </span>
                </div>
              )}
              {portals.length > 0 && (() => {
                const activeCount = getActivePortals(portals, units).length;
                return (
                  <div className="pl-3 border-l border-white/15 text-xs font-bold text-[#67e8f9] tabular-nums">
                    Portales: {activeCount}/{portals.length} activos
                  </div>
                );
              })()}
            </div>

            {/* Initiative / Turn Order Portraits */}
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
              {turnOrder.map((id, idx) => {
                const u = units.find((unit) => unit.id === id);
                if (!u || !u.alive) return null;
                const isAct = idx === turnCursor;
                const isSpellActive = phase === 'player_turn' && Boolean(selectedSpell);
                const canTargetFromBar =
                  isSpellActive && spellTargets.some((t) => t.x === u.pos.x && t.y === u.pos.y);
                return (
                  <button
                    key={id}
                    type="button"
                    onPointerDown={() => {
                      portraitHoldFiredRef.current = false;
                      clearPortraitHold();
                      portraitHoldTimerRef.current = window.setTimeout(() => {
                        portraitHoldFiredRef.current = true;
                        setInspectedUnitId(u.id);
                      }, 380);
                    }}
                    onPointerUp={clearPortraitHold}
                    onPointerCancel={clearPortraitHold}
                    onClick={() => {
                      if (portraitHoldFiredRef.current) {
                        portraitHoldFiredRef.current = false;
                        return;
                      }
                      if (canTargetFromBar) handleClickTile(u.pos);
                    }}
                    onMouseEnter={() => {
                      if (canTargetFromBar) setHoverPos(u.pos);
                    }}
                    onMouseLeave={() => {
                      clearPortraitHold();
                      if (canTargetFromBar) setHoverPos(null);
                    }}
                    title={`${u.name} (${u.hp}/${u.maxHp} PV) · Mantén presionado para ver estadísticas${canTargetFromBar ? ' · Clic para lanzar hechizo' : ''}`}
                    className={`relative w-10 h-10 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                      canTargetFromBar
                        ? 'ring-2 ring-[#fde047] border-[#fde047] shadow-[0_0_12px_rgba(253,224,71,0.9)] cursor-crosshair scale-105 hover:scale-110'
                        : isAct
                          ? 'scale-110 border-[#fde047] shadow-[0_0_12px_rgba(253,224,71,0.75)] cursor-default'
                          : u.team === 'player'
                            ? `border-[#34d399]/80 cursor-default ${isSpellActive ? 'opacity-45' : 'opacity-85'}`
                            : `border-[#f87171]/80 cursor-default ${isSpellActive ? 'opacity-45' : 'opacity-85'}`
                    } ${u.team === 'player' ? 'bg-[#2a1f18]' : 'bg-[#3b1c17]'}`}
                  >
                    {u.portrait ? (
                      <img
                        src={u.portrait}
                        alt={u.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ElementIcon element={u.element} className="w-5 h-5" />
                      </div>
                    )}
                    <div
                      className="absolute bottom-0 left-0 right-0 h-1"
                      style={{ backgroundColor: u.team === 'player' ? '#22c55e' : '#ef4444' }}
                    >
                      <div
                        className="h-full bg-black/50 ml-auto"
                        style={{ width: `${Math.max(0, 100 - (u.hp / u.maxHp) * 100)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Isometric Arena Center */}
          <div
            className="flex-1 min-h-[300px] px-1 md:px-4 flex items-center justify-center"
            onContextMenu={(e) => {
              e.preventDefault();
              setSelectedSpellId(null);
            }}
          >
            <IsometricBoard
              biome={dungeon.biome}
              units={units}
              obstacles={obstacles}
              portals={portals}
              bombs={bombs}
              spartanWalls={spartanWalls}
              smokeZone={smokeZone}
              infestedZones={infestedZones}
              tideMarkers={tideMarkers}
              shurikenMark={shurikenMark}
              carrots={carrots}
              activeUnitId={activeUnitId}
              selectedSpell={selectedSpell}
              reachableTiles={reachableTiles}
              spellTargets={spellTargets}
              hoverPos={hoverPos}
              onHoverTile={setHoverPos}
              onClickTile={handleClickTile}
              popups={popups}
              vfxList={vfxList}
              shaking={shaking}
              heavyShaking={heavyShaking}
              isPlayerTurn={phase === 'player_turn'}
              timingShot={timingShot}
              timingValueRef={timingValueRef}
              pendingCastPos={pendingCastPos}
              onConfirmCast={confirmPendingCast}
              onCancelCast={cancelPendingCast}
              onInspectUnit={(uid) => {
                sfx.click();
                setInspectedUnitId(uid);
              }}
              isPrepPhase={phase === 'prep'}
              prepFormations={mapPrepFormations}
              selectedPrepId={selectedPrepId}
              onSelectPrepFormation={handleSelectPrepFormation}
              isDragonArena={isDragonBattle}
              isGoldTempleArena={isGoldTempleBattle}
            />
            {timingShot && !timingShot.locked && (
              <div
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  lockTimingShot();
                }}
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  lockTimingShot();
                }}
                className="fixed inset-0 z-30 cursor-crosshair"
                aria-label="Disparar"
              />
            )}
          </div>

          {/* Unit Stats Inspection Card (shown when holding an ally or enemy) */}
          {inspectedUnitId && (() => {
            const target = units.find((u) => u.id === inspectedUnitId && u.alive);
            if (!target) return null;
            const hpPct = Math.max(0, Math.min(100, (target.hp / Math.max(1, target.maxHp)) * 100));
            const statusEntries: Array<{ key: string; label: string; detail: string; isBuff: boolean }> = [];
            if (target.shield > 0) {
              statusEntries.push({
                key: 'shield',
                label: 'Escudo',
                detail: `+${target.shield} PV`,
                isBuff: true,
              });
            }
            if (target.eagleEyeTurns && target.eagleEyeTurns > 0) {
              statusEntries.push({
                key: 'eagleEye',
                label: 'Ojo de Halcón',
                detail: `+3 Alc · +15% daño · Sin LdV · ${target.eagleEyeTurns}t`,
                isBuff: true,
              });
            }
            if (target.beastFormTurns && target.beastFormTurns > 0) {
              statusEntries.push({
                key: 'beastForm',
                label: 'Hombre Bestia',
                detail: `+50% daño · ${target.beastFormTurns}t`,
                isBuff: true,
              });
            }
            if (target.airborne) {
              statusEntries.push({
                key: 'airborne',
                label: 'En el aire',
                detail: 'En su turno cae en picada (×2 daño básico)',
                isBuff: true,
              });
            }
            target.statuses.forEach((st, idx) => {
              if (st.type === 'burn') {
                statusEntries.push({
                  key: `burn-${idx}`,
                  label: 'Quemadura',
                  detail: `-${st.value} PV/t · ${st.turns}t`,
                  isBuff: false,
                });
              } else if (st.type === 'frost') {
                statusEntries.push({
                  key: `frost-${idx}`,
                  label: 'Debilitado',
                  detail: `-${st.value}% daño · ${st.turns}t`,
                  isBuff: false,
                });
              } else if (st.type === 'root') {
                statusEntries.push({
                  key: `root-${idx}`,
                  label: 'Reducción PM',
                  detail: `-${st.value} PM · ${st.turns}t`,
                  isBuff: false,
                });
              } else if (st.type === 'vulnerable') {
                statusEntries.push({
                  key: `vuln-${idx}`,
                  label: 'Vulnerable',
                  detail: `+${st.value}% daño recib. · ${st.turns}t`,
                  isBuff: false,
                });
              } else if (st.type === 'fury') {
                statusEntries.push({
                  key: `fury-${idx}`,
                  label: 'Furia',
                  detail: `+${st.value}% daño · ${st.turns}t`,
                  isBuff: true,
                });
              } else if (st.type === 'pa_loss') {
                statusEntries.push({
                  key: `pa_loss-${idx}`,
                  label: 'Pérdida de PA',
                  detail: `-${st.value} PA · ${st.turns}t`,
                  isBuff: false,
                });
              } else if (st.type === 'elem_mark' && st.element) {
                const eLbl =
                  st.element === 'water' ? 'Agua' : st.element === 'fire' ? 'Fuego' : st.element === 'earth' ? 'Tierra' : 'Aire';
                statusEntries.push({
                  key: `elem_mark-${idx}`,
                  label: `Estado ${eLbl}`,
                  detail: 'Listo para reacción elemental',
                  isBuff: false,
                });
              } else if (st.type === 'griffin_buff') {
                statusEntries.push({
                  key: `gbuff-${idx}`,
                  label: 'Viento Arcano',
                  detail: `+1 PA · +1 PM · +${st.value}% daño · ${st.turns}t`,
                  isBuff: true,
                });
              } else if (st.type === 'invulnerable') {
                statusEntries.push({
                  key: `invuln-${idx}`,
                  label: 'Invulnerable',
                  detail: 'Bloquea 1 hechizo (luego se rompe)',
                  isBuff: true,
                });
              } else if (st.type === 'pm_burn') {
                const effPm = Math.max(1, target.pmSpentThisTurn ?? 0);
                statusEntries.push({
                  key: `pm_burn-${idx}`,
                  label: 'Quemadura (PM)',
                  detail: `Inicio y fin de su turno · ${st.value}/PM (${effPm} PM = ${st.value * effPm}) · ${st.turns}t`,
                  isBuff: false,
                });
              } else if (st.type === 'bleed_mark') {
                statusEntries.push({
                  key: `bleed-${idx}`,
                  label: `Sangrado (${st.value}/3)`,
                  detail: 'Al llegar a 3 marcas: cuchillo sangrante (70 + 10% vida actual)',
                  isBuff: false,
                });
              } else if (st.type === 'poison') {
                statusEntries.push({
                  key: `poison-${idx}`,
                  label: 'Veneno',
                  detail: `${st.value} daño al final de su turno · ${st.turns}t (no acumulable)`,
                  isBuff: false,
                });
              }
            });
            return (
              <aside className="fixed left-4 top-20 z-40 w-68 max-w-[90vw] panel-parchment rounded-2xl p-3.5 shadow-2xl border-2 border-[#3c2b1f]">
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#3c2b1f]/15">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl overflow-hidden border-2 shrink-0 flex items-center justify-center ${
                        target.team === 'player' ? 'border-[#16a34a] bg-[#2a1f18]' : 'border-[#dc2626] bg-[#3b1c17]'
                      }`}
                    >
                      {target.portrait ? (
                        <img
                          src={target.portrait}
                          alt={target.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <ElementIcon element={target.element} className="w-6 h-6" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-[#241710] truncate">{target.name}</div>
                      <div className="text-[11px] font-bold text-[#6e503c]">
                        {target.team === 'enemy'
                          ? target.isBoss
                            ? 'Jefe'
                            : 'Enemigo'
                          : target.isSummon
                            ? 'Invocación'
                            : `Aliado · Niv. ${target.level}`}
                        {' · '}
                        {ELEMENT_META[target.element].label}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedUnitId(null)}
                    className="p-0.5 text-[#5a4131] hover:text-black cursor-pointer"
                    aria-label="Cerrar estadísticas"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* HP bar */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-xs font-extrabold tabular-nums text-[#2b1d14] mb-1">
                    <span className="inline-flex items-center gap-1 text-[#b91c1c]">
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      Vida
                    </span>
                    <span>
                      {target.isShadowClone ? 'Sin vida (1 turno)' : (
                        <>
                          {target.hp}/{target.maxHp}
                          {target.shield > 0 && <span className="text-[#0369a1]"> (+{target.shield})</span>}
                        </>
                      )}
                    </span>
                  </div>
                  {!target.isShadowClone && (
                    <div className="h-2.5 rounded-full bg-[#2b1d14]/20 overflow-hidden border border-[#3c2b1f]/40">
                      <div
                        className={`h-full transition-all ${target.team === 'player' ? 'bg-[#16a34a]' : 'bg-[#dc2626]'}`}
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* PA / PM / ATQ */}
                <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-center tabular-nums">
                  <div className="rounded-lg bg-[#2563eb]/12 border border-[#2563eb]/30 py-1 px-1">
                    <div className="flex items-center justify-center gap-0.5 text-[10px] font-bold text-[#1d4ed8]">
                      <Sparkles className="w-3 h-3" /> PA
                    </div>
                    <div className="text-xs font-black text-[#1e3a8a]">
                      {target.pa}/{target.maxPa}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#059669]/12 border border-[#059669]/30 py-1 px-1">
                    <div className="flex items-center justify-center gap-0.5 text-[10px] font-bold text-[#047857]">
                      <Footprints className="w-3 h-3" /> PM
                    </div>
                    <div className="text-xs font-black text-[#064e3b]">
                      {target.pm}/{target.maxPm}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#b45309]/12 border border-[#b45309]/30 py-1 px-1">
                    <div className="flex items-center justify-center gap-0.5 text-[10px] font-bold text-[#92400e]">
                      <Swords className="w-3 h-3" /> ATQ
                    </div>
                    <div className="text-xs font-black text-[#78350f]">{target.atk}</div>
                  </div>
                </div>

                {/* Buffs & Debuffs */}
                <div className="mt-2.5 pt-2 border-t border-[#3c2b1f]/15">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#6e503c] mb-1">
                    Buffs y Debuffs
                  </div>
                  {statusEntries.length === 0 ? (
                    <div className="text-xs font-medium text-[#7c624e] italic">Sin estados activos</div>
                  ) : (
                    <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                      {statusEntries.map((entry) => (
                        <div
                          key={entry.key}
                          className={`flex items-center justify-between gap-2 text-[11px] rounded-lg px-2 py-1 border ${
                            entry.isBuff
                              ? 'bg-[#dcfce7]/80 border-[#16a34a]/40 text-[#14532d]'
                              : 'bg-[#fee2e2]/80 border-[#dc2626]/40 text-[#7f1d1d]'
                          }`}
                        >
                          <span className="font-extrabold inline-flex items-center gap-1 shrink-0">
                            {entry.key === 'shield' ? <Shield className="w-3 h-3" /> : null}
                            {entry.label}
                          </span>
                          <span className="font-semibold text-right leading-tight">{entry.detail}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </aside>
            );
          })()}

          {/* Compact Combat Log Drawer */}
          {showLog && (
            <aside className="fixed right-4 top-16 z-30 w-72 max-h-72 panel-parchment rounded-2xl p-3 flex flex-col">
              <div className="flex items-center justify-between pb-2 border-b border-[#3c2b1f]/15">
                <span className="font-display font-bold text-sm text-[#2b1d14]">Registro de Batalla</span>
                <button onClick={() => setShowLog(false)} className="text-[#5a4131] hover:text-black cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto space-y-1.5 pt-2 text-xs">
                {combatLog.map((entry) => (
                  <p
                    key={entry.id}
                    className={`leading-snug ${
                      entry.tone === 'portal'
                        ? 'text-[#0e7490] font-semibold'
                        : entry.tone === 'enemy'
                          ? 'text-[#991b1b]'
                          : entry.tone === 'player'
                            ? 'text-[#1e3a2f]'
                            : 'text-[#4d392b]'
                    }`}
                  >
                    {entry.text}
                  </p>
                ))}
              </div>
            </aside>
          )}

          {/* Bottom Tactile Command Dock */}
          <div className="relative z-20 px-2 md:px-5 pb-2.5">

            {phase === 'prep' ? (
              <div className="max-w-[1140px] mx-auto panel-parchment rounded-2xl p-3 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center justify-center xl:justify-start gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#6e503c] mr-1">
                    Espacio:
                  </span>
                  {mapPrepFormations.map((f) => {
                    const isSel = f.id === selectedPrepId;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleSelectPrepFormation(f.id)}
                        className={`btn-tactile px-3 py-2 rounded-xl border-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                          isSel
                            ? 'bg-[#0e7490] text-[#fef9c3] border-[#fde047] ring-2 ring-[#67e8f9] -translate-y-0.5 shadow-[0_3px_0_#083344]'
                            : 'bg-[#f5ead4] hover:bg-[#efe0c2] text-[#2c1e15] border-[#3c2b1f] shadow-[0_2px_0_#3c2b1f]'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center ${
                            isSel ? 'bg-[#fde047] text-[#083344]' : 'bg-[#3c2b1f] text-[#fef3c7]'
                          }`}
                        >
                          {f.id}
                        </span>
                        <span>{f.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#6e503c] mr-1">
                    Muros:
                  </span>
                  {obstacleOptions.map((opt) => {
                    const isSel = opt.code === activeObstacleLayout.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => handleSelectObstacleOption(opt.code)}
                        className={`btn-tactile px-2.5 py-2 rounded-xl border-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                          isSel
                            ? 'bg-[#92400e] text-[#fef9c3] border-[#fde047] ring-2 ring-[#fbbf24] -translate-y-0.5 shadow-[0_3px_0_#451a03]'
                            : 'bg-[#f5ead4] hover:bg-[#efe0c2] text-[#2c1e15] border-[#3c2b1f] shadow-[0_2px_0_#3c2b1f]'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md text-[11px] font-black flex items-center justify-center ${
                            isSel ? 'bg-[#fde047] text-[#451a03]' : 'bg-[#3c2b1f] text-[#fef3c7]'
                          }`}
                        >
                          {opt.code}
                        </span>
                        <span>{opt.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-center xl:justify-end shrink-0">
                  <button
                    type="button"
                    onClick={startBattleFromPrep}
                    className="btn-tactile px-5 py-2.5 rounded-xl bg-[#228b5e] hover:bg-[#1d7a51] text-white font-bold text-sm border-2 border-[#1b3a2b] shadow-[0_3px_0_#1b3a2b] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    ¡A Pelear!
                  </button>
                </div>
              </div>
            ) : (
            <div className="max-w-[1040px] mx-auto panel-parchment rounded-2xl p-2.5 md:p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              {/* Active Unit Summary */}
              {activeUnit ? (
                <div className="flex items-center gap-3 min-w-[230px] shrink-0">
                  <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-[#3c2b1f] bg-[#2a1f18] shrink-0">
                    {activeUnit.portrait ? (
                      <img
                        src={activeUnit.portrait}
                        alt={activeUnit.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ElementIcon element={activeUnit.element} className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-base text-[#241710] truncate">
                        {activeUnit.name}
                      </span>
                      <span className="text-xs font-semibold text-[#6e503c] truncate">
                        {activeUnit.team === 'enemy'
                          ? 'Turno enemigo'
                          : activeUnit.isSummon
                            ? activeUnit.archetype === 'shadow_clone'
                              ? 'Sombra · 1 turno · 50% eco'
                              : activeUnit.archetype === 'beast_hound'
                                ? 'Invocación · 2 hab.'
                                : 'Invocación · 4 PA'
                            : activeUnit.beastFormTurns && activeUnit.beastFormTurns > 0
                              ? `Hombre Bestia · ${activeUnit.beastFormTurns}t (+50%)`
                              : activeUnit.sporeFormTurns && activeUnit.sporeFormTurns > 0
                                ? `Forma Hongo · ${activeUnit.sporeFormTurns}t (+${activeUnit.fungalGrowth ?? 0} crec.)`
                                : activeUnit.eagleEyeTurns && activeUnit.eagleEyeTurns > 0
                                ? `Ojo de Halcón · ${activeUnit.eagleEyeTurns}t (+3 Alc)`
                                : activeUnit.archetype === 'elemental_mage'
                                  ? `Auras: ${activeUnit.elementalAuras?.length ?? 0}/4 (+${(activeUnit.elementalAuras?.length ?? 0) * 20}% Conv.)${activeUnit.lastElementCast ? ` · ${ELEMENT_META[activeUnit.lastElementCast].label}` : ''}`
                                  : isTileInSmoke(activeUnit.pos, smokeZone, shurikenMark)
                                    ? 'En humo · Sigilo · 50% ×2 gotas'
                                    : `Niv. ${activeUnit.level}`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-xs font-extrabold tabular-nums">
                      {activeUnit.isShadowClone ? (
                        <span className="inline-flex items-center gap-1 text-[#6d28d9]">
                          Sin vida · 1t
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#b91c1c]">
                          <Heart className="w-3.5 h-3.5 fill-current" />
                          {activeUnit.hp}/{activeUnit.maxHp}
                        </span>
                      )}
                      {activeUnit.shield > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#0369a1]">
                          <Shield className="w-3.5 h-3.5 fill-current" />
                          {activeUnit.shield}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 text-[#1d4ed8]">
                        <Sparkles className="w-3.5 h-3.5" />
                        {activeUnit.pa} PA
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[#047857]">
                        <Footprints className="w-3.5 h-3.5" />
                        {activeUnit.pm} PM
                      </span>
                      {activeUnit.archetype === 'blood_dancer' && (
                        <span
                          className={`inline-flex items-center gap-0.5 tabular-nums ${
                            (activeUnit.stylePoints ?? 0) >= 3 ? 'text-[#b45309] animate-pulse' : 'text-[#9a3412]'
                          }`}
                          title="Puntos de Estilo (máx. 3)"
                        >
                          ★ {Math.min(3, Math.max(0, activeUnit.stylePoints ?? 0))}/3
                        </span>
                      )}
                      {activeUnit.archetype === 'reaction_mage' && (activeUnit.reactionCombos ?? 0) > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 tabular-nums text-[#7e22ce]"
                          title="Bono de daño del Catalizador Astral (+20% por combinación elemental)"
                        >
                          ✦ +{(activeUnit.reactionCombos ?? 0) * 20}% ({activeUnit.reactionCombos}c)
                        </span>
                      )}
                      {activeUnit.archetype === 'wind_monk' && (
                        <span
                          className="inline-flex items-center gap-0.5 tabular-nums text-[#0f766e]"
                          title="Distancia de Viento acumulada este turno (+daño proporcional) y PM extra por esquiva"
                        >
                          ↻ {activeUnit.windDistance ?? 0}m · +{Math.min(4, activeUnit.windPmGainedThisTurn ?? 0)}/4PM
                        </span>
                      )}
                      {activeUnit.archetype === 'gunslinger' && (
                        <span
                          className={`inline-flex items-center gap-1 tabular-nums ${
                            (activeUnit.coltMode ?? 'diablo') === 'halcon' ? 'text-[#0369a1]' : 'text-[#b91c1c]'
                          }`}
                          title="Modo de Colt y cartuchos de escopeta cargados"
                        >
                          {(activeUnit.coltMode ?? 'diablo') === 'halcon' ? 'HALCÓN +2 Alc' : 'DIABLO +15%'}
                          {' · '}
                          <span className="font-black text-[#b45309]">
                            {Math.min(4, activeUnit.shotgunAmmo ?? 0)}/4
                          </span>
                        </span>
                      )}
                      {activeUnit.archetype === 'spore_necromancer' && (
                        <span
                          className="inline-flex items-center gap-1 tabular-nums text-[#3f6212]"
                          title="Hongos Malditos activos en el mapa y enemigos envenenados"
                        >
                          Hongos:{' '}
                          <span className="font-black text-[#6b21a8]">
                            {units.filter((u) => u.alive && u.isSporeMushroom && u.ownerId === activeUnit.id).length}/15
                          </span>
                          {' · Ven: '}
                          <span className="font-black text-[#4d7c0f]">
                            {units.filter((u) => u.alive && u.team === 'enemy' && u.statuses.some((s) => s.type === 'poison')).length}
                          </span>
                        </span>
                      )}
                      {activeUnit.archetype === 'tide_crossbow' && (
                        <span
                          className="inline-flex items-center gap-1 tabular-nums text-[#0f766e]"
                          title="Glifo Acuático del Ancla y Tiburón Monstruo activos en el tablero"
                        >
                          Glifo:{' '}
                          <span className="font-black text-[#0891b2]">
                            {tideMarkers.some((m) => m.ownerId === activeUnit.id && m.kind === 'anchor') ? 'Activo' : '—'}
                          </span>
                          {' · Tiburón: '}
                          <span className="font-black text-[#0369a1]">
                            {units.some((u) => u.alive && u.archetype === 'monster_shark' && u.ownerId === activeUnit.id) ? 'Activo' : '—'}
                          </span>
                        </span>
                      )}
                      {Boolean(activeUnit.pushDmg && activeUnit.pushDmg > 0) && (
                        <span className="inline-flex items-center gap-0.5 text-[#92400e]" title="Daño por empuje fijo">
                          Emp. +{activeUnit.pushDmg}
                        </span>
                      )}
                    </div>
                    {activeGlyphCount > 0 && (
                      <div className="text-[11px] font-bold text-[#d97706] mt-0.5">
                        Glifos activos: {activeGlyphCount}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="min-w-[200px]" />
              )}

              {/* 5 Elemental Spell Buttons in 2 clean rows (replaced by inline description + X when a skill is pressed) */}
              <div className="flex-1 flex items-center justify-center py-0.5">
                {activeHeroDef && activeUnit?.team === 'player' ? (
                  selectedSpell && showSpellTooltip && phase === 'player_turn' ? (
                    <div
                      className="w-full max-w-[390px] min-h-[120px] rounded-2xl border-2 border-[#3c2b1f] px-3.5 py-2.5 flex flex-col justify-between shadow-[0_3px_0_#3c2b1f]"
                      style={{
                        backgroundColor: ELEMENT_META[selectedSpell.element].soft,
                        color: '#261a12',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-8 h-8 rounded-xl border-2 border-[#3c2b1f] flex items-center justify-center shrink-0 shadow-[0_2px_0_#3c2b1f]"
                            style={{ backgroundColor: ELEMENT_META[selectedSpell.element].color }}
                          >
                            <SpellGlyph spellId={selectedSpell.id} element={selectedSpell.element} className="w-4.5 h-4.5 text-white" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-black leading-tight text-[#261a12] truncate">
                              <ElementIcon element={selectedSpell.element} className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{selectedSpell.name}</span>
                            </div>
                            <div className="text-[11px] font-extrabold tabular-nums mt-0.5" style={{ color: ELEMENT_META[selectedSpell.element].dark }}>
                              {selectedSpell.paCost} PA · Alc. {selectedSpell.minRange}–{selectedSpell.maxRange}
                              {selectedSpell.linear ? ' · Línea' : ''}
                              {!selectedSpell.requiresLos ? ' · Sin LdV' : ''}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label="Volver a las habilidades"
                          title="Volver a las habilidades"
                          onClick={(e) => {
                            e.stopPropagation();
                            sfx.click();
                            setHoveredSpellId(null);
                            setShowSpellTooltip(false);
                            setSelectedSpellId(null);
                          }}
                          className="btn-tactile shrink-0 w-8 h-8 rounded-xl bg-[#3c2b1f] hover:bg-[#523b2a] text-[#fbf4e4] border-2 border-[#261a12] shadow-[0_2px_0_#1e130c] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-[#3c2b1f] leading-snug mt-2">
                        {selectedSpell.description}
                      </p>
                    </div>
                  ) : (
                  <div
                    className={`grid gap-1.5 sm:gap-2 w-full ${
                      activeHeroDef.spells.length >= 10
                        ? 'max-w-[440px] grid-cols-4 sm:grid-cols-5'
                        : activeHeroDef.spells.length <= 2
                          ? 'max-w-[396px] grid-cols-2'
                          : 'max-w-[396px] grid-cols-3'
                    }`}
                  >
                    {activeHeroDef.spells.map((sp, idx) => {
                      const isCompact = activeHeroDef.spells.length > 6;
                      const el = ELEMENT_META[sp.element];
                      const cd = activeUnit.cooldowns[sp.id] ?? 0;
                      const hasAliveBeast = units.some(
                        (u) => u.isSummon && u.archetype === 'beast_hound' && u.ownerId === activeUnit.id && u.alive
                      );
                      const isFused = Boolean(activeUnit.beastFormTurns && activeUnit.beastFormTurns > 0);
                      const beastBlocked = Boolean(
                        (sp.summonBeastAction && isFused) ||
                          ((sp.buffBeastAction || sp.fuseBeastAction) && (!hasAliveBeast || isFused))
                      );
                      const castLimitHit = Boolean(
                        sp.maxCastsPerTurn && (activeUnit.spellCastsThisTurn?.[sp.id] ?? 0) >= sp.maxCastsPerTurn
                      );
                      const smokeActiveLock = Boolean(
                        sp.smokeBombAction && smokeZone && smokeZone.ownerId === activeUnit.id && smokeZone.turnsLeft > 0
                      );
                      const cantAfford =
                        activeUnit.pa < sp.paCost || cd > 0 || smokeActiveLock || beastBlocked || castLimitHit || phase !== 'player_turn';
                      const isSelected = selectedSpellId === sp.id;
                      const isBonusLeap = Boolean(sp.spartanBonusLeap);
                      return (
                        <button
                          key={sp.id}
                          disabled={cantAfford}
                          onClick={() => {
                            sfx.selectSpell();
                            if (sp.shurikenRecastAction || sp.katonSmokeAction) {
                              void handleCastSpell(activeUnit, sp, activeUnit.pos);
                              return;
                            }
                            setSelectedSpellId(sp.id);
                            setShowSpellTooltip(true);
                          }}
                          className={`btn-tactile spell-btn-tactical relative flex flex-col items-center justify-center w-full min-w-0 ${
                            isCompact ? 'h-[48px] px-1.5' : 'h-[56px] px-2'
                          } rounded-xl border-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                            isSelected
                              ? 'ring-4 ring-[#fde047] -translate-y-1 scale-[1.04]'
                              : isBonusLeap
                                ? 'ring-2 ring-[#f59e0b] shadow-[0_3px_0_#92400e]'
                                : 'shadow-[0_3px_0_#3c2b1f]'
                          }`}
                          style={
                            {
                              backgroundColor: isSelected ? el.color : isBonusLeap ? '#fef3c7' : el.soft,
                              borderColor: isBonusLeap ? '#b45309' : '#3c2b1f',
                              color: isSelected ? '#ffffff' : '#261a12',
                              '--spell-glow': el.glow,
                            } as React.CSSProperties
                          }
                        >
                          {/* Hotkey + PA cost */}
                          <div className="absolute top-0.5 left-1.5 text-[9.5px] font-extrabold opacity-70 tabular-nums">
                            {idx + 1}
                          </div>
                          <div
                            className="absolute top-0.5 right-1.5 text-[9.5px] font-extrabold tabular-nums"
                            style={{ color: isSelected ? '#fff' : isBonusLeap ? '#b45309' : '#1d4ed8' }}
                          >
                            {smokeActiveLock && smokeZone ? `H${smokeZone.turnsLeft}` : sp.shurikenRecastAction ? 'TP' : cd > 0 ? `E${cd}` : isBonusLeap ? 'GRATIS' : `${sp.paCost}PA`}
                          </div>
                          {activeUnit.archetype === 'blood_dancer' &&
                            (activeUnit.stylePoints ?? 0) > 0 &&
                            Boolean(sp.styleDmgPctPerPoint || sp.styleRangePerPoint || sp.stylePushPerPoint || sp.styleSelfDmgReductionPct) && (
                              <div
                                className="absolute bottom-0.5 right-1 text-[9px] font-black leading-none"
                                style={{ color: isSelected ? '#fef08a' : '#b45309' }}
                              >
                                ★{Math.min(3, activeUnit.stylePoints ?? 0)}
                              </div>
                            )}
                          {activeUnit.archetype === 'reaction_mage' &&
                            sp.detonateReactionAction &&
                            (activeUnit.reactionCombos ?? 0) > 0 && (
                              <div
                                className="absolute bottom-0.5 right-1 text-[9px] font-black leading-none tabular-nums"
                                style={{ color: isSelected ? '#fef08a' : '#7e22ce' }}
                              >
                                +{(activeUnit.reactionCombos ?? 0) * 20}%
                              </div>
                            )}
                          {activeUnit.archetype === 'wind_monk' &&
                            sp.windDistanceScalePct &&
                            (activeUnit.windDistance ?? 0) > 0 && (
                              <div
                                className="absolute bottom-0.5 right-1 text-[9px] font-black leading-none tabular-nums"
                                style={{ color: isSelected ? '#fef08a' : '#0f766e' }}
                              >
                                +{Math.round((activeUnit.windDistance ?? 0) * sp.windDistanceScalePct * 100)}%
                              </div>
                            )}
                          <SpellGlyph
                            spellId={sp.id}
                            element={sp.element}
                            className={`spell-btn-glyph ${isCompact ? 'w-4.5 h-4.5 mt-1' : 'w-5 h-5 mt-1'}`}
                          />
                          <span className="text-[10px] sm:text-[10.5px] font-bold truncate max-w-full leading-tight mt-0.5">
                            {sp.id === 'salto_falange'
                              ? 'Salto*'
                              : sp.shurikenRecastAction
                                ? 'Volver'
                                : sp.id === 'clon_eco'
                                  ? 'Eco'
                                  : sp.id === 'clon_permuta'
                                    ? 'Permuta'
                                    : sp.id === 'cambio_modo_colt'
                                      ? sp.name === 'Ojo de Halcón'
                                        ? 'Halcón'
                                        : 'Diablo'
                                      : sp.id === 'ataud_maldito'
                                        ? 'Ataúd'
                                        : sp.id === 'tiro_rebote_colt'
                                          ? 'Rebote'
                                          : sp.id === 'ojo_plomo_colt'
                                            ? 'Plomo'
                                            : sp.id === 'morwen_hongo'
                                              ? 'Hongo'
                                              : sp.id === 'morwen_contagio'
                                                ? 'Contagio'
                                                : sp.id === 'morwen_invocar_viviente'
                                                  ? 'Espora'
                                                  : sp.id === 'morwen_hongo_gigante'
                                                    ? 'Ancestral'
                                                    : sp.id === 'hongo_revivir_ultimo'
                                                      ? 'Revivir'
                                                      : sp.id === 'hongo_sacrificio_vida'
                                                        ? 'Sacrificio'
                                                        : sp.id === 'morwen_zona_infestada'
                                                        ? 'Infestar'
                                                        : sp.id === 'morwen_transforma_hongo'
                                                          ? 'Fusión'
                                                          : sp.id === 'hongo_estallar'
                                                            ? 'Estallar'
                                                            : sp.id === 'hongo_devorar' || sp.id === 'hongo_maldito_devorar'
                                                              ? 'Devorar'
                                                              : sp.id === 'hongo_maldito_impacto'
                                                                ? 'Explotar'
                                                                : sp.id === 'hongo_replantar'
                                                                ? 'Replantar'
                                                                : sp.id === 'morwen_peste'
                                                                  ? 'Peste'
                                                                  : sp.id === 'morwen_cosecha'
                                                                    ? 'Cosecha'
                                                                    : sp.id === 'morwen_lluvia_esporas'
                                                                      ? 'Esporas'
                                                                      : sp.id === 'morwen_enredadera'
                                                                        ? 'Raíz'
                                                                        : sp.id === 'morwen_estallido'
                                                                          ? 'Estallido'
                                                                          : sp.id === 'morwen_coraza'
                                                                            ? 'Coraza'
                                                                            : sp.id === 'morwen_epidemia'
                                                                              ? 'Epidemia'
                                                                              : sp.id === 'varek_invocar_tiburon'
                                                                                ? 'Tiburón'
                                                                                : sp.id === 'tiburon_rastreo'
                                                                                  ? 'Rastreo'
                                                                                  : sp.id === 'tiburon_submarino'
                                                                                    ? 'Submarino'
                                                                                    : sp.id === 'tiburon_mordisco'
                                                                                      ? 'Mordisco'
                                                                                      : sp.id === 'varek_ancla'
                                                                                        ? 'Ancla'
                                                                                  : sp.id === 'varek_arpon'
                                                                                    ? 'Arpón'
                                                                                    : sp.id === 'varek_invocar_tentaculo'
                                                                                      ? 'Tentáculo'
                                                                                      : sp.id === 'tentaculo_tinta'
                                                                                        ? 'Tinta'
                                                                                        : sp.id === 'tentaculo_azote'
                                                                                          ? 'Azote'
                                                                                          : sp.id === 'varek_invocar_barco'
                                                                                            ? 'Barco'
                                                                                            : sp.id === 'barco_atraccion'
                                                                                              ? 'Arrastre'
                                                                                              : sp.id === 'barco_canonazo'
                                                                                                ? 'Cañón'
                                                                                                : sp.id === 'barco_bala_gigante'
                                                                                                  ? 'Coloso'
                                                                                        : sp.id === 'varek_cruce_mareal'
                                                                                          ? 'Marea'
                                                                                          : sp.id === 'varek_coraza_laton'
                                                                                            ? 'Latón'
                                                                                            : sp.id === 'varek_cadena_ancla'
                                                                                              ? 'Cadena'
                                                                                              : sp.id === 'varek_traslacion'
                                                                                                ? 'Cable'
                                                                                                : sp.id === 'varek_torrente_abismal'
                                                                                                  ? sp.tideTyphoon
                                                                                                    ? 'Tifón'
                                                                                                    : 'Torrente'
                                                                              : sp.id === 'bomba_humo'
                                            ? sp.katonSmokeAction
                                              ? 'Katon'
                                              : 'Humo'
                                            : sp.id === 'corte_sombrio' && sp.applyStatus?.type === 'poison'
                                              ? 'Dardo'
                                              : sp.infiniteScalePct && (activeUnit.spellStacks?.[sp.id] ?? 0) > 0
                                                ? `${sp.name} +${Math.round((activeUnit.spellStacks?.[sp.id] ?? 0) * sp.infiniteScalePct * 100)}%`
                                                : sp.name.split(' ')[0] === 'Bala'
                                                  ? sp.name.replace('Bala ', '')
                                                  : sp.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  )
                ) : (
                  <div className="text-sm font-bold text-[#6e503c] flex items-center gap-2 py-3">
                    <Swords className="w-4 h-4 text-[#b91c1c]" />
                    Los dragones están actuando…
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex items-center justify-end gap-2 shrink-0">
                {selectedSpell && phase === 'player_turn' && (
                  <button
                    onClick={() => setSelectedSpellId(null)}
                    className="btn-tactile px-3 py-3 rounded-xl bg-[#e7d6b5] text-[#3c2b1f] font-bold text-xs border-2 border-[#3c2b1f] shadow-[0_3px_0_#3c2b1f] whitespace-nowrap cursor-pointer"
                  >
                    Mover
                  </button>
                )}
                <button
                  disabled={phase !== 'player_turn' || activeUnit?.team !== 'player'}
                  onClick={() => {
                    sfx.click();
                    advanceTurn();
                  }}
                  className="btn-tactile px-5 py-3 rounded-xl bg-[#228b5e] disabled:bg-[#8c8177] text-white font-bold text-sm border-2 border-[#1b3a2b] shadow-[0_3px_0_#1b3a2b] flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                >
                  Pasar Turno
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            )}
          </div>

          {/* STAGE CLEAR OVERLAY */}
          {phase === 'stage_clear' && (
            <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="panel-parchment rounded-3xl p-7 max-w-md w-full text-center space-y-5 animate-fade-in-scale">
                <h3 className="font-display text-3xl font-bold text-[#1f5c3a]">
                  ¡Oleada {stageIdx + 1} de {dungeon.stages.length} Superada!
                </h3>
                <p className="text-sm text-[#4a3628]">
                  {stageIdx + 1 === dungeon.stages.length - 1 ? (
                    <>
                      Tus héroes recuperan aliento (+50% PV y reviven a mitad de vida). ¡Prepárate para la oleada final contra{' '}
                      <strong>{dungeon.bossName}</strong> y sus escoltas!
                    </>
                  ) : (
                    <>
                      Tus héroes recuperan aliento (+50% PV y reviven a mitad de vida) y se preparan para la oleada{' '}
                      <strong>
                        {stageIdx + 2} de {dungeon.stages.length}
                      </strong>
                      .
                    </>
                  )}
                </p>
                <button
                  onClick={() => {
                    sfx.selectSpell();
                    setupBattleStage(dungeon.id, stageIdx + 1, unitsRef.current);
                  }}
                  className="btn-tactile w-full py-3.5 rounded-2xl bg-[#e85d2a] text-white font-display text-lg font-bold border-2 border-[#3c1b0e] shadow-[0_4px_0_#3c1b0e] cursor-pointer"
                >
                  Avanzar a la Oleada {stageIdx + 2}/{dungeon.stages.length}
                </button>
              </div>
            </div>
          )}

          {/* VICTORY OVERLAY */}
          {phase === 'victory' && rewardSummary && (() => {
            const allDrops: RewardDropEntry[] = [
              ...(rewardSummary.relicDrop ? [rewardSummary.relicDrop] : []),
              ...rewardSummary.drops,
            ];
            return (
              <div className="fixed inset-0 z-40 overflow-hidden bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
                <VictoryCelebration />
                <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#262626] border-2 border-[#121212] shadow-[0_20px_50px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] text-[#ececec] animate-fade-in-scale">
                  {/* Top Header */}
                  <div className="bg-gradient-to-b from-[#333333] to-[#222222] border-b-2 border-[#141414] px-5 py-3.5 text-center">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#a4e62f]">
                      {activeWorldEncounter && !activeWorldEncounter.isDungeon ? '¡Victoria en Combate!' : '¡Mazmorra Completada!'}
                    </div>
                    <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                      {rewardSummary.dungeonName}
                    </h3>
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    {/* Gold & XP Earned Cards */}
                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="p-3 rounded-xl bg-[#1b1b1b] border border-[#a16207]/60 shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]">
                        <div className="flex items-center justify-center gap-1.5 font-display text-2xl font-extrabold text-[#fde047] tabular-nums">
                          <Coins className="w-5 h-5 text-[#facc15]" />
                          +{rewardSummary.gold.toLocaleString('es-ES')}
                        </div>
                        <div className="text-[11px] font-bold text-[#d4d4d4]">Oro ganado</div>
                        <div className="text-[10px] font-semibold text-[#fbbf24]/90 mt-0.5 tabular-nums">
                          Total: {rewardSummary.totalGold.toLocaleString('es-ES')} oro
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#1b1b1b] border border-[#65a30d]/70 shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]">
                        <div className="flex items-center justify-center gap-1.5 font-display text-2xl font-extrabold text-[#a4e62f] tabular-nums">
                          <Sparkles className="w-5 h-5 text-[#a4e62f]" />
                          +{rewardSummary.xp.toLocaleString('es-ES')}
                        </div>
                        <div className="text-[11px] font-bold text-[#d4d4d4]">Experiencia ganada</div>
                        <div className="text-[10px] font-semibold text-[#bef264]/90 mt-0.5">
                          Por héroe activo
                        </div>
                      </div>
                    </div>

                    {/* Per-Hero XP Progress Bars */}
                    <div className="space-y-2.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#bcbcbc]">
                        Progreso de Experiencia
                      </div>
                      {rewardSummary.heroXpProgress.map((hp) => {
                        const afterPct = Math.min(100, Math.round((hp.xpAfter / Math.max(1, hp.neededAfter)) * 100));
                        const beforePct = hp.leveledUp
                          ? 0
                          : Math.min(afterPct, Math.round((hp.xpBefore / Math.max(1, hp.neededAfter)) * 100));
                        const remaining = Math.max(0, hp.neededAfter - hp.xpAfter);
                        return (
                          <div
                            key={hp.heroId}
                            className={`rounded-xl p-3 border shadow-[inset_0_2px_5px_rgba(0,0,0,0.65)] ${
                              hp.leveledUp
                                ? 'bg-[#252a16] border-[#a4e62f]'
                                : 'bg-[#1a1a1a] border-[#3a3a3a]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <img
                                src={hp.portrait}
                                alt={hp.name}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-full object-cover object-top border-2 border-[#9ee32c] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-sm font-extrabold text-white truncate">{hp.name}</span>
                                    <span className="text-[11px] font-bold text-[#a4e62f] tabular-nums">
                                      Niv. {hp.levelAfter}
                                    </span>
                                    {hp.leveledUp && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#9ee32c] text-[#1a2606] text-[9.5px] font-black uppercase">
                                        ¡Subió de nivel!
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] font-extrabold text-[#bef264] tabular-nums">
                                    +{hp.xpEarned.toLocaleString('es-ES')} XP
                                  </span>
                                </div>

                                <div className="mt-1.5 h-3.5 rounded-full bg-[#11150e] border border-[#3d4d22] overflow-hidden relative">
                                  {/* Previous XP base */}
                                  <div
                                    className="absolute inset-y-0 left-0 bg-[#4d7c0f] transition-all duration-300"
                                    style={{ width: `${beforePct}%` }}
                                  />
                                  {/* Newly gained XP highlight */}
                                  <div
                                    className="absolute inset-y-0 bg-gradient-to-r from-[#84cc16] via-[#a4e62f] to-[#d9f99d] transition-all duration-500"
                                    style={{
                                      left: `${beforePct}%`,
                                      width: `${Math.max(0, afterPct - beforePct)}%`,
                                    }}
                                  />
                                  <span className="absolute inset-0 flex items-center justify-center text-[9.5px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] tabular-nums">
                                    {hp.xpAfter.toLocaleString('es-ES')} / {hp.neededAfter.toLocaleString('es-ES')} XP ({afterPct}%)
                                  </span>
                                </div>

                                <div className="mt-1 flex items-center justify-between text-[10px] font-semibold">
                                  <span className="text-[#a3a3a3] tabular-nums">
                                    XP actual: {hp.xpAfter.toLocaleString('es-ES')}
                                  </span>
                                  <span className="text-[#fde047] tabular-nums">
                                    Faltan {remaining.toLocaleString('es-ES')} XP para Niv. {hp.levelAfter + 1}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Dropped Items */}
                    <div className="rounded-xl bg-[#1a1a1a] border border-[#3d3d3d] p-3 space-y-2 shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#fde047]">
                          Objetos dropeados ({allDrops.length})
                        </span>
                      </div>
                      {allDrops.length === 0 ? (
                        <div className="text-xs text-[#9ca3af] text-center py-2">
                          Sin objetos dropeados en este combate.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {allDrops.map((d, idx) => {
                            const themeBorder =
                              d.theme === 'light'
                                ? 'border-[#eab308]/80 bg-[#2c2512]'
                                : d.theme === 'darkness'
                                  ? 'border-[#8b5cf6]/80 bg-[#1e1633]'
                                  : d.theme === 'unicorn'
                                    ? 'border-[#e879f9]/70 bg-[#2a1a3a]'
                                    : d.theme === 'griffin'
                                      ? 'border-[#a855f7]/60 bg-[#221930]'
                                      : 'border-[#38bdf8]/50 bg-[#162730]';
                            return (
                              <div
                                key={`${d.name}-${idx}`}
                                className={`flex items-center gap-2.5 p-2 rounded-lg border ${themeBorder}`}
                              >
                                <div className="w-8 h-8 rounded bg-black/40 border border-white/10 flex items-center justify-center shrink-0">
                                  {d.element ? (
                                    <ElementIcon element={d.element} className="w-5 h-5" />
                                  ) : (
                                    <Sparkles className="w-4 h-4 text-[#fde047]" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1 text-left">
                                  <div className="text-xs font-extrabold text-white truncate">{d.name}</div>
                                  <div className="text-[10.5px] font-semibold text-[#d4d4d4]">{d.label}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => {
                        sfx.click();
                        setActiveWorldEncounter(null);
                        setScreen('world');
                      }}
                      className="w-full py-2.5 rounded-lg bg-[#9ee32c] hover:bg-[#b5f245] text-[#1a2606] font-extrabold text-sm border-2 border-[#4d750c] shadow-[0_3px_0_#2b4205] cursor-pointer transition-colors"
                    >
                      Volver a Mundo 1
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* DEFEAT OVERLAY */}
          {phase === 'defeat' && (
            <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="panel-parchment rounded-3xl p-7 max-w-md w-full text-center space-y-5 animate-fade-in-scale">
                <h3 className="font-display text-3xl font-bold text-[#991b1b]">Grupo Derrotado</h3>
                <p className="text-sm text-[#4a3628]">
                  Los enemigos han protegido su guarida. Mejora a tus héroes o prueba nuevas estrategias.
                </p>
                {defeatGoldEarned > 0 && (
                  <div className="p-3 rounded-2xl bg-[#fff8e6] border border-[#3c2b1f]/20">
                    <div className="font-display text-2xl font-bold text-[#b45309] tabular-nums">
                      +{defeatGoldEarned}
                    </div>
                    <div className="text-xs font-semibold text-[#6b4f3d]">Dracmas de Oro (−50% por derrota)</div>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => {
                      sfx.click();
                      setupBattleStage(dungeon.id, activeWorldEncounter ? activeWorldEncounter.stageIdx : 0);
                    }}
                    className="btn-tactile flex-1 py-3 rounded-xl bg-[#e85d2a] text-white font-bold text-sm border-2 border-[#3c1b0e] shadow-[0_3px_0_#3c1b0e] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reintentar
                  </button>
                  <button
                    onClick={() => {
                      sfx.click();
                      setActiveWorldEncounter(null);
                      setScreen('world');
                    }}
                    className="btn-tactile flex-1 py-3 rounded-xl bg-[#fbf4e4] text-[#2b1d14] font-bold text-sm border-2 border-[#3c2b1f] shadow-[0_3px_0_#3c2b1f] cursor-pointer"
                  >
                    Volver a Mundo 1
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}
      {inventoryOpen && (
        <InventoryModal
          progression={progression}
          onEquipItem={handleEquipItem}
          onBuyLevelUp={handleBuyLevelUp}
          onResetLevel={handleResetHeroLevel}
          onSelectSecondHero={handleSelectSecondHero}
          onClose={() => setInventoryOpen(false)}
        />
      )}

      {shopTier !== null && (
        <ShopModal
          progression={progression}
          defaultTier={shopTier}
          onBuyItem={handleBuyRelic}
          onBuyLevelUp={handleBuyLevelUp}
          onResetLevel={handleResetHeroLevel}
          onClose={() => setShopTier(null)}
        />
      )}

      {previewHeroId !== null && (
        <HeroSkillPreviewModal
          hero={getHeroDef(previewHeroId)}
          onPlay={() => {
            sfx.selectSpell();
            setProgression((prev) => ({
              ...prev,
              selectedHeroId: previewHeroId,
              secondHeroId: prev.secondHeroId === previewHeroId ? null : prev.secondHeroId,
            }));
            setPreviewHeroId(null);
            setActiveWorldEncounter(null);
            setScreen('world');
          }}
          onClose={() => setPreviewHeroId(null)}
        />
      )}
    </div>
  );
}
