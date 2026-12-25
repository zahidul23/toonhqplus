// The card styles people can pick from, and how the choice is saved. Shared by
// the Settings tab, the content script and the page script, so keep it free of
// rendering code. See README.md in this folder for how to add a style.

export const GROUP_CARDS_SETTING = 'group-cards';
/** Sent to the page script (as JSON) whenever something the cards need changes. */
export const GROUP_CARDS_CONFIG_EVENT = 'toonhqplus-group-cards-config';
export const GROUP_CARDS_TOONS_EVENT = 'toonhqplus-group-cards-saved-toons';
export const GROUP_CARDS_PROGRESS_EVENT = 'toonhqplus-group-cards-progress';

/** Settings a style can support. The Settings tab only shows the ones it lists. */
export type GroupCardOption = 'colors' | 'district' | 'tight';

export const GROUP_CARD_STYLES = [
  { id: 'toonhq', name: 'ToonHQ', description: "ToonHQ's own cards.", options: [] },
  {
    id: 'drawer',
    name: 'Drawer',
    description: 'Compact cards with a drawer that slides out to show who is in the group. Join or leave right from the card. Also restyles invasions.',
    options: ['colors', 'district', 'tight'],
  },
] as const satisfies readonly { id: string; name: string; description: string; options: readonly GroupCardOption[] }[];

export type GroupCardStyleId = (typeof GROUP_CARD_STYLES)[number]['id'];
/** Styles ToonHQ+ draws itself: everything except ToonHQ's own cards. */
export type CustomGroupCardStyleId = Exclude<GroupCardStyleId, 'toonhq'>;

export const GROUP_CARD_COLORS = [
  { id: 'white', name: 'White' },
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
  { id: 'auto', name: 'Auto' },
] as const;
export type GroupCardColors = (typeof GROUP_CARD_COLORS)[number]['id'];

export interface GroupCardSettings {
  style: GroupCardStyleId;
  colors: GroupCardColors;
  /** Show each group's district. */
  district: boolean;
  /** 0 (roomy) to 100 (tight). */
  tight: number;
}

export const DEFAULT_GROUP_CARD_SETTINGS: GroupCardSettings = { style: 'toonhq', colors: 'white', district: true, tight: 50 };

/** What the page script is told: the settings, plus what only the extension knows. */
export interface GroupCardConfig extends GroupCardSettings {
  /** Base URL of the extension's files. */
  assets: string;
  /** The "Show Group Tiers" setting. */
  tiers: boolean;
  /** The "Show District Indicators" setting. */
  indicators: boolean;
}

/** Fills in anything missing or no longer valid, such as a style that was removed. */
export function normalizeGroupCardSettings(value: unknown): GroupCardSettings {
  const saved = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof GroupCardSettings, unknown>>;
  const { style, colors, district, tight } = DEFAULT_GROUP_CARD_SETTINGS;
  return {
    style: GROUP_CARD_STYLES.find(({ id }) => id === saved.style)?.id ?? style,
    colors: GROUP_CARD_COLORS.find(({ id }) => id === saved.colors)?.id ?? colors,
    district: typeof saved.district === 'boolean' ? saved.district : district,
    tight: typeof saved.tight === 'number' && Number.isFinite(saved.tight) ? Math.max(0, Math.min(100, saved.tight)) : tight,
  };
}
