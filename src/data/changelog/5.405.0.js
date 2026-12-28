// Release 5.405.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.405.0',
  date: '2026-12-28',
  headline: 'โจทย์ Vet Pharm 2 อ่านเป็นอังกฤษได้ทุกข้อ',
  changes: [
    { kind: 'content', scope: 'multi', title: 'โจทย์ Vet Pharm 2 เป็นภาษาอังกฤษครบทุกข้อ', desc: 'กดไทย/EN แล้วเปลี่ยนทั้งโจทย์ ตัวเลือก และเฉลย' },
    { kind: 'fix', scope: 'system', title: 'แผงธีมและสีเปิดเต็มแผงในจอ', desc: 'กดจากหน้าโปรไฟล์แล้วไม่จมใต้ขอบจอ และข้อความยาวตัดบรรทัดในแผง' },
    { kind: 'fix', scope: 'system', title: 'ข้อความใน Atlas ไม่ทับปุ่มเครื่องมือ', desc: 'ขึ้นด้านล่างของภาพแล้วหายไปเอง' },
    { kind: 'fix', scope: 'system', title: 'ลายบนการ์ดนิสิตไม่ทับตัวเลข', desc: 'ลายย้ายไปด้านขวา ทั้งบนการ์ดและในรูปที่แชร์' },
  ],
};
