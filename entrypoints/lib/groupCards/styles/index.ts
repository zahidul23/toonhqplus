import type { CustomGroupCardStyleId } from '../settings.ts';
import type { GroupCardStyle } from '../types.ts';
import { drawerStyle } from './drawer.ts';

/** How each style in GROUP_CARD_STYLES is drawn. */
export const GROUP_CARD_RENDERERS: Record<CustomGroupCardStyleId, GroupCardStyle> = {
  drawer: drawerStyle,
};
