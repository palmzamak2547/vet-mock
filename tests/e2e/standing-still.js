// A dialog that closes takes its entry back off the history (src/lib/case-entry.js): a step back that lands some
// 10 ms later. A test that asks for the next address in that moment has its own goto called off by the browser
// (net::ERR_ABORTED in share-cards.spec.js, CI, 26 Dec 2026). No hand types an address that fast, so a goto and a
// reload first let the page stand still. What the app itself does in that moment, a tap that closes a box and leaves
// for another site, is tested in back-closes.spec.js.
export function guardStandingStill(page) {
  for (const name of ['goto', 'reload']) {
    const go = page[name].bind(page);
    page[name] = async (...args) => {
      await page.waitForFunction(() => !window.history.state?.vmxCaseSheet
        || [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].some((box) => box.getClientRects().length), null, { timeout: 1_000 })
        .catch(() => {}); // a page on its way out, or one whose sheet has no box: go as before
      return go(...args);
    };
  }
}
