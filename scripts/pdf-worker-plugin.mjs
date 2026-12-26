// One change to pdf.js's worker, made while the app is built.
//
// A slide deck lists its pages flat: one /Pages object that names every page.
// To find page n, pdf.js reads the object of every page in that list, and the
// objects stand beside their pages, from one end of the file to the other. A
// deck read piece by piece (lib/pdf-range-source.js) was therefore fetched
// almost whole before page one could be drawn (docs/releases/5.361.0.md).
//
// Where a list names exactly as many children as it counts pages, child n IS
// page n, so that one object is read and not the others. Anything else about
// the list (a child that is a list itself, a count that does not agree) goes
// on through pdf.js's own search, unchanged. (An empty list standing beside a
// longer one could make the two numbers agree by chance; none is known.)
//
// The minified worker's text is matched. A release of pdf.js whose text
// differs stops the build here rather than going out without the change.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const WALK = /let (\w+)=(\w+)\.getRaw\("Count"\);\1 instanceof Ref&&\(\1=await (\w+)\.fetchAsync\(\1\)\);if\(Number\.isInteger\(\1\)&&\1>=0\)\{[^{}]*if\((\w+)\+\1<=(\w+)\)\{\4\+=\1;continue\}\}let (\w+)=\2\.getRaw\("Kids"\);[\s\S]{0,420}?(?=for\(let \w+=\6\.length-1;)/g;

/** @param {string} code  pdf.worker.min.mjs, modern or legacy @returns {string} */
export function openAtOnePage(code) {
  if ([...code.matchAll(WALK)].length !== 1) throw new Error('pdf.js changed: read scripts/pdf-worker-plugin.mjs again');
  return code.replace(WALK, (all, count, node, xref, at, want, kids) => (
    `${all}if(${count}===${kids}.length){const kid_=${kids}[${want}-${at}],page_=kid_ instanceof Ref?await ${xref}.fetchAsync(kid_):kid_;`
    + 'if(page_ instanceof Dict&&!page_.has("Kids"))return[page_,kid_ instanceof Ref?kid_:null]}'));
}

const WORKER = /[\\/]pdfjs-dist[\\/](?:legacy[\\/])?build[\\/]pdf\.worker\.min\.mjs$/;

export function pdfWorkerPlugin() {
  let building = false;
  return {
    name: 'vmx-pdf-worker',
    enforce: 'pre',
    configResolved(config) { building = config.command === 'build'; },
    // The modern worker is a file of its own (`?url`), copied as it stands.
    load(id) {
      const [file, query] = id.split('?');
      if (!building || query !== 'url' || !WORKER.test(file)) return null;
      const ref = this.emitFile({ type: 'asset', name: 'pdf.worker.min.mjs', source: openAtOnePage(readFileSync(file, 'utf8')) });
      return `export default import.meta.ROLLUP_FILE_URL_${ref}`;
    },
    // The legacy one is bundled on its own by Vite's worker pipeline
    // (`?worker&url`), where its id carries no query.
    transform(code, id) {
      return building && WORKER.test(id) ? { code: openAtOnePage(code), map: null } : null;
    },
  };
}

export const workerFile = (build = 'build') => fileURLToPath(new URL(`../node_modules/pdfjs-dist/${build}/pdf.worker.min.mjs`, import.meta.url));
