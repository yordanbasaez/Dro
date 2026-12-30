import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Coins,
  Filter,
  Footprints,
  Heart,
  HelpCircle,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Swords,
  X,
} from 'lucide-react';
import { EQUIPMENT_SLOT_META, getActiveEquipmentSets, getEquipmentSetById, getRelicById, HEROES, RELICS, sumEquipmentStats } from '../game/data';
import { DUO_REQUIRED_LEVEL, goldCostForNextLevel, isDuoActive, xpForNextLevel } from '../game/storage';
import { EquipmentSlot, ProgressionState, Relic } from '../game/types';
import { ElementIcon, HeroSprite } from './UnitSprites';

type InventoryTab = 'all' | 'helmet' | 'chest' | 'boots' | 'runes_relics';

const INVENTORY_TABS: Array<{ id: InventoryTab; label: string; shortLabel: string }> = [
  { id: 'all', label: 'Todos los objetos', shortLabel: 'Todos' },
  { id: 'helmet', label: 'Cascos y Sombreros', shortLabel: 'Cascos' },
  { id: 'chest', label: 'Pecheras y Capas', shortLabel: 'Pecheras' },
  { id: 'boots', label: 'Botas', shortLabel: 'Botas' },
  { id: 'runes_relics', label: 'Runas y Reliquias', shortLabel: 'Runas' },
];

function matchesInventoryTab(item: Relic, tab: InventoryTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'runes_relics') return item.slot === 'rune' || item.slot === 'relic';
  return item.slot === tab;
}

const SlotIcon: React.FC<{ slot: EquipmentSlot; className?: string }> = ({ slot, className = 'w-5 h-5' }) => {
  const stroke = '#1f1610';
  if (slot === 'helmet') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M4,14 C4,7.5 8,4 12,4 C16,4 20,7.5 20,14 L18,17 L14,15 L14,18 L10,18 L10,15 L6,17 Z"
          fill="#d9a13c"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <line x1="7" y1="12" x2="17" y2="12" stroke="#7c4a12" strokeWidth="1.6" />
      </svg>
    );
  }
  if (slot === 'chest') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M7,4 L10,6 L14,6 L17,4 L21,8 L18,12 L16,11 L16,20 L8,20 L8,11 L6,12 L3,8 Z"
          fill="#5b8aa3"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <line x1="12" y1="6" x2="12" y2="20" stroke="#e2e8f0" strokeWidth="1.4" />
      </svg>
    );
  }
  if (slot === 'boots') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M8,4 L13,4 L13,13 L19,15 L19,19 L6,19 L6,14 L8,13 Z"
          fill="#a46c38"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <line x1="6" y1="17" x2="19" y2="17" stroke="#3c2410" strokeWidth="1.6" />
      </svg>
    );
  }
  if (slot === 'relic') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <polygon
          points="12,3 20,9 17,20 7,20 4,9"
          fill="#f97316"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3.4" fill="#fef08a" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <polygon
        points="12,2 20,12 12,22 4,12"
        fill="#22d3ee"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon points="12,6.5 16,12 12,17.5 8,12" fill="#ecfeff" />
    </svg>
  );
};

const TabIcon: React.FC<{ tab: InventoryTab; active: boolean }> = ({ tab, active }) => {
  const color = active ? '#1e2c07' : '#d4f58f';
  if (tab === 'all') return <Star className="w-4 h-4" style={{ color }} fill={active ? color : 'none'} />;
  if (tab === 'helmet') return <SlotIcon slot="helmet" className="w-4 h-4" />;
  if (tab === 'chest') return <SlotIcon slot="chest" className="w-4 h-4" />;
  if (tab === 'boots') return <SlotIcon slot="boots" className="w-4 h-4" />;
  return <Sparkles className="w-4 h-4" style={{ color }} />;
};

function getThemeCellClasses(item: Relic): { border: string; bg: string; badgeClass: string; badgeText: string } {
  if (item.theme === 'light') {
    return {
      border: 'border-[#eab308]/80',
      bg: 'bg-gradient-to-br from-[#4b3c11] via-[#2c2512] to-[#1b1811]',
      badgeClass: 'bg-gradient-to-r from-[#f59e0b] to-[#fde047] text-[#3a1f02]',
      badgeText: 'Luz',
    };
  }
  if (item.theme === 'darkness') {
    return {
      border: 'border-[#8b5cf6]/80',
      bg: 'bg-gradient-to-br from-[#2b1a4d] via-[#1c1630] to-[#11131e]',
      badgeClass: 'bg-gradient-to-r from-[#1e1b4b] to-[#6d28d9] text-[#ede9fe] border border-[#a78bfa]/40',
      badgeText: 'Oscuridad',
    };
  }
  if (item.theme === 'unicorn') {
    return {
      border: 'border-[#e879f9]/75',
      bg: 'bg-gradient-to-br from-[#3b1b4a] via-[#251a3f] to-[#1b1b29]',
      badgeClass: 'bg-gradient-to-r from-[#6366f1] to-[#ec4899] text-[#fef08a]',
      badgeText: 'Unicornio',
    };
  }
  if (item.theme === 'griffin') {
    return {
      border: 'border-[#a855f7]/65',
      bg: 'bg-gradient-to-br from-[#2c1f40] via-[#1d1927] to-[#16161b]',
      badgeClass: 'bg-[#581c87] text-[#f3e8ff] border border-[#c084fc]/40',
      badgeText: 'Grifo',
    };
  }
  return {
    border: 'border-[#38bdf8]/50',
    bg: 'bg-gradient-to-br from-[#17303c] via-[#1a2228] to-[#15181b]',
    badgeClass: 'bg-[#075985] text-[#e0f2fe] border border-[#38bdf8]/35',
    badgeText: 'Dragón',
  };
}

function getItemStatChips(item: Relic): string[] {
  const stats: string[] = [];
  if (item.bonusHp) stats.push(`+${item.bonusHp} PV`);
  if (item.bonusAtk) stats.push(`+${item.bonusAtk} Pod.`);
  if (item.bonusPa) stats.push(`+${item.bonusPa} PA`);
  if (item.bonusPm) stats.push(`+${item.bonusPm} PM`);
  if (item.bonusShield) stats.push(`+${item.bonusShield} Esc.`);
  if (item.bonusPushDmg) stats.push(`+${item.bonusPushDmg} Emp.`);
  return stats;
}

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
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showHelpTip, setShowHelpTip] = useState<boolean>(false);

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
  const activeSets = getActiveEquipmentSets(equip);
  const neededXp = xpForNextLevel(heroProg.level);
  const remainingXp = Math.max(0, neededXp - heroProg.xp);
  const xpPct = Math.min(100, Math.round((heroProg.xp / neededXp) * 100));
  const levelUpCost = goldCostForNextLevel(heroProg.level);
  const canAffordLevel = progression.gold >= levelUpCost;

  const totalHp = hero.baseHp + (heroProg.level - 1) * hero.hpPerLevel + bonuses.bonusHp;
  const totalAtk = hero.baseAtk + (heroProg.level - 1) * hero.atkPerLevel + bonuses.bonusAtk;
  const totalPa = hero.basePa + bonuses.bonusPa;
  const totalPm = hero.basePm + bonuses.bonusPm;
  const totalShield = bonuses.bonusShield;

  const ownedItems = RELICS.filter((item) => progression.ownedRelics.includes(item.id));
  const filteredItems = ownedItems.filter((item) => matchesInventoryTab(item, activeTab));
  const totalCells = Math.max(30, Math.ceil(filteredItems.length / 6) * 6);
  const emptyCellCount = Math.max(0, totalCells - filteredItems.length);
  const activeTabMeta = INVENTORY_TABS.find((t) => t.id === activeTab) ?? INVENTORY_TABS[0];

  const selectedItem = selectedItemId ? getRelicById(selectedItemId) : null;
  const selectedEquippedByThis = selectedItem ? equip[selectedItem.slot] === selectedItem.id : false;
  const selectedEquippedByOther = selectedItem
    ? HEROES.find((h) => h.id !== hero.id && progression.heroes[h.id].equipment[selectedItem.slot] === selectedItem.id)
    : undefined;
  const selectedMinLvl = selectedItem?.minLevel ?? 1;
  const selectedMaxLvl = selectedItem?.maxLevel ?? selectedMinLvl;
  const selectedLevelLocked = selectedItem ? heroProg.level < selectedMinLvl : false;
  const capacityPct = Math.min(100, Math.round((ownedItems.length / Math.max(1, RELICS.length)) * 100));

  useEffect(() => {
    if (selectedItemId && !progression.ownedRelics.includes(selectedItemId)) {
      setSelectedItemId(null);
    }
  }, [progression.ownedRelics, selectedItemId]);

  const handleToggleEquip = (item: Relic) => {
    const isEquippedHere = equip[item.slot] === item.id;
    if (isEquippedHere) {
      onEquipItem(hero.id, item.slot, null);
      return;
    }
    const equippedByOther = HEROES.find(
      (h) => h.id !== hero.id && progression.heroes[h.id].equipment[item.slot] === item.id
    );
    const minLvl = item.minLevel ?? 1;
    if (equippedByOther || heroProg.level < minLvl) return;
    onEquipItem(hero.id, item.slot, item.id);
  };

  const renderPaperdollSlot = (slot: EquipmentSlot) => {
    const meta = EQUIPMENT_SLOT_META[slot];
    const equipped = getRelicById(equip[slot]);
    const targetTab: InventoryTab = slot === 'rune' || slot === 'relic' ? 'runes_relics' : slot;
    const isSelected = Boolean(equipped && selectedItemId === equipped.id);
    const isTabMatch = activeTab === targetTab;
    const requiresTen = slot === 'rune' || slot === 'relic';
    const isSpecial = slot === 'rune' || slot === 'relic';
    const theme = equipped ? getThemeCellClasses(equipped) : null;

    return (
      <div
        key={slot}
        role="button"
        tabIndex={0}
        onClick={() => {
          setActiveTab(targetTab);
          if (equipped) setSelectedItemId(equipped.id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            setActiveTab(targetTab);
            if (equipped) setSelectedItemId(equipped.id);
          }
        }}
        title={equipped ? `${meta.shortLabel}: ${equipped.name}` : `${meta.shortLabel} (${meta.hint})`}
        className={`relative group w-[54px] h-[54px] sm:w-[60px] sm:h-[60px] rounded-md border-2 flex items-center justify-center cursor-pointer transition-all shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)] ${
          isSelected
            ? 'border-[#a6e832] ring-2 ring-[#a6e832]/45'
            : equipped && theme
              ? `${theme.border} ${theme.bg}`
              : isTabMatch
                ? 'border-[#7db820]/80 bg-[#1a1e16]'
                : 'border-[#3a3a3a] bg-[#181818] hover:border-[#686868]'
        }`}
      >
        {equipped ? (
          <>
            {isSpecial ? (
              <ElementIcon element={equipped.element} className="w-7 h-7 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
            ) : (
              <SlotIcon slot={slot} className="w-7 h-7 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEquipItem(hero.id, slot, null);
              }}
              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#1a0a0a] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
              title="Quitar"
              aria-label={`Quitar ${equipped.name}`}
            >
              <X className="w-2.5 h-2.5" />
            </button>
            <span className="absolute bottom-0.5 inset-x-0 text-center text-[8px] font-extrabold text-[#e2e8f0]/85 uppercase tracking-tight leading-none truncate px-0.5">
              {meta.shortLabel}
            </span>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center gap-0.5 opacity-45 group-hover:opacity-75 transition-opacity">
            <SlotIcon slot={slot} className="w-5 h-5 grayscale" />
            <span className="text-[7.5px] font-bold text-[#a3a3a3] uppercase tracking-tight leading-none">
              {requiresTen && heroProg.level < 10 ? 'N.10' : meta.shortLabel}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-[2px] animate-fade-in-scale"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[920px] max-h-[92vh] flex flex-col rounded-xl overflow-hidden bg-[#2b2b2b] border-2 border-[#121212] shadow-[0_20px_50px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] text-[#ececec]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP DOFUS HEADER + VIDA & XP BAR */}
        <div className="bg-gradient-to-b from-[#333333] to-[#232323] border-b-2 border-[#141414] px-3 py-2 space-y-2">
          {/* Title Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setShowHelpTip((v) => !v)}
                className="w-6 h-6 rounded-full bg-[#364d14] border border-[#8ed124] text-[#c5f56e] flex items-center justify-center hover:bg-[#466319] cursor-pointer shrink-0"
                title="Ayuda del inventario"
                aria-label="Ayuda del inventario"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wide text-white truncate">
                Inventario
              </h3>
              <span className="hidden sm:inline-block text-[11px] font-bold text-[#b8f046] bg-[#1e290b] border border-[#6ca315]/60 rounded px-2 py-0.5 truncate">
                {hero.name} · Niv. {heroProg.level}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181818] border border-[#444] text-[#fde047] text-xs font-extrabold tabular-nums">
                <span className="text-[#f5c518]">{progression.gold.toLocaleString('es-ES')}</span>
                <Coins className="w-3.5 h-3.5 text-[#facc15]" />
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded bg-[#9ee32c] hover:bg-[#b5f245] border-2 border-[#466b0a] text-[#1c2906] flex items-center justify-center cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] transition-colors"
                aria-label="Cerrar inventario"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
          </div>

          {showHelpTip && (
            <div className="px-2.5 py-1.5 rounded bg-[#1c2313] border border-[#6ea819]/60 text-[11px] text-[#d9f99d]">
              Haz clic en un objeto para ver sus estadísticas abajo a la izquierda. Haz doble clic para equipar o quitar rápido. Runas y Reliquias requieren Nivel 10.
            </div>
          )}

          {/* Top Bar: VIDA & EXPERIENCIA PARA SUBIR DE NIVEL */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#1b1b1b] border border-[#3d3d3d] rounded-lg px-2.5 py-2 shadow-[inset_0_2px_5px_rgba(0,0,0,0.65)]">
            {/* Hero Vida (PV) */}
            <div className="sm:col-span-4 flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-[#9ee32c] bg-[#2a2a2a] shrink-0">
                <img
                  src={hero.portrait}
                  alt={hero.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[#ef4444] fill-[#ef4444] shrink-0" />
                  <span className="text-[11px] font-bold text-[#d4d4d4]">Vida</span>
                  <span className="text-xs font-extrabold text-[#fca5a5] tabular-nums ml-auto">
                    {totalHp} / {totalHp} PV
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-[#311313] border border-[#5c1e1e] overflow-hidden">
                  <div className="h-full w-full bg-gradient-to-r from-[#b91c1c] via-[#ef4444] to-[#f87171]" />
                </div>
              </div>
            </div>

            {/* Hero Experiencia + XP faltante */}
            <div className="sm:col-span-8 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px]">
                <div className="flex items-center gap-1.5 font-extrabold text-[#e4f7b8]">
                  <Sparkles className="w-3.5 h-3.5 text-[#a4e62f] shrink-0" />
                  <span>Experiencia · Niv. {heroProg.level}</span>
                  <span className="text-[#a4e62f] tabular-nums">
                    {heroProg.xp.toLocaleString('es-ES')} / {neededXp.toLocaleString('es-ES')} XP
                  </span>
                </div>
                <span className="text-[10.5px] font-bold text-[#fde047] tabular-nums">
                  Faltan {remainingXp.toLocaleString('es-ES')} XP para Niv. {heroProg.level + 1}
                </span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-[#131810] border border-[#3c4d21] overflow-hidden relative">
                <div
                  className="h-full bg-gradient-to-r from-[#65a30d] via-[#9ee32c] to-[#d9f99d] transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[8.5px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] tabular-nums">
                  {xpPct}%
                </span>
              </div>
            </div>
          </div>

          {/* Hero Switcher & Duo Mode Strip */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
              <div className="font-bold text-[#c7c7c7]">
                Dúo (Niv. {DUO_REQUIRED_LEVEL}+):{' '}
                {duoReady && duoPartner ? (
                  <span className="text-[#a4e62f]">
                    {primaryHero.name} + {duoPartner.name} activos
                  </span>
                ) : primaryLevel < DUO_REQUIRED_LEVEL ? (
                  <span className="text-[#fbbf24]">
                    Sube a {primaryHero.name} y otro héroe a Niv. {DUO_REQUIRED_LEVEL}
                  </span>
                ) : (
                  <span className="text-[#a3a3a3]">
                    Elige un 2.º héroe Niv. {DUO_REQUIRED_LEVEL}+
                  </span>
                )}
              </div>
              {duoPartner && (
                <button
                  type="button"
                  onClick={() => onSelectSecondHero(null)}
                  className="px-2 py-0.5 rounded bg-[#451a1a] hover:bg-[#5f2222] text-[#fca5a5] text-[10px] font-bold border border-[#991b1b] cursor-pointer"
                >
                  Quitar 2.º héroe
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {HEROES.map((h) => {
                const lvl = progression.heroes[h.id]?.level ?? 1;
                const isPrimary = h.id === progression.selectedHeroId;
                const isSecond = h.id === progression.secondHeroId;
                const isViewing = h.id === hero.id;
                const canPickAsSecond =
                  !isPrimary && primaryLevel >= DUO_REQUIRED_LEVEL && lvl >= DUO_REQUIRED_LEVEL;
                return (
                  <div key={h.id} className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        setViewedHeroId(h.id);
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                        isViewing
                          ? 'bg-[#9ee32c] text-[#1a2606] border-[#c8f773]'
                          : isSecond
                            ? 'bg-[#1d3411] text-[#bef264] border-[#65a30d]'
                            : 'bg-[#1f1f1f] text-[#d4d4d4] border-[#3d3d3d] hover:bg-[#2e2e2e]'
                      }`}
                    >
                      <img
                        src={h.portrait}
                        alt={h.name}
                        referrerPolicy="no-referrer"
                        className="w-3.5 h-3.5 rounded-full object-cover object-top"
                      />
                      <span>{h.name}</span>
                      <span className="tabular-nums opacity-80">N.{lvl}</span>
                      {isPrimary && <span className="text-[8.5px] font-black">(1.º)</span>}
                      {isSecond && <span className="text-[8.5px] font-black">(2.º)</span>}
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
                        className={`px-1 py-1 rounded text-[9px] font-extrabold border cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                          isSecond
                            ? 'bg-[#65a30d] text-white border-[#84cc16]'
                            : canPickAsSecond
                              ? 'bg-[#3b3010] hover:bg-[#524317] text-[#fde047] border-[#a16207]'
                              : 'bg-[#1a1a1a] text-[#666] border-[#303030]'
                        }`}
                      >
                        {isSecond ? '✓' : lvl < DUO_REQUIRED_LEVEL ? `N.${DUO_REQUIRED_LEVEL}` : '+2.º'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {duoPartner && !duoReady && (
              <div className="text-[10px] font-bold text-[#fbbf24]">
                {duoPartner.name} es Niv. {duoPartnerLevel} y {primaryHero.name} es Niv. {primaryLevel}. Ambos deben ser Niv. {DUO_REQUIRED_LEVEL}+ para pelear juntos.
              </div>
            )}
          </div>
        </div>

        {/* MAIN 2-COLUMN DOFUS BODY */}
        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-y-auto md:overflow-hidden">
          {/* LEFT: EQUIPMENT PAPERDOLL + SELECTED ITEM INSPECTOR */}
          <section className="md:col-span-5 flex flex-col bg-[#262626] md:border-r-2 border-[#141414] p-3 gap-2.5 md:overflow-y-auto">
            {/* Dofus Paperdoll Chamber */}
            <div className="rounded-lg bg-[#191919] border-2 border-[#3c3c3c] p-2.5 shadow-[inset_0_3px_12px_rgba(0,0,0,0.85)]">
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                {/* Left slots column */}
                <div className="flex flex-col gap-2">
                  {renderPaperdollSlot('helmet')}
                  {renderPaperdollSlot('chest')}
                  {renderPaperdollSlot('boots')}
                </div>

                {/* Central Hero Figure */}
                <div className="relative h-[182px] flex flex-col items-center justify-end rounded-md bg-[radial-gradient(ellipse_at_50%_68%,rgba(158,227,44,0.14)_0%,rgba(24,24,24,0.2)_62%,transparent_100%)] overflow-hidden">
                  <svg
                    viewBox="-44 -88 88 100"
                    className="w-full h-[160px] select-none pointer-events-none"
                    aria-label={`Figura de ${hero.name}`}
                  >
                    <ellipse cx="0" cy="4" rx="22" ry="7" fill="rgba(0,0,0,0.55)" />
                    <HeroSprite archetype={hero.archetype} facing="right" isActive />
                  </svg>
                  <div className="w-full text-center text-[10px] font-extrabold text-[#d4d4d4] pb-1 tracking-wide truncate px-1">
                    {hero.name} · <span className="text-[#a4e62f]">Niv. {heroProg.level}</span>
                  </div>
                </div>

                {/* Right slots column */}
                <div className="flex flex-col gap-2 justify-center">
                  {renderPaperdollSlot('rune')}
                  {renderPaperdollSlot('relic')}
                </div>
              </div>
            </div>

            {/* Compact Hero Stats Row */}
            <div className="grid grid-cols-5 gap-1 text-center">
              <div className="py-1 rounded bg-[#1b1b1b] border border-[#383838]">
                <Heart className="w-3 h-3 mx-auto text-[#ef4444]" />
                <div className="text-[11px] font-extrabold text-white tabular-nums">{totalHp}</div>
                <div className="text-[8.5px] font-bold text-[#9ca3af]">PV</div>
              </div>
              <div className="py-1 rounded bg-[#1b1b1b] border border-[#383838]">
                <Swords className="w-3 h-3 mx-auto text-[#f97316]" />
                <div className="text-[11px] font-extrabold text-white tabular-nums">+{totalAtk}</div>
                <div className="text-[8.5px] font-bold text-[#9ca3af]">Pod.</div>
              </div>
              <div className="py-1 rounded bg-[#1b1b1b] border border-[#383838]">
                <Sparkles className="w-3 h-3 mx-auto text-[#38bdf8]" />
                <div className="text-[11px] font-extrabold text-white tabular-nums">{totalPa}</div>
                <div className="text-[8.5px] font-bold text-[#9ca3af]">PA</div>
              </div>
              <div className="py-1 rounded bg-[#1b1b1b] border border-[#383838]">
                <Footprints className="w-3 h-3 mx-auto text-[#34d399]" />
                <div className="text-[11px] font-extrabold text-white tabular-nums">{totalPm}</div>
                <div className="text-[8.5px] font-bold text-[#9ca3af]">PM</div>
              </div>
              <div className="py-1 rounded bg-[#1b1b1b] border border-[#383838]">
                <Shield className="w-3 h-3 mx-auto text-[#60a5fa]" />
                <div className="text-[11px] font-extrabold text-white tabular-nums">{totalShield}</div>
                <div className="text-[8.5px] font-bold text-[#9ca3af]">Esc.</div>
              </div>
            </div>

            {activeSets.length > 0 && (
              <div className="flex flex-col gap-1">
                {activeSets.map(({ set, count, activeTiers }) => (
                  <div
                    key={set.id}
                    className={`rounded-md px-2 py-1 border text-[10px] ${
                      set.theme === 'thestral'
                        ? 'bg-[#1e1b4b]/65 border-[#6366f1]/60 text-[#e0e7ff]'
                        : 'bg-[#4a044e]/45 border-[#e879f9]/55 text-[#fae8ff]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-extrabold">
                      <span>{set.name}</span>
                      <span className="tabular-nums">{count}/{set.totalPieces}</span>
                    </div>
                    {activeTiers.length > 0 && (
                      <div className="text-[9.5px] opacity-90 mt-0.5 tabular-nums">
                        {activeTiers
                          .map((t) => {
                            const parts: string[] = [];
                            if (t.bonusPa) parts.push(`+${t.bonusPa} PA`);
                            if (t.bonusPm) parts.push(`+${t.bonusPm} PM`);
                            if (t.bonusHp) parts.push(`+${t.bonusHp} PV`);
                            if (t.bonusAtk) parts.push(`+${t.bonusAtk} Pod.`);
                            if (t.bonusShield) parts.push(`+${t.bonusShield} Esc.`);
                            if (t.bonusPushDmg) parts.push(`+${t.bonusPushDmg} Emp.`);
                            return `${t.pieces}p: ${parts.join(', ')}`;
                          })
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Level Up & Reset Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!canAffordLevel}
                onClick={() => {
                  setConfirmReset(false);
                  onBuyLevelUp(hero.id);
                }}
                className="flex-1 min-w-[140px] py-1.5 px-2.5 rounded bg-[#9ee32c] hover:bg-[#b2f042] disabled:bg-[#3f3f3f] disabled:text-[#808080] text-[#1a2606] text-[11px] font-extrabold border-2 border-[#4d750c] disabled:border-[#2a2a2a] inline-flex items-center justify-center gap-1.5 tabular-nums cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Subir Niv. {heroProg.level + 1}</span>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-black/20">
                  <Coins className="w-3 h-3" />
                  {levelUpCost}
                </span>
              </button>

              {heroProg.level > 1 &&
                (confirmReset ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onResetLevel(hero.id);
                        setConfirmReset(false);
                      }}
                      className="py-1.5 px-2 rounded bg-[#dc2626] text-white text-[10.5px] font-extrabold border border-[#7f1d1d] cursor-pointer whitespace-nowrap"
                    >
                      ¿Niv. 1?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="py-1.5 px-2 rounded bg-[#3a3a3a] text-[#e5e5e5] text-[10.5px] font-bold cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="py-1.5 px-2 rounded bg-[#3f1c1c] hover:bg-[#572424] text-[#fca5a5] text-[10.5px] font-bold border border-[#7f1d1d] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Resetear nivel a 1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Resetear
                  </button>
                ))}
            </div>

            {/* Selected Item Inspector Panel (replaces "Select an item") */}
            <div className="flex-1 min-h-[126px] rounded-lg bg-[#1d1d1d] border border-[#3d3d3d] p-3 flex flex-col justify-between shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]">
              {selectedItem ? (
                (() => {
                  const theme = getThemeCellClasses(selectedItem);
                  const isSpecial = selectedItem.slot === 'rune' || selectedItem.slot === 'relic';
                  const isUnicornPower16 = selectedItem.theme === 'unicorn' && isSpecial;
                  const stats = getItemStatChips(selectedItem);
                  return (
                    <div className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-11 h-11 rounded-md border-2 ${theme.border} ${theme.bg} flex items-center justify-center shrink-0`}
                        >
                          {isSpecial ? (
                            <ElementIcon element={selectedItem.element} className="w-6 h-6" />
                          ) : (
                            <SlotIcon slot={selectedItem.slot} className="w-6 h-6" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold text-white leading-tight">
                            {selectedItem.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${theme.badgeClass}`}>
                              {theme.badgeText}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-[#2d2d2d] text-[#d4d4d4] border border-[#444] text-[9px] font-bold">
                              {EQUIPMENT_SLOT_META[selectedItem.slot].shortLabel}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-[#2a2f22] text-[#bef264] border border-[#5a7d1e] text-[9px] font-bold">
                              {isUnicornPower16
                                ? `Niv. ${selectedMinLvl} · Poder ${selectedMaxLvl}`
                                : selectedMinLvl === selectedMaxLvl
                                  ? `Niv. ${selectedMinLvl}`
                                  : `Niv. ${selectedMinLvl}–${selectedMaxLvl}`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {stats.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {stats.map((s) => (
                            <span
                              key={s}
                              className="px-1.5 py-0.5 rounded bg-[#28331a] border border-[#5b8517]/70 text-[#d9f99d] text-[10px] font-bold tabular-nums"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="text-[10.5px] text-[#bcbcbc] leading-snug">
                        {selectedItem.description}
                      </p>

                      {selectedItem.setId && (() => {
                        const eqSet = getEquipmentSetById(selectedItem.setId);
                        if (!eqSet) return null;
                        const activeCount = activeSets.find((a) => a.set.id === eqSet.id)?.count ?? 0;
                        return (
                          <div className="rounded bg-[#1a1a1a] border border-[#444] p-1.5 text-[9.5px] space-y-0.5">
                            <div className="font-extrabold text-[#fde047] flex justify-between">
                              <span>{eqSet.name}</span>
                              <span className="tabular-nums">{activeCount}/{eqSet.totalPieces} equipadas</span>
                            </div>
                            {eqSet.tiers.map((t) => {
                              const unlocked = activeCount >= t.pieces;
                              const parts: string[] = [];
                              if (t.bonusPa) parts.push(`+${t.bonusPa} PA`);
                              if (t.bonusPm) parts.push(`+${t.bonusPm} PM`);
                              if (t.bonusHp) parts.push(`+${t.bonusHp} PV`);
                              if (t.bonusAtk) parts.push(`+${t.bonusAtk} Pod.`);
                              if (t.bonusShield) parts.push(`+${t.bonusShield} Esc.`);
                              if (t.bonusPushDmg) parts.push(`+${t.bonusPushDmg} Emp.`);
                              return (
                                <div key={t.pieces} className={unlocked ? 'text-[#a3e635] font-bold tabular-nums' : 'text-[#8c8c8c] tabular-nums'}>
                                  {unlocked ? '✓ ' : '· '}{t.pieces} piezas: {parts.join(', ')}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}

                      <div className="pt-0.5">
                        {selectedEquippedByThis ? (
                          <button
                            type="button"
                            onClick={() => onEquipItem(hero.id, selectedItem.slot, null)}
                            className="w-full py-1.5 rounded bg-[#b91c1c] hover:bg-[#dc2626] text-white text-[11px] font-extrabold border border-[#7f1d1d] cursor-pointer transition-colors"
                          >
                            Quitar objeto
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(selectedEquippedByOther) || selectedLevelLocked}
                            onClick={() => handleToggleEquip(selectedItem)}
                            className="w-full py-1.5 rounded bg-[#9ee32c] hover:bg-[#b5f245] disabled:bg-[#3a3a3a] disabled:text-[#8c8c8c] text-[#1c2b06] text-[11px] font-extrabold border-2 border-[#4d750c] disabled:border-[#2c2c2c] cursor-pointer disabled:cursor-not-allowed transition-colors"
                          >
                            {selectedLevelLocked
                              ? `Requiere Nivel ${selectedMinLvl}`
                              : selectedEquippedByOther
                                ? `Equipado en ${selectedEquippedByOther.name}`
                                : `Equipar en ${hero.name}`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-4 text-[#8c8c8c]">
                  <p className="text-xs font-bold text-[#c7c7c7]">Selecciona un objeto</p>
                  <p className="text-[10px] text-[#7e7e7e] mt-1">
                    Haz clic en cualquier ranura o casilla del inventario para ver sus detalles.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: DOFUS LIME CATEGORY TABS + 6-COL GRID + FOOTER */}
          <section className="md:col-span-7 flex flex-col bg-[#2b2b2b] p-3 gap-2 min-h-0">
            {/* Lime-Green Category Tabs */}
            <div className="flex items-end gap-1.5">
              {INVENTORY_TABS.map((tab) => {
                const active = activeTab === tab.id;
                const count = ownedItems.filter((item) => matchesInventoryTab(item, tab.id)).length;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    title={`${tab.label} (${count})`}
                    className={`relative flex-1 min-w-0 h-10 rounded-md border-2 flex items-center justify-center gap-1 px-1.5 cursor-pointer transition-all ${
                      active
                        ? 'bg-gradient-to-b from-[#b4f241] to-[#87c71f] border-[#e4faae] text-[#1d2b06] shadow-[0_2px_0_#3e5c0a]'
                        : 'bg-gradient-to-b from-[#455c22] to-[#2e3d17] border-[#61822d] text-[#d4f58f] hover:from-[#547028] hover:to-[#394d1d]'
                    }`}
                  >
                    <TabIcon tab={tab.id} active={active} />
                    <span className="hidden sm:inline text-[10px] font-extrabold truncate">
                      {tab.shortLabel}
                    </span>
                    <span
                      className={`text-[9px] font-black tabular-nums rounded px-1 ${
                        active ? 'bg-[#1d2b06]/20 text-[#1d2b06]' : 'bg-black/35 text-[#bef264]'
                      }`}
                    >
                      {count}
                    </span>
                    {active && (
                      <span className="absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#87c71f] border-r-2 border-b-2 border-[#e4faae]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Filter Header Bar */}
            <div className="flex items-center gap-2 mt-1">
              <div className="w-8 h-8 rounded bg-[#9ee32c] border border-[#4d750c] flex items-center justify-center shrink-0">
                <Filter className="w-4 h-4 text-[#1e2c07]" />
              </div>
              <div className="flex-1 h-8 rounded bg-[#181818] border border-[#3d3d3d] px-2.5 flex items-center justify-between text-xs font-bold text-[#e5e5e5]">
                <span className="truncate">{activeTabMeta.label}</span>
                <span className="text-[11px] font-extrabold text-[#a4e62f] tabular-nums">
                  {filteredItems.length}
                </span>
              </div>
            </div>

            {/* 6-Column Dofus Recessed Square Grid */}
            <div className="flex-1 min-h-[240px] max-h-[370px] overflow-y-auto rounded-lg bg-[#1a1a1a] border-2 border-[#3a3a3a] p-2 shadow-[inset_0_3px_10px_rgba(0,0,0,0.85)]">
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                {filteredItems.map((item) => {
                  const isSpecial = item.slot === 'rune' || item.slot === 'relic';
                  const theme = getThemeCellClasses(item);
                  const equippedByThis = equip[item.slot] === item.id;
                  const equippedByOther = HEROES.find(
                    (h) => h.id !== hero.id && progression.heroes[h.id].equipment[item.slot] === item.id
                  );
                  const minLvl = item.minLevel ?? 1;
                  const levelLocked = heroProg.level < minLvl;
                  const isSelected = selectedItemId === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedItemId(item.id)}
                      onDoubleClick={() => handleToggleEquip(item)}
                      title={`${item.name} · ${EQUIPMENT_SLOT_META[item.slot].shortLabel} (Niv. ${minLvl})`}
                      className={`relative aspect-square rounded-md border-2 flex items-center justify-center cursor-pointer transition-all shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)] ${theme.bg} ${
                        isSelected
                          ? 'border-[#b5f538] ring-2 ring-[#a4e62f]/60 scale-[1.03] z-10'
                          : equippedByThis
                            ? 'border-[#4ade80]'
                            : `${theme.border} hover:brightness-125`
                      }`}
                    >
                      {isSpecial ? (
                        <ElementIcon
                          element={item.element}
                          className={`w-7 h-7 sm:w-8 sm:h-8 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                            levelLocked ? 'opacity-55' : ''
                          }`}
                        />
                      ) : (
                        <SlotIcon
                          slot={item.slot}
                          className={`w-7 h-7 sm:w-8 sm:h-8 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                            levelLocked ? 'opacity-55' : ''
                          }`}
                        />
                      )}

                      {/* Level badge top-left */}
                      <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/75 text-[8px] font-extrabold text-[#e5e5e5] tabular-nums leading-tight">
                        {minLvl}
                      </span>

                      {/* Equipped checkmark */}
                      {equippedByThis && (
                        <span
                          className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-[#22c55e] border border-[#052e16] flex items-center justify-center"
                          title="Equipado"
                        >
                          <Check className="w-2.5 h-2.5 text-[#052e16] stroke-[3]" />
                        </span>
                      )}

                      {/* Equipped on other hero */}
                      {!equippedByThis && equippedByOther && (
                        <span
                          className="absolute bottom-0.5 right-0.5 px-1 rounded bg-[#1e293b]/95 border border-[#94a3b8]/60 text-[7.5px] font-extrabold text-[#e2e8f0] leading-tight"
                          title={`Equipado en ${equippedByOther.name}`}
                        >
                          {equippedByOther.name.slice(0, 2)}
                        </span>
                      )}

                      {/* Level locked */}
                      {!equippedByThis && !equippedByOther && levelLocked && (
                        <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 border border-[#ef4444]/80 flex items-center justify-center">
                          <Lock className="w-2.5 h-2.5 text-[#f87171]" />
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Empty recessed Dofus grid filler cells */}
                {Array.from({ length: emptyCellCount }).map((_, idx) => (
                  <div
                    key={`empty_${idx}`}
                    className="aspect-square rounded-md border border-[#2f2f2f] bg-[#141414] shadow-[inset_0_2px_5px_rgba(0,0,0,0.85)]"
                  />
                ))}
              </div>
            </div>

            {/* Footer: Gold + Capacity Bar (Dofus Kamas & Pods style) */}
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[10.5px] text-[#9e9e9e]">
                  {filteredItems.length === 0
                    ? 'Sin objetos en esta categoría'
                    : 'Doble clic: equipar / quitar'}
                </span>
                <div className="flex items-center gap-1.5 font-extrabold text-[#fde047] tabular-nums">
                  <span>{progression.gold.toLocaleString('es-ES')}</span>
                  <Coins className="w-4 h-4 text-[#facc15]" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-[#c7c7c7] shrink-0">Objetos:</span>
                <div className="flex-1 h-3 rounded-full bg-[#151515] border border-[#3d3d3d] overflow-hidden relative shadow-[inset_0_1px_3px_rgba(0,0,0,0.9)]">
                  <div
                    className="h-full bg-gradient-to-r from-[#5a940d] via-[#9ee32c] to-[#cbfa78] transition-all duration-300"
                    style={{ width: `${capacityPct}%` }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-extrabold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] tabular-nums">
                    {ownedItems.length} / {RELICS.length}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
