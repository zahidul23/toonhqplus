// The Drawer style's promotion wording and tooltip. The tooltip looks like the card, with a section each
// for the promotion, this run and all of the department's runs.
import { esc } from '../html.ts';
import { bossName, chanceText, departmentRuns, runsNeeded } from '../model.ts';
import { payoutChart } from '../payoutChart.ts';
import { isEstimate } from '../payouts.ts';
import type { GroupCardContext, GroupCardModel, PromotionProgress } from '../types.ts';

const num = (value: number) => Math.round(value).toLocaleString('en-US');
const range = (least: number, most: number) => least === most ? num(least) : `${num(least)}–${num(most)}`;

/** The range gets too wide to be useful when the group doesn't say which facility it is. */
export const runsText = ({ fewest, most }: PromotionProgress['runs']) =>
  fewest === most ? `${fewest}` : most - fewest > 2 ? `${fewest}+` : `${fewest}–${most}`;

/** The average run, or the smallest one if the group doesn't say which facility it is. The tooltip has the full range. */
const typicalReward = (p: PromotionProgress) => Math.min(...p.payouts.map(([average]) => average));

/** What the promotion still needs. */
export const pointsLeft = (p: PromotionProgress) => p.state === 'full' ? 'for promotion' : `${num(p.need)} to go`;

/** For the card, above what is left. */
export function runsLeft(p: PromotionProgress): string {
  if (p.state === 'full') return 'Ready';
  if (p.state === 'yes') return 'Last run!';
  const sure = p.runs.fewest === p.runs.most && !isEstimate(p.payouts);
  if (sure || p.payouts.length > 1) return `${runsText(p.runs)} run${p.runs.most === 1 ? '' : 's'}`;
  const runs = Math.ceil(p.need / typicalReward(p));
  return `~${runs} run${runs === 1 ? '' : 's'}`;
}

export function amount(p: PromotionProgress): string {
  if (p.state === 'full') return 'Ready';
  return p.payouts.length > 1 ? `${num(typicalReward(p))}+` : `~${num(typicalReward(p))}`;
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

export function promotionTip({ dept, kind, promotion: p }: GroupCardModel, { config, colors }: Pick<GroupCardContext, 'config' | 'colors'>): string {
  if (!dept || !p) return '';
  const ready = p.state === 'full';
  const about = isEstimate(p.payouts) ? '~' : '';
  const title = ready ? 'Ready for promotion' : p.state === 'yes' ? 'Last run!' : `${about}${runsText(p.runs)} run${p.runs.most === 1 ? '' : 's'} to promotion`;
  const section = (name: string, value: string, body: string) =>
    `<section><div class="tcl-tip-row is-head"><h4>${name}</h4><b>${value}</b></div>${body}</section>`;
  const row = (name: string, value: string) => `<div class="tcl-tip-row"><span>${name}</span><b>${value}</b></div>`;

  let thisRun = '';
  if (!ready) {
    // A group that leaves something out has several payouts, so there is no one chart to draw.
    const only = p.payouts.length === 1 && p.payouts[0][1] ? p.payouts[0] : null;
    const average = only ? only[0] : p.least;
    const single = only || p.least === p.most;
    const left = single ? num(Math.max(0, p.need - average)) : range(Math.max(0, p.need - p.most), Math.max(0, p.need - p.least));
    thisRun = section('This Run', single ? `~${num(average)}` : range(p.least, p.most),
      (p.state === 'maybe' && only ? row('Chance it’s enough', chanceText(p.chance[0]))
        : row('Left after', p.state === 'yes' ? 'None' : single && left === '0' ? 'Probably none' : (single ? '~' : '') + left))
      + (p.note ? `<p>${esc(p.note)}</p>` : '')
      + (only ? payoutChart(only, p.state === 'maybe' ? p.need : undefined) : ''));
  }
  const runs = departmentRuns(dept).map(run => {
    const { fewest, most } = runsNeeded(p.need, run.payouts);
    return {
      ...run,
      here: run.kind === kind && run.payouts.some(([average]) => p.payouts.some(payout => payout[0] === average)) ? ' is-here' : '',
      needed: `<b>${isEstimate(run.payouts) ? '~' : ''}${range(fewest, most)}</b>`,
    };
  });
  const offices = runs.filter(run => run.kind === 'office').sort((a, b) => a.most - b.most);
  const allRuns = ready ? '' : section('Runs Needed', '', runs.filter(run => run.kind !== 'office').map(run => `<div class="tcl-tip-row${run.here}"><span>${run.title}</span>${run.needed}</div>`).join('')
    + (offices.length ? `<div class="tcl-tip-row is-group"><span>Field Offices</span></div><div class="tcl-tip-offices">${
      offices.map((run, i) => `<div class="tcl-tip-office${run.here}"><span>${i + 1} Star</span>${run.needed}</div>`).join('')}</div>` : ''));

  return `<div class="tcl-tip" data-thqp-dept="${dept}" data-thqp-colors="${colors}">`
    + `<div class="tcl-tip-top"><img src="${esc(config.assets)}images/cog-emblems/${dept}.webp" alt=""><div><h3>${title}</h3><span>${esc(p.toon)}</span></div></div>`
    + section(esc(p.suit), '', `${runBar(p)}<div class="tcl-tip-ends"><b>${ready ? `Beat the ${bossName(dept)}` : pointsLeft(p)}</b><span>${num(p.current)} / ${num(p.target)}</span></div>`)
    + `${thisRun}${allRuns}</div>`;
}
