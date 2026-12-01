import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import postcss from 'postcss';

const read = (name) => readFileSync(new URL(`../../src/${name}`, import.meta.url), 'utf8');
const styles = postcss.parse(['styles-glass-shell.css', 'styles-glass.css', 'styles-glass-light.css'].map(read).join('\n'));
const landing = postcss.parse(read('styles-landing.css'));
landing.walkRules((rule) => {
  if (!rule.selector.startsWith(':root[data-design="glass"]')) rule.remove();
});
styles.append(landing.nodes);
const compositor = new Set(['transform', 'opacity']);
const inside = (node, testParent) => node && (testParent(node) || inside(node.parent, testParent));
const reduced = (node, mode) => inside(node, (at) => at.name === 'media' && at.params.includes(`(prefers-reduced-motion: ${mode})`));

function motionViolations(css) {
  const errors = [];
  const tokens = new Map();
  const reducedRules = new Set();
  css.walkDecls((decl) => {
    if (decl.prop.startsWith('--')) {
      if (!tokens.has(decl.prop)) tokens.set(decl.prop, []);
      tokens.get(decl.prop).push(decl.value);
    }
    if (decl.prop === 'animation' && decl.value === 'none' && reduced(decl, 'reduce')) {
      for (const selector of postcss.list.comma(decl.parent.selector)) reducedRules.add(selector);
    }
  });

  function transition(value, location, seen = new Set()) {
    for (const item of postcss.list.comma(value)) {
      const property = postcss.list.space(item)[0];
      if (property === 'none' || compositor.has(property)) continue;
      const token = /^var\((--[\w-]+)\)$/.exec(property)?.[1];
      if (!token || !tokens.has(token) || seen.has(token)) {
        errors.push(`${location}: ${property}`);
        continue;
      }
      for (const value of tokens.get(token)) transition(value, location, new Set([...seen, token]));
    }
  }

  css.walkDecls((decl) => {
    const { prop, value, parent: { selector } } = decl;
    if (/^(?:-webkit-)?transition(?:-property)?$/.test(prop)) transition(value, selector);
    if (inside(decl, (at) => /^(?:-webkit-)?keyframes$|^starting-style$/.test(at.name || '')) && !compositor.has(prop)) {
      errors.push(`${selector}: ${prop}`);
    }
    if (!/^animation(?:-name)?$/.test(prop) || value === 'none' || reduced(decl, 'no-preference')) return;
    for (const item of postcss.list.comma(selector)) {
      if (!reducedRules.has(item)) errors.push(`${item}: missing reduced-motion rule`);
    }
  });
  return errors;
}

test('Glass animates only transform or opacity and has a still state for each animation', () => {
  assert.deepEqual(motionViolations(styles), []);
});

test('the motion guard detects indirect paint transitions, layout keyframes and missing fallbacks', () => {
  const invalid = postcss.parse(`
    :root { --motion: box-shadow 100ms; }
    .plate { transition: var(--motion); animation: grow 100ms; }
    @keyframes grow { to { width: 100%; } }
  `);
  assert.deepEqual(motionViolations(invalid), [
    '.plate: box-shadow', '.plate: missing reduced-motion rule', 'to: width',
  ]);
});
