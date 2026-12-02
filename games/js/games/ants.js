/* =========================================================================
   小游戏 · 蚂蚁搬菜（PixiJS 引擎版 · 上下布局 · 拟真慢速蚂蚁）
   上方是 14×14 菜园像素画框与环画沙石小径，中间是 5+1 蚁窝槽位木条，下方是 4 列颜色盒托盘。
   每只蚂蚁有独立的关节肢体与完整行为状态机：
   出盒探头嗅闻 → 沿沙石道慢步寻路（偶遇同伴会触角打招呼） → 停在方块旁张颚啃咬撬动 →
   举起方块转身 → 负重慢步搬回 → 投进盒口归仓；蚁窝旁还有巡逻小工蚁闲逛。
   ========================================================================= */
(function (w) {
  'use strict';
  var MG = w.MG;

  var NCOL = 4;           /* 托盘列数 */
  var SLOTS = 5;          /* 蚁窝默认槽位 */
  var SHOW = 4;           /* 每列展示深度 */
  var DISPATCH = 0.48;    /* 同盒派蚁间隔（秒）：拉开间距排成散步小队 */
  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';

  /* 陶釉色板：[主色hex, 是否用深色文字] */
  var RAW_PAL = {
    G: ['#4e8b69', false],   /* 深叶绿 */
    g: ['#9ed082', true],    /* 嫩芽绿 */
    Y: ['#f3cf68', true],    /* 向日葵黄 */
    O: ['#eb934f', true],    /* 胡萝卜橙 */
    o: ['#c46c3b', false],   /* 暖陶橙 */
    R: ['#df6258', false],   /* 草莓红 */
    r: ['#a6443f', false],   /* 浆果暗红 */
    B: ['#9a6a49', false],   /* 泥土棕 */
    K: ['#4f4037', false],   /* 焦茶黑棕 */
    W: ['#f7efe0', true],    /* 暖瓷白 */
    b: ['#7eaad0', true]     /* 浅瓷蓝 */
  };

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

  var PAL = {};
  Object.keys(RAW_PAL).forEach(function (k) {
    var base = RAW_PAL[k][0];
    PAL[k] = {
      hex: base,
      num: hexNum(base),
      top: mixCss(base, '#ffffff', 0.28),
      hi: mixCss(base, '#ffffff', 0.56),
      face: base,
      mid: mixCss(base, '#2c1e16', 0.14),
      side: mixCss(base, '#261810', 0.34),
      rim: mixCss(base, '#1f140e', 0.48),
      text: RAW_PAL[k][1] ? '#413227' : '#fffdf9',
      textNum: RAW_PAL[k][1] ? 0x413227 : 0xfffdf9
    };
  });

  /* 14×14 精修菜园像素画 */
  var PICS = [
    { id: 'cabbage', rows: [
      '....gggggg....',
      '..gggGGGGggg..',
      '.ggGGGggGGGgg.',
      '.gGGggggggGGg.',
      'ggGGgWWWWgGGgg',
      'gGGgWWggWWgGGg',
      'gGgWWggggWWgGg',
      'gGgWWgWWgWWgGg',
      'ggGgWWWWWWgGgg',
      '.gGGgWWWWgGGg.',
      '.ggGGGggGGGgg.',
      '..gggGGGGggg..',
      '...gggggggg...',
      '.....gggg.....'
    ] },
    { id: 'strawberry', rows: [
      '....GG..GG....',
      '...GGGggGGG...',
      '..GGGGggGGGG..',
      '.RRRGGGGGGrrr.',
      '.RRYRRRRRRYrr.',
      'RRRRRRYRRRRRrr',
      'RRYRRRRRRYRRrr',
      'RRRRRYRRRRRRrr',
      '.RRYRRRRRYRrr.',
      '.RRRRRRYRRRrr.',
      '..RRYRRRRRrr..',
      '...RRRRRRrr...',
      '....RRRRrr....',
      '.....RRrr.....'
    ] },
    { id: 'sunflower', rows: [
      '.....YYYY.....',
      '..YYYYOOYYYY..',
      '.YYYOOBBOOYYY.',
      '.YYOBBBBBBOYY.',
      'YYOBBBKKBBBOYY',
      'YOBBBKKKKBBBOY',
      'YOBBKKKKKKBBOY',
      'YOBBKKKKKKBBOY',
      'YOBBBKKKKBBBOY',
      'YYOBBBKKBBBOYY',
      '.YYOBBBBBBOYY.',
      '.YYYOOBBOOYYY.',
      '..YYYYOOYYYY..',
      '.....YYYY.....'
    ] },
    { id: 'carrot', rows: [
      '...GG....GG...',
      '..GGgG..GgGG..',
      '...GGgGGgGG...',
      '.....GGGG.....',
      '....OOOOOO....',
      '...OOOOOOoo...',
      '...OOoOOOOo...',
      '....OOOOOOo...',
      '....OOoOOoo...',
      '.....OOOOo....',
      '.....OOoo.....',
      '......OOo.....',
      '......Oo......',
      '.......o......'
    ] },
    { id: 'mushroom', rows: [
      '....RRRRRR....',
      '..RRRWWWRRRR..',
      '.RRWWWRRRWWrr.',
      '.RRWWWRRRWWrr.',
      'RRRRRRRRRRRRrr',
      'RWWWRRRRWWWRrr',
      'RWWWRRRRWWWRrr',
      'RRRRRRRRRRRRrr',
      '.rrrrrrrrrrrr.',
      '....WWWWWW....',
      '....WWWWWW....',
      '....WWWWWW....',
      '..gggWWWWggg..',
      '.ggggGGGGgggg.'
    ] },
    { id: 'ladybug', rows: [
      '.....KKKK.....',
      '....KKKKKK....',
      '...RRRKKRRR...',
      '..RRRKRRKRRR..',
      '.RRRKKRRKKRrr.',
      '.RRRRRKKRRRrr.',
      'RRKKRRKKRKKRrr',
      'RRKKRRKKRKKRrr',
      '.RRRRRKKRRRrr.',
      '.RRRKKRRKKRrr.',
      '..RRRRKKRRrr..',
      '...RRRKKRrr...',
      '....RRRRrr....',
      '.....rrrr.....'
    ] },
    { id: 'apple', rows: [
      '......BB......',
      '......BBggg...',
      '......BBgggg..',
      '..RRRRR..RRR..',
      '.RRWWWRRRRRrr.',
      'RRWWWRRRRRRRrr',
      'RRWWRRRRRRRRrr',
      'RRRRRRRRRRRRrr',
      'RRRRRRRRRRRrrr',
      'RRRRRRRRRRRrrr',
      '.RRRRRRRRRrrr.',
      '..RRRRRRRrrr..',
      '...RRRRRrrr...',
      '....RRR.rr....'
    ] },
    { id: 'teacup', rows: [
      '...bb....bb...',
      '....bb....bb..',
      '...bb....bb...',
      '..............',
      '.WWWWWWWWWW...',
      '.WggggggggWWWW',
      '.WGGGGGGGGWW.W',
      '.WWWWWWWWWWW.W',
      '.WWbbbbbbbbWWW',
      '..WWWWWWWWWW..',
      '...WWWWWWWW...',
      '..............',
      '.BBBBBBBBBBBB.',
      '..BBBBBBBBBB..'
    ] }
  ];

  /* ---------------- 柔声木琴音效 ---------------- */

  var lastSfx = {};
  function playSfx(name) {
    var ctx = MG.audio.ctx && MG.audio.ctx();
    if (!ctx) return;
    var now = ctx.currentTime;
    var gap = (name === 'bite' || name === 'drop' || name === 'nibble') ? 0.09 : 0.03;
    if (lastSfx[name] && now - lastSfx[name] < gap) return;
    lastSfx[name] = now;
    var t = now + 0.004;
    function pluck(f0, f1, dur, peak, type, delay) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      var s = t + (delay || 0);
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(f0, s);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(peak, s + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(s);
      o.stop(s + dur + 0.02);
    }
    if (name === 'pick') {
      pluck(440, 600, 0.085, 0.11, 'triangle', 0);
      pluck(880, 940, 0.05, 0.04, 'sine', 0.014);
    } else if (name === 'nibble') {
      pluck(360 + Math.random() * 60, 430, 0.035, 0.028, 'triangle', 0);
    } else if (name === 'bite') {
      pluck(520 + Math.random() * 70, 760, 0.055, 0.055, 'sine', 0);
    } else if (name === 'drop') {
      pluck(460, 330, 0.055, 0.042, 'triangle', 0);
    } else if (name === 'done') {
      pluck(587, 587, 0.11, 0.09, 'triangle', 0);
      pluck(880, 880, 0.15, 0.09, 'sine', 0.065);
    } else if (name === 'extra') {
      pluck(523, 523, 0.09, 0.09, 'triangle', 0);
      pluck(659, 659, 0.09, 0.09, 'triangle', 0.06);
      pluck(784, 784, 0.15, 0.09, 'sine', 0.12);
    } else if (name === 'full') {
      pluck(210, 150, 0.1, 0.09, 'triangle', 0);
    }
  }

  /* ---------------- 核心算法：外露判定、选格、保证可解的出题 ---------------- */

  function isExposed(cells, cols, rows, i) {
    if (!cells[i]) return false;
    var r = (i / cols) | 0, c = i % cols;
    if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) return true;
    return !cells[i - 1] || !cells[i + 1] || !cells[i - cols] || !cells[i + cols];
  }

  function pickTarget(cells, cols, rows, color, reserved) {
    var nx = (cols - 1) / 2, ny = rows + 1.5;
    var best = -1, bestD = 1e9;
    for (var i = 0; i < cells.length; i++) {
      if (cells[i] !== color || (reserved && reserved[i]) || !isExposed(cells, cols, rows, i)) continue;
      var dx = (i % cols) - nx, dy = ((i / cols) | 0) - ny;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function generate(cells0, cols, rows) {
    var cells = cells0.slice();
    var left = 0;
    for (var i = 0; i < cells.length; i++) if (cells[i]) left++;
    var seq = [];
    var guard = 0;
    while (left > 0 && guard++ < 3000) {
      var avail = {};
      for (var k = 0; k < cells.length; k++) {
        if (isExposed(cells, cols, rows, k)) avail[cells[k]] = true;
      }
      var keys = Object.keys(avail).sort();
      if (!keys.length) break;
      var color = MG.pick(keys);
      var want = MG.randInt(4, 8);
      var n = 0;
      while (n < want) {
        var t = pickTarget(cells, cols, rows, color);
        if (t < 0) break;
        cells[t] = null;
        n++;
        left--;
      }
      seq.push({ c: color, n: n });
    }

    var columns = [];
    for (var c = 0; c < NCOL; c++) columns.push([]);
    seq.forEach(function (box) {
      var min = Infinity;
      columns.forEach(function (col) { min = Math.min(min, col.length); });
      var pool = [];
      columns.forEach(function (col, idx) { if (col.length <= min + 1) pool.push(idx); });
      columns[MG.pick(pool)].push(box);
    });
    return columns;
  }

  /* 沿着画框四周沙石道 + 已真正搬空的通道寻路，停在目标方块紧邻的空位上啃咬 */
  function buildGridPath(cells, cols, rows, startColF, targetIdx) {
    var Wg = cols + 2, Hg = rows + 2;
    var tc = (targetIdx % cols) + 1, tr = ((targetIdx / cols) | 0) + 1;
    var sc = Math.max(0, Math.min(Wg - 1, Math.round(startColF) + 1));
    var sr = Hg - 1;
    var start = sr * Wg + sc;
    var goal = tr * Wg + tc;

    var prev = new Int16Array(Wg * Hg);
    for (var i = 0; i < prev.length; i++) prev[i] = -2;
    var q = [start];
    prev[start] = -1;
    var dirs = [0, -1, -1, 0, 1, 0, 0, 1];
    var head = 0;

    while (head < q.length) {
      var cur = q[head++];
      if (cur === goal) break;
      var cx = cur % Wg, cy = (cur / Wg) | 0;
      for (var d = 0; d < 8; d += 2) {
        var nx = cx + dirs[d], ny = cy + dirs[d + 1];
        if (nx < 0 || nx >= Wg || ny < 0 || ny >= Hg) continue;
        var ni = ny * Wg + nx;
        if (prev[ni] !== -2) continue;
        var pass = (ni === goal) || nx === 0 || nx === Wg - 1 || ny === 0 || ny === Hg - 1 ||
          !cells[(ny - 1) * cols + (nx - 1)];
        if (!pass) continue;
        prev[ni] = cur;
        q.push(ni);
      }
    }

    var rev = [];
    var p = prev[goal] !== -2 ? goal : start;
    while (p >= 0) {
      rev.push({ gx: (p % Wg) - 1, gy: ((p / Wg) | 0) - 1 });
      p = prev[p];
    }
    rev.reverse();
    var out = [];
    for (var k = 0; k < rev.length; k++) {
      if (k > 0 && k < rev.length - 1) {
        var a = rev[k - 1], b = rev[k], c2 = rev[k + 1];
        if ((b.gx - a.gx === c2.gx - b.gx) && (b.gy - a.gy === c2.gy - b.gy)) continue;
      }
      out.push(rev[k]);
    }
    return out;
  }

  function roundPolyline(pts, radius) {
    if (pts.length <= 2) return buildArcTable(pts);
    var smooth = [pts[0]];
    for (var i = 1; i < pts.length - 1; i++) {
      var p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
      var dx1 = p1.x - p0.x, dy1 = p1.y - p0.y;
      var dx2 = p2.x - p1.x, dy2 = p2.y - p1.y;
      var l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
      var r = Math.min(radius, l1 * 0.44, l2 * 0.44);
      if (r < 2) { smooth.push(p1); continue; }
      var a = { x: p1.x - (dx1 / l1) * r, y: p1.y - (dy1 / l1) * r };
      var b = { x: p1.x + (dx2 / l2) * r, y: p1.y + (dy2 / l2) * r };
      for (var s = 0; s <= 4; s++) {
        var t = s / 4, u = 1 - t;
        smooth.push({
          x: u * u * a.x + 2 * u * t * p1.x + t * t * b.x,
          y: u * u * a.y + 2 * u * t * p1.y + t * t * b.y
        });
      }
    }
    smooth.push(pts[pts.length - 1]);
    return buildArcTable(smooth);
  }

  function buildArcTable(pts) {
    var cum = [0], total = 0;
    for (var i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      cum.push(total);
    }
    return { pts: pts, cum: cum, len: Math.max(1, total) };
  }

  function samplePath(path, u) {
    var d = MG.clamp(u, 0, 1) * path.len;
    var cum = path.cum, pts = path.pts;
    var lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) {
      var mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid; else hi = mid;
    }
    var seg = Math.max(0.0001, cum[hi] - cum[lo]);
    var t = (d - cum[lo]) / seg;
    var p0 = pts[lo], p1 = pts[hi];
    return {
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
      ang: Math.atan2(p1.y - p0.y, p1.x - p0.x)
    };
  }

  function lerpAngle(a, b, t) {
    var diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  }

  /* ---------------- 离屏高清材质烘焙（含分段蚂蚁身体部件） ---------------- */

  function c2d(wPx, hPx) {
    var cv = document.createElement('canvas');
    cv.width = wPx;
    cv.height = hPx;
    return cv;
  }
  function rr(ctx, x, y, wPx, hPx, r) { MG.roundRect(ctx, x, y, wPx, hPx, r); }

  function buildTexturePack(PIXI, dark) {
    var pack = { tiles: {}, crates: {}, antParts: {} };

    /* 1. 高斯柔阴影 */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 8, 64, 64, 60);
      g.addColorStop(0, dark ? 'rgba(0,0,0,0.58)' : 'rgba(62,46,32,0.34)');
      g.addColorStop(0.55, dark ? 'rgba(0,0,0,0.24)' : 'rgba(62,46,32,0.13)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.shadow = PIXI.Texture.from(cv);
    })();

    /* 2. 柔光晕 */
    (function () {
      var cv = c2d(128, 128), c = cv.getContext('2d');
      var g = c.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,250,230,0.9)');
      g.addColorStop(0.5, 'rgba(255,244,208,0.35)');
      g.addColorStop(1, 'rgba(255,244,208,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      pack.glow = PIXI.Texture.from(cv);
    })();

    /* 3. 木孔凹槽 */
    (function () {
      var S = 72, cv = c2d(S, S), c = cv.getContext('2d');
      c.fillStyle = dark ? 'rgba(8,13,10,0.45)' : 'rgba(92,72,52,0.12)';
      rr(c, 10, 10, S - 20, S - 20, 13);
      c.fill();
      c.strokeStyle = dark ? 'rgba(255,250,240,0.05)' : 'rgba(255,255,255,0.55)';
      c.lineWidth = 2;
      rr(c, 11, 12, S - 22, S - 22, 12);
      c.stroke();
      c.fillStyle = dark ? 'rgba(255,250,240,0.05)' : 'rgba(92,72,52,0.10)';
      c.beginPath(); c.arc(S / 2, S / 2, 5, 0, 6.2832); c.fill();
      pack.socket = PIXI.Texture.from(cv);
    })();

    /* 4. 陶釉块与木盒（高分辨率超采样，大画布依然锐利） */
    Object.keys(PAL).forEach(function (k) {
      var pal = PAL[k];
      var T = 112, tc = c2d(T, T), x = tc.getContext('2d');
      var pad = 7, s = T - pad * 2, lip = 15, rad = 20;
      x.fillStyle = dark ? 'rgba(0,0,0,0.42)' : 'rgba(64,46,32,0.22)';
      rr(x, pad + 1, pad + 7, s - 2, s - 2, rad); x.fill();
      x.fillStyle = pal.side;
      rr(x, pad, pad + 5, s, s - 5, rad); x.fill();
      var fh = s - lip;
      var gr = x.createLinearGradient(0, pad, 0, pad + fh);
      gr.addColorStop(0, pal.top);
      gr.addColorStop(0.55, pal.face);
      gr.addColorStop(1, pal.mid);
      x.fillStyle = gr;
      rr(x, pad, pad, s, fh, rad); x.fill();
      var hiG = x.createLinearGradient(0, pad + 5, 0, pad + 28);
      hiG.addColorStop(0, 'rgba(255,255,255,0.52)');
      hiG.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = hiG;
      rr(x, pad + 11, pad + 6, s - 22, 20, 10); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.58)';
      x.beginPath(); x.ellipse(pad + 21, pad + 15, 7.5, 4, -0.35, 0, 6.2832); x.fill();
      x.strokeStyle = dark ? 'rgba(0,0,0,0.38)' : 'rgba(68,50,36,0.28)';
      x.lineWidth = 2.6;
      rr(x, pad + 1, pad + 1, s - 2, s - 2, rad); x.stroke();
      pack.tiles[k] = PIXI.Texture.from(tc);

      var B = 160, bc = c2d(B, B), y = bc.getContext('2d');
      var bp = 9, bs = B - bp * 2, blip = 21, brad = 30;
      y.fillStyle = dark ? 'rgba(0,0,0,0.46)' : 'rgba(64,46,32,0.24)';
      rr(y, bp + 2, bp + 11, bs - 4, bs - 4, brad); y.fill();
      y.fillStyle = pal.side;
      rr(y, bp, bp + 7, bs, bs - 7, brad); y.fill();
      var bfh = bs - blip;
      var bgr = y.createLinearGradient(0, bp, 0, bp + bfh);
      bgr.addColorStop(0, pal.top);
      bgr.addColorStop(0.6, pal.face);
      bgr.addColorStop(1, pal.mid);
      y.fillStyle = bgr;
      rr(y, bp, bp, bs, bfh, brad); y.fill();
      y.fillStyle = pal.side;
      y.beginPath(); y.arc(B / 2, bp + 3, 14, 0, Math.PI); y.fill();
      y.strokeStyle = 'rgba(255,255,255,0.38)';
      y.lineWidth = 3.4;
      rr(y, bp + 13, bp + 12, bs - 26, bfh - 24, brad * 0.68); y.stroke();
      y.fillStyle = 'rgba(255,255,255,0.42)';
      [[bp + 21, bp + 20], [bp + bs - 21, bp + 20], [bp + 21, bp + bfh - 20], [bp + bs - 21, bp + bfh - 20]].forEach(function (pt) {
        y.beginPath(); y.arc(pt[0], pt[1], 3, 0, 6.2832); y.fill();
      });
      y.strokeStyle = dark ? 'rgba(0,0,0,0.48)' : 'rgba(62,44,30,0.42)';
      y.lineWidth = 3.4;
      rr(y, bp + 1, bp + 1, bs - 2, bs - 2, brad); y.stroke();
      pack.crates[k] = PIXI.Texture.from(bc);
    });

    /* 5. 关节化蚂蚁独立身体部件贴图（高倍超采样，头部/胸部/腹部各自独立转动摆动！） */
    var abCol = dark ? '#d8b08a' : '#5e4332';
    var abDark = dark ? '#aa825f' : '#3e2b1f';
    var thCol = dark ? '#c49b76' : '#4e3729';
    var hdCol = dark ? '#e4c19f' : '#6f513e';
    var strokeCol = dark ? '#3a291e' : '#352419';

    /* 5a. 腹部（带背甲环纹与立体反光，锚点在前端腹柄连接处） */
    (function () {
      var cv = c2d(64, 48), c = cv.getContext('2d');
      c.translate(46, 24);
      var g = c.createRadialGradient(-16, -5, 3, -14, 0, 22);
      g.addColorStop(0, dark ? '#eccba8' : '#7b5a44');
      g.addColorStop(0.65, abCol);
      g.addColorStop(1, abDark);
      c.fillStyle = g;
      c.beginPath(); c.ellipse(-15, 0, 17, 12.5, 0, 0, 6.2832); c.fill();
      /* 腹节环纹 */
      c.strokeStyle = dark ? 'rgba(70,46,28,0.35)' : 'rgba(30,18,10,0.32)';
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(-11, 0, 11.5, 1.95, 4.33);
      c.stroke();
      c.beginPath();
      c.arc(-18, 0, 11, 1.95, 4.33);
      c.stroke();
      /* 外轮廓与高光 */
      c.strokeStyle = strokeCol;
      c.lineWidth = 2.2;
      c.beginPath(); c.ellipse(-15, 0, 17, 12.5, 0, 0, 6.2832); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.38)';
      c.beginPath(); c.ellipse(-18, -4.6, 7.5, 3, -0.18, 0, 6.2832); c.fill();
      pack.antParts.abdomen = PIXI.Texture.from(cv);
    })();

    /* 5b. 胸部（含腹柄小结） */
    (function () {
      var cv = c2d(48, 36), c = cv.getContext('2d');
      c.translate(24, 18);
      c.fillStyle = thCol;
      c.strokeStyle = strokeCol;
      c.lineWidth = 2.2;
      c.beginPath(); c.arc(-10, 0, 3.8, 0, 6.2832); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(1, 0, 9.5, 7.2, 0, 0, 6.2832); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.26)';
      c.beginPath(); c.ellipse(1, -2.5, 4.5, 1.8, 0, 0, 6.2832); c.fill();
      pack.antParts.thorax = PIXI.Texture.from(cv);
    })();

    /* 5c. 头部（圆润心形头壳 + 明亮复眼，锚点在颈部） */
    (function () {
      var cv = c2d(52, 48), c = cv.getContext('2d');
      c.translate(16, 24);
      var g = c.createRadialGradient(8, -3, 2, 10, 0, 15);
      g.addColorStop(0, dark ? '#f2d4b6' : '#85634d');
      g.addColorStop(1, hdCol);
      c.fillStyle = g;
      c.strokeStyle = strokeCol;
      c.lineWidth = 2.2;
      c.beginPath(); c.ellipse(10, 0, 11.5, 10.5, 0, 0, 6.2832); c.fill(); c.stroke();
      /* 双眼 + 眼神高光 */
      c.fillStyle = dark ? '#241811' : '#1f1610';
      c.beginPath();
      c.ellipse(14.5, -5.2, 2.7, 2.1, 0.25, 0, 6.2832);
      c.ellipse(14.5, 5.2, 2.7, 2.1, -0.25, 0, 6.2832);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(15.2, -5.6, 0.9, 0, 6.2832);
      c.arc(15.2, 4.8, 0.9, 0, 6.2832);
      c.fill();
      pack.antParts.head = PIXI.Texture.from(cv);
    })();

    /* 6. 雕花立体蚁窝 */
    (function () {
      var nc = c2d(140, 110), c = nc.getContext('2d');
      c.translate(70, 66);
      c.fillStyle = dark ? 'rgba(0,0,0,0.38)' : 'rgba(68,50,34,0.18)';
      c.beginPath(); c.ellipse(0, 18, 54, 13, 0, 0, 6.2832); c.fill();
      var mg = c.createLinearGradient(0, -44, 0, 18);
      mg.addColorStop(0, dark ? '#c29c74' : '#dfc099');
      mg.addColorStop(0.65, dark ? '#977352' : '#b9926b');
      mg.addColorStop(1, dark ? '#73553b' : '#967250');
      c.fillStyle = mg;
      c.beginPath();
      c.moveTo(-48, 16);
      c.quadraticCurveTo(-38, -42, 0, -42);
      c.quadraticCurveTo(38, -42, 48, 16);
      c.closePath();
      c.fill();
      c.strokeStyle = dark ? '#523b29' : '#75563b';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = 'rgba(255,250,238,0.26)';
      c.beginPath(); c.ellipse(-14, -22, 13, 5, -0.35, 0, 6.2832); c.fill();
      c.fillStyle = dark ? '#664d38' : '#8a6b4e';
      c.beginPath(); c.arc(25, -4, 4.5, 0, 6.2832); c.arc(-28, 3, 3.6, 0, 6.2832); c.fill();
      c.strokeStyle = '#6da67c';
      c.lineWidth = 3.6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-39, 12); c.quadraticCurveTo(-48, -4, -52, -14);
      c.moveTo(-36, 12); c.quadraticCurveTo(-38, -2, -33, -11);
      c.moveTo(40, 13);  c.quadraticCurveTo(47, 0, 50, -9);
      c.stroke();
      c.fillStyle = '#33241c';
      c.beginPath(); c.arc(0, 15, 14, Math.PI, 0); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,235,210,0.22)';
      c.lineWidth = 2;
      c.beginPath(); c.arc(0, 15, 15, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      pack.anthill = PIXI.Texture.from(nc);
    })();

    pack.legColor = dark ? 0xb58d6b : 0x3d2a1d;
    pack.jawColor = dark ? 0xcfa783 : 0x4b3324;

    pack.destroy = function () {
      pack.shadow.destroy(true);
      pack.glow.destroy(true);
      pack.socket.destroy(true);
      pack.anthill.destroy(true);
      pack.antParts.abdomen.destroy(true);
      pack.antParts.thorax.destroy(true);
      pack.antParts.head.destroy(true);
      Object.keys(pack.tiles).forEach(function (k) {
        pack.tiles[k].destroy(true);
        pack.crates[k].destroy(true);
      });
    };
    return pack;
  }

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) {
    var c1 = 1.5, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  /* ================================================================ 游戏注册 */

  MG.register({
    id: 'ants',
    name: '蚂蚁搬菜',
    icon: '🐜',
    accent: '#b98a5e',
    tagline: '菜园画被蚂蚁一格一格搬回窝。先搬外圈，别把蚁窝堵住。',
    tags: ['解谜', '点击'],
    duration: '约 2 分钟',
    howto: '点托盘里最前面的颜色盒，同色蚂蚁会出窝搬画上露在外面的同色方块。蚁窝只有 5 个槽位，盒子搬完才离开。',
    controls: [['鼠标 / 触屏', '点最前排的盒子'], ['数字键 1–4', '取对应列'], ['E', '加一个槽位（每局一次）'], ['空格 / 回车', '开始 · 继续'], ['P', '暂停']],

    mount: function (stage, host) {
      var PIXI = w.PIXI;
      var dpr = Math.min(w.devicePixelRatio || 1, 2);
      var app = new PIXI.Application({
        width: Math.max(320, stage.clientWidth || 800),
        height: Math.max(520, stage.clientHeight || 820),
        backgroundAlpha: 0,
        antialias: true,
        resolution: dpr,
        autoDensity: true
      });
      var viewEl = app.view || app.canvas;
      stage.appendChild(viewEl);

      var curDark = MG.theme.dark;
      var tex = buildTexturePack(PIXI, curDark);

      var root = app.stage;
      var bgLayer = new PIXI.Container();
      var boardLayer = new PIXI.Container();
      var socketLayer = new PIXI.Container();
      var glowLayer = new PIXI.Container();
      var tileLayer = new PIXI.Container();
      var chromeLayer = new PIXI.Container();
      var crateLayer = new PIXI.Container();
      var antLayer = new PIXI.Container();
      var fxLayer = new PIXI.Container();
      root.addChild(bgLayer, boardLayer, socketLayer, glowLayer, tileLayer, chromeLayer, crateLayer, antLayer, fxLayer);

      var L = null;
      var S = null;
      var hoverCol = -1;
      var hoverExtra = false;
      var hudAcc = 0;
      var clock = 0;

      var tileSprites = [];
      var glowSprites = [];
      var plaqueText = null;
      var plaqueFill = null;
      var anthillSprite = null;
      var extraContainer = null;
      var colBadges = [];
      var colMoreTexts = [];
      var idleScouts = [];

      /* ---------- 关卡数据初始化 ---------- */

      function newLevel() {
        var pic = MG.pick(PICS);
        var rows = pic.rows.length, cols = pic.rows[0].length;
        var cells = [];
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            var ch = pic.rows[r].charAt(c);
            cells.push(ch === '.' ? null : ch);
          }
        }
        var total = 0;
        cells.forEach(function (x) { if (x) total++; });
        S = {
          pic: pic,
          cols: cols,
          rows: rows,
          orig: cells.slice(),
          cells: cells,
          reserved: cells.map(function () { return false; }),
          vis: cells.map(function () { return 0; }),   /* 0 在画上 · 1 有蚂蚁去搬 · 2 已被撬下搬走 */
          wiggle: cells.map(function () { return 0; }),/* 被蚂蚁啃咬时的晃动量 */
          tray: generate(cells, cols, rows),
          laneShift: [0, 0, 0, 0],
          slots: [],
          peakSlots: 0,
          maxSlots: SLOTS,
          extraUsed: false,
          ants: [],
          crumbs: [],
          nestPulse: 0,
          moved: 0,
          total: total,
          elapsed: 0,
          running: false,
          done: false,
          dirty: false,
          stuckWarned: false
        };
      }

      function picName() { return MG.t('g.ants.pic.' + S.pic.id); }

      function hud() {
        var m = {};
        m[MG.t('g.ants.picture')] = picName();
        m[MG.t('g.ants.left')] = S.total - S.moved;
        m[MG.t('g.ants.slots')] = S.slots.length + ' / ' + S.maxSlots;
        m[MG.t('ui.elapsed')] = MG.fmtClock(S.elapsed * 1000);
        host.meta(m);
      }

      /* ---------- 上下三段式布局 ---------- */

      function computeLayout() {
        var W = app.screen.width, H = app.screen.height;
        var padX = Math.max(10, Math.min(W * 0.025, 24));
        var padTop = Math.max(18, H * 0.018);
        var padBot = Math.max(12, H * 0.014);
        var gap1 = Math.max(12, H * 0.014);
        var gap2 = Math.max(10, H * 0.012);

        var colMaxW = Math.min(W - padX * 2, 840);
        var n = Math.max(S.cols, S.rows);
        var targetBoardOuterH = (H - padTop - padBot - gap1 - gap2) * 0.575;
        var maxCsH = Math.floor((targetBoardOuterH - 24) / (n + 1.88));
        var maxCsW = Math.floor((colMaxW - 24) / (n + 1.88));
        var cs = Math.max(14, Math.min(maxCsH, maxCsW, 48));

        var P = { cs: cs, w: cs * S.cols, h: cs * S.rows };
        var trackW = Math.round(cs * 0.94);
        var rim = 12;
        var boardW = P.w + (trackW + rim) * 2;
        var boardH = P.h + (trackW + rim) * 2;

        var panelW = Math.max(boardW, Math.min(colMaxW, boardW + 64));
        var slotGap = Math.max(6, Math.round(panelW * 0.015));
        var dockPadX = Math.max(10, Math.round(panelW * 0.024));
        var dockUnits = 1.32 + SLOTS + 1;
        var slotS = Math.floor(Math.min(
          (panelW - dockPadX * 2 - slotGap * (SLOTS + 1)) / dockUnits,
          (H - padTop - padBot) * 0.10,
          78
        ));
        slotS = Math.max(34, slotS);
        var dockPadY = Math.max(8, Math.round(slotS * 0.17));
        var dockH = slotS + dockPadY * 2;

        var remH = H - padTop - padBot - boardH - gap1 - dockH - gap2;
        var trayPadTop = 26;
        var trayPadBot = 22;
        var trayPadX = Math.max(12, Math.round(panelW * 0.032));
        var chuteGap = Math.max(8, Math.round(panelW * 0.024));
        var chuteW = (panelW - trayPadX * 2 - chuteGap * (NCOL - 1)) / NCOL;
        var maxCrateH = (remH - trayPadTop - trayPadBot) / (1 + (SHOW - 1) * 0.66);
        var crateS = Math.floor(Math.min(chuteW * 0.84, maxCrateH, 86));
        crateS = Math.max(34, crateS);
        var stepY = Math.round(crateS * 0.66);
        var stackH = crateS + (SHOW - 1) * stepY;
        var trayH = trayPadTop + stackH + trayPadBot;

        var usedH = boardH + gap1 + dockH + gap2 + trayH;
        var y0 = Math.max(padTop, Math.round((H - usedH) / 2) + 4);
        var cx = Math.round(W / 2);

        var board = { x: Math.round(cx - boardW / 2), y: y0, w: boardW, h: boardH, rim: rim, trackW: trackW };
        P.x = board.x + rim + trackW;
        P.y = board.y + rim + trackW;

        var dock = { x: Math.round(cx - panelW / 2), y: board.y + board.h + gap1, w: panelW, h: dockH };
        var stripW = slotS * dockUnits + slotGap * (SLOTS + 1);
        var sx0 = Math.round(dock.x + (dock.w - stripW) / 2);
        var sy0 = dock.y + dockPadY;
        var nest = { x: sx0 + slotS * 0.66, y: sy0 + slotS * 0.52, s: slotS * 1.25 };
        var slots = [];
        for (var i = 0; i < SLOTS + 1; i++) {
          slots.push({
            x: Math.round(sx0 + slotS * 1.32 + slotGap + i * (slotS + slotGap)),
            y: sy0,
            s: slotS
          });
        }

        var tray = { x: Math.round(cx - panelW / 2), y: dock.y + dock.h + gap2, w: panelW, h: trayH };
        var cols = [];
        for (var c = 0; c < NCOL; c++) {
          cols.push({
            x: Math.round(tray.x + trayPadX + c * (chuteW + chuteGap)),
            y: tray.y + trayPadTop,
            w: chuteW,
            h: stackH,
            b: crateS,
            stepY: stepY
          });
        }

        /* 慢节奏步速：空手轻快慢跑 ~112px/s，负重沉稳搬运 ~80px/s */
        var walkScale = MG.clamp((P.w + P.h) / 760, 0.82, 1.18);
        L = {
          W: W, H: H, P: P, board: board, dock: dock, tray: tray,
          nest: nest, slots: slots, cols: cols,
          outSpeed: 112 * walkScale,
          backSpeed: 80 * walkScale
        };
      }

      function gridPoint(gx, gy) {
        var P = L.P, tr = L.board.trackW;
        var x = gx < 0 ? P.x - tr * 0.52 : gx >= S.cols ? P.x + P.w + tr * 0.52 : P.x + (gx + 0.5) * P.cs;
        var y = gy < 0 ? P.y - tr * 0.52 : gy >= S.rows ? P.y + P.h + tr * 0.52 : P.y + (gy + 0.5) * P.cs;
        return { x: x, y: y };
      }

      function cellCenter(idx) {
        return {
          x: L.P.x + (idx % S.cols + 0.5) * L.P.cs,
          y: L.P.y + (((idx / S.cols) | 0) + 0.5) * L.P.cs
        };
      }

      function initScouts() {
        idleScouts = [
          {
            x: L.nest.x - L.nest.s * 0.22,
            y: L.nest.y + L.nest.s * 0.28,
            homeX: L.nest.x - L.nest.s * 0.12,
            homeY: L.nest.y + L.nest.s * 0.28,
            tx: L.nest.x + L.nest.s * 0.24,
            ty: L.nest.y + L.nest.s * 0.26,
            ang: 0,
            state: 'sniff',
            timer: 1.1,
            stride: 0.4
          }
        ];
      }

      /* ---------- 重建静态场景 ---------- */

      function rebuildScene() {
        computeLayout();
        var dark = MG.theme.dark;
        if (dark !== curDark) {
          curDark = dark;
          var old = tex;
          tex = buildTexturePack(PIXI, dark);
          old.destroy();
        }

        bgLayer.removeChildren().forEach(function (d) { d.destroy(); });
        boardLayer.removeChildren().forEach(function (d) { d.destroy(); });
        socketLayer.removeChildren().forEach(function (d) { d.destroy(); });
        glowLayer.removeChildren().forEach(function (d) { d.destroy(); });
        tileLayer.removeChildren().forEach(function (d) { d.destroy(); });
        chromeLayer.removeChildren().forEach(function (d) { d.destroy(); });
        tileSprites = [];
        glowSprites = [];
        colBadges = [];
        colMoreTexts = [];

        var W = L.W, H = L.H;

        /* 1. 桌面背景与两侧草叶小石 */
        var bgG = new PIXI.Graphics();
        bgG.beginFill(dark ? 0x18211d : 0xf3ede0);
        bgG.drawRect(0, 0, W, H);
        bgG.endFill();

        var sunGlow = new PIXI.Sprite(tex.glow);
        sunGlow.anchor.set(0.5);
        sunGlow.position.set(W * 0.5, L.board.y + L.board.h * 0.42);
        sunGlow.width = Math.max(W, H) * 0.95;
        sunGlow.height = Math.max(W, H) * 0.85;
        sunGlow.tint = dark ? 0x2f4d3e : 0xfffaf0;
        sunGlow.alpha = dark ? 0.22 : 0.55;
        bgLayer.addChild(bgG, sunGlow);

        var sideMargin = L.dock.x;
        if (sideMargin > 64) {
          var deco = new PIXI.Graphics();
          var leafCol = dark ? 0x2a3d33 : 0xdde5d0;
          var leafCol2 = dark ? 0x24352c : 0xe4decb;
          var spots = [
            [sideMargin * 0.42, H * 0.20, 1],
            [sideMargin * 0.30, H * 0.68, 0.82],
            [W - sideMargin * 0.38, H * 0.28, 0.92],
            [W - sideMargin * 0.45, H * 0.76, 0.85]
          ];
          spots.forEach(function (sp, idx) {
            var sx = sp[0], sy = sp[1], sc = sp[2];
            for (var lf = 0; lf < 3; lf++) {
              var a = idx + lf * 2.09;
              deco.beginFill(leafCol, dark ? 0.55 : 0.75);
              deco.drawEllipse(sx + Math.cos(a) * 11 * sc, sy + Math.sin(a) * 11 * sc, 10 * sc, 7 * sc);
              deco.endFill();
            }
            deco.beginFill(leafCol2, 0.7);
            deco.drawCircle(sx + 22 * sc, sy + 16 * sc, 4.5 * sc);
            deco.drawCircle(sx + 30 * sc, sy + 20 * sc, 3 * sc);
            deco.endFill();
          });
          bgLayer.addChild(deco);
        }

        /* 2. 上段：木质画框 + 环画沙石小径 + 钉板 */
        var bd = L.board, P = L.P;
        var bdShadow = new PIXI.Sprite(tex.shadow);
        bdShadow.anchor.set(0.5);
        bdShadow.position.set(bd.x + bd.w / 2, bd.y + bd.h / 2 + 10);
        bdShadow.width = bd.w * 1.18;
        bdShadow.height = bd.h * 1.18;
        boardLayer.addChild(bdShadow);

        var bdG = new PIXI.Graphics();
        bdG.beginFill(dark ? 0x1d2722 : 0xbca282);
        bdG.drawRoundedRect(bd.x, bd.y + 5, bd.w, bd.h, 24);
        bdG.endFill();
        bdG.beginFill(dark ? 0x2b3932 : 0xdcc7ab);
        bdG.lineStyle(1.5, dark ? 0x3d5147 : 0xf4ead8, 0.8);
        bdG.drawRoundedRect(bd.x, bd.y, bd.w, bd.h, 24);
        bdG.endFill();

        bdG.lineStyle(1.2, dark ? 0x18211d : 0xc4ae90, 0.9);
        bdG.beginFill(dark ? 0x222d27 : 0xede3d1);
        bdG.drawRoundedRect(bd.x + bd.rim, bd.y + bd.rim, bd.w - bd.rim * 2, bd.h - bd.rim * 2, 18);
        bdG.endFill();

        var trMid = bd.rim + bd.trackW * 0.48;
        bdG.lineStyle(1, dark ? 0x33443b : 0xd7c8b0, 0.55);
        bdG.drawRoundedRect(bd.x + trMid, bd.y + trMid, bd.w - trMid * 2, bd.h - trMid * 2, 13);

        bdG.lineStyle(1.2, dark ? 0x151d19 : 0xcbbfa8, 0.9);
        bdG.beginFill(dark ? 0x19221e : 0xe5dac6);
        bdG.drawRoundedRect(P.x - 4, P.y - 4, P.w + 8, P.h + 8, 12);
        bdG.endFill();

        bdG.lineStyle(0);
        bdG.beginFill(dark ? 0x7c6a52 : 0xb5956b, 0.85);
        [[bd.x + 14, bd.y + 14], [bd.x + bd.w - 14, bd.y + 14], [bd.x + 14, bd.y + bd.h - 14], [bd.x + bd.w - 14, bd.y + bd.h - 14]].forEach(function (pt) {
          bdG.drawCircle(pt[0], pt[1], 3);
        });
        bdG.endFill();
        boardLayer.addChild(bdG);

        var plW = Math.min(200, bd.w * 0.54), plH = 24;
        var plX = bd.x + (bd.w - plW) / 2, plY = bd.y - 11;
        var plBg = new PIXI.Graphics();
        plBg.beginFill(dark ? 0x2e3e36 : 0x785d46);
        plBg.lineStyle(1.5, dark ? 0x486154 : 0xf4e8d4, 0.85);
        plBg.drawRoundedRect(plX, plY, plW, plH, 12);
        plBg.endFill();
        plaqueFill = new PIXI.Graphics();
        plaqueText = new PIXI.Text('', { fontFamily: FONT, fontSize: 12, fontWeight: '700', fill: 0xfffaf0 });
        plaqueText.anchor.set(0.5);
        plaqueText.position.set(bd.x + bd.w / 2, plY + plH / 2 + 0.5);
        plaqueFill._box = { x: plX + 3, y: plY + 3, w: plW - 6, h: plH - 6 };
        boardLayer.addChild(plBg, plaqueFill, plaqueText);

        for (var i = 0; i < S.orig.length; i++) {
          var col = S.orig[i];
          if (!col) {
            tileSprites.push(null);
            glowSprites.push(null);
            continue;
          }
          var cxy = cellCenter(i);
          var sock = new PIXI.Sprite(tex.socket);
          sock.anchor.set(0.5);
          sock.position.set(cxy.x, cxy.y);
          sock.width = P.cs * 0.96;
          sock.height = P.cs * 0.96;
          socketLayer.addChild(sock);

          var gl = new PIXI.Sprite(tex.glow);
          gl.anchor.set(0.5);
          gl.position.set(cxy.x, cxy.y);
          gl.width = P.cs * 1.55;
          gl.height = P.cs * 1.55;
          gl.visible = false;
          glowLayer.addChild(gl);
          glowSprites.push(gl);

          var sp = new PIXI.Sprite(tex.tiles[col]);
          sp.anchor.set(0.5);
          sp.position.set(cxy.x, cxy.y);
          sp.width = P.cs * 1.04;
          sp.height = P.cs * 1.04;
          sp._homeX = cxy.x;
          sp._homeY = cxy.y;
          sp._baseS = sp.scale.x;
          tileLayer.addChild(sp);
          tileSprites.push(sp);
        }

        /* 3. 中段：蚁窝 + 槽位条 */
        var dk = L.dock;
        var dkShadow = new PIXI.Sprite(tex.shadow);
        dkShadow.anchor.set(0.5);
        dkShadow.position.set(dk.x + dk.w / 2, dk.y + dk.h / 2 + 6);
        dkShadow.width = dk.w * 1.12;
        dkShadow.height = dk.h * 1.35;
        chromeLayer.addChild(dkShadow);

        var dkG = new PIXI.Graphics();
        dkG.beginFill(dark ? 0x1c2621 : 0xbfa585);
        dkG.drawRoundedRect(dk.x, dk.y + 4, dk.w, dk.h, 18);
        dkG.endFill();
        dkG.beginFill(dark ? 0x28362f : 0xe2cfb4);
        dkG.lineStyle(1.4, dark ? 0x3b4f45 : 0xf7eedf, 0.8);
        dkG.drawRoundedRect(dk.x, dk.y, dk.w, dk.h, 18);
        dkG.endFill();

        for (var s = 0; s < SLOTS; s++) {
          var sl = L.slots[s];
          dkG.lineStyle(1.2, dark ? 0x141c18 : 0xbca384, 0.9);
          dkG.beginFill(dark ? 0x18211d : 0xccb698);
          dkG.drawRoundedRect(sl.x, sl.y, sl.s, sl.s, sl.s * 0.24);
          dkG.endFill();
        }
        chromeLayer.addChild(dkG);

        anthillSprite = new PIXI.Sprite(tex.anthill);
        anthillSprite.anchor.set(0.5, 0.56);
        anthillSprite.position.set(L.nest.x, L.nest.y + 2);
        var ahScale = L.nest.s / 118;
        anthillSprite.scale.set(ahScale);
        anthillSprite._baseS = ahScale;
        chromeLayer.addChild(anthillSprite);

        extraContainer = new PIXI.Container();
        var exSlot = L.slots[SLOTS];
        extraContainer.position.set(exSlot.x + exSlot.s / 2, exSlot.y + exSlot.s / 2);
        chromeLayer.addChild(extraContainer);
        redrawExtraSlot();

        /* 4. 下段：4 列托盘 */
        var tb = L.tray;
        var tbShadow = new PIXI.Sprite(tex.shadow);
        tbShadow.anchor.set(0.5);
        tbShadow.position.set(tb.x + tb.w / 2, tb.y + tb.h / 2 + 8);
        tbShadow.width = tb.w * 1.12;
        tbShadow.height = tb.h * 1.18;
        chromeLayer.addChild(tbShadow);

        var tbG = new PIXI.Graphics();
        tbG.beginFill(dark ? 0x1b2420 : 0xbda383);
        tbG.drawRoundedRect(tb.x, tb.y + 5, tb.w, tb.h, 20);
        tbG.endFill();
        tbG.beginFill(dark ? 0x25322c : 0xe6d5bc);
        tbG.lineStyle(1.4, dark ? 0x394d43 : 0xf7efe0, 0.8);
        tbG.drawRoundedRect(tb.x, tb.y, tb.w, tb.h, 20);
        tbG.endFill();

        for (var c = 0; c < NCOL; c++) {
          var cc = L.cols[c];
          var rx = cc.x + (cc.w - cc.b) / 2 - 6;
          var rw = cc.b + 12;
          tbG.lineStyle(1.2, dark ? 0x151d19 : 0xc5ae90, 0.85);
          tbG.beginFill(dark ? 0x19221e : 0xd5c2a6);
          tbG.drawRoundedRect(rx, cc.y - 6, rw, cc.h + 12, 14);
          tbG.endFill();
        }
        chromeLayer.addChild(tbG);

        for (var colIdx = 0; colIdx < NCOL; colIdx++) {
          var colRect = L.cols[colIdx];
          var badge = new PIXI.Container();
          badge.position.set(colRect.x + colRect.w / 2, colRect.y - 15);
          var bgCircle = new PIXI.Graphics();
          var lbl = new PIXI.Text(String(colIdx + 1), {
            fontFamily: FONT,
            fontSize: 11,
            fontWeight: '700',
            fill: dark ? 0x9fb3a8 : 0x6b5642
          });
          lbl.anchor.set(0.5);
          badge.addChild(bgCircle, lbl);
          badge._bg = bgCircle;
          badge._lbl = lbl;
          chromeLayer.addChild(badge);
          colBadges.push(badge);

          var more = new PIXI.Text('', {
            fontFamily: FONT,
            fontSize: 11.5,
            fontWeight: '700',
            fill: dark ? 0x93a69b : 0x76604b
          });
          more.anchor.set(0.5, 0);
          more.position.set(colRect.x + colRect.w / 2, colRect.y + colRect.h + 6);
          chromeLayer.addChild(more);
          colMoreTexts.push(more);
        }

        initScouts();

        S.slots.forEach(function (bx, idx) {
          var sl2 = L.slots[idx];
          if (sl2) { bx.curX = sl2.x + sl2.s / 2; bx.curY = sl2.y + sl2.s / 2; bx.fly = 1; }
        });
        S.ants.forEach(function (a) { a.path = makeAntPath(a.box, a.idx, a.laneOff); });
      }

      function redrawExtraSlot() {
        if (!extraContainer || !L) return;
        extraContainer.removeChildren().forEach(function (d) { d.destroy(); });
        var sl = L.slots[SLOTS];
        var hs = sl.s / 2;
        var dark = MG.theme.dark;
        var g = new PIXI.Graphics();
        if (S.extraUsed) {
          g.lineStyle(1.2, dark ? 0x141c18 : 0xbca384, 0.9);
          g.beginFill(dark ? 0x18211d : 0xccb698);
          g.drawRoundedRect(-hs, -hs, sl.s, sl.s, sl.s * 0.24);
          g.endFill();
          extraContainer.addChild(g);
          return;
        }
        g.beginFill(hoverExtra ? (dark ? 0x264034 : 0xd4e2cf) : (dark ? 0x1c2621 : 0xd8c6ac), 0.9);
        g.lineStyle(1.8, hoverExtra ? 0x5c9c78 : (dark ? 0x5f7469 : 0x8f775e), 0.9);
        g.drawRoundedRect(-hs + 1, -hs + 1, sl.s - 2, sl.s - 2, sl.s * 0.24);
        g.endFill();
        var txt = new PIXI.Text(MG.t('g.ants.extra'), {
          fontFamily: FONT,
          fontSize: Math.round(sl.s * 0.32),
          fontWeight: '800',
          fill: hoverExtra ? (dark ? 0x9ce0b8 : 0x396e52) : (dark ? 0x9cb0a5 : 0x6e5843)
        });
        txt.anchor.set(0.5);
        extraContainer.addChild(g, txt);
      }

      /* 蚂蚁路径：终点停在目标方块紧邻外侧约 0.58 格处，面对方块张颚啃咬，而不是一头撞进方块中心 */
      function makeAntPath(box, targetIdx, laneOff) {
        var slIdx = Math.max(0, S.slots.indexOf(box));
        var sl = L.slots[slIdx] || L.slots[0];
        var sx = sl.x + sl.s / 2;
        var sy = sl.y - sl.s * 0.04;
        var startColF = (sx - L.P.x) / L.P.cs - 0.5;
        var gpts = buildGridPath(S.cells, S.cols, S.rows, startColF, targetIdx);
        var pts = [{ x: sx + laneOff * 0.35, y: sy }];
        var len = gpts.length;
        for (var k = 0; k < len; k++) {
          var gp = gpts[k];
          var p = gridPoint(gp.gx, gp.gy);
          if (k === len - 1 && len >= 2) {
            /* 最后一段只走到方块边缘外侧，留出真实的啃咬站位 */
            var prevP = gridPoint(gpts[k - 1].gx, gpts[k - 1].gy);
            var dx = p.x - prevP.x, dy = p.y - prevP.y;
            var d = Math.hypot(dx, dy) || 1;
            var stopBack = L.P.cs * 0.62;
            pts.push({
              x: p.x - (dx / d) * stopBack + laneOff * 0.25,
              y: p.y - (dy / d) * stopBack + laneOff * 0.25
            });
          } else {
            pts.push({ x: p.x + laneOff, y: p.y + laneOff * 0.6 });
          }
        }
        var tbl = roundPolyline(pts, L.P.cs * 0.44);
        var tc = cellCenter(targetIdx);
        var stopPt = tbl.pts[tbl.pts.length - 1];
        tbl.faceBlockAng = Math.atan2(tc.y - stopPt.y, tc.x - stopPt.x);
        tbl.tileX = tc.x;
        tbl.tileY = tc.y;
        return tbl;
      }

      function spawnCrumbs(x, y, color, count) {
        var pal = PAL[color];
        for (var i = 0; i < count; i++) {
          var a = Math.random() * 6.2832;
          var sp = 28 + Math.random() * 62;
          S.crumbs.push({
            x: x, y: y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 28,
            s: 3 + Math.random() * 3.5,
            rot: Math.random() * 6.28,
            spin: (Math.random() - 0.5) * 6,
            life: 0, max: 0.38 + Math.random() * 0.24,
            num: i % 2 ? pal.num : 0xfff8eb
          });
        }
        if (S.crumbs.length > 100) S.crumbs.splice(0, S.crumbs.length - 100);
      }

      /* ---------- 游戏交互动作 ---------- */

      function canWork(color) { return pickTarget(S.cells, S.cols, S.rows, color, S.reserved) >= 0; }

      function frontRect(col) {
        var cc = L.cols[col];
        return { x: cc.x + (cc.w - cc.b) / 2, y: cc.y, s: cc.b };
      }

      function take(col) {
        if (!S.running) return;
        var lane = S.tray[col];
        if (!lane || !lane.length) return;
        if (S.slots.length >= S.maxSlots) {
          MG.toast(MG.t('g.ants.full'), 1500);
          playSfx('full');
          return;
        }
        var fr = frontRect(col);
        var box = lane.shift();
        var slotIdx = S.slots.length;
        var sl = L.slots[slotIdx];
        box.sent = 0;
        box.back = 0;
        box.cd = 0.22;
        box.waiting = false;
        box.fromX = fr.x + fr.s / 2;
        box.fromY = fr.y + fr.s / 2;
        box.curX = sl ? sl.x + sl.s / 2 : box.fromX;
        box.curY = sl ? sl.y + sl.s / 2 : box.fromY;
        box.fly = 0;
        box.bump = 0;
        S.slots.push(box);
        if (S.slots.length > S.peakSlots) S.peakSlots = S.slots.length;
        S.laneShift[col] = 1;
        S.dirty = true;
        S.stuckWarned = false;
        playSfx('pick');
        hud();
      }

      function addSlot() {
        if (!S.running || S.extraUsed) return;
        S.extraUsed = true;
        S.maxSlots = SLOTS + 1;
        S.stuckWarned = false;
        redrawExtraSlot();
        var ex = L.slots[SLOTS];
        if (ex) spawnCrumbs(ex.x + ex.s / 2, ex.y + ex.s / 2, 'g', 8);
        playSfx('extra');
        hud();
      }

      function finish(won) {
        if (S.done) return;
        S.done = true;
        S.running = false;
        var secs = Math.round(S.elapsed);
        var score = S.moved * 10;
        if (won) score += 400 + Math.max(0, 420 - secs) + (S.extraUsed ? 0 : 300);
        host.score(score);
        MG.audio.play(won ? 'win' : 'over');
        syncScene();
        host.finish({
          score: score,
          note: MG.t('g.ants.note', {
            reason: MG.t(won ? 'g.ants.done' : 'g.ants.jam'),
            moved: S.moved,
            secs: secs
          }),
          meta: { won: won, extra: S.extraUsed, peakSlots: S.peakSlots, moved: S.moved, seconds: secs }
        });
      }

      /* ---------- 每帧逻辑（蚂蚁六阶段行为机 + 同伴触角问候 + 巡逻工蚁） ---------- */

      function updateScouts(dt) {
        idleScouts.forEach(function (sc) {
          sc.timer -= dt;
          if (sc.state === 'sniff') {
            if (sc.timer <= 0) {
              sc.state = 'walk';
              var ang = (Math.random() - 0.5) * 2.4;
              sc.tx = L.nest.x + Math.cos(ang) * L.nest.s * 0.28;
              sc.ty = L.nest.y + L.nest.s * 0.26 + Math.sin(ang) * 5;
              sc.timer = 1.6 + Math.random() * 1.4;
            }
          } else {
            var dx = sc.tx - sc.x, dy = sc.ty - sc.y;
            var d = Math.hypot(dx, dy);
            if (d < 2 || sc.timer <= 0) {
              sc.state = 'sniff';
              sc.timer = 1.0 + Math.random() * 1.5;
            } else {
              var sp = 24 * dt;
              sc.ang = lerpAngle(sc.ang, Math.atan2(dy, dx), Math.min(1, dt * 8));
              sc.x += (dx / d) * Math.min(d, sp);
              sc.y += (dy / d) * Math.min(d, sp);
              sc.stride += dt * 9;
            }
          }
        });
      }

      function stepLogic(dt) {
        S.elapsed += dt;
        if (S.nestPulse > 0) S.nestPulse = Math.max(0, S.nestPulse - dt * 4.2);

        for (var c = 0; c < NCOL; c++) {
          if (S.laneShift[c] > 0) S.laneShift[c] = Math.max(0, S.laneShift[c] - dt * 5.2);
        }
        for (var wi = 0; wi < S.wiggle.length; wi++) {
          if (S.wiggle[wi] > 0) S.wiggle[wi] = Math.max(0, S.wiggle[wi] - dt * 6);
        }

        updateScouts(dt);

        /* 1. 槽位盒子飞入、补位、派遣蚂蚁 */
        S.slots.forEach(function (box, idx) {
          var sl = L.slots[idx];
          if (sl) {
            var tx = sl.x + sl.s / 2, ty = sl.y + sl.s / 2;
            if (box.fly < 1) {
              box.fly = Math.min(1, box.fly + dt * 4.2);
              var k = easeOutCubic(box.fly);
              box.curX = box.fromX + (tx - box.fromX) * k;
              box.curY = box.fromY + (ty - box.fromY) * k - Math.sin(box.fly * Math.PI) * 34;
              if (box.fly >= 1) box.bump = 1;
            } else {
              box.curX += (tx - box.curX) * Math.min(1, dt * 14);
              box.curY += (ty - box.curY) * Math.min(1, dt * 14);
            }
          }
          if (box.bump > 0) box.bump = Math.max(0, box.bump - dt * 5.5);

          box.cd -= dt;
          if (box.fly < 0.85 || box.sent >= box.n) { box.waiting = false; return; }
          var t = pickTarget(S.cells, S.cols, S.rows, box.c, S.reserved);
          if (t < 0) {
            var ownWorking = S.ants.some(function (a) {
              return a.box === box && (a.stage === 'emerge' || a.stage === 'out' || a.stage === 'nibble');
            });
            box.waiting = !ownWorking;
            return;
          }
          box.waiting = false;
          if (box.cd > 0) return;

          S.reserved[t] = true;
          S.vis[t] = 1;
          var laneOff = ((box.sent % 3) - 1) * 3.8;
          var path = makeAntPath(box, t, laneOff);
          var startSample = samplePath(path, 0);
          S.ants.push({
            box: box,
            idx: t,
            stage: 'emerge',     /* emerge → out → nibble → turn → back → deliver */
            st: 0,               /* 当前阶段计时 */
            p: 0,
            x: box.curX,
            y: box.curY - L.slots[0].s * 0.12,
            ang: -Math.PI / 2,
            startAng: startSample.ang,
            stride: Math.random() * 6.28,
            speedMul: 0.93 + Math.random() * 0.14,
            laneOff: laneOff,
            greet: 0,            /* 与迎面同伴触角打招呼计时 */
            chompCount: 0,
            path: path
          });
          box.sent++;
          box.cd = DISPATCH;
        });

        /* 2. 蚂蚁多阶段个体动作更新 */
        for (var i = S.ants.length - 1; i >= 0; i--) {
          var a = S.ants[i];
          if (a.greet > 0) a.greet = Math.max(0, a.greet - dt);

          if (a.stage === 'emerge') {
            /* 从颜色盒拱门探出头、左右摆触角嗅一嗅再出发 */
            a.st += dt;
            var ek = MG.clamp(a.st / 0.34, 0, 1);
            var p0 = a.path.pts[0];
            a.x = MG.lerp(a.box.curX, p0.x, easeOutCubic(ek));
            a.y = MG.lerp(a.box.curY - L.slots[0].s * 0.05, p0.y, easeOutCubic(ek));
            a.ang = lerpAngle(-Math.PI / 2, a.startAng, ek);
            a.stride += dt * 7;
            if (a.st >= 0.34) {
              a.stage = 'out';
              a.st = 0;
            }
          } else if (a.stage === 'out') {
            /* 慢步沿沙石道走，若与返程蚂蚁擦肩会轻微减速摆触角问候 */
            var greetSlow = a.greet > 0 ? 0.58 : 1;
            var spdOut = L.outSpeed * a.speedMul * greetSlow;
            a.p += (spdOut * dt) / a.path.len;
            var ps = samplePath(a.path, a.p);
            a.x = ps.x;
            a.y = ps.y;
            a.ang = lerpAngle(a.ang, ps.ang, Math.min(1, dt * 14));
            a.stride += dt * (spdOut * 0.14);
            if (a.p >= 1) {
              a.p = 1;
              a.stage = 'nibble';
              a.st = 0;
              a.chompCount = 0;
            }
          } else if (a.stage === 'nibble') {
            /* 停在方块旁，对准方块做 3 次张颚啃咬与用力后拽 */
            a.st += dt;
            a.ang = lerpAngle(a.ang, a.path.faceBlockAng, Math.min(1, dt * 16));
            var nibDur = 0.62;
            var chompIdx = Math.floor((a.st / nibDur) * 3);
            if (chompIdx > a.chompCount && chompIdx <= 2) {
              a.chompCount = chompIdx;
              S.wiggle[a.idx] = 1;
              spawnCrumbs(a.path.tileX, a.path.tileY, S.orig[a.idx], 2);
              playSfx('nibble');
            }
            if (a.st >= nibDur) {
              /* 真正撬下方块！此刻该格才变空，内层邻居才会露出 */
              S.cells[a.idx] = null;
              S.vis[a.idx] = 2;
              S.moved++;
              host.score(S.moved * 10);
              spawnCrumbs(a.path.tileX, a.path.tileY, S.orig[a.idx], 5);
              playSfx('bite');
              a.stage = 'turn';
              a.st = 0;
              a.turnFrom = a.ang;
              var backSample = samplePath(a.path, 0.99);
              a.turnTo = backSample.ang + Math.PI;
            }
          } else if (a.stage === 'turn') {
            /* 把撬下的陶釉块举到头前，稳稳转身 */
            a.st += dt;
            var tk = MG.clamp(a.st / 0.26, 0, 1);
            a.ang = lerpAngle(a.turnFrom, a.turnTo, easeOutCubic(tk));
            a.stride += dt * 8;
            if (a.st >= 0.26) {
              a.stage = 'back';
              a.st = 0;
            }
          } else if (a.stage === 'back') {
            /* 负重慢步搬回盒口（速度更沉稳，若盒位左移则平滑对齐新盒口） */
            a.path.pts[0].x = a.box.curX;
            a.path.pts[0].y = a.box.curY - L.slots[0].s * 0.18;
            var greetSlow2 = a.greet > 0 ? 0.65 : 1;
            var spdBack = L.backSpeed * a.speedMul * greetSlow2;
            a.p -= (spdBack * dt) / a.path.len;
            var bs = samplePath(a.path, Math.max(0, a.p));
            a.x = bs.x;
            a.y = bs.y;
            a.ang = lerpAngle(a.ang, bs.ang + Math.PI, Math.min(1, dt * 13));
            a.stride += dt * (spdBack * 0.16);
            if (a.p <= 0) {
              a.p = 0;
              a.stage = 'deliver';
              a.st = 0;
            }
          } else if (a.stage === 'deliver') {
            /* 把方块投进颜色盒拱门，自己钻回盒中 */
            a.st += dt;
            a.x = MG.lerp(a.x, a.box.curX, Math.min(1, dt * 12));
            a.y = MG.lerp(a.y, a.box.curY - L.slots[0].s * 0.04, Math.min(1, dt * 12));
            a.ang = lerpAngle(a.ang, Math.PI / 2, Math.min(1, dt * 12));
            if (a.st >= 0.24) {
              a.box.back++;
              a.box.bump = 0.8;
              S.nestPulse = 1;
              playSfx('drop');
              S.ants.splice(i, 1);
            }
          }
        }

        /* 3. 同伴擦肩触角问候检测（出窝蚂蚁遇到返程同伴时轻触触角） */
        for (var a1 = 0; a1 < S.ants.length; a1++) {
          var x1 = S.ants[a1];
          if (x1.stage !== 'out' || x1.greet > 0) continue;
          for (var a2 = 0; a2 < S.ants.length; a2++) {
            var x2 = S.ants[a2];
            if (x2.stage !== 'back') continue;
            var d2 = (x1.x - x2.x) * (x1.x - x2.x) + (x1.y - x2.y) * (x1.y - x2.y);
            if (d2 < 360) {
              x1.greet = 0.22;
              x2.greet = 0.22;
              break;
            }
          }
        }

        /* 4. 搬完的盒子离场 */
        var kept = [];
        var cleared = false;
        S.slots.forEach(function (box) {
          if (box.back >= box.n) {
            cleared = true;
            spawnCrumbs(box.curX, box.curY, box.c, 8);
          } else {
            kept.push(box);
          }
        });
        if (cleared) {
          S.slots = kept;
          playSfx('done');
          hud();
        }

        /* 5. 碎屑粒子物理 */
        for (var ci = S.crumbs.length - 1; ci >= 0; ci--) {
          var cr = S.crumbs[ci];
          cr.life += dt;
          if (cr.life >= cr.max) { S.crumbs.splice(ci, 1); continue; }
          cr.vy += 200 * dt;
          cr.vx *= Math.max(0, 1 - 2.4 * dt);
          cr.x += cr.vx * dt;
          cr.y += cr.vy * dt;
          cr.rot += cr.spin * dt;
        }

        if (S.moved >= S.total && !S.ants.length && !S.slots.length) { finish(true); return; }

        if (S.slots.length >= S.maxSlots && !S.ants.length) {
          var stuck = S.slots.every(function (box) { return box.sent < box.n && !canWork(box.c); });
          if (stuck) {
            if (!S.extraUsed) {
              if (!S.stuckWarned) { S.stuckWarned = true; MG.toast(MG.t('g.ants.stuck'), 3200); }
            } else {
              finish(false);
              return;
            }
          }
        }

        hudAcc += dt;
        if (hudAcc >= 0.5) { hudAcc = 0; hud(); }
      }

      /* ---------- 绘制关节化拟真蚂蚁（三角步态双节腿 + 独立摆动头腹 + 开合大颚） ---------- */

      function renderArticulatedAnt(parent, spec) {
        var sc = spec.scale;
        var c = new PIXI.Container();
        c.position.set(spec.x, spec.y);
        c.rotation = spec.ang;
        c.alpha = spec.alpha === undefined ? 1 : spec.alpha;

        /* 地面软阴影 */
        var sh = new PIXI.Sprite(tex.shadow);
        sh.anchor.set(0.5);
        sh.position.set(-2 * sc, 4 * sc);
        sh.width = 58 * sc;
        sh.height = 28 * sc;
        sh.alpha = 0.55;
        c.addChild(sh);

        /* 动态双节六足（真实昆虫三角步态：L1+R2+L3 与 R1+L2+R3 交替迈步）+ 触角 + 大颚 */
        var g = new PIXI.Graphics();
        var stride = spec.stride || 0;
        var moving = spec.moving !== undefined ? spec.moving : 1;
        var brace = spec.brace || 0;     /* 啃咬蓄力后蹬姿态 */
        var jawOpen = spec.jawOpen || 0; /* 大颚张角 */
        var antWig = spec.antWig || 0;   /* 触角嗅闻摆幅 */
        var headTurn = spec.headTurn || 0;
        var abWag = spec.abWag || 0;

        /* 身体前后蓄力位移（啃咬拉扯动作） */
        var bodyLunge = spec.lunge || 0;

        /* 六条双节折腿（基节 → 膝关节 → 跗节落脚点） */
        g.lineStyle(Math.max(1.3, 3.0 * sc), tex.legColor, 1);
        var anchorsX = [-6, 1, 7];
        var reachY = [18, 21, 19];
        var baseBiasX = [-7, 0, 8];
        for (var li = 0; li < 3; li++) {
          for (var side = -1; side <= 1; side += 2) {
            var tripod = ((li + (side > 0 ? 1 : 0)) % 2 === 0) ? 0 : Math.PI;
            var sw = Math.sin(stride + tripod) * 5.8 * moving - brace * 3.5;
            var lift = Math.max(0, Math.cos(stride + tripod)) * 2.2 * moving;
            var ax = (anchorsX[li] + bodyLunge * 0.6) * sc;
            var ay = side * 3.2 * sc;
            var fx = (baseBiasX[li] + sw) * sc;
            var fy = side * (reachY[li] - lift) * sc;
            var kx = (ax + fx) * 0.5 + (li === 0 ? -2.5 : 2.2) * sc;
            var ky = side * (reachY[li] * 0.62) * sc;
            g.moveTo(ax, ay);
            g.lineTo(kx, ky);
            g.lineTo(fx, fy);
          }
        }

        /* 头部坐标与旋转基准 */
        var hx = (7.5 + bodyLunge) * sc;
        var hy = 0;
        var cosH = Math.cos(headTurn), sinH = Math.sin(headTurn);
        function hpt(lx, ly) {
          return { x: hx + (lx * cosH - ly * sinH) * sc, y: hy + (lx * sinH + ly * cosH) * sc };
        }

        /* 一对大颚（啃咬时张合！） */
        g.lineStyle(Math.max(1.3, 2.8 * sc), tex.jawColor, 1);
        var jawSpread = 2.6 + jawOpen * 4.5;
        var jl0 = hpt(18, -3.5), jl1 = hpt(24.5, -jawSpread), jl2 = hpt(26.5, -jawSpread * 0.35);
        var jr0 = hpt(18, 3.5),  jr1 = hpt(24.5, jawSpread),  jr2 = hpt(26.5, jawSpread * 0.35);
        g.moveTo(jl0.x, jl0.y); g.quadraticCurveTo(jl1.x, jl1.y, jl2.x, jl2.y);
        g.moveTo(jr0.x, jr0.y); g.quadraticCurveTo(jr1.x, jr1.y, jr2.x, jr2.y);

        /* 一对曲柄触角（平时轻探，嗅闻或遇同伴时欢快摆动） */
        g.lineStyle(Math.max(1.1, 2.3 * sc), tex.legColor, 0.95);
        var wL = Math.sin(clock * 11 + stride) * (1.8 + antWig * 5.5);
        var wR = Math.cos(clock * 11.5 + stride) * (1.8 + antWig * 5.5);
        var al0 = hpt(16, -4.5), al1 = hpt(23, -11 + wL * 0.4), al2 = hpt(29, -13.5 + wL);
        var ar0 = hpt(16, 4.5),  ar1 = hpt(23, 11 + wR * 0.4),  ar2 = hpt(29, 13.5 + wR);
        g.moveTo(al0.x, al0.y); g.lineTo(al1.x, al1.y); g.lineTo(al2.x, al2.y);
        g.moveTo(ar0.x, ar0.y); g.lineTo(ar1.x, ar1.y); g.lineTo(ar2.x, ar2.y);
        c.addChild(g);

        /* 腹部精灵（绕腹柄关节自然摇摆） */
        var ab = new PIXI.Sprite(tex.antParts.abdomen);
        ab.anchor.set(46 / 64, 0.5);
        ab.position.set((-8 + bodyLunge * 0.4) * sc, 0);
        ab.scale.set(sc * (1 - brace * 0.04), sc * (1 + brace * 0.05));
        ab.rotation = abWag;
        c.addChild(ab);

        /* 胸部精灵 */
        var th = new PIXI.Sprite(tex.antParts.thorax);
        th.anchor.set(0.5, 0.5);
        th.position.set((bodyLunge * 0.7) * sc, 0);
        th.scale.set(sc);
        c.addChild(th);

        /* 头部精灵（独立转头、嗅闻歪头） */
        var hd = new PIXI.Sprite(tex.antParts.head);
        hd.anchor.set(16 / 52, 0.5);
        hd.position.set(hx, hy);
        hd.scale.set(sc);
        hd.rotation = headTurn;
        c.addChild(hd);

        /* 举着的陶釉像素块（转身时从地面抬起，负重行进时随步态轻晃，归盒时投进拱门） */
        if (spec.carryColor) {
          var carrySp = new PIXI.Sprite(tex.tiles[spec.carryColor]);
          carrySp.anchor.set(0.5);
          var csPx = 34 * sc * (spec.carryScale === undefined ? 1 : spec.carryScale);
          carrySp.width = csPx;
          carrySp.height = csPx;
          var bob = Math.abs(Math.sin(stride)) * 1.6 * sc;
          var reach = spec.carryReach === undefined ? 20 : spec.carryReach;
          var carryPt = hpt(reach, 0);
          carrySp.position.set(carryPt.x, carryPt.y - bob);
          carrySp.rotation = headTurn * 0.6 + Math.sin(stride) * 0.06;
          c.addChild(carrySp);
        }

        parent.addChild(c);
      }

      /* ---------- 同步全场景渲染 ---------- */

      function addCrateView(parent, cx, cy, size, color, count, opts) {
        opts = opts || {};
        var c = new PIXI.Container();
        c.position.set(cx, cy);
        c.scale.set(opts.scaleX || 1, opts.scaleY || 1);
        c.alpha = opts.alpha === undefined ? 1 : opts.alpha;

        var sp = new PIXI.Sprite(tex.crates[color]);
        sp.anchor.set(0.5);
        sp.width = size * 1.12;
        sp.height = size * 1.12;
        if (opts.tint !== undefined) sp.tint = opts.tint;
        c.addChild(sp);

        var pal = PAL[color];
        var lbl = new PIXI.Text(String(count), {
          fontFamily: FONT,
          fontSize: Math.round(size * 0.38),
          fontWeight: '800',
          fill: pal.textNum
        });
        lbl.anchor.set(0.5);
        lbl.position.set(0, -size * 0.055);
        if (opts.textAlpha !== undefined) lbl.alpha = opts.textAlpha;
        c.addChild(lbl);

        if (opts.progress !== undefined) {
          var g = new PIXI.Graphics();
          var pw = size * 0.54, ph = Math.max(3, size * 0.075);
          var py = size * 0.22;
          g.beginFill(0x000000, 0.22);
          g.drawRoundedRect(-pw / 2, py, pw, ph, ph / 2);
          g.endFill();
          g.beginFill(pal.textNum, 0.88);
          g.drawRoundedRect(-pw / 2, py, pw * MG.clamp(opts.progress, 0, 1), ph, ph / 2);
          g.endFill();
          c.addChild(g);
        }

        if (opts.ready) {
          var dot = new PIXI.Graphics();
          dot.beginFill(pal.textNum, 0.92);
          dot.drawCircle(size * 0.28, -size * 0.29, Math.max(2.6, size * 0.055));
          dot.endFill();
          c.addChild(dot);
        }

        parent.addChild(c);
      }

      function syncScene() {
        if (!L || !S) return;
        var dark = MG.theme.dark;
        if (dark !== curDark) rebuildScene();

        var pulse = 0.5 + 0.5 * Math.sin(clock * 5.2);
        var hoverColor = (S.running && hoverCol >= 0 && S.tray[hoverCol] && S.tray[hoverCol][0])
          ? S.tray[hoverCol][0].c : null;

        /* 1. 顶部铭牌进度 */
        var pct = S.total ? Math.round((S.moved / S.total) * 100) : 0;
        plaqueText.text = picName() + ' · ' + pct + '%';
        var pb = plaqueFill._box;
        plaqueFill.clear();
        if (pct > 0) {
          plaqueFill.beginFill(0x63a67f, 0.42);
          plaqueFill.drawRoundedRect(pb.x, pb.y, pb.w * (pct / 100), pb.h, 9);
          plaqueFill.endFill();
        }

        /* 2. 像素块状态（被蚂蚁啃咬时会真实晃动松动，撬下才消失！） */
        for (var i = 0; i < S.orig.length; i++) {
          var sp = tileSprites[i];
          if (!sp) continue;
          var gl = glowSprites[i];
          if (S.vis[i] === 2) {
            sp.visible = false;
            gl.visible = false;
            continue;
          }
          sp.visible = true;
          var exposed = isExposed(S.cells, S.cols, S.rows, i);
          sp.alpha = 1;
          sp.tint = exposed ? 0xffffff : (dark ? 0xbec8c2 : 0xebe4d8);

          var wig = S.wiggle[i];
          if (wig > 0) {
            var shake = Math.sin(wig * Math.PI * 3) * 2.2 * wig;
            sp.position.set(sp._homeX + shake, sp._homeY - wig * 1.4);
            sp.rotation = shake * 0.045;
            sp.scale.set(sp._baseS * (1 + wig * 0.06));
            gl.visible = false;
          } else {
            sp.position.set(sp._homeX, sp._homeY);
            sp.rotation = 0;
            var hovMatch = hoverColor && S.cells[i] === hoverColor && !S.reserved[i] && exposed;
            if (hovMatch) {
              sp.scale.set(sp._baseS * (1.06 + pulse * 0.04));
              gl.visible = true;
              gl.alpha = 0.55 + pulse * 0.35;
            } else {
              sp.scale.set(sp._baseS);
              gl.visible = false;
            }
          }
        }

        /* 3. 蚁窝微弹 */
        if (anthillSprite) {
          var bs = anthillSprite._baseS;
          anthillSprite.scale.set(bs * (1 + S.nestPulse * 0.06), bs * (1 - S.nestPulse * 0.04));
        }

        /* 4. 托盘与槽位颜色盒 */
        crateLayer.removeChildren().forEach(function (d) { d.destroy({ children: true }); });

        var depthTints = dark
          ? [0xffffff, 0xc8cfc9, 0xa8b2ab, 0x8f9992]
          : [0xffffff, 0xe4dcd0, 0xd1c7b8, 0xbeb3a3];

        for (var c = 0; c < NCOL; c++) {
          var lane = S.tray[c];
          var cc = L.cols[c];
          var cxMid = cc.x + cc.w / 2;
          var isHov = (c === hoverCol && S.running && lane.length > 0);

          var bd = colBadges[c];
          bd._bg.clear();
          bd._bg.beginFill(isHov ? (dark ? 0x355947 : 0xcbe0d2) : (dark ? 0x1d2722 : 0xd6c3a8));
          bd._bg.drawCircle(0, 0, 9.5);
          bd._bg.endFill();
          bd._lbl.style.fill = isHov ? (dark ? 0xa3ecc2 : 0x2d6347) : (dark ? 0x9fb3a8 : 0x6b5642);

          var shiftPx = easeOutCubic(S.laneShift[c]) * cc.stepY;
          for (var k = Math.min(lane.length, SHOW) - 1; k >= 0; k--) {
            var bb = lane[k];
            var size = k === 0 ? cc.b : cc.b * (0.88 - k * 0.045);
            var lift = (k === 0 && isHov) ? -4 : 0;
            var cy = cc.y + k * cc.stepY + cc.b / 2 + lift + shiftPx;
            var workable = k === 0 && canWork(bb.c);
            var tint = k === 0 ? (workable ? 0xffffff : (dark ? 0xd4dcd6 : 0xebe4d9)) : depthTints[k];
            addCrateView(crateLayer, cxMid, cy, size, bb.c, bb.n, {
              tint: tint,
              textAlpha: k === 0 ? 1 : (0.86 - k * 0.08),
              ready: workable
            });
          }
          colMoreTexts[c].text = lane.length > SHOW ? ('+' + (lane.length - SHOW)) : '';
        }

        var slotCrateS = L.slots[0].s * 0.92;
        S.slots.forEach(function (bx) {
          var bounce = bx.bump > 0 ? Math.sin(bx.bump * Math.PI) * 0.11 : 0;
          var sc = bx.fly < 1 ? (0.88 + 0.14 * easeOutBack(bx.fly)) : 1;
          addCrateView(crateLayer, bx.curX, bx.curY, slotCrateS, bx.c, bx.n - bx.back, {
            tint: bx.waiting ? (dark ? 0x9aa49e : 0xc6bdb0) : 0xffffff,
            textAlpha: bx.waiting ? 0.72 : 1,
            scaleX: sc * (1 + bounce),
            scaleY: sc * (1 - bounce * 0.7),
            progress: (bx.n - bx.back) / bx.n
          });
        });

        /* 5. 巡逻小工蚁 + 搬运工蚁渲染 */
        antLayer.removeChildren().forEach(function (d) { d.destroy({ children: true }); });
        var antScale = MG.clamp((L.P.cs * 0.90) / 56, 0.30, 0.72);

        idleScouts.forEach(function (sc) {
          var sniffing = sc.state === 'sniff';
          renderArticulatedAnt(antLayer, {
            x: sc.x,
            y: sc.y,
            ang: sc.ang,
            scale: antScale * 0.84,
            stride: sc.stride,
            moving: sniffing ? 0 : 0.75,
            headTurn: sniffing ? Math.sin(clock * 4.2) * 0.28 : 0,
            abWag: sniffing ? Math.sin(clock * 2.5) * 0.06 : Math.sin(sc.stride) * 0.08,
            antWig: sniffing ? 0.9 : 0.2
          });
        });

        S.ants.forEach(function (a) {
          var moving = 1, brace = 0, jawOpen = 0, lunge = 0, headTurn = 0, abWag = 0, antWig = 0.2;
          var carryColor = null, carryScale = 1, carryReach = 21;
          var alpha = 1;

          if (a.stage === 'emerge') {
            var ek = MG.clamp(a.st / 0.34, 0, 1);
            alpha = MG.clamp(ek * 1.6, 0.2, 1);
            moving = 0.5;
            headTurn = Math.sin(ek * Math.PI * 2) * 0.32;
            antWig = 1.1;
          } else if (a.stage === 'out') {
            abWag = Math.sin(a.stride) * 0.09;
            headTurn = Math.sin(a.stride * 0.5) * 0.07 + (a.greet > 0 ? Math.sin(clock * 22) * 0.22 : 0);
            antWig = a.greet > 0 ? 1.3 : 0.3;
          } else if (a.stage === 'nibble') {
            moving = 0.15;
            var cyc = (a.st / 0.62) * 3 * Math.PI * 2;
            jawOpen = 0.5 + 0.5 * Math.cos(cyc);
            lunge = Math.sin(cyc) * 3.8;
            brace = Math.max(0, -Math.sin(cyc)) * 0.9;
            abWag = Math.sin(cyc) * 0.12;
            headTurn = Math.sin(cyc * 0.5) * 0.08;
            antWig = 0.75;
          } else if (a.stage === 'turn') {
            var tk = MG.clamp(a.st / 0.26, 0, 1);
            moving = 0.55;
            carryColor = S.orig[a.idx];
            carryScale = 0.72 + 0.28 * easeOutBack(tk);
            carryReach = 24 - tk * 3;
            jawOpen = 0.35;
          } else if (a.stage === 'back') {
            carryColor = S.orig[a.idx];
            jawOpen = 0.32;
            abWag = Math.sin(a.stride) * 0.06;
            headTurn = a.greet > 0 ? Math.sin(clock * 20) * 0.16 : 0;
            antWig = a.greet > 0 ? 1.1 : 0.25;
          } else if (a.stage === 'deliver') {
            var dk2 = MG.clamp(a.st / 0.24, 0, 1);
            carryColor = S.orig[a.idx];
            carryScale = 1 - dk2 * 0.65;
            carryReach = 21 + dk2 * 10;
            alpha = 1 - dk2 * 0.85;
            moving = 0.4;
          }

          renderArticulatedAnt(antLayer, {
            x: a.x,
            y: a.y,
            ang: a.ang,
            scale: antScale,
            alpha: alpha,
            stride: a.stride,
            moving: moving,
            brace: brace,
            jawOpen: jawOpen,
            lunge: lunge,
            headTurn: headTurn,
            abWag: abWag,
            antWig: antWig,
            carryColor: carryColor,
            carryScale: carryScale,
            carryReach: carryReach
          });
        });

        /* 6. 碎屑粒子 */
        fxLayer.removeChildren().forEach(function (d) { d.destroy(); });
        if (S.crumbs.length) {
          var fg = new PIXI.Graphics();
          S.crumbs.forEach(function (cr) {
            var k2 = 1 - cr.life / cr.max;
            fg.beginFill(cr.num, k2 * 0.9);
            fg.drawRoundedRect(cr.x - cr.s / 2, cr.y - cr.s / 2, cr.s, cr.s, cr.s * 0.3);
            fg.endFill();
          });
          fxLayer.addChild(fg);
        }
      }

      app.ticker.add(function () {
        var dt = Math.min(0.05, app.ticker.deltaMS / 1000);
        clock += dt;
        if (S && S.running) stepLogic(dt);
        else if (S) updateScouts(dt);
        syncScene();
      });

      function resize() {
        var wPx = Math.max(300, stage.clientWidth || 800);
        var hPx = Math.max(520, stage.clientHeight || 820);
        app.renderer.resize(wPx, hPx);
        if (S) {
          rebuildScene();
          syncScene();
        }
      }

      /* ---------- 指针与键盘输入 ---------- */

      function hit(px, py) {
        if (!L) return null;
        for (var c = 0; c < NCOL; c++) {
          var r = frontRect(c);
          var padH = 10;
          if (px >= r.x - padH && px <= r.x + r.s + padH && py >= r.y - padH && py <= r.y + r.s + padH) {
            return { col: c };
          }
        }
        var ex = L.slots[SLOTS];
        if (ex && px >= ex.x - 4 && px <= ex.x + ex.s + 4 && py >= ex.y - 4 && py <= ex.y + ex.s + 4) {
          return { extra: true };
        }
        return null;
      }

      var offDown = MG.on(viewEl, 'pointerdown', function (e) {
        if (!S || !S.running || !L) return;
        var rect = viewEl.getBoundingClientRect();
        var h = hit(e.clientX - rect.left, e.clientY - rect.top);
        if (!h) return;
        e.preventDefault();
        if (h.extra) addSlot();
        else take(h.col);
      });

      var offMove = MG.on(viewEl, 'pointermove', function (e) {
        if (!L || !S) return;
        var rect = viewEl.getBoundingClientRect();
        var h = S.running ? hit(e.clientX - rect.left, e.clientY - rect.top) : null;
        var nextCol = (h && h.col !== undefined && S.tray[h.col].length) ? h.col : -1;
        var nextEx = !!(h && h.extra && !S.extraUsed);
        if (nextEx !== hoverExtra) {
          hoverExtra = nextEx;
          redrawExtraSlot();
        }
        hoverCol = nextCol;
        viewEl.style.cursor = (hoverCol >= 0 || hoverExtra) ? 'pointer' : '';
      });

      var offLeave = MG.on(viewEl, 'pointerleave', function () {
        hoverCol = -1;
        if (hoverExtra) { hoverExtra = false; redrawExtraSlot(); }
        viewEl.style.cursor = '';
      });

      var offKey = MG.on(w, 'keydown', function (e) {
        if (!S || !S.running) return;
        if (e.key >= '1' && e.key <= String(NCOL)) { e.preventDefault(); take(Number(e.key) - 1); }
        else if (e.key === 'e' || e.key === 'E') { e.preventDefault(); addSlot(); }
      });

      var offResize;
      if (w.ResizeObserver) {
        var ro = new w.ResizeObserver(function () { resize(); });
        ro.observe(stage);
        offResize = function () { ro.disconnect(); };
      } else {
        offResize = MG.on(w, 'resize', resize);
      }

      newLevel();
      rebuildScene();
      syncScene();
      hud();
      host.score(0);

      return {
        start: function () {
          if (S.dirty || S.done) {
            newLevel();
            rebuildScene();
          }
          S.running = true;
          S.dirty = true;
          app.ticker.start();
          hud();
          host.score(0);
        },
        pause: function () {
          if (!S.running) return;
          S.running = false;
          syncScene();
          app.ticker.stop();
        },
        resume: function () {
          if (S.running || S.done) return;
          S.running = true;
          app.ticker.start();
        },
        destroy: function () {
          S.running = false;
          offDown();
          offMove();
          offLeave();
          offKey();
          offResize();
          app.ticker.stop();
          tex.destroy();
          app.destroy(true, { children: true });
        }
      };
    }
  });

  MG._ants = { PICS: PICS, generate: generate, pickTarget: pickTarget, isExposed: isExposed, buildGridPath: buildGridPath };
})(window);
