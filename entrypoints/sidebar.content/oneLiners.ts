// One-liner gags: one per gag track (Confetti, the Toon-Up one, is left out).
// Stats come from the in-game gag cards, which are still marked "NOT FINAL".
// Accuracy words map to TTR's scale: Perfect 100, High 95, Medium 75, Very Low 50.

/** One-liners share the gag-index slot after the 7 regular gags (0-6). */
export const ONE_LINER_GAG_INDEX = 7;

export type OneLinerTargeting =
  | 'single'
  | 'all'
  /** The selected Cog and the Cog to its right. */
  | 'right-pair'
  /** The selected Cog takes `damage`, each neighbour takes `splashDamage`. */
  | 'adjacent'
  /** The selected Cog takes `damage`, every other Cog takes `splashDamage`. */
  | 'rest';

export type OneLiner = {
  trackId: string;
  name: string;
  /** Path under /external/static/assets/gags/. */
  image: string;
  damage: number;
  splashDamage?: number;
  accuracy: number;
  targeting: OneLinerTargeting;
  /** Lure duration in rounds. */
  rounds?: number;
  /** Extra damage the target takes from later gags this round (0.5 = 50%). */
  defenseDown?: number;
  /** Extra damage every Toon gag deals for the rest of this round. */
  damageUp?: number;
  /** Wide art is width-bound in gag buttons, so it is scaled up to match. */
  imageScale?: number;
};

const DEFAULT_ONE_LINERS: Record<string, OneLiner> = {
  trap: {
    trackId: 'trap', name: 'Portable Hole', image: 'oneliner/portable_hole.png',
    damage: 100, accuracy: 100, targeting: 'single', defenseDown: 0.5, imageScale: 1.3,
  },
  lure: {
    trackId: 'lure', name: 'Pocket Watch', image: 'oneliner/pocket_watch.png',
    damage: 0, accuracy: 95, targeting: 'single', rounds: 1, defenseDown: 0.25,
  },
  sound: {
    trackId: 'sound', name: 'Conch Shell', image: 'oneliner/conch_shell.png',
    damage: 21, accuracy: 75, targeting: 'all', damageUp: 0.2,
  },
  throw: {
    trackId: 'throw', name: 'Croissant', image: 'oneliner/croissant.png',
    damage: 45, accuracy: 75, targeting: 'right-pair',
  },
  squirt: {
    trackId: 'squirt', name: 'Giant Flower', image: 'oneliner/giant_flower.png',
    damage: 40, splashDamage: 20, accuracy: 95, targeting: 'adjacent',
  },
  drop: {
    trackId: 'drop', name: 'Elephant-in-a-Safe', image: 'oneliner/elephant_in_a_safe.png',
    damage: 70, splashDamage: 21, accuracy: 50, targeting: 'rest', imageScale: 1.35,
  },
};

/** The live stats every calculator reads; test overrides are applied onto it. */
export const ONE_LINERS: Record<string, OneLiner> = Object.fromEntries(
  Object.entries(DEFAULT_ONE_LINERS).map(([trackId, oneLiner]) => [trackId, { ...oneLiner }]),
);

// ─── Test overrides ───────────────────────────────────────────────────────────
// The stats are unreleased, so the facility calculator lets testers try other
// values. Overrides are kept in this browser only.

export type OneLinerStat = 'damage' | 'splashDamage' | 'accuracy' | 'rounds' | 'defenseDown' | 'damageUp';
export type OneLinerOverrides = Record<string, Partial<Record<OneLinerStat, number>>>;

// Key order is the panel's column order: Damage (or Lure rounds), then
// Accuracy, then the gag's extra stat.
const STAT_LABELS: Record<OneLinerStat, string> = {
  damage: 'Damage',
  rounds: 'Lure rounds',
  accuracy: 'Accuracy %',
  splashDamage: 'Splash DMG',
  defenseDown: 'Def Down %',
  damageUp: 'Damage Up %',
};
/** Stats stored as fractions but edited as whole percentages. */
export const PERCENT_STATS: readonly OneLinerStat[] = ['defenseDown', 'damageUp'];
const STORAGE_KEY = 'toonhqplus:one-liner-overrides';

export function getDefaultOneLiner(trackId: string): OneLiner | undefined {
  return DEFAULT_ONE_LINERS[trackId];
}

/** The stats a one-liner uses, in display order. Lure deals no damage. */
export function getEditableOneLinerStats(trackId: string): Array<{ stat: OneLinerStat; label: string }> {
  const oneLiner = DEFAULT_ONE_LINERS[trackId];
  if (!oneLiner) return [];
  return (Object.keys(STAT_LABELS) as OneLinerStat[])
    .filter((stat) => oneLiner[stat] !== undefined && !(stat === 'damage' && trackId === 'lure'))
    .map((stat) => ({ stat, label: STAT_LABELS[stat] }));
}

/** Reset every one-liner to its card stats, then apply `overrides`. */
export function applyOneLinerOverrides(overrides: OneLinerOverrides) {
  Object.entries(DEFAULT_ONE_LINERS).forEach(([trackId, defaults]) => {
    const values = Object.fromEntries(Object.entries(overrides[trackId] ?? {})
      .filter(([stat, value]) => stat in STAT_LABELS && defaults[stat as OneLinerStat] !== undefined && Number.isFinite(value)));
    ONE_LINERS[trackId] = { ...defaults, ...values };
  });
}

export function readStoredOneLinerOverrides(): OneLinerOverrides {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function storeOneLinerOverrides(overrides: OneLinerOverrides) {
  try {
    if (Object.values(overrides).some((stats) => Object.keys(stats).length)) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage can be blocked; the overrides still apply for this visit.
  }
}

if (typeof window !== 'undefined') applyOneLinerOverrides(readStoredOneLinerOverrides());

// ─── Gag order ────────────────────────────────────────────────────────────────
// Where one-liners act within their track, as a gag level. Unconfirmed, so
// testers can pick: before level 1, between levels 5 and 6, or after level 7.

export const ONE_LINER_ORDER_LEVELS = [0, 5.5, 8] as const;
export const DEFAULT_ONE_LINER_ORDER_LEVEL = 5.5;
// v2: the old key could hold a 0 the reader saved by mistake, so it is dropped.
const ORDER_STORAGE_KEY = 'toonhqplus:one-liner-order-v2';
const LEGACY_ORDER_STORAGE_KEY = 'toonhqplus:one-liner-order';
let oneLinerOrderLevel: number = DEFAULT_ONE_LINER_ORDER_LEVEL;

export function getOneLinerOrderLevel(): number {
  return oneLinerOrderLevel;
}

export function setOneLinerOrderLevel(level: number) {
  oneLinerOrderLevel = (ONE_LINER_ORDER_LEVELS as readonly number[]).includes(level) ? level : DEFAULT_ONE_LINER_ORDER_LEVEL;
}

export function readStoredOneLinerOrderLevel(): number {
  try {
    // Number(null) is 0, a valid level, so a missing value must be caught first.
    const raw = window.localStorage.getItem(ORDER_STORAGE_KEY);
    const stored = raw === null ? NaN : Number(raw);
    return (ONE_LINER_ORDER_LEVELS as readonly number[]).includes(stored) ? stored : DEFAULT_ONE_LINER_ORDER_LEVEL;
  } catch {
    return DEFAULT_ONE_LINER_ORDER_LEVEL;
  }
}

export function storeOneLinerOrderLevel(level: number) {
  try {
    if (level === DEFAULT_ONE_LINER_ORDER_LEVEL) window.localStorage.removeItem(ORDER_STORAGE_KEY);
    else window.localStorage.setItem(ORDER_STORAGE_KEY, String(level));
  } catch {
    // Storage can be blocked; the order still applies for this visit.
  }
}

if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem(LEGACY_ORDER_STORAGE_KEY);
  } catch {
    // Storage can be blocked; nothing to clean up then.
  }
  setOneLinerOrderLevel(readStoredOneLinerOrderLevel());
}

// ─── Lure Defense Down on Trap ────────────────────────────────────────────────
// Whether the Pocket Watch's Defense Down boosts the Trap it springs, or only
// the tracks after Lure. Unconfirmed, so testers can pick; off by default.

const LURE_BOOSTS_TRAP_STORAGE_KEY = 'toonhqplus:one-liner-lure-boosts-trap';
let lureBoostsTrap = false;

export function getLureBoostsTrap(): boolean {
  return lureBoostsTrap;
}

export function setLureBoostsTrap(enabled: boolean) {
  lureBoostsTrap = enabled;
}

export function readStoredLureBoostsTrap(): boolean {
  try {
    return window.localStorage.getItem(LURE_BOOSTS_TRAP_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function storeLureBoostsTrap(enabled: boolean) {
  try {
    if (enabled) window.localStorage.setItem(LURE_BOOSTS_TRAP_STORAGE_KEY, 'true');
    else window.localStorage.removeItem(LURE_BOOSTS_TRAP_STORAGE_KEY);
  } catch {
    // Storage can be blocked; the choice still applies for this visit.
  }
}

if (typeof window !== 'undefined') setLureBoostsTrap(readStoredLureBoostsTrap());

// One-liners are hidden from the gag picker until the tester opts in.
const SHOWN_STORAGE_KEY = 'toonhqplus:show-one-liners';

export function readStoredOneLinersShown(): boolean {
  try {
    return window.localStorage.getItem(SHOWN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function storeOneLinersShown(shown: boolean) {
  try {
    if (shown) window.localStorage.setItem(SHOWN_STORAGE_KEY, 'true');
    else window.localStorage.removeItem(SHOWN_STORAGE_KEY);
  } catch {
    // Storage can be blocked; the choice still applies for this visit.
  }
}

type GagRef = { trackId: string; gagIndex: number; variant: string } | null | undefined;
type TargetedGagRef = { trackId: string; gagIndex: number; variant: string; target: 'single' | 'all'; targetIdx?: number } | null | undefined;

export function isOneLiner(gag: GagRef): gag is NonNullable<GagRef> {
  return !!gag && gag.variant === 'oneliner';
}

export function getOneLiner(gag: GagRef): OneLiner | undefined {
  return isOneLiner(gag) ? ONE_LINERS[gag.trackId] : undefined;
}

/** True when the one-liner damages Cogs other than the one it is aimed at. */
export function hasOneLinerSplash(gag: GagRef): boolean {
  const oneLiner = getOneLiner(gag);
  return !!oneLiner && oneLiner.targeting !== 'single' && oneLiner.targeting !== 'all';
}

/** Marks Cogs already defeated. They have left the battle, so splash skips them. */
export type IsCogDead = (cogIdx: number) => boolean;
const noneDead: IsCogDead = () => false;

/**
 * Every Cog a gag lands on, with the base damage it deals there. Ordinary gags
 * deal `damage` to their target (or every Cog for group gags). Splash lands on
 * the nearest Cogs still in battle.
 */
export function getGagHits(gag: TargetedGagRef, cogCount: number, damage: number, isDead: IsCogDead = noneDead): Array<{ cogIdx: number; damage: number }> {
  if (!gag) return [];
  const all = Array.from({ length: cogCount }, (_, cogIdx) => cogIdx);
  if (gag.target === 'all') return all.map((cogIdx) => ({ cogIdx, damage }));
  const target = gag.targetIdx ?? 0;
  const oneLiner = getOneLiner(gag);
  if (!oneLiner || oneLiner.targeting === 'single' || oneLiner.targeting === 'all') return [{ cogIdx: target, damage }];
  const splash = oneLiner.splashDamage ?? damage;
  const living = all.filter((cogIdx) => cogIdx === target || !isDead(cogIdx));
  const left = living.filter((cogIdx) => cogIdx < target).at(-1);
  const right = living.find((cogIdx) => cogIdx > target);
  if (oneLiner.targeting === 'right-pair') {
    return [target, right].filter((cogIdx) => cogIdx !== undefined).map((cogIdx) => ({ cogIdx, damage }));
  }
  if (oneLiner.targeting === 'adjacent') {
    return [left, target, right]
      .filter((cogIdx) => cogIdx !== undefined)
      .map((cogIdx) => ({ cogIdx, damage: cogIdx === target ? damage : splash }));
  }
  return living.map((cogIdx) => ({ cogIdx, damage: cogIdx === target ? damage : splash }));
}

/** Whether a gag lands on `cogIdx`, including one-liner splash. */
export function gagHitsCog(gag: TargetedGagRef, cogIdx: number, cogCount = 4, isDead: IsCogDead = noneDead): boolean {
  if (!gag) return false;
  if (gag.target === 'all' || gag.targetIdx === cogIdx) return true;
  return hasOneLinerSplash(gag) && getGagHits(gag, cogCount, 0, isDead).some((hit) => hit.cogIdx === cogIdx);
}

/**
 * The target stored when the player picks `cogIdx`. Croissant always hits a
 * pair of neighbours, so picking the last Cog in battle picks it and the Cog
 * to its left.
 */
export function getPickedTarget(gag: GagRef, cogIdx: number, cogCount: number, isDead: IsCogDead = noneDead): number {
  if (getOneLiner(gag)?.targeting !== 'right-pair') return cogIdx;
  const living = Array.from({ length: cogCount }, (_, idx) => idx).filter((idx) => !isDead(idx));
  if (living.some((idx) => idx > cogIdx)) return cogIdx;
  return living.filter((idx) => idx < cogIdx).at(-1) ?? cogIdx;
}

/**
 * The gag whose accuracy a track's shared roll uses: its highest-level gag.
 * One-liners have no level, so one only sets the roll when it is more accurate.
 */
export function pickAccuracyBaseline<T extends { gagIndex: number }>(gags: T[], accuracyOf: (gag: T) => number): T {
  const regular = gags.filter((gag) => gag.gagIndex !== ONE_LINER_GAG_INDEX);
  const oneLiner = gags.find((gag) => gag.gagIndex === ONE_LINER_GAG_INDEX);
  if (!regular.length) return oneLiner ?? gags[0];
  const highest = regular.reduce((best, gag) => gag.gagIndex > best.gagIndex ? gag : best);
  return oneLiner && accuracyOf(oneLiner) > accuracyOf(highest) ? oneLiner : highest;
}

/** Inline style that applies a gag's image scale, if it has one. */
export function getGagImageStyle(gag: GagRef) {
  const scale = getOneLiner(gag)?.imageScale;
  return scale ? { transform: `scale(${scale})` } : undefined;
}

const percent = (value = 0) => `${Math.round(value * 100)}%`;

/** Effect text for the tooltip, built from the live (possibly overridden) stats. */
export function getOneLinerEffect(oneLiner: OneLiner): string | undefined {
  switch (oneLiner.trackId) {
    case 'trap':
    case 'lure': return `${percent(oneLiner.defenseDown)} Defense Down for 1 round`;
    case 'sound': return `${percent(oneLiner.damageUp)} Toon Damage Up for 1 turn`;
    case 'throw': return 'Targets 2 Cogs';
    case 'squirt': return `${oneLiner.splashDamage} damage to adjacent Cogs`;
    case 'drop': return `${oneLiner.splashDamage} damage to the rest\nCogs Dazed for 1 turn`;
  }
}

export function getOneLinerTooltip(oneLiner: OneLiner) {
  return {
    name: oneLiner.name,
    damage: oneLiner.trackId === 'lure' ? undefined : oneLiner.damage,
    accuracy: oneLiner.accuracy,
    rounds: oneLiner.rounds,
    description: getOneLinerEffect(oneLiner),
  };
}
