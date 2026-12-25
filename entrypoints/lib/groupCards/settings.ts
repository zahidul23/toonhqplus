// The card styles people can pick from, and how the choice is saved. Shared by
// the Settings tab, the content script and the page script, so keep it free of
// rendering code. See README.md in this folder for how to add a style.

export const GROUP_CARDS_SETTING = 'group-cards';
/** Sent to the page script (as JSON) whenever something the cards need changes. */
export const GROUP_CARDS_CONFIG_EVENT = 'toonhqplus-group-cards-config';
export const GROUP_CARDS_TOONS_EVENT = 'toonhqplus-group-cards-saved-toons';
export const GROUP_CARDS_PROGRESS_EVENT = 'toonhqplus-group-cards-progress';

/** Settings a style can support. The Settings tab only shows the ones it lists. */
export type GroupCardOption = 'colors' | 'rewards' | 'district' | 'hideSetPlaces' | 'tight';

export const GROUP_CARD_STYLES = [
  { id: 'toonhq', name: 'ToonHQ', description: 'The original cards.', options: [] },
  {
    id: 'drawer',
    name: 'Drawer',
    description: 'Compact cards with a slide-out member list. Restyles invasions too.',
    options: ['colors', 'rewards', 'district', 'hideSetPlaces', 'tight'],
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

/** Ways to show how far a facility gets your promotion. */
export const GROUP_CARD_REWARDS = [
  { id: 'runs', name: 'Runs Left' },
  { id: 'amount', name: 'Reward' },
  { id: 'ring', name: 'Ring' },
  { id: 'bottom', name: 'Bar' },
  { id: 'off', name: 'Off' },
] as const;
/** 'side' (a slim bar on the card's right edge) still works, but isn't offered. To bring it back, add it to the list above. */
export type GroupCardRewards = (typeof GROUP_CARD_REWARDS)[number]['id'] | 'side';

export interface GroupCardSettings {
  style: GroupCardStyleId;
  colors: GroupCardColors;
  rewards: GroupCardRewards;
  /** Show each group's district. */
  district: boolean;
  /** Leave out the location of groups that are always in the same place, such as a VP. */
  hideSetPlaces: boolean;
  /** 0 (roomy) to 100 (tight). */
  tight: number;
}

export const DEFAULT_GROUP_CARD_SETTINGS: GroupCardSettings = { style: 'toonhq', colors: 'white', rewards: 'runs', district: true, hideSetPlaces: false, tight: 50 };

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
  const { style, colors, rewards, district, hideSetPlaces, tight } = DEFAULT_GROUP_CARD_SETTINGS;
  return {
    style: GROUP_CARD_STYLES.find(({ id }) => id === saved.style)?.id ?? style,
    colors: GROUP_CARD_COLORS.find(({ id }) => id === saved.colors)?.id ?? colors,
    rewards: GROUP_CARD_REWARDS.find(({ id }) => id === saved.rewards)?.id ?? rewards,
    district: typeof saved.district === 'boolean' ? saved.district : district,
    hideSetPlaces: typeof saved.hideSetPlaces === 'boolean' ? saved.hideSetPlaces : hideSetPlaces,
    tight: typeof saved.tight === 'number' && Number.isFinite(saved.tight) ? Math.max(0, Math.min(100, saved.tight)) : tight,
  };
}

/** The saved settings that the cards depend on. */
export const GROUP_CARD_SETTING_KEYS = [GROUP_CARDS_SETTING, 'boss-info-enabled', 'district-indicators-enabled'] as const;
export function groupCardConfig(values: Record<string, unknown>, assets: string): GroupCardConfig {
  return {
    ...normalizeGroupCardSettings(values[GROUP_CARDS_SETTING]),
    assets,
    tiers: values['boss-info-enabled'] !== false,
    indicators: values['district-indicators-enabled'] !== false,
  };
}

/**
 * While the page has this attribute, ToonHQ's cards keep their space but stay
 * unseen, so they don't flash up before ours are drawn.
 */
export const GROUP_CARDS_WAITING = 'data-thqp-cards-waiting';
export const GROUP_CARDS_WAITING_CSS = `html[${GROUP_CARDS_WAITING}] :is(.groups-list-item:not(:has(> .thqp-card)) > .info-card, .info-card--invasions:not([data-thqp-dept])) { visibility: hidden !important; }`;
/** Never hide them for longer than this, in case something went wrong. */
export const GROUP_CARDS_WAITING_MS = 4000;
