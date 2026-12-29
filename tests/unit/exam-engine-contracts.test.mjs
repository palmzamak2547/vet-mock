// ============================================================
// exam-engine-contracts.test.mjs — four promises the engine now keeps
// ============================================================
// startExam and the analytics memo live inside App.jsx and cannot be
// imported without React, so these pin the shape of the code the way
// panic-pool-size.test.mjs and boot-diet.test.mjs already do. The pool
// builder can be imported (src/lib/exam-pool.js), so promise 3 is run.
//
//   1. A caller's `mode` override reaches the session. VetWiki's
//      "ฝึกจากหัวข้อนี้" passed mode:'quick' and it was ignored, so after a
//      visit to โหมดสอบ the practice ran as a graded exam.
//   2. A curated set ('weak', 'wrong', 'bookmarks') keeps its order.
//      Both screens promise "เรียงตามความถี่ (ผิดบ่อยขึ้นก่อน)"; the pick
//      shuffled the pool and threw the order away.
//   3. The 'wrong' pool is sorted most-missed-first, so that promise is
//      true rather than merely un-shuffled.
//   4. The legacy-history fallback is a Map lookup. It was Array.find over
//      the whole loaded bank once per row that missed the compound key —
//      2,000 out-of-scope rows cost 52 ms on desktop V8 the moment the app
//      became usable, for lookups that all returned undefined.
//   5. The in-flight exam snapshot is written on pagehide/visibilitychange
//      and at most 3 s apart during continuous typing — it used to be a
//      resetting debounce that never fired while a student kept typing and
//      was discarded when the tab went away.
//   6. A predicted paper (keepOrder) waits for its own year's banks, not
//      every year's, draws bank questions only, and a written part of it
//      runs untimed.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildExamPool } from '../../src/lib/exam-pool.js';
import { stillWrong } from '../../src/lib/wrong-pool.js';

const APP = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function between(startMarker, endMarker) {
  const a = APP.indexOf(startMarker);
  assert.notEqual(a, -1, `missing marker: ${startMarker}`);
  const b = APP.indexOf(endMarker, a);
  assert.notEqual(b, -1, `missing end marker: ${endMarker}`);
  return APP.slice(a, b);
}

test('startExam reads the mode override and applies it like the timer overrides', () => {
  const fn = between('const startExam = async (overrides = {}) => {', 'const finishExam = async () => {');
  assert.match(fn, /const _mode = 'mode' in overrides \? overrides\.mode : mode;/);
  assert.match(fn, /if \('mode' in overrides\) setMode\(_mode\);/);
});

test('a curated set is picked in order; ordinary practice still shuffles', () => {
  const fn = between('const startExam = async (overrides = {}) => {', 'const finishExam = async () => {');
  // A predicted paper's list (keepOrder) is served in its own order too.
  assert.match(fn, /const ordered = USER_CURATED_MODES\.has\(_practiceMode\) \|\| keepOrder;/);
  assert.match(fn, /let ranked = ordered \? pool : shuffle\(pool\);/, 'the pick must only shuffle non-curated pools');
  // Panic Mode narrows and re-orders `ranked` between the shuffle and the
  // slice. That step must stay AFTER the curated check, or a most-missed-first
  // set would be re-sorted by provenance and stop being most-missed-first.
  assert.match(fn, /picked = ranked\.slice\(/, 'the pick no longer comes from the ranked list');
  // Anchor on the narrowing block itself: the gentle (rung 1) guard above it
  // also names overrides.panicPool, only to step aside for Panic sets.
  const narrowing = fn.indexOf('if (overrides.panicPool)');
  assert.ok(narrowing > 0, 'the Panic narrowing block is gone');
  assert.ok(
    fn.indexOf('let ranked = ordered') < narrowing
      && narrowing < fn.indexOf('picked = ranked.slice('),
    'the Panic narrowing must sit between the curated check and the slice',
  );
  assert.doesNotMatch(fn, /picked = shuffle\(pool\)\.slice/, 'the unconditional shuffle is back');
});

test('a predicted paper waits for its own year, draws bank questions only, and a written part is untimed', () => {
  const fn = between('const startExam = async (overrides = {}) => {', 'const finishExam = async () => {');
  // Offline the night before, the other years' banks may never have been fetched.
  assert.match(fn, /const needsFullRegistry = \(isUserCuratedPool && !yearHoldsIt\) \|\| \(Boolean\(onlyIds\) && !keepOrder\);/);
  assert.ok(fn.indexOf('const keepOrder =') < fn.indexOf('const needsFullRegistry ='), 'keepOrder must be known before the banks to wait for are chosen');
  // A personal question restored from a backup under a bank id is not part of the paper.
  assert.match(fn, /\(keepOrder \? QB : examQuestions\)\.filter\(/);
  const launch = between('const startPredictSet = ', 'const openWrapUp = ');
  assert.match(launch, /useTimer: whole \|\| timed,/, 'a written part runs untimed, the whole paper keeps its clock');
});

test('the adaptive set is selected, never shuffled, and skips the Panic narrowing', () => {
  const fn = between('const startExam = async (overrides = {}) => {', 'const finishExam = async () => {');
  assert.match(fn, /const isAdaptive = _practiceMode === 'adaptive' && _mode !== 'exam';/, 'exam mode is always a draw');
  // The adaptive pick replaces the shuffle+slice for its mode and must come
  // from the shared selector over the SAME pool the config screen counts.
  assert.match(fn, /picked = adaptiveSelect\(pool, \{/, 'the adaptive pick must come from the shared selector');
  assert.match(fn, /count: Math\.min\(qCount, pool\.length\)/, 'the adaptive pick must respect the requested count against the pool');
  // The Panic narrowing lives in the non-adaptive branch only: its
  // paper-proximity order is a different feature and must not silently
  // narrow an adaptive set.
  const adaptive = fn.slice(fn.indexOf('if (isAdaptive) {'), fn.indexOf('} else {'));
  assert.ok(adaptive.length > 0 && !adaptive.includes('panicPool'), 'the adaptive branch must not run the Panic narrowing');
});

test("the 'wrong' pool means still wrong, sorted most-missed-first", () => {
  // Membership comes from the shared definition (lib/wrong-pool.js) so the
  // pool, the home chip and the weak list cannot drift apart. The counts it
  // returns still drive the ordering both surfaces promise.
  const mk = (id, subject) => ({ id, subject, topic: 'fixture-topic', type: 'mcq', q: 'x', options: ['a', 'b'], answer: 0 });
  const questions = [mk(1, 'equine-medicine'), mk(2, 'equine-medicine'), mk(3, 'zoonoses'), mk(4, 'zoonoses'), mk(5, 'zoonoses')];
  const row = (q, correct, date) => ({ subject: q.subject, questionId: q.id, correct, date });
  const [once, relearnt, thrice, twice, never] = questions;
  const history = [
    row(once, false, 1),
    row(relearnt, false, 2), row(relearnt, false, 3), row(relearnt, true, 4),
    row(thrice, false, 5), row(thrice, false, 6), row(thrice, false, 7),
    row(twice, false, 8), row(twice, true, 9), row(twice, false, 10),
    row(never, true, 11),
  ];
  const pool = buildExamPool({
    questions, practiceMode: 'wrong', subject: 'all', topic: null, questionCategory: 'all', selectedYear: 5, history,
  });
  const key = (q) => `${q.subject}:${q.id}`;
  const { keys, counts } = stillWrong(history);
  assert.deepEqual(new Set(pool.map(key)), keys, 'membership must use the shared rule');
  assert.deepEqual(pool.map(key), [thrice, twice, once].map(key), 'most missed first, as both screens promise');
  assert.deepEqual(pool.map((q) => counts.get(key(q))), [3, 2, 1]);
});

test('the legacy-history fallback is an index lookup, not a scan of the bank', () => {
  const memo = between('const analytics = useMemo(() => {', 'const configPracticeMode =');
  assert.match(memo, /const qById = new Map\(\);/);
  assert.match(memo, /const q = h\.subject\s*\? qByCompound\.get\(h\.subject \+ ':' \+ h\.questionId\)\s*:\s*qById\.get\(h\.questionId\);/);
  assert.doesNotMatch(memo, /allQuestions\.find\(\(x\) => x\.id === h\.questionId\)/, 'the per-row bank scan is back');
  // "first question carrying that id" is what Array.find returned; the map
  // must be filled the same way or a colliding id resolves differently.
  assert.match(memo, /if \(!qById\.has\(q\.id\)\) qById\.set\(q\.id, q\);/);
});

test('the in-flight exam snapshot flushes on tab hide and has a write ceiling', () => {
  assert.match(APP, /const writeInflight = useCallback\(\(\) => \{/);
  const flush = between('const writeInflight = useCallback', 'const analytics = useMemo');
  assert.match(flush, /window\.addEventListener\('pagehide', onHide\);[\s\S]*document\.addEventListener\('visibilitychange', onHide\);/);
  // A due write is not made inside the tap any more, but right after its paint.
  assert.match(flush, />= 3000\) \{[\s\S]{0,160}requestAnimationFrame\(\(\) => \{ soon = setTimeout\(writeInflight, 0\); \}\)/, 'continuous typing must still commit every few seconds');
  assert.match(flush, /setTimeout\(writeInflight, 500\)/, 'the short debounce is still the common path');
  assert.match(flush, /inflightRef\.current = null; return undefined;/, 'leaving the exam must stop the hide handler re-writing a stale snapshot');
});
