// ============================================================
// A question opens its lecture at the minute its answer is taught
// ============================================================
// Palm, 1 Dec 2026: "มันยังแมพเฉลยกับคำพูดและเนื้อหาในวิดีโอย้อน ไม่ตรงนะ".
// A question with no minute cited by hand linked to the start of its TOPIC's
// stretch, which can run an hour and opens on whatever was said first.
//
// Three things are held here:
//   the search that names the stretches worth reading (scripts/lib/question-moments.mjs),
//   the rule that an entry made from other words than the question has now is ignored
//   (src/lib/question-moment.js),
//   and the published index itself: every entry names a recording the library
//   keeps, a second inside it, and a question of the bank.
// On the code before this change the first import fails: neither file existed.
// ============================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { questionTerms, lectureIndex, candidates, excerpt, APART, SPAN } from '../../scripts/lib/question-moments.mjs';
import { factHash, momentOf, answerTextOf } from '../../src/lib/question-moment.js';
import { transliterated } from '../../src/lib/video-summary-check.js';
import { bankFiles, readBank } from '../../scripts/lib/bank-file.mjs';
import { VIDEO_QUESTION_MOMENTS } from '../../src/data/video-question-moments.generated.js';
import { VIDEO_REGISTRY } from '../../src/data/video-registry.generated.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const has = (list, word) => list.some((x) => x.toLowerCase().includes(word));

// Forty minutes on one disease: its name is in every line, two terms are said once.
function lecture(extra = [], slides = []) {
  const lines = [];
  for (let t = 0; t < 2400; t += 5) lines.push([t, 'วันนี้คุยเรื่อง endometritis ของแม่ม้ากันต่อ']);
  lines.push([905, 'ให้ oxytocin หลังผสม ช่วยให้มดลูกบีบตัวไล่ของเหลวออก'], [915, 'แล้วทำ uterine lavage ร่วมด้วย'], [2000, 'ทวนเรื่อง lavage อีกครั้ง'], ...extra);
  return lectureIndex(lines.sort((a, b) => a[0] - b[0]), 2400, slides);
}
const question = {
  subject: 'equine-repro', id: 1,
  q: 'แม่ม้าเป็น endometritis หลังผสม ควรให้ยาใดร่วมกับการทำ lavage',
  options: ['oxytocin', 'progesterone', 'altrenogest', 'deslorelin'], answer: 0,
  explain: 'oxytocin ทำให้มดลูกบีบตัว ส่วน progesterone ไม่ช่วยไล่ของเหลว',
};

test('the best stretch is where the rare terms are said, and a word said all lecture long places nothing', () => {
  const found = candidates(lecture(), questionTerms(question));
  assert.ok(found.length >= 1);
  const [best] = found;
  assert.ok(best.start <= 905 && 915 < best.start + SPAN, `the best window (${best.start}) holds both lines`);
  assert.ok(has(best.matched, 'oxytocin') && has(best.matched, 'lavage'));
  for (const c of found) assert.ok(!has(c.matched, 'endometritis'), 'the lecture\'s own subject is in every minute');
});

test('candidates of one lecture stand apart, best first', () => {
  const found = candidates(lecture(), questionTerms(question));
  assert.ok(found.length >= 2, 'the second mention is a candidate too');
  for (let i = 1; i < found.length; i += 1) {
    assert.ok(found[i - 1].score >= found[i].score);
    for (let j = 0; j < i; j += 1) assert.ok(Math.abs(found[i].start - found[j].start) >= APART);
  }
  assert.ok(found.slice(1).some((c) => c.start <= 2000 && 2000 < c.start + SPAN));
});

test('a term the captions wrote inside a longer word is found after ความ or การ', () => {
  const lines = [];
  for (let t = 0; t < 1800; t += 5) lines.push([t, 'วันนี้คุยเรื่องการจัดการแม่ม้าหลังผสมกันต่อ']);
  lines.push([600, 'สิ่งสำคัญคือเรื่องของความปลอดภัยของคนและม้า']);
  const L = lectureIndex(lines.sort((a, b) => a[0] - b[0]), 1800);
  const safety = questionTerms({ q: 'สิ่งใดต้องมาก่อน', options: ['ปลอดภัยของผู้ปฏิบัติงาน'], answer: 0 }).find((t) => t.label === 'ปลอดภัย');
  assert.ok(safety, 'the answer gives the term');
  assert.deepEqual(L.met(safety).map((i) => L.rows[i].t), [600]);
});

test('a term only on the slide counts while the slide is up, under one that is said', () => {
  const q = { ...question, q: 'ยาใดสลาย corpus luteum', options: ['cloprostenol', 'oxytocin'], answer: 0, explain: '' };
  const shown = lecture([], [{ at: 1200, end: 1500, text: 'Luteolysis: cloprostenol 250 mcg IM' }]);
  const onSlide = candidates(shown, questionTerms(q));
  assert.ok(onSlide.length >= 1 && has(onSlide[0].matched, 'cloprostenol'));
  assert.ok(onSlide[0].start + SPAN > 1200 && onSlide[0].start < 1500, 'inside the seconds the slide was up');

  const both = lecture([[300, 'ใช้ cloprostenol สลาย corpus luteum']], [{ at: 1200, end: 1500, text: 'Luteolysis: cloprostenol 250 mcg IM' }]);
  const [first] = candidates(both, questionTerms(q));
  assert.ok(first.start <= 300 && 300 < first.start + SPAN, 'the spoken line outranks the slide');
});

test('an English term the captions wrote in Thai letters is found where it is said', () => {
  const lines = [];
  for (let t = 0; t < 1800; t += 5) lines.push([t, 'วันนี้คุยเรื่องการจัดการแม่ม้าหลังผสมกันต่อ']);
  lines.push([700, 'ให้ออกซิโทซินหลังผสมสี่ชั่วโมง'], [1500, 'ส่วนโปรเจสเตอโรนใช้อีกกรณีหนึ่ง']);
  const L = lectureIndex(lines.sort((a, b) => a[0] - b[0]), 1800);
  const terms = questionTerms(question);
  const oxytocin = terms.find((t) => t.label.toLowerCase().includes('oxytocin'));
  const said = L.met(oxytocin).map((i) => L.rows[i].t);
  assert.deepEqual(said, [700], 'heard once, at the line that says it in Thai letters');
  // The quick pass over letter pairs agrees with the full rule it stands in for.
  for (const row of L.rows) assert.equal(L.met(oxytocin).includes(L.rows.indexOf(row)), transliterated(row.text, 'oxytocin'), row.text);
  const [best] = candidates(L, terms);
  assert.ok(best.start <= 700 && 700 < best.start + SPAN);
});

test('the answer\'s own words weigh most, the explanation\'s least', () => {
  const terms = questionTerms(question);
  const of = (word) => terms.find((t) => t.label.toLowerCase().includes(word));
  assert.equal(of('oxytocin').role, 'answer', 'named in the answer and the explanation: the answer wins');
  assert.equal(of('lavage').role, 'stem');
  assert.equal(of('progesterone').role, 'explain');
  assert.ok(of('oxytocin').weight > of('lavage').weight && of('lavage').weight > of('progesterone').weight);
});

test('an excerpt is the speech around the stretch and the slide up then', () => {
  const L = lecture([], [{ at: 840, end: 1020, text: 'Post-breeding endometritis: oxytocin' }]);
  const [best] = candidates(L, questionTerms(question));
  const { lines, slide } = excerpt(L, best);
  assert.ok(lines.every((l) => l.t >= best.start - 25 && l.t <= best.end + 45));
  assert.ok(lines.some((l) => l.text.includes('oxytocin')));
  assert.match(slide, /Post-breeding/);
});

test('an entry made from other words than the question has now is ignored', () => {
  const index = { videos: ['zFsNom4JMC8'], moments: { 'equine-repro': { 1: [0, 899, 'oxytocin', factHash(question)] } } };
  assert.deepEqual(momentOf(index, question), { videoId: 'zFsNom4JMC8', seconds: 899, label: 'oxytocin' });
  assert.equal(momentOf(index, { ...question, q: `${question.q} ที่สุด` }), null, 'the stem was edited');
  assert.equal(momentOf(index, { ...question, answer: 1 }), null, 'the key was changed');
  // A true/false item keeps its key outside the stem: flipping it must age the entry too.
  const statement = { subject: 'equine-repro', id: 2, type: 'tf', q: 'oxytocin ทำให้มดลูกบีบตัว', answer: true };
  const tf = { videos: ['zFsNom4JMC8'], moments: { 'equine-repro': { 2: [0, 60, '', factHash(statement)] } } };
  assert.equal(momentOf(tf, statement)?.seconds, 60);
  assert.equal(momentOf(tf, { ...statement, answer: false }), null, 'the statement is now marked false');
  assert.equal(momentOf(index, { ...question, explain: 'เขียนใหม่' })?.seconds, 899, 'an explanation may be reworded');
  assert.equal(momentOf(index, { ...question, id: 2 }), null);
  assert.equal(momentOf({ videos: [], moments: {} }, question), null);
  assert.equal(momentOf(undefined, question), null);
});

test('the right answer is read from every shape a bank writes it in', () => {
  assert.equal(answerTextOf(question), 'oxytocin');
  assert.equal(answerTextOf({ options: ['a', 'b', 'c'], answer: [0, 2] }), 'a c');
  assert.equal(answerTextOf({ answer: 'เขียนตอบ' }), 'เขียนตอบ');
  assert.equal(answerTextOf({ model_answer: 'คำตอบตัวอย่าง' }), 'คำตอบตัวอย่าง');
  assert.equal(answerTextOf({ type: 'tf', answer: false }), 'ผิด');
  assert.equal(answerTextOf({ type: 'match', pairs: [{ left: 'MG', right: 'ไก่' }, ['MM', 'ไก่งวง']] }), 'MG ไก่ MM ไก่งวง');
  assert.equal(answerTextOf({ type: 'fill', blanks: [{ answer: ['21 วัน'] }] }), '21 วัน');
  assert.equal(answerTextOf({ type: 'short', keywords: ['lavage', 'oxytocin'] }), 'lavage oxytocin');
  assert.equal(answerTextOf({ options: ['a'], answer: 5 }), '');
  assert.equal(answerTextOf(null), '');
});

test('the published index names recordings the library keeps, seconds inside them and questions of the bank', async (t) => {
  const { videos, moments } = VIDEO_QUESTION_MOMENTS;
  assert.ok(Array.isArray(videos) && moments && typeof moments === 'object');
  for (const v of videos) assert.ok(VIDEO_REGISTRY[v], `recording ${v} is in the library`);
  const bank = new Map();
  for (const file of bankFiles(`${root}src/data`)) for (const q of (await readBank(file)).questions) bank.set(`${q.subject}#${q.id}`, q);
  let entries = 0; let stale = 0;
  for (const [subject, rows] of Object.entries(moments)) {
    for (const [id, entry] of Object.entries(rows)) {
      entries += 1;
      const at = `${subject}#${id}`;
      assert.ok(Array.isArray(entry) && entry.length === 4, `${at}: [video, second, label, hash]`);
      const [video, second, label, hash] = entry;
      assert.ok(Number.isInteger(video) && videos[video], `${at}: a recording of the list`);
      const length = VIDEO_REGISTRY[videos[video]].durationSec;
      assert.ok(Number.isInteger(second) && second >= 0 && (!length || second < length), `${at}: second ${second} inside the recording`);
      assert.ok(typeof label === 'string' && label.length <= 32 && !label.includes('·'), `${at}: a short label`);
      assert.ok(typeof hash === 'string' && hash.length > 0);
      const q = bank.get(at);
      assert.ok(q, `${at} is a question of the bank`);
      // Edited since the index was made: ignored by the app until it is made again.
      if (factHash(q) !== hash) stale += 1;
    }
  }
  t.diagnostic(`${entries} moments on ${videos.length} recordings; ${stale} wait for the index to be made again`);
  assert.ok(fs.existsSync(`${root}scripts/video-question-moments.mjs`));
});

test('a passage question retires its moment when its passage or whole sentence changes', () => {
  const plain = { subject: 'epidemiology', id: 1, q: 'ค่า sensitivity ของการตรวจนี้เท่าไร', options: ['80%', '90%'], answer: 0 };
  const withPassage = { ...plain, passage: 'ตรวจโค 100 ตัว ผลบวกจริง 80 ตัว' };
  assert.equal(factHash({ ...plain, passage: '', say: '' }), factHash(plain), 'no passage and no sentence: the hash of before');
  assert.notEqual(factHash(withPassage), factHash(plain));
  assert.notEqual(factHash({ ...withPassage, passage: 'ตรวจโค 100 ตัว ผลบวกจริง 90 ตัว' }), factHash(withPassage));
  assert.notEqual(factHash({ ...withPassage, say: 'ตรวจโค 100 ตัว ผลบวกจริง 80 ตัว ค่า sensitivity เท่าไร' }), factHash(withPassage));
});
