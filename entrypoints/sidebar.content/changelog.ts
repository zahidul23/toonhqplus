export interface ChangelogEntry {
  version: string;
  date: string;
  // Start a change with "Feature: " to name what it's about.
  new?: string[];
  improved?: string[];
  fixed?: string[];
}

export const changelog: ChangelogEntry[] = [
  {
    version: '1.4.0',
    date: 'Dec 26, 2026',
    new: [
      'Group Cards: Drawer style for groups and invasions, with settings to customize it',
      'Group Cards: Hover a card to see your promotion progress and the runs you need',
      'Rewards: See average amounts with a graph of how much they vary, on info pages, groups and recommended runs',
    ],
    improved: [
      'Shticker Book: Redesigned Boss, Facility and Field Office pages',
      'Toon Tracker: Redesigned sidebar, main page and Toons page',
      'Toon Tracker: Redesigned SOS Cards, Unites and Cog Summons',
      'Toon Tracker: Simpler recommended runs',
    ],
    fixed: [
      'Toon Tracker: Toons missing when several games connect at once',
      'Toon Tracker: Newly started games taking up to a minute to appear',
      'Toon Tracker: A game that stops responding holding up the others on Firefox',
      'Toon Tracker: Long Toon names getting cut off',
      'Quick Teleport: District list cut short when the sidebar is short',
    ],
  },
  {
    version: '1.3.8',
    date: 'Dec 25, 2026',
    improved: [
      "Boiler Calculator: Health bar and phases match the game's boss panel",
    ],
    fixed: [
      'Facilities Calculator: Lured Attentive Supervisors not using their special move',
    ],
  },
  {
    version: '1.3.7',
    date: 'Dec 19, 2026',
    new: [
      'Facilities Calculator: Step through each round gag by gag',
      'Facilities Calculator: Pick Supervisor special moves each round',
      "Boiler Calculator: Hover a round's damage for a breakdown by track",
    ],
    improved: [
      'Facilities Calculator: Cog statuses show how each round starts and ends',
      'Calculators: Use confirmed Supervisor evasion values',
      'Accuracy Reference: Cleaner sheet',
    ],
    fixed: [
      'Calculators: Drop SOS accuracy now follows the last single-target Drop',
      "Calculators: Organic Presentation's base accuracy",
      "Facilities Calculator: Damage carrying past a 2.0 Cog's outer shell on the hit that breaks it",
    ],
  },
  {
    version: '1.3.6',
    date: 'Nov 18, 2026',
    new: [
      'Quick Create and Create Group: Sort districts by name or population',
    ],
    improved: [
      'Group Filters: All Bosses quick filter includes Field Offices',
      'Group Filters: Quick filter buttons match ToonHQ',
      'Quick Create and Create Group: See more districts when there is room',
    ],
    fixed: [
      'Toon Lists: Long names overflowing',
      'Recent Groups: Toons that left early listed as group members',
      'Districts: Badges showing the wrong population in dropdowns after searching',
      'Dark Mode: The "OR" divider on the login and sign-up forms being hard to see',
    ],
  },
  {
    version: '1.3.5',
    date: 'Nov 12, 2026',
    fixed: [
      'Quick Create: Teleport staying disabled after the boarding group cooldown expires',
      'Quick Create: List on HQ counting in-game group members twice',
    ],
  },
  {
    version: '1.3.4',
    date: 'Nov 6, 2026',
    new: [
      'Facilities Calculator: Damage breakdowns for each round',
    ],
    improved: [
      'Shticker Book: Styling on various pages',
      'Quick Create: Styling changes',
      'Firefox: Font weights',
    ],
    fixed: [
      'Boss Tiers: Pink Slip and Lawyer tooltips hidden with District Indicators',
      'Recent Groups: Every Toon showing as having left',
      "Facilities Calculator: The Club President's Defense Down logic",
      'Quick Create: Various bugs',
    ],
  },
  {
    version: '1.3.3',
    date: 'Nov 5, 2026',
    improved: [
      'Quick Create: Redesigned groups menu',
      'Dark Mode: Removed the popup',
    ],
    fixed: [
      'Firefox: Error when adding a Toon to lists',
      'Firefox: Saved Toon lists not growing to fit more Toons',
      "Facilities Calculator: Remotes clearing when only a 2.0 Cog's outer shell breaks",
    ],
  },
  {
    version: '1.3.2',
    date: 'Nov 2, 2026',
    new: [
      'ToonHQ+ is now open source on GitHub',
      'Toon Tracker: Rewards timeline in Rewards Stats',
      'Gag Calculator: Accuracy Reference sheet',
    ],
    improved: [
      'About: Full feature list',
      'Toon Tracker: Larger reward icons and page count',
      'Toon Tracker: Brown color for CEO rewards in charts',
      'Toon Lists: Red tooltips for Stinky Toons and clearer menu buttons',
      "Toon Lists: Your own Toon's row is easier to read",
      'Toon Tracker: Gag track colors and organic gags on the Toons tab',
    ],
    fixed: [
      'Gag Calculator: 3-Star Damage Remote damage',
      'Sidebar: Toon tooltips and menus on the wrong side when the sidebar is on the left',
    ],
  },
  {
    version: '1.3.1',
    date: 'Oct 28, 2026',
    fixed: [
      'Firefox: Blurry bold text in CEO and CJ tooltips and tier pills',
      'Firefox: Toony Toons, Stinky Toons and notes not saving',
      'Dark Mode: Notice getting cut off when adding a Toon to a list',
    ],
  },
  {
    version: '1.3.0',
    date: 'Oct 28, 2026',
    new: [
      'Gag Calculator: Defense, Remote Controls and Oil Cans',
      'Gag Calculator: Cog Healths and Oil Can Damage reference pages',
      'Boss Tiers: CEO and CJ tiers on the main groups page',
    ],
    improved: [
      'Boss Tiers: Redesigned tooltips',
      "Performance: Less load on ToonHQ's servers by reusing its data feed",
    ],
    fixed: [
      'Toon Lists: Saved Toon data getting lost',
    ],
  },
  {
    version: '1.2.39',
    date: 'Oct 17, 2026',
    new: [
      'Calculators: Toons Hit SOS in the Gag and Facilities Calculators',
      'Toon Tracker: Cogbucks Promotion Unites in rewards',
      'Districts: Population and chat status on invasion cards',
      'Districts: Setting to turn off district indicators',
    ],
    improved: [
      'Calculators: Tooltips, and layouts for smaller windows and screens',
      'Toon Tracker: Redesigned Unites and Remote Controls pages',
      'Dark Mode: Role badge contrast and gag track colors',
      'Performance: Faster sidebar startup',
    ],
  },
  {
    version: '1.2.38',
    date: 'Oct 5, 2026',
    improved: [
      'Performance: Smaller images across the extension',
      'Toon Tracker: Faster startup and better notification permission handling',
    ],
    fixed: [
      'Toon Tracker: Unite reward notifications not showing',
    ],
  },
  {
    version: '1.2.37',
    date: 'Oct 3, 2026',
    fixed: [
      'Facilities Calculator: Mid-round Defense Down updates for Club Presidents',
      'Calculators: Railroad cancellation with other Traps',
      'Calculators: Trap and Lure accuracy bonuses',
      'Firefox: Error fetching the last Cavalcade location',
    ],
  },
  {
    version: '1.2.36',
    date: 'Sep 21, 2026',
    new: [
      'Toon Tracker: Custom order for synced Toons on the Toons page',
    ],
  },
  {
    version: '1.2.35',
    date: 'Sep 20, 2026',
    fixed: [
      'Cavalcade Tracker: Banner refreshing and display logic',
    ],
  },
  {
    version: '1.2.34',
    date: 'Sep 20, 2026',
    new: [
      'Cavalcade Tracker: Banner for the Cartoonival Cavalcade',
    ],
  },
  {
    version: '1.2.33',
    date: 'Sep 16, 2026',
    fixed: [
      'Calculators: Accuracy in the Cog and Facilities Calculators',
      'Dark Mode: Highlighting and overlays',
    ],
  },
  {
    version: '1.2.32',
    date: 'Sep 14, 2026',
    new: [
      'Districts: Status indicators in district selection menus',
    ],
    fixed: [
      'Facilities Calculator: Bull Market status for Coin Mints',
    ],
  },
  {
    version: '1.2.31',
    date: 'Sep 14, 2026',
    new: [
      'Districts: Population and chat status on group cards and details',
    ],
    improved: [
      'Group Filters: Kept across page refreshes and browser restarts',
    ],
  },
  {
    version: '1.2.28',
    date: 'Sep 13, 2026',
    improved: [
      'Dark Mode: Minor adjustments',
    ],
    fixed: [
      'Dark Mode: Various fixes',
    ],
  },
  {
    version: '1.2.27',
    date: 'Sep 12, 2026',
    fixed: [
      'Calculators: Gag accuracies in the Cog and Facilities Calculators',
    ],
  },
  {
    version: '1.2.26',
    date: 'Sep 12, 2026',
    new: [
      'Dark Mode: A dark theme for ToonHQ, until an official one is available',
      'Calculators: Gag accuracies in the Gag and Facilities Calculators',
      'Toon Images: Right click to open them in the Toontown Help styling app',
    ],
    improved: [
      'Gag Calculator: Better tooltips, spacing and controls',
    ],
  },
  {
    version: '1.2.25',
    date: 'Aug 21, 2026',
    improved: [
      'Recent Groups: Redesigned with cleaner navigation',
      'Toon Lists: Pages for Stinky and Toony Toons',
      'Quick Teleport: Turns back on five minutes after creating a group',
    ],
    fixed: [
      'Recent Groups: Invited members missing from history',
    ],
  },
  {
    version: '1.2.24',
    date: 'Aug 20, 2026',
    fixed: [
      'Firefox: Websocket connections',
    ],
  },
  {
    version: '1.2.23',
    date: 'Aug 20, 2026',
    improved: [
      'Toon Tracker: Simpler reward notification setting',
    ],
    fixed: [
      'Firefox: Notification permissions',
    ],
  },
  {
    version: '1.2.22',
    date: 'Aug 19, 2026',
    fixed: [
      'Toon Tracker: Setting showing the wrong state at first',
      'Quick Teleport: Districts and locations not displaying correctly',
    ],
  },
  {
    version: '1.2.21',
    date: 'Aug 19, 2026',
    new: [
      'Toon Tracker: Optional desktop notifications for new rewards',
    ],
  },
  {
    version: '1.2.20',
    date: 'Aug 12, 2026',
    new: [
      'Quick Create: Available when auto-delist is off',
    ],
    improved: [
      'Quick Teleport: Remembers your destination and auto-delist choice',
      'Quick Teleport: Better Toon location and boarding group checks',
    ],
  },
  {
    version: '1.2.19',
    date: 'Aug 10, 2026',
    new: [
      "Quick Teleport: Added to the sidebar's Groups tab",
    ],
  },
  {
    version: '1.2.18',
    date: 'Aug 3, 2026',
    improved: [
      'Toon Notes: Hover to read long notes in full',
    ],
    fixed: [
      'Auto Refresh: More reliable background updates',
      'Cog Calculator: Mint Defense Down logic',
    ],
  },
  {
    version: '1.2.17',
    date: 'July 26, 2026',
    fixed: [
      'Calculators: Bonus damage for Cogs, facilities and Boilers',
    ],
  },
  {
    version: '1.2.16',
    date: 'July 20, 2026',
    improved: [
      'Gag Calculator: Updated design',
    ],
    fixed: [
      'Auto Refresh: Refreshing of ToonHQ tabs',
    ],
  },
  {
    version: '1.2.15',
    date: 'July 19, 2026',
    new: [
      'Gag Calculator: Added to the Shticker Book',
    ],
  },
  {
    version: '1.2.14',
    date: 'July 18, 2026',
    new: [
      'Settings: Swap the sidebar and Shticker Book positions',
      'Auto Refresh: Inactive ToonHQ tabs reload on their own',
      'Toon Tracker: Live laff updates',
    ],
    improved: [
      'Sidebar: Better Toon display',
      'Boiler Calculator: Meltdown styling',
    ],
    fixed: [
      'Recent Groups: Toons that are not synced missing from history',
      'Toon Tracker: Tab not working on new installs',
    ],
  },
  {
    version: '1.2.13',
    date: 'July 4, 2026',
    improved: [
      'Sidebar: Header spacing in the History and Toon tabs',
    ],
    fixed: [
      'Toon Lists: Synced lists and notes',
    ],
  },
  {
    version: '1.2.12',
    date: 'July 4, 2026',
    fixed: [
      'Sidebar: Sizes of the Toon sections',
    ],
  },
  {
    version: '1.2.11',
    date: 'July 4, 2026',
    new: [
      'Sync and Backup: Lists and notes sync between browser profiles',
    ],
    improved: [
      'Cog Calculator: Updated gag titles',
      'Sync and Backup: Imports can merge with your existing data',
    ],
    fixed: [
      'Cog Calculator: Mint bonus damage',
    ],
  },
  {
    version: '1.2.10',
    date: 'June 29, 2026',
    new: [
      'Sync and Backup: Import and export your saved data',
    ],
    improved: [
      'Settings: Delete data buttons are now in one place',
    ],
  },
  {
    version: '1.2.9',
    date: 'June 28, 2026',
    improved: [
      'Boss Tiers: Updated CEO and CJ tooltips',
    ],
    fixed: [
      'Cog Calculator: DA Offices',
    ],
  },
  {
    version: '1.2.8',
    date: 'June 28, 2026',
    improved: [
      'Boss Tiers: Better CEO tooltips',
      'Calculators: DA Offices and Cog Golf Courses match ttr-live-v4.4.0',
    ],
  },
  {
    version: '1.2.7',
    date: 'June 27, 2026',
    improved: [
      'Boss Tiers: CEO Pink Slip counts match ttr-live-v4.4.0',
    ],
  },
  {
    version: '1.2.6',
    date: 'June 9, 2026',
    new: [
      'Toon Tracker: See the details of all synced Toons on the Toons page',
    ],
  },
  {
    version: '1.2.5',
    date: 'June 1, 2026',
    fixed: [
      'Firefox: Compatibility',
    ],
  },
  {
    version: '1.2.4',
    date: 'May 31, 2026',
    new: [
      'Group Cards: Toony and Stinky Toon counts, with optional highlighting',
    ],
  },
  {
    version: '1.2.3',
    date: 'May 22, 2026',
    new: [
      'Toon Tracker: Settings in the extension popup',
    ],
    improved: [
      'Toon Tracker: Stays connected as long as the browser is open',
      'Toon Tracker: Updated reward colors',
      'Toon Tracker: Reward stats for the past day, 7 days and 30 days',
    ],
  },
  {
    version: '1.2.2',
    date: 'Apr 24, 2026',
    new: [
      'Toon Tracker: Recent Rewards Analytics',
    ],
    fixed: [
      'Cog Calculator: Remote logic',
    ],
  },
  {
    version: '1.2.1',
    date: 'Apr 17, 2026',
    new: [
      'Toon Tracker: Sort option for SOS cards',
    ],
    fixed: [
      'Cog Calculator: Cogs not resetting when clearing facility presets',
    ],
  },
  {
    version: '1.2.0',
    date: 'Apr 15, 2026',
    new: [
      "Toon Tracker: Sync with your game to track your Toons' tasks, suits and rewards in real time",
      'Cog Battle Calculator',
      'Shticker Book: Boss tier info and an About section',
    ],
  },
  {
    version: '1.1.8',
    date: 'Apr 4, 2026',
    new: [
      'Feedback section in extension info',
    ],
  },
  {
    version: '1.1.7',
    date: 'Apr 3, 2026',
    improved: [
      'Recent Groups: Detailed group names',
    ],
  },
  {
    version: '1.1.6',
    date: 'Apr 3, 2026',
    new: [
      "Boss Tiers: Levels needed for your CEO or CJ group's next tier",
    ],
    fixed: [
      'Boss Tiers: Rounding error',
    ],
  },
  {
    version: '1.1.5',
    date: 'Mar 30, 2026',
    improved: [
      'Toon Search: Results split into pages',
      'Performance: Less memory use across the extension',
    ],
  },
  {
    version: '1.1.4',
    date: 'Mar 30, 2026',
    new: [
      'Field Offices: Merit counts',
    ],
  },
  {
    version: '1.1.3',
    date: 'Mar 29, 2026',
    new: [
      'Toon Notes: Notes for Neutral Toons (not marked as Toony or Stinky)',
    ],
    improved: [
      'Toon Lists: Collapsible sections',
    ],
  },
  {
    version: '1.1.2',
    date: 'Mar 26, 2026',
    improved: [
      'Performance improvements',
    ],
  },
  {
    version: '1.1.1',
    date: 'Mar 26, 2026',
    new: [
      'Toon Search: Find recent Toons',
    ],
  },
  {
    version: '1.1.0',
    date: 'Mar 26, 2026',
    new: [
      'Shticker Book: First version, with Facilities and Field Offices info',
      'Shticker Book: Boiler Calculator',
    ],
  },
  {
    version: '1.0.9',
    date: 'Mar 23, 2026',
    new: [
      'Group Details: Facility rewards',
    ],
  },
  {
    version: '1.0.8',
    date: 'Mar 21, 2026',
    improved: [
      'Minor performance improvements',
    ],
  },
  {
    version: '1.0.7',
    date: 'Mar 21, 2026',
    new: [
      'Sidebar: Hover a Toon to see its details',
    ],
  },
  {
    version: '1.0.6',
    date: 'Mar 20, 2026',
    improved: [
      'Minor UI improvements',
    ],
  },
  {
    version: '1.0.5',
    date: 'Mar 12, 2026',
    improved: [
      'Minor UI improvements',
    ],
    fixed: [
      'Minor bug fixes',
    ],
  },
  {
    version: '1.0.4',
    date: 'Mar 11, 2026',
    improved: [
      'Privacy: The extension asks for fewer permissions',
      'Minor UI improvements',
    ],
    fixed: [
      'Minor bug fixes',
    ],
  },
  {
    version: '1.0.3',
    date: 'Mar 10, 2026',
    new: [
      'Customizable navigation bar',
    ],
  },
  {
    version: '1.0.2',
    date: 'Mar 10, 2026',
    improved: [
      'Minor UI improvements',
    ],
    fixed: [
      'Minor bug fixes',
    ],
  },
  {
    version: '1.0.1',
    date: 'Mar 10, 2026',
    improved: [
      'Minor performance and UI improvements',
    ],
  },
  {
    version: '1.0.0',
    date: 'Mar 7, 2026',
    new: [
      'First release of ToonHQ+',
      'Boss Tiers: CEO and CJ tier calculator',
      'Toon Lists: Toony and Stinky Toons',
      'Toon Notes: Notes for Toons',
    ],
  },
];
