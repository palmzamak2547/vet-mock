// ============================================================
// Provenance vocabulary: what `sourceType` and `examOrigin` may say
// ============================================================
// Two fields answer two different questions (AGENTS.md, 2026-09-22):
//   sourceType  HOW a question reached us
//   examOrigin  WHOSE paper it sat on, when it sat on one
//
// Both were free text. Whether a row counts as a sat paper, which decides the
// "ฝึกเฉพาะข้อสอบเก่า" counts and Panic Mode's order, came from a regex reading
// the origin's wording, and it misread in both directions: "Swine Medicine
// midterm study notes" counts as a paper because it says "midterm", while
// "Swine Medicine ไฟนอล Vet 85 บันทึกหลังสอบ" did not, so rows recalled after
// a real paper sat in band 2 where Panic Mode never shows them.
//
// EXAM_ORIGINS files every exact examOrigin string in the bank once, by a
// person, as one of four kinds:
//   paper       a paper a cohort sat, or a recall of one. `cohort` and `paper`
//               say which, where the string itself says so, else null.
//   aligned     written from exam guidance a cohort marked in a compilation
//               ("อิงแนวข้อสอบ", "แนวข้อสอบที่รุ่นพี่บันทึกไว้", a margin note
//               calling a point a recurring exam item). Not a paper.
//   source-doc  names the document the question was written from: study
//               notes, a summary, slides, a station prep sheet. Not a paper.
//   mock        a practice mock.
// The strings themselves are stored evidence and are never rewritten to fit
// this map; a new string gets a new entry. scripts/lint-provenance.mjs fails
// on an origin missing from here.
//
// isPastPaperQuestion reads this map for every student-compilation row
// (2026-10-28, after the 2569 midterms): `kind === 'paper'` is a sat paper,
// any other kind is not, whatever the wording. Every other sourceType is never
// a paper except past-paper itself. That lifted 55 recalled rows the regex
// could not read ("ไฟนอล", "บันทึกหลังสอบ", "recalled matching section") from
// band 1 to band 0 and moved none out; their interim "อิงแนวข้อสอบ" tag came
// off, or each would have been both a paper and aligned, which the lint
// refuses. Ten more were kept in band 1: three avian rows are rewrites of sat
// items the bank already holds as past papers (re-typed exam-aligned), and the
// two Equine Repro origins below were re-filed as aligned. An origin filed as
// `aligned` still needs the tag to reach band 1. lint-provenance rule 11 fails
// if the predicate stops reading the map, and rule 12 if a new paper origin
// that only the map can read has not been reviewed.
//
// Entries on legacy rows with no sourceType mirror what the regex already
// reads for them; their documents were not re-read in this pass, and those
// rows are still decided by the regex.
// ============================================================

/** Every value `sourceType` may take, and what it claims. */
export const SOURCE_TYPES = Object.freeze({
  'past-paper': 'transcribed from a paper a cohort sat',
  'student-compilation': 'reached us through a senior compilation; examOrigin says whether it sat a paper',
  'exam-aligned': 'written from what a compilation marked as exam material; never a paper, always carries อิงแนวข้อสอบ',
  'lecture-derived': 'written from a recording, a lecture or study notes; never a paper',
  lecture: 'written from the lecture slides (older banks)',
  'lecture-verified-draft': 'drafted from this year\'s lecture material and checked against it',
  practice: 'practice items written from the course material',
});

export const ORIGIN_KINDS = Object.freeze(['paper', 'aligned', 'source-doc', 'mock']);
export const PAPER_KINDS = Object.freeze(['midterm', 'final', 'quiz', 'osce', 'station']);

export const EXAM_ORIGINS = Object.freeze({
  // ── paper: A paper a cohort sat, or a recall of one ──
  // rows that carry a sourceType
  // Veterinary Epidemiology, filed 1 Nov 2026: older cohorts sat a midterm, 2569 has only the final. Vet 83's
  // ticked answer lines do not say which paper, so an origin that names Vet 83 has paper null.
  "Veterinary Epidemiology ข้อฝึกดัดแปลงจากบันทึกข้อสอบรุ่นก่อน": { kind: 'aligned' },
  "Veterinary Epidemiology final Vet 79 บันทึกหลังสอบ": { kind: 'paper', cohort: 79, paper: 'final' },
  "Veterinary Epidemiology final Vet 81 บันทึกหลังสอบ": { kind: 'paper', cohort: 81, paper: 'final' },
  "Veterinary Epidemiology final Vet 82 บันทึกหลังสอบ": { kind: 'paper', cohort: 82, paper: 'final' },
  "Veterinary Epidemiology final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  "Veterinary Epidemiology midterm บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Veterinary Epidemiology final Vet 81, Vet 82 และ midterm รุ่นก่อนหน้า (ไม่ระบุรุ่น) บันทึกหลังสอบ": { kind: 'paper', cohort: [81, 82], paper: null },
  "Veterinary Epidemiology final Vet 81 บันทึกหลังสอบ; Veterinary Epidemiology Vet 83 บันทึกหลังสอบ (ไม่ระบุว่ากลางภาคหรือปลายภาค)": { kind: 'paper', cohort: [81, 83], paper: null },
  "Veterinary Epidemiology final Vet 81, Vet 82 บันทึกหลังสอบ; Veterinary Epidemiology Vet 83 บันทึกหลังสอบ (ไม่ระบุว่ากลางภาคหรือปลายภาค)": { kind: 'paper', cohort: [81, 82, 83], paper: null },
  "Veterinary Epidemiology final Vet 81, Vet 82 และ midterm รุ่นก่อนหน้า (ไม่ระบุรุ่น) บันทึกหลังสอบ; Veterinary Epidemiology Vet 83 บันทึกหลังสอบ (ไม่ระบุว่ากลางภาคหรือปลายภาค)": { kind: 'paper', cohort: [81, 82, 83], paper: null },
  "Veterinary Epidemiology final Vet 79, Vet 81, Vet 82 และ midterm รุ่นก่อนหน้า (ไม่ระบุรุ่น) บันทึกหลังสอบ; Veterinary Epidemiology Vet 83 บันทึกหลังสอบ (ไม่ระบุว่ากลางภาคหรือปลายภาค)": { kind: 'paper', cohort: [79, 81, 82, 83], paper: null },
  "Veterinary Epidemiology final Vet 81, Vet 82, Vet 85 บันทึกหลังสอบ; Veterinary Epidemiology Vet 83 บันทึกหลังสอบ (ไม่ระบุว่ากลางภาคหรือปลายภาค)": { kind: 'paper', cohort: [81, 82, 83, 85], paper: null },
  "Veterinary Epidemiology midterm บันทึกหลังสอบ (ไม่ระบุรุ่น); Veterinary Epidemiology Vet 83 บันทึกหลังสอบ (ไม่ระบุว่ากลางภาคหรือปลายภาค)": { kind: 'paper', cohort: 83, paper: null },
  "Veterinary Epidemiology บันทึกข้อสอบเก่า ไม่ระบุรุ่นและไม่ระบุว่ากลางภาคหรือปลายภาค": { kind: 'paper', cohort: null, paper: null },
  "Milk Hygiene & Meat Inspection final และ midterm รุ่นก่อนหน้า (ไม่ระบุรุ่น) บันทึกหลังสอบ": { kind: 'paper', cohort: null, paper: null },
  "Avian Medicine Vet 81 บันทึกข้อสอบเก่า ไม่ระบุว่ากลางภาคหรือปลายภาค": { kind: 'paper', cohort: 81, paper: null },
  "Avian Medicine บันทึกข้อสอบเก่า ไม่ระบุรุ่นและช่วงสอบ": { kind: 'paper', cohort: null, paper: null },
  "Avian Medicine Vet 80 บันทึกข้อสอบเก่า ไม่ระบุว่ากลางภาคหรือปลายภาค": { kind: 'paper', cohort: 80, paper: null },
  "Avian Medicine final Vet 84 บันทึกหลังสอบ": { kind: 'paper', cohort: 84, paper: 'final' },
  "Avian Medicine final Vet 84, Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: [84, 85], paper: 'final' },
  "Avian Medicine final Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'final' },
  "Milk Hygiene & Meat Inspection final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  "Milk Hygiene & Meat Inspection final Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'final' },
  "Milk Hygiene & Meat Inspection final Vet 85 และ midterm รุ่นก่อนหน้า (ไม่ระบุรุ่น) บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: null },
  "Milk Hygiene & Meat Inspection midterm บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Milk Hygiene & Meat Inspection บันทึกข้อสอบเก่า ไม่ระบุว่ากลางภาคหรือปลายภาค": { kind: 'paper', cohort: null, paper: null },
  "Equine Repro final Vet 84 บันทึกหลังสอบ": { kind: 'paper', cohort: 84, paper: 'final' },
  "Equine Repro final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  "Equine Repro midterm Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Aquatic Med final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  "Aquatic Med final Vet 83 บันทึกหลังสอบ": { kind: 'paper', cohort: 83, paper: 'final' },
  "Aquatic Med final Vet 84 บันทึกหลังสอบ": { kind: 'paper', cohort: 84, paper: 'final' },
  "Aquatic Med final Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'final' },
  // Vet 80 wrote down their Aquatic Med midterm by lecturer (a 2-page sheet kept in the Vet 84 midterm folder); the
  // marine-mammal part of that midterm is taught for the final in 2569, so the row sits in a final topic.
  "Aquatic Med midterm Vet 80 บันทึกหลังสอบ": { kind: 'paper', cohort: 80, paper: 'midterm' },
  // Vet 85 typed up their Vet Juris midterm after the paper (practice act, ethics, welfare, keys in red); Vet 86
  // marked the same copy: the practice-act part matched their paper item for item, and each welfare item they sat is
  // ticked. Rows Vet 86 marked as not on their paper, and the written ethics case, name Vet 85 alone.
  "Vet Juris midterm Vet 85, Vet 86 บันทึกหลังสอบ": { kind: 'paper', cohort: [85, 86], paper: 'midterm' },
  "Vet Juris midterm Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "One Health final Vet 82 บันทึกหลังสอบ": { kind: 'paper', cohort: 82, paper: 'final' },
  "One Health final Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'final' },
  "One Health final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  "Zoonoses final Vet 82, Vet 83, midterm Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: [82, 83, 85], paper: null },
  "Zoonoses final Vet 82, midterm Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: [82, 85], paper: null },
  "Zoonoses final Vet 83 บันทึกหลังสอบ": { kind: 'paper', cohort: 83, paper: 'final' },
  "Zoonoses final Vet 83, Vet 84 บันทึกหลังสอบ": { kind: 'paper', cohort: [83, 84], paper: 'final' },
  "Zoonoses final Vet 84, Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: [84, 85], paper: 'final' },
  "Zoonoses final Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'final' },
  "Zoonoses final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  "Zoonoses midterm Vet 83 บันทึกหลังสอบ": { kind: 'paper', cohort: 83, paper: 'midterm' },
  "Zoonoses midterm บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Zoonoses บันทึกข้อสอบเก่า ไม่ระบุว่ากลางภาคหรือปลายภาค": { kind: 'paper', cohort: null, paper: null },
  // A Bacterial Zoonosis paper of academic year 2553, written down after the paper with the writer's own key, in the
  // Vet 86 class pack for the final (pages 11 and 12). The record names the year, not the cohort that sat it or the paper.
  "Zoonoses ข้อสอบเก่าปีการศึกษา 2553 บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: null },
  "Equine Med & Surg final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  "Equine Med & Surg midterm บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Equine Med & Surg final Vet 83 บันทึกหลังสอบ": { kind: 'paper', cohort: 83, paper: 'final' },
  "Equine Med & Surg final Vet 84": { kind: 'paper', cohort: 84, paper: 'final' },
  "Equine Med & Surg final Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: 85, paper: 'final' },
  // The infectious part of the midterm Vet 84 sat (22 Aug 2567 on their timetable sheet, ticked as midterm): ten
  // fill-in items a Vet 84 student wrote down on the cover page of the midterm summary. 2569 teaches the topic for the final.
  "Equine Med & Surg midterm Vet 84 บันทึกหลังสอบ": { kind: 'paper', cohort: 84, paper: 'midterm' },
  "Swine Medicine final Vet 78, Vet 81 บันทึกหลังสอบ": { kind: 'paper', cohort: [78, 81], paper: 'final' },
  "Swine Medicine final Vet 78, Vet 81, Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: [78, 81, 85], paper: 'final' },
  "Swine Medicine final Vet 80, Vet 84 บันทึกหลังสอบ": { kind: 'paper', cohort: [80, 84], paper: 'final' },
  "Swine Medicine final Vet 80, Vet 81, Vet 83, Vet 85 บันทึกหลังสอบ": { kind: 'paper', cohort: [80, 81, 83, 85], paper: 'final' },
  "Swine Medicine final Vet 78 บันทึกหลังสอบ": { kind: 'paper', cohort: 78, paper: 'final' },
  "Swine Medicine final Vet 80 บันทึกหลังสอบ": { kind: 'paper', cohort: 80, paper: 'final' },
  "Swine Medicine final Vet 80, Vet 83 บันทึกหลังสอบ": { kind: 'paper', cohort: [80, 83], paper: 'final' },
  "Swine Medicine final Vet 83 บันทึกหลังสอบ": { kind: 'paper', cohort: 83, paper: 'final' },
  "Swine Medicine final บันทึกหลังสอบ (ไม่ระบุรุ่น)": { kind: 'paper', cohort: null, paper: 'final' },
  // The APP essays and the lesion question sat Vet 78's final (and Vet 80's, with the control failures folded into
  // one essay) and Vet 85's midterm: one origin names every cohort, so the paper is left null.
  "Swine Medicine Vet 78, Vet 80 final และ Vet 85 midterm บันทึกหลังสอบ": { kind: 'paper', cohort: [78, 80, 85], paper: null },
  "Swine Medicine Vet 78 final และ Vet 85 midterm บันทึกหลังสอบ": { kind: 'paper', cohort: [78, 85], paper: null },
  "VCA รอบ 1/2569 หมวด 2 (บันทึกหลังสอบ)": { kind: 'paper', cohort: null, paper: null },
  "VCA รอบ 1/2569 หมวด 3 (บันทึกหลังสอบ)": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ที่รุ่นพี่บันทึกหลังสอบ รวบรวมในชุด Super สรุป (@Fukfangfluffy_channel)": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2558 หมวด 2": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2559": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2559 หมวด 2": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2559 หมวด 3": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2560": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2561": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2562": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2563": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2564": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2564 หมวด 2": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2564 หมวด 3": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2565": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2565 หมวด 2": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2565 หมวด 3": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2566 หมวด 2": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2566 หมวด 3": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2567 หมวด 2": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2567 หมวด 3": { kind: 'paper', cohort: null, paper: null },
  "ข้อสอบเก่า VCA ปี 2568 หมวด 2": { kind: 'paper', cohort: null, paper: null },
  "ข้อเขียนที่รุ่นพี่ Vet 85 บันทึกว่าเคยออกในข้อสอบกลางภาค Avian Medicine": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "บันทึกหลังสอบสถานี POA วิชาอายุรศาสตร์และศัลยศาสตร์ม้า (Vet 85)": { kind: 'paper', cohort: 85, paper: 'station' },
  "Aj. Ekasingh Vet 84-86 Final": { kind: 'paper', cohort: [84, 85, 86], paper: 'final' },
  "Aj. Ekasingh Vet 84 Final": { kind: 'paper', cohort: 84, paper: 'final' },
  "Aj. Kamonpan Avian Zoonosis L10-11": { kind: 'paper', cohort: null, paper: null },
  "Aj. Mintra FIQC Vet 83 Midterm": { kind: 'paper', cohort: 83, paper: 'midterm' },
  "Aj. Mintra FIQC Vet 84 Midterm": { kind: 'paper', cohort: 84, paper: 'midterm' },
  "Aj. Mintra FIQC Vet 85 Midterm": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Aj. Nakcha (ณทยา) Vet 83 Final": { kind: 'paper', cohort: 83, paper: 'final' },
  "Aj. Niwat Avian Drug L14": { kind: 'paper', cohort: null, paper: null },
  "Aj. Niwat Avian Drug L14 (essay style)": { kind: 'paper', cohort: null, paper: null },
  "Aj. Sirawit FIQC Vet 85 Midterm": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Aj. Sirawit One Health Vet 85 Midterm": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Aj. Somsak Vet 83 Final": { kind: 'paper', cohort: 83, paper: 'final' },
  "Aj. zoonosis Vet 83 Final": { kind: 'paper', cohort: 83, paper: 'final' },
  "Aquatic Med 3107520 คลังข้อสอบพาร์ทหน่วยงานและองค์กร (Vet 84)": { kind: 'paper', cohort: 84, paper: null },
  "Aquatic Med 3107520 คลังข้อสอบพาร์ทหน่วยงานและองค์กร (Vet 84 และ Vet 85)": { kind: 'paper', cohort: [84, 85], paper: null },
  "Aquatic Med 3107520 คลังข้อสอบพาร์ทหน่วยงานและองค์กร (Vet 85)": { kind: 'paper', cohort: 85, paper: null },
  "Avian Medicine final recall (Vet 85 compilation)": { kind: 'paper', cohort: 85, paper: 'final' }, // its document, Vet 85's avian final summary, says on p.16 that two items Vet 84 sat were cut from Vet 85's paper, which kept 8
  "Avian Medicine matching set, senior compilation marked Final (อ.ณทยา)": { kind: 'paper', cohort: null, paper: 'final' },
  "Avian Medicine Y5 midterm matching recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Clinical Problem Solving (Companion Animal) Y5 midterm paper (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Equine dentistry online test (Vet 81)": { kind: 'paper', cohort: 81, paper: 'quiz' },
  "Equine Med final recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'final' },
  "Equine Med midterm recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Equine Med Parasitology quiz recall (Vet 81)": { kind: 'paper', cohort: 81, paper: 'quiz' },
  "Equine Reproduction กลางภาค Vet 85": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Equine Reproduction midterm recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Equine Reproduction midterm (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Equine Repro mid-term recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "FIQC final recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'final' },
  "Milk Hygiene mid-term recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Milk Hygiene mid-term recall (Vet 85, recurring topic)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Milk Hygiene mid-term recall (Vet 86 compilation)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Rum Hygiene midterm (ข้อสอบจริงมีคะแนนกำกับรายข้อ)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Swine Medicine ไฟนอล Vet 85 บันทึกหลังสอบ ชุดข้อเขียนที่ 1": { kind: 'paper', cohort: 85, paper: 'final' },
  "Swine Medicine ไฟนอล Vet 85 บันทึกหลังสอบ ชุดข้อเขียนที่ 2 ไม่มีเฉลย": { kind: 'paper', cohort: 85, paper: 'final' },
  "Swine Medicine midterm essay recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Swine Medicine midterm, typed paper reproduced (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Vet Prac Rum 2023 (Vet 83)": { kind: 'paper', cohort: 83, paper: null },
  "Vet Prac Rum Final 2025 (Vet 85)": { kind: 'paper', cohort: 85, paper: 'final' },
  "Zoonoses midterm recall (Vet 85)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Zoonoses midterm recall (Vet 85, TJ86)": { kind: 'paper', cohort: 85, paper: 'midterm' },
  "Zoonoses (Vet 85) recalled choice section": { kind: 'paper', cohort: 85, paper: null },
  "Zoonoses (Vet 85) recalled item noted on the coronaviruses slide": { kind: 'paper', cohort: 85, paper: null },
  "Zoonoses (Vet 85) recalled matching section": { kind: 'paper', cohort: 85, paper: null },
  "Zoonoses (Vet 85) recalled short-answer section": { kind: 'paper', cohort: 85, paper: null },
  // legacy rows with no sourceType
  "Biochemistry I 3102113 · Final Examination (Lab) 2022": { kind: 'paper', cohort: null, paper: 'final' },
  "Biochemistry I 3102113 · Lab Midterm 2022": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Biochemistry I 3102113 · Lecture exam recall": { kind: 'paper', cohort: null, paper: null },
  "Biochemistry I 3102113 · Lecture Final 2022": { kind: 'paper', cohort: null, paper: 'final' },
  "COM I Final 86": { kind: 'paper', cohort: null, paper: 'final' },
  "COM II Final 86": { kind: 'paper', cohort: null, paper: 'final' },
  "COM III Final 2019 (Special Prep)": { kind: 'paper', cohort: null, paper: 'final' },
  "COM III Final 86": { kind: 'paper', cohort: null, paper: 'final' },
  "COM II Midterm": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Food Safety Final 86": { kind: 'paper', cohort: null, paper: 'final' },
  "Food Safety Mid 86": { kind: 'paper', cohort: null, paper: 'midterm' },
  "HHM Ruminant Final TJ86": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Final TJ86 (Clinical Fluid Therapy in Cattle)": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Final TJ86 (Piyanat Prasomsri)": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Final TJ86 (Responsible Antimicrobial Selection)": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Final TJ86 (Saranporn Poothong)": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Final TJ86 (Sirirat Wataradee)": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Final TJ86 (Sirirat Wataradee Part III)": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Final TJ86 (Thanasak Boonserm)": { kind: 'paper', cohort: null, paper: 'final' },
  "HHM Ruminant Mid (อาจารย์ชัยเดช)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "HHM Ruminant Mid (อาจารย์ธีรวัฒน์)": { kind: 'paper', cohort: null, paper: 'midterm' },
  "OSCE 26 May 2023 · course 3108517 ฐานสูติกรรม I": { kind: 'paper', cohort: null, paper: 'osce' },
  "OSCE MED past paper · author ปิงปิง · vision-OCR extracted (Phase 3 PoC 2026-05-12)": { kind: 'paper', cohort: null, paper: 'osce' },
  "Past Exam 2021, Part III": { kind: 'paper', cohort: null, paper: null },
  "Poultry Final 2019": { kind: 'paper', cohort: null, paper: 'final' },
  "Poultry Final 86 study compilation": { kind: 'paper', cohort: null, paper: 'final' },
  "Surg Lab Final 85": { kind: 'paper', cohort: null, paper: 'final' },
  "Swine clinical practice past paper · year unknown · SAQ #1": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #10": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #2": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #3": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #4": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #5": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #6": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #7": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #8": { kind: 'paper', cohort: null, paper: null },
  "Swine clinical practice past paper · year unknown · SAQ #9": { kind: 'paper', cohort: null, paper: null },
  "Swine Health Final TJ86": { kind: 'paper', cohort: null, paper: 'final' },
  "Swine Health Final TJ86 อ.พรชลิต": { kind: 'paper', cohort: null, paper: 'final' },
  "Swine Health Final TJ86 อ.สุพจน์": { kind: 'paper', cohort: null, paper: 'final' },
  "Swine Health Final TJ86 อ.อธิภู": { kind: 'paper', cohort: null, paper: 'final' },
  "Swine Herd Mid TJ86": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Swine Herd Mid TJ86 อ.บุญฤทธิ์": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Swine Herd Mid TJ86 อ.เพราพิลาส": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Swine Herd Mid TJ86 อ.รุ่งธรรม": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Swine Herd Mid TJ86 อ.อจิมา": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Swine Herd Mid TJ86 อ.อนุศกุล": { kind: 'paper', cohort: null, paper: 'midterm' },
  "Swine Repro Final 86": { kind: 'paper', cohort: null, paper: 'final' },
  "Swine Repro Mid 86": { kind: 'paper', cohort: null, paper: 'midterm' },
  "TJ86": { kind: 'paper', cohort: null, paper: null },
  "Vet 5 Pathology past paper · pdfplumber extraction": { kind: 'paper', cohort: null, paper: null },
  "Vet 5 Pathology past paper (SK section) · pdfplumber extraction (Phase 3 batch 2026-05-12)": { kind: 'paper', cohort: null, paper: null },
  "Vet 5 Small Animal Repro practicum past paper · pdfplumber extraction": { kind: 'paper', cohort: null, paper: null },
  "Vet 80 past paper · Vet 83 update commentary": { kind: 'paper', cohort: 80, paper: null },
  "Vet 81 Animal Repro Clinic (canine content)": { kind: 'paper', cohort: 81, paper: null },
  "Vet 81 Animal Repro Clinic (canine/feline content)": { kind: 'paper', cohort: 81, paper: null },
  "Vet 81 Animal Repro Clinic (canine/feline content) · Vet 83 update tags 30% direct match": { kind: 'paper', cohort: 81, paper: null },
  "Vet 81 Animal Repro Clinic (canine/feline content) · Vet 83 update tags 30% direct match · examiner = พี่นุ่น": { kind: 'paper', cohort: 81, paper: null },
  "Vet 81 Animal Repro Clinic (feline content)": { kind: 'paper', cohort: 81, paper: null },
  "Vet 81 Patho prac final · cross-validated by พี่ใหม่ Vet 81 update": { kind: 'paper', cohort: 81, paper: 'final' },
  "VET84 ER Q13": { kind: 'paper', cohort: 84, paper: null },
  "VET84 ER Q14": { kind: 'paper', cohort: 84, paper: null },
  "VET84 ER Q15": { kind: 'paper', cohort: 84, paper: null },
  "VET84 ER Q2": { kind: 'paper', cohort: 84, paper: null },
  "VET84 ER Q3": { kind: 'paper', cohort: 84, paper: null },
  "VET84 ER Q7-9": { kind: 'paper', cohort: 84, paper: null },
  "Veterinary Developmental Anatomy Final (3101102), 25/5/65": { kind: 'paper', cohort: null, paper: 'final' },
  "Vet Imaging Final 86": { kind: 'paper', cohort: null, paper: 'final' },
  "Vet Imaging Final 86 — Lab": { kind: 'paper', cohort: null, paper: 'final' },

  // ── aligned: Written from exam guidance a cohort marked, not from a paper ──
  // rows that carry a sourceType
  "จุดที่รุ่นพี่บันทึกว่าออกสอบปลายภาค FIQC": { kind: 'aligned' },
  // FIQC final: points a senior highlighted, starred or underlined on their copy of a deck, with no exam word beside it.
  "Food Industry QC final จุดที่รุ่นพี่มาร์คในสไลด์": { kind: 'aligned' },
  "จุดที่รุ่นพี่บันทึกว่าออกสอบในโน้ต Aquatic Med": { kind: 'aligned' },
  "ควิซในคาบ Aquatic Med ของ Vet 83": { kind: 'aligned' },
  "ควิซทบทวนที่ Vet 83 แต่งเอง": { kind: 'aligned' },
  // Aquatic Med final 2569, class LINE 20 Oct and 20 Nov 2026: the format and guidance the cohort relayed for
  // อ.นันทริกา's part (the deck's last two pages) and รศ.ภัทรพล's (drug calculation, ไร่ and งาน), and the
  // chlorine quiz set in the 6 Oct shrimp class. Guidance and a class quiz, not a paper.
  "แนวข้อสอบ Aquatic Med ปลายภาค 2569 ที่รุ่นแจ้งในกลุ่มไลน์ชั้นปี: ห้าหลักคิดและคำถามทบทวนท้ายคาบ Aquarium Management": { kind: 'aligned' },
  "แนวข้อสอบ Aquatic Med ปลายภาค 2569 ที่รุ่นแจ้งในกลุ่มไลน์ชั้นปี: โจทย์คำนวณการใช้ยาและหน่วยไร่ งาน": { kind: 'aligned' },
  "ควิซในคาบ Aquatic Med ของ Vet 86 เรื่องโรคกุ้ง": { kind: 'aligned' },
  "ควิซวิชาอื่นที่รุ่นพี่แปะไว้ในสรุปปลายภาค One Health": { kind: 'aligned' },
  // Points a senior starred or wrote "ออก" beside in their own One Health final summary or slide copy (Vet 85, the
  // Vet 83 summary and Vet 82 review kept by Vet 84, Vet 84's starred 2567 waste deck). A mark, not a paper.
  "One Health final: จุดที่รุ่นพี่ติดดาวหรือเขียนว่าออกในสรุปและสไลด์ของตน": { kind: 'aligned' },
  // Highlights and notes in the Vet 86 class's own One Health final summary (the 24 Nov 2026 copy). A mark, not a paper.
  "One Health final: จุดที่สรุปปลายภาคของรุ่น Vet 86 ไฮไลต์หรือจดโน้ตไว้": { kind: 'aligned' },
  "Equine Med & Surg POA practice case (Vet 84 class session)": { kind: 'aligned' },
  "Swine Medicine final จุดที่รุ่นพี่มาร์คว่าเคยออก": { kind: 'aligned' },
  "Swine Medicine final จุดที่รุ่นพี่มาร์คในสไลด์": { kind: 'aligned' },
  // Avian Medicine final: points a senior marked (star, red pen, highlight, a fact list headed ออกสอบ) on final topics
  // that no question asked yet (finals gap pass, 16 Nov 2026). A mark, not a paper.
  "Avian Medicine final จุดที่รุ่นพี่มาร์คว่าเคยออก": { kind: 'aligned' },
  "Avian Medicine final จุดที่รุ่นพี่มาร์คในสไลด์หรือสรุป": { kind: 'aligned' },
  // Milk & Meat and Epidemiology finals: questions written from the points seniors marked (5.190.0 marks pass).
  "Milk Hygiene & Meat Inspection final จุดที่รุ่นพี่มาร์คว่าเคยออก": { kind: 'aligned' },
  "Milk Hygiene & Meat Inspection final จุดที่รุ่นพี่มาร์คในสไลด์": { kind: 'aligned' },
  "Veterinary Epidemiology final จุดที่รุ่นพี่มาร์คว่าเคยออก": { kind: 'aligned' },
  "Veterinary Epidemiology final จุดที่รุ่นพี่มาร์คในสไลด์": { kind: 'aligned' },
  // Filed as papers until 2026-10-28. Their rows cite "Equine Repro Final (Vet 85)" pp. 3-5, the
  // document 21 "study summary" rows cite, and no page names the paper they sat on; one explanation
  // opens "สรุปเน้นว่า". Under-claimed to band 1 until the document itself shows a sat paper.
  "Equine Repro (Vet 85) recalled exam point": { kind: 'aligned' },
  "Equine Repro (Vet 85) reconstructed case set": { kind: 'aligned' },
  "จุดที่รุ่นพี่ Vet 85 ทำเครื่องหมายว่าข้อสอบใช้ชื่อโรคในสรุปสรุป": { kind: 'aligned' },
  "แนวข้อเขียนที่รุ่นพี่ Vet 85 คัดมาจากสรุปรุ่นก่อนหน้าและบันทึกว่าอาจารย์สอนเน้น": { kind: 'aligned' },
  "แนวข้อเขียนที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป Avian Medicine": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นก่อนหน้าบันทึกไว้จากวิชา One Health in Veterinary Public Health": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป หมวดการตรวจ Mycoplasma": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป หมวดยาสำหรับ Mycoplasma": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป หมวดวัคซีน infectious coryza": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป หมวดวัคซีน Mycoplasma": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป หมวดอาการของ MS": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป หมวด Mycoplasma": { kind: 'aligned' },
  "แนวข้อสอบที่รุ่นพี่ Vet 85 บันทึกไว้ในสรุปสรุป Avian Medicine": { kind: 'aligned' },
  "อิงแนวข้อสอบ": { kind: 'aligned' },
  // Swine Med Mid 86.pdf p.2 records that the Vet 85 paper had two items from อ.อธิภู and no
  // nervous-system item (TJ86 item 3 agrees); these seven were built from the CNS answer a
  // senior prepared on p.4, and were filed under the essay-recall origin until 23 ก.ย. 2569.
  "อิงแนวข้อสอบ จากคำตอบเรื่องโรคระบบประสาทที่รุ่นพี่ Vet 85 เตรียมไว้ ข้อนี้ไม่ได้ออกในรอบของรุ่นนั้น": { kind: 'aligned' },
  "อิงแนวข้อสอบกลางภาครุ่นพี่": { kind: 'aligned' },
  "Equine Sx concept (Vet 85) margin marks bandage extents as a recurring exam item": { kind: 'aligned' },
  "Equine Sx concept (Vet 85) margin marks bandaging as a recurring VCA item": { kind: 'aligned' },
  "Equine Sx concept (Vet 85) margin marks this bandage as a recurring exam item": { kind: 'aligned' },
  "Equine Sx concept (Vet 85) margin notes Robert Jones as the usual VCA item": { kind: 'aligned' },
  // Vet 85 drew a star beside single statements in their copy of the 2568 dermatology deck, and their final summary
  // (p. 6) says the dermatology and surgery points were added in the starred slides. A mark, not a paper.
  "Equine Dermatology (Vet 85) stars this point; their summary of the paper refers to the starred slides": { kind: 'aligned' },
  "Equine Sx concept (Vet 85) stars this point; their summary of the paper refers to the starred slides": { kind: 'aligned' },
  // Highlights, underlines, stars and red pen on Vet 84's own copies of the 2567 Equine decks; a mark, not a paper.
  "Equine Med & Surg (Vet 84) marked this point on their copy of the lecture slides": { kind: 'aligned' },
  // Highlights, underlines and stars on Vet 84's own copies of the 2567 One Health decks; a mark, not a paper.
  "One Health final: จุดที่รุ่นพี่ Vet 84 ไฮไลต์ ขีดเส้นใต้ หรือติดดาวในสไลด์ของตน": { kind: 'aligned' },
  // Equine Repro final marked points (5.254.0): a star, asterisk, underline or highlight on a senior's copy of a
  // final-topic deck or summary (Vet 84 annotated decks, the starred K1-4 mind maps, the Vet 81, 83 and 85
  // summaries). A mark, not a paper.
  "Equine Repro final: จุดที่รุ่นพี่ติดดาว ขีดเส้นใต้ หรือไฮไลต์ในสไลด์และสรุปของตน": { kind: 'aligned' },
  // Zoonoses final marked points (5.247.0). "ว่าเคยออก": a mark whose own legend ties it to a cohort's paper (the
  // Vet 84 bacterial map's "ออกสอบ 84" stars, the Vet 83 notebook's "สอบ vet 83" stars and Vet 84's red stars on it,
  // Vet 85's post-exam pink notes). "ในสไลด์หรือสรุป": a star, asterisk or "!!!" in a senior's deck or summary with
  // no such legend. Neither is a paper; the paper is never named because the marks sit in midterm and final folders.
  "Zoonoses จุดที่รุ่นพี่มาร์คว่าเคยออก": { kind: 'aligned' },
  "Zoonoses จุดที่รุ่นพี่มาร์คในสไลด์หรือสรุป": { kind: 'aligned' },

  // ── source-doc: Names the document the question was written from ──
  // rows that carry a sourceType
  "เขียนขึ้นจากสรุปเคส SFTS ที่เพชรบูรณ์ในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากสรุประบบเฝ้าระวังในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากสรุประบาดวิทยาในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากสรุปโรคติดต่ออันตรายในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากสรุปสถานการณ์ rabies ในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากสรุป bacterial zoonosis ในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากสรุป prion ในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ One Health ปี 2569 เรื่อง import risk assessment": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ One Health ปี 2569 เรื่อง antimicrobial resistance": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ One Health ปี 2569 เรื่อง environmental health risks I": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ One Health ปี 2569 เรื่อง environmental health risks II": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ One Health ปี 2569 เรื่อง food and feed GMOs": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ One Health ปี 2569 เรื่อง livestock waste management": { kind: 'source-doc' },
  // The 2569 final practice sets of Equine Repro, FIQC and Veterinary Epidemiology, filed 29 Nov 2026: items written
  // from this year's slides and recordings, and the module quizzes on the Epidemiology course dashboard that the
  // lecturer told the class to review.
  "เขียนขึ้นจากเลคเชอร์ Equine Reproduction ปี 2569 เรื่อง endometritis in mare": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Reproduction ปี 2569 เรื่อง male reproductive organ functions": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Reproduction ปี 2569 เรื่อง artificial insemination": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Reproduction ปี 2569 เรื่อง infertility problems in stallions": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Reproduction ปี 2569 เรื่อง equine reproductive surgery": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Reproduction ปี 2569 เรื่อง pregnancy, parturition and the neonatal foal": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ FIQC ปี 2569 เรื่อง HACCP for livestock": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ FIQC ปี 2569 เรื่อง livestock product standards for export": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ FIQC ปี 2569 เรื่อง quality control of aquatic animal products": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง basic concepts of epidemiology": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง disease prevention, control and eradication": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง government policy on disease control": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง disease transmission": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง causation and association": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง sample size determination": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง applied statistics": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง measurement of disease frequency": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง diagnostic and screening tests": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง agreement of tests": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง study designs": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง animal disease surveillance": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง outbreak investigation": { kind: 'source-doc' },
  "ควิซท้ายโมดูลบนแดชบอร์ดรายวิชา Epidemiology ปี 2569": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Zoonoses ปี 2569 เรื่อง epidemiological approach to zoonoses": { kind: 'source-doc' },
  "เขียนขึ้นจากสรุป SRRT ในเอกสาร Vet 85": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ angiostrongylosis (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ animal rabies in Thailand (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ coronaviruses (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ Ebola virus (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ emerging zoonotic diseases and wildlife (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ hantaviruses (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ henipaviruses (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ towards a rabies-free Thailand (Vet 85)": { kind: 'source-doc' },
  "เขียนขึ้นจากสไลด์ wildlife rabies in Thailand (Vet 85)": { kind: 'source-doc' },
  "เขียนจากกล่องค่าเฝ้าระวังวิสัญญีในเอกสารของรุ่นพี่ Vet 85": { kind: 'source-doc' },
  "เขียนจากคาบเรียนเคสจริงที่รุ่นพี่ Vet 85 จดไว้": { kind: 'source-doc' },
  "เขียนจากตารางแยกสาเหตุ head shaking ในเอกสารของรุ่นพี่ Vet 85": { kind: 'source-doc' },
  "เขียนจากโน้ตสรุป Avian Medicine ของรุ่นพี่ Vet 85": { kind: 'source-doc' },
  "เขียนจากสรุปจักษุวิทยาม้าของรุ่นพี่ Vet 85": { kind: 'source-doc' },
  "เขียนจากสไลด์ Equine respiratory diseases ที่รุ่นพี่ Vet 85 จดกำกับ": { kind: 'source-doc' },
  "แต่งจากสรุป Milk Hygiene (Vet 85)": { kind: 'source-doc' },
  "แต่งจากสรุป Zoonoses mid ของรุ่น Vet 85": { kind: 'source-doc' },
  "เรียบเรียงจากตัวอย่างการคำนวณในโน้ต Aquatic Med 3107520 (สรุป Vet 85)": { kind: 'source-doc' },
  "เรียบเรียงจากโน้ตเลกเชอร์ Aquatic Med 3107520 (สรุป Vet 85)": { kind: 'source-doc' },
  "เรียบเรียงจากสไลด์บรรยาย Aquatic Med 3107520 (สรุป Vet 85)": { kind: 'source-doc' },
  "เรียบเรียงจากเอกสารสรุป One Health final ของรุ่นก่อนหน้า": { kind: 'source-doc' },
  "Avian Medicine final study notes (Vet 85 compilation)": { kind: 'source-doc' },
  "Equine Repro (Vet 85) study summary": { kind: 'source-doc' },
  "Equine Sx concept deck (Vet 85 annotated slides)": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Medicine ปี 2569 เรื่อง infectious diseases and biosecurity": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Medicine ปี 2569 เรื่อง pythiosis": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Avian Medicine ปี 2569 เรื่อง histomoniasis": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Avian Medicine ปี 2569 เรื่อง Riemerella anatipestifer infection": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Avian Medicine ปี 2569 เรื่อง serology interpretation": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง The Future Veterinarian": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง Module 1 Diagnostic Tools": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Epidemiology ปี 2569 เรื่อง Agreement of test": { kind: 'source-doc' },
  "เขียนขึ้นจากเอกสาร Epidemiology ปี 2569 เรื่อง Module 2 Planning studies, sampling and sample size": { kind: 'source-doc' },
  "เขียนขึ้นจากเอกสาร Epidemiology ปี 2569 เรื่อง Module 3 Outbreak investigation": { kind: 'source-doc' },
  "เขียนขึ้นจากเอกสาร Epidemiology ปี 2569 เรื่อง Course Map": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Medicine ปี 2568 เรื่อง pathological conditions of the equine foot": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Equine Medicine ปี 2568 เรื่อง tendon and ligament injuries and treatment": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Swine Medicine ปี 2569 เรื่อง trichinosis": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Swine Medicine ปี 2569 เรื่อง trypanosomiasis": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Swine Medicine ปี 2569 เรื่อง epidemic disease control and diagnostic approach": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Aquatic Animal Medicine ปี 2569 เรื่อง aquatic toxicology": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Aquatic Animal Medicine ปี 2569 เรื่อง aquarium management and medicine": { kind: 'source-doc' },
  "เขียนขึ้นจากเลคเชอร์ Aquatic Animal Medicine ปี 2569 เรื่อง biosecurity and disease control in aquaculture": { kind: 'source-doc' },
  "FIQC final study notes (Vet 85)": { kind: 'source-doc' },
  "Swine Medicine bacterial respiratory lecture slides (Vet 85 notes)": { kind: 'source-doc' },
  "Swine Medicine midterm study notes, author-added lesion list (Vet 85)": { kind: 'source-doc' },
  // legacy rows with no sourceType
  "Kim TJ86": { kind: 'source-doc' },
  "OSCE 14 May 2025 · course 3107525/3108517 ภาคปลาย 2567 · station prep doc": { kind: 'source-doc' },
  "Record Analysis อ.รุ่งธรรม": { kind: 'source-doc' },
  "Udder Health อ.ศิริรัตน์": { kind: 'source-doc' },

  // ── mock: A practice mock ──
  // legacy rows with no sourceType
  "Mock 1 Part I": { kind: 'mock' },
  "Mock 1 Part II": { kind: 'mock' },
  "Mock 2 Part I": { kind: 'mock' },
  "Mock 2 Part II": { kind: 'mock' },
  "Mock 3 Part I": { kind: 'mock' },
  "Mock 3 Part II": { kind: 'mock' },
  "Mock 4 Part II (Original)": { kind: 'mock' },
  "Mock 4 Part I (Original)": { kind: 'mock' },
});

/** The filed entry for an examOrigin string, or null when it has none. */
export function originEntry(origin) {
  if (typeof origin !== 'string' || !origin) return null;
  return Object.hasOwn(EXAM_ORIGINS, origin) ? EXAM_ORIGINS[origin] : null;
}
