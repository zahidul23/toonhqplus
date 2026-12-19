import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOneLinerOverrides, getGagHits, gagHitsCog, getPickedTarget, getOneLinerTooltip, ONE_LINER_GAG_INDEX, ONE_LINERS } from '../entrypoints/sidebar.content/oneLiners.ts';
import { calculateGagDamage } from '../entrypoints/sidebar.content/gagDamage.ts';
import { calculateGagAccuracy } from '../entrypoints/sidebar.content/gagAccuracy.ts';
import { calculateRoundAccuracy } from '../entrypoints/sidebar.content/cogAccuracy.ts';
import { decodeCogRoundsFromSearch, encodeCogRoundsToSearch } from '../entrypoints/sidebar.content/urlState.ts';

const oneLiner = (trackId, targetIdx = 0) => ({
  trackId,
  gagIndex: ONE_LINER_GAG_INDEX,
  variant: 'oneliner',
  target: targetIdx === 'all' ? 'all' : 'single',
  ...(targetIdx === 'all' ? {} : { targetIdx }),
});
const damageGag = (trackId, damage, variant = 'base') => ({
  trackId, damage, variant, gagIndex: variant === 'oneliner' ? ONE_LINER_GAG_INDEX : 0,
});
const cog = (id = '20', state = {}) => ({ id, isTrapped: false, isLured: false, ...state });

test('Croissant also hits the Cog to the right of its target', () => {
  assert.deepEqual(getGagHits(oneLiner('throw', 1), 4, 45), [{ cogIdx: 1, damage: 45 }, { cogIdx: 2, damage: 45 }]);
  assert.deepEqual(getGagHits(oneLiner('throw', 3), 4, 45), [{ cogIdx: 3, damage: 45 }]);
  assert.equal(gagHitsCog(oneLiner('throw', 1), 2), true);
  assert.equal(gagHitsCog(oneLiner('throw', 1), 0), false);
});

test('Croissant pairs with the next Cog still in battle', () => {
  const isDead = (cogIdx) => cogIdx === 2;
  assert.deepEqual(getGagHits(oneLiner('throw', 1), 4, 45, isDead), [{ cogIdx: 1, damage: 45 }, { cogIdx: 3, damage: 45 }]);
  assert.equal(gagHitsCog(oneLiner('throw', 1), 2, 4, isDead), false);
  assert.equal(gagHitsCog(oneLiner('throw', 1), 3, 4, isDead), true);
});

test('picking the last Cog for Croissant picks it and its left neighbour', () => {
  assert.equal(getPickedTarget(oneLiner('throw'), 3, 4), 2);
  assert.equal(getPickedTarget(oneLiner('throw'), 2, 4), 2);
  assert.equal(getPickedTarget(oneLiner('throw'), 2, 4, (cogIdx) => cogIdx === 1 || cogIdx === 3), 0);
  assert.equal(getPickedTarget(oneLiner('throw'), 3, 4, (cogIdx) => cogIdx !== 3), 3);
  assert.equal(getPickedTarget(oneLiner('squirt'), 3, 4), 3);
});

test('Giant Flower splashes the nearest Cogs still in battle', () => {
  assert.deepEqual(getGagHits(oneLiner('squirt', 1), 4, 40, (cogIdx) => cogIdx === 0 || cogIdx === 2), [
    { cogIdx: 1, damage: 40 }, { cogIdx: 3, damage: 20 },
  ]);
});

test('Giant Flower and Elephant-in-a-Safe splash smaller damage', () => {
  assert.deepEqual(getGagHits(oneLiner('squirt', 0), 4, 40), [{ cogIdx: 0, damage: 40 }, { cogIdx: 1, damage: 20 }]);
  assert.deepEqual(getGagHits(oneLiner('drop', 1), 3, 70), [
    { cogIdx: 0, damage: 21 }, { cogIdx: 1, damage: 70 }, { cogIdx: 2, damage: 21 },
  ]);
});

test('Conch Shell gives Sound in its turn and later tracks 20% Toon Damage Up', () => {
  const result = calculateGagDamage([damageGag('sound', 21, 'oneliner'), damageGag('sound', 50), damageGag('throw', 40)], false);
  assert.deepEqual(result.effects, [
    { trackId: 'sound', label: 'Damage Up', amount: 15 },
    { trackId: 'throw', label: 'Damage Up', amount: 8 },
  ]);
  assert.equal(result.total, 71 + 15 + 15 + 40 + 8);
});

test('Pocket Watch lures for knockback and adds 25% Defense Down', () => {
  const result = calculateGagDamage([damageGag('lure', 95, 'oneliner'), damageGag('throw', 45, 'oneliner')], false);
  assert.equal(result.knockback, 23);
  assert.deepEqual(result.effects, [{ trackId: 'throw', label: 'Defense Down', amount: 12 }]);
  assert.equal(result.total, 80);
});

test('Portable Hole needs a Lure, then gives later tracks 50% Defense Down', () => {
  const hole = damageGag('trap', 100, 'oneliner');
  assert.equal(calculateGagDamage([hole, damageGag('lure', 60), damageGag('drop', 70)], false).total, 100 + 70 + 35);
  assert.equal(calculateGagDamage([hole, damageGag('drop', 70)], false).total, 70);
});

test('a one-liner only sets the track accuracy roll when it is more accurate', () => {
  const sel = (trackId, gagIndex, variant = 'base') => ({ trackId, gagIndex, variant });
  const conch = sel('sound', ONE_LINER_GAG_INDEX, 'oneliner');
  assert.equal(calculateGagAccuracy([conch, sel('sound', 3)], false, 1).breakdown[0].baseAccuracy, 95);
  const watch = sel('lure', ONE_LINER_GAG_INDEX, 'oneliner');
  assert.equal(calculateGagAccuracy([watch, sel('lure', 0)], false, 1).breakdown[0].baseAccuracy, 95);
  const rounds = calculateRoundAccuracy([oneLiner('sound', 'all'), { trackId: 'sound', gagIndex: 3, variant: 'base', target: 'all' }], [cog()]);
  assert.equal(rounds.perCog[0].entries[0].baseAccuracy, 95);
});

test('one-liner accuracy uses its card accuracy', () => {
  const sel = (trackId) => ({ trackId, gagIndex: ONE_LINER_GAG_INDEX, variant: 'oneliner' });
  assert.equal(calculateGagAccuracy([sel('drop')], false, 1).breakdown[0].baseAccuracy, 50);
  assert.equal(calculateGagAccuracy([sel('lure')], false, 1).breakdown[0].baseAccuracy, 95);
});

test('Croissant rolls once against its target, not once per Cog it hits', () => {
  const result = calculateRoundAccuracy([oneLiner('throw', 0)], [cog(), cog()]);
  assert.equal(result.perCog.length, 2);
  // 75 base + 60 track EXP - 65 evasion.
  assert.equal(result.total, 70);
});

test('one-liners survive facility links', () => {
  const rounds = [[oneLiner('drop', 2), oneLiner('sound', 'all'), null, null]];
  const { gagCodes, targetCodes } = encodeCogRoundsToSearch(rounds);
  assert.deepEqual(decodeCogRoundsFromSearch(gagCodes, targetCodes, 4), rounds);
});

test('test overrides change live one-liner stats and reset to the card stats', () => {
  applyOneLinerOverrides({ drop: { splashDamage: 30, bogus: 5 }, trap: { defenseDown: 0.75 } });
  assert.deepEqual(getGagHits(oneLiner('drop', 0), 2, 70), [{ cogIdx: 0, damage: 70 }, { cogIdx: 1, damage: 30 }]);
  assert.equal(ONE_LINERS.drop.bogus, undefined);
  assert.equal(getOneLinerTooltip(ONE_LINERS.trap).description, '75% Defense Down for 1 round');
  assert.equal(getOneLinerTooltip(ONE_LINERS.trap).accuracy, 100);
  const hole = damageGag('trap', ONE_LINERS.trap.damage, 'oneliner');
  assert.equal(calculateGagDamage([hole, damageGag('lure', 60), damageGag('drop', 40)], false).total, 100 + 40 + 30);
  applyOneLinerOverrides({});
  assert.equal(ONE_LINERS.drop.splashDamage, 21);
  assert.equal(ONE_LINERS.trap.defenseDown, 0.5);
});

test('tooltips show the overridden accuracy', () => {
  assert.equal(getOneLinerTooltip(ONE_LINERS.throw).accuracy, 75);
  applyOneLinerOverrides({ throw: { accuracy: 60 } });
  assert.equal(getOneLinerTooltip(ONE_LINERS.throw).accuracy, 60);
  applyOneLinerOverrides({});
});

test('share links only decode real one-liners from the one-liner code range', () => {
  // Track 0-5 with variant 3 and gag 7 are the six one-liners; any other code
  // in that variant range was never produced and stays empty.
  assert.equal(decodeCogRoundsFromSearch('20', '1', 1)[0][0].trackId, 'trap');
  assert.equal(decodeCogRoundsFromSearch('1a', '1', 1)[0][0], null); // trap, slot 1
  assert.equal(decodeCogRoundsFromSearch('fa', '5', 1)[0][0], null); // Toons Hit
});
