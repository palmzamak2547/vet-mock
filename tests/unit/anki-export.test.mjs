// Questions as Anki cards: every type the app grades has a back, no text of a question can become markup, and
// the whole bank goes through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ankiCards, ankiDeck } from '../../src/lib/anki-export.js';
import { decodeShareCode } from '../../src/lib/share-link.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { unzip, withCollection } from './helpers/apkg.mjs';

const one = (q, o) => ankiCards([{ id: 1, subject: 'surg2', ...q }], o).cards[0];

test('each type has its question on the front and its answer on the back', () => {
  const { cards } = ankiCards([
    { id: 1, subject: 'surg2', type: 'mcq', q: 'Nerve?', options: ['Femoral', 'Sciatic'], answer: 1, explain: '**Sciatic** n.\nnear fossa', tags: ['neuro'] },
    { id: 2, subject: 'com5', type: 'tf', q: 'RAV kills faster', answer: true },
    { id: 3, subject: 'surg2', type: 'fill', q: 'A ____ B', blanks: ['gauze'] },
    { id: 4, subject: 'x', type: 'mcq', q: 'broken', options: [], answer: 3 },
    { id: 5, subject: 'x', type: 'match', q: 'จับคู่', pairs: [{ left: 'ก', right: '1' }, { left: 'ข', right: '2' }] },
    { id: 6, subject: 'x', type: 'essay', q: 'อธิบาย', keywords: ['a', 'b'] },
  ]);
  assert.deepEqual(cards.map((c) => c.id), ['surg2:1', 'com5:2', 'surg2:3', 'x:5', 'x:6'], 'a question with no answer to show is left out');
  assert.match(cards[0].options, /<b>A<\/b><span>Femoral<\/span>.*<b>B<\/b><span>Sciatic<\/span>/s);
  assert.equal(cards[0].answer, 'B. Sciatic');
  assert.equal(cards[0].explanation, '<b>Sciatic</b> n.<br>near fossa');
  assert.deepEqual(cards[0].tags, ['vetmock', 'surg2', 'neuro']);
  assert.equal(cards[1].answer, 'ถูก');
  assert.match(cards[2].answer, /gauze/);
  assert.equal(cards[3].options, 'ก<br>ข');
  assert.equal(cards[3].answer, 'ก → 1<br>ข → 2');
  assert.equal(cards[4].answer, 'a, b');
});

test('question text cannot add markup', () => {
  const card = one({ type: 'tf', q: 'a\tb\n<script>x</script>', answer: false, tags: ['<b>'] });
  assert.equal(card.question, 'a b<br>&lt;script&gt;x&lt;/script&gt;');
  assert.equal(card.options, 'ถูก หรือ ผิด');
});

test('a passage comes before the question, and a table is a table', () => {
  const card = one({
    type: 'mcq', q: 'ความชุกคำนวณจากข้อใด', options: ['140/404', '102/404'], answer: 0, passage_title: 'ELISA <b>',
    passage: 'ประเมิน ELISA ในโค 404 ตัว\n\n| | เพาะเชื้อบวก | เพาะเชื้อลบ |\n|---|---|---|\n| ELISA บวก | 102 | 40 |',
    explain: 'ดูจากตาราง\n\n| a | b |\n|---|---|\n| 1 | <2> |',
  });
  assert.match(card.context, /^<b>ELISA &lt;b&gt;<\/b><br>ประเมิน ELISA ในโค 404 ตัว<br><table><tr><th><\/th><th>เพาะเชื้อบวก<\/th>/);
  assert.match(card.context, /<tr><td>ELISA บวก<\/td><td>102<\/td><td>40<\/td><\/tr><\/table>$/);
  assert.match(card.explanation, /<td>&lt;2&gt;<\/td><\/tr><\/table>$/);
  assert.doesNotMatch(card.context + card.explanation, /\|---/, 'no table syntax reaches the card');
});

const PNG = Uint8Array.from([137, 80, 78, 71]);

test('a figure travels inside the deck; one that cannot leave the page leaves its question out, counted', async () => {
  const asked = [];
  const { file, count, noFigure } = await ankiDeck([
    { id: 6, subject: 'repro', type: 'mcq', q: 'ดูภาพประกอบ', options: ['a', 'b'], answer: 0, imagePath: '/images/questions/repro/x.webp' },
    { id: 7, subject: 'surg2', type: 'tf', q: 'ดูภาพประกอบ', answer: true, image: '/figures/y.png' },
    { id: 8, subject: 'surg2', type: 'tf', q: 'local', answer: true, image: 'blob:https://vetmock.com/1' },
    { id: 9, subject: 'surg2', type: 'tf', q: 'tracker', answer: true, image: 'https://evil.example/p.png' },
  ], { load: async (src) => { asked.push(src); return src.endsWith('y.png') ? null : PNG; } });
  assert.deepEqual([count, noFigure], [2, 2]);
  assert.deepEqual(asked.sort(), ['/figures/y.png', '/images/questions/repro/x.webp']);
  const files = unzip(new Uint8Array(await file.arrayBuffer()));
  const [name] = Object.values(JSON.parse(files.get('media').toString()));
  withCollection(files, (db) => {
    const [first, second] = db.prepare('SELECT flds FROM notes ORDER BY id').all().map((r) => r.flds.split('\x1f')[1]);
    assert.equal(first, `<img src="${name}">`);
    assert.equal(second, '<img src="https://vetmock.com/figures/y.png">', 'one that did not download is shown from the web');
  });
});

test('a drawing written into the question goes in as a file', async () => {
  const drawing = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"><text>ภาพ</text></svg>')}`;
  const { file } = await ankiDeck([{ id: 1, subject: 'surg2', type: 'tf', q: 'x', answer: true, image: drawing }]);
  const files = unzip(new Uint8Array(await file.arrayBuffer()));
  const [name] = Object.values(JSON.parse(files.get('media').toString()));
  assert.match(name, /^vetmock-\w+\.svg$/);
  assert.equal(files.get('0').toString(), '<svg xmlns="http://www.w3.org/2000/svg"><text>ภาพ</text></svg>');
  withCollection(files, (db) => assert.ok(db.prepare('SELECT flds FROM notes').get().flds.includes(`<img src="${name}">`)));
});

test('the way back opens the same question, and the deck is named after the course', () => {
  const card = one({ subject: 'one-health', id: 202275, type: 'tf', q: 'x', answer: true }, { subjectName: (id) => ({ 'one-health': 'One Health' })[id] });
  const code = /href="https:\/\/vetmock\.com\/s\/([\w-]+)"/.exec(card.link)?.[1];
  assert.deepEqual(decodeShareCode(code), [{ subject: 'one-health', id: 202275 }]);
  assert.equal(card.deck, 'VetMock::One Health');
});

test('a question on show in English is an English card, under the same id', async () => {
  const { QB, loadQB } = await import('../../src/data/questions.js');
  const { englishOf, loadEnglish } = await import('../../src/lib/question-language.js');
  await loadQB();
  const course = QB.filter((q) => q.subject === 'one-health' && isQuestionDeliverable(q));
  assert.equal(await loadEnglish(course), true);
  const thai = ankiCards(course).cards; const english = ankiCards(course.map((q) => englishOf(q) || q), { lang: 'en' }).cards;
  assert.deepEqual(english.map((c) => c.id), thai.map((c) => c.id));
  assert.deepEqual(new Set(english.filter((c) => /[ก-๙]/.test([c.question, c.context, c.options, c.answer, c.explanation, c.link].join(' '))).map((c) => c.id)), new Set());
  const [own] = ankiCards([{ id: 1, subject: 'milk', type: 'tf', q: 'นมดิบ', answer: true }], { lang: 'en' }).cards;
  assert.equal(own.answer, 'ถูก', 'a course with no English stays in Thai whole');
});

test('the whole bank: every question a student is given makes a card, with no syntax left on it', async () => {
  const { QB, loadQB } = await import('../../src/data/questions.js');
  await loadQB();
  const bank = QB.filter(isQuestionDeliverable);
  const { cards, noFigure } = ankiCards(bank);
  assert.equal(noFigure, 0);
  const made = new Set(cards.map((c) => c.id));
  assert.equal(made.size, cards.length, 'no id twice');
  const missing = bank.filter((q) => !made.has(`${q.subject}:${q.id}`)).map((q) => `${q.subject}:${q.id} ${q.type}`);
  assert.deepEqual(missing, []);
  assert.deepEqual(cards.filter((c) => /undefined|\[object|\|---/.test([c.question, c.context, c.options, c.answer, c.explanation].join(' '))).map((c) => c.id), []);
});
