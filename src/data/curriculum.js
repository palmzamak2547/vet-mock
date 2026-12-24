// ============================================================

import { isQuestionDeliverable } from './question-delivery.generated.js';
// CURRICULUM: Years + Subjects
// ============================================================
// อิงตามตารางสอบ: ตารางสอบป_14_Final_Term2.pdf
//
// 🔗 VAULT BRIDGE — lecturer profiles + research clusters:
//   Each `lecturer:` field uses display string (e.g., "Krissda Boonaramrueng (KB)").
//   Map to vault profile: knowledge/instructors/{lowercase-hyphenated-name}.md
//   Cross-cutting clusters: knowledge/synthesis/vet-research-clusters-and-exam-prediction.md
//   Discrepancy log: knowledge/discrepancies.md (FRDC vs FURI, Lepto vaccines, etc)
//
// Future improvement (P2 from automation roadmap):
//   Add `lecturer_slug:` field for deterministic lookup instead of fuzzy match
//   in instructors.js#getInstructorByLecturerString().
// ============================================================

// Year states (since 2026-05-08 expansion):
//   available: true  + scaffold: false → LIVE (has a real Q bank)
//   available: true  + scaffold: true  → PREVIEW (subjects listed, no Q yet)
//   available: false                   → SOON (hidden from year selector)
// All 6 years are now browsable so users see the roadmap. Scaffold subjects
// render as "🚧 รอเพิ่มเนื้อหา" cards in HomeView (no exam mode entry).
// `scaffold` (year-level) = PREVIEW year with NO questions yet. A year flips
// to LIVE (scaffold:false) the moment it gets its first real Q bank. This is
// hand-set here but GATED by lint:curriculum — if a year has questions in
// q-counts.js yet is still flagged scaffold:true (or vice-versa), the build
// FAILS. So it can't silently drift — and since 2026-07-31 the same gate runs
// per SUBJECT too, because 9 year-5 subjects kept scaffold:true after their
// banks landed and hid 215 real questions. (Counts live in q-counts.js; don't
// restate them here, they go stale the next time a bank lands.)
//
// `current` follows the cohort, not the calendar: it marks the year Vet 86 is
// sitting in RIGHT NOW. As of ภาคการศึกษาต้น 2569 that is year 5 — see
// SEMESTER.cohortNote in src/data/schedule.js, whose course group (3190501)
// and weekly timetable are both year-5 documents. Year 4 keeps its content
// because the cohort below is now sitting in it.
export const YEARS = [
  { id: 1, label: 'ปี 1', available: true,  current: false, scaffold: false },
  { id: 2, label: 'ปี 2', available: true,  current: false, scaffold: false },
  { id: 3, label: 'ปี 3', available: true,  current: false, scaffold: false },
  { id: 4, label: 'ปี 4', available: true,  current: false, scaffold: false },
  { id: 5, label: 'ปี 5', available: true,  current: true,  scaffold: false },
  { id: 6, label: 'ปี 6', available: true,  current: false, scaffold: true },
];

// Default year for someone who has never picked one. Returning users keep
// whatever they chose (localStorage vmx-selected-year), so moving this only
// changes the first screen a new student lands on.
export const CURRENT_YEAR = 5;

// ============================================================
// SUBJECTS — วิชาแยกตามชั้นปี อิงตารางสอนและตารางสอบของคณะ
// ============================================================
export const SUBJECTS_BY_YEAR = {
  4: [
    // ── Surg Lab (สอบนอกตาราง) ──
    { id: 'surg2', code: '3106417', name: 'Vet Surg Lab II', name_en: 'Soft Tissue / Eye',
      color: '#4a6b4a', semester: 2, has_questions: true,
      // Lab sessions from the MCV syllabus of 3106417 for 2568/2 (15 sessions, 7 Jan to 1 Apr 2026).
      // Only sessions with questions are listed; rows no session teaches stay unfiled.
      topics: [
        { id: 'patient-prep-wound', label: "Patient preparation and open wound management" },
        { id: 'abdominal-surgery', label: "Abdominal surgery: gastrotomy, enterotomy, cystotomy" },
        { id: 'aural-hematoma', label: "Aural hematoma" },
        { id: 'bandage-drain', label: "Bandage and drain" },
        { id: 'ophthalmology-lab', label: "Ophthalmology lab" },
        { id: 'dental-scaling-muzzle', label: "Dental scaling and tape muzzle" },
      ] },
    { id: 'surg3', code: '3106418', name: 'Vet Surg Lab III', name_en: 'Orthopedic',
      color: '#c26d6d', semester: 2, has_questions: true,
      // Lab sessions from the MCV syllabus of 3106418 for 2568/2 (Labs 1-15, 8 Jan to 23 Apr 2026).
      // Only sessions with questions are listed; rows no session teaches stay unfiled.
      topics: [
        { id: 'ortho-exam', label: "Lab 1, Orthopedic examination" },
        { id: 'approach-humerus', label: "Lab 3, Surgical approach to the humerus" },
        { id: 'approach-hip', label: "Lab 4, Surgical approach to the hip joint" },
        { id: 'approach-stifle', label: "Lab 5, Surgical approach to the stifle joint" },
        { id: 'external-coaptation', label: "Lab 8, External coaptation" },
        { id: 'oral-wiring', label: "Lab 9, Wiring techniques in oral surgery" },
        { id: 'tension-band-wire', label: "Lab 10, Tension band wire" },
        { id: 'cerclage-wire', label: "Lab 11, Cerclage wire" },
        { id: 'pinning', label: "Lab 13, Pinning" },
        { id: 'esf', label: "Lab 14, External skeletal fixator" },
        { id: 'bone-plate', label: "Lab 15, Plates (compression and bridging)" },
      ] },

    // ── COM Series (Companion Animal Clinical Sciences) ──
    { id: 'com5', code: '3107417', name: 'COM V', name_en: 'C ANI CLI SCI V, Companion Animal',
      color: '#3d6b82', semester: 2, has_questions: true,
      topics: [
        { id: 'cve',          label: 'CVE — CPV / CCV',
          lecturer: 'Punyamanee Yamkate', lecturer_year: 2026 },
        { id: 'sporo-crypto', label: 'Sporotrichosis & Cryptococcosis',
          lecturer: 'Siwaporn Pengpis', lecturer_year: 2026 },
        { id: 'gi-protozoa',  label: 'GI protozoal enteritis',
          lecturer: 'Woraporn Sukhumavasi', lecturer_year: 2026 },
        { id: 'rabies',       label: 'Rabies',
          lecturer: 'Vachira Hunprasit', lecturer_year: 2026 },
        { id: 'vaccine',      label: 'Vaccine guidelines (WSAVA/VPAT)',
          lecturer: 'Sanipa Suradhat', lecturer_year: 2026 },
        { id: 'feline-uri',   label: 'Feline URI',
          lecturer: 'Nattawan Tangmahakul', lecturer_year: 2026 },
      ] },
    { id: 'com3', code: '3106416', name: 'COM III', name_en: 'C ANI CLI SCI III, Companion Animal',
      color: '#c26d6d', semester: 2, has_questions: true,
      examFormat: { choiceCount: 5 },
      topics: [
        // เรียงตามตารางเรียน Sem 2/2568 คาบ 15-30 (Final exam scope)
        { id: 'neuro-exam',    label: 'คาบ 15-16, Neuro Exam + Localization',
          lecturer: 'Krissda Boonaramrueng (KB)', lecturer_year: 2026, schedule: '5 มี.ค., คาบ 15-16' },
        { id: 'spinal',        label: 'คาบ 17-18, Spinal Disorder & Injuries',
          lecturer: 'Kumpanart Soontornvipart (KS)', lecturer_year: 2026, schedule: '12 มี.ค., คาบ 17-18' },
        { id: 'ai-vet',        label: 'คาบ 19, AI in Vet Learning',
          lecturer: 'Nutthee Am-In (NA)', lecturer_year: 2026, schedule: '19 มี.ค., คาบ 19' },
        { id: 'ataxia-tremor', label: 'คาบ 20, Ataxia, Tremor, Head Tilt',
          lecturer: 'Krissda Boonaramrueng (KB)', lecturer_year: 2026, schedule: '19 มี.ค., คาบ 20' },
        { id: 'seizure',       label: 'คาบ 21, Seizure & Narcolepsy',
          lecturer: 'Krissda Boonaramrueng (KB)', lecturer_year: 2026, schedule: '26 มี.ค., คาบ 21' },
        { id: 'neuro-er',      label: 'คาบ 22, Neuro Emergency',
          lecturer: 'Krissda Boonaramrueng (KB)', lecturer_year: 2026, schedule: '26 มี.ค., คาบ 22' },
        { id: 'shock',         label: 'คาบ 23, SHOCK + Fluid Therapy',
          lecturer: 'Chutirat Torsahakul (CT)', lecturer_year: 2026, schedule: '2 เม.ย., คาบ 23' },
        { id: 'resp-cv-er',    label: 'คาบ 24, Respiratory & CV Emergency',
          lecturer: 'Chutirat Torsahakul (CT)', lecturer_year: 2026, schedule: '2 เม.ย., คาบ 24' },
        { id: 'acute-abdomen', label: 'คาบ 25, Acute Abdomen',
          lecturer: 'Chutirat Torsahakul (CT)', lecturer_year: 2026, schedule: '9 เม.ย., คาบ 25' },
        { id: 'cpcr',          label: 'คาบ 26, CPCR (RECOVER)',
          lecturer: 'Chutirat Torsahakul (CT)', lecturer_year: 2026, schedule: '9 เม.ย., คาบ 26' },
        { id: 'metabolic-er',  label: 'คาบ 27, Metabolic / Endo / UT Emergency',
          lecturer: 'Chutirat Torsahakul (CT)', lecturer_year: 2026, schedule: '16 เม.ย., คาบ 27' },
        { id: 'nutrition',     label: 'คาบ 28, Nutrition in Critical Illness',
          lecturer: 'Chutirat Torsahakul (CT)', lecturer_year: 2026, schedule: '16 เม.ย., คาบ 28' },
        { id: 'triage',        label: 'คาบ 29, Triage',
          lecturer: 'Chutirat Torsahakul (CT)', lecturer_year: 2026, schedule: '23 เม.ย., คาบ 29' },
        { id: 'er-anes',       label: 'คาบ 30, Emergency Anesthesia',
          lecturer: 'Sumit Durongphongtorn (SD)', lecturer_year: 2026, schedule: '23 เม.ย., คาบ 30' },

        // ── ข้อสอบเก่าเฉพาะกิจ — separate section, not a real "คาบ" ──
        // 72 unique MCQs (5-option) from COM III Final 2019 past exam,
        // cross-verified against 2026 lecture slides. Mapped to all 14
        // chapters via tags[] (spinal 11, shock 7, seizure 6, neuro-
        // er/vestibular/ataxia/nutrition/acute-ab/resp-cv 5 each, cpcr
        // 5, triage 4, metabolic-er 4, anesthesia 3, flutd 1).
        { id: 'special-prep',  label: 'ข้อสอบเก่าเฉพาะกิจ, COM III Final 2019',
          lecturer: 'COM III Final 2019 past exam', lecturer_year: 2019 },
        { id: 'cataract', label: "Cataract" },
        { id: 'cornea', label: "Cornea" },
        { id: 'ear', label: "Ear" },
        { id: 'glaucoma', label: "Glaucoma" },
        { id: 'imaging', label: "Imaging" },
        { id: 'ophthal-exam', label: "Ophthal Exam" },
        { id: 'retina', label: "Retina" },
        { id: 'uveitis', label: "Uveitis" },

      ] },
    { id: 'com4', code: '3107416', name: 'COM IV', name_en: 'C ANI CLI SCI IV, Companion Animal',
      color: '#6b5b8e', semester: 2, has_questions: true,
      topics: [
        // เรียงตาม Course Syllabus 2/2568 — Period 15 → 28 (Mar 5 → Apr 16)
        // คาบ 1-14 = Oncology + systemic Endocrine series (midterm). Only the three endocrine sessions with
        // rows from the COM IV final file are listed. No COM IV session (1-28) teaches renal disease, so the
        // CKD and urolith rows (262, 263, 270, 271) stay unfiled in com4.
        { id: 'endo-cushing',   label: "คาบ 7, Hyperadrenocorticism (Cushing's syndrome)",
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '29 ม.ค., คาบ 7' },
        { id: 'endo-addison',   label: "คาบ 8, Hypoadrenocorticism (Addison's disease)",
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '29 ม.ค., คาบ 8' },
        { id: 'endo-dm',        label: 'คาบ 12, Diabetes mellitus',
          lecturer: 'Chutirat Torsahakul', lecturer_year: 2026, schedule: '12 ก.พ., คาบ 12' },

        // ── Immune-mediated diseases (คาบ 15-18) ─────────────────────
        { id: 'immune-drugs',   label: 'คาบ 15, Drugs for Immune-mediated',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '5 มี.ค., คาบ 15' },
        { id: 'imha',           label: 'คาบ 16, IMHA + ITP',
          lecturer: 'Rosama Pusoonthornthum (RP)', lecturer_year: 2026, schedule: '5 มี.ค., คาบ 16' },
        { id: 'ibd',            label: 'คาบ 17, IBD + GN (Inflammatory disease)',
          lecturer: 'Rosama Pusoonthornthum (RP)', lecturer_year: 2026, schedule: '12 มี.ค., คาบ 17' },
        { id: 'sle',            label: 'คาบ 18, SLE (Systemic Lupus Erythematosus)',
          lecturer: 'Rosama Pusoonthornthum (RP)', lecturer_year: 2026, schedule: '12 มี.ค., คาบ 18' },

        // ── Dermatology series (คาบ 19-26) ──────────────────────────
        { id: 'derm-intro',     label: 'คาบ 19, Derm Intro + Diagnostic Techniques',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '19 มี.ค., คาบ 19' },
        { id: 'derm-parasitic', label: 'คาบ 20, Parasitic Skin Diseases',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '19 มี.ค., คาบ 20' },
        { id: 'derm-bacterial', label: 'คาบ 21, Bacterial Skin Diseases',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '26 มี.ค., คาบ 21' },
        { id: 'derm-fungal',    label: 'คาบ 22, Fungal Skin Diseases',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '26 มี.ค., คาบ 22' },
        { id: 'derm-endocrine', label: 'คาบ 23, Endocrine Skin Diseases',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '2 เม.ย., คาบ 23' },
        { id: 'derm-nutrition', label: 'คาบ 24, Nutritional Skin Diseases',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '2 เม.ย., คาบ 24' },
        { id: 'derm-allergic',  label: 'คาบ 25, Allergic Dermatitis',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '9 เม.ย., คาบ 25' },
        { id: 'derm-autoimmune', label: 'คาบ 26, Autoimmune Skin Diseases',
          lecturer: 'Chaiyot Tanrattana (CT)', lecturer_year: 2026, schedule: '9 เม.ย., คาบ 26' },

        // ── Pediatrics & Geriatrics (คาบ 27-28) ─────────────────────
        { id: 'peds-geri',      label: 'คาบ 27-28, Pediatrics & Geriatrics',
          lecturer: 'Punyamanee Yamkate (PY)', lecturer_year: 2026, schedule: '16 เม.ย., คาบ 27-28' },
      ] },

    // ── Reproduction ──
    { id: 'repro', code: '3108410', name: 'Repro Lab', name_en: 'Companion Animal Reproduction Lab, สอบแยกแล้ว',
      color: '#b88940', semester: 2, has_questions: true,
      // Lab sessions from the course schedule of 3108410 for 2568/2 ("Course Schedule 2025 (2nd semester)", Labs 1-10, lab exam 24 Apr 2026).
      // Only sessions with questions are listed; lecture-only content (hormones, drugs, gestation) stays unfiled.
      topics: [
        { id: 'repro-exam', label: "Lab 1 and 3, Reproductive examination" },
        { id: 'vaginal-cytology', label: "Lab 2, Vaginal cytology" },
        { id: 'dystocia', label: "Lab 4, Dystocia forum" },
        { id: 'semen-ai', label: "Lab 6, Semen collection and evaluation" },
      ] },
    { id: 'repro-lect', code: '3108409', name: 'Repro Lecture', name_en: 'Companion Animal Reproduction, Lecture',
      color: '#b88940', semester: 2, has_questions: true,
      // Collections: virtual "ทำรวม" cards that filter topics by prefix.
      // Used when a coherent block of topics deserves its own bundled exam
      // (e.g., หมาหอน 90 Q across 9 sub-topics, Term Paper 12 Q across 12).
      collections: [
        { id: '_mahahon-all', label: 'รวมหมาหอน', sub: 'Master 86 — Blackboard caps + synthesized', topicPrefix: 'mahahon-', accent: '#8b3d2f' },
        { id: '_termpaper-all', label: 'รวม Term Paper', sub: 'Master 86 — 12 groups', topicPrefix: 'group', accent: '#5d4037' },
      ],
      examFormat: { choiceCount: 4 },
      topics: [
        { id: 'hormonal-applications', label: 'Lect 15, Hormonal applications',
          lecturer: 'Suppawiwat Ponglowhapan (SP)', lecturer_year: 2026, schedule: '6 มี.ค., Lect 15' },
        { id: 'semen-ai', label: 'Lect 16, Semen evaluation + Breeding management + AI',
          lecturer: 'Theerawat Tharasanit (TT)', lecturer_year: 2026, schedule: '6 มี.ค., Lect 16' },
        { id: 'semen-preservation', label: 'Lect 17, Preserved semen',
          lecturer: 'Theerawat Tharasanit (TT)', lecturer_year: 2026, schedule: '13 มี.ค., Lect 17' },
        { id: 'infertility', label: 'Lect 18, Infertility problems',
          lecturer: 'Theerawat Tharasanit (TT)', lecturer_year: 2026, schedule: '13 มี.ค., Lect 18' },
        { id: 'biotech', label: 'Lect 19, Reproductive biotechnology',
          lecturer: 'Ampika Thongphakdee', lecturer_year: 2026, schedule: '20 มี.ค., Lect 19' },
        { id: 'exotic-repro', label: 'Lect 20, Exotic pets reproduction',
          lecturer: 'Chaowaphan Yinharnmingmongkol', lecturer_year: 2026, schedule: '20 มี.ค., Lect 20' },
        { id: 'genetics', label: 'Lect 21, Genetic considerations',
          lecturer: 'Nantapong Kamprasert (Bank, UNE Australia, external guest)', lecturer_year: 2026, schedule: '27 มี.ค., Lect 21' },
        { id: 'surgical-neutering', label: 'Lect 22, Surgical neutering',
          lecturer: 'Sroisuda Chotimanukul (SC)', lecturer_year: 2026, schedule: '27 มี.ค., Lect 22' },
        { id: 'gonadectomy-risk', label: 'Lect 23, Risk-benefit of neutering',
          lecturer: 'Sroisuda Chotimanukul (SC)', lecturer_year: 2026, schedule: '3 เม.ย., Lect 23' },
        { id: 'repro-ultrasound', label: 'Lect 24, Reproductive ultrasonography',
          lecturer: 'Suppawiwat Ponglowhapan (SP)', lecturer_year: 2026, schedule: '10 เม.ย., Lect 24' },

        // ── ข้อสอบหมาหอน (Master 86 — Blackboard caps + synthesized, 90 Q) ──
        { id: 'mahahon-hormone', label: 'หมาหอน 1 — Hormone (Blackboard 10/10)',
          lecturer: 'Suppawiwat Ponglowhapan (SP)', lecturer_year: 2026 },
        { id: 'mahahon-ultrasound', label: 'หมาหอน 2 — Ultrasound (Blackboard 10/10 + ภาพ)',
          lecturer: 'Suppawiwat Ponglowhapan (SP)', lecturer_year: 2026 },
        { id: 'mahahon-semen-freezing', label: 'หมาหอน 3 — Semen freezing + Infertility',
          lecturer: 'Theerawat Tharasanit (TT)', lecturer_year: 2026 },
        { id: 'mahahon-semen-eval', label: 'หมาหอน 4 — Semen evaluation (synthesized)',
          lecturer: 'Theerawat Tharasanit (TT)', lecturer_year: 2026 },
        { id: 'mahahon-art', label: 'หมาหอน 5 — ART พี่อิม (Blackboard p17)',
          lecturer: 'Ampika Thongphakdee (Zoological Park Org. Thailand)', lecturer_year: 2026 },
        { id: 'mahahon-exotic', label: 'หมาหอน 6 — Exotic repro (Blackboard p22)',
          lecturer: 'Chaowaphan Yinharnmingmongkol', lecturer_year: 2026 },
        { id: 'mahahon-risk-benefit', label: 'หมาหอน 7 — Risk-benefit gonadectomy (synthesized)',
          lecturer: 'Sroisuda Chotimanukul (SC)', lecturer_year: 2026 },
        { id: 'mahahon-genetic', label: 'หมาหอน 8 — Genetic (synthesized)',
          lecturer: 'Nantapong Kamprasert (Bank — UNE Australia)', lecturer_year: 2026 },
        { id: 'mahahon-surgical', label: 'หมาหอน 9 — Surgical neutering (synthesized)',
          lecturer: 'Sroisuda Chotimanukul (SC)', lecturer_year: 2026 },

        // ── ข้อสอบ Term Paper (Master 86 — 12 groups, 1 Q each) ──
        { id: 'group01-nutrition-neutered', label: 'Term Paper G1 — Nutrition for neutered dogs', lecturer: 'Term Paper Group 1 (Master 86 p41)', lecturer_year: 2026 },
        { id: 'group02-bph-pharmacology', label: 'Term Paper G2 — BPH pharmacology (Deslorelin)', lecturer: 'Term Paper Group 2 (Master 86 p41)', lecturer_year: 2026 },
        { id: 'group03-gene-editing', label: 'Term Paper G3 — Gene editing (ZFN/TALEN/CRISPR)', lecturer: 'Term Paper Group 3 (Master 86 p41-42)', lecturer_year: 2026 },
        { id: 'group04-dermato-repro', label: 'Term Paper G4 — Dermato-Reproductive (Alopecia X)', lecturer: 'Term Paper Group 4 (Master 86 p42)', lecturer_year: 2026 },
        { id: 'group05-felidae-infertility', label: 'Term Paper G5 — Felidae infertility (teratozoospermia)', lecturer: 'Term Paper Group 5 (Master 86 p42)', lecturer_year: 2026 },
        { id: 'group06-iugr-piglet', label: 'Term Paper G6 — IUGR in piglets', lecturer: 'Term Paper Group 6 (Master 86 p42-43)', lecturer_year: 2026 },
        { id: 'group07-ruminant-us-CL', label: 'Term Paper G7 — Ruminant US for CL function', lecturer: 'Term Paper Group 7 (Master 86 p43)', lecturer_year: 2026 },
        { id: 'group08-PAGs-ruminant', label: 'Term Paper G8 — PAGs pregnancy test', lecturer: 'Term Paper Group 8 (Master 86 p43)', lecturer_year: 2026 },
        { id: 'group09-placenta', label: 'Term Paper G9 — Comparative placentation', lecturer: 'Term Paper Group 9 (Master 86 p44)', lecturer_year: 2026 },
        { id: 'group10-heat-stress', label: 'Term Paper G10 — Heat stress + HPG axis', lecturer: 'Term Paper Group 10 (Master 86 p44)', lecturer_year: 2026 },
        { id: 'group11-buserelin-pig', label: 'Term Paper G11 — GnRH agonist (Buserelin) in pig', lecturer: 'Term Paper Group 11 (Master 86 p44)', lecturer_year: 2026 },
        { id: 'group12-NEB-dairy', label: 'Term Paper G12 — NEB postpartum dairy cow', lecturer: 'Term Paper Group 12 (Master 86 p45)', lecturer_year: 2026 },
      ] },

    // ── Poultry Health Management ──
    // Topics restructured 2026-04-29 to match 2026 final-scope slides
    // exactly (5 PDFs in /Slide Lecture 2026/ folder). Lectures 9-14
    // form the final scope per syllabus. Midterm-scope topics (lectures
    // 1-7: viral diseases, bacterial diseases) hidden by default — the
    // 52 Qs from "Final Exotic ไม่ใช่คำตอบ" might be midterm content
    // OR Year 5 Avian Med (Palm uncertain), so flagged accordingly.
    { id: 'poultry', code: '3107409', name: 'Poultry', name_en: 'Poultry Health Management',
      color: '#d97744', semester: 2, has_questions: true,
      // Collection: หมาหอน Poultry (high-yield exam-prep set, มาจาก TJ + Master 86)
      collections: [
        { id: '_mahahon-poultry-all', label: 'รวมหมาหอน Poultry', sub: 'TJ + Master 86 + Master 86', topicPrefix: 'mahahon-poultry-', accent: '#d97744' },
      ],
      examFormat: { choiceCount: 5 },
      topics: [
        // ── Final scope (Lectures 8-14 per syllabus 2026) ──
        { id: 'nutrition',            label: 'L8, Animal Nutrition (อ.หทัยรัตน์) ★ Final scope!',
          lecturer: 'หทัยรัตน์ พลายมาศ (ผศ.ดร., ปี 86)', lecturer_year: 2026, schedule: '2026-03-10, L8, Final scope' },
        { id: 'biosecurity',          label: 'L9, Biosecurity & Disease Surveillance',
          lecturer: 'Nataya Charoenvisal (ณทยา เจริญวิศาล, ผศ.สพ.ญ.ดร.)', lecturer_year: 2026, schedule: '2026-03-17, L9, Final scope' },
        { id: 'avian-drugs',          label: 'L10-11, Avian Drugs + Therapeutic Techniques',
          lecturer: 'Niwat Chansiripornchai (Prof., DTBVM, CU Vet)', lecturer_year: 2026, schedule: '2026-03-24 + 2026-03-31, L10-11, Final scope' },
        { id: 'quality-assurance',    label: 'L12, Quality Assurance',
          lecturer: 'Ekasingh Sarueng (เอกสิงห์ สาเรือง, Betagro)', lecturer_year: 2026, schedule: '2026-04-07, L12, Final scope' },
        { id: 'avian-zoonosis',       label: 'L13, Avian Zoonosis',
          lecturer: 'Kamonpan Charoenkul (Vet Public Health, CU)', lecturer_year: 2026, schedule: '2026-04-07, L13, Final scope' },
        { id: 'first-week-mortality', label: 'L14, First Week Mortality + Farm Management',
          lecturer: 'Kriengwich Limpavithayakul (เกรียงวิทย์, coord)', lecturer_year: 2026, schedule: '2026-04-21, L14, Final scope' },

        // ── Uncertain scope (52 Qs) — might be midterm Y4 or Y5 Avian Med ──
        { id: 'uncertain-scope',      label: 'Uncertain Scope, ND/AE/aMPV/E.coli/Mycoplasma',
          hidden: true,
          lecturer: 'TBD — verify against L1-7 slides or Y5 Avian Med syllabus' },

        // ── Midterm scope topics (lectures 1-7) — hidden, no Qs yet ──
        { id: 'physiology',           label: 'L1-2, Physiology + Immunology',
          hidden: true,
          lecturer: 'Kris Angkanaporn', lecturer_year: 2026, schedule: 'L1-2, Midterm scope' },
        { id: 'midterm-disease',      label: 'L6-7, Midterm Diseases',
          hidden: true,
          lecturer: 'Somsak Pakpinyo', lecturer_year: 2026, schedule: 'L6-7, Midterm scope' },

        // ── ข้อสอบหมาหอน Poultry (Final 86 high-yield prediction set) ──
        // Source: Poultry Final TJ.pdf (May 6, 2026), 5 lecturer summaries
        { id: 'mahahon-poultry-biosec', label: 'หมาหอน 1 — L9 Biosecurity (ณทยา) TJ',
          lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'mahahon-poultry-drugs', label: 'หมาหอน 2 — L10-11 Drugs (นิวัตร) TJ',
          lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'mahahon-poultry-qa', label: 'หมาหอน 3 — L12 QA (เอกสิงห์) TJ',
          lecturer: 'Ekasingh Sarueng', lecturer_year: 2026 },
        { id: 'mahahon-poultry-zoonosis', label: 'หมาหอน 4 — L13 Zoonosis (กมลพรรณ) TJ',
          lecturer: 'Kamonpan Charoenkul', lecturer_year: 2026 },
        { id: 'mahahon-poultry-firstweek', label: 'หมาหอน 5 — L14 First-Week Mortality (เกรียงวิทย์) TJ',
          lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'mahahon-poultry-nutrition', label: 'หมาหอน 6 — L8 Nutrition (อ.หทัยรัตน์) TJ + Master 86',
          lecturer: 'หทัยรัตน์ พลายมาศ (ผศ.ดร.)', lecturer_year: 2026 },
      ] },

    // ── Wildlife & Exotic ──
    { id: 'exotic', code: '3107414', name: 'Wildlife & Exotic', name_en: 'Wild Exo Hlth Mgt + PP',
      color: '#7d4a7d', semester: 2, has_questions: true,
      topics: [
        // ── Pre-midterm species (สัปดาห์ 1-6) ─────────────────────────
        // Hidden until ปิดเทอม — เพื่อนกำลังเร่ง Final scope, จะ enable
        // กลับมาตอนเริ่มเก็บ midterm content (เปลี่ยน hidden:false)
        { id: 'intro-turtle',         label: 'สัปดาห์ 1, Introduction + เต่า', hidden: true,
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026, schedule: '7 ม.ค., สัปดาห์ 1' },
        { id: 'hamster-gerbil',       label: 'สัปดาห์ 2, หนูแฮมสเตอร์ + หนูแกสบี้', hidden: true,
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026, schedule: '14 ม.ค., สัปดาห์ 2' },
        { id: 'rabbit',               label: 'สัปดาห์ 3-4, กระต่าย', hidden: true,
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026, schedule: '21+28 ม.ค., สัปดาห์ 3-4' },
        { id: 'sugar-glider-hedgehog', label: 'สัปดาห์ 5, Sugar Glider + Hedgehog', hidden: true,
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026, schedule: '4 ก.พ., สัปดาห์ 5' },
        { id: 'chicken',              label: 'สัปดาห์ 6, ไก่ชน', hidden: true,
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026, schedule: '11 ก.พ., สัปดาห์ 6' },

        // ── Bird series — non-infectious (สัปดาห์ 7-8) ──────────────
        { id: 'bird-noninfect',       label: 'สัปดาห์ 7-8, นกสวยงาม + โรคไม่ติดเชื้อในนก',
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026, schedule: '18 ก.พ. + 4 มี.ค., สัปดาห์ 7-8' },

        // ── Bird series — infectious (สัปดาห์ 9-11) — Final exam scope หลัก ──
        { id: 'bird-infect',          label: 'สัปดาห์ 9-11, โรคติดเชื้อในนก (1-3)',
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026, schedule: '11+18+25 มี.ค., สัปดาห์ 9-11' },

        // ── Wildlife / Zoo / Career (สัปดาห์ 12-14) ─────────────────
        { id: 'zoo-vet',              label: 'สัปดาห์ 12, สัตวแพทย์กับงานสวนสัตว์',
          lecturer: 'เสาวภางค์ สนั่นหนู', lecturer_year: 2026, schedule: '1 เม.ย., สัปดาห์ 12' },
        { id: 'field-vet',            label: 'สัปดาห์ 13, สัตวแพทย์กับงานนอกสวนสัตว์',
          lecturer: 'ไพศิลป์ เล็กเจริญ', lecturer_year: 2026, schedule: '8 เม.ย., สัปดาห์ 13' },
        { id: 'wildlife-career',      label: 'สัปดาห์ 14, การศึกษาต่อด้าน Wildlife/Exotic',
          lecturer: 'ปัณณวัฒน์ สุภาพรรณชาติ', lecturer_year: 2026, schedule: '22 เม.ย., สัปดาห์ 14' },

        // ── Other species (covered in course but not in formal weekly schedule) ──
        { id: 'reptile',              label: 'Reptile (general)',
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026 },
        { id: 'ferret',               label: 'Ferret',
          lecturer: 'ธวัช เล็กดำรงศักดิ์', lecturer_year: 2026 },
      ] },

    // ── Ruminant Series ──
    // Vet Prac Rum — restructured 2026-05-03 to match 2026 ตารางสอน Final scope
    // (post-midterm Week 8-13). Coordinator: อ.รุจิกร (RJ).
    // Sunsun84 (Vet 84 / 2024) covers extra topics (hernia / esophageal /
    // eye / udder / tendon) flagged as `uncertain-scope` because 2026
    // ตารางสอนไม่ระบุชัด — บางหัวข้อปีก่อนเรียงไม่เหมือนกัน per Palm.
    { id: 'practrum', code: '3108412', name: 'Practice Ruminant', name_en: 'VET PRAC RUM',
      color: '#5c7d4a', semester: 2, has_questions: true,
      // Collection: หมาหอน Vet Prac Rum (high-yield exam-prep set)
      // 31 ข้อ จาก past paper Final 86 (verified TJ red highlight) +
      // อ.น้ำ silage/feed (10 ข้อปรนัย) + dystocia 12 presentations +
      // penile deviation/caudal epididymectomy (Palm friend tip)
      collections: [
        { id: '_mahahon-practrum-all', label: 'รวมหมาหอน Vet Prac Rum', sub: 'Final 86 past paper + อ.น้ำ + ชี้แจงอาจารย์', topicPrefix: 'mahahon-practrum-', accent: '#5c7d4a' },
      ],
      topics: [
        // ── Final scope (Week 8-13 post-midterm) ──
        { id: 'penile-deviation', label: 'Week 8, Penile Deviation + Caudal Epididymectomy',
          lecturer: 'Surgery staff (ST/TS/RJ/JSi/ES)', lecturer_year: 2026, schedule: '2 มี.ค., Week 8' },
        { id: 'hoof-trim', label: 'Week 8/10-12, Hoof Care + Trimming',
          lecturer: 'ผศ.น.สพ.ปิยะณัฐ ประสมศรี (PP)', lecturer_year: 2026, schedule: '2 มี.ค. + 16/23/30 มี.ค.' },
        { id: 'animal-nutrition', label: 'Week 9, Ruminant Nutrition, DMI',
          lecturer: 'ผศ.น.สพ.ปิยะณัฐ ประสมศรี (PP)', lecturer_year: 2026, schedule: '9 มี.ค., ห้อง 203 ตึก 60 ปี, กรุงเทพฯ' },
        { id: 'cow-restraint', label: 'Week 10-12, Cow Restraint',
          lecturer: 'CN, CK, PD, AC, TA, SP + Husb Staff', lecturer_year: 2026, schedule: '16/23/30 มี.ค., rotation' },
        { id: 'bovine-anesthesia', label: 'Week 10-12, Bovine Local Anesthesia',
          lecturer: 'Surgery staff', lecturer_year: 2026, schedule: '16/23/30 มี.ค., rotation' },
        { id: 'parturition-fetotomy', label: 'Week 7+10-12, Parturition + Fetotomy',
          hidden: true,
          lecturer: 'ST, TS, RJ, JSi, ES', lecturer_year: 2026, schedule: '16 ก.พ. (Lect V demo, Mid scope) + 16/23/30 มี.ค. (rotation practice)' },
        { id: 'rumenotomy', label: 'Week 13, Rumenotomy',
          lecturer: 'ผศ.น.สพ.ดร.เอกพล อัครพุทธิพร (EA, Surgery)', lecturer_year: 2026, schedule: '20 เม.ย., 09.00-12.00, ห้อง 144' },
        { id: 'dehorning', label: 'Week 13, Dehorning',
          lecturer: 'Surgery staff (อ.เอกพล + team)', lecturer_year: 2026, schedule: '20 เม.ย., 13.00-16.00, ห้อง 144' },

        // ── Uncertain scope (Sunsun84 ครอบคลุม, 2026 ตารางไม่ระบุ) ──
        { id: 'uncertain-scope', label: 'Uncertain Scope, Hernia/Esophageal/Eye/Udder/Tendon',
          hidden: true,
          lecturer: 'TBD — Sunsun84 (Vet 84) ครอบคลุม 25 ข้อ' },

        // ── ข้อสอบหมาหอน Vet Prac Rum (Final 86 high-yield prediction set) ──
        { id: 'mahahon-practrum-surgery', label: 'หมาหอน 1 — ภาคศัลย์ (Past paper Q1-10 verified)',
          lecturer: 'อ.วิมล + อ.เอกพล (Surgery)', lecturer_year: 2026 },
        { id: 'mahahon-practrum-silage', label: 'หมาหอน 2 — Silage Quality (อ.น้ำ ชี้แจง)',
          lecturer: 'อ.น้ำ', lecturer_year: 2026 },
        { id: 'mahahon-practrum-feed', label: 'หมาหอน 3 — Feed Mgmt (อ.น้ำ formulas)',
          lecturer: 'อ.น้ำ', lecturer_year: 2026 },
        { id: 'mahahon-practrum-dystocia', label: 'หมาหอน 4 — Dystocia Drawing Prep',
          lecturer: 'Surgery/สูติฯ staff', lecturer_year: 2026 },
        { id: 'mahahon-practrum-penile', label: 'หมาหอน 5 — Penile Deviation + Caudal Epididymectomy',
          lecturer: 'Surgery staff', lecturer_year: 2026 },
      ] },
    // Clin App Rum — restructured 2026-05-03 from scratch
    // Coordinator scope text confirms อ.ศวิตา (Sawita) 3 lectures × 15 ข้อ = 45 Q (main)
    // Master compilation "Clin App Ruminant - Final.pdf" = 5 sections (Metabolism + Anes + GI + ...)
    // PDF→PNG conversion used (avoid 7MB+ image render bug)
    { id: 'cliapprum', code: '3108411', name: 'Clinical App Rumen', name_en: 'VET CLI APP RUM',
      color: '#7d5a44', semester: 2, has_questions: true,
      // Collection: หมาหอน Clin App Rum (high-yield mine from TJ + Tomato compilations)
      collections: [
        { id: '_mahahon-cliapprum-all', label: 'รวมหมาหอน Clin App Rum', sub: 'TJ Vet 86 + Tomato + Vet 85 markers', topicPrefix: 'mahahon-cliapprum-', accent: '#7d5a44' },
      ],
      examFormat: { choiceCount: 4 },
      topics: [
        { id: 'metabolism-nutrition', label: 'Metabolism & Nutrition in Dairy Cows',
          lecturer: 'ผศ.น.สพ. ปิยะณัฐ ประสมศรี (Piyanat Prasomsri, PP)', lecturer_year: 2026 },
        { id: 'ruminant-anesthesia', label: 'Ruminant Anesthesia',
          lecturer: 'อ.ภัทร์มนฉัตร บุนนาค (PB) [จัดทำโดย รศ.สุมิตร ดุรงค์พงษ์ธร]', lecturer_year: 2026 },
        { id: 'gi-surgery-sawita', label: 'GI Surgery (Sawita 3 lectures, 45 ข้อ)',
          lecturer: 'อ.ศวิตา สันติวิภารัตน์ (SS)', lecturer_year: 2026 },
        { id: 'gi-vdtt', label: 'GI Medicine (VDTT)',
          lecturer: 'ผศ.น.สพ. ธนศักดิ์ บุญเสริม (TB)', lecturer_year: 2026 },
        { id: 'hoof-health-fleet', label: 'Hoof Health Management ในฝูง',
          lecturer: 'ผศ.น.สพ. ปิยะณัฐ ประสมศรี (PP)', lecturer_year: 2026 },
        // ── ข้อสอบหมาหอน Clin App Rum (high-yield prediction from TJ Vet 86 + Tomato)
        // Source: Clin approach final TJ.pdf p1-3 (Vet 86 reorganized + Vet 85/84 markers) + 🍅clin rum final🐄.pdf p13-30 (Sawita GI/Loco/Respi)
        { id: 'mahahon-cliapprum-anes', label: 'หมาหอน 1 — Anesthesia (อ.ภัทร์มนฉัตร) TJ',
          lecturer: 'อ.ภัทร์มนฉัตร บุนนาค', lecturer_year: 2026 },
        { id: 'mahahon-cliapprum-givdtt', label: 'หมาหอน 2 — GI Internal Med (อ.ธนศักดิ์) TJ ปี 85',
          lecturer: 'อ.ธนศักดิ์ บุญเสริม', lecturer_year: 2026 },
        { id: 'mahahon-cliapprum-sawita-gi', label: 'หมาหอน 3 — Sawita GI Surgery I+II (Hernia)',
          lecturer: 'อ.ศวิตา สันติวิภารัตน์', lecturer_year: 2026 },
        { id: 'mahahon-cliapprum-piyanat-hoof', label: 'หมาหอน 4 — Hoof Health (อ.ปิยะณัฐ)',
          lecturer: 'ผศ.น.สพ. ปิยะณัฐ ประสมศรี (PP)', lecturer_year: 2026 },
        { id: 'mahahon-cliapprum-sawita-respi', label: 'หมาหอน 5 — Sawita Head/Respi/Eye/Udder/Urinary (Sawita III 2026)',
          lecturer: 'อ.ศวิตา สันติวิภารัตน์', lecturer_year: 2026 },
        // Hidden — legacy Vet 84 past-paper Qs (Q136 BSP, Q139 patella) ที่อยู่นอก 2026 scope
        { id: 'uncertain-scope', label: 'Uncertain Scope, Tendon Sx (legacy Vet 84)',
          hidden: true,
          lecturer: 'TBD — legacy ปี 84 past-paper Qs', lecturer_year: 2024 },
      ] },

    // ── English / Professional skills ──
    { id: 'engprof', code: '5500419', name: 'Eng Vet Prof II', name_en: 'English for Vet Profession II',
      color: '#5c6b7d', semester: 2, has_questions: true,
      topics: [
        { id: 'research-paper-structure', label: 'Unit 4, ส่วนต่างๆ ของ Research Paper',
          lecturer: 'CULI Eng Vet Prof II', lecturer_year: 2026 },
        { id: 'research-design',          label: 'Unit 4, Research Designs',
          lecturer: 'CULI Eng Vet Prof II', lecturer_year: 2026 },
        { id: 'academic-writing',         label: 'Unit 5, Writing Academic Papers',
          lecturer: 'CULI Eng Vet Prof II', lecturer_year: 2026 },
        { id: 'paraphrasing',             label: 'Unit 5, Paraphrasing Techniques',
          lecturer: 'CULI Eng Vet Prof II', lecturer_year: 2026 },
        { id: 'summary-writing',          label: 'Unit 5, Writing a Summary',
          lecturer: 'CULI Eng Vet Prof II', lecturer_year: 2026 },
      ] },

    // ─── Year 4 sem 1 — scaffold (Vet 86 academic 2025/1, Aug-Dec 2025)
    // Already passed for Vet 86; keeping as scaffolds in case anyone
    // wants to back-fill notes/Q from old slides + past papers.
    // Source: MCV (CourseVille) academic 2025/1.
    { id: 'com1', code: '3107415', name: 'อายุรศาสตร์สัตว์เล็ก I',
      name_en: 'Companion Animal Clinical Sciences I',
      color: '#5d8b8b', semester: 1, has_questions: true,
      vault_lecturers: ['rosama-pusoonthornthum', 'sitilak-surachetpong', 'sukullaya-ritthikulprasert'],
      topics: [
        { id: 'acute-chf-collapse', examScope: 'final', label: "Acute CHF Collapse" },
        { id: 'aki-stages', examScope: 'final', label: "AKI staging" },
        { id: 'anemia-regen-vs-non', examScope: 'both', label: "Anemia Regen vs Non" },
        { id: 'aspiration-pneumonia', examScope: 'final', label: "Aspiration Pneumonia" },
        { id: 'blood-transfusion', examScope: 'both', label: "Blood Transfusion" },
        { id: 'bone-marrow-biopsy', examScope: 'both', label: "Bone Marrow Biopsy" },
        { id: 'brachycephalic-syndrome', examScope: 'final', label: "Brachycephalic Syndrome" },
        { id: 'cardiogenic-shock', examScope: 'final', label: "Cardiogenic Shock" },
        { id: 'ckd-complications', examScope: 'final', label: "CKD Complications" },
        { id: 'ckd-iris', examScope: 'final', label: "CKD IRIS staging" },
        { id: 'ckd-proteinuria-rx', examScope: 'final', label: "CKD proteinuria Rx" },
        { id: 'dcm-management', examScope: 'final', label: "DCM management" },
        { id: 'echocardiography', examScope: 'final', label: "Echocardiography" },
        { id: 'ectopic-ureter', examScope: 'final', label: "Ectopic Ureter" },
        { id: 'ekg-arrhythmia', examScope: 'final', label: "EKG arrhythmia" },
        { id: 'feline-asthma', examScope: 'final', label: "Feline Asthma" },
        { id: 'feline-flutd', examScope: 'final', label: "Feline FLUTD" },
        { id: 'feline-hypertension', examScope: 'final', label: "Feline Hypertension" },
        { id: 'hcm-feline', examScope: 'final', label: "Feline HCM" },
        { id: 'laryngeal-paralysis', examScope: 'final', label: "Laryngeal Paralysis" },
        { id: 'left-sided-heart-failure', examScope: 'final', label: "Left Sided Heart Failure" },
        { id: 'mitral-valve-disease', examScope: 'final', label: "Mitral Valve Disease" },
        { id: 'prerenal-azotemia', examScope: 'final', label: "Prerenal Azotemia" },
        { id: 'pulmonary-thromboembolism', examScope: 'final', label: "Pulmonary Thromboembolism" },
        { id: 'respiratory-pattern', examScope: 'final', label: "Respiratory Pattern" },
        { id: 'splenectomy-indication', examScope: 'both', label: "Splenectomy Indication" },
        { id: 'tetralogy-of-fallot', examScope: 'final', label: "Tetralogy of Fallot" },
        { id: 'tracheal-collapse', examScope: 'final', label: "Tracheal Collapse" },
        { id: 'urethral-obstruction', examScope: 'final', label: "Urethral Obstruction" },
        { id: 'urolith-types', examScope: 'final', label: "Urolith Types" },
        { id: 'vsd-tricuspid', examScope: 'final', label: "VSD / tricuspid" },
        { id: 'acanthomatous-ameloblastoma', examScope: 'midterm', label: "Acanthomatous ameloblastoma" },
        { id: 'alt-ast-alp-ggt', examScope: 'midterm', label: "ALT / AST / ALP / GGT" },
        { id: 'ammonium-biurate-crystal', examScope: 'both', label: "Ammonium biurate crystals" },
        { id: 'apap-toxicity-cat', examScope: 'both', label: "APAP toxicity (cat)" },
        { id: 'chronic-enteropathy-fre', examScope: 'midterm', label: "Chronic enteropathy (FRE)" },
        { id: 'constipation-megacolon', examScope: 'midterm', label: "Constipation / megacolon" },
        { id: 'dietary-management-gi', examScope: 'midterm', label: "GI dietary management" },
        { id: 'epi-tli', examScope: 'midterm', label: "EPI (TLI)" },
        { id: 'esophageal-vascular-ring-anomaly', examScope: 'both', label: "Esophageal vascular ring anomaly" },
        { id: 'feline-chronic-gingivostomatitis', examScope: 'midterm', label: "Feline chronic gingivostomatitis" },
        { id: 'feline-odontoclastic-resorptive-lesion', examScope: 'midterm', label: "FORL — feline odontoclastic resorption" },
        { id: 'gallbladder-mucocele', examScope: 'midterm', label: "Gallbladder mucocele" },
        { id: 'gdv-pyloric-stenosis-surgery', examScope: 'midterm', label: "GDV / pyloric stenosis (surgery)" },
        { id: 'gi-panel-cobalamin-folate', examScope: 'midterm', label: "GI panel (cobalamin/folate)" },
        { id: 'gingival-sulcus', examScope: 'midterm', label: "Gingival sulcus" },
        { id: 'hepatic-encephalopathy', examScope: 'midterm', label: "Hepatic encephalopathy" },
        { id: 'hepatic-lipidosis-feline', examScope: 'midterm', label: "Feline hepatic lipidosis" },
        { id: 'intestinal-suture-pattern', examScope: 'midterm', label: "Intestinal suture pattern" },
        { id: 'malocclusion-class3', examScope: 'midterm', label: "Class III malocclusion" },
        { id: 'oral-tumor-dog-cat', examScope: 'midterm', label: "Oral tumor (dog/cat)" },
        { id: 'pancreatitis-spec-pli', examScope: 'midterm', label: "Pancreatitis (Spec PLI)" },
        { id: 'perineal-hernia', examScope: 'midterm', label: "Perineal hernia" },
        { id: 'ple-intestinal-lymphangiectasia', examScope: 'midterm', label: "PLE — intestinal lymphangiectasia" },
        { id: 'small-vs-large-bowel-diarrhea', examScope: 'midterm', label: "Small vs large bowel diarrhea" },
        { id: 'tooth-mobility', examScope: 'midterm', label: "Tooth mobility" },
        { id: 'vomiting-vs-regurgitation', examScope: 'midterm', label: "Vomiting vs regurgitation" },

      ] },
    { id: 'com2', code: '3106414', name: 'อายุรศาสตร์สัตว์เล็ก II',
      name_en: 'Companion Animal Clinical Sciences II',
      color: '#3d6b82', semester: 1, has_questions: true,
      vault_lecturers: ['krissda-boonaramrueng', 'kumpanart-soontornvipart'],
      topics: [
        { id: 'arthrodesis', examScope: 'final', label: "Arthrodesis" },
        { id: 'ccl-conservative-tx', examScope: 'final', label: "CCL — conservative Tx" },
        { id: 'ccl-surgery', examScope: 'final', label: "CCL — surgical Rx" },
        { id: 'cranial-cruciate-ligament', examScope: 'final', label: "Cranial Cruciate Ligament" },
        { id: 'developmental-orthopedic-disease', examScope: 'final', label: "Developmental Orthopedic Disease" },
        { id: 'elbow-dysplasia', examScope: 'final', label: "Elbow Dysplasia" },
        { id: 'fracture-classification', examScope: 'midterm', label: "Fracture Classification" },
        { id: 'fracture-management', examScope: 'midterm', label: "Fracture Management" },
        { id: 'hip-dysplasia', examScope: 'final', label: "Hip Dysplasia" },
        { id: 'hip-imaging', examScope: 'final', label: "Hip Imaging" },
        { id: 'hip-luxation', examScope: 'final', label: "Hip Luxation" },
        { id: 'hip-surgery', examScope: 'final', label: "Hip Surgery" },
        { id: 'legg-calve-perthes', examScope: 'final', label: "Legg Calve Perthes" },
        { id: 'limb-amputation', examScope: 'final', label: "Limb Amputation" },
        { id: 'meniscal-injury', examScope: 'final', label: "Meniscal Injury" },
        { id: 'metabolic-orthopedic-disease', examScope: 'final', label: "Metabolic Orthopedic Disease" },
        { id: 'oral-trauma', examScope: 'both', label: "Oral Trauma" },
        { id: 'osteochondrosis', examScope: 'final', label: "Osteochondrosis" },
        { id: 'patellar-luxation', examScope: 'final', label: "Patellar Luxation" },
        { id: 'rehabilitation', examScope: 'final', label: "Rehabilitation" },
        { id: 'shoulder-luxation', examScope: 'final', label: "Shoulder Luxation" },
        { id: 'spinal-imaging', examScope: 'final', label: "Spinal Imaging" },
        { id: 'spinal-trauma', examScope: 'final', label: "Spinal Trauma" },
        { id: 'stifle-exam', examScope: 'final', label: "Stifle Exam" },
        { id: 'anesthesia-pain', examScope: 'both', label: "Anesthesia Pain" },
        { id: 'bone-graft', examScope: 'midterm', label: "Bone Graft" },
        { id: 'bone-healing', examScope: 'midterm', label: "Bone healing (Perren strain)" },
        { id: 'external-fixation', examScope: 'midterm', label: "External Fixation" },
        { id: 'fracture-biomechanics', examScope: 'midterm', label: "Fracture Biomechanics" },
        { id: 'fracture-fixation', examScope: 'midterm', label: "Fracture fixation (IM/plate/ESF)" },
        { id: 'hernia', examScope: 'both', label: "Hernia" },
        { id: 'joint-health', examScope: 'final', label: "Joint Health" },
        { id: 'liver-surgery', examScope: 'both', label: "Liver surgery (PSVA / lobe torsion)" },
        { id: 'muscle-disorders', examScope: 'midterm', label: "Muscle Disorders" },
        { id: 'open-fracture', examScope: 'midterm', label: "Open fracture (Gustilo-Anderson)" },
        { id: 'ortho-instruments', examScope: 'midterm', label: "Ortho Instruments" },
        { id: 'osteoarthritis', examScope: 'final', label: "Osteoarthritis" },
        { id: 'osteomyelitis', examScope: 'midterm', label: "Osteomyelitis (biofilm)" },
        { id: 'pelvic-fracture', examScope: 'both', label: "Pelvic fracture" },
        { id: 'physical-exam', examScope: 'both', label: "Physical Exam" },
        { id: 'sciatic-nerve', examScope: 'final', label: "Sciatic Nerve" },
        { id: 'tendon-disorders', examScope: 'midterm', label: "Tendon Disorders" },

      ] },
    { id: 'surg1', code: '3106415', name: 'ปฏิบัติศัลยศาสตร์ I',
      name_en: 'Veterinary Surgery Laboratory I',
      color: '#c26d6d', semester: 1, has_questions: true,
      vault_lecturers: ['kumpanart-soontornvipart', 'chalika-wangdee', 'ekkapol-akkraputtiporn'],
      topics: [
        { id: 'brachial-plexus-block', label: "Brachial plexus block" },
        { id: 'breathing-circuit', label: "Breathing circuit (rebreathing)" },
        { id: 'dental-nerve-block', label: "Dental nerve block" },
        { id: 'endotracheal-intubation', label: "Endotracheal intubation" },
        { id: 'epidural-block', label: "Epidural block" },
        { id: 'incisional-line-block', label: "Incisional line block" },
        { id: 'intercostal-block', label: "Intercostal block" },
        { id: 'intubation-cat', label: "Endotracheal intubation (cat)" },
        { id: 'iv-catheter', label: "IV catheter placement" },
        { id: 'iv-fluid-calculation', label: "IV fluid calculation" },
        { id: 'local-infiltration', label: "Local infiltration" },
        { id: 'oxygen-flow-rate', label: "Oxygen flow rate" },
        { id: 'testicular-block', label: "Testicular block" },
      ] },
    { id: 'swine-herd', code: '3107408', name: 'สุขศาสตร์ฝูงสุกร',
      name_en: 'Swine Herd Health Management',
      color: '#c26d8e', semester: 1, has_questions: true,
      vault_lecturers: ['athipoo-nuntaprasert', 'pornchalit-assavacheep', 'suphot-wattanaphansak', 'roongtham-kedkovid'],
      topics: [
        { id: 'adg-calculation', examScope: 'midterm', label: "ADG calculation" },
        { id: 'aflatoxin-source-effect', examScope: 'midterm', label: "Aflatoxin (source/effect)" },
        { id: 'all-in-all-out-system', examScope: 'midterm', label: "All-in-all-out system" },
        { id: 'asf-acute-signs', examScope: 'both', label: "ASF — acute signs" },
        { id: 'biosecurity-segregation-sanitation-resistance', examScope: 'both', label: "Biosecurity (segregation/sanitation/resistance)" },
        { id: 'blup-breeding-value', examScope: 'midterm', label: "BLUP breeding value" },
        { id: 'boar-restraint-snare', examScope: 'midterm', label: "Boar Restraint Snare" },
        { id: 'breeding-system-3-breed-cross', examScope: 'midterm', label: "3-breed cross system" },
        { id: 'contagious-vs-environmental-mastitis-pathogens', examScope: 'both', label: "Contagious vs environmental mastitis" },
        { id: 'cross-sectional-vs-case-control', examScope: 'both', label: "Cross-sectional vs case-control" },
        { id: 'epidemic-vs-endemic', examScope: 'both', label: "Epidemic vs Endemic" },
        { id: 'feeding-pregnancy-stage', examScope: 'final', label: "Feeding Pregnancy Stage" },
        { id: 'halothane-gene-pss', examScope: 'midterm', label: "Halothane gene (PSS)" },
        { id: 'inbreeding-depression', examScope: 'midterm', label: "Inbreeding Depression" },
        { id: 'iron-deficiency-anemia-piglet', examScope: 'midterm', label: "Iron-deficiency anemia (piglet)" },
        { id: 'isolation-acclimatization-new-gilts', examScope: 'both', label: "Isolation Acclimatization New Gilts" },
        { id: 'mastitis-subclinical-scc', examScope: 'both', label: "Subclinical mastitis (SCC)" },
        { id: 'milk-letdown-oxytocin', examScope: 'both', label: "Milk let-down (oxytocin)" },
        { id: 'milking-machine-pulsation', examScope: 'both', label: "Milking machine pulsation" },
        { id: 'mycotoxin-zearalenone', examScope: 'midterm', label: "Mycotoxin: Zearalenone" },
        { id: 'npd-calculation', examScope: 'midterm', label: "NPD calculation" },
        { id: 'parakeratosis-zinc-deficiency', examScope: 'midterm', label: "Parakeratosis (Zn deficiency)" },
        { id: 'parity-structure-management', examScope: 'midterm', label: "Parity Structure Management" },
        { id: 'production-tree-low-total-born', examScope: 'midterm', label: "Production tree (low total-born)" },
        { id: 'prrs-vaccination-program', examScope: 'final', label: "PRRS vaccination" },
        { id: 'psy-calculation', examScope: 'midterm', label: "PSY calculation" },
        { id: 'return-to-estrus-pattern', examScope: 'midterm', label: "Return-to-estrus pattern" },
        { id: 'sensitivity-specificity-calculation', examScope: 'final', label: "Sensitivity/Specificity" },
        { id: 'sow-feeding-lactation', examScope: 'final', label: "Sow Feeding Lactation" },
        { id: 'swine-dysentery-brachyspira', examScope: 'final', label: "Swine dysentery (Brachyspira)" },
        { id: 'swine-euthanasia-method', examScope: 'midterm', label: "Swine Euthanasia Method" },
        { id: 'swine-house-count-calculation', examScope: 'midterm', label: "Swine House Count Calculation" },
        { id: 'swine-welfare-5-freedoms', examScope: 'midterm', label: "Swine welfare — 5 freedoms" },
        { id: 'thin-sow-syndrome', examScope: 'both', label: "Thin Sow Syndrome" },
        { id: 'vitamin-e-selenium-deficiency', examScope: 'midterm', label: "Vit E / Se deficiency" },
        { id: 'wsi-fertility-relationship', examScope: 'both', label: "WSI ↔ fertility" },
      ] },
    { id: 'swine-repro', code: '3108404', name: 'การสืบพันธุ์ในสุกร',
      name_en: 'Swine Reproduction',
      color: '#b88940', semester: 1, has_questions: true,
      vault_lecturers: ['padet-tummaruk', 'nutthee-am-in'],
      topics: [
        { id: 'artificial-insemination', examScope: 'midterm', label: "Artificial Insemination" },
        { id: 'boar-anatomy', examScope: 'midterm', label: "Boar Anatomy" },
        { id: 'boar-management', examScope: 'both', label: "Boar Management" },
        { id: 'embryo-development', examScope: 'final', label: "Embryo Development" },
        { id: 'estrus-detection', examScope: 'midterm', label: "Estrus Detection" },
        { id: 'estrus-synchronization', examScope: 'midterm', label: "Estrus Synchronization" },
        { id: 'farrowing-management', examScope: 'final', label: "Farrowing Management" },
        { id: 'gilt-puberty', examScope: 'midterm', label: "Gilt Puberty" },
        { id: 'lactation', examScope: 'final', label: "Lactation" },
        { id: 'mma-syndrome', examScope: 'final', label: "MMA syndrome" },
        { id: 'parturition', examScope: 'final', label: "Parturition" },
        { id: 'piglet-survival', examScope: 'final', label: "Piglet Survival" },
        { id: 'pregnancy-diagnosis', examScope: 'final', label: "Pregnancy Diagnosis" },
        { id: 'pregnancy-recognition', examScope: 'final', label: "Pregnancy Recognition" },
        { id: 'reproductive-surgery', examScope: 'final', label: "Reproductive Surgery" },
        { id: 'returns-to-estrus', examScope: 'both', label: "Returns to estrus" },
        { id: 'semen-evaluation', examScope: 'midterm', label: "Semen Evaluation" },
        { id: 'boar-infertility', examScope: 'midterm', label: "Boar infertility (terminology + Dx)" },

      ] },
    { id: 'vet-imaging', code: '3106413', name: 'การถ่ายภาพทางสัตวแพทย์',
      name_en: 'Veterinary Imaging',
      color: '#6b5d8e', semester: 1, has_questions: true,
      vault_lecturers: ['nan-choisunirachon', 'chutimon-thanaboonnipat'],
      topics: [
        { id: 'abdomen-radiograph', examScope: 'final', label: "Abdomen Radiograph" },
        { id: 'ct-basics', examScope: 'both', label: "CT basics" },
        { id: 'echocardiography', examScope: 'final', label: "Echocardiography" },
        { id: 'mri-basics', examScope: 'final', label: "MRI basics" },
        { id: 'musculoskeletal-imaging', examScope: 'final', label: "Musculoskeletal Imaging" },
        { id: 'radiograph-projections', examScope: 'final', label: "Radiograph Projections" },
        { id: 'thorax-radiograph', examScope: 'final', label: "Thorax Radiograph" },
        { id: 'ultrasound-basics', examScope: 'final', label: "Ultrasound Basics" },
        { id: 'contrast-media', examScope: 'midterm', label: "Contrast media" },
        { id: 'ct-artifact', examScope: 'both', label: "CT artifacts" },
        { id: 'ct-contrast', examScope: 'both', label: "CT contrast" },
        { id: 'ct-image-processing', examScope: 'both', label: "CT image processing (voxel/MPR)" },
        { id: 'digital-radiography', examScope: 'midterm', label: "Digital radiography (CR/DDR)" },
        { id: 'film-processing', examScope: 'midterm', label: "Film processing" },
        { id: 'positioning', examScope: 'midterm', label: "Radiograph positioning" },
        { id: 'quality-artifact', examScope: 'midterm', label: "Quality / artifacts" },
        { id: 'radiation-safety', examScope: 'midterm', label: "Radiation safety (ALARA)" },
        { id: 'radiograph-interpretation', examScope: 'both', label: "Radiograph interpretation (silhouette/AFSBM)" },
        { id: 'radiograph-quality', examScope: 'midterm', label: "Radiograph quality (penumbra)" },
        { id: 'xray-physics', examScope: 'midterm', label: "X-ray physics" },

      ] },
    { id: 'food-safety-y4', code: '3109401', name: 'ความปลอดภัยอาหาร',
      name_en: 'Food Safety',
      color: '#a73d4a', semester: 1, has_questions: true,
      vault_lecturers: ['alongkorn-amonsin', 'rungtip-chuanchuen', 'suphachai-nuanualsuwan', 'taradon-luangtongkum', 'saharuetai-jeamsripong'],
      topics: [
        { id: 'dose-response', examScope: 'both', label: "Dose Response" },
        { id: 'drug-residues', examScope: 'midterm', label: "Drug Residues" },
        { id: 'e-coli-stec', examScope: 'final', label: "E. coli STEC" },
        { id: 'food-additives', examScope: 'midterm', label: "Food Additives" },
        { id: 'food-laws-thailand', examScope: 'both', label: "Food laws (Thailand)" },
        { id: 'food-pathogens', examScope: 'final', label: "Foodborne pathogens" },
        { id: 'food-spoilage', examScope: 'midterm', label: "Food Spoilage" },
        { id: 'haccp', examScope: 'midterm', label: "HACCP" },
        { id: 'listeria', examScope: 'final', label: "Listeria" },
        { id: 'milk-pasteurization', examScope: 'midterm', label: "Milk Pasteurization" },
        { id: 'norovirus', examScope: 'final', label: "Norovirus" },
        { id: 'qmra-quantitative-microbial-risk', examScope: 'final', label: "QMRA" },
        { id: 'risk-analysis-cac-framework', examScope: 'both', label: "Risk analysis (CAC)" },
        { id: 'risk-assessment-steps', examScope: 'both', label: "Risk assessment steps" },
        { id: 'salmonella', examScope: 'both', label: "Salmonella" },
      ] },
    { id: 'vet-juris', code: '3100403', name: 'กฎหมาย จริยธรรม + สวัสดิภาพสัตว์',
      name_en: 'Veterinary Jurisprudent, Ethics, and Animal Welfare',
      color: '#5d7d8b', semester: 1, has_questions: true,
      vault_lecturers: ['kaywalee-chatdarong'], topics: [
        { id: 'animal-epidemic-act-2558', examScope: 'final', label: "พรบ.โรคระบาดสัตว์ 2558" },
        { id: 'animal-hospital-act-2557', examScope: 'final', label: "พรบ.สถานพยาบาลสัตว์ 2557" },
        { id: 'drug-act-2510', examScope: 'final', label: "พรบ.ยา 2510" },
        { id: 'slaughter-act-2559', examScope: 'final', label: "พรบ.ควบคุมการฆ่าสัตว์ 2559" },
        { id: 'wildlife-act-2562', examScope: 'final', label: "พรบ.สงวนและคุ้มครองสัตว์ป่า 2562" },
        { id: 'animal-welfare-act-2557', examScope: 'midterm', label: "พรบ.ป้องกันการทารุณกรรม + จัดสวัสดิภาพสัตว์ 2557" },
        { id: 'vet-practice-act-2545', examScope: 'midterm', label: "พรบ.วิชาชีพการสัตวแพทย์ 2545" },
        { id: 'vet-professional-ethics', examScope: 'midterm', label: "จรรยาบรรณวิชาชีพ 2546" },

      ] },
    { id: 'engprof1', code: '5500418', name: 'English for Vet Profession I',
      name_en: 'English for Veterinary Profession I',
      color: '#5c6b7d', semester: 1, has_questions: true,
      vault_lecturers: ['culi-eng-vet-prof-i'], topics: [
        { id: 'listening-therapy-dogs', label: "Listening: Therapy dogs" },
        { id: 'listening-vet-patient-consult', label: "Listening: Vet-patient consult" },
        { id: 'listening-vet-shortage-news', label: "Listening: Vet shortage news" },
        { id: 'pronunciation-focus-meaning', label: "Pronunciation: Focus & meaning" },
        { id: 'pronunciation-stress-function', label: "Pronunciation: Stress function" },
        { id: 'pronunciation-word-stress', label: "Pronunciation: Word stress" },
        { id: 'unit3-catnip-lecture', label: "Unit 3 — Catnip lecture" },
        { id: 'unit3-cornell-method', label: "Unit 3 — Cornell method" },
        { id: 'unit3-lecturing-styles', label: "Unit 3 — Lecturing styles" },
        { id: 'unit3-note-taking-cues', label: "Unit 3 — Note-taking cues" },
        { id: 'unit3-note-taking-symbols', label: "Unit 3 — Note-taking symbols" },
        { id: 'unit3-pain-medication-lecture', label: "Unit 3 — Pain meds lecture" },
        { id: 'unit3-sea-urchin-lecture', label: "Unit 3 — Sea-urchin lecture" },
      ] },
    { id: 'herd-health-rum', code: '3107407', name: 'สุขศาสตร์ฝูงโค-กระบือ',
      name_en: 'Herd Health Management in Ruminants',
      color: '#5c7d4a', semester: 1, has_questions: true,
      vault_lecturers: ['kittisak-ajariyakhajorn', 'chaidate-inchaisri', 'siriwat-suadsong', 'piyanat-prasomsri'],
      topics: [
        { id: 'acute-ruminal-acidosis', examScope: 'final', label: "Acute ruminal acidosis" },
        { id: 'anaplasmosis', examScope: 'both', label: "Anaplasmosis" },
        { id: 'anthrax', examScope: 'final', label: "Anthrax" },
        { id: 'babesiosis', examScope: 'both', label: "Babesiosis" },
        { id: 'brdc', examScope: 'both', label: "BRDC" },
        { id: 'brucellosis', examScope: 'both', label: "Brucellosis" },
        { id: 'bvd-persistent-infection', examScope: 'both', label: "BVD Persistent Infection" },
        { id: 'enzootic-bovine-leukosis', examScope: 'both', label: "Enzootic Bovine Leukosis" },
        { id: 'ephemeral-fever', examScope: 'both', label: "Ephemeral fever" },
        { id: 'fec-anthelmintic-resistance', examScope: 'both', label: "FEC + anthelmintic resistance" },
        { id: 'fertility-kpi', examScope: 'midterm', label: "Fertility KPIs (CI/CCI/CUI/COA/PD)" },
        { id: 'fluid-therapy', examScope: 'final', label: "Fluid therapy" },
        { id: 'fmd', examScope: 'both', label: "FMD (foot-and-mouth)" },
        { id: 'grass-tetany', examScope: 'final', label: "Grass tetany (hypomagnesemia)" },
        { id: 'hemorrhagic-septicemia', examScope: 'both', label: "Hemorrhagic septicemia" },
        { id: 'incidence-rate-calculation', examScope: 'midterm', label: "Incidence rate calculation" },
        { id: 'ketosis', examScope: 'final', label: "Ketosis (Type 1 / Type 2)" },
        { id: 'lumpy-skin-disease', examScope: 'both', label: "Lumpy skin disease" },
        { id: 'malignant-catarrhal-fever', examScope: 'both', label: "Malignant catarrhal fever" },
        { id: 'mastitis-treatment-clinical', examScope: 'both', label: "Mastitis Tx — clinical" },
        { id: 'mastitis-treatment-drycow', examScope: 'both', label: "Mastitis Tx — dry cow" },
        { id: 'milk-fever', examScope: 'final', label: "Milk fever (hypocalcemia)" },
        { id: 'milk-quality-standard', examScope: 'both', label: "Milk quality standard (BTSCC)" },
        { id: 'on-farm-culture', examScope: 'both', label: "On-farm culture" },
        { id: 'paratuberculosis', examScope: 'both', label: "Paratuberculosis (Johne)" },
        { id: 'pregnancy-toxemia', examScope: 'final', label: "Pregnancy toxemia" },
        { id: 'responsible-amr', examScope: 'final', label: "Responsible AMR (traffic-light)" },
        { id: 'subacute-ruminal-acidosis', examScope: 'final', label: "Subacute ruminal acidosis (SARA)" },
        { id: 'toxic-mastitis', examScope: 'both', label: "Toxic mastitis" },
        { id: 'transition-cow-management', examScope: 'final', label: "Transition cow management" },
        { id: 'tuberculosis-bovine', examScope: 'both', label: "Bovine tuberculosis" },
        { id: 'urinary-calculi', examScope: 'final', label: "Urinary calculi" },
      ] },
  ],

  // ════════════════════════════════════════════════════════════════════
  // SCAFFOLD — Years 1, 2, 3, 5, 6 (added 2026-05-08)
  // ════════════════════════════════════════════════════════════════════
  // Subjects below are placeholders — `scaffold: true` flags them as
  // "📋 รอเพิ่มเนื้อหา" in HomeView. No Q files yet, no exam mode entry.
  // Source: vault `knowledge/instructors/_index.md` (135 profiles) +
  //         `_meta` curriculum research 2026-05-08 + agent scaffold pass.
  //
  // Course codes:
  //   - Confirmed (no TBD-) when matching existing Y4 codes (3107417 etc.)
  //   - `TBD-31xxxxx` = pattern-derived guess; verify with Chula registrar
  //     before locking IDs. Pattern: 31 D Y X X X (D=dept, Y=year tier).
  //
  // Lecturer info attached as `vault_lecturers: ['slug-1', 'slug-2']` —
  //   these are vault profile slugs. App ignores this field for now;
  //   used as ground truth when content arrives.
  // ════════════════════════════════════════════════════════════════════

  // ─── Year 1, Pre-clinic Foundation ──────────────────────────────
  // Subject codes + names from MCV (CourseVille) for Vet 86 cohort
  // (academic year 2022/1 + 2022/2). Gen-ed courses (Chemistry for
  // Health, Plants & Humanity, etc.) are intentionally omitted —
  // VetMock only models vet-specific exams.
  1: [
    { id: 'intro-vet', code: '3100102', name: 'สัตวแพทย์ปริทรรศน์',
      name_en: 'Perspectives in Veterinary Profession',
      color: '#5d8b8b', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [] },
    { id: 'biology-lab', code: '3100101', name: 'ปฏิบัติการชีววิทยาสำหรับสัตวแพทย์',
      name_en: 'Biology Laboratory for Veterinary Student',
      color: '#4a7d6b', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [] },
    { id: 'comp-app', code: '3101101', name: 'การประยุกต์คอมพิวเตอร์ในวิชาชีพ',
      name_en: 'Computer Application in Profession',
      color: '#6b5d8e', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [] },
    { id: 'biochem-1', code: '3102113', name: 'ชีวเคมี I',
      name_en: 'Biochemistry I',
      color: '#8b6b3d', semester: 2, has_questions: true,
      vault_lecturers: [],
      topics: [
        { id: 'lab-chromatography', label: 'Lab — Chromatography' },
        { id: 'lab-electrophoresis', label: 'Lab — Electrophoresis / SDS-PAGE' },
        { id: 'lab-dna',            label: 'Lab — DNA extraction / purification' },
        { id: 'lab-equipment',      label: 'Lab — เครื่องมือ/เทคนิคพื้นฐาน' },
        { id: 'lab-spectrophotometry', label: 'Lab — Spectrophotometry' },
        { id: 'lab-molecular',      label: 'Lab — Molecular technique (cloning/RE/vector)' },
        { id: 'lab-carbohydrate',   label: 'Lab — Carbohydrate qualitative tests' },
        { id: 'lab-lipid',          label: 'Lab — Lipid (saponification / vitamins)' },
        { id: 'lab-protein',        label: 'Lab — Protein tests & precipitation' },
        { id: 'lab-ph-buffer',      label: 'Lab — pH, buffer & titration' },
        { id: 'lab-general',        label: 'Lab — ทั่วไป' },
        { id: 'lect-nucleic-acid',  label: 'Lecture — Nucleic acid' },
        { id: 'lect-membrane',      label: 'Lecture — Membrane' },
        { id: 'lect-intro',         label: 'Lecture — Intro / water / buffer' },
        { id: 'lect-carbohydrate',  label: 'Lecture — Carbohydrate' },
        { id: 'lect-lipid',         label: 'Lecture — Lipid' },
        { id: 'lect-protein',       label: 'Lecture — Amino acid & protein' },
        { id: 'lect-drug-delivery', label: 'Lecture — Biomolecules & drug delivery' },
        { id: 'lect-metabolism',    label: 'Lecture — Metabolism' },
        { id: 'lect-enzyme',        label: 'Lecture — Enzyme & kinetics' },
        { id: 'lect-general',       label: 'Lecture — ทั่วไป' },
      ] },
    { id: 'vet-dev-anat', code: '3101102', name: 'คัพภวิทยาทางสัตวแพทย์',
      name_en: 'Veterinary Developmental Anatomy',
      color: '#7d5a8b', semester: 2, has_questions: true,
      vault_lecturers: [],
      topics: [
        { id: 'vd-gameto',     label: 'Gametogenesis & Fertilization' },
        { id: 'vd-early',      label: 'Early development (cleavage → gastrulation)' },
        { id: 'vd-layers',     label: 'Germ-layer derivatives & folding' },
        { id: 'vd-pharyngeal', label: 'Pharyngeal apparatus / head & neck' },
        { id: 'vd-cardio',     label: 'Cardiovascular development' },
        { id: 'vd-urogenital', label: 'Urogenital development' },
        { id: 'vd-git',        label: 'GIT & body cavity' },
        { id: 'vd-malform',    label: 'Congenital malformations' },
        { id: 'vd-general',    label: 'ทั่วไป' },
      ] },
    { id: 'vet-anat-1', code: '3101103', name: 'กายวิภาคสัตว์ I',
      name_en: 'Veterinary Anatomy I',
      color: '#c26d6d', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['paisan-tianthailand', 'kongkiat-srisuwattanaskul'], topics: [] },
  ],

  // ─── Year 2, Pre-clinic Body Systems ────────────────────────────
  // From MCV academic 2023/1 + 2023/2.
  2: [
    { id: 'vet-histo', code: '3101206', name: 'จุลกายวิภาคสัตวแพทย์',
      name_en: 'Veterinary Histology',
      color: '#7d5a8b', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['kongkiat-srisuwattanaskul', 'wuthichai-klomkliao', 'damri-daraviroj'],
      topics: [
        { id: 'histo--cytology-lab-11aug23', label: 'Cytology Lab 11Aug23' },
        { id: 'histo--cytology-lab-1', label: 'Cytology Lab 1' },
        { id: 'histo--connective-tissues', label: 'Connective Tissues' },
        { id: 'histo--epithelium', label: 'Epithelium' },
        { id: 'histo--h4-2023-เอกสาร-ปฏ-บ-ต-การ-histo-epithelium', label: 'H4 2023 เอกสาร ปฏิบัติการ histo (epithelium)' },
        { id: 'histo--cartilage', label: 'Cartilage' },
        { id: 'histo--bone', label: 'Bone' },
        { id: 'histo--blood', label: 'Blood' },
        { id: 'histo--a9-2-muscular-artery-elastic-stain', label: 'A9- 2 Muscular artery(elastic stain)' },
        { id: 'histo--bone-marrow-laboratory', label: 'Bone Marrow Laboratory' },
        { id: 'histo--circulatory-system-lab', label: 'Circulatory System Lab' },
        { id: 'histo--circulatory-system', label: 'Circulatory System' },
        { id: 'histo--lab-lymphatic-system-ii', label: 'Lab Lymphatic System II' },
        { id: 'histo--laboratory-of-nervous-system-histology', label: 'Laboratory of nervous system histology' },
        { id: 'histo--lymphatic-system-i', label: 'Lymphatic System I' },
        { id: 'histo--muscle-lab', label: 'Muscle Lab' },
        { id: 'histo--nervous-system', label: 'Nervous System' },
        { id: 'histo--ค-ม-อปฏ-บ-ต-การระบบน-ำเหล-อง-1-และ-2', label: 'คู่มือปฏิบัติการระบบน้ำเหลือง 1 และ 2' },
        { id: 'histo--จ-ลกายว-ภาคศาสตร-ระบบประสาท-2566', label: 'จุลกายวิภาคศาสตร์ระบบประสาท 2566' },
        { id: 'histo--histo-lab-block-ii', label: 'HISTO LAB - Block II' },
        { id: 'histo--digestive-2', label: 'Digestive 2' },
        { id: 'histo--digestive-3', label: 'Digestive 3' },
        { id: 'histo--female-lab-manual', label: 'female lab manual' },
        { id: 'histo--female-reproductive', label: 'Female Reproductive' },
        { id: 'histo--lab-digestive-1', label: 'Lab Digestive 1' },
        { id: 'histo--placenta-lab-manual', label: 'Placenta lab manual' },
        { id: 'histo--avian', label: 'Avian' },
        { id: 'histo--endocrine-lab-manual', label: 'endocrine lab manual' },
        { id: 'histo--endocrine-system', label: 'Endocrine System' },
        { id: 'histo--fish', label: 'Fish' },
        { id: 'histo--integument', label: 'Integument' },
        { id: 'histo--lab-เอกสารประกอบการสอบ-urinary-system', label: 'Lab เอกสารประกอบการสอบ Urinary System' },
        { id: 'histo--male-reproductive-organ', label: 'Male Reproductive Organ' },
        { id: 'histo--special-sense-lab-manual', label: 'Special sense lab manual' },
        { id: 'histo--special-sense', label: 'Special Sense' },
        { id: 'histo--urinary-system', label: 'Urinary System' },
        { id: 'histo--เอกสารบรรยาย-epithelium', label: 'เอกสารบรรยาย (Epithelium)' },
        { id: 'histo--cnt-connective-tissues', label: 'CNT (Connective Tissues)' },
        { id: 'histo--cytology', label: 'Cytology' },
        { id: 'histo--tissue-preparation', label: 'tissue preparation' },
        { id: 'histo--เอกสารประกอบการสอน-circulatory-system', label: 'เอกสารประกอบการสอน Circulatory System' },
        { id: 'histo--bone-marrow', label: 'Bone Marrow' },
        { id: 'histo--lymphatic-organ-i', label: 'Lymphatic organ I' },
        { id: 'histo--lymphatic-organs-ii', label: 'Lymphatic organs II' },
        { id: 'histo--muscular-tissue', label: 'muscular tissue' },
        { id: 'histo--จ-ลกายว-ภาคระบบหายใจและปฏ-บ-ต-การ', label: 'จุลกายวิภาคระบบหายใจและปฏิบัติการ' },
        { id: 'histo--เอกสารประกอบ-female-reproductive-system', label: 'เอกสารประกอบ Female reproductive system' },
        { id: 'histo--เอกสารประกอบการเร-ยนปฏ-บ-ต-การgi2', label: 'เอกสารประกอบการเรียนปฏิบัติการGI2' },
        { id: 'histo--digestive-ii', label: 'Digestive II' },
        { id: 'histo--digestive-system-i', label: 'Digestive System I' },
        { id: 'histo--digestive-system-iii', label: 'Digestive System III' },
        { id: 'histo--female-reproductive-organ', label: 'Female reproductive organ' },
        { id: 'histo--placenta', label: 'Placenta' },
        { id: 'histo--respiratory-system', label: 'Respiratory System' },
        { id: 'histo--เอกสาร-placentation', label: 'เอกสาร Placentation' },
        { id: 'histo--เอกสาร-special-sense-organs', label: 'เอกสาร Special sense organs' },
        { id: 'histo--เอกสารประกอบการสอน-urinary-system', label: 'เอกสารประกอบการสอน Urinary System' },
        { id: 'histo--เอกสารประกอบการเร-ยนต-อมไร-ท-อ', label: 'เอกสารประกอบการเรียนต่อมไร้ท่อ' },
        { id: 'histo--endocrine', label: 'Endocrine' },
        { id: 'histo--male-reproductive-system', label: 'Male Reproductive System' },
      ] },
    { id: 'vet-anat-2', code: '3101210', name: 'กายวิภาคสัตว์ II',
      name_en: 'Veterinary Anatomy II',
      color: '#c26d6d', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['paisan-tianthailand', 'saritvich-pannyabaribun', 'benchaphorn-limcharoen'],
      topics: [
        { id: 'anat-2--dissection-guide-feline-abdomen', label: 'Dissection guide feline abdomen' },
        { id: 'anat-2--dissection-guide-thorax-cat', label: 'Dissection guide Thorax Cat' },
        { id: 'anat-2--guide-dissection-thorax', label: 'Guide dissection Thorax' },
        { id: 'anat-2--lab-muscle', label: 'Lab Muscle' },
        { id: 'anat-2--รวม-bone-cat', label: 'รวม Bone Cat' },
        { id: 'anat-2--guide-lists-for-thorax-lung-and-heart-ana-2', label: 'Guide lists for thorax lung and heart Ana 2' },
        { id: 'anat-2--lab-forelimb', label: 'lab forelimb' },
        { id: 'anat-2--lab-dissection-of-head-and-neck-bovine-and-porcine', label: 'Lab dissection of head and neck (bovine and porcine)' },
        { id: 'anat-2--17-equine-digestive-system', label: '(17) Equine Digestive System' },
        { id: 'anat-2--lab-guide-avian', label: 'lab guide avian' },
        { id: 'anat-2--lab-คร-ง-1', label: 'lab ครั้ง 1' },
        { id: 'anat-2--avian', label: 'Avian' },
        { id: 'anat-2--female-reproductive-organ', label: 'Female Reproductive Organ' },
        { id: 'anat-2--guide-dissection-of-small-ruminant', label: 'Guide Dissection of small ruminant' },
        { id: 'anat-2--hindlimb-of-domestic-animal-lab-i', label: 'Hindlimb of Domestic Animal Lab I' },
        { id: 'anat-2--hindlimb', label: 'Hindlimb' },
        { id: 'anat-2--kidney-1', label: 'Kidney 1' },
        { id: 'anat-2--male-reproductive-organ', label: 'Male Reproductive Organ' },
        { id: 'anat-2--รวมร-ป-anatomy-block-4', label: 'รวมรูป Anatomy Block 4' },
        { id: 'anat-2--cat-dissection-guide', label: 'Cat Dissection Guide' },
        { id: 'anat-2--เอกสารกายว-ภาคศาสตร-ทางส-ตวแพทย-2', label: 'เอกสารกายวิภาคศาสตร์ทางสัตวแพทย์2' },
        { id: 'anat-2--bone-musculoskeletal-system-part-1', label: 'Bone (Musculoskeletal system part 1)' },
        { id: 'anat-2--muscle-musculoskeletal-system-part-2', label: 'Muscle (Musculoskeletal System part 2)' },
        { id: 'anat-2--cat-imaging', label: 'cat imaging' },
        { id: 'anat-2--feline-anatomy-abdomen-pelvic-cavity', label: 'feline anatomy abdomen & pelvic cavity' },
        { id: 'anat-2--thorax-cat-15aug2023', label: 'Thorax cat 15Aug2023' },
        { id: 'anat-2--cardiovascular-system', label: 'cardiovascular system' },
        { id: 'anat-2--forelimb-i', label: 'Forelimb I' },
        { id: 'anat-2--forelimb-ii', label: 'Forelimb II' },
        { id: 'anat-2--head-and-neck-i', label: 'Head and neck I' },
        { id: 'anat-2--head-and-neck-ii', label: 'Head and neck II' },
        { id: 'anat-2--thorax-lung', label: 'Thorax lung' },
        { id: 'anat-2--เอกสารประกอบ-avian', label: 'เอกสารประกอบ avian' },
        { id: 'anat-2--ruminant', label: 'Ruminant' },
        { id: 'anat-2--avian-i-ii-iii', label: 'Avian I II III' },
        { id: 'anat-2--digestive', label: 'Digestive' },
        { id: 'anat-2--horse', label: 'Horse' },
        { id: 'anat-2--ruminant-and-pig', label: 'Ruminant and Pig' },
        { id: 'anat-2--ruminant-and-pig-blood-supply', label: 'Ruminant and Pig blood supply' },
        { id: 'anat-2--ruminants-stomach', label: 'Ruminants Stomach' },
        { id: 'anat-2--pbl', label: 'PBL' },
        { id: 'anat-2--เอกสารประกอบการเร-ยน-ขาหล-งปศ-ส-ตว', label: 'เอกสารประกอบการเรียน ขาหลังปศุสัตว์' },
        { id: 'anat-2--the-hindlimb-of-domestic-animals-1', label: 'The Hindlimb of Domestic Animals 1' },
        { id: 'anat-2--the-hindlimb-of-domestic-animals-2', label: 'The Hindlimb of Domestic Animals 2' },
        { id: 'anat-2--the-hindlimb-of-domestic-animals-3', label: 'The Hindlimb of Domestic Animals 3' },
        { id: 'anat-2--urinary-system', label: 'Urinary System' },
      ] },
    { id: 'vet-physio-1', code: '3102203', name: 'สรีรวิทยาสัตว์ I',
      name_en: 'Veterinary Physiology I',
      color: '#5d7d8b', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['sumpun-thammacharoen', 'chollada-buranakarl', 'anusak-kijtawornrat', 'kittipong-tachampa', 'suwanakiet-sawangkoon'],
      topics: [
        { id: 'physio-1--hormones-and-the-endocrine-system', label: 'Hormones and the Endocrine System' },
        { id: 'physio-1--lect-3-undergrad-endocrine-2023-adrenal-gland-for-extra-know', label: 'Lect 3 Undergrad Endocrine 2023 (Adrenal gland)(For extra knowledge)' },
        { id: 'physio-1--สร-รว-ทยากล-ามเน-อห-วใจ', label: 'สรีรวิทยากล้ามเนื้อหัวใจ' },
        { id: 'physio-1--สร-รว-ทยากล-ามเน-อเร-ยบ', label: 'สรีรวิทยากล้ามเนื้อเรียบ' },
        { id: 'physio-1--ans-and-receptor-with-signal-transduction', label: 'ANS and Receptor with Signal Transduction' },
        { id: 'physio-1--ans', label: 'ANS' },
        { id: 'physio-1--cardiac-muscle', label: 'Cardiac muscle' },
        { id: 'physio-1--chemical-sense', label: 'Chemical Sense' },
        { id: 'physio-1--endocrine', label: 'Endocrine' },
        { id: 'physio-1--endocrine-adrenal-gland', label: 'Endocrine Adrenal gland' },
        { id: 'physio-1--endocrine-catecholamine', label: 'Endocrine Catecholamine' },
        { id: 'physio-1--endocrine-pancreas', label: 'Endocrine Pancreas' },
        { id: 'physio-1--hearing', label: 'Hearing' },
        { id: 'physio-1--hypothalamus', label: 'Hypothalamus' },
        { id: 'physio-1--muscle-physiology', label: 'Muscle Physiology' },
        { id: 'physio-1--parathyroid', label: 'parathyroid' },
        { id: 'physio-1--pineal-gland', label: 'pineal gland' },
        { id: 'physio-1--receptors-and-signals-in-the-ans-ii', label: 'Receptors and signals in the ANS II' },
        { id: 'physio-1--smooth-muscle', label: 'Smooth muscle' },
        { id: 'physio-1--thyroid', label: 'Thyroid' },
        { id: 'physio-1--action-potential', label: 'Action potential' },
        { id: 'physio-1--blood-group', label: 'Blood group' },
        { id: 'physio-1--body-fluid-compartments', label: 'Body Fluid Compartments' },
        { id: 'physio-1--brain-mind-sleep', label: 'Brain Mind Sleep' },
        { id: 'physio-1--hemostasis', label: 'Hemostasis' },
        { id: 'physio-1--introduction-to-physiology', label: 'Introduction to Physiology' },
        { id: 'physio-1--membrane-transport', label: 'membrane transport' },
        { id: 'physio-1--nervous-system-01-and-cells-02', label: 'Nervous system 01 and Cells 02' },
        { id: 'physio-1--neuron-communication-03', label: 'Neuron Communication 03' },
        { id: 'physio-1--rbc', label: 'RBC' },
        { id: 'physio-1--reflex-04-and-ascending-pathways-05', label: 'Reflex 04 and Ascending Pathways 05' },
        { id: 'physio-1--upper-motor-neuron-06', label: 'Upper Motor Neuron 06' },
        { id: 'physio-1--upper-motor-neuron-part-2-07-clinical-related-neurophysiolog', label: 'Upper Motor Neuron part 2 07 Clinical related neurophysiology' },
        { id: 'physio-1--vision', label: 'Vision' },
        { id: 'physio-1--wbc', label: 'WBC' },
      ] },
    { id: 'vet-physio-lab-1', code: '3102206', name: 'ปฏิบัติการสรีรวิทยา I',
      name_en: 'Veterinary Physiology Laboratory I',
      color: '#5d7d8b', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [
        { id: 'physio-lab-1--alloxanexp21a', label: 'AlloxanExp21a' },
        { id: 'physio-lab-1--blood-glucose-curve', label: 'Blood Glucose Curve' },
        { id: 'physio-lab-1--endocrine-physio-lab-adrenal-2023-sp-final', label: 'Endocrine Physio Lab Adrenal 2023 (SP)(Final)' },
        { id: 'physio-lab-1--endocrine-physiology-ivggt-lab-2023-sp', label: 'Endocrine Physiology IVGGT Lab 2023 (SP)' },
        { id: 'physio-lab-1--endocrine-physiology-ivgtt-lab-2023-sp-result-final', label: 'Endocrine Physiology IVGTT Lab 2023 (SP)(RESULT) Final' },
        { id: 'physio-lab-1--monash-skeletal-muscle-experiments', label: 'Monash Skeletal muscle experiments' },
        { id: 'physio-lab-1--pbl-ans-for-student', label: 'PBL ANS for student' },
        { id: 'physio-lab-1--pbl-case-6-endocrinology', label: 'PBL Case 6 Endocrinology' },
        { id: 'physio-lab-1--pbl-skeletal-muscle-for-student', label: 'PBL Skeletal muscle for student' },
        { id: 'physio-lab-1--smooth-muscle-lab-rabbit', label: 'Smooth muscle Lab (rabbit)' },
        { id: 'physio-lab-1--thyroid-rat-lab-66-for-students', label: 'Thyroid rat lab 66 for students' },
        { id: 'physio-lab-1--ค-ม-อปฏ-บ-ต-การระบบต-อมไร-ท-อไทรอยด', label: 'คู่มือปฏิบัติการระบบต่อมไร้ท่อไทรอยด์' },
        { id: 'physio-lab-1--lab-physiology-manual-2023', label: 'Lab Physiology Manual 2023' },
        { id: 'physio-lab-1--labphysiology-ร-นพ', label: 'LabPhysiology รุ่นพี่' },
        { id: 'physio-lab-1--blood1pbl', label: 'Blood1PBL' },
        { id: 'physio-lab-1--duke-physiology', label: 'Duke Physiology' },
        { id: 'physio-lab-1--fragility-blood-test', label: 'fragility blood test' },
        { id: 'physio-lab-1--labphysiology-เจนน', label: 'LabPhysiology เจนนี่' },
        { id: 'physio-lab-1--neurophysiology-lab-2023', label: 'Neurophysiology Lab (2023)' },
        { id: 'physio-lab-1--pbl-blood-system', label: 'PBL Blood system' },
        { id: 'physio-lab-1--pbl-neuro-down-frenchie', label: 'PBL neuro Down Frenchie' },
      ] },
    { id: 'biochem-2', code: '3102215', name: 'ชีวเคมี II',
      name_en: 'Biochemistry II',
      color: '#8b6b3d', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['gunnaporn-suriyaphol', 'sariya-asawakarn', 'meena-sarikaphuti', 'sirakarnt-dhitavat', 'prapruddee-piyaviriyakul'],
      topics: [
        { id: 'biochem-2--biochem-ii', label: 'biochem II' },
        { id: 'biochem-2--avian-metabolism', label: 'Avian Metabolism', notExamined: true },
        { id: 'biochem-2--biochemistry-of-hormones', label: 'Biochemistry of Hormones' },
        { id: 'biochem-2--bovine-metabolism', label: 'Bovine Metabolism' },
        { id: 'biochem-2--cancer', label: 'cancer', notExamined: true },
        { id: 'biochem-2--comparative-animal-bc-companion-and-exotic', label: 'Comparative animal BC Companion and Exotic' },
        { id: 'biochem-2--comparative-aquatic-animals-biochemistry', label: 'Comparative Aquatic animals Biochemistry' },
        { id: 'biochem-2--drug-metabolism', label: 'Drug Metabolism' },
        { id: 'biochem-2--signal-transduction', label: 'Signal Transduction' },
        { id: 'biochem-2--vitamin-and-mineral', label: 'Vitamin and Mineral' },
        { id: 'biochem-2--biochem-ii-midterm', label: 'Biochem II midterm' },
        { id: 'biochem-2--carbohydrate-metabolism-i', label: 'Carbohydrate Metabolism I' },
        { id: 'biochem-2--urea-cycle', label: 'Urea Cycle' },
        { id: 'biochem-2--cho-metabolism-ii', label: 'CHO metabolism II' },
        { id: 'biochem-2--cho-metabolism', label: 'CHO metabolism' },
        { id: 'biochem-2--lipid-metabolism', label: 'Lipid Metabolism' },
        { id: 'biochem-2--met-of-purine-and-pyrimidine-nucleotide', label: 'Met of purine and pyrimidine nucleotide', notExamined: true },
        { id: 'biochem-2--metabolism-1', label: 'Metabolism 1' },
        { id: 'biochem-2--metabolism-2', label: 'Metabolism 2' },
        { id: 'biochem-2--metabolism-of-protein-and-amino-acid', label: 'Metabolism of protein and amino acid' },
      ] },
    { id: 'husbandry-2', code: '3103212', name: 'หลักสัตวบาล II',
      name_en: 'Principle of Animal Husbandry II',
      color: '#5c7d4a', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['chackrit-nuengjamnong', 'boonrit-thongsong', 'chatree-ketviraveach', 'talerngsak-angkuraseranee'],
      topics: [
        { id: 'husbandry-2--terms-you-should-know', label: 'Terms you should know' },
        { id: 'husbandry-2--มาตรฐานส-นค-าเกษตร-การปฏ-บ-ต-ทางการเกษตรท-ด-สำหร-บฟาร-มส-กร', label: 'มาตรฐานสินค้าเกษตร การปฏิบัติทางการเกษตรที่ดีสำหรับฟาร์มสุกร' },
        { id: 'husbandry-2--การปฏ-บ-ต-ทางการเกษตรท-ด-สำหร-บฟาร-มส-กร', label: 'การปฏิบัติทางการเกษตรที่ดีสำหรับฟาร์มสุกร' },
        { id: 'husbandry-2--มองต-างม-มก-บโรงเร-อน-evap-final', label: 'มองต่างมุมกับโรงเรือน EVAP final' },
        { id: 'husbandry-2--biosecurity', label: 'biosecurity' },
        { id: 'husbandry-2--breeder-and-piglet-management', label: 'breeder and piglet management' },
        { id: 'husbandry-2--vvpigpen', label: 'VVPIGPEN' },
        { id: 'husbandry-2--cost-weaned-pig', label: 'cost weaned pig' },
        { id: 'husbandry-2--การจ-ดการส-กรอน-บาลและส-กรข-น', label: 'การจัดการสุกรอนุบาลและสุกรขุน' },
        { id: 'husbandry-2--บ-ญฤทธ-1-สอน-ป-2-อาหารส-กรพ-นธ-princ-anim-husb-15-พ-ย-66', label: 'บุญฤทธิ์ #1 สอน ปี2 อาหารสุกรพันธุ์ Princ Anim Husb 15 พ.ย 66' },
        { id: 'husbandry-2--บ-ญฤทธ-2-สอน-ป-2-อาหารล-กส-กรถ-งข-น-princ-anim-husb-22-พ-ย-6', label: 'บุญฤทธิ์ #2 สอน ปี 2 อาหารลูกสุกรถึงขุน Princ Anim Husb 22 พ.ย. 66' },
        { id: 'husbandry-2--ประเภทและพ-นธ-ส-กร-ป-2-2022', label: 'ประเภทและพันธุ์สุกร ปี 2 2022' },
        { id: 'husbandry-2--การจ-ดการเล-ยงไก-เน-อ', label: 'การจัดการเลี้ยงไก่เนื้อ' },
        { id: 'husbandry-2--การจ-ดการเล-ยงไก-ไข', label: 'การจัดการเลี้ยงไก่ไข่' },
        { id: 'husbandry-2--การผล-ตส-ตว-ป-ก', label: 'การผลิตสัตว์ปีก' },
        { id: 'husbandry-2--การเล-ยงเป-ด', label: 'การเลี้ยงเป็ด' },
        { id: 'husbandry-2--อาหารส-ตว-ป-ก1', label: 'อาหารสัตว์ปีก1' },
        { id: 'husbandry-2--อาหารส-ตว-ป-ก2', label: 'อาหารสัตว์ปีก2' },
        { id: 'husbandry-2--เอกสารประกอบการเล-ยงไก', label: 'เอกสารประกอบการเลี้ยงไก่' },
        { id: 'husbandry-2--โรงฟ-กไข', label: 'โรงฟักไข่' },
        { id: 'husbandry-2--โรงเร-อนไก', label: 'โรงเรือนไก่' },
      ] },
    { id: 'vet-neuroanat', code: '3101209', name: 'ประสาทกายวิภาคสัตว์',
      name_en: 'Veterinary Neuroanatomy',
      color: '#c26d6d', semester: 2, has_questions: true, scaffold: false,
      vault_lecturers: [], topics: [
        { id: 'neuroanat--brain-surgery', label: 'Brain Surgery' },
        { id: 'neuroanat--neuro-exam-anatomy2024', label: 'Neuro exam anatomy2024' },
        { id: 'neuroanat--basal-nuclei-lab-2', label: 'Basal Nuclei Lab 2' },
        { id: 'neuroanat--lab-telencephalon-2024', label: 'lab telencephalon 2024' },
        { id: 'neuroanat--mesencephalon-lab', label: 'Mesencephalon lab' },
        { id: 'neuroanat--ค-ม-อปฏ-บ-ต-การว-ชา-neuroanatomy', label: 'คู่มือปฏิบัติการวิชา neuroanatomy' },
        { id: 'neuroanat--วาดร-ปสมอง-neuro', label: 'วาดรูปสมอง Neuro' },
        { id: 'neuroanat--gsa-gva-ssa-sva-sve', label: 'GSA, GVA, SSA,SVA, SVE' },
        { id: 'neuroanat--introduction-to-the-anatomy-and-function-of-the-nervous-syst', label: 'Introduction to the Anatomy and Function of the Nervous System' },
        { id: 'neuroanat--auditory-sva-sve', label: 'auditory SVA SVE' },
        { id: 'neuroanat--gsa-gva-combined', label: 'GSA GVA combined' },
        { id: 'neuroanat--visual-vestibular-systems', label: 'visual vestibular systems' },
        { id: 'neuroanat--introduction-neuro', label: 'Introduction Neuro' },
        { id: 'neuroanat--basal-nuclei-limbic-system-midbrain-hindbrain', label: 'Basal nuclei, Limbic system, Midbrain, Hindbrain' },
        { id: 'neuroanat--diencephalon', label: 'Diencephalon' },
        { id: 'neuroanat--spinal-cord', label: 'spinal cord' },
        { id: 'neuroanat--telencephalon', label: 'Telencephalon' },
        { id: 'neuroanat--เอกสารคำสอน-เย-อห-ม-ช-องว-าง-หลอดเล-อด-csf', label: 'เอกสารคำสอน เยื่อหุ้ม ช่องว่าง หลอดเลือด CSF' },
        { id: 'neuroanat--limbic-system-nonolfactory-rhinencephalon', label: 'Limbic System (Nonolfactory Rhinencephalon)' },
        { id: 'neuroanat--basal-nuclei', label: 'Basal nuclei' },
        { id: 'neuroanat--meninges-blood-supply-csf', label: 'Meninges, Blood Supply, CSF' },
        { id: 'neuroanat--metencephalon', label: 'Metencephalon' },
        { id: 'neuroanat--midbrain', label: 'Midbrain' },
        { id: 'neuroanat--myelencephalon', label: 'Myelencephalon' },
        { id: 'neuroanat--cross-section-of-brain', label: 'Cross-section of Brain' },
      ] },
    { id: 'vet-physio-2', code: '3102204', name: 'สรีรวิทยาสัตว์ II',
      name_en: 'Veterinary Physiology II',
      color: '#5d7d8b', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['sumpun-thammacharoen', 'kris-angkanaporn', 'sutthasinee-poonyachoti', 'sarinee-kalandakanond-thongsong'],
      topics: [
        { id: 'physio-2--kidney-อ-ส-มนวรรณ', label: 'Kidney อ.สุมนวรรณ' },
        { id: 'physio-2--kidney', label: 'Kidney' },
        { id: 'physio-2--ca-mg-p-excretion', label: 'Ca Mg P excretion' },
        { id: 'physio-2--hormone', label: 'Hormone' },
        { id: 'physio-2--lect-1-kidney-anatomy', label: 'Lect.1 Kidney anatomy' },
        { id: 'physio-2--lect-2-clearance-and-gfr', label: 'Lect.2 Clearance and GFR' },
        { id: 'physio-2--lect-3-urinary-concentration', label: 'Lect.3 Urinary concentration' },
        { id: 'physio-2--lect-4-na-excretion', label: 'Lect.4 Na excretion' },
        { id: 'physio-2--lect-5-renal-excretion-of-organic-substance', label: 'Lect.5 Renal Excretion of Organic substance' },
        { id: 'physio-2--lect-6-k-excretion', label: 'Lect.6 K excretion' },
        { id: 'physio-2--renal-function-assessment', label: 'Renal Function Assessment' },
        { id: 'physio-2--electrocardiography', label: 'Electrocardiography' },
        { id: 'physio-2--exercise-part1-2', label: 'Exercise part1 2' },
        { id: 'physio-2--exercise', label: 'Exercise' },
        { id: 'physio-2--integrative-function-of-cvs', label: 'Integrative function of CVS' },
        { id: 'physio-2--cardiovascular-system', label: 'Cardiovascular system' },
        { id: 'physio-2--respiratory-system', label: 'Respiratory system' },
        { id: 'physio-2--cardiovascular-system-ii', label: 'Cardiovascular System II' },
        { id: 'physio-2--circulation', label: 'Circulation' },
      ] },
    { id: 'vet-physio-3', code: '3102205', name: 'สรีรวิทยาสัตว์ III',
      name_en: 'Veterinary Physiology III',
      color: '#5d7d8b', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['saikaew-sutayatram', 'sumonwan-chamsuwan'], topics: [
        { id: 'physio-3--chapter-25-overview-of-gastrointestinal-function-and-regulat', label: 'Chapter 25 Overview of Gastrointestinal Function and Regulation' },
        { id: 'physio-3--chapter-26-digestion-and-absorption-of-nutrients', label: 'Chapter 26 Digestion and Absorption of Nutrients' },
        { id: 'physio-3--chapter-27-gastrointestinal-motility', label: 'Chapter 27 Gastrointestinal Motility' },
        { id: 'physio-3--clinical-correlation', label: 'Clinical Correlation' },
        { id: 'physio-3--gastrointestinal-physiology-final', label: 'Gastrointestinal Physiology (final)' },
        { id: 'physio-3--lactation-physiology-i', label: 'Lactation physiology I' },
        { id: 'physio-3--lactation-physiology-ii', label: 'Lactation Physiology II' },
        { id: 'physio-3--สร-รว-ทยาระบบทางเด-นอาหารและต-บ', label: 'สรีรวิทยาระบบทางเดินอาหารและตับ' },
        { id: 'physio-3--body-temperature', label: 'Body Temperature' },
        { id: 'physio-3--fetal-physiology', label: 'Fetal Physiology' },
        { id: 'physio-3--food-intake-body-weight-control', label: 'Food intake & body weight control' },
        { id: 'physio-3--male-reproductive-system', label: 'male reproductive system' },
        { id: 'physio-3--metabolism', label: 'Metabolism' },
        { id: 'physio-3--neonatal-physiology', label: 'Neonatal Physiology' },
        { id: 'physio-3--physiology-of-aging', label: 'Physiology of Aging' },
        { id: 'physio-3--reproductive-physiology-sex-hormones', label: 'Reproductive Physiology (Sex hormones)' },
        { id: 'physio-3--reproductive-physiology-sexual-maturation', label: 'Reproductive Physiology (Sexual maturation)' },
        { id: 'physio-3--undergrad-reproductive-2023-female-repro', label: 'UnderGrad Reproductive 2023 (Female Repro)' },
        { id: 'physio-3--undergrad-reproductive-2023-fer-par-preg', label: 'Undergrad Reproductive 2023 (Fer Par Preg)' },
        { id: 'physio-3--undergrad-reproductive-physiology-2023-intro', label: 'UnderGrad Reproductive Physiology 2023 (Intro)' },
      ] },
    { id: 'vet-physio-lab-2', code: '3102207', name: 'ปฏิบัติการสรีรวิทยา II',
      name_en: 'Veterinary Physiology Laboratory II',
      color: '#5d7d8b', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [
        { id: 'physio-lab-2--discuss-kidney', label: 'Discuss Kidney' },
        { id: 'physio-lab-2--exercise-physio-lab', label: 'Exercise physio lab' },
        { id: 'physio-lab-2--kidney-and-urinary-system', label: 'Kidney and urinary system' },
        { id: 'physio-lab-2--lab-gi-pig', label: 'LAB GI Pig' },
        { id: 'physio-lab-2--labgi-ruminant', label: 'LABGI Ruminant' },
        { id: 'physio-lab-2--pbl-kidney', label: 'PBL kidney' },
        { id: 'physio-lab-2--ปฏ-บ-ต-การท-6-สร-รว-ทยาการออกกำล-งกาย', label: 'ปฏิบัติการที่ 6 สรีรวิทยาการออกกำลังกาย' },
        { id: 'physio-lab-2--ปฏ-บ-ต-การระบบทางเด-นอาหาร', label: 'ปฏิบัติการระบบทางเดินอาหาร' },
        { id: 'physio-lab-2--ปฏ-บ-ต-การไตและระบบข-บถ-ายป-สสาวะ', label: 'ปฏิบัติการไตและระบบขับถ่ายปัสสาวะ' },
        { id: 'physio-lab-2--culac-2024-handling-euthanasia-mediumsizeanimal', label: 'CULAC 2024 Handling Euthanasia MediumSizeAnimal' },
        { id: 'physio-lab-2--lab-ecg', label: 'Lab ECG' },
        { id: 'physio-lab-2--lab-physio-intro', label: 'lab physio intro' },
        { id: 'physio-lab-2--lab-report-cardiac-action-potential', label: 'Lab Report Cardiac action potential' },
        { id: 'physio-lab-2--male-reproductive-system-lab', label: 'Male reproductive System Lab' },
        { id: 'physio-lab-2--metabolism-lab-direction', label: 'metabolism lab direction' },
        { id: 'physio-lab-2--pbl-ระบบทางเด-นหายใจ', label: 'PBL ระบบทางเดินหายใจ' },
        { id: 'physio-lab-2--respiratory-system-lab-2565', label: 'Respiratory system Lab 2565' },
        { id: 'physio-lab-2--ค-ม-อปฎ-บ-ต-การระบบส-บพ-นธ-เพศผ-monarch-aj-sutthasinee', label: 'คู่มือปฎิบัติการระบบสืบพันธุ์เพศผู้ Monarch (Aj Sutthasinee)' },
        { id: 'physio-lab-2--ค-ม-อระบบห-วใจและไหลเว-ยนโลห-ต-lab-simulation-cvs', label: 'คู่มือระบบหัวใจและไหลเวียนโลหิต lab simulation CVS' },
      ] },
    { id: 'animal-breeding', code: '3103215', name: 'การปรับปรุงพันธุ์สัตว์',
      name_en: 'Animal Breeding',
      color: '#4a7d6b', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['chatree-ketviraveach', 'talerngsak-angkuraseranee', 'praopilas-phakdeedindan', 'nantapong-kamprasert'],
      topics: [
        { id: 'animal-breeding--animal-breeding-in-practice', label: 'Animal breeding in practice' },
        { id: 'animal-breeding--genetic-parameters-and-applications-final', label: 'Genetic Parameters And Applications (final)' },
        { id: 'animal-breeding--response-to-selection-exercise', label: 'response to selection exercise' },
        { id: 'animal-breeding--mating-system', label: 'Mating system' },
        { id: 'animal-breeding--molecular-genetics', label: 'Molecular Genetics' },
        { id: 'animal-breeding--reproductive-biotechnology-in-animal-breeding', label: 'Reproductive Biotechnology in animal breeding' },
        { id: 'animal-breeding--response-to-selection', label: 'Response to selection' },
        { id: 'animal-breeding--selection-methods', label: 'Selection Methods' },
        { id: 'animal-breeding--ani-breed-final', label: 'Ani Breed final' },
        { id: 'animal-breeding--breeding-final', label: 'Breeding final' },
        { id: 'animal-breeding--finalanibreedyedmae-1', label: 'FinalAnibreedyedmae-1' },
        { id: 'animal-breeding--general-genetics-i', label: 'General Genetics I' },
        { id: 'animal-breeding--general-genetics-ii-2', label: 'General Genetics II 2' },
        { id: 'animal-breeding--general-genetics-iii', label: 'General Genetics III' },
        { id: 'animal-breeding--population-genetics', label: 'Population Genetics' },
        { id: 'animal-breeding--principle-of-animal-breeding', label: 'principle of animal breeding' },
        { id: 'animal-breeding--qualitative-quantitative-characters', label: 'Qualitative Quantitative Characters' },
        { id: 'animal-breeding--statistics-in-animal-breeding', label: 'Statistics in Animal Breeding' },
        { id: 'animal-breeding--animal-breeding', label: 'Animal breeding' },
      ] },
    { id: 'vet-parasit-1', code: '3105201', name: 'ปรสิตวิทยาทางสัตวแพทย์ I',
      name_en: 'Veterinary Parasitology I',
      color: '#8b6b3d', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['sonthaya-tiawsirisup', 'morakot-kaewthamasorn', 'piyanan-taweethavonsawat', 'woraporn-sukhumavasi'],
      topics: [
        { id: 'parasit-1--dichotomous-key', label: 'Dichotomous Key' },
        { id: 'parasit-1--mosquito-dichotomous-key', label: 'Mosquito Dichotomous Key' },
        { id: 'parasit-1--lab-1-introduction', label: 'Lab 1 Introduction' },
        { id: 'parasit-1--lab-2-mosquito', label: 'Lab 2 Mosquito' },
        { id: 'parasit-1--lab-blackfly-gnat-sandfly-tabanid-fly', label: 'Lab Blackfly, gnat, sandfly, tabanid fly' },
        { id: 'parasit-1--vet-parasitology-i-lab-1-5-ectoparasites', label: 'Vet Parasitology I Lab 1-5 (Ectoparasites)' },
        { id: 'parasit-1--vet-parasitology-i-lab-12-15-helminth', label: 'Vet Parasitology I Lab 12-15 (Helminth)' },
        { id: 'parasit-1--vet-parasitology-i-lab-6-11-protozoa', label: 'Vet Parasitology I Lab 6-11 (Protozoa)' },
        { id: 'parasit-1--lab-การใช-กล-องและว-ดขนาด', label: 'Lab การใช้กล้องและวัดขนาด' },
        { id: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma', label: 'Lect 10.1 Rickettsia and hemotrophic Mycoplasma' },
        { id: 'parasit-1--lect-10-2-introduction-to-helminth', label: 'Lect 10.2 Introduction to helminth' },
        { id: 'parasit-1--lect-11-1-บทนำพยาธ-ใบไม', label: 'Lect 11.1 บทนำพยาธิใบไม้' },
        { id: 'parasit-1--lect-11-2-บทนำพยาธ-ต-ด', label: 'Lect 11.2 บทนำพยาธิตืด' },
        { id: 'parasit-1--lect-12-1-พยาธ-ต-วกลม', label: 'Lect 12.1 พยาธิตัวกลม' },
        { id: 'parasit-1--lect-12-2-diagnostic-techniques', label: 'Lect 12.2 Diagnostic techniques' },
        { id: 'parasit-1--lect-8-amoeba-histomonas-balantidium-final', label: 'Lect 8 Amoeba Histomonas Balantidium (final)' },
        { id: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa', label: 'Lect 9.1 Enteric and tissue apicomplexa' },
        { id: 'parasit-1--lect-9-2-blood-apicomplexa', label: 'Lect 9.2 Blood apicomplexa' },
        { id: 'parasit-1--parasite-lec-lab-mid', label: 'Parasite Lec+Lab Mid' },
        { id: 'parasit-1--lect-1-introduction', label: 'Lect 1 Introduction' },
        { id: 'parasit-1--lect-2-diptera-mosquito', label: 'Lect 2 Diptera Mosquito' },
        { id: 'parasit-1--lect-3-black-fly-gnat-sand-fly-tabanid-fly', label: 'Lect 3 Black fly,gnat,sand fly,tabanid fly' },
        { id: 'parasit-1--lect-4-muscid-calliphorid-fly-myiasis', label: 'Lect 4 Muscid calliphorid fly myiasis' },
        { id: 'parasit-1--lect-5-bot-louse-hemip-beetle', label: 'Lect 5 Bot, Louse, Hemip, Beetle' },
        { id: 'parasit-1--lect-6-general-overview-of-protozoa', label: 'Lect 6 General overview of protozoa' },
        { id: 'parasit-1--lect-7-part-1-mucosoflagellates', label: 'Lect 7 Part 1 Mucosoflagellates' },
        { id: 'parasit-1--lect-7-part-2-hemoflagellates', label: 'Lect 7 Part 2 Hemoflagellates' },
      ] },
    { id: 'vet-microbio-1', code: '3110201', name: 'จุลชีววิทยาทางสัตวแพทย์ I',
      name_en: 'Veterinary Microbiology I',
      color: '#7d5a8b', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['pattrarat-chanchaithong', 'nuvee-prapasarakul', 'aunyaratana-tonteerawong'],
      topics: [
        { id: 'microbio-1--antimicrobial-susceptibility-testing-exercise-vi', label: 'Antimicrobial susceptibility testing Exercise VI' },
        { id: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide', label: 'Exercise 2 Sample collection bacterial isolation primary identification' },
        { id: 'microbio-1--introduction-to-vet-micro-lab-2023', label: 'Introduction to Vet Micro Lab 2023' },
        { id: 'microbio-1--lab-exercise-1', label: 'Lab Exercise 1' },
        { id: 'microbio-1--lab-exercise-2', label: 'Lab Exercise 2' },
        { id: 'microbio-1--lab-exercise-3', label: 'Lab Exercise 3' },
        { id: 'microbio-1--lab-exercise-4', label: 'Lab exercise 4' },
        { id: 'microbio-1--lab-exercise-6', label: 'Lab exercise 6' },
        { id: 'microbio-1--bacteria', label: 'Bacteria' },
        { id: 'microbio-1--antimicrobial-resistance', label: 'Antimicrobial resistance' },
        { id: 'microbio-1--bacterial-genetics', label: 'Bacterial genetics' },
        { id: 'microbio-1--bacterial-metabolism', label: 'Bacterial Metabolism' },
        { id: 'microbio-1--bacterial-physiology-and-taxonomy', label: 'Bacterial Physiology and taxonomy' },
        { id: 'microbio-1--beneficial-microbe', label: 'Beneficial microbe' },
        { id: 'microbio-1--biosafety', label: 'Biosafety' },
        { id: 'microbio-1--fundamental-of-host-microbe-interaction', label: 'Fundamental of Host Microbe interaction' },
        { id: 'microbio-1--introduction-to-vet-microbiology-2023', label: 'Introduction to Vet Microbiology 2023' },
        { id: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical', label: 'Principle of bacterial diagnosis in clinical' },
        { id: 'microbio-1--special-technique-for-isolation-and-identification-of-bacter', label: 'Special Technique for isolation and Identification of bacteria' },
        { id: 'microbio-1--เทคน-ค-maldi-tof-ms-ในการพ-ส-จน-เช-อแบคท-เร-ย', label: 'เทคนิค MALDI TOF MS ในการพิสูจน์เชื้อแบคทีเรีย' },
        { id: 'microbio-1--fungal-culture-and-identification-lab', label: 'Fungal Culture and Identification LAB' },
        { id: 'microbio-1--fungal-culture-and-manipulation', label: 'Fungal culture and manipulation' },
        { id: 'microbio-1--lab-exercise-10', label: 'Lab Exercise 10' },
        { id: 'microbio-1--lab-exercise-8', label: 'Lab Exercise 8' },
        { id: 'microbio-1--lab-exercise-9', label: 'Lab Exercise 9' },
        { id: 'microbio-1--veterinary-mycology-practical-assignment', label: 'Veterinary Mycology Practical Assignment' },
        { id: 'microbio-1--ย-อม-acid-fast-staining', label: 'ย้อม acid fast staining' },
        { id: 'microbio-1--fungi', label: 'Fungi' },
        { id: 'microbio-1--aquatic-fungi', label: 'Aquatic fungi' },
        { id: 'microbio-1--fungal-disease-and-classification-lect1', label: 'Fungal Disease and classification Lect1' },
        { id: 'microbio-1--higher-bacteria', label: 'Higher Bacteria' },
        { id: 'microbio-1--introduction-to-mycotoxin', label: 'Introduction to Mycotoxin' },
        { id: 'microbio-1--lab-pcr-other-molecular-techniques', label: 'Lab PCR other molecular techniques' },
        { id: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout', label: 'Lab Virus isolation propagation embryonated egg Handout' },
        { id: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg', label: 'Lab Virus isolation propagation embryonated egg' },
        { id: 'microbio-1--viral-ag-detection', label: 'Viral Ag detection' },
        { id: 'microbio-1--virus-isolation-in-cell-culture', label: 'Virus isolation in cell culture' },
        { id: 'microbio-1--virus-titration', label: 'Virus titration' },
        { id: 'microbio-1--collection-shipping-handling-clinical-specimens', label: 'Collection, shipping & handling clinical specimens' },
        { id: 'microbio-1--viral-antigen-detection', label: 'Viral antigen detection' },
        { id: 'microbio-1--virus-isolation-propagation-embryonated-egg', label: 'Virus isolation propagation embryonated egg' },
        { id: 'microbio-1--epidemiology-of-viral-infection', label: 'epidemiology of viral infection' },
        { id: 'microbio-1--immune-responses-to-viral-infections', label: 'Immune Responses to viral infections' },
        { id: 'microbio-1--vaccination-against-viral-diseases', label: 'Vaccination against viral diseases' },
        { id: 'microbio-1--viral-diagnosis', label: 'Viral diagnosis' },
        { id: 'microbio-1--viral-pathogenesis', label: 'Viral pathogenesis' },
        { id: 'microbio-1--virus-replication-genetic', label: 'Virus replication&genetic' },
        { id: 'microbio-1--virus-structure-classification', label: 'Virus Structure Classification' },
      ] },
  ],

  // ─── Year 3, Paraclinic (Disease & Diagnostics) ─────────────────
  // From MCV academic 2024/1 + 2024/2.
  3: [
    { id: 'lab-animal', code: '3103305', name: 'สัตว์ทดลอง',
      name_en: 'Laboratory Animal Science',
      color: '#a78b3d', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [] },
    { id: 'field-husbandry', code: '3103303', name: 'ปฏิบัติงานสัตวบาลภาคสนาม',
      name_en: 'Field Practice in Animal Husbandry',
      color: '#5c7d4a', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['chackrit-nuengjamnong', 'ajjima-chansaenroj', 'chaidate-inchaisri'],
      topics: [] },
    { id: 'vet-path-1', code: '3105301', name: 'พยาธิวิทยาทางสัตวแพทย์ I',
      name_en: 'Veterinary Pathology I',
      color: '#c26d6d', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['somporn-techangamsuwan', 'nopadon-pirarat', 'anudep-rungsipipat', 'roongroje-thanawongnuwech', 'wijit-banlunara', 'theerayuth-kaewamatawong'],
      topics: [] },
    { id: 'vet-parasit-2', code: '3105305', name: 'ปรสิตวิทยาทางสัตวแพทย์ II',
      name_en: 'Veterinary Parasitology II',
      color: '#8b6b3d', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['sonthaya-tiawsirisup', 'morakot-kaewthamasorn', 'piyanan-taweethavonsawat', 'woraporn-sukhumavasi'],
      topics: [] },
    { id: 'biostat', code: '3107302', name: 'ชีวสถิติ',
      name_en: 'Biostatistics',
      color: '#3d6b82', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [] },
    { id: 'vet-pharm-1', code: '3104306', name: 'เภสัชวิทยาทางสัตวแพทย์ I',
      name_en: 'Veterinary Pharmacology I',
      color: '#6b5d8e', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['nipattra-suwanpairintr', 'piyarat-chansiripornchai', 'chenpop-sawangmake', 'kananuch-vasunthararaksa'],
      topics: [] },
    { id: 'vet-microbio-2', code: '3110306', name: 'จุลชีววิทยาทางสัตวแพทย์ II',
      name_en: 'Veterinary Microbiology II',
      color: '#7d5a8b', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['sanipa-suradhat', 'dachrit-nilubol', 'teerawut-nedumpun', 'navapon-techakriengkrai'],
      topics: [] },
    { id: 'vet-immuno', code: '3110307', name: 'วิทยาภูมิคุ้มกันทางสัตวแพทย์',
      name_en: 'Veterinary Immunology',
      color: '#7d5a8b', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['sanipa-suradhat', 'teerawut-nedumpun'], topics: [] },
    { id: 'animal-nutrition', code: '3103304', name: 'โภชนศาสตร์สัตว์',
      name_en: 'Animal Nutrition',
      color: '#a78b3d', semester: 1, has_questions: false, scaffold: true,
      vault_lecturers: ['kris-angkanaporn', 'hatairat-plaimast', 'anongnart-assavacheep', 'boonrit-thongsong', 'saranporn-poothong'],
      topics: [] },
    { id: 'vet-clin-chem', code: '3102315', name: 'วิเคราะห์ทางคลินิก',
      name_en: 'Veterinary Clinical Chemistry',
      color: '#a73d4a', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['yaowalak-panyasing', 'namphung-suemanotham', 'araya-radtanakatikanon'],
      topics: [] },
    { id: 'principles-vet-med', code: '3107303', name: 'หลักอายุรศาสตร์สัตวแพทย์',
      name_en: 'Principles of Veterinary Medicine',
      color: '#3d6b82', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['rosama-pusoonthornthum', 'sitilak-surachetpong', 'nattawan-tangmahakul'],
      topics: [] },
    { id: 'vet-pharm-2', code: '3104307', name: 'เภสัชวิทยาทางสัตวแพทย์ II',
      name_en: 'Veterinary Pharmacology II',
      color: '#6b5d8e', semester: 2, has_questions: true, scaffold: false,
      vault_lecturers: ['nipattra-suwanpairintr', 'piyarat-chansiripornchai'],
      // ชุดฝึกจับคู่ยา — moved 2026-08-29 from the retired "vet-pharm5 (Y5)"
      // showcase subject; this course's real decks (ANS Drugs I-II,
      // Antiparasitic, Diuretic, GI Drugs) carry exactly this material.
      topics: [
        { id: 'antibiotics', label: 'ยาปฏิชีวนะ — จับคู่ยา ↔ กลไก' },
        { id: 'nsaids', label: 'NSAIDs & Analgesics' },
        { id: 'antiparasitic', label: 'ยาถ่ายพยาธิ / ยาต้านโปรโตซัว' },
        { id: 'autonomic', label: 'ยาระบบประสาทอัตโนมัติ (ANS Drugs)' },
        { id: 'cardio-renal', label: 'ยา cardio-renal / diuretics' },
      ] },
    { id: 'vet-tox', code: '3104308', name: 'พิษวิทยาทางสัตวแพทย์',
      name_en: 'Veterinary Toxicology',
      color: '#a73d4a', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['kananuch-vasunthararaksa'], topics: [] },
    { id: 'vet-path-2', code: '3105302', name: 'พยาธิวิทยาทางสัตวแพทย์ II',
      name_en: 'Veterinary Pathology II',
      color: '#c26d6d', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['somporn-techangamsuwan', 'nopadon-pirarat', 'komkrich-tiankam', 'sawang-kesdangsakonwut'],
      topics: [] },
    { id: 'vet-clin-immuno', code: '3110308', name: 'วิทยาภูมิคุ้มกันคลินิก',
      name_en: 'Veterinary Clinical Immunology',
      color: '#7d5a8b', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['sanipa-suradhat'], topics: [] },
    { id: 'vet-hema-cytology', code: '3105303', name: 'โลหิตวิทยา + เซลล์วิทยา',
      name_en: 'Veterinary Hematology and Cytology',
      color: '#a73d4a', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['yaowalak-panyasing', 'namphung-suemanotham'], topics: [] },
    { id: 'vet-anesth', code: '3106302', name: 'วิสัญญีวิทยาทางสัตวแพทย์',
      name_en: 'Veterinary Anesthesiology',
      color: '#6b5d8e', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['sumit-durongphongtorn', 'pattaramonchat-bunnak'], topics: [] },
    { id: 'principles-vph', code: '3109301', name: 'หลักสัตวแพทยสาธารณสุข',
      name_en: 'Principles of Veterinary Public Health',
      color: '#3d6b82', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['alongkorn-amonsin', 'rungtip-chuanchuen', 'suphachai-nuanualsuwan', 'taradon-luangtongkum', 'saharuetai-jeamsripong', 'vachira-hunprasit'],
      topics: [] },
    { id: 'principles-surgery', code: '3106301', name: 'หลักศัลยศาสตร์ทางสัตวแพทย์',
      name_en: 'Principles of Veterinary Surgery',
      color: '#c26d6d', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['kumpanart-soontornvipart', 'chalika-wangdee', 'ekkapol-akkraputtiporn'],
      topics: [] },
    { id: 'principles-therio', code: '3108301', name: 'หลักวิทยาการสืบพันธุ์',
      name_en: 'Principles of Theriogenology',
      color: '#b88940', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: ['kaywalee-chatdarong', 'theerawat-tharasanit', 'suppawiwat-ponglowhapan', 'sroisuda-chotimanukul'],
      topics: [] },
  ],

  // ─── Year 5, Clinical Rotation & Specialty ──────────────────────
  // Subject list + course codes resolved 2026-05-12 from senior students'
  // (Vet 80-85) cache: 6.8 GB, 517 PDFs in `Year5/extracted/`.
  // See vault: `projects/vetmock/y5-content-cache-inventory.md` for full
  // inventory + past-paper map + buildout plan.
  //
  // Past papers in cache span Vet 79 (#COVID) → Vet 85. Treated as Q
  // sources เหมือนปกติ แต่ tag ปี source ใน lecturerNote ที่หัวข้อ
  // ที่เกี่ยวข้อง so future-Claude knows curriculum drift risk เวลาเขียน Q.
  5: [
    // Y5 sem 1 (11 subjects) — codes verified from slide cover pages
    { id: 'epidemiology', code: '3107508', name: 'ระบาดวิทยา',
      name_en: 'Veterinary Epidemiology',
      color: '#3d6b82', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['saharuetai-jeamsripong', 'vachira-hunprasit', 'alongkorn-amonsin'],
      topics: [
        { id: 'epidem-intro', examScope: 'final', label: 'Intro to Vet Epidemiology', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'epidem-basic-concepts', examScope: 'final', label: 'Basic concepts of epidemiology', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'epidem-disease-transmission', examScope: 'final', label: 'Concept of disease transmission', lecturer: 'ฐนิชา ชาญชัยเดชาชัย (TC)', lecturer_year: 2026 },
        { id: 'epidem-causation', examScope: 'final', label: 'Concept of Causal Association', lecturer: 'ฐนิชา ชาญชัยเดชาชัย (TC)', lecturer_year: 2026 },
        { id: 'epidem-disease-frequency', examScope: 'final', label: 'Measurement of Disease Frequency', lecturer: 'Vachira Hunprasit', lecturer_year: 2026 },
        { id: 'epidem-dx-screening', examScope: 'final', label: 'Diagnostic & screening test', lecturer: 'Vachira Hunprasit', lecturer_year: 2026 },
        { id: 'epidem-test-agreement', examScope: 'final', label: 'Agreement of Test', lecturer: 'Vachira Hunprasit', lecturer_year: 2026 },
        { id: 'epidem-observational-study', examScope: 'final', label: 'Study designs', lecturer: 'Chaidate Inchaisri', lecturer_year: 2026 },
        { id: 'epidem-sample-size', examScope: 'final', label: 'Sample size determination', lecturer: 'ฐนิชา ชาญชัยเดชาชัย (TC)', lecturer_year: 2026 },
        { id: 'epidem-surveillance', examScope: 'final', label: 'Animal disease surveillance & monitoring', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'epidem-outbreak-investigation', examScope: 'final', label: 'Outbreak investigation', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'epidem-control-prevention', examScope: 'final', label: 'Principle of Disease prevention, control and eradication', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'epidem-govt-policy', examScope: 'final', label: 'Government Policy and Practice on Disease prevention, control and eradication', lecturer: 'นพวรรณ บัวมีธูป (NB)', lecturer_year: 2026 },
        { id: 'epidem-applied-stats', examScope: 'final', label: 'Applied statistic for Epidemiology', lecturer: 'ฐนิชา ชาญชัยเดชาชัย (TC)', lecturer_year: 2026 },
        { id: 'epidem-data-analysis', examScope: 'final', label: 'Epidemiology data analysis', lecturer: 'ฐนิชา ชาญชัยเดชาชัย (TC)', lecturer_year: 2026 },
        { id: 'epidem-software', examScope: 'final', label: 'Intro to Module and Software', lecturer: 'Chaidate Inchaisri', lecturer_year: 2026 },
        { id: 'epidem-current-research', examScope: 'final', label: 'Epidemiology Application in Current Research', lecturer: 'Chaidate Inchaisri', lecturer_year: 2026 },
        { id: 'epidem-eid-pandemic', examScope: 'continuous', label: 'Emerging Infectious Diseases & Pandemic Preparedness', lecturer: 'ฐนิชา ชาญชัยเดชาชัย (TC)', lecturer_year: 2026 },
        { id: 'epidem-economics', examScope: 'continuous', label: 'Economics and Decision Tools for Vet Epidemiology', lecturer: 'ฐนิชา ชาญชัยเดชาชัย (TC)', lecturer_year: 2026 },
        { id: 'epidem-ppp', examScope: 'continuous', label: 'Public-Private Partnership (PPP)', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'epidem-asf', examScope: 'continuous', label: 'ASF', lecturer: 'DLD guest', lecturer_year: 2026 },
        { id: 'epidem-fmd-strategy', examScope: 'continuous', label: 'FMD strategy', lecturer: 'DLD guest', lecturer_year: 2026 },
        { id: 'epidem-lumpy-skin', examScope: 'continuous', label: 'Lumpy Skin Disease action plan', lecturer: 'DLD guest', lecturer_year: 2026 },
        { id: 'epidem-big-data', examScope: 'continuous', label: 'Big Data', lecturer: 'TBD', lecturer_year: 2026 },
      ] },

    { id: 'aquatic-clinic', code: '3107520', name: 'คลินิกสัตว์น้ำ',
      name_en: 'Aquatic Animal Medicine',
      color: '#3d6b82', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['aranya-ponpornpisit', 'patharapol-piamsomboon', 'charnnarong-rodkhum', 'thanida-haetrakul', 'nopadon-pirarat'],
      topics: [
        { id: 'aqua-intro-thailand', examScope: 'midterm', label: 'Aquaculture in Thailand', lecturer: 'Aranya Ponpornpisit', lecturer_year: 2026 },
        { id: 'aqua-fish-biology', examScope: 'midterm', label: 'Fish biology', lecturer: 'Aranya Ponpornpisit', lecturer_year: 2026 },
        { id: 'aqua-water-quality', examScope: 'midterm', label: 'Water quality in aquaculture pond', lecturer: 'Patharapol Piamsomboon', lecturer_year: 2026 },
        { id: 'aqua-life-support', examScope: 'midterm', label: 'Life Support System (LSS) & fish health', lecturer: 'Thanida Haetrakul', lecturer_year: 2026 },
        { id: 'aqua-ornamental', examScope: 'midterm', label: 'Ornamental fish medicine', lecturer: 'Aranya Ponpornpisit', lecturer_year: 2026 },
        { id: 'aqua-conservation', examScope: 'final', label: 'Conservation aquatic animals', lecturer: 'Thanida Haetrakul', lecturer_year: 2026 },
        { id: 'aqua-amphibian', examScope: 'midterm', label: 'Amphibian medicine', lecturer: 'Thanida Haetrakul', lecturer_year: 2026 },
        { id: 'aqua-frog-diseases', examScope: 'midterm', label: 'Diseases in cultured frog', lecturer: 'Patharapol Piamsomboon', lecturer_year: 2026 },
        { id: 'aqua-turtle', examScope: 'midterm', label: 'Turtle / tortoise aquatic medicine', lecturer: 'Thanida Haetrakul', lecturer_year: 2026 },
        { id: 'aqua-shrimp-immunology', examScope: 'midterm', label: 'Shrimp biology & fish/shrimp immunology', lecturer: 'Patharapol Piamsomboon', lecturer_year: 2026 },
        { id: 'aqua-fish-diseases', examScope: 'final', label: 'Disease in fish culture', lecturer: 'Patharapol Piamsomboon', lecturer_year: 2026 },
        { id: 'aqua-shrimp-diseases', examScope: 'final', label: 'Shrimp diseases + biosecurity', lecturer: 'Patharapol Piamsomboon', lecturer_year: 2026 },
        { id: 'aqua-aquarium-vet', examScope: 'final', label: 'Aquarium veterinarian', lecturer: 'Nantarika Chansue', lecturer_year: 2026 },
        { id: 'aqua-toxicology', examScope: 'final', label: 'Aquatic toxicology & aquatic animal impact', lecturer: 'Worrayanee Thammatorn', lecturer_year: 2026 },
        { id: 'aqua-disease-control', examScope: 'final', label: 'Aquatic disease control + พรบ.โรคระบาด 2558', lecturer: 'Aranya Ponpornpisit + Thanida Haetrakul + Patharapol Piamsomboon', lecturer_year: 2026 },
      ] },

    { id: 'avian-medicine', code: '3107510', name: 'อายุรศาสตร์สัตว์ปีก',
      name_en: 'Avian Medicine',
      color: '#d97744', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['jiroj-sasipreeyajan', 'somsak-pakpinyo', 'nataya-charoenvisal', 'niwat-chansiripornchai', 'kriengwich-limpavithayakul'],
      topics: [
        { id: 'avian-nd', examScope: 'midterm', label: 'Newcastle Disease', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-ib', examScope: 'midterm', label: 'Infectious Bronchitis', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-lt', examScope: 'midterm', label: 'Infectious Laryngotracheitis (ILT)', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-mpv', examScope: 'midterm', label: 'Avian Metapneumovirus', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-pox', examScope: 'midterm', label: 'Avian Pox', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-myco', examScope: 'midterm', label: 'Mycoplasmosis', lecturer: 'Somsak Pakpinyo', lecturer_year: 2026 },
        { id: 'avian-coryza', examScope: 'midterm', label: 'Infectious Coryza', lecturer: 'Somsak Pakpinyo', lecturer_year: 2026 },
        { id: 'avian-fowl-cholera', examScope: 'midterm', label: 'Fowl Cholera', lecturer: 'Somsak Pakpinyo', lecturer_year: 2026 },
        { id: 'avian-coli', examScope: 'midterm', label: 'Colibacillosis (E. coli)', lecturer: 'Somsak Pakpinyo', lecturer_year: 2026 },
        { id: 'avian-intro', examScope: 'midterm', /* ตารางเรียน 2569: intro 25 ส.ค. ก่อนกลางภาค, ปลายภาคครอบคลุม 6 ต.ค.-17 พ.ย. */ label: 'Intro to Avian Medicine', lecturer: 'Jiroj Sasipreeyajan', lecturer_year: 2026 },
        { id: 'avian-ai', examScope: 'midterm', label: 'Avian Influenza (ไข้หวัดนก)', lecturer: 'Jiroj Sasipreeyajan', lecturer_year: 2026 },
        { id: 'avian-egg-breakout', examScope: 'midterm', label: 'Egg breakout analysis', lecturer: 'Jiroj Sasipreeyajan', lecturer_year: 2026 },
        { id: 'avian-ibd', examScope: 'midterm', label: 'Infectious Bursal Disease (Gumboro)', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-marek', examScope: 'midterm', label: 'Neoplastic Diseases (Marek / Leukosis)', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-cia', examScope: 'midterm', label: 'Chicken Infectious Anemia', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-reo', examScope: 'midterm', label: 'Reovirus Infections', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-rss', examScope: 'midterm', label: 'Runting and Stunting Syndrome', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-cocci', examScope: 'midterm', label: 'Coccidiosis', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-ne', examScope: 'midterm', label: 'Necrotic Enteritis', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-leuko', examScope: 'midterm', label: 'Leukocytozoonosis', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-malaria', examScope: 'midterm', label: 'Avian Malaria', lecturer: 'Nataya Charoenvisal', lecturer_year: 2026 },
        { id: 'avian-salmonella', examScope: 'midterm', label: 'Avian Salmonellosis', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-adeno', examScope: 'midterm', label: 'Adenovirus Infections', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-ae', examScope: 'midterm', label: 'Avian Encephalomyelitis', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-ahra-set', examScope: 'midterm', label: 'Omphalitis / Ascites / Staphylococcosis', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-duck-plague', examScope: 'final', label: 'Duck Virus Enteritis (Duck Plague)', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-dvh', examScope: 'final', label: 'Duck Virus Hepatitis', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-nds', examScope: 'final', label: 'New Duck Syndrome', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-goose-parvo', examScope: 'final', label: 'Goose Parvovirus Infection', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-duck-flavi', examScope: 'final', label: 'Duck Flavivirus Infection', lecturer: 'Kriengwich Limpavithayakul', lecturer_year: 2026 },
        { id: 'avian-mycosis', examScope: 'final', label: 'Mycotic Infections + Mycotoxicosis', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'avian-ort', examScope: 'final', label: 'Ornithobacteriosis (ORT)', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'avian-campy', examScope: 'final', label: 'Campylobacteriosis', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'avian-listeria', examScope: 'final', label: 'Listeriosis', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'avian-histomoniasis', examScope: 'final', label: 'Histomoniasis', lecturer: 'Niwat Chansiripornchai', lecturer_year: 2026 },
        { id: 'avian-vaccine-prog', examScope: 'final', label: 'Vaccines, vaccination and vaccination programs', lecturer: 'Jiroj Sasipreeyajan', lecturer_year: 2026 },
        { id: 'avian-serology', examScope: 'final', label: 'Serology Interpretation', lecturer: 'Jiroj Sasipreeyajan', lecturer_year: 2026 },
      ] },

    { id: 'poa-clinical', code: '3107522', name: 'POA, การแก้ปัญหาคลินิกสัตว์เล็ก',
      name_en: 'POA — Clinical Problem Solving (Companion Animals)',
      color: '#5d8b8b', semester: 1, has_questions: true, scaffold: false,
      // No written paper in the 2569-1 timetable: the course is graded by
      // continuous assessment, so its questions belong to neither the midterm
      // nor the final pile and must never pad one. See lib/exam-scope.js.
      examScope: 'continuous',
      vault_lecturers: ['chutirat-torsahakul', 'punyamanee-yamkate', 'krissda-boonaramrueng'],
      topics: [
        { id: 'poa-intro', examScope: 'continuous', label: 'Intro to Clinical Problem Solving (small animal)', lecturer: 'Vachira Hunprasit', lecturer_year: 2026 },
        { id: 'poa-diarrhea', examScope: 'continuous', label: 'POA Diarrhea', lecturer: 'Chutirat Torsahakul', lecturer_year: 2026 },
        { id: 'poa-vomiting', examScope: 'continuous', label: 'POA Vomiting & regurgitation', lecturer: 'Punyamanee Yamkate', lecturer_year: 2026 },
        { id: 'poa-edema', examScope: 'continuous', label: 'POA Edema', lecturer: 'Sirilak Surachetpong', lecturer_year: 2026 },
        { id: 'poa-respiratory', examScope: 'continuous', label: 'POA Sneezing/nasal discharge + cough/dyspnea', lecturer: 'Nattawan Tangmahakul', lecturer_year: 2026 },
        { id: 'poa-jaundice', examScope: 'continuous', label: 'POA Jaundice', lecturer: 'Krissda Boonaramrueng', lecturer_year: 2026 },
        { id: 'poa-collapse', examScope: 'continuous', label: 'POA Collapse', lecturer: 'Krissda Boonaramrueng', lecturer_year: 2026 },
        { id: 'poa-red-urine', examScope: 'continuous', label: 'POA Red urine & bleeding disorder', lecturer: 'Vachira Hunprasit', lecturer_year: 2026 },
        { id: 'poa-pale-mm', examScope: 'continuous', label: 'POA Pale mucous membrane', lecturer: 'Vachira Hunprasit', lecturer_year: 2026 },
        { id: 'poa-exotic', examScope: 'continuous', label: 'POA Exotic animal (2 parts)', lecturer: 'Thawat Lekdumrongsak', lecturer_year: 2026 },
        { id: 'poa-derm', examScope: 'continuous', label: 'POA Alopecia & pruritus', lecturer: 'Chaiyot Tanrattana', lecturer_year: 2026 },
        { id: 'poa-pupd', examScope: 'continuous', label: 'POA PU/PD', lecturer: 'Chaiyot Tanrattana', lecturer_year: 2026 },
        { id: 'poa-anorexia', examScope: 'continuous', label: 'POA Anorexia & weight loss', lecturer: 'Punyamanee Yamkate', lecturer_year: 2026 },
      ] },

    { id: 'milk-meat-hygiene', code: '3109503', name: 'สุขศาสตร์น้ำนม + เนื้อ',
      name_en: 'Milk Hygiene & Meat Inspection',
      color: '#a73d4a', semester: 1, has_questions: true, scaffold: false, has_notes: true,
      vault_lecturers: ['saharuetai-jeamsripong', 'sirawit-pakdeephanichkit', 'rungtip-chuanchuen', 'suphachai-nuanualsuwan', 'taradon-luangtongkum'],
      topics: [
        { id: 'milk-overview', examScope: 'midterm', label: 'Introduction to Milk Hygiene', lecturer: 'Rungtip Chuanchuen', lecturer_year: 2026 },
        { id: 'milk-quality-composition', examScope: 'midterm', label: 'Composition and quality of raw milk', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'milk-raw-std', examScope: 'midterm', label: 'Raw milk & milk products standard', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'milk-biosec-dairy', examScope: 'midterm', label: 'Biosecurity on dairy farms', lecturer: 'จักรกริศน์ เนื่องจำนงค์ (CN)', lecturer_year: 2026 },
        { id: 'milk-mastitis', examScope: 'midterm', label: 'Mastitis', lecturer: 'Rungtip Chuanchuen', lecturer_year: 2026 },
        { id: 'milk-raw-storage', examScope: 'midterm', label: 'Storage of raw milk', lecturer: 'Rungtip Chuanchuen', lecturer_year: 2026 },
        { id: 'milk-products-storage', examScope: 'midterm', label: 'Storage of milk products', lecturer: 'Rungtip Chuanchuen', lecturer_year: 2026 },
        { id: 'milk-quality-determination', examScope: 'midterm', label: 'Determination of milk quality', lecturer: 'Rungtip Chuanchuen', lecturer_year: 2026 },
        { id: 'milk-microbiology', examScope: 'midterm', label: 'Milk microbiology', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'milk-borne-pathogens', examScope: 'midterm', label: 'Milk-borne pathogens & diseases', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'milk-industry-std', examScope: 'midterm', label: 'Standard of milk industry & products', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'milk-processing', examScope: 'midterm', label: 'Processing & manufacturing technology', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'milk-cleaning', examScope: 'both',  // the 2569 timetable (3109503) teaches this
          // on 30 Sep, after the 21-25 Sep midterm, so it is on Vet 86's final; Vet 85 also sat it
          // at the final (1 Oct 2025). It stays on the midterm too because the Mid 86 compilation's
          // set F asks it (CIP sequence, the 4-hour stop rule, 85°C sanitising, phenol coefficient).
          label: 'Cleaning & disinfectants in MCC', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'meat-hygiene-intro', examScope: 'final', label: 'Meat hygiene intro', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'meat-seafood', examScope: 'final', label: 'Seafood hygiene', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'meat-microbiology', examScope: 'final', label: 'Microbiology of meat & meat hygiene', lecturer: 'Taradon Luangtongkum (TL)', lecturer_year: 2026 },
        { id: 'meat-storage', examScope: 'final', label: 'Storage of meat', lecturer: 'Rungtip Chuanchuen (RC)', lecturer_year: 2026 },
        { id: 'meat-quality', examScope: 'final', label: 'Meat quality & wholesomeness', lecturer: 'Rungtip Chuanchuen (RC)', lecturer_year: 2026 },
        { id: 'meat-molecular', examScope: 'final', label: 'Molecular meat science', lecturer: 'Rungtip Chuanchuen (RC)', lecturer_year: 2026 },
        { id: 'meat-slaughter', examScope: 'final', label: 'Slaughter hygiene design', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'meat-ante-post-mortem', examScope: 'final', label: 'Ante / post-mortem inspection', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'meat-cutting-grading', examScope: 'final', label: 'Postmortem cutting & grading', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'meat-pest-control', examScope: 'final', label: 'Pest control', lecturer: 'Suphachai Nuanualsuwan', lecturer_year: 2026 },
        { id: 'meat-egg-micro', examScope: 'final', label: 'Microbiology of egg', lecturer: 'Suphachai Nuanualsuwan', lecturer_year: 2026 },
      ] },

    { id: 'one-health', code: '3109502', name: 'One Health',
      name_en: 'One Health Veterinary Public Health (OHVPH)',
      color: '#5c7d4a', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['sirawit-pakdeephanichkit', 'saharuetai-jeamsripong', 'kamonpan-charoenkul', 'taradon-luangtongkum', 'suphachai-nuanualsuwan', 'rungtip-chuanchuen'],
      topics: [
        { id: 'oh-vet-role', examScope: 'midterm', label: 'Role of veterinarians in One Health', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'oh-concept', examScope: 'midterm', label: 'One World - One Health concept', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'oh-disease-prevention', examScope: 'midterm', label: 'OH approach to combat emerging and re-emerging diseases', lecturer: 'Kamonpan Charoenkul + Alongkorn Amonsin', lecturer_year: 2026 },
        { id: 'oh-global-network', examScope: 'midterm', label: 'Global One Health activity network', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'oh-communication', examScope: 'midterm', label: 'One Health communication skills', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'oh-collaboration', examScope: 'midterm', label: 'Transdisciplinary collaboration and partnership', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'oh-foodborne', examScope: 'final', label: 'OH approach to combat foodborne diseases', lecturer: 'Taradon Luangtongkum', lecturer_year: 2026 },
        { id: 'oh-env-carcinogen', examScope: 'final', label: 'OH approach to address environmental health risks I', lecturer: 'วรญาณี ธรรมธร', lecturer_year: 2026 },
        { id: 'oh-env-mutagen', examScope: 'final', label: 'OH approach to address environmental health risks II', lecturer: 'วรญาณี ธรรมธร', lecturer_year: 2026 },
        { id: 'oh-gmo', examScope: 'final', label: 'One Health perspective of food and feed GMOs', lecturer: 'วรญาณี ธรรมธร', lecturer_year: 2026 },
        { id: 'oh-livestock-waste', examScope: 'final', label: 'Application of OH approach for livestock waste management', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'oh-import-risk', examScope: 'final', label: 'Import risk assessment', lecturer: 'Suphachai Nuanualsuwan', lecturer_year: 2026 },
        { id: 'oh-amr', examScope: 'final', label: 'OH approach to combat antimicrobial resistance', lecturer: 'Rungtip Chuanchuen', lecturer_year: 2026 },
        { id: 'oh-risk-analysis', examScope: 'final', label: 'Animal and human health risk analysis', lecturer: 'Suphachai Nuanualsuwan', lecturer_year: 2026 },
        { id: 'oh-integrating-epi', examScope: 'continuous', label: 'Integrating OH into epidemiology', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'oh-elephant', examScope: 'continuous', label: 'Elephant (handout not distributed)', lecturer: 'TBD', lecturer_year: 2026, hidden: true },
      ] },

    { id: 'food-industry', code: '3109501', name: 'อุตสาหกรรมอาหาร (FIQC)',
      name_en: 'Food Industry & Quality Control',
      color: '#8b6b3d', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['sirawit-pakdeephanichkit', 'sompiss-jullabutradee', 'saharuetai-jeamsripong'],
      topics: [
        { id: 'fiqc-intro', examScope: 'midterm', label: 'FIQC intro', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'fiqc-feed-qc', examScope: 'midterm', label: 'Feed industry QC', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'fiqc-slaughter-qc', examScope: 'midterm', label: 'Slaughter QC', lecturer: 'Sirawit Pagdepanichkit', lecturer_year: 2026 },
        { id: 'fiqc-livestock-qc', examScope: 'midterm', label: 'QC in livestock production process', lecturer: 'มินตรา ลักขณา', lecturer_year: 2026 },
        { id: 'fiqc-haccp', examScope: 'final', label: 'HACCP for livestock', lecturer: 'Sompiss Jullabutradee', lecturer_year: 2026 },
        { id: 'fiqc-poultry-export', examScope: 'final', label: 'Poultry standard for export', lecturer: 'Sompiss Jullabutradee', lecturer_year: 2026 },
        { id: 'fiqc-aquatic', examScope: 'final', label: 'FIQC aquatic products', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'fiqc-meat-qc', examScope: 'final', label: 'Meat and meat product QC in the food industry', lecturer: 'TBD', lecturer_year: 2026 },
      ] },

    { id: 'equine-medicine', code: '3106510', name: 'เวชปฏิบัติม้า + ศัลย์',
      name_en: 'Equine Medicine & Surgery',
      color: '#8b5a3d', semester: 1, has_questions: true, scaffold: false, has_notes: true,
      vault_lecturers: ['teerapol-chingkangsadar', 'piyanan-taweethavonsawat', 'weerapongse-tangjitjaroen', 'theerawat-tharasanit', 'sumit-durongphongtorn'],
      topics: [
        { id: 'equine-intro', examScope: 'both', label: 'Course intro', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-nutrition', examScope: 'both', label: 'Equine nutrition (Basic + What diet provides + Feeds)', lecturer: 'Thapana Jarutumnasaki', lecturer_year: 2026 },
        { id: 'equine-infectious', examScope: 'final', label: 'Equine infectious diseases & vaccination', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-parasites', examScope: 'both', label: 'Equine parasites in Thailand', lecturer: 'Piyanan Taweethavonsawat', lecturer_year: 2026 },
        { id: 'equine-acupuncture', examScope: 'continuous', label: 'Veterinary acupuncture in equine', lecturer: 'Weerapongse Tangjitjaroen', lecturer_year: 2026 },
        { id: 'equine-lameness', examScope: 'final', label: 'Equine lameness + Diagnostic analgesia', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-hoof', examScope: 'final', label: 'Pathologic hoof', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-tendon', examScope: 'final', label: 'Tendon injuries', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'equine-anesthesia', examScope: 'final', label: 'Equine anesthesia', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'equine-dentistry', examScope: 'both', label: 'Equine dentistry', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-gi', examScope: 'both', label: 'GI anatomy / physiology / exam / medical mgmt', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'equine-colic-bestfit', examScope: 'both', label: 'Colic best-fit', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'equine-colic-surgery', examScope: 'continuous', label: 'Surgical colic + cases', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'equine-farabella', examScope: 'continuous', label: 'Farabella', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'equine-tumors', examScope: 'continuous', label: 'Tumor series', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'equine-rvf', examScope: 'continuous', label: 'Rectovaginal fistula', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'equine-lapove', examScope: 'continuous', label: 'LapOVE (laparoscopic ovariectomy)', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'equine-ortho', examScope: 'continuous', label: 'Orthopedic', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'equine-pythium', examScope: 'final', label: 'Pythium', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-ophth', examScope: 'final', label: 'Ophthalmology', lecturer: 'Nalinee Tuntivanich', lecturer_year: 2026 },
        { id: 'equine-respi', examScope: 'both', label: 'Respiratory', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-neonatal', examScope: 'continuous', label: 'Neonatal & foal management', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'equine-poa', examScope: 'final', label: 'POA equine', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
        { id: 'equine-derm', examScope: 'final', label: 'Equine dermatology', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'equine-surgery-wound', examScope: 'final', label: 'Concept of equine surgery and wound management', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'equine-exercise', examScope: 'final', label: 'Exercise related disease', lecturer: 'Teerapol Chinkangsadarn', lecturer_year: 2026 },
      ] },

    { id: 'equine-repro', code: '3108515', name: 'การสืบพันธุ์ในม้า',
      name_en: 'Equine Reproduction',
      color: '#b88940', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['theerawat-tharasanit', 'nawapen-phutikanit'],
      topics: [
        { id: 'eqrepro-anatomy-cycle', examScope: 'midterm', label: 'Female anatomy + estrous cycle/control', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-exam-mare', examScope: 'midterm', label: 'Reproductive exam in mare', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-art-female', examScope: 'midterm', label: 'ART female horse', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-infertility', examScope: 'midterm', /* lecture 6 = กลางภาค (Course Schedule 2026) */ label: 'Infertility problems in mare', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-endometritis', examScope: 'final', /* lecture 7 = ปลายภาค (Course Schedule 2026) */ label: 'Endometritis in mare', lecturer: 'Theerawat Swangchan-Uthai', lecturer_year: 2026 },
        { id: 'eqrepro-male', examScope: 'final', label: 'Male reproductive organ functions', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-ai', examScope: 'final', label: 'Artificial insemination', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-mare-infect', examScope: 'midterm', /* lectures 5-6 ก่อนกลางภาค (Course Schedule 2026) */ label: 'Reproductive infectious dz in mare', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-stallion-infect', examScope: 'final', /* 22 ต.ค. หลังกลางภาค (Course Schedule 2026) */ label: 'Reproductive infectious dz in stallion', lecturer: 'Theerawat Tharasanit', lecturer_year: 2026 },
        { id: 'eqrepro-surgery', examScope: 'final', label: 'Equine reproductive surgery', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'eqrepro-pregnancy', examScope: 'final', /* lecture 13 = ปลายภาค (Course Schedule 2026) */ label: 'Pregnancy & parturition', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
        { id: 'eqrepro-postpartum', examScope: 'final', label: 'Postpartum complications', lecturer: 'Sawita Santiviparat', lecturer_year: 2026 },
      ] },

    { id: 'zoonoses', code: '3109504', name: 'โรคติดต่อระหว่างสัตว์-คน',
      name_en: 'Zoonoses',
      color: '#7d5a8b', semester: 1, has_questions: true, scaffold: false, has_notes: true,
      vault_lecturers: ['alongkorn-amonsin', 'taradon-luangtongkum', 'saharuetai-jeamsripong', 'woraporn-sukhumavasi', 'paisin-lekcharoen'],
      topics: [
        { id: 'zoo-intro', examScope: 'midterm', label: 'Intro Zoonoses + fact sheet', lecturer: 'Alongkorn Amonsin', lecturer_year: 2026 },
        { id: 'zoo-corona', examScope: 'midterm', label: 'Coronaviruses', lecturer: 'Waleemas Jairak', lecturer_year: 2026 },
        { id: 'zoo-ebola-nipah', examScope: 'midterm', label: 'Ebola & Nipah virus disease', lecturer: 'Kamonpan Charoenkul', lecturer_year: 2026 },
        { id: 'zoo-ai-basic', examScope: 'midterm', label: 'Basic of AI + Avian Influenza virus', lecturer: 'Kamonpan Charoenkul', lecturer_year: 2026 },
        { id: 'zoo-siv-civ', examScope: 'midterm', label: 'SIV / CIV', lecturer: 'Kamonpan Charoenkul', lecturer_year: 2026 },
        { id: 'zoo-vbz', examScope: 'midterm', label: 'Vector-borne viral zoonosis', lecturer: 'Kamonpan Charoenkul', lecturer_year: 2026 },
        { id: 'zoo-rabies', examScope: 'midterm', label: 'Rabies sampling & diagnosis', lecturer: 'อรปวีณ์ สการะเศรณี', lecturer_year: 2026 },
        { id: 'zoo-outbreak', examScope: 'midterm', label: 'Outbreak investigation of zoonotic diseases', lecturer: 'Peeriya Watakulsin', lecturer_year: 2026 },
        { id: 'zoo-epi-approach', examScope: 'both',  // the bank header scopes it to the midterm,
          // the PDF audit could not confirm it from either paper. Contested evidence takes
          // 'both': it shows in either pile rather than being hidden from one of them.
          label: 'Epidemiological approach to zoonoses', lecturer: 'Saharuetai Jeamsripong', lecturer_year: 2026 },
        { id: 'zoo-mycoses', examScope: 'final', label: 'Mycoses (text + sporotrichosis)', lecturer: 'Suphachai Nuanualsuwan', lecturer_year: 2026 },
        { id: 'zoo-prion', examScope: 'final', label: 'Prion diseases', lecturer: 'Taradon Luangtongkum', lecturer_year: 2026 },
        { id: 'zoo-bacterial', examScope: 'final', label: 'Bacterial zoonoses', lecturer: 'Taradon Luangtongkum', lecturer_year: 2026 },
        { id: 'zoo-rickettsial', examScope: 'midterm', label: 'Rickettsial zoonoses', lecturer: 'Kamonpan Charoenkul', lecturer_year: 2026 },
        { id: 'zoo-eid-wildlife', examScope: 'both',  // 4 questions carry examScope 'midterm' from
          // the current 2569 deck, yet Paisin taught Emerging threat diseases on 14 พ.ย. —
          // after the midterm week. Genuinely two-sided, so it sits on both papers.
          label: 'Emerging Zoonotic Diseases & Wildlife', lecturer: 'Paisin Lekcharoen', lecturer_year: 2026 },
        { id: 'zoo-helminthic', examScope: 'midterm', label: 'Helminthic zoonoses', lecturer: 'Piyanan Taweethavonsawat', lecturer_year: 2026 },
        { id: 'zoo-eid-cuvet', examScope: 'midterm', label: 'Emerging virus', lecturer: 'Navapon Techakriengkrai', lecturer_year: 2026 },
        { id: 'zoo-protozoal', examScope: 'midterm', label: 'Protozoal zoonosis (Toxoplasmosis, Giardia, etc.)', lecturer: 'Woraporn Sukhumavasi', lecturer_year: 2026 },
      ] },

    { id: 'swine-clinic', code: '3107507', name: 'อายุรศาสตร์สุกร',
      name_en: 'Swine Medicine',
      color: '#c26d8e', semester: 1, has_questions: true, scaffold: false,
      vault_lecturers: ['athipoo-nuntaprasert', 'pornchalit-assavacheep', 'roongtham-kedkovid', 'suphot-wattanaphansak'],
      topics: [
        { id: 'swine-gi-viral', examScope: 'midterm', label: 'GI viral diseases in swine', lecturer: 'Athipoo Nuntaprasert', lecturer_year: 2026 },
        { id: 'swine-resp-viral', examScope: 'midterm', label: 'Respiratory viral diseases in swine', lecturer: 'Athipoo Nuntaprasert', lecturer_year: 2026 },
        { id: 'swine-cns', examScope: 'midterm', label: 'Major CNS diseases in swine', lecturer: 'Athipoo Nuntaprasert', lecturer_year: 2026 },
        { id: 'swine-pornchalit-set', examScope: 'midterm', label: 'Swine medicine Dr. Pornchalit set', lecturer: 'Pornchalit Assavacheep', lecturer_year: 2026 },
        { id: 'swine-ileitis-bacti', examScope: 'final', label: 'GI bacterial: dysentery, ileitis, Clostridium, Yersinia, colibacillosis, Campylobacter', lecturer: 'Suphot Wattanaphansak', lecturer_year: 2026 },
        { id: 'swine-fmd', examScope: 'final', label: 'FMD', lecturer: 'Suphot Wattanaphansak', lecturer_year: 2026 },
        { id: 'swine-pcv2', examScope: 'final', label: 'PCV2', lecturer: 'Suphot Wattanaphansak', lecturer_year: 2026 },
        { id: 'swine-trichinosis', examScope: 'final', label: 'Trypanosomiasis, trichinosis and helminths', lecturer: 'Suphot Wattanaphansak', lecturer_year: 2026 },
        { id: 'swine-csf', examScope: 'final', label: 'CSF supplement', lecturer: 'Roongtham Kedkovid', lecturer_year: 2026 },
        { id: 'swine-asf', examScope: 'final', label: 'ASF', lecturer: 'Roongtham Kedkovid', lecturer_year: 2026 },
        { id: 'swine-greasypig', examScope: 'final', label: 'Spirochetes, greasy pig, swine pox, blood parasites', lecturer: 'Roongtham Kedkovid', lecturer_year: 2026 },
        { id: 'swine-repro', examScope: 'final', label: 'Reproductive diseases: PRRS, parvovirus, brucellosis, MMA', lecturer: 'Pornchalit Assavacheep', lecturer_year: 2026 },
        { id: 'swine-control-dx', examScope: 'final', label: 'Epidemic disease control and diagnostic approach', lecturer: 'Pornchalit Assavacheep', lecturer_year: 2026 },
        { id: 'swine-prv-je', examScope: 'final', label: 'Pseudorabies, Nipah and Japanese encephalitis', lecturer: 'Roongtham Kedkovid', lecturer_year: 2026 },
      ] },

    // ── VCA — VETERINARY COMPETENCY ASSESSMENT (สอบใบประกอบฯ) ───
    // ข้อสอบสรุปครอบคลุมทุกชนิดสัตว์, cross-rotation comprehensive prep
    // Source: @Fukfangfluffy_channel (VCA ผ่านชัวร์ series — แจกฟรี)
    { id: 'vca', code: 'VCA-Y5', name: 'แนวข้อสอบเก่า VCA',
        name_en: 'VCA Practice — Clinical and Basic Veterinary Sciences',
      color: '#5db4d3', semester: 0, has_questions: true,
      examFormat: { choiceCount: 5 },
      topics: [
        { id: 'aquatic', label: 'สัตว์น้ำ — Fish & Shrimp' },
        { id: 'exotic',  label: 'Exotic & Wildlife' },
        { id: 'poultry', label: 'สัตว์ปีก — Poultry' },
        { id: 'swine',   label: 'หมู — Swine' },
        { id: 'equine',  label: 'ม้า — Equine' },
        { id: 'ruminant',label: 'Ruminant — โค กระบือ แพะ แกะ' },
        { id: 'dogcat',  label: 'หมาแมว — Dog & Cat' },
        { id: 'immunology', label: 'ภูมิคุ้มกันและวัคซีน' },
        { id: 'clinical-pathology', label: 'โลหิตวิทยา เคมีคลินิก และเซลล์วิทยา' },
        { id: 'pathology', label: 'พยาธิวิทยาและการชันสูตรซาก' },
        { id: 'imaging', label: 'รังสีวิทยา' },
        { id: 'ophthalmology', label: 'จักษุวิทยา' },
        { id: 'neurology', label: 'ประสาทวิทยา' },
        { id: 'epidemiology', label: 'ระบาดวิทยา' },
        { id: 'parasitology', label: 'ปรสิตวิทยา' },
        { id: 'anatomy', label: 'กายวิภาคและสรีรวิทยา' },
        { id: 'pharmacology', label: 'เภสัชวิทยาและพิษวิทยา' },
        { id: 'microbiology', label: 'แบคทีเรีย ไวรัส และเชื้อรา' },
        { id: 'theriogenology', label: 'วิทยาการสืบพันธุ์' },
        { id: 'surgery', label: 'ศัลยศาสตร์และวิสัญญีวิทยา' },
        { id: 'food-hygiene', label: 'สุขศาสตร์อาหาร' },
        { id: 'zoonoses', label: 'โรคสัตว์สู่คน' },
        { id: 'juris', label: 'กฎหมาย จริยธรรม และสวัสดิภาพสัตว์' },
      ] },

    // Y5 sem 2 — only true lecture course is RAVB (3100-508). The other
    // term-2 folders in cache (anes/comp-med/comp-path/sur/livestock-path
    // ฯลฯ) are clinical practice rotation artifacts (logbooks/OSCE) ที่
    // เนื้อหา teaching จริงๆมีน้อย — เลือก scaffold เฉพาะ 2 ตัวที่มี
    // lecture content จริง (ruminant-clinical + livestock-pathology).
    { id: 'rec-adv-bioscience', code: '3100-508', name: 'Recent Advances in Vet Biosciences',
      name_en: 'Recent Advances in Veterinary Biosciences (RAVB)',
      color: '#5d7d8b', semester: 2, has_questions: true, scaffold: false,
      vault_lecturers: ['nuvee-prapasarakul', 'sirakarnt-dhitavat', 'prapruddee-piyaviriyakul', 'sariya-asawakarn', 'gunnaporn-suriyaphol', 'charnnarong-rodkhum', 'navapon-techakriengkrai', 'woraporn-sukhumavasi', 'morakot-kaewthamasorn', 'piyanan-taweethavonsawat', 'sonthaya-tiawsirisup', 'pattrarat-chanchaithong'],
      topics: [
        { id: 'ravb-intro', label: 'RAVB intro', lecturer: 'Sirakarnt Dhitavat', lecturer_year: 2026 },
        { id: 'ravb-pcr-qpcr', label: 'Principles & Variations of PCR / qPCR', lecturer: 'Prapruddee Piyaviriyakul', lecturer_year: 2026 },
        { id: 'ravb-principle-tests', label: 'Principle of TESTs', lecturer: 'Sariya Asawakarn', lecturer_year: 2026 },
        { id: 'ravb-proteomics', label: 'Applied Proteomics in Vet Sci', lecturer: 'Gunnaporn Suriyaphol', lecturer_year: 2026 },
        { id: 'ravb-immunology', label: 'Clinical Vet Immunology', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'ravb-bacterial-dx', label: 'Bacterial diagnosis in Clinical Microbiology', lecturer: 'Channarong Rodkhum', lecturer_year: 2026 },
        { id: 'ravb-bacterial-special', label: 'Special techniques for bacterial ID', lecturer: 'Channarong Rodkhum', lecturer_year: 2026 },
        { id: 'ravb-mycology', label: 'Vet Mycology', lecturer: 'Nuvee Prapasarakul', lecturer_year: 2026 },
        { id: 'ravb-virology', label: 'Basic Virology', lecturer: 'Navapon Techakriengkrai', lecturer_year: 2026 },
        { id: 'ravb-protozoa-gi', label: 'GI & tissue protozoa', lecturer: 'Woraporn Sukhumavasi', lecturer_year: 2026 },
        { id: 'ravb-protozoa-blood', label: 'Blood protozoa & rickettsia', lecturer: 'Morakot Kaewthamasorn', lecturer_year: 2026 },
        { id: 'ravb-helminths', label: 'Helminths in animals', lecturer: 'Piyanan Taweethavonsawat', lecturer_year: 2026 },
        { id: 'ravb-avbd', label: 'Arthropod-borne Vet Diseases (AVBD)', lecturer: 'Sonthaya Tiawsirisup', lecturer_year: 2026 },
        { id: 'ravb-mic', label: 'MIC interpretation & antibacterial recommendation', lecturer: 'TBD', lecturer_year: 2026 },
      ] },

    // ── Sem 2 — NEW subjects extracted from cache (2026-05-12) ──
    { id: 'ruminant-clinical', code: '3107525', name: 'คลินิกปฏิบัติโค',
      name_en: 'Ruminant Clinical Practice I',
      color: '#7d5a3d', semester: 2, has_questions: true, scaffold: false,
      vault_lecturers: ['sirirat-wataradee', 'chaidate-inchaisri'],
      topics: [
        { id: 'rum-hhm', label: 'Dairy Herd Health Management 2024', lecturer: 'Chaidate Inchaisri', lecturer_year: 2026 },
        { id: 'rum-feed-mgmt', label: 'Feed & Feeding management 2024', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'rum-hattakan', label: 'ทบทวนหัตถการ (pre-farm-rotation skill review)', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'rum-bcs', label: 'BCS (Body Condition Score)', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'rum-feces-score', label: 'Feces score', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'rum-mastitis', label: 'Mastitis & Milk Quality (Udder Health)', lecturer: 'Sirirat Wataradee', lecturer_year: 2026 },
        { id: 'rum-hhm-clinical', label: 'HHM clinical approach 2024', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'rum-reproduction', label: 'Reproduction (lactation curve, calving interval, peak yield)', lecturer: 'TBD', lecturer_year: 2026 },
      ] },

    { id: 'comp-med-clinic', code: 'TBD-comp-med-clinic', name: 'อายุรศาสตร์สัตว์เล็ก\u00a01',
      name_en: 'Companion Animal Medicine Clinic I',
      color: '#705888', semester: 2, has_questions: true, scaffold: false, has_notes: false,
      vault_lecturers: [],
      topics: [
        { id: 'comp-med-osce', examScope: 'final', label: 'OSCE อายุรศาสตร์สัตว์เล็ก' },
      ],
    },
    { id: 'comp-repro-clinic', code: 'TBD-comp-repro-clinic', name: 'คลินิกสูติกรรมสัตว์เล็ก',
      name_en: 'Companion Animal Reproductive Clinic',
      color: '#c26d8e', semester: 2, has_questions: true, scaffold: false, has_notes: false,
      vault_lecturers: [],
      topics: [
        { id: 'comp-repro-cytology',      label: 'Vaginal cytology + reproductive exam (สุนัข/แมว)', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-anatomy-cycle', label: 'Anatomy + estrous cycle (สุนัข/แมว)',             lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-art',           label: 'ART (artificial reproduction)',                    lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-infertility',   label: 'Infertility problems',                             lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-male',          label: 'Male reproductive — BPH, prostate, cryptorchid', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-postpartum',    label: 'Postpartum complications',                         lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-pregnancy',     label: 'Pregnancy / parturition / dystocia',               lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-infect',        label: 'Reproductive infection — pyometra, TVT, metritis', lecturer: 'TBD', lecturer_year: 2026 },
        { id: 'comp-repro-surgery',       label: 'Repro surgery — OVH, mastectomy, C-section',       lecturer: 'TBD', lecturer_year: 2026 },
      ] },

    { id: 'livestock-pathology', code: 'TBD-livestock-path', name: 'พยาธิวิทยาปศุสัตว์',
      name_en: 'Livestock Pathology / Slaughter-house Pathology',
      color: '#8b3d3d', semester: 2, has_questions: true, scaffold: false,
      vault_lecturers: ['roongroje-thanawongnuwech', 'sawang-kesdangsakonwut'],
      topics: [
        { id: 'lpath-slaughter', label: 'Common slaughterhouse lesions', lecturer: 'Roongroje Thanawongnuwech', lecturer_year: 2026 },
        { id: 'lpath-swine-systemic', label: 'Swine pathology systemic review', lecturer: 'Sawang Kesdangsakonwut', lecturer_year: 2026 },
        { id: 'lpath-systemic', label: 'General systemic pathology review', lecturer: 'Sawang Kesdangsakonwut', lecturer_year: 2026 },
        { id: 'lpath-avian', label: 'Avian pathology', lecturer: 'TBD', lecturer_year: 2026 },
      ] },

    { id: 'preclinic-orientation', code: 'TBD-3100522', name: 'ปฐมนิเทศคลินิก',
      name_en: 'Pre-clinic Orientation',
      color: '#a78b3d', semester: 2, has_questions: false, scaffold: true,
      vault_lecturers: [], topics: [] },
  ],

  // ─── Year 6, Internship / Externship Rotation ───────────────────
  // Block-based, not semester-based at Chula. Marked semester: 0
  // (placeholder) — UI should show "Block" label instead of สอบกลาง/ปลาย.
  6: [
    { id: 'rotation-small-animal', code: 'TBD-3107601', name: 'หมุนเวียน, สัตว์เล็ก (รพ.)',
      name_en: 'Small Animal Hospital Rotation',
      color: '#3d6b82', semester: 0, has_questions: false, scaffold: true,
      vault_lecturers: ['chaiyot-tanrattana', 'chutirat-torsahakul', 'krissda-boonaramrueng', 'rosama-pusoonthornthum', 'siwaporn-pengpis', 'sitilak-surachetpong'],
      topics: [] },
    { id: 'rotation-surgery-anesth', code: 'TBD-3106601', name: 'หมุนเวียน, ศัลย์ + วิสัญญี',
      name_en: 'Surgery & Anesthesia Rotation',
      color: '#c26d6d', semester: 0, has_questions: false, scaffold: true,
      vault_lecturers: ['kumpanart-soontornvipart', 'sumit-durongphongtorn', 'nan-choisunirachon', 'chalika-wangdee', 'chutimon-thanaboonnipat', 'pattaramonchat-bunnak', 'ekkapol-akkraputtiporn'],
      topics: [] },
    { id: 'rotation-livestock-farm', code: 'TBD-3108601', name: 'หมุนเวียน, ปศุสัตว์ + ฟาร์ม',
      name_en: 'Livestock & Farm Animal Rotation',
      color: '#5c7d4a', semester: 0, has_questions: false, scaffold: true,
      vault_lecturers: ['kittisak-ajariyakhajorn', 'chaidate-inchaisri', 'padet-tummaruk', 'siriwat-suadsong', 'piyanat-prasomsri', 'roongtham-kedkovid', 'pornchalit-assavacheep'],
      topics: [] },
    { id: 'rotation-aquatic-wildlife', code: 'TBD-3107602', name: 'หมุนเวียน, สัตว์น้ำ + สัตว์ป่า',
      name_en: 'Aquatic & Wildlife Rotation',
      color: '#7d4a7d', semester: 0, has_questions: false, scaffold: true,
      vault_lecturers: ['aranya-ponpornpisit', 'patharapol-piamsomboon', 'thanida-haetrakul', 'thavajchai-lekdamrongsak', 'pannawat-supapannachart', 'saowaphang-sanannu'],
      topics: [] },
    { id: 'rotation-vph-extern', code: 'TBD-3104601', name: 'หมุนเวียน, VPH + ฝึกงานนอก',
      name_en: 'VPH & Food Safety Externship',
      color: '#3d6b82', semester: 0, has_questions: false, scaffold: true,
      vault_lecturers: ['alongkorn-amonsin', 'rungtip-chuanchuen', 'suphachai-nuanualsuwan', 'taradon-luangtongkum'],
      topics: [] },
    { id: 'rotation-imaging-pathlab', code: 'TBD-3102601', name: 'หมุนเวียน, Imaging + Path Lab',
      name_en: 'Diagnostic Imaging & Path Lab Rotation',
      color: '#6b5d8e', semester: 0, has_questions: false, scaffold: true,
      vault_lecturers: ['nan-choisunirachon', 'chutimon-thanaboonnipat', 'somporn-techangamsuwan', 'sawang-kesdangsakonwut', 'kasem-rattanapinyopituk'],
      topics: [] },
    { id: 'senior-project', code: 'TBD-3100601', name: 'โครงการพิเศษปีสุดท้าย',
      name_en: 'Senior Project (research thesis)',
      color: '#a78b3d', semester: 0, has_questions: false, scaffold: true,
      vault_lecturers: ['nan-choisunirachon'],
      topics: [] },
  ],
};

// Flat list (includes "all")
export const SUBJECTS = [
  { id: 'all', name: 'รวมทุกวิชา', name_en: 'All Subjects', color: '#7a6f5f' },
  ...Object.values(SUBJECTS_BY_YEAR).flat(),
];

// ──────────────────────────────────────────────────────────────────
// Helpers: count only "visible" questions (skip hidden-topic Qs)
// ──────────────────────────────────────────────────────────────────
// Why: subject cards + topic-grid "all" used to show raw subject count
// (incl. uncertain-scope/midterm Qs that are hidden in topic grid).
// User clicks → sees fewer Qs than card promised → confusion.
// Source of confusion was Poultry: card shows 127, but only 70 visible
// in topic grid (52 uncertain-scope hidden + 5 midterm hidden).
// ──────────────────────────────────────────────────────────────────

/** Returns Set of topic IDs flagged hidden for the given subject. */
// A placeholder is not a fact. Fields like examFormat.weight are authored
// ahead of the faculty announcing the real numbers, and 'TBD' was rendering
// straight onto the subject card — six of sixteen cards read "📝 TBD", and one
// carried an authoring note about the author's own folder. Say nothing rather
// than show scaffolding: a missing line reads as "not announced yet", a "TBD"
// reads as "this app is unfinished".
const PLACEHOLDERS = /^(tbd|tba|n\/a|-|\?+)$/i;
export function announced(value) {
  if (typeof value !== 'string') return value || null;
  const v = value.trim();
  if (!v || PLACEHOLDERS.test(v) || /^tbd\b/i.test(v)) return null;
  return v;
}

export function hiddenTopicIdsFor(subjectId) {
  const subj = SUBJECTS.find((s) => s.id === subjectId);
  if (!subj || !Array.isArray(subj.topics)) return new Set();
  return new Set(subj.topics.filter((t) => t.hidden).map((t) => t.id));
}

/** Counts only questions whose topic is NOT hidden. Use for card display. */
export function visibleQuestionCount(subjectId, allQuestions) {
  if (!Array.isArray(allQuestions)) return 0;
  if (subjectId === 'all') {
    // Sum visible counts across each non-"all" subject
    return SUBJECTS
      .filter((s) => s.id !== 'all')
      .reduce((sum, s) => sum + visibleQuestionCount(s.id, allQuestions), 0);
  }
  const hidden = hiddenTopicIdsFor(subjectId);
  return allQuestions.filter((q) => q.subject === subjectId && !hidden.has(q.topic) && isQuestionDeliverable(q)).length;
}

// ──────────────────────────────────────────────────────────────────
// Subject → year lookup — Palm directive 2026-05-18 data-layer audit
// ──────────────────────────────────────────────────────────────────
// Built once at module-load from SUBJECTS_BY_YEAR. Used everywhere
// we need to tag a Q / history entry / exam result with the year it
// belongs to, without threading selectedYear through every call site.
//
// Returns null when subject is 'all' (cross-year aggregate) or unknown.
// Callers default to selectedYear when null.

const _SUBJECT_TO_YEAR = (() => {
  const map = new Map();
  for (const [yearKey, list] of Object.entries(SUBJECTS_BY_YEAR)) {
    const year = Number(yearKey);
    if (!Number.isFinite(year)) continue;
    for (const subj of (list || [])) {
      if (subj?.id && !map.has(subj.id)) {
        map.set(subj.id, year);
      }
    }
  }
  return map;
})();

// Same shape for the term a subject is taught in. The phase control (เทอม 1
// กลางภาค and friends) promised a narrower scope than the practice pool
// applied: a term-1 selection served term-2 questions because the pool only
// ever filtered by year. Semester 0 means the course runs across both terms.
const _SUBJECT_TO_SEMESTER = (() => {
  const map = new Map();
  for (const list of Object.values(SUBJECTS_BY_YEAR)) {
    for (const subj of (list || [])) {
      if (subj?.id && !map.has(subj.id) && subj.semester != null) {
        map.set(subj.id, subj.semester);
      }
    }
  }
  return map;
})();

/** Returns the teaching semester (1, 2, or 0 for year-long) for a subject id,
 *  or null when unknown / 'all'. */
export function semesterForSubject(subjectId) {
  if (!subjectId || subjectId === 'all') return null;
  return _SUBJECT_TO_SEMESTER.get(subjectId) ?? null;
}

/** Returns the curriculum year (1-6) for a subject id, or null when
 *  unknown / 'all'. */
export function yearForSubject(subjectId) {
  if (!subjectId || subjectId === 'all') return null;
  return _SUBJECT_TO_YEAR.get(subjectId) ?? null;
}

/** Same lookup but with a fallback. Useful for write paths that have
 *  `selectedYear` in scope — pass it so 'all' / unknown becomes the
 *  current user-context year instead of null. */
export function yearForSubjectOr(subjectId, fallback) {
  return yearForSubject(subjectId) ?? fallback ?? null;
}

/** True iff `subjectId` belongs to the given year. Cheap predicate for
 *  filter() calls. 'all' / unknown subjects return false (they don't
 *  belong to any specific year). */
export function isSubjectInYear(subjectId, year) {
  if (!subjectId || !Number.isFinite(year)) return false;
  return _SUBJECT_TO_YEAR.get(subjectId) === year;
}
