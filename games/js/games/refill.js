/* =========================================================================
   小游戏 · 续杯合成（Refill）
   茶水间主题回合制放置合成解谜：
   - 5×5 茶水间台面杯垫，8 档饮品（白开水 → 下午茶套餐），三连及以上相邻同级饮品
     在落子格合成高一级饮品，支持连锁合成与 8 级三连清盘大奖。
   - 当前 / 下一杯队列 + 保温杯位（每回合可暂存/交换一次）+ 偶尔出现的抹布（擦除一杯）。
   - 每局 1 次撤销（按钮或 Z）；桌面悬停预览、触屏首点预览再点落子。
   - 经典模式（随机种子，本机存最高分）与每日模式（按本地日期固定序列，支持 ?daily=1）。
   - 纯 2D Canvas 矢量绘制（HiDPI 上限 2，浅色/深色主题与全屏自适应）。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = (w.MG = w.MG || {});

  /* ------------------------------------------------ 纯逻辑引擎（可独立在 Node 运行） */

  var GRID_SIZE = 5;
  var CELL_COUNT = GRID_SIZE * GRID_SIZE;
  var MAX_TIER = 8;
  var CLOTH = -1;

  /* 各档单杯基础分：3^tier，乘以参与合成的杯数与连击倍率 */
  var TIER_VALUE = [0, 3, 9, 27, 81, 243, 729, 2187, 6561];

  function createRng(seed) {
    var s = (seed >>> 0) || 1;
    return {
      next: function () {
        s = (s + 0x6d2b79f5) >>> 0;
        var t = Math.imul(s ^ (s >>> 15), s | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      getState: function () { return s; },
      setState: function (v) { s = v >>> 0; }
    };
  }

  function dailySeedFromKey(dateKey) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
    var dayNum;
    if (m) {
      dayNum = Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
    } else {
      var now = new Date();
      dayNum = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    }
    return ((Math.imul(dayNum, 2654435761) ^ 0x2e1f11c5) >>> 0) || 1;
  }

  function randomSeed() {
    return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
  }

  function getNeighbors(idx) {
    var r = (idx / GRID_SIZE) | 0;
    var c = idx - r * GRID_SIZE;
    var out = [];
    if (r > 0) out.push(idx - GRID_SIZE);
    if (r < GRID_SIZE - 1) out.push(idx + GRID_SIZE);
    if (c > 0) out.push(idx - 1);
    if (c < GRID_SIZE - 1) out.push(idx + 1);
    return out;
  }

  function getConnectedGroup(board, startIdx) {
    var tier = board[startIdx];
    if (!tier || tier <= 0) return [];
    var visited = {};
    var queue = [startIdx];
    var group = [];
    visited[startIdx] = true;
    while (queue.length) {
      var cur = queue.shift();
      group.push(cur);
      var ns = getNeighbors(cur);
      for (var i = 0; i < ns.length; i++) {
        var nb = ns[i];
        if (!visited[nb] && board[nb] === tier) {
          visited[nb] = true;
          queue.push(nb);
        }
      }
    }
    return group;
  }

  /**
   * 根据当前进度生成下一个饮品（1/2/3 档）或抹布（CLOTH = -1）。
   * - 每日模式按 spawnIndex 推进高档权重，确保同一天所有玩家拿到的队列完全一致；
   * - 经典模式按当前分数推进高档权重。
   * - 第 20 回合后约 1/25 概率出现抹布（不连续出现两块抹布）。
   */
  function spawnItem(rng, score, turns, prevItem, mode, spawnIndex) {
    var turnCount = mode === 'daily' ? Math.max(0, (spawnIndex || 0) - 2) : (turns || 0);
    if (turnCount >= 20 && prevItem !== CLOTH) {
      if (rng.next() < 0.04) return CLOTH;
    } else {
      /* 保持 RNG 消费节奏稳定不依赖分支也可，但直接按需取一次更简洁 */
    }
    var p = mode === 'daily'
      ? Math.min(1, Math.max(0, (spawnIndex || 0) / 180))
      : Math.min(1, Math.max(0, (score || 0) / 7500));

    /* 以 1 档为主，偶见 2 档，少量 3 档；随分数升高略微提升高档比例（高分时极少出 4 档） */
    var p4 = p > 0.4 ? 0.04 * ((p - 0.4) / 0.6) : 0; /* 0% -> 4% */
    var p3 = 0.05 + 0.11 * p;                        /* 5% -> 16% */
    var p2 = 0.23 + 0.09 * p;                        /* 23% -> 32% */
    var roll = rng.next();
    if (roll < p4) return 4;
    if (roll < p4 + p3) return 3;
    if (roll < p4 + p3 + p2) return 2;
    return 1;
  }

  function createGameState(seed, mode) {
    var usedMode = mode === 'daily' ? 'daily' : 'classic';
    var usedSeed = (seed >>> 0) || randomSeed();
    var rng = createRng(usedSeed);
    var board = new Array(CELL_COUNT);
    for (var i = 0; i < CELL_COUNT; i++) board[i] = 0;

    var spawnIndex = 0;
    var first = spawnItem(rng, 0, 0, 0, usedMode, spawnIndex++);
    var second = spawnItem(rng, 0, 0, first, usedMode, spawnIndex++);

    return {
      mode: usedMode,
      seed: usedSeed,
      rng: rng,
      board: board,
      current: first,
      next: second,
      hold: 0,
      holdUsedThisTurn: false,
      score: 0,
      turns: 0,
      spawnIndex: spawnIndex,
      bestTier: 0,
      undosLeft: 1,
      undoSnap: null,
      gameOver: false
    };
  }

  function countEmpty(board) {
    var n = 0;
    for (var i = 0; i < CELL_COUNT; i++) if (board[i] === 0) n++;
    return n;
  }

  function isGameOver(state) {
    if (countEmpty(state.board) > 0) return false;
    if (state.current === CLOTH) return false;
    if (!state.holdUsedThisTurn) {
      if (state.hold === CLOTH) return false;
      if (state.hold === 0 && state.next === CLOTH) return false;
    }
    return true;
  }

  function resolveMergesOnBoard(board, idx) {
    var steps = [];
    var totalPoints = 0;
    var chain = 0;
    var finalTier = board[idx];

    while (board[idx] > 0) {
      var t = board[idx];
      var group = getConnectedGroup(board, idx);
      if (group.length < 3) break;
      chain++;
      var pts = TIER_VALUE[t] * group.length * chain;
      totalPoints += pts;

      for (var i = 0; i < group.length; i++) board[group[i]] = 0;

      if (t < MAX_TIER) {
        board[idx] = t + 1;
        finalTier = t + 1;
        steps.push({
          tier: t,
          newTier: t + 1,
          cells: group,
          targetIdx: idx,
          points: pts,
          chain: chain,
          clearedMax: false
        });
      } else {
        /* 3 个及以上 8 级下午茶套餐相接：全部清空并获得大奖 */
        board[idx] = 0;
        finalTier = 0;
        steps.push({
          tier: t,
          newTier: 0,
          cells: group,
          targetIdx: idx,
          points: pts,
          chain: chain,
          clearedMax: true
        });
        break;
      }
    }

    return {
      steps: steps,
      points: totalPoints,
      chains: chain,
      resultTier: finalTier
    };
  }

  function previewPlacement(state, idx) {
    if (idx < 0 || idx >= CELL_COUNT || state.gameOver) return { valid: false };
    var item = state.current;
    if (item === CLOTH) {
      var existing = state.board[idx];
      return {
        valid: true,
        isCloth: true,
        wasted: existing === 0,
        wipeTier: existing,
        willMerge: false,
        mergeCells: [],
        resultTier: 0,
        chains: 0,
        points: 0,
        steps: []
      };
    }

    if (state.board[idx] !== 0) return { valid: false };
    var copy = state.board.slice();
    copy[idx] = item;
    var res = resolveMergesOnBoard(copy, idx);
    var seen = {};
    var mergeCells = [];
    for (var s = 0; s < res.steps.length; s++) {
      var cells = res.steps[s].cells;
      for (var j = 0; j < cells.length; j++) {
        if (!seen[cells[j]]) {
          seen[cells[j]] = true;
          mergeCells.push(cells[j]);
        }
      }
    }
    return {
      valid: true,
      isCloth: false,
      wasted: false,
      wipeTier: 0,
      willMerge: res.steps.length > 0,
      mergeCells: mergeCells,
      resultTier: res.resultTier,
      chains: res.chains,
      points: res.points,
      steps: res.steps
    };
  }

  function applyHold(state) {
    if (state.gameOver || state.holdUsedThisTurn) return { ok: false };
    if (state.hold === 0) {
      state.hold = state.current;
      state.current = state.next;
      state.next = spawnItem(state.rng, state.score, state.turns, state.current, state.mode, state.spawnIndex++);
    } else {
      var tmp = state.current;
      state.current = state.hold;
      state.hold = tmp;
    }
    state.holdUsedThisTurn = true;
    state.gameOver = isGameOver(state);
    return { ok: true };
  }

  function applyPlacement(state, idx) {
    if (state.gameOver || idx < 0 || idx >= CELL_COUNT) return { ok: false };
    var item = state.current;
    if (item !== CLOTH && state.board[idx] !== 0) return { ok: false };

    /* 落子前保存撤销快照 */
    state.undoSnap = {
      board: state.board.slice(),
      current: state.current,
      next: state.next,
      hold: state.hold,
      holdUsedThisTurn: state.holdUsedThisTurn,
      score: state.score,
      turns: state.turns,
      spawnIndex: state.spawnIndex,
      bestTier: state.bestTier,
      rngState: state.rng.getState()
    };

    var result;
    if (item === CLOTH) {
      var wiped = state.board[idx];
      state.board[idx] = 0;
      result = {
        ok: true,
        isCloth: true,
        wasted: wiped === 0,
        wipeTier: wiped,
        placedItem: CLOTH,
        idx: idx,
        steps: [],
        points: 0,
        chains: 0,
        resultTier: 0
      };
    } else {
      state.board[idx] = item;
      if (item > state.bestTier) state.bestTier = item;
      var mres = resolveMergesOnBoard(state.board, idx);
      state.score += mres.points;
      for (var s = 0; s < mres.steps.length; s++) {
        if (mres.steps[s].newTier > state.bestTier) state.bestTier = mres.steps[s].newTier;
        if (mres.steps[s].tier > state.bestTier) state.bestTier = mres.steps[s].tier;
      }
      result = {
        ok: true,
        isCloth: false,
        wasted: false,
        wipeTier: 0,
        placedItem: item,
        idx: idx,
        steps: mres.steps,
        points: mres.points,
        chains: mres.chains,
        resultTier: mres.resultTier
      };
    }

    state.turns++;
    state.current = state.next;
    state.next = spawnItem(state.rng, state.score, state.turns, state.current, state.mode, state.spawnIndex++);
    state.holdUsedThisTurn = false;
    state.gameOver = isGameOver(state);
    result.gameOver = state.gameOver;
    result.bestTier = state.bestTier;
    result.score = state.score;
    return result;
  }

  function applyUndo(state) {
    if (state.undosLeft <= 0 || !state.undoSnap) return { ok: false };
    var snap = state.undoSnap;
    state.board = snap.board.slice();
    state.current = snap.current;
    state.next = snap.next;
    state.hold = snap.hold;
    state.holdUsedThisTurn = snap.holdUsedThisTurn;
    state.score = snap.score;
    state.turns = snap.turns;
    state.spawnIndex = snap.spawnIndex;
    state.bestTier = snap.bestTier;
    state.rng.setState(snap.rngState);
    state.undosLeft--;
    state.undoSnap = null;
    state.gameOver = false;
    return { ok: true };
  }

  MG._refill = {
    GRID_SIZE: GRID_SIZE,
    CELL_COUNT: CELL_COUNT,
    MAX_TIER: MAX_TIER,
    CLOTH: CLOTH,
    TIER_VALUE: TIER_VALUE,
    createRng: createRng,
    dailySeedFromKey: dailySeedFromKey,
    getConnectedGroup: getConnectedGroup,
    spawnItem: spawnItem,
    createGameState: createGameState,
    countEmpty: countEmpty,
    isGameOver: isGameOver,
    previewPlacement: previewPlacement,
    applyHold: applyHold,
    applyPlacement: applyPlacement,
    applyUndo: applyUndo
  };

  /* ------------------------------------------------ 饮品视觉配色与矢量绘制 */

  /* 8 档饮品的柔和配色（兼顾浅色与深色背景） */
  var TIER_STYLE = [
    null,
    { id: 1, key: 't1', badge: '#5b8fb2', tintL: '#e5f1f8', tintD: '#22333f', steam: 'rgba(210,232,245,0.55)' },
    { id: 2, key: 't2', badge: '#b8834d', tintL: '#f5eadb', tintD: '#382c20', steam: 'rgba(235,212,182,0.55)' },
    { id: 3, key: 't3', badge: '#c06a4b', tintL: '#f7e5dc', tintD: '#3c251e', steam: 'rgba(242,202,182,0.55)' },
    { id: 4, key: 't4', badge: '#7c553e', tintL: '#ece2da', tintD: '#31241c', steam: 'rgba(220,200,185,0.55)' },
    { id: 5, key: 't5', badge: '#b07b54', tintL: '#f5e8dc', tintD: '#3a2a1e', steam: 'rgba(248,236,220,0.62)' },
    { id: 6, key: 't6', badge: '#b4623d', tintL: '#f6e3d8', tintD: '#3c2318', steam: 'rgba(245,212,185,0.62)' },
    { id: 7, key: 't7', badge: '#4c7ea0', tintL: '#e2eef6', tintD: '#1e303e', steam: 'rgba(190,224,244,0.55)' },
    { id: 8, key: 't8', badge: '#c06d72', tintL: '#f8e5e6', tintD: '#3d2428', steam: 'rgba(248,220,178,0.68)' }
  ];

  function itemName(item) {
    if (item === CLOTH) return MG.t('g.refill.cloth');
    if (item >= 1 && item <= MAX_TIER) return MG.t('g.refill.t' + item);
    return '';
  }

  function drawBadge(ctx, x, y, r, text, bg, dark) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.strokeStyle = dark ? 'rgba(18,22,20,0.6)' : 'rgba(255,255,255,0.85)';
    ctx.stroke();
    ctx.font = '700 ' + Math.round(r * 1.28) + 'px system-ui,-apple-system,"Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(text), x, y + 0.5);
    ctx.restore();
  }

  /**
   * 在以 (cx, cy) 为中心、尺寸为 sz 的区域内绘制指定饮品或抹布。
   * showBadge 为 true 时在右下角画出小档位编号（1–8）。
   */
  function drawItem(ctx, item, cx, cy, sz, dark, showBadge) {
    if (!item) return;
    var u = sz / 64;
    var stroke = dark ? '#261e19' : '#4a3a2f';

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(u, u);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (item === CLOTH) {
      /* 抹布：折成小方块的浅薄荷格纹布 */
      ctx.save();
      ctx.rotate(-0.08);
      /* 下层折角 */
      MG.roundRect(ctx, -18, -12, 36, 26, 6);
      ctx.fillStyle = dark ? '#588a82' : '#9cc8c0';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = dark ? '#2c4a45' : '#507d75';
      ctx.stroke();

      /* 上层翻折布面 */
      ctx.beginPath();
      ctx.moveTo(-16, -15);
      ctx.lineTo(17, -13);
      ctx.quadraticCurveTo(21, -12, 19, -5);
      ctx.lineTo(15, 11);
      ctx.quadraticCurveTo(13, 15, 7, 14);
      ctx.lineTo(-17, 10);
      ctx.quadraticCurveTo(-21, 9, -19, 2);
      ctx.closePath();
      ctx.fillStyle = dark ? '#79b2a8' : '#c7e5df';
      ctx.fill();
      ctx.stroke();

      /* 格纹细线 */
      ctx.strokeStyle = dark ? 'rgba(220,248,242,0.28)' : 'rgba(62,112,104,0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -13); ctx.lineTo(-10, 10);
      ctx.moveTo(0, -13); ctx.lineTo(1, 12);
      ctx.moveTo(11, -12); ctx.lineTo(10, 12);
      ctx.moveTo(-17, -4); ctx.lineTo(17, -2);
      ctx.moveTo(-17, 4); ctx.lineTo(15, 6);
      ctx.stroke();

      /* 两个安静的小亮星 */
      ctx.fillStyle = dark ? '#dff7f2' : '#ffffff';
      ctx.beginPath(); ctx.arc(15, -17, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-18, -16, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    if (item === 1) {
      /* 1 · 白开水：一次性纸杯 + 清淡水波纹 */
      ctx.beginPath();
      ctx.moveTo(-14, -15);
      ctx.lineTo(14, -15);
      ctx.lineTo(10, 17);
      ctx.quadraticCurveTo(0, 20, -10, 17);
      ctx.closePath();
      ctx.fillStyle = dark ? '#dce8ef' : '#f7fbfe';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = dark ? '#4c6878' : '#6f92a6';
      ctx.stroke();

      /* 淡蓝水波装饰带 */
      ctx.beginPath();
      ctx.moveTo(-12.5, -2);
      ctx.quadraticCurveTo(-6, -6, 0, -2);
      ctx.quadraticCurveTo(6, 2, 12.5, -2);
      ctx.lineTo(11.3, 8);
      ctx.quadraticCurveTo(5, 11, 0, 8);
      ctx.quadraticCurveTo(-6, 5, -11.3, 8);
      ctx.closePath();
      ctx.fillStyle = dark ? '#6ca4c4' : '#96c4de';
      ctx.fill();

      /* 卷边杯口 */
      ctx.beginPath();
      ctx.ellipse(0, -15, 15.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#b8d7e8' : '#d6ecf7';
      ctx.fill();
      ctx.stroke();
    } else if (item === 2) {
      /* 2 · 速溶咖啡：暖色纸杯 + 焦糖杯套 + 小木搅拌棒 */
      /* 小搅拌棒 */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.lineTo(11, -24);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#d2a26c';
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(-14, -13);
      ctx.lineTo(14, -13);
      ctx.lineTo(10.5, 18);
      ctx.quadraticCurveTo(0, 20.5, -10.5, 18);
      ctx.closePath();
      ctx.fillStyle = dark ? '#e5d4be' : '#f6ebd9';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 焦糖腰封 */
      ctx.beginPath();
      ctx.moveTo(-13, -4);
      ctx.lineTo(13, -4);
      ctx.lineTo(11.5, 9);
      ctx.lineTo(-11.5, 9);
      ctx.closePath();
      ctx.fillStyle = '#c8925a';
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      /* 杯口咖啡面 */
      ctx.beginPath();
      ctx.ellipse(0, -13, 14.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#9c663a';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (item === 3) {
      /* 3 · 茶包红茶：带耳马克杯 + 挂在杯沿的红茶包细绳和标签 */
      /* 把手 */
      ctx.beginPath();
      ctx.arc(13, 1, 7.5, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = dark ? '#d9b59d' : '#e8cbb7';
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 马克杯身 */
      MG.roundRect(ctx, -15, -12, 28, 29, 7);
      ctx.fillStyle = dark ? '#dba98b' : '#f2cfb8';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 红茶液面 */
      ctx.beginPath();
      ctx.ellipse(-1, -11, 13.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#a64b32';
      ctx.fill();
      ctx.stroke();

      /* 茶包细绳与黄色小吊牌 */
      ctx.beginPath();
      ctx.moveTo(-6, -11);
      ctx.quadraticCurveTo(-5, -4, -3, 1);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#f8f4ea';
      ctx.stroke();

      MG.roundRect(ctx, -7, 1, 8, 9, 1.5);
      ctx.fillStyle = '#e7bd58';
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    } else if (item === 4) {
      /* 4 · 美式：修长深棕咖啡杯 + 瓦楞隔热套 + 金色油脂边 */
      ctx.beginPath();
      ctx.moveTo(-13, -17);
      ctx.lineTo(13, -17);
      ctx.lineTo(10, 19);
      ctx.quadraticCurveTo(0, 21.5, -10, 19);
      ctx.closePath();
      ctx.fillStyle = '#5d3e2d';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 牛皮纸套 */
      ctx.beginPath();
      ctx.moveTo(-12.3, -5);
      ctx.lineTo(12.3, -5);
      ctx.lineTo(11, 10);
      ctx.lineTo(-11, 10);
      ctx.closePath();
      ctx.fillStyle = dark ? '#b98f66' : '#cfa87e';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* 杯套中心咖啡豆小徽章 */
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 4.4, 3.1, -0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#5d3e2d';
      ctx.fill();

      /* 深色美式液面与浅金油脂圈 */
      ctx.beginPath();
      ctx.ellipse(0, -17, 13.8, 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#3a2216';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, -17, 9.6, 2.2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#c99357';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (item === 5) {
      /* 5 · 拿铁：宽口咖啡杯配瓷碟 + 奶泡爱心拉花 */
      /* 瓷碟 */
      ctx.beginPath();
      ctx.ellipse(0, 15, 22, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#d5c7b8' : '#f4ede4';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 把手 */
      ctx.beginPath();
      ctx.arc(16, 1, 6.5, -Math.PI * 0.45, Math.PI * 0.48);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = dark ? '#d5c7b8' : '#f4ede4';
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 宽圆碗形杯身 */
      ctx.beginPath();
      ctx.moveTo(-17, -6);
      ctx.quadraticCurveTo(-16, 14, 0, 15);
      ctx.quadraticCurveTo(16, 14, 17, -6);
      ctx.closePath();
      ctx.fillStyle = dark ? '#e5d8c8' : '#fbf6ee';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 宽大拿铁液面 */
      ctx.beginPath();
      ctx.ellipse(0, -6, 17, 7.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#a86f47';
      ctx.fill();
      ctx.stroke();

      /* 奶油色拉花爱心 */
      ctx.beginPath();
      ctx.moveTo(0, -1.8);
      ctx.bezierCurveTo(-7, -5.8, -6.5, -11.2, 0, -7.8);
      ctx.bezierCurveTo(6.5, -11.2, 7, -5.8, 0, -1.8);
      ctx.closePath();
      ctx.fillStyle = '#fff6ea';
      ctx.fill();
    } else if (item === 6) {
      /* 6 · 手冲：玻璃分享壶 + V60 陶瓷滤杯 + 琥珀手冲液 */
      /* 玻璃壶把手 */
      ctx.beginPath();
      ctx.arc(14, 7, 7, -Math.PI * 0.42, Math.PI * 0.46);
      ctx.lineWidth = 3;
      ctx.strokeStyle = dark ? '#9fb5be' : '#b7ccd4';
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 玻璃分享壶轮廓 */
      ctx.beginPath();
      ctx.moveTo(-11, -3);
      ctx.lineTo(11, -3);
      ctx.quadraticCurveTo(17, 8, 13, 18);
      ctx.quadraticCurveTo(0, 21.5, -13, 18);
      ctx.quadraticCurveTo(-17, 8, -11, -3);
      ctx.closePath();
      ctx.fillStyle = dark ? 'rgba(182,212,224,0.28)' : 'rgba(218,238,246,0.65)';
      ctx.fill();

      /* 壶内琥珀手冲咖啡 */
      ctx.beginPath();
      ctx.moveTo(-12.5, 5);
      ctx.lineTo(12.5, 5);
      ctx.quadraticCurveTo(15, 13, 12.2, 17.6);
      ctx.quadraticCurveTo(0, 20.5, -12.2, 17.6);
      ctx.quadraticCurveTo(-15, 13, -12.5, 5);
      ctx.closePath();
      ctx.fillStyle = '#9c4b27';
      ctx.fill();

      /* 壶身玻璃高光与描边 */
      ctx.beginPath();
      ctx.moveTo(-11, -3);
      ctx.lineTo(11, -3);
      ctx.quadraticCurveTo(17, 8, 13, 18);
      ctx.quadraticCurveTo(0, 21.5, -13, 18);
      ctx.quadraticCurveTo(-17, 8, -11, -3);
      ctx.closePath();
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 顶部 V60 锥形滤杯 */
      ctx.beginPath();
      ctx.moveTo(-15, -19);
      ctx.lineTo(15, -19);
      ctx.lineTo(7, -3);
      ctx.lineTo(-7, -3);
      ctx.closePath();
      ctx.fillStyle = dark ? '#e2c9b4' : '#f4e6d8';
      ctx.fill();
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 滤杯斜肋条与底座环 */
      ctx.beginPath();
      ctx.moveTo(-7, -18); ctx.lineTo(-3, -4);
      ctx.moveTo(0, -18); ctx.lineTo(0, -4);
      ctx.moveTo(7, -18); ctx.lineTo(3, -4);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = dark ? '#a6876d' : '#c4a68b';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-12, -3); ctx.lineTo(12, -3);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    } else if (item === 7) {
      /* 7 · 冷萃：修长直身玻璃杯 + 冰块 + 斜吸管 */
      /* 吸管 */
      ctx.beginPath();
      ctx.moveTo(2, -16);
      ctx.lineTo(10, -25);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = dark ? '#7cb0c9' : '#5f96b3';
      ctx.stroke();

      /* 玻璃杯身 */
      MG.roundRect(ctx, -13, -17, 26, 37, 5);
      ctx.fillStyle = dark ? 'rgba(180,214,230,0.22)' : 'rgba(220,238,248,0.65)';
      ctx.fill();

      /* 冷萃深琥珀液层 */
      MG.roundRect(ctx, -11.2, -9, 22.4, 27, 3.5);
      ctx.fillStyle = '#4e2e1d';
      ctx.fill();

      /* 顶部渐浅琥珀层 */
      ctx.fillStyle = '#8b5732';
      ctx.fillRect(-11.2, -9, 22.4, 7.5);

      /* 三颗半透明斜冰块 */
      ctx.fillStyle = dark ? 'rgba(218,242,252,0.72)' : 'rgba(235,248,255,0.85)';
      ctx.strokeStyle = dark ? 'rgba(110,165,190,0.75)' : 'rgba(105,155,180,0.75)';
      ctx.lineWidth = 1.2;
      ctx.save(); ctx.translate(-5, -5); ctx.rotate(-0.18); MG.roundRect(ctx, -4.5, -4, 9, 8, 2); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(5, -4); ctx.rotate(0.22); MG.roundRect(ctx, -4.5, -4, 9, 8, 2); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(0, 3); ctx.rotate(0.08); MG.roundRect(ctx, -4, -3.6, 8, 7.2, 2); ctx.fill(); ctx.stroke(); ctx.restore();

      /* 玻璃杯外轮廓 */
      MG.roundRect(ctx, -13, -17, 26, 37, 5);
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    } else if (item === 8) {
      /* 8 · 下午茶套餐：木质托盘 + 精致茶杯 + 草莓奶油小蛋糕 */
      /* 暖木托盘 */
      ctx.beginPath();
      ctx.ellipse(0, 14, 25, 8.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#9d724c' : '#c89b6e';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 13, 21.5, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#b88a5e' : '#dfb98e';
      ctx.fill();

      /* 左侧精致茶杯 */
      ctx.beginPath();
      ctx.arc(-2.5, 4, 4.2, -Math.PI * 0.45, Math.PI * 0.48);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-18, -2);
      ctx.quadraticCurveTo(-17, 12, -10, 13);
      ctx.quadraticCurveTo(-3, 12, -2, -2);
      ctx.closePath();
      ctx.fillStyle = '#fbf5ec';
      ctx.fill();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(-10, -2, 8, 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#c46c44';
      ctx.fill();
      ctx.stroke();

      /* 右侧三角形奶油夹心蛋糕 */
      ctx.beginPath();
      ctx.moveTo(2, 12);
      ctx.lineTo(19, 12);
      ctx.lineTo(19, -2);
      ctx.lineTo(2, 3);
      ctx.closePath();
      ctx.fillStyle = '#f5d694';
      ctx.fill();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      /* 奶油夹层与顶霜 */
      ctx.fillStyle = '#fff9f0';
      ctx.fillRect(2.8, 6.2, 15.4, 2.4);
      ctx.beginPath();
      ctx.moveTo(1.5, 3);
      ctx.lineTo(19.5, -2.2);
      ctx.lineTo(15.5, -7.2);
      ctx.lineTo(2, -1.5);
      ctx.closePath();
      ctx.fillStyle = '#fff6eb';
      ctx.fill();
      ctx.stroke();

      /* 蛋糕顶上的小红草莓 */
      ctx.beginPath();
      ctx.arc(11.5, -7.2, 4.1, 0, Math.PI * 2);
      ctx.fillStyle = '#d45d5d';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();
      /* 草莓小绿蒂 */
      ctx.beginPath();
      ctx.moveTo(10, -11.2); ctx.lineTo(13, -11.2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#5a9464';
      ctx.stroke();
    }

    ctx.restore();

    /* 右下角档位数字徽标（不靠画也能一眼读出档位） */
    if (showBadge && item >= 1 && item <= MAX_TIER) {
      var st = TIER_STYLE[item];
      var br = Math.max(7.2, sz * 0.145);
      drawBadge(ctx, cx + sz * 0.34, cy + sz * 0.33, br, item, st.badge, dark);
    }
  }

  /* ------------------------------------------------ 轻柔茶水间音效（仅站内声音开启时发声） */

  function playPlaceSound() {
    var ctx = MG.audio && MG.audio.ctx ? MG.audio.ctx() : null;
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t0);
      osc.frequency.exponentialRampToValueAtTime(145, t0 + 0.055);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.06, t0 + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.075);
    } catch (err) {}
  }

  function playMergeSound(newTier, chain) {
    var ctx = MG.audio && MG.audio.ctx ? MG.audio.ctx() : null;
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime;
      /* 五声音阶柔和上行 */
      var scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
      var baseIdx = Math.min(scale.length - 2, Math.max(0, (newTier || 2) - 2 + Math.min(2, (chain || 1) - 1)));
      var notes = newTier === 0 ? [523.25, 659.25, 783.99, 1046.5] : [scale[baseIdx], scale[baseIdx + 1]];
      for (var i = 0; i < notes.length; i++) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var at = t0 + i * 0.065;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i], at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.075, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 0.18);
      }
    } catch (err) {}
  }

  function playClothSound(wasted) {
    var ctx = MG.audio && MG.audio.ctx ? MG.audio.ctx() : null;
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(wasted ? 260 : 420, t0);
      osc.frequency.exponentialRampToValueAtTime(wasted ? 190 : 300, t0 + 0.09);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.045, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    } catch (err) {}
  }

  function playHoldSound() {
    var ctx = MG.audio && MG.audio.ctx ? MG.audio.ctx() : null;
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, t0);
      osc.frequency.exponentialRampToValueAtTime(620, t0 + 0.045);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.045, t0 + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.065);
    } catch (err) {}
  }

  /* ------------------------------------------------ 本地模式/每日成绩缓存 */

  var SAVE_KEY = 'mg.refill.v1';
  var preferredMode = 'classic';

  function loadRefillStore() {
    var def = { dailyBest: {} };
    try {
      var raw = w.localStorage.getItem(SAVE_KEY);
      if (!raw) return def;
      var p = JSON.parse(raw);
      if (p && p.dailyBest && typeof p.dailyBest === 'object') def.dailyBest = p.dailyBest;
    } catch (err) {}
    return def;
  }

  function saveDailyBest(dateKey, score) {
    if (!dateKey) return score;
    var st = loadRefillStore();
    var prev = st.dailyBest[dateKey] || 0;
    var best = Math.max(prev, score);
    st.dailyBest[dateKey] = best;
    try {
      var keys = Object.keys(st.dailyBest).sort();
      if (keys.length > 35) {
        for (var i = 0; i < keys.length - 35; i++) delete st.dailyBest[keys[i]];
      }
      w.localStorage.setItem(SAVE_KEY, JSON.stringify(st));
    } catch (err) {}
    return best;
  }

  /* ------------------------------------------------ 游戏注册 */

  if (!MG.register) return;

  MG.register({
    id: 'refill',
    name: '续杯合成',
    icon: '☕',
    accent: '#b07d56',
    tagline: '茶水间台面上的慢节奏合成。把三杯一样的饮品凑在一起，从白开水一路续成下午茶套餐。',
    tags: ['合成', '策略'],
    duration: '约 3 分钟',
    howto: '点击空杯垫放上当前饮品，三杯及以上上下左右相邻的同级饮品会合成一杯更高档的饮品并可连锁升级；三套 8 级下午茶相连会清空台面拿大奖。每回合可用保温杯位暂存或交换一次，每局可撤销一步。偶尔刷出的抹布可以擦掉任意一杯。',
    controls: [
      ['点击 / 轻点', '放置饮品（手机首点预览、再点落子）'],
      ['E / 空格', '保温杯位暂存 / 交换'],
      ['Z', '撤销上一步（每局 1 次）'],
      ['R', '重新开局'],
      ['P', '暂停']
    ],

    mount: function (stage, host) {
      var isHubDaily = !!(MG.shell && MG.shell.isDaily && MG.shell.isDaily());
      var initialMode = isHubDaily ? 'daily' : preferredMode;

      var S = {
        running: false,
        mode: initialMode,
        dateKey: MG.dailyKey ? MG.dailyKey() : '',
        game: null,
        hoverIdx: -1,
        armedIdx: -1,
        lastPointerType: 'mouse',
        /* 动画队列与粒子 */
        mergeAnims: [],   /* { step, start, dur, soundPlayed } */
        settleAnim: null, /* { idx, start, dur } */
        wipeAnim: null,   /* { idx, tier, start, dur } */
        puffs: [],        /* 轻柔热气团 */
        floats: [],       /* 浮动的加分字 */
        raf: 0,
        timers: [],
        menuOpen: false,
        overReported: false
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

      /* ---------- DOM 结构 ---------- */
      var root = MG.h('div', 'rf-wrap');

      /* 1. 顶部模式栏 + 状态提示 */
      var topBar = MG.h('div', 'rf-top');
      var modeGroup = MG.h('div', 'rf-modes');
      var btnClassic = MG.h('button', 'rf-tab', MG.t('g.refill.modeClassic'));
      btnClassic.type = 'button';
      var btnDaily = MG.h('button', 'rf-tab', MG.t('g.refill.modeDaily'));
      btnDaily.type = 'button';
      modeGroup.appendChild(btnClassic);
      modeGroup.appendChild(btnDaily);

      var statusEl = MG.h('div', 'rf-status', '');

      var btnMenu = MG.h('button', 'rf-menu-btn', MG.t('g.refill.menu'));
      btnMenu.type = 'button';
      btnMenu.title = MG.t('g.refill.menuTip');

      topBar.appendChild(modeGroup);
      topBar.appendChild(statusEl);
      topBar.appendChild(btnMenu);

      /* 2. 保温杯位 + 当前饮品 + 下一杯托盘 */
      var tray = MG.h('div', 'rf-tray');

      var holdBtn = MG.h('button', 'rf-slot rf-hold');
      holdBtn.type = 'button';
      var holdHead = MG.h('span', 'rf-slot-k', MG.t('g.refill.hold'));
      var holdCv = document.createElement('canvas');
      holdCv.className = 'rf-mini-cv';
      var holdName = MG.h('span', 'rf-slot-name', '');
      holdBtn.appendChild(holdHead);
      holdBtn.appendChild(holdCv);
      holdBtn.appendChild(holdName);

      var curCard = MG.h('div', 'rf-slot rf-cur');
      var curHead = MG.h('span', 'rf-slot-k', MG.t('g.refill.current'));
      var curCv = document.createElement('canvas');
      curCv.className = 'rf-mini-cv';
      var curName = MG.h('span', 'rf-slot-name', '');
      curCard.appendChild(curHead);
      curCard.appendChild(curCv);
      curCard.appendChild(curName);

      var nextCard = MG.h('div', 'rf-slot rf-next');
      var nextHead = MG.h('span', 'rf-slot-k', MG.t('g.refill.next'));
      var nextCv = document.createElement('canvas');
      nextCv.className = 'rf-mini-cv';
      var nextName = MG.h('span', 'rf-slot-name', '');
      nextCard.appendChild(nextHead);
      nextCard.appendChild(nextCv);
      nextCard.appendChild(nextName);

      tray.appendChild(holdBtn);
      tray.appendChild(curCard);
      tray.appendChild(nextCard);

      /* 3. 主 5×5 茶水间台面画布 */
      var canvasWrap = MG.h('div', 'rf-canvas-wrap');
      var canvas = document.createElement('canvas');
      canvas.className = 'rf-canvas';
      canvasWrap.appendChild(canvas);

      /* 4. 底部工具条（撤销 + 重开） */
      var botBar = MG.h('div', 'rf-bar');
      var btnUndo = MG.h('button', 'btn ghost rf-btn', '');
      btnUndo.type = 'button';
      var btnRestart = MG.h('button', 'btn ghost rf-btn', MG.t('g.refill.restart'));
      btnRestart.type = 'button';
      btnRestart.title = MG.t('g.refill.restartTip');
      botBar.appendChild(btnUndo);
      botBar.appendChild(btnRestart);

      root.appendChild(topBar);
      root.appendChild(tray);
      root.appendChild(canvasWrap);
      root.appendChild(botBar);

      /* 饮品图鉴浮层（展示 1–8 档及抹布） */
      var drawer = MG.h('div', 'rf-drawer');
      drawer.hidden = true;
      var drawerCard = MG.h('div', 'rf-drawer-card');
      var drawerHead = MG.h('div', 'rf-drawer-head');
      var drawerTitle = MG.h('h4', null, MG.t('g.refill.menuTitle'));
      var drawerClose = MG.h('button', 'rf-close', '✕');
      drawerClose.type = 'button';
      drawerClose.setAttribute('aria-label', MG.t('g.refill.close'));
      drawerClose.addEventListener('click', function () { closeMenu(); });
      drawerHead.appendChild(drawerTitle);
      drawerHead.appendChild(drawerClose);
      var menuGrid = MG.h('div', 'rf-menu-grid');
      var menuNote = MG.h('p', 'rf-menu-note', MG.t('g.refill.menuNote'));
      drawerCard.appendChild(drawerHead);
      drawerCard.appendChild(menuGrid);
      drawerCard.appendChild(menuNote);
      drawer.appendChild(drawerCard);
      drawer.addEventListener('click', function (e) { if (e.target === drawer) closeMenu(); });
      root.appendChild(drawer);

      stage.appendChild(root);

      /* ---------- 初始化与重置 ---------- */

      function newGame(mode) {
        clearTimers();
        S.mode = isHubDaily ? 'daily' : (mode || S.mode || 'classic');
        if (!isHubDaily) preferredMode = S.mode;
        S.dateKey = MG.dailyKey ? MG.dailyKey() : '';
        var seed = S.mode === 'daily' ? dailySeedFromKey(S.dateKey) : randomSeed();
        S.game = createGameState(seed, S.mode);
        S.hoverIdx = -1;
        S.armedIdx = -1;
        S.mergeAnims = [];
        S.settleAnim = null;
        S.wipeAnim = null;
        S.puffs = [];
        S.floats = [];
        S.overReported = false;
        closeMenu();
        host.score(0);
        paintChrome();
        hud();
        scheduleDraw();
      }

      /* ---------- 托盘小画布绘制 ---------- */

      function drawMiniCanvas(cv, item, sizePx) {
        var dpr = Math.min(w.devicePixelRatio || 1, 2);
        var px = Math.round(sizePx * dpr);
        if (cv.width !== px || cv.height !== px) {
          cv.width = px;
          cv.height = px;
        }
        cv.style.width = sizePx + 'px';
        cv.style.height = sizePx + 'px';
        var ctx = cv.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, sizePx, sizePx);

        var dark = !!(MG.theme && MG.theme.dark);
        if (!item) {
          /* 空保温杯位虚线圆 */
          ctx.beginPath();
          ctx.arc(sizePx / 2, sizePx / 2, sizePx * 0.34, 0, Math.PI * 2);
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = dark ? 'rgba(210,200,185,0.28)' : 'rgba(95,78,60,0.28)';
          ctx.stroke();
          ctx.setLineDash([]);
          return;
        }
        drawItem(ctx, item, sizePx / 2, sizePx / 2, sizePx * 0.88, dark, item > 0);
      }

      /* ---------- 界面同步 ---------- */

      function activePreviewIdx() {
        if (!S.running || !S.game || S.game.gameOver || S.menuOpen) return -1;
        if (S.armedIdx >= 0) return S.armedIdx;
        return S.hoverIdx;
      }

      function updateStatusText() {
        if (!S.game) return;
        statusEl.className = 'rf-status';
        var pidx = activePreviewIdx();
        if (pidx >= 0) {
          var pv = previewPlacement(S.game, pidx);
          if (pv.valid) {
            if (pv.isCloth) {
              if (pv.wasted) {
                statusEl.textContent = MG.t('g.refill.warnClothEmpty');
                statusEl.classList.add('warn');
              } else {
                var wipeLabel = MG.t('g.refill.clothWipe', { drink: itemName(pv.wipeTier) });
                statusEl.textContent = S.armedIdx >= 0 ? (wipeLabel + ' · ' + MG.t('g.refill.tapAgain')) : wipeLabel;
                statusEl.classList.add('accent');
              }
              return;
            }
            if (pv.willMerge) {
              var msg;
              if (pv.resultTier === 0) {
                msg = MG.t('g.refill.prevClear8', { pts: MG.fmtScore(pv.points) });
              } else if (pv.chains > 1) {
                msg = MG.t('g.refill.prevChain', {
                  n: pv.chains,
                  drink: itemName(pv.resultTier),
                  pts: MG.fmtScore(pv.points)
                });
              } else {
                msg = MG.t('g.refill.prevMerge', {
                  drink: itemName(pv.resultTier),
                  pts: MG.fmtScore(pv.points)
                });
              }
              statusEl.textContent = S.armedIdx >= 0 ? (msg + ' · ' + MG.t('g.refill.tapAgain')) : msg;
              statusEl.classList.add('accent');
              return;
            }
            if (S.armedIdx >= 0) {
              statusEl.textContent = MG.t('g.refill.tapConfirm', { drink: itemName(S.game.current) });
              return;
            }
          }
        }
        if (S.mode === 'daily') {
          statusEl.textContent = MG.t('g.refill.dailyTag', { date: (S.dateKey || '').slice(5) });
        } else {
          statusEl.textContent = MG.t('g.refill.idleHint');
        }
      }

      function paintChrome() {
        var g = S.game;
        if (!g) return;
        var isClassic = S.mode === 'classic';
        btnClassic.classList.toggle('on', isClassic);
        btnDaily.classList.toggle('on', !isClassic);
        btnClassic.disabled = isHubDaily;
        btnClassic.textContent = MG.t('g.refill.modeClassic');
        btnDaily.textContent = MG.t('g.refill.modeDaily');
        btnMenu.textContent = MG.t('g.refill.menu');
        btnMenu.title = MG.t('g.refill.menuTip');

        holdHead.textContent = MG.t('g.refill.hold');
        curHead.textContent = MG.t('g.refill.current');
        nextHead.textContent = MG.t('g.refill.next');

        holdName.textContent = g.hold ? itemName(g.hold) : MG.t('g.refill.holdEmpty');
        curName.textContent = itemName(g.current);
        nextName.textContent = itemName(g.next);

        var miniSz = (root.clientWidth && root.clientWidth < 420) ? 38 : 44;
        drawMiniCanvas(holdCv, g.hold, miniSz);
        drawMiniCanvas(curCv, g.current, miniSz);
        drawMiniCanvas(nextCv, g.next, miniSz);

        var active = S.running && !g.gameOver;
        holdBtn.disabled = !active || g.holdUsedThisTurn;
        holdBtn.classList.toggle('used', g.holdUsedThisTurn);
        holdBtn.title = MG.t(g.holdUsedThisTurn ? 'g.refill.holdUsedTip' : 'g.refill.holdTip');

        btnUndo.textContent = MG.t('g.refill.undo', { n: g.undosLeft });
        btnUndo.title = MG.t('g.refill.undoTip');
        btnUndo.disabled = !active || g.undosLeft <= 0 || !g.undoSnap;

        btnRestart.textContent = MG.t('g.refill.restart');
        btnRestart.title = MG.t('g.refill.restartTip');
        btnRestart.disabled = !S.running || g.turns === 0;

        drawerTitle.textContent = MG.t('g.refill.menuTitle');
        menuNote.textContent = MG.t('g.refill.menuNote');

        updateStatusText();
      }

      function hud() {
        var g = S.game;
        if (!g) return;
        var m = {};
        m[MG.t('g.refill.hudTurns')] = g.turns;
        m[MG.t('g.refill.hudBestTier')] = g.bestTier > 0 ? ('Lv.' + g.bestTier + '/' + MAX_TIER) : '—';
        if (S.mode === 'daily' && !isHubDaily) {
          m[MG.t('g.refill.modeDaily')] = (S.dateKey || '').slice(5);
        }
        host.meta(m);
      }

      /* ---------- 饮品图鉴弹层 ---------- */

      function renderMenuGrid() {
        menuGrid.textContent = '';
        var dark = !!(MG.theme && MG.theme.dark);
        var items = [1, 2, 3, 4, 5, 6, 7, 8, CLOTH];
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          var cell = MG.h('div', 'rf-mitem' + (it > 0 && S.game && S.game.bestTier >= it ? ' reached' : ''));
          var cv = document.createElement('canvas');
          cv.className = 'rf-mitem-cv';
          drawMiniCanvas(cv, it, 44);
          cell.appendChild(cv);
          cell.appendChild(MG.h('b', null, itemName(it)));
          var sub = it === CLOTH
            ? MG.t('g.refill.clothShort')
            : MG.t('g.refill.tierPts', { lv: it, pts: MG.fmtScore(TIER_VALUE[it] * 3) });
          cell.appendChild(MG.h('span', null, sub));
          menuGrid.appendChild(cell);
        }
        void dark;
      }

      function openMenu() {
        renderMenuGrid();
        drawer.hidden = false;
        S.menuOpen = true;
        updateStatusText();
      }

      function closeMenu() {
        drawer.hidden = true;
        S.menuOpen = false;
        updateStatusText();
      }

      /* ---------- 动作处理 ---------- */

      function snapAnimations() {
        S.mergeAnims = [];
        S.settleAnim = null;
        S.wipeAnim = null;
      }

      function spawnSteamPuffs(idx, count, color) {
        var now = performance.now();
        for (var i = 0; i < count; i++) {
          S.puffs.push({
            idx: idx,
            dx: (i - (count - 1) / 2) * 10 + (Math.random() - 0.5) * 6,
            dy: (Math.random() - 0.5) * 6,
            r: 5 + Math.random() * 5,
            start: now + i * 55,
            dur: 520 + Math.random() * 180,
            color: color || 'rgba(245,236,224,0.6)'
          });
        }
      }

      function spawnFloat(idx, text, delayMs, strong) {
        S.floats.push({
          idx: idx,
          text: text,
          strong: !!strong,
          start: performance.now() + (delayMs || 0),
          dur: 760
        });
      }

      function doHold() {
        if (!S.running || !S.game || S.game.gameOver || S.menuOpen) return;
        snapAnimations();
        var res = applyHold(S.game);
        if (!res.ok) return;
        S.armedIdx = -1;
        playHoldSound();
        paintChrome();
        hud();
        scheduleDraw();
        if (S.game.gameOver) triggerGameOver();
      }

      function doUndo() {
        if (!S.running || !S.game || S.game.gameOver || S.menuOpen) return;
        snapAnimations();
        var res = applyUndo(S.game);
        if (!res.ok) return;
        S.armedIdx = -1;
        S.puffs = [];
        S.floats = [];
        host.score(S.game.score);
        MG.audio.play('click');
        paintChrome();
        hud();
        scheduleDraw();
      }

      function doPlace(idx) {
        if (!S.running || !S.game || S.game.gameOver || S.menuOpen) return;
        snapAnimations();
        var res = applyPlacement(S.game, idx);
        if (!res.ok) return;

        S.armedIdx = -1;
        var now = performance.now();

        if (res.isCloth) {
          if (res.wasted) {
            playClothSound(true);
            spawnFloat(idx, MG.t('g.refill.clothWastedFloat'), 0, false);
          } else {
            playClothSound(false);
            S.wipeAnim = { idx: idx, tier: res.wipeTier, start: now, dur: 260 };
            spawnSteamPuffs(idx, 2, 'rgba(180,225,216,0.58)');
          }
        } else {
          playPlaceSound();
          if (res.steps.length === 0) {
            S.settleAnim = { idx: idx, start: now, dur: 170 };
          } else {
            var stepDur = 230;
            for (var i = 0; i < res.steps.length; i++) {
              var st = res.steps[i];
              S.mergeAnims.push({
                step: st,
                start: now + i * stepDur,
                dur: stepDur,
                soundPlayed: false
              });
              var txt = '+' + MG.fmtScore(st.points) + (st.chain > 1 ? ' ×' + st.chain : '');
              spawnFloat(idx, txt, i * stepDur + 120, st.chain > 1 || st.clearedMax);
              var puffCol = st.newTier > 0 ? TIER_STYLE[st.newTier].steam : 'rgba(248,220,165,0.72)';
              later((function (cIdx, col, cnt) {
                return function () { spawnSteamPuffs(cIdx, cnt, col); scheduleDraw(); };
              })(idx, puffCol, st.clearedMax ? 5 : 3), i * stepDur + 150);
            }
          }
        }

        host.score(S.game.score);
        /* 非 Hub 每日模式下，达成成就立即弹窗提示 */
        if (!isHubDaily && host.checkAch) {
          host.checkAch({
            bestTier: S.game.bestTier,
            turns: S.game.turns,
            mode: S.mode
          });
        }

        paintChrome();
        hud();
        scheduleDraw();

        if (res.gameOver) {
          var delay = res.steps.length ? res.steps.length * 240 + 260 : 320;
          later(function () { triggerGameOver(); }, delay);
        }
      }

      function triggerGameOver() {
        if (S.overReported || !S.game) return;
        S.overReported = true;
        var g = S.game;
        var sc = g.score;
        var bestTierName = g.bestTier > 0 ? itemName(g.bestTier) : '—';
        var note;

        if (S.mode === 'daily') {
          var dBest = saveDailyBest(S.dateKey, sc);
          note = MG.t('g.refill.noteDaily', {
            date: (S.dateKey || '').slice(5),
            drink: bestTierName,
            lv: g.bestTier,
            turns: g.turns,
            best: MG.fmtScore(dBest)
          });
        } else {
          note = MG.t('g.refill.noteClassic', {
            drink: bestTierName,
            lv: g.bestTier,
            turns: g.turns
          });
        }

        MG.audio.play('over');
        host.finish({
          score: sc,
          note: note,
          meta: {
            bestTier: g.bestTier,
            turns: g.turns,
            mode: S.mode
          }
        });
      }

      /* ---------- 按钮事件 ---------- */

      btnClassic.addEventListener('click', function () {
        if (isHubDaily || S.mode === 'classic') return;
        MG.audio.play('click');
        newGame('classic');
      });

      btnDaily.addEventListener('click', function () {
        if (S.mode === 'daily') return;
        MG.audio.play('click');
        newGame('daily');
      });

      btnMenu.addEventListener('click', function (e) {
        e.stopPropagation();
        MG.audio.play('click');
        if (S.menuOpen) closeMenu();
        else openMenu();
      });

      holdBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        doHold();
      });

      btnUndo.addEventListener('click', function (e) {
        e.stopPropagation();
        doUndo();
      });

      btnRestart.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!S.running) return;
        MG.audio.play('click');
        newGame(S.mode);
      });

      /* ---------- 坐标计算与 2D Canvas 绘制 ---------- */

      var geom = { w: 320, h: 320, dpr: 1, bx: 12, by: 12, board: 296, cell: 58, gap: 6, pad: 10 };

      function computeGeom() {
        var cw = Math.max(180, Math.round(canvasWrap.clientWidth || 320));
        var ch = Math.max(180, Math.round(canvasWrap.clientHeight || 320));
        var dpr = Math.min(w.devicePixelRatio || 1, 2);
        var pw = Math.round(cw * dpr);
        var ph = Math.round(ch * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        var outer = Math.max(4, Math.min(14, Math.min(cw, ch) * 0.024));
        var framePad = Math.max(8, Math.min(14, Math.min(cw, ch) * 0.03));
        var maxInner = Math.max(150, Math.min(cw, ch) - (outer + framePad) * 2);
        var gap = Math.max(5, Math.min(9, Math.round(maxInner * 0.022)));
        var cell = Math.floor((maxInner - gap * (GRID_SIZE - 1)) / GRID_SIZE);
        var inner = cell * GRID_SIZE + gap * (GRID_SIZE - 1);
        var board = inner + framePad * 2;
        geom = {
          w: cw, h: ch, dpr: dpr,
          fx: Math.round((cw - board) / 2),
          fy: Math.round((ch - board) / 2),
          board: board,
          bx: Math.round((cw - inner) / 2),
          by: Math.round((ch - inner) / 2),
          inner: inner,
          cell: cell,
          gap: gap,
          pad: framePad
        };
      }

      function cellRect(idx) {
        var r = (idx / GRID_SIZE) | 0;
        var c = idx - r * GRID_SIZE;
        var x = geom.bx + c * (geom.cell + geom.gap);
        var y = geom.by + r * (geom.cell + geom.gap);
        return { x: x, y: y, cx: x + geom.cell / 2, cy: y + geom.cell / 2, s: geom.cell };
      }

      function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
      function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

      function draw() {
        S.raf = 0;
        if (!S.game) return;
        computeGeom();
        var ctx = canvas.getContext('2d');
        ctx.setTransform(geom.dpr, 0, 0, geom.dpr, 0, 0);
        ctx.clearRect(0, 0, geom.w, geom.h);

        var dark = !!(MG.theme && MG.theme.dark);
        var now = performance.now();
        var needAnim = false;
        var g = S.game;

        /* 1. 茶水间木纹 / 层压台面底板 */
        var fx = geom.fx, fy = geom.fy, fw = geom.board, fh = geom.board;
        ctx.save();
        MG.roundRect(ctx, fx, fy, fw, fh, Math.max(14, geom.pad * 1.25));
        var grad = ctx.createLinearGradient(fx, fy, fx, fy + fh);
        if (dark) {
          grad.addColorStop(0, '#2a241f');
          grad.addColorStop(1, '#211c18');
        } else {
          grad.addColorStop(0, '#e3d4be');
          grad.addColorStop(1, '#d7c4a9');
        }
        ctx.fillStyle = grad;
        ctx.fill();

        /* 极柔和的台面木纹细线条 */
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = dark ? 'rgba(255,238,215,0.032)' : 'rgba(115,82,48,0.055)';
        ctx.lineWidth = 1.2;
        for (var wy = fy + 16; wy < fy + fh; wy += 24) {
          ctx.beginPath();
          ctx.moveTo(fx, wy);
          ctx.bezierCurveTo(fx + fw * 0.35, wy - 3, fx + fw * 0.65, wy + 3, fx + fw, wy);
          ctx.stroke();
        }
        ctx.restore();

        /* 台面边框 */
        MG.roundRect(ctx, fx, fy, fw, fh, Math.max(14, geom.pad * 1.25));
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = dark ? '#3e342c' : '#c2ab8e';
        ctx.stroke();
        ctx.restore();

        /* 检查当前正在进行的合成动画步骤 */
        var activeMerge = null;
        var hiddenDuringMerge = {};
        if (S.mergeAnims.length) {
          while (S.mergeAnims.length && now >= S.mergeAnims[0].start + S.mergeAnims[0].dur) {
            S.mergeAnims.shift();
          }
          if (S.mergeAnims.length) {
            needAnim = true;
            var curM = S.mergeAnims[0];
            if (now >= curM.start) {
              activeMerge = curM;
              if (!curM.soundPlayed) {
                curM.soundPlayed = true;
                playMergeSound(curM.step.newTier, curM.step.chain);
              }
              hiddenDuringMerge[curM.step.targetIdx] = true;
            }
          }
        }

        /* 预览计算 */
        var pidx = activePreviewIdx();
        var pv = (pidx >= 0 && !activeMerge) ? previewPlacement(g, pidx) : { valid: false };
        var mergeSet = {};
        if (pv.valid && pv.willMerge) {
          for (var mi = 0; mi < pv.mergeCells.length; mi++) mergeSet[pv.mergeCells[mi]] = true;
        }

        /* 2. 25 个茶水间杯垫 */
        var coasterR = Math.max(8, Math.round(geom.cell * 0.2));
        for (var idx = 0; idx < CELL_COUNT; idx++) {
          var cr = cellRect(idx);
          var tier = g.board[idx];
          var isHover = (idx === pidx && pv.valid);
          var isMergeMember = !!mergeSet[idx];

          /* 杯垫阴影与底面 */
          ctx.save();
          MG.roundRect(ctx, cr.x, cr.y, cr.s, cr.s, coasterR);
          if (isMergeMember) {
            ctx.fillStyle = dark ? '#3e3326' : '#f4e8d2';
          } else if (tier > 0 && !hiddenDuringMerge[idx]) {
            ctx.fillStyle = dark ? TIER_STYLE[tier].tintD : TIER_STYLE[tier].tintL;
          } else {
            ctx.fillStyle = dark ? '#1f1b18' : '#efe7da';
          }
          ctx.fill();

          /* 内嵌圆杯垫暗纹 */
          ctx.beginPath();
          ctx.arc(cr.cx, cr.cy, cr.s * 0.37, 0, Math.PI * 2);
          ctx.strokeStyle = dark ? 'rgba(240,220,195,0.08)' : 'rgba(130,98,66,0.12)';
          ctx.lineWidth = 1;
          ctx.stroke();

          /* 边框与预览高亮 */
          MG.roundRect(ctx, cr.x, cr.y, cr.s, cr.s, coasterR);
          if (isMergeMember) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = dark ? '#d4a36a' : '#b07d56';
            ctx.stroke();
          } else if (isHover && pv.isCloth) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = pv.wasted
              ? (dark ? '#d49a42' : '#c68328')
              : (dark ? '#d97d76' : '#c25e57');
            ctx.stroke();
          } else if (isHover) {
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = dark ? 'rgba(218,176,128,0.72)' : 'rgba(162,112,72,0.72)';
            ctx.stroke();
          } else {
            ctx.lineWidth = 1;
            ctx.strokeStyle = dark ? '#352d26' : '#cfbda5';
            ctx.stroke();
          }
          ctx.restore();
        }

        /* 3. 棋盘上的静态饮品 */
        for (var i = 0; i < CELL_COUNT; i++) {
          var t = g.board[i];
          if (t <= 0 || hiddenDuringMerge[i]) continue;
          var r2 = cellRect(i);
          var scale = 1;
          if (S.settleAnim && S.settleAnim.idx === i) {
            var st = (now - S.settleAnim.start) / S.settleAnim.dur;
            if (st < 1) {
              needAnim = true;
              scale = 0.85 + 0.15 * easeOutCubic(Math.max(0, st));
            } else {
              S.settleAnim = null;
            }
          }
          ctx.save();
          if (scale !== 1) {
            ctx.translate(r2.cx, r2.cy);
            ctx.scale(scale, scale);
            ctx.translate(-r2.cx, -r2.cy);
          }
          /* 若正在用抹布悬停此杯，略微降低不透明度提示将被擦掉 */
          if (pidx === i && pv.valid && pv.isCloth && !pv.wasted) {
            ctx.globalAlpha = 0.52;
          }
          drawItem(ctx, t, r2.cx, r2.cy, r2.s * 0.84, dark, true);
          ctx.restore();
        }

        /* 4. 抹布擦除动画 */
        if (S.wipeAnim) {
          var wt = (now - S.wipeAnim.start) / S.wipeAnim.dur;
          if (wt < 1) {
            needAnim = true;
            var wr = cellRect(S.wipeAnim.idx);
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - wt * 1.25);
            drawItem(ctx, S.wipeAnim.tier, wr.cx, wr.cy, wr.s * 0.84, dark, false);
            ctx.restore();
            ctx.save();
            var swing = Math.sin(wt * Math.PI * 2.5) * wr.s * 0.16;
            ctx.globalAlpha = Math.min(1, (1 - wt) * 1.6);
            drawItem(ctx, CLOTH, wr.cx + swing, wr.cy, wr.s * 0.78, dark, false);
            ctx.restore();
          } else {
            S.wipeAnim = null;
          }
        }

        /* 5. 合成滑入动画（柔和向落子格聚拢） */
        if (activeMerge) {
          var mt = Math.max(0, Math.min(1, (now - activeMerge.start) / activeMerge.dur));
          var e = easeInOutCubic(mt);
          var step = activeMerge.step;
          var dst = cellRect(step.targetIdx);
          for (var ci = 0; ci < step.cells.length; ci++) {
            var src = cellRect(step.cells[ci]);
            var x = src.cx + (dst.cx - src.cx) * e;
            var y = src.cy + (dst.cy - src.cy) * e;
            ctx.save();
            ctx.globalAlpha = Math.max(0.15, 1 - mt * 0.72);
            drawItem(ctx, step.tier, x, y, dst.s * (0.84 - 0.12 * e), dark, false);
            ctx.restore();
          }
          if (mt > 0.55 && step.newTier > 0) {
            var nt = (mt - 0.55) / 0.45;
            var nScale = 0.78 + 0.22 * easeOutCubic(nt);
            ctx.save();
            ctx.translate(dst.cx, dst.cy);
            ctx.scale(nScale, nScale);
            ctx.globalAlpha = Math.min(1, nt * 1.3);
            drawItem(ctx, step.newTier, 0, 0, dst.s * 0.84, dark, true);
            ctx.restore();
          }
        }

        /* 6. 落子预览幽灵（悬停或触屏首点） */
        if (pidx >= 0 && pv.valid) {
          var pr = cellRect(pidx);
          ctx.save();
          if (pv.isCloth) {
            ctx.globalAlpha = 0.78;
            drawItem(ctx, CLOTH, pr.cx, pr.cy, pr.s * 0.76, dark, false);
          } else {
            ctx.globalAlpha = pv.willMerge ? 0.65 : 0.48;
            drawItem(ctx, g.current, pr.cx, pr.cy, pr.s * 0.82, dark, true);
            /* 若会合成，在左上角标出合成后的目标档位小徽章 */
            if (pv.willMerge) {
              ctx.globalAlpha = 0.96;
              var label = pv.resultTier > 0 ? ('→' + pv.resultTier) : '★';
              var pillW = Math.max(24, pr.s * 0.44);
              var pillH = Math.max(15, pr.s * 0.25);
              var px = pr.x + 3;
              var py = pr.y + 3;
              MG.roundRect(ctx, px, py, pillW, pillH, pillH / 2);
              ctx.fillStyle = pv.resultTier > 0 ? TIER_STYLE[pv.resultTier].badge : '#c89236';
              ctx.fill();
              ctx.font = '700 ' + Math.round(pillH * 0.7) + 'px system-ui,-apple-system,sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillStyle = '#ffffff';
              ctx.fillText(label, px + pillW / 2, py + pillH / 2 + 0.5);
            }
          }
          ctx.restore();
        }

        /* 7. 轻柔热气上升粒子 */
        for (var pi = S.puffs.length - 1; pi >= 0; pi--) {
          var pf = S.puffs[pi];
          var pt = (now - pf.start) / pf.dur;
          if (pt < 0) { needAnim = true; continue; }
          if (pt >= 1) { S.puffs.splice(pi, 1); continue; }
          needAnim = true;
          var pcr = cellRect(pf.idx);
          var py2 = pcr.cy - 6 - pt * (pcr.s * 0.42) + pf.dy;
          var px2 = pcr.cx + pf.dx + Math.sin(pt * Math.PI * 2) * 3;
          ctx.save();
          ctx.globalAlpha = (1 - pt) * 0.72;
          ctx.beginPath();
          ctx.arc(px2, py2, pf.r * (0.7 + pt * 0.8), 0, Math.PI * 2);
          ctx.fillStyle = pf.color;
          ctx.fill();
          ctx.restore();
        }

        /* 8. 柔和浮动加分提示 */
        for (var fi = S.floats.length - 1; fi >= 0; fi--) {
          var fl = S.floats[fi];
          var ft = (now - fl.start) / fl.dur;
          if (ft < 0) { needAnim = true; continue; }
          if (ft >= 1) { S.floats.splice(fi, 1); continue; }
          needAnim = true;
          var fcr = cellRect(fl.idx);
          var fy2 = fcr.cy - fcr.s * 0.22 - easeOutCubic(ft) * 24;
          var fSize = Math.max(12, Math.round(fcr.s * (fl.strong ? 0.25 : 0.21)));
          ctx.save();
          ctx.globalAlpha = ft < 0.7 ? 1 : (1 - (ft - 0.7) / 0.3);
          ctx.font = '700 ' + fSize + 'px system-ui,-apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3;
          ctx.strokeStyle = dark ? 'rgba(20,18,16,0.85)' : 'rgba(255,250,242,0.92)';
          ctx.strokeText(fl.text, fcr.cx, fy2);
          ctx.fillStyle = fl.strong ? (dark ? '#f0c46c' : '#9c5a20') : (dark ? '#e8d8c4' : '#5e3c22');
          ctx.fillText(fl.text, fcr.cx, fy2);
          ctx.restore();
        }

        if (needAnim) scheduleDraw();
      }

      function scheduleDraw() {
        if (!S.raf) S.raf = requestAnimationFrame(draw);
      }

      /* ---------- 交互：桌面悬停预览 + 触屏首点预览再点落子 ---------- */

      function pointerToCell(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return -1;
        var x = (e.clientX - rect.left) * (geom.w / rect.width);
        var y = (e.clientY - rect.top) * (geom.h / rect.height);
        var stride = geom.cell + geom.gap;
        var rx = x - geom.bx;
        var ry = y - geom.by;
        if (rx < 0 || ry < 0) return -1;
        var c = Math.floor(rx / stride);
        var r = Math.floor(ry / stride);
        if (c < 0 || c >= GRID_SIZE || r < 0 || r >= GRID_SIZE) return -1;
        /* 留一点边缘宽容度，在格子内即可 */
        var inX = rx - c * stride;
        var inY = ry - r * stride;
        if (inX > geom.cell + geom.gap * 0.5 || inY > geom.cell + geom.gap * 0.5) return -1;
        return r * GRID_SIZE + c;
      }

      var offMove = MG.on(canvas, 'pointermove', function (e) {
        if (!S.running || !S.game || S.game.gameOver || S.menuOpen) return;
        if (e.pointerType !== 'mouse') return;
        S.lastPointerType = 'mouse';
        var idx = pointerToCell(e);
        if (idx !== S.hoverIdx) {
          S.hoverIdx = idx;
          var pv = idx >= 0 ? previewPlacement(S.game, idx) : { valid: false };
          canvas.style.cursor = pv.valid ? 'pointer' : '';
          updateStatusText();
          scheduleDraw();
        }
      });

      var offLeave = MG.on(canvas, 'pointerleave', function () {
        if (S.hoverIdx !== -1) {
          S.hoverIdx = -1;
          canvas.style.cursor = '';
          updateStatusText();
          scheduleDraw();
        }
      });

      var offDown = MG.on(canvas, 'pointerdown', function (e) {
        if (!S.running || !S.game || S.game.gameOver || S.menuOpen) return;
        if (e.button && e.button !== 0) return;
        var idx = pointerToCell(e);
        if (idx < 0) {
          if (S.armedIdx !== -1) {
            S.armedIdx = -1;
            updateStatusText();
            scheduleDraw();
          }
          return;
        }
        var pv = previewPlacement(S.game, idx);
        if (!pv.valid) {
          if (S.armedIdx !== -1) {
            S.armedIdx = -1;
            updateStatusText();
            scheduleDraw();
          }
          return;
        }

        e.preventDefault();
        if (e.pointerType === 'mouse') {
          S.lastPointerType = 'mouse';
          S.armedIdx = -1;
          doPlace(idx);
        } else {
          /* 触屏：第一次点选预览，点同一格落子，点另一格移动预览 */
          S.lastPointerType = e.pointerType || 'touch';
          S.hoverIdx = -1;
          if (S.armedIdx === idx) {
            doPlace(idx);
          } else {
            S.armedIdx = idx;
            MG.audio.play('tick');
            updateStatusText();
            scheduleDraw();
          }
        }
      });

      /* 键盘快捷键 */
      var offKey = MG.on(document, 'keydown', function (e) {
        if (!S.running || !S.game) return;
        if (document.body.classList.contains('faking')) return;
        if (e.target && e.target.closest && e.target.closest('input, textarea')) return;

        var k = e.key;
        if (S.menuOpen) {
          if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
          return;
        }
        if (S.game.gameOver) return;

        if ((e.metaKey || e.ctrlKey) && (k === 'z' || k === 'Z')) {
          e.preventDefault(); e.stopPropagation(); doUndo(); return;
        }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (k === 'z' || k === 'Z') { e.preventDefault(); e.stopPropagation(); doUndo(); return; }
        if (k === 'e' || k === 'E' || k === ' ' || k === 'Spacebar') {
          if (e.target && e.target.closest && e.target.closest('button, a')) return;
          e.preventDefault(); e.stopPropagation(); doHold(); return;
        }
        if (k === 'r' || k === 'R') {
          e.preventDefault(); e.stopPropagation();
          if (S.game.turns > 0) { MG.audio.play('click'); newGame(S.mode); }
        }
      }, true);

      /* 主题与语言切换实时重绘 */
      var docObs = null;
      if (w.MutationObserver) {
        docObs = new w.MutationObserver(function () {
          paintChrome();
          hud();
          if (S.menuOpen) renderMenuGrid();
          scheduleDraw();
        });
        docObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-lang'] });
      }

      /* 容器尺寸 / 全屏自适应 */
      var offResize;
      if (w.ResizeObserver) {
        var ro = new w.ResizeObserver(function () {
          paintChrome();
          scheduleDraw();
        });
        ro.observe(canvasWrap);
        offResize = function () { ro.disconnect(); };
      } else {
        offResize = MG.on(w, 'resize', function () { paintChrome(); scheduleDraw(); });
      }

      /* 开始与结束面板附加选项：切换「经典」/「每日」 */
      function panelExtra() {
        if (isHubDaily) return null;
        var box = MG.h('div', 'cb-start-pick');
        box.appendChild(MG.h('span', 'cb-start-label', MG.t('g.refill.pickMode')));
        var bCl = MG.h('button', 'sling-cp-btn' + (S.mode === 'classic' ? ' on' : ''), MG.t('g.refill.modeClassic'));
        bCl.type = 'button';
        var bDy = MG.h('button', 'sling-cp-btn' + (S.mode === 'daily' ? ' on' : ''), MG.t('g.refill.startDaily'));
        bDy.type = 'button';
        function pick(m) {
          S.mode = m;
          preferredMode = m;
          bCl.classList.toggle('on', m === 'classic');
          bDy.classList.toggle('on', m === 'daily');
          if (!S.running && !S.overReported) newGame(m);
        }
        bCl.addEventListener('click', function () { pick('classic'); });
        bDy.addEventListener('click', function () { pick('daily'); });
        box.appendChild(bCl);
        box.appendChild(bDy);
        return box;
      }

      /* 初始盘面 */
      newGame(initialMode);

      return {
        panelExtra: panelExtra,
        start: function () {
          S.running = true;
          paintChrome();
          hud();
          scheduleDraw();
        },
        pause: function () {
          S.running = false;
          S.hoverIdx = -1;
          S.armedIdx = -1;
          paintChrome();
          scheduleDraw();
        },
        resume: function () {
          S.running = true;
          paintChrome();
          hud();
          scheduleDraw();
        },
        destroy: function () {
          S.running = false;
          clearTimers();
          if (S.raf) cancelAnimationFrame(S.raf);
          offMove(); offLeave(); offDown(); offKey(); offResize();
          if (docObs) docObs.disconnect();
        }
      };
    }
  });
})(window);
