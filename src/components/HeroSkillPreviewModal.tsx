import React, { useEffect, useState } from 'react';
import { Footprints, Pause, Play, Sparkles, X } from 'lucide-react';
import { ELEMENT_META, GAME_ASSETS } from '../game/assets';
import { HeroDefinition, Spell } from '../game/types';
import { SpellGlyph } from './SpellIcons';
import { DragonSprite, ElementIcon, HeroSprite } from './UnitSprites';

interface HeroSkillPreviewModalProps {
  hero: HeroDefinition;
  onPlay: () => void;
  onClose: () => void;
}

// Isometric tile helper (matches actual in-game tactical diamond board feel)
const TILE_W = 86;
const TILE_H = 44;
const TILE_DEPTH = 14;
const ORIGIN_X = 310;
const ORIGIN_Y = 128;

function iso(gx: number, gy: number): { x: number; y: number } {
  return {
    x: ORIGIN_X + (gx - gy) * (TILE_W / 2),
    y: ORIGIN_Y + (gx + gy) * (TILE_H / 2),
  };
}

const COLS = 5;
const ROWS = 4;

const HERO_TILE = { gx: 0.9, gy: 2.35 };
const ENEMY_TILE = { gx: 3.15, gy: 1.0 };

const IsoBoardBackdrop: React.FC<{ activeElementColor: string; isSelfSpell: boolean }> = ({
  activeElementColor,
  isSelfSpell,
}) => {
  const tiles: React.ReactNode[] = [];
  for (let gy = 0; gy < ROWS; gy++) {
    for (let gx = 0; gx < COLS; gx++) {
      const c = iso(gx, gy);
      const isAlt = (gx + gy) % 2 === 0;
      const isHeroTile = gx === 1 && gy === 2;
      const isEnemyTile = gx === 3 && gy === 1;
      const isMidLine = (gx === 2 && gy === 1) || (gx === 2 && gy === 2);

      const topFill = isEnemyTile
        ? isSelfSpell
          ? isAlt ? '#dce6be' : '#cbe0a8'
          : '#f59e0b'
        : isHeroTile
          ? isSelfSpell
            ? '#fde047'
            : '#60a5fa'
          : isMidLine && !isSelfSpell
            ? isAlt ? '#c7dfd1' : '#b7d5c6'
            : isAlt
              ? '#e7dfc7'
              : '#d9ceb0';

      const topOpacity = isEnemyTile || isHeroTile ? 0.94 : 1;
      const pts = `${c.x},${c.y} ${c.x + TILE_W / 2},${c.y + TILE_H / 2} ${c.x},${c.y + TILE_H} ${c.x - TILE_W / 2},${c.y + TILE_H / 2}`;
      const leftFace = `${c.x - TILE_W / 2},${c.y + TILE_H / 2} ${c.x},${c.y + TILE_H} ${c.x},${c.y + TILE_H + TILE_DEPTH} ${c.x - TILE_W / 2},${c.y + TILE_H / 2 + TILE_DEPTH}`;
      const rightFace = `${c.x},${c.y + TILE_H} ${c.x + TILE_W / 2},${c.y + TILE_H / 2} ${c.x + TILE_W / 2},${c.y + TILE_H / 2 + TILE_DEPTH} ${c.x},${c.y + TILE_H + TILE_DEPTH}`;

      tiles.push(
        <g key={`${gx}-${gy}`}>
          <polygon points={leftFace} fill={isAlt ? '#7a634b' : '#6b553f'} stroke="#3c2b1f" strokeWidth="1" />
          <polygon points={rightFace} fill={isAlt ? '#5f4b37' : '#53412f'} stroke="#3c2b1f" strokeWidth="1" />
          <polygon
            points={pts}
            fill={topFill}
            fillOpacity={topOpacity}
            stroke={isEnemyTile && !isSelfSpell ? activeElementColor : '#4c3a2a'}
            strokeWidth={isEnemyTile || isHeroTile ? 2.2 : 1.1}
          />
          {isEnemyTile && !isSelfSpell && (
            <polygon
              points={pts}
              fill={activeElementColor}
              fillOpacity="0.28"
              stroke={activeElementColor}
              strokeWidth="2.4"
            />
          )}
        </g>
      );
    }
  }
  return <g>{tiles}</g>;
};

const PreviewStageVfx: React.FC<{ hero: HeroDefinition; spell: Spell; cycleKey: string }> = ({
  hero,
  spell,
  cycleKey,
}) => {
  const id = spell.id;
  const h = iso(HERO_TILE.gx, HERO_TILE.gy);
  const e = iso(ENEMY_TILE.gx, ENEMY_TILE.gy);
  const hx = h.x;
  const hy = h.y + TILE_H / 2;
  const ex = e.x;
  const ey = e.y + TILE_H / 2;
  const mx = (hx + ex) / 2;
  const my = (hy + ey) / 2;

  if (hero.archetype === 'portal_mage') {
    if (id === 'portal_astral') {
      return (
        <g key={cycleKey}>
          <g transform={`translate(${ex - 58}, ${ey + 4})`} className="animate-portal-spawn">
            <ellipse cx="0" cy="0" rx="28" ry="38" fill="#083344" stroke="#22d3ee" strokeWidth="4.2" />
            <ellipse cx="0" cy="0" rx="18" ry="26" fill="#67e8f9" opacity="0.9" className="animate-portal-pulse" />
            <ellipse cx="0" cy="0" rx="9" ry="14" fill="#ffffff" />
          </g>
          <g transform={`translate(${hx + 68}, ${hy + 4})`} className="animate-portal-spawn" style={{ animationDelay: '160ms' }}>
            <ellipse cx="0" cy="0" rx="22" ry="30" fill="#083344" stroke="#a5f3fc" strokeWidth="3.5" />
            <ellipse cx="0" cy="0" rx="14" ry="20" fill="#22d3ee" opacity="0.9" />
          </g>
          <line x1={hx + 68} y1={hy + 4} x2={ex - 58} y2={ey + 4} stroke="#67e8f9" strokeWidth="3.5" strokeDasharray="9 7" className="animate-dash-arc" />
          <text x={ex - 58} y={ey - 52} textAnchor="middle" fontSize="14" fontWeight="900" fill="#e0f2fe" stroke="#082f49" strokeWidth="3.5" paintOrder="stroke" className="animate-float-popup">
            PORTAL ACTIVO
          </text>
        </g>
      );
    }
    if (id === 'salto_eter') {
      return (
        <g key={cycleKey}>
          <g transform={`translate(${hx}, ${hy})`}>
            <g className="animate-portal-sweep-down">
              <ellipse cx="0" cy="0" rx="42" ry="15" fill="rgba(34,211,238,0.48)" stroke="#e0f2fe" strokeWidth="3.2" />
            </g>
          </g>
          <line x1={hx} y1={hy - 30} x2={ex - 96} y2={ey - 10} stroke="#22d3ee" strokeWidth="14" strokeLinecap="round" opacity="0.55" className="animate-portal-dash-streak" />
          <line x1={hx} y1={hy - 30} x2={ex - 96} y2={ey - 10} stroke="#e0f2fe" strokeWidth="6" strokeLinecap="round" className="animate-portal-dash-streak" />
          <g transform={`translate(${ex - 96}, ${ey + 18})`} style={{ animationDelay: '340ms' }}>
            <g className="animate-portal-sweep-up">
              <ellipse cx="0" cy="0" rx="40" ry="14" fill="rgba(165,243,252,0.58)" stroke="#ffffff" strokeWidth="3" />
            </g>
          </g>
          <text x={mx} y={my - 76} textAnchor="middle" fontSize="16" fontWeight="900" fill="#67e8f9" stroke="#082f49" strokeWidth="4" paintOrder="stroke" className="animate-float-popup">
            ¡TELETRANSPORTE!
          </text>
        </g>
      );
    }
    if (id === 'ofuscacion') {
      return (
        <g key={cycleKey}>
          <g transform={`translate(${hx + 18}, ${hy - 34}) rotate(-22)`}>
            <g className="animate-wakfu-beam">
              <rect x="0" y="-16" width="96" height="32" rx="16" fill="#0284c7" opacity="0.62" />
              <rect x="0" y="-10" width="96" height="20" rx="10" fill="#22d3ee" />
              <rect x="0" y="-4" width="96" height="8" rx="4" fill="#ffffff" />
            </g>
          </g>
          <g transform={`translate(${hx + 112}, ${hy - 72})`} className="animate-wakfu-portal-pop">
            <ellipse cx="0" cy="0" rx="15" ry="30" fill="#083344" stroke="#67e8f9" strokeWidth="3.5" />
          </g>
          {[-44, -22, 0, 22, 44].map((ox, i) => (
            <g key={i}>
              <g transform={`translate(${ex + ox}, ${ey - 122})`} className="animate-wakfu-portal-pop" style={{ animationDelay: `${120 + i * 75}ms` }}>
                <ellipse cx="0" cy="0" rx="18" ry="8" fill="#083344" stroke="#22d3ee" strokeWidth="2.8" />
                <ellipse cx="0" cy="0" rx="10" ry="4" fill="#e0f2fe" />
              </g>
              <line
                x1={ex + ox}
                y1={ey - 118}
                x2={ex + ox * 0.2}
                y2={ey - 12}
                stroke="#22d3ee"
                strokeWidth="7"
                strokeLinecap="round"
                className="animate-wakfu-rain-bolt"
                style={{ animationDelay: `${160 + i * 75}ms` }}
              />
              <line
                x1={ex + ox}
                y1={ey - 118}
                x2={ex + ox * 0.2}
                y2={ey - 12}
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
                className="animate-wakfu-rain-bolt"
                style={{ animationDelay: `${160 + i * 75}ms` }}
              />
            </g>
          ))}
          <text x={ex} y={ey - 76} textAnchor="middle" fontSize="22" fontWeight="900" fill="#67e8f9" stroke="#082f49" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
            -128
          </text>
        </g>
      );
    }
    if (id === 'tormenta_dimensional') {
      return (
        <g key={cycleKey} transform={`translate(${ex}, ${ey})`}>
          <polygon points="-58,-132 58,-132 22,12 -22,12" fill="rgba(34,211,238,0.32)" className="animate-tornado-portal" />
          <ellipse cx="0" cy="-98" rx="46" ry="11" fill="none" stroke="#22d3ee" strokeWidth="6" className="animate-tornado-band" />
          <ellipse cx="0" cy="-64" rx="35" ry="9" fill="none" stroke="#67e8f9" strokeWidth="5.2" className="animate-tornado-band" style={{ animationDelay: '90ms' }} />
          <ellipse cx="0" cy="-30" rx="24" ry="7" fill="none" stroke="#e0f2fe" strokeWidth="4.5" className="animate-tornado-band" style={{ animationDelay: '160ms' }} />
          <g transform="translate(0, -134)" className="animate-tornado-portal">
            <ellipse cx="0" cy="0" rx="64" ry="20" fill="#082f49" stroke="#22d3ee" strokeWidth="4.2" />
            <ellipse cx="0" cy="0" rx="38" ry="11" fill="#67e8f9" />
          </g>
          <text x="0" y="-76" textAnchor="middle" fontSize="23" fontWeight="900" fill="#fef08a" stroke="#082f49" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
            -145
          </text>
        </g>
      );
    }
    return (
      <g key={cycleKey}>
        <line x1={hx + 22} y1={hy - 36} x2={ex - 16} y2={ey - 30} stroke="#22d3ee" strokeWidth="13" strokeLinecap="round" opacity="0.65" className="animate-portal-dash-streak" />
        <line x1={hx + 22} y1={hy - 36} x2={ex - 16} y2={ey - 30} stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" className="animate-portal-dash-streak" />
        <text x={ex} y={ey - 84} textAnchor="middle" fontSize="21" fontWeight="900" fill="#e0f2fe" stroke="#082f49" strokeWidth="4" paintOrder="stroke" className="animate-float-popup">
          -92
        </text>
      </g>
    );
  }

  if (hero.archetype === 'gunslinger') {
    if (id === 'ojo_halcon') {
      return (
        <g key={cycleKey} transform={`translate(${hx}, ${hy - 98})`} className="animate-hawk-eye">
          <path d="M-34,0 Q0,-24 34,0 Q0,24 -34,0 Z" fill="#fef2f2" stroke="#dc2626" strokeWidth="3.5" />
          <circle cx="0" cy="0" r="10.5" fill="#dc2626" />
          <circle cx="0" cy="0" r="4.5" fill="#1c0808" />
          <text x="0" y="-32" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fde047" stroke="#7f1d1d" strokeWidth="3.5" paintOrder="stroke" className="animate-float-popup">
            +30% CRÍTICO
          </text>
        </g>
      );
    }
    if (id === 'castigo') {
      return (
        <g key={cycleKey} transform={`translate(${ex}, ${ey - 28})`}>
          {[-34, -17, 0, 17, 34].map((bx, i) => (
            <g key={i} className="animate-bullet-drop" style={{ animationDelay: `${i * 75}ms` }}>
              <rect x={bx - 4} y="-28" width="8" height="22" rx="3" fill="#fbbf24" stroke="#78350f" strokeWidth="1.6" />
            </g>
          ))}
          <text x="0" y="-68" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fde047" stroke="#78350f" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
            -118
          </text>
        </g>
      );
    }
    if (id === 'tiro_polvoriento') {
      return (
        <g key={cycleKey} transform={`translate(${ex}, ${ey - 10})`}>
          <ellipse cx="0" cy="0" rx="74" ry="22" fill="rgba(249,115,22,0.75)" className="animate-cross-fire" />
          <ellipse cx="0" cy="0" rx="22" ry="44" fill="rgba(250,204,21,0.78)" className="animate-cross-fire" />
          <circle cx="-18" cy="-22" r="20" fill="#1f2937" opacity="0.72" className="animate-powder-smoke" />
          <circle cx="18" cy="-28" r="24" fill="#111827" opacity="0.65" className="animate-powder-smoke" style={{ animationDelay: '110ms' }} />
          <text x="0" y="-76" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fdba74" stroke="#7c2d12" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
            -104
          </text>
        </g>
      );
    }
    return (
      <g key={cycleKey}>
        <line x1={hx + 24} y1={hy - 32} x2={ex - 10} y2={ey - 30} stroke="#fde047" strokeWidth="7" strokeLinecap="round" className="animate-projectile-pop" />
        <g transform={`translate(${ex}, ${ey - 36})`} className="animate-reticle-spin">
          <circle cx="0" cy="0" r="32" fill="none" stroke="#ef4444" strokeWidth="3.5" strokeDasharray="10 6" />
          <line x1="-40" y1="0" x2="40" y2="0" stroke="#ef4444" strokeWidth="2.5" />
          <line x1="0" y1="-40" x2="0" y2="40" stroke="#ef4444" strokeWidth="2.5" />
        </g>
        <text x={ex} y={ey - 84} textAnchor="middle" fontSize="22" fontWeight="900" fill="#fef08a" stroke="#7f1d1d" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
          -98
        </text>
      </g>
    );
  }

  if (hero.archetype === 'spartan') {
    if (id === 'guardia_escudo') {
      return (
        <g key={cycleKey} transform={`translate(${hx}, ${hy})`}>
          <circle cx="0" cy="-32" r="48" fill="rgba(245,158,11,0.25)" stroke="#fde047" strokeWidth="4.5" className="animate-spartan-release" />
          <text x="0" y="-98" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fde047" stroke="#7c2d12" strokeWidth="4" paintOrder="stroke" className="animate-spartan-aura">
            ¡ESPARTA! +ESCUDO
          </text>
        </g>
      );
    }
    if (id === 'salto_espartano') {
      return (
        <g key={cycleKey}>
          <path d={`M${hx},${hy - 26} Q${mx},${hy - 154} ${ex - 48},${ey - 12}`} fill="none" stroke="#fbbf24" strokeWidth="5.5" strokeLinecap="round" className="animate-spartan-leap-arc" />
          <text x={ex - 72} y={ey - 102} textAnchor="middle" fontSize="19" fontWeight="900" fill="#fef08a" stroke="#7c2d12" strokeWidth="4" paintOrder="stroke" className="animate-spartan-auu">
            ¡AU! ¡AU! ¡AU!
          </text>
          <path d={`M${ex - 86},${ey + 10} L${ex - 54},${ey - 4} L${ex - 26},${ey + 14} L${ex + 8},${ey + 2}`} stroke="#1c1917" strokeWidth="4.5" fill="none" className="animate-spartan-crack" />
          <text x={ex} y={ey - 70} textAnchor="middle" fontSize="21" fontWeight="900" fill="#fca5a5" stroke="#7c2d12" strokeWidth="4.2" paintOrder="stroke" className="animate-float-popup">
            -110
          </text>
        </g>
      );
    }
    if (id === 'embate_escudo') {
      return (
        <g key={cycleKey} transform={`translate(${hx + 20}, ${hy - 32}) rotate(-22)`} className="animate-spartan-fire-rush">
          <rect x="0" y="-20" width="210" height="40" rx="18" fill="rgba(249,115,22,0.78)" />
          <rect x="8" y="-10" width="194" height="20" rx="10" fill="#fef08a" />
        </g>
      );
    }
    return (
      <g key={cycleKey} transform={`translate(${hx + 20}, ${hy - 32}) rotate(-22)`} className="animate-spartan-spear">
        <line x1="0" y1="0" x2="210" y2="0" stroke="#78350f" strokeWidth="7.5" strokeLinecap="round" />
        <polygon points="210,-14 238,0 210,14" fill="#fde047" stroke="#7c2d12" strokeWidth="2" />
      </g>
    );
  }

  if (hero.archetype === 'rogue') {
    if (id === 'detonacion') {
      return (
        <g key={cycleKey} transform={`translate(${ex}, ${ey - 30})`} className="animate-comic-kboom">
          <polygon points="0,-58 18,-20 58,-28 30,2 54,38 12,24 -4,56 -16,22 -58,28 -28,-2 -50,-38 -12,-22" fill="#fde047" stroke="#dc2626" strokeWidth="4" />
          <text x="0" y="8" textAnchor="middle" fontSize="20" fontWeight="900" fill="#dc2626" stroke="#111827" strokeWidth="3.2" paintOrder="stroke">
            KBOOM!
          </text>
          <text x="0" y="-68" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fef08a" stroke="#7f1d1d" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
            -164
          </text>
        </g>
      );
    }
    if (id === 'patada_tactica') {
      return (
        <g key={cycleKey} transform={`translate(${ex - 44}, ${ey - 22})`} className="animate-rogue-kick">
          <path d="M-34,-12 L14,-12 L22,12 L-14,20 Z" fill="#92400e" stroke="#1c120d" strokeWidth="3.2" />
          <circle cx="34" cy="0" r="28" fill="none" stroke="#fde047" strokeWidth="4.2" className="animate-ring-expand" />
          <text x="12" y="-56" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fde047" stroke="#1c120d" strokeWidth="3.5" paintOrder="stroke" className="animate-float-popup">
            EMPUJE x3
          </text>
        </g>
      );
    }
    return (
      <g key={cycleKey} transform={`translate(${mx + 22}, ${my + 6})`} className="animate-rogue-mound">
        <circle cx="0" cy="-22" r="24" fill="#1f2937" stroke="#475569" strokeWidth="3.4" />
        <circle cx="-7" cy="-25" r="4.5" fill="#fef08a" />
        <circle cx="7" cy="-25" r="4.5" fill="#fef08a" />
        <path d="M-6,-12 L6,-12" stroke="#e2e8f0" strokeWidth="3" strokeDasharray="3 2" />
        <path d="M0,-46 C9,-62 24,-58 24,-48" fill="none" stroke="#f97316" strokeWidth="3.8" />
        <circle cx="24" cy="-48" r="5.5" fill="#fde047" className="animate-portal-pulse" />
      </g>
    );
  }

  if (hero.archetype === 'elemental_mage') {
    const previewAuras: Array<{ c: string; i: string }> =
      id === 'bola_fuego'
        ? [{ c: '#f97316', i: '#fef08a' }]
        : id === 'lanza_hielo'
          ? [{ c: '#f97316', i: '#fef08a' }, { c: '#0ea5e9', i: '#e0f2fe' }]
          : id === 'pilar_roca'
            ? [{ c: '#f97316', i: '#fef08a' }, { c: '#0ea5e9', i: '#e0f2fe' }, { c: '#84cc16', i: '#ecfccb' }]
            : [
                { c: '#f97316', i: '#fef08a' },
                { c: '#0ea5e9', i: '#e0f2fe' },
                { c: '#84cc16', i: '#ecfccb' },
                { c: '#2dd4bf', i: '#ccfbf1' },
              ];
    const auraHeader = (
      <g transform={`translate(${hx}, ${hy - 108})`}>
        {previewAuras.map((o, idx) => {
          const ox = (idx - (previewAuras.length - 1) / 2) * 18;
          return (
            <g key={idx} transform={`translate(${ox}, 0)`} className="animate-portal-pulse">
              <circle cx="0" cy="0" r="8" fill={o.c} fillOpacity="0.32" />
              <circle cx="0" cy="0" r="6" fill={o.c} stroke="#1c120d" strokeWidth="1.6" />
              <circle cx="-1.3" cy="-1.3" r="2.2" fill={o.i} />
            </g>
          );
        })}
        <text x="0" y="-12" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#fef08a" stroke="#2e1065" strokeWidth="3.2" paintOrder="stroke">
          AURA {previewAuras.length}/4 (+{previewAuras.length * 20}%)
        </text>
      </g>
    );

    if (id === 'bola_fuego') {
      const startX = hx + 18;
      const startY = hy - 34;
      const dx = ex - startX;
      const dy = (ey - 16) - startY;
      const midX = startX + dx * 0.48;
      const midY = startY + dy * 0.42 - 96;
      return (
        <g key={cycleKey}>
          {auraHeader}
          <path
            d={`M${startX},${startY} Q${midX},${midY} ${ex},${ey - 16}`}
            pathLength={1}
            fill="none"
            stroke="#f97316"
            strokeWidth="10"
            strokeLinecap="round"
            opacity="0.72"
            className="animate-elem-fireball-trail"
          />
          <g
            transform={`translate(${startX}, ${startY})`}
            style={{ '--fx-dx': `${dx}px`, '--fx-dy': `${dy}px` } as React.CSSProperties}
          >
            <g className="animate-elem-fireball-x">
              <g className="animate-elem-fireball-y">
                <path
                  d="M-18,-6 Q-8,-28 6,-18 Q18,-22 16,-4 Q28,8 10,16 Q0,24 -12,12 Q-26,6 -18,-6 Z"
                  fill="#dc2626"
                  stroke="#7c2d12"
                  strokeWidth="1.8"
                />
                <circle cx="0" cy="0" r="14" fill="#f97316" stroke="#fde047" strokeWidth="2.4" />
                <circle cx="-1" cy="-2" r="7.5" fill="#fef08a" />
              </g>
            </g>
          </g>
          <g transform={`translate(${ex}, ${ey - 8})`}>
            <g className="animate-elem-fireball-blast">
              <ellipse cx="0" cy="6" rx="108" ry="44" fill="rgba(234,88,12,0.28)" stroke="#fb923c" strokeWidth="4" />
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
              />
              <circle cx="0" cy="-4" r="16" fill="#fffbeb" />
            </g>
          </g>
          <text x={ex} y={ey - 86} textAnchor="middle" fontSize="22" fontWeight="900" fill="#fdba74" stroke="#7c2d12" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
            -48 · QUEM. PM 2t
          </text>
        </g>
      );
    }
    if (id === 'lanza_hielo') {
      const startX = hx + 20;
      const startY = hy - 34;
      const dx = ex - startX;
      const dy = (ey - 22) - startY;
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      return (
        <g key={cycleKey}>
          {auraHeader}
          <path
            d={`M${startX},${startY} L${ex},${ey - 22}`}
            pathLength={1}
            fill="none"
            stroke="#7dd3fc"
            strokeWidth="6"
            strokeLinecap="round"
            className="animate-elem-ice-trail"
          />
          <g
            transform={`translate(${startX}, ${startY})`}
            style={{ '--fx-dx': `${dx}px`, '--fx-dy': `${dy}px` } as React.CSSProperties}
          >
            <g className="animate-elem-ice-lance-fly">
              <g transform={`rotate(${angle})`}>
                <polygon points="-58,-11 -36,-3 -52,0 -36,3 -58,11 -46,0" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.4" />
                <polygon points="-46,-4 26,-11 54,0 26,11 -46,4" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="2.2" />
                <line x1="-42" y1="0" x2="48" y2="0" stroke="#ffffff" strokeWidth="2.2" />
              </g>
            </g>
          </g>
          <g transform={`translate(${ex}, ${ey + 10})`}>
            <g className="animate-elem-iceberg">
              <ellipse cx="0" cy="2" rx="64" ry="26" fill="rgba(56,189,248,0.34)" stroke="#e0f2fe" strokeWidth="3.2" />
              <polygon points="-38,4 -28,-54 -8,-12" fill="#0284c7" stroke="#082f49" strokeWidth="2" strokeLinejoin="round" />
              <polygon points="8,-10 28,-58 40,4" fill="#0369a1" stroke="#082f49" strokeWidth="2" strokeLinejoin="round" />
              <polygon
                points="-34,6 -22,-42 -2,-78 20,-40 34,6 0,18"
                fill="#38bdf8"
                fillOpacity="0.76"
                stroke="#e0f2fe"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <polygon points="-22,-42 -2,-78 2,-10 -34,6" fill="#bae6fd" fillOpacity="0.58" />
              <polygon points="-46,8 -32,-24 -16,10" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="16,10 34,-26 48,8" fill="#bae6fd" stroke="#0c4a6e" strokeWidth="1.8" strokeLinejoin="round" />
            </g>
          </g>
          <text x={ex} y={ey - 90} textAnchor="middle" fontSize="22" fontWeight="900" fill="#bae6fd" stroke="#082f49" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
            -104 · ICEBERG
          </text>
        </g>
      );
    }
    if (id === 'pilar_roca') {
      return (
        <g key={cycleKey}>
          {auraHeader}
          <g transform={`translate(${ex}, ${ey + 8})`}>
            <ellipse cx="0" cy="2" rx="64" ry="24" fill="rgba(132,204,22,0.28)" stroke="#bef264" strokeWidth="3.5" className="animate-ring-expand" />
            <g className="animate-elem-rock-erupt">
              <polygon points="-32,0 -20,-64 0,-86 20,-62 32,0" fill="#65a30d" stroke="#292524" strokeWidth="3.5" strokeLinejoin="round" />
              <polygon points="-14,0 0,-86 15,0" fill="#a3e635" opacity="0.65" />
            </g>
            <text x="0" y="-96" textAnchor="middle" fontSize="19" fontWeight="900" fill="#d9f99d" stroke="#365314" strokeWidth="4" paintOrder="stroke" className="animate-float-popup">
              +28 ESCUDO
            </text>
          </g>
        </g>
      );
    }
    if (id === 'ciclon_arcano') {
      return (
        <g key={cycleKey}>
          {auraHeader}
          <g transform={`translate(${ex}, ${ey})`}>
            <ellipse cx="0" cy="4" rx="70" ry="28" fill="rgba(45,212,191,0.24)" stroke="#5eead4" strokeWidth="3.2" className="animate-storm-ring" />
            <ellipse cx="0" cy="-94" rx="48" ry="12" fill="none" stroke="#0d9488" strokeWidth="5.5" className="animate-tornado-band" />
            <ellipse cx="0" cy="-64" rx="36" ry="9.5" fill="none" stroke="#2dd4bf" strokeWidth="5" className="animate-tornado-band" style={{ animationDelay: '80ms' }} />
            <ellipse cx="0" cy="-34" rx="24" ry="7.5" fill="none" stroke="#5eead4" strokeWidth="4.5" className="animate-tornado-band" style={{ animationDelay: '150ms' }} />
            <text x="0" y="-114" textAnchor="middle" fontSize="19" fontWeight="900" fill="#99f6e4" stroke="#134e4a" strokeWidth="4" paintOrder="stroke" className="animate-float-popup">
              ATRAE AL CENTRO
            </text>
          </g>
        </g>
      );
    }
    return (
      <g key={cycleKey}>
        {auraHeader}
        <g transform={`translate(${ex}, ${ey - 10})`}>
          <ellipse cx="0" cy="8" rx="98" ry="38" fill="rgba(167,139,250,0.26)" stroke="#fde047" strokeWidth="4" className="animate-ring-expand" />
          <g className="animate-elem-convergence">
            <circle cx="0" cy="-22" r="64" fill="rgba(254,240,138,0.2)" stroke="#ffffff" strokeWidth="4" strokeDasharray="18 12" />
            <circle cx="0" cy="-86" r="17" fill="#f97316" stroke="#fef08a" strokeWidth="3.2" />
            <circle cx="64" cy="-22" r="17" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="3.2" />
            <circle cx="0" cy="42" r="17" fill="#84cc16" stroke="#ecfccb" strokeWidth="3.2" />
            <circle cx="-64" cy="-22" r="17" fill="#2dd4bf" stroke="#ccfbf1" strokeWidth="3.2" />
            <polygon points="0,-64 13,-30 50,-22 14,-14 0,24 -14,-14 -50,-22 -13,-30" fill="#fef08a" stroke="#ffffff" strokeWidth="3" />
          </g>
          <text x="0" y="-102" textAnchor="middle" fontSize="24" fontWeight="900" fill="#fef08a" stroke="#3b0764" strokeWidth="5" paintOrder="stroke" className="animate-float-popup">
            +80% CONVERGENCIA
          </text>
        </g>
      </g>
    );
  }

  // Beastmaster (Torin)
  if (id === 'furia_salvaje' || id === 'fusion_bestial') {
    return (
      <g key={cycleKey} transform={`translate(${hx}, ${hy - 62})`}>
        <ellipse cx="0" cy="24" rx="46" ry="26" fill="rgba(245,158,11,0.32)" stroke="#f97316" strokeWidth="4" className="animate-spartan-aura" />
        <text x="0" y="-30" textAnchor="middle" fontSize="17" fontWeight="900" fill="#fde047" stroke="#7c2d12" strokeWidth="3.8" paintOrder="stroke" className="animate-beast-roar">
          {id === 'fusion_bestial' ? '¡FUSIÓN BESTIAL!' : '¡FURIA SALVAJE!'}
        </text>
      </g>
    );
  }
  return (
    <g key={cycleKey} transform={`translate(${ex}, ${ey - 28})`}>
      <path d="M-36,-32 L28,32" stroke="#f97316" strokeWidth="7.5" strokeLinecap="round" className="animate-beast-claw" />
      <path d="M-12,-40 L48,20" stroke="#fef08a" strokeWidth="6.5" strokeLinecap="round" className="animate-beast-claw" style={{ animationDelay: '70ms' }} />
      <path d="M-48,-12 L14,46" stroke="#ef4444" strokeWidth="7.5" strokeLinecap="round" className="animate-beast-claw" style={{ animationDelay: '140ms' }} />
      <text x="0" y="-58" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fdba74" stroke="#7c2d12" strokeWidth="4.5" paintOrder="stroke" className="animate-float-popup">
        -116
      </text>
    </g>
  );
};

export const HeroSkillPreviewModal: React.FC<HeroSkillPreviewModalProps> = ({
  hero,
  onPlay,
  onClose,
}) => {
  const [spellIdx, setSpellIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [tick, setTick] = useState(0);

  const spells = hero.spells;
  const activeSpell = spells[spellIdx] ?? spells[0];
  const elMeta = ELEMENT_META[activeSpell.element];
  const isSelfSpell =
    activeSpell.id === 'ojo_halcon' ||
    activeSpell.id === 'guardia_escudo' ||
    activeSpell.id === 'furia_salvaje' ||
    activeSpell.id === 'fusion_bestial';

  const hPos = iso(HERO_TILE.gx, HERO_TILE.gy);
  const ePos = iso(ENEMY_TILE.gx, ENEMY_TILE.gy);

  useEffect(() => {
    setSpellIdx(0);
    setPlaying(true);
    setTick(0);
  }, [hero.id]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setSpellIdx((prev) => (prev + 1) % spells.length);
      setTick((t) => t + 1);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [playing, spells.length]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-[2px] animate-fade-in-scale"
      onClick={onClose}
    >
      <div
        className="panel-parchment w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#241913] text-[#fff6e0] border-b-2 border-[#120c09]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl overflow-hidden border-2 border-[#fde047] shrink-0 bg-[#3a2c22]">
              <img src={hero.portrait} alt={hero.name} className="w-full h-full object-cover object-top" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold leading-tight truncate">
                {hero.name} · {hero.title}
              </h3>
              <p className="text-[11px] text-[#fde68a] truncate">
                Demostración en combate · {spells.length} habilidades
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#fde047] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pausa' : 'Reproducir'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Cerrar vista previa"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Full In-Game Isometric Battle Arena Preview */}
        <div className="relative h-[265px] sm:h-[330px] overflow-hidden border-b-2 border-[#3c2b1f] bg-[#163147]">
          {/* Painted arena sky backdrop identical to combat */}
          <img
            src={GAME_ASSETS.arenaBackdrop}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0d283d]/40 via-transparent to-[#0f2334]/55" />

          {/* Live Isometric Tactical SVG Scene */}
          <svg
            viewBox="0 0 620 340"
            preserveAspectRatio="xMidYMid meet"
            className="relative z-10 w-full h-full block"
          >
            {/* Board shadow */}
            <ellipse cx="310" cy="242" rx="238" ry="86" fill="rgba(12,18,22,0.46)" />

            {/* Extruded Isometric Tiles identical to combat */}
            <IsoBoardBackdrop activeElementColor={elMeta.color} isSelfSpell={isSelfSpell} />

            {/* Enemy shadow & Griffin / Target */}
            <ellipse cx={ePos.x} cy={ePos.y + TILE_H / 2 + 4} rx="32" ry="12" fill="rgba(10,8,6,0.48)" />
            <g transform={`translate(${ePos.x}, ${ePos.y + TILE_H / 2 - 4}) scale(1.18)`}>
              <DragonSprite variant="griffin_blue" element="water" facing="left" />
            </g>
            {/* Enemy health bar */}
            <g transform={`translate(${ePos.x}, ${ePos.y - 68})`}>
              <rect x="-34" y="0" width="68" height="9" rx="4" fill="#1c120d" stroke="#000" strokeWidth="1.2" />
              <rect x="-32" y="1.5" width="44" height="6" rx="3" fill="#ef4444" />
              <text x="0" y="-4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fffaf0" stroke="#1c120d" strokeWidth="3" paintOrder="stroke">
                Grifo Azul
              </text>
            </g>

            {/* Hero shadow & Active Hero */}
            <ellipse cx={hPos.x} cy={hPos.y + TILE_H / 2 + 4} rx="27" ry="11" fill="rgba(10,8,6,0.48)" />
            <g transform={`translate(${hPos.x}, ${hPos.y + TILE_H / 2 - 4}) scale(1.34)`}>
              <g className={playing ? 'animate-unit-bob' : ''}>
                <HeroSprite archetype={hero.archetype} facing="right" isActive />
              </g>
            </g>
            {/* Hero health bar */}
            <g transform={`translate(${hPos.x}, ${hPos.y - 78})`}>
              <rect x="-34" y="0" width="68" height="9" rx="4" fill="#1c120d" stroke="#000" strokeWidth="1.2" />
              <rect x="-32" y="1.5" width="64" height="6" rx="3" fill="#22c55e" />
              <text x="0" y="-4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fde047" stroke="#1c120d" strokeWidth="3" paintOrder="stroke">
                {hero.name}
              </text>
            </g>

            {/* Full-scale Spell Animation */}
            <PreviewStageVfx
              hero={hero}
              spell={activeSpell}
              cycleKey={`${hero.id}-${activeSpell.id}-${tick}`}
            />
          </svg>

          {/* In-game HUD overlay chips matching battle UI */}
          <div className="absolute top-2.5 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="panel-wood rounded-xl px-3 py-1 text-[#fbf4e4] flex items-center gap-2.5 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1 text-[#fde047]">
                <Sparkles className="w-3.5 h-3.5" />
                {spellIdx + 1}/{spells.length} · {activeSpell.name}
              </span>
              <span className="text-[#60a5fa] tabular-nums">{activeSpell.paCost} PA</span>
              <span className="text-[#34d399] inline-flex items-center gap-0.5 tabular-nums">
                <Footprints className="w-3 h-3" />
                {hero.basePm} PM
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-black/60 text-[#fff8e6] text-[11px] font-bold border border-white/15">
              Alc. {activeSpell.minRange}–{activeSpell.maxRange} · {elMeta.label}
            </span>
          </div>
        </div>

        {/* Spell selector pills + description */}
        <div className="p-3.5 sm:p-4 space-y-2.5 overflow-y-auto">
          <div className="grid grid-cols-5 gap-1.5">
            {spells.map((sp, i) => {
              const el = ELEMENT_META[sp.element];
              const active = i === spellIdx;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    setSpellIdx(i);
                    setTick((t) => t + 1);
                  }}
                  className={`p-1.5 rounded-xl border-2 flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#fef3c7] border-[#b45309] ring-2 ring-[#f59e0b]/60 -translate-y-0.5'
                      : 'bg-[#fffaf0]/85 border-[#3c2b1f]/20 hover:border-[#3c2b1f]/50'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-lg border border-[#3c2b1f]/50 flex items-center justify-center"
                    style={{ backgroundColor: el.soft }}
                  >
                    <SpellGlyph spellId={sp.id} element={sp.element} className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold text-[#2b1d14] truncate w-full text-center">
                    {sp.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-[#fffaf0]/90 border border-[#3c2b1f]/20 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm text-[#261a12]">
                <ElementIcon element={activeSpell.element} className="w-4 h-4" />
                {activeSpell.name}
              </div>
              <span className="text-[11px] font-bold text-[#7c3d12]">
                {activeSpell.shortTag}
                {activeSpell.cooldown ? ` · Recarga ${activeSpell.cooldown}t` : ''}
              </span>
            </div>
            <p className="text-xs text-[#543e2f] leading-relaxed">{activeSpell.description}</p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile px-4 py-2 rounded-xl bg-[#fffaf0] text-[#3c2b1f] font-bold text-xs border-2 border-[#3c2b1f]/40 cursor-pointer"
            >
              Otro héroe
            </button>
            <button
              type="button"
              onClick={onPlay}
              className="btn-tactile px-5 py-2.5 rounded-xl bg-[#c9382b] text-[#fffaf0] font-display text-sm font-bold border-2 border-[#3b1c0f] shadow-[0_3px_0_#3b1c0f] cursor-pointer"
            >
              Jugar con {hero.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
