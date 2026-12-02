// Release 5.336.2. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.336.2',
  date: '2026-12-03',
  headline: 'คำตอบยังอยู่บนหน้าจอเมื่อบันทึกลงเครื่องไม่ได้',
  changes: [
    { kind: 'fix', scope: 'system', title: 'อยู่ในชุดฝึกเมื่อบันทึกไม่สำเร็จ', desc: 'หากกดเก็บไว้แล้วออกแต่บันทึกลงเครื่องไม่ได้ หน้าโจทย์และคำตอบล่าสุดจะยังอยู่ให้ลองบันทึกอีกครั้ง' },
    { kind: 'fix', scope: 'system', title: 'โปรแกรมอ่านหน้าจอแจ้งเมื่อค้นเอกสารไม่พบ', desc: 'คลังเอกสารแจ้งผลการค้นหาที่ว่าง โดยยังให้พิมพ์ต่อในช่องค้นหาเดิมได้' },
    { kind: 'fix', scope: 'system', title: 'เปิดหน้าแรกซ้ำได้เมื่อเน็ตหลุด', desc: 'หลังจากเปิดหน้าแรกจนโหลดเสร็จ เครื่องที่เคยเปิดได้เพียงหน้าว่างเมื่อกลับมาแบบออฟไลน์จะอ่านหน้าแรกจากข้อมูลที่เก็บไว้ได้' },
  ],
};
