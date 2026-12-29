// The whole dog of the Visible dog data set. Its organs are the source's own pieces, under the source's names; its
// skeleton came as one surface, which scripts/atlas-bones divides into the bones below.

/** Rows of [id, English, Thai, Latin]. A row with two numbers more stands for that many bones, numbered from the
 *  first to the last. An id that begins with "*" stands for a left and a right bone; a "*" in the English name is
 *  where the side is said. */
const SKELETON = [
  ['ศีรษะ', [
    ['skull', 'Skull', 'กะโหลก', 'Cranium'],
    ['mandible', 'Mandible', 'กระดูกขากรรไกรล่าง', 'Mandibula'],
    ['hyoid', 'Hyoid apparatus', 'กระดูกไฮออยด์', 'Apparatus hyoideus'],
  ]],
  ['กระดูกสันหลัง', [
    ['atlas', 'Atlas (C1)', 'กระดูกแอตลาส (C1)', 'Atlas'],
    ['axis', 'Axis (C2)', 'กระดูกแอกซิส (C2)', 'Axis'],
    ['c', 'Cervical vertebra', 'กระดูกสันหลังส่วนคอ', 'Vertebra cervicalis', 3, 7],
    ['t', 'Thoracic vertebra', 'กระดูกสันหลังส่วนอก', 'Vertebra thoracica', 1, 13],
    ['l', 'Lumbar vertebra', 'กระดูกสันหลังส่วนเอว', 'Vertebra lumbalis', 1, 7],
    ['sacrum', 'Sacrum', 'กระดูกกระเบนเหน็บ', 'Os sacrum'],
    ['caudal-vertebrae', 'Caudal vertebrae', 'กระดูกสันหลังส่วนหาง', 'Vertebrae caudales'],
  ]],
  ['ทรวงอก', [
    ['sternum', 'Sternum and costal cartilages', 'กระดูกอกและกระดูกอ่อนซี่โครง', 'Sternum et cartilagines costales'],
    ['*rib-', 'Rib', 'กระดูกซี่โครง', 'Costa', 1, 13],
  ]],
  ['ขาหน้า', [
    ['*scapula', 'Scapula', 'กระดูกสะบัก', 'Scapula'],
    ['*humerus', 'Humerus', 'กระดูกต้นแขน', 'Humerus'],
    ['*radius', 'Radius', 'กระดูกเรเดียส', 'Radius'],
    ['*ulna', 'Ulna', 'กระดูกอัลนา', 'Ulna'],
    ['*carpus', 'Carpal bones', 'กระดูกข้อมือ', 'Ossa carpi'],
    ['*metacarpus', 'Metacarpal bones', 'กระดูกฝ่ามือ', 'Ossa metacarpalia'],
    ['*forepaw', 'Digits of the * forepaw', 'กระดูกนิ้วเท้าหน้า', 'Ossa digitorum manus'],
  ]],
  ['ขาหลัง', [
    ['*hip-bone', 'Hip bone', 'กระดูกเชิงกราน', 'Os coxae'],
    ['*femur', 'Femur', 'กระดูกต้นขา', 'Os femoris'],
    ['*tibia', 'Tibia', 'กระดูกทิเบีย', 'Tibia'],
    ['*fibula', 'Fibula', 'กระดูกฟิบูลา', 'Fibula'],
    ['*tarsus', 'Tarsal bones', 'กระดูกข้อเท้า', 'Ossa tarsi'],
    ['*calcaneus', 'Calcaneus', 'กระดูกส้นเท้า', 'Calcaneus'],
    ['*metatarsus', 'Metatarsal bones', 'กระดูกฝ่าเท้า', 'Ossa metatarsalia'],
    ['*hindpaw', 'Digits of the * hindpaw', 'กระดูกนิ้วเท้าหลัง', 'Ossa digitorum pedis'],
  ]],
];

/** The source's own pieces, by system: [id, English, Thai]. */
const COVERS = [
  ['ผิวหนัง', [
    ['skin', 'Skin', 'ผิวหนัง'],
  ]],
  ['กล้ามเนื้อ', [
    ['muscle', 'Muscle', 'กล้ามเนื้อรวม'],
  ]],
];
const ORGANS = [
  ['ทางเดินอาหาร', [
    ['esophagus', 'Esophagus', 'หลอดอาหาร'],
    ['stomach', 'Stomach', 'กระเพาะอาหาร'],
    ['small-intestine', 'Small intestine', 'ลำไส้เล็ก'],
    ['ascending-colon', 'Ascending colon', 'ลำไส้ใหญ่ส่วนขึ้น'],
    ['transverse-colon', 'Transverse colon', 'ลำไส้ใหญ่ส่วนขวาง'],
    ['descending-colon', 'Descending colon', 'ลำไส้ใหญ่ส่วนลง'],
    ['sigmoid-colon', 'Sigmoid colon', 'ส่วนลำไส้ใหญ่ตามชื่อต้นฉบับ'],
    ['rectum', 'Rectum', 'ไส้ตรง'],
    ['anus', 'Anus', 'ทวารหนัก'],
    ['liver', 'Liver', 'ตับ'],
    ['gallbladder', 'Gallbladder', 'ถุงน้ำดี'],
    ['cystic-duct', 'Cystic duct', 'ท่อถุงน้ำดี'],
  ]],
  ['การหายใจ', [
    ['trachea', 'Trachea', 'หลอดลม'],
    ['right-lung', 'Right lung', 'ปอดขวา'],
    ['left-lung', 'Left lung', 'ปอดซ้าย'],
    ['right-bronchus', 'Right bronchus', 'หลอดลมใหญ่ขวา'],
    ['left-bronchus', 'Left bronchus', 'หลอดลมใหญ่ซ้าย'],
  ]],
  ['ทางเดินปัสสาวะ', [
    ['right-kidney', 'Right kidney', 'ไตขวา'],
    ['left-kidney', 'Left kidney', 'ไตซ้าย'],
  ]],
  ['สืบพันธุ์', [
    ['genital-organs', 'Genital organs', 'อวัยวะสืบพันธุ์รวม'],
  ]],
  ['หัวใจและหลอดเลือด', [
    ['heart', 'Heart', 'หัวใจ'],
    ['aorta', 'Aorta', 'เอออร์ตา'],
  ]],
  ['น้ำเหลือง', [
    ['spleen', 'Spleen', 'ม้าม'],
  ]],
  ['ประสาทส่วนกลาง', [
    ['brainstem', 'Brainstem', 'ก้านสมอง'],
    ['cerebellum', 'Cerebellum', 'สมองน้อย'],
    ['cerebrum', 'Cerebrum', 'สมองใหญ่'],
  ]],
  ['ประสาทส่วนปลาย', [
    ['optic-nerve', 'Optic nerve', 'เส้นประสาทตา'],
  ]],
  ['การรับสัมผัส', [
    ['eyeball', 'Eyeball', 'ลูกตา'],
    ['lens', 'Lens', 'เลนส์ตา'],
  ]],
];

const pairOf = (id) => (id.startsWith('left-') ? id.replace('left-', 'right-') : id.startsWith('right-') ? id.replace('right-', 'left-') : null);
// The names of small parts wait for room until the great ones are named.
const MINOR = ['hyoid', 'atlas', 'axis', '*metacarpus', '*forepaw', '*fibula', '*calcaneus', '*metatarsus', '*hindpaw',
  'aorta', 'ascending-colon', 'cerebellum', 'esophagus', 'eyeball', 'gallbladder', 'rectum', 'trachea'];
const pieces = (systems) => systems.flatMap(([systemLabel, rows]) => rows.map(([id, en, th]) => (
  { id, en, th, minor: MINOR.includes(id), latin: '', group: systemLabel, systemLabel, pair: pairOf(id), representation: 'source-segment' })));

const bones = SKELETON.flatMap(([region, rows]) => rows.flatMap(([id, en, th, latin, first = 0, last = 0]) => {
  const out = [];
  for (let n = first; n <= last; n += 1) {
    for (const side of id[0] === '*' ? ['left', 'right'] : ['']) {
      const own = `${side && `${side}-`}${id.replace('*', '')}${n || ''}`;
      const level = n && !side ? ` ${id.toUpperCase()}${n}` : '';
      out.push({
        id: own,
        en: `${!side ? en : en.includes('*') ? en.replace('*', side) : `${side === 'left' ? 'Left' : 'Right'} ${en.toLowerCase()}`}${level || (n ? ` ${n}` : '')}`,
        th: `${th}${side && (side === 'left' ? 'ซ้าย' : 'ขวา')}${level || (n ? ` ซี่ที่ ${n}` : '')}`,
        latin: `${latin}${n ? ` ${n}` : ''}`,
        group: 'โครงกระดูก', systemLabel: 'โครงกระดูก', region, numbered: n > 0, pair: pairOf(own), representation: 'divided-surface',
      });
    }
  }
  return out;
}));

/** The names a plate of the skeleton carries. A name stands at the bones of `ids`, the nearer of a pair; one name
 *  in the middle speaks for a row of vertebrae or ribs, and no name says "bone" again beside twenty other bones. */
const PLURAL = { c: 'Vertebrae cervicales', t: 'Vertebrae thoracicae', l: 'Vertebrae lumbales', '*rib-': 'Costae' };
const plate = SKELETON.flatMap(([, rows]) => rows.map(([id, en, th, latin, first = 0, last = 0]) => {
  const own = id.replace('*', '') + (first ? Math.round((first + last) / 2) : '');
  return {
    ids: id[0] === '*' ? [`left-${own}`, `right-${own}`] : [own],
    en: first ? en.replace(/a$/, 'ae').replace(/b$/, 'bs') : en.replace('* ', ''), th: th.replace(/^กระดูก(?!อก)/, ''), latin: PLURAL[id] || latin, minor: MINOR.includes(id),
  };
}));

export const VISIBLE_DOG = {
  id: 'canine-visible-ajou',
  speciesId: 'dog',
  species: 'สุนัข',
  speciesEn: 'Dog',
  title: 'สุนัขทั้งตัวและอวัยวะ',
  titleEn: 'Visible dog whole-body anatomy',
  scientificName: 'Canis lupus familiaris',
  subtitle: 'ผิวหนัง กล้ามเนื้อ โครงกระดูก และอวัยวะในตัวอย่างเดียวกัน',
  collectionLabel: 'VISIBLE DOG',
  partSearchLabel: 'ค้นหาโครงสร้าง',
  kind: 'segmented',
  institution: 'Ajou University, Visible dog',
  authors: 'Jin Seo Park and colleagues, Visible dog dataset',
  sourceUrl: 'https://sites.google.com/ajou.ac.kr/anatomy',
  sourceOverview: 'https://doi.org/10.1002/ar.23200',
  sourceManifest: '/atlas/canine-visible-ajou-source.json',
  license: 'ไม่ระบุใบอนุญาตในไฟล์ต้นฉบับ',
  licenseUrl: 'https://sites.google.com/ajou.ac.kr/anatomy',
  sourceCheckedAt: '2026-09-06',
  geometryReview: 'source-linked',
  terminologyReview: 'pending',
  scope: 'สุนัข Beagle จากชุด Visible dog กระดูก 89 ชิ้นแบ่งจากผิวกระดูกผืนเดียวของต้นฉบับโดย VetMock เส้นแบ่งที่ข้อต่อจึงเป็นการประมาณ อวัยวะและผิวหนังแยกชิ้นตามต้นฉบับ กล้ามเนื้อเป็นชิ้นรวม ไม่ใช้วัดระยะจริง ศัพท์บางรายการ เช่น Sigmoid colon ยังรอทบทวนตามกายวิภาคสัตวแพทย์',
  reading: [
    { title: 'Miller and Evans’ Anatomy of the Dog', edition: '5th ed. (2020)', url: 'https://evolve.elsevier.com/cs/product/9780323546034?role=student', locator: 'อ่านประกอบกายวิภาคสุนัขทั้งตัว' },
    { title: 'Dyce, Sack, and Wensing’s Textbook of Veterinary Anatomy', edition: '5th ed. (2018)', url: 'https://www.uk.elsevierhealth.com/dyce-sack-and-wensings-textbook-of-veterinary-anatomy-9780323442640.html', locator: 'อ่านประกอบกายวิภาคสุนัขทั้งตัว' },
  ],
  licenseStatus: 'not-specified',
  parts: [...pieces(COVERS), ...bones, ...pieces(ORGANS)],
  plate,
};
