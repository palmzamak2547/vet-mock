// The English of the interface (src/data/ui-en.js) in two files: the words of the two first pages, Home and the
// landing page, and the rest. An English visit waits for its words before the first paint, and it waited for all
// 218 KB of them to read a page that needs a quarter. `ui-en.js?first` and `ui-en.js?rest` are the two halves; no
// entry is in both. Which words are the first pages' is read from the source at every build, so nobody keeps a list.
// Outside a build both names give the whole file (Node and the dev server ignore what they do not know).
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** What the first screens are drawn by; XpChip is the one piece of the header that App loads a moment later. */
export const FIRST_PAGES = ['src/main.jsx', 'src/components/XpChip.jsx', 'src/views/HomeView.jsx', 'src/views/LandingView.jsx'];
const IMPORTS = /(?:^|\n)\s*(?:import|export)\s[^;'"]*?from\s*['"](\.[^'"]+)['"]|(?:^|\n)import\s*['"](\.[^'"]+)['"]/g;
const LAZY = /import\(\s*['"](\.[^'"]+)['"]\s*\)/g;

/** The file an import names, or null for a stylesheet, a picture or a package. */
function fileOf(from, name) {
  const base = path.resolve(path.dirname(from), name.replace(/\?.*$/, ''));
  for (const end of ['', '.js', '.jsx', '/index.js']) {
    const file = base + end;
    if (/\.jsx?$/.test(file) && existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

/** The text of every file the first pages stand on, spaces and line ends read as one space. */
export function firstText(root) {
  const seen = new Map();
  const read = (file) => {
    if (!file || seen.has(file) || /[\\/]data[\\/]ui-en\.js$/.test(file)) return;
    const code = readFileSync(file, 'utf8');
    seen.set(file, code);
    for (const m of code.matchAll(IMPORTS)) read(fileOf(file, m[1] || m[2]));
  };
  for (const page of FIRST_PAGES) read(path.join(root, page));
  // App.jsx names every page of the site lazily; only what Home and the landing page load for themselves belongs here.
  for (const page of FIRST_PAGES.slice(1)) {
    const file = path.join(root, page);
    for (const m of (seen.get(file) || '').matchAll(LAZY)) read(fileOf(file, m[1]));
  }
  // The page's own title stands in index.html.
  return [readFileSync(path.join(root, 'index.html'), 'utf8'), ...seen.values()].join('\n').replace(/\s+/g, ' ');
}

/** The dictionary in two halves: an entry is the first pages' when every piece of its Thai stands in their source. */
export function splitEnglish(dictionary, text) {
  const first = {}, rest = {};
  for (const [th, en] of Object.entries(dictionary)) {
    const pieces = th.replace(/\s+/g, ' ').split(/\{\w+\}/).map((p) => p.trim()).filter(Boolean);
    (pieces.every((p) => text.includes(p)) ? first : rest)[th] = en;
  }
  return { first, rest };
}

export function englishFirst() {
  let root = process.cwd();
  let halves = null;
  return {
    name: 'vmx-english-first',
    apply: 'build',
    configResolved(config) { root = config.root; },
    async load(id) {
      const half = /[\\/]src[\\/]data[\\/]ui-en\.js\?(first|rest)$/.exec(id)?.[1];
      if (!half) return null;
      halves ??= import(pathToFileURL(path.join(root, 'src/data/ui-en.js')).href).then((m) => splitEnglish(m.default, firstText(root)));
      return `export default ${JSON.stringify((await halves)[half])};`;
    },
  };
}
