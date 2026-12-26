// Page script for the group card styles. The content script loads it the first
// time a style other than ToonHQ's own is picked.
import { createGroupCardEngine } from './lib/groupCards/engine';
import { GROUP_CARDS_CONFIG_EVENT, GROUP_CARDS_PROGRESS_EVENT, GROUP_CARDS_TOONS_EVENT } from './lib/groupCards/settings';
import { GROUP_CARD_RENDERERS } from './lib/groupCards/styles';

export default defineUnlistedScript(() => {
  const page = window as any;
  if (page.__THQP_GROUP_CARDS__) return;
  page.__THQP_GROUP_CARDS__ = true;

  const engine = createGroupCardEngine(GROUP_CARD_RENDERERS);
  // Details are sent as JSON because Firefox doesn't let the page read the extension's objects.
  const listen = (type: string, handle: (detail: any) => void) => window.addEventListener(type, event => {
    try { handle(JSON.parse((event as CustomEvent<string>).detail)); }
    catch (error) { console.warn('[ToonHQ+] Group cards could not use an update:', error); }
  });
  listen(GROUP_CARDS_CONFIG_EVENT, config => engine.configure(config));
  listen(GROUP_CARDS_TOONS_EVENT, ({ toony, stinky }) => engine.setSavedToons(toony, stinky));
  listen(GROUP_CARDS_PROGRESS_EVENT, progress => engine.setProgress(progress));
});
