import type { PlayerData, PlayerUnitEntry } from '../types/warCouncil';
import { DEFAULT_PLAYER_DATA } from './villageCodeMap';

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
