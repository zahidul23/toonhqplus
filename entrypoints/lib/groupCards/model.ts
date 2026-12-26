// Turns ToonHQ's group data into a GroupCardModel. Field office merits match the
// Shticker Book's; what facilities pay is in payouts.ts.
import { TOONHQ_ASSETS } from './html.ts';
import { chanceOf, FACILITY_PAYOUTS, isEstimate, usualRange, type FacilityId, type Payout } from './payouts.ts';
import type { Department, GroupCardModel, GroupSeat, PromotionProgress, SavedMark } from './types.ts';

export interface SuitProgress { maxed: boolean; current: number; target: number; name?: string; level?: number }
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
/** Who promotes you. */
export const bossName = (dept: Department) => Object.values(BOSSES).find(boss => boss[1] === dept)![0];
/** Estimates, by stars. */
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

export interface RunReward {
  title: string;
  /** What 99 out of 100 runs give. */
  least: number;
  most: number;
  /** Why the range is wide, if the group leaves something out. */
  note: string;
  /** One for everything the group could be. */
  payouts: Payout[];
}

const runReward = (title: string, payouts: Payout[], note = ''): RunReward => ({
  title, note, payouts,
  least: Math.min(...payouts.map(payout => usualRange(payout)[0])),
  most: Math.max(...payouts.map(payout => usualRange(payout)[1])),
});

/** What a facility gives. Not one number, because the Cogs' levels are random. */
export function facilityReward(type: number, has: (option: number) => boolean): RunReward {
  if (type === 2) {
    const short = has(10), long = has(11);
    const routes = short === long ? [true, false] : [short];
    const kinds: FacilityId[] = has(12) ? ['scrap'] : has(13) ? ['steel'] : ['scrap', 'steel'];
    return runReward(kinds.length > 1 ? 'Factory' : kinds[0] === 'scrap' ? 'Scrap Factory' : 'Steel Factory',
      kinds.flatMap(id => routes.map(isShort => FACILITY_PAYOUTS[id][isShort ? 1 : 0])),
      kinds.length > 1 ? 'Scrap or steel isn’t set, so this covers both.' : routes.length > 1 ? 'Short or long isn’t set, so this covers both.' : '');
  }
  const [easy, hard, name, minimal, what] = ({
    4: [[18, 'coin', 'Coin Mint'], [20, 'bullion', 'Bullion Mint'], 'Mint', 148, 'mint'],
    6: [[23, 'junior', 'Junior DA Office'], [26, 'senior', 'Senior DA Office'], 'DA Office', 151, 'wing'],
    8: [[27, 'fairway', 'First Fairway'], [29, 'fringe', 'Final Fringe'], 'Cog Golf', 154, 'course'],
  } as Record<number, [[number, FacilityId, string], [number, FacilityId, string], string, number, string]>)[type];
  const set = has(easy[0]) ? easy : has(hard[0]) ? hard : null;
  return runReward(set ? set[2] : name, (set ? [set] : [easy, hard]).map(([, id]) => FACILITY_PAYOUTS[id][has(minimal) ? 1 : 0]),
    set ? '' : `The ${what} isn’t set, so this covers both.`);
}

const num = (value: number) => Math.round(value).toLocaleString('en-US');

/** How many runs it takes. Leaves out the luckiest and unluckiest 1 in 200. */
export function runsNeeded(need: number, payouts: Payout[]): { fewest: number; most: number } {
  if (need <= 0) return { fewest: 0, most: 0 };
  const runsFor = (payout: Payout, chance: number) => {
    let runs = 1;
    while (runs < 99 && chanceOf(payout, need, runs) < chance) runs++;
    return runs;
  };
  return { fewest: Math.min(...payouts.map(payout => runsFor(payout, 0.005))), most: Math.max(...payouts.map(payout => runsFor(payout, 0.995))) };
}

/** "62%", but never 0% or 100% for something that isn't certain. */
export const chanceText = (chance: number) => chance <= 0 ? '0%' : chance >= 1 ? '100%' : `${Math.max(1, Math.min(99, Math.round(chance * 100)))}%`;

const FACILITY_RUNS: Record<Department, [title: string, type: number, ...options: number[]][]> = {
  sell: [['Long Steel Factory', 2, 13, 11], ['Short Steel Factory', 2, 13, 10], ['Long Scrap Factory', 2, 12, 11], ['Short Scrap Factory', 2, 12, 10]],
  cash: [['Bullion Mint', 4, 20], ['Coin Mint', 4, 18]],
  law: [['Senior DA Office', 6, 26], ['Junior DA Office', 6, 23]],
  boss: [['Final Fringe', 8, 29], ['First Fairway', 8, 27]],
};

/** Everything that gives a department's points, best first. */
export function departmentRuns(dept: Department): (RunReward & { kind: GroupCardModel['kind'] })[] {
  const runs = FACILITY_RUNS[dept].map(([title, type, ...options]) =>
    ({ ...facilityReward(type, id => options.includes(id)), title, kind: 'facility' as const }));
  const offices = dept !== 'sell' ? [] : FIELD_OFFICE_MERITS.slice(1).map((merits, i) =>
    ({ ...runReward(`${i + 1} Star Field Office`, [[merits, null]]), kind: 'office' as const }));
  return [...runs, ...offices].sort((a, b) => b.most - a.most);
}

/** How far a run gets a promotion. Pass null for a boss, which promotes instead of giving merits. */
export function promotionProgress(toon: string, dept: Department, suit: SuitProgress, reward: RunReward | null): PromotionProgress | null {
  const { points } = DEPARTMENTS[dept];
  const none = {
    have: 100, low: 0, high: 0, need: 0, least: reward?.least ?? 0, most: reward?.most ?? 0, note: reward?.note ?? '',
    chance: [1, 1] as [number, number], runs: { fewest: 0, most: 0 }, payouts: reward?.payouts ?? [],
    current: suit.current, target: suit.target, points, toon,
    suit: [suit.name || departmentName(dept), suit.level && `Level ${suit.level}`].filter(Boolean).join(', '),
  };
  if (suit.maxed) return { ...none, state: 'maxed', title: '' };
  if (!(suit.target > 0)) return null;
  const need = Math.max(0, suit.target - suit.current);
  const have = Math.min(100, suit.current / suit.target * 100);
  if (!reward) {
    return need === 0
      ? { ...none, state: 'yes', title: `${toon} has enough ${points} to be promoted.` }
      : { ...none, have, need, state: 'no', title: `${toon} still needs ${num(need)} ${points} before this boss can promote them.` };
  }
  if (need === 0) return { ...none, state: 'full', title: `${toon} has enough ${points}. Beat the boss to be promoted.` };
  const room = 100 - have;
  const each = reward.payouts.map(payout => chanceOf(payout, need));
  const estimate = isEstimate(reward.payouts);
  // An estimate can't promise that a run is enough.
  const chance: [number, number] = [estimate ? 0 : Math.min(...each), Math.max(...each)];
  const state = chance[0] >= 0.995 ? 'yes' : chance[1] < 0.005 ? 'no' : 'maybe';
  const amount = estimate ? `about ${num(reward.least)}` : `${num(reward.least)} to ${num(reward.most)}`;
  const enough = state === 'yes' ? ' That’s enough.' : state === 'maybe' && chance[0] === chance[1] ? ` There’s a ${chanceText(chance[0])} chance that’s enough.` : '';
  return {
    ...none, state, have, need, chance,
    runs: runsNeeded(need, reward.payouts),
    low: Math.min(room, reward.least / suit.target * 100),
    high: Math.min(room, reward.most / suit.target * 100),
    title: `${toon} needs ${num(need)} ${points}. This run usually gives ${amount}.${enough}${reward.note ? ` ${reward.note}` : ''}`,
  };
}

/** "Yesman" to "Yesmen", the way the game does it. */
export function pluralCog(name: string): string {
  const [, cog, skelecog] = /^(.*?)( \(Skelecog\))?$/.exec(name)!;
  const plural = /Mover & Shaker$/.test(cog) ? cog.replace('Mover &', 'Movers &') + 's'
    : /(Bags|Hands|Fish|Department)$/.test(cog) ? cog
      : /man$/.test(cog) ? cog.replace(/man$/, 'men')
        : /[^aeiou]y$/.test(cog) ? cog.replace(/y$/, 'ies') : `${cog}s`;
  return plural + (skelecog ? ' (Skelecogs)' : '');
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
    if (stars) reward = runReward(title, [[FIELD_OFFICE_MERITS[stars], null]]);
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
  // ToonHQ fills in the location itself for groups that can only be in one place.
  const setLocation = getters.groupType?.(group)?.implied_location;
  const placeIsSet = kind === 'facility' || kind === 'boss' || (setLocation != null && group.location === setLocation);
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
    id: group.id, kind, dept, title, tags, floors, stars, place, placeIsSet, seats, leader, max, open, member,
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
