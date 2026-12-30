// Saves each game's cover drawing (COVERS in games/js/app.js) as assets/img/covers/<id>.svg,
// with the light theme's colours filled in, so other pages can show it as a plain image.
// Run after adding a game or changing a cover:  node tools/build-covers.mjs   (needs Chrome)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, withPage } from './lib-chrome.mjs';

const list = await withPage('/games/', { w: 1300, h: 900, wait: 2500 }, ({ evaluate }) => evaluate(`(() => {
  document.documentElement.dataset.theme = 'light';
  return [...document.querySelectorAll('a.gcard, .gcard[href], .gcard')].map((card) => {
    const link = card.closest('a') || card.querySelector('a') || card, m = (link.getAttribute('href') || '').match(/games\\/([a-z0-9-]+)\\//);
    const cover = card.querySelector('.gcard-cover svg');
    if (!m || !cover) return null;
    const cs = getComputedStyle(cover);
    const fill = (s) => s.replace(/var\\((--[a-z0-9-]+)(?:,[^)]*)?\\)/g, (_, v) => cs.getPropertyValue(v).trim().replace(/"/g, "'"));
    return { id: m[1], svg: fill(cover.innerHTML), bg: fill('var(--ga-soft)') };
  }).filter(Boolean);
})()`));
const dir = path.join(ROOT, 'assets/img/covers');
fs.mkdirSync(dir, { recursive: true });
const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'games/catalog.json'), 'utf8')).map((g) => g.id);
for (const g of list) fs.writeFileSync(path.join(dir, `${g.id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">${g.svg}</svg>\n`);
const missing = ids.filter((id) => !list.some((g) => g.id === id));
if (missing.length) throw new Error('no cover for: ' + missing.join(', '));
console.log(`${list.length} covers`);
