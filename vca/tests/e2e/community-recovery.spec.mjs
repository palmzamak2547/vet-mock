import { test, expect } from './fixtures.mjs';
import { resolve } from 'node:path';
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const now = (n = 0) => new Date(Date.now() - n * 1000).toISOString();
    const id = '00000000-0000-4000-8000-00000000d3e0';
    const posts = Array.from({ length: 25 }, (_, i) => ({
      id: 'abcdefab' + i,
      author_id: id,
      kind: i === 24 ? 'tip' : 'question',
      domain: 'ruminant',
      title: i === 24 ? 'Fixture tip' : 'Fixture question ' + i,
      body: 'Body',
      comment_count: i === 0 ? 1 : 0,
      last_activity_at: now(i),
      created_at: now(i),
    }));
    sessionStorage.setItem(
      'vca:demo:community:v1',
      JSON.stringify({
        people: [{ user_id: id, handle: 'test_audit', display_name: 'QA Audit', avatar: '🐶', tone: 'verd' }],
        posts: [
          ...posts,
          {
            ...posts[0],
            id: 'abcdefab99',
            title: 'Picture',
            media: [{ path: 'fixture', kind: 'image', w: 512, h: 512 }],
          },
        ],
        comments: [
          {
            id: 'comment1',
            post_id: 'abcdefab0',
            author_id: id,
            body: 'Fixture existing comment',
            created_at: now(),
          },
        ],
        likes: [],
        rooms: [{ id: 'room-lobby', kind: 'open', slug: 'lobby', last_message_at: now() }],
        members: [],
        messages: Array.from({ length: 60 }, (_, i) => ({
          id: i + 1,
          room_id: 'room-lobby',
          author_id: id,
          body: 'Message ' + (i + 1),
          created_at: now(60 - i),
        })),
        blocks: [],
        reports: [],
        session: { user: { id, email: 'audit@example.invalid', name: 'QA Audit' } },
        nextId: 61,
      }),
    );
  });
});
test('08 reload a numbered draft', async ({ page }) => {
  await page.goto('/community/new');
  const title = page.getByRole('textbox', { name: /หัวข้อ/ });
  const body = page.getByRole('textbox', { name: /รายละเอียด/ });
  await title.fill('Draft for a question');
  await body.fill('Text expected to stay after reloading');
  await page.getByPlaceholder('เลขข้อ').fill('123');
  await page.getByText('เก็บร่างไว้ในเครื่องนี้แล้ว').waitFor();
  await page.reload();
  await title.waitFor();

  await expect(title).toHaveValue('Draft for a question');
  await expect(body).toHaveValue('Text expected to stay after reloading');
  await expect(page.getByPlaceholder('เลขข้อ')).toHaveValue('123');
});
test('09 ignore late pages after changing domain', async ({ page }) => {
  await page.goto('/community?kind=question');
  const more = page.getByRole('button', { name: 'ดูกระทู้ก่อนหน้า' });
  await more.waitFor();
  await page.evaluate(async () => {
    const { board } = await import('/src/online/demo.js');
    const original = board.list;
    let done;
    const hold = new Promise((r) => {
      done = r;
    });
    window.releaseCommunityAudit = done;
    board.list = async (params) => {
      if (params.before) {
        window.olderCommunityAudit = true;
        await hold;
      }
      const rows = await original(params);
      if (params.before) window.finished = true;
      return rows;
    };
  });
  await more.click();
  await page.waitForFunction(() => window.olderCommunityAudit);
  await page.locator('select').selectOption('equine');
  await page.getByText('ยังไม่มีกระทู้ในตัวกรองนี้').waitFor();
  await page.evaluate(() => window.releaseCommunityAudit());

  await page.waitForFunction(() => window.finished);
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  await expect(page.locator('a.post-card')).toHaveCount(0);
});
test('10 retry chat history', async ({ page }) => {
  await page.goto('/chat/lobby');
  const history = page.getByRole('button', { name: 'ข้อความก่อนหน้า' });
  await history.waitFor();
  await page.evaluate(async () => {
    const { chat } = await import('/src/online/demo.js');
    const original = chat.messages;
    chat.messages = (id, params) =>
      params?.before
        ? ((chat.messages = original), Promise.reject(new Error('fixture offline once')))
        : original(id, params);
  });
  await history.click();

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('.msg')).toHaveCount(50);
  await history.click();
  await expect(page.locator('.msg')).toHaveCount(60);
});
test('11 retry thread replies', async ({ page }) => {
  await page.goto('/community');
  await page.getByText('Fixture question 0', { exact: true }).waitFor();
  await page.evaluate(async () => {
    const { board } = await import('/src/online/demo.js');
    const original = board.comments;
    board.comments = () => {
      board.comments = original;
      throw new Error('offline');
    };
  });
  await page.getByText('Fixture question 0', { exact: true }).click();

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('ยังไม่มีคำตอบ')).toHaveCount(0);
  await page.getByRole('button', { name: 'ลองใหม่' }).click();
  await expect(page.locator('.cmt-body')).toHaveText('Fixture existing comment');
  await page.evaluate(async () => {
    const { board } = await import('/src/online/demo.js');
    await board.comment('abcdefab0', 'Live reply after retry');
  });
  await expect(page.locator('.cmt-body')).toHaveText(['Fixture existing comment', 'Live reply after retry']);
});
test('12 protect attachments during publish', async ({ page }) => {
  await page.goto('/community/new');
  const form = page.locator('.compose-form');
  await form.getByRole('textbox', { name: /หัวข้อ/ }).fill('Fixture pending image post');
  await form.getByRole('textbox', { name: /รายละเอียด/ }).fill('Fixture image should stay after posting');
  await form.locator('input[type=file]').setInputFiles(resolve('public/icons/icon-512.png'));
  await form.locator('.tray-item.is-ready').waitFor();
  await page.evaluate(async () => {
    const b = await import('/src/online/demo.js');
    const { board, media } = b;
    const original = board.create;
    let release;
    const hold = new Promise((r) => {
      release = r;
    });
    window.releaseSubmitAudit = release;
    board.create = async (fields) => {
      window.delayedSubmitAudit = fields;
      await hold;
      return original(fields);
    };
    const discard = media.discard;
    media.discard = async (paths) => {
      window.discardedSubmitAudit = paths;
      return discard(paths);
    };
  });
  await form.locator('button[type=submit]').click();
  await page.waitForFunction(() => window.delayedSubmitAudit);

  await expect(form.getByText('ยกเลิก')).toBeDisabled();
  await page.evaluate(() => window.releaseSubmitAudit());
  await expect(page.locator('.thread-title')).toHaveText('Fixture pending image post');
  await expect(page.getByRole('button', { name: 'ดูรูปเต็มจอ' })).toBeVisible();
  expect(await page.evaluate(() => window.discardedSubmitAudit)).toBeUndefined();
});
test('15 cycle focus inside expanded picture', async ({ page }) => {
  await page.goto('/community');
  await page.getByText('Picture', { exact: true }).waitFor();
  await page.evaluate(async () => {
    const { media } = await import('/src/online/demo.js');
    const original = media.url;
    media.url = (path) => (path === 'fixture' ? '/icons/icon-512.png' : original(path));
  });
  await page.getByText('Picture', { exact: true }).click();
  await page.getByRole('button', { name: 'ดูรูปเต็มจอ' }).focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'ภาพขยาย' });
  await sheet.locator('.pic-sheet-layer > img').last().waitFor();

  for (const key of ['Tab', 'Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'ดูรูปเต็มจอ' })).toBeFocused();
});
test('12 release a removed attachment even if its upload completes late', async ({ page }) => {
  await page.goto('/community/new');
  const form = page.locator('.compose-form');
  await expect(form).toBeVisible();
  await page.evaluate(async () => {
    const { media } = await import('/src/online/demo.js');
    const upload = media.upload;
    const discard = media.discard;
    media.upload = async (...args) => {
      const path = await upload(...args);
      await new Promise((resolve) => { window.finishUpload = resolve; });
      return path;
    };
    media.discard = (paths) => {
      window.discarded = paths;
      return discard(paths);
    };
  });
  await form.locator('input[type=file]').setInputFiles(resolve('public/icons/icon-512.png'));
  await page.waitForFunction(() => Boolean(window.finishUpload));
  await form.locator('.tray-x').click();
  await page.evaluate(() => window.finishUpload());
  await expect.poll(() => page.evaluate(() => window.discarded?.length)).toBe(1);
  await expect(form.locator('.tray-item')).toHaveCount(0);
});

test('12 clean up after a definite server rejection when the author has left', async ({ page }) => {
  await page.goto('/community/new');
  const form = page.locator('.compose-form');
  await form.getByLabel('หัวข้อ').fill('Image rejected');
  await form.getByLabel('รายละเอียด').fill('Keep this draft');
  await form.locator('input[type=file]').setInputFiles(resolve('public/icons/icon-512.png'));
  await form.locator('.tray-item.is-ready').waitFor();
  await page.evaluate(async () => {
    const { board, media } = await import('/src/online/demo.js');
    board.create = async () => {
      await new Promise((resolve) => { window.finishPublish = resolve; });
      throw Object.assign(new Error('constraint failed'), { code: '23514' });
    };
    const discard = media.discard;
    media.discard = (paths) => {
      window.discarded = paths;
      return discard(paths);
    };
  });
  await form.locator('button[type=submit]').click();
  await page.waitForFunction(() => Boolean(window.finishPublish));
  await page.locator('.compose .crumbs a').click();
  await expect(page.locator('.board')).toBeVisible();
  expect(await page.evaluate(() => window.discarded)).toBeUndefined();
  await page.evaluate(() => window.finishPublish());
  await expect.poll(() => page.evaluate(() => window.discarded?.length)).toBe(1);
  await page.goto('/community/new');
  await expect(form.getByLabel('หัวข้อ')).toHaveValue('Image rejected');
});
