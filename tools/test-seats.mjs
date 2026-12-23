#!/usr/bin/env node
// Seating Plan: every generated board has exactly one solution and connected departments.
// Run from repo root:  node tools/test-seats.mjs [boards per size]
import assert from 'node:assert/strict';
import { loadGame } from './lib-games.mjs';

const { MG } = loadGame('seats');
const { make, solutions, SIZES } = MG._seats;
const N = Number(process.argv[2] || 100);
for (const n of SIZES) {
  let sum = 0, max = 0;
  for (let s = 1; s <= N; s++) {
    MG.setSeed(s * 15485863 + n);
    const t0 = performance.now();
    const p = make(n);
    const ms = performance.now() - t0;
    sum += ms; max = Math.max(max, ms);
    const sols = solutions(p.reg, n, 5);
    assert.equal(sols.length, 1, `${n}x${n} #${s} has one solution`);
    assert.equal(sols[0].join(), p.sol.join());
    for (let g = 0; g < n; g++) {
      const cells = p.reg.map((v, i) => (v === g ? i : -1)).filter((i) => i >= 0);
      const seen = new Set([cells[0]]), q = [cells[0]];
      while (q.length) {
        const x = q.pop(), c = x % n;
        for (const y of [x - n, x + n, c ? x - 1 : -1, c < n - 1 ? x + 1 : -1]) if (p.reg[y] === g && !seen.has(y)) { seen.add(y); q.push(y); }
      }
      assert.equal(seen.size, cells.length, 'department is one connected area');
    }
  }
  console.log(`seats: ${n}x${n} · ${N} boards, one solution each · avg ${(sum / N).toFixed(0)} ms, max ${max.toFixed(0)} ms`);
}
