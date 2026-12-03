/* =========================================================================
   小游戏 · 菜园守卫（PixiJS 引擎版）
   虫子们沿着田间小路去偷吃白菜。在路边摆上帮手，把它们「劝走」——不打不杀，
   被赶走的虫子会晃晃悠悠地飘走。十块地可选，闯关 12 波或无尽模式。
   下一波什么时候来由你决定，不催。
   竖着拿手机时整张地图转 90°，格子更大更好点。
   声音全是现场合成的（WebAudio），背景音乐是一段随机生成的田园小调。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var WAVES = 12;
  var CABBAGES = 10;
  var START_SEEDS = 80;
  var COLS0 = 16, ROWS0 = 10;
  var PREF_KEY = 'mg.gd';
  var TAU = Math.PI * 2;
  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';

  /* ------------------------------------------------------------ 地图 */
  /* 横版坐标（格子）。route 是拐角，最后一段走进菜畦；菜畦 2×3 格 */
  var MAPS = [
    { id: 'ridge', diff: 1, routes: [[[-1, 1], [4, 1], [4, 6], [1, 6], [1, 8], [8, 8], [8, 3], [12, 3], [12, 7], [14.2, 7]]],
      patch: { c: 14, r: 6 }, trees: [], rocks: [[6, 5], [10, 1], [2, 3], [14, 1]] },
    { id: 'terrace', diff: 1, routes: [[[-1, 1], [13, 1], [13, 4], [2, 4], [2, 7], [13.2, 7]]],
      patch: { c: 13, r: 6 }, trees: [[15, 3], [0, 5]], rocks: [[7, 9], [9, 0]] },
    { id: 'spiral', diff: 1, routes: [[[-1, 0], [15, 0], [15, 9], [0, 9], [0, 2], [13, 2], [13, 7], [2, 7], [2, 4], [9.2, 4]]],
      patch: { c: 9, r: 3 }, trees: [[5, 5]], rocks: [[11, 5]] },
    { id: 'orchard', diff: 1, routes: [[[-1, 1], [14, 1], [14, 8], [2, 8], [2, 5], [10.2, 5]]],
      patch: { c: 10, r: 4 }, trees: [[5, 3], [8, 3], [12, 6], [6, 6], [0, 4], [12, 3]], rocks: [[15, 4]] },
    { id: 'creek', diff: 2, routes: [[[-1, 7], [3, 7], [3, 2], [7, 2], [7, 7], [11, 7], [11, 2], [14.2, 2]]],
      patch: { c: 14, r: 1 }, creek: 9, trees: [[1, 4], [13, 8]], rocks: [[5, 5], [15, 6]] },
    { id: 'pond', diff: 2, routes: [[[-1, 8], [4, 8], [4, 1], [11, 1], [11, 6], [14.2, 6]]],
      patch: { c: 14, r: 5 }, pond: { x: 7.9, y: 4.9, rx: 2.4, ry: 2.1 }, trees: [[14, 1], [1, 3]], rocks: [[2, 6], [13, 9]] },
    { id: 'meadow', diff: 2, routes: [[[-1, 5], [5, 5], [5, 2], [10, 2], [10, 7], [14.2, 7]]],
      patch: { c: 14, r: 6 }, trees: [[2, 2], [7, 8], [13, 3]], rocks: [[8, 5], [3, 8]] },
    { id: 'hedge', diff: 2, routes: [[[2, -1], [2, 7], [6, 7], [6, 2], [10, 2], [10, 7], [14.2, 7]]],
      patch: { c: 14, r: 6 }, trees: [[4, 1], [4, 3], [4, 5], [8, 4], [8, 6], [12, 3], [0, 8], [13, 1], [8, 0]], rocks: [[15, 4]] },
    { id: 'fork', diff: 3, routes: [[[-1, 2], [6, 2], [6, 5], [14.2, 5]], [[3, 11], [3, 8], [9, 8], [9, 5], [14.2, 5]]],
      patch: { c: 14, r: 4 }, trees: [[11, 8], [1, 5], [12, 1]], rocks: [[8, 3]] },
    { id: 'triple', diff: 3, routes: [[[-1, 2], [5, 2], [5, 5], [14.2, 5]], [[8, -1], [8, 5], [14.2, 5]], [[3, 11], [3, 8], [11, 8], [11, 5], [14.2, 5]]],
      patch: { c: 14, r: 4 }, trees: [[1, 5], [12, 1]], rocks: [[6, 7]] }
  ];

  /* ------------------------------------------------------------ 虫子 */
  var PESTS = {
    aphid: { hp: 3, speed: 1.5, seeds: 2, size: 0.56, art: 'aphid', cost: 1, gap: 0.42 },
    caterpillar: { hp: 8, speed: 0.95, seeds: 4, size: 0.86, art: 'caterpillar', cost: 2, gap: 1.0 },
    snail: { hp: 24, speed: 0.5, seeds: 9, size: 0.92, art: 'snail', cost: 5, gap: 1.6 },
    beetle: { hp: 15, speed: 0.78, seeds: 7, size: 0.84, art: 'beetle', cost: 4, gap: 1.2, armor: 2, atk: { dmg: 2, cd: 2.4, range: 1.05 } },
    spider: { hp: 10, speed: 0.8, seeds: 6, size: 0.8, art: 'spider', cost: 3, gap: 1.1, shoot: { kind: 'silk', dmg: 2, cd: 2.6, range: 2.3, speed: 5 } },
    stinkbug: { hp: 14, speed: 0.7, seeds: 8, size: 0.84, art: 'stinkbug', cost: 4, gap: 1.3, shoot: { kind: 'gas', dmg: 2, cd: 3.6, range: 2.8, speed: 3, area: 0.9 } },
    wasp: { hp: 9, speed: 1.15, seeds: 7, size: 0.8, art: 'wasp', cost: 4, gap: 0.9, fly: true, shoot: { kind: 'dart', dmg: 3, cd: 2.2, range: 2.5, speed: 7 } },
    slug: { hp: 18, speed: 0.6, seeds: 7, size: 0.86, art: 'slug', cost: 3, gap: 1.2, regen: 0.04 },
    pillbug: { hp: 16, speed: 0.85, seeds: 8, size: 0.84, art: 'pillbug', cost: 4, gap: 1.1, armor: 1, curl: 1.5 },
    firefly: { hp: 9, speed: 1.0, seeds: 8, size: 0.74, art: 'firefly', cost: 4, gap: 1.0, fly: true, heal: { every: 2.5, range: 1.6, pct: 0.2 } },
    centipede: { hp: 22, speed: 0.75, seeds: 6, size: 0.95, art: 'centipede', cost: 5, gap: 1.4, split: 3 },
    moth: { hp: 7, speed: 1.25, seeds: 5, size: 0.78, art: 'moth', cost: 3, gap: 0.8, fly: true },
    mole: { hp: 16, speed: 0.9, seeds: 8, size: 0.86, art: 'mole', cost: 4, gap: 1.2, dig: true, quake: { dmg: 3, range: 1.0 } },
    /* Boss：每只都有自己的本事，头上戴小王冠，底部有血条 */
    crow: { hp: 65, speed: 0.58, seeds: 40, size: 1.25, art: 'crow', gap: 2.6, fly: true, boss: true, bite: 2, atk: { dmg: 4, cd: 3.5, range: 1.7 } },
    boar: { hp: 110, speed: 0.45, seeds: 50, size: 1.25, art: 'boar', gap: 3, armor: 3, boss: true, bite: 3, charge: { every: 6, time: 1.2, mul: 3.2, dmg: 6, range: 1.05 } },
    locust: { hp: 95, speed: 0.55, seeds: 50, size: 1.2, art: 'locust', gap: 3, fly: true, boss: true, bite: 3, swarm: { every: 5, n: 3 } },
    kingmole: { hp: 140, speed: 0.5, seeds: 60, size: 1.3, art: 'mole', gap: 3, dig: true, boss: true, bite: 3, quake: { dmg: 5, range: 1.6 } }
  };
  var BOSSES = ['crow', 'boar', 'locust', 'kingmole'];
  function bossFor(n, endless) {
    if (!endless) return { 5: 'crow', 10: 'boar', 12: 'locust' }[n] || null;
    return n % 5 === 0 ? BOSSES[(n / 5 - 1) % BOSSES.length] : null;
  }
  var REPAIR = 8;
  var INTRO = { caterpillar: 1, aphid: 2, spider: 3, snail: 4, crow: 5, beetle: 6, moth: 7, stinkbug: 8, mole: 9, slug: 10, wasp: 11, pillbug: 12, firefly: 13, centipede: 15 };

  /* ------------------------------------------------------------ 帮手 */
  var TOWERS = {
    ladybug: { hp: 24, cost: 20, art: 'td_ladybug', dmg: [2, 3, 5], range: [2.3, 2.6, 2.9], cd: [0.8, 0.68, 0.56], kb: 0.06 },
    scarecrow: { hp: 32, cost: 25, art: 'td_scarecrow', slow: [0.4, 0.5, 0.6], range: [1.7, 2.0, 2.3] },
    can: { hp: 28, cost: 35, art: 'td_can', dmg: [2, 3, 4], range: [1.5, 1.75, 2.0], cd: [1.5, 1.35, 1.2], kb: 0.04 },
    hive: { hp: 28, cost: 40, art: 'td_hive', dmg: [2, 3, 4], range: [2.2, 2.4, 2.6], cd: [1.3, 1.15, 1.0], chain: [3, 4, 5] },
    frog: { hp: 30, cost: 45, art: 'td_frog', dmg: [9, 14, 22], range: [3.0, 3.4, 3.8], cd: [2.1, 1.9, 1.7], kb: 0.14 },
    sparrow: { hp: 22, cost: 35, art: 'td_sparrow', dmg: [6, 9, 14], range: [3.0, 3.4, 3.8], cd: [1.1, 1.0, 0.9], air: true },
    hedgehog: { hp: 60, cost: 35, art: 'td_hedgehog', dmg: [2, 3, 4], range: [1.25, 1.4, 1.55], cd: [1.0, 0.9, 0.8], kb: 0.02, taunt: true },
    mint: { hp: 22, cost: 30, art: 'td_mint', heal: [1.2, 2, 3], range: [1.6, 1.9, 2.2] },
    sunflower: { hp: 20, cost: 30, art: 'sunflower', gift: [2, 3, 4], every: 9, bonus: [4, 7, 10] }
  };
  var TOWER_KEYS = ['ladybug', 'scarecrow', 'can', 'hive', 'frog', 'sparrow', 'hedgehog', 'mint', 'sunflower'];
  var AUTO_DELAY = 5;

  var ART_NAMES = [
    'cabbage', 'td_ladybug', 'td_scarecrow', 'td_can', 'td_hive', 'td_frog', 'td_sparrow', 'td_hedgehog', 'td_mint', 'sunflower',
    'aphid', 'caterpillar', 'snail', 'beetle', 'spider', 'stinkbug', 'wasp', 'slug', 'pillbug', 'firefly', 'centipede', 'moth', 'mole', 'crow', 'boar', 'locust'
  ];

  function maxHp(t) { return Math.round(TOWERS[t.type].hp * (1 + 0.6 * (t.lv - 1))); }
  function upCost(t) { return TOWERS[t.type].cost * t.lv; }
  function refund(t) { return Math.floor(t.spent * 0.7); }

  function waveList(n, endless) {
    var pool = [];
    for (var k in INTRO) if (k !== 'crow' && n >= INTRO[k]) pool.push(k);
    var budget = 4 + n * 4 + Math.floor(n * n * 0.2);
    var out = [];
    var fresh = null;
    for (var f in INTRO) if (INTRO[f] === n && f !== 'crow') fresh = f;
    while (budget > 0) {
      var kind = fresh || MG.pick(pool);
      fresh = null;
      var c = PESTS[kind].cost;
      var size = c <= 1 ? MG.randInt(4, 6) : c <= 3 ? MG.randInt(2, 3) : MG.randInt(1, 2);
      for (var i = 0; i < size && budget > 0; i++) {
        out.push({ k: kind, gap: PESTS[kind].gap });
        budget -= c;
      }
      out[out.length - 1].gap += 0.9;
    }
    var boss = bossFor(n, endless);
    if (boss) {
      var count = endless ? 1 + Math.floor((n - 1) / 20) : 1;
      for (var b = 0; b < count; b++) out.push({ k: boss, gap: PESTS[boss].gap });
    }
    return out;
  }

  function loadPref() {
    try { return JSON.parse(w.localStorage.getItem(PREF_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function savePref(p) {
    try { w.localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (e) {}
  }

  /* ================================================================ 声音 */
  var noiseBuf = null;
  var lastAt = {};
  function noise(ctx) {
    if (noiseBuf) return noiseBuf;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }
  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(ctx, out, type, f0, f1, t, dur, peak, filter) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.006, peak, dur);
    var node = o;
    if (filter) {
      var fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = filter;
      o.connect(fl);
      node = fl;
    }
    node.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function hiss(ctx, out, type, freq, t, dur, peak, q) {
    var s = ctx.createBufferSource();
    s.buffer = noise(ctx);
    var fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(freq, t);
    if (q) fl.Q.value = q;
    var g = ctx.createGain();
    env(g, t, 0.005, peak, dur);
    s.connect(fl); fl.connect(g); g.connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
    return fl;
  }

  var GAP = { pop: 0.05, splash: 0.12, ribbit: 0.15, buzz: 0.12, shoo: 0.06, seed: 0.07, nibble: 0.2, wave: 0.5, caw: 0.6, place: 0.08, dig: 0.3, chomp: 0.12, thud: 0.3, ko: 0.2, revive: 0.1, spit: 0.1 };
  function sfx(name) {
    var ctx = MG.audio.ctx && MG.audio.ctx();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (lastAt[name] && now - lastAt[name] < (GAP[name] || 0.05)) return;
    lastAt[name] = now;
    var out = ctx.destination;
    var t = now + 0.005;
    switch (name) {
      case 'pop': tone(ctx, out, 'sine', 620, 190, t, 0.1, 0.11); break;
      case 'splash':
        hiss(ctx, out, 'bandpass', 1500, t, 0.24, 0.07, 0.8);
        tone(ctx, out, 'sine', 900, 1300, t + 0.02, 0.06, 0.025);
        break;
      case 'ribbit':
        tone(ctx, out, 'square', 190, 120, t, 0.07, 0.045, 900);
        tone(ctx, out, 'square', 170, 110, t + 0.1, 0.08, 0.04, 900);
        break;
      case 'buzz': tone(ctx, out, 'sawtooth', 250, 210, t, 0.2, 0.03, 1100); break;
      case 'shoo':
        var fl = hiss(ctx, out, 'highpass', 700, t, 0.2, 0.04);
        fl.frequency.exponentialRampToValueAtTime(3200, t + 0.2);
        tone(ctx, out, 'triangle', 880, 1320, t + 0.03, 0.12, 0.035);
        break;
      case 'seed': tone(ctx, out, 'triangle', 1568, 1568, t, 0.08, 0.03); break;
      case 'nibble':
        for (var i = 0; i < 3; i++) hiss(ctx, out, 'lowpass', 1000, t + i * 0.07, 0.04, 0.12);
        break;
      case 'wave':
        tone(ctx, out, 'triangle', 392, 392, t, 0.22, 0.06);
        tone(ctx, out, 'triangle', 523, 523, t + 0.18, 0.3, 0.06);
        break;
      case 'caw':
        tone(ctx, out, 'sawtooth', 640, 380, t, 0.2, 0.05, 1600);
        tone(ctx, out, 'sawtooth', 600, 360, t + 0.26, 0.2, 0.045, 1600);
        break;
      case 'place':
        tone(ctx, out, 'sine', 170, 90, t, 0.14, 0.14);
        hiss(ctx, out, 'lowpass', 1800, t, 0.05, 0.05);
        break;
      case 'dig': hiss(ctx, out, 'lowpass', 600, t, 0.18, 0.08); break;
      case 'chomp':
        hiss(ctx, out, 'lowpass', 1400, t, 0.05, 0.1);
        hiss(ctx, out, 'lowpass', 1100, t + 0.07, 0.05, 0.08);
        break;
      case 'thud':
        tone(ctx, out, 'sine', 110, 45, t, 0.3, 0.16);
        hiss(ctx, out, 'lowpass', 400, t, 0.25, 0.08);
        break;
      case 'ko':
        tone(ctx, out, 'triangle', 700, 260, t, 0.36, 0.06);
        hiss(ctx, out, 'lowpass', 900, t + 0.05, 0.3, 0.1);
        break;
      case 'spit': tone(ctx, out, 'sine', 300, 700, t, 0.08, 0.04); break;
      case 'revive':
        tone(ctx, out, 'triangle', 523, 523, t, 0.1, 0.05);
        tone(ctx, out, 'triangle', 784, 784, t + 0.08, 0.14, 0.05);
        break;
    }
  }

  /* 背景音乐：76 BPM、五声音阶田园小调 */
  function Music() {
    var ctx = null, master = null, timer = 0, nextT = 0, step = 0, busy = false, mel = 7;
    var EIGHTH = 60 / 76 / 2;
    var CH = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
    var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    function hz(semi, base) { return base * Math.pow(2, semi / 12); }
    function note(type, f, t, dur, peak, att) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + (att || 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    }
    function schedule(i, t) {
      var bar = Math.floor(i / 8) % 4, beat = i % 8;
      var ch = CH[bar];
      if (beat === 0) {
        note('sine', hz(ch[0], 130.81), t, EIGHTH * 3.5, 0.09, 0.02);
        ch.forEach(function (s) { note('sine', hz(s + 12, 130.81), t, EIGHTH * 8, 0.018, 0.4); });
      }
      if (beat === 4) note('sine', hz(ch[0] + 7, 130.81), t, EIGHTH * 3, 0.06, 0.02);
      if (Math.random() < (beat % 2 ? 0.45 : 0.75)) {
        mel = MG.clamp(mel + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)], 0, SCALE.length - 1);
        var semi = SCALE[mel];
        if (beat === 0) {
          semi = ch[Math.floor(Math.random() * 3)] + 12;
          while (semi < 0) semi += 12;
        }
        var f = hz(semi, 523.25);
        note('triangle', f, t, EIGHTH * 1.8, 0.035);
        note('sine', f * 2, t, EIGHTH * 1.2, 0.012);
      }
      if (busy && beat % 2 === 1) {
        var s = ctx.createBufferSource();
        s.buffer = noise(ctx);
        var fl = ctx.createBiquadFilter();
        fl.type = 'highpass'; fl.frequency.value = 6500;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.022, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        s.connect(fl); fl.connect(g); g.connect(master);
        s.start(t, Math.random() * 0.5); s.stop(t + 0.06);
      }
    }
    function tick() {
      if (!ctx || !master || !MG.audio.isOn()) { stop(); return; }
      while (nextT < ctx.currentTime + 0.35) { schedule(step, nextT); nextT += EIGHTH; step++; }
    }
    function start() {
      if (timer) return;
      ctx = MG.audio.ctx && MG.audio.ctx();
      if (!ctx) return;
      master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.7, ctx.currentTime + 1.5);
      master.connect(ctx.destination);
      nextT = ctx.currentTime + 0.1;
      step = 0;
      timer = setInterval(tick, 120);
      tick();
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = 0;
      if (ctx && master) {
        var m = master;
        try {
          m.gain.cancelScheduledValues(ctx.currentTime);
          m.gain.setValueAtTime(Math.max(0.0001, m.gain.value), ctx.currentTime);
          m.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
        } catch (e) {}
        setTimeout(function () { try { m.disconnect(); } catch (e) {} }, 700);
      }
      master = null;
    }
    return { start: start, stop: stop, on: function () { return !!timer; }, busy: function (b) { busy = b; } };
  }

  /* ================================================================ Pixi 贴图工厂 */
  function c2d(wPx, hPx) {
    var cv = document.createElement('canvas');
    cv.width = wPx;
    cv.height = hPx;
    return cv;
  }

  function hexNum(css) {
    if (typeof css === 'number') return css;
    if (!css || css.charAt(0) !== '#') return 0xffffff;
    return parseInt(css.slice(1), 16);
  }

  function buildGardenAtlas(PIXI) {
    var list = [];
    var pack = { art: {}, flash: {} };
    function reg(cv) {
      var t = PIXI.Texture.from(cv);
      list.push(t);
      return t;
    }

    /* 1. 高斯柔阴影 */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 6, 64, 64, 60);
      g.addColorStop(0, 'rgba(0,0,0,0.52)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.shadow = reg(cv);
    })();

    /* 2. 柔光晕（萤火虫 / 薄荷 / 向日葵） */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,0.92)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.34)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.glow = reg(cv);
    })();

    /* 3. 烟团 / 尘土 / 黏液底圆 */
    (function () {
      var cv = c2d(64, 64), c = cv.getContext('2d');
      var g = c.createRadialGradient(32, 30, 4, 32, 32, 29);
      g.addColorStop(0, 'rgba(255,255,255,0.96)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.68)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(32, 32, 29, 0, TAU); c.fill();
      pack.puff = reg(cv);
    })();

    /* 4. 星芒粒子（纯白底色，可随意 tint） */
    (function () {
      var cv = c2d(64, 64), c = cv.getContext('2d');
      c.translate(32, 32);
      c.fillStyle = '#ffffff';
      c.beginPath();
      for (var s = 0; s < 8; s++) {
        var rr = s % 2 ? 10.5 : 26;
        c.lineTo(Math.cos(s * Math.PI / 4) * rr, Math.sin(s * Math.PI / 4) * rr);
      }
      c.closePath();
      c.fill();
      pack.star = reg(cv);
    })();

    /* 5. 叶片粒子（纯白底色 + 叶脉） */
    (function () {
      var cv = c2d(64, 64), c = cv.getContext('2d');
      c.translate(32, 32);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-24, 2);
      c.quadraticCurveTo(-4, -18, 24, -2);
      c.quadraticCurveTo(4, 18, -24, 2);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.2)';
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(-18, 1); c.lineTo(18, -1); c.stroke();
      pack.leaf = reg(cv);
    })();

    /* 6. 水珠粒子 */
    (function () {
      var cv = c2d(48, 48), c = cv.getContext('2d');
      c.translate(24, 24);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(0, 2, 16, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.arc(-5, -4, 5, 0, TAU); c.fill();
      pack.drop = reg(cv);
    })();

    /* 7. 回血十字 */
    (function () {
      var cv = c2d(48, 48), c = cv.getContext('2d');
      c.strokeStyle = 'rgba(40,55,42,0.32)';
      c.lineWidth = 10;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(11, 24); c.lineTo(37, 24); c.moveTo(24, 11); c.lineTo(24, 37); c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 6.5;
      c.beginPath(); c.moveTo(11, 24); c.lineTo(37, 24); c.moveTo(24, 11); c.lineTo(24, 37); c.stroke();
      pack.plus = reg(cv);
    })();

    /* 8. 3D 饱满向日葵种子金币 */
    (function () {
      var cv = c2d(64, 64), c = cv.getContext('2d');
      c.translate(32, 32);
      var g = c.createRadialGradient(-6, -6, 2, 0, 0, 22);
      g.addColorStop(0, '#f3d58d');
      g.addColorStop(0.58, '#c8964e');
      g.addColorStop(1, '#8c6132');
      c.fillStyle = g;
      c.strokeStyle = '#5a422b';
      c.lineWidth = 3;
      c.beginPath(); c.ellipse(0, 0, 20, 14, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,248,225,0.65)';
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(-11, -3); c.quadraticCurveTo(0, -7, 11, -3); c.stroke();
      pack.seed = reg(cv);
    })();

    /* 9. Boss 金色宝石小王冠 */
    (function () {
      var cv = c2d(80, 60), c = cv.getContext('2d');
      var cx = 40, cy = 48, wpx = 54, h = 34;
      var g = c.createLinearGradient(0, cy - h, 0, cy);
      g.addColorStop(0, '#ffe484');
      g.addColorStop(0.65, '#f0c34e');
      g.addColorStop(1, '#cf9932');
      c.fillStyle = g;
      c.strokeStyle = '#755326';
      c.lineWidth = 3.2;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(cx - wpx / 2, cy);
      c.lineTo(cx - wpx / 2 - 2, cy - h * 0.92);
      c.lineTo(cx - wpx / 4, cy - h * 0.5);
      c.lineTo(cx, cy - h * 1.08);
      c.lineTo(cx + wpx / 4, cy - h * 0.5);
      c.lineTo(cx + wpx / 2 + 2, cy - h * 0.92);
      c.lineTo(cx + wpx / 2, cy);
      c.closePath();
      c.fill(); c.stroke();
      /* 红绿宝石 */
      c.fillStyle = '#e06d60';
      c.beginPath(); c.arc(cx, cy - h * 0.34, 4.8, 0, TAU); c.fill();
      c.fillStyle = '#74b882';
      c.beginPath(); c.arc(cx - wpx * 0.28, cy - h * 0.28, 3.3, 0, TAU); c.fill();
      c.beginPath(); c.arc(cx + wpx * 0.28, cy - h * 0.28, 3.3, 0, TAU); c.fill();
      pack.crown = reg(cv);
    })();

    /* 10. 鼠妇滚球甲壳 */
    (function () {
      var cv = c2d(96, 96), c = cv.getContext('2d');
      c.translate(48, 48);
      var g = c.createRadialGradient(-10, -12, 4, 0, 0, 36);
      g.addColorStop(0, '#c0c8d1');
      g.addColorStop(0.65, '#929ba6');
      g.addColorStop(1, '#68707a');
      c.fillStyle = g;
      c.strokeStyle = '#4e4238';
      c.lineWidth = 4;
      c.beginPath(); c.arc(0, 0, 35, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(65,55,48,0.5)';
      c.lineWidth = 3;
      for (var sg = -1; sg <= 1; sg++) {
        c.beginPath(); c.arc(sg * 15, 0, 31, -1.1, 1.1); c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.beginPath(); c.ellipse(-11, -14, 9, 5, -0.5, 0, TAU); c.fill();
      pack.rollball = reg(cv);
    })();

    /* 11. 帮手三级立体底座：Lv1 原木年轮桩 / Lv2 青石砌台 / Lv3 鎏金雕花台 */
    function makePad(lv) {
      var cv = c2d(128, 84), c = cv.getContext('2d');
      var cx = 64, cy = 42, rx = 48, ry = 21;
      /* 台座侧面厚度 */
      c.fillStyle = lv === 1 ? '#8a6747' : lv === 2 ? '#7b7870' : '#9c7838';
      c.strokeStyle = '#524235';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(cx, cy + 7, rx, ry, 0, 0, Math.PI);
      c.lineTo(cx - rx, cy);
      c.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
      c.closePath();
      c.fill(); c.stroke();

      /* 台面 */
      var g = c.createRadialGradient(cx - 8, cy - 5, 4, cx, cy, rx);
      if (lv === 1) {
        g.addColorStop(0, '#ebd5b0');
        g.addColorStop(0.78, '#d5b78c');
        g.addColorStop(1, '#b89468');
      } else if (lv === 2) {
        g.addColorStop(0, '#ebe7de');
        g.addColorStop(0.72, '#cfc9bc');
        g.addColorStop(1, '#aba496');
      } else {
        g.addColorStop(0, '#fbf3dc');
        g.addColorStop(0.68, '#ead7ab');
        g.addColorStop(1, '#dfb25b');
      }
      c.fillStyle = g;
      c.strokeStyle = lv === 3 ? '#8c6628' : '#5a4a3e';
      c.lineWidth = 2.8;
      c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.fill(); c.stroke();

      /* 台面纹理 */
      if (lv === 1) {
        c.strokeStyle = 'rgba(138,103,71,0.34)';
        c.lineWidth = 1.8;
        c.beginPath(); c.ellipse(cx, cy, rx * 0.68, ry * 0.68, 0, 0, TAU); c.stroke();
        c.beginPath(); c.ellipse(cx, cy, rx * 0.36, ry * 0.36, 0, 0, TAU); c.stroke();
      } else if (lv === 2) {
        c.strokeStyle = 'rgba(90,84,74,0.38)';
        c.lineWidth = 2;
        c.beginPath(); c.ellipse(cx, cy, rx * 0.74, ry * 0.74, 0, 0, TAU); c.stroke();
        for (var i = 0; i < 6; i++) {
          var a = i * TAU / 6 + 0.3;
          c.beginPath();
          c.moveTo(cx + Math.cos(a) * rx * 0.74, cy + Math.sin(a) * ry * 0.74);
          c.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
          c.stroke();
        }
      } else {
        c.strokeStyle = '#d9a441';
        c.lineWidth = 3;
        c.beginPath(); c.ellipse(cx, cy, rx * 0.8, ry * 0.8, 0, 0, TAU); c.stroke();
        c.fillStyle = '#ffe58f';
        for (var j = 0; j < 4; j++) {
          var aj = j * Math.PI / 2 + Math.PI / 4;
          c.beginPath();
          c.arc(cx + Math.cos(aj) * rx * 0.89, cy + Math.sin(aj) * ry * 0.89, 3, 0, TAU);
          c.fill();
        }
      }
      return reg(cv);
    }
    pack.pad1 = makePad(1);
    pack.pad2 = makePad(2);
    pack.pad3 = makePad(3);

    /* 12. 飞行子弹贴图：小蜜蜂、瓢虫、麻雀、毒针、蝴蝶翅膀 */
    (function () {
      var cv = c2d(64, 64), c = cv.getContext('2d');
      c.translate(32, 34);
      c.fillStyle = '#f0cf7a';
      c.strokeStyle = '#5a4a3e';
      c.lineWidth = 3.2;
      c.beginPath(); c.ellipse(0, 0, 18, 13, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#5a4a3e';
      c.fillRect(-5, -11, 4, 22);
      c.fillRect(4, -10, 3.6, 20);
      c.beginPath(); c.arc(13, -3, 2.2, 0, TAU); c.fill();
      pack.beeBody = reg(cv);
    })();

    (function () {
      var cv = c2d(64, 64), c = cv.getContext('2d');
      c.translate(32, 32);
      c.fillStyle = '#d9675c';
      c.strokeStyle = '#5a4a3e';
      c.lineWidth = 3.2;
      c.beginPath(); c.arc(0, 2, 17, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#5a4a3e';
      c.beginPath(); c.arc(0, -13, 7.5, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(0, -15); c.lineTo(0, 19); c.stroke();
      c.beginPath(); c.arc(-7.5, 3, 3.4, 0, TAU); c.fill();
      c.beginPath(); c.arc(7.5, 6, 3.4, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.beginPath(); c.ellipse(-6, -4, 4.5, 2.5, -0.5, 0, TAU); c.fill();
      pack.bugBody = reg(cv);
    })();

    (function () {
      var cv = c2d(72, 64), c = cv.getContext('2d');
      c.translate(34, 34);
      c.fillStyle = '#b88a5e';
      c.strokeStyle = '#5a4a3e';
      c.lineWidth = 3;
      c.beginPath(); c.ellipse(-2, 2, 16, 10, 0, 0, TAU); c.fill(); c.stroke();
      c.beginPath(); c.arc(12, -3, 8, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#e5b25d';
      c.beginPath(); c.moveTo(19, -5); c.lineTo(27, -2); c.lineTo(19, 1); c.closePath(); c.fill();
      c.fillStyle = '#5a4a3e';
      c.beginPath(); c.arc(14, -5, 1.8, 0, TAU); c.fill();
      pack.birdBody = reg(cv);
    })();

    (function () {
      var cv = c2d(48, 48), c = cv.getContext('2d');
      c.translate(24, 24);
      c.fillStyle = 'rgba(255,255,255,0.88)';
      c.strokeStyle = 'rgba(90,74,62,0.35)';
      c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 0, 16, 10, 0, 0, TAU); c.fill(); c.stroke();
      pack.wing = reg(cv);
    })();

    (function () {
      var cv = c2d(64, 32), c = cv.getContext('2d');
      c.translate(32, 16);
      c.strokeStyle = '#5a4a3e';
      c.lineWidth = 4.5;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(-22, 0); c.lineTo(8, 0); c.stroke();
      c.fillStyle = '#e5b25d';
      c.strokeStyle = '#5a4a3e';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(20, 0); c.lineTo(4, -6); c.lineTo(4, 6); c.closePath(); c.fill(); c.stroke();
      pack.dart = reg(cv);
    })();

    /* 13. 将 MG.art 的矢量插画超采样烘焙为 160×160 高清贴图 + 纯白受击闪光贴图 */
    function bakeArt() {
      var readyAll = true;
      for (var i = 0; i < ART_NAMES.length; i++) {
        var name = ART_NAMES[i];
        if (pack.art[name]) continue;
        var img = MG.art.image(name);
        if (!img.complete || !img.naturalWidth) { readyAll = false; continue; }
        var S = 160;
        var cv = c2d(S, S), g = cv.getContext('2d');
        g.drawImage(img, 0, 0, S, S);
        pack.art[name] = reg(cv);

        var cf = c2d(S, S), gf = cf.getContext('2d');
        gf.drawImage(img, 0, 0, S, S);
        gf.globalCompositeOperation = 'source-atop';
        gf.fillStyle = 'rgba(255,255,255,0.92)';
        gf.fillRect(0, 0, S, S);
        pack.flash[name] = reg(cf);
      }
      return readyAll;
    }
    pack.bakeArt = bakeArt;
    bakeArt();

    pack.destroy = function () {
      for (var i = 0; i < list.length; i++) {
        try { list[i].destroy(true); } catch (e) {}
      }
      list.length = 0;
    };
    return pack;
  }

  /* ================================================================ 游戏 */
  MG.register({
    id: 'garden',
    name: '菜园守卫',
    icon: '🥬',
    accent: '#7fae73',
    tagline: '虫子们排着队来偷白菜。在小路边摆上瓢虫、稻草人、蜂箱和青蛙，把它们劝回去。',
    tags: ['策略', '塔防', '无尽'],
    duration: '约 10 分钟',
    howto: '先挑一块地和模式。有些虫子和 Boss 会打帮手，血打光帮手就坏了。从下方选一样帮手，点路边的草地放下；点已放下的帮手可以升级或收回。赶走虫子得种子。准备好了再放下一波，不催你。',
    controls: [['1–9', '选帮手'], ['点草地', '放下'], ['点帮手', '升级 · 修补 · 收回'], ['N', '下一波'], ['A', '自动下一波'], ['F', '加速'], ['M', '音乐']],

    mount: function (stage, host) {
      var PIXI = w.PIXI;
      stage.textContent = '';
      var field = MG.h('div', 'gd-field');
      stage.appendChild(field);
      var bar = MG.h('div', 'gd-bar');
      stage.appendChild(bar);
      var pickEl = MG.h('div', 'gd-pick');
      pickEl.hidden = true;
      stage.appendChild(pickEl);

      var dpr = Math.min(w.devicePixelRatio || 1, 2);
      var initW = Math.max(300, field.clientWidth || stage.clientWidth || 800);
      var initH = Math.max(240, field.clientHeight || (stage.clientHeight ? stage.clientHeight - 64 : 460));
      var app = new PIXI.Application({
        width: initW,
        height: initH,
        backgroundAlpha: 0,
        antialias: true,
        resolution: dpr,
        autoDensity: true
      });
      app.ticker.stop();
      var canvas = app.view;
      field.appendChild(canvas);

      var tex = buildGardenAtlas(PIXI);

      var pref = loadPref();
      if (!pref.best) pref.best = {};
      if (pref.music === undefined) pref.music = true;
      if (pref.auto === undefined) pref.auto = false;
      var mapId = pref.map && MAPS.some(function (m) { return m.id === pref.map; }) ? pref.map : 'ridge';
      var mode = pref.mode === 'endless' ? 'endless' : 'classic';
      var music = Music();

      /* -------------------------------------------------- 场景图层 */
      var root = new PIXI.Container();
      var bgLayer = new PIXI.Container();
      var waterG = new PIXI.Graphics();
      var groundG = new PIXI.Graphics();
      var ghostSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
      ghostSprite.anchor.set(0.5, 1);
      ghostSprite.visible = false;
      var cabbageLayer = new PIXI.Container();
      var fenceSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
      var entityLayer = new PIXI.Container();
      entityLayer.sortableChildren = true;
      var projG = new PIXI.Graphics();
      var projLayer = new PIXI.Container();
      var fxLayer = new PIXI.Container();
      var cloudWrap = new PIXI.Container();
      var cloudMask = new PIXI.Graphics();
      cloudWrap.addChild(cloudMask);
      cloudWrap.mask = cloudMask;
      var flyLayer = new PIXI.Container();
      var coinLayer = new PIXI.Container();
      var uiLayer = new PIXI.Container();

      var terrainSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
      var terrainTex = null;
      var fenceTex = null;
      bgLayer.addChild(terrainSprite);

      root.addChild(bgLayer);
      root.addChild(waterG);
      root.addChild(groundG);
      root.addChild(cabbageLayer);
      root.addChild(fenceSprite);
      root.addChild(ghostSprite);
      root.addChild(entityLayer);
      root.addChild(projG);
      root.addChild(projLayer);
      root.addChild(fxLayer);
      root.addChild(cloudWrap);
      root.addChild(flyLayer);
      root.addChild(coinLayer);
      root.addChild(uiLayer);
      app.stage.addChild(root);

      /* -------------------------------------------------- 几何 */
      var tall = null, COLS, ROWS, routes, patch, onPath, blocked, cabbageSpots, map, creekCells, trees, rocks, pond;
      var view = { w: initW, h: initH }, cs = 1, ox = 0, oy = 0, bgKey = '';
      var curDark = !!MG.theme.dark;

      function T(p) { return tall ? [p[1], p[0]] : [p[0], p[1]]; }
      function geometry(force) {
        var rect = stage.getBoundingClientRect();
        var t = rect.width > 0 ? rect.height > rect.width * 1.05 : !!(w.matchMedia && w.matchMedia('(max-width: 620px)').matches);
        if (t === tall && !force) return;
        tall = t;
        map = MAPS.filter(function (m) { return m.id === mapId; })[0];
        COLS = tall ? ROWS0 : COLS0;
        ROWS = tall ? COLS0 : ROWS0;
        var pc = T([map.patch.c, map.patch.r]);
        patch = tall ? { c: pc[0], r: pc[1], w: 3, h: 2 } : { c: pc[0], r: pc[1], w: 2, h: 3 };
        onPath = {};
        blocked = {};
        routes = map.routes.map(function (pts0) {
          var pts = pts0.map(T);
          var segs = [], L = 0;
          for (var i = 0; i < pts.length - 1; i++) {
            var a = pts[i], b = pts[i + 1];
            var len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
            segs.push({ a: a, b: b, at: L, len: len, dx: Math.sign(b[0] - a[0]), dy: Math.sign(b[1] - a[1]) });
            L += len;
            for (var s = 0; s <= Math.ceil(len); s++) {
              var k = Math.min(1, s / len);
              onPath[Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k)] = 1;
            }
          }
          return { pts: pts, segs: segs, L: L };
        });
        creekCells = [];
        if (map.creek !== undefined) {
          for (var r = 0; r < ROWS0; r++) {
            var cc = T([map.creek, r]);
            creekCells.push(cc);
            blocked[cc[0] + ',' + cc[1]] = 1;
          }
        }
        pond = null;
        if (map.pond) {
          var pm = map.pond;
          pond = tall ? { x: pm.y, y: pm.x, rx: pm.ry, ry: pm.rx } : { x: pm.x, y: pm.y, rx: pm.rx, ry: pm.ry };
          for (var pr = 0; pr < ROWS; pr++) for (var pcc = 0; pcc < COLS; pcc++) {
            var ex = (pcc + 0.5 - pond.x) / pond.rx, ey = (pr + 0.5 - pond.y) / pond.ry;
            if (ex * ex + ey * ey <= 1.05) blocked[pcc + ',' + pr] = 1;
          }
        }
        trees = map.trees.map(T);
        trees.forEach(function (p) { blocked[p[0] + ',' + p[1]] = 1; });
        rocks = (map.rocks || []).map(T);
        cabbageSpots = [];
        for (var q = 0; q < CABBAGES; q++) {
          var u = q % 2, v = Math.floor(q / 2);
          if (tall) cabbageSpots.push({ x: patch.c + 0.34 + v * (patch.w - 0.68) / 4, y: patch.r + 0.5 + u });
          else cabbageSpots.push({ x: patch.c + 0.5 + u, y: patch.r + 0.34 + v * (patch.h - 0.68) / 4 });
        }
        bgKey = '';
      }

      function posAt(route, d) {
        var segs = route.segs;
        for (var i = 0; i < segs.length; i++) {
          var s = segs[i];
          if (d <= s.at + s.len || i === segs.length - 1) {
            var t = MG.clamp((d - s.at) / s.len, 0, 1);
            return { x: s.a[0] + (s.b[0] - s.a[0]) * t + 0.5, y: s.a[1] + (s.b[1] - s.a[1]) * t + 0.5, dx: s.dx, dy: s.dy };
          }
        }
        return { x: 0, y: 0, dx: 1, dy: 0 };
      }
      function inPatch(c, r) { return c >= patch.c && c < patch.c + patch.w && r >= patch.r && r < patch.r + patch.h; }
      function buildable(c, r) {
        return c >= 0 && r >= 0 && c < COLS && r < ROWS && !onPath[c + ',' + r] && !blocked[c + ',' + r] && !inPatch(c, r) && !towerAt(c, r);
      }

      /* -------------------------------------------------- 状态 */
      var S;
      function fresh() {
        S = {
          phase: 'pick', running: false, over: false,
          wave: 0, queue: [], spawnT: 0, spawnN: 0, hpMul: 1, waveDone: true,
          seeds: START_SEEDS, cabbages: CABBAGES, bitten: [],
          score: 0, shooed: 0,
          pests: [], towers: [], shots: [], eshots: [], rings: [], parts: [], texts: [], coins: [],
          armed: null, sel: null, hover: null, banner: null,
          speed: 1, t: 0, dirty: true, autoT: AUTO_DELAY, autoShown: 0,
          flies: [], clouds: []
        };
        for (var i = 0; i < 3; i++) S.flies.push({ x: 2 + i * 5, y: 2 + i * 2.5, tx: 0, ty: 0, ph: i * 2, dir: 1, hue: [0xf2c3a7, 0xcfd9f0, 0xf3e1a0][i] });
        S.clouds = [{ x: -3, y: 2.5, r: 3.2, v: 0.12 }, { x: 8, y: 7, r: 2.6, v: 0.09 }];
      }
      fresh();

      function towerAt(c, r) {
        for (var i = 0; i < S.towers.length; i++) if (S.towers[i].c === c && S.towers[i].r === r) return S.towers[i];
        return null;
      }

      /* -------------------------------------------------- 配色与烘焙地形 */
      function palette() {
        return MG.theme.dark ? {
          frameBg: '#273228', frameWood: '#594637', frameRim: '#3e3026',
          grass: '#3b4b3a', grassA: '#435542', grassB: '#334232', stripe: 'rgba(255,255,255,.022)', blade: 'rgba(155,196,142,.24)',
          dirtShadow: 'rgba(16,22,16,.42)', dirtEdge: '#524437', dirt: '#6c5b46', dirtIn: '#7a6850', rut: 'rgba(35,26,18,.30)', pebble: '#8e7e69',
          soil: '#564434', soilHi: '#64503e', soilRow: '#433428', fence: '#8c7258', fenceHi: '#a4886c', fenceDark: '#5b4736',
          waterDeep: '#3b5866', water: '#4b6c7a', waterShallow: '#5b7e8c', waterHi: 'rgba(205,235,245,.28)',
          tree: '#4e6c4a', treeDark: '#3d563a', treeHi: '#62835d', trunk: '#6b5545', rock: '#7a766d', rockDark: '#5e5a53', tuft: 'rgba(145,186,125,.48)',
          flower: ['#cf9f9a', '#d9c589', '#a5b6cf'], ring: 0xa0c8e6, hole: '#241e1a',
          rangeFill: 0xdce8d2, rangeAlpha: 0.11, rangeLine: 0xdce8d2, badFill: 0xdc8278, grid: 0xdce8d2,
          shadowAlpha: 0.44, cloudAlpha: 0.16, text: '#e5eedc', stroke: '#19211a', pill: 0x1e251f, pillLine: 0x455446, dust: 0x7c6c56, puff: 0xd2dbd0
        } : {
          frameBg: '#c3daac', frameWood: '#9e7856', frameRim: '#78583d',
          grass: '#cce2b5', grassA: '#d6eac0', grassB: '#c0d9a7', stripe: 'rgba(255,255,255,.12)', blade: 'rgba(86,128,68,.22)',
          dirtShadow: 'rgba(72,96,56,.22)', dirtEdge: '#c5a676', dirt: '#e3ca9c', dirtIn: '#efe0be', rut: 'rgba(145,110,70,.22)', pebble: '#b5a389',
          soil: '#c19972', soilHi: '#cfa882', soilRow: '#a57d59', fence: '#a9805b', fenceHi: '#c49b74', fenceDark: '#78573c',
          waterDeep: '#7eb2c6', water: '#9cc8d9', waterShallow: '#b7dce8', waterHi: 'rgba(255,255,255,.62)',
          tree: '#8bc07c', treeDark: '#72a566', treeHi: '#aad595', trunk: '#987153', rock: '#bfb7a8', rockDark: '#9e9688', tuft: 'rgba(105,148,86,.55)',
          flower: ['#eb9f98', '#f2cf74', '#a4c1e0'], ring: 0x649bc8, hole: '#534031',
          rangeFill: 0x55784b, rangeAlpha: 0.11, rangeLine: 0x55784b, badFill: 0xd26e64, grid: 0x527348,
          shadowAlpha: 0.28, cloudAlpha: 0.08, text: '#46583f', stroke: '#fdfbf5', pill: 0xfffdf6, pillLine: 0xd8d2c2, dust: 0xd8c4a0, puff: 0xffffff
        };
      }

      function X(x) { return ox + x * cs; }
      function Y(y) { return oy + y * cs; }

      function layout() {
        var wPx = Math.max(260, field.clientWidth || stage.clientWidth || 800);
        var hPx = Math.max(220, field.clientHeight || 440);
        if (app.renderer.width / app.renderer.resolution !== wPx || app.renderer.height / app.renderer.resolution !== hPx) {
          app.renderer.resize(wPx, hPx);
        }
        view = { w: wPx, h: hPx };
        var pad = Math.min(8, Math.min(wPx, hPx) * 0.016);
        cs = Math.min((view.w - pad * 2) / COLS, (view.h - pad * 2) / ROWS);
        ox = (view.w - cs * COLS) / 2;
        oy = (view.h - cs * ROWS) / 2;
        bgKey = '';
        S.dirty = true;

        cloudMask.clear();
        cloudMask.beginFill(0xffffff, 1);
        cloudMask.drawRoundedRect(ox, oy, COLS * cs, ROWS * cs, cs * 0.4);
        cloudMask.endFill();
      }

      function buildTerrainAndFence() {
        var key = Math.round(view.w) + 'x' + Math.round(view.h) + ':' + (MG.theme.dark ? 'd' : 'l') + ':' + mapId + ':' + tall;
        if (terrainTex && bgKey === key) return;
        bgKey = key;
        curDark = !!MG.theme.dark;
        var P = palette();
        var res = Math.min(w.devicePixelRatio || 1, 2);

        /* ---------- 1. 烘焙整张立体田园地形 ---------- */
        var cv = c2d(Math.max(2, Math.round(view.w * res)), Math.max(2, Math.round(view.h * res)));
        var c = cv.getContext('2d');
        c.setTransform(res, 0, 0, res, 0, 0);

        /* 外围柔和草甸底色 */
        c.fillStyle = P.frameBg;
        c.fillRect(0, 0, view.w, view.h);

        c.save();
        c.translate(ox, oy);
        var W = COLS * cs, H = ROWS * cs;
        var seed = 11 + MAPS.indexOf(map) * 97;
        function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
        var i, k;

        /* 木质菜园外框阴影与边条 */
        c.fillStyle = 'rgba(0,0,0,0.16)';
        MG.roundRect(c, -3, -1, W + 6, H + 6, cs * 0.44);
        c.fill();
        c.fillStyle = P.frameWood;
        c.strokeStyle = P.frameRim;
        c.lineWidth = 1.5;
        MG.roundRect(c, -3, -3, W + 6, H + 6, cs * 0.44);
        c.fill();
        c.stroke();

        c.save();
        MG.roundRect(c, 0, 0, W, H, cs * 0.4);
        c.clip();

        /* 草地基底 + 斜向阳光草坪微纹 */
        c.fillStyle = P.grass;
        c.fillRect(0, 0, W, H);
        c.fillStyle = P.stripe;
        for (var st = -H; st < W + H; st += cs * 1.35) {
          c.beginPath();
          c.moveTo(st, 0);
          c.lineTo(st + cs * 0.68, 0);
          c.lineTo(st + cs * 0.68 - H * 0.35, H);
          c.lineTo(st - H * 0.35, H);
          c.closePath();
          c.fill();
        }

        /* 大块自然深浅草斑 */
        c.globalAlpha = 0.72;
        for (i = 0; i < COLS * ROWS * 0.36; i++) {
          c.fillStyle = rnd() < 0.5 ? P.grassA : P.grassB;
          c.beginPath();
          c.ellipse(rnd() * W, rnd() * H, cs * (0.6 + rnd() * 1.2), cs * (0.4 + rnd() * 0.8), rnd() * 3, 0, TAU);
          c.fill();
        }
        c.globalAlpha = 1;

        /* 细腻草叶簇 */
        c.strokeStyle = P.blade;
        c.lineWidth = Math.max(1, cs * 0.026);
        c.lineCap = 'round';
        c.beginPath();
        for (i = 0; i < COLS * ROWS * 2.4; i++) {
          var gx = rnd() * W, gy = rnd() * H;
          c.moveTo(gx, gy); c.lineTo(gx - cs * 0.045, gy - cs * 0.13);
          c.moveTo(gx, gy); c.lineTo(gx + cs * 0.05, gy - cs * 0.105);
        }
        c.stroke();

        /* 田间野花与三叶草 */
        for (i = 0; i < COLS * ROWS * 0.14; i++) {
          var fx = rnd() * COLS, fy = rnd() * ROWS;
          var fc = P.flower[Math.floor(rnd() * 3)];
          if (onPath[Math.floor(fx) + ',' + Math.floor(fy)] || blocked[Math.floor(fx) + ',' + Math.floor(fy)] || inPatch(Math.floor(fx), Math.floor(fy))) continue;
          c.fillStyle = fc;
          for (k = 0; k < 5; k++) {
            c.beginPath();
            c.arc(fx * cs + Math.cos(k * 1.256) * cs * 0.058, fy * cs + Math.sin(k * 1.256) * cs * 0.058, cs * 0.042, 0, TAU);
            c.fill();
          }
          c.fillStyle = '#f8e9ab';
          c.beginPath(); c.arc(fx * cs, fy * cs, cs * 0.032, 0, TAU); c.fill();
        }

        /* 池塘：碎石泥岸、渐变深浅水体、睡莲荷叶、粉荷与蒲苇 */
        if (pond) {
          var pxc = pond.x * cs, pyc = pond.y * cs;
          c.fillStyle = P.dirtShadow;
          c.beginPath(); c.ellipse(pxc, pyc + cs * 0.05, (pond.rx + 0.18) * cs, (pond.ry + 0.18) * cs, 0, 0, TAU); c.fill();
          c.fillStyle = P.dirtEdge;
          c.beginPath(); c.ellipse(pxc, pyc, (pond.rx + 0.13) * cs, (pond.ry + 0.13) * cs, 0, 0, TAU); c.fill();

          var wg = c.createRadialGradient(pxc - pond.rx * cs * 0.15, pyc - pond.ry * cs * 0.15, cs * 0.2, pxc, pyc, Math.max(pond.rx, pond.ry) * cs);
          wg.addColorStop(0, P.waterDeep);
          wg.addColorStop(0.68, P.water);
          wg.addColorStop(1, P.waterShallow);
          c.fillStyle = wg;
          c.beginPath(); c.ellipse(pxc, pyc, pond.rx * cs, pond.ry * cs, 0, 0, TAU); c.fill();

          /* 岸边卵石 */
          for (var ps = 0; ps < 14; ps++) {
            var pa = ps * TAU / 14 + 0.2;
            c.fillStyle = ps % 2 ? P.rock : P.pebble;
            c.beginPath();
            c.ellipse(pxc + Math.cos(pa) * pond.rx * cs * 1.02, pyc + Math.sin(pa) * pond.ry * cs * 1.02, cs * 0.08, cs * 0.055, pa, 0, TAU);
            c.fill();
          }

          c.strokeStyle = P.waterHi;
          c.lineWidth = Math.max(1.5, cs * 0.055);
          c.lineCap = 'round';
          c.beginPath(); c.ellipse(pxc - pond.rx * cs * 0.24, pyc - pond.ry * cs * 0.34, pond.rx * cs * 0.44, pond.ry * cs * 0.24, -0.2, Math.PI * 1.1, Math.PI * 1.72); c.stroke();

          /* 荷叶与睡莲 */
          [[0.35, 0.3, 0.33], [-0.45, 0.25, 0.27], [0.1, -0.45, 0.23], [-0.2, 0.55, 0.21]].forEach(function (l) {
            var lx = pxc + l[0] * pond.rx * cs, ly = pyc + l[1] * pond.ry * cs, lr = l[2] * cs;
            c.fillStyle = 'rgba(0,0,0,0.14)';
            c.beginPath(); c.moveTo(lx + 2, ly + 3); c.arc(lx + 2, ly + 3, lr, 0.4, TAU - 0.1); c.closePath(); c.fill();
            c.fillStyle = MG.theme.dark ? '#587c52' : '#85bc76';
            c.beginPath(); c.moveTo(lx, ly); c.arc(lx, ly, lr, 0.4, TAU - 0.1); c.closePath(); c.fill();
            c.strokeStyle = 'rgba(255,255,255,0.22)';
            c.lineWidth = 1;
            c.beginPath(); c.arc(lx, ly, lr * 0.72, 0.6, TAU - 0.35); c.stroke();
          });
          var flx = pxc + 0.35 * pond.rx * cs, fly = pyc + 0.3 * pond.ry * cs;
          for (var lp = 0; lp < 6; lp++) {
            c.fillStyle = lp % 2 ? '#f5c6cc' : '#eaabb4';
            c.beginPath();
            c.ellipse(flx + Math.cos(lp * Math.PI / 3) * cs * 0.06, fly + Math.sin(lp * Math.PI / 3) * cs * 0.06, cs * 0.075, cs * 0.045, lp * Math.PI / 3, 0, TAU);
            c.fill();
          }
          c.fillStyle = '#f6df85';
          c.beginPath(); c.arc(flx, fly, cs * 0.04, 0, TAU); c.fill();

          c.strokeStyle = MG.theme.dark ? '#6e8c5a' : '#749c62';
          c.lineWidth = Math.max(1.2, cs * 0.038);
          c.beginPath();
          for (var rd = 0; rd < 7; rd++) {
            var ra = 2.2 + rd * 0.18;
            var rx0 = pxc + Math.cos(ra) * pond.rx * cs * 0.96, ry0 = pyc + Math.sin(ra) * pond.ry * cs * 0.96;
            c.moveTo(rx0, ry0); c.lineTo(rx0 + (rd % 2 ? 2.5 : -2.5), ry0 - cs * (0.32 + (rd % 3) * 0.08));
          }
          c.stroke();
        }

        /* 小溪：蜿蜒多层次清溪 */
        if (creekCells.length) {
          c.lineCap = 'round';
          c.lineJoin = 'round';
          var creekLine = function (width, color) {
            c.strokeStyle = color;
            c.lineWidth = width;
            c.beginPath();
            for (var j = -1; j <= ROWS0; j += 0.2) {
              var wob = Math.sin(j * 1.3) * cs * 0.14;
              var along = (j + 0.5) * cs, across = (map.creek + 0.5) * cs + wob;
              var px2 = tall ? along : across, py2 = tall ? across : along;
              if (j === -1) c.moveTo(px2, py2); else c.lineTo(px2, py2);
            }
            c.stroke();
          };
          creekLine(cs * 1.02, P.dirtShadow);
          creekLine(cs * 0.96, P.dirtEdge);
          creekLine(cs * 0.84, P.water);
          creekLine(cs * 0.48, P.waterDeep);
          creekLine(cs * 0.22, P.waterHi);
        }

        /* 立体泥土路：草坎暗边 → 砂砾路肩 → 夯土路面 → 亮色路心 → 双车辙 → 碎卵石 */
        routes.forEach(function (rt) {
          var pts = [];
          rt.segs.forEach(function (s) {
            for (var d = 0; d < s.len; d += 0.11) pts.push({ x: s.a[0] + s.dx * d + 0.5, y: s.a[1] + s.dy * d + 0.5, dx: s.dx, dy: s.dy });
          });
          var last = rt.segs[rt.segs.length - 1];
          pts.push({ x: last.b[0] + 0.5, y: last.b[1] + 0.5, dx: last.dx, dy: last.dy });
          rt.dots = pts;
        });
        function road(rad, jitter, color, offY) {
          c.fillStyle = color;
          var oyPx = (offY || 0) * cs;
          routes.forEach(function (rt) {
            rt.dots.forEach(function (p) {
              c.beginPath();
              c.arc(p.x * cs + (rnd() - 0.5) * jitter * cs, p.y * cs + oyPx + (rnd() - 0.5) * jitter * cs, (rad + (rnd() - 0.5) * jitter) * cs, 0, TAU);
              c.fill();
            });
          });
        }
        road(0.50, 0.05, P.dirtShadow, 0.03);
        road(0.47, 0.07, P.dirtEdge, 0);
        road(0.41, 0.06, P.dirt, 0);
        road(0.24, 0.09, P.dirtIn, -0.01);

        /* 车辙 */
        c.strokeStyle = P.rut;
        c.lineWidth = Math.max(1.2, cs * 0.038);
        routes.forEach(function (rt) {
          [-0.17, 0.17].forEach(function (off) {
            c.beginPath();
            rt.dots.forEach(function (p, j) {
              var x = (p.x - p.dy * off) * cs, y = (p.y + p.dx * off) * cs;
              if (j) c.lineTo(x, y); else c.moveTo(x, y);
            });
            c.stroke();
          });
        });
        /* 小石子与路边草簇 */
        routes.forEach(function (rt) {
          rt.dots.forEach(function (p) {
            if (rnd() < 0.36) {
              c.fillStyle = rnd() < 0.55 ? P.pebble : P.dirtEdge;
              c.beginPath();
              c.ellipse(p.x * cs + (rnd() - 0.5) * cs * 0.62, p.y * cs + (rnd() - 0.5) * cs * 0.62, cs * (0.022 + rnd() * 0.032), cs * (0.016 + rnd() * 0.022), rnd() * 3, 0, TAU);
              c.fill();
            }
          });
        });
        c.strokeStyle = P.tuft;
        c.lineWidth = Math.max(1, cs * 0.032);
        c.beginPath();
        routes.forEach(function (rt) {
          rt.dots.forEach(function (p) {
            if (rnd() < 0.22) {
              var side = rnd() < 0.5 ? -1 : 1;
              var tx = (p.x - p.dy * 0.49 * side) * cs, ty = (p.y + p.dx * 0.49 * side) * cs;
              for (var b = -1; b <= 1; b++) { c.moveTo(tx, ty); c.lineTo(tx + b * cs * 0.06, ty - cs * (0.12 + rnd() * 0.06)); }
            }
          });
        });
        c.stroke();

        /* 立体木板小桥（横跨溪流） */
        creekCells.forEach(function (cc) {
          if (!onPath[cc[0] + ',' + cc[1]]) return;
          var bx = cc[0] * cs, by = cc[1] * cs;
          c.fillStyle = 'rgba(20,30,35,0.28)';
          if (!tall) MG.roundRect(c, bx - cs * 0.08, by + cs * 0.08, cs * 1.16, cs * 0.92, cs * 0.06);
          else MG.roundRect(c, bx + cs * 0.08, by - cs * 0.08, cs * 0.92, cs * 1.16, cs * 0.06);
          c.fill();

          for (var pl = 0; pl < 5; pl++) {
            c.fillStyle = pl % 2 ? P.fence : P.fenceHi;
            c.strokeStyle = P.fenceDark;
            c.lineWidth = 1.2;
            if (!tall) MG.roundRect(c, bx - cs * 0.09, by + cs * (0.05 + pl * 0.182), cs * 1.18, cs * 0.155, cs * 0.04);
            else MG.roundRect(c, bx + cs * (0.05 + pl * 0.182), by - cs * 0.09, cs * 0.155, cs * 1.18, cs * 0.04);
            c.fill(); c.stroke();
          }
          c.strokeStyle = P.fenceDark;
          c.lineWidth = Math.max(2, cs * 0.05);
          c.beginPath();
          if (!tall) {
            c.moveTo(bx - cs * 0.09, by + cs * 0.04); c.lineTo(bx + cs * 1.09, by + cs * 0.04);
            c.moveTo(bx - cs * 0.09, by + cs * 0.96); c.lineTo(bx + cs * 1.09, by + cs * 0.96);
          } else {
            c.moveTo(bx + cs * 0.04, by - cs * 0.09); c.lineTo(bx + cs * 0.04, by + cs * 1.09);
            c.moveTo(bx + cs * 0.96, by - cs * 0.09); c.lineTo(bx + cs * 0.96, by + cs * 1.09);
          }
          c.stroke();
        });

        /* 虫子老窝：带拱石圈的深邃地洞 */
        routes.forEach(function (rt) {
          var a = rt.pts[0], b = rt.pts[1];
          var ex = MG.clamp(a[0], 0, COLS - 1) + 0.5, ey = MG.clamp(a[1], 0, ROWS - 1) + 0.5;
          if (a[0] < 0 || a[0] >= COLS) ey = b[1] + 0.5;
          if (a[1] < 0 || a[1] >= ROWS) ex = b[0] + 0.5;
          c.fillStyle = P.dirtShadow;
          c.beginPath(); c.ellipse(ex * cs, ey * cs + cs * 0.04, cs * 0.48, cs * 0.35, 0, 0, TAU); c.fill();
          c.fillStyle = P.dirtEdge;
          c.beginPath(); c.ellipse(ex * cs, ey * cs, cs * 0.44, cs * 0.32, 0, 0, TAU); c.fill();
          var hg = c.createRadialGradient(ex * cs, ey * cs + cs * 0.05, cs * 0.04, ex * cs, ey * cs + cs * 0.02, cs * 0.3);
          hg.addColorStop(0, '#14100d');
          hg.addColorStop(1, P.hole);
          c.fillStyle = hg;
          c.beginPath(); c.ellipse(ex * cs, ey * cs + cs * 0.03, cs * 0.29, cs * 0.19, 0, 0, TAU); c.fill();
        });

        /* 苔藓岩石 */
        rocks.forEach(function (p) {
          if (onPath[p[0] + ',' + p[1]]) return;
          var rx = (p[0] + 0.5) * cs, ry = (p[1] + 0.58) * cs;
          c.fillStyle = 'rgba(0,0,0,0.2)';
          c.beginPath(); c.ellipse(rx + cs * 0.02, ry + cs * 0.11, cs * 0.27, cs * 0.09, 0, 0, TAU); c.fill();
          c.fillStyle = P.rockDark;
          c.beginPath(); c.ellipse(rx, ry + cs * 0.02, cs * 0.24, cs * 0.16, 0, 0, TAU); c.fill();
          c.fillStyle = P.rock;
          c.beginPath(); c.ellipse(rx - cs * 0.01, ry - cs * 0.01, cs * 0.22, cs * 0.15, -0.08, 0, TAU); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.34)';
          c.beginPath(); c.ellipse(rx - cs * 0.07, ry - cs * 0.06, cs * 0.085, cs * 0.042, -0.3, 0, TAU); c.fill();
          /* 小块青苔 */
          c.fillStyle = P.tree;
          c.beginPath(); c.ellipse(rx + cs * 0.09, ry + cs * 0.05, cs * 0.06, cs * 0.035, 0.3, 0, TAU); c.fill();
        });

        /* 立体木框菜畦（肥沃垄沟黑壤） */
        var px0 = patch.c * cs, py0 = patch.r * cs, pw = patch.w * cs, ph = patch.h * cs;
        c.fillStyle = P.dirtShadow;
        MG.roundRect(c, px0 + 2, py0 + 4, pw - 4, ph - 4, cs * 0.26);
        c.fill();
        c.fillStyle = P.soil;
        c.strokeStyle = P.soilRow;
        c.lineWidth = 2;
        MG.roundRect(c, px0 + 4, py0 + 4, pw - 8, ph - 8, cs * 0.24);
        c.fill(); c.stroke();

        var nrow = tall ? patch.w * 2 : patch.h * 2;
        for (var j = 1; j < nrow; j++) {
          c.lineWidth = Math.max(2, cs * 0.055);
          c.strokeStyle = P.soilRow;
          c.beginPath();
          if (tall) { var xx = px0 + (j / nrow) * pw; c.moveTo(xx, py0 + 10); c.lineTo(xx, py0 + ph - 10); }
          else { var yy = py0 + (j / nrow) * ph; c.moveTo(px0 + 10, yy); c.lineTo(px0 + pw - 10, yy); }
          c.stroke();
          c.lineWidth = Math.max(1, cs * 0.025);
          c.strokeStyle = P.soilHi;
          c.beginPath();
          if (tall) { var xx2 = px0 + (j / nrow) * pw + 2; c.moveTo(xx2, py0 + 10); c.lineTo(xx2, py0 + ph - 10); }
          else { var yy2 = py0 + (j / nrow) * ph - 2; c.moveTo(px0 + 10, yy2); c.lineTo(px0 + pw - 10, yy2); }
          c.stroke();
        }

        /* 立体果树与林木 */
        trees.forEach(function (p) {
          var tx = (p[0] + 0.5) * cs, ty = (p[1] + 0.5) * cs;
          c.fillStyle = 'rgba(0,0,0,0.22)';
          c.beginPath(); c.ellipse(tx + cs * 0.06, ty + cs * 0.39, cs * 0.44, cs * 0.14, 0, 0, TAU); c.fill();
          c.fillStyle = P.trunk;
          c.strokeStyle = P.fenceDark;
          c.lineWidth = 1.4;
          MG.roundRect(c, tx - cs * 0.07, ty - cs * 0.02, cs * 0.14, cs * 0.42, cs * 0.04);
          c.fill(); c.stroke();

          /* 树冠底层暗部 → 主冠 → 顶光 */
          c.fillStyle = P.treeDark;
          [[-0.21, 0.06, 0.26], [0.21, 0.06, 0.26], [0, -0.06, 0.36]].forEach(function (b) {
            c.beginPath(); c.arc(tx + b[0] * cs, ty + b[1] * cs, b[2] * cs, 0, TAU); c.fill();
          });
          c.fillStyle = P.tree;
          [[-0.2, 0.01, 0.26], [0.2, 0.01, 0.26], [0, -0.14, 0.36]].forEach(function (b) {
            c.beginPath(); c.arc(tx + b[0] * cs, ty + b[1] * cs, b[2] * cs, 0, TAU); c.fill();
          });
          c.fillStyle = P.treeHi;
          c.beginPath(); c.arc(tx - cs * 0.11, ty - cs * 0.24, cs * 0.15, 0, TAU); c.fill();
          c.beginPath(); c.arc(tx + cs * 0.12, ty - cs * 0.06, cs * 0.09, 0, TAU); c.fill();

          if (mapId === 'orchard') {
            [[0.14, -0.05], [-0.18, 0.08], [0.02, 0.1], [0.2, 0.12]].forEach(function (f) {
              c.fillStyle = '#e37e6e';
              c.beginPath(); c.arc(tx + f[0] * cs, ty + f[1] * cs, cs * 0.055, 0, TAU); c.fill();
              c.fillStyle = 'rgba(255,255,255,0.5)';
              c.beginPath(); c.arc(tx + (f[0] - 0.016) * cs, ty + (f[1] - 0.016) * cs, cs * 0.018, 0, TAU); c.fill();
            });
          }
        });

        c.restore();
        c.restore();

        if (terrainTex) terrainTex.destroy(true);
        terrainTex = PIXI.Texture.from(cv);
        terrainSprite.texture = terrainTex;
        terrainSprite.width = view.w;
        terrainSprite.height = view.h;

        /* ---------- 2. 烘焙菜畦木篱笆（压在白菜上方一层，朝来路留口子） ---------- */
        var fc = c2d(Math.max(2, Math.round(view.w * res)), Math.max(2, Math.round(view.h * res)));
        var fg = fc.getContext('2d');
        fg.setTransform(res, 0, 0, res, 0, 0);
        var x0 = X(patch.c) + 3, y0 = Y(patch.r) + 3, x1 = X(patch.c + patch.w) - 3, y1 = Y(patch.r + patch.h) - 3;
        var ls = routes[0].segs[routes[0].segs.length - 1];
        var gapSide = ls.dx > 0 ? 'l' : ls.dx < 0 ? 'r' : ls.dy > 0 ? 't' : 'b';
        var vertical = gapSide === 'l' || gapSide === 'r';
        var mid = vertical ? Y(ls.b[1] + 0.5) : X(ls.b[0] + 0.5);
        var gap = cs * 0.42;

        function rail(side, ax, ay, bx, by) {
          [-0.065, 0.04].forEach(function (off) {
            var o = off * cs;
            fg.strokeStyle = P.fenceDark;
            fg.lineWidth = Math.max(2.5, cs * 0.068);
            fg.lineCap = 'round';
            fg.beginPath();
            if (side === 'l' || side === 'r') {
              if (side === gapSide) { fg.moveTo(ax, ay + o); fg.lineTo(ax, mid - gap + o); fg.moveTo(ax, mid + gap + o); fg.lineTo(bx, by + o); }
              else { fg.moveTo(ax, ay + o); fg.lineTo(bx, by + o); }
            } else {
              if (side === gapSide) { fg.moveTo(ax, ay + o); fg.lineTo(mid - gap, ay + o); fg.moveTo(mid + gap, ay + o); fg.lineTo(bx, by + o); }
              else { fg.moveTo(ax, ay + o); fg.lineTo(bx, by + o); }
            }
            fg.stroke();

            fg.strokeStyle = off < 0 ? P.fenceHi : P.fence;
            fg.lineWidth = Math.max(1.5, cs * 0.042);
            fg.stroke();
          });
        }
        rail('t', x0, y0, x1, y0);
        rail('b', x0, y1, x1, y1);
        rail('l', x0, y0, x0, y1);
        rail('r', x1, y0, x1, y1);

        var stepPx = cs * 0.5;
        function post(x, y) {
          fg.fillStyle = 'rgba(0,0,0,0.18)';
          fg.beginPath(); fg.ellipse(x + 1, y + cs * 0.09, cs * 0.06, cs * 0.03, 0, 0, TAU); fg.fill();
          fg.fillStyle = P.fence;
          fg.strokeStyle = P.fenceDark;
          fg.lineWidth = 1.2;
          MG.roundRect(fg, x - cs * 0.05, y - cs * 0.15, cs * 0.1, cs * 0.24, cs * 0.03);
          fg.fill(); fg.stroke();
          fg.fillStyle = P.fenceHi;
          MG.roundRect(fg, x - cs * 0.035, y - cs * 0.14, cs * 0.07, cs * 0.06, cs * 0.02);
          fg.fill();
        }
        for (var x = x0; x <= x1 + 1; x += stepPx) {
          if (!(gapSide === 't' && Math.abs(x - mid) < gap)) post(x, y0);
          if (!(gapSide === 'b' && Math.abs(x - mid) < gap)) post(x, y1);
        }
        for (var y = y0 + stepPx; y < y1 - 1; y += stepPx) {
          if (!(gapSide === 'l' && Math.abs(y - mid) < gap)) post(x0, y);
          if (!(gapSide === 'r' && Math.abs(y - mid) < gap)) post(x1, y);
        }

        if (fenceTex) fenceTex.destroy(true);
        fenceTex = PIXI.Texture.from(fc);
        fenceSprite.texture = fenceTex;
        fenceSprite.width = view.w;
        fenceSprite.height = view.h;
      }

      /* -------------------------------------------------- 工具栏 */
      var tools = {};
      var waveBtn, speedBtn, musicBtn, autoBtn, selBox, toolBox, upBtn, repBtn, sellBtn, selName;

      function buildBar() {
        bar.textContent = '';
        toolBox = MG.h('div', 'gd-tools');
        TOWER_KEYS.forEach(function (k, i) {
          var b = MG.h('button', 'gd-tool');
          b.type = 'button';
          var ic = MG.h('span', 'gd-ico');
          ic.innerHTML = MG.art.html(TOWERS[k].art);
          b.appendChild(ic);
          var tx = MG.h('span', 'gd-txt');
          tx.appendChild(MG.h('span', 'gd-name', MG.t('g.garden.t.' + k)));
          tx.appendChild(MG.h('span', 'gd-cost', '● ' + TOWERS[k].cost));
          b.appendChild(tx);
          b.appendChild(MG.h('kbd', 'gd-key', String(i + 1)));
          b.title = MG.t('g.garden.t.' + k) + ' · ' + MG.t('g.garden.d.' + k);
          b.setAttribute('aria-label', b.title);
          b.addEventListener('click', function () { b.blur(); arm(k); });
          tools[k] = b;
          toolBox.appendChild(b);
        });
        bar.appendChild(toolBox);

        selBox = MG.h('div', 'gd-tools gd-selbox');
        selBox.hidden = true;
        selName = MG.h('span', 'gd-selname');
        selBox.appendChild(selName);
        upBtn = MG.h('button', 'gd-tool gd-act');
        upBtn.type = 'button';
        upBtn.addEventListener('click', function () { upBtn.blur(); upgrade(); });
        sellBtn = MG.h('button', 'gd-tool gd-act');
        sellBtn.type = 'button';
        sellBtn.addEventListener('click', function () { sellBtn.blur(); sell(); });
        var closeBtn = MG.h('button', 'gd-tool gd-act gd-close', '×');
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', MG.t('g.garden.close'));
        closeBtn.addEventListener('click', function () { closeBtn.blur(); select(null); });
        repBtn = MG.h('button', 'gd-tool gd-act');
        repBtn.type = 'button';
        repBtn.addEventListener('click', function () { repBtn.blur(); repair(); });
        selBox.appendChild(upBtn);
        selBox.appendChild(repBtn);
        selBox.appendChild(sellBtn);
        selBox.appendChild(closeBtn);
        bar.appendChild(selBox);

        var acts = MG.h('div', 'gd-acts');
        musicBtn = MG.h('button', 'btn ghost gd-music');
        musicBtn.type = 'button';
        musicBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="16" r="2.5" fill="currentColor"/></svg>';
        musicBtn.title = MG.t('g.garden.music') + ' (M)';
        musicBtn.setAttribute('aria-label', MG.t('g.garden.music'));
        musicBtn.addEventListener('click', function () { musicBtn.blur(); toggleMusic(); });
        acts.appendChild(musicBtn);
        speedBtn = MG.h('button', 'btn ghost gd-speed', '×1');
        speedBtn.type = 'button';
        speedBtn.title = MG.t('g.garden.speed') + ' (F)';
        speedBtn.addEventListener('click', function () { speedBtn.blur(); toggleSpeed(); });
        autoBtn = MG.h('button', 'btn ghost gd-auto', MG.t('g.garden.auto'));
        autoBtn.type = 'button';
        autoBtn.title = MG.t('g.garden.autoTip') + ' (A)';
        autoBtn.addEventListener('click', function () { autoBtn.blur(); toggleAuto(); });
        acts.appendChild(autoBtn);
        acts.appendChild(speedBtn);
        waveBtn = MG.h('button', 'btn primary gd-wave', '');
        waveBtn.type = 'button';
        waveBtn.addEventListener('click', function () { waveBtn.blur(); nextWave(); });
        acts.appendChild(waveBtn);
        bar.appendChild(acts);
        paintBar();
      }

      function paintBar() {
        if (!waveBtn) return;
        TOWER_KEYS.forEach(function (k) {
          var b = tools[k];
          b.disabled = S.seeds < TOWERS[k].cost || S.over || S.phase !== 'play';
          b.classList.toggle('on', S.armed === k);
        });
        var t = S.sel;
        toolBox.hidden = !!t;
        selBox.hidden = !t;
        if (t) {
          var maxed = t.lv >= 3;
          selName.textContent = MG.t('g.garden.t.' + t.type) + ' · Lv' + t.lv + ' · ♥ ' + Math.ceil(t.hp) + '/' + maxHp(t);
          upBtn.innerHTML = '';
          var tx = MG.h('span', 'gd-txt');
          tx.appendChild(MG.h('span', 'gd-name', maxed ? MG.t('g.garden.maxed') : MG.t('g.garden.upgrade', { n: t.lv + 1 })));
          tx.appendChild(MG.h('span', 'gd-cost', maxed ? '★★★' : '● ' + upCost(t)));
          upBtn.disabled = maxed || S.seeds < upCost(t);
          upBtn.appendChild(tx);
          repBtn.innerHTML = '';
          var tx3 = MG.h('span', 'gd-txt');
          var full = t.hp >= maxHp(t);
          tx3.appendChild(MG.h('span', 'gd-name', MG.t('g.garden.repair')));
          tx3.appendChild(MG.h('span', 'gd-cost', full ? MG.t('g.garden.fullHp') : '● ' + REPAIR));
          repBtn.appendChild(tx3);
          repBtn.disabled = full || S.seeds < REPAIR;
          sellBtn.innerHTML = '';
          var tx2 = MG.h('span', 'gd-txt');
          tx2.appendChild(MG.h('span', 'gd-name', MG.t('g.garden.sell')));
          tx2.appendChild(MG.h('span', 'gd-cost', '+ ' + refund(t)));
          sellBtn.appendChild(tx2);
        }
        var done = mode !== 'endless' && S.wave >= WAVES;
        waveBtn.disabled = S.over || S.queue.length > 0 || done || S.phase !== 'play';
        var counting = pref.auto && autoReady() && !done;
        waveBtn.textContent = done ? MG.t('g.garden.last')
          : counting ? MG.t('g.garden.autoIn', { n: S.wave + 1, s: Math.max(1, Math.ceil(S.autoT)) })
          : MG.t(S.wave === 0 ? 'g.garden.go' : 'g.garden.next', { n: S.wave + 1 });
        autoBtn.classList.toggle('on', !!pref.auto);
        autoBtn.setAttribute('aria-pressed', pref.auto ? 'true' : 'false');
        speedBtn.textContent = '×' + S.speed;
        speedBtn.classList.toggle('on', S.speed > 1);
        musicBtn.classList.toggle('on', !!pref.music);
        musicBtn.setAttribute('aria-pressed', pref.music ? 'true' : 'false');
      }

      function hud() {
        var m = {};
        m[MG.t('g.garden.wave')] = mode === 'endless' ? S.wave + ' · ∞' : S.wave + ' / ' + WAVES;
        m[MG.t('g.garden.seeds')] = S.seeds;
        m[MG.t('g.garden.cabbages')] = S.cabbages + ' / ' + CABBAGES;
        host.meta(m);
        host.score(S.score);
      }

      function changed() { paintBar(); hud(); S.dirty = true; }

      /* -------------------------------------------------- 选地图缩略图 */
      function thumb(m) {
        var cv = document.createElement('canvas');
        var W = 160, H = 100, k = W / COLS0;
        var res = Math.min(w.devicePixelRatio || 1, 2);
        cv.width = W * res; cv.height = H * res;
        var c = cv.getContext('2d');
        c.scale(res, res);
        var P = palette();
        c.fillStyle = P.grass; c.fillRect(0, 0, W, H);
        c.fillStyle = P.grassA;
        c.beginPath(); c.ellipse(W * 0.3, H * 0.3, W * 0.28, H * 0.22, 0.3, 0, TAU); c.fill();
        if (m.creek !== undefined) {
          c.fillStyle = P.dirtEdge; c.fillRect(m.creek * k, 0, k, H);
          c.fillStyle = P.water; c.fillRect(m.creek * k + 1, 0, k - 2, H);
        }
        if (m.pond) {
          c.fillStyle = P.dirtEdge; c.beginPath(); c.ellipse(m.pond.x * k, m.pond.y * k, (m.pond.rx + 0.16) * k, (m.pond.ry + 0.16) * k, 0, 0, TAU); c.fill();
          c.fillStyle = P.water; c.beginPath(); c.ellipse(m.pond.x * k, m.pond.y * k, m.pond.rx * k, m.pond.ry * k, 0, 0, TAU); c.fill();
        }
        c.lineCap = 'round'; c.lineJoin = 'round';
        m.routes.forEach(function (r) {
          c.strokeStyle = P.dirtEdge; c.lineWidth = k * 0.92;
          c.beginPath();
          r.forEach(function (p, i) { var x = (p[0] + 0.5) * k, y = (p[1] + 0.5) * k; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
          c.stroke();
          c.strokeStyle = P.dirt; c.lineWidth = k * 0.72;
          c.stroke();
        });
        c.fillStyle = P.soil; c.strokeStyle = P.fence; c.lineWidth = 1.2;
        MG.roundRect(c, m.patch.c * k + 1, m.patch.r * k + 1, 2 * k - 2, 3 * k - 2, 3);
        c.fill(); c.stroke();
        c.fillStyle = '#b9da9c';
        for (var i = 0; i < 6; i++) { c.beginPath(); c.arc((m.patch.c + 0.5 + (i % 2)) * k, (m.patch.r + 0.5 + Math.floor(i / 2)) * k, k * 0.28, 0, TAU); c.fill(); }
        m.trees.forEach(function (p) {
          c.fillStyle = 'rgba(0,0,0,0.16)'; c.beginPath(); c.arc((p[0] + 0.55) * k, (p[1] + 0.62) * k, k * 0.4, 0, TAU); c.fill();
          c.fillStyle = P.tree; c.beginPath(); c.arc((p[0] + 0.5) * k, (p[1] + 0.5) * k, k * 0.42, 0, TAU); c.fill();
        });
        return cv;
      }

      function bestText(id) {
        var a = pref.best[id + ':classic'], b = pref.best[id + ':endless'];
        var bits = [];
        if (a) bits.push(MG.t('g.garden.bestClassic', { n: MG.fmtScore(a) }));
        if (b) bits.push(MG.t('g.garden.bestEndless', { n: b }));
        return bits.join(' · ') || MG.t('g.garden.fresh');
      }

      function showPick() {
        S.phase = 'pick';
        stage.classList.add('gd-picking');
        pickEl.textContent = '';
        var panel = MG.h('div', 'gd-pick-panel');
        panel.appendChild(MG.h('h3', null, MG.t('g.garden.pickTitle')));
        var maps = MG.h('div', 'gd-maps');
        MAPS.forEach(function (m) {
          var b = MG.h('button', 'gd-map' + (m.id === mapId ? ' on' : ''));
          b.type = 'button';
          b.appendChild(thumb(m));
          var tx = MG.h('span', 'gd-map-txt');
          tx.appendChild(MG.h('b', null, MG.t('g.garden.map.' + m.id)));
          tx.appendChild(MG.h('span', null, MG.t('g.garden.mapd.' + m.id)));
          var lvl = MG.h('i', 'gd-stars', '★★★'.slice(0, m.diff) + '☆☆☆'.slice(m.diff));
          lvl.title = MG.t('g.garden.diff');
          tx.firstChild.appendChild(lvl);
          tx.appendChild(MG.h('em', null, bestText(m.id)));
          b.appendChild(tx);
          b.title = MG.t('g.garden.mapd.' + m.id);
          b.addEventListener('click', function () {
            mapId = m.id;
            maps.querySelectorAll('.gd-map').forEach(function (x) { x.classList.remove('on'); });
            b.classList.add('on');
            descEl.textContent = MG.t('g.garden.mapd.' + m.id);
            geometry(true); layout(); renderNow();
            MG.audio.play('click');
          });
          maps.appendChild(b);
        });
        panel.appendChild(maps);
        var descEl = MG.h('p', 'gd-mapdesc', MG.t('g.garden.mapd.' + mapId));
        panel.appendChild(descEl);
        var modes = MG.h('div', 'gd-modes');
        ['classic', 'endless'].forEach(function (md) {
          var b = MG.h('button', 'gd-mode' + (md === mode ? ' on' : ''));
          b.type = 'button';
          b.appendChild(MG.h('b', null, MG.t('g.garden.mode.' + md)));
          b.appendChild(MG.h('span', null, MG.t('g.garden.moded.' + md)));
          b.addEventListener('click', function () {
            mode = md;
            modes.querySelectorAll('.gd-mode').forEach(function (x) { x.classList.remove('on'); });
            b.classList.add('on');
            MG.audio.play('click');
          });
          modes.appendChild(b);
        });
        panel.appendChild(modes);
        var go = MG.h('button', 'btn primary gd-go', MG.t('g.garden.begin'));
        go.type = 'button';
        go.addEventListener('click', function () { go.blur(); beginPlay(); });
        panel.appendChild(go);
        pickEl.appendChild(panel);
        pickEl.hidden = false;
        var onMap = maps.querySelector('.gd-map.on');
        if (onMap) maps.scrollTop = Math.max(0, onMap.offsetTop - maps.offsetTop - 6);
        geometry(true);
        layout();
        changed();
        renderNow();
      }

      function beginPlay() {
        if (S.phase !== 'pick') return;
        pref.map = mapId;
        pref.mode = mode;
        savePref(pref);
        pickEl.hidden = true;
        stage.classList.remove('gd-picking');
        S.phase = 'play';
        if (pref.music) music.start();
        changed();
      }

      /* -------------------------------------------------- 操作 */
      function arm(k) {
        if (S.over || S.phase !== 'play') return;
        if (S.seeds < TOWERS[k].cost) { MG.toast(MG.t('g.garden.poor')); return; }
        S.sel = null;
        S.armed = S.armed === k ? null : k;
        if (S.armed) MG.audio.play('click');
        changed();
      }

      function select(t) {
        S.sel = t;
        S.armed = null;
        changed();
      }

      function place(c, r) {
        var k = S.armed;
        if (!buildable(c, r)) { MG.toast(MG.t('g.garden.noSpot')); return; }
        var cost = TOWERS[k].cost;
        if (S.seeds < cost) { MG.toast(MG.t('g.garden.poor')); return; }
        S.seeds -= cost;
        S.towers.push({ type: k, c: c, r: r, x: c + 0.5, y: r + 0.5, lv: 1, cd: 0.3, spent: cost, sway: 0, pop: 0.0001, kick: 0, gift: TOWERS[k].every || 0, ph: (c * 7 + r * 3) % 6, hp: TOWERS[k].hp, hurt: 0 });
        burst(c + 0.5, r + 0.85, 'dust', 8);
        sfx('place');
        if (S.seeds < cost) S.armed = null;
        changed();
      }

      function upgrade() {
        var t = S.sel;
        if (!t || t.lv >= 3) return;
        var cost = upCost(t);
        if (S.seeds < cost) { MG.toast(MG.t('g.garden.poor')); return; }
        S.seeds -= cost;
        t.spent += cost;
        t.lv++;
        t.hp = maxHp(t);
        t.pop = 0.0001;
        burst(t.x, t.y, 'leaf', 10);
        burst(t.x, t.y - 0.3, 'star', 8);
        MG.audio.play('perfect');
        changed();
      }

      function repair() {
        var t = S.sel;
        if (!t || t.hp >= maxHp(t)) return;
        if (S.seeds < REPAIR) { MG.toast(MG.t('g.garden.poor')); return; }
        S.seeds -= REPAIR;
        t.hp = maxHp(t);
        t.pop = 0.0001;
        burst(t.x, t.y - 0.3, 'leaf', 6);
        sfx('revive');
        changed();
      }

      function hitTower(t, dmg) {
        if (S.towers.indexOf(t) < 0) return;
        t.hp -= dmg;
        t.hurt = 0.22;
        burst(t.x, t.y - 0.3, 'star', 3, '#e8a7a0');
        floatText(t.x, t.y - 0.75, '-' + dmg, '#d9796c');
        sfx('chomp');
        if (t.hp <= 0) {
          S.towers.splice(S.towers.indexOf(t), 1);
          S.shots = S.shots.filter(function (b) { return b.home !== t; });
          if (S.sel === t) S.sel = null;
          burst(t.x, t.y, 'dust', 12);
          burst(t.x, t.y - 0.3, 'leaf', 8, '#c9a27c');
          burst(t.x, t.y - 0.3, 'puff', 6);
          floatText(t.x, t.y - 1, MG.t('g.garden.broken'), '#c47a5a', true);
          sfx('ko');
        }
        changed();
      }

      function pickTarget(p, range) {
        var list = nearTowers(p, range);
        if (!list.length) return null;
        list.sort(function (a, b) {
          return (dist2(p, a) - (TOWERS[a.type].taunt ? 100 : 0)) - (dist2(p, b) - (TOWERS[b.type].taunt ? 100 : 0));
        });
        return list[0];
      }
      function nearTowers(p, range) {
        return S.towers.filter(function (t) { return dist2(p, t) <= range * range; });
      }

      function sell() {
        var t = S.sel;
        if (!t) return;
        S.seeds += refund(t);
        S.towers.splice(S.towers.indexOf(t), 1);
        S.shots = S.shots.filter(function (b) { return b.home !== t; });
        burst(t.x, t.y + 0.3, 'dust', 8);
        S.sel = null;
        MG.audio.play('click');
        changed();
      }

      function toggleSpeed() {
        if (S.phase !== 'play') return;
        S.speed = S.speed === 1 ? 2 : 1;
        changed();
      }

      function autoReady() {
        return S.phase === 'play' && !S.over && !S.queue.length && !S.pests.length && (S.wave > 0 || S.towers.length > 0) &&
          !(mode !== 'endless' && S.wave >= WAVES);
      }
      function toggleAuto() {
        pref.auto = !pref.auto;
        savePref(pref);
        S.autoT = AUTO_DELAY;
        MG.toast(MG.t(pref.auto ? 'g.garden.autoOn' : 'g.garden.autoOff'));
        paintBar();
      }

      function toggleMusic() {
        pref.music = !pref.music;
        savePref(pref);
        if (pref.music && S.running && S.phase === 'play') {
          if (!MG.audio.isOn()) MG.toast(MG.t('g.garden.muted'));
          music.start();
        } else music.stop();
        paintBar();
      }

      function nextWave() {
        if (S.over || S.phase !== 'play' || S.queue.length) return;
        if (mode !== 'endless' && S.wave >= WAVES) return;
        if (S.pests.some(function (p) { return !p.flee; })) {
          S.seeds += 5;
          floatText(COLS / 2, 1.2, MG.t('g.garden.early'), '#a4925a');
        }
        S.wave++;
        S.queue = waveList(S.wave, mode === 'endless');
        S.spawnT = 0;
        var n = S.wave - 1;
        S.hpMul = 1 + 0.15 * n + 0.03 * n * n;
        var news = null;
        for (var k in INTRO) if (INTRO[k] === S.wave && k !== 'crow') news = k;
        var boss = !!bossFor(S.wave, mode === 'endless');
        S.banner = {
          t: 0,
          title: MG.t('g.garden.waveN', { n: S.wave }),
          sub: news ? MG.t('g.garden.newcomer', { name: MG.t('g.garden.p.' + news), d: MG.t('g.garden.pd.' + news) }) : boss ? MG.t('g.garden.bossComing') : ''
        };
        sfx(boss ? 'caw' : 'wave');
        changed();
      }

      /* -------------------------------------------------- 特效 */
      function burst(x, y, kind, n, color) {
        if (S.parts.length > 280) return;
        for (var i = 0; i < n; i++) {
          var a = MG.rand(0, TAU), sp = MG.rand(0.6, 2.2);
          var p = { x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8, life: 0, max: MG.rand(0.35, 0.7), size: MG.rand(0.045, 0.085), kind: kind, color: color, rot: MG.rand(0, 6), vr: MG.rand(-8, 8) };
          if (kind === 'puff') { p.vx *= 0.4; p.vy = MG.rand(-0.9, -0.3); p.size = MG.rand(0.09, 0.15); p.max = MG.rand(0.5, 0.8); }
          if (kind === 'drop') { p.vy -= 1.2; p.size = MG.rand(0.035, 0.055); }
          if (kind === 'dust') { p.vy = MG.rand(-0.6, -0.1); p.size = MG.rand(0.055, 0.105); }
          if (kind === 'plus') { p.vx = MG.rand(-0.2, 0.2); p.vy = -0.9; p.size = 0.08; p.max = 0.7; }
          S.parts.push(p);
        }
      }
      function floatText(x, y, text, color, big) { S.texts.push({ x: x, y: y, t: 0, text: text, color: color, big: !!big }); }
      function coin(x, y) { if (S.coins.length < 32) S.coins.push({ x: x, y: y, t: 0 }); }

      /* -------------------------------------------------- 模拟 */
      function spawn(k) {
        var route = routes[S.spawnN % routes.length];
        S.spawnN++;
        var p = spawnAt(k, route, -0.4);
        var d = PESTS[k];
        if (d.boss) {
          p.ab = 3;
          S.banner = { t: 0, title: MG.t('g.garden.boss', { name: MG.t('g.garden.p.' + k) }), sub: MG.t('g.garden.bd.' + k), boss: true };
          sfx(k === 'crow' ? 'caw' : 'thud');
        }
      }
      function spawnAt(k, route, d0) {
        var d = PESTS[k];
        var n = Math.max(0, S.wave - 1);
        var hp = Math.round(d.hp * (d.boss ? 1 + 0.12 * n + 0.02 * n * n : S.hpMul));
        var p = { k: k, route: route, d: d0, hp: hp, max: hp, speed: d.speed * MG.rand(0.95, 1.05), slow: 0, hit: 0, flee: 0, x: -5, y: -5, dx: 1, dy: 0, bob: MG.rand(0, 6), dig: d.dig ? MG.rand(1, 3) : 0, under: false, atk: 1, ab: 0, charge: 0, lunge: 0, lx: 0, ly: 0, hitSet: null };
        if (d0 > 0) { var pos = posAt(route, d0); p.x = pos.x; p.y = pos.y; }
        S.pests.push(p);
        return p;
      }
      function lunge(p, t) {
        var dx = t.x - p.x, dy = t.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        p.lunge = 0.28; p.lx = dx / d; p.ly = dy / d;
      }

      function targetable(p) { return !p.flee && p.d >= 0 && !p.under; }

      function hurt(p, dmg, kb, from) {
        if (!targetable(p)) return;
        var meta = PESTS[p.k];
        if (p.curl > 0) { burst(p.x, p.y - 0.2, 'star', 1, '#c9d3e6'); return; }
        p.calm = 0;
        var real = from === 'frog' ? dmg : Math.max(1, dmg - (meta.armor || 0));
        p.hp -= real;
        p.hit = 0.16;
        if (kb) p.d = Math.max(-0.3, p.d - kb * (meta.boss ? 0.25 : 1));
        if (meta.armor && from !== 'frog') burst(p.x, p.y - 0.3, 'star', 2, '#c9d3e6');
        if (real >= 5) floatText(p.x, p.y - meta.size * 0.9, '-' + real, MG.theme.dark ? '#f2c3a7' : '#c47a5a');
        if (p.hp <= 0) { shoo(p); return; }
        if (meta.curl && !p.curled && p.hp < p.max * 0.5) {
          p.curled = true;
          p.curl = meta.curl;
          burst(p.x, p.y, 'dust', 4);
          sfx('dig');
        }
      }

      function shoo(p) {
        if (p.flee) return;
        p.flee = 0.0001;
        var meta = PESTS[p.k];
        var gain = meta.seeds;
        S.seeds += gain;
        S.score += gain * 10;
        S.shooed++;
        burst(p.x, p.y - 0.2, 'puff', meta.boss ? 12 : 6);
        burst(p.x, p.y - 0.2, 'leaf', meta.boss ? 8 : 3);
        floatText(p.x, p.y - 0.5, '+' + gain, MG.theme.dark ? '#d6e6c4' : '#5f8a52', meta.boss);
        for (var i = 0; i < Math.min(4, Math.ceil(gain / 3)); i++) coin(p.x + MG.rand(-0.2, 0.2), p.y - 0.2);
        if (meta.split) {
          for (var k = 0; k < meta.split; k++) spawnAt('aphid', p.route, Math.max(0, p.d - 0.15 * k));
          burst(p.x, p.y, 'leaf', 6, '#d9a07f');
        }
        sfx('shoo');
        changed();
      }

      function dist2(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }

      function step(dt) {
        S.t += dt;
        var i, j, p, t;

        if (S.queue.length) {
          S.spawnT -= dt;
          if (S.spawnT <= 0) {
            var nx = S.queue.shift();
            spawn(nx.k);
            S.spawnT = nx.gap;
            if (!S.queue.length) paintBar();
          }
        }

        /* 稻草人减速 */
        for (i = 0; i < S.pests.length; i++) S.pests[i].slow = 0;
        for (j = 0; j < S.towers.length; j++) {
          t = S.towers[j];
          if (t.type !== 'scarecrow') continue;
          var R = TOWERS.scarecrow.range[t.lv - 1];
          var near = false;
          for (i = 0; i < S.pests.length; i++) {
            p = S.pests[i];
            if (p.flee || p.under || p.k === 'moth' || dist2(p, t) > R * R) continue;
            p.slow = Math.max(p.slow, Math.min(0.8, TOWERS.scarecrow.slow[t.lv - 1] * (p.k === 'crow' ? 1.4 : 1)));
            near = true;
          }
          t.sway = near ? t.sway + dt * 4 : t.sway * 0.9;
        }

        /* 虫子前进 */
        for (i = S.pests.length - 1; i >= 0; i--) {
          p = S.pests[i];
          if (p.flee) {
            p.flee += dt;
            if (p.flee > 0.9) S.pests.splice(i, 1);
            continue;
          }
          var meta = PESTS[p.k];
          if (meta.dig && p.d > 0.5) {
            p.dig -= dt;
            if (p.dig <= 0) {
              p.under = !p.under;
              p.dig = p.under ? 1.6 : MG.rand(2.6, 3.6);
              burst(p.x, p.y + 0.2, 'dust', meta.boss ? 14 : 6);
              sfx(meta.boss && !p.under ? 'thud' : 'dig');
              if (!p.under && meta.quake) {
                nearTowers(p, meta.quake.range).forEach(function (tw) { hitTower(tw, meta.quake.dmg); });
                if (meta.boss) S.rings.push({ x: p.x, y: p.y, r: meta.quake.range, t: 0, dirt: true });
              }
            }
          }
          if (meta.atk && !p.under) {
            p.atk -= dt;
            if (p.atk <= 0) {
              var nt = pickTarget(p, meta.atk.range);
              if (nt) {
                hitTower(nt, meta.atk.dmg);
                lunge(p, nt);
                p.atk = meta.atk.cd;
              } else p.atk = 0.3;
            }
          }
          if (p.lunge) p.lunge = Math.max(0, p.lunge - dt);
          if (meta.regen) {
            p.calm = (p.calm || 0) + dt;
            if (p.calm > 1.5 && p.hp < p.max) {
              p.hp = Math.min(p.max, p.hp + p.max * meta.regen * dt);
              if (Math.random() < dt * 3) burst(p.x, p.y - 0.5, 'plus', 1, '#9fd39a');
            }
            if (Math.random() < dt * 4) S.parts.push({ x: p.x - p.dx * 0.3, y: p.y + 0.2, vx: 0, vy: 0, life: 0, max: 1.2, size: 0.05, kind: 'slime', rot: 0, vr: 0 });
          }
          var rollMul = 1;
          if (p.curl > 0) { p.curl -= dt; rollMul = 2.2; }
          if (meta.heal && p.d > 0.3) {
            p.ab -= dt;
            if (p.ab <= 0) {
              p.ab = meta.heal.every;
              var healed = 0;
              S.pests.forEach(function (o) {
                if (o.flee || o === p || dist2(o, p) > meta.heal.range * meta.heal.range || o.hp >= o.max) return;
                o.hp = Math.min(o.max, o.hp + Math.min(30, Math.ceil(o.max * meta.heal.pct)));
                burst(o.x, o.y - 0.5, 'plus', 2, '#f3e27a');
                healed++;
              });
              if (healed) S.rings.push({ x: p.x, y: p.y - 0.4, r: meta.heal.range, t: 0, glow: true });
            }
          }
          if (meta.shoot && !p.under && p.d > 0.3) {
            p.sh = (p.sh === undefined ? MG.rand(0.5, 1.5) : p.sh) - dt;
            if (p.sh <= 0) {
              var tg = pickTarget(p, meta.shoot.range);
              if (tg) {
                var sy0 = p.y - meta.size * 0.5 - (meta.fly ? 0.38 : 0);
                S.eshots.push({ kind: meta.shoot.kind, x: p.x, y: sy0, x0: p.x, y0: sy0, tx: tg.x, ty: tg.y - 0.3, target: tg, dmg: meta.shoot.dmg, speed: meta.shoot.speed, area: meta.shoot.area || 0, t: 0 });
                p.sh = meta.shoot.cd;
                p.lunge = 0.2; p.lx = (tg.x - p.x) * 0.3; p.ly = (tg.y - p.y) * 0.3;
                sfx('spit');
              } else p.sh = 0.4;
            }
          }
          var mul = 1;
          if (meta.charge) {
            if (p.charge) {
              p.charge -= dt;
              mul = meta.charge.mul;
              nearTowers(p, meta.charge.range).forEach(function (tw) {
                if (p.hitSet.indexOf(tw) >= 0) return;
                p.hitSet.push(tw);
                hitTower(tw, meta.charge.dmg);
              });
              if (Math.random() < 0.5) burst(p.x - p.dx * 0.4, p.y + 0.2, 'dust', 1);
              if (p.charge <= 0) { p.charge = 0; p.ab = meta.charge.every; }
            } else if (p.d > 0.5) {
              p.ab -= dt;
              if (p.ab <= 0) { p.charge = meta.charge.time; p.hitSet = []; sfx('thud'); burst(p.x, p.y + 0.2, 'dust', 8); }
            }
          }
          if (meta.swarm && p.d > 0.5) {
            p.ab -= dt;
            if (p.ab <= 0) {
              p.ab = meta.swarm.every;
              for (var sw = 0; sw < meta.swarm.n; sw++) spawnAt('aphid', p.route, Math.max(0, p.d - 0.25 - sw * 0.3));
              burst(p.x, p.y - 0.4, 'leaf', 8, '#b8d270');
              sfx('buzz');
            }
          }
          p.d += p.speed * (1 - (p.curl > 0 ? 0 : p.slow)) * (p.under ? 1.15 : 1) * mul * rollMul * dt;
          p.hit = Math.max(0, p.hit - dt);
          var pos = posAt(p.route, p.d);
          p.x = pos.x; p.y = pos.y;
          if (pos.dx) p.dx = pos.dx;
          if (p.d >= p.route.L) {
            S.pests.splice(i, 1);
            var bite = meta.bite || 1;
            for (var b = 0; b < bite && S.cabbages > 0; b++) {
              S.cabbages--;
              var sp = cabbageSpots[S.cabbages];
              S.bitten.push({ i: S.cabbages, t: 0 });
              burst(sp.x, sp.y - 0.2, 'leaf', 8, '#b9da9c');
            }
            sfx('nibble');
            MG.toast(MG.t('g.garden.nibble', { n: S.cabbages }));
            changed();
            if (S.cabbages <= 0) { end(false); return; }
          }
        }

        /* 帮手 */
        for (j = 0; j < S.towers.length; j++) {
          t = S.towers[j];
          if (t.pop) { t.pop += dt; if (t.pop > 0.35) t.pop = 0; }
          if (t.kick) t.kick = Math.max(0, t.kick - dt);
          if (t.hurt) t.hurt = Math.max(0, t.hurt - dt);
          var st = TOWERS[t.type];
          if (t.type === 'scarecrow') continue;
          if (t.type === 'sunflower') {
            if (S.queue.length || S.pests.length) {
              t.gift -= dt;
              if (t.gift <= 0) {
                t.gift = st.every;
                var g = st.gift[t.lv - 1];
                S.seeds += g;
                t.kick = 0.25;
                floatText(t.x, t.y - 0.8, '+' + g, '#c9a23a');
                coin(t.x, t.y - 0.5);
                sfx('seed');
                changed();
              }
            }
            continue;
          }
          var range = st.range[t.lv - 1];
          if (t.type === 'mint') {
            var hv = st.heal[t.lv - 1] * dt;
            S.towers.forEach(function (o) {
              if (o === t || dist2(o, t) > range * range) return;
              var mh2 = maxHp(o);
              if (o.hp >= mh2) return;
              o.hp = Math.min(mh2, o.hp + hv);
              if (Math.random() < dt * 2.5) burst(o.x, o.y - 0.4, 'plus', 1, '#7fc29a');
            });
            continue;
          }
          t.cd -= dt;
          if (t.cd > 0) continue;
          var best = null, q;
          if (t.type === 'ladybug' || t.type === 'hive' || t.type === 'sparrow') {
            for (q = 0; q < S.pests.length; q++) {
              p = S.pests[q];
              if (!targetable(p) || dist2(p, t) > range * range) continue;
              if (st.air && !PESTS[p.k].fly) continue;
              if (!best || p.d > best.d) best = p;
            }
            if (best) {
              if (t.type === 'ladybug' || t.type === 'sparrow') S.shots.push({ kind: t.type === 'sparrow' ? 'bird' : 'bug', x: t.x, y: t.y - 0.4, home: t, target: best, dmg: st.dmg[t.lv - 1], back: false, a: 0 });
              else { S.shots.push({ kind: 'bee', x: t.x, y: t.y - 0.4, home: t, target: best, dmg: st.dmg[t.lv - 1], left: st.chain[t.lv - 1], hit: [], a: 0, fade: 0 }); sfx('buzz'); }
              t.cd = st.cd[t.lv - 1];
              t.kick = 0.18;
            }
          } else if (t.type === 'frog') {
            for (q = 0; q < S.pests.length; q++) {
              p = S.pests[q];
              if (!targetable(p) || dist2(p, t) > range * range) continue;
              if (!best || p.hp > best.hp) best = p;
            }
            if (best) {
              S.shots.push({ kind: 'tongue', home: t, target: best, dmg: st.dmg[t.lv - 1], t: 0, done: false, tx: best.x, ty: best.y });
              t.cd = st.cd[t.lv - 1];
              t.kick = 0.22;
              sfx('ribbit');
            }
          } else if (t.type === 'hedgehog') {
            var poked = false;
            for (q = 0; q < S.pests.length; q++) {
              p = S.pests[q];
              if (!targetable(p) || PESTS[p.k].fly || dist2(p, t) > range * range) continue;
              poked = true;
              hurt(p, st.dmg[t.lv - 1], st.kb, 'hedgehog');
            }
            if (poked) {
              S.rings.push({ x: t.x, y: t.y, r: range, t: 0, spike: true });
              burst(t.x, t.y - 0.3, 'star', 5, '#a8876c');
              t.cd = st.cd[t.lv - 1];
              t.kick = 0.22;
              sfx('pop');
            }
          } else if (t.type === 'can') {
            var any = false;
            for (q = 0; q < S.pests.length; q++) {
              p = S.pests[q];
              if (!targetable(p) || PESTS[p.k].fly || dist2(p, t) > range * range) continue;
              any = true;
              hurt(p, st.dmg[t.lv - 1], st.kb, 'can');
              burst(p.x, p.y - 0.2, 'drop', 3, '#8fbfe0');
            }
            if (any) {
              S.rings.push({ x: t.x, y: t.y, r: range, t: 0 });
              burst(t.x + 0.3, t.y - 0.4, 'drop', 6, '#8fbfe0');
              t.cd = st.cd[t.lv - 1];
              t.kick = 0.22;
              sfx('splash');
            }
          }
        }

        /* 帮手飞行物 */
        for (i = S.shots.length - 1; i >= 0; i--) {
          var s = S.shots[i];
          if (s.kind === 'tongue') {
            s.t += dt;
            if (!s.target.flee) { s.tx = s.target.x; s.ty = s.target.y - PESTS[s.target.k].size * 0.4 - (PESTS[s.target.k].fly ? 0.38 : 0); }
            if (!s.done && s.t >= 0.11) {
              s.done = true;
              hurt(s.target, s.dmg, TOWERS.frog.kb, 'frog');
              burst(s.tx, s.ty, 'star', 6, '#f0cf7a');
              sfx('pop');
            }
            if (s.t > 0.24) S.shots.splice(i, 1);
            continue;
          }
          if (s.kind === 'bee') {
            if (s.fade) {
              s.fade += dt;
              s.y -= dt * 1.2;
              if (s.fade > 0.5) S.shots.splice(i, 1);
              continue;
            }
            if (!targetable(s.target)) {
              s.target = nextBeeTarget(s, s);
              if (!s.target) { s.fade = 0.001; continue; }
            }
            var gx = s.target.x, gy = s.target.y - 0.35;
            var ddx = gx - s.x, ddy = gy - s.y, dd = Math.sqrt(ddx * ddx + ddy * ddy);
            var v = 6.5 * dt;
            s.a = Math.atan2(ddy, ddx);
            if (dd <= v + 0.15) {
              var was = s.target;
              hurt(was, s.dmg, 0.02, 'hive');
              burst(gx, gy, 'star', 3, '#f0cf7a');
              sfx('pop');
              s.hit.push(was);
              s.left--;
              s.target = s.left > 0 ? nextBeeTarget(s, was) : null;
              if (!s.target) s.fade = 0.001;
            } else {
              s.x += ddx / dd * v + Math.cos(S.t * 20 + i) * 0.02;
              s.y += ddy / dd * v + Math.sin(S.t * 23 + i) * 0.02;
            }
            continue;
          }
          if (!s.back && !targetable(s.target)) s.back = true;
          var goal = s.back ? { x: s.home.x, y: s.home.y - 0.4 } : { x: s.target.x, y: s.target.y - 0.35 };
          var dx = goal.x - s.x, dy = goal.y - s.y;
          var d2 = Math.sqrt(dx * dx + dy * dy);
          var vv = (s.kind === 'bird' ? 9 : 7.5) * dt;
          s.a = Math.atan2(dy, dx);
          if (d2 <= vv + 0.15) {
            if (s.back) { S.shots.splice(i, 1); continue; }
            hurt(s.target, s.dmg, s.kind === 'bird' ? 0.03 : TOWERS.ladybug.kb, s.kind === 'bird' ? 'sparrow' : 'ladybug');
            burst(goal.x, goal.y, s.kind === 'bird' ? 'leaf' : 'star', 4, s.kind === 'bird' ? '#b88a5e' : '#f0cf7a');
            sfx('pop');
            s.back = true;
          } else {
            s.x += dx / d2 * vv;
            s.y += dy / d2 * vv;
          }
        }

        /* 虫子远程飞行物 */
        for (i = S.eshots.length - 1; i >= 0; i--) {
          var e = S.eshots[i];
          if (e.kind === 'gas') {
            var dist = Math.sqrt((e.tx - e.x0) * (e.tx - e.x0) + (e.ty - e.y0) * (e.ty - e.y0)) || 1;
            e.t += dt * e.speed / dist;
            var u = Math.min(1, e.t);
            e.x = e.x0 + (e.tx - e.x0) * u;
            e.y = e.y0 + (e.ty - e.y0) * u - Math.sin(u * Math.PI) * 0.9;
            if (u >= 1) {
              S.towers.filter(function (tw) { return dist2(tw, { x: e.tx, y: e.ty + 0.3 }) <= e.area * e.area; }).forEach(function (tw) { hitTower(tw, e.dmg); });
              S.rings.push({ x: e.tx, y: e.ty + 0.2, r: e.area, t: 0, gas: true });
              burst(e.tx, e.ty, 'puff', 6, '#c5d79a');
              S.eshots.splice(i, 1);
            }
            continue;
          }
          if (S.towers.indexOf(e.target) >= 0) { e.tx = e.target.x; e.ty = e.target.y - 0.3; }
          var ex = e.tx - e.x, ey = e.ty - e.y, ed = Math.sqrt(ex * ex + ey * ey);
          var ev = e.speed * dt;
          e.a = Math.atan2(ey, ex);
          if (ed <= ev + 0.1) {
            if (S.towers.indexOf(e.target) >= 0) hitTower(e.target, e.dmg);
            burst(e.tx, e.ty, e.kind === 'silk' ? 'puff' : 'star', 3, e.kind === 'silk' ? '#f4f1ea' : '#e8a7a0');
            S.eshots.splice(i, 1);
          } else { e.x += ex / ed * ev; e.y += ey / ed * ev; }
        }

        stepFx(dt);

        /* 一波清空 */
        if (S.wave && !S.queue.length && !S.pests.length && !S.waveDone) {
          S.waveDone = true;
          if (mode !== 'endless' && S.wave >= WAVES) { end(true); return; }
          var bonus = 6 + S.wave;
          S.towers.forEach(function (tw) { tw.hp = maxHp(tw); });
          S.towers.forEach(function (tw) {
            if (tw.type !== 'sunflower') return;
            var g2 = TOWERS.sunflower.bonus[tw.lv - 1];
            bonus += g2;
            tw.kick = 0.25;
            floatText(tw.x, tw.y - 0.8, '+' + g2, '#c9a23a');
          });
          S.seeds += bonus;
          S.score += S.wave * 40;
          MG.toast(MG.t('g.garden.cleared', { n: S.wave, seeds: bonus }));
          MG.audio.play('good');
          changed();
        }
        if (S.queue.length || S.pests.length) S.waveDone = false;

        if (pref.auto && autoReady()) {
          S.autoT -= dt;
          if (S.autoT <= 0) { S.autoT = AUTO_DELAY; nextWave(); }
          else if (Math.ceil(S.autoT) !== S.autoShown) { S.autoShown = Math.ceil(S.autoT); paintBar(); }
        } else S.autoT = AUTO_DELAY;
      }

      function nextBeeTarget(s, from) {
        var best = null, bd = 1.7 * 1.7;
        for (var i = 0; i < S.pests.length; i++) {
          var p = S.pests[i];
          if (!targetable(p) || s.hit.indexOf(p) >= 0) continue;
          var d = dist2(p, from);
          if (d < bd) { bd = d; best = p; }
        }
        return best;
      }

      function stepFx(dt) {
        var i;
        for (i = S.rings.length - 1; i >= 0; i--) { S.rings[i].t += dt; if (S.rings[i].t > 0.7) S.rings.splice(i, 1); }
        for (i = S.parts.length - 1; i >= 0; i--) {
          var p = S.parts[i];
          p.life += dt;
          if (p.life > p.max) { S.parts.splice(i, 1); continue; }
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.kind === 'drop' || p.kind === 'leaf' || p.kind === 'star') p.vy += 4 * dt;
          p.vx *= 0.96; p.rot += p.vr * dt;
        }
        for (i = S.texts.length - 1; i >= 0; i--) { S.texts[i].t += dt; if (S.texts[i].t > 1) S.texts.splice(i, 1); }
        for (i = S.coins.length - 1; i >= 0; i--) {
          S.coins[i].t += dt * 1.6;
          if (S.coins[i].t >= 1) { S.coins.splice(i, 1); sfx('seed'); }
        }
        for (i = S.bitten.length - 1; i >= 0; i--) { S.bitten[i].t += dt; if (S.bitten[i].t > 0.6) S.bitten.splice(i, 1); }
        if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.6) S.banner = null; }
      }

      function stepAmbient(dt) {
        S.flies.forEach(function (f) {
          if (!f.tx || Math.abs(f.x - f.tx) + Math.abs(f.y - f.ty) < 0.3) { f.tx = 0.5 + Math.random() * (COLS - 1); f.ty = 0.5 + Math.random() * (ROWS - 1); }
          var dx = f.tx - f.x, dy = f.ty - f.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          f.x += dx / d * 0.7 * dt + Math.sin(S.t * 3 + f.ph) * 0.01;
          f.y += dy / d * 0.7 * dt + Math.cos(S.t * 4 + f.ph) * 0.012;
          f.dir = dx < 0 ? -1 : 1;
        });
        S.clouds.forEach(function (c) {
          c.x += c.v * dt;
          if (c.x - c.r > COLS + 1) c.x = -c.r - 1;
        });
      }

      function end(won) {
        if (S.over) return;
        S.over = true;
        S.running = false;
        app.ticker.stop();
        music.stop();
        S.armed = null; S.sel = null;
        var endless = mode === 'endless';
        if (won) S.score += S.cabbages * 150 + 500;
        if (endless) S.score += Math.max(0, S.wave - 1) * 100;
        var keyC = mapId + ':' + mode;
        if (endless) { if (S.wave > (pref.best[keyC] || 0)) pref.best[keyC] = S.wave; }
        else if (won && S.score > (pref.best[keyC] || 0)) pref.best[keyC] = S.score;
        savePref(pref);
        changed();
        renderNow();
        MG.audio.play(won || endless ? 'win' : 'over');
        var mapName = MG.t('g.garden.map.' + mapId);
        host.finish({
          score: S.score,
          note: endless ? MG.t('g.garden.endlessNote', { map: mapName, wave: S.wave, n: S.shooed })
            : won ? MG.t('g.garden.win', { map: mapName, left: S.cabbages, n: S.shooed })
            : MG.t('g.garden.lose', { map: mapName, wave: S.wave, n: S.shooed }),
          meta: endless ? { endless: true, wave: S.wave, shooed: S.shooed, map: mapId }
            : { won: won, wave: S.wave, cabbages: S.cabbages, shooed: S.shooed, map: mapId }
        });
      }

      /* ================================================================ Pixi 对象池与场景同步 */
      var cabbagePool = [];
      for (var ci = 0; ci < CABBAGES; ci++) {
        var cNode = new PIXI.Container();
        var cSh = new PIXI.Sprite(tex.shadow);
        cSh.anchor.set(0.5);
        var cHole = new PIXI.Sprite(tex.puff);
        cHole.anchor.set(0.5);
        cHole.visible = false;
        var cSp = new PIXI.Sprite(tex.art.cabbage || PIXI.Texture.EMPTY);
        cSp.anchor.set(0.5, 1);
        cNode.addChild(cSh, cHole, cSp);
        cabbageLayer.addChild(cNode);
        cabbagePool.push({ c: cNode, sh: cSh, hole: cHole, sp: cSp });
      }

      function makeBeeUnit() {
        var ct = new PIXI.Container();
        var wL = new PIXI.Sprite(tex.wing); wL.anchor.set(0.5);
        var bd = new PIXI.Sprite(tex.beeBody); bd.anchor.set(0.5);
        ct.addChild(wL, bd);
        return { c: ct, w: wL, bd: bd };
      }

      var towerPool = [];
      function getTowerNode(idx) {
        while (towerPool.length <= idx) {
          var ct = new PIXI.Container();
          var glow = new PIXI.Sprite(tex.glow); glow.anchor.set(0.5); glow.visible = false;
          var sh = new PIXI.Sprite(tex.shadow); sh.anchor.set(0.5);
          var pad = new PIXI.Sprite(tex.pad1); pad.anchor.set(0.5);
          var sp = new PIXI.Sprite(PIXI.Texture.EMPTY); sp.anchor.set(0.5, 1);
          var fl = new PIXI.Sprite(PIXI.Texture.EMPTY); fl.anchor.set(0.5, 1); fl.visible = false;
          var bee0 = makeBeeUnit(), bee1 = makeBeeUnit();
          bee0.c.visible = false; bee1.c.visible = false;
          var hpG = new PIXI.Graphics();
          var st0 = new PIXI.Sprite(tex.star); st0.anchor.set(0.5); st0.tint = 0xf0c95a; st0.visible = false;
          var st1 = new PIXI.Sprite(tex.star); st1.anchor.set(0.5); st1.tint = 0xf0c95a; st1.visible = false;
          ct.addChild(glow, sh, pad, sp, fl, bee0.c, bee1.c, hpG, st0, st1);
          entityLayer.addChild(ct);
          towerPool.push({ c: ct, glow: glow, sh: sh, pad: pad, sp: sp, fl: fl, bees: [bee0, bee1], hpG: hpG, stars: [st0, st1], hpKey: '' });
        }
        return towerPool[idx];
      }

      var pestPool = [];
      function getPestNode(idx) {
        while (pestPool.length <= idx) {
          var ct = new PIXI.Container();
          var sh = new PIXI.Sprite(tex.shadow); sh.anchor.set(0.5);
          var glow = new PIXI.Sprite(tex.glow); glow.anchor.set(0.5); glow.tint = 0xf6eaa0; glow.visible = false;
          var mound = new PIXI.Sprite(tex.puff); mound.anchor.set(0.5, 0.75); mound.visible = false;
          var roll = new PIXI.Sprite(tex.rollball); roll.anchor.set(0.5); roll.visible = false;
          var sp = new PIXI.Sprite(PIXI.Texture.EMPTY); sp.anchor.set(0.5, 1);
          var fl = new PIXI.Sprite(PIXI.Texture.EMPTY); fl.anchor.set(0.5, 1); fl.visible = false;
          var crown = new PIXI.Sprite(tex.crown); crown.anchor.set(0.5, 1); crown.visible = false;
          var dz = [];
          for (var q = 0; q < 3; q++) {
            var ds = new PIXI.Sprite(tex.star); ds.anchor.set(0.5); ds.tint = 0xe5c36a; ds.visible = false;
            ct.addChild(ds);
            dz.push(ds);
          }
          var hpG = new PIXI.Graphics();
          ct.addChild(sh, glow, mound, roll, sp, fl, crown, hpG);
          for (var q2 = 0; q2 < 3; q2++) ct.addChild(dz[q2]);
          entityLayer.addChild(ct);
          pestPool.push({ c: ct, sh: sh, glow: glow, mound: mound, roll: roll, sp: sp, fl: fl, crown: crown, dz: dz, hpG: hpG, hpKey: '' });
        }
        return pestPool[idx];
      }

      var shotPool = [];
      function getShotNode(idx) {
        while (shotPool.length <= idx) {
          var ct = new PIXI.Container();
          var wL = new PIXI.Sprite(tex.wing); wL.anchor.set(0.5);
          var wR = new PIXI.Sprite(tex.wing); wR.anchor.set(0.5);
          var bd = new PIXI.Sprite(tex.bugBody); bd.anchor.set(0.5);
          ct.addChild(wL, wR, bd);
          projLayer.addChild(ct);
          shotPool.push({ c: ct, wL: wL, wR: wR, bd: bd });
        }
        return shotPool[idx];
      }

      var partPool = [];
      function getPartSprite(idx) {
        while (partPool.length <= idx) {
          var sp = new PIXI.Sprite(tex.puff);
          sp.anchor.set(0.5);
          fxLayer.addChild(sp);
          partPool.push(sp);
        }
        return partPool[idx];
      }

      var coinPool = [];
      function getCoinSprite(idx) {
        while (coinPool.length <= idx) {
          var sp = new PIXI.Sprite(tex.seed);
          sp.anchor.set(0.5);
          coinLayer.addChild(sp);
          coinPool.push(sp);
        }
        return coinPool[idx];
      }

      var cloudPool = [];
      for (var cli = 0; cli < 2; cli++) {
        var clC = new PIXI.Container();
        var clA = new PIXI.Sprite(tex.shadow); clA.anchor.set(0.5);
        var clB = new PIXI.Sprite(tex.shadow); clB.anchor.set(0.5);
        clC.addChild(clA, clB);
        cloudWrap.addChild(clC);
        cloudPool.push({ c: clC, a: clA, b: clB });
      }

      var flyPool = [];
      for (var fli = 0; fli < 3; fli++) {
        var flC = new PIXI.Container();
        var fwL = new PIXI.Sprite(tex.wing); fwL.anchor.set(0.5);
        var fwR = new PIXI.Sprite(tex.wing); fwR.anchor.set(0.5);
        var fBd = new PIXI.Graphics();
        flC.addChild(fwL, fwR, fBd);
        flyLayer.addChild(flC);
        flyPool.push({ c: flC, wL: fwL, wR: fwR, bd: fBd });
      }

      var textPool = [];
      function getFloatTextNode(idx) {
        while (textPool.length <= idx) {
          var tx = new PIXI.Text('', {
            fontFamily: FONT,
            fontSize: 18,
            fontWeight: '800',
            fill: '#ffffff',
            stroke: '#1e261f',
            strokeThickness: 3.5,
            lineJoin: 'round'
          });
          tx.anchor.set(0.5);
          uiLayer.addChild(tx);
          textPool.push({ t: tx, key: '' });
        }
        return textPool[idx];
      }

      /* Boss 血条、波次横幅、顶部提示胶囊 */
      var bossBox = new PIXI.Container();
      var bossG = new PIXI.Graphics();
      var bossTxt = new PIXI.Text('', { fontFamily: FONT, fontSize: 14, fontWeight: '700', fill: '#46583f', stroke: '#fffdf6', strokeThickness: 3, lineJoin: 'round' });
      bossTxt.anchor.set(0.5, 1);
      bossBox.addChild(bossG, bossTxt);
      bossBox.visible = false;
      uiLayer.addChild(bossBox);

      var bannerBox = new PIXI.Container();
      var bannerSh = new PIXI.Sprite(tex.shadow); bannerSh.anchor.set(0.5);
      var bannerG = new PIXI.Graphics();
      var bannerT1 = new PIXI.Text('', { fontFamily: FONT, fontSize: 22, fontWeight: '800', fill: '#46583f' });
      bannerT1.anchor.set(0.5);
      var bannerT2 = new PIXI.Text('', { fontFamily: FONT, fontSize: 13, fontWeight: '500', fill: '#46583f' });
      bannerT2.anchor.set(0.5);
      bannerBox.addChild(bannerSh, bannerG, bannerT1, bannerT2);
      bannerBox.visible = false;
      uiLayer.addChild(bannerBox);
      var bannerCacheKey = '';

      var infoBox = new PIXI.Container();
      var infoG = new PIXI.Graphics();
      var infoTxt = new PIXI.Text('', { fontFamily: FONT, fontSize: 14, fontWeight: '600', fill: '#46583f' });
      infoTxt.anchor.set(0.5);
      infoBox.addChild(infoG, infoTxt);
      infoBox.visible = false;
      uiLayer.addChild(infoBox);
      var infoCacheKey = '';

      function easeOut(k) { return 1 - Math.pow(1 - k, 3); }

      function applyBottomSprite(sp, texture, gx, gy, size, flip, sx, sy, rot, alpha) {
        sp.texture = texture || PIXI.Texture.EMPTY;
        var px = size * cs;
        sp.position.set(X(gx), Y(gy) + px * 0.5);
        var texW = sp.texture && sp.texture.width ? sp.texture.width : 160;
        var texH = sp.texture && sp.texture.height ? sp.texture.height : 160;
        sp.scale.set((flip ? -1 : 1) * (px * sx) / texW, (px * sy) / texH);
        sp.rotation = rot || 0;
        sp.alpha = alpha === undefined ? 1 : alpha;
      }

      /* -------------------------------------------------- 每帧同步整个 Pixi 场景 */
      function syncScene() {
        tex.bakeArt();
        if (curDark !== !!MG.theme.dark) bgKey = '';
        buildTerrainAndFence();
        var P = palette();
        var i, r, c;

        /* 1. 动态水面波纹与可摆放格线 */
        waterG.clear();
        if (pond) {
          for (var rp = 0; rp < 3; rp++) {
            var ph = (S.t * 0.35 + rp / 3) % 1;
            waterG.lineStyle(Math.max(1.2, cs * 0.03), 0xffffff, (1 - ph) * (MG.theme.dark ? 0.25 : 0.55));
            waterG.drawEllipse(X(pond.x - 0.6 + rp * 0.5), Y(pond.y + 0.2 - rp * 0.3), cs * (0.1 + ph * 0.5), cs * (0.05 + ph * 0.25));
          }
        }
        if (creekCells.length) {
          waterG.lineStyle(Math.max(1.2, cs * 0.032), 0xffffff, MG.theme.dark ? 0.26 : 0.52);
          for (i = 0; i < 14; i++) {
            var along = ((i * 0.83 + S.t * 0.5) % (ROWS0 + 1)) - 0.5;
            var across = Math.sin(along * 1.3) * 0.14 + ((i % 3) - 1) * 0.2;
            var cx2 = tall ? along + 0.5 : map.creek + 0.5 + across;
            var cy2 = tall ? map.creek + 0.5 + across : along + 0.5;
            if (onPath[Math.floor(cx2) + ',' + Math.floor(cy2)]) continue;
            if (tall) { waterG.moveTo(X(cx2 - 0.12), Y(cy2)); waterG.lineTo(X(cx2 + 0.12), Y(cy2)); }
            else { waterG.moveTo(X(cx2), Y(cy2 - 0.12)); waterG.lineTo(X(cx2), Y(cy2 + 0.12)); }
          }
        }
        /* 第 0 波开局路线微光指引点 */
        if (S.phase === 'play' && S.wave === 0 && !S.pests.length) {
          routes.forEach(function (rt) {
            for (var gp = 0; gp < 4; gp++) {
              var gd = ((S.t * 1.4 + gp * 0.9) % Math.min(4.2, rt.L));
              var pos = posAt(rt, gd);
              var ga = Math.sin(Math.min(1, gd / 3.8) * Math.PI) * 0.32;
              waterG.lineStyle(0);
              waterG.beginFill(MG.theme.dark ? 0xe3ecd9 : 0x6b5545, ga);
              waterG.drawCircle(X(pos.x), Y(pos.y), cs * 0.055);
              waterG.endFill();
            }
          });
        }
        if (S.armed) {
          waterG.lineStyle(1.2, P.grid, MG.theme.dark ? 0.18 : 0.2);
          for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
            if (!buildable(c, r)) continue;
            waterG.beginFill(P.grid, MG.theme.dark ? 0.03 : 0.04);
            waterG.drawRoundedRect(X(c) + 3, Y(r) + 3, cs - 6, cs - 6, cs * 0.18);
            waterG.endFill();
          }
        }

        /* 2. 白菜地 */
        var csz = tall ? 0.62 : 0.6;
        for (i = 0; i < CABBAGES; i++) {
          var spSpot = cabbageSpots[i];
          var cn = cabbagePool[i];
          var bit = null;
          for (var b = 0; b < S.bitten.length; b++) if (S.bitten[b].i === i) bit = S.bitten[b];
          if (i < S.cabbages) {
            var breathe = 1 + Math.sin(S.t * 1.5 + i) * 0.022;
            cn.sh.visible = true;
            cn.sh.position.set(X(spSpot.x), Y(spSpot.y + 0.2));
            cn.sh.width = cs * 0.56;
            cn.sh.height = cs * 0.24;
            cn.sh.alpha = P.shadowAlpha;
            cn.hole.visible = false;
            cn.sp.visible = true;
            applyBottomSprite(cn.sp, tex.art.cabbage, spSpot.x, spSpot.y - 0.05, csz, false, breathe, breathe, 0, 1);
          } else if (bit) {
            var k2 = bit.t / 0.6;
            cn.sh.visible = false;
            cn.hole.visible = true;
            cn.hole.position.set(X(spSpot.x), Y(spSpot.y + 0.15));
            cn.hole.width = cs * 0.34;
            cn.hole.height = cs * 0.16;
            cn.hole.tint = hexNum(P.soilRow);
            cn.hole.alpha = 0.85;
            cn.sp.visible = true;
            applyBottomSprite(cn.sp, tex.art.cabbage, spSpot.x + Math.sin(bit.t * 60) * 0.04, spSpot.y - 0.05, csz, false, 1 - k2 * 0.6, 1 - k2 * 0.8, 0, 1 - k2);
          } else {
            cn.sh.visible = false;
            cn.sp.visible = false;
            cn.hole.visible = true;
            cn.hole.position.set(X(spSpot.x), Y(spSpot.y + 0.15));
            cn.hole.width = cs * 0.34;
            cn.hole.height = cs * 0.16;
            cn.hole.tint = hexNum(P.soilRow);
            cn.hole.alpha = 0.85;
          }
        }

        /* 3. 范围圈、选中格与扩散水圈 */
        groundG.clear();
        var show = null;
        if (S.sel && TOWERS[S.sel.type].range) show = { x: S.sel.x, y: S.sel.y, r: TOWERS[S.sel.type].range[S.sel.lv - 1], ok: true };
        else if (S.armed && S.hover) show = { x: S.hover.c + 0.5, y: S.hover.r + 0.5, r: TOWERS[S.armed].range ? TOWERS[S.armed].range[0] : 0.45, ok: buildable(S.hover.c, S.hover.r), ghost: S.armed };

        if (show) {
          var rxPx = X(show.x), ryPx = Y(show.y), radPx = show.r * cs;
          groundG.lineStyle(0);
          groundG.beginFill(show.ok ? P.rangeFill : P.badFill, show.ok ? P.rangeAlpha : 0.18);
          groundG.drawCircle(rxPx, ryPx, radPx);
          groundG.endFill();

          var segCount = Math.max(18, Math.round(show.r * 14));
          var lineCol = show.ok ? P.rangeLine : P.badFill;
          groundG.lineStyle(1.8, lineCol, 0.52);
          for (var da = 0; da < segCount; da++) {
            var a0 = (da / segCount) * TAU + S.t * 0.45;
            var a1 = a0 + (TAU / segCount) * 0.52;
            groundG.moveTo(rxPx + Math.cos(a0) * radPx, ryPx + Math.sin(a0) * radPx);
            groundG.arc(rxPx, ryPx, radPx, a0, a1);
          }

          if (show.ghost) {
            ghostSprite.visible = true;
            applyBottomSprite(ghostSprite, tex.art[TOWERS[show.ghost].art], show.x, show.y - 0.06, 0.94, false, 1, 1, 0, show.ok ? 0.65 : 0.28);
            ghostSprite.tint = show.ok ? 0xffffff : 0xffb3ab;
          } else {
            ghostSprite.visible = false;
          }
        } else {
          ghostSprite.visible = false;
        }

        if (S.sel) {
          groundG.lineStyle(2.2, hexNum(MG.theme.accent || '#7fae73'), 0.92);
          groundG.beginFill(hexNum(MG.theme.accent || '#7fae73'), 0.08);
          groundG.drawRoundedRect(X(S.sel.c) + 2, Y(S.sel.r) + 2, cs - 4, cs - 4, cs * 0.2);
          groundG.endFill();
        }

        /* 薄荷回血范围轻柔光圈 */
        for (i = 0; i < S.towers.length; i++) {
          var mt = S.towers[i];
          if (mt.type !== 'mint') continue;
          var mr = TOWERS.mint.range[mt.lv - 1] * cs * (0.96 + Math.sin(S.t * 2 + mt.ph) * 0.035);
          groundG.lineStyle(1.5, 0x7fc29a, 0.36);
          for (var md = 0; md < 24; md++) {
            var ma0 = (md / 24) * TAU - S.t * 0.3;
            groundG.moveTo(X(mt.x) + Math.cos(ma0) * mr, Y(mt.y) + Math.sin(ma0) * mr);
            groundG.arc(X(mt.x), Y(mt.y), mr, ma0, ma0 + TAU / 48);
          }
        }

        /* 扩散波纹圈（浇水 / 刺猬 / 臭气 / 萤火虫回血 / 鼹鼠震地） */
        for (i = 0; i < S.rings.length; i++) {
          var rg = S.rings[i];
          var rk = rg.t / 0.7;
          var rCol = rg.dirt ? hexNum(P.dirtEdge) : rg.gas ? 0xa0b964 : rg.spike ? 0x96765c : rg.glow ? 0xebd264 : P.ring;
          var rRad = rg.r * cs * (0.25 + 0.75 * rk);
          var rAlpha = (1 - rk) * 0.82;
          var lw = Math.max(1.6, cs * (rg.dirt ? 0.095 : 0.058) * (1 - rk * 0.5));
          groundG.lineStyle(lw, rCol, rAlpha);
          for (var rs = 0; rs < 16; rs++) {
            var ra0 = (rs / 16) * TAU + rk * 0.5;
            groundG.moveTo(X(rg.x) + Math.cos(ra0) * rRad, Y(rg.y) + Math.sin(ra0) * rRad);
            groundG.arc(X(rg.x), Y(rg.y), rRad, ra0, ra0 + TAU / 30);
          }
        }

        /* 4. 帮手实体更新 */
        for (i = 0; i < S.towers.length; i++) {
          var tw = S.towers[i];
          var tn = getTowerNode(i);
          tn.c.visible = true;
          tn.c.zIndex = tw.y + 0.3;

          var stDef = TOWERS[tw.type];
          var pop = tw.pop ? 1 + Math.sin(tw.pop / 0.35 * Math.PI) * 0.18 : 1;
          var br = 1 + Math.sin(S.t * 2 + tw.ph) * 0.02;
          var kick = tw.kick ? Math.sin(Math.min(1, tw.kick / 0.22) * Math.PI) : 0;
          var sx = pop * (1 + kick * 0.1) / br, sy = pop * br * (1 - kick * 0.12);
          var rot = 0;
          if (tw.type === 'scarecrow' && tw.sway) rot = Math.sin(tw.sway) * 0.09;
          if (tw.type === 'sunflower') rot = Math.sin(S.t * 0.8 + tw.ph) * 0.07;
          var shake = tw.hurt ? Math.sin(tw.hurt * 70) * 0.05 : 0;

          tn.sh.position.set(X(tw.x), Y(tw.y + 0.36));
          tn.sh.width = cs * 0.82;
          tn.sh.height = cs * 0.32;
          tn.sh.alpha = P.shadowAlpha * 1.1;

          tn.pad.texture = tw.lv >= 3 ? tex.pad3 : tw.lv === 2 ? tex.pad2 : tex.pad1;
          tn.pad.position.set(X(tw.x), Y(tw.y + 0.32));
          tn.pad.width = cs * 0.86 * pop;
          tn.pad.height = cs * 0.56 * pop;

          if (tw.type === 'mint' || (tw.type === 'sunflower' && tw.kick > 0)) {
            tn.glow.visible = true;
            tn.glow.position.set(X(tw.x), Y(tw.y + 0.05));
            tn.glow.width = tn.glow.height = cs * 1.35;
            tn.glow.tint = tw.type === 'mint' ? 0x7fc29a : 0xf2cf74;
            tn.glow.alpha = tw.type === 'mint' ? 0.2 + Math.sin(S.t * 2.5 + tw.ph) * 0.06 : kick * 0.45;
          } else {
            tn.glow.visible = false;
          }

          applyBottomSprite(tn.sp, tex.art[stDef.art], tw.x + shake, tw.y - 0.07, 0.94, false, sx, sy, rot, 1);
          if (tw.hurt > 0 && tex.flash[stDef.art]) {
            tn.fl.visible = true;
            applyBottomSprite(tn.fl, tex.flash[stDef.art], tw.x + shake, tw.y - 0.07, 0.94, false, sx, sy, rot, (tw.hurt / 0.22) * 0.55);
          } else {
            tn.fl.visible = false;
          }

          /* 蜂箱环绕小蜜蜂 */
          if (tw.type === 'hive') {
            for (var hb = 0; hb < 2; hb++) {
              var ang = S.t * (2.2 + hb) + hb * 3 + tw.ph;
              var bu = tn.bees[hb];
              bu.c.visible = true;
              bu.c.position.set(X(tw.x + Math.cos(ang) * 0.34), Y(tw.y - 0.16 + Math.sin(ang * 1.3) * 0.16));
              var bScale = (cs * 0.22) / 64;
              var bDir = Math.cos(ang) < 0 ? 1 : -1;
              bu.c.scale.set(bDir * bScale, bScale);
              bu.w.position.set(-4, -13);
              bu.w.scale.set(0.85, 0.45 + Math.abs(Math.sin(S.t * 40 + hb)) * 0.55);
            }
          } else {
            tn.bees[0].c.visible = false;
            tn.bees[1].c.visible = false;
          }

          /* 等级星标 */
          for (var lvIdx = 0; lvIdx < 2; lvIdx++) {
            var stSp = tn.stars[lvIdx];
            if (tw.lv > lvIdx + 1) {
              stSp.visible = true;
              stSp.position.set(X(tw.x - 0.34 + lvIdx * 0.15), Y(tw.y + 0.31));
              stSp.width = stSp.height = cs * 0.18;
            } else {
              stSp.visible = false;
            }
          }

          /* 帮手血条 */
          var mh = maxHp(tw);
          var hpRatio = MG.clamp(tw.hp / mh, 0, 1);
          var hw = cs * 0.62, hh = Math.max(3.5, cs * 0.072);
          tn.hpG.position.set(X(tw.x) - hw / 2, Y(tw.y + 0.46));
          var hKey = Math.round(hw) + ':' + Math.round(hpRatio * 40);
          if (tn.hpKey !== hKey) {
            tn.hpKey = hKey;
            tn.hpG.clear();
            tn.hpG.beginFill(0x2d251e, 0.34);
            tn.hpG.drawRoundedRect(0, 0, hw, hh, hh / 2);
            tn.hpG.endFill();
            var hCol = hpRatio > 0.6 ? 0x7fae73 : hpRatio > 0.3 ? 0xe5b25d : 0xd9796c;
            var fw = Math.max(hh, hw * hpRatio);
            if (hpRatio > 0) {
              tn.hpG.beginFill(hCol, 1);
              tn.hpG.drawRoundedRect(0, 0, fw, hh, hh / 2);
              tn.hpG.endFill();
            }
          }
        }
        for (i = S.towers.length; i < towerPool.length; i++) towerPool[i].c.visible = false;

        /* 5. 虫子实体更新 */
        var pUsed = 0;
        for (i = 0; i < S.pests.length; i++) {
          var ps = S.pests[i];
          if (ps.d <= -0.25) continue;
          var pn = getPestNode(pUsed++);
          pn.c.visible = true;
          var meta = PESTS[ps.k];
          pn.c.zIndex = ps.y + (meta.fly ? 0.5 : 0.2);

          var ax = ps.x, ay = ps.y;
          var alpha = 1, psx = 1, psy = 1, prot = 0;
          if (ps.k === 'caterpillar') { psx = 1 + Math.sin(S.t * 9 + ps.bob) * 0.06; psy = 1 / psx; }
          else if (ps.k === 'snail') psx = 1 + Math.sin(S.t * 3 + ps.bob) * 0.05;
          else if (ps.k === 'aphid' || ps.k === 'beetle') prot = Math.sin(S.t * 14 + ps.bob) * 0.06;
          else if (ps.k === 'moth') psy = 0.75 + Math.abs(Math.sin(S.t * 13 + ps.bob)) * 0.35;
          else if (ps.k === 'crow') psy = 0.9 + Math.abs(Math.sin(S.t * 7 + ps.bob)) * 0.14;
          else if (ps.k === 'mole' || ps.k === 'kingmole') psx = 1 + Math.sin(S.t * 8 + ps.bob) * 0.04;
          if (ps.k === 'centipede') psx *= 1 + Math.sin(S.t * 10 + ps.bob) * 0.05;

          var lift = meta.fly ? 0.38 + Math.sin(S.t * 3 + ps.bob) * 0.07 : 0;
          if (ps.flee) {
            var fk = ps.flee / 0.9;
            ay -= fk * 0.9;
            ax += Math.sin(fk * 9) * 0.12;
            alpha = Math.max(0, 1 - fk);
            prot += fk * 0.5;
          }
          if (ps.lunge) { var lk = Math.sin(ps.lunge / 0.28 * Math.PI) * 0.3; ax += ps.lx * lk; ay += ps.ly * lk; }
          if (ps.charge) { prot += Math.sin(S.t * 30) * 0.05; psx *= 1.08; }

          var flash = 0;
          if (ps.hit) {
            var hk = ps.hit / 0.16;
            psx *= 1 + 0.25 * hk; psy *= 1 - 0.2 * hk;
            flash = 0.58 * hk;
          }

          /* 阴影 */
          if (!ps.flee) {
            pn.sh.visible = true;
            pn.sh.position.set(X(ax), Y(ay + 0.24));
            pn.sh.width = cs * meta.size * (meta.fly ? 0.58 : 0.78);
            pn.sh.height = cs * 0.22;
            pn.sh.alpha = P.shadowAlpha * (meta.fly ? 0.72 : 1);
          } else {
            pn.sh.visible = false;
          }

          /* 钻地鼹鼠：只露拱土包 */
          if (ps.under && !ps.flee) {
            pn.sp.visible = false; pn.fl.visible = false; pn.roll.visible = false;
            pn.glow.visible = false; pn.crown.visible = false; pn.hpG.visible = false;
            pn.dz[0].visible = pn.dz[1].visible = pn.dz[2].visible = false;
            pn.mound.visible = true;
            pn.mound.position.set(X(ax), Y(ay + 0.22 + Math.sin(S.t * 12 + ps.bob) * 0.03));
            pn.mound.width = cs * (meta.boss ? 0.85 : 0.58);
            pn.mound.height = cs * (meta.boss ? 0.42 : 0.3);
            pn.mound.tint = MG.theme.dark ? 0x7a6a55 : 0xc69d75;
            pn.mound.alpha = 0.95;
            continue;
          }
          pn.mound.visible = false;

          /* 鼠妇缩球 */
          if (ps.curl > 0 && !ps.flee) {
            pn.sp.visible = false; pn.fl.visible = false; pn.glow.visible = false;
            pn.crown.visible = false; pn.hpG.visible = false;
            pn.dz[0].visible = pn.dz[1].visible = pn.dz[2].visible = false;
            pn.roll.visible = true;
            var rr = cs * meta.size * 0.62;
            pn.roll.position.set(X(ax), Y(ay + 0.24) - rr * 0.5);
            pn.roll.width = pn.roll.height = rr;
            pn.roll.rotation = ps.d * 7 * (ps.dx < 0 ? -1 : 1);
            continue;
          }
          pn.roll.visible = false;

          /* 萤火虫柔光灯笼 */
          if (ps.k === 'firefly' && !ps.flee) {
            pn.glow.visible = true;
            pn.glow.position.set(X(ax), Y(ay + 0.24 - lift - meta.size / 2));
            pn.glow.width = pn.glow.height = cs * 1.15;
            pn.glow.alpha = 0.32 + Math.abs(Math.sin(S.t * 2.5 + ps.bob)) * 0.36;
          } else {
            pn.glow.visible = false;
          }

          pn.sp.visible = true;
          var cyGrid = ay + 0.24 - lift - meta.size / 2;
          applyBottomSprite(pn.sp, tex.art[meta.art], ax, cyGrid, meta.size, ps.dx < 0, psx, psy, prot, alpha);

          if (flash > 0 && tex.flash[meta.art]) {
            pn.fl.visible = true;
            applyBottomSprite(pn.fl, tex.flash[meta.art], ax, cyGrid, meta.size, ps.dx < 0, psx, psy, prot, alpha * flash);
          } else {
            pn.fl.visible = false;
          }

          var topY = ay + 0.24 - lift - meta.size;
          if (meta.boss && !ps.flee) {
            pn.crown.visible = true;
            pn.crown.position.set(X(ax), Y(Math.max(0.28, topY + 0.1)));
            pn.crown.width = cs * 0.36;
            pn.crown.height = cs * 0.27;
          } else {
            pn.crown.visible = false;
          }

          if (ps.slow && !ps.flee) {
            for (var dq = 0; dq < 3; dq++) {
              var aa = S.t * 3 + dq * 2.094;
              var dzSp = pn.dz[dq];
              dzSp.visible = true;
              dzSp.position.set(X(ax + Math.cos(aa) * 0.22), Y(topY + Math.sin(aa) * 0.055));
              dzSp.width = dzSp.height = cs * 0.13;
              dzSp.rotation = S.t * 2 + dq;
              dzSp.alpha = 0.85;
            }
          } else {
            pn.dz[0].visible = pn.dz[1].visible = pn.dz[2].visible = false;
          }

          if (!ps.flee && ps.hp < ps.max) {
            pn.hpG.visible = true;
            var pbw = Math.min(1.1, meta.size * 0.82) * cs, pbh = Math.max(3.2, cs * 0.068);
            pn.hpG.position.set(X(ax) - pbw / 2, Y(ay + 0.34));
            var pRatio = MG.clamp(ps.hp / ps.max, 0, 1);
            var pKey = Math.round(pbw) + ':' + Math.round(pRatio * 40) + ':' + (meta.boss ? 1 : 0);
            if (pn.hpKey !== pKey) {
              pn.hpKey = pKey;
              pn.hpG.clear();
              pn.hpG.beginFill(0x2d251e, 0.34);
              pn.hpG.drawRoundedRect(0, 0, pbw, pbh, pbh / 2);
              pn.hpG.endFill();
              pn.hpG.beginFill(meta.boss ? 0xd9796c : 0xe59a62, 1);
              pn.hpG.drawRoundedRect(0, 0, Math.max(pbh, pbw * pRatio), pbh, pbh / 2);
              pn.hpG.endFill();
            }
          } else {
            pn.hpG.visible = false;
          }
        }
        for (i = pUsed; i < pestPool.length; i++) pestPool[i].c.visible = false;

        /* 6. 飞行物（帮手子弹 + 虫子远程弹） */
        projG.clear();
        var sUsed = 0;
        for (i = 0; i < S.shots.length; i++) {
          var sh = S.shots[i];
          if (sh.kind === 'tongue') {
            var tk = sh.t < 0.11 ? sh.t / 0.11 : 1 - (sh.t - 0.11) / 0.13;
            tk = MG.clamp(tk, 0, 1);
            var hx = X(sh.home.x), hy = Y(sh.home.y - 0.22);
            var ex = hx + (X(sh.tx) - hx) * tk, ey = hy + (Y(sh.ty) - hy) * tk;
            projG.lineStyle(Math.max(3, cs * 0.085), 0x8f4b52, 0.35);
            projG.moveTo(hx, hy + 1.5); projG.lineTo(ex, ey + 1.5);
            projG.lineStyle(Math.max(2.2, cs * 0.07), 0xe48b8e, 1);
            projG.moveTo(hx, hy); projG.lineTo(ex, ey);
            projG.lineStyle(0);
            projG.beginFill(0xd96c77, 1);
            projG.drawCircle(ex, ey, cs * 0.085);
            projG.beginFill(0xffd2d6, 0.7);
            projG.drawCircle(ex - cs * 0.025, ey - cs * 0.025, cs * 0.03);
            projG.endFill();
            continue;
          }
          var sn = getShotNode(sUsed++);
          sn.c.visible = true;
          sn.c.position.set(X(sh.x), Y(sh.y));
          sn.c.alpha = sh.fade ? Math.max(0, 1 - sh.fade / 0.5) : 1;

          if (sh.kind === 'bee') {
            var bSc = (cs * 0.28) / 64;
            sn.c.rotation = 0;
            sn.c.scale.set((Math.cos(sh.a) < 0 ? -1 : 1) * bSc, bSc);
            sn.bd.texture = tex.beeBody;
            sn.bd.tint = 0xffffff;
            sn.wL.visible = true; sn.wR.visible = false;
            sn.wL.position.set(-4, -13);
            sn.wL.scale.set(0.85, 0.4 + Math.abs(Math.sin(S.t * 42 + i)) * 0.6);
          } else if (sh.kind === 'bird') {
            var brdSc = (cs * 0.38) / 64;
            sn.c.rotation = 0;
            sn.c.scale.set((Math.cos(sh.a) < 0 ? -1 : 1) * brdSc, brdSc);
            sn.bd.texture = tex.birdBody;
            sn.bd.tint = 0xffffff;
            sn.wL.visible = true; sn.wR.visible = false;
            sn.wL.tint = 0x8f6c4f;
            sn.wL.position.set(-6, -6 + Math.sin(S.t * 28 + i) * 5);
            sn.wL.scale.set(0.9, 0.45 + Math.abs(Math.sin(S.t * 28 + i)) * 0.65);
          } else {
            var bugSc = (cs * 0.32) / 64;
            sn.c.scale.set(bugSc, bugSc);
            sn.c.rotation = sh.a + Math.PI / 2;
            sn.bd.texture = tex.bugBody;
            sn.bd.tint = 0xffffff;
            var bFlap = 0.35 + Math.abs(Math.sin(S.t * 32 + i)) * 0.7;
            sn.wL.visible = true; sn.wR.visible = true;
            sn.wL.tint = 0xffffff; sn.wR.tint = 0xffffff;
            sn.wL.position.set(-15, 4); sn.wL.rotation = 0.45; sn.wL.scale.set(bFlap, 0.7);
            sn.wR.position.set(15, 4); sn.wR.rotation = -0.45; sn.wR.scale.set(bFlap, 0.7);
          }
        }

        for (i = 0; i < S.eshots.length; i++) {
          var es = S.eshots[i];
          var esx = X(es.x), esy = Y(es.y);
          if (es.kind === 'silk') {
            projG.lineStyle(1.4, 0xffffff, 0.62);
            projG.moveTo(X(es.x0), Y(es.y0)); projG.lineTo(esx, esy);
            projG.lineStyle(1.4, 0xb9ab9b, 0.9);
            projG.beginFill(0xfbf8f1, 1);
            projG.drawCircle(esx, esy, cs * 0.085);
            projG.endFill();
          } else if (es.kind === 'gas') {
            var gu = Math.min(1, es.t);
            projG.lineStyle(0);
            projG.beginFill(0x000000, P.shadowAlpha * 0.7);
            projG.drawEllipse(X(es.x0 + (es.tx - es.x0) * gu), Y(es.y0 + (es.ty - es.y0) * gu + 0.5), cs * 0.12, cs * 0.05);
            projG.beginFill(0xaac36e, 0.88);
            for (var gk = 0; gk < 3; gk++) {
              projG.drawCircle(esx + Math.cos(S.t * 6 + gk * 2.1) * cs * 0.055, esy + Math.sin(S.t * 6 + gk * 2.1) * cs * 0.055, cs * 0.095);
            }
            projG.endFill();
          } else {
            var dn = getShotNode(sUsed++);
            dn.c.visible = true;
            dn.c.position.set(esx, esy);
            dn.c.alpha = 1;
            dn.c.rotation = es.a || 0;
            var dSc = (cs * 0.34) / 64;
            dn.c.scale.set(dSc, dSc);
            dn.wL.visible = false; dn.wR.visible = false;
            dn.bd.texture = tex.dart;
            dn.bd.tint = 0xffffff;
          }
        }
        for (i = sUsed; i < shotPool.length; i++) shotPool[i].c.visible = false;

        /* 7. 粒子更新 */
        for (i = 0; i < S.parts.length; i++) {
          var pt = S.parts[i];
          var pSp = getPartSprite(i);
          pSp.visible = true;
          var pa = Math.max(0, 1 - pt.life / pt.max);
          pSp.position.set(X(pt.x), Y(pt.y));
          pSp.rotation = pt.rot;
          var psz = pt.size * cs * (pt.kind === 'puff' ? 1 + pt.life * 2 : 1);

          if (pt.kind === 'star') {
            pSp.texture = tex.star;
            pSp.tint = hexNum(pt.color || '#f0cf7a');
            pSp.width = pSp.height = psz * 2.2;
            pSp.alpha = pa * 0.92;
          } else if (pt.kind === 'plus') {
            pSp.texture = tex.plus;
            pSp.tint = hexNum(pt.color || '#7fc29a');
            pSp.width = pSp.height = psz * 2.4;
            pSp.rotation = 0;
            pSp.alpha = pa * 0.95;
          } else if (pt.kind === 'slime') {
            pSp.texture = tex.puff;
            pSp.tint = MG.theme.dark ? 0xa9b8a0 : 0xf4f1e2;
            pSp.width = psz * 3.2;
            pSp.height = psz * 1.6;
            pSp.rotation = 0;
            pSp.alpha = pa * 0.45;
          } else if (pt.kind === 'leaf') {
            pSp.texture = tex.leaf;
            pSp.tint = hexNum(pt.color || '#8fbf7f');
            pSp.width = pSp.height = psz * 2.5;
            pSp.alpha = pa * 0.92;
          } else if (pt.kind === 'drop') {
            pSp.texture = tex.drop;
            pSp.tint = hexNum(pt.color || '#8fbfe0');
            pSp.width = pSp.height = psz * 2.2;
            pSp.alpha = pa * 0.9;
          } else {
            pSp.texture = tex.puff;
            pSp.tint = pt.kind === 'dust' ? P.dust : hexNum(pt.color) || P.puff;
            if (!pt.color && pt.kind !== 'dust') pSp.tint = P.puff;
            pSp.width = pSp.height = psz * 2.1;
            pSp.alpha = pa * (pt.kind === 'puff' ? 0.72 : 0.88);
          }
        }
        for (i = S.parts.length; i < partPool.length; i++) partPool[i].visible = false;

        /* 8. 云影、蝴蝶与飞向工具栏的种子 */
        for (i = 0; i < 2; i++) {
          var cl = S.clouds[i];
          var clN = cloudPool[i];
          clN.a.position.set(X(cl.x), Y(cl.y));
          clN.a.width = cl.r * cs * 2.2;
          clN.a.height = cl.r * cs * 1.25;
          clN.a.alpha = P.cloudAlpha;
          clN.b.position.set(X(cl.x + cl.r * 0.6), Y(cl.y + 0.3));
          clN.b.width = cl.r * cs * 1.4;
          clN.b.height = cl.r * cs * 0.9;
          clN.b.alpha = P.cloudAlpha * 0.9;
        }

        for (i = 0; i < 3; i++) {
          var f = S.flies[i];
          var fn = flyPool[i];
          var flap = 0.3 + Math.abs(Math.sin(S.t * 9 + f.ph)) * 0.7;
          fn.c.position.set(X(f.x), Y(f.y));
          fn.c.scale.set(f.dir || 1, 1);
          fn.wL.tint = f.hue; fn.wR.tint = f.hue;
          fn.wL.position.set(-cs * 0.055, -cs * 0.02);
          fn.wL.rotation = -0.4;
          fn.wL.width = cs * 0.16 * flap; fn.wL.height = cs * 0.12;
          fn.wR.position.set(cs * 0.04, -cs * 0.03);
          fn.wR.rotation = 0.4;
          fn.wR.width = cs * 0.14 * flap; fn.wR.height = cs * 0.1;
          fn.bd.clear();
          fn.bd.beginFill(0x6b5545, 0.9);
          fn.bd.drawRoundedRect(-cs * 0.01, -cs * 0.05, Math.max(1.5, cs * 0.022), Math.max(3, cs * 0.085), 1);
          fn.bd.endFill();
        }

        for (i = 0; i < S.coins.length; i++) {
          var coinData = S.coins[i];
          var cSp2 = getCoinSprite(i);
          cSp2.visible = true;
          var cu = coinData.t;
          var tx2 = view.w * 0.08, ty2 = view.h + cs * 0.4;
          var sx0 = X(coinData.x), sy0 = Y(coinData.y);
          var mx = (sx0 + tx2) / 2, my = Math.min(sy0, ty2) - cs * 1.4;
          var qx = (1 - cu) * (1 - cu) * sx0 + 2 * (1 - cu) * cu * mx + cu * cu * tx2;
          var qy = (1 - cu) * (1 - cu) * sy0 + 2 * (1 - cu) * cu * my + cu * cu * ty2;
          cSp2.position.set(qx, qy);
          cSp2.rotation = cu * 8;
          var coinSz = cs * 0.28;
          cSp2.width = coinSz;
          cSp2.height = coinSz;
        }
        for (i = S.coins.length; i < coinPool.length; i++) coinPool[i].visible = false;

        /* 9. 浮动飘字 */
        for (i = 0; i < S.texts.length; i++) {
          var ftx = S.texts[i];
          var tnNode = getFloatTextNode(i);
          tnNode.t.visible = true;
          var te = ftx.t;
          var tScale = te < 0.12 ? 0.6 + te / 0.12 * 0.5 : 1.1 - Math.min(0.1, te - 0.12);
          var baseFs = Math.max(12, Math.round(cs * (ftx.big ? 0.44 : 0.29)));
          var styleKey = ftx.text + '|' + ftx.color + '|' + baseFs + '|' + P.stroke;
          if (tnNode.key !== styleKey) {
            tnNode.key = styleKey;
            tnNode.t.text = ftx.text;
            tnNode.t.style.fontSize = baseFs;
            tnNode.t.style.fill = ftx.color;
            tnNode.t.style.stroke = P.stroke;
            tnNode.t.style.strokeThickness = Math.max(3, baseFs * 0.2);
          }
          tnNode.t.position.set(X(ftx.x), Y(ftx.y - te * 0.6));
          tnNode.t.scale.set(tScale);
          tnNode.t.alpha = te > 0.6 ? Math.max(0, 1 - (te - 0.6) / 0.4) : 1;
        }
        for (i = S.texts.length; i < textPool.length; i++) textPool[i].t.visible = false;

        /* 10. Boss 底部大血条 */
        var bossPest = null;
        for (i = 0; i < S.pests.length; i++) if (PESTS[S.pests[i].k].boss && !S.pests[i].flee) { bossPest = S.pests[i]; break; }
        if (bossPest) {
          bossBox.visible = true;
          var bbw = Math.min(view.w - 24, cs * 7.2), bbh = Math.max(9, cs * 0.17);
          var bbx = view.w / 2 - bbw / 2, bby = Y(ROWS) - cs * 0.42;
          var bLabel = '👑 ' + MG.t('g.garden.p.' + bossPest.k) + (bossPest.under ? ' · ' + MG.t('g.garden.underground') : '');
          if (bossTxt.text !== bLabel || bossTxt.style.fill !== P.text) {
            bossTxt.text = bLabel;
            bossTxt.style.fontSize = Math.max(12, Math.round(cs * 0.24));
            bossTxt.style.fill = P.text;
            bossTxt.style.stroke = P.stroke;
          }
          bossTxt.position.set(view.w / 2, bby - 4);
          bossG.clear();
          bossG.beginFill(0x28201a, 0.32);
          bossG.drawRoundedRect(bbx, bby, bbw, bbh, bbh / 2);
          bossG.endFill();
          var bFillW = Math.max(bbh, bbw * MG.clamp(bossPest.hp / bossPest.max, 0, 1));
          bossG.beginFill(0xd9796c, 1);
          bossG.drawRoundedRect(bbx, bby, bFillW, bbh, bbh / 2);
          bossG.beginFill(0xffffff, 0.25);
          bossG.drawRoundedRect(bbx + 2, bby + 1.5, Math.max(2, bFillW - 4), bbh * 0.36, bbh * 0.2);
          bossG.endFill();
          bossG.lineStyle(1.2, 0xffffff, 0.5);
          bossG.drawRoundedRect(bbx, bby, bbw, bbh, bbh / 2);
        } else {
          bossBox.visible = false;
        }

        /* 11. 波次 / Boss 登场横幅 */
        if (S.banner) {
          bannerBox.visible = true;
          var bt = S.banner.t;
          var inK = Math.min(1, bt / 0.35), outK = bt > 2.1 ? (bt - 2.1) / 0.5 : 0;
          var banY = Y(0) + cs * 0.25 - (1 - easeOut(inK)) * cs;
          bannerBox.alpha = Math.max(0, Math.min(1, inK * 1.5) - outK);

          var bCache = S.banner.title + '|' + (S.banner.sub || '') + '|' + Math.round(cs) + '|' + P.text + '|' + Math.round(view.w);
          if (bannerCacheKey !== bCache) {
            bannerCacheKey = bCache;
            bannerT1.style.fontSize = Math.max(15, Math.round(cs * 0.4));
            bannerT1.style.fill = P.text;
            bannerT1.text = S.banner.title;
            bannerT2.visible = !!S.banner.sub;
            if (S.banner.sub) {
              bannerT2.style.fontSize = Math.max(11, Math.round(cs * 0.23));
              bannerT2.style.fill = P.text;
              bannerT2.style.align = 'center';
              bannerT2.style.wordWrap = true;
              bannerT2.style.wordWrapWidth = Math.max(160, view.w - 48);
              bannerT2.text = S.banner.sub;
            }
            var banH = S.banner.sub ? Math.max(cs * 1.12, cs * 0.62 + bannerT2.height + 12) : cs * 0.74;
            var banW = Math.min(view.w - 20, Math.max(bannerT1.width, S.banner.sub ? bannerT2.width : 0) + cs * 1.3);
            bannerSh.width = banW * 1.12;
            bannerSh.height = banH * 1.65;
            bannerSh.position.set(0, banH * 0.55);
            bannerSh.alpha = 0.28;
            bannerG.clear();
            bannerG.lineStyle(1.2, S.banner.boss ? 0xd9a441 : P.pillLine, 0.9);
            bannerG.beginFill(P.pill, 0.95);
            bannerG.drawRoundedRect(-banW / 2, 0, banW, banH, Math.min(banH / 2, cs * 0.4));
            bannerG.endFill();
            bannerT1.position.set(0, S.banner.sub ? cs * 0.36 : banH / 2);
            bannerT2.position.set(0, cs * 0.62 + bannerT2.height * 0.5);
            bannerT2.alpha = 0.84;
          }
          bannerBox.position.set(view.w / 2, banY);
        } else {
          bannerBox.visible = false;
        }

        /* 12. 顶部帮手说明或新手引导胶囊 */
        var infoStr = S.armed ? MG.t('g.garden.t.' + S.armed) + ' · ' + MG.t('g.garden.d.' + S.armed) : '';
        if (!infoStr && S.phase === 'play' && S.wave === 0 && !S.towers.length) infoStr = MG.t('g.garden.hint');
        if (infoStr && !S.banner) {
          infoBox.visible = true;
          var iKey = infoStr + '|' + Math.round(cs) + '|' + P.text + '|' + Math.round(view.w);
          if (infoCacheKey !== iKey) {
            infoCacheKey = iKey;
            infoTxt.style.fontSize = Math.max(12, Math.round(cs * 0.25));
            infoTxt.style.fill = P.text;
            infoTxt.text = infoStr;
            if (infoTxt.width > view.w - 36) {
              infoTxt.scale.set((view.w - 36) / infoTxt.width);
            } else {
              infoTxt.scale.set(1);
            }
            var iw = Math.min(view.w - 16, infoTxt.width + cs * 0.85);
            var ih = Math.max(25, cs * 0.56);
            infoG.clear();
            infoG.lineStyle(1, P.pillLine, 0.85);
            infoG.beginFill(P.pill, 0.93);
            infoG.drawRoundedRect(-iw / 2, 0, iw, ih, ih / 2);
            infoG.endFill();
            infoTxt.position.set(0, ih / 2);
          }
          infoBox.position.set(view.w / 2, Y(0) + 6);
        } else {
          infoBox.visible = false;
        }
      }

      function renderNow() {
        syncScene();
        app.render();
      }

      /* -------------------------------------------------- 主循环（Pixi Ticker） */
      app.ticker.add(function () {
        if (!S.running) return;
        var dt = Math.min(0.06, app.ticker.deltaMS / 1000);
        stepAmbient(dt);
        if (S.phase === 'play') {
          for (var k = 0; k < S.speed && S.running; k++) step(dt);
        } else {
          S.t += dt;
          stepFx(dt);
        }
        music.busy(!!(S.queue.length || S.pests.length));
        if (S.running) syncScene();
        S.dirty = false;
      });

      /* -------------------------------------------------- 输入 */
      function cellAt(e) {
        var rect = canvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) * (view.w / rect.width);
        var y = (e.clientY - rect.top) * (view.h / rect.height);
        var c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs);
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
        return { c: c, r: r };
      }

      var offDown = MG.on(canvas, 'pointerdown', function (e) {
        if (!S.running || S.phase !== 'play') return;
        var cell = cellAt(e);
        if (!cell) return;
        if (e.cancelable) e.preventDefault();
        var t = towerAt(cell.c, cell.r);
        if (t) { select(S.sel === t ? null : t); return; }
        if (S.armed) { S.hover = cell; place(cell.c, cell.r); return; }
        if (S.sel) select(null);
      });
      var offMove = MG.on(canvas, 'pointermove', function (e) {
        if (!S.armed || e.pointerType === 'touch') return;
        var cell = cellAt(e);
        if (cell && S.hover && cell.c === S.hover.c && cell.r === S.hover.r) return;
        S.hover = cell;
        S.dirty = true;
      });
      var offLeave = MG.on(canvas, 'pointerleave', function () {
        if (S.hover) { S.hover = null; S.dirty = true; }
      });

      var offKey = MG.on(w, 'keydown', function (e) {
        if (!S.running || e.metaKey || e.ctrlKey || e.altKey) return;
        var k = e.key;
        if (S.phase === 'pick') {
          if (k === 'Enter') { e.preventDefault(); beginPlay(); }
          return;
        }
        if (k >= '1' && k <= '9' && k.length === 1) { arm(TOWER_KEYS[+k - 1]); e.preventDefault(); }
        else if (k === 'a' || k === 'A') toggleAuto();
        else if (k === 'n' || k === 'N') nextWave();
        else if (k === 'f' || k === 'F') toggleSpeed();
        else if (k === 'm' || k === 'M') toggleMusic();
        else if ((k === 'u' || k === 'U') && S.sel) upgrade();
        else if ((k === 'x' || k === 'X' || k === 'Delete' || k === 'Backspace') && S.sel) sell();
      });

      var destroyed = false;
      function refit() {
        if (destroyed) return;
        if (!S.wave && !S.towers.length) geometry();
        layout();
        renderNow();
      }
      var ro = w.ResizeObserver ? new w.ResizeObserver(refit) : null;
      if (ro) ro.observe(field);
      var offResize = ro ? function () { ro.disconnect(); } : MG.on(w, 'resize', refit);

      geometry();
      buildBar();
      layout();
      hud();
      MG.art.ready(function () {
        if (destroyed) return;
        tex.bakeArt();
        S.dirty = true;
        renderNow();
      });
      renderNow();

      /* 调试：?debug 时暴露内部，方便跑平衡测试 */
      if (/[?&]debug\b/.test(location.search)) {
        w.__garden = {
          S: function () { return S; }, step: step, next: nextWave, begin: beginPlay,
          setMap: function (id, md) { mapId = id; mode = md || 'classic'; geometry(true); layout(); renderNow(); },
          place: function (k, c, r) { S.armed = k; place(c, r); S.armed = null; renderNow(); },
          upgrade: function (t) { S.sel = t; upgrade(); S.sel = null; renderNow(); },
          buildable: function (c, r) { return buildable(c, r); },
          dims: function () { return { COLS: COLS, ROWS: ROWS, onPath: onPath }; },
          render: renderNow
        };
      }

      return {
        start: function () {
          app.ticker.stop();
          music.stop();
          fresh();
          S.running = true;
          buildBar();
          showPick();
          app.ticker.start();
        },
        pause: function () {
          if (!S.running) return;
          S.running = false;
          app.ticker.stop();
          music.stop();
        },
        resume: function () {
          if (S.running || S.over) return;
          S.running = true;
          S.dirty = true;
          if (pref.music && S.phase === 'play') music.start();
          app.ticker.start();
        },
        destroy: function () {
          destroyed = true;
          S.running = false;
          app.ticker.stop();
          music.stop();
          offDown(); offMove(); offLeave(); offKey(); offResize();
          if (terrainTex) { terrainTex.destroy(true); terrainTex = null; }
          if (fenceTex) { fenceTex.destroy(true); fenceTex = null; }
          tex.destroy();
          app.destroy(true, { children: true });
        }
      };
    }
  });
})(window);
