// The one way the app loads a part of itself lazily. React's own lazy() keeps
// a failed import failed for the life of the page, and Chromium refuses to ask
// for the same URL twice, so one dropped request (a flaky phone connection, or
// a release that replaced the files a second ago) used to leave that part dead
// until a reload. Here a failed download is asked for once more under a fresh
// URL (importFresh) before anything is shown, and `.retry()` swaps in a new
// lazy() for a boundary that offers the student another try.
//
// The boundary that caught the failure finds the part by its error (lostPart)
// and fetches it behind the card: the card leaves once the part is here, never
// for a try that fails too. A boundary that goes away forgets the failure, so
// the next visit starts afresh.
//
// A part a page cannot work without renders under the page's boundary, which
// says what failed and offers another try. An optional part also renders inside
// <OptionalFeature>, so its failure is reported through client diagnostics
// and the rest of the screen stays. tests/unit/lazy-guard.test.mjs refuses a
// bare lazy() anywhere else in src/.

import { createElement, lazy } from 'react';
import { importFresh, lostUrl } from './chunk-error.js';

// The error React hands the boundary is the one the download rejected with.
const lost = new WeakMap();

/** The part whose download failed with this error: `again()` fetches it, `forget()` lets it be asked for anew, `answers()` rejects while its address is out of reach. */
export const lostPart = (error) => lost.get(error);

/**
 * @param {() => Promise<any>} importView  the dynamic import()
 * @param {(mod: any) => any} [pick]  maps the module to `{ default }`, for a
 *   named export; applied to the fresh retry too, which a `.then` on `load`
 *   would miss
 */
export function lazyWithRetry(importView, pick = (mod) => mod) {
  let pending;
  const load = () => {
    if (!pending) {
      pending = importView();
      // A failed warm-up leaves the normal lazy retry path available.
      pending.catch(() => { pending = undefined; });
    }
    return pending;
  };
  const get = () => importFresh(load, { source: importView, fits: (mod) => Boolean(pick(mod)?.default) }).then(pick);
  const make = () => {
    const view = lazy(() => get().catch((error) => {
      // A part that is on the screen by now is left alone: another type in its place would mount it anew.
      const put = (next) => { if (Current === view) Current = next(); };
      lost.set(error, {
        again: () => get().then((mod) => put(() => mod.default)),
        forget: () => { lost.delete(error); put(make); },
        // Whether the file's own address answers now, with the file or with word that it is gone. An error that names no script has none.
        answers: async () => fetch(lostUrl(error, importView).href, { method: 'HEAD', cache: 'no-store' }),
      });
      throw error;
    }));
    return view;
  };
  let Current = make();
  function Retryable(props) { return createElement(Current, props); }
  Retryable.prefetch = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine !== false && !navigator.connection?.saveData) load();
  };
  Retryable.retry = () => { Current = make(); };
  return Retryable;
}
