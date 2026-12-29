import { test, expect, PINNED_NOW } from './fixtures.js';
import { connectedOnly } from './lib/connected.js';
import { ROUTES } from './lib/routes.js';
import { VISITS } from './lib/sites.js';
import { UID } from './lib/student.js';

// A page brings its own stylesheet, and the sheet stays when the student goes on to the next page. A class with one name
// in two sheets then changes a page it was never written for: until 5.392.0 the logo in the bar turned into a red plate
// after the library, and the rows of the ranking lost half their width after the recap. So each page is read twice, as it
// opens and with every other stylesheet of the site beside it, and nothing on it may change.
connectedOnly();

const board = [94, 90, 88, 72, 63].map((pct, i) => ({
  id: `r${i}`, user_id: i === 3 ? UID : `55555555-5555-4555-8555-00000000000${i}`, mode: 'exam', subject: 'epidemiology', total: 50, correct: pct / 2, pct, year: 5,
  created_at: '2026-09-20T08:00:00Z', username: `student_${i}`, avatar_emoji: '🐶', profiles: { username: `student_${i}`, avatar_emoji: '🐶' },
}));

/** Every stylesheet the site can ask for: named in its scripts, which name each other. */
async function stylesheets(baseURL) {
  const seen = new Set(); const sheets = new Set();
  let next = [...(await (await fetch(baseURL)).text()).matchAll(/assets\/[\w.-]+\.(?:js|css)/g)].map((m) => m[0]);
  while (next.length) {
    const read = [...new Set(next)].filter((f) => !seen.has(f)); next = [];
    read.forEach((f) => { seen.add(f); if (f.endsWith('.css')) sheets.add(`/${f}`); });
    for (const js of await Promise.all(read.filter((f) => f.endsWith('.js')).map(async (f) => (await fetch(new URL(`/${f}`, baseURL))).text()))) {
      next.push(...[...js.matchAll(/assets\/[\w.-]+\.(?:js|css)/g)].map((m) => m[0]), ...[...js.matchAll(/["'`]\.\/([\w.-]+\.js)["'`]/g)].map((m) => `assets/${m[1]}`));
    }
  }
  return [...sheets];
}

/** In the page: which elements look different while the sheets are there, and the same again once they are gone. */
async function changed(sheets) {
  const still = document.createElement('style');
  still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
  document.head.append(still);
  const here = new Set([...document.styleSheets].map((s) => s.href && new URL(s.href).pathname));
  const all = [...document.querySelectorAll('body *')].filter((el) => !/^(SCRIPT|STYLE|LINK|OPTION)$/.test(el.tagName) && el.checkVisibility());
  const PROPS = ['color', 'backgroundColor', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'display', 'position', 'margin', 'padding', 'border', 'borderRadius', 'gap', 'gridTemplateColumns', 'width', 'opacity', 'clipPath', 'boxShadow'];
  const read = () => all.map((el) => { const s = getComputedStyle(el); return PROPS.map((p) => s[p]).join('|').replace(/\d+\.\d+/g, (n) => (+n).toFixed(1)); });
  const wear = async (list) => {
    const links = list.map((href) => Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
    await Promise.all(links.map((l) => new Promise((done, fail) => { l.onload = done; l.onerror = () => fail(new Error(`no ${l.href}`));
      // The site's own sheet comes first everywhere; only the Atlas, opened by its link, starts without it.
      if (/\/main-/.test(l.href)) document.head.prepend(l); else document.head.append(l);
    })));
    const now = read(); links.forEach((l) => l.remove());
    return now;
  };
  const compare = async (list) => {
    const before = read(); const during = await wear(list); const after = read();
    return all.filter((_, i) => before[i] === after[i] && during[i] !== before[i]);
  };
  const others = sheets.filter((s) => !here.has(s));
  if (!(await compare(others)).length) return { read: all.length, others: others.length, found: [] };
  const found = [];
  for (const sheet of others) {
    const hit = await compare([sheet]);
    if (hit.length) found.push(`${sheet.split('/').pop()} changes ${[...new Set(hit.map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') || ''}`))].slice(0, 4).join(', ')}`);
  }
  return { read: all.length, others: others.length, found };
}

test('no page changes when the stylesheets of the other pages are beside its own', async ({ context, baseURL }) => {
  test.setTimeout(150_000);
  const sheets = await stylesheets(baseURL);
  expect(sheets.length).toBeGreaterThan(40);
  const visit = VISITS.vetmock;
  await visit.open(context, { origin: new URL(baseURL).origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW) });
  await context.route('**/rest/v1/rpc/get_leaderboard_by_source', (route) => route.fulfill({ json: board, headers: { 'access-control-allow-origin': '*' } }));
  const left = [...ROUTES]; const wrong = {};
  await Promise.all([0, 1, 2, 3].map(async () => {
    const page = await context.newPage();
    while (left.length) {
      const [view, path] = left.shift();
      await page.goto(path);
      await expect.poll(() => visit.ready(page), { message: `${view} opens`, timeout: 20_000 }).toBe(true);
      if (view === 'leaderboard-global') await expect(page.getByText('student_4')).toBeVisible();
      // A font that comes in the middle moves the words, and a page that moves by itself is left out of the comparison:
      // that hid a rule for the Atlas in the site's own sheet from 5.392.0 to 5.401.0, run after run but one.
      await page.evaluate(() => document.fonts.ready);
      const { read, found } = await page.evaluate(changed, sheets);
      expect(read, `${view} has something on it`).toBeGreaterThan(20);
      if (found.length) wrong[view] = found;
    }
    await page.close();
  }));
  expect(wrong).toEqual({});
});
