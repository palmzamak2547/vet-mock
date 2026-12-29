// Release 5.406.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.406.0',
  date: '2026-12-28',
  headline: 'ภาพให้วาดทับชุดใหม่ จากสแกนและอวัยวะจริง',
  changes: [
    { kind: 'feature', scope: 'multi', title: 'ภาพให้วาดทับ 28 ภาพ เปลี่ยนใหม่ทั้งชุด', desc: 'โครงกระดูก กะโหลก กล้ามเนื้อ อวัยวะจริง กระดาษ ECG และผังฟันสุนัขกับแมว' },
    { kind: 'feature', scope: 'system', title: 'กระดานวาดซูมด้วยสองนิ้วได้', desc: 'เส้นที่วาดบนภาพยังอยู่เมื่อปิดแล้วเปิดใหม่ จนกว่าจะปิดหรือโหลดหน้าเว็บใหม่' },
    { kind: 'content', scope: 'com5', title: 'โจทย์ Com 5 เป็นภาษาอังกฤษครบทุกข้อ', desc: 'แก้คำอธิบายเรื่อง titer หนึ่งข้อที่เขียนสลับกันด้วย' },
    { kind: 'feature', scope: 'system', title: 'เกมลูกไก่เต็มความกว้างจอ', desc: 'แตะใต้ภาพก็กระโดดได้ และหน้าจับเวลาโฟกัสเริ่มได้จากจอแรก' },
    { kind: 'fix', scope: 'system', title: 'การ์ดอาจารย์เป็นภาษาอังกฤษเมื่อเลือก EN', desc: 'ตำแหน่งวิชาการ ภาควิชา และคณะเปลี่ยนตามภาษาแล้ว' },
  ],
};
