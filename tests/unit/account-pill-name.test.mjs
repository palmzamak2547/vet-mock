// The account pill in the header (src/components/UserMenu.jsx), drawn by the real component.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { transformSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const sourceRoot = new URL('../../src/', import.meta.url).href;
registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith(sourceRoot) && url.endsWith('.jsx')) {
      const { code } = transformSync(readFileSync(new URL(url), 'utf8'), { loader: 'jsx', jsx: 'automatic', format: 'esm', sourcefile: url });
      return { format: 'module', shortCircuit: true, source: code };
    }
    return nextLoad(url, context);
  },
});
const { default: UserMenu } = await import('../../src/components/UserMenu.jsx');

const nameOf = (username) => {
  const html = renderToStaticMarkup(createElement(UserMenu, { profile: { username, avatar_emoji: '🐾' } }));
  const span = html.match(/<span class="vmx-usermenu-name"([^>]*)>([^<]*)<\/span>/);
  assert.ok(span, 'the name is drawn');
  return { attrs: span[1], text: span[2] };
};

const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');
const slot = css.match(/^\.vmx-usermenu-name \{([^}]*)\}/m)?.[1] || '';

test('a short name sits in the middle of its slot, which keeps its width', () => {
  const { text } = nameOf('palm');
  assert.equal(text, 'palm');
  assert.match(slot, /width: 100px/);
  assert.match(slot, /text-align: center/);
});

test('a long name cut by its slot is still shown whole on pointing at it', () => {
  const long = 'สมาชิกที่มีชื่อยาวมากจริงๆ';
  const { attrs } = nameOf(long);
  assert.match(slot, /text-overflow: ellipsis/);
  assert.ok(attrs.includes(`title="${long}"`));
});

test('the level in the menu is a scaled bar, never a width that is laid out again', () => {
  const menu = readFileSync(new URL('../../src/components/UserMenu.jsx', import.meta.url), 'utf8');
  assert.match(menu, /vmx-usermenu-level-bar" aria-hidden="true"><i style=\{\{ '--p': level\.pct \/ 100 \}\}/);
  assert.match(css, /^\.vmx-usermenu-level-bar i \{[^}]*transform: scaleX\(var\(--p, 0\)\)/m);
});
