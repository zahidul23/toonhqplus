import { getLureBoostsTrap, getOneLiner } from './oneLiners.ts';

const TRACK_IDS = ['trap', 'lure', 'sound', 'throw', 'squirt', 'drop'] as const;
type TrackId = (typeof TRACK_IDS)[number];
export type FieldOfficeDefense = 0 | 10 | 15 | 20 | 25;
export type GagDamageSelection = { trackId: TrackId | 'toonsHit'; damage: number; gagIndex?: number; variant?: string };
export type GagDamageEffect = { trackId: TrackId; label: 'Defense Down' | 'Damage Up'; amount: number };

/** Market Research reduces each gag before combo and knockback bonuses. */
export function getDamageAfterDefense(gag: GagDamageSelection, defense: FieldOfficeDefense) {
  if (gag.trackId === 'lure' || gag.trackId === 'toonsHit') return gag.damage;
  return Math.floor(gag.damage * (1 - defense / 100));
}

function comboBonus(damage: number, count: number) {
  return count >= 2 ? Math.ceil(damage * 0.2) : 0;
}

const oneLinerOf = (gag: GagDamageSelection) => getOneLiner({ trackId: gag.trackId, gagIndex: gag.gagIndex ?? 0, variant: gag.variant ?? 'base' });

export function calculateGagDamage(gags: Array<GagDamageSelection | null>, preLured: boolean, remote = 0, defense: FieldOfficeDefense = 0) {
  let base = 0;
  let knockback = 0;
  const bonuses: Array<{ trackId: TrackId; amount: number }> = [];
  const effects: GagDamageEffect[] = [];
  let lured = preLured;
  const hasSelectedLure = gags.some((gag) => gag?.trackId === 'lure');
  const selectedTrapCount = gags.filter((gag) => gag?.trackId === 'trap').length;
  // One-liner Defense Down and Toon Damage Up boost the tracks after them this
  // round. Damage Up also boosts the Sound gags used alongside the Conch Shell.
  let defenseDown = 0;
  let damageUp = 0;
  let trapDamage = 0;

  for (const trackId of TRACK_IDS) {
    const trackGags = gags.filter((gag): gag is GagDamageSelection => gag?.trackId === trackId);
    if (!trackGags.length) continue;

    if (trackId === 'trap') {
      if (hasSelectedLure) {
        const trap = trackGags.reduce((strongest, gag) => getDamageAfterDefense(gag, defense) > getDamageAfterDefense(strongest, defense) ? gag : strongest);
        trapDamage = getDamageAfterDefense(trap, defense);
        base += trapDamage;
        defenseDown += oneLinerOf(trap)?.defenseDown ?? 0;
      }
      continue;
    }

    if (trackId === 'lure') {
      // A successful Lure immediately springs a Trap selected in the same
      // combo. Once the Trap hits, the Cog is no longer lured, so a later
      // Drop can hit normally.
      lured = selectedTrapCount === 0;
      const lureDefenseDown = Math.max(0, ...trackGags.map((gag) => oneLinerOf(gag)?.defenseDown ?? 0));
      if (getLureBoostsTrap() && trapDamage > 0 && lureDefenseDown > 0) {
        effects.push({ trackId: 'trap', label: 'Defense Down', amount: Math.ceil(trapDamage * lureDefenseDown) });
      }
      defenseDown += lureDefenseDown;
      continue;
    }

    const baseDamage = trackGags.reduce((sum, gag) => sum + getDamageAfterDefense(gag, defense), 0);
    const bonus = comboBonus(baseDamage, trackGags.length);
    const addEffects = () => {
      if (defenseDown > 0) effects.push({ trackId, label: 'Defense Down', amount: Math.ceil(baseDamage * defenseDown) });
      if (damageUp > 0) effects.push({ trackId, label: 'Damage Up', amount: Math.ceil(baseDamage * damageUp) });
    };

    if (trackId === 'sound') {
      damageUp = Math.max(damageUp, ...trackGags.map((gag) => oneLinerOf(gag)?.damageUp ?? 0));
      base += baseDamage;
      if (bonus) bonuses.push({ trackId, amount: bonus });
      addEffects();
      lured = false;
    } else if (trackId === 'throw' || trackId === 'squirt') {
      const trackKnockback = lured ? Math.ceil(baseDamage * 0.5) : 0;
      base += baseDamage;
      knockback += trackKnockback;
      if (bonus) bonuses.push({ trackId, amount: bonus });
      addEffects();
      lured = false;
    } else if (trackId === 'drop' && !lured) {
      base += baseDamage;
      if (bonus) bonuses.push({ trackId, amount: bonus });
      addEffects();
    }
  }

  const bonus = bonuses.reduce((sum, entry) => sum + entry.amount, 0);
  const effect = effects.reduce((sum, entry) => sum + entry.amount, 0);
  return { total: base + knockback + bonus + effect + remote, base, knockback, bonuses, effects, remote };
}
