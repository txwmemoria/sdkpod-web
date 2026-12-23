// Loads a game's script (with core.js and kit.js) in a bare sandbox, so tests can call its logic.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadGame(id, extra = []) {
  const win = { localStorage: { getItem: () => null, setItem() {} } };
  const sandbox = vm.createContext({ window: win, console, navigator: { language: 'zh' }, document: {}, performance, Date, Math });
  for (const f of ['core.js', 'kit.js', ...extra, `games/${id}.js`]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'games/js', f), 'utf8'), sandbox, { filename: f });
  }
  return win;
}
