// Release 5.401.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.401.0',
  date: '2026-12-28',
  headline: 'คลังเอกสารกรองได้ในแถวเดียว และการ์ดข้อสอบพร้อมโพสต์ตั้งแต่เปิดหน้า',
  changes: [
    { kind: 'feature', scope: 'system', title: 'คลังเอกสารกรองจากสามช่องในแถวเดียว', desc: 'เลือกเทอม ปีการศึกษา และชนิดเอกสารได้ตั้งแต่จอแรก รายวิชาขึ้นมาสูงกว่าเดิมบนมือถือ' },
    { kind: 'feature', scope: 'system', title: 'สตูดิโอการ์ดเปิดมาเห็นการ์ดเลย', desc: 'เปลี่ยนวิชา ธีม หรือลายพื้นแล้วการ์ดเปลี่ยนตามทันที' },
    { kind: 'fix', scope: 'system', title: 'หน้าต่างที่เปิดซ้อนบนหน้าอ่านชัดขึ้น', desc: 'พื้นหน้าต่างไม่หม่นตามฉากมืดข้างหลังแล้ว' },
    { kind: 'fix', scope: 'system', title: 'หน้าแรกบน iPad ไม่มีช่องว่างยาวใต้การ์ดวิชา', desc: 'เปิดเป้าหมายวันนี้แล้วการ์ดวิชายังสูงเท่าเดิม' },
    { kind: 'fix', scope: 'system', title: 'รหัสวิชาที่ยังไม่ยืนยันไม่ขึ้นในคลังแล้ว', desc: 'วิชาที่ยังไม่มีรหัสจริงแสดงแค่ชื่อกับเทอม' },
    { kind: 'fix', scope: 'system', title: 'แตะผลค้นหาแล้วเปิดทุกครั้ง', desc: 'รายการไม่ขยับหนีนิ้วระหว่างที่กำลังแตะ' },
  ],
};
