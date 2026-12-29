// Smoke e2e — Palm 2026-05-24
// ============================================================
// Goal: catch TDZ-class blank-page bugs (the kind that shipped to prod
// in commit 49a33dc and made every visit fail) BEFORE merge.
//
// Strategy: not exhaustive feature coverage — JUST the critical path:
//   1. Home loads without JS errors
//   2. ⌘K / Random Q button is clickable
//   3. Quick Practice completes from config through results
//   4. Fresh-user year/phase onboarding reaches home
//   5. Browser Back restores home from config
//   6. No "ReferenceError" / "Cannot access before initialization" in console
//
// What we DON'T test here (intentional — keep CI fast):
//   • Auth flow (needs Supabase test user)
//   • Specific Q content (changes daily)
//   • Modals + dropdowns (covered by useDropdownAnchor unit tests)
//
// CI wires this up via .github/workflows/smoke-e2e.yml. Local:
//   npm run test:e2e

import { test, expect, openAdjust, openHomeModes } from './fixtures.js';

async function answerCurrentQuestion(page) {
  const mcq = page.locator('.vmx-option:visible').first();
  if (await mcq.isVisible()) {
    await mcq.click();
    return;
  }

  const trueFalse = page.getByRole('group', { name: /True.*False|ตัวเลือก.*True/i }).getByRole('button').first();
  if (await trueFalse.isVisible()) {
    await trueFalse.click();
    return;
  }

  const blanks = page.locator('.vmx-fill-input:visible');
  if (await blanks.count()) {
    for (const input of await blanks.all()) await input.fill('test answer');
    return;
  }

  const matches = page.locator('.vmx-match-select:visible, .vmx-match-native-select:visible');
  if (await matches.count()) {
    // Match answers are one-to-one: after one row claims a value, React
    // disables that option in every remaining row. Re-reading the enabled
    // values per row avoids waiting forever on the same fixed option index.
    for (const select of await matches.all()) {
      const availableValue = await select.locator('option').evaluateAll((options) => (
        options.find((option) => option.value && !option.disabled)?.value || null
      ));
      if (!availableValue) throw new Error('No enabled matching option is available for a visible row');
      await select.selectOption(availableValue);
    }
    return;
  }

  const writing = page.locator('.vmx-question-card textarea:visible').first();
  if (await writing.isVisible()) {
    await writing.fill('คำตอบทดสอบสำหรับ smoke test');
    return;
  }

  throw new Error('No supported answer control is visible for the current question');
}

test('matching smoke helper skips an option already claimed by another row', async ({ page }) => {
  test.setTimeout(5_000);
  await page.setContent(`
    <select class="vmx-match-native-select" aria-label="จับคู่ข้อ 1">
      <option value="">เลือกคำตอบ</option>
      <option value="a">A</option>
      <option value="b">B</option>
    </select>
    <select class="vmx-match-native-select" aria-label="จับคู่ข้อ 2">
      <option value="">เลือกคำตอบ</option>
      <option value="a" disabled>A</option>
      <option value="b">B</option>
    </select>
  `);

  await answerCurrentQuestion(page);

  const matches = page.locator('.vmx-match-native-select');
  await expect(matches.nth(0)).toHaveValue('a');
  await expect(matches.nth(1)).toHaveValue('b');
});

test.describe('VetMock smoke flow', () => {
  // Capture all console errors per test so we can fail fast on
  // ReferenceError / TypeError / etc. — the bug class we're guarding.
  // (Vercel Analytics CSP warnings + Permissions-Policy unknown
  // features are pre-existing noise; we filter them out.)
  let consoleErrors = [];
  // Pre-existing noise we explicitly ignore so the smoke doesn't
  // false-fail on environmental quirks:
  //   • Vercel Analytics scripts (404 in preview / CSP block in prod)
  //   • Permissions-Policy unknown features (browser-side warning)
  //   • /_vercel/* resources (only served by Vercel edge, not vite preview)
  //   • Google Fonts CDN 404s (the UI has local/system font fallbacks)
  //   • CSP violations from va.vercel-scripts (handled in vercel.json
  //     for prod; preview just 404s the script)
  //   • __cf_bm cookie rejection — Firefox-only. Cloudflare sets a bot-
  //     management cookie on the Supabase realtime websocket; Firefox's
  //     stricter third-party-cookie policy rejects the domain and logs a
  //     JS-Error-level message. It's a browser cookie-policy notice, NOT
  //     a VetMock bug — chromium/webkit don't surface it. (Added 2026-05-27
  //     when cross-engine smoke first ran firefox-desktop.)
  const isExpectedNoise = (msg) =>
    /Vercel Web Analytics|Vercel Speed Insights|va\.vercel-scripts|vitals\.vercel-insights|Unrecognized feature|_vercel\/(insights|speed-insights)|Failed to load resource.*404.*\/_vercel\/|Failed to load resource.*404.*fonts\.gstatic\.com|downloadable font.*download failed.*fonts\.gstatic\.com|Unexpected token '<'|expected expression, got '<'|__cf_bm|rejected for invalid domain/i.test(msg);
  // ↑ "Unexpected token '<'" comes from `vite preview` returning the
  //   HTML 404 page when /_vercel/insights/script.js is requested.
  //   The browser tries to parse the HTML as JS → SyntaxError. This
  //   is preview-server-only noise; the real Vercel CDN serves the
  //   correct JS in prod. CI runs against `npm run preview` so this
  //   filter is essential.

  test.beforeEach(async ({ page, context }) => {
    consoleErrors = [];
    // Seed localStorage so the year-select front door doesn't grab
    // us on first visit — the smoke should test the actual home view.
    // (App.jsx initialView() returns 'year-select' when
    //  vmx-selected-year is absent → fresh Playwright context hits
    //  that page, not home.)
    await context.addInitScript(() => {
      // Disable WebGL to prevent Firefox crash in headless mode
      // (The XraySkull and Atlas will gracefully fallback to posters)
      const originalGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          return null;
        }
        return originalGetContext.call(this, type, ...args);
      };

      try {
        // Tests that exercise the real first-run experience opt out via
        // a query flag. All other tests keep the deterministic home seed.
        if (!window.location.search.includes('e2e-fresh')) {
          window.localStorage.setItem('vmx-selected-year', '4');
        }
      } catch {}
      // A prior test run may have left a service worker controlling this
      // origin. When this run's sw.js carries a new SW_VERSION, the old
      // worker goes "waiting", the app announces an update, and the
      // "มีเวอร์ชันใหม่" notice overlaps whatever button the test is
      // about to click — the suite tests the app, not the update flow
      // (system-polish covers that separately). Registering nothing and
      // evicting any leftover worker keeps every smoke run deterministic.
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register = () => Promise.reject(
          new Error('service worker blocked for smoke determinism'),
        );
        navigator.serviceWorker.getRegistrations = () => Promise.resolve([]);
      }
    });
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      // The URL of the resource that errored is in msg.location().url
      // for "Failed to load resource" errors. Combine text + url so
      // our noise filter can match either.
      const text = msg.text();
      const loc = msg.location?.() || {};
      const combined = text + ' ' + (loc.url || '');
      if (isExpectedNoise(combined)) return;
      // Keep the resource URL in diagnostics; Chromium's generic 404 text
      // alone is otherwise impossible to classify after a failure.
      consoleErrors.push(combined.trim());
    });
    page.on('pageerror', (err) => {
      // pageerror also gets noise from Vercel analytics 404 → "<" parse fail
      if (!isExpectedNoise(err.message)) {
        consoleErrors.push(`pageerror: ${err.message}`);
      }
    });
  });

  test('home loads without TDZ / ReferenceError', async ({ page }) => {
    await page.goto('/');
    // Wait for the main app shell — covers TDZ that would otherwise
    // crash the React tree silently and leave the page blank.
    await expect(page.locator('h1')).toBeVisible({ timeout: 10_000 });
    // App-specific: <main id="main"> landmark added in a11y r1 — its
    // presence proves the tree mounted past App's root.
    await expect(page.locator('main#main')).toBeVisible();
    // No TDZ / "Cannot access before initialization" / etc.
    const tdzPattern = /cannot access|before initialization|referenceerror/i;
    const tdzErrors = consoleErrors.filter((e) => tdzPattern.test(e));
    expect(tdzErrors, `TDZ-class errors in console:\n${tdzErrors.join('\n')}`).toEqual([]);
  });

  test('can interact with hero CTAs without crash', async ({ page }) => {
    await page.goto('/');
    // The "Quick Practice" button is a stable hero CTA that exists
    // regardless of Q-bank load timing. ฝึก 1 ข้อด่วน chip only
    // appears once QB loads — using the more deterministic "Quick
    // Practice" button avoids race-flake.
    const ctas = page.getByRole('button', {
      name: /Quick Practice|ฝึกสุ่ม 1 ข้อด่วน|ฝึกแบบเลือกจำนวน|Exam Mode|จำลองสนามสอบ|🎲 ฝึก/,
    });
    // Just confirm AT LEAST ONE hero CTA is rendered + clickable —
    // proves the App tree mounted and HomeView rendered without
    // a TDZ-class error halting the render.
    await openHomeModes(page);
    await expect(ctas.first()).toBeVisible({ timeout: 15_000 });
    // Smoke-click the first CTA. Either navigates or opens a config
    // view — either way no exception.
    await ctas.first().click();
    // Wait a beat for any setState dust to settle, then check no
    // console errors were thrown by the click.
    await page.waitForTimeout(800);
    const tdzPattern = /cannot access|before initialization|referenceerror/i;
    const tdzErrors = consoleErrors.filter((e) => tdzPattern.test(e));
    expect(tdzErrors, `TDZ-class errors after CTA click:\n${tdzErrors.join('\n')}`).toEqual([]);
  });

  test('completes one-question Quick Practice through results', async ({ page }) => {
    await page.goto('/');

    await openHomeModes(page);
    const quickPractice = page.getByRole('button', {
      name: /Quick Practice|ฝึกแบบเลือกจำนวน/i,
    }).first();
    await expect(quickPractice).toBeVisible({ timeout: 15_000 });
    await quickPractice.click();

    await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ })).toBeVisible();
    await openAdjust(page);
    await page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ }).fill('1');
    await page.getByRole('button', { name: /เริ่มฝึก/ }).click();

    await expect(page.getByRole('progressbar', { name: /ความคืบหน้า/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.vmx-question-card')).toBeVisible();
    await answerCurrentQuestion(page);
    // Practice with instant answers (the default) and every question
    // answered: the last button shows the result, with no "ส่งข้อสอบ?" check
    // (that dialog is for a paper, or for blanks: the next test).
    await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'ส่งข้อสอบ?' })).toHaveCount(0);

    await expect(page.getByRole('region', { name: 'ผลชุดนี้' })).toBeVisible({ timeout: 15_000 });
    expect(consoleErrors, `Unexpected console errors in Quick Practice flow:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('skipped-answer results can return home without changing hook order', async ({ page }) => {
    // This walks the whole loop from a cold start: the question bank is
    // lazy-loaded, so the first "เริ่มฝึก" of a fresh page has to pull and
    // parse a chunk of a 4,551-question corpus before a card can render.
    // Under parallel workers that occasionally passed 15s and the default
    // 30s budget ran out — measured 1 failure in 4 local runs, which is
    // exactly the intermittent, one-engine-at-a-time shape this showed on
    // CI. Same 60s allowance connected-study and system-polish already use
    // for comparable work.
    test.setTimeout(60_000);
    await page.goto('/');

    await openHomeModes(page);
    const quickPractice = page.getByRole('button', {
      name: /Quick Practice|ฝึกแบบเลือกจำนวน/i,
    }).first();
    await expect(quickPractice).toBeVisible({ timeout: 15_000 });
    await quickPractice.click();

    await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ })).toBeVisible();
    await openAdjust(page);
    await page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ }).fill('2');
    await page.getByRole('button', { name: /เริ่มฝึก/ }).click();

    await expect(page.locator('.vmx-question-card')).toBeVisible({ timeout: 30_000 });
    await answerCurrentQuestion(page);
    await page.getByRole('button', { name: 'ข้อถัดไป', exact: true }).click();
    await page.getByRole('button', { name: /ส่งข้อสอบ/ }).click();
    // Question 2 is left blank, and the set is drawn at random, so it is
    // sometimes a writing question. That used to raise a second confirm
    // ("ยังไม่ได้เขียนข้อนี้", its button also "ส่งข้อสอบ") after the submit
    // dialog had already counted the blank. The submit dialog is now the only
    // confirm: one press submits, whatever the draw.
    await expect(page.getByRole('heading', { name: 'ส่งข้อสอบ?' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'ส่งข้อสอบ', exact: true }).click();

    await expect(page.getByRole('region', { name: 'ผลชุดนี้' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'ส่งข้อสอบ', exact: true })).toHaveCount(0);
    // The duplicate "🏠 หน้าแรก" button under the back bar was removed —
    // the back bar itself was already the way home. Same destination.
    await page.getByRole('button', { name: 'หน้าแรก', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: /พร้อมฝึกสำหรับ|สวัสดี/ })).toBeVisible();

    expect(
      consoleErrors,
      `Results → Home must not throw a hook-order error:\n${consoleErrors.join('\n')}`,
    ).toEqual([]);
  });

  test('fresh user sees landing, then chooses year and phase, then reaches home', async ({ page }) => {
    await page.goto('/?e2e-fresh=1');

    // New front door (2026): a brand-new visitor (no vmx-selected-year AND
    // no vmx-seen-landing) lands on the marketing landing page first.
    // The landing defaults to Thai (the audience) with an EN toggle, so accept
    // either locale's hero heading.
    const landingHeading = page.getByRole('heading', {
      level: 1,
      name: /Practise subject by subject|ซ้อมโจทย์ทีละวิชา/i,
    });
    await expect(landingHeading).toBeVisible();
    // Decorative hero layers must never consume layout space and push the
    // actual value proposition below the first mobile viewport.
    await expect(landingHeading).toBeInViewport();
    // The header CTA bridges into the real app → year-select (since no year
    // has been picked yet). There are two (nav + hero); click the nav one.
    await page.getByRole('button', { name: /Start Practicing|เริ่มฝึกเลย|เริ่มฝึก/i }).first().click();

    await expect(page.getByRole('heading', { level: 1, name: /เลือก.*ชั้นปี/ })).toBeVisible();
    await page.getByRole('button', { name: /ปี\s*4\b/ }).click();

    // The timetable names year 4's paper on the pinned day, so the year goes
    // straight to Home with it (decide.js, phase.firstRun) and says so there.
    await expect(page.locator('.vmx-subject-scope-why')).toHaveText('ตามตารางสอบ');

    await expect(page.locator('main#main')).toBeVisible();
    await expect(page.locator('.vmx-hero h1')).toContainText(/พร้อมฝึกสำหรับ|สวัสดี/);
    await openHomeModes(page);
    await expect(page.getByRole('button', {
      name: /Quick Practice|ฝึกแบบเลือกจำนวน/i,
    }).first()).toBeVisible({ timeout: 15_000 });
    expect(consoleErrors, `Unexpected console errors in onboarding flow:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  // Measured on production 2026-09-04: a browser with no VetMock state opened
  // /app and got Home reading "พร้อมฝึกสำหรับ ปี 5" while vmx-selected-year was
  // still 'null'. /app/* are the app's OWN canonical URLs and the ones students
  // paste into the year group chat, so the picker has to run there too.
  test('a fresh visitor deep-linking to /app is asked for a year, not told one', async ({ page }) => {
    // e2e-fresh opts out of the beforeEach year seed (see the init script above).
    await page.goto('/app?e2e-fresh=1');

    // The front door for someone who has never seen the landing page.
    const landingHeading = page.getByRole('heading', {
      level: 1,
      name: /Practise subject by subject|ซ้อมโจทย์ทีละวิชา/i,
    });
    await expect(landingHeading).toBeVisible({ timeout: 20_000 });

    // The year was never asserted on the way in.
    const stored = await page.evaluate(() => window.localStorage.getItem('vmx-selected-year'));
    expect(stored === null || stored === 'null').toBe(true);
    await expect(page.locator('.vmx-hero h1')).toHaveCount(0);
    expect(consoleErrors, `Unexpected console errors:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  // The library is deliberately login-free and link-shareable — a year picker
  // in front of a document someone was sent is worse than the bug this guards.
  test('a fresh visitor deep-linking to the shared library still gets the library', async ({ page }) => {
    await page.goto('/app/library?e2e-fresh=1');
    await expect(page.getByRole('heading', { level: 1, name: /คลังเอกสาร/ })).toBeVisible({ timeout: 20_000 });
    expect(consoleErrors, `Unexpected console errors:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('browser Back from config returns to home', async ({ page }) => {
    await page.goto('/');

    await openHomeModes(page);
    const quickPractice = page.getByRole('button', {
      name: /Quick Practice|ฝึกแบบเลือกจำนวน/i,
    }).first();
    await expect(quickPractice).toBeVisible({ timeout: 15_000 });
    await quickPractice.click();
    await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ })).toBeVisible();

    await page.goBack();

    await expect(page.locator('.vmx-hero h1')).toContainText(/พร้อมฝึกสำหรับ|สวัสดี/);
    await openHomeModes(page);
    await expect(page.getByRole('button', {
      name: /Quick Practice|ฝึกแบบเลือกจำนวน/i,
    }).first()).toBeVisible();
    expect(consoleErrors, `Unexpected console errors after browser Back:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('no JS errors anywhere on home page', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle', { timeout: 15_000 });
    // Allow 1s for any deferred effects to settle.
    await page.waitForTimeout(1000);
    expect(
      consoleErrors,
      `Unexpected console errors on home:\n${consoleErrors.join('\n')}`
    ).toEqual([]);
  });

  // VetWiki governed read page — guards the whole provenance chain:
  // note corpus → adapter → knowledge → read page → real cited source.
  test('VetWiki read page shows governed status + a real cited source', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle', { timeout: 15_000 });

    // VetWiki is reachable from the desktop rail's "เรียน & ทบทวน" group,
    // from mobile Home's feature card and from ⌘K. The label differs per
    // surface (the home card appends its hint), so match the name, not an
    // exact string, and click whichever instance this viewport actually
    // shows — DOM order differs between desktop and mobile layouts.
    const wikiEntries = page.getByRole('button', { name: /VetWiki/ });
    // Home is a download of its own: on a slow machine the network is quiet for a moment before it is drawn.
    await expect(wikiEntries.filter({ visible: true }).first()).toBeVisible();
    const wikiEntryCount = await wikiEntries.count();
    let openedWiki = false;
    for (let i = 0; i < wikiEntryCount; i++) {
      const entry = wikiEntries.nth(i);
      if (await entry.isVisible()) {
        await entry.click();
        openedWiki = true;
        break;
      }
    }
    expect(openedWiki).toBe(true);

    // VetWiki opens at its index (a reference opens at its contents).
    await expect(page.getByRole('heading', { level: 1, name: 'VetWiki' })).toBeVisible({ timeout: 10_000 });
    // In-wiki search narrows the list, then we open the article.
    await page.getByRole('searchbox', { name: 'ค้นหาในวิกิ' }).fill('rabies');
    await page.getByRole('button', { name: /Rabies — โรคพิษสุนัขบ้า/ }).click();

    // The article renders with its real note content.
    // level:1 — the topic title (section headings also contain "Rabies").
    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible({ timeout: 10_000 });
    // Wiki affordances: breadcrumb + table of contents.
    await expect(page.getByRole('navigation', { name: 'breadcrumb' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'สารบัญ' })).toBeVisible();

    // Honest governance is visible. This used to require a "ฉบับร่าง" badge,
    // but drafts were deliberately eliminated when every section reached a
    // verified state. Then it required an evidence badge on every checked
    // point; since 5.147.0 the evidence sits behind the source chips. What
    // must hold now: the strip counts the checked points, and nothing on the
    // page still calls itself a draft.
    await expect(page.locator('.vw-strip-cell', { hasText: 'จุดที่ตรวจทานแล้ว' })).toBeVisible();
    await expect(page.getByText('ฉบับร่าง')).toHaveCount(0);

    // A section cross-checked against an external reference says so, with
    // its sources as numbered chips, inside its folded "แหล่งอ้างอิง" row.
    await page.locator('#com5--rabies--overview .vw-refs > summary').click();
    await expect(page.locator('#com5--rabies--overview .vw-ev-head')).toHaveText('ตรวจทานกับ');
    await expect(page.locator('#com5--rabies--overview .vw-chip').first()).toBeVisible();

    // Provenance panel opens and cites a REAL source (never fabricated).
    await page.locator('.vw-strip-cell', { hasText: 'จุดที่ตรวจทานแล้ว' }).click();
    const dialog = page.getByRole('dialog', { name: /ที่มาของเนื้อหา/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/WOAH/i).first()).toBeVisible();

    expect(
      consoleErrors,
      `Unexpected console errors on VetWiki:\n${consoleErrors.join('\n')}`
    ).toEqual([]);
  });

  // A reference you cannot link to isn't a reference: a shared URL must open
  // the exact article, and a section anchor must open the exact section.
  test('a shared VetWiki URL opens the article, and an anchor opens the section', async ({ page }) => {
    await page.goto('/wiki/com5/rabies#com5--rabies--diagnosis');
    await page.waitForLoadState('networkidle', { timeout: 15_000 });

    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible({ timeout: 10_000 });
    // The section the link points at exists and is scrolled to.
    const section = page.locator('#com5--rabies--diagnosis');
    await expect(section).toBeVisible();
    await expect(section.getByRole('heading', { name: 'Diagnosis' })).toBeInViewport();
    // The address bar keeps the shareable path (no redirect to "/").
    expect(new URL(page.url()).pathname).toBe('/wiki/com5/rabies');

    expect(
      consoleErrors,
      `Unexpected console errors on a shared VetWiki link:\n${consoleErrors.join('\n')}`
    ).toEqual([]);
  });

  // A source chip opens its citation in place; Escape closes it and gives
  // focus back to the chip; the list at the end carries the same number.
  test('a VetWiki source chip opens its citation, and the list keeps its number', async ({ page }) => {
    await page.goto('/wiki/com5/rabies');
    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible({ timeout: 10_000 });
    await page.locator('#com5--rabies--overview .vw-refs > summary').click();
    const chip = page.locator('#com5--rabies--overview .vw-chip').first();
    await expect(chip).toContainText('WOAH');
    // The page's own layout height: CI's Firefox handed Playwright 43.999969482421875 for this 44 px chip on
    // 7 Dec 2026, exactly 44 - 2^-15, a float32 step of a box that starts at a fractional y.
    expect(await chip.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await chip.click();
    await expect(chip).toHaveAttribute('aria-expanded', 'true');
    const drawer = page.getByRole('region', { name: 'แหล่งอ้างอิงที่ 1' });
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Terrestrial Manual');
    await expect(drawer).toContainText('จุดที่ตรวจทานกับแหล่งนี้');
    await expect(drawer).toContainText('ระดับหลักฐาน:');
    // Escape from inside the drawer closes it and returns focus to its chip.
    await drawer.getByRole('link', { name: 'ดูในรายการแหล่งอ้างอิง' }).focus();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(chip).toBeFocused();
    // Its close button does the same; a tap outside closes it too.
    await chip.click();
    await page.getByRole('region', { name: 'แหล่งอ้างอิงที่ 1' }).getByRole('button', { name: 'ปิด', exact: true }).click();
    await expect(page.getByRole('region', { name: 'แหล่งอ้างอิงที่ 1' })).toBeHidden();
    await expect(chip).toBeFocused();
    await chip.click();
    await page.getByRole('heading', { level: 1, name: /Rabies/i }).click();
    await expect(page.getByRole('region', { name: 'แหล่งอ้างอิงที่ 1' })).toBeHidden();
    // The list at the end has it as 1, focused, and links back to its section.
    await chip.click();
    await page.getByRole('region', { name: 'แหล่งอ้างอิงที่ 1' }).getByRole('link', { name: 'ดูในรายการแหล่งอ้างอิง' }).click();
    const entry = page.locator('#vw-src-1');
    await expect(entry).toBeFocused();
    await expect(entry).toBeInViewport();
    await expect(entry).toContainText('Terrestrial Manual');
    await expect(entry.getByRole('link', { name: /หัวข้อย่อย 01 Overview/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /แหล่งอ้างอิงทั้งหมด \d+ แหล่ง/ })).toBeVisible();

    expect(consoleErrors, `Unexpected console errors on a VetWiki chip:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  // Where the main area has room (a 1,440 px window), the contents stand
  // beside the article and follow the reading.
  test('on a wide screen the VetWiki contents follow the reading', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'the rail needs a wide window');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/wiki/com5/rabies');
    const rail = page.getByRole('navigation', { name: 'สารบัญ', exact: true });
    await expect(rail).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.vw-toc')).toBeHidden();
    await expect(rail.locator('[aria-current="location"]')).toHaveText('Overview');
    // A rail entry goes to its section and hands it focus.
    await rail.getByRole('link', { name: 'Diagnosis' }).click();
    await expect(page.locator('#com5--rabies--diagnosis .vw-h2')).toBeFocused();
    await expect(rail.locator('[aria-current="location"]')).toHaveText('Diagnosis');
    const progress = await page.locator('.vw-progress > span').evaluate((el) => el.style.transform);
    expect(progress).toMatch(/^scaleX\(0\.\d+\)$/);

    expect(consoleErrors, `Unexpected console errors on the VetWiki rail:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  // On a phone the contents pill says where the reader is and opens the
  // contents as a sheet that holds focus and closes with Escape.
  test('on a phone the VetWiki contents pill says where you are', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('mobile'), 'the pill is the phone layout');
    await page.goto('/wiki/com5/rabies');
    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible({ timeout: 10_000 });
    // The article is in the DOM before the first frame is drawn. Until 5.337.2
    // the app put a newly opened view at the top on that frame (App.jsx
    // ViewEntry) and a scroll before it was undone; it now does so before the
    // frame. The two frames stay as a margin, then scroll.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.evaluate(() => document.getElementById('com5--rabies--diagnosis').scrollIntoView({ block: 'start' }));
    const pill = page.locator('.vmx-wiki-toc-return');
    await expect(pill).toBeVisible();
    await expect(pill).toHaveText(/^สารบัญ \d\/9$/);
    const at = (await pill.textContent()).match(/(\d)\/9/)[1];
    await expect(pill).toHaveAttribute('aria-label', `สารบัญ อ่านถึงหัวข้อย่อยที่ ${at} จาก 9`);
    await pill.click();
    const sheet = page.getByRole('dialog', { name: 'สารบัญ' });
    await expect(sheet).toBeVisible();
    // Focus starts on the entry being read.
    await expect(sheet.locator('[aria-current="location"]')).toBeFocused();
    expect(await sheet.locator('li').nth(Number(at) - 1).locator('[aria-current="location"]').count()).toBe(1);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    // Closed, the sheet hands focus back to the pill that opened it.
    await expect(pill).toBeFocused();
    await pill.click();
    await page.getByRole('dialog', { name: 'สารบัญ' }).getByRole('link', { name: 'Overview' }).click();
    await expect(page.getByRole('dialog', { name: 'สารบัญ' })).toBeHidden();
    await expect(page.locator('#com5--rabies--overview .vw-h2')).toBeFocused();

    expect(consoleErrors, `Unexpected console errors on the VetWiki pill:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  // The end of a chapter writes รายการอ่าน itself.
  test('marking a VetWiki topic read ticks it in the reading list', async ({ page }) => {
    await page.goto('/wiki/com5/rabies');
    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'ทำเครื่องหมายว่าอ่านแล้ว' }).click();
    await expect(page.locator('.vw-stamp')).toContainText('อ่านแล้ว');
    await expect(page.locator('.vw-readmark-said')).toHaveText('บันทึกในรายการอ่านแล้ว');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('vmx-reading-checklist') || '{}'));
    expect(stored['topic:com5/rabies']).toBeGreaterThan(0);
    // The pressed button gives way to the other, and focus follows it.
    const undo = page.getByRole('button', { name: 'ยกเลิกว่าอ่านแล้ว' });
    await expect(undo).toBeFocused();
    await undo.click();
    await expect(page.getByRole('button', { name: 'ทำเครื่องหมายว่าอ่านแล้ว' })).toBeFocused();

    expect(consoleErrors, `Unexpected console errors on the VetWiki chapter end:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  // The strip's date opens the panel at the checking history, built from the
  // points' own review dates; a section in it takes the reader there.
  test('the VetWiki checking history lists the days and jumps to a section', async ({ page }) => {
    await page.goto('/wiki/com5/rabies');
    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible({ timeout: 10_000 });
    await page.locator('.vw-strip-cell.is-date').click();
    const dialog = page.getByRole('dialog', { name: 'ที่มาของเนื้อหา' });
    const history = dialog.locator('.vw-hist');
    await expect(history.getByRole('heading', { name: 'ประวัติการตรวจทาน' })).toBeInViewport();
    await expect(history).toContainText('ไม่ใช่การรับรองโดยอาจารย์หรือผู้เชี่ยวชาญ');
    await expect(history.locator('li').first()).toContainText(/ตรวจทาน \d+ จุด กับแหล่งอ้างอิง \d+ แหล่ง/);
    // The sources above it were lines of 39 px and less, 8 px apart: a thumb opened the wrong paper.
    const links = await dialog.locator('a[href^="http"]').evaluateAll((all) => all.map((a) => a.offsetHeight)); // the opening panel is drawn a little smaller
    expect(links.length).toBeGreaterThan(2);
    expect(Math.min(...links), `heights: ${links.join(', ')}`).toBeGreaterThanOrEqual(44);
    await history.getByRole('button', { name: /^04 Diagnosis/ }).first().click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#com5--rabies--diagnosis .vw-h2')).toBeFocused();
    await expect(page.locator('#com5--rabies--diagnosis')).toBeInViewport();

    expect(consoleErrors, `Unexpected console errors on the VetWiki history:\n${consoleErrors.join('\n')}`).toEqual([]);
  });

  // A link to an article the shelf does not have used to land on the index
  // without a word (27 Oct sweep); the index now says so, and a real article
  // never shows the notice.
  test('a VetWiki link to a missing article says so on the index', async ({ page }) => {
    await page.goto('/wiki/com5/no-such-article');
    await expect(page.getByRole('heading', { level: 1, name: 'VetWiki' })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.vw-missing')).toContainText('ไม่พบบทความตามลิงก์นี้');
    await page.goto('/wiki/com5/rabies');
    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.vw-missing')).toHaveCount(0);
  });

  // The Encyclopédie tree at the foot of the index opens the map: every
  // topic as a link; Escape closes it and gives focus back to the tree.
  test('the VetWiki map lists every topic and opens one', async ({ page }) => {
    await page.goto('/wiki');
    await expect(page.getByRole('heading', { level: 1, name: 'VetWiki' })).toBeVisible({ timeout: 10_000 });
    const door = page.getByRole('button', { name: /แผนที่ VetWiki/ });
    await door.click();
    const map = page.getByRole('dialog', { name: 'แผนที่ VetWiki' });
    await expect(map).toBeVisible();
    const total = Number((await map.locator('.vw-map-head p').textContent()).match(/(\d+) หัวข้อ/)[1]);
    expect(total).toBeGreaterThan(100);
    await expect(map.locator('.vw-tree a')).toHaveCount(total);
    await page.keyboard.press('Escape');
    await expect(map).toBeHidden();
    await expect(door).toBeFocused();
    await door.click();
    await map.locator('.vw-tree a[href$="/wiki/com5/rabies"]').click();
    await expect(page).toHaveURL(/\/wiki\/com5\/rabies$/);
    await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible();

    expect(consoleErrors, `Unexpected console errors on the VetWiki map:\n${consoleErrors.join('\n')}`).toEqual([]);
  });
});
