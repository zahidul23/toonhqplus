import { GagButton as SharedGagButton, SosStars, SosCardImage } from './components/GagButton';
import { averageText, payoutRun } from '../lib/groupCards/payoutChart';
import type { FacilityId } from '../lib/groupCards/payouts';
import { PayoutHint } from './components/PayoutHint';
import type { GagTooltipContent } from './components/GagButton';
import { SelectedGagSlot } from './components/Cog/SelectedGagSlot';
import { CalculatorPortalProvider, useCalculatorPortal } from './components/CalculatorPortal';
import React, { Fragment, useEffect, useId, useMemo, useRef, useState, memo } from 'react';
import { createPortal } from 'react-dom';
import { staticUrl } from './calculatorAssets';
import {
  BLINKING, buildMeterTimeline, getBoilerPhase, meterFrame, sampleMeterTimeline, thresholdsForStars, timelineDuration,
  type MeterFrame, type RGB,
} from './bossMeter';
import { BADGE_DIGITS } from './boilerBadgeDigits';
import { DAMAGE_BONUS_KINDS } from './damageBonusKinds';
import { ONE_LINER_GAG_INDEX, ONE_LINERS, getOneLinerEffect, readStoredOneLinersShown, storeOneLinersShown } from './oneLiners';
import { gags as gagsConfig } from './gags';
import { CogCalculator } from './CogCalculator';
import { GagCalculator } from './GagCalculator';

import { AboutTabContent } from './AboutTab';
import { ToonTrackerTab } from './ToonTrackerTab';
import { getSetting, getSettings, setSetting } from './db';
import { normalizeToonOrderSetting } from './toonOrder';

// ─── Types ────────────────────────────────────────────────────────────────────

type InfoBookTab = 'facilities' | 'field_office' | 'boiler_calc' | 'cog_calc' | 'gag_calc' | 'bosses' | 'about' | 'toon_tracker' | 'reward_details' | 'toons';

type AllowedGagTrackId = 'throw' | 'squirt' | 'sound';
type BoilerRoundType = 'neutral' | 'fired_up' | 'defense' | 'meltdown';
type GagVariant = 'base' | 'organic' | 'sos' | 'oneliner';
type SelectedGagCell = { trackId: AllowedGagTrackId; gagIndex: number; variant: GagVariant } | null;

type FacilitySubtype = {
  name: string;
  payout: FacilityId;
  bossHealth: number;
  shortName: string;
};

type FacilityInfo = {
  id: string;
  title: string;
  rewardLabel: string;
  maxSkips: number;
  image: string;
  bossImage: string;
  cardBg: string;
  cardBorder: string;
  bossName: string;
  subtypes: FacilitySubtype[];
};

// ─── Constants ────────────────────────────────────────────────────────────────

// One-liners aren't released yet, so their controls stay hidden. The logic is kept for when they are.
const SHOW_ONE_LINERS = false;

const SELLBOT_DATA = {
  attacks: [
    { name: 'Tremor', scrap: '6 (+2)', steel: '15 (+8)', note: 'Base (+Overtime)' },
    { name: 'Hot Air', scrap: '7 (+2)', steel: '19 (+10)', note: 'Base (+Overtime)' },
    { name: 'Red Tape', scrap: '4 (+1)', steel: '15 (+8)', note: 'Base (+Overtime)' },
    { name: 'Finger Wag', scrap: '9 (+3)', steel: '22 (+11)', note: 'Base (+Overtime)' },
  ],
  specialMoves: [
    { name: 'Overtime', effect: 'Dmg Up / Time Down', note: '25-50% Dmg boost. Timer reduced by 25-32s.' },
    { name: 'Burnout', effect: 'DoT', note: '8 dmg per round (Steel only).' },
    { name: 'Field Promotion', effect: 'Fired Up', note: '+25-50% Dmg, -50% Defense for 1 round.' },
  ]
};

const CASHBOT_DATA = {
  attacks: [
    { name: 'Audit', coin: '6 (13)', bullion: '11 (23)', note: 'Base (Bull Market)' },
    { name: 'Synergy', coin: '7 (14)', bullion: '12 (24)', note: 'Base (Bull Market)' },
    { name: 'Market Crash', coin: '8 (16)', bullion: '13 (26)', note: 'Base (Bull Market)' },
    { name: 'Power Tie', coin: '5 (11)', bullion: '9 (19)', note: 'Base (Bull Market)' },
  ],
  specialMoves: [
    { name: 'Bear Market', effect: 'Gag Tax', note: 'Gags cost 2x. Toon Defense +50%.' },
    { name: 'Bull Market', effect: 'Dmg Up', note: '25-50% Dmg boost for Toons & Cogs.' },
    { name: 'Promoted', effect: 'Level Up', note: 'Cogs gain +1-2 levels.' },
    { name: 'Investment', effect: 'Heal / Attentive', note: '+25-50 HP. Reduces Lure to 1 turn.' },
  ]
};

const LAWBOT_DATA = {
  attacks: [
    { name: 'Rolodex', junior: 8, senior: 24 },
    { name: 'Restraining Order', junior: 11, senior: 29 },
    { name: 'Guilt Trip', junior: 10, senior: 27 },
    { name: 'Legalese', junior: 13, senior: 36 },
    { name: 'Shh!', junior: '25% Dmg', senior: '50% Dmg', note: 'Silence: Retaliates Sound dmg' },
  ],
  specialMoves: [
    { name: 'Witness Protection', effect: 'Gag Immunity', note: 'Immune to all damage until a cog is defeated.' },
    { name: 'Book Smart', effect: 'Dmg Up', note: '+15-30% Dmg. Reduces Lure to 1 turn.' },
    { name: 'Objection', effect: 'Gag Mandate', note: 'Must use Sound/Throw/Squirt/Drop or take dmg.' },
    { name: 'Objection Sustained', effect: 'Gag Ordinance', note: '15-25 dmg. Lockout 1 track (3-4 rounds).' },
  ]
};

const BOSSBOT_DATA = {
  attacks: [
    { name: 'Tee Off', fairway: 18, fringe: 23 },
    { name: 'Evil Eye', fairway: 19, fringe: 25 },
    { name: 'Head Shrink', fairway: 21, fringe: 28 },
    { name: 'Quake', fairway: 16, fringe: 21 },
    { name: 'Bogey', fairway: 'Special', fringe: 'Special', note: 'Delayed damage hit' },
    { name: 'Bunker Shot', fairway: '12-17', fringe: '17-22', note: 'Dmg ↑ per Cog defeated' },
  ],
  specialMoves: [
    { name: 'Setting Par', effect: 'Delayed Damage', note: '50/90 dmg (5 rounds). Dmg ↓ per Cog defeated.' },
    { name: 'Sandtrapped', effect: 'Gag Ordinance', note: 'Lockout last chosen track (1-2 rounds).' },
    { name: 'Overwork', effect: 'Attentive', note: 'Reduces Lure to 1 turn (1-2 rounds).' },
    { name: 'Penalty Stroke', effect: 'Defense Down', note: '20% per Cog defeated (up to 60%).' },
    { name: 'Driving Range', effect: 'Damage Up', note: '25-50% dmg boost during protection.' },
    { name: 'Swing Oil', effect: 'Heal', note: '+25-50 HP during protection.' },
  ]
};

const BOILER_CALC_ROUNDS = 17;
const BOILER_CALC_GAGS_PER_ROUND = 4;

const SOS_MOE = 'https://rendition.toontownrewritten.com/render/7401000001000000008b010e000e0e010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_SID = 'https://rendition.toontownrewritten.com/render/7401010101000b000b8b0101000101010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_BARB = 'https://rendition.toontownrewritten.com/render/7407020201011a011a0a1d17001717010400000000000000000000000000000000/portrait/128x128.webp';

// In attack order: Sound goes before Throw and Squirt.
const allowedGagTrackIds: AllowedGagTrackId[] = ['sound', 'throw', 'squirt'];
const SOS_SOUND_GAGS: Array<{ gagIndex: number; damage: number; image: string; name: string }> = [
  { gagIndex: 3, damage: 35, image: SOS_BARB, name: "Barbara Seville" },
  { gagIndex: 4, damage: 55, image: SOS_SID, name: "Sid Sonata" },
  { gagIndex: 5, damage: 75, image: SOS_MOE, name: "Moe Zart" },
];
const BOSSES_INFO = [
  {
    id: 'vp',
    title: 'Vice President (VP)',
    fullName: 'Vice President',
    shortName: 'VP',
    rewardLabel: 'SOS Cards',
    image: 'https://toonhq.org/static/assets/groups/large/vp.jpg',
    bossImage: 'https://toonhq.org/static/assets/groups/square/vp.jpg',
    cardBg: '#7b00ae',
    cardBorder: '#9d4edd',
    department: 'Sellbot',
    clickable: false,
    tiers: [],
  },
  {
    id: 'cfo',
    title: 'Chief Financial Officer (CFO)',
    fullName: 'Chief Financial Officer',
    shortName: 'CFO',
    rewardLabel: 'Unites',
    image: 'https://toonhq.org/static/assets/groups/large/cfo.jpg',
    bossImage: 'https://toonhq.org/static/assets/groups/square/cfo.jpg',
    cardBg: '#238b39',
    cardBorder: '#22c55e',
    department: 'Cashbot',
    clickable: false,
    tiers: [],
  },
  {
    id: 'cj',
    title: 'Chief Justice (CJ)',
    fullName: 'Chief Justice',
    shortName: 'CJ',
    rewardLabel: 'Cog Summons',
    image: 'https://toonhq.org/static/assets/groups/large/cj.jpg',
    bossImage: 'https://toonhq.org/static/assets/groups/square/cj.jpg',
    cardBg: '#2e5db1',
    cardBorder: '#60a5fa',
    department: 'Lawbot',
    tiers: [
      { tier: 1, cgv: '1-9', cgl: 'Bottom Feeder 1 - Bloodsucker 5', lawyers: 8, gavels: 4, evidence: 38, bonus: 'No', healed: 1 },
      { tier: 2, cgv: '10-18', cgl: 'Bloodsucker 6 - Ambulance Chaser 6', lawyers: 8, gavels: 5, evidence: 36, bonus: 'No', healed: 1 },
      { tier: 3, cgv: '19-26', cgl: 'Ambulance Chaser 7 - Spin Doctor 6', lawyers: 8, gavels: 5, evidence: 34, bonus: 'No', healed: 1 },
      { tier: 4, cgv: '27-35', cgl: 'Spin Doctor 7 - Legal Eagle 11', lawyers: 8, gavels: 6, evidence: 32, bonus: 'No', healed: 2 },
      { tier: 5, cgv: '36-43', cgl: 'Big Wig 8 - Big Wig 15', lawyers: 8, gavels: 6, evidence: 30, bonus: 'No', healed: 2 },
      { tier: 6, cgv: '44-52', cgl: 'Big Wig 16 - Big Wig 24', lawyers: 8, gavels: 7, evidence: 28, bonus: 'No', healed: 3 },
      { tier: 7, cgv: '53-60', cgl: 'Big Wig 25 - Big Wig 32', lawyers: 9, gavels: 7, evidence: 26, bonus: 'Yes', healed: 3 },
      { tier: 8, cgv: '61-69', cgl: 'Big Wig 33 - Big Wig 41', lawyers: 9, gavels: 8, evidence: 24, bonus: 'Yes', healed: 4 },
      { tier: 9, cgv: '70+', cgl: 'Big Wig 42+', lawyers: 10, gavels: 8, evidence: 22, bonus: 'Yes', healed: 4 },
    ],
    attacks: [
      { name: 'Bump', damage: 1, note: 'Bumping into CJ' },
      { name: 'Swipe', damage: 5, note: 'Near CJ' },
      { name: 'Jump', damage: 10, note: "CJ's shockwave slam" },
    ],
    moves: [
      { name: 'Contempt', effect: 'Jump', note: 'CJ yell initiates a jump' },
      { name: 'Stun Bonus', effect: 'Laff / Weight', note: 'All Cogs stunned = +10 Laff & Weight bonus' },
    ],
  },
  {
    id: 'ceo',
    title: 'Chief Executive Officer (CEO)',
    fullName: 'Chief Executive Officer',
    shortName: 'CEO',
    rewardLabel: 'Pink Slips',
    image: 'https://toonhq.org/static/assets/groups/large/ceo.jpg',
    bossImage: 'https://toonhq.org/static/assets/groups/square/ceo.jpg',
    cardBg: '#4a3728',
    cardBorder: '#8c5d3d',
    department: 'Bossbot',
    tiers: [
      { tier: 1, cgv: '1-16', cgl: 'Flunky 1 - Micromanager 4', timer: '270s', cogs: 'Head Hunter 10-11', tables: 8, cogsTable: 4, totalCogs: 40, slips: 3 },
      { tier: 2, cgv: '17-32', cgl: 'Micromanager 5 - Corp Raider 8', timer: '285s', cogs: 'Head Hunter / Corp Raider 10-12', tables: 9, cogsTable: 5, totalCogs: 50, slips: 4 },
      { tier: 3, cgv: '33-47', cgl: 'Corp Raider 9 - Big Cheese 19', timer: '300s', cogs: 'Corporate Raider 11-12', tables: 10, cogsTable: 6, totalCogs: 55, slips: 4 },
      { tier: 4, cgv: '48-62', cgl: 'Big Cheese 20 - Big Cheese 34', timer: '315s', cogs: 'Corp Raider / Big Cheese 11-13', tables: 12, cogsTable: 8, totalCogs: 60, slips: 5 },
      { tier: 5, cgv: '63+', cgl: 'Big Cheese 35+', timer: '330s', cogs: 'Big Cheese 12-14', tables: 13, cogsTable: 5, totalCogs: 65, slips: 5 },
    ],
    attacks: [
      { name: 'Swing', damage: 'Varies', note: 'Stream of golf balls' },
      { name: 'Throw Gears', damage: 'Varies', note: 'Targeted gear toss' },
      { name: 'Fore', damage: 'Varies', note: 'Giant golf ball waves' },
      { name: 'Reorganize', damage: 20, note: 'Destroy belt (Orange health)' },
      { name: 'Downsize', damage: 25, note: 'Destroy belt (Red health)' },
    ],
    moves: [
      { name: 'Banquet', effect: 'Oil Cans', note: 'Feed Cogs to avoid battle rounds' },
      { name: 'Seltzer', effect: 'Damage', note: 'Low: 6, Med: 12, High: 24' },
      { name: 'Golf', effect: 'Slowing', note: 'Slow down CEO treadmill' },
    ],
  },
];

const FACILITIES_INFO: FacilityInfo[] = [
  {
    id: 'sellbot',
    title: 'Sellbot Factory',
    rewardLabel: 'Merits',
    maxSkips: 6,
    bossName: 'Factory Foreman',
    image: 'https://toonhq.org/static/assets/groups/large/factory.jpg',
    bossImage: '/images/foreman.webp',
    cardBg: '#7b00ae',
    cardBorder: '#9d4edd',
    subtypes: [
      { name: 'Scrap Factory', payout: 'scrap', bossHealth: 250, shortName: 'Scrap' },
      { name: 'Steel Factory', payout: 'steel', bossHealth: 750, shortName: 'Steel' },
    ],
  },
  {
    id: 'cashbot',
    title: 'Cashbot Mint',
    rewardLabel: 'Cogbucks',
    maxSkips: 2,
    bossName: 'Mint Auditor',
    image: 'https://toonhq.org/static/assets/groups/large/mint.jpg',
    bossImage: '/images/auditor.webp',
    cardBg: '#238b39',
    cardBorder: '#22c55e',
    subtypes: [
      { name: 'Coin Mint', payout: 'coin', bossHealth: 750, shortName: 'Coin' },
      { name: 'Bullion Mint', payout: 'bullion', bossHealth: 1150, shortName: 'Bullion' },
    ],
  },
  {
    id: 'lawbot',
    title: 'Lawbot DA Office',
    rewardLabel: 'Jury Notices',
    maxSkips: 2,
    bossName: 'Office Clerk',
    image: 'https://toonhq.org/static/assets/groups/large/da.jpg',
    bossImage: '/images/clerk.webp',
    cardBg: '#2e5db1',
    cardBorder: '#60a5fa',
    subtypes: [
      { name: 'Junior Wing', payout: 'junior', bossHealth: 1100, shortName: 'Junior' },
      { name: 'Senior Wing', payout: 'senior', bossHealth: 1500, shortName: 'Senior' },
    ],
  },
  {
    id: 'bossbot',
    title: 'Bossbot Golf Course',
    rewardLabel: 'Stock Options',
    maxSkips: 2,
    bossName: 'Club President',
    image: 'https://toonhq.org/static/assets/groups/large/golf.jpg',
    bossImage: '/images/president.webp',
    cardBg: '#4a3728',
    cardBorder: '#8c5d3d',
    subtypes: [
      { name: 'The First Fairway', payout: 'fairway', bossHealth: 1300, shortName: 'Fairway' },
      { name: 'The Final Fringe', payout: 'fringe', bossHealth: 1750, shortName: 'Fringe' },
    ],
  },
];

const FIELD_OFFICE_INFO = {
  boilerHpByStar: [
    { stars: '1-star', hp: '4000' },
    { stars: '2-star', hp: '4500' },
    { stars: '3-star', hp: '5000' },
    { stars: '4-star', hp: '5500' },
  ],
  keyAttacks: [
    { name: 'Under Pressure', summary: '25 / 30 / 35 / 40 base damage by stars.' },
    { name: 'Heated Discussion', summary: '20 / 24 / 28 / 32 base damage by stars.' },
    { name: 'Slow Burn', summary: 'DoT attack that scales with star level.' },
    { name: 'Stamp of Disapproval', summary: 'Heavy hit: 50 / 70 / 80 / 90 damage.' },
  ],
  keySpecialMoves: [
    { name: 'Promoted', summary: 'Cogs gain +1 / +2 / +2 / +3 levels.' },
    { name: 'Pay Raise', summary: 'Cogs gain +60 / +80 / +100 / +125 health.' },
    { name: 'Market Research', summary: 'Defense and accuracy buffs increase with stars.' },
    { name: 'Retention Plan', summary: 'Removes Lure from lured Cogs.' },
    { name: 'Quality Control', summary: 'Gag Ordinance lockout lasts 1 to 4 rounds.' },
  ],
} as const;

// ─── Pure helpers ─────────────────────────────────────────────────────────────

function getBoilerRoundType(roundIndex: number, stars: number): BoilerRoundType {
  if (stars < 4) {
    if (roundIndex < 2) return 'neutral';
    const pos = (roundIndex - 2) % 6;
    return pos < 3 ? 'fired_up' : 'defense';
  } else {
    const pos = roundIndex % 6;
    return pos < 3 ? 'fired_up' : 'defense';
  }
}

function getBoilerRoundDamage(
  round: SelectedGagCell[],
  roundType: BoilerRoundType,
  getCellDamage: (cell: SelectedGagCell) => number,
): { tracks: TrackRoundDamage[]; total: number } {
  const counts: Record<AllowedGagTrackId, number> = { throw: 0, squirt: 0, sound: 0 };
  const trackBaseDamages: Record<AllowedGagTrackId, number> = { throw: 0, squirt: 0, sound: 0 };

  for (const cell of round) {
    if (!cell) continue;
    const cellBase = getCellDamage(cell);
    if (!cellBase) continue;
    counts[cell.trackId]++;
    trackBaseDamages[cell.trackId] += cellBase;
  }

  const isFiredUp = roundType === 'fired_up' || roundType === 'meltdown';
  // The Conch Shell's Toon Damage Up boosts every gag this round, Sound included.
  const damageUp = Math.max(0, ...round.map((cell) =>
    cell?.variant === 'oneliner' ? ONE_LINERS[cell.trackId]?.damageUp ?? 0 : 0
  ));

  const tracks: TrackRoundDamage[] = [];
  let total = 0;
  for (const trackId of allowedGagTrackIds) {
    const base = trackBaseDamages[trackId];
    if (!base) continue;
    const track: TrackRoundDamage = {
      trackId,
      base,
      sameGag: counts[trackId] > 1 ? Math.ceil(base * 0.2) : 0,
      firedUp: isFiredUp ? Math.ceil(base * 0.5) : 0,
      damageUp: damageUp > 0 ? Math.ceil(base * damageUp) : 0,
    };
    tracks.push(track);
    total += track.base + track.sameGag + track.firedUp + track.damageUp;
  }

  return { tracks, total };
}

function clampNumber(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getExtensionImageUrl(path: string): string {
  const cleanPath = path.replace(/^\/+/, '');
  if (typeof browser !== 'undefined' && (browser.runtime as any)) {
    return (browser.runtime as any).getURL(cleanPath);
  }
  return `/${cleanPath}`;
}

function getFacilityColorConfig(facilityId: string) {
  switch (facilityId) {
    case 'sellbot':
      return { color: 'text-purple-400', dot: 'bg-purple-500' };
    case 'cashbot':
      return { color: 'text-emerald-400', dot: 'bg-emerald-500' };
    case 'lawbot':
      return { color: 'text-blue-400', dot: 'bg-blue-500' };
    case 'bossbot':
      return { color: 'text-amber-400', dot: 'bg-amber-500' };
    default:
      return { color: 'text-blue-400', dot: 'bg-blue-500' };
  }
}

// ─── Shared primitive components ──────────────────────────────────────────────

// The Boiler's boss panel, laid out like the game's
// (phase_5/models/gui/ttr_m_gui_bat_bossGUI.bam). Positions are the model's
// x/z units; ToonCalc's scripts/export-boiler-panel.py exports the artwork.

type PanelRect = [x0: number, x1: number, z0: number, z1: number];

const PANEL_LEFT = -9.965;
const PANEL_TOP = 3.005;
const PANEL_WIDTH = 9.925 - PANEL_LEFT;
const PANEL_HEIGHT = PANEL_TOP - -2.91;

const PANEL_BASE: PanelRect = [-9.48, 9.925, -1.99, 2.74];
const HEAD_FRAME: PanelRect = [-9.965, -4.12, -1.92, 3.005];
const METER_BASE: PanelRect = [-5.575, 9.25, -0.12, 2.395];
const METER_FRAME: PanelRect = [-5.305, 8.98, 0.22, 2.155];
// One star per difficulty level, centered on the panel's star locators.
const STAR_X = [-3.1675, -1.6675, -0.1675, 1.3325, 2.8325];
const STAR_Z = -0.575;
const STAR_HALF_WIDTH = 0.7925;
const STAR_HALF_HEIGHT = 0.765;
// The phase badge hangs from its locator. Its turn count is centered at the
// badge's lower left, on a baseline at (BADGE_TURNS_X, BADGE_TURNS_Z), in the
// game's sign font at BADGE_TURNS_SCALE.
const BADGE_X = 6.2475;
const BADGE_Z = 0.4103;
const BADGE_TURNS_X = -1.5;
const BADGE_TURNS_Z = -2.5;
const BADGE_TURNS_SCALE = 2;
const BADGE: PanelRect = [BADGE_X - 1.9875, BADGE_X + 1.9875, BADGE_Z - 3.3203, BADGE_Z + 0.1947];
const PHASE_BADGES: Partial<Record<BoilerRoundType, string>> = {
  fired_up: '/images/boiler/phase-fired-up.webp',
  defense: '/images/boiler/phase-defensive-strategy.webp',
  meltdown: '/images/boiler/phase-meltdown.webp',
};
const BADGE_NAMES: Partial<Record<BoilerRoundType, string>> = {
  fired_up: 'Fired Up', defense: 'Defensive Strategy', meltdown: 'Meltdown',
};

// The fill card's bottom and top edges as [x, z, u]. Its texture is white
// up to u = 0.5, and the game slides it left so only the remaining fraction
// of the card stays white, which keeps the cut parallel to the slanted ends.
type EdgePoint = [number, number, number];
const FILL_BOTTOM: EdgePoint[] = [[-4.1574, 0.5503, 0.0009], [2.0494, 0.4409, 0.248], [8.2562, 0.3315, 0.4952]];
const FILL_TOP: EdgePoint[] = [[-4.0946, 1.7854, 0.0009], [2.3109, 1.9179, 0.248], [8.7164, 2.0504, 0.4952]];
// The HP readout's center: the middle of the fill card.
const HP_TEXT_X = (FILL_BOTTOM[0][0] + FILL_TOP[0][0] + FILL_BOTTOM[2][0] + FILL_TOP[2][0]) / 4;
const HP_TEXT_Z = (FILL_BOTTOM[1][1] + FILL_TOP[1][1]) / 2;

function toPanelSvg([x, z]: [number, number]) {
  return `${(x - PANEL_LEFT).toFixed(4)},${(PANEL_TOP - z).toFixed(4)}`;
}

function panelSvgRect([x0, x1, z0, z1]: PanelRect) {
  return { x: x0 - PANEL_LEFT, y: PANEL_TOP - z1, width: x1 - x0, height: z1 - z0 };
}

/** The edge's points up to texture coordinate `u`, ending exactly at `u`. */
function edgeUpTo(edge: EdgePoint[], u: number): [number, number][] {
  const points: [number, number][] = [[edge[0][0], edge[0][1]]];
  for (let i = 1; i < edge.length; i++) {
    const [x0, z0, u0] = edge[i - 1];
    const [x1, z1, u1] = edge[i];
    if (u >= u1) { points.push([x1, z1]); continue; }
    const t = (u - u0) / (u1 - u0);
    points.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    break;
  }
  return points;
}

function fillPoints(fraction: number) {
  const u = Math.min(0.5 * fraction, FILL_BOTTOM[FILL_BOTTOM.length - 1][2]);
  return [...edgeUpTo(FILL_BOTTOM, u), ...edgeUpTo(FILL_TOP, u).reverse()].map(toPanelSvg).join(' ');
}

/** The turn count's digit images, centered on its baseline like the game's text. */
function turnsGlyphs(text: string) {
  const digits = [...text].filter(digit => BADGE_DIGITS[digit]);
  const width = digits.reduce((sum, digit) => sum + BADGE_DIGITS[digit].advance, 0);
  const originX = BADGE_X + BADGE_TURNS_X;
  const originZ = BADGE_Z + BADGE_TURNS_Z;
  let pen = -width / 2;
  return digits.map(digit => {
    const { advance, left, right, bottom, top } = BADGE_DIGITS[digit];
    const rect: PanelRect = [
      originX + (pen + left) * BADGE_TURNS_SCALE, originX + (pen + right) * BADGE_TURNS_SCALE,
      originZ + bottom * BADGE_TURNS_SCALE, originZ + top * BADGE_TURNS_SCALE,
    ];
    pen += advance;
    return { digit, rect };
  });
}

function rgb([r, g, b]: RGB) {
  return `rgb(${r} ${g} ${b})`;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Plays the game's drain animation whenever `remaining` changes. */
function useAnimatedMeter(remaining: number, max: number, stars: number) {
  const thresholds = thresholdsForStars(stars);
  const [frame, setFrame] = useState<MeterFrame>(() => meterFrame(remaining, max, thresholds));
  const shown = useRef({ hp: remaining, max, stars });

  useEffect(() => {
    const previous = shown.current;
    // A new star level is a different Boiler, so jump straight to it.
    if (previous.max !== max || previous.stars !== stars || prefersReducedMotion()) {
      shown.current = { hp: remaining, max, stars };
      setFrame(meterFrame(remaining, max, thresholds));
      return;
    }
    const timeline = buildMeterTimeline(previous.hp, remaining, max, thresholds);
    if (!timeline.length) return;
    const duration = timelineDuration(timeline);
    const start = performance.now();
    let request = 0;
    const step = (now: number) => {
      const time = Math.min(duration, (now - start) / 1000);
      const next = sampleMeterTimeline(timeline, time, max, thresholds);
      shown.current = { hp: next.hp, max, stars };
      setFrame(next);
      if (time < duration) request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    // More damage mid-drain starts a new drain from where the meter is.
    return () => cancelAnimationFrame(request);
  }, [remaining, max, stars, thresholds]);

  return frame;
}

const MultiLayerBoilerHealthBar = memo(({ remaining, max, stars, phase, phaseTurns, className }: {
  remaining: number;
  max: number;
  stars: number;
  /** The phase badge to show: the current round's type. */
  phase?: BoilerRoundType | null;
  /** Rounds left in the phase, shown on the badge (not for Meltdown). */
  phaseTurns?: number;
  className?: string;
}) => {
  const safeMax = Math.max(0, max);
  const safeRemaining = clampNumber(remaining, 0, safeMax);
  const frame = useAnimatedMeter(safeRemaining, safeMax, stars);
  const shadowId = `boiler-hp-shadow-${useId().replace(/:/g, '')}`;
  const badge = phase ? PHASE_BADGES[phase] : undefined;
  const showTurns = !!badge && phase !== 'meltdown' && !!phaseTurns && phaseTurns > 0;
  const label = `Boiler health: ${safeRemaining} of ${safeMax}`
    + (phase && BADGE_NAMES[phase] ? `. ${BADGE_NAMES[phase]}${showTurns ? `, ${phaseTurns} rounds left` : ''}` : '');

  return (
    <div className={`relative ${className ?? 'w-[340px]'}`} style={{ aspectRatio: `${PANEL_WIDTH} / ${PANEL_HEIGHT}` }}>
      <svg viewBox={`0 0 ${PANEL_WIDTH} ${PANEL_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={label}>
        <image href={staticUrl('/images/boiler/panel-base.webp')} {...panelSvgRect(PANEL_BASE)} preserveAspectRatio="none" />
        {STAR_X.slice(0, Math.max(0, Math.min(STAR_X.length, stars))).map(x => (
          <image
            key={x}
            href={staticUrl('/images/boiler/star.webp')}
            {...panelSvgRect([x - STAR_HALF_WIDTH, x + STAR_HALF_WIDTH, STAR_Z - STAR_HALF_HEIGHT, STAR_Z + STAR_HALF_HEIGHT])}
            preserveAspectRatio="none"
          />
        ))}
        {badge && <image href={staticUrl(badge)} {...panelSvgRect(BADGE)} preserveAspectRatio="none" />}
        <image href={staticUrl('/images/boiler/health-meter-base.webp')} {...panelSvgRect(METER_BASE)} preserveAspectRatio="none" />
        <polygon points={fillPoints(1)} fill={rgb(frame.backColor)} />
        {frame.fraction > 0 && (
          <polygon
            points={fillPoints(frame.fraction)}
            fill={rgb(frame.fillColor)}
            className={frame.layer === BLINKING ? 'boiler-health-blink' : undefined}
          />
        )}
        <image href={staticUrl('/images/boiler/health-meter-frame.webp')} {...panelSvgRect(METER_FRAME)} preserveAspectRatio="none" />
        <image href={staticUrl('/images/boiler/head.webp')} {...panelSvgRect(HEAD_FRAME)} preserveAspectRatio="none" />
        {showTurns && turnsGlyphs(String(phaseTurns)).map(({ digit, rect }, index) => (
          <image key={index} href={staticUrl(`/images/boiler/turns-${digit}.webp`)} {...panelSvgRect(rect)} preserveAspectRatio="none" />
        ))}
        <defs>
          <filter id={shadowId} x="-10%" y="-40%" width="120%" height="180%">
            <feDropShadow dx="0" dy="0.07" stdDeviation="0.07" floodColor="#000" floodOpacity="0.75" />
          </filter>
        </defs>
        {/* Centered on the fill, between the slanted ends. */}
        <text
          x={HP_TEXT_X - PANEL_LEFT}
          y={PANEL_TOP - HP_TEXT_Z}
          fontSize={0.82}
          fontWeight={800}
          letterSpacing={0.02}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#fff"
          stroke="rgb(0 0 0 / 0.55)"
          strokeWidth={0.1}
          strokeLinejoin="round"
          paintOrder="stroke"
          filter={`url(#${shadowId})`}
          style={{ fontVariantNumeric: 'tabular-nums' }}
          aria-hidden="true"
        >
          {Math.round(frame.hp)}<tspan fillOpacity={0.75} dx={0.12}>/</tspan><tspan dx={0.12}>{safeMax}</tspan>
        </text>
      </svg>
    </div>
  );
});

function DamageBadge({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-md border border-white/10 bg-black/40 px-1.5 py-0.5 text-[10px] font-black tabular-nums text-white/90 ${className}`}>
      {value}
    </span>
  );
}

// ─── Icons ────────────────────────────────────────────────────────────────────

export function BookIcon({ width = 16, height = 16, className = '', isOpen }: { width?: number; height?: number; className?: string; isOpen?: boolean | null }) {
  if (isOpen === true) {
    return (
      <div className='book-opened' />
    );
  }
  if (isOpen === false) {
    return (
      <div className='book-closed' />
    );
  }
  return (
    <img src={getExtensionImageUrl('images/Shticker_Book.webp')} alt="Book" width={48} height={48} className={className} />
  )
}

function StarIcon({ className = '', size = 10 }: { className?: string; size?: number | string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2l2.4 6.9H22l-5.9 4.3 2.3 6.8L12 15.9 5.6 20l2.3-6.8L2 8.9h7.6L12 2z" />
    </svg>
  );
}

function XIcon({ width = 10, height = 10 }: { width?: number; height?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

// ─── Gag button ───────────────────────────────────────────────────────────────

type GagButtonProps = {
  imageSrc: string;
  imageAlt: string;
  imageScale?: number;
  color: string;
  title: string;
  tooltipContent?: GagTooltipContent;
  stars?: number;
  disabled?: boolean;
  onClick: () => void;
  overlayBottomRight?: React.ReactNode;
};

const GagButton = memo(({ imageSrc, imageAlt, imageScale, color, title, tooltipContent, stars, disabled = false, onClick, overlayBottomRight }: GagButtonProps) => (
  <div className="boiler-gag relative min-w-0">
    <SharedGagButton imageSrc={imageSrc} imageAlt={imageAlt} imageScale={imageScale} color={color} title={title}
      tooltipContent={tooltipContent} stars={stars} disabled={disabled} onClick={onClick} />
    {/* Outside the button so the .gag-btn-base img sizing doesn't stretch the badge. */}
    {overlayBottomRight && (
      <div className="pointer-events-none absolute -top-1.5 -right-1.5 z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
        {overlayBottomRight}
      </div>
    )}
  </div>
));

// ─── Boiler Calculator subcomponents ──────────────────────────────────────────

type GagTrack = {
  id: AllowedGagTrackId;
  name: string;
  color: string;
  gags: Array<{ name: string; image: string; base: number; organic?: number }>;
};

/** One track's damage in a round: its gags' base damage plus each bonus. */
type TrackRoundDamage = {
  trackId: AllowedGagTrackId;
  base: number;
  sameGag: number;
  firedUp: number;
  damageUp: number;
};

type SelectGag = (trackId: AllowedGagTrackId, gagIndex: number, variant: GagVariant) => void;

/**
 * Tooltip for a gag in the picker or a round slot. The boiler never misses and
 * is a single target, so accuracy and one-liner splash are left out; only the
 * Conch Shell's Damage Up changes its damage.
 */
function getBoilerGagTooltip(track: GagTrack, gagIndex: number, variant: GagVariant): GagTooltipContent | undefined {
  if (variant === 'oneliner') {
    const oneLiner = ONE_LINERS[track.id];
    if (!oneLiner) return;
    return { name: oneLiner.name, damage: oneLiner.damage, description: oneLiner.damageUp ? getOneLinerEffect(oneLiner) : undefined };
  }
  if (variant === 'sos') {
    const sos = SOS_SOUND_GAGS.find((card) => card.gagIndex === gagIndex);
    return sos && { name: sos.name, damage: sos.damage };
  }
  const gag = track.gags[gagIndex];
  if (!gag) return;
  return variant === 'organic'
    ? { name: `Organic ${gag.name}`, damage: gag.organic ?? gag.base }
    : { name: gag.name, damage: gag.base };
}

function OneLinersToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  const label = shown ? 'Hide One-Liners' : 'Show One-Liners';
  return (
    <button type="button" onClick={onToggle} aria-label={label} aria-pressed={shown}
      title={shown ? 'Hide the unreleased one-liner gags' : 'Show the unreleased one-liner gags'}
      className={`group -my-2 flex shrink-0 cursor-pointer items-center gap-2 text-[11px] font-black uppercase tracking-wide transition-colors hover:text-white ${shown ? 'text-white/50' : 'text-emerald-200'}`}>
      <img src={staticUrl('/external/static/assets/gags/oneliner/one_liners.webp')} alt=""
        className={`h-10 w-10 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] transition-transform group-hover:scale-110 group-active:scale-95 ${shown ? 'opacity-60 group-hover:opacity-100' : ''}`} />
      {label}
    </button>
  );
}

/** The row above the tracks: one-liners from the left, SOS Sound cards from the right. */
function SpecialGagsRow({
  gagTracks,
  activeCell,
  isSosUsedInRound,
  onSelectGag,
  isFinished,
  oneLinersShown,
  oneLinerRevealKey,
}: {
  gagTracks: GagTrack[];
  activeCell: { round: number; slot: number };
  isSosUsedInRound: (round: number, gagIndex: number) => boolean;
  onSelectGag: SelectGag;
  isFinished: boolean;
  oneLinersShown: boolean;
  /** Bumped when the one-liners are revealed, so they pop in; 0 skips the animation. */
  oneLinerRevealKey: number;
}) {
  const soundTrack = gagTracks.find((track) => track.id === 'sound');
  const cols = soundTrack?.gags.length ?? 7;
  const spacerCount = Math.max(0, cols - gagTracks.length - SOS_SOUND_GAGS.length);
  const spacer = (key: string) => <div key={key} aria-hidden="true" className="gag-btn-base invisible" />;

  return (
    <div className="flex gap-1 px-1">
      {gagTracks.map((track, trackIdx) => {
        const oneLiner = ONE_LINERS[track.id];
        if (!oneLinersShown || !oneLiner) return spacer(`one-liner-${track.id}`);
        return (
          <div key={`one-liner-${track.id}-${oneLinerRevealKey}`} className={oneLinerRevealKey ? 'one-liner-pop' : undefined}
            style={oneLinerRevealKey ? { animationDelay: `${trackIdx * 45}ms` } : undefined}>
            <GagButton
              imageSrc={staticUrl(`/external/static/assets/gags/${oneLiner.image}`)}
              imageAlt={oneLiner.name}
              imageScale={oneLiner.imageScale}
              color={track.color}
              title={`${oneLiner.name} (${oneLiner.damage})`}
              tooltipContent={getBoilerGagTooltip(track, ONE_LINER_GAG_INDEX, 'oneliner')}
              disabled={isFinished}
              onClick={() => onSelectGag(track.id, ONE_LINER_GAG_INDEX, 'oneliner')}
            />
          </div>
        );
      })}
      {Array.from({ length: spacerCount }, (_, i) => spacer(`spacer-${i}`))}
      {SOS_SOUND_GAGS.map((sos) => (
        <GagButton
          key={`sos-${sos.gagIndex}`}
          imageSrc={sos.image}
          imageAlt={sos.name}
          color={soundTrack?.color ?? '#64748b'}
          title={`${sos.name} (${sos.damage})`}
          tooltipContent={soundTrack && getBoilerGagTooltip(soundTrack, sos.gagIndex, 'sos')}
          disabled={isFinished || isSosUsedInRound(activeCell.round, sos.gagIndex)}
          onClick={() => onSelectGag('sound', sos.gagIndex, 'sos')}
          stars={sos.gagIndex}
        />
      ))}
    </div>
  );
}

function GagTrackPicker({
  track,
  onSelectGag,
  isFinished,
}: {
  track: GagTrack;
  onSelectGag: SelectGag;
  isFinished: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 px-1">
      {/* Base gags row */}
      <div className="flex gap-1">
        {track.gags.map((gag, idx) => (
          <GagButton
            key={`${track.id}-${gag.name}`}
            imageSrc={`https://toonhq.org/static/assets/gags/${gag.image}`}
            imageAlt={gag.name}
            color={track.color}
            title={`${gag.name} (${gag.base})`}
            tooltipContent={getBoilerGagTooltip(track, idx, 'base')}
            disabled={isFinished}
            onClick={() => onSelectGag(track.id, idx, 'base')}
          />
        ))}
      </div>

      {/* Organic gags row */}
      <div className="flex gap-1">
        {track.gags.map((gag, idx) => (
          <GagButton
            key={`${track.id}-${gag.name}-organic`}
            imageSrc={`https://toonhq.org/static/assets/gags/${gag.image}`}
            imageAlt={`${gag.name} organic`}
            color={track.color}
            title={`${gag.name} (Organic ${gag.organic ?? gag.base})`}
            tooltipContent={getBoilerGagTooltip(track, idx, 'organic')}
            disabled={isFinished}
            onClick={() => onSelectGag(track.id, idx, 'organic')}
            overlayBottomRight={
              <img
                src="https://toonhq.org/static/assets/gags/ttr/organic.webp"
                alt="Organic"
                draggable="false"
                className="h-5 w-5 object-contain"
              />
            }
          />
        ))}
      </div>
    </div>
  );
}

function StarSelector({ stars, onSetStars }: { stars: number; onSetStars: (n: 1 | 2 | 3 | 4) => void }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayStars = hovered ?? stars;

  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHovered(null)}>
      {([1, 2, 3, 4] as const).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onSetStars(n)}
          onMouseEnter={() => setHovered(n)}
          className="group relative flex items-center justify-center p-0.5 transition-transform active:scale-90 cursor-pointer"
          title={`${n}-star`}
        >
          <StarIcon
            size={24}
            className={`transition-colors duration-200 ${n <= displayStars
              ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.4)]'
              : 'text-white/10'
              }`}
          />
        </button>
      ))}
    </div>
  );
}

function BoilerInfoSection({ stars, onSetStars, maxHp }: { stars: number; onSetStars: (n: 1 | 2 | 3 | 4) => void; maxHp: number }) {
  const starIdx = stars - 1;
  const burnDmg = [10, 14, 18, 22][starIdx];
  const starsText = ['One Star', 'Two Star', 'Three Star', 'Four Star'][starIdx];

  const attacks = [
    { name: 'Under Pressure', firedUpMultiplier: 1.5, base: [25, 30, 35, 40][starIdx] },
    { name: 'Heated Discussion', firedUpMultiplier: 1.5, base: [20, 24, 28, 32][starIdx] },
    { name: 'Slow Burn', firedUpMultiplier: 1.5, base: [5, 7, 9, 11][starIdx] },
    { name: 'Stamp of Disapproval', firedUpMultiplier: 1, base: [50, 70, 80, 90][starIdx] },
  ];

  return (
    <div className="mb-2 rounded-xl bg-black/40 p-2.5">
      <div className="mb-2 flex items-center justify-between mx-1">
        <h4 className="text-base font-bold text-white">Boiler - {starsText}</h4>
        <StarSelector stars={stars} onSetStars={onSetStars} />
      </div>

      <div className="overflow-hidden rounded-lg border border-white/5 bg-black/30">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 font-black uppercase tracking-wider text-white/40">
              <th className="px-2 py-1">Attack</th>
              <th className="px-2 py-1 text-center">Base</th>
              <th className="px-2 py-1 text-center text-orange-400/80">Fired Up</th>
              <th className="px-2 py-1 text-center text-red-400">+ Burn</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {attacks.map((attack) => {
              const fired = Math.ceil(attack.base * attack.firedUpMultiplier);
              const firedBurn = fired + burnDmg;
              const showBase = starIdx !== 3 || attack.name === 'Stamp of Disapproval';
              const showFired = attack.firedUpMultiplier !== 1;
              return (
                <tr key={attack.name} className="hover:bg-white/5 transition-colors">
                  <td className="px-2 py-1 font-semibold text-white/80">{attack.name}</td>
                  <td className="px-2 py-1 text-center font-black text-white/60 tabular-nums">{showBase ? attack.base : ' - '}</td>
                  <td className="px-2 py-1 text-center font-black text-orange-300 tabular-nums">{showFired ? fired : ' - '}</td>
                  <td className="px-2 py-1 text-center font-black text-red-400 tabular-nums">
                    <span className='text-[9px]'>(+{burnDmg}) = </span> {firedBurn}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* <div className="mt-2 text-[9px] font-medium text-white text-right italic">
        *Burn damage for {stars}★: {burnDmg}
      </div> */}
    </div>
  );
}

function GagPickerPanel({
  stars,
  onSetStars,
  maxHp,
  gagTracks,
  activeCell,
  isSosUsedInRound,
  onSelectGag,
  isFinished,
  oneLinersShown,
  oneLinerRevealKey,
  onToggleOneLiners,
}: {
  stars: number;
  onSetStars: (n: 1 | 2 | 3 | 4) => void;
  maxHp: number;
  gagTracks: GagTrack[];
  activeCell: { round: number; slot: number };
  isSosUsedInRound: (round: number, gagIndex: number) => boolean;
  onSelectGag: SelectGag;
  isFinished: boolean;
  oneLinersShown: boolean;
  oneLinerRevealKey: number;
  onToggleOneLiners: () => void;
}) {
  return (
    <section className="rounded-xl flex flex-col min-h-0 h-full overflow-hidden">
      <BoilerInfoSection stars={stars} onSetStars={onSetStars} maxHp={maxHp} />

      <div className="min-h-0 rounded-xl flex flex-col p-1.5 overflow-hidden bg-black/40" >
        <div className="flex items-center justify-between gap-2 px-1.5 py-1">
          <div className="text-base font-bold text-white tabular-nums">
            Gag Picker (Round {activeCell.round + 1} · Gag {activeCell.slot + 1})
          </div>
          {SHOW_ONE_LINERS && <OneLinersToggle shown={oneLinersShown} onToggle={onToggleOneLiners} />}
        </div>
        <div className="overflow-y-auto custom-scrollbar p-1.5 space-y-3 rounded-lg">
          <SpecialGagsRow
            gagTracks={gagTracks}
            activeCell={activeCell}
            isSosUsedInRound={isSosUsedInRound}
            onSelectGag={onSelectGag}
            isFinished={isFinished}
            oneLinersShown={oneLinersShown}
            oneLinerRevealKey={oneLinerRevealKey}
          />
          {gagTracks.map((track) => (
            <GagTrackPicker
              key={track.id}
              track={track}
              onSelectGag={onSelectGag}
              isFinished={isFinished}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

type RoundStat = {
  roundType: BoilerRoundType;
  tracks: TrackRoundDamage[];
  total: number;
  rolling: number;
};

// A phase group is either a pair of { firedUp: number[]; defense: number[] }
// for the cyclic rounds, or a list of neutral round indices.
type PhaseGroup =
  | { kind: 'neutral'; rounds: number[] }
  | { kind: 'cycle'; firedUp: number[]; defense: number[] };

// The icons from the game's phase badges, without the badge.
const PHASE_ICONS: Partial<Record<BoilerRoundType, string>> = {
  fired_up: '/images/boiler/phase-icon-fired-up.webp',
  defense: '/images/boiler/phase-icon-defensive-strategy.webp',
  meltdown: '/images/boiler/phase-icon-meltdown.webp',
};

function RoundTypeIcon({ roundType }: { roundType: BoilerRoundType }) {
  const icon = PHASE_ICONS[roundType];
  if (!icon) return null;
  return (
    <img
      src={staticUrl(icon)}
      alt=""
      className={`h-5 w-6 object-contain drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]${roundType === 'meltdown' ? ' animate-pulse' : ''}`}
    />
  );
}

const RoundSlotButton = memo(({
  cell,
  slotIndex,
  roundIndex,
  gagTracks,
  activeCell,
  onSetActiveCell,
  onClearSlot,
}: {
  cell: SelectedGagCell;
  slotIndex: number;
  roundIndex: number;
  gagTracks: GagTrack[];
  activeCell: { round: number; slot: number };
  onSetActiveCell: (cell: { round: number; slot: number }) => void;
  onClearSlot: (round: number, slot: number) => void;
}) => {
  const isActive = activeCell.round === roundIndex && activeCell.slot === slotIndex;
  const track = cell ? gagTracks.find((t) => t.id === cell.trackId) : null;
  const oneLiner = cell?.variant === 'oneliner' ? ONE_LINERS[cell.trackId] : null;
  const gag = cell && track ? track.gags[cell.gagIndex] : null;

  const sosInfo = cell?.variant === 'sos' ? SOS_SOUND_GAGS.find(s => s.gagIndex === cell.gagIndex) : null;
  const imgSrc = sosInfo ? sosInfo.image : oneLiner ? staticUrl(`/external/static/assets/gags/${oneLiner.image}`) : gag ? `https://toonhq.org/static/assets/gags/${gag.image}` : null;
  const tooltip = cell && track ? getBoilerGagTooltip(track, cell.gagIndex, cell.variant) : undefined;

  const handleClick = () => {
    if (cell) {
      onClearSlot(roundIndex, slotIndex);
    } else {
      onSetActiveCell({ round: roundIndex, slot: slotIndex });
    }
  };

  return (
    <SelectedGagSlot
      content={tooltip}
      onClick={handleClick}
      className={`round-slot-btn group relative flex h-10 w-10 items-center justify-center rounded-md border transition-colors cursor-pointer ${isActive ? 'round-slot-active' : cell ? 'hover:brightness-75' : 'round-slot-empty'}`}
      style={cell && track ? { backgroundColor: track.color, borderColor: track.color } : {}}
    >
      {/* Fixed-size container so filled and empty slots are identical dimensions */}
      <div className="h-8 w-8 flex items-center justify-center">
        {imgSrc ? (cell?.variant === 'sos' ? <SosCardImage src={imgSrc} alt={tooltip?.name ?? 'SOS'} /> : (
          <img
            src={imgSrc}
            alt={tooltip?.name ?? 'Gag'}
            draggable="false"
            className="h-8 w-8 rounded-sm object-contain drop-shadow-md"
          />
        )) : (
          <span className="h-8 w-8 rounded-sm" />
        )}
      </div>
      {cell?.variant === 'organic' && (
        <div className="absolute -top-2 -right-2 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
          <img src="https://toonhq.org/static/assets/gags/ttr/organic.webp" alt="Organic" draggable="false" className="h-5 w-5 object-contain" />
        </div>
      )}
      {cell?.variant === 'sos' && <SosStars count={sosInfo?.gagIndex ?? 0} />}
    </SelectedGagSlot>
  );
});

const bonusColor = (id: string) => DAMAGE_BONUS_KINDS.find((kind) => kind.id === id)?.color;
// Bonus damage kinds in the round breakdown, in display order.
const ROUND_BONUS_KINDS = [
  { key: 'sameGag', label: 'Same-gag', color: bonusColor('same') },
  { key: 'firedUp', label: 'Fired Up', color: '#f87171' },
  { key: 'damageUp', label: 'Damage Up', color: bonusColor('damageUp') },
] as const;

const ROUND_TYPE_LABELS: Record<BoilerRoundType, string> = {
  neutral: 'Neutral round',
  fired_up: 'Fired Up round',
  defense: 'Defense round',
  meltdown: 'Meltdown round',
};

const getTrackTotal = (line: TrackRoundDamage) =>
  line.base + ROUND_BONUS_KINDS.reduce((sum, kind) => sum + line[kind.key], 0);

/** The round's damage, with a hover breakdown by track: base damage, then each bonus. */
function RoundDamage({ roundIndex, stats, gagTracks }: {
  roundIndex: number;
  stats: RoundStat;
  gagTracks: GagTrack[];
}) {
  const root = useCalculatorPortal();
  const [position, setPosition] = useState<{ left: number; top: number; below: boolean } | null>(null);
  if (!stats.total) return null;

  const show = (element: HTMLElement) => {
    const bounds = element.getBoundingClientRect();
    const below = window.innerHeight - bounds.bottom >= 180;
    setPosition({ below, left: bounds.right, top: below ? bounds.bottom + 6 : bounds.top - 6 });
  };
  const usedKinds = ROUND_BONUS_KINDS.filter((kind) => stats.tracks.some((track) => track[kind.key] > 0));

  return (
    <>
      <div className="boiler-round-damage cursor-default text-sm font-black tabular-nums text-red-300"
        onMouseEnter={(event) => show(event.currentTarget)} onMouseLeave={() => setPosition(null)}>
        -{stats.total}
      </div>
      {position && createPortal(
        <div role="tooltip" className="gag-calculator-tooltip pointer-events-none fixed z-[2147483647] w-max max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg border border-white/15 bg-[#02120a] text-left shadow-xl"
          style={{ left: position.left, top: position.top, transform: `translate(-100%, ${position.below ? '0' : '-100%'})` }}>
          <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-white/[0.04] px-3 py-2">
            <div className="leading-tight">
              <div className="text-sm font-black text-white">Round {roundIndex + 1} Damage</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">{ROUND_TYPE_LABELS[stats.roundType]}</div>
            </div>
            <div className="text-lg font-black tabular-nums text-red-300">-{stats.total}</div>
          </div>
          <div className="grid items-center gap-x-4 gap-y-1 px-3 py-2 text-right tabular-nums"
            style={{ gridTemplateColumns: `auto repeat(${usedKinds.length + 2}, auto)` }}>
            <span />
            <span className="text-[9px] font-black uppercase tracking-wider text-white/45">Base</span>
            {usedKinds.map((kind) => (
              <span key={kind.key} className="text-[9px] font-black uppercase tracking-wider" style={{ color: kind.color }}>{kind.label}</span>
            ))}
            <span className="text-[9px] font-black uppercase tracking-wider text-white/45">Total</span>
            {stats.tracks.map((line) => {
              const track = gagTracks.find((t) => t.id === line.trackId);
              return (
                <Fragment key={line.trackId}>
                  <span className="flex items-center gap-1.5 text-left text-xs font-black text-white">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: track?.color }} aria-hidden="true" />
                    {track?.name ?? line.trackId}
                  </span>
                  <span className="text-xs font-bold text-white/80">{line.base}</span>
                  {usedKinds.map((kind) => line[kind.key] > 0
                    ? <span key={kind.key} className="text-xs font-bold" style={{ color: kind.color }}>+{line[kind.key]}</span>
                    : <span key={kind.key} className="text-xs font-bold text-white/20">–</span>)}
                  <span className="text-xs font-black text-white">{getTrackTotal(line)}</span>
                </Fragment>
              );
            })}
            {stats.tracks.length > 1 && <>
              <span className="col-span-full my-0.5 h-px bg-white/10" />
              <span className="text-left text-[10px] font-black uppercase tracking-wider text-white/45">All</span>
              <span className="text-xs font-bold text-white/80">{stats.tracks.reduce((sum, line) => sum + line.base, 0)}</span>
              {usedKinds.map((kind) => (
                <span key={kind.key} className="text-xs font-bold" style={{ color: kind.color }}>+{stats.tracks.reduce((sum, line) => sum + line[kind.key], 0)}</span>
              ))}
              <span className="text-xs font-black text-red-300">{stats.total}</span>
            </>}
          </div>
        </div>, root)}
    </>
  );
}

function RoundRow({
  roundIndex,
  round,
  stats,
  activeCell,
  gagTracks,
  onSetActiveCell,
  onClearSlot,
  rowRef,
}: {
  roundIndex: number;
  round: SelectedGagCell[];
  stats: RoundStat;
  activeCell: { round: number; slot: number };
  gagTracks: GagTrack[];
  onSetActiveCell: (cell: { round: number; slot: number }) => void;
  onClearSlot: (round: number, slot: number) => void;
  rowRef: (el: HTMLDivElement | null) => void;
}) {
  const { roundType } = stats;
  const isActiveRound = activeCell.round === roundIndex;
  const isMeltdown = roundType === 'meltdown';

  // Clicking anywhere else on the row selects the round, at its first empty
  // slot. The slot buttons stay the way to pick a slot by keyboard.
  const selectRound = (event: React.MouseEvent) => {
    if (isActiveRound || (event.target as HTMLElement).closest('button')) return;
    const firstEmpty = round.findIndex(cell => !cell);
    onSetActiveCell({ round: roundIndex, slot: firstEmpty === -1 ? 0 : firstEmpty });
  };

  return (
    <div
      className={`round-row-container${isMeltdown ? ' round-row-meltdown' : ''}${isActiveRound ? ' round-row-active' : ' cursor-pointer'}`}
      ref={rowRef}
      onClick={selectRound}
    >
      <div className="flex items-center gap-[5px] p-[5px]">
        {/* Round number + icon */}
        <div className="w-7 shrink-0 flex flex-col items-center justify-center gap-1">
          <div className="boiler-round-number">{roundIndex + 1}</div>
          <RoundTypeIcon roundType={roundType} />
        </div>

        {/* Gag slots */}
        <div className="flex gap-1">
          {round.map((cell, slotIndex) => (
            // Earlier slots sit above later ones so top-right badges aren't covered.
            <div key={slotIndex} className="relative" style={{ zIndex: round.length - slotIndex }}>
              <RoundSlotButton
                cell={cell}
                slotIndex={slotIndex}
                roundIndex={roundIndex}
                gagTracks={gagTracks}
                activeCell={activeCell}
                onSetActiveCell={onSetActiveCell}
                onClearSlot={onClearSlot}
              />
            </div>
          ))}
        </div>

        {/* Damage this round, with a breakdown on hover */}
        <div className="ml-auto shrink-0 text-right w-[4em]">
          <RoundDamage roundIndex={roundIndex} stats={stats} gagTracks={gagTracks} />
        </div>
      </div>
    </div>
  );
}

type RoundRowsColumnProps = {
  rounds: number[];
  /** The phase's name. None for neutral rounds, which have no phase. */
  label?: string;
  /** The phase's color and badge. Neutral rounds have no badge in game. */
  phase: BoilerRoundType;
  grid: SelectedGagCell[][];
  roundStats: RoundStat[];
  activeCell: { round: number; slot: number };
  gagTracks: GagTrack[];
  onSetActiveCell: (cell: { round: number; slot: number }) => void;
  onClearSlot: (round: number, slot: number) => void;
  roundRowRefs: React.MutableRefObject<Array<HTMLDivElement | null>>;
};

function RoundRowsColumn({
  rounds, label, phase,
  grid, roundStats, activeCell, gagTracks,
  onSetActiveCell, onClearSlot, roundRowRefs,
}: RoundRowsColumnProps) {
  return (
    <div className={`boiler-phase-panel boiler-phase-panel--${phase} flex-1 p-1.5 space-y-1.5`}>
      {label && (
        <div className="boiler-phase-label">
          {PHASE_BADGES[phase] && <img src={staticUrl(PHASE_BADGES[phase])} alt="" className="h-5 w-auto" />}
          {label}
        </div>
      )}
      {rounds.map((roundIndex) => (
        <RoundRow
          key={roundIndex}
          roundIndex={roundIndex}
          round={grid[roundIndex]}
          stats={roundStats[roundIndex]}
          activeCell={activeCell}
          gagTracks={gagTracks}
          onSetActiveCell={onSetActiveCell}
          onClearSlot={onClearSlot}
          rowRef={(el) => { roundRowRefs.current[roundIndex] = el; }}
        />
      ))}
    </div>
  );
}

function RoundPhaseGroup({
  group, grid, roundStats, activeCell, gagTracks,
  onSetActiveCell, onClearSlot, roundRowRefs,
}: {
  group: PhaseGroup;
  grid: SelectedGagCell[][];
  roundStats: RoundStat[];
  activeCell: { round: number; slot: number };
  gagTracks: GagTrack[];
  onSetActiveCell: (cell: { round: number; slot: number }) => void;
  onClearSlot: (round: number, slot: number) => void;
  roundRowRefs: React.MutableRefObject<Array<HTMLDivElement | null>>;
}) {
  if (group.kind === 'neutral') {
    return (
      // Half width, like one phase column.
      <div className="flex w-[calc(50%-3px)]">
        <RoundRowsColumn
          rounds={group.rounds}
          phase="neutral"
          grid={grid}
          roundStats={roundStats}
          activeCell={activeCell}
          gagTracks={gagTracks}
          onSetActiveCell={onSetActiveCell}
          onClearSlot={onClearSlot}
          roundRowRefs={roundRowRefs}
        />
      </div>
    );
  }

  const firedUpMeltdownCount = group.firedUp.filter((i) => roundStats[i]?.roundType === 'meltdown').length;
  const defenseMeltdownCount = group.defense.filter((i) => roundStats[i]?.roundType === 'meltdown').length;
  const isFiredUpMeltdown = firedUpMeltdownCount > 0;
  const isDefenseMeltdown = defenseMeltdownCount > 0;
  const isFiredUpFullyMeltdown = firedUpMeltdownCount === group.firedUp.length;
  const isDefenseFullyMeltdown = defenseMeltdownCount === group.defense.length;
  const firedUpLabel = !isFiredUpMeltdown
    ? 'Fired Up'
    : isFiredUpFullyMeltdown ? 'Meltdown' : 'Fired Up - Meltdown';
  const defenseLabel = !isDefenseMeltdown
    ? 'Defense'
    : isDefenseFullyMeltdown ? 'Meltdown' : 'Defense - Meltdown';

  return (
    <div className="boiler-phase-group flex gap-1.5">
      <RoundRowsColumn
        rounds={group.firedUp}
        label={firedUpLabel}
        phase={isFiredUpFullyMeltdown ? 'meltdown' : 'fired_up'}
        grid={grid}
        roundStats={roundStats}
        activeCell={activeCell}
        gagTracks={gagTracks}
        onSetActiveCell={onSetActiveCell}
        onClearSlot={onClearSlot}
        roundRowRefs={roundRowRefs}
      />
      <RoundRowsColumn
        rounds={group.defense}
        label={defenseLabel}
        phase={isDefenseFullyMeltdown ? 'meltdown' : 'defense'}
        grid={grid}
        roundStats={roundStats}
        activeCell={activeCell}
        gagTracks={gagTracks}
        onSetActiveCell={onSetActiveCell}
        onClearSlot={onClearSlot}
        roundRowRefs={roundRowRefs}
      />
    </div>
  );
}

function RoundsPanel({
  stars,
  phaseGroups,
  grid,
  roundStats,
  activeCell,
  gagTracks,
  remainingHp,
  maxHp,
  roundRowRefs,
  roundsScrollRef,
  onSetActiveCell,
  onClearSlot,
  onClearAll,
}: {
  stars: number;
  phaseGroups: PhaseGroup[];
  grid: SelectedGagCell[][];
  roundStats: RoundStat[];
  activeCell: { round: number; slot: number };
  gagTracks: GagTrack[];
  remainingHp: number;
  maxHp: number;
  roundRowRefs: React.MutableRefObject<Array<HTMLDivElement | null>>;
  roundsScrollRef: React.MutableRefObject<HTMLDivElement | null>;
  onSetActiveCell: (cell: { round: number; slot: number }) => void;
  onClearSlot: (round: number, slot: number) => void;
  onClearAll: () => void;
}) {
  return (
    <section className="boiler-rounds rounded-xl bg-black/40 p-2 flex flex-col min-w-0 h-full relative">
      {/* Header: health bar */}
      <div className="boiler-rounds-header my-4 flex items-center justify-center relative">
        <div className="boiler-summary-health relative w-[380px] min-w-[260px] max-w-full">
          <MultiLayerBoilerHealthBar
            remaining={remainingHp}
            max={maxHp}
            stars={stars}
            {...getBoilerPhase(roundStats, remainingHp > 0 ? activeCell.round : -1)}
            className="w-full"
          />
        </div>
        <div className="absolute right-4 top-1/2 -translate-y-1/2">
          <button
            type="button"
            onClick={onClearAll}
            className="boiler-metal-btn boiler-metal-btn--danger"
            title="Clear gag choices"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Phase groups */}
      <div ref={roundsScrollRef} className="flex-1 overflow-y-auto custom-scrollbar px-2 space-y-2 max-h-[45em] border-radius-sm">
        {phaseGroups.map((group, idx) => (
          <RoundPhaseGroup
            key={idx}
            group={group}
            grid={grid}
            roundStats={roundStats}
            activeCell={activeCell}
            gagTracks={gagTracks}
            onSetActiveCell={onSetActiveCell}
            onClearSlot={onClearSlot}
            roundRowRefs={roundRowRefs}
          />
        ))}
      </div>
    </section>
  );
}

// ─── BoilerCalculator ─────────────────────────────────────────────────────────

function BoilerCalculator() {
  const [stars, setStars] = useState<1 | 2 | 3 | 4>(() => {
    try {
      const stored = localStorage.getItem('toonhqplus_boiler_calc_stars');
      if (stored) return parseInt(stored, 10) as 1 | 2 | 3 | 4;
    } catch (e) { }
    return 4;
  });

  const getInitialGrid = (s: number) => {
    const neutralCount = s < 4 ? 2 : 0;
    const cycleCount = 2 * 6; // 2 sets of 6 rounds
    const total = neutralCount + cycleCount;
    return Array.from({ length: total }, () =>
      Array.from({ length: BOILER_CALC_GAGS_PER_ROUND }, () => null)
    );
  };

  const [activeCell, setActiveCell] = useState<{ round: number; slot: number }>(() => {
    try {
      const stored = localStorage.getItem('toonhqplus_boiler_calc_active_cell');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (typeof parsed.round === 'number' && typeof parsed.slot === 'number') {
          return parsed;
        }
      }
    } catch (e) { }
    return { round: 0, slot: 0 };
  });
  const [grid, setGrid] = useState<SelectedGagCell[][]>(() => {
    try {
      const stored = localStorage.getItem('toonhqplus_boiler_calc_grid');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) { }

    let initStars = 4;
    try {
      const storedStars = localStorage.getItem('toonhqplus_boiler_calc_stars');
      if (storedStars) {
        const parsed = parseInt(storedStars, 10);
        if (!isNaN(parsed)) initStars = parsed;
      }
    } catch (e) { }
    return getInitialGrid(initStars);
  });
  const [lastAddedRound, setLastAddedRound] = useState<number | null>(null);
  // A calculation that already uses one-liners opens with them shown.
  const [oneLinersShown, setOneLinersShown] = useState(() => SHOW_ONE_LINERS && (readStoredOneLinersShown() || grid.some((round) => round.some((cell) => cell?.variant === 'oneliner'))));
  /** Bumped when the one-liners are revealed, so they pop in; 0 skips the animation. */
  const [oneLinerRevealKey, setOneLinerRevealKey] = useState(0);
  const roundRowRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const roundsScrollRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('toonhqplus_boiler_calc_stars', stars.toString());
    } catch (e) { }
  }, [stars]);

  useEffect(() => {
    try {
      localStorage.setItem('toonhqplus_boiler_calc_grid', JSON.stringify(grid));
    } catch (e) { }
  }, [grid]);

  useEffect(() => {
    try {
      localStorage.setItem('toonhqplus_boiler_calc_active_cell', JSON.stringify(activeCell));
    } catch (e) { }
  }, [activeCell]);

  // Reset grid when stars change
  const handleSetStars = (n: 1 | 2 | 3 | 4) => {
    setStars(n);
    setGrid(getInitialGrid(n));
    setActiveCell({ round: 0, slot: 0 });
    setLastAddedRound(null);
  };

  const phaseGroups = useMemo((): PhaseGroup[] => {
    const groups: PhaseGroup[] = [];
    const totalRounds = grid.length;
    if (stars < 4) {
      groups.push({ kind: 'neutral', rounds: [0, 1] });
      for (let i = 2; i < totalRounds; i += 6) {
        const firedUp = [i, i + 1, i + 2].filter((r) => r < totalRounds);
        const defense = [i + 3, i + 4, i + 5].filter((r) => r < totalRounds);
        if (firedUp.length || defense.length) groups.push({ kind: 'cycle', firedUp, defense });
      }
    } else {
      for (let i = 0; i < totalRounds; i += 6) {
        const firedUp = [i, i + 1, i + 2].filter((r) => r < totalRounds);
        const defense = [i + 3, i + 4, i + 5].filter((r) => r < totalRounds);
        if (firedUp.length || defense.length) groups.push({ kind: 'cycle', firedUp, defense });
      }
    }
    return groups;
  }, [stars, grid.length]);

  const gagTracks = useMemo(() => {
    return (gagsConfig as any[]).filter((t) => allowedGagTrackIds.includes(t.id)) as GagTrack[];
  }, []);

  const getCellDamage = (cell: SelectedGagCell): number => {
    if (!cell) return 0;
    if (cell.variant === 'oneliner') return ONE_LINERS[cell.trackId]?.damage ?? 0;
    const track = gagTracks.find((t) => t.id === cell.trackId);
    const gag = track?.gags?.[cell.gagIndex];
    if (!gag) return 0;
    if (cell.variant === 'sos') {
      if (cell.trackId !== 'sound') return gag.base ?? 0;
      const sos = SOS_SOUND_GAGS.find((s) => s.gagIndex === cell.gagIndex);
      return sos?.damage ?? gag.base ?? 0;
    }
    if (cell.variant === 'organic') return gag.organic ?? gag.base ?? 0;
    return gag.base ?? 0;
  };

  const toggleOneLiners = () => {
    const shown = !oneLinersShown;
    storeOneLinersShown(shown);
    setOneLinersShown(shown);
    if (shown) setOneLinerRevealKey((key) => key + 1);
  };

  const isSosUsedInRound = (roundIndex: number, gagIndex: number) => {
    return grid[roundIndex]?.some((cell) => cell?.variant === 'sos' && cell.trackId === 'sound' && cell.gagIndex === gagIndex);
  };

  const maxHp = useMemo(() => {
    const entry = FIELD_OFFICE_INFO.boilerHpByStar[stars - 1];
    return Number(String(entry.hp).replace(/,/g, '')) || 0;
  }, [stars]);

  const roundStats = useMemo(() => {
    let rolling = 0;
    const stats: RoundStat[] = [];
    const redThreshold = maxHp * 0.45;

    for (let i = 0; i < grid.length; i++) {
      const round = grid[i];
      let roundType = getBoilerRoundType(i, stars);

      if (stars === 4 && i > 0 && maxHp - stats[i - 1].rolling <= redThreshold) {
        roundType = 'meltdown';
      }

      const { tracks, total } = getBoilerRoundDamage(round, roundType, getCellDamage);

      rolling += total;
      stats.push({ roundType, tracks, total, rolling });
    }
    return stats;
  }, [grid, stars, maxHp, gagTracks]);

  const totalDamage = roundStats[roundStats.length - 1]?.rolling ?? 0;
  const remainingHp = clampNumber(maxHp - totalDamage, 0, maxHp);
  const isFinished = remainingHp <= 0;

  const selectGag = (trackId: AllowedGagTrackId, gagIndex: number, variant: GagVariant) => {
    if (isFinished) return;
    if (variant === 'sos' && trackId === 'sound' && isSosUsedInRound(activeCell.round, gagIndex)) return;

    setLastAddedRound(activeCell.round);

    setGrid((prev) => {
      let next = prev.map((r) => r.slice());
      next[activeCell.round][activeCell.slot] = { trackId, gagIndex, variant };

      // If we're in the last 6 rounds, append a new 6-round cycle
      if (activeCell.round >= next.length - 6) {
        const newCycle = Array.from({ length: 6 }, () =>
          Array.from({ length: BOILER_CALC_GAGS_PER_ROUND }, () => null)
        );
        next = [...next, ...newCycle];
      }

      return next;
    });

    setActiveCell((prev) => {
      const nextSlot = prev.slot + 1;
      if (nextSlot < BOILER_CALC_GAGS_PER_ROUND) return { round: prev.round, slot: nextSlot };

      let nextRound = prev.round + 1;
      const currentRoundType = roundStats[prev.round]?.roundType ?? getBoilerRoundType(prev.round, stars);
      const updatedRound = grid[prev.round].slice();
      updatedRound[prev.slot] = { trackId, gagIndex, variant };
      const rollingBeforeRound = prev.round > 0 ? roundStats[prev.round - 1]?.rolling ?? 0 : 0;
      const updatedRollingDamage = rollingBeforeRound
        + getBoilerRoundDamage(updatedRound, currentRoundType, getCellDamage).total;
      const nextRoundIsMeltdown = stars === 4 && maxHp - updatedRollingDamage <= maxHp * 0.45;

      if (currentRoundType !== 'defense' && currentRoundType !== 'meltdown' && !nextRoundIsMeltdown) {
        while (nextRound < grid.length && getBoilerRoundType(nextRound, stars) === 'defense') {
          nextRound++;
        }
      }
      // Since we just expanded the grid if needed, nextRound should be safe
      return { round: nextRound, slot: 0 };
    });
  };

  const clearSlot = (roundIndex: number, slotIndex: number) => {
    setActiveCell({ round: roundIndex, slot: slotIndex });
    setGrid((prev) => {
      const next = prev.map((r) => r.slice());
      next[roundIndex][slotIndex] = null;
      return next;
    });
  };

  const handleClearAll = () => {
    setGrid(getInitialGrid(stars));
    setActiveCell({ round: 0, slot: 0 });
    setLastAddedRound(null);
  };

  useEffect(() => {
    if (lastAddedRound == null) return;
    const el = roundRowRefs.current[lastAddedRound];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [lastAddedRound]);

  return (
    <div data-calculator-layout className="boiler-calc-container flex gap-3 h-full">
      <GagPickerPanel
        stars={stars}
        onSetStars={handleSetStars}
        maxHp={maxHp}
        gagTracks={gagTracks}
        activeCell={activeCell}
        isSosUsedInRound={isSosUsedInRound}
        onSelectGag={selectGag}
        isFinished={isFinished}
        oneLinersShown={oneLinersShown}
        oneLinerRevealKey={oneLinerRevealKey}
        onToggleOneLiners={toggleOneLiners}
      />
      <RoundsPanel
        stars={stars}
        phaseGroups={phaseGroups}
        grid={grid}
        roundStats={roundStats}
        activeCell={activeCell}
        gagTracks={gagTracks}
        remainingHp={remainingHp}
        maxHp={maxHp}
        roundRowRefs={roundRowRefs}
        roundsScrollRef={roundsScrollRef}
        onSetActiveCell={setActiveCell}
        onClearSlot={clearSlot}
        onClearAll={handleClearAll}
      />
    </div>
  );
}

// ─── Facilities tab subcomponents ─────────────────────────────────────────────

function FacilitySubtypeRow({ subtype, rewardLabel }: { subtype: FacilitySubtype; rewardLabel: string }) {
  const runs = [payoutRun(subtype.payout), payoutRun(subtype.payout, 'shorter')];
  const isFactory = runs[0].dept === 'sell';
  return (
    <div className='flex gap-2'>
      <div className="flex flex-1 justify-between gap-2 px-2 py-1.5 rounded-lg bg-black/20 border border-white/5">
        <p className="text-sm font-bold text-white">{subtype.name}</p>
        <p className="text-sm font-bold text-white/95 text-right">
          <PayoutHint runs={runs} focusable={false}>{averageText(isFactory ? runs : runs.slice(0, 1))} {rewardLabel}</PayoutHint>
        </p>
      </div>
      <div className="flex w-[160px] justify-center gap-2 px-2 py-1.5 rounded-lg bg-black/20 border border-white/5">
        <p className="text-sm font-bold text-white/95 text-center">{subtype.bossHealth} HP</p>
      </div>
    </div>
  );
}

function FacilityImages({
  facility,
  heightClass,
}: {
  facility: FacilityInfo;
  heightClass: string;
}) {
  const widthClass = heightClass.replace('h-', 'w-');
  return (
    <div className="mb-2 grid grid-cols-[1fr_auto] gap-2">
      <img src={facility.image} alt={facility.title} className={`${heightClass} w-full rounded-md border border-white/20 object-cover`} />
      <img src={getExtensionImageUrl(facility.bossImage)} alt={facility.bossName} className={`${heightClass} ${widthClass} rounded-md border border-white/20 bg-black/30 object-cover`} />
    </div>
  );
}

function FacilityCard({ facility, idx, onOpen }: { facility: FacilityInfo; idx: number; onOpen: (idx: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(idx)}
      className="group relative flex flex-col rounded-xl border p-3 text-white transition-all hover:brightness-110 hover:scale-[1.01] active:scale-[0.99] cursor-pointer text-left w-full shadow-lg"
      style={{
        background: `linear-gradient(180deg, ${facility.cardBg}ee 0%, ${facility.cardBg}c8 55%, #0f172abf 100%)`,
        borderColor: facility.cardBorder,
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-sm font-black uppercase tracking-tight">{facility.title}</h4>
        <div className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white/60 group-hover:bg-white/20 group-hover:text-white transition-colors">
          View Details
        </div>
      </div>
      <FacilityImages facility={facility} heightClass="h-40" />
      <div className="mt-2 w-full space-y-1.5">
        {facility.subtypes.map((subtype) => (
          <div key={subtype.name} className="">
            <FacilitySubtypeRow subtype={subtype} rewardLabel={facility.rewardLabel} />
          </div>
        ))}
      </div>
    </button>
  );
}

function FacilityDetailPage({ facility, onBack }: { facility: FacilityInfo; onBack: () => void }) {
  return (
    <section
      className="mx-auto max-w-6xl rounded-xl border p-6 text-white"
      style={{
        background: `linear-gradient(180deg, ${facility.cardBg}ee 0%, ${facility.cardBg}c8 55%, #0f172abf 100%)`,
        borderColor: facility.cardBorder,
      }}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="group flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white/70 transition-all hover:bg-black/50 hover:text-white cursor-pointer"
            title="Back to Overview"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:-translate-x-0.5">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <h4 className="text-2xl font-black uppercase tracking-tight">{facility.title}</h4>
        </div>
        <div className="rounded-md bg-black/40 px-3 py-1 text-sm font-bold text-white/80 border border-white/10">
          Boss: {facility.bossName}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
        {/* 1. Images (Top on mobile, Top-Left on desktop) */}
        <div className="lg:col-span-3">
          <FacilityImages facility={facility} heightClass="h-48" />
        </div>

        {/* 2. Boss HP & Rewards (Middle on mobile, Right column on desktop) */}
        <div className="lg:col-span-2 lg:row-span-2 space-y-6">
          {/* Boss HP Section */}
          <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
            <div className="mb-4 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              <h5 className="text-sm font-black uppercase tracking-widest text-red-400">Boss HP</h5>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {facility.subtypes.map((subtype) => (
                <div key={subtype.name} className="rounded-xl border border-white/5 bg-black/40 p-3 text-center">
                  <div className="text-[10px] font-black uppercase tracking-wider text-white/40">{subtype.shortName}</div>
                  <div className="text-xl font-black text-white tabular-nums">{subtype.bossHealth} <span className="text-xs text-white/40">HP</span></div>
                </div>
              ))}
            </div>
          </div>

          <RewardSkipTable facility={facility} />
        </div>

        {/* 3. Attacks & Special Moves (Bottom on mobile, Bottom-Left on desktop) */}
        <div className="lg:col-span-3">
          <BossInfographic facilityId={facility.id} />
        </div>
      </div>
    </section>
  );
}

function RewardSkipTable({ facility }: { facility: FacilityInfo }) {
  const { color, dot } = getFacilityColorConfig(facility.id);
  const skipRows = useMemo(() => {
    const allRows = [];
    for (let i = 0; i <= facility.maxSkips; i++) {
      const battles = i === 0 ? 'full' : i === facility.maxSkips ? 'shorter' : facility.maxSkips - i;
      allRows.push({ skips: i, runs: facility.subtypes.map(s => payoutRun(s.payout, battles)) });
    }

    if (facility.id !== 'sellbot') {
      return allRows.filter(r => r.skips === 0 || r.skips === facility.maxSkips);
    }
    return allRows;
  }, [facility]);

  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
      <div className="mb-4 flex items-center gap-2">
        <div className={`h-2 w-2 rounded-full ${dot}`} />
        <h5 className={`text-sm font-black uppercase tracking-widest ${color}`}>{facility.rewardLabel}</h5>
      </div>
      <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
              <th className="px-3 py-2.5"></th>
              {facility.subtypes.map(s => (
                <th key={s.name} className="px-3 py-2.5 text-center">{s.shortName}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {skipRows.map((row) => {
              const isFull = row.skips === 0;
              const isMinimal = row.skips === facility.maxSkips;
              let label = `${row.skips} ${row.skips === 1 ? 'Skip' : 'Skips'}`;

              if (isFull) {
                label = facility.id === 'sellbot' ? "Long" : "Full";
              } else if (isMinimal) {
                label = facility.id === 'sellbot' ? "Short" : "Minimal";
              }

              return (
                <tr key={row.skips} className={`hover:bg-white/5 transition-colors ${isFull ? 'bg-emerald-500/5' : isMinimal ? 'bg-red-500/5' : ''}`}>
                  <td className="px-3 py-2.5">
                    <span className={`font-black uppercase tracking-tight ${isFull ? 'text-emerald-400' : isMinimal ? 'text-red-400' : 'text-white/60'}`}>
                      {label}
                    </span>
                  </td>
                  {row.runs.map((run, idx) => (
                    <td key={idx} className="px-3 py-2.5 text-center text-lg font-black text-white tabular-nums">
                      <PayoutHint runs={[run]}>{averageText([run])}</PayoutHint>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BossInfographic({ facilityId }: { facilityId: string }) {
  const { color, dot } = getFacilityColorConfig(facilityId);
  const config = useMemo(() => {
    switch (facilityId) {
      case 'sellbot':
        return {
          data: SELLBOT_DATA,
          labels: ['Scrap', 'Steel'],
          keys: ['scrap', 'steel'],
        };
      case 'cashbot':
        return {
          data: CASHBOT_DATA,
          labels: ['Coin', 'Bullion'],
          keys: ['coin', 'bullion'],
        };
      case 'lawbot':
        return {
          data: LAWBOT_DATA,
          labels: ['Junior', 'Senior'],
          keys: ['junior', 'senior'],
        };
      case 'bossbot':
        return {
          data: BOSSBOT_DATA,
          labels: ['Fairway', 'Fringe'],
          keys: ['fairway', 'fringe'],
        };
      default:
        return null;
    }
  }, [facilityId]);

  if (!config) return null;

  return (
    <>
      {/* Attacks Table */}
      <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
        <div className="mb-4 flex items-center gap-2">
          <div className={`h-2 w-2 rounded-full ${dot} animate-pulse`} />
          <h5 className={`text-sm font-black uppercase tracking-widest ${color}`}>Boss Attacks</h5>
        </div>
        <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                <th className="px-3 py-2.5">Attack</th>
                <th className="px-3 py-2.5 text-center">{config.labels[0]}</th>
                <th className="px-3 py-2.5 text-center">{config.labels[1]}</th>
                <th className="px-3 py-2.5">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {config.data.attacks.map((atk: any) => (
                <tr key={atk.name} className="hover:bg-white/5 transition-colors">
                  <td className="px-3 py-2.5 font-bold text-white/90">{atk.name}</td>
                  <td className="px-3 py-2.5 text-center font-black text-emerald-300 tabular-nums">{atk[config.keys[0]]}</td>
                  <td className="px-3 py-2.5 text-center font-black text-orange-300 tabular-nums">{atk[config.keys[1]]}</td>
                  <td className="px-3 py-2.5 text-[10px] leading-tight text-white/40">{atk.note || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Special Moves Table */}
      <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
        <div className="mb-4 flex items-center gap-2">
          <div className={`h-2 w-2 rounded-full ${dot} animate-pulse`} />
          <h5 className={`text-sm font-black uppercase tracking-widest ${color}`}>Special Moves</h5>
        </div>
        <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                <th className="px-3 py-2.5">Move</th>
                <th className="px-3 py-2.5">Effect</th>
                <th className="px-3 py-2.5">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {config.data.specialMoves.map((move: any) => (
                <tr key={move.name} className="hover:bg-white/5 transition-colors">
                  <td className="px-3 py-2.5 font-bold text-white/90">{move.name}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded px-1.5 py-0.5 font-black border ${color.replace('text', 'bg')}/10 ${color} ${color.replace('text', 'border')}/20`}>
                      {move.effect}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[10px] leading-snug text-white/50">{move.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function FacilitiesTabContent({
  activeFacility,
  setActiveFacility,
}: {
  activeFacility: number | null;
  setActiveFacility: (idx: number | null) => void;
}) {
  if (activeFacility !== null) {
    return (
      <FacilityDetailPage
        facility={FACILITIES_INFO[activeFacility]}
        onBack={() => setActiveFacility(null)}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 min-[1200px]:grid-cols-2">
      {FACILITIES_INFO.map((facility, idx) => (
        <FacilityCard key={facility.title} facility={facility} idx={idx} onOpen={setActiveFacility} />
      ))}
    </div>
  );
}

function FieldOfficeTabContent() {
  const [selectedStar, setSelectedStar] = useState(4);

  const boilerStats = [
    { star: 1, hp: 4000, label: '1★', merits: 1400 },
    { star: 2, hp: 4500, label: '2★', merits: 1800 },
    { star: 3, hp: 5000, label: '3★', merits: 2200 },
    { star: 4, hp: 5500, label: '4★', merits: 2600 },
  ];

  const attacks = [
    { name: 'Under Pressure', s1: '25/38', s2: '30/45', s3: '35/53', s4: '40/60' },
    { name: 'Heated Discussion', s1: '20/30', s2: '24/36', s3: '28/42', s4: '32/48' },
    { name: 'Slow Burn', s1: '5/8', s2: '7/11', s3: '9/14', s4: '11/17' },
    { name: 'Burn', s1: '10', s2: '14', s3: '18', s4: '22' },
    { name: 'Stamp of Disapproval', s1: '50', s2: '70', s3: '80', s4: '90' },
  ];

  const specialMoves = [
    { name: 'Promoted', s1: '+1 Lvl', s2: '+2 Lvls', s3: '+2 Lvls', s4: '+3 Lvls', note: 'Cogs level up' },
    { name: 'Pay Raise', s1: '+60 HP', s2: '+80 HP', s3: '+100 HP', s4: '+125 HP', note: 'Cogs heal' },
    { name: 'Quality Control', s1: '1 Round', s2: '2 Rounds', s3: '3 Rounds', s4: '4 Rounds', note: 'Gag Lockout' },
  ];

  const jokeData = [
    { label: 'Restore 1 Track', s1: '25', s2: '35', s3: '45', s4: '50' },
    { label: 'Restore 2 Tracks', s1: '40', s2: '55', s3: '65', s4: '75' },
    { label: 'Max Jokes', s1: '54-55', s2: '65', s3: '79-80', s4: '90' },
  ];

  const elevatorFailure = [
    { name: 'Penalty', s1: '-30 Laff', s2: '-40 Laff', s3: '-50 Laff', s4: '-50 Laff' },
  ];

  const coldCallerMinigameDmg = [
    {
      name: (
        <div className="flex flex-col text-[13px] leading-tight">
          <span>Name Dropper</span>
          <span>Mover & Shaker</span>
          <span>Two-Face</span>
        </div>
      ),
      s1: '-17', s2: '-21', s3: '-25', s4: '-29'
    },
    { name: 'Cold Caller', s1: '-12', s2: '-15', s3: '-18', s4: '-21' },
  ];

  const megaMoverMinigameDmg = [
    { name: 'Mega-Mover', s1: '-25', s2: '-30', s3: '-35', s4: '-40' },
    {
      name: (
        <div className="flex flex-col text-[13px] leading-tight">
          <span>Cold Caller</span>
          <span>Glad Hander</span>
        </div>
      ),
      s1: '-20', s2: '-23', s3: '-26', s4: '-29'
    },
    {
      name: (
        <div className="flex flex-col text-[13px] leading-tight">
          <span>Telemarketer</span>
          <span>Name Dropper</span>
          <span>Two-Face</span>
        </div>
      ),
      s1: '-10', s2: '-12', s3: '-14', s4: '-16'
    },
    { name: 'Filing Cabinet', s1: '-5', s2: '-5', s3: '-5', s4: '-5' },
  ];

  const getColClass = (star: number) => selectedStar === star ? 'bg-emerald-500/20 column-highlighted' : '';

  const getFieldOfficeImage = (star: number) => {
    switch (star) {
      case 1: return 'https://toonhq.org/static/assets/groups/large/sfo/mm_3.jpg';
      case 2: return 'https://toonhq.org/static/assets/groups/large/sfo/tb_4.jpg';
      case 3: return 'https://toonhq.org/static/assets/groups/large/sfo/ddl_2.jpg';
      case 4: default: return 'https://toonhq.org/static/assets/groups/large/playground_field_office.jpg';
    }
  };

  const currentImage = getFieldOfficeImage(selectedStar);
  const [prevImage, setPrevImage] = useState(currentImage);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPrevImage(currentImage);
    }, 500);
    return () => clearTimeout(timer);
  }, [currentImage]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl border border-white/20 shadow-2xl h-64 bg-black/20">
          {/* Previous image (stays behind) */}
          <img
            src={prevImage}
            alt=""
            className="h-full w-full object-cover absolute inset-0"
          />
          {/* New image (fades in) */}
          <img
            key={currentImage}
            src={currentImage}
            alt="Field Office"
            className="h-full w-full object-cover absolute inset-0 animate-[fadeIn_0.5s_ease-in-out]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4">
            <h4 className="text-2xl font-black uppercase tracking-tight text-white drop-shadow-md">
              Sellbot Field Office
              <span className="m-2 mb-4">
                {[...Array(selectedStar)].map((_, i) => (
                  <span key={i} className="text-yellow-300 text-lg p-1">★</span>
                ))}
              </span>
            </h4>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {boilerStats.map((item) => (
            <button
              key={item.star}
              onClick={() => setSelectedStar(item.star)}
              className={`flex flex-col items-center justify-center rounded-2xl border transition-all duration-200 p-4 shadow-xl cursor-pointer ${selectedStar === item.star
                ? 'border-emerald-400 bg-emerald-500/30 scale-[1.02] ring-2 ring-emerald-500/50'
                : 'border-emerald-500/20 bg-[#10462d]/60 hover:bg-[#10462d]/80'
                }`}
            >
              <div className="mb-1 text-sm font-black text-emerald-400/80 uppercase tracking-widest">{
                [...Array(item.star)].map((_, i) => (
                  <span key={i} className="text-yellow-300 text-lg">★</span>
                ))
              } </div>
              <div className="text-2xl font-black text-white tabular-nums">~{item.merits} Merits</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
            <h5 className="text-sm font-black uppercase tracking-widest text-blue-400">Jokes</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-3 py-2.5"></th>
                  <th onClick={() => setSelectedStar(1)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(1)}`}>1★</th>
                  <th onClick={() => setSelectedStar(2)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(2)}`}>2★</th>
                  <th onClick={() => setSelectedStar(3)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(3)}`}>3★</th>
                  <th onClick={() => setSelectedStar(4)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(4)}`}>4★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {jokeData.map((row) => (
                  <tr key={row.label} className="hover:bg-white/5 transition-colors">
                    <td className="px-3 py-2.5 font-bold text-white/90">{row.label}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-blue-300 tabular-nums transition-all duration-500 ${getColClass(1)}`}>{row.s1}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-blue-300 tabular-nums transition-all duration-500 ${getColClass(2)}`}>{row.s2}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-blue-300 tabular-nums transition-all duration-500 ${getColClass(3)}`}>{row.s3}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-blue-300 tabular-nums transition-all duration-500 ${getColClass(4)}`}>{row.s4}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 pl-1 text-[10px] text-white/40 italic leading-tight text-right">
            * Cold Caller Cubicles have 1 less max jokes in 1 and 3 star Field Offices.
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
            <h5 className="text-sm font-black uppercase tracking-widest text-rose-400">Failure To Enter Elevator</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-4 py-3"></th>
                  <th onClick={() => setSelectedStar(1)} className={`px-4 py-3 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(1)}`}>1★</th>
                  <th onClick={() => setSelectedStar(2)} className={`px-4 py-3 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(2)}`}>2★</th>
                  <th onClick={() => setSelectedStar(3)} className={`px-4 py-3 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(3)}`}>3★</th>
                  <th onClick={() => setSelectedStar(4)} className={`px-4 py-3 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(4)}`}>4★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {elevatorFailure.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/5 transition-colors">
                    <td className="px-4 py-3 font-bold text-white/90">{row.name}</td>
                    <td className={`px-4 py-3 text-center font-black text-rose-300 tabular-nums transition-all duration-500 ${getColClass(1)}`}>{row.s1}</td>
                    <td className={`px-4 py-3 text-center font-black text-rose-300 tabular-nums transition-all duration-500 ${getColClass(2)}`}>{row.s2}</td>
                    <td className={`px-4 py-3 text-center font-black text-rose-300 tabular-nums transition-all duration-500 ${getColClass(3)}`}>{row.s3}</td>
                    <td className={`px-4 py-3 text-center font-black text-rose-300 tabular-nums transition-all duration-500 ${getColClass(4)}`}>{row.s4}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-cyan-500 animate-pulse" />
            <h5 className="text-sm font-black uppercase tracking-widest text-cyan-400">Cold Caller Cubicles Damage</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-3 py-2.5"></th>
                  <th onClick={() => setSelectedStar(1)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(1)}`}>1★</th>
                  <th onClick={() => setSelectedStar(2)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(2)}`}>2★</th>
                  <th onClick={() => setSelectedStar(3)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(3)}`}>3★</th>
                  <th onClick={() => setSelectedStar(4)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(4)}`}>4★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {coldCallerMinigameDmg.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/5 transition-colors">
                    <td className="px-3 py-2.5 font-bold text-white/90">{row.name}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-cyan-300 tabular-nums transition-all duration-500 ${getColClass(1)}`}>{row.s1}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-cyan-300 tabular-nums transition-all duration-500 ${getColClass(2)}`}>{row.s2}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-cyan-300 tabular-nums transition-all duration-500 ${getColClass(3)}`}>{row.s3}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-cyan-300 tabular-nums transition-all duration-500 ${getColClass(4)}`}>{row.s4}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
            <h5 className="text-sm font-black uppercase tracking-widest text-orange-400">Mega-Mover Mazes Damage</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-3 py-2.5"></th>
                  <th onClick={() => setSelectedStar(1)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(1)}`}>1★</th>
                  <th onClick={() => setSelectedStar(2)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(2)}`}>2★</th>
                  <th onClick={() => setSelectedStar(3)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(3)}`}>3★</th>
                  <th onClick={() => setSelectedStar(4)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(4)}`}>4★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {megaMoverMinigameDmg.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/5 transition-colors">
                    <td className="px-3 py-2.5 font-bold text-white/90">{row.name}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-orange-300 tabular-nums transition-all duration-500 ${getColClass(1)}`}>{row.s1}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-orange-300 tabular-nums transition-all duration-500 ${getColClass(2)}`}>{row.s2}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-orange-300 tabular-nums transition-all duration-500 ${getColClass(3)}`}>{row.s3}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-orange-300 tabular-nums transition-all duration-500 ${getColClass(4)}`}>{row.s4}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <h5 className="text-sm font-black uppercase tracking-widest text-red-400">Boiler Attacks (Base / Fired Up)</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-3 py-2.5"></th>
                  <th onClick={() => setSelectedStar(1)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(1)}`}>1★</th>
                  <th onClick={() => setSelectedStar(2)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(2)}`}>2★</th>
                  <th onClick={() => setSelectedStar(3)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(3)}`}>3★</th>
                  <th onClick={() => setSelectedStar(4)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(4)}`}>4★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {attacks.map((atk, idx) => {
                  const indent = atk.name === 'Burn' ? 'pl-6' : '';
                  return (
                    <tr key={idx} className="hover:bg-white/5 transition-colors">
                      <td className={`px-3 py-2.5 font-bold text-white/90 ${indent}`}>{atk.name}</td>
                      <td className={`px-3 py-2.5 text-center font-black text-emerald-300 tabular-nums transition-all duration-500 ${getColClass(1)}`}>{atk.s1}</td>
                      <td className={`px-3 py-2.5 text-center font-black text-emerald-300 tabular-nums transition-all duration-500 ${getColClass(2)}`}>{atk.s2}</td>
                      <td className={`px-3 py-2.5 text-center font-black text-emerald-300 tabular-nums transition-all duration-500 ${getColClass(3)}`}>{atk.s3}</td>
                      <td className={`px-3 py-2.5 text-center font-black text-emerald-300 tabular-nums transition-all duration-500 ${getColClass(4)}`}>{atk.s4}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <h5 className="text-sm font-black uppercase tracking-widest text-emerald-400">Boiler Special Moves</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-3 py-2.5"></th>
                  <th onClick={() => setSelectedStar(1)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(1)}`}>1★</th>
                  <th onClick={() => setSelectedStar(2)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(2)}`}>2★</th>
                  <th onClick={() => setSelectedStar(3)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(3)}`}>3★</th>
                  <th onClick={() => setSelectedStar(4)} className={`px-3 py-2.5 text-center transition-all duration-500 cursor-pointer hover:bg-emerald-500/10 ${getColClass(4)}`}>4★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {specialMoves.map((move) => (
                  <tr key={move.name} className="hover:bg-white/5 transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-white/90">{move.name}</div>
                      <div className="text-[9px] text-white/30 leading-tight">{move.note}</div>
                    </td>
                    <td className={`px-3 py-2.5 text-center font-black text-white/70 tabular-nums transition-all duration-500 ${getColClass(1)}`}>{move.s1}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-white/70 tabular-nums transition-all duration-500 ${getColClass(2)}`}>{move.s2}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-white/70 tabular-nums transition-all duration-500 ${getColClass(3)}`}>{move.s3}</td>
                    <td className={`px-3 py-2.5 text-center font-black text-white/70 tabular-nums transition-all duration-500 ${getColClass(4)}`}>{move.s4}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

    </div>
  );
}

// ─── Bosses tab subcomponents ────────────────────────────────────────────────

function BossCard({ boss, idx, onOpen }: { boss: any; idx: number; onOpen: (idx: number) => void }) {
  const isClickable = boss.clickable !== false;
  return (
    <button
      type="button"
      onClick={() => isClickable && onOpen(idx)}
      className={`group relative flex flex-col rounded-xl border p-3 text-white transition-all shadow-lg text-left w-full ${isClickable ? 'hover:brightness-110 hover:scale-[1.01] active:scale-[0.99] cursor-pointer' : 'cursor-default opacity-80'}`}
      style={{
        background: `linear-gradient(180deg, ${boss.cardBg}ee 0%, ${boss.cardBg}c8 55%, #0f172abf 100%)`,
        borderColor: boss.cardBorder,
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-sm font-black uppercase tracking-tight">{boss.title}</h4>
        {isClickable && (
          <div className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white/60 group-hover:bg-white/20 group-hover:text-white transition-colors">
            Show Details
          </div>
        )}
      </div>
      <div className="mb-2 grid grid-cols-[1fr_auto] gap-2">
        <img src={boss.image} alt={boss.title} className="h-[200px] w-full rounded-md border border-white/20 object-cover" />
        <img src={boss.bossImage} alt={boss.title} className="h-[200px] w-[200px] rounded-md border border-white/20 bg-black/30 object-contain" />
      </div>
      <div className="mt-2 w-full text-center py-2 bg-black/20 rounded-lg border border-white/5">
        <p className="text-sm font-black text-emerald-400">
          {isClickable ? `${boss.tiers.length} Difficulty Tiers` : '1 Difficulty Tier'}
        </p>
      </div>
    </button>
  );
}



function BossTierTable({ boss }: { boss: any }) {
  if (boss.id === 'cj') {
    return (
      <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
        <div className="mb-4 flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
          <h5 className="text-sm font-black uppercase tracking-widest text-blue-400">CJ Difficulty Tiers</h5>
        </div>
        <div className="overflow-x-auto rounded-xl border border-white/5 bg-black/20">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                <th className="px-2 py-2 text-center whitespace-nowrap">Tier</th>
                <th className="px-2 py-2 whitespace-nowrap">Cog Disguise</th>
                <th className="px-2 py-2 text-center whitespace-nowrap">Lawyers</th>
                <th className="px-2 py-2 text-center whitespace-nowrap">Gavels</th>
                <th className="px-2 py-2 text-center whitespace-nowrap">Evidence</th>
                <th className="px-2 py-2 text-center whitespace-nowrap">Bonus</th>
                <th className="px-2 py-2 text-center whitespace-nowrap">Heal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {boss.tiers.map((t: any) => (
                <tr key={t.tier} className="hover:bg-white/5 transition-colors">
                  <td className="px-2 py-2 text-center font-black text-white/90">{t.tier}</td>
                  <td className="px-2 py-2">
                    <span className="font-black text-white/50 mr-1.5">({t.cgv})</span>
                    <span className="text-white/80">{t.cgl}</span>
                  </td>
                  <td className="px-2 py-2 text-center font-black text-emerald-300 tabular-nums">{t.lawyers}</td>
                  <td className="px-2 py-2 text-center font-black text-orange-300 tabular-nums">{t.gavels}</td>
                  <td className="px-2 py-2 text-center font-black text-cyan-300 tabular-nums">{t.evidence}</td>
                  <td className={`px-2 py-2 text-center font-black ${t.bonus === 'Yes' ? 'text-emerald-400' : 'text-white/20'}`}>{t.bonus}</td>
                  <td className="px-2 py-2 text-center font-black text-rose-300 tabular-nums">+{t.healed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
      <div className="mb-4 flex items-center gap-2">
        <div className="h-2 w-2 rounded-full bg-amber-600 animate-pulse" />
        <h5 className="text-sm font-black uppercase tracking-widest text-amber-500">CEO Difficulty Tiers</h5>
      </div>
      <div className="overflow-x-auto rounded-xl border border-white/5 bg-black/20">
        <table className="w-full min-w-max text-left text-[13px]">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
              <th className="px-2 py-2 text-center whitespace-nowrap">Tier</th>
              <th className="px-2 py-2 whitespace-nowrap">Cog Disguise</th>
              <th className="px-2 py-2 text-center whitespace-nowrap">Timer</th>
              <th className="px-2 py-2 text-center whitespace-nowrap">Cogs Seated</th>
              <th className="px-2 py-2 text-center whitespace-nowrap">Tables</th>
              <th className="px-2 py-2 text-center whitespace-nowrap">Cogs</th>
              <th className="px-2 py-2 text-center whitespace-nowrap">Slips</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {boss.tiers.map((t: any) => (
              <tr key={t.tier} className="hover:bg-white/5 transition-colors">
                <td className="px-2 py-2 text-center font-black text-white/90">{t.tier}</td>
                <td className="px-2 py-2">
                  <span className="font-black text-white/50 mr-1.5">({t.cgv})</span>
                  <span className="text-white/80">{t.cgl}</span>
                </td>
                <td className="px-2 py-2 text-center font-black text-emerald-300 tabular-nums">{t.timer}</td>
                <td className="px-2 py-2 text-center font-bold text-blue-300">{t.cogs}</td>
                <td className="px-2 py-2 text-center font-black text-orange-300 tabular-nums">{t.tables}</td>
                <td className="px-2 py-2 text-center font-black text-purple-300 tabular-nums">{t.totalCogs}</td>
                <td className="px-2 py-2 text-center font-black text-rose-400 tabular-nums">{t.slips}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function getDepartmentColorConfig(dept: string) {
  switch (dept.toLowerCase()) {
    case 'sellbot':
      return { color: 'text-purple-400', dot: 'bg-purple-500' };
    case 'cashbot':
      return { color: 'text-emerald-400', dot: 'bg-emerald-500' };
    case 'lawbot':
      return { color: 'text-blue-400', dot: 'bg-blue-500' };
    case 'bossbot':
      return { color: 'text-amber-400', dot: 'bg-amber-500' };
    default:
      return { color: 'text-blue-400', dot: 'bg-blue-500' };
  }
}

function BossImages({
  boss,
}: {
  boss: any;
}) {
  const isCJ = boss.id === 'cj';

  return (
    <div className={`mb-2 grid items-start gap-2 ${isCJ ? 'grid-cols-[minmax(0,3.05fr)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,2.3fr)_minmax(0,1fr)]'}`}>
      <img
        src={boss.image}
        alt={boss.title}
        className={`w-full rounded-md border border-white/20 object-cover ${isCJ ? 'aspect-[61/20] object-bottom' : 'aspect-[23/10]'}`}
      />
      <img src={boss.bossImage} alt={boss.title} className="aspect-square w-full rounded-md border border-white/20 bg-black/30 object-cover" />
    </div>
  );
}

function BossInfoSection({ boss }: { boss: any }) {
  const { color, dot } = getDepartmentColorConfig(boss.department);

  return (
    <div className="space-y-6">
      {/* Attacks Table */}
      {boss.attacks && (
        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${dot} animate-pulse`} />
            <h5 className={`text-sm font-black uppercase tracking-widest ${color}`}>Boss Attacks</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-3 py-2.5">Attack</th>
                  <th className="px-3 py-2.5 text-center">Damage</th>
                  <th className="px-3 py-2.5">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {boss.attacks.map((atk: any) => (
                  <tr key={atk.name} className="hover:bg-white/5 transition-colors">
                    <td className="px-3 py-2.5 font-bold text-white/90">{atk.name}</td>
                    <td className="px-3 py-2.5 text-center font-black text-orange-300 tabular-nums">{atk.damage}</td>
                    <td className="px-3 py-2.5 text-[10px] leading-tight text-white/40">{atk.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Special Moves Table */}
      {boss.moves && (
        <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${dot} animate-pulse`} />
            <h5 className={`text-sm font-black uppercase tracking-widest ${color}`}>Special Moves</h5>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/5 bg-black/20">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 font-black uppercase text-white/40">
                  <th className="px-3 py-2.5">Move</th>
                  <th className="px-3 py-2.5">Effect</th>
                  <th className="px-3 py-2.5">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {boss.moves.map((move: any) => (
                  <tr key={move.name} className="hover:bg-white/5 transition-colors">
                    <td className="px-3 py-2.5 font-bold text-white/90">{move.name}</td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded px-1.5 py-0.5 font-black border ${color.replace('text', 'bg')}/10 ${color} ${color.replace('text', 'border')}/20`}>
                        {move.effect}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[10px] leading-snug text-white/50">{move.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function BossesTabContent({
  activeBoss,
  setActiveBoss,
}: {
  activeBoss: number | null;
  setActiveBoss: (idx: number | null) => void;
}) {
  if (activeBoss !== null) {
    const boss = BOSSES_INFO[activeBoss];
    return (
      <section
        className="mx-auto max-w-6xl rounded-xl border p-6 text-white"
        style={{
          background: `linear-gradient(180deg, ${boss.cardBg}ee 0%, ${boss.cardBg}c8 55%, #0f172abf 100%)`,
          borderColor: boss.cardBorder,
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveBoss(null)}
              className="group flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white/70 transition-all hover:bg-black/50 hover:text-white cursor-pointer"
              title="Back to Overview"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:-translate-x-0.5">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <h4 className="text-2xl font-black uppercase tracking-tight">{boss.title}</h4>
          </div>
          <div className="rounded-md bg-black/40 px-3 py-1 text-sm font-bold text-white/80 border border-white/10 uppercase tracking-widest">
            {boss.department}
          </div>
        </div>

        <div className="space-y-6">
          {/* Keep the wide banner at a comfortable size without constraining the data below it. */}
          <div className="mx-auto w-full max-w-4xl">
            <BossImages boss={boss} />
          </div>

          {/* Tier data benefits from the full page width, especially on the CEO table. */}
          <BossTierTable boss={boss} />
        </div>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 min-[1200px]:grid-cols-2">
      {BOSSES_INFO.map((boss, idx) => (
        <BossCard key={boss.title} boss={boss} idx={idx} onOpen={setActiveBoss} />
      ))}
    </div>
  );
}

// ─── ShtickerBook shell subcomponents ─────────────────────────────────────────

function OpenBookButton({ onClick, sidebarOnLeft }: { onClick: () => void; sidebarOnLeft: boolean }) {
  return (
    <div className={`fixed bottom-4 z-[2147483646] pointer-events-auto ${sidebarOnLeft ? 'right-4' : 'left-4'}`}>
      <button
        type="button"
        onClick={onClick}
        className="group inline-flex  items-center justify-center transition-all cursor-pointer"
        aria-label="Open Shticker Book"
        title="Open Shticker Book"
      >
        <BookIcon isOpen={false} />
      </button>
    </div>
  );
}

function BookHeader({ activeTab }: { activeTab: InfoBookTab }) {
  const isCalculatorTab = activeTab === 'gag_calc' || activeTab === 'cog_calc' || activeTab === 'boiler_calc';
  const [hasCustomToonOrder, setHasCustomToonOrder] = useState(false);

  useEffect(() => {
    const refreshCustomOrder = () => {
      getSetting<unknown>('tracker-toon-order')
        .then(order => setHasCustomToonOrder(normalizeToonOrderSetting(order) !== null))
        .catch(console.error);
    };
    refreshCustomOrder();

    const handleDbChange = (event: Event) => {
      const { store, key } = (event as CustomEvent).detail || {};
      if (store === 'settings' && key === 'tracker-toon-order') refreshCustomOrder();
    };
    window.addEventListener('toonhqplus-db-changed', handleDbChange);
    return () => window.removeEventListener('toonhqplus-db-changed', handleDbChange);
  }, []);

  return (
    <div className="flex items-center gap-4 border-b border-[#0a2e1d]/80 bg-[#10462d] px-4 py-3">
      <div className="flex items-center gap-2 text-white">
        <BookIcon className="text-emerald-300" isOpen={null} />
        <h3 className="text-base font-bold">Shticker Book</h3>
      </div>
      {activeTab === 'toons' && hasCustomToonOrder && (
        <div className="ml-8 flex items-center gap-2">
          <span className="rounded-full border border-amber-300/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-amber-200">
            Custom order
          </span>
          <button
            type="button"
            onClick={() => {
              setHasCustomToonOrder(false);
              window.dispatchEvent(new CustomEvent('toonhqplus-toon-order-reset'));
              setSetting('tracker-toon-order', null).catch(error => {
                console.error(error);
                setHasCustomToonOrder(true);
              });
            }}
            className="cursor-pointer rounded-lg border border-white/10 bg-black/15 px-3 py-1.5 text-xs font-bold text-emerald-100/80 transition-colors hover:border-emerald-300/30 hover:bg-emerald-400/10 hover:text-white"
          >
            Reset order
          </button>
        </div>
      )}
      {isCalculatorTab && (
        <span className="text-sm font-semibold text-emerald-100 ml-4">
          Visit{' '}
          <a
            href="https://toontown.help"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-200 underline decoration-emerald-300/60 underline-offset-2 transition-colors hover:text-white"
          >
            toontown.help
          </a>{' '}
          for additional calculator functionality and more tools!
        </span>
      )}
    </div>
  );
}

function BookSidebar({
  activeTab,
  activeFacility,
  onTabChange,
  onFacilityChange,
  trackerEnabled,
  hasLoadedSettings,
  sidebarOnLeft,
  onClose,
}: {
  activeTab: InfoBookTab;
  activeFacility: number | null;
  onTabChange: (tab: InfoBookTab) => void;
  onFacilityChange: (idx: number | null) => void;
  trackerEnabled: boolean | undefined;
  hasLoadedSettings: boolean;
  sidebarOnLeft: boolean;
  onClose: () => void;
}) {
  const [bossesExpanded, setBossesExpanded] = useState(activeTab === 'bosses');
  const [facilitiesExpanded, setFacilitiesExpanded] = useState(activeTab === 'facilities');

  useEffect(() => {
    if (activeTab === 'bosses') setBossesExpanded(true);
    if (activeTab === 'facilities') setFacilitiesExpanded(true);
  }, [activeTab]);

  const navButtonClass = (tab: InfoBookTab, extra = '') =>
    `w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer ${extra} ${activeTab === tab ? 'bg-[#145837] text-white shadow-inner' : 'text-green-100/80 hover:bg-black/20 hover:text-white'
    }`;
  const groupHeaderClass = 'mb-1.5 px-2 text-[10px] font-black uppercase tracking-[0.16em] text-emerald-300/55';

  return (
    <div className={`w-48 min-h-0 shrink-0 bg-[#0f3f28] p-2 flex flex-col h-full ${sidebarOnLeft ? 'border-l border-[#0a2e1d]/80 order-last' : 'border-r border-[#0a2e1d]/80'}`}>
      <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain custom-scrollbar pr-1" aria-label="Shticker Book tabs">
        <div className={groupHeaderClass}>Info</div>

        <button
          type="button"
          onClick={() => {
            if (activeTab === 'bosses') {
              setBossesExpanded((expanded) => !expanded);
            } else {
              setBossesExpanded(true);
              onTabChange('bosses');
              onFacilityChange(null);
            }
          }}
          className={navButtonClass('bosses', 'mb-1')}
          aria-expanded={bossesExpanded}
        >
          <span className="flex items-center justify-between gap-2">
            <span>Bosses</span>
            <span className={`text-emerald-300/60 transition-transform ${bossesExpanded ? 'rotate-90' : ''}`} aria-hidden="true">›</span>
          </span>
        </button>

        {bossesExpanded && <div className="mb-3 ml-2 space-y-1 border-l border-emerald-700/40 pl-2">
          {BOSSES_INFO.map((boss, idx) => {
            const isClickable = (boss as any).clickable !== false;
            if (!isClickable) return null;
            return (
              <button
                key={boss.title}
                type="button"
                onClick={() => { onTabChange('bosses'); onFacilityChange(idx); }}
                className={`w-full rounded-md px-2 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${activeFacility === idx && activeTab === 'bosses' ? 'bg-black/30 text-emerald-200' : 'text-green-100/75 hover:bg-black/20 hover:text-white'
                  }`}
              >
                {(boss as any).fullName || boss.title}
              </button>
            );
          })}
        </div>}

        <button
          type="button"
          onClick={() => {
            if (activeTab === 'facilities') {
              setFacilitiesExpanded((expanded) => !expanded);
            } else {
              setFacilitiesExpanded(true);
              onTabChange('facilities');
              onFacilityChange(null);
            }
          }}
          className={navButtonClass('facilities', 'mb-1')}
          aria-expanded={facilitiesExpanded}
        >
          <span className="flex items-center justify-between gap-2">
            <span>Facilities</span>
            <span className={`text-emerald-300/60 transition-transform ${facilitiesExpanded ? 'rotate-90' : ''}`} aria-hidden="true">›</span>
          </span>
        </button>

        {facilitiesExpanded && <div className="mb-3 ml-2 space-y-1 border-l border-emerald-700/40 pl-2">
          {FACILITIES_INFO.map((facility, idx) => (
            <button
              key={facility.title}
              type="button"
              onClick={() => { onTabChange('facilities'); onFacilityChange(idx); }}
              className={`w-full rounded-md px-2 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${activeFacility === idx && activeTab === 'facilities' ? 'bg-black/30 text-emerald-200' : 'text-green-100/75 hover:bg-black/20 hover:text-white'
                }`}
            >
              {facility.title}
            </button>
          ))}
        </div>}

        <button
          type="button"
          onClick={() => { onTabChange('field_office'); onFacilityChange(null); }}
          className={navButtonClass('field_office', 'mb-4')}
        >
          Field Offices
        </button>

        <div className={groupHeaderClass}>Calculators</div>

        <button
          type="button"
          onClick={() => { onTabChange('gag_calc'); onFacilityChange(null); }}
          className={navButtonClass('gag_calc', 'mb-2')}
        >
          Gag Calculator
        </button>

        <button
          type="button"
          onClick={() => { onTabChange('cog_calc'); onFacilityChange(null); }}
          className={navButtonClass('cog_calc', 'mb-2')}
        >
          Facilities Calculator
        </button>

        <button
          type="button"
          onClick={() => { onTabChange('boiler_calc'); onFacilityChange(null); }}
          className={navButtonClass('boiler_calc', 'mb-4')}
        >
          Boiler Calculator
        </button>

        <div className={groupHeaderClass}>Companion App</div>

        <button
          type="button"
          onClick={() => { onTabChange('toon_tracker'); onFacilityChange(null); }}
          className={navButtonClass('toon_tracker', 'mb-1')}
        >
          Toon Tracker
        </button>

        <div className="mb-3 ml-2 space-y-1 border-l border-emerald-700/40 pl-2">
          <button
            type="button"
            onClick={() => { onTabChange('reward_details'); onFacilityChange(null); }}
            className={`w-full rounded-md px-2 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${activeTab === 'reward_details' ? 'bg-black/30 text-emerald-200' : 'text-green-100/75 hover:bg-black/20 hover:text-white'
              }`}
          >
            Rewards
          </button>
          <button
            type="button"
            onClick={() => { onTabChange('toons'); onFacilityChange(null); }}
            className={`w-full rounded-md px-2 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${activeTab === 'toons' ? 'bg-black/30 text-emerald-200' : 'text-green-100/75 hover:bg-black/20 hover:text-white'
              }`}
          >
            Toons
          </button>
        </div>
      </nav>

      <div className={`mt-auto flex items-center gap-2 border-t border-emerald-800/50 pt-2 ${sidebarOnLeft ? '' : 'flex-row-reverse'}`}>
        <button
          type="button"
          onClick={() => { onTabChange('about'); onFacilityChange(null); }}
          className={`${navButtonClass('about')} flex min-w-0 flex-1 items-center justify-center`}
        >
          About
        </button>
        <div className="h-10 w-px shrink-0 bg-emerald-800/60" aria-hidden="true" />
        <button
          type="button"
          onClick={onClose}
          className="inline-flex shrink-0 cursor-pointer transition-all"
          aria-label="Close Shticker Book"
          title="Close Shticker Book"
        >
          <BookIcon className="text-emerald-200" isOpen={true} />
        </button>
      </div>
    </div>
  );
}

// ─── ShtickerBook (root) ──────────────────────────────────────────────────────

export function ShtickerBook({
  selectedToonId,
  onToonSelect,
  sidebarOnLeft = false,
}: {
  selectedToonId?: string | null;
  onToonSelect?: (id: string | null) => void;
  sidebarOnLeft?: boolean;
}) {
  const CLOSE_ANIMATION_MS = 260;
  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [trackerEnabled, setTrackerEnabled] = useState<boolean | undefined>(undefined);
  const [hasLoadedSettings, setHasLoadedSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<InfoBookTab>(() => {
    try {
      const raw = localStorage.getItem('toonhqplus_shtickerbook_state');
      if (raw) {
        const parsed = JSON.parse(raw);
        const validTabs = ['facilities', 'field_office', 'boiler_calc', 'cog_calc', 'gag_calc', 'bosses', 'about', 'toon_tracker', 'reward_details', 'toons'];
        if (validTabs.includes(parsed.tab)) {
          return parsed.tab as InfoBookTab;
        }
      }
    } catch (e) { }
    return 'facilities';
  });

  const [activeFacility, setActiveFacility] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('toonhqplus_shtickerbook_state');
      if (raw) {
        const parsed = JSON.parse(raw);
        const tab = parsed.tab as InfoBookTab;
        const idx = parsed.facility;
        if (typeof idx === 'number') {
          if (tab === 'facilities' && idx >= 0 && idx < FACILITIES_INFO.length) return idx;
          if (tab === 'bosses' && idx >= 0 && idx < BOSSES_INFO.length) return idx;
        }
      }
    } catch (e) { }
    return null;
  });

  useEffect(() => {
    getSetting<boolean>('tracker-enabled').then(v => {
      setTrackerEnabled(v);
      setHasLoadedSettings(true);
    });

    const handleDbChange = (e: Event) => {
      const { store, key } = (e as CustomEvent).detail || {};
      if (store === 'settings' && key === 'tracker-enabled') {
        getSetting<boolean>('tracker-enabled').then(setTrackerEnabled);
      }
    };
    window.addEventListener('toonhqplus-db-changed', handleDbChange);
    return () => window.removeEventListener('toonhqplus-db-changed', handleDbChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        'toonhqplus_shtickerbook_state',
        JSON.stringify({ tab: activeTab, facility: activeFacility }),
      );
    } catch (e) { }
  }, [activeTab, activeFacility]);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.tab) {
        const validTabs = ['facilities', 'field_office', 'boiler_calc', 'cog_calc', 'gag_calc', 'bosses', 'about', 'toon_tracker', 'reward_details', 'toons'];
        if (validTabs.includes(detail.tab)) {
          setActiveTab(detail.tab as InfoBookTab);
          if (detail.tab === 'reward_details' && detail.category) {
            // We'll pass this via a window property or just let the component handle it if it's already using it
            (window as any)._pendingRewardCategory = detail.category;
          }
        }
      }
      setIsClosing(false);
      setIsOpen(true);
    };
    window.addEventListener('toonhqplus-open-shtickerbook', handleOpen);
    return () => window.removeEventListener('toonhqplus-open-shtickerbook', handleOpen);
  }, []);

  const closeBook = () => {
    if (isClosing) return;
    setIsClosing(true);
    window.setTimeout(() => {
      setIsOpen(false);
      setIsClosing(false);
    }, CLOSE_ANIMATION_MS);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') closeBook(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isClosing]);

  return (
    <>
      {!isOpen && (
        <OpenBookButton onClick={() => { setIsClosing(false); setIsOpen(true); }} sidebarOnLeft={sidebarOnLeft} />
      )}

      {isOpen && (
        <div
          className={`info-book-overlay fixed inset-0 z-[2147483646] bg-black/50 ${isClosing ? 'is-closing' : ''}`}
          onClick={closeBook}
        >
          <div
            data-book-calculator={['boiler_calc', 'cog_calc', 'gag_calc'].includes(activeTab) ? activeTab : undefined}
            className={`info-book-panel absolute bottom-4 overflow-hidden rounded-2xl border border-[#0a2e1d] bg-[#0c3622] shadow-2xl ${sidebarOnLeft ? 'right-4' : 'left-4'} ${isClosing ? 'is-closing' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <BookHeader activeTab={activeTab} />

            <div className="flex h-[calc(95vh-3.5rem)]">
              <BookSidebar
                activeTab={activeTab}
                activeFacility={activeFacility}
                onTabChange={setActiveTab}
                onFacilityChange={setActiveFacility}
                trackerEnabled={trackerEnabled}
                hasLoadedSettings={hasLoadedSettings}
                sidebarOnLeft={sidebarOnLeft}
                onClose={closeBook}
              />

              <div className={`flex-1 overflow-y-auto custom-scrollbar ${activeTab === 'toons' ? 'py-2' : 'p-4'}`}>
                {activeTab === 'facilities' && (
                  <FacilitiesTabContent activeFacility={activeFacility} setActiveFacility={setActiveFacility} />
                )}
                {activeTab === 'field_office' && <FieldOfficeTabContent />}
                {activeTab === 'boiler_calc' && <CalculatorPortalProvider><BoilerCalculator /></CalculatorPortalProvider>}
                {activeTab === 'cog_calc' && <CogCalculator />}
                {activeTab === 'gag_calc' && <GagCalculator />}
                {activeTab === 'bosses' && (
                  <BossesTabContent activeBoss={activeFacility} setActiveBoss={setActiveFacility} />
                )}
                {activeTab === 'toon_tracker' && (
                  <ToonTrackerTab
                    isExpanded={true}
                    selectedToonId={selectedToonId}
                    onToonSelect={onToonSelect}
                  />
                )}
                {activeTab === 'reward_details' && (
                  <ToonTrackerTab
                    isExpanded={true}
                    initialSubView="rewards_detail"
                    selectedToonId={selectedToonId}
                    onToonSelect={onToonSelect}
                  />
                )}
                {activeTab === 'toons' && (
                  <ToonTrackerTab
                    isExpanded={true}
                    initialSubView="toons"
                    selectedToonId={selectedToonId}
                    onToonSelect={onToonSelect}
                  />
                )}
                {activeTab === 'about' && <AboutTabContent />}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
