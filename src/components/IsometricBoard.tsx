import React, { useEffect, useMemo, useRef } from 'react';
import { ELEMENT_META, UNICORN_BOSS_PHASES } from '../game/assets';
import { GRID_COLS, GRID_ROWS } from '../game/data';
import { computeBombGlyphs, computeWindBouncePath, evaluateTimingShot, getActivePortals, getAoeTiles, getExitPortal, getGreatWallTiles, getPortalChain, getShotgunBlastTiles, getSweetSpot50Pct, getWavePushTiles, hasLineOfSight, isPortalActive, isTileInSmoke, manhattan, MAX_GLYPH_SPAN, posKey, resolvePortalTarget, TIMING_BAR_SEGMENTS, unitAt } from '../game/tactics';
import {
  ActiveVfx,
  BiomeType,
  Bomb,
  FloatingPopup,
  GridPos,
  InfestedZone,
  Portal,
  PrepFormation,
  ShurikenMark,
  SmokeZone,
  SpartanWall,
  Spell,
  TideMarker,
  TimingShotState,
  Unit,
} from '../game/types';
import { DragonSprite, HeroSprite, LightModeAura } from './UnitSprites';

const TILE_W = 86;
const TILE_H = 44;
const TILE_DEPTH = 20;

const BOARD_MARGIN_X = 68;
const BOARD_MARGIN_TOP = 112;
const BOARD_MARGIN_BOTTOM = 100;

const ORIGIN_X = BOARD_MARGIN_X + GRID_ROWS * (TILE_W / 2);
const ORIGIN_Y = BOARD_MARGIN_TOP + TILE_H / 2;
const VIEW_W = BOARD_MARGIN_X * 2 + (GRID_COLS + GRID_ROWS) * (TILE_W / 2);
const VIEW_H = BOARD_MARGIN_TOP + (GRID_COLS + GRID_ROWS) * (TILE_H / 2) + BOARD_MARGIN_BOTTOM;

function isoToScreen(x: number, y: number): { sx: number; sy: number } {
  return {
    sx: ORIGIN_X + (x - y) * (TILE_W / 2),
    sy: ORIGIN_Y + (x + y) * (TILE_H / 2),
  };
}

function buildJaggedBolt(
  pts: Array<{ sx: number; sy: number }>,
  seed: number,
  amp = 11
): string {
  if (pts.length < 2) return '';
  const out: string[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.sx - a.sx;
    const dy = b.sy - a.sy;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = Math.max(3, Math.min(7, Math.round(len / 34)));
    out.push(`${a.sx.toFixed(1)},${a.sy.toFixed(1)}`);
    for (let s = 1; s < segs; s++) {
      const t = s / segs;
      const hash = Math.sin((seed + i * 17 + s * 31) * 12.9898) * 43758.5453;
      const rand = hash - Math.floor(hash) - 0.5;
      const offset = rand * 2 * amp;
      out.push(`${(a.sx + dx * t + nx * offset).toFixed(1)},${(a.sy + dy * t + ny * offset).toFixed(1)}`);
    }
  }
  const last = pts[pts.length - 1];
  out.push(`${last.sx.toFixed(1)},${last.sy.toFixed(1)}`);
  return out.join(' ');
}

const BIOME_STYLES: Record<
  BiomeType,
  {
    tileA: string;
    tileB: string;
    stroke: string;
    sideLeft: string;
    sideRight: string;
    skirtDark: string;
    pillarTop: string;
    pillarLeft: string;
    pillarRight: string;
    accentRune: string;
  }
> = {
  ember: {
    tileA: '#4e4546',
    tileB: '#41393a',
    stroke: '#f97316',
    sideLeft: '#352b2d',
    sideRight: '#271e20',
    skirtDark: '#1b1416',
    pillarTop: '#584c4e',
    pillarLeft: '#3b3133',
    pillarRight: '#282022',
    accentRune: '#fb923c',
  },
  tide: {
    tileA: '#c6e5df',
    tileB: '#add6d0',
    stroke: '#346367',
    sideLeft: '#5a9498',
    sideRight: '#3c6f75',
    skirtDark: '#23474d',
    pillarTop: '#f1f5f4',
    pillarLeft: '#89b4b8',
    pillarRight: '#5e8b91',
    accentRune: '#38bdf8',
  },
  amber: {
    tileA: '#d9c58e',
    tileB: '#cbb47a',
    stroke: '#5e4b26',
    sideLeft: '#8f723c',
    sideRight: '#6d5428',
    skirtDark: '#473416',
    pillarTop: '#e8d9ac',
    pillarLeft: '#9e844a',
    pillarRight: '#725c2e',
    accentRune: '#a3c938',
  },
  storm: {
    tileA: '#bfd8df',
    tileB: '#a9c7d1',
    stroke: '#2e5166',
    sideLeft: '#547b91',
    sideRight: '#3b5d73',
    skirtDark: '#1f374a',
    pillarTop: '#eef6f8',
    pillarLeft: '#88aab8',
    pillarRight: '#5b7f91',
    accentRune: '#ffd166',
  },
};

const GOLD_TEMPLE_STYLE = {
  tileA: '#f8e3a1',
  tileB: '#edd07c',
  stroke: '#a87424',
  sideLeft: '#c99333',
  sideRight: '#9e6b1e',
  skirtDark: '#6b4512',
  pillarTop: '#fceab2',
  pillarLeft: '#d8a440',
  pillarRight: '#a57121',
  accentRune: '#fef08a',
};

interface IsometricBoardProps {
  biome: BiomeType;
  units: Unit[];
  obstacles: GridPos[];
  portals: Portal[];
  bombs: Bomb[];
  spartanWalls?: SpartanWall[];
  smokeZone?: SmokeZone | null;
  infestedZones?: InfestedZone[];
  tideMarkers?: TideMarker[];
  shurikenMark?: ShurikenMark | null;
  carrots?: GridPos[];
  activeUnitId: string | null;
  selectedSpell: Spell | null;
  reachableTiles: Map<string, { cost: number; path: GridPos[]; viaPortal?: boolean }>;
  spellTargets: GridPos[];
  hoverPos: GridPos | null;
  onHoverTile: (pos: GridPos | null) => void;
  onClickTile: (pos: GridPos) => void;
  popups: FloatingPopup[];
  vfxList: ActiveVfx[];
  shaking: boolean;
  heavyShaking?: boolean;
  isPlayerTurn: boolean;
  timingShot?: TimingShotState | null;
  timingValueRef?: React.MutableRefObject<number>;
  pendingCastPos?: GridPos | null;
  onConfirmCast?: () => void;
  onCancelCast?: () => void;
  onInspectUnit?: (unitId: string) => void;
  isPrepPhase?: boolean;
  prepFormations?: PrepFormation[];
  selectedPrepId?: number;
  onSelectPrepFormation?: (id: number) => void;
  isDragonArena?: boolean;
  isGoldTempleArena?: boolean;
}

const TimingBarSvg: React.FC<{
  x: number;
  y: number;
  timingShot: TimingShotState;
  timingValueRef?: React.MutableRefObject<number>;
}> = ({ x, y, timingShot, timingValueRef }) => {
  const needleRef = useRef<SVGGElement | null>(null);
  const localValRef = useRef(0);
  const dirRef = useRef(1);

  const barW = 156;
  const halfW = barW / 2;
  const barH = 18;
  const toX = (v: number) => -halfW + (v / 100) * barW;

  useEffect(() => {
    if (timingShot.locked) {
      const val = timingShot.lockedValue ?? localValRef.current;
      if (needleRef.current) {
        needleRef.current.setAttribute('transform', `translate(${toX(val).toFixed(2)}, 0)`);
      }
      return;
    }

    localValRef.current = 0;
    dirRef.current = 1;
    if (timingValueRef) timingValueRef.current = 0;

    let rafId = 0;
    let lastTs = performance.now();
    const speed = 112; // units per second (crisp, responsive duel bar)

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      let next = localValRef.current + dirRef.current * speed * dt;
      if (next >= 100) {
        next = 100 - (next - 100);
        dirRef.current = -1;
      } else if (next <= 0) {
        next = -next;
        dirRef.current = 1;
      }
      localValRef.current = next;
      if (timingValueRef) timingValueRef.current = next;
      if (needleRef.current) {
        needleRef.current.setAttribute('transform', `translate(${toX(next).toFixed(2)}, 0)`);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [timingShot.locked, timingShot.lockedValue, timingValueRef]);

  const evalResult = timingShot.locked && timingShot.lockedValue !== null
    ? evaluateTimingShot(timingShot.lockedValue)
    : null;

  const headerText = evalResult ? evalResult.label : '¡DISPARA! (Clic / Espacio)';
  const headerColor = !evalResult
    ? '#fef9c3'
    : evalResult.zone === 'yellow'
      ? '#fde047'
      : evalResult.zone === 'green'
        ? '#4ade80'
        : evalResult.zone === 'red'
          ? '#f87171'
          : '#e5e7eb';

  const seg = TIMING_BAR_SEGMENTS;
  const rx = (a: number, b: number) => ({
    x: toX(a),
    width: ((b - a) / 100) * barW,
  });

  const redL = rx(seg.redLeft[0], seg.redLeft[1]);
  const greenL = rx(seg.greenLeft[0], seg.greenLeft[1]);
  const yellowC = rx(seg.yellow[0], seg.yellow[1]);
  const greenR = rx(seg.greenRight[0], seg.greenRight[1]);
  const redR = rx(seg.redRight[0], seg.redRight[1]);

  return (
    <g transform={`translate(${x}, ${Math.max(48, y)})`} pointerEvents="none">
      {/* Header label */}
      <text
        x="0"
        y="-16"
        textAnchor="middle"
        fontSize="12.5"
        fontWeight="900"
        fill={headerColor}
        stroke="#1c120d"
        strokeWidth="4"
        paintOrder="stroke"
      >
        {headerText}
      </text>

      {/* Drop shadow & wooden brass outer frame */}
      <rect
        x={-halfW - 4}
        y={-barH / 2 - 4}
        width={barW + 8}
        height={barH + 8}
        rx="8"
        fill="#1a120d"
        stroke={evalResult?.zone === 'yellow' ? '#facc15' : '#d9a13c'}
        strokeWidth={evalResult?.zone === 'yellow' ? '3' : '2.2'}
      />

      {/* Base dark track */}
      <rect x={-halfW} y={-barH / 2} width={barW} height={barH} rx="5" fill="#2c241f" />

      {/* Red zones (+25% damage — largest colored zone) */}
      <rect x={redL.x} y={-barH / 2 + 1} width={redL.width} height={barH - 2} fill="#dc2626" opacity={evalResult?.zone === 'red' ? 1 : 0.88} />
      <rect x={redR.x} y={-barH / 2 + 1} width={redR.width} height={barH - 2} fill="#dc2626" opacity={evalResult?.zone === 'red' ? 1 : 0.88} />

      {/* Green zones (+50% damage — medium) */}
      <rect x={greenL.x} y={-barH / 2 + 1} width={greenL.width} height={barH - 2} fill="#16a34a" opacity={evalResult?.zone === 'green' ? 1 : 0.92} />
      <rect x={greenR.x} y={-barH / 2 + 1} width={greenR.width} height={barH - 2} fill="#16a34a" opacity={evalResult?.zone === 'green' ? 1 : 0.92} />

      {/* Yellow center sweet spot (+200% damage — tiny!) */}
      <rect
        x={yellowC.x}
        y={-barH / 2}
        width={yellowC.width}
        height={barH}
        fill="#facc15"
        stroke="#fef9c3"
        strokeWidth="1"
      />

      {/* Subtle top gloss line */}
      <rect x={-halfW + 2} y={-barH / 2 + 2} width={barW - 4} height="3" rx="1.5" fill="#ffffff" opacity="0.22" />

      {/* Tiny legend labels under each zone */}
      <text x={redL.x + redL.width / 2} y={barH / 2 + 13} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fca5a5" stroke="#1c120d" strokeWidth="2.6" paintOrder="stroke">
        +25%
      </text>
      <text x={greenL.x + greenL.width / 2} y={barH / 2 + 13} textAnchor="middle" fontSize="8" fontWeight="900" fill="#86efac" stroke="#1c120d" strokeWidth="2.6" paintOrder="stroke">
        +50%
      </text>
      <text x={0} y={barH / 2 + 13} textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#fde047" stroke="#1c120d" strokeWidth="2.8" paintOrder="stroke">
        +200%
      </text>
      <text x={greenR.x + greenR.width / 2} y={barH / 2 + 13} textAnchor="middle" fontSize="8" fontWeight="900" fill="#86efac" stroke="#1c120d" strokeWidth="2.6" paintOrder="stroke">
        +50%
      </text>
      <text x={redR.x + redR.width / 2} y={barH / 2 + 13} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fca5a5" stroke="#1c120d" strokeWidth="2.6" paintOrder="stroke">
        +25%
      </text>

      {/* Moving crisp reticle needle */}
      <g ref={needleRef} transform={`translate(${toX(timingShot.lockedValue ?? 0).toFixed(2)}, 0)`}>
        <polygon points="0,-10 -5,-15 5,-15" fill="#ffffff" stroke="#1c120d" strokeWidth="1.4" />
        <rect x="-2.2" y={-barH / 2 - 2} width="4.4" height={barH + 4} rx="2" fill="#ffffff" stroke="#1c120d" strokeWidth="1.5" />
        <polygon points="0,10 -5,15 5,15" fill="#ffffff" stroke="#1c120d" strokeWidth="1.4" />
      </g>
    </g>
  );
};

export const IsometricBoard: React.FC<IsometricBoardProps> = ({
  biome,
  units,
  obstacles,
  portals,
  bombs,
  spartanWalls = [],
  smokeZone = null,
  infestedZones = [],
  tideMarkers = [],
  shurikenMark = null,
  carrots = [],
  activeUnitId,
  selectedSpell,
  reachableTiles,
  spellTargets,
  hoverPos,
  onHoverTile,
  onClickTile,
  popups,
  vfxList,
  shaking,
  heavyShaking = false,
  isPlayerTurn,
  timingShot,
  timingValueRef,
  pendingCastPos = null,
  onConfirmCast,
  onCancelCast,
  onInspectUnit,
  isPrepPhase = false,
  prepFormations = [],
  selectedPrepId = 2,
  onSelectPrepFormation,
  isDragonArena = false,
  isGoldTempleArena = false,
}) => {
  const isVolcanic = !isGoldTempleArena && (isDragonArena || biome === 'ember');
  const b = isGoldTempleArena
    ? GOLD_TEMPLE_STYLE
    : isDragonArena
      ? BIOME_STYLES.ember
      : BIOME_STYLES[biome];
  const activeUnit = units.find((u) => u.id === activeUnitId && u.alive) ?? null;
  const effectiveHoverPos = pendingCastPos ?? hoverPos;

  // Press-and-hold timer to inspect any unit on a tile without triggering click/move/cast
  const holdTimerRef = useRef<number | null>(null);
  const holdFiredRef = useRef(false);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHoldTimer(), []);

  // Standing tiles of all living enemies (rendered clearly and used for tile-only hitboxes)
  const enemyTileSet = useMemo(() => {
    const s = new Set<string>();
    for (const u of units) {
      if (u.alive && u.team === 'enemy') {
        s.add(posKey(u.pos));
      }
    }
    return s;
  }, [units]);

  // Quick lookup of living unit by tile key for press-and-hold inspection
  const unitByTile = useMemo(() => {
    const m = new Map<string, Unit>();
    for (const u of units) {
      if (u.alive) m.set(posKey(u.pos), u);
    }
    return m;
  }, [units]);

  const spellTargetSet = useMemo(() => {
    const s = new Set<string>();
    spellTargets.forEach((p) => s.add(posKey(p)));
    return s;
  }, [spellTargets]);

  const prepHeroTileMap = useMemo(() => {
    const m = new Map<string, number>();
    if (!isPrepPhase) return m;
    for (const f of prepFormations) {
      for (const p of f.heroSpawns) {
        if (!m.has(posKey(p)) || f.id === selectedPrepId) {
          m.set(posKey(p), f.id);
        }
      }
    }
    return m;
  }, [isPrepPhase, prepFormations, selectedPrepId]);

  const prepEnemyTileSet = useMemo(() => {
    const s = new Set<string>();
    if (!isPrepPhase) return s;
    const selected = prepFormations.find((f) => f.id === selectedPrepId);
    if (selected) {
      for (const p of selected.enemySpawns) s.add(posKey(p));
    }
    return s;
  }, [isPrepPhase, prepFormations, selectedPrepId]);

  const spellRangeSet = useMemo(() => {
    const s = new Set<string>();
    if (!selectedSpell || !activeUnit || !isPlayerTurn) return s;
    const hasHalcon = activeUnit.archetype === 'gunslinger' && activeUnit.coltMode === 'halcon';
    const effMaxRange =
      selectedSpell.targetMode !== 'self'
        ? selectedSpell.maxRange +
          ((activeUnit.eagleEyeTurns ?? 0) > 0 ? 3 : 0) +
          (hasHalcon && selectedSpell.maxRange > 0 ? 2 : 0)
        : selectedSpell.maxRange;
    for (let x = 0; x < GRID_COLS; x++) {
      for (let y = 0; y < GRID_ROWS; y++) {
        const d = manhattan(activeUnit.pos, { x, y });
        if (d < selectedSpell.minRange || d > effMaxRange) continue;
        if (selectedSpell.linear && activeUnit.pos.x !== x && activeUnit.pos.y !== y) continue;
        s.add(posKey({ x, y }));
      }
    }
    return s;
  }, [selectedSpell, activeUnit, isPlayerTurn]);

  const obstacleSet = useMemo(() => {
    const s = new Set<string>();
    obstacles.forEach((p) => s.add(posKey(p)));
    return s;
  }, [obstacles]);

  // Enemies clearly hit by the spell (within range AND not blocked by walls)
  const enemyInRangeSet = useMemo(() => {
    const s = new Set<string>();
    if (!selectedSpell || !activeUnit || !isPlayerTurn) return s;
    spellTargets.forEach((p) => {
      const occ = unitAt(p, units);
      if (occ && occ.team === 'enemy') {
        s.add(posKey(p));
      }
    });
    return s;
  }, [selectedSpell, activeUnit, isPlayerTurn, spellTargets, units]);

  // Tiles inside spell range distance that are blocked by a wall/obstacle (no LOS)
  const blockedLosSet = useMemo(() => {
    const s = new Set<string>();
    if (!selectedSpell || !activeUnit || !isPlayerTurn || !selectedSpell.requiresLos) return s;
    if ((activeUnit.eagleEyeTurns ?? 0) > 0) return s;
    for (let x = 0; x < GRID_COLS; x++) {
      for (let y = 0; y < GRID_ROWS; y++) {
        const p = { x, y };
        const key = posKey(p);
        if (!spellRangeSet.has(key)) continue;
        if (obstacleSet.has(key) || !hasLineOfSight(activeUnit.pos, p, obstacles, units)) {
          s.add(key);
        }
      }
    }
    return s;
  }, [selectedSpell, activeUnit, isPlayerTurn, spellRangeSet, obstacleSet, obstacles, units]);

  // Compute hover preview (movement path OR spell AoE + portal redirection)
  const hoverPath = useMemo(() => {
    if (!hoverPos || selectedSpell || !isPlayerTurn) return null;
    return reachableTiles.get(posKey(hoverPos)) ?? null;
  }, [hoverPos, selectedSpell, reachableTiles, isPlayerTurn]);

  const spellPreview = useMemo(() => {
    if (!effectiveHoverPos || !selectedSpell || !activeUnit || !isPlayerTurn) return null;
    if (!spellTargetSet.has(posKey(effectiveHoverPos))) return null;

    if (selectedSpell.canUsePortal && portals.length >= 2) {
      const redir = resolvePortalTarget(
        activeUnit.pos,
        effectiveHoverPos,
        portals,
        units,
        obstacles,
        selectedSpell.requiresLos && (activeUnit.eagleEyeTurns ?? 0) <= 0
      );
      if (redir.usedPortal && redir.entryPortal && redir.exitPortal) {
        return {
          redirected: true,
          entry: redir.entryPortal.pos,
          exit: redir.exitPortal.pos,
          chain: redir.chain.map((p) => p.pos),
          finalPos: redir.targetPos,
          mult: redir.damageMultiplier,
          aoe: getAoeTiles(redir.targetPos, selectedSpell.aoe),
        };
      }
    }

    if (selectedSpell.wavePush) {
      const wave = getWavePushTiles(activeUnit.pos, effectiveHoverPos);
      return {
        redirected: false,
        entry: null as GridPos | null,
        exit: null as GridPos | null,
        chain: [] as GridPos[],
        finalPos: effectiveHoverPos,
        mult: 1,
        aoe: wave.map((w) => w.pos),
        wavePush: wave,
      };
    }

    if (selectedSpell.greatWallLine) {
      const wallTiles = getGreatWallTiles(activeUnit.pos, effectiveHoverPos, 2);
      return {
        redirected: false,
        entry: null as GridPos | null,
        exit: null as GridPos | null,
        chain: [] as GridPos[],
        finalPos: effectiveHoverPos,
        mult: 1,
        aoe: wallTiles,
      };
    }

    if (selectedSpell.coltShotgunBlast) {
      const hasHalcon = activeUnit.archetype === 'gunslinger' && activeUnit.coltMode === 'halcon';
      const effRange = selectedSpell.maxRange + ((activeUnit.eagleEyeTurns ?? 0) > 0 ? 3 : 0) + (hasHalcon ? 2 : 0);
      const blast = getShotgunBlastTiles(activeUnit.pos, effectiveHoverPos, units, effRange);
      return {
        redirected: false,
        entry: null as GridPos | null,
        exit: null as GridPos | null,
        chain: [] as GridPos[],
        finalPos: blast.firstHit,
        mult: 1,
        aoe: blast.spreadTiles,
      };
    }

    if (selectedSpell.coltSummonCoffinAction) {
      return {
        redirected: false,
        entry: null as GridPos | null,
        exit: null as GridPos | null,
        chain: [] as GridPos[],
        finalPos: effectiveHoverPos,
        mult: 1,
        aoe: getAoeTiles(effectiveHoverPos, 'diamond3'),
      };
    }

    if (selectedSpell.sporePlantMushroom) {
      return {
        redirected: false,
        entry: null as GridPos | null,
        exit: null as GridPos | null,
        chain: [] as GridPos[],
        finalPos: effectiveHoverPos,
        mult: 1,
        aoe: getAoeTiles(effectiveHoverPos, 'diamond1'),
      };
    }

    if (selectedSpell.mushroomBurstAction) {
      return {
        redirected: false,
        entry: null as GridPos | null,
        exit: null as GridPos | null,
        chain: [] as GridPos[],
        finalPos: activeUnit.pos,
        mult: 1,
        aoe: getAoeTiles(activeUnit.pos, 'diamond3'),
      };
    }

    if (selectedSpell.windBounceAction || selectedSpell.windWallJumpAction) {
      const bounceRes = computeWindBouncePath(
        activeUnit.pos,
        effectiveHoverPos,
        obstacles,
        spartanWalls,
        bombs,
        units,
        activeUnit.id,
        selectedSpell.windWallJumpAction ? 4 : 7,
        selectedSpell.windWallJumpAction ? 2 : 3,
        Boolean(selectedSpell.windWallJumpAction)
      );
      return {
        redirected: false,
        entry: null as GridPos | null,
        exit: null as GridPos | null,
        chain: [] as GridPos[],
        finalPos: bounceRes.landingPos,
        mult: 1,
        aoe: bounceRes.path,
        windBounce: bounceRes,
      };
    }

    return {
      redirected: false,
      entry: null as GridPos | null,
      exit: null as GridPos | null,
      chain: [] as GridPos[],
      finalPos: effectiveHoverPos,
      mult: 1,
      aoe: getAoeTiles(effectiveHoverPos, selectedSpell.aoe),
    };
  }, [effectiveHoverPos, selectedSpell, activeUnit, spellTargetSet, portals, units, obstacles, spartanWalls, bombs, isPlayerTurn]);

  const activePortals = useMemo(() => getActivePortals(portals, units), [portals, units]);

  // Automatic portal exit preview shown IMMEDIATELY when a portal-capable spell is selected
  const autoPortalPreviews = useMemo(() => {
    if (!selectedSpell || !selectedSpell.canUsePortal || !activeUnit || !isPlayerTurn || activePortals.length < 2) {
      return [];
    }
    const list: Array<{
      entry: Portal;
      exit: Portal;
      chain: Portal[];
      finalPos: GridPos;
      mult: number;
      hitsEnemy: boolean;
      isHovered: boolean;
    }> = [];

    for (const pt of activePortals) {
      const d = manhattan(activeUnit.pos, pt.pos);
      if (d < selectedSpell.minRange || d > selectedSpell.maxRange) continue;
      if (selectedSpell.linear && activeUnit.pos.x !== pt.pos.x && activeUnit.pos.y !== pt.pos.y) continue;
      if (selectedSpell.requiresLos && !hasLineOfSight(activeUnit.pos, pt.pos, obstacles, units)) continue;

      const redir = resolvePortalTarget(
        activeUnit.pos,
        pt.pos,
        portals,
        units,
        obstacles,
        selectedSpell.requiresLos
      );
      if (!redir.usedPortal || !redir.exitPortal) continue;
      const targetOcc = unitAt(redir.targetPos, units);
      list.push({
        entry: pt,
        exit: redir.exitPortal,
        chain: redir.chain,
        finalPos: redir.targetPos,
        mult: redir.damageMultiplier,
        hitsEnemy: Boolean(targetOcc && targetOcc.team === 'enemy'),
        isHovered: Boolean(hoverPos && hoverPos.x === pt.pos.x && hoverPos.y === pt.pos.y),
      });
    }
    return list;
  }, [selectedSpell, activeUnit, isPlayerTurn, activePortals, portals, obstacles, units, hoverPos]);

  const aoeSet = useMemo(() => {
    const s = new Set<string>();
    spellPreview?.aoe.forEach((p) => s.add(posKey(p)));
    return s;
  }, [spellPreview]);

  // All grid tiles sorted back-to-front
  const tiles = useMemo(() => {
    const list: Array<{ x: number; y: number; key: string }> = [];
    for (let s = 0; s <= GRID_COLS + GRID_ROWS - 2; s++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const y = s - x;
        if (y >= 0 && y < GRID_ROWS) {
          list.push({ x, y, key: `${x},${y}` });
        }
      }
    }
    return list;
  }, []);

  // Synchronized portal links following the actual NEAREST-NEIGHBOR proximity chain
  const portalLinks = useMemo(() => {
    if (activePortals.length < 2) return [];
    let start = activePortals[0];
    const hoveredPortal = hoverPos
      ? activePortals.find((p) => p.pos.x === hoverPos.x && p.pos.y === hoverPos.y)
      : undefined;
    if (hoveredPortal) {
      start = hoveredPortal;
    } else if (activeUnit) {
      let bestDist = Infinity;
      for (const p of activePortals) {
        const d = manhattan(activeUnit.pos, p.pos);
        if (d < bestDist) {
          bestDist = d;
          start = p;
        }
      }
    }
    const chain = getPortalChain(start, portals, units);
    const links: Array<{ from: Portal; to: Portal }> = [];
    for (let i = 0; i < chain.length - 1; i++) {
      links.push({ from: chain[i], to: chain[i + 1] });
    }
    return links;
  }, [activePortals, portals, units, hoverPos, activeUnit]);

  // Active straight + diagonal Bomb Glyph Walls
  const ownerAtk = useMemo(() => {
    const rogue = units.find((u) => u.archetype === 'rogue' && u.alive);
    return rogue?.atk ?? activeUnit?.atk ?? 10;
  }, [units, activeUnit]);

  const activeGlyphs = useMemo(
    () => computeBombGlyphs(bombs, obstacles, ownerAtk),
    [bombs, obstacles, ownerAtk]
  );

  // Live preview of straight & diagonal glyphs formed if placing a bomb on hoverPos
  const previewGlyphLinks = useMemo(() => {
    if (!selectedSpell?.bombAction || !hoverPos || !isPlayerTurn) return [];
    if (!spellTargetSet.has(posKey(hoverPos))) return [];
    const ghost: Bomb = {
      id: '__ghost_bomb__',
      pos: hoverPos,
      element: selectedSpell.bombElement ?? selectedSpell.element,
      ownerId: activeUnit?.id ?? 'rax',
      createdAt: 0,
      charge: 0,
      hp: 95,
      maxHp: 95,
    };
    const simulated = computeBombGlyphs([...bombs, ghost], obstacles, ownerAtk);
    return simulated.links.filter(
      (lnk) => lnk.from.id === ghost.id || lnk.to.id === ghost.id
    );
  }, [selectedSpell, hoverPos, isPlayerTurn, spellTargetSet, bombs, obstacles, ownerAtk, activeUnit]);

  // Warn when hovering a tile aligned straight/diagonally beyond MAX_GLYPH_SPAN (disarmed!)
  const overLimitGlyphPreviews = useMemo(() => {
    if (!selectedSpell?.bombAction || !hoverPos || !isPlayerTurn) return [];
    if (!spellTargetSet.has(posKey(hoverPos))) return [];
    const list: Array<{ from: GridPos; to: GridPos; dist: number }> = [];
    for (const bm of bombs) {
      const dx = Math.abs(bm.pos.x - hoverPos.x);
      const dy = Math.abs(bm.pos.y - hoverPos.y);
      const straight = (dx === 0 && dy > MAX_GLYPH_SPAN) || (dy === 0 && dx > MAX_GLYPH_SPAN);
      const diag = dx === dy && dx > MAX_GLYPH_SPAN;
      if (straight || diag) {
        list.push({ from: bm.pos, to: hoverPos, dist: Math.max(dx, dy) });
      }
    }
    return list;
  }, [selectedSpell, hoverPos, isPlayerTurn, spellTargetSet, bombs]);

  // Depth-sorted entities (obstacles + Spartan walls + bombs + alive units)
  const renderEntities = useMemo(() => {
    type Entity =
      | { kind: 'obstacle'; depth: number; pos: GridPos; id: string }
      | { kind: 'wall'; depth: number; wall: SpartanWall; id: string }
      | { kind: 'bomb'; depth: number; bomb: Bomb; id: string }
      | { kind: 'unit'; depth: number; unit: Unit; id: string };

    const list: Entity[] = [];
    obstacles.forEach((o) => {
      list.push({ kind: 'obstacle', depth: o.x + o.y + 0.1, pos: o, id: `obs-${o.x}-${o.y}` });
    });
    spartanWalls.forEach((w) => {
      list.push({ kind: 'wall', depth: w.pos.x + w.pos.y + 0.14, wall: w, id: w.id });
    });
    bombs.forEach((bm) => {
      list.push({ kind: 'bomb', depth: bm.pos.x + bm.pos.y + 0.16, bomb: bm, id: bm.id });
    });
    units.forEach((u) => {
      if (u.alive) {
        list.push({ kind: 'unit', depth: u.pos.x + u.pos.y + 0.2, unit: u, id: u.id });
      }
    });
    return list.sort((a, c) => a.depth - c.depth);
  }, [obstacles, spartanWalls, bombs, units]);

  // Floating island diamond corners for underside rock mass
  const topCorner = isoToScreen(0, -0.5);
  const rightCorner = isoToScreen(GRID_COLS - 0.5, -0.5);
  const bottomCorner = isoToScreen(GRID_COLS - 0.5, GRID_ROWS - 0.5);
  const leftCorner = isoToScreen(-0.5, GRID_ROWS - 0.5);

  const islandBottomLeft = `${leftCorner.sx},${leftCorner.sy + TILE_H / 2 + TILE_DEPTH} ${bottomCorner.sx},${bottomCorner.sy + TILE_H / 2 + TILE_DEPTH} ${bottomCorner.sx},${bottomCorner.sy + TILE_H / 2 + TILE_DEPTH + 44} ${leftCorner.sx + 28},${leftCorner.sy + TILE_H / 2 + TILE_DEPTH + 34}`;
  const islandBottomRight = `${bottomCorner.sx},${bottomCorner.sy + TILE_H / 2 + TILE_DEPTH} ${rightCorner.sx},${rightCorner.sy + TILE_H / 2 + TILE_DEPTH} ${rightCorner.sx - 28},${rightCorner.sy + TILE_H / 2 + TILE_DEPTH + 34} ${bottomCorner.sx},${bottomCorner.sy + TILE_H / 2 + TILE_DEPTH + 44}`;

  // Suppress unused warning while keeping topCorner documented for geometry
  void topCorner;

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center select-none ${
        heavyShaking ? 'animate-arena-shake-heavy' : shaking ? 'animate-arena-shake' : ''
      }`}
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="w-full h-full max-w-[1280px] max-h-[720px] drop-shadow-[0_18px_28px_rgba(10,20,30,0.42)]"
        role="img"
        aria-label="Tablero táctico isométrico de Drakoa"
      >
        <defs>
          <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="portalGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#e0faff" stopOpacity="0.98" />
            <stop offset="48%" stopColor="#22d3ee" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#0e7490" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="lavaFallGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
            <stop offset="32%" stopColor="#fb923c" stopOpacity="0.92" />
            <stop offset="78%" stopColor="#ea580c" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#c2410c" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="lavaGlowAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f97316" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#ea580c" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#7c2d12" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="goldAuraGrad" cx="50%" cy="46%" r="56%">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.52" />
            <stop offset="52%" stopColor="#f59e0b" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#78350f" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="goldSunbeamGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.44" />
            <stop offset="60%" stopColor="#fde68a" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="goldWallLeftGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fae39d" />
            <stop offset="55%" stopColor="#dfb052" />
            <stop offset="100%" stopColor="#a67223" />
          </linearGradient>
          <linearGradient id="goldWallRightGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f2d47e" />
            <stop offset="55%" stopColor="#c99535" />
            <stop offset="100%" stopColor="#8c5c19" />
          </linearGradient>
          <linearGradient id="goldFlameGrad" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="55%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#fffbeb" />
          </linearGradient>
        </defs>

        {/* Warm magma underglow beneath the floating volcanic arena */}
        {isVolcanic && (
          <ellipse
            cx={(leftCorner.sx + rightCorner.sx) / 2}
            cy={bottomCorner.sy + 34}
            rx={(rightCorner.sx - leftCorner.sx) * 0.48}
            ry="68"
            fill="url(#lavaGlowAura)"
            pointerEvents="none"
          />
        )}

        {/* Golden Temple Colosseum: sunlit halo, sunbeams & arched colonnade behind back edges */}
        {isGoldTempleArena && (() => {
          const backApex = isoToScreen(-0.5, -0.5);
          const lerp = (a: number, c: number, t: number) => a + (c - a) * t;
          const wallH = 66;
          const colStepLeft = [0, 0.25, 0.5, 0.75, 1];
          const colStepRight = [0, 0.2, 0.4, 0.6, 0.8, 1];
          const brazierPts = [
            { x: backApex.sx, y: backApex.sy - 14 },
            { x: lerp(backApex.sx, leftCorner.sx, 0.5), y: lerp(backApex.sy, leftCorner.sy, 0.5) - 10 },
            { x: lerp(backApex.sx, rightCorner.sx, 0.4), y: lerp(backApex.sy, rightCorner.sy, 0.4) - 10 },
            { x: lerp(backApex.sx, rightCorner.sx, 0.8), y: lerp(backApex.sy, rightCorner.sy, 0.8) - 10 },
          ];
          return (
            <g pointerEvents="none">
              {/* Soft radiant sunlight behind the golden colosseum */}
              <ellipse
                cx={(leftCorner.sx + rightCorner.sx) / 2}
                cy={backApex.sy + 145}
                rx={(rightCorner.sx - leftCorner.sx) * 0.54}
                ry="190"
                fill="url(#goldAuraGrad)"
              />
              {/* Diagonal sunlit temple shafts */}
              <polygon
                points={`${backApex.sx - 340},0 ${backApex.sx - 190},0 ${backApex.sx + 90},${backApex.sy + 260} ${backApex.sx - 90},${backApex.sy + 260}`}
                fill="url(#goldSunbeamGrad)"
              />
              <polygon
                points={`${backApex.sx - 40},0 ${backApex.sx + 100},0 ${backApex.sx + 380},${backApex.sy + 260} ${backApex.sx + 210},${backApex.sy + 260}`}
                fill="url(#goldSunbeamGrad)"
              />

              {/* Back-Left Colosseum Arched Colonnade Wall */}
              <polygon
                points={`${backApex.sx},${backApex.sy - 4} ${leftCorner.sx},${leftCorner.sy - 4} ${leftCorner.sx},${leftCorner.sy - wallH} ${backApex.sx},${backApex.sy - wallH}`}
                fill="url(#goldWallLeftGrad)"
                stroke="#6b4512"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Ornate top cornice molding on back-left wall */}
              <polygon
                points={`${backApex.sx},${backApex.sy - wallH} ${leftCorner.sx},${leftCorner.sy - wallH} ${leftCorner.sx - 6},${leftCorner.sy - wallH - 9} ${backApex.sx},${backApex.sy - wallH - 9}`}
                fill="#fceab2"
                stroke="#7a5116"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Arched sanctuary cutouts along back-left wall */}
              {[0.125, 0.375, 0.625, 0.875].map((t, idx) => {
                const ax = lerp(backApex.sx, leftCorner.sx, t);
                const ay = lerp(backApex.sy, leftCorner.sy, t);
                return (
                  <g key={`gl-arch-${idx}`}>
                    <path
                      d={`M ${ax - 17} ${ay - 8} L ${ax - 17} ${ay - 36} Q ${ax} ${ay - 58} ${ax + 17} ${ay - 36} L ${ax + 17} ${ay - 18} Z`}
                      fill="#8f5d1a"
                      fillOpacity="0.48"
                      stroke="#7a5116"
                      strokeWidth="1.6"
                    />
                    <path
                      d={`M ${ax - 12} ${ay - 12} L ${ax - 12} ${ay - 34} Q ${ax} ${ay - 51} ${ax + 12} ${ay - 34} L ${ax + 12} ${ay - 21} Z`}
                      fill="#fef3c7"
                      fillOpacity="0.42"
                    />
                  </g>
                );
              })}

              {/* Back-Right Colosseum Arched Colonnade Wall */}
              <polygon
                points={`${backApex.sx},${backApex.sy - 4} ${rightCorner.sx},${rightCorner.sy - 4} ${rightCorner.sx},${rightCorner.sy - wallH} ${backApex.sx},${backApex.sy - wallH}`}
                fill="url(#goldWallRightGrad)"
                stroke="#6b4512"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Ornate top cornice molding on back-right wall */}
              <polygon
                points={`${backApex.sx},${backApex.sy - wallH} ${rightCorner.sx},${rightCorner.sy - wallH} ${rightCorner.sx + 6},${rightCorner.sy - wallH - 9} ${backApex.sx},${backApex.sy - wallH - 9}`}
                fill="#fae39d"
                stroke="#7a5116"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Arched sanctuary cutouts along back-right wall */}
              {[0.1, 0.3, 0.5, 0.7, 0.9].map((t, idx) => {
                const ax = lerp(backApex.sx, rightCorner.sx, t);
                const ay = lerp(backApex.sy, rightCorner.sy, t);
                return (
                  <g key={`gr-arch-${idx}`}>
                    <path
                      d={`M ${ax - 17} ${ay - 18} L ${ax - 17} ${ay - 36} Q ${ax} ${ay - 58} ${ax + 17} ${ay - 36} L ${ax + 17} ${ay - 8} Z`}
                      fill="#734812"
                      fillOpacity="0.52"
                      stroke="#6b4512"
                      strokeWidth="1.6"
                    />
                    <path
                      d={`M ${ax - 12} ${ay - 21} L ${ax - 12} ${ay - 34} Q ${ax} ${ay - 51} ${ax + 12} ${ay - 34} L ${ax + 12} ${ay - 12} Z`}
                      fill="#fde68a"
                      fillOpacity="0.36"
                    />
                  </g>
                );
              })}

              {/* Tall fluted golden colosseum pillars along back walls */}
              {colStepLeft.map((t, idx) => {
                const px = lerp(backApex.sx, leftCorner.sx, t);
                const py = lerp(backApex.sy, leftCorner.sy, t);
                const pH = idx === 0 || idx === colStepLeft.length - 1 ? 82 : 70;
                return (
                  <g key={`gl-col-${idx}`}>
                    <rect x={px - 7} y={py - pH} width="14" height={pH} rx="2" fill="#f2d47e" stroke="#6b4512" strokeWidth="1.6" />
                    <line x1={px - 2.5} y1={py - pH + 6} x2={px - 2.5} y2={py - 4} stroke="#c99535" strokeWidth="1" opacity="0.7" />
                    <line x1={px + 2.5} y1={py - pH + 6} x2={px + 2.5} y2={py - 4} stroke="#c99535" strokeWidth="1" opacity="0.7" />
                    <rect x={px - 10} y={py - pH - 6} width="20" height="7" rx="1.5" fill="#fef08a" stroke="#6b4512" strokeWidth="1.5" />
                  </g>
                );
              })}
              {colStepRight.slice(1).map((t, idx) => {
                const px = lerp(backApex.sx, rightCorner.sx, t);
                const py = lerp(backApex.sy, rightCorner.sy, t);
                const pH = idx === colStepRight.length - 2 ? 82 : 70;
                return (
                  <g key={`gr-col-${idx}`}>
                    <rect x={px - 7} y={py - pH} width="14" height={pH} rx="2" fill="#e5be62" stroke="#6b4512" strokeWidth="1.6" />
                    <line x1={px - 2.5} y1={py - pH + 6} x2={px - 2.5} y2={py - 4} stroke="#9e6b1e" strokeWidth="1" opacity="0.7" />
                    <line x1={px + 2.5} y1={py - pH + 6} x2={px + 2.5} y2={py - 4} stroke="#9e6b1e" strokeWidth="1" opacity="0.7" />
                    <rect x={px - 10} y={py - pH - 6} width="20" height="7" rx="1.5" fill="#fae39d" stroke="#6b4512" strokeWidth="1.5" />
                  </g>
                );
              })}

              {/* Glowing golden temple flame braziers perched atop key colonnade pillars */}
              {brazierPts.map((pt, idx) => (
                <g key={`g-braz-${idx}`} transform={`translate(${pt.x}, ${pt.y - 68})`}>
                  <ellipse cx="0" cy="-6" rx="17" ry="11" fill="#fde047" opacity="0.34" className="animate-portal-pulse" />
                  <path d="M-8,2 L8,2 L6,-5 L-6,-5 Z" fill="#b47a1f" stroke="#5c380b" strokeWidth="1.5" />
                  <path
                    d="M0,-22 C-8,-12 -7,-4 0,-4 C7,-4 8,-12 0,-22 Z"
                    fill="url(#goldFlameGrad)"
                    stroke="#ea580c"
                    strokeWidth="0.9"
                    className="animate-portal-pulse"
                  />
                  <ellipse cx="0" cy="-8" rx="3.2" ry="5" fill="#fffbeb" opacity="0.9" />
                </g>
              ))}
            </g>
          );
        })()}

        {/* Subtle underside floating rock / golden temple plinth skirt */}
        <g opacity="0.98">
          <polygon points={islandBottomLeft} fill={b.skirtDark} stroke={isVolcanic ? '#120b09' : isGoldTempleArena ? '#5c380b' : '#1a120d'} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points={islandBottomRight} fill={b.sideRight} stroke={isVolcanic ? '#120b09' : isGoldTempleArena ? '#5c380b' : '#1a120d'} strokeWidth="2.5" strokeLinejoin="round" />
          {isGoldTempleArena && (() => {
            const blTopY = leftCorner.sy + TILE_H / 2 + TILE_DEPTH;
            const bmTopY = bottomCorner.sy + TILE_H / 2 + TILE_DEPTH;
            const brTopY = rightCorner.sy + TILE_H / 2 + TILE_DEPTH;
            const lerp = (a: number, c: number, t: number) => a + (c - a) * t;
            const frontBraziers = [
              { x: leftCorner.sx + 4, y: leftCorner.sy + 4 },
              { x: bottomCorner.sx, y: bottomCorner.sy + 14 },
              { x: rightCorner.sx - 4, y: rightCorner.sy + 4 },
            ];
            return (
              <g pointerEvents="none">
                {/* Ornate sculpted gold frieze bands on the front temple plinth */}
                <line
                  x1={leftCorner.sx + 10}
                  y1={blTopY + 12}
                  x2={bottomCorner.sx}
                  y2={bmTopY + 14}
                  stroke="#fae39d"
                  strokeWidth="3.2"
                  opacity="0.72"
                />
                <line
                  x1={bottomCorner.sx}
                  y1={bmTopY + 14}
                  x2={rightCorner.sx - 10}
                  y2={brTopY + 12}
                  stroke="#e5be62"
                  strokeWidth="3.2"
                  opacity="0.72"
                />
                {[0.18, 0.36, 0.54, 0.72, 0.88].map((t, idx) => {
                  const mx = lerp(leftCorner.sx + 12, bottomCorner.sx - 8, t);
                  const my = lerp(blTopY + 22, bmTopY + 26, t);
                  return <circle key={`gl-stud-${idx}`} cx={mx} cy={my} r="2.8" fill="#fef08a" opacity="0.68" />;
                })}
                {[0.14, 0.32, 0.5, 0.68, 0.84].map((t, idx) => {
                  const mx = lerp(bottomCorner.sx + 8, rightCorner.sx - 12, t);
                  const my = lerp(bmTopY + 26, brTopY + 22, t);
                  return <circle key={`gr-stud-${idx}`} cx={mx} cy={my} r="2.8" fill="#fde68a" opacity="0.65" />;
                })}
                {/* Low front corner golden flame pedestals */}
                {frontBraziers.map((pt, idx) => (
                  <g key={`gf-braz-${idx}`} transform={`translate(${pt.x}, ${pt.y - 6})`}>
                    <ellipse cx="0" cy="-2" rx="14" ry="9" fill="#fde047" opacity="0.3" className="animate-portal-pulse" />
                    <path d="M-7,5 L7,5 L5,-2 L-5,-2 Z" fill="#b47a1f" stroke="#5c380b" strokeWidth="1.4" />
                    <path
                      d="M0,-16 C-6,-8 -5,-2 0,-2 C5,-2 6,-8 0,-16 Z"
                      fill="url(#goldFlameGrad)"
                      stroke="#ea580c"
                      strokeWidth="0.8"
                      className="animate-portal-pulse"
                    />
                  </g>
                ))}
              </g>
            );
          })()}
          {isVolcanic && (() => {
            const blTopY = leftCorner.sy + TILE_H / 2 + TILE_DEPTH;
            const bmTopY = bottomCorner.sy + TILE_H / 2 + TILE_DEPTH;
            const brTopY = rightCorner.sy + TILE_H / 2 + TILE_DEPTH;
            const lerp = (a: number, c: number, t: number) => a + (c - a) * t;
            const falls = [
              { x: lerp(leftCorner.sx, bottomCorner.sx, 0.24), y: lerp(blTopY, bmTopY, 0.24), w: 9, h: 52 },
              { x: lerp(leftCorner.sx, bottomCorner.sx, 0.68), y: lerp(blTopY, bmTopY, 0.68), w: 12, h: 60 },
              { x: lerp(bottomCorner.sx, rightCorner.sx, 0.34), y: lerp(bmTopY, brTopY, 0.34), w: 10, h: 56 },
              { x: lerp(bottomCorner.sx, rightCorner.sx, 0.78), y: lerp(bmTopY, brTopY, 0.78), w: 8, h: 46 },
            ];
            return (
              <g pointerEvents="none">
                {/* Glowing magma fissure cracks across the cliff underside */}
                <polyline
                  points={`${lerp(leftCorner.sx, bottomCorner.sx, 0.14)},${lerp(blTopY, bmTopY, 0.14) + 6} ${lerp(leftCorner.sx, bottomCorner.sx, 0.28)},${lerp(blTopY, bmTopY, 0.28) + 20} ${lerp(leftCorner.sx, bottomCorner.sx, 0.45)},${lerp(blTopY, bmTopY, 0.45) + 12} ${lerp(leftCorner.sx, bottomCorner.sx, 0.62)},${lerp(blTopY, bmTopY, 0.62) + 28}`}
                  fill="none"
                  stroke="#fb923c"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                <polyline
                  points={`${lerp(bottomCorner.sx, rightCorner.sx, 0.18)},${lerp(bmTopY, brTopY, 0.18) + 22} ${lerp(bottomCorner.sx, rightCorner.sx, 0.42)},${lerp(bmTopY, brTopY, 0.42) + 14} ${lerp(bottomCorner.sx, rightCorner.sx, 0.64)},${lerp(bmTopY, brTopY, 0.64) + 26} ${lerp(bottomCorner.sx, rightCorner.sx, 0.86)},${lerp(bmTopY, brTopY, 0.86) + 10}`}
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.78"
                />
                {/* Dripping lava waterfalls */}
                {falls.map((fl, i) => (
                  <g key={`lava-fall-${i}`}>
                    <rect
                      x={fl.x - fl.w / 2}
                      y={fl.y - 6}
                      width={fl.w}
                      height={fl.h}
                      rx={fl.w / 2}
                      fill="url(#lavaFallGrad)"
                    />
                    <rect
                      x={fl.x - fl.w * 0.2}
                      y={fl.y - 4}
                      width={fl.w * 0.4}
                      height={fl.h * 0.72}
                      rx={fl.w * 0.2}
                      fill="#fef08a"
                      opacity="0.75"
                    />
                  </g>
                ))}
              </g>
            );
          })()}
        </g>

        {/* Isometric tiles layer */}
        <g>
          {tiles.map(({ x, y, key }) => {
            const { sx, sy } = isoToScreen(x, y);
            const hw = TILE_W / 2;
            const hh = TILE_H / 2;
            const isAlt = (x + y) % 2 === 0;
            const baseFill = isAlt ? b.tileA : b.tileB;
            const isReachable = !selectedSpell && isPlayerTurn && reachableTiles.has(key);
            const isInSpellRange = Boolean(selectedSpell && isPlayerTurn && spellRangeSet.has(key));
            const isSpellTarget = Boolean(selectedSpell && isPlayerTurn && spellTargetSet.has(key));
            const isAoe = aoeSet.has(key);
            const isHovered = hoverPos?.x === x && hoverPos?.y === y;
            const isObs = obstacleSet.has(key);
            const isEdgeFrontLeft = y === GRID_ROWS - 1;
            const isEdgeFrontRight = x === GRID_COLS - 1;

            const topPoints = `${sx},${sy - hh} ${sx + hw},${sy} ${sx},${sy + hh} ${sx - hw},${sy}`;
            const leftSide = `${sx - hw},${sy} ${sx},${sy + hh} ${sx},${sy + hh + TILE_DEPTH} ${sx - hw},${sy + TILE_DEPTH}`;
            const rightSide = `${sx},${sy + hh} ${sx + hw},${sy} ${sx + hw},${sy + TILE_DEPTH} ${sx},${sy + hh + TILE_DEPTH}`;

            const isEnemyHere = enemyTileSet.has(key);
            const tileUnit = unitByTile.get(key);
            const isPendingHere = Boolean(pendingCastPos && pendingCastPos.x === x && pendingCastPos.y === y);

            return (
              <g
                key={key}
                onMouseEnter={() => onHoverTile({ x, y })}
                onMouseLeave={() => {
                  onHoverTile(null);
                  clearHoldTimer();
                }}
                onPointerDown={() => {
                  holdFiredRef.current = false;
                  clearHoldTimer();
                  if (tileUnit && onInspectUnit) {
                    const targetId = tileUnit.id;
                    holdTimerRef.current = window.setTimeout(() => {
                      holdFiredRef.current = true;
                      onInspectUnit(targetId);
                    }, 380);
                  }
                }}
                onPointerUp={clearHoldTimer}
                onPointerCancel={clearHoldTimer}
                onClick={() => {
                  if (holdFiredRef.current) {
                    holdFiredRef.current = false;
                    return;
                  }
                  if (isPrepPhase && onSelectPrepFormation) {
                    const fId = prepHeroTileMap.get(key);
                    if (fId !== undefined) {
                      onSelectPrepFormation(fId);
                      return;
                    }
                  }
                  onClickTile({ x, y });
                }}
                className={!isObs ? 'cursor-pointer' : ''}
              >
                {/* 3D Extrusion on front borders */}
                {isEdgeFrontLeft && (
                  <g>
                    <polygon points={leftSide} fill={b.sideLeft} stroke={isVolcanic ? '#ea580c' : b.stroke} strokeWidth={isVolcanic ? '1.3' : '1.6'} strokeLinejoin="round" />
                    {isVolcanic && (x % 2 === 0) && (
                      <polyline
                        points={`${sx - hw + 10},${sy + 4} ${sx - hw + 22},${sy + 14} ${sx - hw + 30},${sy + 24}`}
                        fill="none"
                        stroke="#fb923c"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        opacity="0.8"
                        pointerEvents="none"
                      />
                    )}
                  </g>
                )}
                {isEdgeFrontRight && (
                  <g>
                    <polygon points={rightSide} fill={b.sideRight} stroke={isVolcanic ? '#ea580c' : b.stroke} strokeWidth={isVolcanic ? '1.3' : '1.6'} strokeLinejoin="round" />
                    {isVolcanic && (y % 2 === 1) && (
                      <polyline
                        points={`${sx + 10},${sy + hh + 2} ${sx + 20},${sy + hh + 10} ${sx + 30},${sy + hh + 4}`}
                        fill="none"
                        stroke="#f97316"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        opacity="0.78"
                        pointerEvents="none"
                      />
                    )}
                  </g>
                )}

                {/* Tile top diamond */}
                <polygon
                  points={topPoints}
                  fill={baseFill}
                  stroke={isVolcanic ? '#f97316' : isGoldTempleArena ? '#b37e26' : b.stroke}
                  strokeWidth={isVolcanic ? '1.7' : isGoldTempleArena ? '1.6' : '1.5'}
                  strokeOpacity={isVolcanic ? '0.88' : '1'}
                  strokeLinejoin="round"
                />
                {/* Subtle golden temple marble bevel inlay */}
                {isGoldTempleArena && isAlt && (
                  <polygon
                    points={`${sx},${sy - hh + 4} ${sx + hw - 8},${sy} ${sx},${sy + hh - 4} ${sx - hw + 8},${sy}`}
                    fill="none"
                    stroke="#fff8db"
                    strokeWidth="1.2"
                    opacity="0.58"
                    pointerEvents="none"
                  />
                )}
                {/* Subtle volcanic inner stone crack detail */}
                {isVolcanic && ((x * 7 + y * 13) % 5 === 0) && (
                  <polyline
                    points={`${sx - 12},${sy - 2} ${sx - 2},${sy + 5} ${sx + 10},${sy - 1}`}
                    fill="none"
                    stroke="#241c1d"
                    strokeWidth="1.2"
                    opacity="0.58"
                    pointerEvents="none"
                  />
                )}

                {/* Distinct enemy standing tile marker so players always see the exact enemy square/hitbox */}
                {isEnemyHere && (
                  <g pointerEvents="none">
                    <polygon
                      points={`${sx},${sy - hh + 2.5} ${sx + hw - 4.5},${sy} ${sx},${sy + hh - 2.5} ${sx - hw + 4.5},${sy}`}
                      fill="#dc2626"
                      fillOpacity={isHovered || isPendingHere ? 0.44 : 0.24}
                      stroke="#f87171"
                      strokeWidth={isHovered || isPendingHere ? 2.8 : 2.1}
                    />
                    <polygon
                      points={`${sx},${sy - hh + 7} ${sx + hw - 13},${sy} ${sx},${sy + hh - 7} ${sx - hw + 13},${sy}`}
                      fill="none"
                      stroke="#fecaca"
                      strokeWidth="1"
                      strokeDasharray="4 3"
                      opacity="0.72"
                    />
                  </g>
                )}

                {/* Clean isometric tile surface */}

                {/* Reachable movement highlight */}
                {isReachable && (
                  <polygon
                    points={`${sx},${sy - hh + 3} ${sx + hw - 5},${sy} ${sx},${sy + hh - 3} ${sx - hw + 5},${sy}`}
                    fill={reachableTiles.get(key)?.viaPortal ? '#22d3ee' : '#10b981'}
                    fillOpacity={isHovered ? 0.56 : 0.34}
                    stroke={reachableTiles.get(key)?.viaPortal ? '#a5f3fc' : '#6ee7b7'}
                    strokeWidth={isHovered ? 2.4 : 1.5}
                  />
                )}

                {/* Tiles in spell range blocked by walls/obstacles (does NOT pass through walls) */}
                {isInSpellRange && blockedLosSet.has(key) && !isObs && (
                  <g pointerEvents="none">
                    <polygon
                      points={`${sx},${sy - hh + 3} ${sx + hw - 5},${sy} ${sx},${sy + hh - 3} ${sx - hw + 5},${sy}`}
                      fill="#1f1722"
                      fillOpacity="0.46"
                      stroke="#64748b"
                      strokeWidth="1.2"
                      strokeDasharray="4 3"
                    />
                    <path
                      d={`M${sx - 6},${sy - 4} L${sx + 6},${sy + 4} M${sx + 6},${sy - 4} L${sx - 6},${sy + 4}`}
                      stroke="#94a3b8"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                  </g>
                )}

                {/* Full spell range envelope in purple (clear line of sight) */}
                {isInSpellRange && !blockedLosSet.has(key) && !isSpellTarget && (
                  <polygon
                    points={`${sx},${sy - hh + 3} ${sx + hw - 5},${sy} ${sx},${sy + hh - 3} ${sx - hw + 5},${sy}`}
                    fill="#a855f7"
                    fillOpacity="0.3"
                    stroke="#d8b4fe"
                    strokeWidth="1.5"
                  />
                )}

                {/* Valid spell tile with NO enemy — bright purple */}
                {isSpellTarget && !enemyInRangeSet.has(key) && (
                  <polygon
                    points={`${sx},${sy - hh + 3} ${sx + hw - 5},${sy} ${sx},${sy + hh - 3} ${sx - hw + 5},${sy}`}
                    fill="#9333ea"
                    fillOpacity={isHovered ? 0.68 : 0.46}
                    stroke="#f3e8ff"
                    strokeWidth={isHovered ? 2.6 : 1.9}
                  />
                )}

                {/* Enemy opponent reached by the spell (without passing through walls) — BRIGHT RED */}
                {isSpellTarget && enemyInRangeSet.has(key) && (
                  <polygon
                    points={`${sx},${sy - hh + 2} ${sx + hw - 4},${sy} ${sx},${sy + hh - 2} ${sx - hw + 4},${sy}`}
                    fill="#dc2626"
                    fillOpacity={isHovered ? 0.78 : 0.62}
                    stroke="#fecaca"
                    strokeWidth={isHovered ? 3.2 : 2.5}
                  />
                )}

                {/* AoE blast preview */}
                {isAoe && (
                  <polygon
                    points={`${sx},${sy - hh + 2} ${sx + hw - 4},${sy} ${sx},${sy + hh - 2} ${sx - hw + 4},${sy}`}
                    fill="#ef4444"
                    fillOpacity="0.5"
                    stroke="#fef08a"
                    strokeWidth="2.4"
                  />
                )}

                {/* Pending cast target lock ring */}
                {isPendingHere && (
                  <polygon
                    points={`${sx},${sy - hh + 1.5} ${sx + hw - 3},${sy} ${sx},${sy + hh - 1.5} ${sx - hw + 3},${sy}`}
                    fill="#fde047"
                    fillOpacity="0.22"
                    stroke="#fef08a"
                    strokeWidth="3.2"
                    pointerEvents="none"
                    className="animate-portal-pulse"
                  />
                )}

                {/* Unaffected hollow center indicator for cross1 spells (e.g. Patada Táctica) */}
                {(pendingCastPos ? isPendingHere : isHovered) && selectedSpell?.aoe === 'cross1' && spellPreview && !isAoe && (
                  <g pointerEvents="none">
                    <polygon
                      points={`${sx},${sy - hh + 4} ${sx + hw - 7},${sy} ${sx},${sy + hh - 4} ${sx - hw + 7},${sy}`}
                      fill="none"
                      stroke="#fef08a"
                      strokeWidth="2.2"
                      strokeDasharray="5 3"
                    />
                    <circle cx={sx} cy={sy} r="4" fill="#fef08a" stroke="#1c120d" strokeWidth="1.4" />
                  </g>
                )}

                {/* Tactical Prep Phase Formation Tiles */}
                {isPrepPhase && prepHeroTileMap.has(key) && (() => {
                  const fId = prepHeroTileMap.get(key)!;
                  const isSel = fId === selectedPrepId;
                  return (
                    <polygon
                      points={`${sx},${sy - hh + 2.5} ${sx + hw - 4.5},${sy} ${sx},${sy + hh - 2.5} ${sx - hw + 4.5},${sy}`}
                      fill={isSel ? '#06b6d4' : '#38bdf8'}
                      fillOpacity={isSel ? (isHovered ? 0.52 : 0.38) : isHovered ? 0.34 : 0.16}
                      stroke={isSel ? '#67e8f9' : '#bae6fd'}
                      strokeWidth={isSel ? 2.6 : 1.7}
                      strokeDasharray={isSel ? undefined : '4 3'}
                    />
                  );
                })()}
                {isPrepPhase && !prepHeroTileMap.has(key) && prepEnemyTileSet.has(key) && (
                  <polygon
                    points={`${sx},${sy - hh + 3} ${sx + hw - 5},${sy} ${sx},${sy + hh - 3} ${sx - hw + 5},${sy}`}
                    fill="#ef4444"
                    fillOpacity="0.16"
                    stroke="#fca5a5"
                    strokeWidth="1.6"
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                )}

                {/* Active tile hover ring */}
                {isHovered && !isObs && !isReachable && !isSpellTarget && (
                  <polygon
                    points={`${sx},${sy - hh + 3} ${sx + hw - 5},${sy} ${sx},${sy + hh - 3} ${sx - hw + 5},${sy}`}
                    fill="#ffffff"
                    fillOpacity="0.18"
                    stroke="#fff8db"
                    strokeWidth="1.6"
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* Morwen's Hongos Malditos: pulsing toxic spore halos (radius 1) */}
        {units
          .filter((u) => u.alive && u.isSporeMushroom)
          .map((mush) => {
            const sporeTiles = getAoeTiles(mush.pos, 'diamond1');
            return (
              <g key={`mush-glyph-${mush.id}`} pointerEvents="none">
                {sporeTiles.map((gt) => {
                  const p = isoToScreen(gt.x, gt.y);
                  const hw = TILE_W / 2;
                  const hh = TILE_H / 2;
                  return (
                    <polygon
                      key={`mg-${gt.x}-${gt.y}`}
                      points={`${p.sx},${p.sy - hh + 3} ${p.sx + hw - 5},${p.sy} ${p.sx},${p.sy + hh - 3} ${p.sx - hw + 5},${p.sy}`}
                      fill="#4d7c0f"
                      fillOpacity="0.24"
                      stroke="#a3e635"
                      strokeWidth="1.3"
                      strokeOpacity="0.72"
                      strokeDasharray="3 3"
                    />
                  );
                })}
              </g>
            );
          })}

        {/* Varek's Glifo Acuático del Ancla: large translucent water glyph (diamond3) with towering brass anchor in center */}
        {tideMarkers.length > 0 && (() => {
          const hw = TILE_W / 2;
          const hh = TILE_H / 2;
          return (
            <g pointerEvents="none">
              {tideMarkers
                .filter((m) => m.kind === 'anchor')
                .map((m) => {
                  const rad = m.radius ?? 3;
                  const glyphTiles: Array<{ x: number; y: number; dist: number }> = [];
                  for (let x = 0; x < GRID_COLS; x++) {
                    for (let y = 0; y < GRID_ROWS; y++) {
                      const d = Math.abs(x - m.pos.x) + Math.abs(y - m.pos.y);
                      if (d <= rad) glyphTiles.push({ x, y, dist: d });
                    }
                  }
                  const cp = isoToScreen(m.pos.x, m.pos.y);
                  return (
                    <g key={`tide-glyph-${m.id}`}>
                      {/* Translucent aquatic water zone tiles */}
                      {glyphTiles.map(({ x, y, dist }) => {
                        const p = isoToScreen(x, y);
                        const isEdge = dist === rad;
                        const isCenter = dist === 0;
                        return (
                          <g key={`tg-${m.id}-${x}-${y}`}>
                            <polygon
                              points={`${p.sx},${p.sy - hh + 1} ${p.sx + hw - 2},${p.sy} ${p.sx},${p.sy + hh - 1} ${p.sx - hw + 2},${p.sy}`}
                              fill={isCenter ? '#0369a1' : isEdge ? '#0891b2' : '#0ea5e9'}
                              fillOpacity={isCenter ? '0.42' : isEdge ? '0.28' : '0.21'}
                              stroke={isCenter ? '#fef08a' : isEdge ? '#67e8f9' : '#38bdf8'}
                              strokeWidth={isCenter ? '2.2' : isEdge ? '1.8' : '1'}
                              strokeOpacity={isCenter ? '0.95' : isEdge ? '0.88' : '0.45'}
                              strokeDasharray={isEdge ? '5 3' : undefined}
                            />
                            {dist === 1 && (
                              <circle cx={p.sx} cy={p.sy} r="2.2" fill="#bae6fd" opacity="0.65" className="animate-portal-pulse" />
                            )}
                          </g>
                        );
                      })}
                      {/* Concentric shimmering water compass rings around the anchor center */}
                      <ellipse
                        cx={cp.sx}
                        cy={cp.sy + 2}
                        rx="68"
                        ry="28"
                        fill="none"
                        stroke="#67e8f9"
                        strokeWidth="1.8"
                        strokeDasharray="10 6"
                        opacity="0.72"
                        className="animate-portal-pulse"
                      />
                      <ellipse
                        cx={cp.sx}
                        cy={cp.sy + 2}
                        rx="116"
                        ry="48"
                        fill="none"
                        stroke="#fde68a"
                        strokeWidth="1.4"
                        strokeDasharray="8 8"
                        opacity="0.48"
                      />
                      {/* Towering heavy brass Anchor rising from the exact center of the aquatic glyph */}
                      <g transform={`translate(${cp.sx}, ${cp.sy - 8})`}>
                        <ellipse cx="0" cy="10" rx="28" ry="11" fill="rgba(2,132,199,0.52)" stroke="#fef08a" strokeWidth="2" />
                        <ellipse cx="0" cy="10" rx="38" ry="15" fill="none" stroke="#67e8f9" strokeWidth="1.6" className="animate-portal-pulse" />
                        {/* Cabuyería rope coil at base */}
                        <path d="M-20,8 Q-8,16 0,14 Q10,16 20,7" fill="none" stroke="#d6b482" strokeWidth="3.2" strokeLinecap="round" />
                        <path d="M-20,8 Q-8,16 0,14 Q10,16 20,7" fill="none" stroke="#78350f" strokeWidth="1" strokeDasharray="3 3" />
                        {/* Giant Anchor shaft, crossbar, ring & flukes */}
                        <circle cx="0" cy="-38" r="5.5" fill="none" stroke="#fde68a" strokeWidth="3.2" />
                        <line x1="0" y1="-32" x2="0" y2="8" stroke="#78350f" strokeWidth="7" strokeLinecap="round" />
                        <line x1="0" y1="-32" x2="0" y2="8" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" />
                        <line x1="-16" y1="-22" x2="16" y2="-22" stroke="#d97706" strokeWidth="5.2" strokeLinecap="round" />
                        <line x1="-14" y1="-22" x2="14" y2="-22" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
                        <path d="M-21,-5 Q-14,13 0,11 Q14,13 21,-5" fill="none" stroke="#78350f" strokeWidth="6.4" strokeLinecap="round" />
                        <path d="M-21,-5 Q-14,13 0,11 Q14,13 21,-5" fill="none" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" />
                        <polygon points="-24,-10 -15,-2 -23,0" fill="#fef08a" stroke="#78350f" strokeWidth="1.2" strokeLinejoin="round" />
                        <polygon points="24,-10 15,-2 23,0" fill="#fef08a" stroke="#78350f" strokeWidth="1.2" strokeLinejoin="round" />
                      </g>
                    </g>
                  );
                })}
            </g>
          );
        })()}

        {/* Morwen's Zonas Infestadas: bubbling toxic emerald-violet ground hazard */}
        {infestedZones
          .filter((z) => z.turnsLeft > 0)
          .map((zone) => (
            <g key={`infested-zone-${zone.id}`} pointerEvents="none">
              {zone.tiles.map((zt) => {
                const p = isoToScreen(zt.x, zt.y);
                const hw = TILE_W / 2;
                const hh = TILE_H / 2;
                const isCenter = zt.x === zone.center.x && zt.y === zone.center.y;
                return (
                  <g key={`iz-${zone.id}-${zt.x}-${zt.y}`}>
                    <polygon
                      points={`${p.sx},${p.sy - hh + 2} ${p.sx + hw - 3},${p.sy} ${p.sx},${p.sy + hh - 2} ${p.sx - hw + 3},${p.sy}`}
                      fill={isCenter ? '#581c87' : '#365314'}
                      fillOpacity={isCenter ? '0.42' : '0.32'}
                      stroke={isCenter ? '#c084fc' : '#a3e635'}
                      strokeWidth={isCenter ? '2' : '1.4'}
                      strokeOpacity="0.82"
                      strokeDasharray={isCenter ? undefined : '4 2'}
                    />
                    <circle
                      cx={p.sx - 10}
                      cy={p.sy + 2}
                      r="3"
                      fill="#bef264"
                      fillOpacity="0.7"
                      className="animate-portal-pulse"
                    />
                    <circle
                      cx={p.sx + 9}
                      cy={p.sy - 3}
                      r="2.2"
                      fill="#d8b4fe"
                      fillOpacity="0.72"
                      className="animate-portal-pulse"
                    />
                  </g>
                );
              })}
              {(() => {
                const cp = isoToScreen(zone.center.x, zone.center.y);
                return (
                  <g transform={`translate(${cp.sx}, ${cp.sy - 14})`}>
                    <rect x="-32" y="-9" width="64" height="16" rx="8" fill="#1e1b4b" fillOpacity="0.88" stroke="#a3e635" strokeWidth="1.2" />
                    <text x="0" y="2.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#bef264">
                      INFEST. {zone.turnsLeft}t
                    </text>
                  </g>
                );
              })()}
            </g>
          ))}

        {/* Colt's Ataúd Maldito: glowing 3-tile radius glyph + animated iron chains linking up to 4 enemies */}
        {units
          .filter((u) => u.alive && u.isColtCoffin)
          .map((coffin) => {
            const glyphTiles = getAoeTiles(coffin.pos, 'diamond3');
            const cPt = isoToScreen(coffin.pos.x, coffin.pos.y);
            const chained = units
              .filter((e) => e.alive && e.team === 'enemy' && manhattan(e.pos, coffin.pos) <= 3)
              .sort((a, b) => manhattan(a.pos, coffin.pos) - manhattan(b.pos, coffin.pos))
              .slice(0, 4);
            return (
              <g key={`coffin-glyph-${coffin.id}`} pointerEvents="none">
                {glyphTiles.map((gt) => {
                  const p = isoToScreen(gt.x, gt.y);
                  const hw = TILE_W / 2;
                  const hh = TILE_H / 2;
                  return (
                    <polygon
                      key={`cg-${gt.x}-${gt.y}`}
                      points={`${p.sx},${p.sy - hh + 3} ${p.sx + hw - 5},${p.sy} ${p.sx},${p.sy + hh - 3} ${p.sx - hw + 5},${p.sy}`}
                      fill="#7f1d1d"
                      fillOpacity="0.22"
                      stroke="#ef4444"
                      strokeWidth="1.4"
                      strokeOpacity="0.7"
                      strokeDasharray="4 3"
                    />
                  );
                })}
                {chained.map((en) => {
                  const ePt = isoToScreen(en.pos.x, en.pos.y);
                  return (
                    <g key={`chain-${coffin.id}-${en.id}`}>
                      {/* Heavy dark iron chain shadow */}
                      <line
                        x1={cPt.sx}
                        y1={cPt.sy - 20}
                        x2={ePt.sx}
                        y2={ePt.sy - 18}
                        stroke="#0f172a"
                        strokeWidth="6.5"
                        strokeDasharray="7 5"
                        strokeLinecap="round"
                      />
                      {/* Metallic iron chain links */}
                      <line
                        x1={cPt.sx}
                        y1={cPt.sy - 20}
                        x2={ePt.sx}
                        y2={ePt.sy - 18}
                        stroke="#cbd5e1"
                        strokeWidth="3.2"
                        strokeDasharray="7 5"
                        strokeLinecap="round"
                      />
                      {/* Glowing cursed red core pulse */}
                      <line
                        x1={cPt.sx}
                        y1={cPt.sy - 20}
                        x2={ePt.sx}
                        y2={ePt.sy - 18}
                        stroke="#ef4444"
                        strokeWidth="1.6"
                        strokeDasharray="3 9"
                        strokeLinecap="round"
                        className="animate-portal-pulse"
                      />
                      <circle cx={ePt.sx} cy={ePt.sy - 18} r="5.5" fill="none" stroke="#f87171" strokeWidth="2" />
                    </g>
                  );
                })}
              </g>
            );
          })}

        {/* Live hover bounce trajectory for Zephir (Monje del Viento) */}
        {spellPreview?.windBounce && spellPreview.windBounce.path.length >= 2 && (() => {
          const wb = spellPreview.windBounce;
          const pts = wb.path.map((p) => isoToScreen(p.x, p.y));
          const polyPoints = pts.map((p) => `${p.sx},${p.sy - 4}`).join(' ');
          const land = pts[pts.length - 1];
          const remainingCap = Math.max(0, 4 - (activeUnit?.windPmGainedThisTurn ?? 0));
          const pmGain = Math.min(remainingCap, wb.dodgedTiles);
          return (
            <g pointerEvents="none">
              <polyline
                points={polyPoints}
                fill="none"
                stroke="#0f766e"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.55"
              />
              <polyline
                points={polyPoints}
                fill="none"
                stroke="#5eead4"
                strokeWidth="3.5"
                strokeDasharray="8 5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {wb.bounces.map((bp, idx) => {
                const s = isoToScreen(bp.x, bp.y);
                return (
                  <g key={`wb-b-${idx}`} transform={`translate(${s.sx}, ${s.sy - 4})`}>
                    <circle r="9" fill="#fde047" fillOpacity="0.35" stroke="#fde047" strokeWidth="2.2" />
                    <circle r="3.5" fill="#fef9c3" stroke="#0f766e" strokeWidth="1.2" />
                  </g>
                );
              })}
              <g transform={`translate(${land.sx}, ${land.sy - 24})`}>
                <circle cy="20" r="7" fill="#14b8a6" fillOpacity="0.45" stroke="#ccfbf1" strokeWidth="2.2" />
                <rect x="-46" y="-12" width="92" height="19" rx="9" fill="#042f2e" fillOpacity="0.92" stroke="#5eead4" strokeWidth="1.4" />
                <text
                  x="0"
                  y="1.5"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill="#ccfbf1"
                >
                  {wb.distance}m{pmGain > 0 ? ` · +${pmGain}PM` : ''}{wb.bounces.length > 0 ? ` · ${wb.bounces.length} reb.` : ''}
                </text>
              </g>
            </g>
          );
        })()}

        {/* Floating clickable 1-4 badges for Prep Formations */}
        {isPrepPhase && prepFormations.length > 0 && (
          <g>
            {prepFormations.map((f) => {
              const { sx, sy } = isoToScreen(f.anchor.x, f.anchor.y);
              const isSel = f.id === selectedPrepId;
              return (
                <g
                  key={`prep-badge-${f.id}`}
                  transform={`translate(${sx}, ${sy - 4})`}
                  onClick={() => onSelectPrepFormation?.(f.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx="0"
                    cy="0"
                    r={isSel ? 15 : 13}
                    fill={isSel ? '#0e7490' : '#1e293b'}
                    fillOpacity={isSel ? 0.96 : 0.86}
                    stroke={isSel ? '#fde047' : '#7dd3fc'}
                    strokeWidth={isSel ? 2.6 : 1.8}
                  />
                  <text
                    x="0"
                    y="4.5"
                    textAnchor="middle"
                    fontSize={isSel ? '13' : '11.5'}
                    fontWeight="900"
                    fill={isSel ? '#fef08a' : '#e0f2fe'}
                  >
                    {f.id}
                  </text>
                  <g transform="translate(0, 21)" pointerEvents="none">
                    <rect
                      x="-24"
                      y="-7"
                      width="48"
                      height="14"
                      rx="5"
                      fill="#0f172a"
                      fillOpacity="0.82"
                      stroke={isSel ? '#67e8f9' : '#475569'}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="800"
                      fill={isSel ? '#a5f3fc' : '#e2e8f0'}
                    >
                      {f.shortLabel}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        )}

        {/* Active Bomb Glyph Walls (straight & diagonal lines between bombs, max 4 tiles) */}
        {(activeGlyphs.tiles.size > 0 || previewGlyphLinks.length > 0 || overLimitGlyphPreviews.length > 0) && (
          <g pointerEvents="none">
            {Array.from(activeGlyphs.tiles.values()).map((gt) => {
              const { sx, sy } = isoToScreen(gt.pos.x, gt.pos.y);
              const hw = TILE_W / 2 - 4;
              const hh = TILE_H / 2 - 2;
              const gCol =
                gt.element === 'fire'
                  ? { stroke: '#fb923c', fill: '#ea580c', inner: '#fef08a' }
                  : gt.element === 'earth'
                    ? { stroke: '#a3e635', fill: '#65a30d', inner: '#ecfccb' }
                    : { stroke: '#38bdf8', fill: '#0284c7', inner: '#e0f2fe' };
              const isHov = hoverPos && hoverPos.x === gt.pos.x && hoverPos.y === gt.pos.y;
              return (
                <g key={`glyph-${gt.pos.x}-${gt.pos.y}`}>
                  <polygon
                    points={`${sx},${sy - hh + 2} ${sx + hw - 4},${sy} ${sx},${sy + hh - 2} ${sx - hw + 4},${sy}`}
                    fill={gCol.fill}
                    fillOpacity={isHov ? 0.46 : 0.34}
                    stroke={gCol.stroke}
                    strokeWidth="2.4"
                  />
                  {/* Inner glowing glyph rune diamond */}
                  <polygon
                    points={`${sx},${sy - 8} ${sx + 15},${sy} ${sx},${sy + 8} ${sx - 15},${sy}`}
                    fill="none"
                    stroke={gCol.inner}
                    strokeWidth="1.5"
                    opacity="0.88"
                    className="animate-portal-pulse"
                  />
                  {isHov && (
                    <text
                      x={sx}
                      y={sy - 14}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="900"
                      fill="#fffbeb"
                      stroke="#1c120d"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {`GLIFO ${gt.damage} (${gt.isDiagonal ? 'Diag' : 'Recta'})`}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Connecting energy beam along every straight or diagonal glyph wall */}
            {activeGlyphs.links.map((lnk, idx) => {
              const a = isoToScreen(lnk.from.pos.x, lnk.from.pos.y);
              const c = isoToScreen(lnk.to.pos.x, lnk.to.pos.y);
              const beamStroke =
                lnk.element === 'fire'
                  ? '#fde047'
                  : lnk.element === 'earth'
                    ? '#bef264'
                    : '#7dd3fc';
              return (
                <line
                  key={`glink-${idx}`}
                  x1={a.sx}
                  y1={a.sy}
                  x2={c.sx}
                  y2={c.sy}
                  stroke={beamStroke}
                  strokeWidth="3"
                  strokeDasharray="7 5"
                  opacity="0.92"
                  className="animate-dash-arc"
                />
              );
            })}

            {/* Live Glyph Preview when hovering a new bomb placement */}
            {previewGlyphLinks.map((lnk, idx) => {
              const a = isoToScreen(lnk.from.pos.x, lnk.from.pos.y);
              const c = isoToScreen(lnk.to.pos.x, lnk.to.pos.y);
              return (
                <g key={`prev-glink-${idx}`}>
                  {lnk.tiles.map((tp) => {
                    const s = isoToScreen(tp.x, tp.y);
                    return (
                      <polygon
                        key={`prev-gt-${idx}-${tp.x}-${tp.y}`}
                        points={`${s.sx},${s.sy - TILE_H / 2 + 4} ${s.sx + TILE_W / 2 - 7},${s.sy} ${s.sx},${s.sy + TILE_H / 2 - 4} ${s.sx - TILE_W / 2 + 7},${s.sy}`}
                        fill="#facc15"
                        fillOpacity="0.32"
                        stroke="#fef08a"
                        strokeWidth="2"
                        strokeDasharray="5 3"
                      />
                    );
                  })}
                  <line
                    x1={a.sx}
                    y1={a.sy}
                    x2={c.sx}
                    y2={c.sy}
                    stroke="#fef08a"
                    strokeWidth="3"
                    strokeDasharray="7 5"
                    className="animate-dash-arc"
                  />
                </g>
              );
            })}

            {/* Warning line when exceeding the 4-tile max glyph limit */}
            {overLimitGlyphPreviews.map((ov, idx) => {
              const a = isoToScreen(ov.from.x, ov.from.y);
              const c = isoToScreen(ov.to.x, ov.to.y);
              const mx = (a.sx + c.sx) / 2;
              const my = (a.sy + c.sy) / 2;
              return (
                <g key={`over-glink-${idx}`} opacity="0.88">
                  <line
                    x1={a.sx}
                    y1={a.sy}
                    x2={c.sx}
                    y2={c.sy}
                    stroke="#94a3b8"
                    strokeWidth="2.2"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={mx}
                    y={my - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="900"
                    fill="#fca5a5"
                    stroke="#1c120d"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    {`MÁX ${MAX_GLYPH_SPAN} · DESARMADO (${ov.dist})`}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* Synchronized directional energy links connecting Portales Astrales (1 -> 2 -> ... -> 1) */}
        {portalLinks.length > 0 && (
          <g pointerEvents="none" opacity="0.65">
            {portalLinks.map((lnk, idx) => {
              const a = isoToScreen(lnk.from.pos.x, lnk.from.pos.y);
              const c = isoToScreen(lnk.to.pos.x, lnk.to.pos.y);
              const midX = (a.sx + c.sx) / 2;
              const midY = (a.sy + c.sy) / 2 - 20;
              return (
                <path
                  key={`plink-${idx}`}
                  d={`M ${a.sx} ${a.sy} Q ${midX} ${midY} ${c.sx} ${c.sy}`}
                  fill="none"
                  stroke="#38e8ff"
                  strokeWidth="2.2"
                  strokeDasharray="6 6"
                  className="animate-dash-arc"
                />
              );
            })}
          </g>
        )}

        {/* Conejo Unicornio carrots planted firmly underground */}
        {carrots.length > 0 && (
          <g pointerEvents="none">
            {carrots.map((c, idx) => {
              const { sx, sy } = isoToScreen(c.x, c.y);
              return (
                <g key={`carrot-${c.x}-${c.y}-${idx}`} transform={`translate(${sx}, ${sy})`}>
                  {/* Soft warm ground glow flat on tile */}
                  <ellipse cx="0" cy="2" rx="16" ry="7.5" fill="rgba(251,146,60,0.2)" stroke="#fdba74" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.85" />
                  {/* Back rim of soil hole */}
                  <ellipse cx="0" cy="1" rx="10.5" ry="4.5" fill="#451a03" opacity="0.72" />
                  {/* Carrot crown peeking out of the underground soil */}
                  <path
                    d="M-5.5,2 C-6,-6.5 6,-6.5 5.5,2 Z"
                    fill="#f97316"
                    stroke="#7c2d12"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                  <path d="M-3,-2.2 L1.5,-1.8 M-2,0.4 L2.8,0.6" stroke="#ffedd5" strokeWidth="1" strokeLinecap="round" opacity="0.85" />
                  {/* Lush green leafy sprout sticking out from underground */}
                  <g>
                    <path d="M-1.5,-4.5 C-9,-13 -14,-11 -7,-3 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.1" strokeLinejoin="round" />
                    <path d="M0,-5 C-2,-18 5,-18 2.5,-4.5 Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.1" strokeLinejoin="round" />
                    <path d="M2,-4 C9,-13 14,-9 6,-2.5 Z" fill="#16a34a" stroke="#14532d" strokeWidth="1.1" strokeLinejoin="round" />
                  </g>
                  {/* Front soil mound covering the buried carrot body */}
                  <path
                    d="M-12,3 C-10,-1.2 -5,-0.2 0,0.4 C5,-0.2 10,-1.2 12,3 C8,7 -8,7 -12,3 Z"
                    fill="#78350f"
                    stroke="#451a03"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <circle cx="-6" cy="3.2" r="1.2" fill="#92400e" />
                  <circle cx="5.2" cy="3.5" r="1.1" fill="#92400e" />
                  <circle cx="-0.5" cy="4.4" r="0.9" fill="#b45309" />
                  {/* Subtle sparkle at the leaf tip */}
                  <circle cx="7" cy="-11" r="1.2" fill="#fef08a" className="animate-portal-pulse" />
                </g>
              );
            })}
          </g>
        )}

        {/* Akali W-style Smoke Bomb ring (4 inner corners + 2-tile outer ring) */}
        {smokeZone && smokeZone.turnsLeft > 0 && (
          <g pointerEvents="none">
            {smokeZone.tiles.map((st, idx) => {
              const { sx, sy } = isoToScreen(st.x, st.y);
              const hw = TILE_W / 2 - 2;
              const hh = TILE_H / 2 - 1;
              const cheb = Math.max(Math.abs(st.x - smokeZone.center.x), Math.abs(st.y - smokeZone.center.y));
              const isEdge = cheb === 3 || cheb === 1;
              return (
                <g key={`smoke-${idx}`}>
                  <polygon
                    points={`${sx},${sy - hh} ${sx + hw},${sy} ${sx},${sy + hh} ${sx - hw},${sy}`}
                    fill={isEdge ? '#1e1b4b' : '#0f172a'}
                    fillOpacity={isEdge ? 0.62 : 0.72}
                    stroke="#a78bfa"
                    strokeOpacity={isEdge ? 0.55 : 0.25}
                    strokeWidth={isEdge ? 1.5 : 0.9}
                  />
                  {/* Soft layered swirling smoke clouds */}
                  <ellipse
                    cx={sx + ((idx % 3) - 1) * 9}
                    cy={sy - 6 - (idx % 2) * 5}
                    rx={26 + (idx % 3) * 4}
                    ry={14 + (idx % 2) * 3}
                    fill={idx % 2 === 0 ? '#1e1b4b' : '#312e81'}
                    fillOpacity={0.58}
                    className="animate-portal-pulse"
                  />
                  <ellipse
                    cx={sx - ((idx % 2) * 10 - 5)}
                    cy={sy - 11}
                    rx={17 + (idx % 2) * 5}
                    ry={9 + (idx % 3) * 2}
                    fill="#4c1d95"
                    fillOpacity={0.34}
                  />
                </g>
              );
            })}
            {/* Clear center ring badge so player immediately sees turns left */}
            {(() => {
              const { sx, sy } = isoToScreen(smokeZone.center.x, smokeZone.center.y);
              return (
                <g transform={`translate(${sx}, ${sy})`}>
                  <rect
                    x="-40"
                    y="-34"
                    width="80"
                    height="15"
                    rx="7"
                    fill="#1e1b4b"
                    fillOpacity="0.88"
                    stroke="#a78bfa"
                    strokeWidth="1.3"
                  />
                  <text
                    x="0"
                    y="-23.5"
                    textAnchor="middle"
                    fontSize="8.8"
                    fontWeight="900"
                    fill="#e9d5ff"
                  >
                    {smokeZone.turnsLeft >= 90 ? 'HUMO · KATON' : `HUMO · ${smokeZone.turnsLeft}t`}
                  </text>
                </g>
              );
            })()}
          </g>
        )}

        {/* Lingering smoke patch + embedded glowing Shuriken when thrown into smoke */}
        {shurikenMark && shurikenMark.kind === 'smoke' && shurikenMark.turnsLeft > 0 && (() => {
          const { sx, sy } = isoToScreen(shurikenMark.pos.x, shurikenMark.pos.y);
          const hw = TILE_W / 2 - 2;
          const hh = TILE_H / 2 - 1;
          const alreadyDrawnInMainSmoke = Boolean(
            smokeZone && smokeZone.turnsLeft > 0 && smokeZone.tiles.some((t) => t.x === shurikenMark.pos.x && t.y === shurikenMark.pos.y)
          );
          return (
            <g pointerEvents="none">
              {!alreadyDrawnInMainSmoke && (
                <>
                  <polygon
                    points={`${sx},${sy - hh} ${sx + hw},${sy} ${sx},${sy + hh} ${sx - hw},${sy}`}
                    fill="#1e1b4b"
                    fillOpacity={0.72}
                    stroke="#c4b5fd"
                    strokeWidth="1.8"
                  />
                  <ellipse cx={sx} cy={sy - 6} rx="28" ry="15" fill="#312e81" fillOpacity="0.62" className="animate-portal-pulse" />
                  <ellipse cx={sx - 4} cy={sy - 12} rx="18" ry="10" fill="#4c1d95" fillOpacity="0.42" />
                </>
              )}
              {/* Big ornate ninja Kunai planted upright in the smoke tile */}
              <g transform={`translate(${sx}, ${sy})`}>
                {/* Glowing crimson seal ring flat on tile */}
                <ellipse cx="0" cy="2" rx="22" ry="9.5" fill="rgba(220,38,38,0.24)" stroke="#f87171" strokeWidth="1.8" strokeDasharray="5 3" className="animate-portal-pulse" />
                <g transform="translate(0, -4)" className="animate-portal-pulse">
                  {/* Swirling dark-red ninja ribbon tassel waving from ring handle */}
                  <path
                    d="M2,-48 C14,-53 20,-45 27,-49 C22,-42 15,-40 4,-44 Z"
                    fill="#dc2626"
                    stroke="#450a0a"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                  {/* Ring pommel at top of kunai */}
                  <circle cx="0" cy="-47" r="6" fill="none" stroke="#1e293b" strokeWidth="4.2" />
                  <circle cx="0" cy="-47" r="6" fill="none" stroke="#e2e8f0" strokeWidth="1.8" />
                  {/* Dark wrapped handle */}
                  <rect x="-3.6" y="-42" width="7.2" height="16" rx="1.6" fill="#1e1b2e" stroke="#0f172a" strokeWidth="1.4" />
                  <path d="M-3.6,-38 L3.6,-35 M-3.6,-33 L3.6,-30 M-3.6,-28 L3.6,-25" stroke="#dc2626" strokeWidth="1.6" />
                  {/* Cross guard collar */}
                  <rect x="-6.5" y="-26.5" width="13" height="3.2" rx="1" fill="#334155" stroke="#0f172a" strokeWidth="1.2" />
                  {/* Large beveled steel ninja blade plunged straight into the ground */}
                  <polygon
                    points="0,4 -11,-17 0,-25 11,-17"
                    fill="#94a3b8"
                    stroke="#0f172a"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <polygon points="0,4 -11,-17 0,-25" fill="#e2e8f0" />
                  <line x1="0" y1="-25" x2="0" y2="4" stroke="#334155" strokeWidth="1.2" />
                  {/* Subtle crimson edge glint */}
                  <path d="M-8,-17 L0,1" stroke="#f87171" strokeWidth="1.2" opacity="0.85" />
                </g>
                <text
                  x="0"
                  y="-62"
                  textAnchor="middle"
                  fontSize="10.2"
                  fontWeight="900"
                  fill="#fef08a"
                  stroke="#450a0a"
                  strokeWidth="3.4"
                  paintOrder="stroke"
                >
                  KUNAI · {shurikenMark.turnsLeft}t
                </text>
              </g>
            </g>
          );
        })()}

        {/* Active & Disabled Time Portals with spawn vortex animation */}
        {portals.map((pt) => {
          const { sx, sy } = isoToScreen(pt.pos.x, pt.pos.y);
          const enabled = isPortalActive(pt, units);
          const exit = enabled ? getExitPortal(pt, portals, units) : null;
          const isEntryHover =
            hoverPos && hoverPos.x === pt.pos.x && hoverPos.y === pt.pos.y && activePortals.length >= 2;
          return (
            <g key={pt.id} transform={`translate(${sx}, ${sy})`} pointerEvents="none" opacity={enabled ? 1 : 0.58}>
              {/* One-shot spawn shockwave rings when a portal opens */}
              <ellipse
                cx="0"
                cy="0"
                rx="32"
                ry="17"
                fill="none"
                stroke="#67e8f9"
                strokeWidth="3.2"
                className="animate-portal-spawn-ring"
              />
              <ellipse
                cx="0"
                cy="0"
                rx="24"
                ry="13"
                fill="none"
                stroke="#fde68a"
                strokeWidth="2.4"
                className="animate-portal-spawn-ring"
              />

              {/* Animated portal body that bursts open on creation */}
              <g className="animate-portal-spawn">
                {enabled && (
                  <ellipse cx="0" cy="0" rx="29" ry="15.5" fill="url(#portalGlowGrad)" className="animate-portal-pulse" />
                )}
                <ellipse
                  cx="0"
                  cy="0"
                  rx="23"
                  ry="11.5"
                  fill={enabled ? '#0e7490' : '#475569'}
                  stroke={enabled ? '#a5f3fc' : '#cbd5e1'}
                  strokeWidth="2.4"
                  strokeDasharray={enabled ? undefined : '4 3'}
                />
                {/* Rotating inner chronomancer dash ring */}
                {enabled && (
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="19.5"
                    ry="9.6"
                    fill="none"
                    stroke="#fde68a"
                    strokeWidth="1.6"
                    strokeDasharray="6 5"
                    opacity="0.85"
                    className="animate-dash-arc"
                  />
                )}
                <ellipse
                  cx="0"
                  cy="0"
                  rx="14"
                  ry="7"
                  fill={enabled ? '#22d3ee' : '#64748b'}
                  stroke={enabled ? '#ecfeff' : '#94a3b8'}
                  strokeWidth="1.6"
                />
                {enabled && (
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="10"
                    ry="5"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.3"
                    strokeDasharray="4 4"
                    className="animate-dash-arc"
                  />
                )}
                <ellipse cx="0" cy="0" rx="5.5" ry="3" fill={enabled ? '#f0fdfa' : '#cbd5e1'} />
                {/* Order badge on portal */}
                <circle
                  cx="18"
                  cy="-12"
                  r="8"
                  fill={enabled ? '#0f2938' : '#334155'}
                  stroke={enabled ? '#67e8f9' : '#94a3b8'}
                  strokeWidth="1.6"
                />
                <text
                  x="18"
                  y="-8.5"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill={enabled ? '#a5f3fc' : '#e2e8f0'}
                >
                  {enabled ? pt.order : '×'}
                </text>
              </g>

              {!enabled && (
                <text
                  x="0"
                  y="20"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill="#e2e8f0"
                  stroke="#0f172a"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  INACTIVO
                </text>
              )}
              {enabled && isEntryHover && exit && (
                <text
                  x="0"
                  y="-22"
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="800"
                  fill="#ffffff"
                  stroke="#0b3a4a"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  Salida #{exit.order}
                </text>
              )}
            </g>
          );
        })}

        {/* Hover movement path preview */}
        {hoverPath && hoverPath.path.length > 1 && (
          <g pointerEvents="none">
            <polyline
              points={hoverPath.path
                .map((p) => {
                  const s = isoToScreen(p.x, p.y);
                  return `${s.sx},${s.sy}`;
                })
                .join(' ')}
              fill="none"
              stroke={hoverPath.viaPortal ? '#67e8f9' : '#ecfdf5'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="8 6"
              className="animate-dash-arc"
            />
            {hoverPos && (
              <g transform={`translate(${isoToScreen(hoverPos.x, hoverPos.y).sx}, ${isoToScreen(hoverPos.x, hoverPos.y).sy - 20})`}>
                <rect x="-26" y="-12" width="52" height="18" rx="6" fill="#0f2920" stroke="#6ee7b7" strokeWidth="1.4" />
                <text x="0" y="1" textAnchor="middle" fontSize="10" fontWeight="700" fill="#d1fae5">
                  {hoverPath.cost} PM{hoverPath.viaPortal ? ' ⚡' : ''}
                </text>
              </g>
            )}
          </g>
        )}

        {/* Automatic Portal Exit Preview shown IMMEDIATELY when a spell is selected */}
        {autoPortalPreviews.length > 0 && activeUnit && (
          <g pointerEvents="none">
            {autoPortalPreviews.map((pv, idx) => {
              const pExit = isoToScreen(pv.exit.pos.x, pv.exit.pos.y);
              const pFinal = isoToScreen(pv.finalPos.x, pv.finalPos.y);
              const hasHoveredAny = autoPortalPreviews.some((x) => x.isHovered);
              const preferredIdx = Math.max(0, autoPortalPreviews.findIndex((x) => x.hitsEnemy));
              const emphasis = pv.isHovered || (!hasHoveredAny && idx === preferredIdx);
              const chainPts = pv.chain.map((pt) => {
                const s = isoToScreen(pt.pos.x, pt.pos.y);
                return `${s.sx},${s.sy}`;
              });
              const p0 = isoToScreen(activeUnit.pos.x, activeUnit.pos.y);
              const pEntry = isoToScreen(pv.entry.pos.x, pv.entry.pos.y);

              return (
                <g key={`autopv-${pv.entry.id}`} opacity={emphasis ? 1 : 0.42}>
                  {/* Entry line from hero to portal */}
                  <line
                    x1={p0.sx}
                    y1={p0.sy - 16}
                    x2={pEntry.sx}
                    y2={pEntry.sy}
                    stroke="#67e8f9"
                    strokeWidth={emphasis ? 3 : 2}
                    strokeDasharray="6 5"
                    className="animate-dash-arc"
                  />
                  {/* Synchronized chain across all portals */}
                  <polyline
                    points={chainPts.join(' ')}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth={emphasis ? 3.5 : 2}
                    strokeDasharray="6 4"
                    className="animate-dash-arc"
                  />
                  {/* Clear exit trajectory line from exit portal to target side */}
                  <line
                    x1={pExit.sx}
                    y1={pExit.sy}
                    x2={pFinal.sx}
                    y2={pFinal.sy - 14}
                    stroke={pv.hitsEnemy ? '#ef4444' : '#fde047'}
                    strokeWidth={emphasis ? 3.8 : 2.2}
                    strokeLinecap="round"
                  />
                  {/* Exit target diamond highlight */}
                  <polygon
                    points={`${pFinal.sx},${pFinal.sy - TILE_H / 2 + 3} ${pFinal.sx + TILE_W / 2 - 5},${pFinal.sy} ${pFinal.sx},${pFinal.sy + TILE_H / 2 - 3} ${pFinal.sx - TILE_W / 2 + 5},${pFinal.sy}`}
                    fill={pv.hitsEnemy ? '#dc2626' : '#a855f7'}
                    fillOpacity={emphasis ? 0.42 : 0.22}
                    stroke={pv.hitsEnemy ? '#fecaca' : '#fde047'}
                    strokeWidth={emphasis ? 2.6 : 1.5}
                  />
                  <circle
                    cx={pFinal.sx}
                    cy={pFinal.sy - 14}
                    r={emphasis ? 7 : 5}
                    fill={pv.hitsEnemy ? '#ef4444' : '#fde047'}
                    stroke="#1c120d"
                    strokeWidth="1.8"
                  />
                  {emphasis && (
                    <text
                      x={pFinal.sx}
                      y={pFinal.sy - 30}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="900"
                      fill="#ffffff"
                      stroke={pv.hitsEnemy ? '#7f1d1d' : '#083344'}
                      strokeWidth="3.5"
                      paintOrder="stroke"
                    >
                      {`ESPEJO +${manhattan(pv.exit.pos, pv.finalPos)} · SALE #${pv.exit.order} · x${pv.mult.toFixed(2)}`}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Depth-sorted pillars & units */}
        <g>
          {renderEntities.map((ent) => {
            if (ent.kind === 'obstacle') {
              const { sx, sy } = isoToScreen(ent.pos.x, ent.pos.y);
              const hw = TILE_W / 2 - 12;
              const hh = TILE_H / 2 - 5;
              const pillarH = 38;
              return (
                <g key={ent.id} pointerEvents="none">
                  {/* Left face */}
                  <polygon
                    points={`${sx - hw},${sy} ${sx},${sy + hh} ${sx},${sy + hh - pillarH} ${sx - hw},${sy - pillarH}`}
                    fill={b.pillarLeft}
                    stroke={isVolcanic ? '#1a1213' : isGoldTempleArena ? '#7a5116' : '#241913'}
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Right face */}
                  <polygon
                    points={`${sx},${sy + hh} ${sx + hw},${sy} ${sx + hw},${sy - pillarH} ${sx},${sy + hh - pillarH}`}
                    fill={b.pillarRight}
                    stroke={isVolcanic ? '#1a1213' : isGoldTempleArena ? '#7a5116' : '#241913'}
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Top face */}
                  <polygon
                    points={`${sx},${sy - hh - pillarH} ${sx + hw},${sy - pillarH} ${sx},${sy + hh - pillarH} ${sx - hw},${sy - pillarH}`}
                    fill={b.pillarTop}
                    stroke={isVolcanic ? '#1a1213' : isGoldTempleArena ? '#7a5116' : '#241913'}
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Carved golden temple relief molding on obstacle cubes */}
                  {isGoldTempleArena && (
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.82">
                      <polygon
                        points={`${sx - hw + 6},${sy - 3} ${sx - 6},${sy + hh - 6} ${sx - 6},${sy + hh - pillarH + 6} ${sx - hw + 6},${sy - pillarH + 8}`}
                        stroke="#9e6b1e"
                        strokeWidth="1.5"
                      />
                      <polygon
                        points={`${sx + 6},${sy + hh - 6} ${sx + hw - 6},${sy - 3} ${sx + hw - 6},${sy - pillarH + 8} ${sx + 6},${sy + hh - pillarH + 6}`}
                        stroke="#7a5116"
                        strokeWidth="1.5"
                      />
                      <polygon
                        points={`${sx},${sy - hh - pillarH + 4} ${sx + hw - 7},${sy - pillarH} ${sx},${sy + hh - pillarH - 4} ${sx - hw + 7},${sy - pillarH}`}
                        stroke="#c99535"
                        strokeWidth="1.4"
                      />
                    </g>
                  )}
                  {/* Glowing magma veins on volcanic basalt pillars */}
                  {isVolcanic && (
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                      <polyline
                        points={`${sx - hw + 4},${sy - pillarH + 10} ${sx - hw + 15},${sy - pillarH + 22} ${sx - 6},${sy + hh - 10}`}
                        stroke="#f97316"
                        strokeWidth="2.1"
                        opacity="0.92"
                      />
                      <polyline
                        points={`${sx - hw + 14},${sy - pillarH + 21} ${sx - hw + 10},${sy - 4}`}
                        stroke="#fde047"
                        strokeWidth="1.2"
                        opacity="0.88"
                      />
                      <polyline
                        points={`${sx + 4},${sy + hh - pillarH + 8} ${sx + 16},${sy - 14} ${sx + hw - 6},${sy - 8}`}
                        stroke="#fb923c"
                        strokeWidth="2"
                        opacity="0.9"
                      />
                      <polyline
                        points={`${sx + 15},${sy - 14} ${sx + 18},${sy - 26}`}
                        stroke="#fde047"
                        strokeWidth="1.1"
                        opacity="0.85"
                      />
                      <polyline
                        points={`${sx - 10},${sy - pillarH - 2} ${sx + 2},${sy - pillarH + 4} ${sx + 12},${sy - pillarH - 3}`}
                        stroke="#fb923c"
                        strokeWidth="1.7"
                        opacity="0.88"
                      />
                    </g>
                  )}
                </g>
              );
            }

            if (ent.kind === 'wall') {
              const w = ent.wall;
              const { sx, sy } = isoToScreen(w.pos.x, w.pos.y);
              const hw = TILE_W / 2 - 14;
              const hh = TILE_H / 2 - 6;
              const wallH = 32;
              return (
                <g key={ent.id} pointerEvents="none" className="animate-fade-in-scale">
                  <ellipse cx={sx} cy={sy + 4} rx={hw + 3} ry={hh + 2} fill="rgba(18,12,8,0.42)" />
                  {/* Left stone-bronze face */}
                  <polygon
                    points={`${sx - hw},${sy} ${sx},${sy + hh} ${sx},${sy + hh - wallH} ${sx - hw},${sy - wallH}`}
                    fill="#9a3412"
                    stroke="#261309"
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                  />
                  {/* Right stone-bronze face */}
                  <polygon
                    points={`${sx},${sy + hh} ${sx + hw},${sy} ${sx + hw},${sy - wallH} ${sx},${sy + hh - wallH}`}
                    fill="#7c2d12"
                    stroke="#261309"
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                  />
                  {/* Bronze top crest */}
                  <polygon
                    points={`${sx},${sy - hh - wallH} ${sx + hw},${sy - wallH} ${sx},${sy + hh - wallH} ${sx - hw},${sy - wallH}`}
                    fill="#d9a13c"
                    stroke="#261309"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Round bronze shield crest emblem on front */}
                  <ellipse cx={sx} cy={sy - wallH / 2 + 3} rx="8" ry="9" fill="#d9a13c" stroke="#241506" strokeWidth="1.6" />
                  <path
                    d={`M${sx - 3.2},${sy - wallH / 2 + 6.5} L${sx},${sy - wallH / 2 - 1} L${sx + 3.2},${sy - wallH / 2 + 6.5}`}
                    fill="none"
                    stroke="#991b1b"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x={sx}
                    y={sy - wallH - hh - 4}
                    textAnchor="middle"
                    fontSize="8.8"
                    fontWeight="900"
                    fill="#fef08a"
                    stroke="#1c120d"
                    strokeWidth="2.8"
                    paintOrder="stroke"
                  >
                    MURO +25%
                  </text>
                </g>
              );
            }

            if (ent.kind === 'bomb') {
              const bm = ent.bomb;
              const { sx, sy } = isoToScreen(bm.pos.x, bm.pos.y);
              const bmPal =
                bm.element === 'fire'
                  ? { body: '#2c1d18', rim: '#fde047', eye: '#f97316', glint: '#fef08a', spark: '#fef08a' }
                  : bm.element === 'earth'
                    ? { body: '#362712', rim: '#a3e635', eye: '#84cc16', glint: '#ecfccb', spark: '#bef264' }
                    : { body: '#0c2940', rim: '#38bdf8', eye: '#0ea5e9', glint: '#e0f2fe', spark: '#7dd3fc' };
              const isActionableBomb = Boolean(
                (selectedSpell?.detonateAction ||
                  selectedSpell?.botPush ||
                  selectedSpell?.botPull ||
                  selectedSpell?.pullDistance) &&
                  spellTargetSet.has(posKey(bm.pos))
              );
              const charge = Math.max(0, Math.min(4, bm.charge ?? 0));
              const bombScale = 1 + charge * 0.14;
              const liftY = -10 - (bombScale - 1) * 14;
              const bombHpPct = Math.max(0, Math.min(100, (bm.hp / Math.max(1, bm.maxHp)) * 100));
              const badgeY = -28 - (bombScale - 1) * 28;
              return (
                <g
                  key={bm.id}
                  transform={`translate(${sx}, ${sy})`}
                  pointerEvents="none"
                >
                  <g className="animate-portal-spawn">
                    {/* Ground shadow grows with bomb size */}
                    <ellipse
                      cx="0"
                      cy="4"
                      rx={14 * bombScale}
                      ry={6.5 * bombScale}
                      fill="rgba(18,12,8,0.44)"
                      style={{ transition: 'rx 320ms ease, ry 320ms ease' }}
                    />
                    {/* Highlight ring when Detonación or Tymabot push/pull is targeting this bomb */}
                    {isActionableBomb && (
                      <ellipse
                        cx="0"
                        cy="2"
                        rx={22 * bombScale}
                        ry={11 * bombScale}
                        fill={selectedSpell?.detonateAction ? '#ef4444' : '#22d3ee'}
                        fillOpacity="0.28"
                        stroke="#fde047"
                        strokeWidth="2.4"
                        className="animate-portal-pulse"
                      />
                    )}
                    {/* Cel-shaded Dofus-style Rogue Bomb scaling smoothly with charge */}
                    <g
                      style={{
                        transform: `translate(0px, ${liftY}px) scale(${bombScale})`,
                        transition: 'transform 340ms cubic-bezier(0.22, 1.4, 0.36, 1)',
                      }}
                    >
                      <g className="animate-unit-bob">
                        <circle
                          cx="0"
                          cy="0"
                          r="13.8"
                          fill={bmPal.body}
                          stroke={charge >= 2 ? bmPal.rim : bm.element === 'fire' ? '#f97316' : bm.element === 'earth' ? '#84cc16' : '#38bdf8'}
                          strokeWidth={charge >= 2 ? 2.6 : 2.2}
                        />
                        {/* Crisp bone-white skull face on the bomb */}
                        <path
                          d="M-8.8,-1.6 C-8.8,-9.2 8.8,-9.2 8.8,-1.6 C8.8,2.2 6.2,3.4 5.4,6.4 L-5.4,6.4 C-6.2,3.4 -8.8,2.2 -8.8,-1.6 Z"
                          fill="#f5f0e1"
                          stroke="#140f0c"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                        {/* Dark eye sockets with glowing elemental pupils */}
                        <ellipse cx="-3.6" cy="-1.6" rx="2.6" ry="2.9" fill="#181210" />
                        <ellipse cx="3.6" cy="-1.6" rx="2.6" ry="2.9" fill="#181210" />
                        <circle
                          cx="-3.6"
                          cy="-1.5"
                          r={1.4 + charge * 0.14}
                          fill={bmPal.eye}
                          className="animate-portal-pulse"
                        />
                        <circle
                          cx="3.6"
                          cy="-1.5"
                          r={1.4 + charge * 0.14}
                          fill={bmPal.eye}
                          className="animate-portal-pulse"
                        />
                        <circle cx="-3.6" cy="-1.5" r="0.7" fill={bmPal.glint} />
                        <circle cx="3.6" cy="-1.5" r="0.7" fill={bmPal.glint} />
                        {/* Skull nose cavity */}
                        <polygon points="0,0.6 -1.4,3.1 1.4,3.1" fill="#181210" />
                        {/* Grinning skull teeth slits */}
                        <line x1="-2.8" y1="4.2" x2="-2.8" y2="6.4" stroke="#181210" strokeWidth="1.2" />
                        <line x1="0" y1="4.2" x2="0" y2="6.4" stroke="#181210" strokeWidth="1.2" />
                        <line x1="2.8" y1="4.2" x2="2.8" y2="6.4" stroke="#181210" strokeWidth="1.2" />
                        {/* Brass collar & fuse */}
                        <rect x="-4.5" y="-16" width="9" height="4.8" rx="1.4" fill="#d9a13c" stroke="#24170a" strokeWidth="1.4" />
                        <path d="M0,-16 Q5,-23 9,-20" fill="none" stroke="#c8ab80" strokeWidth="2" strokeLinecap="round" />
                        <circle
                          cx="9.5"
                          cy="-20"
                          r={3 + charge * 0.35}
                          fill={bmPal.spark}
                          className="animate-portal-pulse"
                        />
                      </g>
                    </g>

                    {/* Compact Bomb HP bar + damage charge bonus */}
                    <g transform={`translate(0, ${badgeY})`} pointerEvents="none">
                      <rect
                        x="-18"
                        y="-5"
                        width="36"
                        height="6"
                        rx="3"
                        fill="#1f1713"
                        stroke="#0d0907"
                        strokeWidth="1.2"
                      />
                      <rect
                        x="-16.8"
                        y="-3.8"
                        width={Math.max(0, (33.6 * bombHpPct) / 100)}
                        height="3.6"
                        rx="1.8"
                        fill={bombHpPct > 45 ? '#f59e0b' : '#ef4444'}
                      />
                      <text
                        x="0"
                        y="-8"
                        textAnchor="middle"
                        fontSize="8.8"
                        fontWeight="900"
                        fill="#fffaf0"
                        stroke="#1c120d"
                        strokeWidth="2.6"
                        paintOrder="stroke"
                        className="tabular-nums"
                      >
                        {`${bm.hp}${charge > 0 || (bm.bonusDmgPct ?? 0) > 0 ? ` · +${charge * 25 + Math.round((bm.bonusDmgPct ?? 0) * 100)}%` : ''}`}
                      </text>
                    </g>
                  </g>
                </g>
              );
            }

            const u = ent.unit;
            const isInvis = (u.invisibleTurns ?? 0) > 0;
            const renderPos = isInvis && u.invisibleLastPos ? u.invisibleLastPos : u.pos;
            const { sx, sy } = isoToScreen(renderPos.x, renderPos.y);
            const isAct = u.id === activeUnitId;
            const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
            const shieldPct = Math.max(0, Math.min(100, (u.shield / u.maxHp) * 100));

            return (
              <g
                key={u.id}
                style={{
                  transform: `translate(${sx}px, ${sy}px)`,
                  transition: isInvis ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                pointerEvents="none"
              >
                {/* Ground active indicator ring (hidden while invisible so position is never leaked) */}
                {isAct && !isInvis && (
                  <ellipse
                    cx="0"
                    cy="2"
                    rx="30"
                    ry="15"
                    fill={u.team === 'player' ? '#fde047' : '#f87171'}
                    fillOpacity="0.28"
                    stroke={u.team === 'player' ? '#fde047' : '#fca5a5'}
                    strokeWidth="2.8"
                    className="animate-portal-pulse"
                  />
                )}

                {/* Ground drop shadow (hidden while invisible; smaller & softer while flying high) */}
                {!isInvis && (u.airborne ? (
                  <g pointerEvents="none">
                    <ellipse cx="0" cy="4" rx={u.isBoss ? 26 : 16} ry={u.isBoss ? 10 : 6} fill="rgba(18,12,8,0.28)" />
                    <ellipse
                      cx="0"
                      cy="4"
                      rx={u.isBoss ? 44 : 26}
                      ry={u.isBoss ? 18 : 11}
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="2.4"
                      strokeDasharray="7 5"
                      className="animate-portal-pulse"
                    />
                  </g>
                ) : (
                  <ellipse cx="0" cy="4" rx={u.isBoss ? 39 : 21} ry={u.isBoss ? 16 : 9} fill="rgba(18,12,8,0.44)" />
                ))}

                {/* Cel-shaded Character / Dragon Sprite (completely hidden while invisible) */}
                {!isInvis && (
                <g
                  className={u.airborne ? 'animate-griffin-hover' : ''}
                  opacity={u.team === 'player' && isTileInSmoke(u.pos, smokeZone, shurikenMark) ? 0.56 : 1}
                >
                  <g
                    className={
                      u.portalAnim === 'vanish'
                        ? 'animate-portal-vanish-unit'
                        : u.portalAnim === 'emerge'
                          ? 'animate-portal-emerge-unit'
                          : u.portalAnim === 'dash'
                            ? 'animate-portal-dash-unit'
                            : u.portalAnim === 'spin'
                              ? 'animate-kairo-spin'
                              : u.portalAnim === 'kairo_leap'
                                ? 'animate-kairo-leap'
                                : u.portalAnim === 'kairo_martelo'
                                  ? 'animate-kairo-martelo'
                                  : u.portalAnim === 'kairo_flare'
                                    ? 'animate-kairo-flare'
                                    : u.portalAnim === 'kairo_rodado'
                                      ? 'animate-kairo-rodado'
                                      : u.hitFlash
                              ? u.facing === 'right'
                                ? 'animate-recoil-right'
                                : 'animate-recoil-left'
                              : u.attackAnim
                                ? u.facing === 'right'
                                  ? 'animate-lunge-right'
                                  : 'animate-lunge-left'
                                : u.hopAnim
                                  ? 'animate-hop-arc'
                                  : ''
                    }
                  >
                    {u.team === 'player' && u.isRevivedUnit && u.dragonVariant && !u.revivedSourceHeroId ? (
                      <g>
                        <ellipse cx="0" cy="4" rx={u.isBoss ? 36 : 24} ry={u.isBoss ? 14 : 9} fill="#22d3ee" fillOpacity="0.24" stroke="#67e8f9" strokeWidth="1.4" strokeDasharray="4 3" />
                        <g style={{ filter: 'brightness(1.12) saturate(0.75) drop-shadow(0 0 8px rgba(34,211,238,0.88))' }}>
                          <DragonSprite
                            variant={u.dragonVariant}
                            element={u.element}
                            facing={u.facing}
                            isBoss={u.isBoss}
                            unicornPhaseIndex={u.unicornPhaseIndex}
                          />
                        </g>
                      </g>
                    ) : u.team === 'player' && u.archetype ? (
                      u.archetype === 'spore_living_shroom' ? (
                        <g transform={`scale(${1 + Math.min(5, u.fungalGrowth ?? 0) * 0.18})`}>
                          <HeroSprite
                            archetype="spore_living_shroom"
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      ) : u.archetype === 'cursed_kamikaze_shroom' ? (
                        <g
                          transform={`scale(${1.12 + Math.min(5, u.fungalGrowth ?? 0) * 0.2})`}
                          style={{ filter: 'drop-shadow(0 0 9px rgba(225,29,72,0.92)) hue-rotate(305deg) saturate(1.5)' }}
                        >
                          <HeroSprite
                            archetype="spore_living_shroom"
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      ) : u.archetype === 'monster_shark' ? (
                        <g transform="scale(1.18)" style={{ filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.65))' }}>
                          <HeroSprite
                            archetype="monster_shark"
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      ) : u.archetype === 'kraken_tentacle' ? (
                        <g transform="scale(1.2)" style={{ filter: 'drop-shadow(0 0 8px rgba(168,85,247,0.7))' }}>
                          <HeroSprite
                            archetype="kraken_tentacle"
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      ) : u.archetype === 'war_ship' ? (
                        <g transform="scale(1.16)" style={{ filter: 'drop-shadow(0 0 8px rgba(245,158,11,0.58))' }}>
                          <HeroSprite
                            archetype="war_ship"
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      ) : u.isRevivedUnit ? (
                        <g style={{ filter: 'drop-shadow(0 0 7px rgba(34,211,238,0.85))' }}>
                          <HeroSprite
                            archetype={u.archetype}
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      ) : u.sporeFormTurns && u.sporeFormTurns > 0 ? (
                        <g transform={`scale(${1.12 + Math.min(5, u.fungalGrowth ?? 0) * 0.2})`}>
                          <HeroSprite
                            archetype="spore_mushroom"
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      ) : (
                        <HeroSprite
                          archetype={u.archetype}
                          facing={u.facing}
                          isActive={isAct}
                          isBeastForm={Boolean(u.beastFormTurns && u.beastFormTurns > 0)}
                        />
                      )
                    ) : u.lightHeroArchetype ? (
                      <g>
                        <LightModeAura scale={1.12} />
                        <g style={{ filter: 'brightness(1.22) saturate(0.72) drop-shadow(0 0 8px rgba(254,240,138,0.92))' }}>
                          <HeroSprite
                            archetype={u.lightHeroArchetype}
                            facing={u.facing}
                            isActive={isAct}
                          />
                        </g>
                      </g>
                    ) : u.isLightMode ? (
                      <g>
                        <LightModeAura scale={u.isBoss ? 1.48 : 1.06} />
                        <g style={{ filter: 'brightness(1.18) saturate(0.78) drop-shadow(0 0 7px rgba(253,224,71,0.85))' }}>
                          <DragonSprite
                            variant={u.dragonVariant ?? 'fire_drake'}
                            element={u.element}
                            facing={u.facing}
                            isBoss={u.isBoss}
                            unicornPhaseIndex={u.unicornPhaseIndex}
                            isRolling={u.portalAnim === 'cabbage_roll'}
                            isBunnyBeast={u.bunnyBeastMode}
                          />
                        </g>
                      </g>
                    ) : (
                      <DragonSprite
                        variant={u.dragonVariant ?? 'fire_drake'}
                        element={u.element}
                        facing={u.facing}
                        isBoss={u.isBoss}
                        unicornPhaseIndex={u.unicornPhaseIndex}
                        isRolling={u.portalAnim === 'cabbage_roll'}
                        isBunnyBeast={u.bunnyBeastMode}
                      />
                    )}
                  </g>
                </g>
                )}

                {/* Golden Invulnerability barrier (Golden Griffin boss) */}
                {u.statuses.some((s) => s.type === 'invulnerable') && (
                  <g transform={`translate(0, ${u.isBoss ? -48 : -32})`} pointerEvents="none" className="animate-portal-pulse">
                    <ellipse
                      cx="0"
                      cy="0"
                      rx={u.isBoss ? 58 : 34}
                      ry={u.isBoss ? 64 : 38}
                      fill="#facc15"
                      fillOpacity="0.16"
                      stroke="#fef08a"
                      strokeWidth="3.2"
                      strokeDasharray="10 6"
                    />
                    <ellipse
                      cx="0"
                      cy="0"
                      rx={u.isBoss ? 50 : 28}
                      ry={u.isBoss ? 56 : 32}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="1.8"
                      opacity="0.85"
                    />
                  </g>
                )}

                {/* Crisp floating HP & Shield bar directly above head */}
                <g transform={`translate(0, ${(u.isBoss ? -116 : u.beastFormTurns || u.bunnyBeastMode || u.dragonVariant === 'mystic_elk' || u.dragonVariant === 'white_tiger' ? -96 : -70) - (u.airborne ? 72 : 0)})`} pointerEvents="none">
                  {u.bunnyBeastMode && (
                    <text
                      x="0"
                      y="-14"
                      textAnchor="middle"
                      fontSize="9.4"
                      fontWeight="900"
                      fill="#fde047"
                      stroke="#7c2d12"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                      className="animate-portal-pulse"
                    >
                      ★ BESTIA +20% · +2 PM (1T) ★
                    </text>
                  )}
                  {(u.invisibleTurns ?? 0) > 0 && (
                    <text
                      x="0"
                      y="-15"
                      textAnchor="middle"
                      fontSize="9.8"
                      fontWeight="900"
                      fill="#e2e8f0"
                      stroke="#0f172a"
                      strokeWidth="3.4"
                      paintOrder="stroke"
                      className="animate-portal-pulse"
                    >
                      👁 INVISIBLE ({u.invisibleTurns}T)
                    </text>
                  )}
                  {(u.thestralIllusionHits ?? 0) > 0 && (
                    <text
                      x="0"
                      y="-33"
                      textAnchor="middle"
                      fontSize="9.2"
                      fontWeight="900"
                      fill="#d8b4fe"
                      stroke="#1e1b4b"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                    >
                      ☾ +{(u.thestralIllusionHits ?? 0) * 33}% REAL
                    </text>
                  )}
                  {u.dragonVariant === 'mystic_elk' && (u.elkChargeBonus ?? 0) > 0 && (
                    <text
                      x="0"
                      y="-15"
                      textAnchor="middle"
                      fontSize="10.2"
                      fontWeight="900"
                      fill={(u.elkChargeBonus ?? 0) >= 75 ? '#fde047' : '#86efac'}
                      stroke={(u.elkChargeBonus ?? 0) >= 75 ? '#7f1d1d' : '#14532d'}
                      strokeWidth="3.4"
                      paintOrder="stroke"
                      className="animate-portal-pulse"
                    >
                      {(u.elkChargeBonus ?? 0) >= 105
                        ? `⚡ EMBESTIDA MÁX +${u.elkChargeBonus}%`
                        : `⚡ CARGA +${u.elkChargeBonus}%`}
                    </text>
                  )}
                  {!isInvis && shurikenMark && shurikenMark.kind === 'enemy' && shurikenMark.targetUnitId === u.id && shurikenMark.turnsLeft > 0 && (
                    <g transform="translate(34, -2)" className="animate-portal-pulse">
                      {/* Smaller sharp ninja Kunai pinned diagonally onto the marked enemy */}
                      <g transform="rotate(-38)">
                        <path d="M1,-21 C6,-23 9,-19 13,-21 C10,-17 6,-17 2,-19 Z" fill="#dc2626" />
                        <circle cx="0" cy="-21" r="3.2" fill="none" stroke="#e2e8f0" strokeWidth="1.6" />
                        <rect x="-2" y="-18" width="4" height="8" rx="0.8" fill="#1e1b2e" stroke="#0f172a" strokeWidth="1" />
                        <line x1="-2" y1="-15" x2="2" y2="-13" stroke="#dc2626" strokeWidth="1.1" />
                        <polygon points="0,4 -6,-8 0,-11 6,-8" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.3" strokeLinejoin="round" />
                        <polygon points="0,4 -6,-8 0,-11" fill="#f8fafc" />
                        <line x1="0" y1="-11" x2="0" y2="4" stroke="#dc2626" strokeWidth="0.9" opacity="0.8" />
                      </g>
                      <text x="2" y="-22" textAnchor="middle" fontSize="8.6" fontWeight="900" fill="#fef08a" stroke="#450a0a" strokeWidth="2.8" paintOrder="stroke">
                        K·{shurikenMark.turnsLeft}t
                      </text>
                    </g>
                  )}
                  {!isInvis && u.statuses.some((s) => s.type === 'shark_mark') && (
                    <g transform="translate(0, -68)" className="animate-unit-bob">
                      {/* Overhead Shark Tracking Mark (Rastreo Abisal) */}
                      <ellipse cx="0" cy="4" rx="18" ry="8" fill="rgba(14,116,144,0.45)" stroke="#f87171" strokeWidth="2" strokeDasharray="4 2" className="animate-portal-pulse" />
                      <circle cx="0" cy="-6" r="11" fill="rgba(15,23,42,0.82)" stroke="#38bdf8" strokeWidth="1.8" />
                      {/* Dorsal fin silhouette inside crosshair */}
                      <path d="M-7,1 C-6,-7 -1,-13 5,-14 C2,-8 3,-3 7,1 Z" fill="#64748b" stroke="#f8fafc" strokeWidth="1.3" strokeLinejoin="round" />
                      {/* Crosshair ticks */}
                      <path d="M0,-20 V-15 M0,3 V8 M-14,-6 H-9 M9,-6 H14" stroke="#f87171" strokeWidth="2" strokeLinecap="round" />
                      <text x="0" y="-23" textAnchor="middle" fontSize="9.2" fontWeight="900" fill="#fef08a" stroke="#0c4a6e" strokeWidth="3.2" paintOrder="stroke">
                        TIBURÓN · 1t
                      </text>
                    </g>
                  )}
                  {u.team === 'player' && tideMarkers.some((m) => m.kind === 'anchor' && Math.abs(u.pos.x - m.pos.x) + Math.abs(u.pos.y - m.pos.y) <= (m.radius ?? 3)) && (
                    <text
                      x="0"
                      y={u.archetype === 'monster_shark' ? -80 : -64}
                      textAnchor="middle"
                      fontSize="8.6"
                      fontWeight="900"
                      fill={u.isSummon ? '#fef08a' : '#bae6fd'}
                      stroke="#0c4a6e"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {u.isSummon ? 'GLIFO +20% DAÑO' : u.archetype === 'tide_crossbow' ? 'TIFÓN · +2 PM' : ''}
                    </text>
                  )}
                  {u.team === 'player' && isTileInSmoke(u.pos, smokeZone, shurikenMark) && (
                    <text
                      x="0"
                      y={u.isShadowClone ? -15 : -23}
                      textAnchor="middle"
                      fontSize="8.8"
                      fontWeight="900"
                      fill="#e9d5ff"
                      stroke="#1e1b4b"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                    >
                      SIGILO
                    </text>
                  )}
                  {u.airborne && (
                    <text
                      x="0"
                      y="-14"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="900"
                      fill="#fde047"
                      stroke="#451a03"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                    >
                      EN EL AIRE · ×2
                    </text>
                  )}
                  {u.statuses.some((s) => s.type === 'invulnerable') && (
                    <text
                      x="0"
                      y="-14"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="900"
                      fill="#fef08a"
                      stroke="#78350f"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                    >
                      INVULNERABLE
                    </text>
                  )}
                  {u.dragonVariant === 'unicorn_boss' && (() => {
                    const pIdx = u.unicornPhaseIndex ?? -1;
                    if (pIdx < 0) {
                      return (
                        <text
                          x="0"
                          y="-14"
                          textAnchor="middle"
                          fontSize="9.6"
                          fontWeight="900"
                          fill="#f5d0fe"
                          stroke="#312e81"
                          strokeWidth="3.3"
                          paintOrder="stroke"
                          className="animate-portal-pulse"
                        >
                          ✦ PRISMÁTICO · ARCOÍRIS ✦
                        </text>
                      );
                    }
                    const phase = UNICORN_BOSS_PHASES[pIdx % UNICORN_BOSS_PHASES.length];
                    const phaseText = phase.isGold
                      ? '★ ORO · +100% DAÑO ★'
                      : phase.key === 'red'
                        ? 'ROJO · QUEMADURA'
                        : phase.key === 'green'
                          ? 'VERDE · 50% ESCUDO'
                          : phase.key === 'purple'
                            ? 'MORADO · -15% DAÑO'
                            : phase.isPaDrain
                              ? 'AZUL · -2 PA'
                              : `FASE · ${phase.label}`;
                    return (
                      <text
                        x="0"
                        y="-14"
                        textAnchor="middle"
                        fontSize={phase.isGold ? '10.2' : '9.4'}
                        fontWeight="900"
                        fill={phase.badgeFill}
                        stroke={phase.badgeStroke}
                        strokeWidth="3.3"
                        paintOrder="stroke"
                        className={phase.isGold || phase.isPaDrain ? 'animate-portal-pulse' : undefined}
                      >
                        {phaseText}
                      </text>
                    );
                  })()}
                  {u.beastFormTurns && u.beastFormTurns > 0 && (
                    <text
                      x="0"
                      y="-23"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="900"
                      fill="#fde047"
                      stroke="#7c2d12"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                    >
                      BESTIA {u.beastFormTurns}t
                    </text>
                  )}
                  {u.sporeFormTurns && u.sporeFormTurns > 0 && (
                    <text
                      x="0"
                      y={-22 - Math.min(5, u.fungalGrowth ?? 0) * 8}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="900"
                      fill="#bef264"
                      stroke="#3b0764"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                    >
                      HONGO {u.sporeFormTurns}t · +{u.fungalGrowth ?? 0}
                    </text>
                  )}
                  {u.archetype === 'spore_living_shroom' && (
                    <text
                      x="0"
                      y={-26 - Math.min(5, u.fungalGrowth ?? 0) * 8}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="900"
                      fill="#bef264"
                      stroke="#3b0764"
                      strokeWidth="3.2"
                      paintOrder="stroke"
                    >
                      VIVIENTE · +{u.fungalGrowth ?? 0}
                    </text>
                  )}
                  {u.archetype === 'cursed_kamikaze_shroom' && (
                    <text
                      x="0"
                      y={-30 - Math.min(5, u.fungalGrowth ?? 0) * 9}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="900"
                      fill="#fecdd3"
                      stroke="#881337"
                      strokeWidth="3.4"
                      paintOrder="stroke"
                    >
                      MALDITO · +{u.fungalGrowth ?? 0}
                    </text>
                  )}
                  {u.isGiantMushroom && (
                    <text
                      x="0"
                      y={-64}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="900"
                      fill="#e9d5ff"
                      stroke="#3b0764"
                      strokeWidth="3.4"
                      paintOrder="stroke"
                    >
                      ANCESTRAL · INMÓVIL
                    </text>
                  )}
                  {u.isRevivedUnit && (
                    <text
                      x="0"
                      y={u.isBoss ? -52 : -36}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="900"
                      fill="#67e8f9"
                      stroke="#083344"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      REVIVIDO
                    </text>
                  )}
                  {u.eagleEyeTurns && u.eagleEyeTurns > 0 && (
                    <g transform="translate(0, -32)" className="animate-portal-pulse">
                      <path
                        d="M-13,0 Q0,-9.5 13,0 Q0,9.5 -13,0 Z"
                        fill="#7f1d1d"
                        stroke="#ef4444"
                        strokeWidth="1.8"
                      />
                      <circle cx="0" cy="0" r="4.2" fill="#dc2626" stroke="#fecaca" strokeWidth="1" />
                      <circle cx="0" cy="0" r="1.9" fill="#1c0905" />
                      <circle cx="-1.1" cy="-1.1" r="0.85" fill="#fef08a" />
                    </g>
                  )}
                  {u.archetype === 'gunslinger' && u.team === 'player' && (
                    <g transform={`translate(0, ${u.eagleEyeTurns && u.eagleEyeTurns > 0 ? -48 : -34})`} pointerEvents="none">
                      {/* 4 floating shotgun shells above Colt */}
                      {[0, 1, 2, 3].map((idx) => {
                        const loaded = idx < Math.min(4, u.shotgunAmmo ?? 0);
                        const full = (u.shotgunAmmo ?? 0) >= 4;
                        const ox = (idx - 1.5) * 10;
                        return (
                          <g key={`shell-${idx}`} transform={`translate(${ox}, 0)`}>
                            <rect
                              x="-3.2"
                              y="-6.5"
                              width="6.4"
                              height="11"
                              rx="1.2"
                              fill={loaded ? (full ? '#fde047' : '#dc2626') : '#1f2937'}
                              stroke={loaded ? (full ? '#9a3412' : '#fef08a') : '#475569'}
                              strokeWidth="1.1"
                            />
                            <rect
                              x="-3.2"
                              y="1.2"
                              width="6.4"
                              height="3.3"
                              rx="0.5"
                              fill={loaded ? '#f59e0b' : '#334155'}
                            />
                          </g>
                        );
                      })}
                      {/* Mode micro-pill */}
                      <text
                        x="0"
                        y="-10"
                        textAnchor="middle"
                        fontSize="7.8"
                        fontWeight="900"
                        fill={(u.coltMode ?? 'diablo') === 'halcon' ? '#7dd3fc' : '#fca5a5'}
                        stroke="#111827"
                        strokeWidth="2.8"
                        paintOrder="stroke"
                      >
                        {(u.coltMode ?? 'diablo') === 'halcon' ? 'HALCÓN +2' : 'DIABLO +15%'}
                      </text>
                    </g>
                  )}
                  {u.elementalAuras && u.elementalAuras.length > 0 && (
                    <g transform="translate(0, -34)" pointerEvents="none">
                      {u.elementalAuras.map((el, i) => {
                        const count = u.elementalAuras!.length;
                        const spacing = 14;
                        const ox = (i - (count - 1) / 2) * spacing;
                        const orbColor =
                          el === 'fire'
                            ? '#f97316'
                            : el === 'water'
                              ? '#0ea5e9'
                              : el === 'earth'
                                ? '#84cc16'
                                : '#2dd4bf';
                        const innerColor =
                          el === 'fire'
                            ? '#fef08a'
                            : el === 'water'
                              ? '#e0f2fe'
                              : el === 'earth'
                                ? '#ecfccb'
                                : '#ccfbf1';
                        return (
                          <g key={`aura-${i}`} transform={`translate(${ox}, 0)`} className="animate-portal-pulse">
                            <circle cx="0" cy="0" r="6.4" fill={orbColor} fillOpacity="0.32" />
                            <circle cx="0" cy="0" r="4.8" fill={orbColor} stroke="#1c120d" strokeWidth="1.4" />
                            <circle cx="-1" cy="-1" r="1.9" fill={innerColor} />
                          </g>
                        );
                      })}
                      <text
                        x="0"
                        y="-10"
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight="900"
                        fill="#fef08a"
                        stroke="#2e1065"
                        strokeWidth="3"
                        paintOrder="stroke"
                      >
                        AURA +{u.elementalAuras.length * 20}%
                      </text>
                    </g>
                  )}
                  {/* Akane's Hoja Sangrante blood drop marks (1-3) directly above enemy HP bar */}
                  {!isInvis && u.team === 'enemy' && (() => {
                    const bleedSt = u.statuses.find((s) => s.type === 'bleed_mark');
                    const count = Math.min(3, Math.max(0, bleedSt?.value ?? 0));
                    if (count <= 0) return null;
                    const dropOffsetY = u.statuses.some((s) => s.type === 'invulnerable') ? -35 : -27;
                    return (
                      <g transform={`translate(0, ${dropOffsetY})`} pointerEvents="none" className="animate-portal-pulse">
                        {[0, 1, 2].map((i) => {
                          const ox = (i - 1) * 18;
                          const filled = i < count;
                          return (
                            <g key={`bleed-drop-${i}`} transform={`translate(${ox}, 0) scale(1.25)`}>
                              <path
                                d="M0,-7.5 C0,-7.5 5.4,-1.2 5.4,2.2 C5.4,5.3 3,7.6 0,7.6 C-3,7.6 -5.4,5.3 -5.4,2.2 C-5.4,-1.2 0,-7.5 0,-7.5 Z"
                                fill={filled ? '#dc2626' : '#2a1615'}
                                fillOpacity={filled ? 1 : 0.72}
                                stroke={filled ? '#fecaca' : '#7f1d1d'}
                                strokeWidth={filled ? 1.5 : 1.1}
                              />
                              {filled && (
                                <ellipse cx="-1.6" cy="1.2" rx="1.2" ry="2.2" fill="#fee2e2" opacity="0.85" />
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })()}
                  {/* Nyx's primed Elemental State badge above enemy HP bar */}
                  {!isInvis && u.team === 'enemy' && (() => {
                    const elemSt = u.statuses.find((s) => s.type === 'elem_mark');
                    if (!elemSt || !elemSt.element) return null;
                    const meta = ELEMENT_META[elemSt.element];
                    const hasBleed = u.statuses.some((s) => s.type === 'bleed_mark' && s.value > 0);
                    const hasInvuln = u.statuses.some((s) => s.type === 'invulnerable');
                    const yOff = hasBleed ? (hasInvuln ? -54 : -46) : (hasInvuln ? -37 : -28);
                    const shortName =
                      elemSt.element === 'water'
                        ? 'AGUA'
                        : elemSt.element === 'fire'
                          ? 'FUEGO'
                          : elemSt.element === 'earth'
                            ? 'TIERRA'
                            : 'AIRE';
                    return (
                      <g transform={`translate(0, ${yOff})`} pointerEvents="none" className="animate-portal-pulse">
                        <rect
                          x="-34"
                          y="-12"
                          width="68"
                          height="19"
                          rx="9"
                          fill={meta.dark}
                          stroke={meta.glow}
                          strokeWidth="2.1"
                        />
                        <text
                          x="0"
                          y="1.5"
                          textAnchor="middle"
                          fontSize="11.5"
                          fontWeight="900"
                          fill="#ffffff"
                        >
                          {shortName}
                        </text>
                      </g>
                    );
                  })()}
                  {/* Kairo's Pulso del 50% live damage badge + Puntos de Estilo (1-3) */}
                  {u.archetype === 'blood_dancer' && (() => {
                    const prox = Math.round(getSweetSpot50Pct(u.hp, u.maxHp) * 100);
                    const stylePts = Math.min(3, Math.max(0, u.stylePoints ?? 0));
                    const showPulse = prox >= 15;
                    const isPeak = prox >= 98;
                    const diamondsY = showPulse ? -37 : -22;
                    return (
                      <>
                        {stylePts > 0 && (
                          <g transform={`translate(0, ${diamondsY})`} pointerEvents="none" className={stylePts >= 3 ? 'animate-portal-pulse' : undefined}>
                            {[0, 1, 2].map((i) => {
                              const ox = (i - 1) * 12;
                              const filled = i < stylePts;
                              return (
                                <polygon
                                  key={`style-pt-${i}`}
                                  points={`${ox},-5 ${ox + 4.4},0 ${ox},5 ${ox - 4.4},0`}
                                  fill={filled ? (stylePts >= 3 ? '#fbbf24' : '#f59e0b') : '#291c15'}
                                  stroke={filled ? '#fef08a' : '#78350f'}
                                  strokeWidth={filled ? 1.4 : 1}
                                />
                              );
                            })}
                          </g>
                        )}
                        {showPulse && (
                          <g transform="translate(0, -23)" pointerEvents="none" className={isPeak ? 'animate-portal-pulse' : undefined}>
                            <rect
                              x={isPeak ? -36 : -30}
                              y="-9"
                              width={isPeak ? 72 : 60}
                              height="13.5"
                              rx="6.5"
                              fill={isPeak ? '#881337' : '#450a0a'}
                              stroke={isPeak ? '#fbbf24' : '#fb7185'}
                              strokeWidth={isPeak ? 1.8 : 1.3}
                            />
                            <text
                              x="0"
                              y="0.5"
                              textAnchor="middle"
                              fontSize="7.8"
                              fontWeight="900"
                              fill={isPeak ? '#fef08a' : '#fecdd3'}
                            >
                              {isPeak ? '50% MÁX ×2' : `50% +${prox}%`}
                            </text>
                          </g>
                        )}
                      </>
                    );
                  })()}
                  {u.isShadowClone ? (
                    <g pointerEvents="none">
                      <rect
                        x="-32"
                        y="-10"
                        width="64"
                        height="13"
                        rx="6"
                        fill="#2e1065"
                        stroke="#c4b5fd"
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="-0.5"
                        textAnchor="middle"
                        fontSize="8.2"
                        fontWeight="900"
                        fill="#f3e8ff"
                      >
                        SOMBRA · 1t
                      </text>
                    </g>
                  ) : (
                    <>
                      <rect
                        x="-28"
                        y="-7"
                        width="56"
                        height="9"
                        rx="4"
                        fill="#1f1713"
                        stroke="#0d0907"
                        strokeWidth="1.5"
                      />
                      <rect
                        x="-26.5"
                        y="-5.5"
                        width={Math.max(0, (53 * hpPct) / 100)}
                        height="6"
                        rx="3"
                        fill={u.team === 'player' ? '#22c55e' : '#ef4444'}
                      />
                      {u.shield > 0 && (
                        <rect
                          x="-26.5"
                          y="-5.5"
                          width={Math.max(4, Math.min(53, (53 * shieldPct) / 100))}
                          height="6"
                          rx="3"
                          fill="#60a5fa"
                          opacity="0.92"
                        />
                      )}
                      <text
                        x="0"
                        y="-11"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill="#fffaf0"
                        stroke="#1c140e"
                        strokeWidth="3"
                        paintOrder="stroke"
                        className="tabular-nums"
                      >
                        {u.hp}{u.shield > 0 ? ` +${u.shield}` : ''}
                      </text>
                    </>
                  )}

                  {/* Compact circle element badge (no nested SVG flame!) */}
                  {!isInvis && u.team === 'enemy' && (
                    <g transform="translate(-38, -2.5)">
                      <circle
                        cx="0"
                        cy="0"
                        r="6.5"
                        fill={ELEMENT_META[u.element].color}
                        stroke="#1c140e"
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="3.1"
                        textAnchor="middle"
                        fontSize="7.6"
                        fontWeight="900"
                        fill="#fffaf0"
                      >
                        {u.element === 'fire' ? 'F' : u.element === 'water' ? 'A' : u.element === 'earth' ? 'T' : 'V'}
                      </text>
                    </g>
                  )}

                  {/* Active status badges (enlarged for crisp mobile readability) */}
                  {!isInvis && (() => {
                    const visibleStatuses = u.statuses.filter(
                      (s) => s.type !== 'bleed_mark' && s.type !== 'elem_mark' && !(u.isShadowClone && s.type === 'invulnerable')
                    );
                    if (visibleStatuses.length === 0) return null;
                    return (
                    <g transform={`translate(${visibleStatuses.length * -10.5 + 10.5}, 13)`}>
                      {visibleStatuses.map((st, idx) => (
                        <g key={`${st.type}-${idx}`} transform={`translate(${idx * 21}, 0)`}>
                          <circle
                            cx="0"
                            cy="0"
                            r="9.2"
                            fill={
                              st.type === 'burn'
                                ? '#f97316'
                                : st.type === 'pm_burn'
                                  ? '#ea580c'
                                  : st.type === 'frost'
                                    ? '#38bdf8'
                                    : st.type === 'root'
                                      ? '#84cc16'
                                      : st.type === 'pa_loss'
                                        ? '#6366f1'
                                        : st.type === 'griffin_buff'
                                          ? '#a855f7'
                                          : st.type === 'fury'
                                            ? '#ef4444'
                                          : st.type === 'invulnerable'
                                            ? '#facc15'
                                            : st.type === 'poison'
                                              ? '#16a34a'
                                              : '#e11d48'
                            }
                            stroke={st.type === 'pm_burn' ? '#fef08a' : st.type === 'poison' ? '#e9d5ff' : '#1c140e'}
                            strokeWidth="1.9"
                          />
                          <text x="0" y="4" textAnchor="middle" fontSize={st.type === 'poison' ? '10.5' : '11'} fontWeight="900" fill={st.type === 'invulnerable' ? '#451a03' : '#fff'}>
                            {st.type === 'burn' || st.type === 'pm_burn'
                              ? 'Q'
                              : st.type === 'frost'
                                ? 'E'
                                : st.type === 'root'
                                  ? 'R'
                                  : st.type === 'pa_loss'
                                    ? 'P'
                                    : st.type === 'griffin_buff'
                                      ? 'B'
                                      : st.type === 'fury'
                                        ? 'F'
                                        : st.type === 'invulnerable'
                                          ? 'I'
                                          : st.type === 'poison'
                                            ? '☠'
                                            : 'V'}
                          </text>
                        </g>
                      ))}
                    </g>
                    );
                  })()}
                </g>
              </g>
            );
          })}
        </g>

        {/* Clean, crisp animated VFX overlay (no opaque blocking fire blobs) */}
        <g pointerEvents="none">
          {vfxList.map((fx) => {
            const pFrom = isoToScreen(fx.from.x, fx.from.y);
            const pTo = isoToScreen(fx.to.x, fx.to.y);
            const isFire = fx.element === 'fire';
            const lineColor = isFire ? '#fde68a' : ELEMENT_META[fx.element].glow;
            const accentColor = isFire ? '#fef9c3' : '#ffffff';

            if (fx.kind === 'bullet') {
              const points = [fx.from, ...(fx.via ?? []), fx.to].map((p) => {
                const s = isoToScreen(p.x, p.y);
                return `${s.sx},${s.sy - 22}`;
              });
              const muzzleDir = pTo.sx >= pFrom.sx ? 18 : -18;
              return (
                <g key={fx.id}>
                  {/* Gun muzzle flash burst at gunslinger */}
                  <g transform={`translate(${pFrom.sx + muzzleDir}, ${pFrom.sy - 24})`}>
                    <polygon
                      points="0,-16 4,-4 16,0 4,4 0,16 -4,4 -16,0 -4,-4"
                      fill="#fef08a"
                      stroke="#ea580c"
                      strokeWidth="1.6"
                      className="animate-projectile-pop"
                    />
                  </g>
                  {/* Blazing tracer line */}
                  <g className="animate-projectile-pop">
                    <polyline
                      points={points.join(' ')}
                      fill="none"
                      stroke="#f97316"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.72"
                    />
                    <polyline
                      points={points.join(' ')}
                      fill="none"
                      stroke="#fef9c3"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                  {/* Impact spark ring */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 22})`}>
                    <circle cx="0" cy="0" r="22" fill="none" stroke="#facc15" strokeWidth="3.5" className="animate-ring-expand" />
                    <polygon
                      points="0,-18 4,-5 18,0 4,5 0,18 -4,5 -18,0 -4,-5"
                      fill="#fef08a"
                      stroke="#dc2626"
                      strokeWidth="1.5"
                      className="animate-projectile-pop"
                    />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'arrow') {
              const points = [fx.from, ...(fx.via ?? []), fx.to].map((p) => {
                const s = isoToScreen(p.x, p.y);
                return `${s.sx},${s.sy - 20}`;
              });
              const prevPt = fx.via && fx.via.length > 0 ? isoToScreen(fx.via[fx.via.length - 1].x, fx.via[fx.via.length - 1].y) : pFrom;
              const angle = (Math.atan2(pTo.sy - prevPt.sy, pTo.sx - prevPt.sx) * 180) / Math.PI;
              return (
                <g key={fx.id}>
                  <g className="animate-projectile-pop">
                    <polyline
                      points={points.join(' ')}
                      fill="none"
                      stroke={lineColor}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.72"
                    />
                    <polyline
                      points={points.join(' ')}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="14 8"
                      className="animate-dash-arc"
                    />
                  </g>
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 20})`}>
                    <g transform={`rotate(${angle})`} className="animate-projectile-pop">
                      <line x1="-18" y1="0" x2="4" y2="0" stroke="#fefce8" strokeWidth="2.6" strokeLinecap="round" />
                      <polygon points="8,0 -2,-4.5 0,0 -2,4.5" fill={lineColor} stroke="#1c120d" strokeWidth="1.2" />
                    </g>
                    <circle cx="0" cy="0" r="16" fill="none" stroke={lineColor} strokeWidth="2.6" className="animate-ring-expand" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'lightning') {
              const chainPts = [fx.from, ...(fx.via ?? []), fx.to].map((p, idx) => {
                const s = isoToScreen(p.x, p.y);
                const isPortalNode = fx.via && idx > 0 && idx <= fx.via.length;
                return { sx: s.sx, sy: isPortalNode ? s.sy - 4 : s.sy - 22 };
              });
              const seed = fx.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
              const mainBolt = buildJaggedBolt(chainPts, seed, 12);
              const branchBolt = buildJaggedBolt(chainPts, seed + 7, 17);
              return (
                <g key={fx.id}>
                  <g className="animate-lightning-flash">
                    {/* Soft outer electric glow */}
                    <polyline
                      points={mainBolt}
                      fill="none"
                      stroke={lineColor}
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeLinejoin="miter"
                      opacity="0.4"
                    />
                    {/* Secondary crackling fork */}
                    <polyline
                      points={branchBolt}
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="miter"
                      opacity="0.82"
                    />
                    {/* Primary bright cyan lightning bolt */}
                    <polyline
                      points={mainBolt}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="5.2"
                      strokeLinecap="round"
                      strokeLinejoin="miter"
                    />
                    {/* High-voltage white core */}
                    <polyline
                      points={mainBolt}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="miter"
                    />
                  </g>

                  {/* Electric surge rings at every portal the bolt passes through */}
                  {(fx.via ?? []).map((vp, idx) => {
                    const ps = isoToScreen(vp.x, vp.y);
                    return (
                      <g key={`lb-p-${idx}`} transform={`translate(${ps.sx}, ${ps.sy - 2})`}>
                        <ellipse cx="0" cy="0" rx="28" ry="14" fill="none" stroke="#67e8f9" strokeWidth="3.2" className="animate-ring-expand" />
                        <ellipse cx="0" cy="0" rx="18" ry="9" fill="none" stroke="#fef08a" strokeWidth="2.2" className="animate-ring-expand" />
                      </g>
                    );
                  })}

                  {/* High-energy impact burst at target */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 22})`}>
                    <circle cx="0" cy="0" r="24" fill="none" stroke={lineColor} strokeWidth="3.4" className="animate-ring-expand" />
                    <circle cx="0" cy="0" r="14" fill="none" stroke="#ffffff" strokeWidth="2.2" className="animate-ring-expand" />
                    <g className="animate-slash-sweep">
                      <line x1="-22" y1="-10" x2="-8" y2="-4" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
                      <line x1="22" y1="-12" x2="8" y2="-4" stroke="#e0f2fe" strokeWidth="2.6" strokeLinecap="round" />
                      <line x1="-18" y1="14" x2="-7" y2="5" stroke="#67e8f9" strokeWidth="2.4" strokeLinecap="round" />
                      <line x1="20" y1="12" x2="7" y2="5" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'storm') {
              const hasVia = fx.via && fx.via.length > 0;
              const chainPts = hasVia
                ? [fx.from, ...(fx.via ?? []), fx.to].map((p, idx) => {
                    const s = isoToScreen(p.x, p.y);
                    const isPortalNode = fx.via && idx > 0 && idx <= fx.via.length;
                    return { sx: s.sx, sy: isPortalNode ? s.sy - 4 : s.sy - 18 };
                  })
                : [];
              const seed = fx.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
              const conduitBolt = hasVia ? buildJaggedBolt(chainPts, seed, 9) : '';
              return (
                <g key={fx.id}>
                  {hasVia && (
                    <g className="animate-lightning-flash">
                      <polyline
                        points={conduitBolt}
                        fill="none"
                        stroke="#2dd4bf"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity="0.72"
                      />
                      <polyline
                        points={conduitBolt}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  )}

                  {/* Dynamic swirling cyclone storm vortex over target diamond */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 10})`}>
                    {/* Expanding pressure rings on ground */}
                    <ellipse cx="0" cy="4" rx="58" ry="28" fill="none" stroke="#2dd4bf" strokeWidth="3.2" className="animate-storm-ring" />
                    <ellipse cx="0" cy="4" rx="38" ry="18" fill="none" stroke="#a5f3fc" strokeWidth="2.6" className="animate-storm-ring" />

                    {/* Rotating gale spirals */}
                    <g className="animate-storm-spin">
                      <path
                        d="M-46,0 C-36,-30 10,-40 44,-14"
                        fill="none"
                        stroke="#14b8a6"
                        strokeWidth="4.8"
                        strokeLinecap="round"
                        opacity="0.88"
                      />
                      <path
                        d="M-42,4 C-28,-22 10,-30 38,-10"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M46,6 C34,32 -12,40 -44,14"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="4.4"
                        strokeLinecap="round"
                        opacity="0.88"
                      />
                      <path
                        d="M40,4 C28,24 -10,30 -36,10"
                        fill="none"
                        stroke="#e0f2fe"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M-24,-22 C0,-34 26,-18 22,12"
                        fill="none"
                        stroke="#5eead4"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </g>

                    {/* Twin crackling storm lightning strikes descending inside vortex */}
                    <g className="animate-lightning-flash">
                      <polyline
                        points="-18,-58 -10,-38 -20,-22 -8,-2"
                        fill="none"
                        stroke="#e0f2fe"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="miter"
                      />
                      <polyline
                        points="-18,-58 -10,-38 -20,-22 -8,-2"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                      <polyline
                        points="20,-52 10,-34 22,-18 12,4"
                        fill="none"
                        stroke="#fde68a"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="miter"
                      />
                    </g>

                    {/* Rising wind shards */}
                    <g className="animate-shard-rise">
                      <polygon points="-28,-8 -22,-18 -18,-6" fill="#99f6e4" opacity="0.9" />
                      <polygon points="0,-24 5,-38 9,-22" fill="#e0f2fe" opacity="0.95" />
                      <polygon points="24,-4 30,-16 34,-2" fill="#5eead4" opacity="0.9" />
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'hawk_eye') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 96})`}>
                  <ellipse cx="0" cy="0" rx="34" ry="18" fill="none" stroke="#ef4444" strokeWidth="2.8" className="animate-ring-expand" />
                  <ellipse cx="0" cy="0" rx="22" ry="11" fill="none" stroke="#fca5a5" strokeWidth="1.8" className="animate-ring-expand" />
                  <g className="animate-hawk-eye">
                    <path
                      d="M-26,0 Q0,-19 26,0 Q0,19 -26,0 Z"
                      fill="#450a0a"
                      stroke="#ef4444"
                      strokeWidth="3.2"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M-19,0 Q0,-12 19,0 Q0,12 -19,0 Z"
                      fill="#dc2626"
                      opacity="0.92"
                    />
                    <ellipse cx="0" cy="0" rx="6.5" ry="9" fill="#fef08a" stroke="#7f1d1d" strokeWidth="1.4" />
                    <ellipse cx="0" cy="0" rx="2.6" ry="6.2" fill="#1c0905" />
                    <circle cx="-2.4" cy="-2.8" r="1.8" fill="#ffffff" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'bullet_rain') {
              const drops = [
                { ox: -18, oy: -4, delay: '0ms' },
                { ox: 12, oy: -8, delay: '55ms' },
                { ox: -4, oy: 2, delay: '110ms' },
                { ox: 20, oy: 4, delay: '165ms' },
                { ox: -14, oy: 8, delay: '220ms' },
                { ox: 4, oy: -6, delay: '275ms' },
                { ox: -2, oy: 6, delay: '330ms' },
              ];
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 8})`}>
                  <ellipse cx="0" cy="8" rx="34" ry="15" fill="none" stroke="#f59e0b" strokeWidth="2.8" className="animate-ring-expand" />
                  {drops.map((dr, idx) => (
                    <g
                      key={`bd-${idx}`}
                      transform={`translate(${dr.ox}, ${dr.oy})`}
                    >
                      {/* Falling brass bullet + glowing streak */}
                      <g className="animate-bullet-drop" style={{ animationDelay: dr.delay }}>
                        <line x1="0" y1="-44" x2="0" y2="-8" stroke="#fde68a" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
                        <line x1="0" y1="-34" x2="0" y2="-6" stroke="#f97316" strokeWidth="1.8" strokeLinecap="round" />
                        <path d="M-3.2,-12 L3.2,-12 L3.2,-3 Q0,4 -3.2,-3 Z" fill="#facc15" stroke="#451a03" strokeWidth="1.2" />
                        <ellipse cx="0" cy="4" rx="8" ry="3.5" fill="none" stroke="#fef08a" strokeWidth="2" />
                      </g>
                    </g>
                  ))}
                </g>
              );
            }

            if (fx.kind === 'powder_cross') {
              const crossTiles = getAoeTiles(fx.to, 'cross3');
              return (
                <g key={fx.id}>
                  {/* First pass: fiery blast wave spreading outward along the 3-tile cross */}
                  {crossTiles.map((tp, idx) => {
                    const s = isoToScreen(tp.x, tp.y);
                    const dist = manhattan(fx.to, tp);
                    const fireDelay = `${dist * 70}ms`;
                    const smokeDelay = `${dist * 70 + 340}ms`;
                    return (
                      <g key={`pc-${idx}`} transform={`translate(${s.sx}, ${s.sy})`}>
                        {/* Spreading fire wave */}
                        <g className="animate-cross-fire" style={{ animationDelay: fireDelay }}>
                          <polygon
                            points="0,-16 32,0 0,16 -32,0"
                            fill="#dc2626"
                            fillOpacity="0.65"
                            stroke="#fde047"
                            strokeWidth="2"
                          />
                          <path
                            d="M-12,6 C-16,-8 -6,-18 -2,-28 C3,-16 10,-10 8,6 Z"
                            fill="#f97316"
                          />
                          <path
                            d="M-5,5 C-7,-4 0,-12 3,-18 C8,-10 9,-2 5,5 Z"
                            fill="#fef08a"
                          />
                        </g>
                        {/* Billowing black gunpowder smoke rising right after the fire */}
                        <g className="animate-powder-smoke" style={{ animationDelay: smokeDelay }}>
                          <circle cx="-10" cy="-6" r="13" fill="#18181b" opacity="0.82" />
                          <circle cx="9" cy="-9" r="11" fill="#27272a" opacity="0.78" />
                          <circle cx="0" cy="-16" r="14" fill="#09090b" opacity="0.76" />
                          <circle cx="3" cy="-5" r="9" fill="#3f3f46" opacity="0.65" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'spartan_guard') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy})`}>
                  {/* Forceful radial release shockwaves pushing outward on the floor */}
                  <ellipse cx="0" cy="2" rx="44" ry="22" fill="none" stroke="#f59e0b" strokeWidth="4.2" className="animate-spartan-release" />
                  <ellipse cx="0" cy="2" rx="34" ry="17" fill="none" stroke="#dc2626" strokeWidth="3.4" className="animate-spartan-release" style={{ animationDelay: '90ms' }} />
                  <ellipse cx="0" cy="2" rx="26" ry="13" fill="none" stroke="#fef08a" strokeWidth="2.4" className="animate-spartan-release" style={{ animationDelay: '180ms' }} />

                  {/* Cardinal push chevron bursts */}
                  {[
                    { dx: 48, dy: -16, rot: -26 },
                    { dx: -48, dy: -16, rot: 206 },
                    { dx: 48, dy: 20, rot: 26 },
                    { dx: -48, dy: 20, rot: 154 },
                  ].map((arr, idx) => (
                    <g key={`sg-a-${idx}`} transform={`translate(${arr.dx}, ${arr.dy}) rotate(${arr.rot})`}>
                      <path
                        d="M-12,-9 L4,0 L-12,9"
                        fill="none"
                        stroke="#fef08a"
                        strokeWidth="3.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="animate-ring-expand"
                      />
                    </g>
                  ))}

                  {/* Spartan warcry aura + Corinthian helmet emblem rising overhead */}
                  <g transform="translate(0, -96)">
                    <g className="animate-spartan-aura">
                      {/* Radiant crimson-gold battle aura halo */}
                      <circle cx="0" cy="0" r="32" fill="#f59e0b" opacity="0.28" />
                      <circle cx="0" cy="0" r="24" fill="#dc2626" opacity="0.26" />
                      {/* Corinthian helmet crest silhouette */}
                      <path
                        d="M-15,-14 C-14,-29 10,-32 18,-18 L12,-10 C6,-18 -6,-18 -11,-10 Z"
                        fill="#dc2626"
                        stroke="#450a0a"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M-12,-6 C-12,-16 12,-16 12,-6 L12,11 L5,15 L3,3 L-3,3 L-5,15 L-12,11 Z"
                        fill="#f59e0b"
                        stroke="#451a03"
                        strokeWidth="2.1"
                        strokeLinejoin="round"
                      />
                      <polygon points="-7,-3 -2,-1 -3,2 -8,0" fill="#1c0905" />
                      <polygon points="7,-3 2,-1 3,2 8,0" fill="#1c0905" />
                      {/* Warcry sound arcs */}
                      <path d="M-24,-6 Q-31,0 -24,6" fill="none" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
                      <path d="M24,-6 Q31,0 24,6" fill="none" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
                      <text
                        x="0"
                        y="-32"
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="900"
                        fill="#fef08a"
                        stroke="#7f1d1d"
                        strokeWidth="3.6"
                        paintOrder="stroke"
                      >
                        ¡ESPARTA!
                      </text>
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'spartan_spear_drag') {
              const pEnd = fx.via && fx.via.length > 0 ? isoToScreen(fx.via[0].x, fx.via[0].y) : pTo;
              const sx1 = pFrom.sx;
              const sy1 = pFrom.sy - 26;
              const sx2 = pEnd.sx;
              const sy2 = pEnd.sy - 26;
              const dx = sx2 - sx1;
              const dy = sy2 - sy1;
              const dist = Math.max(48, Math.hypot(dx, dy));
              const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
              return (
                <g key={fx.id}>
                  {/* Glowing golden chain/rope dragging target back to Leonidas */}
                  <line
                    x1={pTo.sx}
                    y1={pTo.sy - 24}
                    x2={sx1}
                    y2={sy1}
                    stroke="#f59e0b"
                    strokeWidth="4.6"
                    strokeDasharray="10 6"
                    strokeLinecap="round"
                    className="animate-dash-arc"
                  />
                  <line
                    x1={pTo.sx}
                    y1={pTo.sy - 24}
                    x2={sx1}
                    y2={sy1}
                    stroke="#fef08a"
                    strokeWidth="2"
                    strokeDasharray="10 6"
                    strokeLinecap="round"
                    className="animate-dash-arc"
                  />
                  {/* Giant Spartan spear streaking to the very end of the spell line */}
                  <g transform={`translate(${sx1}, ${sy1}) rotate(${angleDeg})`}>
                    <g className="animate-spartan-spear">
                      <line x1="0" y1="0" x2={dist} y2="0" stroke="#7c2d12" strokeWidth="9" strokeLinecap="round" opacity="0.55" />
                      <line x1="0" y1="0" x2={dist - 12} y2="0" stroke="#b45309" strokeWidth="5.4" strokeLinecap="round" />
                      <line x1="0" y1="-1" x2={dist - 14} y2="-1" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
                      {/* Giant bronze spearhead */}
                      <polygon
                        points={`${dist + 18},0 ${dist - 18},-11 ${dist - 10},0 ${dist - 18},11`}
                        fill="#fef08a"
                        stroke="#7c2d12"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      {/* Crimson tassel */}
                      <path
                        d={`M${dist - 20},0 L${dist - 36},-10 L${dist - 30},0 L${dist - 36},10 Z`}
                        fill="#dc2626"
                        stroke="#450a0a"
                        strokeWidth="1.2"
                      />
                    </g>
                  </g>
                  {/* Impact bursts at target & far end of line */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 22})`}>
                    <circle cx="0" cy="0" r="24" fill="none" stroke="#f59e0b" strokeWidth="3.2" className="animate-ring-expand" />
                  </g>
                  <g transform={`translate(${pEnd.sx}, ${pEnd.sy - 20})`}>
                    <circle cx="0" cy="0" r="28" fill="none" stroke="#fef08a" strokeWidth="3.2" className="animate-ring-expand" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'spartan_wall_slam') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy})`}>
                  {/* Dust & stone ring when the spear slams the floor and raises the wall */}
                  <ellipse cx="0" cy="4" rx="34" ry="16" fill="none" stroke="#f59e0b" strokeWidth="4" className="animate-ring-expand" />
                  <ellipse cx="0" cy="4" rx="22" ry="10" fill="none" stroke="#fef08a" strokeWidth="2.6" className="animate-ring-expand" />
                  {/* Vertical slamming spear hitting the tile */}
                  <g className="animate-spartan-wall-slam">
                    <line x1="0" y1="-82" x2="0" y2="2" stroke="#92400e" strokeWidth="6" strokeLinecap="round" />
                    <line x1="-1.5" y1="-80" x2="-1.5" y2="-4" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
                    <polygon points="0,10 -9,-12 0,-6 9,-12" fill="#fef08a" stroke="#7c2d12" strokeWidth="1.8" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'spartan_fire_charge') {
              const sx1 = pFrom.sx;
              const sy1 = pFrom.sy - 22;
              const sx2 = pTo.sx;
              const sy2 = pTo.sy - 22;
              const dx = sx2 - sx1;
              const dy = sy2 - sy1;
              const dist = Math.max(44, Math.hypot(dx, dy));
              const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
              return (
                <g key={fx.id}>
                  <g transform={`translate(${sx1}, ${sy1}) rotate(${angleDeg})`}>
                    <g className="animate-spartan-fire-rush">
                      {/* Outer blazing crimson fire envelope */}
                      <path
                        d={`M-10,-16 L${dist * 0.45},-28 Q${dist + 18},0 ${dist * 0.45},28 L-10,16 Q-20,0 -10,-16 Z`}
                        fill="#dc2626"
                        opacity="0.72"
                      />
                      {/* Mid orange flame wake */}
                      <path
                        d={`M0,-12 L${dist * 0.55},-20 L${dist + 8},0 L${dist * 0.55},20 L0,12 Z`}
                        fill="#f97316"
                        opacity="0.88"
                      />
                      {/* Hot white-gold charging trail */}
                      <path
                        d={`M4,-6 L${dist * 0.72},-10 L${dist + 2},0 L${dist * 0.72},10 L4,6 Z`}
                        fill="#fef08a"
                        opacity="0.92"
                      />
                      {/* Bronze Spartan round shield hurtling forward at front */}
                      <g transform={`translate(${dist - 6}, 0)`}>
                        <ellipse cx="0" cy="0" rx="11" ry="18" fill="#d9a13c" stroke="#7c2d12" strokeWidth="2.4" />
                        <path d="M-3,6 L1,-7 L5,6" fill="none" stroke="#991b1b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </g>
                    </g>
                  </g>
                  {/* Explosive fiery shield impact at the end of the charge */}
                  <g transform={`translate(${sx2}, ${sy2})`}>
                    <circle cx="0" cy="0" r="28" fill="none" stroke="#f97316" strokeWidth="4" className="animate-ring-expand" />
                    <circle cx="0" cy="0" r="18" fill="none" stroke="#fef08a" strokeWidth="2.6" className="animate-ring-expand" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'spartan_thrust') {
              const sx1 = pFrom.sx;
              const sy1 = pFrom.sy - 24;
              const sx2 = pTo.sx;
              const sy2 = pTo.sy - 24;
              const dx = sx2 - sx1;
              const dy = sy2 - sy1;
              const dist = Math.max(40, Math.hypot(dx, dy));
              const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
              return (
                <g key={fx.id}>
                  <g transform={`translate(${sx1}, ${sy1}) rotate(${angleDeg})`}>
                    <g className="animate-spartan-thrust">
                      {/* Speed wind streak behind the thrust */}
                      <line x1="-14" y1="-6" x2={dist * 0.8} y2="-3" stroke="#fed7aa" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
                      <line x1="-14" y1="6" x2={dist * 0.8} y2="3" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
                      {/* Hoplite bronze spear shaft */}
                      <line x1="-8" y1="0" x2={dist} y2="0" stroke="#92400e" strokeWidth="6" strokeLinecap="round" />
                      <line x1="-6" y1="-1" x2={dist - 6} y2="-1" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
                      {/* Piercing diamond spearhead */}
                      <polygon
                        points={`${dist + 16},0 ${dist - 14},-8.5 ${dist - 6},0 ${dist - 14},8.5`}
                        fill="#ffffff"
                        stroke="#dc2626"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </g>
                  </g>
                  <g transform={`translate(${sx2}, ${sy2})`}>
                    <circle cx="0" cy="0" r="22" fill="none" stroke="#fef08a" strokeWidth="3.2" className="animate-ring-expand" />
                    <polygon
                      points="0,-16 3,-4 16,0 3,4 0,16 -3,4 -16,0 -3,-4"
                      fill="#fef08a"
                      stroke="#dc2626"
                      strokeWidth="1.4"
                      className="animate-projectile-pop"
                    />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'spartan_leap_crack') {
              const midX = (pFrom.sx + pTo.sx) / 2;
              const midY = Math.min(pFrom.sy, pTo.sy) - 96;
              return (
                <g key={fx.id}>
                  {/* Heroic leaping arc trail */}
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 20} Q${midX},${midY} ${pTo.sx},${pTo.sy - 16}`}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="6"
                    strokeLinecap="round"
                    className="animate-spartan-leap-arc"
                  />
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 20} Q${midX},${midY} ${pTo.sx},${pTo.sy - 16}`}
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    className="animate-spartan-leap-arc"
                  />

                  {/* Deep ground crack fissure left on landing tile */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy + 2})`}>
                    <ellipse cx="0" cy="0" rx="40" ry="19" fill="none" stroke="#f59e0b" strokeWidth="3.6" className="animate-spartan-release" />
                    <g className="animate-spartan-crack">
                      <ellipse cx="0" cy="0" rx="22" ry="10.5" fill="#1c120d" opacity="0.58" />
                      <polyline points="-34,-5 -18,-2 -9,-6 0,0 13,4 28,2 38,6" fill="none" stroke="#0c0704" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                      <polyline points="-24,10 -10,5 0,0 11,-5 22,-11" fill="none" stroke="#0c0704" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      <polyline points="-18,-2 -12,-12 -6,-16" fill="none" stroke="#0c0704" strokeWidth="2.2" strokeLinecap="round" />
                      <polyline points="13,4 16,13 24,16" fill="none" stroke="#0c0704" strokeWidth="2.2" strokeLinecap="round" />
                      <polyline points="-34,-5 -18,-2 -9,-6 0,0 13,4 28,2" fill="none" stroke="#f59e0b" strokeWidth="1.2" opacity="0.7" strokeLinecap="round" />
                      <polyline points="-24,10 -10,5 0,0 11,-5 22,-11" fill="none" stroke="#fde047" strokeWidth="1" opacity="0.65" strokeLinecap="round" />
                    </g>
                  </g>

                  {/* Iconic 300-style triple warcry: ¡AU! ¡AU! ¡AU! */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 88})`}>
                    <g className="animate-spartan-auu" style={{ animationDelay: '0ms' }}>
                      <text
                        x="-36"
                        y="2"
                        textAnchor="middle"
                        fontSize="16"
                        fontWeight="900"
                        fill="#fef08a"
                        stroke="#7f1d1d"
                        strokeWidth="4.2"
                        paintOrder="stroke"
                      >
                        ¡AU!
                      </text>
                    </g>
                    <g className="animate-spartan-auu" style={{ animationDelay: '300ms' }}>
                      <text
                        x="0"
                        y="-16"
                        textAnchor="middle"
                        fontSize="19"
                        fontWeight="900"
                        fill="#facc15"
                        stroke="#7f1d1d"
                        strokeWidth="4.6"
                        paintOrder="stroke"
                      >
                        ¡AU!
                      </text>
                    </g>
                    <g className="animate-spartan-auu" style={{ animationDelay: '600ms' }}>
                      <text
                        x="38"
                        y="0"
                        textAnchor="middle"
                        fontSize="21"
                        fontWeight="900"
                        fill="#fb923c"
                        stroke="#450a0a"
                        strokeWidth="4.8"
                        paintOrder="stroke"
                      >
                        ¡AU!
                      </text>
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'rogue_burrow_swap') {
              const steps = [0.0, 0.2, 0.4, 0.6, 0.8, 1.0];
              return (
                <g key={fx.id}>
                  {/* Cracked earthen tunnel line beneath the ground */}
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy + 2}
                    x2={pTo.sx}
                    y2={pTo.sy + 2}
                    stroke="#3e2723"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray="10 8"
                    opacity="0.72"
                    className="animate-dash-arc"
                  />
                  {/* Sequential mole-tunnel dirt mounds racing underground */}
                  {steps.map((t, idx) => {
                    const mx = pFrom.sx + (pTo.sx - pFrom.sx) * t;
                    const my = pFrom.sy + (pTo.sy - pFrom.sy) * t + 3;
                    return (
                      <g key={`rbm-${idx}`} transform={`translate(${mx}, ${my})`}>
                        <g className="animate-rogue-mound" style={{ animationDelay: `${idx * 65}ms` }}>
                          <ellipse cx="0" cy="0" rx="15" ry="7" fill="#5d4037" stroke="#271711" strokeWidth="1.6" />
                          <ellipse cx="0" cy="-3" rx="9" ry="5" fill="#8d6e63" />
                        </g>
                      </g>
                    );
                  })}
                  {/* Erupting dirt clods at BOTH endpoints as hero & bomb pop up */}
                  {[pFrom, pTo].map((pt, ei) => (
                    <g key={`rbe-${ei}`} transform={`translate(${pt.sx}, ${pt.sy + 2})`}>
                      <ellipse cx="0" cy="0" rx="30" ry="14" fill="none" stroke="#a16207" strokeWidth="3.2" className="animate-ring-expand" />
                      {[
                        { dx: '-22px', r: 5, d: '0ms' },
                        { dx: '-10px', r: 6.5, d: '55ms' },
                        { dx: '4px', r: 5.5, d: '30ms' },
                        { dx: '18px', r: 6, d: '85ms' },
                        { dx: '26px', r: 4.5, d: '110ms' },
                      ].map((cl, ci) => (
                        <circle
                          key={`cl-${ci}`}
                          cx="0"
                          cy="0"
                          r={cl.r}
                          fill={ci % 2 === 0 ? '#6d4c41' : '#a1887f'}
                          stroke="#271711"
                          strokeWidth="1.4"
                          className="animate-rogue-dirt"
                          style={{ '--dx': cl.dx, animationDelay: `${ei * 220 + parseInt(cl.d, 10)}ms` } as React.CSSProperties}
                        />
                      ))}
                    </g>
                  ))}
                </g>
              );
            }

            if (fx.kind === 'rogue_giant_kick') {
              const kickDir = pTo.sx >= pFrom.sx ? 1 : -1;
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 8})`}>
                  {/* Big outward radial knockback shockwave pushing everyone away */}
                  <ellipse cx="0" cy="10" rx="48" ry="24" fill="none" stroke="#fde047" strokeWidth="4.2" className="animate-spartan-release" />
                  <ellipse cx="0" cy="10" rx="36" ry="18" fill="none" stroke="#f97316" strokeWidth="3.4" className="animate-spartan-release" style={{ animationDelay: '75ms' }} />

                  {/* 4-direction push arrows */}
                  {[
                    { dx: 52, dy: -12, rot: -26 },
                    { dx: -52, dy: -12, rot: 206 },
                    { dx: 52, dy: 24, rot: 26 },
                    { dx: -52, dy: 24, rot: 154 },
                  ].map((arr, idx) => (
                    <g key={`rk-a-${idx}`} transform={`translate(${arr.dx}, ${arr.dy}) rotate(${arr.rot})`}>
                      <path
                        d="M-12,-9 L4,0 L-12,9"
                        fill="none"
                        stroke="#fef08a"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="animate-ring-expand"
                      />
                    </g>
                  ))}

                  {/* Giant cel-shaded kicking boot bursting in with motion lines */}
                  <g transform={`scale(${kickDir}, 1)`}>
                    <g className="animate-rogue-kick">
                      {/* Speed lines */}
                      <line x1="-58" y1="-20" x2="-16" y2="-10" stroke="#fef08a" strokeWidth="3.4" strokeLinecap="round" />
                      <line x1="-64" y1="-4" x2="-22" y2="-2" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
                      <line x1="-52" y1="12" x2="-16" y2="6" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
                      {/* Giant boot leg + cuff */}
                      <path
                        d="M-34,-28 L-12,-28 L-4,2 L26,-2 C34,-2 38,8 32,14 L-12,18 C-18,18 -24,10 -26,2 Z"
                        fill="#3b261d"
                        stroke="#140f0c"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                      {/* Steel-toe brass cap & heavy sole */}
                      <path d="M16,-1 L26,-2 C34,-2 38,8 32,14 L18,15 Z" fill="#94a3b8" stroke="#140f0c" strokeWidth="2.2" />
                      <path d="M-18,16 L32,14 L32,19 L-18,22 Z" fill="#d9a13c" stroke="#140f0c" strokeWidth="2" />
                      {/* Boot strap */}
                      <line x1="-18" y1="-8" x2="-3" y2="-8" stroke="#d9a13c" strokeWidth="4" strokeLinecap="round" />
                      {/* Impact starburst right at the toe */}
                      <polygon
                        points="36,-22 40,-6 54,-8 42,2 52,14 38,8 34,24 30,8 18,14 26,2"
                        fill="#fef08a"
                        stroke="#ea580c"
                        strokeWidth="1.6"
                      />
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'rogue_detonator') {
              const bx = pFrom.sx + (pTo.sx >= pFrom.sx ? -32 : 32);
              const by = pFrom.sy - 4;
              return (
                <g key={fx.id}>
                  {/* Sparking electrical detonator wire connecting plunger box to bomb */}
                  <path
                    d={`M${bx},${by - 12} Q${(bx + pTo.sx) / 2},${Math.max(by, pTo.sy) + 22} ${pTo.sx},${pTo.sy - 6}`}
                    fill="none"
                    stroke="#1c1917"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M${bx},${by - 12} Q${(bx + pTo.sx) / 2},${Math.max(by, pTo.sy) + 22} ${pTo.sx},${pTo.sy - 6}`}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth="2.4"
                    strokeDasharray="10 12"
                    strokeLinecap="round"
                    className="animate-dash-arc"
                  />

                  {/* Cartoon TNT Plunger Detonator Box */}
                  <g transform={`translate(${bx}, ${by})`}>
                    <g className="animate-rogue-box">
                      {/* Animated plunging T-handle slamming DOWN */}
                      <g className="animate-rogue-plunger">
                        <rect x="-3" y="-32" width="6" height="24" fill="#cbd5e1" stroke="#181210" strokeWidth="1.8" />
                        <rect x="-15" y="-38" width="30" height="7" rx="3" fill="#f59e0b" stroke="#181210" strokeWidth="2" />
                      </g>
                      {/* Red wooden TNT detonator box */}
                      <rect x="-16" y="-22" width="32" height="24" rx="3" fill="#b91c1c" stroke="#181210" strokeWidth="2.6" />
                      <rect x="-16" y="-22" width="32" height="6" rx="2" fill="#dc2626" stroke="#181210" strokeWidth="2" />
                      <rect x="-11" y="-13" width="22" height="11" rx="2" fill="#fef3c7" stroke="#181210" strokeWidth="1.4" />
                      <text x="0" y="-4.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#991b1b">
                        TNT
                      </text>
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'comic_kboom') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 26})`}>
                  {/* Billowing black comic smoke ring */}
                  <circle cx="-26" cy="12" r="18" fill="#18181b" opacity="0.72" className="animate-powder-smoke" />
                  <circle cx="28" cy="10" r="17" fill="#27272a" opacity="0.72" className="animate-powder-smoke" />
                  <circle cx="0" cy="-24" r="20" fill="#09090b" opacity="0.65" className="animate-powder-smoke" />
                  {/* Jagged comic-book explosion starburst bubble */}
                  <g className="animate-comic-kboom">
                    <polygon
                      points="0,-54 14,-30 42,-44 30,-16 64,-8 36,8 52,36 22,26 12,56 -6,28 -36,46 -26,16 -62,12 -32,-8 -46,-38 -16,-24"
                      fill="#dc2626"
                      stroke="#140f0c"
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                    />
                    <polygon
                      points="0,-41 11,-21 31,-32 22,-11 47,-5 27,7 39,27 16,19 9,41 -5,21 -27,34 -19,11 -45,9 -23,-6 -34,-28 -11,-17"
                      fill="#f97316"
                      stroke="#450a0a"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <polygon
                      points="0,-28 8,-14 22,-20 15,-7 31,-3 18,5 24,18 10,13 5,27 -4,14 -18,22 -12,8 -30,6 -15,-4 -22,-18 -8,-11"
                      fill="#fef08a"
                    />
                    <text
                      x="0"
                      y="7"
                      textAnchor="middle"
                      fontSize="22"
                      fontWeight="900"
                      fontStyle="italic"
                      fill="#fef08a"
                      stroke="#140f0c"
                      strokeWidth="5.5"
                      paintOrder="stroke"
                      transform="rotate(-7)"
                    >
                      KBOOM!
                    </text>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'beast_triple_claw') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 26})`}>
                  <circle cx="0" cy="0" r="28" fill="none" stroke="#ef4444" strokeWidth="3.2" className="animate-ring-expand" />
                  {/* Three parallel jagged diagonal claw slash gashes */}
                  {[
                    { ox: -16, oy: -8, d: '0ms' },
                    { ox: 0, oy: 0, d: '70ms' },
                    { ox: 16, oy: 8, d: '140ms' },
                  ].map((cl, idx) => (
                    <g key={`bc-${idx}`} transform={`translate(${cl.ox}, ${cl.oy})`}>
                      <path
                        d="M-22,-28 Q2,-4 18,30"
                        fill="none"
                        stroke="#7f1d1d"
                        strokeWidth="10"
                        strokeLinecap="round"
                        opacity="0.72"
                        className="animate-beast-claw"
                        style={{ animationDelay: cl.d }}
                      />
                      <path
                        d="M-22,-28 Q2,-4 18,30"
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth="5.4"
                        strokeLinecap="round"
                        className="animate-beast-claw"
                        style={{ animationDelay: cl.d }}
                      />
                      <path
                        d="M-21,-27 Q2,-4 17,29"
                        fill="none"
                        stroke="#fef08a"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        className="animate-beast-claw"
                        style={{ animationDelay: cl.d }}
                      />
                    </g>
                  ))}
                </g>
              );
            }

            if (fx.kind === 'beast_fang_strike') {
              const dir = pTo.sx >= pFrom.sx ? 1 : -1;
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 24})`}>
                  <circle cx="0" cy="0" r="28" fill="none" stroke="#f59e0b" strokeWidth="3.8" className="animate-ring-expand" />
                  <circle cx="0" cy="0" r="18" fill="none" stroke="#fef08a" strokeWidth="2.6" className="animate-ring-expand" />
                  <g transform={`scale(${dir}, 1)`}>
                    <g className="animate-beast-fang">
                      {/* Heavy bone-fang impact strike */}
                      <path
                        d="M-28,-16 L18,-2 L-6,4 L26,18 L-16,12 Z"
                        fill="#f5f0e1"
                        stroke="#451a03"
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points="16,-22 20,-4 36,-4 22,4 28,22 14,10 0,20 8,4 -6,-4 12,-4"
                        fill="#fde047"
                        stroke="#b45309"
                        strokeWidth="1.4"
                      />
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'beast_wolf_aura') {
              return (
                <g key={fx.id}>
                  {/* Howl pulse line from Torin to the Perro Bestia */}
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 28}
                    x2={pTo.sx}
                    y2={pTo.sy - 24}
                    stroke="#f97316"
                    strokeWidth="4"
                    strokeDasharray="10 8"
                    opacity="0.78"
                    className="animate-dash-arc"
                  />
                  {/* Fiery aura rings beneath the buffed beast */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy})`}>
                    <ellipse cx="0" cy="2" rx="34" ry="16" fill="none" stroke="#f97316" strokeWidth="3.8" className="animate-spartan-release" />
                    <ellipse cx="0" cy="2" rx="26" ry="12" fill="none" stroke="#fde047" strokeWidth="2.6" className="animate-ring-expand" />
                  </g>
                  {/* Towering werewolf spirit aura rising above the beast */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 96})`}>
                    <g className="animate-spartan-aura">
                      {/* Full moon crimson-amber halo */}
                      <circle cx="0" cy="0" r="34" fill="#ea580c" opacity="0.28" />
                      <circle cx="0" cy="0" r="24" fill="#fde047" opacity="0.22" />
                      {/* Fierce werewolf head silhouette */}
                      <path
                        d="M-20,6 L-24,-14 L-10,-8 L-6,-28 L0,-16 L6,-28 L10,-8 L24,-14 L20,6 C16,18 6,22 0,20 C-6,22 -16,18 -20,6 Z"
                        fill="#7c2d12"
                        stroke="#fef08a"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      {/* Glowing yellow feral werewolf eyes */}
                      <polygon points="-11,-3 -3,0 -10,3" fill="#fef08a" />
                      <polygon points="11,-3 3,0 10,3" fill="#fef08a" />
                      {/* Snarling fang grin */}
                      <path d="M-10,10 Q0,6 10,10 L7,16 Q0,13 -7,16 Z" fill="#1c0905" />
                      <polygon points="-6,10 -4,14 -2,10" fill="#fef9c3" />
                      <polygon points="6,10 4,14 2,10" fill="#fef9c3" />
                      <text
                        x="0"
                        y="-34"
                        textAnchor="middle"
                        fontSize="11.5"
                        fontWeight="900"
                        fill="#fef08a"
                        stroke="#7c2d12"
                        strokeWidth="3.5"
                        paintOrder="stroke"
                      >
                        ¡FURIA!
                      </text>
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'beast_fusion_bond') {
              const midX = (pFrom.sx + pTo.sx) / 2;
              const midY = (pFrom.sy + pTo.sy) / 2 - 36;
              return (
                <g key={fx.id}>
                  {/* Mystical golden-crimson spirit bond double helix linking hound -> Torin */}
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 20} Q${midX},${midY - 26} ${pTo.sx},${pTo.sy - 28}`}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="7"
                    strokeLinecap="round"
                    opacity="0.72"
                    className="animate-beast-bond"
                  />
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 20} Q${midX},${midY + 22} ${pTo.sx},${pTo.sy - 28}`}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth="5"
                    strokeLinecap="round"
                    className="animate-beast-bond"
                  />
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 20} Q${midX},${midY} ${pTo.sx},${pTo.sy - 28}`}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    className="animate-beast-bond"
                  />
                  {/* Soul-bond rune rings at both ends */}
                  <g transform={`translate(${pFrom.sx}, ${pFrom.sy - 16})`}>
                    <ellipse cx="0" cy="0" rx="32" ry="15" fill="none" stroke="#f97316" strokeWidth="3.6" className="animate-ring-expand" />
                    <ellipse cx="0" cy="0" rx="18" ry="9" fill="none" stroke="#fef08a" strokeWidth="2.6" className="animate-ring-expand" />
                  </g>
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 26})`}>
                    <circle cx="0" cy="0" r="38" fill="none" stroke="#ef4444" strokeWidth="4.2" className="animate-spartan-release" />
                    <circle cx="0" cy="0" r="24" fill="none" stroke="#fde047" strokeWidth="3" className="animate-ring-expand" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'beast_big_bite') {
              return (
                <g key={fx.id}>
                  {/* Optional lunge streak when the Perro Bestia leaps in to assist */}
                  {(pFrom.sx !== pTo.sx || pFrom.sy !== pTo.sy) && (
                    <line
                      x1={pFrom.sx}
                      y1={pFrom.sy - 18}
                      x2={pTo.sx}
                      y2={pTo.sy - 22}
                      stroke="#f97316"
                      strokeWidth="5"
                      strokeDasharray="10 8"
                      opacity="0.72"
                      className="animate-dash-arc"
                    />
                  )}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 24})`}>
                    <circle cx="0" cy="0" r="34" fill="none" stroke="#dc2626" strokeWidth="4" className="animate-ring-expand" />
                    <circle cx="0" cy="0" r="22" fill="none" stroke="#fde047" strokeWidth="2.8" className="animate-ring-expand" />
                    {/* Upper jaw with huge curved ivory fangs */}
                    <g className="animate-beast-jaw-top">
                      <path
                        d="M-34,-8 Q0,-30 34,-8 L26,-2 Q0,-14 -26,-2 Z"
                        fill="#7f1d1d"
                        stroke="#140f0c"
                        strokeWidth="2.4"
                      />
                      <polygon points="-24,-6 -18,16 -12,-5" fill="#fef9c3" stroke="#140f0c" strokeWidth="1.8" />
                      <polygon points="-8,-9 -4,8 0,-9" fill="#fef9c3" stroke="#140f0c" strokeWidth="1.6" />
                      <polygon points="0,-9 4,8 8,-9" fill="#fef9c3" stroke="#140f0c" strokeWidth="1.6" />
                      <polygon points="12,-5 18,16 24,-6" fill="#fef9c3" stroke="#140f0c" strokeWidth="1.8" />
                    </g>
                    {/* Lower jaw with sharp upward fangs */}
                    <g className="animate-beast-jaw-bottom">
                      <path
                        d="M-32,10 Q0,28 32,10 L24,4 Q0,14 -24,4 Z"
                        fill="#7f1d1d"
                        stroke="#140f0c"
                        strokeWidth="2.4"
                      />
                      <polygon points="-20,7 -15,-12 -10,6" fill="#fef9c3" stroke="#140f0c" strokeWidth="1.8" />
                      <polygon points="-5,8 -2,-6 2,8" fill="#fef9c3" stroke="#140f0c" strokeWidth="1.5" />
                      <polygon points="10,6 15,-12 20,7" fill="#fef9c3" stroke="#140f0c" strokeWidth="1.8" />
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'beast_roar_leap') {
              const midX = (pFrom.sx + pTo.sx) / 2;
              const midY = Math.min(pFrom.sy, pTo.sy) - 102;
              return (
                <g key={fx.id}>
                  {/* Screaming primal roar burst at origin before jumping */}
                  <g transform={`translate(${pFrom.sx}, ${pFrom.sy - 88})`}>
                    <g className="animate-beast-roar">
                      <path d="M-26,-6 Q-36,0 -26,6" fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" />
                      <path d="M26,-6 Q36,0 26,6" fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" />
                      <text
                        x="0"
                        y="2"
                        textAnchor="middle"
                        fontSize="16"
                        fontWeight="900"
                        fontStyle="italic"
                        fill="#fde047"
                        stroke="#7c2d12"
                        strokeWidth="4.4"
                        paintOrder="stroke"
                      >
                        ¡GRAAAAR!
                      </text>
                    </g>
                  </g>

                  {/* Feral parabolic leap trail */}
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 20} Q${midX},${midY} ${pTo.sx},${pTo.sy - 12}`}
                    fill="none"
                    stroke="#ea580c"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    className="animate-spartan-leap-arc"
                  />
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 20} Q${midX},${midY} ${pTo.sx},${pTo.sy - 12}`}
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    className="animate-spartan-leap-arc"
                  />

                  {/* Four-legged landing impact crater + 4-way knockback shockwave */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy + 2})`}>
                    <ellipse cx="0" cy="0" rx="48" ry="23" fill="none" stroke="#ea580c" strokeWidth="4.2" className="animate-spartan-release" />
                    <ellipse cx="0" cy="0" rx="34" ry="16" fill="none" stroke="#fde047" strokeWidth="3.2" className="animate-spartan-release" style={{ animationDelay: '90ms' }} />
                    <g className="animate-spartan-crack">
                      <ellipse cx="0" cy="0" rx="26" ry="12" fill="#1c120d" opacity="0.52" />
                      <polyline points="-34,-4 -16,-2 0,0 14,5 32,2" fill="none" stroke="#0c0704" strokeWidth="3.2" strokeLinecap="round" />
                      <polyline points="-22,11 -8,5 0,0 10,-6 24,-10" fill="none" stroke="#0c0704" strokeWidth="2.8" strokeLinecap="round" />
                    </g>
                    {/* Feral crouched 4-paw werewolf landing silhouette */}
                    <g transform="translate(0, -14)" className="animate-beast-roar">
                      <path
                        d="M-24,8 L-20,-4 L-10,-12 L6,-12 L18,-4 L26,8 L18,12 L14,2 L6,4 L0,12 L-8,12 L-12,2 L-18,12 Z"
                        fill="#7c2d12"
                        stroke="#fef08a"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <circle cx="14" cy="-6" r="2.2" fill="#fef08a" />
                    </g>
                    {/* Four-direction shove arrows */}
                    {[
                      { dx: 52, dy: -16, rot: -26 },
                      { dx: -52, dy: -16, rot: 206 },
                      { dx: 52, dy: 20, rot: 26 },
                      { dx: -52, dy: 20, rot: 154 },
                    ].map((arr, idx) => (
                      <g key={`br-a-${idx}`} transform={`translate(${arr.dx}, ${arr.dy}) rotate(${arr.rot})`}>
                        <path
                          d="M-12,-9 L4,0 L-12,9"
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="3.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="animate-ring-expand"
                        />
                      </g>
                    ))}
                  </g>
                </g>
              );
            }

            if (fx.kind === 'breath') {
              const mouthDir = pTo.sx >= pFrom.sx ? 1 : -1;
              const mx = pFrom.sx + mouthDir * 24;
              const my = pFrom.sy - 50;
              const tx = pTo.sx;
              const ty = pTo.sy - 20;
              const dx = tx - mx;
              const dy = ty - my;
              const dist = Math.max(40, Math.hypot(dx, dy));
              const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
              const isFireBreath = fx.element === 'fire';
              const outerCol = isFireBreath ? '#dc2626' : lineColor;
              const midCol = isFireBreath ? '#f97316' : lineColor;
              const coreCol = isFireBreath ? '#fef08a' : accentColor;
              const hotCol = isFireBreath ? '#fffbeb' : '#ffffff';

              return (
                <g key={fx.id}>
                  {/* Directional roaring flame cone streaming straight from dragon jaws to target */}
                  <g transform={`translate(${mx}, ${my}) rotate(${angleDeg})`}>
                    <g className="animate-fire-cone">
                      {/* Outer blazing crimson flame cone */}
                      <path
                        d={`M0,-5 Q${dist * 0.35},-22 ${dist},-30 Q${dist + 18},0 ${dist},30 Q${dist * 0.35},22 0,5 Z`}
                        fill={outerCol}
                        opacity="0.72"
                      />
                      {/* Roaring orange mid-jet with jagged licking edges */}
                      <path
                        d={`M0,-3 L${dist * 0.28},-15 L${dist * 0.45},-11 L${dist * 0.68},-22 L${dist},-18 Q${dist + 12},0 ${dist},18 L${dist * 0.68},22 L${dist * 0.45},11 L${dist * 0.28},15 L0,3 Z`}
                        fill={midCol}
                        opacity="0.9"
                      />
                      {/* Incandescent white-yellow plasma core */}
                      <path
                        d={`M0,-2 Q${dist * 0.45},-8 ${dist * 0.96},-6 Q${dist + 6},0 ${dist * 0.96},6 Q${dist * 0.45},8 0,2 Z`}
                        fill={coreCol}
                        opacity="0.96"
                      />
                      {/* Blinding central spear at jaws */}
                      <ellipse cx={dist * 0.22} cy="0" rx={Math.min(34, dist * 0.24)} ry="4.5" fill={hotCol} opacity="0.92" />
                    </g>

                    {/* Rushing fireball billows along the cone */}
                    {[0.24, 0.46, 0.68, 0.88].map((t, idx) => (
                      <circle
                        key={`fb-${idx}`}
                        cx={dist * t}
                        cy={idx % 2 === 0 ? -4 : 5}
                        r={7 + idx * 3.5}
                        fill={idx % 2 === 0 ? midCol : coreCol}
                        opacity="0.82"
                        className="animate-ring-expand"
                        style={{ animationDelay: `${idx * 65}ms` }}
                      />
                    ))}
                  </g>

                  {/* Explosive fiery impact engulfing the target tile */}
                  <g transform={`translate(${tx}, ${ty})`}>
                    <ellipse cx="0" cy="14" rx="34" ry="14" fill="none" stroke={outerCol} strokeWidth="3.5" className="animate-ring-expand" />
                    <circle cx="0" cy="0" r="28" fill="none" stroke={midCol} strokeWidth="4" className="animate-ring-expand" />
                    <circle cx="0" cy="0" r="16" fill={coreCol} opacity="0.7" className="animate-ring-expand" />
                    {/* Rising animated flame tongues */}
                    <path
                      d="M-16,12 C-20,-4 -10,-16 -6,-28 C-2,-16 4,-12 0,12 Z"
                      fill={outerCol}
                      opacity="0.88"
                      className="animate-fire-tongue"
                    />
                    <path
                      d="M-4,12 C-6,-8 4,-22 8,-34 C14,-20 18,-8 12,12 Z"
                      fill={midCol}
                      opacity="0.92"
                      className="animate-fire-tongue"
                      style={{ animationDelay: '55ms' }}
                    />
                    <path
                      d="M-6,10 C-6,-4 2,-12 4,-20 C8,-12 10,-2 6,10 Z"
                      fill={coreCol}
                      opacity="0.94"
                      className="animate-fire-tongue"
                      style={{ animationDelay: '100ms' }}
                    />
                    {/* Flying glowing embers */}
                    {[
                      { ex: '-22px', ey: '-30px', d: '0ms' },
                      { ex: '24px', ey: '-26px', d: '40ms' },
                      { ex: '-12px', ey: '-40px', d: '80ms' },
                      { ex: '16px', ey: '-38px', d: '120ms' },
                      { ex: '0px', ey: '-44px', d: '60ms' },
                    ].map((em, i) => (
                      <circle
                        key={`em-${i}`}
                        cx={(i - 2) * 5}
                        cy="0"
                        r={i % 2 === 0 ? 3.2 : 2.3}
                        fill={i % 2 === 0 ? hotCol : coreCol}
                        className="animate-fire-ember"
                        style={
                          {
                            '--ex': em.ex,
                            '--ey': em.ey,
                            animationDelay: em.d,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </g>
                </g>
              );
            }

            if (fx.kind === 'beam') {
              const points = [fx.from, ...(fx.via ?? []), fx.to].map((p) => {
                const s = isoToScreen(p.x, p.y);
                return `${s.sx},${s.sy - 20}`;
              });
              return (
                <g key={fx.id}>
                  <g className="animate-projectile-pop">
                    <polyline
                      points={points.join(' ')}
                      fill="none"
                      stroke={lineColor}
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.58"
                    />
                    <polyline
                      points={points.join(' ')}
                      fill="none"
                      stroke={accentColor}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 20})`}>
                    <circle cx="0" cy="0" r="22" fill="none" stroke={lineColor} strokeWidth="3.2" className="animate-ring-expand" />
                    <circle cx="0" cy="0" r="12" fill="none" stroke={accentColor} strokeWidth="2" className="animate-ring-expand" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'slash') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 24})`}>
                  <g className="animate-slash-sweep">
                    <path
                      d="M-28,-12 Q0,10 28,-18"
                      fill="none"
                      stroke={lineColor}
                      strokeWidth="7"
                      strokeLinecap="round"
                      opacity="0.72"
                    />
                    <path
                      d="M-26,-10 Q0,8 26,-16"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M-18,12 Q4,-2 22,10"
                      fill="none"
                      stroke={accentColor}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity="0.85"
                    />
                  </g>
                  <circle cx="0" cy="0" r="18" fill="none" stroke={lineColor} strokeWidth="2.2" className="animate-ring-expand" />
                </g>
              );
            }

            if (fx.kind === 'quake') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 4})`}>
                  <ellipse cx="0" cy="0" rx="28" ry="13" fill="none" stroke="#d9f99d" strokeWidth="2.6" className="animate-ring-expand" />
                  <g className="animate-shard-rise">
                    <polygon points="-20,2 -14,-19 -8,2" fill="#84cc16" stroke="#2c3e0b" strokeWidth="1.6" strokeLinejoin="round" />
                    <polygon points="-7,4 0,-28 8,4" fill="#a3e635" stroke="#2c3e0b" strokeWidth="1.8" strokeLinejoin="round" />
                    <polygon points="8,2 15,-16 21,2" fill="#65a30d" stroke="#2c3e0b" strokeWidth="1.6" strokeLinejoin="round" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'cabbage_roll') {
              return (
                <g key={fx.id}>
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 18}
                    x2={pTo.sx}
                    y2={pTo.sy - 18}
                    stroke="#a3e635"
                    strokeWidth="12"
                    strokeLinecap="round"
                    opacity="0.34"
                    className="animate-ring-expand"
                  />
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 18}
                    x2={pTo.sx}
                    y2={pTo.sy - 18}
                    stroke="#ecfccb"
                    strokeWidth="3.2"
                    strokeDasharray="10 8"
                    strokeLinecap="round"
                    opacity="0.82"
                    className="animate-ring-expand"
                  />
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 14})`} className="animate-shard-rise">
                    <ellipse cx="-12" cy="-6" rx="7" ry="3.5" fill="#65a30d" stroke="#2c4420" strokeWidth="1.2" transform="rotate(-25 -12 -6)" />
                    <ellipse cx="14" cy="-10" rx="6.5" ry="3.2" fill="#a3e635" stroke="#2c4420" strokeWidth="1.2" transform="rotate(30 14 -10)" />
                    <ellipse cx="2" cy="-22" rx="6" ry="3" fill="#84cc16" stroke="#2c4420" strokeWidth="1.1" transform="rotate(-55 2 -22)" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'frost') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 10})`}>
                  <ellipse cx="0" cy="6" rx="26" ry="12" fill="none" stroke="#bae6fd" strokeWidth="2.4" className="animate-ring-expand" />
                  <g className="animate-shard-rise">
                    <polygon points="-16,2 -13,-16 -10,2 -13,7" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="1.4" />
                    <polygon points="-4,4 0,-26 4,4 0,9" fill="#e0f2fe" stroke="#0369a1" strokeWidth="1.6" />
                    <polygon points="10,2 14,-14 18,2 14,7" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.4" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'wind') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`}>
                  <g className="animate-slash-sweep">
                    <path
                      d="M-28,4 C-10,-16 12,-14 28,2"
                      fill="none"
                      stroke="#5eead4"
                      strokeWidth="3.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M-22,12 C-4,-6 14,-4 24,10"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </g>
                  <circle cx="0" cy="0" r="20" fill="none" stroke="#2dd4bf" strokeWidth="2.4" className="animate-ring-expand" />
                </g>
              );
            }

            if (fx.kind === 'portal_dash_trail') {
              const x1 = pFrom.sx;
              const y1 = pFrom.sy - 24;
              const x2 = pTo.sx;
              const y2 = pTo.sy - 24;
              const dx = x2 - x1;
              const dy = y2 - y1;
              const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
              const ghosts = [0.16, 0.36, 0.56, 0.78];
              return (
                <g key={fx.id}>
                  {/* Glowing celeste entry portal burst */}
                  <g transform={`translate(${x1}, ${y1})`}>
                    <ellipse cx="0" cy="0" rx="22" ry="30" fill="rgba(34,211,238,0.22)" stroke="#67e8f9" strokeWidth="3" className="animate-ring-expand" />
                    <ellipse cx="0" cy="0" rx="12" ry="18" fill="none" stroke="#e0f2fe" strokeWidth="2.2" className="animate-ring-expand" />
                  </g>
                  {/* Sweeping celeste dash energy ribbons leaving a Wakfu trail */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#0284c7"
                    strokeWidth="22"
                    strokeLinecap="round"
                    opacity="0.45"
                    className="animate-portal-dash-streak"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#22d3ee"
                    strokeWidth="12"
                    strokeLinecap="round"
                    className="animate-portal-dash-streak"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#e0f2fe"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    className="animate-portal-dash-streak"
                  />
                  {/* Fading celeste afterimage chevrons & diamond sparks racing between portals */}
                  {ghosts.map((t, idx) => {
                    const gx = x1 + dx * t;
                    const gy = y1 + dy * t;
                    return (
                      <g
                        key={idx}
                        transform={`translate(${gx}, ${gy}) rotate(${angle})`}
                        className="animate-portal-dash-ghost"
                        style={{ animationDelay: `${idx * 45}ms` }}
                      >
                        <path
                          d="M-12,-14 L10,0 L-12,14 L-4,0 Z"
                          fill="#67e8f9"
                          stroke="#e0f2fe"
                          strokeWidth="1.4"
                          opacity={0.45 + idx * 0.14}
                        />
                        <ellipse cx="-6" cy="0" rx="8" ry="18" fill="rgba(165,243,252,0.28)" />
                        <polygon
                          points={`${-8 - idx * 2},${idx % 2 === 0 ? -18 : 14} ${-4 - idx * 2},${idx % 2 === 0 ? -13 : 19} ${-8 - idx * 2},${idx % 2 === 0 ? -8 : 24} ${-12 - idx * 2},${idx % 2 === 0 ? -13 : 19}`}
                          fill="#e0f2fe"
                        />
                      </g>
                    );
                  })}
                  {/* Glowing celeste exit portal burst */}
                  <g transform={`translate(${x2}, ${y2})`}>
                    <ellipse cx="0" cy="0" rx="26" ry="34" fill="rgba(103,232,249,0.25)" stroke="#67e8f9" strokeWidth="3.5" className="animate-ring-expand" />
                    <ellipse cx="0" cy="0" rx="14" ry="20" fill="none" stroke="#ffffff" strokeWidth="2.4" className="animate-ring-expand" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'portal_vanish_down') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy})`}>
                  {/* Vertical shimmering curtain vanishing the mage */}
                  <rect
                    x="-24"
                    y="-72"
                    width="48"
                    height="78"
                    rx="20"
                    fill="rgba(34,211,238,0.2)"
                    className="animate-projectile-pop"
                  />
                  {/* Horizontal cyan portal ring sweeping from ABOVE head DOWN to feet */}
                  <g className="animate-portal-sweep-down">
                    <ellipse cx="0" cy="0" rx="32" ry="11" fill="rgba(14,165,233,0.42)" stroke="#e0f2fe" strokeWidth="3.2" />
                    <ellipse cx="0" cy="0" rx="24" ry="7.5" fill="rgba(103,232,249,0.55)" stroke="#0891b2" strokeWidth="2" />
                    <ellipse cx="0" cy="0" rx="14" ry="4" fill="#ffffff" opacity="0.88" />
                  </g>
                  {/* Spark shards swallowed downward */}
                  <polygon points="-14,-44 -10,-36 -14,-28 -18,-36" fill="#a5f3fc" className="animate-shard-rise" />
                  <polygon points="15,-52 19,-44 15,-36 11,-44" fill="#e0f2fe" className="animate-shard-rise" />
                </g>
              );
            }

            if (fx.kind === 'portal_emerge') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy})`}>
                  {/* Base glowing exit portal ring */}
                  <ellipse cx="0" cy="2" rx="30" ry="12" fill="rgba(34,211,238,0.28)" stroke="#67e8f9" strokeWidth="3.2" className="animate-ring-expand" />
                  <ellipse cx="0" cy="2" rx="18" ry="7" fill="none" stroke="#ffffff" strokeWidth="2.2" className="animate-ring-expand" />
                  {/* Emerging cyan portal ring sweeping UPWARD as the mage reappears */}
                  <g className="animate-portal-sweep-up">
                    <ellipse cx="0" cy="0" rx="30" ry="10.5" fill="rgba(34,211,238,0.38)" stroke="#e0f2fe" strokeWidth="3" />
                    <ellipse cx="0" cy="0" rx="20" ry="6.5" fill="rgba(165,243,252,0.55)" stroke="#0284c7" strokeWidth="1.8" />
                    <ellipse cx="0" cy="0" rx="11" ry="3.5" fill="#ffffff" opacity="0.92" />
                  </g>
                  <polygon points="0,-24 5,-16 0,-8 -5,-16" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.2" className="animate-shard-rise" />
                </g>
              );
            }

            if (fx.kind === 'molino_whirlwind') {
              const radius = Math.max(1, Math.min(4, fx.via?.[0]?.x ?? 1));
              const scaleRx = 42 + radius * 32;
              const scaleRy = 20 + radius * 16;
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 6})`} pointerEvents="none">
                  {/* Outer expanding crimson ground shockwave matching AoE radius */}
                  <ellipse
                    cx="0"
                    cy="8"
                    rx={scaleRx}
                    ry={scaleRy}
                    fill="rgba(225,29,72,0.18)"
                    stroke="#fb7185"
                    strokeWidth="3.2"
                    className="animate-molino-ring"
                  />
                  <ellipse
                    cx="0"
                    cy="8"
                    rx={scaleRx * 0.72}
                    ry={scaleRy * 0.72}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2.4"
                    strokeDasharray="16 10"
                    className="animate-molino-ring"
                  />
                  {/* Swirling crimson-gold breakdance whirlwind ribbons */}
                  <g className="animate-molino-swirl">
                    <ellipse
                      cx="0"
                      cy="-4"
                      rx={scaleRx * 0.78}
                      ry={scaleRy * 0.85}
                      fill="none"
                      stroke="#e11d48"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray="48 34"
                      opacity="0.92"
                    />
                    <ellipse
                      cx="0"
                      cy="-16"
                      rx={scaleRx * 0.56}
                      ry={scaleRy * 0.62}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="4.2"
                      strokeLinecap="round"
                      strokeDasharray="34 24"
                      opacity="0.92"
                    />
                    <ellipse
                      cx="0"
                      cy="-26"
                      rx={scaleRx * 0.36}
                      ry={scaleRy * 0.42}
                      fill="none"
                      stroke="#fecdd3"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray="22 18"
                      opacity="0.9"
                    />
                  </g>
                  {/* Vertical crimson wind streaks rising from the spin */}
                  <path
                    d={`M-${scaleRx * 0.32},6 C-${scaleRx * 0.44},-18 -${scaleRx * 0.16},-44 0,-56`}
                    fill="none"
                    stroke="#fb7185"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    className="animate-molino-ring"
                  />
                  <path
                    d={`M${scaleRx * 0.32},6 C${scaleRx * 0.44},-18 ${scaleRx * 0.16},-44 0,-56`}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    className="animate-molino-ring"
                  />
                </g>
              );
            }

            if (fx.kind === 'meia_lua_kick') {
              const dir = pTo.sx >= pFrom.sx ? 1 : -1;
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  {/* Motion streak from leap to kick */}
                  <line
                    x1={pFrom.sx - pTo.sx}
                    y1={pFrom.sy - pTo.sy + 4}
                    x2={-10 * dir}
                    y2="0"
                    stroke="#fbbf24"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray="10 8"
                    opacity="0.7"
                    className="animate-kick-arc"
                  />
                  {/* Sweeping horizontal crimson-gold Meia Lua crescent kick arc */}
                  <path
                    d={`M${-44 * dir},14 C${-26 * dir},-34 ${32 * dir},-34 ${46 * dir},10`}
                    fill="none"
                    stroke="#e11d48"
                    strokeWidth="9"
                    strokeLinecap="round"
                    className="animate-kick-arc"
                  />
                  <path
                    d={`M${-38 * dir},12 C${-22 * dir},-26 ${28 * dir},-26 ${40 * dir},8`}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth="4"
                    strokeLinecap="round"
                    className="animate-kick-arc"
                  />
                  {/* Stamped impact burst mark */}
                  <g className="animate-kick-stamp" transform={`translate(${12 * dir}, -4)`}>
                    <polygon points="0,-16 5,-5 17,-4 7,4 11,15 0,8 -11,15 -7,4 -17,-4 -5,-5" fill="#fef08a" stroke="#be123c" strokeWidth="2.2" />
                    <ellipse cx="0" cy="0" rx="18" ry="8" transform={`rotate(${-18 * dir})`} fill="none" stroke="#fff1f2" strokeWidth="2" opacity="0.9" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'martelo_kick') {
              const dir = pTo.sx >= pFrom.sx ? 1 : -1;
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  {/* High descending hammer-kick whip arc */}
                  <path
                    d={`M${-30 * dir},-56 C${22 * dir},-62 ${40 * dir},-20 ${10 * dir},14`}
                    fill="none"
                    stroke="#be123c"
                    strokeWidth="10"
                    strokeLinecap="round"
                    className="animate-kick-arc"
                  />
                  <path
                    d={`M${-24 * dir},-52 C${18 * dir},-54 ${32 * dir},-18 ${8 * dir},10`}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    className="animate-kick-arc"
                  />
                  {/* Ground shockwave ellipse + impact cross */}
                  <ellipse cx="0" cy="18" rx="34" ry="13" fill="rgba(225,29,72,0.22)" stroke="#fb7185" strokeWidth="3" className="animate-molino-ring" />
                  <g className="animate-kick-stamp" transform="translate(0, 0)">
                    <polygon points="0,-20 5,-6 19,-6 8,3 12,17 0,9 -12,17 -8,3 -19,-6 -5,-6" fill="#fecdd3" stroke="#881337" strokeWidth="2.4" />
                    <circle cx="0" cy="0" r="6" fill="#fef08a" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'flare_combo') {
              const pts = [
                { ox: -24, oy: -28, rot: -22 },
                { ox: 26, oy: -24, rot: 25 },
                { ox: -18, oy: -4, rot: -40 },
                { ox: 22, oy: -2, rot: 36 },
                { ox: 0, oy: -38, rot: 8 },
              ];
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 4})`} pointerEvents="none">
                  {/* Low spinning breakdance flare ellipse */}
                  <ellipse cx="0" cy="-10" rx="44" ry="16" fill="none" stroke="#e11d48" strokeWidth="5" strokeDasharray="30 18" className="animate-molino-swirl" />
                  <ellipse cx="0" cy="-14" rx="32" ry="12" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="20 14" className="animate-molino-swirl" />
                  {/* 5 rapid multi-hit impact marks all around the enemy */}
                  {pts.map((pt, i) => (
                    <g key={`flare-hit-${i}`} transform={`translate(${pt.ox}, ${pt.oy}) rotate(${pt.rot})`}>
                      <g className="animate-kick-stamp" style={{ animationDelay: `${i * 55}ms` }}>
                        <line x1="-14" y1="0" x2="14" y2="0" stroke="#fef08a" strokeWidth="3.2" strokeLinecap="round" />
                        <polygon points="0,-10 3,-3 10,0 3,3 0,10 -3,3 -10,0 -3,-3" fill="#fb7185" stroke="#fff1f2" strokeWidth="1.2" />
                      </g>
                    </g>
                  ))}
                </g>
              );
            }

            if (fx.kind === 'queixada_kick') {
              const dir = pTo.sx >= pFrom.sx ? 1 : -1;
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  {/* Rising diagonal Martelo de Queixada slash arc */}
                  <path
                    d={`M${-38 * dir},22 C${-14 * dir},6 ${16 * dir},-24 ${36 * dir},-50`}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="9"
                    strokeLinecap="round"
                    className="animate-kick-arc"
                  />
                  <path
                    d={`M${-32 * dir},18 C${-10 * dir},4 ${14 * dir},-20 ${30 * dir},-44`}
                    fill="none"
                    stroke="#fff1f2"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                    className="animate-kick-arc"
                  />
                  <g className="animate-kick-stamp" transform={`translate(${10 * dir}, -16)`}>
                    <polygon points="0,-15 4,-4 15,-2 5,4 8,14 0,7 -8,14 -5,4 -15,-2 -4,-4" fill="#fde047" stroke="#b45309" strokeWidth="2" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'rodado_kick') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 22})`} pointerEvents="none">
                  {/* Full spinning Martelo Rodado finishing wheel */}
                  <ellipse cx="0" cy="0" rx="48" ry="22" fill="rgba(225,29,72,0.18)" stroke="#e11d48" strokeWidth="8" strokeDasharray="78 36" className="animate-molino-swirl" />
                  <ellipse cx="0" cy="0" rx="36" ry="16" fill="none" stroke="#fde047" strokeWidth="4.5" strokeDasharray="56 26" className="animate-molino-swirl" />
                  {/* Massive golden-crimson finisher impact stamp */}
                  <g className="animate-kick-stamp">
                    <polygon points="0,-28 8,-9 28,-8 12,5 18,24 0,13 -18,24 -12,5 -28,-8 -8,-9" fill="#fef08a" stroke="#be123c" strokeWidth="3" />
                    <circle cx="0" cy="0" r="8" fill="#ffffff" />
                  </g>
                  <ellipse cx="0" cy="22" rx="44" ry="16" fill="none" stroke="#fb7185" strokeWidth="3.2" className="animate-molino-ring" />
                </g>
              );
            }

            if (fx.kind === 'bleed_dagger_burst') {
              const droplets = [
                { dx: -26, dy: -22, r: 5.5 },
                { dx: -34, dy: -2, r: 4.5 },
                { dx: -18, dy: 14, r: 4.2 },
                { dx: 24, dy: -24, r: 5.2 },
                { dx: 35, dy: -4, r: 4.8 },
                { dx: 20, dy: 12, r: 4.4 },
                { dx: 0, dy: -36, r: 4.5 },
              ];
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  {/* Expanding crimson blood burst rings */}
                  <ellipse cx="0" cy="18" rx="46" ry="20" fill="rgba(185,28,28,0.45)" stroke="#ef4444" strokeWidth="3.5" className="animate-molino-ring" />
                  <circle cx="0" cy="-4" r="34" fill="rgba(220,38,38,0.34)" className="animate-burst-ring" />
                  {/* Explosive flying blood splatter droplets */}
                  {droplets.map((d, i) => (
                    <g key={`bd-${i}`} transform={`translate(${d.dx}, ${d.dy})`} className="animate-portal-pulse">
                      <path
                        d={`M0,${-d.r * 1.4} C${d.r * 0.9},${-d.r * 0.2} ${d.r},${d.r * 0.9} 0,${d.r * 1.1} C${-d.r},${d.r * 0.9} ${-d.r * 0.9},${-d.r * 0.2} 0,${-d.r * 1.4} Z`}
                        fill={i % 2 === 0 ? '#dc2626' : '#7f1d1d'}
                        stroke="#fecaca"
                        strokeWidth="1.2"
                      />
                    </g>
                  ))}
                  {/* Giant bleeding ninja knife plunged dramatically into the target */}
                  <g transform="rotate(24) translate(0, -14)" className="animate-acid-drop">
                    <circle cx="0" cy="-32" r="5" fill="none" stroke="#1c1917" strokeWidth="3.2" />
                    <rect x="-3.4" y="-28" width="6.8" height="15" rx="1.2" fill="#27272a" stroke="#09090b" strokeWidth="1.4" />
                    <line x1="-3.4" y1="-23" x2="3.4" y2="-20" stroke="#dc2626" strokeWidth="1.8" />
                    <line x1="-3.4" y1="-18" x2="3.4" y2="-15" stroke="#dc2626" strokeWidth="1.8" />
                    <rect x="-6.5" y="-13" width="13" height="3.2" fill="#450a0a" stroke="#09090b" strokeWidth="1.2" />
                    <polygon points="0,24 -10,-9 10,-9" fill="#991b1b" stroke="#450a0a" strokeWidth="1.8" strokeLinejoin="round" />
                    <polygon points="0,24 -10,-9 0,-9" fill="#ef4444" />
                    {/* Thick blood dripping from blade tip */}
                    <path d="M-2,24 C-3,31 3,31 2,24 Z" fill="#dc2626" stroke="#fecaca" strokeWidth="0.9" />
                    <circle cx="0" cy="34" r="3.4" fill="#991b1b" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'poison_dart') {
              const ang = (Math.atan2(pTo.sy - pFrom.sy, pTo.sx - pFrom.sx) * 180) / Math.PI;
              const areaTiles = fx.via && fx.via.length > 1 ? fx.via : [];
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Vivid emerald & purple toxic stream trail */}
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 24}
                    x2={pTo.sx}
                    y2={pTo.sy - 24}
                    stroke="#a855f7"
                    strokeWidth="6"
                    strokeLinecap="round"
                    opacity="0.55"
                    className="animate-beam-fade"
                  />
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 24}
                    x2={pTo.sx}
                    y2={pTo.sy - 24}
                    stroke="#4ade80"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeDasharray="10 6"
                    className="animate-beam-fade"
                  />
                  {/* Ojo de Topo-style AoE toxic mist across all affected tiles */}
                  {areaTiles.map((t, idx) => {
                    const pt = isoToScreen(t.x, t.y);
                    return (
                      <g key={`${fx.id}-pd-${idx}`} transform={`translate(${pt.sx}, ${pt.sy})`}>
                        <ellipse
                          cx="0"
                          cy="0"
                          rx="28"
                          ry="14"
                          fill="rgba(34, 197, 94, 0.28)"
                          stroke="#4ade80"
                          strokeWidth="1.5"
                          className="animate-beam-fade"
                        />
                        <circle
                          cx={idx % 2 === 0 ? -8 : 7}
                          cy={-8 - (idx % 3) * 4}
                          r="3.2"
                          fill={idx % 2 === 0 ? '#4ade80' : '#c084fc'}
                          opacity="0.88"
                          className="animate-portal-pulse"
                        />
                      </g>
                    );
                  })}
                  {/* Venomous dart body near impact */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 24}) rotate(${ang})`}>
                    <polygon points="18,0 -10,-6 -6,0 -10,6" fill="#22c55e" stroke="#3b0764" strokeWidth="1.6" strokeLinejoin="round" />
                    <line x1="-18" y1="0" x2="-6" y2="0" stroke="#c084fc" strokeWidth="2.8" strokeLinecap="round" />
                  </g>
                  {/* Poison splash cloud on hit */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 14})`}>
                    <ellipse cx="0" cy="8" rx="34" ry="15" fill="rgba(22,163,74,0.38)" stroke="#c084fc" strokeWidth="2.4" className="animate-molino-ring" />
                    <circle cx="-12" cy="-6" r="4" fill="#4ade80" className="animate-portal-pulse" />
                    <circle cx="13" cy="-2" r="3.6" fill="#a855f7" className="animate-portal-pulse" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'katon_explosion') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Roaring Naruto-style Katon fire jet from Akane to the smoke center */}
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 22}
                    x2={pTo.sx}
                    y2={pTo.sy - 18}
                    stroke="#ea580c"
                    strokeWidth="18"
                    strokeLinecap="round"
                    opacity="0.72"
                    className="animate-beam-fade"
                  />
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 22}
                    x2={pTo.sx}
                    y2={pTo.sy - 18}
                    stroke="#fef08a"
                    strokeWidth="8"
                    strokeLinecap="round"
                    className="animate-beam-fade"
                  />
                  {/* Massive fireball billows engulfing every smoke tile */}
                  {tiles.map((t, i) => {
                    const pt = isoToScreen(t.x, t.y);
                    return (
                      <g key={`katon-${i}`} transform={`translate(${pt.sx}, ${pt.sy - 6})`}>
                        <ellipse cx="0" cy="0" rx="28" ry="16" fill="rgba(234,88,12,0.68)" stroke="#fde047" strokeWidth="2" className="animate-burst-ring" />
                        <circle cx="0" cy="-14" r="14" fill="#f97316" opacity="0.86" className="animate-portal-pulse" />
                        <circle cx="0" cy="-16" r="7" fill="#fef08a" opacity="0.92" />
                      </g>
                    );
                  })}
                  {/* Central colossal Great Fireball shockwave */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 18})`}>
                    <circle cx="0" cy="0" r="68" fill="rgba(239,68,68,0.42)" stroke="#fde047" strokeWidth="5" className="animate-burst-ring" />
                    <circle cx="0" cy="0" r="46" fill="rgba(249,115,22,0.65)" className="animate-portal-pulse" />
                    <circle cx="0" cy="0" r="26" fill="#fef08a" opacity="0.92" />
                    <text
                      x="0"
                      y="-54"
                      textAnchor="middle"
                      fontSize="24"
                      fontWeight="900"
                      fill="#fde047"
                      stroke="#7c2d12"
                      strokeWidth="5.5"
                      paintOrder="stroke"
                    >
                      ¡KATON!
                    </text>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'reaction_acid') {
              const drops = [
                { ox: -22, delay: 0 },
                { ox: -8, delay: 80 },
                { ox: 6, delay: 40 },
                { ox: 20, delay: 110 },
                { ox: 0, delay: 150 },
              ];
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 8})`} pointerEvents="none">
                  {/* Bubbling neon-green corrosive acid puddle */}
                  <ellipse cx="0" cy="10" rx="38" ry="15" fill="rgba(132,204,22,0.42)" stroke="#bef264" strokeWidth="3" className="animate-molino-ring" />
                  <circle cx="-14" cy="9" r="4" fill="#d9f99d" className="animate-portal-pulse" />
                  <circle cx="15" cy="12" r="3.2" fill="#a3e635" className="animate-portal-pulse" />
                  {/* Heavy acid rain drops plunging from above */}
                  {drops.map((d, i) => (
                    <g key={`acid-drop-${i}`} transform={`translate(${d.ox}, -6)`}>
                      <g className="animate-acid-drop" style={{ animationDelay: `${d.delay}ms` }}>
                        <path d="M0,-12 C0,-12 7,-2 7,3 C7,7 4,10 0,10 C-4,10 -7,7 -7,3 C-7,-2 0,-12 0,-12 Z" fill="#84cc16" stroke="#ecfccb" strokeWidth="1.6" />
                        <ellipse cx="-2" cy="1" rx="1.6" ry="2.8" fill="#fef9c3" opacity="0.85" />
                      </g>
                    </g>
                  ))}
                  <g className="animate-kick-stamp" transform="translate(0, -14)">
                    <polygon points="0,-16 4,-5 15,-4 6,3 9,14 0,7 -9,14 -6,3 -15,-4 -4,-5" fill="#bef264" stroke="#365314" strokeWidth="2" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'reaction_geyser') {
              const areaTiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Ojo de Topo-style boiling water & steam rings across all affected tiles */}
                  {areaTiles.map((t, idx) => {
                    const pt = isoToScreen(t.x, t.y);
                    return (
                      <g key={`${fx.id}-gy-${idx}`} transform={`translate(${pt.sx}, ${pt.sy})`}>
                        <ellipse
                          cx="0"
                          cy="0"
                          rx="32"
                          ry="16"
                          fill="rgba(14,165,233,0.32)"
                          stroke="#bae6fd"
                          strokeWidth="1.9"
                          className="animate-molino-ring"
                        />
                        <circle
                          cx={idx % 2 === 0 ? -9 : 9}
                          cy={-10 - (idx % 3) * 5}
                          r={idx % 3 === 0 ? 4.4 : 3.2}
                          fill={idx % 2 === 0 ? '#e0f2fe' : '#fdba74'}
                          opacity="0.88"
                          className="animate-portal-pulse"
                        />
                      </g>
                    );
                  })}
                  {/* Towering pressurized geyser column bursting from center */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 4})`}>
                    <ellipse cx="0" cy="8" rx="48" ry="20" fill="rgba(56,189,248,0.42)" stroke="#f0f9ff" strokeWidth="3.2" className="animate-burst-ring" />
                    <path
                      d="M-16,6 L-10,-86 L10,-86 L16,6 Z"
                      fill="rgba(14,165,233,0.72)"
                      stroke="#e0f2fe"
                      strokeWidth="2.2"
                      className="animate-magma-erupt"
                    />
                    <path
                      d="M-8,6 L-4,-102 L4,-102 L8,6 Z"
                      fill="#f0f9ff"
                      opacity="0.92"
                      className="animate-beam-fade"
                    />
                    {/* Boiling steam crown & warm orange thermal sparks */}
                    <circle cx="-18" cy="-84" r="11" fill="#e0f2fe" opacity="0.86" className="animate-portal-pulse" />
                    <circle cx="0" cy="-94" r="15" fill="#ffffff" opacity="0.92" className="animate-portal-pulse" />
                    <circle cx="19" cy="-82" r="10" fill="#bae6fd" opacity="0.84" className="animate-portal-pulse" />
                    <circle cx="-26" cy="-42" r="3.6" fill="#fb923c" className="animate-portal-pulse" />
                    <circle cx="28" cy="-54" r="3.2" fill="#fde047" className="animate-portal-pulse" />
                    <text
                      x="0"
                      y="-108"
                      textAnchor="middle"
                      fontSize="21"
                      fontWeight="900"
                      fill="#e0f2fe"
                      stroke="#0c4a6e"
                      strokeWidth="5"
                      paintOrder="stroke"
                    >
                      ¡GÉISER!
                    </text>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'nyx_great_wall') {
              const wallTiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              const sorted = [...wallTiles].sort((a, b) => a.y - b.y || a.x - b.x);
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Connecting continuous Great Wall masonry core beam */}
                  {sorted.length >= 2 && (() => {
                    const pFirst = isoToScreen(sorted[0].x, sorted[0].y);
                    const pLast = isoToScreen(sorted[sorted.length - 1].x, sorted[sorted.length - 1].y);
                    return (
                      <g className="animate-magma-erupt">
                        <line
                          x1={pFirst.sx}
                          y1={pFirst.sy - 18}
                          x2={pLast.sx}
                          y2={pLast.sy - 18}
                          stroke="#5c4028"
                          strokeWidth="30"
                          strokeLinecap="square"
                          opacity="0.92"
                        />
                        <line
                          x1={pFirst.sx}
                          y1={pFirst.sy - 20}
                          x2={pLast.sx}
                          y2={pLast.sy - 20}
                          stroke="#d6c29f"
                          strokeWidth="20"
                          strokeLinecap="square"
                        />
                        <line
                          x1={pFirst.sx}
                          y1={pFirst.sy - 30}
                          x2={pLast.sx}
                          y2={pLast.sy - 30}
                          stroke="#a88b62"
                          strokeWidth="6"
                          strokeDasharray="10 8"
                        />
                      </g>
                    );
                  })()}
                  {/* Individual fortified Great Wall rampart towers & crenellations per tile */}
                  {sorted.map((t, idx) => {
                    const pt = isoToScreen(t.x, t.y);
                    const isCenter = idx === Math.floor(sorted.length / 2);
                    const h = isCenter ? 52 : 38;
                    return (
                      <g key={`${fx.id}-gw-${idx}`} transform={`translate(${pt.sx}, ${pt.sy})`}>
                        {/* Ground shockwave dust ring */}
                        <ellipse cx="0" cy="4" rx={isCenter ? 42 : 32} ry={isCenter ? 16 : 12} fill="rgba(214,194,159,0.42)" stroke="#fef08a" strokeWidth="1.8" className="animate-molino-ring" />
                        <g className="animate-magma-erupt" style={{ animationDelay: `${idx * 45}ms` }}>
                          {/* Main stone wall body */}
                          <polygon
                            points={`-22,6 -19,-${h} 19,-${h} 22,6`}
                            fill="#c9b18a"
                            stroke="#4a331d"
                            strokeWidth="2.1"
                            strokeLinejoin="round"
                          />
                          {/* Right shaded masonry face */}
                          <polygon
                            points={`2,6 2,-${h} 19,-${h} 22,6`}
                            fill="#9c8057"
                            opacity="0.72"
                          />
                          {/* Brick course lines */}
                          <line x1="-19" y1={-Math.round(h * 0.66)} x2="19" y2={-Math.round(h * 0.66)} stroke="#6e5435" strokeWidth="1.2" opacity="0.7" />
                          <line x1="-20" y1={-Math.round(h * 0.33)} x2="20" y2={-Math.round(h * 0.33)} stroke="#6e5435" strokeWidth="1.2" opacity="0.7" />
                          {/* Great Wall battlements (almenas) on top */}
                          <rect x="-19" y={-h - 9} width="9" height="10" rx="1" fill="#e5d5b7" stroke="#4a331d" strokeWidth="1.5" />
                          <rect x="-4.5" y={-h - 9} width="9" height="10" rx="1" fill="#e5d5b7" stroke="#4a331d" strokeWidth="1.5" />
                          <rect x="10" y={-h - 9} width="9" height="10" rx="1" fill="#d6c29f" stroke="#4a331d" strokeWidth="1.5" />
                          {/* Center golden rune seal on main watchtower */}
                          {isCenter && (
                            <g transform={`translate(0, ${-Math.round(h * 0.52)})`}>
                              <polygon points="0,-9 8,0 0,9 -8,0" fill="#a3e635" stroke="#365314" strokeWidth="1.6" />
                              <polygon points="0,-5 4,0 0,5 -4,0" fill="#fef9c3" />
                            </g>
                          )}
                        </g>
                      </g>
                    );
                  })}
                  {/* Crisp rising title */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 72})`}>
                    <text
                      x="0"
                      y="0"
                      textAnchor="middle"
                      fontSize="19"
                      fontWeight="900"
                      fill="#fef3c7"
                      stroke="#4a331d"
                      strokeWidth="5"
                      paintOrder="stroke"
                    >
                      ¡MURALLA RÚNICA!
                    </text>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'wind_bounce_trail') {
              const pts = (fx.via && fx.via.length > 0 ? fx.via : [fx.from, fx.to]).map((p) => isoToScreen(p.x, p.y));
              const poly = pts.map((p) => `${p.sx},${p.sy - 10}`).join(' ');
              const endPt = pts[pts.length - 1];
              return (
                <g key={fx.id} pointerEvents="none">
                  <polyline
                    points={poly}
                    fill="none"
                    stroke="#0d9488"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.42"
                    className="animate-portal-pulse"
                  />
                  <polyline
                    points={poly}
                    fill="none"
                    stroke="#99f6e4"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {pts.slice(1, -1).map((p, idx) => (
                    <g key={`${fx.id}-wb-${idx}`} transform={`translate(${p.sx}, ${p.sy - 10})`}>
                      <ellipse rx="18" ry="8" fill="rgba(94,234,212,0.3)" stroke="#fde047" strokeWidth="2.2" className="animate-molino-ring" />
                    </g>
                  ))}
                  <g transform={`translate(${endPt.sx}, ${endPt.sy - 10})`}>
                    <ellipse rx="32" ry="13" fill="rgba(45,212,191,0.35)" stroke="#ccfbf1" strokeWidth="2.6" className="animate-molino-ring" />
                    <text
                      x="0"
                      y="-38"
                      textAnchor="middle"
                      fontSize="16"
                      fontWeight="900"
                      fill="#ccfbf1"
                      stroke="#042f2e"
                      strokeWidth="4"
                      paintOrder="stroke"
                    >
                      ¡REBOTE!
                    </text>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'colt_shotgun_blast') {
              const spread = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 20}
                    x2={pTo.sx}
                    y2={pTo.sy - 14}
                    stroke="#f97316"
                    strokeWidth="14"
                    strokeLinecap="round"
                    opacity="0.72"
                    className="animate-portal-pulse"
                  />
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 20}
                    x2={pTo.sx}
                    y2={pTo.sy - 14}
                    stroke="#fef08a"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  {spread.map((st, idx) => {
                    const sp = isoToScreen(st.x, st.y);
                    return (
                      <g key={`${fx.id}-sg-${idx}`} transform={`translate(${sp.sx}, ${sp.sy - 6})`}>
                        <ellipse rx="30" ry="13" fill="rgba(249,115,22,0.45)" stroke="#fef08a" strokeWidth="2.4" className="animate-molino-ring" />
                        <circle r="10" fill="#fde047" opacity="0.85" />
                      </g>
                    );
                  })}
                  <text
                    x={pTo.sx}
                    y={pTo.sy - 46}
                    textAnchor="middle"
                    fontSize="17"
                    fontWeight="900"
                    fill="#fef08a"
                    stroke="#7c2d12"
                    strokeWidth="4.5"
                    paintOrder="stroke"
                  >
                    ¡ESCOPETA!
                  </text>
                </g>
              );
            }

            if (fx.kind === 'colt_cannon_bounce') {
              const pts = (fx.via && fx.via.length > 0 ? fx.via : [fx.to]).map((p) => isoToScreen(p.x, p.y));
              const first = pts[0];
              const last = pts[pts.length - 1];
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Shot from Colt to first target */}
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 20}
                    x2={first.sx}
                    y2={first.sy - 16}
                    stroke="#334155"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 20}
                    x2={first.sx}
                    y2={first.sy - 16}
                    stroke="#fb923c"
                    strokeWidth="4"
                    strokeDasharray="10 6"
                  />
                  {/* Giant cannonball on first impact */}
                  <circle cx={first.sx} cy={first.sy - 16} r="16" fill="#0f172a" stroke="#fbbf24" strokeWidth="3" className="animate-molino-ring" />
                  {/* Ricochet arc to 2nd target */}
                  {pts.length >= 2 && (
                    <g>
                      <line
                        x1={first.sx}
                        y1={first.sy - 16}
                        x2={last.sx}
                        y2={last.sy - 16}
                        stroke="#dc2626"
                        strokeWidth="8"
                        strokeLinecap="round"
                      />
                      <line
                        x1={first.sx}
                        y1={first.sy - 16}
                        x2={last.sx}
                        y2={last.sy - 16}
                        stroke="#fef08a"
                        strokeWidth="3.5"
                        strokeDasharray="8 4"
                      />
                      <circle cx={last.sx} cy={last.sy - 16} r="22" fill="rgba(239,68,68,0.5)" stroke="#fef08a" strokeWidth="3" className="animate-molino-ring" />
                      <text
                        x={last.sx}
                        y={last.sy - 52}
                        textAnchor="middle"
                        fontSize="18"
                        fontWeight="900"
                        fill="#fef08a"
                        stroke="#7f1d1d"
                        strokeWidth="4.5"
                        paintOrder="stroke"
                      >
                        ¡REBOTE!
                      </text>
                    </g>
                  )}
                </g>
              );
            }

            if (fx.kind === 'coffin_chain_transfer') {
              const targets = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  <ellipse cx={pFrom.sx} cy={pFrom.sy - 12} rx="34" ry="15" fill="rgba(220,38,38,0.4)" stroke="#fde047" strokeWidth="2.6" className="animate-molino-ring" />
                  {targets.map((tg, idx) => {
                    const tp = isoToScreen(tg.x, tg.y);
                    return (
                      <g key={`${fx.id}-cf-${idx}`}>
                        <line
                          x1={pFrom.sx}
                          y1={pFrom.sy - 20}
                          x2={tp.sx}
                          y2={tp.sy - 18}
                          stroke="#ef4444"
                          strokeWidth="7"
                          strokeDasharray="7 4"
                          strokeLinecap="round"
                        />
                        <line
                          x1={pFrom.sx}
                          y1={pFrom.sy - 20}
                          x2={tp.sx}
                          y2={tp.sy - 18}
                          stroke="#fef08a"
                          strokeWidth="2.6"
                          strokeDasharray="4 7"
                          strokeLinecap="round"
                        />
                        <circle cx={tp.sx} cy={tp.sy - 18} r="18" fill="rgba(239,68,68,0.38)" stroke="#fef08a" strokeWidth="2.2" className="animate-molino-ring" />
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'spore_contagion') {
              const targets = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  <ellipse cx={pFrom.sx} cy={pFrom.sy - 10} rx="28" ry="12" fill="rgba(132,204,22,0.38)" stroke="#bef264" strokeWidth="2.2" className="animate-molino-ring" />
                  {targets.map((tg, idx) => {
                    const tp = isoToScreen(tg.x, tg.y);
                    const mx = (pFrom.sx + tp.sx) / 2;
                    const my = Math.min(pFrom.sy, tp.sy) - 36;
                    return (
                      <g key={`${fx.id}-sc-${idx}`}>
                        <path
                          d={`M${pFrom.sx},${pFrom.sy - 16} Q${mx},${my} ${tp.sx},${tp.sy - 14}`}
                          fill="none"
                          stroke="#4d7c0f"
                          strokeWidth="6"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <path
                          d={`M${pFrom.sx},${pFrom.sy - 16} Q${mx},${my} ${tp.sx},${tp.sy - 14}`}
                          fill="none"
                          stroke="#a3e635"
                          strokeWidth="2.6"
                          strokeDasharray="6 5"
                          strokeLinecap="round"
                        />
                        <circle cx={tp.sx} cy={tp.sy - 14} r="15" fill="rgba(168,85,247,0.35)" stroke="#bef264" strokeWidth="2" className="animate-molino-ring" />
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'spore_cloud') {
              const cloudTiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {cloudTiles.map((ct, idx) => {
                    const cp = isoToScreen(ct.x, ct.y);
                    return (
                      <g key={`${fx.id}-sp-${idx}`} transform={`translate(${cp.sx}, ${cp.sy - 8})`}>
                        <ellipse cx="0" cy="4" rx="28" ry="12" fill="rgba(132,204,22,0.35)" stroke="#a855f7" strokeWidth="1.6" className="animate-molino-ring" />
                        <circle cx="-8" cy="-8" r="6" fill="rgba(163,230,53,0.45)" />
                        <circle cx="8" cy="-12" r="5" fill="rgba(168,85,247,0.45)" />
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'kunai_rain') {
              const rainTiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Atmospheric crimson shadow over impact area */}
                  <ellipse cx={pTo.sx} cy={pTo.sy} rx="78" ry="34" fill="rgba(15,23,42,0.22)" stroke="#e11d48" strokeWidth="1.6" strokeDasharray="5 5" className="animate-molino-ring" />
                  {rainTiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 6) * 55;
                    const offsets = [
                      { dx: 0, dy: 0, extra: 0 },
                      { dx: -11, dy: -6, extra: 85 },
                      { dx: 11, dy: 4, extra: 150 },
                    ];
                    return (
                      <g key={`${fx.id}-kr-${idx}`} transform={`translate(${tp.sx}, ${tp.sy})`}>
                        <ellipse
                          cx="0"
                          cy="2"
                          rx="16"
                          ry="7"
                          fill="rgba(225,29,72,0.28)"
                          stroke="#fda4af"
                          strokeWidth="1.5"
                          className="animate-ring-expand"
                          style={{ animationDelay: `${delay + 260}ms` }}
                        />
                        {offsets.map((off, ki) => (
                          <g
                            key={`${fx.id}-k-${idx}-${ki}`}
                            transform={`translate(${off.dx}, ${off.dy})`}
                          >
                            <g
                              className="animate-kunai-drop"
                              style={{ animationDelay: `${delay + off.extra}ms` }}
                            >
                              {/* Red motion streak */}
                              <line x1="18" y1="-44" x2="2" y2="-6" stroke="#fb7185" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
                              {/* Kunai blade oriented diagonally downward-left */}
                              <g transform="rotate(24)">
                                <polygon points="0,4 -4.5,-10 0,-18 4.5,-10" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" strokeLinejoin="round" />
                                <polygon points="0,4 0,-18 4.5,-10" fill="#94a3b8" />
                                {/* Grip & red tassel */}
                                <rect x="-1.4" y="-26" width="2.8" height="8" rx="0.8" fill="#1e293b" />
                                <circle cx="0" cy="-28.5" r="2.6" fill="none" stroke="#cbd5e1" strokeWidth="1.5" />
                                <path d="M1,-30 Q9,-36 14,-32" fill="none" stroke="#e11d48" strokeWidth="2" strokeLinecap="round" />
                              </g>
                            </g>
                            {/* Steel impact spark */}
                            <g
                              className="animate-kick-stamp"
                              style={{ animationDelay: `${delay + off.extra + 290}ms` }}
                            >
                              <path d="M-7,2 L7,2 M0,-5 L0,9" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
                            </g>
                          </g>
                        ))}
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'poison_needle') {
              const ang = (Math.atan2(pTo.sy - pFrom.sy, pTo.sx - pFrom.sx) * 180) / Math.PI;
              return (
                <g key={fx.id} pointerEvents="none">
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 26}
                    x2={pTo.sx}
                    y2={pTo.sy - 24}
                    stroke="#a855f7"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="180"
                    opacity="0.45"
                    className="animate-needle-zip"
                  />
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 26}
                    x2={pTo.sx}
                    y2={pTo.sy - 24}
                    stroke="#a3e635"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeDasharray="180"
                    className="animate-needle-zip"
                  />
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 24}) rotate(${ang})`}>
                    <polygon points="14,0 -18,-3.5 -22,0 -18,3.5" fill="#ecfccb" stroke="#4c1d95" strokeWidth="1.4" className="animate-kick-stamp" />
                  </g>
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 14})`}>
                    <ellipse cx="0" cy="6" rx="28" ry="12" fill="rgba(163,230,53,0.34)" stroke="#a855f7" strokeWidth="2" className="animate-ring-expand" />
                    <circle cx="-12" cy="-14" r="4" fill="#a3e635" className="animate-shard-rise" />
                    <circle cx="10" cy="-18" r="3.5" fill="#c084fc" className="animate-shard-rise" style={{ animationDelay: '70ms' }} />
                    <circle cx="0" cy="-22" r="3" fill="#bef264" className="animate-shard-rise" style={{ animationDelay: '130ms' }} />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'crimson_thrust') {
              const ang = (Math.atan2(pTo.sy - pFrom.sy, pTo.sx - pFrom.sx) * 180) / Math.PI;
              return (
                <g key={fx.id} pointerEvents="none">
                  <line x1={pFrom.sx} y1={pFrom.sy - 24} x2={pTo.sx} y2={pTo.sy - 24} stroke="#881337" strokeWidth="14" strokeLinecap="round" opacity="0.55" className="animate-needle-zip" strokeDasharray="180" />
                  <line x1={pFrom.sx} y1={pFrom.sy - 24} x2={pTo.sx} y2={pTo.sy - 24} stroke="#fb7185" strokeWidth="5" strokeLinecap="round" className="animate-needle-zip" strokeDasharray="180" />
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 22}) rotate(${ang})`}>
                    <g className="animate-crimson-slash">
                      <path d="M-28,0 Q10,-16 42,0 Q10,16 -28,0 Z" fill="#e11d48" stroke="#ffe4e6" strokeWidth="1.8" opacity="0.92" />
                      <path d="M-18,0 L34,0" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
                    </g>
                  </g>
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 10})`}>
                    <circle cx="-14" cy="-14" r="4.5" fill="#be123c" className="animate-shard-rise" />
                    <circle cx="12" cy="-20" r="3.5" fill="#fb7185" className="animate-shard-rise" style={{ animationDelay: '60ms' }} />
                    <ellipse cx="0" cy="6" rx="26" ry="11" fill="none" stroke="#f43f5e" strokeWidth="2.4" className="animate-ring-expand" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'spear_rain') {
              const rainTiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {rainTiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 5) * 65;
                    return (
                      <g key={`${fx.id}-sr-${idx}`} transform={`translate(${tp.sx}, ${tp.sy})`}>
                        <ellipse
                          cx="0"
                          cy="4"
                          rx="22"
                          ry="10"
                          fill="rgba(217,119,6,0.28)"
                          stroke="#fde68a"
                          strokeWidth="2"
                          className="animate-ring-expand"
                          style={{ animationDelay: `${delay + 280}ms` }}
                        />
                        <g className="animate-spear-drop" style={{ animationDelay: `${delay}ms` }}>
                          <g transform="rotate(14)">
                            {/* Wooden shaft */}
                            <line x1="0" y1="-82" x2="0" y2="-4" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" />
                            <line x1="-1" y1="-82" x2="-1" y2="-4" stroke="#b45309" strokeWidth="1.5" strokeLinecap="round" />
                            {/* Feather/leather grip wrap */}
                            <path d="M-4,-66 L4,-62 M-4,-58 L4,-54" stroke="#fef3c7" strokeWidth="2" />
                            <polygon points="0,-84 -7,-72 0,-75" fill="#dc2626" />
                            {/* Bone spearhead */}
                            <polygon points="0,8 -6.5,-14 0,-22 6.5,-14" fill="#fef3c7" stroke="#451a03" strokeWidth="1.4" strokeLinejoin="round" />
                          </g>
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'bone_trap') {
              const trapTiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {trapTiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 4) * 50;
                    return (
                      <g key={`${fx.id}-bt-${idx}`} transform={`translate(${tp.sx}, ${tp.sy - 2})`}>
                        <ellipse cx="0" cy="4" rx="26" ry="11" fill="rgba(120,53,15,0.28)" stroke="#f59e0b" strokeWidth="1.6" className="animate-ring-expand" style={{ animationDelay: `${delay + 200}ms` }} />
                        <g className="animate-trap-snap" style={{ animationDelay: `${delay}ms` }}>
                          {/* Upper jagged bone jaw */}
                          <path d="M-22,-8 Q0,-22 22,-8 L16,-2 L10,-9 L4,-2 L0,-10 L-4,-2 L-10,-9 L-16,-2 Z" fill="#fef3c7" stroke="#451a03" strokeWidth="1.6" strokeLinejoin="round" />
                          {/* Lower jagged bone jaw */}
                          <path d="M-22,8 Q0,20 22,8 L16,2 L10,9 L4,2 L0,10 L-4,2 L-10,9 L-16,2 Z" fill="#fde68a" stroke="#451a03" strokeWidth="1.6" strokeLinejoin="round" />
                          {/* Snap spark */}
                          <circle cx="0" cy="0" r="5" fill="#fb923c" opacity="0.9" className="animate-kick-stamp" style={{ animationDelay: `${delay + 210}ms` }} />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'wolf_howl') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 22})`} pointerEvents="none">
                  <ellipse cx="0" cy="20" rx="34" ry="14" fill="none" stroke="#14b8a6" strokeWidth="3.5" className="animate-howl-wave" />
                  <ellipse cx="0" cy="20" rx="34" ry="14" fill="none" stroke="#fde047" strokeWidth="2.8" className="animate-howl-wave" style={{ animationDelay: '130ms' }} />
                  <ellipse cx="0" cy="20" rx="34" ry="14" fill="none" stroke="#5eead4" strokeWidth="2.2" className="animate-howl-wave" style={{ animationDelay: '260ms' }} />
                  {/* Glowing alpha wolf crest */}
                  <g transform="translate(0, -34)" className="animate-dome-shimmer">
                    <polygon points="0,-24 -12,-8 -18,-22 -8,-2 -12,12 0,4 12,12 8,-2 18,-22 12,-8" fill="#fef08a" stroke="#0f766e" strokeWidth="2" strokeLinejoin="round" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'fang_bite') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 24})`} pointerEvents="none">
                  <g className="animate-fang-top">
                    <path d="M-24,-14 L-16,10 L-8,-12 L0,4 L8,-12 L16,10 L24,-14 Q0,-26 -24,-14 Z" fill="#fef2f2" stroke="#991b1b" strokeWidth="2" strokeLinejoin="round" />
                  </g>
                  <g className="animate-fang-bot">
                    <path d="M-24,14 L-16,-10 L-8,12 L0,-4 L8,12 L16,-10 L24,14 Q0,26 -24,14 Z" fill="#fee2e2" stroke="#991b1b" strokeWidth="2" strokeLinejoin="round" />
                  </g>
                  {/* Vampiric crimson burst + green healing wisps */}
                  <ellipse cx="0" cy="2" rx="28" ry="16" fill="rgba(220,38,38,0.28)" stroke="#fca5a5" strokeWidth="2" className="animate-kick-stamp" style={{ animationDelay: '180ms' }} />
                  <circle cx="-12" cy="-22" r="4" fill="#34d399" className="animate-shard-rise" style={{ animationDelay: '160ms' }} />
                  <circle cx="14" cy="-20" r="3.5" fill="#6ee7b7" className="animate-shard-rise" style={{ animationDelay: '210ms' }} />
                </g>
              );
            }

            if (fx.kind === 'bronze_javelin') {
              const ang = (Math.atan2(pTo.sy - pFrom.sy, pTo.sx - pFrom.sx) * 180) / Math.PI;
              return (
                <g key={fx.id} pointerEvents="none">
                  <line x1={pFrom.sx} y1={pFrom.sy - 28} x2={pTo.sx} y2={pTo.sy - 22} stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" opacity="0.45" strokeDasharray="180" className="animate-needle-zip" />
                  <line x1={pFrom.sx} y1={pFrom.sy - 28} x2={pTo.sx} y2={pTo.sy - 22} stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="180" className="animate-needle-zip" />
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 22}) rotate(${ang})`}>
                    <g className="animate-kick-stamp">
                      <line x1="-42" y1="0" x2="10" y2="0" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
                      <polygon points="22,0 4,-6 8,0 4,6" fill="#fde68a" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
                    </g>
                  </g>
                  <ellipse cx={pTo.sx} cy={pTo.sy - 4} rx="24" ry="10" fill="rgba(245,158,11,0.32)" stroke="#fef08a" strokeWidth="2.2" className="animate-ring-expand" />
                </g>
              );
            }

            if (fx.kind === 'spartan_war_cry') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  <ellipse cx="0" cy="20" rx="38" ry="15" fill="rgba(220,38,38,0.16)" stroke="#ef4444" strokeWidth="4" className="animate-howl-wave" />
                  <ellipse cx="0" cy="20" rx="38" ry="15" fill="none" stroke="#facc15" strokeWidth="3" className="animate-howl-wave" style={{ animationDelay: '120ms' }} />
                  <ellipse cx="0" cy="20" rx="38" ry="15" fill="none" stroke="#fef08a" strokeWidth="2.2" className="animate-howl-wave" style={{ animationDelay: '240ms' }} />
                  {/* Spartan Lambda emblem */}
                  <g transform="translate(0, -34)" className="animate-dome-shimmer">
                    <circle cx="0" cy="0" r="21" fill="rgba(127,29,29,0.82)" stroke="#fbbf24" strokeWidth="3" />
                    <path d="M-9,11 L0,-11 L9,11" fill="none" stroke="#fef08a" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'shield_shatter') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 4) * 45;
                    return (
                      <g key={`${fx.id}-ss-${idx}`} transform={`translate(${tp.sx}, ${tp.sy - 18})`}>
                        <ellipse cx="0" cy="18" rx="28" ry="12" fill="rgba(217,119,6,0.28)" stroke="#fef08a" strokeWidth="2.2" className="animate-ring-expand" style={{ animationDelay: `${delay}ms` }} />
                        {/* Cracking bronze shield split into flying halves */}
                        <g className="animate-kick-stamp" style={{ animationDelay: `${delay}ms` }}>
                          <path d="M-16,-14 A18,18 0 0,0 -16,14 L-3,6 L-6,-4 Z" fill="#b45309" stroke="#fde68a" strokeWidth="1.8" />
                          <path d="M16,-14 A18,18 0 0,1 16,14 L3,6 L6,-4 Z" fill="#d97706" stroke="#fde68a" strokeWidth="1.8" />
                          <path d="M-2,-18 L3,-6 L-4,2 L2,16" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'magnet_pull') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 16})`} pointerEvents="none">
                  <ellipse cx="0" cy="14" rx="46" ry="20" fill="none" stroke="#38bdf8" strokeWidth="3.2" strokeDasharray="8 6" className="animate-magnet-pull" />
                  <ellipse cx="0" cy="14" rx="46" ry="20" fill="none" stroke="#f87171" strokeWidth="2.8" className="animate-magnet-pull" style={{ animationDelay: '120ms' }} />
                  {/* Horseshoe magnet icon floating over target */}
                  <g transform="translate(0, -28)" className="animate-dome-shimmer">
                    <path d="M-14,-12 L-14,4 A14,14 0 0,0 14,4 L14,-12 L7,-12 L7,4 A7,7 0 0,1 -7,4 L-7,-12 Z" fill="#ef4444" stroke="#1e293b" strokeWidth="2" />
                    <rect x="-14" y="-16" width="7" height="6" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
                    <rect x="7" y="-16" width="7" height="6" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'shrapnel_burst') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  <circle cx={pTo.sx} cy={pTo.sy - 16} r="28" fill="rgba(249,115,22,0.45)" className="animate-kick-stamp" />
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 5) * 50;
                    return (
                      <g key={`${fx.id}-sh-${idx}`} transform={`translate(${tp.sx}, ${tp.sy - 6})`}>
                        <ellipse cx="0" cy="8" rx="22" ry="9" fill="rgba(234,88,12,0.34)" stroke="#fde047" strokeWidth="1.8" className="animate-ring-expand" style={{ animationDelay: `${delay}ms` }} />
                        <g className="animate-kunai-drop" style={{ animationDelay: `${delay}ms` }}>
                          <polygon points="0,-4 -5,-14 3,-18 7,-9" fill="#475569" stroke="#f97316" strokeWidth="1.5" strokeLinejoin="round" />
                          <polygon points="-9,-10 -14,-18 -6,-22 -3,-15" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.2" strokeLinejoin="round" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'hourglass_time') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  <ellipse cx="0" cy="20" rx="34" ry="14" fill="rgba(250,204,21,0.22)" stroke="#38bdf8" strokeWidth="2.6" strokeDasharray="6 4" className="animate-ring-expand" />
                  <g transform="translate(0, -18)" className="animate-hourglass-flip">
                    {/* Brass caps */}
                    <rect x="-15" y="-22" width="30" height="4.5" rx="2" fill="#f59e0b" stroke="#451a03" strokeWidth="1.6" />
                    <rect x="-15" y="17.5" width="30" height="4.5" rx="2" fill="#f59e0b" stroke="#451a03" strokeWidth="1.6" />
                    {/* Glass bulbs */}
                    <path d="M-12,-17.5 L12,-17.5 L2,0 L12,17.5 L-12,17.5 L-2,0 Z" fill="rgba(56,189,248,0.32)" stroke="#fef08a" strokeWidth="2" strokeLinejoin="round" />
                    {/* Glowing amber sand */}
                    <polygon points="-8,-14 8,-14 0,-3" fill="#fbbf24" />
                    <polygon points="-8,15 8,15 0,6" fill="#f59e0b" />
                  </g>
                  {/* Falling golden sand motes */}
                  <circle cx="-4" cy="-6" r="2.6" fill="#fef08a" className="animate-sand-fall" />
                  <circle cx="4" cy="-10" r="2.2" fill="#fbbf24" className="animate-sand-fall" style={{ animationDelay: '140ms' }} />
                  <circle cx="0" cy="-14" r="2.8" fill="#38bdf8" className="animate-sand-fall" style={{ animationDelay: '260ms' }} />
                </g>
              );
            }

            if (fx.kind === 'astral_rift') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  <ellipse cx="0" cy="20" rx="40" ry="16" fill="rgba(14,165,233,0.22)" stroke="#a855f7" strokeWidth="2.8" className="animate-molino-ring" />
                  {/* Jagged dimensional tear */}
                  <g className="animate-rift-crack">
                    <polygon points="0,-54 -14,-18 -6,2 -18,22 0,44 16,14 6,-4 18,-26" fill="#0f172a" stroke="#38bdf8" strokeWidth="3.2" strokeLinejoin="round" />
                    <polygon points="0,-42 -7,-16 -2,2 -8,18 0,32 8,12 2,-4 9,-22" fill="#a855f7" opacity="0.72" />
                    <line x1="0" y1="-44" x2="0" y2="34" stroke="#e0f2fe" strokeWidth="2.8" strokeLinecap="round" />
                  </g>
                  <circle cx="0" cy="-8" r="28" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="8 6" className="animate-blizzard-swirl" />
                </g>
              );
            }

            if (fx.kind === 'blizzard_storm') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              const isAlch = fx.element === 'water';
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 5) * 45;
                    return (
                      <g key={`${fx.id}-bz-${idx}`} transform={`translate(${tp.sx}, ${tp.sy - 10})`}>
                        <ellipse cx="0" cy="10" rx="28" ry="12" fill={isAlch ? 'rgba(14,165,233,0.3)' : 'rgba(186,230,253,0.32)'} stroke="#e0f2fe" strokeWidth="1.8" className="animate-ring-expand" style={{ animationDelay: `${delay}ms` }} />
                        <g className="animate-blizzard-swirl" style={{ animationDelay: `${delay}ms` }}>
                          <path d="M-16,0 Q0,-16 16,0 Q0,16 -16,0" fill="none" stroke="#e0f2fe" strokeWidth="2.6" strokeLinecap="round" />
                          {/* Snowflake star */}
                          <path d="M0,-12 L0,12 M-12,0 L12,0 M-8,-8 L8,8 M8,-8 L-8,8" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
                          <circle cx="-12" cy="-14" r="3" fill="#ffffff" />
                          <circle cx="13" cy="10" r="2.6" fill="#38bdf8" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'solar_flare') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 4) * 55;
                    return (
                      <g key={`${fx.id}-sf-${idx}`} transform={`translate(${tp.sx}, ${tp.sy})`}>
                        {/* Descending solar beam */}
                        <g transform="translate(0, -148)" className="animate-solar-beam" style={{ animationDelay: `${delay}ms` }}>
                          <rect x="-18" y="0" width="36" height="154" rx="10" fill="rgba(251,146,60,0.42)" />
                          <rect x="-8" y="0" width="16" height="154" rx="6" fill="#fef08a" opacity="0.95" />
                        </g>
                        {/* Solar corona ring */}
                        <ellipse cx="0" cy="2" rx="30" ry="12" fill="rgba(245,158,11,0.36)" stroke="#fef08a" strokeWidth="2.6" className="animate-ring-expand" style={{ animationDelay: `${delay + 80}ms` }} />
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'seismic_spikes') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 5) * 45;
                    return (
                      <g key={`${fx.id}-sp-${idx}`} transform={`translate(${tp.sx}, ${tp.sy + 2})`}>
                        <ellipse cx="0" cy="2" rx="24" ry="10" fill="rgba(120,53,15,0.36)" stroke="#fbbf24" strokeWidth="1.8" className="animate-ring-expand" style={{ animationDelay: `${delay}ms` }} />
                        <g className="animate-spike-erupt" style={{ animationDelay: `${delay}ms` }}>
                          <polygon points="-16,2 -9,-26 -1,2" fill="#92400e" stroke="#fde68a" strokeWidth="1.4" strokeLinejoin="round" />
                          <polygon points="-8,4 0,-42 10,4" fill="#b45309" stroke="#fef08a" strokeWidth="1.6" strokeLinejoin="round" />
                          <polygon points="4,2 11,-24 18,2" fill="#78350f" stroke="#fde68a" strokeWidth="1.4" strokeLinejoin="round" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'wind_cyclone_slash') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 5) * 40;
                    return (
                      <g key={`${fx.id}-wc-${idx}`} transform={`translate(${tp.sx}, ${tp.sy - 14})`}>
                        <ellipse cx="0" cy="14" rx="30" ry="12" fill="rgba(16,185,129,0.22)" stroke="#a7f3d0" strokeWidth="2.4" className="animate-molino-ring" style={{ animationDelay: `${delay}ms` }} />
                        <g className="animate-blizzard-swirl" style={{ animationDelay: `${delay}ms` }}>
                          <path d="M-24,-6 Q0,-22 24,-2" fill="none" stroke="#ecfdf5" strokeWidth="3.6" strokeLinecap="round" />
                          <path d="M-20,6 Q0,20 22,2" fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
                          <path d="M-12,-14 Q6,-6 14,12" fill="none" stroke="#6ee7b7" strokeWidth="2.2" strokeLinecap="round" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'kick_arc') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 18})`} pointerEvents="none">
                  <ellipse cx="0" cy="16" rx="34" ry="14" fill="rgba(225,29,72,0.24)" stroke="#fda4af" strokeWidth="2.6" className="animate-molino-ring" />
                  <g className="animate-blizzard-swirl">
                    <path d="M-30,-8 A30,30 0 0,1 26,-12" fill="none" stroke="#e11d48" strokeWidth="8" strokeLinecap="round" />
                    <path d="M-30,-8 A30,30 0 0,1 26,-12" fill="none" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
                    <path d="M28,10 A30,30 0 0,1 -26,12" fill="none" stroke="#fb7185" strokeWidth="6.5" strokeLinecap="round" />
                  </g>
                  <circle cx="0" cy="-2" r="14" fill="none" stroke="#ffffff" strokeWidth="2.2" className="animate-kick-stamp" />
                </g>
              );
            }

            if (fx.kind === 'aura_shield_dome') {
              const strokeCol =
                fx.element === 'fire'
                  ? '#fb7185'
                  : fx.element === 'water'
                    ? '#38bdf8'
                    : fx.element === 'earth'
                      ? '#a3e635'
                      : '#6ee7b7';
              const fillCol =
                fx.element === 'fire'
                  ? 'rgba(225,29,72,0.2)'
                  : fx.element === 'water'
                    ? 'rgba(14,165,233,0.22)'
                    : fx.element === 'earth'
                      ? 'rgba(132,204,22,0.2)'
                      : 'rgba(16,185,129,0.2)';
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  <g className="animate-dome-shimmer">
                    <circle cx="0" cy="0" r="32" fill={fillCol} stroke={strokeCol} strokeWidth="3.2" />
                    <ellipse cx="0" cy="0" rx="32" ry="12" fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.7" />
                    <ellipse cx="0" cy="20" rx="34" ry="13" fill="none" stroke={strokeCol} strokeWidth="2.4" className="animate-ring-expand" />
                    {/* Top crest sparkle */}
                    <path d="M0,-38 L3,-32 L9,-29 L3,-26 L0,-20 L-3,-26 L-9,-29 L-3,-32 Z" fill="#fef08a" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'cannon_rain') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 5) * 60;
                    return (
                      <g key={`${fx.id}-cr-${idx}`} transform={`translate(${tp.sx}, ${tp.sy})`}>
                        <ellipse cx="0" cy="4" rx="22" ry="9" fill="rgba(15,23,42,0.34)" stroke="#f97316" strokeWidth="2" className="animate-ring-expand" style={{ animationDelay: `${delay + 260}ms` }} />
                        <g className="animate-spear-drop" style={{ animationDelay: `${delay}ms` }}>
                          {/* Fiery smoke trail */}
                          <line x1="0" y1="-64" x2="0" y2="-10" stroke="#fb923c" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
                          {/* Heavy lead cannonball */}
                          <circle cx="0" cy="-6" r="10.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
                          <circle cx="-3.5" cy="-9.5" r="3" fill="#e2e8f0" opacity="0.7" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'spore_rain') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 6) * 48;
                    return (
                      <g key={`${fx.id}-spr-${idx}`} transform={`translate(${tp.sx}, ${tp.sy})`}>
                        <ellipse cx="0" cy="4" rx="24" ry="10" fill="rgba(132,204,22,0.3)" stroke="#a855f7" strokeWidth="1.8" className="animate-ring-expand" style={{ animationDelay: `${delay + 280}ms` }} />
                        <g className="animate-spore-drop" style={{ animationDelay: `${delay}ms` }}>
                          <circle cx="0" cy="-14" r="6" fill="#a3e635" stroke="#581c87" strokeWidth="1.4" />
                          <circle cx="-8" cy="-26" r="4.5" fill="#c084fc" />
                          <circle cx="8" cy="-22" r="3.8" fill="#bef264" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'harpoon_shot') {
              const ang = (Math.atan2(pTo.sy - pFrom.sy, pTo.sx - pFrom.sx) * 180) / Math.PI;
              const beamColor =
                fx.element === 'air'
                  ? '#22d3ee'
                  : fx.element === 'earth'
                    ? '#f59e0b'
                    : '#5eead4';
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Taut rope cable + energy wake */}
                  <line x1={pFrom.sx} y1={pFrom.sy - 24} x2={pTo.sx} y2={pTo.sy - 22} stroke={beamColor} strokeWidth="7" strokeLinecap="round" opacity="0.4" strokeDasharray="180" className="animate-needle-zip" />
                  <line x1={pFrom.sx} y1={pFrom.sy - 24} x2={pTo.sx} y2={pTo.sy - 22} stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="180" className="animate-needle-zip" />
                  {/* Articulated brass harpoon spearhead */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 22}) rotate(${ang})`}>
                    <g className="animate-kick-stamp">
                      <line x1="-26" y1="0" x2="8" y2="0" stroke="#92400e" strokeWidth="3.8" strokeLinecap="round" />
                      <polygon points="20,0 4,-7 8,0 4,7" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.4" strokeLinejoin="round" />
                    </g>
                  </g>
                  <ellipse cx={pTo.sx} cy={pTo.sy - 4} rx="28" ry="12" fill="none" stroke={beamColor} strokeWidth="2.6" className="animate-ring-expand" />
                </g>
              );
            }

            if (fx.kind === 'buoy_deploy') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 6})`} pointerEvents="none">
                  <ellipse cx="0" cy="6" rx="44" ry="18" fill="rgba(34,211,238,0.22)" stroke="#67e8f9" strokeWidth="2.8" className="animate-howl-wave" />
                  <ellipse cx="0" cy="6" rx="32" ry="13" fill="none" stroke="#fef08a" strokeWidth="2" className="animate-ring-expand" />
                  <g className="animate-spear-drop">
                    <circle cx="0" cy="-16" r="10" fill="#d97706" stroke="#292524" strokeWidth="1.8" />
                    <circle cx="0" cy="-16" r="5.5" fill="#22d3ee" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'anchor_drop') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 4})`} pointerEvents="none">
                  <ellipse cx="0" cy="6" rx="46" ry="19" fill="rgba(245,158,11,0.26)" stroke="#fcd34d" strokeWidth="3" className="animate-ring-expand" />
                  <g className="animate-spear-drop">
                    <line x1="0" y1="-44" x2="0" y2="2" stroke="#92400e" strokeWidth="5.5" strokeLinecap="round" />
                    <line x1="-14" y1="-34" x2="14" y2="-34" stroke="#d97706" strokeWidth="4" strokeLinecap="round" />
                    <path d="M-18,-8 Q-12,10 0,8 Q12,10 18,-8" fill="none" stroke="#fef08a" strokeWidth="4" strokeLinecap="round" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'abyss_torrent') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = (idx % 5) * 45;
                    return (
                      <g key={`${fx.id}-at-${idx}`} transform={`translate(${tp.sx}, ${tp.sy - 10})`}>
                        <ellipse cx="0" cy="10" rx="34" ry="14" fill="rgba(13,148,136,0.34)" stroke="#67e8f9" strokeWidth="2.4" className="animate-molino-ring" style={{ animationDelay: `${delay}ms` }} />
                        <g className="animate-blizzard-swirl" style={{ animationDelay: `${delay}ms` }}>
                          <path d="M-22,0 A22,22 0 0,1 22,0" fill="none" stroke="#22d3ee" strokeWidth="4.2" strokeLinecap="round" />
                          <path d="M22,4 A20,20 0 0,1 -20,4" fill="none" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'shark_fin_rush') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.from, fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy}
                    x2={pTo.sx}
                    y2={pTo.sy}
                    stroke="#0284c7"
                    strokeWidth="22"
                    strokeLinecap="round"
                    opacity="0.38"
                    className="animate-portal-pulse"
                  />
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy}
                    x2={pTo.sx}
                    y2={pTo.sy}
                    stroke="#bae6fd"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="16 10"
                    className="animate-needle-zip"
                  />
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    const delay = idx * 45;
                    return (
                      <g key={`${fx.id}-sf-${idx}`} transform={`translate(${tp.sx}, ${tp.sy})`}>
                        <ellipse cx="0" cy="4" rx="26" ry="10" fill="rgba(14,165,233,0.34)" stroke="#e0f2fe" strokeWidth="2" className="animate-ring-expand" style={{ animationDelay: `${delay}ms` }} />
                        <g className="animate-spear-drop" style={{ animationDelay: `${delay}ms` }}>
                          <path d="M-12,4 C-10,-14 -2,-26 8,-28 C4,-16 6,-6 14,4 Z" fill="#334155" stroke="#bae6fd" strokeWidth="1.9" strokeLinejoin="round" />
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'shark_ambush_drop') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 6})`} pointerEvents="none">
                  <ellipse cx="0" cy="8" rx="54" ry="22" fill="rgba(14,116,144,0.42)" stroke="#38bdf8" strokeWidth="3.2" className="animate-howl-wave" />
                  <ellipse cx="0" cy="8" rx="38" ry="15" fill="none" stroke="#e0f2fe" strokeWidth="2.8" className="animate-ring-expand" />
                  <g className="animate-glacial-slam">
                    {/* Crashing water pillar */}
                    <path d="M-28,8 L-18,-58 L0,-76 L18,-58 L28,8 Z" fill="#0ea5e9" fillOpacity="0.48" stroke="#e0f2fe" strokeWidth="2.2" />
                    {/* Giant descending shark jaws */}
                    <path d="M-26,-42 Q0,-10 26,-42" fill="none" stroke="#475569" strokeWidth="7" strokeLinecap="round" />
                    <path d="M-22,-38 L-15,-22 L-8,-35 L0,-18 L8,-35 L15,-22 L22,-38" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M-24,4 Q0,-22 24,4" fill="none" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
                    <path d="M-20,0 L-13,-14 L-6,-2 L0,-17 L6,-2 L13,-14 L20,0" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'shark_bite') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`} pointerEvents="none">
                  <ellipse cx="0" cy="14" rx="30" ry="12" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" strokeWidth="2.4" className="animate-ring-expand" />
                  <g className="animate-kick-stamp">
                    <path d="M-24,-18 Q0,-36 24,-18" fill="none" stroke="#334155" strokeWidth="5.5" strokeLinecap="round" />
                    <path d="M-20,-18 L-13,-4 L-6,-17 L0,-2 L6,-17 L13,-4 L20,-18" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
                    <path d="M-24,14 Q0,30 24,14" fill="none" stroke="#334155" strokeWidth="5.5" strokeLinecap="round" />
                    <path d="M-20,14 L-13,0 L-6,13 L0,-2 L6,13 L13,0 L20,14" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'typhoon_vortex') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Giant central swirling ocean typhoon cyclone */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 10})`}>
                    <ellipse cx="0" cy="12" rx="112" ry="46" fill="rgba(14,116,144,0.34)" stroke="#67e8f9" strokeWidth="3.2" className="animate-molino-ring" />
                    <ellipse cx="0" cy="12" rx="76" ry="30" fill="rgba(56,189,248,0.28)" stroke="#fef08a" strokeWidth="2.6" className="animate-ring-expand" />
                    <g className="animate-blizzard-swirl">
                      <path d="M-78,0 A78,34 0 0,1 78,0" fill="none" stroke="#38bdf8" strokeWidth="6.5" strokeLinecap="round" />
                      <path d="M72,10 A64,26 0 0,1 -72,10" fill="none" stroke="#e0f2fe" strokeWidth="4.5" strokeLinecap="round" />
                      <path d="M-46,-26 A46,20 0 0,1 46,-26" fill="none" stroke="#67e8f9" strokeWidth="5.2" strokeLinecap="round" />
                      <path d="M-24,-52 A24,10 0 0,1 24,-52" fill="none" stroke="#fef08a" strokeWidth="3.4" strokeLinecap="round" />
                    </g>
                  </g>
                  {tiles.filter((_, idx) => idx % 2 === 0).map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    return (
                      <ellipse
                        key={`${fx.id}-tv-${idx}`}
                        cx={tp.sx}
                        cy={tp.sy + 2}
                        rx="26"
                        ry="10"
                        fill="none"
                        stroke="#bae6fd"
                        strokeWidth="2"
                        className="animate-ring-expand"
                        style={{ animationDelay: `${(idx % 5) * 40}ms` }}
                      />
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'ink_blast') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 28}
                    x2={pTo.sx}
                    y2={pTo.sy - 12}
                    stroke="#3b0764"
                    strokeWidth="9"
                    strokeLinecap="round"
                    opacity="0.7"
                    className="animate-needle-zip"
                  />
                  {tiles.map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    return (
                      <g key={`${fx.id}-ink-${idx}`} transform={`translate(${tp.sx}, ${tp.sy})`}>
                        <ellipse cx="0" cy="2" rx="30" ry="13" fill="#1e1b4b" fillOpacity="0.65" stroke="#a855f7" strokeWidth="2.2" className="animate-ring-expand" style={{ animationDelay: `${(idx % 5) * 40}ms` }} />
                        <circle cx="-10" cy="-6" r="5" fill="#0f172a" stroke="#67e8f9" strokeWidth="1" className="animate-portal-pulse" />
                        <circle cx="12" cy="-2" r="4" fill="#3b0764" stroke="#c084fc" strokeWidth="1" className="animate-portal-pulse" />
                      </g>
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'giant_cannon_blast') {
              const tiles = fx.via && fx.via.length > 0 ? fx.via : [fx.to];
              return (
                <g key={fx.id} pointerEvents="none">
                  {/* Giant arcing iron cannonball streak */}
                  <line
                    x1={pFrom.sx}
                    y1={pFrom.sy - 24}
                    x2={pTo.sx}
                    y2={pTo.sy - 10}
                    stroke="#f97316"
                    strokeWidth="14"
                    strokeLinecap="round"
                    opacity="0.48"
                    className="animate-needle-zip"
                  />
                  {/* Massive explosion crater across diamond3 */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 4})`}>
                    <ellipse cx="0" cy="8" rx="116" ry="48" fill="rgba(234,88,12,0.34)" stroke="#fde047" strokeWidth="3.6" className="animate-molino-ring" />
                    <ellipse cx="0" cy="8" rx="76" ry="30" fill="rgba(251,146,60,0.45)" stroke="#fef08a" strokeWidth="2.8" className="animate-ring-expand" />
                    <g className="animate-glacial-slam">
                      <circle cx="0" cy="-24" r="32" fill="#1c1917" stroke="#f97316" strokeWidth="4.2" />
                      <circle cx="-10" cy="-34" r="9" fill="#57534e" opacity="0.65" />
                      <circle cx="8" cy="-14" r="7" fill="#ef4444" opacity="0.8" />
                    </g>
                  </g>
                  {tiles.filter((_, idx) => idx % 2 === 0).map((t, idx) => {
                    const tp = isoToScreen(t.x, t.y);
                    return (
                      <ellipse
                        key={`${fx.id}-gcb-${idx}`}
                        cx={tp.sx}
                        cy={tp.sy + 2}
                        rx="24"
                        ry="10"
                        fill="rgba(249,115,22,0.28)"
                        stroke="#fde047"
                        strokeWidth="1.8"
                        className="animate-ring-expand"
                        style={{ animationDelay: `${(idx % 5) * 35}ms` }}
                      />
                    );
                  })}
                </g>
              );
            }

            if (fx.kind === 'reaction_glacial') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 6})`} pointerEvents="none">
                  {/* Frozen ground ring */}
                  <ellipse cx="0" cy="8" rx="40" ry="16" fill="rgba(56,189,248,0.34)" stroke="#e0f2fe" strokeWidth="3.2" className="animate-molino-ring" />
                  {/* Giant crashing glacial ice monolith */}
                  <g className="animate-glacial-slam">
                    <polygon points="-24,6 -16,-36 0,-64 18,-34 25,6 0,14" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="2.4" strokeLinejoin="round" />
                    <polygon points="0,-64 18,-34 25,6 0,14" fill="#0284c7" opacity="0.48" />
                    <polygon points="-10,-12 -4,-44 0,-56 2,-10" fill="#f0f9ff" opacity="0.72" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'reaction_magma') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 4})`} pointerEvents="none">
                  {/* Molten fissure crack */}
                  <ellipse cx="0" cy="6" rx="42" ry="17" fill="rgba(234,88,12,0.38)" stroke="#fdba74" strokeWidth="3.2" className="animate-molino-ring" />
                  {/* Erupting magma boulders & lava jets */}
                  <g className="animate-magma-erupt">
                    <polygon points="-24,10 -14,-22 0,-42 14,-20 26,10" fill="#ea580c" stroke="#fef08a" strokeWidth="2.2" strokeLinejoin="round" />
                    <polygon points="-10,10 -4,-28 6,-12 12,10" fill="#facc15" opacity="0.9" />
                    <circle cx="-18" cy="-26" r="5" fill="#7c2d12" stroke="#fdba74" strokeWidth="1.4" />
                    <circle cx="19" cy="-22" r="4.5" fill="#7c2d12" stroke="#fdba74" strokeWidth="1.4" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'reaction_storm') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 14})`} pointerEvents="none">
                  <ellipse cx="0" cy="18" rx="44" ry="17" fill="rgba(56,189,248,0.2)" stroke="#fde047" strokeWidth="3" className="animate-molino-ring" />
                  <path d="M-4,-86 L-14,-44 L4,-40 L-10,-8 L12,-14 L-2,18" fill="none" stroke="#38bdf8" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" className="animate-kick-stamp" />
                  <path d="M-4,-86 L-14,-44 L4,-40 L-10,-8 L12,-14 L-2,18" fill="none" stroke="#fef08a" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" className="animate-kick-stamp" />
                </g>
              );
            }

            if (fx.kind === 'reaction_inferno') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 6})`} pointerEvents="none">
                  <ellipse cx="0" cy="6" rx="46" ry="19" fill="rgba(239,68,68,0.34)" stroke="#fde047" strokeWidth="3.2" className="animate-molino-ring" />
                  <g className="animate-molino-swirl">
                    <ellipse cx="0" cy="-10" rx="34" ry="16" fill="none" stroke="#ef4444" strokeWidth="7" strokeDasharray="34 18" />
                    <ellipse cx="0" cy="-28" rx="24" ry="12" fill="none" stroke="#fb923c" strokeWidth="5" strokeDasharray="24 14" />
                    <ellipse cx="0" cy="-42" rx="14" ry="8" fill="none" stroke="#fef08a" strokeWidth="3.5" strokeDasharray="16 10" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'reaction_sandstorm') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 10})`} pointerEvents="none">
                  <ellipse cx="0" cy="8" rx="42" ry="17" fill="rgba(217,119,6,0.28)" stroke="#fcd34d" strokeWidth="2.8" className="animate-molino-ring" />
                  <g className="animate-molino-swirl">
                    <ellipse cx="0" cy="-6" rx="36" ry="15" fill="none" stroke="#d97706" strokeWidth="6" strokeDasharray="28 18" />
                    <ellipse cx="0" cy="-22" rx="26" ry="11" fill="none" stroke="#fde68a" strokeWidth="4" strokeDasharray="20 14" />
                    <polygon points="-24,-14 -18,-20 -14,-12" fill="#92400e" />
                    <polygon points="22,-8 28,-14 24,-4" fill="#92400e" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'ofuscacion_kamehameha') {
              const cx = pFrom.sx;
              const cy = pFrom.sy - 26;
              const ex = pTo.sx;
              const ey = pTo.sy - 22;
              // Fire the Kamehameha beam either into the first portal in chain or a conjured portal in front of Lira
              const hasVia = fx.via && fx.via.length > 0;
              const entryScreen = hasVia ? isoToScreen(fx.via![0].x, fx.via![0].y) : null;
              const dxDir = (entryScreen ? entryScreen.sx : ex) - cx;
              const dyDir = (entryScreen ? entryScreen.sy - 26 : ey) - cy;
              const dirLen = Math.max(1, Math.hypot(dxDir, dyDir));
              const beamTargetX = entryScreen ? entryScreen.sx : cx + (dxDir / dirLen) * Math.min(82, dirLen * 0.55);
              const beamTargetY = entryScreen ? entryScreen.sy - 26 : cy + (dyDir / dirLen) * Math.min(82, dirLen * 0.55);
              const bDx = beamTargetX - cx;
              const bDy = beamTargetY - cy;
              const bLen = Math.max(38, Math.hypot(bDx, bDy));
              const bAngle = (Math.atan2(bDy, bDx) * 180) / Math.PI;

              const overheadPortals = [
                { ox: -42, oy: -102, delay: 120 },
                { ox: -18, oy: -124, delay: 200 },
                { ox: 6, oy: -116, delay: 270 },
                { ox: 28, oy: -126, delay: 340 },
                { ox: 44, oy: -98, delay: 420 },
              ];

              return (
                <g key={fx.id}>
                  {/* Stage 1: Kamehameha Wakfu energy charge + colossal beam into caster's portal */}
                  <g transform={`translate(${cx}, ${cy}) rotate(${bAngle})`}>
                    <g className="animate-wakfu-beam">
                      {/* Outer blue energy sheath */}
                      <rect x="0" y="-17" width={bLen} height="34" rx="16" fill="#0284c7" opacity="0.58" />
                      {/* Mid celeste beam */}
                      <rect x="0" y="-11" width={bLen} height="22" rx="10" fill="#22d3ee" opacity="0.92" />
                      {/* White-hot Wakfu core */}
                      <rect x="0" y="-5" width={bLen} height="10" rx="5" fill="#ffffff" />
                      {/* Swirling pressure rings around Kamehameha wave */}
                      <ellipse cx={bLen * 0.3} cy="0" rx="5" ry="20" fill="none" stroke="#e0f2fe" strokeWidth="2.4" opacity="0.9" />
                      <ellipse cx={bLen * 0.65} cy="0" rx="5" ry="18" fill="none" stroke="#67e8f9" strokeWidth="2.2" opacity="0.85" />
                    </g>
                    {/* Charging Wakfu energy sphere in Lira's hands */}
                    <circle cx="0" cy="0" r="18" fill="rgba(34,211,238,0.48)" stroke="#e0f2fe" strokeWidth="2.4" className="animate-ring-expand" />
                    <circle cx="0" cy="0" r="10" fill="#ffffff" className="animate-projectile-pop" />
                  </g>

                  {/* Entry portal swallowing the Kamehameha beam */}
                  <g transform={`translate(${beamTargetX}, ${beamTargetY})`} className="animate-wakfu-portal-pop">
                    <ellipse cx="0" cy="0" rx="16" ry="30" fill="rgba(8,145,178,0.55)" stroke="#67e8f9" strokeWidth="3.5" />
                    <ellipse cx="0" cy="0" rx="9" ry="21" fill="#e0f2fe" opacity="0.82" />
                  </g>

                  {/* Stage 2: Multiple portals burst open ABOVE the enemy raining Wakfu lightning bolts! */}
                  {overheadPortals.map((op, idx) => {
                    const px = ex + op.ox;
                    const py = ey + op.oy;
                    const boltMidX = px + (ex - px) * 0.45 + (idx % 2 === 0 ? -9 : 9);
                    const boltMidY = py + (ey - py) * 0.48;
                    const boltPath = `M${px},${py + 4} L${boltMidX},${boltMidY} L${ex + (idx - 2) * 5},${ey - 10} L${ex + (idx - 2) * 3},${ey + 8}`;
                    return (
                      <g key={idx}>
                        <g
                          transform={`translate(${px}, ${py})`}
                          className="animate-wakfu-portal-pop"
                          style={{ animationDelay: `${op.delay}ms` }}
                        >
                          <ellipse cx="0" cy="0" rx="19" ry="8.5" fill="#083344" stroke="#22d3ee" strokeWidth="2.8" />
                          <ellipse cx="0" cy="0" rx="13" ry="5.5" fill="#67e8f9" opacity="0.92" />
                          <ellipse cx="0" cy="0" rx="6.5" ry="2.6" fill="#ffffff" />
                        </g>
                        {/* Jagged Wakfu ray bolt shooting straight down from overhead portal onto enemy */}
                        <g className="animate-wakfu-rain-bolt" style={{ animationDelay: `${op.delay + 55}ms` }}>
                          <path
                            d={boltPath}
                            fill="none"
                            stroke="#0284c7"
                            strokeWidth="12"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            opacity="0.5"
                          />
                          <path
                            d={boltPath}
                            fill="none"
                            stroke="#67e8f9"
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d={boltPath}
                            fill="none"
                            stroke="#ffffff"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </g>
                      </g>
                    );
                  })}

                  {/* Thunderous Wakfu impact rings at enemy's position */}
                  <g transform={`translate(${ex}, ${ey + 14})`}>
                    <ellipse cx="0" cy="0" rx="44" ry="20" fill="rgba(34,211,238,0.22)" stroke="#67e8f9" strokeWidth="3.6" className="animate-ring-expand" style={{ animationDelay: '240ms' }} />
                    <ellipse cx="0" cy="0" rx="28" ry="12" fill="none" stroke="#ffffff" strokeWidth="2.4" className="animate-ring-expand" style={{ animationDelay: '340ms' }} />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'dimensional_tornado') {
              const cx = pTo.sx;
              const cy = pTo.sy;
              const bands = [
                { y: -116, rx: 46, ry: 12, color: '#0284c7', delay: 40 },
                { y: -98, rx: 41, ry: 10.5, color: '#0891b2', delay: 75 },
                { y: -80, rx: 35, ry: 9.5, color: '#22d3ee', delay: 110 },
                { y: -62, rx: 29, ry: 8.5, color: '#67e8f9', delay: 145 },
                { y: -44, rx: 24, ry: 7.5, color: '#a5f3fc', delay: 180 },
                { y: -26, rx: 20, ry: 6.5, color: '#e0f2fe', delay: 210 },
                { y: -8, rx: 32, ry: 11, color: '#67e8f9', delay: 240 },
              ];
              return (
                <g key={fx.id} transform={`translate(${cx}, ${cy})`}>
                  {/* Giant glowing cyan vortex ground rings pulling enemies inward */}
                  <ellipse cx="0" cy="4" rx="74" ry="30" fill="rgba(34,211,238,0.16)" stroke="#67e8f9" strokeWidth="3" className="animate-storm-ring" />
                  <ellipse cx="0" cy="4" rx="48" ry="20" fill="none" stroke="#e0f2fe" strokeWidth="2.2" className="animate-storm-ring" style={{ animationDelay: '160ms' }} />

                  {/* Towering translucent celeste cyclone cone descending from giant portal */}
                  <polygon
                    points="-52,-128 52,-128 20,4 -20,4"
                    fill="rgba(34,211,238,0.28)"
                    className="animate-tornado-portal"
                  />
                  <polygon
                    points="-32,-128 32,-128 11,4 -11,4"
                    fill="rgba(224,242,254,0.34)"
                    className="animate-tornado-portal"
                  />

                  {/* Stacked spinning elliptical tornado bands */}
                  {bands.map((b, idx) => (
                    <g
                      key={idx}
                      transform={`translate(0, ${b.y})`}
                      className="animate-tornado-band"
                      style={{ animationDelay: `${b.delay}ms` }}
                    >
                      <ellipse
                        cx="0"
                        cy="0"
                        rx={b.rx}
                        ry={b.ry}
                        fill="none"
                        stroke={b.color}
                        strokeWidth={idx % 2 === 0 ? 5.5 : 4}
                        opacity="0.92"
                      />
                      <ellipse
                        cx="0"
                        cy="0"
                        rx={b.rx * 0.72}
                        ry={b.ry * 0.65}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                        opacity="0.72"
                      />
                    </g>
                  ))}

                  {/* Spiraling high-speed celeste wind ribbons twisting down the funnel */}
                  <path
                    d="M-46,-116 C40,-96 -34,-68 28,-42 C-24,-22 24,-8 -8,6"
                    fill="none"
                    stroke="#e0f2fe"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    className="animate-tornado-ribbon"
                  />
                  <path
                    d="M44,-112 C-38,-90 36,-62 -26,-36 C28,-16 -22,-2 12,8"
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                    className="animate-tornado-ribbon"
                    style={{ animationDelay: '120ms' }}
                  />

                  {/* GIANT dimensional portal tearing open high overhead */}
                  <g transform="translate(0, -130)" className="animate-tornado-portal">
                    <ellipse cx="0" cy="0" rx="64" ry="22" fill="#082f49" stroke="#22d3ee" strokeWidth="4.5" />
                    <ellipse cx="0" cy="0" rx="52" ry="17" fill="#0e7490" stroke="#a5f3fc" strokeWidth="2.8" strokeDasharray="14 8" className="animate-portal-spin" />
                    <ellipse cx="0" cy="0" rx="36" ry="11" fill="#67e8f9" opacity="0.9" />
                    <ellipse cx="0" cy="0" rx="18" ry="5.5" fill="#ffffff" />
                  </g>

                  {/* Swirling celeste energy shards orbiting the tornado */}
                  <polygon points="-42,-16 -36,-22 -30,-16 -36,-10" fill="#a5f3fc" className="animate-shard-rise" />
                  <polygon points="38,-32 43,-38 48,-32 43,-26" fill="#e0f2fe" className="animate-shard-rise" />
                  <polygon points="-26,-64 -21,-70 -16,-64 -21,-58" fill="#67e8f9" className="animate-shard-rise" />
                  <polygon points="28,-78 34,-84 40,-78 34,-72" fill="#ffffff" className="animate-shard-rise" />
                </g>
              );
            }

            if (fx.kind === 'elem_fireball') {
              const startX = pFrom.sx;
              const startY = pFrom.sy - 30;
              const endX = pTo.sx;
              const endY = pTo.sy - 14;
              const dx = endX - startX;
              const dy = endY - startY;
              const midX = startX + dx * 0.48;
              const midY = startY + dy * 0.42 - 96;
              return (
                <g key={fx.id}>
                  {/* Glowing parabolic ember trail */}
                  <path
                    d={`M${startX},${startY} Q${midX},${midY} ${endX},${endY}`}
                    pathLength={1}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="10"
                    strokeLinecap="round"
                    opacity="0.72"
                    className="animate-elem-fireball-trail"
                  />
                  <path
                    d={`M${startX},${startY} Q${midX},${midY} ${endX},${endY}`}
                    pathLength={1}
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="4"
                    strokeLinecap="round"
                    className="animate-elem-fireball-trail"
                  />
                  {/* Flying parabolic fireball projectile */}
                  <g
                    transform={`translate(${startX}, ${startY})`}
                    style={{ '--fx-dx': `${dx}px`, '--fx-dy': `${dy}px` } as React.CSSProperties}
                  >
                    <g className="animate-elem-fireball-x">
                      <g className="animate-elem-fireball-y">
                        <circle cx="0" cy="0" r="24" fill="rgba(234,88,12,0.34)" />
                        <path
                          d="M-18,-6 Q-8,-28 6,-18 Q18,-22 16,-4 Q28,8 10,16 Q0,24 -12,12 Q-26,6 -18,-6 Z"
                          fill="#dc2626"
                          stroke="#7c2d12"
                          strokeWidth="1.8"
                        />
                        <circle cx="0" cy="0" r="14" fill="#f97316" stroke="#fde047" strokeWidth="2.4" />
                        <circle cx="-1" cy="-2" r="7.5" fill="#fef08a" />
                        <circle cx="-2" cy="-3" r="3.5" fill="#ffffff" />
                      </g>
                    </g>
                  </g>
                  {/* Impact Area-of-Effect Explosion */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 6})`}>
                    <g className="animate-elem-fireball-blast">
                      {/* Wide AoE ground shockwave */}
                      <ellipse cx="0" cy="6" rx="108" ry="44" fill="rgba(234,88,12,0.26)" stroke="#fb923c" strokeWidth="4.2" />
                      <ellipse cx="0" cy="6" rx="76" ry="30" fill="rgba(250,204,21,0.3)" stroke="#fef08a" strokeWidth="3.2" />
                      {/* Jagged comic explosion burst */}
                      <path
                        d="M0,-62 L14,-28 L46,-46 L30,-14 L68,-12 L34,8 L56,30 L18,18 L8,42 L-6,18 L-42,34 L-24,8 L-64,-6 L-28,-16 L-44,-44 L-12,-28 Z"
                        fill="#ea580c"
                        stroke="#7c2d12"
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M0,-44 L10,-18 L32,-30 L20,-8 L46,-6 L22,6 L34,20 L10,12 L2,28 L-6,12 L-28,22 L-16,4 L-42,-6 L-18,-12 L-28,-28 L-8,-18 Z"
                        fill="#facc15"
                        stroke="#f97316"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                      <circle cx="0" cy="-4" r="16" fill="#fffbeb" />
                    </g>
                    {/* Rising blast embers */}
                    <g className="animate-elem-fireball-embers">
                      <circle cx="-46" cy="-12" r="5" fill="#fde047" stroke="#c2410c" strokeWidth="1.2" />
                      <circle cx="48" cy="-16" r="4.5" fill="#fb923c" stroke="#7c2d12" strokeWidth="1.2" />
                      <circle cx="-22" cy="-34" r="4" fill="#fef08a" />
                      <circle cx="24" cy="-38" r="5.5" fill="#f97316" stroke="#fef08a" strokeWidth="1.2" />
                      <circle cx="0" cy="-48" r="4" fill="#ffffff" />
                      <circle cx="-58" cy="4" r="3.5" fill="#ef4444" />
                      <circle cx="58" cy="2" r="3.5" fill="#fde047" />
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'elem_ice_lance') {
              const startX = pFrom.sx;
              const startY = pFrom.sy - 28;
              const endX = pTo.sx;
              const endY = pTo.sy - 18;
              const dx = endX - startX;
              const dy = endY - startY;
              const angle = Math.atan2(dy, dx) * (180 / Math.PI);
              return (
                <g key={fx.id}>
                  {/* Frost streak trail */}
                  <path
                    d={`M${startX},${startY} L${endX},${endY}`}
                    pathLength={1}
                    fill="none"
                    stroke="#7dd3fc"
                    strokeWidth="6"
                    strokeLinecap="round"
                    opacity="0.78"
                    className="animate-elem-ice-trail"
                  />
                  {/* Flying Ice Lance */}
                  <g
                    transform={`translate(${startX}, ${startY})`}
                    style={{ '--fx-dx': `${dx}px`, '--fx-dy': `${dy}px` } as React.CSSProperties}
                  >
                    <g className="animate-elem-ice-lance-fly">
                      <g transform={`rotate(${angle})`}>
                        {/* Trailing frost feathers */}
                        <polygon points="-58,-11 -36,-3 -52,0 -36,3 -58,11 -46,0" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.4" />
                        {/* Sleek crystalline spear body */}
                        <polygon points="-46,-4 26,-11 54,0 26,11 -46,4" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="2.2" strokeLinejoin="round" />
                        {/* Faceted ice highlight */}
                        <polygon points="-32,-1 26,-8 48,0 24,0" fill="#e0f2fe" opacity="0.88" />
                        <line x1="-42" y1="0" x2="48" y2="0" stroke="#ffffff" strokeWidth="2.2" />
                      </g>
                    </g>
                  </g>
                  {/* Impact Iceberg erupting around the enemy */}
                  <g transform={`translate(${pTo.sx}, ${pTo.sy + 8})`}>
                    <g className="animate-elem-iceberg">
                      {/* Cracked frozen ground */}
                      <ellipse cx="0" cy="2" rx="64" ry="26" fill="rgba(56,189,248,0.34)" stroke="#e0f2fe" strokeWidth="3.2" />
                      <path
                        d="M-42,6 L-18,0 L-28,-10 M44,4 L18,-2 L30,-10 M-8,18 L0,2 L12,16"
                        fill="none"
                        stroke="#bae6fd"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      {/* Rear deep-blue glacier spikes */}
                      <polygon points="-38,4 -28,-54 -8,-12" fill="#0284c7" stroke="#082f49" strokeWidth="2" strokeLinejoin="round" />
                      <polygon points="8,-10 28,-58 40,4" fill="#0369a1" stroke="#082f49" strokeWidth="2" strokeLinejoin="round" />
                      {/* Main towering translucent iceberg crystal encasing the enemy */}
                      <polygon
                        points="-34,6 -22,-42 -2,-78 20,-40 34,6 0,18"
                        fill="#38bdf8"
                        fillOpacity="0.72"
                        stroke="#e0f2fe"
                        strokeWidth="2.8"
                        strokeLinejoin="round"
                      />
                      {/* Bright icy bevel facets */}
                      <polygon points="-22,-42 -2,-78 2,-10 -34,6" fill="#bae6fd" fillOpacity="0.58" />
                      <polygon points="2,-10 20,-40 34,6 0,18" fill="#0ea5e9" fillOpacity="0.48" />
                      <polygon points="-8,-68 -2,-78 10,-46 0,-26" fill="#ffffff" fillOpacity="0.75" />
                      {/* Front sharp ice fangs */}
                      <polygon points="-46,8 -32,-24 -16,10" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="1.8" strokeLinejoin="round" />
                      <polygon points="16,10 34,-26 48,8" fill="#bae6fd" stroke="#0c4a6e" strokeWidth="1.8" strokeLinejoin="round" />
                      <polygon points="-14,14 -2,-28 12,14" fill="#e0f2fe" fillOpacity="0.72" stroke="#0284c7" strokeWidth="1.6" strokeLinejoin="round" />
                    </g>
                    {/* Shattering frost shards floating upward */}
                    <g className="animate-elem-iceberg-shards">
                      <polygon points="-40,-28 -34,-44 -28,-28 -34,-20" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.2" />
                      <polygon points="30,-34 36,-50 42,-34 36,-24" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.2" />
                      <polygon points="-10,-68 -5,-82 0,-68 -5,-60" fill="#ffffff" />
                      <polygon points="12,-58 18,-70 22,-58 18,-50" fill="#7dd3fc" />
                    </g>
                  </g>
                </g>
              );
            }

            if (fx.kind === 'elem_rock_pillar') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy + 6})`}>
                  <ellipse cx="0" cy="2" rx="48" ry="19" fill="rgba(132,204,22,0.22)" stroke="#bef264" strokeWidth="3" className="animate-ring-expand" />
                  <g className="animate-elem-rock-erupt">
                    <polygon points="-24,0 -16,-48 0,-64 16,-46 24,0" fill="#65a30d" stroke="#292524" strokeWidth="2.8" strokeLinejoin="round" />
                    <polygon points="-10,0 0,-64 11,0" fill="#a3e635" opacity="0.65" />
                    <polygon points="-36,4 -28,-24 -18,4" fill="#78716c" stroke="#292524" strokeWidth="2" />
                    <polygon points="18,4 29,-28 38,4" fill="#57534e" stroke="#292524" strokeWidth="2" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'elem_cyclone') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy})`}>
                  <ellipse cx="0" cy="2" rx="58" ry="24" fill="rgba(45,212,191,0.18)" stroke="#5eead4" strokeWidth="2.8" className="animate-storm-ring" />
                  {[
                    { y: -86, rx: 38, ry: 10, c: '#0d9488', d: 30 },
                    { y: -62, rx: 28, ry: 8, c: '#2dd4bf', d: 90 },
                    { y: -38, rx: 20, ry: 6.5, c: '#5eead4', d: 150 },
                    { y: -16, rx: 13, ry: 5, c: '#ccfbf1', d: 210 },
                  ].map((b, i) => (
                    <g key={i} transform={`translate(0, ${b.y})`} className="animate-tornado-band" style={{ animationDelay: `${b.d}ms` }}>
                      <ellipse cx="0" cy="0" rx={b.rx} ry={b.ry} fill="none" stroke={b.c} strokeWidth="4.6" />
                    </g>
                  ))}
                  <path
                    d="M-34,-86 C30,-68 -24,-42 18,-18 C-14,-4 10,4 -4,10"
                    fill="none"
                    stroke="#ccfbf1"
                    strokeWidth="2.8"
                    className="animate-tornado-ribbon"
                  />
                </g>
              );
            }

            if (fx.kind === 'elem_convergence') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 6})`}>
                  <ellipse cx="0" cy="6" rx="92" ry="38" fill="rgba(167,139,250,0.2)" stroke="#fde047" strokeWidth="3.6" className="animate-ring-expand" />
                  <g className="animate-elem-convergence">
                    {/* Prismatic four-element magic ring */}
                    <circle cx="0" cy="-16" r="52" fill="rgba(254,240,138,0.18)" stroke="#ffffff" strokeWidth="3.5" strokeDasharray="16 10" />
                    {/* 4 Elemental Orbs converging */}
                    <circle cx="0" cy="-68" r="14" fill="#f97316" stroke="#fef08a" strokeWidth="3" />
                    <circle cx="52" cy="-16" r="14" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="3" />
                    <circle cx="0" cy="36" r="14" fill="#84cc16" stroke="#ecfccb" strokeWidth="3" />
                    <circle cx="-52" cy="-16" r="14" fill="#2dd4bf" stroke="#ccfbf1" strokeWidth="3" />
                    {/* Central blinding star */}
                    <polygon
                      points="0,-54 11,-24 44,-16 12,-8 0,24 -12,-8 -44,-16 -11,-24"
                      fill="#fef08a"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'portal_burst') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 8})`}>
                  <ellipse cx="0" cy="0" rx="28" ry="14" fill="none" stroke="#67e8f9" strokeWidth="3.8" className="animate-ring-expand" />
                  <ellipse cx="0" cy="0" rx="18" ry="9" fill="none" stroke="#e0f2fe" strokeWidth="2.2" className="animate-ring-expand" />
                  <polygon
                    points="0,-16 6,-10 0,-4 -6,-10"
                    fill="#a5f3fc"
                    stroke="#0e7490"
                    strokeWidth="1.4"
                    className="animate-shard-rise"
                  />
                </g>
              );
            }

            if (fx.kind === 'heal') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 18})`}>
                  <ellipse cx="0" cy="10" rx="26" ry="12" fill="none" stroke="#86efac" strokeWidth="2.8" className="animate-ring-expand" />
                  <g className="animate-shard-rise">
                    <path d="M-12,-6 V-14 M-16,-10 H-8" stroke="#4ade80" strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M12,2 V-8 M7,-3 H17" stroke="#bbf7d0" strokeWidth="2.8" strokeLinecap="round" />
                  </g>
                </g>
              );
            }

            if (fx.kind === 'shield') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 22})`}>
                  <polygon
                    points="0,-24 21,-12 21,12 0,24 -21,12 -21,-12"
                    fill="none"
                    stroke="#93c5fd"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                    className="animate-ring-expand"
                  />
                  <polygon
                    points="0,-15 13,-7 13,7 0,15 -13,7 -13,-7"
                    fill="none"
                    stroke="#e0f2fe"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    className="animate-ring-expand"
                  />
                </g>
              );
            }

            // Griffin: Picotazo (sharp snapping beak strike + flying feathers)
            if (fx.kind === 'griffin_peck') {
              const dir = pTo.sx >= pFrom.sx ? 1 : -1;
              const featherColor = fx.element === 'earth' ? '#4ade80' : '#38bdf8';
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`}>
                  <circle cx="0" cy="0" r="18" fill="none" stroke={featherColor} strokeWidth="2.6" className="animate-ring-expand" />
                  <g transform={`scale(${dir}, 1)`}>
                    <g className="animate-griffin-peck">
                      {/* Sharp descending beak silhouette */}
                      <path
                        d="M-24,-22 L6,-4 L-2,6 L-28,-8 Z"
                        fill="#fbbf24"
                        stroke="#1c120d"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <path d="M-22,-16 L2,-3 L-8,0 Z" fill="#fef3c7" opacity="0.85" />
                      {/* Sharp lower jaw snap */}
                      <path d="M-20,-4 L2,4 L-12,10 Z" fill="#d97706" stroke="#1c120d" strokeWidth="1.6" />
                    </g>
                  </g>
                  {/* Tiny impact feathers */}
                  <g className="animate-griffin-feathers">
                    <path d="M-12,-6 Q-20,-16 -10,-20 Q-4,-12 -12,-6 Z" fill={featherColor} stroke="#1c120d" strokeWidth="1" />
                    <path d="M10,-8 Q22,-14 16,-24 Q6,-16 10,-8 Z" fill="#fef9c3" stroke="#1c120d" strokeWidth="1" />
                    <path d="M4,6 Q14,0 18,-8 Q8,-4 4,6 Z" fill={featherColor} stroke="#1c120d" strokeWidth="1" />
                  </g>
                  <circle cx="0" cy="0" r="6" fill="#fffbeb" className="animate-ring-expand" />
                </g>
              );
            }

            // Griffin: Garras (3 fierce curved claw slash marks)
            if (fx.kind === 'griffin_claw') {
              const clawColor = fx.element === 'air' ? '#c084fc' : fx.element === 'water' ? '#38bdf8' : '#fb923c';
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`}>
                  <circle cx="0" cy="0" r="22" fill="none" stroke={clawColor} strokeWidth="2.8" className="animate-ring-expand" />
                  <g className="animate-griffin-claw">
                    <path d="M-22,-16 Q-2,-2 18,16" fill="none" stroke="#1c120d" strokeWidth="7" strokeLinecap="round" />
                    <path d="M-14,-22 Q6,-8 24,8" fill="none" stroke="#1c120d" strokeWidth="7" strokeLinecap="round" />
                    <path d="M-26,-6 Q-6,8 12,24" fill="none" stroke="#1c120d" strokeWidth="6" strokeLinecap="round" />
                    <path d="M-22,-16 Q-2,-2 18,16" fill="none" stroke={clawColor} strokeWidth="4" strokeLinecap="round" />
                    <path d="M-14,-22 Q6,-8 24,8" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
                    <path d="M-26,-6 Q-6,8 12,24" fill="none" stroke={clawColor} strokeWidth="3.2" strokeLinecap="round" />
                  </g>
                </g>
              );
            }

            // Griffin Verde: Salto de Plumas (linear arc + feather burst + landing shockwave)
            if (fx.kind === 'griffin_feather_leap') {
              const midX = (pFrom.sx + pTo.sx) / 2;
              const midY = Math.min(pFrom.sy, pTo.sy) - 96;
              return (
                <g key={fx.id}>
                  <path
                    d={`M${pFrom.sx},${pFrom.sy - 22} Q${midX},${midY} ${pTo.sx},${pTo.sy - 18}`}
                    fill="none"
                    stroke="#86efac"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray="10 6"
                    className="animate-spartan-leap-arc"
                  />
                  <g transform={`translate(${pTo.sx}, ${pTo.sy - 10})`}>
                    <ellipse cx="0" cy="0" rx="34" ry="17" fill="none" stroke="#22c55e" strokeWidth="3.6" className="animate-ring-expand" />
                    <ellipse cx="0" cy="0" rx="22" ry="11" fill="none" stroke="#bbf7d0" strokeWidth="2.4" className="animate-ring-expand" />
                    <g className="animate-griffin-feathers">
                      <path d="M-24,-6 Q-34,-20 -20,-26 Q-12,-14 -24,-6 Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.2" />
                      <path d="M22,-8 Q36,-18 26,-30 Q14,-18 22,-8 Z" fill="#86efac" stroke="#14532d" strokeWidth="1.2" />
                      <path d="M-6,-14 Q-12,-32 2,-38 Q8,-24 -6,-14 Z" fill="#dcfce7" stroke="#14532d" strokeWidth="1.2" />
                      <path d="M12,4 Q24,2 30,-10 Q18,-8 12,4 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
                    </g>
                  </g>
                </g>
              );
            }

            // Griffin Morado: Viento Arcano (+1 PA, +1 PM, +10% dmg buff aura)
            if (fx.kind === 'griffin_sky_buff') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 20})`}>
                  <ellipse cx="0" cy="8" rx="30" ry="14" fill="#a855f7" fillOpacity="0.22" stroke="#c084fc" strokeWidth="2.8" className="animate-ring-expand" />
                  <g className="animate-griffin-fury">
                    <path d="M-20,6 Q-28,-16 0,-34 Q28,-16 20,6" fill="none" stroke="#d8b4fe" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M-10,-8 L0,-18 L10,-8" fill="none" stroke="#f0abfc" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M-10,-20 L0,-30 L10,-20" fill="none" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="-18" cy="-14" r="3" fill="#e9d5ff" />
                    <circle cx="18" cy="-10" r="2.6" fill="#67e8f9" />
                    <circle cx="0" cy="-38" r="3.2" fill="#fde047" />
                  </g>
                </g>
              );
            }

            // Griffin Rojo: Alas de Fuego (twin blazing wing sweep)
            if (fx.kind === 'griffin_fire_wings') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 22})`}>
                  <ellipse cx="0" cy="6" rx="28" ry="13" fill="#ef4444" fillOpacity="0.2" stroke="#fb923c" strokeWidth="2.6" className="animate-ring-expand" />
                  <g className="animate-griffin-wings">
                    {/* Left blazing wing */}
                    <path
                      d="M-2,0 Q-22,-28 -44,-14 Q-32,-2 -38,8 Q-20,4 -2,10 Z"
                      fill="#ea580c"
                      stroke="#fef08a"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    <path d="M-4,0 Q-18,-18 -32,-10 Q-22,0 -4,6 Z" fill="#facc15" opacity="0.88" />
                    {/* Right blazing wing */}
                    <path
                      d="M2,0 Q22,-28 44,-14 Q32,-2 38,8 Q20,4 2,10 Z"
                      fill="#dc2626"
                      stroke="#fef08a"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    <path d="M4,0 Q18,-18 32,-10 Q22,0 4,6 Z" fill="#fb923c" opacity="0.88" />
                  </g>
                </g>
              );
            }

            // Griffin Rojo: Furia Carmesí (+30% damage 1t, +20% damage taken 2t)
            if (fx.kind === 'griffin_red_fury') {
              return (
                <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 18})`}>
                  <ellipse cx="0" cy="10" rx="34" ry="16" fill="#dc2626" fillOpacity="0.28" stroke="#f87171" strokeWidth="3.2" className="animate-ring-expand" />
                  <g className="animate-griffin-fury">
                    {/* Jagged crimson rage flames rising around the griffin */}
                    <path
                      d="M-24,8 L-18,-14 L-10,-2 L0,-34 L10,-4 L18,-16 L24,8 Q0,18 -24,8 Z"
                      fill="#dc2626"
                      fillOpacity="0.65"
                      stroke="#fef08a"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M-14,6 L-6,-14 L0,-26 L6,-12 L14,6 Q0,12 -14,6 Z"
                      fill="#fb923c"
                      fillOpacity="0.72"
                    />
                    <text
                      x="0"
                      y="-38"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="900"
                      fill="#fef08a"
                      stroke="#450a0a"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      FURIA +30%
                    </text>
                  </g>
                </g>
              );
            }

            // Crisp non-blocking shockwave ring & spark lines (no orange fire blobs)
            return (
              <g key={fx.id} transform={`translate(${pTo.sx}, ${pTo.sy - 16})`}>
                <circle cx="0" cy="0" r="24" fill="none" stroke={lineColor} strokeWidth="3.2" className="animate-ring-expand" />
                <circle cx="0" cy="0" r="14" fill="none" stroke={accentColor} strokeWidth="2" className="animate-ring-expand" />
                <g className="animate-slash-sweep">
                  <line x1="-18" y1="-12" x2="-9" y2="-6" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="18" y1="-12" x2="9" y2="-6" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="-16" y1="12" x2="-8" y2="6" stroke={lineColor} strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="16" y1="12" x2="8" y2="6" stroke={lineColor} strokeWidth="2.2" strokeLinecap="round" />
                </g>
              </g>
            );
          })}
        </g>

        {/* Floating cel-shaded damage / heal / effect popups (vertically stacked, 50% larger) */}
        <g pointerEvents="none">
          {(() => {
            // Group popups by tile so effects strictly sit above and damage sits below without ever overlapping
            const groups = new Map<string, FloatingPopup[]>();
            for (const pop of popups) {
              const k = `${pop.pos.x},${pop.pos.y}`;
              const list = groups.get(k);
              if (list) list.push(pop);
              else groups.set(k, [pop]);
            }
            const stacked: Array<{ pop: FloatingPopup; stackIdx: number }> = [];
            const isDamageNumber = (p: FloatingPopup) =>
              p.kind !== 'status' && /^[+-]\d/.test(p.text.trim()) && !/%|DAÑO|PA|PM|PV/i.test(p.text);
            groups.forEach((list) => {
              // Sort so damage/number lines sit at the bottom (idx 0) and effects/statuses sit cleanly above
              const ordered = [...list].sort((a, b) => {
                const aNum = isDamageNumber(a) ? 0 : 1;
                const bNum = isDamageNumber(b) ? 0 : 1;
                return aNum - bNum;
              });
              ordered.forEach((pop, stackIdx) => {
                stacked.push({ pop, stackIdx });
              });
            });
            return stacked.map(({ pop, stackIdx }) => {
              const { sx, sy } = isoToScreen(pop.pos.x, pop.pos.y);
              const fill =
                pop.kind === 'heal'
                  ? '#4ade80'
                  : pop.kind === 'shield'
                    ? '#7dd3fc'
                    : pop.kind === 'portal'
                      ? '#67e8f9'
                      : pop.kind === 'crit'
                        ? '#fde047'
                        : pop.kind === 'collision'
                          ? '#fb923c'
                          : pop.kind === 'status'
                            ? '#f9a8d4'
                            : '#ffffff';
              const fontSize = pop.kind === 'crit' || pop.kind === 'portal' ? 27 : 23;
              const yOffset = 58 + stackIdx * 29;
              return (
                <g key={pop.id} transform={`translate(${sx}, ${sy - yOffset})`}>
                  <g className="animate-float-popup">
                    <text
                      x="0"
                      y="0"
                      textAnchor="middle"
                      fontSize={fontSize}
                      fontWeight="900"
                      fill={fill}
                      stroke="#1c120d"
                      strokeWidth="5.6"
                      strokeLinejoin="round"
                      paintOrder="stroke"
                    >
                      {pop.text}
                    </text>
                  </g>
                </g>
              );
            });
          })()}
        </g>

        {/* Overhead Wild West timing bar anchored directly above Colt + sniper reticle on target enemy */}
        {timingShot && (() => {
          const casterUnit = units.find((u) => u.id === timingShot.casterId && u.alive);
          if (!casterUnit) return null;
          const pos = isoToScreen(casterUnit.pos.x, casterUnit.pos.y);
          const tPos = isoToScreen(timingShot.targetPos.x, timingShot.targetPos.y);
          const isYellowLock = timingShot.locked && timingShot.lockedZone === 'yellow';
          const retColor = isYellowLock ? '#fde047' : timingShot.locked && timingShot.lockedZone === 'green' ? '#4ade80' : '#ef4444';
          return (
            <g>
              {/* Sniper aiming crosshair directly over the targeted enemy */}
              <g transform={`translate(${tPos.sx}, ${tPos.sy - 28})`} pointerEvents="none">
                <g className={timingShot.locked ? 'animate-reticle-lock' : 'animate-reticle-spin'}>
                  <circle cx="0" cy="0" r="30" fill="none" stroke={retColor} strokeWidth="2.8" strokeDasharray="10 6" opacity="0.92" />
                  <circle cx="0" cy="0" r="19" fill="none" stroke={retColor} strokeWidth="1.8" opacity="0.88" />
                  <line x1="0" y1="-39" x2="0" y2="-13" stroke={retColor} strokeWidth="3" strokeLinecap="round" />
                  <line x1="0" y1="13" x2="0" y2="39" stroke={retColor} strokeWidth="3" strokeLinecap="round" />
                  <line x1="-39" y1="0" x2="-13" y2="0" stroke={retColor} strokeWidth="3" strokeLinecap="round" />
                  <line x1="13" y1="0" x2="39" y2="0" stroke={retColor} strokeWidth="3" strokeLinecap="round" />
                </g>
                <circle cx="0" cy="0" r={isYellowLock ? 6 : 4} fill={isYellowLock ? '#fef08a' : retColor} stroke="#1c120d" strokeWidth="1.4" />
                {isYellowLock && (
                  <circle cx="0" cy="0" r="36" fill="none" stroke="#fde047" strokeWidth="4" className="animate-ring-expand" />
                )}
              </g>
              <TimingBarSvg
                x={pos.sx}
                y={pos.sy - 114}
                timingShot={timingShot}
                timingValueRef={timingValueRef}
              />
            </g>
          );
        })()}

        {/* Crisp Confirm (✓) / Cancel (✕) widget anchored right next to the clicked spell target tile */}
        {pendingCastPos && selectedSpell && isPlayerTurn && onConfirmCast && onCancelCast && (() => {
          const p = isoToScreen(pendingCastPos.x, pendingCastPos.y);
          const bx = Math.max(112, Math.min(808, p.sx));
          const by = p.sy < 155 ? Math.min(444, p.sy + 76) : Math.max(52, p.sy - 82);
          return (
            <g transform={`translate(${bx}, ${by}) scale(2)`}>
              {/* Pill backdrop */}
              <rect
                x="-46"
                y="-20"
                width="92"
                height="40"
                rx="20"
                fill="#1e140e"
                fillOpacity="0.94"
                stroke="#f3cb78"
                strokeWidth="2.2"
              />
              {/* Confirm (✓) button */}
              <g
                transform="translate(-22, 0)"
                className="cursor-pointer"
                role="button"
                aria-label="Confirmar lanzamiento"
                onClick={(e) => {
                  e.stopPropagation();
                  onConfirmCast();
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <circle r="15" fill="#16a34a" stroke="#bbf7d0" strokeWidth="2" />
                <path
                  d="M-6,0.5 L-1.5,5 L6.5,-4.5"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              {/* Cancel (✕) button */}
              <g
                transform="translate(22, 0)"
                className="cursor-pointer"
                role="button"
                aria-label="Cancelar lanzamiento"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancelCast();
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <circle r="15" fill="#dc2626" stroke="#fecaca" strokeWidth="2" />
                <path
                  d="M-5,-5 L5,5 M5,-5 L-5,5"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </g>
            </g>
          );
        })()}
      </svg>
    </div>
  );
};
