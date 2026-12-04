// SDK Pods — small progressive enhancements. The site works without this file.
(() => {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  // Theme toggle: follows the OS until the visitor picks one.
  const toggle = document.querySelector("[data-theme-toggle]");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const current =
        root.dataset.theme ||
        (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      const next = current === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      store.set("theme", next);
    });
  }

  // Phone menu: on narrow screens the nav links fold into a menu button.
  // Built here so pages without JS keep the plain link row.
  (() => {
    const top = document.querySelector(".top");
    const nav = top && top.querySelector(".nav");
    const tools = nav && nav.querySelector(".tools");
    const links = nav ? [...nav.querySelectorAll(":scope > a")] : [];
    if (!tools || !links.length) return;
    const zh = (root.lang || "").toLowerCase().startsWith("zh");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-menu";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "nav-panel");
    btn.setAttribute("aria-label", zh ? "打开菜单" : "Open menu");
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    const panel = document.createElement("nav");
    panel.className = "nav-panel";
    panel.id = "nav-panel";
    panel.hidden = true;
    panel.setAttribute("aria-label", zh ? "菜单" : "Menu");
    const here = location.pathname;
    links.forEach((a) => {
      const c = a.cloneNode(true);
      c.removeAttribute("class");
      const u = new URL(a.href, location.href);
      if (u.origin === location.origin && u.pathname === here && !u.hash) c.setAttribute("aria-current", "page");
      if (a.target === "_blank") c.insertAdjacentHTML("beforeend", ' <span aria-hidden="true">↗</span>');
      panel.append(c);
    });
    tools.append(btn);
    top.append(panel);
    root.classList.add("has-menu");
    const set = (open) => {
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? (zh ? "关闭菜单" : "Close menu") : (zh ? "打开菜单" : "Open menu"));
      top.classList.toggle("menu-open", open);
    };
    btn.addEventListener("click", () => set(panel.hidden));
    panel.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    document.addEventListener("click", (e) => { if (!panel.hidden && !top.contains(e.target)) set(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { set(false); btn.focus(); } });
    matchMedia("(min-width: 641px)").addEventListener("change", (m) => { if (m.matches) set(false); });
  })();

  // Remember the chosen language so the root page redirects there next time.
  document.querySelectorAll("[data-lang-switch]").forEach((a) => {
    a.addEventListener("click", () => store.set("lang", a.dataset.langSwitch));
  });

  // Copy buttons for one-line commands.
  document.querySelectorAll(".cmd button").forEach((btn) => {
    const label = btn.textContent;
    btn.addEventListener("click", async () => {
      const code = btn.parentElement.querySelector("code");
      if (!code || !navigator.clipboard) return;
      try {
        await navigator.clipboard.writeText(code.textContent.trim());
        btn.textContent = btn.dataset.done || "✓";
        setTimeout(() => { btn.textContent = label; }, 1400);
      } catch { /* clipboard denied */ }
    });
  });

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Hero stage: a stone worked in four passes (切 磋 琢 磨), looping. CSS does
  // the drawing; this only steps data-pass on the figure, updates the readouts
  // and pauses when the hero is off-screen or the tab is hidden. The markup
  // already shows the finished pass 4, which reduced-motion visitors keep.
  (() => {
    const stage = document.querySelector(".h-stage");
    if (!stage || calm) return;
    const zh = (document.documentElement.lang || "").toLowerCase().startsWith("zh");
    const t = [1, 2, 3, 4].map((n) => stage.querySelector(".t" + n));
    if (t.some((el) => !el)) return;
    const pass = zh ? ["切", "磋", "琢", "磨"] : ["CUT", "FILE", "CARVE", "POLISH"];
    const state = zh ? ["粗胚", "平整", "纹样", "镜面"] : ["ROUGH", "LEVEL", "PATTERNED", "POLISHED"];
    const tol = ["±0.40", "±0.12", "±0.03", "±0.01"];
    const dur = [2800, 2400, 2800, 3300]; // ms per pass; the fade between loops adds 0.8 s
    const FADE = 800, CUT_AT = 1500;
    let cur = 3, bar = -1, t0 = 0, raf = 0, timer = 0, cutTimer = 0;
    let onScreen = true, running = false;

    const readout = (i) => {
      t[0].innerHTML = `PASS 0${i + 1}/04 · <b>${pass[i]}</b>`;
      t[1].innerHTML = `TOL · <b>${tol[i]}</b> mm`;
      t[2].innerHTML = `SURFACE · <b>${state[i]}</b>`;
    };
    const meter = (p) => {
      const q = Math.round(Math.min(p, 1) * 50); // 2% steps
      if (q === bar) return;
      bar = q;
      const on = Math.round(q / 5);
      t[3].textContent = "█".repeat(on) + "░".repeat(10 - on) + " " + String(q * 2).padStart(2, " ") + "%";
    };
    const tick = () => {
      raf = 0;
      if (!running) return;
      meter((performance.now() - t0) / dur[cur]);
      raf = requestAnimationFrame(tick);
    };
    const enter = (i) => {
      cur = i; bar = -1; t0 = performance.now();
      stage.dataset.pass = i + 1;
      stage.classList.remove("cut");
      readout(i);
      meter(0);
      clearTimeout(cutTimer);
      if (i === 0) cutTimer = setTimeout(() => stage.classList.add("cut"), CUT_AT);
      timer = setTimeout(() => {
        if (i < 3) return enter(i + 1);
        meter(1);
        stage.dataset.pass = 0; // fade the stone out, then start over
        timer = setTimeout(() => enter(0), FADE);
      }, dur[i]);
    };
    const run = () => {
      if (running || !onScreen || document.hidden) return;
      running = true;
      if (stage.dataset.pass === "4" && !stage.classList.contains("live")) {
        // first start: snap to the beginning without transitions
        stage.classList.add("live", "boot");
        enter(0);
        void stage.offsetWidth;
        stage.classList.remove("boot");
      } else {
        enter(Math.max(0, (+stage.dataset.pass || 0) - 1));
      }
      raf = requestAnimationFrame(tick);
    };
    const halt = () => {
      running = false;
      clearTimeout(timer); clearTimeout(cutTimer); cancelAnimationFrame(raf);
    };
    const sync = () => (onScreen && !document.hidden ? run() : halt());
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.05 }).observe(stage);
    }
    document.addEventListener("visibilitychange", sync);
    sync();
  })();

  // Recent updates: refresh the hand-written log from GitHub Releases.
  const log = document.querySelector("ul.h-log[data-auto]");
  if (log) {
    const zh = (document.documentElement.lang || "").toLowerCase().startsWith("zh");
    const repos = [
      ["txwmemoria/lingo-dict", "LingoDict", "apps/lingo-dict/#download"],
      ["txwmemoria/sync-work", "sw", "apps/sync-work/"],
    ];
    const KEY = "sdk.releases", TTL = 6 * 3600 * 1000;
    const load = async () => {
      try {
        const c = JSON.parse(localStorage.getItem(KEY) || "null");
        if (c && Date.now() - c.t < TTL && Array.isArray(c.items)) return c.items;
      } catch (e) {}
      const items = [];
      let ok = false;
      await Promise.all(repos.map(async ([repo, name, href]) => {
        try {
          const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers: { Accept: "application/vnd.github+json" } });
          if (!res.ok) return;
          const list = await res.json();
          ok = true;
          list.forEach((r) => {
            if (r.draft || r.prerelease || !/^v/.test(r.tag_name || "")) return;
            const ver = r.tag_name.slice(1);
            const t = (r.name || "").trim();
            const bare = t.replace(new RegExp("^" + name + "\\s*", "i"), "").replace(/^v/i, "").trim();
            const title = t && bare !== ver ? t : "";
            items.push({ date: (r.published_at || r.created_at || "").slice(0, 10), name, ver, href, title });
          });
        } catch (e) {}
      }));
      if (ok) { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), items })); } catch (e) {} }
      return items;
    };
    load().then((items) => {
      if (!items.length) return;
      const key = (n, v) => (n + " " + v).toLowerCase();
      // 每个产品只列最新的一版，免得同一个产品的历史版本把别的更新挤出去
      const latest = new Map();
      items.forEach((i) => {
        const cur = latest.get(i.name);
        if (!cur || i.date > cur.date) latest.set(i.name, i);
      });
      // 手写的条目：同一版本就沿用手写的说明（比默认文案具体），旧版本丢掉，其余（比如小游戏的更新）照留
      const written = new Map();
      const others = [];
      [...log.children].forEach((li) => {
        const what = ((li.querySelector(".what") || {}).textContent || "").trim();
        const a = li.querySelector("p a");
        const row = { date: (li.querySelector("time") || {}).textContent || "", what, href: a && a.getAttribute("href"), text: a ? a.textContent : "" };
        if (/^(LingoDict|sw)\s+\d/i.test(what)) written.set(what.toLowerCase(), row);
        else others.push(row);
      });
      const rows = [...latest.values()].map((i) => {
        const hand = written.get(key(i.name, i.ver));
        return {
          date: i.date, what: `${i.name} ${i.ver}`, href: i.href,
          text: (hand && hand.text) || i.title || (zh ? "发布新版本，安装包可在介绍页下载。" : "New release; installers are on the guide page."),
        };
      }).concat(others);
      rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
      const frag = document.createDocumentFragment();
      rows.slice(0, 5).forEach((r) => {
        const li = document.createElement("li");
        const tm = document.createElement("time"); tm.textContent = r.date;
        const w = document.createElement("span"); w.className = "what"; w.textContent = r.what;
        const p = document.createElement("p"), a = document.createElement("a");
        a.href = r.href || "#"; a.textContent = r.text; p.append(a);
        li.append(tm, w, p);
        frag.append(li);
      });
      log.replaceChildren(frag);
    });
  }

  // Hero terminal: type the command, then print the output line by line.
  const code = document.querySelector(".hero .term code, [data-typing] code");
  if (code && !calm) {
    code.innerHTML = code.innerHTML
      .split("\n")
      .map((line) => `<span class="tl">${line}</span>`)
      .join("\n");
    code.classList.add("typing");

    const lines = [...code.querySelectorAll(".tl")];
    const caret = document.createElement("span");
    caret.className = "caret";
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    (async () => {
      const first = lines[0];
      const cmd = first.lastChild; // text node: " sw verify"
      const text = cmd.textContent;
      cmd.textContent = " ";
      first.append(caret);
      first.classList.add("on");
      await wait(900);
      for (const ch of text.slice(1)) {
        cmd.textContent += ch;
        await wait(55 + Math.random() * 60);
      }
      const pauses = [450, 180, 320, 260, 650, 750, 380];
      for (let i = 1; i < lines.length; i++) {
        await wait(pauses[i - 1] || 250);
        lines[i].classList.add("on");
        lines[i].append(caret);
      }
    })();
  }

  // Scroll reveal: only blocks that start below the fold are hidden, so
  // nothing visible on load ever flashes.
  if (!calm && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("in");
          io.unobserve(e.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    document
      .querySelectorAll(".section > .wrap > .section-head, .work, .about > div, .prose > h2, .prose > pre, .prose > .table-scroll, .h-head, .h-work, .h-habit, .h-log li")
      .forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight) return;
        el.classList.add("reveal");
        io.observe(el);
      });
  }

  // Footer wordmark: "SDK Pods" set in dots. Brush over it with the mouse or a
  // finger and the dots scatter like dust, then settle back into the letters.
  // Runs only while the footer is on screen; reduced-motion gets a still image.
  (() => {
    const foot = document.querySelector("footer.foot");
    if (!foot || !window.HTMLCanvasElement) return;
    const zh = (root.lang || "").toLowerCase().startsWith("zh");
    const box = document.createElement("div");
    box.className = "foot-art";
    box.setAttribute("aria-hidden", "true");
    box.innerHTML = '<div class="wrap"><p class="foot-art-hint"></p><canvas></canvas></div>';
    foot.append(box);
    foot.classList.add("has-art");
    const cv = box.querySelector("canvas");
    const hint = box.querySelector(".foot-art-hint");
    const ctx = cv.getContext("2d");
    if (!ctx) { box.remove(); return; }
    const HINT = zh ? "用鼠标拂过这些字" : "Brush over the letters";
    const touchy = matchMedia("(hover: none)").matches;
    hint.textContent = touchy ? (zh ? "用手指划过这些字" : "Swipe across the letters") : HINT;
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
      const font = (px) => `700 ${px}px ${getComputedStyle(root).getPropertyValue("--mono") || "monospace"}`;
      // Fit the word to the width on a small grid canvas: one pixel per dot.
      const g = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      // Monospace spaces are wide, so set the two words with a narrower gap.
      const GAP = 0.12;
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
    new MutationObserver(recolour).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolour);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { lastW = -1; if (built) build(); });
  })();
})();
