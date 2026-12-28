// Release 5.410.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.410.0',
  date: '2026-12-29',
  headline: 'หน้าแรก ทบทวน และความคืบหน้า ขึ้นตัวเลขทันที',
  changes: [
    { kind: 'feature', scope: 'system', title: 'ไม่ต้องรอคลังข้อสอบโหลดเสร็จแล้ว', desc: 'แผนวันนี้ จำนวนใบที่ถึงรอบ และข้อที่ยังผิด ขึ้นพร้อมหน้า' },
    { kind: 'feature', scope: 'system', title: 'เลือกทบทวนทุกปีแล้วเห็นจำนวนเลย', desc: 'ไม่ต้องโหลดข้อสอบทุกปีก่อน' },
    { kind: 'fix', scope: 'system', title: 'กด "ทำข้อที่อ่อน" แล้วไม่ค้างที่กำลังตรวจจำนวนข้อ', desc: 'หน้าตั้งค่าบอกจำนวนข้อทันที และเปิดชุดได้เร็วขึ้น' },
    { kind: 'fix', scope: 'system', title: 'แผนในหน้าแรกไม่เปลี่ยนเลขเองแล้ว', desc: 'เดิมตอนเน็ตช้านับใบนอกช่วงสอบด้วย แล้วค่อยลดลง' },
    { kind: 'fix', scope: 'system', title: 'ดูภาพจากหนังสือ VetWiki แล้วย้อนกลับครั้งเดียวถึงเล่มเดิม', desc: 'จากภาพในโน้ตและใน Atlas ก็เช่นกัน เดิมต้องกดสองครั้ง' },
  ],
};
