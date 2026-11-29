// Release 5.323.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.323.0',
  date: '2026-11-29',
  headline: 'Milk: ข้อ CIP แยกเวลาล้างน้ำอุ่นออกจากเวลาล้างด้วยด่างให้ชัด',
  changes: [
    { kind: 'fix', scope: 'system', title: 'ข้อเวลาล้างน้ำอุ่นใน CIP อ่านชัดขึ้น', desc: 'โจทย์บอกชัดว่าถามเวลาของขั้นน้ำอุ่นที่ทำก่อนขั้นด่าง และเหตุผลบอกว่าน้ำอุ่นใช้ราว 10 นาที ส่วน 20-30 นาทีเป็นเวลาของขั้นล้างด้วยด่าง คำตอบเหมือนเดิม' },
  ],
};
