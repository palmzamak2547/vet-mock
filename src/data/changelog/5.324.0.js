// Release 5.324.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.324.0',
  date: '2026-11-29',
  headline: 'หน้าแรก: กดเมนูแล้วหน้าหยุดตรงหัวข้อทุกครั้ง',
  changes: [
    { kind: 'fix', scope: 'system', title: 'กดเมนูบนหน้าแรกแล้วหยุดตรงหัวข้อ', desc: 'ถ้ามีส่วนของหน้าโหลดเสร็จช้าระหว่างที่หน้าเลื่อนไปยังหัวข้อที่กด หัวข้อเคยหยุดเลยหรือไม่ถึงที่ ตอนนี้หน้าจัดหัวข้อกลับมาอยู่ใต้แถบเมนูเอง จนกว่าจะเลื่อนหน้าเอง' },
  ],
};
