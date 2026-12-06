/* =========================================================================
   小游戏 · 弹倒纸杯塔（PixiJS 画面 + Matter.js 物理）
   办公桌左边是铅笔和橡皮筋绑的弹弓，右边是纸杯、书、纸箱、尺子搭的塔。
   往后拉纸团、松手弹出去，把每一关的纸杯全部弄倒就过关；纸团用完还没倒完就结束。
   物理世界用固定的 1200×640 坐标，画面整体缩放到舞台大小，所以不同屏幕手感一致。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var WW = 1200, WH = 640;          /* 物理世界尺寸 */
  var DY = 560;                     /* 桌面高度 */
  var REST = { x: 180, y: 462 };    /* 纸团装填位置 */
  var MAXP = 120;                   /* 最大拉距 */
  var SENS = 0.5;                   /* 手指 / 触控板移动 2 份，橡皮筋拉开 1 份：蓄力行程更长、更好控制 */
  var POWER = 0.23;                 /* 拉距 → 初速度（px/步） */
  var BALL_R = 13;
  var CUP_H = 54, CUP_B = 46, CUP_T = 34;
  var STEP = 1000 / 60;
  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';

  /* 弹药：普通纸团 + 四种道具 */
  var PROPS = ['big', 'triple', 'bouncy', 'popper'];
  var AMMO = {
    normal: { r: 13, opts: { density: 0.006, friction: 0.5, restitution: 0.25, frictionAir: 0.004 } },
    big:    { r: 22, opts: { density: 0.008, friction: 0.6, restitution: 0.1, frictionAir: 0.003 } },
    triple: { r: 11, opts: { density: 0.006, friction: 0.5, restitution: 0.25, frictionAir: 0.004 } },
    bouncy: { r: 12, opts: { density: 0.005, friction: 0.05, restitution: 0.92, frictionAir: 0.002 } },
    popper: { r: 13, opts: { density: 0.006, friction: 0.5, restitution: 0.2, frictionAir: 0.004 } }
  };
  var BLAST_R = 190;
  /* 关卡存档点：打到第 6 / 11 / 16 关之后，下次可以直接从那里开局 */
  var CHECKPOINTS = [0, 5, 10, 15];
  var CP_KEY = 'mg.sling.reached', START_KEY = 'mg.sling.start';
  function lsGet(k) { try { return parseInt(w.localStorage.getItem(k) || '0', 10) || 0; } catch (e) { return 0; } }
  function lsSet(k, v) { try { w.localStorage.setItem(k, String(v)); } catch (e) {} }
  var CONFETTI = [0xd98f86, 0x86a2cc, 0x7fae94, 0xe2b56f, 0x9c86c9];

  var BANDS = [0xd98f86, 0x86a2cc, 0x7fae94, 0xe2b56f, 0x9c86c9];
  var BOOKS = [0x8aa4c8, 0xc98a7a, 0x8fb39a, 0xd8b26e, 0xa395c9];

  /* ------------------------------------------------------------ 关卡 */
  /* 每个零件的 y 是它的底边。cup / book / box / ruler 是会动的；shelf 是钉在墙上的。 */
  function pyramid(out, cx, yb, rows) {
    for (var r = 0; r < rows; r++) {
      var n = rows - r;
      var x0 = cx - (n - 1) * 24;
      for (var i = 0; i < n; i++) out.push({ t: 'cup', x: x0 + i * 48, y: yb - r * CUP_H });
    }
    return out;
  }

  var LEVELS = [
    { balls: 5, build: function () { return pyramid([], 900, DY, 3); } },
    { balls: 5, build: function () {
      var o = [{ t: 'book', x: 860, y: DY, w: 210, h: 36 }, { t: 'book', x: 864, y: DY - 36, w: 190, h: 34 }];
      pyramid(o, 860, DY - 70, 3);
      return pyramid(o, 1070, DY, 2);
    } },
    { balls: 5, build: function () {
      var o = [{ t: 'box', x: 800, y: DY, w: 64, h: 92 }, { t: 'box', x: 1000, y: DY, w: 64, h: 92 },
        { t: 'cup', x: 1090, y: DY }, { t: 'cup', x: 1138, y: DY },
        { t: 'ruler', x: 900, y: DY - 92, w: 300 }];
      return pyramid(o, 900, DY - 102, 3);
    } },
    { balls: 4, build: function () {
      var o = [], y = DY;
      for (var k = 0; k < 3; k++) {
        o.push({ t: 'cup', x: 926, y: y }, { t: 'cup', x: 974, y: y });
        y -= CUP_H;
        o.push({ t: 'ruler', x: 950, y: y, w: 120 });
        y -= 10;
      }
      o.push({ t: 'cup', x: 950, y: y });
      return o;
    } },
    { balls: 5, build: function () {
      var o = [{ t: 'monitor', x: 600, y: DY }];
      return pyramid(o, 1000, DY, 3);
    } },
    { balls: 5, build: function () {
      var o = [{ t: 'shelf', x: 960, y: 340, w: 280 }];
      pyramid(o, 960, 340, 3);
      o.push({ t: 'cup', x: 910, y: DY }, { t: 'cup', x: 1010, y: DY });
      return o;
    } },
    { balls: 5, build: function () { return pyramid([], 940, DY, 4); } },
    { balls: 5, build: function () {
      /* 尺子一头搭在两只叠起来的纸杯上，一头搭在纸箱上；尺子上一座塔，尺子下还藏着一只 */
      var o = [{ t: 'cup', x: 800, y: DY }, { t: 'cup', x: 800, y: DY - CUP_H },
        { t: 'box', x: 1060, y: DY, w: 64, h: 108 },
        { t: 'cup', x: 930, y: DY },
        { t: 'ruler', x: 930, y: DY - 108, w: 330 }];
      return pyramid(o, 930, DY - 118, 3);
    } },
    /* ---------- 9–14：第二章 ---------- */
    { balls: 5, build: function () {
      var o = pyramid([], 820, DY, 2);
      return pyramid(o, 1060, DY, 3);
    } },
    { balls: 5, build: function () {
      var o = [{ t: 'book', x: 950, y: DY, w: 180, h: 30 }, { t: 'book', x: 946, y: DY - 30, w: 170, h: 30 },
        { t: 'book', x: 952, y: DY - 60, w: 176, h: 30 }, { t: 'book', x: 948, y: DY - 90, w: 166, h: 30 }];
      return pyramid(o, 950, DY - 120, 3);
    } },
    { balls: 5, build: function () {
      var o = [{ t: 'shelf', x: 880, y: 400, w: 200 }, { t: 'shelf', x: 1080, y: 300, w: 170 }];
      pyramid(o, 880, 400, 2);
      pyramid(o, 1080, 300, 2);
      o.push({ t: 'cup', x: 990, y: DY });
      return o;
    } },
    { balls: 5, build: function () {
      var o = [{ t: 'box', x: 760, y: DY, w: 48, h: 100 }, { t: 'box', x: 810, y: DY, w: 48, h: 100 },
        { t: 'ruler', x: 785, y: DY - 100, w: 130 }, { t: 'cup', x: 785, y: DY - 110 }];
      return pyramid(o, 1020, DY, 3);
    } },
    { balls: 5, build: function () {
      var o = [], y = DY;
      for (var k = 0; k < 4; k++) {
        o.push({ t: 'cup', x: 976, y: y }, { t: 'cup', x: 1024, y: y });
        y -= CUP_H;
        o.push({ t: 'ruler', x: 1000, y: y, w: 120 });
        y -= 10;
      }
      o.push({ t: 'cup', x: 1000, y: y });
      return o;
    } },
    { balls: 5, build: function () {
      var o = [{ t: 'box', x: 820, y: DY, w: 60, h: 80 }, { t: 'box', x: 1040, y: DY, w: 60, h: 80 },
        { t: 'ruler', x: 930, y: DY - 80, w: 320 }];
      var y1 = DY - 90;
      o.push({ t: 'cup', x: 882, y: y1 }, { t: 'cup', x: 930, y: y1 }, { t: 'cup', x: 978, y: y1 });
      o.push({ t: 'ruler', x: 930, y: y1 - CUP_H, w: 180 });
      return pyramid(o, 930, y1 - CUP_H - 10, 2);
    } },
    /* ---------- 15–20：第三章 ---------- */
    { balls: 5, build: function () {
      var o = [{ t: 'monitor', x: 620, y: DY }], y = DY;
      for (var k = 0; k < 3; k++) {
        o.push({ t: 'cup', x: 1006, y: y }, { t: 'cup', x: 1054, y: y });
        y -= CUP_H;
        o.push({ t: 'ruler', x: 1030, y: y, w: 120 });
        y -= 10;
      }
      o.push({ t: 'cup', x: 1030, y: y });
      return o;
    } },
    { balls: 6, build: function () {
      var o = [{ t: 'shelf', x: 980, y: 280, w: 190 }, { t: 'shelf', x: 980, y: 440, w: 250 }];
      pyramid(o, 980, 280, 2);
      return pyramid(o, 980, 440, 2);
    } },
    { balls: 6, build: function () {
      var o = [{ t: 'book', x: 960, y: DY, w: 250, h: 30 }];
      return pyramid(o, 960, DY - 30, 4);
    } },
    { balls: 7, build: function () {
      return [{ t: 'cup', x: 700, y: DY }, { t: 'cup', x: 840, y: DY },
        { t: 'shelf', x: 920, y: 400, w: 110 }, { t: 'cup', x: 920, y: 400 },
        { t: 'cup', x: 1010, y: DY },
        { t: 'box', x: 1110, y: DY, w: 60, h: 120 }, { t: 'cup', x: 1110, y: DY - 120 }];
    } },
    { balls: 6, build: function () {
      var o = [{ t: 'box', x: 780, y: DY, w: 52, h: 120 }, { t: 'box', x: 1100, y: DY, w: 52, h: 120 },
        { t: 'ruler', x: 940, y: DY - 120, w: 380 },
        { t: 'cup', x: 780, y: DY - 130 }, { t: 'cup', x: 1100, y: DY - 130 }];
      pyramid(o, 940, DY, 2);
      return pyramid(o, 940, DY - 130, 3);
    } },
    { balls: 7, build: function () {
      var o = [{ t: 'monitor', x: 600, y: DY }, { t: 'shelf', x: 1080, y: 330, w: 180 },
        { t: 'book', x: 880, y: DY, w: 170, h: 32 }, { t: 'book', x: 884, y: DY - 32, w: 160, h: 32 }];
      pyramid(o, 1080, 330, 2);
      pyramid(o, 880, DY - 64, 3);
      return pyramid(o, 1090, DY, 2);
    } }
  ];

  /* ------------------------------------------------------------ 配色 */
  function palette(dark) {
    return dark ? {
      wall: 0x1b2420, wall2: 0x18201c, trim: 0x2a3731, desk: 0x5a4636, deskTop: 0x6e5643, deskEdge: 0x47372b,
      paper: 0xe4ddcf, paperLine: 0xa79f90, ink: 0xd7e1db, box: 0x9b7c5c, boxTape: 0xc4a982,
      ruler: 0xc7a874, rulerTick: 0x6e5a3f, shelf: 0x6b5a48, shelfEdge: 0x4d4034,
      pencil: 0xd9b25a, pencilDark: 0x9c7c3a, eraser: 0xc98a8a, band: 0xc98a7a,
      dot: 0xd7e1db, text: '#e4ebe6', textSoft: '#b2c0b8', window: 0x22302a, windowLine: 0x2f3e37, ring: 0xf0b45c
    } : {
      wall: 0xeef0e8, wall2: 0xe5e9df, trim: 0xd8dfd2, desk: 0xc9a27a, deskTop: 0xdcb88f, deskEdge: 0xa9825d,
      paper: 0xfdfaf2, paperLine: 0xcfc6b4, ink: 0x2a3631, box: 0xcaa57d, boxTape: 0xe8d3ae,
      ruler: 0xe8cc92, rulerTick: 0x8f744c, shelf: 0xb58f6b, shelfEdge: 0x92714f,
      pencil: 0xf0c75a, pencilDark: 0xc79a35, eraser: 0xe39a9a, band: 0xc0574d,
      dot: 0x5a6a62, text: '#2a3631', textSoft: '#4b5a53', window: 0xdfe9ee, windowLine: 0xc9d6dc, ring: 0xe08a2e
    };
  }

  MG.register({
    id: 'sling',
    name: '弹倒纸杯塔',
    icon: '🥤',
    accent: '#c27c5c',
    tagline: '橡皮筋弹纸团，把桌上纸杯搭的塔全部弹倒。二十关，还有大纸团、拉炮等四种道具。',
    tags: ['物理', '鼠标'],
    duration: '约 4 分钟',
    howto: '按住往后拉，看着虚线瞄准，松手把纸团弹出去。每关把所有纸杯弄倒就过关，还立着的纸杯有橙色线框。左下角有四种道具，每过一关再送一个。纸团用完还有纸杯立着，这局就结束。',
    controls: [['按住往后拉 · 松手', '瞄准 · 发射'], ['1–4 / 点道具', '换道具'], ['拉炮飞行中点画面', '引爆'], ['空格 / 回车', '开始 · 继续'], ['P', '暂停']],

    mount: function (stage, host) {
      var PIXI = w.PIXI, M = w.Matter;
      var res = Math.min(w.devicePixelRatio || 1, 2);
      var app = new PIXI.Application({
        width: Math.max(300, stage.clientWidth || 800),
        height: Math.max(300, stage.clientHeight || 520),
        backgroundAlpha: 0,
        antialias: true,
        resolution: res,
        autoDensity: true
      });
      var viewEl = app.view || app.canvas;
      stage.appendChild(viewEl);

      /* 道具栏（DOM）：点一下选中，再点一下取消；也可以按 1–4 */
      var PROP_ICON = {
        big: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#fdfaf2" stroke="#8f7c66" stroke-width="1.4"/><path d="M7 10l4 2 4-4M8 16l5-2 4 2" fill="none" stroke="#b5a68f" stroke-width="1.2"/></svg>',
        triple: '<svg viewBox="0 0 24 24"><g fill="#fdfaf2" stroke="#8f7c66" stroke-width="1.3"><circle cx="7" cy="15" r="4.5"/><circle cx="17" cy="15" r="4.5"/><circle cx="12" cy="7" r="4.5"/></g></svg>',
        bouncy: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#e39a9a" stroke="#a9825d" stroke-width="1.2"/><path d="M6.5 9.5a6 6 0 0 1 8-3" fill="none" stroke="#fdfaf2" stroke-width="2" stroke-linecap="round"/></svg>',
        popper: '<svg viewBox="0 0 24 24"><path d="M5 20l5-12 6 6z" fill="#e2b56f" stroke="#a9825d" stroke-width="1.2" stroke-linejoin="round"/><circle cx="16" cy="6" r="1.6" fill="#d98f86"/><circle cx="19.5" cy="10" r="1.4" fill="#86a2cc"/><circle cx="13" cy="3.5" r="1.3" fill="#7fae94"/><path d="M18 3.5l1.5-1.5M20.5 6.5l1.8-.4" stroke="#9c86c9" stroke-width="1.4" stroke-linecap="round"/></svg>'
      };
      var propBar = MG.h('div', 'sling-props');
      var propBtns = {};
      PROPS.forEach(function (k, i) {
        var b = MG.h('button', 'sling-prop');
        b.type = 'button';
        b.innerHTML = PROP_ICON[k] + '<span class="sp-name"></span><span class="sp-n"></span>';
        b.querySelector('.sp-name').textContent = MG.t('g.sling.prop.' + k);
        b.title = (i + 1) + ' · ' + MG.t('g.sling.prop.' + k) + '：' + MG.t('g.sling.propDesc.' + k);
        b.setAttribute('aria-label', b.title);
        b.addEventListener('click', function (e) { e.stopPropagation(); pickAmmo(k); });
        propBar.appendChild(b);
        propBtns[k] = b;
      });
      stage.appendChild(propBar);

      function paintProps() {
        PROPS.forEach(function (k) {
          var b = propBtns[k], n = S.props[k];
          b.querySelector('.sp-n').textContent = '×' + n;
          b.disabled = !n || !S.running || S.phase !== 'aim';
          b.classList.toggle('on', S.ammo === k);
          b.setAttribute('aria-pressed', S.ammo === k ? 'true' : 'false');
        });
      }
      function pickAmmo(k) {
        if (!S.running || S.phase !== 'aim' || !S.props[k]) return;
        S.ammo = S.ammo === k ? 'normal' : k;
        if (S.ammo !== 'normal') MG.toast(MG.t('g.sling.prop.' + k) + '：' + MG.t('g.sling.propDesc.' + k), 2600);
        loadBall();
        MG.audio.play('click');
      }

      var world = new PIXI.Container();          /* 1200×640 的世界，整体缩放 */
      var bgLayer = new PIXI.Container();
      var backBand = new PIXI.Graphics();
      var bodyLayer = new PIXI.Container();
      var frontLayer = new PIXI.Container();
      var fxLayer = new PIXI.Container();
      world.addChild(bgLayer, backBand, bodyLayer, frontLayer, fxLayer);
      var aimG = new PIXI.Graphics();
      var powerText = new PIXI.Text('', new PIXI.TextStyle({ fontFamily: FONT, fontSize: 18, fontWeight: '700', fill: '#2a3631' }));
      powerText.anchor.set(0.5);
      powerText.resolution = res * 1.5;
      powerText.visible = false;
      var frontBand = new PIXI.Graphics();
      var slingFront = new PIXI.Graphics();
      frontLayer.addChild(aimG, frontBand, slingFront, powerText);
      app.stage.addChild(world);

      var engine = M.Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
      engine.gravity.y = 1;

      var P = palette(MG.theme.dark);
      var curDark = MG.theme.dark;
      var view = { scale: 1, ox: 0, oy: 0, W: 0, H: 0 };

      var items = [];      /* { body, g, kind, startY, down } */
      var balls = [];      /* 飞行中的纸团 { body, g, type, popped, t } */
      var restBall = null; /* 装填在弹弓上的纸团图形 */
      var pops = [];
      var banner = null;

      var S = {
        running: false, done: false, level: 0, balls: 0, shots: 0,
        score: 0, downTotal: 0, oneShots: 0,
        phase: 'idle',  /* aim | fly | between | over */
        aim: null, settle: 0, flyT: 0, acc: 0, timers: [], chain: 0,
        ammo: 'normal', props: { big: 1, triple: 1, bouncy: 1, popper: 1 }, propsUsed: 0,
        reached: lsGet(CP_KEY), startLevel: 0
      };

      /* ---------- 音效：全部现场合成，跟着全站的声音开关走 ---------- */
      var lastSfx = {}, noiseBuf = null;
      function sfx(name, vol) {
        var ctx = MG.audio.ctx && MG.audio.ctx();
        if (!ctx) return;
        var now = ctx.currentTime;
        if (lastSfx[name] && now - lastSfx[name] < (name === 'score' ? 0.06 : 0.035)) return;
        lastSfx[name] = now;
        vol = Math.max(0.08, Math.min(1, vol == null ? 1 : vol));
        if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
          noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
          var d = noiseBuf.getChannelData(0);
          for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        var t = now + 0.005;
        function env(node, peak, start, dur) {
          var g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, start);
          g.gain.exponentialRampToValueAtTime(peak, start + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
          node.connect(g); g.connect(ctx.destination);
        }
        function tone(type, f0, f1, dur, peak, delay) {
          var o = ctx.createOscillator(), st = t + (delay || 0);
          o.type = type;
          o.frequency.setValueAtTime(f0, st);
          if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, st + dur);
          env(o, peak, st, dur);
          o.start(st); o.stop(st + dur + 0.03);
        }
        function noise(dur, peak, ftype, freq, q, delay) {
          var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), st = t + (delay || 0);
          src.buffer = noiseBuf;
          f.type = ftype; f.frequency.value = freq; f.Q.value = q;
          src.connect(f);
          env(f, peak, st, dur);
          src.start(st, Math.random() * 0.2); src.stop(st + dur + 0.03);
        }
        if (name === 'twang') {           /* 橡皮筋弹出去 */
          tone('triangle', 150 + vol * 140, 90, 0.18, 0.12 * vol);
          noise(0.05, 0.06 * vol, 'highpass', 2600, 0.7);
        } else if (name === 'tick') {     /* 拉橡皮筋的蓄力提示 */
          tone('sine', 520 + vol * 520, 520 + vol * 520, 0.04, 0.035);
        } else if (name === 'cup') {      /* 纸杯：轻、脆、带点空腔声 */
          noise(0.05, 0.16 * vol, 'bandpass', 2400, 2.2);
          tone('triangle', 820, 560, 0.06, 0.05 * vol);
        } else if (name === 'wood') {     /* 尺子、隔板 */
          tone('triangle', 1250, 950, 0.05, 0.08 * vol);
          noise(0.03, 0.05 * vol, 'bandpass', 3400, 4);
        } else if (name === 'thud') {     /* 书、纸箱、桌面：闷一点 */
          tone('sine', 150, 80, 0.13, 0.16 * vol);
          noise(0.08, 0.08 * vol, 'lowpass', 700, 0.8);
        } else if (name === 'bounce') {   /* 弹力球 */
          tone('sine', 380, 700, 0.09, 0.09 * vol);
        } else if (name === 'pop') {      /* 拉炮：一声闷响加一串小噼啪 */
          noise(0.2, 0.24, 'bandpass', 1400, 0.7);
          tone('sine', 120, 60, 0.18, 0.14);
          for (var k = 0; k < 7; k++) noise(0.02, 0.07, 'highpass', 4200, 1, 0.06 + k * 0.032 + Math.random() * 0.02);
        } else if (name === 'score') {    /* 一发里倒得越多，音越往上走 */
          var semi = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, vol | 0)];
          tone('sine', 587 * Math.pow(2, semi / 12), 587 * Math.pow(2, semi / 12), 0.16, 0.06);
          tone('triangle', 1174 * Math.pow(2, semi / 12), 1174 * Math.pow(2, semi / 12), 0.08, 0.02, 0.01);
        }
      }

      function later(fn, ms) { var id = setTimeout(fn, ms); S.timers.push(id); return id; }
      function clearTimers() { S.timers.forEach(clearTimeout); S.timers = []; }

      /* ---------- 画背景：整幅办公室场景先画进一张画布，再当贴图用 ---------- */
      function bakeScene(dark, k) {
        var cv = document.createElement('canvas');
        cv.width = Math.round(WW * k); cv.height = Math.round(WH * k);
        var c = cv.getContext('2d');
        c.scale(k, k);
        var C = dark ? {
          wallTop: '#1f2925', wallBot: '#19221e', stripe: 'rgba(255,255,255,.025)', panel: '#172019', rail: '#2c3a33', panelLine: 'rgba(255,255,255,.05)',
          frame: '#3a3128', skyTop: '#101a2c', skyBot: '#24344c', hill: '#16222a', hill2: '#1b2a33', cloud: 'rgba(200,210,230,.08)',
          note: ['#8a7a4a', '#7a5a5a', '#4f6a5a'], noteLine: 'rgba(0,0,0,.25)', clock: '#d9d2c4', ink: '#2a2f2c',
          desk: '#4e3d2f', deskTop: '#6a5443', deskEdge: '#3c2f25', grain: 'rgba(0,0,0,.18)', shadow: 'rgba(0,0,0,.35)',
          mug: '#7a8f86', keys: '#2f3833', key: '#46524b', pot: '#8a5f45', leaf: '#4f7a5a', picSky: '#2a3a52', picHill: '#3c5a48', picSun: '#d9c98a'
        } : {
          wallTop: '#f3f4ee', wallBot: '#e9ece3', stripe: 'rgba(90,110,95,.045)', panel: '#e2e7dc', rail: '#d3dbcd', panelLine: 'rgba(90,110,95,.12)',
          frame: '#b89572', skyTop: '#bfdcee', skyBot: '#e8f2ec', hill: '#a9c7a2', hill2: '#c3d9b8', cloud: 'rgba(255,255,255,.9)',
          note: ['#f3d77a', '#f2b3a6', '#b9dcc2'], noteLine: 'rgba(80,60,30,.22)', clock: '#fffcf5', ink: '#3b4540',
          desk: '#c59d74', deskTop: '#dcb88f', deskEdge: '#a47e5a', grain: 'rgba(120,80,40,.13)', shadow: 'rgba(60,45,30,.16)',
          mug: '#8fb3a5', keys: '#d8d4cb', key: '#f4f1ea', pot: '#c98b6a', leaf: '#6f9e74', picSky: '#cfe3ef', picHill: '#8fb88c', picSun: '#f2c46a'
        };
        function rr(x, y, w2, h2, r) {
          c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w2, y, x + w2, y + h2, r); c.arcTo(x + w2, y + h2, x, y + h2, r);
          c.arcTo(x, y + h2, x, y, r); c.arcTo(x, y, x + w2, y, r); c.closePath();
        }
        var rnd = (function () { var t = 7; return function () { t = (t * 9301 + 49297) % 233280; return t / 233280; }; })();
        var i, x, y;
        /* 墙：上浅下深，细竖纹墙纸，下半截护墙板 */
        var g = c.createLinearGradient(0, 0, 0, DY);
        g.addColorStop(0, C.wallTop); g.addColorStop(1, C.wallBot);
        c.fillStyle = g; c.fillRect(0, 0, WW, DY);
        c.fillStyle = C.stripe;
        for (x = 8; x < WW; x += 26) c.fillRect(x, 0, 1.4, DY - 134);
        c.fillStyle = C.panel; c.fillRect(0, DY - 130, WW, 130);
        c.fillStyle = C.rail; c.fillRect(0, DY - 136, WW, 7);
        c.strokeStyle = C.panelLine; c.lineWidth = 2;
        for (x = 18; x < WW; x += 150) { rr(x, DY - 114, 128, 96, 6); c.stroke(); }
        /* 窗：天空、云或月亮星星、远山、窗框、窗台上一盆小绿植 */
        c.save();
        rr(330, 70, 300, 200, 6); c.clip();
        g = c.createLinearGradient(0, 70, 0, 270);
        g.addColorStop(0, C.skyTop); g.addColorStop(1, C.skyBot);
        c.fillStyle = g; c.fillRect(330, 70, 300, 200);
        if (dark) {
          c.fillStyle = 'rgba(255,255,240,.85)';
          for (i = 0; i < 26; i++) { c.beginPath(); c.arc(335 + rnd() * 290, 75 + rnd() * 120, 0.6 + rnd() * 1.1, 0, 6.3); c.fill(); }
          c.fillStyle = '#efe6c8'; c.beginPath(); c.arc(560, 118, 18, 0, 6.3); c.fill();
          c.fillStyle = C.skyTop; c.beginPath(); c.arc(568, 112, 16, 0, 6.3); c.fill();
        } else {
          c.fillStyle = C.cloud;
          [[400, 120, 1], [540, 100, 0.8], [600, 150, 0.6]].forEach(function (q) {
            var s2 = q[2];
            c.beginPath();
            c.ellipse(q[0], q[1], 34 * s2, 12 * s2, 0, 0, 6.3);
            c.ellipse(q[0] - 18 * s2, q[1] + 3, 18 * s2, 9 * s2, 0, 0, 6.3);
            c.ellipse(q[0] + 20 * s2, q[1] - 4, 22 * s2, 12 * s2, 0, 0, 6.3);
            c.fill();
          });
        }
        c.fillStyle = C.hill2;
        c.beginPath(); c.moveTo(330, 240); c.quadraticCurveTo(420, 200, 500, 232); c.quadraticCurveTo(570, 212, 630, 236); c.lineTo(630, 270); c.lineTo(330, 270); c.fill();
        c.fillStyle = C.hill;
        c.beginPath(); c.moveTo(330, 258); c.quadraticCurveTo(450, 232, 560, 254); c.quadraticCurveTo(600, 246, 630, 252); c.lineTo(630, 270); c.lineTo(330, 270); c.fill();
        c.restore();
        c.strokeStyle = C.frame; c.lineWidth = 10;
        rr(325, 65, 310, 210, 8); c.stroke();
        c.lineWidth = 6;
        c.beginPath(); c.moveTo(480, 70); c.lineTo(480, 270); c.moveTo(330, 170); c.lineTo(630, 170); c.stroke();
        c.fillStyle = C.frame; rr(312, 272, 336, 12, 3); c.fill();
        c.fillStyle = C.pot; c.beginPath(); c.moveTo(574, 272); c.lineTo(602, 272); c.lineTo(598, 250); c.lineTo(578, 250); c.closePath(); c.fill();
        c.fillStyle = C.leaf;
        [[-0.5, 16], [0, 20], [0.55, 15], [-0.95, 11], [0.95, 12]].forEach(function (lf) {
          c.save(); c.translate(588, 250); c.rotate(lf[0]); c.beginPath(); c.ellipse(0, -lf[1] / 2, 5, lf[1] / 2, 0, 0, 6.3); c.fill(); c.restore();
        });
        /* 便利贴 */
        [[214, 112, -0.08, 0], [252, 128, 0.06, 1], [222, 158, 0.03, 2]].forEach(function (n) {
          c.save(); c.translate(n[0], n[1]); c.rotate(n[2]);
          c.fillStyle = C.shadow; c.fillRect(-15, -13, 32, 32);
          c.fillStyle = C.note[n[3]]; c.fillRect(-16, -16, 32, 32);
          c.strokeStyle = C.noteLine; c.lineWidth = 1.4;
          c.beginPath(); c.moveTo(-10, -6); c.lineTo(9, -6); c.moveTo(-10, 0); c.lineTo(6, 0); c.moveTo(-10, 6); c.lineTo(10, 6); c.stroke();
          c.restore();
        });
        /* 挂钟：指针按真实时间 */
        var now = new Date();
        c.fillStyle = C.shadow; c.beginPath(); c.arc(783, 124, 40, 0, 6.3); c.fill();
        c.fillStyle = C.clock; c.beginPath(); c.arc(780, 120, 40, 0, 6.3); c.fill();
        c.strokeStyle = C.frame; c.lineWidth = 5; c.stroke();
        c.strokeStyle = C.ink; c.lineWidth = 2;
        for (i = 0; i < 12; i++) {
          var a = i / 12 * Math.PI * 2;
          c.beginPath(); c.moveTo(780 + Math.cos(a) * 30, 120 + Math.sin(a) * 30); c.lineTo(780 + Math.cos(a) * (i % 3 ? 33 : 35), 120 + Math.sin(a) * (i % 3 ? 33 : 35)); c.stroke();
        }
        var hA = ((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2 - Math.PI / 2;
        var mA = now.getMinutes() / 60 * Math.PI * 2 - Math.PI / 2;
        c.lineCap = 'round';
        c.lineWidth = 3.5; c.beginPath(); c.moveTo(780, 120); c.lineTo(780 + Math.cos(hA) * 17, 120 + Math.sin(hA) * 17); c.stroke();
        c.lineWidth = 2.2; c.beginPath(); c.moveTo(780, 120); c.lineTo(780 + Math.cos(mA) * 26, 120 + Math.sin(mA) * 26); c.stroke();
        c.fillStyle = '#c0574d'; c.beginPath(); c.arc(780, 120, 3, 0, 6.3); c.fill();
        /* 挂画 */
        c.fillStyle = C.shadow; c.fillRect(944, 74, 154, 104);
        c.fillStyle = C.frame; c.fillRect(940, 70, 154, 104);
        c.fillStyle = C.picSky; c.fillRect(950, 80, 134, 84);
        c.fillStyle = C.picSun; c.beginPath(); c.arc(1052, 106, 11, 0, 6.3); c.fill();
        c.fillStyle = C.picHill;
        c.beginPath(); c.moveTo(950, 150); c.quadraticCurveTo(990, 118, 1030, 146); c.quadraticCurveTo(1060, 130, 1084, 144); c.lineTo(1084, 164); c.lineTo(950, 164); c.fill();
        /* 桌面：木纹、前沿、贴墙的一道阴影 */
        g = c.createLinearGradient(0, DY - 14, 0, DY);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, C.shadow);
        c.fillStyle = g; c.fillRect(0, DY - 14, WW, 14);
        c.fillStyle = C.desk; c.fillRect(0, DY, WW, WH - DY);
        c.strokeStyle = C.grain; c.lineWidth = 1.2;
        for (i = 0; i < 9; i++) {
          y = DY + 18 + i * 7 + rnd() * 3;
          c.beginPath(); c.moveTo(0, y);
          for (x = 0; x <= WW; x += 60) c.quadraticCurveTo(x + 30, y + (rnd() - 0.5) * 5, x + 60, y + (rnd() - 0.5) * 2);
          c.stroke();
        }
        c.fillStyle = C.deskTop; c.fillRect(0, DY, WW, 10);
        c.fillStyle = C.deskEdge; c.fillRect(0, DY + 10, WW, 3);
        /* 桌上的小东西（都在弹道下面，不参与碰撞）：马克杯、键盘、鼠标 */
        c.fillStyle = C.shadow; c.beginPath(); c.ellipse(74, DY, 22, 4, 0, 0, 6.3); c.fill();
        c.fillStyle = C.mug; rr(56, DY - 40, 34, 40, 5); c.fill();
        c.strokeStyle = C.mug; c.lineWidth = 5; c.beginPath(); c.arc(92, DY - 22, 9, -1.3, 1.3); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(62, DY - 32); c.lineTo(62, DY - 10); c.stroke();
        c.fillStyle = C.shadow; c.fillRect(262, DY - 2, 196, 4);
        c.fillStyle = C.keys; rr(260, DY - 14, 196, 14, 4); c.fill();
        c.fillStyle = C.key;
        for (i = 0; i < 15; i++) c.fillRect(266 + i * 12.4, DY - 11, 9, 3.4);
        for (i = 0; i < 14; i++) c.fillRect(272 + i * 12.4, DY - 6, 9, 3.4);
        c.fillStyle = C.keys; c.beginPath(); c.ellipse(492, DY - 6, 13, 7, 0, Math.PI, 0); c.fill();
        return cv;
      }

      var bgTex = null, bgK = 0;
      function drawBackground() {
        bgLayer.removeChildren().forEach(function (d) { d.destroy(); });
        var k = Math.min(2, Math.max(1, res * view.scale));
        if (bgTex) bgTex.destroy(true);
        bgTex = PIXI.Texture.from(bakeScene(curDark, k));
        bgK = k;
        /* 世界之外（宽屏两侧、竖屏上下）用纯色补齐 */
        var fill = new PIXI.Graphics();
        fill.beginFill(curDark ? 0x1f2925 : 0xf3f4ee); fill.drawRect(-3000, -2000, WW + 6000, 2000); fill.endFill();
        fill.beginFill(curDark ? 0x1c2521 : 0xeef0e8); fill.drawRect(-3000, 0, 3000, DY); fill.drawRect(WW, 0, 3000, DY); fill.endFill();
        fill.beginFill(curDark ? 0x4e3d2f : 0xc59d74); fill.drawRect(-3000, WH, WW + 6000, 2000); fill.drawRect(-3000, DY, 3000, WH - DY); fill.drawRect(WW, DY, 3000, WH - DY); fill.endFill();
        fill.beginFill(curDark ? 0x6a5443 : 0xdcb88f); fill.drawRect(-3000, DY, 3000, 10); fill.drawRect(WW, DY, 3000, 10); fill.endFill();
        bgLayer.addChild(fill);
        var sp = new PIXI.Sprite(bgTex);
        sp.scale.set(1 / k);
        bgLayer.addChild(sp);

        /* 弹弓：一支竖铅笔当柄，两支斜铅笔当叉 */
        var s = new PIXI.Graphics();
        function pencil(x1, y1, x2, y2) {
          s.lineStyle(9, P.pencilDark, 1, 0.5); s.moveTo(x1, y1); s.lineTo(x2, y2);
          s.lineStyle(6, P.pencil, 1, 0.5); s.moveTo(x1, y1); s.lineTo(x2, y2);
          s.lineStyle(0);
          s.beginFill(P.eraser); s.drawCircle(x2, y2, 5); s.endFill();
        }
        pencil(REST.x, DY + 2, REST.x, 506);
        pencil(REST.x, 512, REST.x - 22, 448);
        s.beginFill(P.ink, 0.65); s.drawRoundedRect(REST.x - 9, 500, 18, 16, 3); s.endFill();
        bgLayer.addChild(s);
        /* 右边那根叉画在纸团前面，看起来纸团夹在两叉之间 */
        slingFront.clear();
        slingFront.lineStyle(9, P.pencilDark, 1, 0.5); slingFront.moveTo(REST.x, 512); slingFront.lineTo(REST.x + 22, 448);
        slingFront.lineStyle(6, P.pencil, 1, 0.5); slingFront.moveTo(REST.x, 512); slingFront.lineTo(REST.x + 22, 448);
        slingFront.lineStyle(0);
        slingFront.beginFill(P.eraser); slingFront.drawCircle(REST.x + 22, 448, 5); slingFront.endFill();
      }

      /* ---------- 零件 ---------- */
      function localVerts(body) {
        return body.vertices.map(function (v) { return { x: v.x - body.position.x, y: v.y - body.position.y }; });
      }
      function placeBottom(body, x, yb) {
        var b = body.bounds;
        M.Body.translate(body, { x: x - (b.min.x + b.max.x) / 2, y: yb - b.max.y });
      }

      function drawPiece(it) {
        var g = it.g, v = it.verts, k = it.kind, i;
        g.clear();
        if (k === 'cup') {
          if (it.ring) {
            it.ring.clear();
            it.ring.lineStyle(3, P.ring, 1, 0.5);
            it.ring.moveTo(v[0].x, v[0].y);
            for (i = 1; i < v.length; i++) it.ring.lineTo(v[i].x, v[i].y);
            it.ring.closePath();
          }
          g.lineStyle(1.5, P.paperLine);
          g.beginFill(P.paper);
          g.moveTo(v[0].x, v[0].y);
          for (i = 1; i < v.length; i++) g.lineTo(v[i].x, v[i].y);
          g.closePath(); g.endFill();
          /* 杯口（倒扣着，在下面）的色带 */
          var bw = it.w / 2, by = it.h / 2;
          g.lineStyle(0);
          g.beginFill(it.color);
          g.moveTo(-bw + 1, it.cy + by - 1); g.lineTo(bw - 1, it.cy + by - 1);
          g.lineTo(bw - 3.2, it.cy + by - 11); g.lineTo(-bw + 3.2, it.cy + by - 11);
          g.closePath(); g.endFill();
          g.lineStyle(1, P.paperLine, 0.7);
          g.moveTo(-6, it.cy - by + 6); g.lineTo(-8, it.cy + by - 14);
          g.moveTo(6, it.cy - by + 6); g.lineTo(8, it.cy + by - 14);
        } else if (k === 'book') {
          var hw = it.w / 2, hh = it.h / 2;
          g.beginFill(it.color); g.drawRoundedRect(-hw, -hh, it.w, it.h, 3); g.endFill();
          g.beginFill(P.paper); g.drawRect(-hw + 6, -hh + 4, it.w - 10, it.h - 8); g.endFill();
          g.lineStyle(1, P.paperLine, 0.8);
          for (i = 1; i < 4; i++) { var yy = -hh + 4 + (it.h - 8) * i / 4; g.moveTo(-hw + 6, yy); g.lineTo(hw - 4, yy); }
          g.lineStyle(0);
          g.beginFill(it.color); g.drawRect(-hw, -hh, 6, it.h); g.endFill();
        } else if (k === 'box') {
          var bw2 = it.w / 2, bh2 = it.h / 2;
          g.lineStyle(1.5, P.deskEdge, 0.6);
          g.beginFill(P.box); g.drawRoundedRect(-bw2, -bh2, it.w, it.h, 3); g.endFill();
          g.lineStyle(0);
          g.beginFill(P.boxTape); g.drawRect(-5, -bh2, 10, it.h); g.endFill();
        } else if (k === 'ruler') {
          var rw = it.w / 2, rh = it.h / 2;
          g.lineStyle(1, P.rulerTick, 0.5);
          g.beginFill(P.ruler); g.drawRoundedRect(-rw, -rh, it.w, it.h, 2); g.endFill();
          g.lineStyle(1, P.rulerTick, 0.8);
          for (var x = -rw + 8; x < rw - 4; x += 10) { g.moveTo(x, -rh); g.lineTo(x, -rh + ((x + rw) % 50 < 10 ? 6 : 3.5)); }
        } else if (k === 'monitor') {
          /* 坐标相对复合刚体的质心：先算出屏幕与底座各自的中心 */
          var sc = it.screen, st = it.stand;
          g.beginFill(P.shelfEdge); g.drawRoundedRect(st.x - 14, st.y - 20, 28, 40, 3); g.endFill();
          g.beginFill(P.shelfEdge); g.drawRoundedRect(st.x - 38, st.y + 14, 76, 8, 4); g.endFill();
          g.beginFill(P.ink, 0.85); g.drawRoundedRect(sc.x - 80, sc.y - 55, 160, 110, 8); g.endFill();
          g.beginFill(P.window); g.drawRoundedRect(sc.x - 72, sc.y - 47, 144, 88, 4); g.endFill();
          g.lineStyle(3, P.windowLine, 0.9);
          for (var ln = 0; ln < 4; ln++) { g.moveTo(sc.x - 60, sc.y - 34 + ln * 18); g.lineTo(sc.x - 60 + [96, 70, 110, 52][ln], sc.y - 34 + ln * 18); }
          g.lineStyle(0);
        } else if (k === 'shelf') {
          var sw = it.w / 2;
          g.beginFill(P.shelf); g.drawRect(-sw, -6, it.w, 12); g.endFill();
          g.beginFill(P.shelfEdge); g.drawRect(-sw, 4, it.w, 2); g.endFill();
          g.beginFill(P.shelfEdge);
          g.drawPolygon([-sw + 24, 6, -sw + 34, 6, -sw + 34, 40]);
          g.drawPolygon([sw - 24, 6, sw - 34, 6, sw - 34, 40]);
          g.endFill();
        }
      }

      function makePiece(spec, idx) {
        var body, it = { kind: spec.t };
        if (spec.t === 'cup') {
          body = M.Bodies.fromVertices(0, 0, [[
            { x: -CUP_B / 2, y: CUP_H / 2 }, { x: CUP_B / 2, y: CUP_H / 2 },
            { x: CUP_T / 2, y: -CUP_H / 2 }, { x: -CUP_T / 2, y: -CUP_H / 2 }
          ]], { density: 0.0006, friction: 0.7, frictionStatic: 1, restitution: 0.05 });
          it.w = CUP_B; it.h = CUP_H;
          it.color = BANDS[(idx + S.level) % BANDS.length];
        } else if (spec.t === 'book') {
          body = M.Bodies.rectangle(0, 0, spec.w, spec.h, { density: 0.0016, friction: 0.8, frictionStatic: 1 });
          it.w = spec.w; it.h = spec.h; it.color = BOOKS[(idx + S.level) % BOOKS.length];
        } else if (spec.t === 'box') {
          body = M.Bodies.rectangle(0, 0, spec.w, spec.h, { density: 0.0009, friction: 0.8, frictionStatic: 1 });
          it.w = spec.w; it.h = spec.h;
        } else if (spec.t === 'ruler') {
          body = M.Bodies.rectangle(0, 0, spec.w, 10, { density: 0.0014, friction: 0.8, frictionStatic: 1 });
          it.w = spec.w; it.h = 10;
        } else if (spec.t === 'monitor') {
          var screenC = { x: spec.x, y: spec.y - 40 - 55 }, standC = { x: spec.x, y: spec.y - 20 };
          body = M.Body.create({ parts: [
            M.Bodies.rectangle(screenC.x, screenC.y, 160, 110),
            M.Bodies.rectangle(standC.x, standC.y, 28, 40)
          ], isStatic: true, friction: 0.8 });
          it.screen = { x: screenC.x - body.position.x, y: screenC.y - body.position.y };
          it.stand = { x: standC.x - body.position.x, y: standC.y - body.position.y };
        } else {
          body = M.Bodies.rectangle(0, 0, spec.w, 12, { isStatic: true, friction: 0.8 });
          it.w = spec.w; it.h = 12;
        }
        if (spec.t !== 'monitor') placeBottom(body, spec.x, spec.y);
        body.plugin = { kind: spec.t };
        it.body = body;
        it.verts = localVerts(body);
        /* 纸杯的质心比几何中心偏下，色带位置按几何中心算 */
        if (spec.t === 'cup') {
          var minY = Infinity, maxY = -Infinity;
          it.verts.forEach(function (v) { minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y); });
          it.cy = (minY + maxY) / 2;
        }
        it.g = new PIXI.Graphics();
        if (spec.t === 'cup') { it.ring = new PIXI.Graphics(); it.g.addChild(it.ring); }
        drawPiece(it);
        bodyLayer.addChild(it.g);
        return it;
      }

      function syncPiece(it) {
        it.g.position.set(it.body.position.x, it.body.position.y);
        it.g.rotation = it.body.angle;
        if (it.kind === 'cup') {
          it.g.alpha = it.down ? 0.42 : 1;
          /* 还立着的纸杯描一圈暖橙色线框；瞄准时轻轻呼吸，倒了就收起来 */
          it.ring.visible = !it.down;
          if (!it.down) it.ring.alpha = S.phase === 'aim' ? 0.55 + 0.4 * Math.sin(performance.now() / 320) : 0.75;
        }
      }

      function clearLevel() {
        items.forEach(function (it) { M.Composite.remove(engine.world, it.body); it.g.destroy(); });
        items = [];
        balls.forEach(function (b) { M.Composite.remove(engine.world, b.body); if (!b.g.destroyed) b.g.destroy(); });
        balls = [];
        M.Composite.clear(engine.world, false);
      }

      function unlocked() { return CHECKPOINTS.filter(function (c) { return c <= S.reached; }); }
      function buildLevel(n) {
        if (S.running && n > S.reached) { S.reached = n; lsSet(CP_KEY, n); }
        clearLevel();
        engine.enableSleeping = true;
        var ground = M.Bodies.rectangle(WW / 2, DY + 200, WW + 4000, 400, { isStatic: true, friction: 0.9 });
        ground.plugin = { kind: 'desk' };
        M.Composite.add(engine.world, ground);
        var specs = LEVELS[n].build();
        specs.forEach(function (sp, i) {
          var it = makePiece(sp, i);
          M.Composite.add(engine.world, it.body);
          items.push(it);
        });
        /* 先让塔自己落稳，再记下每只杯子的初始高度 */
        for (var k = 0; k < 90; k++) M.Engine.update(engine, STEP);
        items.forEach(function (it) {
          it.startY = it.body.position.y;
          it.startX = it.body.position.x;
          it.down = false;
          if (!it.body.isStatic) M.Sleeping.set(it.body, true);
          syncPiece(it);
        });
        S.balls = LEVELS[n].balls;
        S.shots = 0;
        S.ammo = 'normal';
        loadBall();
        paintProps();
        hud();
      }

      function cupsLeft() {
        var n = 0;
        items.forEach(function (it) { if (it.kind === 'cup' && !it.down) n++; });
        return n;
      }
      function cupsTotal() {
        var n = 0;
        items.forEach(function (it) { if (it.kind === 'cup') n++; });
        return n;
      }

      /* ---------- 纸团 ---------- */
      function paperBall(g, r) {
        g.lineStyle(1.5, P.paperLine);
        g.beginFill(P.paper); g.drawCircle(0, 0, r); g.endFill();
        var k = r / 13;
        g.lineStyle(1.2, P.paperLine, 0.9);
        g.moveTo(-8 * k, -3 * k); g.lineTo(-2 * k, 1 * k); g.lineTo(4 * k, -5 * k);
        g.moveTo(-3 * k, 6 * k); g.lineTo(3 * k, 3 * k); g.lineTo(8 * k, 6 * k);
        g.moveTo(2 * k, -10 * k); g.lineTo(0, -4 * k);
      }
      function ballGraphic(type, cluster) {
        var g = new PIXI.Graphics();
        type = type || 'normal';
        var r = AMMO[type].r;
        if (type === 'bouncy') {
          g.lineStyle(1.5, P.deskEdge, 0.6);
          g.beginFill(0xe39a9a); g.drawCircle(0, 0, r); g.endFill();
          g.lineStyle(3, 0xfdfaf2, 0.9);
          g.arc(0, 0, r * 0.62, -2.4, -0.7);
        } else if (type === 'popper') {
          g.lineStyle(1.5, P.deskEdge, 0.6);
          g.beginFill(0xe2b56f); g.drawCircle(0, 0, r); g.endFill();
          g.lineStyle(0);
          [[-5, -4, 0xd98f86], [4, -6, 0x86a2cc], [5, 4, 0x7fae94], [-4, 5, 0x9c86c9]].forEach(function (d) {
            g.beginFill(d[2]); g.drawCircle(d[0], d[1], 2.4); g.endFill();
          });
        } else if (type === 'triple' && cluster) {
          [[-9, 5], [9, 5], [0, -9]].forEach(function (o) {
            var c = new PIXI.Graphics(); paperBall(c, r * 0.85); c.position.set(o[0], o[1]); g.addChild(c);
          });
        } else {
          paperBall(g, r);
        }
        return g;
      }
      function loadBall() {
        if (restBall) { restBall.destroy({ children: true }); restBall = null; }
        if (S.balls <= 0) return;
        restBall = ballGraphic(S.ammo, true);
        restBall.position.set(REST.x, REST.y);
        frontLayer.addChildAt(restBall, 1);
        S.phase = 'aim';
        S.aim = null;
        paintProps();
      }

      function wakeAll() {
        items.forEach(function (it) { if (!it.body.isStatic) M.Sleeping.set(it.body, false); });
      }

      function addBall(type, x, y, vx, vy) {
        var a = AMMO[type];
        var body = M.Bodies.circle(x, y, a.r, a.opts);
        body.plugin = { kind: 'ball', ammo: type };
        M.Composite.add(engine.world, body);
        M.Body.setVelocity(body, { x: vx, y: vy });
        var g = ballGraphic(type);
        bodyLayer.addChild(g);
        balls.push({ body: body, g: g, type: type, popped: false, t: 0 });
      }

      function launch(dx, dy) {
        if (restBall) { restBall.destroy({ children: true }); restBall = null; }
        var type = S.ammo;
        var boost = type === 'bouncy' ? 1.15 : 1;
        var vx = -dx * POWER * boost, vy = -dy * POWER * boost;
        if (type === 'triple') {
          [-0.12, 0, 0.12].forEach(function (a, i) {
            var c = Math.cos(a), sn = Math.sin(a);
            addBall('triple', REST.x + dx + (i - 1) * 4, REST.y + dy + (i - 1) * 6, vx * c - vy * sn, vx * sn + vy * c);
          });
        } else {
          addBall(type, REST.x + dx, REST.y + dy, vx, vy);
        }
        if (type !== 'normal') { S.props[type]--; S.propsUsed++; S.ammo = 'normal'; }
        /* 发射后整关都不再让东西「睡着」：不然下面被打掉时，上面睡着的纸杯会悬在半空 */
        engine.enableSleeping = false;
        wakeAll();
        S.balls--;
        S.shots++;
        S.phase = 'fly';
        S.settle = 0;
        S.flyT = 0;
        S.chain = 0;
        sfx('twang', Math.sqrt(dx * dx + dy * dy) / MAXP);
        paintProps();
        hud();
      }

      /* ---------- 拉炮 ---------- */
      var confetti = [];
      function blast(b) {
        if (b.popped) return;
        b.popped = true;
        var c = b.body.position;
        items.forEach(function (it) {
          if (it.body.isStatic) return;
          var px = it.body.position.x - c.x, py = it.body.position.y - c.y;
          var d = Math.sqrt(px * px + py * py);
          if (d > BLAST_R) return;
          var f = 1 - d / BLAST_R;
          var nx = d > 1 ? px / d : 0, ny = d > 1 ? py / d : -1;
          var v = it.body.velocity;
          M.Body.setVelocity(it.body, { x: v.x + nx * 11 * f, y: v.y + ny * 11 * f - 4 * f });
          M.Body.setAngularVelocity(it.body, it.body.angularVelocity + (nx >= 0 ? 0.12 : -0.12) * f);
        });
        M.Composite.remove(engine.world, b.body);
        fade(b.g);
        for (var i = 0; i < 40; i++) {
          var cg = new PIXI.Graphics();
          cg.beginFill(CONFETTI[i % CONFETTI.length]); cg.drawRect(-5, -2.5, 10, 5); cg.endFill();
          cg.position.set(c.x, c.y);
          fxLayer.addChild(cg);
          var a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
          confetti.push({ g: cg, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3, vr: (Math.random() - 0.5) * 0.4, life: 0, ttl: 1100 });
        }
        sfx('pop');
      }
      function kindOf(b) { var q = b.parent || b; return (q.plugin && q.plugin.kind) || ''; }
      function flecks(x, y, n, heavy) {
        for (var i = 0; i < n; i++) {
          var fg = new PIXI.Graphics();
          fg.beginFill(heavy ? P.deskEdge : P.paper, 0.95);
          if (i % 2) fg.drawRect(-2.5, -1.5, 5, 3); else fg.drawCircle(0, 0, 2);
          fg.endFill();
          fg.position.set(x, y);
          fxLayer.addChild(fg);
          var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, sp = 1.5 + Math.random() * 3;
          confetti.push({ g: fg, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vr: (Math.random() - 0.5) * 0.3, life: 0, ttl: 450 });
        }
      }
      /* 碰撞：按材质出声，音量跟撞击速度走；撞得重的地方飞几片纸屑 */
      M.Events.on(engine, 'collisionStart', function (ev) {
        ev.pairs.forEach(function (pr) {
          var a = pr.bodyA, b = pr.bodyB;
          var qa = a.parent || a, qb = b.parent || b;
          var rvx = qa.velocity.x - qb.velocity.x, rvy = qa.velocity.y - qb.velocity.y;
          var rel = Math.sqrt(rvx * rvx + rvy * rvy);
          if (rel < 1.3) return;
          var ka = kindOf(a), kb = kindOf(b);
          var ball = ka === 'ball' ? qa : kb === 'ball' ? qb : null;
          var snd = (ka === 'cup' || kb === 'cup') ? 'cup'
            : (ka === 'ruler' || kb === 'ruler' || ka === 'shelf' || kb === 'shelf') ? 'wood'
            : (ball && ball.plugin.ammo === 'bouncy') ? 'bounce' : 'thud';
          sfx(snd, rel / 10);
          if (rel > 4.5 && (ball || ka === 'cup' || kb === 'cup')) {
            var sp = pr.collision && pr.collision.supports && pr.collision.supports[0];
            var cx = sp ? sp.x : (qa.position.x + qb.position.x) / 2, cy = sp ? sp.y : (qa.position.y + qb.position.y) / 2;
            flecks(cx, cy, Math.min(9, Math.round(rel)), ball && ball.plugin.ammo === 'big');
          }
        });
        ev.pairs.forEach(function (pr) {
          balls.forEach(function (b) {
            if (b.type !== 'popper' || b.popped || b.t < 120) return;
            if (pr.bodyA === b.body || pr.bodyB === b.body) b.pop = true;
          });
        });
      });

      /* ---------- 判定 ---------- */
      function checkDown() {
        items.forEach(function (it) {
          if (it.kind !== 'cup' || it.down) return;
          var b = it.body;
          var tilt = Math.abs(Math.atan2(Math.sin(b.angle), Math.cos(b.angle)));
          if (tilt > 0.7 || b.position.y > it.startY + 24 || Math.abs(b.position.x - it.startX) > 30 || b.position.y > WH + 200 || b.position.x > WW + 300) {
            it.down = true;
            S.score += 100;
            S.downTotal++;
            host.score(S.score);
            pop('+100', b.position.x, Math.min(b.position.y, DY) - 40);
            sfx('score', S.chain++);
            hud();
          }
        });
      }

      function moving() {
        var v = 0;
        items.forEach(function (it) {
          if (it.body.isStatic || it.body.isSleeping) return;
          if (it.body.position.y > WH + 200 || it.body.position.x > WW + 400) return;
          v = Math.max(v, it.body.speed, Math.abs(it.body.angularSpeed) * 20);
        });
        balls.forEach(function (b) {
          if (b.popped) return;
          var q = b.body.position;
          if (q.y < WH + 200 && q.x > -300 && q.x < WW + 300) v = Math.max(v, b.body.speed);
        });
        return v;
      }

      function endTurn() {
        balls.forEach(function (b) {
          if (!b.popped) { M.Composite.remove(engine.world, b.body); fade(b.g); }
        });
        balls = [];
        if (!cupsLeft()) { clearLevelWin(); return; }
        if (S.balls > 0) { loadBall(); return; }
        S.phase = 'over';
        showBanner(MG.t('g.sling.out'), MG.t('g.sling.outSub', { n: cupsLeft() }));
        later(function () { finish(false); }, 1400);
      }

      function clearLevelWin() {
        S.phase = 'between';
        var bonus = S.balls * 300;
        S.score += bonus;
        if (S.shots === 1) S.oneShots++;
        host.score(S.score);
        MG.audio.play('win');
        var last = S.level === LEVELS.length - 1;
        var sub = bonus ? MG.t('g.sling.bonus', { n: S.balls, pts: bonus }) : MG.t('g.sling.noBonus');
        if (!last) {
          var gift = PROPS[MG.randInt(0, PROPS.length - 1)];
          S.props[gift]++;
          sub += ' · ' + MG.t('g.sling.gift', { name: MG.t('g.sling.prop.' + gift) });
        }
        showBanner(MG.t('g.sling.clear', { n: S.level + 1 }), sub);
        later(function () {
          hideBanner();
          if (last) { finish(true); return; }
          S.level++;
          buildLevel(S.level);
        }, 1700);
      }

      function finish(won) {
        if (S.done) return;
        S.done = true;
        S.running = false;
        S.phase = 'over';
        if (!won) MG.audio.play('over');
        host.finish({
          score: S.score,
          note: MG.t(won ? 'g.sling.noteWin' : 'g.sling.note', { level: S.level + 1, cups: S.downTotal, n: LEVELS.length }),
          meta: { won: won, level: S.level + 1, from: S.startLevel + 1, cups: S.downTotal, oneShots: S.oneShots, props: S.propsUsed }
        });
      }

      function hud() {
        var m = {};
        m[MG.t('g.sling.levelLabel')] = (S.level + 1) + ' / ' + LEVELS.length;
        m[MG.t('g.sling.ballsLabel')] = Math.max(0, S.balls);
        m[MG.t('g.sling.cupsLabel')] = (cupsTotal() - cupsLeft()) + ' / ' + cupsTotal();
        host.meta(m);
      }

      /* ---------- 小特效 ---------- */
      function textStyle(size, color, weight) {
        return new PIXI.TextStyle({ fontFamily: FONT, fontSize: size, fill: color, fontWeight: weight || '700' });
      }
      function pop(txt, x, y) {
        var t = new PIXI.Text(txt, textStyle(22, P.text));
        t.resolution = res * Math.max(1, view.scale);
        t.anchor.set(0.5);
        t.position.set(x, y);
        fxLayer.addChild(t);
        pops.push({ t: t, life: 0 });
      }
      function fade(g) { pops.push({ g: g, life: 0 }); }
      function showBanner(title, sub) {
        hideBanner();
        banner = new PIXI.Container();
        var a = new PIXI.Text(title, textStyle(40, P.text));
        var b = new PIXI.Text(sub || '', textStyle(20, P.textSoft, '500'));
        [a, b].forEach(function (t) { t.resolution = res * Math.max(1, view.scale); t.anchor.set(0.5); });
        a.position.set(WW / 2, 190);
        b.position.set(WW / 2, 240);
        banner.addChild(a, b);
        banner.alpha = 0;
        fxLayer.addChild(banner);
      }
      function hideBanner() { if (banner) { banner.destroy({ children: true }); banner = null; } }

      /* ---------- 瞄准线 ---------- */
      function drawAim() {
        aimG.clear();
        frontBand.clear();
        backBand.clear();
        var bx = REST.x, by = REST.y;
        if (S.phase === 'aim' && S.aim) { bx = REST.x + S.aim.dx; by = REST.y + S.aim.dy; }
        if (restBall) restBall.position.set(bx, by);
        /* 橡皮筋：后面那股在纸团后，前面那股在纸团前 */
        var pulled = S.phase === 'aim' && restBall;
        if (pulled) {
          backBand.lineStyle(3.5, P.band, 0.9);
          backBand.moveTo(REST.x - 22, 448); backBand.lineTo(bx - AMMO[S.ammo].r * 0.6, by);
          frontBand.lineStyle(3.5, P.band, 0.95);
          frontBand.moveTo(bx + AMMO[S.ammo].r * 0.6, by); frontBand.lineTo(REST.x + 22, 448);
        } else {
          backBand.lineStyle(3, P.band, 0.85);
          backBand.moveTo(REST.x - 22, 448); backBand.lineTo(REST.x + 22, 448);
        }
        powerText.visible = !!(S.phase === 'aim' && S.aim && S.aim.len > 12);
        if (powerText.visible) {
          var pct = Math.round(S.aim.len / MAXP * 100);
          powerText.text = MG.t('g.sling.power', { n: pct });
          powerText.position.set(REST.x, 404);
          powerText.style.fill = pct >= 100 ? '#c0574d' : P.text;
        }
        if (!(S.phase === 'aim' && S.aim && S.aim.len > 12)) return;
        /* 预估轨迹：只画前一段，留一点手感 */
        var x = bx, y = by, vx = -S.aim.dx * POWER, vy = -S.aim.dy * POWER;
        var g = engine.gravity.y * engine.gravity.scale * STEP * STEP;
        for (var i = 1; i <= 54; i++) {
          vy += g;
          vx *= 0.996; vy *= 0.996;
          x += vx; y += vy;
          if (i % 3) continue;
          if (y > DY) break;
          aimG.beginFill(P.dot, 0.75 * (1 - i / 64));
          aimG.drawCircle(x, y, 4.2 - i * 0.04);
          aimG.endFill();
        }
      }

      /* ---------- 每帧 ---------- */
      app.ticker.add(function () {
        if (MG.theme.dark !== curDark) { curDark = MG.theme.dark; P = palette(curDark); drawBackground(); items.forEach(drawPiece); if (restBall) { var p = restBall.position.clone(); restBall.destroy({ children: true }); restBall = ballGraphic(S.ammo, true); restBall.position.copyFrom(p); frontLayer.addChildAt(restBall, 1); } }
        var dt = Math.min(50, app.ticker.deltaMS);
        if (S.running && S.phase !== 'idle') {
          S.acc += dt;
          var n = 0;
          while (S.acc >= STEP && n < 4) { M.Engine.update(engine, STEP); S.acc -= STEP; n++; }
          if (n === 4) S.acc = 0;
        }
        items.forEach(syncPiece);
        balls.forEach(function (b) {
          if (b.popped) return;
          b.t += dt;
          if (b.pop) blast(b);
          b.g.position.set(b.body.position.x, b.body.position.y); b.g.rotation = b.body.angle;
        });
        for (var ci = confetti.length - 1; ci >= 0; ci--) {
          var cf = confetti[ci];
          cf.life += dt;
          cf.vy += 0.18; cf.vx *= 0.98;
          cf.g.x += cf.vx; cf.g.y += cf.vy; cf.g.rotation += cf.vr;
          cf.g.alpha = Math.max(0, 1 - cf.life / cf.ttl);
          if (cf.life > cf.ttl) { cf.g.destroy(); confetti.splice(ci, 1); }
        }

        if (S.running) {
          checkDown();
          if (S.phase === 'fly') {
            S.flyT += dt;
            var still = moving() < 0.25;
            S.settle = still ? S.settle + dt : 0;
            var need = cupsLeft() ? 900 : 500;
            if (S.flyT > 700 && (S.settle > need || S.flyT > 10000)) endTurn();
          }
        }
        drawAim();

        for (var i = pops.length - 1; i >= 0; i--) {
          var p2 = pops[i];
          p2.life += dt;
          if (p2.t) { p2.t.y -= dt * 0.03; p2.t.alpha = Math.max(0, 1 - p2.life / 900); }
          if (p2.g) p2.g.alpha = Math.max(0, 1 - p2.life / 500);
          if (p2.life > (p2.t ? 900 : 500)) { (p2.t || p2.g).destroy(); pops.splice(i, 1); }
        }
        if (banner && banner.alpha < 1) banner.alpha = Math.min(1, banner.alpha + dt / 220);
      });

      /* ---------- 输入：在画布任意处按住往后拉 ---------- */
      function toWorld(e) {
        var r = viewEl.getBoundingClientRect();
        var px = (e.clientX - r.left) * (view.W / r.width);
        var py = (e.clientY - r.top) * (view.H / r.height);
        return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
      }
      function setAim(p) {
        /* 从按下的位置算拉了多远，再按 SENS 缩小：要拖得更远才拉满，力度更好控制 */
        var dx = (p.x - S.aim.sx) * SENS, dy = (p.y - S.aim.sy) * SENS;
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len > MAXP) { dx *= MAXP / len; dy *= MAXP / len; len = MAXP; }
        /* 别往桌子里拉 */
        if (REST.y + dy > DY - AMMO[S.ammo].r) dy = DY - AMMO[S.ammo].r - REST.y;
        S.aim.dx = dx; S.aim.dy = dy; S.aim.len = Math.sqrt(dx * dx + dy * dy);
        /* 每拉开四分之一响一下，拉满再响一下 */
        var step = Math.floor(S.aim.len / MAXP * 4 + 0.001);
        if (step !== S.aim.step) { if (step > (S.aim.step || 0)) sfx('tick', step / 4); S.aim.step = step; }
      }
      var offDown = MG.on(viewEl, 'pointerdown', function (e) {
        if (S.running && S.phase === 'fly') {
          balls.forEach(function (b) { if (b.type === 'popper' && !b.popped) b.pop = true; });
          return;
        }
        if (!S.running || S.phase !== 'aim' || !restBall) return;
        e.preventDefault();
        var p = toWorld(e);
        var near = Math.abs(p.x - REST.x) < 60 && Math.abs(p.y - REST.y) < 60;
        S.aim = { sx: p.x, sy: p.y, onBall: near, dx: 0, dy: 0, len: 0, id: e.pointerId };
        try { viewEl.setPointerCapture(e.pointerId); } catch (err) {}
      });
      var offMove = MG.on(viewEl, 'pointermove', function (e) {
        if (S.aim && S.aim.id === e.pointerId && S.phase === 'aim') { setAim(toWorld(e)); return; }
        if (!S.running) { viewEl.style.cursor = ''; return; }
        viewEl.style.cursor = S.phase === 'aim' ? 'grab' : '';
      });
      var offUp = MG.on(viewEl, 'pointerup', function (e) {
        if (!S.aim || S.aim.id !== e.pointerId) return;
        var a = S.aim;
        S.aim = null;
        if (!S.running || S.phase !== 'aim') return;
        if (a.len > 18) launch(a.dx, a.dy);
      });
      var offCancel = MG.on(viewEl, 'pointercancel', function () { S.aim = null; });
      var offKey = MG.on(w, 'keydown', function (e) {
        if (!S.running || e.metaKey || e.ctrlKey || e.altKey) return;
        var n = parseInt(e.key, 10);
        if (n >= 1 && n <= PROPS.length) { e.preventDefault(); pickAmmo(PROPS[n - 1]); }
      });
      /* ---------- 尺寸 ---------- */
      function layout() {
        var W = app.renderer.width / app.renderer.resolution;
        var H = app.renderer.height / app.renderer.resolution;
        /* 宽屏按高度缩放、窄屏按宽度缩放；窄屏时把视野往右挪一点，弹弓和塔都留在画面里 */
        var x0 = 0, x1 = WW;
        if (W / H < 1.6) { x0 = 110; x1 = 1180; } /* 竖屏 / 窄屏：两边空白裁掉一点，画面大一些 */
        var s = Math.min(W / (x1 - x0), H / WH);
        view.scale = s; view.W = W; view.H = H;
        view.ox = (W - (x1 - x0) * s) / 2 - x0 * s;
        view.oy = H - WH * s - Math.max(0, (H - WH * s) * 0.35);
        world.scale.set(s);
        world.position.set(view.ox, view.oy);
      }
      function resize() {
        app.renderer.resize(Math.max(300, stage.clientWidth || 800), Math.max(300, stage.clientHeight || 520));
        layout();
        var k = Math.min(2, Math.max(1, res * view.scale));
        if (Math.abs(k - bgK) > 0.2) drawBackground();
      }
      var offResize;
      if (w.ResizeObserver) {
        var ro = new w.ResizeObserver(function () { resize(); });
        ro.observe(stage);
        offResize = function () { ro.disconnect(); };
      } else {
        offResize = MG.on(w, 'resize', resize);
      }

      S.startLevel = lsGet(START_KEY);
      if (unlocked().indexOf(S.startLevel) < 0) S.startLevel = 0;
      layout();
      drawBackground();
      buildLevel(0);
      S.phase = 'idle';
      host.score(0);

      /* 开始 / 结束面板里的「从第几关开始」 */
      function panelExtra() {
        var cps = unlocked();
        if (cps.length < 2) return null;
        var box = MG.h('div', 'sling-cp');
        box.appendChild(MG.h('span', 'sling-cp-label', MG.t('g.sling.cpLabel')));
        var btns = [];
        cps.forEach(function (c) {
          var b = MG.h('button', 'sling-cp-btn', MG.t('g.sling.cpBtn', { n: c + 1 }));
          b.type = 'button';
          b.classList.toggle('on', c === S.startLevel);
          b.setAttribute('aria-pressed', c === S.startLevel ? 'true' : 'false');
          b.addEventListener('click', function (e) {
            e.stopPropagation();
            S.startLevel = c;
            lsSet(START_KEY, c);
            btns.forEach(function (x, i) { var on = cps[i] === c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
          });
          btns.push(b);
          box.appendChild(b);
        });
        return box;
      }

      return {
        panelExtra: panelExtra,
        start: function () {
          clearTimers();
          hideBanner();
          if (unlocked().indexOf(S.startLevel) < 0) S.startLevel = 0;
          S.level = S.startLevel; S.score = 0; S.downTotal = 0; S.oneShots = 0; S.done = false; S.acc = 0;
          /* 从后面的存档点开局，少拿了前面几关送的道具，开局补上 */
          var extra = CHECKPOINTS.indexOf(S.startLevel);
          S.props = { big: 1 + extra, triple: 1 + extra, bouncy: 1 + extra, popper: 1 + extra }; S.propsUsed = 0; S.ammo = 'normal';
          S.running = true;
          buildLevel(S.level);
          host.score(0);
          app.ticker.start();
        },
        pause: function () {
          if (!S.running) return;
          S.running = false;
          S.aim = null;
          paintProps();
        },
        resume: function () {
          if (S.running || S.done) return;
          S.running = true;
          S.acc = 0;
          paintProps();
        },
        destroy: function () {
          S.running = false;
          clearTimers();
          offDown(); offMove(); offUp(); offCancel(); offKey(); offResize();
          app.ticker.stop();
          M.Engine.clear(engine);
          app.destroy(true, { children: true });
        }
      };
    }
  });
})(window);
