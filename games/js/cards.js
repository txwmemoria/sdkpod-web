/* =========================================================================
   小游戏 · 公用纸牌
   牌面画法（接龙、空当接龙共用）+ 一张 DOM 牌桌（空当接龙用）：
   52 张牌各是一个绝对定位的小画布，挪牌只改 transform，由 CSS 过渡负责缓动。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
  var SERIF = 'Georgia,"Songti SC","Noto Serif SC",serif';
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  /* 牌 id 0..51：花色 = id / 13（0♠ 1♥ 2♣ 3♦），点数 = id % 13 + 1 */
  function suitOf(id) { return (id / 13) | 0; }
  function rankOf(id) { return id % 13 + 1; }
  function redOf(id) { return suitOf(id) % 2 === 1; }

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

  /* 在 W×H 的画布上画一张正面；res 是像素比，R 是圆角 */
  function drawFace(c, id, W, H, R, res, P) {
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
  }

  /* ------------------------------------------------------------ DOM 牌桌 */
  /*
   * opts:
   *   layout(W, H) → { cw, ch }          尺寸变化时重新算
   *   targets()    → 52 个 { x, y, z }    每张牌该在哪
   *   slots()      → [{ x, y, suit }]     空位（suit 缺省就是普通空位）
   *   pick(id)     → 可以一起拿起来的牌 id 数组，拿不起来返回 null
   *   tap(id)      → 点一下
   *   drop(ids, x, y) → 放下，返回是否成功
   *   active()     → 现在能不能操作
   */
  function table(stage, opts) {
    var root = MG.h('div', 'ct-table');
    var slotBox = MG.h('div', 'ct-slots');
    root.appendChild(slotBox);
    stage.appendChild(root);
    var els = [], L = null, dark = MG.theme.dark, drag = null, glows = [], topZ = 0;
    var timers = [];

    for (var id = 0; id < 52; id++) {
      var el = document.createElement('canvas');
      el.className = 'ct-card';
      el.dataset.id = String(id);
      root.appendChild(el);
      els.push(el);
    }

    function place(el, x, y) { el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }

    function redraw() {
      L = opts.layout(Math.max(280, stage.clientWidth), Math.max(300, stage.clientHeight));
      dark = MG.theme.dark;
      var res = Math.min(w.devicePixelRatio || 1, 2);
      var P = palette(dark), W = Math.round(L.cw * res), H = Math.round(L.ch * res);
      var R = Math.max(4, L.cw * 0.09) * res;
      for (var i = 0; i < 52; i++) {
        els[i].width = W; els[i].height = H;
        els[i].style.width = L.cw + 'px'; els[i].style.height = L.ch + 'px';
        drawFace(els[i].getContext('2d'), i, W, H, R, res, P);
      }
      slotBox.textContent = '';
      opts.slots().forEach(function (s) {
        var cv = document.createElement('canvas');
        cv.className = 'ct-slot';
        cv.width = W; cv.height = H;
        cv.style.width = L.cw + 'px'; cv.style.height = L.ch + 'px';
        place(cv, s.x, s.y);
        var c = cv.getContext('2d');
        roundRect(c, 1.5 * res, 1.5 * res, W - 3 * res, H - 3 * res, R);
        c.fillStyle = P.slot; c.fill();
        c.setLineDash([5 * res, 4 * res]);
        c.lineWidth = Math.max(1, res * 1.2); c.strokeStyle = P.slotLine; c.stroke();
        c.fillStyle = P.slotLine;
        if (s.suit >= 0) suitPath(c, s.suit, W / 2, H / 2, W * 0.42);
        if (s.chair) {
          /* 临时工位：一把小椅子 */
          roundRect(c, W * 0.32, H * 0.3, W * 0.36, H * 0.2, W * 0.06); c.fill();
          roundRect(c, W * 0.27, H * 0.54, W * 0.46, H * 0.07, W * 0.03); c.fill();
          c.fillRect(W * 0.31, H * 0.61, W * 0.05, H * 0.11);
          c.fillRect(W * 0.64, H * 0.61, W * 0.05, H * 0.11);
        }
        slotBox.appendChild(cv);
      });
      refresh(true);
    }

    /* 把牌摆到该在的地方；delays[id] 毫秒后才动，用来一张张发牌 / 收牌 */
    function refresh(instant, delays) {
      if (!L) return;
      var T = opts.targets();
      root.classList.toggle('instant', !!instant);
      for (var i = 0; i < 52; i++) {
        var t = T[i], e = els[i];
        if (drag && drag.moved && drag.ids.indexOf(i) >= 0) continue;
        var moved = e._x !== t.x || e._y !== t.y;
        var d = (delays && delays[i]) || 0;
        e.style.transitionDelay = instant ? '0ms' : d + 'ms';
        if (moved && !instant) {
          /* 路上的牌压在别的牌上面，到位后再落回自己的层 */
          e.style.zIndex = String(1000 + (++topZ % 5000) + t.z);
          (function (e, z, stamp) {
            e._stamp = stamp;
            timers.push(setTimeout(function () { if (e._stamp === stamp) e.style.zIndex = String(z); }, d + 260));
          })(e, t.z, topZ);
        } else if (!moved && !instant && e.style.zIndex > 999) {
          /* 还在路上，别动它的层级 */
        } else {
          e._stamp = 0;
          e.style.zIndex = String(t.z);
        }
        e._x = t.x; e._y = t.y;
        place(e, t.x, t.y);
      }
      if (instant) { void root.offsetWidth; root.classList.remove('instant'); }
    }

    function shake(ids) {
      ids.forEach(function (i) {
        var e = els[i];
        e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope');
      });
    }

    function unglow() { glows.forEach(function (g) { g.remove(); }); glows = []; }
    function glow(rects, ms) {
      unglow();
      rects.forEach(function (r) {
        var g = MG.h('div', 'ct-glow');
        g.style.width = L.cw + 'px'; g.style.height = (r.h || L.ch) + 'px';
        place(g, r.x, r.y);
        root.appendChild(g);
        glows.push(g);
      });
      timers.push(setTimeout(unglow, ms || 1800));
    }

    function local(e) {
      var r = root.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    var offs = [
      MG.on(root, 'pointerdown', function (e) {
        if (drag || !opts.active() || e.button > 0) return;
        var c = e.target && e.target.closest ? e.target.closest('.ct-card') : null;
        if (!c) return;
        e.preventDefault();
        unglow();
        var id = Number(c.dataset.id), p = local(e);
        var ids = opts.pick(id);
        drag = { id: id, ids: ids || [], can: !!ids, pid: e.pointerId, sx: p.x, sy: p.y, moved: false };
        drag.ox = p.x - els[id]._x; drag.oy = p.y - els[id]._y;
        try { root.setPointerCapture(e.pointerId); } catch (err) {}
      }),
      MG.on(root, 'pointermove', function (e) {
        if (!drag || drag.pid !== e.pointerId || !drag.can) return;
        var p = local(e);
        if (!drag.moved && Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 7) {
          drag.moved = true;
          drag.ids.forEach(function (i, k) {
            els[i]._stamp = 0;
            els[i].classList.add('drag');
            els[i].style.transitionDelay = '0ms';
            els[i].style.zIndex = String(9000 + k);
          });
        }
        if (!drag.moved) return;
        drag.x = p.x - drag.ox; drag.y = p.y - drag.oy;
        drag.ids.forEach(function (i, k) { place(els[i], drag.x, drag.y + k * L.fu); });
      }),
      MG.on(root, 'pointerup', function (e) { end(e, false); }),
      MG.on(root, 'pointercancel', function (e) { end(e, true); })
    ];

    function end(e, cancel) {
      if (!drag || (e && drag.pid !== e.pointerId)) return;
      var d = drag;
      drag = null;
      if (d.moved) {
        d.ids.forEach(function (i) { els[i].classList.remove('drag'); els[i]._x = NaN; });
        void root.offsetWidth;
        if (cancel || !opts.active() || !opts.drop(d.ids, d.x, d.y)) {
          if (!cancel) MG.audio.play('bad');
          refresh();
        }
      } else if (!cancel && opts.active()) opts.tap(d.id);
    }

    var ro = w.ResizeObserver ? new w.ResizeObserver(redraw) : null;
    if (ro) ro.observe(stage);
    var offResize = ro ? function () { ro.disconnect(); } : MG.on(w, 'resize', redraw);
    var themeObs = new w.MutationObserver(function () { if (MG.theme.dark !== dark) redraw(); });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return {
      el: root,
      redraw: redraw,
      refresh: refresh,
      shake: shake,
      glow: glow,
      cancelDrag: function () { end(null, true); },
      /* 所有牌先放到同一个点（发牌动画的起点） */
      gather: function (x, y) {
        root.classList.add('instant');
        els.forEach(function (e) { e._x = NaN; e.style.transitionDelay = '0ms'; place(e, x, y); });
        void root.offsetWidth;
        root.classList.remove('instant');
      },
      destroy: function () {
        timers.forEach(clearTimeout);
        offs.forEach(function (f) { f(); });
        offResize();
        themeObs.disconnect();
        root.remove();
      }
    };
  }

  MG.cards = {
    FONT: FONT, SERIF: SERIF, RANKS: RANKS,
    suitOf: suitOf, rankOf: rankOf, redOf: redOf,
    suitPath: suitPath, palette: palette, roundRect: roundRect, drawFace: drawFace,
    table: table
  };
})(window);
