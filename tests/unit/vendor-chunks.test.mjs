// ============================================================
// vendor-chunks.test.mjs — what the shared vendor chunk may hold
// ============================================================
// Every visitor loads the shared `vendor` chunk about two seconds after Home
// appears: the Supabase client is imported at idle, and it takes tslib and
// the Iceberg catalog from that chunk. The chunk rules used to end in a
// catch-all `return 'vendor'`, so every package without a rule of its own
// landed there too. The chunk grew to 666 KB, about 95% of it the PDF reader
// (pdf.js), pdf-lib's embedded fonts and DICOM decoder code, and a student
// who never opens a PDF downloaded and compiled all of it.
//
// The rules now keep `vendor` to a short allowlist. The PDF reader and
// pdf-lib's fonts get chunks of their own, the DICOM decoders stay with
// Cornerstone, and any other package is left to Rollup, which places it
// beside the code that imports it.
//
// pdf.js used to arrive with that idle chunk, so opening a PDF never had to
// fetch it. Now the first open fetches the reader chunk, and a failed fetch
// must leave the next attempt free to try again: the reader's error message
// says "try again", and that has to be possible without reloading the page.
// The library shelf, which warms the reader while it sits idle, warms pdf.js
// with it, so the first open from the shelf still waits only for the
// document, and a shelf visited online can open a cached deck offline.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import config from '../../vite.config.js';

const manualChunks = config.build.rollupOptions.output.manualChunks;

// Rollup ids are absolute paths; Vite hands them over with forward slashes,
// on Windows too.
const chunkOf = (modulePath) => manualChunks(`C:/work/vet-mock/node_modules/${modulePath}`);

test('the pdf.js reader gets its own chunk, out of the chunk every visit loads', () => {
  assert.equal(chunkOf('pdfjs-dist/build/pdf.mjs'), 'vendor-pdf-read');
  // The worker URL module (`?url`) travels with the reader that needs it.
  assert.equal(chunkOf('pdfjs-dist/build/pdf.worker.min.mjs?url'), 'vendor-pdf-read');
  // The legacy build (Safari before 17.4) is a chunk of its own, so a current
  // browser opening a PDF never downloads it.
  assert.equal(chunkOf('pdfjs-dist/legacy/build/pdf.mjs'), 'vendor-pdf-read-legacy');
});

test("pdf-lib's embedded fonts and PNG codec travel with pdf-lib, not the shared chunk", () => {
  for (const id of [
    'pdf-lib/es/index.js',
    'pdf-lib/node_modules/pako/lib/inflate.js',
    'pdf-lib/node_modules/tslib/tslib.es6.js',
    '@pdf-lib/standard-fonts/es/index.js',
    '@pdf-lib/standard-fonts/node_modules/pako/lib/inflate.js',
    '@pdf-lib/upng/UPNG.js',
    '@pdf-lib/upng/node_modules/pako/lib/deflate.js',
  ]) assert.equal(chunkOf(id), 'vendor-pdf-write', id);
});

test('the shared vendor chunk is a short allowlist of packages the idle loaders share', () => {
  for (const id of [
    'tslib/tslib.es6.mjs',
    'iceberg-js/dist/index.mjs',
    '@vercel/analytics/dist/react/index.mjs',
    '@vercel/speed-insights/dist/react/index.mjs',
    'clsx/dist/clsx.mjs',
    'tailwind-merge/dist/bundle-mjs.mjs',
  ]) assert.equal(chunkOf(id), 'vendor', id);
});

test('a package without a rule is left to Rollup instead of joining the shared chunk', () => {
  // These all sat in the 666 KB chunk. Cornerstone imports them statically,
  // so Rollup pulls them into vendor-cornerstone; LIFF gets its own chunk.
  for (const id of [
    'pako/dist/pako.esm.mjs',
    'seedrandom/index.js',
    'utif/UTIF.js',
    'utif/node_modules/pako/index.js',
    'loglevel/lib/loglevel.js',
    'uuid/dist/esm-browser/v4.js',
    'lodash.get/index.js',
    'd3-array/src/index.js',
    '@line/liff/dist/lib/index.js',
    'whatwg-fetch/fetch.js',
    'some-future-package/index.js',
  ]) assert.equal(chunkOf(id), undefined, id);
});

test('the lossless JPEG decoder stays inside the Cornerstone chunk that loads it', () => {
  // Cornerstone imports it with import(); on its own it would become a chunk
  // fetched in the middle of decoding an image.
  assert.equal(chunkOf('jpeg-lossless-decoder-js/release/lossless.js'), 'vendor-cornerstone');
});

test('the existing chunk rules are unchanged', () => {
  assert.equal(chunkOf('react/index.js'), 'vendor-react');
  assert.equal(chunkOf('react-dom/client.js'), 'vendor-react');
  assert.equal(chunkOf('scheduler/index.js'), 'vendor-react');
  assert.equal(chunkOf('three/build/three.module.js'), 'vendor-atlas');
  assert.equal(chunkOf('valibot/dist/index.js'), 'vendor-validation');
  assert.equal(chunkOf('@supabase/supabase-js/dist/index.mjs'), 'vendor-supabase');
  assert.equal(chunkOf('@supabase/phoenix/priv/static/phoenix.mjs'), 'vendor-supabase');
  for (const id of [
    '@cornerstonejs/core/dist/esm/index.js',
    '@cornerstonejs/dicom-image-loader/dist/esm/index.js',
    '@kitware/vtk.js/index.js',
    'dicom-parser/dist/dicomParser.min.js',
    'gl-matrix/esm/index.js',
    'comlink/dist/esm/comlink.mjs',
  ]) assert.equal(chunkOf(id), 'vendor-cornerstone', id);
  assert.equal(manualChunks('C:/work/vet-mock/src/data/questions-com3.js'), 'data-q-com3');
  assert.equal(manualChunks('C:/work/vet-mock/src/views/HomeView.jsx'), undefined);
});

test('the text helpers share one chunk in the first load, off the React chunk the Atlas loads as well', () => {
  // In vendor-react, search-key and fill-stem rode on the Atlas's first load, which uses
  // neither, and took it over its budget (perf-budget.mjs, atlas). public-display, which the
  // header imports, brings the chunk in with the app's first load, so the views opened after
  // it find the helpers loaded as before, and Home makes no request it did not make.
  for (const name of ['public-display', 'thai-text', 'search-key', 'fill-stem']) {
    assert.equal(manualChunks(`C:/work/vet-mock/src/lib/${name}.js`), 'text-helpers', name);
  }
});

function isolatedPdfLoader() {
  const source = readFileSync(new URL('../../src/lib/load-pdfjs.js', import.meta.url), 'utf8');
  return source.replaceAll('export async function', 'async function').replaceAll('export function', 'function')
    .replaceAll('import.meta.url', '__metaUrl')
    .replaceAll('import(', '__import(');
}

test('a failed pdf.js load is not remembered, so the next open can try again', async () => {
  const code = isolatedPdfLoader();

  const pdfjs = { GlobalWorkerOptions: {} };
  let readerLoads = 0;
  const context = vm.createContext({
    URL,
    __metaUrl: 'https://vetmock.test/assets/PdfAnnotateView.js',
    __import: async (specifier) => {
      if (specifier === 'pdfjs-dist') {
        readerLoads += 1;
        if (readerLoads === 1) throw new TypeError('Failed to fetch dynamically imported module');
        return pdfjs;
      }
      return { default: '/assets/pdf.worker.min.mjs' };
    },
  });
  const loadPdfjs = vm.runInContext(`${code}\n;loadPdfjs`, context);

  await assert.rejects(loadPdfjs(), /Failed to fetch/);
  assert.equal(await loadPdfjs(), pdfjs, 'the second open must fetch the reader again');
  assert.equal(pdfjs.GlobalWorkerOptions.workerSrc, '/assets/pdf.worker.min.mjs');
  assert.equal(await loadPdfjs(), pdfjs);
  assert.equal(readerLoads, 2, 'a reader that loaded is kept, not fetched again');
});

test('a browser without Promise.withResolvers gets the legacy pdf.js build and its worker', async () => {
  // pdf.js 4's modern build calls it on every open; Safari has it from 17.4.
  const code = isolatedPdfLoader();
  const legacy = { GlobalWorkerOptions: {} };
  const asked = [];
  const context = vm.createContext({
    URL,
    __metaUrl: 'https://vetmock.test/assets/PdfAnnotateView.js',
    __import: async (specifier) => {
      asked.push(specifier);
      return specifier === 'pdfjs-dist/legacy/build/pdf.mjs' ? legacy : { default: '/assets/pdf.worker.legacy.mjs' };
    },
  });
  vm.runInContext('delete Promise.withResolvers;', context);
  const loadPdfjs = vm.runInContext(`${code}\n;loadPdfjs`, context);
  assert.equal(await loadPdfjs(), legacy);
  assert.equal(legacy.GlobalWorkerOptions.workerSrc, '/assets/pdf.worker.legacy.mjs');
  // The worker goes through Vite's worker pipeline, lowered like the build itself:
  // pdf.js ships it as ES2022 (a class static block, Safari 16.4).
  assert.deepEqual(asked, ['pdfjs-dist/legacy/build/pdf.mjs', 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&url']);
});

test('the library shelf warms pdf.js along with the reader while it sits idle', async () => {
  // Before the split, pdf.js came with the idle vendor chunk, so the shelf's
  // warm-up of the reader was enough for the first open to wait only for
  // document bytes. The reader now imports pdf.js only when a document opens.
  const source = readFileSync(new URL('../../src/views/LibraryView.jsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const start = source.indexOf('// Warm the reader chunk');
  const end = source.indexOf('}, []);', start);
  assert.ok(start !== -1 && end > start, 'the shelf must still warm the reader while it sits idle');
  const code = source.slice(start, end + '}, []);'.length).replaceAll('import(', '__import(');

  const warmed = [];
  const context = vm.createContext({
    useEffect: (effect) => { effect(); },
    window: { requestIdleCallback: (fn) => { fn(); return 1; }, cancelIdleCallback: () => {} },
    setTimeout,
    clearTimeout,
    warmPdfjs: async () => { warmed.push('warmPdfjs'); throw new TypeError('offline'); },
    __import: async (specifier) => { warmed.push(specifier); throw new TypeError('offline'); },
  });
  vm.runInContext(code, context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual([...warmed].sort(), ['./PdfAnnotateView.jsx', 'warmPdfjs']);
});

/** The loader's three functions over a fake pdf.js. */
function pdfLoader(pdfjs, more = {}) {
  const context = vm.createContext({
    URL, ...more,
    __import: async (specifier) => (specifier === 'pdfjs-dist' ? pdfjs : { default: '/assets/pdf.worker.min.mjs' }),
  });
  return vm.runInContext(`${isolatedPdfLoader()}\n;({ loadPdfjs, warmPdfjs, bootPdfjs })`, context);
}

test('warming fetches the worker\'s file too, to its last byte', async () => {
  // 400 KB on the wire: until 5.361.0 it came after the document's first
  // bytes, on the same line, and page one waited for both.
  const asked = [];
  let read = false;
  const { warmPdfjs } = pdfLoader({ GlobalWorkerOptions: {} }, {
    fetch: async (url) => { asked.push(url); return { blob: async () => { read = true; } }; },
  });
  await warmPdfjs();
  assert.deepEqual(asked, ['/assets/pdf.worker.min.mjs']);
  assert.equal(read, true, 'a body nobody reads is not kept');
});

test('the worker starts with the open and ends with its document, or with an open no document came of', async () => {
  const workers = [];
  const given = [];
  const pdfjs = {
    GlobalWorkerOptions: {},
    PDFWorker: class { constructor() { this.ended = 0; workers.push(this); } destroy() { this.ended += 1; } },
    getDocument(source) {
      given.push(source);
      const task = { destroy: async () => { task.gone = true; } };
      task.promise = new Promise((resolve, reject) => { task.fail = reject; });
      return task;
    },
  };
  const { bootPdfjs } = pdfLoader(pdfjs);

  const reader = bootPdfjs();
  await reader.ready;
  assert.equal(workers.length, 1, 'started before any document is handed over');
  const task = reader.open(pdfjs, { data: 'x' });
  assert.equal(given[0].worker, workers[0]);
  assert.equal(given[0].data, 'x');
  reader.drop();
  assert.equal(workers[0].ended, 0, 'the document on screen keeps it');
  await task.destroy();
  assert.equal(task.gone, true);
  assert.equal(workers[0].ended, 1);

  const failed = bootPdfjs();
  const broken = failed.open(await failed.ready, {});
  broken.promise.catch(() => {});
  broken.fail(new Error('not a PDF'));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(workers[1].ended, 1, 'a file pdf.js cannot read ends its worker');

  const withdrawn = bootPdfjs();
  await withdrawn.ready;
  withdrawn.drop();
  assert.equal(workers[2].ended, 1);
  const early = bootPdfjs();
  early.drop();
  await early.ready;
  assert.equal(workers.length, 3, 'withdrawn before pdf.js came: none is started');
});
