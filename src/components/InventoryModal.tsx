import React, { useState } from 'react';
import { ArrowUpCircle, Backpack, Coins, Footprints, Heart, RotateCcw, Shield, Sparkles, Swords, X } from 'lucide-react';
import { EQUIPMENT_SLOT_META, getRelicById, HEROES, RELICS, sumEquipmentStats } from '../game/data';
import { DUO_REQUIRED_LEVEL, goldCostForNextLevel, isDuoActive, xpForNextLevel } from '../game/storage';
import { EquipmentSlot, ProgressionState, Relic } from '../game/types';
import { ElementIcon } from './UnitSprites';

type InventoryTab = 'all' | 'helmet' | 'chest' | 'boots' | 'runes_relics';

const INVENTORY_TABS: Array<{ id: InventoryTab; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'helmet', label: 'Cascos' },
  { id: 'chest', label: 'Pecheras' },
  { id: 'boots', label: 'Botas' },
  { id: 'runes_relics', label: 'Runas y Reliquias' },
];

function matchesInventoryTab(item: Relic, tab: InventoryTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'runes_relics') return item.slot === 'rune' || item.slot === 'relic';
  return item.slot === tab;
}

const SlotIcon: React.FC<{ slot: EquipmentSlot; className?: string }> = ({ slot, className = 'w-5 h-5' }) => {
  const stroke = '#2b1d14';
  if (slot === 'helmet') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M4,14 C4,7.5 8,4 12,4 C16,4 20,7.5 20,14 L18,17 L14,15 L14,18 L10,18 L10,15 L6,17 Z" fill="#d9a13c" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="7" y1="12" x2="17" y2="12" stroke="#7c4a12" strokeWidth="1.6" />
      </svg>
    );
  }
  if (slot === 'chest') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M7,4 L10,6 L14,6 L17,4 L21,8 L18,12 L16,11 L16,20 L8,20 L8,11 L6,12 L3,8 Z" fill="#5b7f91" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="12" y1="6" x2="12" y2="20" stroke="#e2e8f0" strokeWidth="1.4" />
      </svg>
    );
  }
  if (slot === 'boots') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M8,4 L13,4 L13,13 L19,15 L19,19 L6,19 L6,14 L8,13 Z" fill="#8b5a2b" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="6" y1="17" x2="19" y2="17" stroke="#3c2410" strokeWidth="1.6" />
      </svg>
    );
  }
  if (slot === 'relic') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <polygon points="12,3 20,9 17,20 7,20 4,9" fill="#f97316" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="12" cy="12" r="3.4" fill="#fef08a" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <polygon points="12,2 20,12 12,22 4,12" fill="#22d3ee" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="12,6.5 16,12 12,17.5 8,12" fill="#ecfeff" />
    </svg>
  );
};

interface InventoryModalProps {
  progression: ProgressionState;
  onEquipItem: (heroId: string, slot: EquipmentSlot, itemId: string | null) => void;
  onBuyLevelUp: (heroId: string) => void;
  onResetLevel: (heroId: string) => void;
  onSelectSecondHero: (heroId: string | null) => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  progression,
  onEquipItem,
  onBuyLevelUp,
  onResetLevel,
  onSelectSecondHero,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<InventoryTab>('all');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [viewedHeroId, setViewedHeroId] = useState<string>(progression.selectedHeroId);

  const hero = HEROES.find((h) => h.id === viewedHeroId) ?? HEROES[0];
  const primaryHero = HEROES.find((h) => h.id === progression.selectedHeroId) ?? HEROES[0];
  const primaryLevel = progression.heroes[primaryHero.id]?.level ?? 1;
  const duoPartner = progression.secondHeroId
    ? HEROES.find((h) => h.id === progression.secondHeroId) ?? null
    : null;
  const duoPartnerLevel = duoPartner ? progression.heroes[duoPartner.id]?.level ?? 1 : 0;
  const duoReady = isDuoActive(progression);
  const heroProg = progression.heroes[hero.id];
  const equip = heroProg.equipment;
  const bonuses = sumEquipmentStats(equip);
  const neededXp = xpForNextLevel(heroProg.level);
  const levelUpCost = goldCostForNextLevel(heroProg.level);
  const canAffordLevel = progression.gold >= levelUpCost;

  const totalHp = hero.baseHp + (heroProg.level - 1) * hero.hpPerLevel + bonuses.bonusHp;
  const totalAtk = hero.baseAtk + (heroProg.level - 1) * hero.atkPerLevel + bonuses.bonusAtk;
  const totalPa = hero.basePa + bonuses.bonusPa;
  const totalPm = hero.basePm + bonuses.bonusPm;
  const totalShield = bonuses.bonusShield;

  const ownedItems = RELICS.filter((item) => progression.ownedRelics.includes(item.id));
  const filteredItems = ownedItems.filter((item) => matchesInventoryTab(item, activeTab));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/68 backdrop-blur-[2px] animate-fade-in-scale"
      onClick={onClose}
    >
      <div
        className="panel-parchment w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#281c14] text-[#fff6e0] border-b-2 border-[#120c09]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#d97706] border-2 border-[#fde047] flex items-center justify-center shrink-0">
              <Backpack className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold leading-tight truncate">
                Inventario de {hero.name}
              </h3>
              <p className="text-[11px] text-[#fde68a] truncate">
                Equipamiento a la izquierda · Tus objetos a la derecha · Runas y Reliquias: Niv. 10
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
              aria-label="Cerrar inventario"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main 2-column body: Equipamiento LEFT | Objetos + Top Filters RIGHT */}
        <div className="px-4 pt-3 pb-2 bg-[#f5e9ce] border-b border-[#3c2b1f]/15 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-extrabold text-[#3c2b1f]">
              Equipo Dúo (Niv. {DUO_REQUIRED_LEVEL}+) ·{' '}
              {duoReady && duoPartner ? (
                <span className="text-[#15803d]">
                  Activo: {primaryHero.name} + {duoPartner.name} (entran juntos a pelear)
                </span>
              ) : primaryLevel < DUO_REQUIRED_LEVEL ? (
                <span className="text-[#b45309]">
                  Sube a {primaryHero.name} y a otro héroe a Niv. {DUO_REQUIRED_LEVEL}
                </span>
              ) : (
                <span className="text-[#6b4f3d]">
                  Elige un 2.º héroe de Niv. {DUO_REQUIRED_LEVEL}+ para pelear de a 2
                </span>
              )}
            </div>
            {duoPartner && (
              <button
                type="button"
                onClick={() => onSelectSecondHero(null)}
                className="px-2 py-0.5 rounded-lg bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] text-[10px] font-bold border border-[#b91c1c]/30 cursor-pointer"
              >
                Quitar 2.º héroe
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {HEROES.map((h) => {
              const lvl = progression.heroes[h.id]?.level ?? 1;
              const isPrimary = h.id === progression.selectedHeroId;
              const isSecond = h.id === progression.secondHeroId;
              const isViewing = h.id === hero.id;
              const canPickAsSecond = !isPrimary && primaryLevel >= DUO_REQUIRED_LEVEL && lvl >= DUO_REQUIRED_LEVEL;
              return (
                <div key={h.id} className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      setViewedHeroId(h.id);
                    }}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      isViewing
                        ? 'bg-[#3c2b1f] text-[#fef08a] border-[#1c120d]'
                        : isSecond
                          ? 'bg-[#dcfce7] text-[#166534] border-[#15803d]/45'
                          : 'bg-[#fffaf0] text-[#3c2b1f] border-[#3c2b1f]/25 hover:bg-[#fef3c7]'
                    }`}
                  >
                    <img
                      src={h.portrait}
                      alt={h.name}
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover object-top"
                    />
                    <span>{h.name}</span>
                    <span className="tabular-nums opacity-85">N.{lvl}</span>
                    {isPrimary && <span className="text-[9px] text-[#fde047]">(1.º)</span>}
                    {isSecond && (
                      <span className={`text-[9px] ${duoReady ? 'text-[#15803d]' : 'text-[#b45309]'}`}>
                        (2.º)
                      </span>
                    )}
                  </button>
                  {!isPrimary && (
                    <button
                      type="button"
                      disabled={!canPickAsSecond && !isSecond}
                      onClick={() => {
                        setViewedHeroId(h.id);
                        onSelectSecondHero(isSecond ? null : h.id);
                      }}
                      title={
                        isSecond
                          ? 'Quitar del dúo'
                          : canPickAsSecond
                            ? `Usar a ${h.name} como 2.º héroe`
                            : `Ambos héroes deben ser Nivel ${DUO_REQUIRED_LEVEL}`
                      }
                      className={`px-1.5 py-1 rounded-lg text-[9.5px] font-extrabold border cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                        isSecond
                          ? 'bg-[#15803d] text-white border-[#14532d]'
                          : canPickAsSecond
                            ? 'bg-[#fef3c7] hover:bg-[#fde68a] text-[#92400e] border-[#b45309]/40'
                            : 'bg-[#e5dfd5] text-[#8a7d70] border-[#3c2b1f]/15'
                      }`}
                    >
                      {isSecond ? '2.º ✓' : lvl < DUO_REQUIRED_LEVEL ? `N.${DUO_REQUIRED_LEVEL}` : '+2.º'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {duoPartner && !duoReady && (
            <div className="text-[10.5px] font-bold text-[#b45309]">
              {duoPartner.name} es Niv. {duoPartnerLevel} y {primaryHero.name} es Niv. {primaryLevel}. Ambos deben ser Niv. {DUO_REQUIRED_LEVEL}+ para pelear juntos.
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 overflow-y-auto flex-1">
          {/* LEFT: Tu Equipamiento */}
          <section className="md:col-span-5 space-y-3 min-w-0">
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#fffaf0]/90 border border-[#3c2b1f]/20">
              <div className="w-13 h-13 rounded-xl overflow-hidden border-2 border-[#3c2b1f] bg-[#2e221a] shrink-0">
                <img
                  src={hero.portrait}
                  alt={hero.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-bold text-[#261a12] truncate">
                    {hero.name}
                  </span>
                  <span className="text-xs font-extrabold text-[#92400e] tabular-nums shrink-0">
                    Niv. {heroProg.level}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#6b4f3d] font-semibold">
                  XP {heroProg.xp}/{neededXp}
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-[#3c2b1f]/18 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (heroProg.xp / neededXp) * 100)}%`,
                      backgroundColor: hero.accent,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Buy Level Up with Gold & Reset to Level 1 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!canAffordLevel}
                onClick={() => {
                  setConfirmReset(false);
                  onBuyLevelUp(hero.id);
                }}
                className="btn-tactile flex-1 min-w-[140px] py-1.5 px-2.5 rounded-xl bg-[#d97706] hover:bg-[#b45309] disabled:bg-[#9b9187] text-white text-[11px] font-extrabold border border-[#78350f] inline-flex items-center justify-center gap-1.5 tabular-nums cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Subir Niv. {heroProg.level + 1}</span>
                <span className="inline-flex items-center gap-0.5 text-[#fef08a]">
                  <Coins className="w-3 h-3" />
                  {levelUpCost}
                </span>
              </button>

              {heroProg.level > 1 && (
                confirmReset ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onResetLevel(hero.id);
                        setConfirmReset(false);
                      }}
                      className="btn-tactile py-1.5 px-2 rounded-xl bg-[#b91c1c] text-white text-[10.5px] font-extrabold border border-[#7f1d1d] cursor-pointer whitespace-nowrap"
                    >
                      ¿Niv. 1?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="py-1.5 px-2 rounded-xl bg-[#3c2b1f]/12 text-[#3c2b1f] text-[10.5px] font-bold cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="btn-tactile py-1.5 px-2.5 rounded-xl bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] text-[11px] font-extrabold border border-[#b91c1c]/35 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Resetear nivel a 1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Resetear
                  </button>
                )
              )}
            </div>

            {/* Compact stats */}
            <div className="grid grid-cols-5 gap-1.5 text-center">
              <div className="py-1.5 px-1 rounded-lg bg-[#3c2b1f]/8">
                <Heart className="w-3 h-3 mx-auto text-[#b91c1c]" />
                <div className="text-xs font-extrabold text-[#261a12] tabular-nums">{totalHp}</div>
                <div className="text-[9px] font-bold text-[#6b4f3d]">PV</div>
              </div>
              <div className="py-1.5 px-1 rounded-lg bg-[#3c2b1f]/8">
                <Swords className="w-3 h-3 mx-auto text-[#c2410c]" />
                <div className="text-xs font-extrabold text-[#261a12] tabular-nums">+{totalAtk}</div>
                <div className="text-[9px] font-bold text-[#6b4f3d]">Pod.</div>
              </div>
              <div className="py-1.5 px-1 rounded-lg bg-[#3c2b1f]/8">
                <Sparkles className="w-3 h-3 mx-auto text-[#1d4ed8]" />
                <div className="text-xs font-extrabold text-[#261a12] tabular-nums">{totalPa}</div>
                <div className="text-[9px] font-bold text-[#6b4f3d]">PA</div>
              </div>
              <div className="py-1.5 px-1 rounded-lg bg-[#3c2b1f]/8">
                <Footprints className="w-3 h-3 mx-auto text-[#047857]" />
                <div className="text-xs font-extrabold text-[#261a12] tabular-nums">{totalPm}</div>
                <div className="text-[9px] font-bold text-[#6b4f3d]">PM</div>
              </div>
              <div className="py-1.5 px-1 rounded-lg bg-[#3c2b1f]/8">
                <Shield className="w-3 h-3 mx-auto text-[#0369a1]" />
                <div className="text-xs font-extrabold text-[#261a12] tabular-nums">{totalShield}</div>
                <div className="text-[9px] font-bold text-[#6b4f3d]">Esc.</div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <h4 className="font-display text-sm font-bold text-[#2b1d14]">Tu Equipamiento</h4>
              <span className="text-[10px] font-bold text-[#7c3d12]">5 ranuras</span>
            </div>

            <div className="space-y-2">
              {(['helmet', 'chest', 'boots', 'rune', 'relic'] as EquipmentSlot[]).map((slot) => {
                const meta = EQUIPMENT_SLOT_META[slot];
                const equipped = getRelicById(equip[slot]);
                const targetTab: InventoryTab =
                  slot === 'rune' || slot === 'relic' ? 'runes_relics' : slot;
                const isHighlighted = activeTab === targetTab;
                const requiresTen = slot === 'rune' || slot === 'relic';
                const equippedStats: string[] = [];
                if (equipped) {
                  if (equipped.bonusHp) equippedStats.push(`+${equipped.bonusHp} PV`);
                  if (equipped.bonusAtk) equippedStats.push(`+${equipped.bonusAtk} Pod.`);
                  if (equipped.bonusPa) equippedStats.push(`+${equipped.bonusPa} PA`);
                  if (equipped.bonusPm) equippedStats.push(`+${equipped.bonusPm} PM`);
                  if (equipped.bonusShield) equippedStats.push(`+${equipped.bonusShield} Esc.`);
                  if (equipped.bonusPushDmg) equippedStats.push(`+${equipped.bonusPushDmg} Emp.`);
                }

                return (
                  <div
                    key={slot}
                    onClick={() => setActiveTab(targetTab)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setActiveTab(targetTab);
                    }}
                    className={`p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                      isHighlighted
                        ? 'bg-[#fef3c7]/95 border-[#b45309]'
                        : 'bg-[#fffaf0]/92 border-[#3c2b1f]/25 hover:border-[#3c2b1f]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#7c4a12] flex items-center gap-1.5">
                        {meta.shortLabel}
                        {requiresTen && heroProg.level < 10 && (
                          <span className="px-1.5 py-0.2 rounded bg-[#fee2e2] text-[#991b1b] text-[9px] font-extrabold">
                            Niv. 10
                          </span>
                        )}
                      </span>
                      {equipped && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEquipItem(hero.id, slot, null);
                          }}
                          className="p-0.5 rounded bg-[#fee2e2] text-[#991b1b] hover:bg-[#fecaca] cursor-pointer"
                          title="Quitar"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#3c2b1f]/10 flex items-center justify-center shrink-0">
                        {equipped && (slot === 'rune' || slot === 'relic') ? (
                          <ElementIcon element={equipped.element} className="w-5 h-5" />
                        ) : (
                          <SlotIcon slot={slot} className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#261a12] truncate">
                          {equipped ? equipped.name : 'Vacío'}
                        </div>
                        <div className="text-[10px] text-[#6b4f3d] truncate">
                          {equipped ? equippedStats.join(' · ') : meta.hint}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* RIGHT: Top Filters + Owned Items List */}
          <section className="md:col-span-7 flex flex-col gap-3 min-w-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[#2b1d14]">
                  Objetos en tu inventario ({ownedItems.length})
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#3c2b1f]/15 pb-2.5">
                {INVENTORY_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const count = ownedItems.filter((item) => matchesInventoryTab(item, tab.id)).length;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#3c2b1f] text-[#fff8e6] border-[#1f140d]'
                          : 'bg-[#fffaf0]/85 text-[#4a3527] border-[#3c2b1f]/25 hover:bg-[#fef3c7]'
                      }`}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {filteredItems.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-[#3c2b1f]/25 bg-[#fffaf0]/65 p-7 text-center space-y-1.5">
                  <p className="text-sm font-bold text-[#4a3527]">
                    No tienes objetos en este apartado
                  </p>
                  <p className="text-xs text-[#6b4f3d]">
                    Derrota dragones y grifos o visita la Tienda de las mazmorras para conseguir equipo.
                  </p>
                </div>
              ) : (
                filteredItems.map((item) => {
                  const equippedByThis = equip[item.slot] === item.id;
                  const equippedByOther = HEROES.find(
                    (h) => h.id !== hero.id && progression.heroes[h.id].equipment[item.slot] === item.id
                  );
                  const minLvl = item.minLevel ?? 1;
                  const maxLvl = item.maxLevel ?? minLvl;
                  const levelLocked = heroProg.level < minLvl;
                  const isSpecial = item.slot === 'rune' || item.slot === 'relic';
                  const isGriffin = item.theme === 'griffin';
                  const isUnicorn = item.theme === 'unicorn';
                  const isUnicornPower16 = isUnicorn && isSpecial;

                  const stats: string[] = [];
                  if (item.bonusHp) stats.push(`+${item.bonusHp} PV`);
                  if (item.bonusAtk) stats.push(`+${item.bonusAtk} Poder`);
                  if (item.bonusPa) stats.push(`+${item.bonusPa} PA`);
                  if (item.bonusPm) stats.push(`+${item.bonusPm} PM`);
                  if (item.bonusShield) stats.push(`+${item.bonusShield} Esc.`);
                  if (item.bonusPushDmg) stats.push(`+${item.bonusPushDmg} Emp.`);

                  return (
                    <div
                      key={item.id}
                      className={`p-2.5 rounded-xl border transition-colors ${
                        equippedByThis
                          ? 'bg-[#e7f7ef] border-[#15803d]'
                          : isUnicorn
                            ? 'bg-gradient-to-br from-[#fdf4ff] via-[#eef2ff] to-[#fef9c3]/45 border-[#9333ea]/30'
                            : 'bg-[#fffaf0]/92 border-[#3c2b1f]/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[#3c2b1f]/10 flex items-center justify-center shrink-0">
                            {isSpecial ? (
                              <ElementIcon element={item.element} className="w-5 h-5" />
                            ) : (
                              <SlotIcon slot={item.slot} className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-xs text-[#261a12] truncate">
                                {item.name}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold whitespace-nowrap ${
                                  isUnicorn
                                    ? 'bg-gradient-to-r from-[#4f46e5] to-[#db2777] text-[#fef08a]'
                                    : isSpecial
                                      ? 'bg-[#fee2e2] text-[#991b1b] border border-[#b91c1c]/30'
                                      : isGriffin
                                        ? 'bg-[#f3e8ff] text-[#581c87] border border-[#7e22ce]/30'
                                        : 'bg-[#e0f2fe] text-[#075985] border border-[#0369a1]/25'
                                }`}
                              >
                                {isUnicornPower16
                                  ? `Niv. ${minLvl} · Poder ${maxLvl}`
                                  : minLvl === maxLvl
                                    ? `Niv. ${minLvl}`
                                    : `Niv. ${minLvl}–${maxLvl}`}
                              </span>
                            </div>
                            <div className="text-[10.5px] font-semibold text-[#75533b] tabular-nums">
                              {EQUIPMENT_SLOT_META[item.slot].shortLabel} · {stats.join(' · ')}
                            </div>
                          </div>
                        </div>

                        {equippedByThis ? (
                          <button
                            type="button"
                            onClick={() => onEquipItem(hero.id, item.slot, null)}
                            className="btn-tactile px-2.5 py-1 rounded-lg bg-[#b91c1c] text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Quitar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEquipItem(hero.id, item.slot, item.id)}
                            disabled={Boolean(equippedByOther) || levelLocked}
                            className="btn-tactile px-2.5 py-1 rounded-lg bg-[#0f766e] disabled:bg-[#9b9187] text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                          >
                            {levelLocked
                              ? `Req. Niv. ${minLvl}`
                              : equippedByOther
                                ? `En ${equippedByOther.name}`
                                : 'Equipar'}
                          </button>
                        )}
                      </div>
                      <p className="text-[10.5px] text-[#5c4536] mt-1 leading-snug">
                        {item.description}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
