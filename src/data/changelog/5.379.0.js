// Release 5.379.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.379.0',
  date: '2026-12-26',
  headline: 'เปิดวิชาแล้วเห็นหัวข้อตั้งแต่จอแรก',
  changes: [
    { kind: 'feature', scope: 'multi', title: 'อาจารย์ผู้สอนอยู่ในแถวเดียว', desc: 'แต่ละท่านมีภาพสไลด์และจำนวนข้อ แตะเพื่อเปิดการ์ดของท่านนั้นใต้แถว รายการหัวข้อจึงขึ้นมาอยู่จอแรก' },
    { kind: 'fix', scope: 'system', title: 'ออกจากชุดแล้วหน้าวิชาอยู่อย่างที่เปิดไว้', desc: 'กด Back ออกจากข้อสอบแล้ว ส่วนที่เปิดไว้ในหน้าก่อนหน้ายังเปิดอยู่' },
  ],
};
