import { test, expect } from './fixtures.js';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { VIDEO_LIBRARY } from '../../src/data/videos.js';

const courses = [...new Set(VIDEO_LIBRARY.map((video) => video.subject))]
  .map((id) => SUBJECTS.find((subject) => subject.id === id)).filter(Boolean);
const [firstCourse, secondCourse] = courses;
// The first set of the library is a channel's own; the other sets of its course are named after a class.
const firstSet = VIDEO_LIBRARY[0].author;
// One course: its name over its own sets, with the way to every course. The whole shelf: a card per course.
const everyCourse = (page) => page.getByRole('button', { name: 'ดูทุกวิชา', exact: true });
const onCourse = async (page, subject) => {
  await expect(page.getByRole('heading', { level: 2, name: subject.name, exact: true })).toBeVisible();
  await expect(everyCourse(page)).toBeVisible();
};
const onWholeShelf = async (page) => {
  await expect(page.locator('.vmx-video-card.is-course').first()).toBeVisible();
  await expect(everyCourse(page)).toHaveCount(0);
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.route(/https:\/\/(?:[^/]+\.)?(?:youtube\.com|youtube-nocookie\.com|ytimg\.com)\//, (route) => route.abort());
  await page.route('**/api/playlist?*', (route) => route.fulfill({ json: { items: [] } }));
  await page.route(/\/_vercel\/(?:insights|speed-insights)\/script\.js/, (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
});

test('a course of the clips survives a reload and Back; leaving it for every course adds no step', async ({ page }) => {
  await page.goto(`/app/videos?subject=${firstCourse.id}`);
  await onCourse(page, firstCourse);
  await page.reload();
  await onCourse(page, firstCourse);
  await page.locator('.vmx-back-bar').getByRole('button', { name: /หน้าแรก/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await onCourse(page, firstCourse);
  const steps = await page.evaluate(() => history.length);
  await everyCourse(page).click();
  await expect(page).toHaveURL(/\/app\/videos$/);
  expect(await page.evaluate(() => history.length)).toBe(steps);
  await page.locator('.vmx-back-bar').getByRole('button', { name: /หน้าแรก/ }).click();
  await page.goBack();
  await onWholeShelf(page);
});

test('video shelf follows Back/Forward within the mounted view and rejects unknown courses', async ({ page }) => {
  await page.goto(`/app/videos?subject=${firstCourse.id}`);
  await onCourse(page, firstCourse);
  // The first render precedes the passive history/listener effects.
  // Wait for the shelf's own history mirror before injecting another entry.
  await expect.poll(() => page.evaluate(() => history.state?.vmxVideoSubject)).toBe(firstCourse.id);
  // Same-view history can arrive from another app entry point. Keep the
  // document mounted so this catches initialization-only restoration.
  await page.evaluate((subject) => {
    history.pushState({ vmxView: 'videos', vmxVideoSubject: subject }, '', `/app/videos?subject=${subject}`);
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }, secondCourse.id);
  await onCourse(page, secondCourse);
  await page.goBack();
  await onCourse(page, firstCourse);
  await page.goForward();
  await onCourse(page, secondCourse);
  await page.evaluate((subject) => {
    dispatchEvent(new CustomEvent('vmx-view-intent', { detail: { view: 'videos', navigationState: { subject } } }));
  }, firstCourse.id);
  await onCourse(page, firstCourse);
  await expect(page).toHaveURL(new RegExp(`subject=${firstCourse.id}`));
  await page.goto('/app/videos?subject=missing-course');
  await onWholeShelf(page);
  await expect(page).toHaveURL(/\/app\/videos$/);
});

test('playlist switching retires stale note decisions and a new clip intent selects the player', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Match the documented iframe API boundary: it replaces its target, and
  // destroy removes the iframe. React must own a separate stable container.
  await page.addInitScript(() => {
    if (window === window.top) localStorage.setItem('vmx-video-notes', JSON.stringify({
      clipOne0001: { lastUpdated: Date.now(), notes: [
        { id: 1, t: 0, text: 'A delete', createdAt: Date.now() },
        { id: 2, t: 5, text: 'A keep', createdAt: Date.now() },
      ] },
      clipTwo0002: { lastUpdated: Date.now(), notes: [
        { id: 1, t: 0, text: 'B delete', createdAt: Date.now() },
        { id: 2, t: 5, text: 'B keep', createdAt: Date.now() },
      ] },
    }));
    window.YT = { Player: function (target, options) {
      const frame = document.createElement('iframe');
      frame.dataset.testVideo = options.videoId;
      frame.title = 'Test video';
      target.replaceWith(frame);
      this.destroy = () => frame.remove();
      this.getCurrentTime = () => 0;
    } };
  });
  await page.route('**/api/playlist?*', route => route.fulfill({ json: { items: [
    { id: 'clipOne0001', title: 'First clip' },
    { id: 'clipTwo0002', title: 'Second clip' },
  ] } }));
  await page.goto(`/app/videos?subject=${firstCourse.id}`);
  await page.locator('.vmx-video-card').filter({ hasText: firstSet }).first().getByRole('button').first().click();
  await expect(page.locator('iframe[data-test-video="clipOne0001"]')).toBeVisible();
  const player = page.getByRole('dialog', { name: `${firstCourse.name}, Dai` });
  await player.getByRole('button', { name: 'ถัดไป', exact: true }).click();
  await expect(page.locator('iframe[data-test-video="clipTwo0002"]')).toBeVisible();
  await player.getByRole('button', { name: 'ก่อนหน้า', exact: true }).click();
  await expect(page.locator('iframe[data-test-video="clipOne0001"]')).toBeVisible();
  const savedNotes = await page.evaluate(() => localStorage.getItem('vmx-video-notes'));
  await player.getByText('A delete', { exact: true }).locator('..').getByRole('button', { name: 'ลบโน้ต', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'ลบโน้ตนี้?', exact: true });
  await expect(confirmation).toBeVisible();
  const accept = confirmation.getByRole('button', { name: 'ลบ', exact: true });
  await accept.focus();
  await expect(accept).toBeFocused();
  await accept.press('ArrowRight');
  await expect(page.locator('iframe[data-test-video="clipTwo0002"]')).toBeVisible();
  await expect(confirmation).toBeVisible();
  await accept.click();
  await expect(confirmation).toHaveCount(0);
  await expect(player.locator('[title="คลิกเพื่อแก้ไข"]')).toHaveText(['B delete', 'B keep']);
  expect(await page.evaluate(() => localStorage.getItem('vmx-video-notes'))).toBe(savedNotes);
  await player.getByText('B delete', { exact: true }).locator('..').getByRole('button', { name: 'ลบโน้ต', exact: true }).click();
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'ลบ', exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(player.locator('[title="คลิกเพื่อแก้ไข"]')).toHaveText(['B keep']);
  const afterDeletion = JSON.parse(await page.evaluate(() => localStorage.getItem('vmx-video-notes')));
  const beforeDeletion = JSON.parse(savedNotes);
  expect(afterDeletion.clipOne0001).toEqual(beforeDeletion.clipOne0001);
  expect(afterDeletion.clipTwo0002.notes).toEqual(beforeDeletion.clipTwo0002.notes.slice(1));
  expect(Object.keys(afterDeletion)).toEqual(Object.keys(beforeDeletion));
  await page.evaluate(() => dispatchEvent(new CustomEvent('vmx-view-intent', {
    detail: { view: 'videos', navigationState: { videoId: 'WRttiWQ7D9s' } },
  })));
  await expect(page.locator('iframe[data-test-video="WRttiWQ7D9s"]')).toBeVisible();
  await page.getByRole('button', { name: 'ปิดเครื่องเล่นวิดีโอ' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// A course on the shelf only through the student's own clip. Deleting that
// clip drops the shelf to ทั้งหมด, and the address has to follow: 5.144.4 left
// ?subject= behind, so adding a clip for the course again jumped the shelf
// back to it (5.144.4 review, Chromium and WebKit).
test('deleting the last clip of the chosen course clears it from the address too', async ({ page }) => {
  const course = SUBJECTS.find((subject) => subject.id === 'ruminant-clinical');
  expect(VIDEO_LIBRARY.some((video) => video.subject === course.id), 'the course has no library clips').toBe(false);
  const addClip = async (topic) => {
    await page.getByRole('button', { name: 'เพิ่มคลิป', exact: true }).click();
    // The dialog puts the cursor in the URL field one frame after it opens (useModalFocus). On WebKit under
    // load in CI that frame came while the topic was being typed, and the topic went into the URL field
    // (#372, 26 Nov). Typing starts once the cursor is there, as a person's would.
    await expect(page.locator('#vmx-video-url')).toBeFocused();
    await page.locator('#vmx-video-url').fill('https://youtu.be/dQw4w9WgXcQ');
    await page.locator('#vmx-video-topic').fill(topic);
    await page.locator('#vmx-video-subject').selectOption(course.id);
    await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  };
  const address = () => page.evaluate(() => ({ url: location.pathname + location.search, course: history.state?.vmxVideoSubject ?? null }));
  await page.goto('/app/videos');
  await addClip('คลิปของฉัน');
  await page.goto(`/app/videos?subject=${course.id}`);
  await onCourse(page, course);
  expect(await address()).toEqual({ url: `/app/videos?subject=${course.id}`, course: course.id });
  await page.locator('.vmx-video-card').first().getByRole('button', { name: /ลบ/ }).first().click();
  await page.getByRole('dialog', { name: 'ลบคลิปนี้?' }).getByRole('button', { name: 'ลบ', exact: true }).click();
  await onWholeShelf(page);
  await expect.poll(address).toEqual({ url: '/app/videos', course: null });
  await addClip('คลิปของฉันอีกครั้ง');
  await expect(page.getByRole('heading', { level: 2, name: 'คลิปที่เพิ่มเอง', exact: true })).toBeVisible();
  await onWholeShelf(page);
  expect(await address()).toEqual({ url: '/app/videos', course: null });
});
