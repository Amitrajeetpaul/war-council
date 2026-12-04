/**
 * Measures the REAL agents (ADK council + Gemini) on generated cases.
 *   GEMINI_API_KEY=... npx tsx scripts/eval-agents.ts [cases] [baseUrl]
 * For each case it records hard-rule compliance at three stages:
 *   draft   = Jackal's first plan (before the Critic loop)
 *   council = the plan after the Critic/Jackal loop
 *   final   = after the rule engine's correction
 */
import type { BaseMarker, PlayerData } from '../src/types/warCouncil';
import { normalizeAttackPlanFromApi } from '../src/utils/api.ts';
import { buildContext, validatePlan } from '../src/rules/engine.ts';

let seed = 777;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

const POOL = ['Cannon', 'Archer Tower', 'Mortar', 'Wizard Tower', 'Air Defense', 'Bomb Tower'];
function base(th: number): BaseMarker[] {
  const m: BaseMarker[] = [{ id: 'th', type: 'Town Hall', x: 0.5, y: 0.45, confidence: 'Estimated' }];
  for (let i = 0; i < 5 + th; i++) m.push({ id: `d${i}`, type: pick(POOL), x: 0.15 + rnd() * 0.7, y: 0.15 + rnd() * 0.7, confidence: 'Estimated' });
  for (let i = 0; i < 3; i++) m.push({ id: `s${i}`, type: 'Storage', x: 0.2 + rnd() * 0.6, y: 0.2 + rnd() * 0.6, confidence: 'Estimated' });
  return m;
}
const u = (name: string, level: number) => ({ key: name.toLowerCase().replace(/\s+/g, '_'), name, level, unlocked: true });
function player(th: number): PlayerData {
  const troops = [u('Barbarian', int(2, 5)), u('Archer', int(2, 5)), u('Giant', int(2, 4)), u('Wall Breaker', int(2, 4)), u('Goblin', int(2, 4))];
  if (th >= 4) troops.push(u('Balloon', int(2, 4)));
  if (th >= 5) troops.push(u('Wizard', int(2, 4)));
  return { townHall: th, lastUpdated: '', sourceNote: 'generated', troops, spells: [u('Healing', 2), u('Lightning', 3)], siegeMachines: [], heroes: [], pets: [], equipment: [], armyCapacity: pick([100, 120, 150, 200]), spellCapacity: pick([2, 3, 4]) };
}

const K = Number(process.argv[2]) || 5;
const URL_BASE = process.argv[3] || 'http://localhost:3111';
const tally = { draft: 0, council: 0, final: 0, n: 0, entryDraft: 0, entryFinal: 0 };

for (let i = 0; i < K; i++) {
  const th = int(4, 9);
  const markers = base(th);
  const pl = player(th);
  const ctx = buildContext(pl, markers);
  const body = { scoutReport: { markers, weakSides: [], unclearAreas: [] }, playerData: pl, knowledgeBase: [], knowledgeByAgent: {} };
  const t0 = Date.now();
  let plans: any[] = [];
  let done: any = null;
  try {
    const res = await fetch(`${URL_BASE}/api/council/adk`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const text = await res.text();
    for (const line of text.split('\n')) {
      if (!line.startsWith('data: ')) continue;
      const e = JSON.parse(line.slice(6));
      if (e.type === 'critique') plans.push(e.plan);
      if (e.type === 'done') done = e;
      if (e.type === 'error') throw new Error(e.error);
    }
  } catch (err) {
    console.log(`case ${i + 1}: SKIPPED (${String(err).slice(0, 100)})`);
    continue;
  }
  if (!plans.length || !done) { console.log(`case ${i + 1}: SKIPPED (no plan)`); continue; }
  const hard = (raw: any, id: string) => {
    const p = normalizeAttackPlanFromApi(raw, id, 'x');
    p.callouts = (done.falcon?.callouts ?? []).map((c: any) => ({ t: c.t, say: c.say }));
    const fails = validatePlan(p, ctx).filter((c) => c.severity === 'hard' && !c.passed);
    return { ok: fails.length === 0, entryOk: !fails.some((c) => c.id === 'entry_weak' || c.id === 'entry_known'), fails: fails.map((c) => c.id) };
  };
  const d = hard(plans[0], 'draft');
  const c = hard(plans[plans.length - 1], 'council');
  const f = hard(done.plan, 'final');
  tally.n += 1; tally.draft += +d.ok; tally.council += +c.ok; tally.final += +f.ok; tally.entryDraft += +d.entryOk; tally.entryFinal += +f.entryOk;
  console.log(`case ${i + 1} TH${th} (${Math.round((Date.now() - t0) / 1000)}s): draft ${d.ok ? 'PASS' : 'fail ' + d.fails.join(',')} | council ${c.ok ? 'PASS' : 'fail ' + c.fails.join(',')} | final ${f.ok ? 'PASS' : 'fail ' + f.fails.join(',')}`);
}
const pct = (a: number) => (tally.n ? `${a}/${tally.n} (${((100 * a) / tally.n).toFixed(0)}%)` : 'n/a');
console.log(`\nCompleted cases: ${tally.n}`);
console.log(`Jackal first draft passes all hard rules: ${pct(tally.draft)}   (entry side right: ${pct(tally.entryDraft)})`);
console.log(`After the Critic loop:                    ${pct(tally.council)}`);
console.log(`After rule-engine correction:             ${pct(tally.final)}   (entry side right: ${pct(tally.entryFinal)})`);
