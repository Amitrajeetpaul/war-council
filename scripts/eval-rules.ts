/**
 * Evaluates the deterministic rule engine on generated cases.
 *   npx tsx scripts/eval-rules.ts [cases]
 * Measures (1) validity of rule-composed plans, (2) detection of typical agent mistakes, (3) repair success.
 */
import type { AttackPlan, BaseMarker, PlayerData } from '../src/types/warCouncil';
import { normalizeAttackPlanFromApi } from '../src/utils/api.ts';
import { DEFENSES } from '../src/rules/gameData.ts';
import { buildContext, composeBaselinePlan, repairPlan, validatePlan } from '../src/rules/engine.ts';
import { parseSides } from '../src/rules/analysis.ts';

let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

const DEF_POOL = ['Cannon', 'Archer Tower', 'Mortar', 'Wizard Tower', 'Air Defense', 'Bomb Tower', 'Hidden Tesla', 'X-Bow'];
function makeBase(th: number): BaseMarker[] {
  const m: BaseMarker[] = [{ id: 'th', type: 'Town Hall', x: 0.5 + (rnd() - 0.5) * 0.1, y: 0.5 + (rnd() - 0.5) * 0.1, confidence: 'Estimated' }];
  const n = Math.min(14, 4 + Math.floor(th * 1.1));
  for (let i = 0; i < n; i++) {
    let type = pick(DEF_POOL);
    if (th < 5 && (type === 'Wizard Tower' || type === 'Hidden Tesla' || type === 'X-Bow')) type = 'Cannon';
    m.push({ id: `d${i}`, type, x: 0.12 + rnd() * 0.76, y: 0.12 + rnd() * 0.76, confidence: 'Estimated' });
  }
  for (let i = 0; i < int(2, 4); i++) m.push({ id: `s${i}`, type: 'Storage', x: 0.15 + rnd() * 0.7, y: 0.15 + rnd() * 0.7, confidence: 'Estimated' });
  return m;
}

const TROOP_TH: Array<[string, number]> = [['Barbarian', 1], ['Archer', 1], ['Goblin', 2], ['Giant', 2], ['Wall Breaker', 3], ['Balloon', 4], ['Wizard', 5], ['Healer', 6], ['Dragon', 7], ['Hog Rider', 7], ['Minion', 7], ['Valkyrie', 8], ['P.E.K.K.A', 8], ['Golem', 8]];
const SPELL_TH: Array<[string, number]> = [['Lightning', 5], ['Healing', 6], ['Rage', 7], ['Jump', 9], ['Freeze', 10]];
function makePlayer(th: number): PlayerData {
  const unit = (name: string) => ({ key: name.toLowerCase(), name, level: int(1, 8), unlocked: true });
  return {
    townHall: th, lastUpdated: '', sourceNote: 'generated',
    troops: TROOP_TH.filter(([, t]) => th >= t).map(([n]) => unit(n)),
    spells: SPELL_TH.filter(([, t]) => th >= t).map(([n]) => unit(n)),
    siegeMachines: [], heroes: [], pets: [], equipment: [],
    armyCapacity: rnd() < 0.8 ? int(60, 260) : null,
    spellCapacity: rnd() < 0.8 ? int(2, 8) : null,
  };
}

const hardFail = (p: AttackPlan, ctx: ReturnType<typeof buildContext>) => validatePlan(p, ctx).filter((c) => c.severity === 'hard' && !c.passed);

const FAULTS: Array<[string, (p: AttackPlan, ctx: ReturnType<typeof buildContext>) => void]> = [
  ['locked unit', (p) => p.army.push({ unit: 'golem', name: 'Golem', count: 2, level: 5 })],
  ['level too high', (p) => { const u = p.army[0]; if (u) u.level = (u.level ?? 1) + 5; }],
  ['army over capacity', (p) => { p.army.forEach((u) => (u.count = u.count * 3 + 20)); }],
  ['wrong entry side', (p, c) => { const hardest = c.analysis.groundOrder[3]; p.entry = `${hardest} side`; p.paths.main = [[hardest === 'west' ? 0.05 : hardest === 'east' ? 0.95 : 0.5, hardest === 'north' ? 0.05 : hardest === 'south' ? 0.95 : 0.5], [0.5, 0.5]]; }],
  ['unreadable entry', (p) => { p.entry = 'the juicy part'; }],
  ['breakers without tank', (p) => { p.army = p.army.filter((u) => u.name !== 'Giant' && u.name !== 'Golem' && u.name !== 'P.E.K.K.A' && u.name !== 'Hog Rider'); p.army.push({ unit: 'wall_breaker', name: 'Wall Breaker', count: 6, level: 2 }); }],
  ['path off map', (p) => { p.paths.main = [[1.4, 1.2], [0.5, 0.5]]; }],
];

const N = Number(process.argv[2]) || 300;
const goalFit: Record<string, { n: number; ok: number }> = {};
let composedOk = 0, composedHard = 0, composedTotal = 0;
let injected = 0, detected = 0, repaired = 0, collateral = 0, unchanged = 0;
const perFault: Record<string, { n: number; det: number; rep: number }> = {};

for (let i = 0; i < N; i++) {
  const th = int(3, 12);
  const player = makePlayer(th);
  const markers = makeBase(th);
  const goal = pick(['loot', 'trophies', 'war'] as const);
  const ctx = buildContext(player, markers, goal);
  const raw = composeBaselinePlan(ctx);
  const plan = normalizeAttackPlanFromApi(raw, `p${i}`, 'baseline');
  plan.callouts = [{ t: 0, say: 'go' }, { t: 10, say: 'next' }, { t: 30, say: 'heal' }];

  const gf = validatePlan(plan, ctx).find((c) => c.id === 'goal_fit');
  goalFit[goal] ??= { n: 0, ok: 0 };
  goalFit[goal].n += 1;
  if (gf?.passed) goalFit[goal].ok += 1;
  composedTotal += 1;
  const hf = hardFail(plan, ctx);
  if (hf.length === 0) composedOk += 1; else composedHard += hf.length;

  // a valid plan must pass through repair untouched
  const r0 = repairPlan(plan, ctx);
  if (r0.rules!.fixes.length === 0) unchanged += 1; else collateral += 1;

  // inject one agent-style fault
  const [name, apply] = pick(FAULTS);
  const bad: AttackPlan = JSON.parse(JSON.stringify(plan));
  apply(bad, ctx);
  injected += 1;
  perFault[name] ??= { n: 0, det: 0, rep: 0 };
  perFault[name].n += 1;
  const caught = hardFail(bad, ctx).length > 0;
  if (caught) { detected += 1; perFault[name].det += 1; }
  const fixed = repairPlan(bad, ctx);
  const left = hardFail(fixed, ctx);
  if (left.length === 0) { repaired += 1; perFault[name].rep += 1; } else if (process.env.DEBUG) console.log('REPAIR FAIL', name, 'th', th, left.map((c) => `${c.id}: ${c.detail}`).join(' | '));
  if (process.env.DEBUG && hf.length) console.log('COMPOSE FAIL th', th, hf.map((c) => `${c.id}: ${c.detail}`).join(' | '));
}

const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;
console.log(`Cases: ${N}`);
console.log(`1. Rule-composed plans passing every hard rule: ${composedOk}/${composedTotal} (${pct(composedOk, composedTotal)})`);
console.log(`2. Valid plans left untouched by repair:         ${unchanged}/${N} (${pct(unchanged, N)})`);
console.log(`3. Injected agent mistakes detected:             ${detected}/${injected} (${pct(detected, injected)})`);
console.log(`4. Injected mistakes fully repaired:             ${repaired}/${injected} (${pct(repaired, injected)})`);
console.log('Goal fit of rule-composed plans: ' + Object.entries(goalFit).map(([k, v]) => `${k} ${pct(v.ok, v.n)}`).join(', '));
console.log('Per mistake type (detected / repaired):');
for (const [k, v] of Object.entries(perFault)) console.log(`   ${k.padEnd(22)} n=${String(v.n).padStart(3)}  detected ${pct(v.det, v.n).padStart(6)}  repaired ${pct(v.rep, v.n).padStart(6)}`);
void DEFENSES; void parseSides;
