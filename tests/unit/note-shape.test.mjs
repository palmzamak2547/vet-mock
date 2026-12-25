import test from 'node:test';
import assert from 'node:assert/strict';
import { labelledRows, shareRows, withoutSign } from '../../src/lib/note-shape.js';
import { listTopics, loadTopic } from '../../src/lib/vetwiki/index.js';

const bare = (text) => text.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
const written = (line) => bare(typeof line === 'string' ? line : `${line.label}: ${line.value}`).replace(/^([^:]*?)\s+:\s/, '$1: ');
// A dash after a name is the edge of its column now.
const undashed = (text) => text.replace(/\s[—–]\s+/, ': ');

test('a list whose every line begins with its own name reads as names and what is said of each', () => {
  assert.deepEqual(labelledRows(['**Virus**: Asfivirus', '**Vector:** *Ornithodoros*', '**Signs: fever, cyanosis**']).rows, [
    { label: 'Virus', text: 'Asfivirus' },
    { label: 'Vector', text: '*Ornithodoros*' },
    { label: 'Signs', text: '**fever, cyanosis**' },
  ]);
  assert.deepEqual(labelledRows([{ label: 'Dose', value: '2 mg/kg' }, 'Route: IV']).rows.map((row) => row.label), ['Dose', 'Route']);
});

test('a list written with a dash after every name reads the same way, the dash left to the column', () => {
  assert.deepEqual(labelledRows(['**5 ส.ค.** — Farm biosecurity', '12 ส.ค. — วันหยุด: ไม่มีคาบ']).rows, [
    { label: '5 ส.ค.', text: 'Farm biosecurity' },
    { label: '12 ส.ค.', text: 'วันหยุด: ไม่มีคาบ' },
  ]);
  assert.equal(labelledRows(['5 ส.ค. — Farm biosecurity', '12 ส.ค.: วันหยุด']), null, 'one way of writing for the whole list');
});

test('anything less regular stays a list', () => {
  for (const lines of [
    ['Virus: Asfivirus'], // one line is no table
    ['Virus: Asfivirus', 'ไข้สูงและผิวหนังคล้ำ'], // one line without a name
    ['ไทย: ขึ้นทะเบียน', 'ไทย: ตรวจรับรอง'], // the same name twice
    ['ให้ยาในอัตราส่วน 1:4 กับน้ำ', 'ให้ยาในอัตราส่วน 1:8 กับน้ำ'], // a ratio is no name
    ['ถ้าผลตรวจเป็นบวกให้แยกสัตว์ออกจากฝูงทันทีแล้วแจ้งปศุสัตว์: ทำวันเดียวกัน', 'Route: IV'], // a sentence is no name
  ]) assert.equal(labelledRows(lines), null, lines[0]);
});

test('names with a share are bars, only when every line is one', () => {
  assert.deepEqual(shareRows(['**Virus 23%**', 'Class activity **5%**', 'Mycotic agents: 3.5%']), [
    { label: 'Virus', share: 23, said: '23%' }, { label: 'Class activity', share: 5, said: '5%' }, { label: 'Mycotic agents', share: 3.5, said: '3.5%' },
  ]);
  assert.equal(shareRows(['**Lecture 10%** และ **Reading 10%**', 'Demonstration 30%', 'Discussion 50%']), null);
  assert.equal(shareRows(['Se 90% ถึง 95%', 'Sp 80%', 'PPV 70%']), null);
  assert.equal(shareRows(['เพิ่มขึ้น 140%', 'ลดลง 20%', 'เท่าเดิม 100%']), null);
});

test('a boxed remark shows one sign: the one its box draws', () => {
  assert.equal(withoutSign('\u26A0\uFE0F ฉีดยา/IV fluid'), 'ฉีดยา/IV fluid');
  assert.equal(withoutSign('\u{1F4A1} จำง่าย'), 'จำง่าย');
  assert.equal(withoutSign('\u2B50 ออกสอบบ่อย'), '\u2B50 ออกสอบบ่อย', 'a star says something else');
});

test('no word of any VetWiki article is added, dropped or moved by the shape of its lists', async () => {
  let tables = 0;
  let bars = 0;
  const walk = (body, where) => {
    for (const item of [].concat(body || [])) {
      if (item?.sub) walk(item.body, where);
      if (!item?.bullets) continue;
      const shares = shareRows(item.bullets);
      const named = shares ? null : labelledRows(item.bullets);
      const rows = shares ? shares.map((row) => `${row.label} ${row.said}`) : named?.rows.map((row) => bare(`${row.label}: ${row.text}`));
      if (!rows) continue;
      if (shares) bars += 1; else tables += 1;
      const lines = item.bullets.map((line) => (shares ? written(line).replace(/\s*[:=]\s*(?=\d)/, ' ') : written(line)));
      const dashed = !shares && rows.some((row, i) => row !== lines[i]);
      assert.deepEqual(rows, dashed ? item.bullets.map((line) => undashed(bare(line))) : lines, where);
    }
  };
  for (const topic of listTopics()) for (const section of (await loadTopic(topic.subject, topic.topic)).sections) walk(section.body, section.id);
  assert.ok(tables > 300, `${tables} lists read as tables`);
  assert.ok(bars >= 4, `${bars} lists read as bars`);
});
