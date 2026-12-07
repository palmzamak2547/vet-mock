import { test, expect } from './fixtures.js';

// /wiki/<subject> opened the plain /wiki index and dropped the subject
// (screens hunt, 11 Nov 2026). It now opens the index at that subject and keeps
// its address; an unknown subject still falls back to the index.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.route(/(^|\/)Mochi\.jsx$/, route => route.fulfill({ contentType: 'application/javascript', body: 'export default function Mochi() { return null; }' }));
});

test('a subject address opens the wiki index at that subject and keeps the address', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('vmx-wiki-q', 'no-matching-wiki-topic'));
  await page.goto('/wiki/com5');
  const section = page.locator('#wiki-subject-com5');
  await expect(page.getByRole('searchbox', { name: 'ค้นหาในวิกิ' })).toHaveValue('');
  await expect(section).toBeVisible();
  await expect(section).toBeInViewport();
  await expect(page).toHaveURL(/\/wiki\/com5$/);
});

test('Back from an article restores its addressed subject and Forward reopens the article', async ({ page }) => {
  await page.goto('/wiki/com5');
  const section = page.locator('#wiki-subject-com5');
  await section.locator('.vw-topic').first().click();
  await expect(page.locator('.vw-article')).toBeVisible();
  const article = page.url();
  await page.goBack();
  await expect(page).toHaveURL(/\/wiki\/com5$/);
  await expect(section.getByRole('button', { expanded: true })).toBeVisible();
  await expect(section).toBeInViewport();
  await page.goForward();
  await expect(page).toHaveURL(article);
  await expect(page.locator('.vw-article')).toBeVisible();
});

test('a search survives reload on its own index without replacing the plain wiki search', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'ค้นหาในวิกิ' });
  await page.goto('/wiki');
  await search.fill('rabies');
  await page.reload();
  await expect(search).toHaveValue('rabies');
  await page.goto('/wiki/com5');
  await expect(search).toHaveValue('');
  await search.fill('vaccine');
  await page.reload();
  await expect(search).toHaveValue('vaccine');
  await page.goto('/wiki');
  await expect(search).toHaveValue('rabies');
});

test('an unknown subject falls back to the plain index', async ({ page }) => {
  await page.goto('/wiki/no-such-subject');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('VetWiki');
  await expect(page).toHaveURL(/\/wiki$/);
});
