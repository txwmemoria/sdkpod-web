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
    } }
  ];

  /* ------------------------------------------------------------ 配色 */
  function palette(dark) {
    return dark ? {
      wall: 0x1b2420, wall2: 0x18201c, trim: 0x2a3731, desk: 0x5a4636, deskTop: 0x6e5643, deskEdge: 0x47372b,
      paper: 0xe4ddcf, paperLine: 0xa79f90, ink: 0xd7e1db, box: 0x9b7c5c, boxTape: 0xc4a982,
      ruler: 0xc7a874, rulerTick: 0x6e5a3f, shelf: 0x6b5a48, shelfEdge: 0x4d4034,
      pencil: 0xd9b25a, pencilDark: 0x9c7c3a, eraser: 0xc98a8a, band: 0xc98a7a,
      dot: 0xd7e1db, text: '#e4ebe6', textSoft: '#b2c0b8', window: 0x22302a, windowLine: 0x2f3e37
    } : {
      wall: 0xeef0e8, wall2: 0xe5e9df, trim: 0xd8dfd2, desk: 0xc9a27a, deskTop: 0xdcb88f, deskEdge: 0xa9825d,
      paper: 0xfdfaf2, paperLine: 0xcfc6b4, ink: 0x2a3631, box: 0xcaa57d, boxTape: 0xe8d3ae,
      ruler: 0xe8cc92, rulerTick: 0x8f744c, shelf: 0xb58f6b, shelfEdge: 0x92714f,
      pencil: 0xf0c75a, pencilDark: 0xc79a35, eraser: 0xe39a9a, band: 0xc0574d,
      dot: 0x5a6a62, text: '#2a3631', textSoft: '#4b5a53', window: 0xdfe9ee, windowLine: 0xc9d6dc
    };
  }

  MG.register({
    id: 'sling',
    name: '弹倒纸杯塔',
    icon: '🥤',
    accent: '#c27c5c',
    tagline: '橡皮筋弹纸团，把桌上纸杯搭的塔全部弹倒。八关，还有大纸团、拉炮等四种道具。',
    tags: ['物理', '鼠标'],
    duration: '约 4 分钟',
    howto: '按住往后拉，看着虚线瞄准，松手把纸团弹出去。每关把所有纸杯弄倒就过关，还立着的纸杯头上有小三角。左下角有四种道具，每过一关再送一个。纸团用完还有纸杯立着，这局就结束。',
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
      var frontBand = new PIXI.Graphics();
      var slingFront = new PIXI.Graphics();
      frontLayer.addChild(aimG, frontBand, slingFront);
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
        aim: null, settle: 0, flyT: 0, acc: 0, timers: [],
        ammo: 'normal', props: { big: 1, triple: 1, bouncy: 1, popper: 1 }, propsUsed: 0
      };

      function later(fn, ms) { var id = setTimeout(fn, ms); S.timers.push(id); return id; }
      function clearTimers() { S.timers.forEach(clearTimeout); S.timers = []; }

      /* ---------- 画背景 ---------- */
      function drawBackground() {
        bgLayer.removeChildren().forEach(function (d) { d.destroy(); });
        var g = new PIXI.Graphics();
        /* 墙：左右各多铺一大块，宽屏也不露边 */
        g.beginFill(P.wall); g.drawRect(-3000, -2000, WW + 6000, DY + 2000); g.endFill();
        g.beginFill(P.wall2); g.drawRect(-3000, DY - 120, WW + 6000, 120); g.endFill();
        g.beginFill(P.trim); g.drawRect(-3000, DY - 124, WW + 6000, 4); g.endFill();
        /* 窗 */
        g.beginFill(P.window); g.drawRoundedRect(330, 70, 300, 200, 10); g.endFill();
        g.lineStyle(6, P.windowLine); g.moveTo(480, 70); g.lineTo(480, 270); g.moveTo(330, 170); g.lineTo(630, 170);
        g.lineStyle(0);
        /* 桌子 */
        g.beginFill(P.desk); g.drawRect(-3000, DY, WW + 6000, 2000); g.endFill();
        g.beginFill(P.deskTop); g.drawRect(-3000, DY, WW + 6000, 10); g.endFill();
        g.beginFill(P.deskEdge); g.drawRect(-3000, DY + 10, WW + 6000, 3); g.endFill();
        bgLayer.addChild(g);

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
        it.body = body;
        it.verts = localVerts(body);
        /* 纸杯的质心比几何中心偏下，色带位置按几何中心算 */
        if (spec.t === 'cup') {
          var minY = Infinity, maxY = -Infinity;
          it.verts.forEach(function (v) { minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y); });
          it.cy = (minY + maxY) / 2;
        }
        it.g = new PIXI.Graphics();
        drawPiece(it);
        bodyLayer.addChild(it.g);
        return it;
      }

      function syncPiece(it) {
        it.g.position.set(it.body.position.x, it.body.position.y);
        it.g.rotation = it.body.angle;
        if (it.kind === 'cup') it.g.alpha = it.down ? 0.42 : 1;
      }

      function clearLevel() {
        items.forEach(function (it) { M.Composite.remove(engine.world, it.body); it.g.destroy(); });
        items = [];
        balls.forEach(function (b) { M.Composite.remove(engine.world, b.body); if (!b.g.destroyed) b.g.destroy(); });
        balls = [];
        M.Composite.clear(engine.world, false);
      }

      function buildLevel(n) {
        clearLevel();
        engine.enableSleeping = true;
        var ground = M.Bodies.rectangle(WW / 2, DY + 200, WW + 4000, 400, { isStatic: true, friction: 0.9 });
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
        MG.audio.play('click');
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
          confetti.push({ g: cg, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3, vr: (Math.random() - 0.5) * 0.4, life: 0 });
        }
        MG.audio.play('perfect');
      }
      M.Events.on(engine, 'collisionStart', function (ev) {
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
            MG.audio.play('good');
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
          note: MG.t(won ? 'g.sling.noteWin' : 'g.sling.note', { level: S.level + 1, cups: S.downTotal }),
          meta: { won: won, level: S.level + 1, cups: S.downTotal, oneShots: S.oneShots, props: S.propsUsed }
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
        /* 还立着的纸杯头上标一个小三角，瞄准时一眼看出还剩哪几只 */
        if (S.phase === 'aim') {
          var pulse = 0.55 + 0.35 * Math.sin(performance.now() / 260);
          items.forEach(function (it) {
            if (it.kind !== 'cup' || it.down) return;
            var tx = it.body.position.x, ty = it.body.bounds.min.y - 10;
            aimG.beginFill(P.band, pulse);
            aimG.drawPolygon([tx - 6, ty - 8, tx + 6, ty - 8, tx, ty]);
            aimG.endFill();
          });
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
          cf.g.alpha = Math.max(0, 1 - cf.life / 1100);
          if (cf.life > 1100) { cf.g.destroy(); confetti.splice(ci, 1); }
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
        var dx = p.x - S.aim.sx, dy = p.y - S.aim.sy;
        /* 按在纸团附近就从纸团算，按在别处就从按下的位置算 */
        if (S.aim.onBall) { dx = p.x - REST.x; dy = p.y - REST.y; }
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len > MAXP) { dx *= MAXP / len; dy *= MAXP / len; len = MAXP; }
        /* 别往桌子里拉 */
        if (REST.y + dy > DY - AMMO[S.ammo].r) dy = DY - AMMO[S.ammo].r - REST.y;
        S.aim.dx = dx; S.aim.dy = dy; S.aim.len = Math.sqrt(dx * dx + dy * dy);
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
      }
      var offResize;
      if (w.ResizeObserver) {
        var ro = new w.ResizeObserver(function () { resize(); });
        ro.observe(stage);
        offResize = function () { ro.disconnect(); };
      } else {
        offResize = MG.on(w, 'resize', resize);
      }

      layout();
      drawBackground();
      buildLevel(0);
      S.phase = 'idle';
      host.score(0);

      return {
        start: function () {
          clearTimers();
          hideBanner();
          S.level = 0; S.score = 0; S.downTotal = 0; S.oneShots = 0; S.done = false; S.acc = 0;
          S.props = { big: 1, triple: 1, bouncy: 1, popper: 1 }; S.propsUsed = 0; S.ammo = 'normal';
          S.running = true;
          buildLevel(0);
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
