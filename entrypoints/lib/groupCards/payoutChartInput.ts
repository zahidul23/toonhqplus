// Lets people read any point of the payout graphs in a tooltip: point at a bar,
// or use the arrow keys, to see that amount and the chance of at least that much.
import { chartRange, chanceLabel } from './payoutChart.ts';
import { chanceOf, type Payout } from './payouts.ts';

function readBar(chart: Element, index: number | null) {
  const bars = [...chart.querySelectorAll('rect')];
  const bar = index === null ? undefined : bars[Math.max(0, Math.min(bars.length - 1, index))];
  chart.classList.toggle('is-reading', !!bar);
  bars.forEach((other, i) => {
    other.classList.toggle('is-read', other === bar);
    other.classList.toggle('is-above', !!bar && i > bars.indexOf(bar));
  });
  if (!bar) return;
  const payout = chart.getAttribute('data-payout')!.split(',').map(Number) as Payout;
  const { from, width } = chartRange(payout);
  const x = Number(bar.dataset.at);
  const reward = Math.round(from + x / 100 * width);
  const reading = chart.querySelector<HTMLElement>('.thqp-payout-reading')!;
  reading.style.left = `${Math.max(20, Math.min(80, x))}%`;
  reading.innerHTML = `<b>${chanceLabel(chanceOf(payout, reward))} of runs</b>give ${reward.toLocaleString('en-US')} or more`;
}

function resetCharts(tooltip: Element) {
  tooltip.querySelectorAll('.thqp-payout.is-reading').forEach(chart => readBar(chart, null));
}

/** Follows the pointer over a tooltip's graphs. */
export function watchPayoutCharts(tooltip: HTMLElement) {
  const follow = (event: PointerEvent) => {
    const chart = (event.target as Element).closest('.thqp-payout');
    resetCharts(tooltip);
    if (!chart) return;
    const { left, width } = chart.getBoundingClientRect();
    const x = (event.clientX - left) / width * 100;
    const bars = [...chart.querySelectorAll('rect')];
    readBar(chart, Math.max(0, bars.findLastIndex(bar => Number(bar.dataset.at) <= x)));
  };
  tooltip.addEventListener('pointermove', follow);
  tooltip.addEventListener('pointerdown', follow);
  tooltip.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') resetCharts(tooltip); });
}

/** Left and right arrows, while what the tooltip belongs to has focus. */
export function handlePayoutChartKey(tooltip: Element, event: KeyboardEvent) {
  const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  const chart = by && (tooltip.querySelector('.thqp-payout.is-reading') ?? tooltip.querySelector('.thqp-payout'));
  if (!chart) return;
  event.preventDefault();
  const bars = [...chart.querySelectorAll('rect')];
  const current = bars.findIndex(bar => bar.classList.contains('is-read'));
  readBar(chart, current < 0 ? Math.floor(bars.length / 2) : current + by);
}
