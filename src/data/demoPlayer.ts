import type { PlayerData, PlayerUnitEntry } from '../types/warCouncil';
import { DEFAULT_PLAYER_DATA } from './villageCodeMap';
import recording from './demoRecording.json';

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

export const DEMO_BASE_IMAGE = '/demo-base.jpg';

/** The stored result for the demo photo, so the demo never depends on the network or API quota. */
export const DEMO_RECORDING = recording as unknown as {
  report: import('../types/warCouncil').ScoutReport;
  plan: import('../types/warCouncil').AttackPlan;
  tortoise: import('../types/warCouncil').TortoiseCheckResult;
  messages: import('../types/warCouncil').CouncilMessage[];
};

export const hasDemoRecording = () =>
  Array.isArray(DEMO_RECORDING?.messages) && DEMO_RECORDING.messages.length > 0 && Boolean(DEMO_RECORDING.plan);

/** Open the app with ?record to run the demo live and re-record it (local dev only). */
export const isRecordMode = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('record');

export const shouldReplayDemo = () => hasDemoRecording() && !isRecordMode();
