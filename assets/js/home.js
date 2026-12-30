// Home page only: the LingoDict and Lumishot sketches and the wall of colours.
(() => {
  const press = (group, on) => group.forEach((b) => b.setAttribute("aria-pressed", String(b === on)));

  // LingoDict: pick a phonetic symbol, see another word with the same sound.
  const ipa = document.querySelector(".ld-ipa");
  if (ipa) {
    const hint = document.querySelector(".ld-hint b");
    ipa.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      press([...ipa.children], b);
      hint.textContent = b.dataset.word;
    });
  }

  // Lumishot: each control changes the sample screenshot.
  const shot = document.querySelector(".s-shot");
  if (shot) {
    const ctl = shot.querySelector(".ls-ctl");
    ctl.hidden = false;
    const bgs = [...ctl.querySelectorAll("[data-bg]")];
    ctl.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.bg) { shot.dataset.bg = b.dataset.bg; press(bgs, b); return; }
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      shot.classList.toggle(b.dataset.tog, !on);
    });
  }

  // The wall: every colour from the colours page, one column per step of hue, light to dark.
  const wall = document.querySelector(".wall");
  if (!wall) return;
  const name = document.querySelector(".wall-name"), chip = name.querySelector("i"), text = name.querySelector("span");
  const zh = document.documentElement.lang.startsWith("zh");
  const hsl = ([r, g, b]) => {
    r /= 255; g /= 255; b /= 255;
    const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, l = (x + n) / 2;
    const h = !d ? 0 : x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, l, c: d };
  };
  let cells = [], rows = 0, list = [];
  const layout = () => {
    const want = innerWidth < 700 ? 18 : 10;
    if (want === rows || !list.length) return;
    rows = want;
    const greys = list.filter((x) => x.c < 0.13).sort((a, b) => b.l - a.l);
    const hues = list.filter((x) => x.c >= 0.13).sort((a, b) => ((a.h + 20) % 360) - ((b.h + 20) % 360));
    const out = [];
    for (const set of [hues, greys]) for (let i = 0; i < set.length; i += rows) out.push(...(set === hues ? set.slice(i, i + rows).sort((a, b) => b.l - a.l) : set.slice(i, i + rows)));
    cells = out;
    const spare = (rows - (out.length % rows)) % rows; // the last colour fills its column
    wall.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    wall.replaceChildren(...out.map((x, i) => { const el = document.createElement("i"); el.style.background = x.hex; el.dataset.i = i; return el; }));
    wall.lastChild.style.gridRow = `span ${spare + 1}`;
  };
  const show = (el) => {
    const x = el && cells[el.dataset && el.dataset.i];
    if (!x) return;
    chip.style.background = x.hex;
    text.textContent = `${x.name}${zh ? "　" : `  ${x.pinyinTone}  `}${x.hex.toUpperCase()}`;
  };
  wall.addEventListener("pointermove", (e) => show(document.elementFromPoint(e.clientX, e.clientY)));
  wall.addEventListener("pointerdown", (e) => show(e.target));
  const load = () => fetch(wall.dataset.src).then((r) => r.json()).then((d) => {
    list = d.map((x) => ({ ...x, ...hsl(x.rgb) }));
    layout();
    addEventListener("resize", layout);
  }).catch(() => { wall.hidden = name.hidden = true; });
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "800px" });
    io.observe(wall);
  } else load();
})();
