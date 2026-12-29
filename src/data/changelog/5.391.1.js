// Release 5.391.1. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.391.1',
  date: '2026-12-28',
  headline: 'ชื่ออาจารย์เป็นภาษาไทยทุกวิชา',
  changes: [
    { kind: 'fix', scope: 'system', title: 'อาจารย์หนึ่งท่านมีชื่อเดียวทุกหน้า', desc: 'การ์ดหัวข้อ รายการอ่าน โน้ต และ VetWiki ขึ้นชื่อไทย การ์ดบนจอแคบไม่ใส่ตำแหน่ง ถ้าเปิดโหมด EN จะเป็นชื่ออังกฤษ' },
    { kind: 'fix', scope: 'system', title: 'ชื่ออาจารย์บนการ์ดหัวข้อขึ้นเต็มชื่อ ไม่ถูกตัดท้ายด้วยจุดบนมือถือ' },
    { kind: 'fix', scope: 'system', title: 'ปุ่มพิมพ์ในโหมด EN ขึ้นว่า Print ไม่ใช่ Type' },
  ],
};
