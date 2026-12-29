// Release 5.387.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.387.0',
  date: '2026-12-27',
  headline: 'เปิดทบทวนแล้วเห็นทันทีว่ารอบนี้มีใบค้างกี่ใบ ใบใหม่กี่ใบ',
  changes: [
    { kind: 'feature', scope: 'system', title: 'รอบทบทวนวันนี้เห็นเป็นแถวการ์ด', desc: 'ใบค้างกับใบใหม่แยกสีในแถวเดียว และนับเฉพาะใบที่จะเจอในรอบนี้' },
    { kind: 'feature', scope: 'system', title: 'รู้ล่วงหน้าว่าแต่ละวันมีใบถึงรอบกี่ใบ', desc: 'กราฟ 7 วันอยู่ท้ายหน้าเริ่มทบทวน ขึ้นเมื่อมีใบถึงรอบหลังวันนี้' },
  ],
};
