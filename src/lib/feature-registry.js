// ============================================================
// feature-registry.js — single source of truth for app features
// ============================================================
// One list → consumed by BOTH:
//   • HomeView      — renders the feature grid grouped by category
//   • CommandPalette — fuzzy-search "Quick Actions" section
//
// Why a registry (2026-05-31): features had sprawled to ~30 entry
// points scattered across 6 surfaces (mode cards, a "เครื่องมือปีX"
// row, social cards, footer links, a floating tools button, ⌘K) with no
// shared categorization. Palm: "พอวิชาเยอะ เริ่มรก จัดเป็นหมวดหมู่".
// Adding a feature in two hand-synced places drifted (⌘K was missing
// 7 navigable features). Now: add ONE entry here → it appears on the
// home grid AND in search, in the right category, automatically.
//
// Each entry is PURE DATA. How to invoke is described by `invoke`,
// which each consumer interprets with a tiny dispatcher (so the
// registry stays serializable / testable and doesn't capture React
// setState closures):
//
//   invoke shapes:
//     { kind: 'view',     view: 'dashboard' }              setView(view)
//       An optional `intent` on a view invoke is stashed for the destination to
//       read once (see rememberViewIntent below). It exists because several
//       features share one landing screen: สรุปบทเรียน and ฝึกตามวิชา both open
//       the subject picker, and without the intent the reading entry described
//       and behaved like the practice one.
//     { kind: 'practice', mode, subject, practiceMode,     start a config flow
//                         numQuestions?, useTimer?, timePerQ? }
//     { kind: 'event',    event: 'vmx-open-vetcalc' }      window event (calc)
//     { kind: 'sketch' }                                   onSketch() callback
//     { kind: 'voice' }                                    open voice overlay
//
// Flags:
//   auth: true            → only meaningful when signed in
//   hideOnScaffold: true  → hide on scaffold (no-Q) years
//   needsTopics: true     → hide on years whose curriculum has no topics
//   years: [4]            → only meaningful for the listed curriculum years
//   primary: true         → big hero card on home (the 3 study modes)
//
// Categories (Palm's 2026-10-11 feedback: group by what the student is
// trying to do — เรียน / ปรับแต่งการเรียน / ความคืบหน้า / สังคม&เกม /
// เสริมสมาธิ — not by which code module owns a feature). The 3 PRIMARY
// study modes stay hero cards, so FeatureMenu filters them out inside each
// group. No group is skipped, and a group left empty renders nothing.
//   practice  📝 ฝึก & สอบ
//   learn     📚 เรียน & ทบทวน
//   tune      🎚 ปรับแต่งการเรียน (แก้ข้อสอบเอง เสียงพากย์ การ์ด)
//   progress  📊 ความคืบหน้า
//   social    🎮 สังคม & เกม
//   focus     🧘 พักใจ & โฟกัส
//   tools     🛠 เครื่องมือ & อื่นๆ
// ============================================================

// Feature flags — a one-line rollback for a feature. An entry with
// `flag: 'X'` is hidden from home + ⌘K when FEATURE_FLAGS.X === false, and the
// readers that check the flag (the question's wiki link, the notes and results
// links) hide their way in. Its /app route still opens (src/lib/view-route.js).
import { SUBJECTS_BY_YEAR } from '../data/curriculum.js';
import { familyMember } from './family/family.js';

export const FEATURE_FLAGS = {
  VETWIKI_ENABLED: true,
};

export const IMAGING_PRO_URL = 'https://imaging.cuvetsmo.com';
// The statistics workspace is its own app on its own origin; the palette opens it in the same tab, as
// it does Imaging Pro (window.location.assign).
export const RESEARCH_STUDIO_URL = familyMember('research').url.replace(/\/$/, '');

// The other VetMock sites take their name and sentence from the one family list (family/family.js),
// so the palette, the home grid and every site say the same thing. Each opens in the same tab and
// carries the theme on screen (crossingHref, applied by the dispatchers).
const fromFamily = (id) => { const m = familyMember(id); return { label: m.name, labelEn: m.name, hint: m.th, url: m.url.replace(/\/$/, '') }; };
const VCA = fromFamily('vca');
const TUTOR = fromFamily('ai');
const RESEARCH = fromFamily('research');

export const FEATURE_CATEGORIES = [
  { id: 'practice', label: 'ฝึก & สอบ',          labelEn: 'Practice & Exam',  icon: '📝' },
  { id: 'learn',    label: 'เรียน & ทบทวน',       labelEn: 'Learn & Review',   icon: '📚' },
  { id: 'tune',     label: 'ปรับแต่งการเรียน',      labelEn: 'Tune your study',  icon: '🎚' },
  { id: 'progress', label: 'ความคืบหน้า',         labelEn: 'Progress',         icon: '📊' },
  { id: 'social',   label: 'สังคม & เกม',         labelEn: 'Social & Games',   icon: '🎮' },
  { id: 'focus',    label: 'พักใจ & โฟกัส',       labelEn: 'Rest & Focus',     icon: '🧘' },
  { id: 'tools',    label: 'เครื่องมือ & อื่นๆ',     labelEn: 'Tools & More',     icon: '🛠' },
];

export const FEATURES = [
  // ── 📝 Practice & Exam ───────────────────────────────────
  {
    id: 'quick-practice', category: 'practice', primary: true,
    label: 'ฝึกข้อสอบ', labelEn: 'Quick Practice', icon: '📝',
    hint: 'สุ่มข้อทุกวิชา 5-50 ข้อ',
    kw: 'quick practice ฝึก สุ่ม random ซ้อม ทำข้อ ข้อสอบ โจทย์ แบบฝึกหัด',
    hideOnScaffold: true,
    invoke: { kind: 'practice', mode: 'quick', subject: 'all', practiceMode: 'all' },
  },
  {
    id: 'exam-mode', category: 'practice', primary: true,
    label: 'โหมดสอบ', labelEn: 'Exam Mode', icon: '🎓',
    // Exam mode runs ONE clock for the whole set (useExamSession's
    // sessionBudget, pinned by tests/e2e/exam-clock.spec.js): moving back or
    // jumping does not refill time, and time up submits the set. The hint
    // states the total; the config screen says what each clock does.
    hint: '50 ข้อ จับเวลารวม 50 นาที',
    kw: 'exam mode สอบ จับเวลา timed mock ข้อละ 60 วิ',
    hideOnScaffold: true,
    invoke: { kind: 'practice', mode: 'exam', subject: 'all', practiceMode: 'all', numQuestions: 50, useTimer: true, timePerQ: 60 },
  },
  {
    id: 'sr-session', category: 'practice', primary: true,
    label: 'ทบทวนตามรอบ', labelEn: 'Spaced Repetition', icon: '🧠',
    hint: 'ข้อที่ผิดซ้ำจะกลับมาตามรอบที่เหมาะสม',
    kw: 'sr spaced repetition anki flashcard ทบทวน review จำ ข้อที่ผิด ข้อผิด ทำผิด',
    invoke: { kind: 'view', view: 'sr-session' },
  },
  {
    id: 'panic-mode', category: 'practice',
    label: 'ทบทวนเร่งด่วน', labelEn: 'Panic Mode', icon: '⏱️',
    hint: 'จัดชุดข้อสำคัญให้พอดีกับเวลา 30 นาที',
    kw: 'panic mode cram เร่งด่วน พรุ่งนี้สอบ 15 30 60 นาที high yield',
    hideOnScaffold: true,
    invoke: { kind: 'panic', timeKey: '30' },
  },
  {
    id: 'race', category: 'social',
    label: 'แข่งกับเพื่อน', labelEn: 'Race with friends', icon: '🏁',
    hint: 'แข่งทำข้อสอบกับเพื่อน',
    kw: 'race แข่ง เพื่อน multiplayer compete versus',
    auth: true,
    invoke: { kind: 'view', view: 'race' },
  },
  {
    id: 'review-queue', category: 'practice',
    label: 'คิวรอตรวจ', labelEn: 'Review Queue', icon: '📋',
    hint: 'คิวข้อที่ขอให้ตรวจ',
    kw: 'review queue คิว ตรวจ moderate รอตรวจ',
    auth: true,
    invoke: { kind: 'view', view: 'review-queue' },
  },

  // ── 📚 Learn & Review ────────────────────────────────────
  // Reading entry points lead the shared list, so the four-card Home
  // preview exposes the shelf and notes before specialist destinations.
  {
    id: 'library', category: 'learn',
    label: 'คลังเอกสาร', labelEn: 'Study library', icon: '📚',
    hint: 'อ่านเอกสารในคลัง หรือเปิด PDF ของตัวเองแล้วจด',
    kw: 'library คลัง เอกสาร textbook ตำรา handout สไลด์ slide pdf โหลด download อ่าน ชีท ชีต เลคเชอร์',
    invoke: { kind: 'view', view: 'library' },
  },

  {
    id: 'notes', category: 'learn',
    label: 'สรุปบทเรียน', labelEn: 'Lecture notes', icon: '📓',
    hint: 'สรุปจากสไลด์พร้อมแหล่งอ้างอิง เลือกวิชาก่อน',
    kw: 'notes สรุป โน้ต อ่าน slide สไลด์ lecture เลคเชอร์ ชีท ชีต',
    // The intent to READ has to survive the subject picker. Without it the next
    // two screens described practice ("สุ่มข้อสอบตามจำนวนที่เลือก") and opened
    // on the practice-by-topic tab, so someone who chose สรุปบทเรียน was walked
    // into the exam flow and had to find the reading buttons themselves.
    invoke: { kind: 'view', view: 'subject-select', intent: 'notes' },
  },
  {
    id: 'videos', category: 'learn',
    label: 'คลิปย้อนหลัง', labelEn: 'Video summaries', icon: '🎬',
    hint: 'สรุปคลิปและเพลย์ลิสต์ YouTube',
    kw: 'video คลิป ย้อนหลัง summary สรุป youtube playlist',
    invoke: { kind: 'view', view: 'videos' },
  },
  {
    // VetWiki — governed knowledge with traceable sources. Flagged so it's a
    // one-line rollback: set VETWIKI_ENABLED=false to hide it from home + ⌘K.
    id: 'vetwiki', category: 'learn',
    label: 'VetWiki', labelEn: 'VetWiki', icon: '🧬',
    hint: 'คลังความรู้ที่ตรวจสอบได้, บอกที่มาของทุกหัวข้อ',
    kw: 'vetwiki wiki วิกิ บทความ ความรู้ knowledge อ้างอิง source ตรวจสอบ verified rabies พิษสุนัขบ้า',
    flag: 'VETWIKI_ENABLED',
    invoke: { kind: 'view', view: 'knowledge' },
  },
  {
    id: 'atlas', category: 'learn',
    label: 'Atlas สัตว์', labelEn: 'Veterinary Atlas', icon: '🦴',
    hint: 'สำรวจโครงกระดูกและอวัยวะ 3D พร้อมขอบเขตและที่มา',
    kw: 'atlas anatomy กายวิภาค กระดูก skeleton skull 3d สุนัข canine ม้า equine เปรียบเทียบ',
    invoke: { kind: 'view', view: 'atlas' },
  },
  {
    id: 'tissues', category: 'learn',
    label: 'คลังภาพแล็บ', labelEn: 'Lab pictures', icon: '🔬',
    hint: 'ภาพเนื้อเยื่อ เชื้อ รอยโรค และอวัยวะจริง พร้อมจุดสังเกตและเกมทายชื่อ',
    kw: 'คลังภาพเนื้อเยื่อ microbiology parasitology จุลชีววิทยา ปรสิต แบคทีเรีย เชื้อรา ไวรัส โปรโตซัว bacteria fungi virus protozoa parasite gram stain biochemical test colony histology histo เนื้อเยื่อ จุลกายวิภาค สไลด์ slide กล้องจุลทรรศน์ microscope ภาพ รูป epithelium ทายชื่อ pathology รอยโรค อวัยวะจริง specimen',
    invoke: { kind: 'view', view: 'tissues' },
  },
  {
    id: 'faculty', category: 'learn',
    label: 'อาจารย์ผู้สอน', labelEn: 'Faculty index', icon: '👨‍🏫',
    hint: 'รวมโปรไฟล์อาจารย์ + งานวิจัย',
    kw: 'faculty instructor อาจารย์ ผู้สอน lecturer professor วิจัย',
    invoke: { kind: 'view', view: 'faculty' },
  },
  {
    id: 'reading-checklist', category: 'learn',
    label: 'รายการอ่าน', labelEn: 'Reading Checklist', icon: '📖',
    hint: 'เช็กหัวข้อที่อ่านแล้ว',
    kw: 'reading checklist อ่าน หัวข้อ เช็ก progress',
    // Not hideOnScaffold: that flag tracks questions, and a reading checklist
    // is built from curriculum topics. Year 2 carries 386 topics and no
    // questions, so questions are the wrong thing to gate it on.
    needsTopics: true,
    invoke: { kind: 'view', view: 'reading-checklist' },
  },
  {
    id: 'schedule', category: 'learn',
    label: 'ตารางเรียน & สอบ', labelEn: 'Class & exam schedule', icon: '📅',
    hint: 'ตารางเรียน ตารางสอบ และนับถอยหลังวันสอบ',
    kw: 'schedule class exam ตาราง เรียน สอบ countdown ปฏิทิน calendar ตารางสอบ ตารางเรียน วันสอบ กลางภาค ปลายภาค midterm final',
    hideOnScaffold: true,
    invoke: { kind: 'view', view: 'schedule' },
  },
  {
    // `rail: false` — a lesson is content, not a destination. This is one
    // module of one year-5 subject, so it lives on that subject's page
    // (src/data/lessons.js) and stays out of a rail that every year sees.
    // The entry remains so the command palette can still find it by name.
    id: 'bench', category: 'learn', rail: false, years: [5],
    label: 'ระบาดวิทยา Module 5', labelEn: 'Epidemiology Module 5', icon: '🎯',
    hint: 'สัตวแพทย์ในวันข้างหน้า บทเรียนพร้อมโจทย์ 22 ข้อ และโต๊ะทดลองผลตรวจ',
    kw: 'bench screening ppv npv sensitivity specificity prevalence ระบาดวิทยา epidemiology module 5 ความชุก ความไว ความจำเพาะ คัดกรอง ผลบวก ผลบวกลวง 2x2 amr one health big data ai อนาคต สัตวแพทย์',
    invoke: { kind: 'view', view: 'bench' },
  },
  {
    // The back-office. Only the account listed in admin_users sees it, and
    // the database (not this flag) is what refuses everyone else.
    id: 'admin', category: 'tools', rail: false, adminOnly: true,
    label: 'หลังบ้าน', labelEn: 'Back office', icon: '🗝️',
    hint: 'สถิติทั้งหมด และโจทย์ที่คนผิดบ่อย เห็นได้เฉพาะผู้ดูแล',
    kw: 'admin หลังบ้าน backoffice stats สถิติ ผู้ดูแล',
    invoke: { kind: 'view', view: 'admin' },
  },
  {
    id: 'pinboard', category: 'learn',
    label: 'กระดานทบทวน', labelEn: 'Pinboard', icon: '📌',
    hint: 'รวมข้อและบันทึกที่เก็บไว้',
    kw: 'pinboard pin หมุด รวบรวม board collect saved',
    invoke: { kind: 'view', view: 'pinboard' },
  },
  {
    // The external-document reader is the library's second tab. This entry
    // is how the palette finds it by the words students search with; the
    // rail already has the library itself.
    id: 'external-docs', category: 'learn', rail: false,
    label: 'เอกสารภายนอก', labelEn: 'External docs', icon: '🔗',
    hint: 'อ่านเอกสารและชีตของ Google ที่แชร์เป็นลิงก์ ในแอป',
    kw: 'external docs notion google doc docs sheet sheets drive เอกสารภายนอก ลิงก์ link วาง paste เชื่อมบัญชี',
    invoke: { kind: 'view', view: 'library', intent: 'external' },
  },

  // ── 📊 Progress ──────────────────────────────────────────
  {
    id: 'dashboard', category: 'progress',
    label: 'ความคืบหน้า', labelEn: 'Progress', icon: '📊',
    hint: 'สถิติ จุดอ่อน และสำรองข้อมูล',
    kw: 'dashboard stats สถิติ analytics จุดอ่อน weak backup',
    invoke: { kind: 'view', view: 'dashboard' },
  },
  {
    id: 'scores', category: 'progress',
    label: 'สัดส่วนคะแนนรายวิชา', labelEn: 'Course score weights', icon: '🏆',
    hint: 'โครงสร้างคะแนน ปี 4 เทอม 2',
    kw: 'score คะแนน weight เกรด สัดส่วน โครงสร้าง รายวิชา',
    hideOnScaffold: true,
    years: [4],
    invoke: { kind: 'view', view: 'scores' },
  },
  {
    id: 'leaderboard-global', category: 'progress',
    label: 'อันดับคะแนน', labelEn: 'Global leaderboard', icon: '🥇',
    hint: 'อันดับคะแนนรวม',
    kw: 'leaderboard อันดับ ranking คะแนนรวม แข่ง top',
    auth: true,
    invoke: { kind: 'view', view: 'leaderboard-global' },
  },
  {
    id: 'phase-wrapped', category: 'progress',
    label: 'สรุปช่วงสอบ', labelEn: 'Phase Wrapped', icon: '🎉',
    hint: 'สรุปการเรียนตลอดช่วงสอบ',
    kw: 'wrapped phase summary สรุป recap year-in-review เทอม สอบจบ',
    invoke: { kind: 'view', view: 'phase-wrapped' },
  },

  // ── 🛠 Tools & More ──────────────────────────────────────
  {
    id: 'vetcalc', category: 'tools', fab: true,
    label: 'เครื่องคิดเลข', labelEn: 'Vet Calculator', icon: '🧮',
    hint: 'ขนาดยา สารน้ำ พลังงาน',
    kw: 'calculator เครื่องคิดเลข rer fluid cri dose ขนาดยา คำนวณ คำนวณยา ยา',
    invoke: { kind: 'event', event: 'vmx-open-vetcalc' },
  },
  {
    id: 'sketch', category: 'tools', fab: true,
    label: 'กระดานวาด', labelEn: 'Sketchpad', icon: '🎨',
    hint: 'วาดภาพหรือแผนผังเอง',
    kw: 'sketch กระดาน วาด draw diagram จด วาดรูป',
    invoke: { kind: 'sketch' },
  },
  {
    id: 'lab', category: 'tools', fab: true,
    label: 'Imaging Practical', labelEn: 'VetMock Imaging Practical', icon: '🔬',
    hint: 'อ่านฟิล์ม วัดข้อสะโพกและหัวใจ',
    kw: 'lab practical imaging dicom norberg vhs xray x-ray เอกซเรย์ ฟิล์ม รังสี ภาพ ฝึกอ่าน ง่าย',
    invoke: { kind: 'view', view: 'lab' },
  },
  {
    id: 'imaging-pro', category: 'tools',
    label: 'Imaging Pro', labelEn: 'CUVETSMO Imaging Pro', icon: '🩻',
    hint: 'เครื่องมือ imaging เต็มรูปแบบ สำหรับ workflow ขั้นสูง',
    kw: 'cuvetsmo imaging pro dicom workstation advanced เครื่องมือ เต็ม ขั้นสูง',
    invoke: { kind: 'external', url: IMAGING_PRO_URL },
  },
  {
    id: 'research-studio', category: 'tools',
    label: RESEARCH.label, labelEn: RESEARCH.labelEn, icon: '📊',
    hint: RESEARCH.hint,
    kw: 'research studio spss openepi epi info winepiscope epitools สถิติ สถิติวิจัย งานวิจัย วิเคราะห์ข้อมูล วิจัย t-test chi-square odds ratio sample size ขนาดตัวอย่าง statistics',
    invoke: { kind: 'external', url: RESEARCH_STUDIO_URL },
  },
  {
    id: 'image-occlusion', category: 'tune',
    label: 'แฟลชการ์ดปิดภาพ', labelEn: 'Image Occlusion', icon: '🖼',
    hint: 'ทำแฟลชการ์ดจากรูปด้วยการปิดบางส่วน',
    kw: 'image occlusion mask anatomy รูป ปกปิด anki flashcard',
    invoke: { kind: 'view', view: 'image-occlusion' },
  },
  {
    id: 'pdf-annotate', category: 'tune',
    label: 'เขียนบน PDF', labelEn: 'PDF annotate', icon: '📑',
    hint: 'อัปโหลดเอกสารแล้วขีดเขียนได้ทันที',
    kw: 'pdf annotate lecture slide สไลด์ เขียนทับ มาร์ก',
    invoke: { kind: 'view', view: 'pdf-annotate' },
  },
  {
    // One rest place (owner 2026-10-12): the page holds the doors to the
    // focus timer and the mini game, so Home shows this card alone. The
    // tools button keeps the timer, a tool, rather than a second door here.
    id: 'mochi', category: 'focus',
    label: 'พักใจ', labelEn: 'Rest & focus', icon: '♡',
    hint: 'จับเวลาโฟกัส พักสายตา และเลือกคู่หู',
    kw: 'mochi motion effect animation มอจิ โมจิ พัก พักใจ พักกับ mochi break สงบ เคลื่อนไหว เกม หายใจ 3d คู่หู buddy',
    invoke: { kind: 'view', view: 'mochi' },
  },
  {
    id: 'pomodoro', category: 'focus', fab: true,
    label: 'จับเวลาโฟกัส', labelEn: 'Pomodoro', icon: '🍅',
    hint: 'โฟกัสครั้งละ 25 นาที',
    kw: 'pomodoro focus timer 25 chick ลูกไก่ จับเวลา โฟกัส',
    invoke: { kind: 'view', view: 'pomodoro' },
  },
  {
    id: 'groups', category: 'social',
    label: 'กลุ่มติว', labelEn: 'Study groups', icon: '👥',
    hint: 'อันดับคะแนนของกลุ่ม',
    kw: 'group กลุ่ม ติว study room เพื่อน',
    auth: true,
    invoke: { kind: 'view', view: 'groups' },
  },
  {
    id: 'contribute', category: 'tools',
    label: 'ช่วยเติมเนื้อหา', labelEn: 'Contribute', icon: '🤝',
    hint: 'ส่งโจทย์เข้าคลังให้ช่วยกันตรวจ',
    kw: 'contribute ช่วย เติม เนื้อหา ส่ง slide donate บริจาค',
    invoke: { kind: 'view', view: 'contribute' },
  },
  {
    id: 'question-manager', category: 'tune',
    label: 'เพิ่ม/แก้ข้อสอบเอง', labelEn: 'Question Manager', icon: '✏️',
    hint: 'สร้างข้อสอบของคุณเอง',
    kw: 'manage edit custom question จัดการ เพิ่ม แก้ ข้อสอบ สร้าง',
    invoke: { kind: 'view', view: 'question-manager' },
  },
  {
    id: 'ig-cards', category: 'tune',
    label: 'IG Card Studio', labelEn: 'IG Card Studio', icon: '📷',
    hint: 'สร้างโพสต์ @vetmock.cu',
    kw: 'ig instagram card studio post export admin',
    invoke: { kind: 'view', view: 'ig-cards' },
  },
  {
    id: 'voice-settings', category: 'tune',
    label: 'ตั้งค่าเสียงอ่าน', labelEn: 'Voice settings', icon: '🎚',
    hint: 'ปรับเสียงพูดข้อสอบ',
    kw: 'voice tts เสียง อ่าน พูด ความเร็ว อ่านออกเสียง pace speed',
    invoke: { kind: 'voice' },
  },
  {
    // One name on the rest page's door, here, in search and on its share card.
    id: 'offline-game', category: 'focus',
    label: 'เกมลูกไก่หนีเชื้อโรค', labelEn: 'Chick vs germs', icon: '🎮',
    hint: 'เกมสั้น ๆ ช่วงพัก เล่นตอนออฟไลน์ได้',
    kw: 'game เกม มินิเกม เกมลูกไก่ ลูกไก่หนีเชื้อโรค ลูกไก่ offline เล่น สนุก',
    invoke: { kind: 'view', view: 'offline-game' },
  },
  {
    id: 'account-settings', category: 'tools',
    label: 'บัญชีและข้อมูล', labelEn: 'Account settings', icon: '⚙️',
    hint: 'วิธีเข้าสู่ระบบ รหัสผ่าน ดาวน์โหลดข้อมูล และการลบบัญชี',
    kw: 'account settings password email logout delete รหัสผ่าน อีเมล ลบ บัญชี ลบบัญชี ตั้งค่า ออกจากระบบ สำรองข้อมูล',
    auth: true,
    invoke: { kind: 'view', view: 'account-settings' },
  },
  {
    id: 'about', category: 'tools',
    label: 'เกี่ยวกับ VetMock', labelEn: 'About', icon: 'ℹ️',
    hint: 'VetMock คืออะไร ฟีเจอร์ที่ใช้ได้ และคนที่ช่วยกันทำ',
    kw: 'about info เกี่ยวกับ changelog version',
    invoke: { kind: 'view', view: 'about' },
  },
  {
    id: 'feedback', category: 'tools',
    label: 'แจ้งปัญหา', labelEn: 'Feedback', icon: '🐛',
    hint: 'แจ้งข้อผิดพลาด ติชม หรือขอฟีเจอร์',
    kw: 'feedback bug แจ้ง ปัญหา ติชม report ขอ',
    invoke: { kind: 'view', view: 'feedback' },
  },
  {
    // Drive, Notion, the exam calendar and Anki in one place. A personal
    // screen with no URL of its own (like the profile hub). Last in the
    // registry so the home grid's preview of each group keeps its cards.
    id: 'connect-apps', category: 'tools',
    label: 'เชื่อมแอป', labelEn: 'Connected apps', icon: '🔗',
    hint: 'ตารางสอบเข้าปฏิทิน การ์ด Anki และแอปที่เชื่อมได้',
    kw: 'connect apps เชื่อมแอป google drive notion calendar ปฏิทิน ตารางสอบ anki การ์ด outlook apple ics เชื่อมบัญชี',
    invoke: { kind: 'view', view: 'connect-apps' },
  },
  {
    // The licensing-exam site. Last in the practice group, after the study modes.
    id: 'vca-site', category: 'practice',
    label: VCA.label, labelEn: VCA.labelEn, icon: '📜',
    hint: VCA.hint,
    kw: 'vca ใบประกอบ ใบประกอบวิชาชีพ สัตวแพทยสภา licensing license board exam สอบใบประกอบ สนามสอบ mock vetmock vca',
    invoke: { kind: 'external', url: VCA.url },
  },
  {
    // Tools, not learn: the learn group's home tiles are the owner's seven (nav-surfaces.test).
    id: 'ai-tutor', category: 'tools',
    label: TUTOR.label, labelEn: TUTOR.labelEn, icon: '💬',
    hint: TUTOR.hint,
    kw: 'ai tutor ถาม ถามตอบ แชท chat ติว อธิบาย คำถาม ask vetmock ai ผู้ช่วย',
    invoke: { kind: 'external', url: TUTOR.url },
  },
];

// ── Helpers ──────────────────────────────────────────────

// One-shot hand-off for a view invoke's `intent`. sessionStorage rather than a
// prop because four separate surfaces invoke features (the feature menu, the
// command palette, the sidebar and the tools button) and all of them just call
// setView — threading a prop through each would be four chances to forget.
// Read-once, so returning to the same screen later is not still "reading".
const VIEW_INTENT_KEY = 'vmx-view-intent';

export function rememberViewIntent(intent) {
  try {
    if (intent) sessionStorage.setItem(VIEW_INTENT_KEY, intent);
    else sessionStorage.removeItem(VIEW_INTENT_KEY);
  } catch { /* storage disabled: the screen just uses its default wording */ }
}

export function takeViewIntent(captureRef = null) {
  try {
    const v = sessionStorage.getItem(VIEW_INTENT_KEY);
    if (captureRef) captureRef.current = v;
    else if (v) sessionStorage.removeItem(VIEW_INTENT_KEY);
    return v || null;
  } catch { return null; }
}

export function consumeViewIntent(capturedIntent) {
  try {
    if (capturedIntent && sessionStorage.getItem(VIEW_INTENT_KEY) === capturedIntent) sessionStorage.removeItem(VIEW_INTENT_KEY);
  } catch { /* retain the intent */ }
}

// One category, in registry order. FeatureMenu renders these in
// FEATURE_CATEGORIES order — เรียน → ปรับแต่งการเรียน → ความคืบหน้า →
// สังคม&เกม → พักใจ&โฟกัส → เครื่องมือ — without skipping any group:
// Home's hero owns the primary study modes, so those are filtered out
// inside each group, and a group left empty after that filter renders
// nothing at all.
export function featuresByCategory(categoryId) {
  return FEATURES.filter((f) => f.category === categoryId);
}

/** The quick tools of the header's menu (ToolsMenu.jsx). */
export function fabFeatures() {
  return FEATURES.filter((f) => f.fab);
}

/**
 * Filter a feature list for the current context.
 * @param {object} opts
 * @param {boolean} opts.signedIn   — drop auth-only features when false
 * @param {boolean} opts.scaffold   — drop hideOnScaffold features when true
 * @param {boolean} opts.hasSupabase — drop auth features when backend absent
 * @param {number} opts.selectedYear — drop features scoped to another year
 */
const yearHasTopics = (year) =>
  (SUBJECTS_BY_YEAR[year] || []).some((s) => (s.topics || []).length > 0);

export function visibleFeatures(list, { signedIn, scaffold, hasSupabase, selectedYear, isAdmin } = {}) {
  return list.filter((f) => {
    if (f.adminOnly && !isAdmin) return false;
    if (f.flag && FEATURE_FLAGS[f.flag] === false) return false;
    if (f.auth && !signedIn) return false;
    if (f.auth && hasSupabase === false) return false;
    if (f.hideOnScaffold && scaffold) return false;
    if (f.needsTopics && !yearHasTopics(selectedYear)) return false;
    if (Array.isArray(f.years) && selectedYear != null && !f.years.includes(Number(selectedYear))) return false;
    return true;
  });
}
