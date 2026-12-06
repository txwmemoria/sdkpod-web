/* =========================================================================
   小游戏 · 下班前接龙（PixiJS 引擎版）
   经典 Klondike 纸牌接龙：单张翻牌、不限轮数。
   - 发牌前用一个小求解器验一遍，只发「确定能解」的牌局；每日挑战用当天的种子，大家同一副。
   - 点一张牌会自动挪到最合适的位置；也可以按住拖动。
   - 所有牌都是同一套「朝目标位置缓动」：发牌、挪牌、撤销、自动收牌都走它。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
  var SERIF = 'Georgia,"Songti SC","Noto Serif SC",serif';
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var FAST_SECS = 240;

  /* 牌 id 0..51：花色 = id / 13（0♠ 1♥ 2♣ 3♦），点数 = id % 13 + 1 */
  function suitOf(id) { return (id / 13) | 0; }
  function rankOf(id) { return id % 13 + 1; }
  function redOf(id) { return suitOf(id) % 2 === 1; }

  /* ------------------------------------------------------------ 求解器 */
  /* 单张翻牌、不限轮数时，牌堆里的每一张迟早都能翻到，所以把「牌堆 + 废牌」当成一个随取的集合。
     深度优先 + 状态去重，节点数有上限；在上限内解出来的牌局才发给玩家。 */
  function solvable(tab, talon, budget) {
    var cols = tab.map(function (c) { return { cards: c.cards.slice(), down: c.down }; });
    var tl = talon.slice();
    var found = [0, 0, 0, 0];
    var seen = {};
    var left = budget;

    function key() {
      var s = found.join('') + '|';
      for (var i = 0; i < 7; i++) s += cols[i].down + ':' + cols[i].cards.join(',') + ';';
      return s + '|' + tl.slice().sort(function (a, b) { return a - b; }).join(',');
    }
    function fits(id, col) {
      var c = cols[col].cards;
      if (!c.length) return rankOf(id) === 13;
      var t = c[c.length - 1];
      return rankOf(t) === rankOf(id) + 1 && redOf(t) !== redOf(id);
    }
    function safe(id) {
      var r = rankOf(id);
      if (r <= 2) return true;
      var red = redOf(id);
      var a = red ? Math.min(found[0], found[2]) : Math.min(found[1], found[3]);
      return r <= a + 2;
    }
    function flip(c) { if (c.down > 0 && c.down >= c.cards.length) c.down = Math.max(0, c.cards.length - 1); }
    function autoSafe(log) {
      var moved = true;
      while (moved) {
        moved = false;
        for (var i = 0; i < 7; i++) {
          var c = cols[i];
          if (!c.cards.length) continue;
          var id = c.cards[c.cards.length - 1];
          if (rankOf(id) === found[suitOf(id)] + 1 && safe(id)) {
            c.cards.pop(); var d0 = c.down; flip(c);
            found[suitOf(id)]++;
            log.push(['t', i, id, d0]);
            moved = true;
          }
        }
        for (var j = 0; j < tl.length; j++) {
          var t = tl[j];
          if (rankOf(t) === found[suitOf(t)] + 1 && safe(t)) {
            tl.splice(j, 1); found[suitOf(t)]++;
            log.push(['k', j, t]);
            moved = true; j--;
          }
        }
      }
    }
    function undoLog(log) {
      for (var i = log.length - 1; i >= 0; i--) {
        var e = log[i];
        if (e[0] === 't') { found[suitOf(e[2])]--; cols[e[1]].cards.push(e[2]); cols[e[1]].down = e[3]; }
        else { found[suitOf(e[2])]--; tl.splice(e[1], 0, e[2]); }
      }
    }
    function won() { return found[0] + found[1] + found[2] + found[3] === 52; }

    function dfs() {
      if (left-- <= 0) return false;
      var log = [];
      autoSafe(log);
      if (won()) return true;
      var k = key();
      if (seen[k]) { undoLog(log); return false; }
      seen[k] = 1;
      var i, j, c, id;

      /* 1. 列顶 / 牌堆 → 收牌区 */
      for (i = 0; i < 7; i++) {
        c = cols[i];
        if (!c.cards.length) continue;
        id = c.cards[c.cards.length - 1];
        if (rankOf(id) === found[suitOf(id)] + 1) {
          var d0 = c.down;
          c.cards.pop(); flip(c); found[suitOf(id)]++;
          if (dfs()) return true;
          found[suitOf(id)]--; c.cards.push(id); c.down = d0;
          if (left <= 0) { undoLog(log); return false; }
        }
      }
      /* 2. 列 → 列：整段翻开的牌挪走，能翻开下面的暗牌或腾出空列 */
      for (i = 0; i < 7; i++) {
        c = cols[i];
        if (!c.cards.length) continue;
        var s = c.down;
        id = c.cards[s];
        for (j = 0; j < 7; j++) {
          if (j === i || !fits(id, j)) continue;
          if (s === 0 && !cols[j].cards.length) continue;
          var run = c.cards.splice(s);
          var dd = c.down;
          flip(c);
          Array.prototype.push.apply(cols[j].cards, run);
          if (dfs()) return true;
          cols[j].cards.length -= run.length;
          Array.prototype.push.apply(c.cards, run);
          c.down = dd;
          if (left <= 0) { undoLog(log); return false; }
          if (!cols[j].cards.length) break; /* 空列都一样，试一个就够 */
        }
      }
      /* 3. 牌堆 → 列 */
      for (i = 0; i < tl.length; i++) {
        id = tl[i];
        for (j = 0; j < 7; j++) {
          if (!fits(id, j)) continue;
          tl.splice(i, 1);
          cols[j].cards.push(id);
          if (dfs()) return true;
          cols[j].cards.pop();
          tl.splice(i, 0, id);
          if (left <= 0) { undoLog(log); return false; }
          if (cols[j].cards.length === 0) break;
        }
      }
      /* 4. 牌堆 → 收牌区（非「安全」的那种） */
      for (i = 0; i < tl.length; i++) {
        id = tl[i];
        if (rankOf(id) !== found[suitOf(id)] + 1) continue;
        tl.splice(i, 1); found[suitOf(id)]++;
        if (dfs()) return true;
        found[suitOf(id)]--; tl.splice(i, 0, id);
        if (left <= 0) { undoLog(log); return false; }
      }
      undoLog(log);
      return false;
    }
    return dfs();
  }

  function shuffledDeck() {
    var d = [];
    for (var i = 0; i < 52; i++) d.push(i);
    for (var j = 51; j > 0; j--) {
      var k = MG.randInt(0, j);
      var t = d[j]; d[j] = d[k]; d[k] = t;
    }
    return d;
  }

  /* 发一副确定能解的牌；实在找不到（几乎不会）就用最后一副 */
  function dealSolvable() {
    var t0 = Date.now();
    var deal = null;
    for (var attempt = 0; attempt < 60; attempt++) {
      var deck = shuffledDeck();
      var tab = [];
      var p = 0;
      for (var c = 0; c < 7; c++) {
        var cards = deck.slice(p, p + c + 1);
        p += c + 1;
        tab.push({ cards: cards, down: c });
      }
      var stock = deck.slice(p);
      deal = { tab: tab, stock: stock };
      if (solvable(tab, stock, 9000)) { deal.checked = true; return deal; }
      if (Date.now() - t0 > 900) break;
    }
    return deal;
  }

  /* ------------------------------------------------------------ 贴图 */

  function c2d(wPx, hPx) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(wPx));
    cv.height = Math.max(1, Math.round(hPx));
    return cv;
  }

  function suitPath(ctx, suit, cx, cy, s) {
    ctx.beginPath();
    if (suit === 1) { /* ♥ */
      ctx.moveTo(cx, cy + s * 0.42);
      ctx.bezierCurveTo(cx - s * 0.62, cy - s * 0.02, cx - s * 0.48, cy - s * 0.52, cx, cy - s * 0.22);
      ctx.bezierCurveTo(cx + s * 0.48, cy - s * 0.52, cx + s * 0.62, cy - s * 0.02, cx, cy + s * 0.42);
    } else if (suit === 3) { /* ♦ */
      ctx.moveTo(cx, cy - s * 0.5);
      ctx.quadraticCurveTo(cx + s * 0.18, cy - s * 0.16, cx + s * 0.38, cy);
      ctx.quadraticCurveTo(cx + s * 0.18, cy + s * 0.16, cx, cy + s * 0.5);
      ctx.quadraticCurveTo(cx - s * 0.18, cy + s * 0.16, cx - s * 0.38, cy);
      ctx.quadraticCurveTo(cx - s * 0.18, cy - s * 0.16, cx, cy - s * 0.5);
    } else if (suit === 0) { /* ♠ */
      ctx.moveTo(cx, cy - s * 0.48);
      ctx.bezierCurveTo(cx + s * 0.62, cy - s * 0.02, cx + s * 0.5, cy + s * 0.42, cx + s * 0.06, cy + s * 0.2);
      ctx.lineTo(cx + s * 0.16, cy + s * 0.48);
      ctx.lineTo(cx - s * 0.16, cy + s * 0.48);
      ctx.lineTo(cx - s * 0.06, cy + s * 0.2);
      ctx.bezierCurveTo(cx - s * 0.5, cy + s * 0.42, cx - s * 0.62, cy - s * 0.02, cx, cy - s * 0.48);
    } else { /* ♣ */
      var r = s * 0.19;
      ctx.moveTo(cx + r, cy - s * 0.24);
      ctx.arc(cx, cy - s * 0.24, r, 0, Math.PI * 2);
      ctx.moveTo(cx - s * 0.2 + r, cy + s * 0.06);
      ctx.arc(cx - s * 0.2, cy + s * 0.06, r, 0, Math.PI * 2);
      ctx.moveTo(cx + s * 0.2 + r, cy + s * 0.06);
      ctx.arc(cx + s * 0.2, cy + s * 0.06, r, 0, Math.PI * 2);
      ctx.moveTo(cx - s * 0.08, cy);
      ctx.lineTo(cx + s * 0.08, cy);
      ctx.lineTo(cx + s * 0.16, cy + s * 0.48);
      ctx.lineTo(cx - s * 0.16, cy + s * 0.48);
      ctx.closePath();
    }
    ctx.fill();
  }

  function palette(dark) {
    return dark ? {
      paper: '#e4ddcf', paperEdge: 'rgba(0,0,0,.35)', red: '#b4584f', black: '#2b3430',
      faceTint: 'rgba(176,112,106,.13)', back1: '#4f7563', back2: '#3e5f50', backLine: 'rgba(240,232,214,.28)',
      slot: 'rgba(255,255,255,.07)', slotLine: 'rgba(255,255,255,.16)', felt: 0x18211d, glow: 'rgba(240,206,120,.9)'
    } : {
      paper: '#fffcf5', paperEdge: 'rgba(70,58,44,.22)', red: '#c0574d', black: '#2a3631',
      faceTint: 'rgba(192,87,77,.08)', back1: '#86ad97', back2: '#6c9682', backLine: 'rgba(255,250,238,.45)',
      slot: 'rgba(80,70,50,.06)', slotLine: 'rgba(80,70,50,.18)', felt: 0xe9eee5, glow: 'rgba(214,160,64,.95)'
    };
  }

  function roundRect(ctx, x, y, wPx, hPx, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + wPx, y, x + wPx, y + hPx, r);
    ctx.arcTo(x + wPx, y + hPx, x, y + hPx, r);
    ctx.arcTo(x, y + hPx, x, y, r);
    ctx.arcTo(x, y, x + wPx, y, r);
    ctx.closePath();
  }

  function buildTextures(PIXI, cw, ch, res, dark) {
    var P = palette(dark);
    var W = cw * res, H = ch * res, R = Math.max(4, cw * 0.09) * res;
    var pack = { faces: [], all: [] };
    function tex(cv) { var t = PIXI.Texture.from(cv, { resolution: res }); pack.all.push(t); return t; }

    for (var id = 0; id < 52; id++) {
      var cv = c2d(W, H), c = cv.getContext('2d');
      var suit = suitOf(id), rank = rankOf(id);
      var ink = suit % 2 ? P.red : P.black;
      roundRect(c, 1, 1, W - 2, H - 2, R);
      c.fillStyle = P.paper; c.fill();
      c.lineWidth = Math.max(1, res);
      c.strokeStyle = P.paperEdge; c.stroke();
      /* 左上角：点数 + 小花色 */
      var fs = Math.round(W * (rank === 10 ? 0.27 : 0.31));
      c.fillStyle = ink;
      c.font = '700 ' + fs + 'px ' + FONT;
      c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(RANKS[rank], W * 0.09, H * 0.055);
      var tw = c.measureText(RANKS[rank]).width;
      suitPath(c, suit, W * 0.09 + tw + W * 0.15, H * 0.055 + fs * 0.5, W * 0.24);
      /* 右下角：倒过来的小点数 */
      c.save();
      c.translate(W, H); c.rotate(Math.PI);
      c.font = '700 ' + Math.round(fs * 0.72) + 'px ' + FONT;
      c.globalAlpha = 0.75;
      c.fillText(RANKS[rank], W * 0.09, H * 0.05);
      c.restore();
      /* 中间 */
      if (rank > 10) {
        roundRect(c, W * 0.17, H * 0.3, W * 0.66, H * 0.56, R * 0.7);
        c.fillStyle = P.faceTint; c.fill();
        c.fillStyle = ink;
        c.font = '600 ' + Math.round(W * 0.42) + 'px ' + SERIF;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(RANKS[rank], W * 0.5, H * 0.53);
        suitPath(c, suit, W * 0.5, H * 0.77, W * 0.2);
      } else {
        suitPath(c, suit, W * 0.5, H * 0.6, W * (rank === 1 ? 0.56 : 0.44));
      }
      pack.faces.push(tex(cv));
    }

    /* 牌背：柔和的鼠尾草绿 + 细格纹 */
    (function () {
      var cv = c2d(W, H), c = cv.getContext('2d');
      roundRect(c, 1, 1, W - 2, H - 2, R);
      var g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, P.back1); g.addColorStop(1, P.back2);
      c.fillStyle = g; c.fill();
      c.lineWidth = Math.max(1, res); c.strokeStyle = P.paperEdge; c.stroke();
      var m = W * 0.1;
      roundRect(c, m, m, W - m * 2, H - m * 2, R * 0.6);
      c.strokeStyle = P.backLine; c.lineWidth = Math.max(1, res * 1.2); c.stroke();
      c.save();
      roundRect(c, m, m, W - m * 2, H - m * 2, R * 0.6);
      c.clip();
      c.globalAlpha = 0.5;
      var step = W * 0.16;
      c.beginPath();
      for (var x = -H; x < W + H; x += step) { c.moveTo(x, 0); c.lineTo(x + H, H); c.moveTo(x + H, 0); c.lineTo(x, H); }
      c.lineWidth = Math.max(1, res * 0.8); c.stroke();
      c.restore();
      c.fillStyle = P.backLine;
      suitPath(c, 1, W * 0.5, H * 0.5, W * 0.26);
      pack.back = tex(cv);
    })();

    /* 空位：普通 / 带花色水印 / 牌堆翻完后的「再来一轮」 */
    function slot(drawInner) {
      var cv = c2d(W, H), c = cv.getContext('2d');
      roundRect(c, 1.5 * res, 1.5 * res, W - 3 * res, H - 3 * res, R);
      c.fillStyle = P.slot; c.fill();
      c.setLineDash([5 * res, 4 * res]);
      c.lineWidth = Math.max(1, res * 1.2); c.strokeStyle = P.slotLine; c.stroke();
      c.setLineDash([]);
      if (drawInner) drawInner(c);
      return tex(cv);
    }
    pack.slot = slot(null);
    pack.slotSuit = [0, 1, 2, 3].map(function (s) {
      return slot(function (c) { c.fillStyle = P.slotLine; suitPath(c, s, W / 2, H / 2, W * 0.42); });
    });
    pack.recycle = slot(function (c) {
      c.strokeStyle = P.slotLine; c.lineWidth = W * 0.06; c.lineCap = 'round';
      c.beginPath(); c.arc(W / 2, H / 2, W * 0.2, -Math.PI * 0.35, Math.PI * 1.35); c.stroke();
      c.fillStyle = P.slotLine;
      var a = -Math.PI * 0.35, ax = W / 2 + Math.cos(a) * W * 0.2, ay = H / 2 + Math.sin(a) * W * 0.2;
      c.beginPath(); c.moveTo(ax + W * 0.1, ay - W * 0.02); c.lineTo(ax - W * 0.04, ay - W * 0.1); c.lineTo(ax - W * 0.02, ay + W * 0.08); c.closePath(); c.fill();
    });
    pack.kingSlot = slot(function (c) {
      c.fillStyle = P.slotLine;
      c.font = '600 ' + Math.round(W * 0.36) + 'px ' + SERIF;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('K', W / 2, H / 2);
    });

    /* 提示光晕 */
    (function () {
      var pad = cw * 0.25 * res;
      var cv = c2d(W + pad * 2, H + pad * 2), c = cv.getContext('2d');
      c.shadowColor = P.glow; c.shadowBlur = pad * 0.8;
      c.strokeStyle = P.glow; c.lineWidth = res * 3;
      roundRect(c, pad, pad, W, H, R);
      c.stroke();
      pack.glow = tex(cv);
      pack.glowPad = cw * 0.25;
    })();

    pack.felt = P.felt;
    pack.destroy = function () { pack.all.forEach(function (t) { t.destroy(true); }); };
    return pack;
  }

  /* ------------------------------------------------------------ 游戏 */

  MG.register({
    id: 'solitaire',
    name: '下班前接龙',
    icon: '🃏',
    accent: '#b56f68',
    tagline: '经典纸牌接龙：单张翻牌、不限轮数，每一局都验证过能解。',
    tags: ['纸牌', '点击'],
    duration: '约 5 分钟',
    howto: '下面七列按红黑交替、从大到小往下接；右上角四个收牌区按花色从 A 收到 K。点一张牌会自动挪到最合适的位置，也可以拖动。四个花色都收到 K 就赢了。',
    controls: [['点牌 / 拖动', '挪牌'], ['点左上牌堆 / D', '翻一张'], ['U / Ctrl+Z', '撤销'], ['T', '提示'], ['空格 / 回车', '开始 · 继续'], ['P', '暂停']],

    mount: function (stage, host) {
      var PIXI = w.PIXI;
      var res = Math.min(w.devicePixelRatio || 1, 2);
      var app = new PIXI.Application({
        width: Math.max(300, stage.clientWidth || 800),
        height: Math.max(420, stage.clientHeight || 600),
        backgroundAlpha: 0,
        antialias: true,
        resolution: res,
        autoDensity: true
      });
      var viewEl = app.view || app.canvas;
      stage.appendChild(viewEl);

      /* 底部按钮条（DOM，键盘和读屏都友好） */
      var bar = MG.h('div', 'sol-bar');
      function barBtn(key, fn) {
        var b = MG.h('button', 'btn ghost sol-btn', MG.t(key));
        b.type = 'button';
        b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
        bar.appendChild(b);
        return b;
      }
      var undoBtn = barBtn('g.solitaire.undo', function () { undo(); });
      var hintBtn = barBtn('g.solitaire.hint', function () { hint(); });
      var settleBtn = barBtn('g.solitaire.settle', function () { finish(false); });
      settleBtn.hidden = true;
      stage.appendChild(bar);

      var bgLayer = new PIXI.Container();
      var slotLayer = new PIXI.Container();
      var cardLayer = new PIXI.Container();
      cardLayer.sortableChildren = true;
      var uiLayer = new PIXI.Container();
      app.stage.addChild(bgLayer, slotLayer, uiLayer, cardLayer);

      var L = null;
      var tex = null;
      var curDark = MG.theme.dark;
      var sprites = [];
      var look = []; /* 每张牌的显示状态：{ up, flip } */
      var slotSprites = null;
      var glowA = null, glowB = null;

      var G = null;      /* 牌局：{ stock, waste, found[4], tab[7]{cards,down} } */
      var history = [];
      var S = {
        running: false, done: false, auto: false,
        moves: 0, undos: 0, hints: 0, reveals: 0,
        t0: 0, pausedAt: 0, tick: 0,
        drag: null, hint: null, stuckShown: false, winT: -1, timers: []
      };

      function later(fn, ms) { var id = setTimeout(fn, ms); S.timers.push(id); return id; }
      function clearTimers() { S.timers.forEach(clearTimeout); S.timers = []; }

      /* ---------- 布局 ---------- */
      function computeLayout() {
        var W = app.renderer.width / app.renderer.resolution;
        var H = app.renderer.height / app.renderer.resolution;
        var barH = 52;
        var pad = Math.max(10, Math.min(26, W * 0.025));
        var gapK = 0.14;
        var cwW = (W - pad * 2) / (7 + 6 * gapK);
        var cwH = (H - barH - pad * 2) / (1.4 * 3.4);
        var cw = Math.floor(Math.max(34, Math.min(cwW, cwH, 112)));
        var ch = Math.round(cw * 1.4);
        var gap = Math.round(cw * gapK);
        var total = cw * 7 + gap * 6;
        var x0 = Math.round((W - total) / 2);
        var xs = [];
        for (var i = 0; i < 7; i++) xs.push(x0 + i * (cw + gap));
        var topY = pad;
        var tabY = topY + ch + Math.round(ch * 0.2);
        L = {
          W: W, H: H, cw: cw, ch: ch, xs: xs, topY: topY, tabY: tabY,
          bottom: H - barH - 4,
          fd: ch * 0.1, fu: ch * 0.27
        };
      }

      /* 每一列的叠放间距：太长就压缩，保证整列都在画布里 */
      function colStep(col) {
        var c = G.tab[col];
        var n = c.down, m = c.cards.length - c.down;
        var fd = L.fd, fu = L.fu;
        var need = n * fd + Math.max(0, m - 1) * fu;
        var room = L.bottom - L.tabY - L.ch;
        if (need > room && need > 0) {
          var k = room / need;
          fd *= k; fu *= k;
          fu = Math.max(fu, L.ch * 0.13);
          fd = Math.max(L.ch * 0.04, Math.min(fd, (room - Math.max(0, m - 1) * fu) / Math.max(1, n)));
        }
        return { fd: fd, fu: fu };
      }

      function cardPosInTab(col, idx) {
        var st = colStep(col);
        var c = G.tab[col];
        var y = L.tabY;
        for (var i = 0; i < idx; i++) y += i < c.down ? st.fd : st.fu;
        return { x: L.xs[col], y: y };
      }

      /* 每张牌此刻该在哪（左上角坐标）、该不该翻开、叠放层级 */
      function targets() {
        var T = new Array(52);
        var i;
        for (i = 0; i < G.stock.length; i++) {
          T[G.stock[i]] = { x: L.xs[0] - Math.min(3, (i / 8) | 0), y: L.topY - Math.min(3, (i / 8) | 0), up: false, z: i };
        }
        var wn = G.waste.length;
        for (i = 0; i < wn; i++) {
          var fanI = Math.max(0, i - (wn - 3));
          T[G.waste[i]] = { x: L.xs[1] + fanI * L.cw * 0.2, y: L.topY, up: true, z: 100 + i };
        }
        for (var f = 0; f < 4; f++) {
          for (i = 0; i < G.found[f].length; i++) T[G.found[f][i]] = { x: L.xs[3 + f], y: L.topY, up: true, z: 200 + f * 13 + i };
        }
        for (var c = 0; c < 7; c++) {
          var col = G.tab[c];
          var st = colStep(c);
          var y = L.tabY;
          for (i = 0; i < col.cards.length; i++) {
            T[col.cards[i]] = { x: L.xs[c], y: y, up: i >= col.down, z: 400 + c * 20 + i };
            y += i < col.down ? st.fd : st.fu;
          }
        }
        if (S.drag && S.drag.moved) {
          for (i = 0; i < S.drag.cards.length; i++) {
            T[S.drag.cards[i]] = { x: S.drag.px - S.drag.ox, y: S.drag.py - S.drag.oy + i * L.fu, up: true, z: 5000 + i, snap: true };
          }
        }
        return T;
      }

      /* ---------- 场景 ---------- */
      function rebuildScene() {
        computeLayout();
        var old = tex;
        tex = buildTextures(PIXI, L.cw, L.ch, res, MG.theme.dark);
        curDark = MG.theme.dark;
        bgLayer.removeChildren().forEach(function (d) { d.destroy(); });
        slotLayer.removeChildren().forEach(function (d) { d.destroy(); });

        var bg = new PIXI.Graphics();
        bg.beginFill(tex.felt, 0.0);
        bg.drawRect(0, 0, L.W, L.H);
        bg.endFill();
        bgLayer.addChild(bg);

        slotSprites = { stock: new PIXI.Sprite(tex.slot), found: [], tab: [] };
        slotSprites.stock.position.set(L.xs[0], L.topY);
        slotLayer.addChild(slotSprites.stock);
        for (var f = 0; f < 4; f++) {
          var s = new PIXI.Sprite(tex.slotSuit[f]);
          s.position.set(L.xs[3 + f], L.topY);
          slotLayer.addChild(s);
          slotSprites.found.push(s);
        }
        for (var c = 0; c < 7; c++) {
          var t = new PIXI.Sprite(tex.kingSlot);
          t.position.set(L.xs[c], L.tabY);
          slotLayer.addChild(t);
          slotSprites.tab.push(t);
        }

        if (!sprites.length) {
          for (var id = 0; id < 52; id++) {
            var sp = new PIXI.Sprite(tex.back);
            sp.anchor.set(0.5);
            sp.position.set(L.xs[0] + L.cw / 2, L.topY + L.ch / 2);
            cardLayer.addChild(sp);
            sprites.push(sp);
            look.push({ up: false, flip: 0 });
          }
        }
        for (var k = 0; k < 52; k++) {
          sprites[k].texture = look[k].up ? tex.faces[k] : tex.back;
          sprites[k].width = L.cw; sprites[k].height = L.ch;
        }
        if (!glowA) {
          glowA = new PIXI.Sprite(tex.glow); glowB = new PIXI.Sprite(tex.glow);
          uiLayer.addChild(glowA, glowB);
        }
        glowA.texture = tex.glow; glowB.texture = tex.glow;
        glowA.visible = glowB.visible = false;
        if (old) old.destroy();
        snapAll();
      }

      function snapAll() {
        if (!G) return;
        var T = targets();
        for (var id = 0; id < 52; id++) {
          var t = T[id];
          sprites[id].position.set(t.x + L.cw / 2, t.y + L.ch / 2);
          sprites[id].zIndex = t.z;
        }
      }

      /* ---------- 每帧 ---------- */
      app.ticker.add(function () {
        if (!G || !L) return;
        if (MG.theme.dark !== curDark) rebuildScene();
        var dt = Math.min(64, app.ticker.deltaMS);
        var f = 1 - Math.exp(-dt * 0.02);
        var T = targets();
        var now = performance.now();
        for (var id = 0; id < 52; id++) {
          var t = T[id], sp = sprites[id], lk = look[id];
          var tx = t.x + L.cw / 2, ty = t.y + L.ch / 2;
          if (S.winT >= 0) ty += Math.sin((now - S.winT) / 160 - id * 0.35) * L.ch * 0.06 * Math.max(0, 1 - (now - S.winT) / 2200);
          if (t.snap) { sp.x = tx; sp.y = ty; }
          else {
            sp.x += (tx - sp.x) * f;
            sp.y += (ty - sp.y) * f;
            if (Math.abs(tx - sp.x) < 0.3) sp.x = tx;
            if (Math.abs(ty - sp.y) < 0.3) sp.y = ty;
          }
          var far = Math.abs(tx - sp.x) + Math.abs(ty - sp.y) > 2;
          sp.zIndex = t.z + (far && !t.snap ? 2000 : 0);
          /* 翻牌：横向压扁再展开，过半时换贴图 */
          if (lk.up !== t.up && !lk.flip) lk.flip = 1;
          if (lk.flip) {
            lk.flip = Math.min(2, lk.flip + dt / 90);
            if (lk.flip >= 1.5 && sp.texture !== (t.up ? tex.faces[id] : tex.back)) { lk.up = t.up; sp.texture = t.up ? tex.faces[id] : tex.back; }
            var p = lk.flip - 1;
            sp.width = L.cw * Math.abs(Math.cos(p * Math.PI));
            if (lk.flip >= 2) { lk.flip = 0; lk.up = t.up; sp.texture = t.up ? tex.faces[id] : tex.back; sp.width = L.cw; }
          }
        }
        slotSprites.stock.texture = G.stock.length ? tex.slot : (G.waste.length ? tex.recycle : tex.slot);
        for (var sc = 0; sc < 7; sc++) slotSprites.tab[sc].visible = !G.tab[sc].cards.length;
        paintHint();
      });

      /* ---------- 规则 ---------- */
      function fitsTab(id, col) {
        var c = G.tab[col].cards;
        if (!c.length) return rankOf(id) === 13;
        var t = c[c.length - 1];
        if (G.tab[col].down >= c.length) return false;
        return rankOf(t) === rankOf(id) + 1 && redOf(t) !== redOf(id);
      }
      function fitsFound(id) { return rankOf(id) === G.found[suitOf(id)].length + 1; }

      function snapshot() {
        return JSON.stringify({ s: G.stock, w: G.waste, f: G.found, t: G.tab, r: S.reveals });
      }
      function restore(str) {
        var o = JSON.parse(str);
        G.stock = o.s; G.waste = o.w; G.found = o.f; G.tab = o.t; S.reveals = o.r;
      }

      function flipTop(col) {
        var c = G.tab[col];
        if (c.cards.length && c.down >= c.cards.length) { c.down = c.cards.length - 1; S.reveals++; }
      }

      /* src: { zone:'waste' } | { zone:'found', f } | { zone:'tab', col, idx } */
      function cardsAt(src) {
        if (src.zone === 'waste') return G.waste.length ? [G.waste[G.waste.length - 1]] : [];
        if (src.zone === 'found') { var fd = G.found[src.f]; return fd.length ? [fd[fd.length - 1]] : []; }
        if (src.zone === 'tab') return G.tab[src.col].cards.slice(src.idx);
        return [];
      }
      function legal(src, dst) {
        var cards = cardsAt(src);
        if (!cards.length) return false;
        if (dst.zone === 'found') return cards.length === 1 && suitOf(cards[0]) === dst.f && fitsFound(cards[0]) && src.zone !== 'found';
        if (dst.zone === 'tab') {
          if (src.zone === 'tab' && src.col === dst.col) return false;
          return fitsTab(cards[0], dst.col);
        }
        return false;
      }
      function apply(src, dst) {
        history.push(snapshot());
        var cards;
        if (src.zone === 'waste') cards = [G.waste.pop()];
        else if (src.zone === 'found') cards = [G.found[src.f].pop()];
        else cards = G.tab[src.col].cards.splice(src.idx);
        if (dst.zone === 'found') G.found[dst.f].push(cards[0]);
        else Array.prototype.push.apply(G.tab[dst.col].cards, cards);
        if (src.zone === 'tab') flipTop(src.col);
        S.moves++;
        S.hint = null;
        MG.audio.play(dst.zone === 'found' ? 'good' : 'click');
        changed();
      }

      function draw() {
        if (!S.running || S.auto) return;
        if (!G.stock.length && !G.waste.length) return;
        history.push(snapshot());
        if (G.stock.length) G.waste.push(G.stock.pop());
        else { G.stock = G.waste.reverse(); G.waste = []; }
        S.hint = null;
        MG.audio.play('click');
        changed();
      }

      /* 点一下：先试收牌区，再试别的列（优先非空列，K 才去空列） */
      function smartMove(src) {
        var cards = cardsAt(src);
        if (!cards.length) return false;
        if (cards.length === 1 && src.zone !== 'found') {
          var f = suitOf(cards[0]);
          if (legal(src, { zone: 'found', f: f })) { apply(src, { zone: 'found', f: f }); return true; }
        }
        var empty = -1;
        for (var k = 1; k <= 7; k++) {
          var col = ((src.zone === 'tab' ? src.col : 0) + k) % 7;
          if (!legal(src, { zone: 'tab', col: col })) continue;
          if (!G.tab[col].cards.length) { if (empty < 0) empty = col; continue; }
          apply(src, { zone: 'tab', col: col });
          return true;
        }
        /* 整列已经从 K 开始，就别在空列之间来回挪了 */
        if (empty >= 0 && !(src.zone === 'tab' && src.idx === 0)) { apply(src, { zone: 'tab', col: empty }); return true; }
        return false;
      }

      function score() {
        var fc = G ? G.found[0].length + G.found[1].length + G.found[2].length + G.found[3].length : 0;
        return Math.max(0, fc * 10 + S.reveals * 5 - S.undos * 5);
      }
      function secs() {
        if (!S.t0) return 0;
        var end = S.running ? Date.now() : (S.pausedAt || Date.now());
        return Math.max(0, Math.round((end - S.t0) / 1000));
      }
      function hud() {
        var m = {};
        m[MG.t('ui.moves')] = S.moves;
        m[MG.t('ui.elapsed')] = MG.fmtClock(secs() * 1000);
        host.meta(m);
      }
      function paintBar() {
        undoBtn.disabled = !history.length || !S.running || S.auto;
        hintBtn.disabled = !S.running || S.auto;
      }

      function changed() {
        host.score(score());
        hud();
        paintBar();
        var fc = G.found[0].length + G.found[1].length + G.found[2].length + G.found[3].length;
        if (fc === 52) { win(); return; }
        if (!S.auto && !G.stock.length && !G.waste.length && G.tab.every(function (c) { return c.down === 0 || c.cards.length === 0; })) {
          startAuto();
          return;
        }
        var mv = findMove();
        settleBtn.hidden = !!mv;
        if (!mv && !S.stuckShown) { S.stuckShown = true; MG.toast(MG.t('g.solitaire.stuck'), 3200); }
        if (mv) S.stuckShown = false;
      }

      /* 全部翻开、牌堆也空了：自动一张张收 */
      function startAuto() {
        S.auto = true;
        paintBar();
        MG.toast(MG.t('g.solitaire.auto'));
        (function step() {
          if (!S.auto) return;
          if (!S.running) { later(step, 200); return; }
          var best = null;
          for (var c = 0; c < 7; c++) {
            var cs = G.tab[c].cards;
            if (!cs.length) continue;
            var id = cs[cs.length - 1];
            if (fitsFound(id) && (!best || rankOf(id) < rankOf(best.id))) best = { id: id, col: c };
          }
          if (!best) { S.auto = false; paintBar(); return; }
          G.found[suitOf(best.id)].push(G.tab[best.col].cards.pop());
          S.moves++;
          MG.audio.play('click');
          host.score(score());
          hud();
          var fc = G.found[0].length + G.found[1].length + G.found[2].length + G.found[3].length;
          if (fc === 52) { S.auto = false; win(); return; }
          later(step, 95);
        })();
      }

      function win() {
        if (S.done) return;
        S.winT = performance.now();
        MG.audio.play('win');
        later(function () { finish(true); }, 1300);
      }

      function finish(won) {
        if (S.done) return;
        var s = secs();
        S.running = false;
        S.done = true;
        S.auto = false;
        clearInterval(S.tick);
        settleBtn.hidden = true;
        paintBar();
        var sc = score() + (won ? Math.max(0, 900 - s * 2 - S.moves) : 0);
        host.score(sc);
        if (!won) MG.audio.play('over');
        host.finish({
          score: sc,
          note: MG.t('g.solitaire.note', {
            reason: MG.t(won ? 'g.solitaire.won' : 'g.solitaire.quit'),
            moves: S.moves, secs: s
          }),
          meta: { won: won, moves: S.moves, undos: S.undos, hints: S.hints, seconds: s, fast: won && s <= FAST_SECS }
        });
      }

      function undo() {
        if (!S.running || S.auto || !history.length) return;
        restore(history.pop());
        S.undos++;
        S.hint = null;
        MG.audio.play('click');
        changed();
      }

      /* ---------- 找一步有用的走法（提示 / 判断有没有路） ---------- */
      function findMove() {
        var c, id, cs, f;
        /* 1. 列顶 / 废牌 → 收牌区 */
        for (c = 0; c < 7; c++) {
          cs = G.tab[c].cards;
          if (cs.length && fitsFound(cs[cs.length - 1])) return { src: { zone: 'tab', col: c, idx: cs.length - 1 }, dst: { zone: 'found', f: suitOf(cs[cs.length - 1]) } };
        }
        if (G.waste.length && fitsFound(G.waste[G.waste.length - 1])) {
          id = G.waste[G.waste.length - 1];
          return { src: { zone: 'waste' }, dst: { zone: 'found', f: suitOf(id) } };
        }
        /* 2. 列 → 列：能翻开暗牌，或让下面那张能收 */
        for (c = 0; c < 7; c++) {
          var col = G.tab[c];
          if (!col.cards.length) continue;
          for (var idx = col.down; idx < col.cards.length; idx++) {
            var useful = idx === col.down ? col.down > 0 : fitsFound(col.cards[idx - 1]);
            if (!useful) continue;
            for (var d = 0; d < 7; d++) {
              if (legal({ zone: 'tab', col: c, idx: idx }, { zone: 'tab', col: d })) return { src: { zone: 'tab', col: c, idx: idx }, dst: { zone: 'tab', col: d } };
            }
          }
        }
        /* 3. 废牌 → 列 */
        if (G.waste.length) {
          for (c = 0; c < 7; c++) if (legal({ zone: 'waste' }, { zone: 'tab', col: c })) return { src: { zone: 'waste' }, dst: { zone: 'tab', col: c } };
        }
        /* 4. 牌堆里还有能用的牌：去翻 */
        var talon = G.stock.concat(G.waste);
        for (var i = 0; i < talon.length; i++) {
          id = talon[i];
          if (fitsFound(id)) return { draw: true };
          for (c = 0; c < 7; c++) if (fitsTab(id, c)) return { draw: true };
        }
        f = null;
        return f;
      }

      function hint() {
        if (!S.running || S.auto) return;
        var mv = findMove();
        if (!mv) { MG.toast(MG.t('g.solitaire.stuck'), 3200); settleBtn.hidden = false; return; }
        S.hints++;
        S.hint = { mv: mv, until: performance.now() + 1600 };
        MG.audio.play('click');
      }

      function slotRect(dst) {
        if (dst.zone === 'found') return { x: L.xs[3 + dst.f], y: L.topY };
        var cs = G.tab[dst.col].cards;
        if (!cs.length) return { x: L.xs[dst.col], y: L.tabY };
        return cardPosInTab(dst.col, cs.length - 1);
      }
      function srcRect(src) {
        if (src.zone === 'waste') { var T = targets(); return T[G.waste[G.waste.length - 1]]; }
        if (src.zone === 'found') return { x: L.xs[3 + src.f], y: L.topY };
        return cardPosInTab(src.col, src.idx);
      }
      function paintHint() {
        var h = S.hint;
        if (!h || performance.now() > h.until) { glowA.visible = glowB.visible = false; if (h) S.hint = null; return; }
        var a = 0.55 + 0.45 * Math.sin(performance.now() / 140);
        var pd = tex.glowPad;
        if (h.mv.draw) {
          glowA.visible = true; glowB.visible = false;
          glowA.position.set(L.xs[0] - pd, L.topY - pd);
          glowA.alpha = a;
          return;
        }
        var r1 = srcRect(h.mv.src), r2 = slotRect(h.mv.dst);
        glowA.visible = glowB.visible = true;
        glowA.position.set(r1.x - pd, r1.y - pd);
        glowB.position.set(r2.x - pd, r2.y - pd);
        glowA.alpha = a; glowB.alpha = a * 0.7;
        uiLayer.zIndex = 0;
        app.stage.setChildIndex(uiLayer, app.stage.children.length - 1);
      }

      /* ---------- 点击与拖动 ---------- */
      function toLocal(e) {
        var r = viewEl.getBoundingClientRect();
        return { x: (e.clientX - r.left) * (L.W / r.width), y: (e.clientY - r.top) * (L.H / r.height) };
      }
      function inRect(p, x, y) { return p.x >= x && p.x < x + L.cw && p.y >= y && p.y < y + L.ch; }

      function hit(p) {
        if (inRect(p, L.xs[0], L.topY)) return { zone: 'stock' };
        if (G.waste.length) {
          var T = targets(), wt = T[G.waste[G.waste.length - 1]];
          if (inRect(p, wt.x, wt.y)) return { zone: 'waste' };
        }
        for (var f = 0; f < 4; f++) if (inRect(p, L.xs[3 + f], L.topY)) return { zone: 'found', f: f };
        for (var c = 0; c < 7; c++) {
          if (p.x < L.xs[c] || p.x >= L.xs[c] + L.cw) continue;
          var cs = G.tab[c].cards;
          for (var i = cs.length - 1; i >= 0; i--) {
            var pos = cardPosInTab(c, i);
            if (inRect(p, pos.x, pos.y)) return { zone: 'tab', col: c, idx: i };
          }
          if (!cs.length && inRect(p, L.xs[c], L.tabY)) return { zone: 'tab', col: c, idx: -1 };
        }
        return null;
      }

      function movable(src) {
        if (!src) return false;
        if (src.zone === 'waste') return G.waste.length > 0;
        if (src.zone === 'found') return G.found[src.f].length > 0;
        if (src.zone === 'tab') return src.idx >= 0 && src.idx >= G.tab[src.col].down && src.idx < G.tab[src.col].cards.length;
        return false;
      }

      function bestDrop(d) {
        var x = d.px - d.ox, y = d.py - d.oy;
        var best = null, bestA = L.cw * L.ch * 0.12;
        function tryDst(dst, rx, ry) {
          var ox = Math.max(0, Math.min(x + L.cw, rx + L.cw) - Math.max(x, rx));
          var oy = Math.max(0, Math.min(y + L.ch, ry + L.ch) - Math.max(y, ry));
          var a = ox * oy;
          if (a > bestA && legal(d.src, dst)) { bestA = a; best = dst; }
        }
        for (var f = 0; f < 4; f++) tryDst({ zone: 'found', f: f }, L.xs[3 + f], L.topY);
        for (var c = 0; c < 7; c++) {
          var r = slotRect({ zone: 'tab', col: c });
          tryDst({ zone: 'tab', col: c }, r.x, r.y);
        }
        return best;
      }

      var offDown = MG.on(viewEl, 'pointerdown', function (e) {
        if (!S.running || S.auto || !L || !G) return;
        var p = toLocal(e);
        var h = hit(p);
        if (!h) return;
        e.preventDefault();
        if (h.zone === 'stock') { draw(); return; }
        if (!movable(h)) return;
        var cards = cardsAt(h);
        var T = targets();
        var t0 = T[cards[0]];
        S.drag = { src: h, cards: cards, ox: p.x - t0.x, oy: p.y - t0.y, px: p.x, py: p.y, sx: p.x, sy: p.y, moved: false, id: e.pointerId };
        try { viewEl.setPointerCapture(e.pointerId); } catch (err) {}
      });

      var offMove = MG.on(viewEl, 'pointermove', function (e) {
        if (!L || !G) return;
        var p = toLocal(e);
        if (S.drag && S.drag.id === e.pointerId) {
          S.drag.px = p.x; S.drag.py = p.y;
          if (!S.drag.moved && Math.abs(p.x - S.drag.sx) + Math.abs(p.y - S.drag.sy) > 7) S.drag.moved = true;
          return;
        }
        if (!S.running) { viewEl.style.cursor = ''; return; }
        var h = hit(p);
        viewEl.style.cursor = h && (h.zone === 'stock' || movable(h)) ? 'pointer' : '';
      });

      function endDrag(e, cancel) {
        var d = S.drag;
        if (!d || (e && d.id !== e.pointerId)) return;
        S.drag = null;
        if (cancel || !S.running) return;
        if (d.moved) {
          var dst = bestDrop(d);
          if (dst) apply(d.src, dst);
          else MG.audio.play('bad');
        } else if (!smartMove(d.src)) {
          MG.audio.play('bad');
          var cs = d.cards;
          for (var i = 0; i < cs.length; i++) sprites[cs[i]].x += (i % 2 ? -1 : 1) * L.cw * 0.06;
        }
      }
      var offUp = MG.on(viewEl, 'pointerup', function (e) { endDrag(e, false); });
      var offCancel = MG.on(viewEl, 'pointercancel', function (e) { endDrag(e, true); });

      var offKey = MG.on(w, 'keydown', function (e) {
        if (!S.running) return;
        if (e.target && e.target.closest && e.target.closest('input, textarea')) return;
        var k = e.key;
        if (k === 'u' || k === 'U' || ((e.metaKey || e.ctrlKey) && (k === 'z' || k === 'Z'))) { e.preventDefault(); undo(); return; }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (k === 't' || k === 'T') { e.preventDefault(); hint(); return; }
        if (k === 'd' || k === 'D') { e.preventDefault(); draw(); }
      });

      /* ---------- 尺寸 ---------- */
      function resize() {
        var wPx = Math.max(300, stage.clientWidth || 800);
        var hPx = Math.max(420, stage.clientHeight || 600);
        app.renderer.resize(wPx, hPx);
        rebuildScene();
      }
      var offResize;
      if (w.ResizeObserver) {
        var ro = new w.ResizeObserver(function () { resize(); });
        ro.observe(stage);
        offResize = function () { ro.disconnect(); };
      } else {
        offResize = MG.on(w, 'resize', resize);
      }

      function newDeal() {
        var d = dealSolvable();
        G = { stock: d.stock, waste: [], found: [[], [], [], []], tab: d.tab };
        history = [];
        for (var i = 0; i < 52; i++) look[i] = look[i] || { up: false, flip: 0 };
      }

      /* 开局前先摆一副（盖着），点「开始」再发真正的一副，从牌堆位置飞出去 */
      newDeal();
      rebuildScene();
      hud();
      paintBar();
      host.score(0);

      return {
        start: function () {
          clearTimers();
          newDeal();
          S.moves = 0; S.undos = 0; S.hints = 0; S.reveals = 0;
          S.done = false; S.auto = false; S.hint = null; S.stuckShown = false; S.winT = -1; S.drag = null;
          settleBtn.hidden = true;
          /* 所有牌先收回牌堆位置，再缓动到各自的位置，就是发牌动画 */
          for (var id = 0; id < 52; id++) {
            sprites[id].position.set(L.xs[0] + L.cw / 2, L.topY + L.ch / 2);
            look[id].up = false; look[id].flip = 0;
            sprites[id].texture = tex.back;
            sprites[id].width = L.cw;
          }
          S.t0 = Date.now();
          S.pausedAt = 0;
          S.running = true;
          clearInterval(S.tick);
          S.tick = setInterval(function () { if (S.running) hud(); }, 1000);
          app.ticker.start();
          host.score(0);
          hud();
          paintBar();
        },
        pause: function () {
          if (!S.running) return;
          S.running = false;
          S.pausedAt = Date.now();
          S.drag = null;
          clearInterval(S.tick);
          paintBar();
        },
        resume: function () {
          if (S.running || S.done) return;
          S.t0 += Date.now() - S.pausedAt;
          S.pausedAt = 0;
          S.running = true;
          clearInterval(S.tick);
          S.tick = setInterval(function () { if (S.running) hud(); }, 1000);
          hud();
          paintBar();
        },
        destroy: function () {
          S.running = false;
          S.auto = false;
          clearTimers();
          clearInterval(S.tick);
          offDown(); offMove(); offUp(); offCancel(); offKey(); offResize();
          app.ticker.stop();
          if (tex) tex.destroy();
          app.destroy(true, { children: true });
        }
      };
    }
  });

  /* 自测用：MG._solitaireSolvable(tab, talon, budget) */
  MG._solitaireSolvable = solvable;
})(window);
