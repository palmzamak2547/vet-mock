// The routes a student can open, and the way a visit to one is seeded and read. Shared by the route
// sweep (tests/e2e/route-sweep.spec.js) and the defect sweep (tests/e2e/defect-sweep.spec.js), so the
// two read one list (scripts/lib/screens.mjs): every view in `APP_VIEW_ROUTES` (src/lib/view-route.js)
// plus EXTRA_ROUTES, with NOT_ROUTED naming each view App.jsx renders that has no address, and why.
import { QB, loadQB } from '../../../src/data/questions.js';
import { SUBJECTS_BY_YEAR } from '../../../src/data/curriculum.js';
import { isQuestionDeliverable } from '../../../src/data/question-delivery.generated.js';

// The lists themselves are in the one registry every screen tool reads.
export { NOT_ROUTED, EXTRA_ROUTES, ROUTES } from '../../../scripts/lib/screens.mjs';

// The student's history and cards name real questions of their year, as a real student's do.
let studiedOnce;
export function studiedQuestions() {
  studiedOnce ??= loadQB().then(() => {
    const picked = QB.filter((q) => q.year === 5 && isQuestionDeliverable(q) && (q.type === 'mcq' || q.type === 'tf')).slice(0, 12)
      .map((q) => ({ id: q.id, subject: q.subject }));
    if (picked.length < 12) throw new Error('the sweep needs twelve year-5 questions for its student');
    return picked;
  });
  return studiedOnce;
}

// Every course of a year with eight of its questions and its topics, for a student who has been through all of them.
export async function coursesOf(year) {
  await loadQB();
  return SUBJECTS_BY_YEAR[year].map(({ id, topics = [] }) => ({ id, topics: topics.filter((t) => !t.hidden).map((t) => t.id),
    questions: QB.filter((q) => q.subject === id && isQuestionDeliverable(q)).slice(0, 8).map((q) => q.id) }));
}

// Runs in the page (an init script): a year-5 student with history, review cards, a bookmark, a streak.
export function seedStudent({ now, studied }) {
  try {
    const day = 86_400_000;
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-pwa-install-dismissed', '1');
    localStorage.setItem('vmx-history', JSON.stringify(studied.map((q, i) => ({
      date: now - i * 3_600_000, questionId: q.id, subject: q.subject, year: 5, phase: '1-mid', correct: i % 3 !== 0,
    }))));
    localStorage.setItem('vmx-sr-cards', JSON.stringify(Object.fromEntries(studied.slice(0, 3).map(({ id }) => [id, {
      questionId: id, easeFactor: 2.5, interval: 1, repetitions: 1, lapses: 0, totalReviews: 1,
      lastReview: now - 3 * day, nextReview: now - day,
    }]))));
    localStorage.setItem('vmx-bookmarks', JSON.stringify([studied[0].id]));
    localStorage.setItem('vmx-streak', JSON.stringify({ streak: 3, lastDate: now - day, freezeUsedAt: null }));
  } catch { /* storage refused: the visit itself will say so */ }
}

export const isNoise = (text) => /Vercel Web Analytics|Vercel Speed Insights|va\.vercel-scripts|vitals\.vercel-insights|_vercel\/(insights|speed-insights)|Unrecognized feature|downloadable font.*fonts\.gstatic\.com|__cf_bm|rejected for invalid domain/i.test(text);

export async function visit(page, path) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await page.goto(`.${path}`, { waitUntil: 'domcontentloaded' });
      return;
    } catch (error) {
      // The transient navigation cancels mobile-compat.spec.js retries, and only those.
      if (!/NS_BINDING_ABORTED|NS_ERROR_FAILURE|unknown error|frame was detached|interrupted by another navigation|Frame load interrupted/i.test(String(error)) || attempt === 2) throw error;
      await page.waitForTimeout(100 * (attempt + 1));
    }
  }
}

// The screen a visit drew, read in the page, in either language of the interface
// (tests/e2e/ui-language.spec.js walks the English one).
export function readScreen() {
  const main = document.querySelector('#main') || document.querySelector('main');
  const loading = !!main && (!!main.querySelector('.vmx-view-fallback')
    || [...main.querySelectorAll('[aria-busy="true"]')].some((el) => /กำลังโหลด|Loading/.test(el.textContent || '')));
  return {
    landing: !!document.querySelector('.lp-root main#lp-main'),
    article: !!document.querySelector('main#text'), // the plain pages of public/blog
    view: document.querySelector('#main')?.getAttribute('data-view') || null,
    authCard: !!document.getElementById('vmx-auth-required-title'),
    errorCard: /หน้านี้(ขัดข้อง|ยังมาไม่ครบ|ยังเปิดแบบออฟไลน์ไม่ได้)|This page crashed|Part of this page hasn't arrived/.test(main?.innerText || ''),
    loading,
  };
}
