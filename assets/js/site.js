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
    matchMedia("(min-width: 761px)").addEventListener("change", (m) => { if (m.matches) set(false); });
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

  // Recent updates: refresh the hand-written log from GitHub Releases.
  const log = document.querySelector("ul.log[data-auto]");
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
      const older = document.querySelector(".log[data-older]");
      [...log.children, ...(older ? older.children : [])].forEach((li) => {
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
      const draw = (list) => list.map((r) => {
        const li = document.createElement("li");
        const tm = document.createElement("time"); tm.textContent = r.date;
        const w = document.createElement("span"); w.className = "what"; w.textContent = r.what;
        const p = document.createElement("p"), a = document.createElement("a");
        a.href = r.href || "#"; a.textContent = r.text; p.append(a);
        li.append(tm, w, p);
        return li;
      });
      log.replaceChildren(...draw(rows.slice(0, 5)));
      if (older) older.replaceChildren(...draw(rows.slice(5)));
    });
  }

  // Terminal: type the command, then print the output line by line.
  // The text is there from the start; it is only cleared and retyped just before it scrolls in.
  const code = document.querySelector("[data-typing] code");
  if (code && !calm && "IntersectionObserver" in window && code.getBoundingClientRect().top > innerHeight) {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const caret = document.createElement("span");
    caret.className = "caret";
    let lines = [], text = "", cmd;
    const prepare = () => {
      code.innerHTML = code.innerHTML.split("\n").map((line) => `<span class="tl">${line}</span>`).join("\n");
      code.classList.add("typing");
      lines = [...code.querySelectorAll(".tl")];
      cmd = lines[0].lastChild; // text node: " sw verify"
      text = cmd.textContent;
      cmd.textContent = " ";
      lines[0].append(caret);
      lines[0].classList.add("on");
    };
    const type = async () => {
      await wait(300);
      for (const ch of text.slice(1)) { cmd.textContent += ch; await wait(50); }
      const pauses = [350, 150, 260, 220, 520, 600, 320];
      for (let i = 1; i < lines.length; i++) {
        await wait(pauses[i - 1] || 250);
        lines[i].classList.add("on");
        lines[i].append(caret);
      }
    };
    const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { near.disconnect(); prepare(); seen.observe(code); } }, { rootMargin: "120px" });
    const seen = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { seen.disconnect(); type(); } }, { threshold: 0.35 });
    near.observe(code);
  }
})();
