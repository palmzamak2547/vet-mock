// A goto or a reload waits for the page's own files, and only `patience` ms longer for another site's.
//
// Playwright waits for the load event, which waits for every file the page asked for, the stylesheet from
// Google Fonts too. On 24 Dec 2026 that server kept two tests on one runner waiting for 30 s (CI run
// 51571919439, scope-sheet.spec.js): the pages were whole, as the snapshot in the log shows, and both tests
// failed. A student loses nothing then, since the stylesheet does not hold back the page (index.html).
//
// So: until the page's own requests are done nothing changes, however long they take. After that a request to
// another host may hold the load event back for `patience` ms; then the test goes on, and note() keeps which
// host it was. A goto that asks for another state (waitUntil) is left as it is.
export function guardOutsideHosts(page, note, patience = 4000) {
  const inFlight = new Set();
  page.on('request', (request) => inFlight.add(request));
  page.on('requestfinished', (request) => inFlight.delete(request));
  page.on('requestfailed', (request) => inFlight.delete(request));
  const waiting = () => {
    const own = /^https?:/.test(page.url()) ? `${new URL(page.url()).origin}/` : null;
    const urls = [...inFlight].map((request) => request.url()).filter((url) => /^https?:/.test(url));
    return { own: urls.some((url) => own && url.startsWith(own)), outside: urls.filter((url) => !own || !url.startsWith(own)) };
  };

  for (const [name, at] of [['goto', 1], ['reload', 0]]) {
    const real = page[name].bind(page);
    page[name] = async (...args) => {
      const options = args[at] || {};
      if (options.waitUntil && options.waitUntil !== 'load') return real(...args);
      const answer = await real(...args.slice(0, at), { ...options, waitUntil: 'domcontentloaded' });
      let loaded = false;
      const load = page.waitForLoadState('load', { timeout: options.timeout }).then(() => { loaded = true; });
      load.catch(() => {}); // when the test has gone on without it
      let since = null;
      while (!loaded) {
        const { own, outside } = waiting();
        if (own || !outside.length) since = null;
        else if (since === null) since = Date.now();
        else if (Date.now() - since >= patience) {
          note(`${name}: went on without ${[...new Set(outside.map((url) => new URL(url).host))].join(', ')}`);
          break;
        }
        // A load that fails (the page closed, the test's own timeout) throws here.
        await Promise.race([load, new Promise((resolve) => { setTimeout(resolve, 50); })]);
      }
      return answer;
    };
  }
  return page;
}
