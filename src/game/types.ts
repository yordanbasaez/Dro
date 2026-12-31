export type ElementType = 'fire' | 'water' | 'earth' | 'air';

export type HeroArchetype = 'rogue' | 'portal_mage' | 'gunslinger' | 'bot' | 'beastmaster' | 'beast_hound' | 'spartan' | 'elemental_mage' | 'ninja_assassin' | 'shadow_clone' | 'blood_dancer' | 'reaction_mage' | 'wind_monk' | 'colt_coffin' | 'spore_necromancer' | 'spore_mushroom' | 'spore_living_shroom' | 'giant_mushroom' | 'cursed_kamikaze_shroom' | 'tide_crossbow' | 'monster_shark' | 'kraken_tentacle' | 'war_ship';

export type DragonVariant =
  | 'fire_drake'
  | 'fire_boss'
  | 'water_drake'
  | 'water_boss'
  | 'earth_drake'
  | 'earth_boss'
  | 'air_drake'
  | 'air_boss'
  | 'griffin_blue'
  | 'griffin_red'
  | 'griffin_green'
  | 'griffin_sky'
  | 'griffin_gold_boss'
  | 'unicorn_crystal'
  | 'unicorn_lunar'
  | 'unicorn_solar'
  | 'unicorn_boss'
  | 'thestral_boss'
  | 'cabbage_frog'
  | 'crystal_lynx'
  | 'unicorn_pig'
  | 'unicorn_bunny'
  | 'mystic_elk'
  | 'white_tiger'
  | 'shadow_steed'
  | 'shadow_hound'
  | 'shadow_raven'
  | 'shadow_drake'
  | 'shadow_boss'
  | 'light_gold_dragon'
  | 'light_unicorn'
  | 'light_elemental_dragon'
  | 'light_lettuce_toad'
  | 'light_seraph_boss'
  | 'light_deity_boss';

export type BiomeType = 'ember' | 'tide' | 'amber' | 'storm';

export type GameScreen = 'title' | 'world' | 'battle';

export type BattlePhase =
  | 'prep'
  | 'player_turn'
  | 'animating'
  | 'enemy_turn'
  | 'stage_clear'
  | 'victory'
  | 'defeat';

export type StatusType = 'vulnerable' | 'burn' | 'root' | 'frost' | 'fury' | 'pa_loss' | 'griffin_buff' | 'invulnerable' | 'pm_burn' | 'bleed_mark' | 'elem_mark' | 'poison' | 'shark_mark';

export interface StatusEffect {
  type: StatusType;
  turns: number;
  value: number;
  percentCurrentHp?: number;
  pendingTurn?: boolean;
  element?: ElementType;
  sourceId?: string;
}

export interface GridPos {
  x: number;
  y: number;
}

export interface Portal {
  id: string;
  order: number;
  pos: GridPos;
  ownerId: string;
}

export interface Bomb {
  id: string;
  pos: GridPos;
  element: ElementType;
  ownerId: string;
  createdAt: number;
  charge: number;
  hp: number;
  maxHp: number;
  bonusDmgPct?: number;
}

export interface SpartanWall {
  id: string;
  pos: GridPos;
  ownerId: string;
  element: ElementType;
}

export interface SmokeZone {
  center: GridPos;
  tiles: GridPos[];
  turnsLeft: number;
  ownerId: string;
}

export interface ShurikenMark {
  kind: 'enemy' | 'smoke';
  targetUnitId?: string;
  pos: GridPos;
  turnsLeft: number;
  ownerId: string;
  persistsSmoke?: boolean;
  throwDir: GridPos;
}

export interface GlyphTile {
  pos: GridPos;
  element: ElementType;
  damage: number;
  isDiagonal: boolean;
  bombIds: [string, string];
}

export interface GlyphLink {
  from: Bomb;
  to: Bomb;
  element: ElementType;
  isDiagonal: boolean;
  tiles: GridPos[];
}

export type SpellTargetMode = 'enemy' | 'empty' | 'any' | 'self' | 'unit';
export type SpellAoeType = 'single' | 'diamond1' | 'diamond2' | 'diamond3' | 'diamond4' | 'cross1' | 'cross3';

export interface Spell {
  id: string;
  name: string;
  element: ElementType;
  paCost: number;
  minRange: number;
  maxRange: number;
  linear?: boolean;
  requiresLos: boolean;
  targetMode: SpellTargetMode;
  aoe: SpellAoeType;
  cooldown?: number;
  baseDamage?: number;
  fixedDamage?: number;
  bonusPerLastTurnPm?: number;
  baseHeal?: number;
  shieldGain?: number;
  shieldSelfPercent?: number;
  healSelfPercent?: number;
  selfKnockback?: number;
  lifestealRatio?: number;
  selfDamagePercent?: number;
  pushDistance?: number;
  pullDistance?: number;
  swap?: boolean;
  swapWithBomb?: boolean;
  teleport?: boolean;
  portalAction?: boolean;
  bombAction?: boolean;
  bombElement?: ElementType;
  detonateAction?: boolean;
  summonBotAction?: boolean;
  summonBeastAction?: boolean;
  buffBeastAction?: boolean;
  fuseBeastAction?: boolean;
  beastLeapAction?: boolean;
  summonCloneAction?: boolean;
  cloneCopyAction?: boolean;
  cloneSwapAction?: boolean;
  appliesBleedMark?: boolean;
  smokeBombAction?: boolean;
  shurikenFlipAction?: boolean;
  shurikenRecastAction?: boolean;
  spawnWallBehind?: boolean;
  wavePush?: boolean;
  greatWallLine?: boolean;
  spartanBonusLeap?: boolean;
  shieldOnCollision?: boolean;
  shieldPercentOnHit?: boolean;
  botPush?: number;
  botPull?: number;
  botExplodeAction?: boolean;
  botStabilizeAction?: boolean;
  eagleEyeBuff?: number;
  pullToCenter?: boolean;
  pushFromCenter?: boolean;
  distanceBonus?: boolean;
  timingShot?: boolean;
  missingHpBonus?: boolean;
  sweetSpot50HpBonus?: boolean;
  targetCurrentHpDmgPct?: number;
  gainsStylePoint?: boolean;
  followPush?: boolean;
  styleDmgPctPerPoint?: number;
  styleRangePerPoint?: number;
  stylePushPerPoint?: number;
  styleSelfDmgReductionPct?: number;
  spinWhirlwind?: boolean;
  appliesElementStatus?: ElementType;
  detonateReactionAction?: boolean;
  katonSmokeAction?: boolean;
  windBounceAction?: boolean;
  windWallJumpAction?: boolean;
  windBounceDashStrike?: boolean;
  windDistanceScalePct?: number;
  coltReloadAction?: boolean;
  coltShotgunBlast?: boolean;
  coltCannonBounce?: boolean;
  coltRicochetSpell?: boolean;
  coltToggleModeAction?: boolean;
  coltSummonCoffinAction?: boolean;
  sporePlantMushroom?: boolean;
  sporeContagion?: boolean;
  sporeSoulHarvest?: boolean;
  sporeRainAction?: boolean;
  sporeDetonateMushrooms?: boolean;
  sporeBoneArmor?: boolean;
  sporeEpidemicAction?: boolean;
  sporeBrambleBonus?: boolean;
  sporeTransformAction?: boolean;
  mushroomBurstAction?: boolean;
  mushroomDevourAction?: boolean;
  mushroomReplantRainAction?: boolean;
  sporeSummonLivingAction?: boolean;
  sporeSummonGiantAction?: boolean;
  giantReviveLastDeadAction?: boolean;
  giantVitalSacrificeAction?: boolean;
  sporeInfestZoneAction?: boolean;
  cursedKamikazeHitAction?: boolean;
  tidePlaceBuoy?: boolean;
  tideSummonShark?: boolean;
  tidePlaceAnchor?: boolean;
  tideBeamShot?: boolean;
  tidePrismLineShot?: boolean;
  tideGrappleUnit?: boolean;
  tideCrossBurst?: boolean;
  tideBrassArmor?: boolean;
  tideChainStrike?: boolean;
  tideHookDash?: boolean;
  tideDetonateBeams?: boolean;
  tideTyphoon?: boolean;
  tideSummonTentacle?: boolean;
  tideSummonShip?: boolean;
  tentacleInkBlast?: boolean;
  tentacleWhip?: boolean;
  shipPull6?: boolean;
  shipCannonShot?: boolean;
  shipGiantSelfDestruct?: boolean;
  sharkTrackMark?: boolean;
  sharkUnderwaterRush?: boolean;
  sharkBite?: boolean;
  infiniteScalePct?: number;
  maxCastsPerTurn?: number;
  maxCastsPerTarget?: number;
  statusChance?: number;
  applyStatus?: StatusEffect;
  canUsePortal?: boolean;
  description: string;
  shortTag: string;
}

export interface HeroDefinition {
  id: string;
  archetype: HeroArchetype;
  name: string;
  title: string;
  role: string;
  passiveName: string;
  passiveDesc: string;
  portrait: string;
  accent: string;
  baseHp: number;
  hpPerLevel: number;
  baseAtk: number;
  atkPerLevel: number;
  basePa: number;
  basePm: number;
  spells: Spell[];
}

export type EquipmentSlot = 'helmet' | 'chest' | 'boots' | 'relic' | 'rune';

export interface Relic {
  id: string;
  name: string;
  slot: EquipmentSlot;
  element: ElementType | 'neutral';
  rarity: 'común' | 'raro' | 'runa';
  description: string;
  bonusHp: number;
  bonusAtk: number;
  bonusPa: number;
  bonusPm: number;
  bonusShield: number;
  bonusPushDmg?: number;
  cost: number;
  dropOnly?: boolean;
  minLevel?: number;
  maxLevel?: number;
  theme?: 'dragon' | 'griffin' | 'unicorn' | 'darkness' | 'light';
  setId?: string;
}

export interface EquipmentSetTier {
  pieces: number;
  bonusHp: number;
  bonusAtk: number;
  bonusPa: number;
  bonusPm: number;
  bonusShield: number;
  bonusPushDmg: number;
}

export interface EquipmentSetDefinition {
  id: string;
  name: string;
  theme: 'thestral' | 'unicorn';
  totalPieces: number;
  tiers: EquipmentSetTier[];
}

export type HeroEquipment = Record<EquipmentSlot, string | null>;

export interface HeroProgression {
  level: number;
  xp: number;
  relicId: string | null;
  equipment: HeroEquipment;
}

export interface ProgressionState {
  gold: number;
  selectedHeroId: string;
  secondHeroId?: string | null;
  heroes: Record<string, HeroProgression>;
  ownedRelics: string[];
  clearedDungeons: Record<string, number>; // dungeonId -> clear count
  muted: boolean;
}

export interface Unit {
  id: string;
  name: string;
  title: string;
  team: 'player' | 'enemy';
  archetype?: HeroArchetype;
  dragonVariant?: DragonVariant;
  isLightMode?: boolean;
  lightHeroArchetype?: HeroArchetype;
  isBoss?: boolean;
  isSummon?: boolean;
  ownerId?: string;
  element: ElementType;
  pos: GridPos;
  facing: 'left' | 'right';
  hp: number;
  maxHp: number;
  shield: number;
  pa: number;
  maxPa: number;
  pm: number;
  maxPm: number;
  atk: number;
  level: number;
  portrait?: string;
  statuses: StatusEffect[];
  cooldowns: Record<string, number>;
  alive: boolean;
  hitFlash?: number;
  attackAnim?: number;
  hopAnim?: number;
  portalAnim?: 'vanish' | 'emerge' | 'dash' | 'spin' | 'kairo_leap' | 'kairo_martelo' | 'kairo_flare' | 'kairo_rodado' | 'cabbage_roll';
  beastFormTurns?: number;
  beastBuffPa?: number;
  beastBuffPm?: number;
  beastBuffTurns?: number;
  bonusLeapCharges?: number;
  pushDmg?: number;
  spellStacks?: Record<string, number>;
  eagleEyeTurns?: number;
  castsThisTurn?: number;
  spellCastsThisTurn?: Record<string, number>;
  hitsByTarget?: Record<string, number>;
  lastElementCast?: ElementType;
  elementalAuras?: ElementType[];
  pmSpentThisTurn?: number;
  pmSpentLastTurn?: number;
  equipBonusAtk?: number;
  airborne?: boolean;
  lastSpellId?: string;
  isShadowClone?: boolean;
  cloneTurnsLeft?: number;
  stylePoints?: number;
  reactionCombos?: number;
  unicornPhaseIndex?: number;
  unicornGoldMode?: boolean;
  bunnyBeastMode?: boolean;
  elkChargeBonus?: number;
  invisibleTurns?: number;
  invisibleLastPos?: GridPos;
  thestralSplitDone?: boolean;
  isThestralIllusion?: boolean;
  thestralOwnerId?: string;
  thestralIllusionHits?: number;
  windDistance?: number;
  windPmGainedThisTurn?: number;
  shotgunAmmo?: number;
  shotgunUnlocked?: boolean;
  coltMode?: 'diablo' | 'halcon';
  isColtCoffin?: boolean;
  isSporeMushroom?: boolean;
  isGiantMushroom?: boolean;
  isRevivedUnit?: boolean;
  revivedSourceHeroId?: string;
  sporeFormTurns?: number;
  fungalGrowth?: number;
}

export interface PrepFormation {
  id: number;
  key: string;
  label: string;
  shortLabel: string;
  anchor: GridPos;
  heroSpawns: GridPos[];
  enemySpawns: GridPos[];
  heroFacing: 'left' | 'right';
  enemyFacing: 'left' | 'right';
}

export interface ObstacleLayout {
  id: string;
  code: 'A' | 'B' | 'C';
  label: string;
  shortLabel: string;
  obstacles: GridPos[];
}

export interface StageDefinition {
  name: string;
  subtitle: string;
  obstacles: GridPos[];
  playerSpawns: GridPos[];
  enemies: Array<{
    variant: DragonVariant;
    name: string;
    title: string;
    element: ElementType;
    isBoss?: boolean;
    hp: number;
    atk: number;
    pm: number;
    pos: GridPos;
    portrait?: string;
    isLightMode?: boolean;
    lightHeroArchetype?: HeroArchetype;
  }>;
}

export interface DungeonDefinition {
  id: string;
  name: string;
  biome: BiomeType;
  element: ElementType;
  recommendedLevel: number;
  bossName: string;
  bossPortrait?: string;
  description: string;
  goldReward: number;
  xpReward: number;
  relicDropId: string | null;
  stages: StageDefinition[];
}

export interface FloatingPopup {
  id: string;
  pos: GridPos;
  text: string;
  kind: 'damage' | 'crit' | 'heal' | 'shield' | 'portal' | 'status' | 'collision';
}

export type VfxKind =
  | 'slash'
  | 'beam'
  | 'lightning'
  | 'storm'
  | 'arrow'
  | 'bullet'
  | 'portal_burst'
  | 'explosion'
  | 'quake'
  | 'frost'
  | 'wind'
  | 'heal'
  | 'shield'
  | 'breath'
  | 'hawk_eye'
  | 'bullet_rain'
  | 'powder_cross'
  | 'spartan_guard'
  | 'spartan_spear_drag'
  | 'spartan_wall_slam'
  | 'spartan_fire_charge'
  | 'spartan_thrust'
  | 'spartan_leap_crack'
  | 'rogue_burrow_swap'
  | 'rogue_giant_kick'
  | 'rogue_detonator'
  | 'comic_kboom'
  | 'beast_triple_claw'
  | 'beast_fang_strike'
  | 'beast_wolf_aura'
  | 'beast_fusion_bond'
  | 'beast_big_bite'
  | 'beast_roar_leap'
  | 'portal_dash_trail'
  | 'portal_vanish_down'
  | 'portal_emerge'
  | 'ofuscacion_kamehameha'
  | 'dimensional_tornado'
  | 'elem_fireball'
  | 'elem_ice_lance'
  | 'elem_rock_pillar'
  | 'elem_cyclone'
  | 'elem_convergence'
  | 'griffin_peck'
  | 'griffin_claw'
  | 'griffin_feather_leap'
  | 'griffin_sky_buff'
  | 'griffin_fire_wings'
  | 'griffin_red_fury'
  | 'molino_whirlwind'
  | 'meia_lua_kick'
  | 'martelo_kick'
  | 'flare_combo'
  | 'queixada_kick'
  | 'rodado_kick'
  | 'reaction_acid'
  | 'reaction_geyser'
  | 'reaction_glacial'
  | 'reaction_magma'
  | 'reaction_storm'
  | 'reaction_inferno'
  | 'reaction_sandstorm'
  | 'nyx_great_wall'
  | 'cabbage_roll'
  | 'bleed_dagger_burst'
  | 'poison_dart'
  | 'katon_explosion'
  | 'wind_bounce_trail'
  | 'colt_shotgun_blast'
  | 'colt_cannon_bounce'
  | 'coffin_chain_transfer'
  | 'spore_contagion'
  | 'spore_cloud'
  | 'kunai_rain'
  | 'poison_needle'
  | 'crimson_thrust'
  | 'spear_rain'
  | 'bone_trap'
  | 'wolf_howl'
  | 'fang_bite'
  | 'bronze_javelin'
  | 'spartan_war_cry'
  | 'shield_shatter'
  | 'magnet_pull'
  | 'shrapnel_burst'
  | 'hourglass_time'
  | 'astral_rift'
  | 'blizzard_storm'
  | 'solar_flare'
  | 'seismic_spikes'
  | 'wind_cyclone_slash'
  | 'kick_arc'
  | 'aura_shield_dome'
  | 'cannon_rain'
  | 'spore_rain'
  | 'harpoon_shot'
  | 'buoy_deploy'
  | 'anchor_drop'
  | 'abyss_torrent'
  | 'shark_fin_rush'
  | 'shark_ambush_drop'
  | 'shark_bite'
  | 'typhoon_vortex'
  | 'ink_blast'
  | 'giant_cannon_blast';

export interface ActiveVfx {
  id: string;
  kind: VfxKind;
  element: ElementType;
  from: GridPos;
  to: GridPos;
  via?: GridPos[];
}

export interface InfestedZone {
  id: string;
  ownerId: string;
  center: GridPos;
  tiles: GridPos[];
  turnsLeft: number;
  poisonValue: number;
  tickDamage: number;
}

export interface TideMarker {
  id: string;
  ownerId: string;
  kind: 'buoy' | 'anchor';
  pos: GridPos;
  radius?: number;
}

export interface CombatLogEntry {
  id: string;
  text: string;
  element?: ElementType;
  tone: 'neutral' | 'player' | 'enemy' | 'portal' | 'reward';
}

export interface PortalRedirectResult {
  usedPortal: boolean;
  entryPortal: Portal | null;
  exitPortal: Portal | null;
  chain: Portal[];
  targetPos: GridPos;
  damageMultiplier: number;
  hops: number;
}

export type TimingZone = 'miss' | 'red' | 'green' | 'yellow';

export interface TimingShotState {
  casterId: string;
  spell: Spell;
  targetPos: GridPos;
  locked: boolean;
  lockedValue: number | null;
  lockedZone: TimingZone | null;
}
