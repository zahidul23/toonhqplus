// Draws the chosen card style over ToonHQ's group list and handles everything
// styles have in common: updates, joining, leaving and moving cards. Runs in
// the page's own world, where ToonHQ's store can be read. ToonHQ's own cards
// stay in the page, hidden, so clicks can be passed on to them and the rest of
// ToonHQ+ keeps working.
import { GROUP_CARDS_WAITING, GROUP_CARDS_WAITING_CSS, GROUP_CARDS_WAITING_MS, type GroupCardConfig } from './settings.ts';
import { describeGroup, type GroupCardData } from './model.ts';
import type { GroupCardContext, GroupCardModel, GroupCardStyle } from './types.ts';
import { closesTooltip, hideTooltipSoon, placeSideTooltip, TOOLTIP_CLOSING_EVENTS } from '../sideTooltip.ts';
import { handlePayoutChartKey, watchPayoutCharts } from './payoutChartInput.ts';
import { labelInvasionCards, unlabelInvasionCards } from './invasionCards.ts';
import baseCss from './base.css?inline';

const HOST = 'thqp-card';
const CARD_SELECTOR = `.groups-list-item > .${HOST}`;

interface Card { html: string; className: string; model: GroupCardModel }

export function createGroupCardEngine(styles: Record<string, GroupCardStyle>) {
  const root = document.documentElement;
  const data: GroupCardData = { progress: null, toony: new Set(), stinky: new Set() };
  const busy = new Map<number, 'join' | 'leave'>();
  const cards = new WeakMap<Element, Card>();
  let config: GroupCardConfig | null = null;
  let style: GroupCardStyle | null = null;
  let styleElement: HTMLStyleElement | null = null;
  let store: any = null;
  let running: AbortController | null = null;
  let queued = false;
  let joined = { id: 0, at: 0 };
  let waitingSince = 0;

  function context(): GroupCardContext {
    const colors = config!.colors === 'auto' ? (root.dataset.toonhqPlusDisplayMode === 'dark' ? 'dark' : 'light') : config!.colors;
    return { config: config!, colors, me: store.getters.currentToon ?? null, species: store.state.core.toonSpecies ?? {} };
  }

  // --- Drawing ----------------------------------------------------------------

  function clear() {
    hideTip();
    document.querySelectorAll(CARD_SELECTOR).forEach(card => card.remove());
    unlabelInvasionCards();
    delete root.dataset.thqpCards;
    root.removeAttribute(GROUP_CARDS_WAITING);
  }

  function describe(group: any, native: Element | null): GroupCardModel {
    const model = describeGroup(store, group, native, data);
    model.busy = busy.get(group.id) ?? '';
    model.justJoined = joined.id === group.id && Date.now() - joined.at < 1200;
    if (!config!.tiers || config!.rewards === 'off') model.promotion = null;
    if (!config!.district) model.district = '';
    if (config!.hideSetPlaces && model.placeIsSet) model.place = '';
    if (!config!.indicators) model.speedChatOnly = false;
    return model;
  }

  function draw() {
    if (!running || !store || !style || !config) return;
    // The cards only know Toontown Rewritten's groups.
    if (Number(store.getters.gameId) !== 1) return clear();
    root.dataset.thqpCards = config.style;
    const now = context();
    labelInvasionCards(store, now);
    const items = [...document.querySelectorAll<HTMLElement>('.groups-list-item')];
    // ToonHQ only downloads its Cogs on the pages that need them.
    if (!items.length) return;
    if (!store.state.core.cogs) {
      if (!waitingSince) {
        waitingSince = Date.now();
        setTimeout(queue, GROUP_CARDS_WAITING_MS);
      }
      root.toggleAttribute(GROUP_CARDS_WAITING, Date.now() - waitingSince < GROUP_CARDS_WAITING_MS);
      return;
    }
    for (const item of items) {
      const group = (item as any).__vue__?.group;
      if (!Array.isArray(group?.members)) continue;
      let host = item.querySelector<HTMLElement>(`:scope > .${HOST}`);
      try {
        const model = describe(group, item.querySelector(':scope > .info-card'));
        const next = { model, html: style.render(model, now), className: `${HOST} ${style.className(model, now)}` };
        if (!host) {
          host = document.createElement('div');
          item.appendChild(host);
        }
        const last = cards.get(host);
        if (last?.className !== next.className) host.className = next.className;
        if (last?.html !== next.html) host.innerHTML = next.html;
        if (last?.model.id !== model.id) host.dataset.groupId = String(model.id);
        cards.set(host, next);
      } catch (error) {
        // Show ToonHQ's card rather than nothing if a group has a shape we don't know.
        host?.remove();
        console.warn('[ToonHQ+] Could not draw a group card:', error);
      }
    }
    root.removeAttribute(GROUP_CARDS_WAITING);
    glide(items);
    refreshTip();
  }

  function queue() {
    if (queued || !running) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      try { draw(); } catch (error) { console.warn('[ToonHQ+] Could not draw the group cards:', error); }
    });
  }

  // When groups come and go, the rest glide to their new spots. ToonHQ's own
  // version measures its hidden cards, so base.css turns that off.
  let spots = new WeakMap<Element, { x: number; y: number }>();
  const glides = new WeakMap<Element, Animation>();
  let lastWidth = 0;
  function glide(items: HTMLElement[]) {
    const row = items[0].parentElement!;
    const width = row.clientWidth;
    const still = width !== lastWidth || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches
      || !items.some(item => spots.has(item));
    lastWidth = width;
    const moves = items.map(item => {
      const card = item.querySelector<HTMLElement>(`:scope > .${HOST}`);
      const now = { x: item.offsetLeft - row.offsetLeft, y: item.offsetTop - row.offsetTop };
      const before = spots.get(item);
      spots.set(item, now);
      if (!card || still || (before && before.x === now.x && before.y === now.y)) return null;
      if (!before) {
        return () => card.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      }
      // A card that is still gliding starts again from where it is right now.
      const shift = new DOMMatrixReadOnly(getComputedStyle(card).transform);
      const from = `translate(${before.x - now.x + shift.e}px, ${before.y - now.y + shift.f}px)`;
      return () => {
        glides.get(card)?.cancel();
        glides.set(card, card.animate([{ transform: from }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22, .8, .3, 1)' }));
      };
    });
    moves.forEach(move => move?.()); // Measure everything first, then move.
  }

  // --- Joining and leaving, through ToonHQ's own actions ------------------------

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function toast(text: string) {
    let element = document.querySelector<HTMLElement>('.thqp-card-toast');
    if (!element) {
      element = document.createElement('div');
      element.className = 'thqp-card-toast';
      element.setAttribute('role', 'status');
      document.body.appendChild(element);
    }
    element.textContent = text;
    element.classList.add('is-up');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove('is-up'), 4500);
  }

  /** ToonHQ's group window, which also takes care of signing in or adding a toon. */
  function openWindow(card: Element) {
    card.parentElement?.querySelector<HTMLElement>(':scope > .info-card')?.click();
  }

  // ToonHQ answers a refused request with a sentence, or a list of them per field.
  function reason(error: any): string {
    const answer = error?.response?.data;
    const words = answer && typeof answer === 'object'
      ? Object.values(answer).flat(3).filter(value => typeof value === 'string').join(' ')
      : typeof answer === 'string' && answer.length < 200 ? answer : '';
    return words || 'ToonHQ didn’t answer. Try again in a moment.';
  }

  async function send(id: number, action: 'join' | 'leave', request: () => Promise<unknown>, done: () => void) {
    if (busy.has(id)) return;
    busy.set(id, action);
    queue();
    try {
      await request();
      done();
    } catch (error) {
      toast(reason(error));
    } finally {
      busy.delete(id);
      queue();
    }
  }

  function join(card: HTMLElement, model: GroupCardModel, players: number) {
    const group = store.state.groups.groups?.[model.id];
    if (!group) return;
    // ToonHQ's window explains what to do when there is no toon, or you're in another group.
    if (!store.getters.currentToon || store.getters.userGroupId != null) return openWindow(card);
    void send(model.id, 'join', () => store.dispatch('joinGroup', { group, numPlayers: players }), () => {
      joined = { id: model.id, at: Date.now() };
      store.commit('stopLookingForGroups'); // ToonHQ does this after a join too.
      openWindow(card); // Has the chat, and says so if the in-game invite fails.
    });
  }

  function leave(model: GroupCardModel) {
    void send(model.id, 'leave', () => store.dispatch('leaveGroup', model.id), () => toast(`You left ${model.sentenceName}.`));
  }

  function handleClick(event: MouseEvent) {
    const target = event.target as Element;
    const card = target.closest?.<HTMLElement>(CARD_SELECTOR);
    const model = card && cards.get(card)?.model;
    if (!card || !model) return;
    event.stopPropagation();
    hideTip();
    const control = target.closest<HTMLElement>('[data-act], [data-seats]');
    if (control?.dataset.seats) return join(card, model, Number(control.dataset.seats));
    if (control?.dataset.act === 'join') return join(card, model, 1);
    if (control?.dataset.act === 'leave') return leave(model);
    openWindow(card);
  }

  function handlePreview(event: Event) {
    const target = event.target as Element;
    const card = target.closest?.<HTMLElement>(CARD_SELECTOR);
    if (!card || !style?.preview) return;
    const leaving = event.type === 'mouseout' || event.type === 'focusout';
    if (leaving && card.contains((event as MouseEvent).relatedTarget as Node | null)) return;
    const seat = leaving ? null : target.closest<HTMLElement>('[data-seats]');
    const overJoin = !leaving && !!target.closest('[data-act="join"]');
    style.preview(card, seat ? Number(seat.dataset.seats) : overJoin ? 1 : 0);
  }

  // --- The promotion tooltip ------------------------------------------------------

  let tip: { element: HTMLElement; anchor: HTMLElement; card: HTMLElement; html: string } | null = null;
  /** Showing it for a card waits a moment, so it doesn't pop up while the pointer is on its way somewhere else. */
  const TIP_DELAY = 250;
  let tipTimer: ReturnType<typeof setTimeout> | undefined;
  function hideTip() {
    clearTimeout(tipTimer);
    tip?.element.remove();
    tip?.anchor.removeAttribute('aria-describedby');
    tip = null;
  }

  function showTip(anchor: HTMLElement) {
    const card = anchor.closest<HTMLElement>(CARD_SELECTOR);
    const model = card && cards.get(card)?.model;
    const html = model && style?.promotionTip?.(model, context());
    // Nothing new to say, so don't interrupt someone reading its graph.
    if (tip && tip.card === card && tip.html === html) {
      tip.anchor = anchor;
      anchor.setAttribute('aria-describedby', tip.element.id);
      return;
    }
    hideTip();
    if (!html) return;
    const element = document.createElement('div');
    element.className = 'thqp-card-tip';
    element.id = 'thqp-card-tip';
    element.setAttribute('role', 'tooltip');
    element.innerHTML = html;
    document.body.appendChild(element); // Cards clip what sticks out of them.
    placeSideTooltip(element, card, 30);
    watchPayoutCharts(element);
    anchor.setAttribute('aria-describedby', element.id);
    tip = { element, anchor, card, html };
  }

  /** Redrawing a card replaces what the open tooltip belongs to. */
  function refreshTip() {
    if (!tip || tip.anchor.isConnected) return;
    const anchor = tip.card.isConnected ? tip.card.querySelector<HTMLElement>('[data-promo-tip]') : null;
    if (anchor) showTip(anchor); else hideTip();
  }

  /** Hovering anywhere on a card shows it. So does focusing the promotion progress. */
  function handleTip(event: Event) {
    const target = event.target as Element;
    const from = (event as MouseEvent).relatedTarget as Element | null;
    const over = target.closest?.<HTMLElement>(`${CARD_SELECTOR}, .thqp-card-tip`);
    if (!over) return;
    if (event.type === 'mouseout' || event.type === 'focusout') {
      if (over.contains(from)) return;
      clearTimeout(tipTimer);
      if (tip) hideTooltipSoon(tip.element, () => tip?.card.matches(':hover') ? tip.card : tip?.anchor, hideTip);
      return;
    }
    const progress = target.closest<HTMLElement>('[data-promo-tip]');
    if (event.type === 'focusin' || over === tip?.element) {
      if (progress) showTip(progress);
      return;
    }
    // Parts of the card with a tooltip of their own.
    const others = '[data-boss-tip], [data-tooltip]';
    if (target.closest(others)) return hideTip();
    if (tip?.card === over || (!progress && over.contains(from) && !from?.closest(others))) return;
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => {
      const anchor = over.matches(':hover') && over.querySelector<HTMLElement>('[data-promo-tip]');
      if (!anchor) return;
      showTip(anchor);
      // With no room beside the card it would cover the drawer, so only the progress itself shows it.
      if (tip?.element.dataset.placement === 'none' && !anchor.matches(':hover')) hideTip();
    }, progress ? 0 : TIP_DELAY);
  }

  function handleTipKey(event: KeyboardEvent) {
    if (!tip) return;
    if (event.key === 'Escape') hideTip();
    else if (document.activeElement === tip.anchor) handlePayoutChartKey(tip.element, event);
  }

  // --- Starting and stopping ----------------------------------------------------

  function findStore(): any {
    const candidate = (document.querySelector('.sl.theme') as any)?.__vue__?.$store;
    return candidate?.state.groups && candidate.state.invasions && candidate.state.core ? candidate : null;
  }

  function start() {
    running = new AbortController();
    const { signal } = running;
    const attach = () => {
      store = findStore();
      if (!store) return false;
      // After ToonHQ's own CSS, which wasn't there yet if we started with the page.
      if (styleElement) document.head.append(styleElement);
      signal.addEventListener('abort', store.subscribe(queue));
      const pageObserver = new MutationObserver(records => {
        // Drawing cards changes the page too; don't answer our own changes.
        if (records.some(({ target }) => !(target as Element).closest?.(`.${HOST}, .thqp-card-toast, .thqp-card-tip`))) queue();
      });
      pageObserver.observe(document.body, { childList: true, subtree: true });
      const displayModeObserver = new MutationObserver(queue);
      displayModeObserver.observe(root, { attributes: true, attributeFilter: ['data-toonhq-plus-display-mode'] });
      const invasionTimer = setInterval(queue, 15_000);
      signal.addEventListener('abort', () => {
        pageObserver.disconnect();
        displayModeObserver.disconnect();
        clearInterval(invasionTimer);
      });
      document.addEventListener('click', handleClick, { capture: true, signal });
      for (const type of ['mouseover', 'mouseout', 'focusin', 'focusout']) {
        document.addEventListener(type, handlePreview, { signal });
        document.addEventListener(type, handleTip, { signal });
      }
      for (const type of TOOLTIP_CLOSING_EVENTS) {
        window.addEventListener(type, event => {
          if (tip && closesTooltip(tip.element, event)) hideTip();
        }, { capture: true, passive: true, signal });
      }
      document.addEventListener('keydown', handleTipKey, { signal });
      document.addEventListener('error', event => {
        const image = event.target;
        if (image instanceof HTMLImageElement && image.closest(CARD_SELECTOR)) style?.imageFailed?.(image, context());
      }, { capture: true, signal });
      queue();
      return true;
    };
    if (attach()) return;
    // ToonHQ is still starting. Changes to the page are seen before they're shown, so the first cards are already ours.
    const startObserver = new MutationObserver(() => { if (attach()) startObserver.disconnect(); });
    startObserver.observe(document, { childList: true, subtree: true });
    signal.addEventListener('abort', () => startObserver.disconnect());
  }

  function stop() {
    running?.abort();
    running = null;
    store = null;
    spots = new WeakMap();
    clear();
    styleElement?.remove();
    styleElement = null;
  }

  return {
    /** Applies new settings. A style we don't draw, such as ToonHQ's own, puts the original cards back. */
    configure(next: GroupCardConfig) {
      const styleChanged = next.style !== config?.style;
      config = next;
      if (styleChanged) {
        if (running) stop();
        style = styles[next.style] ?? null;
      }
      if (!style) return;
      root.style.setProperty('--thqp-card-tight', String(next.tight / 100));
      if (running) return queue();
      styleElement = document.createElement('style');
      const fonts = Object.entries(style.fonts ?? {}).map(([family, file]) =>
        `@font-face { font-family: "${family}"; src: url("${next.assets}fonts/${file}") format("woff2"); font-display: swap; }`);
      styleElement.textContent = [...fonts, GROUP_CARDS_WAITING_CSS, baseCss, style.css].join('\n');
      (document.head || root).appendChild(styleElement);
      start();
    },
    setSavedToons(toony: string[], stinky: string[]) {
      data.toony = new Set(toony);
      data.stinky = new Set(stinky);
      queue();
    },
    setProgress(progress: GroupCardData['progress']) {
      data.progress = progress;
      queue();
    },
  };
}
