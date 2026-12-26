// Release 5.386.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.386.0',
  date: '2026-12-27',
  headline: 'การ์ดคลิปอ่านออกทุกตัว และแถวปุ่มเรียงพอดีทุกจอ',
  changes: [
    { kind: 'fix', scope: 'system', title: 'การ์ดของคลิปไม่มีตัวอักษรเพี้ยนแล้ว', desc: 'สระและวรรณยุกต์ที่เคยเป็นช่องสี่เหลี่ยมกลับมาอ่านได้ ตัวเลขที่ไม่บอกว่าเป็นค่าของอะไรเอาออกแล้ว' },
    { kind: 'feature', scope: 'system', title: 'หน้าสรุปช่วงสอบจัดใหม่', desc: 'บนจอกว้างโปสเตอร์กับเหรียญอยู่ข้างกัน' },
    { kind: 'feature', scope: 'system', title: 'คลิปย้อนหลังบน iPad และคอมเห็นทุกวิชาได้เร็วขึ้น', desc: 'ภาพวิชาอยู่ข้างชื่อ ปุ่มของแต่ละรุ่นอยู่ในการ์ดเดียวกัน' },
    { kind: 'fix', scope: 'system', title: 'คู่หู เวลาเตือน และปุ่มแชร์เรียงเต็มแถวทุกจอ' },
  ],
};
