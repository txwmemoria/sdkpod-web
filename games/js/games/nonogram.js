/* =========================================================================
   小游戏 · 窗台数织（Nonogram）
   每行每列的数字是连续涂色格的长度。涂完就是一幅小画。
   - 固定图案 24 幅（5×5 / 8×8 / 10×10），全部能一行一列推出来，不用猜。
   - 每日一题是当天随机剪出来的对称窗花，同样保证逐行可推、只有一个解。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;
  var SAVE = 'mg.nonogram';

  /* 图案里的字母是上色后的颜色，'.' 是空格 */
  var INK = {
    g: '#8fbf7f', G: '#5f9474', r: '#d9675c', p: '#e3a2a0', y: '#efc868', o: '#e29a56',
    b: '#a5795a', B: '#73533d', w: '#efe3cf', k: '#5a4a3e', u: '#86a8cc', U: '#5b7fa8', v: '#a795cf'
  };

  var PICS = [
    { id: 'sprout', rows: ['gg.gg', 'ggggg', '..g..', '..g..', 'bbbbb'] },
    { id: 'mug', rows: ['wwww.', 'wwwww', 'wwww.', 'wwww.', '.ww..'] },
    { id: 'heart', rows: ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'] },
    { id: 'house', rows: ['..r..', '.rrr.', 'rrrrr', '.w.w.', '.www.'] },
    { id: 'tulip', rows: ['p.p.p', 'ppppp', '.ppp.', '..g..', '.ggg.'] },
    { id: 'fish', rows: ['.uu.u', 'uuuuu', 'uuuuu', '.uu.u', '.....'] },
    { id: 'mushroom', rows: ['..rrrr..', '.rrrrrr.', 'rrwrrwrr', 'rrrrrrrr', '...ww...', '...ww...', '..wwww..', 'gggggggg'] },
    { id: 'carrot', rows: ['.g.gg.g.', '..gggg..', '...gg...', '.oooooo.', '.oooooo.', '..oooo..', '..oooo..', '...oo...'] },
    { id: 'umbrella', rows: ['...uu...', '.uuuuuu.', 'uuuuuuuu', 'uuuuuuuu', '...bb...', '...bb...', 'bb.bb...', '.bbbb...'] },
    { id: 'cat', rows: ['k......k', 'kk....kk', 'kkkkkkkk', 'k.kkkk.k', 'kkkkkkkk', 'kkk..kkk', '.kkkkkk.', '..kkkk..'] },
    { id: 'lamp', rows: ['..yyy...', '.yyyyy..', 'yyyyyyy.', '...k....', '...k....', '...k....', '...k....', '.kkkkk..'] },
    { id: 'duck', rows: ['..yyy...', '.yy.y...', 'ooyyy...', '..yyy..y', '..yyyyyy', '.yyyyyyy', '.yyyyyy.', '..yyyy..'] },
    { id: 'cactus', rows: ['...gg...', '.g.gg...', '.g.gg.g.', '.gggg.g.', '...gggg.', '...gg...', '.bbbbbb.', '..bbbb..'] },
    { id: 'apple', rows: ['....b...', '...b.gg.', '.rrbrrr.', 'rrrrrrrr', 'rrrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rr.rr.'] },
    { id: 'teapot', rows: ['....vv....', '...vvvv...', '..vvvvvv..', 'v.vvvvvvvv', 'vvvvvvvv.v', '.vvvvvvv.v', '..vvvvvvvv', '..vvvvvv..', '..vvvvvv..', '...vvvv...'] },
    { id: 'sunflower', rows: ['..yy..yy..', '.yyyyyyyy.', '.yybbbbyy.', '..ybbbby..', '.yybbbbyy.', '.yyyyyyyy.', '..yy.gyy..', '.....g.gg.', '.gg..gggg.', '..gggg....'] },
    { id: 'snail', rows: ['..........', '...bbbb...', '..bbbbbb..', '.bbb..bbb.', '.bb.bb.bb.', '.bb.bbbbb.', '.bbbb.bb.y', '..bbbbbb.y', 'yyyyyyyyyy', '.yyyyyyyy.'] },
    { id: 'cabbage', rows: ['...gggg...', '..gggggg..', '.gg.gg.gg.', 'ggg.gg.ggg', 'gggg..gggg', 'ggggggggg.', 'gg.gggg.gg', '.gg.gg.gg.', '..gggggg..', '...gggg...'] },
    { id: 'bird', rows: ['...uuu....', '..uuuuu...', 'oouu.uu...', '..uuuuuu..', '..uuuuuuuu', '..uuuuuuu.', '...uuuuu..', '....uuu...', '....o.o...', 'bbbbbbbbbb'] },
    { id: 'boat', rows: ['....k.....', '....kw....', '...wkww...', '..wwkwww..', '.wwwkwwww.', '....k.....', 'bbbbbbbbbb', '.bbbbbbbb.', '..bbbbbb..', 'uu.uuuu.uu'] },
    { id: 'rabbit', rows: ['.ww..ww...', '.ww..ww...', '.ww..ww...', '.wwwwww...', 'wwwwwwww..', 'w.wwww.w..', 'wwwppwww..', '.wwwwwwww.', '.wwwwwwwww', '.ww.wwwww.'] },
    { id: 'icecream', rows: ['...pppp...', '..pppppp..', '.pppppppp.', '.ppp.pppp.', '.pppppppp.', '.oooooooo.', '..oo..oo..', '..oooooo..', '...oooo...', '....oo....'] },
    { id: 'train', rows: ['kk....rrrr', 'kk....r..r', 'rr..k.r..r', 'rrrrrrrrrr', 'rrrrrrrrrr', 'rrrrrrrrrr', 'rrrrrrrrrr', '.kk.kk.kk.', '.kk.kk.kk.', 'bbbbbbbbbb'] },
    { id: 'computer', rows: ['kkkkkkkkkk', 'kuuuuuuuuk', 'ku.uuu.uuk', 'kuu.u.uuuk', 'kuuu.uuuuk', 'kkkkkkkkkk', '....kk....', '...kkkk...', '..........', '.kkkkkkkk.'] }
  ];

  /* ------------------------------------------------------------ 推理 */

  function clueOf(line) {
    var out = [], n = 0;
    for (var i = 0; i <= line.length; i++) {
      if (line[i] === 1) n++;
      else if (n) { out.push(n); n = 0; }
    }
    return out;
  }

  /* 一行的所有摆法（位掩码，bit i = 第 i 格） */
  var cache = {};
  function layouts(len, clue) {
    var k = len + ':' + clue.join(',');
    if (cache[k]) return cache[k];
    var out = [];
    (function put(at, c, mask) {
      if (c === clue.length) { out.push(mask); return; }
      var rest = 0;
      for (var i = c + 1; i < clue.length; i++) rest += clue[i] + 1;
      for (var p = at; p + clue[c] + rest <= len; p++) put(p + clue[c] + 1, c + 1, mask | (((1 << clue[c]) - 1) << p));
    })(0, 0, 0);
    return (cache[k] = out);
  }

  /* 只看一行能推出什么：已知 line（1 涂 / 0 空 / -1 不知道）→ 新的 line；矛盾返回 null */
  function deduce(line, clue) {
    var n = line.length, on = 0, off = 0, i;
    for (i = 0; i < n; i++) { if (line[i] === 1) on |= 1 << i; else if (line[i] === 0) off |= 1 << i; }
    var and = (1 << n) - 1, or = 0, any = false;
    layouts(n, clue).forEach(function (m) {
      if ((m & on) !== on || (m & off)) return;
      any = true; and &= m; or |= m;
    });
    if (!any) return null;
    var out = [];
    for (i = 0; i < n; i++) out.push(and >> i & 1 ? 1 : (or >> i & 1 ? -1 : 0));
    return out;
  }

  function cluesFor(grid, n) {
    var rows = [], cols = [];
    for (var i = 0; i < n; i++) {
      var r = [], c = [];
      for (var j = 0; j < n; j++) { r.push(grid[i * n + j]); c.push(grid[j * n + i]); }
      rows.push(clueOf(r)); cols.push(clueOf(c));
    }
    return { rows: rows, cols: cols };
  }

  /* 只靠逐行逐列推，能不能推完。推得完就说明只有一个解。
     返回还没推出来的格子数；one=true 时返回第一个新推出来的格子 */
  function lineSolve(clues, n, known, one) {
    var g = known ? known.slice() : new Array(n * n).fill(-1);
    var again = true;
    while (again) {
      again = false;
      for (var k = 0; k < n * 2; k++) {
        var row = k < n, a = row ? k : k - n, line = [], i;
        for (i = 0; i < n; i++) line.push(g[row ? a * n + i : i * n + a]);
        var next = deduce(line, row ? clues.rows[a] : clues.cols[a]);
        if (!next) return one ? null : -1;
        for (i = 0; i < n; i++) {
          if (next[i] === line[i]) continue;
          var at = row ? a * n + i : i * n + a;
          g[at] = next[i];
          if (one) return { at: at, v: next[i], line: k };
          again = true;
        }
      }
    }
    if (one) return null;
    var left = 0;
    for (var x = 0; x < g.length; x++) if (g[x] < 0) left++;
    return left;
  }

  function fromRows(rows) {
    var g = [];
    rows.forEach(function (r) { for (var i = 0; i < r.length; i++) g.push(r[i] === '.' ? 0 : 1); });
    return g;
  }

  /* 当天的窗花：剪一个角，折开就是八面对称 */
  function papercut() {
    var n = 10, h = 5;
    for (var tries = 0; tries < 6000; tries++) {
      var q = [], r, c;
      for (r = 0; r < h; r++) q.push([]);
      for (r = 0; r < h; r++) for (c = r; c < h; c++) q[r][c] = q[c][r] = MG.rand(0, 1) < 0.6 ? 1 : 0;
      var g = [], on = 0;
      for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
        var v = q[r < h ? r : n - 1 - r][c < h ? c : n - 1 - c];
        g.push(v); on += v;
      }
      if (on < 44 || on > 72) continue;
      var clues = cluesFor(g, n);
      /* 空行太多不好看；也别让每一行都一眼看穿 */
      if (clues.rows.some(function (x) { return !x.length; })) continue;
      if (lineSolve(clues, n) === 0) return g;
    }
    return fromRows(PICS[PICS.length - 1].rows);
  }

  MG._nonogram = { PICS: PICS, INK: INK, fromRows: fromRows, cluesFor: cluesFor, lineSolve: lineSolve, papercut: papercut };

  /* ------------------------------------------------------------ 游戏 */

  MG.register({
    id: 'nonogram',
    name: '窗台数织',
    icon: '🖼️',
    accent: '#c98276',
    tagline: '按数字涂格子，涂完是一幅小画。',
    tags: ['解谜', '数字'],
    duration: '约 4 分钟',

    mount: function (stage, host) {
      stage.textContent = '';
      var daily = MG.kit.isDaily();
      var save = MG.kit.load(SAVE, {});
      if (!save.done || typeof save.done !== 'object') save.done = {};
      var P = null; /* { n, sol, clues, name, colors } */
      var state = [], undoStack = [];
      var S = { running: false, done: false, tool: 1, hints: 0, stroke: null, cur: -1, timer: 0 };
      var clock = MG.kit.clock(hud);

      var wrap = MG.h('div', 'nn-wrap');
      var board = MG.h('div', 'nn-board');
      wrap.appendChild(board);
      stage.appendChild(wrap);
      var bar = MG.kit.bar(stage);
      var fillBtn = bar.add('■ ' + MG.t('g.nonogram.fill'), 'F', function () { setTool(1); });
      var markBtn = bar.add('✕ ' + MG.t('g.nonogram.mark'), 'X', function () { setTool(0); });
      var undoBtn = bar.add(MG.t('g.nonogram.undo'), 'U', undo);
      var hintBtn = bar.add(MG.t('g.nonogram.hint'), 'T', hint);
      var cells = [], rowEls = [], colEls = [];

      function nextLevel() {
        for (var i = 0; i < PICS.length; i++) if (!save.done[PICS[i].id]) return i;
        return MG.randInt(0, PICS.length - 1);
      }
      if (!(save.cur >= 0 && save.cur < PICS.length)) save.cur = nextLevel();

      function load() {
        if (daily) {
          MG.kit.seedDaily();
          var g = papercut();
          P = { n: 10, sol: g, name: MG.t('g.nonogram.papercut'), colors: g.map(function () { return INK.r; }) };
        } else {
          var pic = PICS[save.cur];
          P = {
            id: pic.id, n: pic.rows.length, sol: fromRows(pic.rows), name: MG.t('g.nonogram.pic.' + pic.id),
            colors: pic.rows.join('').split('').map(function (ch) { return INK[ch] || ''; })
          };
        }
        P.clues = cluesFor(P.sol, P.n);
        state = new Array(P.n * P.n).fill(-1);
        undoStack = [];
        build();
      }

      /* -------- 棋盘 DOM：左上角空，上面一排列数字，左边一列行数字 -------- */
      function build() {
        board.textContent = '';
        board.classList.remove('done');
        cells = []; rowEls = []; colEls = [];
        var n = P.n, i, j;
        board.appendChild(MG.h('div', 'nn-corner'));
        function clueEl(cls, clue) {
          var el = MG.h('div', 'nn-clue ' + cls);
          (clue.length ? clue : [0]).forEach(function (v) { el.appendChild(MG.h('i', null, String(v))); });
          return el;
        }
        for (i = 0; i < n; i++) { colEls.push(clueEl('nn-col', P.clues.cols[i])); board.appendChild(colEls[i]); }
        for (i = 0; i < n; i++) {
          rowEls.push(clueEl('nn-row', P.clues.rows[i]));
          board.appendChild(rowEls[i]);
          for (j = 0; j < n; j++) {
            var c = MG.h('div', 'nn-cell' + (j % 5 === 4 && j < n - 1 ? ' br' : '') + (i % 5 === 4 && i < n - 1 ? ' bb' : ''));
            c.dataset.i = String(i * n + j);
            cells.push(c);
            board.appendChild(c);
          }
        }
        fit();
        paint();
      }

      function fit() {
        if (!P) return;
        var n = P.n;
        var rm = Math.max.apply(null, P.clues.rows.map(function (c) { return c.length; }));
        var cm = Math.max.apply(null, P.clues.cols.map(function (c) { return c.length; }));
        var W = stage.clientWidth - 16, H = stage.clientHeight - 68;
        /* 数字区按格子大小的比例留 */
        var ru = Math.max(1, rm) * 0.5 + 0.35, cu = Math.max(1, cm) * 0.6 + 0.25;
        var s = Math.max(16, Math.floor(Math.min(W / (n + ru), H / (n + cu), 58)));
        board.style.gridTemplateColumns = Math.ceil(ru * s) + 'px repeat(' + n + ',' + s + 'px)';
        board.style.gridTemplateRows = Math.ceil(cu * s) + 'px repeat(' + n + ',' + s + 'px)';
        board.style.fontSize = Math.max(10, Math.min(18, s * 0.48)) + 'px';
      }

      function lineAt(k) {
        var n = P.n, out = [];
        for (var i = 0; i < n; i++) out.push(state[k < n ? k * n + i : i * n + k - n]);
        return out;
      }
      function lineDone(k) {
        var clue = k < P.n ? P.clues.rows[k] : P.clues.cols[k - P.n];
        return clueOf(lineAt(k)).join() === clue.join();
      }
      function paint() {
        var n = P.n;
        for (var i = 0; i < cells.length; i++) {
          cells[i].classList.toggle('on', state[i] === 1);
          cells[i].classList.toggle('x', state[i] === 0);
          cells[i].classList.toggle('cur', S.cur === i);
        }
        for (var k = 0; k < n; k++) {
          rowEls[k].classList.toggle('ok', lineDone(k));
          colEls[k].classList.toggle('ok', lineDone(n + k));
        }
        undoBtn.disabled = !S.running || !undoStack.length;
        hintBtn.disabled = fillBtn.disabled = markBtn.disabled = !S.running;
      }
      function setTool(t) {
        S.tool = t;
        fillBtn.classList.toggle('kit-on', t === 1);
        markBtn.classList.toggle('kit-on', t === 0);
      }

      function filled() { var k = 0; for (var i = 0; i < state.length; i++) if (state[i] === 1) k++; return k; }
      function total() { var k = 0; for (var i = 0; i < P.sol.length; i++) k += P.sol[i]; return k; }
      function score() {
        var base = P.n === 5 ? 400 : P.n === 8 ? 800 : 1200;
        return Math.max(100, base - clock.secs() - S.hints * 60);
      }
      function hud() {
        var m = {};
        m[MG.t('g.nonogram.filled')] = filled() + ' / ' + total();
        m[MG.t('ui.elapsed')] = clock.text();
        host.meta(m);
        if (S.running) host.score(score());
      }

      function solved() {
        for (var k = 0; k < P.n * 2; k++) if (!lineDone(k)) return false;
        return true;
      }
      function check() {
        paint();
        hud();
        if (!S.done && solved()) win();
      }

      function win() {
        S.done = true;
        S.stroke = null;
        clock.stop();
        var sc = score(), secs = clock.secs();
        host.score(sc);
        S.cur = -1;
        paint();
        board.classList.add('done');
        cells.forEach(function (c, i) {
          c.classList.remove('x');
          if (P.sol[i]) {
            c.style.setProperty('--ink-c', P.colors[i]);
            c.style.transitionDelay = ((i % P.n) + Math.floor(i / P.n)) * 28 + 'ms';
          }
        });
        undoBtn.disabled = hintBtn.disabled = fillBtn.disabled = markBtn.disabled = true;
        MG.audio.play('win');
        if (!daily) {
          var old = save.done[P.id];
          save.done[P.id] = old ? Math.min(old, Math.max(1, secs)) : Math.max(1, secs);
          save.cur = nextLevel();
          MG.kit.save(SAVE, save);
        }
        S.timer = setTimeout(function () {
          S.running = false;
          host.finish({
            score: sc,
            note: MG.t('g.nonogram.note', { name: P.name, time: MG.fmtClock(secs * 1000), hints: S.hints }),
            meta: { won: true, size: P.n, hints: S.hints, seconds: secs, all: PICS.every(function (p) { return save.done[p.id]; }) }
          });
        }, 2100);
      }

      /* -------- 涂格：按住能连着涂一行或一列，已经有内容的格子不会被盖掉 -------- */
      function cellAt(e) {
        var el = document.elementFromPoint(e.clientX, e.clientY);
        el = el && el.closest ? el.closest('.nn-cell') : null;
        return el && board.contains(el) ? Number(el.dataset.i) : -1;
      }
      function put(i) {
        var s = S.stroke;
        if (state[i] !== s.from || s.seen[i]) return;
        s.seen[i] = 1;
        s.log.push([i, state[i]]);
        state[i] = s.to;
      }
      function beginStroke(i, v) {
        S.stroke = { from: state[i], to: state[i] === v ? -1 : v, start: i, axis: 0, last: i, seen: {}, log: [] };
        put(i);
      }
      function endStroke() {
        var s = S.stroke;
        S.stroke = null;
        if (!s || !s.log.length) return;
        undoStack.push(s.log);
        MG.audio.play('click');
        check();
      }

      var offs = [
        MG.on(board, 'pointerdown', function (e) {
          if (!S.running || S.done || S.stroke) return;
          var i = cellAt(e);
          if (i < 0) return;
          e.preventDefault();
          S.cur = -1;
          beginStroke(i, e.button === 2 ? 0 : S.tool);
          S.stroke.pid = e.pointerId;
          try { board.setPointerCapture(e.pointerId); } catch (err) {}
          paint();
        }),
        MG.on(board, 'pointermove', function (e) {
          var s = S.stroke;
          if (!s || s.pid !== e.pointerId) return;
          var i = cellAt(e), n = P.n;
          if (i < 0) return;
          var r0 = Math.floor(s.start / n), c0 = s.start % n, r = Math.floor(i / n), c = i % n;
          if (!s.axis && i !== s.start) s.axis = Math.abs(c - c0) >= Math.abs(r - r0) ? 1 : 2;
          if (!s.axis) return;
          /* 锁在起手的那一行 / 那一列，手指歪一点也不会涂到旁边；滑快了中间的格子补上 */
          var a = s.axis === 1 ? s.last % n : Math.floor(s.last / n), b = s.axis === 1 ? c : r;
          for (var k = a; ; k += b > a ? 1 : -1) {
            put(s.axis === 1 ? r0 * n + k : k * n + c0);
            if (k === b) break;
          }
          s.last = s.axis === 1 ? r0 * n + b : b * n + c0;
          paint();
        }),
        MG.on(board, 'pointerup', function (e) { if (S.stroke && S.stroke.pid === e.pointerId) endStroke(); }),
        MG.on(board, 'pointercancel', function (e) { if (S.stroke && S.stroke.pid === e.pointerId) endStroke(); }),
        MG.on(board, 'contextmenu', function (e) { e.preventDefault(); }),
        MG.on(w, 'keydown', function (e) {
          if (!S.running || S.done) return;
          var k = e.key.toLowerCase();
          if (k === 'u' || ((e.metaKey || e.ctrlKey) && k === 'z')) { e.preventDefault(); undo(); return; }
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          if (k === 't') { e.preventDefault(); hint(); return; }
          var n = P.n, d = { arrowup: -n, arrowdown: n, arrowleft: -1, arrowright: 1 }[k];
          if (d) {
            e.preventDefault();
            if (S.cur < 0) S.cur = 0;
            else {
              var r = Math.floor(S.cur / n), c = S.cur % n;
              if (d === 1) c = (c + 1) % n; else if (d === -1) c = (c + n - 1) % n;
              else if (d > 0) r = (r + 1) % n; else r = (r + n - 1) % n;
              S.cur = r * n + c;
            }
            paint();
            return;
          }
          if (k === 'f' || k === 'x') {
            e.preventDefault();
            /* 用方向键选了格子就直接涂 / 打叉，没选就只是换工具 */
            if (S.cur < 0) { setTool(k === 'f' ? 1 : 0); return; }
            beginStroke(S.cur, k === 'f' ? 1 : 0);
            endStroke();
          }
        })
      ];

      function undo() {
        if (!S.running || S.done || S.stroke || !undoStack.length) return;
        undoStack.pop().forEach(function (x) { state[x[0]] = x[1]; });
        MG.audio.play('click');
        check();
      }

      /* 提示：先纠正涂错的格子；没错就给出从现在的局面真正推得出来的一格，并标出是哪一行 / 列 */
      function hint() {
        if (!S.running || S.done || S.stroke) return;
        var at = -1, line = -1, i;
        for (i = 0; i < state.length; i++) if (state[i] >= 0 && state[i] !== P.sol[i]) { at = i; break; }
        if (at >= 0) MG.toast(MG.t('g.nonogram.fixed'), 2200);
        else {
          var known = state.slice();
          /* 优先给要涂的格子：推出来是空的先记下，接着推 */
          for (;;) {
            var got = lineSolve(P.clues, P.n, known, true);
            if (!got) break;
            if (got.v === 1) { at = got.at; line = got.line; break; }
            known[got.at] = 0;
          }
        }
        if (at < 0) return;
        S.hints++;
        undoStack.push([[at, state[at]]]);
        state[at] = P.sol[at];
        var el = line < 0 ? null : (line < P.n ? rowEls[line] : colEls[line - P.n]);
        [cells[at], el].forEach(function (x) {
          if (!x) return;
          x.classList.remove('nn-hint'); void x.offsetWidth; x.classList.add('nn-hint');
        });
        MG.audio.play('good');
        check();
      }

      /* -------- 选图面板 -------- */
      function panelExtra() {
        var box = MG.h('div', 'kit-extra');
        box.appendChild(MG.kit.dailyPick());
        if (daily) return box;
        var grid = MG.h('div', 'nn-levels');
        PICS.forEach(function (pic, i) {
          var done = !!save.done[pic.id];
          var b = MG.h('button', 'nn-lv' + (i === save.cur ? ' on' : ''));
          b.type = 'button';
          var n = pic.rows.length;
          b.setAttribute('aria-label', done ? MG.t('g.nonogram.pic.' + pic.id) : MG.t('g.nonogram.lv', { n: i + 1, s: n }));
          b.title = b.getAttribute('aria-label');
          if (done) {
            var s = '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" aria-hidden="true">';
            pic.rows.forEach(function (row, r) {
              for (var c = 0; c < n; c++) if (row[c] !== '.') s += '<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="' + INK[row[c]] + '"/>';
            });
            b.innerHTML = s + '</svg>';
          } else {
            b.appendChild(MG.h('b', null, String(i + 1)));
            b.appendChild(MG.h('span', null, n + '×' + n));
          }
          b.addEventListener('click', function () {
            save.cur = i;
            MG.kit.save(SAVE, save);
            var all = grid.querySelectorAll('.nn-lv');
            for (var k = 0; k < all.length; k++) all[k].classList.toggle('on', k === i);
            if (!S.done) load();
          });
          grid.appendChild(b);
        });
        box.appendChild(grid);
        return box;
      }

      var ro = w.ResizeObserver ? new w.ResizeObserver(fit) : null;
      if (ro) ro.observe(stage);
      else offs.push(MG.on(w, 'resize', fit));

      load();
      setTool(1);
      hud();
      host.score(0);

      return {
        panelExtra: panelExtra,
        start: function () { S.running = true; clock.start(); paint(); hud(); },
        pause: function () { if (S.stroke) endStroke(); S.running = false; if (!S.done) clock.pause(); },
        resume: function () {
          S.running = true;
          if (!S.done) { clock.resume(); paint(); }
        },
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
