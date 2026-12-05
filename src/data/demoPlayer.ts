import type { PlayerData, PlayerUnitEntry } from '../types/warCouncil';
import { DEFAULT_PLAYER_DATA } from './villageCodeMap';
import recording from './demoRecording.json';
import recording2 from './demoRecording2.json';
import recording3 from './demoRecording3.json';
import { maxArmyCapacity, maxSpellCapacity } from '../rules/gameData';

const u = (name: string, level: number): PlayerUnitEntry => ({
  key: name.toLowerCase().replace(/\s+/g, '_'),
  name,
  level,
  unlocked: true,
});

/**
 * Sample Town Hall 5 army used ONLY by the live demo base.
 * Levels are sample values, not game-verified. Never saved over the player's real data.
 */
export const DEMO_TH5_PLAYER: PlayerData = {
  ...DEFAULT_PLAYER_DATA,
  townHall: 5,
  playerName: 'Demo Commander',
  lastUpdated: new Date().toISOString(),
  sourceNote: 'Sample Town Hall 5 army for the live demo (editable, not game-verified)',
  troops: [
    u('Barbarian', 3),
    u('Archer', 3),
    u('Giant', 3),
    u('Wall Breaker', 2),
    u('Goblin', 2),
    u('Balloon', 2),
  ],
  spells: [u('Lightning Spell', 2), u('Healing Spell', 2)],
  siegeMachines: [],
  heroes: [],
  pets: [],
  equipment: [],
};

/** Sample Town Hall 12 army for the second demo base (sample levels, not game-verified). */
export const DEMO_TH12_PLAYER: PlayerData = {
  ...DEFAULT_PLAYER_DATA,
  townHall: 12,
  playerName: 'Demo Commander',
  lastUpdated: new Date().toISOString(),
  sourceNote: 'Sample Town Hall 12 army for the live demo (editable, not game-verified)',
  armyCapacity: maxArmyCapacity(12),
  spellCapacity: maxSpellCapacity(12),
  troops: [
    u('Barbarian', 8), u('Archer', 8), u('Giant', 9), u('Wall Breaker', 8), u('Balloon', 7), u('Wizard', 8),
    u('Healer', 5), u('Dragon', 6), u('P.E.K.K.A', 6), u('Minion', 7), u('Hog Rider', 8), u('Valkyrie', 6), u('Golem', 5),
  ],
  spells: [u('Lightning Spell', 7), u('Healing Spell', 7), u('Rage Spell', 5), u('Jump Spell', 3), u('Freeze Spell', 6)],
  siegeMachines: [],
  heroes: [],
  pets: [],
  equipment: [],
};

/** Sample Town Hall 7 army for the third demo base (sample levels, not game-verified). */
export const DEMO_TH7_PLAYER: PlayerData = {
  ...DEFAULT_PLAYER_DATA,
  townHall: 7,
  playerName: 'Demo Commander',
  lastUpdated: new Date().toISOString(),
  sourceNote: 'Sample Town Hall 7 army for the live demo (editable, not game-verified)',
  armyCapacity: maxArmyCapacity(7),
  spellCapacity: maxSpellCapacity(7),
  troops: [
    u('Barbarian', 6), u('Archer', 6), u('Giant', 6), u('Goblin', 5), u('Wall Breaker', 5), u('Balloon', 5),
    u('Wizard', 5), u('Healer', 3), u('Dragon', 3), u('Minion', 5), u('Hog Rider', 5),
  ],
  spells: [u('Lightning Spell', 5), u('Healing Spell', 5), u('Rage Spell', 3)],
  siegeMachines: [],
  heroes: [],
  pets: [],
  equipment: [],
};

type Recording = {
  report: import('../types/warCouncil').ScoutReport;
  plan: import('../types/warCouncil').AttackPlan;
  tortoise: import('../types/warCouncil').TortoiseCheckResult;
  messages: import('../types/warCouncil').CouncilMessage[];
};

export interface DemoBase {
  id: string;
  label: string;
  blurb: string;
  imageUrl: string;
  player: PlayerData;
  /** The stored result for this photo, so the demo never depends on the network or API quota. */
  recording: Recording;
}

export const DEMOS: DemoBase[] = [
  { id: 'th5', label: 'Town Hall 5 base', blurb: 'A small early-game base', imageUrl: '/demo-base.jpg', player: DEMO_TH5_PLAYER, recording: recording as unknown as Recording },
  { id: 'th7', label: 'Town Hall 7 base', blurb: 'A mid-level base', imageUrl: '/demo-base-3.jpg', player: DEMO_TH7_PLAYER, recording: recording3 as unknown as Recording },
  { id: 'th12', label: 'Town Hall 12 base', blurb: 'A large high-level base', imageUrl: '/demo-base-2.jpg', player: DEMO_TH12_PLAYER, recording: recording2 as unknown as Recording },
];

export const getDemo = (id?: string | null): DemoBase => DEMOS.find((d) => d.id === id) ?? DEMOS[0];

export const hasDemoRecording = (d: DemoBase) =>
  Array.isArray(d.recording?.messages) && d.recording.messages.length > 0 && Boolean(d.recording.plan);

/** Open the app with ?record&demo=<id> to run a demo live and re-record it (local dev only). */
export const isRecordMode = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('record');

export const shouldReplayDemo = (d: DemoBase) => hasDemoRecording(d) && !isRecordMode();

/** Demos that are ready to show (recorded), or all of them while recording. */
export const availableDemos = () => (isRecordMode() ? DEMOS : DEMOS.filter(hasDemoRecording));
