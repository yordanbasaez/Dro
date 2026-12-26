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
import { ELEMENT_META, GAME_ASSETS } from './game/assets';
import { BEAST_HOUND_DEF, DRAGON_BOSS_DROP_IDS, DRAGON_GEAR_DROP_IDS, DUNGEONS, getDungeonById, getHeroDef, getRelicById, HEROES, RELICS, SPARTAN_BONUS_LEAP_SPELL, sumEquipmentStats, TORIN_BEAST_FORM_SPELLS, TYMABOT_DEF } from './game/data';
import { setSoundMuted, sfx } from './game/sound';
import { loadProgression, saveProgression, xpForNextLevel } from './game/storage';
import {
  bombAt,
  buildMapObstacleOptions,
  buildMapPrepFormations,
  chooseDragonAction,
  computeBombGlyphs,
  computeDamage,
  computeReachableTiles,
  computeSpellTargetTiles,
  evaluateTimingShot,
  findNearestFreeTile,
  getActivePortals,
  getAoeTiles,
  getWavePushTiles,
  inBounds,
  isObstacle,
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
  ObstacleLayout,
  Portal,
  PrepFormation,
  ProgressionState,
  SpartanWall,
  Spell,
  StatusEffect,
  TimingShotState,
  TimingZone,
  Unit,
  VfxKind,
} from './game/types';

let uidCounter = 1;
const nextId = (prefix: string) => `${prefix}_${uidCounter++}`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function applyGlyphWeaken(statuses: StatusEffect[]): StatusEffect[] {
  const idx = statuses.findIndex((s) => s.type === 'frost');
  const next: StatusEffect = { type: 'frost', turns: 2, value: 15 };
  if (idx >= 0) {
    if (statuses[idx].value > 15) return statuses;
    const copy = [...statuses];
    copy[idx] = next;
    return copy;
  }
  return [...statuses, next];
}

function buildHeroUnits(progression: ProgressionState, spawns: GridPos[]): Unit[] {
  const def = getHeroDef(progression.selectedHeroId);
  const p = progression.heroes[def.id];
  const eqBonus = sumEquipmentStats(p?.equipment);
  // Solo hero boost so 1-hero Waven-style runs are balanced and tactical
  const rawHp = def.baseHp + ((p?.level ?? 1) - 1) * def.hpPerLevel + eqBonus.bonusHp;
  const maxHp = Math.round(rawHp * 1.35);
  const maxPa = def.basePa + 1 + eqBonus.bonusPa;
  const maxPm = def.basePm + eqBonus.bonusPm;
  const atk = def.baseAtk + ((p?.level ?? 1) - 1) * def.atkPerLevel + eqBonus.bonusAtk;
  const shield = eqBonus.bonusShield + 25;
  const spawn = spawns[1] ?? spawns[0] ?? { x: 1, y: 3 };

  return [
    {
      id: def.id,
      name: def.name,
      title: def.title,
      team: 'player',
      archetype: def.archetype,
      element: def.archetype === 'rogue' || def.archetype === 'elemental_mage' ? 'fire' : def.archetype === 'portal_mage' ? 'air' : 'earth',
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
    },
  ];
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
  const baseEnemies: Unit[] = stage.enemies.map((e, idx) => ({
    id: `enemy_${stageIdx}_${idx}_${e.variant}`,
    name: e.name,
    title: e.title,
    team: 'enemy',
    dragonVariant: e.variant,
    isBoss: e.isBoss,
    element: e.element,
    pos: { ...e.pos },
    facing: 'left',
    hp: Math.round(e.hp * 2.8),
    maxHp: Math.round(e.hp * 2.8),
    shield: e.isBoss ? 25 : 0,
    pa: 6,
    maxPa: 6,
    pm: e.pm,
    maxPm: e.pm,
    atk: Math.round(e.atk * 0.85),
    level: dungeon.recommendedLevel + (e.isBoss ? 1 : 0),
    portrait: e.isBoss ? dungeon.bossPortrait : undefined,
    statuses: e.variant === 'griffin_gold_boss' ? [{ type: 'invulnerable', turns: 99, value: 1 }] : [],
    cooldowns: (e.variant === 'griffin_gold_boss' ? { gold_invuln: 3 } : {}) as Record<string, number>,
    alive: true,
  }));

  // Normal Griffin encounters: 2 of the entered color + 1 random other normal griffin (never golden boss)
  if (dungeon.id.startsWith('nido_grifo_') && stage.enemies.length > 0) {
    const primaryVariant = stage.enemies[0].variant;
    const candidates = NORMAL_GRIFFIN_POOL.filter((g) => g.variant !== primaryVariant);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const extraPos = EXTRA_GRIFFIN_SPAWNS[dungeon.id] ?? { x: 10, y: 4 };
    if (chosen) {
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
        hp: Math.round(chosen.hp * 2.8),
        maxHp: Math.round(chosen.hp * 2.8),
        shield: 0,
        pa: 6,
        maxPa: 6,
        pm: chosen.pm,
        maxPm: chosen.pm,
        atk: Math.round(chosen.atk * 0.85),
        level: dungeon.recommendedLevel,
        portrait: undefined,
        statuses: [],
        cooldowns: {},
        alive: true,
      });
    }
  }

  return baseEnemies;
}

interface RewardSummary {
  gold: number;
  xp: number;
  relicName: string | null;
  drops: Array<{ name: string; label: string }>;
  levelUps: string[];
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
  const [shopTier, setShopTier] = useState<'dragon' | 'griffin' | null>(null);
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
      return activeUnit.archetype === 'beast_hound' ? BEAST_HOUND_DEF : TYMABOT_DEF;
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
    if (activeUnit.archetype === 'spartan' && (activeUnit.bonusLeapCharges ?? 0) > 0) {
      return {
        ...baseDef,
        spells: [...baseDef.spells, SPARTAN_BONUS_LEAP_SPELL],
      };
    }
    return baseDef;
  }, [activeUnit]);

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
    if (!inspectedSpell) {
      setShowSpellTooltip(false);
      return;
    }
    setShowSpellTooltip(true);
  }, [inspectedSpell?.id]);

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
      const enemiesAlive = currentUnits.some((u) => u.team === 'enemy' && u.alive);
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
      const drops: Array<{ name: string; label: string }> = [];
      let relicName: string | null = null;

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
        relicName = getRelicById(completedDungeon.relicDropId)?.name ?? null;
      }

      // Enemies defeated: all stages when clearing a dungeon, current stage for roaming Mundo 1 encounters
      const defeatedEnemies =
        worldEnc && !worldEnc.isDungeon
          ? completedDungeon.stages[stageIdxRef.current]?.enemies ?? []
          : completedDungeon.stages.flatMap((st) => st.enemies);

      for (const enemy of defeatedEnemies) {
        if (enemy.isBoss) {
          // 10% boss drop chance: dragon relic (Escama / Diente) or Runa de Dragón
          if (Math.random() < 0.1) {
            const unownedBossDrops = DRAGON_BOSS_DROP_IDS.filter((id) => !nextOwned.includes(id));
            if (unownedBossDrops.length > 0) {
              const pickedId = unownedBossDrops[Math.floor(Math.random() * unownedBossDrops.length)];
              const item = getRelicById(pickedId);
              if (item) {
                nextOwned.push(pickedId);
                drops.push({
                  name: item.name,
                  label: item.slot === 'rune' ? 'Runa de Jefe' : 'Reliquia de Jefe',
                });
              }
            }
          }
        } else {
          // 25% non-boss equipment drop chance: helmet, chest, or boots themed to the dragon enemy
          if (Math.random() < 0.25) {
            const unownedGear = DRAGON_GEAR_DROP_IDS.filter((id) => !nextOwned.includes(id));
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
                drops.push({ name: item.name, label: `Equipo · ${slotLabel}` });
              }
            }
          }
        }
      }

      const nextHeroes: ProgressionState['heroes'] = { ...prev.heroes };
      const activeHero = getHeroDef(prev.selectedHeroId);
      const cur = nextHeroes[activeHero.id];
      let level = cur.level;
      let xp = cur.xp + xpEarned;
      while (xp >= xpForNextLevel(level)) {
        xp -= xpForNextLevel(level);
        level += 1;
        levelUps.push(`${activeHero.name} (Niv. ${level})`);
      }
      nextHeroes[activeHero.id] = { ...cur, level, xp };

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
        xp: xpEarned,
        relicName,
        drops,
        levelUps,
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
            const reviveHp = h.alive ? Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.42)) : Math.round(h.maxHp * 0.4);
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
                        statuses: applyGlyphWeaken(u.statuses),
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
          const heroes = localUnits.filter((u) => u.alive && u.team === 'player');
          if (heroes.length === 0) return [cur.pos];
          const reachable = computeReachableTiles(cur, localUnits, aiObstacles, portalsRef.current, bombsRef.current);
          const candidates: Array<{ pos: GridPos; path: GridPos[] }> = [{ pos: cur.pos, path: [cur.pos] }];
          reachable.forEach((info, key) => {
            const [x, y] = key.split(',').map(Number);
            candidates.push({ pos: { x, y }, path: info.path });
          });

          let bestScore = -Infinity;
          let bestPath: GridPos[] = [cur.pos];
          for (const cand of candidates) {
            for (const hero of heroes) {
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
          const heroes = localUnits.filter((u) => u.alive && u.team === 'player');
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
          const adj = localUnits.filter((u) => u.alive && u.team === 'player' && manhattan(cur.pos, u.pos) === 1);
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
                baseDamage: 18,
                attacker: cur,
                defender: target,
                element: 'air',
                distance: 1,
              });
              const shieldAbsorb = Math.min(target.shield, dmgCalc.amount);
              const nextHp = Math.max(0, target.hp - (dmgCalc.amount - shieldAbsorb));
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
                baseDamage: 22,
                attacker: localUnits.find((u) => u.id === cur.id) ?? cur,
                defender: target,
                element: 'fire',
                distance: 1,
              });
              const shieldAbsorb = Math.min(target.shield, dmgCalc.amount);
              const nextHp = Math.max(0, target.hp - (dmgCalc.amount - shieldAbsorb));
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
                baseDamage: 20,
                attacker: cur,
                defender: target,
                element: 'water',
                distance: 1,
              });
              const pushRes = resolvePushPull(cur.pos, target, 2, localUnits, aiObstacles, bombsRef.current, spartanWallsRef.current);
              const hitWallOrEdge = pushRes.collisions > 0 && !pushRes.collidedUnit;
              const collisionDmg = pushRes.collisions > 0 ? 12 * pushRes.collisions : 0;
              const totalDmg = dmgCalc.amount + collisionDmg;
              const shieldAbsorb = Math.min(target.shield, totalDmg);
              const nextHp = Math.max(0, target.hp - (totalDmg - shieldAbsorb));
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
                baseDamage: 18,
                attacker: cur,
                defender: target,
                element: 'water',
                distance: 1,
              });
              const shieldAbsorb = Math.min(target.shield, dmgCalc.amount);
              const nextHp = Math.max(0, target.hp - (dmgCalc.amount - shieldAbsorb));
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
                  const cDmg = collided ? 14 : 0;
                  const shieldAbs = Math.min(h.shield, cDmg);
                  const nextHp = Math.max(0, h.hp - (cDmg - shieldAbs));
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
                baseDamage: 16,
                attacker: cur,
                defender: target,
                element: 'earth',
                distance: 1,
              });
              const shieldAbsorb = Math.min(target.shield, dmgCalc.amount);
              const nextHp = Math.max(0, target.hp - (dmgCalc.amount - shieldAbsorb));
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

        if (battleTokenRef.current !== token) return;
        advanceTurnRef.current();
        return;
      }

      // Golden Griffin boss dive-bomb attack when airborne!
      if (dragon.dragonVariant === 'griffin_gold_boss' && dragon.airborne) {
        const livingPlayers = localUnits.filter((u) => u.alive && u.team === 'player');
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
              baseDamage: 28,
              attacker: diveDragon,
              defender: target,
              element: diveDragon.element,
              distance: Math.max(1, manhattan(landPos, target.pos)),
            });
            const doubleDmg = Math.max(1, dmgCalc.amount * 2);
            const shieldAbsorb = Math.min(target.shield, doubleDmg);
            const hpDamage = doubleDmg - shieldAbsorb;
            const nextHp = Math.max(0, target.hp - hpDamage);
            const nextShield = target.shield - shieldAbsorb;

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
        } else {
          localUnits = localUnits.map((u) => (u.id === dragonId ? { ...u, airborne: false } : u));
          setUnits(localUnits);
        }

        if (battleTokenRef.current !== token) return;
        advanceTurnRef.current();
        return;
      }

      const action = chooseDragonAction(dragon, localUnits, aiObstacles, portalsRef.current, bombsRef.current);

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
          triggerHopAnim(dragonId);
          sfx.step();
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
                      statuses: applyGlyphWeaken(u.statuses),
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

          const rawBombDmg = (isBreath ? (atkDragon.isBoss ? 34 : 22) : (atkDragon.isBoss ? 28 : 18)) + Math.round(atkDragon.atk * 0.7);
          const frost = atkDragon.statuses.find((s) => s.type === 'frost');
          const bombDmg = Math.max(12, Math.round(rawBombDmg * (frost ? 1 - frost.value / 100 : 1)));
          const nextBombHp = Math.max(0, targetBomb.hp - bombDmg);

          if (nextBombHp <= 0) {
            setBombs(bombsRef.current.filter((b) => b.id !== targetBomb.id));
            spawnVfx('explosion', targetBomb.element, targetBomb.pos, targetBomb.pos);
            spawnPopup(targetBomb.pos, '¡DESTRUIDA!', 'crit');
            addLog(`${atkDragon.name} destruye una bomba (-${bombDmg}).`, 'enemy', atkDragon.element);
          } else {
            setBombs(bombsRef.current.map((b) => (b.id === targetBomb.id ? { ...b, hp: nextBombHp } : b)));
            spawnPopup(targetBomb.pos, `-${bombDmg}`, 'damage');
            addLog(`${atkDragon.name} golpea una bomba (-${bombDmg}, ${nextBombHp}/${targetBomb.maxHp} PV).`, 'enemy', atkDragon.element);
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

          spawnVfx(isBreath || atkDragon.isBoss ? 'breath' : 'slash', atkDragon.element, atkDragon.pos, target.pos);
          await sleep(isBreath || atkDragon.isBoss ? 250 : 165);

          const dmgCalc = computeDamage({
            baseDamage: isBreath ? (atkDragon.isBoss ? 34 : 20) : (atkDragon.isBoss ? 28 : 16),
            attacker: atkDragon,
            defender: target,
            element: atkDragon.element,
            distance: manhattan(atkDragon.pos, target.pos),
          });

          const shieldAbsorb = Math.min(target.shield, dmgCalc.amount);
          const hpDamage = dmgCalc.amount - shieldAbsorb;
          const nextHp = Math.max(0, target.hp - hpDamage);
          const nextShield = target.shield - shieldAbsorb;

          localUnits = localUnits.map((u) =>
            u.id === target.id ? { ...u, hp: nextHp, shield: nextShield, alive: nextHp > 0 } : u
          );
          setUnits(localUnits);
          flashUnit(target.id);
          if (dmgCalc.isCrit || atkDragon.isBoss) triggerShake();

          spawnPopup(
            target.pos,
            `-${dmgCalc.amount}${dmgCalc.isCrit ? '!' : ''}`,
            dmgCalc.isCrit ? 'crit' : 'damage'
          );
          addLog(
            `${atkDragon.name} golpea a ${target.name} con ${isBreath ? 'aliento' : 'garra'} de ${ELEMENT_META[atkDragon.element].label} (-${dmgCalc.amount}${shieldAbsorb > 0 ? `, ${shieldAbsorb} escudo` : ''}).`,
            'enemy',
            atkDragon.element
          );

          // Red boss dragon has 25% chance to inflict Burn (15% of ability damage for 2 turns)
          if (atkDragon.isBoss && atkDragon.element === 'fire' && nextHp > 0 && Math.random() < 0.25) {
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

          await sleep(420);
          if (battleTokenRef.current !== token) return;

          const outcome = checkBattleOutcome(localUnits, dungeon, stageIdx);
          if (outcome === 'defeat') {
            sfx.defeat();
            setPhase('defeat');
            return;
          }
        }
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
    const endTurnBurnTriggers: Array<{ pos: GridPos; name: string; dmg: number; pmUsed: number; isPmBurn: boolean }> = [];
    if (prevUnitId) {
      localUnits = localUnits.map((u) => {
        let updated = u;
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
        }
        return updated;
      });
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
        if (st.type === 'invulnerable') return st;
        return { ...st, turns: st.turns - 1 };
      })
      .filter((st) => st.turns > 0);

    const updatedCooldowns: Record<string, number> = {};
    Object.entries(nextUnit.cooldowns).forEach(([k, v]) => {
      if (v > 1) updatedCooldowns[k] = v - 1;
    });

    // Golden Griffin boss reactivates invulnerability every 3 turns
    let reactivatedGoldInvuln = false;
    if (nextUnit.dragonVariant === 'griffin_gold_boss' && !updatedCooldowns.gold_invuln) {
      reactivatedGoldInvuln = true;
      updatedCooldowns.gold_invuln = 3;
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

    const totalStartDmg = burnDmg + glyphDmg;
    const shieldAbsorbStart = glyphDmg > 0 ? Math.min(nextUnit.shield, glyphDmg) : 0;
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
    let nextStatusesStart = glyphDmg > 0 ? applyGlyphWeaken(updatedStatuses) : updatedStatuses;
    if (reactivatedGoldInvuln) {
      nextStatusesStart = [
        ...nextStatusesStart.filter((s) => s.type !== 'invulnerable'),
        { type: 'invulnerable', turns: 99, value: 1 },
      ];
    }

    localUnits = localUnits.map((u) =>
      u.id === nextUnit!.id
        ? {
            ...u,
            pa: Math.max(0, u.maxPa + activeBuffPa + griffinBuffPa - paPenalty),
            pm: Math.max(0, u.maxPm - pmPenalty + activeBuffPm + griffinBuffPm),
            hp: newHp,
            shield: newShieldStart,
            alive: newHp > 0,
            statuses: nextStatusesStart,
            cooldowns: updatedCooldowns,
            beastFormTurns: nextBeastTurns,
            beastBuffPa: activeBuffPa,
            beastBuffPm: activeBuffPm,
            beastBuffTurns: nextBuffTurns,
            eagleEyeTurns: nextEagleEyeTurns,
            castsThisTurn: 0,
            hitsByTarget: {},
            pmSpentLastTurn: u.pmSpentThisTurn ?? 0,
            pmSpentThisTurn: 0,
            portrait: revertedFromBeast ? GAME_ASSETS.beastmasterPortrait : u.portrait,
          }
        : u
    );
    setUnits(localUnits);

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

    if (endTurnBurnTriggers.length > 0) {
      sfx.fire();
      triggerShake();
      for (const bt of endTurnBurnTriggers) {
        spawnVfx('explosion', 'fire', bt.pos, bt.pos);
        spawnPopup(bt.pos, `-${bt.dmg} QUEM.`, 'damage');
        addLog(
          bt.isPmBurn
            ? `${bt.name} sufre ${bt.dmg} de Quemadura de PM al terminar turno (${bt.pmUsed} PM usados).`
            : `${bt.name} sufre ${bt.dmg} de Quemadura al terminar turno.`,
          'player',
          'fire'
        );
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
      else sfx.air();
      spawnVfx(glyphEl === 'fire' ? 'explosion' : 'storm', glyphEl, nextUnit.pos, nextUnit.pos);
      spawnPopup(nextUnit.pos, `GLIFO -${glyphDmg}`, 'crit');
      addLog(`${nextUnit.name} inicia turno en un Glifo y sufre ${glyphDmg} de daño.`, 'player', glyphEl);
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
      setUnits((prev) =>
        prev.map((u) =>
          u.id === unitId
            ? {
                ...u,
                pm: Math.max(0, u.pm - cost),
                pmSpentThisTurn: (u.pmSpentThisTurn ?? 0) + cost,
                portalAnim: undefined,
              }
            : u
        )
      );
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

      // Deduct PA & apply cooldown
      localUnits = localUnits.map((u) =>
        u.id === caster.id
          ? {
              ...u,
              pa: Math.max(0, u.pa - spell.paCost),
              facing: clickedPos.x > u.pos.x ? 'right' : clickedPos.x < u.pos.x ? 'left' : u.facing,
              cooldowns: spell.cooldown ? { ...u.cooldowns, [spell.id]: spell.cooldown } : u.cooldowns,
              castsThisTurn: spell.maxCastsPerTurn ? (u.castsThisTurn ?? 0) + 1 : u.castsThisTurn,
            }
          : u
      );
      setUnits(localUnits);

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
        const maxBombHp = Math.round(80 + caster.atk * 2);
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
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses) }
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

        const botHp = 120 + caster.level * 12;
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
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses) }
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
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses) }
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
                  ? { ...u, hp: nextHp, shield: curT.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses) }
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
            localUnits = localUnits.map((u) =>
              u.id === occ.id ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0 } : u
            );
            flashUnit(occ.id);
            spawnPopup(occ.pos, `-${calc.amount}${calc.isCrit ? '!' : ''}`, 'crit');
            addLog(`Detonación en ${occ.name} (-${calc.amount}${detonatedBombs.length > 1 ? `, cadena de ${detonatedBombs.length}` : ''}).`, 'player', bm.element);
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

      // 3. Self damage (Kael's Martyr)
      if (spell.selfDamagePercent) {
        const selfDmg = Math.max(10, Math.round(caster.hp * spell.selfDamagePercent));
        localUnits = localUnits.map((u) =>
          u.id === caster.id ? { ...u, hp: Math.max(1, u.hp - selfDmg) } : u
        );
        spawnPopup(caster.pos, `-${selfDmg}`, 'damage');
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
                    ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses) }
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
      } else if (spell.id.includes('rayo')) {
        if (spell.element === 'water') sfx.water();
        else sfx.air();
        spawnVfx('lightning', spell.element, caster.pos, finalPos, via);
      } else if (usedPortal) {
        if (spell.element === 'water') sfx.water();
        else sfx.air();
        spawnVfx('lightning', spell.element, caster.pos, finalPos, via);
      } else if (spell.id.includes('asalto') || spell.id.includes('espada')) {
        sfx.slash();
        spawnVfx('slash', spell.element, caster.pos, finalPos);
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

      await sleep(170);
      if (battleTokenRef.current !== token) return;

      // 8. Resolve damage, lifesteal, status effects, and push/pull across AoE tiles (or 3-tile Spartan wavePush)
      const freshCaster = localUnits.find((u) => u.id === caster.id)!;
      const waveEntries = spell.wavePush
        ? getWavePushTiles(freshCaster.pos, finalPos)
        : getAoeTiles(finalPos, spell.aoe).map((pos) => ({ pos, push: spell.pushDistance ?? 0 }));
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
        if (!target || target.team === caster.team || hitUnitIds.has(target.id)) continue;
        hitUnitIds.add(target.id);
        hitAnyEnemy = true;

        if (spell.baseDamage) {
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
          if (isElementalMastery && hitUnitIds.size === 1) {
            spawnPopup(freshCaster.pos, 'MAESTRÍA +20%', 'portal');
          }
          if (target.statuses.some((s) => s.type === 'invulnerable')) {
            const applyPmBurnAnyway = spell.applyStatus?.type === 'pm_burn';
            const willFly = target.dragonVariant === 'griffin_gold_boss';
            localUnits = localUnits.map((u) => {
              if (u.id === target.id) {
                let nextSt = u.statuses.filter((s) => s.type !== 'invulnerable');
                if (applyPmBurnAnyway && spell.applyStatus) {
                  nextSt = [...nextSt.filter((s) => s.type !== 'pm_burn'), { ...spell.applyStatus }];
                }
                return { ...u, statuses: nextSt, ...(willFly ? { airborne: true } : {}) };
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
          const equipAtkBonus = freshCaster.equipBonusAtk ?? 0;
          const calc = isFixedDamageSpell
            ? {
                amount: Math.max(0, Math.round((spell.fixedDamage ?? 0) + equipAtkBonus)),
                isCrit: false,
                elementRelation: 'neutral' as const,
                furyBonus: 0,
                rangeBonus: false,
              }
            : computeDamage({
                baseDamage: spell.baseDamage,
                attacker: freshCaster,
                defender: target,
                element: spell.element,
                distance: manhattan(freshCaster.pos, target.pos),
                portalMultiplier: portalMult * scaleMult * masteryMult * auraMult,
                timingMultiplier: timingOutcome?.multiplier ?? 1,
                distanceBonus: spell.distanceBonus,
                missingHpBonus: spell.missingHpBonus,
              });

          const shieldAbs = Math.min(target.shield, calc.amount);
          const hpDmg = calc.amount - shieldAbs;
          const nextHp = Math.max(0, target.hp - hpDmg);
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
              } else if (spell.applyStatus.percentCurrentHp) {
                spawnPopup(target.pos, `QUEMA ${Math.round(spell.applyStatus.percentCurrentHp * 100)}%`, 'status');
              }
            }
          }

          localUnits = localUnits.map((u) => {
            if (u.id === target.id) {
              return { ...u, hp: nextHp, shield: nextShield, alive: nextHp > 0, statuses: nextStatuses };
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

          flashUnit(target.id);
          if (calc.isCrit || usedPortal || spell.aoe !== 'single' || spell.wavePush || timingOutcome?.zone === 'yellow' || timingOutcome?.zone === 'green') {
            triggerShake();
          }

          const suffix =
            calc.elementRelation === 'weak'
              ? ' ▲'
              : calc.elementRelation === 'resist'
                ? ' ▼'
                : '';
          const timingBadge = timingOutcome && timingOutcome.bonusText ? ` ${timingOutcome.bonusText}` : '';
          spawnPopup(
            target.pos,
            `-${calc.amount}${calc.isCrit ? '!' : ''}${timingBadge}${suffix}`,
            calc.isCrit || timingOutcome?.zone === 'yellow' ? 'crit' : 'damage'
          );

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
                      ? { ...u, hp: nextHp, shield: curT.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses) }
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
                  ? { ...u, hp: nextHp, shield: occ.shield - shieldAbs, alive: nextHp > 0, statuses: applyGlyphWeaken(u.statuses) }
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
        const castLimitHit = Boolean(sp.maxCastsPerTurn && (activeUnit.castsThisTurn ?? 0) >= sp.maxCastsPerTurn);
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

  const toggleMute = () => {
    setProgression((prev) => ({ ...prev, muted: !prev.muted }));
  };

  // Compute active Tymador glyph walls count for display
  const activeGlyphCount = useMemo(() => {
    if (activeUnit?.archetype !== 'rogue' || bombs.length < 2) return 0;
    return computeBombGlyphs(bombs, obstacles, activeUnit.atk).links.length;
  }, [activeUnit, bombs, obstacles]);

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-hidden">
      {/* Full-bleed painted Wakfu/Waven sky backdrop */}
      <div className="fixed inset-0 -z-10">
        <img
          src={GAME_ASSETS.arenaBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div
          className={`absolute inset-0 transition-colors duration-500 ${
            screen === 'battle'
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
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 max-w-6xl mx-auto">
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
                          setProgression((prev) => ({ ...prev, selectedHeroId: h.id }));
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
                        setProgression((prev) => ({ ...prev, selectedHeroId: h.id }));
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
                Entrar a Mundo 1 ({getHeroDef(progression.selectedHeroId).name})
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
                      {target.hp}/{target.maxHp}
                      {target.shield > 0 && <span className="text-[#0369a1]"> (+{target.shield})</span>}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#2b1d14]/20 overflow-hidden border border-[#3c2b1f]/40">
                    <div
                      className={`h-full transition-all ${target.team === 'player' ? 'bg-[#16a34a]' : 'bg-[#dc2626]'}`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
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
            {/* Floating Spell Tooltip (dismissible with X so it never blocks board vision) */}
            {inspectedSpell && showSpellTooltip && phase === 'player_turn' && (
              <div className="absolute bottom-full left-0 right-0 mb-2 px-2 md:px-5 flex justify-center pointer-events-none z-30">
                <div className="panel-wood rounded-xl px-3.5 py-2.5 text-[#fbf4e4] max-w-xl w-full flex items-start justify-between gap-3 pointer-events-auto shadow-xl">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold leading-tight">
                      <ElementIcon element={inspectedSpell.element} className="w-4 h-4 shrink-0" />
                      <span>{inspectedSpell.name}</span>
                      <span className="text-xs font-semibold text-[#ffd166] tabular-nums">
                        {inspectedSpell.paCost} PA · Alc. {inspectedSpell.minRange}–{inspectedSpell.maxRange}
                        {inspectedSpell.linear ? ' · Línea' : ''}
                        {!inspectedSpell.requiresLos ? ' · Sin LdV' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#e5d8bf] mt-1 leading-snug">{inspectedSpell.description}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar descripción de habilidad"
                    title="Cerrar descripción"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHoveredSpellId(null);
                      setShowSpellTooltip(false);
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="shrink-0 w-7 h-7 rounded-lg bg-[#fffaf0]/15 hover:bg-[#fffaf0]/25 active:scale-95 border border-[#f3cb78]/45 text-[#fbf4e4] flex items-center justify-center transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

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
                            ? activeUnit.archetype === 'beast_hound'
                              ? 'Invocación · 2 hab.'
                              : 'Invocación · 4 PA'
                            : activeUnit.beastFormTurns && activeUnit.beastFormTurns > 0
                              ? `Hombre Bestia · ${activeUnit.beastFormTurns}t (+50%)`
                              : activeUnit.eagleEyeTurns && activeUnit.eagleEyeTurns > 0
                                ? `Ojo de Halcón · ${activeUnit.eagleEyeTurns}t (+3 Alc)`
                                : activeUnit.archetype === 'elemental_mage'
                                  ? `Auras: ${activeUnit.elementalAuras?.length ?? 0}/4 (+${(activeUnit.elementalAuras?.length ?? 0) * 20}% Conv.)${activeUnit.lastElementCast ? ` · ${ELEMENT_META[activeUnit.lastElementCast].label}` : ''}`
                                  : `Niv. ${activeUnit.level}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 mt-1 text-xs font-extrabold tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#b91c1c]">
                        <Heart className="w-3.5 h-3.5 fill-current" />
                        {activeUnit.hp}/{activeUnit.maxHp}
                      </span>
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

              {/* 5 Elemental Spell Buttons in 2 clean rows (never clipped) */}
              <div className="flex-1 flex items-center justify-center py-0.5">
                {activeHeroDef && activeUnit?.team === 'player' ? (
                  <div className="flex flex-col items-center gap-2 w-full max-w-[390px]">
                    {[activeHeroDef.spells.slice(0, 3), activeHeroDef.spells.slice(3, 6)]
                      .filter((row) => row.length > 0)
                      .map((rowSpells, rowIdx) => (
                      <div key={`spell-row-${rowIdx}`} className="flex items-center justify-center gap-2 w-full">
                        {rowSpells.map((sp, colIdx) => {
                          const idx = rowIdx === 0 ? colIdx : colIdx + 3;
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
                            sp.maxCastsPerTurn && (activeUnit.castsThisTurn ?? 0) >= sp.maxCastsPerTurn
                          );
                          const cantAfford =
                            activeUnit.pa < sp.paCost || cd > 0 || beastBlocked || castLimitHit || phase !== 'player_turn';
                          const isSelected = selectedSpellId === sp.id;
                          const isBonusLeap = Boolean(sp.spartanBonusLeap);
                          return (
                            <button
                              key={sp.id}
                              disabled={cantAfford}
                              onMouseEnter={() => setHoveredSpellId(sp.id)}
                              onMouseLeave={() => setHoveredSpellId(null)}
                              onPointerDown={() => {
                                if (!cantAfford) setHoveredSpellId(sp.id);
                              }}
                              onPointerUp={() => setHoveredSpellId(null)}
                              onPointerCancel={() => setHoveredSpellId(null)}
                              onClick={() => {
                                sfx.selectSpell();
                                setSelectedSpellId((prev) => (prev === sp.id ? null : sp.id));
                              }}
                              className={`btn-tactile spell-btn-tactical relative flex flex-col items-center justify-center flex-1 max-w-[122px] min-w-[84px] h-[56px] px-2 rounded-xl border-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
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
                              <div className="absolute top-1 left-1.5 text-[10px] font-extrabold opacity-70 tabular-nums">
                                {idx + 1}
                              </div>
                              <div
                                className="absolute top-1 right-1.5 text-[10px] font-extrabold tabular-nums"
                                style={{ color: isSelected ? '#fff' : isBonusLeap ? '#b45309' : '#1d4ed8' }}
                              >
                                {cd > 0 ? `E${cd}` : isBonusLeap ? 'GRATIS' : `${sp.paCost}PA`}
                              </div>
                              <SpellGlyph spellId={sp.id} element={sp.element} className="spell-btn-glyph w-5 h-5 mt-1" />
                              <span className="text-[10.5px] font-bold truncate max-w-[96px] leading-tight mt-0.5">
                                {sp.id === 'salto_falange'
                                  ? 'Salto*'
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
                    ))}
                  </div>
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
                      Tus héroes recuperan aliento (+42% PV). ¡Prepárate para la oleada final contra{' '}
                      <strong>{dungeon.bossName}</strong> y sus escoltas!
                    </>
                  ) : (
                    <>
                      Tus héroes recuperan aliento (+42% PV) y se preparan para la oleada{' '}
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
          {phase === 'victory' && rewardSummary && (
            <div className="fixed inset-0 z-40 overflow-hidden bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <VictoryCelebration />
              <div className="panel-parchment relative z-10 rounded-3xl p-7 max-w-md w-full text-center space-y-5 animate-fade-in-scale">
                <div>
                  <div className="text-xs font-extrabold text-[#15803d]">
                    {activeWorldEncounter && !activeWorldEncounter.isDungeon ? '¡Dragón Vencido!' : '¡Mazmorra Completada!'}
                  </div>
                  <h3 className="font-display text-3xl font-bold text-[#261a12] mt-1">
                    {rewardSummary.dungeonName}
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-3 rounded-2xl bg-[#fff8e6] border border-[#3c2b1f]/20">
                    <div className="font-display text-2xl font-bold text-[#b45309] tabular-nums">
                      +{rewardSummary.gold}
                    </div>
                    <div className="text-xs font-semibold text-[#6b4f3d]">Dracmas de Oro</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#fff8e6] border border-[#3c2b1f]/20">
                    <div className="font-display text-2xl font-bold text-[#0e7490] tabular-nums">
                      +{rewardSummary.xp}
                    </div>
                    <div className="text-xs font-semibold text-[#6b4f3d]">XP por Héroe</div>
                  </div>
                </div>

                {rewardSummary.relicName && (
                  <p className="text-sm font-bold text-[#0f766e]">
                    ¡Nueva Runa desbloqueada: {rewardSummary.relicName}!
                  </p>
                )}

                {rewardSummary.drops.length > 0 && (
                  <div className="space-y-1.5 rounded-2xl bg-[#fff8e6] border border-[#b45309]/30 p-3 text-left">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#92400e]">
                      ¡Botín obtenido!
                    </div>
                    {rewardSummary.drops.map((d, idx) => (
                      <div key={`${d.name}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#261a12]">{d.name}</span>
                        <span className="text-[11px] font-semibold text-[#7c3d12]">{d.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {rewardSummary.levelUps.length > 0 && (
                  <p className="text-sm font-bold text-[#b45309]">
                    ¡Subida de nivel: {rewardSummary.levelUps.join(', ')}!
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    onClick={() => {
                      sfx.click();
                      setActiveWorldEncounter(null);
                      setScreen('world');
                    }}
                    className="btn-tactile flex-1 py-3 rounded-xl bg-[#e85d2a] text-white font-bold text-sm border-2 border-[#3c1b0e] shadow-[0_3px_0_#3c1b0e] cursor-pointer"
                  >
                    Volver a Mundo 1
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* DEFEAT OVERLAY */}
          {phase === 'defeat' && (
            <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="panel-parchment rounded-3xl p-7 max-w-md w-full text-center space-y-5 animate-fade-in-scale">
                <h3 className="font-display text-3xl font-bold text-[#991b1b]">Grupo Derrotado</h3>
                <p className="text-sm text-[#4a3628]">
                  Los dragones han protegido su guarida. Mejora a tus héroes o prueba nuevas combinaciones de portales.
                </p>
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
          onClose={() => setInventoryOpen(false)}
        />
      )}

      {shopTier !== null && (
        <ShopModal
          progression={progression}
          defaultTier={shopTier}
          onBuyItem={handleBuyRelic}
          onClose={() => setShopTier(null)}
        />
      )}

      {previewHeroId !== null && (
        <HeroSkillPreviewModal
          hero={getHeroDef(previewHeroId)}
          onPlay={() => {
            sfx.selectSpell();
            setProgression((prev) => ({ ...prev, selectedHeroId: previewHeroId }));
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
