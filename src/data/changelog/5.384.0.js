// Release 5.384.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.384.0',
  date: '2026-12-27',
  headline: 'หน้าแรก คลังเอกสาร และ VetWiki พอดีจอ iPad',
  changes: [
    { kind: 'feature', scope: 'system', title: 'หน้าแรกบน iPad แนวนอนและคอมใช้พื้นที่เต็มจอ', desc: 'การ์ดวิชาเรียงต่อใต้แผงของวันนี้ ไม่เหลือที่ว่างทางขวา' },
    { kind: 'feature', scope: 'system', title: 'คลังเอกสารและรายการ VetWiki เริ่มจากรายชื่อวิชา', desc: 'กดวิชาแล้วเอกสารหรือหัวข้อเปิดตรงนั้นเลย ทุกวิชามีภาพให้มองหาได้เร็วขึ้น' },
    { kind: 'fix', scope: 'system', title: 'หน้าความคืบหน้าบน iPad เห็นครบ 12 เดือนในตารางเดียว', desc: 'กราฟความแม่นยำของวิชาเดียวไม่ขยายจนเส้นหนาแล้ว' },
    { kind: 'fix', scope: 'system', title: 'หัวข้อในหน้าแรกภาษาอังกฤษไม่ทับกันบน iPad แล้ว' },
  ],
};
