import type { PayoutDepartment } from '../../lib/groupCards/payoutChart';
import type { FacilityId } from '../../lib/groupCards/payouts';

const TOONHQ_GROUPS = 'https://toonhq.org/static/assets/groups';

export interface Attack {
  name: string;
  /** Damage in the easier facility, then the harder one. */
  damage: [string | number, string | number];
  note?: string;
}

export interface SpecialMove { name: string; effect: string; note: string }

export interface Facility {
  id: string;
  dept: PayoutDepartment;
  title: string;
  rewardLabel: string;
  bossName: string;
  image: string;
  bossImage: string;
  /** The easier version, then the harder one. */
  types: { id: FacilityId; name: string; shortName: string; bossHealth: number }[];
  /** What the numbers in brackets mean. */
  attackHint?: string;
  attacks: Attack[];
  specialMoves: SpecialMove[];
}

export const FACILITIES: Facility[] = [
  {
    id: 'sellbot',
    dept: 'sell',
    title: 'Sellbot Factory',
    rewardLabel: 'Merits',
    bossName: 'Factory Foreman',
    image: `${TOONHQ_GROUPS}/large/factory.jpg`,
    bossImage: '/images/foreman.webp',
    types: [
      { id: 'scrap', name: 'Scrap Factory', shortName: 'Scrap', bossHealth: 250 },
      { id: 'steel', name: 'Steel Factory', shortName: 'Steel', bossHealth: 750 },
    ],
    attackHint: 'In brackets: extra damage from Overtime',
    attacks: [
      { name: 'Tremor', damage: ['6 (+2)', '15 (+8)'] },
      { name: 'Hot Air', damage: ['7 (+2)', '19 (+10)'] },
      { name: 'Red Tape', damage: ['4 (+1)', '15 (+8)'] },
      { name: 'Finger Wag', damage: ['9 (+3)', '22 (+11)'] },
    ],
    specialMoves: [
      { name: 'Overtime', effect: 'Damage Up, Time Down', note: '25–50% more damage. The timer is 25–32 seconds shorter.' },
      { name: 'Burnout', effect: 'Damage Over Time', note: '8 damage per round. Steel only.' },
      { name: 'Field Promotion', effect: 'Fired Up', note: '25–50% more damage and 50% less Defense for 1 round.' },
    ],
  },
  {
    id: 'cashbot',
    dept: 'cash',
    title: 'Cashbot Mint',
    rewardLabel: 'Cogbucks',
    bossName: 'Mint Auditor',
    image: `${TOONHQ_GROUPS}/large/mint.jpg`,
    bossImage: '/images/auditor.webp',
    types: [
      { id: 'coin', name: 'Coin Mint', shortName: 'Coin', bossHealth: 750 },
      { id: 'bullion', name: 'Bullion Mint', shortName: 'Bullion', bossHealth: 1150 },
    ],
    attackHint: 'In brackets: damage during Bull Market',
    attacks: [
      { name: 'Audit', damage: ['6 (13)', '11 (23)'] },
      { name: 'Synergy', damage: ['7 (14)', '12 (24)'] },
      { name: 'Market Crash', damage: ['8 (16)', '13 (26)'] },
      { name: 'Power Tie', damage: ['5 (11)', '9 (19)'] },
    ],
    specialMoves: [
      { name: 'Bear Market', effect: 'Gag Tax', note: 'Gags cost twice as much. Toon Defense is 50% higher.' },
      { name: 'Bull Market', effect: 'Damage Up', note: '25–50% more damage for Toons and Cogs.' },
      { name: 'Promoted', effect: 'Level Up', note: 'Cogs gain 1–2 levels.' },
      { name: 'Investment', effect: 'Heal, Attentive', note: 'Heals 25–50 HP. Lure only lasts 1 round.' },
    ],
  },
  {
    id: 'lawbot',
    dept: 'law',
    title: 'Lawbot DA Office',
    rewardLabel: 'Jury Notices',
    bossName: 'Office Clerk',
    image: `${TOONHQ_GROUPS}/large/da.jpg`,
    bossImage: '/images/clerk.webp',
    types: [
      { id: 'junior', name: 'Junior Wing', shortName: 'Junior', bossHealth: 1100 },
      { id: 'senior', name: 'Senior Wing', shortName: 'Senior', bossHealth: 1500 },
    ],
    attacks: [
      { name: 'Rolodex', damage: [8, 24] },
      { name: 'Restraining Order', damage: [11, 29] },
      { name: 'Guilt Trip', damage: [10, 27] },
      { name: 'Legalese', damage: [13, 36] },
      { name: 'Shh!', damage: ['25%', '50%'], note: 'Silence: hits back with a share of the Sound damage' },
    ],
    specialMoves: [
      { name: 'Witness Protection', effect: 'Gag Immunity', note: 'Immune to all damage until a Cog is defeated.' },
      { name: 'Book Smart', effect: 'Damage Up', note: '15–30% more damage. Lure only lasts 1 round.' },
      { name: 'Objection', effect: 'Gag Mandate', note: 'Use Sound, Throw, Squirt or Drop, or take damage.' },
      { name: 'Objection Sustained', effect: 'Gag Ordinance', note: '15–25 damage. Locks 1 track for 3–4 rounds.' },
    ],
  },
  {
    id: 'bossbot',
    dept: 'boss',
    title: 'Bossbot Golf Course',
    rewardLabel: 'Stock Options',
    bossName: 'Club President',
    image: `${TOONHQ_GROUPS}/large/golf.jpg`,
    bossImage: '/images/president.webp',
    types: [
      { id: 'fairway', name: 'The First Fairway', shortName: 'Fairway', bossHealth: 1300 },
      { id: 'fringe', name: 'The Final Fringe', shortName: 'Fringe', bossHealth: 1750 },
    ],
    attacks: [
      { name: 'Tee Off', damage: [18, 23] },
      { name: 'Evil Eye', damage: [19, 25] },
      { name: 'Head Shrink', damage: [21, 28] },
      { name: 'Quake', damage: [16, 21] },
      { name: 'Bogey', damage: ['Special', 'Special'], note: 'Delayed damage' },
      { name: 'Bunker Shot', damage: ['12–17', '17–22'], note: 'More damage for each Cog defeated' },
    ],
    specialMoves: [
      { name: 'Setting Par', effect: 'Delayed Damage', note: '50/90 damage after 5 rounds, less for each Cog defeated.' },
      { name: 'Sandtrapped', effect: 'Gag Ordinance', note: 'Locks the last track you used for 1–2 rounds.' },
      { name: 'Overwork', effect: 'Attentive', note: 'Lure only lasts 1 round, for 1–2 rounds.' },
      { name: 'Penalty Stroke', effect: 'Defense Down', note: '20% for each Cog defeated, up to 60%.' },
      { name: 'Driving Range', effect: 'Damage Up', note: '25–50% more damage during protection.' },
      { name: 'Swing Oil', effect: 'Heal', note: 'Heals 25–50 HP during protection.' },
    ],
  },
];

export interface BossTiers {
  /** The columns after Tier and Cog Disguise, each with its own text color. The first is the reward. */
  columns: { name: string; color: string }[];
  rows: { suits: string; disguise: string; values: (string | number)[] }[];
}

export interface Boss {
  id: string;
  dept: PayoutDepartment;
  fullName: string;
  shortName: string;
  rewardLabel: string;
  image: string;
  bossImage: string;
  /** Left out for bosses that are always the same. */
  tiers?: BossTiers;
}

export const BOSSES: Boss[] = [
  {
    id: 'vp',
    dept: 'sell',
    fullName: 'Vice President',
    shortName: 'VP',
    rewardLabel: 'SOS Cards',
    image: `${TOONHQ_GROUPS}/large/vp.jpg`,
    bossImage: `${TOONHQ_GROUPS}/square/vp.jpg`,
  },
  {
    id: 'cfo',
    dept: 'cash',
    fullName: 'Chief Financial Officer',
    shortName: 'CFO',
    rewardLabel: 'Unites',
    image: `${TOONHQ_GROUPS}/large/cfo.jpg`,
    bossImage: `${TOONHQ_GROUPS}/square/cfo.jpg`,
  },
  {
    id: 'cj',
    dept: 'law',
    fullName: 'Chief Justice',
    shortName: 'CJ',
    rewardLabel: 'Cog Summons',
    image: `${TOONHQ_GROUPS}/large/cj.jpg`,
    bossImage: `${TOONHQ_GROUPS}/square/cj.jpg`,
    tiers: {
      columns: [
        { name: 'Lawyers', color: 'text-emerald-300' },
        { name: 'Gavels', color: 'text-orange-300' },
        { name: 'Evidence', color: 'text-cyan-300' },
        { name: 'Bonus Weight', color: 'text-yellow-200' },
        { name: 'Evidence Heal', color: 'text-rose-300' },
      ],
      rows: [
        { suits: '1–9', disguise: 'Bottom Feeder 1 – Bloodsucker 5', values: [8, 4, 38, 'No', '+1'] },
        { suits: '10–18', disguise: 'Bloodsucker 6 – Ambulance Chaser 6', values: [8, 5, 36, 'No', '+1'] },
        { suits: '19–26', disguise: 'Ambulance Chaser 7 – Spin Doctor 6', values: [8, 5, 34, 'No', '+1'] },
        { suits: '27–35', disguise: 'Spin Doctor 7 – Legal Eagle 11', values: [8, 6, 32, 'No', '+2'] },
        { suits: '36–43', disguise: 'Big Wig 8 – Big Wig 15', values: [8, 6, 30, 'No', '+2'] },
        { suits: '44–52', disguise: 'Big Wig 16 – Big Wig 24', values: [8, 7, 28, 'No', '+3'] },
        { suits: '53–60', disguise: 'Big Wig 25 – Big Wig 32', values: [9, 7, 26, 'Yes', '+3'] },
        { suits: '61–69', disguise: 'Big Wig 33 – Big Wig 41', values: [9, 8, 24, 'Yes', '+4'] },
        { suits: '70+', disguise: 'Big Wig 42+', values: [10, 8, 22, 'Yes', '+4'] },
      ],
    },
  },
  {
    id: 'ceo',
    dept: 'boss',
    fullName: 'Chief Executive Officer',
    shortName: 'CEO',
    rewardLabel: 'Pink Slips',
    image: `${TOONHQ_GROUPS}/large/ceo.jpg`,
    bossImage: `${TOONHQ_GROUPS}/square/ceo.jpg`,
    tiers: {
      columns: [
        { name: 'Pink Slips', color: 'text-rose-300' },
        { name: 'Timer', color: 'text-emerald-300' },
        { name: 'Tables', color: 'text-orange-300' },
        { name: 'Total Cogs', color: 'text-purple-300' },
        { name: 'Cog Types', color: 'text-sky-200' },
      ],
      rows: [
        { suits: '1–16', disguise: 'Flunky 1 – Micromanager 4', values: [3, '270s', 8, 40, 'Head Hunter 10–11'] },
        { suits: '17–32', disguise: 'Micromanager 5 – Corporate Raider 8', values: [4, '285s', 9, 50, 'Head Hunter, Corporate Raider 10–12'] },
        { suits: '33–47', disguise: 'Corporate Raider 9 – Big Cheese 19', values: [4, '300s', 10, 55, 'Corporate Raider 11–12'] },
        { suits: '48–62', disguise: 'Big Cheese 20 – Big Cheese 34', values: [5, '315s', 12, 60, 'Corporate Raider, Big Cheese 11–13'] },
        { suits: '63+', disguise: 'Big Cheese 35+', values: [5, '330s', 13, 65, 'Big Cheese 12–14'] },
      ],
    },
  },
];

/** One value for each star. */
type ByStar = [string | number, string | number, string | number, string | number];
export interface StarRow { name: string; note?: string; values: ByStar; /** Instead of the table's color. */ color?: string }
export interface StarSection { title: string; color: string; hint?: string; rows: StarRow[] }

export const FIELD_OFFICE = {
  /** One picture for each star. */
  images: ['sfo/mm_3', 'sfo/tb_4', 'sfo/ddl_2', 'playground_field_office'].map(name => `${TOONHQ_GROUPS}/large/${name}.jpg`),
  merits: [1400, 1800, 2200, 2600],
  sections: [
    {
      title: 'Boiler',
      color: 'text-emerald-300',
      hint: 'After the slash: damage while Fired Up',
      rows: [
        { name: 'Health', color: 'text-rose-300', values: ['4,000', '4,500', '5,000', '5,500'] },
        { name: 'Under Pressure', values: ['25/38', '30/45', '35/53', '40/60'] },
        { name: 'Heated Discussion', values: ['20/30', '24/36', '28/42', '32/48'] },
        { name: 'Slow Burn', values: ['5/8', '7/11', '9/14', '11/17'] },
        { name: 'Burn', note: 'Each round, from Slow Burn', values: [10, 14, 18, 22] },
        { name: 'Stamp of Disapproval', values: [50, 70, 80, 90] },
      ],
    },
    {
      title: 'Boiler Special Moves',
      color: 'text-yellow-200',
      rows: [
        { name: 'Promoted', note: 'Levels the Cogs gain', values: ['+1', '+2', '+2', '+3'] },
        { name: 'Pay Raise', note: 'Health the Cogs gain', values: ['+60', '+80', '+100', '+125'] },
        { name: 'Quality Control', note: 'Rounds a gag track is locked', values: [1, 2, 3, 4] },
      ],
    },
    {
      title: 'Jokes and Elevator',
      color: 'text-blue-300',
      hint: 'Cold Caller Cubicles have 1 less max joke in 1 and 3 star offices',
      rows: [
        { name: 'Restore 1 track', values: [25, 35, 45, 50] },
        { name: 'Restore 2 tracks', values: [40, 55, 65, 75] },
        { name: 'Max jokes', values: ['54–55', 65, '79–80', 90] },
        { name: 'Missing the elevator', note: 'Laff lost', color: 'text-rose-300', values: ['−30', '−40', '−50', '−50'] },
      ],
    },
    {
      title: 'Cold Caller Cubicles',
      color: 'text-cyan-300',
      hint: 'Laff lost when hit',
      rows: [
        { name: 'Name Dropper, Mover & Shaker, Two-Face', values: ['−17', '−21', '−25', '−29'] },
        { name: 'Cold Caller', values: ['−12', '−15', '−18', '−21'] },
      ],
    },
    {
      title: 'Mega-Mover Mazes',
      color: 'text-orange-300',
      hint: 'Laff lost when hit',
      rows: [
        { name: 'Mega-Mover', values: ['−25', '−30', '−35', '−40'] },
        { name: 'Cold Caller, Glad Hander', values: ['−20', '−23', '−26', '−29'] },
        { name: 'Telemarketer, Name Dropper, Two-Face', values: ['−10', '−12', '−14', '−16'] },
        { name: 'Filing Cabinet', values: ['−5', '−5', '−5', '−5'] },
      ],
    },
  ] as StarSection[],
};
