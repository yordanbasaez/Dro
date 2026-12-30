import React, { useState } from 'react';
import { ArrowUpCircle, Check, Coins, RotateCcw, ShoppingBag, X } from 'lucide-react';
import { getEquipmentSetById, RELICS } from '../game/data';
import { goldCostForNextLevel } from '../game/storage';
import { ProgressionState, Relic } from '../game/types';
import { ElementIcon } from './UnitSprites';

type ShopFilter = 'all' | 'helmet' | 'chest' | 'boots' | 'runes_relics';
type ShopTier = 'light' | 'darkness' | 'unicorn' | 'griffin' | 'dragon';

interface ShopModalProps {
  progression: ProgressionState;
  defaultTier: ShopTier;
  onBuyItem: (itemId: string) => void;
  onBuyLevelUp: (heroId: string) => void;
  onResetLevel: (heroId: string) => void;
  onClose: () => void;
}

const SLOT_LABELS: Record<ShopFilter, string> = {
  all: 'Todos',
  helmet: 'Cascos',
  chest: 'Pecheras',
  boots: 'Botas',
  runes_relics: 'Runas y Reliquias',
};

function matchesFilter(item: Relic, filter: ShopFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'runes_relics') return item.slot === 'rune' || item.slot === 'relic';
  return item.slot === filter;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  progression,
  defaultTier,
  onBuyItem,
  onBuyLevelUp,
  onResetLevel,
  onClose,
}) => {
  const [tier, setTier] = useState<ShopTier>(defaultTier);
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  const selectedHero = progression.heroes[progression.selectedHeroId];
  const heroLevel = selectedHero?.level ?? 1;
  const levelUpCost = goldCostForNextLevel(heroLevel);
  const canAffordLevel = progression.gold >= levelUpCost;

  const shopItems = RELICS.filter((item) => {
    if (item.dropOnly) return false;
    const itemTier: ShopTier =
      item.theme === 'light'
        ? 'light'
        : item.theme === 'darkness'
          ? 'darkness'
          : item.theme === 'unicorn'
            ? 'unicorn'
            : item.theme === 'griffin'
              ? 'griffin'
              : 'dragon';
    return itemTier === tier && matchesFilter(item, filter);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-[2px] animate-fade-in-scale"
      onClick={onClose}
    >
      <div
        className="panel-parchment w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#2c1f16] text-[#fff6e0] border-b-2 border-[#160f0a]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#d97706] border-2 border-[#fde047] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold leading-tight truncate">
                Tienda de la Mazmorra
              </h3>
              <p className="text-[11px] text-[#fde68a]">
                Tu héroe: Niv. {heroLevel} · Dragón 1–5 · Grifo 6–10 · Unicornio 11–15 · Oscuridad/Luz 16–25
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-black/35 text-[#fde047] text-xs font-extrabold flex items-center gap-1 tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              {progression.gold}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#fff6e0] cursor-pointer"
              aria-label="Cerrar tienda"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Level up with Gold & Reset bar */}
        <div className="px-4 py-2 bg-[#f5e9ce] border-b border-[#3c2b1f]/15 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-[#3c2b1f] tabular-nums">
            Entrenamiento del héroe · <span className="font-extrabold text-[#92400e]">Niv. {heroLevel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canAffordLevel}
              onClick={() => {
                setConfirmReset(false);
                onBuyLevelUp(progression.selectedHeroId);
              }}
              className="btn-tactile px-2.5 py-1 rounded-lg bg-[#d97706] hover:bg-[#b45309] disabled:bg-[#9b9187] text-white text-[11px] font-extrabold inline-flex items-center gap-1 tabular-nums cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              Subir Niv. {heroLevel + 1} · {levelUpCost} oro
            </button>
            {heroLevel > 1 && (
              confirmReset ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onResetLevel(progression.selectedHeroId);
                      setConfirmReset(false);
                    }}
                    className="btn-tactile px-2 py-1 rounded-lg bg-[#b91c1c] text-white text-[10.5px] font-extrabold cursor-pointer"
                  >
                    ¿Resetear a Niv. 1?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-1 rounded-lg bg-[#3c2b1f]/15 text-[#3c2b1f] text-[10.5px] font-bold cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="btn-tactile px-2.5 py-1 rounded-lg bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] border border-[#b91c1c]/35 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Resetear Niv. 1
                </button>
              )
            )}
          </div>
        </div>

        {/* Tier toggle */}
        <div className="px-4 pt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTier('light')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                tier === 'light'
                  ? 'bg-gradient-to-r from-[#fef08a] via-[#f59e0b] to-[#fde047] text-[#451a03] border-[#b45309] shadow-[0_2px_0_#78350f]'
                  : 'bg-[#fffaf0] text-[#4a3527] border-[#3c2b1f]/30 hover:bg-[#fef9c3]'
              }`}
            >
              Luz · Niv. 16–25
            </button>
            <button
              type="button"
              onClick={() => setTier('darkness')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                tier === 'darkness'
                  ? 'bg-gradient-to-r from-[#0f172a] via-[#312e81] to-[#581c87] text-[#e9d5ff] border-[#020617] shadow-[0_2px_0_#020617]'
                  : 'bg-[#fffaf0] text-[#4a3527] border-[#3c2b1f]/30 hover:bg-[#e2e8f0]'
              }`}
            >
              Oscuridad · Niv. 16–25
            </button>
            <button
              type="button"
              onClick={() => setTier('unicorn')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                tier === 'unicorn'
                  ? 'bg-gradient-to-r from-[#4f46e5] via-[#9333ea] to-[#db2777] text-[#fef08a] border-[#312e81] shadow-[0_2px_0_#1e1b4b]'
                  : 'bg-[#fffaf0] text-[#4a3527] border-[#3c2b1f]/30 hover:bg-[#fdf2f8]'
              }`}
            >
              Unicornios · Niv. 11–15
            </button>
            <button
              type="button"
              onClick={() => setTier('griffin')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                tier === 'griffin'
                  ? 'bg-[#581c87] text-[#fef08a] border-[#2e1065] shadow-[0_2px_0_#1b0b2e]'
                  : 'bg-[#fffaf0] text-[#4a3527] border-[#3c2b1f]/30 hover:bg-[#f3e8ff]'
              }`}
            >
              Grifos · Niv. 6–10
            </button>
            <button
              type="button"
              onClick={() => setTier('dragon')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                tier === 'dragon'
                  ? 'bg-[#9b2d14] text-[#fef08a] border-[#450a0a] shadow-[0_2px_0_#2b0e08]'
                  : 'bg-[#fffaf0] text-[#4a3527] border-[#3c2b1f]/30 hover:bg-[#fee2e2]'
              }`}
            >
              Dragones · Niv. 1–5
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(['all', 'helmet', 'chest', 'boots', 'runes_relics'] as ShopFilter[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-[#3c2b1f] text-[#fff8e6] border-[#1f140d]'
                    : 'bg-[#fffaf0]/85 text-[#4a3527] border-[#3c2b1f]/25 hover:bg-[#fef3c7]'
                }`}
              >
                {SLOT_LABELS[key]}
              </button>
            ))}
          </div>
        </div>

        {/* Item list */}
        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {shopItems.map((item) => {
            const owned = progression.ownedRelics.includes(item.id);
            const canAfford = progression.gold >= item.cost;
            const stats: string[] = [];
            if (item.bonusHp) stats.push(`+${item.bonusHp} PV`);
            if (item.bonusAtk) stats.push(`+${item.bonusAtk} Poder`);
            if (item.bonusPa) stats.push(`+${item.bonusPa} PA`);
            if (item.bonusPm) stats.push(`+${item.bonusPm} PM`);
            if (item.bonusShield) stats.push(`+${item.bonusShield} Esc.`);
            if (item.bonusPushDmg) stats.push(`+${item.bonusPushDmg} Emp.`);

            const minLv = item.minLevel ?? 1;
            const maxLv =
              item.maxLevel ??
              (item.theme === 'light' || item.theme === 'darkness'
                ? 25
                : item.theme === 'unicorn'
                  ? 15
                  : item.theme === 'griffin'
                    ? 10
                    : 5);
            const isLockedLevel = heroLevel < minLv;
            const isUnicornPower16 =
              item.theme === 'unicorn' && (item.slot === 'relic' || item.slot === 'rune');

            return (
              <div
                key={item.id}
                className={`p-3 rounded-xl border-2 flex flex-col justify-between gap-2 ${
                  item.theme === 'light'
                    ? 'bg-gradient-to-br from-[#fffdf0] via-[#fef9c3]/75 to-[#fef3c7] border-[#eab308]/65'
                    : item.theme === 'darkness'
                      ? 'bg-gradient-to-br from-[#e2e8f0] via-[#ede9fe] to-[#cbd5e1] border-[#312e81]/60'
                      : item.theme === 'unicorn'
                        ? 'bg-gradient-to-br from-[#fdf4ff] via-[#eef2ff] to-[#fef9c3]/50 border-[#9333ea]/40'
                        : item.theme === 'griffin'
                          ? 'bg-[#faf5ff]/95 border-[#6b21a8]/35'
                          : 'bg-[#fffaf0]/95 border-[#3c2b1f]/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        item.theme === 'light'
                          ? 'bg-[#fef9c3] border-[#d97706]/65'
                          : item.theme === 'darkness'
                            ? 'bg-[#1e1b4b] border-[#6366f1]/70'
                            : item.theme === 'unicorn'
                              ? 'bg-[#fae8ff] border-[#a855f7]/45'
                              : item.theme === 'griffin'
                                ? 'bg-[#f3e8ff] border-[#7e22ce]/35'
                                : 'bg-[#fef3c7] border-[#b45309]/30'
                      }`}
                    >
                      <ElementIcon element={item.element} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-[#261a12] leading-tight truncate">
                        {item.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                            item.theme === 'light'
                              ? 'bg-gradient-to-r from-[#f59e0b] to-[#eab308] text-[#451a03]'
                              : item.theme === 'darkness'
                                ? 'bg-gradient-to-r from-[#0f172a] to-[#581c87] text-[#e9d5ff]'
                                : item.theme === 'unicorn'
                                  ? 'bg-gradient-to-r from-[#4f46e5] to-[#db2777] text-[#fef08a]'
                                  : item.theme === 'griffin'
                                    ? 'bg-[#581c87] text-[#fef08a]'
                                    : 'bg-[#9b2d14] text-[#fef08a]'
                          }`}
                        >
                          {isUnicornPower16
                            ? `Niv. ${minLv} · Poder ${maxLv}`
                            : minLv === maxLv
                              ? `Niv. ${minLv}`
                              : `Niv. ${minLv}–${maxLv}`}
                        </span>
                        <span className="text-[10px] font-semibold text-[#6b4f3d] capitalize">
                          {item.slot === 'helmet'
                            ? 'Casco'
                            : item.slot === 'chest'
                              ? 'Pechera'
                              : item.slot === 'boots'
                                ? 'Botas'
                                : item.slot === 'rune'
                                  ? 'Runa'
                                  : 'Reliquia'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-bold text-[#4a3527] tabular-nums">
                  {stats.join(' · ')}
                </div>
                <p className="text-[10.5px] text-[#5c4536] leading-snug">{item.description}</p>
                {item.setId && (() => {
                  const eqSet = getEquipmentSetById(item.setId);
                  if (!eqSet) return null;
                  return (
                    <div
                      className={`rounded-md px-2 py-1 border text-[9.5px] font-bold tabular-nums ${
                        eqSet.theme === 'thestral'
                          ? 'bg-[#1e1b4b]/10 border-[#4338ca]/40 text-[#312e81]'
                          : 'bg-[#a21caf]/10 border-[#c026d3]/40 text-[#701a75]'
                      }`}
                    >
                      <span className="font-extrabold">{eqSet.name} (5p): </span>
                      {eqSet.tiers
                        .map((t) => {
                          const p: string[] = [];
                          if (t.bonusPa) p.push(`+${t.bonusPa} PA`);
                          if (t.bonusPm) p.push(`+${t.bonusPm} PM`);
                          if (t.bonusHp) p.push(`+${t.bonusHp} PV`);
                          if (t.bonusAtk) p.push(`+${t.bonusAtk} Pod.`);
                          if (t.bonusShield) p.push(`+${t.bonusShield} Esc.`);
                          if (t.bonusPushDmg) p.push(`+${t.bonusPushDmg} Emp.`);
                          return `${t.pieces}p [${p.join(', ')}]`;
                        })
                        .join(' · ')}
                    </div>
                  );
                })()}

                <div className="flex items-center justify-between gap-2 pt-1">
                  {isLockedLevel ? (
                    <span className="text-[10px] font-bold text-[#b45309]">
                      Equipable al Niv. {minLv}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-[#15803d]">
                      Listo para equipar
                    </span>
                  )}

                  {owned ? (
                    <span className="px-2.5 py-1 rounded-lg bg-[#dcfce7] text-[#166534] border border-[#15803d]/30 text-[11px] font-extrabold inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Comprado
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyItem(item.id)}
                      className="btn-tactile px-3 py-1 rounded-lg bg-[#d97706] disabled:bg-[#9b9187] text-white text-[11px] font-extrabold tabular-nums cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                    >
                      <Coins className="w-3 h-3 text-[#fef08a]" />
                      {item.cost} oro
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
