// ============================================================
// source-docs.js — the documents a page citation points into
// ============================================================
// Most questions cite a page, and the page was only ever text:
// "EQUINE MED MID 86.pdf หน้า 21". One compilation is written under several
// names, and some exist in more than one edition whose pages do not line up:
// Equine Med Mid 86 has a 20-page copy, a 44-page one, and a 45-page revision
// that repeats p10 at p20, so from p20 on each page sits one later than in
// the 44-page copy. "หน้า 21" alone cannot say which page it means.
//
// Each entry names one document: a slug, the subject that cites it, a title,
// `match` (how the bank writes its name before a page number), and its
// editions, each with a page count counted from the file itself. A question
// that cites one of these at a page carries the citation in structured form
// beside its raw text:
//
//   sourcePages: [{ doc: 'equine-med-mid86', edition: '45p', page: 21 }]
//
// The raw `source` and `verified` strings stay exactly as written. They are
// what the student reads (through humanSource) and what traces the fact
// back, so this adds to them and never replaces them.
// scripts/lint-source-docs.mjs checks that every slug and edition exists,
// every page lies inside its edition, the structured cite agrees with the raw
// text, and the number of page citations still held only as text shrinks.
//
// A document one subject owns can also be cited by another: `alsoSubjects` lists those
// (the neonatal rows moved to Equine Repro on 15 Nov 2026 and still cite Equine Med & Surg decks).
//
// Adding a document: count its pages from the file, and give every edition
// that questions cite its own id. The ids here are the page count, "44p".
// ============================================================

export const SOURCE_DOCS = [
  {
    slug: 'osce-med', subject: 'comp-med-clinic', title: 'OSCE MED',
    match: /OSCE MED from ปิงปิง\.pdf/,
    editions: [{ id: '10p', pages: 10 }],
  },
  {
    slug: 'aqua-med-mid86', subject: 'aquatic-clinic', title: 'Aqua Med Mid 86',
    match: /\bAqua Med Mid 86\b/,
    editions: [{ id: '78p', pages: 78 }],
  },
  {
    slug: 'equine-med-mid86', subject: 'equine-medicine', title: 'Equine Med Mid 86',
    match: /\bEquine Med Mid 86\b/i,
    editions: [
      { id: '20p', pages: 20 },
      // The 🏅 re-upload, a superset of the 20-page copy with its own numbering.
      { id: '44p', pages: 44 },
      // The same, with p10 repeated at p20: its p21-p45 are the 44-page p20-p44.
      { id: '45p', pages: 45 },
    ],
  },
  {
    slug: 'milk-hygiene-mid85', subject: 'milk-meat-hygiene', title: 'Milk Hygiene MID 85',
    match: /\bMilk Hygiene MID 85\b/,
    editions: [{ id: '143p', pages: 143 }],
  },
  {
    slug: 'zoonoses-mid85', subject: 'zoonoses', title: 'ซูสุขติ mid',
    match: /ซูสุขติ mid\b|สรุปกลางภาค Zoonoses ของรุ่น 85/,
    editions: [{ id: '15p', pages: 15 }],
  },
  {
    slug: 'zoonosis-mid86', subject: 'zoonoses', title: 'Zoonosis Mid 86',
    // (?!\() keeps the 69-page copy, cited as 'Zoonosis Mid 86(1)', off this 13-page edition.
    match: /\bZoonosis Mid 86\b(?!\()/,
    editions: [{ id: '13p', pages: 13 }],
  },
  {
    slug: 'final-patho-prac', subject: 'livestock-pathology', title: 'Final Patho prac',
    match: /\bFinal Patho prac\.pdf/,
    editions: [{ id: '15p', pages: 15 }],
  },
  {
    slug: 'onehealth-final85', subject: 'one-health', title: 'OneHealth final',
    match: /\bOneHealth final\b|สรุปปลายภาค One Health ของรุ่นพี่ Vet 85/,
    editions: [{ id: '16p', pages: 16 }],
  },
  {
    slug: 'repro-horse-final85', subject: 'equine-repro', title: 'Repro horse final',
    match: /\bRepro horse final\b/,
    editions: [{ id: '71p', pages: 71 }],
  },
  {
    slug: 'equine-repro-mid85', subject: 'equine-repro', title: 'Equine repro mid 85',
    match: /\bEquine repro mid 85\b/,
    editions: [{ id: '5p', pages: 5 }],
  },
  {
    slug: 'kfc-med-mid', subject: 'avian-medicine', title: 'KFC MED Mid',
    match: /\bKFC MED Mid\b/,
    editions: [{ id: '17p', pages: 17 }],
  },
  {
    // "MID 86 audit" is two different documents: this one in avian medicine,
    // food-industry-mid86 in food industry.
    slug: 'avian-med-mid86', subject: 'avian-medicine', title: 'Avian Med Mid 86',
    match: /\bMID 86 audit\b/,
    editions: [{ id: '82p', pages: 82 }],
  },
  {
    slug: 'food-industry-mid86', subject: 'food-industry', title: 'Food Industry Mid 86',
    match: /\bMID ?86 (?:audit|🏅)/,
    editions: [
      { id: '22p', pages: 22 },
      // The 21 ก.ย. 20:52 re-upload: the same pages reordered, p4-p6 new. The
      // questions ingested from it that night cite its p4 and its p7 (the
      // 22-page copy's p21); both copies are written "MID 86 audit".
      { id: '25p', pages: 25 },
    ],
  },
  {
    slug: 'anl-repro-clin', subject: 'comp-repro-clinic', title: '7. Anl Repro Clin',
    match: /\b7\. Anl Repro Clin\.pdf/,
    editions: [{ id: '5p', pages: 5 }],
  },
  {
    slug: 'exotic-mid86', subject: 'exotic', title: 'EXOTIC MID 86',
    match: /\bEXOTIC MID 86\b/,
    editions: [{ id: '10p', pages: 10 }],
  },
  {
    slug: 'one-health-vph-mid-tj', subject: 'one-health', title: 'One Health VPH mid TJ',
    match: /\bOne Health VPH mid TJ\b/,
    editions: [{ id: '13p', pages: 13 }],
  },
  {
    slug: 'one-health-mid86', subject: 'one-health', title: 'One Health Mid 86',
    match: /\bOne Health Mid 86\b/,
    editions: [{ id: '14p', pages: 14 }],
  },
  {
    // Not "Mod com2 final TJ", which is a different file.
    slug: 'com2-final-tj', subject: 'com2', title: 'com2 final TJ',
    match: /(?<!Mod )\bcom2 final TJ\b/,
    editions: [{ id: '8p', pages: 8 }],
  },
  {
    slug: 'poultry-final-tj', subject: 'poultry', title: 'Poultry Final TJ',
    match: /\bPoultry Final TJ\b/,
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'equine-sx-concept85', subject: 'equine-medicine', title: 'Equine Sx concept',
    match: /\bEquine Sx concept\b/,
    editions: [{ id: '62p', pages: 62 }],
  },
  // Vet 84's own 2567 copies of four Equine decks, with their highlights, underlines, stars and notes.
  {
    slug: 'equine-infectious-v84', subject: 'equine-medicine', title: "Eq inf dz 67 (Vet 84 annotated copy)",
    match: /Eq inf dz 67 ของรุ่นพี่ Vet 84/,
    editions: [{ id: '75p', pages: 75 }],
  },
  {
    slug: 'equine-ophthalmology-v84', subject: 'equine-medicine', title: "Equine Ophthalmology 67 (Vet 84 annotated copy)",
    match: /Equine Ophthalmology 67 ของรุ่นพี่ Vet 84/,
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'equine-lameness-v84', subject: 'equine-medicine', title: "Eq lame (Vet 84 annotated copy)",
    match: /Eq lame ของรุ่นพี่ Vet 84/,
    editions: [{ id: '84p', pages: 84 }],
  },
  {
    slug: 'equine-diag-analgesia-v84', subject: 'equine-medicine', title: "Diagnostic analgesia in horses (Vet 84 annotated copy)",
    match: /Diagnostic analgesia ของรุ่นพี่ Vet 84/,
    editions: [{ id: '41p', pages: 41 }],
  },
  {
    slug: 'equine-dermatology85', subject: 'equine-medicine', title: 'Equine Dermatology',
    match: /\bEquine Dermatology\b/,
    editions: [{ id: '42p', pages: 42 }],
  },
  // Equine Med & Surg FINAL sources, 29 ต.ค. 2569: the 2569 library decks by their titles, and the seniors' files by fixed names.
  {
    slug: 'equine-surgery-anesthesia-2569', subject: 'equine-medicine', alsoSubjects: ['equine-repro'], title: "Equine surgery & anesthesia 5th year",
    match: /Equine surgery & anesthesia 5th year/,
    editions: [{ id: '94p', pages: 94 }],
  },
  {
    slug: 'equine-respi-2569', subject: 'equine-medicine', title: "Eq Respi",
    match: /Eq Respi/,
    editions: [{ id: '80p', pages: 80 }],
  },
  {
    slug: 'equine-ophthalmology-2569', subject: 'equine-medicine', title: "Equine Ophthalmology",
    match: /Equine Ophthalmology/,
    editions: [{ id: '58p', pages: 58 }],
  },
  {
    slug: 'equine-infectious-2569', subject: 'equine-medicine', alsoSubjects: ['equine-repro'], title: "Eq Infectious Dz and Biosecurity",
    match: /Eq Infectious Dz and Biosecurity/,
    editions: [{ id: '83p', pages: 83 }],
  },
  {
    slug: 'equine-dermatology-wound-2569', subject: 'equine-medicine', title: "Equine dermatology and wound management",
    match: /Equine dermatology and wound management/,
    editions: [{ id: '95p', pages: 95 }],
  },
  // The 2568 decks of the foot and tendon lectures, which the 2569 timetable does not teach again; page counts from the PDFs.
  {
    slug: 'equine-foot-2568', subject: 'equine-medicine', title: "Pathologic condition of equine foot",
    match: /Pathologic condition of equine foot/,
    editions: [{ id: '34p', pages: 34 }],
  },
  {
    slug: 'equine-tendon-2568', subject: 'equine-medicine', title: "Tendon/Ligament injuries and treatment",
    match: /Tendon\/Ligament injuries and treatment/,
    editions: [{ id: '157p', pages: 157 }],
  },
  {
    slug: 'equine-parasites-2569', subject: 'equine-medicine', title: "Equine Parasites",
    match: /Equine Parasites/,
    editions: [{ id: '103p', pages: 103 }],
  },
  {
    slug: 'equine-gi1-2569', subject: 'equine-medicine', title: "Equine GI I 5th year 1-2026",
    match: /Equine GI I 5th year 1-2026/,
    editions: [{ id: '35p', pages: 35 }],
  },
  {
    slug: 'equine-gi2-2569', subject: 'equine-medicine', title: "Equine GI II 5th year 1-2026",
    match: /Equine GI II 5th year 1-2026/,
    editions: [{ id: '22p', pages: 22 }],
  },
  {
    slug: 'equine-nutrition-2569', subject: 'equine-medicine', title: "Eq nutrition Dr.Thapana",
    match: /Eq nutrition Dr\.Thapana/,
    editions: [{ id: '70p', pages: 70 }],
  },
  {
    slug: 'equine-general-practice-2569', subject: 'equine-medicine', title: "Equine general practice 5th year 1-2026",
    match: /Equine general practice 5th year 1-2026/,
    editions: [{ id: '65p', pages: 65 }],
  },
  {
    slug: 'equine-fei-horse-id-2569', subject: 'equine-medicine', title: "FEI Horse ID",
    match: /FEI Horse ID/,
    editions: [{ id: '19p', pages: 19 }],
  },
  {
    slug: 'equine-intro-horse-id-2569', subject: 'equine-medicine', title: "Intro and Horse ID",
    match: /Intro and Horse ID/,
    editions: [{ id: '59p', pages: 59 }],
  },
  {
    slug: 'equine-dentistry-2569', subject: 'equine-medicine', title: "Eq Dentistry 2026",
    match: /Eq Dentistry 2026/,
    editions: [{ id: '136p', pages: 136 }],
  },
  {
    slug: 'equine-derm-wound-2569', subject: 'equine-medicine', title: "Equine dermatology and wound management",
    match: /Equine dermatology and wound management/,
    editions: [{ id: '97p', pages: 97 }],
  },
  {
    slug: 'equine-final-compilation-krob', subject: 'equine-medicine', alsoSubjects: ['equine-repro'], title: "รวมข้อสอบปลายภาค Equine Med & Surg ฉบับครบ",
    match: /ฉบับครบ/,
    editions: [{ id: '13p', pages: 13 }],
  },
  {
    slug: 'equine-final-summary-v84', subject: 'equine-medicine', alsoSubjects: ['equine-repro'], title: "สรุปปลายภาค Equine Med Final",
    match: /สรุปปลายภาค Equine Med Final/,
    editions: [{ id: '15p', pages: 15 }],
  },
  {
    slug: 'equine-neonatal-key-v84', subject: 'equine-medicine', alsoSubjects: ['equine-repro'], title: "เฉลยพิมพ์ neonatal ของ Vet 84",
    match: /เฉลยพิมพ์ neonatal ของ Vet 84/,
    editions: [{ id: '3p', pages: 3 }],
  },
  {
    slug: 'equine-neonatal-photos-kku', subject: 'equine-medicine', alsoSubjects: ['equine-repro'], title: "ภาพถ่ายข้อสอบ neonatal ฉบับพิมพ์",
    match: /ภาพถ่ายข้อสอบ neonatal ฉบับพิมพ์/,
    editions: [{ id: '15p', pages: 15 }],
  },
  {
    slug: 'equine-lameness-notes-v84', subject: 'equine-medicine', title: "มท. อีควรัย",
    match: /มท\. อีควรัย/,
    editions: [{ id: '16p', pages: 16 }],
  },
  // The 2569 lameness decks, linked from MCV on 2 Nov 2569 and shelved in the library the same night.
  {
    slug: 'equine-lameness-2026', subject: 'equine-medicine', title: "Equine lameness: an introduction (2026)",
    match: /Equine lameness: an introduction \(2026\)/,
    editions: [{ id: '85p', pages: 85 }],
  },
  {
    slug: 'equine-diag-analgesia-2026', subject: 'equine-medicine', title: "Diagnostic analgesia in horses (2026)",
    match: /Diagnostic analgesia in horses \(2026\)/,
    editions: [{ id: '43p', pages: 43 }],
  },
  {
    slug: 'equine-poa-practice-v84', subject: 'equine-medicine', title: "บันทึกคาบฝึก POA ของ Vet 84",
    match: /บันทึกคาบฝึก POA ของ Vet 84/,
    editions: [{ id: '14p', pages: 14 }],
  },
  {
    slug: 'equine-poa-lameness-case1', subject: 'equine-medicine', title: "ภาพแบบฟอร์มฝึก POA Lameness Case 1",
    match: /ภาพแบบฟอร์มฝึก POA Lameness Case 1/,
    editions: [{ id: '8p', pages: 8 }],
  },
  {
    slug: 'equine-poa-case11-form', subject: 'equine-medicine', title: "แบบฟอร์ม POA case 1.1 ฉบับ 2 หน้า",
    match: /แบบฟอร์ม POA case 1\.1 ฉบับ 2 หน้า/,
    editions: [{ id: '2p', pages: 2 }],
  },
  {
    slug: 'equine-v84-file13', subject: 'equine-medicine', title: "สรุปรวมของ Vet 84 ไฟล์ที่ 13",
    match: /สรุปรวมของ Vet 84 ไฟล์ที่ 13/,
    editions: [{ id: '5p', pages: 5 }],
  },
  {
    slug: 'equine-anes-v84-8p', subject: 'equine-medicine', title: "สรุป Equine anesthesia ของ Vet 84 ฉบับ 8 หน้า",
    match: /สรุป Equine anesthesia ของ Vet 84 ฉบับ 8 หน้า/,
    editions: [{ id: '8p', pages: 8 }],
  },
  {
    slug: 'equine-anes-v84-4p', subject: 'equine-medicine', title: "สรุป Equine anesthesia ของ Vet 84 ฉบับ 4 หน้า",
    match: /สรุป Equine anesthesia ของ Vet 84 ฉบับ 4 หน้า/,
    editions: [{ id: '4p', pages: 4 }],
  },
  {
    slug: 'equine-final-recall-6p', subject: 'equine-medicine', alsoSubjects: ['equine-repro'], title: "บันทึกหลังสอบ Equine Med final ฉบับ 6 หน้า",
    match: /บันทึกหลังสอบ Equine Med final ฉบับ 6 หน้า/,
    editions: [{ id: '6p', pages: 6 }],
  },
  {
    slug: 'equine-ekwai-med-v85', subject: 'equine-medicine', title: "สรุป Ekwai Med ของ Vet 85",
    match: /สรุป Ekwai Med ของ Vet 85/,
    editions: [{ id: '6p', pages: 6 }],
  },
  {
    slug: 'equine-ekwai-quine-v85', subject: 'equine-medicine', title: "สรุป Ekwai (quine) ของ Vet 85",
    match: /สรุป Ekwai \(quine\) ของ Vet 85/,
    editions: [{ id: '19p', pages: 19 }],
  },
  // The midterm summary in the Vet 84 folder (a Vet 83 sheet with Vet 84's notes), 8 pages by the PDF.
  {
    slug: 'equine-mid-summary-v84', subject: 'equine-medicine', title: "สรุปกลางภาค Equine Med ของ Vet 84 ฉบับ 8 หน้า",
    match: /สรุปกลางภาค Equine Med ของ Vet 84 ฉบับ 8 หน้า/,
    editions: [{ id: '8p', pages: 8 }],
  },
  {
    slug: 'com5-final86', subject: 'com5', title: 'COM V FINAL 86',
    match: /\bCOM V FINAL 86\b/,
    editions: [{ id: '34p', pages: 34 }],
  },
  {
    slug: 'oh-import-risk-2569', subject: 'one-health', title: "Import Risk Assessment (Present)",
    match: /Import Risk Assessment \(Present\)|^Import Risk Assessment for Prawn and Prawn Products$/,
    editions: [{ id: '47p', pages: 47 }],
  },
  {
    slug: 'kimchii85-final', subject: 'repro-lect', title: 'Kimchii85 final',
    match: /\bKimchii85 final\b/,
    editions: [{ id: '34p', pages: 34 }],
  },
  {
    slug: 'hhm-rum-final-tj', subject: 'herd-health-rum', title: 'modified HHM ruminant final TJ',
    match: /\bmodified HHM ruminant final TJ\b/,
    editions: [{ id: '11p', pages: 11 }],
  },
  {
    slug: 'clin-approach-final-tj', subject: 'cliapprum', title: 'Clin approach final TJ',
    match: /\bClin approach final TJ\b/,
    editions: [{ id: '7p', pages: 7 }],
  },
  {
    slug: 'avian-mid-tj', subject: 'avian-medicine', title: 'Avian med mid TJ',
    match: /\bAvian med mid TJ\b/,
    editions: [{ id: '13p', pages: 13 }],
  },
  // The 8-page copy Palm sent on 23 ก.ย. 2569; its pages 1-7 are the 7-page copy of 14 ก.ย. unchanged, page 8 is new.
  {
    slug: 'swine-med-mid86', subject: 'swine-clinic', title: 'Swine Med Mid 86',
    match: /\bSwine Med Mid 86\b/,
    editions: [{ id: '8p', pages: 8 }],
  },
  {
    slug: 'swine-mid-tj86', subject: 'swine-clinic', title: 'Swine med mid TJ',
    match: /\bSwine med mid TJ\b|\bTJ86 \(Swine med mid\)/,
    editions: [{ id: '8p', pages: 8 }],
  },
  {
    slug: 'swine-mid-answers86', subject: 'swine-clinic', title: 'คำตอบลายมือ อธิภู,พรชลิต',
    match: /อธิภู,พรชลิต/,
    editions: [{ id: '4p', pages: 4 }],
  },
  // Swine Medicine FINAL sources from the Vet 84 folder (sunsun84), page counts from the files, 29 ต.ค. 2569.
  // swine med final2: the Vet 80 final screenshots (16 Nov 2020); a plain 11-page copy holds the same
  // screenshots, the 12-page copy is the one the inventory keyed.
  {
    slug: 'swine-med-final2-vet80', subject: 'swine-clinic', title: 'swine med final2',
    match: /\bswine med final2\b/,
    editions: [{ id: '12p', pages: 12 }],
  },
  // The 9-page compilation in the Vet 84 swine folder: a recall of a sat final by parts and points; it does not name its cohort.
  {
    slug: 'swine-final-recall-unnamed', subject: 'swine-clinic', title: 'สรุปปลายภาค Swine รุ่นพี่',
    match: /สรุปปลายภาค Swine รุ่นพี่/,
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'swine-final-recall-vet78', subject: 'swine-clinic', title: 'สรุปรวมข้อสอบปลายภาค Swine Vet 78',
    match: /สรุปรวมข้อสอบปลายภาค Swine Vet 78/,
    editions: [{ id: '2p', pages: 2 }],
  },
  {
    slug: 'swine-final-handwritten-vet83', subject: 'swine-clinic', title: 'swine med final ฉบับเขียนมือ Vet 83',
    match: /swine med final ฉบับเขียนมือ Vet 83/,
    editions: [{ id: '26p', pages: 26 }],
  },
  // Swine Med Final.pdf and its starred copy: 25 pages each, same pages.
  {
    slug: 'swine-med-final-chat', subject: 'swine-clinic', title: 'Swine Med Final',
    match: /\bSwine Med Final\b/,
    editions: [{ id: '25p', pages: 25 }],
  },
  // Aj. Roongtham's 2024 decks, the ones the Vet 84 folder marked.
  {
    slug: 'swine-roongtham-deck6-2024', subject: 'swine-clinic', title: 'deck 6 (Roongtham, 2024)',
    match: /deck 6 \(Roongtham, 2024\)/,
    editions: [{ id: '85p', pages: 85 }],
  },
  {
    slug: 'swine-roongtham-deck65-csf', subject: 'swine-clinic', title: 'CSF supplement deck 6.5 (Roongtham)',
    match: /CSF supplement deck 6\.5 \(Roongtham\)/,
    editions: [{ id: '7p', pages: 7 }],
  },
  {
    slug: 'swine-roongtham-deck7-2024', subject: 'swine-clinic', title: 'ASF deck 7 (Roongtham, 2024)',
    match: /deck 7 \(Roongtham, 2024\)/,
    editions: [{ id: '78p', pages: 78 }],
  },
  // Aj. Pornchalit's and Aj. Suphot's decks as the Vet 84 folder holds them (2020-2024 editions).
  {
    slug: 'swine-pornchalit-deck1-2024', subject: 'swine-clinic', title: 'Swine Medicine lecture note, deck 1 (Pornchalit, 2024)',
    match: /deck 1 \(Pornchalit, 2024\)/,
    editions: [{ id: '335p', pages: 335 }],
  },
  {
    slug: 'swine-suphot-deck2-2024', subject: 'swine-clinic', title: 'Swine Enteric Diseases, deck 2 (Suphot, 2024)',
    match: /deck 2 \(Suphot, 2024\)/,
    editions: [{ id: '131p', pages: 131 }],
  },
  {
    slug: 'swine-fmd-deck3-2020', subject: 'swine-clinic', title: 'FMD swine med, deck 3 (2020)',
    match: /FMD swine med, deck 3 \(2020\)/,
    editions: [{ id: '40p', pages: 40 }],
  },
  {
    slug: 'swine-suphot-deck4-pcv2-2021', subject: 'swine-clinic', title: 'PCV2, deck 4 (Suphot, 2021)',
    match: /deck 4 \(Suphot, 2021\)/,
    editions: [{ id: '27p', pages: 27 }],
  },
  // Vet 81's annotated summary of the Pornchalit and Suphot parts; it marks which items Vet 81 sat.
  {
    slug: 'swine-med-pa-vet81', subject: 'swine-clinic', title: 'SWINE MEDICINE PA (Vet 81 annotated copy)',
    match: /SWINE MEDICINE PA\b/,
    editions: [{ id: '35p', pages: 35 }],
  },
  // Vet 84's Pornchalit question, photographed from the exam Google Form.
  {
    slug: 'swine-final-gform-vet84', subject: 'swine-clinic', title: 'Google Form ปลายภาค Swine ส่วนพรชลิต Vet 84',
    match: /Google Form ปลายภาค Swine ส่วนพรชลิต Vet 84/,
    editions: [{ id: '3p', pages: 3 }],
  },
  // Kimchi85's Vet 85 final recall: p.2 Aj. Suphot's essays, p.3 Aj. Roongtham's written items.
  {
    slug: 'swine-final-recall-vet85', subject: 'swine-clinic', title: 'หมูกระทุตุ๊ต๊ะ ไฟนอล',
    match: /หมูกระทุตุ๊ต๊ะ ไฟนอล/,
    editions: [{ id: '3p', pages: 3 }],
  },
  // The Vet 84 folder's 3-page mind maps of JE, Nipah, greasy pig, pox and blood parasites (cohort not named).
  {
    slug: 'swine-greasypig-mindmaps', subject: 'swine-clinic', title: 'Greasy Pig, ฝีดาษ, พยาธิเม็ดเลือด',
    match: /ไฟล์ Greasy Pig, ฝีดาษ, พยาธิเม็ดเลือด/,
    editions: [{ id: '3p', pages: 3 }],
  },
  // อ.สุพจน์'s 2569 trichinosis and trypanosomiasis deck (library, 15 pages).
  {
    slug: 'swine-trichinosis-2569', subject: 'swine-clinic', title: 'โรคทริคิโนซิส (Trichinosis)',
    match: /โรคทริคิโนซิส \(Trichinosis\)/,
    editions: [{ id: '15p', pages: 15 }],
  },
  // อ.รุ่งธรรม's 2569 deck for the 6 Nov class (JE, Nipah, greasy pig, Mycoplasma suis, pseudorabies, CSF), MyCourseVille 2026/1, 87 pages.
  {
    slug: 'swine-rk-2569', subject: 'swine-clinic', title: 'RK Slide - 6 November',
    match: /RK Slide - 6 November/,
    editions: [{ id: '87p', pages: 87 }],
  },
  // The 2024 Swine Medicine lecture note in the library (335 pages); the 9 Oct 2026 control and diagnosis class teaches from it.
  {
    slug: 'swine-lecture-note-2024', subject: 'swine-clinic', title: 'Lecture note: Swine Medicine 2024',
    match: /Lecture note:? Swine Medicine 2024/i,
    editions: [{ id: '335p', pages: 335 }],
  },
  // Kimchii #85 notes; 18 of its pages are pages of Aqua Med Mid 86.
  {
    slug: 'aquatic-med-mid86-kimchii', subject: 'aquatic-clinic', title: 'AQUATIC MED MID 86 🏅',
    match: /AQUATIC MED MID 86/,
    editions: [{ id: '32p', pages: 32 }],
  },
  {
    slug: 'mod-aquatic-mid-tj', subject: 'aquatic-clinic', title: 'Mod Aquatic med Mid TJ',
    match: /\bMod Aquatic med Mid TJ\b|\bTJ86 \(Mod\)/,
    editions: [{ id: '14p', pages: 14 }],
  },
  // The 69-page copy Palm sent on 24 ก.ย. 2569: its pages 1-3 are the 13-page copy's, a new page 4
  // shifts the rest by one, and pages 14-29 and 31-69 are new.
  {
    slug: 'zoonosis-mid86-69p', subject: 'zoonoses', title: 'Zoonosis Mid 86(1)',
    match: /\bZoonosis Mid 86\(1\)/,
    editions: [{ id: '69p', pages: 69 }],
  },
  {
    slug: 'zoonosis-mid-tj86', subject: 'zoonoses', title: 'Zoonosis mid TJ',
    match: /\bZoonosis mid TJ\b|\bTJ86 \(Zoonosis/,
    editions: [{ id: '33p', pages: 33 }],
  },
  // Kimchii #85's 37-page 🏅 copy Palm sent on 24 ก.ย. 2569: pages 2-10, 12, 14 and 22 are pages of
  // Zoonosis Mid 86(1); the rest are the handwritten helminth and protozoa notes and deck covers.
  {
    slug: 'zoonoses-mid86-medal', subject: 'zoonoses', title: 'ZOONOSES MID 86 🏅',
    match: /\bZOONOSES MID 86\b/,
    editions: [{ id: '37p', pages: 37 }],
  },
  {
    slug: 'zoonoses-outbreak-deck', subject: 'zoonoses', title: 'lessons from the field_outbreak investigation of zoonotic diseases',
    match: /lessons from the field_outbreak investigation/i,
    editions: [{ id: '66p', pages: 66 }],
  },
  // One Health and Zoonoses FINAL sources, 31 ต.ค. 2569: the 2569 library decks by their titles, the 2024 decks and the seniors' files.
  // Since 25 Nov 2026 the library shelves the 2569 One Health decks under the titles printed on their first pages; the
  // patterns below take those whole (anchored), so no row's free text reaches them that way.
  {
    slug: 'oh-amr-2569', subject: 'one-health', title: "One health AMR",
    match: /One health AMR(?! deck 2024)|^Understanding and addressing AMR from One Health Perspective$/i,
    editions: [{ id: '35p', pages: 35 }],
  },
  {
    slug: 'oh-foodborne-2569', subject: 'one-health', title: "One Health approach to combat foodborne diseases",
    match: /One Health approach to combat foodborne diseases(?! deck 2024)/i,
    editions: [{ id: '32p', pages: 32 }],
  },
  {
    slug: 'oh-env-risks-1-2569', subject: 'one-health', title: "One Health approach to address environmental health risks I_21 Oct 26 (WT)",
    match: /One Health approach to address environmental health risks I(?!I| \(carcinogen\))/i,
    editions: [{ id: '13p', pages: 13 }],
  },
  {
    slug: 'oh-env-risks-2-2569', subject: 'one-health', title: "One Health approach to address environmental health risks II_28 Oct 26 (WT)",
    match: /One Health approach to address environmental health risks II(?! \(mutagen\))/i,
    editions: [{ id: '20p', pages: 20 }],
  },
  {
    slug: 'oh-risk-analysis-2569', subject: 'one-health', title: "Animal & Human Health Risk Analysis (Present)",
    match: /Animal & Human Health Risk Analysis \(Present\)|^Animal and Human Health Risk Analysis$/i,
    editions: [{ id: '34p', pages: 34 }],
  },
  {
    slug: 'oh-gmo-2569', subject: 'one-health', title: "One Health perspective of food and feed GMOs (4 พ.ย. 69)",
    match: /One Health perspective of food and feed GMOs \(4 พ\.ย\. 69\)|^One Health Perspective on Food and Feed GMOs$/i,
    editions: [{ id: '21p', pages: 21 }],
  },
  // The 11 Nov 2569 livestock waste lecture. Rows cite its file name, OHVPH_SP_E4; since 25 Nov 2026 the library
  // shelves it under the title on its first page, matched whole so no row's free text can reach it that way.
  {
    slug: 'oh-livestock-waste-2569', subject: 'one-health', title: "OHVPH_SP_E4 (livestock waste management, 11 พ.ย. 69)",
    match: /OHVPH_SP_E4|^One Health approach for livestock waste management$/,
    editions: [{ id: '56p', pages: 56 }],
  },
  {
    slug: 'oh-foodborne-2024', subject: 'one-health', title: "One Health approach to combat foodborne diseases (deck 2024)",
    match: /One health approach to combat foodborne diseases deck 2024/i,
    editions: [{ id: '21p', pages: 21 }],
  },
  {
    slug: 'oh-livestock-waste-2024', subject: 'one-health', title: "One Health approach for livestock waste management (deck 2024, starred copy)",
    match: /One Health approach for livestock waste management deck 2024|สไลด์ Livestock waste management ปี 2567 ที่รุ่นพี่ Vet 84 ติดดาวไว้/i,
    editions: [{ id: '56p', pages: 56 }],
  },
  {
    slug: 'oh-env-risks-1-2024', subject: 'one-health', title: "One Health approach to address environmental health risks I (deck 2024)",
    match: /One Health approach to address environmental health risks I \(carcinogen\) deck 2024/i,
    editions: [{ id: '29p', pages: 29 }],
  },
  {
    slug: 'oh-env-risks-2-2024', subject: 'one-health', title: "One Health approach to address environmental health risks II (deck 2024)",
    match: /One Health approach to address environmental health risks II \(mutagen\) deck 2024|สไลด์ Environmental health risks II ปี 2567 ที่มีโน้ตของรุ่นพี่/i,
    editions: [{ id: '34p', pages: 34 }],
  },
  {
    slug: 'oh-gmo-2024', subject: 'one-health', title: "One Health perspective of food and feed GMOs (deck 2024)",
    match: /One Health perspective of food and feed GMOs deck 2024/i,
    editions: [{ id: '27p', pages: 27 }],
  },
  {
    slug: 'oh-risk-analysis-2024', subject: 'one-health', title: "Animal and Human Health Risk Analysis (deck 2024)",
    match: /Animal and Human Health Risk Analysis deck 2024/i,
    editions: [{ id: '34p', pages: 34 }],
  },
  {
    slug: 'oh-amr-2024', subject: 'one-health', title: "One health AMR (deck 2024, Vet 84 copy)",
    match: /One health AMR deck 2024/i,
    editions: [{ id: '46p', pages: 46 }],
  },
  {
    slug: 'oh-final-summary-vet83', subject: 'one-health', title: "One Health final (Vet 83 summary)",
    match: /สรุปปลายภาค One Health ของรุ่นพี่ Vet 83/i,
    editions: [{ id: '15p', pages: 15 }],
  },
  {
    slug: 'oh-final-review-vet82', subject: 'one-health', title: "ไฟนอลวันเฮ้ว (รีวิว 82)",
    match: /รีวิวข้อสอบปลายภาค One Health รุ่น Vet 82/i,
    editions: [{ id: '16p', pages: 16 }],
  },
  {
    slug: 'oh-final-recall-notebook', subject: 'one-health', title: "สมุดบันทึกข้อสอบปลายภาค One Health ฉบับภาพถ่าย",
    match: /สมุดบันทึกข้อสอบปลายภาค One Health ฉบับภาพถ่าย/i,
    editions: [{ id: '2p', pages: 2 }],
  },
  {
    slug: 'zoo-bacterial-2569', subject: 'zoonoses', title: "Bacterial Zoonoses",
    match: /Bacterial Zoonoses(?! deck 2024| ของรุ่น)/i,
    editions: [{ id: '120p', pages: 120 }],
  },
  {
    slug: 'zoo-ebola-nipah-2569', subject: 'zoonoses', title: "4. Ebola and Nipah",
    match: /Ebola and Nipah(?! deck 2024)/i,
    editions: [{ id: '21p', pages: 21 }],
  },
  {
    slug: 'zoo-helminthic-2569', subject: 'zoonoses', title: "Helminthic Zoonoses",
    match: /Helminthic Zoonoses(?! deck 2024)/i,
    editions: [{ id: '79p', pages: 79 }],
  },
  {
    slug: 'zoo-mycoses-present-2569', subject: 'zoonoses', title: "Mycozoonoses Present",
    match: /Mycozoonoses Present(?! deck 2024)|^Mycozoonoses$/i,
    editions: [{ id: '87p', pages: 87 }],
  },
  {
    slug: 'zoo-mycoses-reading-2569', subject: 'zoonoses', title: "Mycozoonoses Reading Material",
    match: /Mycozoonoses Reading Material(?! deck 2024)|^โรคติดต่อจากสัตว์สู่คนสาเหตุจากเชื้อราและยีสต์$/i,
    editions: [{ id: '30p', pages: 30 }],
  },
  {
    slug: 'zoo-protozoal-2569', subject: 'zoonoses', title: "Protozoal zoonoses (Dr. Woraporn)",
    match: /Protozoal zoonoses \(Dr\. Woraporn\)(?! deck 2024)/i,
    editions: [{ id: '26p', pages: 26 }],
  },
  {
    slug: 'zoo-rickettsia-2569', subject: 'zoonoses', title: "Rickettsia zoonosis",
    match: /Rickettsia zoonosis(?! deck 2024)/i,
    editions: [{ id: '49p', pages: 49 }],
  },
  {
    slug: 'zoo-vector-borne-viral-2569', subject: 'zoonoses', title: "vector borne viral zoonosis",
    match: /vector borne viral zoonosis(?! deck 2024)/i,
    editions: [{ id: '40p', pages: 40 }],
  },
  {
    slug: 'zoo-outbreak-2569', subject: 'zoonoses', title: "lessons from field outbreak investigation",
    match: /lessons from field outbreak investigation(?! deck 2024)/i,
    editions: [{ id: '65p', pages: 65 }],
  },
  {
    slug: 'zoo-oh-foodborne-2569', subject: 'zoonoses', title: "One Health approach to combat foodborne diseases",
    match: /One Health approach to combat foodborne diseases(?! deck 2024)/i,
    editions: [{ id: '32p', pages: 32 }],
  },
  {
    slug: 'zoo-eid-wildlife-2024', subject: 'zoonoses', title: "Emerging Zoonotic Diseases and Wildlife (deck 2024)",
    match: /Emerging Zoonotic Diseases and Wildlife deck 2024/i,
    editions: [{ id: '86p', pages: 86 }],
  },
  {
    slug: 'zoo-epi-approach-2024', subject: 'zoonoses', title: "Epidemiological approach to zoonoses (deck 2024)",
    match: /Epidemiological approach to zoonoses deck 2024/i,
    editions: [{ id: '53p', pages: 53 }],
  },
  {
    slug: 'zoo-prion-2024', subject: 'zoonoses', title: "Prion Diseases (deck 2024)",
    match: /Prion diseases Zoonoses deck 2024|^Prion Diseases \(ชุดปี 2567\)$/i,
    editions: [{ id: '32p', pages: 32 }],
  },
  {
    slug: 'zoo-final-summary-vet85', subject: 'zoonoses', title: "ซูสุขติ (Final)",
    match: /สรุปปลายภาค Zoonoses ของรุ่น 85/i,
    editions: [{ id: '18p', pages: 18 }],
  },
  {
    slug: 'zoo-final-pack-vet86', subject: 'zoonoses', title: "ชุดเตรียมสอบ Zoonoses ปลายภาคของรุ่น 86",
    match: /ชุดเตรียมสอบ Zoonoses ปลายภาคของรุ่น 86/i,
    editions: [
      { id: '24p', pages: 24 },
      // A second copy of 32 pages with its own page numbers.
      { id: '32p', pages: 32 },
    ],
  },
  {
    slug: 'zoo-mid-summary-vet83', subject: 'zoonoses', title: "zoonoses mid (Vet 83 summary)",
    match: /สรุปกลางภาค Zoonoses ของรุ่น 83/i,
    editions: [{ id: '12p', pages: 12 }],
  },
  {
    slug: 'zoo-prep-guide-z', subject: 'zoonoses', title: "Z (คู่มือเตรียมสอบ Zoonoses ของรุ่นก่อน)",
    match: /คู่มือเตรียมสอบ Zoonoses ของรุ่นก่อน|ไฟล์สรุปแนวข้อสอบ Z/i,
    editions: [{ id: '5p', pages: 5 }],
  },
  {
    slug: 'zoo-midterm-records', subject: 'zoonoses', title: "MIDTERM ZOONOSES (แฟ้มรวมบันทึกข้อสอบ Zoonoses ของรุ่น 84)",
    match: /แฟ้มรวมบันทึกข้อสอบ Zoonoses ของรุ่น 84|ไฟล์บันทึกข้อสอบ MIDTERM ZOONOSES/i,
    editions: [{ id: '12p', pages: 12 }],
  },
  {
    slug: 'zoo-final-screens-vet82', subject: 'zoonoses', title: "Zoonosis Final 82 (ภาพหน้าจอข้อสอบปลายภาค)",
    match: /ภาพหน้าจอข้อสอบปลายภาค Zoonoses ของรุ่น 82/i,
    editions: [{ id: '79p', pages: 79 }],
  },
  {
    slug: 'zoo-online-quiz-screens', subject: 'zoonoses', title: "ไฟล์รวมภาพหน้าจอ Blackboard วิชา Zoonoses (มีพาร์ท bacterial)",
    match: /แฟ้มภาพหน้าจอข้อสอบออนไลน์ Zoonoses ที่รุ่น 84 รวบรวม|ไฟล์รวมภาพหน้าจอ Blackboard วิชา Zoonoses \(มีพาร์ท bacterial\)/i,
    editions: [{ id: '97p', pages: 97 }],
  },
  {
    slug: 'zoo-myco-handwritten', subject: 'zoonoses', title: "บันทึกข้อสอบ Mycozoonosis ที่จดด้วยลายมือ",
    match: /บันทึกข้อสอบ Mycozoonosis ที่จดด้วยลายมือ/i,
    editions: [{ id: '1p', pages: 1 }],
  },
  {
    slug: 'zoo-ticked-notebook-vet83', subject: 'zoonoses', title: "Zoonosis (สมุดสรุปของรุ่น 83 ที่รุ่น 84 ติ๊กต่อ)",
    match: /สมุดสรุปของรุ่น 83 ที่รุ่น 84 ติ๊กต่อ/i,
    editions: [{ id: '16p', pages: 16 }],
  },
  {
    slug: 'zoo-printed-summary', subject: 'zoonoses', title: "ซู (สรุป Zoonoses แบบพิมพ์)",
    match: /สรุป Zoonoses แบบพิมพ์/i,
    editions: [{ id: '3p', pages: 3 }],
  },
  {
    slug: 'zoo-bacterial-map', subject: 'zoonoses', title: "Bacterial Zoonoses (แผนผังสรุปในแฟ้มของรุ่น 84)",
    match: /แผนผังสรุป Bacterial zoonoses ของรุ่น 84/i,
    editions: [{ id: '3p', pages: 3 }],
  },
  {
    slug: 'zoo-mid-map', subject: 'zoonoses', title: "Map Zoonoses mid",
    match: /แผนผังสรุป Zoonoses mid ของรุ่น 84/i,
    editions: [{ id: '20p', pages: 20 }],
  },
  {
    slug: 'zoo-compiled-summary-1', subject: 'zoonoses', title: "สรุปรวม Zoonoses (1)",
    match: /ไฟล์สรุปรวม Zoonoses \(1\)/i,
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'zoo-epi-summary-vet80', subject: 'zoonoses', title: "zoonoses (สรุปบทเรียนของ Vet 80, ไฟล์ -zoonoses)",
    match: /สรุปบทเรียน Epidemiological approach to zoonoses ของ Vet 80|สรุปบทเรียน Zoonoses ของ Vet 80 \(ไฟล์ -zoonoses\)/i,
    editions: [{ id: '10p', pages: 10 }],
  },
  // Zoonoses final, marked points (5.247.0): the 2569 prion and epidemiology handouts, and the Vet 84 copies of
  // the 2567 bacterial and mycoses decks whose marks the questions record.
  {
    slug: 'zoo-prion-2569', subject: 'zoonoses', title: "Prion Diseases",
    match: /Prion Diseases 2569|^Prion Diseases$/i,
    editions: [{ id: '40p', pages: 40 }],
  },
  {
    slug: 'zoo-epi-2569', subject: 'zoonoses', title: "Zoonoses Epidem",
    match: /Zoonoses Epidem 2569|^Epidemiological approach to zoonoses$/i,
    editions: [{ id: '53p', pages: 53 }],
  },
  {
    slug: 'zoo-eid-wildlife-2569', subject: 'zoonoses', title: "Wildlife and Emergence of Zoonotic Diseases",
    match: /Wildlife and Emergence of Zoonotic Diseases 2569|^Wildlife and Emergence of Zoonotic Diseases$/i,
    editions: [{ id: '81p', pages: 81 }],
  },
  {
    slug: 'zoo-bacterial-2567-vet84', subject: 'zoonoses', title: "Bacterial Zoonoses 2567 (the Vet 84 copy)",
    match: /สไลด์ Bacterial_Zoonoses ชุดปี 2567 ของรุ่น 84/i,
    editions: [{ id: '118p', pages: 118 }],
  },
  {
    slug: 'zoo-mycoses-2567-vet84', subject: 'zoonoses', title: "Z_Mycoses_3_Present 2567 (the Vet 84 copy)",
    match: /สไลด์ Z_Mycoses_3_Present ชุดปี 2567 ของรุ่น 84/i,
    editions: [{ id: '87p', pages: 87 }],
  },
  // Equine Repro 2569 decks the final items cite, 31 ต.ค. 2569.
  {
    slug: 'eqrepro-stallion-anatomy-2569', subject: 'equine-repro', title: "Lecture 8 9 Anatomy function and clinical exam stallion",
    match: /Lecture 8 9 Anatomy function and clinical exam stallion/i,
    editions: [{ id: '24p', pages: 24 }],
  },
  {
    slug: 'eqrepro-stallion-infect-2569', subject: 'equine-repro', title: "Infertility_infectious disease stallion",
    match: /Infertility_infectious disease stallion/i,
    editions: [{ id: '40p', pages: 40 }],
  },
  {
    slug: 'eqrepro-female-infertility-2569', subject: 'equine-repro', title: "lecture 5 and 6 (infertility and disease female horse)",
    match: /lecture 5 and 6 \(infertility and disease female horse\)/i,
    editions: [{ id: '66p', pages: 66 }],
  },
  // Equine Repro final, marked points (5.254.0): the 2569 decks the new rows cite and the seniors' marked copies.
  // the 15 Oct 2569 deck (library), 30 pages.
  {
    slug: 'eqrepro-ai-2569', subject: 'equine-repro', title: "Artificial insemination (2569)",
    match: /Artificial insemination \(2569\)/,
    editions: [{ id: '30p', pages: 30 }],
  },
  // the 1 Oct 2569 deck (library), 41 pages.
  {
    slug: 'eqrepro-endometritis-2569', subject: 'equine-repro', title: "Lecture 7 Endometritis in mare (2569)",
    match: /Lecture 7 Endometritis in mare \(2569\)/,
    editions: [{ id: '41p', pages: 41 }],
  },
  // the 29 Oct 2569 deck (library), 30 pages.
  {
    slug: 'eqrepro-surgery-2569', subject: 'equine-repro', title: "Equine reproductive surgery (2569)",
    match: /Equine reproductive surgery \(2569\)/,
    editions: [{ id: '30p', pages: 30 }],
  },
  // the 29 Oct 2569 deck (library), 40 pages.
  {
    slug: 'eqrepro-pregnancy-2569', subject: 'equine-repro', title: "Equine pregnancy and neonatal care (2569)",
    match: /Equine pregnancy and neonatal care \(2569\)/,
    editions: [{ id: '40p', pages: 40 }],
  },
  // Vet 84 folder, final: the 2024 deck with a Vet 84 student's notes and highlights, 24 pages.
  {
    slug: 'eqrepro-male-2024-vet84', subject: 'equine-repro', title: "male reproductive organ_functions (Vet 84 annotated)",
    match: /male reproductive organ_functions \(Vet 84 annotated\)/,
    editions: [{ id: '24p', pages: 24 }],
  },
  // Vet 84 folder, final: the 2024 deck with a Vet 84 student's notes and highlights, 33 pages.
  {
    slug: 'eqrepro-ai-2024-vet84', subject: 'equine-repro', title: "artificial insemination (Vet 84 annotated)",
    match: /artificial insemination \(Vet 84 annotated\)/,
    editions: [{ id: '33p', pages: 33 }],
  },
  // Vet 84 folder, final: the 2024 deck with a Vet 84 student's notes and highlights, 28 pages.
  {
    slug: 'eqrepro-stallion-infect-2024-vet84', subject: 'equine-repro', title: "reproductive infectious diseases in stallion 2024 (Vet 84 annotated)",
    match: /reproductive infectious diseases in stallion 2024 \(Vet 84 annotated\)/,
    editions: [{ id: '28p', pages: 28 }],
  },
  // Vet 84 folder, final: the 2024 deck with a Vet 84 student's notes and highlights, 24 pages.
  {
    slug: 'eqrepro-surgery-2024-vet84', subject: 'equine-repro', title: "equine reproductive surgery 2024 (Vet 84 annotated)",
    match: /equine reproductive surgery 2024 \(Vet 84 annotated\)/,
    editions: [{ id: '24p', pages: 24 }],
  },
  // Vet 84 folder, final: the 2024 deck with a Vet 84 student's notes and highlights, 38 pages.
  {
    slug: 'eqrepro-endometritis-2024-vet84', subject: 'equine-repro', title: "ENDOMETRITIS in MARE 2024 (Vet 84 annotated)",
    match: /ENDOMETRITIS in MARE 2024 \(Vet 84 annotated\)/,
    editions: [{ id: '38p', pages: 38 }],
  },
  // Vet 84 folder, final: the 2566 deck with a Vet 84 student's notes and highlights, 32 pages.
  {
    slug: 'eqrepro-pregnancy-2566-vet84', subject: 'equine-repro', title: "Pregnancy_parturition_horse_2566 (Vet 84 annotated)",
    match: /Pregnancy_parturition_horse_2566 \(Vet 84 annotated\)/,
    editions: [{ id: '32p', pages: 32 }],
  },
  // Vet 84 folder, final: the 2567 deck with a Vet 84 student's highlights, 21 pages.
  {
    slug: 'eqrepro-postpartum-2567-vet84', subject: 'equine-repro', title: "Postpartum_complication_horse_2567 (Vet 84 annotated)",
    match: /Postpartum_complication_horse_2567 \(Vet 84 annotated\)/,
    editions: [{ id: '21p', pages: 21 }],
  },
  // Vet 84 folder, final: Vet 79 mind maps with stars and notes added; its file name says the stars mark what was examined, 4 pages.
  {
    slug: 'eqrepro-k14-maps-vet84', subject: 'equine-repro', title: "K1-4 Final mind maps (Vet 84 folder)",
    match: /K1-4 Final mind maps \(Vet 84 folder\)/,
    editions: [{ id: '4p', pages: 4 }],
  },
  // Vet 84 folder, final: the clean copy of the Vet 79 mind maps, 6 pages.
  {
    slug: 'eqrepro-ts-maps-vet79', subject: 'equine-repro', title: "Repro horse มีของ TS (mind map Vet 79)",
    match: /Repro horse มีของ TS \(mind map Vet 79\)/,
    editions: [{ id: '6p', pages: 6 }],
  },
  // Vet 84 folder, final: a Vet 83 summary titled เขียน+[recall], 4 pages.
  {
    slug: 'eqrepro-final-summary-vet83', subject: 'equine-repro', title: "สรุปปลายภาค Equine Repro ของ Vet 83",
    match: /สรุปปลายภาค Equine Repro ของ Vet 83/,
    editions: [{ id: '4p', pages: 4 }],
  },
  // Vet 84 folder, final: a typed Vet 81 summary (page headers vet81), 14 pages.
  {
    slug: 'eqrepro-final-summary-vet81', subject: 'equine-repro', title: "สรุปปลายภาค Equine Repro ของ Vet 81",
    match: /สรุปปลายภาค Equine Repro ของ Vet 81/,
    editions: [{ id: '14p', pages: 14 }],
  },
  // Vet 85 folder: their final summary with pink stars, 7 pages.
  {
    slug: 'eqrepro-final-summary-vet85', subject: 'equine-repro', title: "สรุปปลายภาค Equine Repro ของ Vet 85",
    match: /สรุปปลายภาค Equine Repro ของ Vet 85|สรุปปลายภาครุ่น 85|สรุปรุ่น 85/,
    editions: [{ id: '7p', pages: 7 }],
  },
  // Aquatic Medicine FINAL sources, 31 ต.ค. 2569: the 2569 library decks by their titles, the 2024 decks and the seniors' files.
  {
    slug: 'aqua-industry-tech-2569', subject: 'aquatic-clinic', title: "Aquaculture Industry and Technology",
    match: /Aquaculture Industry and Technology(?! deck 2024)/i,
    editions: [{ id: '104p', pages: 104 }],
  },
  {
    slug: 'aqua-thailand-2569', subject: 'aquatic-clinic', title: "Aquaculture in Thailand",
    match: /Aquaculture in Thailand(?! deck 2024)/i,
    editions: [{ id: '64p', pages: 64 }],
  },
  {
    slug: 'aqua-aquarium-mgmt-2569', subject: 'aquatic-clinic', title: "Aquarium Management สรุปภาษาไทย (20 ต.ค. 69)",
    match: /Aquarium Management สรุปภาษาไทย \(20 ต\.ค\. 69\)/i,
    editions: [{ id: '57p', pages: 57 }],
  },
  // อ.วรญาณี's 3 Nov 2026 aquatic toxicology deck (library, 47 pages).
  {
    slug: 'aqua-toxicology-2569', subject: 'aquatic-clinic', title: 'Aquatic toxicology (3 พ.ย. 69)',
    match: /Aquatic toxicology \(3 พ\.ย\. 69\)/i,
    editions: [{ id: '47p', pages: 47 }],
  },
  {
    slug: 'aqua-marine-mammals-2569', subject: 'aquatic-clinic', title: "Conservation Aquatic Animal Management & Medicine: marine mammals (2026)",
    match: /Conservation Aquatic Animal Management & Medicine[_:] marine mammals \(2026\)/i,
    editions: [{ id: '110p', pages: 110 }],
  },
  // The 2569 fish and shrimp disease decks (library, 178 and 118 pages) and the shark slides the aquarium lecturer
  // taught from on 20 Oct 2026 (library, 63 pages; first given at a 2012 conference).
  {
    slug: 'aqua-fish-disease-2569', subject: 'aquatic-clinic', title: "Disease in fish culture",
    match: /Disease in fish culture(?! deck 2024)/,
    editions: [{ id: '178p', pages: 178 }],
  },
  {
    slug: 'aqua-shrimp-diseases-2569', subject: 'aquatic-clinic', title: "Diseases in shrimp culture",
    match: /Diseases in shrimp culture|^Shrimp Diseases$/,
    editions: [{ id: '118p', pages: 118 }],
  },
  // The 17 Nov 2026 biosecurity session has no recording; its deck is in the library (31 pages).
  {
    slug: 'aqua-biosecurity-2569', subject: 'aquatic-clinic', title: "Biosecurity & Disease Control in Aquaculture",
    match: /Biosecurity & Disease Control in Aquaculture/,
    editions: [{ id: '31p', pages: 31 }],
  },
  {
    slug: 'aqua-shark-problems-2012', subject: 'aquatic-clinic', title: "ปัญหาของฉลามในอควาเรียม (Shark problems in Aquaria)",
    match: /ปัญหาของฉลามในอควาเรียม \(Shark problems in Aquaria\)/,
    editions: [{ id: '63p', pages: 63 }],
  },
  {
    slug: 'aqua-epidemic-act-2569', subject: 'aquatic-clinic', title: "โรคระบาดในสัตว์น้ำตาม พ.ร.บ. โรคระบาดสัตว์ 2558 (เอกสารเสริม)",
    match: /โรคระบาดในสัตว์น้ำตาม พ\.ร\.บ\. โรคระบาดสัตว์ 2558 \(เอกสารเสริม\)(?! deck 2024)/i,
    editions: [{ id: '10p', pages: 10 }],
  },
  {
    slug: 'aqua-organizations-2024', subject: 'aquatic-clinic', title: "หน่วยงานและองค์กรที่เกี่ยวข้องกับการควบคุมโรคระบาดสัตว์น้ำ (deck 2024)",
    match: /หน่วยงานและองค์กรที่เกี่ยวข้องกับการควบคุมโรคระบาดสัตว์น้ำ deck 2024/i,
    editions: [{ id: '52p', pages: 52 }],
  },
  {
    slug: 'aqua-organizations-2569', subject: 'aquatic-clinic', title: "หน่วยงานและองค์กรที่เกี่ยวข้องกับการควบคุมโรคระบาดสัตว์น้ำ (10 พ.ย. 69)",
    match: /หน่วยงานและองค์กรที่เกี่ยวข้องกับการควบคุมโรคระบาดสัตว์น้ำ 2569/i,
    editions: [{ id: '53p', pages: 53 }],
  },
  {
    slug: 'aqua-shrimp-bio-immuno-2024', subject: 'aquatic-clinic', title: "Shrimp biology and fish immunology (deck 2024)",
    match: /Shrimp biology and fish immunology deck 2024/i,
    editions: [{ id: '133p', pages: 133 }],
  },
  {
    slug: 'aqua-fish-disease-2024', subject: 'aquatic-clinic', title: "Disease in Fish Culture (deck 2024)",
    match: /Disease in Fish Culture deck 2024/i,
    editions: [{ id: '168p', pages: 168 }],
  },
  {
    slug: 'aqua-shrimp-diseases-2024', subject: 'aquatic-clinic', title: "Shrimp Diseases (deck 2024)",
    match: /Shrimp Diseases deck 2024/i,
    editions: [{ id: '80p', pages: 80 }],
  },
  {
    slug: 'aqua-shrimp-diseases2-2024', subject: 'aquatic-clinic', title: "Shrimp Diseases 2 and biosecurity (deck 2024)",
    match: /Shrimp Diseases 2 and biosecurity deck 2024/i,
    editions: [{ id: '70p', pages: 70 }],
  },
  {
    slug: 'aqua-organization-pool-vet84', subject: 'aquatic-clinic', title: "ข้อสอบ Aquatic Organization VET84",
    match: /คลังข้อสอบพาร์ทหน่วยงานและองค์กรของ Vet 84/i,
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'aqua-organization-key-vet84', subject: 'aquatic-clinic', title: "เฉลย ข้อสอบ Aquatic Organization VET84",
    match: /เฉลย ข้อสอบ Aquatic Organization VET84|(?<=หน่วยงานและองค์กรของ Vet 84 หน้า \d+ ข้อ \d+ )คีย์จากไฟล์เฉลย/i,
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'aqua-final-summary-vet85', subject: 'aquatic-clinic', title: "ปลาสามชั้นคั่วพริกเกลือ (สรุปปลายภาค Aquatic Med ของ Vet 85)",
    match: /สรุปปลายภาค Aquatic Med Vet 85/i,
    editions: [{ id: '23p', pages: 23 }],
  },
  {
    slug: 'juris-mid-recall-vet85-86', subject: 'vet-juris', title: "Midterm pp's JURIS ETH WELFARE (บันทึกข้อสอบกลางภาคของ Vet 85 ที่ Vet 86 ทำเครื่องหมายต่อ)",
    match: /บันทึกข้อสอบกลางภาค Vet Juris ของ Vet 85 ที่ Vet 86 ทำเครื่องหมายต่อ/,
    editions: [{ id: '11p', pages: 11 }],
  },
  {
    slug: 'juris-mid-retype-key-vet86', subject: 'vet-juris', title: 'Juris midterm ฉบับพิมพ์ใหม่ของ Vet 86 พร้อมเฉลย',
    match: /ฉบับพิมพ์ใหม่ของ Vet 86 พร้อมเฉลย/,
    editions: [{ id: '13p', pages: 13 }],
  },
  {
    slug: 'juris-vet-practice-act-2568', subject: 'vet-juris', title: 'พระราชบัญญัติวิชาชีพการสัตวแพทย์และกฎหมายที่เกี่ยวข้อง (2568)',
    match: /พระราชบัญญัติวิชาชีพการสัตวแพทย์และกฎหมายที่เกี่ยวข้อง deck 2568/,
    editions: [{ id: '58p', pages: 58 }],
  },
  {
    slug: 'juris-welfare-week1-2568', subject: 'vet-juris', title: 'Welfare week 1 (2568)',
    match: /Animal welfare week 1 deck 2568/,
    editions: [{ id: '72p', pages: 72 }],
  },
  {
    slug: 'juris-welfare-week2-2568', subject: 'vet-juris', title: 'Animal welfare week 2 (2568)',
    match: /Animal welfare week 2 deck 2568/,
    editions: [{ id: '89p', pages: 89 }],
  },
  {
    slug: 'juris-ethics-2568', subject: 'vet-juris', title: 'จรรยาบรรณของวิชาชีพการสัตวแพทย์ (2568)',
    match: /จรรยาบรรณของวิชาชีพการสัตวแพทย์ deck 2568/,
    editions: [{ id: '63p', pages: 63 }],
  },
  {
    slug: 'aqua-final-screens', subject: 'aquatic-clinic', title: "Aqua (2) (2) (ภาพหน้าจอข้อสอบออนไลน์ Final วิชา Aquatic Animal Medicine part สัตว์น้ำเศรษฐกิจ)",
    match: /ภาพหน้าจอข้อสอบออนไลน์ Final วิชา Aquatic Animal Medicine part สัตว์น้ำเศรษฐกิจ/i,
    editions: [{ id: '24p', pages: 24 }],
  },
  {
    slug: 'aqua-disease-maps-vet84', subject: 'aquatic-clinic', title: "ผังสรุปโรคปลาและโรคกุ้งที่ติดดาวในชุดไฟล์ Vet 84",
    match: /ผังสรุปโรคปลาและโรคกุ้ง Vet 84/i,
    editions: [{ id: '4p', pages: 4 }],
  },
  {
    slug: 'aqua-typed-summary-vet83', subject: 'aquatic-clinic', title: "Aquatic final (สรุปพิมพ์ Aquatic Med ของ Vet 83 ที่ Vet 84 ทำเครื่องหมายต่อ)",
    match: /สรุปพิมพ์ Aquatic Med Vet 83/i,
    editions: [{ id: '27p', pages: 27 }],
  },
  {
    slug: 'aqua-summary-vet83', subject: 'aquatic-clinic', title: "aquatic med (สรุป Aquatic Med ของ Vet 83)",
    match: /สรุป Aquatic Med Vet 83/i,
    editions: [{ id: '20p', pages: 20 }],
  },
  // Milk Hygiene & Meat Inspection FINAL sources, 31 ต.ค. 2569: the 2569 library decks by their titles, the 2024 decks and the seniors' files.
  {
    slug: 'mm-milk-industry-standard-2569', subject: 'milk-meat-hygiene', title: "5. Standard of milk industry and milk products SJ 2026",
    match: /5\. Standard of milk industry and milk products SJ 2026/i,
    editions: [{ id: '89p', pages: 89 }],
  },
  {
    slug: 'mm-milk-cleaning-2569', subject: 'milk-meat-hygiene', title: "7. Cleaning and disinfectants in milk collecting center and milk processing SJ 2026",
    match: /7\. Cleaning and disinfectants in milk collecting center and milk processing SJ 2026/i,
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'mm-meat-intro-2569', subject: 'milk-meat-hygiene', title: "MI_SP_E1.1",
    match: /MI_SP_E1\.1(?!\d| deck 2024)/i,
    editions: [{ id: '21p', pages: 21 }],
  },
  {
    slug: 'mm-meat-seafood-2569', subject: 'milk-meat-hygiene', title: "MI_SP_E1.2",
    match: /MI_SP_E1\.2(?!\d| deck 2024)/i,
    editions: [{ id: '64p', pages: 64 }],
  },
  {
    slug: 'mm-meat-micro-2569', subject: 'milk-meat-hygiene', title: "Microbiology of meat",
    match: /Microbiology of meat(?! deck 2024| ที่ตรวจคะแนนแล้ว| ชุดปี 2567| ที่ติดดาว)/i,
    editions: [{ id: '66p', pages: 66 }],
  },
  {
    slug: 'mm-meat-storage-2569', subject: 'milk-meat-hygiene', title: "Storage of meat and meat products",
    match: /Storage of meat and meat products(?! deck 2024)/i,
    editions: [{ id: '49p', pages: 49 }],
  },
  {
    slug: 'mm-meat-quality-2569', subject: 'milk-meat-hygiene', title: "Meat quality and wholesomeness",
    match: /Meat quality and wholesomeness(?! deck 2024| ชุดปี 2567)/i,
    editions: [{ id: '36p', pages: 36 }],
  },
  {
    slug: 'mm-meat-molecular-2569', subject: 'milk-meat-hygiene', title: "Use of molecular techniques for meat quality and authentication",
    match: /Use of molecular techniques for meat quality and authentication(?! deck 2024)/i,
    editions: [{ id: '33p', pages: 33 }],
  },
  {
    slug: 'mm-slaughter-2569', subject: 'milk-meat-hygiene', title: "MI_SP_E2",
    match: /MI_SP_E2(?!\d| deck 2024)/i,
    editions: [{ id: '52p', pages: 52 }],
  },
  {
    slug: 'mm-ante-post-mortem-2569', subject: 'milk-meat-hygiene', title: "MI_SP_E3",
    match: /MI_SP_E3(?!\d| deck 2024)/i,
    editions: [{ id: '75p', pages: 75 }],
  },
  {
    slug: 'mm-slaughter-2024', subject: 'milk-meat-hygiene', title: "Slaughterhouse: Production Facilities & Sanitary Practices (deck 2024)",
    match: /Slaughterhouse: Production Facilities & Sanitary Practices (?:deck 2024|ชุดปี 2567)|MeatHyg_E2SlaugtHygDes_67_1 deck 2024/i,
    editions: [{ id: '52p', pages: 52 }],
  },
  {
    slug: 'mm-ante-post-mortem-2024', subject: 'milk-meat-hygiene', title: "Antemortem & Postmortem Inspection (deck 2024)",
    match: /Antemortem & Postmortem Inspection (?:deck 2024|ชุดปี 2567)|MeatHyg_E3AmPmInspect_67_1 deck 2024/i,
    editions: [{ id: '75p', pages: 75 }],
  },
  {
    slug: 'mm-cutting-grading-2024', subject: 'milk-meat-hygiene', title: "Postmortem Changes & Factors, Meat Cutting & Grading (deck 2024)",
    match: /Postmortem Changes & Factors, Meat Cutting & Grading (?:deck 2024|ชุดปี 2567)|MeatHyg_E4PmChngCuttGrad_67_1 deck 2024/i,
    editions: [{ id: '93p', pages: 93 }],
  },
  {
    slug: 'mm-pest-control-2024', subject: 'milk-meat-hygiene', title: "Meat Hygiene: Pest Control (deck 2024)",
    match: /Meat Hygiene: Pest Control (?:deck 2024|ชุดปี 2567)|MH_2\.Pest_Control_\(Color\) deck 2024/i,
    editions: [{ id: '46p', pages: 46 }],
  },
  {
    slug: 'mm-egg-micro-2024', subject: 'milk-meat-hygiene', title: "Microbiology of the Avian Egg (deck 2024)",
    match: /Microbiology of the Avian Egg (?:deck 2024|ชุดปี 2567)/i,
    editions: [{ id: '33p', pages: 33 }],
  },
  {
    slug: 'mm-milk-final-screens', subject: 'milk-meat-hygiene', title: "Rum Hygiene Final (milk) (ภาพหน้าจอแบบทดสอบออนไลน์ปลายภาค Milk hygiene ในชุดไฟล์ Vet 84)",
    match: /บันทึกข้อสอบปลายภาค Milk hygiene แบบออนไลน์ \(ภาพหน้าจอ\) ในชุดไฟล์ Vet 84/i,
    editions: [{ id: '101p', pages: 101 }],
  },
  {
    slug: 'mm-meat-final-screens', subject: 'milk-meat-hygiene', title: "Meat hygiene final (ภาพหน้าจอแบบทดสอบออนไลน์ในชุดไฟล์ Vet 84)",
    match: /บันทึกข้อสอบปลายภาค Meat hygiene แบบออนไลน์ \(ภาพหน้าจอ\) ในชุดไฟล์ Vet 84/i,
    editions: [{ id: '55p', pages: 55 }],
  },
  {
    slug: 'mm-meat-final-typed-copy', subject: 'milk-meat-hygiene', title: "meat final2 (สำเนาพิมพ์ของข้อสอบปลายภาค Meat hygiene ในชุดไฟล์ Vet 84)",
    match: /สำเนาพิมพ์ของข้อสอบปลายภาค Meat hygiene ชุดเดียวกันในชุดไฟล์ Vet 84/i,
    editions: [{ id: '19p', pages: 19 }],
  },
  {
    slug: 'mm-meat-final-typed-key', subject: 'milk-meat-hygiene', title: "Meat hygiene final year 5/2 (ไฟล์เฉลยพิมพ์ในชุดไฟล์ Vet 84)",
    match: /ไฟล์เฉลยพิมพ์ Meat hygiene final year 5\/2 ในชุดไฟล์ Vet 84/i,
    editions: [{ id: '5p', pages: 5 }],
  },
  {
    slug: 'mm-meat-final-collage-vet84', subject: 'milk-meat-hygiene', title: "meat final (หน้ารวมภาพปลายภาค Meat hygiene ในชุดไฟล์ Vet 84)",
    match: /หน้ารวมภาพปลายภาค Meat hygiene ของชุดไฟล์ Vet 84/i,
    editions: [{ id: '4p', pages: 4 }],
  },
  {
    slug: 'mm-slaughter-cutting-starred-vet84', subject: 'milk-meat-hygiene', title: "สรุปบทเรียน slaughter, inspection และ cutting ที่ติดดาวในชุดไฟล์ Vet 84",
    match: /สรุปบทเรียน slaughter, inspection และ cutting ที่ติดดาวในชุดไฟล์ Vet 84/i,
    editions: [{ id: '108p', pages: 108 }],
  },
  {
    slug: 'mm-meat-mid-screens', subject: 'milk-meat-hygiene', title: "Meat hygiene mid (ภาพหน้าจอแบบทดสอบออนไลน์ในชุดไฟล์ Vet 84)",
    match: /บันทึกข้อสอบกลางภาค Meat แบบออนไลน์ \(ไม่ระบุรุ่น\) ในชุดไฟล์ Vet 84/i,
    editions: [{ id: '42p', pages: 42 }],
  },
  {
    slug: 'mm-meat-handwritten-summary-vet84', subject: 'milk-meat-hygiene', title: "สรุป (สรุปเขียนมือพร้อมบันทึกหลังสอบรุ่นก่อนในชุดไฟล์ Vet 84)",
    match: /สรุปเขียนมือของชุดไฟล์ Vet 84/i,
    editions: [{ id: '11p', pages: 11 }],
  },
  {
    slug: 'mm-meat-final-summary-vet85', subject: 'milk-meat-hygiene', title: "ซอยจุ๊ ver. สังคายนา (สรุปปลายภาค Meat hygiene ของ Vet 85)",
    match: /สรุปปลายภาค Meat(?: hygiene)? ของ Vet 85/i,
    editions: [{ id: '20p', pages: 20 }],
  },
  // The marked 2567 copies in the Vet 84 pack that the Milk & Meat marks questions cite in `verified`;
  // page counts read from the PDFs on 7 Nov 2569.
  {
    slug: 'mm-milk-cleaning-2024', subject: 'milk-meat-hygiene', title: "Cleaning and disinfectants in milk collecting center and milk processing (deck 2024, Vet 84 marked copy)",
    match: /สไลด์ Cleaning and disinfectants in milk collecting center and milk processing ชุดปี 2567/i, // 1 - _Cleaning_and_disinfectants_in_milk_collecting_center_and_milk_processing_SJ_2024.pdf
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'mm-meat-intro-2024', subject: 'milk-meat-hygiene', title: "Introduction to Meat Hygiene (deck 2024, Vet 84 marked copy)",
    match: /สไลด์ Introduction to Meat Hygiene ชุดปี 2567/i, // 2 - MeatHyg_E1.1Intro_SP_67_1.pdf
    editions: [{ id: '21p', pages: 21 }],
  },
  {
    slug: 'mm-meat-seafood-2024', subject: 'milk-meat-hygiene', title: "Seafood: Quality Changes & Spoilage, Seafood Toxins (deck 2024, Vet 84 marked copy)",
    match: /สไลด์ Seafood: Quality Changes & Spoilage, Seafood Toxins ชุดปี 2567/i, // 3 - MeatHyg_E1.2SeaFood_SP_67_1.pdf
    editions: [{ id: '64p', pages: 64 }],
  },
  {
    slug: 'mm-meat-micro-2024', subject: 'milk-meat-hygiene', title: "Microbiology of meat (deck 2567, Vet 84 marked copy)",
    match: /สไลด์ Microbiology of meat ชุดปี 2567/i, // 4 - Microbiology_of_Meat___Meat_Hygiene_2567.pdf
    editions: [{ id: '65p', pages: 65 }],
  },
  {
    slug: 'mm-meat-storage-2024', subject: 'milk-meat-hygiene', title: "Storage of meat & meat products (deck 2024, Vet 84 marked copy)",
    match: /สไลด์ Storage of meat & meat products ชุดปี 2567/i, // 5 - Revised 2023_storage of meat.pdf
    editions: [{ id: '49p', pages: 49 }],
  },
  {
    slug: 'mm-meat-quality-2024', subject: 'milk-meat-hygiene', title: "Meat quality and wholesomeness (deck 2024, Vet 84 marked copy)",
    match: /สไลด์ Meat quality and Wholesomeness ชุดปี 2567/i, // 6 - Revised 2023_Meat quality Wholesomeness.pdf
    editions: [{ id: '36p', pages: 36 }],
  },
  {
    slug: 'mm-meat-molecular-2024', subject: 'milk-meat-hygiene', title: "Application of molecular biology in meat science (deck 2024, Vet 84 marked copy)",
    match: /สไลด์ Application of molecular biology in meat science ชุดปี 2567/i, // 7 - Revised 2023_MoleinMeatSci.pdf
    editions: [{ id: '33p', pages: 33 }],
  },
  {
    slug: 'mm-milk-industry-standard-2024', subject: 'milk-meat-hygiene', title: "Standard of milk industry and milk products (deck 2024, Vet 84 marked copy)",
    match: /สไลด์ Standard of milk industry and milk products ชุดปี 2567/i, // 11 - _Standard_of_milk_industry_and_milk_products_SJ_2024.pdf (milk midterm folder)
    editions: [{ id: '94p', pages: 94 }],
  },
  {
    slug: 'mm-storage-quality-molecular-starred-vet84', subject: 'milk-meat-hygiene', title: "สรุปบทเรียน storage, meat quality และ molecular ที่ติดดาวในชุดไฟล์ Vet 84",
    match: /สรุปบทเรียน storage, meat quality และ molecular ที่ติดดาวในชุดไฟล์ Vet 84/i, // compilation sha c1f9a310
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'mm-meat-micro-starred-vet84', subject: 'milk-meat-hygiene', title: "สรุปแบบ mind map เรื่อง Microbiology of meat ที่ติดดาวในชุดไฟล์ Vet 84",
    match: /สรุปแบบ mind map เรื่อง Microbiology of meat ที่ติดดาวในชุดไฟล์ Vet 84/i, // compilation sha 98165bd1
    editions: [{ id: '17p', pages: 17 }],
  },
  {
    slug: 'mm-meat-final-mindmaps-vet84', subject: 'milk-meat-hygiene', title: "mind map ปลายภาค Meat ในชุดไฟล์ Vet 84",
    match: /mind map ปลายภาค Meat ในชุดไฟล์ Vet 84/i, // compilation sha 9fa01075
    editions: [{ id: '17p', pages: 17 }],
  },
  {
    slug: 'mm-milk-sj-summary-vet84', subject: 'milk-meat-hygiene', title: "สรุป mind map เรื่องนมของชุดไฟล์ Vet 84",
    match: /สรุป mind map เรื่องนมของชุดไฟล์ Vet 84/i, // compilation sha 4f1d37e8 (milk midterm folder)
    editions: [{ id: '7p', pages: 7 }],
  },
  // Avian Medicine FINAL sources, 1 พ.ย. 2569: the 2569 library decks by their titles, the 2024 decks and the seniors' files.
  {
    slug: 'avian-ae-adeno-salmo-2569', subject: 'avian-medicine', title: "AE Adeno Salmo Omphalitis Ascites Staph",
    match: /AE Adeno Salmo Omphalitis Ascites Staph(?! deck 2024)/i,
    editions: [{ id: '228p', pages: 228 }],
  },
  {
    slug: 'avian-campylobacter-2569', subject: 'avian-medicine', title: "Campylobacteriosis (3 พ.ย. 69)",
    match: /Campylobacteriosis \(3 พ\.ย\. 69\)/i,
    editions: [{ id: '17p', pages: 17 }],
  },
  {
    slug: 'avian-duck-goose-2569', subject: 'avian-medicine', title: "Duck RA DVE DVH DTMUV GP AI Yr5 2026",
    match: /Duck RA DVE DVH DTMUV GP AI Yr5 2026/i,
    editions: [{ id: '119p', pages: 119 }],
  },
  {
    slug: 'avian-fowl-cholera-2569', subject: 'avian-medicine', title: "Fowl cholera",
    match: /Fowl cholera(?! deck 2024)/i,
    editions: [{ id: '25p', pages: 25 }],
  },
  {
    slug: 'avian-histomoniasis-2569', subject: 'avian-medicine', title: "Histomoniasis (3 พ.ย. 69)",
    match: /Histomoniasis \(3 พ\.ย\. 69\)/i,
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'avian-listeriosis-2569', subject: 'avian-medicine', title: "Listeriosis (3 พ.ย. 69)",
    match: /Listeriosis \(3 พ\.ย\. 69\)/i,
    editions: [{ id: '13p', pages: 13 }],
  },
  {
    slug: 'avian-mycosis-2569', subject: 'avian-medicine', title: "Mycotic infections in poultry (27 ต.ค. 69)",
    match: /Mycotic infections in poultry \(27 ต\.ค\. 69\)/i,
    editions: [{ id: '60p', pages: 60 }],
  },
  {
    slug: 'avian-mycotoxicosis-2569', subject: 'avian-medicine', title: "Mycotoxicosis in poultry (27 ต.ค. 69)",
    match: /Mycotoxicosis in poultry \(27 ต\.ค\. 69\)/i,
    editions: [{ id: '77p', pages: 77 }],
  },
  {
    slug: 'avian-ort-2569', subject: 'avian-medicine', title: "Ornithobacteriosis (ORT) (3 พ.ย. 69)",
    match: /Ornithobacteriosis \(ORT\) \(3 พ\.ย\. 69\)/i,
    editions: [{ id: '32p', pages: 32 }],
  },
  {
    slug: 'avian-ilt-2569', subject: 'avian-medicine', title: "Powerpoint_Infectious laryngotracheitis",
    match: /Powerpoint_Infectious laryngotracheitis(?! deck 2024)/i,
    editions: [{ id: '21p', pages: 21 }],
  },
  {
    slug: 'avian-duck-plague-2024', subject: 'avian-medicine', title: "Duck Plague (deck 2024)",
    match: /Duck Plague deck 2024/i,
    editions: [{ id: '32p', pages: 32 }],
  },
  {
    slug: 'avian-duck-hepatitis-2024', subject: 'avian-medicine', title: "Duck Hepatitis (deck 2024)",
    match: /Duck Hepatitis deck 2024/i,
    editions: [{ id: '35p', pages: 35 }],
  },
  {
    slug: 'avian-goose-parvo-2024', subject: 'avian-medicine', title: "Goose Parvovirus Infection (deck 2024)",
    match: /Goose Parvovirus Infection deck 2024/i,
    editions: [{ id: '24p', pages: 24 }],
  },
  {
    slug: 'avian-vaccine-handout-2565', subject: 'avian-medicine', title: "วัคซีน วิธีให้วัคซีน โปรแกรมวัคซีน (handout 1-11-2022)",
    match: /วัคซีน วิธีให้วัคซีน โปรแกรมวัคซีน deck 2024/i,
    editions: [{ id: '11p', pages: 11 }],
  },
  {
    slug: 'avian-serology-handout-2565', subject: 'avian-medicine', title: "การแปลผลการตอบสนองทางภูมิคุ้มกัน (Serology handout 22-11-2022)",
    match: /การแปลผลการตอบสนองทางภูมิคุ้มกัน \(Serology\) deck 2024|เอกสาร Serology ปี 2565/i,
    editions: [{ id: '10p', pages: 10 }],
  },
  {
    slug: 'avian-recall-vet81', subject: 'avian-medicine', title: "บันทึกข้อสอบ Avian Medicine ของรุ่น 81 พร้อมคำตอบ (ในแฟ้มของรุ่น 84)",
    match: /บันทึกข้อสอบ Avian Medicine ของรุ่น 81 พร้อมคำตอบ/i,
    editions: [{ id: '10p', pages: 10 }],
  },
  {
    slug: 'avian-final-notes-vet84', subject: 'avian-medicine', title: "avian med final (แฟ้มรวมโน้ตของรุ่น 84)",
    match: /แฟ้มรวมโน้ต avian med final ของรุ่น 84/i,
    editions: [{ id: '12p', pages: 12 }],
  },
  {
    slug: 'avian-final-summary-vet85', subject: 'avian-medicine', title: "สอบเสร็จจะกิน KFC (สรุปปลายภาค Avian Medicine ของรุ่น 85)",
    match: /สรุปปลายภาค Avian Medicine ของรุ่น 85/i,
    editions: [{ id: '17p', pages: 17 }],
  },
  // Avian Medicine final gap pass, 16 Nov 2026: the seniors' files and 2024 decks whose marks or records the new rows cite.
  {
    slug: 'avian-fact-list-part2-vet84', subject: 'avian-medicine', title: "รายการจุดออกสอบ PART2 (9 ชีท ออกสอบ 25 ข้อ) ในแฟ้มของรุ่น 84",
    match: /รายการจุดออกสอบ PART2 ในแฟ้มของรุ่น 84/i,
    editions: [{ id: '6p', pages: 6 }],
  },
  {
    slug: 'avian-final-summary-vet83', subject: 'avian-medicine', title: "สรุป avian med final ของรุ่น 83 (ในแฟ้มของรุ่น 84)",
    match: /สรุป avian med final ของรุ่น 83 ในแฟ้มของรุ่น 84/i,
    editions: [{ id: '38p', pages: 38 }],
  },
  {
    slug: 'avian-duck-flavi-2024', subject: 'avian-medicine', title: "Duck flavivirus (deck 2024)",
    match: /Duck flavivirus deck 2024/i,
    editions: [{ id: '10p', pages: 10 }],
  },
  {
    slug: 'avian-mycosis-2024', subject: 'avian-medicine', title: "Mycotic infection (deck 2024)",
    match: /Mycotic infection deck 2024/i,
    editions: [{ id: '60p', pages: 60 }],
  },
  {
    slug: 'avian-mycotoxicosis-2024', subject: 'avian-medicine', title: "Mycotoxicosis (deck 2024)",
    match: /Mycotoxicosis deck 2024/i,
    editions: [{ id: '75p', pages: 75 }],
  },
  {
    slug: 'avian-ort-2024', subject: 'avian-medicine', title: "ORT (deck 2024)",
    match: /ORT deck 2024/i,
    editions: [{ id: '32p', pages: 32 }],
  },
  {
    slug: 'avian-campy-2024', subject: 'avian-medicine', title: "Campylobacteriosis (deck 2024)",
    match: /Campylobacteriosis deck 2024/i,
    editions: [{ id: '17p', pages: 17 }],
  },
  {
    slug: 'avian-listeria-2024', subject: 'avian-medicine', title: "Listeriosis (deck 2024)",
    match: /Listeriosis deck 2024/i,
    editions: [{ id: '13p', pages: 13 }],
  },
  {
    slug: 'avian-histomoniasis-2024', subject: 'avian-medicine', title: "Histomoniasis (deck 2024)",
    match: /Histomoniasis deck 2024/i,
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'avian-nds-2024', subject: 'avian-medicine', title: "New Duck Syndrome (deck 2024, แฟ้มกลางภาคของรุ่น 84)",
    match: /New Duck Syndrome deck 2024/i,
    editions: [{ id: '11p', pages: 11 }],
  },
  {
    slug: 'avian-recall-vet80', subject: 'avian-medicine', title: "บันทึกข้อสอบ Avian Medicine ของรุ่น 80 (ในแฟ้มกลางภาคของรุ่น 84)",
    match: /บันทึกข้อสอบ Avian Medicine ของรุ่น 80/i,
    editions: [{ id: '5p', pages: 5 }],
  },
  {
    slug: 'avian-mycosis-table-vet79', subject: 'avian-medicine', title: "ตารางสรุป Mycotic disease และ Mycotoxin ของรุ่น 79 (ในแฟ้มกลางภาคของรุ่น 84)",
    match: /ตารางสรุป Mycotic disease และ Mycotoxin ของรุ่น 79/i,
    editions: [{ id: '2p', pages: 2 }],
  },
  {
    slug: 'avian-serology-sum-vet84', subject: 'avian-medicine', title: "สรุปการแปลผลซีรัมวิทยา (ในแฟ้มกลางภาคของรุ่น 84)",
    match: /สรุปการแปลผลซีรัมวิทยาในแฟ้มกลางภาคของรุ่น 84/i,
    editions: [{ id: '2p', pages: 2 }],
  },
  // FIQC final sources, 1 พ.ย. 2569: the two 2569 decks by their file names, the Nov 2024 export deck and the seniors' files.
  {
    slug: 'fiqc-haccp-2569', subject: 'food-industry', title: "HACCP for livestock and product production (deck 2569)",
    match: /FIQC_SoJ_E1/i,
    editions: [{ id: '77p', pages: 77 }],
  },
  {
    slug: 'fiqc-poultry-export-2569', subject: 'food-industry', title: "มาตรฐานสินค้าปศุสัตว์เพื่อการส่งออก (deck 2569)",
    match: /FIQC_SoJ_E2/i,
    editions: [{ id: '84p', pages: 84 }],
  },
  {
    slug: 'fiqc-poultry-export-2024', subject: 'food-industry', title: "มาตรฐานสินค้าปศุสัตว์เพื่อการส่งออก (deck Nov 2024)",
    match: /มาตรฐานสินค้าปศุสัตว์เพื่อการส่งออก \(ฉบับ Nov 2024/i,
    editions: [{ id: '78p', pages: 78 }],
  },
  {
    slug: 'fiqc-final-quickread-vet84', subject: 'food-industry', title: "FIQC อ่านไม่ทันก็ต้องทันจ้า (ชีทสรุปปลายภาค 7 หน้าในโฟลเดอร์ Vet 84)",
    match: /ชีทสรุปปลายภาค FIQC 7 หน้าในโฟลเดอร์ Vet 84/i,
    editions: [{ id: '7p', pages: 7 }],
  },
  {
    slug: 'fiqc-final-summary-vet85', subject: 'food-industry', title: "FIQC final (สรุปปลายภาค FIQC ของ Vet 85)",
    match: /สรุปปลายภาค FIQC ของ Vet 85/i,
    editions: [{ id: '12p', pages: 12 }],
  },
  {
    slug: 'fiqc-haccp-2022-topics-vet84', subject: 'food-industry', title: "HACCP for livestock (deck 2022 ฉบับที่หน้าปกมีรายการหัวข้อที่ถาม ในโฟลเดอร์ Vet 84)",
    match: /สไลด์ HACCP ปี 2022 ฉบับที่หน้าปกมีรายการ/i,
    editions: [{ id: '35p', pages: 35 }],
  },
  // FIQC finals gap pass, 16 พ.ย. 2569: this year's aquatic deck and the seniors' marked copies the new rows cite.
  {
    slug: 'fiqc-aquatic-2569', subject: 'food-industry', title: "Quality control of aquatic animals and aquatic animal products (deck 2569)",
    match: /FIQC aquatic animals products 2026 SJ/i,
    editions: [{ id: '70p', pages: 70 }],
  },
  {
    slug: 'fiqc-haccp-2024-vet84', subject: 'food-industry', title: "HACCP for livestock (deck Nov 2024 ที่มีโน้ตและไฮไลต์ ในโฟลเดอร์ Vet 84)",
    match: /สไลด์ HACCP ฉบับ Nov 2024 ในโฟลเดอร์ Vet 84/i,
    editions: [{ id: '55p', pages: 55 }],
  },
  {
    slug: 'fiqc-aquatic-handout-2024-vet84', subject: 'food-industry', title: "FIQC aquatic products handout 2024 (ในโฟลเดอร์ Vet 84)",
    match: /เอกสารสัตว์น้ำปี 2024 ในโฟลเดอร์ Vet 84/i,
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'fiqc-poultry-export-2022-o10-vet84', subject: 'food-industry', title: "Poultry standard for export (deck 2022 ฉบับ 'ออก 10 ข้อ' ในโฟลเดอร์ Vet 84)",
    match: /สไลด์ส่งออกปี 2022 ฉบับ 'ออก 10 ข้อ'/i,
    editions: [{ id: '69p', pages: 69 }],
  },
  {
    slug: 'fiqc-poultry-export-2022-star-vet84', subject: 'food-industry', title: "Poultry standard for export (deck 2022 ฉบับติดดาว ในโฟลเดอร์ Vet 84)",
    match: /สไลด์ส่งออกปี 2022 ฉบับติดดาว/i,
    editions: [{ id: '70p', pages: 70 }],
  },
  {
    slug: 'fiqc-poultry-export-2022-list-vet84', subject: 'food-industry', title: "Poultry standard for export (deck 2022 ฉบับมีรายการหัวข้อที่หน้าปก ในโฟลเดอร์ Vet 84)",
    match: /สไลด์ส่งออกปี 2022 ฉบับมีรายการหัวข้อที่หน้าปก/i,
    editions: [{ id: '69p', pages: 69 }],
  },
  {
    slug: 'fiqc-haccp-2022-star-vet84', subject: 'food-industry', title: "HACCP for livestock (deck 2022 ฉบับดาวแดง 'ช้อย 10 ข้อ' ในโฟลเดอร์ Vet 84)",
    match: /สไลด์ HACCP ปี 2022 ฉบับดาวแดง/i,
    editions: [{ id: '35p', pages: 35 }],
  },
  {
    slug: 'fiqc-final-kit-vet84', subject: 'food-industry', title: "[final] mini survival kit FIQC (ในโฟลเดอร์ Vet 84)",
    match: /mini survival kit ปลายภาค FIQC ในโฟลเดอร์ Vet 84/i,
    editions: [{ id: '9p', pages: 9 }],
  },
  // The FIQC final pack (Drive, VetMock folder, file 09 Food Industry, 94 pages): seniors' pages for the 3 Dec paper.
  {
    slug: 'fiqc-final-pack-2569', subject: 'food-industry', title: "ชุดรวมหน้าสรุปของรุ่นพี่ Food Industry ปลายภาค 2569 (ชุด 09)",
    match: /ชีทรุ่นพี่ 09/,
    editions: [{ id: '94p', pages: 94 }],
  },
  // Veterinary Epidemiology FINAL sources, 1 พ.ย. 2569: the 2569 library decks by their titles, the older decks and the seniors' files.
  {
    slug: 'epid-surveillance-2569', subject: 'epidemiology', title: "1. Animal disease surveillance SJ 2026",
    match: /(?<!\d)1\. Animal disease surveillance SJ 2026/i,
    editions: [{ id: '58p', pages: 58 }],
  },
  {
    slug: 'epid-outbreak-investigation-2569', subject: 'epidemiology', title: "2. Outbreak investigation SJ 2026",
    match: /(?<!\d)2\. Outbreak investigation SJ 2026/i,
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'epid-outbreak-report-2569', subject: 'epidemiology', title: "3. Report outbreak SJ 2026",
    match: /(?<!\d)3\. Report outbreak SJ 2026/i,
    editions: [{ id: '11p', pages: 11 }],
  },
  {
    slug: 'epid-disease-control-2569', subject: 'epidemiology', title: "7. Disease Control, Prevention and Eradication (การควบคุม ป้องกัน และกำจัดโรค)",
    match: /(?<!\d)7\. Disease Control, Prevention and Eradication \(การควบคุม ป้องกัน และกำจัดโรค\)(?!\s*deck 20\d\d)/i,
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'epid-causation-2569', subject: 'epidemiology', title: "Concept of causation_TC 3 August 2026",
    match: /Concept of causation_TC 3 August 2026/i,
    editions: [{ id: '30p', pages: 30 }],
  },
  {
    slug: 'epid-transmission-2569', subject: 'epidemiology', title: "Concept of disease transmission_TC 3 August 2026",
    match: /Concept of disease transmission_TC 3 August 2026/i,
    editions: [{ id: '52p', pages: 52 }],
  },
  {
    slug: 'epid-data-analysis-2569', subject: 'epidemiology', title: "Data analysis & applied statistic for epidemiology_TC",
    match: /Data analysis & applied statistic for epidemiology_TC(?!\s*deck 20\d\d)/i,
    editions: [{ id: '164p', pages: 164 }],
  },
  {
    slug: 'epid-frequency-association-dx-2569', subject: 'epidemiology', title: "Measurement of disease frequency- measurement of association- diagnostic test",
    match: /Measurement of disease frequency- measurement of association- diagnostic test(?!\s*deck 20\d\d)/i,
    editions: [{ id: '112p', pages: 112 }],
  },
  {
    slug: 'epid-sample-size-2569', subject: 'epidemiology', title: "Sample size determination_TC",
    match: /Sample size determination_TC(?!\s*deck 20\d\d)/i,
    editions: [{ id: '74p', pages: 74 }],
  },
  {
    slug: 'epid-study-design-2569', subject: 'epidemiology', title: "Study Design",
    match: /Study Design(?!\s*deck 20\d\d)/i,
    editions: [{ id: '44p', pages: 44 }],
  },
  {
    slug: 'epid-gov-policy-2569', subject: 'epidemiology', title: "นโยบายภาครัฐ และการป้องกัน ควบคุมและกำจัดโรคระบาดสัตว์",
    match: /นโยบายภาครัฐ และการป้องกัน ควบคุมและกำจัดโรคระบาดสัตว์(?!\s*deck 20\d\d)/i,
    editions: [{ id: '63p', pages: 63 }],
  },
  {
    slug: 'epid-control-2024', subject: 'epidemiology', title: "Control, Prevention and Eradication (deck 2024)",
    match: /(?<!\d)10 - Control_Prevention_Eradication_Epi2024|สไลด์ Control, prevention and eradication ชุดปี 2567/i,
    editions: [{ id: '35p', pages: 35 }],
  },
  {
    slug: 'epid-applied-stats-2024', subject: 'epidemiology', title: "Applied Statistics in Epidemiology (deck 2024)",
    match: /(?<!\d)11 - Applied_Statistics_in_Epidemiology_2024|สไลด์ Applied Statistics in Epidemiology ชุดปี 2567/i,
    editions: [{ id: '72p', pages: 72 }],
  },
  {
    slug: 'epid-lsd-action-plan-2024', subject: 'epidemiology', title: "The integrated action plan for surveillance, prevention and control of Lumpy skin disease in Thailand (deck 2024)",
    match: /(?<!\d)16 - แผนปฏิบัติการ-lumpy-skin|สไลด์แผนปฏิบัติการการเฝ้าระวัง ป้องกันและควบคุมโรคลัมปี สกินเชิงบูรณาการ ชุดปี 2567/i,
    editions: [{ id: '40p', pages: 40 }],
  },
  {
    slug: 'epid-intro-practice-2023', subject: 'epidemiology', title: "Introduction for practice: Veterinary Epidemiology (deck 2023)",
    match: /(?<!\d)19 - Introduction for practice 2566|สไลด์ Introduction for practice: Veterinary Epidemiology ชุดปี 2566/i,
    editions: [{ id: '53p', pages: 53 }],
  },
  {
    slug: 'epid-intro-2024', subject: 'epidemiology', title: "Veterinary epidemiology: introduction (deck 2024)",
    match: /(?<!\d)1_vet_epidem_intro_050824|สไลด์ Introduction to veterinary epidemiology ชุดปี 2567/i,
    editions: [{ id: '23p', pages: 23 }],
  },
  {
    slug: 'epid-frequency-2024', subject: 'epidemiology', title: "Measurement of Disease Frequency (deck 2024)",
    match: /(?<!\d)5_vet_epidem_dis_frequency_070824/i,
    editions: [{ id: '44p', pages: 44 }],
  },
  {
    slug: 'epid-outbreak-investigation-2024', subject: 'epidemiology', title: "Outbreak investigation (deck 2024)",
    match: /(?<!\d)6 - Outbreak_investigation_SJ|สไลด์ Outbreak investigation ชุดปี 2567/i,
    editions: [{ id: '65p', pages: 65 }],
  },
  {
    slug: 'epid-observational-2024', subject: 'epidemiology', title: "รูปแบบการศึกษาทางระบาดวิทยาทางสัตวแพทย์ (deck 2024)",
    match: /(?<!\d)8 - Observational_study_2567/i,
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'epid-final-vet84', subject: 'epidemiology', title: "Epidem Final (Vet 84 folder)",
    match: /Epidem final ของ Vet 84/i,
    editions: [{ id: '12p', pages: 12 }],
  },
  {
    slug: 'epid-final-starred-vet84', subject: 'epidemiology', title: "Epidem final, starred copy (Vet 84 folder)",
    match: /Epidem final ที่ติดดาวของ Vet 84|บันทึก Vet 81/i,
    editions: [{ id: '15p', pages: 15 }],
  },
  {
    slug: 'epid-midterm-answers-vet84', subject: 'epidemiology', title: "3. Epidem midterm (Vet 84 folder)",
    match: /หัวกระดาษ Epidem midterm/i,
    editions: [{ id: '3p', pages: 3 }],
  },
  {
    slug: 'epid-midterm-forms-vet84', subject: 'epidemiology', title: "1. Epidemiology midterm (Vet 84 folder)",
    match: /(?<!\d)1\. Epidemiology midterm|ไฟล์รวมภาพแบบฟอร์มข้อสอบกลางภาคออนไลน์/i,
    editions: [{ id: '29p', pages: 29 }],
  },
  {
    slug: 'epid-midterm-forms-copy-vet84', subject: 'epidemiology', title: "Image-only copy of the two online forms, 33 pages (Vet 84 folder)",
    match: /สำเนาภาพแบบฟอร์มชุดเดียวกันที่ส่งคำตอบแล้ว/i,
    editions: [{ id: '33p', pages: 33 }],
  },
  {
    slug: 'epid-midterm-notes-vet84', subject: 'epidemiology', title: "epidem midterm (Vet 84 folder)",
    match: /ไฟล์ epidem midterm/i,
    editions: [{ id: '5p', pages: 5 }],
  },
  {
    slug: 'epid-key-mid51-vet84', subject: 'epidemiology', title: "key mid 5.1 (Vet 84 folder)",
    match: /key mid 5\.1(?!\d)/i,
    editions: [{ id: '3p', pages: 3 }],
  },
  // Veterinary Epidemiology: the Vet 85 final summary a batch B sighting cites.
  {
    slug: 'epid-final-summary-vet85', subject: 'epidemiology', title: "ลำบากวิทยา (สรุปและบันทึกหลังสอบปลายภาค Epidemiology ของ Vet 85)",
    match: /สรุปและบันทึกหลังสอบปลายภาคของ Vet 85|สรุปวิชา Epidemiology ฉบับพิมพ์ในชุดไฟล์ของ Vet 85|ลำบากวิทยา\.pdf/i,
    editions: [{ id: '12p', pages: 12 }],
  },
  // Veterinary Epidemiology: the 2567 decks of the Vet 84 pack under their "ชุดปี 2567" wording, the 2569 decks
  // cited by their own title and the marked compilations; page counts read from the files on 9 Nov 2569.
  {
    slug: 'epid-basic-concept-2024', subject: 'epidemiology', title: "Basic Concepts in Epidemiology (deck 2024)",
    match: /(?<!\d)2_vet_epidem_basic_concept_050824|สไลด์ Basic Concepts in Epidemiology ชุดปี 2567/i, // sunsun84/2_vet_epidem_basic_concept_050824.pdf
    editions: [{ id: '31p', pages: 31 }],
  },
  {
    slug: 'epid-transmission-2024', subject: 'epidemiology', title: "Concepts of Diseases and their transmission in Populations (deck 2024)",
    match: /(?<!\d)3_vet_epidem_concept_of_dis_trans_050824|สไลด์ Concepts of Diseases and their transmission in Populations ชุดปี 2567/i, // sunsun84/3_vet_epidem_concept_of_dis_trans_050824.pdf
    editions: [{ id: '46p', pages: 46 }],
  },
  {
    slug: 'epid-causation-2024', subject: 'epidemiology', title: "Association vs Causation (deck 2024)",
    match: /(?<!\d)4_vet_epidem_causation_050824|สไลด์ Association vs Causation ชุดปี 2567/i, // sunsun84/4_vet_epidem_causation_050824.pdf
    editions: [{ id: '40p', pages: 40 }],
  },
  {
    slug: 'epid-dx-screening-2024', subject: 'epidemiology', title: "Screening and Diagnostic tests (deck 2024)",
    match: /(?<!\d)7_vet_epidem_Dx_and_Screening_070824|สไลด์ Screening and Diagnostic tests ชุดปี 2567/i, // sunsun84/7_vet_epidem_Dx_and_Screening_070824.pdf
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'epid-surveillance-2024', subject: 'epidemiology', title: "Animal disease surveillance and monitoring (deck 2024)",
    match: /(?<!\d)9 - Animal_disease_surveillance|สไลด์ Animal disease surveillance ชุดปี 2567|หน้าบันทึกเขียนมือท้ายไฟล์สไลด์ Animal disease surveillance ชุดปี 2567/i, // sunsun84/9 - Animal_disease_surveillance.pdf (pp51-52 are the handwritten notes)
    editions: [{ id: '52p', pages: 52 }],
  },
  {
    slug: 'epid-gov-policy-2024', subject: 'epidemiology', title: "นโยบายภาครัฐ และการป้องกัน ควบคุมและกำจัดโรคระบาดสัตว์ (deck 2024)",
    match: /(?<!\d)12 - นโยบายภาครัฐ และการป้องกัน ควบคุมและกำจัดโรคระบาดสัตว์ deck 2024|สไลด์นโยบายภาครัฐและการป้องกัน ควบคุมและกำจัดโรคระบาดสัตว์ ชุดปี 2567|สำเนาสไลด์นโยบายภาครัฐของรุ่นพี่ Vet 84/i, // sunsun84/12 - นโยบายภาครัฐ และการป้องกัน ควบคุมและกำจัดโรคระบาดสัตว์ .pdf
    editions: [{ id: '43p', pages: 43 }],
  },
  {
    slug: 'epid-posters-2024', subject: 'epidemiology', title: "Posters: หลักระบาดวิทยาสู่การควบคุมโรค (deck 2024)",
    match: /(?<!\d)12\.5 - Posters|โปสเตอร์หลักระบาดวิทยาสู่การควบคุมโรคกาฬโรคแอฟริกาในม้า ชุดปี 2567/i, // sunsun84/12.5 - Posters.pdf
    editions: [{ id: '4p', pages: 4 }],
  },
  {
    slug: 'epid-ppp-2024', subject: 'epidemiology', title: "Public Private Partnership PPP (deck 2024)",
    match: /(?<!\d)13 - Public Private Partnership PPP|สไลด์ Public Private Partnership PPP ชุดปี 2567|สำเนา Public Private Partnership PPP ของรุ่นพี่/i, // sunsun84/13 - Public Private Partnership PPP.pdf
    editions: [{ id: '11p', pages: 11 }],
  },
  {
    slug: 'epid-ahs-action-plan-2024', subject: 'epidemiology', title: "แผนปฏิบัติการกำจัดโรคกาฬโรคแอฟริกาในม้า AHSCU67 (deck 2024)",
    match: /(?<!\d)14 - AHSCU67|สไลด์แผนปฏิบัติการกำจัดโรคกาฬโรคแอฟริกาในม้า ชุดปี 2567/i, // sunsun84/14 - AHSCU67.pdf
    editions: [{ id: '31p', pages: 31 }],
  },
  {
    slug: 'epid-fmd-strategy-2024', subject: 'epidemiology', title: "นโยบายการกำจัดโรคปากและเท้าเปื่อยของประเทศไทย (ยุทธศาสตร์ FMD, deck 2024)",
    match: /(?<!\d)15 - ยุทธศาสตร์ FMD240909|สไลด์นโยบายการกำจัดโรคปากและเท้าเปื่อยของประเทศไทย \(ไฟล์ยุทธศาสตร์ FMD\) ชุดปี 2567|สำเนาสไลด์ยุทธศาสตร์ FMD ของรุ่นพี่/i, // sunsun84/15 - ยุทธศาสตร์ FMD240909.pdf
    editions: [{ id: '57p', pages: 57 }],
  },
  {
    slug: 'epid-applied-stat-2-2024', subject: 'epidemiology', title: "Applied Statistics ตอนที่ 2, model building in regression (deck 2024)",
    match: /(?<!\d)18 - applied_stat_2|สไลด์ Applied Statistics ตอนที่ 2 \(applied_stat_2\) ชุดปี 2567/i, // sunsun84/18 - applied_stat_2.pdf
    editions: [{ id: '62p', pages: 62 }],
  },
  {
    slug: 'epid-fmd-2569', subject: 'epidemiology', title: "นโยบายการกำจัดโรคปากและเท้าเปื่อยของประเทศไทย",
    match: /(?<!สไลด์)นโยบายการกำจัดโรคปากและเท้าเปื่อยของประเทศไทย(?! \(ไฟล์ยุทธศาสตร์ FMD\))/i, // epid/decks2569/นโยบายการกำจัดโรคปากและเท้าเปื่อยของประเทศไทย.txt
    editions: [{ id: '44p', pages: 44 }],
  },
  {
    slug: 'epid-anthrax-2569', subject: 'epidemiology', title: "โรคแอนแทรกซ์ (Anthrax) — แผนเผชิญเหตุ",
    match: /โรคแอนแทรกซ์ \(Anthrax\) — แผนเผชิญเหตุ/i, // library copy, 28 pages (the .txt export shows 27 page markers)
    editions: [{ id: '28p', pages: 28 }],
  },
  {
    slug: 'epid-future-vet-2569', subject: 'epidemiology', title: "The Future Veterinarian: Epidemiology in the Age of Big Data, AI,One Health and AMR",
    match: /The Future Veterinarian: Epidemiology in the Age of Big Data, AI,One Health and AMR/i,
    editions: [{ id: '19p', pages: 19 }],
  },
  {
    slug: 'epid-module1-diagnostic-2569', subject: 'epidemiology', title: "Intro. to Module 1: Diagnostic Tool",
    match: /Intro\. to Module 1: Diagnostic Tool/i,
    editions: [{ id: '27p', pages: 27 }],
  },
  {
    slug: 'epid-module2-planning-2569', subject: 'epidemiology', title: "Module 2 FMD Planning studies, sampling & sample size",
    match: /Module 2 FMD Planning studies, sampling & sample size/i, // library module-2-fmd-planning-studies-sampling-sample-size-aea9fd (the course's own web pages, linked from MyCourseVille 3107508, 2026/1)
    editions: [{ id: '45p', pages: 45 }],
  },
  {
    slug: 'epid-module3-outbreak-2569', subject: 'epidemiology', title: "Module 3 FMD outbreak investigation",
    match: /Module 3 FMD outbreak investigation/i, // library module-3-fmd-outbreak-investigation-0c1d6f (the course's own web pages, linked from MyCourseVille 3107508, 2026/1)
    editions: [{ id: '50p', pages: 50 }],
  },
  {
    slug: 'epid-course-map-2569', subject: 'epidemiology', title: "Summary Epidemiology: course map",
    match: /Summary Epidemiology: course map/i, // library summary-epidemiology-course-map-278a95 (the course's own web pages, linked from MyCourseVille 3107508, 2026/1)
    editions: [{ id: '1p', pages: 1 }],
  },
  {
    slug: 'epid-intro-2569', subject: 'epidemiology', title: "Introduction to Epidemiology 2569 (NC)",
    match: /Introduction to Epidemiology 2569 \(NC\)/i, // 1_vet epidem intro 150526.pdf on Palm's Drive (Y.5 Term1 Mid, Epidemiology); the library has no copy
    editions: [{ id: '26p', pages: 26 }],
  },
  {
    slug: 'epid-basic-concepts-2569', subject: 'epidemiology', title: "Basic Concepts in Epidemiology 2569 (NC)",
    match: /Basic Concepts in Epidemiology 2569 \(NC\)/i, // this year's slides of the basic-concepts session, cited by the final practice set
    editions: [{ id: '30p', pages: 30 }],
  },
  {
    slug: 'epid-module2-lecture-2569', subject: 'epidemiology', title: "Intro. to Module 2 lecture slides 2569",
    match: /Intro\. to Module 2 lecture slides 2569/i, // the in-class slides that open Module 2, cited by the final practice set
    editions: [{ id: '34p', pages: 34 }],
  },
  {
    slug: 'epid-module1-web-2569', subject: 'epidemiology', title: "Module 1 FMD diagnostic tools (course web pages 2569)",
    match: /Module 1 FMD diagnostic tools \(course web pages 2569\)/i, // the course's own Module 1 web pages, saved as 46 pages, cited by the final practice set
    editions: [{ id: '46p', pages: 46 }],
  },
  {
    slug: 'epid-poster-control-2569', subject: 'epidemiology', title: "หลักระบาดวิทยาสู่การควบคุมโรค — กาฬโรคแอฟริกาในม้า (โปสเตอร์ 2569)",
    match: /(?<!โปสเตอร์)หลักระบาดวิทยาสู่การควบคุมโรค — กาฬโรคแอฟริกาในม้า/i, // epid/decks2569/หลักระบาดวิทยาสู่การควบคุมโรค — กาฬโรคแอฟริกาในม้า.txt
    editions: [{ id: '1p', pages: 1 }],
  },
  {
    slug: 'epid-poster-prevention-2569', subject: 'epidemiology', title: "หลักระบาดวิทยาสู่นโยบายการป้องกันโรค (โปสเตอร์ 2569)",
    match: /หลักระบาดวิทยาสู่นโยบายการป้องกันโรค/i, // epid/decks2569/หลักระบาดวิทยาสู่นโยบายการป้องกันโรค.txt
    editions: [{ id: '1p', pages: 1 }],
  },
  {
    slug: 'epid-all-mindmaps-vet84', subject: 'epidemiology', title: "EPIDEMIOLOGY all, Vet 83 mind maps with Vet 84 stars (Vet 84 folder)",
    match: /แผนผังสรุป \(mind map\) ของ Vet 83 ที่ Vet 84 เติมดาวแดง \(ไฟล์ EPIDEMIOLOGY all|ดาวแดงที่ Vet 84 เพิ่มบนแผนผังความคิดของ Vet 83 ในชุดไฟล์ EPIDEMIOLOGY all/i, // Vet 84 folder compilation, EPIDEMIOLOGY all (sha 6a98ad93; its file name is aliased in file-aliases.json)
    editions: [{ id: '10p', pages: 10 }],
  },
  {
    slug: 'epid-mid-summary-vet83', subject: 'epidemiology', title: "epidem mid, Vet 83 midterm summary (Vet 84 folder)",
    match: /แผนผังความคิด Surveillance & Monitoring ในชุดสรุปกลางภาคของ Vet 83|สรุปกลางภาคชุดของ Vet 83 \(ไฟล์ compilation epidem mid\)/i, // sunsun84/compilation - -- epidem mid.pdf
    editions: [{ id: '19p', pages: 19 }],
  },
  {
    slug: 'epid-outbreak-summary-sj-vet84', subject: 'epidemiology', title: "สรุปเรื่องการสอบสวนการระบาด, compilation SJ (Vet 84 folder)",
    match: /สรุปเรื่องการสอบสวนการระบาด \(ไฟล์ compilation SJ\)/i, // sunsun84/compilation - SJ.pdf
    editions: [{ id: '2p', pages: 2 }],
  },
  {
    slug: 'vca-super-exotic', subject: 'vca', title: "Super สรุป exotic และสัตว์ป่า, VCA past questions clipped from the CUVET compilations (@Fukfangfluffy_channel)",
    match: /ชุด Super สรุป exotic และสัตว์ป่า \(@Fukfangfluffy_channel\)/, // external notes PDF, 9 pages
    editions: [{ id: '9p', pages: 9 }],
  },
  {
    slug: 'vca-super-equine', subject: 'vca', title: "Super สรุป ม้า, VCA past questions clipped from the CUVET compilations (@Fukfangfluffy_channel)",
    match: /ชุด Super สรุป ม้า \(@Fukfangfluffy_channel\)/, // external notes PDF, 18 pages
    editions: [{ id: '18p', pages: 18 }],
  },
  {
    slug: 'vca-super-dogcat', subject: 'vca', title: "Super สรุป หมาแมว, VCA past questions clipped from the CUVET compilations (@Fukfangfluffy_channel)",
    match: /ชุด Super สรุป หมาแมว \(@Fukfangfluffy_channel\)/, // external notes PDF, 55 pages
    editions: [{ id: '55p', pages: 55 }],
  },
  {
    slug: 'vca-super-swine', subject: 'vca', title: "Super สรุป หมู, VCA past questions clipped from the CUVET compilations (@Fukfangfluffy_channel)",
    match: /ชุด Super สรุป หมู \(@Fukfangfluffy_channel\)/, // external notes PDF, 18 pages
    editions: [{ id: '18p', pages: 18 }],
  },
  {
    slug: 'vca-super-aquatic', subject: 'vca', title: "Super สรุป สัตว์น้ำ, VCA past questions clipped from the CUVET compilations (@Fukfangfluffy_channel)",
    match: /ชุด Super สรุป สัตว์น้ำ \(@Fukfangfluffy_channel\)/, // external notes PDF, 11 pages
    editions: [{ id: '11p', pages: 11 }],
  },
];

export const SOURCE_DOC_BY_SLUG = new Map(SOURCE_DOCS.map((d) => [d.slug, d]));
