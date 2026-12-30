import { ELEMENT_ADVANTAGE_MULTIPLIER, ELEMENT_META, ELEMENT_RESIST_MULTIPLIER } from './assets';
import { GRID_COLS, GRID_ROWS } from './data';
import { Bomb, ElementType, GlyphLink, GlyphTile, GridPos, ObstacleLayout, Portal, PortalRedirectResult, PrepFormation, ShurikenMark, SmokeZone, SpartanWall, Spell, TimingZone, Unit } from './types';

export const posKey = (p: GridPos): string => `${p.x},${p.y}`;
export const samePos = (a: GridPos, b: GridPos): boolean => a.x === b.x && a.y === b.y;
export const manhattan = (a: GridPos, b: GridPos): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function inBounds(p: GridPos): boolean {
  return p.x >= 0 && p.x < GRID_COLS && p.y >= 0 && p.y < GRID_ROWS;
}

export function isObstacle(p: GridPos, obstacles: GridPos[]): boolean {
  return obstacles.some((o) => o.x === p.x && o.y === p.y);
}

export function unitAt(p: GridPos, units: Unit[]): Unit | undefined {
  return units.find((u) => u.alive && u.pos.x === p.x && u.pos.y === p.y);
}

export function portalAt(p: GridPos, portals: Portal[]): Portal | undefined {
  return portals.find((pt) => pt.pos.x === p.x && pt.pos.y === p.y);
}

export function bombAt(p: GridPos, bombs: Bomb[]): Bomb | undefined {
  return bombs.find((b) => b.pos.x === p.x && b.pos.y === p.y);
}

export function wallAt(p: GridPos, walls: SpartanWall[]): SpartanWall | undefined {
  return walls.find((w) => w.pos.x === p.x && w.pos.y === p.y);
}

/**
 * Returns the 3-tile directional wave starting at targetPos along the cardinal direction from casterPos.
 * Tile 0 pushes 3, tile 1 pushes 2, tile 2 pushes 1.
 */
export function getWavePushTiles(
  casterPos: GridPos,
  targetPos: GridPos
): Array<{ pos: GridPos; push: number }> {
  const dx = targetPos.x - casterPos.x;
  const dy = targetPos.y - casterPos.y;
  let stepX = 0;
  let stepY = 0;
  if (Math.abs(dx) >= Math.abs(dy)) {
    stepX = dx === 0 ? 1 : Math.sign(dx);
  } else {
    stepY = dy === 0 ? 1 : Math.sign(dy);
  }
  const result: Array<{ pos: GridPos; push: number }> = [];
  for (let i = 0; i < 3; i++) {
    const p = { x: targetPos.x + stepX * i, y: targetPos.y + stepY * i };
    if (!inBounds(p)) break;
    result.push({ pos: p, push: 3 - i });
  }
  return result;
}

/**
 * Perpendicular wall line centered on targetPos (like a Great Wall / muro chino).
 * Returns up to (halfSpan * 2 + 1) in-bounds tiles perpendicular to caster -> target direction.
 */
export function getGreatWallTiles(
  casterPos: GridPos,
  targetPos: GridPos,
  halfSpan = 2
): GridPos[] {
  const dx = targetPos.x - casterPos.x;
  const dy = targetPos.y - casterPos.y;
  const isVerticalCast = Math.abs(dy) > Math.abs(dx);
  const perpX = isVerticalCast ? 1 : 0;
  const perpY = isVerticalCast ? 0 : 1;
  const result: GridPos[] = [];
  for (let i = -halfSpan; i <= halfSpan; i++) {
    const p = { x: targetPos.x + perpX * i, y: targetPos.y + perpY * i };
    if (inBounds(p)) result.push(p);
  }
  return result;
}

/**
 * Finds the first enemy or Colt coffin along the cardinal line from casterPos toward targetPos,
 * and returns the 1 front tile plus the 3 horizontal/perpendicular tiles behind it.
 */
export function getShotgunBlastTiles(
  casterPos: GridPos,
  targetPos: GridPos,
  units: Unit[],
  maxRange = 3
): { firstHit: GridPos; spreadTiles: GridPos[]; distance: number } {
  const dx = targetPos.x - casterPos.x;
  const dy = targetPos.y - casterPos.y;
  const stepX = Math.abs(dx) >= Math.abs(dy) ? (dx === 0 ? 1 : Math.sign(dx)) : 0;
  const stepY = Math.abs(dx) >= Math.abs(dy) ? 0 : Math.sign(dy);

  let firstHit: GridPos = { ...targetPos };
  let distance = Math.max(1, manhattan(casterPos, targetPos));

  for (let i = 1; i <= maxRange; i++) {
    const p = { x: casterPos.x + stepX * i, y: casterPos.y + stepY * i };
    if (!inBounds(p)) break;
    const occ = unitAt(p, units);
    if (occ && occ.alive && (occ.team === 'enemy' || occ.isColtCoffin)) {
      firstHit = p;
      distance = i;
      break;
    }
    if (i === manhattan(casterPos, targetPos)) {
      firstHit = p;
      distance = i;
    }
  }

  const perpX = stepX === 0 ? 1 : 0;
  const perpY = stepY === 0 ? 1 : 0;
  const backCenter = { x: firstHit.x + stepX, y: firstHit.y + stepY };
  const backRow: GridPos[] = [];
  for (let i = -1; i <= 1; i++) {
    const p = { x: backCenter.x + perpX * i, y: backCenter.y + perpY * i };
    if (inBounds(p)) backRow.push(p);
  }
  const spreadTiles: GridPos[] = [firstHit, ...backRow];
  return { firstHit, spreadTiles, distance };
}

export const WIND_MAX_BONUS_PM_PER_TURN = 4;

/**
 * Returns true if tile `p` skims next to a map border, obstacle, Spartan wall, or enemy unit
 * (counts as a "casilla esquivada" for Zephir the Wind Monk).
 */
export function isWindDodgedTile(
  p: GridPos,
  obstacles: GridPos[],
  walls: SpartanWall[],
  units: Unit[],
  casterId: string
): boolean {
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  for (const d of dirs) {
    const n = { x: p.x + d.x, y: p.y + d.y };
    if (!inBounds(n)) return true;
    if (isObstacle(n, obstacles)) return true;
    if (wallAt(n, walls)) return true;
    const u = unitAt(n, units);
    if (u && u.id !== casterId && u.team === 'enemy') return true;
  }
  return false;
}

export interface WindBounceResult {
  path: GridPos[];
  bounces: GridPos[];
  dodgedTiles: number;
  distance: number;
  passedEnemyIds: string[];
  landingPos: GridPos;
  usedWallLaunch: boolean;
}

/**
 * Computes Zephir's non-teleport acrobatic trajectory that bounces off walls, obstacles,
 * map borders, bombs, and units. Counts dodged tiles (adjacent to hazards/enemies) and
 * enemies grazed along the wind path.
 */
export function computeWindBouncePath(
  startPos: GridPos,
  targetPos: GridPos,
  obstacles: GridPos[],
  walls: SpartanWall[],
  bombs: Bomb[],
  units: Unit[],
  casterId: string,
  maxSteps = 7,
  maxBounces = 3,
  invertFromObstacle = false
): WindBounceResult {
  const isBlocked = (p: GridPos): boolean => {
    if (!inBounds(p)) return true;
    if (isObstacle(p, obstacles)) return true;
    if (wallAt(p, walls)) return true;
    if (bombAt(p, bombs)) return true;
    const u = unitAt(p, units);
    if (u && u.id !== casterId) return true;
    return false;
  };

  const dx0 = targetPos.x - startPos.x;
  const dy0 = targetPos.y - startPos.y;
  let dirX = 0;
  let dirY = 0;
  if (Math.abs(dx0) >= Math.abs(dy0)) {
    dirX = dx0 === 0 ? 1 : Math.sign(dx0);
  } else {
    dirY = dy0 === 0 ? 1 : Math.sign(dy0);
  }

  let usedWallLaunch = false;
  if (invertFromObstacle) {
    // Wall jump: push off adjacent wall/border in target direction (or any adjacent wall)
    const testDir = { x: startPos.x + dirX, y: startPos.y + dirY };
    if (isBlocked(testDir)) {
      dirX = -dirX;
      dirY = -dirY;
      usedWallLaunch = true;
    } else {
      const cardinals = [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 },
      ];
      for (const c of cardinals) {
        if (isBlocked({ x: startPos.x + c.x, y: startPos.y + c.y })) {
          const opp = { x: startPos.x - c.x, y: startPos.y - c.y };
          if (!isBlocked(opp)) {
            dirX = -c.x;
            dirY = -c.y;
            usedWallLaunch = true;
            break;
          }
        }
      }
    }
  }

  const path: GridPos[] = [{ ...startPos }];
  const bounces: GridPos[] = [];
  const passedEnemies = new Set<string>();
  const visitedCount = new Map<string, number>([[posKey(startPos), 1]]);
  let cur: GridPos = { ...startPos };
  let bounceCount = 0;
  let dodgedTiles = 0;

  for (let step = 0; step < maxSteps; step++) {
    let next: GridPos = { x: cur.x + dirX, y: cur.y + dirY };
    if (isBlocked(next)) {
      if (bounceCount >= maxBounces) break;
      // Pick best rebound direction: prefer perpendicular unvisited tile, else opposite unvisited tile
      const perp1 = { x: -dirY, y: dirX };
      const perp2 = { x: dirY, y: -dirX };
      const back = { x: -dirX, y: -dirY };
      const candidates = [perp1, perp2, back].filter((d) => !isBlocked({ x: cur.x + d.x, y: cur.y + d.y }));
      if (candidates.length === 0) break;

      // Prefer a candidate that hasn't been stepped on yet and skims a wall/enemy
      candidates.sort((a, b) => {
        const pa = { x: cur.x + a.x, y: cur.y + a.y };
        const pb = { x: cur.x + b.x, y: cur.y + b.y };
        const va = visitedCount.get(posKey(pa)) ?? 0;
        const vb = visitedCount.get(posKey(pb)) ?? 0;
        if (va !== vb) return va - vb;
        const da = isWindDodgedTile(pa, obstacles, walls, units, casterId) ? -1 : 0;
        const db = isWindDodgedTile(pb, obstacles, walls, units, casterId) ? -1 : 0;
        return da - db;
      });

      const chosen = candidates[0];
      dirX = chosen.x;
      dirY = chosen.y;
      bounceCount += 1;
      bounces.push({ ...cur });
      next = { x: cur.x + dirX, y: cur.y + dirY };
    }

    cur = next;
    path.push({ ...cur });
    visitedCount.set(posKey(cur), (visitedCount.get(posKey(cur)) ?? 0) + 1);

    if (isWindDodgedTile(cur, obstacles, walls, units, casterId)) {
      dodgedTiles += 1;
    }

    // Check adjacent enemies grazed by Zephir's wind slipstream
    for (const d of [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ]) {
      const adj = unitAt({ x: cur.x + d.x, y: cur.y + d.y }, units);
      if (adj && adj.team === 'enemy' && adj.alive) {
        passedEnemies.add(adj.id);
      }
    }
  }

  return {
    path,
    bounces,
    dodgedTiles,
    distance: Math.max(0, path.length - 1),
    passedEnemyIds: Array.from(passedEnemies),
    landingPos: path[path.length - 1],
    usedWallLaunch,
  };
}

export const MAX_GLYPH_SPAN = 4;

/**
 * Computes all Rogue (Tymador) Glyph Walls formed between pairs of bombs aligned
 * either in a STRAIGHT line (same row/col) OR in a DIAGONAL line (|dx| === |dy|).
 * distance must be between 2 and MAX_GLYPH_SPAN (4) tiles (e.g. tile 1 to tile 5 = valid;
 * tile 1 to tile 6 = exceeds limit and disarms the glyph). Glyphs connect THROUGH walls/pillars;
 * solid pillar tiles simply don't receive a walkable floor rune.
 */
export function computeBombGlyphs(
  bombs: Bomb[],
  obstacles: GridPos[],
  ownerAtk = 10
): { tiles: Map<string, GlyphTile>; links: GlyphLink[] } {
  const tiles = new Map<string, GlyphTile>();
  const links: GlyphLink[] = [];
  if (bombs.length < 2) return { tiles, links };

  const glyphBaseDmg = Math.round(28 + ownerAtk * 0.9);

  for (let i = 0; i < bombs.length; i++) {
    for (let j = i + 1; j < bombs.length; j++) {
      const a = bombs[i];
      const b = bombs[j];
      if (a.element !== b.element) continue;
      const dx = b.pos.x - a.pos.x;
      const dy = b.pos.y - a.pos.y;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      const isStraight =
        (dx === 0 && absDy >= 2 && absDy <= MAX_GLYPH_SPAN) ||
        (dy === 0 && absDx >= 2 && absDx <= MAX_GLYPH_SPAN);
      const isDiagonal = absDx === absDy && absDx >= 2 && absDx <= MAX_GLYPH_SPAN;
      if (!isStraight && !isDiagonal) continue;

      const stepX = Math.sign(dx);
      const stepY = Math.sign(dy);
      const steps = Math.max(absDx, absDy);

      const between: GridPos[] = [];
      for (let s = 1; s < steps; s++) {
        const p = { x: a.pos.x + stepX * s, y: a.pos.y + stepY * s };
        if (!isObstacle(p, obstacles)) {
          between.push(p);
        }
      }
      if (between.length === 0) continue;

      const avgCharge = ((a.charge ?? 0) + (b.charge ?? 0)) / 2;
      const avgBonus = ((a.bonusDmgPct ?? 0) + (b.bonusDmgPct ?? 0)) / 2;
      const chargeMult = 1 + avgCharge * 0.25 + avgBonus;
      const dmg = Math.round((glyphBaseDmg + (isDiagonal ? 4 : 0)) * chargeMult);

      const el: ElementType = a.element;
      links.push({ from: a, to: b, element: el, isDiagonal, tiles: between });

      for (const p of between) {
        const key = posKey(p);
        const existing = tiles.get(key);
        if (!existing || dmg > existing.damage) {
          tiles.set(key, {
            pos: p,
            element: el,
            damage: dmg,
            isDiagonal,
            bombIds: [a.id, b.id],
          });
        }
      }
    }
  }

  return { tiles, links };
}

export function neighbors4(p: GridPos): GridPos[] {
  return [
    { x: p.x + 1, y: p.y },
    { x: p.x - 1, y: p.y },
    { x: p.x, y: p.y + 1 },
    { x: p.x, y: p.y - 1 },
  ].filter(inBounds);
}

/**
 * Synchronized portal pairing: always follows portal creation order in a clean cycle.
 * 2 portals: 1 <-> 2
 * 3 portals: 1 -> 2 -> 3 -> 1
 * 4 portals: 1 -> 2 -> 3 -> 4 -> 1
 * Both movement, visuals, previews, and spell redirection use this single source of truth.
 */
export function getSortedPortals(portals: Portal[]): Portal[] {
  return [...portals].sort((a, b) => a.order - b.order);
}

/**
 * A portal is disabled ("inhabilitado") while ANY alive unit (hero or enemy) stands on top of it.
 */
export function isPortalActive(portal: Portal, units: Unit[], ignoreUnitId?: string): boolean {
  return !units.some(
    (u) =>
      u.alive &&
      u.id !== ignoreUnitId &&
      u.pos.x === portal.pos.x &&
      u.pos.y === portal.pos.y
  );
}

export function getActivePortals(portals: Portal[], units: Unit[], ignoreUnitId?: string): Portal[] {
  return getSortedPortals(portals).filter((p) => isPortalActive(p, units, ignoreUnitId));
}

function distSq(a: GridPos, b: GridPos): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/**
 * Authentic Dofus Eliotrope proximity chain:
 * Starting from `entry`, each hop jumps to the NEAREST unvisited ACTIVE portal
 * (Euclidean distance, tie-breaking by Manhattan distance then creation order).
 */
export function getPortalChain(entry: Portal, portals: Portal[], units?: Unit[], ignoreUnitId?: string): Portal[] {
  const pool = units ? getActivePortals(portals, units, ignoreUnitId) : getSortedPortals(portals);
  if (pool.length < 2) return [entry];
  if (units && !isPortalActive(entry, units, ignoreUnitId)) return [entry];
  const start = pool.find((p) => p.id === entry.id);
  if (!start) return [entry];

  const chain: Portal[] = [start];
  const visited = new Set<string>([start.id]);

  while (visited.size < pool.length) {
    const current = chain[chain.length - 1];
    let best: Portal | null = null;
    let bestD2 = Infinity;
    let bestM = Infinity;

    for (const cand of pool) {
      if (visited.has(cand.id)) continue;
      const d2 = distSq(current.pos, cand.pos);
      const m = manhattan(current.pos, cand.pos);
      if (
        d2 < bestD2 ||
        (d2 === bestD2 && m < bestM) ||
        (d2 === bestD2 && m === bestM && cand.order < (best?.order ?? Infinity))
      ) {
        best = cand;
        bestD2 = d2;
        bestM = m;
      }
    }

    if (!best) break;
    visited.add(best.id);
    chain.push(best);
  }

  return chain;
}

/**
 * Returns the final EXIT portal reached when entering `entry` via the nearest-neighbor proximity chain.
 */
export function getExitPortal(entry: Portal, portals: Portal[], units?: Unit[], ignoreUnitId?: string): Portal | null {
  const chain = getPortalChain(entry, portals, units, ignoreUnitId);
  if (chain.length < 2) return null;
  return chain[chain.length - 1];
}

/**
 * Computes reachable movement tiles using BFS with cost 1 per step.
 * Stepping onto a portal teleports immediately to its exit portal if free!
 */
export function computeReachableTiles(
  unit: Unit,
  units: Unit[],
  obstacles: GridPos[],
  portals: Portal[],
  bombs: Bomb[] = []
): Map<string, { cost: number; path: GridPos[]; viaPortal?: boolean }> {
  const result = new Map<string, { cost: number; path: GridPos[]; viaPortal?: boolean }>();
  if (unit.pm <= 0) return result;

  const queue: Array<{ pos: GridPos; cost: number; path: GridPos[]; viaPortal: boolean }> = [
    { pos: unit.pos, cost: 0, path: [unit.pos], viaPortal: false },
  ];
  const bestCost = new Map<string, number>([[posKey(unit.pos), 0]]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.cost >= unit.pm) continue;

    for (const next of neighbors4(current.pos)) {
      if (isObstacle(next, obstacles)) continue;
      if (bombAt(next, bombs)) continue;
      const occupant = unitAt(next, units);
      if (occupant && occupant.id !== unit.id) continue;

      const nextCost = current.cost + 1;
      const pt = portalAt(next, portals);

      // Can always stop on the portal or warp through if unit is a player hero and exit is free
      const nextKey = posKey(next);
      if ((bestCost.get(nextKey) ?? Infinity) > nextCost) {
        bestCost.set(nextKey, nextCost);
        const path = [...current.path, next];
        result.set(nextKey, { cost: nextCost, path, viaPortal: current.viaPortal });
        queue.push({ pos: next, cost: nextCost, path, viaPortal: current.viaPortal });
      }

      if (pt && unit.team === 'player' && portals.length >= 2 && isPortalActive(pt, units, unit.id)) {
        const exit = getExitPortal(pt, portals, units, unit.id);
        if (exit && !isObstacle(exit.pos, obstacles)) {
          const exitOcc = unitAt(exit.pos, units);
          if (!exitOcc) {
            const exitKey = posKey(exit.pos);
            if ((bestCost.get(exitKey) ?? Infinity) > nextCost) {
              bestCost.set(exitKey, nextCost);
              const warpPath = [...current.path, next, exit.pos];
              result.set(exitKey, { cost: nextCost, path: warpPath, viaPortal: true });
              queue.push({ pos: exit.pos, cost: nextCost, path: warpPath, viaPortal: true });
            }
          }
        }
      }
    }
  }

  result.delete(posKey(unit.pos));
  return result;
}

/**
 * Simple supercover Bresenham line-of-sight check between two grid positions.
 */
export function hasLineOfSight(
  from: GridPos,
  to: GridPos,
  obstacles: GridPos[],
  units: Unit[]
): boolean {
  const dx = Math.abs(to.x - from.x);
  const dy = Math.abs(to.y - from.y);
  const sx = from.x < to.x ? 1 : -1;
  const sy = from.y < to.y ? 1 : -1;
  let x = from.x;
  let y = from.y;
  let err = dx - dy;

  while (!(x === to.x && y === to.y)) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
    if (x === to.x && y === to.y) break;
    if (isObstacle({ x, y }, obstacles)) return false;
    const occ = unitAt({ x, y }, units);
    if (occ) return false;
  }
  return true;
}

/**
 * Computes valid target tiles for a spell.
 * For portal-capable spells, casting on an active portal redirects from the linked exit portal!
 */
export function computeSpellTargetTiles(
  caster: Unit,
  spell: Spell,
  obstacles: GridPos[],
  units: Unit[],
  portals: Portal[],
  bombs: Bomb[] = [],
  walls: SpartanWall[] = []
): GridPos[] {
  if (caster.pa < spell.paCost) return [];
  if ((caster.cooldowns[spell.id] ?? 0) > 0) return [];

  if (spell.targetMode === 'self') {
    return [caster.pos];
  }

  if (spell.spartanBonusLeap) {
    const validLeap: GridPos[] = [];
    for (let x = 0; x < GRID_COLS; x++) {
      for (let y = 0; y < GRID_ROWS; y++) {
        const p = { x, y };
        if (isObstacle(p, obstacles) || wallAt(p, walls) || bombAt(p, bombs) || unitAt(p, units)) continue;
        const adjacentToUnit = neighbors4(p).some((n) => {
          const adj = unitAt(n, units);
          return Boolean(adj && adj.alive && adj.id !== caster.id);
        });
        if (adjacentToUnit) validLeap.push(p);
      }
    }
    return validLeap;
  }

  const hasEagleEye = Boolean(caster.eagleEyeTurns && caster.eagleEyeTurns > 0);
  const hasHalconMode = caster.archetype === 'gunslinger' && caster.coltMode === 'halcon';
  const effectiveMaxRange =
    spell.maxRange + (hasEagleEye ? 3 : 0) + (hasHalconMode && spell.maxRange > 0 ? 2 : 0);
  const effectiveRequiresLos = spell.requiresLos && !hasEagleEye;

  const valid: GridPos[] = [];
  for (let x = 0; x < GRID_COLS; x++) {
    for (let y = 0; y < GRID_ROWS; y++) {
      const p = { x, y };
      const dist = manhattan(caster.pos, p);
      if (dist < spell.minRange || dist > effectiveMaxRange) continue;
      if (spell.linear && caster.pos.x !== x && caster.pos.y !== y) continue;
      if (isObstacle(p, obstacles)) continue;
      if (effectiveRequiresLos && !hasLineOfSight(caster.pos, p, obstacles, units)) continue;

      const occ = unitAt(p, units);
      const pt = portalAt(p, portals);
      const bm = bombAt(p, bombs);

      if (spell.portalAction) {
        if (!occ || pt) valid.push(p);
        continue;
      }

      if (spell.bombAction || spell.summonBotAction) {
        if (!occ && !bm) valid.push(p);
        continue;
      }

      if (spell.detonateAction || spell.swapWithBomb) {
        if (bm) valid.push(p);
        continue;
      }

      if (spell.botPush || spell.botPull) {
        if ((occ && occ.id !== caster.id) || bm) valid.push(p);
        continue;
      }

      if (spell.sporeTransformAction) {
        if (occ && occ.alive && occ.isSporeMushroom && occ.ownerId === caster.id) valid.push(p);
        continue;
      }

      if (spell.targetMode === 'empty') {
        if (!occ && !bm) valid.push(p);
        continue;
      }

      if (spell.cloneSwapAction) {
        if (occ && occ.id === caster.ownerId) valid.push(p);
        continue;
      }

      if (spell.targetMode === 'unit') {
        if (occ && occ.id !== caster.id && !(occ.team !== caster.team && (occ.invisibleTurns ?? 0) > 0)) {
          valid.push(p);
        }
        continue;
      }

      if (spell.targetMode === 'enemy') {
        if (occ && (occ.team !== caster.team || occ.isColtCoffin) && (occ.invisibleTurns ?? 0) <= 0) {
          if (!spell.maxCastsPerTarget || (caster.hitsByTarget?.[occ.id] ?? 0) < spell.maxCastsPerTarget) {
            valid.push(p);
          }
        } else if (spell.pullDistance && bm) {
          valid.push(p);
        } else if (spell.canUsePortal && pt && portals.length >= 2) {
          // Allow casting into a portal when an enemy can be hit from the synchronized exit portal
          const redirected = resolvePortalTarget(caster.pos, p, portals, units, obstacles, spell.requiresLos);
          const exitTargetOcc = unitAt(redirected.targetPos, units);
          if (
            redirected.usedPortal &&
            exitTargetOcc &&
            exitTargetOcc.team !== caster.team &&
            (exitTargetOcc.invisibleTurns ?? 0) <= 0
          ) {
            valid.push(p);
          }
        }
        continue;
      }

      // 'any'
      valid.push(p);
    }
  }
  return valid;
}

/**
 * Resolves exact Dofus Eliotrope MIRROR portal redirection:
 * If the caster fires from `casterPos` into `entry` with offset `(dx, dy) = entry - casterPos`,
 * the spell exits from `exit` with the EXACT same offset `(dx, dy)`:
 *   target = exit + (entry - casterPos)
 * Clamps inside the board bounds (and stops cleanly before a wall if requiresLos is true).
 */
export function resolvePortalTarget(
  casterPos: GridPos,
  clickedPos: GridPos,
  portals: Portal[],
  units: Unit[],
  obstacles: GridPos[] = [],
  _requiresLos: boolean = false
): PortalRedirectResult {
  const entry = portalAt(clickedPos, portals);
  // If no portal, fewer than 2 active portals, OR the entry portal is occupied (disabled), do not redirect
  if (!entry || portals.length < 2 || !isPortalActive(entry, units)) {
    return {
      usedPortal: false,
      entryPortal: null,
      exitPortal: null,
      chain: [],
      targetPos: clickedPos,
      damageMultiplier: 1,
      hops: 0,
    };
  }

  const chain = getPortalChain(entry, portals, units);
  const exit = chain[chain.length - 1];
  if (!exit || exit.id === entry.id || chain.length < 2) {
    return {
      usedPortal: false,
      entryPortal: null,
      exitPortal: null,
      chain: [],
      targetPos: clickedPos,
      damageMultiplier: 1,
      hops: 0,
    };
  }

  // Exact mirror offset vector: caster -> entry replicated from exit
  const dx = entry.pos.x - casterPos.x;
  const dy = entry.pos.y - casterPos.y;
  const rawTarget: GridPos = { x: exit.pos.x + dx, y: exit.pos.y + dy };

  // Walk along the exact mirrored ray so out-of-bounds clamps cleanly to the edge tile
  let targetPos: GridPos = rawTarget;
  if (!inBounds(rawTarget)) {
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    let lastValid: GridPos = { ...exit.pos };
    for (let i = 1; i <= steps; i++) {
      const px = exit.pos.x + Math.round((dx * i) / steps);
      const py = exit.pos.y + Math.round((dy * i) / steps);
      if (!inBounds({ x: px, y: py })) break;
      if (isObstacle({ x: px, y: py }, obstacles)) break;
      lastValid = { x: px, y: py };
    }
    targetPos = lastValid;
  }

  const hops = Math.min(chain.length - 1, 3);
  // +5% damage for each tile of distance between consecutive nearest portals in the chain
  let totalPortalDist = 0;
  for (let i = 0; i < chain.length - 1; i++) {
    totalPortalDist += manhattan(chain[i].pos, chain[i + 1].pos);
  }
  const damageMultiplier = 1 + totalPortalDist * 0.05;

  return {
    usedPortal: true,
    entryPortal: entry,
    exitPortal: exit,
    chain,
    targetPos,
    damageMultiplier,
    hops,
  };
}

export function getAoeTiles(center: GridPos, aoe: Spell['aoe']): GridPos[] {
  if (aoe === 'single') return [center];
  const tiles: GridPos[] = [];
  if (aoe === 'cross1') {
    const offsets = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ];
    for (const o of offsets) {
      const p = { x: center.x + o.x, y: center.y + o.y };
      if (inBounds(p)) tiles.push(p);
    }
    return tiles;
  }
  if (aoe === 'cross3') {
    tiles.push(center);
    const dirs = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ];
    for (const d of dirs) {
      for (let dist = 1; dist <= 3; dist++) {
        const p = { x: center.x + d.x * dist, y: center.y + d.y * dist };
        if (inBounds(p)) tiles.push(p);
      }
    }
    return tiles;
  }
  // diamond1 / diamond2 / diamond3 / diamond4
  const radius =
    aoe === 'diamond4' ? 4 : aoe === 'diamond3' ? 3 : aoe === 'diamond2' ? 2 : 1;
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const p = { x: center.x + dx, y: center.y + dy };
      if (inBounds(p)) tiles.push(p);
    }
  }
  return tiles;
}

export function getElementalMultiplier(
  attackEl: ElementType,
  defenderEl: ElementType
): { mult: number; relation: 'weak' | 'resist' | 'neutral' } {
  if (ELEMENT_META[attackEl].beats === defenderEl) {
    return { mult: ELEMENT_ADVANTAGE_MULTIPLIER, relation: 'weak' };
  }
  if (ELEMENT_META[attackEl].weakTo === defenderEl) {
    return { mult: ELEMENT_RESIST_MULTIPLIER, relation: 'resist' };
  }
  return { mult: 1, relation: 'neutral' };
}

export function computeDamage(params: {
  baseDamage: number;
  attacker: Unit;
  defender: Unit;
  element: ElementType;
  distance: number;
  portalMultiplier?: number;
  timingMultiplier?: number;
  distanceBonus?: boolean;
  missingHpBonus?: boolean;
  sweetSpot50HpBonus?: boolean;
}): {
  amount: number;
  isCrit: boolean;
  elementRelation: 'weak' | 'resist' | 'neutral';
  furyBonus: number;
  rangeBonus: boolean;
  sweetSpot50Pct: number;
} {
  const {
    baseDamage,
    attacker,
    defender,
    element,
    distance,
    portalMultiplier = 1,
    timingMultiplier = 1,
    distanceBonus,
    missingHpBonus,
    sweetSpot50HpBonus,
  } = params;

  if (defender.statuses.some((s) => s.type === 'invulnerable')) {
    const el = getElementalMultiplier(element, defender.element);
    return {
      amount: 0,
      isCrit: false,
      elementRelation: el.relation,
      furyBonus: 0,
      rangeBonus: false,
      sweetSpot50Pct: 0,
    };
  }

  let dmg = baseDamage + attacker.atk;

  // Optional missing HP bonus if a spell ever uses it
  let furyBonus = 0;
  if (missingHpBonus) {
    const missingRatio = Math.max(0, 1 - attacker.hp / attacker.maxHp);
    const stacks = Math.floor(missingRatio / 0.2);
    furyBonus = stacks * 0.1;
    dmg *= 1 + furyBonus;
  }

  // Kairo's Pulso del 50% passive: peaks at +100% damage (x2.0) when exactly at 50% HP
  let sweetSpot50Pct = 0;
  if (sweetSpot50HpBonus) {
    const prox = getSweetSpot50Pct(attacker.hp, attacker.maxHp);
    sweetSpot50Pct = Math.round(prox * 100);
    furyBonus = Math.max(furyBonus, prox);
    dmg *= 1 + prox;
  }

  // Colt's Powder passive: +18% if distance >= 4
  let rangeBonus = false;
  if ((attacker.archetype === 'gunslinger' || distanceBonus) && distance >= 4) {
    dmg *= 1.18;
    rangeBonus = true;
  }

  // Frost weakens attacker
  const frost = attacker.statuses.find((s) => s.type === 'frost');
  if (frost) {
    dmg *= 1 - frost.value / 100;
  }

  // Fury increases attacker damage (e.g., Red Griffin Furia Carmesí +30%)
  const fury = attacker.statuses.find((s) => s.type === 'fury');
  if (fury) {
    dmg *= 1 + fury.value / 100;
  }

  // Purple Griffin Viento Arcano buff (+10% spell damage)
  const griffinBuff = attacker.statuses.find((s) => s.type === 'griffin_buff');
  if (griffinBuff) {
    dmg *= 1 + griffinBuff.value / 100;
  }

  // Prismatic Unicorn Gold Mode: +100% damage for that turn
  if (attacker.unicornGoldMode) {
    dmg *= 2;
  }

  // Prismatic Unicorn Purple Phase (index 3): -15% incoming damage to Celestia
  if (defender.dragonVariant === 'unicorn_boss' && defender.unicornPhaseIndex === 3) {
    dmg *= 0.85;
  }

  // Real Thestral boss deals +33% damage for each hit the target took from Thestral illusions
  if (
    attacker.dragonVariant === 'thestral_boss' &&
    !attacker.isThestralIllusion &&
    (defender.thestralIllusionHits ?? 0) > 0
  ) {
    dmg *= 1 + (defender.thestralIllusionHits ?? 0) * 0.33;
  }

  // Vulnerable increases damage taken
  const vulnerable = defender.statuses.find((s) => s.type === 'vulnerable');
  if (vulnerable) {
    dmg *= 1 + vulnerable.value / 100;
  }

  // Portal redirection multiplier
  dmg *= portalMultiplier;

  // Gunslinger timing bar multiplier (+25% red, +50% green, +200% yellow)
  dmg *= timingMultiplier;

  // Hombre Bestia fusion state: +50% damage!
  if (attacker.beastFormTurns && attacker.beastFormTurns > 0) {
    dmg *= 1.5;
  }

  // Colt's Ojo de Halcón buff: +15% damage!
  if (attacker.eagleEyeTurns && attacker.eagleEyeTurns > 0) {
    dmg *= 1.15;
  }

  // Elemental rock-paper-scissors
  const el = getElementalMultiplier(element, defender.element);
  dmg *= el.mult;

  // Critical hit (14% chance, 1.3x)
  const isCrit = Math.random() < 0.14;
  if (isCrit) dmg *= 1.3;

  return {
    amount: Math.max(8, Math.round(dmg)),
    isCrit,
    elementRelation: el.relation,
    furyBonus,
    rangeBonus,
    sweetSpot50Pct,
  };
}

export function getSweetSpot50Pct(hp: number, maxHp: number): number {
  const safeMax = Math.max(1, maxHp);
  const ratio = Math.max(0, Math.min(1, hp / safeMax));
  const distFrom50 = Math.abs(ratio - 0.5);
  if (distFrom50 <= 0.02) return 1;
  return Math.max(0, 1 - distFrom50 / 0.5);
}

/**
 * Push or pull a target unit along the axis from `origin`.
 * Returns final position and collision count (for wall/unit collision bonus damage).
 */
export function resolvePushPull(
  origin: GridPos,
  target: Unit,
  distance: number, // positive = push away, negative = pull closer
  units: Unit[],
  obstacles: GridPos[],
  bombs: Bomb[] = [],
  walls: SpartanWall[] = []
): { finalPos: GridPos; collisions: number; collidedUnit?: Unit; hitWall?: SpartanWall; path: GridPos[] } {
  const dx = target.pos.x - origin.x;
  const dy = target.pos.y - origin.y;
  let stepX = 0;
  let stepY = 0;
  if (Math.abs(dx) >= Math.abs(dy)) {
    stepX = dx === 0 ? 1 : Math.sign(dx);
  } else {
    stepY = dy === 0 ? 1 : Math.sign(dy);
  }

  if (distance < 0) {
    stepX = -stepX;
    stepY = -stepY;
  }

  let current = { ...target.pos };
  let collisions = 0;
  let collidedUnit: Unit | undefined;
  let hitWall: SpartanWall | undefined;
  const path: GridPos[] = [];
  const steps = Math.abs(distance);

  for (let i = 0; i < steps; i++) {
    const next = { x: current.x + stepX, y: current.y + stepY };
    if (!inBounds(next)) {
      collisions = steps - i;
      break;
    }
    const w = wallAt(next, walls);
    if (w) {
      hitWall = w;
      collisions = steps - i;
      break;
    }
    if (isObstacle(next, obstacles)) {
      collisions = steps - i;
      break;
    }
    if (bombAt(next, bombs)) {
      collisions = steps - i;
      break;
    }
    const occ = unitAt(next, units);
    if (occ && occ.id !== target.id) {
      collisions = steps - i;
      collidedUnit = occ;
      break;
    }
    current = next;
    path.push({ ...next });
  }

  return { finalPos: current, collisions, collidedUnit, hitWall, path };
}

export function resolveBombPushPull(
  origin: GridPos,
  bomb: Bomb,
  distance: number, // positive = push away, negative = pull closer
  units: Unit[],
  obstacles: GridPos[],
  bombs: Bomb[]
): { finalPos: GridPos; path: GridPos[] } {
  const dx = bomb.pos.x - origin.x;
  const dy = bomb.pos.y - origin.y;
  let stepX = 0;
  let stepY = 0;
  if (Math.abs(dx) >= Math.abs(dy)) {
    stepX = dx === 0 ? 1 : Math.sign(dx);
  } else {
    stepY = dy === 0 ? 1 : Math.sign(dy);
  }

  if (distance < 0) {
    stepX = -stepX;
    stepY = -stepY;
  }

  let current = { ...bomb.pos };
  const path: GridPos[] = [];
  const steps = Math.abs(distance);

  for (let i = 0; i < steps; i++) {
    const next = { x: current.x + stepX, y: current.y + stepY };
    if (!inBounds(next) || isObstacle(next, obstacles)) break;
    if (unitAt(next, units)) break;
    const otherBomb = bombAt(next, bombs);
    if (otherBomb && otherBomb.id !== bomb.id) break;
    current = next;
    path.push({ ...next });
  }

  return { finalPos: current, path };
}

export function getDragonAttackRange(dragon: Unit): number {
  if (dragon.isBoss) return 3;
  if (dragon.element === 'water') return 3; // Dragón azul: 3 de alcance
  if (dragon.element === 'earth') return 1; // Dragón verde: cuerpo a cuerpo
  if (dragon.element === 'air') return 5;   // Dragón morado: hasta 5 de alcance
  return 3;                                  // Dragón rojo: 3 de alcance
}

/**
 * Akali-style W smoke ring (revised):
 * Outer ring reduced from 3 to 2 tiles outward in each direction (Chebyshev distance 2..3),
 * PLUS the 4 corner squares of the 8 tiles surrounding the cast center (|dx|===1 && |dy|===1).
 * Leaves the inner '+' cross (center + 4 orthogonal neighbors) clear.
 */
export function computeSmokeTiles(center: GridPos): GridPos[] {
  const tiles: GridPos[] = [];
  for (let dx = -3; dx <= 3; dx++) {
    for (let dy = -3; dy <= 3; dy++) {
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);
      const cheb = Math.max(adx, ady);
      const isInnerCorner = adx === 1 && ady === 1;
      const isOuterRing = cheb >= 2 && cheb <= 3;
      if (!isInnerCorner && !isOuterRing) continue;
      const p = { x: center.x + dx, y: center.y + dy };
      if (inBounds(p)) tiles.push(p);
    }
  }
  return tiles;
}

export function isTileInSmoke(
  pos: GridPos,
  smokeZone: SmokeZone | null | undefined,
  shurikenMark?: ShurikenMark | null
): boolean {
  if (smokeZone && smokeZone.turnsLeft > 0 && smokeZone.tiles.some((t) => t.x === pos.x && t.y === pos.y)) {
    return true;
  }
  if (
    shurikenMark &&
    shurikenMark.kind === 'smoke' &&
    shurikenMark.turnsLeft > 0 &&
    shurikenMark.pos.x === pos.x &&
    shurikenMark.pos.y === pos.y
  ) {
    return true;
  }
  return false;
}

/**
 * Computes AI move + target (hero, Tymabot summon, bomb, or blind smoke search) for an elemental dragon.
 */
export function chooseDragonAction(
  dragon: Unit,
  units: Unit[],
  obstacles: GridPos[],
  portals: Portal[],
  bombs: Bomb[] = [],
  smokeZone: SmokeZone | null = null,
  shurikenMark: ShurikenMark | null = null
): {
  movePath: GridPos[];
  targetId: string | null;
  targetBombId: string | null;
  blindSmokeTargetPos: GridPos | null;
  attackKind: 'melee' | 'breath' | 'none';
} {
  const heroes = units.filter(
    (u) => u.alive && u.team === 'player' && !u.isShadowClone && !isTileInSmoke(u.pos, smokeZone, shurikenMark)
  );
  const hasActiveSmoke = Boolean(
    (smokeZone && smokeZone.turnsLeft > 0 && smokeZone.tiles.length > 0) ||
      (shurikenMark && shurikenMark.kind === 'smoke' && shurikenMark.turnsLeft > 0)
  );
  if (heroes.length === 0 && bombs.length === 0 && !hasActiveSmoke) {
    return { movePath: [dragon.pos], targetId: null, targetBombId: null, blindSmokeTargetPos: null, attackKind: 'none' };
  }

  const reachable = computeReachableTiles(dragon, units, obstacles, portals, bombs);
  const candidates: Array<{ pos: GridPos; path: GridPos[] }> = [
    { pos: dragon.pos, path: [dragon.pos] },
  ];
  reachable.forEach((info, key) => {
    const [x, y] = key.split(',').map(Number);
    candidates.push({ pos: { x, y }, path: info.path });
  });

  const attackRange = getDragonAttackRange(dragon);
  const linkedBombIds = new Set<string>();
  if (bombs.length >= 2) {
    const links = computeBombGlyphs(bombs, obstacles, 10).links;
    links.forEach((l) => {
      linkedBombIds.add(l.from.id);
      linkedBombIds.add(l.to.id);
    });
  }

  let bestScore = -Infinity;
  let bestChoice: {
    movePath: GridPos[];
    targetId: string | null;
    targetBombId: string | null;
    blindSmokeTargetPos: GridPos | null;
    attackKind: 'melee' | 'breath' | 'none';
  } = { movePath: [dragon.pos], targetId: null, targetBombId: null, blindSmokeTargetPos: null, attackKind: 'none' };

  for (const cand of candidates) {
    // Evaluate attacking visible player heroes & Tymabot
    for (const hero of heroes) {
      const dist = manhattan(cand.pos, hero.pos);
      const canHit = dist <= attackRange;
      let score = 0;
      if (canHit) {
        score += hero.isSummon ? 175 : 200;
        score += Math.max(0, 1 - hero.hp / hero.maxHp) * 90;
        if (hero.archetype === 'gunslinger' || hero.archetype === 'portal_mage' || hero.archetype === 'elemental_mage') score += 25;
        if (dragon.isBoss && dist >= 2 && dist <= 3) score += 18;
        else if (dragon.element === 'air' && dist >= 3) score += 20;
        else if (dragon.element === 'water' && dist >= 2) score += 15;
        else if (dragon.element === 'earth' && dist === 1) score += 18;
        else if (!dragon.isBoss && dist === 1) score += 15;
      } else {
        score -= dist * 18;
      }

      if (score > bestScore) {
        bestScore = score;
        bestChoice = {
          movePath: cand.path,
          targetId: canHit ? hero.id : null,
          targetBombId: null,
          blindSmokeTargetPos: null,
          attackKind: canHit ? (dist >= 2 ? 'breath' : 'melee') : 'none',
        };
      }
    }

    // Evaluate attacking nearby bombs so dragons can destroy them!
    for (const bm of bombs) {
      const dist = manhattan(cand.pos, bm.pos);
      if (dist > attackRange) continue;
      let score = 185;
      if (linkedBombIds.has(bm.id)) score += 45;
      score += (bm.charge ?? 0) * 20;
      score += Math.max(0, 1 - bm.hp / Math.max(1, bm.maxHp)) * 55;
      if (dist === 1) score += 12;

      if (score > bestScore) {
        bestScore = score;
        bestChoice = {
          movePath: cand.path,
          targetId: null,
          targetBombId: bm.id,
          blindSmokeTargetPos: null,
          attackKind: dist >= 2 ? 'breath' : 'melee',
        };
      }
    }
  }

  // If no visible player targets exist, search and strike blindly inside the smoke shroud!
  if (heroes.length === 0 && hasActiveSmoke) {
    const smokeTiles: GridPos[] = [
      ...(smokeZone && smokeZone.turnsLeft > 0 ? smokeZone.tiles : []),
      ...(shurikenMark && shurikenMark.kind === 'smoke' && shurikenMark.turnsLeft > 0 ? [shurikenMark.pos] : []),
    ];
    const inRangeCandidates: Array<{ path: GridPos[]; tile: GridPos; dist: number }> = [];
    let nearestMove: { path: GridPos[]; dist: number } = { path: [dragon.pos], dist: Infinity };

    for (const cand of candidates) {
      for (const st of smokeTiles) {
        const dist = manhattan(cand.pos, st);
        if (dist < nearestMove.dist) {
          nearestMove = { path: cand.path, dist };
        }
        if (dist >= 1 && dist <= attackRange) {
          inRangeCandidates.push({ path: cand.path, tile: st, dist });
        }
      }
    }

    if (inRangeCandidates.length > 0) {
      const pick = inRangeCandidates[Math.floor(Math.random() * inRangeCandidates.length)];
      bestChoice = {
        movePath: pick.path,
        targetId: null,
        targetBombId: null,
        blindSmokeTargetPos: { ...pick.tile },
        attackKind: pick.dist >= 2 ? 'breath' : 'melee',
      };
    } else {
      bestChoice = {
        movePath: nearestMove.path,
        targetId: null,
        targetBombId: null,
        blindSmokeTargetPos: null,
        attackKind: 'none',
      };
    }
  }

  return bestChoice;
}

export const TIMING_BAR_SEGMENTS = {
  redLeft: [18, 36] as const,
  greenLeft: [36, 47] as const,
  yellow: [47, 53] as const,
  greenRight: [53, 64] as const,
  redRight: [64, 82] as const,
};

export function evaluateTimingShot(value: number): {
  zone: TimingZone;
  multiplier: number;
  label: string;
  bonusText: string;
} {
  const v = Math.max(0, Math.min(100, value));
  if (v >= TIMING_BAR_SEGMENTS.yellow[0] && v <= TIMING_BAR_SEGMENTS.yellow[1]) {
    return { zone: 'yellow', multiplier: 3.0, label: '¡DIANA +200%!', bonusText: '+200%' };
  }
  if (
    (v >= TIMING_BAR_SEGMENTS.greenLeft[0] && v <= TIMING_BAR_SEGMENTS.greenLeft[1]) ||
    (v >= TIMING_BAR_SEGMENTS.greenRight[0] && v <= TIMING_BAR_SEGMENTS.greenRight[1])
  ) {
    return { zone: 'green', multiplier: 1.5, label: '¡CERTERO +50%!', bonusText: '+50%' };
  }
  if (
    (v >= TIMING_BAR_SEGMENTS.redLeft[0] && v <= TIMING_BAR_SEGMENTS.redLeft[1]) ||
    (v >= TIMING_BAR_SEGMENTS.redRight[0] && v <= TIMING_BAR_SEGMENTS.redRight[1])
  ) {
    return { zone: 'red', multiplier: 1.25, label: '¡ROCE +25%!', bonusText: '+25%' };
  }
  return { zone: 'miss', multiplier: 1.0, label: 'NORMAL', bonusText: '' };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

type FormationPreset = Omit<PrepFormation, 'id'>;

/**
 * Eight balanced tactical starting formations on the 12x9 arena.
 * Strictly placed in x in {0..3, 8..11} so they never overlap midfield wall presets (x in {4..7}).
 * Every preset maintains an exact ~7-tile closest frontline distance.
 */
const FORMATION_PRESETS: FormationPreset[] = [
  {
    key: 'norte',
    label: 'Flanco Norte',
    shortLabel: 'Norte',
    anchor: { x: 1, y: 2 },
    heroSpawns: [
      { x: 2, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 3 },
    ],
    enemySpawns: [
      { x: 8, y: 4 },
      { x: 9, y: 5 },
      { x: 10, y: 6 },
      { x: 9, y: 3 },
    ],
    heroFacing: 'right',
    enemyFacing: 'left',
  },
  {
    key: 'centro',
    label: 'Vanguardia Central',
    shortLabel: 'Centro',
    anchor: { x: 1, y: 4 },
    heroSpawns: [
      { x: 2, y: 3 },
      { x: 1, y: 4 },
      { x: 2, y: 5 },
    ],
    enemySpawns: [
      { x: 9, y: 3 },
      { x: 10, y: 4 },
      { x: 9, y: 5 },
      { x: 10, y: 2 },
    ],
    heroFacing: 'right',
    enemyFacing: 'left',
  },
  {
    key: 'sur',
    label: 'Flanco Sur',
    shortLabel: 'Sur',
    anchor: { x: 1, y: 6 },
    heroSpawns: [
      { x: 2, y: 5 },
      { x: 1, y: 6 },
      { x: 2, y: 7 },
    ],
    enemySpawns: [
      { x: 8, y: 4 },
      { x: 9, y: 3 },
      { x: 10, y: 2 },
      { x: 9, y: 5 },
    ],
    heroFacing: 'right',
    enemyFacing: 'left',
  },
  {
    key: 'este',
    label: 'Flanco Este',
    shortLabel: 'Este',
    anchor: { x: 10, y: 4 },
    heroSpawns: [
      { x: 9, y: 3 },
      { x: 10, y: 4 },
      { x: 9, y: 5 },
    ],
    enemySpawns: [
      { x: 2, y: 3 },
      { x: 1, y: 4 },
      { x: 2, y: 5 },
      { x: 1, y: 2 },
    ],
    heroFacing: 'left',
    enemyFacing: 'right',
  },
  {
    key: 'este_norte',
    label: 'Noreste',
    shortLabel: 'NE',
    anchor: { x: 10, y: 2 },
    heroSpawns: [
      { x: 9, y: 1 },
      { x: 10, y: 2 },
      { x: 9, y: 3 },
    ],
    enemySpawns: [
      { x: 3, y: 4 },
      { x: 2, y: 5 },
      { x: 1, y: 6 },
      { x: 2, y: 3 },
    ],
    heroFacing: 'left',
    enemyFacing: 'right',
  },
  {
    key: 'este_sur',
    label: 'Sureste',
    shortLabel: 'SE',
    anchor: { x: 10, y: 6 },
    heroSpawns: [
      { x: 9, y: 5 },
      { x: 10, y: 6 },
      { x: 9, y: 7 },
    ],
    enemySpawns: [
      { x: 3, y: 4 },
      { x: 2, y: 3 },
      { x: 1, y: 2 },
      { x: 2, y: 5 },
    ],
    heroFacing: 'left',
    enemyFacing: 'right',
  },
  {
    key: 'linea_oeste',
    label: 'Línea Oeste',
    shortLabel: 'Línea O',
    anchor: { x: 3, y: 4 },
    heroSpawns: [
      { x: 3, y: 2 },
      { x: 3, y: 4 },
      { x: 3, y: 6 },
    ],
    enemySpawns: [
      { x: 10, y: 2 },
      { x: 10, y: 4 },
      { x: 10, y: 6 },
      { x: 11, y: 4 },
    ],
    heroFacing: 'right',
    enemyFacing: 'left',
  },
  {
    key: 'linea_este',
    label: 'Línea Este',
    shortLabel: 'Línea E',
    anchor: { x: 8, y: 4 },
    heroSpawns: [
      { x: 8, y: 2 },
      { x: 8, y: 4 },
      { x: 8, y: 6 },
    ],
    enemySpawns: [
      { x: 1, y: 2 },
      { x: 1, y: 4 },
      { x: 1, y: 6 },
      { x: 0, y: 4 },
    ],
    heroFacing: 'left',
    enemyFacing: 'right',
  },
];

export const PREP_FORMATIONS: PrepFormation[] = FORMATION_PRESETS.slice(0, 4).map((f, idx) => ({
  ...f,
  id: idx + 1,
}));

/**
 * Generates 4 starting formations for a new map.
 * Repeats EXACTLY 1 preset from the previous map and selects 3 different presets.
 */
export function buildMapPrepFormations(prevKeys?: string[] | null): PrepFormation[] {
  let chosen: FormationPreset[] = [];
  if (prevKeys && prevKeys.length > 0) {
    const prevPool = FORMATION_PRESETS.filter((f) => prevKeys.includes(f.key));
    const freshPool = FORMATION_PRESETS.filter((f) => !prevKeys.includes(f.key));
    const repeated = shuffleArray(prevPool).slice(0, 1);
    const news = shuffleArray(freshPool).slice(0, 3);
    chosen = shuffleArray([...repeated, ...news]);
  } else {
    chosen = FORMATION_PRESETS.slice(0, 4);
  }
  return chosen.map((f, idx) => ({
    ...f,
    id: idx + 1,
  }));
}

interface ObstaclePreset {
  id: string;
  shortLabel: string;
  obstacles: GridPos[];
}

/**
 * Eight distinct midfield wall presets (strictly x in {4..7}) so they never collide with any formation.
 */
const OBSTACLE_PRESETS: ObstaclePreset[] = [
  {
    id: 'pilares',
    shortLabel: 'Pilares',
    obstacles: [
      { x: 5, y: 2 },
      { x: 5, y: 6 },
      { x: 6, y: 2 },
      { x: 6, y: 6 },
    ],
  },
  {
    id: 'cruz',
    shortLabel: 'Cruz',
    obstacles: [
      { x: 5, y: 4 },
      { x: 6, y: 4 },
      { x: 4, y: 2 },
      { x: 7, y: 6 },
    ],
  },
  {
    id: 'pasillo',
    shortLabel: 'Pasillo',
    obstacles: [
      { x: 5, y: 1 },
      { x: 5, y: 3 },
      { x: 6, y: 5 },
      { x: 6, y: 7 },
    ],
  },
  {
    id: 'diagonales',
    shortLabel: 'Diagonal',
    obstacles: [
      { x: 4, y: 6 },
      { x: 5, y: 4 },
      { x: 6, y: 4 },
      { x: 7, y: 2 },
    ],
  },
  {
    id: 'bastion',
    shortLabel: 'Bastión',
    obstacles: [
      { x: 4, y: 3 },
      { x: 4, y: 5 },
      { x: 7, y: 3 },
      { x: 7, y: 5 },
    ],
  },
  {
    id: 'abierto',
    shortLabel: 'Abierto',
    obstacles: [
      { x: 4, y: 3 },
      { x: 7, y: 5 },
    ],
  },
  {
    id: 'arcos',
    shortLabel: 'Arcos',
    obstacles: [
      { x: 5, y: 0 },
      { x: 5, y: 8 },
      { x: 6, y: 3 },
      { x: 6, y: 5 },
    ],
  },
  {
    id: 'rombo',
    shortLabel: 'Rombo',
    obstacles: [
      { x: 4, y: 4 },
      { x: 7, y: 4 },
      { x: 5, y: 2 },
      { x: 6, y: 6 },
    ],
  },
];

/**
 * Generates 3 wall options (A, B, C) for a new map.
 * Repeats EXACTLY 1 wall preset from the previous map and selects 2 different presets.
 */
export function buildMapObstacleOptions(prevIds?: string[] | null): ObstacleLayout[] {
  let chosen: ObstaclePreset[] = [];
  if (prevIds && prevIds.length > 0) {
    const prevPool = OBSTACLE_PRESETS.filter((p) => prevIds.includes(p.id));
    const freshPool = OBSTACLE_PRESETS.filter((p) => !prevIds.includes(p.id));
    const repeated = shuffleArray(prevPool).slice(0, 1);
    const news = shuffleArray(freshPool).slice(0, 2);
    chosen = shuffleArray([...repeated, ...news]);
  } else {
    chosen = shuffleArray(OBSTACLE_PRESETS).slice(0, 3);
  }
  const codes: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
  return chosen.map((p, idx) => ({
    id: p.id,
    code: codes[idx],
    label: `${codes[idx]} · ${p.shortLabel}`,
    shortLabel: p.shortLabel,
    obstacles: p.obstacles.filter(inBounds).map((pt) => ({ ...pt })),
  }));
}

export function getStageObstacleOptions(_baseObstacles: GridPos[]): ObstacleLayout[] {
  return buildMapObstacleOptions(null);
}

export function pickStageObstacleLayout(baseObstacles: GridPos[], excludeId?: string): ObstacleLayout {
  const pool = getStageObstacleOptions(baseObstacles);
  const candidates = excludeId ? pool.filter((l) => l.id !== excludeId) : pool;
  const pickFrom = candidates.length > 0 ? candidates : pool;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}

export function findNearestFreeTile(
  desired: GridPos,
  obstacles: GridPos[],
  occupiedKeys: Set<string>
): GridPos {
  const obsSet = new Set(obstacles.map(posKey));
  const start: GridPos = inBounds(desired) ? desired : { x: Math.max(0, Math.min(GRID_COLS - 1, desired.x)), y: Math.max(0, Math.min(GRID_ROWS - 1, desired.y)) };
  const startKey = posKey(start);
  if (!obsSet.has(startKey) && !occupiedKeys.has(startKey)) {
    return start;
  }
  const visited = new Set<string>([startKey]);
  const queue: GridPos[] = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of neighbors4(cur)) {
      const k = posKey(n);
      if (visited.has(k)) continue;
      visited.add(k);
      if (!obsSet.has(k) && !occupiedKeys.has(k)) {
        return n;
      }
      queue.push(n);
    }
  }
  return start;
}
