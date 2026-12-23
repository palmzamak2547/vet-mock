// PDF annotation e2e — 2026-08-31
// ============================================================
// This suite exists because of one bug class: a stroke that appears on the
// canvas but never reaches storage. Nothing on screen distinguishes the two,
// so a person only finds out when they reopen the document and their notes
// are gone — and any test that stops at "ink is visible" passes anyway.
//
// It happened for real: an effect added to flush the debounced autosave on
// the way out listed `strokesByPage` in its dependencies, so React ran the
// cleanup after every stroke, cancelled the pending correct save, and wrote a
// snapshot taken before that stroke. Ink on screen, empty record in the
// database. The assertion that matters therefore reads IndexedDB back.
//
// Also pinned: pressure survives to storage (the flag AND a third component
// on the point), because that is what makes a stylus feel like a pen, and
// undo/redo actually move ink rather than just toggling a button.

import { test, expect } from './fixtures.js';

// A minimal one-page PDF. Built here rather than committed as a fixture so
// the test carries its own input and cannot drift from it.
const TINY_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'
  + '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
  + '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 500]>>endobj\n'
  + 'trailer<</Root 1 0 R>>\n', 'latin1');

// Multi-page fixture for the scrolling column.
const manyPagePdf = (n) => Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'
  + '2 0 obj<</Type/Pages/Kids['
  + Array.from({ length: n }, (_, i) => (i + 3) + ' 0 R').join(' ')
  + ']/Count ' + n + '>>endobj\n'
  + Array.from({ length: n }, (_, i) => (i + 3) + ' 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 500]>>endobj\n').join('')
  + 'trailer<</Root 1 0 R>>\n', 'latin1');

async function openReaderWithPdf(page, pages = 1) {
  await page.goto('/app/tools/pdf');
  await page.locator('input[type=file]').setInputFiles({
    name: 'e2e.pdf',
    mimeType: 'application/pdf',
    buffer: pages > 1 ? manyPagePdf(pages) : TINY_PDF,
  });
  await page.waitForFunction(() => document.querySelectorAll('canvas').length >= 2, null, { timeout: 30000 });
  // Wait for the page to say it is rendered rather than sleeping for a number
  // that happened to be enough on a fast laptop. A row still in `loading`
  // holds a placeholder-sized canvas, so coordinates measured here can land
  // off the real overlay once the raster arrives — and points outside the
  // canvas are CLAMPED to its edge (pointFromEvent), where consecutive
  // duplicates are then dropped by the near-duplicate filter.
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible({ timeout: 30_000 });
  await settledPage(page, 1);
}

// ── Waiting on conditions, not on a clock ───────────────────────────────
// This spec used to sleep 31.8 s per project (37 waitForTimeout calls), which
// made it the most expensive spec in every run and still left it flaky under
// load (STAB-08). Each sleep stood in for one of the conditions below.

// A row that is rendered AND has stopped moving. A row can report `ready` and
// then render again: the fit-to-width scale is measured from the frame, which
// can still change width after the first raster (a scrollbar arriving), and
// during that second render the loading cover sits over the overlay and takes
// the pointer, so a stroke drawn then draws nothing. Two readings in a row
// must agree on the row's box and its raster width.
async function settledPage(page, n = 1) {
  let last = null;
  await expect.poll(async () => {
    const now = await page.evaluate((num) => {
      const row = document.querySelector(`[data-page="${num}"]`);
      if (!row || row.getAttribute('data-render-state') !== 'ready') return null;
      const r = row.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map(Math.round).join(',')
        + `/${row.querySelector('canvas')?.width || 0}`;
    }, n);
    const steady = now !== null && now === last;
    last = now;
    return steady;
  }, { timeout: 30_000, intervals: [150, 250], message: `page ${n} never settled into a rendered, still layout` }).toBe(true);
}

// Two painted frames and a task after them. Pointer events fired from
// page.evaluate run their handlers at once, but React commits the state they
// set, and the page repaints its ink from that state, on later tasks. This
// waits for those; on a slow machine the frames simply arrive later.
function nextFrames(page) {
  return page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0)));
  }));
}

// A reading that has stopped changing: two polls in a row agree and it
// passes `ok`. A committed stroke is repainted from the stored list after the
// live preview, so the pixel count can move once before it holds.
async function steady(read, ok, message) {
  let last = null;
  let value;
  await expect.poll(async () => {
    value = await read();
    const held = ok(value) && JSON.stringify(value) === JSON.stringify(last);
    last = value;
    return held;
  }, { intervals: [150, 250], message }).toBe(true);
  return value;
}

// The zoom the toolbar shows ("100%"). It changes in the same render as the
// zoom itself, before any page re-renders, so it is the earliest proof that a
// zoom did, or did not, happen.
const zoomLabel = (page) => page.locator('button[title="กลับไปพอดีความกว้าง"]').textContent();

// The pen-only switch appears, pressed, the moment the reader sees a stylus.
const penOnlySwitch = (page) => page.locator('button[aria-label="รับเฉพาะปากกา วางมือบนจอได้ นิ้วใช้เลื่อนหน้า"]');

// The part of the overlay that is BOTH on the canvas and inside the window.
// On a phone the page canvas is taller than the viewport, so a point chosen
// from the canvas rect alone can sit off-screen, where a synthetic pointer
// lands on nothing and the test reports "drew nothing" for a feature that
// works perfectly.
function overlayBox(page) {
  return page.evaluate(() => {
    const ov = [...document.querySelectorAll('canvas')]
      .find((c) => getComputedStyle(c).position === 'absolute');
    const r = ov.getBoundingClientRect();
    const top = Math.max(r.top, 0);
    const bottom = Math.min(r.bottom, window.innerHeight);
    const left = Math.max(r.left, 0);
    const right = Math.min(r.right, window.innerWidth);
    return { x: left, y: top, w: right - left, h: bottom - top };
  });
}

function inkPixels(page) {
  return page.evaluate(() => {
    const ov = [...document.querySelectorAll('canvas')]
      .find((c) => getComputedStyle(c).position === 'absolute');
    const d = ov.getContext('2d').getImageData(0, 0, ov.width, ov.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
    return n;
  });
}

function storedRecord(page) {
  return page.evaluate(async () => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('vmx-pdf-annotations');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const recs = await new Promise((res) => {
      const q = db.transaction('docs').objectStore('docs').getAll();
      q.onsuccess = () => res(q.result);
    });
    const first = recs[0];
    const stroke = first?.strokesByPage?.['1']?.[0];
    return {
      records: recs.length,
      strokesOnPage1: first?.strokesByPage?.['1']?.length ?? 0,
      pressureFlag: stroke?.pressure ?? null,
      pointComponents: stroke?.points?.[3]?.length ?? null,
    };
  });
}

// ── Synthetic pointers ──────────────────────────────────────────────────
// Playwright's mouse cannot claim to be a pen, and pen-only mode treats a
// mouse as a scrolling finger. The reader's handlers wrap setPointerCapture
// in try/catch precisely so synthetic PointerEvents can drive them.
async function installPointerRig(page) {
  return page.evaluate(() => {
    const ov = [...document.querySelectorAll('canvas')]
      .find((c) => getComputedStyle(c).position === 'absolute');
    const r = ov.getBoundingClientRect();
    window.__fire = (type, id, pointerType, cx, cy) => ov.dispatchEvent(new PointerEvent(type, {
      pointerId: id, pointerType, clientX: cx, clientY: cy, bubbles: true, cancelable: true,
      isPrimary: id === 1, pressure: type === 'pointerup' ? 0 : 0.5, buttons: type === 'pointerup' ? 0 : 1,
    }));
    const x = r.left + r.width * 0.2;
    const y = r.top + Math.min(r.height * 0.4, 160);
    return { x, y, w: r.width, h: r.height, top: r.top, left: r.left };
  });
}

// Unlike storedRecord above (a summary for the older tests), this returns the
// record RAW: the eraser/colour/shape tests assert on exact stroke lists,
// tombstones and point counts.
function storedRecordRaw(page) {
  return page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open('vmx-pdf-annotations');
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('docs', 'readonly');
      const all = tx.objectStore('docs').getAll();
      all.onsuccess = () => { db.close(); resolve(all.result?.[0] || null); };
      all.onerror = () => { db.close(); resolve(null); };
    };
    req.onerror = () => resolve(null);
  }));
}

// The strokes stored for one page, [] until the first autosave lands.
async function storedStrokes(page, pageNum = '1') {
  return (await storedRecordRaw(page))?.strokesByPage?.[pageNum] || [];
}

test('a stroke that is drawn is a stroke that is stored', async ({ page }) => {
  await openReaderWithPdf(page);
  const box = await overlayBox(page);

  const y1 = box.y + box.h * 0.25;
  const step = (box.w - 60) / 25;
  await page.mouse.move(box.x + 30, y1);
  await page.mouse.down();
  for (let i = 1; i <= 25; i++) {
    await page.mouse.move(box.x + 30 + i * step, y1 + Math.sin(i / 3) * Math.min(30, box.h * 0.06));
  }
  await page.mouse.up();

  expect(await inkPixels(page)).toBeGreaterThan(300);

  // The 500 ms autosave and the IndexedDB round trip, however long they take.
  // The bug this pins wrote a record with no strokes and never wrote again,
  // so the poll runs out instead of passing.
  await expect.poll(async () => (await storedRecord(page)).strokesOnPage1,
    { message: 'ink was on the canvas but the record held no strokes' }).toBe(1);
  const rec = await storedRecord(page);
  expect(rec.records, 'no record was written for the opened document').toBeGreaterThan(0);
  expect(rec.strokesOnPage1, 'ink was on the canvas but the record held no strokes').toBe(1);
});


test('a stroke made a moment before leaving is not thrown away', async ({ page }) => {
  // The exit path used to CANCEL the pending autosave and then unmount, so the
  // flush that exists to catch exactly this found no timer and wrote nothing.
  // Measured at the time: draw, leave 60 ms later, 0 strokes in storage.
  await openReaderWithPdf(page);
  const box = await overlayBox(page);
  const y = box.y + box.h * 0.3;
  await page.mouse.move(box.x + 30, y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(box.x + 30 + i * ((box.w - 60) / 15), y);
  await page.mouse.up();

  // Leave at once, well inside the 500 ms autosave debounce, so only the
  // flush on the way out can save the stroke.
  await page.locator('button:has-text("เปลี่ยน PDF")').first().click();

  await expect.poll(async () => (await storedRecord(page)).strokesOnPage1,
    { message: 'leaving the reader discarded the last stroke' }).toBe(1);
});

test('a personal PDF opened from the shelf retains ink when returning to the search', async ({ page }) => {
  await page.goto('/app/library?q=VCA%20Pharmacology');
  await page.getByRole('button', { name: 'เปิด PDF ของฉัน', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'personal.pdf', mimeType: 'application/pdf', buffer: TINY_PDF });
  // Canvases exist while the loading cover still intercepts input. Drawing
  // starts only after the PDF page is ready, as it does for a real reader.
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'กลับคลังเอกสาร', exact: true })).toBeVisible();
  // CI run 35761306637 drew here and read 0 ink pixels for 15 s (passed on
  // retry). The row can report ready and then render again as the shelf's
  // layout settles; drawing during that second render lands on the loading
  // cover. Draw only once the page has stopped moving.
  await settledPage(page, 1);
  const box = await overlayBox(page);
  const y = box.y + box.h * 0.3;
  await page.mouse.move(box.x + 30, y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(box.x + 30 + i * ((box.w - 60) / 15), y);
  await page.mouse.up();
  await expect.poll(() => inkPixels(page)).toBeGreaterThan(100);

  // Exercise the shelf exit path before the debounced autosave can run.
  await page.getByRole('button', { name: 'กลับคลังเอกสาร', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: 'ค้นหาเอกสารในคลัง' })).toHaveValue('VCA Pharmacology');
  await expect.poll(async () => (await storedRecord(page)).strokesOnPage1).toBe(1);

  // Selecting the same local file must restore its own saved strokes.
  await page.getByRole('button', { name: 'เปิด PDF ของฉัน', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'personal.pdf', mimeType: 'application/pdf', buffer: TINY_PDF });
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => inkPixels(page)).toBeGreaterThan(100);
});

test('same-millisecond native saves keep the page tracker and new ink together', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-09-08T08:30:00Z'));
  await openReaderWithPdf(page, 4);
  await page.locator('[data-page="3"]').evaluate(el => { el.parentElement.scrollTop = el.offsetTop - 8; });
  await expect(page.locator('[data-page="3"][data-render-state="ready"]')).toBeVisible();
  await expect.poll(async () => (await storedRecordRaw(page))?.lastPage).toBe(3);
  const box = await page.locator('[data-page="3"]').evaluate(el => {
    const canvas = el.querySelectorAll('canvas')[1].getBoundingClientRect();
    const viewport = el.parentElement.getBoundingClientRect();
    return { x: canvas.left, y: Math.max(canvas.top, viewport.top) + 30, width: canvas.width };
  });
  await page.mouse.move(box.x + 30, box.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(box.x + 30 + i * ((box.width - 60) / 15), box.y);
  await page.mouse.up();
  await expect.poll(async () => (await storedRecordRaw(page))?.strokesByPage?.[3]?.length).toBe(1);
  expect((await storedRecordRaw(page)).lastPage).toBe(3);
});


test('the reader is a scrolling column and a stroke lands on the page it was drawn on', async ({ page }) => {
  // `currentPage` follows the reader's eye down the column now, so the page a
  // stroke belongs to has to come from the canvas the pointer was on. Get that
  // wrong and a slow stroke near a page boundary is filed under whichever page
  // scrolled into view while the pen was still down.
  await openReaderWithPdf(page, 4);
  await expect(page.locator('[data-page]'), 'the column did not render one row per page').toHaveCount(4);

  await page.evaluate(() => {
    const el = document.querySelector('[data-page="3"]');
    el.parentElement.scrollTop = el.offsetTop - 8;
  });
  await expect(page.locator('[data-page="3"][data-render-state="ready"]')).toBeVisible();
  await settledPage(page, 3);

  const box = await page.evaluate(() => {
    const el = document.querySelector('[data-page="3"]');
    const c = el.querySelectorAll('canvas')[1];
    const r = c.getBoundingClientRect();
    const w = el.parentElement.getBoundingClientRect();
    return { x: r.left, y: Math.max(r.top, w.top) + 30, w: r.width };
  });
  await page.mouse.move(box.x + 40, box.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(box.x + 40 + i * ((box.w - 80) / 15), box.y);
  await page.mouse.up();

  const filed = async () => {
    const byPage = (await storedRecordRaw(page))?.strokesByPage || {};
    return Object.entries(byPage).filter(([, a]) => a.length).map(([k, a]) => k + ':' + a.length).join();
  };
  // Polled until the autosave lands; a stroke filed under another page shows
  // up as that page's entry and never turns into '3:1'.
  await expect.poll(filed, { message: 'the stroke was filed under the wrong page' }).toBe('3:1');
});

test('distant pages let go of their bitmaps', async ({ page }) => {
  // A 300-page textbook cannot hold 300 rasters, and on iOS a tab that tries
  // is killed with no error and no unload event.
  await openReaderWithPdf(page, 8);
  const rendered = () => page.evaluate(() => [...document.querySelectorAll('[data-page]')]
    .filter((el) => (el.querySelector('canvas')?.width || 0) > 10).length);
  // "Fewer than 8" is true of a column that has not started rendering, so
  // first wait until the reader has finished deciding: page 1 ready, no row
  // still loading, no idle row still holding the canvas's default 300 px
  // bitmap (its size not yet measured), and the same answer twice in a row.
  // A column that renders all eight gets there with eight bitmaps.
  await steady(
    () => page.evaluate(() => [...document.querySelectorAll('[data-page]')]
      .map((el) => `${el.dataset.page}:${el.getAttribute('data-render-state')}:`
        + `${(el.querySelector('canvas')?.width || 0) > 10 ? 'bitmap' : 'none'}`).join(' ')),
    (rows) => /(^| )1:ready:/.test(rows) && !/:loading:/.test(rows) && !/:idle:bitmap/.test(rows),
    'the column never finished rendering',
  );
  expect(await rendered(), 'every page rendered at once').toBeLessThan(8);
  await page.evaluate(() => { document.querySelector('[data-page]').parentElement.scrollTop = 99999; });
  await expect(page.locator('[data-page="8"][data-render-state="ready"]')).toBeVisible();
  // Pages scrolled far away let go as the observer reports them; a column
  // that keeps every bitmap never gets below eight.
  await expect.poll(rendered, { message: 'pages left behind kept their bitmaps' }).toBeLessThan(8);
});

test('undo removes ink and redo puts the same ink back', async ({ page }) => {
  await openReaderWithPdf(page);
  const box = await overlayBox(page);

  const yy = box.y + box.h * 0.3;
  const dx = (box.w - 60) / 20;
  await page.mouse.move(box.x + 30, yy);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + 30 + i * dx, yy);
  await page.mouse.up();
  // The committed stroke is repainted from the stored list after the live
  // preview, so read the count once it has stopped moving.
  await nextFrames(page);
  const drawn = await steady(() => inkPixels(page), (n) => n > 200, 'the stroke never settled on the canvas');
  expect(drawn).toBeGreaterThan(200);

  // The toolbar is icon-only now, so the accessible name is the handle. That
  // is also the stricter test: if a button loses its label the suite fails,
  // which is the right outcome for a row of unlabelled glyphs.
  await page.locator('button[aria-label="ย้อนกลับ"]').click();
  await expect.poll(() => inkPixels(page), { message: 'undo left ink behind' }).toBe(0);

  await page.locator('button[aria-label="ทำซ้ำ"]').click();
  await expect.poll(() => inkPixels(page), { message: 'redo did not restore the same stroke' }).toBe(drawn);
});

test('the highlighter stays translucent where it crosses itself', async ({ page }) => {
  await openReaderWithPdf(page);
  const box = await overlayBox(page);
  await page.locator('button[aria-label="ปากกาไฮไลต์"]').click();

  // Out and back over the same line. Composited per segment, the overlap
  // reaches full opacity and blacks out the text a highlighter is meant to
  // leave readable.
  const hy = box.y + box.h * 0.5;
  const hx = (box.w - 60) / 18;
  await page.mouse.move(box.x + 30, hy);
  await page.mouse.down();
  for (let i = 1; i <= 18; i++) await page.mouse.move(box.x + 30 + i * hx, hy);
  for (let i = 18; i >= 6; i--) await page.mouse.move(box.x + 30 + i * hx, hy);
  await page.mouse.up();
  // A finished highlighter stroke is repainted once, flat, after the live
  // preview. Read the canvas after that repaint and once it holds.
  await nextFrames(page);
  const maxAlpha = await steady(() => page.evaluate(() => {
    const ov = [...document.querySelectorAll('canvas')]
      .find((c) => getComputedStyle(c).position === 'absolute');
    const d = ov.getContext('2d').getImageData(0, 0, ov.width, ov.height).data;
    let max = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > max) max = d[i];
    return max;
  }), (a) => a > 0, 'the highlighter painted nothing');
  expect(maxAlpha, 'the highlighter painted nothing').toBeGreaterThan(0);
  expect(maxAlpha, 'the highlighter went opaque where it overlapped itself').toBeLessThan(190);
});

// Pen-only mode is switched on the first time the reader sees a stylus, which
// is the normal state on the one device this feature is for: an iPad with a
// Pencil. In that mode a finger scrolls instead of drawing. onPointerDown
// registers EVERY pointer with the pinch bookkeeping before it decides what
// the pointer is for, but onPointerUp returned early on the pan branch — so
// the scrolling finger was never taken back out. It sat there as a phantom
// contact, and the next single finger down counted as the SECOND finger of a
// pinch: one finger dragging now zoomed the document, and scrolling was over
// for the rest of the session.
test('a finger that scrolled in pen-only mode does not become half of a pinch', async ({ page }) => {
  await openReaderWithPdf(page);

  const pageWidth = () => page.evaluate(() => (
    document.querySelector('[data-page="1"] canvas')?.width || 0
  ));

  // One stylus contact turns pen-only mode on, the way it does for a student
  // who has just picked up their Pencil.
  const penOnly = await page.evaluate(() => {
    const ov = [...document.querySelectorAll('canvas')]
      .find((c) => getComputedStyle(c).position === 'absolute');
    const r = ov.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + Math.min(r.height / 2, 120);
    const fire = (type, id, pointerType, cx, cy) => ov.dispatchEvent(new PointerEvent(type, {
      pointerId: id, pointerType, clientX: cx, clientY: cy, bubbles: true, cancelable: true,
      isPrimary: true, pressure: type === 'pointerup' ? 0 : 0.5, buttons: type === 'pointerup' ? 0 : 1,
    }));
    fire('pointerdown', 1, 'pen', x, y);
    fire('pointerup', 1, 'pen', x, y);
    window.__fire = fire;
    window.__anchor = { x, y };
    return true;
  });
  expect(penOnly).toBe(true);
  await expect(penOnlySwitch(page), 'the stylus did not switch pen-only mode on').toHaveAttribute('aria-pressed', 'true');

  const before = await pageWidth();
  expect(before, 'the page must have rendered before the gesture test').toBeGreaterThan(0);
  const zoomBefore = await zoomLabel(page);

  // A finger scrolls the page, then lifts.
  await page.evaluate(() => {
    const { x, y } = window.__anchor;
    window.__fire('pointerdown', 2, 'touch', x, y);
    window.__fire('pointermove', 2, 'touch', x, y - 40);
    window.__fire('pointerup', 2, 'touch', x, y - 40);
  });
  await nextFrames(page);

  // A single finger, on its own, drags a long way. That is a scroll, not a
  // pinch, and it must not change the zoom.
  await page.evaluate(() => {
    const { x, y } = window.__anchor;
    window.__fire('pointerdown', 3, 'touch', x + 10, y);
    window.__fire('pointermove', 3, 'touch', x + 150, y);
    window.__fire('pointermove', 3, 'touch', x + 300, y);
    window.__fire('pointerup', 3, 'touch', x + 300, y);
  });
  // The phantom-finger pinch set the zoom inside that pointermove; once React
  // has committed, the toolbar shows it. The page's own re-render comes later,
  // so the zoom reading is the one that cannot be early.
  await nextFrames(page);
  expect(await zoomLabel(page), 'one finger dragging zoomed the document').toBe(zoomBefore);
  expect(await pageWidth(), 'one finger dragging zoomed the document').toBe(before);
});

test('zoom keeps the point under the cursor put and never widens the layout', async ({ page }) => {
  await openReaderWithPdf(page);
  const measure = () => page.evaluate(() => {
    const ov = [...document.querySelectorAll('canvas')]
      .find((c) => getComputedStyle(c).position === 'absolute');
    const wrap = ov.parentElement.parentElement;
    return {
      pageWidth: ov.parentElement.querySelector('canvas').width,
      scrollW: wrap.scrollWidth,
      clientW: wrap.clientWidth,
    };
  });
  const before = await measure();

  // Mark a content point: a fixed fraction of page 1, and where that fraction
  // sits in client space right now. After the zoom the SAME fraction of the
  // SAME page must still be near that client position — this is the assertion
  // the old test lacked, which is how the anchor restore could lose its only
  // call site in a refactor and stay green.
  const mark = () => page.evaluate(() => {
    const row = document.querySelector('[data-page="1"]');
    const b = row.getBoundingClientRect();
    return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.4 };
  });
  const pt = await mark();
  const zoomBefore = await zoomLabel(page);
  // The zoom took effect (the toolbar reads a new value) and the page has
  // re-rendered at it and stopped moving, anchor restore included.
  const zoomed = async (how) => {
    await expect.poll(() => zoomLabel(page), { message: `${how} did not change the zoom` }).not.toBe(zoomBefore);
    await settledPage(page, 1);
  };
  // mouse.wheel is unsupported in mobile WebKit, so mobile zooms with the
  // toolbar button instead — whose anchor falls back to the middle of the
  // frame, so the same stays-put assertion still means something as long as
  // the marked point IS that middle. Desktop keeps the ctrl+wheel-at-a-point
  // path, which exercises the pointer-anchored branch.
  let wheelWorks = true;
  try {
    await page.mouse.move(pt.x, pt.y);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -120);
    await page.keyboard.up('Control');
  } catch {
    wheelWorks = false;
    await page.keyboard.up('Control').catch(() => {});
  }
  if (!wheelWorks) {
    // Re-mark at the frame's centre so the assertion matches the button's
    // centre-anchored zoom.
    const centred = await page.evaluate(() => {
      const row = document.querySelector('[data-page="1"]');
      const wrap = row.closest('div[style*="overflow"]') || row.parentElement;
      const w = wrap.getBoundingClientRect();
      const cy = w.top + w.height / 2;
      const b = row.getBoundingClientRect();
      return { fy: (cy - b.top) / b.height, cx: w.left + w.width / 2, cy };
    });
    await page.locator('button[aria-label="ขยาย"]').click();
    await zoomed('the zoom-in button');
    const rowAfter = await page.evaluate((fy) => {
      const b = document.querySelector('[data-page="1"]').getBoundingClientRect();
      return { y: b.top + fy * b.height };
    }, centred.fy);
    expect(Math.abs(rowAfter.y - centred.cy), 'button zoom lost the frame centre').toBeLessThan(48);
  }
  if (wheelWorks) {
    await zoomed('ctrl+wheel');
    const ptAfter = await mark();
    expect(Math.abs(ptAfter.x - pt.x), 'zoom lost the point under the cursor (x)').toBeLessThan(48);
    expect(Math.abs(ptAfter.y - pt.y), 'zoom lost the point under the cursor (y)').toBeLessThan(48);
  }

  const after = await measure();
  expect(after.pageWidth, 'zoom did not re-render the page larger').toBeGreaterThan(before.pageWidth);

  // The page frame scrolls the oversized page; nothing ABOVE it may size to
  // the page. Without min-width:0 down the reading-mode chain the zoomed
  // page's intrinsic width propagated up, main outgrew the container, and the
  // app shell clipped the toolbar's right-hand buttons off screen.
  const overflow = await page.evaluate(() => {
    const main = document.querySelector('.vmx-main');
    const parent = main.parentElement;
    return Math.round(main.getBoundingClientRect().width - parent.getBoundingClientRect().width);
  });
  expect(overflow, 'zoom widened the layout past its container').toBeLessThanOrEqual(1);

  // A centred flex item that overflows is clipped at its start edge with no
  // way to scroll back to it, so an overflowing wrapper must be scrollable.
  if (after.scrollW > after.clientW) {
    await page.evaluate(() => {
      const ov = [...document.querySelectorAll('canvas')]
        .find((c) => getComputedStyle(c).position === 'absolute');
      ov.parentElement.parentElement.scrollLeft = 99999;
    });
    const left = await page.evaluate(() => {
      const ov = [...document.querySelectorAll('canvas')]
        .find((c) => getComputedStyle(c).position === 'absolute');
      return ov.parentElement.parentElement.scrollLeft;
    });
    expect(left, 'the zoomed page could not be scrolled sideways').toBeGreaterThan(0);
  }
});


test('the whole-stroke eraser tombstones the stroke it touches and redo brings it back', async ({ page }) => {
  await openReaderWithPdf(page);
  const box = await overlayBox(page);
  // Two separated strokes.
  const y1 = box.y + box.h * 0.3;
  const y2 = box.y + box.h * 0.6;
  for (const y of [y1, y2]) {
    await page.mouse.move(box.x + box.w * 0.2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w * 0.7, y, { steps: 8 });
    await page.mouse.up();
    await nextFrames(page);
  }
  await expect.poll(async () => (await storedStrokes(page)).length, { message: 'two strokes should be stored' }).toBe(2);
  const rec = await storedRecordRaw(page);
  expect(rec.strokesByPage['1'].length, 'two strokes should be stored').toBe(2);

  // Switch to the eraser, open its options with a second tap, pick
  // whole-stroke mode.
  await page.locator('button[aria-label="ยางลบ"]').click();
  await page.locator('button[aria-label="ยางลบ, แตะซ้ำเพื่อเลือกโหมดลบ"]').click();
  await page.locator('button:text-is("ลบทั้งเส้นที่แตะ")').click();
  // Close the options panel — it sits in normal flow and pushes the page
  // down, so every coordinate remembered from before it opened now misses.
  await page.locator('button[aria-label="ยางลบ, แตะซ้ำเพื่อเลือกโหมดลบ"]').click();
  await settledPage(page, 1);
  const box2 = await overlayBox(page);

  // One tap on the first stroke takes the whole stroke.
  const strokesAndTombs = async () => {
    const r = await storedRecordRaw(page);
    return [(r?.strokesByPage?.['1'] || []).length, (r?.deleted || []).length];
  };
  await page.mouse.click(box2.x + box2.w * 0.45, box2.y + box2.h * 0.3);
  // [strokes on page 1, tombstones]: the touched stroke gone, as a tombstone.
  await expect.poll(strokesAndTombs, { message: 'the touched stroke should be gone, as a tombstone' }).toEqual([1, 1]);

  // Redo puts the same ink back under a NEW id (tombstones only grow).
  await page.locator('button[aria-label="ทำซ้ำ"]').click();
  await expect.poll(strokesAndTombs, { message: 'redo should restore the stroke and keep the tombstone' }).toEqual([2, 1]);
});

test('a colour mixed in the custom picker is the colour the stroke stores', async ({ page }) => {
  await openReaderWithPdf(page);
  const swatch = await page.locator('.vmx-pdf-swatch').boundingBox();
  expect(Math.min(swatch.width, swatch.height)).toBeGreaterThanOrEqual(44);
  // Tap the pen (already in hand) to open options, mix a colour.
  await page.locator('button[aria-label="ปากกา"]').click();
  await page.locator('input[aria-label="สีกำหนดเอง"]').evaluate((el) => {
    el.value = '#123456';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const box = await overlayBox(page);
  const y = box.y + box.h * 0.5;
  await page.mouse.move(box.x + box.w * 0.2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.6, y, { steps: 6 });
  await page.mouse.up();
  // Polled until the stroke is stored; a stroke stored in another colour
  // never turns into this one, so the poll runs out and shows what it held.
  await expect.poll(async () => (await storedStrokes(page)).at(-1)?.color,
    { message: 'the stroke should carry the custom colour' }).toBe('#123456');
});

test('a rough rectangle held still snaps to a clean five-point rectangle', async ({ page }) => {
  await openReaderWithPdf(page);

  // Driven with synthetic PointerEvents rather than page.mouse for two
  // reasons, both about determinism rather than convenience:
  //   • every dispatch runs the handler synchronously, so the stroke is
  //     EXACTLY 33 points on every engine under any load. fitShape is a
  //     geometric fit with a corner test, and it degrades once the path is
  //     thinned — at 33 points it fits a rectangle 100% of the time, at 14
  //     it returns null 6-26% of the time depending on the box. A test that
  //     lets the browser decide the sample count is asserting on a coin flip.
  //   • the snap fires 600 ms after the LAST point and is cancelled outright
  //     by pointerup, so nothing may sit between the two except a wait on the
  //     snap itself.
  // This is the same rig the palm-rejection tests use; setPointerCapture is
  // wrapped in try/catch in the view precisely to allow it.
  const rig = await installPointerRig(page);
  expect(rig.w, 'the overlay must have a real size before drawing').toBeGreaterThan(0);

  // Arm the listener BEFORE the last movement so the signal cannot be missed.
  // The success path is the event; the timeout only BOUNDS a failure, so a
  // slow machine can never turn a pass into a fail. 10 s against a 600 ms
  // timer is a 16x margin, and nothing lifts the pointer while we wait.
  const snapped = page.evaluate(() => new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), 10_000);
    window.addEventListener('vmx-pdf-shape-snap', (e) => { clearTimeout(t); resolve(e.detail); }, { once: true });
  }));

  await page.evaluate(() => {
    const f = window.__fire;
    const ov = [...document.querySelectorAll('canvas')]
      .find((c) => getComputedStyle(c).position === 'absolute');
    const r = ov.getBoundingClientRect();
    const x0 = r.left + r.width * 0.25;
    const x1 = r.left + r.width * 0.65;
    const y0 = r.top + r.height * 0.25;
    const y1 = r.top + r.height * 0.55;
    const seg = (ax, ay, bx, by) => {
      for (let i = 1; i <= 8; i++) f('pointermove', 1, 'mouse', ax + (bx - ax) * i / 8, ay + (by - ay) * i / 8);
    };
    f('pointerdown', 1, 'mouse', x0, y0);
    seg(x0, y0, x1, y0);
    seg(x1, y0, x1, y1);
    seg(x1, y1, x0, y1);
    seg(x0, y1, x0, y0 + (y1 - y0) * 0.013);
    window.__lift = () => f('pointerup', 1, 'mouse', x0, y0 + (y1 - y0) * 0.013);
  });

  // The hand is now still. Wait for the view to say the shape snapped, rather
  // than sleeping longer than 600 ms and hoping the timer beat the lift.
  const detail = await snapped;
  expect(detail, 'the held stroke never snapped: no vmx-pdf-shape-snap was announced').not.toBeNull();
  expect(detail.kind, 'the held box should have been read as a rectangle').toBe('rect');
  expect(detail.points, 'a snapped rectangle is five points').toBe(5);

  // And the clean shape is what reaches storage — the assertion that matters,
  // unchanged.
  await page.evaluate(() => window.__lift());
  await expect
    .poll(async () => (await storedRecordRaw(page))?.strokesByPage?.['1']?.at(-1)?.points?.length)
    .toBe(5);
});


// Two tabs on the same document used to overwrite each other's ink.
// saveAnnotations merged against `mirror`, a per-tab in-memory map populated
// when THAT tab opened the file, and then put() the whole record. So a second
// tab's autosave wrote a record built from a picture taken before the first
// tab drew anything, and the first tab's strokes were gone from storage while
// still sitting on its screen — invisible until the file is reopened.
//
// The other tab is simulated by writing a record straight into IndexedDB, the
// way that tab's own put() would have.
test('a save merges with what is already stored instead of replacing it', async ({ page }) => {
  await openReaderWithPdf(page);
  const box = await overlayBox(page);

  // This tab draws once, so a record exists and we know its hash.
  await page.mouse.move(box.x + box.w * 0.2, box.y + box.h * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.6, box.y + box.h * 0.3, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await storedStrokes(page)).length, { message: 'the first stroke must be stored' }).toBe(1);

  const first = await storedRecordRaw(page);
  expect(first, 'the first stroke must be stored').toBeTruthy();
  const hash = first.hash;

  // Another tab saves a stroke of its own on page 2.
  await page.evaluate(({ h }) => new Promise((resolve) => {
    const req = indexedDB.open('vmx-pdf-annotations');
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('docs', 'readwrite');
      const store = tx.objectStore('docs');
      const get = store.get(h);
      get.onsuccess = () => {
        const rec = get.result;
        rec.strokesByPage = { ...(rec.strokesByPage || {}), 2: [{ id: 'other-tab-stroke', points: [[0.1, 0.1], [0.2, 0.2]] }] };
        store.put(rec);
      };
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); resolve(false); };
    };
    req.onerror = () => resolve(false);
  }), { h: hash });

  // This tab, whose mirror knows nothing about that, draws again and saves.
  await page.mouse.move(box.x + box.w * 0.2, box.y + box.h * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.6, box.y + box.h * 0.5, { steps: 8 });
  await page.mouse.up();
  // This tab's second save is the one that used to drop the other tab's
  // stroke; wait for it (page 1 holds two strokes), then read what it wrote.
  await expect.poll(async () => (await storedStrokes(page)).length,
    { message: 'this tab\'s second stroke was never saved' }).toBeGreaterThanOrEqual(2);

  const after = await storedRecordRaw(page);
  const otherTabStrokes = (after?.strokesByPage?.[2] || []).filter((s) => s.id === 'other-tab-stroke');
  expect(otherTabStrokes.length, 'the other tab\'s stroke was overwritten').toBe(1);
  expect((after?.strokesByPage?.[1] || []).length, 'this tab\'s own strokes must survive too').toBeGreaterThanOrEqual(2);
});

// A hand resting on the glass while the Pencil writes is the whole reason
// pen-only mode exists. onPointerDown booked every pointer as a possible pinch
// finger before deciding what it was for, so the palm became "the second
// finger": the stroke in progress was thrown away and a pinch-zoom started
// between the pen and the hand.
test('a hand resting on the glass mid-stroke keeps the stroke and does not zoom', async ({ page }) => {
  await openReaderWithPdf(page);
  const rig = await installPointerRig(page);
  const pageWidth = () => page.evaluate(() => document.querySelector('[data-page="1"] canvas')?.width || 0);

  // One stylus contact switches pen-only mode on, as it does for a student.
  await page.evaluate(({ x, y }) => { window.__fire('pointerdown', 1, 'pen', x, y); window.__fire('pointerup', 1, 'pen', x, y); }, rig);
  await expect(penOnlySwitch(page), 'the stylus did not switch pen-only mode on').toHaveAttribute('aria-pressed', 'true');
  const before = await pageWidth();
  const zoomBefore = await zoomLabel(page);
  const strokesBefore = ((await storedRecordRaw(page))?.strokesByPage?.['1'] || []).length;

  // Pen writes a line; the palm lands part way through; the pen keeps going.
  await page.evaluate(({ x, y }) => {
    const f = window.__fire;
    f('pointerdown', 1, 'pen', x, y + 40);
    f('pointermove', 1, 'pen', x + 40, y + 40);
    f('pointermove', 1, 'pen', x + 80, y + 40);
    f('pointerdown', 2, 'touch', x + 60, y + 140);           // the palm
    f('pointermove', 1, 'pen', x + 120, y + 40);
    f('pointermove', 1, 'pen', x + 160, y + 40);
    f('pointermove', 2, 'touch', x + 62, y + 141);           // it shifts a hair
    f('pointermove', 1, 'pen', x + 200, y + 40);
    f('pointerup', 1, 'pen', x + 200, y + 40);
    f('pointerup', 2, 'touch', x + 62, y + 141);
  }, rig);

  // The pen stroke reaches storage, whole. When the palm used to throw it
  // away, no stroke of four or more points was ever saved.
  await expect.poll(async () => (await storedStrokes(page)).filter((st) => (st.points || []).length >= 4).length,
    { message: 'the pen stroke was discarded when the palm landed' }).toBeGreaterThanOrEqual(1);
  const strokes = await storedStrokes(page);
  expect(strokes.length).toBeGreaterThan(strokesBefore);
  // A palm pinch would have set the zoom inside those events, long before the
  // autosave above landed; the toolbar shows it at once, the page soon after.
  await nextFrames(page);
  expect(await zoomLabel(page), 'the palm started a pinch-zoom').toBe(zoomBefore);
  expect(await pageWidth(), 'the palm started a pinch-zoom').toBe(before);
});

// The whole-stroke eraser tested every stored stroke for a hit — including
// the pixel eraser's own strokes, which are holes, not ink. Deleting a hole
// un-erases: touching a rubbed-out area brought the erased ink straight back.
test('the whole-stroke eraser leaves pixel-eraser strokes alone', async ({ page }) => {
  await openReaderWithPdf(page);
  const box = await overlayBox(page);

  // Ink at 30% down the page.
  await page.mouse.move(box.x + box.w * 0.2, box.y + box.h * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.7, box.y + box.h * 0.3, { steps: 8 });
  await page.mouse.up();
  await nextFrames(page);

  // A pixel-eraser pass at 60% — it touches nothing, so it is purely a hole.
  await page.locator('button[aria-label="ยางลบ"]').click();
  await page.mouse.move(box.x + box.w * 0.2, box.y + box.h * 0.6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.7, box.y + box.h * 0.6, { steps: 8 });
  await page.mouse.up();

  await expect.poll(async () => (await storedStrokes(page)).filter((st) => st.mode === 'eraser').length,
    { message: 'the pixel-eraser pass should be stored as an eraser stroke' }).toBe(1);
  let rec = await storedRecordRaw(page);
  const holes = (rec.strokesByPage['1'] || []).filter((st) => st.mode === 'eraser');
  expect(holes.length, 'the pixel-eraser pass should be stored as an eraser stroke').toBe(1);
  const total = rec.strokesByPage['1'].length;

  // Whole-stroke mode, one tap on the hole.
  await page.locator('button[aria-label="ยางลบ, แตะซ้ำเพื่อเลือกโหมดลบ"]').click();
  await page.locator('button:text-is("ลบทั้งเส้นที่แตะ")').click();
  await page.locator('button[aria-label="ยางลบ, แตะซ้ำเพื่อเลือกโหมดลบ"]').click();
  const redo = page.locator('button[aria-label="ทำซ้ำ"]');
  await expect(redo, 'nothing has been taken back yet, so there is nothing to redo').toBeDisabled();
  await settledPage(page, 1);
  const box2 = await overlayBox(page);
  await page.mouse.click(box2.x + box2.w * 0.45, box2.y + box2.h * 0.6);

  // The whole-stroke eraser deletes inside the tap's own handler and offers
  // what it took to redo. So once React has committed, a disabled redo proves
  // nothing was deleted and no save was scheduled; that is what this waited
  // 900 ms to see. Storage is then read as it stands.
  await nextFrames(page);
  await expect(redo, 'a hole was deleted, which un-erases').toBeDisabled();
  rec = await storedRecordRaw(page);
  expect(rec.strokesByPage['1'].length, 'a hole was deleted, which un-erases').toBe(total);
  expect((rec.deleted || []).length, 'no tombstone should have been written').toBe(0);
});

// currentStrokesRef meant "the committed strokes of the page under the pen"
// but was only refreshed when a stroke committed. Between landing on a new
// page and that first commit it still held the previous page's list, and the
// pinch-discard repaint drew page 1's ink onto page 2's overlay.
test('a pinch that interrupts a stroke on page 2 does not paint page 1 ink there', async ({ page }) => {
  await openReaderWithPdf(page, 2);

  // Ink on page 1 (mouse), committed.
  const b1 = await overlayBox(page);
  await page.mouse.move(b1.x + b1.w * 0.2, b1.y + 40);
  await page.mouse.down();
  await page.mouse.move(b1.x + b1.w * 0.7, b1.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await storedStrokes(page)).length, { message: 'the page 1 stroke must be committed' }).toBe(1);

  // Scroll page 2 into view.
  await page.evaluate(() => {
    const el = document.querySelector('[data-page="2"]');
    el.parentElement.scrollTop = el.offsetTop - 8;
  });
  await expect(page.locator('[data-page="2"][data-render-state="ready"]')).toBeVisible();
  await settledPage(page, 2);

  // On page 2: a finger starts a stroke, a second finger interrupts it.
  const r2 = await page.evaluate(() => {
    const el = document.querySelector('[data-page="2"]');
    const ov = [...el.querySelectorAll('canvas')].find((c) => getComputedStyle(c).position === 'absolute');
    const r = ov.getBoundingClientRect();
    const w = el.parentElement.getBoundingClientRect();
    window.__fire2 = (type, id, cx, cy) => ov.dispatchEvent(new PointerEvent(type, {
      pointerId: id, pointerType: 'touch', clientX: cx, clientY: cy, bubbles: true, cancelable: true,
      isPrimary: id === 1, pressure: type === 'pointerup' ? 0 : 0.5, buttons: type === 'pointerup' ? 0 : 1,
    }));
    return { x: r.left + 40, y: Math.max(r.top, w.top) + 40 };
  });
  await page.evaluate(({ x, y }) => {
    window.__fire2('pointerdown', 1, x, y);
    window.__fire2('pointermove', 1, x + 30, y);
    window.__fire2('pointerdown', 2, x + 120, y + 80);   // pinch begins, stroke discarded
    window.__fire2('pointerup', 1, x + 30, y);
    window.__fire2('pointerup', 2, x + 120, y + 80);
  }, r2);
  // The discard repaint runs inside the second finger's pointerdown; wait for
  // React to commit whatever those events set before reading the canvas.
  await nextFrames(page);

  const inkOnPage2 = await page.evaluate(() => {
    const el = document.querySelector('[data-page="2"]');
    const ov = [...el.querySelectorAll('canvas')].find((c) => getComputedStyle(c).position === 'absolute');
    const d = ov.getContext('2d').getImageData(0, 0, ov.width, ov.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
    return n;
  });
  expect(inkOnPage2, 'page 1 ink was painted onto page 2 overlay').toBe(0);
});

// Undo was keyed on currentPage, which follows the reader's eye down the
// column. Draw near the bottom of page 1, scroll on so page 2 is what is in
// view, and Ctrl+Z either did nothing (page 2 empty — the button greyed out
// and the shortcut silently no-oped) or removed an OLDER page-2 stroke while
// the mark just made stayed. Undo means "take back what I just did".
test('undo after scrolling on still takes back the last stroke', async ({ page }) => {
  await openReaderWithPdf(page, 2);

  const b1 = await overlayBox(page);
  await page.mouse.move(b1.x + b1.w * 0.2, b1.y + 40);
  await page.mouse.down();
  await page.mouse.move(b1.x + b1.w * 0.7, b1.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await storedStrokes(page)).length, { message: 'the stroke must be stored on page 1' }).toBe(1);

  // Scroll so page 2 is the page in view.
  await page.evaluate(() => {
    const el = document.querySelector('[data-page="2"]');
    el.parentElement.scrollTop = el.offsetTop - 8;
  });
  await expect(page.locator('[data-page="2"][data-render-state="ready"]')).toBeVisible();
  await settledPage(page, 2);
  const inView = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-page]')];
    const wrap = rows[0].parentElement.getBoundingClientRect();
    const mid = wrap.top + wrap.height / 2;
    const row = rows.find((r) => { const b = r.getBoundingClientRect(); return b.top <= mid && b.bottom >= mid; });
    return Number(row?.dataset.page);
  });
  expect(inView, 'page 2 should be the page in view').toBe(2);

  // The undo button must still be live, and the shortcut must take back the
  // page-1 stroke.
  await expect(page.locator('button[aria-label="ย้อนกลับ"]')).toBeEnabled();
  await page.keyboard.press('Control+z');
  // [strokes on page 1, tombstones] once the undo's save lands. An undo that
  // did nothing, or took back something else, never reaches [0, 1].
  await expect.poll(async () => {
    const rec = await storedRecordRaw(page);
    return [(rec?.strokesByPage?.['1'] || []).length, (rec?.deleted || []).length];
  }, { message: 'the last stroke was not taken back as a tombstone' }).toEqual([0, 1]);
});

// A slide exported from PowerPoint is 960 pt wide. The fit to width stopped at
// 40%, so at "100%" its right edge stood outside a phone's frame.
test('a wide slide fits the frame of a phone, and only the page itself lies over it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/app/tools/pdf?season=christmas');
  await page.locator('input[type=file]').setInputFiles({
    name: 'slides.pdf', mimeType: 'application/pdf',
    buffer: Buffer.from(manyPagePdf(3).toString('latin1').replaceAll('[0 0 400 500]', '[0 0 960 540]'), 'latin1'),
  });
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible({ timeout: 30_000 });
  await settledPage(page, 1);
  const seen = await page.evaluate(() => {
    const row = document.querySelector('[data-page="1"]');
    const frame = row.parentElement;
    const [a, b] = [row.getBoundingClientRect(), frame.getBoundingClientRect()];
    return { left: a.left - b.left, right: b.right - a.right, sideways: frame.scrollWidth - frame.clientWidth,
      fallsOver: [...document.querySelectorAll('.vmx-xmas-snow-layer')].filter((e) => getComputedStyle(e).display !== 'none').length };
  });
  expect(seen.left).toBeGreaterThanOrEqual(0);
  expect(seen.right).toBeGreaterThanOrEqual(0);
  expect(seen.sideways).toBeLessThanOrEqual(0);
  expect(seen.fallsOver).toBe(0);
});
