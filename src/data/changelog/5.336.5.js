// Release 5.336.5. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.336.5',
  date: '2026-12-03',
  headline: 'เปิดลิงก์รายวิชาใน VetWiki แล้วเจอวิชานั้นทันที',
  changes: [
    { kind: 'fix', scope: 'system', title: 'ย้อนกลับจากบทความไปวิชาเดิม', desc: 'ลิงก์รายวิชาเปิดได้แม้ครั้งก่อนจะค้นหาไม่เจอ เมื่อเปิดบทความแล้วกดย้อนกลับ จะกลับมาที่รายการหัวข้อของวิชานั้น' },
  ],
};
