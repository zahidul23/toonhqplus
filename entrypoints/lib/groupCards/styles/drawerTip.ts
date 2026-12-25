// The Drawer style's promotion wording and tooltip. The tooltip is a bigger version of the card, with the
// department's other runs in the tray.
import { esc } from '../html.ts';
import { bossName, chanceText, departmentRuns, runsNeeded } from '../model.ts';
import { isEstimate, usualRange, type Payout } from '../payouts.ts';
import type { GroupCardContext, GroupCardModel, PromotionProgress } from '../types.ts';

const num = (value: number) => Math.round(value).toLocaleString('en-US');
const range = (least: number, most: number) => least === most ? num(least) : `${num(least)}–${num(most)}`;

/** The range gets too wide to be useful when the group doesn't say which facility it is. */
export const runsText = ({ fewest, most }: PromotionProgress['runs']) =>
  fewest === most ? `${fewest}` : most - fewest > 2 ? `${fewest}+` : `${fewest}–${most}`;

/** The average run, or the smallest one if the group doesn't say which facility it is. The tooltip has the full range. */
const typicalReward = (p: PromotionProgress) => Math.min(...p.payouts.map(([average]) => average));

/** For the card: big text, small text. */
export function runsLeft(p: PromotionProgress): [string, string] {
  if (p.state === 'full') return ['Ready', 'for promotion'];
  if (p.state === 'yes') return ['Last run!', 'this is enough'];
  const sure = p.runs.fewest === p.runs.most && !isEstimate(p.payouts);
  if (sure || p.payouts.length > 1) return [runsText(p.runs), p.runs.most === 1 ? 'run to go' : 'runs to go'];
  const runs = Math.ceil(p.need / typicalReward(p));
  return [`~${runs}`, runs === 1 ? 'run to go' : 'runs to go'];
}

export function amount(p: PromotionProgress): [string, string] {
  if (p.state === 'full') return ['Ready', 'for promotion'];
  const typical = typicalReward(p).toLocaleString('en-US');
  return [p.payouts.length > 1 ? `${typical}+` : `~${typical}`,
    p.state === 'yes' ? 'enough!' : p.state === 'no' ? `${p.need.toLocaleString('en-US')} to go`
      : p.chance[0] === p.chance[1] ? `${chanceText(p.chance[0])} chance` : 'may be enough'];
}

/** What you have, then one piece for each run until the promotion. */
function runBar(p: PromotionProgress): string {
  const run = (p.least + p.most) / 2 / p.target * 100;
  const pieces = [`<i class="is-have" style="width:${p.have.toFixed(1)}%"></i>`];
  for (let from = p.have, n = 1; from < 99.9 && n <= 40; from += run, n++) {
    const width = Math.min(run, 100 - from);
    pieces.push(`<i class="${n === 1 ? 'is-next' : 'is-later'}" style="width:${width.toFixed(1)}%">${width >= 5 ? n : ''}</i>`);
  }
  return `<div class="tcl-tip-bar">${pieces.join('')}</div>`;
}

/**
 * How often this run gives each amount. When it might be the last run, the
 * amounts that are enough are in full color; otherwise the middle 99% are.
 */
function payoutChart(payout: Payout, need: number, mightBeEnough: boolean): string {
  const [average] = payout, spread = payout[1] ?? 1;
  const [low, high] = usualRange(payout);
  const from = average - 3.4 * spread, width = 6.8 * spread;
  const at = (reward: number) => (reward - from) / width * 100;
  // 30 bars, lined up so that one starts right at what is needed.
  const step = 100 / 30, first = mightBeEnough ? at(need) % step - step : 0;
  const bars = Array.from({ length: 31 }, (_, i) => {
    const x = first + i * step, middle = from + (x + step / 2) / 100 * width;
    const height = 44 * Math.exp(-(((middle - average) / spread) ** 2) / 2);
    const strong = mightBeEnough ? middle >= need : middle >= low && middle <= high;
    return `<rect${strong ? ' class="is-strong"' : ''} x="${(x + 0.3).toFixed(2)}" y="${(44 - height).toFixed(1)}" width="2.7" height="${height.toFixed(1)}"/>`;
  }).join('');
  const mark = (label: string, reward: number) => `<span style="left:${at(reward).toFixed(1)}%"><b>${num(reward)}</b>${label}</span>`;
  const line = at(need);
  return `<div class="tcl-tip-chart"><svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>${mightBeEnough
    ? `<span class="tcl-tip-line" style="left:${line.toFixed(1)}%"></span>`
      + `<div class="tcl-tip-axis"><span>${num(from)}</span><span class="is-need" style="left:${Math.max(24, Math.min(76, line)).toFixed(1)}%">${num(need)} needed</span><span>${num(from + width)}</span></div>`
    : `<div class="tcl-tip-marks">${mark('0.5% get less', low)}${mark('average', average)}${mark('0.5% get more', high)}</div>`}</div>`;
}

export function promotionTip({ dept, kind, promotion: p }: GroupCardModel, { config, colors }: Pick<GroupCardContext, 'config' | 'colors'>): string {
  if (!dept || !p) return '';
  const ready = p.state === 'full';
  const about = isEstimate(p.payouts) ? '~' : '';
  const title = ready ? 'Ready for promotion' : p.state === 'yes' ? 'Last run!' : `${about}${runsText(p.runs)} run${p.runs.most === 1 ? '' : 's'} to promotion`;
  const row = (name: string, value: string) => `<div class="tcl-tip-row"><span>${name}</span><b>${value}</b></div>`;

  let details = '';
  if (ready) details = `<p>Beat the ${bossName(dept)} to be promoted.</p>`;
  else {
    // A group that leaves something out has several payouts, so there is no one chart to draw.
    const only = p.payouts.length === 1 && p.payouts[0][1] ? p.payouts[0] : null;
    details = row(only ? '99% of runs give' : 'This run', about ? `~${num(p.least)}` : `+${range(p.least, p.most)}`);
    if (p.state === 'maybe' && only) details += row('Chance it’s enough', chanceText(p.chance[0]));
    else {
      details += row('Left after this run', p.state === 'yes' ? 'None' : about && p.need <= p.least ? 'Probably none' : about + range(Math.max(0, p.need - p.most), Math.max(0, p.need - p.least)));
      if (p.note) details += `<p>${esc(p.note)}</p>`;
    }
    if (only) details += payoutChart(only, p.need, p.state === 'maybe');
  }
  const others = ready ? '' : `<div class="tcl-tip-tray"><div class="tcl-tip-run is-head"><span>Run</span><span>Usually gives</span><span>Runs</span></div>${
    departmentRuns(dept).map(run => {
      const here = run.kind === kind && run.payouts.some(([average]) => p.payouts.some(payout => payout[0] === average));
      const needed = runsNeeded(p.need, run.payouts);
      const rough = isEstimate(run.payouts) ? '~' : '';
      return `<div class="tcl-tip-run${here ? ' is-here' : ''}"><span>${run.title}</span><span>${rough}${range(run.least, run.most)}</span><b>${rough}${range(needed.fewest, needed.most)}</b></div>`;
    }).join('')}</div>`;

  return `<div class="tcl-tip" data-thqp-dept="${dept}" data-thqp-colors="${colors}"><div class="tcl-tip-face">`
    + `<div class="tcl-tip-top"><img src="${esc(config.assets)}images/cog-emblems/${dept}.webp" alt=""><div><h3>${title}</h3><span>${esc(p.suit)}</span><span>${esc(p.toon)}</span></div></div>`
    + `${runBar(p)}<div class="tcl-tip-ends"><span><b>${num(p.current)}</b> ${p.points}</span><span>${num(p.target)}</span></div>${details}</div>${others}</div>`;
}
