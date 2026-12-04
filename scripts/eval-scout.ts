/**
 * Measures how well the scout (Hawk) finds buildings, against human-labelled images.
 *   GEMINI_API_KEY=... npx tsx scripts/eval-scout.ts <dataset dir with valid/ and test/> [count] [baseUrl]
 * Dataset: Find This Base "Clash of Clans" (CC BY 4.0) via Hugging Face keremberke/clash-of-clans-object-detection.
 * A prediction is correct when the type matches and its centre is within 5% of the image of a labelled building.
 */
import fs from 'fs';
import path from 'path';

const root = process.argv[2];
const count = Number(process.argv[3]) || 30;
const base = process.argv[4] || 'http://localhost:3111';
if (!root) throw new Error('Usage: eval-scout.ts <dataset dir> [count] [baseUrl]');

// dataset class -> our marker type (hero altars are not modelled)
const MAP: Record<string, string> = {
  ad: 'Air Defense', xbow: 'X-Bow', inferno: 'Inferno Tower', scattershot: 'Scattershot', bombtower: 'Bomb Tower',
  canon: 'Cannon', mortar: 'Mortar', wizztower: 'Wizard Tower', th13: 'Town Hall', airsweeper: 'Air Sweeper',
  eagle: 'Eagle Artillery', clancastle: 'Clan Castle range',
};
const THRESH = 0.05;

interface Item { file: string; boxes: Array<{ type: string; x: number; y: number }> }
const items: Item[] = [];
for (const split of ['valid', 'test']) {
  const dir = path.join(root, split);
  const d = JSON.parse(fs.readFileSync(path.join(dir, '_annotations.coco.json'), 'utf8'));
  const cats: Record<number, string> = Object.fromEntries(d.categories.map((c: any) => [c.id, c.name]));
  for (const img of d.images) {
    const boxes = d.annotations
      .filter((a: any) => a.image_id === img.id && MAP[cats[a.category_id]])
      .map((a: any) => ({ type: MAP[cats[a.category_id]], x: (a.bbox[0] + a.bbox[2] / 2) / img.width, y: (a.bbox[1] + a.bbox[3] / 2) / img.height }));
    items.push({ file: path.join(dir, img.file_name), boxes });
  }
}
const chosen = items.filter((_, i) => i % Math.max(1, Math.floor(items.length / count)) === 0).slice(0, count);

const stats: Record<string, { tp: number; fp: number; fn: number }> = {};
const bump = (t: string, k: 'tp' | 'fp' | 'fn', n = 1) => ((stats[t] ??= { tp: 0, fp: 0, fn: 0 })[k] += n);
let anyTp = 0, anyFp = 0, anyFn = 0, done = 0;

for (const [i, it] of chosen.entries()) {
  const data = fs.readFileSync(it.file).toString('base64');
  let preds: Array<{ type: string; x: number; y: number }> = [];
  try {
    const res = await fetch(`${base}/api/scout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ imageDataUrl: `data:image/jpeg;base64,${data}`, townHall: 13, knowledgeEntries: [] }), signal: AbortSignal.timeout(150000) });
    const j: any = await res.json();
    if (!res.ok) throw new Error(String(j.error).slice(0, 80));
    preds = (j.markers ?? []).map((m: any) => ({ type: String(m.type), x: Number(m.x), y: Number(m.y) }));
  } catch (e) {
    console.log(`image ${i + 1}: SKIPPED (${String(e).slice(0, 90)})`);
    continue;
  }
  done++;
  // typed matching
  const used = new Set<number>();
  for (const g of it.boxes) {
    let best = -1, bd = THRESH;
    preds.forEach((p, k) => { if (used.has(k) || p.type !== g.type) return; const d = Math.hypot(p.x - g.x, p.y - g.y); if (d < bd) { bd = d; best = k; } });
    if (best >= 0) { used.add(best); bump(g.type, 'tp'); } else bump(g.type, 'fn');
  }
  const gtTypes = new Set(it.boxes.map((b) => b.type));
  preds.forEach((p, k) => { if (!used.has(k) && gtTypes.has(p.type)) bump(p.type, 'fp'); });
  // type-agnostic: did we find a building at the right place at all?
  const used2 = new Set<number>();
  for (const g of it.boxes) {
    let best = -1, bd = THRESH;
    preds.forEach((p, k) => { if (used2.has(k)) return; const d = Math.hypot(p.x - g.x, p.y - g.y); if (d < bd) { bd = d; best = k; } });
    if (best >= 0) { used2.add(best); anyTp++; } else anyFn++;
  }
  anyFp += preds.filter((_, k) => !used2.has(k)).length;
  console.log(`image ${i + 1}/${chosen.length}: ${it.boxes.length} labelled, ${preds.length} predicted`);
}

const f = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : 'n/a');
console.log(`\nImages scored: ${done}`);
console.log('type'.padEnd(20), 'recall'.padStart(7), 'precision'.padStart(10), '  (found / labelled)');
let TP = 0, FP = 0, FN = 0;
for (const [t, s] of Object.entries(stats).sort((a, b) => b[1].tp + b[1].fn - (a[1].tp + a[1].fn))) {
  TP += s.tp; FP += s.fp; FN += s.fn;
  console.log(t.padEnd(20), f(s.tp, s.tp + s.fn).padStart(7), f(s.tp, s.tp + s.fp).padStart(10), `  (${s.tp} / ${s.tp + s.fn})`);
}
console.log('OVERALL typed        ', f(TP, TP + FN).padStart(7), f(TP, TP + FP).padStart(10), `  (${TP} / ${TP + FN})`);
console.log(`Location only (any type): recall ${f(anyTp, anyTp + anyFn)}, precision ${f(anyTp, anyTp + anyFp)}`);
