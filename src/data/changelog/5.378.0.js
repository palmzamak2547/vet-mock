// Release 5.378.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.378.0',
  date: '2026-12-26',
  headline: 'เฉลยมีภาพจริงของเชื้อ รอยโรค และเนื้อเยื่อ',
  changes: [
    { kind: 'feature', scope: 'system', title: 'ภาพจริงใต้เฉลยกว่า 270 ข้อ', desc: 'ข้อที่ถามถึงเชื้อ รอยโรค หรือเนื้อเยื่อที่มีในคลังภาพแล็บ จะมีภาพขึ้นหลังตอบ แตะเพื่อดูเต็มจอพร้อมจุดสังเกต' },
    { kind: 'feature', scope: 'system', title: 'การ์ดทบทวนมีสไลด์ต้นทาง', desc: 'พลิกการ์ดแล้วเห็นสไลด์ที่เฉลยอ้างถึงและภาพจริง เหมือนตอนฝึกทำข้อสอบ' },
    { kind: 'fix', scope: 'system', title: 'ปุ่มลูกศรเลื่อนภาพได้ทันที', desc: 'เปิดภาพเต็มจอแล้วกดลูกศรซ้ายขวาได้เลย ไม่ต้องแตะที่ภาพก่อน' },
  ],
};
