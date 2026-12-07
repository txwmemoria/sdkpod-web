// Builds the Notes section from tools/notes/<slug>.<lang>.html fragments.
//
// Each fragment starts with one HTML comment holding JSON:
//   {"title", "tagline", "lede", "topic", "related": [url, label]}
// followed by the article body (h2 elements need ids; they become the table of contents).
// The page shell (head, nav, footer) is taken from the Lumishot app page of the same language.
//
//   node tools/build-notes.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://sdkpod.com';
// Order shown on the index, newest first. date = first published.
const NOTES = [
  { slug: 'native-aot-desktop', date: '2026-12-07' },
  { slug: 'sling-physics', date: '2026-12-07' },
  { slug: 'solitaire-solvable', date: '2026-12-07' },
  { slug: 'weather-location', date: '2026-12-07' },
];
const T = {
  zh: { section: '开发笔记', notes: '笔记', back: '← 全部笔记', spec: 'NOTE', published: '发布', topic: '分类', related: '相关作品',
        toc: '本页目录', more: '其他笔记', by: 'SDK Pods', details: '详情',
        indexTitle: '开发笔记 · SDK Pods', indexH1: '开发笔记',
        indexTag: '做这些小软件和小游戏时碰到的问题，以及怎么解决的',
        indexLede: '这里记录 SDK Pods 的作品在开发过程中遇到的具体问题：一个 bug 的来龙去脉、一个算法为什么这样写、一个工具链的坑。每篇都对应仓库里真实的代码，写的是我们实际做了什么、量到了什么，也写没解决的地方。',
        indexDesc: 'SDK Pods 的开发笔记：纸牌接龙求解器、Matter.js 物理 bug、网页天气定位、.NET Native AOT 发布等，每篇都基于真实代码。' },
  en: { section: 'Dev notes', notes: 'Notes', back: '← All notes', spec: 'NOTE', published: 'Published', topic: 'Topic', related: 'Related',
        toc: 'On this page', more: 'More notes', by: 'SDK Pods', details: 'Details',
        indexTitle: 'Dev notes · SDK Pods', indexH1: 'Dev notes',
        indexTag: 'Problems we ran into building these small apps and games, and how we solved them',
        indexLede: 'Write-ups of specific problems from building SDK Pods projects: where a bug came from, why an algorithm is written the way it is, a toolchain pitfall. Each one is tied to real code in the repository and says what we actually did and measured, including what is still unsolved.',
        indexDesc: 'Dev notes from SDK Pods: a solitaire solver, a Matter.js physics bug, web weather geolocation, .NET Native AOT publishing and more, each based on real code.' },
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function shell(lang) {
  const src = fs.readFileSync(path.join(root, lang, 'apps/lumishot/index.html'), 'utf8');
  return { head: src.slice(0, src.indexOf('  <main>')), foot: src.slice(src.indexOf('  </main>')) };
}

function read(slug, lang) {
  const raw = fs.readFileSync(path.join(root, 'tools/notes', `${slug}.${lang}.html`), 'utf8');
  const m = raw.match(/^<!--(\{[\s\S]*?\})-->\n/);
  if (!m) throw new Error(`${slug}.${lang}: missing front matter`);
  const meta = JSON.parse(m[1]);
  const body = raw.slice(m[0].length);
  const toc = [...body.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)].map((x) => [x[1], x[2]]);
  return { ...meta, body, toc };
}

// Rewrites the shared head for a page at `url` (path like /zh/notes/x/), depth-independent.
function head(base, lang, url, title, desc, otherUrl, ld) {
  let h = base.head
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title.replace(/ · SDK Pods$/, ''))}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:type" content=")[^"]*/, `$1${ld ? 'article' : 'website'}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE}${url}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${SITE}${url}`)
    .replace(/(<link rel="alternate" hreflang="zh-CN" href=")[^"]*/, `$1${lang === 'zh' ? url : otherUrl}`)
    .replace(/(<link rel="alternate" hreflang="en" href=")[^"]*/, `$1${lang === 'en' ? url : otherUrl}`)
    .replace(/(<a class="pill" href=")[^"]*/, `$1${otherUrl}`);
  // Relative asset paths in the shell assume a depth of three (/zh/apps/x/); make them absolute.
  h = h.replace(/\b(href|src)="(?:\.\.\/)+(assets\/[^"]*)"/g, '$1="/$2"')
       .replace(/href="\.\.\/\.\.\/"/g, `href="/${lang}/"`)
       .replace(/href="\.\.\/\.\.\/#works"/g, `href="/${lang}/#works"`)
       .replace(/href="\.\.\/\.\.\/\.\.\/games\/"/g, 'href="/games/"');
  h = h.replace('</head>', `  <link rel="stylesheet" href="/assets/css/notes.css?v=2026120701" />\n${ld ? `  <script type="application/ld+json">${JSON.stringify(ld)}</script>\n` : ''}</head>`);
  if (/apps\/lumishot/.test(h.replace(/<meta[^>]*description[^>]*>/g, ""))) throw new Error('shell leftover in ' + url);
  return h;
}
function foot(base, lang) {
  return base.foot
    .replace(/\b(href|src)="(?:\.\.\/)+(assets\/[^"]*)"/g, '$1="/$2"')
    .replace(/href="\.\.\/\.\.\/"/g, `href="/${lang}/"`)
    .replace(/href="\.\.\/\.\.\/privacy\/"/g, `href="/${lang}/privacy/"`);
}

const written = [];
for (const lang of ['zh', 'en']) {
  const t = T[lang], base = shell(lang), other = lang === 'zh' ? 'en' : 'zh';
  const all = NOTES.map((n, i) => ({ ...n, i, ...read(n.slug, lang) }));
  for (const n of all) {
    const url = `/${lang}/notes/${n.slug}/`;
    const ld = { '@context': 'https://schema.org', '@type': 'TechArticle', headline: n.title, description: n.lede,
      datePublished: n.date, dateModified: n.date, inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
      author: { '@type': 'Organization', name: 'SDK Pods', url: `${SITE}/${lang}/about/` },
      publisher: { '@type': 'Organization', name: 'SDK Pods', url: `${SITE}/` }, mainEntityOfPage: `${SITE}${url}` };
    const no = String(NOTES.length - n.i).padStart(2, '0');
    const main = `  <main>
    <section class="app-hero note-hero">
      <div class="wrap">
        <a class="back" href="/${lang}/notes/">${t.back}</a>
        <p class="spec">${t.spec}-${no} · ${esc(n.topic)}</p>
        <h1>${esc(n.title)}</h1>
        <p class="tagline">${esc(n.tagline)}</p>
        <p class="lede">${esc(n.lede)}</p>
        <p class="note-meta"><span>${t.by}</span><time datetime="${n.date}">${n.date}</time></p>
      </div>
    </section>

    <div class="wrap app-layout">
      <article class="prose">
${n.body}      </article>

      <aside class="side" aria-label="${t.details}">
        <dl class="facts">
          <div><dt>${t.published}</dt><dd class="mono">${n.date}</dd></div>
          <div><dt>${t.topic}</dt><dd>${esc(n.topic)}</dd></div>
          <div><dt>${t.related}</dt><dd><a href="${n.related[0]}">${esc(n.related[1])}</a></dd></div>
        </dl>
        <p class="side-label">${t.toc}</p>
        <ul class="toc">
${n.toc.map(([id, h]) => `          <li><a href="#${id}">${h}</a></li>`).join('\n')}
        </ul>
        <p class="side-label">${t.more}</p>
        <ul class="more-notes">
${all.filter((x) => x !== n).map((x) => `          <li><a href="/${lang}/notes/${x.slug}/">${esc(x.title)}</a></li>`).join('\n')}
        </ul>
      </aside>
    </div>
`;
    const out = path.join(root, lang, 'notes', n.slug, 'index.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, head(base, lang, url, `${n.title} · SDK Pods`, n.lede, `/${other}/notes/${n.slug}/`, ld) + main + foot(base, lang));
    written.push(out);
  }
  // Index
  const url = `/${lang}/notes/`;
  const main = `  <main>
    <section class="app-hero note-hero">
      <div class="wrap">
        <a class="back" href="/${lang}/">${lang === 'zh' ? '← 返回首页' : '← Home'}</a>
        <p class="spec">${t.spec}S · ${t.section}</p>
        <h1>${t.indexH1}</h1>
        <p class="tagline">${t.indexTag}</p>
        <p class="lede">${t.indexLede}</p>
      </div>
    </section>

    <div class="wrap" style="padding-block: 2.5rem 4rem; max-width: 52rem;">
      <ul class="note-list">
${all.map((n) => `        <li><a class="note-card" href="/${lang}/notes/${n.slug}/"><span class="note-tag">${esc(n.topic)}</span><time datetime="${n.date}">${n.date}</time><h2>${esc(n.title)}</h2><p>${esc(n.lede)}</p></a></li>`).join('\n')}
      </ul>
    </div>
`;
  const out = path.join(root, lang, 'notes', 'index.html');
  fs.writeFileSync(out, head(base, lang, url, t.indexTitle, t.indexDesc, `/${other}/notes/`, null) + main + foot(base, lang));
  written.push(out);
}
console.log(written.map((f) => path.relative(root, f)).join('\n'));
