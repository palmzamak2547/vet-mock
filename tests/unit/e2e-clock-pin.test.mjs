// STAB-CLOCK: the e2e suite reads one pinned calendar (tests/e2e/fixtures.js).
// Before this, specs imported @playwright/test directly and saw the real date,
// so a release could fail CI because a paper had started or a phase had ended:
// exam-scope on 23 Sep, four specs on every project on 26 Sep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vm from 'node:vm';

const E2E = resolve('tests/e2e');

test('every spec imports test and expect from the pinned fixtures', () => {
  const specs = readdirSync(E2E).filter((f) => /\.spec\.[cm]?js$/.test(f));
  assert.ok(specs.length > 20, 'the e2e folder was found');
  const direct = specs.filter((f) => /from\s+['"]@playwright\/test['"]/.test(readFileSync(join(E2E, f), 'utf8')));
  assert.deepEqual(direct, [], 'these specs bypass the pinned calendar');
  const unpinned = specs.filter((f) => {
    const src = readFileSync(join(E2E, f), 'utf8');
    return /\btest\s*\(/.test(src) && !/from\s+['"]\.\/fixtures\.js['"]/.test(src);
  });
  assert.deepEqual(unpinned, [], 'these specs define tests without the pinned fixtures');
});

test('only a spec that drives page.clock may opt out of the pinned calendar', () => {
  const specs = readdirSync(E2E).filter((f) => /\.spec\.[cm]?js$/.test(f));
  const loose = specs.filter((f) => {
    const src = readFileSync(join(E2E, f), 'utf8');
    return /pinCalendar:\s*false/.test(src) && !/page\.clock\./.test(src);
  });
  assert.deepEqual(loose, [], 'these specs read the real calendar without setting their own clock');
});

test('the fixtures pin an explicit instant and every project reads Bangkok time', () => {
  const fixtures = readFileSync(join(E2E, 'fixtures.js'), 'utf8');
  const pinned = fixtures.match(/PINNED_NOW = '([^']+)'/)?.[1];
  assert.ok(pinned && !Number.isNaN(Date.parse(pinned)), 'PINNED_NOW is a parseable instant');
  assert.match(pinned, /[+-]\d\d:\d\d$|Z$/, 'the instant carries its zone');
  assert.match(fixtures, /context\.addInitScript\(installPinnedCalendar/);
  const config = readFileSync(resolve('playwright.config.js'), 'utf8');
  assert.match(config, /timezoneId: 'Asia\/Bangkok'/);
});

// Two documents of one context, the second opened 200 ms after the first: what the first one wrote down is past.
// Both sides read this machine's clock from a realm of its own: scripts/unit-clock-windows.mjs moves the Date of
// the main one, and `since` read there lay minutes away from the pages' time (red on main every night from 17:05 UTC).
test('the pinned clock runs on from one page to the next', async () => {
  const src = readFileSync(join(E2E, 'fixtures.js'), 'utf8');
  const install = src.match(/export (function installPinnedCalendar\([\s\S]*?\n\})/)[1];
  const args = src.match(/addInitScript\(installPinnedCalendar, (\{.*?\})\);/)[1];
  const given = vm.runInNewContext(`(${args})`, { PINNED_NOW: '2026-09-25T18:15:00+07:00' });
  const open = () => vm.runInNewContext(`(${install})(${JSON.stringify(given)}); Date.now()`, {});
  const first = open();
  await new Promise((done) => { setTimeout(done, 200); });
  const second = open();
  assert.ok(second - first >= 190 && second - first < 5_000, `the second page reads ${second - first} ms after the first`);
  assert.ok(Math.abs(first - Date.parse('2026-09-25T18:15:00+07:00')) < 5_000, 'and the calendar still starts at the pin');
});
