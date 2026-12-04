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
        roles: ['背景色', '文本色', '主色', '强调色', '辅助色'],
        save: '保存为图片', link: '复制链接', linkDone: '已复制这张卡片的链接', saved: '图片已保存', saveFail: '保存失败，请再试一次',
        count: (n, all) => (n === all ? `共 ${all} 种颜色` : `${n} / ${all} 种颜色`),
      }
    : {
        all: 'All', empty: 'No colours match', fail: 'Could not load the colour data. Please reload.',
        copied: 'Copied', copyFail: 'Copy failed; the value is', copy: 'Copy',
        roles: ['Background', 'Text', 'Main', 'Accent', 'Support'],
        save: 'Save image', link: 'Copy link', linkDone: 'Link to this card copied', saved: 'Image saved', saveFail: 'Could not save; please try again',
        count: (n, all) => (n === all ? `${all} colours` : `${n} of ${all} colours`),
      };

  const HUES = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'brown', 'white', 'gray', 'black'];
  const HUE_EN = {
    red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', cyan: 'Cyan', blue: 'Blue',
    purple: 'Purple', pink: 'Pink', brown: 'Brown', white: 'White', gray: 'Grey', black: 'Black',
  };

  const SOURCES = {
    fengya: { short: '风雅色', title: '《中国传统配色手册·风雅色》', href: 'https://search.worldcat.org/title/1542925334' },
    guose: { short: '国色之美', title: '《国色之美：中国经典传统色配色速查手册》', href: 'https://search.worldcat.org/title/1396087160' },
    theory: { short: '配色原理', title: '《中国传统色：配色原理与实践应用》', href: 'https://search.worldcat.org/title/1456528097' },
    theme: {
      short: '主题配色',
      title: '《中国传统色主题配色手册》',
      href: 'https://books.google.com/books/about/%E4%B8%AD%E5%9B%BD%E4%BC%A0%E7%BB%9F%E8%89%B2%E4%B8%BB%E9%A2%98%E9%85%8D%E8%89%B2%E6%89%8B%E5%86%8C.html?id=UNhn0AEACAAJ',
    },
  };

  const PALETTES = [
    { name: '青出于蓝', en: 'Bluer than Indigo', mood: ['沉静', 'Calm'], line: ['青出于蓝，静水流深', 'Deep blue, still water'], source: 'fengya', picks: ['鱼肚白', '青灰', '靛青', '群青', '景泰蓝'] },
    { name: '落红有情', en: 'Fallen Petals', mood: ['温柔', 'Tender'], line: ['落红不是无情物', 'Fallen petals still have feeling'], source: 'fengya', picks: ['荷花白', '雁灰', '桃红', '月季红', '榴花红'] },
    { name: '水绿相宜', en: 'Water and Green', mood: ['清新', 'Fresh'], line: ['一池春水，绿意相宜', 'A spring pool, green to match'], source: 'fengya', picks: ['月白', '绿灰', '蛋白石绿', '竹绿', '海青'] },
    { name: '白立五色', en: 'Five on White', mood: ['端正', 'Balanced'], line: ['素以为绚', 'Plain ground makes colour bright'], source: 'fengya', picks: ['银白', '水牛灰', '靛青', '银朱', '金盏黄'] },
    { name: '宫墙丹黄', en: 'Palace Walls', mood: ['庄重', 'Stately'], line: ['红墙黄瓦，日色正长', 'Red walls, golden tiles, long light'], source: 'guose', picks: ['鱼肚白', '海报灰', '朱红', '金盏黄', '鹦鹉绿'] },
    { name: '江山青绿', en: 'Blue-Green Hills', mood: ['开阔', 'Expansive'], line: ['千里江山，青绿一卷', 'A thousand miles of blue-green hills'], source: 'guose', picks: ['鱼肚白', '夏云灰', '竹篁绿', '青矾绿', '靛青'] },
    { name: '烟霞桃绛', en: 'Peach Haze', mood: ['明媚', 'Radiant'], line: ['桃花烟霞，一片绛红', 'Peach blossom in the evening haze'], source: 'guose', picks: ['芡食白', '雁灰', '桃红', '莲瓣红', '紫荆红'] },
    { name: '霁雪岚青', en: 'After the Snow', mood: ['清冷', 'Crisp'], line: ['雪后初晴，山岚尽青', 'Clear sky after snow, blue hills'], source: 'guose', picks: ['云峰白', '鱼尾灰', '景泰蓝', '海青', '鸢尾蓝'] },
    { name: '春融', en: 'Spring Thaw', mood: ['生发', 'Budding'], line: ['春水初融，草色遥看', 'The thaw, and green seen from afar'], source: 'theory', picks: ['月白', '艾绿', '麦苗绿', '淡橘橙', '莲瓣红'] },
    { name: '秋实', en: 'Autumn Harvest', mood: ['丰足', 'Ample'], line: ['秋收冬藏，果实满枝', 'Fruit heavy on the branch'], source: 'theory', picks: ['鱼肚白', '麂棕', '橄榄黄绿', '榴花红', '淡松烟'] },
    { name: '冬夜', en: 'Winter Night', mood: ['静谧', 'Hushed'], line: ['寒夜客来茶当酒', 'A cold night, tea in place of wine'], source: 'theory', picks: ['银白', '鱼尾灰', '满天星紫', '靛青', '乌梅紫'] },
    { name: '霜叶丹砂', en: 'Frost and Cinnabar', mood: ['热烈', 'Vivid'], line: ['霜叶红于二月花', 'Frosted leaves, redder than spring'], source: 'theory', picks: ['银白', '雁灰', '淡赭', '朱红', '银朱'] },
    { name: '国潮金朱', en: 'Gold and Vermilion', mood: ['喜庆', 'Festive'], line: ['金朱相映，喜气盈门', 'Gold and vermilion at the door'], source: 'theme', picks: ['鱼肚白', '水牛灰', '藤黄', '银朱', '酱紫'] },
    { name: '青瓷雾岚', en: 'Celadon Mist', mood: ['温润', 'Mellow'], line: ['雨过天青云破处', 'Sky-blue where the rain clouds break'], source: 'theme', picks: ['云峰白', '夏云灰', '浪花绿', '海青', '鱼尾灰'] },
    { name: '山茶暖棕', en: 'Camellia and Umber', mood: ['温暖', 'Warm'], line: ['山茶煮雪，暖意一壶', 'Camellia tea, a warm pot'], source: 'theme', picks: ['荷花白', '松鼠灰', '淡赭', '余烬红', '栗棕'] },
    { name: '海棠绛紫', en: 'Begonia and Plum', mood: ['雅致', 'Elegant'], line: ['却道海棠依旧', 'Yet the begonias are as before'], source: 'theme', picks: ['芡食白', '暮云灰', '海棠红', '豆蔻紫', '乌梅紫'] },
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

  // ── palettes: one card per palette ──
  // Five roles in order (background, text, main, accent, support) and how much of
  // a layout each one usually covers.
  const RATIO = [45, 16, 20, 13, 6];
  const lum = (hex) => {
    const ch = rgbOf(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const contrast = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const grade = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? (zh ? 'AA 大字' : 'AA large') : (zh ? '偏低' : 'Low'));
  const pad = (n) => String(n).padStart(2, '0');
  const SITE = zh ? 'sdkpod.com/zh/colors' : 'sdkpod.com/en/colors';

  const card = (p, idx, byName) => {
    const cols = p.picks.map((pick) => byName.get(pick));
    const hex = cols.map((c) => c.hex);
    const [bg, ink, main, accent, support] = hex;
    const src = SOURCES[p.source];
    const total = PALETTES.length;

    const box = el('article', 'cc-card');
    box.id = `p-${idx + 1}`;
    const vars = { '--bg': bg, '--ink': ink, '--main': main, '--accent': accent, '--support': support,
      '--on-main': inkOn(main), '--on-accent': inkOn(accent) };
    // card chrome needs readable text even when a palette's text colour is soft:
    // use the palette colour with the most contrast on the background, or a plain ink.
    const best = hex.slice(1).reduce((a, b) => (contrast(b, bg) > contrast(a, bg) ? b : a));
    vars['--fg'] = contrast(best, bg) >= 4.5 ? best : inkOn(bg);
    vars['--say'] = contrast(ink, bg) >= 3 ? ink : vars['--fg'];
    // title colour on the hero: light or dark, whichever reads better on the wash
    const mid = rgbOf(main).map((v, i) => Math.round((v + rgbOf(accent)[i]) / 2));
    const midHex = '#' + mid.map((v) => v.toString(16).padStart(2, '0')).join('');
    vars['--on-hero'] = contrast('#fffdf8', midHex) >= 2.4 ? '#fffdf8' : '#1f1712';
    Object.entries(vars).forEach(([k, v]) => box.style.setProperty(k, v));

    // top line: 02 / 16   风雅色                  温柔
    const top = el('header', 'cc-card-top');
    const num = el('p', 'cc-card-num');
    num.append(el('b', null, pad(idx + 1)), el('span', 'cc-card-of', `/ ${pad(total)}`), el('span', 'cc-card-book', src.short));
    top.append(num, el('span', 'cc-card-mood', zh ? p.mood[0] : p.mood[1]));

    // hero: the palette as a soft wash with grain; name set vertically beside its English name
    const hero = el('div', 'cc-card-hero');
    const names = el('div', 'cc-card-names');
    names.append(el('h3', 'cc-card-title', p.name), el('p', 'cc-card-en', p.en));
    const dots = el('div', 'cc-card-dots');
    hex.forEach((h) => {
      const d = el('i');
      d.style.background = h;
      dots.append(d);
    });
    hero.append(names, dots);

    // colour system: proportion bar + one row per colour
    const sys = el('section', 'cc-card-sys');
    const sysHead = el('p', 'cc-card-label');
    const sysT = el('span', 'cc-card-label-t');
    sysT.append(el('b', null, zh ? '色彩构成' : 'Colour system'));
    if (zh) sysT.append(el('span', null, 'COLOR SYSTEM'));
    sysHead.append(sysT, el('span', 'cc-card-label-n', RATIO.join(' · ')));
    const bar = el('div', 'cc-card-bar');
    hex.forEach((h, i) => {
      const seg = el('i');
      seg.style.background = h;
      seg.style.flexGrow = RATIO[i];
      bar.append(seg);
    });
    const list = el('ul', 'cc-card-list');
    cols.forEach((c, i) => {
      const H = c.hex.toUpperCase();
      const li = el('li', 'cc-card-row');
      li.setAttribute('aria-label', `${T.copy} ${T.roles[i]} ${c.name} ${H}`);
      const sw = el('span', 'cc-card-sw');
      sw.style.background = c.hex;
      const txt = el('span', 'cc-card-txt');
      const line1 = el('span', 'cc-card-l1');
      line1.append(el('span', 'cc-card-cname', c.name), el('span', 'cc-card-role', T.roles[i]));
      txt.append(line1, el('span', 'cc-card-py', c.pinyinTone));
      const val = el('span', 'cc-card-val');
      val.append(el('code', 'cc-card-hex', H), el('span', 'cc-card-pct', `${RATIO[i]}%`));
      li.append(sw, txt, val);
      pressable(li, () => copy(H, c.name, c.hex, li));
      list.append(li);
    });
    sys.append(sysHead, bar, list);

    // specimen: the colours used on a small piece of interface
    const spec = el('section', 'cc-card-spec');
    const r = contrast(ink, bg);
    const specHead = el('p', 'cc-card-label');
    const specT = el('span', 'cc-card-label-t');
    specT.append(el('b', null, zh ? '版式示例' : 'UI & type'));
    if (zh) specT.append(el('span', null, 'UI & TYPE'));
    const chip = el('span', 'cc-card-ratio');
    chip.append(el('span', null, zh ? '文字/底色' : 'Text/bg'), el('code', null, `${r.toFixed(1)}:1`), el('b', null, grade(r)));
    specHead.append(specT, chip);
    const body = el('div', 'cc-card-specbody');
    const words = el('div', 'cc-card-words');
    const by = (i) => cols[i].name;
    words.append(
      el('p', 'cc-card-line', zh ? p.line[0] : p.line[1]),
      el('p', 'cc-card-body', zh
        ? `以${by(0)}作底，${by(1)}写字，${by(2)}做主色，${by(3)}点睛。`
        : `${by(0)} for the page, ${by(1)} for text, ${by(2)} as the main colour and ${by(3)} for emphasis.`)
    );
    const glyph = el('span', 'cc-card-glyph', zh ? '色' : 'Aa');
    glyph.setAttribute('aria-hidden', 'true');
    body.append(words, glyph);
    const btns = el('div', 'cc-card-btns');
    [['main', 2], ['accent', 3], ['support', 4]].forEach(([k, i]) => {
      btns.append(el('span', `cc-card-btn ${k}`, `${T.roles[i]} · ${cols[i].name}`));
    });
    spec.append(specHead, body, btns);

    // foot: site and source
    const foot = el('footer', 'cc-card-foot');
    const cite = el('a', 'cc-card-cite', src.title);
    cite.href = src.href;
    cite.target = '_blank';
    cite.rel = 'noopener noreferrer';
    foot.append(el('span', 'cc-card-site', SITE), cite);

    box.append(top, hero, sys, spec, foot);

    // actions under the card (not part of the saved image)
    const wrap = el('div', 'cc-card-wrap');
    const acts = el('div', 'cc-card-acts');
    const save = el('button', 'cc-act');
    save.type = 'button';
    save.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8m0 0L4.8 6.8M8 10l3.2-3.2M3 12.5h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    save.append(document.createTextNode(T.save));
    save.addEventListener('click', () => saveCard(box, idx, p, save));
    const link = el('button', 'cc-act');
    link.type = 'button';
    link.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.8 9.2a2.8 2.8 0 0 0 4 0l2-2a2.8 2.8 0 0 0-4-4l-.7.7M9.2 6.8a2.8 2.8 0 0 0-4 0l-2 2a2.8 2.8 0 0 0 4 4l.7-.7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
    link.append(document.createTextNode(T.link));
    link.addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}?view=palettes#p-${idx + 1}`;
      const ok = await copyText(url);
      say(ok ? T.linkDone : `${T.copyFail} ${url}`, main);
    });
    acts.append(save, link);
    wrap.append(box, acts);
    return wrap;
  };

  // Save a card as a PNG. html-to-image (MIT, vendored) is loaded on first use.
  let h2i = null;
  const loadH2I = () => {
    if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
    if (!h2i) {
      h2i = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = root.dataset.h2i;
        s.onload = () => resolve(window.htmlToImage);
        s.onerror = () => { h2i = null; reject(new Error('load')); };
        document.head.append(s);
      });
    }
    return h2i;
  };
  const saveCard = async (box, idx, p, btn) => {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.classList.add('busy');
    // render a copy at a fixed width so every saved card has the same shape
    const stage = el('div', 'cc-export');
    const clone = box.cloneNode(true);
    clone.removeAttribute('id');
    stage.append(clone);
    document.body.append(stage);
    try {
      const lib = await loadH2I();
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const bg = getComputedStyle(clone).getPropertyValue('--bg').trim();
      const opts = { pixelRatio: 3, backgroundColor: bg, cacheBust: false };
      await lib.toPng(clone, opts); // first pass warms up Safari's image decoding
      const url = await lib.toPng(clone, opts);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sdkpods-colors-${pad(idx + 1)}-${p.name}.png`;
      document.body.append(a);
      a.click();
      a.remove();
      say(T.saved, bg);
    } catch {
      say(T.saveFail);
    } finally {
      stage.remove();
      btn.disabled = false;
      btn.classList.remove('busy');
    }
  };

  const renderBoard = () => {
    const byName = new Map(state.colors.map((c) => [c.name, c]));
    const frag = document.createDocumentFragment();
    PALETTES.forEach((p, i) => frag.append(card(p, i, byName)));
    board.replaceChildren(frag);
    // deep link: ?view=palettes#p-2
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target && state.view === 'palettes') setTimeout(() => target.scrollIntoView({ behavior: 'instant', block: 'start' }), 60);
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
