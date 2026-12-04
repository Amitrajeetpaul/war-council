import type { KnowledgeCategory, KnowledgeEntry } from '../types/warCouncil';

export const KNOWLEDGE_CATEGORIES: Array<{
  id: KnowledgeCategory;
  label: string;
  description: string;
}> = [
  { id: 'troops', label: 'Troops', description: 'Elixir, Dark Elixir, and Super troops' },
  { id: 'spells', label: 'Spells', description: 'Elixir and Dark Elixir spells' },
  { id: 'siege machines', label: 'Siege Machines', description: 'Workshop siege machines' },
  { id: 'heroes', label: 'Heroes', description: 'Hero stats and upgrade availability' },
  { id: 'pets', label: 'Pets', description: 'Hero pets and companion abilities' },
  { id: 'equipment', label: 'Equipment', description: 'Blacksmith hero equipment and ore costs' },
  { id: 'defences', label: 'Defences', description: 'Key base defences, ranges and targets' },
  { id: 'traps', label: 'Traps', description: 'Common trap placements and triggers' },
  { id: 'buildings', label: 'Buildings', description: 'Laboratory, Hero Hall, Blacksmith, Storages' },
  { id: 'magic items', label: 'Magic Items', description: 'Books, Hammers, Potions and Runes' },
  { id: 'resources', label: 'Resources', description: 'Storage caps and Blacksmith ore caps' },
  { id: 'capacities', label: 'Capacities', description: 'Army Camp, Spell and Clan Castle capacities' },
  { id: 'war rules', label: 'War Rules', description: 'Clan War and Clan War League rules' },
  { id: 'strategies', label: 'Strategies', description: 'Attack plans, funneling methods and counters' },
];

/**
 * Starter sample entries across every category.
 * Every starter entry is strictly marked "Unconfirmed" and leaves unknown numeric
 * values as null so the app never invents stats. Users confirm entries after
 * verifying against in-game info screens or official release notes.
 */
export const STARTER_KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: 'troop-dragon-sample',
    category: 'troops',
    name: 'Dragon',
    aliases: ['Drag'],
    tags: ['air', 'splash', 'main-army'],
    facts: {
      level: null,
      housingSpace: null,
      targetType: 'ground and air',
      damageType: 'area splash',
      upgradeCost: null,
      upgradeTimeHours: null,
    },
    appliesTo: 'Enter your Town Hall / Dragon level',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'troop-balloon-sample',
    category: 'troops',
    name: 'Balloon',
    aliases: ['Loon', 'Loons'],
    tags: ['air', 'defence-targeting', 'coconut-loon'],
    facts: {
      level: null,
      housingSpace: null,
      preferredTarget: 'defences',
      damageType: 'area splash',
    },
    appliesTo: 'Enter your Balloon level',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'spell-rage-sample',
    category: 'spells',
    name: 'Rage Spell',
    aliases: ['Rage'],
    tags: ['buff', 'core-push'],
    facts: {
      level: null,
      spellSpace: null,
      radiusTiles: null,
      durationSeconds: null,
    },
    appliesTo: 'Enter your Rage Spell level',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'spell-freeze-sample',
    category: 'spells',
    name: 'Freeze Spell',
    aliases: ['Freeze'],
    tags: ['control', 'inferno-counter', 'scattershot-counter'],
    facts: {
      level: null,
      spellSpace: null,
      freezeDurationSeconds: null,
    },
    appliesTo: 'Enter your Freeze Spell level',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'siege-battle-blimp-sample',
    category: 'siege machines',
    name: 'Battle Blimp',
    aliases: ['Blimp'],
    tags: ['air', 'town-hall-snipe', 'siege'],
    facts: {
      level: null,
      housingSpace: 1,
      preferredTarget: 'Town Hall',
    },
    appliesTo: 'Workshop unlocked',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'hero-archer-queen-sample',
    category: 'heroes',
    name: 'Archer Queen',
    aliases: ['AQ', 'Queen'],
    tags: ['hero', 'ranged', 'funnel', 'queen-walk'],
    facts: {
      level: null,
      rangeTiles: null,
      upgradeTimeHours: null,
      targetType: 'ground and air',
    },
    appliesTo: 'Enter your Hero Hall / AQ level',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'pet-phoenix-sample',
    category: 'pets',
    name: 'Phoenix',
    aliases: ['Bird'],
    tags: ['pet', 'hero-revive'],
    facts: {
      level: null,
      invulnerabilitySeconds: null,
    },
    appliesTo: 'Pet House unlocked',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'equipment-eternal-tome-sample',
    category: 'equipment',
    name: 'Eternal Tome',
    aliases: ['Warden Tome'],
    tags: ['equipment', 'invincibility', 'grand-warden'],
    facts: {
      level: null,
      durationSeconds: null,
      shinyOreCost: null,
      glowyOreCost: null,
    },
    appliesTo: 'Blacksmith',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'defence-air-defense-L1',
    category: 'defences',
    name: 'Air Defense',
    aliases: ['AD'],
    tags: ['anti-air'],
    facts: {
      level: 1,
      range: null,
      damagePerSecond: null,
      targets: 'air',
    },
    appliesTo: 'level 1',
    source: 'In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'defence-scattershot-sample',
    category: 'defences',
    name: 'Scattershot',
    aliases: ['Scatter'],
    tags: ['splash', 'high-threat', 'blind-spot'],
    facts: {
      level: null,
      minRangeTiles: null,
      maxRangeTiles: null,
      targets: 'ground and air',
    },
    appliesTo: 'Town Hall 13+',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'defence-inferno-tower-sample',
    category: 'defences',
    name: 'Inferno Tower',
    aliases: ['Inferno', 'IT'],
    tags: ['single-target', 'multi-target', 'high-threat'],
    facts: {
      level: null,
      rangeTiles: null,
      modes: 'Single or Multi',
      targets: 'ground and air',
    },
    appliesTo: 'Town Hall 10+',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'trap-seeking-air-mine-sample',
    category: 'traps',
    name: 'Seeking Air Mine',
    aliases: ['SAM', 'Black Mine'],
    tags: ['air-trap', 'healer-counter', 'dragon-counter'],
    facts: {
      triggerRadiusTiles: null,
      damage: null,
      commonPlacement: 'Outside Air Defenses and direct air entry lanes',
    },
    appliesTo: 'Check in-game trap info',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'building-laboratory-sample',
    category: 'buildings',
    name: 'Laboratory',
    aliases: ['Lab'],
    tags: ['upgrades', 'research', 'bottleneck'],
    facts: {
      priorityNote: 'Keep Laboratory researching continuously to avoid bottlenecking troop levels',
      upgradeCost: null,
    },
    appliesTo: 'All Town Halls',
    source: 'Starter template — verify in-game',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'building-hero-hall-blacksmith-sample',
    category: 'buildings',
    name: 'Hero Hall & Blacksmith',
    aliases: ['Hero Hall', 'Blacksmith'],
    tags: ['heroes', 'equipment', 'ores'],
    facts: {
      heroHallRole: 'Determines maximum hero levels and active hero slots',
      blacksmithRole: 'Stores and upgrades hero equipment using Shiny, Glowy and Starry Ores',
    },
    appliesTo: 'All applicable Town Halls',
    source: 'Starter template — verify in-game',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'magic-item-book-heroes-sample',
    category: 'magic items',
    name: 'Book of Heroes',
    aliases: ['BoH'],
    tags: ['magic-item', 'hero-upgrade', 'war-prep'],
    facts: {
      effect: 'Instantly finishes an active hero upgrade',
      maxStack: null,
    },
    appliesTo: 'Any hero upgrade',
    source: 'Starter template — check In-game info screen',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'resource-storage-cap-sample',
    category: 'resources',
    name: 'Resource Storage Caps',
    aliases: ['Gold Storage', 'Elixir Storage', 'Ore Cap'],
    tags: ['storage', 'overflow', 'economy'],
    facts: {
      goldCap: null,
      elixirCap: null,
      darkElixirCap: null,
      shinyOreCap: null,
    },
    appliesTo: 'Enter your Town Hall storage caps',
    source: 'Starter template — check In-game storage screens',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'capacity-army-spell-cc-sample',
    category: 'capacities',
    name: 'Army, Spell & Clan Castle Capacities',
    aliases: ['Army Camp', 'Spell Factory', 'CC Capacity'],
    tags: ['capacity', 'verification'],
    facts: {
      army: null,
      spells: null,
      clanCastleTroops: null,
      clanCastleSpells: null,
      clanCastleSiege: null,
    },
    appliesTo: 'Enter your Town Hall capacities',
    source: 'Starter template — check In-game Army Overview',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'war-rule-cwl-heroes-sample',
    category: 'war rules',
    name: 'War & Clan War League Hero Availability',
    aliases: ['CWL', 'War Day', 'Hero Upgrade Rule'],
    tags: ['war', 'cwl', 'heroes'],
    facts: {
      upgradingHeroUsableInWar: false,
      ruleNote: 'Check current event modifiers; editable per war type in Village Planner.',
    },
    appliesTo: 'Clan War & Clan War League',
    source: 'Starter template — verify current game rules',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    id: 'strategy-two-edge-funnel-sample',
    category: 'strategies',
    name: 'Two-Edge Funnel Discipline',
    aliases: ['Funneling', 'Edge Clear'],
    tags: ['funnel', 'pathing', 'anti-drift'],
    facts: {
      advice: 'Clear outer buildings on both sides of the intended entry lane before deploying the core army.',
      commonMistake: 'Dropping main troops when only one flank is cleared causes troops to wrap around the outside.',
    },
    appliesTo: 'All Town Halls',
    source: 'Starter tactical guide — mark Confirmed once reviewed',
    gameVersion: '',
    lastChecked: '',
    status: 'Unconfirmed',
  },
  {
    "id": "def-cannon-early",
    "category": "defences",
    "name": "Cannon",
    "aliases": [],
    "tags": [
      "ground-only",
      "single-target",
      "early"
    ],
    "facts": {
      "targetType": "ground only",
      "cannotHit": "air troops",
      "level": null,
      "hitpoints": null,
      "damagePerSecond": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "def-mortar-early",
    "category": "defences",
    "name": "Mortar",
    "aliases": [],
    "tags": [
      "ground-only",
      "splash",
      "early"
    ],
    "facts": {
      "targetType": "ground only",
      "damageType": "area splash",
      "weakness": "has a minimum range; troops right next to it are not hit",
      "level": null,
      "damagePerSecond": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "def-archer-tower-early",
    "category": "defences",
    "name": "Archer Tower",
    "aliases": [],
    "tags": [
      "ground-and-air",
      "long-range",
      "early"
    ],
    "facts": {
      "targetType": "ground and air",
      "range": "long",
      "level": null,
      "damagePerSecond": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "def-wizard-tower-early",
    "category": "defences",
    "name": "Wizard Tower",
    "aliases": [],
    "tags": [
      "ground-and-air",
      "splash",
      "early"
    ],
    "facts": {
      "targetType": "ground and air",
      "damageType": "area splash",
      "dangerousTo": "clumped Barbarians, Archers and Goblins",
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "def-air-defense-early",
    "category": "defences",
    "name": "Air Defense",
    "aliases": [],
    "tags": [
      "air-only",
      "early"
    ],
    "facts": {
      "targetType": "air only",
      "cannotHit": "ground troops",
      "dangerousTo": "Balloons and Dragons",
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "def-hidden-tesla-early",
    "category": "defences",
    "name": "Hidden Tesla",
    "aliases": [],
    "tags": [
      "hidden",
      "ground-and-air",
      "early"
    ],
    "facts": {
      "ruleNote": "Stays hidden until troops come in range; treat unseen pockets as Unsure.",
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "def-bomb-tower-early",
    "category": "defences",
    "name": "Bomb Tower",
    "aliases": [],
    "tags": [
      "ground-only",
      "splash",
      "death-damage",
      "early"
    ],
    "facts": {
      "ruleNote": "Explodes with damage when destroyed; keep weak troops back after it falls.",
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "buildings-storages-early",
    "category": "buildings",
    "name": "Gold, Elixir and Dark Elixir Storages",
    "aliases": [],
    "tags": [
      "loot",
      "storage",
      "early"
    ],
    "facts": {
      "advice": "Storages hold most lootable resources; Goblins prefer resource buildings.",
      "ruleNote": "Storage-heavy sides are common loot targets; confirm in-game."
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "troop-giant-early",
    "category": "troops",
    "name": "Giant",
    "aliases": [],
    "tags": [
      "ground",
      "tank",
      "early"
    ],
    "facts": {
      "preferredTarget": "defences",
      "housingSpace": null,
      "level": null,
      "ruleNote": "Soaks defence fire while other troops follow."
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "troop-wall-breaker-early",
    "category": "troops",
    "name": "Wall Breaker",
    "aliases": [],
    "tags": [
      "ground",
      "support",
      "early"
    ],
    "facts": {
      "preferredTarget": "walls",
      "housingSpace": null,
      "level": null,
      "ruleNote": "Opens compartments so Giants and Barbarians can path inside."
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "troop-barbarian-early",
    "category": "troops",
    "name": "Barbarian",
    "aliases": [],
    "tags": [
      "ground",
      "cheap",
      "early"
    ],
    "facts": {
      "preferredTarget": "nearest building",
      "housingSpace": null,
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "troop-archer-early",
    "category": "troops",
    "name": "Archer",
    "aliases": [],
    "tags": [
      "ground",
      "ranged",
      "early"
    ],
    "facts": {
      "preferredTarget": "nearest building",
      "targetType": "ground and air",
      "housingSpace": null,
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "troop-goblin-early",
    "category": "troops",
    "name": "Goblin",
    "aliases": [],
    "tags": [
      "ground",
      "fast",
      "loot",
      "early"
    ],
    "facts": {
      "preferredTarget": "resource buildings",
      "housingSpace": null,
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "troop-balloon-early",
    "category": "troops",
    "name": "Balloon",
    "aliases": [],
    "tags": [
      "air",
      "early"
    ],
    "facts": {
      "preferredTarget": "defences",
      "weakness": "Air Defenses and Archer Towers",
      "housingSpace": null,
      "level": null
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "strategy-early-giant-wb",
    "category": "strategies",
    "name": "Giants + Wall Breakers + Archers",
    "aliases": [],
    "tags": [
      "early",
      "funnel",
      "ground"
    ],
    "facts": {
      "advice": "Drop Giants on the side with the fewest Wizard Towers and Mortars, send Wall Breakers into the first wall layer, then Archers and Barbarians behind the Giants.",
      "commonMistake": "Dropping everything at once lets troops chase outer buildings instead of reaching the core."
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "strategy-early-mortar-range",
    "category": "strategies",
    "name": "Beating Mortar Splash",
    "aliases": [],
    "tags": [
      "early",
      "mortar",
      "spacing"
    ],
    "facts": {
      "advice": "Spread low-HP troops across several drop points and keep them away from clustered fire; push Giants first so the Mortar hits a tank.",
      "commonMistake": "Stacking Archers or Barbarians in one spot lets one Mortar or Wizard Tower wipe them."
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
  {
    "id": "strategy-early-air-defense-check",
    "category": "strategies",
    "name": "Check Air Defenses Before Using Balloons",
    "aliases": [],
    "tags": [
      "early",
      "air",
      "risk"
    ],
    "facts": {
      "advice": "Count Air Defenses and Archer Towers on the attack side. If they are close together, prefer a ground army or clear them first.",
      "commonMistake": "Sending Balloons into the side with several anti-air defences."
    },
    "appliesTo": "Early Town Halls (about TH3-TH8)",
    "source": "General game knowledge \u2014 verify on the in-game info screen",
    "gameVersion": "",
    "lastChecked": "",
    "status": "Unconfirmed"
  },
];
