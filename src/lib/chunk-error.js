// A lazy screen whose code or stylesheet could not be downloaded (offline, or a
// release replaced the files): the family's one reading of the error.
import { isLostFile as isChunkLoadError } from './family/lost-file.js';

export { isChunkLoadError };

// Chromium keeps a failed dynamic import failed for the life of the page:
// importing the same URL again rejects without a request, so a retry once the
// connection is back fails until a reload. Its error names the URL (Firefox's
// too), and that URL under a fresh query is a new module and a new fetch.
// WebKit's error names no URL, and asked for the same one it answers with the
// same failure, so every lost file ended in a card to press on an iPhone. The
// built `load` says which file it wants (`import("./HomeView-<hash>.js")`), and
// that is the address asked for again.
// questions.js importBank does the same for question banks.
let retrySerial = 0;

// A file that other files also borrow from does not export a screen's own
// names: the build keeps the whole module inside it under a short name, beside
// what the others borrow, and the page's own import() unpacks it. A file asked
// for by its address arrives still packed (the front page, the topic list, the
// wiki, the handwriting engine), and reading `default` off it drew nothing.
const packed = (value) => Boolean(value) && Object.prototype.toString.call(value) === '[object Module]';

const asUrl = (href, base) => { try { return new URL(href, base); } catch { return null; } };

/** The address of the file that did not arrive: from the error, or in WebKit from the load itself. */
export function lostUrl(err, source, base = import.meta.url) {
  const message = String(err?.message || '');
  const named = /https?:\/\/[^\s'"]+?\.(?:m?js|jsx)(?=[?#\s'"]|$)/.exec(message)?.[0];
  if (named) return asUrl(named);
  // Only for a script: a screen whose stylesheet is lost must not come back bare.
  if (!/importing a module script failed/i.test(message)) return null;
  const files = [...String(source).matchAll(/\bimport\(\s*["'`](\.\/[\w.-]+\.js)["'`]\s*\)/g)];
  return files.length === 1 ? asUrl(files[0][1], base) : null;
}

/** The module the page asked for, out of the file as it arrived; undefined when it is not in there. */
function unpack(file, fits) {
  const inside = Object.values(file).filter(packed);
  if (fits) return [file, ...inside].find(fits);
  return inside.length === 1 && !('default' in file) ? inside[0] : file;
}

/**
 * `load()` (a lazy `import()`), and when it fails to download, the module it
 * named once more under a fresh `?retry=N`. Anything else, or a URL from
 * another origin, rejects with the first error, and so does a file without
 * what `fits` looks for. `source` is the function that holds the `import()`,
 * when `load` only calls it. A lost stylesheet is asked for by `load()` itself
 * (scripts/lost-css-plugin.mjs), so there the whole load runs once more.
 */
export function importFresh(load, {
  importer = (href) => import(/* @vite-ignore */ href),
  origin = typeof location === 'undefined' ? null : location.origin,
  fits = null,
  source = load,
  base = import.meta.url,
} = {}) {
  const fresh = async (err) => {
    if (!isChunkLoadError(err)) throw err;
    const url = lostUrl(err, source, base);
    if (!url || url.origin !== origin) throw err;
    url.searchParams.set('retry', String(++retrySerial));
    const file = await importer(url.href).catch(() => { throw err; });
    const mod = unpack(file, fits);
    if (!mod) throw err;
    return mod;
  };
  return load().catch((err) => (/preload CSS/.test(err?.message) ? load().catch(fresh) : fresh(err)));
}
