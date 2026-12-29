// The third shelf of the picture library ("พยาธิวิทยา"): diseased tissue under the microscope, out of published papers
// whose licence lets the picture be shown. Read with src/data/tissues.js and src/data/microbes.js by src/lib/tissues.js.
//
// The name of every picture, its stain, its animal and what its arrows mean come from the authors' own caption, read
// against the picture on 26 and 28 Dec 2026, not by faculty. `see` says what that caption names and the picture shows. A
// figure that a paper took from somebody else is left out.
//
//   read     [subject, topic, heading]: the note section that tells of the disease, where the notes have one
//   pictures at      lesions/pmc<number of the paper>-<figure><panel>: the file under public/figures/lesions/, cut
//                    out of the figure and made smaller by scripts/film-picture.mjs, nothing else
//            size    its width and height
//            animal  whose tissue it is, when it is not the row's `animal`
//            stain   when it is not H&E
//            mark    what the authors' arrows and letters point at, one to a line, "the mark: what it points at"
//                    (src/components/PictureRoom.jsx draws the ones it knows); a line without a colon is a remark
//            hard    too little to tell the lesion from this picture alone: left out of the round
// The source of a picture is found by the number in its name (PAPERS), so the two cannot part.

import { paperOf } from '../lib/paper-source.js';

const DOG = { th: 'สุนัข', en: 'Dog' };
const CAT = { th: 'แมว', en: 'Cat' };
const HORSE = { th: 'ม้า', en: 'Horse' };
const COW = { th: 'โค', en: 'Cattle' };
const GOAT = { th: 'แพะ', en: 'Goat' };
const PIG = { th: 'สุกร', en: 'Pig' };
const SHEEP = { th: 'แกะ', en: 'Sheep' };
const YAK = { th: 'จามรี', en: 'Yak' };
const MOUSE = { th: 'หนูทดลอง', en: 'Mouse' };
const PANGOLIN = { th: 'ลิ่นแอฟริกา', en: 'African white-bellied pangolin' };
const CHICKEN = { th: 'ไก่', en: 'Chicken' };
const CURLEW = { th: 'นกกระแตผี', en: 'Stone curlew' };

export const PAPERS = {
  4234530: { by: 'Porcellato et al.', year: 2014, journal: 'PLOS ONE', at: '10.1371/journal.pone.0112833' },
  9201985: { by: 'Palmieri et al.', year: 2022, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2022.881232' },
  10807167: { by: 'Schwarz et al.', year: 2024, journal: 'Parasites & Vectors', at: '10.1186/s13071-023-06101-8' },
  10985324: { by: 'Ruedas-Torres et al.', year: 2024, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2024.1330990' },
  11680214: { by: 'Rinaldi et al.', year: 2024, journal: 'Veterinary Sciences', at: '10.3390/vetsci11120628' },
  11758335: { by: 'Leandri et al.', year: 2025, journal: 'Animals', at: '10.3390/ani15020264' },
  12135076: { by: 'Hu et al.', year: 2025, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2025.1584975' },
  12170562: { by: 'Horgan et al.', year: 2025, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2025.1562904' },
  12474141: { by: 'Colom-Rivero et al.', year: 2025, journal: 'Veterinary Sciences', at: '10.3390/vetsci12090849' },
  12474455: { by: 'Nägler et al.', year: 2025, journal: 'Veterinary Sciences', at: '10.3390/vetsci12090869' },
  12523493: { by: 'Aradilla et al.', year: 2025, journal: 'Animals', at: '10.3390/ani15192892' },
  12737646: { by: 'Geurts et al.', year: 2025, journal: 'Veterinary Sciences', at: '10.3390/vetsci12121167' },
  13132691: { by: 'Park et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1822252' },
  13211511: { by: 'Appenzeller et al.', year: 2026, journal: 'Veterinary Sciences', at: '10.3390/vetsci13050459' },
  13244415: { by: 'Thomas et al.', year: 2026, journal: 'Journal of Small Animal Practice', at: '10.1111/jsap.70083' },
  13263259: { by: 'Alberti et al.', year: 2026, journal: 'Veterinary Research Communications', at: '10.1007/s11259-026-11347-5' },
  13283813: { by: 'Horrell et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1765994' },
  13347189: { by: 'Sampaio et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1855974' },
  13437343: { by: 'El-Shafaey et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1872270' },
  13517384: { by: 'Leandri et al.', year: 2026, journal: 'Veterinary Sciences', at: '10.3390/vetsci13080810' },
  13527958: { by: 'Horváth et al.', year: 2026, journal: 'Porcine Health Management', at: '10.1186/s40813-026-00528-y' },
  13548803: { by: 'Ezquerra-Durán et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1897478' },
  13585706: { by: 'Oliveira et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1952747' },
  13603732: { by: 'Yerlikaya et al.', year: 2026, journal: 'Animals', at: '10.3390/ani16182871' },
  13656399: { by: 'Akiyoshi & Hisasue', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1942467' },
  13603834: { by: 'Piazza et al.', year: 2026, journal: 'Animals', at: '10.3390/ani16182950' },
  13661326: { by: 'Kim et al.', year: 2026, journal: 'Frontiers in Veterinary Science', at: '10.3389/fvets.2026.1949754' },
  13665385: { by: 'Dincel et al.', year: 2026, journal: 'International Journal of Molecular Sciences', at: '10.3390/ijms27198577' },
  13773940: { by: 'Tres et al.', year: 2026, journal: 'Veterinary Research Communications', at: '10.1007/s11259-026-11636-z' },
  13776746: { by: 'Sousa et al.', year: 2026, journal: 'The Veterinary Quarterly', at: '10.1080/01652176.2026.2763284' },
  13803073: { by: 'Espíndula et al.', year: 2026, journal: 'International Journal of Molecular Sciences', at: '10.3390/ijms272210214' },
  13808607: { by: 'Martano et al.', year: 2026, journal: 'Veterinary Sciences', at: '10.3390/vetsci13111243' },
  13823908: { by: 'Soares et al.', year: 2026, journal: 'Veterinary Research Communications', at: '10.1007/s11259-026-11656-9' },
  13877924: { by: 'Köhler et al.', year: 2026, journal: 'NPJ Vaccines', at: '10.1038/s41541-026-01624-4' },
};

/** The paper a picture comes from, with its figure. */
export const sourceOf = ({ at }) => paperOf(PAPERS, at);

export const LESION_GROUPS = [
  { id: 'tumour', th: 'เนื้องอก', en: 'Tumours' },
  { id: 'viral', th: 'ไวรัส', en: 'Viruses' },
  { id: 'germ', th: 'แบคทีเรีย เชื้อรา ปรสิต', en: 'Bacteria, fungi and parasites' },
  { id: 'organ', th: 'โรคของอวัยวะ', en: 'Organ diseases' },
];

// Never offered beside each other in the naming round: without the special stain or the cell markers of the paper, one
// picture could be taken for the other.
export const LESIONS_APART = [
  ['t-cell-lymphoma', 'b-cell-lymphoma'], ['seminoma', 'b-cell-lymphoma'], ['seminoma', 't-cell-lymphoma'], ['mast-cell-tumour', 'b-cell-lymphoma'], ['mast-cell-tumour', 't-cell-lymphoma'],
  ['mast-cell-tumour', 'fibrosarcoma'], ['melanoma', 'fibrosarcoma'], ['osteosarcoma', 'fibrosarcoma'], ['melanoma', 'b-cell-lymphoma'],
  ['mammary-carcinoma', 'prostatic-carcinoma'], ['mammary-carcinoma', 'urothelial-carcinoma'], ['prostatic-carcinoma', 'urothelial-carcinoma'], ['mammary-carcinoma', 'squamous-cell-carcinoma'],
  ['prostatic-carcinoma', 'prostatic-hyperplasia'], ['squamous-metaplasia', 'squamous-cell-carcinoma'],
  ['interstitial-pneumonia', 'bronchopneumonia'], ['interstitial-pneumonia', 'fibrinous-pneumonia'], ['bronchopneumonia', 'fibrinous-pneumonia'],
  ['nocardial-pneumonia', 'tuberculosis'], ['fibrinous-pleuritis', 'fibrinous-pneumonia'],
  ['rabies-brain', 'pseudorabies-brain'], ['rabies-brain', 'distemper-brain'], ['pseudorabies-brain', 'distemper-brain'], ['distemper-brain', 'toxoplasma-brain'],
  ['papilloma', 'pox-skin'], ['papilloma', 'squamous-cell-carcinoma'], ['tuberculosis', 'pythiosis'], ['fip-vasculitis', 'pythiosis'],
];

export const LESIONS = [
  {
    id: 'mast-cell-tumour', group: 'tumour', en: 'Mast cell tumour', th: 'เนื้องอกเซลล์มาสต์', animal: DOG,
    see: {
      th: 'เซลล์กลมเรียงเป็นแผ่น นิวเคลียสกลม ชนิด high-grade ในภาพแรกมี eosinophil แทรกมาก ย้อม toluidine blue แล้วแกรนูลเป็นสีม่วง',
      en: 'Sheets of round cells with round nuclei. The high-grade tumour of the first picture is full of eosinophils. Toluidine blue turns the granules purple.',
    },
    pictures: [
      { at: 'lesions/pmc13548803-1', size: [1400, 1050] },
      { at: 'lesions/pmc13548803-2', size: [1400, 1050] },
      { at: 'lesions/pmc13548803-3', size: [1400, 1050], stain: 'Toluidine blue' },
    ],
  },
  {
    id: 'squamous-cell-carcinoma', group: 'tumour', en: 'Squamous cell carcinoma (SCC)', th: 'มะเร็งเซลล์สความัส (SCC)', animal: CAT,
    see: {
      th: 'เซลล์สความัสเพิ่มจำนวน เรียงเป็นแถวและกลุ่มแทรกลงไปในชั้น dermis มีเซลล์อักเสบปนรอบ ๆ',
      en: 'Squamous cells grow in cords and islands down into the dermis, with inflammatory cells around them.',
    },
    read: ['equine-medicine', 'equine-tumors', 'Squamous cell carcinoma (SCC)'],
    pictures: [
      { at: 'lesions/pmc13585706-3a', size: [1269, 716], mark: { th: 'ลูกศร: เซลล์มะเร็งแทรกลงใน dermis', en: 'Arrow: tumour cells growing into the dermis' } },
      { at: 'lesions/pmc13803073-1a', size: [763, 560], animal: DOG, mark: { th: 'จากในช่องปาก\nดอกจัน: เนื้อเกี่ยวพันที่มีเซลล์อักเสบเล็กน้อย', en: 'From the mouth\nAsterisk: stroma with a few inflammatory cells' } },
      { at: 'lesions/pmc13803073-1e', size: [769, 553], animal: DOG, mark: { th: 'จากในช่องปาก\nวงสีส้ม: lymphocyte ที่แทรกในกลุ่มเซลล์มะเร็ง', en: 'From the mouth\nOrange ring: lymphocytes among the tumour cells' } },
    ],
  },
  {
    id: 'melanoma', group: 'tumour', en: 'Malignant melanoma', th: 'มะเร็งเมลาโนมา', animal: DOG,
    see: {
      th: 'เซลล์สร้างเม็ดสีเรียงเป็นมัดและเป็นแผ่น บางบริเวณมีเม็ดสีน้ำตาลดำในเซลล์มาก บางบริเวณแทบไม่มี',
      en: 'Melanocytes in bundles and sheets. Brown-black pigment is plentiful in some areas and almost missing in others.',
    },
    read: ['equine-medicine', 'equine-tumors', 'Melanoma'],
    pictures: [
      { at: 'lesions/pmc11680214-1a', size: [388, 304] },
      { at: 'lesions/pmc11680214-1b', size: [388, 305], hard: true },
    ],
  },
  {
    id: 'sarcoid', group: 'tumour', en: 'Equine sarcoid', th: 'ซาร์คอยด์ในม้า', animal: HORSE,
    see: {
      th: 'fibroblast ใต้หนังกำพร้าเพิ่มมาก เรียงตั้งฉากเหมือนรั้ว (picket fence) หนังกำพร้าหนาและยื่น rete pegs ลงมา',
      en: 'Fibroblasts crowd under the epidermis and stand upright like a picket fence. The epidermis is thick and sends down rete pegs.',
    },
    read: ['equine-medicine', 'equine-tumors', 'Sarcoid'],
    pictures: [{ at: 'lesions/pmc13808607-1', size: [1400, 1118] }],
  },
  {
    id: 't-cell-lymphoma', group: 'tumour', en: 'Epitheliotropic T-cell lymphoma', th: 'มะเร็งต่อมน้ำเหลืองชนิด T-cell ที่เยื่อบุผิว', animal: DOG,
    see: {
      th: 'lymphocyte เนื้องอกขนาดกลางแทรกเต็มทั้งในเยื่อบุผิวและใต้เยื่อบุผิวของริมฝีปาก',
      en: 'Medium-sized neoplastic lymphocytes fill both the epithelium of the lip and the tissue under it.',
    },
    pictures: [{ at: 'lesions/pmc13656399-2', size: [865, 496] }],
  },
  {
    id: 'b-cell-lymphoma', group: 'tumour', en: 'Diffuse large B-cell lymphoma', th: 'มะเร็งต่อมน้ำเหลืองชนิด B-cell เซลล์ใหญ่', animal: DOG,
    see: {
      th: 'โครงสร้างต่อมน้ำเหลืองหายไป เหลือแผ่นทึบของ lymphocyte ตัวใหญ่ มีช่องใสของ tingible body macrophage กระจายอยู่',
      en: 'The lymph node has lost its structure. Dense sheets of large lymphocytes take its place, dotted with pale tingible body macrophages.',
    },
    pictures: [{ at: 'lesions/pmc13661326-3a', size: [861, 510] }],
  },
  {
    id: 'mammary-carcinoma', group: 'tumour', en: 'Mammary carcinoma', th: 'มะเร็งเต้านม', animal: CAT,
    see: {
      th: 'เซลล์เยื่อบุเนื้องอกเรียงเป็นกลุ่มและเป็นท่อ บางจุดตายตรงกลาง ภาพสุดท้ายคือเซลล์มะเร็งที่ลามไปต่อมน้ำเหลือง',
      en: 'Neoplastic epithelial cells in nests and tubules, some with a dead centre. The last picture shows the tumour spread to a lymph node.',
    },
    pictures: [
      { at: 'lesions/pmc13517384-1b', size: [773, 580], mark: { th: 'หัวลูกศร: เซลล์มะเร็ง\nดอกจัน: เนื้อตาย', en: 'Arrowheads: tumour cells\nAsterisks: necrosis' } },
      { at: 'lesions/pmc13517384-1c', size: [772, 578], mark: { th: 'หัวลูกศร: เซลล์มะเร็ง', en: 'Arrowheads: tumour cells' } },
      { at: 'lesions/pmc13517384-1d', size: [773, 580], hard: true, mark: { th: 'หัวลูกศร: เซลล์มะเร็งที่ลามมา\nดอกจัน: lymphocyte', en: 'Arrowheads: metastatic tumour cells\nAsterisk: lymphocytes' } },
    ],
  },
  {
    id: 'urothelial-carcinoma', group: 'tumour', en: 'Urothelial carcinoma', th: 'มะเร็งเยื่อบุทางเดินปัสสาวะ', animal: DOG,
    see: {
      th: 'เยื่อบุทางเดินปัสสาวะเพิ่มหลายชั้น ยื่นเป็นติ่งหรือจับเป็นกลุ่มคล้ายต่อมที่มีเนื้อตายตรงกลาง',
      en: 'Urothelium many layers thick, in fronds or in gland-like nests with dead cells in the middle.',
    },
    pictures: [
      { at: 'lesions/pmc13603834-5', size: [1396, 885], animal: CAT, mark: { th: 'ท่อปัสสาวะ\nลูกศรดำ: เนื้องอกแทนที่เยื่อบุ\nลูกศรสีน้ำเงิน: เนื้องอกลุกลามชั้นใต้เยื่อบุ', en: 'Urethra\nBlack arrow: tumour in place of the mucosa\nBlue arrow: tumour in the submucosa' } },
      { at: 'lesions/pmc13211511-2a', size: [342, 454], mark: { th: 'T: เนื้องอก\nI: เซลล์อักเสบ', en: 'T: tumour\nI: inflammation' } },
      { at: 'lesions/pmc13211511-2b', size: [330, 454], mark: { th: 'T: เนื้องอก\nN: เนื้อตายกลางกลุ่มเซลล์', en: 'T: tumour\nN: necrosis in the middle of a nest' } },
    ],
  },
  {
    id: 'prostatic-carcinoma', group: 'tumour', en: 'Prostatic carcinoma', th: 'มะเร็งต่อมลูกหมาก', animal: DOG,
    see: {
      th: 'มีหลายแบบ ภาพแรกเป็นท่อเล็ก ๆ ภาพสองยื่นเป็นติ่งในช่อง ภาพสามเซลล์เต็มช่องแล้วเหลือรูกลมเหมือนตะแกรง (cribriform)',
      en: 'It takes several forms: small tubules, then papillae inside the lumen, then lumens filled with cells that leave round holes like a sieve (cribriform).',
    },
    pictures: [
      { at: 'lesions/pmc9201985-12a', size: [349, 218] },
      { at: 'lesions/pmc9201985-12c', size: [349, 218], hard: true },
      { at: 'lesions/pmc9201985-12d', size: [347, 218] },
    ],
  },
  {
    id: 'seminoma', group: 'tumour', en: 'Seminoma', th: 'เนื้องอกเซลล์สืบพันธุ์ในอัณฑะ (Seminoma)', animal: DOG,
    see: {
      th: 'เซลล์กลมใหญ่ นิวเคลียสกลมเห็น nucleolus ชัด เริ่มจากอยู่ในท่ออสุจิ แล้วขยายเป็นแผ่นทึบ',
      en: 'Large round cells with round nuclei and clear nucleoli. They begin inside the seminiferous tubules, then spread as solid sheets.',
    },
    pictures: [
      { at: 'lesions/pmc11758335-2a', size: [358, 269], mark: { th: 'ดอกจัน: เซลล์เนื้องอก\nหัวลูกศร: Sertoli cell', en: 'Asterisks: tumour cells\nArrowheads: Sertoli cells' } },
      { at: 'lesions/pmc11758335-2c', size: [356, 268], mark: { th: 'ดอกจัน: เซลล์เนื้องอก', en: 'Asterisks: tumour cells' } },
    ],
  },
  {
    id: 'sertoli-cell-tumour', group: 'tumour', en: 'Sertoli cell tumour', th: 'เนื้องอก Sertoli cell', animal: DOG,
    see: {
      th: 'ท่อมีแต่ Sertoli cell เนื้องอก ตัวยาวเรียงขนานกันเหมือนรั้ว ไม่มีเซลล์สร้างอสุจิเหลือ',
      en: 'Tubules filled only by long neoplastic Sertoli cells standing side by side. No sperm-forming cells are left.',
    },
    pictures: [{ at: 'lesions/pmc11758335-4a', size: [348, 259], mark: { th: 'หัวลูกศร: Sertoli cell เนื้องอก', en: 'Arrowheads: neoplastic Sertoli cells' } }],
  },
  {
    id: 'osteosarcoma', group: 'tumour', en: 'Osteosarcoma', th: 'มะเร็งกระดูก (Osteosarcoma)',
    see: {
      th: 'เซลล์เนื้องอกรูปกระสวยสร้าง osteoid เห็นเป็นปื้นและแถบสีชมพูเนียน รายนี้เกิดนอกกระดูก รอบผ้าก๊อซที่ค้างในช่องท้อง',
      en: 'Neoplastic spindle cells lay down osteoid, the smooth pink islands and bars. This one grew outside bone, around a gauze left in the belly.',
    },
    pictures: [
      { at: 'lesions/pmc13244415-3b', size: [681, 360] },
      { at: 'lesions/pmc13244415-3a', size: [674, 347] },
    ],
  },
  {
    id: 'fibrosarcoma', group: 'tumour', en: 'Fibrosarcoma', th: 'มะเร็ง fibroblast (Fibrosarcoma)',
    see: {
      th: 'fibroblast เนื้องอกตัวอวบเรียงเป็นสายหลวม ๆ ขนาดเซลล์และนิวเคลียสต่างกันมาก',
      en: 'Plump neoplastic fibroblasts in loose streams. Cells and nuclei differ greatly in size.',
    },
    pictures: [{ at: 'lesions/pmc13244415-4a', size: [676, 462] }],
  },
  {
    id: 'papilloma', group: 'viral', en: 'Viral papilloma', th: 'หูดจากไวรัส (Papilloma)', animal: DOG,
    see: {
      th: 'ชั้นเคราตินหนา เซลล์ชั้นบนบวมมีวงใสรอบนิวเคลียส (koilocyte) และมี inclusion body ในนิวเคลียส',
      en: 'Thick keratin on top. The upper cells are swollen with a clear ring around the nucleus (koilocytes), and some nuclei hold an inclusion body.',
    },
    read: ['equine-medicine', 'equine-infectious', 'Viral papillomatosis หรือหูด'],
    pictures: [{ at: 'lesions/pmc4234530-1', size: [668, 891], mark: { th: 'ลูกศร: inclusion body', en: 'Arrow: inclusion body' } }],
  },
  {
    id: 'distemper-brain', group: 'viral', en: 'Canine distemper encephalitis', th: 'สมองอักเสบจากไข้หัดสุนัข', animal: DOG,
    see: {
      th: 'inclusion body สีชมพูในนิวเคลียส เนื้อขาวของ cerebellum เป็นช่องว่างจากการเสีย myelin ระยะเรื้อรังมีเซลล์อักเสบล้อมหลอดเลือดหนา',
      en: 'Pink inclusion bodies inside nuclei. The white matter of the cerebellum turns spongy as myelin is lost. In the chronic form, thick cuffs of inflammatory cells ring the vessels.',
    },
    pictures: [
      { at: 'lesions/pmc12474455-5c', size: [386, 290], mark: { th: 'ลูกศร: inclusion body ในนิวเคลียส', en: 'Arrows: inclusion bodies in the nucleus' } },
      { at: 'lesions/pmc12474455-5a', size: [386, 291], mark: { th: 'ลูกศร: ช่องว่างในเนื้อขาว', en: 'Arrows: vacuoles in the white matter' } },
      { at: 'lesions/pmc12474455-5b', size: [387, 290], stain: 'Luxol fast blue', mark: { th: 'ลูกศร: จุดที่ myelin หาย', en: 'Arrows: loss of myelin' } },
      { at: 'lesions/pmc12474455-5d', size: [387, 291] },
    ],
  },
  {
    id: 'rabies-brain', group: 'viral', en: 'Rabies encephalitis (Negri body)', th: 'สมองอักเสบจากพิษสุนัขบ้า (Negri body)', animal: DOG,
    see: {
      th: 'Negri body ก้อนสีชมพูแดงใน cytoplasm ของ Purkinje cell ที่ cerebellum ภาพเล็กมุมขวาคือภาพขยาย',
      en: 'A Negri body, pinkish red, in the cytoplasm of a Purkinje cell of the cerebellum. The inset shows it closer.',
    },
    read: ['com5', 'rabies', 'Diagnosis'],
    pictures: [{ at: 'lesions/pmc12474455-7c', size: [334, 247], mark: { th: 'ลูกศร: Negri body', en: 'Arrow: Negri body' } }],
  },
  {
    id: 'pseudorabies-brain', group: 'viral', en: 'Pseudorabies encephalitis', th: 'สมองอักเสบจากพิษสุนัขบ้าเทียม', animal: DOG,
    see: {
      th: 'เซลล์ประสาทที่ก้านสมองมี inclusion body ในนิวเคลียส ต่างจากพิษสุนัขบ้าที่อยู่ใน cytoplasm',
      en: 'Neurons of the brain stem carry inclusion bodies inside the nucleus. In rabies they lie in the cytoplasm.',
    },
    read: ['swine-clinic', 'swine-prv-je', 'Pseudorabies: เชื้อ และลักษณะของโรค'],
    pictures: [{ at: 'lesions/pmc12474455-7a', size: [334, 248], mark: { th: 'ลูกศร: inclusion body ในนิวเคลียส', en: 'Arrows: inclusion bodies in the nucleus' } }],
  },
  {
    id: 'pox-skin', group: 'viral', en: 'Avian pox (Bollinger bodies)', th: 'ฝีดาษนก (Bollinger body)', animal: CURLEW,
    see: {
      th: 'หนังกำพร้าหนามาก เซลล์บวมและมี Bollinger body สีชมพูใน cytoplasm',
      en: 'A very thick epidermis. Its swollen cells hold Bollinger bodies, pink in the cytoplasm.',
    },
    read: ['avian-medicine', 'avian-pox', 'การวินิจฉัย (Diagnosis)'],
    pictures: [
      { at: 'lesions/pmc13776746-3b', size: [745, 559], animal: CHICKEN },
      { at: 'lesions/pmc12474141-3a', size: [364, 273], mark: { th: 'ภาพเล็ก: Bollinger body ใกล้ ๆ', en: 'Inset: Bollinger bodies closer' } },
    ],
  },
  {
    id: 'fip-vasculitis', group: 'viral', en: 'Vasculitis in FIP', th: 'หลอดเลือดอักเสบใน FIP', animal: CAT,
    see: {
      th: 'หลอดเลือดอักเสบ มี macrophage ปน neutrophil (pyogranuloma) แน่นอยู่รอบ ๆ',
      en: 'An inflamed vessel, with macrophages and some neutrophils (pyogranulomatous inflammation) packed around it.',
    },
    pictures: [
      { at: 'lesions/pmc13773940-2b', size: [799, 599], mark: { th: 'กระเพาะอาหาร ชั้นใต้เยื่อบุ\nลูกศรดำ: หลอดเลือดที่อักเสบ\nหัวลูกศรเหลือง: pyogranuloma', en: 'Stomach, submucosa\nBlack arrow: the inflamed vessel\nYellow arrowheads: pyogranulomatous inflammation' } },
      { at: 'lesions/pmc13773940-2d', size: [799, 596], mark: { th: 'รอบหลอดเลือดของกระเพาะอาหาร\nลูกศรขาว: macrophage\nหัวลูกศรขาว: neutrophil', en: 'Around a vessel of the stomach\nWhite arrows: macrophages\nWhite arrowheads: neutrophils' } },
      { at: 'lesions/pmc12523493-3b', size: [343, 256], mark: { th: 'ผนังชั้นกลางเป็นช่องว่าง ผู้เขียนระบุว่าเข้าได้กับ FIP\nหัวลูกศร: ผนังหลอดเลือดที่อักเสบ', en: 'The middle of the wall is vacuolated. The authors call it compatible with FIP.\nArrowhead: the inflamed vessel wall' } },
    ],
  },
  {
    id: 'lumpy-skin', group: 'viral', en: 'Lumpy skin disease', th: 'ลัมปี สกิน', animal: YAK,
    see: {
      th: 'หลอดเลือดในชั้น dermis อักเสบ มีเซลล์อักเสบล้อมเป็นวง ผิวหนังบวมน้ำจนชั้น epidermis แยกเป็นช่อง',
      en: 'Inflamed vessels in the dermis, ringed by inflammatory cells. Oedema opens gaps under the epidermis.',
    },
    pictures: [
      { at: 'lesions/pmc12135076-3d', size: [344, 300], mark: { th: 'วงรีสีฟ้า: arteriole ที่ผนังอักเสบ', en: 'Blue oval: an arteriole with an inflamed wall' } },
      { at: 'lesions/pmc12135076-3b', size: [344, 300], mark: { th: 'วงรีสีฟ้า: หลอดเลือดที่อักเสบ\nลูกศรในช่องขยาย: inclusion body ใน cytoplasm', en: 'Blue oval: an inflamed vessel\nArrow in the inset: an inclusion body in the cytoplasm' } },
      { at: 'lesions/pmc12135076-3a', size: [353, 307], mark: { th: 'ลูกศรสีฟ้า: บริเวณบวมน้ำ', en: 'Blue arrows: oedema' }, hard: true },
    ],
  },
  {
    id: 'interstitial-pneumonia', group: 'viral', en: 'Interstitial pneumonia (PRRS)', th: 'ปอดอักเสบแบบ interstitial จาก PRRS', animal: PIG,
    see: {
      th: 'ผนังถุงลมหนาเพราะ macrophage และ lymphocyte แทรกเข้ามา ยิ่งรุนแรง ช่องอากาศยิ่งเหลือน้อย',
      en: 'The alveolar walls are thick with macrophages and lymphocytes. The worse it is, the less air space is left.',
    },
    read: ['swine-clinic', 'swine-repro', 'PRRS (porcine reproductive and respiratory syndrome)'],
    pictures: [
      { at: 'lesions/pmc10985324-2b', size: [352, 266], mark: { th: 'ช่องขยาย: syncytium', en: 'Inset: a syncytium' } },
      { at: 'lesions/pmc10985324-3d', size: [349, 263], mark: { th: 'คะแนน 4: รุนแรงทั่วทั้งปอด', en: 'Score 4: severe and diffuse' } },
      { at: 'lesions/pmc10985324-3a', size: [347, 265], mark: { th: 'คะแนน 1: ผนังถุงลมหนาขึ้นเล็กน้อย', en: 'Score 1: the walls are only a little thicker' }, hard: true },
    ],
  },
  {
    id: 'fibrinous-pleuritis', group: 'viral', en: 'Fibrinous pleuritis', th: 'เยื่อหุ้มปอดอักเสบแบบมี fibrin', animal: PIG,
    see: {
      th: 'เยื่อหุ้มปอดหนาเพราะมี fibrin สีชมพูเข้มเกาะเป็นก้อนที่ผิว สุกรตัวนี้ติด PRRSV สายพันธุ์รุนแรง',
      en: 'The pleura is thickened by deep pink clumps of fibrin on its surface. This pig had a virulent PRRSV strain.',
    },
    read: ['swine-clinic', 'swine-pornchalit-set', 'โรคเยื่อหุ้มปอดและปอดอักเสบในสุกร (APP) ทั้งชุด'],
    pictures: [{ at: 'lesions/pmc10985324-5a', size: [347, 263] }],
  },
  {
    id: 'tuberculosis', group: 'germ', en: 'Tuberculous granuloma', th: 'แกรนูโลมาจากวัณโรค', animal: COW,
    see: {
      th: 'ตรงกลางเป็นเนื้อตายแบบเนยแข็งและมีหินปูนสีม่วงเข้ม รอบ ๆ มีเซลล์อักเสบกับ Langhans giant cell วงนอกเป็นพังผืด',
      en: 'A cheesy dead centre with dark purple mineral, then inflammatory cells and Langhans giant cells, then a rim of fibrous tissue.',
    },
    read: ['zoonoses', 'zoo-bacterial', 'Zoonotic tuberculosis (Mycobacterium bovis)'],
    pictures: [
      { at: 'lesions/pmc13263259-2a', size: [796, 613], mark: { th: 'ดอกจัน: เนื้อตายแบบเนยแข็ง', en: 'Asterisk: caseous necrosis' } },
      { at: 'lesions/pmc13877924-4c', size: [502, 756], animal: GOAT, mark: { th: 'N: เนื้อตาย\nM: หินปูน\nกรอบ: บริเวณของภาพถัดไป', en: 'N: necrosis\nM: mineral\nBox: the area of the next picture' } },
      { at: 'lesions/pmc13877924-4d', size: [526, 755], animal: GOAT, mark: { th: 'N: เนื้อตาย\nM: หินปูน\nI: เซลล์อักเสบ\nF: พังผืด', en: 'N: necrosis\nM: mineral\nI: inflammatory cells\nF: fibrous tissue' } },
      { at: 'lesions/pmc13263259-2d', size: [797, 638], hard: true, mark: { th: 'ลูกศร: Langhans giant cell', en: 'Arrow: Langhans giant cell' } },
      { at: 'lesions/pmc13263259-2e', size: [798, 632], mark: { th: 'ดอกจัน: หินปูน\nลูกศร: neutrophil', en: 'Asterisk: mineral\nArrow: neutrophils' } },
      { at: 'lesions/pmc13263259-2f', size: [797, 636], stain: 'Ziehl-Neelsen', hard: true, mark: { th: 'ลูกศร: เชื้อติดสี acid-fast ใน giant cell', en: 'Arrows: acid-fast bacilli in a giant cell' } },
    ],
  },
  {
    id: 'bronchopneumonia', group: 'germ', en: 'Suppurative bronchopneumonia', th: 'หลอดลมและปอดอักเสบเป็นหนอง', animal: SHEEP,
    see: {
      th: 'neutrophil อัดเต็มถุงลมและ bronchiole แทบไม่เหลือช่องอากาศ ถ้ารุนแรงขึ้นมีเนื้อตายสีชมพูปน',
      en: 'Neutrophils pack the alveoli and bronchioles, with almost no air space left. When it is worse, pink dead tissue appears among them.',
    },
    pictures: [
      { at: 'lesions/pmc13603732-2d', size: [570, 426], mark: { th: 'ลูกศรเหลือง: neutrophil ในถุงลม', en: 'Yellow arrows: neutrophils in the alveoli' } },
      { at: 'lesions/pmc13603732-2c', size: [570, 426], mark: { th: 'ระยะต้น\nลูกศรเหลือง: neutrophil\nลูกศรดำ: หลอดเลือดฝอยคั่งเลือด\nดอกจัน: บวมน้ำในถุงลม', en: 'Earlier\nYellow arrows: neutrophils\nBlack arrow: congested capillaries\nAsterisk: oedema in the alveoli' } },
      { at: 'lesions/pmc13603732-3a', size: [561, 419], mark: { th: 'มีเนื้อตาย\nลูกศรดำ: เศษเนื้อตาย\nลูกศรเหลือง: neutrophil', en: 'With necrosis\nBlack arrows: dead debris\nYellow arrow: neutrophils' } },
      { at: 'lesions/pmc10985324-4c', size: [347, 262], animal: PIG, mark: { th: 'สุกรที่ติด PRRSV สายพันธุ์รุนแรง\nลูกศร: bronchiole ที่มีหนองเต็ม\nหัวลูกศร: granulocyte', en: 'A pig with a virulent PRRSV strain\nArrow: a bronchiole full of pus\nArrowheads: granulocytes' } },
      { at: 'lesions/pmc13603732-2a', size: [570, 426], mark: { th: 'ปอดปกติไว้เทียบ\nbr: หลอดลม\nbl: bronchiole\na: ถุงลม', en: 'A healthy lung, to compare\nbr: bronchus\nbl: bronchiole\na: alveoli' }, hard: true },
    ],
  },
  {
    id: 'fibrinous-pneumonia', group: 'germ', en: 'Fibrinous pneumonia', th: 'ปอดอักเสบแบบมี fibrin', animal: SHEEP,
    see: {
      th: 'fibrin สีชมพูจางอยู่ในถุงลม ปนกับ neutrophil บางแห่งมี oat cell รูปรีเรียงเป็นกลุ่ม บางแห่งเลือดออก',
      en: 'Pale pink fibrin lies in the alveoli among neutrophils. Some areas hold swirls of spindle-shaped oat cells, others bleed.',
    },
    pictures: [
      { at: 'lesions/pmc13603732-3c', size: [561, 419], mark: { th: 'ระหว่างลูกศรแดง: กลุ่ม oat cell', en: 'Between the red arrows: a cluster of oat cells' } },
      { at: 'lesions/pmc13603732-3b', size: [560, 419], mark: { th: 'ดอกจัน: fibrin ในถุงลม\nลูกศรเหลือง: neutrophil', en: 'Asterisks: fibrin in the alveoli\nYellow arrows: neutrophils' } },
      { at: 'lesions/pmc13603732-3d', size: [561, 419], mark: { th: 'ดาว: เลือดออก', en: 'Star: bleeding' } },
    ],
  },
  {
    id: 'nocardial-pneumonia', group: 'germ', en: 'Nocardial pneumonia', th: 'ปอดอักเสบจาก Nocardia', animal: CAT,
    see: {
      th: 'กลุ่มแบคทีเรียเส้นสายสีชมพูเข้มมีขอบ Splendore-Hoeppli อยู่กลางเนื้อตาย ล้อมด้วยเซลล์อักเสบแน่น',
      en: 'A deep pink mass of thread-like bacteria with a Splendore-Hoeppli rim sits in dead tissue, packed around by inflammatory cells.',
    },
    pictures: [{ at: 'lesions/pmc13347189-2a', size: [378, 283] }],
  },
  {
    id: 'lungworm-pneumonia', group: 'germ', en: 'Lungworm pneumonia (Aelurostrongylus)', th: 'ปอดอักเสบจากพยาธิปอดแมว (Aelurostrongylus)', animal: CAT,
    see: {
      th: 'ในถุงลมมีไข่พยาธิกลม ๆ ที่มีตัวอ่อนข้างใน ถุงลมพองและผนังบางแห่งขาด',
      en: 'Round eggs with embryos inside lie in the alveoli. The air spaces are stretched and some walls are torn.',
    },
    pictures: [{ at: 'lesions/pmc13347189-2c', size: [378, 283], mark: { th: 'ลูกศร: ไข่ที่มีตัวอ่อน', en: 'Arrow: an egg with an embryo' } }],
  },
  {
    id: 'pythiosis', group: 'germ', en: 'Pythiosis', th: 'พิธิโอซิส (Pythiosis)', animal: HORSE,
    see: {
      th: 'แกรนูโลมาที่แกนกลางเป็นเนื้อตายสีชมพูแดงมีรอยแตก ย้อมเงิน (GMS) เห็นเส้น hyphae ผนังดำที่แทบไม่มี septum',
      en: 'A granuloma around a cracked, bright pink dead core. Silver stain (GMS) shows hyphae with black walls and hardly any septa.',
    },
    read: ['vet-microbio-1', 'microbio-1--aquatic-fungi', 'Cutaneous pythiosis และ kunkers'],
    pictures: [
      { at: 'lesions/pmc13437343-4a', size: [555, 289] },
      { at: 'lesions/pmc13437343-4b', size: [555, 290], mark: { th: 'ลูกศร: รอยแตกที่ขอบเนื้อตาย\nหัวลูกศร: เซลล์ที่เรียงล้อม', en: 'Arrow: cracks at the edge of the dead core\nArrowhead: palisading cells' } },
      { at: 'lesions/pmc13823908-1d', size: [797, 599], animal: CAT, stain: 'GMS' },
      { at: 'lesions/pmc13823908-1c', size: [794, 599], animal: CAT, hard: true, mark: { th: 'หัวลูกศร: hyphae ที่ไม่ติดสี', en: 'Arrowhead: unstained hyphae' } },
    ],
  },
  {
    id: 'proliferative-ileitis', group: 'germ', en: 'Proliferative ileitis (Lawsonia)', th: 'ลำไส้เล็กหนาตัวจาก Lawsonia', animal: PIG,
    see: {
      th: 'เยื่อเมือก ileum หนาเพราะ crypt เพิ่มจำนวนและแตกแขนง ย้อม Warthin-Starry เห็นเชื้อแท่งโค้งเล็ก ๆ ที่ขอบบนของเซลล์ crypt',
      en: 'The mucosa of the ileum is thick with branching, overgrown crypts. Warthin-Starry shows small curved rods along the top of the crypt cells.',
    },
    read: ['swine-clinic', 'swine-ileitis-bacti', 'Proliferative enteropathy (ileitis): ชื่อ รูปแบบ สาเหตุ และพยาธิกำเนิด'],
    pictures: [
      { at: 'lesions/pmc13527958-2a', size: [799, 454] },
      { at: 'lesions/pmc13527958-3a', size: [799, 454], stain: 'Warthin-Starry', mark: { th: 'ลูกศร: เชื้อใน cytoplasm ด้านบนของเซลล์', en: 'Arrow: bacteria in the upper cytoplasm' } },
    ],
  },
  {
    id: 'toxoplasma-brain', group: 'germ', en: 'Toxoplasmic encephalitis', th: 'สมองอักเสบจาก Toxoplasma', animal: MOUSE,
    see: {
      th: 'ซีสต์กลมของ Toxoplasma gondii ในเนื้อสมอง ข้างในมี bradyzoite แน่น ระยะต่อมามีกลุ่ม glial cell รวมเป็นก้อน',
      en: 'A round cyst of Toxoplasma gondii in the brain, packed with bradyzoites. Later, glial cells gather into nodules.',
    },
    read: ['com5', 'gi-protozoa', 'Toxoplasma gondii'],
    pictures: [
      { at: 'lesions/pmc13665385-2b', size: [786, 592], mark: { th: 'ลูกศร: ซีสต์', en: 'Arrow: tissue cyst' } },
      { at: 'lesions/pmc13665385-2a', size: [744, 592], mark: { th: 'ลูกศร: ซีสต์\nกรอบ: บริเวณของภาพก่อนหน้า', en: 'Arrow: tissue cyst\nBox: the area of the picture before' } },
      { at: 'lesions/pmc13665385-2c', size: [786, 592], hard: true, mark: { th: 'ลูกศร: ก้อนของ glial cell', en: 'Arrow: glial nodule' } },
    ],
  },
  {
    id: 'demodicosis', group: 'germ', en: 'Demodicosis', th: 'ขี้เรื้อนรูขุมขน (Demodex)', animal: PIG,
    see: {
      th: 'รูขุมขนพองเป็นถุงใหญ่ ผนังหนาตัว ข้างในอัดแน่นด้วยไร Demodex ทุกระยะ',
      en: 'Hair follicles swell into large sacs with thick walls, packed with Demodex mites of every stage.',
    },
    read: ['com4', 'derm-parasitic', 'Mites — comparison'],
    pictures: [
      { at: 'lesions/pmc10807167-3', size: [1400, 1122], mark: { th: 'ช่องขยาย: ไรจำนวนมากในรูขุมขน', en: 'Inset: masses of mites in a follicle' } },
      { at: 'lesions/pmc10807167-2', size: [896, 747], mark: { th: 'ดอกจัน: รูขุมขนที่มีไร\nลูกศร: รูขุมขนปกติ\nหัวลูกศร: ต่อมไขมัน', en: 'Asterisks: follicles with mites\nArrow: a normal follicle\nArrowhead: a sebaceous gland' } },
    ],
  },
  {
    id: 'babesia-liver', group: 'germ', en: 'Liver in babesiosis (Babesia rossi)', th: 'ตับในโรค babesiosis (Babesia rossi)', animal: DOG,
    see: {
      th: 'Kupffer cell โตและมี hemosiderin ใน portal vein มีเม็ดเลือดขาวกลุ่ม monocyte จับเป็นก้อน รอบ central vein เซลล์ตับตายและมีน้ำดีค้าง',
      en: 'Kupffer cells are swollen and hold haemosiderin. Monocyte-like cells clump in the portal vein. Around the central vein, liver cells die and bile is trapped.',
    },
    read: ['vet-parasit-1', 'parasit-1--lect-9-2-blood-apicomplexa', 'Canine babesiosis'],
    pictures: [
      { at: 'lesions/pmc13283813-1c', size: [378, 288], mark: { th: 'วงประ: เม็ดเลือดขาวจับเป็นก้อนใน portal vein (PV)\nBD: ท่อน้ำดี\nHA: hepatic arteriole\nL: หลอดน้ำเหลือง', en: 'Dashed ring: white cells clumped in the portal vein (PV)\nBD: bile duct\nHA: hepatic arteriole\nL: lymph capillary' } },
      { at: 'lesions/pmc13283813-1e', size: [378, 286], mark: { th: 'หัวลูกศร: เซลล์ตับที่ตาย\nลูกศร: น้ำดีค้างในเซลล์\nCV: central vein', en: 'Arrowheads: dead liver cells\nArrows: bile inside cells\nCV: central vein' } },
      { at: 'lesions/pmc13283813-1b', size: [380, 285], mark: { th: 'หัวลูกศร: Kupffer cell ที่มี hemosiderin\nลูกศร: space of Disse ที่กว้างขึ้น', en: 'Arrowheads: Kupffer cells with haemosiderin\nArrows: widened spaces of Disse' }, hard: true },
      { at: 'lesions/pmc13283813-1a', size: [378, 285], mark: { th: 'ตับปกติไว้เทียบ\nลูกศร: sinusoid\nCV: central vein', en: 'A healthy liver, to compare\nArrows: sinusoids\nCV: central vein' }, hard: true },
    ],
  },
  {
    id: 'pemphigus-foliaceus', group: 'organ', en: 'Pemphigus foliaceus', th: 'เพมฟิกัส โฟเลียเชียส', animal: CAT,
    see: {
      th: 'ตุ่มหนองใต้ชั้นเคราติน ข้างในมีเซลล์ผิวหนังที่หลุดจากกันเป็นตัวกลม ๆ (acantholytic keratinocyte) ปนกับ neutrophil',
      en: 'A pustule under the keratin. Inside, keratinocytes that have let go of each other float as round cells among neutrophils (acantholysis).',
    },
    read: ['com4', 'derm-autoimmune', 'Pemphigus complex'],
    pictures: [{ at: 'lesions/pmc13132691-2b', size: [377, 258] }],
  },
  {
    id: 'hepatic-lipidosis', group: 'organ', en: 'Hepatic lipidosis', th: 'ไขมันพอกตับ', animal: PANGOLIN,
    see: {
      th: 'เซลล์ตับบวมเพราะมีหยดไขมันกลมใสขนาดใหญ่ ทั้งตับจึงดูเป็นรูพรุน',
      en: 'Liver cells are swollen by large, clear, round drops of fat, so the whole liver looks full of holes.',
    },
    pictures: [{ at: 'lesions/pmc12170562-2b', size: [394, 281] }],
  },
  {
    id: 'islet-amyloid', group: 'organ', en: 'Islet amyloid', th: 'Amyloid ใน islet ของตับอ่อน', animal: CAT,
    see: {
      th: 'islet ของแมวเบาหวาน เซลล์บวมน้ำ ขอบ islet มี amyloid เนื้อเนียนติดสี Congo red เป็นสีส้มอิฐ',
      en: 'An islet of a diabetic cat. Its cells are swollen, and smooth amyloid at the edge takes up Congo red as brick orange.',
    },
    pictures: [{ at: 'lesions/pmc12737646-1', size: [773, 599], stain: 'Congo red' }],
  },
  {
    id: 'prostatic-hyperplasia', group: 'organ', en: 'Prostatic hyperplasia', th: 'ต่อมลูกหมากโต', animal: DOG,
    see: {
      th: 'ต่อมขยายใหญ่ มีติ่งยื่นเข้าไปในช่องมาก เนื้อเกี่ยวพันเหลือน้อย ภาพที่สองต่อมพองเป็นถุง (complex hyperplasia)',
      en: 'Large glands with many folds reaching into the lumen and little stroma left. In the second picture they swell into cysts (complex hyperplasia).',
    },
    pictures: [
      { at: 'lesions/pmc9201985-6a', size: [348, 216] },
      { at: 'lesions/pmc9201985-6b', size: [346, 216], mark: { th: 'ลูกศร: กลุ่มเซลล์อักเสบ', en: 'Arrows: clusters of inflammatory cells' } },
    ],
  },
  {
    id: 'prostatitis', group: 'organ', en: 'Prostatitis', th: 'ต่อมลูกหมากอักเสบ', animal: DOG,
    see: {
      th: 'แบบเฉียบพลันมี neutrophil เต็มต่อม แบบ pyogranuloma มี neutrophil ปน macrophage จนมองไม่เห็นรูปต่อม',
      en: 'In the acute form neutrophils fill the glands. In the pyogranulomatous form neutrophils and macrophages wipe the glands out.',
    },
    pictures: [
      { at: 'lesions/pmc9201985-7a', size: [350, 217], mark: { th: 'ดอกจัน: neutrophil\nลูกศร: เยื่อบุต่อมที่ตอบสนอง', en: 'Asterisks: neutrophils\nArrows: reactive gland cells' } },
      { at: 'lesions/pmc9201985-7b', size: [345, 217], hard: true },
    ],
  },
  {
    id: 'prostatic-atrophy', group: 'organ', en: 'Prostatic atrophy after castration', th: 'ต่อมลูกหมากฝ่อหลังตอน', animal: DOG,
    see: {
      th: 'ต่อมเหลือเป็นท่อเล็ก ๆ บุด้วยเซลล์ชั้นเดียว ที่เหลือเป็นเนื้อเกี่ยวพัน',
      en: 'The glands shrink to small tubules with a single layer of cells. The rest is stroma.',
    },
    pictures: [{ at: 'lesions/pmc9201985-8', size: [699, 436] }],
  },
  {
    id: 'squamous-metaplasia', group: 'organ', en: 'Squamous metaplasia of the prostate', th: 'ต่อมลูกหมากเปลี่ยนเป็นเยื่อบุสความัส', animal: DOG,
    see: {
      th: 'ต่อมบุด้วยเยื่อบุสความัสหลายชั้นแทนเซลล์เดิม ในช่องมีแผ่นเคราติน พบในสุนัขที่มี Sertoli cell tumour',
      en: 'The glands are lined by many layers of squamous cells, with flakes of keratin inside. This dog had a Sertoli cell tumour.',
    },
    pictures: [{ at: 'lesions/pmc9201985-10', size: [699, 436], mark: { th: 'ดอกจัน: เคราตินและเซลล์ที่หลุดในช่อง', en: 'Asterisks: keratin and shed cells in the lumen' } }],
  },
];
