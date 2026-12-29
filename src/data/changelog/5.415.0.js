// Release 5.415.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.415.0',
  date: '2026-12-29',
  headline: 'ภาพในโจทย์คมขึ้น อ่านคำถามก่อนแล้วค่อยดูภาพ',
  changes: [
    { kind: 'content', scope: 'multi', title: 'ภาพวาดในโจทย์ 11 ภาพคมแล้ว', desc: 'วาดใหม่ด้วยเส้น คำ และตัวเลขเดิม เช่น วัฏจักรไนโตรเจนในบ่อปลา การสลาย heme ช่วงอุณหภูมิของแบคทีเรียในน้ำนม และฟันม้า' },
    { kind: 'feature', scope: 'system', title: 'คำถามอยู่เหนือภาพ', desc: 'ข้อที่มีภาพขึ้นคำถามก่อน จะได้รู้ว่าต้องมองหาอะไร บน iPad แนวนอนเห็นคำถาม ภาพ และตัวเลือกในจอเดียว' },
    { kind: 'feature', scope: 'system', title: 'เทียบภาพที่คล้ายกันได้จากภาพที่เปิดอยู่', desc: 'ในคลังภาพ ใต้ภาพขยายมีภาพที่มักสับสนกันอีกถึงหกภาพ แตะแล้วสลับไปดูได้ทันที' },
    { kind: 'fix', scope: 'system', title: 'ซูมภาพแล้วไม่แตกเป็นเม็ด', desc: 'แต่ละภาพซูมได้ใกล้สุดเท่าที่ไฟล์ของมันยังมีรายละเอียดให้ดู' },
  ],
};
