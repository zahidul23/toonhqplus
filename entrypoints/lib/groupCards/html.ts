/** Makes text safe to put in HTML, including inside attributes. */
export const esc = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const TOONHQ_ASSETS = '/static/assets/';
