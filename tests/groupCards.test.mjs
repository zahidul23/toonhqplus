import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GROUP_CARD_SETTINGS, GROUP_CARD_STYLES, normalizeGroupCardSettings } from '../entrypoints/lib/groupCards/settings.ts';
import { departmentRuns, describeGroup, facilityReward, pluralCog, promotionProgress, runsNeeded } from '../entrypoints/lib/groupCards/model.ts';
import { chanceOf, FACILITY_PAYOUTS } from '../entrypoints/lib/groupCards/payouts.ts';
import { amount, pointsLeft, promotionTip, runsLeft, runsText } from '../entrypoints/lib/groupCards/styles/drawerTip.ts';
import { averageText, chanceLabel, payoutRun, renderPayoutTip, runsInTitle } from '../entrypoints/lib/groupCards/payoutChart.ts';
import { esc } from '../entrypoints/lib/groupCards/html.ts';

const data = (extra = {}) => ({ progress: null, toony: new Set(), stinky: new Set(), ...extra });
function makeStore({ mine = null, userGroupId = null, invasions = {}, info = null } = {}) {
  return {
    state: {
      invasions: { activeInvasions: Object.keys(invasions).map(Number), invasions },
      core: {
        cogs: { 1: { name: 'Big Wig', type: 'Lawbot', image: 'bigwig.png' } },
        locations: { 5: { name: 'Oak Street', hood: 7 } },
        districts: { 3: { name: 'Gulp Gulch', speedchat_only: true } },
      },
    },
    getters: { userGroupId, userMembershipInGroup: () => mine, groupImage: () => 'square/x.png', groupType: () => info, groupDisplayName: () => 'Fallback' },
  };
}
const group = (extra = {}) => ({ id: 9, type: 2, options: [13, 10], members: [], max_players: 4, district: 3, location: 5, ...extra });
const member = (id, extra = {}) => ({ toon: { id, name: `Toon ${id}`, laff: 100 }, num_players: 1, ...extra });

test('group cards default to ToonHQ and repair saved settings', () => {
  assert.equal(DEFAULT_GROUP_CARD_SETTINGS.style, 'toonhq');
  assert.deepEqual(normalizeGroupCardSettings(undefined), DEFAULT_GROUP_CARD_SETTINGS);
  assert.deepEqual(normalizeGroupCardSettings({ style: 'removed', colors: 'pink', rewards: 'pie', district: 'no', hideSetPlaces: 1, tight: 900 }),
    { ...DEFAULT_GROUP_CARD_SETTINGS, tight: 100 });
  const saved = { style: 'drawer', colors: 'auto', rewards: 'ring', district: false, hideSetPlaces: true, tight: 0 };
  assert.deepEqual(normalizeGroupCardSettings(saved), saved);
  assert.equal(normalizeGroupCardSettings({ rewards: 'off' }).rewards, 'off');
  assert.equal(normalizeGroupCardSettings({ rewards: 'side' }).rewards, 'runs');
  assert.equal(new Set(GROUP_CARD_STYLES.map(({ id }) => id)).size, GROUP_CARD_STYLES.length);
});

test('facility rewards cover whatever the group leaves out', () => {
  const reward = (type, ...options) => { const { title, least, most } = facilityReward(type, id => options.includes(id)); return [title, least, most]; };
  assert.deepEqual(reward(2, 12, 10), ['Scrap Factory', 345, 361]);
  assert.deepEqual(reward(2, 13, 11), ['Steel Factory', 1608, 1646]);
  assert.deepEqual(reward(2, 13), ['Steel Factory', 861, 1646]);
  assert.deepEqual(reward(2, 10), ['Factory', 345, 881]);
  assert.deepEqual(reward(2, 11), ['Factory', 621, 1646]);
  assert.deepEqual(reward(2), ['Factory', 345, 1646]);
  assert.deepEqual(reward(4, 18), ['Coin Mint', 692, 820]);
  assert.deepEqual(reward(4, 18, 148), ['Coin Mint', 601, 719]);
  assert.deepEqual(reward(4), ['Mint', 692, 1847]);
  assert.deepEqual(reward(6, 26), ['Senior DA Office', 1854, 2090]);
  assert.deepEqual(reward(8, 27), ['First Fairway', 863, 1003]);
});

test('payout chances are close to ToonCalc', () => {
  // The chance of at least this much from its Facility Maps.
  assert.ok(Math.abs(chanceOf(FACILITY_PAYOUTS.coin[0], 750) - 0.623) < 0.02);
  assert.equal(chanceOf([1400, null], 1400), 1);
  assert.equal(chanceOf([1400, null], 1401), 0);
  assert.equal(chanceOf([1400, null], 2800, 2), 1);
});

test('promotion progress says whether a run is enough', () => {
  const run = { title: '', least: 800, most: 1000, note: '', payouts: [[900, 30]] };
  const progress = (current, reward = run, target = 2000) => promotionProgress('Flippy', 'sell', { maxed: false, current, target }, reward);
  assert.equal(progress(500).state, 'no');
  assert.equal(progress(1100).state, 'maybe');
  assert.deepEqual(progress(1100).chance.map(chance => chance.toFixed(2)), ['0.53', '0.53']);
  assert.match(progress(1100).title, /needs 900 merits\. This run usually gives 800 to 1,000\. There’s a 53% chance that’s enough\.$/);
  assert.equal(progress(1200).state, 'yes');
  assert.equal(progress(2000).state, 'full');
  assert.equal(progress(2000, null).state, 'yes');
  assert.equal(progress(1999, null).state, 'no');
  assert.equal(progress(0, run, 0), null);
  assert.equal(promotionProgress('Flippy', 'sell', { maxed: true, current: 0, target: 0 }, run).state, 'maxed');
  const near = progress(1900);
  assert.equal(near.have + near.high, 100);
  assert.deepEqual([near.need, near.least, near.most], [100, 800, 1000]);
});

test('cards show the average run', () => {
  const card = (text, options, current) => {
    const progress = { name: 'Flippy', suits: { cash: { maxed: false, current, target: 8900 } } };
    return text(describeGroup(makeStore(), group({ type: 4, options }), null, data({ progress })).promotion);
  };
  assert.equal(card(amount, [18], 8150), '~756');
  assert.equal(card(amount, [20], 0), '~1,739');
  assert.equal(card(amount, [], 0), '756+');
  assert.equal(card(runsLeft, [18], 8150), '~1 run');
  assert.equal(card(runsLeft, [18], 8110), '~2 runs');
  assert.equal(card(runsLeft, [20], 3000), '4 runs');
  assert.equal(card(runsLeft, [], 0), '5+ runs');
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
  assert.equal(renderPayoutTip(runsInTitle('Factory')).match(/<svg/g).length, 4);
});

test('field office merits are shown as estimates', () => {
  const office = current => {
    const progress = { name: 'Flippy', suits: { sell: { maxed: false, current, target: 8900 } } };
    const model = describeGroup(makeStore(), group({ type: 49, options: [] }), null, data({ progress }));
    const tip = promotionTip(model, { config: { assets: '/' }, colors: 'white' }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const here = /is-here"><span>(.*?)</.exec(promotionTip(model, { config: { assets: '/' }, colors: 'white' }))[1];
    return { here, p: model.promotion, card: [runsLeft, amount, pointsLeft].map(text => text(model.promotion)).join(' '), tip };
  };
  const far = office(1000);
  assert.equal(far.here, '4 Star Field Office');
  assert.equal(far.card, '~4 runs ~2,600 7,900 left');
  assert.match(far.tip, /~4 runs to promotion .* This run ~2,600 Left after this run ~5,300 .* 4 Star Field Office ~2,600 ~4 /);
  assert.match(far.p.title, /This run usually gives about 2,600\.$/);
  // Never promises that a run is enough, however little is left.
  const near = office(8800);
  assert.equal(near.card, '~1 run ~2,600 100 left');
  assert.match(near.tip, /~1 run to promotion .* Left after this run Probably none /);
});

test('the promotion tooltip explains the run and compares the others', () => {
  const tip = (suit, extra = {}) => {
    const progress = { name: 'Flippy <3', suits: { sell: { maxed: false, target: 8900, name: 'Mr. Hollywood', level: 28, ...suit }, cash: { maxed: false, current: 8150, target: 8900 } } };
    const html = promotionTip(describeGroup(makeStore(), group({ options: [13, 11], ...extra }), null, data({ progress })), { config: { assets: '/' }, colors: 'white' });
    return { html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() };
  };
  const far = tip({ current: 3000 });
  assert.match(far.text, /^4 runs to promotion Mr\. Hollywood, Level 28 Flippy &lt;3 1 2 3 4 5,900 merits left 3,000 \/ 8,900 99% of runs give \+1,608–1,646 Left after this run 4,254–4,292 1,608 0.5% get less 1,627 average 1,646 0.5% get more Run Usually gives Runs /);
  assert.match(far.text, /Long Steel Factory 1,608–1,646 4 1 Star Field Office ~1,400 ~5 Short Steel Factory 861–881 7 /);
  assert.equal(far.html.match(/is-here/g).length, 1);
  assert.ok(far.html.includes('<svg'));
  // A vague group lights up every factory it could be, but no field office, and has no chart.
  assert.equal(tip({ current: 3000 }, { options: [] }).html.includes('<svg'), false);
  assert.equal(tip({ current: 3000 }, { options: [] }).html.match(/is-here/g).length, 4);
  // When this run might be the last one, the chart marks what is needed.
  const near = tip({}, { type: 4, options: [18] });
  assert.match(near.text, /^1–2 runs to promotion Cashbot Flippy &lt;3 .* 99% of runs give \+692–820 Chance it’s enough 63% .* 750 needed /);
  assert.ok(near.html.includes('thqp-payout-line'));
  assert.match(tip({ current: 7500 }).text, /^Last run! .* Left after this run None /);
  assert.match(tip({ current: 8900 }).text, /^Ready for promotion .* Beat the VP to be promoted\.$/);
  assert.deepEqual(['1', '1–2', '4+'], [[1, 1], [1, 2], [4, 15]].map(([fewest, most]) => runsText({ fewest, most })));
  assert.deepEqual(runsNeeded(5000, [FACILITY_PAYOUTS.scrap[1], FACILITY_PAYOUTS.steel[0]]), { fewest: 4, most: 15 });
  assert.deepEqual(departmentRuns('cash').map(run => run.title), ['Bullion Mint', 'Coin Mint']);
});

test('seats count guests, skip toons that left and mark saved toons', () => {
  const members = [member(1, { owner: true, num_players: 2 }), member(2, { left: true }), member(3)];
  const model = describeGroup(makeStore(), group({ members }), null, data({ toony: new Set(['1']), stinky: new Set(['3']) }));
  assert.equal(model.title, 'Steel Factory');
  assert.deepEqual(model.seats.map(seat => [seat.guest, seat.mark]), [[false, 'toony'], [true, ''], [false, 'stinky']]);
  assert.deepEqual([model.open, model.full, model.leader, model.toony, model.stinky], [1, false, 0, 1, 1]);
  assert.equal(model.speedChatOnly, true);
  assert.equal(model.place, 'Sellbot HQ');
  assert.equal(describeGroup(makeStore(), group({ members, max_players: 3 }), null, data()).full, true);
  assert.equal(describeGroup(makeStore(), group({ members, max_players: null }), null, data()).full, false);
});

test('joining is only offered when ToonHQ would allow it', () => {
  const mine = member(1, { owner: true });
  assert.equal(describeGroup(makeStore({ userGroupId: 4 }), group(), null, data()).elsewhere, true);
  const own = describeGroup(makeStore({ userGroupId: 9, mine }), group({ members: [mine] }), null, data());
  assert.deepEqual([own.elsewhere, own.member, own.owner, own.seats[0].you], [false, true, true, true]);
});

test('invading Cogs are plural', () => {
  const plurals = { 'Big Wig': 'Big Wigs', Yesman: 'Yesmen', Flunky: 'Flunkies', 'Money Bags': 'Money Bags', 'Mover & Shaker': 'Movers & Shakers',
    'Two-Face': 'Two-Faces', 'Short Change': 'Short Changes', 'The Big Cheese': 'The Big Cheeses', 'Mr. Hollywood': 'Mr. Hollywoods',
    'Version 2.0 Yesman': 'Version 2.0 Yesmen', 'Flunky (Skelecog)': 'Flunkies (Skelecogs)', 'Big Fish': 'Big Fish' };
  assert.deepEqual(Object.keys(plurals).map(pluralCog), Object.values(plurals));
});

test('buildings show their street, playground and invasion', () => {
  const invasions = { 7: { id: 7, district: 3, cog: 1, total: 100, defeated: 0, defeat_rate: 1, time_remaining: 600, as_of: Date.now() / 1000 } };
  const model = describeGroup(makeStore({ invasions }), group({ type: 1, options: [7, 5] }), null, data());
  assert.deepEqual([model.title, model.dept, model.place, model.playground.id], ['5 Story Cashbot', 'cash', 'Oak Street', 'dg']);
  assert.equal(model.sentenceName, 'the 5 Story Cashbot Building on Oak Street');
  const building = (...options) => describeGroup(makeStore(), group({ type: 1, options }), null, data());
  assert.equal(building(5).title, '5 Story Building');
  assert.equal(building(5).sentenceName, 'the 5 Story Building on Oak Street');
  assert.equal(building(7).title, 'Cashbot Building');
  assert.equal(building(7).sentenceName, 'the Cashbot Building on Oak Street');
  assert.equal(building().title, 'Building');
  const office = describeGroup(makeStore(), group({ type: 49, options: [] }), null, data());
  assert.deepEqual([office.title, office.place, office.playground.id], ['4 Star Field Office', 'Oak Street', 'dg']);
  assert.equal(describeGroup(makeStore(), group({ type: 46, options: [125] }), null, data()).title, '1 Star Field Office');
  assert.deepEqual([model.invasion.name, model.invasion.dept, model.invasion.minutes], ['Big Wig', 'law', 10]);
  assert.equal(describeGroup(makeStore({ invasions }), group(), null, data()).invasion, null);
});

test('other activities use their own name and tags', () => {
  const info = { name: 'Doodle Training', options: [{ values: [{ id: 50, name: 'For JUMP' }, { id: 51, name: 'Speak' }] }] };
  const model = describeGroup(makeStore({ info }), group({ type: 14, options: [50] }), null, data());
  assert.deepEqual([model.kind, model.dept, model.tags, model.place], ['other', null, ['Jump'], 'Oak Street']);
});

test('only groups that are always in one place have a set location', () => {
  const isSet = (type, info, location = 5) => describeGroup(makeStore({ info }), group({ type, location, options: [] }), null, data()).placeIsSet;
  assert.equal(isSet(2, null), true);
  assert.equal(isSet(3, null), true);
  assert.equal(isSet(1, { name: 'Building', implied_location: null }), false);
  assert.equal(isSet(13, { name: 'Kart Racing', implied_location: 5 }), true);
  assert.equal(isSet(13, { name: 'Kart Racing', implied_location: 6 }), false);
  assert.equal(isSet(17, { name: 'Doodle Training' }), false);
});

test('player text is escaped', () => {
  assert.equal(esc(`<img src="x" onerror='a&b'>`), '&lt;img src=&quot;x&quot; onerror=&#39;a&amp;b&#39;&gt;');
  assert.equal(esc(null), '');
});
