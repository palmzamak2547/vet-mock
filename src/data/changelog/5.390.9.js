// Release 5.390.9. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.390.9',
  date: '2026-12-27',
  headline: 'ลิงก์อ้างอิงเปิดตรงจุดที่อ้าง',
  changes: [
    { kind: 'fix', scope: 'system', title: 'แหล่งอ้างอิงจากโน้ตเปิดตรงหัวข้อนั้น', desc: 'กดโน้ตที่ VetMock AI อ้างแล้วหน้าโน้ตเปิดที่หัวข้อนั้นเลย ไม่ต้องเลือกวิชาเองอีกที' },
    { kind: 'feature', scope: 'system', title: 'ส่งลิงก์ฟิล์มเอกซเรย์ให้เพื่อนได้ทีละเคส', desc: 'ลิงก์ของเคสหนึ่งเปิดฟิล์มนั้นในห้องอ่านฟิล์ม กดย้อนกลับแล้วเจอเคสอื่นต่อ' },
    { kind: 'fix', scope: 'system', title: 'ถามเรื่องไข้หัดแมวไม่ปนฝีดาษไก่', desc: 'ชื่อย่อที่สองโรคใช้เหมือนกัน เช่น FPV, IBD และ PCV ไม่ทำให้ VetMock AI ดึงเรื่องของอีกโรคมาตอบ' },
  ],
};
