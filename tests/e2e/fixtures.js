// Every spec imports `test` and `expect` from here, never from '@playwright/test'
// directly (tests/unit/e2e-clock-pin.test.mjs enforces it), so the whole suite
// reads one calendar instead of the real one.
//
// Why: Home, the countdown, wrap-up pages, Panic and the phase-wrapped card all
// read Date.now() against src/data/schedule.js. On 23 Sep exam-scope failed from
// 11:30 because the soonest paper changed; on 26 Sep four specs failed on every
// project because the midterm had ended and Home swapped its welcome card for
// the end-of-phase card. Nothing in the app had changed either time.
//
// The pin is the start of the last fully green CI run (25 Sep 2026, 18:15
// Bangkok). Time still FLOWS from that instant, so timers, countdown ticks and
// elapsed-time logic behave exactly as before; only the calendar is fixed.
// A spec that drives time itself with page.clock opts out with
// test.use({ pinCalendar: false }): Playwright's clock and this shim do not
// stack (the shim would re-offset the clock's instant). The unit pin
// tests/unit/e2e-clock-pin.test.mjs allows the opt-out only beside page.clock.
import { test as base, expect } from '@playwright/test';
import { phaseAnchor } from '../../src/lib/current-phase.js';
import { guardOutsideHosts } from './outside-hosts.js';
import { guardStandingStill } from './standing-still.js';
import { guardWebKitNavigation } from './webkit-navigation.js';

export * from '@playwright/test';

export const PINNED_NOW = '2026-09-25T18:15:00+07:00';

// A spec that seeds vmx-selected-phase means a pick made at the pinned instant,
// so it is anchored there (hooks/useSelectedPhase.js) and stays put, as a
// student's own pick does, instead of moving to the final the moment Home loads
// (every midterm had ended by 18:15). The anchor is written beside the seed,
// never on its own: a store a spec means to leave empty stays empty (the origin
// move posts nothing for one). A spec that tests the move itself opts out with
// test.use({ phasePickedAtPin: false }).
const PINNED_ANCHOR = phaseAnchor(new Date(PINNED_NOW));

function anchorSeededPhases(anchor) {
  try {
    const store = window.localStorage;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function setItem(key, value) {
      set.call(this, key, value);
      if (this === store && key === 'vmx-selected-phase' && this.getItem('vmx-phase-anchor') == null) {
        set.call(this, 'vmx-phase-anchor', JSON.stringify(anchor));
      }
    };
  } catch { /* an opaque origin has no storage to seed */ }
}

// Exported for the specs that build contexts of their own (perf-budget.spec.js opens several per
// test, each as empty as a first visit) and for scripts/perf.mjs: both must read the same calendar.
// `since` is the real time at which the calendar read `pinned`. Given, it is one clock for every document
// of the context. Without it each document began again at the pin, so what one page had just written lay in
// the next page's future: origin-move.spec.js lost its notice that way whenever the first page was the
// slower one to start (firefox, 23 Dec 2026).
export function installPinnedCalendar({ pinned, since = Date.now() }) {
  const RealDate = Date;
  const offset = pinned - since;
  function PinnedDate(...args) {
    if (!new.target) return new RealDate(PinnedDate.now()).toString();
    return args.length ? new RealDate(...args) : new RealDate(PinnedDate.now());
  }
  PinnedDate.prototype = RealDate.prototype;
  PinnedDate.now = () => RealDate.now() + offset;
  PinnedDate.parse = RealDate.parse;
  PinnedDate.UTC = RealDate.UTC;
  Object.defineProperty(PinnedDate.prototype, 'constructor', { value: PinnedDate, writable: true, configurable: true });
  globalThis.Date = PinnedDate;
}

// `npm run check -- --no-font`: the letters of another machine. CI's runners draw words a little wider than most
// computers, so a spec that counts lines or fits words into a narrow row can pass here and fail there.
async function withoutWebFonts(context) {
  await context.route('**/*.woff2', (route) => route.abort());
  await context.addInitScript(() => { FontFaceSet.prototype.load = () => Promise.resolve([]); });
}

export const test = base.extend({
  pinCalendar: [true, { option: true }],
  phasePickedAtPin: [true, { option: true }],
  context: async ({ context, pinCalendar, phasePickedAtPin }, use) => {
    if (pinCalendar) await context.addInitScript(installPinnedCalendar, { pinned: Date.parse(PINNED_NOW), since: Date.now() });
    if (phasePickedAtPin) await context.addInitScript(anchorSeededPhases, PINNED_ANCHOR);
    if (process.env.VMX_NO_FONT) await withoutWebFonts(context);
    await use(context);
  },
  // WebKit on Linux, the image CI runs, now and then fails a navigation with "WebKit encountered an
  // internal error" while the page it left is still whole: update-note.spec.js's own retry caught it on
  // its Home goto in 4 of 19 Smoke runs read on 30 Nov 2026, and specs without one failed on it
  // (first-tip's goto to /app/library, system-polish's reload of /app/videos). There, and for that error
  // only, a goto or a reload is tried once more, as a student's own reload would (webkit-navigation.js;
  // a step back or forward is not, since it may have been taken before the error). Each sighting is
  // annotated and scripts/e2e-unsteady.mjs prints it on the run page; any other failure, any other
  // engine's, and a second internal error still fail the test.
  // The same error, thrown at every request of the next page, left Home blank when a navigation cancelled
  // chunks still loading on the page it left. On the CI image (30 Nov 2026), 120 runs of update-note.spec.js's
  // two time-travel tests failed 7 times that way, and 15 of their 534 navigations met the error; with each
  // navigation first waiting for those loads, 120 more runs all passed and none of 540 navigations met it
  // (the wait took 27 ms at the median, 406 ms at most). So every navigation on this page first waits, up
  // to 5 s, until the page's own requests are done. The wait makes the error rare, not gone: in CI run
  // 46352854214 a reload in that spec still met it, and the reload tried again showed Home reading every
  // release as seen, as on a first visit, so those two tests stay in unsteady.json until main's runs show
  // no sighting.
  page: async ({ page }, use, testInfo) => {
    // Google Fonts not answering is no failure of ours (outside-hosts.js).
    guardOutsideHosts(page, (description) => testInfo.annotations.push({ type: 'outside-host-slow', description }));
    if (testInfo.project.name.startsWith('webkit') && process.platform === 'linux') {
      guardWebKitNavigation(page, (description) => testInfo.annotations.push({ type: 'webkit-navigation-retried', description }));
    }
    guardStandingStill(page);
    await use(page);
  },
});

// The practice settings' own count box. On WebKit under load a typed count was sometimes written over by a
// render that landed between the keystroke and its input event (CI, 27 Oct: "ข้อ 5 จาก 10" after typing 5),
// so the count is typed again until the start button names it. Returns that button.
export async function setPracticeCount(page, n) {
  await openAdjust(page);
  const box = page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ });
  const start = page.getByRole('button', { name: new RegExp(`เริ่มฝึก ${n} ข้อ`) });
  await expect(async () => {
    await box.fill(String(n));
    await expect(start).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  return start;
}


// The app decides a practice set, the review planner and Home's first practice
// mode for the student (src/lib/decide.js) and tucks every option into one
// disclosure: ปรับเอง on the config screen and the planner, โหมดอื่น on Home.
// A spec that needs a tucked row opens it first. Both helpers fail when their
// toggle is missing: an exam's config screen has none (its rows stay in view),
// so a spec on an exam does not call openAdjust.
export async function openDisclosure(page, name) {
  const toggle = page.getByRole('button', { name, exact: true });
  await expect(toggle).toBeVisible({ timeout: 20_000 });
  // Read and pressed in one step in the page: the config screen can open its own region the moment the
  // pool's count arrives, and a press sent after a separate read then closed what had just opened.
  await toggle.evaluate((el) => { if (el.getAttribute('aria-expanded') !== 'true') el.click(); });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}

export async function openAdjust(page) {
  await openDisclosure(page, 'ปรับเอง');
}

/** Home's practice modes: the first is shown, the rest wait under โหมดอื่น. */
/** Go to the next question without answering this one. A written question left blank asks first, so a walk over a random set must answer that. */
export async function passQuestion(page) {
  const before = await page.locator('.vmx-qtext').innerText();
  await page.waitForTimeout(150); // a second move within 120 ms of the first is taken for a double tap (useExamSession.js)
  await page.locator('.vmx-exam-next').click();
  const skip = page.getByRole('button', { name: 'ข้ามไปข้อถัดไป', exact: true });
  await expect(async () => {
    if (await skip.isVisible()) await skip.click({ timeout: 1_000 });
    await expect(page.locator('.vmx-qtext')).not.toHaveText(before, { timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
}

export async function openHomeModes(page) {
  await openDisclosure(page, 'โหมดอื่น');
}

/** The card in a page's place: it broke, or a part of it did not arrive (tests/unit/error-boundary-chunk.test.mjs holds the two together). */
export const PAGE_CARD = /หน้านี้(ขัดข้อง|ยังมาไม่ครบ|ยังเปิดแบบออฟไลน์ไม่ได้)|This page crashed|Part of this page hasn't arrived|This page isn't available offline yet/;
