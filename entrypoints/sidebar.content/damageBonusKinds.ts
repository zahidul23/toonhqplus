// Bonus damage kinds in the damage breakdowns, in display order, with their colors.
export const DAMAGE_BONUS_KINDS = [
  { id: 'same', label: 'Same-gag', color: '#fde047' },
  { id: 'defense', label: 'Defense Down', color: '#ea580c' },
  { id: 'knockback', label: 'Knockback', color: '#fb923c' },
  { id: 'bull', label: 'Bull Market', color: '#fbbf24' },
  { id: 'damageUp', label: 'Damage Up', color: '#f472b6' },
] as const;

export function getDamageBonusKind(label: string) {
  if (label.startsWith('Same-gag')) return DAMAGE_BONUS_KINDS[0];
  if (label.startsWith('Knockback')) return DAMAGE_BONUS_KINDS[2];
  if (label.startsWith('Bull Market')) return DAMAGE_BONUS_KINDS[3];
  if (label.startsWith('Damage Up')) return DAMAGE_BONUS_KINDS[4];
  return DAMAGE_BONUS_KINDS[1];
}
