import type { Payout } from './payouts.ts';
import type { GroupCardConfig } from './settings.ts';

export type Department = 'sell' | 'cash' | 'law' | 'boss';
export type SavedMark = 'toony' | 'stinky' | '';

export interface ToonPicture {
  name?: string;
  photo?: string;
  species?: number;
  color?: string;
  laff?: number;
}

export interface GroupSeat extends ToonPicture {
  name: string;
  /** One of your own toons, or a guest they brought. */
  you: boolean;
  /** An extra player someone joined with, so there is no toon to show. */
  guest: boolean;
  mark: SavedMark;
}

export interface PromotionProgress {
  state: 'maxed' | 'full' | 'yes' | 'maybe' | 'no';
  /** Percent of the promotion you have, the least this run adds, and the most. */
  have: number;
  low: number;
  high: number;
  /** Points still needed, and the least and most this run usually gives (0 for a boss). */
  need: number;
  least: number;
  most: number;
  current: number;
  target: number;
  /** What the department's points are called, such as "merits". */
  points: string;
  toon: string;
  /** "Loan Shark, Level 30", or the department's name if the suit isn't known. */
  suit: string;
  /** The chance this run is enough. Two different numbers if the group leaves something out. */
  chance: [number, number];
  /** Runs like this one until the promotion. */
  runs: { fewest: number; most: number };
  payouts: Payout[];
  /** Why the run's range is wide, if the group leaves something out. */
  note: string;
  title: string;
}

/** Everything about a group a card might show, worked out once so styles only decide how it looks. */
export interface GroupCardModel {
  id: number;
  kind: 'building' | 'facility' | 'boss' | 'office' | 'other';
  dept: Department | null;
  title: string;
  /** Says which group this is in a sentence, such as "the 5 Story Sellbot Building on Oak Street". */
  sentenceName: string;
  tags: string[];
  floors: number;
  stars: number;
  /** ToonHQ's square picture for the group. */
  image: string;
  /** Street, playground or Cog HQ. Empty when the group doesn't have one. */
  place: string;
  /** This kind of group is always in that place. */
  placeIsSet: boolean;
  playground: { id: string; name: string } | null;
  /** Whose Cog HQ `place` is in, if it is in one. */
  placeDept: Department | null;
  district: string;
  speedChatOnly: boolean;
  /** Toons in the district, when known. */
  population: number | null;
  invasion: { name: string; dept: Department; image: string; minutes: number | null } | null;
  /** Lawyers (CJ) or fires (CEO) for the current average suit. */
  bossReward: { count: number; kind: 'lawyers' | 'fires' } | null;
  promotion: PromotionProgress | null;
  seats: GroupSeat[];
  /** Index in seats of the group's leader, or -1. */
  leader: number;
  /** Null when the group has no limit. */
  max: number | null;
  open: number;
  full: boolean;
  /** You are in this group, or own it. */
  member: boolean;
  owner: boolean;
  /** You are in a different group, so ToonHQ won't let you join this one. */
  elsewhere: boolean;
  /** Waiting for ToonHQ to answer. */
  busy: 'join' | 'leave' | '';
  justJoined: boolean;
  messages: number;
  synced: boolean;
  note: string;
  toony: number;
  stinky: number;
  star: { className: string; color: string } | null;
}

export interface GroupCardContext {
  config: GroupCardConfig;
  /** Colors with Auto already resolved to light or dark. */
  colors: 'white' | 'light' | 'dark';
  /** The toon you have selected on ToonHQ. */
  me: ToonPicture | null;
  species: Record<string, { image: string; game: number }>;
}

/**
 * One look for the group cards. A style returns HTML and marks what can be
 * clicked; joining, leaving, updating and moving cards are handled for it:
 *   data-act="join" | "leave" | "open"  a button
 *   data-seats="2"                      joins with that many players
 *   data-boss-tip                       shows the Fires/Lawyers tooltip
 *   data-promo-tip                      the promotion progress; hovering its card shows the tooltip
 * Clicking anywhere else on the card opens ToonHQ's group window.
 */
export interface GroupCardStyle {
  css: string;
  /** Fonts the CSS uses that ToonHQ doesn't load: family name to a file in public/fonts. */
  fonts?: Record<string, string>;
  /** Classes for the card itself. */
  className(model: GroupCardModel, context: GroupCardContext): string;
  /** The card's contents. Escape anything that came from a player with esc(). */
  render(model: GroupCardModel, context: GroupCardContext): string;
  /** What pops up beside a card with a data-promo-tip element. */
  promotionTip?(model: GroupCardModel, context: GroupCardContext): string;
  /** The pointer or focus is on a seat (its number), the Join button (1), or neither (0). */
  preview?(card: HTMLElement, players: number): void;
  /** A picture inside the card failed to load. */
  imageFailed?(image: HTMLImageElement, context: GroupCardContext): void;
}
