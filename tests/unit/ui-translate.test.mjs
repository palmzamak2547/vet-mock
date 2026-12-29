// ============================================================
// ui-translate.test.mjs: how a Thai string on screen finds its English
// ============================================================
// The English interface is the Thai one looked up string by string
// (src/lib/ui-translate.js). These are the lookup rules; the page side, which
// React writes to, is walked in tests/e2e/ui-language.spec.js.
// ============================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileDictionary, translateString } from '../../src/lib/ui-translate.js';
import UI_EN from '../../src/data/ui-en.js';
import { FEATURES } from '../../src/lib/feature-registry.js';
import * as SCHEDULE from '../../src/data/schedule.js';
import { TERM_LABEL } from '../../src/lib/exam-countdown.js';
import { EXAM_SCOPE_LABEL } from '../../src/lib/exam-scope.js';
import { PAPERS } from '../../src/lib/notebook.js';

const dict = compileDictionary({
  'ฝึกข้อสอบ': 'Practice',
  '{0} ข้อ': { one: '{0} question', other: '{0} questions' },
  '{0}/{1} วิชา': '{0} of {1} subjects',
  'สรุป {a}': '{a} summary',
  'โรคติดต่อระหว่างสัตว์และคน': 'Zoonoses',
  '{a} ข้อที่ยังไม่ได้ทำ': '{a} not done yet',
  'เหลือ {a} วัน': { one: '{a} day left', other: '{a} days left' },
});

test('an exact string, with the spaces around it kept', () => {
  assert.equal(translateString('ฝึกข้อสอบ', dict), 'Practice');
  assert.equal(translateString('  ฝึกข้อสอบ ', dict), '  Practice ');
  assert.equal(translateString('ฝึก   ข้อสอบ', dict), null, 'a space inside is part of the words');
});

test('numbers fill {0} and {1}, and a count picks one or other', () => {
  assert.equal(translateString('1 ข้อ', dict), '1 question');
  assert.equal(translateString('2,014 ข้อ', dict), '2,014 questions');
  assert.equal(translateString('2/13 วิชา', dict), '2 of 13 subjects');
});

test('{a} takes any text, and Thai inside it is looked up too', () => {
  assert.equal(translateString('สรุป โรคติดต่อระหว่างสัตว์และคน', dict), 'Zoonoses summary');
  assert.equal(translateString('สรุป Rabies', dict), 'Rabies summary');
  assert.equal(translateString('12 ข้อที่ยังไม่ได้ทำ', dict), '12 not done yet', 'a pattern that opens with {a}');
  assert.equal(translateString('เหลือ 1 วัน', dict), '1 day left');
  assert.equal(translateString('เหลือ 3 วัน', dict), '3 days left');
});

test('a joined list is read part by part; a part with no entry stays as written', () => {
  assert.equal(translateString('ฝึกข้อสอบ | VetMock', dict), 'Practice | VetMock');
  assert.equal(translateString('ฝึกข้อสอบ, โรคติดต่อระหว่างสัตว์และคน', dict), 'Practice, Zoonoses');
  assert.equal(translateString('ฝึกข้อสอบ, คำที่ไม่มีในพจนานุกรม', dict), 'Practice, คำที่ไม่มีในพจนานุกรม');
  assert.equal(translateString('Zoonoses — โรคติดต่อระหว่างสัตว์และคน', dict), 'Zoonoses', 'one name given twice reads once');
  // A pattern's capture can itself be such a list.
  assert.equal(translateString('สรุป ฝึกข้อสอบ, โรคติดต่อระหว่างสัตว์และคน', dict), 'Practice, Zoonoses summary');
  // A page title splits at its bar before a pattern can swallow the whole line.
  assert.equal(translateString('สรุป โรคติดต่อระหว่างสัตว์และคน | VetMock', dict), 'Zoonoses summary | VetMock');
  // Inside a list, a part a pattern only half reads does not count as found.
  assert.equal(translateString('สรุป คำที่ไม่มี, ฝึกข้อสอบ', dict), 'คำที่ไม่มี, Practice summary');
});

// A set's title lists its kind, subject and topic with ", ", and a topic's own label holds ", " too.
test('a part of a list that holds the separator itself is read as one', () => {
  const titled = compileDictionary({
    'ปรนัย': 'Multiple choice',
    'สัปดาห์ 9-11, โรคติดเชื้อในนก (1-3)': 'Weeks 9-11, infectious avian diseases (1-3)',
    'บทที่ {0}, ส่วนที่ {1}': 'Chapter {0}, part {1}',
  });
  assert.equal(translateString('ปรนัย, Wildlife, สัปดาห์ 9-11, โรคติดเชื้อในนก (1-3)', titled), 'Multiple choice, Wildlife, Weeks 9-11, infectious avian diseases (1-3)');
  assert.equal(translateString('ปรนัย, บทที่ 3, ส่วนที่ 2', titled), 'Multiple choice, Chapter 3, part 2');
});

test('the most specific pattern wins, and two values written side by side read as one', () => {
  const d = compileDictionary({
    'ช': 'G', 'เปิด{a}{b}': 'Open {a}{b}', 'ชั้นผิวหนัง': 'the skin layer',
    'หมวด {a}': 'Category {a}', 'แสดง{a}': 'Show {a}', 'แสดงหมวด {a}': 'Show the {a} group', 'ผิวหนัง': 'Skin',
  });
  // Split at the first letter, "ชั้น" lost its "ช" to the option letter G.
  assert.equal(translateString('เปิดชั้นผิวหนัง', d), 'Open the skin layer');
  assert.equal(translateString('แสดงหมวด ผิวหนัง', d), 'Show the Skin group');
});

test('a Thai date reads as an English one, the Buddhist-era year as its Common Era year', () => {
  assert.equal(translateString('21 พ.ย. 2569', dict), '21 Nov 2026');
  assert.equal(translateString('สรุป 5 มี.ค.', dict), '5 Mar summary');
});

test('a weekday and a two-digit year read the English way, and a time drops its น.', () => {
  const d = compileDictionary({ 'ระบาดวิทยา': 'Veterinary Epidemiology', 'พรุ่งนี้': 'Tomorrow' });
  assert.equal(translateString('ศุกร์ 25 ก.ย.', d), 'Fri 25 Sep');
  assert.equal(translateString('23 พ.ย. - 4 ธ.ค. 69', d), '23 Nov - 4 Dec 2026');
  assert.equal(translateString('วันจันทร์ 10:00 น. ระบาดวิทยา', d), 'Mon 10:00 Veterinary Epidemiology');
  assert.equal(translateString('พรุ่งนี้ 10:00 น. ระบาดวิทยา', d), 'Tomorrow 10:00 Veterinary Epidemiology');
  // Two digits with Thai after them count something; they are not a year.
  assert.match(translateString('15 ธ.ค. 80 ข้อ', d) ?? '', /^15 Dec 80 /);
});

test('a label led by an emoji is read without it, unless the emoji is part of an entry', () => {
  const d = compileDictionary({ 'สัตว์น้ำ — Fish & Shrimp': 'Fish & Shrimp', '📋 มีเอกสาร': 'Documents attached', '🏁 เริ่ม! ({0} คน)': '🏁 Start! ({0} players)' });
  assert.equal(translateString('🐟 สัตว์น้ำ — Fish & Shrimp', d), '🐟 Fish & Shrimp');
  assert.equal(translateString('📋 มีเอกสาร', d), 'Documents attached');
  assert.equal(translateString('🏁 เริ่ม! (2 คน)', d), '🏁 Start! (2 players)', 'an entry with a count keeps its emoji too');
});

test('a date reads the English way only where it is a date', () => {
  const d = compileDictionary({ 'คะแนน {a}': 'Score {a}', 'อาทิตย์ {0} จาก {1}': 'Week {0} of {1}', 'เพิ่มเมื่อ {a}': 'Added on {a}', 'ภาคการศึกษาต้น {0}': 'First semester {0}' });
  assert.equal(translateString('คะแนน 4 ธ.ค. 75/100', d), 'Score 4 Dec 75/100', 'a score after a date is not a year');
  assert.equal(translateString('อาทิตย์ 3 จาก 16', d), 'Week 3 of 16', 'อาทิตย์ with no date after it is a week');
  assert.equal(translateString('เพิ่มเมื่อ 26/11/2569', d), 'Added on 26/11/2026');
  assert.equal(translateString('ภาคการศึกษาต้น 2569', d), 'First semester 2026');
});

test('a line break stays where the page put it, and a string with nothing found stays as written', () => {
  const d = compileDictionary({ 'ลบข้อนี้?': 'Delete this question?', 'ย้อนกลับไม่ได้': 'This cannot be undone' });
  assert.equal(translateString('ลบข้อนี้?\n\nย้อนกลับไม่ได้', d), 'Delete this question?\n\nThis cannot be undone');
  assert.equal(translateString('ข้อความของเพื่อน\n\nย่อหน้าใหม่, อีกส่วน', dict), null);
  assert.equal(translateString('ย่อหน้าใหม่, อีกส่วน', dict), null, 'a list with no part found is no reading');
});

test('a paragraph far longer than any pattern is read whole only, at once', () => {
  const real = compileDictionary(UI_EN);
  const paragraph = 'A '.repeat(600) + 'แยกตามอาจารย์ผู้สอนและรูปแบบข้อสอบที่แต่ละท่านใช้';
  const started = performance.now();
  translateString(paragraph, real);
  assert.ok(performance.now() - started < 100, 'four lazy captures over a long string backtrack for seconds');
});

test('no Thai, or no entry, is left alone', () => {
  assert.equal(translateString('Rabies', dict), null);
  assert.equal(translateString('', dict), null);
  assert.equal(translateString('คำที่ไม่มีในพจนานุกรม', dict), null);
});

// A Thai word in quotation marks is named, not left untranslated: the contribution checks tell a writer
// which Thai word to use instead.
// "ตาราง<em>เรียนและสอบ</em>" read part by part was "Tablefor classes and exams"; "เลือก <em>หัวข้อ</em>"
// was "Choose Topic". The page reads such a heading whole, as "ตาราง{em:เรียนและสอบ}".
test('every two-tone heading reads as one sentence, its accent marked in the English', () => {
  const files = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.jsx')) files.push(p);
    }
  })(fileURLToPath(new URL('../../src', import.meta.url)));
  const missing = [];
  for (const file of files) {
    for (const [, a, b, c] of readFileSync(file, 'utf8').matchAll(/<h1>\s*(?:<span>)?([^<{]*)<em>([^<{]*)<\/em>([^<{]*)<\/(?:h1|span)>/g)) {
      const key = `${a}{em:${b}}${c}`.trim().replace(/\s+/g, ' ');
      if (/[฀-๿]/.test(key) && !(key in UI_EN)) missing.push(key);
    }
  }
  assert.deepEqual(missing, [], 'a two-tone heading with no sentence entry');
  const MARK = /\{em:[^}]*\}/g;
  const bad = Object.entries(UI_EN).filter(([th, en]) => {
    if (!th.includes('{em:')) return false;
    if (typeof en !== 'string' || (en.match(MARK) || []).length !== (th.match(MARK) || []).length) return true;
    const thai = th.split(MARK);
    // English words only where the heading has text of its own: the page moves nothing.
    return en.split(MARK).some((w, i) => w.trim() && !thai[i]);
  }).map(([th]) => th);
  assert.deepEqual(bad, []);
  assert.equal(translateString('อีก 8 ชม. 19 นาที', compileDictionary(UI_EN)), 'In 8 hr 19 min', 'a countdown is "in", not "need"');
});

// Thai glues "สอบ" to what follows; an English entry that glued "Exam{a}" too read "ExamMidterm ended 21 Sep".
test('an exam phase or a countdown read into a sentence is a word of its own', () => {
  const real = compileDictionary(UI_EN);
  assert.equal(translateString('ไม่มีสอบกลางภาค', real), 'No midterm exam');
  // A course's card keeps the day beside its month with a no-break space (5.358.0), in either language.
  assert.equal(translateString('สอบกลางภาคแล้ว 21\u00a0ก.ย.', real), 'Midterm exam ended 21\u00a0Sep');
  assert.equal(translateString('สอบกลางภาคแล้ว 21 ก.ย.', real), 'Midterm exam ended 21 Sep');
  assert.equal(translateString('สอบปลายภาค 3 ธ.ค.', real), 'Final exam 3 Dec');
  assert.equal(translateString('เป้าหมาย: สอบอีก 8 ชม. 19 นาที', real), 'Goal: exam in 8 hr 19 min');
  assert.equal(translateString('เป้าหมาย: สอบอีก 1 ชม.', real), 'Goal: exam in 1 hour');
  // The capture is " โรคติดต่อ…", its space included; the name is found without it.
  assert.equal(translateString('วันนี้สอบ โรคติดต่อระหว่างสัตว์-คน', real), 'Zoonoses exam today');
});

// The exam-day walk (26 Nov): a name with a space in it ("สุขศาสตร์น้ำนม + เนื้อ") was cut at that space and
// half of it stayed Thai, and a whole line read as one pattern counted its first number ("อีก 1 วัน") for a plural.
test('a name with spaces is read whole, and a plural counts the number before its word', () => {
  const real = compileDictionary(UI_EN);
  // The topic page read "Practice Study (designs 40 questions)" until 5.365.
  assert.equal(translateString('ฝึกข้อสอบ Study designs 40 ข้อ, เป็นข้อสอบเก่า 12 ข้อ', real), 'Practice Study designs (40 questions), 12 from past papers');
  assert.equal(translateString('Outbreak investigation & control 1 ข้อ', real), 'Outbreak investigation & control, 1 question');
  assert.equal(translateString('สอบไปแล้ว 5 จาก 10 วิชา ต่อไป สุขศาสตร์น้ำนม + เนื้อ จันทร์ 08:30', real), 'Exams completed: 5 of 10. Next: Milk Hygiene & Meat Inspection Mon 08:30');
  assert.equal(translateString('สุขศาสตร์น้ำนม + เนื้อ ห้อง VET6 807 เหลือเวลาสอบอีก', real), 'Milk Hygiene & Meat Inspection, room VET6 807, time left');
  // The countdown's label opens with the window's own name, as ExamCountdown writes it (the 29 Nov walk:
  // the line read half Thai once the reading that keeps Thai had spent its fits before the list was read).
  const { final, midterm } = TERM_LABEL;
  assert.equal(
    translateString(`${final}, อีก 1 วัน 0 ชั่วโมง 5 นาที, 23 พ.ย. - 4 ธ.ค. 69, 10 วิชา เริ่มที่ โรคติดต่อระหว่างสัตว์-คน พฤหัสบดี 13:00`, real),
    'Final exam, in 1 day 0 hr 5 min, 23 Nov - 4 Dec 2026, 10 subjects, starting with Zoonoses Thu 13:00',
  );
  assert.equal(
    translateString(`${final}, อีก 22 ชั่วโมง 29 นาที, 23 พ.ย. - 4 ธ.ค. 69, สอบไปแล้ว 5 จาก 10 วิชา ต่อไป สุขศาสตร์น้ำนม + เนื้อ จันทร์ 08:30`, real),
    'Final exam, in 22 hr 29 min, 23 Nov - 4 Dec 2026, Exams completed: 5 of 10. Next: Milk Hygiene & Meat Inspection Mon 08:30',
  );
  assert.equal(
    translateString(`${midterm}, อีก 2 ชั่วโมง 59 นาที, 21 - 25 ก.ย. 69, สอบไปแล้ว 3 จาก 10 วิชา ต่อไป กฎหมาย จริยธรรม + สวัสดิภาพสัตว์ ศุกร์ 08:30`, real),
    'Midterm exam, in 2 hr 59 min, 21 - 25 Sep 2026, Exams completed: 3 of 10. Next: Veterinary Jurisprudent, Ethics, and Animal Welfare Fri 08:30',
  );
  assert.equal(translateString('แสดงความจำนง รอบ 1 เหลืออีก 52 วัน', real), 'Registration request, round 1: 52 days left');
  assert.equal(translateString('แสดงความจำนง รอบ 3 เหลืออีก 1 วัน', real), 'Registration request, round 3: 1 day left');
  // A count is a whole number as the lookup reads one, 2.1 included; the entry's own edge spaces stay.
  assert.equal(translateString('แสดงความจำนง รอบ 1 เหลืออีก 2.1 วัน', real), 'Registration request, round 1: 2.1 days left');
  assert.equal(translateString('(ปี 3)', real), ' (year 3)');
});

// Home's calendar chip prints a window's short name on one line beside its days, cut at 28 letters (HomeView's
// truncateThai) and by an ellipsis past its width: at 375 px the name has 205 px beside "16 days left". The 29 Nov
// walk found "Registration results, round 1, second semester" cut at "second", and two names of 30 letters read
// "ภาคปล…" in Thai and stayed Thai in English. ponytail: a length cap stands in for the width; the names of 29
// characters measured 177 px at most, so a width model only if a name of wide letters ever appears.
test("every window's short name fits Home's calendar chip in both languages", () => {
  const real = compileDictionary(UI_EN);
  for (const m of SCHEDULE.ACADEMIC_MILESTONES) {
    const th = m.shortTh || m.titleTh;
    const en = translateString(th, real);
    assert.ok(th.length <= 28 && en !== null && !/[฀-๿]/.test(en) && en.length <= 29, `${m.id}: ${th} ${JSON.stringify(en)}`);
  }
});

// Home's week (WeekGlance) and the day's tasks (QuestsPanel) draw the number of the run in an element of its own or in
// one text with its unit: "1 days in a row" stood there for one day.
test('the run on Home reads for any number, alone or beside its unit', () => {
  const real = compileDictionary(UI_EN);
  assert.equal(translateString('วันต่อเนื่อง', real), 'day streak');
  assert.equal(translateString('1 วันต่อเนื่อง', real), '1 day streak');
  assert.equal(translateString('12 วันต่อเนื่อง', real), '12-day streak');
  assert.equal(translateString('เสร็จ 1/3', real), '1/3 done');
});

// The review queue's line (SRSessionView). Until 5.387.0 it held a bracketed list inside a list, which was once cut at
// its comma; what the round holds now stands under the row of cards, one count to a mark (ReviewPack.jsx).
test("the review queue's line and the counts under its cards read whole", () => {
  const real = compileDictionary(UI_EN);
  assert.equal(translateString(['25 ใบ', 'ปี 5', 'ทุกวิชา', EXAM_SCOPE_LABEL.midterm].join(', '), real), '25 cards, Year 5, All subjects, Midterm');
  assert.equal(translateString(['1 ใบ', 'ทุกปี', 'ทุกวิชา', 'ทุกช่วงสอบ'].join(', '), real), '1 card, All years, All subjects, All exam periods');
  assert.equal(translateString('ค้างทบทวน 14', real), 'Due 14');
  assert.equal(translateString('ใหม่ 1,155', real), 'New 1,155');
  assert.equal(translateString('ถึงรอบใน 7 วัน', real), 'Due in 7 days');
});

// "9 of 24 questions correct in 5, วินาที ข้าม 10 questions" stood under the score until 5.354.0: the pieces of the
// line were read as one text, so its time and what was skipped were cut wherever the pattern liked.
test('the line under a score reads whole, in minutes or seconds, with and without a skipped question', () => {
  const real = compileDictionary(UI_EN);
  for (const [th, en] of [
    ['ถูก 9 จาก 24 ข้อ', '9 of 24 correct'],
    ['ถูก 9 จาก 24 ข้อ ใน 5 วินาที ข้าม 10 ข้อ', '9 of 24 correct in 5 sec, 10 skipped'],
    ['ถูก 1 จาก 1 ข้อ ใน 12 นาที', '1 of 1 correct in 12 min'],
    ['ถูก 9 จาก 24 ข้อ ข้าม 1 ข้อ', '9 of 24 correct, 1 skipped'],
    ['เขียนเสร็จ 2 จาก 3 ข้อ ใน 8 นาที', '2 of 3 written in 8 min'],
  ]) assert.equal(translateString(th, real), en);
});

test('every interface string the schedule takes from its data reads in English', () => {
  const real = compileDictionary(UI_EN);
  const thai = /[฀-๿]/;
  const strings = [];
  // Home's calendar chip and AcademicCalendar write a window's closing time after its title.
  for (const m of SCHEDULE.ACADEMIC_MILESTONES) strings.push(m.titleTh, m.shortTh, m.noteTh, m.warnTh, m.endTimeTh, m.endTimeTh && `${m.titleTh}, ${m.endTimeTh}`);
  for (const g of Object.values(SCHEDULE.COURSE_GROUPS)) strings.push(g.howTo, g.warning);
  for (const e of [...SCHEDULE.CAMPUS_EVENTS, ...Object.values(SCHEDULE.EXAM_SCHEDULE).flat()].filter(Boolean)) {
    strings.push(e.titleTh, e.noteTh, e.location, ...(e.links || []).map((l) => l.label));
  }
  const left = strings.filter((t) => t && thai.test(t) && thai.test(translateString(t, real) ?? t));
  assert.deepEqual(left, []);
});

test('the dictionary itself: no Thai outside quotation marks, every placeholder kept, no middle dot', () => {
  const thai = /[\u0E00-\u0E7F]/;
  // "{=a}" keeps {a} as it was written; "{b?subject:subjects}" only picks a word by it.
  const holes = (s) => (s.replace(/\{=/g, '{').match(/\{(?:\d+|[a-h])\}/g) || []).sort().join(',');
  const problems = [];
  for (const [th, en] of Object.entries(UI_EN)) {
    const forms = typeof en === 'string' ? [en] : [en.one, en.other];
    for (const form of forms) {
      if (typeof form !== 'string') { problems.push(`${th}: not a string`); continue; }
      if (thai.test(form.replace(/"[^"]*"/g, ''))) problems.push(`${th}: Thai in "${form}"`);
      if (form.includes('\u00B7')) problems.push(`${th}: middle dot in "${form}"`);
      if (typeof en === 'string' && holes(form) !== holes(th)) problems.push(`${th}: placeholders of "${form}"`);
    }
  }
  assert.deepEqual(problems, []);
  assert.ok(Object.keys(UI_EN).length > 4000, 'the interface has thousands of strings');
});

// A group, a notebook or a search is the student's own words. Read like any other part of a line, a group named
// "สรุป หัวใจ" came back as "Summary หัวใจ", and the box that asks for the exact name showed another one.
// Shown on the tools of Home, in the menu and in the search box. 5.382.0 was first written with a new hint for the
// picture library and the old one in the dictionary: English went back to Thai there.
test('every feature has its name and its hint in English', () => {
  const thai = /[\u0E00-\u0E7F]/, english = compileDictionary(UI_EN);
  for (const feature of FEATURES) for (const words of [feature.label, feature.hint]) {
    if (thai.test(words || '')) assert.doesNotMatch(translateString(words, english) || words, thai, feature.id);
  }
});

test("a person's own words stay as they were written", () => {
  const real = compileDictionary(UI_EN);
  for (const own of ['สรุป หัวใจ', 'ข้อสอบ', 'กลุ่มติว 86', 'วันนี้']) {
    assert.equal(translateString(`เปิดกลุ่ม ${own} รหัส AB12`, real), `Open group ${own}, code AB12`);
    assert.equal(translateString(`ลบสมุด “${own}”?`, real), `Delete notebook “${own}”?`);
    assert.equal(translateString(`พิมพ์ "${own}" ให้ตรงเพื่อยืนยัน`, real), `Type "${own}" exactly to confirm`);
    assert.equal(translateString(`ไม่พบ "${own}"`, real), `No results for "${own}"`);
    assert.equal(translateString(`ดูรูปของ ${own}`, real), `View ${own}’s photo`);
  }
  // The word the app writes where a name is missing is its own, and is read.
  assert.equal(translateString('ดูรูปของ นิสิต', real), 'View student’s photo');
});

test('a second number in a line picks its own word', () => {
  const real = compileDictionary(UI_EN);
  const files = Object.keys(UI_EN).find((k) => /^[^{]*\{a\}[^{]*\{b\}[^{]*$/.test(k) && /file.*\{b\?subject:subjects\}/.test(JSON.stringify(UI_EN[k])));
  assert.ok(files, 'an entry that counts two things');
  assert.equal(translateString('ยังมีภาษาไทย 1 จาก 1 ข้อ', real), '1 of 1 question still in Thai');
  assert.equal(translateString('ยังมีภาษาไทย 1 จาก 20 ข้อ', real), '1 of 20 questions still in Thai');
  const at = (a, b) => translateString(files.replace('{a}', a).replace('{b}', b), real);
  assert.match(at('3', '1'), /\b1 subject\b/);
  assert.match(at('3', '2'), /\b2 subjects\b/);
});

// "1 subjects", "12 questions on 1 days": a line with two counts had one word for both forms of the second.
test('no entry writes a plural after a count that can be one', () => {
  const nouns = 'questions|days|points|cases|results|films|topics|essays|words|slides|subjects|sets|files|parts|types|courses|cards|weeks|hours|minutes|sessions|items|boxes';
  const left = [];
  for (const [th, en] of Object.entries(UI_EN)) {
    for (const form of typeof en === 'string' ? [en] : [en.one]) {
      for (const m of form.matchAll(new RegExp(`\\{([a-h0-9])\\} (?:${nouns})\\b`, 'g'))) {
        // "Year {a} topics", "term {0} subjects", "No {a} questions yet": the placeholder is a name, not a count.
        if (!/(?:term|the|year|round|vet|no|are no|^) ?$/i.test(form.slice(0, m.index)) || (m.index === 0 && /^\{\d\}/.test(form))) left.push(`${th}: ${form}`);
      }
    }
  }
  assert.deepEqual(left, []);
});

// Lines put together from two ready parts read as one sentence: "Then Retry 1 wrong question", "Year 5 Compare scores ...".
test('a line made of two parts reads as one sentence', () => {
  const real = compileDictionary(UI_EN);
  for (const [th, en] of [
    ['แล้วแก้ข้อที่ผิด 1 ข้อ', 'Then retry 1 wrong question'],
    // The papers of a notebook: "points" and "Table" were the marks of a test and a sheet of figures.
    ...PAPERS.filter((p) => /[ก-๙]/.test(p.label)).map((p) => [p.label, { blank: 'Blank', lined: 'Lined', grid: 'Grid', dot: 'Dots' }[p.id]]),
    ['แล้วทำข้อที่ข้ามไป 3 ข้อ', 'Then answer 3 skipped questions'],
    ['แล้วทำข้อที่ผิดและข้ามไป 4 ข้อ', 'Then retry 4 missed questions'],
    ['เฉพาะปี 5 เทียบกับเพื่อนรุ่นเดียวกัน', 'Year 5 only, beside your own class'],
    ['ประมวลรายวิชาและตารางสอน ปี 5 ภาคการศึกษาปลาย 2569', 'Year 5 syllabuses and teaching schedules, Second semester 2026'],
  ]) assert.equal(translateString(th, real), en);
});

test('a time written the Thai way, with a full stop, reads as a time', () => {
  const real = compileDictionary(UI_EN);
  assert.equal(translateString('เปิด 12.00 น. ปิด 9.30 น.', real), 'opens 12:00, closes 9:30');
});
