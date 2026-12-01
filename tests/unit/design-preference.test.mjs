import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import postcss from 'postcss';
import UI_EN from '../../src/data/ui-en.js';
import { chooseDesign, followDesignStorage, readDesign, subscribeDesign } from '../../src/lib/design-preference.js';
import { canStartViewTransition } from '../../src/lib/view-transition.js';

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const shell = postcss.parse(read('src/styles-glass-shell.css'));
const sheet = postcss.parse(read('src/styles-glass.css'));
const scope = ':root[data-design="glass"]';
const picker = read('src/components/ThemePicker.jsx');
const exam = read('src/views/ExamView.jsx');
const app = read('src/App.jsx');

test('spaced review locks cross-tab appearance only while a card is active', () => {
  const sr = read('src/views/SRSessionView.jsx');
  assert.match(app, /view === 'exam' \|\| \(view === 'sr-session' && srSessionActive\)/);
  assert.match(app, /<SRSessionView[^>]+onSessionActiveChange=\{setSrSessionActive\}/);
  assert.match(sr, /const currentCard = sessionCards\?\.\[currentIdx\];\s*const currentQ = currentCard\?\.question \|\| null;/);
  assert.match(sr, /const sessionActive = Boolean\(currentQ\);\s*useLayoutEffect\(\(\) => \{\s*if \(!sessionActive\) return;\s*onSessionActiveChange\?\.\(true\);\s*return \(\) => onSessionActiveChange\?\.\(false\);\s*\}, \[sessionActive, onSessionActiveChange\]\);/);
  assert.match(sr, /\/\/ Session complete\s*if \(!currentQ\)/);
});

test('the view transition guard blocks Edge and Chrome on iOS and accepts desktop Chromium', () => {
  const prefix = 'Mozilla/5.0 AppleWebKit/537.36 ';
  globalThis.window = { navigator: {} };
  globalThis.document = { startViewTransition() {} };
  try {
    for (const [agent, expected] of [
      ['Version/26.0 Mobile Safari/604.1 EdgiOS/142.0', false],
      ['CriOS/142.0 Mobile Safari/604.1', false],
      ['Chrome/142.0 Safari/537.36 Edg/142.0', true],
      ['Chromium/142.0 Safari/537.36', true],
    ]) {
      window.navigator.userAgent = prefix + agent;
      assert.equal(canStartViewTransition(), expected, agent);
    }
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('appearance radios keep a keyboard outline at either roving tabindex', () => {
  assert.match(picker, /role="radio" aria-checked=\{active\} tabIndex=\{active \? 0 : -1\}/);
  assert.equal(cssProps(baseSheet, '.vmx-theme-panel [role="radio"]:focus-visible').outline, '2px solid var(--clr-ink) !important');
});

test('the header picker lives outside papers and adds no exam control', () => {
  assert.match(picker, /\/\/ The appearance picker lives outside papers\./);
  assert.match(app, /FOCUS_VIEWS = new Set\(\['exam'/);
  assert.match(app, /!FOCUS_VIEWS\.has\(view\) && \(\s*<HeaderBar/);
  assert.doesNotMatch(exam, /ThemePicker|DesignChoices|chooseDesign|vmx-design/);
});

const chrome = [
  '.vmx-header-frame::before', '.vmx-sidebar', '.vmx-bottom-nav', '.vmx-read-bar', '.vmx-wrap-index',
  '.vmx-config-actions', '.vmx-reading-effects.is-focused .vmx-reading-tools', '.vmx-case-top', '.ad-nav',
  '.vmx-theme-panel', '.vmx-tools-menu', '.vmx-tools-fab:not([aria-expanded="true"])', '.vmx-wiki-toc-return',
  '.vmx-passage-fab', '.vmx-update-notice', '.vmx-case-toast', '.vmx-card-toast', '.vmx-lasso-bar',
];

test('glass material is opt-in for named chrome, leaving modals and reading content opaque', () => {
  const materials = [];
  sheet.walkDecls('background-color', (decl) => {
    if (decl.value.includes('--glass-tint')) {
      for (const selector of decl.parent.selectors) {
        const local = selector.slice(scope.length + 1);
        materials.push(...(local.startsWith(':is(') ? local.slice(4, -1).split(',').map((s) => s.trim()) : [local]));
      }
    }
  });
  assert.deepEqual(materials.sort(), [...chrome].sort());
  assert.match(glassProps('.vmx-match-bank').background, /^var\(--clr-surface\)$/);
});

test('the glass calculator panel is solid and unblurred, including accessibility modes', () => {
  const calculator = glassProps('.vmx-vetcalc-modal');
  assert.equal(calculator.background, 'var(--clr-surface)');
  assert.equal(calculator['backdrop-filter'], 'none !important');
  assert.equal(calculator['-webkit-backdrop-filter'], calculator['backdrop-filter']);
  assert.equal(vars(baseSheet, '.vmx-vetcalc-modal')['backdrop-filter'], 'blur(24px)');
});

test('the header keeps its normal scroll positioning in both designs', () => {
  for (const selector of ['.vmx-header', '.vmx-header--home']) {
    for (const props of [cssProps(baseSheet, selector), glassProps(selector)]) {
      for (const property of ['position', 'top', 'z-index']) assert.equal(props[property], undefined, `${selector} ${property}`);
    }
  }
});

test('the appearance picker can stack above bottom navigation independently of the header', () => {
  for (const selector of ['.vmx-header-frame', '.vmx-header', '.vmx-header--home', '.vmx-header-right']) {
    for (const props of [cssProps(baseSheet, selector), glassProps(selector)]) {
      assert.ok([undefined, 'static', 'relative'].includes(props.position), selector);
      for (const property of ['z-index', 'isolation', 'transform', 'backdrop-filter', 'filter', 'contain', 'opacity']) {
        assert.equal(props[property], undefined, `${selector} ${property}`);
      }
    }
  }
  const nav = cssProps(baseSheet, '.vmx-bottom-nav');
  assert.equal(nav['z-index'], 'var(--z-nav)');
  assert.ok(Number(picker.match(/zIndex: (\d+)/)?.[1]) > Number(cssProps(baseSheet, ':root')['--z-nav']));
});

test('Home keeps an 8 px header gap below the rail breakpoint without :has()', () => {
  const phone = baseSheet.nodes.find((rule) => rule.type === 'atrule'
    && rule.name === 'media' && rule.params === '(max-width: 1023px)'
    && rule.nodes.some((child) => child.selector === '.vmx-home-search'));
  assert.ok(phone);
  assert.equal(cssProps(phone, '.vmx-header--home')['margin-bottom'], 'var(--space-2)');
  assert.equal(cssProps(baseSheet, ':root')['--space-2'], '8px');
  assert.equal(cssProps(baseSheet, '.vmx-header-frame')['margin-bottom'], undefined);
});

test('the glass header capsule shares the search radius and full row width without resizing controls', () => {
  const header = read('src/components/HeaderBar.jsx');
  assert.match(header, /<div className="vmx-header-frame">\s*<header className=\{`vmx-header[\s\S]*?<\/header>\s*<\/div>\s*\{isHome && \(\s*<button\s*[^>]*className="vmx-home-search"/);
  const search = cssProps(baseSheet, '.vmx-home-search');
  assert.equal(search.width, '100%');
  assert.equal(cssProps(baseSheet, '.vmx-header-frame').position, 'relative');
  const capsule = cssProps(baseSheet, '.vmx-header-frame::before');
  assert.equal(capsule['border-radius'], search['border-radius']);
  assert.equal(capsule.inset, '0');
  assert.equal(capsule.position, 'absolute');
  assert.equal(capsule['z-index'], '-1');
  assert.equal(capsule['pointer-events'], 'none');
  assert.equal(capsule.content, undefined);
  const material = glassProps('.vmx-header-frame::before');
  assert.equal(material.content, '""');
  assert.match(material['box-shadow'], /inset 0 1px var\(--glass-edge\), inset 0 0 0 1px var\(--glass-hairline\), var\(--shadow-md\)/);
});

test('the picker text has solid backing over the page', () => {
  assert.equal(glassProps('.vmx-theme-panel')['--glass-paint'], 'var(--glass-solid)');
  assert.equal(glassProps('.vmx-tools-menu')['--glass-paint'], 'var(--glass-solid)');
  assert.match(picker, /background: 'var\(--clr-surface\)'/);
});

test('the appearance selection follows its rounded card without a pill ring', () => {
  assert.match(picker, /borderRadius: 'var\(--r-md\)'[^}]*boxShadow: active \? 'inset 0 0 0 2px var\(--clr-sage-text\)'/);
  assert.match(picker, /gridTemplateColumns: 'repeat\(2, minmax\(0, 1fr\)\)'/);
});

test('editors and fixed toast ancestors cannot match a blur rule', () => {
  // Both editors are children of .vmx-modal-overlay. The occlusion toast is
  // fixed inside its .vmx-modal rather than portaled to the app root.
  assert.match(read('src/components/ImageOcclusionEditor.jsx'), /className="vmx-modal-overlay vmx-editor-overlay"[\s\S]*?className="vmx-modal"[\s\S]*?\{toast && \([\s\S]*?position: 'fixed'/);
  assert.match(read('src/components/ImageAnnotator.jsx'), /className="vmx-modal-overlay vmx-editor-overlay"[\s\S]*?vmx-modal vmx-annot/);
  const editorOverlay = vars(baseSheet, '.vmx-editor-overlay');
  assert.equal(editorOverlay['backdrop-filter'], 'none');
  assert.equal(editorOverlay['-webkit-backdrop-filter'], 'none');
  const scrim = vars(baseSheet, '.vmx-editor-overlay::before');
  assert.equal(scrim['backdrop-filter'], 'var(--editor-scrim-blur, blur(8px))');
  assert.equal(scrim['-webkit-backdrop-filter'], scrim['backdrop-filter']);
  assert.equal(scrim.position, 'fixed');
  assert.equal(scrim['pointer-events'], 'none');
  assert.equal(scrim['z-index'], '-1');
  assert.equal(glassProps('.vmx-editor-overlay')['--editor-scrim-blur'], 'none');
  sheet.walkDecls('backdrop-filter', ({ value, parent }) => {
    if (value === 'none') return;
    assert.doesNotMatch(parent.selector, /vmx-modal|vmx-annot|vmx-app|vmx-theme-panel/);
  });
});

test('only the header paint layer and bottom navigation use live blur in glass', () => {
  const blurred = new Set();
  sheet.walkDecls('backdrop-filter', ({ value, parent }) => {
    if (value.includes('blur(')) for (const selector of parent.selectors) blurred.add(selector);
  });
  assert.deepEqual([...blurred].sort(), [`${scope} .vmx-bottom-nav`, `${scope} .vmx-header-frame::before`].sort());
  for (const surface of ['.vmx-bottom-nav', '.vmx-header-frame::before']) {
    assert.equal(glassProps(surface)['backdrop-filter'], 'var(--glass-disabled, blur(24px)) !important');
  }
  assert.equal(glassProps('.vmx-read-bar')['--glass-paint'], 'var(--glass-solid)');
  assert.match(sheet.toString(), /\.vmx-wrap-index, \.vmx-lasso-bar, \.vmx-tools-menu, \.vmx-tools-fab\)[^{]*\{[^}]*backdrop-filter: none/);
});

test('the glass sidebar uses Thai heading metrics and classic keeps its line height', () => {
  assert.equal(glassProps('.vmx-sidebar-heading')['line-height'], '1.2');
  assert.equal(cssProps(baseSheet, '.vmx-sidebar-heading')['line-height'], '1.3');
});

test('classic reuses the original picker headings and glass uses Thai heading metrics', () => {
  assert.match(picker, /const HEAD = \{ fontSize: 14, color: 'var\(--clr-ink-soft\)', textTransform: 'uppercase', letterSpacing: '0\.06em', fontFamily: 'var\(--vmx-mono\)', marginBottom: 6 \}/);
  assert.match(picker, /const GLASS_HEAD = \{ fontSize: 14, fontWeight: 600, color: 'var\(--clr-ink-soft\)', lineHeight: 1\.2, letterSpacing: 0, marginBottom: 6 \}/);
  assert.match(picker, /const heading = design === 'glass' \? GLASS_HEAD : HEAD/);
  assert.equal([...picker.matchAll(/style=\{heading\}/g)].length, 3);
  assert.match(picker, /id=\{labelId\} style=\{GLASS_HEAD\}/);
});

test('picker button tooltip, accessible name and dialog use the same translated appearance label', () => {
  assert.match(picker, /const APPEARANCE_LABEL = 'ตั้งค่าหน้าตาแอป'/);
  assert.match(picker, /title=\{APPEARANCE_LABEL\}\s*aria-label=\{APPEARANCE_LABEL\}/);
  assert.match(picker, /role="dialog"\s*aria-label=\{APPEARANCE_LABEL\}/);
  assert.equal(UI_EN['ตั้งค่าหน้าตาแอป'], 'App appearance settings');
});

test('glass only changes material, keeps matched Safari blur, and never animates a filter', () => {
  postcss.root({ nodes: [shell.clone(), sheet.clone()] }).walkRules((rule) => {
    for (const selector of rule.selectors) assert.ok(selector.startsWith(scope), selector);
    const props = Object.fromEntries(rule.nodes.filter((node) => node.type === 'decl').map(({ prop, value }) => [prop, value]));
    assert.equal(props['backdrop-filter'], props['-webkit-backdrop-filter'], rule.selector);
    for (const [prop, value] of Object.entries(props)) {
      if (/^(transition|animation)/.test(prop)) assert.doesNotMatch(value, /\b(?:backdrop-filter|filter|all)\b/);
      for (const [, blur] of value.matchAll(/blur\((\d+)px\)/g)) assert.ok(Number(blur) <= 24);
      if (rule.selector.endsWith('.vmx-app::before')) continue;
      if (prop === 'line-height' && rule.selector === `${scope} .vmx-sidebar-heading`) continue;
      assert.doesNotMatch(prop, /^(?:width|height|min-width|min-height|max-width|max-height|position|inset|top|right|bottom|left|padding|margin|font|line-height|letter-spacing|border-radius|will-change)(?:-|$)/);
    }
  });
});

test('five fallbacks independently turn off blur and choose a solid paint', () => {
  const fallbacks = [
    'supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))',
    'media (prefers-reduced-transparency: reduce)',
    'media (prefers-contrast: more)',
    'media (forced-colors: active)',
    'media print',
  ];
  for (const fallback of fallbacks) {
    const rule = sheet.nodes.find((node) => node.type === 'atrule' && `${node.name} ${node.params}` === fallback);
    assert.ok(rule, fallback);
    assert.match(rule.toString(), /--glass-disabled: none/);
    assert.match(rule.toString(), /--glass-opaque: (var\(--glass-solid\)|Canvas|white)/);
  }
});

const baseSheet = postcss.parse(read('src/styles.css'));
const vars = (root, selector) => Object.fromEntries((root.nodes.find((r) => r.type === 'rule' && r.selector === selector)?.nodes || [])
  .filter((r) => r.type === 'decl').map(({ prop, value }) => [prop, value]));
function cssProps(root, selector) {
  const props = {};
  root.walkRules((rule) => {
    if (rule.selectors.includes(selector)) {
      rule.walkDecls((decl) => { props[decl.prop] = decl.value + (decl.important ? ' !important' : ''); });
    }
  });
  return props;
}
function glassProps(selector) {
  const props = {};
  // Read the unconditional rules. Accessibility overrides have their own test.
  for (const rule of sheet.nodes) {
    if (rule.type !== 'rule') continue;
    const matches = rule.selectors.some((full) => {
      const local = full.slice(scope.length + 1);
      return local === selector || (local.startsWith(':is(') && local.slice(4, -1).split(',').some((member) => member.trim() === selector));
    });
    if (matches) rule.walkDecls((decl) => { props[decl.prop] = decl.value + (decl.important ? ' !important' : ''); });
  }
  return props;
}
const over = (fg, bg, opacity) => fg.map((c, i) => c * opacity + bg[i] * (1 - opacity));
const luminance = (rgb) => rgb.map((c) => c / 255).map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);

function rgb(value, tokens, backdrop) {
  const link = value.match(/^var\((--[\w-]+)\)$/);
  if (link) return rgb(tokens[link[1]], tokens, backdrop);
  // Mixing any color with transparent preserves its channels before compositing.
  const mix = value.match(/^color-mix\(in (?:srgb|oklab), (.+?) ([\d.]+)%, (.+)\)$/);
  if (mix) return over(rgb(mix[1], tokens, backdrop), rgb(mix[3], tokens, backdrop), Number(mix[2]) / 100);
  const rgba = value.match(/^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/);
  if (rgba) return over(rgba.slice(1, 4).map(Number), backdrop, Number(rgba[4]));
  if (value === 'transparent') return backdrop;
  if (value === 'white') return [255, 255, 255];
  if (value === 'black') return [0, 0, 0];
  assert.match(value, /^#[\da-f]{6}$/i);
  return value.slice(1).match(/../g).map((channel) => parseInt(channel, 16));
}

function assertContrast(t, pairs) {
  const floors = {};
  for (const theme of ['light', 'dark']) {
    for (const palette of ['default', 'forest', 'ocean', 'plum', 'cherry', 'mono']) {
      const themeSelector = `[data-theme="${theme}"]`;
      const paletteSelector = `[data-palette="${palette}"]`;
      const tokens = {
        ...vars(baseSheet, ':root, [data-theme="light"]'),
        ...vars(baseSheet, themeSelector),
        ...vars(baseSheet, paletteSelector),
        ...vars(baseSheet, themeSelector + paletteSelector),
        ...vars(sheet, scope),
        ...vars(sheet, scope + themeSelector),
      };
      for (const [paint, inks, overlay] of pairs) {
        for (const backdrop of [[0, 0, 0], [255, 255, 255]]) {
          const backing = rgb(tokens[paint], tokens, backdrop);
          const bg = luminance(overlay ? rgb(overlay, tokens, backing) : backing);
          for (const ink of inks) {
            const fg = luminance(rgb(tokens[ink] ?? ink, tokens, backdrop));
            const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
            const key = `${theme} ${paint}`;
            floors[key] = Math.min(floors[key] ?? Infinity, ratio);
            assert.ok(ratio >= 4.5, `${key} ${palette} ${ink}: ${ratio.toFixed(2)}:1`);
          }
        }
      }
    }
  }
  t.diagnostic(Object.entries(floors).map(([label, ratio]) => `${label} ${ratio.toFixed(2)}:1`).join(', '));
}

test('chrome, solid picker and floating chips meet 4.5:1 over black and white in all palettes', (t) => {
  assertContrast(t, [
    ['--glass-tint', ['--clr-ink', '--clr-ink-soft', '--glass-quiet-ink', '--glass-accent-ink', '--glass-alert-ink']],
    ['--glass-solid', ['--clr-ink', '--clr-ink-soft']],
    ['--glass-tint-chip', ['--clr-ink']],
  ]);
});

const glassInks = {
  '.vmx-header-frame::before': ['--clr-ink', '--clr-ink-soft', '--clr-rose-text'],
  '.vmx-theme-btn': ['--clr-ink'],
  '.vmx-sidebar': ['--clr-ink', '--clr-ink-soft', '--glass-accent-ink', '--clr-rose-text'],
  '.vmx-bottom-nav': ['--clr-ink-soft', '--clr-sage-text'],
  '.vmx-exam-actions': ['--clr-ink'],
  '.vmx-wrap-index': ['--clr-ink'],
  '.vmx-config-actions': ['--clr-ink', '--glass-quiet-ink'],
  '.vmx-reading-effects.is-focused .vmx-reading-tools': ['--clr-ink', '--glass-quiet-ink'],
  '.vmx-case-top': ['--clr-ink', '--glass-quiet-ink'],
  '.ad-nav': ['--clr-ink'],
  '.vmx-tools-fab:not([aria-expanded="true"])': ['--clr-ink'],
  '.vmx-wiki-toc-return': ['--clr-ink-soft'],
  '.vmx-passage-fab': ['--clr-ink'],
  '.vmx-update-notice': ['--clr-ink'],
  '.vmx-case-toast': ['--clr-ink'],
  '.vmx-card-toast': ['--clr-ink'],
  '.vmx-lasso-bar': ['--clr-ink'],
};

test('every glass surface meets 4.5:1 in every mode and palette using one material', (t) => {
  assertContrast(t, Object.entries(glassInks).map(([surface, inks]) => {
    const props = glassProps(surface);
    assert.match(props['background-color'] ?? '', /var\(--glass-tint\)/, surface);
    assert.equal(props['--glass-paint'], undefined, surface);
    return ['--glass-tint', inks];
  }));
});

test('glass paint and its source use palette tokens throughout', () => {
  const paint = /^(?:--glass-(?:base|tint|paint|opaque|solid|edge|hairline|highlight|shadow|rim)(?:-|$)|background(?:-color)?$|box-shadow$)/;
  for (const css of [shell, sheet]) css.walkDecls((decl) => {
    if (!paint.test(decl.prop)) return;
    assert.doesNotMatch(decl.value, /\b(?:white|black|rgba?|hsla?|oklch|lab)\b|#[\da-f]{3,8}\b/i, `${decl.prop}: ${decl.value}`);
  });
  assert.doesNotMatch(picker, /color-mix\([^\n]*\b(?:white|black)\b/);
});

test('wiki progress count meets 4.5:1 using its actual foreground', (t) => {
  const wiki = postcss.parse(read('src/styles-wiki.css'));
  const wikiInk = glassProps('.vw-pill-count').color?.replace(' !important', '') || vars(wiki, '.vw-pill-count').color;
  assertContrast(t, [['--glass-tint-chip', [wikiInk]]]);
});

test('the exam-map count keeps classic sage and switches to readable ink in glass', (t) => {
  assert.match(exam, /<strong className="vmx-exam-map-count">\{answered\}<\/strong>/);
  assert.equal(vars(baseSheet, '.vmx-exam-map-count').color, 'var(--clr-sage-text)');
  const mapInk = glassProps('.vmx-exam-map-count').color?.replace(' !important', '');
  assert.equal(mapInk, 'var(--clr-ink)');
  assertContrast(t, [['--glass-solid', [mapInk, '--clr-ink-soft']]]);
});

test('XP text meets 4.5:1 over the chip tint composited over the header tint', (t) => {
  const xp = read('src/components/XpChip.jsx');
  const chip = xp.match(/className=\{`vmx-xp-chip[\s\S]+?style=\{\{([\s\S]*?)\}\}/)[1];
  const tint = chip.match(/background: '([^']+)'/)[1];
  const inlineInk = chip.match(/color: 'var\((--[\w-]+)/)[1];
  const override = glassProps('.vmx-xp-chip').color;
  const ink = override?.endsWith(' !important') ? override.replace(' !important', '') : inlineInk;
  assertContrast(t, [['--glass-tint', [ink], tint]]);
});

test('the migration retry link keeps its underline and meets 4.5:1 over the notice tint', (t) => {
  const move = read('src/lib/origin-move.js');
  assert.match(move, /box.className = 'vmx-update-notice';[\s\S]*?createElement\('a'\);[\s\S]*?box.appendChild\(a\)/);
  const link = glassProps('.vmx-update-notice > a');
  assertContrast(t, [['--glass-tint-chip', [link.color?.replace(' !important', '') || '#0000ee']]]);
  assert.equal(link['text-decoration'], 'underline');
});

for (const [file, entry] of [['index.html', 'src/App.jsx'], ['atlas.html', 'src/atlas-main.jsx']]) {
  test(`${file} chooses glass, classic or the default before the app stylesheet`, () => {
    const html = read(file);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    const boot = scripts.find((m) => m[1].includes("getItem('vmx-theme')"));
    assert.ok(boot);
    const stylesheet = html.search(/<link[^>]+rel="stylesheet"|<script[^>]+type="module"/);
    assert.ok(stylesheet > boot.index + boot[0].length);
    const source = read(entry);
    assert.match(source, /import '\.\/styles\.css';\nimport '\.\/styles-glass-shell\.css';/);
    if (file === 'atlas.html') assert.doesNotMatch(source, /import '\.\/styles-glass\.css';/);
    else assert.match(source, /import '\.\/styles-glass-shell\.css';\nimport '\.\/styles-glass\.css';/);
    for (const [saved, expected] of [[null, 'glass'], ['classic', 'classic'], ['damaged', 'glass'], [undefined, 'glass']]) {
      const root = { dataset: {}, style: {}, setAttribute() {} };
      runInNewContext(boot[1], {
        document: { documentElement: root },
        localStorage: { getItem: (key) => {
          if (saved === undefined) throw new Error('storage is blocked');
          return key === 'vmx-design' ? saved : null;
        } },
        sessionStorage: { getItem: () => null },
        location: { search: '' }, URLSearchParams,
        window: {}, matchMedia: () => ({ matches: false }),
      });
      assert.equal(root.dataset.design, expected);
    }
  });
}

test('preview swatches mirror the tint tokens in either design', () => {
  const picker = read('src/components/ThemePicker.jsx');
  const dark = vars(sheet, scope + '[data-theme="dark"]');
  const light = vars(sheet, scope);
  const percent = (value) => value.match(/ ([\d.]+)%, /)[1];
  assert.equal(percent(light['--glass-base']), percent(dark['--glass-base']));
  assert.ok(picker.includes(`var(--clr-surface) ${percent(light['--glass-base'])}%,`));
  for (const name of ['--glass-tint', '--glass-tint-chip']) {
    assert.ok(picker.includes(`paint('${name}', dark ? ${percent(dark[name])} : ${percent(light[name])})`));
  }
});

test('the design choices and settings button have English labels', () => {
  const picker = read('src/components/ThemePicker.jsx');
  for (const label of ['หน้าตาแอป', 'ดีไซน์ใหม่', 'ดีไซน์เดิม', 'ตั้งค่าหน้าตาแอป']) {
    assert.ok(picker.includes(label), label);
    assert.match(UI_EN[label] || '', /^[A-Za-z ]+$/, label);
  }
});

test('the latest choice wins during a fade, and reduced motion applies immediately', async () => {
  let reduce = false;
  let duration;
  const updates = [];
  const browser = new EventTarget();
  browser.localStorage = { getItem: () => null, setItem() {} };
  browser.matchMedia = () => ({ matches: reduce });
  globalThis.window = browser;
  globalThis.document = {
    documentElement: { dataset: { design: 'glass' } },
    startViewTransition: (apply) => {
      updates.push(apply);
      return { ready: Promise.resolve() };
    },
    getAnimations: () => [{ effect: {
      pseudoElement: '::view-transition-new(root)',
      updateTiming: (timing) => { duration = timing.duration; },
    } }],
  };
  try {
    chooseDesign('classic');
    chooseDesign('glass');
    updates.shift()();
    assert.equal(readDesign(), 'glass');
    chooseDesign('classic');
    updates.shift()();
    await Promise.resolve();
    assert.equal(readDesign(), 'classic');
    assert.equal(duration, 160);
    reduce = true;
    chooseDesign('glass');
    assert.equal(readDesign(), 'glass');
    assert.equal(updates.length, 0);
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('the design switch shares the App WebKit guard and applies synchronously on WebKit', () => {
  const browser = new EventTarget();
  browser.navigator = { userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/26.0 Mobile Safari/604.1' };
  browser.localStorage = { setItem() {} };
  let calls = 0;
  globalThis.window = browser;
  globalThis.document = {
    documentElement: { dataset: { design: 'glass' } },
    startViewTransition: () => { calls += 1; return { ready: Promise.resolve() }; },
  };
  try {
    chooseDesign('classic');
    assert.equal(readDesign(), 'classic');
    assert.equal(calls, 0);
    assert.match(app, /!canStartViewTransition\(\)/);
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('a missing or throwing transition applies the choice synchronously', () => {
  const browser = new EventTarget();
  browser.localStorage = { setItem() {} };
  globalThis.window = browser;
  globalThis.document = { documentElement: { dataset: { design: 'glass' } } };
  try {
    chooseDesign('classic');
    assert.equal(readDesign(), 'classic');
    document.startViewTransition = () => { throw new Error('snapshot unavailable'); };
    chooseDesign('glass');
    assert.equal(readDesign(), 'glass');
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('a rejected snapshot update applies the choice without leaking rejected promises', async () => {
  const browser = new EventTarget();
  browser.localStorage = { setItem() {} };
  globalThis.window = browser;
  globalThis.document = {
    documentElement: { dataset: { design: 'glass' } },
    startViewTransition: () => ({
      ready: Promise.reject(new Error('snapshot skipped')),
      updateCallbackDone: Promise.reject(new Error('update skipped')),
      finished: Promise.reject(new Error('transition skipped')),
    }),
  };
  try {
    chooseDesign('classic');
    await Promise.resolve();
    assert.equal(readDesign(), 'classic');
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('storage listener filters unrelated keys before touching storage and catches blocked access and reads', () => {
  const browser = new EventTarget();
  const area = { getItem: () => { throw new Error('read blocked'); } };
  let access = 0;
  let blocked = true;
  Object.defineProperty(browser, 'localStorage', { get() {
    access += 1;
    if (blocked) throw new Error('access blocked');
    return area;
  } });
  let listener;
  browser.addEventListener = (_event, callback) => { listener = callback; };
  globalThis.window = browser;
  globalThis.document = { documentElement: { dataset: { design: 'classic' } } };
  const stop = followDesignStorage();
  try {
    const before = access;
    listener({ key: 'another-key', storageArea: area });
    assert.equal(access, before);
    assert.doesNotThrow(() => listener({ key: 'vmx-design', storageArea: area }));
    blocked = false;
    assert.doesNotThrow(() => listener({ key: null, storageArea: area }));
    assert.equal(readDesign(), 'classic');
  } finally {
    stop();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('subscription reconciles writes since boot and applies only the latest value after a paper', () => {
  const browser = new EventTarget();
  let saved = 'classic';
  browser.localStorage = { getItem: () => saved };
  globalThis.window = browser;
  globalThis.document = { documentElement: { dataset: { design: 'glass' } } };
  let stop = followDesignStorage();
  try {
    assert.equal(readDesign(), 'classic');
    stop();
    saved = 'glass';
    stop = followDesignStorage(true);
    assert.equal(readDesign(), 'classic');
    browser.dispatchEvent(Object.assign(new Event('storage'), { key: 'vmx-design', storageArea: browser.localStorage }));
    saved = 'classic';
    stop();
    stop = followDesignStorage();
    assert.equal(readDesign(), 'classic');
  } finally {
    stop();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('a blocked write stays local through resubscription until another tab changes the preference', () => {
  let saved = 'glass';
  const browser = new EventTarget();
  browser.localStorage = {
    getItem: () => saved,
    setItem: () => { throw new Error('storage is full'); },
  };
  globalThis.window = browser;
  globalThis.document = { documentElement: { dataset: { design: 'glass' } } };
  let stop = followDesignStorage();
  try {
    chooseDesign('classic');
    stop();
    stop = followDesignStorage(true);
    assert.equal(readDesign(), 'classic');
    saved = null;
    browser.dispatchEvent(Object.assign(new Event('storage'), { key: null, storageArea: browser.localStorage }));
    assert.equal(readDesign(), 'classic');
    stop();
    stop = followDesignStorage();
    assert.equal(readDesign(), 'glass');
  } finally {
    stop();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('a local choice persists, and another tab follows only after the paper', () => {
  const store = new Map();
  const browser = new EventTarget();
  browser.matchMedia = () => ({ matches: false });
  browser.localStorage = { getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value) };
  globalThis.window = browser;
  globalThis.document = { documentElement: { dataset: { design: 'glass' } } };
  const seen = [];
  const unsubscribe = subscribeDesign(() => seen.push(readDesign()));
  let stop = followDesignStorage();
  const fromOtherTab = (value, storageArea = browser.localStorage) => {
    store.set('vmx-design', value);
    browser.dispatchEvent(Object.assign(new Event('storage'), { key: 'vmx-design', storageArea }));
  };
  try {
    chooseDesign('classic');
    assert.equal(store.get('vmx-design'), 'classic');
    fromOtherTab('corrupt');
    assert.equal(readDesign(), 'glass');
    stop();
    stop = followDesignStorage(true);
    fromOtherTab('classic', {});
    assert.equal(readDesign(), 'glass');
    document.startViewTransition = () => assert.fail('a local choice during a paper applies immediately');
    chooseDesign('classic');
    assert.equal(readDesign(), 'classic');
    assert.equal(store.get('vmx-design'), 'classic');
    fromOtherTab('glass');
    assert.equal(readDesign(), 'classic');
    stop();
    stop = followDesignStorage();
    assert.equal(readDesign(), 'glass');

    stop();
    stop = followDesignStorage(true);
    fromOtherTab('classic');
    chooseDesign('glass');
    assert.equal(store.get('vmx-design'), 'glass');
    stop();
    stop = followDesignStorage();
    assert.equal(readDesign(), 'glass');
    assert.deepEqual(seen, ['classic', 'glass', 'classic', 'glass']);
  } finally {
    stop();
    unsubscribe();
    delete globalThis.document;
    delete globalThis.window;
  }
});
