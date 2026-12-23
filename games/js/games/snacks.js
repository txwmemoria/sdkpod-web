/* =========================================================================
   小游戏 · 茶点连连看
   两个一样的茶点，用最多拐两个弯的线连得上就能收走。
   一局三盘：第一盘不动，第二盘收走后上面的往下落，第三盘左右往中间靠。
   没有能连的了会自动重新摆一次，所以不会卡死。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var COLS = 8, ROWS = 7, ROUNDS = 3;
  var KINDS = ['teacup', 'coffee', 'donut', 'milktea', 'bento', 'apple', 'strawberry', 'carrot', 'mushroom', 'honey', 'sunflower', 'cabbage', 'basket', 'calendar'];
  var HINTS = 3, SHUFFLES = 2, COMBO_MS = 4000;

  /* ------------------------------------------------------------ 规则 */
  /* 盘面 g：长度 56 的数组，-1 是空。连线可以走到盘面外一圈。 */

  /* 返回折线拐点 [[c, r]…]（含两端，盘外坐标是 -1 / COLS / ROWS），连不上返回 null */
  function link(g, a, b) {
    if (a === b || g[a] < 0 || g[a] !== g[b]) return null;
    var ac = a % COLS, ar = (a / COLS) | 0, bc = b % COLS, br = (b / COLS) | 0;
    function free(c, r) {
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
      var i = r * COLS + c;
      return g[i] < 0 || i === a || i === b;
    }
    function clear(c1, r1, c2, r2) {
      var dc = Math.sign(c2 - c1), dr = Math.sign(r2 - r1), c = c1, r = r1;
      for (;;) {
        if (!free(c, r)) return false;
        if (c === c2 && r === r2) return true;
        c += dc; r += dr;
      }
    }
    var best = null, bestLen = 1e9;
    function tryPath(pts) {
      var len = 0, i;
      for (i = 1; i < pts.length; i++) len += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]);
      if (len >= bestLen) return;
      for (i = 1; i < pts.length; i++) if (!clear(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])) return;
      bestLen = len;
      best = pts.filter(function (p, k) { return !k || p[0] !== pts[k - 1][0] || p[1] !== pts[k - 1][1]; });
    }
    /* 两个弯的线一定有一段横的或竖的「中段」，枚举它在哪一列 / 哪一行就够了（0、1 个弯是特例） */
    for (var c = -1; c <= COLS; c++) tryPath([[ac, ar], [c, ar], [c, br], [bc, br]]);
    for (var r = -1; r <= ROWS; r++) tryPath([[ac, ar], [ac, r], [bc, r], [bc, br]]);
    return best;
  }

  function findPair(g) {
    var by = {};
    for (var i = 0; i < g.length; i++) if (g[i] >= 0) (by[g[i]] = by[g[i]] || []).push(i);
    for (var k in by) {
      var l = by[k];
      for (var x = 0; x < l.length; x++) for (var y = x + 1; y < l.length; y++) if (link(g, l[x], l[y])) return [l[x], l[y]];
    }
    return null;
  }

  function deal() {
    var g = [];
    for (var i = 0; i < COLS * ROWS; i++) g.push((i >> 2) % KINDS.length);
    do { MG.kit.shuffle(g); } while (!findPair(g));
    return g;
  }

  /* 把剩下的茶点换换位置，直到至少有一对连得上 */
  function reshuffle(g) {
    var at = [], v = [];
    g.forEach(function (x, i) { if (x >= 0) { at.push(i); v.push(x); } });
    if (!at.length) return;
    do {
      MG.kit.shuffle(v);
      at.forEach(function (p, i) { g[p] = v[i]; });
    } while (!findPair(g));
  }

  /* 收走一对之后的移动，返回 from[新位置] = 旧位置 */
  function settle(g, round) {
    var from = g.map(function (_, i) { return i; });
    var out = g.map(function () { return -1; }), src = from.slice();
    function lane(cells) { /* cells：从「地面」往外排 */
      var k = 0;
      cells.forEach(function (i) { if (g[i] >= 0) { out[cells[k]] = g[i]; src[cells[k]] = i; k++; } });
    }
    var c, r, l;
    if (round === 1) {
      for (c = 0; c < COLS; c++) { l = []; for (r = ROWS - 1; r >= 0; r--) l.push(r * COLS + c); lane(l); }
    } else if (round === 2) {
      for (r = 0; r < ROWS; r++) {
        l = []; for (c = COLS / 2 - 1; c >= 0; c--) l.push(r * COLS + c); lane(l);
        l = []; for (c = COLS / 2; c < COLS; c++) l.push(r * COLS + c); lane(l);
      }
    } else return from;
    for (var i = 0; i < g.length; i++) g[i] = out[i];
    return src;
  }

  MG._snacks = { COLS: COLS, ROWS: ROWS, link: link, findPair: findPair, deal: deal, reshuffle: reshuffle, settle: settle };

  /* ------------------------------------------------------------ 游戏 */

  MG.register({
    id: 'snacks',
    name: '茶点连连看',
    icon: '🍩',
    accent: '#cf9a5c',
    tagline: '两个一样的茶点，线最多拐两个弯。',
    tags: ['消除', '点击'],
    duration: '约 4 分钟',

    mount: function (stage, host) {
      stage.textContent = '';
      MG.kit.seedDaily();
      var g = deal();
      var S = { running: false, done: false, busy: false, round: 0, sel: -1, cur: -1, pairs: 0, score: 0, hints: HINTS, shuffles: SHUFFLES, helped: 0, combo: 0, bestCombo: 0, last: 0, timers: [] };
      var clock = MG.kit.clock(hud);
      var size = 40;

      var wrap = MG.h('div', 'sn-wrap');
      var board = MG.h('div', 'sn-board');
      var NS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'sn-line');
      svg.setAttribute('viewBox', '-1 -1 ' + (COLS + 2) + ' ' + (ROWS + 2));
      wrap.appendChild(board);
      stage.appendChild(wrap);
      var bar = MG.kit.bar(stage);
      var hintBtn = bar.add('', 'T', hint);
      var shufBtn = bar.add('', 'S', shuffleBtn);
      var tiles = [];

      function later(fn, ms) { S.timers.push(setTimeout(fn, ms)); }
      function place(el, i) { el.style.transform = 'translate(' + (i % COLS) * size + 'px,' + ((i / COLS) | 0) * size + 'px)'; }

      function build(fresh) {
        board.textContent = '';
        tiles = g.map(function (k, i) {
          if (k < 0) return null;
          var b = MG.h('button', 'sn-tile' + (fresh ? ' in' : ''));
          b.type = 'button';
          b.tabIndex = -1;
          b.setAttribute('aria-label', MG.t('g.snacks.k.' + KINDS[k]));
          b.innerHTML = '<span>' + MG.art.html(KINDS[k]) + '</span>';
          b.style.setProperty('--d', ((i % COLS) + ((i / COLS) | 0)) * 22 + 'ms');
          board.appendChild(b);
          return b;
        });
        board.appendChild(svg);
        fit();
      }
      function fit() {
        var W = stage.clientWidth - 10, H = stage.clientHeight - 54;
        /* 盘外留半格，线能从外圈绕过去 */
        size = Math.max(30, Math.floor(Math.min(W / (COLS + 0.7), H / (ROWS + 0.8), 88)));
        board.style.width = size * COLS + 'px';
        board.style.height = size * ROWS + 'px';
        board.style.setProperty('--s', size + 'px');
        svg.style.left = svg.style.top = -size + 'px';
        svg.setAttribute('width', size * (COLS + 2));
        svg.setAttribute('height', size * (ROWS + 2));
        tiles.forEach(function (t, i) { if (t) place(t, i); });
      }
      function paint() {
        tiles.forEach(function (t, i) {
          if (!t) return;
          t.classList.toggle('sel', i === S.sel);
          t.classList.toggle('cur', i === S.cur);
        });
        hintBtn.textContent = MG.t('g.snacks.hint', { n: S.hints });
        shufBtn.textContent = MG.t('g.snacks.shuffle', { n: S.shuffles });
        hintBtn.disabled = !S.running || S.hints < 1;
        shufBtn.disabled = !S.running || S.shuffles < 1;
      }
      function hud() {
        var m = {};
        m[MG.t('g.snacks.round')] = Math.min(ROUNDS, S.round + 1) + ' / ' + ROUNDS;
        m[MG.t('g.snacks.left')] = g.filter(function (x) { return x >= 0; }).length / 2;
        m[MG.t('ui.elapsed')] = clock.text();
        host.meta(m);
      }

      function draw(path) {
        /* 盘外的线只走半格，别画到舞台外面 */
        var d = path.map(function (p, i) {
          var x = Math.max(-0.3, Math.min(COLS + 0.3, p[0] + 0.5)), y = Math.max(-0.3, Math.min(ROWS + 0.3, p[1] + 0.5));
          return (i ? 'L' : 'M') + x + ' ' + y;
        }).join(' ');
        var p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
        later(function () { p.remove(); }, 420);
      }

      function tap(i) {
        if (!S.running || S.busy || g[i] < 0) return;
        if (S.sel === i) { S.sel = -1; paint(); return; }
        if (S.sel < 0 || g[S.sel] !== g[i]) { S.sel = i; MG.audio.play('click'); paint(); return; }
        var path = link(g, S.sel, i);
        if (!path) {
          MG.audio.play('bad');
          var t = tiles[i];
          t.classList.remove('nope'); void t.offsetWidth; t.classList.add('nope');
          S.sel = i;
          paint();
          return;
        }
        take(S.sel, i, path);
      }

      function take(a, b, path) {
        S.busy = true;
        S.sel = -1;
        S.pairs++;
        var secs = clock.secs() * 1000;
        S.combo = S.pairs > 1 && secs - S.last <= COMBO_MS ? S.combo + 1 : 0;
        S.last = secs;
        S.bestCombo = Math.max(S.bestCombo, S.combo);
        S.score += 10 + Math.min(S.combo, 10) * 2;
        host.score(S.score);
        MG.audio.play(S.combo > 2 ? 'perfect' : 'good');
        draw(path);
        var ta = tiles[a], tb = tiles[b];
        ta.classList.remove('sel');
        [ta, tb].forEach(function (t) { t.classList.add('out'); });
        g[a] = g[b] = -1;
        tiles[a] = tiles[b] = null;
        paint();
        hud();
        later(function () {
          ta.remove(); tb.remove();
          var from = settle(g, S.round);
          tiles = from.map(function (j, i) { return g[i] < 0 ? null : tiles[j]; });
          fit();
          S.busy = false;
          if (!g.some(function (x) { return x >= 0; })) { roundDone(); return; }
          if (!findPair(g)) {
            MG.toast(MG.t('g.snacks.auto'), 2200);
            mix();
          }
          paint();
        }, 230);
      }

      function mix() {
        reshuffle(g);
        S.sel = -1;
        build(true);
        paint();
      }

      function roundDone() {
        S.score += 100;
        host.score(S.score);
        S.round++;
        if (S.round >= ROUNDS) { finish(); return; }
        MG.audio.play('win');
        MG.toast(MG.t('g.snacks.r' + S.round), 3000);
        g = deal();
        S.cur = -1;
        build(true);
        paint();
        hud();
      }

      function hint() {
        if (!S.running || S.busy || S.hints < 1) return;
        var p = findPair(g);
        if (!p) return;
        S.hints--;
        S.helped++;
        S.sel = -1;
        paint();
        p.forEach(function (i) {
          var t = tiles[i];
          t.classList.remove('tip'); void t.offsetWidth; t.classList.add('tip');
        });
        MG.audio.play('click');
      }
      function shuffleBtn() {
        if (!S.running || S.busy || S.shuffles < 1) return;
        S.shuffles--;
        S.helped++;
        MG.audio.play('click');
        mix();
      }

      function finish() {
        S.running = false;
        S.done = true;
        clock.stop();
        var secs = clock.secs();
        var sc = S.score + Math.max(0, 600 - secs) + (S.hints + S.shuffles) * 40;
        host.score(sc);
        MG.audio.play('win');
        paint();
        host.finish({
          score: sc,
          note: MG.t('g.snacks.note', { time: MG.fmtClock(secs * 1000), combo: S.bestCombo + 1 }),
          meta: { won: true, seconds: secs, helped: S.helped, combo: S.bestCombo + 1 }
        });
      }

      var offs = [
        MG.on(board, 'pointerdown', function (e) {
          if (e.button > 0) return;
          var t = e.target && e.target.closest ? e.target.closest('.sn-tile') : null;
          if (!t) return;
          e.preventDefault();
          S.cur = -1;
          var i = tiles.indexOf(t);
          if (i >= 0) tap(i);
        }),
        MG.on(w, 'keydown', function (e) {
          if (!S.running || e.metaKey || e.ctrlKey || e.altKey) return;
          var k = e.key.toLowerCase();
          if (k === 't') { e.preventDefault(); hint(); return; }
          if (k === 's') { e.preventDefault(); shuffleBtn(); return; }
          var d = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[k];
          if (d) {
            e.preventDefault();
            if (S.busy) return;
            /* 跳过空位，走到下一个还有茶点的格子 */
            var c = S.cur < 0 ? 0 : S.cur % COLS, r = S.cur < 0 ? 0 : (S.cur / COLS) | 0, n = 0;
            do {
              if (S.cur >= 0 || n) {
                c += d[0]; r += d[1];
                if (c < 0) { c = COLS - 1; r--; } else if (c >= COLS) { c = 0; r++; }
                if (r < 0) { r = ROWS - 1; if (d[1]) c = (c + COLS - 1) % COLS; } else if (r >= ROWS) { r = 0; if (d[1]) c = (c + 1) % COLS; }
              }
              n++;
            } while (g[r * COLS + c] < 0 && n < 60);
            if (g[r * COLS + c] >= 0) S.cur = r * COLS + c;
            paint();
            return;
          }
          if (k === 'enter' && S.cur >= 0) { e.preventDefault(); tap(S.cur); }
        })
      ];
      var ro = w.ResizeObserver ? new w.ResizeObserver(fit) : null;
      if (ro) ro.observe(stage);
      else offs.push(MG.on(w, 'resize', fit));

      build(false);
      paint();
      hud();
      host.score(0);

      return {
        panelExtra: MG.kit.dailyPick,
        start: function () { S.running = true; clock.start(); paint(); hud(); },
        pause: function () { S.running = false; if (!S.done) clock.pause(); },
        resume: function () { if (S.done) return; S.running = true; clock.resume(); paint(); },
        destroy: function () {
          S.running = false;
          S.timers.forEach(clearTimeout);
          clock.stop();
          offs.forEach(function (f) { f(); });
          if (ro) ro.disconnect();
        }
      };
    }
  });
})(window);
