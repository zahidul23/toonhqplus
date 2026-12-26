// The invasions page. ToonHQ's own cards there already hold everything worth
// showing, so styles restyle them with CSS instead of drawing new ones. This
// only makes the Cog's name plural and labels each card with what CSS can't
// work out:
//   data-thqp-dept    sell, cash, law, boss or neutral
//   data-thqp-colors  white, light or dark
import type { GroupCardContext } from './types.ts';
import { DEPARTMENT_BY_BOT, pluralCog } from './model.ts';

/** ToonHQ's names for the cards we made plural. */
const names = new WeakMap<Element, string>();
function setName(card: Element, name: string) {
  // Changing the text itself keeps the node that Vue updates.
  const text = card.querySelector('.info-card__title span')?.firstChild;
  if (text instanceof Text && text.data !== name) text.data = name;
}

export function labelInvasionCards(store: any, { colors }: GroupCardContext) {
  document.querySelectorAll<HTMLElement>('.info-card--invasions').forEach(card => {
    const invasion = (card.parentElement as any)?.__vue__?.invasion;
    if (!invasion) return;
    const cog = store.state.core.cogs?.[invasion.cog];
    if (cog) {
      names.set(card, cog.name);
      setName(card, pluralCog(cog.name));
    }
    const dept = DEPARTMENT_BY_BOT[cog?.type] ?? 'neutral';
    if (card.dataset.thqpDept !== dept) card.dataset.thqpDept = dept;
    if (card.dataset.thqpColors !== colors) card.dataset.thqpColors = colors;
  });
}

export function unlabelInvasionCards() {
  document.querySelectorAll<HTMLElement>('.info-card[data-thqp-dept]').forEach(card => {
    if (names.has(card)) setName(card, names.get(card)!);
    delete card.dataset.thqpDept;
    delete card.dataset.thqpColors;
  });
}
