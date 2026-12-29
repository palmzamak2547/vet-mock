// The lecturers on a phone (src/views/FacultyView.jsx, src/components/InstructorModal.jsx). Before 5.346.0 three
// filters of wrapped chips stood before the first name, more than a screen of them, and a profile's head was stuck
// inside the dialog's padding: the text scrolled past above it and beside it.
import { test, expect } from './fixtures.js';

test.skip(({ viewport }) => (viewport?.width ?? 1280) > 640, 'a phone');

test("the first lecturer is on the first screen, and a course at the row's end can be chosen", async ({ page }) => {
  await page.goto('/app/faculty');
  const first = page.locator('.vmx-fac-card').first();
  await expect(first).toBeVisible();
  const { top, height } = await first.evaluate((el) => ({ top: el.getBoundingClientRect().top, height: window.innerHeight }));
  expect(top).toBeLessThan(height * 0.75);

  // The row is moved with a finger; the course at its end still chooses.
  const courses = page.getByRole('group', { name: 'กรองตามวิชา' }).getByRole('button');
  const last = courses.last();
  await last.scrollIntoViewIfNeeded();
  await last.click();
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.is-faces > .vmx-fac-card')).toHaveCount(Number((await last.textContent()).match(/\d+$/)[0]));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("a profile's name and its close button stay, and nothing passes above them", async ({ page }) => {
  await page.goto('/app/faculty');
  await page.locator('.vmx-fac-card').first().click();
  const dialog = page.getByRole('dialog', { name: /^ข้อมูลผู้สอน/ });
  const paper = dialog.locator('article').first();
  await expect(paper).toBeAttached();
  await expect.poll(() => dialog.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await dialog.evaluate((el) => {
    const scroller = [el, ...el.querySelectorAll('*')].find((n) => n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY));
    scroller.scrollTop = 300;
  });
  const close = dialog.getByRole('button', { name: 'ปิดข้อมูลผู้สอน' });
  await expect(dialog.getByRole('heading', { level: 2 })).toBeInViewport({ ratio: 1 });
  const seen = await dialog.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const button = el.querySelector('button').getBoundingClientRect();
    // What a finger would touch across the dialog, from its top edge to the foot of the close button.
    const others = new Set();
    for (let y = box.top + 3; y < button.bottom; y += 6) {
      for (let x = box.left + 24; x < box.right - 24; x += 24) {
        const hit = document.elementFromPoint(x, y)?.closest('section, article, li, p, h3');
        if (hit) others.add(hit.textContent.slice(0, 30));
      }
    }
    return { others: [...others], side: Math.min(button.width, button.height) };
  });
  expect(seen.others, 'text of the body where the head stands').toEqual([]);
  expect(seen.side).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(dialog).toHaveCount(0);
});

test("in English a lecturer's rank, department and faculty are English too, the name stays as it is", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-lang', '"en"'));
  await page.goto('/app/faculty');
  await page.locator('.vmx-fac-card').first().click();
  const post = page.locator('.vmx-person-post');
  await expect(post).toBeVisible();
  await expect(post).toContainText('Chulalongkorn University');
  await expect(post).not.toContainText(/[\u0E00-\u0E7F]/);
  await expect(page.locator('.vmx-person-name h2')).toContainText(/[\u0E00-\u0E7F]/);
});
