#!/usr/bin/env node
// Verifies Refill's game engine loaded directly from games/js/games/refill.js:
// - Unit tests: merge rules (pair no-merge, L-shape merge, chain merge, tier-8 triple clear,
//   cloth wipe/waste/preview, game-over detection incl. hold/cloth edge cases, undo).
// - Daily determinism across dates and independent play paths.
// - 200-game simulation with a simple greedy bot reporting average turns, score, and max tier.
// Run from repo root:  node tools/test-refill.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'games/js/games/refill.js'), 'utf8');

const sandbox = {
  console,
  Date,
  Math,
  Int8Array,
  Uint8Array,
  window: { MG: {} },
};
vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: 'refill.js' });

const eng = sandbox.window.MG._refill;
if (!eng) {
  console.error('Failed to load MG._refill from games/js/games/refill.js');
  process.exit(1);
}

const {
  GRID_SIZE,
  CELL_COUNT,
  CLOTH,
  TIER_VALUE,
  dailySeedFromKey,
  createGameState,
  previewPlacement,
  applyHold,
  applyPlacement,
  applyUndo,
  isGameOver,
} = eng;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('=== Unit Tests ===');

test('Group of 2 does not merge', () => {
  const s = createGameState(101, 'classic');
  s.board[0] = 1;
  s.current = 1;
  const pv = previewPlacement(s, 1);
  assert.equal(pv.valid, true);
  assert.equal(pv.willMerge, false);
  const res = applyPlacement(s, 1);
  assert.equal(res.ok, true);
  assert.equal(res.steps.length, 0);
  assert.equal(res.points, 0);
  assert.equal(s.board[0], 1);
  assert.equal(s.board[1], 1);
});

test('L-shaped group of 3 merges onto placed cell', () => {
  const s = createGameState(102, 'classic');
  // Place tier 1 at (0,1)=1 and (1,0)=5; placing at (0,0)=0 forms an L of 3
  s.board[1] = 1;
  s.board[5] = 1;
  s.current = 1;
  const pv = previewPlacement(s, 0);
  assert.equal(pv.valid, true);
  assert.equal(pv.willMerge, true);
  assert.equal(pv.resultTier, 2);
  assert.equal(pv.points, TIER_VALUE[1] * 3);
  const res = applyPlacement(s, 0);
  assert.equal(res.steps.length, 1);
  assert.equal(res.resultTier, 2);
  assert.equal(s.board[0], 2);
  assert.equal(s.board[1], 0);
  assert.equal(s.board[5], 0);
  assert.equal(s.score, TIER_VALUE[1] * 3);
});

test('Chain merge applies chain multiplier (x2, x3)', () => {
  const s = createGameState(103, 'classic');
  // At idx 12 (center r=2,c=2):
  // Tier 1 neighbors at 7 (1,2) and 11 (2,1) -> merges to tier 2 at 12
  // Tier 2 neighbors at 13 (2,3) and 17 (3,2) -> chains to tier 3 at 12 (x2)
  // Tier 3 neighbors at 18 (3,3) and 22 (4,2)? Need orthogonal adjacency to 12:
  // Put tier 1 at 7, 11; tier 2 at 13, 14; tier 3 at 17, 22 -> all touch 12!
  s.board[7] = 1;
  s.board[11] = 1;
  s.board[13] = 2;
  s.board[14] = 2;
  s.board[17] = 3;
  s.board[22] = 3;
  s.current = 1;

  const pv = previewPlacement(s, 12);
  assert.equal(pv.willMerge, true);
  assert.equal(pv.chains, 3);
  assert.equal(pv.resultTier, 4);
  const expectedPts = TIER_VALUE[1] * 3 * 1 + TIER_VALUE[2] * 3 * 2 + TIER_VALUE[3] * 3 * 3;
  assert.equal(pv.points, expectedPts);

  const res = applyPlacement(s, 12);
  assert.equal(res.chains, 3);
  assert.equal(res.points, expectedPts);
  assert.equal(s.board[12], 4);
  for (const idx of [7, 11, 13, 14, 17, 22]) assert.equal(s.board[idx], 0);
  assert.equal(s.bestTier, 4);
});

test('Tier-8 pair does not merge; tier-8 triple clears for big bonus', () => {
  const s = createGameState(104, 'classic');
  // Two tier-8s adjacent do not merge
  s.board[0] = 8;
  s.current = 8;
  const r2 = applyPlacement(s, 1);
  assert.equal(r2.steps.length, 0);
  assert.equal(s.board[0], 8);
  assert.equal(s.board[1], 8);

  // Now set up tier-7 merge at idx 2 next to the two tier-8s -> creates 3rd tier-8 -> clears all 3!
  s.board[7] = 7;
  s.board[3] = 7;
  s.current = 7;
  const pv = previewPlacement(s, 2);
  assert.equal(pv.willMerge, true);
  assert.equal(pv.chains, 2);
  assert.equal(pv.resultTier, 0);

  const r3 = applyPlacement(s, 2);
  assert.equal(r3.steps.length, 2);
  assert.equal(r3.steps[1].clearedMax, true);
  assert.equal(r3.resultTier, 0);
  assert.equal(s.board[0], 0);
  assert.equal(s.board[1], 0);
  assert.equal(s.board[2], 0);
  assert.equal(s.board[3], 0);
  assert.equal(s.board[7], 0);
  const expected = TIER_VALUE[7] * 3 * 1 + TIER_VALUE[8] * 3 * 2;
  assert.equal(r3.points, expected);
});

test('Cloth wipes occupied cell and warns when wasted on empty cell', () => {
  const s = createGameState(105, 'classic');
  s.board[6] = 4;
  s.current = CLOTH;

  const pvOcc = previewPlacement(s, 6);
  assert.equal(pvOcc.valid, true);
  assert.equal(pvOcc.isCloth, true);
  assert.equal(pvOcc.wasted, false);
  assert.equal(pvOcc.wipeTier, 4);

  const pvEmp = previewPlacement(s, 8);
  assert.equal(pvEmp.valid, true);
  assert.equal(pvEmp.isCloth, true);
  assert.equal(pvEmp.wasted, true);

  const rWipe = applyPlacement(s, 6);
  assert.equal(rWipe.ok, true);
  assert.equal(rWipe.wasted, false);
  assert.equal(s.board[6], 0);

  s.current = CLOTH;
  const rWaste = applyPlacement(s, 8);
  assert.equal(rWaste.ok, true);
  assert.equal(rWaste.wasted, true);
  assert.equal(s.board[8], 0);
});

test('Game-over detection handles full grid with and without Cloth/Hold', () => {
  const s = createGameState(106, 'classic');
  for (let i = 0; i < CELL_COUNT; i++) s.board[i] = (i % 4) + 1;
  s.current = 1;
  s.next = 2;
  s.hold = 3;
  s.holdUsedThisTurn = false;
  assert.equal(isGameOver(s), true);

  // Current is Cloth -> not game over
  s.current = CLOTH;
  assert.equal(isGameOver(s), false);

  // Cloth in Hold (unused) -> not game over
  s.current = 1;
  s.hold = CLOTH;
  s.holdUsedThisTurn = false;
  assert.equal(isGameOver(s), false);

  // Cloth in Hold (already used this turn) -> game over
  s.holdUsedThisTurn = true;
  assert.equal(isGameOver(s), true);

  // Empty Hold + Cloth in Next (unused) -> not game over
  s.hold = 0;
  s.next = CLOTH;
  s.holdUsedThisTurn = false;
  assert.equal(isGameOver(s), false);
});

test('Undo restores board, queue, hold, score, turns, RNG and is 1 per game', () => {
  const s = createGameState(107, 'classic');
  s.board[0] = 1;
  s.board[1] = 1;
  s.current = 1;
  s.next = 2;
  s.hold = 3;
  const beforeBoard = s.board.slice();
  const beforeRng = s.rng.getState();

  const res = applyPlacement(s, 2);
  assert.equal(res.ok, true);
  assert.equal(s.board[2], 2);
  assert.equal(s.turns, 1);
  assert.ok(s.score > 0);
  assert.equal(s.undosLeft, 1);

  const u1 = applyUndo(s);
  assert.equal(u1.ok, true);
  assert.deepEqual(s.board, beforeBoard);
  assert.equal(s.current, 1);
  assert.equal(s.next, 2);
  assert.equal(s.hold, 3);
  assert.equal(s.score, 0);
  assert.equal(s.turns, 0);
  assert.equal(s.rng.getState(), beforeRng);
  assert.equal(s.undosLeft, 0);

  // Re-placing produces exact same next item because RNG state was restored
  const res2 = applyPlacement(s, 2);
  assert.equal(res2.ok, true);
  // Second undo fails (1 undo per game)
  const u2 = applyUndo(s);
  assert.equal(u2.ok, false);
});

test('Hold swaps current and hold at most once per turn', () => {
  const s = createGameState(108, 'classic');
  const c0 = s.current;
  const n0 = s.next;
  assert.equal(applyHold(s).ok, true);
  assert.equal(s.hold, c0);
  assert.equal(s.current, n0);
  assert.equal(s.holdUsedThisTurn, true);
  assert.equal(applyHold(s).ok, false);
  // After placement, hold is usable again
  applyPlacement(s, 0);
  assert.equal(s.holdUsedThisTurn, false);
  assert.equal(applyHold(s).ok, true);
  assert.equal(s.current, c0);
});

test('Daily queue sequence is deterministic across different play styles', () => {
  const key = '2026-12-08';
  const seedA = dailySeedFromKey(key);
  const seedB = dailySeedFromKey(key);
  const seedOther = dailySeedFromKey('2026-12-09');
  assert.equal(seedA, seedB);
  assert.notEqual(seedA, seedOther);

  const a = createGameState(seedA, 'daily');
  const b = createGameState(seedB, 'daily');
  const seqA = [a.current, a.next];
  const seqB = [b.current, b.next];

  // Play 60 placements differently on A vs B (A merges when possible, B places sequentially)
  for (let step = 0; step < 60; step++) {
    if (!a.gameOver) {
      let idxA = a.board.indexOf(0);
      if (a.current === CLOTH) idxA = a.board.findIndex((v) => v > 0);
      if (idxA < 0) idxA = 0;
      applyPlacement(a, idxA);
      seqA.push(a.next);
    }
    if (!b.gameOver) {
      let idxB = -1;
      if (b.current === CLOTH) {
        idxB = b.board.findIndex((v) => v > 0);
        if (idxB < 0) idxB = 0;
      } else {
        for (let i = CELL_COUNT - 1; i >= 0; i--) {
          if (b.board[i] === 0) { idxB = i; break; }
        }
      }
      if (idxB >= 0) {
        applyPlacement(b, idxB);
        seqB.push(b.next);
      }
    }
  }
  const len = Math.min(seqA.length, seqB.length);
  assert.ok(len >= 20, `Expected at least 20 items compared, got ${len}`);
  assert.deepEqual(seqA.slice(0, len), seqB.slice(0, len));
});

console.log(`All ${passed} unit tests passed.\n`);

/* ------------------------------------------------ 200-Game Greedy Bot Simulation */

function evalMove(state, idx) {
  const pv = previewPlacement(state, idx);
  if (!pv.valid) return -1e9;

  if (pv.isCloth) {
    if (pv.wasted) return -500;
    // Wipe isolated low/mid-tier clutter blocking high-value space, prefer cells with mismatched neighbors
    const t = pv.wipeTier;
    const r = (idx / GRID_SIZE) | 0;
    const c = idx - r * GRID_SIZE;
    let sameNb = 0;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
        if (state.board[nr * GRID_SIZE + nc] === t) sameNb++;
      }
    }
    return 40 - sameNb * 25 - t * 4;
  }

  let val = 0;
  if (pv.willMerge) {
    val += 300 + pv.points * 2 + pv.chains * 180 + pv.mergeCells.length * 40;
    if (pv.resultTier === 0) val += 5000;
  }

  // Encourage clustering same-tier drinks orthogonally (pairs ready to merge) and keeping higher tiers near similar tiers
  const item = state.current;
  const r = (idx / GRID_SIZE) | 0;
  const c = idx - r * GRID_SIZE;
  let sameAdj = 0;
  let closeAdj = 0;
  let emptyAdj = 0;
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
      const nb = state.board[nr * GRID_SIZE + nc];
      if (nb === 0) emptyAdj++;
      else if (nb === item) sameAdj++;
      else if (Math.abs(nb - item) === 1) closeAdj++;
    }
  }
  if (!pv.willMerge) {
    val += sameAdj * 32 + closeAdj * 8 + emptyAdj * 3;
  }
  return val;
}

function runGreedyGame(seed) {
  const s = createGameState(seed, 'classic');
  const maxTurns = 2000;

  while (!s.gameOver && s.turns < maxTurns) {
    let bestScore = -1e9;
    let bestIdx = -1;
    for (let i = 0; i < CELL_COUNT; i++) {
      const sc = evalMove(s, i);
      if (sc > bestScore) { bestScore = sc; bestIdx = i; }
    }

    // Consider Hold if current move doesn't merge and hold might merge or is empty when cloth isn't needed
    const curPv = bestIdx >= 0 ? previewPlacement(s, bestIdx) : { valid: false };
    const empties = eng.countEmpty(s.board);
    if (!s.holdUsedThisTurn) {
      if (s.current === CLOTH && empties > 5 && s.hold !== CLOTH) {
        // Save cloth for when counter gets crowded
        applyHold(s);
        continue;
      }
      if (!curPv.willMerge && s.hold > 0 && s.hold !== s.current) {
        // Check if held item merges immediately
        const fake = { ...s, current: s.hold };
        let holdMerge = false;
        for (let i = 0; i < CELL_COUNT; i++) {
          const hpv = previewPlacement(fake, i);
          if (hpv.valid && hpv.willMerge) { holdMerge = true; break; }
        }
        if (holdMerge) {
          applyHold(s);
          continue;
        }
      }
      if (empties === 0 && s.current !== CLOTH && (s.hold === CLOTH || (s.hold === 0 && s.next === CLOTH))) {
        applyHold(s);
        continue;
      }
    }

    if (bestIdx < 0) break;
    applyPlacement(s, bestIdx);
  }

  return { turns: s.turns, score: s.score, bestTier: s.bestTier, capped: s.turns >= maxTurns };
}

console.log('=== 200-Game Greedy Bot Simulation ===');
const N = 200;
const results = [];
for (let i = 0; i < N; i++) {
  results.push(runGreedyGame(20261208 + i * 7919));
}

const turnsList = results.map((r) => r.turns).sort((a, b) => a - b);
const scoresList = results.map((r) => r.score).sort((a, b) => a - b);
const avgTurns = results.reduce((a, r) => a + r.turns, 0) / N;
const avgScore = results.reduce((a, r) => a + r.score, 0) / N;
const maxTier = Math.max(...results.map((r) => r.bestTier));
const maxScore = Math.max(...results.map((r) => r.score));
const cappedCount = results.filter((r) => r.capped).length;

const tierCounts = {};
for (let t = 1; t <= 8; t++) tierCounts[t] = results.filter((r) => r.bestTier >= t).length;
const over5k = results.filter((r) => r.score >= 5000).length;

console.log(`Games simulated : ${N} (capped at 2000 turns: ${cappedCount})`);
console.log(`Turns           : avg ${avgTurns.toFixed(1)}, median ${turnsList[N >> 1]}, min ${turnsList[0]}, max ${turnsList[N - 1]}`);
console.log(`Score           : avg ${Math.round(avgScore)}, median ${scoresList[N >> 1]}, max ${maxScore}`);
console.log(`Max tier reached: ${maxTier}`);
console.log(`Tier >= 5 (拿铁): ${tierCounts[5]}/${N} (${((tierCounts[5] / N) * 100).toFixed(1)}%)`);
console.log(`Tier >= 6 (手冲): ${tierCounts[6]}/${N} (${((tierCounts[6] / N) * 100).toFixed(1)}%)`);
console.log(`Tier >= 7 (冷萃): ${tierCounts[7]}/${N} (${((tierCounts[7] / N) * 100).toFixed(1)}%)`);
console.log(`Tier >= 8 (套餐): ${tierCounts[8]}/${N} (${((tierCounts[8] / N) * 100).toFixed(1)}%)`);
console.log(`Score >= 5,000  : ${over5k}/${N} (${((over5k / N) * 100).toFixed(1)}%)`);

assert.ok(avgTurns >= 50 && avgTurns <= 300, `Average turns ${avgTurns.toFixed(1)} outside healthy range [50, 300]`);
assert.equal(cappedCount, 0, 'Bot should not play forever');
console.log('\nALL CHECKS PASSED.');
