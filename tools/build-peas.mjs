// Renders the pea-pod pictures from content/works.json into assets/img/peas/ (needs Chrome).
//
//   node tools/build-peas.mjs            every picture
//   node tools/build-peas.mjs <id> ...   only these works' single peas
//
// Each work has "pea": { "color": "#hex", "look": ... }. Looks for new works: "smile", or
// "glyph" with "glyph": "字". Drawn ones: prompt, glasses, nap, lens, stripes, coin (tools/peas/scene.js).
// The first six works with "featured": true go in the pod on the home page.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, withPage } from './lib-chrome.mjs';

const works = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/works.json'), 'utf8'));
const dir = path.join(ROOT, 'assets/img/peas');
fs.mkdirSync(dir, { recursive: true });
const only = process.argv.slice(2);
const n = +(process.env.SAMPLES || 160);
const item = (w) => ({ id: w.id, ...w.pea });

async function render(job) {
  const out = await withPage(`/tools/peas/index.html#${encodeURIComponent(JSON.stringify({ n, ...job }))}`, { wait: 1500 }, ({ evaluate }) => evaluate('window.result'));
  for (const [f, b64] of Object.entries(out.files)) {
    const b = Buffer.from(b64, 'base64');
    fs.writeFileSync(path.join(dir, f), b);
    console.log(f, `${Math.round(b.length / 1024)} KB`);
  }
  delete out.files;
  return out;
}

const pods = works.filter((w) => w.featured).slice(0, 6).map(item);
if (!only.length) {
  const wide = await render({ mode: 'wide', w: 2400, h: 1200, dist: 25, look: [0.35, 1.0, 0], items: pods });
  const tall = await render({ mode: 'tall', w: 800, h: 2160, look: [-0.05, 0, -0.95], dist: 56, items: pods });
  fs.writeFileSync(path.join(dir, 'pod.json'), JSON.stringify({ wide, tall }, null, 1) + '\n');
}
for (const w of works.filter((x) => !only.length || only.includes(x.id))) await render({ mode: 'solo', w: 640, h: 640, dist: 8.6, look: [0, 0.1, 0], items: [item(w)] });
