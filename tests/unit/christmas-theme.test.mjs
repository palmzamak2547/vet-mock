// ============================================================
// christmas-theme.test.mjs — seasonal logic, token separation, WCAG AA contrast
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SEASON_CHRISTMAS,
  SEASON_OFF,
  SEASON_PREF_AUTO,
  bangkokDateParts,
  effectiveSeason,
  isChristmasWindow,
  readSeasonQuery,
} from '../../src/lib/seasonal-theme.js';
import { christmasCountdown } from '../../src/lib/christmas-countdown.js';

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

// ── Countdown ─────────────────────────────────────────────────
test('christmasCountdown computes upcoming, christmas-day, and after states in Bangkok time', () => {
  const before = christmasCountdown(new Date('2026-12-23T22:30:15+07:00'));
  assert.equal(before.state, 'upcoming');
  assert.equal(before.days, 1);
  assert.equal(before.hours, 1);
  assert.equal(before.minutes, 29);
  assert.equal(before.seconds, 45);

  const day = christmasCountdown(new Date('2026-12-25T09:00:00+07:00'));
  assert.equal(day.state, 'christmas-day');
  assert.equal(day.days, 0);

  const after = christmasCountdown(new Date('2026-12-26T09:00:00+07:00'));
  assert.equal(after.state, 'after');
});

// ── Token separation & WCAG AA contrast ───────────────────────
const mainCss = read('src/styles.css');
const appSrc = read('src/App.jsx');
const tokensCss = read('src/themes/christmas/tokens.css');
const surfacesCss = read('src/themes/christmas/surfaces.css');
const cartoonSrc = read('src/components/christmas/ChristmasCartoonArt.jsx');
const snowSrc = read('src/components/christmas/ChristmasSnow.jsx');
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
      '--xmas-pine-text',
      '--xmas-gold-text',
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
      ['--xmas-pine-text', '--xmas-pine'],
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
      ['--xmas-crimson-on', '--xmas-crimson'],
      ['--xmas-pine-on', '--xmas-pine'],
      ['--clr-ink', '--clr-sage-soft'],
      ['--clr-ink', '--clr-gold-soft'],
      ['--clr-ink', '--xmas-pine-soft'],
      ['--clr-ink', '--xmas-gold-soft'],
      ['--clr-right-text', '--clr-right-soft'],
      ['--clr-part-text', '--clr-part-soft'],
      ['--clr-rose-soft-text', '--clr-rose-soft'],
    ]) {
      const r = contrast(c(fgTok), c(bgTok));
      assert.ok(r >= 4.5, `${modeName} ${fgTok} on ${bgTok}: ${r.toFixed(2)}:1`);
    }
  }
});

test('CSS animations for snow and Santa use compositor-only keyframes with reduced-motion guards', () => {
  const cleanSurfaces = surfacesCss.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(cleanSurfaces, /@keyframes xmas-snow-fall\b/);
  assert.match(cleanSurfaces, /@keyframes xmas-santa-glide\b/);
  assert.doesNotMatch(cleanSurfaces, /\binfinite\b/);
  assert.match(cleanSurfaces, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(cleanSurfaces, /data-vmx-motion="quiet"/);
  assert.match(cleanSurfaces, /\.vmx-xmas-snow-layer/);
  assert.match(cleanSurfaces, /\.vmx-xmas-santa-flight/);
  assert.match(snowSrc, /vmx-xmas-snow-layer/);
  assert.match(snowSrc, /SnowflakeSvg/);
});

test('cartoon SVG library exports all characters and reads tokens without hardcoded hexes', () => {
  for (const name of ['ChristmasSceneSvg', 'SantaSleighSvg', 'ReindeerSvg', 'SnowmanSvg', 'SnowflakeSvg', 'HollyBadgeSvg']) {
    assert.match(cartoonSrc, new RegExp(`export function ${name}\\(`));
  }
  assert.doesNotMatch(cartoonSrc, /#[0-9a-fA-F]{3,6}\b/);
  assert.match(cartoonSrc, /var\(--xmas-svg-/);
});

test('Sidebar surfaces subtle Christmas icons only when season is christmas', () => {
  assert.match(sidebarSrc, /season === 'christmas'/);
  assert.match(sidebarSrc, /name="pine"/);
  assert.match(sidebarSrc, /name="bell"/);
  assert.match(sidebarSrc, /name="snowflake"/);
});

test('Christmas CSS tokens and surfaces stay off the static boot path and load lazily when active', () => {
  assert.doesNotMatch(appSrc, /^\s*import\s+['"][^'"]*themes\/christmas\/(?:tokens|surfaces)\.css['"]/m);
  for (const rel of [
    'src/components/christmas/ChristmasHeroBanner.jsx',
    'src/components/christmas/ChristmasResultGreeting.jsx',
    'src/components/christmas/ChristmasSnow.jsx',
    'src/components/christmas/ChristmasWelcomePopup.jsx',
  ]) {
    const src = read(rel);
    const tokensIdx = src.indexOf("import '../../themes/christmas/tokens.css';");
    const surfacesIdx = src.indexOf("import '../../themes/christmas/surfaces.css';");
    assert.ok(tokensIdx >= 0, `${rel} must import tokens.css`);
    assert.ok(surfacesIdx > tokensIdx, `${rel} must import tokens.css before surfaces.css`);
  }
  assert.match(appSrc, /if\s*\(\s*season\s*===\s*SEASON_CHRISTMAS\s*\)\s*\{[\s\S]*?loadChristmasSnow\(\)\.catch\(/);
});
