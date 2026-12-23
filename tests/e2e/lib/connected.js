import { test } from '../fixtures.js';

// Some specs need the bundle that carries database settings (`connected` in .github/workflows/smoke-e2e.yml);
// on the plain one the whole file skips. Each used to open the app and wait 3 to 10 seconds for a call to the
// database that never came, in every test: 174 s on one WebKit runner, and the gate waits for the slowest
// (23 Dec 2026). The served files say which bundle it is, so this asks them once per worker, before any page.
const DATABASE = 'https://mpovsdzdggvksmeehqfj.supabase.co';
let asked = null;

async function carriesDatabase(baseURL) {
  const text = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); };
  const entry = [...(await text(baseURL)).matchAll(/<script type="module"[^>]* src="([^"]+)"/g)].map((m) => new URL(m[1], baseURL).href);
  if (!entry.length) throw new Error(`${baseURL}: no entry script to read`);
  return (await Promise.all(entry.map(text))).some((js) => js.includes(DATABASE));
}

/** The tests of this file run on the connected bundle only. CI fails if they skip there ("none skipped"). */
export function connectedOnly() {
  test.beforeEach(async ({ baseURL }) => {
    asked ??= carriesDatabase(baseURL);
    test.skip(!(await asked), 'Built bundle has no Supabase configuration; this file needs the connected one');
  });
}
