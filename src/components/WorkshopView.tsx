import React, { useState } from 'react';
import { Award, Coins, Footprints, Heart, RotateCcw, Shield, Sparkles, Swords, X } from 'lucide-react';
import { ELEMENT_META } from '../game/assets';
import { EQUIPMENT_SLOT_META, getRelicById, HEROES, RELICS, sumEquipmentStats } from '../game/data';
import { xpForNextLevel } from '../game/storage';
import { EquipmentSlot, ProgressionState } from '../game/types';
import { SpellGlyph } from './SpellIcons';
import { ElementIcon } from './UnitSprites';

const SLOT_ORDER: EquipmentSlot[] = ['helmet', 'chest', 'boots', 'relic', 'rune'];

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

interface WorkshopViewProps {
  progression: ProgressionState;
  onTrainHero: (heroId: string, cost: number) => void;
  onResetHeroLevel: (heroId: string) => void;
  onBuyRelic: (itemId: string) => void;
  onEquipItem: (heroId: string, slot: EquipmentSlot, itemId: string | null) => void;
  onOpenMap: () => void;
}

export const WorkshopView: React.FC<WorkshopViewProps> = ({
  progression,
  onTrainHero,
  onResetHeroLevel,
  onBuyRelic,
  onEquipItem,
  onOpenMap,
}) => {
  const [selectedHeroId, setSelectedHeroId] = useState<string>(progression.selectedHeroId || HEROES[0].id);
  const [activeSlotFilter, setActiveSlotFilter] = useState<EquipmentSlot>('helmet');

  const hero = HEROES.find((h) => h.id === selectedHeroId) ?? HEROES[0];
  const heroProg = progression.heroes[hero.id];
  const equip = heroProg.equipment;
  const bonuses = sumEquipmentStats(equip);
  const neededXp = xpForNextLevel(heroProg.level);
  const trainCost = 45 + (heroProg.level - 1) * 30;

  const totalHp = hero.baseHp + (heroProg.level - 1) * hero.hpPerLevel + bonuses.bonusHp;
  const totalAtk = hero.baseAtk + (heroProg.level - 1) * hero.atkPerLevel + bonuses.bonusAtk;
  const totalPa = hero.basePa + bonuses.bonusPa;
  const totalPm = hero.basePm + bonuses.bonusPm;
  const totalShield = bonuses.bonusShield;
  const totalPushDmg = bonuses.bonusPushDmg;

  const filteredItems = RELICS.filter((item) => item.slot === activeSlotFilter);

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-6 md:py-8 space-y-6 animate-fade-in-scale">
      {/* Header strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-[#fff8e8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
            Taller e Inventario
          </h2>
          <p className="text-sm text-[#e6eef5] mt-1">
            Entrena a tus héroes y equipa casco, pechera, botas, reliquias y runas.
          </p>
        </div>
        <button
          onClick={onOpenMap}
          className="btn-tactile px-5 py-2.5 rounded-xl bg-[#f59e0b] text-[#241608] font-bold text-sm border-2 border-[#3c2b1f] shadow-[0_3px_0_#3c2b1f] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Volver a Mundo 1
        </button>
      </div>

      {/* Hero selector tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {HEROES.map((h) => {
          const p = progression.heroes[h.id];
          const active = h.id === selectedHeroId;
          return (
            <button
              key={h.id}
              onClick={() => setSelectedHeroId(h.id)}
              className={`btn-tactile text-left flex items-center gap-3.5 p-3 rounded-2xl cursor-pointer transition-all ${
                active
                  ? 'panel-parchment ring-4 ring-[#f59e0b]/70'
                  : 'bg-[#f4e8cd]/88 hover:bg-[#fbf4e4] border-2 border-[#3c2b1f]/80 shadow-[0_3px_0_#2b1e15]'
              }`}
            >
              <div className="w-16 h-16 rounded-xl overflow-hidden border-2 border-[#3c2b1f] shrink-0 bg-[#3a2c22]">
                <img
                  src={h.portrait}
                  alt={h.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-bold text-[#2b1d14] truncate">{h.name}</span>
                  <span className="text-xs font-extrabold text-[#7c3d12] tabular-nums shrink-0">
                    Niv. {p.level}
                  </span>
                </div>
                <p className="text-xs text-[#694d3a] truncate">{h.title}</p>
                <div className="mt-2 h-2 rounded-full bg-[#3c2b1f]/18 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (p.xp / xpForNextLevel(p.level)) * 100)}%`,
                      backgroundColor: h.accent,
                    }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main two-column detail panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Hero Profile & Spells */}
        <section className="lg:col-span-6 panel-parchment rounded-2xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between border-b border-[#3c2b1f]/15 pb-4">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-[#3c2b1f] shadow-md shrink-0 bg-[#2e221a]">
                <img
                  src={hero.portrait}
                  alt={hero.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-[#261a12]">
                  {hero.name} · {hero.title}
                </h3>
                <p className="text-xs text-[#6c4f3c] mt-0.5">
                  {hero.role} · XP {heroProg.xp}/{neededXp}
                </p>
                <p className="text-xs text-[#3b291d] mt-2 leading-relaxed">
                  <strong>Pasiva ({hero.passiveName}):</strong> {hero.passiveDesc}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <button
                onClick={() => onTrainHero(hero.id, trainCost)}
                disabled={progression.gold < trainCost}
                className="btn-tactile px-4 py-2.5 rounded-xl bg-[#228b5e] disabled:bg-[#8a8076] text-white font-bold text-xs border-2 border-[#1f3d2e] disabled:border-[#595048] shadow-[0_3px_0_#143326] whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Award className="w-4 h-4" />
                Subir Nivel ({trainCost} <Coins className="w-3.5 h-3.5 inline text-[#fde047]" />)
              </button>
              <button
                onClick={() => onResetHeroLevel(hero.id)}
                disabled={heroProg.level === 1 && heroProg.xp === 0}
                className="btn-tactile px-3 py-1.5 rounded-xl bg-[#fffaf0] hover:bg-[#fee2e2] disabled:bg-[#e5dfd4] text-[#991b1b] disabled:text-[#8a8076] font-bold text-[11px] border-2 border-[#7f1d1d]/50 disabled:border-[#8a8076]/40 shadow-[0_2px_0_#5c2020] disabled:shadow-none whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                title="Reiniciar el nivel y XP de este héroe a Nivel 1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Resetear a Niv. 1
              </button>
            </div>
          </div>

          {/* Stats strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
            <div className="py-2.5 px-1.5 rounded-xl bg-[#3c2b1f]/8">
              <div className="flex items-center justify-center gap-1 text-[#b91c1c]">
                <Heart className="w-3.5 h-3.5" />
                <span className="text-sm font-extrabold tabular-nums">{totalHp}</span>
              </div>
              <span className="text-[10.5px] font-semibold text-[#6b4f3d]">Vida</span>
            </div>
            <div className="py-2.5 px-1.5 rounded-xl bg-[#3c2b1f]/8">
              <div className="flex items-center justify-center gap-1 text-[#c2410c]">
                <Swords className="w-3.5 h-3.5" />
                <span className="text-sm font-extrabold tabular-nums">+{totalAtk}</span>
              </div>
              <span className="text-[10.5px] font-semibold text-[#6b4f3d]">Poder</span>
            </div>
            <div className="py-2.5 px-1.5 rounded-xl bg-[#3c2b1f]/8">
              <div className="flex items-center justify-center gap-1 text-[#1d4ed8]">
                <Sparkles className="w-3.5 h-3.5" />
                <span className="text-sm font-extrabold tabular-nums">{totalPa}</span>
              </div>
              <span className="text-[10.5px] font-semibold text-[#6b4f3d]">PA</span>
            </div>
            <div className="py-2.5 px-1.5 rounded-xl bg-[#3c2b1f]/8">
              <div className="flex items-center justify-center gap-1 text-[#047857]">
                <Footprints className="w-3.5 h-3.5" />
                <span className="text-sm font-extrabold tabular-nums">{totalPm}</span>
              </div>
              <span className="text-[10.5px] font-semibold text-[#6b4f3d]">PM</span>
            </div>
            <div className="py-2.5 px-1.5 rounded-xl bg-[#3c2b1f]/8">
              <div className="flex items-center justify-center gap-1 text-[#0369a1]">
                <Shield className="w-3.5 h-3.5" />
                <span className="text-sm font-extrabold tabular-nums">{totalShield}</span>
              </div>
              <span className="text-[10.5px] font-semibold text-[#6b4f3d]">Escudo</span>
            </div>
            <div className="py-2.5 px-1.5 rounded-xl bg-[#fef3c7]/80 border border-[#b45309]/25">
              <div className="flex items-center justify-center gap-1 text-[#92400e]">
                <Swords className="w-3.5 h-3.5" />
                <span className="text-sm font-extrabold tabular-nums">+{totalPushDmg}</span>
              </div>
              <span className="text-[10.5px] font-semibold text-[#78350f]">Empuje</span>
            </div>
          </div>

          {/* 5 Elemental Spells List */}
          <div>
            <h4 className="font-display text-lg font-bold text-[#2b1d14] mb-3">
              Grimorio Elemental (5 hechizos)
            </h4>
            <div className="space-y-2.5">
              {hero.spells.map((sp, i) => {
                const el = ELEMENT_META[sp.element];
                return (
                  <div
                    key={sp.id}
                    className="flex items-start gap-3 p-3 rounded-xl bg-[#fffaf0]/85 border border-[#3c2b1f]/20"
                  >
                    <div
                      className="w-11 h-11 rounded-xl border-2 border-[#3c2b1f] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: el.soft }}
                    >
                      <SpellGlyph spellId={sp.id} element={sp.element} className="w-7 h-7" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-[#7d5e48] tabular-nums">{i + 1}.</span>
                          <span className="font-bold text-sm text-[#261a12]">{sp.name}</span>
                          <ElementIcon element={sp.element} className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-semibold text-[#5e4433] tabular-nums">
                          {sp.paCost} PA · Alc. {sp.minRange}–{sp.maxRange} · {el.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#543e2f] mt-1 leading-relaxed">{sp.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: 5-Slot Inventory & Runas/Reliquias */}
        <section className="lg:col-span-6 panel-parchment rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#3c2b1f]/15 pb-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[#261a12]">Inventario de {hero.name}</h3>
              <p className="text-xs text-[#694d3a]">
                Toca un apartado para ver y equipar casco, pechera, botas, reliquia o runa.
              </p>
            </div>
            <span className="text-sm font-extrabold text-[#7c3d12] flex items-center gap-1 tabular-nums">
              <Coins className="w-4 h-4 text-[#d97706]" />
              {progression.gold}
            </span>
          </div>

          {/* 5 Equipped Gear Slots */}
          <div className="space-y-2">
            {/* Row 1: Armor (Casco/Sombrero, Pechera/Capa, Botas) */}
            <div className="grid grid-cols-3 gap-2.5">
              {(['helmet', 'chest', 'boots'] as EquipmentSlot[]).map((slot) => {
                const meta = EQUIPMENT_SLOT_META[slot];
                const equipped = getRelicById(equip[slot]);
                const selected = activeSlotFilter === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setActiveSlotFilter(slot)}
                    className={`relative text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#fef3c7] border-[#b45309] ring-2 ring-[#f59e0b]/60'
                        : 'bg-[#fffaf0]/90 border-[#3c2b1f]/25 hover:border-[#3c2b1f]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#7c4a12] truncate">
                        {meta.label}
                      </span>
                      {equipped && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEquipItem(hero.id, slot, null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.stopPropagation();
                              onEquipItem(hero.id, slot, null);
                            }
                          }}
                          className="p-0.5 rounded bg-[#fee2e2] text-[#991b1b] hover:bg-[#fecaca]"
                          title="Quitar"
                        >
                          <X className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#3c2b1f]/10 flex items-center justify-center shrink-0">
                        <SlotIcon slot={slot} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#261a12] truncate">
                          {equipped ? equipped.name : 'Vacío'}
                        </div>
                        <div className="text-[10px] text-[#6b4f3d] truncate">
                          {equipped ? `+${equipped.bonusHp} PV${equipped.bonusPm ? ` · +${equipped.bonusPm} PM` : ''}` : 'Sin equipar'}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Row 2: Special Slots (Reliquia & Runa) */}
            <div className="grid grid-cols-2 gap-2.5">
              {(['relic', 'rune'] as EquipmentSlot[]).map((slot) => {
                const meta = EQUIPMENT_SLOT_META[slot];
                const equipped = getRelicById(equip[slot]);
                const selected = activeSlotFilter === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setActiveSlotFilter(slot)}
                    className={`relative text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                      selected
                        ? slot === 'rune'
                          ? 'bg-[#e0f2fe] border-[#0369a1] ring-2 ring-[#38bdf8]/60'
                          : 'bg-[#ffedd5] border-[#c2410c] ring-2 ring-[#fb923c]/60'
                        : 'bg-[#fffaf0]/90 border-[#3c2b1f]/25 hover:border-[#3c2b1f]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span
                        className={`text-[10.5px] font-extrabold uppercase tracking-wide ${
                          slot === 'rune' ? 'text-[#0369a1]' : 'text-[#c2410c]'
                        }`}
                      >
                        Apartado: {meta.label}
                      </span>
                      {equipped && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEquipItem(hero.id, slot, null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.stopPropagation();
                              onEquipItem(hero.id, slot, null);
                            }
                          }}
                          className="p-0.5 rounded bg-[#fee2e2] text-[#991b1b] hover:bg-[#fecaca]"
                          title="Quitar"
                        >
                          <X className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#3c2b1f]/10 flex items-center justify-center shrink-0">
                        {equipped ? (
                          <ElementIcon element={equipped.element} className="w-5 h-5" />
                        ) : (
                          <SlotIcon slot={slot} className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#261a12] truncate">
                          {equipped ? equipped.name : `Sin ${meta.shortLabel.toLowerCase()}`}
                        </div>
                        <div className="text-[10.5px] text-[#6b4f3d] truncate">
                          {equipped
                            ? `+${equipped.bonusHp} PV · +${equipped.bonusAtk} Poder${equipped.bonusPa ? ` · +${equipped.bonusPa} PA` : ''}${equipped.bonusPm ? ` · +${equipped.bonusPm} PM` : ''}`
                            : meta.hint}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slot Tabs + Items List */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#3c2b1f]/15 pb-2.5">
              {SLOT_ORDER.map((slot) => {
                const active = activeSlotFilter === slot;
                return (
                  <button
                    key={`tab-${slot}`}
                    type="button"
                    onClick={() => setActiveSlotFilter(slot)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#3c2b1f] text-[#fff8e6] border-[#1f140d]'
                        : 'bg-[#fffaf0]/80 text-[#4a3527] border-[#3c2b1f]/25 hover:bg-[#fef3c7]'
                    }`}
                  >
                    {EQUIPMENT_SLOT_META[slot].shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {filteredItems.map((item) => {
                const owned = progression.ownedRelics.includes(item.id);
                const equippedByThis = equip[item.slot] === item.id;
                const equippedByOther = HEROES.find(
                  (h) => h.id !== hero.id && progression.heroes[h.id].equipment[item.slot] === item.id
                );

                const stats: string[] = [];
                if (item.bonusHp) stats.push(`+${item.bonusHp} PV`);
                if (item.bonusAtk) stats.push(`+${item.bonusAtk} Poder`);
                if (item.bonusPa) stats.push(`+${item.bonusPa} PA`);
                if (item.bonusPm) stats.push(`+${item.bonusPm} PM`);
                if (item.bonusShield) stats.push(`+${item.bonusShield} Escudo`);
                if (item.bonusPushDmg) stats.push(`+${item.bonusPushDmg} Empuje`);

                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border transition-colors ${
                      equippedByThis
                        ? 'bg-[#e7f7ef] border-[#15803d]'
                        : 'bg-[#fffaf0]/85 border-[#3c2b1f]/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#3c2b1f]/10 flex items-center justify-center shrink-0">
                          {item.slot === 'relic' || item.slot === 'rune' ? (
                            <ElementIcon element={item.element} className="w-5 h-5" />
                          ) : (
                            <SlotIcon slot={item.slot} className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#261a12] truncate">{item.name}</div>
                          <div className="text-[11px] font-semibold text-[#75533b] tabular-nums">
                            {stats.join(' · ')}
                          </div>
                        </div>
                      </div>

                      {owned ? (
                        equippedByThis ? (
                          <button
                            onClick={() => onEquipItem(hero.id, item.slot, null)}
                            className="btn-tactile px-3 py-1.5 rounded-lg bg-[#b91c1c] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Quitar
                          </button>
                        ) : (
                          <button
                            onClick={() => onEquipItem(hero.id, item.slot, item.id)}
                            disabled={Boolean(equippedByOther)}
                            className="btn-tactile px-3 py-1.5 rounded-lg bg-[#0f766e] disabled:bg-[#9b9187] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                          >
                            {equippedByOther ? `En ${equippedByOther.name}` : 'Equipar'}
                          </button>
                        )
                      ) : item.dropOnly ? (
                        <span className="px-2.5 py-1.5 rounded-lg bg-[#e7dfd1] text-[#5e4635] border border-[#3c2b1f]/20 text-[11px] font-bold whitespace-nowrap shrink-0">
                          {item.slot === 'relic' || item.slot === 'rune' ? 'Drop de jefe' : 'Drop de dragón'}
                        </span>
                      ) : (
                        <button
                          onClick={() => onBuyRelic(item.id)}
                          disabled={progression.gold < item.cost}
                          className="btn-tactile px-3 py-1.5 rounded-lg bg-[#d97706] disabled:bg-[#9b9187] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed tabular-nums"
                        >
                          {item.cost} oro
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#5c4536] mt-1.5 leading-snug">{item.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
