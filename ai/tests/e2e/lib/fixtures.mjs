// A student of the faculty on ai.vetmock.com, with the model's answer in the test's hands.
import { test as base, expect } from '@playwright/test';
import { AI, ANSWER, FILES, QUIZ, SOURCES } from '../../../../tests/e2e/lib/ai-site.js';

export { expect, ANSWER, FILES, QUIZ, SOURCES };

// Runs in the page: `window.__answer` writes the answer piece by piece, as the model does.
function answerByHand() {
  const real = window.fetch;
  const asked = [];
  let out = null;
  window.__answer = {
    asked,
    say(event, data) { out.enqueue(new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); },
    end() { out.close(); },
  };
  window.fetch = async (input, init = {}) => {
    const url = String(input?.url || input);
    if (!/\/api\/ai-chat$/.test(url) || init.method !== 'POST') return real(input, init);
    asked.push(JSON.parse(init.body));
    const body = new ReadableStream({ start(c) { out = c; } });
    init.signal?.addEventListener('abort', () => { try { out.error(new DOMException('stopped', 'AbortError')); } catch { /* it had ended */ } });
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
  };
}

export const test = base.extend({
  as: ['student', { option: true }],
  byHand: [false, { option: true }],
  // What the server does with a question: `ask`, `quiz` or `fail`. `asked` is every question it got.
  server: async ({ context, baseURL, as, byHand }, use) => {
    const server = await AI.open(context, { origin: new URL(baseURL).origin, as });
    server.asked = [];
    context.on('request', (r) => { if (r.method() === 'POST' && /\/api\/ai-chat$/.test(r.url())) server.asked.push(r.postDataJSON()); });
    if (byHand) await context.addInitScript(answerByHand);
    await use(server);
  },
  // The site, open. A test that throws in the page fails, whatever it was looking at.
  site: async ({ page, server }, use) => {
    const thrown = [];
    page.on('pageerror', (e) => thrown.push(e.message));
    await page.goto('/');
    await use({ page, server });
    expect(thrown, 'errors thrown in the page').toEqual([]);
  },
});

export async function ask(page, text) {
  await page.locator('#composer-input').fill(text);
  await page.getByRole('button', { name: 'ส่ง', exact: true }).click();
}
export const pastChats = (page) => page.getByRole('dialog', { name: 'ประวัติ' });
export async function openPastChats(page) {
  await page.getByRole('button', { name: 'ประวัติ' }).click();
  await expect(pastChats(page)).toBeVisible();
}
