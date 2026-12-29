// Release 5.411.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.411.0',
  date: '2026-12-29',
  headline: 'ทบทวนและความคืบหน้าบน iPad ใช้จอเต็มกว่าเดิม',
  changes: [
    { kind: 'feature', scope: 'system', title: 'รอบวันนี้กับอีก 7 วันข้างหน้าอยู่ข้างกัน', desc: 'หน้าทบทวนบน iPad และคอม ดูจบในแถวเดียว' },
    { kind: 'fix', scope: 'system', title: 'ความคืบหน้าไม่มีการ์ดโล่งแล้ว', desc: 'เดิมบน iPad ถ้าไม่ได้ฝึกเกิน 7 วัน การ์ดสรุปจะยืดยาวและว่าง' },
    { kind: 'fix', scope: 'system', title: 'จำจำนวนข้อที่ตั้งเองได้ทุกครั้ง', desc: 'เดิมถ้าปรับก่อนคลังข้อสอบโหลดเสร็จ หัวข้อถัดไปจะกลับไปใช้ค่าเดิม' },
    { kind: 'fix', scope: 'system', title: 'กราฟสัปดาห์ในหน้าแรกอ่านง่ายขึ้น', desc: 'บอกตัวเลขแค่วันนี้กับวันที่ทำมากที่สุด' },
    { kind: 'fix', scope: 'system', title: 'ปุ่มนำเข้าข้อสอบส่วนตัวอยู่แถวเดียวกับปุ่มเพิ่ม', desc: 'บนมือถือตอนยังไม่มีข้อสอบ' },
  ],
};
