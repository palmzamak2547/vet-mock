// Release 5.389.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.389.0',
  date: '2026-12-27',
  headline: 'หน้าแรกเห็นวิชาครบเร็วขึ้น เลื่อนน้อยลง',
  changes: [
    { kind: 'feature', scope: 'system', title: 'การ์ดวิชาบนหน้าแรกเรียงแถวละสามใบขึ้นไป', desc: 'มือถือส่วนใหญ่ได้สามใบ จอกว้างขึ้นได้มากกว่านั้น วิชาครบทั้งปีอยู่ในไม่กี่แถว' },
    { kind: 'fix', scope: 'system', title: 'ชื่อช่วงสอบไม่ซ้ำบนการ์ดทุกใบ', desc: 'การ์ดบอกแค่วันสอบ สอบแล้ว หรือไม่มีสอบช่วงนี้ ส่วนช่วงสอบอยู่บนแถบหัว' },
  ],
};
