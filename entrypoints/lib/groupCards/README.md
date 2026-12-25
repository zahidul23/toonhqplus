# Group card styles

Replaces the cards on ToonHQ's group list with a style picked in Settings > Group Cards.

| File | Job |
| --- | --- |
| `settings.ts` | The list of styles, their names, and the saved settings |
| `model.ts` | Turns a ToonHQ group into a `GroupCardModel` with everything a card might show |
| `engine.ts` | Draws the cards, joins and leaves groups, animates, and switches styles |
| `styles/` | One file per style, plus its CSS |

`entrypoints/group-cards.ts` runs this in the page, because ToonHQ's data can only be read there.
`early.ts` loads that script with the saved settings as the page starts, so ToonHQ's cards aren't seen first. `entrypoints/sidebar.content/groupCards.ts` then sends it the saved toons, promotion progress and any changed settings.

The invasions page keeps ToonHQ's own cards. `invasionCards.ts` labels each one with its department and colors, and a style
can restyle them with CSS alone (see `styles/drawer-invasions.css`).

## Adding a style

1. Add it to `GROUP_CARD_STYLES` in `settings.ts`. `options` lists the settings it supports, and only those are shown.
2. Create `styles/<id>.ts` and `styles/<id>.css`, exporting a `GroupCardStyle` (see `types.ts`). Prefix its classes, and
   start any rule about ToonHQ's own elements with `html[data-thqp-cards="<id>"]`.
   A font ToonHQ doesn't load goes in `public/fonts`, `fonts` on the style and `web_accessible_resources` in `wxt.config.ts`.
3. Add it to `styles/index.ts`. TypeScript reports an error until you do.

A style only returns HTML. Mark a button with `data-act="join"`, `"leave"` or `"open"`, and a free seat with `data-seats="2"`,
and the engine does the rest. Use `esc()` on anything a player wrote, such as names and notes.
