#!/usr/bin/env node
// Verifies FreeCell's solver and dealing, loaded from games/js/games/freecell.js.
// Every dealt game is replayed move by move from the solver's own path to an actual win.
// Run from repo root:  node tools/test-freecell.mjs [deals]
import assert from 'node:assert/strict';
import { loadGame } from './lib-games.mjs';

const { MG } = loadGame('freecell', ['cards.js']);
const F = MG._freecell;
const N = Number(process.argv[2] || 150);
let worst = 0, sumMs = 0, maxMs = 0, first = 0;
for (let seed = 1; seed <= N; seed++) {
  MG.setSeed(seed * 7919);
  const t0 = performance.now();
  const g = F.deal();
  const ms = performance.now() - t0;
  sumMs += ms; maxMs = Math.max(maxMs, ms);
  const all = g.cols.flat().sort((a, b) => a - b);
  assert.deepEqual(Array.from(all), Array.from({ length: 52 }, (_, i) => i), 'a full deck is dealt');
  const path = F.solve(g, 6000);
  assert.ok(path, `seed ${seed}: dealt game must be solvable`);
  worst = Math.max(worst, F.solve.nodes);
  if (F.solve.nodes < 6000) first++;
  const s = F.clone(g);
  F.collect(s);
  for (const m of path) {
    assert.ok(F.legal(s, m), `seed ${seed}: solver move must be legal`);
    F.apply(s, m);
    F.collect(s);
  }
  assert.ok(F.won(s), `seed ${seed}: replay must win`);
}
// same seed, same deal
MG.setSeed(42); const a = JSON.stringify(F.deal());
MG.setSeed(42); assert.equal(JSON.stringify(F.deal()), a, 'daily deal is deterministic');
// supermove capacity
const e = { cols: [[], [0], [1], [2], [3], [4], [5], [6]], cells: [-1, -1, 9, 9], found: [0, 0, 0, 0] };
assert.equal(F.capacity(e, false), 6);
assert.equal(F.capacity(e, true), 3);
console.log(`freecell: ${N} deals replayed to a win · deal avg ${(sumMs / N).toFixed(0)} ms, max ${maxMs.toFixed(0)} ms · worst solve ${worst} nodes`);
