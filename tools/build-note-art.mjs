// Renders the scenes in tools/peas/notes.js into assets/img/note-art/<scene>.webp (needs Chrome).
//   node tools/build-note-art.mjs            every scene
//   node tools/build-note-art.mjs cups ...   only these
// content/notes-art.json says which note uses which scene and colours.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, withPage } from './lib-chrome.mjs';

const dir = path.join(ROOT, 'assets/img/note-art');
fs.mkdirSync(dir, { recursive: true });
const list = process.argv.slice(2);
const n = +(process.env.SAMPLES || 128);
for (const scene of list.length ? list : ['cups', 'cards', 'rain', 'phone', 'blocks', 'waters', 'twins', 'doze', 'notebook']) {
  const job = encodeURIComponent(JSON.stringify({ scene, w: 1200, h: 900, n }));
  const b = Buffer.from(await withPage(`/tools/peas/notes.html#${job}`, { wait: 1000 }, ({ evaluate }) => evaluate('window.result')), 'base64');
  fs.writeFileSync(path.join(dir, `${scene}.webp`), b);
  console.log(`${scene}.webp ${Math.round(b.length / 1024)} KB`);
}
