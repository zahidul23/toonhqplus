import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GROUP_CARD_SETTINGS, GROUP_CARD_STYLES, normalizeGroupCardSettings } from '../entrypoints/lib/groupCards/settings.ts';
import { describeGroup, facilityReward, promotionProgress } from '../entrypoints/lib/groupCards/model.ts';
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
  assert.deepEqual(normalizeGroupCardSettings({ style: 'removed', colors: 'pink', district: 'no', tight: 900 }),
    { ...DEFAULT_GROUP_CARD_SETTINGS, tight: 100 });
  const saved = { style: 'drawer', colors: 'auto', district: false, tight: 0 };
  assert.deepEqual(normalizeGroupCardSettings(saved), saved);
  assert.equal(new Set(GROUP_CARD_STYLES.map(({ id }) => id)).size, GROUP_CARD_STYLES.length);
});

test('facility rewards cover whatever the group leaves out', () => {
  const reward = (type, ...options) => { const { title, least, most } = facilityReward(type, id => options.includes(id)); return [title, least, most]; };
  assert.deepEqual(reward(2, 12, 10), ['Scrap Factory', 350, 356]);
  assert.deepEqual(reward(2, 13, 11), ['Steel Factory', 1525, 1630]);
  assert.deepEqual(reward(2, 13), ['Steel Factory', 867, 1630]);
  assert.deepEqual(reward(2, 10), ['Factory', 350, 950]);
  assert.deepEqual(reward(2, 11), ['Factory', 596, 1630]);
  assert.deepEqual(reward(2), ['Factory', 350, 1630]);
  assert.deepEqual(reward(4), ['Mint', 702, 1850]);
  assert.deepEqual(reward(6, 26), ['Senior DA Office', 1854, 2082]);
  assert.deepEqual(reward(8, 27), ['First Fairway', 882, 975]);
});

test('promotion progress says whether a run is enough', () => {
  const run = { title: '', least: 800, most: 1000, note: '' };
  const state = (current, reward = run, target = 2000) => promotionProgress('Flippy', 'sell', { maxed: false, current, target }, reward)?.state;
  assert.equal(state(500), 'no');
  assert.equal(state(1100), 'maybe');
  assert.equal(state(1200), 'yes');
  assert.equal(state(2000), 'full');
  assert.equal(state(2000, null), 'yes');
  assert.equal(state(1999, null), 'no');
  assert.equal(state(0, run, 0), undefined);
  assert.equal(promotionProgress('Flippy', 'sell', { maxed: true, current: 0, target: 0 }, run).state, 'maxed');
  const near = promotionProgress('Flippy', 'sell', { maxed: false, current: 1900, target: 2000 }, run);
  assert.equal(near.have + near.high, 100);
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

test('player text is escaped', () => {
  assert.equal(esc(`<img src="x" onerror='a&b'>`), '&lt;img src=&quot;x&quot; onerror=&#39;a&amp;b&#39;&gt;');
  assert.equal(esc(null), '');
});
