import type { AttackPlan } from '../types/warCouncil';
import { findTroop } from './gameData';

export const REPLAY_SECONDS = 90;
const MAX_VISUAL = 48;

export interface TroopGroup {
  name: string;
  role: string;
  visual: number;
  spawn: number;
  travel: number;
  lane: -1 | 0 | 1;
  color: string;
  scale: number;
  air: boolean;
}

const ROLE_COLOR: Record<string, string> = {
  tank: '#C97B2E', breaker: '#8B2E1F', ranged: '#2E7D4F', melee: '#2E5C9E', loot: '#D4A017', air: '#7C3AED', splash: '#BE185D', support: '#E5E7EB',
};

/** Turns an attack plan into visual troop groups with spawn times (a visualisation, not a battle prediction). */
export function buildGroups(plan: AttackPlan): TroopGroup[] {
  const known = plan.army.map((u) => ({ u, rule: findTroop(u.name ?? u.unit) })).filter((x) => x.u.count > 0);
  const total = known.reduce((n, x) => n + x.u.count, 0) || 1;
  const k = Math.min(1, MAX_VISUAL / total);
  const out: TroopGroup[] = [];
  let ranged = 0;
  for (const { u, rule } of known) {
    const role = rule?.role ?? 'melee';
    const air = Boolean(rule?.air);
    const spawn = air ? 4 : role === 'tank' ? 0 : role === 'breaker' ? 6 : role === 'loot' ? 14 : 10;
    const lane: -1 | 0 | 1 = role === 'tank' || role === 'breaker' ? 0 : ranged++ % 2 === 0 ? -1 : 1;
    out.push({
      name: u.name ?? u.unit,
      role,
      visual: Math.max(1, Math.round(u.count * k)),
      spawn,
      travel: air ? 20 : role === 'tank' ? 30 : 24,
      lane,
      color: ROLE_COLOR[role] ?? '#2E5C9E',
      scale: role === 'tank' ? 1.9 : role === 'breaker' ? 0.8 : air ? 1.3 : 1,
      air,
    });
  }
  return out.sort((a, b) => a.spawn - b.spawn);
}

export const callouts = (plan: AttackPlan) => [...plan.callouts].sort((a, b) => a.t - b.t);
