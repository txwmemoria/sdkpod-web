// SDK Pods — notes pages: copy buttons on code, and the current section marked in the contents.
// The pages read fine without this file.
(() => {
  const zh = (document.documentElement.lang || "").toLowerCase().startsWith("zh");
  const say = zh ? { copy: "复制", done: "已复制", aria: "复制这段代码" } : { copy: "Copy", done: "Copied", aria: "Copy this code" };

  if (navigator.clipboard) document.querySelectorAll(".prose pre").forEach((pre) => {
    const box = document.createElement("div"), btn = document.createElement("button");
    box.className = "code-box";
    btn.type = "button";
    btn.textContent = say.copy;
    btn.setAttribute("aria-label", say.aria);
    pre.replaceWith(box);
    box.append(pre, btn);
    let back = 0;
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(pre.textContent.trimEnd()); } catch { return; }
      btn.textContent = say.done;
      clearTimeout(back);
      back = setTimeout(() => { btn.textContent = say.copy; }, 1600);
    });
  });

  const toc = document.querySelector(".note-toc");
  if (!toc) return;
  const wide = matchMedia("(min-width: 1000px)");
  wide.addEventListener("change", () => { toc.open = wide.matches; });
  toc.addEventListener("click", (e) => { if (e.target.closest("a") && !wide.matches) toc.open = false; });

  // The current section is the last heading that has passed the upper part of the window.
  const links = new Map([...toc.querySelectorAll("a")].map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const heads = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  let now = null;
  const mark = () => {
    const line = innerHeight * 0.3;
    const end = innerHeight + scrollY >= document.querySelector(".prose").getBoundingClientRect().bottom + scrollY + 40;
    let cur = null;
    for (const h of heads) if (h.getBoundingClientRect().top <= line) cur = h;
    if (end && heads.length && heads.at(-1).getBoundingClientRect().top < innerHeight) cur = heads.at(-1);
    if (cur === now) return;
    if (now) links.get(now.id).removeAttribute("aria-current");
    if (cur) links.get(cur.id).setAttribute("aria-current", "true");
    now = cur;
  };
  let raf = 0;
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; mark(); }); }, { passive: true });
  mark();
})();
