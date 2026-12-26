// Release 5.380.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.380.0',
  date: '2026-12-26',
  headline: 'อ่านหน้าวิชาและหน้าแรกได้ในแวบเดียว',
  changes: [
    { kind: 'feature', scope: 'multi', title: 'หมายเหตุของหัวข้อเหลือเป็นป้ายสั้น', desc: 'หัวข้อที่ไม่อยู่ในตารางปีนี้หรือไม่ออกข้อสอบมีป้ายบอกบนการ์ด คำอธิบายเต็มอยู่ในแถวท้ายหน้า' },
    { kind: 'feature', scope: 'system', title: 'วันสอบทั้งสัปดาห์อยู่ในหน้าแรก', desc: 'บน iPad และคอมพิวเตอร์ ปฏิทินนับถอยหลังและกราฟ 7 วันกว้างเต็มช่อง เห็นครบทุกวันโดยไม่ต้องเลื่อน' },
  ],
};
