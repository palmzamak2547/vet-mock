// Release 5.375.4. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.375.4',
  date: '2026-12-26',
  headline: 'แถบเมนูล่างอ่านชัดทุกหน้า',
  changes: [
    { kind: 'fix', scope: 'system', title: 'แถบเมนูล่างอ่านชัดทุกหน้า', desc: 'ข้อความและภาพที่เลื่อนอยู่ข้างหลังไม่ทะลุขึ้นมาซ้อนชื่อเมนูแล้ว ทั้งใน VetMock และ VCA' },
    { kind: 'fix', scope: 'system', title: 'หน้าแรกของ VetMock AI อ่านง่ายขึ้น', desc: 'ภาพสัตว์ที่ลอยอยู่ข้างหลังจางลง ตัวอย่างคำถามจึงอ่านชัดทุกบรรทัด' },
    { kind: 'fix', scope: 'system', title: 'หัวข้อของสี่หน้าใหญ่เท่าหน้าอื่นแล้ว', desc: 'กระดานทบทวน แฟลชการ์ดปิดภาพ หน้าเปิด PDF และเกมลูกไก่' },
    { kind: 'content', scope: 'multi', title: 'คำไทยที่ขาดในโจทย์ VCA 5 ข้อ', desc: 'คำอย่าง เชื้อ กลิ้ง และ เบี้ยว ที่เคยตกวรรณยุกต์และแยกเป็นสองท่อน กลับมาอ่านได้ตามปกติ' },
  ],
};
