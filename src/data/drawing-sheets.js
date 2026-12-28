// What a student can draw on ("วาด" on the notes page, components/TemplateLibrary.jsx): bones and muscles drawn from
// the Atlas' own scans, photographs of real organs, and empty sheets to fill in.
//
// A drawing is made by `node scripts/drawing-sheets.mjs` from the published geometry of a specimen of the Atlas, seen
// straight on: every line is an edge of the scan, nothing is added by hand, and no name is written on it, so that the
// names are the student's. Its size and address are in drawing-sheets.generated.js.
//
//   scan    the specimen of the Atlas it is drawn from: its makers and its licence are read there
//   parts   only these parts of it
//   from    where the eye stands; `up` what is at the top of the sheet. In the Atlas an animal stands with its head to
//           the right and its right side to the student (-z); the skull out of NIH 3D lies with its nose to +x and its
//           back to +z
//   sides   several places to stand instead of one: the views stand next to each other on the sheet
//   photo   the row of the shelf of real organs it comes from (data/specimens.js), and which of its pictures; `focus`
//           where its tile looks when the middle of the photograph is not the organ
//   form    a sheet to fill in, drawn by scripts/lib/drawing-forms.mjs, once in Thai and once in English;
//           `scan` names the specimen it shows, for its makers
const BONES = ['thorax', 'cervix', 'caput', 'abdomen', 'cauda', 'pelvis',
  ...['left', 'right'].flatMap((side) => ['scapula', 'humerus', 'antebrachium', 'carpus', 'forepaw', 'femur', 'crus', 'calx', 'hindpaw'].map((bone) => `${side}-${bone}`))];
const SIDE = { from: [0, 0, -1] };
// From outside, from the front and from inside.
const ROUND = [[0, 0, -1], [1, 0, 0], [0, 0, 1]];
const DOG = 'canine-musculoskeletal-stark';
const DOG_SKULL = 'canine-skull-nih282';

export const DRAWING_GROUPS = [
  { id: 'bones', th: 'โครงกระดูก' },
  { id: 'skull', th: 'กะโหลก' },
  { id: 'body', th: 'กล้ามเนื้อและอวัยวะในตัว' },
  { id: 'organ', th: 'อวัยวะจริง' },
  { id: 'form', th: 'แผ่นจด' },
];

export const DRAWING_SHEETS = [
  { id: 'dog-skeleton', group: 'bones', th: 'สุนัขทั้งตัว', scan: DOG, parts: BONES, ...SIDE },
  { id: 'cat-skeleton', group: 'bones', th: 'แมวทั้งตัว', scan: 'feline-skeleton-westerly', ...SIDE },
  { id: 'dog-trunk', group: 'bones', th: 'กระดูกสันหลังและซี่โครงสุนัข', scan: DOG, parts: ['cervix', 'thorax', 'abdomen'], ...SIDE },
  { id: 'dog-pelvis', group: 'bones', th: 'เชิงกรานสุนัข ด้านล่าง', scan: DOG, parts: ['pelvis'], from: [0, -1, 0], up: [-1, 0, 0] },
  { id: 'dog-forelimb', group: 'bones', th: 'ขาหน้าสุนัข 3 ด้าน', scan: DOG, parts: ['right-scapula', 'right-humerus', 'right-antebrachium', 'right-carpus', 'right-forepaw'], sides: ROUND },
  { id: 'dog-hindlimb', group: 'bones', th: 'ขาหลังสุนัข 3 ด้าน', scan: DOG, parts: ['pelvis', 'right-femur', 'right-crus', 'right-calx', 'right-hindpaw'], sides: ROUND },
  { id: 'dog-skull', group: 'skull', th: 'สุนัข ด้านข้าง', scan: DOG_SKULL, from: [0, -1, 0], up: [0, 0, 1] },
  { id: 'horse-skull', group: 'skull', th: 'ม้า ด้านข้าง', scan: 'equine-skull-edinburgh', ...SIDE },
  { id: 'dog-skull-top', group: 'skull', th: 'สุนัข ด้านบน', scan: DOG_SKULL, from: [0, 0, 1], up: [1, 0, 0] },
  { id: 'dog-skull-under', group: 'skull', th: 'สุนัข ด้านล่าง', scan: DOG_SKULL, from: [0, 0, -1], up: [1, 0, 0] },
  { id: 'cat-muscle', group: 'body', th: 'กล้ามเนื้อแมว', scan: 'feline-ecorche-westerly', ...SIDE },
  { id: 'dog-viscera', group: 'body', th: 'ช่องอกและช่องท้องสุนัข', scan: 'canine-abdomen-pixelbeaker', ...SIDE },
  { id: 'heart', group: 'organ', photo: ['real-heart', 'dog-heart-1'] },
  { id: 'heart-open', group: 'organ', th: 'หัวใจสุกรผ่าเปิด', photo: ['real-heart-open', 'pmc13796186-5'] },
  { id: 'kidney', group: 'organ', photo: ['real-kidney-dog', 'dog-kidneys'] },
  { id: 'kidney-cow', group: 'organ', photo: ['real-kidney-cow', 'bovine-kidney'] },
  { id: 'lungs', group: 'organ', photo: ['real-lungs', 'dog-lungs'] },
  { id: 'intestine', group: 'organ', photo: ['real-small-intestine', 'cat-small-intestine'] },
  { id: 'uterus', group: 'organ', photo: ['real-uterus-pig', 'pig-female-tract'] },
  { id: 'brain', group: 'organ', th: 'สมองและลูกตาสุนัข', photo: ['real-brain-eyes', 'dog-brain-eyes'] },
  { id: 'head-cross', group: 'organ', photo: ['real-head-horse', 'horse-head-cross'] },
  { id: 'horse-foot', group: 'organ', photo: ['real-foot-horse', 'horse-foot-section'] },
  { id: 'horse-hock', group: 'organ', photo: ['real-hock-horse', 'horse-hock-section'] },
  { id: 'dog-hip', group: 'organ', photo: ['real-hip-dog', 'dog-hip'], focus: '50% 10%' },
  { id: 'ecg', group: 'form', th: 'กระดาษ ECG', form: 'ecg' },
  { id: 'lab', group: 'form', th: 'ผลเลือด', form: 'lab' },
  { id: 'teeth-dog', group: 'form', th: 'ฟันสุนัข', form: 'teethDog', scan: DOG_SKULL },
  { id: 'teeth-cat', group: 'form', th: 'ฟันแมว', form: 'teethCat', scan: 'feline-skeleton-westerly' },
];
