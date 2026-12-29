// One lecturer, one name (UI-20). The lecturers' section of a course page says "อ.น.สพ.ดร.ธีรพล ชินกังสดาร"; the topic
// cards below it said "อาจารย์ Teerapol Chinkangsadarn (2026)", and some said "อาจารย์ TBD". Until 5.391.1 a course
// without such a section still showed what curriculum.js holds: "Niwat Chansiripornchai (Prof., DTBVM, CU Vet)",
// "Term Paper Group 1 (Master 86 p41)", "TBD — verify against L1-7 slides or Y5 Avian Med syllabus".

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lecturerLabel, onlyInThai } from '../../src/lib/lecturer-name.js';
import { allLecturerSets, lecturerSetFor, LECTURER_SETS_BY_PAPER, lecturerTopics } from '../../src/data/lecturer-sets.js';
import UI_EN from '../../src/data/ui-en.js';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { generateLecturerNames, shortTitle } from '../../scripts/regen-instructor-index.mjs';
import { sameGenerated } from '../../scripts/lib/same-generated.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('UI-20: the equine topic cards name each lecturer the way the lecturer section does', () => {
  const eq = SUBJECTS.find((s) => s.id === 'equine-medicine');
  const setNames = new Set(lecturerSetFor('equine-medicine', 5, '1-mid').lecturers.flatMap((l) => l.name.split(' และ ')));
  // Every topic on the midterm screen, where both sections are drawn. Since
  // 5.167.2 the equine midterm topics are 'both' (the final's POA part draws
  // on every topic), and a 'both' topic shows on the midterm screen too.
  const midterm = eq.topics.filter((t) => ['midterm', 'both'].includes(t.examScope) && !t.hidden);
  assert.ok(midterm.length >= 7);
  for (const t of midterm) {
    const label = lecturerLabel(t.lecturer);
    assert.ok(label, `${t.id}: no lecturer label`);
    assert.ok(setNames.has(label.name), `${t.id}: "${label.name}" is not a name the lecturer section shows`);
  }
});

test('UI-20: a spelling drift in the surname still finds the person, and a shared given name does not', () => {
  // curriculum.js spells him Jarutumnasaki, lecturer-sets.js Jarutummasiri.
  assert.deepEqual(lecturerLabel('Thapana Jarutumnasaki'), { name: 'น.สพ.ฐาปนา จรัสธรรมสิริ', titled: true });
  // Two Theerawats teach equine reproduction; only Tharasanit has a set.
  assert.equal(lecturerLabel('Theerawat Tharasanit').name, 'รศ.น.สพ.ดร.ธีรวัฒน์ ธาราศานิต');
  assert.equal(lecturerLabel('Theerawat Swangchan-Uthai').name, 'ผศ.น.สพ.ดร.ธีรวัฒน์ สว่างจันทร์อุทัย');
});

test('UI-20: initials in brackets and two-lecturer topics resolve too', () => {
  assert.equal(lecturerLabel('จักรกริศน์ เนื่องจำนงค์ (CN)').name, 'รศ.น.สพ.ดร.จักรกริศน์ เนื่องจำนงค์');
  assert.equal(lecturerLabel('Kamonpan Charoenkul + Alongkorn Amonsin').name,
    'อ.สพ.ญ.ดร.กมลพรรณ เจริญกุล และ ศ.น.สพ.ดร.อลงกร อมรศิลป์');
});

test('UI-20: what names nobody shows nothing, a name nobody knows stays as it was typed', () => {
  for (const v of ['TBD', 'tbd', ' TBD ', '', null, undefined, 'TBD — legacy ปี 84 past-paper Qs', 'COM III Final 2019 past exam',
    'Term Paper Group 1 (Master 86 p41)', 'Surgery staff (ST/TS/RJ/JSi/ES)', 'Surgery staff (อ.เอกพล + team)', 'ST, TS, RJ, JSi, ES',
    'CN, CK, PD, AC, TA, SP + Husb Staff', 'CULI Eng Vet Prof II', 'DLD guest']) assert.equal(lecturerLabel(v), null, String(v));
  assert.deepEqual(lecturerLabel('Somebody Else'), { name: 'Somebody Else', titled: false });
  assert.deepEqual(lecturerLabel('Niwat Chansiripornchai (Prof., DTBVM, CU Vet)'), { name: 'ศ.น.สพ.ดร.นิวัตร จันทร์ศิริพรชัย', titled: true });
});

test('every lecturer of every topic has a Thai name, without brackets, Latin letters or a note of ours', () => {
  const seen = new Set();
  let english = 0;
  for (const t of SUBJECTS.flatMap((s) => s.topics || [])) {
    const label = lecturerLabel(t.lecturer);
    if (!label) continue;
    seen.add(label.name);
    assert.doesNotMatch(label.name, /[A-Za-z()[\]+]/, `${t.id}: ${t.lecturer}`);
    for (const person of label.name.split(' และ ')) if (UI_EN[person]) english += 1;
  }
  assert.ok(seen.size > 60, String(seen.size));
  assert.ok(english > 250, `${english} topics name their lecturer in English on an English page`);
});

test('the names are what the directory and the lecturer sets give today', async () => {
  assert.ok(sameGenerated(read('src/data/lecturer-names.generated.js'), await generateLecturerNames()), 'stale: npm run regen:instructor-index');
  assert.equal(shortTitle('รองศาสตราจารย์ สพ.ญ. ดร.'), 'รศ.สพ.ญ.ดร.');
  assert.equal(shortTitle('ผศ. น.สพ. ดร.'), 'ผศ.น.สพ.ดร.');
  assert.equal(shortTitle('ศาสตราจารย์กิตติคุณ'), 'ศ.กิตติคุณ ');
  assert.equal(shortTitle('Wildlife Epidemiologist, DVM'), '');
});

test('UI-20: every lecturer-set topic resolves to its own lecturer across all set subjects', () => {
  const everySet = Object.values(LECTURER_SETS_BY_PAPER).flatMap((years) => Object.values(years))
    .flatMap((phases) => Object.values(phases).flatMap((sets) => Object.entries(sets)));
  assert.equal(everySet.length, allLecturerSets().length);
  for (const [sid, set] of everySet) {
    const subj = SUBJECTS.find((s) => s.id === sid);
    for (const lec of set.lecturers) {
      for (const id of lecturerTopics(lec)) {
        const t = subj?.topics?.find((x) => x.id === id);
        if (!t) continue;
        const label = lecturerLabel(t.lecturer);
        // A deck can span a colleague's topic (Sawita's practice deck sits on
        // equine-intro, Teerapol's topic), so the label must be SOME set
        // lecturer's name, never an English fallback.
        if (label && label.titled === false) {
          const setGiven = set.lecturers.flatMap((l) => (l.lecturers || [l.lecturer]))
            .map((p) => p.split(/\s+/)[0].toLowerCase());
          assert.ok(!setGiven.includes(String(t.lecturer).split(/\s+/)[0].toLowerCase()),
            `${sid}:${id} "${t.lecturer}" matches a set lecturer's given name but did not resolve`);
        }
        if (label?.titled) assert.ok(set.lecturers.some((l) => l.name.split(' และ ').includes(label.name) || l.name === label.name), `${sid}:${id}`);
      }
    }
  }
});

test('UI-20: the topic card shows no year and no TBD, and opens the profile with the stored string', () => {
  const view = read('src/views/TopicSelectView.jsx');
  assert.doesNotMatch(view, /lecturer_year/, 'the card still prints the lecturer year');
  assert.match(view, /const label = lecturerLabel\(t\.lecturer\);\s*return lecturerChip\(label, label \? findInstructor/);
  // The lookup behind the profile modal still gets the curriculum string.
  assert.match(view, /onClick=\{\(\) => openInstructorFor\(t\.lecturer\)\}/);
  // The chip is derived from the label, so a TBD (null label) still renders
  // nothing; a label the directory cannot resolve is plain text (B30).
  assert.match(view, /if \(!who\) return null;\s*if \(who\.kind === 'text'\) return <span className="vmx-topic-who">/);
});

test('a name with no English spelling on record is marked as Thai, and only that one', () => {
  for (const s of SUBJECTS) for (const t of s.topics || []) {
    for (const name of lecturerLabel(t.lecturer)?.name.split(' และ ') || []) assert.equal(onlyInThai(name), !UI_EN[name], name);
  }
  assert.equal(onlyInThai('สพ.ญ.อรปวีณ์ สการะเศรณี'), true);
});
