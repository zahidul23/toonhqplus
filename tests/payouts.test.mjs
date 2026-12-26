import test from 'node:test';
import assert from 'node:assert/strict';
import { chanceOf, FACILITY_PAYOUTS } from '../entrypoints/lib/groupCards/payouts.ts';
import { averageText, chanceLabel, payoutRun, renderPayoutTip, runsInTitle } from '../entrypoints/lib/groupCards/payoutChart.ts';
import { BOSSES, FACILITIES, FIELD_OFFICE } from '../entrypoints/sidebar.content/infoPages/data.ts';

test('payout chances are close to ToonCalc', () => {
  // The chance of at least this much from its Facility Maps.
  assert.ok(Math.abs(chanceOf(FACILITY_PAYOUTS.coin[0], 750) - 0.623) < 0.02);
  assert.equal(chanceOf([1400, null], 1400), 1);
  assert.equal(chanceOf([1400, null], 1401), 0);
  assert.equal(chanceOf([1400, null], 2800, 2), 1);
});

test('rewards outside the cards use the same averages', () => {
  const read = title => { const runs = runsInTitle(title); return runs.length ? `${averageText(runs)} ${runs.length}` : ''; };
  assert.equal(read('Long Steel Factory'), '~1,627 1');
  assert.equal(read('Scrap Factory'), '~353–635 2');
  assert.equal(read('Factory'), '~353–1,627 4');
  assert.equal(read('Minimal Coin Mint'), '~660 1');
  assert.equal(read('Mint'), '~756–1,739 2');
  assert.equal(read('Senior DA Office'), '~1,972 1');
  assert.equal(read('Cog Golf - First Fairway'), '~933 1');
  assert.equal(read('VP'), '');
  // From the short route up to the long one, a battle at a time.
  assert.deepEqual([0, 1, 5, 6].map(battles => payoutRun('steel', battles)).map(run => `${run.name} ${run.payout[0]}`),
    ['Short Steel Factory 871', 'Short Steel Factory, +1 Battle 997', 'Short Steel Factory, +5 Battles 1501', 'Long Steel Factory 1627']);
  assert.deepEqual([0.0001, 0.0312, 0.623, 0.995, 0.9999].map(chanceLabel), ['under 0.1%', '3.1%', '62%', '99.5%', 'over 99.9%']);
  // One run has a graph, several are compared in a table.
  const one = renderPayoutTip(runsInTitle('Long Scrap Factory')), several = renderPayoutTip(runsInTitle('Factory'));
  assert.match(one, /~635<\/b> Merits per run<\/p><div class="thqp-payout".*<svg/);
  assert.doesNotMatch(several, /<svg/);
  assert.equal(several.match(/scope="row"/g).length, 4);
  assert.match(several, /Long Scrap Factory<\/th><td><b>~635<\/b><\/td><td>621–649</);
});

test('info page tables have a value for every column', () => {
  for (const { types, attacks } of FACILITIES) {
    assert.ok(types.every(({ id }) => id in FACILITY_PAYOUTS));
    assert.ok(attacks.every(({ damage }) => damage.length === types.length));
  }
  for (const { tiers } of BOSSES) assert.ok(!tiers || tiers.rows.every(({ values }) => values.length === tiers.columns.length));
  assert.ok(FIELD_OFFICE.sections.every(({ rows }) => rows.every(({ values }) => values.length === 4)));
});
