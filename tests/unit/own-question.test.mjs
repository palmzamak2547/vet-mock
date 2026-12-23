// What a student's own question keeps of its form (src/lib/own-question.js), the unsaved one, and the subject
// list it opens on. Until 23 Dec 2026 a question with two answers was kept with two empty option rows, and an
// empty row could be its key; both reached the practice screen as empty buttons.
import assert from 'node:assert/strict';
import test from 'node:test';
import { findAll, loadModule, mount } from '../helpers/fake-react.mjs';
import { OWN_QUESTION_DRAFT_KEY, loadOwnQuestionDraft, optionRows, ownQuestionParts, saveOwnQuestionDraft } from '../../src/lib/own-question.js';
import { getShuffledOptions } from '../../src/lib/option-shuffle.js';
import { firstSubject, subjectShelves } from '../../src/lib/subject-shelves.js';
import { yearForSubject } from '../../src/data/curriculum.js';

test('only the options that say something are kept, and the key follows its option', () => {
  assert.deepEqual(ownQuestionParts({ type: 'mcq', options: ['42', ' ', '30', ''], answer: 2 }), { parts: { options: ['42', '30'], answer: 1 } });
  assert.match(ownQuestionParts({ type: 'mcq', options: ['42', '', '', ''], answer: 0 }).reason, /อย่างน้อย 2 ตัวเลือก/);
  assert.match(ownQuestionParts({ type: 'mcq', options: ['42', '30', '', ''], answer: 3 }).reason, /เฉลยยังไม่มีข้อความ/);
  assert.deepEqual(optionRows(['42', '30']), ['42', '30', '', ''], 'the form still shows four rows');
  assert.equal(optionRows(['a', 'b', 'c', 'd', 'e']).length, 5);
});

test('a gap left empty between two others is asked about, since every key after it would move', () => {
  assert.match(ownQuestionParts({ type: 'fill', blanks: ['ไต', '', 'ตับ'] }).reason, /ช่องที่ 2/);
  assert.deepEqual(ownQuestionParts({ type: 'fill', blanks: ['ไต ', 'ตับ', ''] }), { parts: { blanks: ['ไต', 'ตับ'] } });
});

test('a pair with one side written is asked about, not dropped', () => {
  assert.match(ownQuestionParts({ type: 'match', pairs: [{ left: 'ก', right: '1' }, { left: 'ข', right: ' ' }] }).reason, /คู่ที่ 2/);
  assert.deepEqual(ownQuestionParts({ type: 'match', pairs: [{ left: 'ก', right: '1' }, { left: '', right: '' }], distractors: ['', '2'] }),
    { parts: { pairs: [{ left: 'ก', right: '1' }], distractors: ['2'] } });
});

test('a question kept with empty rows draws none of them, and its key and its answers still match', () => {
  const q = { id: 60001, options: ['42', '', '30', ''], answer: 2 };
  const { displayOptions, displayToOriginal, originalToDisplay } = getShuffledOptions(q);
  assert.deepEqual([...displayOptions].sort(), ['30', '42']);
  assert.equal(displayOptions[originalToDisplay[q.answer]], '30');
  assert.deepEqual(displayToOriginal.map((i) => q.options[i]), displayOptions);
  assert.equal(getShuffledOptions({ id: 60002, options: ['42', '30', '', ''], answer: 3 }).displayOptions.length, 3, 'an empty key stays, or no answer could be right');
  assert.deepEqual(getShuffledOptions({ id: 60003, noShuffle: true, options: ['1', '', '2'], answer: 0 }).displayToOriginal, [0, 2]);
});

test('a printed paper shows the rows the screen shows, the key among them', async () => {
  const { default: QuestionPaper } = await loadModule('src/components/QuestionPaper.jsx', { stubs: [{ match: '^react-dom$', contents: 'export const createPortal = (node) => node;' }] });
  globalThis.document ??= { body: {} };
  const letters = (q) => {
    const view = mount(QuestionPaper, { questions: [{ type: 'mcq', subject: 'com5', q: '6 x 7', ...q }], form: 'questions' });
    const rows = findAll(view.tree, (n) => n.type === 'li' && n.props['data-letter']).map((n) => n.props['data-letter']);
    view.unmount();
    return rows;
  };
  assert.deepEqual(letters({ options: ['42', '30', '', ''], answer: 0 }), ['A', 'B']);
  assert.deepEqual(letters({ options: ['42', '30', '', ''], answer: 3 }), ['A', 'B', 'D'], 'the key prints เฉลย D');
});

test('an unsaved question comes back to its own account, and not after its question is gone', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const form = { type: 'mcq', q: 'พิมพ์ค้างไว้' };
  saveOwnQuestionDraft('a', form, null, storage);
  assert.deepEqual(loadOwnQuestionDraft('a', [], storage), { form, id: null });
  assert.equal(loadOwnQuestionDraft('b', [], storage), null);
  assert.equal(loadOwnQuestionDraft(null, [], storage), null);
  saveOwnQuestionDraft('a', form, 60001, storage);
  assert.equal(loadOwnQuestionDraft('a', [], storage), null);
  assert.deepEqual(loadOwnQuestionDraft('a', [{ id: 60001 }], storage), { form, id: 60001 });
  saveOwnQuestionDraft('a', null, null, storage);
  assert.equal(data.has(OWN_QUESTION_DRAFT_KEY), false);
  data.set(OWN_QUESTION_DRAFT_KEY, '{"form":');
  assert.equal(loadOwnQuestionDraft('a', [], storage), null);
});

test('a subject list opens on the student\'s own year', () => {
  for (const year of [1, 2, 3, 4, 5]) {
    assert.equal(subjectShelves(year)[0].year, year);
    assert.equal(yearForSubject(firstSubject(year, { withQuestions: true })), year);
  }
  assert.ok(subjectShelves(5).length >= 5, 'the other years follow');
  assert.ok(subjectShelves(5, { withQuestions: true }).every((shelf) => shelf.items.every((s) => !s.scaffold)));
});
