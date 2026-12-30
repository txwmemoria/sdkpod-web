// Builds everything that lists works, from content/works.json:
//   - the pod on both home pages (between works:start / works:end), the first six "featured" works
//   - the wall of games on both home pages (covers:start / covers:end), from games/catalog.json
//   - /zh/works/ and /en/works/, every work, grouped
//   - their sitemap entries (works:start / works:end)
//
// Adding a work: add it to content/works.json, run `node tools/build-peas.mjs` (needs Chrome,
// draws its pea; without an id it also redraws the pod), then `npm run build`.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SITE = 'https://sdkpod.com';
const V = '20261230';
const works = JSON.parse(read('content/works.json'));
const pod = JSON.parse(read('assets/img/peas/pod.json'));
const catalog = JSON.parse(read('games/catalog.json'));

const T = {
  zh: {
    title: '全部作品 · SDK Pods', h1: '全部作品', lede: '每件作品都从一个具体的麻烦出发：先把它解决掉，再一点点打磨到顺手。',
    desc: 'SDK Pods 的全部作品：命令行工具、桌面应用、网页小游戏和网页工具，附平台、版本和下载地址。',
    groups: { games: '小游戏', desktop: '桌面应用', cli: '命令行工具', web: '网页工具' }, all: '进大厅', html: 'zh-CN',
  },
  en: {
    title: 'All works · SDK Pods', h1: 'All works', lede: 'Each one starts from a specific annoyance: solve it first, then polish it until it feels right.',
    desc: 'Everything SDK Pods makes: command-line tools, desktop apps, browser games and web tools, with platforms, versions and downloads.',
    groups: { games: 'Games', desktop: 'Desktop apps', cli: 'Command line', web: 'Web tools' }, all: 'All games', html: 'en',
  },
};

for (const w of works) {
  for (const k of ['url', 'name', 'tag', 'desc', 'spec', 'links']) for (const l of ['zh', 'en']) if (!w[k]?.[l]) throw new Error(`works.json: ${w.id} is missing ${k}.${l}`);
  if (!T.zh.groups[w.group]) throw new Error(`works.json: ${w.id} has an unknown group "${w.group}"`);
  if (!fs.existsSync(path.join(root, `assets/img/peas/${w.id}.webp`))) throw new Error(`${w.id} has no picture yet: node tools/build-peas.mjs ${w.id}`);
}
const featured = works.filter((w) => w.featured).slice(0, 6);
for (const w of featured) if (!pod.wide.peas[w.id]) throw new Error(`${w.id} is not in the pod picture yet: node tools/build-peas.mjs`);

function splice(file, name, inner) {
  const src = read(file), re = new RegExp(`(<!-- ${name}:start -->\\n)[\\s\\S]*?([ \\t]*<!-- ${name}:end -->)`);
  if (!re.test(src)) throw new Error(`${file}: ${name} markers not found`);
  const out = src.replace(re, (_, a, b) => a + inner + '\n' + b);
  if (out !== src) fs.writeFileSync(path.join(root, file), out);
}
const ext = (u) => (/^https?:/.test(u) ? ' target="_blank" rel="noopener noreferrer"' : '');
const pc = (n) => `${+n.toFixed(2)}%`;
const img = (f) => `/assets/img/peas/${f}.webp?v=${V}`;

// ---------- the pod ----------
function podHtml(lang) {
  const { wide, tall } = pod;
  const pic = (name, cls, attrs = '') => `          <picture class="${cls}">${name === 'lip' ? '' : `<source media="(max-width: 860px)" srcset="${img(`tall-${name}`)}" width="${tall.W}" height="${tall.H}" />`}<img src="${img(`wide-${name}`)}" width="${wide.W}" height="${wide.H}" alt=""${attrs} /></picture>`;
  const box = (p, b, k) => `--${k}x:${pc(b.x / p.W * 100)};--${k}y:${pc(b.y / p.H * 100)};--${k}w:${pc(b.w / p.W * 100)}`;
  const peas = featured.map((w, i) => {
    const a = wide.peas[w.id], b = tall.peas[w.id], l = a.label;
    const st = `${box(wide, a, 'w')};${box(tall, b, 't')};--lx:${pc((l.x - a.x) / a.w * 100)};--ly:${pc((l.y - a.y) / a.h * 100)};--la:${l.a.toFixed(1)}deg;--i:${i}`;
    return `          <a class="pea" href="${w.url[lang]}"${ext(w.url[lang])} style="${st}"><picture><source media="(max-width: 860px)" srcset="${img(`tall-${w.id}`)}" /><img src="${img(`wide-${w.id}`)}" width="${a.w}" height="${a.h}" alt="" /></picture><span class="pea-name"><b>${esc(w.name[lang])}</b><small>${esc(w.tag[lang])}</small></span></a>`;
  });
  return [pic('pod', 'pod-back', ' fetchpriority="high"'), ...peas, pic('lip', 'pod-lip', ' loading="lazy"')].join('\n');
}

// ---------- the games wall ----------
const I18N = read('games/js/i18n.js');
const gameName = (lang, id) => {
  const re = new RegExp(`'game\\.${id}\\.name': (['"])(.*?)\\1`, 'g');
  const all = [...I18N.matchAll(re)].map((m) => m[2]);
  const name = all.find((n) => (lang === 'zh') === /[\u4e00-\u9fff]/.test(n));
  if (!name) throw new Error(`no ${lang} name for game ${id}`);
  return name;
};
const hub = { zh: '/games/', en: '/en/games/' };
const wall = (lang) => [...catalog.map((g) => {
  if (!fs.existsSync(path.join(root, `assets/img/covers/${g.id}.svg`))) throw new Error(`game ${g.id} has no cover: node tools/build-covers.mjs`);
  return `          <li><a href="${hub[lang]}${g.id}/"><img src="/assets/img/covers/${g.id}.svg?v=${V}" width="320" height="180" alt="" loading="lazy" /><span>${esc(gameName(lang, g.id))}</span></a></li>`;
}), `          <li class="all"><a href="${hub[lang]}"><b>${catalog.length}</b><span>${T[lang].all}</span></a></li>`].join('\n');

// ---------- /works/ ----------
const specHtml = (w, lang, pad) => `${pad}<dl class="spec-line">${w.spec[lang].map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
function page(lang) {
  const t = T[lang], other = lang === 'zh' ? 'en' : 'zh', url = `/${lang}/works/`;
  const src = read(`${lang}/about/index.html`);
  let head = src.slice(0, src.indexOf('  <main id="main">')), foot = src.slice(src.indexOf('  </main>'));
  const abs = (h) => h.replace(/\b(href|src)="(?!https?:|\/|#|data:)([^"]*)"/g, (_, a, u) => { const x = new URL(u, `${SITE}/${lang}/about/`); return `${a}="${x.pathname}${x.search}${x.hash}"`; });
  if (!head.includes('</header>') || head.includes('<main')) throw new Error('about page shell not recognised');
  head = abs(head)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(t.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(t.desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(t.h1)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(t.desc)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE}${url}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${SITE}${url}`)
    .replace(/(hreflang="zh-CN" href=")[^"]*/, '$1/zh/works/').replace(/(hreflang="en" href=")[^"]*/, '$1/en/works/')
    .replace(/(<a class="pill" href=")[^"]*/, `$1/${other}/works/`)
    .replace(/ aria-current="page"/g, '').replace(`<a href="${url}">`, `<a href="${url}" aria-current="page">`)
    .replace('</head>', `  <link rel="stylesheet" href="/assets/css/works.css?v=${V}" />\n</head>`);
  const groups = Object.keys(t.groups).filter((g) => works.some((w) => w.group === g));
  const main = `  <main id="main">
    <section class="app-hero works-hero">
      <div class="wrap">
        <h1>${t.h1}</h1>
        <p class="lede">${t.lede}</p>
      </div>
    </section>
${groups.map((g) => `    <section class="shelf">
      <div class="wrap">
        <h2>${t.groups[g]}</h2>
        <div class="shelf-items">
${works.filter((w) => w.group === g).map((w) => `          <article class="item" id="${w.id}">
            <a class="item-pic" href="${w.url[lang]}"${ext(w.url[lang])} tabindex="-1" aria-hidden="true" data-work="${w.id}" style="--pea:${w.pea.tile || w.pea.color}"><img src="${img(w.id)}" width="640" height="640" alt="" loading="lazy" /></a>
            <div>
              <h3><a href="${w.url[lang]}"${ext(w.url[lang])}>${esc(w.name[lang])}</a></h3>
              <p class="item-tag">${esc(w.tag[lang])}</p>
              <p>${esc(w.desc[lang])}</p>
${specHtml(w, lang, '              ')}
              <div class="btn-row">${w.links[lang].map(([l, u], i) => `<a class="btn ${i ? 'line' : 'solid'}" href="${u}"${ext(u)}>${esc(l)}</a>`).join('')}</div>
            </div>
          </article>`).join('\n')}
        </div>
      </div>
    </section>`).join('\n')}
`;
  fs.mkdirSync(path.join(root, lang, 'works'), { recursive: true });
  fs.writeFileSync(path.join(root, lang, 'works/index.html'), head + main + foot);
}

for (const lang of ['zh', 'en']) {
  splice(`${lang}/index.html`, 'works', podHtml(lang));
  splice(`${lang}/index.html`, 'covers', wall(lang));
  page(lang);
}
splice('sitemap.xml', 'works', ['en', 'zh'].map((l) => `  <url>
    <loc>${SITE}/${l}/works/</loc>
    <lastmod>2026-12-30</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}/en/works/"/>
    <xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE}/zh/works/"/>
  </url>`).join('\n'));
console.log(`${featured.length} in the pod, ${works.length} works, ${catalog.length} games`);
