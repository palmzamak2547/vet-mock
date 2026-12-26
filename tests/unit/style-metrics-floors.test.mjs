// ============================================================
// style-metrics-floors.test.mjs — what styles.css actually resolves to
// ============================================================
// Four defects the 2026-09-20 UI audit measured on real screens, each one a
// number the cascade produced rather than a number anyone wrote down:
//
//   - Thai heading metrics. On a 390px phone the subject-card title ran at
//     16px / 1.2, and the sara u under "สุข" sat on the mai tho over "เนื้อ"
//     on the next line. The Home hero h1 ran at 1.15 with -0.01em tracking,
//     against the 1.2 / 0 rule for headings that can carry Thai.
//   - Touch targets. The controls added for exam week (wrap-up strip and
//     entry buttons, the reading-mode switch, the lecturer buttons and names,
//     the topic screen's reveal switch) measured 18-39px tall against the
//     44px floor. The sticky wrap-up index takes the 36px compromise instead,
//     because at 44px the bar would cover the heading of the item it jumps to.
//   - Opacity on text. The countdown's day letters (ink-soft at 0.7, 0.45 on
//     weekends) and the XP chip's total (0.75) blended below 4.5:1.
//   - A cascade bug. `.vmx-lect-cover-foot .s { padding: 0 }` and
//     `.vmx-lect-cover .s { padding: 2px 10px 10px }` are both (0,2,0), the
//     later one won, and the session date sat 10px right of the deck title.
//
// No browser runs here, so this resolves the cascade itself: every rule in
// styles.css, its @media conditions at a given viewport width, selector
// specificity, source order, !important, inheritance, and the one piece of
// the user-agent sheet that matters for these properties (form controls
// reset line-height and letter-spacing to `normal`). The selector matcher
// knows type, class, id and attribute selectors joined by descendant or
// child combinators; a selector with any pseudo-class is a state (hover,
// focus, disabled, :has) and is treated as not matching the resting element.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const CSS = read('../../src/styles.css') + '\n' + read('../../src/styles-vetcalc.css') + '\n' + read('../../src/styles-topic.css');
const XP_CHIP = read('../../src/components/XpChip.jsx');

// ── Stylesheet parsing ────────────────────────────────────────────────

/** Split on `sep` where it is not inside (), [] or a string. */
function splitTop(str, sep) {
  const out = [];
  let depth = 0;
  let quote = null;
  let cur = '';
  for (const ch of str) {
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth -= 1;
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

const BOX_SIDES = ['top', 'right', 'bottom', 'left'];

/** Declarations of one block, with the box shorthands expanded to longhands. */
function parseDecls(body) {
  const decls = [];
  for (const piece of splitTop(body, ';')) {
    const colon = piece.indexOf(':');
    if (colon <= 0) continue;
    const prop = piece.slice(0, colon).trim().toLowerCase();
    let value = piece.slice(colon + 1).trim();
    const important = /!\s*important$/i.test(value);
    if (important) value = value.replace(/\s*!\s*important$/i, '').trim();
    if (prop === 'padding' || prop === 'margin') {
      const v = value.split(/\s+/);
      const sides = [v[0], v[1] ?? v[0], v[2] ?? v[0], v[3] ?? v[1] ?? v[0]];
      BOX_SIDES.forEach((side, i) => decls.push({ prop: `${prop}-${side}`, value: sides[i], important }));
    } else if (prop === 'font') {
      // Only the keyword form is used on the controls under test. `font`
      // resets line-height with the rest; it never touches letter-spacing.
      if (value === 'inherit') decls.push({ prop: 'line-height', value: 'inherit', important });
    } else {
      decls.push({ prop, value, important });
    }
  }
  return decls;
}

function parseSheet(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  const walk = (text, conds) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open === -1) break;
      let prelude = text.slice(i, open);
      const semi = prelude.lastIndexOf(';');
      if (semi !== -1) prelude = prelude.slice(semi + 1);
      prelude = prelude.trim();
      let depth = 1;
      let j = open + 1;
      while (j < text.length && depth) {
        if (text[j] === '{') depth += 1;
        else if (text[j] === '}') depth -= 1;
        j += 1;
      }
      const body = text.slice(open + 1, j - 1);
      if (/^@(media|supports)\b/.test(prelude)) walk(body, [...conds, prelude]);
      else if (!prelude.startsWith('@')) {
        rules.push({ selectors: splitTop(prelude, ','), decls: parseDecls(body), conds, order: rules.length });
      }
      i = j;
    }
  };
  walk(src, []);
  return rules;
}

const RULES = parseSheet(CSS);

// ── Tokens and colours ────────────────────────────────────────────────

function tokenBlock(selector) {
  const at = CSS.indexOf(`${selector} {`);
  assert.notEqual(at, -1, `${selector} block is missing from styles.css`);
  const end = CSS.indexOf('\n}', at);
  const block = CSS.slice(at, end).replace(/\/\*[\s\S]*?\*\//g, '');
  return Object.fromEntries(
    [...block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)].map((m) => [m[1], m[2].trim()]),
  );
}

const LIGHT = tokenBlock(':root, [data-theme="light"]');
const THEMES = { light: LIGHT, dark: { ...LIGHT, ...tokenBlock('[data-theme="dark"]') } };

/** Substitute var() references until none are left. */
function resolveVars(value, tokens = LIGHT) {
  let v = String(value);
  for (let n = 0; n < 8 && v.includes('var('); n += 1) {
    v = v.replace(/var\((--[a-z0-9-]+)(?:,\s*([^()]+))?\)/gi, (_, name, fallback) => {
      const got = tokens[name] ?? fallback;
      assert.ok(got !== undefined, `${name} is not a token and has no fallback`);
      return got.trim();
    });
  }
  return v;
}

function rgb(value, tokens) {
  const v = resolveVars(value, tokens).trim();
  let m;
  if ((m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i))) {
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  if ((m = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)$/))) {
    return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  }
  if ((m = v.match(/^color-mix\(in srgb, (#[0-9a-f]{3,6}) ([\d.]+)%, transparent\)$/i))) return [...rgb(m[1], tokens).slice(0, 3), +m[2] / 100];
  return assert.fail(`cannot read the colour ${value}`);
}

const over = (top, base) => [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3])).concat(1);
const luminance = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// ── Media conditions ──────────────────────────────────────────────────

function mediaPartHolds(part, env) {
  if (/\bprint\b/.test(part) || /^\s*not\b/.test(part)) return false;
  const features = [...part.matchAll(/\(([^()]+)\)/g)].map((m) => m[1].trim());
  return features.every((f) => {
    let m;
    if ((m = f.match(/^max-width:\s*([\d.]+)px$/))) return env.width <= +m[1];
    if ((m = f.match(/^min-width:\s*([\d.]+)px$/))) return env.width >= +m[1];
    // Phones are coarse and hoverless, desktops fine and hovering.
    if ((m = f.match(/^hover:\s*(\w+)$/))) return (m[1] === 'hover') === env.width > 1023;
    if ((m = f.match(/^pointer:\s*(\w+)$/))) return (m[1] === 'fine') === env.width > 1023;
    return false; // reduced motion, landscape, anything unmodelled: the default reader has none
  });
}

function condHolds(cond, env) {
  if (cond.startsWith('@supports')) return !/^@supports\s+not\b/.test(cond);
  return splitTop(cond.replace(/^@media\s*/, ''), ',').some((part) => mediaPartHolds(part, env));
}

// ── Selectors ─────────────────────────────────────────────────────────

/** A document node: `el('button.vmx-lect-btn.is-primary')`. */
function el(spec) {
  const [tag, ...classes] = spec.split('.');
  return { tag, classes: new Set(classes) };
}

function parseCompound(c) {
  const m = c.match(/^(\*|[a-z][a-z0-9-]*)?((?:[.#][\w-]+|\[[^\]]+\]|:root)*)$/i);
  if (!m) return null;
  const tag = m[1] && m[1] !== '*' ? m[1].toLowerCase() : null;
  const classes = [...m[2].matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
  const ids = [...m[2].matchAll(/#([\w-]+)/g)].map((x) => x[1]);
  const attrs = [...m[2].matchAll(/\[[^\]]+\]/g)].length;
  const root = m[2].includes(':root');
  return { tag, classes, ids, attrs, root, spec: [ids.length, classes.length + attrs + (root ? 1 : 0), tag ? 1 : 0] };
}

const parsedSelectors = new Map();
function parseSelector(sel) {
  if (parsedSelectors.has(sel)) return parsedSelectors.get(sel);
  let result = null;
  const bare = sel.replace(/\[[^\]]*\]/g, '[]');
  if (!/::?(?!root\b)[a-z-]/i.test(bare) && !/[+~]/.test(bare)) {
    const tokens = sel.replace(/\s*>\s*/g, ' > ').trim().split(/\s+/);
    const parts = [];
    let comb = null;
    let ok = true;
    for (const t of tokens) {
      if (t === '>') { comb = '>'; continue; }
      const c = parseCompound(t);
      if (!c) { ok = false; break; }
      parts.push({ c, comb: parts.length ? (comb || ' ') : null });
      comb = null;
    }
    if (ok && parts.length) {
      const spec = parts.reduce((s, p) => s.map((n, i) => n + p.c.spec[i]), [0, 0, 0]);
      result = { parts, spec };
    }
  }
  parsedSelectors.set(sel, result);
  return result;
}

function compoundMatches(c, node) {
  if (c.tag && c.tag !== node.tag) return false;
  if (c.root && node.tag !== 'html') return false;
  if (c.ids.length || c.attrs) return false; // the chains below carry neither
  return c.classes.every((k) => node.classes.has(k));
}

function selectorMatches({ parts }, chain) {
  const rec = (pi, ni) => {
    if (!compoundMatches(parts[pi].c, chain[ni])) return false;
    if (pi === 0) return true;
    if (parts[pi].comb === '>') return ni > 0 && rec(pi - 1, ni - 1);
    for (let k = ni - 1; k >= 0; k -= 1) if (rec(pi - 1, k)) return true;
    return false;
  };
  return rec(parts.length - 1, chain.length - 1);
}

const cmpSpec = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);

/** The winning author declaration of `prop` on the last node of `chain`. */
function declared(chain, prop, env) {
  let best = null;
  for (const rule of RULES) {
    if (!rule.conds.every((c) => condHolds(c, env))) continue;
    let spec = null;
    for (const sel of rule.selectors) {
      const p = parseSelector(sel);
      if (p && selectorMatches(p, chain) && (!spec || cmpSpec(p.spec, spec) > 0)) spec = p.spec;
    }
    if (!spec) continue;
    for (const d of rule.decls) {
      if (d.prop !== prop) continue;
      const cand = { value: d.value, important: d.important, spec, order: rule.order };
      if (!best
        || (cand.important && !best.important)
        || (cand.important === best.important
          && (cmpSpec(cand.spec, best.spec) > 0
            || (cmpSpec(cand.spec, best.spec) === 0 && cand.order >= best.order)))) best = cand;
    }
  }
  return best;
}

const INHERITED = new Set(['line-height', 'letter-spacing', 'color', 'font-family', 'text-transform', 'font-variant-numeric']);
// Every engine's UA sheet resets these on form controls, so a <button>
// does not inherit them from body. font-family too (the UA `font:` shorthand
// on buttons): now that font-family inherits in this model, a Thai label on a
// button that names no face must not read as Sarabun here while the browser
// draws it in the system face.
const UA_FORM_RESET = { tags: new Set(['button', 'input', 'select', 'textarea']), props: new Set(['line-height', 'letter-spacing', 'font-family']) };

/** The computed value of `prop` for the last node of `chain`, or null for the initial value. */
function computed(chain, prop, env) {
  for (let n = chain.length; n > 0; n -= 1) {
    const d = declared(chain.slice(0, n), prop, env);
    if (d && d.value !== 'inherit') return d.value;
    if (!d && UA_FORM_RESET.tags.has(chain[n - 1].tag) && UA_FORM_RESET.props.has(prop)) return 'normal';
    if (!d && !INHERITED.has(prop)) return null;
  }
  return null;
}

const px = (value) => {
  if (value === null) return 0;
  const m = resolveVars(value).match(/^(-?[\d.]+)px$/);
  assert.ok(m || resolveVars(value) === '0', `${value} is not a px length`);
  return m ? +m[1] : 0;
};

const PHONE = { width: 390 };
const DESKTOP = { width: 1280 };

const APP = ['html', 'body', 'div', 'div.vmx-app', 'main.vmx-main'].map(el);
const chain = (...specs) => [...APP, ...specs.map(el)];

// ── The sheet parsed ──────────────────────────────────────────────────

test('the cascade model reads the stylesheet it is testing', () => {
  assert.ok(RULES.length > 1500, `only ${RULES.length} rules parsed from styles.css`);
  // Two known answers: the 44px token, and html/body line-height reaching a div.
  assert.equal(resolveVars('var(--touch-min)'), '44px');
  assert.equal(computed(chain('div', 'p'), 'line-height', DESKTOP), '1.65');
  // The UA reset: a bare button does not inherit body's 1.65.
  assert.equal(computed(chain('div', 'button'), 'line-height', DESKTOP), 'normal');
});

// ── UI-03: Thai heading metrics ───────────────────────────────────────

test('the hero h1 keeps Thai heading metrics (line-height >= 1.4, letter-spacing 0) at every width', () => {
  const h1 = chain('div', 'div.vmx-hero', 'h1');
  for (const env of [PHONE, DESKTOP]) {
    const lh = resolveVars(computed(h1, 'line-height', env));
    const ls = computed(h1, 'letter-spacing', env);
    assert.ok(Number(lh) >= 1.4, `.vmx-hero h1 line-height ${lh} at ${env.width}px; the stacked marks of a wrapped Thai line need 1.4`);
    assert.ok(ls === null || ls === '0' || ls === 'normal', `.vmx-hero h1 letter-spacing ${ls} at ${env.width}px; negative tracking squeezes Thai tone marks together`);
  }
});

test('a wrapped subject-card title on a phone leaves room between a below-vowel and the next line\'s tone mark', () => {
  // 16px at 1.2 is 3.2px of leading: the sara u under สุข touched the mai
  // tho over เนื้อ. 1.35 gave 5.6px; since 5.350.0 every
  // heading has one line height, --lh-heading.
  const title = chain('div', 'div.vmx-subject-grid', 'button.vmx-subject-card', 'div.title');
  const lh = resolveVars(computed(title, 'line-height', PHONE));
  assert.ok(Number(lh) >= 1.4, `.vmx-subject-card .title line-height ${lh} at 390px`);
  assert.equal(computed(title, 'font-size', PHONE), '16px', 'the phone title size moved; re-check the leading against it');
});

// ── UI-10: touch targets ──────────────────────────────────────────────

const TOUCH = {
  'Home wrap-up strip button': chain('div', 'div.vmx-wrap-strip', 'button.vmx-wrap-strip-btn'),
  'topic-screen wrap-up entry button': chain('div', 'div.vmx-wrap-entry', 'button.vmx-wrap-entry-btn'),
  'wrap-up reading-mode switch': chain('div.vmx-wrap', 'div.vmx-wrap-mode', 'button'),
  'wrap-up reading-mode switch (on)': chain('div.vmx-wrap', 'div.vmx-wrap-mode', 'button.is-on'),
  'lecturer practice button': chain('div.vmx-lect-list', 'article.vmx-lect', 'div.vmx-lect-actions', 'button.vmx-lect-btn'),
  'lecturer primary practice button': chain('div.vmx-lect-list', 'article.vmx-lect', 'div.vmx-lect-actions', 'button.vmx-lect-btn.is-primary'),
  'lecturer name (opens the profile)': chain('div.vmx-lect-list', 'article.vmx-lect', 'header.vmx-lect-head', 'button.vmx-lect-name'),
  'topic-screen reveal switch': chain('div.vmx-lect-list', 'article.vmx-lect', 'div.vmx-lect-reveal', 'div.vmx-reveal-toggle', 'button'),
  'topic-screen reveal switch (on)': chain('div.vmx-lect-list', 'article.vmx-lect', 'div.vmx-lect-reveal', 'div.vmx-reveal-toggle', 'button.is-on'),
};

test('the exam-week controls are at least 44px tall on a phone, and the box is the tap area', () => {
  // `* { box-sizing: border-box }` makes min-height the whole visible box.
  assert.equal(computed(chain('button'), 'box-sizing', PHONE), 'border-box');
  for (const [name, node] of Object.entries(TOUCH)) {
    for (const env of [PHONE, DESKTOP]) {
      const h = px(computed(node, 'min-height', env));
      assert.ok(h >= 44, `${name}: min-height ${h}px at ${env.width}px`);
      assert.match(String(computed(node, 'display', env)), /^(inline-)?flex$/, `${name}: needs a flex box to centre its label`);
      assert.equal(computed(node, 'align-items', env), 'center', `${name}: the label must sit in the middle of the taller box`);
    }
  }
});

test('the exam screen\'s reveal switch keeps its layout (only the topic-screen instance grew)', () => {
  // The same RevealTimingToggle renders under a written answer and a
  // matching set mid-exam. Exam-week layout there stays exactly as it was.
  for (const node of [
    chain('div.vmx-question', 'div.vmx-reveal-toggle', 'button'),
    chain('div.vmx-question', 'div.vmx-reveal-toggle', 'button.is-on'),
  ]) {
    for (const env of [PHONE, DESKTOP]) {
      assert.equal(computed(node, 'min-height', env), null);
      assert.equal(computed(node, 'padding-top', env), '5px');
      assert.equal(computed(node, 'padding-left', env), '11px');
    }
  }
});

test('the sticky wrap-up index uses the 36px compromise and stays shorter than the jump offset', () => {
  const index = chain('div.vmx-wrap', 'nav.vmx-wrap-index');
  const chip = chain('div.vmx-wrap', 'nav.vmx-wrap-index', 'a');
  const item = chain('div.vmx-wrap', 'div.vmx-wrap-group', 'article.vmx-wrap-item');
  for (const env of [PHONE, DESKTOP]) {
    const chipH = px(computed(chip, 'min-height', env));
    assert.equal(chipH, 36, `wrap-index chip min-height ${chipH}px at ${env.width}px`);
    const bar = chipH + px(computed(index, 'padding-top', env)) + px(computed(index, 'padding-bottom', env));
    const offset = px(computed(item, 'scroll-margin-top', env));
    assert.ok(bar <= offset, `the sticky index is ${bar}px tall and an item it jumps to stops ${offset}px down: the bar covers its heading`);
  }
});

// ── UI-13: opacity on text ────────────────────────────────────────────

/** Effective contrast of a text node: its colour times every opacity down the chain, over `bg`. */
function textContrast(node, env, tokens, bgValue) {
  const bg = rgb(bgValue, tokens);
  let alpha = 1;
  for (let n = 1; n <= node.length; n += 1) {
    const o = declared(node.slice(0, n), 'opacity', env);
    if (o) alpha *= Number(o.value);
  }
  const fg = rgb(computed(node, 'color', env), tokens);
  return ratio(over([fg[0], fg[1], fg[2], fg[3] * alpha], bg), bg);
}

const COUNTDOWN = ['section.vmx-countdown', 'button.vmx-countdown-strip'];
const day = (mod, part) => chain(...COUNTDOWN, `span.vmx-countdown-day${mod}`, `span.${part}`);

test('the countdown strip\'s day letters and dates clear 4.5:1 in both themes, weekends included', () => {
  for (const env of [PHONE, DESKTOP]) {
    for (const [theme, tokens] of Object.entries(THEMES)) {
      for (const mod of ['', '.is-weekend', '.is-exam', '.is-done']) {
        for (const part of ['vmx-countdown-dow', 'vmx-countdown-daynum']) {
          const r = textContrast(day(mod, part), env, tokens, 'var(--clr-surface)');
          assert.ok(r >= 4.5, `${part}${mod || ''} ${r.toFixed(2)}:1 in ${theme} at ${env.width}px`);
        }
      }
    }
  }
});

test('weekend dates still recede from weekday dates, with a token instead of opacity', () => {
  for (const [theme, tokens] of Object.entries(THEMES)) {
    const weekday = textContrast(day('', 'vmx-countdown-daynum'), DESKTOP, tokens, 'var(--clr-surface)');
    const weekend = textContrast(day('.is-weekend', 'vmx-countdown-daynum'), DESKTOP, tokens, 'var(--clr-surface)');
    assert.ok(weekend < weekday, `${theme}: a weekend date (${weekend.toFixed(2)}) reads as strongly as a weekday (${weekday.toFixed(2)})`);
  }
  // Today's date keeps its filled circle on a weekend too.
  assert.equal(computed(day('.is-weekend.is-today', 'vmx-countdown-daynum'), 'color', DESKTOP), 'var(--clr-sage-on)');
});

/** The inline style object of the first element after `marker`. */
function inlineStyle(src, marker) {
  const at = src.indexOf(marker);
  assert.notEqual(at, -1, `${marker} is no longer in the source`);
  const open = src.indexOf('style={{', at);
  const close = src.indexOf('}}', open);
  assert.ok(open !== -1 && close !== -1 && open - at < 600, `could not isolate the inline style after ${marker}`);
  return src.slice(open + 'style={{'.length, close);
}

test('the XP chip total clears 4.5:1 in both themes', () => {
  const chip = chain('header.vmx-header', 'div.vmx-header-right', 'button.vmx-xp-chip');
  const total = inlineStyle(XP_CHIP, 'className="vmx-xp-chip-total"');
  const opacity = Number((total.match(/\bopacity:\s*([\d.]+)/) || [null, 1])[1]);
  const color = computed(chip, 'color', DESKTOP);
  const fill = computed(chip, 'background', DESKTOP);
  // The chip sits in the header, on the page or on a surface card.
  for (const [theme, tokens] of Object.entries(THEMES)) {
    for (const page of ['var(--clr-bg)', 'var(--clr-surface)']) {
      const bg = over(rgb(fill, tokens), rgb(page, tokens));
      const fg = rgb(color, tokens);
      const r = ratio(over([fg[0], fg[1], fg[2], opacity], bg), bg);
      assert.ok(r >= 4.5, `XP total ${r.toFixed(2)}:1 in ${theme} on ${page}`);
    }
  }
});

// ── UI-15: the deck card's session date ───────────────────────────────

test('the session date under a deck cover starts on the same left edge as the deck title', () => {
  const cover = ['div.vmx-lect-list', 'article.vmx-lect', 'div.vmx-lect-strip', 'div.vmx-lect-cover'];
  const title = chain(...cover, 'button.vmx-lect-cover-hit', 'span.t');
  const date = chain(...cover, 'div.vmx-lect-cover-foot', 'span.s');
  // Left inset from the card's edge: margin plus padding of every box inside it.
  const inset = (node, env) => {
    let sum = 0;
    for (let n = APP.length + cover.length + 1; n <= node.length; n += 1) {
      const box = node.slice(0, n);
      sum += px(computed(box, 'padding-left', env)) + px(computed(box, 'margin-left', env));
    }
    return sum;
  };
  for (const env of [PHONE, DESKTOP]) {
    const t = inset(title, env);
    const s = inset(date, env);
    assert.ok(Math.abs(t - s) <= 1, `deck title starts ${t}px in, session date ${s}px in, at ${env.width}px`);
    assert.equal(px(computed(date, 'padding-bottom', env)), 0, 'the date carries a second bottom padding under the footer\'s');
  }
});

// ── The warning line ──────────────────────────────────────────────────

test('a warning in a line of text brings no margin of its own', () => {
  // The flag under an answer's key had taken the same class name, and its air above and below went to every warning:
  // 10 px over the words in each error box, form and calculator row.
  for (const side of ['margin-top', 'margin-bottom']) assert.equal(px(computed(chain('span.vmx-caution'), side, PHONE)), 0, side);
  assert.equal(px(computed(chain('div.vmx-flag-line'), 'margin-top', PHONE)), 10);
});

// ── UI-02: the exam-week labels read in the page's Thai face ──────────
// The wrap-up page and the Home countdown are what a student reads the night
// before a paper. Their small labels were a Latin eyebrow style — the mono
// face, 0.06-0.1em tracking, uppercase — set on Thai: JetBrains Mono has no
// Thai glyphs, so "สอบกลางภาค", "ชม. นาที วินาที" and the wrap-up pills fell
// back to the loopless IBM Plex face beside the looped Sarabun around them,
// with gaps between the letters. Digits may stay tabular; the face and the
// tracking may not.

/** The first face a font-family value asks for, var() resolved. */
const firstFace = (value) => (value === null ? null
  : resolveVars(value).split(',')[0].replace(/['"]/g, '').trim());

function assertThaiLabel(name, node) {
  for (const env of [PHONE, DESKTOP]) {
    const face = firstFace(computed(node, 'font-family', env));
    assert.equal(face, 'Sarabun', `${name}: font-family starts with ${face} at ${env.width}px`);
    const ls = computed(node, 'letter-spacing', env);
    assert.ok(ls === null || ls === '0' || ls === 'normal', `${name}: letter-spacing ${ls} at ${env.width}px pulls Thai marks off their consonants`);
    const tt = computed(node, 'text-transform', env);
    assert.ok(tt === null || tt === 'none', `${name}: text-transform ${tt} at ${env.width}px`);
  }
}

const WRAP_ITEM = ['div.vmx-wrap', 'section.vmx-wrap-group', 'article.vmx-wrap-item'];
const COUNTDOWN_LEAD = ['section.vmx-countdown', 'div.vmx-countdown-lead'];
const EXAM_WEEK_LABELS = {
  'wrap-up eyebrow': chain('div.vmx-wrap', 'header.vmx-wrap-hero', 'div.vmx-wrap-eyebrow'),
  'wrap-up pill': chain('div.vmx-wrap', 'header.vmx-wrap-hero', 'div.vmx-wrap-meta', 'span.vmx-wrap-pill'),
  'wrap-up list label': chain(...WRAP_ITEM, 'div.vmx-wrap-cols', 'div.vmx-wrap-list', 'div.vmx-wrap-list-label'),
  'wrap-up source line': chain(...WRAP_ITEM, 'div.vmx-wrap-cols', 'div.vmx-wrap-list', 'ul', 'li', 'small.vmx-wrap-src'),
  'topic-screen wrap-up eyebrow': chain('section.vmx-wrap-entry', 'div.vmx-wrap-entry-text', 'div.vmx-wrap-entry-eyebrow'),
  'Home wrap-up strip label': chain('div.vmx-wrap-strip', 'span.vmx-wrap-strip-label'),
  'countdown eyebrow': chain(...COUNTDOWN_LEAD, 'span.vmx-countdown-eyebrow'),
  'countdown eyebrow date range': chain(...COUNTDOWN_LEAD, 'span.vmx-countdown-eyebrow', 'span'),
  'countdown units (ชม. นาที วินาที)': chain(...COUNTDOWN_LEAD, 'span.vmx-countdown-clock', 'i'),
  'countdown units under a day': chain('section.vmx-countdown.is-hours', 'div.vmx-countdown-lead', 'span.vmx-countdown-clock', 'i'),
};

test('UI-02: the wrap-up and countdown labels are Sarabun, untracked and not uppercased', () => {
  for (const [name, node] of Object.entries(EXAM_WEEK_LABELS)) assertThaiLabel(name, node);
});

test('UI-02: the wrap-up pills keep their dates aligned with tabular digits, and the countdown digits are Sarabun', () => {
  const pill = EXAM_WEEK_LABELS['wrap-up pill'];
  for (const env of [PHONE, DESKTOP]) {
    assert.equal(computed(pill, 'font-variant-numeric', env), 'tabular-nums');
    const digits = chain(...COUNTDOWN_LEAD, 'span.vmx-countdown-clock', 'b');
    assert.match(resolveVars(computed(digits, 'font-family', env)), /^'?"?Sarabun/);
  }
});

// ── UI-01: every small label that carries Thai follows the same rule ──
// The eyebrow style (mono, tracked, uppercase) was on Thai labels well
// beyond the exam-week screens: Results' "ถูก ผิด ข้าม" and kickers, the
// review's "คำตอบของคุณ:", the lecturer format chip, the deck counts that
// rendered "ทุกประเภท  101  ข้อ" with mono-width spaces, the footer's
// "เกี่ยวกับ" at 0.88px. `.vmx-eyebrow` is the one tokenised label style;
// the class rules below keep their size and colour and take its face,
// tracking and case.
const THAI_LABELS = {
  'shared eyebrow': chain('div', 'div.vmx-eyebrow'),
  'kicker': chain('div', 'div.vmx-kicker'),
  'Results stat label (ถูก ผิด ข้าม)': chain('div.vmx-stat-grid', 'div.vmx-stat-card', 'div.vmx-stat-lbl'),
  'Review answer key (คำตอบของคุณ:)': chain('div.vmx-review-item', 'div.vmx-review-ans', 'span.k'),
  'instant-feedback key (เฉลย)': chain('div.vmx-question-card', 'div.vmx-instant-feedback', 'div.a', 'span.k'),
  'past-paper origin chip (อิงแนวเดิม)': chain('div.vmx-question-card', 'div.vmx-qtype-badge', 'span.vmx-origin-chip'),
  'lecturer format chip': chain('div.vmx-lect-list', 'article.vmx-lect', 'header.vmx-lect-head', 'span.vmx-lect-chip'),
  'deck count under a cover': chain('div.vmx-lect-list', 'article.vmx-lect', 'div.vmx-lect-strip', 'div.vmx-lect-cover', 'div.vmx-lect-cover-foot', 'span.c'),
  'chip': chain('div.vmx-chip-row', 'button.vmx-chip'),
  'Home next-exam label': chain('section', 'span.vmx-next-exam-label'),
  'footer heading': chain('footer.vmx-footer', 'nav.vmx-footer-col', 'h2'),
  'key above the topic cards': chain('div.vmx-topic-list', 'div.vmx-topic-key', 'span.vmx-key'),
  'sidebar heading': chain('aside.vmx-sidebar', 'nav.vmx-sidebar-nav', 'p.vmx-sidebar-heading'),
  'coach key': chain('div', 'span.vmx-coach-k'),
  'spaced-repetition interval': chain('div', 'button.vmx-sr-btn', 'div.sub'),
  'fill-in label': chain('div.vmx-question-card', 'label.vmx-fill-label'),
  'calculator field label': chain('div.vmx-calc-field', 'label'),
  // The วิธีใช้ guide's text controls and the hint's link (night-b block).
  'guide back': chain('div', 'button.vmx-guide-back'),
  'guide go': chain('div', 'button.vmx-guide-go'),
  'guide goal row': chain('div', 'button.vmx-guide-row'),
  'hint guide link': chain('div', 'button.vmx-feature-tip-more'),
  'matching answer label': chain('div', 'span.vmx-match-answer-label'),
  'lesson eyebrow': chain('div', 'p.vmx-lesson__eyebrow'),
  'lesson contents head': chain('div', 'p.vmx-lesson__tochead'),
  'lesson checks head': chain('div', 'p.vmx-lesson__checkshead'),
  'night rank label': chain('div', 'div.vmx-night-rank-label'),
  // Tags are codes until they are Thai: #อิงแนวข้อสอบ on Review.
  'tag pill': chain('div', 'span.vmx-tag-pill'),
};

test('UI-01: the Thai-bearing label classes are Sarabun, untracked and not uppercased', () => {
  for (const [name, node] of Object.entries(THAI_LABELS)) assertThaiLabel(name, node);
});

test('UI-01: the shared eyebrow is a Thai-safe label: 14px (the Thai floor), line-height at least 1.2, ink-soft', () => {
  const node = THAI_LABELS['shared eyebrow'];
  for (const env of [PHONE, DESKTOP]) {
    assert.equal(computed(node, 'font-size', env), '14px');
    assert.ok(Number(computed(node, 'line-height', env)) >= 1.2);
    assert.equal(computed(node, 'color', env), 'var(--clr-ink-soft)');
  }
});

test('UI-01: the header context pill carries no tracking', () => {
  // `:not(.is-quiet)` is a state the cascade model does not evaluate, so the
  // rule is read directly: 0.01em on "ทม.1 กลาง" was the last tracked Thai.
  const rule = CSS.match(/\.vmx-context-pill:not\(\.is-quiet\) \{([^}]*)\}/);
  assert.ok(rule, 'the context pill rule moved');
  assert.doesNotMatch(rule[1], /letter-spacing:\s*0?\.\d/);
});

// ── UI-18: icon buttons in one row share one shape ────────────────────
// Header on a phone: search (circle), sign-in (a rounded square, because
// the compact rule made it a 44px icon but it kept .vmx-btn's 12px radius)
// and theme (circle). Header on desktop: pill, rounded rectangle, circle.
// Exam toolbar: four circles and then the pin, a 10px-radius transparent
// square. Each row now has one shape per kind of control.
const HEADER_RIGHT = ['header.vmx-header', 'div.vmx-header-right'];
// The toolbar and the meta line share the card's one header row (11 Nov 2026).
const TOOLBAR = ['div.vmx-question-card', 'div.vmx-q-head', 'div.vmx-q-toolbar'];

test('UI-18: every icon-only control in the phone header and the exam toolbar is a circle', () => {
  const circles = {
    'header search': chain(...HEADER_RIGHT, 'button.vmx-cmdk-btn'),
    'header sign-in': chain(...HEADER_RIGHT, 'button.vmx-btn.vmx-btn-ghost.vmx-btn-sm.vmx-login-btn'),
    'header theme': chain(...HEADER_RIGHT, 'button.vmx-theme-btn'),
    'toolbar bookmark': chain(...TOOLBAR, 'button.vmx-bookmark-btn'),
    'toolbar note': chain(...TOOLBAR, 'button.vmx-note-btn'),
    'toolbar pin': chain(...TOOLBAR, 'button.vmx-note-btn.vmx-pin-btn'),
  };
  for (const [name, node] of Object.entries(circles)) {
    assert.equal(computed(node, 'border-radius', PHONE), '50%', `${name} at 390px`);
  }
  // The pin takes the toolbar's surface, not a transparent box of its own.
  assert.equal(computed(circles['toolbar pin'], 'background', PHONE), 'var(--clr-bg)');
  assert.equal(computed(chain(...TOOLBAR, 'button.vmx-note-btn.vmx-pin-btn.is-pinned'), 'background', PHONE), 'var(--clr-gold-soft)');
});

test('UI-18: on desktop the search and sign-in pills match, and theme stays a circle', () => {
  const search = computed(chain(...HEADER_RIGHT, 'button.vmx-cmdk-btn'), 'border-radius', DESKTOP);
  const signIn = computed(chain(...HEADER_RIGHT, 'button.vmx-btn.vmx-btn-ghost.vmx-btn-sm.vmx-login-btn'), 'border-radius', DESKTOP);
  assert.equal(search, '999px');
  assert.equal(signIn, search);
  assert.equal(computed(chain(...HEADER_RIGHT, 'button.vmx-theme-btn'), 'border-radius', DESKTOP), '50%');
});

test('UI-18: PinButton lets a toolbar class own its shape, and the exam toolbar uses it', () => {
  const pin = read('../../src/components/PinButton.jsx');
  assert.match(pin, /export default function PinButton\(\{ type, payload, label, compact = false, style, className \}\)/);
  // With a class, the inline box (radius, fill, border) is left to the class.
  assert.match(pin, /className=\{className \? `\$\{className\}\$\{pinned \? ' is-pinned' : ''\}` : undefined\}/);
  assert.match(pin, /style=\{className \? style : \{/);
  const q = read('../../src/components/Question.jsx');
  assert.match(q, /<PinButton\s+className="vmx-note-btn vmx-pin-btn"/);
});

// ── UI-07: the exam card's meta row and source toggle ─────────────────
test('UI-07: the exam card meta is a quiet Sarabun line, not a tracked uppercase pill', () => {
  const meta = chain('div.vmx-question-card', 'div.vmx-q-head', 'button.vmx-qtype-badge.vmx-q-meta');
  for (const env of [PHONE, DESKTOP]) {
    assert.equal(computed(meta, 'display', env), 'block');
    // Beside the controls (desktop) one line that truncates; on its own row
    // under them (phone) the whole line, wrapping only when it must.
    assert.equal(computed(meta, 'white-space', env), env === PHONE ? 'normal' : 'nowrap');
    assert.equal(computed(meta, 'text-overflow', env), env === PHONE ? 'clip' : 'ellipsis');
    assert.equal(computed(meta, 'font-size', env), '14px');
    assert.equal(computed(meta, 'border', env), '0');
    assert.equal(computed(meta, 'background', env), 'none');
  }
  assertThaiLabel('exam meta row', meta);
  assertThaiLabel('exam meta paper', chain('div.vmx-question-card', 'div.vmx-q-head', 'button.vmx-qtype-badge.vmx-q-meta', 'span.vmx-scope-chip'));
  // Wherever else the badge is used (VetWiki governance, spaced repetition,
  // the landing), it is a Thai-safe label too.
  assertThaiLabel('type badge', chain('div', 'span.vmx-qtype-badge'));
});

test('UI-07: the source toggle is a 44px tap target', () => {
  const toggle = chain('div.vmx-question-card', 'div', 'button.vmx-qsource-toggle');
  for (const env of [PHONE, DESKTOP]) {
    assert.ok(px(computed(toggle, 'min-height', env)) >= 44, `min-height at ${env.width}px`);
    assert.equal(computed(toggle, 'display', env), 'flex');
    assert.equal(computed(toggle, 'align-items', env), 'center');
  }
});

// ── UI-06: the Results action stack reads top to bottom ───────────────
// `.vmx-btn-row` reverses its children at 640px and below, which is right
// for a Back/Next pair (Next on top) and wrong for a list: on Results it put
// "ส่งเข้ากลุ่ม" first and "ดูเฉลย" last, and the visual order no longer
// matched the DOM or the Tab order (WCAG 1.3.2 / 2.4.3).
test('UI-06: a stacked button row keeps DOM order on a phone; a Back/Next pair still reverses', () => {
  assert.equal(computed(chain('div', 'div.vmx-btn-row.is-stack'), 'flex-direction', PHONE), 'column');
  assert.equal(computed(chain('div', 'div.vmx-btn-row'), 'flex-direction', PHONE), 'column-reverse');
  // On desktop the stack is a row that starts at the left, in the same order.
  assert.notEqual(computed(chain('div', 'div.vmx-btn-row.is-stack'), 'flex-direction', DESKTOP), 'row-reverse');
  assert.equal(computed(chain('div', 'div.vmx-btn-row.is-stack'), 'justify-content', DESKTOP), 'flex-start');
});

// ── UI-05: the subject colour has one home, and it is not a clipped rail ──
// Every list was a rounded card with a 4px absolute left stripe that the
// 16px corner clipped into a curved sliver (_c1, _d1, _t4 in the audit). The
// left-edge rail stayed banned, but a full-width 5px strip along the TOP edge
// is now the subject colour's home: adjacent cards carry different subject
// hues, so the strip differentiates them instead of repeating one rail. The
// topic screen keeps the stripe-free layout — there every card shared the
// SAME subject colour, so it said nothing. The topic card's three bordered
// boxes (lecturer, สรุป, VetWiki) become one row of text actions, each still
// a 44px target.
test('UI-05: the subject colour is a full-width top strip, not a side rail', () => {
  const accent = chain('div.vmx-subject-grid', 'button.vmx-subject-card', 'div.accent');
  for (const env of [PHONE, DESKTOP]) {
    assert.equal(computed(accent, 'top', env), '0');
    assert.equal(computed(accent, 'left', env), '0');
    assert.equal(computed(accent, 'right', env), '0');
    assert.equal(computed(accent, 'height', env), '5px');
    assert.equal(computed(accent, 'border-radius', env), '0');
  }
});

test('UI-05: topic-card actions are one row of borderless text actions, 44px tall', () => {
  const action = chain('div.vmx-topic-grid', 'article.vmx-topic-card', 'div.vmx-topic-actions', 'button.vmx-topic-action');
  const wide = chain('div.vmx-topic-grid', 'article.vmx-topic-card', 'div.vmx-topic-actions', 'button.vmx-topic-action.is-wide');
  for (const env of [PHONE, DESKTOP]) {
    for (const node of [action, wide]) {
      assert.equal(computed(node, 'border', env), '0');
      assert.equal(computed(node, 'background', env), 'none');
      assert.ok(px(computed(node, 'min-height', env)) >= 44);
      assert.equal(computed(node, 'align-items', env), 'center');
    }
    assert.notEqual(computed(wide, 'flex-basis', env), '100%', 'the lecturer still takes a line of its own');
  }
});

// b61d1eac put appearance:none on four select groups so iOS honours min-height.
// That removes the native arrow in every engine, and a `background` shorthand
// in the same rule would also reset any image drawn to replace it. Each group
// must draw its own arrow from a theme token, with room for it, in both themes.
test('the select groups that drop the native arrow draw their own, from a theme token, with room for it', () => {
  const selects = {
    'focus scene picker': chain('label.vmx-focus-scene-picker', 'select'),
    'study break': chain('section.vmx-study-break', 'select'),
    'motion settings': chain('details.vmx-motion-settings', 'select'),
    'mochi activity': chain('label.vmx-mochi-select', 'select'),
  };
  for (const env of [PHONE, DESKTOP]) {
    for (const [name, node] of Object.entries(selects)) {
      const where = `${name} at ${env.width}px`;
      assert.equal(declared(node, 'appearance', env)?.value, 'none', `${where} is the premise of this test`);
      assert.equal(declared(node, 'background', env), null, `${where}: a background shorthand would reset the arrow, use background-color`);
      const image = declared(node, 'background-image', env)?.value;
      assert.ok(image, `${where} draws no arrow`);
      assert.ok(!/#[0-9a-f]{3}|rgb/i.test(image), `${where}: the arrow must come from a theme token, not a fixed colour`);
      assert.ok(px(declared(node, 'padding-right', env).value) >= 28, `${where}: no room for the arrow, long labels would run under it`);
      const arrow = image.match(/var\(--[a-z0-9-]+\)/g)?.[0];
      assert.ok(arrow, `${where}: no token in the arrow`);
      const fill = declared(node, 'background-color', env).value;
      for (const [theme, tokens] of Object.entries(THEMES)) {
        const r = ratio(rgb(arrow, tokens), rgb(fill, tokens));
        assert.ok(r >= 3, `${where}: the arrow is ${r.toFixed(2)}:1 against its field in ${theme}, 3:1 needed for a control's graphic`);
      }
    }
  }
});

// Thai below 10px loses its tone marks on a 1x or 1.5x screen. The 2026-10-12
// review found the countdown's ชม./นาที/วินาที at 9-9.5px, the results seal's
// criterion line at 9.5px under 0.85 opacity, the answer stamp's ถูกแล้ว at
// 9px and two atlas counts at 9px. The landing's photo credit sits inside a
// fixed circle and is checked on screen, so this covers every other sheet
// (src/styles*.css), including ones added later.
test('no app stylesheet sets text below 10px', () => {
  const small = [];
  const sheets = readdirSync(new URL('../../src/', import.meta.url))
    .filter((f) => /^styles.*\.css$/.test(f) && f !== 'styles-landing.css');
  assert.ok(sheets.length >= 5, `found ${sheets.join(', ')}`);
  for (const file of sheets) {
    const css = read(`../../src/${file}`);
    css.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/font-size:\s*([0-9.]+)px/g)) {
        if (Number(m[1]) < 10) small.push(`${file}:${i + 1} ${m[0]}`);
      }
    });
  }
  assert.deepEqual(small, [], 'text this small is unreadable in Thai');
});
