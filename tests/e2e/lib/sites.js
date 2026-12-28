// How each site's screens are opened with a student in them, for scripts/screens.mjs. One entry a site
// of scripts/lib/screens.mjs: `open` seeds a browser context (nothing real is called: every database and
// API request is answered here), `ready` says when a screen has drawn itself, and `make`, where a site
// has one, does in the site's own pages what a student does once (a set answered, a project opened) and
// returns the addresses that did not exist before it.
import { fileURLToPath } from 'node:url';
import { busyRow, network, seedPersona, stubSideEffects, SESSION, TOKEN_KEY } from './student.js';
import { coursesOf, readScreen, studiedQuestions } from './routes.js';
import { AI } from './ai-site.js';
import { cutOff, FONT_HOSTS, json } from './cut-off.js';
import { LOOKS } from '../../../scripts/lib/screens.mjs';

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

export const VISITS = {
  vetmock: {
    // `account`: the row to answer with, for a student with more behind them (scripts/landing-pictures.mjs).
    // `state: 'loading'` holds the account, the questions and the pictures until `(await open(…)).arrive()`.
    async open(context, { origin, as, look, now, state = 'settled', account = null }) {
      const studied = await studiedQuestions(), courses = await coursesOf(5);
      const net = { state, holding: state === 'loading', entry: new Set(), account: as === 'visitor' ? null : account || busyRow(studied, now, courses), papers: true, courses };
      await context.addInitScript(stubSideEffects);
      await context.addInitScript(seedPersona, { persona: as === 'visitor' ? 'visitor' : 'student', key: TOKEN_KEY, session: SESSION, now });
      await context.addInitScript(seedLook, LOOKS[look] || {});
      await network(context, origin, net);
      for (const host of FONT_HOSTS) await context.route(`https://${host}/**`, (route) => route.continue().catch(() => {}));
      return { arrive: () => { net.holding = false; net.state = 'settled'; net.release(); } };
    },
    async ready(page) {
      const s = await page.evaluate(readScreen).catch(() => ({ loading: true }));
      return !s.loading && Boolean(s.view || s.landing || s.errorCard || s.article);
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

  ai: AI,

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
