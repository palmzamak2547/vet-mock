// The addresses an assistant's sources open (api/_lib/ai/links.js): one film on the light box, one section of the notes.
// Before them a film could be linked only as the lab, and a note as the page to pick a subject on.
import { test, expect } from './fixtures.js';
import { FILM_CASES } from '../../src/data/film-cases.js';
import { filmPath } from '../../src/lib/film/cases.js';
import { noteHref } from '../../src/lib/note-retry.js';
import { SLIDE_IMAGES } from '../../src/data/slide-images.generated.js';

test.beforeEach(async ({ page }) => page.addInitScript(() => {
  try {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', '1');
  } catch { /* a page without storage */ }
}));

test('a link to a film opens it over the wall, and Back leads to the other films', async ({ page }) => {
  const film = FILM_CASES[6];
  await page.goto(filmPath(film.id));
  const room = page.getByRole('dialog');
  await expect(room).toBeVisible();
  await expect(room.locator('.vmx-film-layer > img')).toHaveAttribute('src', new RegExp(`/${film.id}\\.webp$`));
  expect(new URL(page.url()).search).toBe('');
  // Firefox's own Back learns of an entry the page has pushed some milliseconds later: asked 35 ms after the push it
  // stayed where it was (CI, 27 Dec: Back took 1 ms, 10 ms when it went). So it is asked again, and only while the page
  // still stands on the film's entry: a Back that went and left the film open fails here.
  await expect(async () => {
    if (await page.evaluate(() => Boolean(window.history.state?.vmxCaseSheet))) await page.goBack();
    await expect(room).toHaveCount(0, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.locator('.vmx-film-hung li').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('.vmx-film-hung li').first()).toBeVisible();
  await expect(room).toHaveCount(0);
});

test('a link to a section of the notes opens there, for a student of another year too', async ({ page }) => {
  // the last section with a slide of the last topic, so it stands below the first screen
  const id = Object.keys(SLIDE_IMAGES).filter((k) => k.startsWith('vet-histo--')).at(-1);
  const [, subject, topic] = /^([a-z0-9-]+?)--(.+)--[^-].*$/.exec(id);
  await page.goto(noteHref(subject, topic, id));
  const section = page.locator(`.vmx-notes-section[data-section="${id}"]`);
  await expect(section).toBeInViewport({ timeout: 20_000 });
  await expect.poll(() => new URL(page.url()).search).toBe('');
});

test('a note link to nothing opens the app as usual', async ({ page }) => {
  await page.goto('/?note=..%2Fx&topic=y');
  await expect(page.locator('.vmx-notes-section')).toHaveCount(0);
  await expect(page.locator('#root > *').first()).toBeVisible();
});
