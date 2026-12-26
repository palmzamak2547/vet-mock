/**
 * Puts documents on the shelf of a build without a database: they become the
 * catalogue copy the device keeps, as on a phone that has opened the library
 * before. The copy is written by an init script in the page's own document,
 * and every caches.open waits for that write: Playwright's WebKit keeps Cache
 * Storage only for the document that wrote it, so a copy written on an
 * earlier page never reached the next one there and the deck was "not found".
 * @param {import('@playwright/test').Page} page
 * @param {object[]} docs catalogue rows
 */
export async function seedShelf(page, docs) {
  await page.addInitScript((rows) => {
    if (typeof caches === 'undefined') return;
    const proto = Object.getPrototypeOf(caches);
    const open = proto.open;
    const ready = open.call(caches, 'vmx-library-catalog-v1')
      .then((cache) => cache.put('/__vmx/library-catalog.json', new Response(JSON.stringify({ at: Date.now(), docs: rows }),
        { headers: { 'content-type': 'application/json' } })))
      .catch(() => {});
    proto.open = function openAfterSeed(name) { return ready.then(() => open.call(this, name)); };
  }, docs);
}
