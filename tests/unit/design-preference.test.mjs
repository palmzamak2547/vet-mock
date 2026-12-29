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
const landing = postcss.parse(read('src/styles-landing.css'));
const library = postcss.parse(read('src/styles-external-doc.css'));
const scope = ':root[data-design="glass"]';
const picker = read('src/components/ThemePicker.jsx') + read('src/components/ThemePanel.jsx');
const exam = read('src/views/ExamView.jsx');
const app = read('src/App.jsx');

test('spaced review locks cross-tab appearance only while a card is active', () => {
  const sr = read('src/views/SRSessionView.jsx');
  assert.match(app, /view === 'exam' \|\| \(view === 'sr-session' && srSessionActive\)/);
  assert.match(app, /<SRSessionView[^>]+onSessionActiveChange=\{setSrSessionActive\}/);
  assert.match(sr, /const currentCard = sessionCards\?\.\[currentIdx\];[\s\S]{0,160}const bankQ = currentCard\?\.question \|\| null;[\s\S]{0,240}const currentQ = bankQ && show\(bankQ\);/);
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

test('the Glass header sticks and its material is there only while the page is under it', () => {
  assert.equal(cssProps(baseSheet, '.vmx-header-frame').position, undefined);
  assert.equal(glassProps('.vmx-header-frame').position, 'sticky');
  assert.equal(glassProps('.vmx-header-frame').top, 'env(safe-area-inset-top)');
  const material = glassProps('.vmx-header-frame::before');
  assert.equal(material.opacity, '0');
  assert.equal(glassProps('.vmx-header-frame[data-over]::before').opacity, '1');
  // From the rail to the edge of the screen: tied to the column it stood as a loose slab at 1440 px.
  assert.equal(material.position, 'fixed');
  assert.equal(material.inset, '0 0 auto var(--vmx-rail-w, 0px)');
});

test('the appearance picker can stack above bottom navigation independently of the header', () => {
  for (const selector of ['.vmx-header-frame', '.vmx-header', '.vmx-header--home', '.vmx-header-right']) {
    const versions = selector === '.vmx-header-frame' ? [cssProps(baseSheet, selector)] : [cssProps(baseSheet, selector), glassProps(selector)];
    for (const props of versions) {
      assert.ok([undefined, 'static', 'relative'].includes(props.position), selector);
      for (const property of ['z-index', 'isolation', 'transform', 'backdrop-filter', 'filter', 'contain', 'opacity']) {
        assert.equal(props[property], undefined, `${selector} ${property}`);
      }
    }
  }
  const nav = cssProps(baseSheet, '.vmx-bottom-nav');
  assert.equal(nav['z-index'], 'var(--z-nav)');
  assert.equal(glassProps('.vmx-header-frame')['z-index'], 'calc(var(--z-nav) + 1)');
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

test('the appearance selection follows its rounded card without a pill ring', () => {
  assert.match(picker, /borderRadius: 'var\(--r-md\)'[^}]*boxShadow: active \? 'inset 0 0 0 2px var\(--clr-sage-text\)'/);
  assert.match(picker, /gridTemplateColumns: 'repeat\(2, minmax\(0, 1fr\)\)'/);
});

test('editors and fixed toast ancestors cannot match a blur rule', () => {
  // The picture-covering editor is a screen of its own (DrillShell), and its page's toast is laid over the app root.
  assert.match(read('src/components/ImageOcclusionEditor.jsx'), /<DrillShell/);
  assert.match(read('src/views/ImageOcclusionView.jsx'), /<OverPage><div className="vmx-occ-toast"/);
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
  assert.equal(glassProps('.vmx-editor-overlay')['--g-live-blur'], 'none');
  assert.equal(glassProps('.vmx-annot')['--g-live-blur'], 'none');
});

test('the sidebar heading keeps Thai heading metrics in both designs', () => {
  // One line height for the headings of both designs (5.350.0): at 1.2 two lines of Thai ran into each other.
  assert.equal(glassProps('.vmx-sidebar-heading')['line-height'], undefined, 'the glass sheet sets no line height over a heading of its own');
  assert.equal(cssProps(baseSheet, '.vmx-sidebar-heading')['line-height'], 'var(--lh-heading)');
});

test('classic reuses the original picker headings and glass uses Thai heading metrics', () => {
  assert.match(picker, /const HEAD = \{ fontSize: 14, color: 'var\(--clr-ink-soft\)', fontFamily: 'var\(--vmx-sans\)', marginBottom: 6 \}/);
  assert.match(picker, /const GLASS_HEAD = \{ fontSize: 14, fontWeight: 600, color: 'var\(--clr-ink-soft\)', lineHeight: 1\.2, letterSpacing: 0, marginBottom: 6 \}/);
  assert.match(picker, /const heading = design === 'glass' \? GLASS_HEAD : HEAD/);
  // ภาษา, โหมด, เทศกาล and จานสี: every group heading follows the design.
  assert.equal([...picker.matchAll(/style=\{heading\}/g)].length, 4);
  assert.doesNotMatch(picker, /style=\{HEAD\}/);
  assert.match(picker, /id=\{labelId\} style=\{GLASS_HEAD\}/);
});

test('picker button tooltip, accessible name and dialog use the same translated appearance label', () => {
  assert.match(picker, /const APPEARANCE_LABEL = 'ตั้งค่าหน้าตาแอป'/);
  assert.match(picker, /title=\{APPEARANCE_LABEL\}\s*aria-label=\{APPEARANCE_LABEL\}/);
  assert.match(picker, /role="dialog"\s*aria-label=\{APPEARANCE_LABEL\}/);
  assert.equal(UI_EN['ตั้งค่าหน้าตาแอป'], 'App appearance settings');
});

const baseSheet = postcss.parse(read('src/styles.css'));
const vars = (root, selector) => Object.fromEntries(root.nodes
  .filter((r) => r.type === 'rule' && (r.selector === selector || r.selectors.includes(selector)))
  .flatMap((r) => r.nodes)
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
  // Leave accessibility overrides to their own tests.
  for (const rule of sheet.nodes.filter((node) => node.type === 'rule')) {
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
  const mix = value
    .match(/^color-mix\(in (?:srgb|oklab), (.+?) ([\d.]+)%, (.+)\)$/);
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
        ...materialTokens(theme),
      };
      for (const [paint, inks, overlay, surface] of pairs) {
        for (const backdrop of [[0, 0, 0], [255, 255, 255]]) {
          const backing = rgb(tokens[paint], tokens, backdrop);
          const bg = luminance(overlay ? rgb(overlay, tokens, backing) : backing);
          for (const ink of inks) {
            const fg = luminance(rgb(tokens[ink] ?? ink, tokens, backdrop));
            const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
            const key = `${theme} ${paint}`;
            floors[key] = Math.min(floors[key] ?? Infinity, ratio);
            assert.ok(ratio >= 4.5, `${surface || paint}, ${theme} ${palette} ${ink}: ${ratio.toFixed(3)}:1`);
          }
        }
      }
    }
  }
  t.diagnostic(Object.entries(floors).map(([label, ratio]) => `${label} ${ratio.toFixed(2)}:1`).join(', '));
}

test('solid chrome keeps 4.5:1 over paper in all palettes', (t) => {
  assertContrast(t, [['--clr-surface', ['--clr-ink', '--clr-ink-soft']]]);
});


test('wiki progress count meets 4.5:1 using its actual foreground', (t) => {
  const wiki = postcss.parse(read('src/styles-wiki.css'));
  const wikiInk = glassProps('.vw-pill-count').color?.replace(' !important', '') || vars(wiki, '.vw-pill-count').color;
  assertContrast(t, [['--clr-surface', [wikiInk]]]);
});

test("the exam map says how many are answered in the ink of small print, on the sheet's head", (t) => {
  assert.match(read('src/components/ExamMap.jsx'), /<div className="vmx-modal-head">[\s\S]{0,260}<p className="vmx-set-count">\{answeredOf\(marks\)\}/);
  assert.match(read('src/styles-exam-map.css'), /\.vmx-set-count \{[^}]*color: var\(--clr-ink-soft\)/);
  assertContrast(t, [['--clr-surface', ['--clr-ink-soft']]]);
});

test('XP text meets 4.5:1 over the chip tint on the page', (t) => {
  const tint = cssProps(baseSheet, '.vmx-xp-chip').background;
  const ink = glassProps('.vmx-xp-chip').color.replace(' !important', '');
  assertContrast(t, [['--clr-bg', [ink], tint]]);
});

test('the migration retry link keeps its underline and meets 4.5:1 over the notice tint', (t) => {
  const move = read('src/lib/origin-move.js');
  assert.match(move, /box.className = 'vmx-update-notice';[\s\S]*?createElement\('a'\);[\s\S]*?box.appendChild\(a\)/);
  const link = glassProps('.vmx-update-notice > a');
  assertContrast(t, [['--g-sheet', [link.color?.replace(' !important', '') || '#0000ee']]]);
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

test('the design choices and settings button have English labels', () => {
  for (const label of ['หน้าตาแอป', 'ดีไซน์ใหม่', 'ดีไซน์เดิม', 'ตั้งค่าหน้าตาแอป']) {
    assert.ok(picker.includes(label), label);
    assert.match(UI_EN[label] || '', /^[A-Za-z ]+$/, label);
  }
});

test('the latest choice wins during a fade, and reduced motion applies immediately', async () => {
  let reduce = false;
  const updates = [];
  const finishes = [];
  const browser = new EventTarget();
  browser.localStorage = { getItem: () => null, setItem() {} };
  browser.matchMedia = () => ({ matches: reduce });
  globalThis.window = browser;
  globalThis.document = {
    documentElement: { dataset: { design: 'glass' } },
    startViewTransition: (apply) => {
      updates.push(apply);
      return { ready: Promise.resolve(), finished: new Promise((resolve) => finishes.push(resolve)) };
    },
  };
  try {
    chooseDesign('classic');
    chooseDesign('glass');
    updates.shift()();
    assert.equal(readDesign(), 'glass');
    chooseDesign('classic');
    updates.shift()();
    finishes.shift()();
    await Promise.resolve();
    assert.equal(readDesign(), 'classic');
    assert.equal(document.documentElement.dataset.vmxAppearanceTransition, '');
    finishes.shift()();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(document.documentElement.dataset.vmxAppearanceTransition, undefined);
    assert.match(sheet.toString(), /::view-transition-new\(root\) \{ animation: vmx-glass-fade var\(--vm-dur-fade\)/);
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

test('a paper that opens while the fade waits keeps its look, and the choice applies when it closes', () => {
  for (const blocked of [false, true]) {
    const store = new Map();
    const browser = new EventTarget();
    browser.matchMedia = () => ({ matches: false });
    browser.localStorage = {
      getItem: (key) => store.get(key),
      setItem: (key, value) => { if (blocked) throw new Error('storage is full'); store.set(key, value); },
    };
    globalThis.window = browser;
    const updates = [];
    globalThis.document = {
      documentElement: { dataset: { design: 'glass' } },
      startViewTransition: (update) => { updates.push(update); return { finished: Promise.resolve() }; },
    };
    let stop = followDesignStorage();
    try {
      chooseDesign('classic');
      stop();
      stop = followDesignStorage(true);
      updates.shift()();
      assert.equal(readDesign(), 'glass', `blocked=${blocked}: the open paper keeps its look`);
      assert.equal(store.get('vmx-design'), blocked ? undefined : 'classic');
      stop();
      stop = followDesignStorage();
      assert.equal(readDesign(), 'classic', `blocked=${blocked}: the choice applies after the paper`);
    } finally {
      stop();
      delete globalThis.document;
      delete globalThis.window;
    }
  }
});

function materialTokens(theme, relative = false) {
  const selector = (suffix) => `:is(${scope}${suffix}, ${suffix ? suffix + ' ' : ''}.vmx-design-preview--glass)`;
  const query = shell.nodes.find((node) => node.name === 'supports' && node.params.includes('oklch(from'));
  const readTheme = (from) => ({ ...vars(from, selector('')), ...(theme === 'dark' && vars(from, selector('[data-theme="dark"]'))) });
  return { ...readTheme(shell), ...(relative && readTheme(query)) };
}

// Conversion via linear sRGB and Oklab. Relative glows retain the hue of
// their palette token, so scaling its a and b pair scales chroma at that hue.
const multiply = (m, v) => m.map((row) => row.reduce((sum, weight, i) => sum + weight * v[i], 0));
const linear = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
function toOklab(color) {
  const lms = multiply([
    [0.4122214708, 0.5363325363, 0.0514459929],
    [0.2119034982, 0.6806995451, 0.1073969566],
    [0.0883024619, 0.2817188376, 0.6299787005],
  ], color.map((channel) => linear(channel / 255))).map(Math.cbrt);
  return multiply([
    [0.2104542553, 0.7936177850, -0.0040720468],
    [1.9779984951, -2.4285922050, 0.4505937099],
    [0.0259040371, 0.7827717662, -0.8086757660],
  ], lms);
}
function fromOklab(color) {
  const lms = multiply([
    [1, 0.3963377774, 0.2158037573],
    [1, -0.1055613458, -0.0638541728],
    [1, -0.0894841775, -1.2914855480],
  ], color).map((channel) => channel ** 3);
  return multiply([
    [4.0767416621, -3.3077115913, 0.2309699292],
    [-1.2684380046, 2.6097574011, -0.3413193965],
    [-0.0041960863, -0.7034186147, 1.7076147010],
  ], lms);
}
function glowColor(value, tokens, base) {
  if (!value.startsWith('oklch(')) return rgb(value, tokens, base);
  const parsed = value.match(/^oklch\(from var\((--[\w-]+)\) ([\d.]+) min\(c \* ([\d.]+), ([\d.]+)\) h\)$/);
  assert.ok(parsed, value);
  const [, source, lightness, scale, cap] = parsed;
  const [, a, b] = toOklab(rgb(tokens[source], tokens, base));
  const chroma = Math.hypot(a, b);
  let factor = Math.min(Number(scale), chroma > 0 ? Number(cap) / chroma : Infinity);
  let channels = fromOklab([Number(lightness), a * factor, b * factor]);
  // Keep the paper lightness at the display gamut boundary.
  while (channels.some((c) => c < -0.00001 || c > 1.00001)) {
    factor *= 0.95;
    channels = fromOklab([Number(lightness), a * factor, b * factor]);
  }
  return channels.map((c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
}
const colorContrast = (a, b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

test('ink and ink-soft pass on all four materials in every palette and theme', (t) => {
  const floors = {};
  let checks = 0;
  for (const theme of ['light', 'dark']) {
    for (const palette of ['default', 'forest', 'ocean', 'plum', 'cherry', 'mono']) {
      const mode = `[data-theme="${theme}"]`;
      const accent = `[data-palette="${palette}"]`;
      for (const relative of [false, true]) {
        const tokens = {
          ...vars(baseSheet, ':root, [data-theme="light"]'), ...vars(baseSheet, mode),
          ...vars(baseSheet, accent), ...vars(baseSheet, mode + accent), ...materialTokens(theme, relative),
        };
        const bg = rgb(tokens['--clr-bg'], tokens);
        const colors = [bg, ...[1, 2, 3].map((i) => glowColor(tokens[`--g-glow-${i}`], tokens, bg))];
        // Every gradient stop/overlap lies within the per-channel bounds.
        const bounds = [Math.min, Math.max].map((op) => bg.map((_, i) => op(...colors.map((color) => color[i]))));
        for (const material of ['plate', 'paper', 'bar', 'sheet']) {
          const backdrops = ['plate', 'paper'].includes(material) ? bounds : [[0, 0, 0], [255, 255, 255]];
          for (const backdrop of backdrops) {
            const surface = rgb(tokens[`--g-${material}`], tokens, backdrop);
            for (const ink of ['--clr-ink', '--clr-ink-soft']) {
              const ratio = colorContrast(rgb(tokens[ink], tokens), surface);
              const key = `${theme} ${material}`;
              floors[key] = Math.min(floors[key] ?? Infinity, ratio);
              checks += 1;
              assert.ok(ratio >= 4.5, `${key} ${palette} ${ink}, relative glow ${relative}: ${ratio.toFixed(3)}:1`);
            }
          }
        }
      }
    }
  }
  t.diagnostic(`${checks} comparisons. ${Object.entries(floors).map(([key, ratio]) => `${key} ${ratio.toFixed(2)}:1`).join(', ')}`);
});

test('the page\'s own words cannot be read through a bar, blurred or not', () => {
  for (const theme of ['light', 'dark']) {
    for (const palette of ['default', 'forest', 'ocean', 'plum', 'cherry', 'mono']) {
      const mode = `[data-theme="${theme}"]`;
      const accent = `[data-palette="${palette}"]`;
      const tokens = {
        ...vars(baseSheet, ':root, [data-theme="light"]'), ...vars(baseSheet, mode),
        ...vars(baseSheet, accent), ...vars(baseSheet, mode + accent), ...materialTokens(theme, true),
      };
      const [paper, word] = ['--clr-bg', '--clr-ink'].map((name) => rgb(tokens['--g-bar'], tokens, rgb(tokens[name], tokens)));
      const ratio = colorContrast(paper, word);
      assert.ok(ratio < 1.2, `${theme} ${palette}: a word under the bar stands out ${ratio.toFixed(2)}:1`);
    }
  }
});

test('only chrome and sheets request live blur, with paired WebKit declarations', () => {
  let liveRules = 0;
  const plateClasses = new Set();
  const stylesheets = [shell, sheet, landing, library];
  for (const css of stylesheets) {
    css.walkDecls('--g-plate-bg', ({ parent }) => {
      for (const [name] of parent.selector.matchAll(/\.(?:vmx|lp|vw|ad)-[\w-]+/g)) {
        if (name !== '.lp-root') plateClasses.add(name);
      }
    });
  }
  for (const css of stylesheets) css.walkRules((rule) => {
    if ((css === landing || css === library) && !rule.selector.startsWith(scope)) return;
    const props = Object.fromEntries(rule.nodes.filter((node) => node.type === 'decl').map(({ prop, value }) => [prop, value]));
    assert.equal(props['backdrop-filter'], props['-webkit-backdrop-filter'], rule.selector);
    if (!props['backdrop-filter'] || props['backdrop-filter'] === 'none') return;
    liveRules += 1;
    assert.ok(['var(--g-solid, var(--g-bar))', 'var(--g-solid, var(--g-sheet))'].includes(props['--g-panel-bg']), rule.selector);
    assert.match(props['backdrop-filter'], /var\(--g-live-blur, var\(--g-blur\)\)/);
    for (const [name] of rule.selector.matchAll(/\.[\w-]+/g)) assert.ok(!plateClasses.has(name), name);
    // A live material is the surface itself or its own pseudo-element.
    for (const selector of rule.selectors) {
      const scoped = selector.slice(scope.length).trim();
      const members = scoped.startsWith(':is(') ? postcss.list.comma(scoped.slice(4, -1)) : [scoped];
      for (const member of members) assert.ok(!/\s/.test(member), member);
    }
  });
  assert.equal(liveRules, 5);
  assert.match(materialTokens('light')['--g-blur'], /^blur\(22px\)/);
  assert.match(sheet.toString(), /\[role="dialog"\][^{]+\) \* \{\s*--g-live-blur: none/);
});

test('glass fallbacks resolve to solid surfaces, with a stronger contrast border', () => {
  for (const fallback of ['supports not ((backdrop-filter', 'prefers-reduced-transparency', 'prefers-contrast', 'forced-colors', 'print']) {
    const rules = [...shell.nodes, ...sheet.nodes].filter((node) => node.type === 'atrule' && `${node.name} ${node.params}`.includes(fallback));
    assert.match(rules.map(String).join('\n'), /--g-solid: (var\(--clr-surface\)|Canvas)/, fallback);
    assert.match(rules.map(String).join('\n'), /--g-live-blur: none/, fallback);
  }
  assert.match(shell.toString(), /prefers-contrast: more\)\s*\{\s*:root[^\{]+\{ --g-hair: var\(--clr-ink\)/);
  assert.match(shell.toString(), /--g-hair: CanvasText/);
});

test('the fixed stage is the first child of the app and standalone Atlas', () => {
  const stage = '<div className="vmx-stage" aria-hidden="true" />';
  assert.match(app, /className=\{`vmx-app[^\n]+\n\s*<div className="vmx-stage"/);
  assert.ok(read('src/atlas-main.jsx').includes('<div className="vmx-app is-focus">\n      ' + stage));
  assert.equal(cssProps(shell, '.vmx-stage').display, 'none');
  const props = vars(shell, `${scope} .vmx-stage`);
  assert.equal(props.position, 'fixed');
  assert.equal(props.inset, '0');
  assert.equal(props['z-index'], '-1');
  assert.equal(props['pointer-events'], 'none');
  assert.equal([...materialTokens('light')['--g-field'].matchAll(/radial-gradient/g)].length, 3);
});

test('the appearance menu builds the new preview from the shared stage and material tokens', () => {
  assert.match(picker, /className="vmx-design-preview-plate"><i \/><i \/>/);
  assert.match(picker, /className="vmx-design-preview-tabs"><i \/><i \/><i \/>/);
  assert.equal(vars(sheet, '.vmx-design-preview--glass').background, 'var(--g-field, var(--clr-bg))');
  assert.equal(vars(sheet, '.vmx-design-preview--glass > span').background, 'var(--g-bar)');
});
