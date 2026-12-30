// SDK Pods — footer wordmark, shared by the site pages and the game pages.
// "SDK Pods" set in dots; brush over it with the mouse or a finger and the
// dots scatter like dust, then settle back. Brings its own styles, runs only
// while the footer is on screen, and stays still for reduced motion.
(() => {
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = `
.foot.has-art { padding-bottom: 0; }
.foot-art { flex-basis: 100%; width: 100%; margin-top: 0.9rem; text-align: left; }
.foot-art-in { position: relative; width: min(100% - var(--gutter, 0px) * 2, var(--max, 1120px)); margin-inline: auto; padding-top: 1.5rem; }
.foot-art canvas { display: block; width: 100%; aspect-ratio: 5.4; touch-action: pan-y; cursor: crosshair; }
.foot-art-hint { position: absolute; right: 0; top: 0; margin: 0; font: 0.85rem/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif; color: var(--ink-2, var(--muted, #667)); font-variant-numeric: tabular-nums; pointer-events: none; }
body.faking .foot-art { visibility: hidden; }
`;
  const foot = document.querySelector("footer.foot");
  if (!foot || !window.HTMLCanvasElement) return;
  const isZh = () => (root.lang || "").toLowerCase().startsWith("zh");
  let zh = isZh();
  const box = document.createElement("div");
  box.className = "foot-art";
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = '<div class="foot-art-in"><p class="foot-art-hint"></p><canvas></canvas></div>';
  const st = document.createElement("style");
  st.textContent = css;
  document.head.append(st);
  foot.append(box);
  foot.classList.add("has-art");
  const cv = box.querySelector("canvas");
  const hint = box.querySelector(".foot-art-hint");
  const ctx = cv.getContext("2d");
  if (!ctx) { box.remove(); return; }
  const touchy = matchMedia("(hover: none)").matches;
  const idle = () => (touchy ? (zh ? "用手指划过这些字" : "Swipe across the letters") : (zh ? "用鼠标拂过这些字" : "Brush over the letters"));
  hint.textContent = idle();
  const fmt = (n) => n.toLocaleString(zh ? "zh-CN" : "en");
  const said = (n) => (zh ? `拂起了 ${fmt(n)} 粒尘` : `${fmt(n)} specks of dust brushed`);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  let W = 0, H = 0, cell = 6, dots = null, n = 0;
  let colInk = "#0b0d12", colHot = "#007a52", restA = 0.16;
  let raf = 0, visible = false, awake = false, built = false, lastW = -1;
  const ptr = { x: 0, y: 0, vx: 0, vy: 0, in: false, t: 0 };
  let brushed = 0;

  const readColours = () => {
    const cs = getComputedStyle(root);
    colInk = cs.getPropertyValue("--ink").trim() || colInk;
    colHot = cs.getPropertyValue("--accent").trim() || colHot;
    const dark = (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
    restA = dark ? 0.2 : 0.15;
  };

  const build = () => {
    const w = Math.round(cv.parentElement.clientWidth);
    if (!w || w === lastW) return;
    lastW = w;
    cell = Math.max(4, Math.min(9, Math.round(w / 150)));
    const cols = Math.floor(w / cell);
    const font = (px) => `700 ${px}px "SDK Pods Display", "Helvetica Neue", Arial, sans-serif`; // the site's heading face
    // Fit the word to the width on a small grid canvas: one pixel per dot.
    const g = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const GAP = 0.24;
    g.font = font(100);
    const wide = g.measureText("SDK").width + g.measureText("Pods").width + 100 * GAP;
    const size = Math.floor(100 * cols / wide);
    g.font = font(size);
    const mm = g.measureText("SDK Pods");
    const wS = g.measureText("SDK").width, wP = g.measureText("Pods").width;
    const total = wS + size * GAP + wP;
    const asc = Math.ceil(mm.actualBoundingBoxAscent || size * 0.72);
    const desc = Math.ceil(mm.actualBoundingBoxDescent || 0);
    const rows = asc + desc + 2;
    g.canvas.width = cols;
    g.canvas.height = rows;
    g.font = font(size);
    g.fillStyle = "#000";
    g.textBaseline = "alphabetic";
    const x0 = Math.round((cols - total) / 2);
    g.fillText("SDK", x0, asc + 1);
    g.fillText("Pods", Math.round(x0 + wS + size * GAP), asc + 1);
    const px = g.getImageData(0, 0, cols, rows).data;
    const list = [];
    for (let y = 0; y < rows; y++) {
      const f = y / rows;
      const keep = 1 - Math.max(0, (f - 0.3) / 0.7) * 0.92; // dissolve toward the bottom
      for (let x = 0; x < cols; x++) {
        if (px[(y * cols + x) * 4 + 3] < 128) continue;
        if (BAYER[(y & 3) * 4 + (x & 3)] / 16 >= keep) continue;
        list.push(x, y);
      }
    }
    n = list.length / 2;
    dots = new Float32Array(n * 6); // hx, hy, x, y, vx, vy
    for (let i = 0; i < n; i++) {
      const hx = (list[i * 2] + 0.5) * cell, hy = (list[i * 2 + 1] + 0.5) * cell;
      dots.set([hx, hy, hx, hy, 0, 0], i * 6);
    }
    W = w;
    H = rows * cell;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    built = true;
    draw();
  };

  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    const s = cell * 0.74, h = s / 2;
    ctx.fillStyle = colInk;
    ctx.globalAlpha = restA;
    ctx.beginPath();
    const hot = [];
    for (let i = 0; i < n; i++) {
      const o = i * 6, x = dots[o + 2], y = dots[o + 3];
      const d = Math.abs(x - dots[o]) + Math.abs(y - dots[o + 1]);
      if (d > 1.5) { hot.push(o, d); continue; }
      ctx.rect(x - h, y - h, s, s);
    }
    ctx.fill();
    if (hot.length) {
      ctx.fillStyle = colHot;
      for (let k = 0; k < hot.length; k += 2) {
        const o = hot[k], d = hot[k + 1];
        ctx.globalAlpha = Math.min(0.85, 0.25 + d / (cell * 10));
        ctx.fillRect(dots[o + 2] - h, dots[o + 3] - h, s, s);
      }
    }
    if (ptr.in && !touchy) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = colHot;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ptr.x, ptr.y, cell * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  const step = () => {
    raf = 0;
    if (!visible || !built) return;
    const R = cell * 7, R2 = R * R;
    const speed = Math.hypot(ptr.vx, ptr.vy);
    const active = ptr.in && performance.now() - ptr.t < 120;
    let moving = false;
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      let x = dots[o + 2], y = dots[o + 3], vx = dots[o + 4], vy = dots[o + 5];
      if (active) {
        const dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1, fall = (1 - d / R) ** 2;
          const push = (2.2 + Math.min(speed, 60) * 0.32) * fall;
          const wasHome = Math.abs(x - dots[o]) + Math.abs(y - dots[o + 1]) < cell;
          vx += (dx / d) * push + ptr.vx * 0.22 * fall + (Math.random() - 0.5) * 1.6 * fall;
          vy += (dy / d) * push + ptr.vy * 0.22 * fall - (0.8 + Math.random()) * fall;
          if (wasHome && push > 1) brushed++;
        }
      }
      vx = (vx + (dots[o] - x) * 0.018) * 0.9;
      vy = (vy + (dots[o + 1] - y) * 0.018) * 0.9;
      x += vx; y += vy;
      if (Math.abs(vx) + Math.abs(vy) > 0.02 || Math.abs(x - dots[o]) + Math.abs(y - dots[o + 1]) > 0.3) moving = true;
      else { x = dots[o]; y = dots[o + 1]; vx = vy = 0; }
      dots[o + 2] = x; dots[o + 3] = y; dots[o + 4] = vx; dots[o + 5] = vy;
    }
    ptr.vx *= 0.6; ptr.vy *= 0.6;
    draw();
    if (brushed) hint.textContent = said(brushed);
    awake = moving || active;
    if (awake) raf = requestAnimationFrame(step);
  };
  const wake = () => { if (!raf && visible) raf = requestAnimationFrame(step); };

  const at = (e) => {
    const r = cv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const now = performance.now();
    if (ptr.in && now - ptr.t < 100) { ptr.vx = x - ptr.x; ptr.vy = y - ptr.y; } else { ptr.vx = ptr.vy = 0; }
    ptr.x = x; ptr.y = y; ptr.t = now; ptr.in = true;
    wake();
  };

  if (!calm) {
    cv.addEventListener("pointermove", at);
    cv.addEventListener("pointerdown", at);
    cv.addEventListener("pointerleave", () => { ptr.in = false; wake(); });
    cv.addEventListener("touchmove", (e) => { if (e.touches[0]) at(e.touches[0]); }, { passive: true });
    cv.addEventListener("touchend", () => { ptr.in = false; wake(); }, { passive: true });
  } else {
    hint.hidden = true;
  }

  const start = () => { readColours(); build(); };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible) { if (!built) start(); wake(); }
    }, { rootMargin: "200px 0px" }).observe(box);
  } else { visible = true; start(); }
  let rt = 0;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (built || visible) build(); }, 150); }).observe(box);
  const recolour = () => { readColours(); if (built) draw(); };
  new MutationObserver(() => {
    recolour();
    if (isZh() !== zh) { zh = isZh(); hint.textContent = brushed ? said(brushed) : idle(); }
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "lang"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolour);
  // The game pages do not carry the heading face in their styles, so the script brings it along.
  if (window.FontFace) {
    new FontFace("SDK Pods Display", 'url("/assets/fonts/familjen-grotesk.woff2")', { weight: "400 700" }).load()
      .then((f) => { document.fonts.add(f); lastW = -1; if (built) build(); }).catch(() => {});
  }
})();
