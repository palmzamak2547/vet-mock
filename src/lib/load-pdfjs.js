// pdfjs is lazy-loaded on first upload so the worker chunk doesn't
// ship with the home bundle. Worker URL uses `?url` so Vite emits it
// as a static asset — confirmed compatible with vite.config.js's
// `worker: { format: 'es' }`.
let _pdfjsPromise = null;
export async function loadPdfjs() {
  if (_pdfjsPromise) return _pdfjsPromise;
  _pdfjsPromise = (async () => {
    // pdf.js 4's modern build calls Promise's withResolvers, which Safari has
    // only since 17.4, far above the iOS 14 floor (platform-compat.test): on
    // an older iPhone, iPad or Mac every deck failed with a retry that could
    // never work. The legacy build carries its own polyfills, and only those
    // browsers load it (its own chunk, vite.config).
    // Its worker is ES2022 (a class static block, Safari 16.4), so it is built
    // through Vite's worker pipeline (`?worker&url`), which lowers it to the
    // app's target like the legacy build itself; a plain `?url` copies it as is.
    if (typeof Promise.withResolvers !== 'function') {
      const legacy = await import('pdfjs-dist/legacy/build/pdf.mjs');
      legacy.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&url')).default;
      return legacy;
    }
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    return pdfjs;
  })().catch((err) => { _pdfjsPromise = null; throw err; });
  return _pdfjsPromise;
}

/**
 * Fetches pdf.js and its worker's file while a shelf of documents sits idle,
 * so an open waits for the document alone. The worker is 400 KB on the wire
 * and used to come after the document's first bytes, on the same phone line.
 */
export async function warmPdfjs() {
  const pdfjs = await loadPdfjs();
  const res = await fetch(pdfjs.GlobalWorkerOptions.workerSrc, { priority: 'low' });
  await res.blob();
}

/**
 * A pdf.js worker that starts now, while a document's first bytes are still on
 * their way: a phone reads its 1.3 MB of script in the time the network takes.
 * `open` hands it to one document and it ends with that document; `drop` ends
 * one that no document took.
 */
export function bootPdfjs() {
  let worker = null;
  let over = false;
  const ready = loadPdfjs().then((pdfjs) => {
    if (!over && pdfjs.PDFWorker) worker = new pdfjs.PDFWorker();
    return pdfjs;
  });
  ready.catch(() => {});
  return {
    ready,
    open(pdfjs, source) {
      over = true;
      if (!worker) return pdfjs.getDocument(source);
      const mine = worker;
      worker = null;
      const task = pdfjs.getDocument({ ...source, worker: mine });
      // pdf.js ends only a worker it started itself. PDFDocumentProxy.destroy()
      // goes through its task too, so this is the one place to do it.
      const end = task.destroy.bind(task);
      task.destroy = () => end().finally(() => mine.destroy());
      task.promise.catch(() => mine.destroy());
      return task;
    },
    drop() {
      over = true;
      worker?.destroy();
      worker = null;
    },
  };
}
