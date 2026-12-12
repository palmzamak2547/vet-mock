// animateSafely (src/lib/motion/animate-safely.js) and the Chula sign-in screen.
//
// Element.animate throws a TypeError on a `linear(...)` easing in browsers older than the
// curve (Safari before 17.2 says only "Type error"). On 10 Dec 2026 the sign-in screen's
// address animation did exactly that and the screen failed to render for those students
// (4 reports from ChulaGateView in private.client_error_counts, release 5.337.2).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { animateSafely, SPRING_FALLBACK_EASING } from '../../src/lib/motion/animate-safely.js';

// An element as old Safari builds it: animate exists, and a linear() easing throws.
function oldSafariElement() {
  const calls = [];
  return {
    calls,
    animate(keyframes, options) {
      calls.push(options);
      if (/^linear\(/.test(String(options?.easing))) throw new TypeError('Type error');
      return { easing: options.easing, cancel() {} };
    },
  };
}

const SNAP = 'linear(0, 0.32, 0.712, 0.922, 1.008, 1.01, 1)';

test('an easing the browser rejects falls back to the cubic-bezier instead of throwing', () => {
  const el = oldSafariElement();
  const a = animateSafely(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: SNAP, fill: 'backwards' });
  assert.ok(a, 'the motion still runs');
  assert.equal(a.easing, SPRING_FALLBACK_EASING);
  assert.equal(el.calls.length, 2);
  assert.deepEqual(el.calls[1], { duration: 480, easing: SPRING_FALLBACK_EASING, fill: 'backwards' }, 'only the easing changes');
});

test('a browser that knows the curve gets it unchanged', () => {
  const el = { animate: (k, o) => ({ easing: o.easing }) };
  assert.equal(animateSafely(el, [], { easing: SNAP }).easing, SNAP);
});

test('no animate, or an animate that always throws, leaves the element settled without an error', () => {
  assert.equal(animateSafely(null, [], {}), null);
  assert.equal(animateSafely({}, [], {}), null);
  assert.equal(animateSafely({ animate() { throw new TypeError('Type error'); } }, [], { easing: SNAP }), null);
});

test('the sign-in screen starts every Web Animation through animateSafely', () => {
  const src = fs.readFileSync(fileURLToPath(new URL('../../src/views/ChulaGateView.jsx', import.meta.url)), 'utf8');
  assert.doesNotMatch(src, /\.animate\(/, 'ChulaGateView calls Element.animate directly; use animateSafely so an older browser cannot take the screen down');
  assert.match(src, /animateSafely\(g, /, 'the address glyphs no longer go through animateSafely');
});
