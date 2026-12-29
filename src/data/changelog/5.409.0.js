// Release 5.409.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.409.0',
  date: '2026-12-29',
  headline: 'ซูมภาพด้วยนิ้วได้ใน VCA และ VetMock AI แล้ว',
  changes: [
    { kind: 'feature', scope: 'system', title: 'แตะภาพโจทย์ VCA เพื่อเปิดเต็มจอ', desc: 'ถ่างนิ้วเพื่อซูม ปัดลงหรือกด Back เพื่อปิด' },
    { kind: 'feature', scope: 'system', title: 'รูปในกระดาน VCA และรูปที่ส่งให้ VetMock AI ซูมได้เหมือนกัน', desc: 'ปัดข้างเพื่อดูรูปถัดไปในกระดาน' },
    { kind: 'fix', scope: 'system', title: 'ออกจากหน้าที่ยังโหลดไม่เสร็จได้แล้ว', desc: 'เดิมบน iPhone และ Firefox บางครั้งเด้งกลับมาหน้าเดิม' },
    { kind: 'fix', scope: 'system', title: 'ช่องเลือกใน VCA และ VetMock Research ตัวใหญ่ขึ้น', desc: 'แตะบน iPhone แล้วหน้าไม่ขยายเอง' },
  ],
};
