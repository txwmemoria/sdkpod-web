// Builds the site root (/index.html) from the English home page.
//
// The root used to be an empty page that only redirected by language. Crawlers and
// reviewers that land on https://sdkpod.com/ then saw no content at all. Now the root
// carries the full English home (canonical stays /en/), and only visitors who chose
// Chinese, or whose browser is Chinese, are sent on to /zh/.
//
// Run after editing en/index.html:  node tools/build-root.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const base = 'https://sdkpod.com/en/';
let html = fs.readFileSync(path.join(root, 'en/index.html'), 'utf8');

// Relative URLs are written for /en/; make them root-absolute so they work from /.
html = html.replace(/\b(href|src)="([^"]*)"/g, (m, attr, url) => {
  if (!url || /^(?:[a-z]+:|\/|#)/i.test(url)) return m;
  const u = new URL(url, base);
  return `${attr}="${u.pathname}${u.search}${u.hash}"`;
});

const redirect = `  <script>
    // Chinese readers go to /zh/: a saved choice first, then the browser language.
    (function () {
      var lang = null;
      try { lang = localStorage.getItem("lang"); } catch (e) {}
      if (lang === "zh" || (lang !== "en" && (navigator.language || "").toLowerCase().indexOf("zh") === 0)) location.replace("/zh/");
    })();
  </script>
  <link rel="alternate" hreflang="x-default" href="https://sdkpod.com/" />
`;
html = html.replace(/(<meta name="viewport"[^>]*>\n)/, `$1${redirect}`);
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('index.html built from en/index.html');
