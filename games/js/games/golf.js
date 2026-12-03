/* =========================================================================
   小游戏 · 午休一杆进洞（PixiJS 引擎版）
   午休半小时，办公桌上的迷你三洞推杆果岭。
   按住球往后拖蓄力瞄准（带预测虚线与首次反弹预览），松手击球，
   绕过立体工位隔断把球推进洞杯，旗杆随微风轻摆、球靠近时自动抬旗。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var FW = 1000;
  var FH = 625;
  var HOLES = 3;
  var PAR = 2;
  var R = 12;
  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';

  /* 定制推杆、木框反弹与落杯空心脆响音效 */
  var lastSfx = {};
  function playSfx(name, power) {
    var ctx = MG.audio.ctx && MG.audio.ctx();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (lastSfx[name] && now - lastSfx[name] < 0.04) return;
    lastSfx[name] = now;
    var t = now + 0.004;
    var p = MG.clamp(power === undefined ? 0.6 : power, 0.2, 1);
    function tone(f0, f1, dur, peak, type, delay) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      var s = t + (delay || 0);
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(f0, s);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(peak, s + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(s);
      o.stop(s + dur + 0.02);
    }
    if (name === 'putt') {
      tone(290 + p * 120, 150, 0.075, 0.08 + p * 0.06, 'triangle', 0);
      tone(760, 420, 0.035, 0.04 * p, 'sine', 0);
    } else if (name === 'bounce') {
      tone(230 + p * 80, 135, 0.065, 0.05 + p * 0.05, 'triangle', 0);
    } else if (name === 'sink') {
      /* 高尔夫球落进塑料洞杯的清脆两声咕咚 + 悦耳和弦 */
      tone(420, 290, 0.06, 0.10, 'triangle', 0);
      tone(510, 360, 0.06, 0.09, 'triangle', 0.065);
      tone(659, 659, 0.12, 0.09, 'sine', 0.13);
      tone(988, 988, 0.18, 0.09, 'sine', 0.19);
    }
  }

  function c2d(wPx, hPx) {
    var cv = document.createElement('canvas');
    cv.width = wPx;
    cv.height = hPx;
    return cv;
  }

  /* 烘焙高清高尔夫球、球洞与柔阴影贴图 */
  function buildTextures(PIXI, dark) {
    var pack = {};

    /* 1. 高斯柔阴影 */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 6, 64, 64, 60);
      g.addColorStop(0, dark ? 'rgba(0,0,0,0.60)' : 'rgba(30,44,36,0.36)');
      g.addColorStop(0.55, dark ? 'rgba(0,0,0,0.24)' : 'rgba(30,44,36,0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.shadow = PIXI.Texture.from(cv);
    })();

    /* 2. 柔光晕 */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,250,230,0.85)');
      g.addColorStop(0.5, 'rgba(255,245,210,0.28)');
      g.addColorStop(1, 'rgba(255,245,210,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.glow = PIXI.Texture.from(cv);
    })();

    /* 3. 3D 蜂窝酒窝高尔夫球贴图 72×72 */
    (function () {
      var S = 72, cv = c2d(S, S), c = cv.getContext('2d');
      var r = 30;
      c.translate(36, 36);
      var g = c.createRadialGradient(-9, -10, 3, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.68, '#f3f1ea');
      g.addColorStop(1, '#cfc9bc');
      c.fillStyle = g;
      c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.fill();

      /* 球面微凹窝 */
      c.fillStyle = 'rgba(130,124,112,0.22)';
      var dimples = [
        [-10, -4], [0, -6], [10, -3],
        [-14, 5], [-4, 4], [6, 5], [15, 6],
        [-9, 14], [1, 14], [10, 13],
        [-4, -15], [6, -14]
      ];
      dimples.forEach(function (d) {
        c.beginPath(); c.arc(d[0], d[1], 2.4, 0, 6.2832); c.fill();
      });

      /* 左上高光点与球边 */
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath(); c.ellipse(-9, -11, 7, 4.2, -0.5, 0, 6.2832); c.fill();
      c.strokeStyle = dark ? 'rgba(0,0,0,0.45)' : 'rgba(62,82,70,0.42)';
      c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, r - 0.8, 0, 6.2832); c.stroke();
      pack.ball = PIXI.Texture.from(cv);
    })();

    /* 4. 立体球洞杯（外圈白内衬 + 深洞阴影）96×96 */
    (function () {
      var S = 96, cv = c2d(S, S), c = cv.getContext('2d');
      c.translate(48, 48);
      /* 草坪切边暗圈 */
      c.fillStyle = dark ? 'rgba(0,0,0,0.45)' : 'rgba(24,48,36,0.26)';
      c.beginPath(); c.arc(0, 1, 25, 0, 6.2832); c.fill();
      /* 白色洞杯外环 */
      c.fillStyle = dark ? '#cfd8d2' : '#f5f2ea';
      c.beginPath(); c.arc(0, 0, 23, 0, 6.2832); c.fill();
      /* 洞内深井渐变 */
      var hg = c.createRadialGradient(0, 4, 4, 0, -2, 21);
      hg.addColorStop(0, '#0d1713');
      hg.addColorStop(0.75, '#172821');
      hg.addColorStop(1, '#294237');
      c.fillStyle = hg;
      c.beginPath(); c.arc(0, 0, 20, 0, 6.2832); c.fill();
      /* 洞内上半圈阴影边 */
      c.strokeStyle = 'rgba(0,0,0,0.55)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(0, 2, 19, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      pack.cup = PIXI.Texture.from(cv);
    })();

    pack.destroy = function () {
      pack.shadow.destroy(true);
      pack.glow.destroy(true);
      pack.ball.destroy(true);
      pack.cup.destroy(true);
    };
    return pack;
  }

  MG.register({
    id: 'golf',
    name: '午休一杆进洞',
    icon: '⛳',
    accent: '#4f8f72',
    tagline: '午休半小时，三洞高尔夫。按住球往后拉，松手就是这一杆。',
    tags: ['拖拽', '3 洞'],
    duration: '约 1 分钟',
    howto: '从球往后拖（像弹弓），松手击球。躲开工位隔断，把球推进洞里。三洞打完结算，杆数越少分越高。',
    controls: [
      ['按住拖动', '蓄力 · 瞄准'],
      ['松手', '击球'],
      ['空格 / 回车', '开始 · 继续'],
      ['P', '暂停']
    ],

    mount: function (stage, host) {
      var PIXI = w.PIXI;
      var dpr = Math.min(w.devicePixelRatio || 1, 2);
      var app = new PIXI.Application({
        width: Math.max(320, stage.clientWidth || 800),
        height: Math.max(320, stage.clientHeight || 500),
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
      var deskBgLayer = new PIXI.Container();
      var world = new PIXI.Container();
      var turfLayer = new PIXI.Container();
      var deskLayer = new PIXI.Container();
      var trailLayer = new PIXI.Container();
      var aimLayer = new PIXI.Container();
      var ballLayer = new PIXI.Container();
      var flagLayer = new PIXI.Container();
      var fxLayer = new PIXI.Container();
      var uiLayer = new PIXI.Container();
      world.addChild(turfLayer, deskLayer, trailLayer, aimLayer, ballLayer, flagLayer, fxLayer, uiLayer);
      root.addChild(deskBgLayer, world);

      var scale = 1, offX = 0, offY = 0;
      var clock = 0;

      var cupSprite = null;
      var ballShadow = null;
      var ballSprite = null;
      var flagG = null;
      var aimG = null;
      var trailG = null;
      var fxG = null;
      var holeInfoText = null;
      var hintText = null;
      var holeDotsG = null;
      var deskViews = [];

      var S = {
        running: false,
        hole: 0,
        strokes: 0,
        holeStrokes: 0,
        holeScores: [],
        score: 0,
        ball: { x: FW / 2, y: FH - 90, vx: 0, vy: 0, spinAng: 0 },
        cup: { x: FW / 2, y: 140 },
        desks: [],
        aiming: false,
        aimX: 0,
        aimY: 0,
        sunk: 0,
        sinkStartX: 0,
        sinkStartY: 0,
        flagLift: 0,
        startedAt: 0,
        pausedAt: 0,
        hudAt: 0,
        trails: [],
        trailCd: 0,
        ripples: [],
        crumbs: []
      };

      function layout() {
        var W = app.screen.width, H = app.screen.height;
        var pad = Math.max(12, Math.min(W, H) * 0.032);
        scale = Math.min((W - pad * 2) / FW, (H - pad * 2) / FH);
        offX = Math.round((W - FW * scale) / 2);
        offY = Math.round((H - FH * scale) / 2);
        world.position.set(offX, offY);
        world.scale.set(scale);

        /* 桌面外围底色 */
        deskBgLayer.removeChildren().forEach(function (d) { d.destroy(); });
        var bgG = new PIXI.Graphics();
        bgG.beginFill(curDark ? 0x161f1b : 0xf1ebe0);
        bgG.drawRect(0, 0, W, H);
        bgG.endFill();
        deskBgLayer.addChild(bgG);
      }

      function toVirtual(clientX, clientY) {
        var rect = viewEl.getBoundingClientRect();
        var x = (clientX - rect.left) * (app.screen.width / rect.width);
        var y = (clientY - rect.top) * (app.screen.height / rect.height);
        return { x: (x - offX) / scale, y: (y - offY) / scale };
      }

      /* ---------- 球道生成（严格保持原随机序列以兼容今日挑战种子） ---------- */

      function buildCourse() {
        S.cup = {
          x: MG.rand(FW * 0.22, FW * 0.78),
          y: MG.rand(FH * 0.2, FH * 0.34)
        };
        S.desks = [];
        var count = 2 + (S.hole % 2);
        var yMin = S.cup.y + 100;
        var yMax = Math.max(yMin + 40, S.ball.y - 150);
        for (var i = 0; i < count; i++) {
          var dw = MG.rand(FW * 0.1, FW * 0.22);
          var dh = MG.rand(30, 46);
          var x = MG.rand(FW * 0.08, FW * 0.92 - dw);
          var y = MG.rand(yMin, yMax);
          var hitCup = x < S.cup.x + 40 && x + dw > S.cup.x - 40 && y < S.cup.y + 50;
          if (hitCup) continue;
          var overlap = S.desks.some(function (d) {
            return x < d.x + d.w + 26 && x + dw + 26 > d.x && y < d.y + d.h + 20 && y + dh + 20 > d.y;
          });
          if (overlap) continue;
          S.desks.push({ x: x, y: y, w: dw, h: dh, bump: 0 });
        }
        rebuildCourseVisuals();
      }

      function resetHole() {
        S.ball.x = FW / 2;
        S.ball.y = FH - 90;
        S.ball.vx = 0;
        S.ball.vy = 0;
        S.holeStrokes = 0;
        S.sunk = 0;
        S.aiming = false;
        S.trails = [];
        buildCourse();
        hud();
      }

      function hud() {
        var elapsed = S.running
          ? (performance.now() - S.startedAt) / 1000
          : (S.pausedAt ? (S.pausedAt - S.startedAt) / 1000 : 0);
        var m = {};
        m[MG.t('ui.hole')] = (S.hole + 1) + ' / ' + HOLES;
        m[MG.t('ui.strokes')] = S.strokes;
        m[MG.t('ui.elapsed')] = MG.fmtClock(elapsed * 1000);
        host.meta(m);
      }

      /* ---------- 构建果岭桌面、木质边框、隔断与球洞精灵 ---------- */

      function rebuildCourseVisuals() {
        var dark = MG.theme.dark;
        if (dark !== curDark) {
          curDark = dark;
          var old = tex;
          tex = buildTextures(PIXI, dark);
          old.destroy();
          layout();
        }

        turfLayer.removeChildren().forEach(function (d) { d.destroy(); });
        deskLayer.removeChildren().forEach(function (d) { d.destroy({ children: true }); });
        ballLayer.removeChildren().forEach(function (d) { d.destroy(); });
        flagLayer.removeChildren().forEach(function (d) { d.destroy(); });
        aimLayer.removeChildren().forEach(function (d) { d.destroy(); });
        trailLayer.removeChildren().forEach(function (d) { d.destroy(); });
        fxLayer.removeChildren().forEach(function (d) { d.destroy(); });
        uiLayer.removeChildren().forEach(function (d) { d.destroy(); });
        deskViews = [];

        /* 1. 胡桃木球桌外框与双色修剪草坪条纹 */
        var frameShadow = new PIXI.Sprite(tex.shadow);
        frameShadow.anchor.set(0.5);
        frameShadow.position.set(FW / 2, FH / 2 + 12);
        frameShadow.width = FW * 1.14;
        frameShadow.height = FH * 1.18;
        turfLayer.addChild(frameShadow);

        var rail = 18;
        var outerG = new PIXI.Graphics();
        /* 木框侧厚与台面 */
        outerG.beginFill(dark ? 0x221a14 : 0x7b5c42);
        outerG.drawRoundedRect(-rail, -rail + 7, FW + rail * 2, FH + rail * 2, 34);
        outerG.endFill();
        outerG.beginFill(dark ? 0x382b21 : 0xa6805c);
        outerG.lineStyle(2, dark ? 0x524032 : 0xd2b391, 0.75);
        outerG.drawRoundedRect(-rail, -rail, FW + rail * 2, FH + rail * 2, 34);
        outerG.endFill();

        /* 四角黄铜包角圆钉 */
        outerG.lineStyle(0);
        outerG.beginFill(dark ? 0x9c845e : 0xd8b87c, 0.88);
        [[-5, -5], [FW + 5, -5], [-5, FH + 5], [FW + 5, FH + 5]].forEach(function (pt) {
          outerG.drawCircle(pt[0], pt[1], 4);
        });
        outerG.endFill();
        turfLayer.addChild(outerG);

        /* 果岭草坪（带圆角蒙版，交替深浅修剪草带） */
        var turfWrap = new PIXI.Container();
        var turfMask = new PIXI.Graphics();
        turfMask.beginFill(0xffffff);
        turfMask.drawRoundedRect(0, 0, FW, FH, 22);
        turfMask.endFill();
        turfWrap.mask = turfMask;

        var turfG = new PIXI.Graphics();
        var grassA = dark ? 0x244636 : 0x6ea680;
        var grassB = dark ? 0x284d3b : 0x77b089;
        var grassGreen = dark ? 0x2d5944 : 0x82bb93;
        turfG.beginFill(grassA);
        turfG.drawRect(0, 0, FW, FH);
        turfG.endFill();

        var stripeH = 52;
        for (var sy = 0; sy < FH; sy += stripeH * 2) {
          turfG.beginFill(grassB);
          turfG.drawRect(0, sy, FW, stripeH);
          turfG.endFill();
        }

        /* 球洞周围精细修剪的浅果岭圈（Putting Apron） */
        turfG.beginFill(grassGreen, 0.72);
        turfG.drawEllipse(S.cup.x, S.cup.y, 92, 68);
        turfG.endFill();
        turfG.lineStyle(1.5, 0xffffff, dark ? 0.08 : 0.22);
        turfG.drawEllipse(S.cup.x, S.cup.y, 92, 68);

        /* 发球台垫圈（Tee Box） */
        var teeX = FW / 2, teeY = FH - 90;
        turfG.lineStyle(0);
        turfG.beginFill(grassGreen, 0.65);
        turfG.drawRoundedRect(teeX - 48, teeY - 30, 96, 60, 18);
        turfG.endFill();
        turfG.lineStyle(1.8, 0xffffff, dark ? 0.16 : 0.36);
        turfG.drawCircle(teeX, teeY, 22);
        /* 两枚发球台小木钉标记 */
        turfG.lineStyle(0);
        turfG.beginFill(dark ? 0xd9b87c : 0xf7efe0, 0.85);
        turfG.drawCircle(teeX - 34, teeY, 3.5);
        turfG.drawCircle(teeX + 34, teeY, 3.5);
        turfG.endFill();

        /* 木框投在草坪边缘的内侧柔阴影 */
        turfG.lineStyle(8, 0x000000, dark ? 0.24 : 0.10);
        turfG.drawRoundedRect(2, 2, FW - 4, FH - 4, 22);

        turfWrap.addChild(turfG);
        turfLayer.addChild(turfMask, turfWrap);

        /* 球洞杯精灵 */
        cupSprite = new PIXI.Sprite(tex.cup);
        cupSprite.anchor.set(0.5);
        cupSprite.position.set(S.cup.x, S.cup.y);
        cupSprite.width = 48;
        cupSprite.height = 48;
        turfLayer.addChild(cupSprite);

        /* 2. 立体工位隔断（木顶面 + 布艺吸音芯 + 铝合金端帽 + 碰撞回弹） */
        S.desks.forEach(function (d) {
          var dc = new PIXI.Container();
          dc.position.set(d.x + d.w / 2, d.y + d.h / 2);

          var sh = new PIXI.Sprite(tex.shadow);
          sh.anchor.set(0.5);
          sh.position.set(3, 8);
          sh.width = d.w + 36;
          sh.height = d.h + 36;
          dc.addChild(sh);

          var dg = new PIXI.Graphics();
          var hw = d.w / 2, hh = d.h / 2;
          /* 3D 底座侧壁 */
          dg.beginFill(dark ? 0x2c241d : 0x8b6d52);
          dg.drawRoundedRect(-hw, -hh + 5, d.w, d.h, 11);
          dg.endFill();
          /* 顶盖暖木框 */
          dg.beginFill(dark ? 0x4b3c30 : 0xc6a480);
          dg.lineStyle(1.5, dark ? 0x695544 : 0xebd8be, 0.85);
          dg.drawRoundedRect(-hw, -hh, d.w, d.h - 4, 11);
          dg.endFill();
          /* 中央灰绿布艺隔音条 */
          dg.lineStyle(0);
          dg.beginFill(dark ? 0x354d42 : 0x628b74);
          dg.drawRoundedRect(-hw + 8, -hh + 5, d.w - 16, d.h - 14, 6);
          dg.endFill();
          /* 两端金属圆铆钉 */
          dg.beginFill(dark ? 0x9aa8a1 : 0xefeae0, 0.85);
          dg.drawCircle(-hw + 15, -2, 2.4);
          dg.drawCircle(hw - 15, -2, 2.4);
          dg.endFill();

          dc.addChild(dg);
          deskLayer.addChild(dc);
          deskViews.push(dc);
        });

        /* 3. 动态层（轨迹、瞄准、高尔夫球、飘动旗杆、粒子、UI） */
        trailG = new PIXI.Graphics();
        trailLayer.addChild(trailG);

        aimG = new PIXI.Graphics();
        aimLayer.addChild(aimG);

        ballShadow = new PIXI.Sprite(tex.shadow);
        ballShadow.anchor.set(0.5);
        ballShadow.width = R * 3.1;
        ballShadow.height = R * 2.5;
        ballShadow.alpha = 0.72;

        ballSprite = new PIXI.Sprite(tex.ball);
        ballSprite.anchor.set(0.5);
        ballSprite.width = R * 2.25;
        ballSprite.height = R * 2.25;
        ballLayer.addChild(ballShadow, ballSprite);

        flagG = new PIXI.Graphics();
        flagLayer.addChild(flagG);

        fxG = new PIXI.Graphics();
        fxLayer.addChild(fxG);

        /* 顶部球洞信息签与三洞进度圆点 */
        var pillBg = new PIXI.Graphics();
        pillBg.beginFill(dark ? 0x16241d : 0x264436, 0.62);
        pillBg.drawRoundedRect(20, 16, 210, 30, 15);
        pillBg.endFill();

        holeInfoText = new PIXI.Text('', {
          fontFamily: FONT,
          fontSize: 13,
          fontWeight: '700',
          fill: 0xf4f8f5
        });
        holeInfoText.anchor.set(0, 0.5);
        holeInfoText.position.set(34, 31);

        holeDotsG = new PIXI.Graphics();

        hintText = new PIXI.Text(MG.t('g.golf.hint'), {
          fontFamily: FONT,
          fontSize: 13.5,
          fontWeight: '700',
          fill: 0xf6faf7,
          stroke: dark ? 0x12221a : 0x2b503e,
          strokeThickness: 3
        });
        hintText.anchor.set(0.5);
        hintText.position.set(FW / 2, FH - 40);

        uiLayer.addChild(pillBg, holeInfoText, holeDotsG, hintText);
      }

      /* ---------- 击球与物理碰撞 ---------- */

      function spawnBurst(x, y, colNum, count, speedMax) {
        for (var i = 0; i < count; i++) {
          var a = Math.random() * 6.2832;
          var sp = 35 + Math.random() * (speedMax || 160);
          S.crumbs.push({
            x: x, y: y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 30,
            r: 2.2 + Math.random() * 2.8,
            life: 0,
            max: 0.38 + Math.random() * 0.28,
            num: i % 3 === 0 ? 0xfffef8 : colNum
          });
        }
      }

      function shoot() {
        var dx = S.ball.x - S.aimX;
        var dy = S.ball.y - S.aimY;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 8) { S.aiming = false; return; }

        var power = Math.min(dist, 240) / 240;
        var speed = 260 + power * 1250;
        var len = dist || 1;
        S.ball.vx = (dx / len) * speed;
        S.ball.vy = (dy / len) * speed;
        S.strokes++;
        S.holeStrokes++;
        S.aiming = false;
        playSfx('putt', power);
        spawnBurst(S.ball.x, S.ball.y, 0xffffff, 7, 120);
        hud();
      }

      function bounceDesk(desk) {
        var closestX = MG.clamp(S.ball.x, desk.x, desk.x + desk.w);
        var closestY = MG.clamp(S.ball.y, desk.y, desk.y + desk.h);
        var dx = S.ball.x - closestX;
        var dy = S.ball.y - closestY;
        var d2 = dx * dx + dy * dy;
        if (d2 > R * R) return;

        var d = Math.sqrt(d2) || 0.001;
        var nx = dx / d, ny = dy / d;
        var overlap = R - d;
        S.ball.x += nx * overlap;
        S.ball.y += ny * overlap;

        var vn = S.ball.vx * nx + S.ball.vy * ny;
        if (vn < 0) {
          S.ball.vx -= 1.7 * vn * nx;
          S.ball.vy -= 1.7 * vn * ny;
          desk.bump = 1;
          S.ripples.push({ x: closestX, y: closestY, life: 0, max: 0.34, rMax: 24 });
          playSfx('bounce', Math.min(1, Math.abs(vn) / 700));
        }
      }

      function physics(dt) {
        var b = S.ball;
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        var steps = Math.min(8, Math.max(1, Math.ceil(sp * dt / (R * 0.5))));
        for (var s = 0; s < steps; s++) {
          physicsStep(dt / steps);
          if (S.sunk) return;
        }
      }

      function physicsStep(dt) {
        var b = S.ball;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        var damp = Math.pow(0.22, dt);
        b.vx *= damp;
        b.vy *= damp;

        var wallHit = null;
        if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * 0.7; wallHit = [R, b.y]; }
        if (b.x > FW - R) { b.x = FW - R; b.vx = -Math.abs(b.vx) * 0.7; wallHit = [FW - R, b.y]; }
        if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * 0.7; wallHit = [b.x, R]; }
        if (b.y > FH - R) { b.y = FH - R; b.vy = -Math.abs(b.vy) * 0.7; wallHit = [b.x, FH - R]; }
        if (wallHit) {
          var wsp = Math.hypot(b.vx, b.vy);
          if (wsp > 60) {
            S.ripples.push({ x: wallHit[0], y: wallHit[1], life: 0, max: 0.3, rMax: 18 });
            playSfx('bounce', Math.min(1, wsp / 700));
          }
        }

        for (var i = 0; i < S.desks.length; i++) bounceDesk(S.desks[i]);

        var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        b.spinAng += (speed * dt) * 0.025;
        if (speed < 26) { b.vx = 0; b.vy = 0; }

        var dx = b.x - S.cup.x;
        var dy = b.y - S.cup.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (!S.sunk && dist < 22 && speed < 330) {
          S.sunk = 0.001;
          S.sinkStartX = b.x;
          S.sinkStartY = b.y;
          b.vx = 0;
          b.vy = 0;
          playSfx('sink');
          spawnBurst(S.cup.x, S.cup.y, 0xf2cd6d, 18, 220);
          S.ripples.push({ x: S.cup.x, y: S.cup.y, life: 0, max: 0.5, rMax: 48 });
        }
      }

      function nextHole() {
        S.holeScores.push(S.holeStrokes);
        S.hole++;
        if (S.hole >= HOLES) {
          end();
          return;
        }
        resetHole();
        MG.toast(MG.t('g.golf.next', { n: S.hole + 1, par: PAR }));
      }

      function end() {
        if (!S.running) return;
        S.running = false;
        var secs = Math.round((performance.now() - S.startedAt) / 1000);
        var score = Math.max(0, 1500 - S.strokes * 120 - secs * 3);
        MG.audio.play('win');
        host.finish({
          score: score,
          note: MG.t('g.golf.note', { strokes: S.strokes, holes: HOLES, secs: secs }),
          meta: { strokes: S.strokes, holes: HOLES, seconds: secs }
        });
      }

      /* ---------- 瞄准预测轨迹（含一次边界/隔断反射预览） ---------- */

      function computePreview(ux, uy, maxLen) {
        var pts = [{ x: S.ball.x, y: S.ball.y }];
        var x = S.ball.x, y = S.ball.y;
        var vx = ux, vy = uy;
        var rem = maxLen;
        var step = 4;
        var bounced = false;

        while (rem > 0) {
          x += vx * step;
          y += vy * step;
          rem -= step;

          var hit = false;
          if (x < R) { x = R; vx = Math.abs(vx); hit = true; }
          else if (x > FW - R) { x = FW - R; vx = -Math.abs(vx); hit = true; }
          if (y < R) { y = R; vy = Math.abs(vy); hit = true; }
          else if (y > FH - R) { y = FH - R; vy = -Math.abs(vy); hit = true; }

          for (var i = 0; i < S.desks.length && !hit; i++) {
            var d = S.desks[i];
            var cx = MG.clamp(x, d.x, d.x + d.w);
            var cy = MG.clamp(y, d.y, d.y + d.h);
            var dx = x - cx, dy = y - cy;
            if (dx * dx + dy * dy <= R * R) {
              var dl = Math.hypot(dx, dy) || 1;
              var nx = dx / dl, ny = dy / dl;
              var vn = vx * nx + vy * ny;
              if (vn < 0) {
                vx -= 2 * vn * nx;
                vy -= 2 * vn * ny;
                hit = true;
              }
            }
          }

          pts.push({ x: x, y: y });
          if (hit) {
            if (bounced) break;
            bounced = true;
            rem = Math.min(rem, 75);
          }
        }
        return pts;
      }

      /* ---------- 每帧渲染同步 ---------- */

      function stepFrame(dt) {
        if (MG.theme.dark !== curDark) rebuildCourseVisuals();

        if (S.running) {
          if (S.sunk) {
            S.sunk += dt;
            var sk = Math.min(1, S.sunk / 0.36);
            S.ball.x = MG.lerp(S.sinkStartX, S.cup.x, sk);
            S.ball.y = MG.lerp(S.sinkStartY, S.cup.y + 2, sk);
            if (S.sunk > 0.52) { nextHole(); return; }
          } else {
            physics(dt);
          }

          /* 滚动露珠尾迹 */
          var bSpd = Math.hypot(S.ball.vx, S.ball.vy);
          if (bSpd > 80 && !S.sunk) {
            S.trailCd -= dt;
            if (S.trailCd <= 0) {
              S.trailCd = 0.026;
              S.trails.push({ x: S.ball.x, y: S.ball.y, life: 0, max: 0.42 });
            }
          }
        }

        /* 1. 隔断受撞微弹 */
        S.desks.forEach(function (d, idx) {
          var v = deskViews[idx];
          if (!v) return;
          if (d.bump > 0) {
            d.bump = Math.max(0, d.bump - dt * 6);
            var b = Math.sin(d.bump * Math.PI) * 0.055;
            v.scale.set(1 + b, 1 - b * 0.7);
          } else {
            v.scale.set(1);
          }
        });

        /* 2. 滚动轨迹 */
        trailG.clear();
        for (var ti = S.trails.length - 1; ti >= 0; ti--) {
          var tr = S.trails[ti];
          tr.life += dt;
          if (tr.life >= tr.max) { S.trails.splice(ti, 1); continue; }
          var tk = 1 - tr.life / tr.max;
          trailG.beginFill(0xffffff, tk * 0.28);
          trailG.drawCircle(tr.x, tr.y, R * 0.48 * tk);
          trailG.endFill();
        }

        /* 3. 蓄力圆环、弹弓拉线与预测虚线点 */
        aimG.clear();
        if (S.aiming && !S.sunk) {
          var dx = S.ball.x - S.aimX;
          var dy = S.ball.y - S.aimY;
          var rawDist = Math.hypot(dx, dy);
          var pull = Math.min(rawDist, 240);
          var power = pull / 240;

          if (rawDist >= 8) {
            var ux = dx / rawDist, uy = dy / rawDist;
            var ringCol = power < 0.5 ? 0xe8f7ee : (power < 0.82 ? 0xf7df8b : 0xf29c7e);

            /* 球周蓄力光环 */
            aimG.lineStyle(2.5, ringCol, 0.72);
            aimG.beginFill(ringCol, 0.14);
            aimG.drawCircle(S.ball.x, S.ball.y, 18 + power * 26);
            aimG.endFill();

            /* 后拉手柄连线 */
            var hx = S.ball.x - ux * pull * 0.55;
            var hy = S.ball.y - uy * pull * 0.55;
            aimG.lineStyle(2.5, 0xffffff, 0.45);
            aimG.moveTo(S.ball.x, S.ball.y);
            aimG.lineTo(hx, hy);
            aimG.lineStyle(0);
            aimG.beginFill(ringCol, 0.9);
            aimG.drawCircle(hx, hy, 5.5);
            aimG.endFill();

            /* 预测球路圆点串 */
            var pts = computePreview(ux, uy, 65 + power * 230);
            for (var pi = 3; pi < pts.length; pi += 4) {
              var pk = 1 - pi / pts.length;
              aimG.beginFill(0xffffff, 0.22 + pk * 0.68);
              aimG.drawCircle(pts[pi].x, pts[pi].y, 2.2 + pk * 2.2);
              aimG.endFill();
            }
          }
        }

        /* 4. 高尔夫球位置、旋转与进洞缩放 */
        var shrink = S.sunk ? Math.max(0, 1 - Math.pow(Math.min(1, S.sunk / 0.38), 1.4)) : 1;
        ballShadow.position.set(S.ball.x + 2.5 * shrink, S.ball.y + 4.5 * shrink);
        ballShadow.scale.set((R * 3.1 / 128) * shrink, (R * 2.5 / 128) * shrink);
        ballShadow.alpha = 0.72 * shrink;

        ballSprite.position.set(S.ball.x, S.ball.y);
        var bBase = (R * 2.22) / 72;
        ballSprite.scale.set(bBase * shrink);
        ballSprite.rotation = S.ball.spinAng;

        /* 5. 洞口旗杆（球靠近 95px 内自动温柔抬起让出洞口，平时微风摆动） */
        var dCup = Math.hypot(S.ball.x - S.cup.x, S.ball.y - S.cup.y);
        var wantLift = (dCup < 95 || S.sunk) ? 1 : 0;
        S.flagLift += (wantLift - S.flagLift) * Math.min(1, dt * 10);

        flagG.clear();
        var fx0 = S.cup.x, fy0 = S.cup.y - S.flagLift * 26;
        var flagAlpha = 1 - S.flagLift * 0.45;
        /* 旗杆斜投影 */
        flagG.lineStyle(3, 0x000000, 0.18 * (1 - S.flagLift * 0.6));
        flagG.moveTo(S.cup.x + 2, S.cup.y + 1);
        flagG.lineTo(S.cup.x + 28, S.cup.y - 14);
        /* 白色纤细旗杆 */
        flagG.lineStyle(3, 0xf7f4ec, flagAlpha);
        flagG.moveTo(fx0, fy0 + 2);
        flagG.lineTo(fx0, fy0 - 58);
        /* 杆顶小金球 */
        flagG.lineStyle(0);
        flagG.beginFill(0xe8c472, flagAlpha);
        flagG.drawCircle(fx0, fy0 - 60, 3.2);
        flagG.endFill();
        /* 迎风飘动的珊瑚红三角锦旗 */
        var wave1 = Math.sin(clock * 4.5) * 3.2;
        var wave2 = Math.cos(clock * 4.5) * 2.4;
        flagG.beginFill(0xdf6d62, flagAlpha);
        flagG.moveTo(fx0 + 1.5, fy0 - 58);
        flagG.quadraticCurveTo(fx0 + 16, fy0 - 54 + wave1, fx0 + 30, fy0 - 48 + wave2);
        flagG.quadraticCurveTo(fx0 + 16, fy0 - 43 + wave1 * 0.6, fx0 + 1.5, fy0 - 40);
        flagG.closePath();
        flagG.endFill();

        /* 6. 碰撞涟漪与庆祝碎屑 */
        fxG.clear();
        for (var ri = S.ripples.length - 1; ri >= 0; ri--) {
          var rp = S.ripples[ri];
          rp.life += dt;
          if (rp.life >= rp.max) { S.ripples.splice(ri, 1); continue; }
          var rk = rp.life / rp.max;
          fxG.lineStyle(2 * (1 - rk * 0.5), 0xffffff, (1 - rk) * 0.55);
          fxG.drawCircle(rp.x, rp.y, 6 + (rp.rMax - 6) * (1 - Math.pow(1 - rk, 3)));
        }
        fxG.lineStyle(0);
        for (var ci = S.crumbs.length - 1; ci >= 0; ci--) {
          var cr = S.crumbs[ci];
          cr.life += dt;
          if (cr.life >= cr.max) { S.crumbs.splice(ci, 1); continue; }
          cr.vy += 220 * dt;
          cr.vx *= Math.max(0, 1 - 2.2 * dt);
          cr.x += cr.vx * dt;
          cr.y += cr.vy * dt;
          var ck = 1 - cr.life / cr.max;
          fxG.beginFill(cr.num, ck * 0.9);
          fxG.drawCircle(cr.x, cr.y, cr.r * (0.5 + ck * 0.5));
          fxG.endFill();
        }

        /* 7. 球洞信息与底部轻提示 */
        holeInfoText.text = MG.t('g.golf.holeInfo', { n: S.hole + 1, par: PAR, strokes: S.holeStrokes });
        holeDotsG.clear();
        for (var hIdx = 0; hIdx < HOLES; hIdx++) {
          var dotX = FW - 68 + hIdx * 20, dotY = 31;
          var done = hIdx < S.hole;
          var cur = hIdx === S.hole;
          holeDotsG.beginFill(done ? 0x9ce2b4 : (cur ? 0xf7df8b : 0xffffff), done || cur ? 0.95 : 0.32);
          holeDotsG.drawCircle(dotX, dotY, cur ? 5.5 : 4.2);
          holeDotsG.endFill();
        }

        var showHint = !S.aiming && S.ball.vx === 0 && S.ball.vy === 0 && !S.sunk && S.holeStrokes === 0;
        hintText.visible = showHint;
        if (showHint) hintText.alpha = 0.65 + Math.sin(clock * 3.5) * 0.18;

        if (S.running && performance.now() - S.hudAt > 250) {
          S.hudAt = performance.now();
          hud();
        }
      }

      app.ticker.add(function () {
        var dt = Math.min(0.033, app.ticker.deltaMS / 1000);
        clock += dt;
        stepFrame(dt);
      });

      /* ---------- 输入 ---------- */

      var offKey = MG.on(w, 'keydown', function (e) {
        if (!S.running) return;
        if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
      });

      var offDown = MG.on(stage, 'pointerdown', function (e) {
        if (!S.running || S.sunk) return;
        if (S.ball.vx !== 0 || S.ball.vy !== 0) return;
        if (e.target && e.target.closest && e.target.closest('.overlay, button')) return;
        if (e.cancelable) e.preventDefault();
        var p = toVirtual(e.clientX, e.clientY);
        S.aiming = true;
        S.aimX = p.x;
        S.aimY = p.y;
      });

      var offMove = MG.on(stage, 'pointermove', function (e) {
        if (!S.aiming) return;
        var p = toVirtual(e.clientX, e.clientY);
        S.aimX = p.x;
        S.aimY = p.y;
      });

      var offUp = MG.on(w, 'pointerup', function () {
        if (!S.aiming) return;
        shoot();
      });

      var offCancel = MG.on(w, 'pointercancel', function () { S.aiming = false; });

      function resize() {
        var wPx = Math.max(300, stage.clientWidth || 800);
        var hPx = Math.max(300, stage.clientHeight || 500);
        app.renderer.resize(wPx, hPx);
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
      buildCourse();
      hud();
      host.score(0);

      return {
        start: function () {
          S.hole = 0;
          S.strokes = 0;
          S.holeScores = [];
          S.score = 0;
          S.pausedAt = 0;
          S.startedAt = performance.now();
          S.running = true;
          S.ripples = [];
          S.crumbs = [];
          host.score(0);
          resetHole();
          app.ticker.start();
        },
        pause: function () {
          if (!S.running) return;
          S.running = false;
          S.pausedAt = performance.now();
          S.aiming = false;
          app.ticker.stop();
        },
        resume: function () {
          if (S.running) return;
          S.startedAt += performance.now() - S.pausedAt;
          S.pausedAt = 0;
          S.running = true;
          app.ticker.start();
        },
        destroy: function () {
          S.running = false;
          offKey();
          offDown();
          offMove();
          offUp();
          offCancel();
          offResize();
          app.ticker.stop();
          tex.destroy();
          app.destroy(true, { children: true });
        }
      };
    }
  });
})(window);
