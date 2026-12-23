// ============================================================
// The long words about a subject and its topics
// ============================================================
// Read by the topic screen alone. They lay in curriculum.js until 23 Dec 2026, and curriculum.js is in the first
// file every visitor downloads: 19 KB of its 52 KB (gzip) were these notes. A new note goes here, under its
// subject and topic id; tests/unit/curriculum-notes.test.mjs fails on one that names neither.
//
//   examFormat         what the lecturer announced about the paper. The home card prints its choiceCount, so a
//                      format with one keeps it in curriculum.js too (the same test holds the two together).
//   lecturerNote       one line about a topic; lecturerNoteKind: 'caveat' puts it on the card as a warning.
// ============================================================

export const CURRICULUM_NOTES = {
  com5: {
    topics: {
      cve: { lecturerNote: 'ปี 2023 (sunsun84) Aj. Punyamanee สอนเหมือนกัน — เนื้อหาเทียบกันได้' },
      'sporo-crypto': { lecturerNote: 'ปี 2024 (sunsun84) Aj. Siwaporn สอนเหมือนกัน — เนื้อหาเทียบกันได้' },
      'gi-protozoa': { lecturerNote: 'ปี 2023 (sunsun84) Aj. Woraporn สอนเหมือนกัน — เนื้อหาเทียบกันได้' },
      rabies: { lecturerNote: 'ปี 2024 (sunsun84) Aj. Vachira สอนเหมือนกัน — เนื้อหาเทียบกันได้' },
      vaccine: { lecturerNote: 'ปี 2024 Prof. Sanipa สอนเหมือนกัน, WSAVA 2024 + VPAT 2024 เป็น guideline ใหม่ — ข้อสอบเก่าอาจอ้าง 2016' },
      'feline-uri': { lecturerNote: 'ผู้สอนเปลี่ยน — ปี 2024 (sunsun84) Aj. Prapaporn Jongwattanapisan สอน "FRDC" / ปี 86 Aj. Nattawan สอน "FURI" (เนื้อหาเทียบเคียงได้แต่อาจมี emphasis ต่างกัน — ถ้าข้อสอบเก่าอ้างไม่ตรงให้ถือ slide 2026 เป็นหลัก)', lecturerNoteKind: 'caveat' },
    },
  },
  com3: {
    examFormat: {
      weight: 'Final 40% (Mid 40 + Final 40 + งาน 20)',
      perSession: '~5-7 ข้อ/คาบ',
      totalEstimate: '~70-100 ข้อรวม (14 คาบ)',
      choiceCount: 5,
      notes: [
        '✅ Confirmed: 5-7 ข้อต่อคาบ, MCQ 5 ตัวเลือก, สัดส่วน Final 40%',
        'ℹ️ เรื่อง AI (คาบ 19) ไม่ออกข้อสอบ — เป็นแนวทางสำหรับทำโปสเตอร์เท่านั้น',
      ],
    },
    topics: {
      'neuro-exam': { lecturerNote: 'ปี 2024 (sunsun84) Aj. Krissda สอนเหมือนกัน — เนื้อหาเทียบกันได้' },
      spinal: { lecturerNote: 'Surgery + neuro overlap — สอน 2 ชม. (Paraplegia + Tetra/Hemi)' },
      'ai-vet': { lecturerNote: 'หัวข้อใหม่ปี 2026 — AI platforms, prompt engineering, citation' },
      seizure: { lecturerNote: 'IVETF + ACVIM consensus 2015 — เนื้อหาน่าจะใกล้เคียง' },
      shock: { lecturerNote: 'ปี 2024 Aj. Chutirat สอน emergency series ทั้งหมด — เนื้อหาเทียบกันได้' },
      'special-prep': { lecturerNote: '72 ข้อจาก past final — verified vs 2026 slides + student answer key. กระจายทุกบท: spinal 11, shock 7, seizure 6, neuro-er/vestibular/ataxia/nutrition/acute-ab/resp-cv 5, cpcr 5, triage 4, metabolic 4, anesth 3, flutd 1' },
    },
  },
  com4: {
    examFormat: {
      weight: 'Final 47.5% (Mid 47.5 + Final 47.5 + ฟรี 5)',
      notes: [
        '📅 Final exam scope = คาบ 15-28 (Immune-mediated + Dermatology + Peds-Geri), ศุกร์ 1 พ.ค. 2569, ยาก > 2.5 ชม.',
        '📚 Midterm scope = คาบ 1-14 (Oncology I-VI + systemic Endocrine I-VI + Immune intro) — สอบไปแล้ว',
        '✅ คลังข้อสอบครอบคลุม Final scope ครบทั้ง 14 คาบ',
      ],
    },
  },
  repro: {
    examFormat: {
      notes: [
        'Lab แยกจาก Lecture ชัดเจน, สอบนอกตารางไปแล้ว',
        'ข้อเดิมในคลังเป็น lab/practical style: vaginal cytology, dystocia, pyometra, cryptorchid, catheter, anatomy',
      ],
    },
  },
  'repro-lect': {
    examFormat: {
      weight: 'Final 40%, Lecture course 3108-409',
      examDate: '5 พ.ค. 2569, 13:00-16:00, VET6 B01-B03',
      choiceCount: 4,
      notes: [
        'ยึด Lecture 15-24 ปี 2026 เป็นแกนหลักก่อน แล้ว map ข้อสอบเก่าตามหัวข้อเดียวกัน',
        'Lab อยู่ subject แยกชื่อ Repro Lab เพราะสอบคนละรอบ',
        'ชุดข้อสอบยึดข้อสอบเก่า/recall รุ่นพี่เป็น source หลัก, cross-verify กับ slide 2026',
      ],
    },
    topics: {
      'hormonal-applications': { lecturerNote: 'Synthetic hormones, adverse effects, pyometra/pseudopregnancy/contraception/diagnostic uses' },
      'semen-ai': { lecturerNote: 'Dog/cat semen collection, semen evaluation, ovulation timing, vaginal vs intrauterine AI' },
      'semen-preservation': { lecturerNote: 'Cryopreservation principle, CPA, LN2, freezing injury, thaw/evaluation' },
      infertility: { lecturerNote: 'Female + male infertility workup, P4 timing, Brucella, azoospermia/teratozoospermia, prostate' },
      biotech: { lecturerNote: 'ART in dogs/cats/wildlife models, IVF/IVM/IVC, embryo transfer, cloning, GRB/conservation' },
      'exotic-repro': { lecturerNote: 'Exotic reproductive overview, slide 2026 is scan-heavy, so paired with sunsun84/Kimchii notes' },
      genetics: { lecturerNote: 'P = G + E, heritability, selection, EBV/BLUP/GBLUP, inbreeding risk' },
      'surgical-neutering': { lecturerNote: 'OHE/OE/orchiectomy techniques, ligation, tissue tag, closure, cryptorchid approaches' },
      'gonadectomy-risk': { lecturerNote: 'Breed/age/sex-specific risk-benefit: mammary tumor, pyometra, BPH, USMI, orthopedic, tumors' },
      'repro-ultrasound': { lecturerNote: 'Pregnancy diagnosis, uterine/ovarian/prostatic/testicular disorders, fetal assessment' },
      'mahahon-hormone': { lecturerNote: '10 ข้อจาก Blackboard quiz "Progestins to control feline reproduction" — Auto-grade ยืนยันคำตอบ (Master 86 p6-10)' },
      'mahahon-ultrasound': { lecturerNote: '10 ข้อจาก Blackboard "diencephalon-telencephalic" quiz — Q4 Q5 Q6 Q7 Q10 มีภาพ U/S ประกอบ (CEH, Doppler, fluid uterus, estrus ovary, hydrocephalus)' },
      'mahahon-semen-freezing': { lecturerNote: '10 ข้อจาก Blackboard p14 — sperm morphology, hemospermia, anestrus, infectious infertility, ovulation timing' },
      'mahahon-semen-eval': { lecturerNote: '10 ข้อสังเคราะห์จาก slide 2026 Lect 16 — ejaculate fractions, UrCaPI, P4 timing, CASA, IUAI, fertilization window' },
      'mahahon-art': { lecturerNote: '10 ข้อเกี่ยวกับ ICSI IVF SCNT embryo transfer cryopreservation — 8 ข้อจาก Blackboard และ 2 ข้อสังเคราะห์ (IVM duration, vitrification)' },
      'mahahon-exotic': { lecturerNote: '10 ข้อ — rabbit chinchilla ferret reptile turtle reproductive med — gestation, OVH complications, sexing, dystocia' },
      'mahahon-risk-benefit': { lecturerNote: '10 ข้อสังเคราะห์จาก Master 86 p26-30 — mammary tumor timing, USMI, MCT, osteosarcoma, obesity, behavior, pediatric, BPH/perianal, cat detriments' },
      'mahahon-genetic': { lecturerNote: '10 ข้อสังเคราะห์จาก slide 2026 Lect 21 — inbreeding F, founder/bottleneck, linebreeding, Ne, heritability, CRISPR, breed screening, popular sire, ethics' },
      'mahahon-surgical': { lecturerNote: '10 ข้อสังเคราะห์จาก slide 2026 Lect 22 — OVH/OE, cryptorchidectomy, open/closed castration, ORS, pyometra emergency, ligation pitfalls, multimodal analgesia' },
    },
  },
  poultry: {
    examFormat: {
      weight: 'Mid 105/200 (52.5%), Final 90/200 (45%), Class 5/200 (2.5%), Letter Grade A-F',
      choiceCount: 5,
      notes: [
        '📅 Final scope (lectures 9-14) corrected per syllabus 2026 (myCourseVille):',
        '   L9 = Biosecurity (ณทยา) | L10-11 = Drugs (นิวัตร) | L12 = QA | L13 = Zoonosis (กมลพรรณ) | L14 = First-week mortality (เกรียงวิทย์)',
        '⚠️ ก่อนหน้านี้ผมเรียงผิด syllabus ทำให้ลำดับ L9-L14 สับสน แก้ตาม myCourseVille syllabus uploaded 6 พ.ค. 2026',
        '📅 Midterm scope (lectures 1-7) สอบไปแล้ว — viral/bacterial/vaccine/physiology, ซ่อนไว้ default',
        '⚠️ 52 ข้อจาก "Final Exotic ไม่ใช่คำตอบ.pdf" — Palm ตรวจแล้วเหมือนข้อมูลไม่ตรง scope, ซ่อนทั้ง batch ใน hidden topic "uncertain-scope"',
        '📋 Q types per topic: QA = T/F + MCQ, First-week mortality = MCQ, Avian zoonosis = MCQ, Drugs = MCQ',
      ],
    },
    topics: {
      nutrition: { lecturerNote: '★ ก่อนนี้คิดว่าเป็น Mid scope แต่ syllabus ระบุชัดอยู่ใน Final, TJ มี 15 ข้อ Vet 85, Protein & amino acids (Met/Lys/Thr most limiting, Lysine ref=100), Cysteine+Tyrosine semi-essential, Linoleic essential fatty acid, Mineral (Ca:P ratio Broiler 2:1, Layer 10:1), Phytate-P 60-80% need phytase, DEB 250 mEq/kg, Heat stress: Vit C+E + electrolytes, Coarse Ca 2-4mm for layer eggshell, Phase feeding (Starter Crumble/Grower/Finisher, Layer Starter/Developer/Layer)' },
      biosecurity: { lecturerNote: 'Conceptual + Structural + Procedural biosecurity, Iceberg concept, Flock immunity, Sample size + Sensitivity/Specificity, Boot/cloacal/cleft palate swabs, Disease surveillance methods' },
      'avian-drugs': { lecturerNote: 'Aj. Niwat — Antimicrobial classification (cidal/static, dose/time-dependent), Banned drugs in layer (Monensin/Salinomycin/Narasin/Maduramicin), Banned in broiler (Nitrofurans/Nitroimidazoles/Chloramphenicol), Ionophores, Piperazine for roundworm, External parasite (Dip best, Spray real-world), No withdrawal: Neomycin' },
      'quality-assurance': { lecturerNote: 'น.สพ.เอกสิงห์ สาเรือง — QA 5 ด้าน (Control/Audit/Accreditation/Assessment/Traceability), PDCA, Food safety (Salmonella enteritidis/Typhimurium + AI, Chemical: drug, heavy metal, melamine, dioxin), AMR (RAU/RWA/NAE), 5 Freedoms, Labor (GLP/BLS/Sedex), ISO 14000, BQM' },
      'avian-zoonosis': { lecturerNote: 'Avian zoonoses table — Bacteria (Chlamydiosis flu-like/pneumonia, Erysipelas erysipeloid, Avian TB, Salmonellosis, Campylobacter, Yersiniosis pseudo-appendicitis, Q Fever), Yeast (Cryptococcosis), Virus (NDV conjunctivitis, WNV encephalitis, AI flu-like)' },
      'first-week-mortality': { lecturerNote: 'อ.เกรียงวิทย์ — Industry profit + monitoring (FCR/Serology/Field/Lab), Disease = virulence × frequency × dose, Broiler breeds in Thailand: Cobb 500, ROSS 308, Hubbard, Arbor Acres, Layer: Lohmann brown, ISA brown, Crob fulfill 24h 80-100%, UVC + cleaning before disinfect, Pasgar score: Legs/Beak/Naval/Belly/Reflex, Hetchy factor egg wet → infect, Splayed leg from heat stress, Broofing too cold/hot → vent pasting' },
      'uncertain-scope': { lecturerNote: '52 ข้อจาก "Final Exotic ไม่ใช่คำตอบ.pdf", cover ND (15), AE (10), aMPV (5), APEC (10), Mycoplasma (4), Coryza/cholera/NDS (8). เนื้อหาเป็นโรคพื้นฐานของ poultry — ปกติสอนใน midterm Y4 แต่ Palm สงสัยว่าอาจเป็น Y5 Avian Med' },
      physiology: { lecturerNote: 'Lymphoid organs, B-cell (Bursa), T-cell (Thymus), cecal tonsils — 3 ข้อ จาก pre-test note' },
      'midterm-disease': { lecturerNote: 'Acute death DDx, CAV/blue wing — 2 ข้อ' },
      'mahahon-poultry-biosec': { lecturerNote: 'จาก TJ p3-4 — Biosecurity 3 levels (Conceptual/Structural/Procedural), Iceberg + flock immunity, Boot/Drag swab Salmonella, Cleft palate respiratory, Cloacal GI, Pair serum 2 wk, Sample size + Se/Sp, Risk score exponential' },
      'mahahon-poultry-drugs': { lecturerNote: 'จาก TJ p5 — External parasite Dip > Spray, No withdrawal: Neomycin, Layer banned: Monensin/Salinomycin/Narasin/Maduramicin, Broiler banned: Nitrofurans/Nitroimidazoles/Chloramphenicol, Ionophores: Monensin/Salinomycin/Narasin, Roundworm: Piperazine' },
      'mahahon-poultry-qa': { lecturerNote: 'จาก TJ p6 — QA 5 components (QC/Audit/Accreditation/Assessment/Traceability), PDCA, Food safety Bio (Salmonella + AI) Chem (drug/heavy metal/melamine/dioxin), AMR RAU/RWA/NAE, Five Freedoms, Labor GLP/BLS/Sedex, ISO 14000, BQM 4 มิติ' },
      'mahahon-poultry-zoonosis': { lecturerNote: 'จาก TJ p7 — Zoonosis table (Chlamydiosis flu-like/pneumonia, Erysipelas erysipeloid, Avian TB, Salmonella foodborne, Campylobacter, Yersiniosis pseudo-appendicitis, Q fever pneumonia, Cryptococcus respi/CNS, NDV conjunctivitis, WNV encephalitis, AI flu-like)' },
      'mahahon-poultry-firstweek': { lecturerNote: 'จาก TJ p8-9 — Disease = virulence × frequency × dose, Broiler Cobb 500/ROSS 308/Hubbard, Layer Lohmann/ISA brown, Crob fulfill 24h 80-100%, UVC for disinfect, ND/AI/IBD/IB/AE clinical signs, CAV → Blue wing disease, Splayed leg heat stress, Pasgar score 5 components, Hetchy egg wet → infection' },
      'mahahon-poultry-nutrition': { lecturerNote: 'จาก TJ p1-2 (15 ข้อ Vet 85) + Master 86 p4-7 — Limiting AAs: Methionine/Lysine/Threonine, Lysine ref=100 ทุก phase, Cysteine+Tyrosine = Semi-essential, Linoleic = Essential FA (Broiler >3%), Phytate-P 60-80% ต้อง phytase, Ca:P ratio Broiler 2:1 / Layer 10:1, DEB 250 mEq/kg, Heat stress: Vit C+E + electrolytes, Coarse Ca 2-4mm สำคัญต่อเปลือกไข่, Layer Coarse:Fine 50:50 → 35:65 ตามอายุ, Broiler 3 phases (Starter Crumble/Grower/Finisher), Developer diet hi-fiber + coarse → ชะลอเจริญ, Egg weight control: ลด Met+Cys + Linoleic' },
    },
  },
  exotic: {
    examFormat: {
      weight: 'Final 1 หน่วยกิต, Letter Grade (A-F)',
      examDate: '27 เม.ย. – 12 พ.ค. 2569 (ตารางสอบปลายภาค ปีการศึกษา 2568)',
      notes: [
        '📅 สอบปลายภาค: 27 เม.ย. – 12 พ.ค. 2569, วันเวลาเฉพาะดูประกาศจากคณะ',
        '✅ คลังข้อสอบครอบคลุม Final scope (สัปดาห์ 7-14): นก noninf + นก infect + zoo + field + career',
        '⏳ Midterm scope (สัปดาห์ 1-6: เต่า/หนู/กระต่าย/Sugar glider/Hedgehog/ไก่ชน) — รอเก็บปิดเทอม',
        '👨‍🏫 ผู้สอนหลัก: ผศ.น.สพ. ธวัช เล็กดำรงศักดิ์ (สัปดาห์ 1-11)',
        '👥 ผู้สอนสัมมนา: เสาวภางค์ สนั่นหนู (สวนสัตว์), ไพศิลป์ เล็กเจริญ (นอกสวนสัตว์), ปัณณวัฒน์ สุภาพรรณชาติ (เรียนต่อ)',
        '📚 Cumulative — exam ออกได้ทุกสัตว์ที่เรียนตลอดเทอม',
      ],
    },
    topics: {
      'bird-noninfect': { lecturerNote: 'รวม handling, anesthesia, blood collection, cloacal papilloma' },
      'bird-infect': { lecturerNote: 'Pacheco, PDD, Polyoma, PBFD, Avian Bornavirus etc.' },
      'zoo-vet': { lecturerNote: 'One Health, conservation, welfare (Five Domains), quarantine' },
      'field-vet': { lecturerNote: 'Field work, vaccine programs, wildlife health' },
      'wildlife-career': { lecturerNote: 'ECZM, ACZM, residency USA/EU, Fulbright/Chevening/Erasmus' },
      reptile: { lecturerNote: 'MBD, thermoregulation, terrarium gradient' },
      ferret: { lecturerNote: 'Insulinoma + adrenal disease' },
    },
  },
  practrum: {
    examFormat: {
      weight: 'Mid + Final + ปฏิบัติการ',
      examDate: '6 พ.ค. 2569 (week 27 เม.ย. – 12 พ.ค.)',
      notes: [
        '📅 Final scope = post-midterm (Week 8-13), 8 หัวข้อหลัก',
        '👨‍🏫 Course coordinator: อ.น.สพ.ดร.รุจิกร จงสุวรรณวัฒนา (RJ)',
        '🎯 ปฏิบัติการศัลยกรรม + สูติศาสตร์ + ตรวจสุขภาพ — เน้น vivid procedural details',
        '📦 Mined sources: Sunsun84 (Vet 84 mind map, 8 หน้า) + Lecture 2026 (Penile deviation, Rumenotomy slides)',
        '⚠️ Topics ที่ Sunsun84 มีแต่ตารางสอน 2026 ไม่ระบุชัด ซ่อนเป็น uncertain-scope',
      ],
    },
    topics: {
      'penile-deviation': { lecturerNote: 'Indications: heat detector bull / semen collecting bull, Sedation: Xylazine 0.05-0.1 mg/kg IM/IV, Local: Lidocaine 2%, ABO: Pendistrep L.A. 20,000 IU/kg IM, NSAID: Phenylbutazone 2-5 mg/kg IV, Topical: Banocin, Restraint: Hannover trolley' },
      'hoof-trim': { lecturerNote: 'ผู้สอนเปลี่ยน — ปี 83 (2023) Aj. ศิรินันท์ พรรณระวี สอน lameness, ปี 86 Aj. ปิยะณัฐ ประสมศรี (PP) สอนแทน — เนื้อหา core เทียบกันได้ (Treponema, sole ulcer, digital amputation) แต่ emphasis อาจต่างกัน, Routine claw care: foot bath + claw trimming, Infectious: digital dermatitis (Treponema) / foot rot (Fusobacterium necrophorum + Dichelobacter nodosus) / interdigital fibropapilloma, Non-infectious: laminitis (carb overload) / sole ulcer (lateral claw hindlimb) / interdigital fibroma (corn), Digital amputation S2 = distal 3rd middle phalanx', lecturerNoteKind: 'caveat' },
      'animal-nutrition': { lecturerNote: 'DMI calculation จากสูตรอาหาร, roughage:concentrate ratio, TMR vs partial mixed ration, เปรียบเทียบกับความต้องการโภชนะของโค' },
      'cow-restraint': { lecturerNote: 'Halter, casting (Reuff/Burley method), squeeze chute, tail jack, Hannover trolley, safety considerations, ใช้ Leg rope พาดข้อเท้า' },
      'bovine-anesthesia': { lecturerNote: 'Auriculopalpebral block (motor fiber Orbicularis oculi), Peterson n block (eyeball), Paravertebral: Proximal (T13/L1/L2/L3 transverse process) vs Distal (T13/L1/L2/L4), Epidural: @แพะแกะ lumbosacral, @วัว sacrococcygeal, Lidocaine 1 mg/5 kg = laparotomy, 7 kg = perineal, Cornual n block (dehorning)' },
      'parturition-fetotomy': { lecturerNote: 'Hidden — theory was Week 7 (Mid scope demo, สาธิตการจัดท่า + Fetotomy), re-encountered Week 10-12 practice rotation, scope cross-over uncertain → ซ่อนไว้จนกว่า Palm จะ confirm, 4 ข้อใน DB ภายใต้ topic นี้', lecturerNoteKind: 'caveat' },
      rumenotomy: { lecturerNote: 'อ.เอกพล (EA) Department of Veterinary Surgery, ปก slide 2026 ระบุชัด, Indications: hardware disease (TRP), frothy bloat, FB, choke, vagal indigestion, persistent rumen impaction, exploration, Approach: Left flank paralumbar fossa standing, ห่างจาก last rib 3-5 cm, incision 20-25 cm, 2-layer closure (simple continuous + continuous Lembert, mid-term absorbable), Complications: peritonitis, incisional infection, lack of improvement, Post-op: Flunixin 1.1-2.2 mg/kg IV + Procaine PCN 22-66k U/kg IM/SC ≥3 days' },
      dehorning: { lecturerNote: 'Cornual n block + Lidocaine ยาชา, อายุ <2m = Horn bud → Debudding (hoof knife/tube/calf dehorner gauge/50% CaCl2), adult = Tube/Robert dehorner, Obstetric wire (Gigli), Risk: frontal sinus fracture → sinusitis/empyema, Tx open drainage = Trephination ~2.5cm' },
      'uncertain-scope': { lecturerNote: 'พี่มด (5 hernia) + พี่ลี (5 esophageal) + พี่พล (5 head/neck/eye) + พี่ดิติศักดิ์ (5 udder/teat T/F) + พี่แนน (5 foot/tendon), ปีก่อนอาจ midterm, ปี 86 ตารางไม่เห็นชัด — ซ่อนไว้ก่อนรอ verify' },
      'mahahon-practrum-surgery': { lecturerNote: '10 ข้อจาก (Final) Prac Rum Final 86 PDF, verified จาก TJ red highlights + พี่พล/sunsun84 ค่าตอบ, rumen anatomy, rumenotomy indications/closure, calf NPO, xylazine dose, lidocaine duration, paravertebral L1, caudal epidural S5-C1, propofol NOT used' },
      'mahahon-practrum-silage': { lecturerNote: '5 ข้อ ปรนัย — อ.น้ำบอกแนวข้อสอบ "ชนิดของอาหารหยาบและประเมินคุณภาพอาหารหยาบหมัก", หัวข้อหลัก: กลิ่น (เปรี้ยว lactic), pH<4, สี (เขียวปนน้ำตาล), ความชื้น 60-70%, ระยะเวลาหมัก 21d ขั้นต่ำ' },
      'mahahon-practrum-feed': { lecturerNote: '5 ข้อ — สูตร DMI, R:C ratio (50:50 high-yield), Particle size >19mm peNDF, NEL คือ, NDF vs ADF, จาก Feed mgt page ของ (Final) PDF p2' },
      'mahahon-practrum-dystocia': { lecturerNote: '5 ข้อ (2 match-type 12 ท่า A-L + 3 MCQ correction), อาจารย์บอกออกข้อสอบวาดรูปคลอดยาก ต้องเตรียมดินสอ+ยางลบ, หมาหอนนี้ฝึก map ชื่อ/ท่า ก่อน + รู้วิธี mutation ก่อนวาด' },
      'mahahon-practrum-penile': { lecturerNote: '6 ข้อ — Palm เพื่อนถามมา, อ.บอกอ่านคร่าวๆ ให้รู้หลักการ, 3 types penile deviation (spiral/ventral/S-shape) + apical ligament + reinforcement surgery + caudal epididymectomy → teaser bull concept' },
    },
  },
  cliapprum: {
    examFormat: {
      weight: 'คาบละ 15 คะแนน, จำนวนข้อขึ้นกับอาจารย์',
      examDate: '8 พ.ค. 2569',
      choiceCount: 4,
      notes: [
        '✴️ อ.ศวิตา (Sawita): 3 คาบ × 15 ข้อ = 45 ข้อ (main scope per scope text)',
        '🎯 Topics: GI Surgery (Sawita) + Anesthesia (อ.ภัทร์มนฉัตร PB) + Metabolism/Nutrition + GI VDTT + Hoof Health',
        '📦 Mined: Clin App Ruminant - Final.pdf master + Ruminant_Anesthesia.pdf + scope text',
        '⚠️ การประเมินสุขภาพ holistic — Feces Score / Locomotion Score / DMI / NEFA / BHBA',
      ],
    },
    topics: {
      'metabolism-nutrition': { lecturerNote: 'อ.ปิยะณัฐ (PP) สอนทั้ง Metabolism+Nutrition และ Hoof Health ใน Clin App Rum 2026, Clinical Dashboard Framework 5 sections: DMI / Nutritional values / Nutrient requirements / R:C ratio + milk fat / Particle size, Transition period, Subclinical Ketosis, NEB, Feces Score 1-5, Locomotion Score 1-5, BCS' },
      'ruminant-anesthesia': { lecturerNote: 'Local + General anesthesia, ET intubation, Patient prep (PE/lab/fasting, Cow 24-48h food / 12-24h water), Catheters jugular 14ga, Maintenance fluid 4-8 ml/kg/h, Hypotension correction 10-25 ml/kg/h, Potential GA problems: regurgitation (active vs passive) / bloat / respiratory complication / hypoventilation / nerve paralysis, Preanesthetics: Anticholinergics, Sedatives: Benzodiazepines + Phenothiazines, Local: Auriculopalpebral / Peterson / Retrobulbar / Paravertebral / IV regional (Bier block)' },
      'gi-surgery-sawita': { lecturerNote: '⭐ MAIN SCOPE 45 Q, 3 lectures: GI Surgery I/II/III, Topics: Rumenotomy / LDA + RDA correction (right omentopexy + left abomasopexy) / Abomasal volvulus / Cecal dilatation & dislocation (CDD), Typhlotomy / Trocharization for bloat / TRP (Hardware disease) management' },
      'gi-vdtt': { lecturerNote: 'อ.ธนศักดิ์ (TB) จากปก slide 2026 GI_VDTT.pdf, "Ruminant Gastrointestinal Disorder", Internal medicine approach: GI atony / Hyper-Hypomotility / Acidosis (pH <5.5) / Alkalosis (>7.0 inactivate rumen) / Methylene blue test (3-6 min normal) / Sediment activity 4-8 min / Gram stain rumen fluid (gram+ predominate normal, gram- shift = acidosis)' },
      'hoof-health-fleet': { lecturerNote: 'อ.ปิยะณัฐ (PP, pptx slide 1 ระบุ) สอนทั้ง Vet Prac Rum hoof+nutrition และ Clin App Rum hoof fleet, Framework 4 elements (T-L-I-I): Timing (work flow น้อย คนน้อย โคเดินอิสระ เวลาประณีต), Location (พื้นเรียบไม่ลาด, ระยะเดิน ≥4m), Identification (ครบทุกตัว), Interpretation (มี RT ปีละ 2 ครั้ง vs ไม่มี RT), Routine trimming 6-12 เดือน, Sole ulcer / White line / Infectious / Laminitis (feeding mgt) / Iatrogenic' },
      'mahahon-cliapprum-anes': { lecturerNote: 'จาก TJ p1-2 — General anes problems (regurg/bloat/respi/hypovent/nerve paralysis) + Diazepam vs Midazolam (insoluble vs water-soluble) + Acepromazine ระวัง bull (penile prolapse) + Xylazine sensitivity Brahmans>Hereford>Holstein + Standing sedation 0.1-0.2 mg/kg + Lidocaine toxic 10 mg/kg + Peterson block (enucleation) + Bier block + Paravertebral T13/L1/L2 vs L1/L2/L4 + Epidural lumbosacral (small) vs sacrococcygeal (cattle)' },
      'mahahon-cliapprum-givdtt': { lecturerNote: 'จาก TJ p3 — Vet 85 ตรง 10 ข้อ + Vet 84 8 ข้อ — Signs ของ GI dysfunction + Wither test grunting + Ping sound right (RDA, RTA) + Feces oily sheen = LDA + Methylene blue <3 min = grain engorgement + Rumen pH 5.5-7.5 normal + Rumen contraction 1-2/3min + Foamy bloat hypermotility early phase' },
      'mahahon-cliapprum-sawita-gi': { lecturerNote: 'จาก Sawita I+II 2026 slide + 🍅 Tomato p13-15 — Hernia composition (ring/content/sac) + Umbilical (T. pyogenes infection, conservative <2cm vs sx >5cm, mesh >10-15cm) + Inguinal scrotal (Beef>Dairy, Polled Hereford, Lt>Rt, 1-2 fingers normal vs >4 fingers risk) + Diaphragmatic (water buffalo more susceptible, reticulum common content, ventilator + 2-phase surgery for adult) + Lidocaine vs Bupivacaine onset/duration' },
      'mahahon-cliapprum-piyanat-hoof': { lecturerNote: 'จาก 🍅 Tomato p20-24 (อ.ปิยะณัฐ hoof health คาบ) — Lameness 90/90 rule (90% from claw, 90% lateral claw) + Sole 8mm thick + Foot bath 4% formalin หรือ 5% Cu/Zn sulfate + DD M0-M4 staging (Treponema) + Foot rot (Fusobact necrophorum + Dichelobacter, penicillin G) + Laminitis pathway (carb→acidosis→endotoxin→histamine→MMP) + Sole ulcer wooden block opposite + Digital amputation S1/S2/S3 levels + 4-point nerve block. ⚠️ ตอน 2026 Sawita III ไม่สอน loco/hoof — ย้ายมาที่ topic นี้เพื่อตรงผู้สอนจริง' },
      'mahahon-cliapprum-sawita-respi': { lecturerNote: 'จาก Sawita III 2026 slide (HEAD REGION + RESPIRATORY SURGERY) + 🍅 Tomato p17-19, p25-26 — Dehorning age (<2m bud / 2-4m connect frontal / >4m sinus open) + Cornual nerve block 2% lidocaine 3-10ml + Methods (chemical paste KOH/NaOH young / thermal portable / cutting / cosmetic) + Sinusitis (frontal > maxillary, trephination 4cm caudal to orbit + lavage 10-12 days) + Esophageal choke (cervical FB, orogastric tube swallow reflex test) + Enucleation (Auriculopalpebral + Retrobulbar 4-point 15ml lidocaine) + Udder/Teat surgery + Urethrostomy (low urethrostomy at distal sigmoid flexure)' },
      'uncertain-scope': { lecturerNote: 'Q136 (Medial patella desmotomy) + Q139 (BSP type) จาก Vet 84 past paper, ไม่ตรงตาม Clin App Rum 2026 scope (Sawita = GI surgery), ซ่อนไว้รอ verify' },
    },
  },
  engprof: {
    examFormat: {
      weight: 'Final 30% (Mid 30 + Final 30 + งาน 25 + ฟรี 5 + อื่นๆ ~10)',
      notes: [
        '📅 Final = Units 4-5, 35 points (30%), 28 เม.ย. 13:00-15:00, VET6 807',
        '📖 Part I — Reading Vet Research Papers (20 pts): short answers + T/F',
        '✍️ Part II — Writing a 150-word Summary (15 pts): Content 7 + Org/Grammar 5 + Paraphrase 3',
        '⚠️ Deduct 1 point ถ้า summary > 180 words, -2 points ถ้า > 200 words',
      ],
    },
    topics: {
      'research-paper-structure': { lecturerNote: 'Introduction, Methodology, Results, Discussion/Conclusion, ส่วนละทำหน้าที่ต่างกัน — รู้ว่าข้อมูลอยู่ที่ไหน' },
      'research-design': { lecturerNote: 'Case report / Case-control / Cohort / Clinical Trial / RCT / Cross-sectional, ดูคำบรรยายแล้วบอกชนิดได้' },
      'academic-writing': { lecturerNote: 'Review article structure, 5 ขั้นตอนเขียน, AMA citation' },
      paraphrasing: { lecturerNote: 'Synonyms, active↔passive, parts of speech, sentence markers, structures, acceptable vs unacceptable' },
      'summary-writing': { lecturerNote: '150-word target, main idea + key details, own words, ห้าม opinion/invented material' },
    },
  },
  epidemiology: {
    examFormat: {
      weight: '3 หน่วยกิต (2.0-0.0-4.0) ตัดเกรดอิงเกณฑ์ A ≥ 80, B+ ≥ 75, B ≥ 70, C+ ≥ 65, C ≥ 60, D+ ≥ 55, D ≥ 50',
      notes: [
        '🗓 ไม่มีสอบกลางภาคตามตารางสอบทางการ 2569 — เนื้อหาบรรยาย 3 ส.ค. ถึง 14 ก.ย. 69 รวมสอบปลายภาค 4 ธ.ค. 69 เวลา 08.30-11.30',
        '⚠️ หัวข้อวันที่ 28 ก.ย. (Emerging Infectious Diseases & Pandemic Preparedness, Economics and Decision Tools) ตารางกำกับว่า "สอนแต่ไม่ออกข้อสอบ"',
        '👥 อาจารย์ — NC ศ.น.สพ.ดร.นิวัตร จันทร์ศิริพรชัย (ผู้ประสานงาน), CI ศ.น.สพ.ดร.ชัยเดช อินทร์ชัยศรี, VH ผศ.น.สพ.ดร.วชิรา หุ่นประสิทธิ์, SJ รศ.สพ.ญ.ดร.สหฤทัย เจียมศรีพงษ์, TC อ.สพ.ญ.ดร.ฐนิชา ชาญชัยเดชาชัย, NB สพ.ญ.นพวรรณ บัวมีธูป',
        '🧪 ต้องเข้าเรียนอย่างน้อย 80% จึงมีสิทธิ์สอบ ปฏิบัติการ Module 1-4 แบ่ง 5 กลุ่มใหญ่ กลุ่มละ 4 กลุ่มย่อย จับสลาก present',
        '📚 เอกสารรุ่นก่อนมีชุดกลางภาคและชุดรวมวิชา ใช้เป็นสัญญาณหัวข้อซ้ำเท่านั้น เพราะปี 2569 ประเมินในสอบปลายภาค',
      ],
      source: 'ประมวลรายวิชา 3107508 (2026_1) myCourseVille + กำหนดการบรรยาย 3107508 + ตารางสอบภาคต้น 2569 (อัปเดต 20 ก.ค. 69)',
    },
    topics: {
      'epidem-disease-transmission': { lecturerNote: 'ตารางบรรยาย 2569 (3 ส.ค. ภาคบ่าย) — ไม่ใช่ อ.สหฤทัย อย่างที่สรุปรุ่นก่อนระบุ' },
      'epidem-govt-policy': { lecturerNote: 'รวม พรบ.โรคระบาด 2558' },
      'epidem-applied-stats': { lecturerNote: 'ตารางบรรยาย 2569 (7 ก.ย.) — ไม่ใช่ อ.วชิรา อย่างที่สรุปรุ่นก่อนระบุ' },
      'epidem-software': { lecturerNote: 'WinEpiscope, EpiInfo, EpiTool, SPSS' },
      'epidem-eid-pandemic': { lecturerNote: 'ตารางกำกับว่า สอนแต่ไม่ออกข้อสอบ', lecturerNoteKind: 'caveat' },
      'epidem-economics': { lecturerNote: 'ตารางกำกับว่า สอนแต่ไม่ออกข้อสอบ', lecturerNoteKind: 'caveat' },
      'epidem-ppp': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — มาจากสรุปรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'epidem-asf': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — มาจากสรุปรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'epidem-fmd-strategy': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — มาจากสรุปรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'epidem-lumpy-skin': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — มาจากสรุปรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'epidem-big-data': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — มาจากสรุปรุ่นก่อน', lecturerNoteKind: 'caveat' },
    },
  },
  'aquatic-clinic': {
    examFormat: {
      weight: 'TBD',
      notes: [
        'กลางภาค Vet 86: อ.อรัญญา ปรนัย 63 ข้อ / อ.ภัทรพล ปรนัย 5 ตัวเลือก / อ.ฐนิดา ปรนัย — จากที่รุ่นแจ้งไว้เอง',
        'ของรุ่น Vet 85 ไม่เท่ากัน: สรุปของรุ่นนั้นเขียนว่า อรัญญา 40 ข้อ / ภัทรพล 40 ข้อ + โบนัส 2 / ฐานิดา 10 ข้อ + เขียน 3 — เก็บไว้เป็นหลักฐานว่ากระดาษต่างรุ่นจริง',
        '📚 มี past papers: ข้อสอบ Aquatic Organization VET84 + เฉลย, aquatic med ติ๊กข้อสอบ',
        '📌 ข้อสอบเก่ามีทั้ง Vet80-pi-Che + Vet84 — Vet 84 ตรง curriculum ปัจจุบันมากกว่า',
      ],
    },
    topics: {
      'aqua-intro-thailand': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น' },
      'aqua-fish-biology': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น' },
      'aqua-life-support': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น' },
      'aqua-ornamental': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น' },
      'aqua-conservation': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น' },
      'aqua-amphibian': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น' },
      'aqua-frog-diseases': { lecturerNote: 'สอนรวมในคาบ Aquatic Amphibian Medicine ก่อนสอบกลางภาค ปกสไลด์ระบุ ผศ.น.สพ.ดร. ภัทรพล เปี่ยมสมบูรณ์' },
      'aqua-turtle': { lecturerNote: 'คาบ Aquatic Reptile Medicine ก่อนสอบกลางภาค ปกสไลด์ CHELONIAN ระบุ Thanida Haetrakul' },
      'aqua-shrimp-immunology': { lecturerNote: 'ปกสไลด์ Aquatic Animal Medicine: Economic spp. Class of 2026 ระบุ Patharapol Piamsomboon และตารางเรียน Vet 86 วางคาบนี้ก่อนสอบกลางภาค' },
      'aqua-fish-diseases': { lecturerNote: 'ตารางเรียน Vet 86 วาง Diseases in Fish and Shrimp Culture หลังสอบกลางภาค ปกสไลด์ระบุ Patharapol Piamsomboon', lecturerNoteKind: 'caveat' },
      'aqua-shrimp-diseases': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น' },
      'aqua-aquarium-vet': { lecturerNote: 'ตารางเรียน Vet 86 วาง Aquarium Management & Medicine หลังสอบกลางภาค ปกสไลด์ระบุ Assoc. Prof. Dr. Nantarika Chansue', lecturerNoteKind: 'caveat' },
      'aqua-toxicology': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) วางคาบ 3 พ.ย. 2569 หลังสอบกลางภาค + ปกสไลด์ Aquatic Toxicology', lecturerNoteKind: 'caveat' },
      'aqua-disease-control': { lecturerNote: 'ตารางเรียน Vet 86 (Course outline 2569) + ปกสไลด์ของคาบนั้น คาบ 10 พ.ย. มีผู้แทน มกอช. ร่วมสอน' },
    },
  },
  'avian-medicine': {
    examFormat: {
      weight: 'Midterm 54 : Final 46 (ตารางสอน 2569)',
      notes: [
        '🗓 Midterm 21 ก.ย. 69 13.00-15.00 — เนื้อหา 4 ส.ค. ถึง 15 ก.ย. 69 (ครั้งที่ 1-7: ND/IB/ILT/AMPV/Pox, Mycoplasmosis, Coryza/Cholera/E. coli, Intro/AI/Egg breakout, IBD/Neoplastic/CIA/Reovirus, RSS/Coccidiosis/NE/Leukocytozoonosis/Malaria, Salmonellosis/Adeno/AE/Omphalitis/Ascites/Staph)',
        '⚠️ ตารางเรียนของวิชาเขียนวันสอบกลางภาคเป็น 25 ก.ย. แต่ตารางสอบฝ่ายวิชาการ (Update 20 ก.ค. 69) กำหนด 21 ก.ย. 13.00-15.00 ห้อง B01-03 — แอปยึดตารางฝ่ายวิชาการ',
        '🗓 Final 2 ธ.ค. 69 08.30-10.30 — เนื้อหา 6 ต.ค. ถึง 3 พ.ย. 69',
        '⚖️ คะแนนรายอาจารย์ — ณทยา 23/0, สมศักดิ์ 15/0, จิโรจ 8/15, เกรียงวิชญ์ 8/16, นิวัตร 0/15 (mid/final)',
        '🎯 มิดเทอมหนักที่ ณทยา (23 จาก 54) กับ สมศักดิ์ (15) รวมกัน 38 จาก 54 คะแนน',
        '📚 มี past papers: key mid 5.1, avian med final สรุปจากรุ่นพี่ (เอิร์น/กั่ย), [mid] AVIAN MEDICINE bynandgate',
      ],
      source: 'ตารางเรียนวิชา Avian Medicine (3107510) + ตารางสอบภาคต้น 2569 (อัปเดต 20 ก.ค. 69)',
    },
    topics: {
      'avian-nd': { lecturerNote: 'ตารางสอน 2569 ครั้งที่ 1 (4 ส.ค.) — เปลี่ยนจาก อ.สมศักดิ์ ในปีก่อน' },
      'avian-ahra-set': { lecturerNote: 'ตารางสอน 2569 ครั้งที่ 7 (15 ก.ย.) — Adeno กับ Salmonella แยกเป็นหัวข้อของตัวเองแล้ว' },
    },
  },
  'poa-clinical': {
    examFormat: {
      // ยังไม่ทราบสัดส่วน — เดิมช่องนี้มี note ภายในที่หลุดขึ้นการ์ดวิชา
      weight: '',
      notes: [
        '🗓 ไม่มีสอบกลางภาคและปลายภาคในตารางสอบฝ่ายวิชาการ ภาคต้น 2569 (Update 20 ก.ค. 69) — ประเมินจากงานระหว่างเรียน',
        '📌 ไม่มี past-paper สรุป ใน cache (อาจมีในเทอม) — Q seed ต้องอาศัย POA Y4 (COM III) pattern, Chutirat + Krissda สอนทั้งสองชั้นปี',
        '🩺 Format: case-based POA per chief complaint',
      ],
    },
  },
  'milk-meat-hygiene': {
    examFormat: {
      weight: 'Mid และ Final แยกกัน บรรยายวันพุธ 09.00-12.00 ห้อง 807 ตึก 60 ปี',
      notes: [
        '🗓 Midterm 21-25 ก.ย. 69 — ออกเฉพาะครึ่ง "สุขศาสตร์น้ำนม" บรรยาย 5 ส.ค. ถึง 16 ก.ย. 69',
        '🗓 Final 23 พ.ย. – 4 ธ.ค. 69 — ครึ่ง "สุขศาสตร์เนื้อสัตว์" เริ่ม 30 ก.ย. (Cleaning) ถึง 18 พ.ย.',
        '🥛 ขอบเขตมิดเทอม — Farm biosecurity, Intro milk hygiene, Cow mastitis, Milk storage & transportation, Determination of milk quality, Composition & quality of raw milk, Standard of raw milk & dairy products, Milk microbiology, Milk borne pathogens, GMP/HACCP, Processing technologies',
        '📚 มี สรุป+บันทึก folders ทั้ง mid และ final',
        '📅 Molecular meat sci section revised 2023',
      ],
      source: 'ตารางสอนวิชาสุขศาสตร์น้ำนมและเนื้อสัตว์ (3109503) ภาคต้น 2569 — ผู้ประสานรายวิชา ศ.สพ.ญ.ดร. รุ่งทิพย์ ชวนชื่น',
    },
    topics: {
      'milk-quality-composition': { lecturerNote: 'ตารางสอน 2569 (2 ก.ย.) — ไม่ใช่ อ.รุ่งทิพย์ อย่างที่สรุปรุ่นก่อนระบุ' },
      'milk-biosec-dairy': { lecturerNote: 'ภาควิชาสัตวบาล (ไม่ใช่ SJ/RC/SP)' },
      'meat-microbiology': { lecturerNote: 'Corrected 2026-05-12 — slide cover names TL (ผศ.ธราดล), not SP' },
      'meat-molecular': { lecturerNote: 'Revised 2023 section, slide cover names RC' },
      'meat-pest-control': { lecturerNote: 'Per course schedule (ศ.น.สพ.ดร. ศุภชัย เนื้อนวลสุวรรณ), not SP' },
    },
  },
  'one-health': {
    examFormat: {
      weight: 'Midterm และ Final แยกกัน บรรยายพุธ 13.00-14.00 ห้อง 807 ตึก 60 ปี',
      notes: [
        '🗓 Midterm 21-25 ก.ย. 69 — บรรยาย 5 ส.ค. ถึง 16 ก.ย. 69 และ Final 23 พ.ย. – 4 ธ.ค. 69',
        '📖 ขอบเขตมิดเทอม 6 หัวข้อ — Role of vet in OH, One World-One Health concept, combat emerging/re-emerging diseases, Global OH activity network, OH communication skills, Transdisciplinary collaboration',
        '💻 หัวข้อ AMR (30 ก.ย.) เรียนออนไลน์',
        '📊 ตัดเกรดอิงเกณฑ์ น้ำหนักกลางภาคและปลายภาคตามจำนวนคาบ (กลางภาค 6 คาบ ปลายภาค 8 คาบ)',
        '📚 มี past papers: เขียนสรุปข้อสอบพี่ปั้ก, -OH final, --ไฟนอลวันเฮ้ว',
        '🐘 มี handout เรื่อง elephant ที่ไม่แจกในห้อง (referenced in สรุป)',
      ],
      source: 'ตารางสอนวิชาสุขภาพหนึ่งเดียว (3109502) ภาคต้น 2569 — ผู้ประสานรายวิชา รศ.สพ.ญ.ดร.สหฤทัย เจียมศรีพงษ์; การตัดเกรดอิงเกณฑ์และน้ำหนักกลางภาคปลายภาคตามจำนวนคาบ: ประกาศในกลุ่มไลน์ชั้นปี 28 ต.ค. 69',
    },
    topics: {
      'oh-env-carcinogen': { lecturerNote: 'ตารางสอน 2569 (21 ต.ค.) — ไม่ใช่ อ.สหฤทัย อย่างที่สรุปรุ่นก่อนระบุ' },
      'oh-env-mutagen': { lecturerNote: 'ตารางสอน 2569 (28 ต.ค.) — ไม่ใช่ อ.สหฤทัย อย่างที่สรุปรุ่นก่อนระบุ' },
      'oh-amr': { lecturerNote: 'เรียนออนไลน์ 30 ก.ย. 69 (ตารางสอน 2569 วางไว้ 14 ต.ค.)' },
      'oh-integrating-epi': { lecturerNote: 'ไม่อยู่ในตารางสอน 2569 — มาจากสรุปรุ่นก่อน', lecturerNoteKind: 'caveat' },
    },
  },
  'food-industry': {
    examFormat: {
      weight: 'กลางภาค 40% ตามสัดส่วนชั่วโมงเรียน (คะแนนดิบกลางภาค 35 คะแนน)',
      source: 'ประกาศในกลุ่มไลน์ชั้นปี 28 ต.ค. 69: คะแนนดิบกลางภาค 35 คะแนน คิดเป็น 40 จาก 100 ตามสัดส่วนชั่วโมงเรียน',
      notes: [
        '📚 มี past papers: FIQC midterm map, [final] mini survival kit FIQC, FIQC อ่านไม่ทันก็ต้องทันจ้า',
        '🗓 ปลายภาค: HACCP และมาตรฐานส่งออก (14 ต.ค.), สัตว์น้ำและผลิตภัณฑ์ (28 ต.ค.), ตรวจสอบคุณภาพเนื้อสัตว์ (11 พ.ย. 69)',
      ],
    },
    topics: {
      'fiqc-livestock-qc': { lecturerNote: 'ตารางเรียนวิชา 3109501 ปีการศึกษา 2569 คาบ 9 ก.ย. 69 ระบุ สพ.ญ.ดร. มินตรา ลักขณา' },
      'fiqc-aquatic': { lecturerNote: 'ตารางเรียน 3109501 ปี 2569 (28 ต.ค. 69)' },
      'fiqc-meat-qc': { lecturerNote: 'ตารางเรียน 3109501 ปี 2569 (11 พ.ย. 69) เป็นการบรรยายเชิงปฏิบัติการ ผู้สอน VPH staff' },
    },
  },
  'equine-medicine': {
    examFormat: {
      weight: 'กลางภาค 40% ปลายภาค 50% เข้าเรียน 10% (ประมวลรายวิชา 3106510 ปี 2569)',
      notes: [
        '🗓 ปลายภาคมีข้อเขียนแนว POA และ POA ดึงเนื้อหาได้ทุกหัวข้อ รวมหัวข้อที่สอบกลางภาคแล้ว (แจ้งในกลุ่มรายวิชา 9 ส.ค. และ 16 ก.ย. 69)',
        '💻 สอบ e-exam บน iPad ทั้งข้อกาและข้อเขียนพิมพ์ตอบ',
        '📚 มี past papers: 13 - รวมพวกจดไม่ทัน + เอกสารบันทึกหลังสอบ, K1-4 Final พี่อ๋อง, สรุปม้าอัพเดต',
        '⚠️ "เอกสารบันทึกหลังสอบ" doc — ใช้ examOrigin: "อิงแนวเดิม" + paraphrase + verify medicine',
        '📌 ข้อสอบเก่า Vet 80-83 ช่วง bridge สมัย อ.เธียรวุฒิ/อ.สุเมท → ปัจจุบัน อ.Teerapol เป็น lead',
      ],
    },
    topics: {
      'equine-intro': { lecturerNote: 'ตารางสอน Vet 86 3106510 (2569)' },
      'equine-nutrition': { lecturerNote: 'ตารางสอน Vet 86 3106510 (2569)' },
      'equine-acupuncture': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — หัวข้อจากรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'equine-tendon': { lecturerNote: 'ไม่มีคาบหัวข้อนี้ในประมวลรายวิชา 2569 แต่ไม่มีประกาศว่าตัดออกจากปลายภาค จึงยังนับเป็นเนื้อหาปลายภาค', lecturerNoteKind: 'caveat' },
      'equine-dentistry': { lecturerNote: 'ตารางสอน Vet 86 วาง Equine Dentistry and Oral surgery วันที่ 3 จาก 9 คาบก่อนสอบกลางภาค' },
      'equine-gi': { lecturerNote: 'ปกสไลด์ EQUINE GASTROINTESTINAL SYSTEM I และ II ระบุ Instructor: Sawita Santiviparat และตารางสอน Vet 86 ระบุ SS ทั้งสองคาบ' },
      'equine-colic-bestfit': { lecturerNote: 'ตารางสอน Vet 86 3106510 (2569)' },
      'equine-colic-surgery': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — หัวข้อจากรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'equine-farabella': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — หัวข้อจากรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'equine-tumors': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — หัวข้อจากรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'equine-rvf': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — หัวข้อจากรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'equine-lapove': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — หัวข้อจากรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'equine-ortho': { lecturerNote: 'ไม่อยู่ในตารางบรรยาย 2569 — หัวข้อจากรุ่นก่อน', lecturerNoteKind: 'caveat' },
      'equine-pythium': { lecturerNote: 'สอนในคาบ infectious disease 15 ต.ค. 2569' },
      'equine-ophth': { lecturerNote: 'ตารางสอน Vet 86 3106510 (2569)' },
      'equine-respi': { lecturerNote: 'ตารางสอน Vet 86 วาง Equine respiratory diseases เป็นคาบสุดท้ายก่อนสอบกลางภาค (Vet 85 เรียนหลังสอบ)' },
      'equine-neonatal': { lecturerNote: 'ปีนี้สอนในวิชา Equine Repro (29 ต.ค. 2569)', lecturerNoteKind: 'caveat' },
    },
  },
  'equine-repro': {
    examFormat: {
      weight: 'Mid + Final separate',
      notes: [
        '📚 มี past papers: [final] REPROD HORSE bynandgate, K5,6 สรุปพี่ผึ้ง, K1-4 Final พี่อ๋อง, Mid Horse Repro exam',
        '📌 ข้อสอบเก่ามีทั้ง mid + final scope',
      ],
    },
  },
  zoonoses: {
    examFormat: {
      weight: 'Midterm + Final (ตารางสอบทางการ 2569)',
      notes: [
        '🗓 Midterm 25 ก.ย. 69 08.30-11.30 และ Final 26 พ.ย. 69 13.00-16.00',
        '📚 มี past papers หนาแน่นที่สุดใน Y5: สรุป Zoonosis Final Vet 82 Myco/Protozoa ครอบคลุมมาก, Zoonosis Final 82 อ่านสรุปนี้ตรง, 2 Bacterial zoonoses ซซดาวบันทึก Vet 84, สรุปข้อสอบพาร์ทพี่เอิน, จดข้อสอบพี่ซุป Mycozoonosis',
        '🏛 Course code ปัจจุบันคือ 3109504 ตาม MyCourseVille 2026/1 และตารางสอบทางการ; รหัสอื่นในเอกสารเก่าไม่ใช้ map รุ่น Vet 86',
        '👨‍🏫 Alongkorn = VPH dept head, anchored',
        '📝 คะแนน: เข้าเรียน 10 รายงาน Zoonotic disease 10 สอบกลางภาคและปลายภาค 80 (ประมวลรายวิชา 2569) ส่งรายงานทาง MCV ภายใน 4 ธ.ค. 69',
      ],
    },
    topics: {
      'zoo-corona': { lecturerNote: 'ปกสไลด์ Coronaviruses ระบุ Waleemas Jairak องค์การสวนสัตว์ คาบนี้ย้ายจาก 14 ส.ค. มาสอนวันที่ 28 ส.ค. 69' },
      'zoo-ebola-nipah': { lecturerNote: 'ตารางเรียน 2569 คาบ 14 ส.ค. 69 ระบุ สพ.ญ.ดร. วลีมาศ ใจรักษ์, น.สพ. ชนกันต์ นาสำราญ และ อ.สพ.ญ.ดร. กมลพรรณ เจริญกุล ผู้ประสานรายวิชา ส่วนโคโรนาไวรัสย้ายไป 28 ส.ค. เนื้อหาคาบนี้บรรยายโดยวิทยากรรับเชิญที่เป็นนิสิตปริญญาเอก ร่วมกับผู้ดำเนินคาบ ในคลิปไม่ได้เอ่ยชื่อเต็ม', lecturerNoteKind: 'caveat' },
      'zoo-ai-basic': { lecturerNote: 'ตารางเรียน 2569 คาบ 7 ส.ค. 69 ระบุวิทยากร สพ.ญ.ดร. นภวัลย์ บรรพพงศ์, สพ.ญ.ดร. สุภณัฐ บุญญาภิสิทธิโสภา และ สพ.ญ.ดร. สุพัศมา ไชยวงศ์ ร่วมกับผู้ประสานรายวิชา อ.สพ.ญ.ดร. กมลพรรณ เจริญกุล ในคลิปวิทยากรแนะนำตัวด้วยชื่อเล่น จึงยังจับคู่ชื่อเต็มไม่ได้', lecturerNoteKind: 'caveat' },
      'zoo-siv-civ': { lecturerNote: 'คาบ 7 ส.ค. 69 ส่วนไข้หวัดใหญ่สุกรและสุนัขสอนโดยผู้ดำเนินคาบ ซึ่งตารางเรียนระบุผู้ประสานรายวิชาคือ อ.สพ.ญ.ดร. กมลพรรณ เจริญกุล ในคลิปไม่ได้เอ่ยชื่อ ส่วน ศ.น.สพ.ดร. อลงกร อมรศิลป์ สอนเฉพาะบทนำชั่วโมงแรก', lecturerNoteKind: 'caveat' },
      'zoo-vbz': { lecturerNote: 'ตารางเรียน 2569 คาบ 14 ส.ค. 69 ระบุ สพ.ญ.ดร. วลีมาศ ใจรักษ์, น.สพ. ชนกันต์ นาสำราญ และ อ.สพ.ญ.ดร. กมลพรรณ เจริญกุล ผู้ประสานรายวิชา เนื้อหาคาบนี้บรรยายโดยวิทยากรรับเชิญที่เป็นนิสิตปริญญาเอก ร่วมกับผู้ดำเนินคาบ ในคลิปไม่ได้เอ่ยชื่อเต็ม', lecturerNoteKind: 'caveat' },
      'zoo-rabies': { lecturerNote: 'ประมวลรายวิชา 2569 คาบ 21 ส.ค. 69 ระบุ สพ.ญ. อรปวีณ์ สการะเศรณี ร่วมกับ อ.สพ.ญ.ดร. กมลพรรณ เจริญกุล' },
      'zoo-outbreak': { lecturerNote: 'ตารางเรียน 2569 คาบ 4 ก.ย. 69 ระบุ นพ.พีริยะ วตะกูลสิน กรมควบคุมโรค และท่านแนะนำตัวในคาบ' },
      'zoo-mycoses': { lecturerNote: 'ประมวลรายวิชา 2569 วาง Mycozoonoses วันที่ 2 ต.ค. 69 หลังสอบกลางภาค (รุ่นก่อนเรียนก่อนสอบ)', lecturerNoteKind: 'caveat' },
      'zoo-prion': { lecturerNote: 'ประมวลรายวิชา 3109504 ปีการศึกษา 2569' },
      'zoo-bacterial': { lecturerNote: 'ประมวลรายวิชา 3109504 ปีการศึกษา 2569' },
      'zoo-rickettsial': { lecturerNote: 'ปกสไลด์ Rickettsia zoonoses ระบุ Kamonpan Charoenkul สอนวันที่ 10 ก.ย. 69 ตารางเรียนเดิมวางไว้ 28 ส.ค.' },
      'zoo-helminthic': { lecturerNote: 'ปกสไลด์และตารางเรียน 2569 ระบุ รศ.น.สพ.ดร. ปิยนันท์ ทวีถาวรสวัสดิ์ สอนวันที่ 10 ก.ย. 69' },
      'zoo-eid-cuvet': { lecturerNote: 'ปกสไลด์ Emerging virus ระบุ Navapon Techakriengkrai สอนวันที่ 28 ส.ค. 69' },
      'zoo-protozoal': { lecturerNote: 'ปกสไลด์ Protozoal Zoonoses ระบุ Woraporn Sukhumavasi ตารางเรียน 2569 วางไว้ 18 ก.ย. 69 และยังไม่มีคลิปของคาบนี้' },
    },
  },
  'swine-clinic': {
    examFormat: {
      weight: 'กลางภาค คาบ 1-7 (อธิภู, พรชลิต) ปลายภาค คาบ 8-15 (พรชลิต, สุพจน์, รุ่งธรรม) ตามตารางสอน 3107507 ปี 2569',
      notes: [
        '📚 มี past papers: แบบทดสอบอธิภู, [final] SWINE MEDICINE bynandgate (+ จดเพิ่ม Vet 81), เฉลย swine med by p run',
        '⚠️ "ข้อสอบจานพรชลิต 84 ไม่ใช่คำตอบ" — past-paper note, ใช้ examOrigin "อิงแนวเดิม" + paraphrase',
        '📌 Trichinosis อยู่ในคาบเดียวกับ FMD, PCV, trypanosomiasis และหนอนพยาธิ',
      ],
    },
    topics: {
      'swine-pornchalit-set': { lecturerNote: 'ปลายภาค 2569 อาจารย์คาดว่าส่วนของท่านน่าจะเหลือเฉพาะ reproductive disease ราว 1-2 ข้อ (คาบ 9 ต.ค. 2569 นาที 112:05-112:18)' },
      'swine-control-dx': { lecturerNote: 'สอนหลังกลางภาค (คาบ 9 ต.ค. 2569) จึงยังนับเป็นเนื้อหาปลายภาค แต่อาจารย์บอกว่าเรื่อง management ในคาบนี้ให้รู้ไว้ใช้ตอนฝึกงาน (นาที 4:23) และคาดว่าปลายภาคส่วนของท่านน่าจะเหลือเฉพาะ reproductive disease (นาที 112:05-112:18)' },
    },
  },
  vca: {
    examFormat: {
      weight: 'ใบประกอบวิชาชีพ — ครอบคลุมทุกรายวิชาคลินิก Y5',
        perSession: 'เลือกฝึกตามหัวข้อหรือจำนวนข้อที่มีเวลา',
        totalEstimate: 'ครอบคลุมชนิดสัตว์และพื้นฐานทางสัตวแพทย์ จำนวนข้อแสดงจากคลังที่พร้อมฝึก',
      choiceCount: 5,
      notes: [
        'สอบรอบ 1/2570 วันที่ 5-6 มิ.ย. 2570 หมวด 2 ช่วงบ่ายวันแรก หมวด 3 ช่วงเช้าวันที่สอง ตามที่ฝ่ายวิชาการคณะยืนยันเมื่อ 28 ต.ค. 2569 ยังรอประกาศทางการของศูนย์ประเมินฯ',
        'ข้อสอบหมวดละ 150 ข้อ แบบ 5 ตัวเลือก เป็นข้อสอบความจำราว 50-60 ข้อ และข้อสอบประยุกต์ราว 90-100 ข้อ ผ่านเมื่อได้ 55% ของแต่ละหมวด หรือ 83 ข้อ',
        'แหล่งข้อมูล: ชุด VCA ของ @Fukfangfluffy และคลังเอกสาร CUVET85 พร้อมชุดย้อนหลัง',
        'ข้อสอบ VCA รอบ 1/2569 ทั้งหมวด 2 และหมวด 3 ที่ผู้เข้าสอบบันทึกหลังสอบ พร้อมเฉลยและคำอธิบาย ข้อที่ยังตอบอย่างมั่นใจไม่ได้พักไว้ก่อน',
        'แบบฝึกที่เพิ่มเติมระบุหน้าและข้อจากต้นฉบับ รวมถึงแหล่งตรวจเทียบเมื่อมีการปรับเฉลย',
        'เปิดชุดเอกสารและข้อสอบย้อนหลังทั้งหมดได้จากคลังเอกสารของวิชานี้',
        'ข้อมูลย้อนหลังเป็นแนวทบทวน ไม่ใช่ประกาศขอบเขตหรือกำหนดการสอบรอบปัจจุบัน',
        'เลือกชุดฝึกจับเวลาเพื่อซ้อมทำข้อสอบ หรือฝึกทีละหัวข้อพร้อมอ่านคำอธิบาย',
      ],
    },
  },
  'rec-adv-bioscience': {
    examFormat: {
      weight: '2 credit ภาคปลาย 2567',
      notes: [
        '📋 มี course syllabus official (`0 - ประมวลรายวิชา`) — ทุก lecturer + topic ครบ',
        '🔬 13 lecturers, cross-cluster: Bacti/Myco/Viro/Immuno/Parasit + AVBD',
        '🎓 Course coordinator: Nuvee Prapasarakul (NP)',
      ],
    },
  },
  'ruminant-clinical': {
    examFormat: {
      weight: 'OSCE-based, official briefing 14 May 2025',
      notes: [
        '📋 มี OSCE briefing doc: รายละเอียดการสอบ_OSCE_14_May_2025',
        '🐄 Focus: Dairy Herd Health Management + Udder Health/Mastitis',
        '👩‍🏫 Sirirat Wataradee = Udder Health/Mastitis lead',
      ],
    },
  },
  'comp-med-clinic': {
    examFormat: { weight: 'OSCE', notes: ['ฝึกจากเกณฑ์สถานีตรวจและตารางวัคซีนในเอกสาร OSCE MED รุ่นก่อน'] },
  },
  'comp-repro-clinic': {
    examFormat: {
      weight: 'TBD',
      notes: [
        '📚 มี past papers: 7. ข้อสอบ 81 Anl Repro Clin (canine/feline content), 9. ข้อสอบฝึกงานคลินิกสูติกรรม ปี 5',
        '🐕 Subject ครอบคลุม small animal repro: vaginal cytology, pyometra, TVT, OVH, BPH, mammary tumor, pregnancy dx',
        '⚠️ Q seed จาก Vet 81 (ตรง 30% per Vet 83 commentary) — สอนเป็น concept-testing, ไม่ใช่ year-bound trivia',
      ],
    },
  },
  'livestock-pathology': {
    examFormat: {
      weight: 'TBD',
      notes: [
        '👨‍🏫 Lecturers สูง: Roongroje (DTBVP) + Sawang (Head, CU Vet Diagnostic Lab, DTBVP)',
        '📚 มี Swine path.pdf — heavy handwritten study notes',
      ],
    },
    topics: {
      'lpath-slaughter': { lecturerNote: 'Mange / Atrophic rhinitis / Enzootic pneumonia / Pleurisy-Pericarditis / PDNS-PCV2 nephropathy / Leptospirosis nephritis' },
      'lpath-swine-systemic': { lecturerNote: 'Septicemia routes / Salmonella / Succinyl chloride restraint' },
      'lpath-systemic': { lecturerNote: 'Uremia lesions / granulomatous inflammation' },
      'lpath-avian': { lecturerNote: 'Newcastle / paramyxovirus / perivascular cuffing' },
    },
  },
};

/** A subject with its long words on it and on its topics. Its topics may be the study catalog's rows. */
export function withNotes(subject) {
  const own = subject && CURRICULUM_NOTES[subject.id];
  if (!own) return subject;
  return {
    ...subject,
    ...(own.examFormat ? { examFormat: own.examFormat } : {}),
    ...(own.topics && subject.topics ? { topics: subject.topics.map((t) => (own.topics[t.id] ? { ...t, ...own.topics[t.id] } : t)) } : {}),
  };
}
