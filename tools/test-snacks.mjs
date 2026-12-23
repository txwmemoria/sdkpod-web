#!/usr/bin/env node
// Snack Link: the path rule is checked against a brute-force search, and whole games are played to the end.
// Run from repo root:  node tools/test-snacks.mjs [games]
import assert from 'node:assert/strict';
import { loadGame } from './lib-games.mjs';

const { MG } = loadGame('snacks');
const { COLS, ROWS, link, findPair, deal, reshuffle, settle } = MG._snacks;

// reference: walk every direction with at most two turns, outer ring allowed
function reachable(g, a, b) {
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const seen = new Set();
  const q = D.map((_, d) => [a % COLS, (a / COLS) | 0, d, 0]);
  while (q.length) {
    const [c, r, d, t] = q.pop();
    const x = c + D[d][0], y = r + D[d][1];
    if (x < -1 || y < -1 || x > COLS || y > ROWS) continue;
    const i = x >= 0 && y >= 0 && x < COLS && y < ROWS ? y * COLS + x : -1;
    if (i === b) return true;
    if (i >= 0 && g[i] >= 0) continue;
    for (let k = 0; k < 4; k++) {
      const nt = t + (k === d ? 0 : 1), key = [x, y, k, nt].join();
      if (nt > 2 || (k ^ 1) === d || seen.has(key)) continue;
      seen.add(key);
      q.push([x, y, k, nt]);
    }
  }
  return false;
}

const games = Number(process.argv[2] || 100);
let shuffles = 0, checked = 0;
for (let s = 1; s <= games; s++) {
  MG.setSeed(s * 104729);
  for (let round = 0; round < 3; round++) {
    const g = deal();
    const count = {};
    g.forEach((k) => { count[k] = (count[k] || 0) + 1; });
    assert.ok(Object.values(count).every((n) => n % 2 === 0), 'every kind comes in pairs');
    let left = g.length;
    while (left) {
      if (s <= 12) for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) {
        if (g[a] < 0 || g[a] !== g[b]) continue;
        const p = link(g, a, b);
        assert.equal(!!p, reachable(g, a, b), `path rule at ${a}-${b}`);
        if (p) assert.ok(p.length <= 4, 'at most two turns');
        checked++;
      }
      let pair = findPair(g);
      if (!pair) { reshuffle(g); shuffles++; pair = findPair(g); assert.ok(pair); }
      g[pair[0]] = g[pair[1]] = -1;
      left -= 2;
      const before = g.slice(), from = settle(g, round);
      assert.equal(g.filter((x) => x >= 0).length, left, 'nothing is lost when tiles move');
      g.forEach((v, i) => { if (v >= 0) assert.equal(v, before[from[i]]); });
    }
  }
}
console.log(`snacks: ${games} games played to the end · ${checked} paths match brute force · ${(shuffles / games).toFixed(2)} automatic reshuffles per game`);
