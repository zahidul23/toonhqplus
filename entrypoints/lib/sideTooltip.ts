/**
 * Puts a tooltip beside its anchor: to the right, or the left if there is no
 * room, with the arrow pointing at the anchor. It shifts up only if it would
 * run off the bottom. On narrow screens it goes above or below instead.
 */
export function placeSideTooltip(tooltip: HTMLElement, anchor: Element, arrowTop: number) {
  const at = anchor.getBoundingClientRect();
  const { width, height } = tooltip.getBoundingClientRect();
  const clamp = (value: number, size: number, room: number) => Math.max(8, Math.min(room - size - 8, value));
  const fitsRight = at.right + 12 + width <= window.innerWidth - 8;
  if (!fitsRight && at.left - 12 - width < 8) {
    const above = at.top > window.innerHeight - at.bottom;
    tooltip.style.left = `${clamp(at.left + at.width / 2 - width / 2, width, window.innerWidth)}px`;
    tooltip.style.top = `${clamp(above ? at.top - height - 10 : at.bottom + 10, height, window.innerHeight)}px`;
    tooltip.dataset.placement = 'none';
    return;
  }
  const centerY = at.top + at.height / 2;
  const top = clamp(centerY - arrowTop, height, window.innerHeight);
  tooltip.style.left = `${fitsRight ? at.right + 12 : at.left - 12 - width}px`;
  tooltip.style.top = `${top}px`;
  tooltip.style.setProperty('--toonhq-plus-arrow-top', `${centerY - top}px`);
  tooltip.dataset.placement = fitsRight ? 'right' : 'left';
}
