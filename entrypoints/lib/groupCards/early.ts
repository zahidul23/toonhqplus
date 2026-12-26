// Starts the group cards as soon as the page begins to load, so ToonHQ's own
// cards aren't seen first. The sidebar's content script takes over from here
// (sidebar.content/groupCards.ts) and sends what takes longer to load.
import { browser } from 'wxt/browser';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import {
  GROUP_CARDS_CONFIG_EVENT, GROUP_CARDS_WAITING, GROUP_CARDS_WAITING_CSS, GROUP_CARDS_WAITING_MS, groupCardConfig,
} from './settings';

// A copy of the saved settings. The settings themselves can't be read before ToonHQ shows its cards.
const COPY = 'toonhqplus_group_cards';
export function rememberForNextPage(values: Record<string, unknown>) {
  try { localStorage.setItem(COPY, JSON.stringify(values)); } catch { /* ToonHQ's cards are seen for a moment. */ }
}

export function startGroupCardsEarly(ctx: ContentScriptContext) {
  let values: Record<string, unknown> | null = null;
  try { values = JSON.parse(localStorage.getItem(COPY) || 'null'); } catch { /* The sidebar starts the cards instead. */ }
  const config = groupCardConfig(values ?? {}, (browser.runtime as any).getURL('/'));
  if (config.style === 'toonhq') return;

  const root = document.documentElement;
  const css = document.createElement('style');
  css.textContent = GROUP_CARDS_WAITING_CSS;
  const reveal = () => {
    root.removeAttribute(GROUP_CARDS_WAITING);
    css.remove();
  };
  root.setAttribute(GROUP_CARDS_WAITING, '');
  root.append(css);
  const timer = setTimeout(reveal, GROUP_CARDS_WAITING_MS);
  ctx.onInvalidated(() => {
    clearTimeout(timer);
    reveal();
  });

  const script = document.createElement('script');
  script.src = `${config.assets}group-cards.js`;
  script.onload = () => {
    script.remove();
    window.dispatchEvent(new CustomEvent(GROUP_CARDS_CONFIG_EVENT, { detail: JSON.stringify(config) }));
  };
  script.onerror = () => {
    script.remove();
    reveal();
  };
  root.append(script);
}
