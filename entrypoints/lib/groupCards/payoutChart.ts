// The graph of what a run gives, for the group card tooltip and the one below
// that explains a reward shown elsewhere. Colors come from --dept, --card,
// --ink and --soft. Free of DOM code, so tests can load it.
import { FACILITY_PAYOUTS, partialPayout, usualRange, type FacilityId, type Payout } from './payouts.ts';

const num = (value: number) => Math.round(value).toLocaleString('en-US');

/** What the graph's left edge stands for, and its width. */
export const chartRange = ([average, spread]: Payout) => ({ from: average - 3.4 * (spread ?? 1), width: 6.8 * (spread ?? 1) });

/**
 * How often a run gives each amount. Given what is needed, the amounts that are
 * enough are in full color; otherwise the middle 99% are.
 */
export function payoutChart(payout: Payout, need?: number): string {
  const [average] = payout, spread = payout[1] ?? 1;
  const [low, high] = usualRange(payout);
  const { from, width } = chartRange(payout);
  const at = (reward: number) => (reward - from) / width * 100;
  // 30 bars, lined up so that one starts right at what is needed.
  const step = 100 / 30, first = need === undefined ? 0 : at(need) % step - step;
  const bars = Array.from({ length: 31 }, (_, i) => {
    const x = first + i * step, middle = from + (x + step / 2) / 100 * width;
    const height = 44 * Math.exp(-(((middle - average) / spread) ** 2) / 2);
    const strong = need === undefined ? middle >= low && middle <= high : middle >= need;
    return `<rect${strong ? ' class="is-strong"' : ''} data-at="${x.toFixed(2)}" x="${(x + 0.3).toFixed(2)}" y="${(44 - height).toFixed(1)}" width="2.7" height="${height.toFixed(1)}"/>`;
  }).join('');
  const mark = (reward: number, label: string, className = '') =>
    `<span${className} style="left:${Math.max(6, Math.min(94, at(reward))).toFixed(1)}%"><b>${num(reward)}</b>${label}</span>`;
  const marks = need === undefined
    ? mark(low, 'rarely less') + mark(average, 'average') + mark(high, 'rarely more')
    : mark(from, '') + mark(need, 'needed', ' class="is-need"') + mark(from + width, '');
  return `<div class="thqp-payout" data-payout="${average},${spread}"><svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`
    + (need === undefined ? '' : `<span class="thqp-payout-line" style="left:${at(need).toFixed(1)}%"></span>`)
    + `<div class="thqp-payout-marks">${marks}</div><div class="thqp-payout-reading" aria-live="polite"></div></div>`;
}

/** "62%", with a decimal near the ends, where it matters. */
export function chanceLabel(chance: number): string {
  const percent = chance * 100;
  if (percent < 0.1) return 'under 0.1%';
  if (percent > 99.9) return 'over 99.9%';
  return `${percent < 10 || percent > 90 ? Number(percent.toFixed(1)) : Math.round(percent)}%`;
}

export type PayoutDepartment = 'sell' | 'cash' | 'law' | 'boss';
export interface PayoutRun { name: string; dept: PayoutDepartment; payout: Payout }

const REWARD_NAMES: Record<PayoutDepartment, string> = { sell: 'Merits', cash: 'Cogbucks', law: 'Jury Notices', boss: 'Stock Options' };

const RUN_NAMES: Record<FacilityId, [dept: PayoutDepartment, full: string, shorter: string]> = {
  scrap: ['sell', 'Long Scrap Factory', 'Short Scrap Factory'],
  steel: ['sell', 'Long Steel Factory', 'Short Steel Factory'],
  coin: ['cash', 'Coin Mint', 'Minimal Coin Mint'],
  bullion: ['cash', 'Bullion Mint', 'Minimal Bullion Mint'],
  junior: ['law', 'Junior Wing', 'Minimal Junior Wing'],
  senior: ['law', 'Senior Wing', 'Minimal Senior Wing'],
  fairway: ['boss', 'First Fairway', 'Minimal First Fairway'],
  fringe: ['boss', 'Final Fringe', 'Minimal Final Fringe'],
};

/** A full run, a shorter one, or a short Factory with some of its 6 optional battles. */
export function payoutRun(id: FacilityId, battles: 'full' | 'shorter' | number = 'full'): PayoutRun {
  const [dept, full, shorter] = RUN_NAMES[id];
  if (typeof battles === 'number' && battles > 0 && battles < 6) {
    return { dept, name: `${shorter}, +${battles} Battle${battles === 1 ? '' : 's'}`, payout: partialPayout(id, battles / 6) };
  }
  const isFull = battles === 'full' || battles === 6;
  return { dept, name: isFull ? full : shorter, payout: FACILITY_PAYOUTS[id][isFull ? 0 : 1] };
}

/** Every run a ToonHQ group title could mean, such as "Factory" or "Short Steel Factory". */
export function runsInTitle(title: string): PayoutRun[] {
  const has = (word: string) => title.toLowerCase().includes(word);
  const ids: FacilityId[] = has('factory') ? ['scrap', 'steel'] : has('mint') ? ['coin', 'bullion']
    : has('da office') ? ['junior', 'senior'] : has('cog golf') || has('fairway') || has('fringe') ? ['fairway', 'fringe'] : [];
  const named = ids.filter(has);
  const lengths: ('full' | 'shorter')[] = !has('factory') ? [has('minimal') ? 'shorter' : 'full']
    : has('short') ? ['shorter'] : has('long') ? ['full'] : ['shorter', 'full'];
  return (named.length ? named : ids).flatMap(id => lengths.map(length => payoutRun(id, length)));
}

/** "~1,627", or "~353–1,627" for several runs. */
export function averageText(runs: PayoutRun[]): string {
  const averages = runs.map(run => run.payout[0]);
  const least = Math.min(...averages), most = Math.max(...averages);
  return `~${least === most ? num(least) : `${num(least)}–${num(most)}`}`;
}

/** One run gets a graph. Several are compared in a table, as their graphs would all look alike. */
export function renderPayoutTip(runs: PayoutRun[]): string {
  const reward = `${REWARD_NAMES[runs[0].dept]} per run`;
  if (runs.length === 1) {
    const [{ name, payout }] = runs;
    return `<h3>${name}</h3><p><b>~${num(payout[0])}</b> ${reward}</p>${payoutChart(payout)}`;
  }
  const rows = runs.map(({ name, payout }) => {
    const [low, high] = usualRange(payout);
    return `<tr><th scope="row">${name}</th><td><b>~${num(payout[0])}</b></td><td>${num(low)}–${num(high)}</td></tr>`;
  }).join('');
  return `<h3>${reward}</h3><table><thead><tr><td></td><th>Average</th><th>Most runs</th></tr></thead><tbody>${rows}</tbody></table>`;
}
