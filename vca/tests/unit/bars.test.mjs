// A phone's bars float over the page: what goes by under them must not be read through. The set-up bar of a mock
// exam was glass at 58%, and the choices under it stood between its own words until 5.375.4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/styles/components.css', import.meta.url), 'utf8');

test('the phone bars are all but solid', () => {
  for (const name of ['.tabbar {', '.glass:is(.run-bar, .run-actions, .bank-tools, .builder-sum) {']) {
    const rule = css.slice(css.indexOf(`\n  ${name}`)).split('}')[0];
    const solid = /color-mix\(in srgb, var\(--glass-solid\) (\d+)%, transparent\)/.exec(rule);
    assert.ok(solid && Number(solid[1]) >= 95, name);
  }
});
