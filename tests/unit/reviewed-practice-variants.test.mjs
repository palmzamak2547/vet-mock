import test from 'node:test';
import assert from 'node:assert/strict';
import { QB_POULTRY } from '../../src/data/questions-poultry.js';
import { QB_VCA_SUPER } from '../../src/data/questions-vca-super.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { isPastPaperQuestion } from '../../src/lib/question-metadata.js';

for (const [id, stem, evidence, expected] of [
  [1702, /ปัจจุบัน/, /Pneumoviridae/, false],
  [1707, /ปัจจุบัน/, /Tremovirus/, false],
  [1759, /อัตราผลบวกลวง/, /1 − specificity/, false],
  [694702, /ทั้งหมด.*ต่อเดือน/, /ครอก/, 1000 * 2.4 / 12 / 0.8],
  [694703, /ไม่ซ้ำกัน/, /เต็มโดส/, Math.floor(100 * 150 * (1 - .17 - .23) / 2400)],
]) {
  test('reviewed practice variant ' + id + ' states its assumptions and keeps a unique key', () => {
    const q = [...QB_POULTRY, ...QB_VCA_SUPER].find(item => item.id === id);
    assert.match(q.q, stem);
    assert.match(q.explain, evidence);
    assert.equal(q.type === 'tf' ? q.answer : Number(q.options[q.answer]), expected);
    assert.equal(isPastPaperQuestion(q), false);
    assert.equal(isQuestionDeliverable(q), true);
  });
}

test('93037 requires both appointment and qualifications under section 4', async () => {
  const { QB_VET_JURIS } = await import('../../src/data/questions-vet-juris.js');
  const q = QB_VET_JURIS.find(item => item.id === 93037);
  assert.match(q.options[q.answer], /รัฐมนตรีแต่งตั้งและมีคุณสมบัติตามประกาศ/);
  assert.match(q.q, /มาตรา 4/);
  assert.equal(isQuestionDeliverable(q), true);
});
