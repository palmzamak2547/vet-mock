// Icons are line drawings from NavIcon (docs/rules/design.md). A picture emoji in a component draws in the phone's
// own colours, differs between an iPhone and an Android, and is read out by a screen reader in the middle of a label.
// They were taken out page by page, and every round found a few more: this reads all of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const PICTURE = /[\u{1F000}-\u{1FAFF}\u2600-\u2712\u2716\u2728-\u2757\u2763-\u27BF\u2B00-\u2BFF\u231A\u231B\u2328\u23E9-\u23FA]/u;

// Not icons: an account's own picture is an emoji the student chose; the game's canvas and Mochi draw one only when
// their own picture cannot be had; `richtext` lists the marks it turns into line icons; a developer's panel.
const NOT_ICONS = {
  'src/components/HeaderBar.jsx': /avatar_emoji/,
  'src/components/OfflineGame.jsx': /OBSTACLES|^\s*'.{1,3}': '|pk\.type|pickups\.push|fillText/u,
  'src/lib/richtext.jsx': /TOKEN_RE|^\s*'.{1,2}':/u,
  'src/views/AdminView.jsx': /avatar|aria-hidden/,
  'src/views/DashboardView.jsx': /rate\(|return v < T|thresholds/,
};
const FALLBACK = /fallback="[^"]+"/u;

const jsx = (dir) => readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((e) => {
  const rel = `${dir}/${e.name}`;
  return e.isDirectory() ? jsx(rel) : /\.jsx$/.test(e.name) ? [rel] : [];
});

export function picturesIn(source, allowed) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1)).replace(/(^|[^:'"`])\/\/[^\n]*/gm, '$1');
  return code.split('\n').flatMap((line, i) => {
    const rest = line.replace(FALLBACK, '');
    return PICTURE.test(rest) && !allowed?.test(line) ? [`${i + 1}: ${line.trim().slice(0, 80)}`] : [];
  });
}

test('no component draws a picture emoji as an icon', () => {
  const found = jsx('src').flatMap((file) => picturesIn(readFileSync(new URL(file, ROOT), 'utf8'), NOT_ICONS[file]).map((at) => `${file}:${at}`));
  assert.deepEqual(found, [], 'use <NavIcon name="…" /> (names in src/components/NavIcon.jsx)');
});

test('the reader sees an emoji in the code and not in a comment', () => {
  assert.equal(picturesIn('<b>🗑 ล้าง</b> // 🗑\n/* 🗑 */\n<Mochi fallback="🎙" />').length, 1);
});
