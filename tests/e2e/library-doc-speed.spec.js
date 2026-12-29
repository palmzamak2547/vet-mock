import http from 'node:http';
import { expect, test } from './fixtures.js';
import { seedShelf } from './lib/shelf.js';

// A library PDF used to be downloaded whole before page one was drawn: 22 s
// for a 24 MB deck on a 10 Mbit/s phone (docs/releases/5.238.0.md). Then page
// one shared the line with the whole download, and pdf.js read the place of
// every other page first, which for a deck from macOS or PowerPoint is the
// whole file again (docs/releases/5.361.0.md). Now both ends of the file and
// page one's own bytes come first, and the rest only once page one is on
// screen (src/lib/pdf-range-source.js, scripts/pdf-worker-plugin.mjs). A
// server that cannot answer ranges gets the old whole download.
//
// The file is served by a small server in this test, because the point is a
// response that slows to a trickle after its first megabyte: Playwright's own
// fulfil answers all at once. The page asks its own origin and the request
// is handed to that server.
//
// Checked on Playwright's WebKit (16 Nov 2026, the owner reads on an iPad):
// it reads the end of the file by range (one request, bytes 7864320 to the
// end) and draws page one with about 1 MB of 8 through the whole download,
// as Chromium does. Its first CI failure was this file's own setup, not the
// reader: the catalogue copy written on an earlier page was gone (see
// lib/shelf.js), and the handed-over request was refused for want of CORS.

test.use({ serviceWorkers: 'block' });

const SLUG = 'speed-test-deck';
const MB = 1024 * 1024;

const PAGES = 40;

// Forty pages, each beside 200 KB no page draws, in one flat list, with the
// list, the catalogue and the cross-reference table at the end: the layout of
// a slide deck exported by macOS or by PowerPoint.
function deck() {
  const parts = [];
  const offsets = [];
  let length = 0;
  const add = (s) => { const b = Buffer.isBuffer(s) ? s : Buffer.from(s, 'latin1'); parts.push(b); length += b.length; };
  const open = (n) => { offsets[n] = length; add(`${n} 0 obj\n`); };
  const obj = (n, body) => { open(n); add(`${body}\nendobj\n`); };
  const content = (text) => { const s = `BT /F1 28 Tf 60 400 Td (${text}) Tj ET`; return `<</Length ${s.length}>>\nstream\n${s}\nendstream`; };
  const page = (i) => 4 + i * 3;
  const beside = Buffer.alloc((8 * MB) / PAGES, 0x20);
  add('%PDF-1.4\n');
  for (let i = 0; i < PAGES; i++) {
    obj(page(i), `<</Type/Page/Parent 2 0 R/MediaBox[0 0 500 600]/Resources<</Font<</F1 3 0 R>>>>/Contents ${page(i) + 1} 0 R>>`);
    obj(page(i) + 1, content(i === 0 ? 'First page' : i === PAGES - 1 ? 'Lastpageword' : `Page ${i + 1}`));
    open(page(i) + 2);
    add(`<</Length ${beside.length}>>\nstream\n`); add(beside); add('\nendstream\nendobj\n');
  }
  obj(3, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>');
  obj(2, `<</Type/Pages/Kids[${Array.from({ length: PAGES }, (_, i) => `${page(i)} 0 R`).join(' ')}]/Count ${PAGES}>>`);
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  const size = page(PAGES);
  const xref = length;
  add(`xref\n0 ${size}\n`);
  for (let n = 0; n < size; n++) add(offsets[n] === undefined ? '0000000000 65535 f \n' : `${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  add(`trailer\n<</Size ${size}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.concat(parts);
}
const FILE = deck();

// Serves FILE. The whole download sends its first megabyte and then waits for
// release(); a byte range is answered at once. `ranges: false` is a server
// that ignores Range and says so, as /api/library-blob did before 5.238.0.
// `asked` is every request in order; `wholeSent` the bytes of the whole
// download that went furthest.
function fileServer({ ranges }) {
  const state = { wholeSent: 0, asked: [], byRange: 0, release: null };
  const released = new Promise((resolve) => { state.release = resolve; });
  const server = http.createServer(async (req, res) => {
    // Playwright's WebKit sends a request whose URL route.continue changed to
    // the new origin, CORS and all (Chromium keeps it the page's own), so this
    // server answers as a CORS server would. /api/library-blob is same-origin
    // in production; these headers only stand in for that.
    const cors = {
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'range',
      'access-control-expose-headers': 'accept-ranges, content-range, content-length, content-encoding',
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...cors, 'access-control-allow-methods': 'GET, HEAD' });
      res.end();
      return;
    }
    const m = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || '');
    if (ranges && m) {
      const from = Number(m[1]); const to = Math.min(FILE.length - 1, Number(m[2]));
      state.asked.push(`${from}-${to}`);
      state.byRange += to - from + 1;
      res.writeHead(206, { ...cors, 'content-type': 'application/pdf', 'content-length': to - from + 1, 'content-range': `bytes ${from}-${to}/${FILE.length}`, 'accept-ranges': 'bytes' });
      res.end(FILE.subarray(from, to + 1));
      return;
    }
    state.asked.push(m ? `ignored ${m[0]}` : 'whole');
    res.writeHead(200, { ...cors, 'content-type': 'application/pdf', 'content-length': FILE.length, 'accept-ranges': ranges ? 'bytes' : 'none' });
    const head = FILE.subarray(0, MB);
    let sent = head.length;
    const put = (piece) => { sent += piece.length; state.wholeSent = Math.max(state.wholeSent, sent); return res.write(piece); };
    res.write(head);
    state.wholeSent = Math.max(state.wholeSent, sent);
    // Then a trickle, not silence: some engines hold a body back until more
    // bytes come, and a phone on a slow link is a trickle too.
    let held = true;
    released.then(() => { held = false; });
    while (held && !res.destroyed) {
      await new Promise((r) => setTimeout(r, 300));
      if (!held) break;
      put(FILE.subarray(sent, sent + 16));
    }
    while (sent < FILE.length && !res.destroyed) {
      if (!put(FILE.subarray(sent, sent + 256 * 1024))) await new Promise((r) => { res.once('drain', r); res.once('close', r); });
    }
    res.end();
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, state, origin: `http://127.0.0.1:${server.address().port}` })));
}

async function openDeck(page, origin) {
  await page.route(/\/_vercel\/(insights|speed-insights)\/script[^/]*\.js|va\.vercel-scripts\.com\/.*script/,
    (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route('**/api/library-file?slug=*', (route) => route.fulfill({ json: { url: '/__speed-deck.pdf' } }));
  await page.route('**/__speed-deck.pdf', (route) => route.continue({ url: `${origin}/deck.pdf` }));
  await seedShelf(page, [{
    id: SLUG, slug: SLUG, title: 'Speed test deck', status: 'public', storage_provider: 'r2',
    mime: 'application/pdf', byte_size: FILE.length, sha256_16: 'abcdef0123456789', subject: 'epid',
  }]);
  await page.goto(`/app/tools/pdf?doc=${SLUG}`);
}

const ready = (page, n = 1) => page.locator(`[data-page="${n}"][data-render-state="ready"]`);

test('page one is drawn from its own bytes, before the rest of the file is asked for, and the rest still comes', async ({ page }) => {
  const { server, state, origin } = await fileServer({ ranges: true });
  try {
    await page.addInitScript(() => {
      window.__percents = [];
      new MutationObserver(() => {
        const said = document.querySelector('[data-loading-percent]')?.textContent;
        if (said) window.__percents.push(said);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await openDeck(page, origin);
    await expect(ready(page)).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => window.__percents), 'a percentage of the file is not the wait for page one').toEqual([]);
    // Its start and its end are asked for side by side, and either may reach the server first.
    const first = state.asked.slice(0, 2);
    expect(first.some((r) => r.startsWith('0-')) && !first.includes('whole'), `the start of the file, and not the file, is asked for first: ${first.join(', ')}`).toBe(true);
    const ranges = state.asked.filter((r) => r !== 'whole');
    expect(ranges.length, `asked: ${state.asked.join(', ')}`).toBeLessThanOrEqual(4);
    expect(state.byRange / FILE.length, 'the places of the other pages are not read for page one').toBeLessThan(0.25);
    expect(state.wholeSent / FILE.length, 'most of the file has not arrived').toBeLessThan(0.2);
    // Page one on screen is what starts the rest, once.
    await expect.poll(() => state.asked.filter((r) => r === 'whole').length).toBe(1);
    expect(state.asked.at(-1)).toBe('whole');
    state.release();
    // The rest arrives behind page one, and search reads every page.
    await expect.poll(() => state.wholeSent, { timeout: 30_000 }).toBe(FILE.length);
    await page.getByRole('button', { name: /ค้นหาในเอกสาร/ }).first().click();
    await page.locator('#vmx-pdf-search').fill('Lastpageword');
    await page.locator('#vmx-pdf-search').press('Enter');
    await expect(page.getByText(`1/1 หน้า ${PAGES}`)).toBeVisible({ timeout: 30_000 });
  } finally {
    state.release();
    server.close();
  }
});

test('a server that cannot answer ranges gets the whole download, as before', async ({ page }) => {
  const { server, state, origin } = await fileServer({ ranges: false });
  try {
    await openDeck(page, origin);
    // Held after the first megabyte: the old download counts it out loud, and
    // no page is drawn while the file is not whole.
    await expect(page.getByText(/กำลังโหลด 1\.0 \/ 8\.0 MB/).first()).toBeVisible({ timeout: 30_000 });
    expect(state.wholeSent / FILE.length).toBeLessThan(0.2);
    await expect(ready(page)).toHaveCount(0);
    state.release();
    await expect(ready(page)).toBeVisible({ timeout: 30_000 });
    expect(state.wholeSent).toBe(FILE.length);
    // Both ends were asked for side by side; the answer to the first is the
    // whole file, and it is read as that instead of being asked for again.
    expect(state.asked.length, `asked: ${state.asked.join(', ')}`).toBeLessThanOrEqual(2);
    expect(state.asked).not.toContain('whole');
  } finally {
    state.release();
    server.close();
  }
});
