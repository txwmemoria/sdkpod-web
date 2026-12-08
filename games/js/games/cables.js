/* =========================================================================
   小游戏 · 理网线（Cable Tidy）
   经典 Numberlink / 连线解谜：办公配线架主题。
   - 30 个固定关卡（5×5 至 9×9 各 6 关），均经扫描线求解器验证唯一解并预编码。
   - 每日挑战：按本地日期确定性生成一道 7×7 唯一解谜题（通常 <10ms）。
   - 支持鼠标 / 触屏拖拽、回拖退线、跨线切断、点击端口清除、撤销(Z)、重来(R)、提示(H)。
   - 端口带编号与 RJ45 指示灯，色觉友好，支持浅色 / 深色模式与全屏。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = (w.MG = w.MG || {});

  var ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@';
  var CHAR_MAP = {};
  for (var ai = 0; ai < ALPHABET.length; ai++) CHAR_MAP[ALPHABET.charAt(ai)] = ai;

  /* 30 个预生成关卡（由 tools/gen-cables-levels.mjs 生成并全部验证唯一解） */
  var LEVEL_DATA = [
    '056BGLMNOJE9|AFK|438DIH|127C', // Lv.1 (5x5, 4)
    'NOJE9|4321|05678DIHML|KFA|GBC', // Lv.2 (5x5, 5)
    '49EJO|NMHG|IDCBA50123|876|LKF', // Lv.3 (5x5, 5)
    'KLMHC|ONID|JE9|432105AFG|876B', // Lv.4 (5x5, 5)
    'OJED872105|6BAFKL|349|CHG|INM', // Lv.5 (5x5, 5)
    'KFA5012|6BCD|7834|9EJONML|IHG', // Lv.6 (5x5, 5)
    'ZTNHB5432106CI|7DJPOU|VWQR|98EKLMSYX|AGF', // Lv.7 (6x6, 5)
    '5BHNTS|ZYXRLMGA4321|06CIOUVWQKEF|PJD|987', // Lv.8 (6x6, 5)
    'ZYXRLFE82|017|6CDJP|KQWVUOI|TSMGA93|NHB54', // Lv.9 (6x6, 6)
    'UOI|C60128|7DJKQR|PVWXYZTNHGA93|EFLMS|45B', // Lv.10 (6x6, 6)
    '5432106CIJ|D789FGMSTZ|YXWV|EKLR|ABHN|QPOU', // Lv.11 (6x6, 6)
    'UOI|VWXYZTNMLKJDC|PQRS|6012|78EFGHB54|39A', // Lv.12 (6x6, 6)
    'mleXWPIJ|fYRQ|KD65432107E|CBA98FMLSZghijkd|HOVcbaT|UNG', // Lv.13 (7x7, 6)
    '654321|0789ABIJ|CDKR|HOPQXYfmlkjih|edWVUNGFELSZg|cbaTM', // Lv.14 (7x7, 6)
    'mleXQ|fYRKJCB432107E|D65|A98FMLSZg|IHGNUTahijkdW|bcVOP', // Lv.15 (7x7, 6)
    '07ELMNUVWPIJ|OHGF8123|9AB45|CD6|KRYfmlkdcba|QXe|jihgZST', // Lv.16 (7x7, 7)
    'mlkdWXQJIHGFELSZ|PONMTahg|efYRKD|65432107|CBA98|ijc|VUb', // Lv.17 (7x7, 7)
    'gZSTUbcjklmfYRKDC|ahi|6543A98F|2107ELMNG|BIHO|JQPWV|deX', // Lv.18 (7x7, 7)
    '67FNMLKSaiqy|umeWOG8|012345DE|CBJRZhpxwvnfXPH9|ogYQIA|zrskc|jbTUVdlt#!', // Lv.19 (8x8, 7)
    'uvnfghiqyx|meWXYZabjrz!#tldVN|pow|skcUMEF7|65432108GOPQRST|DLKJIH9|CBA', // Lv.20 (8x8, 7)
    '!#tldVNMEDCB32108|4567F|LTUckjiq|baSKJIQPOWe|GH9A|RZhpxyzrs|YXfnmu|vwog', // Lv.21 (8x8, 8)
    '#tldVNF765432A9|umeWOPQIJB|Xfgopxyz!|YZRSKCDEMUcks|LTbjrq|hia|nvw|HG801', // Lv.22 (8x8, 8)
    'uvwopqij|xyz!#tldVUTS|012AIQRZabcksr|hgfnm|eWOG89|YXPH|NMLKJB34567|FEDC', // Lv.23 (8x8, 8)
    'umeWOG801234|vwop|nfghijklt#!zyx|qrs|XYZRSKCBA9H|abTLD567FNVd|cUME|JIQP', // Lv.24 (8x8, 8)
    '#-./:|;<=>?,!zyxwv&%$ts|()*+|ulmnopqhYXONE5678H|riZQPGF|gfWVU|edcTKLMD432109I|CBAJSRa|jkb', // Lv.25 (9x9, 9)
    '?,!riZQH8765432109IJ|ABCDEFG|.-#sjabclmnwx)<=>+|ktuv&(;|:/%$|RSTKLMNOXgpo|PYhqzy*|dUV|efW', // Lv.26 (9x9, 9)
    '901234DMNOPQH876|GFE5|Zir!zyponm|qhYXWVULCBAJIRajstul|KTSbk|cdefg|,+*)xwv&%$#-|(;<=>?|./:', // Lv.27 (9x9, 9)
    '0123C|87654DMNWXgpyx)(;:/.-#|<=*+z!riZQHGFE|qhYPO|,?>|ofeVULKBA9IRabkluvw|jst$%&|nmd|cTSJ', // Lv.28 (9x9, 9)
    '09AJKLC345678H|B21|IRajkluvwxyz|STUVenopqr!,+*)|mdcb|?>=<;(&%$ts|#-./:|MDEFGPQZihgfW|YXON', // Lv.29 (9x9, 9)
    '8HGFOXWfenwx)<;:/.-|opy*=>?,!riZ|QPYhg|+zq|(&%$#sjaRI90|765EDCB|NMVUTSbktuvm|dcl|LKJA1234' // Lv.30 (9x9, 9)
  ];

  /* ------------------------------------------------ 谜题引擎（可独立于 DOM 运行） */

  function mulberry32(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function decodePuzzle(str) {
    var parts = str.split('|');
    var total = 0;
    var solution = [];
    for (var i = 0; i < parts.length; i++) {
      var seg = parts[i];
      var path = [];
      for (var j = 0; j < seg.length; j++) path.push(CHAR_MAP[seg.charAt(j)]);
      total += path.length;
      solution.push(path);
    }
    var N = Math.round(Math.sqrt(total));
    var portGrid = new Int8Array(N * N);
    var ports = [];
    for (var k = 0; k < solution.length; k++) {
      var p = solution[k];
      var a = p[0];
      var b = p[p.length - 1];
      portGrid[a] = k + 1;
      portGrid[b] = k + 1;
      ports.push([a, b]);
    }
    return { N: N, K: solution.length, solution: solution, ports: ports, portGrid: portGrid };
  }

  /* 扫描线轮廓回溯求解器：统计满盘解的数量（上限 maxSol，节点上限 nodeBudget） */
  function solveCount(N, portGrid, maxSol, nodeBudget) {
    maxSol = maxSol || 2;
    nodeBudget = nodeBudget || 180000;
    var nodes = 0;
    var solutions = 0;
    var aborted = false;
    var maxIdx = N * N;
    var frontier = new Int8Array(N + 1);

    function dfs(idx) {
      if (solutions >= maxSol || aborted) return;
      if (++nodes > nodeBudget) { aborted = true; return; }
      if (idx === maxIdx) { solutions++; return; }

      var r = (idx / N) | 0;
      var c = idx - r * N;
      var savedRow = null;
      if (c === 0 && r > 0) {
        savedRow = frontier.slice();
        for (var i = N; i >= 1; i--) {
          var v = frontier[i - 1];
          frontier[i] = v > 0 ? v + 1 : v;
        }
        frontier[0] = 0;
      }

      var left = frontier[c];
      var up = frontier[c + 1];
      var port = portGrid[idx];
      var canRight = c < N - 1;
      var canDown = r < N - 1;
      var sLeft = left;
      var sUp = up;

      if (port > 0) {
        if (left !== 0 && up !== 0) {
          /* 端口度数为 1，不能有两个入边 */
        } else if (left !== 0 || up !== 0) {
          var inc = left !== 0 ? left : up;
          if (inc < 0) {
            if (inc === -port) {
              frontier[c] = 0; frontier[c + 1] = 0;
              dfs(idx + 1);
              frontier[c] = sLeft; frontier[c + 1] = sUp;
            }
          } else {
            var pIdx = inc - 1;
            var sP = frontier[pIdx];
            frontier[c] = 0; frontier[c + 1] = 0;
            frontier[pIdx] = -port;
            dfs(idx + 1);
            frontier[pIdx] = sP;
            frontier[c] = sLeft; frontier[c + 1] = sUp;
          }
        } else {
          if (canDown) {
            frontier[c] = -port; frontier[c + 1] = 0;
            dfs(idx + 1);
            frontier[c] = 0; frontier[c + 1] = 0;
          }
          if (canRight && solutions < maxSol && !aborted) {
            frontier[c] = 0; frontier[c + 1] = -port;
            dfs(idx + 1);
            frontier[c] = 0; frontier[c + 1] = 0;
          }
        }
      } else {
        if (left !== 0 && up !== 0) {
          if (left > 0 && up > 0) {
            if (left - 1 !== c + 1) {
              var pL = left - 1;
              var pU = up - 1;
              var spL = frontier[pL];
              var spU = frontier[pU];
              frontier[c] = 0; frontier[c + 1] = 0;
              frontier[pL] = pU + 1;
              frontier[pU] = pL + 1;
              dfs(idx + 1);
              frontier[pL] = spL; frontier[pU] = spU;
              frontier[c] = sLeft; frontier[c + 1] = sUp;
            }
          } else if (left < 0 && up < 0) {
            if (left === up) {
              frontier[c] = 0; frontier[c + 1] = 0;
              dfs(idx + 1);
              frontier[c] = sLeft; frontier[c + 1] = sUp;
            }
          } else if (left < 0 && up > 0) {
            var pU2 = up - 1;
            var spU2 = frontier[pU2];
            frontier[c] = 0; frontier[c + 1] = 0;
            frontier[pU2] = left;
            dfs(idx + 1);
            frontier[pU2] = spU2;
            frontier[c] = sLeft; frontier[c + 1] = sUp;
          } else {
            var pL2 = left - 1;
            var spL2 = frontier[pL2];
            frontier[c] = 0; frontier[c + 1] = 0;
            frontier[pL2] = up;
            dfs(idx + 1);
            frontier[pL2] = spL2;
            frontier[c] = sLeft; frontier[c + 1] = sUp;
          }
        } else if (left !== 0 || up !== 0) {
          var inc2 = left !== 0 ? left : up;
          var pIdx2 = inc2 > 0 ? inc2 - 1 : -1;
          var sp2 = pIdx2 >= 0 ? frontier[pIdx2] : 0;
          if (canDown) {
            frontier[c] = inc2; frontier[c + 1] = 0;
            if (pIdx2 >= 0) frontier[pIdx2] = c + 1;
            dfs(idx + 1);
            if (pIdx2 >= 0) frontier[pIdx2] = sp2;
            frontier[c] = sLeft; frontier[c + 1] = sUp;
          }
          if (canRight && solutions < maxSol && !aborted) {
            frontier[c] = 0; frontier[c + 1] = inc2;
            if (pIdx2 >= 0) frontier[pIdx2] = c + 2;
            dfs(idx + 1);
            if (pIdx2 >= 0) frontier[pIdx2] = sp2;
            frontier[c] = sLeft; frontier[c + 1] = sUp;
          }
        } else {
          if (canDown && canRight) {
            frontier[c] = c + 2;
            frontier[c + 1] = c + 1;
            dfs(idx + 1);
            frontier[c] = 0; frontier[c + 1] = 0;
          }
        }
      }

      if (savedRow) {
        for (var j = 0; j <= N; j++) frontier[j] = savedRow[j];
      }
    }

    dfs(0);
    return { count: solutions, nodes: nodes, aborted: aborted };
  }

  function countTurns(path) {
    var turns = 0;
    for (var i = 1; i < path.length - 1; i++) {
      if (path[i] - path[i - 1] !== path[i + 1] - path[i]) turns++;
    }
    return turns;
  }

  function genCandidate(N, minK, maxK, rng) {
    var total = N * N;
    var owner = new Int8Array(total);
    var paths = [];

    function nbrs(u) {
      var r = (u / N) | 0;
      var c = u - r * N;
      var out = [];
      if (c > 0) out.push(u - 1);
      if (c < N - 1) out.push(u + 1);
      if (r > 0) out.push(u - N);
      if (r < N - 1) out.push(u + N);
      return out;
    }

    function touchesSame(u, pid, prevCell) {
      var ns = nbrs(u);
      for (var i = 0; i < ns.length; i++) {
        if (ns[i] !== prevCell && owner[ns[i]] === pid) return true;
      }
      return false;
    }

    var filled = 0;
    var pid = 0;
    while (filled < total) {
      var bestDeg = 99;
      var starts = [];
      for (var i = 0; i < total; i++) {
        if (owner[i]) continue;
        var ns = nbrs(i);
        var d = 0;
        for (var j = 0; j < ns.length; j++) if (!owner[ns[j]]) d++;
        if (d < bestDeg) { bestDeg = d; starts = [i]; }
        else if (d === bestDeg) starts.push(i);
      }
      if (bestDeg === 0) {
        var absorbed = false;
        for (var sIdx = 0; sIdx < starts.length && !absorbed; sIdx++) {
          var iso = starts[sIdx];
          var ins = nbrs(iso);
          for (var jj = 0; jj < ins.length && !absorbed; jj++) {
            var nb = ins[jj];
            var opid = owner[nb];
            if (!opid) continue;
            var op = paths[opid - 1];
            if (op[0] === nb && !touchesSame(iso, opid, nb)) {
              op.unshift(iso); owner[iso] = opid; filled++; absorbed = true;
            } else if (op[op.length - 1] === nb && !touchesSame(iso, opid, nb)) {
              op.push(iso); owner[iso] = opid; filled++; absorbed = true;
            }
          }
        }
        if (!absorbed) return null;
        continue;
      }
      pid++;
      if (pid > maxK) return null;
      var start = starts[(rng() * starts.length) | 0];
      var p = [start];
      owner[start] = pid;
      filled++;

      var maxLen = 3 + Math.floor(rng() * (N * 2.1));
      while (p.length < maxLen) {
        var cur = p[p.length - 1];
        var cns = nbrs(cur);
        var cands = [];
        for (var k = 0; k < cns.length; k++) {
          var v = cns[k];
          if (owner[v] || touchesSame(v, pid, cur)) continue;
          var vns = nbrs(v);
          var vd = 0;
          for (var q = 0; q < vns.length; q++) if (!owner[vns[q]]) vd++;
          cands.push({ v: v, d: vd, r: rng() });
        }
        if (!cands.length) break;
        cands.sort(function (a, b) { return (a.d - b.d) || (a.r - b.r); });
        var pick = (cands.length > 1 && rng() < 0.35) ? cands[1] : cands[0];
        p.push(pick.v);
        owner[pick.v] = pid;
        filled++;
      }
      if (p.length < 3) return null;
      paths.push(p);
    }

    if (paths.length < minK || paths.length > maxK) return null;

    var shortCount = 0;
    var bendyCount = 0;
    for (var pi = 0; pi < paths.length; pi++) {
      if (paths[pi].length === 3) shortCount++;
      if (countTurns(paths[pi]) >= 1) bendyCount++;
    }
    if (N >= 7 && shortCount > 2) return null;
    if (bendyCount < Math.ceil(paths.length * 0.6)) return null;

    var portGrid = new Int8Array(total);
    var ports = [];
    for (var m = 0; m < paths.length; m++) {
      var seg = paths[m];
      portGrid[seg[0]] = m + 1;
      portGrid[seg[seg.length - 1]] = m + 1;
      ports.push([seg[0], seg[seg.length - 1]]);
    }
    return { N: N, K: paths.length, solution: paths, ports: ports, portGrid: portGrid };
  }

  function dailySeedFromKey(dateKey) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
    var dayNum;
    if (m) {
      dayNum = Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
    } else {
      var now = new Date();
      dayNum = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    }
    return ((Math.imul(dayNum, 2654435761) ^ 0x5c4b1e5) >>> 0);
  }

  function generateDaily(dateKey) {
    var key = dateKey || (MG.dailyKey ? MG.dailyKey() : '');
    var rng = mulberry32(dailySeedFromKey(key));
    var t0 = Date.now();
    var fallback = null;
    for (var tries = 0; tries < 4000; tries++) {
      var cand = genCandidate(7, 6, 7, rng);
      if (!cand) continue;
      if (!fallback) fallback = cand;
      var res = solveCount(7, cand.portGrid, 2, 150000);
      if (res.count === 1 && !res.aborted) {
        cand.unique = true;
        cand.dateKey = key;
        cand.nodes = res.nodes;
        return cand;
      }
      if (Date.now() - t0 > 130 && fallback) break;
    }
    if (!fallback) {
      fallback = decodePuzzle(LEVEL_DATA[14]);
      fallback.unique = true;
    } else {
      fallback.unique = false;
    }
    fallback.dateKey = key;
    return fallback;
  }

  function verifyPuzzle(puzzle) {
    var N = puzzle.N;
    var total = N * N;
    var seen = new Uint8Array(total);
    var covered = 0;
    if (!puzzle.solution || puzzle.solution.length !== puzzle.K) return { ok: false, reason: 'path count mismatch' };
    for (var i = 0; i < puzzle.K; i++) {
      var p = puzzle.solution[i];
      if (!p || p.length < 2) return { ok: false, reason: 'short path ' + i };
      var a = p[0];
      var b = p[p.length - 1];
      if (puzzle.portGrid[a] !== i + 1 || puzzle.portGrid[b] !== i + 1) return { ok: false, reason: 'port mismatch ' + i };
      for (var j = 0; j < p.length; j++) {
        var idx = p[j];
        if (idx < 0 || idx >= total) return { ok: false, reason: 'out of bounds' };
        if (seen[idx]) return { ok: false, reason: 'overlap at ' + idx };
        seen[idx] = 1;
        covered++;
        if (j > 0) {
          var prev = p[j - 1];
          var r1 = (prev / N) | 0, c1 = prev - r1 * N;
          var r2 = (idx / N) | 0, c2 = idx - r2 * N;
          if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return { ok: false, reason: 'non-adjacent step' };
        }
      }
    }
    if (covered !== total) return { ok: false, reason: 'covered ' + covered + '/' + total };
    return { ok: true };
  }

  /* 供 Node 测试脚本与自测使用 */
  MG._cables = {
    LEVEL_DATA: LEVEL_DATA,
    mulberry32: mulberry32,
    decodePuzzle: decodePuzzle,
    solveCount: solveCount,
    genCandidate: genCandidate,
    dailySeedFromKey: dailySeedFromKey,
    generateDaily: generateDaily,
    verifyPuzzle: verifyPuzzle
  };

  /* ------------------------------------------------ 配色与存档 */

  var SAVE_KEY = 'mg.cables.v1';

  /* 10 组线缆配色：浅色/深色均清晰可辨，端口上另印 1–9 / A 编号辅助色觉 */
  var CABLES = [
    { label: '1', light: '#d4625a', dark: '#e0726a', edgeL: '#973c36', edgeD: '#8a352f', led: '#ff8a80' },
    { label: '2', light: '#4784c4', dark: '#5e9cd9', edgeL: '#2c598a', edgeD: '#2a5685', led: '#82c2ff' },
    { label: '3', light: '#d69b36', dark: '#e3aa48', edgeL: '#96681c', edgeD: '#8c6018', led: '#ffd978' },
    { label: '4', light: '#4c9e6c', dark: '#5fb680', edgeL: '#2e6b46', edgeD: '#2b6642', led: '#7ee6a6' },
    { label: '5', light: '#8b6bc4', dark: '#a082d9', edgeL: '#5c418c', edgeD: '#583f87', led: '#c5adff' },
    { label: '6', light: '#389ca0', dark: '#4bb6ba', edgeL: '#22686b', edgeD: '#1e6164', led: '#7ceef2' },
    { label: '7', light: '#d97b42', dark: '#e68c55', edgeL: '#964e23', edgeD: '#8c471e', led: '#ffb580' },
    { label: '8', light: '#c86592', dark: '#db7ba6', edgeL: '#8a3b60', edgeD: '#82365a', led: '#ffaad0' },
    { label: '9', light: '#829c3e', dark: '#98b450', edgeL: '#566a22', edgeD: '#51641f', led: '#c8e878' },
    { label: 'A', light: '#6072a0', dark: '#798cb8', edgeL: '#3d4b6e', edgeD: '#394666', led: '#a6bbf0' }
  ];

  function loadProgress() {
    var def = { unlocked: 1, stars: {}, dailyDone: {}, lastLevel: 1 };
    try {
      var raw = w.localStorage.getItem(SAVE_KEY);
      if (!raw) return def;
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (typeof p.unlocked === 'number' && p.unlocked >= 1) def.unlocked = Math.min(LEVEL_DATA.length, Math.floor(p.unlocked));
        if (p.stars && typeof p.stars === 'object') def.stars = p.stars;
        if (p.dailyDone && typeof p.dailyDone === 'object') def.dailyDone = p.dailyDone;
        if (typeof p.lastLevel === 'number' && p.lastLevel >= 1) def.lastLevel = Math.min(def.unlocked, Math.floor(p.lastLevel));
      }
    } catch (err) {}
    return def;
  }

  function saveProgress(prog) {
    try {
      var keys = Object.keys(prog.dailyDone || {}).sort();
      if (keys.length > 35) {
        for (var i = 0; i < keys.length - 35; i++) delete prog.dailyDone[keys[i]];
      }
      w.localStorage.setItem(SAVE_KEY, JSON.stringify(prog));
    } catch (err) {}
  }

  /* 轻柔的 RJ45 插口咔哒声（仅在站点声音开启时播放） */
  function playLatchSound() {
    var ctx = MG.audio && MG.audio.ctx ? MG.audio.ctx() : null;
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, t0);
      osc.frequency.exponentialRampToValueAtTime(1380, t0 + 0.032);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.075, t0 + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.065);
    } catch (err) {}
  }

  function playStepSound() {
    var ctx = MG.audio && MG.audio.ctx ? MG.audio.ctx() : null;
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.025, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.024);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.03);
    } catch (err) {}
  }

  function totalStars(prog) {
    var sum = 0;
    for (var i = 1; i <= LEVEL_DATA.length; i++) sum += prog.stars[i] || 0;
    return sum;
  }

  function starsText(n) {
    var s = '';
    for (var i = 0; i < 3; i++) s += i < n ? '★' : '☆';
    return s;
  }

  /* ------------------------------------------------ 游戏注册 */

  if (!MG.register) return;

  MG.register({
    id: 'cables',
    name: '理网线',
    icon: '🔌',
    accent: '#5792a6',
    tagline: '配线架乱成一团。把同色网口一一连通，不能交叉，还要铺满每个格子。',
    tags: ['解谜', '拖拽'],
    duration: '约 2 分钟',
    howto: '按住同色网口拖出网线，连到另一端相同颜色与编号的网口。网线只能横竖走、不能交叉或重叠，且要铺满所有格子才算整理完成。往回拖可以退线，拖进别的网线会将其切断，轻点网口可清除该条网线。',
    controls: [
      ['按住拖动', '拉网线 · 回拖退线'],
      ['轻点网口', '清除该条网线'],
      ['Z', '撤销一步'],
      ['H', '提示一条完整线路'],
      ['R', '重来本关'],
      ['P', '暂停']
    ],

    mount: function (stage, host) {
      var prog = loadProgress();
      var isHubDaily = !!(MG.shell && MG.shell.isDaily && MG.shell.isDaily());

      var S = {
        running: false,
        solved: false,
        mode: isHubDaily ? 'daily' : 'levels',
        level: prog.lastLevel || 1,
        puzzle: null,
        paths: [],
        owner: null,
        undoStack: [],
        moves: 0,
        hints: 0,
        t0: 0,
        pausedAt: 0,
        solvedSecs: 0,
        tick: 0,
        drag: null,
        pulses: [],      /* 连通时的指示灯扩散光圈动画 */
        hintFlash: null, /* { color, until } */
        raf: 0,
        timers: [],
        drawerOpen: false
      };

      function later(fn, ms) {
        var id = setTimeout(fn, ms);
        S.timers.push(id);
        return id;
      }
      function clearTimers() {
        for (var i = 0; i < S.timers.length; i++) clearTimeout(S.timers[i]);
        S.timers = [];
      }

      /* ---------- DOM 结构 ---------- */
      var root = MG.h('div', 'cb-wrap');

      var topBar = MG.h('div', 'cb-top');
      var modeGroup = MG.h('div', 'cb-modes');
      var btnModeLevels = MG.h('button', 'cb-tab', MG.t('g.cables.modeLevels'));
      btnModeLevels.type = 'button';
      var btnModeDaily = MG.h('button', 'cb-tab', MG.t('g.cables.modeDaily'));
      btnModeDaily.type = 'button';
      modeGroup.appendChild(btnModeLevels);
      modeGroup.appendChild(btnModeDaily);

      var infoPill = MG.h('button', 'cb-pill', '');
      infoPill.type = 'button';

      var progText = MG.h('span', 'cb-cov', '');

      topBar.appendChild(modeGroup);
      topBar.appendChild(infoPill);
      topBar.appendChild(progText);

      var canvasWrap = MG.h('div', 'cb-canvas-wrap');
      var canvas = document.createElement('canvas');
      canvas.className = 'cb-canvas';
      canvasWrap.appendChild(canvas);

      var botBar = MG.h('div', 'cb-bar');
      function toolBtn(labelKey, titleKey, fn) {
        var b = MG.h('button', 'btn ghost cb-btn', MG.t(labelKey));
        b.type = 'button';
        if (titleKey) b.title = MG.t(titleKey);
        b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
        botBar.appendChild(b);
        return b;
      }
      var btnUndo = toolBtn('g.cables.undo', 'g.cables.undoTip', function () { undo(); });
      var btnHint = toolBtn('g.cables.hint', 'g.cables.hintTip', function () { giveHint(); });
      var btnRestart = toolBtn('g.cables.restart', 'g.cables.restartTip', function () { restartBoard(); });
      var btnLevels = toolBtn('g.cables.levels', 'g.cables.levelsTip', function () { openLevelDrawer(); });

      root.appendChild(topBar);
      root.appendChild(canvasWrap);
      root.appendChild(botBar);

      /* 选关面板（舞台内浮层） */
      var drawer = MG.h('div', 'cb-drawer');
      drawer.hidden = true;
      var drawerCard = MG.h('div', 'cb-drawer-card');
      var drawerHead = MG.h('div', 'cb-drawer-head');
      var drawerTitle = MG.h('h4', null, MG.t('g.cables.pickLevel'));
      var drawerStars = MG.h('span', 'cb-drawer-stars', '');
      var drawerClose = MG.h('button', 'cb-close', '✕');
      drawerClose.type = 'button';
      drawerClose.setAttribute('aria-label', MG.t('g.cables.close'));
      drawerClose.addEventListener('click', function () { closeLevelDrawer(); });
      drawerHead.appendChild(drawerTitle);
      drawerHead.appendChild(drawerStars);
      drawerHead.appendChild(drawerClose);
      var levelGrid = MG.h('div', 'cb-level-grid');
      drawerCard.appendChild(drawerHead);
      drawerCard.appendChild(levelGrid);
      drawer.appendChild(drawerCard);
      drawer.addEventListener('click', function (e) { if (e.target === drawer) closeLevelDrawer(); });
      root.appendChild(drawer);

      /* 过关庆祝浮层（舞台内） */
      var winBox = MG.h('div', 'cb-win');
      winBox.hidden = true;
      root.appendChild(winBox);

      stage.appendChild(root);

      /* 模式切换事件 */
      btnModeLevels.addEventListener('click', function () {
        if (isHubDaily) return;
        if (S.mode !== 'levels') {
          S.mode = 'levels';
          loadCurrentPuzzle(true);
        }
      });
      btnModeDaily.addEventListener('click', function () {
        if (S.mode !== 'daily') {
          S.mode = 'daily';
          loadCurrentPuzzle(true);
        }
      });
      infoPill.addEventListener('click', function () {
        if (S.mode === 'levels' && S.running && !S.solved) openLevelDrawer();
      });

      /* ---------- 谜题状态工具 ---------- */

      function clonePaths() {
        var out = new Array(S.paths.length);
        for (var i = 0; i < S.paths.length; i++) out[i] = S.paths[i].slice();
        return out;
      }

      function pathsEqual(a, b) {
        if (a.length !== b.length) return false;
        for (var i = 0; i < a.length; i++) {
          if (a[i].length !== b[i].length) return false;
          for (var j = 0; j < a[i].length; j++) if (a[i][j] !== b[i][j]) return false;
        }
        return true;
      }

      function rebuildOwner() {
        var N = S.puzzle.N;
        if (!S.owner || S.owner.length !== N * N) S.owner = new Int8Array(N * N);
        else S.owner.fill(0);
        for (var c = 0; c < S.paths.length; c++) {
          var p = S.paths[c];
          for (var j = 0; j < p.length; j++) S.owner[p[j]] = c + 1;
        }
      }

      function isPairConnected(c) {
        var p = S.paths[c];
        if (!p || p.length < 2) return false;
        var pair = S.puzzle.ports[c];
        var first = p[0];
        var last = p[p.length - 1];
        return (first === pair[0] && last === pair[1]) || (first === pair[1] && last === pair[0]);
      }

      function connectedCount() {
        var n = 0;
        for (var c = 0; c < S.puzzle.K; c++) if (isPairConnected(c)) n++;
        return n;
      }

      function coveredCount() {
        var n = 0;
        for (var i = 0; i < S.owner.length; i++) {
          if (S.owner[i] > 0) n++;
        }
        return n;
      }

      function isSolved() {
        var total = S.puzzle.N * S.puzzle.N;
        var filled = 0;
        for (var c = 0; c < S.puzzle.K; c++) {
          if (!isPairConnected(c)) return false;
          filled += S.paths[c].length;
        }
        return filled === total;
      }

      function secs() {
        if (S.solved) return S.solvedSecs;
        if (!S.t0) return 0;
        var end = S.running ? Date.now() : (S.pausedAt || Date.now());
        return Math.max(0, Math.round((end - S.t0) / 1000));
      }

      function calcScore(N, s, hints, moves) {
        var base = N * N * 12;
        var starBonus = hints === 0 ? 300 : (hints === 1 ? 150 : 50);
        var speedBonus = Math.max(0, Math.round(N * 28 - s * 2));
        var movePenalty = Math.max(0, (moves - S.puzzle.K * 2) * 3);
        return Math.max(100, base + starBonus + speedBonus - movePenalty);
      }

      /* ---------- 加载谜题 ---------- */

      function loadCurrentPuzzle(resetClock) {
        clearTimers();
        winBox.hidden = true;
        closeLevelDrawer();
        S.solved = false;
        S.drag = null;
        S.pulses = [];
        S.hintFlash = null;
        S.undoStack = [];
        S.moves = 0;
        S.hints = 0;
        S.solvedSecs = 0;

        if (S.mode === 'daily') {
          S.puzzle = generateDaily(MG.dailyKey ? MG.dailyKey() : '');
        } else {
          S.level = MG.clamp(S.level, 1, LEVEL_DATA.length);
          S.puzzle = decodePuzzle(LEVEL_DATA[S.level - 1]);
          prog.lastLevel = S.level;
          saveProgress(prog);
        }

        S.paths = [];
        for (var c = 0; c < S.puzzle.K; c++) S.paths.push([]);
        rebuildOwner();

        if (resetClock) {
          S.t0 = S.running ? Date.now() : 0;
          S.pausedAt = 0;
        }

        paintChrome();
        hud();
        scheduleDraw();
      }

      function paintChrome() {
        var isLevels = S.mode === 'levels';
        btnModeLevels.classList.toggle('on', isLevels);
        btnModeDaily.classList.toggle('on', !isLevels);
        btnModeLevels.disabled = isHubDaily;
        btnModeLevels.textContent = MG.t('g.cables.modeLevels');
        btnModeDaily.textContent = MG.t('g.cables.modeDaily');
        btnUndo.textContent = MG.t('g.cables.undo');
        btnHint.textContent = MG.t('g.cables.hint');
        btnRestart.textContent = MG.t('g.cables.restart');
        btnLevels.textContent = MG.t('g.cables.levels');
        btnLevels.hidden = isHubDaily;

        if (S.puzzle) {
          if (isLevels) {
            var st = prog.stars[S.level] || 0;
            infoPill.textContent = MG.t('g.cables.lvBadge', { n: S.level, size: S.puzzle.N + '×' + S.puzzle.N }) + (st ? ' ' + starsText(st) : '');
            infoPill.disabled = false;
          } else {
            var dk = S.puzzle.dateKey || '';
            var shortDate = dk ? dk.slice(5) : '';
            infoPill.textContent = MG.t('g.cables.dailyBadge', { date: shortDate, size: S.puzzle.N + '×' + S.puzzle.N });
            infoPill.disabled = true;
          }
          var total = S.puzzle.N * S.puzzle.N;
          var cov = coveredCount();
          var conn = connectedCount();
          progText.textContent = conn + '/' + S.puzzle.K + ' · ' + Math.round((cov / total) * 100) + '%';
        }

        var active = S.running && !S.solved;
        btnUndo.disabled = !active || S.undoStack.length === 0;
        btnHint.disabled = !active;
        btnRestart.disabled = !active || !hasAnyCable();
        btnLevels.disabled = !S.running;
      }

      function hasAnyCable() {
        for (var i = 0; i < S.paths.length; i++) if (S.paths[i].length > 0) return true;
        return false;
      }

      function hud() {
        if (!S.puzzle) return;
        var m = {};
        if (S.mode === 'levels') m[MG.t('g.cables.levelLabel')] = S.level + ' / ' + LEVEL_DATA.length;
        else m[MG.t('g.cables.modeDaily')] = (S.puzzle.dateKey || '').slice(5) || '7×7';
        m[MG.t('ui.moves')] = S.moves;
        m[MG.t('ui.elapsed')] = MG.fmtClock(secs() * 1000);
        host.meta(m);
      }

      /* ---------- 选关面板 ---------- */

      function renderLevelGrid() {
        drawerTitle.textContent = MG.t('g.cables.pickLevel');
        drawerStars.textContent = '★ ' + totalStars(prog) + ' / ' + (LEVEL_DATA.length * 3);
        levelGrid.textContent = '';
        for (var lv = 1; lv <= LEVEL_DATA.length; lv++) {
          (function (num) {
            var locked = num > prog.unlocked;
            var st = prog.stars[num] || 0;
            var sz = 5 + Math.floor((num - 1) / 6);
            var cell = MG.h('button', 'cb-lv' + (locked ? ' locked' : '') + (S.mode === 'levels' && S.level === num ? ' cur' : '') + (st ? ' done' : ''));
            cell.type = 'button';
            cell.disabled = locked;
            var numEl = MG.h('b', null, String(num));
            var szEl = MG.h('span', 'cb-lv-sz', sz + '×' + sz);
            var stEl = MG.h('span', 'cb-lv-st', locked ? '🔒' : (st ? starsText(st) : '☆☆☆'));
            cell.appendChild(numEl);
            cell.appendChild(szEl);
            cell.appendChild(stEl);
            if (!locked) {
              cell.addEventListener('click', function () {
                S.mode = 'levels';
                S.level = num;
                loadCurrentPuzzle(true);
                MG.audio.play('click');
              });
            }
            levelGrid.appendChild(cell);
          })(lv);
        }
      }

      function openLevelDrawer() {
        if (isHubDaily) return;
        renderLevelGrid();
        drawer.hidden = false;
        S.drawerOpen = true;
      }

      function closeLevelDrawer() {
        drawer.hidden = true;
        S.drawerOpen = false;
      }

      /* ---------- 撤销 / 重来 / 提示 ---------- */

      function undo() {
        if (!S.running || S.solved || !S.undoStack.length) return;
        S.paths = S.undoStack.pop();
        S.drag = null;
        rebuildOwner();
        MG.audio.play('click');
        paintChrome();
        hud();
        scheduleDraw();
      }

      function restartBoard() {
        if (!S.running || S.solved || !hasAnyCable()) return;
        S.undoStack.push(clonePaths());
        for (var c = 0; c < S.paths.length; c++) S.paths[c] = [];
        S.drag = null;
        rebuildOwner();
        S.moves++;
        MG.audio.play('click');
        paintChrome();
        hud();
        scheduleDraw();
      }

      function pathMatchesSolution(c) {
        var cur = S.paths[c];
        var sol = S.puzzle.solution[c];
        if (cur.length !== sol.length) return false;
        var same = true;
        for (var i = 0; i < sol.length; i++) if (cur[i] !== sol[i]) { same = false; break; }
        if (same) return true;
        for (var j = 0; j < sol.length; j++) if (cur[j] !== sol[sol.length - 1 - j]) return false;
        return true;
      }

      function giveHint() {
        if (!S.running || S.solved) return;
        var pick = -1;
        /* 优先挑一条还没连通的线路 */
        for (var c = 0; c < S.puzzle.K; c++) {
          if (!isPairConnected(c)) { pick = c; break; }
        }
        /* 如果都连通了但格子没铺满，挑一条和标准解不一致的线路 */
        if (pick < 0) {
          for (var c2 = 0; c2 < S.puzzle.K; c2++) {
            if (!pathMatchesSolution(c2)) { pick = c2; break; }
          }
        }
        if (pick < 0) return;

        S.undoStack.push(clonePaths());
        var sol = S.puzzle.solution[pick];
        var solSet = {};
        for (var i = 0; i < sol.length; i++) solSet[sol[i]] = true;

        /* 清理与该提示线路冲突的其他线路 */
        for (var other = 0; other < S.puzzle.K; other++) {
          if (other === pick) continue;
          var op = S.paths[other];
          for (var j = 0; j < op.length; j++) {
            if (solSet[op[j]]) {
              S.paths[other] = j > 1 ? op.slice(0, j) : [];
              break;
            }
          }
        }
        S.paths[pick] = sol.slice();
        S.hints++;
        S.moves++;
        S.hintFlash = { color: pick, until: performance.now() + 1400 };
        rebuildOwner();
        addPortPulse(pick);
        playLatchSound();
        paintChrome();
        hud();
        scheduleDraw();

        if (isSolved()) onSolve();
      }

      /* ---------- 过关结算 ---------- */

      function onSolve() {
        if (S.solved) return;
        S.solved = true;
        S.drag = null;
        S.solvedSecs = Math.max(1, Math.round((Date.now() - S.t0) / 1000));
        var stars = S.hints === 0 ? 3 : (S.hints === 1 ? 2 : 1);
        var sc = calcScore(S.puzzle.N, S.solvedSecs, S.hints, S.moves);
        host.score(sc);
        MG.audio.play('win');

        /* 所有端口指示灯一起轻闪一次 */
        for (var c = 0; c < S.puzzle.K; c++) addPortPulse(c);
        scheduleDraw();
        paintChrome();
        hud();

        var achMeta = {
          won: true,
          mode: S.mode,
          level: S.level,
          size: S.puzzle.N,
          moves: S.moves,
          hints: S.hints,
          seconds: S.solvedSecs,
          level30: S.mode === 'levels' && S.level === LEVEL_DATA.length,
          clean9: S.mode === 'levels' && S.puzzle.N === 9 && S.hints === 0,
          dailyFast: S.mode === 'daily' && S.solvedSecs < 60
        };

        if (S.mode === 'levels') {
          prog.stars[S.level] = Math.max(prog.stars[S.level] || 0, stars);
          if (S.level < LEVEL_DATA.length && prog.unlocked <= S.level) {
            prog.unlocked = S.level + 1;
          }
          saveProgress(prog);
          host.store.setBest('cables', sc);
          host.store.notePlay('cables');
          if (host.checkAch) host.checkAch(achMeta);
          MG.confetti(stage, 20);
          later(function () { showWinOverlay(stars, sc); }, 420);
        } else {
          /* Daily mode */
          var dk = S.puzzle.dateKey || (MG.dailyKey ? MG.dailyKey() : '');
          if (dk) {
            prog.dailyDone[dk] = { secs: S.solvedSecs, moves: S.moves, hints: S.hints, stars: stars };
            saveProgress(prog);
          }
          if (isHubDaily) {
            later(function () {
              host.finish({
                score: sc,
                note: MG.t('g.cables.noteDaily', { moves: S.moves, secs: S.solvedSecs, hints: S.hints }),
                meta: achMeta
              });
            }, 520);
          } else {
            host.store.setBest('cables', sc);
            host.store.notePlay('cables');
            if (host.checkAch) host.checkAch(achMeta);
            MG.confetti(stage, 22);
            later(function () { showWinOverlay(stars, sc); }, 420);
          }
        }
      }

      function showWinOverlay(stars, sc) {
        winBox.textContent = '';
        var card = MG.h('div', 'cb-win-card');
        card.appendChild(MG.h('div', 'cb-win-stars', starsText(stars)));
        var heading = S.mode === 'daily'
          ? MG.t('g.cables.winDaily')
          : (S.level === LEVEL_DATA.length ? MG.t('g.cables.winAll') : MG.t('g.cables.winLevel', { n: S.level }));
        card.appendChild(MG.h('h3', null, heading));

        var stats = MG.h('div', 'cb-win-stats');
        function addStat(k, v) {
          var box = MG.h('div', 'cb-stat');
          box.appendChild(MG.h('span', null, k));
          box.appendChild(MG.h('b', null, String(v)));
          stats.appendChild(box);
        }
        addStat(MG.t('ui.moves'), S.moves);
        addStat(MG.t('ui.elapsed'), MG.fmtClock(S.solvedSecs * 1000));
        addStat(MG.t('g.cables.hints'), S.hints);
        card.appendChild(stats);

        card.appendChild(MG.h('p', 'cb-win-score', MG.t('g.cables.scoreLine', { n: MG.fmtScore(sc) })));

        var actions = MG.h('div', 'cb-win-actions');
        if (S.mode === 'levels' && S.level < LEVEL_DATA.length) {
          var nextBtn = MG.h('button', 'btn primary', MG.t('g.cables.next'));
          nextBtn.type = 'button';
          nextBtn.addEventListener('click', function () {
            S.level++;
            loadCurrentPuzzle(true);
            MG.audio.play('click');
          });
          actions.appendChild(nextBtn);
        } else if (S.mode === 'levels' && S.level === LEVEL_DATA.length) {
          var dailyBtn = MG.h('button', 'btn primary', MG.t('g.cables.tryDaily'));
          dailyBtn.type = 'button';
          dailyBtn.addEventListener('click', function () {
            S.mode = 'daily';
            loadCurrentPuzzle(true);
            MG.audio.play('click');
          });
          actions.appendChild(dailyBtn);
        } else {
          var goLevels = MG.h('button', 'btn primary', MG.t('g.cables.playLevels'));
          goLevels.type = 'button';
          goLevels.addEventListener('click', function () {
            S.mode = 'levels';
            loadCurrentPuzzle(true);
            MG.audio.play('click');
          });
          actions.appendChild(goLevels);
        }

        var replayBtn = MG.h('button', 'btn ghost', MG.t('g.cables.replay'));
        replayBtn.type = 'button';
        replayBtn.addEventListener('click', function () {
          loadCurrentPuzzle(true);
          MG.audio.play('click');
        });
        actions.appendChild(replayBtn);

        if (S.mode === 'levels') {
          var pickBtn = MG.h('button', 'btn ghost', MG.t('g.cables.levels'));
          pickBtn.type = 'button';
          pickBtn.addEventListener('click', function () {
            winBox.hidden = true;
            openLevelDrawer();
          });
          actions.appendChild(pickBtn);
        }

        card.appendChild(actions);
        winBox.appendChild(card);
        winBox.hidden = false;
      }

      /* ---------- 坐标与绘制 ---------- */

      var geom = { w: 300, h: 300, bx: 10, by: 10, board: 280, cell: 40 };

      function computeGeom() {
        var cw = Math.max(180, Math.round(canvasWrap.clientWidth || 320));
        var ch = Math.max(180, Math.round(canvasWrap.clientHeight || 320));
        var dpr = Math.min(w.devicePixelRatio || 1, 2);
        var pw = Math.round(cw * dpr);
        var ph = Math.round(ch * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        var pad = Math.max(10, Math.min(20, Math.min(cw, ch) * 0.04));
        var frameMargin = Math.max(8, Math.min(18, Math.min(cw, ch) * 0.032));
        var maxBoard = Math.max(120, Math.min(cw - (pad + frameMargin) * 2, ch - (pad + frameMargin) * 2));
        var N = S.puzzle ? S.puzzle.N : 5;
        var cell = Math.floor(maxBoard / N);
        var board = cell * N;
        geom = {
          w: cw, h: ch, dpr: dpr,
          bx: Math.round((cw - board) / 2),
          by: Math.round((ch - board) / 2),
          board: board, cell: cell, frameMargin: frameMargin
        };
      }

      function addPortPulse(color) {
        if (!S.puzzle) return;
        var pair = S.puzzle.ports[color];
        var now = performance.now();
        S.pulses.push({ cell: pair[0], color: color, start: now, dur: 460 });
        S.pulses.push({ cell: pair[1], color: color, start: now, dur: 460 });
      }

      function cellCenter(idx) {
        var N = S.puzzle.N;
        var r = (idx / N) | 0;
        var c = idx - r * N;
        return {
          x: geom.bx + (c + 0.5) * geom.cell,
          y: geom.by + (r + 0.5) * geom.cell
        };
      }

      function draw() {
        S.raf = 0;
        if (!S.puzzle) return;
        computeGeom();
        var ctx = canvas.getContext('2d');
        var dpr = geom.dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, geom.w, geom.h);

        var dark = !!(MG.theme && MG.theme.dark);
        var N = S.puzzle.N;
        var bx = geom.bx;
        var by = geom.by;
        var board = geom.board;
        var cell = geom.cell;
        var fm = geom.frameMargin;
        var now = performance.now();
        var needAnim = false;

        /* 1. 配线架外框（带左右安装耳螺丝孔） */
        var fx = bx - fm;
        var fy = by - fm;
        var fw = board + fm * 2;
        var fh = board + fm * 2;

        ctx.save();
        MG.roundRect(ctx, fx, fy, fw, fh, Math.max(10, fm * 0.9));
        ctx.fillStyle = dark ? '#1f2725' : '#d8ddd6';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = dark ? '#34413d' : '#b8c0b6';
        ctx.stroke();

        /* 四个角落机柜螺丝 */
        var screwR = Math.max(2.2, Math.min(4, fm * 0.24));
        var sxOff = fm * 0.48;
        var screws = [
          [fx + sxOff, fy + sxOff],
          [fx + fw - sxOff, fy + sxOff],
          [fx + sxOff, fy + fh - sxOff],
          [fx + fw - sxOff, fy + fh - sxOff]
        ];
        for (var si = 0; si < screws.length; si++) {
          ctx.beginPath();
          ctx.arc(screws[si][0], screws[si][1], screwR, 0, Math.PI * 2);
          ctx.fillStyle = dark ? '#111715' : '#a8b1a7';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(screws[si][0] - screwR * 0.55, screws[si][1]);
          ctx.lineTo(screws[si][0] + screwR * 0.55, screws[si][1]);
          ctx.strokeStyle = dark ? '#2f3b37' : '#d5dad3';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();

        /* 2. 配线板内底与网格 */
        ctx.save();
        MG.roundRect(ctx, bx, by, board, board, 6);
        ctx.fillStyle = dark ? '#131a18' : '#f1f3ef';
        ctx.fill();
        ctx.clip();

        /* 已铺线的格子叠一层柔和的同色底纹 */
        for (var idx = 0; idx < N * N; idx++) {
          var ow = S.owner[idx];
          if (ow > 0) {
            var r = (idx / N) | 0;
            var c = idx - r * N;
            var pal = CABLES[(ow - 1) % CABLES.length];
            ctx.fillStyle = MG.hexToRgba(dark ? pal.dark : pal.light, dark ? 0.2 : 0.15);
            ctx.fillRect(bx + c * cell, by + r * cell, cell, cell);
          }
        }

        /* 细网格线 */
        ctx.beginPath();
        for (var g = 1; g < N; g++) {
          var gx = bx + g * cell + 0.5;
          var gy = by + g * cell + 0.5;
          ctx.moveTo(gx, by); ctx.lineTo(gx, by + board);
          ctx.moveTo(bx, gy); ctx.lineTo(bx + board, gy);
        }
        ctx.strokeStyle = dark ? 'rgba(210,230,220,0.09)' : 'rgba(40,56,48,0.11)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        /* 配线板内边框 */
        MG.roundRect(ctx, bx, by, board, board, 6);
        ctx.strokeStyle = dark ? '#2d3a36' : '#c0c8be';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        /* 3. 网线（圆角粗线 + 深色描边 + 细高光） */
        var cableW = Math.max(7, Math.round(cell * 0.34));
        var outlineW = cableW + Math.max(3, Math.round(cell * 0.08));
        var hiW = Math.max(1.5, cableW * 0.22);

        for (var ci = 0; ci < S.paths.length; ci++) {
          var path = S.paths[ci];
          if (path.length < 2) continue;
          var col = CABLES[ci % CABLES.length];
          var mainColor = dark ? col.dark : col.light;
          var edgeColor = dark ? col.edgeD : col.edgeL;

          var isFlashing = S.hintFlash && S.hintFlash.color === ci && now < S.hintFlash.until;
          if (isFlashing) needAnim = true;

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          ctx.beginPath();
          for (var pi = 0; pi < path.length; pi++) {
            var pt = cellCenter(path[pi]);
            if (pi === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }

          /* 提示闪光光晕 */
          if (isFlashing) {
            var pulseA = 0.35 + 0.3 * Math.sin(now / 110);
            ctx.strokeStyle = MG.hexToRgba(col.led, pulseA);
            ctx.lineWidth = outlineW + 7;
            ctx.stroke();
          }

          /* 深色外轮廓 */
          ctx.strokeStyle = edgeColor;
          ctx.lineWidth = outlineW;
          ctx.stroke();

          /* 主线色 */
          ctx.strokeStyle = mainColor;
          ctx.lineWidth = cableW;
          ctx.stroke();

          /* 顶部细高光，模拟圆润网线外皮 */
          ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.34)';
          ctx.lineWidth = hiW;
          ctx.stroke();

          /* 未连通时的活线端头小插头帽 */
          if (!isPairConnected(ci)) {
            var tip = cellCenter(path[path.length - 1]);
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, cableW * 0.56, 0, Math.PI * 2);
            ctx.fillStyle = mainColor;
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = edgeColor;
            ctx.stroke();
          }
          ctx.restore();
        }
        if (S.hintFlash && now >= S.hintFlash.until) S.hintFlash = null;

        /* 4. RJ45 网口（外壳 + 凹槽 + 金触点 + 编号 + LED 指示灯） */
        var portSize = Math.round(cell * 0.72);
        var portR = Math.max(4, Math.round(portSize * 0.2));
        var fontSize = Math.max(10, Math.round(portSize * 0.44));

        for (var k = 0; k < S.puzzle.K; k++) {
          var pair = S.puzzle.ports[k];
          var cp = CABLES[k % CABLES.length];
          var connected = isPairConnected(k);
          var isDraggingThis = S.drag && S.drag.color === k;
          var mainC = dark ? cp.dark : cp.light;
          var edgeC = dark ? cp.edgeD : cp.edgeL;

          for (var end = 0; end < 2; end++) {
            var pCenter = cellCenter(pair[end]);
            var px = Math.round(pCenter.x - portSize / 2);
            var py = Math.round(pCenter.y - portSize / 2);

            ctx.save();
            /* 拖拽高亮外圈 */
            if (isDraggingThis) {
              MG.roundRect(ctx, px - 3, py - 3, portSize + 6, portSize + 6, portR + 2);
              ctx.fillStyle = MG.hexToRgba(mainC, 0.28);
              ctx.fill();
            }

            /* RJ45 端口外壳 */
            MG.roundRect(ctx, px, py, portSize, portSize, portR);
            ctx.fillStyle = mainC;
            ctx.fill();
            ctx.lineWidth = Math.max(1.5, cell * 0.045);
            ctx.strokeStyle = edgeC;
            ctx.stroke();

            /* 顶部浅色卡口凹槽 + 4 根小金针 */
            var slotW = portSize * 0.56;
            var slotH = Math.max(3, portSize * 0.14);
            var slotX = pCenter.x - slotW / 2;
            var slotY = py + portSize * 0.11;
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            ctx.fillRect(slotX, slotY, slotW, slotH);
            ctx.fillStyle = '#e7c96b';
            var pinGap = slotW / 5;
            for (var pin = 1; pin <= 4; pin++) {
              ctx.fillRect(slotX + pin * pinGap - 0.6, slotY + 0.5, 1.2, slotH * 0.72);
            }

            /* 编号（色觉友好） */
            ctx.font = '700 ' + fontSize + 'px system-ui,-apple-system,"Segoe UI",sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.fillText(cp.label, pCenter.x, pCenter.y + portSize * 0.11 + 0.8);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(cp.label, pCenter.x, pCenter.y + portSize * 0.11);

            /* 右上角迷你 LED 指示灯 */
            var ledR = Math.max(2.2, portSize * 0.1);
            var ledX = px + portSize - ledR * 1.85;
            var ledY = py + ledR * 1.85;
            if (connected) {
              ctx.beginPath();
              ctx.arc(ledX, ledY, ledR * 2.1, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(126, 240, 168, 0.38)';
              ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(ledX, ledY, ledR, 0, Math.PI * 2);
            ctx.fillStyle = connected ? '#7ef0a8' : (dark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.28)');
            ctx.fill();
            ctx.restore();
          }
        }

        /* 5. 连通时的扩散光圈特效 */
        for (var pi2 = S.pulses.length - 1; pi2 >= 0; pi2--) {
          var pu = S.pulses[pi2];
          var t = (now - pu.start) / pu.dur;
          if (t >= 1) { S.pulses.splice(pi2, 1); continue; }
          needAnim = true;
          var pc = cellCenter(pu.cell);
          var pcol = CABLES[pu.color % CABLES.length];
          ctx.save();
          ctx.beginPath();
          ctx.arc(pc.x, pc.y, portSize * (0.48 + t * 0.48), 0, Math.PI * 2);
          ctx.strokeStyle = MG.hexToRgba(pcol.led, (1 - t) * 0.7);
          ctx.lineWidth = 2.4 * (1 - t * 0.5);
          ctx.stroke();
          ctx.restore();
        }

        if (needAnim) scheduleDraw();
      }

      function scheduleDraw() {
        if (!S.raf) S.raf = requestAnimationFrame(draw);
      }

      /* ---------- 交互（鼠标 + 触屏 Pointer Events） ---------- */

      function pointerToCell(e, clampToBoard) {
        var rect = canvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) * (geom.w / rect.width);
        var y = (e.clientY - rect.top) * (geom.h / rect.height);
        var N = S.puzzle.N;
        var c = Math.floor((x - geom.bx) / geom.cell);
        var r = Math.floor((y - geom.by) / geom.cell);
        if (clampToBoard) {
          c = MG.clamp(c, 0, N - 1);
          r = MG.clamp(r, 0, N - 1);
          return r * N + c;
        }
        if (r < 0 || r >= N || c < 0 || c >= N) return -1;
        return r * N + c;
      }

      function stepToward(targetIdx) {
        var d = S.drag;
        if (!d) return;
        var color = d.color;
        var path = S.paths[color];
        if (!path.length) return;
        var N = S.puzzle.N;
        var maxSteps = N * 2;
        var changed = false;

        for (var step = 0; step < maxSteps; step++) {
          var tip = path[path.length - 1];
          if (tip === targetIdx) break;
          var tr = (targetIdx / N) | 0, tc = targetIdx - tr * N;
          var cr = (tip / N) | 0, cc = tip - cr * N;
          var dr = tr - cr, dc = tc - cc;

          /* 优先沿距离更大的方向走一步；如果被阻挡则试另一方向 */
          var tries = [];
          if (Math.abs(dr) >= Math.abs(dc)) {
            if (dr !== 0) tries.push(tip + (dr > 0 ? N : -N));
            if (dc !== 0) tries.push(tip + (dc > 0 ? 1 : -1));
          } else {
            if (dc !== 0) tries.push(tip + (dc > 0 ? 1 : -1));
            if (dr !== 0) tries.push(tip + (dr > 0 ? N : -N));
          }

          var movedOne = false;
          for (var ti = 0; ti < tries.length; ti++) {
            var next = tries[ti];
            /* 情况 1：拖回自己的线路 → 退线 */
            var selfIdx = path.indexOf(next);
            if (selfIdx >= 0) {
              path.length = selfIdx + 1;
              d.moved = true;
              changed = true;
              movedOne = true;
              rebuildOwner();
              break;
            }
            /* 已经连到另一个同色端口，就不能继续往前穿出去了（但上面已允许回拖退线） */
            if (isPairConnected(color)) continue;

            /* 情况 2：撞到别的颜色的端口 → 阻挡 */
            var pg = S.puzzle.portGrid[next];
            if (pg > 0 && pg !== color + 1) continue;

            /* 情况 3：撞到别的颜色的线 → 在此处切断对方网线 */
            var ow = S.owner[next];
            if (ow > 0 && ow !== color + 1) {
              var other = ow - 1;
              var op = S.paths[other];
              var cutPos = op.indexOf(next);
              if (cutPos > 1) op.length = cutPos;
              else S.paths[other] = [];
            }

            /* 前进一步 */
            path.push(next);
            d.moved = true;
            changed = true;
            movedOne = true;
            rebuildOwner();

            if (isPairConnected(color)) {
              addPortPulse(color);
              playLatchSound();
            } else {
              playStepSound();
            }
            break;
          }
          if (!movedOne) break;
        }

        if (changed) {
          paintChrome();
          scheduleDraw();
          if (isSolved()) {
            finalizeDrag(false);
            onSolve();
          }
        }
      }

      function finalizeDrag(wasCancel) {
        var d = S.drag;
        if (!d) return;
        S.drag = null;
        if (wasCancel) {
          S.paths = d.snap;
          rebuildOwner();
          paintChrome();
          scheduleDraw();
          return;
        }
        var path = S.paths[d.color];
        if (!d.moved) {
          /* 轻点端口：清除该条网线；轻点线头则保持不动 */
          if (d.onPort) {
            S.paths[d.color] = [];
            rebuildOwner();
            if (d.hadCable) {
              S.undoStack.push(d.snap);
              S.moves++;
              MG.audio.play('click');
            }
          }
        } else {
          /* 拖过之后如果只剩孤立 1 格，则清空 */
          if (path.length <= 1) {
            S.paths[d.color] = [];
            rebuildOwner();
          }
          if (!pathsEqual(S.paths, d.snap)) {
            S.undoStack.push(d.snap);
            S.moves++;
          }
        }
        paintChrome();
        hud();
        scheduleDraw();
      }

      var offDown = MG.on(canvas, 'pointerdown', function (e) {
        if (!S.running || S.solved || S.drawerOpen || !S.puzzle) return;
        if (e.button && e.button !== 0) return;
        var idx = pointerToCell(e, false);
        if (idx < 0) return;

        var pg = S.puzzle.portGrid[idx];
        var ow = S.owner[idx];
        var color = -1;
        var onPort = false;
        var hadCable = false;
        var snap = clonePaths();

        if (pg > 0) {
          color = pg - 1;
          onPort = true;
          hadCable = S.paths[color].length > 1;
          S.paths[color] = [idx];
          rebuildOwner();
        } else if (ow > 0) {
          color = ow - 1;
          var pos = S.paths[color].indexOf(idx);
          if (pos >= 0) {
            S.paths[color] = S.paths[color].slice(0, pos + 1);
            rebuildOwner();
          }
        } else {
          return;
        }

        e.preventDefault();
        S.drag = { id: e.pointerId, color: color, onPort: onPort, hadCable: hadCable, snap: snap, moved: false };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        paintChrome();
        scheduleDraw();
      });

      var offMove = MG.on(canvas, 'pointermove', function (e) {
        if (!S.running || S.solved || !S.puzzle) return;
        if (S.drag && S.drag.id === e.pointerId) {
          e.preventDefault();
          var idx = pointerToCell(e, true);
          stepToward(idx);
          return;
        }
        var hIdx = pointerToCell(e, false);
        canvas.style.cursor = (hIdx >= 0 && (S.puzzle.portGrid[hIdx] > 0 || S.owner[hIdx] > 0)) ? 'pointer' : '';
      });

      var offUp = MG.on(canvas, 'pointerup', function (e) {
        if (S.drag && S.drag.id === e.pointerId) finalizeDrag(false);
      });

      var offCancel = MG.on(canvas, 'pointercancel', function (e) {
        if (S.drag && S.drag.id === e.pointerId) finalizeDrag(true);
      });

      /* 键盘快捷键：使用捕获阶段，让运行中的 H 触发提示而不是打开规则弹窗（? 仍打开规则） */
      var offKey = MG.on(document, 'keydown', function (e) {
        if (!S.running) return;
        if (document.body.classList.contains('faking')) return;
        if (e.target && e.target.closest && e.target.closest('input, textarea')) return;

        var k = e.key;
        if (S.drawerOpen) {
          if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLevelDrawer(); }
          return;
        }
        if (S.solved && !winBox.hidden) {
          if (k === 'Enter' || k === ' ') {
            e.preventDefault(); e.stopPropagation();
            var pri = winBox.querySelector('.btn.primary');
            if (pri) pri.click();
          }
          return;
        }
        if ((e.metaKey || e.ctrlKey) && (k === 'z' || k === 'Z')) {
          e.preventDefault(); e.stopPropagation(); undo(); return;
        }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (k === 'z' || k === 'Z') { e.preventDefault(); e.stopPropagation(); undo(); return; }
        if (k === 'r' || k === 'R') { e.preventDefault(); e.stopPropagation(); restartBoard(); return; }
        if (k === 'h' || k === 'H') { e.preventDefault(); e.stopPropagation(); giveHint(); }
      }, true);

      /* 主题切换监听（实时重绘深浅色） */
      var themeObs = null;
      if (w.MutationObserver) {
        themeObs = new w.MutationObserver(function () { scheduleDraw(); });
        themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }

      /* 容器尺寸 / 全屏自适应 */
      var offResize;
      if (w.ResizeObserver) {
        var ro = new w.ResizeObserver(function () { scheduleDraw(); });
        ro.observe(canvasWrap);
        offResize = function () { ro.disconnect(); };
      } else {
        offResize = MG.on(w, 'resize', scheduleDraw);
      }

      /* 开始面板附加选项：选择「关卡」还是「每日 7×7」 */
      function panelExtra() {
        if (isHubDaily) return null;
        var box = MG.h('div', 'cb-start-pick');
        box.appendChild(MG.h('span', 'cb-start-label', MG.t('g.cables.pickMode')));
        var bLv = MG.h('button', 'sling-cp-btn' + (S.mode === 'levels' ? ' on' : ''),
          MG.t('g.cables.startLevels', { n: S.level }));
        bLv.type = 'button';
        var bDy = MG.h('button', 'sling-cp-btn' + (S.mode === 'daily' ? ' on' : ''),
          MG.t('g.cables.startDaily'));
        bDy.type = 'button';
        function pick(m) {
          S.mode = m;
          bLv.classList.toggle('on', m === 'levels');
          bDy.classList.toggle('on', m === 'daily');
          loadCurrentPuzzle(false);
        }
        bLv.addEventListener('click', function () { pick('levels'); });
        bDy.addEventListener('click', function () { pick('daily'); });
        box.appendChild(bLv);
        box.appendChild(bDy);
        return box;
      }

      /* 初始预览盘面 */
      loadCurrentPuzzle(false);
      host.score(0);

      return {
        panelExtra: panelExtra,
        start: function () {
          S.running = true;
          S.t0 = Date.now();
          S.pausedAt = 0;
          if (S.solved) loadCurrentPuzzle(true);
          clearInterval(S.tick);
          S.tick = setInterval(function () { if (S.running && !S.solved) hud(); }, 1000);
          paintChrome();
          hud();
          scheduleDraw();
        },
        pause: function () {
          if (!S.running) return;
          S.running = false;
          S.pausedAt = Date.now();
          if (S.drag) finalizeDrag(true);
          clearInterval(S.tick);
          paintChrome();
        },
        resume: function () {
          if (S.running) return;
          if (S.pausedAt && S.t0) S.t0 += Date.now() - S.pausedAt;
          S.pausedAt = 0;
          S.running = true;
          clearInterval(S.tick);
          S.tick = setInterval(function () { if (S.running && !S.solved) hud(); }, 1000);
          paintChrome();
          hud();
          scheduleDraw();
        },
        destroy: function () {
          S.running = false;
          clearTimers();
          clearInterval(S.tick);
          if (S.raf) cancelAnimationFrame(S.raf);
          offDown(); offMove(); offUp(); offCancel(); offKey(); offResize();
          if (themeObs) themeObs.disconnect();
        }
      };
    }
  });
})(window);
