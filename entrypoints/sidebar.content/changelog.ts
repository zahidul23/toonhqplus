export interface ChangelogEntry {
  version: string;
  date: string;
  changes: string[];
}

export const changelog: ChangelogEntry[] = [
  {
    version: '1.4.0',
    date: 'Dec 25, 2026',
    changes: [
      'Add a new Drawer style for group and invasion cards, with settings to customize it',
      'Hover a group card to see your promotion progress and runs needed',
      'Show average rewards with a graph of possible amounts',
    ]
  },
  {
    version: '1.3.8',
    date: 'Dec 25, 2026',
    changes: [
      'Boiler Calculator: Redesign the health bar and phases to match the game\'s boss panel',
      'Facilities Calculator: Fix lured Attentive Supervisors not using their special move',
    ]
  },
  {
    version: '1.3.7',
    date: 'Dec 19, 2026',
    changes: [
      'Facilities Calculator: Step through each round gag by gag',
      'Facilities Calculator: Pick Supervisor special moves each round',
      'Facilities Calculator: Cog statuses show how each round starts and ends',
      'Boiler Calculator: Hover a round\'s damage for a breakdown by track',
      'Update calculators to use confirmed Supervisor evasion values',
      'Fix Drop SOS accuracy to follow the last single-target Drop',
      'Allow 2.0 cog damage through outer shell depending on hit order',
      'Fix Organic Presentation\'s base accuracy',
      'Cleanups to accuracy reference sheet',
    ]
  },
  {
    version: '1.3.6',
    date: 'Nov 18, 2026',
    changes: [
      'Group Filters: All Bosses quick filter now includes Field Offices',
      'Group Filters: Restyle quick filter buttons to match ToonHQ',
      'Fix long Toon names overflowing saved Toon lists',
      'Fix Recent Groups listing Toons that left early as group members',
      'Quick Create: Sort districts by name or population, and show more districts when there is room',
      'Create Group: Sort districts by name or population, and show more districts when there is room',
      'Fix district badges showing the wrong population in dropdowns after searching',
      'Fix the "OR" divider on the login and sign-up forms being hard to see in Dark Mode',
    ]
  },
  {
    version: '1.3.5',
    date: 'Nov 12, 2026',
    changes: [
      'Quick Create: Fix Teleport staying disabled after the boarding-group cooldown expires',
      'Quick Create: Fix List on HQ counting in-game group members twice',
    ]
  },
  {
    version: '1.3.4',
    date: 'Nov 6, 2026',
    changes: [
      'Fix Pink Slip and Lawyer tooltips being hidden with District Indicators',
      'Fix Recent Groups showing every Toon as toons that left',
      'Show per round damage breakdowns in Facilities Calculator',
      "Fix the Club President's Defense Down logic",
      'Fix up styling on various pages in the Shticker Book',
      'Adjust some fonts weights in Firefox',
      'Bug fixes and styling changes for Quick Create'
    ]
  },
  {
    version: '1.3.3',
    date: 'Nov 5, 2026',
    changes: [
      "Fix an error when adding a Toon to lists on Firefox",
      'Fix saved Toon lists not growing to fit more Toons on Firefox',
      'Remove the dark theme popup',
      'Fix an issue with Remote Statuses for 2.0 cogs',
      'Redesign Quick Create groups menu'
    ]
  },
  {
    version: '1.3.2',
    date: 'Nov 2, 2026',
    changes: [
      'ToonHQ+ is now open source on GitHub',
      'Updated About page with the full feature list',
      'Add a Rewards timeline in Rewards Stats',
      'Show gag track colors and organic gags on the Toons tab',
      'Make reward icons and the reward page count larger',
      'Give CEO rewards a brown color in charts',
      'Fix 3-Star Damage Remote damage in the Gag Calculator',
      'Add Accuracy Reference sheet to the Gag Calculator',
      'Fix Toon tooltips and menus showing on the wrong side when the sidebar is on the left',
      'Stinky Toon tooltips are now red',
      'Clearer buttons in Toon list menus',
      "Make your own Toon's row easier to read"
    ]
  },
  {
    version: '1.3.1',
    date: 'Oct 28, 2026',
    changes: [
      'Fix blurry bold text in CEO and CJ tooltips and tier pills on Firefox',
      'Fix Toony Toons, Stinky Toons, and notes not saving on Firefox',
      'Fix the dark theme notice getting cut off when adding a Toon to a list'
    ]
  },
  {
    version: '1.3.0',
    date: 'Oct 28, 2026',
    changes: [
      'Reduce ToonHQ server load by reusing its existing data feed',
      'Fix issues with saved Toon data getting lost',
      'Add Defense, Remote Controls, and Oil Cans to the Gag Calculator',
      'Add Cog Healths and Oil Can Damage reference pages next to Common Gag Combos',
      'Redesign CEO and CJ tiers tooltips and add them to main groups page'
    ]
  },
  {
    version: '1.2.39',
    date: 'Oct 17, 2026',
    changes: [
      'Add Toons Hit SOS to the Gag and Facilities Calculators',
      'Improve tooltips across all calculators',
      'Improve calculator layouts for smaller windows and screens',
      'Improve role badge contrast and gag track colors in Dark Mode',
      'Improve sidebar startup performance',
      'Add Cogbucks Promotion Unites to Rewards Tracker',
      'Redesign the Rewards Tracker Unites and Remote Controls pages',
      'Show district population and chat status indicators on invasion cards',
      'Add Setting to disable district indicators'
    ]
  },
  {
    version: '1.2.38',
    date: 'Oct 5, 2026',
    changes: [
      'Fix issue with unite reward notifications not showing',
      'Optimize image file sizes across the extension',
      'Improve Toon Tracker startup performance and notification permission handling'
    ]
  },
  {
    version: '1.2.37',
    date: 'Oct 3, 2026',
    changes: [
      'Fix mid-round Defense Down updates in the Facilities Calculator for Club Presidents',
      'Fix Railroad cancellation with other Traps',
      'Fix Trap and Lure accuracy bonuses',
      'Fix error fetching the Cavalcade last location on Firefox'
    ]
  },
  {
    version: '1.2.36',
    date: 'Sep 21, 2026',
    changes: [
      'Add custom ordering of Synced Toons in the Toon Tracker Toons page',
    ]
  },
  {
    version: '1.2.35',
    date: 'Sep 20, 2026',
    changes: [
      'Fixes to Cartoonival Cavalcade tracker banner refreshing and display logic',
    ]
  },
  {
    version: '1.2.34',
    date: 'Sep 20, 2026',
    changes: [
      'Add Cartoonival Cavalcade tracker banner',
    ]
  },
  {
    version: '1.2.33',
    date: 'Sep 16, 2026',
    changes: [
      'Fix accuracy calculations for Cog and Facilities Calculators',
      'Fix highlighting and overlaying in the Dark Mode theme'
    ]
  },
  {
    version: '1.2.32',
    date: 'Sep 14, 2026',
    changes: [
      'Add district status indicators to district selection menus',
      'Fix Bull Market status calculation for Coin Mints in the Facilities Calculator',
    ]
  },
  {
    version: '1.2.31',
    date: 'Sep 14, 2026',
    changes: [
      'Persist Group Filters across page refreshes and browser restarts',
      'Show district population and chat status indicators in Group Cards and Details'
    ]
  },
  {
    version: '1.2.28',
    date: 'Sep 13, 2026',
    changes: [
      'Fixes and minor adjustments to the Dark Mode theme',
    ]
  },
  {
    version: '1.2.27',
    date: 'Sep 12, 2026',
    changes: [
      'Fixes to gag accuracies in Cog and Facilities Calculator',
    ]
  },
  {
    version: '1.2.26',
    date: 'Sep 12, 2026',
    changes: [
      'Add Dark Mode for ToonHQ (temporary feature until official dark theme is available)',
      'Add right click option to open Toon images in Toontown Help styling app',
      'Add gag accuracies to the Gag Calculator and Facilities Calculators in the Shticker Book',
      'Improve Gag Calculator UI with better tooltips, spacing and controls'
    ]
  },
  {
    version: '1.2.25',
    date: 'Aug 21, 2026',
    changes: [
      'Redesign Recent Groups with cleaner navigation',
      'Fix invited group members failing to appear in history',
      'Paginate Stinky and Toony Toons lists',
      'Auto re-enable Quick Teleport five minutes after creating group'
    ]
  },
  {
    version: '1.2.24',
    date: 'Aug 20, 2026',
    changes: [
      'Fix Firefox specific issues with websocket connections',
    ]
  },
  {
    version: '1.2.23',
    date: 'Aug 20, 2026',
    changes: [
      'Fix Firefox specific issues with notifications permissions',
      'Simplify the reward notification settings toggle'
    ]
  },
  {
    version: '1.2.22',
    date: 'Aug 19, 2026',
    changes: [
      'Fix Toon Tracker setting showing incorrect initial state',
      'Fix districts and locations display in Quick Teleport'
    ]
  },
  {
    version: '1.2.21',
    date: 'Aug 19, 2026',
    changes: [
      'Add opt in desktop notifications for new rewards in Toon Tracker',
    ]
  },
  {
    version: '1.2.20',
    date: 'Aug 12, 2026',
    changes: [
      'Remember Quick Teleport destination and auto-delist preferences',
      'Add Quick Create mode when auto-delist is disabled',
      'Improve Toon location and boarding-group status checks'
    ]
  },
  {
    version: '1.2.19',
    date: 'Aug 10, 2026',
    changes: [
      'Add Quick Teleport feature to Groups Tab in Sidebar',
    ]
  },
  {
    version: '1.2.18',
    date: 'Aug 3, 2026',
    changes: [
      'Fix background task refresh logic to allow more reliable auto updates.',
      'Fix Mint defense down calculation logic',
      'Expand truncated toon notes on hover'
    ]
  },
  {
    version: '1.2.17',
    date: 'July 26, 2026',
    changes: [
      'Fix damage calculations for bonuses in cogs, facilities and boilers.'
    ]
  },
  {
    version: '1.2.16',
    date: 'July 20, 2026',
    changes: [
      'Update Gag Calculator UI',
      'Fix auto refresh of ToonHQ tabs',
    ]
  },
  {
    version: '1.2.15',
    date: 'July 19, 2026',
    changes: [
      'Add Gag Calculator to Shticker Book',
    ]
  },
  {
    version: '1.2.14',
    date: 'July 18, 2026',
    changes: [
      'Fix non-synced toons not saving to group history.',
      'Setting to swap sidebar and shticker book positions.',
      'Add auto reload of inactive ToonHQ tabs',
      'Add laff update broadcasting and improve toon display in sidebar',
      'Update Boiler Calculator meltdown styling',
      'Fix Tracker Tab for new installs',
      'Add the Gag Calculator to the Shticker Book'
    ]
  },
  {
    version: '1.2.13',
    date: 'July 4, 2026',
    changes: [
      'Bug fixes for synced toon lists and notes',
      'Update padding for headers in History and Toon tabs in sidebar'
    ]
  },
  {
    version: '1.2.12',
    date: 'July 4, 2026',
    changes: [
      'Fix display sizes of Toon sections in Sidebar',
    ]
  },
  {
    version: '1.2.11',
    date: 'July 4, 2026',
    changes: [
      'Fix Cog Calculator for Mint bonus damages and update gag titles',
      'Allow data imports to merge with existing data',
      'Sync lists and notes between browser profiles'
    ]
  },
  {
    version: '1.2.10',
    date: 'June 29, 2026',
    changes: [
      'Add ability to import and export saved extension data',
      'Consolidate delete data buttons to a single modal'
    ]
  },
  {
    version: '1.2.9',
    date: 'June 28, 2026',
    changes: [
      'Update CEO and CJ Tiers tooltips',
      'Fix bug in Cog Calculator for DA Offices'
    ]
  },
  {
    version: '1.2.8',
    date: 'June 28, 2026',
    changes: [
      'Improved CEO Tier tooltips',
      'Update DA Office and Cog Colf Course Calculators to reflect changes for ttr-live-v4.4.0'
    ]
  },
  {
    version: '1.2.7',
    date: 'June 27, 2026',
    changes: [
      'Update CEO Pink Slip counts to match the updated rewards for ttr-live-v4.4.0'
    ]
  },
  {
    version: '1.2.6',
    date: 'June 9, 2026',
    changes: [
      'View all synced toon details in Toon Tracker - Toons subtab'
    ]
  },
  {
    version: '1.2.5',
    date: 'June 1, 2026',
    changes: [
      'Firefox compatibility fixes'
    ]
  },
  {
    version: '1.2.4',
    date: 'May 31, 2026',
    changes: [
      'Display Toony and Stinky toon counts on group cards with optional highlighting'
    ]
  },
  {
    version: '1.2.3',
    date: 'May 22, 2026',
    changes: [
      'Allow setting Toon Tracker settings from the extension popup',
      'Allow Toon Tracker to connect as long as browser is open',
      'Update colors on Toon Tracker rewards',
      'Show recent rewards stats for past day, 7 days and 30 days'
    ]
  },
  {
    version: '1.2.2',
    date: 'Apr 24, 2026',
    changes: [
      '[New Feature] Recent Rewards Analytics in Toon Tracker',
      '[Bug Fix] Fix Remote logic in Cog Calculator',
    ]
  },
  {
    version: '1.2.1',
    date: 'Apr 17, 2026',
    changes: [
      '[UI] Add Sort Option to SOS grid in Toon Tracker tab',
      '[Bug Fix] Properly reset Cog Calculator cogs when clearing facility presets'
    ]
  },
  {
    version: '1.2.0',
    date: 'Apr 15, 2026',
    changes: [
      '[Major Update] Toon Tracker Implementation!',
      '[New Feature] Sync ToonHQ+ with your game and track your toons tasks, suits and rewards in real time',
      '[New Feature] Cog Battle Calculator',
      '[UI] Boss tier info in Shticker Book',
      '[UI] About section in Shticker Book'
    ]
  },
  {
    version: '1.1.8',
    date: 'Apr 4, 2026',
    changes: [
      '[UI] Feedback section in extension info'
    ]
  },
  {
    version: '1.1.7',
    date: 'Apr 3, 2026',
    changes: [
      '[UI] Detailed group names in the sidebar history tab'
    ]
  },
  {
    version: '1.1.6',
    date: 'Apr 3, 2026',
    changes: [
      '[New Feature] Show levels required to reach the next tier in current CEO/CJ group',
      '[Bug Fix] Fixed rounding error in Boss Tier calculations'
    ]
  },
  {
    version: '1.1.5',
    date: 'Mar 30, 2026',
    changes: [
      '[Performance] Paginated search results for toons',
      '[Performance] Reduced memory usage across the extension'
    ]
  },
  {
    version: '1.1.4',
    date: 'Mar 30, 2026',
    changes: [
      '[UI] Display merits counts for Field Offices'
    ]
  },
  {
    version: '1.1.3',
    date: 'Mar 29, 2026',
    changes: [
      '[New Feature] Allow notes for "Neutral Toons" (Toons not marked as Toony or Stinky)',
      '[UI] Collapsible Toon List sections to reduce clutter'
    ]
  },
  {
    version: '1.1.2',
    date: 'Mar 26, 2026',
    changes: [
      '[Performance] Performance improvements'
    ]
  },
  {
    version: '1.1.1',
    date: 'Mar 26, 2026',
    changes: [
      '[New Feature] Search bar to find recent toons'
    ]
  },
  {
    version: '1.1.0',
    date: 'Mar 26, 2026',
    changes: [
      '[Major Update] Initial Shticker Book implementation!',
      '[New Feature] Facilities Info in Shticker Book',
      '[New Feature] Field Offices Info in Shticker Book',
      '[New Feature] Boiler Calculator in Shticker Book'
    ]
  },
  {
    version: '1.0.9',
    date: 'Mar 23, 2026',
    changes: [
      '[UI] Facilities rewards in group details'
    ]
  },
  {
    version: '1.0.8',
    date: 'Mar 21, 2026',
    changes: [
      '[Performance] Minor performance improvements'
    ]
  },
  {
    version: '1.0.7',
    date: 'Mar 21, 2026',
    changes: [
      '[New Feature] Toon details tooltips when hovering over toons in the sidebar',
    ]
  },
  {
    version: '1.0.6',
    date: 'Mar 20, 2026',
    changes: [
      '[UI] Minor UI improvements'
    ]
  },
  {
    version: '1.0.5',
    date: 'Mar 12, 2026',
    changes: [
      '[UI] Minor bug fixes and UI improvements'
    ]
  },
  {
    version: '1.0.4',
    date: 'Mar 11, 2026',
    changes: [
      '[Privacy] Reduce permission scope for better privacy',
      '[UI] Minor bug fixes and UI improvements'
    ]
  },
  {
    version: '1.0.3',
    date: 'Mar 10, 2026',
    changes: [
      '[New Feature] Navigation bar customization'
    ]
  },
  {
    version: '1.0.2',
    date: 'Mar 10, 2026',
    changes: [
      '[UI] Minor bug fixes and UI improvements'
    ]
  },
  {
    version: '1.0.1',
    date: 'Mar 10, 2026',
    changes: [
      '[Performance] Minor performance improvements',
      '[UI] Minor UI improvements'
    ]
  },
  {
    version: '1.0.0',
    date: 'Mar 7, 2026',
    changes: [
      '[Major Update] Initial release of ToonHQ+ extension!',
      '[New Feature] CEO and CJ Tier Calculator',
      '[New Feature] Toony and Stinky lists for toons',
      '[New Feature] Notes for toons'
    ]
  }
];
