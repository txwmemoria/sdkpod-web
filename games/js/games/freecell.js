/* =========================================================================
   小游戏 · 工位空当接龙（FreeCell）
   52 张牌全部翻开摆成 8 列，左上四个「临时工位」可以各放一张牌。
   - 发牌前用求解器验一遍，只发解得出来的牌局。
   - 提示也走同一个求解器：从现在的局面往下解，给出真正通向终点的一步。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;
  var C = MG.cards;
  var suitOf = C.suitOf, rankOf = C.rankOf, redOf = C.redOf;

  var COLS = 8, CELLS = 4;
  var DEAL_BUDGET = 6000;
  var HINT_BUDGET = 12000;

  /* ------------------------------------------------------------ 规则 */
  /* 局面：{ cols: [[id…]×8]（末尾是最上面一张）, cells: [id|-1]×4, found: [点数]×4 } */

  function clone(s) {
    return { cols: s.cols.map(function (c) { return c.slice(); }), cells: s.cells.slice(), found: s.found.slice() };
  }
  function stacks(lower, upper) { return rankOf(upper) === rankOf(lower) + 1 && redOf(upper) !== redOf(lower); }
  function fitsFound(s, id) { return s.found[suitOf(id)] === rankOf(id) - 1; }
  function won(s) { return s.found[0] + s.found[1] + s.found[2] + s.found[3] === 52; }

  /* 这一列末尾有多长的一串是接好的 */
  function runLen(col) {
    var n = col.length ? 1 : 0;
    while (n && n < col.length && stacks(col[col.length - n], col[col.length - n - 1])) n++;
    return n;
  }
  /* 一次最多能挪几张：(空工位 + 1) × 2^空列；挪进空列时那一列自己不算 */
  function capacity(s, toEmpty) {
    var free = 0, empty = 0;
    for (var i = 0; i < CELLS; i++) if (s.cells[i] < 0) free++;
    for (var c = 0; c < COLS; c++) if (!s.cols[c].length) empty++;
    if (toEmpty) empty--;
    return (free + 1) * Math.pow(2, Math.max(0, empty));
  }

  /* 走法 { a:'t'|'c' 从列/工位, i, n 张数, b:'t'|'c'|'f' 到列/工位/收牌区, j } */
  function legal(s, m) {
    var ids = m.a === 'c' ? (s.cells[m.i] >= 0 ? [s.cells[m.i]] : []) : s.cols[m.i].slice(-m.n);
    if (!ids.length) return false;
    if (m.a === 't' && m.n > runLen(s.cols[m.i])) return false;
    if (m.b === 'f') return ids.length === 1 && fitsFound(s, ids[0]);
    if (m.b === 'c') return ids.length === 1 && m.a === 't' && s.cells[m.j] < 0;
    if (m.a === 't' && m.i === m.j) return false;
    var dst = s.cols[m.j];
    if (ids.length > capacity(s, !dst.length)) return false;
    return !dst.length || stacks(ids[0], dst[dst.length - 1]);
  }
  function apply(s, m) {
    var ids;
    if (m.a === 'c') { ids = [s.cells[m.i]]; s.cells[m.i] = -1; }
    else ids = s.cols[m.i].splice(s.cols[m.i].length - m.n, m.n);
    if (m.b === 'f') s.found[suitOf(ids[0])]++;
    else if (m.b === 'c') s.cells[m.j] = ids[0];
    else Array.prototype.push.apply(s.cols[m.j], ids);
    return ids;
  }

  /* 可以放心收上去的牌：比它小一点的异色牌都已经收走，不会再有牌要接在它上面 */
  function safe(s, id) {
    var r = rankOf(id);
    if (r <= 2) return true;
    return redOf(id)
      ? r <= Math.min(s.found[0], s.found[2]) + 1
      : r <= Math.min(s.found[1], s.found[3]) + 1;
  }
  /* 剩下的每一列都已经从大到小：直接全收 */
  function sorted(s) {
    for (var c = 0; c < COLS; c++) {
      var col = s.cols[c];
      for (var i = 1; i < col.length; i++) if (rankOf(col[i]) > rankOf(col[i - 1])) return false;
    }
    return true;
  }
  /* 自动收牌，返回收走的 id（按顺序） */
  function collect(s) {
    var out = [], all = sorted(s), moved = true;
    function ok(id) { return fitsFound(s, id) && (all || safe(s, id)); }
    while (moved) {
      moved = false;
      for (var c = 0; c < COLS; c++) {
        var col = s.cols[c];
        if (col.length && ok(col[col.length - 1])) {
          var id = col.pop(); s.found[suitOf(id)]++; out.push(id); moved = true;
        }
      }
      for (var k = 0; k < CELLS; k++) {
        if (s.cells[k] >= 0 && ok(s.cells[k])) {
          var x = s.cells[k]; s.cells[k] = -1; s.found[suitOf(x)]++; out.push(x); moved = true;
        }
      }
    }
    return out;
  }

  function moves(s) {
    var out = [], c, d, k, m;
    var freeCell = s.cells.indexOf(-1), emptyCol = -1;
    for (c = 0; c < COLS; c++) if (!s.cols[c].length) { emptyCol = c; break; }

    for (k = 0; k < CELLS; k++) {
      if (s.cells[k] < 0) continue;
      m = { a: 'c', i: k, n: 1, b: 'f' };
      if (legal(s, m)) out.push(m);
      for (d = 0; d < COLS; d++) {
        if (!s.cols[d].length && d !== emptyCol) continue; /* 空列都一样 */
        m = { a: 'c', i: k, n: 1, b: 't', j: d };
        if (legal(s, m)) out.push(m);
      }
    }
    for (c = 0; c < COLS; c++) {
      var col = s.cols[c];
      if (!col.length) continue;
      m = { a: 't', i: c, n: 1, b: 'f' };
      if (legal(s, m)) out.push(m);
      var run = runLen(col);
      for (d = 0; d < COLS; d++) {
        if (d === c || !s.cols[d].length) continue;
        /* 接到有牌的列上，张数由目标那张的点数决定 */
        var n = rankOf(s.cols[d][s.cols[d].length - 1]) - rankOf(col[col.length - 1]);
        if (n < 1 || n > run) continue;
        m = { a: 't', i: c, n: n, b: 't', j: d };
        if (legal(s, m)) out.push(m);
      }
      if (emptyCol >= 0) {
        var most = Math.min(run, capacity(s, true));
        if (most < col.length) {
          out.push({ a: 't', i: c, n: most, b: 't', j: emptyCol });
          if (most > 1) out.push({ a: 't', i: c, n: 1, b: 't', j: emptyCol });
        }
      }
      if (freeCell >= 0) out.push({ a: 't', i: c, n: 1, b: 'c', j: freeCell });
    }
    return out;
  }

  /* ------------------------------------------------------------ 求解器 */
  /* 最佳优先搜索：越接近收完、压着小牌的大牌越少、工位占得越少，越先看。
     返回走法数组；预算内没找到返回 null。预算按局面数算，不看时间，
     所以每日牌局在快机器和慢机器上发出来的是同一副。 */
  function keyOf(s) {
    var a = s.cols.map(function (c) { return String.fromCharCode.apply(null, c.map(function (x) { return x + 48; })); }).sort();
    return a.join('|') + '#' + s.cells.slice().sort(function (x, y) { return x - y; }).join(',');
  }
  function estimate(s) {
    var h = (52 - s.found[0] - s.found[1] - s.found[2] - s.found[3]) * 2;
    for (var c = 0; c < COLS; c++) {
      var col = s.cols[c], low = 99;
      for (var i = 0; i < col.length; i++) {
        var id = col[i], r = rankOf(id);
        /* 下面压着更小的牌，迟早要挪走 */
        if (low < r) h += 2;
        else low = r;
        if (i && !stacks(id, col[i - 1])) h += 1;
        /* 马上要收的那张上面盖了几张 */
        if (r === s.found[suitOf(id)] + 1) h += (col.length - 1 - i) * 2;
      }
      if (!col.length) h -= 2;
    }
    for (var k = 0; k < CELLS; k++) if (s.cells[k] >= 0) h += 2;
    return h;
  }

  function solve(start, budget) {
    var heap = [], seen = Object.create(null), n = 0;
    function push(node) {
      var i = heap.length;
      heap.push(node);
      while (i) {
        var p = (i - 1) >> 1;
        if (heap[p].f <= node.f) break;
        heap[i] = heap[p]; i = p;
      }
      heap[i] = node;
    }
    function pop() {
      var top = heap[0], last = heap.pop(), len = heap.length, i = 0;
      if (len) {
        for (;;) {
          var l = i * 2 + 1;
          if (l >= len) break;
          if (l + 1 < len && heap[l + 1].f < heap[l].f) l++;
          if (heap[l].f >= last.f) break;
          heap[i] = heap[l]; i = l;
        }
        heap[i] = last;
      }
      return top;
    }
    var s0 = clone(start);
    collect(s0);
    seen[keyOf(s0)] = 1;
    push({ s: s0, f: estimate(s0), g: 0, from: null, m: null });
    while (heap.length && n++ < budget) {
      var cur = pop();
      if (won(cur.s)) {
        var path = [];
        for (var x = cur; x.m; x = x.from) path.unshift(x.m);
        solve.nodes = n;
        return path;
      }
      var ms = moves(cur.s);
      for (var i = 0; i < ms.length; i++) {
        var t = clone(cur.s);
        apply(t, ms[i]);
        collect(t);
        var k = keyOf(t);
        if (seen[k]) continue;
        seen[k] = 1;
        push({ s: t, f: estimate(t) + (cur.g + 1) * 0.3, g: cur.g + 1, from: cur, m: ms[i] });
      }
    }
    solve.nodes = n;
    return null;
  }

  function deal() {
    for (var tries = 0; tries < 12; tries++) {
      var d = [];
      for (var i = 0; i < 52; i++) d.push(i);
      MG.kit.shuffle(d);
      var s = { cols: [[], [], [], [], [], [], [], []], cells: [-1, -1, -1, -1], found: [0, 0, 0, 0] };
      for (i = 0; i < 52; i++) s.cols[i % COLS].push(d[i]);
      if (solve(s, DEAL_BUDGET)) return s;
    }
    return s;
  }

  /* 自测用 */
  MG._freecell = { deal: deal, solve: solve, legal: legal, apply: apply, collect: collect, won: won, clone: clone, moves: moves, capacity: capacity };

  /* ------------------------------------------------------------ 游戏 */

  MG.register({
    id: 'freecell',
    name: '工位空当接龙',
    icon: '🂡',
    accent: '#7d8fb8',
    tagline: '52 张牌全部翻开，四个临时工位周转。',
    tags: ['纸牌', '策略'],
    duration: '约 7 分钟',

    mount: function (stage, host) {
      stage.textContent = '';
      MG.kit.seedDaily();
      var G = deal();
      var history = [];
      var S = { running: false, done: false, moves: 0, undos: 0, hints: 0, peak: 0, stuck: false, timers: [] };
      var clock = MG.kit.clock(hud);
      var L = null;

      function layout(W, H) {
        var bar = 50, pad = Math.max(6, Math.min(24, W * 0.02));
        var gapK = W < 520 ? 0.09 : 0.16;
        var cw = Math.floor(Math.min((W - pad * 2) / (COLS + (COLS - 1) * gapK), (H - bar - pad * 2) / (1.4 * 3.7), 104));
        var ch = Math.round(cw * 1.4), gap = cw * gapK;
        var x0 = (W - cw * COLS - gap * (COLS - 1)) / 2;
        var xs = [];
        for (var i = 0; i < COLS; i++) xs.push(Math.round(x0 + i * (cw + gap)));
        L = { cw: cw, ch: ch, xs: xs, topY: pad, tabY: Math.round(pad + ch * 1.2), bottom: H - bar, fu: ch * 0.29 };
        return L;
      }
      function step(c) {
        var n = G.cols[c].length;
        return n < 2 ? L.fu : Math.min(L.fu, (L.bottom - L.tabY - L.ch) / (n - 1));
      }
      function targets() {
        var T = new Array(52), i, c;
        for (var f = 0; f < 4; f++) {
          for (i = 0; i < G.found[f]; i++) T[f * 13 + i] = { x: L.xs[4 + f], y: L.topY, z: 1 + i };
        }
        for (c = 0; c < CELLS; c++) if (G.cells[c] >= 0) T[G.cells[c]] = { x: L.xs[c], y: L.topY, z: 1 };
        for (c = 0; c < COLS; c++) {
          var st = step(c);
          for (i = 0; i < G.cols[c].length; i++) T[G.cols[c][i]] = { x: L.xs[c], y: L.tabY + i * st, z: 20 + i };
        }
        return T;
      }
      function slots() {
        var out = [], i;
        for (i = 0; i < 4; i++) out.push({ x: L.xs[i], y: L.topY, chair: true });
        for (i = 0; i < 4; i++) out.push({ x: L.xs[4 + i], y: L.topY, suit: i });
        for (i = 0; i < COLS; i++) out.push({ x: L.xs[i], y: L.tabY });
        return out;
      }

      function locate(id) {
        var k = G.cells.indexOf(id);
        if (k >= 0) return { a: 'c', i: k, n: 1 };
        for (var c = 0; c < COLS; c++) {
          var p = G.cols[c].indexOf(id);
          if (p >= 0) return { a: 't', i: c, n: G.cols[c].length - p };
        }
        return null; /* 已经收上去了 */
      }
      function canLift(src) { return !!src && (src.a === 'c' || src.n <= runLen(G.cols[src.i])); }
      function to(src, b, j) { return { a: src.a, i: src.i, n: src.n, b: b, j: j }; }

      function doMove(m) {
        history.push(JSON.stringify(G));
        apply(G, m);
        S.moves++;
        var used = 0;
        for (var k = 0; k < CELLS; k++) if (G.cells[k] >= 0) used++;
        S.peak = Math.max(S.peak, used);
        var auto = collect(G);
        var delays = {};
        auto.forEach(function (id, i) { delays[id] = 160 + i * 70; });
        table.refresh(false, delays);
        MG.audio.play(m.b === 'f' || auto.length ? 'good' : 'click');
        changed(auto.length * 70);
      }

      function tap(id) {
        var src = locate(id);
        if (!src) return;
        if (!canLift(src)) { MG.audio.play('bad'); table.shake([id]); return; }
        var m, c, empty = -1, tooMany = false;
        m = to(src, 'f');
        if (src.n === 1 && legal(G, m)) { doMove(m); return; }
        for (c = 0; c < COLS; c++) {
          if (!G.cols[c].length) { if (empty < 0) empty = c; continue; }
          m = to(src, 't', c);
          if (legal(G, m)) { doMove(m); return; }
          if (stacks(id, G.cols[c][G.cols[c].length - 1]) && !(src.a === 't' && src.i === c)) tooMany = true;
        }
        /* 没有能接的列：单张先去临时工位，一串才去空列；已经独占一列的就不来回挪 */
        var free = G.cells.indexOf(-1);
        var whole = src.a === 't' && src.n === G.cols[src.i].length;
        if (src.a === 't' && src.n === 1 && free >= 0) { doMove(to(src, 'c', free)); return; }
        if (empty >= 0 && !whole) {
          m = to(src, 't', empty);
          if (legal(G, m)) { doMove(m); return; }
          tooMany = true;
        }
        MG.audio.play('bad');
        table.shake(src.a === 'c' ? [id] : G.cols[src.i].slice(-src.n));
        if (tooMany && src.n > 1) MG.toast(MG.t('g.freecell.tooMany', { n: capacity(G, false) }), 2600);
      }

      function drop(ids, x, y) {
        var src = locate(ids[0]);
        if (!src) return false;
        var best = null, bestA = L.cw * L.ch * 0.1, tooMany = false;
        function consider(m, rx, ry) {
          var ox = Math.min(x + L.cw, rx + L.cw) - Math.max(x, rx);
          var oy = Math.min(y + L.ch, ry + L.ch) - Math.max(y, ry);
          if (ox <= 0 || oy <= 0 || ox * oy <= bestA) return;
          if (legal(G, m)) { bestA = ox * oy; best = m; }
          else if (m.b === 't' && src.n > 1 && src.i !== m.j && (!G.cols[m.j].length || stacks(ids[0], G.cols[m.j][G.cols[m.j].length - 1]))) tooMany = true;
        }
        for (var k = 0; k < CELLS; k++) consider(to(src, 'c', k), L.xs[k], L.topY);
        /* 收牌区认花色，落在哪一格都行 */
        for (var f = 0; f < 4; f++) consider(to(src, 'f'), L.xs[4 + f], L.topY);
        for (var c = 0; c < COLS; c++) {
          consider(to(src, 't', c), L.xs[c], L.tabY + Math.max(0, G.cols[c].length - 1) * step(c));
        }
        if (best) { doMove(best); return true; }
        if (tooMany) MG.toast(MG.t('g.freecell.tooMany', { n: capacity(G, false) }), 2600);
        return false;
      }

      var table = C.table(stage, {
        layout: layout, targets: targets, slots: slots,
        active: function () { return S.running && !S.done; },
        pick: function (id) {
          var src = locate(id);
          if (!canLift(src)) return null;
          return src.a === 'c' ? [id] : G.cols[src.i].slice(-src.n);
        },
        tap: tap, drop: drop
      });

      var bar = MG.kit.bar(stage);
      var undoBtn = bar.add(MG.t('g.freecell.undo'), 'U', undo);
      var hintBtn = bar.add(MG.t('g.freecell.hint'), 'T', hint);
      var settleBtn = bar.add(MG.t('g.freecell.settle'), '', function () { finish(false); });
      settleBtn.hidden = true;

      function foundCount() { return G.found[0] + G.found[1] + G.found[2] + G.found[3]; }
      function score() { return Math.max(0, foundCount() * 10 - S.undos * 5); }
      function hud() {
        var m = {};
        m[MG.t('ui.moves')] = S.moves;
        m[MG.t('ui.elapsed')] = clock.text();
        host.meta(m);
      }
      function changed(wait) {
        host.score(score());
        hud();
        undoBtn.disabled = !S.running || !history.length;
        hintBtn.disabled = !S.running;
        if (won(G)) {
          S.done = true;
          clock.stop();
          undoBtn.disabled = hintBtn.disabled = true;
          S.timers.push(setTimeout(function () { MG.audio.play('win'); }, (wait || 0) + 200));
          S.timers.push(setTimeout(function () { finish(true); }, (wait || 0) + 1000));
          return;
        }
        var stuck = !moves(G).length;
        settleBtn.hidden = !stuck;
        if (stuck && !S.stuck) MG.toast(MG.t('g.freecell.stuck'), 3400);
        S.stuck = stuck;
      }

      function undo() {
        if (!S.running || S.done || !history.length) return;
        G = JSON.parse(history.pop());
        S.undos++;
        table.refresh();
        MG.audio.play('click');
        changed();
      }

      function hint() {
        if (!S.running || S.done) return;
        var path = solve(G, HINT_BUDGET);
        if (!path || !path.length) {
          MG.toast(MG.t(moves(G).length ? 'g.freecell.noPath' : 'g.freecell.stuck'), 3400);
          return;
        }
        S.hints++;
        var m = path[0], a, b;
        var st = m.a === 't' ? step(m.i) : 0;
        a = m.a === 'c'
          ? { x: L.xs[m.i], y: L.topY }
          : { x: L.xs[m.i], y: L.tabY + (G.cols[m.i].length - m.n) * st, h: L.ch + (m.n - 1) * st };
        if (m.b === 'f') b = { x: L.xs[4 + suitOf(m.a === 'c' ? G.cells[m.i] : G.cols[m.i][G.cols[m.i].length - 1])], y: L.topY };
        else if (m.b === 'c') b = { x: L.xs[m.j], y: L.topY };
        else b = { x: L.xs[m.j], y: L.tabY + Math.max(0, G.cols[m.j].length - 1) * step(m.j) };
        table.glow([a, b], 2000);
        MG.audio.play('click');
      }

      function finish(win) {
        if (!win && S.done) return;
        S.running = false;
        S.done = true;
        clock.stop();
        var secs = clock.secs();
        var sc = score() + (win ? 200 + Math.max(0, 900 - secs - S.moves * 2) : 0);
        if (!win) MG.audio.play('over');
        host.score(sc);
        host.finish({
          score: sc,
          note: MG.t(win ? 'g.freecell.noteWin' : 'g.freecell.noteQuit', { moves: S.moves, time: MG.fmtClock(secs * 1000), n: foundCount() }),
          meta: { won: win, moves: S.moves, undos: S.undos, hints: S.hints, peak: S.peak, seconds: secs }
        });
      }

      var offKey = MG.on(w, 'keydown', function (e) {
        if (!S.running) return;
        var k = e.key.toLowerCase();
        if (k === 'u' || ((e.metaKey || e.ctrlKey) && k === 'z')) { e.preventDefault(); undo(); return; }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (k === 't') { e.preventDefault(); hint(); }
      });

      table.redraw();
      hud();
      host.score(0);
      undoBtn.disabled = hintBtn.disabled = true;

      return {
        panelExtra: MG.kit.dailyPick,
        start: function () {
          S.running = true;
          clock.start();
          /* 从右上角一张张发下来；开局就露在最上面的 A 顺手收走 */
          var delays = {};
          for (var c = 0; c < COLS; c++) G.cols[c].forEach(function (id, i) { delays[id] = (i * COLS + c) * 12; });
          collect(G);
          table.gather(L.xs[7], L.topY);
          table.refresh(false, delays);
          changed();
        },
        pause: function () { S.running = false; table.cancelDrag(); clock.pause(); },
        resume: function () {
          if (S.done) return;
          S.running = true;
          clock.resume();
          changed();
        },
        destroy: function () {
          S.running = false;
          S.timers.forEach(clearTimeout);
          clock.stop();
          offKey();
          table.destroy();
        }
      };
    }
  });
})(window);
