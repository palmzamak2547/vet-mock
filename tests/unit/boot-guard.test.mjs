// The start-up guard stands in every page that starts an app (src/lib/family/boot-guard.js; what it does is
// tested in a browser by tests/e2e/lost-first-file.spec.js). A new site joins by its entry in the screen list.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformWithEsbuild } from 'vite';
import { SITES } from '../../scripts/lib/screens.mjs';
import { FILE, MARK, bootGuard } from '../../src/lib/family/boot-guard-plugin.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
const entries = [...Object.values(SITES).map((s) => path.join(s.dir, 'index.html')), 'atlas.html'];

test('every page that starts an app asks for the guard above the app, and its build answers', async () => {
  for (const file of entries) {
    const html = read(file); const dir = path.dirname(file);
    assert.ok(html.indexOf(MARK) > 0 && html.indexOf(MARK) < html.indexOf('<script type="module"'), `${file}: ${MARK} above the app's script`);
    assert.match(read(path.join(dir, 'vite.config.js')), /plugins: \[[^\n]*bootGuard\(\{ transform: transformWithEsbuild/, `${dir}/vite.config.js`);
    assert.match(html, /<div id="root">(<p data-boot|<\/div>)/, `${file}: the guard watches #root, and what the page writes there itself says so (data-boot)`);
  }
});

test('a site whose policy refuses code inside the page takes it as a file', async () => {
  for (const { dir } of Object.values(SITES)) {
    const policies = [...read(path.join(dir, 'vercel.json')).matchAll(/script-src ([^;"]*)/g)].map((m) => m[1]);
    const inline = /inline: true/.test(read(path.join(dir, 'vite.config.js')));
    assert.ok(policies.length, `${dir} has a policy`);
    assert.equal(inline, policies.some((p) => p.includes("'unsafe-inline'")), dir);
  }
  const { handler } = bootGuard({ transform: transformWithEsbuild }).transformIndexHtml;
  const page = `<head>${MARK}</head><body><script type="module" src="/a.js"></script></body>`;
  assert.match(await handler(page, { path: '/index.html' }), new RegExp(`<script src="/${FILE}"></script>`));
  await assert.rejects(() => handler(page.replace(MARK, ''), { path: '/index.html' }), /has to stand above/);
});

test('the guard reads on an old browser and stays small', async () => {
  const { handler } = bootGuard({ transform: transformWithEsbuild, inline: true }).transformIndexHtml;
  const html = await handler(`${MARK}<script type="module">`, { path: '/index.html' });
  const code = html.slice('<script>'.length, html.indexOf('</script>'));
  assert.ok(code.length < 4_000, `${code.length} characters`);
  assert.doesNotMatch(code, /=>|\bconst\b|\blet\b|`|\?\.|\?\?/);
  assert.match(code, /ลองใหม่/);
});
