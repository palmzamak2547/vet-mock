// Release 5.336.1. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.336.1',
  date: '2026-12-03',
  headline: 'ฝึกต่อได้ด้วยเวลาเดิมและเห็นคำเตือนเมื่อเติมไม่ครบ',
  changes: [
    { kind: 'fix', scope: 'system', title: 'เลือกข้อเดิมแล้วเวลาที่เหลือไม่เปลี่ยน', desc: 'ในชุดฝึกจับเวลารายข้อ แตะข้อที่กำลังทำในแผนผังแล้วเวลาจะนับต่อจากเดิม' },
    { kind: 'fix', scope: 'system', title: 'เตือนก่อนส่งเมื่อยังเติมคำตอบไม่ครบ', desc: 'ชุดฝึกแบบเฉลยทันทีจะเตือนก่อนส่งหากยังมีข้อที่เติมไม่ครบทุกช่อง' },
    { kind: 'fix', scope: 'system', title: 'การ์ดคริสต์มาสไม่บังปุ่มบนหน้าหลัก', desc: 'คำทักทายคริสต์มาสอยู่ในหน้าหลักบนมือถือและแท็บเล็ต จึงแตะปุ่มฝึกได้ตามปกติ' },
  ],
};
