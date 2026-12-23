#!/usr/bin/env node
// Share images for the games pages: one 1200×630 PNG per game and per hub, in zh and en.
// SVGs are the source of truth (games/og/svg/{lang}/{id}.svg); PNGs are what og:image points at.
// Requires rsvg-convert (librsvg). Re-run via `node tools/build-games.mjs` or on its own.
// A PNG is rewritten only when its SVG changed, so repeat runs stay quiet in git.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(ROOT, ...p);
const read = (f) => fs.readFileSync(f, 'utf8');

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

const IDS = JSON.parse(read(rel('games/catalog.json'))).map((g) => g.id);

const ACCENT = {
  freecell: '#7d8fb8',
  nonogram: '#c98276',
  snacks: '#cf9a5c',
  seats: '#8c86bd',
  refill: '#b07d56',
  cables: '#5792a6',
  garden: '#7fae73',
  sling: '#c27c5c',
  solitaire: '#b56f68',
  ants: '#b98a5e',
  sudoku: '#8a9a6a',
  sweep: '#c4a86a',
  lights: '#e0b56a',
  cups: '#d09a78',
  slide: '#8aa4c8',
  memory: '#9a93c8',
  receipt: '#5eaea4',
  golf: '#6aaa88',
  tetris: '#7f9cc8',
  snake: '#6aaa80',
  hub: '#7dcea0',
};

const PAPER = '#f6f3ec';
const WARM = '#e2b06a';
const ROSE = '#e08b86';
const COOL = '#8aabcc';
const INK = '#24312c';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function textWidth(s, size, latin) {
  let w = 0;
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (ch === ' ') w += size * 0.33;
    else if (code > 0x2e80) w += size * 1.02;
    else if (ch >= 'A' && ch <= 'Z') w += size * (latin ? 0.72 : 0.66);
    else if ('ilj1.,\'|'.includes(ch)) w += size * 0.32;
    else if ('mwMW'.includes(ch)) w += size * 0.9;
    else w += size * (latin ? 0.56 : 0.55);
  }
  return w;
}

function wrapText(s, size, latin, maxW, maxLines) {
  const src = String(s).replace(/\s+/g, ' ').trim();
  const lines = [];
  let rest = src;
  while (rest && lines.length < maxLines) {
    if (textWidth(rest, size, latin) <= maxW) {
      lines.push(rest);
      rest = '';
      break;
    }
    let cut = rest.length;
    const last = lines.length === maxLines - 1;
    while (cut > 1 && textWidth(rest.slice(0, cut) + (last ? '…' : ''), size, latin) > maxW) cut--;
    if (!latin) {
      let br = cut;
      const window = rest.slice(0, cut);
      const punct = Math.max(window.lastIndexOf('，'), window.lastIndexOf('。'), window.lastIndexOf('、'));
      if (punct > 6) br = punct + 1;
      lines.push((last ? rest.slice(0, br).replace(/[，。、]$/, '') + '…' : rest.slice(0, br)).trim());
      rest = rest.slice(br).trim();
    } else {
      const window = rest.slice(0, cut + 1);
      const sp = window.lastIndexOf(' ');
      const br = sp > 8 ? sp : cut;
      const piece = rest.slice(0, br).trim();
      lines.push(last ? piece.replace(/[.,;:]?$/, '') + '…' : piece);
      rest = rest.slice(br).trim();
    }
  }
  return lines;
}

function titleSize(name, latin) {
  const max = 600;
  let size = latin ? 60 : 68;
  const min = latin ? 40 : 46;
  while (size > min && textWidth(name, size, latin) > max) size -= 2;
  return size;
}

/* ---------- illustrations, drawn inside a disc centered at 0,0 ---------- */

function ringDots(dots) {
  return dots
    .map((color, i) => {
      const a = (-200 + (i * 220) / (dots.length - 1)) * (Math.PI / 180);
      const x = 930 + Math.cos(a) * 214;
      const y = 300 + Math.sin(a) * 214;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="${color}" stroke="#07110e" stroke-width="2"/>`;
    })
    .join('');
}

function artHub() {
  return `
    <ellipse cx="0" cy="128" rx="118" ry="20" fill="#07110e"/>
    <ellipse cx="0" cy="124" rx="118" ry="20" fill="none" stroke="#1e4638" stroke-width="3"/>
    <ellipse cx="0" cy="124" rx="72" ry="8" fill="#16382c"/>
    <rect x="-86" y="-92" width="172" height="172" rx="52" fill="url(#pod)"/>
    <rect x="-86" y="-92" width="172" height="172" rx="52" fill="none" stroke="#e9fff6" stroke-opacity=".35" stroke-width="2"/>
    <rect x="-62" y="-68" width="124" height="124" rx="40" fill="none" stroke="#f7fffb" stroke-opacity=".72" stroke-width="3"/>
    <rect x="-38" y="-44" width="76" height="76" rx="26" fill="none" stroke="#f7fffb" stroke-opacity=".88" stroke-width="3"/>
    <rect x="-16" y="-22" width="32" height="32" rx="11" fill="#f7fffb" fill-opacity=".92"/>
    <ellipse cx="-28" cy="-58" rx="36" ry="14" fill="#ffffff" fill-opacity=".28"/>`;
}

function artGolf() {
  return `
    <ellipse cx="0" cy="28" rx="120" ry="78" fill="#2f6d52"/>
    <ellipse cx="0" cy="22" rx="96" ry="58" fill="#3f8a68"/>
    <ellipse cx="18" cy="-18" rx="16" ry="7" fill="#10241c"/>
    <path d="M18 -18 V-78" stroke="#f4f1ea" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 -76 l26 8 -26 8z" fill="${ROSE}"/>
    <rect x="-28" y="8" width="78" height="16" rx="4" fill="#8d8680"/>
    <path d="M-62 62 Q-10 10 8 -16" fill="none" stroke="${PAPER}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity=".8"/>
    <circle cx="-62" cy="66" r="11" fill="${PAPER}"/>
    <circle cx="-66" cy="63" r="4" fill="#ffffff" fill-opacity=".7"/>`;
}

function artReceipt() {
  const tiles = [
    [-78, -36, COOL, 0.45],
    [78, -28, WARM, 0.4],
    [-70, 48, ROSE, 0.4],
    [64, 56, '#b9a4dc', 0.4],
  ];
  const back = tiles
    .map(([x, y, fill, op]) => `<rect x="${x - 28}" y="${y - 24}" width="56" height="50" rx="12" fill="${fill}" opacity="${op}"/>`)
    .join('');
  const front = [-62, 0, 62]
    .map(
      (x) => `<g transform="translate(${x} 6)">
        <rect x="-30" y="-38" width="60" height="76" rx="10" fill="#6fbfb4"/>
        <path d="M-30 -38 h60 v12 l-6 5 -6 -5 -6 5 -6 -5 -6 5 -6 -5 -6 5 -6 -5 -6 5 v-12z" fill="#8fd4cb"/>
        <rect x="-16" y="-6" width="32" height="4" rx="2" fill="${PAPER}" opacity=".85"/>
        <rect x="-16" y="4" width="22" height="4" rx="2" fill="${PAPER}" opacity=".55"/>
      </g>`
    )
    .join('');
  return back + front;
}

function artSnake() {
  const body = [
    [-78, 48],
    [-46, 36],
    [-18, 18],
    [4, -6],
    [22, -36],
    [48, -58],
    [78, -46],
  ];
  const segs = body
    .map(([x, y], i) => {
      const r = 16 + i * 0.6;
      const fill = i === body.length - 1 ? '#8fd4a4' : '#3f8a62';
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
    })
    .join('');
  const [hx, hy] = body[body.length - 1];
  return `${segs}
    <circle cx="${hx - 5}" cy="${hy - 4}" r="2.4" fill="${INK}"/>
    <circle cx="${hx + 6}" cy="${hy - 2}" r="2.4" fill="${INK}"/>
    <circle cx="-8" cy="62" r="16" fill="${ROSE}"/>
    <path d="M-8 48 q8 -16 16 -8" fill="#6aaa80"/>`;
}

function artTetris() {
  const cells = [
    [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2],
    [-2, 1], [-1, 1], [1, 1], [2, 1],
    [-2, 0], [1, 0],
  ];
  const well = cells
    .map(([c, r], i) => {
      const fill = i % 3 === 0 ? COOL : '#5f8f72';
      return `<rect x="${c * 28 - 12}" y="${r * 28 + 8}" width="24" height="24" rx="5" fill="${fill}"/>`;
    })
    .join('');
  const falling = [
    [-1, -2],
    [0, -2],
    [1, -2],
    [0, -3],
  ]
    .map(([c, r]) => `<rect x="${c * 28 - 12}" y="${r * 28 + 8}" width="24" height="24" rx="5" fill="${WARM}"/>`)
    .join('');
  return `<rect x="-78" y="-88" width="156" height="176" rx="16" fill="${PAPER}" opacity=".12"/>
    ${well}${falling}`;
}

function artLights() {
  let out = '';
  const on = { 0: 1, 2: 1, 4: 1, 5: 1, 7: 1 };
  for (let i = 0; i < 9; i++) {
    const c = i % 3;
    const r = Math.floor(i / 3);
    const x = (c - 1) * 58;
    const y = (r - 1) * 58;
    if (on[i]) out += `<circle cx="${x}" cy="${y - 2}" r="26" fill="${WARM}" opacity=".35"/>`;
    out += `<rect x="${x - 18}" y="${y - 20}" width="36" height="42" rx="8" fill="${on[i] ? PAPER : '#1c2c28'}"/>`;
    out += `<path d="M${x - 10} ${y + 2} q10 -16 20 0z" fill="${on[i] ? WARM : '#355048'}"/>`;
  }
  return out;
}

function artCups() {
  const cols = [
    [ROSE, WARM, '#6aaa80'],
    [COOL, COOL],
    ['#6aaa80', ROSE, WARM, COOL],
    [WARM],
  ];
  return cols
    .map((col, i) => {
      const x = (i - 1.5) * 52;
      let s = `<rect x="${x - 16}" y="-70" width="36" height="148" rx="10" fill="${PAPER}" opacity=".14"/>`;
      col.forEach((fill, j) => {
        const y = 58 - j * 32;
        s += `<rect x="${x - 10}" y="${y}" width="22" height="26" rx="5" fill="${fill}"/>`;
        s += `<path d="M${x + 12} ${y + 6} h4 a6 6 0 0 1 0 12 h-4" fill="none" stroke="${fill}" stroke-width="3"/>`;
      });
      return s;
    })
    .join('');
}

function artSlide() {
  const order = [1, 2, 3, 4, 0, 6, 7, 5, 8];
  const tabs = { 1: ROSE, 2: WARM, 3: WARM, 4: '#6aaa80', 5: '#6aaa80', 6: COOL, 7: COOL, 8: ROSE };
  let s = `<rect x="-78" y="-86" width="156" height="176" rx="16" fill="${PAPER}" opacity=".12"/>`;
  order.forEach((n, p) => {
    if (!n) return;
    const x = (p % 3) * 48 - 66;
    const y = Math.floor(p / 3) * 54 - 72;
    s += `<rect x="${x}" y="${y}" width="42" height="48" rx="8" fill="${PAPER}"/>`;
    s += `<rect x="${x + 6}" y="${y + 7}" width="14" height="5" rx="2" fill="${tabs[n]}"/>`;
    s += `<text x="${x + 21}" y="${y + 34}" text-anchor="middle" font-family="Inter" font-size="18" font-weight="700" fill="${INK}">${n}</text>`;
  });
  return s;
}

function artMemory() {
  let s = '';
  for (let i = 0; i < 6; i++) {
    const x = (i % 3) * 58 - 80;
    const y = Math.floor(i / 3) * 72 - 64;
    const up = i === 1 || i === 4;
    s += `<rect x="${x}" y="${y}" width="50" height="60" rx="10" fill="${up ? PAPER : '#4e7d66'}"/>`;
    if (up) {
      s += `<circle cx="${x + 25}" cy="${y + 30}" r="12" fill="${WARM}"/>`;
      s += `<path d="M${x + 25} ${y + 22} q8 -12 12 -2" fill="#6aaa80"/>`;
    }
  }
  return s;
}

function artSudoku() {
  let s = `<rect x="-78" y="-86" width="156" height="172" rx="12" fill="${PAPER}"/>`;
  for (let k = 1; k < 9; k++) {
    const p = -78 + k * 17.3;
    const thick = k % 3 === 0 ? 2.2 : 1;
    const op = k % 3 === 0 ? 0.45 : 0.14;
    s += `<path d="M${p.toFixed(1)} -80 V80 M-72 ${(-86 + k * 17.8).toFixed(1)} H72" stroke="${INK}" stroke-opacity="${op}" stroke-width="${thick}"/>`;
  }
  const digits = [
    [0, 0, '5'],
    [2, 0, '3'],
    [4, 1, '9'],
    [1, 2, '1'],
    [6, 2, '6'],
    [3, 4, '4'],
    [7, 5, '8'],
    [2, 7, '2'],
    [5, 8, '7'],
  ];
  digits.forEach(([c, r, d], i) => {
    const x = -69 + c * 17.3;
    const y = -70 + r * 17.8;
    s += `<text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" font-family="Inter" font-size="13" font-weight="700" fill="${i % 2 ? '#3f8a62' : INK}">${d}</text>`;
  });
  s += `<rect x="-35" y="-16" width="17" height="17" fill="#3f8a62" opacity=".28"/>`;
  return s;
}

function artSweep() {
  let s = '';
  const open = { 5: '1', 6: '2', 7: '', 9: '1', 10: '', 11: '' };
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 40 - 78;
    const y = Math.floor(i / 4) * 40 - 78;
    const o = i in open;
    s += `<rect x="${x}" y="${y}" width="36" height="36" rx="6" fill="${o ? '#eadfcb' : '#6a8f72'}" opacity="${o ? 1 : 0.85}"/>`;
    if (open[i]) {
      s += `<text x="${x + 18}" y="${y + 24}" text-anchor="middle" font-family="Inter" font-size="16" font-weight="700" fill="${open[i] === '1' ? '#3d6ea8' : '#3f8a62'}">${open[i]}</text>`;
    }
  }
  s += `<path d="M58 -58 v22" stroke="#7b5b45" stroke-width="3"/><path d="M58 -58 l14 6 -14 6z" fill="${ROSE}"/>`;
  return s;
}

function artGarden() {
  return `
    <path d="M-100 24 H-16 V68 H78 V-4 H108" fill="none" stroke="${PAPER}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>
    <circle cx="-40" cy="-36" r="16" fill="#b7d98f"/>
    <circle cx="-40" cy="-34" r="7" fill="#eef6df"/>
    <circle cx="-8" cy="-48" r="16" fill="#b7d98f"/>
    <circle cx="-8" cy="-46" r="7" fill="#eef6df"/>
    <circle cx="24" cy="-28" r="16" fill="#b7d98f"/>
    <circle cx="24" cy="-26" r="7" fill="#eef6df"/>
    <rect x="48" y="-8" width="22" height="28" rx="3" fill="${WARM}"/>
    <path d="M44 -6 L59 -28 L74 -6z" fill="${ROSE}"/>
    <circle cx="-78" cy="48" r="14" fill="#d96a62"/>
    <circle cx="-84" cy="44" r="2" fill="${INK}"/>
    <circle cx="-74" cy="44" r="2" fill="${INK}"/>
    <path d="M-64 48 q16 4 14 12" fill="none" stroke="${INK}" stroke-width="2"/>`;
}

function artSling() {
  const BANDC = ['#d98f86', '#86a2cc', '#7fae94', '#e2b56f', '#9c86c9', '#d98f86'];
  let out = `<path d="M-118 58 V20 M-118 24 L-134 -18 M-118 24 L-102 -18" stroke="#e2b56f" stroke-width="8" stroke-linecap="round" fill="none"/>
    <path d="M-134 -18 Q-128 6 -110 2 L-102 -18" fill="none" stroke="#c0574d" stroke-width="3"/>
    <path d="M-96 -40 q70 -70 150 -10" fill="none" stroke="${PAPER}" stroke-opacity=".35" stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round"/>
    <circle cx="-110" cy="0" r="11" fill="${PAPER}"/>
    <rect x="-160" y="58" width="300" height="6" rx="3" fill="#c9a27a" opacity=".7"/>`;
  let k = 0;
  [[3, 58], [2, 20], [1, -18]].forEach(([n, y]) => {
    for (let i = 0; i < n; i++) {
      const cx = 70 - (n - 1) * 18 + i * 36;
      out += `<path d="M${cx - 16} ${y} L${cx + 16} ${y} L${cx + 12} ${y - 38} L${cx - 12} ${y - 38}z" fill="${PAPER}"/>`;
      out += `<path d="M${cx - 15.4} ${y - 1} L${cx + 15.4} ${y - 1} L${cx + 14} ${y - 9} L${cx - 14} ${y - 9}z" fill="${BANDC[k++]}"/>`;
    }
  });
  return out;
}

function artSolitaire() {
  const heart = (s) => `<path transform="scale(${s})" d="M0 7 C-10 0 -8 -8 0 -4 C8 -8 10 0 0 7z"/>`;
  const spade = (s) => `<path transform="scale(${s})" d="M0 -8 C10 0 8 7 1 3 L3 8 H-3 L-1 3 C-8 7 -10 0 0 -8z"/>`;
  const card = (x, y, rot, rank, red) => {
    const ink = red ? '#c0574d' : INK;
    return `<g transform="translate(${x} ${y}) rotate(${rot})">
      <rect x="-40" y="-56" width="80" height="112" rx="10" fill="${PAPER}" stroke="${INK}" stroke-opacity=".25" stroke-width="2"/>
      <text x="-29" y="-26" font-size="26" font-weight="700" font-family="Helvetica, Arial, sans-serif" fill="${ink}">${rank}</text>
      <g transform="translate(0 14)" fill="${ink}">${red ? heart(2.6) : spade(2.6)}</g>
    </g>`;
  };
  const back = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})">
      <rect x="-40" y="-56" width="80" height="112" rx="10" fill="#86ad97" stroke="${INK}" stroke-opacity=".25" stroke-width="2"/>
      <rect x="-31" y="-47" width="62" height="94" rx="7" fill="none" stroke="${PAPER}" stroke-opacity=".55" stroke-width="2"/>
      <g fill="${PAPER}" opacity=".5">${heart(1.6)}</g>
    </g>`;
  return back(-78, -6, -16) + card(-30, -14, -6, 'K', false) + card(20, -18, 4, 'Q', true) + card(70, -10, 14, 'A', true);
}

function artAnts() {
  const grid = [
    '..gg..',
    '.gGGg.',
    'gGWWGg',
    'gGWWGg',
    '.gGGg.',
    '..gg..',
  ];
  const pal = { g: '#a8d08f', G: '#5f9474', W: PAPER };
  let out = `<rect x="-106" y="-88" width="138" height="138" rx="16" fill="${PAPER}" opacity=".10"/>`;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const ch = grid[r][c];
      if (ch === '.') continue;
      const x = -94 + c * 19;
      const y = -76 + r * 19;
      if (r === 5 && c >= 3) {
        out += `<rect x="${x + 1}" y="${y + 1}" width="15" height="15" rx="3" fill="none" stroke="${PAPER}" stroke-opacity=".22" stroke-width="1.5"/>`;
        continue;
      }
      out += `<rect x="${x}" y="${y}" width="16" height="16" rx="3.5" fill="${pal[ch]}"/>`;
    }
  }
  out += `
    <path d="M44 48 a30 22 0 0 1 60 0 z" fill="#c9a77f"/>
    <ellipse cx="74" cy="42" rx="7" ry="4.5" fill="${INK}"/>
    <rect x="-86" y="72" width="32" height="32" rx="7" fill="#a8d08f"/>
    <rect x="-44" y="72" width="32" height="32" rx="7" fill="${WARM}"/>
    <rect x="-2" y="72" width="32" height="32" rx="7" fill="${ROSE}"/>
    <rect x="40" y="72" width="32" height="32" rx="7" fill="#5f9474"/>
    <g transform="translate(36 -4) rotate(22)">
      <path d="M-12 0 l-6 -10 M-12 0 l-6 10 M0 0 l-2 -11 M0 0 l-2 11 M10 0 l4 -10 M10 0 l4 10" stroke="#c9a77f" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="-14" cy="0" rx="10" ry="7.5" fill="#8b654a"/>
      <circle cx="0" cy="0" r="6.5" fill="#73533d"/>
      <circle cx="12" cy="0" r="7.5" fill="#8b654a"/>
      <rect x="10" y="-11" width="20" height="20" rx="4" fill="#a8d08f" stroke="${INK}" stroke-width="2"/>
    </g>`;
  return out;
}

function artCables() {
  const step = 40;
  const x0 = -80;
  const y0 = -80;
  const cx = (c) => x0 + (c + 0.5) * step;
  const cy = (r) => y0 + (r + 0.5) * step;
  let out = `<rect x="-92" y="-92" width="184" height="184" rx="16" fill="#1a2422" stroke="#364a45" stroke-width="2.5"/>`;
  out += `<rect x="-80" y="-80" width="160" height="160" rx="8" fill="#111917"/>`;
  for (let k = 1; k < 4; k++) {
    const p = -80 + k * step;
    out += `<path d="M${p} -80 V80 M-80 ${p} H80" stroke="#d7efe4" stroke-opacity=".12" stroke-width="1.2"/>`;
  }
  const cable = (pts, col, edge) => {
    const d = pts.map(([c, r], i) => `${i ? 'L' : 'M'}${cx(c)} ${cy(r)}`).join(' ');
    return `<path d="${d}" fill="none" stroke="${edge}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  const port = (c, r, col, edge, lbl) => {
    const x = cx(c) - 14;
    const y = cy(r) - 14;
    return `<rect x="${x}" y="${y}" width="28" height="28" rx="6" fill="${col}" stroke="${edge}" stroke-width="2"/>` +
      `<rect x="${x + 6}" y="${y + 3}" width="16" height="4" fill="#000" opacity=".32"/>` +
      `<circle cx="${x + 23}" cy="${y + 5}" r="2.5" fill="#7ef0a8"/>` +
      `<text x="${x + 14}" y="${y + 21}" text-anchor="middle" font-family="Inter" font-size="13" font-weight="700" fill="#fff">${lbl}</text>`;
  };
  out += cable([[0, 0], [0, 1], [1, 1], [1, 2], [0, 2], [0, 3]], '#5e9cd9', '#2a5685');
  out += cable([[1, 0], [2, 0], [2, 1], [3, 1], [3, 2]], '#e0726a', '#8a352f');
  out += cable([[1, 3], [2, 3], [2, 2]], '#5fb680', '#2b6642');
  out += port(0, 0, '#5e9cd9', '#2a5685', '1') + port(0, 3, '#5e9cd9', '#2a5685', '1');
  out += port(1, 0, '#e0726a', '#8a352f', '2') + port(3, 2, '#e0726a', '#8a352f', '2');
  out += port(1, 3, '#5fb680', '#2b6642', '3') + port(2, 2, '#5fb680', '#2b6642', '3');
  out += port(3, 0, '#e3aa48', '#8c6018', '4') + port(3, 3, '#e3aa48', '#8c6018', '4');
  return out;
}

function artRefill() {
  let out = `<rect x="-94" y="-94" width="188" height="188" rx="18" fill="#2b221b" stroke="#534031" stroke-width="2.5"/>`;
  out += `<rect x="-82" y="-82" width="164" height="164" rx="10" fill="#201914"/>`;
  const step = 52;
  const x0 = -78;
  const y0 = -78;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const gx = x0 + c * step + 4;
      const gy = y0 + r * step + 4;
      const hi = r === 1 && c === 1;
      out += `<rect x="${gx}" y="${gy}" width="44" height="44" rx="8" fill="${hi ? '#3f3023' : '#2a221c'}" stroke="${hi ? '#d4a36a' : '#43352a'}" stroke-width="${hi ? '2' : '1.2'}"/>`;
    }
  }
  const cx = (c) => x0 + c * step + 26;
  const cy = (r) => y0 + r * step + 26;
  const water = (c, r) => {
    const x = cx(c), y = cy(r);
    return `<path d="M${x - 9} ${y - 8} L${x + 9} ${y - 8} L${x + 7} ${y + 11} L${x - 7} ${y + 11}z" fill="#e6f2f9" stroke="#4d6d80" stroke-width="1.4"/>` +
      `<path d="M${x - 8} ${y - 1} Q${x} ${y - 4} ${x + 8} ${y - 1} L${x + 7.2} ${y + 5} Q${x} ${y + 2} ${x - 7.2} ${y + 5}z" fill="#7cb2d0"/>` +
      `<ellipse cx="${x}" cy="${y - 8}" rx="9.5" ry="2.6" fill="#c6e4f4" stroke="#4d6d80" stroke-width="1.3"/>`;
  };
  const tea = (c, r) => {
    const x = cx(c), y = cy(r);
    return `<path d="M${x + 8} ${y - 3} a4.5 4.5 0 0 1 0 9" fill="none" stroke="#3a281e" stroke-width="2"/>` +
      `<rect x="${x - 10}" y="${y - 8}" width="18" height="19" rx="4.5" fill="#e8c3aa" stroke="#3a281e" stroke-width="1.5"/>` +
      `<ellipse cx="${x - 1}" cy="${y - 7.5}" rx="8.5" ry="2.5" fill="#a64b32" stroke="#3a281e" stroke-width="1.3"/>` +
      `<rect x="${x - 5}" y="${y + 1}" width="5.5" height="6.5" rx="1" fill="#e7bd58" stroke="#3a281e" stroke-width="1.1"/>`;
  };
  const latte = (c, r) => {
    const x = cx(c), y = cy(r);
    return `<ellipse cx="${x}" cy="${y + 10}" rx="15" ry="4" fill="#e8ddd0" stroke="#3a281e" stroke-width="1.4"/>` +
      `<path d="M${x - 12} ${y - 4} Q${x - 11} ${y + 10} ${x} ${y + 10} Q${x + 11} ${y + 10} ${x + 12} ${y - 4}z" fill="#fbf5ec" stroke="#3a281e" stroke-width="1.5"/>` +
      `<ellipse cx="${x}" cy="${y - 4}" rx="12" ry="5" fill="#a86f47" stroke="#3a281e" stroke-width="1.4"/>` +
      `<path d="M${x} ${y - 1.2} c-4.2-2.4-3.8-6 0-3.8 c3.8-2.2 4.2 1.4 0 3.8z" fill="#fff6ea"/>`;
  };
  const cold = (c, r) => {
    const x = cx(c), y = cy(r);
    return `<path d="M${x + 1} ${y - 10} L${x + 7} ${y - 17}" stroke="#78b0cc" stroke-width="2.2" stroke-linecap="round"/>` +
      `<rect x="${x - 9}" y="${y - 11}" width="18" height="24" rx="3.5" fill="#4e2e1d" stroke="#3a281e" stroke-width="1.4"/>` +
      `<rect x="${x - 6}" y="${y - 6.5}" width="5.5" height="5" rx="1" fill="#dff3fc" opacity=".88"/>` +
      `<rect x="${x + 1}" y="${y - 5.5}" width="5.5" height="5" rx="1" fill="#dff3fc" opacity=".88"/>`;
  };
  out += water(0, 0) + water(1, 0) + tea(2, 0);
  out += tea(0, 1) + latte(1, 1) + water(2, 1);
  out += water(0, 2) + tea(1, 2) + cold(2, 2);
  return out;
}

function artFreecell() {
  const card = (x, y, rank, red) => {
    const ink = red ? '#c0574d' : '#2f3b36';
    const pip = red ? 'M0 9 C-13 0 -10 -10 0 -5 C10 -10 13 0 0 9z' : 'M0 -10 C13 0 10 9 1.500 4 L4 10 H-4 L-1.500 4 C-10 9 -13 0 0 -10z';
    return `<g transform="translate(${x} ${y})"><rect width="42" height="58" rx="6" fill="#fffcf5" stroke="#1d2723" stroke-width="1.5"/>` +
      `<text x="5" y="17" font-family="Inter" font-size="15" font-weight="700" fill="${ink}">${rank}</text><path transform="translate(23 38)" d="${pip}" fill="${ink}"/></g>`;
  };
  let out = '';
  for (let i = 0; i < 4; i++) out += `<rect x="${-98 + i * 50}" y="-104" width="42" height="58" rx="6" fill="#17211e" stroke="#7d8fb8" stroke-opacity=".7" stroke-dasharray="5 4"/>`;
  out += card(-98, -104, 'Q', true) + card(-48, -104, '4', false);
  [['K', 'Q', 'J', '10'], ['7', '3', '9'], ['9', '8', '7', '6', '5'], ['5', '10']].forEach((col, c) =>
    col.forEach((r, k) => { out += card(-98 + c * 50, -34 + k * 20, r, (c + k) % 2 === 1); }));
  return out;
}

function artNonogram() {
  const rows = ['..rrrr..', '.rrrrrr.', 'rrwrrwrr', 'rrrrrrrr', '...ww...', '...ww...', '..wwww..', 'gggggggg'];
  const pal = { r: '#e0726a', w: '#efe3cf', g: '#8fbf7f' };
  const side = [4, 6, 8, 8, 2, 2, 4, 8];
  const top = [3, 4, 4, 8, 8, 4, 4, 3];
  let out = '';
  rows.forEach((row, r) => {
    out += `<text x="-84" y="${-58 + r * 21}" text-anchor="middle" font-family="Inter" font-size="13" fill="#c9d7d0">${side[r]}</text>`;
    for (let c = 0; c < 8; c++) {
      const hide = row[c] === '.' || c + r > 11;
      out += `<rect x="${-72 + c * 21}" y="${-72 + r * 21}" width="19" height="19" rx="3" fill="${hide ? '#d7efe4' : pal[row[c]]}"${hide ? ' opacity=".09"' : ''}/>`;
    }
  });
  top.forEach((n, c) => { out += `<text x="${-62.5 + c * 21}" y="-80" text-anchor="middle" font-family="Inter" font-size="13" fill="#c9d7d0">${n}</text>`; });
  return out;
}

function artSnacks() {
  const tile = (x, y, body, hot) => `<g transform="translate(${x} ${y})"><rect x="-27" y="-27" width="54" height="54" rx="11" fill="${PAPER}" stroke="${hot ? '#cf9a5c' : '#1d2723'}" stroke-width="${hot ? 4 : 1.5}"/>${body}</g>`;
  const S = 'stroke="#5a4a3e" stroke-width="2"';
  const donut = `<circle r="17" fill="#e3a2a0" ${S}/><circle r="6" fill="${PAPER}" ${S}/><path d="M-10 -7l3 2M8 -10l-2 4M10 6l-4 -1M-8 9l3 -2" stroke="#fff6ea" stroke-width="3" stroke-linecap="round"/>`;
  const cup = `<path d="M-14 -8h24v8c0 9-5 13-12 13s-12-4-12-13z" fill="#a9c79a" ${S}/><path d="M10 -4h3a5 5 0 0 1 0 10h-4" fill="none" ${S}/>`;
  const apple = `<path d="M0 -8c-9-6-16 0-15 9c1 9 8 15 15 11c7 4 14-2 15-11c1-9-6-15-15-9z" fill="#d9675c" ${S}/><path d="M0 -8c0-4 2-7 5-9" fill="none" ${S}/>`;
  const carrot = `<path d="M-12 14c0-12 8-22 17-20c4 9-6 19-17 20z" fill="#e29a56" ${S}/><path d="M5 -6l4 -9M6 -5l9 -5" ${S}/>`;
  return tile(-62, -40, donut, true) + tile(62, 24, donut, true) + tile(-62, 24, cup) + tile(0, 24, apple) + tile(0, 88, cup) + tile(-62, 88, carrot) + tile(62, 88, apple) +
    '<path d="M-31 -40 H62 V-7" fill="none" stroke="#cf9a5c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
}

function artSeats() {
  const reg = ['aaabbb', 'aacbbd', 'ecccdd', 'eeccfd', 'eecfff', 'eeefff'];
  const pal = { a: '#d9a096', b: '#e3c682', c: '#9fc495', d: '#98b6d2', e: '#b5a5d4', f: '#dbb083' };
  const who = [3, 0, 4, 2, 5, 1];
  let out = '<rect x="-94" y="-94" width="188" height="188" rx="10" fill="#1d2723"/>';
  reg.forEach((row, r) => {
    for (let c = 0; c < 6; c++) {
      const x = -90 + c * 30, y = -90 + r * 30;
      out += `<rect x="${x + 0.5}" y="${y + 0.5}" width="29" height="29" fill="${pal[row[c]]}"/>`;
      if (who[r] === c) out += `<path d="M${x + 5} ${y + 27}c0-8 4-10 10-10s10 2 10 10z" fill="#fbf6ec" stroke="#3a2f27" stroke-width="1.5"/><circle cx="${x + 15}" cy="${y + 11}" r="6" fill="#73533d" stroke="#3a2f27" stroke-width="1.5"/>`;
    }
  });
  return out;
}

const ART = {
  hub: artHub,
  freecell: artFreecell,
  nonogram: artNonogram,
  snacks: artSnacks,
  seats: artSeats,
  refill: artRefill,
  golf: artGolf,
  receipt: artReceipt,
  snake: artSnake,
  tetris: artTetris,
  lights: artLights,
  cups: artCups,
  slide: artSlide,
  memory: artMemory,
  sudoku: artSudoku,
  sweep: artSweep,
  garden: artGarden,
  sling: artSling,
  solitaire: artSolitaire,
  ants: artAnts,
  cables: artCables,
};

function card({ lang, id, name, tagline, duration, accent }) {
  const latin = lang === 'en';
  const font = latin ? 'Inter' : 'WenQuanYi Micro Hei';
  const weight = latin ? '700' : '400';
  const stroke = latin ? '' : ` stroke="${'#f4f7f5'}" stroke-width="0.7" paint-order="stroke fill" stroke-linejoin="round"`;
  const size = titleSize(name, latin);
  const lines = wrapText(tagline, latin ? 24 : 26, latin, 560, 3);
  const lineH = latin ? 34 : 38;
  const kicker = latin ? 'SLACK INC.' : '摸鱼司';
  const brand = latin ? 'Slack Inc. · SDK Pods' : '摸鱼司 · SDK Pods';
  const pathLabel = id === 'hub' ? (latin ? 'sdkpod.com/en/games' : 'sdkpod.com/games') : latin ? `sdkpod.com/en/games/${id}` : `sdkpod.com/games/${id}`;
  const dots = id === 'hub' ? ringDots(IDS.map((gid) => ACCENT[gid])) : '';
  const art = ART[id]();
  const textY0 = 336;
  const texts = lines
    .map(
      (line, i) =>
        `<text x="76" y="${textY0 + i * lineH}" fill="#c9d7d0" font-family="${font}" font-size="${latin ? 24 : 26}">${esc(line)}</text>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101816"/>
      <stop offset="1" stop-color="#070c0b"/>
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="46%" r="46%">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="0.55" stop-color="${accent}" stop-opacity="0.08"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0 H0 V48" fill="none" stroke="#d7efe4" stroke-opacity="0.08" stroke-width="1"/>
    </pattern>
    <linearGradient id="pod" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d8fff0"/>
      <stop offset="0.45" stop-color="#8ee0bf"/>
      <stop offset="1" stop-color="#3eae86"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <path d="M28 28 h22 M28 28 v22" fill="none" stroke="#b9ffdc" stroke-opacity=".35" stroke-width="1.5"/>
  <path d="M1172 28 h-22 M1172 28 v22" fill="none" stroke="#b9ffdc" stroke-opacity=".35" stroke-width="1.5"/>
  <path d="M28 602 h22 M28 602 v-22" fill="none" stroke="#b9ffdc" stroke-opacity=".35" stroke-width="1.5"/>
  <path d="M1172 602 h-22 M1172 602 v-22" fill="none" stroke="#b9ffdc" stroke-opacity=".35" stroke-width="1.5"/>

  <text x="76" y="168" fill="#8fd9b4" font-family="${font}" font-size="18" letter-spacing="${latin ? 3.2 : 1.5}">${esc(kicker)}</text>
  <text x="${latin ? 250 : 168}" y="168" fill="#93a59c" font-family="${font}" font-size="18">${esc(duration)}</text>
  <text x="76" y="258" fill="#f4f7f5" font-family="${font}" font-size="${size}" font-weight="${weight}"${stroke}>${esc(name)}</text>
  <rect x="78" y="284" width="84" height="6" rx="3" fill="${accent}"/>
  ${texts}
  <text x="76" y="548" fill="#7f9088" font-family="Inter" font-size="18">${esc(brand)}</text>
  <text x="76" y="576" fill="#66786f" font-family="Inter" font-size="16">${esc(pathLabel)}</text>

  <g>
    <circle cx="930" cy="300" r="214" fill="none" stroke="#b9ffdc" stroke-opacity=".16"/>
    <circle cx="930" cy="300" r="214" fill="none" stroke="#8fd9b4" stroke-opacity=".55" stroke-width="1.6" stroke-dasharray="1.5 8"/>
    <path d="M820 128 A214 214 0 0 1 1108 188" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="930" cy="300" r="156" fill="#0e1714" stroke="#1c3330" stroke-width="2"/>
    <g transform="translate(930 300)">${art}</g>
    ${dots}
  </g>
</svg>
`;
}

function which(cmd) {
  const r = spawnSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
}

function findChrome() {
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(mac)) return mac;
  return which('google-chrome') || which('chromium') || which('chromium-browser') || '';
}

function renderPng(svgFile, pngFile, rsvg, chrome) {
  if (rsvg) {
    const r = spawnSync('rsvg-convert', ['-w', '1200', '-h', '630', '-o', pngFile, svgFile], { encoding: 'utf8' });
    if (r.status !== 0) {
      console.error(r.stderr || r.stdout);
      throw new Error('rsvg-convert failed for ' + svgFile);
    }
    return;
  }
  const url = 'file://' + encodeURI(path.resolve(svgFile));
  const userDataDir = path.join(os.tmpdir(), 'sdkpods-og-chrome');
  const r = spawnSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${userDataDir}`,
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=1200,630',
      `--screenshot=${path.resolve(pngFile)}`,
      url,
    ],
    { encoding: 'utf8' }
  );
  if (r.status !== 0 || !fs.existsSync(pngFile)) {
    console.error(r.stderr || r.stdout);
    throw new Error('headless chrome failed for ' + svgFile);
  }
}

const specs = [];
for (const lang of ['zh', 'en']) {
  specs.push({
    lang,
    id: 'hub',
    name: lang === 'zh' ? '摸鱼司' : 'Slack Inc.',
    tagline: lang === 'zh' ? '16 款慢节奏、不晃眼的小游戏。打开就能玩，有人走过来就按 Esc。' : 'Sixteen slow mini-games that go easy on your eyes. Open one and play. Someone coming? Hit Esc.',
    duration: lang === 'zh' ? '护眼小游戏' : 'Easy on the eyes',
    accent: ACCENT.hub,
  });
  for (const id of IDS) {
    specs.push({
      lang,
      id,
      name: T(lang, `game.${id}.name`),
      tagline: T(lang, `game.${id}.tagline`),
      duration: T(lang, `game.${id}.duration`) || '',
      accent: ACCENT[id] || ACCENT.hub,
    });
  }
}

const rsvg = which('rsvg-convert');
const chrome = rsvg ? '' : findChrome();
let written = 0;
let reused = 0;
const missingPng = [];

for (const spec of specs) {
  const svg = card(spec);
  const dir = rel('games/og/svg', spec.lang);
  const pngDir = rel('games/og', spec.lang);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(pngDir, { recursive: true });
  const svgFile = path.join(dir, spec.id + '.svg');
  const pngFile = path.join(pngDir, spec.id + '.png');
  const prev = fs.existsSync(svgFile) ? read(svgFile) : '';
  const pngOk = fs.existsSync(pngFile) && fs.statSync(pngFile).size > 1000;
  if (prev === svg && pngOk) {
    reused++;
    continue;
  }
  const existed = fs.existsSync(svgFile);
  fs.writeFileSync(svgFile, svg);
  if (!rsvg && !chrome) {
    missingPng.push(path.relative(ROOT, pngFile));
    continue;
  }
  try {
    renderPng(svgFile, pngFile, rsvg, chrome);
  } catch (err) {
    if (existed) fs.writeFileSync(svgFile, prev);
    else fs.rmSync(svgFile, { force: true });
    throw err;
  }
  written++;
}

if (missingPng.length) {
  console.error('rsvg-convert is not installed, so these OG images were not rendered:');
  missingPng.forEach((f) => console.error('  ' + f));
  console.error('Install librsvg (rsvg-convert) and re-run. Page HTML still expects games/og/{zh,en}/*.png.');
  process.exit(1);
}

console.log(`og images: ${written} rendered, ${reused} unchanged (${specs.length} total)`);
