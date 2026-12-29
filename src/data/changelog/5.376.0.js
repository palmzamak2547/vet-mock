// Release 5.376.0. Fill in what a student notices (AGENTS.md Rule 2); kinds and scopes are listed in
// src/data/changelog.js. One file per release, so releases in flight never edit the same lines.
export default {
  version: '5.376.0',
  date: '2026-12-26',
  headline: 'ภาพเชื้อและปรสิต 140 ภาพ พร้อมเกมทายชื่อ',
  changes: [
    { kind: 'feature', scope: 'system', title: 'คลังภาพแล็บมีชั้นเชื้อและปรสิต', desc: 'ผลทดสอบทางชีวเคมี จานเพาะเชื้อ แบคทีเรีย เชื้อรา ไวรัส และปรสิต จากสไลด์ที่ใช้เรียนจริง ทุกภาพมีชื่อและจุดสังเกต' },
    { kind: 'feature', scope: 'system', title: 'ภาพใต้สรุป Microbiology และ Parasitology บอกชื่อ', desc: 'กดชื่อเพื่อดูภาพอื่นของเชื้อเดียวกัน แล้วกลับมาอ่านในสรุปต่อได้' },
    { kind: 'fix', scope: 'system', title: 'สรุป Microbiology และ Parasitology เหลือเฉพาะภาพที่ใช้เรียน', desc: 'เอาภาพตกแต่งสไลด์ 56 ภาพออก' },
  ],
};
