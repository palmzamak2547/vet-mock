// Release 5.408.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.408.0',
  date: '2026-12-28',
  headline: 'ซูมภาพด้วยนิ้วได้ทุกภาพ ใกล้ขึ้นตรงจุดที่แตะ',
  changes: [
    { kind: 'feature', scope: 'system', title: 'ถ่างนิ้วซูมภาพโจทย์และสไลด์ใต้เฉลย', desc: 'แตะสองครั้งเพื่อเข้าใกล้หรือกลับมาทั้งภาพ ปัดลงเพื่อปิด' },
    { kind: 'feature', scope: 'system', title: 'ปัดข้างเปลี่ยนภาพในโน้ตและคลังภาพ', desc: 'ภาพตามนิ้วไป แตะหนึ่งครั้งให้ภาพได้ทั้งจอ' },
    { kind: 'feature', scope: 'system', title: 'ใช้ trackpad ได้ทั้งภาพ ฟิล์ม และภาพที่วาดทับ', desc: 'ถ่างสองนิ้วเพื่อซูม เลื่อนสองนิ้วเพื่อขยับ' },
    { kind: 'fix', scope: 'system', title: 'ถ่างนิ้วแล้วขยายเฉพาะภาพ ไม่ขยายทั้งหน้า', desc: 'ปุ่มปิดอยู่ที่เดิมเสมอ' },
  ],
};
