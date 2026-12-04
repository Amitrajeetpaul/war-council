import type { AttackGoal, AttackPlan } from '../types/warCouncil';
import type { BaseAnalysis } from '../rules/analysis';

/** What happened when the player used (or judged) a plan. This is the app's own training data. */
export interface Outcome {
  id: string;
  at: string;
  th: number | null;
  rating: 'up' | 'down';
  goal?: AttackGoal;
  /** Stars the player actually got, if they attacked. */
  stars: number | null;
  entry: string;
  summary: string;
  army: Array<{ name: string; count: number; level: number | null }>;
  spells: Array<{ name: string; count: number }>;
  /** Shape of the base the plan was made for, used to find similar situations later. */
  base: { easiestSide: string; antiAir: number; defenses: number };
}

const KEY = 'warcouncil_outcomes_v1';

export function loadOutcomes(): Outcome[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}
export function saveOutcomes(list: Outcome[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(-200)));
  } catch {
    /* storage full or blocked */
  }
}

export function makeOutcome(plan: AttackPlan, th: number | null, analysis: BaseAnalysis, rating: 'up' | 'down', stars: number | null, goal: AttackGoal = 'trophies'): Outcome {
  return {
    goal,
    id: plan.id,
    at: new Date().toISOString(),
    th,
    rating,
    stars,
    entry: plan.entry,
    summary: plan.summary.slice(0, 400),
    army: plan.army.map((u) => ({ name: u.name ?? u.unit, count: u.count, level: u.level })),
    spells: plan.spells.map((u) => ({ name: u.name ?? u.unit, count: u.count })),
    base: { easiestSide: analysis.recommendedGroundEntry, antiAir: analysis.antiAirCount, defenses: analysis.defenseCount },
  };
}

/** Insert or replace the outcome for a plan. */
export const upsertOutcome = (list: Outcome[], o: Outcome) => [...list.filter((x) => x.id !== o.id), o];

/**
 * Up to 2 past plans that worked for a similar situation (same Town Hall +/- 1, similar anti-air count).
 * They are passed to the agents as examples, never as rules.
 */
export function selectPlaybook(list: Outcome[], th: number | null, analysis: BaseAnalysis, goal: AttackGoal = 'trophies'): Outcome[] {
  const good = list.filter((o) => o.rating === 'up' && (o.stars === null || o.stars >= 2) && (o.goal ?? 'trophies') === goal);
  const score = (o: Outcome) => {
    let s = 0;
    if (th !== null && o.th !== null) s += Math.max(0, 3 - Math.abs(o.th - th) * 2);
    s += Math.max(0, 2 - Math.abs(o.base.antiAir - analysis.antiAirCount));
    if (o.stars !== null) s += o.stars;
    return s;
  };
  return good
    .filter((o) => th === null || o.th === null || Math.abs(o.th - th) <= 1)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 2);
}

/** Every recorded outcome as JSON Lines, ready to review or use for model tuning later. */
export function toJsonl(list: Outcome[]): string {
  return list.map((o) => JSON.stringify(o)).join('\n');
}
