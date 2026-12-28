// Release 5.400.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.400.0',
  date: '2026-12-28',
  headline: 'หน้าทำข้อสอบสะอาดขึ้น และสัญลักษณ์คมชัดเหมือนกันทุกเครื่อง',
  changes: [
    { kind: 'feature', scope: 'system', title: 'ตอบผิดแล้วเห็นเหตุผลเร็วขึ้น', desc: 'เฉลยแสดงที่ตัวเลือกสีเขียวครั้งเดียว ไม่เขียนซ้ำด้านล่าง ข้อจับคู่บอกว่าทำไปกี่ข้อเป็นจุด' },
    { kind: 'fix', scope: 'system', title: 'สัญลักษณ์อย่าง CO₂, ≥, μ, ✓ และ ↔ หน้าตาเดียวกันทุกเครื่อง', desc: 'เดิมใช้ฟอนต์ของแต่ละเครื่อง จึงหนาบางไม่เท่ากันหรือเพี้ยน พิมพ์ CO2 ในช่องค้นหาก็เจอ CO₂ ด้วย' },
  ],
};
