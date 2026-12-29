// Release 5.417.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.417.0',
  date: '2026-12-29',
  headline: 'หน้าผลสอบบนจอกว้างบอกข้อที่พลาดพร้อมคำตอบ',
  changes: [
    { kind: 'feature', scope: 'system', title: 'ข้อที่พลาดอยู่ข้างคะแนน', desc: 'บน iPad และคอม หน้าผลสอบเรียงข้อที่พลาด คำตอบที่เลือก และคำตอบที่ถูกไว้เต็มจอ แตะข้อไหนก็เปิดเฉลยข้อนั้น' },
    { kind: 'fix', scope: 'system', title: 'การ์ดแนวข้อสอบเก่า VCA', desc: 'จำนวนข้อไม่ชนแถบความคืบหน้าที่ขอบล่างของการ์ดแล้ว' },
  ],
};
