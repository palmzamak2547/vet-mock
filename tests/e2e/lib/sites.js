// How each site's screens are opened with a student in them, for scripts/screens.mjs. One entry a site
// of scripts/lib/screens.mjs: `open` seeds a browser context (nothing real is called: every database and
// API request is answered here), `ready` says when a screen has drawn itself, and `make`, where a site
// has one, does in the site's own pages what a student does once (a set answered, a project opened) and
// returns the addresses that did not exist before it.
import { fileURLToPath } from 'node:url';
import { accountRow, network, seedPersona, stubSideEffects, HOST, SESSION, TOKEN_KEY, UID } from './student.js';
import { readScreen, studiedQuestions } from './routes.js';
import { LOOKS } from '../../../scripts/lib/screens.mjs';

const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

// A web font is part of how a screen looks, so the two font hosts are let through; every other host is cut.
export const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
async function cutOff(context, origin, answer = () => false) {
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

// Runs in the page: the main app's look, as the student's saved choices would set it.
function seedLook({ design, palette, season, text, lang }) {
  try {
    if (window !== window.top) return;
    if (design) localStorage.setItem('vmx-design', design);
    if (palette) localStorage.setItem('vmx-palette', JSON.stringify(palette));
    if (lang) localStorage.setItem('vmx-lang', JSON.stringify(lang));
    localStorage.setItem('vmx-season-pref', JSON.stringify(season || 'off'));
    // A phone enlarges every line, also one sized in px; a computer's setting is the root's font size.
    const phone = CSS.supports('text-size-adjust', '100%') && matchMedia('(pointer: coarse)').matches;
    if (text) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.setProperty(phone ? 'text-size-adjust' : 'font-size', `${text}%`, 'important'); });
  } catch { /* storage refused */ }
}

const ANSWER = `**Rabies** ในสุนัขมีระยะฟักตัวแปรผันมาก ขึ้นกับตำแหน่งแผลและปริมาณเชื้อ [1]

## ระยะของโรค
- **Prodromal** ราว 2 ถึง 3 วัน พฤติกรรมเปลี่ยน [1]
- **Paralytic** อัมพาต กลืนลำบาก น้ำลายไหล [1, 2]

| ระยะ | อาการเด่น | ระยะเวลาโดยประมาณ |
| --- | --- | --- |
| Prodromal | พฤติกรรมเปลี่ยน ซ่อนตัว | 2 ถึง 3 วัน |
| Paralytic | กรามห้อย กลืนลำบาก | 2 ถึง 4 วัน |`;
const SOURCES = [
  { n: 1, kind: 'wiki', title: 'Rabies ในสุนัข', subtitle: 'COM5', subject: 'com5', url: 'https://vetmock.com/wiki/com5/rabies', snippet: 'ระยะฟักตัวขึ้นกับตำแหน่งที่ถูกกัดและปริมาณเชื้อ' },
  { n: 2, kind: 'note', title: 'Rabies: clinical signs', subtitle: 'โน้ต COM5', subject: 'com5', url: 'https://vetmock.com/', snippet: 'furious form และ paralytic form' },
  // a member's answer carries the slide it names (docs/PAGE-LAYERS.md)
  { n: 3, kind: 'library', title: 'Rabies and the dog', subtitle: 'สไลด์ COM5, หน้า 12', subject: 'com5', url: 'https://vetmock.com/app/tools/pdf?doc=modeled&page=12', snippet: 'incubation period 2 to 8 weeks', picture: 'https://slides.vetmock.com/e/00000000000000000000000000000000/aaaaaaaa00000001/t012.webp' },
];
const FILES = { type: 'files', related: true, items: [{ slug: 'modeled', title: 'Rabies and the dog', description: '', format: 'PDF', kind: 'slide', kindLabel: 'สไลด์', subject: 'com5', subjectName: 'COM V', lecturer: '', year: 5, pages: 34, bytes: 4_000_000,
  page: 12, snippet: 'incubation period 2 to 8 weeks', open: SOURCES[2].url, file: SOURCES[2].url, download: SOURCES[2].url, picture: SOURCES[2].picture }] };
const SLIDE = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#fff"/><rect x="24" y="22" width="190" height="18" fill="#2b2419"/><rect x="24" y="62" width="272" height="8" fill="#b9b1a0"/><rect x="24" y="82" width="250" height="8" fill="#b9b1a0"/><rect x="24" y="108" width="120" height="50" fill="#7ba87b"/></svg>';
const QUIZ = { type: 'quiz', title: 'COM5', questions: [
  { id: 'modeled-1', stem: 'เชื้อใดเป็นสาเหตุของโรคพิษสุนัขบ้า', options: ['Lyssavirus', 'Parvovirus', 'Morbillivirus', 'Coronavirus'], answer: 0, explain: 'Rabies virus อยู่ในสกุล Lyssavirus', subject: 'com5', url: 'https://vetmock.com/' },
] };
const stream = (events) => events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('');

export const VISITS = {
  vetmock: {
    // `account`: the row to answer with, for a student with more behind them (scripts/landing-pictures.mjs).
    // `state: 'loading'` holds the account, the questions and the pictures until `(await open(…)).arrive()`.
    async open(context, { origin, as, look, now, state = 'settled', account = null }) {
      const studied = await studiedQuestions();
      const net = { state, holding: state === 'loading', entry: new Set(), account: as === 'visitor' ? null : account || accountRow(studied, now) };
      await context.addInitScript(stubSideEffects);
      await context.addInitScript(seedPersona, { persona: as === 'visitor' ? 'visitor' : 'student', key: TOKEN_KEY, session: SESSION, now });
      await context.addInitScript(seedLook, LOOKS[look] || {});
      await network(context, origin, net);
      for (const host of FONT_HOSTS) await context.route(`https://${host}/**`, (route) => route.continue().catch(() => {}));
      return { arrive: () => { net.holding = false; net.state = 'settled'; net.release(); } };
    },
    async ready(page) {
      const s = await page.evaluate(readScreen).catch(() => ({ loading: true }));
      return !s.loading && Boolean(s.view || s.landing || s.errorCard);
    },
  },

  // The build with the site's own in-memory community (vca/src/online/demo.js): see BUILDS in scripts/screens.mjs.
  vca: {
    open: (context, { origin }) => cutOff(context, origin, async (route, url) => {
      if (url.origin !== origin || !url.pathname.startsWith('/api/')) return false;
      await json(route, { error: 'unavailable_in_test' }, 503);
      return true;
    }),
    async ready(page) {
      return page.evaluate(() => { const m = document.querySelector('main'); return Boolean(m && m.innerText.trim() && !m.querySelector('[aria-busy="true"]')); }).catch(() => false);
    },
    async make(page, base) {
      const begin = async (query) => {
        await page.goto(`${base}/practice?${query}`);
        await page.locator('.builder-sum button.btn-ink:not([disabled])').click();
        await page.locator('.run-card [role="radio"]').first().waitFor();
      };
      await begin('d=swine&n=10');
      for (let i = 0; i < 10; i += 1) {
        await page.locator('.run-count b').filter({ hasText: new RegExp(`^${i + 1}$`) }).waitFor();
        await page.locator('.run-card [role="radio"]').nth(i % 2).click();
        await page.locator('.run-actions button.btn-ink').click();
      }
      await page.waitForURL(/\/result\//);
      const result = new URL(page.url()).pathname;
      await page.goto(`${base}/community`);
      const post = await page.locator('a[href^="/community/p/"]').first().getAttribute('href');
      await page.goto(`${base}/bank`);
      const question = await page.locator('a.bk-no').first().getAttribute('href');
      await begin('d=avian&n=10'); // left running, so /session has a set in it
      return { result, post, question };
    },
  },

  ai: {
    async open(context, { origin, as, now }) {
      const said = { mode: 'ask' };
      if (as !== 'visitor') await context.addInitScript(([key, session]) => { try { localStorage.setItem(key, JSON.stringify(session)); } catch { /* storage refused */ } }, ['vmx-ai-auth', SESSION]);
      await cutOff(context, origin, async (route, url) => {
        if (url.hostname === HOST) {
          if (url.pathname === '/rest/v1/rpc/chula_access_state') await json(route, { enforce: true, signed_in: as !== 'visitor', member: as !== 'visitor', uid: as === 'visitor' ? null : UID });
          else if (url.pathname.startsWith('/auth/v1/user')) await json(route, SESSION.user);
          else await json(route, url.pathname.startsWith('/auth/v1/') ? SESSION : []);
          return true;
        }
        if (url.hostname === 'slides.vetmock.com') { await route.fulfill({ contentType: 'image/svg+xml', body: SLIDE }); return true; }
        if (!url.pathname.startsWith('/api/')) return false;
        if (route.request().method() !== 'POST') await json(route, { ok: true });
        else if (said.mode === 'fail') await json(route, { error: 'unavailable_in_test', message: 'ระบบตอบไม่ได้ในตอนนี้ ลองอีกครั้ง' }, 503);
        else {
          const quiz = said.mode === 'quiz';
          await route.fulfill({ contentType: 'text/event-stream; charset=utf-8', body: stream([
            ['status', { phase: 'search', label: 'ค้นในคลัง VetMock' }],
            ['sources', { covered: true, items: quiz ? [] : SOURCES }],
            ['delta', { text: quiz ? 'โจทย์ฝึกจากคลัง 1 ข้อ ลองทำดู' : ANSWER }],
            ['cards', { items: [quiz ? QUIZ : FILES] }],
            ['check', { ungrounded: [], invalidCitations: [] }], ['done', { ms: 900, model: 'primary' }],
          ]) });
        }
        return true;
      });
      void now;
      return said;
    },
    async ready(page) { return page.evaluate(() => Boolean(document.querySelector('#root')?.innerText.trim())).catch(() => false); },
    async act(page, what, said) {
      said.mode = what;
      const box = page.locator('textarea').first();
      await box.fill('ระยะฟักตัวของโรคพิษสุนัขบ้าในสุนัขนานแค่ไหน แล้วดูอาการอย่างไร');
      await page.locator('button.send').first().click();
      await page.locator({ ask: 'table', quiz: 'text=Lyssavirus', fail: 'text=ระบบตอบไม่ได้ในตอนนี้' }[what]).first().waitFor({ timeout: 15_000 });
    },
  },

  research: {
    async open(context, { origin, as }) {
      const seen = as !== 'visitor';
      await context.addInitScript((yes) => {
        try { if (yes) localStorage.setItem('vmx-research-prefs-v1', JSON.stringify({ entranceSeen: true, introSeen: true, lang: 'th' })); } catch { /* storage refused */ }
      }, seen);
      await cutOff(context, origin);
    },
    async ready(page) {
      return page.evaluate(() => {
        const m = document.querySelector('main');
        // The first visit's film plays over the page for two seconds, then leaves it.
        return Boolean(m && m.innerText.trim() && !m.querySelector('[aria-busy="true"]') && !document.querySelector('.rs-entrance, .rs-entrance-hold'));
      }).catch(() => false);
    },
    async make(page, base) {
      await page.goto(`${base}/app`);
      await page.locator('input[type="file"]').first().setInputFiles(fileURLToPath(new URL('../../../research/tests/fixtures/serosurvey/serosurvey-2569.csv', import.meta.url)));
      await page.waitForURL(/\/app\/p\/[0-9a-f-]{36}\/import$/);
      const project = /\/app\/p\/([0-9a-f-]{36})/.exec(page.url())[1];
      await page.locator('.rs-conv--ask, .rs-confirmbox .rs-btn--primary:not([disabled])').first().waitFor();
      for (let i = 0; i < 8 && await page.locator('.rs-conv--ask:not(.rs-conv--answered)').count(); i += 1) {
        await page.locator('.rs-conv--ask:not(.rs-conv--answered)').first().getByRole('radio').first().click();
      }
      await page.locator('.rs-confirmbox .rs-btn--primary:not([disabled])').click();
      await page.waitForURL(/\/codebook$/);
      return { project };
    },
  },
};
