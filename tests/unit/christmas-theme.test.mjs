// ============================================================
// christmas-theme.test.mjs — seasonal logic, token separation, WCAG AA contrast
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  SEASON_CHRISTMAS,
  SEASON_OFF,
  SEASON_PREF_AUTO,
  bangkokDateParts,
  effectiveSeason,
  isChristmasWindow,
  readSeasonQuery,
} from '../../src/lib/seasonal-theme.js';
import { BULBS, bulbsLit, winterDay, winterWords } from '../../src/lib/winter-night.js';
import { PHONE, WIDE } from '../../src/components/christmas/winter-bulbs.js';

const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// ── Date window (Asia/Bangkok, Dec 1–26) ──────────────────────
test('isChristmasWindow matches Dec 1 through Dec 26 in Asia/Bangkok', () => {
  assert.equal(isChristmasWindow(new Date('2026-11-30T23:59:00+07:00')), false, 'Nov 30 Bangkok is outside');
  assert.equal(isChristmasWindow(new Date('2026-12-01T00:00:00+07:00')), true, 'Dec 1 Bangkok starts window');
  assert.equal(isChristmasWindow(new Date('2026-12-25T12:00:00+07:00')), true, 'Dec 25 is inside');
  assert.equal(isChristmasWindow(new Date('2026-12-26T23:59:00+07:00')), true, 'Dec 26 is inside');
  assert.equal(isChristmasWindow(new Date('2026-12-27T00:00:00+07:00')), false, 'Dec 27 ends window');

  // UTC boundary checks (UTC+7 crosses midnight at 17:00 UTC the previous day)
  assert.equal(isChristmasWindow(new Date('2026-11-30T17:01:00Z')), true, '17:01 UTC Nov 30 is 00:01 Dec 1 in Bangkok');
  assert.equal(isChristmasWindow(new Date('2026-12-26T17:01:00Z')), false, '17:01 UTC Dec 26 is 00:01 Dec 27 in Bangkok');
  assert.deepEqual(bangkokDateParts(new Date('2026-11-30T17:01:00Z')), { year: 2026, month: 12, day: 1 });
});

// ── Preference & query override ───────────────────────────────
test('effectiveSeason respects auto window, user preference, and URL override', () => {
  const inWin = new Date('2026-12-10T10:00:00+07:00');
  const outWin = new Date('2026-08-15T10:00:00+07:00');

  assert.equal(effectiveSeason(SEASON_PREF_AUTO, { now: inWin }), 'christmas');
  assert.equal(effectiveSeason(SEASON_PREF_AUTO, { now: outWin }), 'default');
  assert.equal(effectiveSeason(SEASON_CHRISTMAS, { now: outWin }), 'christmas');
  assert.equal(effectiveSeason(SEASON_OFF, { now: inWin }), 'default');

  assert.equal(readSeasonQuery('?season=christmas'), 'christmas');
  assert.equal(readSeasonQuery('?season=off'), 'off');
  assert.equal(readSeasonQuery('?season=other'), null);

  assert.equal(effectiveSeason(SEASON_OFF, { now: outWin, queryOverride: 'christmas' }), 'christmas');
  assert.equal(effectiveSeason(SEASON_CHRISTMAS, { now: inWin, queryOverride: 'off' }), 'default');
});

// ── Token separation & WCAG AA contrast ───────────────────────
const mainCss = read('src/styles.css');
const appSrc = read('src/App.jsx');
const tokensCss = read('src/themes/christmas/tokens.css');
const surfacesCss = read('src/themes/christmas/surfaces.css');
const sidebarSrc = read('src/components/Sidebar.jsx');

function parseBlock(css, marker) {
  const at = css.indexOf(marker);
  assert.ok(at >= 0, `missing CSS block: ${marker}`);
  const open = css.indexOf('{', at);
  const close = css.indexOf('\n}', open);
  const body = css.slice(open + 1, close).replace(/\/\*[\s\S]*?\*\//g, '');
  return Object.fromEntries(
    [...body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)].map((m) => [m[1], m[2].trim()]),
  );
}

const hexToRgb = (h) => {
  let s = h.slice(1);
  if (s.length === 3) s = [...s].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};
const lin = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = (rgb) => {
  const [r, g, b] = rgb.map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (fg, bg) => {
  const x = lum(fg);
  const y = lum(bg);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const mixRgb = (a, s, f) => a.map((v, i) => Math.round(v * f + s[i] * (1 - f)));

function resolveColor(val, tokens, depth = 0) {
  assert.ok(depth < 8, `token cycle: ${val}`);
  const v = String(val).trim();
  const varMatch = v.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (varMatch) return resolveColor(tokens[varMatch[1]], tokens, depth + 1);
  assert.match(v, /^#[0-9a-f]{3,6}$/i, `expected hex token value, got ${v}`);
  return hexToRgb(v);
}

const resolveHex = (val, tokens) => `#${resolveColor(val, tokens).map((v) => v.toString(16).padStart(2, '0')).join('')}`;

test('Christmas tokens live strictly outside src/styles.css and never touch verdict tokens', () => {
  assert.doesNotMatch(mainCss, /data-season="christmas"/);
  assert.doesNotMatch(mainCss, /--xmas-/);
  const stripped = tokensCss.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(stripped, /--clr-(right|part|rose)/);
});

test('every Christmas light and dark token pair clears WCAG AA 4.5:1 (base, tinted, and verdicts)', () => {
  const baseLight = parseBlock(mainCss, ':root, [data-theme="light"] {');
  const baseDark = { ...baseLight, ...parseBlock(mainCss, '[data-theme="dark"] {') };
  const rootXmas = parseBlock(tokensCss, ':root {');
  const xmasLight = {
    ...baseLight,
    ...rootXmas,
    ...parseBlock(tokensCss, ':root[data-season="christmas"],'),
  };
  const xmasDark = {
    ...baseDark,
    ...rootXmas,
    ...parseBlock(tokensCss, '[data-theme="dark"][data-season="christmas"],'),
  };

  for (const [modeName, t] of [['light', xmasLight], ['dark', xmasDark]]) {
    const c = (name) => resolveColor(t[name], t);
    const surfaces = [
      ['bg', c('--clr-bg')],
      ['surface', c('--clr-surface')],
      ['surface-2', c('--clr-surface-2')],
    ];
    const textTokens = [
      '--clr-ink',
      '--clr-ink-soft',
      '--clr-sage-text',
      '--clr-gold-text',
      '--clr-right-text',
      '--clr-part-text',
      '--clr-rose-text',
      '--clr-ocean-text',
      '--clr-plum-text',
    ];
    for (const tok of textTokens) {
      for (const [sName, sRgb] of surfaces) {
        const r = contrast(c(tok), sRgb);
        assert.ok(r >= 4.5, `${modeName} ${tok} on ${sName}: ${r.toFixed(2)}:1`);
      }
    }

    for (const [textTok, accentTok] of [
      ['--clr-sage-text', '--clr-sage'],
      ['--clr-gold-text', '--clr-gold'],
    ]) {
      for (const frac of [0.10, 0.12]) {
        for (const baseSurf of ['--clr-surface', '--clr-surface-2']) {
          const tinted = mixRgb(c(accentTok), c(baseSurf), frac);
          const r = contrast(c(textTok), tinted);
          assert.ok(r >= 4.5, `${modeName} ${textTok} on ${frac * 100}% tinted ${baseSurf}: ${r.toFixed(2)}:1`);
        }
      }
    }

    for (const [fgTok, bgTok] of [
      ['--clr-sage-on', '--clr-sage'],
      ['--vmx-color-learning-on', '--vmx-color-learning'],
      ['--clr-gold-on', '--clr-gold'],
      ['--clr-ink', '--clr-sage-soft'],
      ['--clr-ink', '--clr-gold-soft'],
      ['--clr-right-text', '--clr-right-soft'],
      ['--clr-part-text', '--clr-part-soft'],
      ['--clr-rose-soft-text', '--clr-rose-soft'],
    ]) {
      const r = contrast(c(fgTok), c(bgTok));
      assert.ok(r >= 4.5, `${modeName} ${fgTok} on ${bgTok}: ${r.toFixed(2)}:1`);
    }
  }
});

// Until 5.349.0 the season's accent was a crimson 6 degrees of hue from the colour of a wrong answer: a red button
// stood under a red "not this one".
test('the colour to press is not the colour of a wrong answer', () => {
  const hue = (hex) => {
    const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
    const max = Math.max(r, g, b); const d = max - Math.min(r, g, b);
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const main = { light: parseBlock(mainCss, ':root, [data-theme="light"] {'), dark: parseBlock(mainCss, '[data-theme="dark"] {') };
  const season = { light: parseBlock(tokensCss, ':root[data-season="christmas"],'), dark: parseBlock(tokensCss, '[data-theme="dark"][data-season="christmas"],') };
  for (const mode of ['light', 'dark']) {
    const wrong = hue(resolveHex(main[mode]['--clr-rose'], main[mode]));
    for (const token of ['--clr-sage', '--vmx-color-learning', '--clr-gold']) {
      const gap = Math.abs(hue(season[mode][token]) - wrong);
      assert.ok(Math.min(gap, 360 - gap) >= 30, `${mode} ${token} ${season[mode][token]} is ${Math.min(gap, 360 - gap).toFixed(0)} degrees from the colour of a wrong answer`);
    }
  }
});

test('the winter picture moves only transform and opacity, ends by itself, and stands still for those who ask', () => {
  const css = surfacesCss.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /\binfinite\b/);
  const frames = [...css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})+)\s*\}/g)].map((m) => m[1]);
  assert.equal(frames.length, 3);
  for (const body of frames) for (const [, property] of body.matchAll(/([a-z-]+)\s*:/g)) assert.match(property, /^(transform|opacity)$/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^@]*\.vmx-night-snow \{ display: none; \}/);
  assert.match(css, /data-vmx-motion="quiet"[^{]*\.vmx-night-snow \{ display: none; \}/);
  assert.doesNotMatch(css, /filter:|box-shadow:/, 'the lights are gradients: a filter or a shadow is painted again on every frame');
});

test('nothing of the season is drawn over a page: one picture, no snow over the words', () => {
  assert.doesNotMatch(appSrc, /ChristmasSnow|ChristmasWelcomePopup/);
  assert.deepEqual(readdirSync(new URL('../../src/components/christmas/', import.meta.url)).sort(), ['ChristmasResultGreeting.jsx', 'WinterNight.jsx', 'WinterTree.jsx', 'winter-bulbs.js']);
  assert.match(sidebarSrc, /season === 'christmas'/);
  assert.equal((sidebarSrc.match(/season === 'christmas'/g) || []).length, 1, 'one small pine by the logo');
});

test('one bulb for every question of the day, and the words say the same number', () => {
  assert.equal(PHONE.bulbs.length, BULBS);
  assert.equal(WIDE.bulbs.length, BULBS);
  for (const map of [PHONE, WIDE]) for (const [x, y] of [map.star, ...map.bulbs]) assert.ok(x > 0 && x < 100 && y > 0 && y < 100);
  assert.deepEqual([0, 1, 11, 24, 90, -3, null, 'x'].map(bulbsLit), [0, 1, 11, 24, 24, 0, 0, 0]);
  const now = new Date('2026-12-24T10:00:00+07:00');
  assert.deepEqual(winterWords({ count: 0, now }), { title: 'สุขสันต์คริสต์มาสอีฟ', line: 'ทำหนึ่งข้อ ไฟบนต้นไม้ติดหนึ่งดวง' });
  assert.equal(winterWords({ count: 11, now }).line, 'วันนี้ 11 ข้อ ไฟติดแล้ว 11 ดวง');
  assert.equal(winterWords({ count: 30, now }).line, 'วันนี้ 30 ข้อ ไฟติดครบทั้งต้น');
  assert.equal(winterWords({ now: new Date('2026-12-10T10:00:00+07:00') }).title, 'อีก 15 วันถึงคริสต์มาส');
  assert.equal(winterWords({ now: new Date('2026-12-25T00:30:00+07:00') }).title, 'สุขสันต์วันคริสต์มาส');
  assert.equal(winterWords({ now: new Date('2026-12-26T12:00:00+07:00') }).title, 'ส่งท้ายคริสต์มาส');
  assert.equal(winterWords({ now: new Date('2026-08-01T12:00:00+07:00') }).title, 'คืนหิมะตก');
  assert.deepEqual(winterDay(new Date('2026-12-23T23:59:00+07:00')), { day: 'before', left: 2 });
});

test('Christmas CSS tokens and surfaces stay off the static boot path and load lazily when active', () => {
  assert.doesNotMatch(appSrc, /^\s*import\s+['"][^'"]*themes\/christmas/m);
  assert.match(read('src/themes/christmas/index.js'), /import '\.\/tokens\.css';\nimport '\.\/surfaces\.css';/);
  for (const rel of ['src/components/christmas/WinterNight.jsx', 'src/components/christmas/ChristmasResultGreeting.jsx']) {
    assert.match(read(rel), /import '\.\.\/\.\.\/themes\/christmas\/index\.js';/);
  }
  assert.match(appSrc, /if\s*\(\s*season\s*===\s*SEASON_CHRISTMAS\s*\)\s*\{[\s\S]*?loadChristmasTheme\(\)\.catch\(/);
});
