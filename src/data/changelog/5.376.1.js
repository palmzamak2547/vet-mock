// Release 5.376.1. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.376.1',
  date: '2026-12-26',
  headline: 'แถบบนของ VCA และ Research ไม่ทับไม่ตกขอบ',
  changes: [
    { kind: 'fix', scope: 'system', title: 'ปุ่มบัญชีของ Research ไม่ตกขอบจอแล้ว', desc: 'บนมือถือที่กว้าง 480 ถึง 496 จุด ปุ่มนี้เคยถูกดันออกไปครึ่งหนึ่ง' },
    { kind: 'fix', scope: 'system', title: 'เมนูบนของ VCA บน iPad แนวตั้งไม่ทับกัน', desc: 'เมื่อมีชุดที่ทำค้างไว้ คำว่าความคืบหน้าเคยไปทับปุ่มเมนู' },
    { kind: 'fix', scope: 'system', title: 'ลิงก์ในหน้าเกี่ยวกับของ VCA กดไม่พลาด', desc: 'สองลิงก์ที่เคยซ้อนกันคนละบรรทัดบน iPad แยกเป็นคนละย่อหน้า' },
  ],
};
