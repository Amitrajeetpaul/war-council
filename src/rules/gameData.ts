/**
 * Rule-engine game data.
 *
 * Two kinds of facts live here:
 *  - MECHANICS (what a defense can hit, what a troop prefers to target). These are stable across game
 *    versions; `conf: 'Verified'` means at least one readable public source agreed.
 *  - HOUSING SPACE per unit. Widely known but version dependent, so marked 'Estimated'.
 * Anything that changes by version and by player (army/spell CAPACITY, unit LEVELS) is NOT hard-coded:
 * it comes from the player's own village data.
 */
import { GAME_DATA } from './gameData.generated.ts';

export type Conf = 'Verified' | 'Estimated';
export type TroopRole = 'tank' | 'breaker' | 'ranged' | 'melee' | 'loot' | 'air' | 'support' | 'splash';
export type Prefers = 'defenses' | 'walls' | 'resources' | 'nearest';

export interface TroopRule {
  name: string;
  housing: number;
  air: boolean;
  prefers: Prefers;
  role: TroopRole;
  conf: Conf;
  /** Town Hall level where it becomes available (from the game data). */
  unlockTH?: number | null;
}

const T = (name: string, housing: number, air: boolean, prefers: Prefers, role: TroopRole, conf: Conf = 'Estimated'): TroopRule => ({ name, housing, air, prefers, role, conf });

export const TROOPS: TroopRule[] = [
  T('Barbarian', 1, false, 'nearest', 'melee', 'Verified'),
  T('Archer', 1, false, 'nearest', 'ranged', 'Verified'),
  T('Goblin', 1, false, 'resources', 'loot', 'Verified'),
  T('Giant', 5, false, 'defenses', 'tank', 'Verified'),
  T('Wall Breaker', 2, false, 'walls', 'breaker', 'Verified'),
  T('Balloon', 5, true, 'defenses', 'air'),
  T('Wizard', 4, false, 'nearest', 'splash'),
  T('Healer', 14, true, 'nearest', 'support'),
  T('Dragon', 20, true, 'nearest', 'air'),
  T('P.E.K.K.A', 25, false, 'nearest', 'tank'),
  T('Minion', 2, true, 'nearest', 'air'),
  T('Hog Rider', 5, false, 'defenses', 'tank'),
  T('Valkyrie', 8, false, 'nearest', 'melee'),
  T('Golem', 30, false, 'defenses', 'tank'),
];

export const SPELLS: Array<{ name: string; housing: number }> = [
  { name: 'Lightning', housing: 1 },
  { name: 'Healing', housing: 2 },
  { name: 'Rage', housing: 2 },
  { name: 'Jump', housing: 2 },
  { name: 'Freeze', housing: 1 },
];

export interface DefenseRule {
  ground: boolean;
  air: boolean;
  splash: boolean;
  /** Relative danger to attacking troops it can hit. */
  weight: number;
  /** Hits every side of the base (Eagle Artillery). */
  global?: boolean;
  conf: Conf;
}

export const DEFENSES: Record<string, DefenseRule> = {
  Cannon: { ground: true, air: false, splash: false, weight: 1.0, conf: 'Verified' },
  'Archer Tower': { ground: true, air: true, splash: false, weight: 1.1, conf: 'Verified' },
  Mortar: { ground: true, air: false, splash: true, weight: 1.3, conf: 'Verified' },
  'Wizard Tower': { ground: true, air: true, splash: true, weight: 1.6, conf: 'Verified' },
  'Air Defense': { ground: false, air: true, splash: false, weight: 2.0, conf: 'Verified' },
  'Bomb Tower': { ground: true, air: false, splash: true, weight: 1.2, conf: 'Verified' },
  'Hidden Tesla': { ground: true, air: true, splash: false, weight: 1.5, conf: 'Estimated' },
  'X-Bow': { ground: true, air: false, splash: false, weight: 2.0, conf: 'Verified' },
  'Inferno Tower': { ground: true, air: true, splash: false, weight: 2.5, conf: 'Estimated' },
  Scattershot: { ground: true, air: true, splash: true, weight: 2.5, conf: 'Estimated' },
  Monolith: { ground: true, air: true, splash: false, weight: 2.5, conf: 'Estimated' },
  'Eagle Artillery': { ground: true, air: true, splash: true, weight: 3.0, global: true, conf: 'Estimated' },
  'Air Sweeper': { ground: false, air: true, splash: false, weight: 0.5, conf: 'Verified' },
  'Clan Castle range': { ground: true, air: true, splash: false, weight: 1.5, conf: 'Estimated' },
};

const norm = (s: string) => s.toLowerCase().replace(/\bspell\b/g, '').replace(/[^a-z0-9. ]/g, '').trim();

export function findTroop(name: string): TroopRule | undefined {
  const n = norm(name);
  return TROOPS.find((t) => norm(t.name) === n || n === t.name.toLowerCase());
}
export function findSpell(name: string) {
  const n = norm(name);
  return SPELLS.find((s) => norm(s.name) === n);
}
export const normalizeUnitName = norm;

// ---------- Real game data (clash-of-clans-data, MIT). Overrides the estimates above. ----------
const DATA: any = GAME_DATA;
export const GAME_DATA_SOURCE = DATA.source as { package: string; version: string; license: string; url: string; note: string };

for (const t of TROOPS) {
  const d = DATA.troops[t.name];
  if (d) {
    t.housing = d.housing;
    t.unlockTH = d.unlockTH;
    t.conf = 'Verified';
  }
}
for (const sp of SPELLS as Array<{ name: string; housing: number; unlockTH?: number | null }>) {
  const d = DATA.spells[sp.name];
  if (d) {
    sp.housing = d.housing;
    sp.unlockTH = d.unlockTH;
  }
}
for (const [name, rule] of Object.entries(DEFENSES)) {
  const d = DATA.defenses[name];
  if (d) {
    rule.ground = d.targets !== 'air';
    rule.air = d.targets !== 'ground';
    rule.conf = 'Verified';
  }
}

const atTH = (table: Record<string, number>, th: number | null): number | null => {
  if (th === null || th < 1) return null;
  const v = table[String(Math.min(th, DATA.maxTownHall))];
  return typeof v === 'number' ? v : null;
};
/** The most troop housing space any player can have at this Town Hall. */
export const maxArmyCapacity = (th: number | null) => atTH(DATA.armyCapacityByTH, th);
export const maxSpellCapacity = (th: number | null) => atTH(DATA.spellCapacityByTH, th);
export const clanCastleCapacity = (th: number | null) => atTH(DATA.clanCastleByTH, th);
/** Town Hall level where a troop/spell becomes available, or null if unknown. */
export const troopUnlockTH = (name: string): number | null => {
  const t = findTroop(name);
  return t?.unlockTH ?? DATA.troops[name]?.unlockTH ?? null;
};
export const spellUnlockTH = (name: string): number | null => DATA.spells[name.replace(/ Spell$/i, '')]?.unlockTH ?? null;
/** How many of a defense exist at a Town Hall (0 if none). */
export const defenseCountAt = (name: string, th: number): number => DATA.defenses[name]?.countsByTH?.[String(Math.min(th, DATA.maxTownHall))] ?? 0;
