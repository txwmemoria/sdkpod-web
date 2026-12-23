/* =========================================================================
   小游戏 · 排座位
   办公区分成几个部门（颜色）。每行、每列、每个部门各坐一个人，
   任何两个人都不能挨着，斜对角也不行。
   题目随机生成：先摆好人，再从每个人的座位往外长出部门；
   只要还有第二种坐法，就把那种坐法用到的格子改划给别的部门，直到只剩一种。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;
  var SAVE = 'mg.seats';
  var SIZES = [6, 7, 8, 9];
  var BASE = { 6: 400, 7: 600, 8: 900, 9: 1200 };

  /* ------------------------------------------------------------ 出题 */

  /* 找坐法：最多找 limit 种；每种是「第 r 行坐第几列」 */
  function solutions(reg, n, limit) {
    var out = [], at = [];
    (function row(r, cols, regs) {
      if (r === n) { out.push(at.slice()); return; }
      for (var c = 0; c < n && out.length < limit; c++) {
        var g = reg[r * n + c];
        if (cols >> c & 1 || regs >> g & 1) continue;
        if (r && Math.abs(at[r - 1] - c) < 2) continue;
        at[r] = c;
        row(r + 1, cols | 1 << c, regs | 1 << g);
      }
    })(0, 0, 0);
    return out;
  }

  function neighbours(i, n) {
    var r = (i / n) | 0, c = i % n, out = [];
    if (r) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }

  /* 去掉格子 x 之后，这个部门还连在一起吗 */
  function staysWhole(reg, n, x) {
    var g = reg[x], cells = [], i;
    for (i = 0; i < n * n; i++) if (reg[i] === g && i !== x) cells.push(i);
    if (!cells.length) return false;
    var seen = {}, q = [cells[0]], k = 1;
    seen[cells[0]] = 1;
    while (q.length) {
      neighbours(q.pop(), n).forEach(function (y) {
        if (y !== x && reg[y] === g && !seen[y]) { seen[y] = 1; k++; q.push(y); }
      });
    }
    return k === cells.length;
  }

  function seatRow(n) {
    for (;;) {
      var p = [], i, ok = true;
      for (i = 0; i < n; i++) p.push(i);
      MG.kit.shuffle(p);
      for (i = 1; i < n; i++) if (Math.abs(p[i] - p[i - 1]) < 2) { ok = false; break; }
      if (ok) return p;
    }
  }

  function make(n) {
    for (;;) {
      var sol = seatRow(n), reg = [], i;
      for (i = 0; i < n * n; i++) reg.push(-1);
      sol.forEach(function (c, r) { reg[r * n + c] = r; });
      /* 部门从各自的座位往外长；每个部门快慢不同，大小就有差别 */
      var speed = sol.map(function () { return MG.rand(0.25, 1); });
      var edge = sol.map(function (c, r) { return r * n + c; });
      while (edge.length) {
        var k = MG.randInt(0, edge.length - 1), x = edge[k];
        if (MG.rand(0, 1) > speed[reg[x]]) continue;
        var open = neighbours(x, n).filter(function (y) { return reg[y] < 0; });
        if (!open.length) { edge.splice(k, 1); continue; }
        var y = MG.pick(open);
        reg[y] = reg[x];
        edge.push(y);
      }
      var key = sol.join();
      for (var step = 0; step < 160; step++) {
        var all = solutions(reg, n, 2);
        var other = all.filter(function (s) { return s.join() !== key; })[0];
        if (!other) {
          var size = [];
          for (i = 0; i < n * n; i++) size[reg[i]] = (size[reg[i]] || 0) + 1;
          /* 只有一格的部门等于白送，最多留一个 */
          if (size.filter(function (s) { return s < 2; }).length > 1) break;
          return { n: n, reg: reg, sol: sol };
        }
        var moves = [];
        other.forEach(function (c, r) {
          var z = r * n + c;
          if (sol[r] === c || !staysWhole(reg, n, z)) return;
          neighbours(z, n).forEach(function (y) { if (reg[y] !== reg[z]) moves.push([z, reg[y]]); });
        });
        if (!moves.length) break;
        var m = MG.pick(moves);
        reg[m[0]] = m[1];
      }
    }
  }

  /* 给部门配色：相邻的部门不用相近的颜色号 */
  function paintOrder(p) {
    var n = p.n, adj = [], i;
    for (i = 0; i < n; i++) adj.push({});
    for (i = 0; i < n * n; i++) neighbours(i, n).forEach(function (y) { if (p.reg[y] !== p.reg[i]) adj[p.reg[i]][p.reg[y]] = 1; });
    var best = null, bestV = -1;
    for (var t = 0; t < 60; t++) {
      var o = [];
      for (i = 0; i < 9; i++) o.push(i);
      MG.kit.shuffle(o);
      var v = 0;
      for (i = 0; i < n; i++) for (var j in adj[i]) { var d = Math.abs(o[i] - o[j]); v += Math.min(d, 9 - d) > 1 ? 1 : 0; }
      if (v > bestV) { bestV = v; best = o; }
    }
    return best;
  }

  MG._seats = { make: make, solutions: solutions, staysWhole: staysWhole, SIZES: SIZES };

  var PERSON = '<svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="#5a4a3e" stroke-width="2" stroke-linejoin="round">' +
    '<path d="M7 35c0-8 5.5-12 13-12s13 4 13 12z" fill="#fbf6ec"/><circle cx="20" cy="15" r="7.5" fill="#f3d3b5"/>' +
    '<path d="M12.300 14c0-6 3.500-8.500 7.700-8.500s7.700 2.500 7.700 8.500c-3-.5-4.500-2-5.500-4c-2 2.500-5.500 4-9.900 4z" fill="#73533d"/></g></svg>';

  /* ------------------------------------------------------------ 游戏 */

  MG.register({
    id: 'seats',
    name: '排座位',
    icon: '🪑',
    accent: '#8c86bd',
    tagline: '每行每列每个部门各坐一人，谁也别挨着谁。',
    tags: ['解谜', '点击'],
    duration: '约 3 分钟',

    mount: function (stage, host) {
      stage.textContent = '';
      var daily = MG.kit.isDaily();
      var save = MG.kit.load(SAVE, {});
      if (SIZES.indexOf(save.n) < 0) save.n = 7;
      var P = null, state = [], undoStack = [], cells = [];   /* state：0 空 · 1 打叉 · 2 坐人 */
      var S = { running: false, done: false, hints: 0, cur: -1, stroke: null, timer: 0 };
      var clock = MG.kit.clock(hud);

      var wrap = MG.h('div', 'st-wrap');
      var board = MG.h('div', 'st-board');
      wrap.appendChild(board);
      stage.appendChild(wrap);
      var bar = MG.kit.bar(stage);
      var undoBtn = bar.add(MG.t('g.seats.undo'), 'U', undo);
      var clearBtn = bar.add(MG.t('g.seats.clear'), 'R', clearAll);
      var hintBtn = bar.add(MG.t('g.seats.hint'), 'T', hint);

      function load() {
        MG.kit.seedDaily();
        P = make(daily ? 8 : save.n);
        var n = P.n, order = paintOrder(P);
        state = new Array(n * n).fill(0);
        undoStack = [];
        board.textContent = '';
        board.classList.remove('done');
        cells = P.reg.map(function (g, i) {
          var b = MG.h('div', 'st-cell c' + order[g]);
          b.dataset.i = String(i);
          var r = (i / n) | 0, c = i % n;
          /* 部门之间画粗线 */
          if (c && P.reg[i - 1] !== g) b.classList.add('l');
          if (r && P.reg[i - n] !== g) b.classList.add('t');
          b.innerHTML = '<span class="st-who">' + PERSON + '</span>';
          board.appendChild(b);
          return b;
        });
        board.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
        board.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
        fit();
        paint();
      }
      function fit() {
        if (!P) return;
        var side = Math.min(stage.clientWidth - 20, stage.clientHeight - 80, 640);
        side = Math.max(220, Math.floor(side / P.n) * P.n);
        board.style.width = board.style.height = side + 'px';
      }

      function people() { var out = []; state.forEach(function (v, i) { if (v === 2) out.push(i); }); return out; }
      function clash(a, b) {
        var n = P.n, ar = (a / n) | 0, ac = a % n, br = (b / n) | 0, bc = b % n;
        return ar === br || ac === bc || P.reg[a] === P.reg[b] || (Math.abs(ar - br) < 2 && Math.abs(ac - bc) < 2);
      }
      function paint() {
        var who = people();
        cells.forEach(function (el, i) {
          var v = state[i], bad = false, off = false;
          who.forEach(function (p) { if (p !== i && clash(p, i)) { if (v === 2) bad = true; else off = true; } });
          el.classList.toggle('on', v === 2);
          el.classList.toggle('x', v === 1);
          el.classList.toggle('off', off && !v);   /* 已经坐了人，这里不能再坐：自动点个小点 */
          el.classList.toggle('bad', bad);
          el.classList.toggle('cur', i === S.cur);
        });
        undoBtn.disabled = !S.running || !undoStack.length;
        clearBtn.disabled = !S.running || !state.some(Boolean);
        hintBtn.disabled = !S.running;
      }
      function score() { return Math.max(100, BASE[P.n] - clock.secs() - S.hints * 80); }
      function hud() {
        var m = {};
        m[MG.t('g.seats.seated')] = people().length + ' / ' + P.n;
        m[MG.t('ui.elapsed')] = clock.text();
        host.meta(m);
        if (S.running && !S.done) host.score(score());
      }

      function commit(log, sound) {
        if (!log.length) return;
        undoStack.push(log);
        MG.audio.play(sound || 'click');
        after();
      }
      function after() {
        paint();
        hud();
        var who = people();
        if (S.done || who.length !== P.n) return;
        for (var a = 0; a < who.length; a++) for (var b = a + 1; b < who.length; b++) if (clash(who[a], who[b])) return;
        win();
      }
      function set(i, v, log) { log.push([i, state[i]]); state[i] = v; }

      function undo() {
        if (!S.running || S.done || S.stroke || !undoStack.length) return;
        undoStack.pop().reverse().forEach(function (x) { state[x[0]] = x[1]; });
        MG.audio.play('click');
        after();
      }
      function clearAll() {
        if (!S.running || S.done || S.stroke) return;
        var log = [];
        state.forEach(function (v, i) { if (v) set(i, 0, log); });
        commit(log);
      }
      /* 提示：有坐错的先请起来，否则安排一个人坐到对的位置 */
      function hint() {
        if (!S.running || S.done || S.stroke) return;
        var n = P.n, wrong = people().filter(function (i) { return P.sol[(i / n) | 0] !== i % n; });
        var log = [], at;
        if (wrong.length) { at = wrong[0]; set(at, 1, log); MG.toast(MG.t('g.seats.fixed'), 2200); }
        else {
          var free = [];
          P.sol.forEach(function (c, r) { if (state[r * n + c] !== 2) free.push(r * n + c); });
          /* 先给格子最少的部门：那里本来就最好推 */
          var left = function (i) { return cells.filter(function (el, k) { return P.reg[k] === P.reg[i] && !state[k] && !el.classList.contains('off'); }).length; };
          free.sort(function (a, b) { return left(a) - left(b); });
          at = free[0];
          set(at, 2, log);
        }
        S.hints++;
        var el = cells[at];
        el.classList.remove('nn-hint'); void el.offsetWidth; el.classList.add('nn-hint');
        commit(log, 'good');
      }

      function win() {
        S.done = true;
        clock.stop();
        var sc = score(), secs = clock.secs(), n = P.n;
        host.score(sc);
        S.cur = -1;
        for (var i = 0; i < state.length; i++) if (state[i] === 1) state[i] = 0;
        paint();
        undoBtn.disabled = clearBtn.disabled = hintBtn.disabled = true;
        board.classList.add('done');
        MG.audio.play('win');
        S.timer = setTimeout(function () {
          S.running = false;
          host.finish({
            score: sc,
            note: MG.t('g.seats.note', { n: n, time: MG.fmtClock(secs * 1000), hints: S.hints }),
            meta: { won: true, size: n, hints: S.hints, seconds: secs }
          });
        }, 1500);
      }

      /* -------- 点一下：空 → 叉 → 人 → 空；按住划过去：连着打叉 -------- */
      function cellAt(e) {
        var el = document.elementFromPoint(e.clientX, e.clientY);
        el = el && el.closest ? el.closest('.st-cell') : null;
        return el && board.contains(el) ? Number(el.dataset.i) : -1;
      }
      function cycle(i) { var log = []; set(i, (state[i] + 1) % 3, log); commit(log); }

      var offs = [
        MG.on(board, 'pointerdown', function (e) {
          if (!S.running || S.done || S.stroke) return;
          var i = cellAt(e);
          if (i < 0) return;
          e.preventDefault();
          S.cur = -1;
          if (e.button === 2) { var log = []; set(i, state[i] === 2 ? 0 : 2, log); commit(log); return; }
          S.stroke = { pid: e.pointerId, at: i, moved: false, log: [] };
          try { board.setPointerCapture(e.pointerId); } catch (err) {}
        }),
        MG.on(board, 'pointermove', function (e) {
          var s = S.stroke;
          if (!s || s.pid !== e.pointerId) return;
          var i = cellAt(e);
          if (i < 0 || (i === s.at && !s.moved)) return;
          if (!s.moved) { s.moved = true; if (!state[s.at]) set(s.at, 1, s.log); }
          if (!state[i]) set(i, 1, s.log);
          paint();
        }),
        MG.on(board, 'pointerup', function (e) { endStroke(e, false); }),
        MG.on(board, 'pointercancel', function (e) { endStroke(e, true); }),
        MG.on(board, 'contextmenu', function (e) { e.preventDefault(); }),
        MG.on(w, 'keydown', function (e) {
          if (!S.running || S.done) return;
          var k = e.key.toLowerCase();
          if (k === 'u' || ((e.metaKey || e.ctrlKey) && k === 'z')) { e.preventDefault(); undo(); return; }
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          if (k === 't') { e.preventDefault(); hint(); return; }
          if (k === 'r') { e.preventDefault(); clearAll(); return; }
          var n = P.n, d = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[k];
          if (d) {
            e.preventDefault();
            if (S.cur < 0) S.cur = 0;
            else S.cur = ((((S.cur / n) | 0) + d[0] + n) % n) * n + (S.cur % n + d[1] + n) % n;
            paint();
            return;
          }
          if (S.cur < 0) return;
          if (k === 'enter') { e.preventDefault(); cycle(S.cur); }
          else if (k === 'x') { e.preventDefault(); var log = []; set(S.cur, state[S.cur] === 1 ? 0 : 1, log); commit(log); }
        })
      ];
      function endStroke(e, cancel) {
        var s = S.stroke;
        if (!s || (e && s.pid !== e.pointerId)) return;
        S.stroke = null;
        if (s.moved) commit(s.log);
        else if (!cancel) cycle(s.at);
      }

      function panelExtra() {
        var box = MG.h('div', 'kit-extra');
        box.appendChild(MG.kit.dailyPick());
        if (!daily) {
          box.appendChild(MG.kit.pick(MG.t('g.seats.size'), SIZES.map(function (n) { return { v: n, t: n + '×' + n }; }), save.n, function (n) {
            save.n = n;
            MG.kit.save(SAVE, save);
            if (!S.done) { load(); hud(); }
          }));
        }
        return box;
      }

      var ro = w.ResizeObserver ? new w.ResizeObserver(fit) : null;
      if (ro) ro.observe(stage);
      else offs.push(MG.on(w, 'resize', fit));

      load();
      hud();
      host.score(0);

      return {
        panelExtra: panelExtra,
        start: function () { S.running = true; clock.start(); paint(); hud(); },
        pause: function () { if (S.stroke) endStroke(null, true); S.running = false; if (!S.done) clock.pause(); },
        resume: function () { S.running = true; if (!S.done) { clock.resume(); paint(); } },
        destroy: function () {
          S.running = false;
          clearTimeout(S.timer);
          clock.stop();
          offs.forEach(function (f) { f(); });
          if (ro) ro.disconnect();
        }
      };
    }
  });
})(window);
