import { test, expect } from './fixtures.js';
import { Q_VISIBLE_COUNTS_BY_SUBJECT, Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE } from '../../src/data/q-counts.js';

// A returning student whose saved pick names a paper that is over lands on the
// paper current now (hooks/useSelectedPhase.js). On 28 Oct a กลางภาค picked in
// September still scoped every set, with the final four weeks away. The pinned
// day is 25 Sep 18:15, after every midterm.

function seed(context, phase) {
  return context.addInitScript(([p]) => {
    try {
      window.localStorage.setItem('vmx-selected-year', '5');
      // Seeded once: a reload must read what the app saved, not the seed again.
      if (window.localStorage.getItem('vmx-selected-phase') == null) {
        window.localStorage.setItem('vmx-selected-phase', JSON.stringify(p));
      }
      window.localStorage.setItem('vmx-seen-landing', '1');
      window.localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    } catch {}
  }, [phase]);
}

test.describe('a pick saved before its paper ended', () => {
  // No anchor: the pick was saved before the midterm, as every pick before this release was.
  test.use({ phasePickedAtPin: false });

  test('moves to the final on the next visit and says so in one line', async ({ page, context }) => {
    await seed(context, '1-mid');
    await page.goto('/app');
    await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.vmx-subject-scope')).toContainText('เทอม 1 ปลาย');
    await expect(page.getByRole('status').filter({ hasText: 'เปลี่ยนเป็นเทอม 1 ปลายภาคให้แล้ว' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vmx-selected-phase')))).toBe('1-final');
    // Once: the next visit opens on the final with nothing to announce.
    await page.reload();
    await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.vmx-subject-scope')).toContainText('เทอม 1 ปลาย');
    await expect(page.locator('.vmx-phase-moved')).toHaveCount(0);
  });
});

// With the timetable left as it is, past its last paper: nothing is narrowed,
// the saved pick is kept, and every page says why in the same place (the
// header pill) while Home spells it out once.
test.describe('the timetable has no paper still to come', () => {
  test.use({ pinCalendar: false, phasePickedAtPin: false });

  test('the manual midterm and final change the subject and practice counts', async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.clock.install({ time: new Date('2026-12-13T21:05:00+07:00') });
    await seed(context, '1-final');
    await page.goto('/app');
    const change = page.getByRole('button', { name: /สลับช่วงสอบ/ });
    const scope = page.locator('.vmx-subject-scope');
    const course = page.locator('.vmx-subject-grid [data-subject="aquatic-clinic"]');
    const count = (n) => `${n.toLocaleString('en-US')} ข้อ`;
    const courseCount = course.locator('.count');
    await expect(courseCount).toHaveText(count(Q_VISIBLE_COUNTS_BY_SUBJECT['aquatic-clinic']));

    await change.click();
    await page.getByRole('button', { name: /เทอม 1 กลางภาค/ }).click();
    await expect(scope).toContainText('เทอม 1 กลาง');
    await expect(courseCount).toHaveText(count(Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE['1-mid']['aquatic-clinic']));
    await change.click();
    await expect(page.getByRole('button', { name: /เทอม 1 กลางภาค/, pressed: true })).toBeVisible();
    await page.getByRole('button', { name: /เทอม 1 ปลายภาค/ }).click();
    await expect(courseCount).toHaveText(count(Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE['1-final']['aquatic-clinic']));
    await course.click();
    await page.locator('.vmx-subject-card', { hasText: 'รวมทุกหัวข้อ' }).first().click();
    await expect(page.locator('#vmx-config-count-help')).toContainText(count(Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE['1-final']['aquatic-clinic']));

  });

  test('a manual period survives reload and can be cleared', async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.clock.install({ time: new Date('2026-12-13T21:05:00+07:00') });
    await seed(context, '1-final');
    await page.goto('/app');
    const change = page.getByRole('button', { name: /สลับช่วงสอบ/ });
    await change.click();
    await page.getByRole('button', { name: /เทอม 1 กลางภาค/ }).click();
    await expect(change).toContainText('ทม.1 กลาง');
    await page.reload();
    await expect(change).toContainText('ทม.1 กลาง');
    await change.click();
    await expect(page.getByRole('button', { name: /เทอม 1 กลางภาค/, pressed: true })).toBeVisible();
    await page.getByRole('button', { name: 'ทุกช่วงสอบ', exact: true }).click();
    await expect(change).toContainText('ทุกช่วงสอบ');
    const allCount = Q_VISIBLE_COUNTS_BY_SUBJECT['aquatic-clinic'].toLocaleString('en-US');
    await expect(page.locator('.vmx-subject-grid [data-subject="aquatic-clinic"] .count')).toHaveText(`${allCount} ข้อ`);
  });

  for (const [when, line] of [
    ['2026-12-20T10:00:00+07:00', 'สอบของเทอมนี้ครบแล้ว และยังไม่มีตารางสอบเทอมหน้า จึงแสดงข้อสอบโดยไม่แยกช่วงสอบ'],
    ['2027-08-15T10:00:00+07:00', 'ยังไม่มีตารางสอบของปีการศึกษานี้ จึงแสดงข้อสอบโดยไม่แยกช่วงสอบ'],
  ]) {
    test(`on ${when.slice(0, 10)} a saved final narrows nothing and says why`, async ({ page, context }) => {
      await page.clock.install({ time: new Date(when) });
      await seed(context, '1-final');
      await page.goto('/app');
      await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
      await expect(page.getByRole('status').filter({ hasText: line })).toBeVisible();
      await expect(page.getByRole('button', { name: new RegExp(`${line}, สลับช่วงสอบ`) })).toBeVisible();
      await expect(page.locator('.vmx-subject-scope')).not.toContainText('เทอม 1');
      // The pick is kept, so it moves on by itself once the next timetable is in.
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vmx-selected-phase')))).toBe('1-final');
    });
  }
});

// Palm, 29 Oct: next year with nothing added still shows last year's written
// content for the paper picked, labelled with its year, never hidden.
test.describe('next August with nothing updated', () => {
  test.use({ pinCalendar: false, phasePickedAtPin: false });

  test('the midterm pick opens 2569 wrap-up and lecturer sets, each labelled with its year', async ({ page, context }) => {
    await page.clock.install({ time: new Date('2027-08-15T10:00:00+07:00') });
    await seed(context, '1-mid');
    await page.goto('/app');
    await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
    await page.locator('.vmx-subject-card', { hasText: 'อายุรศาสตร์สัตว์ปีก' }).first().click();
    const line = 'จากปีการศึกษา 2569 (รุ่นก่อน) อาจไม่ตรงกับปีนี้';
    await expect(page.locator('.vmx-wrap-entry .vmx-old-content')).toHaveText(line, { timeout: 20000 });
    await expect(page.locator('.vmx-lect-block .vmx-old-content')).toHaveText(line);
    await expect(page.locator('.vmx-lect-intro')).toContainText('ปีการศึกษา 2569');
  });
});

test('a pick made after its paper ended stays, and nothing is announced', async ({ page, context }) => {
  // The fixture anchors a seeded pick to the pinned instant: revising the midterm after it.
  await seed(context, '1-mid');
  await page.goto('/app');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.vmx-subject-scope')).toContainText('เทอม 1 กลาง');
  await expect(page.locator('.vmx-phase-moved')).toHaveCount(0);
});

test('choosing the schedule again restores the upcoming paper', async ({ page, context }) => {
  test.setTimeout(60_000);
  await seed(context, '1-final');
  await page.goto('/app');
  const change = page.getByRole('button', { name: /สลับช่วงสอบ/ });
  await change.click();
  await page.getByRole('button', { name: 'ทุกช่วงสอบ', exact: true }).click();
  await expect(change).toContainText('ทุกช่วงสอบ');
  await page.reload();
  await expect(change).toContainText('ทุกช่วงสอบ');
  await change.click();
  await page.getByRole('button', { name: 'ตามตารางสอบ', exact: true }).click();
  await expect(change).toContainText('ทม.1 ปลาย');
});
