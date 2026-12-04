import type { BaseMarker } from '../types/warCouncil';
import { DEFENSES } from './gameData.ts';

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
  let defenseCount = 0;
  let antiAir = 0;
  let storage = 0;

  for (const m of markers) {
    const type = String(m.type);
    if (type === 'Storage') storage += 1;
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
    storageCount: storage,
    recommendedGroundEntry: groundOrder[0],
    recommendedAirEntry: airOrder[0],
    summary: `Easiest ground entry: ${groundOrder[0]} (threat ${r1(ground[groundOrder[0]])}) then ${groundOrder[1]}. Hardest: ${groundOrder[3]} (${r1(ground[groundOrder[3]])}). Anti-air defenses: ${antiAir}. Easiest air entry: ${airOrder[0]}.`,
  };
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
