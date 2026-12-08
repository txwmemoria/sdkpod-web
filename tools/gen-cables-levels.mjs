#!/usr/bin/env node
// Generates the 30 deterministic levels for Cable Tidy (理网线):
// 6 each of 5x5, 6x6, 7x7, 8x8, 9x9 — all verified to cover every cell with
// a unique solution, non-adjacent ports, and no length-2 paths.
// Run from repo root:  node tools/gen-cables-levels.mjs
// Copy the output table into games/js/games/cables.js if regenerating.

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@';
// 82 chars (covers up to 9x9 = 81 cells, indices 0..80) without quotes, backslash, or '|'

export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Exact scanline-frontier solver for full-board Numberlink.
// Returns { count, nodes, aborted } up to maxSol solutions within nodeBudget.
export function solveCount(N, portGrid, maxSol = 2, nodeBudget = 250000) {
  let nodes = 0;
  let solutions = 0;
  let aborted = false;
  const maxIdx = N * N;
  const frontier = new Int8Array(N + 1);

  function dfs(idx) {
    if (solutions >= maxSol || aborted) return;
    if (++nodes > nodeBudget) {
      aborted = true;
      return;
    }
    if (idx === maxIdx) {
      solutions++;
      return;
    }

    const r = (idx / N) | 0;
    const c = idx - r * N;

    let savedRow = null;
    if (c === 0 && r > 0) {
      savedRow = frontier.slice();
      for (let i = N; i >= 1; i--) {
        const v = frontier[i - 1];
        frontier[i] = v > 0 ? v + 1 : v;
      }
      frontier[0] = 0;
    }

    const left = frontier[c];
    const up = frontier[c + 1];
    const port = portGrid[idx];
    const canRight = c < N - 1;
    const canDown = r < N - 1;
    const sLeft = left;
    const sUp = up;

    if (port > 0) {
      if (left !== 0 && up !== 0) {
        // invalid: port must have degree 1
      } else if (left !== 0 || up !== 0) {
        const inc = left !== 0 ? left : up;
        if (inc < 0) {
          if (inc === -port) {
            frontier[c] = 0;
            frontier[c + 1] = 0;
            dfs(idx + 1);
            frontier[c] = sLeft;
            frontier[c + 1] = sUp;
          }
        } else {
          const pIdx = inc - 1;
          const sP = frontier[pIdx];
          frontier[c] = 0;
          frontier[c + 1] = 0;
          frontier[pIdx] = -port;
          dfs(idx + 1);
          frontier[pIdx] = sP;
          frontier[c] = sLeft;
          frontier[c + 1] = sUp;
        }
      } else {
        if (canDown) {
          frontier[c] = -port;
          frontier[c + 1] = 0;
          dfs(idx + 1);
          frontier[c] = 0;
          frontier[c + 1] = 0;
        }
        if (canRight && solutions < maxSol && !aborted) {
          frontier[c] = 0;
          frontier[c + 1] = -port;
          dfs(idx + 1);
          frontier[c] = 0;
          frontier[c + 1] = 0;
        }
      }
    } else {
      if (left !== 0 && up !== 0) {
        if (left > 0 && up > 0) {
          if (left - 1 !== c + 1) {
            const pL = left - 1;
            const pU = up - 1;
            const spL = frontier[pL];
            const spU = frontier[pU];
            frontier[c] = 0;
            frontier[c + 1] = 0;
            frontier[pL] = pU + 1;
            frontier[pU] = pL + 1;
            dfs(idx + 1);
            frontier[pL] = spL;
            frontier[pU] = spU;
            frontier[c] = sLeft;
            frontier[c + 1] = sUp;
          }
        } else if (left < 0 && up < 0) {
          if (left === up) {
            frontier[c] = 0;
            frontier[c + 1] = 0;
            dfs(idx + 1);
            frontier[c] = sLeft;
            frontier[c + 1] = sUp;
          }
        } else if (left < 0 && up > 0) {
          const pU = up - 1;
          const spU = frontier[pU];
          frontier[c] = 0;
          frontier[c + 1] = 0;
          frontier[pU] = left;
          dfs(idx + 1);
          frontier[pU] = spU;
          frontier[c] = sLeft;
          frontier[c + 1] = sUp;
        } else {
          const pL = left - 1;
          const spL = frontier[pL];
          frontier[c] = 0;
          frontier[c + 1] = 0;
          frontier[pL] = up;
          dfs(idx + 1);
          frontier[pL] = spL;
          frontier[c] = sLeft;
          frontier[c + 1] = sUp;
        }
      } else if (left !== 0 || up !== 0) {
        const inc = left !== 0 ? left : up;
        const pIdx = inc > 0 ? inc - 1 : -1;
        const sp = pIdx >= 0 ? frontier[pIdx] : 0;
        if (canDown) {
          frontier[c] = inc;
          frontier[c + 1] = 0;
          if (pIdx >= 0) frontier[pIdx] = c + 1;
          dfs(idx + 1);
          if (pIdx >= 0) frontier[pIdx] = sp;
          frontier[c] = sLeft;
          frontier[c + 1] = sUp;
        }
        if (canRight && solutions < maxSol && !aborted) {
          frontier[c] = 0;
          frontier[c + 1] = inc;
          if (pIdx >= 0) frontier[pIdx] = c + 2;
          dfs(idx + 1);
          if (pIdx >= 0) frontier[pIdx] = sp;
          frontier[c] = sLeft;
          frontier[c + 1] = sUp;
        }
      } else {
        if (canDown && canRight) {
          frontier[c] = c + 2;
          frontier[c + 1] = c + 1;
          dfs(idx + 1);
          frontier[c] = 0;
          frontier[c + 1] = 0;
        }
      }
    }

    if (savedRow) {
      for (let i = 0; i <= N; i++) frontier[i] = savedRow[i];
    }
  }

  dfs(0);
  return { count: solutions, nodes, aborted };
}

function countTurns(N, path) {
  let turns = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const d1 = path[i] - path[i - 1];
    const d2 = path[i + 1] - path[i];
    if (d1 !== d2) turns++;
  }
  return turns;
}

export function genCandidate(N, minK, maxK, rng) {
  const total = N * N;
  const owner = new Int8Array(total);
  const paths = [];

  function nbrs(u) {
    const r = (u / N) | 0;
    const c = u - r * N;
    const out = [];
    if (c > 0) out.push(u - 1);
    if (c < N - 1) out.push(u + 1);
    if (r > 0) out.push(u - N);
    if (r < N - 1) out.push(u + N);
    return out;
  }

  function touchesSame(u, pid, prevCell) {
    const ns = nbrs(u);
    for (let i = 0; i < ns.length; i++) {
      if (ns[i] !== prevCell && owner[ns[i]] === pid) return true;
    }
    return false;
  }

  let filled = 0;
  let pid = 0;
  while (filled < total) {
    let bestDeg = 99;
    let starts = [];
    for (let i = 0; i < total; i++) {
      if (owner[i]) continue;
      const ns = nbrs(i);
      let d = 0;
      for (let j = 0; j < ns.length; j++) if (!owner[ns[j]]) d++;
      if (d < bestDeg) {
        bestDeg = d;
        starts = [i];
      } else if (d === bestDeg) {
        starts.push(i);
      }
    }
    if (bestDeg === 0) {
      // Try absorbing an isolated single cell into an adjacent path endpoint without self-touching
      let absorbed = false;
      for (let sIdx = 0; sIdx < starts.length && !absorbed; sIdx++) {
        const iso = starts[sIdx];
        const ns = nbrs(iso);
        for (let j = 0; j < ns.length && !absorbed; j++) {
          const nb = ns[j];
          const opid = owner[nb];
          if (!opid) continue;
          const op = paths[opid - 1];
          if (op[0] === nb && !touchesSame(iso, opid, nb)) {
            op.unshift(iso);
            owner[iso] = opid;
            filled++;
            absorbed = true;
          } else if (op[op.length - 1] === nb && !touchesSame(iso, opid, nb)) {
            op.push(iso);
            owner[iso] = opid;
            filled++;
            absorbed = true;
          }
        }
      }
      if (!absorbed) return null;
      continue;
    }
    pid++;
    if (pid > maxK) return null;
    const start = starts[(rng() * starts.length) | 0];
    const p = [start];
    owner[start] = pid;
    filled++;

    const maxLen = 3 + Math.floor(rng() * (N * 2.1));
    while (p.length < maxLen) {
      const cur = p[p.length - 1];
      const ns = nbrs(cur);
      const cands = [];
      for (let j = 0; j < ns.length; j++) {
        const v = ns[j];
        if (owner[v] || touchesSame(v, pid, cur)) continue;
        const vns = nbrs(v);
        let d = 0;
        for (let q = 0; q < vns.length; q++) if (!owner[vns[q]]) d++;
        cands.push({ v, d, r: rng() });
      }
      if (!cands.length) break;
      cands.sort((a, b) => a.d - b.d || a.r - b.r);
      const pick = cands.length > 1 && rng() < 0.35 ? cands[1] : cands[0];
      p.push(pick.v);
      owner[pick.v] = pid;
      filled++;
    }
    if (p.length < 3) return null;
    paths.push(p);
  }

  if (paths.length < minK || paths.length > maxK) return null;

  // Quality checks: good bendiness, avoid too many short 3-cell paths on larger boards
  let shortCount = 0;
  let bendyCount = 0;
  for (let i = 0; i < paths.length; i++) {
    if (paths[i].length === 3) shortCount++;
    if (countTurns(N, paths[i]) >= 1) bendyCount++;
  }
  if (N >= 7 && shortCount > 2) return null;
  if (bendyCount < Math.ceil(paths.length * 0.6)) return null;

  const portGrid = new Int8Array(total);
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i];
    portGrid[p[0]] = i + 1;
    portGrid[p[p.length - 1]] = i + 1;
  }
  return { N, K: paths.length, paths, portGrid };
}

export function encodePuzzle(paths) {
  return paths
    .map((p) => p.map((idx) => ALPHABET[idx]).join(''))
    .join('|');
}

function main() {
  const specs = [
    // 5x5 x6
    [5, 4, 4], [5, 4, 5], [5, 5, 5], [5, 5, 5], [5, 5, 5], [5, 5, 5],
    // 6x6 x6
    [6, 5, 5], [6, 5, 5], [6, 5, 6], [6, 6, 6], [6, 6, 6], [6, 6, 6],
    // 7x7 x6
    [7, 5, 6], [7, 6, 6], [7, 6, 6], [7, 6, 7], [7, 7, 7], [7, 7, 7],
    // 8x8 x6
    [8, 6, 7], [8, 7, 7], [8, 7, 8], [8, 7, 8], [8, 8, 8], [8, 8, 8],
    // 9x9 x6
    [9, 8, 9], [9, 8, 9], [9, 8, 9], [9, 9, 9], [9, 9, 9], [9, 9, 10],
  ];

  const t0 = Date.now();
  const levels = [];
  const seen = new Set();

  for (let i = 0; i < specs.length; i++) {
    const [N, minK, maxK] = specs[i];
    const rng = mulberry32(0x13579bdf ^ ((i + 1) * 2654435761));
    let found = null;
    let tries = 0;
    while (!found && tries < 50000) {
      tries++;
      const cand = genCandidate(N, minK, maxK, rng);
      if (!cand) continue;
      const enc = encodePuzzle(cand.paths);
      if (seen.has(enc)) continue;
      const res = solveCount(N, cand.portGrid, 2, 300000);
      if (res.count === 1 && !res.aborted) {
        found = { enc, N, K: cand.K, nodes: res.nodes, tries };
        seen.add(enc);
      }
    }
    if (!found) {
      console.error(`Failed to find unique puzzle for level ${i + 1} (${N}x${N}, K=${minK}-${maxK})`);
      process.exit(1);
    }
    levels.push(found);
    console.error(`Level ${String(i + 1).padStart(2)}: ${found.N}x${found.N} K=${found.K} tries=${found.tries} nodes=${found.nodes}`);
  }

  console.error(`Generated ${levels.length} unique levels in ${Date.now() - t0}ms`);
  console.log('  var LEVEL_DATA = [');
  for (let i = 0; i < levels.length; i++) {
    const l = levels[i];
    const comma = i < levels.length - 1 ? ',' : '';
    console.log(`    '${l.enc}'${comma} // Lv.${i + 1} (${l.N}x${l.N}, ${l.K})`);
  }
  console.log('  ];');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
