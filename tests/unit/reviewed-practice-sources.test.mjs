import test from 'node:test';
import assert from 'node:assert/strict';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { isPastPaperQuestion } from '../../src/lib/question-metadata.js';
import { QB_Y5_VISION_BATCH } from '../../src/data/questions-y5-vision-batch.js';
import { QB_Y5_OSCE_MED } from '../../src/data/questions-y5-osce-med.js';
import { QB_VCA_2569 } from '../../src/data/questions-vca-2569.js';
import { QB_VCA_SUPER } from '../../src/data/questions-vca-super.js';

const reviewed = [
  [6680,"vca","2.25 mL"],
  [7004,"vca","Ctenocephalides felis"],
  [8500,"comp-med-clinic","เตรียมอุปกรณ์ → เจาะจากหุ่นจำลองโดยคงปลอดเชื้อ → เก็บตัวอย่างและเลือก parameter ให้เหมาะสม"],
  [8501,"comp-med-clinic","การคำนวณ maintenance fluid rate รายตัวก่อนลงมือเปิดเส้น"],
  [8502,"comp-med-clinic","ตรวจร่างกายครบถ้วน + ระบุส่วนที่ต้องทำ x-ray + บันทึก medical record เหมาะสม"],
  [8503,"comp-med-clinic","คำนวณขนาดยาฉีดและยากิน → เลือกใช้ยา → เขียนใบสั่งยา → อธิบายวิธีกินยาตามใบสั่ง"],
  [8504,"comp-med-clinic","เลือกชนิดวัคซีน + เตรียมวัคซีน + วางโปรแกรมการฉีด + อธิบาย adverse effect ให้เข้าใจง่าย"],
  [8505,"comp-med-clinic","เข็มแรก 6–8 สัปดาห์ กระตุ้นซ้ำทุก 2–4 สัปดาห์ จนถึงอายุไม่ต่ำกว่า 16 สัปดาห์"],
  [8506,"comp-med-clinic","12 wk + booster 2-4 wk, monovalent"],
  [8507,"comp-med-clinic","ประสิทธิภาพไม่สูงเท่าวัคซีนหลักอื่น + ไม่ครอบคลุมทุก serovar + ต้อง boost ทุกปี"],
  [8508,"comp-med-clinic","CPiV และ Bordetella"],
  [8509,"comp-med-clinic","เริ่ม core combo ที่ 8 wk แล้วกระตุ้นเป็นชุด สอด Rabies ระหว่างทาง จบที่ Rabies #3 ครบ 1 ปี"],
  [8510,"comp-med-clinic","อายุ 8 สัปดาห์ ฉีดกระตุ้นทุก 2–4 wk จนถึงอายุไม่ต่ำกว่า 16 wk"],
  [8511,"comp-med-clinic","ตรวจการติดเชื้อ FeLV ด้วยชุดตรวจแอนติเจนหรือ PCR"],
  [8512,"comp-med-clinic","เริ่ม FPV/FCV/FHV ที่ 8 wk, boost ทุก 4 wk จน ≥16 wk, สอด Rabies ที่ 14+18 wk"],
  [8513,"comp-med-clinic","ใช้ในแมวเสี่ยง เริ่ม 8 wk, 2 ครั้งห่าง 2–4 wk, boost ทุกปี"],
  [8559,"livestock-pathology","Actinobacillus pleuropneumoniae (APP)"],
  [8561,"livestock-pathology","Lawsonia intracellularis (proliferative form)"],
  [8564,"comp-repro-clinic","BPH = Bilateral Pyometra Hyperplasia"],
  [8567,"comp-repro-clinic","Dafilon (Polyamide, non-absorbable monofilament)"],
  [8568,"comp-repro-clinic","ยับยั้ง 5α-reductase → ลดการเปลี่ยน testosterone เป็น DHT"],
  [8569,"comp-repro-clinic","Enrofloxacin: gram+ เท่านั้น"],
  [8570,"comp-repro-clinic","Neutrophil ร่วมกับแบคทีเรีย"],
  [692050,"vca","Actinomycosis"],
  [692052,"vca","120"],
  [692089,"vca","Exuberant granulation tissue"],
  [692122,"vca","Campylobacter spp."],
  [692123,"vca","1–2 ชั่วโมง"],
  [694038,"vca","Heart"],
  [694061,"vca","10 เดือน"],
  [694077,"vca","ประคบเย็น"],
  [694107,"vca","ขมิบปากช่องคลอด"],
  [694117,"vca","เดือนที่ 5, 7 และ 9"],
  [694152,"vca","Restraint Stall"],
  [694160,"vca","Dipylidium caninum"],
  [694185,"vca","infectious period"],
  [694201,"vca","Distemper hepatitis parvo 2 เข็ม ห่าง 2-4 weeks"],
  [694203,"vca","Herpesvirus vaccine"],
  [694215,"vca","Neutrophil"],
  [694231,"vca","Mutagenesis"],
  [694244,"vca","8-10"],
  [694249,"vca","Adjust anesthetic depth"],
  [694292,"vca","Amitraz"],
  [694308,"vca","coxofemoral disarticulation"],
  [694325,"vca","ขาข้างซ้ายสั้นกว่าข้างขวา"],
  [694331,"vca","Locking compression plate"],
  [694332,"vca","Coronoid process"],
  [694337,"vca","Metaphysis"],
  [694347,"vca","Horizontal ventrodorsal view"],
  [694371,"vca","Ureter"],
  [694375,"vca","II"],
  [694388,"vca","อดอาหาร 2 hr และไม่อดน้ำ"],
  [694401,"vca","Hypotension"],
  [694430,"vca","Menace reflex"],
  [694438,"vca","Lateral ventricle"],
  [694444,"vca","Median nerve"],
  [694457,"vca","Radial n."],
  [694458,"vca","5"],
  [694479,"vca","HCM"],
  [694485,"vca","Traumatic chylothorax"],
  [694491,"vca","Thoracocentesis"],
  [694508,"vca","Colon"],
  [694511,"vca","Abdominal radiography"],
  [694512,"vca","Cystitis"],
  [694537,"vca","Diestrus"],
  [694540,"vca","Progesterone"],
  [694545,"vca","พบ penile spine"],
  [694553,"vca","Anestrus"],
  [694571,"vca","Hypersensitivity type 3"],
  [694624,"vca","40"],
  [694636,"vca","Tiamulin"],
  [694640,"vca","อุณหภูมิภายในโรงเรือน"],
  [694657,"vca","Stillbirth"],
  [694666,"vca","น้ำหนักแรกคลอด"],
  [694670,"vca","Non-production days"],
  [694677,"vca","น้ำมันถั่วเหลือง"],
  [694710,"vca","86%"],
  [694717,"vca","Argulus infestation"],
  [694752,"vca","Sodium chloride"],
  [694759,"vca","Dissolved oxygen"],
  [694775,"vca","Time (sec)"],
  [694783,"vca","Lime"],
];

for (const [id, subject, key] of reviewed) {
  test('reviewed question ' + id + ' retains its course, source and key', () => {
    const q = [...QB_Y5_VISION_BATCH, ...QB_Y5_OSCE_MED, ...QB_VCA_SUPER, ...QB_VCA_2569].find(row => row.id === id);
    assert.equal(q.subject, subject);
    assert.equal(q.options[q.answer], key);
    assert.equal(q.options.filter(option => option === key).length, 1);
    assert.ok(q.verified);
    assert.equal(isQuestionDeliverable(q), true);
    if (id !== 7004) assert.equal(isPastPaperQuestion(q), false);
    if (id === 8561) assert.match(q.q, /16 สัปดาห์/);
    if (id === 694038) assert.match(q.q, /หมายเลข 7/);
  });
}
