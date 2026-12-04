import type { AttackGoal, AttackPlan, BaseMarker, PlayerData, PlanUnitItem, RuleCheck, RulesReport } from '../types/warCouncil';
import { analyzeBase, orderSides, pathsForEntry, parseSides, type BaseAnalysis, type Side } from './analysis.ts';
import { clanCastleCapacity, findSpell, findTroop, maxArmyCapacity, maxSpellCapacity, normalizeUnitName, spellUnlockTH, troopUnlockTH } from './gameData.ts';

export interface RuleContext {
  th: number | null;
  player: PlayerData;
  markers: BaseMarker[];
  armyCapacity: number | null;
  spellCapacity: number | null;
  /** What the plan must fit: the player's own capacity, or the game's maximum for their Town Hall. */
  armyLimit: number | null;
  spellLimit: number | null;
  analysis: BaseAnalysis;
  goal: AttackGoal;
  /** False when the player has not entered which troops/spells they have: unlock and level rules are then skipped. */
  hasTroopData: boolean;
  hasSpellData: boolean;
}

export function buildContext(player: PlayerData, markers: BaseMarker[], goal: AttackGoal = 'trophies'): RuleContext {
  const cap = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);
  return {
    th: typeof player.townHall === 'number' ? player.townHall : null,
    player,
    markers,
    armyCapacity: cap(player.armyCapacity),
    spellCapacity: cap(player.spellCapacity),
    armyLimit: cap(player.armyCapacity) ?? maxArmyCapacity(typeof player.townHall === 'number' ? player.townHall : null),
    spellLimit: cap(player.spellCapacity) ?? maxSpellCapacity(typeof player.townHall === 'number' ? player.townHall : null),
    analysis: analyzeBase(markers),
    goal,
    hasTroopData: player.troops.some((t) => t.unlocked),
    hasSpellData: player.spells.some((t) => t.unlocked),
  };
}

const unlockedTroops = (p: PlayerData) => new Map(p.troops.filter((t) => t.unlocked).map((t) => [normalizeUnitName(t.name), t]));
const unlockedSpells = (p: PlayerData) => new Map(p.spells.filter((t) => t.unlocked).map((t) => [normalizeUnitName(t.name), t]));

const housingOf = (u: PlanUnitItem) => (findTroop(u.name ?? u.unit)?.housing ?? 0) * (Number(u.count) || 0);
const spellHousingOf = (u: PlanUnitItem) => (findSpell(u.name ?? u.unit)?.housing ?? 0) * (Number(u.count) || 0);
const label = (u: PlanUnitItem) => u.name || u.unit;

export const totalHousing = (plan: AttackPlan) => plan.army.reduce((n, u) => n + housingOf(u), 0);
const airHousing = (plan: AttackPlan) => plan.army.reduce((n, u) => n + (findTroop(label(u))?.air ? housingOf(u) : 0), 0);
const isAirPlan = (plan: AttackPlan) => totalHousing(plan) > 0 && airHousing(plan) / totalHousing(plan) > 0.4;

function sideOrderFor(plan: AttackPlan, ctx: RuleContext): Side[] {
  return orderSides(ctx.analysis, ctx.goal, isAirPlan(plan));
}

export const GOAL_TEXT: Record<AttackGoal, string> = {
  loot: 'LOOT: take gold and elixir. Do not chase the Town Hall. Bring Goblins, hit the storages, and stop when the loot is gone.',
  trophies: 'TROPHIES: a quick win. Aim for the Town Hall star and about 50% destruction with a lean, fast army.',
  war: 'WAR 3-STAR: destroy everything. Use the whole army, clear BOTH outer edges first, lure out the Clan Castle troops, then push the core.',
};

/** ---------- Composer: a rule-based reference plan (used as the agents' starting point) ---------- */
export function composeBaselinePlan(ctx: RuleContext): Record<string, unknown> {
  const avail = unlockedTroops(ctx.player);
  // No troop data entered: assume only the basic early troops rather than guessing high-level ones.
  const DEFAULT_TROOPS = ['Barbarian', 'Archer', 'Giant', 'Wall Breaker', 'Goblin'];
  const has = (n: string) => {
    if (ctx.hasTroopData) return avail.has(normalizeUnitName(n));
    const u = troopUnlockTH(n);
    return ctx.th !== null && u !== null ? u <= ctx.th : DEFAULT_TROOPS.includes(n);
  };
  const lvl = (n: string) => avail.get(normalizeUnitName(n))?.level ?? null;
  const B = ctx.armyCapacity ?? ctx.armyLimit ?? 120;

  const useAir = ctx.analysis.antiAirCount === 0 && (has('Balloon') || has('Dragon'));
  const army: PlanUnitItem[] = [];
  const add = (name: string, count: number) => {
    if (count > 0 && has(name)) army.push({ unit: name.toLowerCase().replace(/[^a-z]/g, '_'), name, count, level: lvl(name) });
  };
  let used = 0;
  const room = () => B - used;
  const push = (name: string, want: number) => {
    const hs = findTroop(name)?.housing ?? 1;
    const n = Math.max(0, Math.min(want, Math.floor(room() / hs)));
    if (n > 0 && has(name)) {
      add(name, n);
      used += n * hs;
    }
  };
  // Trophies use a leaner army (faster, cheaper); loot and war use the full housing space.
  const budget = ctx.goal === 'trophies' ? 0.8 : 1;
  const Bq = Math.floor(B * budget);

  if (useAir && has('Dragon')) {
    push('Dragon', Math.floor((Bq * 0.7) / 20));
    push('Minion', Math.floor((Bq * 0.1) / 2));
  } else if (useAir && has('Balloon')) {
    push('Balloon', Math.floor((Bq * 0.55) / 5));
    push('Minion', Math.floor((Bq * 0.1) / 2));
  } else {
    const tankShare = ctx.goal === 'loot' ? 0.15 : 0.3;
    if (has('Giant')) {
      push('Giant', Math.max(1, Math.floor((Bq * tankShare) / 5)));
      push('Wall Breaker', Math.max(2, Math.floor((Bq * 0.07) / 2)));
    }
    push('Wizard', Math.floor((Bq * 0.1) / 4));
    // Loot: lots of Goblins when there is something to steal. Other goals: a few if storages are exposed.
    if (has('Goblin') && ctx.analysis.storageCount >= 2) {
      push('Goblin', Math.floor(Bq * (ctx.goal === 'loot' ? 0.3 : (ctx.th ?? 0) <= 8 ? 0.08 : 0)));
    }
    push('Archer', Math.floor(Bq * 0.3));
  }
  // Fill the rest, but only up to the goal's budget.
  const fill = (name: string) => {
    const hs = findTroop(name)?.housing ?? 1;
    const n = Math.max(0, Math.floor((Bq - used) / hs));
    if (n > 0 && has(name)) {
      add(name, n);
      used += n * hs;
    }
  };
  fill('Barbarian');
  fill('Archer');

  const spells: PlanUnitItem[] = [];
  const sCap = ctx.spellCapacity ?? ctx.spellLimit ?? 2;
  let sUsed = 0;
  const addSpell = (name: string) => {
    const hs = findSpell(name)?.housing ?? 1;
    const sp = unlockedSpells(ctx.player).get(normalizeUnitName(name));
    const byTH = !ctx.hasSpellData && ctx.th !== null && (spellUnlockTH(name) ?? 99) <= ctx.th;
    if ((sp || byTH) && sUsed + hs <= sCap) {
      spells.push({ unit: name.toLowerCase(), name: `${name} Spell`, count: 1, level: sp?.level ?? null });
      sUsed += hs;
    }
  };
  if (useAir) {
    addSpell('Lightning');
    addSpell('Rage');
  } else {
    addSpell('Healing');
    addSpell('Rage');
    addSpell('Lightning');
  }

  const side = orderSides(ctx.analysis, ctx.goal, useAir)[0];
  const pth = pathsForEntry(side, ctx.analysis.center);
  const drops = spells.map((s, i) => {
    const frac = 0.35 + 0.2 * i;
    const [a, b] = [pth.main[0], pth.main[2]];
    return { spell: s.name ?? s.unit, x: +(a[0] + (b[0] - a[0]) * frac).toFixed(2), y: +(a[1] + (b[1] - a[1]) * frac).toFixed(2), t: 20 + i * 15 };
  });
  const cap = ctx.armyCapacity ? '' : ctx.armyLimit ? ` (army capacity not entered, using the maximum for Town Hall ${ctx.th}: ${B})` : ' (army capacity not entered, assumed 120)';
  const castle = clanCastleCapacity(ctx.th);
  return {
    entry: `${side[0].toUpperCase()}${side.slice(1)} side`,
    summary: `${GOAL_TEXT[ctx.goal].split(':')[0]} plan, ${useAir ? 'air' : 'ground'} attack from the ${side}. ${ctx.analysis.summary}${cap}`,
    clanCastleTroops: (useAir ? 'Ask your clan for Dragons or Minions.' : ctx.goal === 'war' ? 'Ask for Giants or Wizards, and lure the defending castle troops out with one Barbarian first.' : 'Ask your clan for Wizards or Giants.') + (castle ? ` Your Clan Castle holds up to ${castle} housing space.` : ''),
    army,
    spells,
    westFunnel: pth.westFunnel,
    eastFunnel: pth.eastFunnel,
    mainPath: pth.main,
    spellDrops: drops,
    backupPlan: ctx.goal === 'loot' ? 'If the storages are guarded by splash defenses, skip that corner and take the other storage.' : 'If the funnel fails, hold the ranged troops back and re-deploy the tanks first.',
  };
}

/** ---------- Validator ---------- */
export function validatePlan(plan: AttackPlan, ctx: RuleContext): RuleCheck[] {
  const checks: RuleCheck[] = [];
  const ok = (id: string, label: string, severity: 'hard' | 'soft', passed: boolean, detail: string) => checks.push({ id, label, severity, passed, detail });
  const troops = unlockedTroops(ctx.player);
  const spells = unlockedSpells(ctx.player);

  const locked = plan.army.filter((u) => !troops.has(normalizeUnitName(label(u))));
  ok('units_unlocked', 'Only units you have unlocked', 'hard', !ctx.hasTroopData || locked.length === 0, !ctx.hasTroopData ? 'No unlocked troops entered, so not checked.' : locked.length ? `Not unlocked: ${locked.map(label).join(', ')}` : 'All units are unlocked.');

  const tooHigh = plan.army.filter((u) => {
    const mine = troops.get(normalizeUnitName(label(u)));
    return mine && typeof mine.level === 'number' && typeof u.level === 'number' && u.level > mine.level;
  });
  ok('levels_ok', 'Unit levels do not exceed yours', 'hard', !ctx.hasTroopData || tooHigh.length === 0, !ctx.hasTroopData ? 'No unit levels entered, so not checked.' : tooHigh.length ? `Level too high: ${tooHigh.map(label).join(', ')}` : 'Levels match your village.');

  const th = ctx.th;
  const tooEarly = th === null ? [] : [...plan.army.filter((u) => (troopUnlockTH(label(u)) ?? 0) > th).map(label), ...plan.spells.filter((u) => (spellUnlockTH(label(u)) ?? 0) > th).map(label)];
  ok('available_at_th', 'Units and spells exist at your Town Hall', 'hard', tooEarly.length === 0, tooEarly.length ? `Not available at Town Hall ${th}: ${tooEarly.join(', ')}` : th === null ? 'Town Hall not set, so not checked.' : 'All units are available.');

  const lockedSp = plan.spells.filter((u) => !spells.has(normalizeUnitName(label(u))));
  ok('spells_unlocked', 'Only spells you have unlocked', 'hard', !ctx.hasSpellData || lockedSp.length === 0, !ctx.hasSpellData ? 'No unlocked spells entered, so not checked.' : lockedSp.length ? `Not unlocked: ${lockedSp.map(label).join(', ')}` : 'All spells are unlocked.');

  const hs = totalHousing(plan);
  ok(
    'army_capacity',
    'Army fits your camps',
    'hard',
    ctx.armyLimit === null || hs <= ctx.armyLimit,
    ctx.armyLimit === null ? 'No capacity known, so not checked.' : `${hs} of ${ctx.armyLimit} housing space used${ctx.armyCapacity === null ? ` (the maximum possible at Town Hall ${ctx.th})` : ''}.`
  );
  const ss = plan.spells.reduce((n, u) => n + spellHousingOf(u), 0);
  ok(
    'spell_capacity',
    'Spells fit your Spell Factory',
    'hard',
    ctx.spellLimit === null || ss <= ctx.spellLimit,
    ctx.spellLimit === null ? 'No spell capacity known, so not checked.' : `${ss} of ${ctx.spellLimit} spell space used${ctx.spellCapacity === null ? ` (the maximum possible at Town Hall ${ctx.th})` : ''}.`
  );
  ok('army_not_empty', 'Army is not empty', 'hard', hs >= (ctx.armyCapacity ? ctx.armyCapacity * 0.3 : 10), `${hs} housing space of troops.`);

  const sides = parseSides(plan.entry);
  ok('entry_known', 'Entry side is clear', 'hard', sides.length > 0, sides.length ? `Entry: ${sides.join(' / ')}.` : `Could not read a side from "${plan.entry}".`);
  const order = sideOrderFor(plan, ctx);
  const weakest = order.slice(0, 2);
  ok(
    'entry_weak',
    'Attacks one of the two weakest sides',
    'hard',
    sides.some((s) => weakest.includes(s)),
    `Weakest sides for this ${isAirPlan(plan) ? 'air' : 'ground'} army: ${weakest.join(' then ')}. Plan enters ${sides.join(' / ') || 'unknown'}.`
  );

  // Does the army fit the goal?
  const goblins = plan.army.filter((u) => findTroop(label(u))?.role === 'loot').reduce((n, u) => n + housingOf(u), 0);
  const goalOk =
    ctx.goal === 'loot'
      ? ctx.analysis.storageCount < 2 || !(ctx.hasTroopData ? troops.has('goblin') : true) || goblins >= 0.12 * Math.max(1, hs)
      : ctx.goal === 'war'
      ? ctx.armyCapacity === null || hs >= 0.85 * ctx.armyCapacity
      : ctx.armyCapacity === null || hs <= ctx.armyCapacity;
  ok(
    'goal_fit',
    ctx.goal === 'loot' ? 'Army suits a loot attack' : ctx.goal === 'war' ? 'Army uses the full capacity for war' : 'Army suits a quick trophy attack',
    'soft',
    goalOk,
    goalOk ? 'OK.' : ctx.goal === 'loot' ? 'Few Goblins for a loot attack (aim for about 12%+ of the army).' : ctx.goal === 'war' ? 'A war attack should use about 85%+ of your capacity.' : 'Army is larger than your capacity.'
  );

  const hasWB = plan.army.some((u) => findTroop(label(u))?.role === 'breaker');
  const hasTank = plan.army.some((u) => findTroop(label(u))?.role === 'tank');
  ok('breaker_support', 'Wall Breakers come with tanks', 'hard', !hasWB || hasTank, hasWB && !hasTank ? 'Wall Breakers without a tank to protect them.' : 'OK.');
  ok('tank_present', 'Ground army has a tank', 'soft', isAirPlan(plan) || hs < 20 || hasTank, hasTank || isAirPlan(plan) ? 'OK.' : 'No tank to absorb defense fire.');

  const main = plan.paths.main ?? [];
  const inRange = main.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1);
  const start = main[0];
  const edgeOk =
    !!start &&
    sides.some((s) => (s === 'north' && start[1] < 0.25) || (s === 'south' && start[1] > 0.75) || (s === 'west' && start[0] < 0.25) || (s === 'east' && start[0] > 0.75));
  ok('paths_valid', 'Army path starts at the entry edge', 'hard', main.length >= 2 && inRange && edgeOk, main.length < 2 ? 'No path.' : !edgeOk ? 'Path does not start on the entry side.' : 'OK.');

  const dropsOk = (plan.spellDrops ?? []).every((d) => d.x >= 0 && d.x <= 1 && d.y >= 0 && d.y <= 1);
  ok('spell_drops_valid', 'Spell drops are on the map', 'soft', dropsOk, dropsOk ? 'OK.' : 'A spell drop is outside the map.');
  const ts = plan.callouts.map((c) => c.t);
  const ordered = ts.every((t, i) => i === 0 || t >= ts[i - 1]);
  ok('callouts_order', 'Callouts are in time order', 'soft', ordered, ordered ? 'OK.' : 'Callouts are out of order.');
  return checks;
}

function describePlan(plan: AttackPlan, side: Side): string {
  const by = (role: string) => plan.army.filter((u) => findTroop(label(u))?.role === role).map((u) => `${u.count} ${label(u)}`);
  const parts = [`Attack the ${side} side: it has the lowest defense threat.`];
  const tanks = by('tank');
  const breakers = by('breaker');
  const rest = plan.army.filter((u) => !['tank', 'breaker'].includes(findTroop(label(u))?.role ?? '')).map((u) => `${u.count} ${label(u)}`);
  if (tanks.length) parts.push(`Send ${tanks.join(' and ')} in first to soak up fire.`);
  if (breakers.length) parts.push(`Then ${breakers.join(' and ')} to open the wall.`);
  if (rest.length) parts.push(`Follow with ${rest.join(', ')}.`);
  return parts.join(' ');
}

/** Converts a plan back to the raw shape the council produces. */
export function planToRaw(plan: AttackPlan): Record<string, unknown> {
  return {
    entry: plan.entry,
    summary: plan.summary,
    army: plan.army,
    spells: plan.spells,
    siegeMachine: plan.siegeMachine,
    clanCastleTroops: plan.clanCastleTroops,
    heroRoles: plan.heroRoles,
    westFunnel: plan.paths.westFunnel,
    eastFunnel: plan.paths.eastFunnel,
    mainPath: plan.paths.main,
    spellDrops: plan.spellDrops,
    backupPlan: plan.backupPlan,
  };
}

/** ---------- Repair: fixes every hard rule deterministically ---------- */
export function repairPlan(input: AttackPlan, ctx: RuleContext): AttackPlan {
  const plan: AttackPlan = JSON.parse(JSON.stringify(input));
  const fixes: string[] = [];
  const before = validatePlan(plan, ctx);
  const troops = unlockedTroops(ctx.player);
  const spells = unlockedSpells(ctx.player);

  const keep = ctx.hasTroopData ? plan.army.filter((u) => troops.has(normalizeUnitName(label(u)))) : plan.army;
  if (keep.length !== plan.army.length) fixes.push(`Removed units you have not unlocked: ${plan.army.filter((u) => !keep.includes(u)).map(label).join(', ')}.`);
  plan.army = keep;
  plan.army.forEach((u) => {
    const mine = ctx.hasTroopData ? troops.get(normalizeUnitName(label(u))) : undefined;
    if (mine && typeof mine.level === 'number' && typeof u.level === 'number' && u.level > mine.level) {
      fixes.push(`Lowered ${label(u)} from level ${u.level} to your level ${mine.level}.`);
      u.level = mine.level;
    }
    if (mine && u.level == null) u.level = mine.level ?? null;
  });

  const keepSp = ctx.hasSpellData ? plan.spells.filter((u) => spells.has(normalizeUnitName(label(u)))) : plan.spells;
  if (keepSp.length !== plan.spells.length) fixes.push('Removed spells you have not unlocked.');
  plan.spells = keepSp;

  // Remove anything that does not exist yet at this Town Hall.
  if (ctx.th !== null) {
    const early = plan.army.filter((u) => (troopUnlockTH(label(u)) ?? 0) > ctx.th!);
    if (early.length) {
      fixes.push(`Removed units that do not exist at Town Hall ${ctx.th}: ${early.map(label).join(', ')}.`);
      plan.army = plan.army.filter((u) => !early.includes(u));
    }
    const earlySp = plan.spells.filter((u) => (spellUnlockTH(label(u)) ?? 0) > ctx.th!);
    if (earlySp.length) {
      fixes.push('Removed spells that do not exist at your Town Hall.');
      plan.spells = plan.spells.filter((u) => !earlySp.includes(u));
    }
  }

  // Wall Breakers need a tank.
  const hasTank = () => plan.army.some((u) => findTroop(label(u))?.role === 'tank');
  if (plan.army.some((u) => findTroop(label(u))?.role === 'breaker') && !hasTank()) {
    plan.army = plan.army.filter((u) => findTroop(label(u))?.role !== 'breaker');
    fixes.push('Removed Wall Breakers because the army has no tank to protect them.');
  }

  // Capacity: shrink the biggest groups until it fits.
  if (ctx.armyLimit !== null) {
    let guard = 20000;
    while (totalHousing(plan) > ctx.armyLimit && guard-- > 0) {
      const bySize = [...plan.army].sort((a, b) => housingOf(b) - housingOf(a));
      // Shrink the biggest group that can still shrink; if every group is down to 1, drop the biggest.
      const shrinkable = bySize.find((u) => u.count > 1);
      if (shrinkable) shrinkable.count -= 1;
      else if (bySize.length > 1) plan.army = plan.army.filter((u) => u !== bySize[0]);
      else break;
    }
    if (totalHousing(plan) < totalHousing(input)) fixes.push(`Reduced the army to fit ${ctx.armyLimit} housing space.`);
  }
  if (ctx.spellLimit !== null) {
    let guard = 50;
    while (plan.spells.reduce((n, u) => n + spellHousingOf(u), 0) > ctx.spellLimit && guard-- > 0) plan.spells.pop();
  }

  // Empty army: fall back to the rule-based reference army.
  if (plan.army.length === 0) {
    const base = composeBaselinePlan(ctx) as { army: PlanUnitItem[] };
    plan.army = base.army;
    fixes.push('The army was empty after corrections, so the rule-based reference army was used.');
  }

  // Entry side: must read clearly and be one of the two weakest sides.
  const order = sideOrderFor(plan, ctx);
  const sides = parseSides(plan.entry);
  if (!sides.some((s) => order.slice(0, 2).includes(s))) {
    const side = order[0];
    fixes.push(`Moved the entry from "${plan.entry}" to the ${side} side, which has the lowest defense threat.`);
    plan.entry = `${side[0].toUpperCase()}${side.slice(1)} side`;
    const p = pathsForEntry(side, ctx.analysis.center);
    plan.paths = { main: p.main, westFunnel: p.westFunnel, eastFunnel: p.eastFunnel };
    // The council's text described the old entry, so rewrite it from the corrected plan.
    plan.summary = describePlan(plan, side);
    plan.callouts = [];
  }

  // Path must start on the entry edge and be on the map.
  const side = (parseSides(plan.entry)[0] ?? order[0]) as Side;
  const main = plan.paths.main ?? [];
  const startOk =
    main.length >= 2 &&
    main.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1) &&
    ((side === 'north' && main[0][1] < 0.25) || (side === 'south' && main[0][1] > 0.75) || (side === 'west' && main[0][0] < 0.25) || (side === 'east' && main[0][0] > 0.75));
  if (!startOk) {
    const p = pathsForEntry(side, ctx.analysis.center);
    plan.paths = { main: p.main, westFunnel: p.westFunnel, eastFunnel: p.eastFunnel };
    fixes.push('Redrew the army path so it starts at the entry edge and stays on the map.');
  }
  plan.spellDrops = (plan.spellDrops ?? []).map((d) => ({ ...d, x: Math.max(0, Math.min(1, d.x)), y: Math.max(0, Math.min(1, d.y)) }));
  plan.callouts = [...plan.callouts].sort((a, b) => a.t - b.t);

  const after = validatePlan(plan, ctx);
  const report: RulesReport = {
    checks: after,
    passed: after.filter((c) => c.passed).length,
    total: after.length,
    fixes,
    rawFailed: before.filter((c) => !c.passed).length,
    rawTotal: before.length,
  };
  plan.rules = report;
  return plan;
}
