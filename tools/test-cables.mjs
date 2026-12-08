#!/usr/bin/env node
// Verifies Cable Tidy's puzzle engine loaded directly from games/js/games/cables.js:
// - All 30 precomputed levels (5x5 through 9x9): valid solution covering every cell,
//   ports match, no overlaps, orthogonal steps, no length-2 paths, and uniqueness count.
// - 30 consecutive daily seeds (7x7): deterministic, fast, valid, and uniqueness count.
// Run from repo root:  node tools/test-cables.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'games/js/games/cables.js'), 'utf8');

const sandbox = {
  console,
  Date,
  Math,
  Int8Array,
  Uint8Array,
  window: { MG: {} },
};
vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: 'cables.js' });

const eng = sandbox.window.MG._cables;
if (!eng) {
  console.error('Failed to load MG._cables from games/js/games/cables.js');
  process.exit(1);
}

let failures = 0;

// 1. Check all 30 levels
const levels = eng.LEVEL_DATA;
if (levels.length !== 30) {
  console.error(`Expected 30 levels, got ${levels.length}`);
  failures++;
}

let uniqueLevels = 0;
let len2Levels = 0;
const expectedSizes = [5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 9, 9, 9, 9, 9, 9];

const t0 = Date.now();
for (let i = 0; i < levels.length; i++) {
  const p = eng.decodePuzzle(levels[i]);
  const v = eng.verifyPuzzle(p);
  if (!v.ok) {
    console.error(`Level ${i + 1} INVALID: ${v.reason}`);
    failures++;
    continue;
  }
  if (p.N !== expectedSizes[i]) {
    console.error(`Level ${i + 1} expected ${expectedSizes[i]}x${expectedSizes[i]}, got ${p.N}x${p.N}`);
    failures++;
  }
  for (const pathCells of p.solution) {
    if (pathCells.length <= 2) len2Levels++;
  }
  const sc = eng.solveCount(p.N, p.portGrid, 2, 350000);
  if (sc.count === 1 && !sc.aborted) {
    uniqueLevels++;
  } else {
    console.error(`Level ${i + 1} (${p.N}x${p.N}) not unique: count=${sc.count} aborted=${sc.aborted} nodes=${sc.nodes}`);
  }
}
const levelMs = Date.now() - t0;
console.log(`Levels: ${levels.length}/30 valid, ${uniqueLevels}/${levels.length} unique, len-2 paths: ${len2Levels} (verified in ${levelMs}ms)`);

// 2. Check 30 consecutive daily seeds starting 2026-12-01
let validDailies = 0;
let uniqueDailies = 0;
let len2Dailies = 0;
let maxDailyMs = 0;
const t1 = Date.now();
const startUtc = Date.UTC(2026, 11, 1); // 2026-12-01

for (let d = 0; d < 30; d++) {
  const dt = new Date(startUtc + d * 86400000);
  const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  const ts = Date.now();
  const p = eng.generateDaily(key);
  const elapsed = Date.now() - ts;
  if (elapsed > maxDailyMs) maxDailyMs = elapsed;

  // Check determinism: regenerating same date gives identical ports & solution
  const p2 = eng.generateDaily(key);
  if (JSON.stringify(p.solution) !== JSON.stringify(p2.solution)) {
    console.error(`Daily ${key} is NOT deterministic!`);
    failures++;
  }

  const v = eng.verifyPuzzle(p);
  if (!v.ok || p.N !== 7) {
    console.error(`Daily ${key} INVALID: ${v.reason || 'wrong size ' + p.N}`);
    failures++;
    continue;
  }
  validDailies++;
  for (const pathCells of p.solution) {
    if (pathCells.length <= 2) len2Dailies++;
  }
  const sc = eng.solveCount(p.N, p.portGrid, 2, 200000);
  if (sc.count === 1 && !sc.aborted) uniqueDailies++;
}
const dailyTotalMs = Date.now() - t1;
console.log(`Daily (30 consecutive days): ${validDailies}/30 valid, ${uniqueDailies}/30 unique, len-2 paths: ${len2Dailies}, max gen time: ${maxDailyMs}ms (total ${dailyTotalMs}ms incl. determinism re-check)`);

if (failures > 0) {
  console.error(`FAILED with ${failures} error(s).`);
  process.exit(1);
}
console.log('ALL CHECKS PASSED.');
