// Release 5.336.7. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.336.7',
  date: '2026-12-03',
  headline: 'กลับมาเลือกบัญชีจุฬาได้หลังปิดตัวเลือกบัญชีเดิม',
  changes: [
    { kind: 'fix', scope: 'system', title: 'กลับมาใช้บัญชีจุฬา', desc: 'หลังเลือก Google บัญชีเดิมแล้วปิดหัวข้อนั้น ปุ่มเข้าสู่ระบบด้วยอีเมลจุฬาจะแสดงอีกครั้ง' },
    { kind: 'fix', scope: 'system', title: 'นำลิงก์ไปเปิดในเบราว์เซอร์', desc: 'ถ้าแอปที่ใช้เปิดหน้าเข้าสู่ระบบคัดลอกลิงก์ให้ไม่ได้ ให้เลือกและคัดลอกที่อยู่ที่แสดงเพื่อนำไปเปิดในเบราว์เซอร์ของเครื่อง' },
  ],
};
