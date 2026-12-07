// Release 5.336.6. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.336.6',
  date: '2026-12-03',
  headline: 'ลบรายการที่ปักหมุดด้วยคีย์บอร์ดได้',
  changes: [
    { kind: 'fix', scope: 'system', title: 'ลบหมุดด้วย Enter หรือ Space', desc: 'เมื่อโฟกัสอยู่ที่ปุ่มลบ กด Enter หรือ Space เพื่อลบหมุดได้ ถ้าเปิดกระดานไว้สองแท็บ รายการที่ลบจะหายจากทั้งสองแท็บ' },
  ],
};
