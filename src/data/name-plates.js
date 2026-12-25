// The pictures of "ชี้ชื่ออวัยวะ" and what is asked on each. Every picture is drawn from a specimen of the Atlas by
// `node scripts/atlas-figure.mjs --plates`, which also traces each part, so an outline cannot miss its organ.
// `ask` lists what is asked: [part or parts of the specimen, Thai, English]. A part with no name of its own here
// takes the specimen's. Left and right are said only where one side is seen without the other.
const SOFT = ['esophagus', 'stomach', 'small-intestine', 'ascending-colon', 'transverse-colon', 'descending-colon', 'sigmoid-colon', 'rectum', 'anus', 'liver', 'gallbladder', 'cystic-duct', 'trachea', 'right-lung', 'left-lung', 'right-bronchus', 'left-bronchus', 'right-kidney', 'left-kidney', 'genital-organs', 'heart', 'aorta', 'spleen'];
// The neck would make the picture long and every organ in it small.
const TRUNK = SOFT.filter((id) => !['esophagus', 'trachea'].includes(id));
const CHEST = ['heart', 'aorta', 'trachea', 'esophagus', 'right-bronchus', 'left-bronchus'];
const HEAD = ['cerebrum', 'cerebellum', 'brainstem', 'optic-nerve', 'eyeball', 'lens'];

export const NAME_PLATES = [
  {
    id: 'dog-organs-left', title: 'อวัยวะจากด้านซ้าย', titleEn: 'Organs from the left', specimen: 'canine-visible-ajou', parts: SOFT, frame: TRUNK, from: [0, 0.12, 1],
    ask: [['left-lung'], ['heart'], ['liver'], ['stomach'], ['spleen'], ['left-kidney'], ['descending-colon'], ['small-intestine'], ['rectum']],
  },
  {
    id: 'dog-organs-right', title: 'อวัยวะจากด้านขวา', titleEn: 'Organs from the right', specimen: 'canine-visible-ajou', parts: SOFT, frame: TRUNK, from: [0, 0.12, -1],
    ask: [['right-lung'], ['heart'], ['liver'], ['right-kidney'], ['ascending-colon'], ['transverse-colon'], ['small-intestine'], ['rectum']],
  },
  {
    id: 'dog-organs-below', title: 'อวัยวะจากด้านท้อง', titleEn: 'Organs from below', specimen: 'canine-visible-ajou', parts: SOFT, frame: TRUNK, from: [0, -1, -0.02],
    ask: [['heart'], ['right-lung'], ['left-lung'], ['liver'], ['gallbladder'], ['spleen'], ['small-intestine'], ['ascending-colon'], ['rectum']],
  },
  {
    id: 'dog-skeleton', title: 'โครงกระดูก', titleEn: 'Skeleton', specimen: 'canine-musculoskeletal-stark', from: [0.12, 0.12, -1],
    parts: ['caput', 'cervix', 'thorax', 'abdomen', 'cauda', 'pelvis', 'right-scapula', 'right-humerus', 'right-antebrachium', 'right-carpus', 'right-forepaw', 'right-femur', 'right-crus', 'right-calx', 'right-hindpaw'],
    ask: [
      ['caput', 'กะโหลก', 'Skull'], ['cervix', 'กระดูกสันหลังส่วนคอ', 'Cervical vertebrae'], ['thorax', 'กระดูกสันหลังส่วนอกและซี่โครง', 'Thoracic vertebrae and ribs'],
      ['abdomen', 'กระดูกสันหลังส่วนเอว', 'Lumbar vertebrae'], ['cauda', 'กระดูกสันหลังส่วนหาง', 'Caudal vertebrae'], ['pelvis', 'กระดูกเชิงกราน', 'Pelvis'],
      ['right-scapula', 'กระดูกสะบัก', 'Scapula'], ['right-humerus', 'กระดูกต้นแขน', 'Humerus'], ['right-antebrachium', 'กระดูกเรเดียสและอัลนา', 'Radius and ulna'],
      ['right-carpus', 'กระดูกข้อมือและฝ่ามือ', 'Carpus and metacarpus'], ['right-forepaw', 'กระดูกนิ้วเท้าหน้า', 'Digits of the forepaw'], ['right-femur', 'กระดูกต้นขา', 'Femur'],
      ['right-crus', 'กระดูกทิเบียและฟิบูลา', 'Tibia and fibula'], ['right-calx', 'กระดูกข้อเท้าและฝ่าเท้า', 'Tarsus and metatarsus'], ['right-hindpaw', 'กระดูกนิ้วเท้าหลัง', 'Digits of the hind paw'],
    ],
  },
  {
    id: 'dog-heart-airway', title: 'หัวใจและทางเดินหายใจ', titleEn: 'Heart and airway', specimen: 'canine-visible-ajou', parts: CHEST, from: [-0.2, 0.35, -1],
    ask: [['heart'], ['aorta'], ['trachea'], ['esophagus'], [['right-bronchus', 'left-bronchus'], 'หลอดลมใหญ่', 'Principal bronchi']],
  },
  {
    id: 'dog-brain-eye', title: 'สมองและตา', titleEn: 'Brain and eye', specimen: 'canine-visible-ajou', parts: HEAD, from: [0.5, 0.45, -1],
    ask: [['cerebrum'], ['cerebellum'], ['brainstem'], ['optic-nerve'], ['eyeball']],
  },
];
