// @ts-check
// ============================================================
// subject-words.js: the words students type for a course
// ============================================================
// A course is registered under its catalogue name: "Swine Herd Health
// Management", "Practice Ruminant", "Poultry". Typing หมู, วัว or ไก่ in the
// search of courses found none of them. These are the everyday words, kept in
// one place for every search that looks for a course. Navigation, not
// medicine: a word belongs here when a course is about that animal or that
// work, by its own title.
// ============================================================

import { searchKey, searchTerms } from './search-key.js';

const PIG = 'หมู สุกร ลูกหมู แม่หมู pig pigs swine';
const CATTLE = 'วัว โค กระบือ ควาย โคนม โคเนื้อ แพะ แกะ สัตว์เคี้ยวเอื้อง ปศุสัตว์ cow cattle ruminant';
const HORSE = 'ม้า horse horses equine';
const BIRD = 'ไก่ เป็ด นก สัตว์ปีก chicken bird avian poultry';
const PET = 'สัตว์เล็ก หมา สุนัข แมว dog cat small animal';
const KNIFE = 'ผ่าตัด ศัลยกรรม ศัลยศาสตร์ ศัลย์ surgery';
const BIRTH = 'สืบพันธุ์ สูติ ผสมพันธุ์ คลอด reproduction';

/** @type {Record<string, string>} */
export const SUBJECT_WORDS = {
  'swine-herd': `${PIG} ฟาร์ม`, 'swine-repro': `${PIG} ${BIRTH}`, 'swine-clinic': PIG,
  practrum: CATTLE, cliapprum: CATTLE, 'herd-health-rum': `${CATTLE} ฟาร์ม`, 'ruminant-clinical': CATTLE,
  'equine-medicine': `${HORSE} ${KNIFE}`, 'equine-repro': `${HORSE} ${BIRTH}`,
  poultry: BIRD, 'avian-medicine': BIRD,
  'aquatic-clinic': 'ปลา กุ้ง สัตว์น้ำ ประมง fish shrimp aquatic',
  exotic: 'สัตว์ป่า สัตว์แปลก สัตว์เลี้ยงพิเศษ กระต่าย เต่า งู wildlife exotic',
  'lab-animal': 'หนู กระต่าย mouse rat',
  com1: PET, com2: PET, com3: PET, com4: PET, com5: PET, 'poa-clinical': PET, 'comp-med-clinic': PET,
  repro: `${PET} ${BIRTH}`, 'repro-lect': `${PET} ${BIRTH}`, 'comp-repro-clinic': `${PET} ${BIRTH}`, 'principles-therio': BIRTH,
  surg1: `${PET} ${KNIFE}`, surg2: `${PET} ${KNIFE} ตา เนื้อเยื่ออ่อน`, surg3: `${PET} ${KNIFE} กระดูก ข้อ`, 'principles-surgery': KNIFE,
  'vet-anesth': 'วางยาสลบ ดมยา ยาสลบ ยาชา',
  'vet-imaging': 'เอกซเรย์ เอ็กซเรย์ อัลตราซาวด์ รังสี รังสีวิทยา xray x-ray ultrasound radiology',
  'milk-meat-hygiene': 'น้ำนม นม เนื้อ โรงฆ่า milk meat',
  'food-safety-y4': 'อาหารปลอดภัย food', 'food-industry': 'อาหาร โรงงาน food',
  'livestock-pathology': `${CATTLE} โรงฆ่า พยาธิวิทยา`,
  zoonoses: 'โรคสัตว์สู่คน โรคติดคน zoonosis',
  'one-health': 'สุขภาพหนึ่งเดียว สาธารณสุข public health', 'principles-vph': 'สาธารณสุข public health',
  epidemiology: 'ระบาด epidem', biostat: 'สถิติ stat',
  'vet-juris': 'กฎหมาย จรรยาบรรณ สวัสดิภาพ law ethics welfare',
  'vet-parasit-1': 'พยาธิ ปรสิต เห็บ หมัด', 'vet-parasit-2': 'พยาธิ ปรสิต เห็บ หมัด',
  'vet-microbio-1': 'แบคทีเรีย ไวรัส เชื้อรา', 'vet-microbio-2': 'แบคทีเรีย ไวรัส เชื้อรา',
  'vet-pharm-1': 'ยา', 'vet-pharm-2': 'ยา',
  'animal-nutrition': 'อาหารสัตว์', 'vet-hema-cytology': 'เลือด', 'vet-clin-chem': 'ค่าเลือด แล็บ',
  engprof: 'ภาษาอังกฤษ อังกฤษ', engprof1: 'ภาษาอังกฤษ อังกฤษ',
  vca: 'ข้อสอบเก่า ใบประกอบ',
};

const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5 };

/** The number a course carries in its name or id: "Repro II" and `com2` are 2. */
function courseNumber(subject) {
  const word = /(?:^|\s)(i{1,3}|iv|v|[1-5])(?:$|[\s,])/i.exec(`${subject.name || ''}`)?.[1]?.toLowerCase();
  if (word) return ROMAN[/** @type {keyof typeof ROMAN} */ (word)] || Number(word);
  const tail = /[a-z-]([1-5])$/.exec(subject.id || '');
  return tail ? Number(tail[1]) : 0;
}

const wordsOf = (/** @type {string} */ id) => searchKey(SUBJECT_WORDS[id]).split(' ').filter(Boolean);
/** Short words of the list. Thai runs words together, so ยา is inside every
 *  -วิทยา and โค inside โครงการ: a word this short is only its own courses'. */
const SHORT_WORDS = new Set(Object.keys(SUBJECT_WORDS).flatMap(wordsOf).filter((w) => w.length <= 3));

/**
 * A course as subjectMatches() reads it, folded once per list.
 * @param {{ id: string, name?: string, name_en?: string, code?: string }} subject
 */
export function subjectSearchEntry(subject) {
  return {
    text: searchKey([subject.name, subject.name_en, subject.code, subject.id, SUBJECT_WORDS[subject.id]].filter(Boolean).join(' ')),
    words: new Set(wordsOf(subject.id)),
    number: courseNumber(subject),
  };
}

/**
 * Whether a query names a course. A lone digit beside a word is the number of
 * the course ("สรีรวิทยา 2", "com v"): looked for as text it was in every code.
 * @param {ReturnType<typeof subjectSearchEntry>} entry
 * @param {string} query
 */
export function subjectMatches(entry, query) {
  const terms = searchTerms(query);
  const numberOf = (/** @type {string} */ t) => (/^[1-5]$/.test(t) ? Number(t) : ROMAN[/** @type {keyof typeof ROMAN} */ (t)] || 0);
  const named = terms.some((t) => !numberOf(t));
  return terms.every((t) => {
    if (named && numberOf(t)) return entry.number === numberOf(t);
    return SHORT_WORDS.has(t) ? entry.words.has(t) : entry.text.includes(t);
  });
}
