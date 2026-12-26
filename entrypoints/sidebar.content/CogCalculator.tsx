import { TOONS_HIT_CARDS, TOONS_HIT_COLOR, getToonsHitRounds } from './toonsHit';
import { GagButton, GagTooltip, HoverTip, SosCardImage, SosStars } from './components/GagButton';
import type { GagTooltipContent, GagTooltipPosition } from './components/GagButton';
import { SelectedGagSlot } from './components/Cog/SelectedGagSlot';
import { CalculatorPortalProvider, useCalculatorPortal } from './components/CalculatorPortal';
import { AccuracyDetails, useMobileAccuracy } from './components/AccuracyDetails';
import { getGagTooltipAccuracy } from './gagAccuracy';
import { REMOTE_FIRE_COLOR, REWARD_CONTAINER_COLOR } from './rewardColors';
import React, { useState, useId, useMemo, useEffect, useRef, useLayoutEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { gags as gagsConfig } from './gags';
import { calculateRoundAccuracy as calculateRoundAccuracyCore, MAX_TOON_ACCURACY, MAX_TRACK_EXP_BONUS } from './cogAccuracy';
import { clearRemoteIfDestroyed, wakeRemoteControlledCog } from './remoteRules';
import { applyDefenseUp, compareTrackAttackOrder, dropMissesCog, getCogTrackRuns, getFacilityDefenseDownStacks, getLayersBeforeLastHit, isClubPresident } from './facilityDamage';
import type { TrackHit } from './facilityDamage';
import { DEFAULT_ONE_LINER_ORDER_LEVEL, ONE_LINERS, ONE_LINER_GAG_INDEX, applyOneLinerOverrides, gagHitsCog, getGagHits, getGagImageStyle, getLureBoostsTrap, getOneLiner, getOneLinerTooltip, getPickedTarget, hasOneLinerSplash, isOneLiner, readStoredLureBoostsTrap, readStoredOneLinerOrderLevel, readStoredOneLinerOverrides, readStoredOneLinersShown, setLureBoostsTrap, setOneLinerOrderLevel, storeLureBoostsTrap, storeOneLinerOrderLevel, storeOneLinerOverrides, storeOneLinersShown } from './oneLiners';
import type { OneLinerOverrides } from './oneLiners';
import { OneLinerSettings } from './components/Cog/OneLinerSettings';
import { RoundStepper } from './components/Cog/RoundStepper';
import { DAMAGE_BONUS_KINDS, getDamageBonusKind } from './damageBonusKinds';
import { staticUrl } from './calculatorAssets';

// ─── Constants & Types ────────────────────────────────────────────────────────

// One-liners aren't released yet, so their controls stay hidden. The logic is kept for when they are.
const SHOW_ONE_LINERS = false;

const COG_HEALTH: Record<number, number> = {
  1: 6, 2: 12, 3: 20, 4: 30, 5: 42, 6: 56, 7: 72, 8: 90, 9: 110, 10: 132,
  11: 156, 12: 196, 13: 224, 14: 254, 15: 286, 16: 320, 17: 356, 18: 394, 19: 434, 20: 476
};

// Keep these as canonical decimal values. Constructing 0.6 as 0.2 * 3
// produces 0.6000000000000001 in JavaScript and changes Math.ceil outcomes.
const DEFENSE_DOWN_MULTIPLIERS = [0, 0.2, 0.4, 0.6];

import { browser } from 'wxt/browser';

function getExtensionImageUrl(path: string): string {
  const cleanPath = path.replace(/^\/+/, '');
  try {
    return browser.runtime.getURL(cleanPath as any);
  } catch (e) {
    return `/${cleanPath}`;
  }
}

export const COG_CHOICES = [
  ...[...Array(20)].map((_, i) => ({
    id: `${i + 1}`,
    label: `Level ${i + 1}`,
    hp: COG_HEALTH[i + 1],
    type: 'normal' as const,
    img: 'https://toonhq.org/static/assets/cogs/skelecog.png'
  })),
  { id: 'factory_scrap', label: 'Scrap Factory Foreman', hp: 250, type: 'boss' as const, img: getExtensionImageUrl('images/foreman.webp') },
  { id: 'factory_steel', label: 'Steel Factory Foreman', hp: 750, type: 'boss' as const, img: getExtensionImageUrl('images/foreman.webp') },
  { id: 'mint_coin', label: 'Coin Mint Auditor', hp: 750, type: 'boss' as const, img: getExtensionImageUrl('images/auditor.webp') },
  { id: 'mint_bullion', label: 'Bullion Mint Auditor', hp: 1150, type: 'boss' as const, img: getExtensionImageUrl('images/auditor.webp') },
  { id: 'office_junior', label: 'Junior Office Clerk', hp: 1100, type: 'boss' as const, img: getExtensionImageUrl('images/clerk.webp') },
  { id: 'office_senior', label: 'Senior Office Clerk', hp: 1500, type: 'boss' as const, img: getExtensionImageUrl('images/clerk.webp') },
  { id: 'golf_fairway', label: 'First Fairway President', hp: 1300, type: 'boss' as const, img: getExtensionImageUrl('images/president.webp') },
  { id: 'golf_fringe', label: 'Final Fringe President', hp: 1750, type: 'boss' as const, img: getExtensionImageUrl('images/president.webp') },
];

const SKELECOG_IMAGES = {
  sellbot: getExtensionImageUrl('images/Skelecog-sellbot-mrhollywood.webp'),
  cashbot: getExtensionImageUrl('images/Skelecog-cashbot-robberbaron.webp'),
  lawbot: getExtensionImageUrl('images/Skelecog-lawbot-bigwig.webp'),
  bossbot: getExtensionImageUrl('images/Skelecog-bossbot-thebigcheese.webp'),
} as const;

export function getSkelecogImage(preset?: string | null) {
  if (!preset) return SKELECOG_IMAGES.sellbot;
  if (/mint/i.test(preset)) return SKELECOG_IMAGES.cashbot;
  if (/office/i.test(preset)) return SKELECOG_IMAGES.lawbot;
  if (/fairway|fringe|golf/i.test(preset)) return SKELECOG_IMAGES.bossbot;
  return SKELECOG_IMAGES.sellbot;
}

const SOS_MOE = 'https://rendition.toontownrewritten.com/render/7401000001000000008b010e000e0e010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_SID = 'https://rendition.toontownrewritten.com/render/7401010101000b000b8b0101000101010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_BARB = 'https://rendition.toontownrewritten.com/render/7407020201011a011a0a1d17001717010400000000000000000000000000000000/portrait/128x128.webp';

const SOS_CLERK_WILL = 'https://rendition.toontownrewritten.com/render/740f010201000b000b05000a000a0a010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_CLERK_PENNY = 'https://rendition.toontownrewritten.com/render/74120201000019001908050c000c0c010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_CLERK_CLARA = 'https://rendition.toontownrewritten.com/render/741101020001090109171502000202010400000000000000000000000000000000/portrait/128x128.webp';

const SOS_STINKY_NED = 'https://rendition.toontownrewritten.com/render/7415000001000000008b0206000606010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_NANCY_GAS = 'https://rendition.toontownrewritten.com/render/7412000001010101010e1b08000808010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_LIL_OLDMAN = 'https://rendition.toontownrewritten.com/render/7411020101010501058b0915001515010400000000000000000000000000000000/portrait/128x128.webp';

const SOS_CLUMSY_NED = 'https://rendition.toontownrewritten.com/render/740c020201010701078b0a0c000c0c010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_FRANZ_NECKVEIN = 'https://rendition.toontownrewritten.com/render/740d000101000200028b0607000707010400000000000000000000000000000000/portrait/128x128.webp';
const SOS_BARNACLE_BESSIE = 'https://rendition.toontownrewritten.com/render/7414050200010c010c01190d000d0d010400000000000000000000000000000000/portrait/128x128.webp';


export const SOS_GAGS: Record<string, Array<{ gagIndex: number; damage: number; rounds?: number; dmgOthers?: number; dmgExpire?: number; image: string; name: string; isInstaKill?: boolean; isRemote?: boolean; isHeal?: boolean; stars?: number }>> = {
  trap: [
    { gagIndex: 3, damage: 60, image: SOS_CLERK_WILL, name: "Clerk Will" },
    { gagIndex: 4, damage: 120, image: SOS_CLERK_PENNY, name: "Clerk Penny" },
    { gagIndex: 5, damage: 180, image: SOS_CLERK_CLARA, name: "Clerk Clara" },
  ],
  toonsHit: TOONS_HIT_CARDS.map(card => ({ ...card, damage: 0, image: getExtensionImageUrl(card.image) })),
  special: [
    { gagIndex: 0, damage: 9999, image: getExtensionImageUrl('images/pinkslips.webp'), name: "Pink Slip", isInstaKill: true },
    { gagIndex: 1, damage: 0, rounds: 2, dmgOthers: 45, dmgExpire: 45, image: getExtensionImageUrl('images/remotes.webp'), name: "1-Star Damage Remote", isRemote: true, stars: 1 },
    { gagIndex: 2, damage: 0, rounds: 3, dmgOthers: 60, dmgExpire: 90, image: getExtensionImageUrl('images/remotes.webp'), name: "2-Star Damage Remote", isRemote: true, stars: 2 },
    { gagIndex: 3, damage: 0, rounds: 4, dmgOthers: 75, dmgExpire: 150, image: getExtensionImageUrl('images/remotes.webp'), name: "3-Star Damage Remote", isRemote: true, stars: 3 },
    { gagIndex: 4, damage: 0, rounds: 2, dmgOthers: 0, dmgExpire: 45, image: getExtensionImageUrl('images/remotesheal.webp'), name: "1-Star Heal Remote", isRemote: true, stars: 1, isHeal: true },
    { gagIndex: 5, damage: 0, rounds: 3, dmgOthers: 0, dmgExpire: 90, image: getExtensionImageUrl('images/remotesheal.webp'), name: "2-Star Heal Remote", isRemote: true, stars: 2, isHeal: true },
    { gagIndex: 6, damage: 0, rounds: 4, dmgOthers: 0, dmgExpire: 150, image: getExtensionImageUrl('images/remotesheal.webp'), name: "3-Star Heal Remote", isRemote: true, stars: 3, isHeal: true },
  ],
  sound: [
    { gagIndex: 3, damage: 35, image: SOS_BARB, name: "Barbara Seville" },
    { gagIndex: 4, damage: 55, image: SOS_SID, name: "Sid Sonata" },
    { gagIndex: 5, damage: 75, image: SOS_MOE, name: "Moe Zart" },
  ],
  lure: [
    { gagIndex: 3, damage: 0, image: SOS_STINKY_NED, name: "Stinky Ned", rounds: 4 },
    { gagIndex: 4, damage: 0, image: SOS_NANCY_GAS, name: "Nancy Gas", rounds: 5 },
    { gagIndex: 5, damage: 0, image: SOS_LIL_OLDMAN, name: "Lil Oldman", rounds: 6 },
  ],
  drop: [
    { gagIndex: 3, damage: 60, image: SOS_CLUMSY_NED, name: "Clumsy Ned" },
    { gagIndex: 4, damage: 100, image: SOS_FRANZ_NECKVEIN, name: "Franz Neckvein" },
    { gagIndex: 5, damage: 170, image: SOS_BARNACLE_BESSIE, name: "Barnacle Bessie" },
  ],
};

export const LURE_DURATIONS: Record<number, number> = {
  0: 3, 1: 3, 2: 4, 3: 4, 4: 5, 5: 5, 6: 9
};

type GagVariant = 'base' | 'organic' | 'sos' | 'oneliner';
export type SelectedGag = { trackId: string; gagIndex: number; variant: GagVariant; target: 'single' | 'all'; targetIdx?: number } | null;


function getSelectedGagTooltip(gag: SelectedGag): GagTooltipContent | undefined {
  if (!gag) return;
  const oneLiner = getOneLiner(gag);
  if (oneLiner) return getOneLinerTooltip(oneLiner);
  const sos = gag.variant === 'sos' ? SOS_GAGS[gag.trackId]?.find(card => card.gagIndex === gag.gagIndex) : undefined;
  if (sos) {
    if (gag.trackId === 'toonsHit') return { name: sos.name, rounds: sos.rounds, description: '+75% Gag Accuracy' };
    if (sos.isRemote) return { name: sos.name, rounds: sos.rounds,
      damage: sos.isHeal ? undefined : sos.dmgOthers, damageLabel: 'Damage per Round',
      description: `${sos.dmgExpire} Self Damage on Expiry` };
    if (sos.isInstaKill) return { name: sos.name, description: 'Instantly Defeats Eligible Cogs' };
    return { name: sos.name, accuracy: 'perfect', damage: gag.trackId === 'lure' ? undefined : sos.damage,
      rounds: gag.trackId === 'lure' ? sos.rounds : undefined };
  }
  const data = (gagsConfig as GagTrack[]).find(track => track.id === gag.trackId)?.gags[gag.gagIndex];
  if (!data) return;
  const organic = gag.variant === 'organic';
  return { name: `${organic ? 'Organic ' : ''}${data.name}`,
    damage: gag.trackId === 'lure' ? undefined : organic ? data.organic ?? data.base : data.base,
    accuracy: getGagTooltipAccuracy(gag.trackId, gag.gagIndex, organic),
    rounds: gag.trackId === 'lure' ? LURE_DURATIONS[gag.gagIndex] : undefined };
}

type GagTrack = {
  id: string;
  name: string;
  color: string;
  gags: Array<{ name: string; image: string; base: number; organic?: number }>;
};

interface Cog {
  id: string;
  isTrapped: boolean;
  isLured: boolean;
  isAttentive?: boolean;
  isDefenseDown?: boolean;
  isImmunity?: boolean;
  isOverpaid?: boolean;
  isRemoteDmg?: boolean;
  isRemoteHeal?: boolean;
  isTenure?: boolean;
  /** Fired Up from the Foreman's Field Promotion: 50% Defense Down for the next round. */
  isFiredUp?: boolean;
  /** Field Promotion permanently replaces the Foreman's Defense Up. */
  lostDefenseUp?: boolean;
  /** Rounds left of Attentive from the Auditor's Investment. */
  attentiveRounds?: number;
  lureDuration?: number;
  trapDamage?: number;
  /** The gag that laid the Cog's Trap, for the step list. */
  trapGag?: NonNullable<SelectedGag>;
  /** Defense Down a placed Portable Hole applies when it is sprung. */
  trapDefenseDown?: number;
  isV2?: boolean;
  isDead?: boolean;
  isOfficeSpawnedSupport?: boolean;
  hasTriggeredOfficeImmunity?: boolean;
  immunitySupportCount?: number;
  /** The round the Clerk's Witness Protection runs out when she has no allies to lose. */
  immunityEndsRound?: number;
  simMaxHp?: number;
  simRemainingHp?: number;
  remote?: {
    roundsLeft: number;
    damageToOthers: number;
    damageOnExpire: number;
    stars: number;
    isHeal: boolean;
  };
}

function withoutCogSimulationState(cog: Cog): Cog {
  const { isDead: _isDead, simMaxHp: _simMaxHp, simRemainingHp: _simRemainingHp, isFiredUp: _isFiredUp, lostDefenseUp: _lostDefenseUp, attentiveRounds: _attentiveRounds, trapGag: _trapGag, ...editableCog } = cog;
  return editableCog;
}

function formatAccuracy(value: number) { return Number(value.toFixed(2)).toString(); }

function calculateRoundAccuracy(roundGags: SelectedGag[], roundCogs: Cog[], toonsHit = false) {
  return calculateRoundAccuracyCore(
    roundGags,
    roundCogs,
    (cog, cogIndex) => COG_CHOICES.find((candidate) => candidate.id === cog.id)?.label ?? `Cog ${cogIndex + 1}`,
    toonsHit,
  );
}


const STATUS_EFFECTS = [
  { id: 'isTrapped', label: 'Trapped', icon: 'Statuseffect_trapped.webp', color: 'bg-orange-500', shadow: 'rgba(249,115,22,0.4)' },
  { id: 'isLured', label: 'Lured', icon: 'Statuseffect_lured.webp', color: 'bg-emerald-500', shadow: 'rgba(16,185,129,0.4)' },
  { id: 'isAttentive', label: 'Attentive', icon: 'Statuseffect_attentive.webp', color: 'bg-blue-500', shadow: 'rgba(59,130,246,0.4)' },
  { id: 'isDefenseDown', label: 'Defense Down', icon: 'Statuseffect_defensedown.webp', color: 'bg-red-500', shadow: 'rgba(239,68,68,0.4)' },
  { id: 'isDefenseUp', label: 'Defense Up', icon: 'Statuseffect_defenseup_Cog.webp', color: 'bg-blue-600', shadow: 'rgba(37,99,235,0.4)' },
  { id: 'isImmunity', label: 'Immunity', icon: 'Statuseffect_immunity.webp', color: 'bg-gray-500', shadow: 'rgba(107,114,128,0.4)' },
  { id: 'isOverpaid', label: 'Overpaid', icon: 'Statuseffect_overpaid.webp', color: 'bg-yellow-500', shadow: 'rgba(234,179,8,0.4)' },
  { id: 'isRemoteDmg', label: 'Remote DMG', icon: 'Statuseffect_remotedmg.webp', color: 'bg-violet-500', shadow: '#8b5cf6' },
  { id: 'isRemoteHeal', label: 'Remote HEAL', icon: 'Statuseffect_remotedmg.webp', color: 'bg-violet-500', shadow: '#8b5cf6' },
  { id: 'isTenure', label: 'Tenure', icon: 'Statuseffect_tenure.webp', color: 'bg-amber-500', shadow: 'rgba(245,158,11,0.4)' },
];

function getCogMaxHp(cog: Cog, allCogs: Cog[]): number {
  const choice = COG_CHOICES.find(x => x.id === cog.id);
  let baseHp = choice?.hp || 196;

  const isMintAuditor = cog.id === 'mint_coin' || cog.id === 'mint_bullion';
  if (!isMintAuditor) {
    const hasCoin = allCogs.some(c => c.id === 'mint_coin');
    const hasBullion = allCogs.some(c => c.id === 'mint_bullion');
    if (hasBullion) {
      baseHp += 200;
    } else if (hasCoin) {
      baseHp += 150;
    } else if (cog.isOverpaid) {
      baseHp += 150;
    }
  }

  return baseHp;
}

/** The Auditor only promotes Cogs below this level, and never past it (client AI). */
const PROMOTED_MAX_LEVEL = 18;

/** The level a Promoted Cog becomes, or null when it can't be promoted. */
function getPromotedCogId(cogId: string, auditorId: string): string | null {
  const level = Number(cogId);
  if (!Number.isInteger(level) || level < 1 || level >= PROMOTED_MAX_LEVEL) return null;
  return String(Math.min(PROMOTED_MAX_LEVEL, level + getPromotedLevels(auditorId)));
}

const COG_ROUNDS = 9;
const COG_SLOTS_PER_ROUND = 4;
const COG_SUPERVISOR_MOVES_KEY = 'cog-calc-supervisor-moves';
const COG_CLERK_SUMMONS_KEY = 'cog-calc-clerk-summons';

/**
 * A supervisor's special move in a round. It resolves after every Toon gag and
 * Remote of that round, so its effect lands on the next round.
 */
type SupervisorMoveId = 'fieldPromotion' | 'promoted' | 'investment' | 'bookSmart' | 'swingOil' | 'overwork';
type SupervisorMove = { id: SupervisorMoveId; targetIdx: number };
type SupervisorMoveChoice = SupervisorMove | null;

/**
 * The Clerk's summons in a round: the level summoned into each Cog slot (0-3),
 * 0 for none. null is automatic: every open slot the round she drops to half health.
 * Summoning isn't her attack, so it can share a round with Book Smart.
 */
type SummonChoice = number[] | null;
const MAX_CLERK_SUMMONS = 3;

const isFactoryForeman = (cogId: string) => cogId === 'factory_scrap' || cogId === 'factory_steel';
const isMintAuditorId = (cogId: string) => cogId === 'mint_coin' || cogId === 'mint_bullion';
const isOfficeClerkId = (cogId: string) => cogId === 'office_junior' || cogId === 'office_senior';
/** The harder facility of each HQ: Steel Factory, Bullion Mint, Senior Wing, Final Fringe. */
const isHardSupervisor = (cogId: string) => ['factory_steel', 'mint_bullion', 'office_senior', 'golf_fringe'].includes(cogId);
const byDifficulty = (easy: number, hard: number) => (supervisorId: string) => isHardSupervisor(supervisorId) ? hard : easy;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Field Promotion (Fired Up): the target loses Defense Up for good and takes 50% Defense Down for one round. */
const FIELD_PROMOTION_DEFENSE_DOWN = 0.5;

const getPromotedLevels = byDifficulty(1, 2);
/** Virtual Skelecog levels the Clerk summons from (picked at random in game). */
const getSummonLevels = (clerkId: string) => isHardSupervisor(clerkId) ? [9, 10, 11] : [7, 8, 9];
const getDefaultSummonLevel = (clerkId: string) => getSummonLevels(clerkId)[1];

/**
 * The Club President's reinforcements, called once as Presidential Protection
 * starts (client AI): two 2.0s and a regular Cog a level higher. The game
 * shuffles their order; here they arrive in this order.
 */
const getPresidentReinforcements = (presidentId: string) =>
  (isHardSupervisor(presidentId) ? [12, 12, 13] : [11, 11, 12]).map((level, idx) => ({ level, isV2: idx < 2 }));

/**
 * Each move's effects by the supervisor using it. Damage Up only changes Cog
 * attacks, so it's left out (and with it the President's Driving Range).
 */
const SUPERVISOR_MOVES: Record<SupervisorMoveId, {
  name: string;
  supervisorName: string;
  isUser: (cogId: string) => boolean;
  unlures?: boolean;
  heal?: (supervisorId: string) => number;
  attentiveRounds?: (supervisorId: string) => number;
  /** The Club President stays in battle at 0 health (Presidential Protection). */
  usableAtZeroHp?: boolean;
  onlyAtZeroHp?: boolean;
  /** What the move does besides healing and Attentive. */
  effect?: (supervisorId: string) => string;
}> = {
  fieldPromotion: {
    name: 'Field Promotion',
    supervisorName: 'Foreman',
    isUser: isFactoryForeman,
    unlures: true,
    effect: () => 'Replaces Defense Up with Defense Down 50% next round',
  },
  promoted: {
    name: 'Promoted',
    supervisorName: 'Auditor',
    isUser: isMintAuditorId,
    unlures: true,
    effect: (id) => `+${plural(getPromotedLevels(id), 'level')}`,
  },
  investment: {
    name: 'Investment',
    supervisorName: 'Auditor',
    isUser: isMintAuditorId,
    unlures: true,
    heal: byDifficulty(25, 50),
    attentiveRounds: byDifficulty(2, 3),
  },
  bookSmart: {
    name: 'Book Smart',
    supervisorName: 'Clerk',
    isUser: isOfficeClerkId,
    unlures: true,
    heal: byDifficulty(30, 50),
    attentiveRounds: byDifficulty(1, 2),
  },
  swingOil: {
    name: 'Swing Oil',
    supervisorName: 'President',
    isUser: isClubPresident,
    unlures: true,
    heal: byDifficulty(25, 50),
    usableAtZeroHp: true,
    onlyAtZeroHp: true,
  },
  overwork: {
    name: 'Overwork',
    supervisorName: 'President',
    isUser: isClubPresident,
    unlures: true,
    attentiveRounds: byDifficulty(1, 2),
    usableAtZeroHp: true,
  },
};
// Order matters: a move's index is part of the saved code.
const SUPERVISOR_MOVE_IDS = Object.keys(SUPERVISOR_MOVES) as SupervisorMoveId[];

/** A Cog's name in the step list. */
function getStepCogLabel(cogId: string, isV2: boolean) {
  const choice = COG_CHOICES.find(c => c.id === cogId);
  if (!choice) return 'Cog';
  return choice.type === 'normal' ? `Level ${choice.id}${isV2 ? ' 2.0' : ''}` : choice.label;
}

/** Attentive Cogs (every supervisor, or by status or move) stay lured 1 round. */
function isCogAttentive(cog: Cog) {
  return !!cog.isAttentive || (cog.attentiveRounds ?? 0) > 0 || COG_CHOICES.find(c => c.id === cog.id)?.type === 'boss';
}

/** One line on what a move does, for the move picker. */
function describeSupervisorMove(id: SupervisorMoveId, supervisorId: string) {
  const move = SUPERVISOR_MOVES[id];
  const heal = move.heal?.(supervisorId);
  const attentiveRounds = move.attentiveRounds?.(supervisorId);
  const parts = [
    move.effect?.(supervisorId),
    heal && `Heals ${heal}`,
    attentiveRounds && `Attentive for ${plural(attentiveRounds, 'round')}`,
  ].filter(Boolean);
  const notes = [
    move.onlyAtZeroHp && 'Only at 0 health.',
    move.unlures && 'Unlures the target.',
  ].filter(Boolean);
  return [`${parts.join(', ')}.`, ...notes].join(' ');
}

/** Cog cards are 5rem wide with 0.5rem gaps, plus the menu's padding and border. */
const getSupervisorMenuWidth = (cogCount: number) => Math.max(320, cogCount * 80 + (cogCount - 1) * 8 + 26);
const SUPERVISOR_MENU_HEIGHT = 420;
const PRESET_LOCKED_TIP: GagTooltipContent = { name: 'Facility lineup', description: 'Clear the facility to edit Cogs' };

/** A tooltip from "Name: details" text. */
function tipFromText(text: string): GagTooltipContent {
  const split = text.indexOf(': ');
  return split < 0 ? { name: text } : { name: text.slice(0, split), description: text.slice(split + 2) };
}

function getDefaultSupervisorMoves(): SupervisorMoveChoice[] {
  return Array.from({ length: COG_ROUNDS }, () => null);
}

/**
 * One base-36 character per round: 0 = no move, otherwise
 * move index * 4 + target + 1 (ToonCalc's share links use the same code).
 */
function encodeSupervisorMoves(moves: SupervisorMoveChoice[]) {
  const code = moves.map(move => move
    ? (SUPERVISOR_MOVE_IDS.indexOf(move.id) * COG_SLOTS_PER_ROUND + move.targetIdx + 1).toString(36)
    : '0').join('');
  return /[^0]/.test(code) ? code.replace(/0+$/, '') : '';
}

function decodeSupervisorMoves(code: string | null | undefined): SupervisorMoveChoice[] {
  return getDefaultSupervisorMoves().map((_, round) => {
    const value = Number.parseInt(code?.[round] ?? '', 36) - 1;
    const id = SUPERVISOR_MOVE_IDS[Math.floor(value / COG_SLOTS_PER_ROUND)];
    return value >= 0 && id ? { id, targetIdx: value % COG_SLOTS_PER_ROUND } : null;
  });
}

function getDefaultSummons(): SummonChoice[] {
  return Array.from({ length: COG_ROUNDS }, () => null);
}

/** Per round: x = automatic, or one base-36 level per Cog slot (0 = none). */
const AUTO_SUMMON_CODE = 'x';

function encodeSummons(summons: SummonChoice[]) {
  const code = summons.map(choice => choice
    ? choice.map(level => level > 0 ? level.toString(36) : '0').join('')
    : AUTO_SUMMON_CODE).join('');
  return code.replace(new RegExp(`${AUTO_SUMMON_CODE}+$`), '');
}

function decodeSummons(code: string | null | undefined): SummonChoice[] {
  const summons = getDefaultSummons();
  let index = 0;
  for (let round = 0; round < COG_ROUNDS && code && index < code.length; round++) {
    if (code[index] === AUTO_SUMMON_CODE) { index++; continue; }
    const levels = code.slice(index, index + COG_SLOTS_PER_ROUND);
    if (levels.length < COG_SLOTS_PER_ROUND) break;
    summons[round] = [...levels].map(char => Number.parseInt(char, 36) || 0);
    index += COG_SLOTS_PER_ROUND;
  }
  return summons;
}

function readStoredSummons() {
  try {
    return decodeSummons(localStorage.getItem(COG_CLERK_SUMMONS_KEY));
  } catch {
    return getDefaultSummons();
  }
}

function readStoredSupervisorMoves() {
  try {
    return decodeSupervisorMoves(localStorage.getItem(COG_SUPERVISOR_MOVES_KEY));
  } catch {
    return getDefaultSupervisorMoves();
  }
}

// ─── Components ───────────────────────────────────────────────────────────────

const TargetPopup = ({ trackId, gagIndex, variant, cogs, activePreset, cogDamages, getHealthColor, activePopup, setActivePopup, onSelectGag, currentRoundGags }: any) => {
  const isOpen = activePopup?.trackId === trackId && activePopup?.gagIndex === gagIndex && activePopup?.variant === variant && !activePopup?.subType;
  const root = useCalculatorPortal();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({ left: '50%', transform: 'translateX(-50%)', visibility: 'hidden' });
  const [arrowStyle, setArrowStyle] = useState<React.CSSProperties>({ left: '50%', transform: 'translateX(-50%)' });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (isOpen && popupRef.current) {
      const popupRect = popupRef.current.getBoundingClientRect();
      const containerRect = { left: 0, right: window.innerWidth };

      const button = anchorRef.current?.parentElement;
      if (!button) return;
      const buttonRect = button.getBoundingClientRect();

      const buttonCenter = buttonRect.left + buttonRect.width / 2;
      let targetLeft = buttonCenter - popupRect.width / 2;

      const margin = 8;
      if (targetLeft < containerRect.left + margin) {
        targetLeft = containerRect.left + margin;
      } else if (targetLeft + popupRect.width > containerRect.right - margin) {
        targetLeft = containerRect.right - margin - popupRect.width;
      }

      const top = Math.max(8, buttonRect.top - popupRect.height - 12);
      setPopupStyle({ position: 'fixed', top, left: targetLeft, transform: 'none', visibility: 'visible' });

      const relativeArrowLeft = buttonCenter - targetLeft;
      setArrowStyle({ left: `${relativeArrowLeft}px`, transform: 'translateX(-50%)' });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Splash one-liners (Croissant, Giant Flower, Elephant-in-a-Safe) also hit
  // other Cogs, so hovering a target lights those up too: like the hovered Cog
  // when they take the same damage (Croissant), dashed when they take less.
  const isCogDead = (cogIdx: number) => !!cogs[cogIdx]?.isDead;
  const gagRef = { trackId, gagIndex, variant };
  const pickTarget = (cogIdx: number) => getPickedTarget(gagRef, cogIdx, cogs.length, isCogDead);
  const splashGag = { ...gagRef, target: 'single' as const, targetIdx: pickTarget(hoveredIdx ?? 0) };
  const splashDamage = getOneLiner(splashGag)?.damage ?? 0;
  const splashHits = hoveredIdx !== null && hasOneLinerSplash(splashGag)
    ? getGagHits(splashGag, cogs.length, splashDamage, isCogDead).filter((hit) => hit.cogIdx !== hoveredIdx)
    : [];

  return <span ref={anchorRef}>{createPortal(
    <div ref={popupRef} style={popupStyle} className="fixed w-max bg-[#0c3622] p-2 rounded-2xl border border-white/10 shadow-2xl z-[2147483647] animate-in fade-in slide-in-from-bottom-2">
      <div className="flex gap-2">
        {cogs.map((cog: any, cogIdx: number) => {
          const choice = COG_CHOICES.find(c => c.id === cog.id);
          const maxHp = cog.simMaxHp ?? getCogMaxHp(cog, cogs);
          const dmg = cogDamages[cogIdx] || 0;
          const remainingTotal = cog.simRemainingHp ?? Math.max(0, (cog.isV2 ? maxHp * 2 : maxHp) - dmg);
          const outerHp = cog.isV2 ? Math.max(0, remainingTotal - maxHp) : 0;
          const innerHp = Math.min(maxHp, remainingTotal);
          const pInner = (innerHp / maxHp) * 100;
          const pOuter = (outerHp / maxHp) * 100;
          const labelStr = choice?.type === 'boss' ? choice.label.split(' ').slice(-1)[0] : `Level ${cog.id}`;
          const cogImage = choice?.type === 'normal' ? getSkelecogImage(activePreset) : choice?.img;
          const gagData = (SOS_GAGS[trackId] || []).find(s => s.gagIndex === gagIndex) || gagsConfig.find(t => t.id === trackId)?.gags[gagIndex];

          const isPinkSlip = trackId === 'special' && gagIndex === 0;
          const isRemote = (gagData as any)?.isRemote;
          const isSupervisor = choice?.type === 'boss';
          const hasMintSupervisor = cogs.some((c: any) => c.id === 'mint_coin' || c.id === 'mint_bullion');
          const isTenured = cog.isTenure || isSupervisor || hasMintSupervisor;

          const hasRemoteActive = !!cog.remote;
          const hasRemoteSelectedThisRound = currentRoundGags.some((g: any) => {
            if (!g || g.variant !== 'sos') return false;
            const info = (SOS_GAGS[g.trackId] || []).find(s => s.gagIndex === g.gagIndex);
            if (!info?.isRemote) return false;
            return g.target === 'all' || g.targetIdx === cogIdx;
          });
          const hasRemoteStatus = hasRemoteActive || hasRemoteSelectedThisRound;

          let isDisabled = !!((isPinkSlip || isRemote) && isTenured) || !!cog.isDead;
          if (isRemote && hasRemoteStatus) isDisabled = true;
          if (trackId === 'lure' && !isPinkSlip && !isRemote && cog.isLured && !cog.isDead) isDisabled = true;
          const isRailroadTargeting = trackId === 'trap' && gagIndex === 6;
          if (trackId === 'trap' && !isPinkSlip && !isRailroadTargeting && (cog.isTrapped || cog.isLured) && !cog.isDead) isDisabled = true;
          const splashHit = isDisabled ? undefined : splashHits.find((hit) => hit.cogIdx === cogIdx);
          const isFullHit = !!splashHit && splashHit.damage >= splashDamage;
          const spawnedSupportStyle = cog.isOfficeSpawnedSupport ? { filter: 'sepia(1) saturate(5.5) hue-rotate(-45deg) brightness(0.92)' } : undefined;

          return (
            <HoverTip key={cogIdx} content={cog.isDead && isClubPresident(cog.id) ? { name: 'Off Limits' } : null}>
            <button
              disabled={isDisabled}
              onClick={(e) => { e.stopPropagation(); onSelectGag(trackId, gagIndex, variant, pickTarget(cogIdx)); setActivePopup(null); }}
              onMouseEnter={() => setHoveredIdx(isDisabled ? null : cogIdx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`group/target relative flex flex-col items-center justify-between p-2 w-20 h-24 rounded-xl border transition-all overflow-hidden ${isDisabled ? 'border-white/10 opacity-20 cursor-not-allowed grayscale bg-black/80' : splashHit ? `bg-emerald-500/20 border-emerald-500 cursor-pointer ${isFullHit ? '' : 'border-dashed'}` : 'border-white/10 bg-black/40 hover:bg-emerald-500/20 hover:border-emerald-500 cursor-pointer'}`}
            >
              {cogImage && <img src={cogImage as string} alt={labelStr} className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${splashHit ? `opacity-80 ${isFullHit ? 'scale-110' : 'scale-105'}` : 'opacity-70'} group-hover/target:opacity-80 group-hover/target:scale-110`} style={spawnedSupportStyle} />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />
              <div className="relative z-10 flex flex-col items-center">
                <span className="text-[11px] font-black text-white/90 truncate max-w-full drop-shadow-md">{labelStr}</span>
              </div>
              <div className="relative z-10 w-full flex flex-col gap-1 mt-auto">
                <div className="h-2 w-full bg-black/60 rounded-full overflow-hidden relative border border-white/10">
                  <div className={`absolute top-0 left-0 bottom-0 transition-all duration-300 ${cog.isV2 && outerHp > 0 ? 'bg-fuchsia-500' : getHealthColor(pInner)}`} style={{ width: `${cog.isV2 && outerHp > 0 ? pOuter : pInner}%` }} />
                </div>
              </div>
            </button>
            </HoverTip>
          );
        })}
      </div>
      <div style={arrowStyle} className="absolute top-full w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-[#0c3622]"></div>
    </div>, root
  )}</span>;
};

const RemoteStarsPopup = ({ gagIndex, activePopup, setActivePopup }: any) => {
  const isOpen = activePopup?.trackId === 'special' && activePopup?.gagIndex === gagIndex && activePopup?.subType === 'stars';
  const root = useCalculatorPortal();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({ position: 'fixed', top: 0, left: 0, visibility: 'hidden' });
  const [arrowStyle, setArrowStyle] = useState<React.CSSProperties>({ position: 'absolute', left: '50%', transform: 'translateX(-50%)' });
  const tooltipId = useId();
  const [tooltip, setTooltip] = useState<{ index: number; content: GagTooltipContent; position: GagTooltipPosition } | null>(null);
  const showTooltip = (element: HTMLElement, index: number) => {
    const remote = SOS_GAGS.special.find(remote => remote.gagIndex === index);
    if (!remote) return;
    const bounds = element.getBoundingClientRect();
    const below = bounds.top < 140;
    const halfWidth = Math.min(96, (window.innerWidth - 16) / 2);
    setTooltip({ index, content: {
      name: remote.name,
      damage: remote.isHeal ? undefined : remote.dmgOthers,
      damageLabel: 'Damage per Round',
      rounds: remote.rounds,
      description: `${remote.dmgExpire} Self Damage on Expiry`,
    }, position: {
      left: Math.max(halfWidth + 8, Math.min(window.innerWidth - halfWidth - 8, bounds.left + bounds.width / 2)),
      top: below ? bounds.bottom + 8 : bounds.top - 8,
      below,
    } });
  };

  useLayoutEffect(() => {
    if (isOpen && popupRef.current) {
      const popup = popupRef.current;
      const popupRect = popup.getBoundingClientRect();
      const button = anchorRef.current?.parentElement;
      if (!button) return;
      const buttonRect = button.getBoundingClientRect();

      const buttonCenter = buttonRect.left + buttonRect.width / 2;
      let targetLeft = buttonCenter - popupRect.width / 2;

      const margin = 8;
      if (targetLeft < margin) targetLeft = margin;
      if (targetLeft + popupRect.width > window.innerWidth - margin) {
        targetLeft = window.innerWidth - margin - popupRect.width;
      }

      const targetTop = Math.max(8, buttonRect.top - popupRect.height - 12);

      setPopupStyle({ position: 'fixed', top: `${targetTop}px`, left: `${targetLeft}px`, visibility: 'visible' });
      setArrowStyle({ position: 'absolute', left: `${buttonCenter - targetLeft - 8}px`, transform: 'none' });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isHeal = gagIndex === 4;
  const items = isHeal ? [4, 5, 6] : [1, 2, 3];
  const getRemoteTitle = (remote: any) => {
    if (!remote) return '';

    const selfDamage = `${remote.dmgExpire} self damage after ${remote.rounds} rounds`;
    if (remote.isHeal) return `${remote.name} (${selfDamage})`;

    return `${remote.name} (${remote.dmgOthers} damage for ${remote.rounds} rounds, ${selfDamage})`;
  };

  return <span ref={anchorRef}>{createPortal(
    <div ref={popupRef} style={popupStyle} className="w-max bg-[#0c3622] border border-white/10 shadow-2xl p-4 rounded-2xl z-[2147483647] animate-in fade-in slide-in-from-bottom-2">
      <div className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-3 text-center">Select Level</div>
      <div className="flex gap-3">
        {items.map(idx => {
          const rem = SOS_GAGS.special.find((s: any) => s.gagIndex === idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => { e.stopPropagation(); setTooltip(null); setActivePopup({ trackId: 'special', gagIndex: idx, variant: 'sos' }); }}
              onMouseEnter={event => showTooltip(event.currentTarget, idx)}
              onMouseLeave={() => setTooltip(null)}
              onFocus={event => showTooltip(event.currentTarget, idx)}
              onBlur={() => setTooltip(null)}
              onKeyDown={event => { if (event.key === 'Escape') setTooltip(null); }}
              className="group/star relative flex flex-col items-center gap-2 p-3 bg-black/40 hover:bg-violet-500/20 hover:border-violet-500/50 border-white/5 rounded-xl border transition-all cursor-pointer min-w-[64px]"
              aria-label={getRemoteTitle(rem)}
              aria-describedby={tooltip?.index === idx ? tooltipId : undefined}
            >
              {rem && <div className="relative w-10 h-12">
                <SosCardImage src={rem.image} alt="" />
              </div>}
              {rem?.stars && <SosStars count={rem.stars} />}
              <span className="text-[10px] font-black text-white/80">{rem?.stars} Star</span>
            </button>
          );
        })}
      </div>
      <div style={arrowStyle} className="absolute top-full w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-[#0c3622]" />
      {tooltip && <GagTooltip id={tooltipId} content={tooltip.content} position={tooltip.position} />}
    </div>, root
  )}</span>;
};

function GagTrackRow({ track, mode, onSelectGag, cogs, activePreset, cogDamages, getHealthColor, activePopup, setActivePopup, currentRoundGags, isOrganic = false, fillWidth = false, hideDivider = false }: any) {
  const isBase = mode === 'base';
  const isOneLiner = mode === 'oneliner';
  const items = isBase ? track.gags
    : isOneLiner ? (ONE_LINERS[track.id] ? [ONE_LINERS[track.id]] : [])
      : (SOS_GAGS[track.id] || []).filter((s: any) => [3, 4, 5].includes(s.gagIndex));

  const getBaseTitle = (gag: any, idx: number) => {
    if (track.id === 'lure') return `${gag.name} (${LURE_DURATIONS[idx]} rounds)`;
    return `${gag.name} (${gag.base})`;
  };

  const getOrganicTitle = (gag: any, idx: number) => {
    const organicValue = gag.organic ?? gag.base;
    if (track.id === 'lure') return `${gag.name} (Organic ${organicValue}%, ${LURE_DURATIONS[idx]} rounds)`;
    return `${gag.name} (Organic ${organicValue})`;
  };

  const getSosTitle = (gag: any) => {
    if (track.id === 'toonsHit') return `${gag.name} (+75% accuracy, ${gag.rounds} rounds)`;
    if (track.id === 'lure' && gag.rounds) return `${gag.name} (${gag.rounds} rounds)`;
    return `${gag.name} (${gag.damage})`;
  };

  const handleGagClick = (e: React.MouseEvent, idx: number, variant: GagVariant) => {
    e.stopPropagation();
    const effectiveVariant: GagVariant = (isBase && isOrganic && variant === 'base') ? 'organic' : variant;

    const isAllTarget = isOneLiner ? ONE_LINERS[track.id]?.targeting === 'all' : track.id === 'sound' || (['trap', 'lure', 'drop', 'throw', 'squirt'].includes(track.id) && idx === 6) || (track.id === 'lure' && [1, 3, 5].includes(idx)) || (!isBase && [3, 4, 5].includes(idx));

    let livingCount = 0;
    let livingTargetIdx = -1;
    cogs.forEach((c: any, i: number) => { if (!c.isDead) { livingCount++; livingTargetIdx = i; } });

    if (!isAllTarget && livingCount === 1 && livingTargetIdx !== -1) {
      onSelectGag(track.id, idx, effectiveVariant, livingTargetIdx);
      setActivePopup(null);
    } else if (isAllTarget) {
      onSelectGag(track.id, idx, effectiveVariant);
      setActivePopup(null);
    } else {
      if (activePopup?.trackId === track.id && activePopup?.gagIndex === idx && activePopup?.variant === effectiveVariant) setActivePopup(null);
      else setActivePopup({ trackId: track.id, gagIndex: idx, variant: effectiveVariant });
    }
  };

  return (
    <div
      className={fillWidth ? 'gag-track-fill gap-0.5' : 'gag-track-row flex gap-0.5 sm:gap-1 h-16 items-center'}
      style={fillWidth ? { gridTemplateColumns: `repeat(${items.length}, 1fr)` } : undefined}
    >
      {!fillWidth && !hideDivider && mode !== 'base' && items.length > 0 && <div className="hidden sm:block w-px h-8 bg-white/10 mx-1" />}
      {items.map((gag: any, idx: number) => {
        const itemIdx = isBase ? idx : isOneLiner ? ONE_LINER_GAG_INDEX : gag.gagIndex;
        const variant: GagVariant = isBase ? 'base' : isOneLiner ? 'oneliner' : 'sos';
        const titleText = isBase ? (isOrganic ? getOrganicTitle(gag, idx) : getBaseTitle(gag, idx))
          : isOneLiner ? `${gag.name} (${track.id === 'lure' ? `${gag.rounds} round` : gag.damage})` : getSosTitle(gag);
        const organicTitle = isBase ? getOrganicTitle(gag, idx) : undefined;

        let gagDisabled = false;
        if (cogs.filter((c: any) => !c.isDead).length === 0) gagDisabled = true;

        return (
          <GagButton
            key={itemIdx}
            imageSrc={isBase || isOneLiner ? staticUrl(`/external/static/assets/gags/${gag.image}`) : gag.image}
            imageAlt={gag.name}
            imageScale={isBase ? 1 : isOneLiner ? gag.imageScale ?? 1 : 1.15}
            stars={isBase || isOneLiner ? undefined : gag.stars ?? gag.gagIndex}
            color={track.color}
            title={titleText}
            organicTitle={organicTitle}
            tooltipContent={isOneLiner ? getOneLinerTooltip(gag) : track.id === 'toonsHit'
              ? { name: gag.name, rounds: gag.rounds, description: '+75% Gag Accuracy' }
              : { name: `${isBase && isOrganic ? 'Organic ' : ''}${gag.name}`,
                  damage: track.id === 'lure' ? undefined : isBase ? (isOrganic ? gag.organic ?? gag.base : gag.base) : gag.damage,
                  accuracy: isBase ? getGagTooltipAccuracy(track.id, idx, isOrganic) : 'perfect',
                  rounds: track.id === 'lure' ? (isBase ? LURE_DURATIONS[idx] : gag.rounds) : undefined }}
            organicTooltipContent={isBase ? {
              name: `Organic ${gag.name}`,
              damage: track.id === 'lure' ? undefined : gag.organic ?? gag.base,
              accuracy: getGagTooltipAccuracy(track.id, idx, true),
              rounds: track.id === 'lure' ? LURE_DURATIONS[idx] : undefined,
            } : undefined}
            disabled={gagDisabled}
            onClick={(e: any) => handleGagClick(e, itemIdx, variant)}
            onOrganicClick={isBase ? ((e: any) => handleGagClick(e, itemIdx, 'organic')) : undefined}
            hasOrganic={isBase}
            isOrganicActive={isBase && isOrganic}
            targetPopup={<TargetPopup trackId={track.id} gagIndex={itemIdx} variant={variant} cogs={cogs} activePreset={activePreset} cogDamages={cogDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} onSelectGag={onSelectGag} currentRoundGags={currentRoundGags} />}
            organicTargetPopup={isBase ? <TargetPopup trackId={track.id} gagIndex={itemIdx} variant="organic" cogs={cogs} activePreset={activePreset} cogDamages={cogDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} onSelectGag={onSelectGag} currentRoundGags={currentRoundGags} /> : undefined}
          />
        );
      })}
    </div>
  );
}

function SpecialGagColumn({ mode, onSelectGag, cogs, activePreset, cogDamages, getHealthColor, activePopup, setActivePopup, currentRoundGags, horizontal = false, fillWidth = false }: any) {
  const isPinkSlip = mode === 'slips';
  const specialGags = SOS_GAGS.special;

  const handleGagClick = (e: React.MouseEvent, gagIndex: number) => {
    e.stopPropagation();
    if (!isPinkSlip) {
      if (activePopup?.trackId === 'special' && activePopup?.gagIndex === gagIndex && activePopup?.subType === 'stars') setActivePopup(null);
      else setActivePopup({ trackId: 'special', gagIndex, variant: 'sos', subType: 'stars' });
    } else {
      if (activePopup?.trackId === 'special' && activePopup?.gagIndex === gagIndex) setActivePopup(null);
      else setActivePopup({ trackId: 'special', gagIndex, variant: 'sos' });
    }
  };

  return (
    <div className={fillWidth ? (isPinkSlip ? '' : 'col-span-2') : horizontal ? '' : 'flex flex-col gap-2 mt-2'}>
      {isPinkSlip ? (
        <div className={fillWidth ? 'gag-track-fill grid-cols-1' : 'flex items-center gap-1'}>
          {!horizontal && <div className="hidden sm:block w-px h-8 bg-white/10 mx-1" />}
          <GagButton
            imageSrc={specialGags[0].image}
            imageAlt="Pink Slip"
            color={REMOTE_FIRE_COLOR}
            title="Pink Slip"
            onClick={(e: any) => handleGagClick(e, 0)}
            targetPopup={<TargetPopup trackId="special" gagIndex={0} variant="sos" cogs={cogs} activePreset={activePreset} cogDamages={cogDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} onSelectGag={onSelectGag} currentRoundGags={currentRoundGags} />}
          />
        </div>
      ) : (
        <div className={fillWidth ? 'gag-track-fill grid-cols-2 gap-0.5' : horizontal ? 'flex gap-1' : 'flex flex-col gap-6'}>
          {[1, 4].map(idx => (
            <div key={idx} className={fillWidth ? 'gag-track-fill grid-cols-1' : 'flex items-center gap-1'}>
              {!horizontal && <div className="hidden sm:block w-px h-8 bg-white/10 mx-1" />}
              <GagButton
                imageSrc={specialGags[idx].image}
                imageAlt={idx === 1 ? "Damage Remote" : "Heal Remote"}
                color={REMOTE_FIRE_COLOR}
                title={idx === 1 ? "Damage Remote" : "Heal Remote"}
                onClick={(e: any) => handleGagClick(e, idx)}
                targetPopup={
                  activePopup?.trackId === 'special' && [idx, idx + 1, idx + 2].includes(activePopup.gagIndex) && activePopup.subType !== 'stars'
                    ? <TargetPopup trackId="special" gagIndex={activePopup.gagIndex} variant="sos" cogs={cogs} activePreset={activePreset} cogDamages={cogDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} onSelectGag={onSelectGag} currentRoundGags={currentRoundGags} />
                    : <RemoteStarsPopup gagIndex={idx} activePopup={activePopup} setActivePopup={setActivePopup} />
                }
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type DamageLogEntry = { source: string; label: string; amount: number; isBonus: boolean };

/** One Cog as it stands after a step of the round simulation. */
export type SimStepCog = {
  /** The Cog in the slot at this step: summons and promotions change it. */
  cogId: string;
  isV2: boolean;
  isSummoned: boolean;
  maxHp: number;
  remainingHp: number;
  isDead: boolean;
  isLured: boolean;
  isTrapped: boolean;
  /** Defense Down later gags get on this Cog: status, Bull Market and one-liners. */
  defenseDown: number;
  /** Whether this step's gags touch the Cog. */
  isHit: boolean;
  /** Damage that landed on the Cog in this step. */
  landed: number;
  /** Track bonuses that landed with it. */
  bonuses: DamageLogEntry[];
  /** Health a supervisor move restored. */
  healed?: number;
  isImmune: boolean;
  isAttentive: boolean;
  hasRemote: boolean;
  /** What happened to the Cog in this step that damage alone doesn't show. */
  events: CogStepEvent[];
  /** The gag that laid the sprung Trap, when the simulation placed it. */
  trapGag?: NonNullable<SelectedGag>;
};

export type CogStepEvent =
  | 'trapSprung' | 'trapCancelled' | 'trapNotSet' | 'lureNoEffect' | 'miss' | 'instaKill' | 'immune'
  | 'remoteExpired' | 'remoteWoke' | 'immunityStart' | 'immunityEnd' | 'firedUpEnd' | 'attentiveEnd';

/** A supervisor's move or summons, for the step list. */
export type SimStepAction = { cogId: string; name: string; detail: string; blocked?: boolean };

/**
 * The round start, each group of gags in game order, Remotes, the supervisor's
 * move, then the end of the round. Gags whose damage lands together (see
 * getCogTrackRuns) share a step.
 */
export type SimStep = {
  kind: 'start' | 'gag' | 'remote' | 'supervisor' | 'end';
  /** The supervisor step's move and summons. */
  actions?: SimStepAction[];
  /** Bull Market's Defense Down this round, and (on the end step) next round. */
  bullMarket: number;
  bullMarketNext?: number;
  /** The gags acting in this step, with the Toon slot (0-3) that used each. */
  gags: Array<{ gag: NonNullable<SelectedGag>; slot: number }>;
  damageUp: number;
  cogs: SimStepCog[];
};

function addDamageLog(log: DamageLogEntry[], entry: DamageLogEntry) {
  if (entry.amount <= 0) return;
  const existing = log.find(e => e.source === entry.source && e.label === entry.label);
  if (existing) existing.amount += entry.amount;
  else log.push({ ...entry });
}

const FACILITY_PRESETS = [
  { name: "Scrap Factory", bossId: 'factory_scrap', cogs: [{ id: 'factory_scrap', isV2: false }, { id: '5', isV2: false }, { id: '5', isV2: false }, { id: '6', isV2: false }] },
  { name: "Steel Factory", bossId: 'factory_steel', cogs: [{ id: 'factory_steel', isV2: false }, { id: '11', isV2: false }, { id: '11', isV2: false }, { id: '12', isV2: false }] },
  { name: "Coin Mint", bossId: 'mint_coin', cogs: [{ id: 'mint_coin', isV2: false }, { id: '10', isV2: false }, { id: '10', isV2: false }, { id: '9', isV2: false }] },
  { name: "Bullion Mint", bossId: 'mint_bullion', cogs: [{ id: 'mint_bullion', isV2: false }, { id: '12', isV2: false }, { id: '12', isV2: false }, { id: '11', isV2: false }] },
  { name: "Junior Office", bossId: 'office_junior', cogs: [{ id: '11', isV2: false }, { id: 'office_junior', isV2: false }, { id: '11', isV2: false }] },
  { name: "Senior Office", bossId: 'office_senior', cogs: [{ id: '13', isV2: false }, { id: 'office_senior', isV2: false }, { id: '13', isV2: false }] },
  { name: "First Fairway", bossId: 'golf_fairway', cogs: [{ id: '11', isV2: false }, { id: 'golf_fairway', isV2: false }, { id: '11', isV2: false }, { id: '10', isV2: false }] },
  { name: "Final Fringe", bossId: 'golf_fringe', cogs: [{ id: '13', isV2: false }, { id: 'golf_fringe', isV2: false }, { id: '13', isV2: false }, { id: '12', isV2: false }] },
];

const DEFAULT_COGS: Cog[] = [
  { id: '11', isTrapped: false, isLured: false, isV2: false },
  { id: '12', isTrapped: false, isLured: false, isV2: false },
  { id: '13', isTrapped: false, isLured: false, isV2: false },
  { id: '14', isTrapped: false, isLured: false, isV2: false },
];

function CogCalculatorContent() {
  const root = useCalculatorPortal();
  const mobileAccuracy = useMobileAccuracy();
  const [cogs, setCogs] = useState<Cog[]>(() => {
    const saved = localStorage.getItem('cog-calc-cogs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse saved cogs", e);
      }
    }
    return DEFAULT_COGS.map(c => ({ ...c }));
  });

  const [selectedGagsByRound, setSelectedGagsByRound] = useState<SelectedGag[][]>(() => {
    const saved = localStorage.getItem('cog-calc-gags');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 9) {
          return parsed;
        }
      } catch (e) {
        console.error("Failed to parse saved gags", e);
      }
    }
    return [
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ];
  });

  const [supervisorMoves, setSupervisorMoves] = useState<SupervisorMoveChoice[]>(readStoredSupervisorMoves);
  const [clerkSummons, setClerkSummons] = useState<SummonChoice[]>(readStoredSummons);
  /** Round whose supervisor move menu is open, and where it opens. */
  const [supervisorMenuRound, setSupervisorMenuRound] = useState<{ round: number; moveId: SupervisorMoveId | 'summon'; left: number; top: number; placement: 'above' | 'below'; arrowLeft: number } | null>(null);
  const [activeRound, setActiveRound] = useState<number>(0);
  const [activeGagSlot, setActiveGagSlot] = useState<number>(0);
  const [activePopup, setActivePopup] = useState<{ trackId: string; gagIndex: number; variant: GagVariant, subType?: string } | null>(null);
  const [activeCogSlot, setActiveCogSlot] = useState<number | null>(null);
  const [presetMenuOpen, setPresetMenuOpen] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<string | null>(localStorage.getItem('cog-calc-preset') || null);
  const [roundAccuracyTooltip, setRoundAccuracyTooltip] = useState<{ result: ReturnType<typeof calculateRoundAccuracy>; round: number; anchor: { left: number; top: number; bottom: number }; root: Element | DocumentFragment } | null>(null);
  const [roundAccuracyTooltipPosition, setRoundAccuracyTooltipPosition] = useState<{ left: number; top: number } | null>(null);
  const roundAccuracyTooltipRef = useRef<HTMLDivElement>(null);
  const [roundDamageTooltip, setRoundDamageTooltip] = useState<{ round: number; left: number; top: number; placement: 'above' | 'below'; maxHeight: number } | null>(null);
  /** Round shown in the step-by-step view, if open. */
  const [stepperRound, setStepperRound] = useState<number | null>(null);
  const [oneLinerOverrides, setOneLinerOverrides] = useState<OneLinerOverrides>(readStoredOneLinerOverrides);
  const [oneLinerOrderLevel, setOneLinerOrderLevelState] = useState(readStoredOneLinerOrderLevel);
  const [lureBoostsTrap, setLureBoostsTrapState] = useState(readStoredLureBoostsTrap);
  const [oneLinerSettingsOpen, setOneLinerSettingsOpen] = useState(false);
  // A calculation that already uses one-liners opens with them shown.
  const [oneLinersShown, setOneLinersShown] = useState(() => SHOW_ONE_LINERS && (readStoredOneLinersShown() || selectedGagsByRound.some((round) => round.some(isOneLiner))));
  /** Bumped on each reveal so the pop-in animation replays; 0 = no animation. */
  const [oneLinerRevealKey, setOneLinerRevealKey] = useState(0);

  useLayoutEffect(() => {
    const tooltip = roundAccuracyTooltipRef.current;
    if (!roundAccuracyTooltip || !tooltip) {
      setRoundAccuracyTooltipPosition(null);
      return;
    }

    const viewportPadding = 8;
    const tooltipGap = 12;
    const bounds = tooltip.getBoundingClientRect();
    const halfWidth = bounds.width / 2;
    const left = Math.min(window.innerWidth - viewportPadding - halfWidth, Math.max(viewportPadding + halfWidth, roundAccuracyTooltip.anchor.left));
    const belowTop = roundAccuracyTooltip.anchor.bottom + tooltipGap;
    const aboveTop = roundAccuracyTooltip.anchor.top - bounds.height - tooltipGap;
    const top = belowTop + bounds.height <= window.innerHeight - viewportPadding
      ? belowTop
      : Math.max(viewportPadding, Math.min(window.innerHeight - viewportPadding - bounds.height, aboveTop));

    setRoundAccuracyTooltipPosition({ left, top });
  }, [roundAccuracyTooltip]);

  useEffect(() => {
    localStorage.setItem('cog-calc-cogs', JSON.stringify(cogs));
  }, [cogs]);

  useEffect(() => {
    localStorage.setItem('cog-calc-gags', JSON.stringify(selectedGagsByRound));
  }, [selectedGagsByRound]);

  useEffect(() => {
    if (activePreset) localStorage.setItem('cog-calc-preset', activePreset);
    else localStorage.removeItem('cog-calc-preset');
  }, [activePreset]);

  useEffect(() => {
    try {
      localStorage.setItem(COG_SUPERVISOR_MOVES_KEY, encodeSupervisorMoves(supervisorMoves));
    } catch { /* storage unavailable */ }
  }, [supervisorMoves]);

  useEffect(() => {
    try {
      localStorage.setItem(COG_CLERK_SUMMONS_KEY, encodeSummons(clerkSummons));
    } catch { /* storage unavailable */ }
  }, [clerkSummons]);

  const gagTracks = useMemo(() => {
    return (gagsConfig as GagTrack[]).filter(t => t.id !== 'toonup');
  }, []);

  const handleSelectGag = (trackId: string, gagIndex: number, variant: GagVariant, targetIdx?: number) => {
    const sosData = variant === 'sos' ? (SOS_GAGS[trackId] || []).find(s => s.gagIndex === gagIndex) : null;
    const isSosInstaKill = sosData?.isInstaKill;
    const isRemote = sosData?.isRemote;
    const oneLiner = getOneLiner({ trackId, gagIndex, variant });
    const isAllTarget = oneLiner ? oneLiner.targeting === 'all' : trackId === 'sound' || (variant === 'sos' && !isSosInstaKill && !isRemote) || (['trap', 'lure', 'drop', 'throw', 'squirt'].includes(trackId) && gagIndex === 6) || (trackId === 'lure' && [1, 3, 5].includes(gagIndex));

    setSelectedGagsByRound(prev => {
      const next = [...prev.map(r => [...r])];
      next[activeRound][activeGagSlot] = {
        trackId,
        gagIndex,
        variant,
        target: isAllTarget ? 'all' : 'single',
        targetIdx: isAllTarget ? undefined : (targetIdx ?? 0)
      };
      return next;
    });
    setActiveGagSlot(prev => {
      const nextSlot = (prev + 1) % 4;
      if (nextSlot === 0) {
        setActiveRound(r => Math.min(r + 1, 8));
      }
      return nextSlot;
    });
  };

  const clearGagSlot = (rIdx: number, slotIdx: number) => {
    setSelectedGagsByRound(prev => {
      const next = [...prev.map(r => [...r])];
      next[rIdx][slotIdx] = null;
      return next;
    });
    setActiveRound(rIdx);
    setActiveGagSlot(slotIdx);
  };

  const getGagDamage = (gag: SelectedGag): number => {
    if (!gag) return 0;
    const track = gagTracks.find(t => t.id === gag.trackId);
    if (!track) return 0;

    if (gag.variant === 'sos') {
      const sos = (SOS_GAGS[gag.trackId] || []).find(s => s.gagIndex === gag.gagIndex);
      return sos?.damage ?? 0;
    }

    const oneLiner = getOneLiner(gag);
    if (oneLiner) return oneLiner.damage;

    const gagData = track.gags[gag.gagIndex];
    if (!gagData) return 0;

    return gag.variant === 'organic' ? (gagData.organic ?? gagData.base) : gagData.base;
  };

  const roundResults = useMemo(() => {
    let currentCogs: Cog[] = cogs.map(c => ({
      ...c,
      lureDuration: 0,
      trapDamage: 0,
      remote: c.remote ? { ...c.remote } : undefined
    }));
    let cogStates = cogs.map(c => {
      return {
        maxHp: getCogMaxHp(c, cogs),
        layer: c.isV2 ? 2 : 1,
        damageOnCurrentLayer: 0,
        totalEffectiveDamage: 0,
      };
    });

    let cumulativeDamages = currentCogs.map(() => 0);
    let clerkSummonsUsed = 0;
    let presidentHasSummoned = false;
    let presidentQueue: Array<{ level: number; isV2: boolean }> = [];
    const results = [];

    for (let r = 0; r < 9; r++) {
      const currentCogCount = currentCogs.length;
      const currentCogIndexes = currentCogs.map((_, idx) => idx);
      const selectedGags = selectedGagsByRound[r];
      const cogDamagesThisRound = Array(currentCogCount).fill(0);
      const trackDamages: Record<string, number> = {};
      const trapDamageOnCog = currentCogs.map(c => c.trapDamage || 0);
      const damageLog = currentCogs.map(() => [] as DamageLogEntry[]);

      const getRemainingHp = (idx: number) => {
        const state = cogStates[idx];
        const cog = currentCogs[idx];
        if (!state || !cog) return 0;
        const totalHp = state.maxHp * (cog.isV2 ? 2 : 1);
        return Math.max(0, totalHp - state.totalEffectiveDamage);
      };

      const getOfficeClerkIndex = () => currentCogs.findIndex(c => isOfficeClerkId(c.id));
      const countAliveOfficeSupports = (clerkIdx: number) =>
        currentCogs.reduce((count, _, idx) => count + (idx !== clerkIdx && cogStates[idx]?.layer > 0 ? 1 : 0), 0);

      const syncExistingOfficeClerkImmunity = () => {
        const clerkIdx = getOfficeClerkIndex();
        if (clerkIdx === -1) return;

        const clerk = currentCogs[clerkIdx];
        const clerkState = cogStates[clerkIdx];
        if (clerkState.layer === 0) {
          clerk.isImmunity = false;
          clerk.hasTriggeredOfficeImmunity = false;
          clerk.immunityEndsRound = undefined;
          clerk.immunitySupportCount = undefined;
          return;
        }

        const aliveSupports = countAliveOfficeSupports(clerkIdx);
        if (clerk.isImmunity && (clerk.immunitySupportCount ?? 0) > aliveSupports) {
          clerk.isImmunity = false;
          clerk.immunitySupportCount = undefined;
        }
      };

      /** True when the Clerk's Witness Protection starts this round. */
      const activateOfficeClerkImmunity = () => {
        const clerkIdx = getOfficeClerkIndex();
        if (clerkIdx === -1) return false;

        const clerk = currentCogs[clerkIdx];
        const clerkState = cogStates[clerkIdx];
        if (clerkState.layer === 0 || clerk.isImmunity || clerk.hasTriggeredOfficeImmunity) return false;

        const totalHp = clerkState.maxHp * (clerk.isV2 ? 2 : 1);
        const remainingHp = getRemainingHp(clerkIdx);
        if (remainingHp > 0 && remainingHp <= totalHp / 2) {
          clerk.isImmunity = true;
          clerk.hasTriggeredOfficeImmunity = true;
          clerk.immunitySupportCount = countAliveOfficeSupports(clerkIdx);
          return true;
        }
        return false;
      };

      /**
       * A summoned Cog joins in `slot`: a defeated Cog's place, or the next
       * place past the end of the lineup. Returns the slot it took.
       */
      const placeCogInSlot = (slot: number, spawnedCog: Cog) => {
        const state = {
          maxHp: getCogMaxHp(spawnedCog, currentCogs),
          layer: spawnedCog.isV2 ? 2 : 1,
          damageOnCurrentLayer: 0,
          totalEffectiveDamage: 0,
        };
        if (slot < currentCogs.length) {
          currentCogs[slot] = spawnedCog;
          cogStates[slot] = state;
          // The defeated Cog's damage this round still shows in the round's
          // breakdown, but the new Cog starts the next round unhurt.
          cumulativeDamages[slot] = -(cogDamagesThisRound[slot] ?? 0);
          trapDamageOnCog[slot] = 0;
        } else {
          currentCogs.push(spawnedCog);
          cogStates.push(state);
          cumulativeDamages.push(0);
          // Keep this round's per-cog arrays the same length as currentCogs.
          cogDamagesThisRound.push(0);
          damageLog.push([]);
          trapDamageOnCog.push(0);
        }
        return Math.min(slot, currentCogs.length - 1);
      };

      const finalizeOfficeClerkImmunity = () => {
        const clerkIdx = getOfficeClerkIndex();
        if (clerkIdx !== -1 && officeClerkHadImmunityAtRoundStart) {
          const clerk = currentCogs[clerkIdx];
          const clerkState = cogStates[clerkIdx];
          if (clerkState.layer === 0) {
            clerk.isImmunity = false;
            clerk.hasTriggeredOfficeImmunity = false;
            clerk.immunityEndsRound = undefined;
            clerk.immunitySupportCount = undefined;
          } else {
            const aliveSupports = countAliveOfficeSupports(clerkIdx);
            if (clerk.isImmunity && (officeClerkSupportsAtRoundStart > aliveSupports || clerk.immunityEndsRound === r)) {
              clerk.isImmunity = false;
              clerk.immunitySupportCount = undefined;
              clerk.immunityEndsRound = undefined;
            }
          }
        }
        return activateOfficeClerkImmunity();
      };

      syncExistingOfficeClerkImmunity();
      const officeClerkIdxAtRoundStart = getOfficeClerkIndex();
      const officeClerkHadImmunityAtRoundStart = officeClerkIdxAtRoundStart !== -1 && !!currentCogs[officeClerkIdxAtRoundStart].isImmunity;
      const officeClerkSupportsAtRoundStart = officeClerkIdxAtRoundStart !== -1 ? countAliveOfficeSupports(officeClerkIdxAtRoundStart) : 0;

      const hasForeman = currentCogs.some(c => isFactoryForeman(c.id));
      // Bull Market belongs to the Auditor mechanic, not the Bullion preset.
      // Use whichever Auditor is actually present and alive so custom lineups
      // and both Mint difficulties behave consistently.
      const isMintAuditor = (cog: Cog) => isMintAuditorId(cog.id);
      const getBullMarket = () => {
        const activeMintAuditor = currentCogs.find((c, i) => isMintAuditor(c) && cogStates[i].layer > 0);
        const deadNonAuditors = currentCogs.filter((c, i) => !isMintAuditor(c) && cogStates[i].layer === 0).length;
        if (!activeMintAuditor || deadNonAuditors % 2 === 0) return 0;
        return activeMintAuditor.id === 'mint_bullion' ? 0.5 : 0.25;
      };
      const bullMarketMultiplier = getBullMarket();
      const isBullMarketActive = bullMarketMultiplier > 0;
      const getDefenseBonusLabel = (multiplier: number) => {
        const percent = Math.round(multiplier * 100);
        if (!isBullMarketActive) return `Defense Down (${percent}%)`;
        return multiplier > bullMarketMultiplier ? `Defense Down + Bull Market (${percent}%)` : `Bull Market (${percent}%)`;
      };

      const getDefenseDownStacks = (cog: Cog) => {
        // Read the live layers so a kill in an earlier gag track immediately
        // buffs later tracks in this same round (for example Sound then Drop).
        return getFacilityDefenseDownStacks(
          cog.id,
          cogStates.map(state => state.layer),
          !!cog.isDefenseDown,
        );
      };

      // Fired Up from last round's Field Promotion: 50% Defense Down this round.
      const firedUpDefenseDown = (idx: number) => currentCogs[idx]?.isFiredUp ? FIELD_PROMOTION_DEFENSE_DOWN : 0;

      // One-liner Defense Down (per Cog) and Toon Damage Up (every Cog) boost
      // the gag tracks after the one that applied them, for this round only.
      // Damage Up also boosts the Sound gags used alongside the Conch Shell.
      const oneLinerDefenseDown = currentCogs.map(() => 0);
      let oneLinerDamageUp = 0;

      const steps: SimStep[] = [];
      const recordStep = (
        kind: SimStep['kind'],
        damageUp: number,
        getCog: (idx: number) => Omit<SimStepCog, 'cogId' | 'isV2' | 'isSummoned' | 'maxHp' | 'remainingHp' | 'isDead' | 'defenseDown' | 'isImmune' | 'isAttentive' | 'hasRemote' | 'events'>
          & { oneLinerDefenseDown: number; events?: CogStepEvent[] },
        gags: SimStep['gags'] = [],
        actions?: SimStepAction[],
        bullMarketNext?: number,
      ) => {
        steps.push({
          kind, gags, damageUp, actions, bullMarket: bullMarketMultiplier, bullMarketNext,
          cogs: currentCogs.map((cog, idx) => {
            const { oneLinerDefenseDown: effectDefenseDown, ...stepCog } = getCog(idx);
            const stacks = getDefenseDownStacks(cog);
            const statusDefenseDown = stacks > 0 ? DEFENSE_DOWN_MULTIPLIERS[stacks] ?? stacks * 0.2 : 0;
            const isAlive = cogStates[idx].layer > 0;
            return {
              events: [],
              ...stepCog,
              isImmune: isAlive && !!cog.isImmunity,
              isAttentive: isAlive && (!!cog.isAttentive || (cog.attentiveRounds ?? 0) > 0),
              hasRemote: isAlive && !!cog.remote,
              cogId: cog.id,
              isV2: !!cog.isV2,
              isSummoned: !!cog.isOfficeSpawnedSupport,
              maxHp: cogStates[idx].maxHp,
              remainingHp: getRemainingHp(idx),
              isDead: cogStates[idx].layer === 0,
              defenseDown: cogStates[idx].layer === 0 ? 0 : statusDefenseDown + bullMarketMultiplier + firedUpDefenseDown(idx) + effectDefenseDown,
            };
          }),
        });
      };
      const quietStepCog = (idx: number) => ({
        isLured: !!currentCogs[idx].isLured && cogStates[idx].layer > 0,
        isTrapped: !!currentCogs[idx].isTrapped && cogStates[idx].layer > 0,
        oneLinerDefenseDown: 0, isHit: false, landed: 0, bonuses: [] as DamageLogEntry[],
      });
      recordStep('start', 0, quietStepCog);

      const trackOrder = ['special', 'trap', 'lure', 'sound', 'throw', 'squirt', 'drop'];

      trackOrder.forEach(trackId => {
        // Game order: lower gag level first, then the rightmost toon first.
        const gagsInTrack = selectedGags
          .filter((g): g is NonNullable<SelectedGag> => g?.trackId === trackId)
          .sort((a, b) => compareTrackAttackOrder(
            { slot: selectedGags.indexOf(a), gagIndex: a.gagIndex },
            { slot: selectedGags.indexOf(b), gagIndex: b.gagIndex },
          ));
        if (gagsInTrack.length === 0) return;
        const hasRailroadConflict = trackId === 'trap'
          && gagsInTrack.length > 1
          && gagsInTrack.some(gag => gag?.gagIndex === 6);

        const hitCounts = Array(currentCogCount).fill(0);
        const trackBaseDamages = Array(currentCogCount).fill(0);
        const defenseDownMultipliers = currentCogs.map((cog, idx) => {
          if (['trap', 'lure'].includes(trackId)) return 0;

          const defenseDownStacks = getDefenseDownStacks(cog);
          const statusMultiplier = defenseDownStacks > 0
            ? DEFENSE_DOWN_MULTIPLIERS[defenseDownStacks] ?? (defenseDownStacks * 0.2)
            : 0;
          return statusMultiplier + bullMarketMultiplier + firedUpDefenseDown(idx);
        });

        const effectDefenseDown = [...oneLinerDefenseDown];
        const effectDamageUp = trackId === 'sound'
          ? Math.max(oneLinerDamageUp, ...gagsInTrack.map((gag) => getOneLiner(gag)?.damageUp ?? 0))
          : oneLinerDamageUp;
        const isDeadNow = (cogIdx: number) => cogStates[cogIdx]?.layer === 0;

        const luredAtStartOfPhase = currentCogs.map(c => c.isLured);
        const trappedAtStartOfPhase = currentCogs.map(c => c.isTrapped);
        const remoteAtStartOfPhase = currentCogs.map(c => !!c.remote);
        // Elephant-in-a-Safe rolls against its target: if that Cog is lured,
        // the splash onto the other Cogs misses too.
        const gagMisses = (gag: NonNullable<SelectedGag>, cogIdx: number) => trackId === 'drop'
          && (dropMissesCog(gag, cogIdx, selectedGags, luredAtStartOfPhase, remoteAtStartOfPhase)
            || (hasOneLinerSplash(gag) && luredAtStartOfPhase[gag.targetIdx ?? 0] && !remoteAtStartOfPhase[cogIdx]));

        // Missed gags still count toward the same-gag bonus: a single Drop that
        // lands keeps its 20% even when the Drop SOS with it misses.
        gagsInTrack.forEach(gag => {
          if (!gag) return;
          getGagHits(gag, currentCogCount, 0, isDeadNow).forEach(({ cogIdx: t }) => {
            if (t < 0 || t >= currentCogCount) return;
            hitCounts[t]++;
          });
        });

        const phaseDamage = Array(currentCogCount).fill(0);
        const phaseLog = currentCogs.map(() => [] as DamageLogEntry[]);
        const instaKillThisPhase = Array(currentCogCount).fill(false);
        const trackHits: TrackHit[] = [];
        // What each attack (in game order) deals each Cog; null when it doesn't touch it.
        const attackDamage = gagsInTrack.map(() => currentCogs.map(() => null as number | null));
        const instaKillAttack: Array<number | undefined> = currentCogs.map(() => undefined);
        // Lure, Trap and one-liner effects as they stand after each attack.
        const attackStatus: Array<{ isLured: boolean[]; isTrapped: boolean[]; defenseDown: number[]; damageUp: number }> = [];
        // Events on each Cog, by the attack that caused them.
        const cogEvents = currentCogs.map(() => [] as Array<{ attackIdx: number; event: CogStepEvent; gag?: NonNullable<SelectedGag> }>);
        const addCogEvent = (cogIdx: number, attackIdx: number, event: CogStepEvent, gag?: NonNullable<SelectedGag>) =>
          cogEvents[cogIdx]?.push({ attackIdx, event, gag });

        gagsInTrack.forEach((gag, attackIdx) => {
          const slot = selectedGags.indexOf(gag);
          let baseDmg = getGagDamage(gag);
          const isPinkSlip = gag.trackId === 'special' && gag.gagIndex === 0;
          const sosData = gag.variant === 'sos' ? (SOS_GAGS[gag.trackId] || []).find(s => s.gagIndex === gag.gagIndex) : null;
          const isInstaKill = sosData?.isInstaKill;
          const isRemote = sosData?.isRemote;
          const oneLiner = getOneLiner(gag);

          const landHit = (cogIdx: number, hitDmg: number) => {
            const cog = currentCogs[cogIdx];
            let currentDmg = hitDmg;
            const defenseDownStacks = getDefenseDownStacks(cog);

            const choice = COG_CHOICES.find(c => c.id === cog.id);
            const hasMintSup = currentCogs.some(c => isMintAuditorId(c.id));
            const isTenured = cog.isTenure || choice?.type === 'boss' || hasMintSup;
            const isImmune = !!cog.isImmunity;

            if (isRemote && sosData && !isTenured) {
              if (trackId === 'lure' || (sosData as any).isHeal) {
                cog.isRemoteHeal = true;
              } else {
                cog.isRemoteDmg = true;
              }
              cog.remote = {
                roundsLeft: sosData.rounds || 0,
                damageToOthers: sosData.dmgOthers || 0,
                damageOnExpire: sosData.dmgExpire || 0,
                stars: sosData.stars || 0,
                isHeal: !!(sosData as any).isHeal,
              };
            }

            if (isInstaKill && !isTenured && !isImmune) {
              instaKillThisPhase[cogIdx] = true;
              instaKillAttack[cogIdx] ??= attackIdx;
              trackHits.push({ slot, gagIndex: gag.gagIndex, cogIdx, damage: 0, instaKill: true });
              return;
            }

            const isForeman = isFactoryForeman(cog.id);
            const hasDefenseUp = hasForeman && !cog.lostDefenseUp;
            // A Trap keeps its full damage until it springs; Defense Up applies then.
            if (trackId !== 'trap') currentDmg = applyDefenseUp(currentDmg, hasDefenseUp, isForeman, trackId);

            // Negative facility modifiers such as Foreman apply to each gag's
            // base damage before knockback and same-gag bonus are calculated.
            if (!['trap', 'lure', 'special'].includes(trackId) && !isPinkSlip) {
              // A missed Drop deals no damage, so it can't defeat the cog.
              const landed = !gagMisses(gag, cogIdx);
              if (landed) trackBaseDamages[cogIdx] += currentDmg;
              trackHits.push({ slot, gagIndex: gag.gagIndex, cogIdx, damage: landed ? currentDmg : 0 });
            }

            if (isImmune && !['trap', 'lure'].includes(trackId)) {
              currentDmg = 0;
            }

            if (trackId === 'trap') {
              const isRailroad = gag.gagIndex === 6;
              if (hasRailroadConflict || hitCounts[cogIdx] > 1) {
                // More than 1 trap on the same turn cancels everything out (including previous traps)
                cog.isTrapped = false;
                trapDamageOnCog[cogIdx] = 0;
                addCogEvent(cogIdx, attackIdx, 'trapCancelled');
              } else if (isRailroad) {
                // Railroad overrides existing trap and lure statuses
                cog.isTrapped = true;
                cog.isLured = false;
                cog.lureDuration = 0;
                cog.trapDefenseDown = 0;
                cog.trapGag = gag;
                trapDamageOnCog[cogIdx] = currentDmg;
              } else if (!luredAtStartOfPhase[cogIdx] && !trappedAtStartOfPhase[cogIdx]) {
                // Regular traps only apply if not lured and not already trapped
                cog.isTrapped = true;
                cog.trapDefenseDown = oneLiner?.defenseDown ?? 0;
                cog.trapGag = gag;
                trapDamageOnCog[cogIdx] = currentDmg;
              } else {
                addCogEvent(cogIdx, attackIdx, 'trapNotSet');
              }
            } else if (trackId === 'lure') {
              if (trappedAtStartOfPhase[cogIdx]) {
                addCogEvent(cogIdx, attackIdx, 'trapSprung', cog.trapGag);
                cog.trapGag = undefined;
                let trapDmg = applyDefenseUp(trapDamageOnCog[cogIdx], hasDefenseUp, isForeman, 'trap');
                addDamageLog(phaseLog[cogIdx], { source: 'trap', label: 'base', amount: trapDmg, isBonus: false });
                let trapOrangeMultiplier = 0;
                if (defenseDownStacks > 0) {
                  trapOrangeMultiplier += DEFENSE_DOWN_MULTIPLIERS[defenseDownStacks] ?? (defenseDownStacks * 0.2);
                }
                if (isBullMarketActive) {
                  trapOrangeMultiplier += bullMarketMultiplier;
                }
                trapOrangeMultiplier += firedUpDefenseDown(cogIdx);
                if (getLureBoostsTrap()) {
                  trapOrangeMultiplier += oneLiner?.defenseDown ?? 0;
                }
                if (trapOrangeMultiplier > 0) {
                  const trapBonus = Math.ceil(trapDmg * trapOrangeMultiplier);
                  addDamageLog(phaseLog[cogIdx], { source: 'trap', label: getDefenseBonusLabel(trapOrangeMultiplier), amount: trapBonus, isBonus: true });
                  trapDmg += trapBonus;
                }
                phaseDamage[cogIdx] += trapDmg;
                trackDamages['trap'] = (trackDamages['trap'] || 0) + trapDmg;
                trapDamageOnCog[cogIdx] = 0;
                oneLinerDefenseDown[cogIdx] += (cog.trapDefenseDown ?? 0) + (oneLiner?.defenseDown ?? 0);
                cog.trapDefenseDown = 0;
                cog.isTrapped = false;
                cog.isLured = false;
                cog.lureDuration = 0;
              } else if (!luredAtStartOfPhase[cogIdx]) {
                cog.isLured = true;
                let newDuration;
                oneLinerDefenseDown[cogIdx] += oneLiner?.defenseDown ?? 0;
                if (gag.variant === 'sos' && sosData?.rounds) {
                  newDuration = sosData.rounds;
                } else if (oneLiner?.rounds) {
                  newDuration = oneLiner.rounds;
                } else {
                  newDuration = LURE_DURATIONS[gag.gagIndex] || 3;
                }
                if (isCogAttentive(cog)) newDuration = 1;
                cog.lureDuration = Math.max(cog.lureDuration || 0, newDuration);
              } else {
                addCogEvent(cogIdx, attackIdx, 'lureNoEffect');
              }
            } else if (trackId === 'sound') {
              oneLinerDamageUp = Math.max(oneLinerDamageUp, oneLiner?.damageUp ?? 0);
              phaseDamage[cogIdx] += currentDmg;
              addDamageLog(phaseLog[cogIdx], { source: trackId, label: 'base', amount: currentDmg, isBonus: false });
              trackDamages[trackId] = (trackDamages[trackId] || 0) + currentDmg;
              cog.isLured = false;
              cog.lureDuration = 0;
            } else if (trackId === 'throw' || trackId === 'squirt') {
              phaseDamage[cogIdx] += currentDmg;
              addDamageLog(phaseLog[cogIdx], { source: trackId, label: 'base', amount: currentDmg, isBonus: false });
              trackDamages[trackId] = (trackDamages[trackId] || 0) + currentDmg;
              cog.isLured = false;
              cog.lureDuration = 0;
            } else if (trackId === 'drop') {
              if (!gagMisses(gag, cogIdx)) {
                phaseDamage[cogIdx] += currentDmg;
                addDamageLog(phaseLog[cogIdx], { source: trackId, label: 'base', amount: currentDmg, isBonus: false });
                trackDamages[trackId] = (trackDamages[trackId] || 0) + currentDmg;
              } else {
                addCogEvent(cogIdx, attackIdx, 'miss');
              }
            }
          };

          getGagHits(gag, currentCogCount, baseDmg, isDeadNow).forEach(({ cogIdx, damage: hitDmg }) => {
            if (cogIdx < 0 || cogIdx >= currentCogCount) return;
            const damageBefore = phaseDamage[cogIdx];
            landHit(cogIdx, hitDmg);
            attackDamage[attackIdx][cogIdx] = (attackDamage[attackIdx][cogIdx] ?? 0) + phaseDamage[cogIdx] - damageBefore;
          });
          attackStatus.push({
            isLured: currentCogs.map(c => !!c.isLured),
            isTrapped: currentCogs.map(c => !!c.isTrapped),
            defenseDown: [...oneLinerDefenseDown],
            damageUp: trackId === 'sound' ? effectDamageUp : oneLinerDamageUp,
          });
        });

        // Positive Defense Down is added to the orange-damage multiplier. For
        // Throw/Squirt on a lured cog, it combines with the 50% knockback bonus.
        const applyOrangeBonus = (idx: number) => {
          const totalBase = trackBaseDamages[idx];
          if (totalBase <= 0) return;
          if (trackId === 'drop' && luredAtStartOfPhase[idx]) return;

          const knockbackMultiplier =
            (trackId === 'throw' || trackId === 'squirt') && luredAtStartOfPhase[idx] ? 0.5 : 0;
          const defenseMultiplier = defenseDownMultipliers[idx] + effectDefenseDown[idx];
          const orangeBonus = Math.ceil(totalBase * (defenseMultiplier + effectDamageUp + knockbackMultiplier));
          if (orangeBonus > 0) {
            const knockbackBonus = knockbackMultiplier > 0 ? Math.min(orangeBonus, Math.ceil(totalBase * knockbackMultiplier)) : 0;
            const damageUpBonus = effectDamageUp > 0 ? Math.min(orangeBonus - knockbackBonus, Math.ceil(totalBase * effectDamageUp)) : 0;
            addDamageLog(phaseLog[idx], { source: trackId, label: 'Knockback (50%)', amount: knockbackBonus, isBonus: true });
            addDamageLog(phaseLog[idx], { source: trackId, label: `Damage Up (${Math.round(effectDamageUp * 100)}%)`, amount: damageUpBonus, isBonus: true });
            addDamageLog(phaseLog[idx], { source: trackId, label: getDefenseBonusLabel(defenseMultiplier), amount: orangeBonus - knockbackBonus - damageUpBonus, isBonus: true });
            phaseDamage[idx] += orangeBonus;
            trackDamages[trackId] = (trackDamages[trackId] || 0) + orangeBonus;
          }
        };

        const applyComboBonus = (idx: number) => {
          const totalBase = trackBaseDamages[idx];
          if (hitCounts[idx] >= 2) {
            // If drop hits a lured cog, it does 0 damage including bonus
            if (trackId === 'drop' && luredAtStartOfPhase[idx]) return;

            // Same-gag bonus is 20% of the track's base damage, rounded up.
            // Positive Defense Down is not applied to this bonus.
            const baseBonus = Math.ceil(totalBase * 0.2);

            addDamageLog(phaseLog[idx], { source: trackId, label: 'Same-gag bonus (20%)', amount: baseBonus, isBonus: true });
            phaseDamage[idx] += baseBonus;
            trackDamages[trackId] = (trackDamages[trackId] || 0) + baseBonus;
          }
        };

        if (!['trap', 'lure'].includes(trackId)) {
          // A Club President's Defense Down counts cogs defeated by the earlier
          // gags of this track, read just before its last gag lands. E.g. 4
          // organic Foghorns: the first 3 (165) kill all supports, so 3 stacks.
          const presidentIdxs = currentCogIndexes.filter(idx => isClubPresident(currentCogs[idx].id));
          currentCogIndexes.forEach(idx => {
            if (presidentIdxs.includes(idx)) return;
            applyOrangeBonus(idx);
            applyComboBonus(idx);
          });

          if (presidentIdxs.length > 0) {
            const killStates = cogStates.map((state, idx) => ({
              layer: state.layer,
              remainingHpOnLayer: state.maxHp - state.damageOnCurrentLayer,
              isImmune: !!currentCogs[idx].isImmunity,
            }));
            presidentIdxs.forEach(idx => {
              const projectedLayers = getLayersBeforeLastHit(trackHits, idx, killStates);
              const stacks = getFacilityDefenseDownStacks(currentCogs[idx].id, projectedLayers, !!currentCogs[idx].isDefenseDown);
              const statusMultiplier = stacks > 0 ? DEFENSE_DOWN_MULTIPLIERS[stacks] ?? (stacks * 0.2) : 0;
              defenseDownMultipliers[idx] = statusMultiplier + bullMarketMultiplier + firedUpDefenseDown(idx);
              applyOrangeBonus(idx);
              applyComboBonus(idx);
            });
          }
        }

        const resolveDamage = (dmg: number, idx: number) => {
          const state = cogStates[idx];
          if (state.layer === 0) return;
          if (currentCogs[idx].isImmunity) return;
          const remainingHpOnLayer = state.maxHp - state.damageOnCurrentLayer;
          if (dmg >= remainingHpOnLayer) {
            state.totalEffectiveDamage += remainingHpOnLayer;
            cogDamagesThisRound[idx] += remainingHpOnLayer;
            state.layer -= 1;
            state.damageOnCurrentLayer = 0;
            currentCogs[idx].isLured = false;
            currentCogs[idx].lureDuration = 0;
            currentCogs[idx].isTrapped = false;
            currentCogs[idx].trapDamage = 0;
            clearRemoteIfDestroyed(currentCogs[idx], state.layer);
            trapDamageOnCog[idx] = 0;
          } else {
            state.damageOnCurrentLayer += dmg;
            state.totalEffectiveDamage += dmg;
            cogDamagesThisRound[idx] += dmg;
          }
        };

        // Each Cog's damage lands the way the game splits it (see
        // getCogTrackRuns), with the track's bonuses on its last hit. A hit that
        // finishes a 2.0's outer shell loses the rest; a later hit lands on the
        // skelecog.
        const landings = currentCogIndexes.map(idx => {
          const runs = getCogTrackRuns(attackDamage.map(row => row[idx]));
          const bonus = phaseDamage[idx] - runs.reduce((sum, run) => sum + run.amount, 0);
          if (runs.length) runs[runs.length - 1].amount += Math.max(0, bonus);
          else if (phaseDamage[idx] > 0) runs.push({ endAttack: gagsInTrack.length - 1, amount: phaseDamage[idx] });
          return runs;
        });

        const killInstantly = (idx: number) => {
          const state = cogStates[idx];
          if (state.layer === 0) return; // already dead
          const cog = currentCogs[idx];
          const hpLeftForKill = (cog.isV2 ? state.maxHp * 2 : state.maxHp) - (cumulativeDamages[idx] + cogDamagesThisRound[idx]);
          state.totalEffectiveDamage += hpLeftForKill;
          cogDamagesThisRound[idx] += hpLeftForKill;
          addDamageLog(damageLog[idx], { source: 'instakill', label: 'Insta-kill', amount: hpLeftForKill, isBonus: false });
          state.layer = 0;
          state.damageOnCurrentLayer = 0;
          currentCogs[idx].isLured = false;
          currentCogs[idx].lureDuration = 0;
          currentCogs[idx].isTrapped = false;
          currentCogs[idx].trapDamage = 0;
          currentCogs[idx].remote = undefined;
          currentCogs[idx].isRemoteDmg = false;
          currentCogs[idx].isRemoteHeal = false;
          trapDamageOnCog[idx] = 0;
        };

        currentCogIndexes.forEach(idx => {
          if (cogStates[idx].layer === 0 || instaKillThisPhase[idx] || phaseDamage[idx] === 0) return;
          if (!currentCogs[idx].isImmunity) phaseLog[idx].forEach(entry => addDamageLog(damageLog[idx], entry));
        });

        // Land the hits in game order. Gags whose damage lands together share
        // one step, which closes once no Cog is waiting on a later gag.
        let stepGags: SimStep['gags'] = [];
        let stepLanded = currentCogs.map(() => 0);
        let stepBonuses = currentCogs.map(() => [] as DamageLogEntry[]);
        let stepHit = currentCogs.map(() => false);
        let stepFirstAttack = 0;
        gagsInTrack.forEach((gag, attackIdx) => {
          stepGags.push({ gag, slot: selectedGags.indexOf(gag) });
          let hasQueuedDamage = false;
          currentCogIndexes.forEach(idx => {
            if (attackDamage[attackIdx][idx] !== null) stepHit[idx] = true;
            if (instaKillThisPhase[idx]) {
              if (instaKillAttack[idx] === attackIdx && cogStates[idx].layer > 0) {
                killInstantly(idx);
                addCogEvent(idx, attackIdx, 'instaKill');
              }
              return;
            }
            // Damage on a defeated or immune Cog never lands.
            if (cogStates[idx].layer > 0 && currentCogs[idx].isImmunity && attackDamage[attackIdx][idx] !== null && !['trap', 'lure'].includes(trackId)) {
              addCogEvent(idx, attackIdx, 'immune');
            }
            if (cogStates[idx].layer === 0 || currentCogs[idx].isImmunity) return;
            const runs = landings[idx];
            const run = runs.find(candidate => candidate.endAttack === attackIdx);
            if (!run) {
              if (attackDamage[attackIdx][idx] !== null) hasQueuedDamage = true;
              return;
            }
            stepLanded[idx] += run.amount;
            if (run === runs[runs.length - 1]) stepBonuses[idx] = phaseLog[idx].filter(entry => entry.isBonus);
            if (run.amount > 0) resolveDamage(run.amount, idx);
          });
          if (hasQueuedDamage && attackIdx < gagsInTrack.length - 1) return;
          const status = attackStatus[attackIdx];
          const [landed, bonuses, isHit, firstAttack] = [stepLanded, stepBonuses, stepHit, stepFirstAttack];
          const stepEvents = (idx: number) => cogEvents[idx].filter(entry => entry.attackIdx >= firstAttack && entry.attackIdx <= attackIdx);
          recordStep('gag', status.damageUp, idx => ({
            events: [...new Set(stepEvents(idx).map(entry => entry.event))],
            trapGag: stepEvents(idx).find(entry => entry.event === 'trapSprung')?.gag,
            isLured: status.isLured[idx] && cogStates[idx].layer > 0,
            isTrapped: status.isTrapped[idx] && cogStates[idx].layer > 0,
            oneLinerDefenseDown: status.defenseDown[idx],
            isHit: isHit[idx],
            landed: landed[idx],
            bonuses: bonuses[idx],
          }), stepGags);
          stepGags = [];
          stepLanded = currentCogs.map(() => 0);
          stepBonuses = currentCogs.map(() => [] as DamageLogEntry[]);
          stepHit = currentCogs.map(() => false);
          stepFirstAttack = attackIdx + 1;
        });
      });

      const hpBeforeRoundEnd = currentCogIndexes.map(getRemainingHp);

      const remoteEvents = currentCogs.map(() => [] as CogStepEvent[]);
      // NEW: Absolute Final Phase (Remotes)
      // Process from right to left (4, 3, 2, 1) -> Indices 3, 2, 1, 0
      for (let i = currentCogCount - 1; i >= 0; i--) {
        const state = cogStates[i];
        const cog = currentCogs[i];
        // If cog is dead or doesn't have a remote, skip
        if (state.layer === 0 || !cog.remote) continue;

        const remote = cog.remote;
        remote.roundsLeft -= 1;

        // 1. Damage to others
        const dmgOthers = remote.damageToOthers;
        if (dmgOthers > 0) {
          for (let j = 0; j < currentCogCount; j++) {
            if (i === j) continue;
            const targetState = cogStates[j];
            if (targetState.layer === 0) continue;

            // Re-define resolveDamage inside here or make it accessible
            const applyDmg = (d: number, idx: number) => {
              const s = cogStates[idx];
              if (currentCogs[idx].isImmunity) return;
              addDamageLog(damageLog[idx], { source: 'remote', label: 'Remote', amount: d, isBonus: false });
              const rHp = s.maxHp - s.damageOnCurrentLayer;
              if (d >= rHp) {
                s.totalEffectiveDamage += rHp;
                cogDamagesThisRound[idx] += rHp;
                s.layer -= 1;
                s.damageOnCurrentLayer = 0;
                currentCogs[idx].isLured = false;
                currentCogs[idx].lureDuration = 0;
                currentCogs[idx].isTrapped = false;
                currentCogs[idx].trapDamage = 0;
                clearRemoteIfDestroyed(currentCogs[idx], s.layer);
              } else {
                s.damageOnCurrentLayer += d;
                s.totalEffectiveDamage += d;
                cogDamagesThisRound[idx] += d;
              }
            };
            applyDmg(dmgOthers, j);
          }
        }

        // 2. Damage to self on expiry
        if (remote.roundsLeft <= 0) {
          remoteEvents[i].push('remoteExpired');
          const dmgExpire = remote.damageOnExpire;
          const applyDmg = (d: number, idx: number) => {
            const s = cogStates[idx];
            if (currentCogs[idx].isImmunity) return;
            addDamageLog(damageLog[idx], { source: 'remote', label: 'Remote', amount: d, isBonus: false });
            const rHp = s.maxHp - s.damageOnCurrentLayer;
            if (d >= rHp) {
              s.totalEffectiveDamage += rHp;
              cogDamagesThisRound[idx] += rHp;
              s.layer -= 1;
              s.damageOnCurrentLayer = 0;
              currentCogs[idx].isLured = false;
              currentCogs[idx].lureDuration = 0;
              currentCogs[idx].isTrapped = false;
              currentCogs[idx].trapDamage = 0;
              clearRemoteIfDestroyed(currentCogs[idx], s.layer);
            } else {
              s.damageOnCurrentLayer += d;
              s.totalEffectiveDamage += d;
              cogDamagesThisRound[idx] += d;
            }
          };
          applyDmg(dmgExpire, i);
          cog.remote = undefined;
          cog.isRemoteDmg = false;
          cog.isRemoteHeal = false;
        }

        // A remote-controlled Cog acts at the end of the round, which wakes it
        // from Lure even when no Toon attack did so earlier in the round.
        if (cog.isLured) remoteEvents[i].push('remoteWoke');
        wakeRemoteControlledCog(cog);
      }

      // Remote damage, measured before supervisor heals and summons change health.
      const hpAfterRemotes = currentCogIndexes.map(getRemainingHp);
      recordStep('remote', 0, idx => ({ ...quietStepCog(idx), landed: Math.max(0, (hpBeforeRoundEnd[idx] ?? 0) - (hpAfterRemotes[idx] ?? 0)), events: remoteEvents[idx] }));
      const wasImmune = currentCogs.map((cog, idx) => cogStates[idx].layer > 0 && !!cog.isImmunity);
      const officeClerkProtectionStarted = finalizeOfficeClerkImmunity();
      // Statuses that start or end as the round closes, for the end step.
      const endEvents = currentCogs.map((cog, idx) => {
        if (cogStates[idx].layer === 0) return [] as CogStepEvent[];
        const events: CogStepEvent[] = [];
        if (!wasImmune[idx] && cog.isImmunity) events.push('immunityStart');
        if (wasImmune[idx] && !cog.isImmunity) events.push('immunityEnd');
        return events;
      });
      const wasFiredUp = currentCogs.map((cog, idx) => cogStates[idx].layer > 0 && !!cog.isFiredUp);
      const attentiveEnding = currentCogs.map((cog, idx) => cogStates[idx].layer > 0 && cog.attentiveRounds === 1);

      // Supervisor moves go after every Toon gag and Remote. Fired Up only
      // lasts the round after Field Promotion, so this round's move replaces it;
      // Attentive from a move counts down one round at a time.
      // Attentive Cogs shake off their one round of Lure before any move, so a
      // lured supervisor still gets its turn.
      currentCogs.forEach(cog => {
        if (cog.isLured && isCogAttentive(cog) && (cog.lureDuration ?? 0) <= 1) {
          cog.isLured = false;
          cog.lureDuration = 0;
        }
        cog.isFiredUp = false;
        if (cog.attentiveRounds) cog.attentiveRounds--;
      });
      // Cogs as they stand when the supervisor acts, for the move picker.
      const moveCogs = currentCogs.map((cog, i) => ({
        ...cog,
        simMaxHp: cogStates[i].maxHp,
        simRemainingHp: getRemainingHp(i),
        isDead: cogStates[i].layer === 0,
        remote: cog.remote ? { ...cog.remote } : undefined,
      }));
      // Picks for a supervisor not in the lineup are ignored.
      const chosenMove = supervisorMoves[r];
      const supervisorMove = chosenMove && currentCogs.some(cog => SUPERVISOR_MOVES[chosenMove.id].isUser(cog.id)) ? chosenMove : null;
      let supervisorMoveBlocker: string | null = null;
      const supervisorActions: SimStepAction[] = [];
      const supervisorHealed = currentCogs.map(() => 0);
      if (supervisorMove) {
        const moveInfo = SUPERVISOR_MOVES[supervisorMove.id];
        const userIdx = currentCogs.findIndex((cog, idx) => moveInfo.isUser(cog.id) && (moveInfo.usableAtZeroHp || cogStates[idx].layer > 0));
        const user = currentCogs[userIdx];
        const targetIdx = supervisorMove.targetIdx;
        const target = currentCogs[targetIdx];
        const targetState = cogStates[targetIdx];
        if (!user) supervisorMoveBlocker = `the ${moveInfo.supervisorName} is defeated`;
        else if (moveInfo.onlyAtZeroHp && cogStates[userIdx].layer > 0) supervisorMoveBlocker = `the ${moveInfo.supervisorName} still has health`;
        // A lured supervisor loses its turn.
        else if (user.isLured) supervisorMoveBlocker = `the ${moveInfo.supervisorName} is lured`;
        else if (!target || targetIdx === userIdx) supervisorMoveBlocker = 'no valid target';
        else if (targetState.layer === 0) supervisorMoveBlocker = 'the target is defeated';
        else if (supervisorMove.id === 'promoted' && !getPromotedCogId(target.id, user.id)) supervisorMoveBlocker = 'the target cannot be promoted';
        else {
          const targetLabel = getStepCogLabel(target.id, !!target.isV2);
          const wasLured = !!target.isLured;
          if (moveInfo.unlures) {
            target.isLured = false;
            target.lureDuration = 0;
          }
          if (supervisorMove.id === 'fieldPromotion') {
            target.isFiredUp = true;
            target.lostDefenseUp = true;
          }
          if (supervisorMove.id === 'promoted') {
            // The new level's extra health is added on top; damage taken stays.
            const promotedId = getPromotedCogId(target.id, user.id)!;
            const healthGain = COG_HEALTH[Number(promotedId)] - COG_HEALTH[Number(target.id)];
            target.id = promotedId;
            targetState.maxHp += healthGain;
          }
          const heal = Math.min(moveInfo.heal?.(user.id) ?? 0, targetState.damageOnCurrentLayer);
          targetState.damageOnCurrentLayer -= heal;
          targetState.totalEffectiveDamage -= heal;
          cumulativeDamages[targetIdx] -= heal;
          const attentiveRounds = moveInfo.attentiveRounds?.(user.id) ?? 0;
          if (attentiveRounds) target.attentiveRounds = Math.max(target.attentiveRounds ?? 0, attentiveRounds);
          supervisorHealed[targetIdx] = heal;
          const effects = [
            supervisorMove.id === 'fieldPromotion' && 'Defense Down 50% next round',
            supervisorMove.id === 'promoted' && `now ${getStepCogLabel(target.id, !!target.isV2)}`,
            heal > 0 && `heals ${heal}`,
            attentiveRounds && `Attentive for ${plural(attentiveRounds, 'round')}`,
            wasLured && moveInfo.unlures && 'unlured',
          ].filter(Boolean);
          supervisorActions.push({ cogId: user.id, name: moveInfo.name, detail: `Cog ${targetIdx + 1} (${targetLabel}): ${effects.join(', ') || 'no change'}.` });
        }
        if (supervisorMoveBlocker) {
          const userId = (user ?? currentCogs.find(cog => moveInfo.isUser(cog.id)))?.id ?? '';
          supervisorActions.push({ cogId: userId, name: moveInfo.name, detail: `No effect: ${supervisorMoveBlocker}.`, blocked: true });
        }
      }

      // Last, the Clerk summons into empty or defeated slots: at most 3 a battle.
      const summonClerkIdx = getOfficeClerkIndex();
      const summonClerk = currentCogs[summonClerkIdx];
      const summonSlots: Array<{ slot: number; occupant: Cog | null }> = [];
      const summons: Array<{ slot: number; level: number; isV2?: boolean }> = [];
      const summonsLeft = MAX_CLERK_SUMMONS - clerkSummonsUsed;
      let summonIsAuto = false;
      let summonBlocker: string | null = null;
      if (summonClerk && cogStates[summonClerkIdx].layer > 0) {
        for (let slot = 0; slot < COG_SLOTS_PER_ROUND; slot++) {
          if (slot === summonClerkIdx) continue;
          if (slot >= currentCogs.length) summonSlots.push({ slot, occupant: null });
          else if (cogStates[slot].layer === 0) summonSlots.push({ slot, occupant: { ...currentCogs[slot] } });
        }
        const levels = getSummonLevels(summonClerk.id);
        const choice = clerkSummons[r];
        const picks = choice
          ? summonSlots.filter(({ slot }) => (choice[slot] ?? 0) > 0)
            .map(({ slot }) => ({ slot, level: levels.includes(choice[slot]) ? choice[slot] : getDefaultSummonLevel(summonClerk.id) }))
          // In game she fills as many open slots as her pool of 3 allows the
          // round her Witness Protection starts.
          : officeClerkProtectionStarted ? summonSlots.slice(0, Math.max(0, summonsLeft)).map(({ slot }) => ({ slot, level: getDefaultSummonLevel(summonClerk.id) })) : [];
        summonIsAuto = !choice && picks.length > 0;
        if (picks.length > summonsLeft) summonBlocker = summonsLeft > 0 ? `she only has ${plural(summonsLeft, 'summon')} left` : 'she has no summons left';
        picks.slice(0, Math.max(0, summonsLeft)).forEach(({ slot, level }) => {
          const placedSlot = placeCogInSlot(slot, { id: String(level), isTrapped: false, isLured: false, isV2: false, isOfficeSpawnedSupport: true });
          summons.push({ slot: placedSlot, level });
        });
        clerkSummonsUsed += summons.length;
        // Defeating any Cog, the new ones included, ends Witness Protection.
        if (summons.length && summonClerk.isImmunity) summonClerk.immunitySupportCount = countAliveOfficeSupports(summonClerkIdx);
        // With no allies left to defeat, she keeps it for one round anyway.
        if (summonClerk.isImmunity && countAliveOfficeSupports(summonClerkIdx) === 0) summonClerk.immunityEndsRound ??= r + 1;
      }
      let summonReason: 'clerk' | 'president' | null = summons.length ? 'clerk' : null;

      // The Club President calls her reinforcements once, as Presidential
      // Protection starts, if a supporting slot is open then. They queue and
      // join as slots open up.
      const presidentIdx = currentCogs.findIndex(cog => isClubPresident(cog.id));
      if (presidentIdx !== -1 && cogStates[presidentIdx].layer === 0) {
        const openSlots: number[] = [];
        for (let slot = 0; slot < COG_SLOTS_PER_ROUND; slot++) {
          if (slot !== presidentIdx && (slot >= currentCogs.length || cogStates[slot].layer === 0)) openSlots.push(slot);
        }
        if (!presidentHasSummoned) {
          presidentHasSummoned = true;
          if (openSlots.length) presidentQueue = getPresidentReinforcements(currentCogs[presidentIdx].id);
        }
        while (presidentQueue.length && openSlots.length) {
          const slot = openSlots.shift()!;
          const { level, isV2 } = presidentQueue.shift()!;
          const placedSlot = placeCogInSlot(slot, { id: String(level), isTrapped: false, isLured: false, isV2 });
          summons.push({ slot: placedSlot, level, isV2 });
          summonReason = 'president';
          summonIsAuto = true;
        }
      }

      if (summons.length) {
        const summonerId = summonReason === 'president' ? currentCogs[presidentIdx].id : summonClerk.id;
        const joined = summons.map(summon => `Level ${summon.level}${summon.isV2 ? ' 2.0' : ''} as Cog ${summon.slot + 1}`).join(', ');
        supervisorActions.push({
          cogId: summonerId,
          name: summonReason === 'president' ? 'Reinforcements' : 'Summon',
          detail: `${joined}${summonReason === 'clerk' && summonIsAuto ? ' (auto at half health)' : ''}.`,
        });
      }
      if (summonBlocker) supervisorActions.push({ cogId: summonClerk.id, name: 'Summon', detail: `Short: ${summonBlocker}.`, blocked: true });
      const joinedSlots = new Set(summons.map(summon => summon.slot));
      recordStep('supervisor', 0, idx => ({
        ...quietStepCog(idx),
        isHit: supervisorMove?.targetIdx === idx && !supervisorMoveBlocker || joinedSlots.has(idx),
        landed: 0,
        healed: supervisorHealed[idx] ?? 0,
      }), [], supervisorActions);

      currentCogs.forEach((cog, i) => {
        cog.trapDamage = trapDamageOnCog[i] ?? 0;
        if (cog.isLured && cog.lureDuration !== undefined) {
          cog.lureDuration--;
          if (cog.lureDuration <= 0) {
            cog.isLured = false;
            cog.lureDuration = 0;
          }
        }
        cumulativeDamages[i] += cogDamagesThisRound[i] ?? 0;
      });

      recordStep('end', 0, idx => ({
        ...quietStepCog(idx),
        events: cogStates[idx].layer === 0 ? [] : [
          ...(endEvents[idx] ?? []),
          ...(wasFiredUp[idx] && !currentCogs[idx].isFiredUp ? ['firedUpEnd' as const] : []),
          ...(attentiveEnding[idx] && !currentCogs[idx].attentiveRounds ? ['attentiveEnd' as const] : []),
        ],
      }), [], undefined, getBullMarket());

      results.push({
        finalCogs: currentCogs.map((c, i) => ({
          ...c,
          simMaxHp: cogStates[i].maxHp,
          simRemainingHp: Math.max(0, (c.isV2 ? cogStates[i].maxHp * 2 : cogStates[i].maxHp) - cumulativeDamages[i]),
          isDead: cogStates[i].layer === 0,
          remote: c.remote ? { ...c.remote } : undefined
        })),
        cogDamages: [...cumulativeDamages],
        roundCogDamages: [...cogDamagesThisRound],
        roundDamageLog: damageLog,
        steps,
        trackDamages,
        isBullMarketActive,
        bullMarketMultiplier,
        supervisorMove,
        supervisorMoveBlocker,
        moveCogs,
        summonSlots,
        summons,
        summonsLeft,
        summonIsAuto,
        summonReason,
        summonBlocker,
      });
    }

    return results;
  // oneLinerOverrides, oneLinerOrderLevel, lureBoostsTrap: the simulation
  // reads the live one-liner stats and settings they change.
  }, [selectedGagsByRound, supervisorMoves, clerkSummons, gagTracks, cogs, oneLinerOverrides, oneLinerOrderLevel, lureBoostsTrap]);

  const activeStats = roundResults[activeRound];
  const toonsHitRounds = useMemo(() => getToonsHitRounds(selectedGagsByRound), [selectedGagsByRound]);
  const roundAccuracyResults = useMemo(() => selectedGagsByRound.map((roundGags, roundIndex) =>
    calculateRoundAccuracy(roundGags, roundIndex === 0 ? cogs : roundResults[roundIndex - 1].finalCogs, toonsHitRounds[roundIndex] > 0)
  ), [selectedGagsByRound, cogs, roundResults, toonsHitRounds]);
  const startOfRoundStats = activeRound === 0 ? null : roundResults[activeRound - 1];
  const selectionCogs = startOfRoundStats?.finalCogs ?? cogs;
  const selectionDamages = startOfRoundStats?.cogDamages ?? cogs.map(() => 0);
  const displayCogs = activeStats?.finalCogs ?? cogs;

  const getHealthColor = (percentage: number) => {
    if (percentage > 85) return 'bg-emerald-500';
    if (percentage > 65) return 'bg-yellow-500';
    if (percentage > 30) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const showRoundAccuracy = (index: number, element: HTMLElement) => {
    const bounds = element.getBoundingClientRect();
    setRoundAccuracyTooltip({ result: roundAccuracyResults[index], round: index + 1,
      anchor: { left: bounds.left + bounds.width / 2, top: bounds.top, bottom: bounds.bottom }, root });
  };

  /** Rounds where gags or a supervisor act, so the step list has something to show. */
  const roundHasSteps = (roundIndex: number) => selectedGagsByRound[roundIndex].some(Boolean)
    || !!roundResults[roundIndex]?.steps.some(step => step.actions?.length);
  const roundStepperButton = (roundIndex: number) => roundHasSteps(roundIndex) ? (
    <button type="button" aria-label={`Step through round ${roundIndex + 1}`} title="Step through this round gag by gag"
      onClick={event => { event.stopPropagation(); setRoundDamageTooltip(null); setStepperRound(roundIndex); }}
      className="mt-0.5 flex cursor-pointer items-center gap-0.5 rounded bg-emerald-800 px-1.5 py-0.5 text-[9px] font-black uppercase text-white hover:bg-emerald-700">
      <svg aria-hidden="true" width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><path d="M5 3l12 9-12 9zM19 3h2v18h-2z" /></svg>
      Steps
    </button>
  ) : null;

  // Supervisor moves the lineup's supervisors can use.
  const lineupSupervisorMoves = SUPERVISOR_MOVE_IDS.filter(id => cogs.some(cog => SUPERVISOR_MOVES[id].isUser(cog.id)));
  const getMoveUser = (id: SupervisorMoveId) => cogs.find(cog => SUPERVISOR_MOVES[id].isUser(cog.id));
  const getMoveUserImg = (id: SupervisorMoveId) => COG_CHOICES.find(c => c.id === getMoveUser(id)?.id)?.img as string | undefined;
  /** A new lineup starts without supervisor picks: they're tied to Cog slots. */
  const changeLineup: typeof setCogs = (next) => {
    setCogs(next);
    setSupervisorMoves(getDefaultSupervisorMoves());
    setClerkSummons(getDefaultSummons());
  };
  const lineupClerk = cogs.find(cog => isOfficeClerkId(cog.id));
  const lineupClerkImg = COG_CHOICES.find(c => c.id === lineupClerk?.id)?.img as string | undefined;
  const setRoundSummons = (roundIndex: number, choice: SummonChoice) =>
    setClerkSummons(prev => prev.map((current, idx) => idx === roundIndex ? choice : current));
  const setSupervisorMove = (roundIndex: number, move: SupervisorMoveChoice) => {
    setSupervisorMoves(prev => prev.map((current, idx) => idx === roundIndex ? move : current));
    setSupervisorMenuRound(null);
  };
  const getCogShortLabel = (cog: Cog | undefined) => {
    const choice = cog && COG_CHOICES.find(c => c.id === cog.id);
    if (!cog || !choice) return 'Cog';
    return choice.type === 'normal' ? `Lvl ${choice.id}${cog.isV2 ? ' v2' : ''}` : choice.label;
  };
  /** The move the round uses: the pick, if its supervisor is in the lineup. */
  const getRoundSupervisorMove = (roundIndex: number): SupervisorMove | null => roundResults[roundIndex]?.supervisorMove ?? null;
  /** Why the round's move does nothing, judged after the round's gags and Remotes. */
  const getSupervisorMoveBlocker = (roundIndex: number) =>
    getRoundSupervisorMove(roundIndex) ? roundResults[roundIndex]?.supervisorMoveBlocker ?? null : null;

  const supervisorMoveCell = (roundIndex: number) => {
    if (!lineupSupervisorMoves.length) return null;
    const move = getRoundSupervisorMove(roundIndex);
    const blocker = getSupervisorMoveBlocker(roundIndex);
    const summons = roundResults[roundIndex]?.summons ?? [];
    const isAuto = !!roundResults[roundIndex]?.summonIsAuto;
    const hasTarget = !!move;
    const hasAction = !!move || summons.length > 0;
    const summonReason = roundResults[roundIndex]?.summonReason;
    const supervisorImg = move ? getMoveUserImg(move.id) : summons.length && summonReason === 'clerk' ? lineupClerkImg : getMoveUserImg(lineupSupervisorMoves[0]);
    const summonLevels = summons.map(summon => `${summon.level}${summon.isV2 ? ' (2.0)' : ''}`).join(', ');
    const summonText = !summons.length ? ''
      : summonReason === 'president' ? `Reinforcements: Lv ${summonLevels}.`
      : `Summons Lv ${summonLevels}${isAuto ? ' (auto at half health)' : ''}.`;
    // The target as it stands when the move goes (earlier promotions included), and after it.
    const targetBefore = move ? (roundIndex > 0 ? roundResults[roundIndex - 1]?.finalCogs : cogs)?.[move.targetIdx] : undefined;
    const targetAfter = move ? roundResults[roundIndex]?.finalCogs[move.targetIdx] : undefined;
    const targetLabel = move?.id === 'promoted' && !blocker && targetAfter
      ? `${getCogShortLabel(targetBefore)} → ${getCogShortLabel(targetAfter)}`
      : getCogShortLabel(targetBefore);
    const moveText = move
      ? `${SUPERVISOR_MOVES[move.id].name} on Cog ${move.targetIdx + 1} (${targetLabel})${blocker ? `. No effect: ${blocker}.` : '.'}`
      : '';
    const title = hasAction ? [moveText, summonText].filter(Boolean).join(' ') : 'No supervisor move';
    const tip: GagTooltipContent = move
      ? { name: SUPERVISOR_MOVES[move.id].name, description: [`Cog ${move.targetIdx + 1} (${targetLabel})`, blocker && `No effect: ${blocker}`, summonText].filter(Boolean).join('\n') }
      : summons.length ? tipFromText(summonText.replace(/\.$/, '').replace(/^Summons /, 'Summon: '))
      : { name: 'No supervisor move' };
    return (
      <div className="flex shrink-0 flex-col items-center border-l border-white/10 pl-1.5"
        // The round summary is about the gags, so it hides over this column.
        onMouseEnter={() => setRoundDamageTooltip(null)}
        onMouseLeave={(event) => {
          const row = event.currentTarget.closest<HTMLElement>('[data-round-row]');
          if (row && event.relatedTarget instanceof Node && row.contains(event.relatedTarget)) {
            roundRowHoverProps(roundIndex).onMouseEnter({ currentTarget: row });
          }
        }}>
        <div className="mb-0.5 flex h-2.5 items-center gap-0.5">
          {[0, 1, 2, 3].map(cIdx => (
            <span key={cIdx} className={`text-[8px] w-1.5 text-center font-black ${hasTarget ? 'text-emerald-400' : 'text-white/10'}`}>
              {hasTarget && move?.targetIdx === cIdx ? 'X' : '-'}
            </span>
          ))}
        </div>
        <HoverTip content={tip}>
        <button type="button" aria-label={title} aria-haspopup="menu" aria-expanded={supervisorMenuRound?.round === roundIndex}
          onClick={(event) => {
            event.stopPropagation();
            setRoundDamageTooltip(null);
            if (supervisorMenuRound?.round === roundIndex) { setSupervisorMenuRound(null); return; }
            const bounds = event.currentTarget.getBoundingClientRect();
            const width = getSupervisorMenuWidth(roundResults[roundIndex]?.finalCogs.length ?? cogs.length);
            const margin = 8;
            const center = bounds.left + bounds.width / 2;
            const left = Math.max(margin, Math.min(window.innerWidth - margin - width, center - width / 2));
            const placement: 'above' | 'below' = bounds.top - 12 >= SUPERVISOR_MENU_HEIGHT || bounds.top > window.innerHeight - bounds.bottom ? 'above' : 'below';
            setSupervisorMenuRound({
              round: roundIndex,
              moveId: move?.id ?? lineupSupervisorMoves[0] ?? 'summon',
              left,
              top: placement === 'above' ? bounds.top - 12 : bounds.bottom + 12,
              placement,
              arrowLeft: center - left - 8,
            });
          }}
          className={`facility-selected-gag relative flex h-10 w-14 cursor-pointer items-center justify-center overflow-hidden rounded border transition-all ${hasAction
            ? move && blocker && !summons.length ? 'border-white/30 bg-black/50' : 'border-orange-300/60 bg-orange-700'
            : 'border-dashed border-white/20 bg-black/10 hover:border-white/40'}`}>
          {supervisorImg && <img src={supervisorImg} alt="" className={`h-full w-full object-cover ${hasAction ? (move && blocker && !summons.length ? 'opacity-40 grayscale' : '') : 'opacity-25 grayscale'}`} />}
          {hasAction && (
            <span className="absolute inset-x-0 bottom-0 bg-black/70 text-center text-[8px] font-black uppercase leading-tight text-white">
              {!move ? 'Summon' : blocker ? 'No effect' : move.id === 'fieldPromotion' ? 'Field Promo' : SUPERVISOR_MOVES[move.id].name}
            </span>
          )}
          {move && summons.length > 0 && (
            <span className="absolute left-0 top-0 rounded-br bg-violet-700 px-0.5 text-[7px] font-black leading-tight text-white">+{summons.length}</span>
          )}
          {isAuto && (
            <span className="absolute right-0 top-0 rounded-bl bg-sky-700 px-0.5 text-[7px] font-black uppercase leading-tight text-white">Auto</span>
          )}
        </button>
        </HoverTip>
      </div>
    );
  };

  /** The Clerk's summon picker: a level (or none) for each empty or defeated slot. */
  const summonPickerJsx = (round: number) => {
    const result = roundResults[round];
    const slots = result?.summonSlots ?? [];
    const levels = getSummonLevels(lineupClerk?.id ?? '');
    const choice = clerkSummons[round];
    // What each slot gets now: the pick, or the automatic fill.
    const current = Array.from({ length: COG_SLOTS_PER_ROUND }, (_, slot) =>
      choice ? choice[slot] ?? 0 : result?.summons.find(summon => summon.slot === slot)?.level ?? 0);
    // New Cogs join at the end of the lineup, so empty slots fill in order:
    // an empty slot needs the one before it filled, and clearing one clears those after.
    const emptySlots = slots.filter(({ occupant }) => !occupant).map(({ slot }) => slot);
    const setSlotLevel = (slot: number, level: number) =>
      setRoundSummons(round, current.map((value, idx) => idx === slot ? level
        : level === 0 && emptySlots.includes(slot) && emptySlots.includes(idx) && idx > slot ? 0 : value));
    const isSlotLocked = (slot: number) => {
      const position = emptySlots.indexOf(slot);
      return position > 0 && !current[emptySlots[position - 1]];
    };
    const summonsLeft = Math.max(0, result?.summonsLeft ?? MAX_CLERK_SUMMONS);
    const clerkDefeated = !!result && !result.finalCogs.some(cog => isOfficeClerkId(cog.id) && !cog.isDead);
    return (
      <div className="mt-3 border-t border-white/10 pt-3">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-xs font-black text-white">Summons</span>
          <span className="text-[11px] text-white/50">{summonsLeft} of {MAX_CLERK_SUMMONS} left</span>
          <HoverTip className="ml-auto" content={{ name: 'Auto', description: 'Fill every open slot at half health' }}>
          <button type="button" aria-pressed={!choice} onClick={() => setRoundSummons(round, choice ? null : current)}
            className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-bold transition-colors ${!choice
              ? 'border-emerald-400 bg-emerald-700 text-white'
              : 'border-white/10 bg-black/30 text-white/70 hover:bg-black/50'}`}>
            Auto
          </button>
          </HoverTip>
        </div>
        {!slots.length ? (
          <p className="rounded-lg bg-black/30 px-2.5 py-2 text-xs text-white/55">{clerkDefeated ? 'The Clerk is defeated.' : 'No open slots.'}</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {slots.map(({ slot, occupant }) => (
              <div key={slot} className="flex items-center gap-2 rounded-lg bg-black/30 px-2 py-1.5">
                <div className="min-w-0 flex-1 text-[11px] leading-tight">
                  <div className="font-black uppercase text-white/45">Cog {slot + 1}</div>
                  <div className="truncate font-bold text-white/80">{occupant ? `${getCogShortLabel(occupant)} defeated` : 'Empty'}</div>
                </div>
                <HoverTip content={isSlotLocked(slot) ? { name: `Fill Cog ${slot} first` } : null}>
                <div role="radiogroup" aria-label={`Summon into Cog ${slot + 1}`} className="flex overflow-hidden rounded-md border border-white/10">
                  {[0, ...levels].map(level => (
                    <button key={level} type="button" role="radio" aria-checked={current[slot] === level} onClick={() => setSlotLevel(slot, level)}
                      disabled={isSlotLocked(slot) && level > 0}
                      className={`min-w-10 border-l border-white/10 px-1.5 py-1 text-xs font-bold transition-colors first:border-l-0 ${current[slot] === level
                        ? 'cursor-pointer bg-amber-600 text-white'
                        : isSlotLocked(slot) && level > 0 ? 'cursor-not-allowed bg-black/30 text-white/25' : 'cursor-pointer bg-white/10 text-white/70 hover:bg-white/20'}`}>
                      {level ? `Lv ${level}` : 'None'}
                    </button>
                  ))}
                </div>
                </HoverTip>
              </div>
            ))}
            {result?.summonBlocker && <p className="text-[11px] text-amber-300">Not all summoned: {result.summonBlocker}.</p>}
          </div>
        )}
      </div>
    );
  };

  const supervisorMenuJsx = supervisorMenuRound && (lineupSupervisorMoves.length > 0 || lineupClerk) ? (() => {
    const { round, placement } = supervisorMenuRound;
    // The move whose targets are showing.
    const openMoveId = supervisorMenuRound.moveId === 'summon' ? null : supervisorMenuRound.moveId;
    // Cogs as they stand when the supervisor acts: after this round's gags and Remotes.
    const menuCogs: Cog[] = roundResults[round]?.moveCogs ?? cogs;
    const startCogs: Cog[] = (round > 0 ? roundResults[round - 1]?.finalCogs : cogs) ?? cogs;
    const currentMove = getRoundSupervisorMove(round);
    const blocker = getSupervisorMoveBlocker(round);
    const supervisorName = lineupSupervisorMoves.length ? SUPERVISOR_MOVES[lineupSupervisorMoves[0]].supervisorName : 'Clerk';
    const headerImg = lineupSupervisorMoves.length ? getMoveUserImg(lineupSupervisorMoves[0]) : lineupClerkImg;
    const selectionText = currentMove
      ? `Selected: ${SUPERVISOR_MOVES[currentMove.id].name} → Cog ${currentMove.targetIdx + 1} (${getCogShortLabel(startCogs[currentMove.targetIdx])})`
      : 'Selected: none';
    const openMoveInfo = openMoveId ? SUPERVISOR_MOVES[openMoveId] : null;

    const targetCards = (moveId: SupervisorMoveId) => {
      const moveInfo = SUPERVISOR_MOVES[moveId];
      const user = getMoveUser(moveId);
      const selectedTarget = currentMove?.id === moveId ? currentMove.targetIdx : undefined;
      return (
        <div className="flex justify-center gap-2">
          {menuCogs.map((cog, cogIdx) => {
            const choice = COG_CHOICES.find(c => c.id === cog.id);
            const maxHp = cog.simMaxHp ?? getCogMaxHp(cog, menuCogs);
            const remainingTotal = cog.simRemainingHp ?? (cog.isV2 ? maxHp * 2 : maxHp);
            const outerHp = cog.isV2 ? Math.max(0, remainingTotal - maxHp) : 0;
            const innerHp = Math.min(maxHp, remainingTotal);
            const pInner = (innerHp / maxHp) * 100;
            const pOuter = (outerHp / maxHp) * 100;
            const labelStr = choice?.type === 'boss' ? choice.label.split(' ').slice(-1)[0] : `Level ${cog.id}`;
            const cogImage = choice?.type === 'normal' ? getSkelecogImage(activePreset) : choice?.img;
            const isSelf = moveInfo.isUser(cog.id);
            const cannotPromote = moveId === 'promoted' && !getPromotedCogId(cog.id, user?.id ?? '');
            const isDisabled = isSelf || cannotPromote || !!cog.isDead;
            const isSelected = selectedTarget === cogIdx;
            const spawnedSupportStyle = cog.isOfficeSpawnedSupport ? { filter: 'sepia(1) saturate(5.5) hue-rotate(-45deg) brightness(0.92)' } : undefined;
            const disabledReason = isSelf ? `Can't target itself` : cog.isDead ? (isClubPresident(cog.id) ? 'Off Limits' : 'Defeated') : cannotPromote ? 'Cannot be promoted' : null;
            return (
              <HoverTip key={cogIdx} content={disabledReason ? { name: disabledReason } : null}>
              <button type="button" role="menuitemradio" aria-checked={isSelected} disabled={isDisabled} aria-label={disabledReason ?? `${moveInfo.name} on Cog ${cogIdx + 1}`}
                onClick={() => setSupervisorMove(round, { id: moveId, targetIdx: cogIdx })}
                className={`group/target relative flex h-24 w-20 flex-col items-center justify-between overflow-hidden rounded-xl border p-2 transition-all ${isDisabled
                  ? 'cursor-not-allowed border-white/10 bg-black/80 opacity-20 grayscale'
                  : isSelected ? 'cursor-pointer border-emerald-500 bg-emerald-500/20 ring-2 ring-amber-400' : 'cursor-pointer border-white/10 bg-black/40 hover:border-emerald-500 hover:bg-emerald-500/20'}`}>
                {cogImage && <img src={cogImage as string} alt={labelStr} className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ${isSelected ? 'scale-110 opacity-80' : 'opacity-70'} group-hover/target:scale-110 group-hover/target:opacity-80`} style={spawnedSupportStyle} />}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                <div className="relative z-10 flex flex-col items-center">
                  <span className="max-w-full truncate text-[11px] font-black text-white/90 drop-shadow-md">{labelStr}</span>
                </div>
                <div className="relative z-10 mt-auto flex w-full flex-col gap-1">
                  <div className="relative h-2 w-full overflow-hidden rounded-full border border-white/10 bg-black/60">
                    <div className={`absolute bottom-0 left-0 top-0 transition-all duration-300 ${cog.isV2 && outerHp > 0 ? 'bg-fuchsia-500' : getHealthColor(pInner)}`} style={{ width: `${cog.isV2 && outerHp > 0 ? pOuter : pInner}%` }} />
                  </div>
                </div>
              </button>
              </HoverTip>
            );
          })}
        </div>
      );
    };

    return createPortal(
      <div className="fixed inset-0 z-[2147483647]" onClick={(event) => { event.stopPropagation(); setSupervisorMenuRound(null); }}>
        <div role="menu" className="gag-calculator-tooltip animate-in fade-in absolute overflow-y-auto rounded-2xl border border-white/10 bg-[#0c3622] p-3 shadow-2xl"
          style={{
            width: getSupervisorMenuWidth(menuCogs.length),
            left: supervisorMenuRound.left,
            maxHeight: placement === 'above' ? supervisorMenuRound.top - 8 : window.innerHeight - supervisorMenuRound.top - 8,
            ...(placement === 'above' ? { bottom: window.innerHeight - supervisorMenuRound.top } : { top: supervisorMenuRound.top }),
          }}
          onClick={(event) => event.stopPropagation()}>
          <div className="flex items-center gap-2.5">
            {headerImg && <img src={headerImg} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-white/10 object-cover" />}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black text-white">{supervisorName} · Round {round + 1}</div>
              <div className={`truncate text-[11px] ${blocker ? 'text-white/50' : 'text-amber-300'}`}>
                {selectionText}{currentMove && blocker ? ` · no effect: ${blocker}` : ''}
              </div>
            </div>
            <button type="button" aria-label="Close" onClick={() => setSupervisorMenuRound(null)}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-black/30 text-sm font-black text-white/60 hover:bg-black/50 hover:text-white">×</button>
          </div>
          {openMoveInfo && openMoveId && (
            <div className="mt-3">
              {lineupSupervisorMoves.length > 1 && (
                <div role="tablist" className="mb-2 flex gap-1 rounded-lg bg-black/30 p-1">
                  {lineupSupervisorMoves.map(id => (
                    <button key={id} type="button" role="tab" aria-selected={id === openMoveId}
                      onClick={() => setSupervisorMenuRound({ ...supervisorMenuRound, moveId: id })}
                      className={`relative flex-1 cursor-pointer rounded-md px-2 py-1.5 text-xs font-bold transition-colors ${id === openMoveId
                        ? 'bg-emerald-700 text-white'
                        : 'text-white/55 hover:bg-white/10 hover:text-white/80'}`}>
                      {SUPERVISOR_MOVES[id].name}
                      {/* The tab holding this round's pick. */}
                      {currentMove?.id === id && <span aria-label="selected" className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />}
                    </button>
                  ))}
                </div>
              )}
              <p className="mb-2 text-[11px] leading-snug text-white/55">
                {lineupSupervisorMoves.length === 1 && <span className="font-bold text-white">{openMoveInfo.name}: </span>}
                {describeSupervisorMove(openMoveId, getMoveUser(openMoveId)?.id ?? '')}
              </p>
              {targetCards(openMoveId)}
              <button type="button" onClick={() => setSupervisorMove(round, null)} disabled={!currentMove}
                className={`mt-2.5 w-full rounded-lg border px-2 py-1.5 text-xs font-bold transition-colors ${currentMove
                  ? 'cursor-pointer border-white/10 bg-black/30 text-white/80 hover:bg-black/50'
                  : 'cursor-default border-amber-400 bg-black/30 text-amber-300'}`}>
                No special move
              </button>
            </div>
          )}
          {lineupClerk && summonPickerJsx(round)}
          {placement === 'above'
            ? <div className="absolute top-full h-0 w-0 border-x-[8px] border-t-[8px] border-x-transparent" style={{ left: supervisorMenuRound.arrowLeft, borderTopColor: '#0c3622' }} />
            : <div className="absolute bottom-full h-0 w-0 border-x-[8px] border-b-[8px] border-x-transparent" style={{ left: supervisorMenuRound.arrowLeft, borderBottomColor: '#0c3622' }} />}
        </div>
      </div>,
      root,
    );
  })() : null;

  const stepperGagInfo = (gag: NonNullable<SelectedGag>) => {
    const sosInfo = gag.variant === 'sos' ? (SOS_GAGS[gag.trackId] || []).find(s => s.gagIndex === gag.gagIndex) : null;
    const track = gagTracks.find(t => t.id === gag.trackId);
    const gagData = getOneLiner(gag) ?? track?.gags[gag.gagIndex];
    const image = sosInfo ? sosInfo.image : gagData ? staticUrl(`/external/static/assets/gags/${gagData.image}`) : null;
    if (!image) return null;
    return { name: sosInfo?.name ?? gagData?.name ?? 'Gag', image, color: track?.color ?? REMOTE_FIRE_COLOR, imageStyle: getGagImageStyle(gag) };
  };
  // Every round up to the last one with gags, so Lure and Remotes carrying
  // through an empty round still show.
  const stepperRounds = (() => {
    if (stepperRound === null) return [];
    const lastUsedRound = Math.max(stepperRound, selectedGagsByRound.reduce((last, _round, idx) => roundHasSteps(idx) ? idx : last, -1));
    return roundResults.slice(0, lastUsedRound + 1).map((result, roundIndex) => ({ roundIndex, steps: result.steps }));
  })();
  const closeStepper = () => setStepperRound(null);
  const roundStepperJsx = stepperRound !== null && stepperRounds.length ? (
    <RoundStepper key={stepperRound} rounds={stepperRounds} initialRound={stepperRound}
      activePreset={activePreset} getHealthColor={getHealthColor} getGagInfo={stepperGagInfo} onClose={closeStepper} />
  ) : null;

  const roundRowHoverProps = (roundIndex: number) => ({
    'data-round-row': true,
    onMouseEnter: (event: { currentTarget: HTMLElement }) => {
      if (mobileAccuracy || !selectedGagsByRound[roundIndex].some(Boolean)) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      const cogCount = roundResults[roundIndex]?.finalCogs.length ?? 4;
      // 8rem columns + 0.75rem gaps + 1.5rem padding.
      const tooltipWidth = cogCount * 128 + (cogCount - 1) * 12 + 26;
      const margin = 8;
      const center = bounds.left + bounds.width / 2;
      const left = Math.min(window.innerWidth - margin - tooltipWidth / 2, Math.max(margin + tooltipWidth / 2, center));
      const spaceBelow = window.innerHeight - bounds.bottom - 10 - margin;
      const spaceAbove = bounds.top - 10 - margin;
      const placement: 'above' | 'below' = spaceBelow >= 260 || spaceBelow >= spaceAbove ? 'below' : 'above';
      setRoundDamageTooltip({
        round: roundIndex,
        left,
        top: placement === 'below' ? bounds.bottom + 10 : bounds.top - 10,
        placement,
        maxHeight: placement === 'below' ? spaceBelow : spaceAbove,
      });
    },
    onMouseLeave: () => setRoundDamageTooltip(null),
  });

  type StatusStats = { finalCogs: Cog[]; cogDamages: number[]; isBullMarketActive: boolean; bullMarketMultiplier: number };

  /** A Cog's status icons in one state of the battle. */
  const getStatusIcons = (statusCog: Cog | undefined, stats: StatusStats) => {
    if (!statusCog || statusCog.isDead) return [];
    const isSupervisor = COG_CHOICES.find(c => c.id === statusCog.id)?.type === 'boss';
    const hasMintSupervisorAny = cogs.some(c => isMintAuditorId(c.id));
    const hasForeman = cogs.some(c => isFactoryForeman(c.id));
    const isAuditor = isMintAuditorId(statusCog.id);
    const isForeman = isFactoryForeman(statusCog.id);
    return STATUS_EFFECTS.flatMap(effect => {
      let isForced = false;
      if (effect.id === 'isTenure' && (isSupervisor || hasMintSupervisorAny)) isForced = true;
      if (effect.id === 'isAttentive' && isSupervisor) isForced = true;
      if (effect.id === 'isOverpaid' && (!isAuditor && hasMintSupervisorAny)) isForced = true;
      if (effect.id === 'isDefenseUp' && hasForeman && !isForeman && !statusCog.lostDefenseUp) isForced = true;

      let activeLocal = !!(statusCog as any)[effect.id] || isForced;
      let badgeValue: string | number | undefined = undefined;
      if (effect.id === 'isAttentive' && statusCog.attentiveRounds) { activeLocal = true; badgeValue = statusCog.attentiveRounds; }
      if (effect.id === 'isLured' && activeLocal && statusCog.lureDuration !== undefined) badgeValue = statusCog.lureDuration;
      if ((effect.id === 'isRemoteDmg' || effect.id === 'isRemoteHeal') && activeLocal && statusCog.remote?.roundsLeft !== undefined) badgeValue = statusCog.remote.roundsLeft;

      // Every Defense Down source adds up in the simulation, so the tooltip lists them all.
      const defenseDownSources: Array<{ label: string; percent: number }> = [];
      if (effect.id === 'isDefenseDown') {
        const deadCogsCount = stats.finalCogs.filter((c: Cog, i: number) => {
          const mHp = c.simMaxHp ?? getCogMaxHp(c, stats.finalCogs);
          return (c.isV2 ? mHp * 2 : mHp) <= (stats.cogDamages[i] || 0);
        }).length;
        const stacks = isClubPresident(statusCog.id) ? deadCogsCount : statusCog.isDefenseDown ? 3 : 0;
        if (stacks) defenseDownSources.push({ label: 'Defense Down', percent: Math.round((DEFENSE_DOWN_MULTIPLIERS[stacks] ?? stacks * 0.2) * 100) });
        if (stats.isBullMarketActive) defenseDownSources.push({ label: 'Bull Market', percent: Math.round(stats.bullMarketMultiplier * 100) });
        if (statusCog.isFiredUp) defenseDownSources.push({ label: 'Fired Up', percent: FIELD_PROMOTION_DEFENSE_DOWN * 100 });
        activeLocal = defenseDownSources.length > 0;
        badgeValue = isClubPresident(statusCog.id) && stacks ? stacks : undefined;
      }
      if (!activeLocal) return [];

      let statusTitle = effect.label;
      if (effect.id === 'isTenure') statusTitle = 'Tenure: Immune to Pink Slips and Remotes';
      if (effect.id === 'isAttentive') statusTitle = 'Attentive: Lure Reduced to 1 Round';
      if (effect.id === 'isAttentive' && statusCog.attentiveRounds && !isSupervisor) statusTitle = `Attentive: ${plural(statusCog.attentiveRounds, 'round')} left`;
      if (effect.id === 'isDefenseUp') statusTitle = 'Defense Up: 25%';
      if (effect.id === 'isDefenseDown') {
        const total = defenseDownSources.reduce((sum, source) => sum + source.percent, 0);
        statusTitle = defenseDownSources.length === 1
          ? (defenseDownSources[0].label === 'Defense Down' ? `Defense Down: ${total}%` : `${defenseDownSources[0].label}: Defense Down ${total}%`)
          : `Defense Down ${total}%: ${defenseDownSources.map(source => `${source.label} ${source.percent}%`).join(' + ')}`;
      }
      if (effect.id === 'isLured' && statusCog.lureDuration !== undefined) statusTitle = `Lured: ${statusCog.lureDuration} Turns Remaining`;
      if ((effect.id === 'isRemoteDmg' || effect.id === 'isRemoteHeal') && statusCog.remote) {
        const r = statusCog.remote;
        statusTitle = `${r.stars ? `${r.stars} Star ` : ''}${r.isHeal ? 'Heal' : 'Damage'} Remote - ${r.roundsLeft} round${r.roundsLeft === 1 ? '' : 's'} remaining`;
      }
      if (effect.id === 'isOverpaid') statusTitle = `Overpaid: +${cogs.some(c => c.id === 'mint_bullion') ? '200' : '150'} Max HP`;
      if (effect.id === 'isImmunity') statusTitle = 'Immunity: Clerk cannot be damaged until another cog is defeated';

      return [{ signature: `${effect.id}|${badgeValue ?? ''}|${statusTitle}`, node: (
        <HoverTip key={effect.id} className="relative flex items-center justify-center" style={{ filter: `drop-shadow(0 0 4px ${effect.shadow})` }} content={tipFromText(statusTitle)}>
          <img src={getExtensionImageUrl(`images/statuses/${effect.icon}`)} alt={effect.label} className="h-5 w-5 object-contain" style={effect.id === 'isImmunity' ? { filter: 'hue-rotate(-60deg) saturate(1) brightness(1.5)' } : undefined} />
          {badgeValue !== undefined && (
            <div className={`absolute -right-1.5 -top-1.5 z-10 flex h-3 min-w-[12px] items-center justify-center rounded-full border border-black/20 px-1 text-[8px] font-black text-white shadow-sm ${effect.id === 'isDefenseDown' ? 'bg-red-500' : 'bg-emerald-500'}`}>
              {badgeValue}
            </div>
          )}
        </HoverTip>
      ) }];
    });
  };

  // Statuses as the active round starts (the round before's end) and as it ends
  // (what the next round starts with, so Bull Market reflects this round's kills).
  const roundStartStatusStats: StatusStats = {
    ...(startOfRoundStats ?? { finalCogs: cogs, cogDamages: cogs.map(() => 0) }),
    isBullMarketActive: activeStats.isBullMarketActive,
    bullMarketMultiplier: activeStats.bullMarketMultiplier,
  };
  const nextRoundStats = roundResults[activeRound + 1];
  const roundEndStatusStats: StatusStats = {
    ...activeStats,
    isBullMarketActive: nextRoundStats?.isBullMarketActive ?? activeStats.isBullMarketActive,
    bullMarketMultiplier: nextRoundStats?.bullMarketMultiplier ?? activeStats.bullMarketMultiplier,
  };

  /** Round-start statuses → round-end statuses, on one line; just once when nothing changed. */
  const statusRowsJsx = (idx: number) => {
    const empty = <span className="text-[10px] text-white/20">–</span>;
    const startStatuses = getStatusIcons(roundStartStatusStats.finalCogs[idx], roundStartStatusStats);
    const endStatuses = getStatusIcons(roundEndStatusStats.finalCogs[idx], roundEndStatusStats);
    const startIcons = startStatuses.map(status => status.node);
    const endIcons = endStatuses.map(status => status.node);
    const isUnchanged = startStatuses.map(status => status.signature).join() === endStatuses.map(status => status.signature).join();
    if (isUnchanged) {
      return (
        <div className="flex min-h-6 flex-wrap items-center justify-center gap-2 px-1">
          {endIcons.length ? endIcons : empty}
        </div>
      );
    }
    return (
      <div className="flex min-h-6 flex-wrap items-center justify-center gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">{startIcons.length ? startIcons : empty}</div>
        <span aria-label="then" className="text-xs font-black text-white/35">→</span>
        <div className="flex flex-wrap items-center gap-2">{endIcons.length ? endIcons : empty}</div>
      </div>
    );
  };

  const changeOneLinerOverrides = (next: OneLinerOverrides) => {
    applyOneLinerOverrides(next);
    storeOneLinerOverrides(next);
    setOneLinerOverrides(next);
  };
  const changeOneLinerOrderLevel = (level: number) => {
    setOneLinerOrderLevel(level);
    storeOneLinerOrderLevel(level);
    setOneLinerOrderLevelState(level);
  };
  const changeLureBoostsTrap = (enabled: boolean) => {
    setLureBoostsTrap(enabled);
    storeLureBoostsTrap(enabled);
    setLureBoostsTrapState(enabled);
  };
  const oneLinersModified = Object.values(oneLinerOverrides).some((stats) => Object.keys(stats).length > 0)
    || oneLinerOrderLevel !== DEFAULT_ONE_LINER_ORDER_LEVEL
    || lureBoostsTrap;
  const changeOneLinersShown = (shown: boolean) => {
    storeOneLinersShown(shown);
    setOneLinersShown(shown);
    if (shown) setOneLinerRevealKey((key) => key + 1);
  };
  const oneLinerSettingsLink = !oneLinersShown ? (
    <button type="button" onClick={(e) => { e.stopPropagation(); changeOneLinersShown(true); }}
      aria-label="Show One-Liners"
      title="Show the unreleased one-liner gags"
      className="group -my-2 flex shrink-0 cursor-pointer items-center gap-2 text-[11px] font-black uppercase tracking-wide text-emerald-200 transition-colors hover:text-white">
      <img src={staticUrl('/external/static/assets/gags/oneliner/one_liners.webp')} alt="" className="h-10 w-10 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] transition-transform group-hover:scale-110 group-active:scale-95" />
      Show One-Liners
    </button>
  ) : (
    <button type="button" onClick={(e) => { e.stopPropagation(); setOneLinerSettingsOpen(true); }}
      aria-label={`Customize One-Liners${oneLinersModified ? ' (modified)' : ''}`}
      title={oneLinersModified ? 'One-liner stats are customized' : 'Customize one-liner stats'}
      className={`relative -my-1 flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black uppercase text-white transition-colors ${oneLinersModified
        ? 'bg-amber-700 hover:bg-amber-600'
        : 'bg-emerald-700 hover:bg-emerald-600'}`}>
      <svg aria-hidden="true" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
        <circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" />
      </svg>
      Customize One-Liners
      {oneLinersModified && <span aria-hidden="true" className="text-amber-100">· Modified</span>}
    </button>
  );
  const oneLinerSettingsJsx = oneLinerSettingsOpen
    ? <OneLinerSettings overrides={oneLinerOverrides} onChange={changeOneLinerOverrides} onClose={() => setOneLinerSettingsOpen(false)}
        orderLevel={oneLinerOrderLevel} onOrderLevelChange={changeOneLinerOrderLevel}
        lureBoostsTrap={lureBoostsTrap} onLureBoostsTrapChange={changeLureBoostsTrap}
        onHide={() => { changeOneLinersShown(false); setOneLinerSettingsOpen(false); setActivePopup(null); }} />
    : null;

  /** Cogs already defeated when round `roundIdx` starts; one-liner splash skips them. */
  const isDeadAtRoundStart = (roundIdx: number) => (cogIdx: number) =>
    !!(roundIdx > 0 && roundResults[roundIdx - 1]?.finalCogs[cogIdx]?.isDead);

  // Each track's one-liner button, popping in one track after another on reveal.
  const oneLinerPop = (trackIdx: number, content: ReactNode) => (
    <div key={oneLinerRevealKey} className={oneLinerRevealKey ? 'one-liner-pop' : undefined} style={oneLinerRevealKey ? { animationDelay: `${120 + trackIdx * 45}ms` } : undefined}>
      {content}
    </div>
  );

  const roundDamageTooltipJsx =roundDamageTooltip && !roundAccuracyTooltip && !mobileAccuracy ? (() => {
    const roundIndex = roundDamageTooltip.round;
    const result = roundResults[roundIndex];
    const startCogs = roundIndex === 0 ? cogs : roundResults[roundIndex - 1].finalCogs;
    const roundDamages = result.roundCogDamages;
    const isAbove = roundDamageTooltip.placement === 'above';
    const usedBonusIds = new Set(result.roundDamageLog.flat().filter(e => e.isBonus).map(e => getDamageBonusKind(e.label).id));
    const legendKinds = DAMAGE_BONUS_KINDS.filter(kind => usedBonusIds.has(kind.id));
    return createPortal(
      <div role="tooltip" className={`gag-calculator-tooltip pointer-events-none fixed z-[2147483647] w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 overflow-y-auto rounded-md border border-white/15 bg-[#02120a] px-3 py-2 text-left shadow-xl ${isAbove ? '-translate-y-full' : ''}`}
        style={{ left: roundDamageTooltip.left, top: roundDamageTooltip.top, maxHeight: roundDamageTooltip.maxHeight }}>
        <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <span className="text-sm font-black text-white">Round {roundIndex + 1} Damage</span>
          {legendKinds.length > 0 && (
            <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-0.5">
              <span className="flex items-center gap-1 text-[10px] font-bold text-white/65">
                <span className="h-2 w-2 rounded-full bg-white/65" aria-hidden="true" />
                Base
              </span>
              {legendKinds.map(kind => (
                <span key={kind.id} className="flex items-center gap-1 text-[10px] font-bold text-white/65">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: kind.color }} aria-hidden="true" />
                  {kind.label}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="grid gap-x-3" style={{ gridTemplateColumns: `repeat(${result.finalCogs.length}, 8rem)` }}>
          {result.finalCogs.map((cog, idx) => {
            const choice = COG_CHOICES.find(c => c.id === cog.id);
            const name = choice?.label ?? `Cog ${idx + 1}`;
            const cogImage = choice?.type === 'normal' ? getSkelecogImage(activePreset) : choice?.img;
            const wasDead = !!(startCogs[idx] as { isDead?: boolean } | undefined)?.isDead;
            const maxHp = cog.simMaxHp ?? getCogMaxHp(cog, result.finalCogs);
            const remainingTotal = cog.simRemainingHp ?? 0;
            const outerHp = cog.isV2 ? Math.max(0, remainingTotal - maxHp) : 0;
            const innerHp = Math.min(maxHp, remainingTotal);
            const showOuter = cog.isV2 && outerHp > 0;
            const hpPercent = ((showOuter ? outerHp : innerHp) / maxHp) * 100;
            // One line per gag track: base damage, then each bonus in its legend color.
            const lines: { source: string; base: number; bonuses: DamageLogEntry[] }[] = [];
            if (!wasDead) (result.roundDamageLog[idx] ?? []).forEach(entry => {
              let line = lines.find(l => l.source === entry.source);
              if (!line) { line = { source: entry.source, base: 0, bonuses: [] }; lines.push(line); }
              if (entry.isBonus) line.bonuses.push(entry);
              else line.base += entry.amount;
            });
            return (
              <div key={idx} className="flex min-w-0 flex-col text-[11px] font-black text-white">
                <div className={`relative aspect-square w-full overflow-hidden rounded-lg border border-white/10 bg-black/40 ${cog.isDead ? 'grayscale opacity-40' : ''}`}>
                  {cog.isDead && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40">
                      <span className={`text-xs font-black uppercase tracking-tighter ${isClubPresident(cog.id) ? 'text-amber-400' : 'text-red-500'} [text-shadow:_0_1px_4px_rgb(0_0_0_/_100%)]`}>{isClubPresident(cog.id) ? 'Off Limits' : 'Defeated'}</span>
                    </div>
                  )}
                  {cogImage && <img src={cogImage as string} alt={name} className="absolute inset-0 h-full w-full object-cover" style={cog.isOfficeSpawnedSupport ? { filter: 'sepia(1) saturate(5.5) hue-rotate(-45deg) brightness(0.92)' } : undefined} />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                  {cog.isV2 && <div className="absolute right-0 top-0 rounded-bl bg-fuchsia-600/90 px-1 py-0.5 text-[7px] font-black uppercase tracking-widest text-white shadow">v2.0</div>}
                  <span className="absolute inset-x-0 bottom-0 block bg-black/70 px-1 py-1 text-center text-[11px] font-black leading-tight text-white">
                    {choice?.type === 'normal' ? `Level ${choice.id}` : name}
                  </span>
                </div>
                <div className="flex h-5 items-center justify-center text-sm font-black tabular-nums text-red-500">{wasDead ? '' : `-${roundDamages[idx] ?? 0}`}</div>
                <div className="relative mb-1 h-4 w-full overflow-hidden rounded bg-white/5">
                  <div className={`absolute inset-y-0 left-0 ${showOuter ? 'bg-fuchsia-500' : getHealthColor(hpPercent)}`} style={{ width: `${hpPercent}%` }} />
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black tabular-nums text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                    {showOuter ? outerHp : innerHp} / {maxHp}
                  </span>
                </div>
                <div className="mt-1 flex flex-col gap-1 leading-tight">
                  {lines.map(line => {
                    const isSos = line.source === 'remote' || line.source === 'instakill';
                    const track = gagTracks.find(t => t.id === line.source);
                    const name = line.source === 'remote' ? 'Remote' : line.source === 'instakill' ? 'Insta-kill' : track?.name ?? line.source;
                    return (
                      <div key={line.source}>
                        <div className="flex items-baseline justify-between gap-2 text-sm font-black" style={{ color: isSos ? REMOTE_FIRE_COLOR : track?.color ?? '#c4b5fd' }}>
                          <span>{name}</span>
                          <span className="tabular-nums">{line.base + line.bonuses.reduce((sum, bonus) => sum + bonus.amount, 0)}</span>
                        </div>
                        {line.bonuses.length > 0 && (
                          <div className="flex flex-wrap justify-end gap-x-1 pl-2 text-[9px] font-bold tabular-nums">
                            <span className="text-white/65">{line.base}</span>
                            {[...line.bonuses].sort((a, b) => DAMAGE_BONUS_KINDS.indexOf(getDamageBonusKind(a.label)) - DAMAGE_BONUS_KINDS.indexOf(getDamageBonusKind(b.label))).map(bonus => <span key={bonus.label} style={{ color: getDamageBonusKind(bonus.label).color }}>+{bonus.amount}</span>)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!wasDead && lines.length === 0 && <div className="text-[10px] font-bold text-white/40">No damage</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>, root);
  })() : null;

  const roundAccuracyContent = roundAccuracyTooltip ? <>
          {roundAccuracyTooltip.result.perCog.map((cog) => (
            <div key={cog.cogIndex} className="mb-2 text-[11px] font-black text-white last:mb-0">
              <div>{cog.cogName}: <span className="text-sky-300">{formatAccuracy(cog.accuracy)}%</span></div>
              {cog.entries.map((entry) => {
                const track = gagTracks.find((candidate) => candidate.id === entry.trackId);
                return <div key={entry.trackId} className="mb-1 pl-2 text-[10px] font-bold leading-snug text-white/65 last:mb-0">
                  <div className="font-black" style={{ color: track?.color ?? '#c4b5fd' }}>{track?.name ?? 'Special'}: {formatAccuracy(entry.accuracy)}%</div>
                  {entry.specialRule ? (entry.trackId !== 'trap' ? <div className="pl-2">{entry.specialRule}</div> : null) : <div className="pl-2">
                    <div>Base accuracy: {entry.baseAccuracy}%</div>
                    {entry.organicBonus > 0 && <div>Organic bonus: +{entry.organicBonus}%</div>}
                    <div>Effective evasion: {MAX_TRACK_EXP_BONUS - entry.defense > 0 ? '+' : ''}{MAX_TRACK_EXP_BONUS - entry.defense}%</div>
                    {entry.trapPlacementBonus > 0 && <div>Trap Bonus: +{entry.trapPlacementBonus}%</div>}
                    {entry.lureBonus > 0 && <div>Multi-Lure Bonus: +{entry.lureBonus}%</div>}
                    {entry.luredRatio > 0 && <div>Lured Ratio Bonus: +{formatAccuracy(entry.luredRatio)}%</div>}
                    {entry.toonsHitBonus > 0 && <div>Toons Hit: +{entry.toonsHitBonus}%</div>}
                    {entry.stunBonus > 0 && <div>Stun bonus: +{entry.stunBonus}%</div>}
                    <div className="mt-0.5 text-white">{entry.rawAccuracy > MAX_TOON_ACCURACY ? `Result: ${entry.rawAccuracy}% raw → ~${formatAccuracy(entry.accuracy)}% estimated soft cap` : `Result: ${formatAccuracy(entry.accuracy)}%`}</div>
                  </div>}
                </div>;
              })}
            </div>
          ))}
          <div className="mt-1.5 border-t border-white/10 pt-1.5 text-[10px] font-bold text-white/65">
            <div>All-target-only tracks use one roll against the strongest Cog.</div>
            <div>In mixed tracks, single-target rolls stay independent and the all-target gag inherits them.</div>
            <div className="mt-1 tabular-nums">{roundAccuracyTooltip.result.factors.map((factor) => `${formatAccuracy(factor.accuracy)}%`).join(' × ')}</div>
            <div className="text-[11px] font-black text-sky-300">= {formatAccuracy(roundAccuracyTooltip.result.total)}% chance every gag hits every attacked Cog</div>
          </div>
  </> : null;

  return (
    // The rounds column never gets narrower than its rows, which grow a supervisor cell for facility lineups.
    <div data-calculator-layout className="cog-calculator-container grid grid-cols-[minmax(max-content,30fr)_minmax(0,70fr)] gap-3 h-full overflow-visible" onClick={() => { setActivePopup(null); setActiveCogSlot(null); setPresetMenuOpen(false); setSupervisorMenuRound(null); }}>
      {oneLinerSettingsJsx}
      {roundStepperJsx}
      {supervisorMenuJsx}
      {/* Left Panel: Selected Gags (Rounds) */}
      <div className="facility-rounds bg-[#082416] rounded-xl p-3 flex flex-col gap-2 border border-white/5 shadow-inner min-h-[540px] overflow-hidden">
        <div className="flex items-center justify-between mb-1 flex-shrink-0">
          <h4 className="text-sm font-bold text-white">Rounds</h4>
          <button
            onClick={() => {
              setSelectedGagsByRound([
                [null, null, null, null],
                [null, null, null, null],
                [null, null, null, null],
                [null, null, null, null],
                [null, null, null, null],
                [null, null, null, null],
                [null, null, null, null],
                [null, null, null, null],
                [null, null, null, null],
              ]);
              setSupervisorMoves(getDefaultSupervisorMoves());
              setClerkSummons(getDefaultSummons());
              setActiveRound(0);
              setActiveGagSlot(0);
            }}
            type="button"
            className="boiler-metal-btn boiler-metal-btn--danger px-2.5! pt-[3px]! pb-[5px]! text-xs!"
            title="Clear all rounds"
          >
            Clear
          </button>
        </div>

        <div className="flex-1 flex flex-col gap-1 overflow-y-auto pr-0.5 custom-scrollbar">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(rIdx => (
            <div
              key={rIdx}
              {...roundRowHoverProps(rIdx)}
              onClick={() => {
                setActiveRound(rIdx);
                setActiveGagSlot(0);
              }}
              className={`flex items-center gap-1.5 p-1.5 rounded-lg border transition-all 
                cursor-pointer ${activeRound === rIdx
                  ? 'bg-emerald-500/10 border-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.1)]'
                  : 'bg-black/20 border-white/5 hover:bg-black/40 hover:border-white/10'
                }`}
            >
              <div className="w-14 flex flex-col items-center flex-shrink-0">
                <span className="text-[10px] font-black text-white/40 uppercase">Round {rIdx + 1}</span>
                {roundAccuracyResults[rIdx].perCog.length > 0 && (
                  <button type="button" aria-label={`Round ${rIdx + 1} accuracy`} aria-haspopup={mobileAccuracy ? 'dialog' : undefined}
                    className="cursor-help whitespace-nowrap text-sm font-black tabular-nums text-sky-300 underline decoration-dotted decoration-sky-300/60 underline-offset-2"
                    onMouseEnter={event => { if (!mobileAccuracy) showRoundAccuracy(rIdx, event.currentTarget); }}
                    onMouseLeave={() => { if (!mobileAccuracy) setRoundAccuracyTooltip(null); }}
                    onFocus={event => { if (!mobileAccuracy) showRoundAccuracy(rIdx, event.currentTarget); }}
                    onBlur={() => { if (!mobileAccuracy) setRoundAccuracyTooltip(null); }}
                    onClick={event => { event.stopPropagation(); showRoundAccuracy(rIdx, event.currentTarget); }}
                  >{formatAccuracy(roundAccuracyResults[rIdx].total)}%</button>
                )}
                {roundStepperButton(rIdx)}
              </div>
              <div className="flex-1 flex gap-1 justify-center">
                {selectedGagsByRound[rIdx].map((gag, gIdx) => {
                  const track = gag ? gagTracks.find(t => t.id === gag.trackId) : null;
                  const gagData = track ? getOneLiner(gag) ?? track.gags[gag!.gagIndex] : null;
                  const sosInfo = gag?.variant === 'sos' ? (SOS_GAGS[gag!.trackId] || []).find(s => s.gagIndex === gag!.gagIndex) : null;
                  const imgSrc = sosInfo ? sosInfo.image : (gagData ? staticUrl(`/external/static/assets/gags/${gagData.image}`) : null);
                  const isSlotActive = activeRound === rIdx && activeGagSlot === gIdx;

                  return (
                    <div key={gIdx} className="flex flex-col items-center">
                      <div className="flex flex-col gap-0.5 mb-0.5 items-center">
                        {/* Target visualization (X and -) */}
                        <div className="flex gap-0.5 h-2.5 items-center">
                          {[0, 1, 2, 3].map(cIdx => {
                            const isTargeted = gagHitsCog(gag, cIdx, 4, isDeadAtRoundStart(rIdx));

                            return (
                              <span key={cIdx} className={`text-[8px] font-black w-1.5 text-center transition-colors ${gag ? 'text-emerald-400' : 'text-white/10'}`}>
                                {isTargeted ? 'X' : '-'}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <SelectedGagSlot
                        content={getSelectedGagTooltip(gag)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (gag) clearGagSlot(rIdx, gIdx);
                          else {
                            setActiveRound(rIdx);
                            setActiveGagSlot(gIdx);
                          }
                        }}
                        className={`facility-selected-gag w-14 h-10 rounded border flex items-center justify-center relative transition-all cursor-pointer ${isSlotActive ? 'border-emerald-500 bg-emerald-500/20' :
                          gag ? 'border-white/20' : 'border-dashed border-white/5 bg-black/10'
                          }`}
                        style={{ backgroundColor: gag?.trackId === 'toonsHit' ? TOONS_HIT_COLOR : sosInfo?.isInstaKill || sosInfo?.isRemote ? REMOTE_FIRE_COLOR : track?.color }}
                      >
                        {imgSrc ? (
                          <>
                            {sosInfo && !sosInfo.isInstaKill ? <SosCardImage src={imgSrc} alt={sosInfo.name} /> : <img src={imgSrc} alt={sosInfo?.name ?? gagData?.name ?? "Gag"} className="w-9 h-9 object-contain" style={getGagImageStyle(gag)} />}
                            {gag?.variant === 'organic' && (
                              <img
                                src="https://toonhq.org/static/assets/gags/ttr/organic.webp"
                                alt="Organic"
                                className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 shadow-sm z-10 drop-shadow-md object-contain"
                              />
                            )}
                            {sosInfo && !sosInfo.isInstaKill && gag && <SosStars count={sosInfo.stars ?? gag.gagIndex} />}
                          </>
                        ) : (
                          <span className="text-[10px] font-black text-white/5">{gIdx + 1}</span>
                        )}
                      </SelectedGagSlot>
                    </div>
                  );
                })}
              </div>
              {supervisorMoveCell(rIdx)}
            </div>
          ))}
        </div>
      </div>

      {/* Right Panel: Cogs & Gag Picker */}
      <div className="flex flex-col gap-3 min-w-0 relative overflow-visible">
        {/* Cogs Panel */}
        <div className="facility-cogs bg-black/40 rounded-xl p-4 flex flex-col gap-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <h4 className="text-base font-bold text-white">Cogs After Round {activeRound + 1}</h4>
            <div className="relative justify-self-center">
              <button
                onClick={(e) => { e.stopPropagation(); setPresetMenuOpen(!presetMenuOpen); setActiveCogSlot(null); }}
                className="flex max-w-[380px] cursor-pointer items-center justify-center gap-2.5 text-xl font-black text-white/85 transition-colors hover:text-white"
              >
                <span className="truncate">{activePreset || "No Facility Selected"}</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="opacity-50 flex-shrink-0"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              {presetMenuOpen && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 p-3 bg-[#0c3622] rounded-xl border border-white/10 shadow-2xl z-[60] w-[320px] flex flex-col gap-3">
                  {activePreset && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        changeLineup(DEFAULT_COGS.map(c => ({ ...c })));
                        setActivePreset(null);
                        setPresetMenuOpen(false);
                      }}
                      className="text-center px-3 py-2 text-xs font-black uppercase tracking-widest text-white/40 hover:text-white/60 hover:bg-white/5 rounded-lg transition-colors cursor-pointer border border-white/5"
                    >
                      Clear Facility Selection
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {FACILITY_PRESETS.map((preset, i) => {
                      const boss = COG_CHOICES.find(c => c.id === preset.bossId);
                      return (
                        <button
                          key={i}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (activePreset !== preset.name) changeLineup(preset.cogs.map(c => ({ id: c.id, isTrapped: false, isLured: false, isV2: c.isV2 })));
                            setActivePreset(preset.name);
                            setPresetMenuOpen(false);
                          }}
                          className={`flex flex-col items-center gap-2 p-2 rounded-xl border transition-all cursor-pointer group/preset ${activePreset === preset.name ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.1)]' : 'bg-black/30 border-white/5 hover:bg-black/50 hover:border-white/20'}`}
                        >
                          <div className="w-16 h-16 relative overflow-hidden rounded-lg bg-black/40 border border-white/5 flex items-center justify-center">
                            {boss?.img && (
                              <img src={boss.img as string} alt={preset.name} className="w-full h-full object-cover opacity-60 group-hover/preset:opacity-100 group-hover/preset:scale-110 transition-all duration-500" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60" />
                          </div>
                          <span className={`text-[10px] font-bold text-center leading-tight transition-colors ${activePreset === preset.name ? 'text-emerald-300' : 'text-white/70 group-hover/preset:text-white'}`}>
                            {preset.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div aria-hidden="true" />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {displayCogs.map((cog, idx) => {
              const choice = COG_CHOICES.find(c => c.id === cog.id);
              const cogImage = choice?.type === 'normal' ? getSkelecogImage(activePreset) : choice?.img;
              const maxHp = cog.simMaxHp ?? getCogMaxHp(cog, displayCogs);
              const dmg = activeStats.cogDamages[idx] || 0;
              const totalMax = maxHp * (cog.isV2 ? 2 : 1);
              const remainingTotal = cog.simRemainingHp ?? Math.max(0, totalMax - dmg);
              const outerHp = cog.isV2 ? Math.max(0, remainingTotal - maxHp) : 0;
              const innerHp = Math.min(maxHp, remainingTotal);
              const pInner = (innerHp / maxHp) * 100;
              const pOuter = (outerHp / maxHp) * 100;
              const finalCog = activeStats.finalCogs[idx];
          const spawnedSupportStyle = cog.isOfficeSpawnedSupport ? { filter: 'sepia(1) saturate(5.5) hue-rotate(-45deg) brightness(0.92)' } : undefined;

              return (
                <div key={idx} className="flex flex-col gap-1">
                  <HoverTip className="relative group" content={activePreset ? PRESET_LOCKED_TIP : null}>
                    <button
                      onClick={(e) => { e.stopPropagation(); if (!activePreset) setActiveCogSlot(activeCogSlot === idx ? null : idx); }}
                      className={`w-full aspect-square relative rounded-xl border border-white/10 bg-black/40 overflow-hidden transition-all group p-0 m-0 ${activePreset ? 'cursor-default' : 'cursor-pointer hover:border-emerald-400/50 hover:shadow-[0_0_15px_rgba(52,211,153,0.2)]'} ${finalCog.isDead ? 'grayscale opacity-40' : ''}`}
                    >
                      {finalCog.isDead && (
                        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40">
                          <span className={`${isClubPresident(finalCog.id) ? 'text-amber-400' : 'text-red-500'} font-black text-xs uppercase tracking-tighter shadow-black drop-shadow-lg [text-shadow:_0_1px_4px_rgb(0_0_0_/_100%)]`}>{isClubPresident(finalCog.id) ? 'Off Limits' : 'Defeated'}</span>
                        </div>
                      )}
                      {(() => {
                        if (!choice) return null;
                        if (choice.type === 'normal') {
                          return (
                            <div className="flex flex-col items-center justify-center h-full w-full relative">
                              <img src={cogImage as string} alt={choice.label} className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 opacity-100" style={spawnedSupportStyle} />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />
                              <div className="relative flex h-full w-full flex-col items-center justify-center pointer-events-none">
                                {cog.isV2 && (
                                  <div className="absolute top-0 right-0 bg-fuchsia-600/90 text-[8px] font-black px-1.5 py-0.5 rounded-bl shadow text-white tracking-widest uppercase">
                                    v2.0
                                  </div>
                                )}
                              </div>
                              <div className="absolute bottom-0 inset-x-0 pointer-events-none">
                                <span className="block bg-black/70 px-2 py-1.5 text-center text-base font-black text-white leading-tight">Level {choice.id}</span>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <>
                            <img src={choice.img as string} alt={choice.label} className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" style={spawnedSupportStyle} />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />
                            <div className="absolute bottom-0 inset-x-0 pointer-events-none">
                              <span className="block bg-black/70 px-2 py-1.5 text-center text-sm font-black text-white leading-tight">{choice.label}</span>
                            </div>
                          </>
                        );
                      })()}
                    </button>
                    {activeCogSlot === idx && (
                      <div className={`absolute top-full mt-2 p-2 bg-[#0c3622] rounded-xl border border-white/10 shadow-2xl z-[60] w-max max-w-[320px] ${idx < 2 ? 'left-0' : 'right-0'}`}>
                        <div className="flex items-center justify-between mb-2 ml-1 mr-1">
                          <div className="text-[10px] uppercase tracking-widest font-bold text-white/40">Levels</div>
                          <div
                              onClick={(e) => {
                                e.stopPropagation();
                                changeLineup((current) => current.map((entry, entryIndex) => entryIndex === idx
                                  ? { ...withoutCogSimulationState(entry), isV2: !entry.isV2 }
                                  : entry));
                              }}
                            className={`flex items-center gap-1.5 px-2 py-0.5 rounded cursor-pointer transition-colors border ${cog.isV2 ? 'bg-fuchsia-900/40 border-fuchsia-500/50 text-fuchsia-300' : 'bg-black/20 border-white/5 text-white/40 hover:bg-black/40 hover:text-white/60'}`}
                          >
                            <span className="text-[9px] font-black uppercase tracking-widest">v2.0</span>
                            <div className={`w-6 h-3 rounded-full relative transition-colors ${cog.isV2 ? 'bg-fuchsia-500' : 'bg-white/10'}`}>
                              <div className={`absolute top-0.5 bottom-0.5 w-2 rounded-full bg-white transition-all ${cog.isV2 ? 'left-[14px]' : 'left-0.5'}`} />
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-5 gap-1 mb-3">
                                  {COG_CHOICES.filter(c => c.type === 'normal').map(c => (
                                    <button
                                      key={c.id}
                                      onClick={(e) => { e.stopPropagation(); changeLineup((current) => current.map((entry, entryIndex) => entryIndex === idx ? { ...withoutCogSimulationState(entry), id: c.id } : entry)); setActiveCogSlot(null); }}
                                      className={`relative w-9 h-9 rounded-md border flex items-center justify-center text-xs font-black transition-all cursor-pointer overflow-hidden ${cog.id === c.id ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100 shadow-[0_0_10px_rgba(52,211,153,0.3)]' : 'bg-black/30 border-white/5 text-white/60 hover:bg-black/50 hover:text-white'}`}
                                    >
                              <img src={c.img as string} className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:opacity-40 transition-opacity" />
                              <span className="relative z-10">{c.id}</span>
                            </button>
                          ))}
                        </div>
                        {/* 
                         * SUPERVISOR PICKER HIDDEN:
                         * Supervisors are now automatically assigned based on the facility type.
                         */}
                        {/* <div className="text-[10px] uppercase tracking-widest font-bold mb-2 ml-1 text-white/40">Supervisors</div>
                        <div className="grid grid-cols-4 gap-1 mb-3">
                          {COG_CHOICES.filter(c => c.type === 'boss').map(c => (
                            <button key={c.id} onClick={(e) => { e.stopPropagation(); const next = [...cogs]; next[idx] = { ...next[idx], id: c.id, isV2: false }; setCogs(next); setActiveCogSlot(null); }} className={`relative w-[60px] h-16 rounded-md border flex flex-col items-center justify-center gap-1 transition-all p-1 cursor-pointer ${cog.id === c.id ? 'bg-emerald-500/30 border-emerald-400' : 'bg-black/30 border-white/5 hover:bg-black/50'}`}>
                              <img src={c.img as string} alt={c.label} className="w-8 h-8 object-contain" />
                              <span className="text-[8px] font-bold text-center leading-tight text-white/80">{c.label}</span>
                            </button>
                          ))}
                        </div> */}
                        {/* 
                         * STATUS PICKER HIDDEN: 
                         * Manual status effects are currently disabled to prevent confusion 
                         * as most are now automatically derived from facility presets and boss presence.
                        <div className="text-[10px] uppercase tracking-widest font-bold mb-2 ml-1 text-white/40">Status Effects</div>
                        <div className="grid grid-cols-4 gap-1">
                          {STATUS_EFFECTS.map(effect => {
                            const isSupervisor = COG_CHOICES.find(c => c.id === cog.id)?.type === 'boss';
                            const hasMintSupervisor = cogs.some(c => c.id === 'mint_coin' || c.id === 'mint_bullion');
                            const hasForeman = cogs.some(c => c.id === 'factory_scrap' || c.id === 'factory_steel');
                            const isAuditor = cog.id === 'mint_coin' || cog.id === 'mint_bullion';

                            let isForced = false;
                            if (effect.id === 'isTenure' && (isSupervisor || hasMintSupervisor)) isForced = true;
                            if (effect.id === 'isAttentive' && isSupervisor) isForced = true;
                            if (effect.id === 'isOverpaid') pickerTitle = 'Overpaid: +150 Max HP';
                            const isForeman = cog.id === 'factory_scrap' || cog.id === 'factory_steel';
                            if (effect.id === 'isDefenseUp' && hasForeman && !isForeman) isForced = true;

                            const isActive = !!(cog as any)[effect.id] || isForced;

                            let pickerTitle = effect.label;
                            if (effect.id === 'isTenure') pickerTitle = 'Tenure: Immune to Pink Slips and Remotes';
                            if (effect.id === 'isAttentive') pickerTitle = 'Attentive: Lure Reduced to 1 Round';
                            if (effect.id === 'isDefenseUp') pickerTitle = 'Defense Up: 25%';
                            if (effect.id === 'isDefenseDown') pickerTitle = 'Defense Down: 60%';

                            return (
                              <button
                                key={effect.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isForced) return;
                                  const next = [...cogs];
                                  (next[idx] as any)[effect.id] = !isActive;
                                  setCogs(next);
                                }}
                                className={`relative w-[60px] h-[60px] rounded-md border flex flex-col items-center justify-center gap-1 transition-all p-1 ${isForced ? 'cursor-not-allowed' : 'cursor-pointer'} ${isActive ? `${effect.color}/30 border-white/40 shadow-[0_0_10px_${effect.shadow}]` : 'bg-black/30 border-white/5 opacity-40 hover:opacity-100 hover:bg-black/50'}`}
                                title={pickerTitle}
                              >
                                <img src={getExtensionImageUrl(`images/statuses/${effect.icon}`)} alt={effect.label} className="w-8 h-8 object-contain" />
                                <span className="text-[8px] font-bold text-center leading-tight text-white/80">{effect.label}</span>
                              </button>
                            );
                          })}
                        </div>
                        */}
                      </div>
                    )}
                  </HoverTip>
                  <div className="bg-black/20 border border-white/5 rounded-lg p-1.5 flex flex-col gap-1.5">
                    <div className="h-8 w-full bg-white/5 rounded-md overflow-hidden relative">
                      <div
                        className={`absolute top-0 left-0 bottom-0 transition-all duration-500 ${cog.isV2 && outerHp > 0 ? 'bg-fuchsia-500' : getHealthColor(pInner)}`}
                        style={{ width: `${cog.isV2 && outerHp > 0 ? pOuter : pInner}%` }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center gap-1.5 pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                        {cog.isV2 && outerHp > 0 && (
                          <span className="bg-fuchsia-600 rounded px-1 text-[8px] font-black text-white tracking-wider shadow-sm">V2.0</span>
                        )}
                        <span className="text-[10px] font-black text-white tabular-nums">
                          {cog.isV2 && outerHp > 0 ? outerHp : innerHp} / {maxHp}
                        </span>
                      </div>
                    </div>
                    {/* Status Indicators Area: round start, then round end */}
                    {statusRowsJsx(idx)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Gag Picker Panel (Now at the bottom) */}
        <div className="facility-picker flex flex-col gap-2 bg-black/40 rounded-xl p-3 h-fit">
          <div className="flex items-center justify-between gap-2 px-2 mb-1">
            <div className="text-base font-bold text-white">Gag Picker (Round {activeRound + 1})</div>
            {SHOW_ONE_LINERS && oneLinerSettingsLink}
          </div>
          <div className="bg-black/20 rounded-lg p-4 border border-white/5 gag-picker-container overflow-x-auto">
            <div className="mx-auto flex w-max min-w-max gap-1 items-start">
              {/* Column 1: Gags */}
              <div className="flex flex-col gap-1">
                {gagTracks.map(track => (
                  <GagTrackRow key={track.id} track={track} mode="base" onSelectGag={handleSelectGag} cogs={selectionCogs} activePreset={activePreset} cogDamages={selectionDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} currentRoundGags={selectedGagsByRound[activeRound]} />
                ))}
              </div>

              {/* Column 2: One-liners */}
              {SHOW_ONE_LINERS && <div className="one-liner-reveal" data-shown={oneLinersShown} inert={!oneLinersShown}>
                <div className="one-liner-cell flex flex-col gap-1" data-shown={oneLinersShown}>
                  {gagTracks.map((track, trackIdx) => (
                    <div key={track.id}>
                      {oneLinerPop(trackIdx, <GagTrackRow track={track} mode="oneliner" onSelectGag={handleSelectGag} cogs={selectionCogs} activePreset={activePreset} cogDamages={selectionDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} currentRoundGags={selectedGagsByRound[activeRound]} />)}
                    </div>
                  ))}
                </div>
              </div>}

              {/* Column 3: SOS */}
              <div className="flex flex-col gap-1">
                {gagTracks.map(track => track.id === 'throw' ? (
                  <div key={track.id} className="flex gap-1">
                    <div aria-hidden="true" className="flex flex-col gap-1">
                      {[0, 1].map(row => <div key={row} className="facility-reward-row flex h-16 items-center"><div className="w-px h-8 bg-white/10 mx-1" /></div>)}
                    </div>
                    <div className="-mx-[4px] flex w-fit flex-col gap-1 rounded-lg px-[4px] ring-1 ring-inset ring-white/20" style={{ backgroundColor: REWARD_CONTAINER_COLOR }}>
                    <div className="facility-reward-row relative flex h-16 items-center">
                      <GagTrackRow track={{ id: 'toonsHit', name: 'Toons Hit', color: TOONS_HIT_COLOR, gags: [] }} mode="sos" hideDivider={true} onSelectGag={handleSelectGag} cogs={selectionCogs} activePreset={activePreset} cogDamages={selectionDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} currentRoundGags={selectedGagsByRound[activeRound]} />
                    </div>
                    <div className="facility-reward-row relative flex h-16 items-center gap-1">
                    <SpecialGagColumn mode="remotes" horizontal={true} onSelectGag={handleSelectGag} cogs={selectionCogs} activePreset={activePreset} cogDamages={selectionDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} currentRoundGags={selectedGagsByRound[activeRound]} />
                    <SpecialGagColumn mode="slips" horizontal={true} onSelectGag={handleSelectGag} cogs={selectionCogs} activePreset={activePreset} cogDamages={selectionDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} currentRoundGags={selectedGagsByRound[activeRound]} />
                    </div>
                    </div>
                  </div>
                ) : track.id === 'squirt' ? null : (
                  <GagTrackRow key={track.id} track={track} mode="sos" onSelectGag={handleSelectGag} cogs={selectionCogs} activePreset={activePreset} cogDamages={selectionDamages} getHealthColor={getHealthColor} activePopup={activePopup} setActivePopup={setActivePopup} currentRoundGags={selectedGagsByRound[activeRound]} />
                ))}
              </div>

            </div>
          </div>
        </div>
      </div>
      {roundDamageTooltipJsx}
      {roundAccuracyTooltip && <AccuracyDetails title={`Round ${roundAccuracyTooltip.round} Accuracy`} onClose={() => setRoundAccuracyTooltip(null)}
        desktop={createPortal(
          <div ref={roundAccuracyTooltipRef} role="tooltip" className="gag-calculator-tooltip pointer-events-none fixed z-[2147483647] max-h-[calc(100vh-1rem)] w-max min-w-64 max-w-[calc(100vw-1rem)] -translate-x-1/2 overflow-y-auto rounded-md border border-white/15 bg-[#02120a] px-3 py-2 text-left shadow-xl" style={{ left: roundAccuracyTooltipPosition?.left ?? roundAccuracyTooltip.anchor.left, top: roundAccuracyTooltipPosition?.top ?? roundAccuracyTooltip.anchor.bottom + 12, visibility: roundAccuracyTooltipPosition ? 'visible' : 'hidden' }}>
            <div className="mb-1.5 text-xs font-black text-white">Round {roundAccuracyTooltip.round} Accuracy</div>
            {roundAccuracyContent}
          </div>, root)}>
        {roundAccuracyContent}
      </AccuracyDetails>}
    </div>
  );
}

export function CogCalculator() {
  return <CalculatorPortalProvider><CogCalculatorContent /></CalculatorPortalProvider>;
}
