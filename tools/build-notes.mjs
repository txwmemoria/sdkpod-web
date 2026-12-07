// Builds the Notes section from Markdown files in content/notes/.
//
// Each note is one file per language: content/notes/<slug>.zh.md and <slug>.en.md.
// They are written by hand or through the web editor at /admin/ (Sveltia CMS), which
// commits to this repository; the "Build notes" GitHub Actions workflow then runs this
// script and commits the generated pages.
//
// Front matter (YAML):
//   title, tagline, lede, topic   text shown on the page and in lists
//   date                          first published, YYYY-MM-DD
//   updated                       optional, last meaningful edit, YYYY-MM-DD
//   related_url, related_label    optional link to the related work
//   draft                         true keeps the note off the site
// The body is Markdown. Every "## heading" becomes an entry in the table of contents.
//
// Besides the note pages and the two indexes, this script rewrites the parts of
// zh/index.html, en/index.html and sitemap.xml between "notes:start" and "notes:end"
// markers. Run tools/build-root.mjs afterwards (npm run build does both).
//
//   npm install && npm run build
import fs from 'node:fs';
import path from 'node:path';
import { Marked, Renderer } from 'marked';
import * as yaml from 'js-yaml';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://sdkpod.com';
const SRC = path.join(root, 'content/notes');
const LANGS = ['zh', 'en'];
const HOME_COUNT = 5;
const T = {
  zh: { section: '开发笔记', back: '← 全部笔记', spec: 'NOTE', published: '发布', updated: '更新', topic: '分类', related: '相关作品',
        toc: '本页目录', more: '其他笔记', by: 'SDK Pods', details: '详情',
        indexTitle: '开发笔记 · SDK Pods', indexH1: '开发笔记',
        indexTag: '做这些小软件和小游戏时碰到的问题，以及怎么解决的',
        indexLede: '这里记录 SDK Pods 的作品在开发过程中遇到的具体问题：一个 bug 的来龙去脉、一个算法为什么这样写、一个工具链的坑。每篇都对应仓库里真实的代码，写的是我们实际做了什么、量到了什么，也写没解决的地方。',
        indexDesc: 'SDK Pods 的开发笔记：纸牌接龙求解器、Matter.js 物理 bug、网页天气定位、.NET Native AOT 发布等，每篇都基于真实代码。' },
  en: { section: 'Dev notes', back: '← All notes', spec: 'NOTE', published: 'Published', updated: 'Updated', topic: 'Topic', related: 'Related',
        toc: 'On this page', more: 'More notes', by: 'SDK Pods', details: 'Details',
        indexTitle: 'Dev notes · SDK Pods', indexH1: 'Dev notes',
        indexTag: 'Problems we ran into building these small apps and games, and how we solved them',
        indexLede: 'Write-ups of specific problems from building SDK Pods projects: where a bug came from, why an algorithm is written the way it is, a toolchain pitfall. Each one is tied to real code in the repository and says what we actually did and measured, including what is still unsolved.',
        indexDesc: 'Dev notes from SDK Pods: a solitaire solver, a Matter.js physics bug, web weather geolocation, .NET Native AOT publishing and more, each based on real code.' },
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const day = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null || v === '' ? null : String(v).slice(0, 10));

// ---------- Markdown ----------
function render(md) {
  const toc = [], used = new Set();
  const base = new Renderer();
  const m = new Marked({ gfm: true });
  m.use({ renderer: {
    heading(token) {
      const html = this.parser.parseInline(token.tokens);
      if (token.depth !== 2) return false;
      const plain = html.replace(/<[^>]+>/g, '');
      let id = /^[\x00-\x7f]+$/.test(plain) ? plain.toLowerCase().replace(/&[a-z#0-9]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';
      if (!id || used.has(id)) id = `s${toc.length + 1}`;
      used.add(id);
      toc.push([id, html]);
      return `<h2 id="${id}">${html}</h2>\n`;
    },
    table(token) { return `<div class="table-scroll">\n${base.table.call(this, token)}</div>\n`; },
    link(token) {
      const html = base.link.call(this, token);
      return /^https?:\/\//.test(token.href) && !token.href.startsWith(SITE) ? html.replace('<a ', '<a rel="noopener" target="_blank" ') : html;
    },
    image(token) { return base.image.call(this, token).replace('<img ', '<img loading="lazy" '); },
  } });
  return { html: m.parse(md), toc };
}

// ---------- Read sources ----------
function load() {
  const notes = { zh: [], en: [] }, errors = [];
  for (const f of fs.readdirSync(SRC).sort()) {
    const fm = f.match(/^([a-z0-9][a-z0-9-]*)\.(zh|en)\.md$/);
    if (!fm) { if (!f.startsWith('.')) errors.push(`${f}: name must be <slug>.zh.md or <slug>.en.md (slug: a-z, 0-9, -)`); continue; }
    const [, slug, lang] = fm;
    const raw = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/^\uFEFF/, '');
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!m) { errors.push(`${f}: missing front matter`); continue; }
    const meta = yaml.load(m[1]) || {};
    if (meta.draft) continue;
    const date = day(meta.date);
    for (const k of ['title', 'lede']) if (!meta[k]) errors.push(`${f}: missing ${k}`);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push(`${f}: date must be YYYY-MM-DD`);
    const { html, toc } = render(raw.slice(m[0].length));
    notes[lang].push({ slug, lang, title: String(meta.title || ''), tagline: meta.tagline ? String(meta.tagline) : '', lede: String(meta.lede || ''),
      topic: meta.topic ? String(meta.topic) : T[lang].section, date, updated: day(meta.updated) || date,
      related: meta.related_url ? [String(meta.related_url), String(meta.related_label || meta.related_url)] : null, body: html, toc });
  }
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  // Newest first; same day: by slug.
  for (const l of LANGS) notes[l].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  return notes;
}

// ---------- Page shell ----------
function shell(lang) {
  const src = fs.readFileSync(path.join(root, lang, 'apps/lumishot/index.html'), 'utf8');
  return { head: src.slice(0, src.indexOf('  <main>')), foot: src.slice(src.indexOf('  </main>')) };
}

// Rewrites the shared head for a page at `url`. otherUrl: the same page in the other language, or null.
function head(base, lang, url, title, desc, otherUrl, ld) {
  const other = lang === 'zh' ? 'en' : 'zh';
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
    .replace(/(<a class="pill" href=")[^"]*/, `$1${otherUrl || `/${other}/notes/`}`);
  if (!otherUrl) h = h.replace(new RegExp(`\\s*<link rel="alternate" hreflang="${other === 'zh' ? 'zh-CN' : 'en'}" href="[^"]*" />`), '');
  // Relative asset paths in the shell assume a depth of three (/zh/apps/x/); make them absolute.
  h = h.replace(/\b(href|src)="(?:\.\.\/)+(assets\/[^"]*)"/g, '$1="/$2"')
       .replace(/href="\.\.\/\.\.\/"/g, `href="/${lang}/"`)
       .replace(/href="\.\.\/\.\.\/#works"/g, `href="/${lang}/#works"`)
       .replace(/href="\.\.\/\.\.\/\.\.\/games\/"/g, 'href="/games/"');
  h = h.replace('</head>', `  <link rel="stylesheet" href="/assets/css/notes.css?v=2026120701" />\n${ld ? `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n` : ''}</head>`);
  if (/apps\/lumishot/.test(h.replace(/<meta[^>]*description[^>]*>/g, ''))) throw new Error('shell leftover in ' + url);
  return h;
}
function foot(base, lang) {
  return base.foot
    .replace(/\b(href|src)="(?:\.\.\/)+(assets\/[^"]*)"/g, '$1="/$2"')
    .replace(/href="\.\.\/\.\.\/"/g, `href="/${lang}/"`)
    .replace(/href="\.\.\/\.\.\/privacy\/"/g, `href="/${lang}/privacy/"`);
}

// Replaces the text between `<!-- notes:start -->` and `<!-- notes:end -->` in a file.
function splice(file, inner) {
  const p = path.join(root, file), src = fs.readFileSync(p, 'utf8');
  const re = /(<!-- notes:start -->\n)[\s\S]*?(\n[ \t]*<!-- notes:end -->)/;
  if (!re.test(src)) throw new Error(`${file}: notes markers not found`);
  const out = src.replace(re, (_, a, b) => a + inner + b);
  if (out !== src) fs.writeFileSync(p, out);
}

// ---------- Build ----------
const notes = load();
const has = (lang, slug) => notes[lang].some((n) => n.slug === slug);
const written = [];

// Remove pages of notes that no longer exist (renamed, deleted or turned back into drafts).
for (const lang of LANGS) {
  const dir = path.join(root, lang, 'notes');
  if (!fs.existsSync(dir)) continue;
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (d.isDirectory() && !has(lang, d.name)) { fs.rmSync(path.join(dir, d.name), { recursive: true }); console.log(`removed ${lang}/notes/${d.name}/`); }
  }
}

for (const lang of LANGS) {
  const t = T[lang], base = shell(lang), other = lang === 'zh' ? 'en' : 'zh';
  const all = notes[lang];
  all.forEach((n, i) => {
    const url = `/${lang}/notes/${n.slug}/`;
    const otherUrl = has(other, n.slug) ? `/${other}/notes/${n.slug}/` : null;
    const ld = { '@context': 'https://schema.org', '@type': 'TechArticle', headline: n.title, description: n.lede,
      datePublished: n.date, dateModified: n.updated, inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
      author: { '@type': 'Organization', name: 'SDK Pods', url: `${SITE}/${lang}/about/` },
      publisher: { '@type': 'Organization', name: 'SDK Pods', url: `${SITE}/` }, mainEntityOfPage: `${SITE}${url}` };
    const no = String(all.length - i).padStart(2, '0');
    const facts = [
      `          <div><dt>${t.published}</dt><dd class="mono">${n.date}</dd></div>`,
      n.updated !== n.date ? `          <div><dt>${t.updated}</dt><dd class="mono">${n.updated}</dd></div>` : '',
      `          <div><dt>${t.topic}</dt><dd>${esc(n.topic)}</dd></div>`,
      n.related ? `          <div><dt>${t.related}</dt><dd><a href="${esc(n.related[0])}">${esc(n.related[1])}</a></dd></div>` : '',
    ].filter(Boolean).join('\n');
    const others = all.filter((x) => x !== n);
    const main = `  <main>
    <section class="app-hero note-hero">
      <div class="wrap">
        <a class="back" href="/${lang}/notes/">${t.back}</a>
        <p class="spec">${t.spec}-${no} · ${esc(n.topic)}</p>
        <h1>${esc(n.title)}</h1>
${n.tagline ? `        <p class="tagline">${esc(n.tagline)}</p>\n` : ''}        <p class="lede">${esc(n.lede)}</p>
        <p class="note-meta"><span>${t.by}</span><time datetime="${n.date}">${n.date}</time></p>
      </div>
    </section>

    <div class="wrap app-layout">
      <article class="prose">
${n.body}      </article>

      <aside class="side" aria-label="${t.details}">
        <dl class="facts">
${facts}
        </dl>
${n.toc.length ? `        <p class="side-label">${t.toc}</p>
        <ul class="toc">
${n.toc.map(([id, h]) => `          <li><a href="#${id}">${h}</a></li>`).join('\n')}
        </ul>
` : ''}${others.length ? `        <p class="side-label">${t.more}</p>
        <ul class="more-notes">
${others.map((x) => `          <li><a href="/${lang}/notes/${x.slug}/">${esc(x.title)}</a></li>`).join('\n')}
        </ul>
` : ''}      </aside>
    </div>
`;
    const out = path.join(root, lang, 'notes', n.slug, 'index.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, head(base, lang, url, `${n.title} · SDK Pods`, n.lede, otherUrl, ld) + main + foot(base, lang));
    written.push(out);
  });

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
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, head(base, lang, url, t.indexTitle, t.indexDesc, `/${other}/notes/`, null) + main + foot(base, lang));
  written.push(out);

  // Home page list (latest few)
  splice(`${lang}/index.html`, all.slice(0, HOME_COUNT)
    .map((n) => `          <li><time>${n.date}</time><span class="what">${esc(n.topic)}</span><p><a href="notes/${n.slug}/">${esc(n.title)}</a></p></li>`).join('\n'));
}

// Sitemap
const sm = (loc, lastmod, alts) => `  <url>
    <loc>${SITE}${loc}</loc>
    <lastmod>${lastmod}</lastmod>
${alts.map(([hl, href]) => `    <xhtml:link rel="alternate" hreflang="${hl}" href="${SITE}${href}"/>`).join('\n')}
  </url>`;
const latest = (lang) => notes[lang].reduce((m, n) => (n.updated > m ? n.updated : m), '2026-12-07');
const entries = [];
for (const lang of LANGS) entries.push(sm(`/${lang}/notes/`, latest(lang), [['en', '/en/notes/'], ['zh-CN', '/zh/notes/']]));
const slugs = [...new Set(LANGS.flatMap((l) => notes[l].map((n) => n.slug)))].sort();
for (const slug of slugs) {
  const alts = [has('en', slug) && ['en', `/en/notes/${slug}/`], has('zh', slug) && ['zh-CN', `/zh/notes/${slug}/`]].filter(Boolean);
  for (const lang of ['zh', 'en']) {
    const n = notes[lang].find((x) => x.slug === slug);
    if (n) entries.push(sm(`/${lang}/notes/${slug}/`, n.updated, alts.length > 1 ? alts : []));
  }
}
splice('sitemap.xml', entries.join('\n'));

console.log(written.map((f) => path.relative(root, f)).join('\n'));
