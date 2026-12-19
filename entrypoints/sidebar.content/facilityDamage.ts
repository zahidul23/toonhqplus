import { getOneLinerOrderLevel, ONE_LINER_GAG_INDEX } from './oneLiners.ts';

/** Apply the Factory Foreman's Defense Up status to gag base damage. */
export function applyDefenseUp(
  damage: number,
  hasDefenseUp: boolean,
  isDefenseUpSource: boolean,
  trackId: string,
): number {
  // Lure deals no damage. The Foreman does not grant Defense Up to itself.
  if (!hasDefenseUp || isDefenseUpSource || trackId === 'lure') return damage;
  return Math.floor(damage * 0.75);
}

/** The Cog Golf Club President gains Defense Down per defeated Cog. */
export function isClubPresident(cogId: string): boolean {
  return cogId === 'golf_fairway' || cogId === 'golf_fringe';
}

/** One gag's base damage landing on one cog during a track. */
export type TrackHit = {
  slot: number;
  gagIndex: number;
  cogIdx: number;
  damage: number;
  instaKill?: boolean;
};

export type CogKillState = {
  layer: number;
  remainingHpOnLayer: number;
  isImmune: boolean;
};

/**
 * Game order of gags within one track: lower gag level first, then by toon
 * position. Toon #1 is the rightmost laff meter, so the rightmost slot goes first.
 * One-liners act at the tester's chosen order level (5.5 by default: after
 * level 5 at index 4, before level 6 at index 5).
 */
export function compareTrackAttackOrder(
  a: { slot: number; gagIndex: number },
  b: { slot: number; gagIndex: number },
): number {
  const orderIndex = (gagIndex: number) => gagIndex === ONE_LINER_GAG_INDEX ? getOneLinerOrderLevel() - 1 : gagIndex;
  return orderIndex(a.gagIndex) - orderIndex(b.gagIndex) || b.slot - a.slot;
}

/** Damage that lands on a Cog as one hit, when its last attack (in game order) lands. */
export type TrackRun = { endAttack: number; amount: number };

/**
 * Split one Cog's base damage from a track into the hits the game lands.
 * `attackDamage[i]` is what the i-th attack in game order deals this Cog, or
 * null when that attack doesn't touch it. Consecutive attacks on the Cog land
 * together; an attack on another Cog in between starts a new hit. So one hit
 * can finish a 2.0 Cog's outer shell and the next lands on its skelecog.
 */
export function getCogTrackRuns(attackDamage: ReadonlyArray<number | null>): TrackRun[] {
  const runs: TrackRun[] = [];
  let current: TrackRun | null = null;
  attackDamage.forEach((damage, attackIdx) => {
    if (damage === null) {
      current = null;
      return;
    }
    if (!current) {
      current = { endAttack: attackIdx, amount: 0 };
      runs.push(current);
    }
    current.endAttack = attackIdx;
    current.amount += damage;
  });
  return runs;
}

/**
 * Cog layers at the moment the last gag of a track lands on `targetIdx`.
 * Only base damage from the earlier gags counts; bonuses land with the last gag.
 * The Club President's Defense Down stacks are read at this moment.
 */
export function getLayersBeforeLastHit(
  hits: readonly TrackHit[],
  targetIdx: number,
  cogs: readonly CogKillState[],
): number[] {
  const attacks = [...new Map(hits.map(hit => [hit.slot, hit])).values()].sort(compareTrackAttackOrder);
  const targetAttacks = attacks.filter(attack => hits.some(hit => hit.slot === attack.slot && hit.cogIdx === targetIdx));
  const lastAttack = targetAttacks[targetAttacks.length - 1];
  if (!lastAttack) return cogs.map(cog => cog.layer);

  const earlierSlots = new Set(attacks.slice(0, attacks.indexOf(lastAttack)).map(attack => attack.slot));
  const damage = cogs.map(() => 0);
  const instaKilled = cogs.map(() => false);
  hits.forEach(hit => {
    if (!earlierSlots.has(hit.slot)) return;
    damage[hit.cogIdx] += hit.damage;
    if (hit.instaKill) instaKilled[hit.cogIdx] = true;
  });

  return cogs.map((cog, idx) => {
    if (idx === targetIdx || cog.layer === 0 || cog.isImmune) return cog.layer;
    if (instaKilled[idx]) return 0;
    // A track can only remove one layer, so v2 outer layers never count as kills here.
    if (cog.layer === 1 && damage[idx] >= cog.remainingHpOnLayer) return 0;
    return cog.layer;
  });
}

/** Return the live Defense Down stacks applied to a facility target. */
export function getFacilityDefenseDownStacks(
  cogId: string,
  cogLayers: readonly number[],
  hasExplicitDefenseDown: boolean,
): number {
  if (isClubPresident(cogId)) return cogLayers.filter(layer => layer === 0).length;
  return hasExplicitDefenseDown ? 3 : 0;
}

type RoundGag = { trackId: string; gagIndex: number; target: 'single' | 'all'; targetIdx?: number } | null;

/** Target of the last single-target gag of `trackId` in game order, if any. */
export function getLastSingleTargetIdx(roundGags: readonly RoundGag[], trackId: string): number | undefined {
  const singles = roundGags.flatMap((gag, slot) => gag?.trackId === trackId
    && gag.target === 'single'
    && typeof gag.targetIdx === 'number'
    ? [{ slot, gagIndex: gag.gagIndex, targetIdx: gag.targetIdx }]
    : []).sort(compareTrackAttackOrder);
  return singles[singles.length - 1]?.targetIdx;
}

/**
 * Whether a Drop gag misses `cogIdx`. Drop always misses a lured Cog. A group
 * Drop SOS hits only if the last single-target Drop in game order hits, and
 * with the SOS in play that Drop misses only when its target is lured. Gags
 * cannot miss a remote-controlled Cog.
 */
export function dropMissesCog(
  gag: { target: 'single' | 'all' },
  cogIdx: number,
  roundGags: readonly RoundGag[],
  luredCogs: readonly boolean[],
  remoteCogs: readonly boolean[],
): boolean {
  if (luredCogs[cogIdx]) return true;
  if (gag.target !== 'all' || remoteCogs[cogIdx]) return false;
  const lastDropTarget = getLastSingleTargetIdx(roundGags, 'drop');
  return lastDropTarget !== undefined && !!luredCogs[lastDropTarget];
}
