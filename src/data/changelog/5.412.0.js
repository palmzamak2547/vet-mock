// Release 5.412.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.412.0',
  date: '2026-12-29',
  headline: 'แตะแล้วสีไม่ค้าง และหน้าฝึกข้อสอบเห็นรายวิชาเร็วขึ้น',
  changes: [
    { kind: 'fix', scope: 'system', title: 'ปุ่มและการ์ดไม่ค้างสีหลังแตะ', desc: 'เดิมบนมือถือ สิ่งที่แตะล่าสุดจะค้างสีไว้จนกว่าจะแตะที่อื่น ตอนนี้หรี่ลงเฉพาะตอนนิ้วกดอยู่ ทั้งสี่เว็บ' },
    { kind: 'feature', scope: 'system', title: 'หน้าฝึกข้อสอบเห็นรายวิชาเร็วขึ้น', desc: 'รวมทุกวิชากับแนวข้อสอบเก่า VCA ย้ายมาเป็นแถวเดียวด้านบน' },
    { kind: 'feature', scope: 'system', title: 'ชุดที่จัดให้ดูเป็นภาพ', desc: 'จำนวนข้อ เวลา และการเฉลยมีไอคอนของตัวเอง ไม่ต้องอ่านทั้งประโยค' },
    { kind: 'feature', scope: 'system', title: 'ช่องค้นหามีรูปประจำวิชา', desc: 'มองหาวิชาจากรูปได้เลย และในภาษาอังกฤษไม่ขึ้นชื่อวิชาซ้ำสองบรรทัด' },
    { kind: 'fix', scope: 'system', title: 'ผลทีละข้อเรียงแถวละห้า', desc: 'หน้าผลคะแนนอ่านเหมือนกระดาษคำตอบ ไม่มีข้อที่เหลือเศษอยู่แถวล่าง' },
  ],
};
