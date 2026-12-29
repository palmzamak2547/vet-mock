export default {
  version: '5.390.7',
  date: '2026-12-27',
  headline: 'VetMock AI: แชตที่ยังตอบไม่จบไม่หายแล้ว และลบผิดก็เอาคืนได้',
  changes: [
    { kind: 'fix', scope: 'system', title: 'VetMock AI: คำถามไม่หายเมื่อเปิดแชทใหม่หรือรีเฟรชระหว่างรอคำตอบ', desc: 'รีเฟรชแล้วอยู่ที่แชตเดิม และกดถามอีกครั้งได้' },
    { kind: 'fix', scope: 'system', title: 'VetMock AI: กดตอบใหม่แล้วรูปที่แนบไปด้วย' },
    { kind: 'fix', scope: 'system', title: 'VetMock AI: ลบแชตผิดกดเอาคืนได้ และถามก่อนลบทั้งหมด', desc: 'ปุ่มย้อนกลับของมือถือปิดหน้าประวัติก่อน ไม่ออกจากเว็บ' },
  ],
};
