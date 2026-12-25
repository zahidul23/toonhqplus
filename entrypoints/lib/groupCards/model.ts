// Turns ToonHQ's group data into a GroupCardModel. Numbers match the Shticker
// Book's facility and field office pages.
import { TOONHQ_ASSETS } from './html.ts';
import type { Department, GroupCardModel, GroupSeat, PromotionProgress, SavedMark } from './types.ts';

export interface SuitProgress { maxed: boolean; current: number; target: number }
/** What the extension passes in: promotion progress and saved toons. */
export interface GroupCardData {
  progress: { name: string; suits: Partial<Record<Department, SuitProgress>> } | null;
  toony: Set<string>;
  stinky: Set<string>;
}

const DEPARTMENTS: Record<Department, { bot: string; points: string }> = {
  sell: { bot: 'Sellbot', points: 'merits' },
  cash: { bot: 'Cashbot', points: 'cogbucks' },
  law: { bot: 'Lawbot', points: 'jury notices' },
  boss: { bot: 'Bossbot', points: 'stock options' },
};
export const DEPARTMENT_BY_BOT: Record<string, Department> = { Sellbot: 'sell', Cashbot: 'cash', Lawbot: 'law', Bossbot: 'boss' };
export const departmentName = (dept: Department) => DEPARTMENTS[dept].bot;

// ToonHQ's group type and option ids.
const BUILDING_DEPARTMENTS: [number, Department][] = [[6, 'sell'], [7, 'cash'], [8, 'law'], [9, 'boss']];
const FACILITIES: Record<number, Department> = { 2: 'sell', 4: 'cash', 6: 'law', 8: 'boss' };
const BOSSES: Record<number, [string, Department]> = { 3: ['VP', 'sell'], 5: ['CFO', 'cash'], 7: ['CJ', 'law'], 9: ['CEO', 'boss'] };
const FIELD_OFFICE_MERITS = [0, 1400, 1800, 2200, 2600];
const TAGS: Record<number, string> = {
  144: 'Training', 145: 'Fast', 10: 'Short', 11: 'Long', 157: 'Training', 14: 'Sound', 15: 'Soundless',
  16: 'No shopping', 17: 'SOS shopping', 161: 'Low star SOS', 148: 'Minimal', 149: 'Full run', 150: 'Training',
  21: 'Sound', 22: 'Soundless', 151: 'Minimal', 152: 'Full run', 153: 'Training', 154: 'Minimal',
  155: 'Full run', 156: 'Training', 162: 'Efficient', 163: 'Casual', 164: 'Remoteless', 165: 'Remoteful',
  166: 'Efficient', 167: 'Casual', 168: 'Remoteless', 169: 'Remoteful',
};
const PLAYGROUNDS: Record<number, { id: string; name: string }> = {
  28: { id: 'ttc', name: 'Toontown Central' }, 8: { id: 'dd', name: 'Donald’s Dock' }, 7: { id: 'dg', name: 'Daisy Gardens' },
  17: { id: 'mm', name: 'Minnie’s Melodyland' }, 27: { id: 'tb', name: 'The Brrrgh' }, 9: { id: 'ddl', name: 'Donald’s Dreamland' },
  6: { id: 'aa', name: 'Chip ’n Dale’s Acorn Acres' }, 11: { id: 'gs', name: 'Goofy Speedway' },
};

export interface RunReward { title: string; least: number; most: number; note: string }

/** What a facility gives. A range, because the Cogs' levels are random. */
export function facilityReward(type: number, has: (option: number) => boolean): RunReward {
  const run = (title: string, least: number, most: number, note = ''): RunReward => ({ title, least, most, note });
  if (type === 2) {
    const short = has(10), long = has(11);
    const factory = (title: string, shortRun: [number, number], longRun: [number, number]) =>
      run(title, long && !short ? longRun[0] : shortRun[0], short ? shortRun[1] : longRun[1],
        short || long ? '' : 'Short or long isn’t set, so this covers both.');
    if (has(12)) return factory('Scrap Factory', [350, 356], [596, 638]);
    if (has(13)) return factory('Steel Factory', [867, 950], [1525, 1630]);
    return { ...factory('Factory', [350, 950], [596, 1630]), note: 'Scrap or steel isn’t set, so this covers both.' };
  }
  if (type === 4) {
    if (has(18)) return run('Coin Mint', 702, 807);
    if (has(20)) return run('Bullion Mint', 1626, 1850);
    return run('Mint', 702, 1850, 'The mint isn’t set, so this covers both.');
  }
  if (type === 6) {
    if (has(23)) return run('Junior DA Office', 781, 889);
    if (has(26)) return run('Senior DA Office', 1854, 2082);
    return run('DA Office', 781, 2082, 'The wing isn’t set, so this covers both.');
  }
  if (has(27)) return run('First Fairway', 882, 975);
  if (has(29)) return run('Final Fringe', 2097, 2305);
  return run('Cog Golf', 882, 2305, 'The course isn’t set, so this covers both.');
}

const num = (value: number) => Math.round(value).toLocaleString('en-US');

/** How far a run gets a promotion. Pass null for a boss, which promotes instead of giving merits. */
export function promotionProgress(toon: string, dept: Department, suit: SuitProgress, reward: RunReward | null): PromotionProgress | null {
  const none = { have: 100, low: 0, high: 0 };
  if (suit.maxed) return { ...none, state: 'maxed', title: '' };
  if (!(suit.target > 0)) return null;
  const { points } = DEPARTMENTS[dept];
  const need = Math.max(0, suit.target - suit.current);
  const have = Math.min(100, suit.current / suit.target * 100);
  if (!reward) {
    return need === 0
      ? { ...none, state: 'yes', title: `${toon} has enough ${points} to be promoted.` }
      : { ...none, have, state: 'no', title: `${toon} still needs ${num(need)} ${points} before this boss can promote them.` };
  }
  if (need === 0) return { ...none, state: 'full', title: `${toon} has enough ${points}. Beat the boss to be promoted.` };
  const room = 100 - have;
  const amount = reward.least === reward.most ? num(reward.least) : `${num(reward.least)} to ${num(reward.most)}`;
  return {
    state: reward.least >= need ? 'yes' : reward.most >= need ? 'maybe' : 'no',
    have,
    low: Math.min(room, reward.least / suit.target * 100),
    high: Math.min(room, reward.most / suit.target * 100),
    title: `${toon} needs ${num(need)} ${points}. This run gives ${amount}.${reward.note ? ` ${reward.note}` : ''}`,
  };
}

function invasionIn(store: any, districtId: number): GroupCardModel['invasion'] {
  const { activeInvasions, invasions } = store.state.invasions;
  const invasion = (activeInvasions || []).map((id: number) => invasions[id]).find((inv: any) => inv?.district === districtId);
  const cog = invasion && store.state.core.cogs[invasion.cog];
  const dept = cog && DEPARTMENT_BY_BOT[cog.type];
  if (!dept) return null;
  const total = invasion.time_remaining ?? (invasion.total - invasion.defeated) / Number(invasion.defeat_rate);
  const left = total - (Date.now() / 1000 - invasion.as_of);
  return {
    name: cog.name.replace(/[\u0000-\u001f]/g, '').replace('Version 2.0 ', 'v2.0 ').replace(' (Skelecog)', ' Skelecog'),
    dept,
    image: `${TOONHQ_ASSETS}cogs/${cog.image}`,
    minutes: Number.isFinite(left) && left > 60 ? Math.round(left / 60) : null,
  };
}

/** `native` is ToonHQ's own card, where the rest of ToonHQ+ has already written what it knows. */
export function describeGroup(store: any, group: any, native: Element | null, data: GroupCardData): GroupCardModel {
  const { state, getters } = store;
  const { core } = state;
  const type = Number(group.type);
  const options = Object.values(group.options || {}).map(Number);
  const has = (id: number) => options.includes(id);

  let kind: GroupCardModel['kind'] = 'other';
  let dept: Department | null = null;
  let title = '';
  let tags = options.map(id => TAGS[id]).filter(Boolean);
  let floors = 0, stars = 0;
  let reward: RunReward | null = null;

  if (type === 1) {
    kind = 'building';
    dept = BUILDING_DEPARTMENTS.find(([id]) => has(id))?.[1] ?? null;
    floors = [1, 2, 3, 4, 5].find(has) ?? 0;
    // "5 Story Sellbot" is clear enough. With either half missing, say that it's a building.
    title = [floors && `${floors} Story`, dept && departmentName(dept), !(floors && dept) && 'Building'].filter(Boolean).join(' ');
  } else if (FACILITIES[type]) {
    kind = 'facility';
    dept = FACILITIES[type];
    reward = facilityReward(type, has);
    title = reward.title;
  } else if (BOSSES[type]) {
    kind = 'boss';
    [title, dept] = BOSSES[type];
  } else if (type === 46 || type === 49) {
    kind = 'office';
    dept = 'sell';
    stars = type === 49 ? 4 : has(125) ? 1 : has(126) ? 2 : has(127) ? 3 : 0;
    title = stars ? `${stars} Star Field Office` : 'Field Office';
    if (stars) reward = { title, least: FIELD_OFFICE_MERITS[stars], most: FIELD_OFFICE_MERITS[stars], note: '' };
  } else {
    // "Doodle Training" with a "Jump" tag, rather than "Jump Doodle Training".
    const info = getters.groupType?.(group);
    title = group.name || getters.groupDisplayName(group);
    if (info?.name) {
      title = type === 14 ? 'Golfing' : info.name;
      tags = (info.options || []).flatMap((option: any) => option.values).filter((value: any) => has(value.id)).map((value: any) => {
        const name = value.name.replace(/^For /i, '');
        return name[0].toUpperCase() + name.slice(1).toLowerCase();
      });
    }
  }

  const location = core.locations[group.location];
  const place = kind === 'facility' || kind === 'boss' ? `${departmentName(dept!)} HQ` : location?.name.replace(/ Playground$/, '') ?? '';
  const district = core.districts[group.district];

  const mine = getters.userMembershipInGroup?.(group) ?? null;
  const members = group.members.filter((member: any) => member && !member.left);
  const seats: GroupSeat[] = [];
  let leader = -1;
  for (const member of members) {
    const toon = member.toon || member;
    const id = String(toon.id);
    const mark: SavedMark = data.stinky.has(id) ? 'stinky' : data.toony.has(id) ? 'toony' : '';
    const you = !!mine && member === mine;
    const name = toon.name || 'Toon';
    if (member.owner && leader < 0) leader = seats.length;
    seats.push({ you, guest: false, name, photo: toon.photo, species: toon.species, color: toon.color, laff: toon.laff, mark });
    for (let i = 1; i < (member.num_players || 1); i++) seats.push({ you, guest: true, name, mark: '' });
  }
  const max: number | null = group.max_players || null;
  const open = max ? Math.max(0, max - seats.length) : 4;

  // ToonHQ+ matches saved toons in more ways than their id, so its own counts can be higher.
  const counts = native?.querySelector<HTMLElement>('.saved-toons-counts')?.dataset;
  const marked = (mark: 'toony' | 'stinky') => Math.max(seats.filter(seat => seat.mark === mark).length, Number(counts?.[mark]) || 0);
  const star = native?.querySelector<HTMLElement>('.group-star i');
  const bossTier = native?.querySelector('.toonhq-plus-boss-tier')?.textContent ?? '';
  const population = parseInt(native?.querySelector('.toonhq-plus-capacity')?.textContent ?? '', 10);
  const suit = dept && kind !== 'building' ? data.progress?.suits[dept] : null;
  const member = !!mine || !!native?.querySelector('.active-group');

  return {
    id: group.id, kind, dept, title, tags, floors, stars, place, seats, leader, max, open, member,
    sentenceName: kind === 'building' || kind === 'office' ? `the ${title}${kind === 'building' && floors && dept ? ' Building' : ''}${place ? ` on ${place}` : ''}` : title,
    image: `${TOONHQ_ASSETS}groups/square/${String(getters.groupImage(group)).replace(/^.*square\//, '')}`,
    playground: (location && PLAYGROUNDS[location.hood]) || null,
    // "Sellbot HQ", and the Sellbot Task Force Hideout inside it.
    placeDept: kind === 'facility' || kind === 'boss' ? dept : location?.type === 'coghq' ? DEPARTMENT_BY_BOT[location.name.split(' ')[0]] ?? null : null,
    district: district?.name || '',
    speedChatOnly: !!district?.speedchat_only,
    population: Number.isFinite(population) ? population : null,
    // An invasion only changes who is inside a building, so nothing else mentions it.
    invasion: kind === 'building' ? invasionIn(store, group.district) : null,
    bossReward: parseInt(bossTier, 10) ? { count: parseInt(bossTier, 10), kind: type === 7 ? 'lawyers' : 'fires' } : null,
    promotion: dept && suit && (reward || kind === 'boss') ? promotionProgress(data.progress!.name, dept, suit, reward) : null,
    full: open === 0,
    owner: !!mine?.owner,
    elsewhere: !member && getters.userGroupId != null,
    busy: '',
    justJoined: false,
    messages: group.num_messages || 0,
    synced: !!group.boarding,
    note: (group.note || '').trim(),
    toony: marked('toony'),
    stinky: marked('stinky'),
    star: star ? { className: star.className, color: star.style.color } : null,
  };
}
