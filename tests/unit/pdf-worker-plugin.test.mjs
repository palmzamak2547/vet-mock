// Page n of a deck is found without reading every page before it
// (scripts/pdf-worker-plugin.mjs). pdf.js itself runs here, over files made
// for the test whose pages each say their number in their width.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { openAtOnePage, workerFile } from '../../scripts/pdf-worker-plugin.mjs';

const CHUNK = 65536;
const dir = mkdtempSync(join(tmpdir(), 'vmx-pdf-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));
const worker = join(dir, 'pdf.worker.mjs');
writeFileSync(worker, openAtOnePage(readFileSync(workerFile('legacy/build'), 'utf8')));
pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(worker).href;

/** `tree`: a number is that many pages; an array is a list of trees. `room`: bytes of picture beside each page. */
function pdf(tree, { room = 0 } = {}) {
  const objects = [];
  let pages = 0;
  const add = (body) => objects.push(body);
  const node = (kids, parent) => {
    const id = add('');
    const out = [];
    let count = 0;
    for (const kid of kids) {
      if (Array.isArray(kid)) { const made = node(kid, id); out.push(made.id); count += made.count; continue; }
      for (let i = 0; i < kid; i++) {
        pages += 1;
        count += 1;
        const pic = add(`<</Length ${room}>>stream\n${'0'.repeat(room)}\nendstream`);
        out.push(add(`<</Type/Page/Parent ${id} 0 R/MediaBox[0 0 ${100 + pages} 100]/Contents ${pic} 0 R>>`));
      }
    }
    objects[id - 1] = `<</Type/Pages/Count ${count}/Kids[${out.map((k) => `${k} 0 R`).join(' ')}]${parent ? `/Parent ${parent} 0 R` : ''}>>`;
    return { id, count };
  };
  const root = node(Array.isArray(tree) ? tree : [tree], 0).id;
  const catalog = add(`<</Type/Catalog/Pages ${root} 0 R>>`);
  // The lists and the catalogue last, as macOS writes them.
  const order = objects.map((body, i) => [i + 1, body]).sort(([, a], [, b]) => /\/Pages[/ ]/.test(a) - /\/Pages[/ ]/.test(b));
  let file = '%PDF-1.4\n';
  const at = [];
  for (const [id, body] of order) { at[id] = file.length; file += `${id} 0 obj\n${body}\nendobj\n`; }
  const table = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${objects.map((_, i) => `${String(at[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${file}trailer\n<</Size ${objects.length + 1}/Root ${catalog} 0 R>>\nstartxref\n${table}\n%%EOF`, 'latin1');
}

const widthOf = async (doc, n) => (await doc.getPage(n)).getViewport({ scale: 1 }).width - 100;

test('one page of a deck read piece by piece costs its own place, not every page\'s', async () => {
  const bytes = pdf(60, { room: CHUNK });
  const asked = new Set();
  const transport = new pdfjs.PDFDataRangeTransport(bytes.length, null, false, null);
  transport.requestDataRange = (begin, end) => {
    for (let c = begin; c < end; c += CHUNK) asked.add(c);
    setTimeout(() => transport.onDataRange(begin, new Uint8Array(bytes.subarray(begin, end))), 0);
  };
  const doc = await pdfjs.getDocument({ range: transport, rangeChunkSize: CHUNK, disableAutoFetch: true, verbosity: 0 }).promise;
  assert.equal(doc.numPages, 60);
  assert.equal(await widthOf(doc, 1), 1);
  assert.equal(await widthOf(doc, 30), 30);
  // The table and lists at the end, the last page (pdf.js looks whether the count is true), page 1 and page 30.
  assert.ok(asked.size <= 8, `${asked.size} of ${Math.ceil(bytes.length / CHUNK)} pieces were read`);
  await doc.destroy();
});

test('every page is the right one, however the list is made', async () => {
  for (const tree of [7, [3, [2], 2], [[1], 2], [[1], [1], [1]], [[[2], 1], 1, [3]], [[2], 1]]) {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf(tree)), verbosity: 0 }).promise;
    for (let n = doc.numPages; n >= 1; n--) assert.equal(await widthOf(doc, n), n, `page ${n} of ${JSON.stringify(tree)}`);
    await doc.destroy();
  }
});

test('both workers the app ships take the change, and another text stops the build', () => {
  for (const build of ['build', 'legacy/build']) {
    const code = readFileSync(workerFile(build), 'utf8');
    assert.ok(openAtOnePage(code).length > code.length, build);
  }
  assert.throws(() => openAtOnePage('self.onmessage = () => {}'), /pdf\.js changed/);
});
