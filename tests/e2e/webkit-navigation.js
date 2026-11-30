// What the CI image's WebKit needs around a navigation; fixtures.js says where and why.
// 1. A goto, reload, step back or step forward first waits, up to `wait` ms, until no request to the
//    page's own origin is in flight. Leaving while a screen's chunks were still loading broke the next
//    page: after a 2 s stall every request of the new document failed with "WebKit encountered an
//    internal error", entry module included, and the page stayed blank.
// 2. A goto or reload that fails with that error is tried once more, and note() keeps the sighting with
//    what was still loading, any origin, as the page left: the wait makes the error rare, not gone. Any
//    other failure, and a second internal error, stand. A step back or forward is never tried twice: if
//    it was taken before the error, a second try would take another one.
export function guardWebKitNavigation(page, note, wait = 5000) {
  const { quiet, loading } = loadsDone(page, wait);
  for (const name of ['goto', 'reload']) {
    const real = page[name].bind(page);
    page[name] = async (...args) => {
      await quiet();
      const left = loading();
      try {
        return await real(...args);
      } catch (error) {
        if (!/WebKit encountered an internal error/.test(String(error))) throw error;
        note(`${name}: ${String(error).split('\n')[0].slice(0, 160)}; still loading as it left: ${left || 'nothing'}`);
        await quiet();
        return real(...args);
      }
    };
  }
  for (const name of ['goBack', 'goForward']) {
    const real = page[name].bind(page);
    page[name] = async (...args) => {
      await quiet();
      return real(...args);
    };
  }
  return page;
}

function loadsDone(page, wait) {
  const inFlight = new Set();
  page.on('request', (request) => inFlight.add(request));
  page.on('requestfinished', (request) => inFlight.delete(request));
  page.on('requestfailed', (request) => inFlight.delete(request));
  // What was still in flight, any origin, for a sighting's note: the wait covers the page's own requests only.
  const loading = () => [...inFlight].slice(0, 5).map((request) => request.url().split('?')[0].slice(0, 100)).join(', ');
  const quiet = async () => {
    const at = page.url();
    if (!/^https?:/.test(at)) return;
    const own = `${new URL(at).origin}/`;
    const until = Date.now() + wait;
    while ([...inFlight].some((request) => request.url().startsWith(own)) && Date.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  };
  return { quiet, loading };
}
