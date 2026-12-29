// Release 5.402.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.402.0',
  date: '2026-12-28',
  headline: 'เลือกวิชาและหมวดภาพจากรูป และหน้าไม่ขยับหนีนิ้วตอนข้อมูลมาช้า',
  changes: [
    { kind: 'feature', scope: 'system', title: 'ปุ่มเลือกวิชาและหมวดภาพมีรูปนำ', desc: 'หน้าอาจารย์และคลังภาพแล็บเลื่อนเลือกได้ในแถวเดียว ทั้งมือถือและ iPad' },
    { kind: 'fix', scope: 'system', title: 'หน้าอยู่นิ่งตอนข้อมูลมาช้าหรือโหลดไม่ได้', desc: 'ปุ่มในหน้าความคืบหน้า คลังเอกสาร และบอร์ดหมุดไม่ขยับหนีนิ้วแล้ว' },
    { kind: 'fix', scope: 'system', title: 'การ์ดปิดภาพถามก่อนทิ้งงานที่ยังไม่บันทึก', desc: 'กดปิด Escape หรือย้อนกลับ แล้วเลือกวาดต่อได้' },
    { kind: 'fix', scope: 'system', title: 'หัวข้อทุกหน้าบน iPad เริ่มที่แนวเดียวกัน', desc: 'ขนาดหัวข้อของคลังเอกสารและคลังภาพเท่ากับหน้าอื่นแล้ว' },
  ],
};
