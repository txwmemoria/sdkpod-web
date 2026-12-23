#!/usr/bin/env node
// Every picture and every daily papercut must be solvable line by line (which also proves the solution is unique).
// Run from repo root:  node tools/test-nonogram.mjs [days]
import assert from 'node:assert/strict';
import { loadGame } from './lib-games.mjs';

const { MG } = loadGame('nonogram');
const N = MG._nonogram;
let bad = 0;
for (const p of N.PICS) {
  const n = p.rows.length;
  if (!p.rows.every((r) => r.length === n)) { console.log(`${p.id}: rows are not ${n} wide: ${p.rows.map((r) => r.length)}`); bad++; continue; }
  for (const ch of p.rows.join('')) assert.ok(ch === '.' || N.INK[ch], `${p.id}: unknown colour ${ch}`);
  const left = N.lineSolve(N.cluesFor(N.fromRows(p.rows), n), n);
  if (left) { console.log(`${p.id} (${n}x${n}): ${left} cells cannot be deduced`); bad++; }
}
const days = Number(process.argv[2] || 200);
let max = 0; const seen = new Set();
for (let d = 1; d <= days; d++) {
  MG.setSeed((20000 + d) * 2654435761);
  const t0 = performance.now();
  const g = N.papercut();
  max = Math.max(max, performance.now() - t0);
  assert.equal(N.lineSolve(N.cluesFor(g, 10), 10), 0, `day ${d}`);
  seen.add(g.join(''));
}
assert.equal(bad, 0, `${bad} pictures need fixing`);
console.log(`nonogram: ${N.PICS.length} pictures and ${days} daily papercuts all deducible · ${seen.size} distinct dailies · slowest ${max.toFixed(0)} ms`);
