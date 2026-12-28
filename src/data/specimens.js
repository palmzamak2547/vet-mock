// The fourth shelf of the picture library ("อวัยวะจริง"): real organs, photographed in their jars at the Museum of
// Veterinary Anatomy FMVZ USP (São Paulo) and given to Wikimedia Commons under a licence that lets them be shown, and
// organs opened for a published paper under such a licence. Read with the other shelves by src/lib/tissues.js.
//
// The name, the animal and the way it was prepared come from the museum's own label and file, read on 26 Dec 2026, not
// by faculty; of an organ out of a paper they come from its caption and text, read on 28 Dec 2026. `see` says only what the photograph itself shows. A specimen whose photograph does not show what its label
// names is left out.
//
//   read     [subject, topic, heading]: the note section about the same organ, where the notes have one
//   pictures at      specimens/<name>: the file under public/figures/specimens/, cut out of the photograph and made
//                    smaller by scripts/film-picture.mjs --to=specimens, nothing else
//            file    its name on Wikimedia Commons: the address of its page and of its licence. A picture without one is
//                    out of a paper, found by the number in its name as on the shelf of lesions (PAPERS); a word after
//                    the figure's number tells two cuts of one figure apart. Left out of Fig. 4 of paper 13796186: its
//                    top row, where the auricle beside the left ventricle is lettered RA in the pig and the cow
//            size    its width and height
//            made    how the specimen was prepared
//            focus   where the tile looks when the middle of the photograph is not the organ
//            mark    what a colour or a letter means, only where the label or the caption says it
//            named   the label can be read on the picture: left out of the round
//            hard    too little to tell the organ from this picture alone: left out of the round

import { paperOf } from '../lib/paper-source.js';

const DOG = { th: 'สุนัข', en: 'Dog' };
const CAT = { th: 'แมว', en: 'Cat' };
const HORSE = { th: 'ม้า', en: 'Horse' };
const COW = { th: 'โค', en: 'Cattle' };
const GOAT = { th: 'แพะ', en: 'Goat' };
const PIG = { th: 'สุกร', en: 'Pig' };
const SHEEP = { th: 'แกะ', en: 'Sheep' };
const FOUR = { th: 'ซ้ายไปขวา แกะ สุกร โค ม้า', en: 'Left to right: sheep, pig, cattle, horse' };
const CATS = { th: 'ซ้ายไปขวา เสือลายเมฆ สิงโต แมวพัลลัส', en: "Left to right: clouded leopard, lion, Pallas's cat" };

const CLEARED = { th: 'ฉีดสีเข้าหลอดเลือด แล้วทำเนื้อให้ใส', en: 'Vessels injected, tissue cleared' };
const LATEX = { th: 'ฉีดยางลาเท็กซ์เข้าหลอดเลือด แล้วดองฟอร์มาลิน', en: 'Latex injection, then formalin' };
const FORMALIN = { th: 'ดองฟอร์มาลิน', en: 'Formalin fixation' };
const CAST = { th: 'ฉีดเรซินเข้าหลอดเลือด แล้วกัดเนื้อออก', en: 'Resin injected into the vessels, tissue dissolved' };
const GLYCERIN = { th: 'แช่กลีเซอรีน', en: 'Glycerination' };
const SCANNED = { th: 'หัวใจสด สแกนเป็นสามมิติด้วยโทรศัพท์', en: 'Fresh heart, scanned in 3D with a phone' };
const AFTER_DEATH = { th: 'ลูกตาของสัตว์ในสวนสัตว์ เก็บหลังตาย', en: 'Eyes of zoo animals, taken after death' };
const NOT_TO_SCALE = { th: 'ขนาดในภาพไม่ใช่สัดส่วนจริงระหว่างชนิดสัตว์', en: 'Not to scale between the animals' };
const NECROPSY = { th: 'หัวใจสด จากการผ่าซากแกะที่แข็งแรงดี', en: 'Fresh heart of a healthy sheep, taken out at necropsy' };

/** Who made the photographs, and the licence of every one of them. */
const MUSEUM = { by: 'Wagner Souza e Silva', place: 'Museum of Veterinary Anatomy FMVZ USP', licence: 'CC BY-SA 4.0' };

/** The papers that opened an organ and let its picture be shown. */
export const PAPERS = {
  12096356: { by: 'Rusakova et al.', year: 2025, journal: 'Modern Technologies in Medicine', at: '10.17691/stm2025.17.2.02' },
  13238145: { by: 'Klećkowska-Nawrot et al.', year: 2026, journal: 'BMC Veterinary Research', at: '10.1186/s12917-026-05480-1' },
  13796186: { by: 'de Brito et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1947831' },
};
export const sourceOf = ({ at, file }) => (file ? { ...MUSEUM, file } : paperOf(PAPERS, at));

export const SPECIMEN_GROUPS = [
  { id: 'heart', th: 'หัวใจ', en: 'Heart' },
  { id: 'nerve', th: 'สมองและไขสันหลัง', en: 'Brain and spinal cord' },
  { id: 'eye', th: 'ลูกตา', en: 'Eye' },
  { id: 'viscera', th: 'ปอด ตับ ลำไส้ ไต', en: 'Lungs, liver, gut, kidney' },
  { id: 'repro', th: 'ระบบสืบพันธุ์', en: 'Reproduction' },
  { id: 'limb', th: 'หัวและขา', en: 'Head and limbs' },
];

/** Two names that would both be right of one picture. */
export const SPECIMENS_APART = [
  ['real-heart', 'real-heart-cast'], ['real-heart', 'real-myocardium'], ['real-heart', 'real-heart-open'], ['real-heart', 'real-heart-base'],
  ['real-heart-open', 'real-heart-base'], ['real-heart-open', 'real-myocardium'],
  ['real-brain', 'real-brain-eyes'], ['real-brain', 'real-brain-slices'],
  ['real-kidney-dog', 'real-kidney-cast'], ['real-kidney-cow', 'real-kidney-cast'],
  ['real-lungs', 'real-lungs-cast'],
  ['real-eye', 'real-eye-iris'], ['real-eye', 'real-eye-ciliary'], ['real-eye', 'real-eye-tapetum'], ['real-eye', 'real-brain-eyes'],
];

export const SPECIMENS = [
  {
    id: 'real-heart', group: 'heart', en: 'Heart', th: 'หัวใจ', animal: DOG,
    read: ['vet-histo', 'histo--circulatory-system', 'Heart ภาพรวม'],
    see: {
      th: 'หลอดเลือดหัวใจ (coronary vessels) เริ่มจากโคนหัวใจ วิ่งบนผิว แล้วแตกแขนงลงไปทางปลาย',
      en: 'The coronary vessels start at the base, run on the surface and branch towards the apex.',
    },
    pictures: [
      { at: 'specimens/dog-heart-great-dane', file: 'Dog heart (Great Dane).jpg', size: [819, 746], made: CLEARED },
      {
        at: 'specimens/pmc13796186-4-right', size: [1248, 416], focus: '66% 50%', animal: FOUR, made: SCANNED,
        mark: {
          th: `LV: หัวใจห้องล่างซ้าย\nSG: ร่อง subsinuosal ด้านขวาของหัวใจ\nRV: หัวใจห้องล่างขวา\n${NOT_TO_SCALE.th}`,
          en: `LV: left ventricle\nSG: subsinuosal groove, on the right side of the heart\nRV: right ventricle\n${NOT_TO_SCALE.en}`,
        },
      },
      { at: 'specimens/dog-heart-1', file: 'Dog heart 01.jpg', size: [768, 899], made: CLEARED },
      { at: 'specimens/dog-heart-2', file: 'Dog heart 02.jpg', size: [653, 631], made: CLEARED },
      { at: 'specimens/dog-heart-poodle', file: 'Dog heart (Poodle).jpg', size: [512, 440], made: CLEARED },
      { at: 'specimens/bovine-heart-zebu', file: 'Bovine heart (zebu cattle).jpg', size: [883, 943], animal: COW, made: LATEX },
      { at: 'specimens/bovine-heart', file: 'Bovine heart.jpg', size: [717, 841], animal: COW, made: LATEX },
      { at: 'specimens/caprine-heart', file: 'Caprine heart.jpg', size: [499, 572], animal: GOAT, made: LATEX },
      {
        at: 'specimens/pmc12096356-5a', size: [333, 371], animal: SHEEP, made: NECROPSY,
        mark: {
          th: 'AIVS: ร่อง anterior interventricular ในสัตว์เรียก paraconal\nLV: หัวใจห้องล่างซ้าย\nRV: หัวใจห้องล่างขวา',
          en: 'AIVS: anterior interventricular sulcus, in animals called paraconal\nLV: left ventricle\nRV: right ventricle',
        },
      },
    ],
  },
  {
    id: 'real-heart-open', group: 'heart', en: 'Heart, opened', th: 'หัวใจผ่าเปิด', animal: PIG,
    read: ['vet-histo', 'histo--circulatory-system', 'Heart ภาพรวม'],
    see: {
      th: 'เอ็นเส้นเล็ก (chordae tendineae) โยงขอบลิ้นหัวใจลงไปที่กล้ามเนื้อ papillary ในหัวใจห้องล่าง',
      en: 'Thin cords (chordae tendineae) tie the edge of the valve to the papillary muscles in the ventricle.',
    },
    pictures: [
      {
        at: 'specimens/pmc13796186-5', size: [579, 931], focus: '50% 45%', made: SCANNED,
        mark: {
          th: 'PM: กล้ามเนื้อ pectinate\nMV: ลิ้น mitral\nTCH: chordae tendineae\nPAM: กล้ามเนื้อ papillary\nRV: หัวใจห้องล่างขวา',
          en: 'PM: pectinate muscles\nMV: mitral valve\nTCH: chordae tendineae\nPAM: papillary muscles\nRV: right ventricle',
        },
      },
      {
        at: 'specimens/pmc12096356-7a', size: [416, 476], animal: SHEEP, made: NECROPSY, named: true,
        mark: { th: 'หัวใจห้องล่างซ้ายผ่าเปิดขึ้นไปถึงโคน aorta', en: 'The left ventricle, opened up to the root of the aorta' },
      },
    ],
  },
  {
    id: 'real-heart-base', group: 'heart', en: 'Base of the heart from above', th: 'ฐานหัวใจ มองจากด้านบน', animal: SHEEP,
    see: {
      th: 'aorta อยู่ตรงกลาง ระหว่างหลอดเลือดแดงปอดกับหัวใจห้องบนทั้งสอง',
      en: 'The aorta stands in the middle, between the pulmonary artery and both atria.',
    },
    pictures: [
      {
        at: 'specimens/pmc12096356-5b', size: [385, 371], made: NECROPSY,
        mark: {
          th: 'A: aorta\nPA: หลอดเลือดแดงปอด (pulmonary artery)\nLA: หัวใจห้องบนซ้าย\nRA: หัวใจห้องบนขวา\nตัด auricle ออกแล้ว',
          en: 'A: aorta\nPA: pulmonary artery\nLA: left atrium\nRA: right atrium\nThe auricles are cut off',
        },
      },
      {
        at: 'specimens/pmc13796186-4-top', size: [1225, 252], focus: '34% 50%', animal: FOUR, made: SCANNED,
        mark: {
          th: `AO: aorta\nPA: หลอดเลือดแดงปอด (pulmonary artery)\nLA: หัวใจห้องบนซ้าย\nRA: หัวใจห้องบนขวา\n${NOT_TO_SCALE.th}`,
          en: `AO: aorta\nPA: pulmonary artery\nLA: left atrium\nRA: right atrium\n${NOT_TO_SCALE.en}`,
        },
      },
    ],
  },
  {
    id: 'real-heart-cast', group: 'heart', en: "Cast of the heart's vessels", th: 'หลอดเลือดหัวใจหล่อเรซิน', animal: DOG,
    see: {
      th: 'กล้ามเนื้อถูกกัดออกหมด เหลือหลอดเลือดที่ห่อรอบหัวใจเป็นตาข่าย',
      en: 'The muscle is gone. What is left is the net of vessels that wrapped the heart.',
    },
    pictures: [{ at: 'specimens/dog-heart-cast', file: 'Dog heart- FMVZ USP-22.jpg', size: [627, 583], made: CAST }],
  },
  {
    id: 'real-myocardium', group: 'heart', en: 'Myocardium', th: 'กล้ามเนื้อหัวใจ', animal: DOG,
    read: ['vet-histo', 'histo--circulatory-system', 'Myocardium และ cardiac muscle'],
    see: {
      th: 'มัดกล้ามเนื้อเรียงเฉียงวนรอบหัวใจ ไม่ได้วิ่งตรงจากโคนลงปลาย',
      en: 'The bundles of muscle wind round the heart at a slant, not straight from base to apex.',
    },
    pictures: [{ at: 'specimens/dog-myocardium', file: 'Dog myocardium.jpg', size: [627, 899], made: FORMALIN }],
  },
  {
    id: 'real-brain', group: 'nerve', en: 'Brain', th: 'สมอง', animal: DOG,
    see: {
      th: 'cerebrum มีรอยหยักเป็นสันและร่อง มี cerebellum อยู่ด้านหลัง แล้วต่อเป็นก้านสมอง',
      en: 'The cerebrum is folded into ridges and grooves. Behind it come the cerebellum and the brainstem.',
    },
    pictures: [
      { at: 'specimens/dog-brain-2', file: 'Dog encephalon 01.jpg', size: [371, 593], focus: '50% 82%', made: LATEX },
      { at: 'specimens/dog-brain-1', file: 'Dog encephalon.jpg', size: [384, 612], made: LATEX },
    ],
  },
  {
    id: 'real-brain-eyes', group: 'nerve', en: 'Brain with both eyes', th: 'สมองกับลูกตาสองข้าง', animal: COW,
    see: {
      th: 'ลูกตาสองข้างยังติดอยู่กับสมอง เห็นว่าอยู่ห่างกันแค่ไหนเมื่อเทียบกับตัวสมอง',
      en: 'Both eyes are still joined to the brain, so their distance and size can be compared with it.',
    },
    pictures: [
      { at: 'specimens/bovine-brain-eyes', file: 'Bovine brain and eyeballs.jpg', size: [1075, 1262], focus: '50% 35%', made: FORMALIN },
      { at: 'specimens/dog-brain-eyes', file: 'Dog brain and eyeballs.jpg', size: [691, 1052], animal: DOG, made: FORMALIN },
    ],
  },
  {
    id: 'real-brain-slices', group: 'nerve', en: 'Brain in slices', th: 'สมองหั่นเป็นแผ่น', animal: HORSE,
    read: ['vet-neuroanat', 'neuroanat--metencephalon', 'โครงสร้างมหภาคของ cerebellum และเยื่อหุ้มรอบ ๆ'],
    see: {
      th: 'เปลือกสมองติดสีน้ำเงิน เนื้อขาวด้านในไม่ติด ชิ้นซ้ายบนผ่ากลาง เห็น cerebellum แตกกิ่งเหมือนต้นไม้',
      en: 'The cortex takes the blue stain, the white matter inside does not. In the half at the top left the cerebellum branches like a tree.',
    },
    pictures: [{ at: 'specimens/horse-brain', file: 'Horse brain.jpg', size: [1024, 1166], made: { th: 'ย้อมวิธี Mulligan แล้วดองฟอร์มาลิน', en: "Mulligan's stain, then formalin" } }],
  },
  {
    id: 'real-cauda-equina', group: 'nerve', en: 'Cauda equina', th: 'Cauda equina', animal: PIG,
    see: {
      th: 'ท้ายไขสันหลัง รากประสาทยาวขนานกันลงมาเป็นปอยเหมือนหางม้า',
      en: 'At the end of the spinal cord the long nerve roots run side by side like the tail of a horse.',
    },
    pictures: [{ at: 'specimens/pig-cauda-equina', file: 'Domestic pig spinal cord with equine tail.jpg', size: [781, 1224], made: FORMALIN }],
  },
  {
    id: 'real-spinal-cord', group: 'nerve', en: 'Spinal cord', th: 'ไขสันหลัง', animal: HORSE,
    see: {
      th: 'ท่อนสั้น ๆ เห็นหน้าตัด มีหลอดเลือดที่ฉีดสีเขียวคดไปตามผิว',
      en: 'A short piece with its cut face. A vessel filled with green winds along the surface.',
    },
    pictures: [{ at: 'specimens/horse-spinal-cord', file: 'Equine spinal cord.jpg', size: [576, 554], made: LATEX }],
  },
  {
    id: 'real-eye', group: 'eye', en: 'Eyeball', th: 'ลูกตา', animal: CATS,
    read: ['vet-histo', 'histo--special-sense', 'Corneoscleral junction (limbus)'],
    see: {
      th: 'กระจกตาต่อกับตาขาวที่ limbus ในเสือลายเมฆและสิงโตขอบนี้มีเม็ดสีเข้ม',
      en: 'The cornea meets the sclera at the limbus, which is dark with pigment in the clouded leopard and the lion.',
    },
    pictures: [{
      at: 'specimens/pmc13238145-4-cornea', size: [740, 227], focus: '100% 50%', made: AFTER_DEATH,
      mark: {
        th: 'c: กระจกตา (cornea)\ncl: ขอบกระจกตา (limbus)\nbc: เยื่อบุตาส่วนคลุมลูกตา (bulbar conjunctiva)\ns: ตาขาว (sclera)',
        en: 'c: cornea\ncl: corneal limbus\nbc: bulbar conjunctiva\ns: sclera',
      },
    }],
  },
  {
    id: 'real-eye-iris', group: 'eye', en: 'Iris and pupil', th: 'ม่านตาและรูม่านตา', animal: CATS,
    read: ['vet-histo', 'histo--special-sense', 'Iris'],
    see: { th: 'ม่านตาเป็นวงมีเม็ดสี ล้อมรูม่านตาไว้ตรงกลาง', en: 'The iris is a pigmented ring with the pupil in its middle.' },
    pictures: [{
      at: 'specimens/pmc13238145-4-iris', size: [740, 201], focus: '100% 50%', made: AFTER_DEATH,
      mark: { th: 'i: ม่านตา (iris)\np: รูม่านตา (pupil)', en: 'i: iris\np: pupil' },
    }],
  },
  {
    id: 'real-eye-ciliary', group: 'eye', en: 'Lens and ciliary processes', th: 'เลนส์กับ ciliary processes', animal: CATS,
    read: ['vet-histo', 'histo--special-sense', 'Ciliary body'],
    see: { th: 'ciliary processes เป็นสันสีดำ เรียงเป็นรัศมีรอบเลนส์', en: 'The ciliary processes are black ridges, set like spokes round the lens.' },
    pictures: [{
      at: 'specimens/pmc13238145-4-ciliary', size: [740, 201], focus: '100% 50%', made: AFTER_DEATH,
      mark: { th: 'l: เลนส์ (lens)\ncp: ciliary processes', en: 'l: lens\ncp: ciliary processes' },
    }],
  },
  {
    id: 'real-eye-tapetum', group: 'eye', en: 'Tapetum lucidum', th: 'ก้นตากับ tapetum lucidum', animal: CATS,
    read: ['vet-histo', 'histo--special-sense', 'Tapetum lucidum'],
    see: {
      th: 'แผ่นวาวสีฟ้าอมเขียวคือ tapetum lucidum รอบนอกเป็น choroid สีน้ำตาลเข้ม',
      en: 'The shining blue-green sheet is the tapetum lucidum. Round it lies the dark brown choroid.',
    },
    pictures: [
      {
        at: 'specimens/pmc13238145-4-fundus', size: [740, 201], focus: '100% 50%', made: AFTER_DEATH,
        mark: { th: 'tl: tapetum lucidum\non: เส้นประสาทตา (optic nerve)', en: 'tl: tapetum lucidum\non: optic nerve' },
      },
      {
        at: 'specimens/pmc13238145-4-tapetum', size: [740, 203], focus: '100% 50%', made: AFTER_DEATH,
        mark: { th: 'tl: tapetum lucidum\nch: choroid\nr: จอตา (retina)', en: 'tl: tapetum lucidum\nch: choroid\nr: retina' },
      },
    ],
  },
  {
    id: 'real-lungs', group: 'viscera', en: 'Lungs and trachea', th: 'ปอดและหลอดลม', animal: DOG,
    read: ['vet-histo', 'histo--respiratory-system', 'Tracheobronchial tree'],
    see: {
      th: 'ปอดแยกเป็นกลีบชัดเจน หลอดลมเห็นวงกระดูกอ่อนเรียงเป็นปล้อง',
      en: 'The lungs are cut into clear lobes. The rings of cartilage stand out on the trachea.',
    },
    pictures: [{ at: 'specimens/dog-lungs', file: 'Lungs and trachea of canid.jpg', size: [832, 792], made: GLYCERIN }],
  },
  {
    id: 'real-lungs-cast', group: 'viscera', en: 'Cast of the lungs', th: 'ปอดหล่อเรซิน', animal: DOG,
    see: {
      th: 'เนื้อปอดถูกกัดออกหมด เหลือกิ่งก้านที่แตกย่อยลงเรื่อย ๆ จนเต็มรูปปอดสองข้าง',
      en: 'The tissue is gone. The branches divide again and again until they fill the shape of both lungs.',
    },
    pictures: [{ at: 'specimens/dog-lungs-cast', file: 'Dog lungs.jpg', size: [1050, 1168], made: CAST }],
  },
  {
    id: 'real-liver-cast', group: 'viscera', en: "Cast of the liver's veins", th: 'หลอดเลือดดำของตับหล่อเรซิน', animal: DOG,
    see: {
      th: 'หลอดเลือดสองชุดแตกแขนงสลับกันทั่วตับ ชุดหนึ่งพาเลือดเข้า อีกชุดพาเลือดออก',
      en: 'Two sets of vessels branch between each other all through the liver: one brings the blood in, the other takes it out.',
    },
    pictures: [{ at: 'specimens/dog-liver-cast', file: 'Dog liver.jpg', size: [723, 446], made: CAST, named: true, mark: { th: 'สีเหลือง: portal vein\nสีน้ำเงิน: hepatic veins\nตามป้ายของพิพิธภัณฑ์', en: "Yellow cast: portal vein\nBlue cast: hepatic veins\nAs the museum's label says" } }],
  },
  {
    id: 'real-gallbladder', group: 'viscera', en: 'Double gallbladder', th: 'ถุงน้ำดีคู่', animal: CAT,
    read: ['vet-histo', 'histo--digestive-system-iii', 'Gallbladder'],
    see: {
      th: 'ตับแมวที่ป้ายของพิพิธภัณฑ์บอกว่ามีถุงน้ำดีสองถุง เป็นความผิดปกติ ปกติมีถุงเดียว',
      en: "A cat's liver with two gallbladders, says the museum's label: an anomaly, one is normal.",
    },
    pictures: [
      { at: 'specimens/cat-gallbladder', file: 'Cat liver with gallbladder 01.jpg', size: [563, 688], made: FORMALIN },
      { at: 'specimens/cat-liver-two-gallbladders', file: 'Cat liver. Double Gallbladder - Anomaly.jpg', size: [486, 562], made: FORMALIN },
    ],
  },
  {
    id: 'real-small-intestine', group: 'viscera', en: 'Small intestine', th: 'ลำไส้เล็ก', animal: CAT,
    see: {
      th: 'ขดเป็นวงต่อเนื่องกัน มีเยื่อแขวนลำไส้ (mesentery) สีเหลืองยึดไว้ตรงกลาง',
      en: 'One loop follows another. The yellow mesentery in the middle holds them together.',
    },
    pictures: [{ at: 'specimens/cat-small-intestine', file: 'Cat small intestine.jpg', size: [900, 765], made: FORMALIN }],
  },
  {
    id: 'real-kidney-dog', group: 'viscera', en: 'Kidneys of a dog', th: 'ไตสุนัข', animal: DOG,
    read: ['vet-histo', 'histo--urinary-system', 'Unilobar vs multilobar kidney'],
    see: {
      th: 'ผิวเรียบ รูปเหมือนเม็ดถั่ว หลอดเลือดกับท่อไตเข้าออกตรงรอยเว้า (hilus)',
      en: 'Smooth and shaped like a bean. The vessels and the ureter pass through the notch, the hilus.',
    },
    pictures: [{ at: 'specimens/dog-kidneys', file: 'Dog kidney-- FMVZ USP-11.jpg', size: [832, 497], made: FORMALIN }],
  },
  {
    id: 'real-kidney-cow', group: 'viscera', en: 'Kidney of a cow', th: 'ไตโค', animal: COW,
    read: ['vet-histo', 'histo--urinary-system', 'Unilobar vs multilobar kidney'],
    see: {
      th: 'ผิวแบ่งเป็นพูหลายก้อน มีร่องลึกคั่น ต่างจากไตสุนัขที่ผิวเรียบ',
      en: 'The surface is divided into many lobes by deep grooves, unlike the smooth kidney of a dog.',
    },
    pictures: [{ at: 'specimens/bovine-kidney', file: 'Glycerination of Bovine kidney.jpg', size: [755, 360], made: GLYCERIN }],
  },
  {
    id: 'real-kidney-cast', group: 'viscera', en: "Cast of the kidney's vessels", th: 'หลอดเลือดไตหล่อเรซิน', animal: DOG,
    see: {
      th: 'เหลือแต่หลอดเลือด แขนงเล็กที่สุดแน่นอยู่รอบนอก จนเห็นเป็นรูปไตทั้งก้อน',
      en: 'Only the vessels are left. The finest branches crowd the outer layer and keep the shape of the whole kidney.',
    },
    pictures: [
      { at: 'specimens/dog-kidneys-cast', file: 'Dog kidneys-FMVZ USP-5.jpeg', size: [717, 420], made: CAST },
      { at: 'specimens/dog-kidneys-cast-2', file: 'Dog kidneys 02.jpg', size: [794, 548], made: CAST },
      { at: 'specimens/bovine-kidney-cast', file: 'Bovine kidney-FMVZ USP-04.jpeg', size: [589, 535], animal: COW, made: CAST },
    ],
  },
  {
    id: 'real-uterus-pig', group: 'repro', en: 'Reproductive tract of a sow', th: 'อวัยวะสืบพันธุ์แม่สุกร', animal: PIG,
    read: ['vet-histo', 'histo--female-reproductive-organ', 'Uterus: ความแตกต่างระหว่างสัตว์แต่ละชนิด'],
    see: {
      th: 'ปีกมดลูกสองข้างยาวและขดจนเหมือนลำไส้ ถุงด้านขวาล่างคือกระเพาะปัสสาวะ',
      en: 'The two horns of the uterus are so long and coiled that they look like gut. The bag at the lower right is the bladder.',
    },
    pictures: [{ at: 'specimens/pig-female-tract', file: 'Female reproductive tract of a pig- FMVZ USP-28.jpg', size: [870, 1042], made: FORMALIN }],
  },
  {
    id: 'real-uterus-dog', group: 'repro', en: 'Pregnant uterus of a dog', th: 'มดลูกสุนัขที่กำลังท้อง', animal: DOG,
    see: {
      th: 'ปีกมดลูกพองเป็นช่วง ๆ ต่อกันไปตามความยาว',
      en: 'The horn is swollen in one stretch after another along its length.',
    },
    pictures: [{ at: 'specimens/dog-uterus', file: 'Uterus of a dog.jpg', size: [883, 429], made: GLYCERIN, named: true }],
  },
  {
    id: 'real-testis-cast', group: 'repro', en: "Cast of the testis's vessels", th: 'หลอดเลือดอัณฑะหล่อเรซิน', animal: HORSE,
    read: ['vet-histo', 'histo--male-reproductive-system', 'Tubuli recti, Rete testis และ Testicular blood supply'],
    see: {
      th: 'ก้อนด้านบนคือ pampiniform plexus หลอดเลือดพันกันแน่น แล้วแผ่ลงคลุมอัณฑะด้านล่าง',
      en: 'The knot of vessels at the top is the pampiniform plexus. Below it they spread over the testis.',
    },
    pictures: [{ at: 'specimens/horse-testes', file: 'Horse testis and pampiniform plexus- FMVZ USP-13.jpg', size: [768, 994], focus: '50% 80%', made: CAST }],
  },
  {
    id: 'real-testis', group: 'repro', en: 'Testis', th: 'อัณฑะ', animal: PIG,
    see: {
      th: 'ก้อนรูปไข่คืออัณฑะ มี epididymis แนบไปตามขอบ แล้วต่อขึ้นไปทางสายรั้งอัณฑะ',
      en: 'The egg shape is the testis. The epididymis lies along its edge and leads on to the cord.',
    },
    pictures: [{ at: 'specimens/pig-testis', file: 'Domestic pig testis 01- FMVZ USP-12.jpg', size: [922, 836], made: FORMALIN }],
  },
  {
    id: 'real-fetus-goat', group: 'repro', en: 'Goat fetus, cleared', th: 'ลูกแพะในท้อง ทำเนื้อให้ใส', animal: GOAT,
    see: {
      th: 'เนื้อใสจนมองทะลุ เห็นกะโหลก ซี่โครง สันหลัง และกระดูกขาที่เริ่มแข็งแล้ว',
      en: 'The flesh is clear as glass. The skull, ribs, spine and leg bones that have begun to harden show through.',
    },
    pictures: [{ at: 'specimens/goat-fetus', file: 'Goat fetus- FMVZ USP-24.jpg', size: [435, 765], focus: '50% 20%', made: { th: 'ทำเนื้อให้ใส', en: 'Tissue cleared' } }],
  },
  {
    id: 'real-head-horse', group: 'limb', en: "Horse's head, cut across", th: 'หัวม้าตัดขวาง', animal: HORSE,
    see: {
      th: 'บนสุดคือโพรงจมูกสองข้าง มีผนังกั้นตรงกลาง ถัดลงมาเป็นลิ้น ล่างสุดคือขากรรไกรล่างสองข้าง',
      en: 'At the top the two nasal cavities with the septum between them, then the tongue, then the two halves of the lower jaw.',
    },
    pictures: [
      { at: 'specimens/horse-head-cross-2', file: 'Equine head (transversal cut).jpg', size: [666, 956], made: FORMALIN },
      { at: 'specimens/horse-head-cross', file: 'Cross section of a head of horse.jpg', size: [691, 794], made: GLYCERIN },
    ],
  },
  {
    id: 'real-foot-horse', group: 'limb', en: "Horse's foot, cut lengthwise", th: 'ปลายขาม้าผ่ากลาง', animal: HORSE,
    see: {
      th: 'กระดูกเรียงจากบนลงล่าง metatarsus, proximal, middle และ distal phalanx ซึ่งอยู่ในกีบ',
      en: 'The bones from the top down: metatarsus, then the proximal, middle and distal phalanx, the last inside the hoof.',
    },
    pictures: [{ at: 'specimens/horse-foot-section', file: 'Equine metatarsus and phalanx.jpg', size: [794, 1000], made: FORMALIN }],
  },
  {
    id: 'real-hock-horse', group: 'limb', en: "Horse's hock, cut lengthwise", th: 'ข้อขาหลังม้าผ่ากลาง', animal: HORSE,
    see: {
      th: 'ปลายกระดูก tibia วางบน talus ข้างหลังคือ calcaneus ที่ยื่นขึ้นเป็นมุมข้อขา ใต้ talus มีกระดูก tarsus ชิ้นแบนซ้อนกัน แล้วจึงถึง metatarsus',
      en: 'The end of the tibia rests on the talus. Behind it the calcaneus rises to the point of the hock. Below the talus lie the flat tarsal bones, then the metatarsus.',
    },
    pictures: [{ at: 'specimens/horse-hock-section', file: 'Equine tarsal (hock) joint (sagittal section).jpg', size: [845, 1162], made: FORMALIN }],
  },
  {
    id: 'real-hip-dog', group: 'limb', en: 'Hip joint', th: 'ข้อสะโพก', animal: DOG,
    see: {
      th: 'หัวกระดูก femur สวมอยู่ในเบ้า acetabulum ของกระดูกเชิงกราน',
      en: 'The head of the femur sits in the acetabulum, the socket of the pelvis.',
    },
    pictures: [{ at: 'specimens/dog-hip', file: 'Dog hip (coxae) joint.jpg', size: [384, 803], focus: '50% 10%', made: FORMALIN }],
  },
];
