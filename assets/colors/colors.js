/*!
 * 中国传统色 / Chinese traditional colors — SDK Pods page.
 * Adapted from stdrc/chinese-colors (https://github.com/stdrc/chinese-colors):
 *   MIT License, Copyright (c) 2026 Richard. Full text: /assets/colors/LICENSE.txt
 * Colour data: zhongguose.com (中国色), based on 《色谱》(科学出版社, 1957).
 *
 * Changes from the original: site chrome and theme, Chinese/English UI, search,
 * a copy toast instead of in-tile hints, no Google Fonts, plain (non-module) script.
 */
(() => {
  const root = document.querySelector('[data-cc]');
  if (!root) return;
  const zh = (document.documentElement.lang || '').toLowerCase().startsWith('zh');
  const DATA_URL = root.dataset.cc;

  const T = zh
    ? {
        all: '全部', empty: '没有找到对应的颜色', fail: '颜色数据加载失败，请刷新重试。',
        copied: '已复制', copyFail: '复制失败，色值是', copy: '复制',
        roles: ['背景色', '文本色', '主色', '强调色', '辅助色'], near: '近似',
        count: (n, all) => (n === all ? `共 ${all} 种颜色` : `${n} / ${all} 种颜色`),
        from: '出自',
      }
    : {
        all: 'All', empty: 'No colours match', fail: 'Could not load the colour data. Please reload.',
        copied: 'Copied', copyFail: 'Copy failed; the value is', copy: 'Copy',
        roles: ['Background', 'Text', 'Main', 'Accent', 'Support'], near: 'near ',
        count: (n, all) => (n === all ? `${all} colours` : `${n} of ${all} colours`),
        from: 'From',
      };

  const HUES = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'brown', 'white', 'gray', 'black'];
  const HUE_EN = {
    red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', cyan: 'Cyan', blue: 'Blue',
    purple: 'Purple', pink: 'Pink', brown: 'Brown', white: 'White', gray: 'Grey', black: 'Black',
  };

  const SOURCES = {
    fengya: { title: '《中国传统配色手册·风雅色》', href: 'https://search.worldcat.org/title/1542925334' },
    guose: { title: '《国色之美：中国经典传统色配色速查手册》', href: 'https://search.worldcat.org/title/1396087160' },
    theory: { title: '《中国传统色：配色原理与实践应用》', href: 'https://search.worldcat.org/title/1456528097' },
    theme: {
      title: '《中国传统色主题配色手册》',
      href: 'https://books.google.com/books/about/%E4%B8%AD%E5%9B%BD%E4%BC%A0%E7%BB%9F%E8%89%B2%E4%B8%BB%E9%A2%98%E9%85%8D%E8%89%B2%E6%89%8B%E5%86%8C.html?id=UNhn0AEACAAJ',
    },
  };

  const PALETTES = [
    { name: '青出于蓝', source: 'fengya', picks: ['鱼肚白', '青灰', '靛青', '群青', '景泰蓝'] },
    { name: '落红有情', source: 'fengya', picks: ['荷花白', '雁灰', '桃红', '月季红', '榴花红'] },
    { name: '水绿相宜', source: 'fengya', picks: ['月白', '绿灰', '蛋白石绿', '竹绿', '海青'] },
    { name: '白立五色', source: 'fengya', picks: ['银白', '水牛灰', '靛青', '银朱', '金盏黄'] },
    { name: '宫墙丹黄', source: 'guose', picks: ['鱼肚白', '海报灰', '朱红', '金盏黄', '鹦鹉绿'] },
    { name: '江山青绿', source: 'guose', picks: ['鱼肚白', '夏云灰', '竹篁绿', '青矾绿', '靛青'] },
    { name: '烟霞桃绛', source: 'guose', picks: ['芡食白', '雁灰', '桃红', '莲瓣红', '紫荆红'] },
    { name: '霁雪岚青', source: 'guose', picks: ['云峰白', '鱼尾灰', '景泰蓝', '海青', '鸢尾蓝'] },
    { name: '春融', source: 'theory', picks: ['月白', '艾绿', '麦苗绿', '淡橘橙', '莲瓣红'] },
    { name: '秋实', source: 'theory', picks: ['鱼肚白', '麂棕', '橄榄黄绿', '榴花红', '淡松烟'] },
    { name: '冬夜', source: 'theory', picks: ['银白', '鱼尾灰', '满天星紫', '靛青', '乌梅紫'] },
    { name: '霜叶丹砂', source: 'theory', picks: ['银白', '雁灰', '淡赭', '朱红', '银朱'] },
    { name: '国潮金朱', source: 'theme', picks: ['鱼肚白', '水牛灰', '藤黄', '银朱', '酱紫'] },
    { name: '青瓷雾岚', source: 'theme', picks: ['云峰白', '夏云灰', '浪花绿', '海青', '鱼尾灰'] },
    { name: '山茶暖棕', source: 'theme', picks: ['荷花白', '松鼠灰', '淡赭', '余烬红', '栗棕'] },
    { name: '海棠绛紫', source: 'theme', picks: ['芡食白', '暮云灰', '海棠红', '豆蔻紫', '乌梅紫'] },
  ];

  const $ = (sel) => root.querySelector(sel);
  const wall = $('.cc-wall');
  const board = $('.cc-board');
  const chips = $('.cc-chips');
  const search = $('.cc-search');
  const countEl = $('.cc-count');
  const tabs = [...root.querySelectorAll('.cc-tab')];
  const toast = document.querySelector('.cc-toast');

  const state = { colors: [], hue: 'all', q: '', view: 'colors' };

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const inkOn = (hex) => {
    const [r, g, b] = rgbOf(hex);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62 ? '#1f1712' : '#fffdf8';
  };
  const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');

  // ── copy ──
  let toastTimer = 0;
  const say = (text, hex) => {
    if (!toast) return;
    toast.replaceChildren();
    if (hex) {
      const dot = el('span', 'cc-toast-dot');
      dot.style.background = hex;
      toast.append(dot);
    }
    toast.append(document.createTextNode(text));
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), 1600);
  };
  const copyText = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch { /* fall back below */ }
    const ta = el('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.append(ta);
    let ok = false;
    try {
      ta.focus({ preventScroll: true });
      ta.select();
      ok = document.execCommand('copy');
    } catch { ok = false; }
    ta.remove();
    return ok;
  };
  const copy = async (value, label, hex, node) => {
    node.classList.add('flash');
    setTimeout(() => node.classList.remove('flash'), 600);
    const ok = await copyText(value);
    say(ok ? `${T.copied} ${label} ${value}` : `${T.copyFail} ${value}`, hex);
  };
  const pressable = (node, fn) => {
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.addEventListener('click', fn);
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
    });
  };

  // ── colour wall ──
  const tile = (c) => {
    const hex = c.hex.toUpperCase();
    const t = el('article', 'cc-tile');
    t.style.background = c.hex;
    t.style.color = inkOn(c.hex);
    t.setAttribute('aria-label', `${T.copy} ${c.name} ${hex}`);
    t.title = `${c.name} · ${c.pinyinTone} · ${hex} · RGB ${c.rgb.join(', ')}`;
    const name = el('h3', 'cc-name', c.name);
    t.append(el('p', 'cc-py', c.pinyinTone), name, el('p', 'cc-hex', hex), el('p', 'cc-rgb', `RGB ${c.rgb.join(', ')}`));
    pressable(t, () => copy(hex, c.name, c.hex, t));
    return t;
  };

  const matches = (c) => {
    if (state.hue !== 'all' && c.hueGroup !== state.hue) return false;
    if (!state.q) return true;
    const q = state.q;
    return c.name.includes(state.q.trim()) || fold(c.pinyin).includes(q) || fold(c.pinyinTone).includes(q) || c.hex.slice(1).includes(q.replace('#', ''));
  };

  const renderWall = () => {
    const list = state.colors.filter(matches);
    const frag = document.createDocumentFragment();
    list.forEach((c) => frag.append(tile(c)));
    if (!list.length) frag.append(el('p', 'cc-empty', T.empty));
    wall.replaceChildren(frag);
    countEl.textContent = T.count(list.length, state.colors.length);
  };

  const renderChips = () => {
    const counts = {};
    state.colors.forEach((c) => { counts[c.hueGroup] = (counts[c.hueGroup] || 0) + 1; });
    const entries = [['all', T.all, state.colors.length, null]];
    HUES.forEach((h) => {
      if (!counts[h]) return;
      // dot: the most vivid colour of the group (the first one is often a pale tint)
      const group = state.colors.filter((c) => c.hueGroup === h);
      const vivid = (c) => Math.max(...c.rgb) - Math.min(...c.rgb);
      const sample = group.reduce((a, b) => (vivid(b) > vivid(a) ? b : a));
      entries.push([h, zh ? sample.hueLabel : HUE_EN[h], counts[h], sample.hex]);
    });
    chips.replaceChildren(
      ...entries.map(([key, label, n, dot]) => {
        const b = el('button', 'cc-chip');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(state.hue === key));
        if (dot) {
          const d = el('span', 'cc-chip-dot');
          d.style.background = dot;
          b.append(d);
        }
        b.append(document.createTextNode(label), el('span', 'cc-chip-n', String(n)));
        b.addEventListener('click', () => {
          state.hue = key;
          renderChips();
          renderWall();
        });
        return b;
      })
    );
  };

  // ── palettes ──
  const renderBoard = () => {
    const byName = new Map(state.colors.map((c) => [c.name, c]));
    const frag = document.createDocumentFragment();
    PALETTES.forEach((p) => {
      const card = el('article', 'cc-pal');
      const head = el('header', 'cc-pal-head');
      head.append(el('h3', 'cc-pal-name', p.name));
      const src = SOURCES[p.source];
      if (src) {
        const cite = el('p', 'cc-pal-src');
        const a = el('a', null, src.title);
        a.href = src.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        cite.append(document.createTextNode(T.from + ' '), a);
        head.append(cite);
      }
      const row = el('div', 'cc-pal-row');
      p.picks.forEach((pick, i) => {
        const c = byName.get(pick);
        const hexRaw = c ? c.hex : '#888888';
        const hex = hexRaw.toUpperCase();
        const name = c ? c.name : `${T.near}${pick}`;
        const sw = el('div', 'cc-sw');
        sw.style.background = hexRaw;
        sw.style.color = inkOn(hexRaw);
        sw.setAttribute('aria-label', `${T.copy} ${T.roles[i]} ${name} ${hex}`);
        sw.append(el('span', 'cc-sw-role', T.roles[i]), el('span', 'cc-sw-name', name), el('span', 'cc-sw-hex', hex));
        pressable(sw, () => copy(hex, name, hexRaw, sw));
        row.append(sw);
      });
      card.append(head, row);
      frag.append(card);
    });
    board.replaceChildren(frag);
  };

  // ── views (?view=colors|palettes, as in the original) ──
  const setView = (view, push) => {
    state.view = view === 'palettes' ? 'palettes' : 'colors';
    root.dataset.view = state.view;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === state.view)));
    if (push) {
      const url = new URL(location.href);
      if (state.view === 'colors') url.searchParams.delete('view');
      else url.searchParams.set('view', state.view);
      history.pushState(null, '', url.pathname + url.search + url.hash);
    }
  };
  tabs.forEach((t) => t.addEventListener('click', () => setView(t.dataset.view, true)));
  addEventListener('popstate', () => setView(new URLSearchParams(location.search).get('view'), false));
  setView(new URLSearchParams(location.search).get('view'), false);

  let qTimer = 0;
  search.addEventListener('input', () => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      state.q = fold(search.value);
      renderWall();
    }, 120);
  });

  fetch(DATA_URL)
    .then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then((colors) => {
      state.colors = colors;
      renderChips();
      renderWall();
      renderBoard();
      root.classList.add('ready');
    })
    .catch(() => {
      wall.replaceChildren(el('p', 'cc-empty', T.fail));
    });
})();
