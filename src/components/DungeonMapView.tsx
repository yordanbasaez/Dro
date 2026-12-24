import React from 'react';
import { Coins, ShieldCheck, Swords, Trophy } from 'lucide-react';
import { ELEMENT_META } from '../game/assets';
import { DUNGEONS, getRelicById, HEROES } from '../game/data';
import { ProgressionState } from '../game/types';
import { DragonSprite, ElementIcon } from './UnitSprites';

interface DungeonMapViewProps {
  progression: ProgressionState;
  onSelectHero: (heroId: string) => void;
  onStartDungeon: (dungeonId: string) => void;
  onOpenWorkshop: () => void;
}

export const DungeonMapView: React.FC<DungeonMapViewProps> = ({
  progression,
  onSelectHero,
  onStartDungeon,
  onOpenWorkshop,
}) => {
  const selectedHero = HEROES.find((h) => h.id === progression.selectedHeroId) ?? HEROES[0];
  const heroLevel = progression.heroes[selectedHero.id]?.level ?? 1;

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-6 md:py-8 space-y-6 animate-fade-in-scale">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-[#fff8e8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
            Archipiélago de los Dragones
          </h2>
          <p className="text-sm text-[#e6eef5] mt-1">
            Héroe elegido: <strong>{selectedHero.name}</strong> (Niv. <span className="tabular-nums">{heroLevel}</span>) · Agua vence a Fuego, Fuego a Aire, Aire a Tierra y Tierra a Agua.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#221812]/80 border-2 border-[#3c2b1f] p-1 rounded-xl">
            {HEROES.map((h) => {
              const active = h.id === progression.selectedHeroId;
              return (
                <button
                  key={h.id}
                  onClick={() => onSelectHero(h.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'bg-[#f59e0b] text-[#241608]' : 'text-[#e5d9c0] hover:bg-white/10'
                  }`}
                >
                  {h.name}
                </button>
              );
            })}
          </div>
          <button
            onClick={onOpenWorkshop}
            className="btn-tactile px-4 py-2 rounded-xl bg-[#fbf4e4] text-[#2b1d14] font-bold text-sm border-2 border-[#3c2b1f] shadow-[0_3px_0_#3c2b1f] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mejorar Héroe
          </button>
        </div>
      </div>

      {/* 4 Dragon Dungeons Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {DUNGEONS.map((d) => {
          const el = ELEMENT_META[d.element];
          const clears = progression.clearedDungeons[d.id] ?? 0;
          const dropRelic = getRelicById(d.relicDropId);
          const weakEl = ELEMENT_META[el.weakTo];
          const bossStage = d.stages[d.stages.length - 1];
          const bossEnemy = bossStage.enemies.find((e) => e.isBoss) ?? bossStage.enemies[0];

          return (
            <article
              key={d.id}
              className="panel-parchment rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              {/* Dungeon Art Header */}
              <div
                className="relative h-44 overflow-hidden border-b-2 border-[#3c2b1f] flex items-center justify-between px-5"
                style={{
                  background: `linear-gradient(135deg, ${el.dark} 0%, ${el.color} 100%)`,
                }}
              >
                <div className="relative z-10 max-w-[60%] text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#fff4d6]">
                    <ElementIcon element={d.element} className="w-4 h-4" />
                    <span>{el.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Niv. {d.recommendedLevel}+</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold leading-tight mt-1">
                    {d.name}
                  </h3>
                  <p className="text-xs text-white/90 mt-1.5 font-medium">
                    Jefe: {d.bossName}
                  </p>
                </div>

                {/* Boss Portrait if generated, else crisp SVG boss dragon */}
                {d.bossPortrait ? (
                  <div className="relative z-10 w-32 h-32 rounded-2xl overflow-hidden border-2 border-[#fff3d1] shadow-xl shrink-0 bg-[#1a1513]">
                    <img
                      src={d.bossPortrait}
                      alt={d.bossName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="relative z-10 w-36 h-36 flex items-center justify-center shrink-0">
                    <svg viewBox="-65 -85 130 105" className="w-full h-full overflow-visible drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)]">
                      <DragonSprite
                        variant={bossEnemy.variant}
                        element={bossEnemy.element}
                        facing="left"
                        isBoss
                      />
                    </svg>
                  </div>
                )}
              </div>

              {/* Card body */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <p className="text-sm text-[#433024] leading-relaxed">{d.description}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-[#5b4130]">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Coins className="w-3.5 h-3.5 text-[#d97706]" />
                      {d.goldReward} oro
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Swords className="w-3.5 h-3.5 text-[#b91c1c]" />
                      {d.xpReward} XP
                    </span>
                    <span>
                      Débil a <strong style={{ color: weakEl.dark }}>{weakEl.label}</strong>
                    </span>
                    {clears > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#15803d] tabular-nums">
                        <Trophy className="w-3.5 h-3.5" />
                        Completada ×{clears}
                      </span>
                    )}
                  </div>
                  {dropRelic && (
                    <div className="flex items-center gap-2 text-xs text-[#4f3929] pt-1">
                      <ShieldCheck className="w-4 h-4 text-[#0e7490] shrink-0" />
                      <span>
                        Botín de jefe: <strong>{dropRelic.name}</strong>
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#3c2b1f]/12">
                  <span className="text-xs font-semibold text-[#6b4f3d]">
                    {d.stages.length} salas · Jefe elemental
                  </span>
                  <button
                    onClick={() => onStartDungeon(d.id)}
                    className="btn-tactile px-5 py-2.5 rounded-xl text-white font-bold text-sm border-2 border-[#261a12] shadow-[0_3px_0_#261a12] whitespace-nowrap shrink-0 cursor-pointer"
                    style={{ backgroundColor: el.dark }}
                  >
                    Entrar en Mazmorra
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
