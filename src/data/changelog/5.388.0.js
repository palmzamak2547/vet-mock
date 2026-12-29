// Release 5.388.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.388.0',
  date: '2026-12-27',
  headline: 'สัดส่วนคะแนนอ่านเป็นตาราง เทียบกันได้ทุกวิชา',
  changes: [
    { kind: 'feature', scope: 'system', title: 'สัดส่วนคะแนนเรียงเป็นคอลัมน์', desc: 'กลางภาค ปลายภาค งานเก็บคะแนน และคะแนนฟรีอยู่ตรงแนวเดียวกันทุกวิชา ชื่อสีบอกครั้งเดียวบนสุด' },
    { kind: 'feature', scope: 'system', title: 'สำรองข้อมูลเลือกจากแถวที่บอกว่าในไฟล์มีอะไร', desc: 'อยู่ท้ายหน้าความคืบหน้า แทนคำอธิบายยาวเหนือปุ่ม' },
    { kind: 'fix', scope: 'system', title: 'แถบความคืบหน้าบนการ์ดวิชาไม่ชิดตัวหนังสือ', desc: 'ย้ายไปอยู่ขอบล่างของภาพปก' },
  ],
};
