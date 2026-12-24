// ============================================================
// Night-rank promotion reaches the results page
// ============================================================
// The promotion is decided in finishExam, before React switches to the
// results view, so a window event alone was fired into a room with no
// listener and the banner never showed (reproduced in the browser with a
// 01:00 clock). The stash carries it across the view switch.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stashPromotion, takePromotion, NIGHT_RANKS, NIGHT_RANK_EVENT } from '../../src/lib/night-rank.js';
import { loadModule, mount, textOf } from '../helpers/fake-react.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the stash is one-shot and only holds a real from/to pair', () => {
  assert.equal(takePromotion(), null);
  stashPromotion({ from: NIGHT_RANKS[0], to: NIGHT_RANKS[1] });
  const taken = takePromotion();
  assert.equal(taken.to.id, NIGHT_RANKS[1].id);
  assert.equal(takePromotion(), null, 'a second take must find nothing');
  stashPromotion({ from: null, to: NIGHT_RANKS[1] });
  assert.equal(takePromotion(), null, 'half a promotion is not stashed');
});

// Since 5.282.0 the promotion is said on Progress, in the night rank card, not
// between the score and what to do next: the stash now carries it there.
test('finishExam stashes the promotion before dispatching, and the night rank card takes it on mount', () => {
  const app = read('../../src/App.jsx');
  assert.match(app, /stashPromotion\(detail\);\n\s*window\.dispatchEvent\(new CustomEvent\(NIGHT_RANK_EVENT, \{ detail \}\)\);/);
  const card = read('../../src/components/NightRankCard.jsx');
  assert.match(card, /const pending = takePromotion\(\);\n\s*if \(pending\) setPromo\(pending\);/);
  assert.match(card, /window\.addEventListener\(NIGHT_RANK_EVENT, onPromo\);/, 'the live listener stays for events fired after mount');
  assert.equal(read('../../src/views/ResultsView.jsx').includes('takePromotion'), false, 'the results would take it first');
});

// A backup brought in on the open page can hold fewer late nights than the promotion that was just said there. The badge
// and its name are the student's rank now; the promotion is what happened, and is said only while it is still true.
test('the card names the rank of the history it was given, also after a promotion', async () => {
  const { default: Card } = await loadModule('src/components/NightRankCard.jsx');
  const nights = (n) => Array.from({ length: n }, () => ({ date: new Date(2026, 8, 20, 1, 0).getTime() }));
  const [from, to] = [NIGHT_RANKS[2], NIGHT_RANKS[3]];
  const heard = {};
  const before = globalThis.window;
  globalThis.window = { addEventListener: (name, fn) => { heard[name] = fn; }, removeEventListener() {} };
  try {
    const card = mount(Card, { history: nights(to.min) });
    heard[NIGHT_RANK_EVENT]({ detail: { from, to } });
    const promoted = textOf(card.flush());
    assert.match(promoted, /เลื่อนยศแล้ว/);
    assert.ok(promoted.includes(to.blurb));
    const restored = textOf(card.update({ history: nights(1) }));
    assert.ok(restored.includes(NIGHT_RANKS[1].blurb), restored);
    assert.ok(!restored.includes(to.blurb) && !/เลื่อนยศแล้ว/.test(restored), restored);
  } finally { globalThis.window = before; }
});
