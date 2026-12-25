// Shows the payout graph beside a reward. It floats on the page body, because
// the sidebar and ToonHQ's dialogs would clip it. Its CSS is added in index.tsx.
import { renderPayoutTip, type PayoutRun } from '../lib/groupCards/payoutChart';
import { handlePayoutChartKey, watchPayoutCharts } from '../lib/groupCards/payoutChartInput';
import { closesTooltip, hideTooltipSoon, placeSideTooltip, TOOLTIP_CLOSING_EVENTS } from '../lib/sideTooltip';

let open: { tip: HTMLElement; anchor: Element; stop: AbortController } | null = null;
export function hidePayoutTip() {
  open?.stop.abort();
  open?.tip.remove();
  open = null;
}
/** When the pointer or focus leaves the reward; it may be on its way into the tooltip. */
export function leavePayoutTip() {
  if (open) hideTooltipSoon(open.tip, () => open?.anchor, hidePayoutTip);
}

export function showPayoutTip(anchor: Element, runs: PayoutRun[]) {
  if (open?.anchor === anchor) return;
  hidePayoutTip();
  if (!runs.length) return;
  const tip = document.createElement('div');
  tip.className = 'thqp-payout-tip';
  tip.setAttribute('role', 'tooltip');
  tip.dataset.dept = runs[0].dept;
  tip.innerHTML = renderPayoutTip(runs);
  document.body.append(tip);
  placeSideTooltip(tip, anchor, 20);

  const stop = new AbortController();
  open = { tip, anchor, stop };
  watchPayoutCharts(tip);
  tip.addEventListener('mouseleave', leavePayoutTip);
  const options = { capture: true, passive: true, signal: stop.signal };
  const closeFor = (event: Event) => { if (closesTooltip(tip, event)) hidePayoutTip(); };
  for (const type of TOOLTIP_CLOSING_EVENTS) window.addEventListener(type, closeFor, options);
  // Scrolling inside the sidebar isn't seen outside its shadow root.
  anchor.getRootNode().addEventListener('scroll', closeFor, options);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopImmediatePropagation(); // Close only the tooltip, not the book it's in.
      hidePayoutTip();
    } else if (anchor.matches(':focus')) handlePayoutChartKey(tip, event);
  }, { capture: true, signal: stop.signal });
  // The anchor can disappear without the pointer leaving it, such as when a dialog closes.
  window.addEventListener('pointermove', () => { if (!anchor.isConnected) hidePayoutTip(); }, options);
}
