// The invasions page. ToonHQ's own cards there already hold everything worth
// showing, so styles restyle them with CSS instead of drawing new ones. This
// only labels each card with what CSS can't work out:
//   data-thqp-dept    sell, cash, law, boss or neutral
//   data-thqp-colors  white, light or dark
import type { GroupCardContext } from './types.ts';
import { DEPARTMENT_BY_BOT } from './model.ts';

export function labelInvasionCards(store: any, { colors }: GroupCardContext) {
  document.querySelectorAll<HTMLElement>('.info-card--invasions').forEach(card => {
    const invasion = (card.parentElement as any)?.__vue__?.invasion;
    if (!invasion) return;
    const dept = DEPARTMENT_BY_BOT[store.state.core.cogs?.[invasion.cog]?.type] ?? 'neutral';
    if (card.dataset.thqpDept !== dept) card.dataset.thqpDept = dept;
    if (card.dataset.thqpColors !== colors) card.dataset.thqpColors = colors;
  });
}

export function unlabelInvasionCards() {
  document.querySelectorAll<HTMLElement>('.info-card[data-thqp-dept]').forEach(card => {
    delete card.dataset.thqpDept;
    delete card.dataset.thqpColors;
  });
}
