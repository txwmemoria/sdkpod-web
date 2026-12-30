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
// A picture on its own line, ![alt](/assets/img/notes/x.webp "caption"), becomes a figure.
//
// Colours and pictures: content/notes-art.json gives a note its ground and its scene in
// assets/img/note-art/ (drawn by tools/build-note-art.mjs). A note without an entry gets
// the notebook scene and a ground picked by its slug, so nothing is needed to publish one.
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
const TILES = 5; // newest notes shown as large tiles on the list page; the rest are rows
const V = '20261231'; // cache version of notes.css and notes.js
const T = {
  zh: { section: '开发笔记', back: '← 全部笔记', published: '发布', updated: '更新', topic: '分类', from: '这篇笔记说的是',
        toc: '本页目录', next: '下一篇', all: '全部笔记',
        indexTitle: '开发笔记 · SDK Pods', indexH1: '开发笔记',
        indexTag: '做这些小软件和小游戏时碰到的问题，以及怎么解决的',
        indexDesc: 'SDK Pods 的开发笔记：iPhone 3D 钓鱼游戏的确定性模拟和掉帧、纸牌接龙求解器、Matter.js 物理 bug、.NET Native AOT 发布等，每篇都基于真实代码。' },
  en: { section: 'Dev notes', back: '← All notes', published: 'Published', updated: 'Updated', topic: 'Topic', from: 'This note is about',
        toc: 'On this page', next: 'Next note', all: 'All notes',
        indexTitle: 'Dev notes · SDK Pods', indexH1: 'Dev notes',
        indexTag: 'Problems we ran into building these small apps and games, and how we solved them',
        indexDesc: 'Dev notes from SDK Pods: deterministic simulation and dropped frames in a 3D fishing game for iPhone, a solitaire solver, a Matter.js physics bug, .NET Native AOT publishing and more, each based on real code.' },
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const day = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null || v === '' ? null : String(v).slice(0, 10));

// ---------- Colours and pictures ----------
const ART = JSON.parse(fs.readFileSync(path.join(root, 'content/notes-art.json'), 'utf8'));
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const artOf = (slug) => ({ scene: 'notebook', ...ART.spare[hash(slug) % ART.spare.length], ...ART.notes[slug] });
const hue = (a) => `--n:${a.ground};--ni:${a.ink};--nd:${a.dark};--ndi:${a.darkInk}`;
const picture = (a, lang, extra = '') => `<img src="/assets/img/note-art/${a.scene}.webp" width="1200" height="900" alt="${esc(a.alt ? a.alt[lang] : '')}"${extra} />`;

// Width and height of a local picture, so the page does not jump while it loads.
function sizeOf(src) {
  const file = path.join(root, src);
  if (!src.startsWith('/') || !fs.existsSync(file)) { if (src.startsWith('/')) throw new Error(`picture not found: ${src}`); return ''; }
  const b = fs.readFileSync(file);
  let w, h;
  if (b.toString('latin1', 8, 12) === 'WEBP') {
    const k = b.toString('latin1', 12, 16);
    if (k === 'VP8X') { w = b.readUIntLE(24, 3) + 1; h = b.readUIntLE(27, 3) + 1; }
    else if (k === 'VP8 ') { w = b.readUInt16LE(26) & 0x3fff; h = b.readUInt16LE(28) & 0x3fff; }
    else { const n = b.readUInt32LE(21); w = (n & 0x3fff) + 1; h = ((n >>> 14) & 0x3fff) + 1; }
  } else if (b.readUInt32BE(0) === 0x89504e47) { w = b.readUInt32BE(16); h = b.readUInt32BE(20); }
  else if (b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i < b.length - 9;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return w ? ` width="${w}" height="${h}"` : '';
}

// Chinese titles may only break at a <wbr>, set between words. The segmenter cuts too finely (服务|器), so a lone
// character stays with the word before it, or with the one after it if it is one that leads (不|越狱).
const words = new Intl.Segmenter('zh', { granularity: 'word' });
const LEADS = '不没先都两每同总主把用再最第';
const title = (s, lang) => {
  if (lang !== 'zh') return esc(s);
  let out = '', prev = '';
  for (const { segment } of words.segment(s)) {
    const starts = /[《「（“]/.test(segment) || (/[\p{L}\p{N}]/u.test(segment) && ([...segment].length > 1 || LEADS.includes(segment)));
    if (prev && !/[《「（“]$/.test(prev) && !LEADS.includes(prev) && (starts || (/[，。：、；！？》」）”]$/.test(prev) && /[\p{L}\p{N}]/u.test(segment)))) out += '<wbr>';
    out += esc(segment);
    prev = segment;
  }
  return out;
};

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
    image(token) { return `<img loading="lazy" src="${esc(token.href)}" alt="${esc(token.text)}"${sizeOf(token.href)} />`; },
    paragraph(token) {
      if (token.tokens.length !== 1 || token.tokens[0].type !== 'image') return false;
      const pic = token.tokens[0];
      return `<figure>${this.image(pic)}${pic.title ? `<figcaption>${esc(pic.title)}</figcaption>` : ''}</figure>\n`;
    },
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
  return { head: src.slice(0, src.indexOf('  <main id="main">')), foot: src.slice(src.indexOf('  </main>')) };
}

// Rewrites the shared head for a page at `url`. otherUrl: the same page in the other language, or null.
function head(base, lang, url, title, desc, otherUrl, ld, art) {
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
  h = h.replace(/(<meta name="theme-color" content=")[^"]*(" media="\(prefers-color-scheme: light\)")/, `$1${art ? art.ground : '#f0f5e5'}$2`)
       .replace(/(<meta name="theme-color" content=")[^"]*(" media="\(prefers-color-scheme: dark\)")/, `$1${art ? art.dark : '#1b2c25'}$2`)
       .replace(/<html lang="([^"]*)"[^>]*>/, art ? `<html lang="$1" class="hue" style="${hue(art)}">` : '<html lang="$1" class="notes-index">');
  h = h.replace('</head>', `  <link rel="stylesheet" href="/assets/css/notes.css?v=${V}" />\n${ld ? `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n` : ''}</head>`);
  if (/apps\/lumishot/.test(h.replace(/<meta[^>]*description[^>]*>/g, ''))) throw new Error('shell leftover in ' + url);
  return h;
}
function foot(base, lang) {
  return base.foot
    .replace(/\b(href|src)="(?:\.\.\/)+(assets\/[^"]*)"/g, '$1="/$2"')
    .replace(/href="\.\.\/\.\.\/"/g, `href="/${lang}/"`)
    .replace(/href="\.\.\/\.\.\/privacy\/"/g, `href="/${lang}/privacy/"`)
    .replace('</body>', `  <script src="/assets/js/notes.js?v=${V}" defer></script>\n</body>`);
}

// The work a note is about: a game shows its cover, an app its pea, anything else the picture named in notes-art.json.
function relatedPicture(url) {
  const game = url.match(/\/games\/([a-z0-9-]+)\/$/), app = url.match(/\/apps\/([a-z0-9-]+)\/$/);
  const tries = [ART.related[url], game && `/assets/img/covers/${game[1]}.svg`, app && `/assets/img/peas/${app[1]}.webp`, /\/games\/$/.test(url) && '/assets/img/peas/games.webp'];
  return tries.find((p) => p && fs.existsSync(path.join(root, p))) || null;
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
  all.forEach((n) => {
    const url = `/${lang}/notes/${n.slug}/`;
    const otherUrl = has(other, n.slug) ? `/${other}/notes/${n.slug}/` : null;
    const ld = { '@context': 'https://schema.org', '@type': 'TechArticle', headline: n.title, description: n.lede,
      datePublished: n.date, dateModified: n.updated, inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
      author: { '@type': 'Organization', name: 'SDK Pods', url: `${SITE}/${lang}/about/` },
      publisher: { '@type': 'Organization', name: 'SDK Pods', url: `${SITE}/` }, mainEntityOfPage: `${SITE}${url}` };
    const art = artOf(n.slug), next = all[(all.indexOf(n) + 1) % all.length], na = artOf(next.slug);
    const pic = n.related && relatedPicture(n.related[0]);
    const main = `  <main id="main">
    <section class="note-top">
      <div class="wrap">
        <div class="words">
          <a class="back" href="/${lang}/notes/">${t.back}</a>
          <h1>${title(n.title, lang)}</h1>
${n.tagline ? `          <p class="tagline">${title(n.tagline, lang)}</p>\n` : ''}          <p class="meta"><span>${esc(n.topic)}</span><span>${t.published} <time datetime="${n.date}">${n.date}</time></span>${n.updated !== n.date ? `<span>${t.updated} <time datetime="${n.updated}">${n.updated}</time></span>` : ''}</p>
        </div>
        ${picture(art, lang, ' fetchpriority="high"')}
      </div>
    </section>

    <div class="wrap note-body">
${n.toc.length ? `      <details class="note-toc" open>
        <summary>${t.toc}</summary>
        <ul>
${n.toc.map(([id, h]) => `          <li><a href="#${id}">${h}</a></li>`).join('\n')}
        </ul>
      </details>
      <script>if(innerWidth<1000)document.currentScript.previousElementSibling.open=false</script>
` : ''}      <article class="prose">
<p class="lead">${esc(n.lede)}</p>
${n.body}${n.related ? `<a class="from" href="${esc(n.related[0])}"${/^https?:/.test(n.related[0]) ? ' target="_blank" rel="noopener"' : ''}>${pic ? `<img${/peas\//.test(pic) ? ' class="whole"' : ''} src="${pic}" alt="" loading="lazy" />` : ''}<div><span>${t.from}</span><b>${esc(n.related[1])}</b></div></a>
` : ''}      </article>
    </div>

${next !== n ? `    <a class="next hue" style="${hue(na)}" href="/${lang}/notes/${next.slug}/">
      <div class="wrap">
        <div class="words"><p class="label">${t.next}</p><h2>${title(next.title, lang)}</h2></div>
        ${picture({ ...na, alt: null }, lang, ' loading="lazy"')}
      </div>
    </a>
` : ''}    <p class="wrap all-notes"><a href="/${lang}/notes/">${t.all}</a></p>
`;
    const out = path.join(root, lang, 'notes', n.slug, 'index.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, head(base, lang, url, `${n.title} · SDK Pods`, n.lede, otherUrl, ld, art) + main + foot(base, lang));
    written.push(out);
  });

  // Index
  const url = `/${lang}/notes/`;
  const line = (n) => `<p class="meta"><span>${esc(n.topic)}</span><time datetime="${n.date}">${n.date}</time></p>`;
  const tile = (n, i) => { const a = artOf(n.slug);
    return `      <a class="tile hue" style="${hue(a)}" href="/${lang}/notes/${n.slug}/"><div class="words">${line(n)}<h2>${title(n.title, lang)}</h2>${n.tagline ? `<p class="sum">${title(n.tagline, lang)}</p>` : ''}</div>${picture({ ...a, alt: null }, lang, i ? ' loading="lazy"' : ' fetchpriority="high"')}</a>`; };
  const row = (n) => { const a = artOf(n.slug);
    return `        <li><a class="row" href="/${lang}/notes/${n.slug}/"><span class="pic hue" style="${hue(a)}">${picture({ ...a, alt: null }, lang, ' loading="lazy"')}</span><div>${line(n)}<h2>${title(n.title, lang)}</h2></div></a></li>`; };
  // One wide tile, then pairs: an odd number fills the grid.
  const big = Math.min(TILES, all.length % 2 ? all.length : all.length - 1);
  const main = `  <main id="main">
    <section class="notes-top">
      <div class="wrap">
        <h1>${t.indexH1}</h1>
        <p>${t.indexTag}${lang === 'zh' ? '。写实际做了什么、量到了什么，也写没解决的地方。' : '. What we did, what we measured, and what is still unsolved.'}</p>
      </div>
    </section>

    <div class="tiles">
${all.slice(0, big).map(tile).join('\n')}
    </div>
${all.length > big ? `    <div class="wrap">
      <ul class="rows">
${all.slice(big).map(row).join('\n')}
      </ul>
    </div>
` : ''}`;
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
