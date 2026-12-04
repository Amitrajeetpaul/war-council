import type { AttackGoal, BaseMarker } from '../types/warCouncil';
import { DEFENSES, defenseCountAt } from './gameData.ts';

export type Side = 'north' | 'south' | 'east' | 'west';
const SIDES: Side[] = ['north', 'south', 'east', 'west'];
const DIR: Record<Side, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

export interface BaseAnalysis {
  center: { x: number; y: number };
  /** Danger to GROUND troops entering from each side (higher = harder). */
  groundThreat: Record<Side, number>;
  /** Danger to AIR troops entering from each side. */
  airThreat: Record<Side, number>;
  splash: Record<Side, number>;
  /** How much loot (storages) sits toward each side. */
  storage: Record<Side, number>;
  /** 0..1: how close the Town Hall is to each edge (1 = right at the edge). */
  thProximity: Record<Side, number>;
  /** Sides sorted easiest to hardest for ground troops. */
  groundOrder: Side[];
  airOrder: Side[];
  defenseCount: number;
  antiAirCount: number;
  storageCount: number;
  recommendedGroundEntry: Side;
  recommendedAirEntry: Side;
  summary: string;
}

export function analyzeBase(markers: BaseMarker[]): BaseAnalysis {
  const th = markers.find((m) => m.type === 'Town Hall');
  const center = th ? { x: th.x, y: th.y } : markers.length ? { x: avg(markers.map((m) => m.x)), y: avg(markers.map((m) => m.y)) } : { x: 0.5, y: 0.5 };
  const zero = (): Record<Side, number> => ({ north: 0, south: 0, east: 0, west: 0 });
  const ground = zero();
  const air = zero();
  const splash = zero();
  const storage = zero();
  let defenseCount = 0;
  let antiAir = 0;
  let storageCount = 0;

  for (const m of markers) {
    const type = String(m.type);
    if (type === 'Storage') {
      storageCount += 1;
      const sx = m.x - center.x;
      const sy = m.y - center.y;
      const sl = Math.hypot(sx, sy);
      for (const sd of SIDES) storage[sd] += sl < 0.04 ? 0.5 : Math.max(0, (sx * DIR[sd][0] + sy * DIR[sd][1]) / sl);
    }
    const rule = DEFENSES[type];
    if (!rule) continue;
    defenseCount += 1;
    if (rule.air) antiAir += 1;
    const dx = m.x - center.x;
    const dy = m.y - center.y;
    const len = Math.hypot(dx, dy);
    for (const s of SIDES) {
      // Share of this defense that covers side s: 1 when it sits straight toward s, 0 when behind the core.
      const share = rule.global ? 1 : len < 0.04 ? 0.5 : Math.max(0, (dx * DIR[s][0] + dy * DIR[s][1]) / len);
      if (rule.ground) ground[s] += rule.weight * share;
      if (rule.air) air[s] += rule.weight * share;
      if (rule.splash && rule.ground) splash[s] += rule.weight * share;
    }
  }

  const order = (r: Record<Side, number>) => [...SIDES].sort((a, b) => r[a] - r[b]);
  const groundOrder = order(ground);
  const airOrder = order(air);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return {
    center,
    groundThreat: Object.fromEntries(SIDES.map((s) => [s, r1(ground[s])])) as Record<Side, number>,
    airThreat: Object.fromEntries(SIDES.map((s) => [s, r1(air[s])])) as Record<Side, number>,
    splash: Object.fromEntries(SIDES.map((s) => [s, r1(splash[s])])) as Record<Side, number>,
    groundOrder,
    airOrder,
    defenseCount,
    antiAirCount: antiAir,
    storageCount,
    storage: Object.fromEntries(SIDES.map((sd) => [sd, r1(storage[sd])])) as Record<Side, number>,
    thProximity: {
      north: r1(1 - center.y),
      south: r1(center.y),
      west: r1(1 - center.x),
      east: r1(center.x),
    } as Record<Side, number>,
    recommendedGroundEntry: groundOrder[0],
    recommendedAirEntry: airOrder[0],
    summary: `Easiest ground entry: ${groundOrder[0]} (threat ${r1(ground[groundOrder[0]])}) then ${groundOrder[1]}. Hardest: ${groundOrder[3]} (${r1(ground[groundOrder[3]])}). Anti-air defenses: ${antiAir}. Easiest air entry: ${airOrder[0]}.`,
  };
}

/**
 * Sides ordered best-first for the goal.
 *  loot: easy side that also points at the storages.
 *  trophies: easy side that is close to the Town Hall (a quick Town Hall star).
 *  war: simply the easiest side (a full 3-star needs the weakest approach).
 */
export function orderSides(a: BaseAnalysis, goal: AttackGoal, air: boolean): Side[] {
  const base = air ? a.airThreat : a.groundThreat;
  const score = (s: Side) => {
    if (goal === 'loot') return base[s] - 1.2 * a.storage[s];
    if (goal === 'trophies') return base[s] - 2.5 * Math.max(0, a.thProximity[s] - 0.5);
    return base[s];
  };
  return [...SIDES].sort((x, y) => score(x) - score(y));
}

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

/** Reads compass words from free text. "south-west" -> both south and west. */
export function parseSides(text: string): Side[] {
  const t = text.toLowerCase();
  const out = new Set<Side>();
  if (/\bnorth|\bn\b|top|upper/.test(t)) out.add('north');
  if (/\bsouth|\bs\b|bottom|lower/.test(t)) out.add('south');
  if (/\beast|\be\b|right/.test(t)) out.add('east');
  if (/\bwest|\bw\b|left/.test(t)) out.add('west');
  return [...out];
}

/** Edge-to-core path and the two flanking funnels for an entry side. */
export function pathsForEntry(side: Side, center: { x: number; y: number }) {
  const clamp = (n: number) => Math.max(0.04, Math.min(0.96, n));
  const edge: Record<Side, [number, number]> = { north: [clamp(center.x), 0.06], south: [clamp(center.x), 0.94], east: [0.94, clamp(center.y)], west: [0.06, clamp(center.y)] };
  const e = edge[side];
  const mid: [number, number] = [(e[0] + center.x) / 2, (e[1] + center.y) / 2];
  const main: Array<[number, number]> = [e, mid, [center.x, center.y]];
  const horizontal = side === 'north' || side === 'south';
  const a: Array<[number, number]> = horizontal ? [[clamp(e[0] - 0.28), e[1]], [clamp(e[0] - 0.2), mid[1]]] : [[e[0], clamp(e[1] - 0.28)], [mid[0], clamp(e[1] - 0.2)]];
  const b: Array<[number, number]> = horizontal ? [[clamp(e[0] + 0.28), e[1]], [clamp(e[0] + 0.2), mid[1]]] : [[e[0], clamp(e[1] + 0.28)], [mid[0], clamp(e[1] + 0.2)]];
  return { main, westFunnel: a, eastFunnel: b };
}

export interface WeakPoint {
  id: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  /** The move that exploits it. */
  exploit: string;
}

/** Things no screenshot can show. Always listed so the player knows what the plan cannot account for. */
export const INVISIBLE_RISKS = [
  'Trap positions (spring traps, bombs, air mines) are hidden, so budget for a few surprises.',
  'Clan Castle troops are unknown. Plan to lure them out and kill them before the main push.',
  'Building levels and wall layout are not visible, so defense strength is estimated from types and positions only.',
];

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

/** Ranked weaknesses of a scouted base, each with the attack that exploits it. */
export function findWeakPoints(markers: BaseMarker[], a: BaseAnalysis, th: number | null): WeakPoint[] {
  const out: WeakPoint[] = [];
  const avgOf = (r: Record<Side, number>) => SIDES.reduce((n, s) => n + r[s], 0) / 4;
  const meanG = avgOf(a.groundThreat);
  const meanAir = avgOf(a.airThreat);

  for (const s of SIDES) {
    const t = a.groundThreat[s];
    if (meanG > 0.8 && t <= 0.6 * meanG) {
      out.push({ id: `open-${s}`, severity: t <= 0.35 * meanG ? 'high' : 'medium', title: `The ${s} side is lightly defended`, detail: `Ground defense there scores ${t}, against an average of ${Math.round(meanG * 10) / 10}.`, exploit: `Make the ${s} side your entry and push the main army in there.` });
    }
  }

  if (a.antiAirCount === 0 && a.defenseCount > 0) {
    out.push({ id: 'no-aa', severity: 'high', title: 'No anti-air defenses found', detail: 'The scout found no Air Defense or other air-hitting defense.', exploit: 'An air army (Balloons or Dragons) is safe from anti-air. Double-check the base for an Air Defense first.' });
  } else if (meanAir > 0.8) {
    for (const s of SIDES) {
      if (a.airThreat[s] <= 0.35 * meanAir) out.push({ id: `air-gap-${s}`, severity: 'medium', title: `Weak anti-air on the ${s} side`, detail: `Air defense coverage there is ${a.airThreat[s]}, against an average of ${Math.round(meanAir * 10) / 10}.`, exploit: `Fly air troops in from the ${s} side.` });
    }
  }

  const splashTotal = SIDES.reduce((n, s) => n + a.splash[s], 0);
  if (splashTotal > 1.5) {
    for (const s of SIDES) {
      if (a.splash[s] < 0.3 * (splashTotal / 4)) out.push({ id: `no-splash-${s}`, severity: 'medium', title: `Little splash damage on the ${s} side`, detail: 'Mortars, Wizard Towers and Bomb Towers barely cover it.', exploit: 'Swarms of Barbarians and Archers survive there, so deploy them in a spread line on that side.' });
    }
  }

  for (const s of SIDES) {
    if (a.thProximity[s] >= 0.78) {
      const open = a.groundThreat[s] <= meanG;
      out.push({ id: `th-edge-${s}`, severity: open ? 'high' : 'medium', title: `The Town Hall sits near the ${s} edge`, detail: `It is about ${Math.round((1 - a.thProximity[s]) * 100)}% of the map from that edge.`, exploit: open ? `A quick Town Hall star from the ${s} side is realistic.` : `A Town Hall snipe is possible, but the ${s} side is well defended.` });
    }
  }

  for (const m of markers) {
    if (m.type !== 'Storage') continue;
    const edge: Array<[Side, number]> = [['north', m.y], ['south', 1 - m.y], ['west', m.x], ['east', 1 - m.x]];
    const [side, d] = edge.sort((x, y) => x[1] - y[1])[0];
    if (d < 0.17 && a.groundThreat[side] <= meanG) {
      out.push({ id: `storage-${m.id}`, severity: 'low', title: `A storage is exposed on the ${side} edge`, detail: 'It sits close to the outside with little defense around it.', exploit: 'Send Goblins to that storage for easy loot.' });
    }
  }

  // Use the real per-Town-Hall defense counts: fewer found than expected means something is hidden or unrecognised.
  if (th !== null) {
    for (const name of Object.keys(DEFENSES)) {
      const expected = defenseCountAt(name, th);
      if (expected === 0 || name === 'Clan Castle range' || name === 'Eagle Artillery') continue;
      const found = markers.filter((m) => m.type === name).length;
      if (expected - found >= 1) {
        out.push({ id: `missing-${name}`, severity: 'low', title: `Found ${found} of ${expected} ${name}${expected > 1 ? 's' : ''}`, detail: `A Town Hall ${th} base can have up to ${expected}. The rest may be hidden, out of view, or not recognised by the scout.`, exploit: 'Check the picture for missing ones before you commit, and keep a spare spell for surprises.' });
      }
    }
  }

  const rank = { high: 0, medium: 1, low: 2 } as const;
  return out.sort((x, y) => rank[x.severity] - rank[y.severity]).slice(0, 8);
}
