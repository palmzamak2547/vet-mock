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
    try {
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    } catch {
      // Fallback for environments where the ?url suffix isn't honored.
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
    }
    return pdfjs;
  })().catch((err) => { _pdfjsPromise = null; throw err; });
  return _pdfjsPromise;
}
