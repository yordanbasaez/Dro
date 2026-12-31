import { EMPTY_EQUIPMENT, getRelicById } from './data';
import { HeroProgression, ProgressionState } from './types';

const STORAGE_KEY = 'drakoa_progression_v1';

const defaultHero = (): HeroProgression => ({
  level: 1,
  xp: 0,
  relicId: null,
  equipment: { ...EMPTY_EQUIPMENT },
});

export const DUO_REQUIRED_LEVEL = 14;

export const DEFAULT_PROGRESSION: ProgressionState = {
  gold: 120,
  selectedHeroId: 'rax',
  secondHeroId: null,
  heroes: {
    rax: defaultHero(),
    lira: defaultHero(),
    vex: defaultHero(),
    torin: defaultHero(),
    leonidas: defaultHero(),
    orin: defaultHero(),
    akane: defaultHero(),
    kairo: defaultHero(),
    nyx: defaultHero(),
    zephir: defaultHero(),
    morwen: defaultHero(),
    varek: defaultHero(),
  },
  ownedRelics: [],
  clearedDungeons: {},
  muted: false,
};

export function xpForNextLevel(level: number): number {
  return 80 + (level - 1) * 55;
}

export function goldCostForNextLevel(level: number): number {
  return 60 + (level - 1) * 40;
}

export function isDuoActive(progression: ProgressionState): boolean {
  const firstId = progression.selectedHeroId;
  const secondId = progression.secondHeroId;
  if (!secondId || secondId === firstId) return false;
  const firstLvl = progression.heroes[firstId]?.level ?? 1;
  const secondLvl = progression.heroes[secondId]?.level ?? 1;
  return firstLvl >= DUO_REQUIRED_LEVEL && secondLvl >= DUO_REQUIRED_LEVEL;
}

export function getActivePartyHeroIds(progression: ProgressionState): string[] {
  if (isDuoActive(progression) && progression.secondHeroId) {
    return [progression.selectedHeroId, progression.secondHeroId];
  }
  return [progression.selectedHeroId];
}

function normalizeHeroProg(raw?: Partial<HeroProgression> | null): HeroProgression {
  const base = defaultHero();
  if (!raw) return base;
  const equipment = {
    helmet: raw.equipment?.helmet ?? null,
    chest: raw.equipment?.chest ?? null,
    boots: raw.equipment?.boots ?? null,
    relic: raw.equipment?.relic ?? null,
    rune: raw.equipment?.rune ?? null,
  };
  // Migrate legacy single relicId slot cleanly to rune or relic slot
  if (raw.relicId && !equipment.relic && !equipment.rune) {
    const item = getRelicById(raw.relicId);
    if (item?.slot === 'rune') equipment.rune = item.id;
    else if (item?.slot === 'relic') equipment.relic = item.id;
  }
  const heroLevel = typeof raw.level === 'number' && raw.level >= 1 ? raw.level : 1;
  // Unequip any item whose level requirement is not yet met (item remains safely in ownedRelics)
  (['helmet', 'chest', 'boots', 'relic', 'rune'] as const).forEach((slot) => {
    const id = equipment[slot];
    if (!id) return;
    const item = getRelicById(id);
    if (item && heroLevel < (item.minLevel ?? 1)) {
      equipment[slot] = null;
    }
  });
  return {
    level: heroLevel,
    xp: typeof raw.xp === 'number' && raw.xp >= 0 ? raw.xp : 0,
    relicId: equipment.rune ?? equipment.relic ?? null,
    equipment,
  };
}

export function loadProgression(): ProgressionState {
  if (typeof window === 'undefined') return DEFAULT_PROGRESSION;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESSION;
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    const validIds = ['rax', 'lira', 'vex', 'torin', 'leonidas', 'orin', 'akane', 'kairo', 'nyx', 'zephir', 'morwen', 'varek'];
    const rawSelected = parsed.selectedHeroId === 'kael' ? 'rax' : parsed.selectedHeroId;
    return {
      gold: typeof parsed.gold === 'number' ? parsed.gold : DEFAULT_PROGRESSION.gold,
      selectedHeroId:
        typeof rawSelected === 'string' && validIds.includes(rawSelected)
          ? rawSelected
          : DEFAULT_PROGRESSION.selectedHeroId,
      secondHeroId:
        typeof parsed.secondHeroId === 'string' &&
        validIds.includes(parsed.secondHeroId) &&
        parsed.secondHeroId !== rawSelected
          ? parsed.secondHeroId
          : null,
      heroes: {
        rax: normalizeHeroProg(parsed.heroes?.rax ?? parsed.heroes?.kael),
        lira: normalizeHeroProg(parsed.heroes?.lira),
        vex: normalizeHeroProg(parsed.heroes?.vex),
        torin: normalizeHeroProg(parsed.heroes?.torin),
        leonidas: normalizeHeroProg(parsed.heroes?.leonidas),
        orin: normalizeHeroProg(parsed.heroes?.orin),
        akane: normalizeHeroProg(parsed.heroes?.akane),
        kairo: normalizeHeroProg(parsed.heroes?.kairo),
        nyx: normalizeHeroProg(parsed.heroes?.nyx),
        zephir: normalizeHeroProg(parsed.heroes?.zephir),
        morwen: normalizeHeroProg(parsed.heroes?.morwen),
        varek: normalizeHeroProg(parsed.heroes?.varek),
      },
      ownedRelics: Array.isArray(parsed.ownedRelics) ? parsed.ownedRelics : [],
      clearedDungeons: parsed.clearedDungeons ?? {},
      muted: Boolean(parsed.muted),
    };
  } catch {
    return DEFAULT_PROGRESSION;
  }
}

export function saveProgression(state: ProgressionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
