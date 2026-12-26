// The words a student types for a place in the app lead to that place, first. A walk through sixty of them
// (23 Dec 2026) found "ตารางสอบ" opening the connected-apps page, "โปรไฟล์", "โหมดมืด", "วิกิ" and "ข้อที่ผิด"
// finding nothing at all, and "ข้อสอบ" listing documents before the practice page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule, mount, settle, findAll, textOf } from '../helpers/fake-react.mjs';

class Storage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}
const storage = new Storage();
globalThis.window = new EventTarget(); window.localStorage = storage;
globalThis.localStorage = storage; globalThis.sessionStorage = storage;
globalThis.matchMedia = () => ({ matches: true });
globalThis.__paletteEntries = [];

// Questions whose stems open with the very word: a stem's first word is the strongest match there is.
const QB = ['ข้อสอบเก่าปี 2566', 'สอบสวนโรคผู้ป่วยที่ยืนยันแล้ว', 'ตารางความต้องการพลังงานของโค', 'ยาชนิดใดห้ามใช้ในเต่า', 'สถิติที่ใช้เปรียบเทียบสองกลุ่ม']
  .map((q, i) => ({ id: 9100 + i, subject: 'epidem', q, tags: [] }));

const { default: CommandPalette } = await loadModule('src/components/CommandPalette.jsx', { stubs: [
  { match: '/data/questions\\.js$', contents: `export const QB = ${JSON.stringify(QB)};` },
  { match: '/data/schedule\\.js$', contents: 'export const getUpcomingExams = () => []; export const fmtThaiDate = () => "";' },
  { match: '/data/video-summaries-meta\\.js$', contents: 'export const VIDEO_META = { a: { title: "COM5 respiratory clip", subject: "com5", videoId: "vid-c5", instructor: "Dr A" }, b: { title: "COM3 renal clip", subject: "com3", videoId: "vid-c3", instructor: "Dr B" }, c: { title: "วิดีโอ ระบบหายใจ", subject: "anat", videoId: "vid-th", instructor: "Dr C" }, d: { title: "Respiratory overview", subject: "anat", videoId: "vid-en", instructor: "Dr D" } };' },
  { match: '/data/instructors\\.js$', contents: 'export const ALL_INSTRUCTORS = [];' },
  { match: '/data/question-delivery\\.generated\\.js$', contents: 'export const isQuestionDeliverable = () => true;' },
  { match: '/lib/user-flashcards\\.js$', contents: 'export const loadUserFlashcards = () => [];' },
  { match: '/lib/vetwiki/registry\\.js$', contents: 'export const listTopics = () => [];' },
  { match: '/hooks/useModalFocus\\.js$', contents: 'export const useModalFocus = () => ({ current: null });' },
  { match: '(^|/)Mochi\\.jsx$', contents: 'export default () => null;' },
  { match: '(^|/)ErrorBoundary\\.jsx$', contents: 'export default ({ children }) => children;' },
  { match: '/lib/dialog\\.js$', contents: 'export const alertDialog = () => {}; export const confirmDialog = async () => false;' },
  { match: '/lib/omni-intents\\.js$', contents: 'export const detectIntents = () => []; export const detectStudyIntent = () => null; export const studyActions = () => ({ actions: [], missing: null });' },
  { match: '/lib/omni-sources\\.js$', contents: 'export const OMNI_SOURCES = [{ id: "library", label: "คลังเอกสาร", icon: "", load: async () => globalThis.__paletteEntries }];' },
  { match: '/lib/library\\.js$', contents: 'export const openDocInTab = async () => {}; export const displayDocTitle = t => t; export const openDocOrOffer = async () => "opened"; export const docOpenMode = () => ({ action: "read" }); export const readerPayload = doc => doc; export const recordRecentDoc = () => {}; export const resolveDocUrl = async () => "";' },
] });

const rows = view => findAll(view.tree, node => node.type === 'button' && node.props['data-flat-idx'] != null && node.props['data-type']);
const input = view => findAll(view.tree, node => node.type === 'input' && node.props['aria-label'] === 'ค้นหาใน VetMock')[0];

const WORDS = {
  'ตารางเรียน & สอบ': ['ตารางสอบ', 'ตารางเรียน', 'ตาราง', 'วันสอบ', 'ปลายภาค', 'ปฏิทิน'],
  'ฝึกข้อสอบ': ['ข้อสอบ', 'โจทย์', 'แบบฝึกหัด'],
  'คลังเอกสาร': ['คลัง', 'ชีท', 'textbook'],
  'VetWiki': ['วิกิ', 'wiki', 'บทความ'],
  'โปรไฟล์': ['โปรไฟล์', 'profile', 'เปลี่ยนชื่อ'],
  'หน้าตาแอปและภาษา': ['โหมดมืด', 'ธีม', 'ภาษา', 'ภาษาอังกฤษ', 'dark'],
  'บัญชีและข้อมูล': ['ออกจากระบบ', 'ลบบัญชี', 'รหัสผ่าน'],
  'ทบทวนตามรอบ': ['ทบทวน', 'ข้อที่ผิด', 'ข้อผิด'],
  'ข้อที่บันทึกไว้': ['bookmark', 'บุ๊กมาร์ก'],
  'เครื่องคิดเลข': ['คำนวณยา', 'ยา', 'เครื่องคิดเลข'],
  'กระดานวาด': ['วาดรูป'],
  'ตั้งค่าเสียงอ่าน': ['อ่านออกเสียง', 'เสียง'],
  'Imaging Practical': ['เอกซเรย์', 'xray'],
  'VetMock Research': ['สถิติวิจัย', 'spss'],
  'VetMock VCA': ['vca', 'ใบประกอบ'],
  'VetMock AI': ['ai', 'แชท'],
  'กลุ่มติว': ['กลุ่ม', 'ติว'],
  'จับเวลาโฟกัส': ['pomodoro', 'โฟกัส'],
};

test('a word for a place in the app puts that place first', async () => {
  const view = mount(CommandPalette, { open: true, onClose() {}, selectedYear: 5, signedIn: true, ownerId: 'A' });
  const wrong = [];
  try {
    await settle(view);
    for (const [place, words] of Object.entries(WORDS)) for (const word of words) {
      input(view).props.onChange({ target: { value: word } }); view.flush();
      await new Promise((res) => setTimeout(res, 70)); view.flush();
      const first = rows(view)[0];
      const got = first ? textOf(findAll(first, n => n.props?.className === 'vmx-omni-title')[0]) : 'nothing';
      if (got !== place) wrong.push(`${word}: ${got}, not ${place}`);
    }
  } finally { view.unmount(); }
  assert.deepEqual(wrong, []);
});

test('a word that is only part of a menu entry does not push the entry above what it names', async () => {
  const view = mount(CommandPalette, { open: true, onClose() {}, selectedYear: 5, signedIn: true, ownerId: 'A' });
  try {
    await settle(view);
    input(view).props.onChange({ target: { value: 'สอบสวน' } }); view.flush();
    await new Promise((res) => setTimeout(res, 70)); view.flush();
    assert.equal(rows(view)[0]?.props['data-type'], 'question');
  } finally { view.unmount(); }
});
