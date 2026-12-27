// Release 5.391.0. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.391.0',
  date: '2026-12-28',
  headline: 'เหตุผลของแต่ละตัวเลือก อ่านเป็นตาราง',
  changes: [
    { kind: 'feature', scope: 'system', title: 'เฉลยแยกเหตุผลเป็นแถว ชื่อตัวเลือกอยู่ซ้าย เหตุผลอยู่ขวา', desc: 'ตัวเลือกที่คุณตอบผิดมีคำว่า "คุณเลือก" กำกับ ใช้กับคำอธิบายราว 2,200 ข้อ ทั้งใน VetMock และ VCA' },
    { kind: 'fix', scope: 'system', title: 'หน้าเปิด PDF และหน้าเชื่อมแอปใช้คำน้อยลง' },
  ],
};
