// ============================================================
// Bank answers corrected after a check
// ============================================================
// Each was checked against this year's deck, the lecture recording or the law
// it asks about. Every test here fails on the wording or key the row had
// before, so an edit or a re-ingest that brings it back is caught. Seven
// Zoonoses and Aquatic rows (one key changed): 25 Nov 2026. Milk 207227: 29 Nov.
// FIQC 106246 and its wrap-up line: 30 Nov. Equine Repro 105557, 105550 and the
// pyometra wrap-up line: 30 Nov. Avian Medicine 105789, 105791, 105792, 218242,
// 218243, 218260: 1 Dec.
// ============================================================

import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBank } from '../../scripts/lib/bank-file.mjs';
import { WRAPUP as FIQC_FINAL } from '../../src/data/wrapups/food-industry-final.js';
import { WRAPUP as EQREPRO_FINAL } from '../../src/data/wrapups/equine-repro-final.js';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'data');

async function row(file, subject, id) {
  const { questions } = await readBank(path.join(DATA, file));
  const q = questions.find((x) => x.subject === subject && x.id === id);
  assert.ok(q, `${subject}:${id} not found in ${file}`);
  return q;
}

// The 2015 notification listed 34 aquatic diseases in category ฉ. The fourth
// notification (Royal Gazette, 5 Aug 2020) lists 42, and the question now names it.
test('aquatic 105122 counts the 42 diseases of the fourth notification', async () => {
  const q = await row('questions-y5-aquatic-2026.js', 'aquatic-clinic', 105122);
  assert.match(q.q, /ฉบับที่ 4/);
  assert.equal(q.options[q.answer], '42 โรค');
  assert.match(q.explain, /รวม 42 โรค/);
  assert.doesNotMatch(q.explain, /รวม 34 โรค/);
});

// The feed act belongs to the Department of Livestock Development, but the
// Department of Fisheries licenses and inspects aquatic feed under that same act.
test('aquatic 105888 says who licenses aquatic feed under the feed act', async () => {
  const q = await row('questions-y5-aquatic-2026-b.js', 'aquatic-clinic', 105888);
  assert.match(q.explain, /พ\.ศ\. 2558/);
  assert.match(q.explain, /อาหารสัตว์น้ำ/);
  assert.match(q.explain, /ใบอนุญาต/);
});

// ACFS sets the standard and owns the Q mark; a certification body inspects and
// certifies (the Department of Fisheries, or a private body registered with ACFS).
test('aquatic 211032 separates the standard setter from the certification body', async () => {
  const q = await row('questions-y5-aquatic-final-recall.js', 'aquatic-clinic', 211032);
  assert.match(q.explain, /หน่วยรับรอง/);
});

// WOAH grants official status only for a few terrestrial diseases; aquatic
// freedom is a member's self-declaration, which WOAH publishes without endorsing.
test('aquatic 211059 explains aquatic freedom as self-declaration', async () => {
  const q = await row('questions-y5-aquatic-final-recall.js', 'aquatic-clinic', 211059);
  assert.match(q.explain, /self-declaration/);
});

// Prion diagnosis: neuronal vacuolation with IHC or western blot, and RT-QuIC on
// CSF or olfactory mucosa. "Neural vacuolation or CSF" alone was the old line.
test('zoonoses 106039 names RT-QuIC and neuronal vacuolation', async () => {
  const q = await row('questions-y5-zoonoses-2026-b.js', 'zoonoses', 106039);
  assert.match(q.explain, /RT-QuIC/);
  assert.match(q.explain, /neuronal vacuolation/);
  assert.doesNotMatch(q.explain, /neural vacuolation/);
});

// The vCJD incubation period is not known; it is estimated at about ten years,
// not two. Patients are young: median age at death 28, against 68 in classic CJD.
test('zoonoses 106040 no longer gives vCJD a two-year incubation', async () => {
  const q = await row('questions-y5-zoonoses-2026-b.js', 'zoonoses', 106040);
  assert.doesNotMatch(q.explain, /incubation 2 ปี/);
  assert.match(q.explain, /ยังไม่ทราบแน่ชัด/);
  assert.match(q.explain, /28 ปี/);
});

// The endemic valley was left unnamed ("a valley"); it is San Joaquin Valley in
// California, the place the synonym San Joaquin Valley fever comes from.
test('zoonoses 210587 places the endemic valley in California', async () => {
  const q = await row('questions-y5-zoonoses-final-recall.js', 'zoonoses', 210587);
  assert.match(q.explain, /คือ San Joaquin Valley/);
  assert.match(q.explain, /แคลิฟอร์เนีย/);
});

// CIP runs a warm-water rinse of about 10 min, then the alkaline wash at 1-3%
// and 70-80 °C for 20-30 min. The 30-minute option is the alkaline wash's own
// time; the old explanation sent it to batch pasteurisation.
test('milk 207227 gives the 30 minutes to the alkaline wash, not to batch pasteurisation', async () => {
  const q = await row('questions-mid86-milk-meat-hygiene.js', 'milk-meat-hygiene', 207227);
  assert.match(q.q, /น้ำอุ่นที่ทำก่อนขั้นด่าง/);
  assert.equal(q.options[q.answer], 'ด่างประมาณ 1-3% และล้างด้วยน้ำอุ่นประมาณ 10 นาที');
  assert.match(q.explain, /20-30 นาที/);
  assert.match(q.explain, /30 นาทีจึงเป็นเวลาของขั้นล้างด้วยด่าง/);
  assert.doesNotMatch(q.explain, /พาสเจอร์ไรซ์แบบ batch/);
});

// South Korea's "Cooled to below 5 ℃" (poultry export deck p38) is the temperature
// the carcass is chilled to, read in class on 14 Oct beside the EU's 4 °C; the old
// lines made it a cooling step after cooking.
test('fiqc 106246 and the FIQC final wrap-up chill the carcass below 5 °C', async () => {
  const q = await row('questions-y5-fiqc-2026-b.js', 'food-industry', 106246);
  assert.match(q.explain, /ทำซากให้เย็นต่ำกว่า 5 C/);
  assert.doesNotMatch(q.explain, /แล้วทำให้เย็นต่ำกว่า/);
  const korea = JSON.stringify(FIQC_FINAL).match(/เกาหลีใต้: ปลอด bursal disease[^"]*/g) || [];
  assert.equal(korea.length, 1, 'one South Korea line in the FIQC final wrap-up');
  assert.match(korea[0], /ทำซากให้เย็นต่ำกว่า 5 °C/);
  assert.doesNotMatch(korea[0], /แล้วทำให้เย็นต่ำกว่า/);
});

// The endometritis deck lists cloprostenol beside oxytocin as an ecbolic drug under
// goal 1 (p30, said so in class on 1 Oct), and gives PGF2α for a palpable CL so the
// mare returns to oestrus and the tract clears infection (p37). The old explanations
// gave the uterine contraction to oxytocin alone, and the stem named no CL.
test('eqrepro 105557 and 105550 let cloprostenol contract the uterus, and the pyometra line keeps the tract clearing infection', async () => {
  const q = await row('questions-y5-eqrepro-2026.js', 'equine-repro', 105557);
  assert.match(q.q, /คลำพบ CL/);
  assert.equal(q.options[q.answer], 'Promote defense ร่วมกับ evacuation จากการสลาย CL');
  assert.match(q.explain, /ยาบีบมดลูก \(ecbolic\) เหมือน oxytocin/);
  assert.doesNotMatch(q.explain, /= เป็นบทบาทของ oxytocin/);
  const p = await row('questions-y5-eqrepro-2026.js', 'equine-repro', 105550);
  assert.match(p.explain, /ผ่าน FP receptor ของตัวเอง/);
  assert.doesNotMatch(p.explain, /การบีบตัวโดยตรงเป็นกลไกของ oxytocin/);
  const pyo = JSON.stringify(EQREPRO_FINAL).match(/Pyometra ตรวจทางทวารหนัก[^"]*/g) || [];
  assert.equal(pyo.length, 1, 'one pyometra line in the Equine Repro final wrap-up');
  assert.match(pyo[0], /ให้ทางเดินสืบพันธุ์กำจัดเชื้อได้ดีขึ้น/);
});

// The ORT vaccine in use is inactivated, for breeders, and not imported; the live
// one is experimental. With no vaccination here a seropositive bird has met the
// organism, so serology follows the flock's status. The old line called ELISA of
// little use.
test('avian 105789 calls the ORT vaccine inactivated and keeps serology useful', async () => {
  const q = await row('questions-y5-avian-2026-b.js', 'avian-medicine', 105789);
  assert.match(q.explain, /เป็นวัคซีนเชื้อตาย ใช้ในไก่พันธุ์เป็นหลัก/);
  assert.match(q.explain, /วัคซีนเชื้อเป็นยังเป็นงานทดลอง/);
  assert.match(q.explain, /ผลซีรัมจึงใช้ติดตามสภาวะโรคในฝูงได้/);
  assert.match(q.explain, /\n\n❌ ทำไมข้ออื่นผิด\n/);
  assert.doesNotMatch(q.explain, /ไม่ค่อยมีประโยชน์/);
  assert.doesNotMatch(q.explain, /ไม่มีวัคซีนเชื้อเป็นเช่นเดียวกับ infectious coryza/);
});

// The filter method passes Campylobacter because it is small and motile: it swims
// through the pores onto the agar. The old line credited its spiral shape.
test('avian 105791 credits motility and size for passing the filter, not shape', async () => {
  const q = await row('questions-y5-avian-2026-b.js', 'avian-medicine', 105791);
  assert.match(q.explain, /เคลื่อนที่ได้ดีด้วย flagella/);
  assert.match(q.explain, /ตัวคัดแยกจึงเป็นการเคลื่อนที่และขนาดของเชื้อ/);
  assert.doesNotMatch(q.explain, /มีรูปร่างเป็นเกลียว/);
  assert.doesNotMatch(q.explain, /ใช้รูปร่างของเชื้อเป็นตัวคัดแยก/);
});

// ORT grows in 5-10% CO2. Campylobacter is microaerophilic (O2 5%, CO2 10%,
// N2 85%); the old line put both under the CO2 requirement.
test('avian 105792 gives Campylobacter its microaerophilic mix', async () => {
  const q = await row('questions-y5-avian-2026-b.js', 'avian-medicine', 105792);
  assert.match(q.explain, /เชื้อ Gram negative ที่ต้องการ CO2 5-10% คือ ORT ส่วน Campylobacter/);
  assert.match(q.explain, /microaerophilic คือ O2 5%, CO2 10% และ N2 85%/);
  assert.doesNotMatch(q.explain, /คือ ORT และ Campylobacter ซึ่งเป็น Gram negative/);
});

// Mycotoxins together are usually synergistic, and some pairs are additive. The
// old lines ruled an exact sum out.
test('avian 218242 lets some mycotoxin pairs be additive', async () => {
  const q = await row('questions-y5-avian-pastpaper.js', 'avian-medicine', 218242);
  assert.match(q.explain, /รุนแรงกว่าผลรวมของแต่ละชนิด แม้บางคู่จะเป็นแบบบวกกันพอดี \(additive\)/);
  assert.match(q.explain, /เท่ากับผลรวมพอดี: พบได้ในบางคู่/);
  assert.doesNotMatch(q.explain, /หนึ่งบวกหนึ่งมากกว่าสอง/);
  assert.doesNotMatch(q.explain, /ผลรวมจริงมักมากกว่าการบวกกันตรงๆ/);
});

// Feed ingredients are the main source of mycotoxins and mould in the house the
// lesser one. The old lines said "very little".
test('avian 218243 calls mould in the house the lesser source, not very little', async () => {
  const q = await row('questions-y5-avian-pastpaper.js', 'avian-medicine', 218243);
  assert.match(q.explain, /ส่วนที่เกิดจากเชื้อราในฟาร์มเองมีน้อยกว่า/);
  assert.match(q.explain, /เชื้อราในโรงเรือน: เป็นแหล่งรอง ไม่ใช่แหล่งหลัก/);
  assert.doesNotMatch(q.explain, /มีน้อยมาก/);
});

// Histomoniasis is seen more in backyard and poorly kept flocks than on standard
// farms. "Almost never on standard farms" is in no source.
test('avian 218260 no longer says histomoniasis is almost absent from standard farms', async () => {
  const q = await row('questions-y5-avian-2026-d.js', 'avian-medicine', 218260);
  assert.match(q.explain, /มากกว่าฟาร์มมาตรฐาน/);
  assert.doesNotMatch(q.explain, /แทบไม่พบในฟาร์มมาตรฐาน/);
});
