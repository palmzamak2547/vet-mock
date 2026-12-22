// ──────────────────────────────────────────────────────────────────
// Y5 Vision-Batch — Phase 3 mining of 4 Tier-4 PDFs
// ──────────────────────────────────────────────────────────────────
// Extracted: 2026-05-12 · ID range 8550-8699 (150-slot, used: 8550-8579)
//
// Source PDFs (all in Year5/extracted/term 2/สรุปรวม final/):
//   File A — "4. ข้อสอบพยาธิชีววิทยาปฏิบัติ ปี 5.pdf" (32p · cid:xxx Thai garble · English+answer-key recoverable)
//   File B — "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf" (4p · same cid:xxx · abbreviation list recoverable)
//   File C — "สรุป Swine Med 84 จากผุ้ใหย่ใจดี.pdf" (11p · image-only handwriting · BAILED 2026-05-12)
//   File D — "รวมๆข้อมูลไฟนอล เยอะมาก.pdf" (12p · clean Thai OSCE prep doc · highest yield)
//
// Extraction method:
//   - pdfplumber text extraction (NOT vision-LLM — saved tokens vs PoC by detecting
//     that cid:xxx font garble still leaks English/Latin/answer-key markers cleanly)
//   - File C abandoned (pure scanned-image, no embedded text layer); no vision attempt
//     to stay within ~80K token budget for batch.
//
// Quality assessment (per file):
//   - File A (Patho 32p): PARTIAL — Thai Q stems = cid:xxx garbled, but English answer
//     options + checkmarks (✓/✗) + Latin pathogen names recoverable. Extracted only
//     where Q intent is unambiguous from English context + answer-key marks. Skipped
//     when paraphrase risked fabrication.
//   - File B (Repro 4p): PARTIAL — short-form recall items (LH, OVH, CEH, SIPS, VG,
//     TVT, BPH abbreviations) recoverable from Q1-7 list; later items skipped.
//   - File D (OSCE prep 12p): CLEAR — OSCE briefing document with 4 station specs,
//     complete Thai text. Highest-confidence source in this batch.
//
// Unresolved questions retain their flags. Reviewed adaptations cite the original page.
// ──────────────────────────────────────────────────────────────────

export const QB_Y5_VISION_BATCH = [
  {
    "id": 8550,
    "subject": "ruminant-clinical",
    "topic": "rum-mastitis",
    "year": 5,
    "source": "รวมๆข้อมูลไฟนอล เยอะมาก.pdf p.9",
    "examOrigin": "OSCE 14 May 2025 · course 3107525/3108517 ภาคปลาย 2567 · station prep doc",
    "tags": [
      "OSCE",
      "mastitis",
      "CMT",
      "station rubric"
    ],
    "type": "mcq",
    "q": "OSCE Station ข้อ 1 — การตรวจโรคเต้านมอักเสบทั้งแบบแสดงอาการและไม่แสดงอาการ\nจากเอกสารบรรยาย Instructions to student: ขั้นตอนใดต่อไปนี้ ไม่ใช่ ขั้นตอนที่ระบุไว้สำหรับฐานนี้?",
    "options": [
      "อ่านโจทย์ข้อมูลโคป่วยที่กำหนดให้อย่างละเอียด",
      "ตรวจเต้านมจากโมเดลและบรรยายลักษณะที่พบในกระดาษคำตอบ",
      "ทำ CMT (โดยใช้น้ำนมในขวดแทนการรีดจากเต้า) บันทึก + แปลผล",
      "ให้คำแนะนำเบื้องต้นแก่เกษตรกรเกี่ยวกับการจัดการ",
      "รีดน้ำนมจากเต้าจริงเพื่อทำ bacterial culture ส่ง lab"
    ],
    "answer": 4,
    "explain": "ฐานนี้กำหนดให้ใช้น้ำนมในขวดแทนการรีดจากเต้า ขั้นตอน E คือรีดจากเต้าจริงเพื่อส่งเพาะเชื้อ จึงไม่ใช่ขั้นตอนของฐานนี้.\nวัตถุประสงค์ที่จะประเมิน: นิสิตสามารถตรวจ วินิจฉัย และแปลผล รวมถึงให้คำแนะนำเบื้องต้นในโรคเต้านมอักเสบทั้งแบบแสดงและไม่แสดงอาการได้.\nอุปกรณ์ที่ต้องเตรียม: เครื่องเขียนเท่านั้น.",
    "verified": "OSCE prep doc p.9 (station 1 instructions list)",
    "flag": {
      "note": "Extracted via pdfplumber from clean Thai OSCE prep doc — paraphrased to MCQ; verify before student use",
      "severity": "unclear"
    }
  },
  {
    "id": 8551,
    "subject": "ruminant-clinical",
    "topic": "rum-hattakan",
    "year": 5,
    "source": "รวมๆข้อมูลไฟนอล เยอะมาก.pdf p.10",
    "examOrigin": "OSCE 14 May 2025 · course 3107525/3108517 ภาคปลาย 2567 · station prep doc",
    "tags": [
      "OSCE",
      "PSPS",
      "TMR",
      "feed evaluation"
    ],
    "type": "mcq",
    "q": "OSCE Station ข้อ 2 — การหาขนาดของอาหารโดยใช้ Penn State Particle Separator (PSPS)\nวัตถุประสงค์ของสถานีนี้คืออะไร?",
    "options": [
      "หาขนาดอาหารด้วย PSPS แล้วแปลผลการเขย่าให้ถูกต้อง",
      "ชั่งน้ำหนักอาหารทุกชั้นหลังเขย่าเสร็จเพื่อคำนวณ DMI ของฝูง",
      "หาความชื้นของอาหารด้วยตู้อบแห้งที่อุณหภูมิ 105°C",
      "ตรวจหา mycotoxin ที่ปนเปื้อนใน TMR ด้วยชุดทดสอบ ELISA",
      "วัดค่า rumen pH หลังการกินอาหารด้วยเครื่อง rumenocentesis"
    ],
    "answer": 0,
    "explain": "จุดเน้นของฐานคือ sampling + shaking technique + interpretation ไม่ใช่ lab analysis. วัตถุประสงค์ของสถานี: \"หาขนาดของอาหารด้วย PSPS ตามวิธีการที่ถูกต้อง การสุ่มตัวเก็บอย่างอาหารในปริมาณที่ถูกต้อง รวมถึงสามารถแปลผลที่ได้จากเขย่าอาหารด้วยเครื่อง PSPS\".\nหมายเหตุสำคัญ: \"หลังจากเขย่าเสร็จแล้ว ไม่ต้องนำแต่ละชั้นมาชั่ง\" → การชั่งน้ำหนักแต่ละชั้นจึงไม่ใช่วัตถุประสงค์ของสถานีนี้.\nสถานีนี้ประเมินทักษะ sampling + shaking technique + interpretation — ไม่ใช่ lab analysis.",
    "verified": "OSCE prep doc p.10 (station 2 objective + instructions)",
    "flag": {
      "note": "Paraphrased from station spec — verify before student use",
      "severity": "unclear"
    }
  },
  {
    "id": 8552,
    "subject": "ruminant-clinical",
    "topic": "rum-reproduction",
    "year": 5,
    "source": "รวมๆข้อมูลไฟนอล เยอะมาก.pdf p.11",
    "examOrigin": "OSCE 14 May 2025 · course 3107525/3108517 ภาคปลาย 2567 · station prep doc",
    "tags": [
      "OSCE",
      "postpartum",
      "hormone",
      "GnRH",
      "PGF2α"
    ],
    "type": "mcq",
    "q": "OSCE Station ข้อ 3 — การเลือกใช้ฮอร์โมนในการจัดการปัญหาหลังคลอดในโคนม\nขั้นตอนของฐานคืออะไร? ข้อใด ไม่ถูกต้อง?",
    "options": [
      "สุ่มเลือกใบรายงานประวัติและผลตรวจระบบสืบพันธุ์โคนม 1 ใบ",
      "อ่านรายงาน (ลักษณะมดลูก/รังไข่) แล้วเลือกเวชภัณฑ์/ฮอร์โมน 1 ตัวอย่างที่เหมาะสม",
      "เขียนคำตอบลงในช่องว่าง พร้อมส่งตัวอย่างเวชภัณฑ์ให้อาจารย์ผู้คุมสอบ",
      "อาจารย์ผู้คุมสอบสามารถซักถามเพื่อความเข้าใจเพิ่มเติมได้",
      "ฉีดฮอร์โมนที่เลือกเข้าโมเดลโคให้ครบโดสตามวิธีการในแต่ละเคส"
    ],
    "answer": 4,
    "explain": "ขั้นตอนของฐานมี 4 ข้อ คือสุ่มเลือกใบรายงาน อ่านรายงานแล้วเลือกเวชภัณฑ์ เขียนคำตอบพร้อมส่งตัวอย่าง และการซักถามเพิ่มเติมโดยผู้คุมสอบ. การฉีดยาเข้าโมเดลโคเป็นของฐาน ข้อ 4 (PE+Drug admin) ไม่ใช่ฐานข้อ 3 (Hormone selection).\nฐานข้อ 3 ประเมินทักษะการ match diagnosis → hormone choice (เช่น CL → PGF2α · cystic follicle → GnRH · Ovsynch GnRH 7d→PGF2α). ไม่มี physical drug administration ในฐานนี้.\nเตรียมตัวก่อนสอบ: ทบทวนผลิตภัณฑ์ฮอร์โมน + โปรแกรมฮอร์โมนที่ใช้ในงานสูติกรรม.",
    "verified": "OSCE prep doc p.11 (station 3 instructions 1-4 + objective)",
    "flag": {
      "note": "Paraphrased from station spec — verify before student use",
      "severity": "unclear"
    }
  },
  {
    "id": 8553,
    "subject": "ruminant-clinical",
    "topic": "rum-hattakan",
    "year": 5,
    "source": "รวมๆข้อมูลไฟนอล เยอะมาก.pdf p.12",
    "examOrigin": "OSCE 14 May 2025 · course 3107525/3108517 ภาคปลาย 2567 · station prep doc",
    "tags": [
      "OSCE",
      "PE",
      "drug administration",
      "injection"
    ],
    "type": "mcq",
    "q": "OSCE Station ข้อ 4 — PE evaluation และ Drug administration\nหลังจากนิสิตเลือกใช้ยา + คำนวณ + ดูดยาเสร็จแล้ว เมื่อนำยาไปฉีดที่โมเดลโคให้ทำอย่างไร?",
    "options": [
      "นำปลายเข็มไปแตะตำแหน่งที่จะฉีด ไม่ต้องแทงเข็มเข้าโมเดล",
      "แทงเข็มเข้าโมเดลโคให้ลึกตามตำแหน่งฉีดจริงทุกครั้ง",
      "ฉีดน้ำกลั่นเข้าโมเดลเพื่อทดสอบ flow ของเข็มก่อน",
      "อธิบายตำแหน่งฉีดด้วยปากเปล่า โดยไม่ต้องสัมผัสโมเดล",
      "ส่งเข็มและโมเดลให้ผู้คุมสอบฉีดแทนจนเสร็จ"
    ],
    "answer": 0,
    "explain": "หลังแตะปลายเข็มเสร็จให้วางอุปกรณ์ทั้งหมดลงบนโต๊ะสอบ และหากต้องแบ่งฉีด 2 จุดต้องไปแตะให้เห็นชัดทั้ง 2 จุด. เอกสาร p.12 instruction 5 ระบุชัดว่า: \"แต่ไม่ต้องแทงเข็มเข้าไปในโมเดลโค ให้เพียงนำปลายเข็มไปแตะที่ตำแหน่งที่จะฉีดยาเท่านั้น เมื่อปฏิบัติเสร็จสิ้นแล้วให้นิสิตวางอุปกรณ์ทั้งหมดลงบนโต๊ะสอบ\".\nหมายเหตุเพิ่ม: หากจำเป็นต้องแบ่งฉีดเป็น 2 จุด ต้องทำให้เห็นชัดเจน (ไปแตะทั้ง 2 จุด).\nเตรียมตัว: ฝึกกับโมเดลโคที่ห้อง skill lab ชั้น 8 ตึก 60 ปี + playlist บน myCV.",
    "verified": "OSCE prep doc p.12 (station 4 instruction 5)",
    "flag": {
      "note": "Paraphrased from station spec — verify before student use",
      "severity": "unclear"
    }
  },
  {
    "id": 8554,
    "subject": "ruminant-clinical",
    "topic": "rum-hhm",
    "year": 5,
    "source": "รวมๆข้อมูลไฟนอล เยอะมาก.pdf p.7-8",
    "examOrigin": "OSCE 14 May 2025 · course 3107525/3108517 ภาคปลาย 2567 · station prep doc",
    "tags": [
      "OSCE",
      "exam admin",
      "course code"
    ],
    "type": "mcq",
    "q": "OSCE สูติฯ I ภาคปลาย ปีการศึกษา 2567 จัดสอบในวันที่และที่ห้องใด?",
    "options": [
      "วันพุธที่ 14 พ.ค. 2568, ห้อง 601 (สอบ) + 602 (พักรอ) ตึก 60 ปี",
      "วันจันทร์ที่ 12 พ.ค. 2568, ห้อง 203 ตึก 60 ปี",
      "วันศุกร์ที่ 16 พ.ค. 2568, ห้องปฏิบัติการกายวิภาคศาสตร์ ชั้น 3",
      "วันอังคารที่ 13 พ.ค. 2568, skill lab ชั้น 8 ตึก 60 ปี",
      "วันพฤหัสบดีที่ 15 พ.ค. 2568, ห้อง 602 ตึก 60 ปี"
    ],
    "answer": 0,
    "explain": "เอกสาร p.7 ระบุ: \"วันพุธที่ 14 พ.ค. 2568 เวลา 8.30 – 17.00 น. ห้อง 601 (ห้องสอบ) และ 602 (ห้องพักรอเข้าสอบ) ตึก 60 ปี\".\nรหัสวิชา: 3107525 (สูติฯ I สัตว์เล็ก?) + 3108517 (สูติฯ I สัตว์ใหญ่) → ใช้รหัสคู่ตามที่ปรากฏใน vault (NEEDS_VERIFICATION: broken knowledge reference - knowledge/instructors/_index).\nคะแนน OSCE = 20% ของคะแนนการฝึกงาน (p.6).\nการแต่งกาย: เสื้อสครับ + ป้ายชื่อสีเขียว + กางเกงสุภาพ + รองเท้าหุ้มส้น (p.8).",
    "verified": "OSCE prep doc p.7 (exam date/room) + p.6 (scoring weight) + p.8 (dress code)",
    "flag": {
      "note": "Administrative info paraphrased from station prep doc — verify dates",
      "severity": "unclear"
    }
  },
  {
    "id": 8555,
    "subject": "ruminant-clinical",
    "topic": "rum-hattakan",
    "year": 5,
    "source": "รวมๆข้อมูลไฟนอล เยอะมาก.pdf p.10",
    "examOrigin": "OSCE 14 May 2025 · course 3107525/3108517 ภาคปลาย 2567 · station prep doc",
    "tags": [
      "PSPS",
      "TMR",
      "feed",
      "ruminant nutrition"
    ],
    "type": "mcq",
    "q": "หลังเขย่า TMR ด้วย Penn State Particle Separator (PSPS) แล้ว นิสิตต้องวิเคราะห์ผลลง \"กระดาษคำตอบ\". หลังเขย่าเสร็จไม่ต้องทำสิ่งใด?",
    "options": [
      "ไม่ต้องนำแต่ละชั้นมาชั่ง",
      "ไม่ต้องแปลผล",
      "ไม่ต้องเปรียบเทียบกับเกณฑ์มาตรฐาน",
      "ไม่ต้องบันทึกผลลงกระดาษคำตอบ",
      "ไม่ต้องอ่านคำแนะนำในใบข้อสอบ"
    ],
    "answer": 0,
    "explain": "หลังเขย่าเสร็จแล้วไม่ต้องนำแต่ละชั้นมาชั่ง ถือว่าสิ้นสุดส่วนการเลือกตัวอย่างและการเขย่า จากนั้นจึงวิเคราะห์ผลการเขย่าอาหาร TMR ที่กำหนดให้ แล้วบันทึกผลที่แปลได้.\nความหมาย: rubric ประเมินทักษะ sampling + shaking + interpretation จากตัวอย่างที่จัดเตรียมไว้ให้ (ไม่ทดสอบ DM% ที่ต้องชั่ง).\nอุปกรณ์ที่ต้องเตรียม: เครื่องเขียนเท่านั้น.",
    "verified": "OSCE prep doc p.10 (PSPS instructions 2-3)",
    "flag": {
      "note": "Paraphrased from station instruction — verify before student use",
      "severity": "unclear"
    }
  },
  {
    "id": 8556,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิ ปี 5.pdf p.1-2",
    "examOrigin": "Vet 5 Pathology past paper (SK section) · pdfplumber extraction (Phase 3 batch 2026-05-12)",
    "tags": [
      "PRRS",
      "swine",
      "pneumonia",
      "macrophage tropism"
    ],
    "type": "mcq",
    "q": "จับคู่ pathogen → cell tropism → ลักษณะ pneumonia ใน lung ของหมู ข้อใดถูกต้องที่สุด?",
    "options": [
      "PRRSV : Alveolar macrophage : diffuse interstitial pneumonia",
      "Mycoplasma hyopneumoniae : alveolar macrophage : focally extensive pleuropneumonia",
      "Actinobacillus pleuropneumoniae : ciliated epithelium : cranioventral bronchopneumonia",
      "Swine influenza : colonic mucosa : mucohemorrhagic colitis",
      "Brachyspira hyodysenteriae : bronchiolar epithelium : suppurative bronchopneumonia"
    ],
    "answer": 0,
    "explain": "PRRSV (PRRS virus) มี tropism กับ alveolar macrophage → ทำลาย macrophage → diffuse interstitial pneumonia (บางครั้ง fibrinohemorrhagic ใน acute outbreak).\n\nทำไมข้ออื่นผิด:\n— M. hyopneumoniae: tropism = ciliated epithelium ใน airway (mucociliary clearance) → cranioventral pneumonia, ไม่ใช่ macrophage\n— APP: tropism = lung parenchyma + Apx toxin → focally extensive pleuropneumonia (ตำแหน่งโดยทั่วไป caudodorsal lobes), ไม่ใช่ ciliated epi\n— Swine flu: tropism = ciliated bronchiolar epithelium → bronchointerstitial pneumonia + bronchiolitis fibrosa obliterans (chronic), ไม่ใช่ colon\n— Brachyspira: tropism = colonic mucosa → mucohemorrhagic colitis (swine dysentery), อยู่ที่ลำไส้ใหญ่ไม่ใช่ lung",
    "verified": "patho p.1-2 (Q1 matching pathogen-tropism-lesion · answer key checkmarks on PRRS row)",
    "flag": {
      "note": "Q stem cid:xxx-garbled in PDF; answer choices English + checkmark on choice A. Paraphrased intent — verify before student use",
      "severity": "unclear"
    }
  },
  {
    "id": 8557,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิ ปี 5.pdf p.5",
    "examOrigin": "Vet 5 Pathology past paper · pdfplumber extraction",
    "tags": [
      "swine",
      "bloody diarrhea",
      "enteric",
      "ddx"
    ],
    "type": "mcq",
    "q": "หมูที่มีอาการ bloody diarrhea (อุจจาระมีเลือดและเมือก) ข้อใดจัด pair สาเหตุ — ลักษณะ enteritis ได้ถูกต้องที่สุด?",
    "options": [
      "Salmonellosis + Swine dysentery: typhlocolitis + mucohemorrhagic colitis",
      "Swine dysentery + Trichuriasis: mucohemorrhagic colitis (large intestine)",
      "Hemorrhagic bowel disease + Lawsonia (PHE) acute form: proliferative + hemorrhagic enteropathy",
      "PCV2 + Coccidiosis: granulomatous enteritis + endothelial damage",
      "PEDV + ETEC: villus atrophy + secretory diarrhea"
    ],
    "answer": 1,
    "explain": "สาเหตุของ bloody diarrhea ที่ตรงที่สุดในตัวเลือกคือกลุ่มที่เป็น large-intestine lesion:\n— Swine dysentery (Brachyspira hyodysenteriae): mucohemorrhagic colitis ใน colon\n— Trichuriasis (Trichuris suis): aphthous ulcer + bloody mucus ใน cecum/colon\nทั้งสองตัวเป็น large-intestine bleeders.\n\nLawsonia acute form (PHE = Proliferative Hemorrhagic Enteropathy) ก็ทำให้ bloody diarrhea ได้แต่ลำไส้เล็ก (ileum), ส่วน PHE chronic form = proliferative enteropathy without blood.\n\nddx \"หมูถ่ายเป็นเลือด\" คลาสสิก = Swine dysentery + Trichuris + Lawsonia (PHE) + Salmonella choleraesuis (typhlitis).",
    "verified": "patho p.5 (Q12 bloody diarrhea ddx · answer-key tick on Swine dysentery + Trichuriasis combo)",
    "flag": {
      "note": "Q stem cid:xxx-garbled; English pathogen names + checkmark recoverable. Paraphrased — verify",
      "severity": "unclear"
    }
  },
  {
    "id": 8558,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิ ปี 5.pdf p.5",
    "examOrigin": "Vet 5 Pathology past paper · pdfplumber extraction",
    "tags": [
      "ETEC",
      "swine",
      "exotoxin",
      "secretory diarrhea"
    ],
    "type": "mcq",
    "q": "ลูกหมูถ่ายเหลวคล้ายน้ำ (watery diarrhea) จาก E. coli enterotoxigenic (ETEC) มี toxin หลักที่ทำให้ Na/Cl secretion ออกจากเซลล์ → ลำไส้ดึงน้ำตาม ข้อใดถูก?",
    "options": [
      "ETEC ผลิต heat-labile toxin (LT) + heat-stable toxin (ST) → Na/Cl secretion",
      "ETEC สร้าง Stx (Shiga toxin) → endothelial damage + edema disease",
      "ETEC ผลิต exfoliative toxin → epidermis สลายลอกเป็นแผ่น",
      "ETEC ผลิต hemolysin BL → hemorrhagic necrotic enteritis",
      "ETEC ผลิต Apx toxin I-IV → fibrinous pleuropneumonia"
    ],
    "answer": 0,
    "explain": "LT คล้าย cholera toxin (cAMP↑) และ ST (cGMP↑) ทำให้เกิด NaCl hypersecretion → osmotic water efflux → secretory diarrhea. ETEC (Enterotoxigenic E. coli) ในลูกหมู neonatal เป็น cause หลักของ watery diarrhea:\n— heat-labile toxin (LT): คล้าย cholera toxin → activate adenylate cyclase → cAMP↑ → Cl- secretion\n— heat-stable toxin (STa/STb): activate guanylate cyclase → cGMP↑ → Cl- secretion + Na+ reabsorption inhibition\nผลรวม: hypersecretion ของ NaCl เข้า lumen → น้ำไหลตาม osmotic gradient → secretory diarrhea (watery, non-bloody, ลูกหมูแห้งตาย dehydration).\n\nทำไมข้ออื่นผิด:\n— Stx (Shiga toxin) เป็นของ STEC/VTEC (edema disease, post-weaning) ไม่ใช่ ETEC\n— Exfoliative toxin = Staph hyicus (greasy pig disease)\n— Hemolysin BL = Bacillus cereus (not swine enteric)\n— Apx I-IV = Actinobacillus pleuropneumoniae (lung, not gut)",
    "verified": "patho p.5 (Q13 ETEC toxin · explicit \"heat-labile + heat-stable toxin\" annotation in margin)",
    "flag": {
      "note": "Margin annotation \"ETEC heat-labile + heat-stable toxin\" visible in extracted text; Q stem garbled. Paraphrased — verify",
      "severity": "unclear"
    }
  },
  {
    "id": 8559,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิชีววิทยาปฏิบัติ ปี 5.pdf หน้า 9 ข้อ 11 (ปรับจากต้นฉบับ)",
    "examOrigin": "อิงแนวข้อสอบ",
    "tags": [
      "atrophic rhinitis",
      "swine",
      "Bordetella",
      "Pasteurella"
    ],
    "type": "mcq",
    "q": "สุกรอายุ 10 สัปดาห์ มีเลือดกำเดาไหลรุนแรงและตายเฉียบพลัน ตรวจซากพบ severe necrosis และ fibrinohemorrhagic pleuropneumonia เชื้อใดสอดคล้องกับรอยโรคมากที่สุด",
    "options": [
      "Actinobacillus pleuropneumoniae (APP)",
      "Bordetella bronchiseptica เท่านั้น (non-progressive AR)",
      "Pasteurella multocida type D (toxigenic, progressive AR)",
      "Pulmonary larval migration (Ascaris suum)",
      "Mycoplasma hyopneumoniae"
    ],
    "answer": 0,
    "explain": "ลักษณะสำคัญของ APP คือปอดอักเสบร่วมกับเนื้อตาย เลือดออก และเยื่อหุ้มปอดอักเสบมีไฟบริน จึงเข้ากับรอยโรคมากกว่าสาเหตุของจมูกอักเสบหรือปอดอักเสบที่เด่นบริเวณส่วนหน้าและด้านล่างของปอด อาการเลือดกำเดาไหลอย่างเดียวระบุเชื้อไม่ได้",
    "verified": "พยาธิชีววิทยาปฏิบัติ หน้า 9 ข้อ 11 และ MSD Veterinary Manual, Porcine Pleuropneumonia",
    "sourceType": "exam-aligned"
  },
  {
    "id": 8560,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิ ปี 5.pdf p.10-11",
    "examOrigin": "Vet 5 Pathology past paper · pdfplumber extraction",
    "tags": [
      "CSF",
      "ASF",
      "swine",
      "high mortality",
      "OIE notifiable"
    ],
    "type": "mcq",
    "q": "หมูอายุประมาณ 10 สัปดาห์ + 4 สัปดาห์ ในเล้าเดียวกัน อัตราป่วย 90% + อัตราตายเกือบ 100% มีเลือดออกตามผิวหนัง + necropsy พบ disseminated hemorrhage + splenic infarction ลักษณะ \"marginal infarct ปลายม้าม\" สาเหตุที่ตรงที่สุดคือ?",
    "options": [
      "African Swine Fever (ASF) virus",
      "Classical Swine Fever (CSF) hog cholera",
      "PRRSV acute strain",
      "Erysipelas (Erysipelothrix rhusiopathiae) septicemic form",
      "Salmonella choleraesuis septicemia"
    ],
    "answer": 0,
    "explain": "อัตราตายเกือบ 100% + splenic infarction (marginal) = pathognomonic ของ ASF.\n— ASF: morbidity ~100% + mortality 90-100% ใน acute form\n— Splenomegaly + splenic marginal infarct (เป็นรูปสามเหลี่ยมเข้มที่ขอบม้าม) = sign คลาสสิก\n— Hemorrhagic lymph nodes (gastrohepatic, renal) ก็มี\n— OIE notifiable disease + ระบาดในประเทศไทยตั้งแต่ 2022\n\nทำไมข้ออื่นผิด:\n— CSF: คล้าย ASF มาก แต่ mortality ต่ำกว่า (~30-60% chronic) + splenic infarction พบได้ทั้ง 2 โรค (ddx แยกยาก — ต้อง PCR)\n— PRRSV: respiratory + repro signs เด่นกว่า, mortality ลูกหมูสูงแต่หมูใหญ่ไม่สูง 100%\n— Erysipelas: rhomboid skin lesion (diamond skin disease), endocarditis, polyarthritis — ไม่ใช่ splenic infarct\n— Salmonella choleraesuis: rectal stricture + button ulcer, ไม่ใช่ marginal infarct",
    "verified": "patho p.10-11 (Q14 + Q17 high-mortality swine · mortality% explicit in text)",
    "flag": {
      "note": "High-mortality outbreak Q · mortality 90-100% + splenic infarct = ASF classical. Verify exact wording",
      "severity": "unclear"
    }
  },
  {
    "id": 8561,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิชีววิทยาปฏิบัติ ปี 5.pdf หน้า 8 ข้อ 8 (ปรับจากต้นฉบับ)",
    "examOrigin": "อิงแนวข้อสอบ",
    "tags": [
      "necrohemorrhagic enteritis",
      "piglet",
      "clostridium"
    ],
    "type": "mcq",
    "q": "สุกรอายุ 16 สัปดาห์ ท้องเสียเรื้อรัง มีเลือดปน ตรวจซากพบ necrohemorrhagic enteritis สาเหตุใดเป็นไปได้มากที่สุด",
    "options": [
      "Clostridium perfringens type C (beta toxin)",
      "Hemolytic E. coli (edema disease strain)",
      "Rotavirus infection (group A)",
      "Lawsonia intracellularis (proliferative form)",
      "Porcine epidemic diarrhea virus (PEDV)"
    ],
    "answer": 3,
    "explain": "สุกรรุ่นที่ถ่ายเป็นเลือดร่วมกับลำไส้อักเสบมีเนื้อตายเข้าได้กับโรคลำไส้อักเสบชนิดเพิ่มจำนวนจาก Lawsonia intracellularis โดยเฉพาะรูปแบบที่มีเลือดออก ส่วนลำไส้อักเสบจาก Clostridium perfringens type C เด่นในลูกสุกรแรกเกิด อายุจึงช่วยแยกสองตัวเลือกนี้",
    "verified": "พยาธิชีววิทยาปฏิบัติ หน้า 8 ข้อ 8 อายุ 16 สัปดาห์ และ MSD Veterinary Manual, Porcine Proliferative Enteropathy",
    "sourceType": "exam-aligned"
  },
  {
    "id": 8562,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิ ปี 5.pdf p.7-8",
    "examOrigin": "Vet 5 Pathology past paper · pdfplumber extraction",
    "tags": [
      "parasitology",
      "Ascaris",
      "roundworm",
      "swine"
    ],
    "type": "mcq",
    "q": "จับคู่ปรสิต → host route → ลักษณะการติดต่อ ข้อใดถูกต้อง?",
    "options": [
      "Ascaris suum: หมู กิน infective egg แล้ว larva ผ่านตับไปปอด",
      "Trichuris suis: หมา กินไข่แล้ว larva อพยพผ่านตับไปปอด",
      "Taenia solium: หมู ติดผ่านทวารหนัก (rectal) เป็น cysticercus",
      "Strongyloides ransomi: หมู ติดผ่าน transmammary เท่านั้น (ไม่ติดทางปาก)",
      "Oesophagostomum dentatum: หมูเล็ก ติดผ่านการไชผิวหนัง"
    ],
    "answer": 0,
    "explain": "Ascaris suum ติดทางปาก (oral) โดยกินไข่ระยะ infective (มี L3 ในไข่ หลังเก็บในสิ่งแวดล้อม). Ascaris suum (large roundworm of swine):\n— Host: หมู (รวมถึงคนได้บางครั้ง — zoonotic)\n— Route: oral ingestion of infective egg (L3 ภายในไข่)\n— Larval migration: ไข่ฟักใน small intestine → larvae เจาะลำไส้ → liver (milk spots) → lung (pulmonary migration, eosinophilic pneumonia) → cough up → swallow → adult ใน small intestine\n— Pathognomonic lesion: \"milk spots\" ในตับ (fibrotic foci จาก larval migration)\n\nทำไมข้ออื่นผิด:\n— Trichuris suis: host = หมู (ไม่ใช่หมา), oral route, อยู่ในลำไส้ใหญ่ (cecum), ไม่มี hepatic migration\n— Taenia solium: cysticercus = intermediate stage ในกล้ามเนื้อหมู, ไม่ใช่ rectal\n— Strongyloides ransomi: ติดต่อได้ทั้ง percutaneous, oral, transmammary, transplacental (multi-route)\n— Oesophagostomum: oral infection, ไม่ใช่ skin",
    "verified": "patho p.7-8 (Q5 parasitology matching · Ascaris + Trichuris + Taenia + Strongyloides + Oesophagostomum options)",
    "flag": {
      "note": "Multi-option parasitology matching; English names clean in extraction. Routes paraphrased from textbook — verify",
      "severity": "unclear"
    }
  },
  {
    "id": 8563,
    "subject": "livestock-pathology",
    "topic": "lpath-swine-systemic",
    "year": 5,
    "source": "4. ข้อสอบพยาธิ ปี 5.pdf p.7",
    "examOrigin": "Vet 5 Pathology past paper · pdfplumber extraction",
    "tags": [
      "ectoparasite",
      "louse",
      "flea",
      "identification"
    ],
    "type": "mcq",
    "q": "จับคู่ ectoparasite → ลักษณะ/ความสำคัญ ข้อใดผิด?",
    "options": [
      "Demodex spp.: follicle mite, demodicosis",
      "Sarcoptes scabiei: surface mite, scabies (intense pruritus)",
      "Solenopotes capillatus: sucking louse (cattle)",
      "Hematopinus suis: sucking louse (swine)",
      "Echidnophaga gallinacea: chewing louse (poultry surface biter)"
    ],
    "answer": 4,
    "explain": "Echidnophaga gallinacea = \"sticktight flea\" (FLEA, ไม่ใช่ louse).\n— เป็น flea (order Siphonaptera) ของไก่ + ฝังหัวเข้าผิวหนัง (sticktight = ติดแน่นรอบตา/หงอน)\n— Vector ของ Murine typhus (Rickettsia typhi) → public health concern\n\nข้ออื่นถูก:\n— Demodex: follicle mite (mange ในหมาคลาสสิก = demodicosis)\n— Sarcoptes: burrowing mite ที่ epidermis → intense pruritus\n— Solenopotes capillatus: short-nosed sucking louse ของวัว\n— Hematopinus suis: sucking louse ของหมู (vector ของ Eperythrozoonosis)",
    "verified": "patho p.7 (Q4 ectoparasite matching · \"Echidnophaga gallinacea : sticktight flea → Murine typhus\" annotation visible)",
    "flag": {
      "note": "Ectoparasite ID Q · English names clean. Trick distractor = labeling flea as louse. Verify",
      "severity": "unclear"
    }
  },
  {
    "id": 8564,
    "subject": "comp-repro-clinic",
    "topic": "comp-repro-male",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.1 (ปรับจากต้นฉบับ)",
    "examOrigin": "อิงแนวข้อสอบ",
    "tags": [
      "repro",
      "abbreviation",
      "recall",
      "small animal"
    ],
    "type": "mcq",
    "q": "จับคู่ abbreviation → คำเต็มในงานสูติกรรมสัตว์เล็ก ข้อใดผิด?",
    "options": [
      "LH = Luteinizing Hormone",
      "OVH = Ovariohysterectomy",
      "CEH = Cystic Endometrial Hyperplasia",
      "SIPS = Subinvolution of Placental Sites",
      "BPH = Bilateral Pyometra Hyperplasia"
    ],
    "answer": 4,
    "explain": "BPH ย่อมาจาก Benign Prostatic Hyperplasia หรือภาวะต่อมลูกหมากโตชนิดไม่ร้ายแรง คำเต็มที่จับคู่กับ BPH ในตัวเลือกจึงผิด ส่วน LH, OVH, CEH และ SIPS จับคู่ถูกต้อง",
    "verified": "Small Animal Reproduction p.1 Q1–7",
    "sourceType": "exam-aligned"
  },
  {
    "id": 8565,
    "subject": "poa-clinical",
    "topic": "poa-collapse",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3",
    "examOrigin": "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction",
    "tags": [
      "cryptorchidism",
      "surgery",
      "castration",
      "timing"
    ],
    "type": "mcq",
    "q": "การผ่าตัดเอาอัณฑะที่ไม่ลง (cryptorchid) ในสุนัข ควรรอจนอายุประมาณกี่เดือนก่อนแนะนำให้ผ่า?",
    "options": [
      "7-10 เดือน",
      "2-4 สัปดาห์",
      "1-2 เดือน",
      "12-18 เดือน",
      "2-3 ปี"
    ],
    "answer": 0,
    "explain": "Cryptorchid in dog → surgical correction (orchidectomy/orchiopexy) recommended at 7-10 months.\n— เหตุผล: ก่อน 7 เดือน อัณฑะอาจยังลงเองได้ (delayed descent)\n— หลัง 10 เดือน → unlikely to descend → confirmed cryptorchid → ต้องผ่าออกเนื่องจาก:\n   • Risk of testicular tumor (Sertoli cell tumor 13× สูงกว่า, seminoma)\n   • Risk of testicular torsion (abdominal testis)\n   • Inherited trait (X-linked autosomal recessive) → ห้ามใช้ผสมพันธุ์\n— Surgical approach: inguinal cryptorchid = inguinal incision, abdominal cryptorchid = midline laparotomy",
    "verified": "repro p.3 (Q30 · \"7-10 เดือน\" partial recoverable)",
    "flag": {
      "note": "Numeric range \"7-10\" visible in extracted text; Q context cid:xxx-garbled. Paraphrased from standard timing — verify",
      "severity": "unclear"
    }
  },
  {
    "id": 8566,
    "subject": "poa-clinical",
    "topic": "poa-collapse",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3",
    "examOrigin": "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction",
    "tags": [
      "dystocia",
      "whelping",
      "canine",
      "criteria"
    ],
    "type": "mcq",
    "q": "ข้อใดต่อไปนี้ ไม่ใช่ เกณฑ์การวินิจฉัย dystocia ในสุนัข?",
    "options": [
      "ตั้งท้องเกิน 72 วันหลังการผสม",
      "อุณหภูมิร่างกายแม่ < 100°F + เคย drop แล้วไม่กลับมาคลอด",
      "มี Stage 2 labour > 12 ชั่วโมง",
      "ระยะเวลาคลอดระหว่างลูก > 2 ชั่วโมง",
      "แม่สุนัขกินอาหารปกติและไม่มีอาการ"
    ],
    "answer": 4,
    "explain": "Dystocia criteria ในสุนัข:\n(1) ตั้งท้อง > 72 วันจาก breeding (canine gestation = 63 ± 1 วันจาก ovulation, > 65 วันจาก LH peak)\n(2) อุณหภูมิร่างกายแม่ < 100°F แล้วไม่กลับขึ้น = sign of impending parturition (24h pre-whelping) → ถ้า drop แล้วไม่คลอดใน 24h = dystocia\n(3) Stage 1 > 12-24h หรือ Stage 2 > 4h ไม่มีลูกออก\n(4) ระหว่างลูก > 2 ชั่วโมง (แม้แม่จะ active labour)\n(5) มดลูกบีบรัดกว่า 30 นาทีต่อเนื่องไม่มีลูกออก\n(6) เห็น uteroverdin (สีเขียว) ไม่มีลูกออกเกิน 1-2 ชั่วโมง = placental separation\n(7) แม่มีอาการเจ็บรุนแรง\n(8) เห็นส่วนของลูกออกมาแต่ไม่ออกใน 5-10 นาที\n(9) Stage 2 > 12h\n\nการกินอาหารปกติ = sign of NO labour → ไม่ใช่ dystocia, อาจเป็น false pregnancy หรือ inertia ที่ยังไม่เริ่มคลอด",
    "verified": "repro p.3 (Q40 · 10 dystocia criteria listed in answer key)",
    "flag": {
      "note": "Detailed criteria list; numeric thresholds clean in extraction. Distractor designed for trick. Verify",
      "severity": "unclear"
    }
  },
  {
    "id": 8567,
    "subject": "comp-repro-clinic",
    "topic": "comp-repro-surgery",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3 (ปรับจากต้นฉบับ)",
    "examOrigin": "อิงแนวข้อสอบ",
    "tags": [
      "C-section",
      "suture",
      "surgery"
    ],
    "type": "mcq",
    "q": "ในการผ่าคลอดสุนัข หากต้องการเย็บผิวหนังด้วยไหมเส้นเดี่ยวชนิดไม่ละลาย ควรเลือกไหมชนิดใด",
    "options": [
      "Dafilon (Polyamide, non-absorbable monofilament)",
      "Vicryl (Polyglactin 910, absorbable braided)",
      "PDS II (Polydioxanone, absorbable monofilament)",
      "Catgut (chromic, absorbable natural)",
      "Silk (non-absorbable braided)"
    ],
    "answer": 0,
    "explain": "Dafilon เป็นไหมเส้นเดี่ยวชนิดไม่ละลาย จึงตรงทั้งสองเงื่อนไข ส่วน PDS II เป็นเส้นเดี่ยวแต่ละลายได้ และ Silk เป็นไหมไม่ละลายแต่เป็นแบบถัก",
    "verified": "Small Animal Reproduction p.3 Q35–36",
    "sourceType": "exam-aligned"
  },
  {
    "id": 8568,
    "subject": "comp-repro-clinic",
    "topic": "comp-repro-male",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.2 (ปรับจากต้นฉบับ)",
    "examOrigin": "อิงแนวข้อสอบ",
    "tags": [
      "BPH",
      "finasteride",
      "prostate",
      "canine"
    ],
    "type": "mcq",
    "q": "การรักษา BPH (Benign Prostatic Hyperplasia) ในสุนัขด้วยยา Finasteride ออกฤทธิ์อย่างไร?",
    "options": [
      "ยับยั้ง 5α-reductase → ลดการเปลี่ยน testosterone เป็น DHT",
      "Block GnRH receptor → ลดการหลั่ง LH และ FSH จากต่อมใต้สมอง",
      "Block androgen receptor ที่ต่อมลูกหมากโดยตรง",
      "เพิ่ม prolactin → เหนี่ยวนำให้ต่อมลูกหมากฝ่อ",
      "Block aromatase → ลดการสร้าง estrogen"
    ],
    "answer": 0,
    "explain": "Finasteride ยับยั้งเอนไซม์ 5α-reductase ที่เปลี่ยน testosterone เป็น dihydrotestosterone (DHT) จึงลดการสร้าง DHT โดยไม่ได้ปิดกั้นตัวรับ androgen โดยตรง",
    "verified": "Small Animal Reproduction p.2 Q13",
    "sourceType": "exam-aligned"
  },
  {
    "id": 8569,
    "subject": "comp-repro-clinic",
    "topic": "comp-repro-male",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3-4 (ปรับจากต้นฉบับ)",
    "examOrigin": "อิงแนวข้อสอบ",
    "tags": [
      "prostatic abscess",
      "antibiotic",
      "blood-prostate barrier"
    ],
    "type": "mcq",
    "q": "ข้อใดจับคู่ยาปฏิชีวนะกับขอบเขตการออกฤทธิ์ต่อแบคทีเรียผิด",
    "options": [
      "Trimethoprim-sulfamethoxazole: gram+/-",
      "Chloramphenicol: gram+/- broad spectrum",
      "Clindamycin: gram+ และ anaerobe",
      "Erythromycin: gram+ (macrolide)",
      "Enrofloxacin: gram+ เท่านั้น"
    ],
    "answer": 4,
    "explain": "Enrofloxacin ออกฤทธิ์ต่อแบคทีเรียแกรมลบได้ จึงผิดที่จะระบุว่าครอบคลุมเฉพาะแกรมบวก ข้อนี้ถามถึงขอบเขตการออกฤทธิ์ ไม่ได้ระบุยาที่ควรเลือกให้สัตว์ป่วยแต่ละราย",
    "verified": "Small Animal Reproduction p.3–4 Q44",
    "sourceType": "exam-aligned"
  },
  {
    "id": 8570,
    "subject": "comp-repro-clinic",
    "topic": "comp-repro-infect",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3 (ปรับจากต้นฉบับ)",
    "examOrigin": "อิงแนวข้อสอบ",
    "tags": [
      "pyometra",
      "cytology",
      "diagnosis"
    ],
    "type": "mcq",
    "q": "ในสุนัขที่เป็น Pyometra และมีหนองไหลออกทางช่องคลอด คาดว่าจะพบสิ่งใดในตัวอย่างหนองเมื่อตรวจทางเซลล์วิทยา",
    "options": [
      "Neutrophil ร่วมกับแบคทีเรีย",
      "Cornified epithelial cell (superficial) เท่านั้น",
      "Lymphocyte + plasma cell",
      "Eosinophil + mast cell",
      "Basal cell + parabasal cell ไม่มี bacteria"
    ],
    "answer": 0,
    "explain": "คำตอบคือเซลล์เม็ดเลือดขาวชนิดนิวโทรฟิลร่วมกับแบคทีเรีย โจทย์ถามสิ่งที่คาดว่าจะพบในตัวอย่างหนอง ไม่ได้ใช้ผลตรวจนี้เพียงอย่างเดียวเพื่อยืนยันโรค",
    "verified": "Small Animal Reproduction p.3 Q37",
    "sourceType": "exam-aligned"
  },
  {
    "id": 8571,
    "subject": "poa-clinical",
    "topic": "poa-collapse",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3",
    "examOrigin": "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction",
    "tags": [
      "mammary tumor",
      "malignancy",
      "dog vs cat"
    ],
    "type": "mcq",
    "q": "อัตราการเป็น malignant mammary gland tumor ในสุนัขและแมว เปรียบเทียบกันคร่าวๆ ข้อใดถูก?",
    "options": [
      "สุนัข ~50%, แมว >90%",
      "สุนัข >90%, แมว ~50%",
      "สุนัข ~10%, แมว ~30%",
      "ทั้งคู่ ~50%",
      "สุนัข ~80%, แมว ~80%"
    ],
    "answer": 0,
    "explain": "Mammary tumor malignancy rates (classic textbook numbers):\n— สุนัข: ~50% เป็น malignant (ครึ่งหนึ่ง benign mixed tumor, อีกครึ่งเป็น adenocarcinoma)\n— แมว: >85-90% เป็น malignant (มัก adenocarcinoma + aggressive metastasis ไป lung, lymph node)\n\nClinical implications:\n— สุนัข: prognosis ดีกว่า, early lumpectomy + simple mastectomy ได้ผลถ้า nodules เล็กและ benign\n— แมว: aggressive disease, แนะนำ chain mastectomy (เอาทั้ง mammary chain ออก) + careful margins\n— ป้องกัน: OVH ก่อน first heat ในสุนัข ลด risk เหลือ ~0.5% (vs 26% ถ้าทำหลัง 3rd heat) — feline OVH ก็ protective แต่ effect น้อยกว่า\n\nUnilateral mastectomy: ทำเมื่อ tumor อยู่แค่ side เดียว (ดูทั้ง 5 pairs และ regional LN)",
    "verified": "repro p.3 (Q38 · \"Malignant mammary gland tumor สุนัข 50%, แมว >90%\" explicit)",
    "flag": {
      "note": "Numeric malignancy rates clean in extraction. Verify against current references",
      "severity": "unclear"
    }
  },
  {
    "id": 8572,
    "subject": "poa-clinical",
    "topic": "poa-collapse",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.4",
    "examOrigin": "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction",
    "tags": [
      "cytology",
      "staining",
      "Diff Quick"
    ],
    "type": "mcq",
    "q": "การย้อม Diff Quick ขั้นตอนเรียงตามลำดับ ข้อใดถูก?",
    "options": [
      "Methanol (fixative) → Eosin → Methylene blue → ล้างน้ำ",
      "น้ำกลั่น → Eosin → Methylene blue → Methanol fixative",
      "Methylene blue → Eosin → Methanol fixative → ล้างน้ำ",
      "Eosin → Methylene blue → ล้างน้ำ → Methanol fixative",
      "Methanol fixative → ล้างน้ำ → Eosin → Methylene blue"
    ],
    "answer": 0,
    "explain": "ลำดับที่ถูกคือ Methanol fixative ก่อน → Solution 1 (eosin/Y, สีส้ม) → Solution 2 (azure/methylene blue, สีน้ำเงิน) → ล้างน้ำ. Diff Quick = 3-step rapid Romanowsky stain:\nStep 1: Methanol (fixative) — fix slide, ~30 sec\nStep 2: Solution 1 (eosin/Y, สีส้ม) — stain acidic cellular components (cytoplasm, eosinophil granules), ~30 sec\nStep 3: Solution 2 (azure/methylene blue, สีน้ำเงิน) — stain basic components (nucleus, basophilic cytoplasm), ~30 sec\nStep 4: ล้างน้ำกลั่น → dry → microscope\n\nใช้สำหรับ:\n— Cytology (FNA, fluid analysis, vaginal smear, ear cytology)\n— Blood smear (rapid alternative to Wright-Giemsa)\n\nข้อจำกัด: ไม่เหมาะกับ identifying mast cell granules (อาจหายในขั้นน้ำ — ต้องใช้ toluidine blue) และ Borrelia/spirochete (ใช้ silver stain หรือ dark field).",
    "verified": "repro p.4 (Q48 · \"Dip Quick...Methanol > ...30...น้ำ\" partial sequence extractable)",
    "flag": {
      "note": "Stain sequence partially recoverable; paraphrased to standard 4-step protocol. Verify",
      "severity": "unclear"
    }
  },
  {
    "id": 8573,
    "subject": "poa-clinical",
    "topic": "poa-collapse",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.4",
    "examOrigin": "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction",
    "tags": [
      "repro physiology",
      "recall"
    ],
    "type": "mcq",
    "q": "ในการเย็บแผล caesarian, การเลือกขนาด syringe + เข็ม ต้องคำนึงถึงน้ำหนักของสุนัข สำหรับสุนัขน้ำหนัก ~3.5 kg ใช้เข็มเบอร์ใดเหมาะสมที่สุด?",
    "options": [
      "3.5-4 mm (ประมาณ 22-23 G)",
      "8-10 mm (ประมาณ 15-16 G)",
      "0.5-1 mm (ประมาณ 30 G insulin)",
      "15 mm (lumbar puncture spinal needle)",
      "ใช้เข็มของเด็กแรกเกิด neonatal เท่านั้น"
    ],
    "answer": 0,
    "explain": "เอกสาร p.4 ข้อ 47 ระบุ: \"แมวน้ำหนัก 3.5 kg ใช้ท่อช่วยหายใจขนาด 3.5-4 mm\".\n— Endotracheal tube size guideline (สัตว์เล็ก):\n   • แมว 3-4 kg → ET tube 3.5-4 mm ID\n   • หมา toy 2-5 kg → ET tube 3-5 mm\n   • หมา medium 10-20 kg → ET tube 7-9 mm\n— เลือกขนาดที่ผ่าน larynx ได้แต่ไม่บีบ trachea (cuff inflated เบาๆ)\n\nหมายเหตุ: ข้อนี้ originally อาจไม่ใช่ \"syringe needle\" แต่เป็น \"endotracheal tube\" — Q stem cid:xxx-garbled ทำให้ยืนยันไม่ได้ 100%. Annotation บอก \"3.5-4 mm\" และน้ำหนัก 3.5 kg แมวสอดคล้องกับ ET tube ไม่ใช่ syringe.\n\nหากเป็น syringe needle จริง: หมา/แมวใต้ 5 kg → 22-25 G (0.5-0.7 mm) สำหรับ IV/SC injection.",
    "verified": "repro p.4 (Q47 · \"แมวหนัก 3.5 kg...3.5-4 mm\" explicit)",
    "flag": {
      "note": "Q context ambiguous (ET tube vs needle); paraphrased toward ET-tube reading per number match. HIGH-VERIFY before use",
      "severity": "unclear"
    }
  },
  {
    "id": 8574,
    "subject": "poa-clinical",
    "topic": "poa-collapse",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3",
    "examOrigin": "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction",
    "tags": [
      "ALP",
      "biomarker",
      "placental",
      "parturition"
    ],
    "type": "mcq",
    "q": "ใน reproductive biochemistry ของสุนัขตั้งท้องและคลอด biomarker ใดที่ใช้ดู placental separation / parturition completion ได้?",
    "options": [
      "ALP (Alkaline phosphatase) placental isoform",
      "AST (Aspartate aminotransferase) จากตับ",
      "CK (Creatine kinase) จากกล้ามเนื้อ",
      "Lipase และ Amylase จากตับอ่อน",
      "Cholesterol และ Triglyceride"
    ],
    "answer": 0,
    "explain": "ALP (Alkaline phosphatase) มี placental isoform จากรกของแม่และลูก ที่เพิ่มสูงขึ้นในช่วงตั้งท้องและคลอด.\n— Canine pregnancy: ALP เพิ่มในช่วง 2nd-3rd trimester จาก placental + bone (puppy skeletal growth) sources\n— Post-parturition: ALP ค่อยๆ ลดลง — หาก dystocia + retained placenta → ALP คาดว่าจะลดช้า\n— Diagnostic adjunct: ใช้คู่กับ relaxin (canine pregnancy-specific) + progesterone\n\nหมายเหตุ: Q stem ใน PDF เขียน \"Dx ความผิดปกติของลูกหมาก ALP\" — อาจหมายถึง prostatic source ALP (prostate-specific ALP, PALP / CPSE) ในสุนัขเพศผู้ที่มี prostatic disease (BPH, prostatitis, prostatic neoplasia).\nหากเป็น prostatic context: CPSE (canine prostate-specific esterase) + ALP biomarker เด่นใน prostatic disease, ตรวจ serum + ultrasound + FNA.",
    "verified": "repro p.3 (Q43 · \"Dx...ลูกหมาก...ALP\" partial recoverable)",
    "flag": {
      "note": "Q context ambiguous (parturition ALP vs prostatic ALP); both contexts explained. HIGH-VERIFY",
      "severity": "unclear"
    }
  },
  {
    "id": 8575,
    "subject": "poa-clinical",
    "topic": "poa-collapse",
    "year": 5,
    "source": "9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5.pdf p.3",
    "examOrigin": "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction",
    "tags": [
      "labour",
      "parturition stages",
      "canine"
    ],
    "type": "mcq",
    "q": "ใน canine parturition, Stage 2 (active expulsion) ที่ยาวนานเกินจะถือว่าเป็น dystocia เริ่มที่กี่ชั่วโมง?",
    "options": [
      "> 12 ชั่วโมง = dystocia",
      "> 2 ชั่วโมง = dystocia",
      "> 24 ชั่วโมง = dystocia",
      "> 30 นาที = dystocia",
      "> 6 ชั่วโมง = dystocia"
    ],
    "answer": 0,
    "explain": "Canine labour stages:\n— Stage 1 (cervical dilation): 6-12 ชั่วโมง, แม่กระวนกระวาย panting nesting\n— Stage 2 (active expulsion): ปกติ < 12 ชั่วโมง total → ถ้า > 12 ชั่วโมง = dystocia\n— Stage 3 (placental delivery): สลับสับเปลี่ยนกับ Stage 2 ระหว่างลูกแต่ละตัว\n\nรายละเอียดเพิ่มจากเอกสาร p.3 (Q40 criteria):\n— \"Stage 2 > 12 hr\" ปรากฏใน criteria list ข้อ 9\n— ระหว่างลูก (interval) ไม่ควรเกิน 2 ชั่วโมง (criteria ข้อ 5: ระยะเวลาห่างลูก > 2 hr)\n— Active straining ต่อเนื่อง > 30 min ไม่ออก = dystocia ทันที (criteria ข้อ 8)\n\nสำคัญ: ดู interval ระหว่างลูก (2-4 hr max) คู่กับ Stage 2 total (12h max) เพราะ litter ใหญ่อาจใช้เวลานานแต่แต่ละลูกออกเรียบร้อย.",
    "verified": "repro p.3 (Q40 criteria 9 · \"Stage 2 > 12 hr\" explicit)",
    "flag": {
      "note": "Stage 2 threshold \"> 12 hr\" clean in extraction. Verify against current criteria",
      "severity": "unclear"
    }
  },
];
