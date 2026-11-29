// ============================================================
// findLibraryDocsFresh: a list the shelf could not be asked for is a failure, not an empty shelf
// ============================================================
// A practice set's card asks for its books with one database query. When that query fails and no
// snapshot or catalogue knows any of them, the call rejects so the card can say the list failed and
// offer a retry. A database that answers with no rows still resolves to nulls (the card hides the
// block), and so does a build with no database at all. Real library.js, supabase.js stubbed.
// ============================================================
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(process.cwd());
const LIB_PATH = join(ROOT, 'src/lib/library.js');
let loads = 0;

async function freshLibrary({ hasSupabase = true } = {}) {
  const stub = 'data:text/javascript,' + encodeURIComponent(
    `export const hasSupabase = ${hasSupabase};\n`
    + 'export function getSupabase() { return Promise.resolve(globalThis.__vmxTestSupabase); }\n'
    + `// load ${++loads}\n`,
  );
  const abs = (spec) => pathToFileURL(resolve(dirname(LIB_PATH), spec)).href;
  const code = readFileSync(LIB_PATH, 'utf8')
    .replace(/from '(\.[^']+)'/g, (_m, spec) => `from '${abs(spec)}'`)
    .replace(/import\('(\.[^']+)'\)/g, (_m, spec) => (spec === './supabase.js' ? `import('${stub}')` : `import('${abs(spec)}')`));
  return import('data:text/javascript;base64,'
    + Buffer.from(`${code}\n//# sourceURL=library-fresh-${loads}.mjs`).toString('base64'));
}

// A client whose every query fails (offline), or one that answers from these rows.
function client(rows) {
  return {
    from() {
      if (!rows) throw new Error('offline');
      let picked = rows;
      const chain = {
        select: () => chain,
        in: (_col, slugs) => { picked = rows.filter((r) => slugs.includes(r.slug)); return chain; },
        eq: (_col, v) => { picked = rows.filter((r) => r.slug === v); return chain; },
        order: () => chain,
        abortSignal: () => chain,
        maybeSingle: async () => ({ data: picked[0] || null, error: null }),
        then: (ok, bad) => Promise.resolve({ data: picked, error: null }).then(ok, bad),
      };
      return chain;
    },
  };
}

afterEach(() => { delete globalThis.__vmxTestSupabase; });

test('a database that did not answer, with nothing else knowing the books, rejects', async () => {
  globalThis.__vmxTestSupabase = client(null);
  const lib = await freshLibrary();
  await assert.rejects(lib.findLibraryDocsFresh(['set-a', 'set-b']), /library_lookup_failed/);
});

test('a database that answers with no rows resolves to nulls, and archived rows count as none', async () => {
  globalThis.__vmxTestSupabase = client([{ slug: 'set-b', status: 'archived', storage_key: 'docs/x.pdf' }]);
  const lib = await freshLibrary();
  assert.deepEqual(await lib.findLibraryDocsFresh(['set-a', 'set-b']), [null, null]);
});

test('rows come back in the order asked for', async () => {
  globalThis.__vmxTestSupabase = client([
    { slug: 'set-b', status: 'public', storage_key: 'docs/b.pdf' },
    { slug: 'set-a', status: 'public', storage_key: 'docs/a.pdf' },
  ]);
  const lib = await freshLibrary();
  const found = await lib.findLibraryDocsFresh(['set-a', 'set-c', 'set-b']);
  assert.deepEqual(found.map((d) => d?.slug ?? null), ['set-a', null, 'set-b']);
});

test('a build with no database resolves to nulls instead of reporting a failure', async () => {
  const lib = await freshLibrary({ hasSupabase: false });
  assert.deepEqual(await lib.findLibraryDocsFresh(['set-a']), [null]);
});
