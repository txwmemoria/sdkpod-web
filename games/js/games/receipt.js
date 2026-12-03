/* =========================================================================
   小游戏 · 报销单消消乐（PixiJS 引擎版）
   7×7 财务桌面木匣里排满发票、打车票、咖啡、甜点、奶茶和便当小票。
   支持「点两张交换」和「按住直接往邻格滑动交换」两种手势；
   三张以上同款连成线即盖章核销，上方票据重力下落回弹，连锁越深倍数越高。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var COLS = 7;
  var ROWS = 7;
  var DURATION = 60000;
  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';

  var TYPES = [
    { art: 'receipt', icon: '🧾', color: '#6992c2', tab: '#5179aa', bg: '#f4f7fc' },
    { art: 'taxi',    icon: '🚕', color: '#dfa84e', tab: '#c68d32', bg: '#fcf8ef' },
    { art: 'coffee',  icon: '☕', color: '#b4835b', tab: '#966742', bg: '#faf4ee' },
    { art: 'donut',   icon: '🍩', color: '#df8272', tab: '#c46555', bg: '#fcf3f1' },
    { art: 'milktea', icon: '🥤', color: '#6ea88b', tab: '#4f8b6e', bg: '#f1f8f4' },
    { art: 'bento',   icon: '🍱', color: '#9c86c9', tab: '#7e67ae', bg: '#f6f3fb' }
  ];

  function hexRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mixCss(hex, target, t) {
    var a = hexRgb(hex), b = hexRgb(target);
    return 'rgb(' +
      Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
      Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  function hexNum(hex) { return parseInt(hex.slice(1), 16); }

  /* 柔声纸张与印章反馈音效 */
  var lastSfx = {};
  function playSfx(name, chain) {
    var ctx = MG.audio.ctx && MG.audio.ctx();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (lastSfx[name] && now - lastSfx[name] < 0.035) return;
    lastSfx[name] = now;
    var t = now + 0.004;
    function tone(f0, f1, dur, peak, type, delay) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      var s = t + (delay || 0);
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(f0, s);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(peak, s + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(s);
      o.stop(s + dur + 0.02);
    }
    if (name === 'select') {
      tone(520, 620, 0.055, 0.07, 'triangle', 0);
    } else if (name === 'swap') {
      tone(380, 510, 0.07, 0.08, 'sine', 0);
    } else if (name === 'bad') {
      tone(240, 175, 0.11, 0.08, 'triangle', 0);
      tone(190, 150, 0.11, 0.07, 'triangle', 0.07);
    } else if (name === 'match') {
      var mul = Math.pow(1.09, Math.min(6, (chain || 1) - 1));
      tone(523 * mul, 523 * mul, 0.09, 0.10, 'triangle', 0);
      tone(659 * mul, 659 * mul, 0.10, 0.10, 'triangle', 0.05);
      tone(784 * mul, 880 * mul, 0.14, 0.09, 'sine', 0.10);
    }
  }

  function c2d(wPx, hPx) {
    var cv = document.createElement('canvas');
    cv.width = wPx;
    cv.height = hPx;
    return cv;
  }
  function rr(ctx, x, y, wPx, hPx, r) { MG.roundRect(ctx, x, y, wPx, hPx, r); }

  /* 烘焙高清 3D 报销单据卡片贴图集 */
  function buildTextures(PIXI, dark) {
    var pack = { cards: [] };

    /* 1. 柔阴影贴图 */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 8, 64, 64, 60);
      g.addColorStop(0, dark ? 'rgba(0,0,0,0.56)' : 'rgba(60,46,34,0.30)');
      g.addColorStop(0.55, dark ? 'rgba(0,0,0,0.22)' : 'rgba(60,46,34,0.11)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.shadow = PIXI.Texture.from(cv);
    })();

    /* 2. 柔光晕贴图 */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 8, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,248,225,0.92)');
      g.addColorStop(0.5, 'rgba(255,242,198,0.34)');
      g.addColorStop(1, 'rgba(255,242,198,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.glow = PIXI.Texture.from(cv);
    })();

    /* 3. 棋盘单格底槽 */
    (function () {
      var S = 112, cv = c2d(S, S), c = cv.getContext('2d');
      c.fillStyle = dark ? 'rgba(10,15,13,0.42)' : 'rgba(92,74,56,0.085)';
      rr(c, 8, 8, S - 16, S - 16, 22);
      c.fill();
      c.strokeStyle = dark ? 'rgba(255,250,240,0.04)' : 'rgba(255,255,255,0.55)';
      c.lineWidth = 2;
      rr(c, 9, 9, S - 18, S - 18, 21);
      c.stroke();
      pack.slot = PIXI.Texture.from(cv);
    })();

    /* 4. 红色「核销」印章圆环贴图（消除瞬间盖在票面上！） */
    (function () {
      var S = 120, cv = c2d(S, S), c = cv.getContext('2d');
      c.translate(60, 60);
      c.rotate(-0.24);
      c.strokeStyle = 'rgba(214,78,66,0.88)';
      c.lineWidth = 5;
      c.beginPath(); c.arc(0, 0, 40, 0, 6.2832); c.stroke();
      c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, 33, 0, 6.2832); c.stroke();
      c.fillStyle = 'rgba(214,78,66,0.90)';
      c.font = '800 20px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('OK', 0, 1);
      pack.stamp = PIXI.Texture.from(cv);
    })();

    /* 5. 六种 3D 票据立牌（带彩色锯齿票头、纸张叠厚、暗纹横线与高清图标） */
    TYPES.forEach(function (meta, idx) {
      var S = 148, cv = c2d(S, S), c = cv.getContext('2d');
      var pad = 10, wPx = S - pad * 2, hPx = S - pad * 2, lip = 14, rad = 26;
      var cardTop = dark ? mixCss(meta.color, '#2c3933', 0.68) : '#fffdf9';
      var cardBot = dark ? mixCss(meta.color, '#202b26', 0.76) : meta.bg;
      var sideCol = dark ? mixCss(meta.color, '#0e1411', 0.78) : mixCss(meta.color, '#6e5b49', 0.42);

      /* 落影 */
      c.fillStyle = dark ? 'rgba(0,0,0,0.44)' : 'rgba(60,44,30,0.20)';
      rr(c, pad + 2, pad + 9, wPx - 4, hPx - 4, rad);
      c.fill();

      /* 纸叠底沿厚度 */
      c.fillStyle = sideCol;
      rr(c, pad, pad + 5, wPx, hPx - 5, rad);
      c.fill();

      /* 票面主体 */
      var fh = hPx - lip;
      var g = c.createLinearGradient(0, pad, 0, pad + fh);
      g.addColorStop(0, cardTop);
      g.addColorStop(1, cardBot);
      c.fillStyle = g;
      rr(c, pad, pad, wPx, fh, rad);
      c.fill();

      /* 顶部彩色分类色带（带圆角裁剪） */
      c.save();
      rr(c, pad, pad, wPx, fh, rad);
      c.clip();
      var tg = c.createLinearGradient(0, pad, 0, pad + 24);
      tg.addColorStop(0, mixCss(meta.color, '#ffffff', 0.14));
      tg.addColorStop(1, meta.color);
      c.fillStyle = tg;
      c.fillRect(pad, pad, wPx, 22);
      /* 票头细锯齿虚线 */
      c.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.65)';
      c.lineWidth = 2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(pad + 8, pad + 22);
      c.lineTo(pad + wPx - 8, pad + 22);
      c.stroke();
      c.setLineDash([]);
      c.restore();

      /* 票据底部极淡金额横线装饰 */
      c.fillStyle = dark ? 'rgba(255,255,255,0.07)' : MG.hexToRgba(meta.color, 0.16);
      rr(c, pad + 24, pad + fh - 15, wPx - 48, 5, 2.5);
      c.fill();

      /* 高光内边与外框线 */
      c.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.85)';
      c.lineWidth = 2.4;
      rr(c, pad + 2, pad + 2, wPx - 4, fh - 4, rad - 2);
      c.stroke();

      c.strokeStyle = dark ? 'rgba(0,0,0,0.45)' : MG.hexToRgba(meta.tab, 0.42);
      c.lineWidth = 2.5;
      rr(c, pad + 0.8, pad + 0.8, wPx - 1.6, hPx - 1.6, rad);
      c.stroke();

      /* 绘制中央插画（若 MG.art 已解码则直接画高清矢量图，否则兜底 emoji） */
      var img = MG.art && MG.art.image(meta.art);
      if (img && img.complete && img.naturalWidth) {
        var isz = 82;
        c.drawImage(img, (S - isz) / 2, pad + 21 + (fh - 32 - isz) / 2, isz, isz);
      } else {
        c.font = '56px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(meta.icon, S / 2, pad + 22 + (fh - 28) / 2);
      }

      pack.cards[idx] = PIXI.Texture.from(cv);
    });

    pack.destroy = function () {
      pack.shadow.destroy(true);
      pack.glow.destroy(true);
      pack.slot.destroy(true);
      pack.stamp.destroy(true);
      pack.cards.forEach(function (t) { t.destroy(true); });
    };
    return pack;
  }

  function freshAnim() {
    return { ox: 0, oy: 0, vy: 0, falling: false, scaleX: 1, scaleY: 1, rot: 0, dying: 0 };
  }

  MG.register({
    id: 'receipt',
    name: '报销单消消乐',
    icon: '🧾',
    accent: '#3f8f86',
    tagline: '发票、打车票、咖啡和外卖排成三个一排就能报销，连锁越深赚得越多。',
    tags: ['三消', '鼠标', '60 秒'],
    duration: '60 秒',
    howto: '点一张票再点相邻的一张交换位置，或直接按住往邻格滑动。三张以上同款连成线就会消除，连锁越深倍数越高。',
    controls: [
      ['点击 / 滑动', '选票 · 交换邻格'],
      ['空格 / 回车', '开始 · 继续'],
      ['P', '暂停']
    ],

    mount: function (stage, host) {
      var PIXI = w.PIXI;
      var dpr = Math.min(w.devicePixelRatio || 1, 2);
      var app = new PIXI.Application({
        width: Math.max(320, stage.clientWidth || 800),
        height: Math.max(460, stage.clientHeight || 640),
        backgroundAlpha: 0,
        antialias: true,
        resolution: dpr,
        autoDensity: true
      });
      var viewEl = app.view || app.canvas;
      stage.appendChild(viewEl);

      var curDark = MG.theme.dark;
      var tex = buildTextures(PIXI, curDark);

      var root = app.stage;
      var bgLayer = new PIXI.Container();
      var slotLayer = new PIXI.Container();
      var selectBackLayer = new PIXI.Container();
      var cardLayer = new PIXI.Container();
      var stampLayer = new PIXI.Container();
      var fxLayer = new PIXI.Container();
      var uiLayer = new PIXI.Container();
      root.addChild(bgLayer, slotLayer, selectBackLayer, cardLayer, stampLayer, fxLayer, uiLayer);

      var board = [];
      var anim = [];
      for (var r0 = 0; r0 < ROWS; r0++) {
        board.push([]);
        anim.push([]);
        for (var c0 = 0; c0 < COLS; c0++) {
          board[r0].push(-1);
          anim[r0].push(freshAnim());
        }
      }

      var L = null;
      var timeFillG = null;
      var cardSprites = [];
      var selectGlow = null;
      var selectRing = null;
      var hintGlowA = null;
      var hintGlowB = null;
      var clock = 0;

      var S = {
        running: false,
        busy: false,
        selected: null,
        dragFrom: null,
        dragStart: null,
        score: 0,
        cleared: 0,
        maxCascade: 0,
        startAt: 0,
        pausedAt: 0,
        lastHud: 0,
        idleTime: 0,
        hintPair: null,
        timers: [],
        crumbs: [],
        stamps: [],
        popups: [],
        banner: null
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

      function randType() { return MG.randInt(0, TYPES.length - 1); }

      function timeLeftMs() {
        if (!S.running) return S.pausedAt ? Math.max(0, DURATION - (S.pausedAt - S.startAt)) : DURATION;
        return Math.max(0, DURATION - (performance.now() - S.startAt));
      }

      function hud() {
        var m = {};
        m[MG.t('ui.left')] = MG.fmtClock(timeLeftMs());
        m[MG.t('ui.cleared')] = S.cleared;
        m[MG.t('ui.chain')] = S.maxCascade > 1 ? '×' + S.maxCascade : '—';
        host.meta(m);
      }

      /* ---------- 棋盘生成、匹配与提示查找 ---------- */

      function newBoard() {
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var tries = 0, t = randType();
            while (tries++ < 30) {
              var bad = (c >= 2 && board[r][c - 1] === t && board[r][c - 2] === t) ||
                        (r >= 2 && board[r - 1][c] === t && board[r - 2][c] === t);
              if (!bad) break;
              t = randType();
            }
            board[r][c] = t;
            anim[r][c] = freshAnim();
          }
        }
      }

      function findMatches() {
        var out = [], seen = {};
        function mark(r, c) {
          var key = r + ':' + c;
          if (!seen[key]) { seen[key] = 1; out.push({ r: r, c: c }); }
        }
        for (var r = 0; r < ROWS; r++) {
          var run = 1;
          for (var c = 1; c <= COLS; c++) {
            var same = c < COLS && board[r][c] >= 0 && board[r][c] === board[r][c - 1];
            if (same) { run++; continue; }
            if (run >= 3) for (var k = c - run; k < c; k++) mark(r, k);
            run = 1;
          }
        }
        for (var c2 = 0; c2 < COLS; c2++) {
          var run2 = 1;
          for (var r2 = 1; r2 <= ROWS; r2++) {
            var same2 = r2 < ROWS && board[r2][c2] >= 0 && board[r2][c2] === board[r2 - 1][c2];
            if (same2) { run2++; continue; }
            if (run2 >= 3) for (var k2 = r2 - run2; k2 < r2; k2++) mark(k2, c2);
            run2 = 1;
          }
        }
        return out;
      }

      function swapTypes(a, b) {
        var t = board[a.r][a.c];
        board[a.r][a.c] = board[b.r][b.c];
        board[b.r][b.c] = t;
      }

      function findAnyMove() {
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            if (c + 1 < COLS) {
              swapTypes({ r: r, c: c }, { r: r, c: c + 1 });
              var okH = findMatches().length > 0;
              swapTypes({ r: r, c: c }, { r: r, c: c + 1 });
              if (okH) return [{ r: r, c: c }, { r: r, c: c + 1 }];
            }
            if (r + 1 < ROWS) {
              swapTypes({ r: r, c: c }, { r: r + 1, c: c });
              var okV = findMatches().length > 0;
              swapTypes({ r: r, c: c }, { r: r + 1, c: c });
              if (okV) return [{ r: r, c: c }, { r: r + 1, c: c }];
            }
          }
        }
        return null;
      }

      function playableBoard() {
        for (var i = 0; i < 40; i++) {
          newBoard();
          var mv = findAnyMove();
          if (mv) { S.hintPair = mv; return; }
        }
      }

      /* ---------- 布局与静态桌面重建 ---------- */

      function computeLayout() {
        var W = app.screen.width, H = app.screen.height;
        var pad = Math.max(18, Math.min(W, H) * 0.055);
        var topExtra = 18;
        var cs = Math.floor(Math.min((W - pad * 2 - 28) / COLS, (H - pad * 2 - 36 - topExtra) / ROWS));
        cs = Math.max(32, Math.min(cs, 86));
        var gw = cs * COLS, gh = cs * ROWS;
        var gx = Math.round((W - gw) / 2);
        var gy = Math.round((H - gh) / 2 + topExtra * 0.45);
        var rim = Math.max(12, Math.round(cs * 0.22));
        L = {
          W: W, H: H, cs: cs, x: gx, y: gy, w: gw, h: gh,
          frame: { x: gx - rim, y: gy - rim - topExtra, w: gw + rim * 2, h: gh + rim * 2 + topExtra, rim: rim, topExtra: topExtra }
        };
      }

      function rebuildTexturesAndScene() {
        var dark = MG.theme.dark;
        if (dark !== curDark) curDark = dark;
        var old = tex;
        tex = buildTextures(PIXI, dark);
        if (old) old.destroy();
        rebuildScene();
      }

      function rebuildScene() {
        computeLayout();
        var dark = MG.theme.dark;

        bgLayer.removeChildren().forEach(function (d) { d.destroy(); });
        slotLayer.removeChildren().forEach(function (d) { d.destroy(); });
        selectBackLayer.removeChildren().forEach(function (d) { d.destroy(); });
        cardLayer.removeChildren().forEach(function (d) { d.destroy(); });
        cardSprites = [];

        var W = L.W, H = L.H, fr = L.frame;

        /* 1. 财务办公桌垫背景 + 两侧回形针/票夹暗纹点缀 */
        var bgG = new PIXI.Graphics();
        bgG.beginFill(dark ? 0x17201c : 0xf2ece0);
        bgG.drawRect(0, 0, W, H);
        bgG.endFill();

        var glowBg = new PIXI.Sprite(tex.glow);
        glowBg.anchor.set(0.5);
        glowBg.position.set(W / 2, H * 0.45);
        glowBg.width = Math.max(W, H) * 0.95;
        glowBg.height = Math.max(W, H) * 0.85;
        glowBg.tint = dark ? 0x2b4a42 : 0xfffaf0;
        glowBg.alpha = dark ? 0.22 : 0.55;
        bgLayer.addChild(bgG, glowBg);

        if (fr.x > 64) {
          var deco = new PIXI.Graphics();
          var clipCol = dark ? 0x354840 : 0xcfc4b0;
          /* 左侧两枚极简回形针线条 */
          [[fr.x * 0.45, H * 0.28, -0.35], [fr.x * 0.52, H * 0.36, 0.22], [W - fr.x * 0.46, H * 0.70, -0.4]].forEach(function (p) {
            deco.lineStyle(2.4, clipCol, 0.55);
            var cx = p[0], cy = p[1], ang = p[2];
            var c1 = Math.cos(ang), s1 = Math.sin(ang);
            function pt(lx, ly) { return [cx + lx * c1 - ly * s1, cy + lx * s1 + ly * c1]; }
            var p0 = pt(-12, -5), p1 = pt(14, -5), p2 = pt(14, 5), p3 = pt(-10, 5), p4 = pt(-10, -1), p5 = pt(8, -1);
            deco.moveTo(p0[0], p0[1]);
            deco.lineTo(p1[0], p1[1]);
            deco.arcTo(p2[0], p2[1], p3[0], p3[1], 5);
            deco.lineTo(p3[0], p3[1]);
            deco.lineTo(p4[0], p4[1]);
            deco.lineTo(p5[0], p5[1]);
          });
          bgLayer.addChild(deco);
        }

        /* 2. 7×7 票据木匣外框 + 顶部嵌入式 60 秒倒计时条 */
        var bdShadow = new PIXI.Sprite(tex.shadow);
        bdShadow.anchor.set(0.5);
        bdShadow.position.set(fr.x + fr.w / 2, fr.y + fr.h / 2 + 10);
        bdShadow.width = fr.w * 1.16;
        bdShadow.height = fr.h * 1.16;
        bgLayer.addChild(bdShadow);

        var bdG = new PIXI.Graphics();
        bdG.beginFill(dark ? 0x1c2621 : 0xbaa080);
        bdG.drawRoundedRect(fr.x, fr.y + 6, fr.w, fr.h, 24);
        bdG.endFill();
        bdG.beginFill(dark ? 0x26342e : 0xdfd0b7);
        bdG.lineStyle(1.5, dark ? 0x3b5046 : 0xf6ede0, 0.85);
        bdG.drawRoundedRect(fr.x, fr.y, fr.w, fr.h, 24);
        bdG.endFill();

        /* 棋盘内凹底毡 */
        bdG.lineStyle(1.2, dark ? 0x141d19 : 0xc5b297, 0.9);
        bdG.beginFill(dark ? 0x1b2420 : 0xe9decb);
        bdG.drawRoundedRect(L.x - 6, L.y - 6, L.w + 12, L.h + 12, 16);
        bdG.endFill();

        /* 顶部进度槽底 */
        var barW = L.w - 8, barH = 7;
        var barX = L.x + 4, barY = fr.y + Math.round((fr.rim + fr.topExtra - barH) / 2);
        bdG.lineStyle(0);
        bdG.beginFill(dark ? 0x141c18 : 0xc6b398);
        bdG.drawRoundedRect(barX, barY, barW, barH, 3.5);
        bdG.endFill();

        timeFillG = new PIXI.Graphics();
        timeFillG._box = { x: barX, y: barY, w: barW, h: barH };
        bgLayer.addChild(bdG, timeFillG);

        /* 3. 49 个底槽与票据精灵 */
        for (var r = 0; r < ROWS; r++) {
          cardSprites.push([]);
          for (var c = 0; c < COLS; c++) {
            var cx = L.x + (c + 0.5) * L.cs;
            var cy = L.y + (r + 0.5) * L.cs;
            var sl = new PIXI.Sprite(tex.slot);
            sl.anchor.set(0.5);
            sl.position.set(cx, cy);
            sl.width = L.cs * 0.98;
            sl.height = L.cs * 0.98;
            slotLayer.addChild(sl);

            var sp = new PIXI.Sprite(tex.cards[0]);
            sp.anchor.set(0.5);
            sp.position.set(cx, cy);
            sp.width = L.cs * 1.02;
            sp.height = L.cs * 1.02;
            sp._baseS = sp.scale.x;
            cardLayer.addChild(sp);
            cardSprites[r].push(sp);
          }
        }

        /* 4. 选中框与闲置提示光晕 */
        hintGlowA = new PIXI.Sprite(tex.glow);
        hintGlowB = new PIXI.Sprite(tex.glow);
        [hintGlowA, hintGlowB].forEach(function (hg) {
          hg.anchor.set(0.5);
          hg.width = L.cs * 1.35;
          hg.height = L.cs * 1.35;
          hg.tint = dark ? 0x7fd4b6 : 0xffe49c;
          hg.visible = false;
          selectBackLayer.addChild(hg);
        });

        selectGlow = new PIXI.Sprite(tex.glow);
        selectGlow.anchor.set(0.5);
        selectGlow.width = L.cs * 1.48;
        selectGlow.height = L.cs * 1.48;
        selectGlow.tint = 0x52b89a;
        selectGlow.visible = false;
        selectBackLayer.addChild(selectGlow);

        selectRing = new PIXI.Graphics();
        selectRing.visible = false;
        uiLayer.addChild(selectRing);
      }

      /* ---------- 消除、重力下落回弹与连锁结算 ---------- */

      function spawnBurst(cx, cy, hexCol, count) {
        var num = hexNum(hexCol);
        for (var i = 0; i < count; i++) {
          var a = Math.random() * 6.2832;
          var sp = 45 + Math.random() * 115;
          S.crumbs.push({
            x: cx, y: cy,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 48,
            w: 4 + Math.random() * 4.5,
            h: 3 + Math.random() * 3.5,
            rot: Math.random() * 6.28,
            spin: (Math.random() - 0.5) * 9,
            life: 0,
            max: 0.42 + Math.random() * 0.25,
            num: i % 3 === 0 ? 0xfffdf7 : num
          });
        }
        if (S.crumbs.length > 140) S.crumbs.splice(0, S.crumbs.length - 140);
      }

      function collapse() {
        var cs = L.cs;
        for (var c = 0; c < COLS; c++) {
          var write = ROWS - 1;
          for (var r = ROWS - 1; r >= 0; r--) {
            if (board[r][c] < 0) continue;
            if (write !== r) {
              board[write][c] = board[r][c];
              board[r][c] = -1;
              var a = freshAnim();
              a.oy = (r - write) * cs;
              a.vy = 0;
              a.falling = true;
              anim[write][c] = a;
              anim[r][c] = freshAnim();
            }
            write--;
          }
          for (var k = write; k >= 0; k--) {
            board[k][c] = randType();
            var na = freshAnim();
            na.oy = -(write - k + 1.25) * cs;
            na.vy = 0;
            na.falling = true;
            anim[k][c] = na;
          }
        }
      }

      function resolve(level) {
        var matches = findMatches();
        if (!matches.length) {
          S.busy = false;
          S.maxCascade = Math.max(S.maxCascade, level - 1);
          var mv = findAnyMove();
          if (!mv) {
            MG.toast(MG.t('g.receipt.shuffle'));
            playableBoard();
            for (var rr2 = 0; rr2 < ROWS; rr2++) {
              for (var cc2 = 0; cc2 < COLS; cc2++) {
                anim[rr2][cc2].oy = -L.cs * (0.4 + Math.random() * 0.5);
                anim[rr2][cc2].falling = true;
              }
            }
          } else {
            S.hintPair = mv;
          }
          S.idleTime = 0;
          hud();
          return;
        }

        S.busy = true;
        S.idleTime = 0;
        if (level > S.maxCascade) S.maxCascade = level;

        var gain = 0;
        var sumX = 0, sumY = 0;
        for (var i = 0; i < matches.length; i++) {
          var p = matches[i];
          var a = anim[p.r][p.c];
          a.dying = 0.001;
          gain += 40 * level;
          var px = L.x + (p.c + 0.5) * L.cs;
          var py = L.y + (p.r + 0.5) * L.cs;
          sumX += px;
          sumY += py;
          var tMeta = TYPES[board[p.r][p.c]] || TYPES[0];
          spawnBurst(px, py, tMeta.color, level > 1 ? 7 : 5);
          /* 盖上红色 OK 核销小印章 */
          S.stamps.push({ x: px, y: py, life: 0, max: 0.28 });
        }

        S.cleared += matches.length;
        S.score += gain;
        host.score(S.score);
        hud();
        playSfx('match', level);

        var midX = sumX / matches.length, midY = sumY / matches.length;
        S.popups.push({ text: '+' + gain, x: midX, y: midY, life: 0, max: 0.78, big: level > 1 });
        if (level > 1) {
          S.banner = { text: MG.t('g.receipt.chain', { n: level }), life: 0, max: 0.95 };
        }

        later(function () {
          for (var j = 0; j < matches.length; j++) {
            var q = matches[j];
            board[q.r][q.c] = -1;
            anim[q.r][q.c] = freshAnim();
          }
          collapse();
          later(function () { resolve(level + 1); }, 250);
        }, 180);
      }

      /* ---------- 选票与交换（支持点击或拖拽滑动） ---------- */

      function cellAt(clientX, clientY) {
        if (!L) return null;
        var rect = viewEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        var px = (clientX - rect.left) * (L.W / rect.width);
        var py = (clientY - rect.top) * (L.H / rect.height);
        var c = Math.floor((px - L.x) / L.cs);
        var r = Math.floor((py - L.y) / L.cs);
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
        return { r: r, c: c, px: px, py: py };
      }

      function adjacent(a, b) {
        return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
      }

      function trySwap(a, b) {
        if (S.busy || !S.running) return;
        S.busy = true;
        S.selected = null;
        S.idleTime = 0;
        var cs = L.cs;
        swapTypes(a, b);
        anim[a.r][a.c].ox = (b.c - a.c) * cs;
        anim[a.r][a.c].oy = (b.r - a.r) * cs;
        anim[b.r][b.c].ox = (a.c - b.c) * cs;
        anim[b.r][b.c].oy = (a.r - b.r) * cs;
        playSfx('swap');

        later(function () {
          if (findMatches().length) {
            resolve(1);
            return;
          }
          swapTypes(a, b);
          anim[a.r][a.c].ox = (b.c - a.c) * cs;
          anim[a.r][a.c].oy = (b.r - a.r) * cs;
          anim[b.r][b.c].ox = (a.c - b.c) * cs;
          anim[b.r][b.c].oy = (a.r - b.r) * cs;
          playSfx('bad');
          later(function () { S.busy = false; }, 150);
        }, 165);
      }

      var offDown = MG.on(viewEl, 'pointerdown', function (e) {
        if (!S.running || S.busy) return;
        var cell = cellAt(e.clientX, e.clientY);
        if (!cell) return;
        e.preventDefault();
        S.idleTime = 0;
        S.dragFrom = { r: cell.r, c: cell.c };
        S.dragStart = { x: cell.px, y: cell.py };

        if (!S.selected) {
          S.selected = { r: cell.r, c: cell.c };
          anim[cell.r][cell.c].scaleX = 1.1;
          anim[cell.r][cell.c].scaleY = 0.92;
          playSfx('select');
          return;
        }
        if (S.selected.r === cell.r && S.selected.c === cell.c) {
          S.selected = null;
          S.dragFrom = null;
          return;
        }
        if (adjacent(S.selected, cell)) {
          S.dragFrom = null;
          trySwap(S.selected, cell);
          return;
        }
        S.selected = { r: cell.r, c: cell.c };
        anim[cell.r][cell.c].scaleX = 1.1;
        anim[cell.r][cell.c].scaleY = 0.92;
        playSfx('select');
      });

      var offMove = MG.on(viewEl, 'pointermove', function (e) {
        if (!S.running || S.busy || !L) return;
        var rect = viewEl.getBoundingClientRect();
        var px = (e.clientX - rect.left) * (L.W / rect.width);
        var py = (e.clientY - rect.top) * (L.H / rect.height);
        var over = px >= L.x && px < L.x + L.w && py >= L.y && py < L.y + L.h;
        viewEl.style.cursor = over ? 'pointer' : '';

        if (!S.dragFrom || !S.dragStart) return;
        var dx = px - S.dragStart.x;
        var dy = py - S.dragStart.y;
        var thr = Math.max(16, L.cs * 0.28);
        if (Math.abs(dx) < thr && Math.abs(dy) < thr) return;
        var dr = 0, dc = 0;
        if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
        else dr = dy > 0 ? 1 : -1;
        var nr = S.dragFrom.r + dr, nc = S.dragFrom.c + dc;
        var from = S.dragFrom;
        S.dragFrom = null;
        S.dragStart = null;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
          trySwap(from, { r: nr, c: nc });
        }
      });

      var offUp = MG.on(w, 'pointerup', function () {
        S.dragFrom = null;
        S.dragStart = null;
      });

      /* ---------- 每帧物理与渲染更新 ---------- */

      function stepFrame(dt) {
        var dark = MG.theme.dark;
        if (dark !== curDark) rebuildTexturesAndScene();

        if (S.running && !S.busy) S.idleTime += dt;

        /* 1. 顶部时间进度条 */
        var ratio = MG.clamp(timeLeftMs() / DURATION, 0, 1);
        var tb = timeFillG._box;
        timeFillG.clear();
        if (ratio > 0) {
          var barCol = ratio < 0.18 ? 0xd9675c : (ratio < 0.38 ? 0xdfa84e : 0x4b9983);
          timeFillG.beginFill(barCol, 0.92);
          timeFillG.drawRoundedRect(tb.x, tb.y, Math.max(6, tb.w * ratio), tb.h, 3.5);
          timeFillG.endFill();
        }

        /* 2. 49 张票据的重力下落、落地软弹、交换缓动与消除缩放 */
        var gravity = L.cs * 28;
        var spring = Math.min(1, dt * 16);

        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var sp = cardSprites[r][c];
            var t = board[r][c];
            var a = anim[r][c];
            if (t < 0) { sp.visible = false; continue; }

            sp.visible = true;
            sp.texture = tex.cards[t];

            if (a.falling) {
              a.vy += gravity * dt;
              a.oy += a.vy * dt;
              if (a.oy >= 0) {
                a.oy = 0;
                if (a.vy > L.cs * 2.2) {
                  /* 落地轻柔压缩回弹 */
                  var squash = Math.min(0.14, a.vy / (L.cs * 26));
                  a.scaleX = 1 + squash;
                  a.scaleY = 1 - squash * 0.85;
                }
                a.vy = 0;
                a.falling = false;
              }
            } else {
              a.ox += (0 - a.ox) * spring;
              a.oy += (0 - a.oy) * spring;
              if (Math.abs(a.ox) < 0.3) a.ox = 0;
              if (Math.abs(a.oy) < 0.3) a.oy = 0;
            }

            a.scaleX += (1 - a.scaleX) * Math.min(1, dt * 14);
            a.scaleY += (1 - a.scaleY) * Math.min(1, dt * 14);

            var cx = L.x + (c + 0.5) * L.cs + a.ox;
            var cy = L.y + (r + 0.5) * L.cs + a.oy;
            var isSel = S.selected && S.selected.r === r && S.selected.c === c;
            var selLift = isSel ? -3.5 + Math.sin(clock * 6) * 1.5 : 0;
            var selScale = isSel ? 1.07 : 1;

            /* 超过 4.2 秒未操作时，轻轻呼吸提示可交换的一对 */
            var isHint = S.running && !S.busy && !S.selected && S.idleTime > 4.2 && S.hintPair &&
              ((S.hintPair[0].r === r && S.hintPair[0].c === c) || (S.hintPair[1].r === r && S.hintPair[1].c === c));
            var hintPulse = isHint ? (1 + Math.sin(clock * 5.5) * 0.045) : 1;

            if (a.dying > 0) {
              a.dying = Math.min(1, a.dying + dt * 5.8);
              var dk = 1 - a.dying;
              sp.alpha = Math.max(0, dk);
              sp.scale.set(sp._baseS * (1.12 - a.dying * 0.55));
              sp.rotation = a.dying * 0.14;
            } else {
              sp.alpha = 1;
              sp.rotation = isHint ? Math.sin(clock * 5.5) * 0.04 : 0;
              sp.scale.set(sp._baseS * a.scaleX * selScale * hintPulse, sp._baseS * a.scaleY * selScale * hintPulse);
            }
            sp.position.set(cx, cy + selLift);
          }
        }

        /* 3. 选中框与提示光晕 */
        if (S.selected && !S.busy) {
          var sx = L.x + (S.selected.c + 0.5) * L.cs;
          var sy = L.y + (S.selected.r + 0.5) * L.cs - 2;
          selectGlow.visible = true;
          selectGlow.position.set(sx, sy);
          selectGlow.alpha = 0.55 + Math.sin(clock * 6) * 0.2;

          selectRing.visible = true;
          selectRing.clear();
          var rs = L.cs * 0.94;
          selectRing.lineStyle(3, dark ? 0x82dec0 : 0x2f8778, 0.95);
          selectRing.drawRoundedRect(sx - rs / 2, sy - rs / 2, rs, rs, L.cs * 0.22);
        } else {
          selectGlow.visible = false;
          selectRing.visible = false;
        }

        if (S.running && !S.busy && !S.selected && S.idleTime > 4.2 && S.hintPair) {
          var hp0 = S.hintPair[0], hp1 = S.hintPair[1];
          var ha = 0.35 + 0.25 * Math.sin(clock * 5.5);
          hintGlowA.visible = true;
          hintGlowB.visible = true;
          hintGlowA.position.set(L.x + (hp0.c + 0.5) * L.cs, L.y + (hp0.r + 0.5) * L.cs);
          hintGlowB.position.set(L.x + (hp1.c + 0.5) * L.cs, L.y + (hp1.r + 0.5) * L.cs);
          hintGlowA.alpha = ha;
          hintGlowB.alpha = ha;
        } else {
          hintGlowA.visible = false;
          hintGlowB.visible = false;
        }

        /* 4. 核销印章动画 */
        stampLayer.removeChildren().forEach(function (d) { d.destroy(); });
        for (var si = S.stamps.length - 1; si >= 0; si--) {
          var st = S.stamps[si];
          st.life += dt;
          if (st.life >= st.max) { S.stamps.splice(si, 1); continue; }
          var sk = st.life / st.max;
          var stSp = new PIXI.Sprite(tex.stamp);
          stSp.anchor.set(0.5);
          stSp.position.set(st.x, st.y);
          var stSize = L.cs * (0.82 - sk * 0.14);
          stSp.width = stSize;
          stSp.height = stSize;
          stSp.alpha = (1 - sk) * 0.92;
          stampLayer.addChild(stSp);
        }

        /* 5. 纸屑粒子 */
        fxLayer.removeChildren().forEach(function (d) { d.destroy(); });
        if (S.crumbs.length) {
          var fg = new PIXI.Graphics();
          for (var ci = S.crumbs.length - 1; ci >= 0; ci--) {
            var cr = S.crumbs[ci];
            cr.life += dt;
            if (cr.life >= cr.max) { S.crumbs.splice(ci, 1); continue; }
            cr.vy += 260 * dt;
            cr.vx *= Math.max(0, 1 - 2.2 * dt);
            cr.x += cr.vx * dt;
            cr.y += cr.vy * dt;
            cr.rot += cr.spin * dt;
            var ck = 1 - cr.life / cr.max;
            fg.beginFill(cr.num, ck * 0.9);
            fg.drawRoundedRect(cr.x - cr.w / 2, cr.y - cr.h / 2, cr.w, cr.h, 1.5);
            fg.endFill();
          }
          fxLayer.addChild(fg);
        }

        /* 6. 加分飘字与连锁横幅 */
        for (var ui = uiLayer.children.length - 1; ui >= 0; ui--) {
          var ch = uiLayer.children[ui];
          if (ch !== selectRing) { uiLayer.removeChild(ch); ch.destroy(); }
        }
        for (var pi = S.popups.length - 1; pi >= 0; pi--) {
          var pp = S.popups[pi];
          pp.life += dt;
          if (pp.life >= pp.max) { S.popups.splice(pi, 1); continue; }
          var pk = pp.life / pp.max;
          var pTxt = new PIXI.Text(pp.text, {
            fontFamily: FONT,
            fontSize: pp.big ? 21 : 17,
            fontWeight: '800',
            fill: dark ? 0xf4faf6 : 0x264b42,
            stroke: dark ? 0x13201b : 0xffffff,
            strokeThickness: 3.5
          });
          pTxt.anchor.set(0.5);
          pTxt.position.set(pp.x, pp.y - pk * 38);
          pTxt.alpha = 1 - Math.pow(pk, 1.6);
          uiLayer.addChild(pTxt);
        }

        if (S.banner) {
          S.banner.life += dt;
          if (S.banner.life >= S.banner.max) {
            S.banner = null;
          } else {
            var bk = S.banner.life / S.banner.max;
            var bPop = 1 + Math.sin(Math.min(1, bk * 3.2) * Math.PI) * 0.16;
            var bTxt = new PIXI.Text(S.banner.text, {
              fontFamily: FONT,
              fontSize: 30,
              fontWeight: '800',
              fill: dark ? 0x8ae8c8 : 0x247366,
              stroke: dark ? 0x101c18 : 0xfffdf8,
              strokeThickness: 5
            });
            bTxt.anchor.set(0.5);
            bTxt.position.set(L.W / 2, L.y + L.h * 0.34 - bk * 26);
            bTxt.scale.set(bPop);
            bTxt.alpha = 1 - Math.pow(bk, 1.8);
            uiLayer.addChild(bTxt);
          }
        }

        var now = performance.now();
        if (S.running && now - S.lastHud > 150) {
          S.lastHud = now;
          hud();
        }
        if (S.running && now - S.startAt >= DURATION) end();
      }

      app.ticker.add(function () {
        var dt = Math.min(0.05, app.ticker.deltaMS / 1000);
        clock += dt;
        if (L) stepFrame(dt);
      });

      function end() {
        if (!S.running) return;
        S.running = false;
        S.busy = false;
        S.selected = null;
        clearTimers();
        MG.audio.play('over');
        host.finish({
          score: S.score,
          note: MG.t('g.receipt.note', { cleared: S.cleared, cascade: Math.max(1, S.maxCascade) }),
          meta: { cleared: S.cleared, cascade: S.maxCascade }
        });
      }

      function resize() {
        var wPx = Math.max(300, stage.clientWidth || 800);
        var hPx = Math.max(440, stage.clientHeight || 640);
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

      if (MG.art) {
        MG.art.ready(function () {
          if (!app.renderer) return;
          rebuildTexturesAndScene();
        });
      }

      playableBoard();
      rebuildScene();
      hud();
      host.score(0);

      return {
        start: function () {
          clearTimers();
          playableBoard();
          S.score = 0;
          S.cleared = 0;
          S.maxCascade = 1;
          S.selected = null;
          S.busy = false;
          S.idleTime = 0;
          S.popups = [];
          S.crumbs = [];
          S.stamps = [];
          S.banner = null;
          S.pausedAt = 0;
          S.startAt = performance.now();
          S.running = true;
          S.lastHud = 0;
          for (var r = 0; r < ROWS; r++) {
            for (var c = 0; c < COLS; c++) {
              anim[r][c].oy = -L.cs * (0.35 + (ROWS - r) * 0.12 + c * 0.04);
              anim[r][c].vy = 0;
              anim[r][c].falling = true;
            }
          }
          host.score(0);
          hud();
          app.ticker.start();
        },
        pause: function () {
          if (!S.running) return;
          S.running = false;
          S.pausedAt = performance.now();
          app.ticker.stop();
        },
        resume: function () {
          if (S.running) return;
          S.startAt += performance.now() - S.pausedAt;
          S.pausedAt = 0;
          S.running = true;
          app.ticker.start();
          hud();
        },
        destroy: function () {
          S.running = false;
          S.busy = false;
          clearTimers();
          offDown();
          offMove();
          offUp();
          offResize();
          app.ticker.stop();
          tex.destroy();
          app.destroy(true, { children: true });
        }
      };
    }
  });
})(window);
