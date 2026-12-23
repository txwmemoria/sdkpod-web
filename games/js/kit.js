/* =========================================================================
   小游戏 · 公用小工具
   新的 DOM 小游戏共用：计时、底部按钮条、开始面板里的选项、本机进度、每日模式。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;
  var kit = (MG.kit = {});

  /** 计时器：暂停时不走。onTick 每秒一次 */
  kit.clock = function (onTick) {
    var ms = 0, mark = 0, tick = 0;
    function total() { return ms + (mark ? Date.now() - mark : 0); }
    return {
      start: function () { ms = 0; mark = Date.now(); clearInterval(tick); tick = setInterval(onTick, 1000); },
      pause: function () { ms = total(); mark = 0; clearInterval(tick); },
      resume: function () { if (!mark) { mark = Date.now(); clearInterval(tick); tick = setInterval(onTick, 1000); } },
      stop: function () { ms = total(); mark = 0; clearInterval(tick); },
      secs: function () { return Math.round(total() / 1000); },
      text: function () { return MG.fmtClock(total()); }
    };
  };

  /** 底部按钮条 */
  kit.bar = function (stage) {
    var bar = MG.h('div', 'sol-bar kit-bar');
    stage.appendChild(bar);
    return {
      el: bar,
      add: function (label, title, fn) {
        var b = MG.h('button', 'btn ghost sol-btn', label);
        b.type = 'button';
        if (title) b.title = title;
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          fn(b);
          b.blur(); /* 焦点还给游戏，空格 / 字母键才不会又点到按钮 */
        });
        bar.appendChild(b);
        return b;
      }
    };
  };

  /** 开始 / 结束面板里的一排选项：items = [{ v, t }] */
  kit.pick = function (label, items, cur, onPick) {
    var box = MG.h('div', 'cb-start-pick');
    if (label) box.appendChild(MG.h('span', 'cb-start-label', label));
    var btns = items.map(function (it) {
      var b = MG.h('button', 'sling-cp-btn' + (it.v === cur ? ' on' : ''), it.t);
      b.type = 'button';
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.classList.toggle('on', x === b); });
        onPick(it.v);
      });
      box.appendChild(b);
      return b;
    });
    return box;
  };

  kit.isDaily = function () { return !!(MG.shell && MG.shell.isDaily && MG.shell.isDaily()); };

  /** 每日模式出题前调用：保证同一天、同一款游戏拿到同一道题 */
  kit.seedDaily = function () { if (kit.isDaily()) MG.setSeed(MG.dailySeed()); };

  /** 「随便玩 / 今日一题」切换：换模式就是换网址，沿用外壳已有的 ?daily=1 */
  kit.dailyPick = function () {
    var daily = kit.isDaily();
    return kit.pick(MG.t('kit.mode'), [
      { v: false, t: MG.t('kit.free') },
      { v: true, t: MG.t('kit.daily') }
    ], daily, function (v) {
      if (v !== daily) w.location.href = w.location.pathname + (v ? '?daily=1' : '');
    });
  };

  kit.load = function (key, fallback) {
    try {
      var o = JSON.parse(w.localStorage.getItem(key) || 'null');
      return o && typeof o === 'object' ? o : fallback;
    } catch (e) { return fallback; }
  };
  kit.save = function (key, o) {
    try { w.localStorage.setItem(key, JSON.stringify(o)); } catch (e) { /* 隐私模式：不落盘 */ }
  };

  kit.shuffle = function (a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = MG.randInt(0, i), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  };
})(window);
