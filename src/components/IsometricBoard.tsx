import React, { useEffect, useMemo, useRef } from 'react';
import { ELEMENT_META } from '../game/assets';
import { GRID_COLS, GRID_ROWS } from '../game/data';
import { computeBombGlyphs, evaluateTimingShot, getActivePortals, getAoeTiles, getExitPortal, getPortalChain, getWavePushTiles, hasLineOfSight, isPortalActive, manhattan, MAX_GLYPH_SPAN, posKey, resolvePortalTarget, TIMING_BAR_SEGMENTS, unitAt } from '../game/tactics';
import {
  ActiveVfx,
  BiomeType,
  Bomb,
  FloatingPopup,
  GridPos,
  Portal,
  SpartanWall,
  Spell,
  TimingShotState,
  Unit,
} from '../game/types';
import { DragonSprite, HeroSprite } from './UnitSprites';

const TILE_W = 86;
const TILE_H = 44;
const TILE_DEPTH = 20;

const ORIGIN_X = 417;
const ORIGIN_Y = 92;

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
    tileA: '#6c5a52',
    tileB: '#5c4b44',
    stroke: '#33241f',
    sideLeft: '#402c25',
    sideRight: '#2e1e19',
    skirtDark: '#231510',
    pillarTop: '#8f553c',
    pillarLeft: '#5e3121',
    pillarRight: '#421f14',
    accentRune: '#ff8a3d',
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

interface IsometricBoardProps {
  biome: BiomeType;
  units: Unit[];
  obstacles: GridPos[];
  portals: Portal[];
  bombs: Bomb[];
  spartanWalls?: SpartanWall[];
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
  isPlayerTurn: boolean;
  timingShot?: TimingShotState | null;
  timingValueRef?: React.MutableRefObject<number>;
  pendingCastPos?: GridPos | null;
  onConfirmCast?: () => void;
  onCancelCast?: () => void;
  onInspectUnit?: (unitId: string) => void;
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
  isPlayerTurn,
  timingShot,
  timingValueRef,
  pendingCastPos = null,
  onConfirmCast,
  onCancelCast,
  onInspectUnit,
}) => {
  const b = BIOME_STYLES[biome];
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

  const spellRangeSet = useMemo(() => {
    const s = new Set<string>();
    if (!selectedSpell || !activeUnit || !isPlayerTurn) return s;
    const effMaxRange =
      selectedSpell.targetMode !== 'self' && (activeUnit.eagleEyeTurns ?? 0) > 0
        ? selectedSpell.maxRange + 3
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

    return {
      redirected: false,
      entry: null as GridPos | null,
      exit: null as GridPos | null,
      chain: [] as GridPos[],
      finalPos: effectiveHoverPos,
      mult: 1,
      aoe: getAoeTiles(effectiveHoverPos, selectedSpell.aoe),
    };
  }, [effectiveHoverPos, selectedSpell, activeUnit, spellTargetSet, portals, units, obstacles, isPlayerTurn]);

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
        shaking ? 'animate-arena-shake' : ''
      }`}
    >
      <svg
        viewBox="0 0 920 495"
        className="w-full h-full max-w-[1060px] max-h-[590px] drop-shadow-[0_18px_28px_rgba(10,20,30,0.42)]"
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
        </defs>

        {/* Subtle underside floating rock skirt */}
        <g opacity="0.95">
          <polygon points={islandBottomLeft} fill={b.skirtDark} stroke="#1a120d" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points={islandBottomRight} fill={b.sideRight} stroke="#1a120d" strokeWidth="2.5" strokeLinejoin="round" />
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
                  onClickTile({ x, y });
                }}
                className={!isObs ? 'cursor-pointer' : ''}
              >
                {/* 3D Extrusion on front borders */}
                {isEdgeFrontLeft && (
                  <polygon points={leftSide} fill={b.sideLeft} stroke={b.stroke} strokeWidth="1.6" strokeLinejoin="round" />
                )}
                {isEdgeFrontRight && (
                  <polygon points={rightSide} fill={b.sideRight} stroke={b.stroke} strokeWidth="1.6" strokeLinejoin="round" />
                )}

                {/* Tile top diamond */}
                <polygon
                  points={topPoints}
                  fill={baseFill}
                  stroke={b.stroke}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />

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

        {/* Active Bomb Glyph Walls (straight & diagonal lines between bombs, max 4 tiles) */}
        {(activeGlyphs.tiles.size > 0 || previewGlyphLinks.length > 0 || overLimitGlyphPreviews.length > 0) && (
          <g pointerEvents="none">
            {Array.from(activeGlyphs.tiles.values()).map((gt) => {
              const { sx, sy } = isoToScreen(gt.pos.x, gt.pos.y);
              const hw = TILE_W / 2 - 4;
              const hh = TILE_H / 2 - 2;
              const isFireGlyph = gt.element === 'fire';
              const strokeCol = isFireGlyph ? '#fb923c' : '#2dd4bf';
              const fillCol = isFireGlyph ? '#ea580c' : '#0d9488';
              const isHov = hoverPos && hoverPos.x === gt.pos.x && hoverPos.y === gt.pos.y;
              return (
                <g key={`glyph-${gt.pos.x}-${gt.pos.y}`}>
                  <polygon
                    points={`${sx},${sy - hh + 2} ${sx + hw - 4},${sy} ${sx},${sy + hh - 2} ${sx - hw + 4},${sy}`}
                    fill={fillCol}
                    fillOpacity={isHov ? 0.46 : 0.34}
                    stroke={strokeCol}
                    strokeWidth="2.4"
                  />
                  {/* Inner glowing glyph rune diamond */}
                  <polygon
                    points={`${sx},${sy - 8} ${sx + 15},${sy} ${sx},${sy + 8} ${sx - 15},${sy}`}
                    fill="none"
                    stroke={isFireGlyph ? '#fef08a' : '#ccfbf1'}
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
              const isFireGlyph = lnk.element === 'fire';
              return (
                <line
                  key={`glink-${idx}`}
                  x1={a.sx}
                  y1={a.sy}
                  x2={c.sx}
                  y2={c.sy}
                  stroke={isFireGlyph ? '#fde047' : '#5eead4'}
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
                    stroke="#241913"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Right face */}
                  <polygon
                    points={`${sx},${sy + hh} ${sx + hw},${sy} ${sx + hw},${sy - pillarH} ${sx},${sy + hh - pillarH}`}
                    fill={b.pillarRight}
                    stroke="#241913"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Top face */}
                  <polygon
                    points={`${sx},${sy - hh - pillarH} ${sx + hw},${sy - pillarH} ${sx},${sy + hh - pillarH} ${sx - hw},${sy - pillarH}`}
                    fill={b.pillarTop}
                    stroke="#241913"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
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
              const isFireBomb = bm.element === 'fire';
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
                          r="13.5"
                          fill={isFireBomb ? '#3f2720' : '#1e3538'}
                          stroke={charge >= 2 ? (isFireBomb ? '#fde047' : '#5eead4') : '#140f0c'}
                          strokeWidth={charge >= 2 ? 2.5 : 2.2}
                        />
                        {/* Glowing elemental core window */}
                        <circle
                          cx="0"
                          cy="1"
                          r={6.8 + charge * 0.5}
                          fill={isFireBomb ? '#f97316' : '#14b8a6'}
                          stroke={isFireBomb ? '#7c2d12' : '#134e4a'}
                          strokeWidth="1.6"
                        />
                        <circle
                          cx="-1.5"
                          cy="-0.8"
                          r={2.8 + charge * 0.35}
                          fill={isFireBomb ? '#fef08a' : '#ccfbf1'}
                          className="animate-portal-pulse"
                        />
                        {/* Brass collar & fuse */}
                        <rect x="-4.5" y="-16" width="9" height="4.8" rx="1.4" fill="#d9a13c" stroke="#24170a" strokeWidth="1.4" />
                        <path d="M0,-16 Q5,-23 9,-20" fill="none" stroke="#c8ab80" strokeWidth="2" strokeLinecap="round" />
                        <circle
                          cx="9.5"
                          cy="-20"
                          r={3 + charge * 0.35}
                          fill={isFireBomb ? '#fef08a' : '#a5f3fc'}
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
            const { sx, sy } = isoToScreen(u.pos.x, u.pos.y);
            const isAct = u.id === activeUnitId;
            const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
            const shieldPct = Math.max(0, Math.min(100, (u.shield / u.maxHp) * 100));

            return (
              <g
                key={u.id}
                style={{
                  transform: `translate(${sx}px, ${sy}px)`,
                  transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                pointerEvents="none"
              >
                {/* Ground active indicator ring */}
                {isAct && (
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

                {/* Ground drop shadow */}
                <ellipse cx="0" cy="4" rx={u.isBoss ? 29 : 21} ry={u.isBoss ? 12 : 9} fill="rgba(18,12,8,0.42)" />

                {/* Cel-shaded Character / Dragon Sprite with directional action motion */}
                <g
                  className={
                    u.hitFlash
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
                  {u.team === 'player' && u.archetype ? (
                    <HeroSprite
                      archetype={u.archetype}
                      facing={u.facing}
                      isActive={isAct}
                      isBeastForm={Boolean(u.beastFormTurns && u.beastFormTurns > 0)}
                    />
                  ) : (
                    <DragonSprite
                      variant={u.dragonVariant ?? 'fire_drake'}
                      element={u.element}
                      facing={u.facing}
                      isBoss={u.isBoss}
                    />
                  )}
                </g>

                {/* Crisp floating HP & Shield bar directly above head */}
                <g transform={`translate(0, ${u.isBoss ? -88 : u.beastFormTurns ? -86 : -70})`} pointerEvents="none">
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

                  {/* Compact circle element badge (no nested SVG flame!) */}
                  {u.team === 'enemy' && (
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

                  {/* Active status badges */}
                  {u.statuses.length > 0 && (
                    <g transform={`translate(${u.statuses.length * -7 + 7}, 8)`}>
                      {u.statuses.map((st, idx) => (
                        <g key={`${st.type}-${idx}`} transform={`translate(${idx * 14}, 0)`}>
                          <circle
                            cx="0"
                            cy="0"
                            r="5.5"
                            fill={
                              st.type === 'burn'
                                ? '#f97316'
                                : st.type === 'frost'
                                  ? '#38bdf8'
                                  : st.type === 'root'
                                    ? '#84cc16'
                                    : '#e11d48'
                            }
                            stroke="#1c140e"
                            strokeWidth="1.2"
                          />
                          <text x="0" y="3" textAnchor="middle" fontSize="6.8" fontWeight="900" fill="#fff">
                            {st.type === 'burn' ? 'Q' : st.type === 'frost' ? 'E' : st.type === 'root' ? 'R' : 'V'}
                          </text>
                        </g>
                      ))}
                    </g>
                  )}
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

            if (fx.kind === 'beam' || fx.kind === 'breath') {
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
                      strokeWidth={fx.kind === 'breath' ? 7 : 5.5}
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

        {/* Floating cel-shaded damage / heal / portal popups */}
        <g pointerEvents="none">
          {popups.map((pop) => {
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
            const fontSize = pop.kind === 'crit' || pop.kind === 'portal' ? 18 : 15;
            return (
              <g key={pop.id} transform={`translate(${sx}, ${sy - 62})`}>
                <g className="animate-float-popup">
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    fontSize={fontSize}
                    fontWeight="900"
                    fill={fill}
                    stroke="#1c120d"
                    strokeWidth="4.2"
                    paintOrder="stroke"
                  >
                    {pop.text}
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        {/* Overhead Wild West timing bar anchored directly above Colt */}
        {timingShot && (() => {
          const casterUnit = units.find((u) => u.id === timingShot.casterId && u.alive);
          if (!casterUnit) return null;
          const pos = isoToScreen(casterUnit.pos.x, casterUnit.pos.y);
          return (
            <TimingBarSvg
              x={pos.sx}
              y={pos.sy - 114}
              timingShot={timingShot}
              timingValueRef={timingValueRef}
            />
          );
        })()}

        {/* Crisp Confirm (✓) / Cancel (✕) widget anchored right next to the clicked spell target tile */}
        {pendingCastPos && selectedSpell && isPlayerTurn && onConfirmCast && onCancelCast && (() => {
          const p = isoToScreen(pendingCastPos.x, pendingCastPos.y);
          const bx = Math.max(66, Math.min(854, p.sx));
          const by = p.sy < 118 ? p.sy + 48 : p.sy - 56;
          return (
            <g transform={`translate(${bx}, ${by})`}>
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
