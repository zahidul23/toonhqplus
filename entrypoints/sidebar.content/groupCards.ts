// The extension's side of the group card styles: loads the page script when a
// style is picked and passes it what only the extension knows.
import { browser } from 'wxt/browser';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import {
  GROUP_CARDS_CONFIG_EVENT, GROUP_CARDS_PROGRESS_EVENT, GROUP_CARDS_SETTING, GROUP_CARDS_TOONS_EVENT,
  normalizeGroupCardSettings, type GroupCardConfig,
} from '../lib/groupCards/settings';
import { getSettings } from './db';
import type { ToonTrackerData } from './tracker';

const send = (type: string, detail: unknown) => window.dispatchEvent(new CustomEvent(type, { detail: JSON.stringify(detail) }));

/** The current toon's promotion progress, by department. */
function suitProgress(tracker: ToonTrackerData | null | undefined) {
  const data = tracker?.data;
  if (!data?.toon || !data.cogsuits) return null;
  const suits = Object.values(data.cogsuits).filter(suit => suit?.hasDisguise && suit.department).map(suit => [
    suit.department.toLowerCase().replace(/bot$/, ''),
    { maxed: suit.level >= 50, current: suit.promotion?.current ?? 0, target: suit.promotion?.target ?? 0 },
  ]);
  return { name: data.toon.name, suits: Object.fromEntries(suits) };
}

export function startGroupCards(ctx: ContentScriptContext) {
  let config: GroupCardConfig | null = null;
  let savedToons: { toony: string[]; stinky: string[] } = { toony: [], stinky: [] };
  let progress: ReturnType<typeof suitProgress> = null;
  let script: 'none' | 'loading' | 'ready' = 'none';

  const sendAll = () => {
    if (script !== 'ready' || ctx.isInvalid) return;
    send(GROUP_CARDS_TOONS_EVENT, savedToons);
    send(GROUP_CARDS_PROGRESS_EVENT, progress);
    send(GROUP_CARDS_CONFIG_EVENT, config);
  };

  function loadScript() {
    script = 'loading';
    const element = document.createElement('script');
    element.src = (browser.runtime as any).getURL('group-cards.js');
    element.onload = () => {
      element.remove();
      script = 'ready';
      sendAll();
      void requestProgress();
    };
    element.onerror = () => {
      element.remove();
      script = 'none';
      console.warn('[ToonHQ+] Could not load the group cards. ToonHQ\'s own cards are shown instead.');
    };
    document.documentElement.appendChild(element);
  }

  async function loadSettings() {
    const values = await getSettings([GROUP_CARDS_SETTING, 'boss-info-enabled', 'district-indicators-enabled']);
    if (ctx.isInvalid) return;
    config = {
      ...normalizeGroupCardSettings(values[GROUP_CARDS_SETTING]),
      assets: (browser.runtime as any).getURL('/'),
      tiers: values['boss-info-enabled'] !== false,
      indicators: values['district-indicators-enabled'] !== false,
    };
    if (script === 'ready') send(GROUP_CARDS_CONFIG_EVENT, config);
    else if (script === 'none' && config.style !== 'toonhq') loadScript();
  }

  const handleProgress = (message: any) => {
    if (message?.type !== 'TRACKER_STATUS_UPDATED') return;
    const next = suitProgress(message.toonTrackerData);
    if (!next || JSON.stringify(next) === JSON.stringify(progress)) return;
    progress = next;
    if (script === 'ready') send(GROUP_CARDS_PROGRESS_EVENT, progress);
  };

  /** Starts from the last toon the Toon Tracker saved, then asks for live data in case the game is running. */
  async function requestProgress() {
    try {
      const { lastId } = await browser.runtime.sendMessage({ type: 'GET_TOON_DATA', toonId: 'last-id' }) ?? {};
      const saved = lastId ? await browser.runtime.sendMessage({ type: 'GET_TOON_DATA', toonId: lastId }) : null;
      if (!progress) handleProgress({ type: 'TRACKER_STATUS_UPDATED', toonTrackerData: saved?.data });
      await browser.runtime.sendMessage({ type: 'GET_TRACKER_STATUS' });
    } catch (error) {
      console.warn('[ToonHQ+] Could not load promotion progress for the group cards:', error);
    }
  }

  const handleSettingChange = (event: Event) => {
    if ((event as CustomEvent).detail?.store === 'settings') loadSettings().catch(console.error);
  };
  window.addEventListener('toonhqplus-db-changed', handleSettingChange);
  browser.runtime.onMessage.addListener(handleProgress);
  ctx.onInvalidated(() => {
    window.removeEventListener('toonhqplus-db-changed', handleSettingChange);
    try { browser.runtime.onMessage.removeListener(handleProgress); } catch { /* The extension is already gone. */ }
    // Put ToonHQ's cards back, since ours need the extension's files.
    if (script === 'ready' && config) send(GROUP_CARDS_CONFIG_EVENT, { ...config, style: 'toonhq' });
  });
  loadSettings().catch(console.error);

  return {
    setSavedToons(toony: Iterable<string>, stinky: Iterable<string>) {
      const next = { toony: [...toony], stinky: [...stinky] };
      // Called on nearly every change to the page.
      if (JSON.stringify(next) === JSON.stringify(savedToons)) return;
      savedToons = next;
      if (script === 'ready') send(GROUP_CARDS_TOONS_EVENT, savedToons);
    },
  };
}
