#!/usr/bin/env node
// Static page generator for the 摸鱼司 / Slack Inc. games pages.
// Run from the repo root:  node tools/build-games.mjs
// Re-run after editing game texts in games/js/i18n.js, games/guides/*.json or games/catalog.json.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://sdkpod.com';
const rel = (...p) => path.join(ROOT, ...p);
const ogImage = (lang, id) => `${SITE}/games/og/${lang}/${id || 'hub'}.png`;
const read = (f) => fs.readFileSync(f, 'utf8');
const exists = (f) => fs.existsSync(f);

// ---------- texts from i18n.js (evaluated in a sandbox) ----------
const sandbox = {
  console,
  document: { documentElement: { setAttribute() {}, dataset: {} }, querySelectorAll: () => [], title: '' },
  localStorage: { getItem: () => null, setItem() {} },
  navigator: { language: 'zh-CN' },
};
sandbox.window = { MG: {}, localStorage: sandbox.localStorage, document: sandbox.document, navigator: sandbox.navigator };
vm.createContext(sandbox);
vm.runInContext(read(rel('games/js/i18n.js')), sandbox, { filename: 'i18n.js' });
const DICT = sandbox.window.MG.i18n.dict;
const T = (lang, key) => {
  const v = (DICT[lang] || {})[key];
  return v !== undefined ? v : DICT.zh[key];
};

const catalog = JSON.parse(read(rel('games/catalog.json')));
const IDS = catalog.map((g) => g.id);
const byId = Object.fromEntries(catalog.map((g) => [g.id, g]));

const page = read(rel('tools/templates/page.html'));

// ---------- helpers ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (obj) => '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
const L = {
  zh: { html: 'zh-CN', hub: '/games/', home: '/zh/', privacy: '/zh/privacy/', about: '/zh/about/', terms: '/zh/terms/', aboutLabel: '关于', termsLabel: '使用条款', game: (id) => `/games/${id}/` },
  en: { html: 'en', hub: '/en/games/', home: '/en/', privacy: '/en/privacy/', about: '/en/about/', terms: '/en/terms/', aboutLabel: 'About', termsLabel: 'Terms', game: (id) => `/en/games/${id}/` },
};
const written = [];
function write(rel_, content) {
  const f = rel(rel_);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  written.push(rel_);
}

function gameInfo(id, lang) {
  const k = `game.${id}.`;
  const g = {
    name: T(lang, k + 'name'),
    tagline: T(lang, k + 'tagline'),
    howto: T(lang, k + 'howto'),
    duration: T(lang, k + 'duration') || '',
    tags: T(lang, k + 'tags') || [],
    controls: T(lang, k + 'controls') || [],
  };
  for (const key of ['name', 'tagline', 'howto']) {
    if (typeof g[key] !== 'string' || g[key] === k + key) throw new Error(`missing i18n text ${k}${key} (${lang})`);
  }
  const gf = rel(`games/guides/${id}.json`);
  let guide = {};
  let guideMtime = 0;
  if (exists(gf)) {
    const j = JSON.parse(read(gf));
    guide = j[lang] || {};
    guideMtime = fs.statSync(gf).mtimeMs;
  }
  g.guide = guide;
  g.guideMtime = guideMtime;
  return g;
}

const firstSentence = (s, lang) => {
  const m = lang === 'zh' ? s.match(/^[^。！？]*[。！？]?/) : s.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : s).trim();
};

function gameDesc(g, lang) {
  if (g.guide.metaDesc) return g.guide.metaDesc;
  const sep = lang === 'zh' ? '' : ' ';
  return g.tagline.trim() + sep + firstSentence(g.howto, lang);
}

const HUB_TEXT = {
  zh: {
    title: '摸鱼司 · 护眼小游戏合集 · SDK Pods',
    desc: '摸鱼司是 SDK Pods 的护眼小游戏合集：空当接龙、数织、连连看、排座位、续杯合成、理网线、菜园守卫、纸牌接龙、弹弓推纸杯塔、蚂蚁搬菜、数独、扫雷、叠方块等 20 款慢节奏小游戏，颜色柔和不晃眼，纯浏览器运行、无需安装。',
    h1: '摸鱼司 · 护眼小游戏',
    h2: '全部小游戏',
    lede: '20 款慢节奏、不晃眼的小游戏，打开就能玩。有人走过来，按 Esc。',
    strip: '摸鱼司 · GAMES',
  },
  en: {
    title: 'Slack Inc. · Easy-on-the-eyes mini-games · SDK Pods',
    desc: 'Slack Inc. is the SDK Pods collection of easy-on-the-eyes mini-games: Refill, Cable Tidy, Garden Guard, Solitaire, a cup-tower slingshot, Garden Ants, Sudoku, Minesweeper, falling blocks, Snake and more. Slow-paced, soft colors, runs right in your browser.',
    h1: 'Slack Inc. · Easy-on-the-eyes mini-games',
    h2: 'All games',
    lede: '20 slow-paced mini-games that go easy on your eyes. Open and play. Someone coming? Hit Esc.',
    strip: 'Slack Inc. · GAMES',
  },
};

function headMeta(desc) {
  return `<meta name="description" content="${esc(desc)}">`;
}

function headSeo({ lang, title, desc, canonical, zhUrl, enUrl, image, imageAlt }) {
  return [
    `<title>${esc(title)}</title>`,
    `<link rel="canonical" href="${canonical}">`,
    `<link rel="alternate" hreflang="zh-CN" href="${zhUrl}">`,
    `<link rel="alternate" hreflang="en" href="${enUrl}">`,
    `<link rel="alternate" hreflang="x-default" href="${zhUrl}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}">`,
    `<meta property="og:locale" content="${lang === 'zh' ? 'zh_CN' : 'en_US'}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:image" content="${image}">`,
    `<meta name="twitter:image:alt" content="${esc(imageAlt)}">`,
    `<meta name="twitter:image:width" content="1200">`,
    `<meta name="twitter:image:height" content="630">`,
  ].join('\n');
}

// games that draw with PixiJS and need games/js/vendor/pixi.min.js
const PIXI_GAMES = ['garden', 'solitaire', 'sling', 'ants', 'receipt', 'golf'];
// games that also need the Matter.js physics engine (games/js/vendor/matter.min.js)
const MATTER_GAMES = ['sling'];
// games built on the shared card faces (games/js/cards.js); hubs load it too, the scripts read it on load
const CARD_GAMES = ['solitaire', 'freecell'];

function renderPage({ lang, title, desc, canonical, zhUrl, enUrl, image, imageAlt, jsonld, main, globals, gameId }) {
  const l = L[lang];
  let out = page;
  // game scripts: hubs load all, game pages only their own.
  // PixiJS (~490 KB) only goes on the pages of games that draw with it. Hubs never
  // mount a game (cards, random, daily and old #/g/ links all go to the game's own
  // page), and the games only touch PIXI inside mount(), so hubs skip it.
  out = out
    .split('\n')
    .filter((line) => {
      if (line.includes('/games/js/vendor/pixi.min.js')) return PIXI_GAMES.includes(gameId);
      if (line.includes('/games/js/vendor/matter.min.js')) return MATTER_GAMES.includes(gameId);
      if (!gameId) return true;
      if (line.includes('/games/js/cards.js')) return CARD_GAMES.includes(gameId);
      const m = line.match(/src="\/games\/js\/games\/([a-z]+)\.js/);
      return !m || m[1] === gameId;
    })
    .join('\n');
  const strip = lang === 'zh' ? HUB_TEXT.zh.strip : HUB_TEXT.en.strip;
  out = out
    .replace('{{HTML_LANG}}', l.html)
    .replace('{{LANG}}', lang)
    .replace('{{HEAD_META}}', headMeta(desc))
    .replace('{{HEAD_SEO}}', headSeo({ lang, title, desc, canonical, zhUrl, enUrl, image, imageAlt }))
    .replace('{{JSONLD}}', jsonld.map(jsonLd).join('\n'))
    .replace('{{STRIP}}', strip)
    .replace('{{HUB_URL}}', l.hub)
    .replace('{{PRIVACY_URL}}', l.privacy)
    .replace('{{ABOUT_URL}}', l.about).replace('{{ABOUT_LABEL}}', l.aboutLabel)
    .replace('{{TERMS_URL}}', l.terms).replace('{{TERMS_LABEL}}', l.termsLabel)
    .replace('{{MAIN}}', () => main)
    .replace('{{GLOBALS}}', globals);
  // static text of data-i18n nodes in the page language
  out = out.replace(/(data-i18n="([\w.]+)"[^>]*>)([^<]*)(<)/g, (m, open, key, _text, close) => {
    const v = T(lang, key);
    return typeof v === 'string' ? open + esc(v) + close : m;
  });
  out = out.replace(/aria-label="([^"]*)" data-i18n-aria="([\w.]+)"/g, (m, _a, key) => {
    const v = T(lang, key);
    return typeof v === 'string' ? `aria-label="${esc(v)}" data-i18n-aria="${key}"` : m;
  });
  return out;
}

const globalsFor = (lang, view, id) =>
  `<script>window.MG_PAGE = { view: '${view}', id: ${id ? `'${id}'` : 'null'}, lang: '${lang}' };</script>\n` +
  `<script>window.MG_CATALOG = ${JSON.stringify(IDS).replace(/"/g, "'")};</script>`;

// ---------- hub ----------
function buildHub(lang) {
  const l = L[lang];
  const t = HUB_TEXT[lang];
  const canonical = SITE + l.hub;
  const cards = IDS.map((id) => {
    const g = gameInfo(id, lang);
    return (
      `<a class="gcard" href="${l.game(id)}"><div class="gcard-body">` +
      `<div class="gcard-title"><h3>${esc(g.name)}</h3><span class="gcard-time">${esc(g.duration)}</span></div>` +
      `<p>${esc(g.tagline)}</p></div></a>`
    );
  }).join('\n      ');
  const main =
    `<main class="view" id="view">\n` +
    `  <section class="shelf shelf-static">\n` +
    `    <h1 class="hub-h1">${esc(t.h1)}</h1>\n    <p class="hub-lede">${esc(t.lede)}</p>\n` +
    `    <div class="shelf-head"><h2>${esc(t.h2)}</h2></div>\n` +
    `    <div class="shelf-grid">\n      ${cards}\n    </div>\n  </section>\n</main>`;
  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: t.title,
      url: canonical,
      inLanguage: l.html,
      numberOfItems: IDS.length,
      itemListElement: IDS.map((id, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: SITE + l.game(id),
        name: gameInfo(id, lang).name,
      })),
    },
  ];
  const image = ogImage(lang, 'hub');
  return renderPage({
    lang, title: t.title, desc: t.desc, canonical,
    zhUrl: SITE + L.zh.hub, enUrl: SITE + L.en.hub,
    image, imageAlt: t.h1,
    jsonld, main, globals: globalsFor(lang, 'hub', null),
  });
}

// ---------- game page ----------
const S = {
  zh: {
    titleSuffix: ' · 玩法与技巧 · 摸鱼司',
    brand: '摸鱼司',
    what: '游戏简介', how: '一句话玩法', controlsTitle: '操作一览', rules: '规则与计分', tips: '实用技巧', ach: '本游戏成就', faq: '常见问题', related: '顺手再玩一局',
    moreTitle: '详细规则、技巧与常见问题', moreOpen: '展开', moreClose: '收起', allGames: '全部小游戏',
    key: '按键 / 操作', action: '作用',
    home: 'SDK Pods',
  },
  en: {
    titleSuffix: ' · How to play · Slack Inc.',
    brand: 'Slack Inc.',
    what: 'About this game', how: 'In short', controlsTitle: 'Controls', rules: 'Rules & scoring', tips: 'Tips', ach: 'Achievements', faq: 'FAQ', related: 'Try another one',
    moreTitle: 'Rules, tips & FAQ', moreOpen: 'Show', moreClose: 'Hide', allGames: 'All games',
    key: 'Input', action: 'Action',
    home: 'SDK Pods',
  },
};

function buildGame(id, lang) {
  const l = L[lang];
  const s = S[lang];
  const g = gameInfo(id, lang);
  const gd = g.guide;
  const entry = byId[id];
  const canonical = SITE + l.game(id);
  const image = ogImage(lang, id);
  const title = g.name + s.titleSuffix;
  const desc = gameDesc(g, lang);
  const sep = lang === 'zh' ? '，' : ', ';
  // 有些游戏的 tags 里本来就含时长（如「无尽」），去掉重复的那一项
  const ledeTags = g.tags.filter((x) => x !== g.duration);
  const ledeParts = [g.tagline.replace(/[。.]$/, ''), g.duration, ledeTags.join(sep)].filter(Boolean);

  const intro = gd.intro && gd.intro.length ? gd.intro : [g.tagline];
  const colon = lang === 'zh' ? '：' : ': ';
  const storyHtml =
    `<section class="guide-card guide-story">\n` +
    `  <h2>${s.what}</h2>\n` +
    intro.map((p) => `  <p>${esc(p)}</p>`).join('\n') +
    `\n  <p class="guide-howto"><strong>${s.how}${colon}</strong>${esc(g.howto)}</p>\n` +
    `</section>`;

  const sideBlocks = [];
  if (g.controls.length) {
    sideBlocks.push(
      `<div class="guide-block">\n` +
        `  <h2>${s.controlsTitle}</h2>\n` +
        `  <table class="controls">\n<thead><tr><th scope="col">${s.key}</th><th scope="col">${s.action}</th></tr></thead>\n<tbody>\n` +
        g.controls.map(([k, a]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(a)}</td></tr>`).join('\n') +
        `\n</tbody>\n</table>\n</div>`
    );
  }
  if (entry.achievements && entry.achievements.length) {
    sideBlocks.push(
      `<div class="guide-block">\n` +
        `  <h2>${s.ach}</h2>\n` +
        `  <ul class="ach-list">\n` +
        entry.achievements
          .map((a) => `    <li><strong>${esc(T(lang, `ach.${a}.name`))}</strong><span>${esc(T(lang, `ach.${a}.desc`))}</span></li>`)
          .join('\n') +
        `\n  </ul>\n</div>`
    );
  }
  const overviewHtml =
    `<div class="guide-grid${sideBlocks.length ? '' : ' single'}">\n` +
    storyHtml +
    (sideBlocks.length ? `\n<section class="guide-card guide-side">\n${sideBlocks.join('\n')}\n</section>` : '') +
    `\n</div>`;

  const rulesList = gd.rules && gd.rules.length ? `<ul>\n${gd.rules.map((r) => `<li>${esc(r)}</li>`).join('\n')}\n</ul>` : '';
  const tipsList = gd.tips && gd.tips.length ? `<ul>\n${gd.tips.map((x) => `<li>${esc(x)}</li>`).join('\n')}\n</ul>` : '';
  const faq = gd.faq && gd.faq.length ? gd.faq : [];

  const foldInner = [];
  if (rulesList || tipsList) {
    foldInner.push(
      `<div class="guide-cols">\n` +
        (rulesList ? `  <div><h2>${s.rules}</h2>\n${rulesList}</div>\n` : '') +
        (tipsList ? `  <div><h2>${s.tips}</h2>\n${tipsList}</div>\n` : '') +
        `</div>`
    );
  }
  if (faq.length) {
    foldInner.push(
      `<div class="guide-faq">\n  <h2>${s.faq}</h2>\n  <div class="faq">\n` +
        faq.map((f) => `    <details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n') +
        `\n  </div>\n</div>`
    );
  }

  const parts = [overviewHtml];
  if (foldInner.length) {
    parts.push(
      `<details class="guide-fold">\n` +
        `  <summary class="guide-fold-bar">` +
        `<span class="guide-fold-title">${s.moreTitle}</span>` +
        `<span class="guide-fold-Toggle" data-open="${s.moreOpen}" data-close="${s.moreClose}"></span>` +
        `</summary>\n` +
        `  <div class="guide-fold-body">\n${foldInner.join('\n')}\n  </div>\n` +
        `</details>`
    );
  }

  parts.push(
    `<section class="guide-related">\n` +
      `  <div class="guide-rel-head"><h2>${s.related}</h2><a href="${l.hub}">${s.allGames} →</a></div>\n` +
      `  <div class="related">\n` +
      entry.related
        .map((rid) => {
          const r = gameInfo(rid, lang);
          return `    <a class="gcard" href="${l.game(rid)}"><div class="gcard-body"><div class="gcard-title"><h3>${esc(r.name)}</h3><span class="gcard-time">${esc(r.duration)}</span></div><p>${esc(r.tagline)}</p></div></a>`;
        })
        .join('\n') +
      `\n  </div>\n</section>`
  );

  const main =
    `<main class="gp">\n` +
    `  <nav class="crumbs" aria-label="breadcrumb"><a href="${l.hub}">${esc(s.brand)}</a> <span>/</span> <span>${esc(g.name)}</span></nav>\n` +
    `  <header class="gp-head"><h1>${esc(g.name)}</h1><p class="lede">${esc(ledeParts.join(' · '))}</p></header>\n` +
    `  <div class="view" id="view"></div>\n` +
    `  <article class="guide">\n${parts.join('\n')}\n  </article>\n</main>`;

  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: g.name,
      description: desc,
      url: canonical,
      image,
      inLanguage: l.html,
      gamePlatform: 'Web browser',
      applicationCategory: 'Game',
      genre: g.tags,
      author: { '@type': 'Organization', name: 'SDK Pods', url: SITE + '/' },
      publisher: { '@type': 'Organization', name: 'SDK Pods', url: SITE + '/' },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      isAccessibleForFree: true,
      isPartOf: { '@type': 'CollectionPage', name: HUB_TEXT[lang].title, url: SITE + l.hub },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: s.home, item: SITE + l.home },
        { '@type': 'ListItem', position: 2, name: s.brand, item: SITE + l.hub },
        { '@type': 'ListItem', position: 3, name: g.name, item: canonical },
      ],
    },
  ];
  if (faq.length) {
    jsonld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }

  return renderPage({
    lang, title, desc, canonical,
    zhUrl: SITE + L.zh.game(id), enUrl: SITE + L.en.game(id),
    image, imageAlt: g.name + ' · ' + s.brand,
    jsonld, main, globals: globalsFor(lang, 'game', id), gameId: id,
  });
}

// ---------- redirect aliases ----------
function redirectPage(target) {
  const url = SITE + target;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>摸鱼司</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${url}">
<meta http-equiv="refresh" content="0; url=${target}">
<script>location.replace(${JSON.stringify(target)} + location.search + location.hash);</script>
</head>
<body><p><a href="${target}">${target}</a></p></body>
</html>
`;
}

// ---------- share images, then pages ----------
const ogBuild = spawnSync(process.execPath, [rel('tools/build-og.mjs')], { stdio: 'inherit' });
if (ogBuild.status !== 0) process.exit(ogBuild.status || 1);

write('games/index.html', buildHub('zh'));
write('en/games/index.html', buildHub('en'));
write('zh/games/index.html', redirectPage('/games/'));
for (const id of IDS) {
  write(`games/${id}/index.html`, buildGame(id, 'zh'));
  write(`en/games/${id}/index.html`, buildGame(id, 'en'));
  write(`zh/games/${id}/index.html`, redirectPage(`/games/${id}/`));
}

// ---------- sitemap ----------
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);
const mtime = (f) => (exists(f) ? fs.statSync(f).mtimeMs : 0);
const alt = (zh, en) =>
  `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${zh}"/>\n` +
  `    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>\n` +
  `    <xhtml:link rel="alternate" hreflang="x-default" href="${zh}"/>\n`;
const urlBlock = (loc, lastmod, zh, en) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alt(zh, en)}  </url>\n`;

let sm = read(rel('sitemap.xml'));
sm = sm.replace(/  <url>\n(?:(?!<\/url>)[\s\S])*?<loc>https:\/\/sdkpod\.com\/(?:en\/)?games\/[^<]*<\/loc>[\s\S]*?<\/url>\n/g, '');
const gameMtimes = IDS.map((id) => Math.max(mtime(rel(`games/js/games/${id}.js`)), mtime(rel(`games/guides/${id}.json`))));
let add = '';
const hubZh = SITE + L.zh.hub, hubEn = SITE + L.en.hub;
const hubLast = ymd(Math.max(...gameMtimes, mtime(rel('games/js/i18n.js'))));
add += urlBlock(hubZh, hubLast, hubZh, hubEn) + urlBlock(hubEn, hubLast, hubZh, hubEn);
IDS.forEach((id, i) => {
  const zh = SITE + L.zh.game(id), en = SITE + L.en.game(id), lm = ymd(gameMtimes[i]);
  add += urlBlock(zh, lm, zh, en) + urlBlock(en, lm, zh, en);
});
sm = sm.replace('</urlset>', add + '</urlset>');
fs.writeFileSync(rel('sitemap.xml'), sm);

const smCount = (sm.match(/<loc>/g) || []).length;
console.log(`pages written: ${written.length} (${IDS.length} games x zh/en + 2 hubs + ${IDS.length + 1} redirects)`);
console.log(`guides found: ${IDS.filter((id) => exists(rel(`games/guides/${id}.json`))).length}/${IDS.length}`);
console.log(`sitemap.xml: ${smCount} URLs`);

// Share-image meta: each live page names its own 1200×630 image, zh and en differ, nothing falls back to the site OG.
const ogOf = (html) => {
  const m = html.match(/<meta property="og:image" content="([^"]+)">/);
  const tw = html.match(/<meta name="twitter:image" content="([^"]+)">/);
  const w = html.match(/<meta property="og:image:width" content="(\d+)">/);
  const h = html.match(/<meta property="og:image:height" content="(\d+)">/);
  const twW = html.match(/<meta name="twitter:image:width" content="(\d+)">/);
  const twH = html.match(/<meta name="twitter:image:height" content="(\d+)">/);
  if (!m || !tw || m[1] !== tw[1]) throw new Error('og:image and twitter:image must match');
  if (!w || !h || w[1] !== '1200' || h[1] !== '630') throw new Error('og image size must be 1200x630');
  if (!twW || !twH || twW[1] !== '1200' || twH[1] !== '630') throw new Error('twitter image size must be 1200x630');
  return m[1];
};
const seen = new Map();
for (const lang of ['zh', 'en']) {
  const pages = [['hub', lang === 'zh' ? 'games/index.html' : 'en/games/index.html']].concat(
    IDS.map((id) => [id, lang === 'zh' ? `games/${id}/index.html` : `en/games/${id}/index.html`])
  );
  for (const [id, file] of pages) {
    const url = ogOf(read(rel(file)));
    const expect = ogImage(lang, id);
    if (url !== expect) throw new Error(`${file} og:image is ${url}, expected ${expect}`);
    const png = rel('games/og', lang, `${id}.png`);
    if (!exists(png)) throw new Error('missing share image ' + png);
    if (seen.has(url)) throw new Error('duplicate og:image ' + url);
    seen.set(url, file);
  }
}
console.log(`og images checked: ${seen.size} unique`);
