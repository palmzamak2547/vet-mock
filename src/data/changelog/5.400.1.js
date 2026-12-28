// Release 5.400.1. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.400.1',
  date: '2026-12-28',
  headline: 'การ์ดวิชาและหน้าหัวข้อไม่ล้นไม่โดนตัดบนมือถือ',
  changes: [
    { kind: 'fix', scope: 'system', title: 'การ์ดวิชาในหน้าแรกอ่านครบ', desc: 'ป้ายเปอร์เซ็นต์ไม่ล้นขอบการ์ดแล้ว และแถบความคืบหน้าใช้สีเดียวกันทุกวิชา' },
    { kind: 'fix', scope: 'system', title: 'ชื่ออาจารย์ในหน้าหัวข้อไม่โดนบีบเป็นหลายบรรทัด', desc: 'ปุ่มคลิป เอกสาร สรุป และ VetWiki เหลือไอคอนบนจอแคบ มีคำอธิบายไอคอนอยู่เหนือรายการ' },
    { kind: 'fix', scope: 'system', title: 'ปี 4 ได้ภารกิจประจำวันของวิชาตัวเองแล้ว', desc: 'เดิมภารกิจของวิชาปี 4 ไม่เคยถูกสุ่มมาให้ใคร' },
  ],
};
