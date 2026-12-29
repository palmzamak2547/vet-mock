// The network of a page under test: what `answer` answers, the page's own origin and the two font hosts, and nothing else.
export const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

// A web font is part of how a screen looks, so the two font hosts are let through; every other host is cut.
export const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
export async function cutOff(context, origin, answer = () => false) {
  await context.routeWebSocket(/^wss?:/, (ws) => ws.close());
  await context.route('**/*', async (route) => {
    let url;
    try { url = new URL(route.request().url()); } catch { return route.abort(); }
    try {
      if (await answer(route, url)) return undefined;
      return url.origin === origin || FONT_HOSTS.includes(url.hostname) ? await route.continue() : await route.abort();
    } catch { return undefined; } // the page went away while this request waited
  });
}
