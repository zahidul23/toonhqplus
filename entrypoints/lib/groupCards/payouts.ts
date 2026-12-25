// What each facility pays. It varies with the Cogs' levels, close to a bell
// curve, so an average and a spread (standard deviation) describe it. Worked out
// from ToonCalc's Facility Maps.

/** The spread is null for a rough estimate, when nobody has worked out how much it varies. */
export type Payout = [average: number, spread: number | null];
export const isEstimate = (payouts: Payout[]) => payouts.some(([, spread]) => spread === null);

/**
 * A full run, then a shorter one: a Factory's short route, or a minimal run
 * elsewhere, which skips one battle.
 */
export const FACILITY_PAYOUTS = {
  scrap: [[635, 5.5], [353, 3]],
  steel: [[1627, 7.4], [871, 4]],
  coin: [[756, 25], [660, 23]],
  bullion: [[1739, 42], [1595, 39]],
  junior: [[847, 27], [740, 25]],
  senior: [[1972, 46], [1813, 43]],
  fairway: [[933, 27], [814, 25]],
  fringe: [[2192, 43], [2034, 40]],
} satisfies Record<string, [full: Payout, shorter: Payout]>;
export type FacilityId = keyof typeof FACILITY_PAYOUTS;

/** The range that 99 out of 100 runs land in. */
export const usualRange = ([average, spread]: Payout): [least: number, most: number] =>
  [Math.round(average - 2.576 * (spread ?? 0)), Math.round(average + 2.576 * (spread ?? 0))];

/** The chance that this many runs give at least `need`. */
export function chanceOf([average, spread]: Payout, need: number, runs = 1): number {
  const over = average * runs - need;
  if (spread === null) return over >= 0 ? 1 : 0;
  // Payouts move in steps of 3 or 4, hence the 2.
  const z = (over + 2) / (spread * Math.sqrt(runs));
  // A standard approximation of the bell curve's running total.
  return 1 / (1 + Math.exp(-1.5976 * z - 0.07056 * z ** 3));
}

/** A shorter run with this share of the battles it could have left out. */
export function partialPayout(id: FacilityId, share: number): Payout {
  const [[most, wide], [least, narrow]] = FACILITY_PAYOUTS[id];
  const between = (from: number, to: number) => from + (to - from) * share;
  return [Math.round(between(least, most)), Math.sqrt(between(narrow ** 2, wide ** 2))];
}
