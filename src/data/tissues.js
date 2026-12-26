// The tissue library ("คลังภาพเนื้อเยื่อ"): which tissue each histology picture of our own slides shows. Read by the
// library page, the naming round, the pictures under the notes and VetWiki, and scripts/lib/slide-figure-placements.mjs,
// which files the lab photographs under the note section of their tissue. One row per tissue; to add a picture, add a
// row to its `pictures` and run `npm run regen:tissues`.
//
// The names come from the slide's own label strip or from the words printed on the picture; where a picture has
// neither, from the deck's page. They were checked by eye against the pictures on 25 Dec 2026, not by faculty.
// Pictures that carry another owner's notice are left out.
//
//   see      what to look for, in Thai and in English
//   note     [deck, heading]: the note section that explains the tissue
//   pictures at      deck/file under public/figures/vet-histo/histo--<deck>/
//            slide   the name on the slide, as printed, so it can be found in the slide box
//            stain   when it is not H&E
//            named   the answer is printed on the picture, so the naming round leaves it out
//            hard    too little to tell the tissue from this picture alone: left out of the round as well
//            under   [deck, heading], when the picture explains another section than `note`

export const GROUPS = [
  { id: 'epi', th: 'เยื่อบุผิวและต่อม', en: 'Epithelium and glands' },
  { id: 'cell', th: 'เซลล์', en: 'Cells' },
  { id: 'muscle', th: 'กล้ามเนื้อ', en: 'Muscle' },
  { id: 'vessel', th: 'หัวใจและหลอดเลือด', en: 'Heart and vessels' },
  { id: 'nerve', th: 'ระบบประสาท', en: 'Nervous tissue' },
  { id: 'blood', th: 'ไขกระดูก', en: 'Bone marrow' },
  { id: 'lymph', th: 'ระบบน้ำเหลือง', en: 'Lymphatic organs' },
  { id: 'skin', th: 'ผิวหนังและกีบ', en: 'Skin and hoof' },
  { id: 'resp', th: 'ทางเดินหายใจ', en: 'Airways' },
  { id: 'digest', th: 'ทางเดินอาหาร', en: 'Digestive organs' },
  { id: 'urinary', th: 'ไตและทางเดินปัสสาวะ', en: 'Urinary organs' },
  { id: 'endo', th: 'ต่อมไร้ท่อ', en: 'Endocrine glands' },
  { id: 'male', th: 'สืบพันธุ์เพศผู้', en: 'Male organs' },
  { id: 'female', th: 'สืบพันธุ์เพศเมียและรก', en: 'Female organs and placenta' },
  { id: 'sense', th: 'ตาและหู', en: 'Eye and ear' },
  { id: 'bird', th: 'สัตว์ปีก', en: 'Birds' },
  { id: 'fish', th: 'ปลา', en: 'Fish' },
];

// Never offered beside each other in the naming round: one picture can rightly be called by both names.
export const NOT_TOGETHER = [
  ['heart-wall', 'purkinje-fiber'], ['heart-wall', 'cardiac-muscle'], ['purkinje-fiber', 'cardiac-muscle'],
  ['skeletal-muscle', 'esophagus'], ['smooth-muscle', 'stomach'], ['smooth-muscle', 'jejunum'], ['smooth-muscle', 'muscular-artery'],
  ['neuron-ganglion', 'enteric-plexus'], ['peripheral-nerve', 'unmyelinated-nerve'], ['ependyma', 'spinal-cord'], ['cerebrum', 'spinal-cord'],
  ['primordial-follicle', 'secondary-follicle'], ['respiratory-mucosa', 'trachea'], ['respiratory-mucosa', 'bronchus'],
  ['trachea', 'esophagus'], ['cochlea', 'inner-ear'], ['thick-skin', 'melanin'], ['epididymis', 'testis'], ['peyers-patch', 'jejunum'],
];

export const TISSUES = [
  {
    id: 'cell-parts', group: 'cell', en: 'Parts of a cell', th: 'ส่วนประกอบของเซลล์',
    see: {
      th: 'นิวเคลียสอยู่กลางเซลล์ มี nucleolus เป็นจุดเข้ม รอบนอกคือ cytoplasm',
      en: 'The nucleus sits in the cell with a dark nucleolus inside, and the cytoplasm lies around it.',
    },
    note: ['cytology', 'Nucleus: องค์ประกอบและสิ่งที่บรรจุอยู่'],
    pictures: [
      { at: 'cytology-lab-11aug23/p2-0', named: true },
    ],
  },
  {
    id: 'striated-duct', group: 'cell', en: 'Striated duct', th: 'Striated duct',
    see: {
      th: 'ฐานเซลล์เป็นริ้วตั้งฉากกับฐาน เพราะ mitochondria เรียงอยู่ในรอยพับของเยื่อหุ้มเซลล์',
      en: 'The base of each cell is striped, because mitochondria line up between folds of the cell membrane.',
    },
    note: ['cytology-lab-11aug23', 'Organelle ในไซโตพลาซึม: mitochondria และ zymogen granules'],
    pictures: [
      { at: 'cytology-lab-11aug23/p5-0', named: true },
      { at: 'cytology-lab-11aug23/p5-1', named: true },
    ],
  },
  {
    id: 'pancreas', group: 'digest', en: 'Exocrine pancreas', th: 'ตับอ่อนส่วนมีท่อ',
    see: {
      th: 'เซลล์เรียงเป็นกระเปาะ ฐานเซลล์ติดสีม่วง ด้านรูติดสีชมพูจาก zymogen granules',
      en: 'Cells form round acini. The base stains purple and the side facing the lumen stains pink with zymogen granules.',
    },
    note: ['cytology-lab-11aug23', 'Organelle ในไซโตพลาซึม: mitochondria และ zymogen granules'],
    pictures: [
      { at: 'cytology-lab-11aug23/p6-0', named: true },
    ],
  },
  {
    id: 'melanin', group: 'cell', en: 'Melanin and keratohyalin', th: 'Melanin และ keratohyalin',
    see: {
      th: 'melanin เป็นเม็ดสีน้ำตาลในชั้นล่างของผิวหนัง ส่วน keratohyalin เป็นเม็ดสีม่วงในชั้นบน',
      en: 'Melanin is brown and sits low in the epidermis. Keratohyalin granules are purple and sit higher up.',
    },
    note: ['cytology-lab-11aug23', 'Pigment และ inclusion: lipofuscin กับ melanin'],
    pictures: [
      { at: 'cytology-lab-11aug23/p14-0', named: true },
      { at: 'cytology-lab-11aug23/p14-1', named: true },
      { at: 'cytology-lab-11aug23/p15-0', named: true },
      { at: 'cytology-lab-11aug23/p15-1', named: true },
      { at: 'cytology-lab-11aug23/p17-0', named: true },
    ],
  },
  {
    id: 'endothelium', group: 'epi', en: 'Endothelium', th: 'Endothelium',
    see: {
      th: 'เซลล์แบนชั้นเดียวบุในหลอดเลือด เห็นแค่นิวเคลียสแบนนูนเข้าหารู',
      en: 'A single layer of flat cells lines the vessel. Only the flat nuclei show, bulging into the lumen.',
    },
    note: ['epithelium', 'Simple squamous epithelium และชื่อเฉพาะตามตำแหน่ง'],
    pictures: [
      { at: 'epithelium/p2-0', slide: 'A18 Jejunum', named: true },
      { at: 'epithelium/p3-0', slide: 'A18 Jejunum', named: true },
      { at: 'epithelium/p18-0', slide: 'A10 Serous gland', named: true },
    ],
  },
  {
    id: 'mesothelium', group: 'epi', en: 'Mesothelium', th: 'Mesothelium',
    see: {
      th: 'เซลล์แบนชั้นเดียวคลุมผิวนอกสุดของลำไส้',
      en: 'A single layer of flat cells covers the outer surface of the gut.',
    },
    note: ['epithelium', 'Simple squamous epithelium และชื่อเฉพาะตามตำแหน่ง'],
    pictures: [
      { at: 'epithelium/p4-0', slide: 'A18 Jejunum', named: true },
    ],
  },
  {
    id: 'simple-cuboidal', group: 'epi', en: 'Simple cuboidal epithelium', th: 'Simple cuboidal epithelium',
    see: {
      th: 'เซลล์ชั้นเดียว สูงพอ ๆ กับกว้าง นิวเคลียสกลมอยู่กลางเซลล์',
      en: 'One layer of cells about as tall as they are wide, each with a round nucleus in the middle.',
    },
    note: ['epithelium', 'Simple cuboidal epithelium'],
    pictures: [
      { at: 'epithelium/p11-0', slide: 'B166 Kidney', named: true },
      { at: 'epithelium/p13-0', slide: 'B166 Kidney', named: true },
      { at: 'epithelium/p17-0', slide: 'A10 Serous gland', named: true },
    ],
  },
  {
    id: 'simple-columnar', group: 'epi', en: 'Simple columnar epithelium', th: 'Simple columnar epithelium',
    see: {
      th: 'เซลล์สูงชั้นเดียว นิวเคลียสเรียงใกล้ฐาน มี goblet cell สีซีดแทรก',
      en: 'One layer of tall cells with nuclei lined up near the base and pale goblet cells in between.',
    },
    note: ['epithelium', 'Simple columnar epithelium และ cell modification'],
    pictures: [
      { at: 'epithelium/p5-0', slide: 'A18 Jejunum', named: true },
      { at: 'epithelium/p7-0', slide: 'A18 Jejunum', named: true },
      { at: 'epithelium/p6-0', slide: 'A18 Jejunum', named: true },
    ],
  },
  {
    id: 'strat-squamous', group: 'epi', en: 'Stratified squamous epithelium', th: 'Stratified squamous epithelium',
    see: {
      th: 'เซลล์ซ้อนหลายชั้น ชั้นล่างเป็นทรงลูกเต๋า ชั้นบนสุดแบน',
      en: 'Many layers of cells: cuboidal at the bottom and flat at the surface.',
    },
    note: ['epithelium', 'Keratinized กับ Non-keratinized stratified squamous'],
    pictures: [
      { at: 'epithelium/p36-0', slide: 'A11 Lower lip, prepuce', named: true },
      { at: 'epithelium/p37-0', slide: 'A11 Lower lip, prepuce', named: true },
      { at: 'epithelium/p48-0', slide: 'A20 Tongue, rabbit', named: true },
      { at: 'epithelium/p49-0', slide: 'A20 Tongue, rabbit', named: true },
    ],
  },
  {
    id: 'strat-cuboidal', group: 'epi', en: 'Stratified cuboidal epithelium', th: 'Stratified cuboidal epithelium',
    see: {
      th: 'ผนังท่อใหญ่ของต่อม เซลล์ทรงลูกเต๋าซ้อนกันราวสองชั้น',
      en: 'The wall of a large gland duct, with about two layers of cuboidal cells.',
    },
    note: ['epithelium', 'Stratified cuboidal และ Stratified columnar'],
    pictures: [
      { at: 'epithelium/p19-0', slide: 'A10 Serous gland', named: true },
      { at: 'epithelium/p25-0', slide: 'A23-58 Mixed gland', named: true },
      { at: 'epithelium/p26-0', slide: 'A23-58 Mixed gland', named: true },
    ],
  },
  {
    id: 'strat-columnar', group: 'epi', en: 'Stratified columnar epithelium', th: 'Stratified columnar epithelium',
    see: {
      th: 'เซลล์ซ้อนกันหลายชั้น ชั้นบนสุดเป็นเซลล์สูง',
      en: 'Several layers of cells with tall cells at the surface.',
    },
    note: ['epithelium', 'Stratified cuboidal และ Stratified columnar'],
    pictures: [
      { at: 'epithelium/p21-0', named: true },
    ],
  },
  {
    id: 'serous-gland', group: 'epi', en: 'Serous acini', th: 'Serous acini',
    see: {
      th: 'กระเปาะเล็ก ติดสีเข้ม นิวเคลียสกลมค่อนมาทางฐาน',
      en: 'Small, dark acini with round nuclei towards the base.',
    },
    note: ['epithelium', 'C. แบ่งตาม nature of secretory product'],
    pictures: [
      { at: 'epithelium/p16-0', slide: 'A10 Serous gland', named: true },
    ],
  },
  {
    id: 'mixed-gland', group: 'epi', en: 'Mixed salivary gland', th: 'ต่อมน้ำลายแบบ mixed',
    see: {
      th: 'ส่วน mucous สีซีดใส นิวเคลียสแบนชิดฐาน ส่วน serous ติดสีเข้มกว่า',
      en: 'Mucous cells look pale with flat nuclei pressed to the base. Serous cells stain darker.',
    },
    note: ['epithelium', 'C. แบ่งตาม nature of secretory product'],
    pictures: [
      { at: 'epithelium/p22-0', slide: 'A23-58 Mixed gland', named: true },
      { at: 'epithelium/p55-0', slide: 'A23-58 Mixed gland', named: true },
    ],
  },
  {
    id: 'skeletal-muscle', group: 'muscle', en: 'Skeletal muscle', th: 'กล้ามเนื้อลาย',
    see: {
      th: 'เส้นใยยาวทรงกระบอก มีหลายนิวเคลียสชิดขอบ และเห็นลายขวาง',
      en: 'Long, cylindrical fibers with many nuclei at the edge and cross striations.',
    },
    note: ['histo-lab-block-ii', 'Skeletal muscle: 3 ข้อที่ใช้ตัดสิน'],
    pictures: [
      { at: 'histo-lab-block-ii/p3-0', named: true },
      { at: 'histo-lab-block-ii/p3-1' },
      { at: 'histo-lab-block-ii/p3-2', hard: true },
      { at: 'histo-lab-block-ii/p4-1' },
      { at: 'histo-lab-block-ii/p5-0', slide: 'A26-17 Metacarpal pad / A27-3 Tongue, dog' },
      { at: 'histo-lab-block-ii/p5-1', slide: 'A26-17 Metacarpal pad / A27-3 Tongue, dog' },
      { at: 'histo-lab-block-ii/p6-0' },
      { at: 'histo-lab-block-ii/p6-1', slide: '63-11 Esophagus, cat' },
    ],
  },
  {
    id: 'cardiac-muscle', group: 'muscle', en: 'Cardiac muscle', th: 'กล้ามเนื้อหัวใจ',
    see: {
      th: 'เส้นใยแตกแขนง นิวเคลียสอยู่กลางเซลล์ มีลายขวางและ intercalated disc',
      en: 'Branching fibers with a central nucleus, cross striations and intercalated discs.',
    },
    note: ['histo-lab-block-ii', 'Cardiac muscle'],
    pictures: [
      { at: 'histo-lab-block-ii/p7-1' },
      { at: 'histo-lab-block-ii/p7-2' },
      { at: 'cytology-lab-11aug23/p16-0', named: true },
    ],
  },
  {
    id: 'smooth-muscle', group: 'muscle', en: 'Smooth muscle', th: 'กล้ามเนื้อเรียบ',
    see: {
      th: 'เซลล์รูปกระสวย นิวเคลียสยาวเดียวอยู่กลาง ไม่มีลายขวาง',
      en: 'Spindle-shaped cells with one long central nucleus and no striations.',
    },
    note: ['histo-lab-block-ii', 'Smooth muscle'],
    pictures: [
      { at: 'histo-lab-block-ii/p8-0', slide: 'A91-2 Ileum' },
      { at: 'histo-lab-block-ii/p8-1', slide: 'A91-2 Ileum' },
      { at: 'histo-lab-block-ii/p8-2', slide: 'A91-2 Ileum' },
      { at: 'histo-lab-block-ii/p9-0', slide: '63-12 Stomach, cat' },
      { at: 'histo-lab-block-ii/p9-1', slide: '63-12 Stomach, cat', hard: true },
    ],
  },
  {
    id: 'heart-wall', group: 'vessel', en: 'Wall of the heart', th: 'ผนังหัวใจ',
    see: {
      th: 'ไล่จากในออกนอก endocardium, myocardium ที่หนาที่สุด แล้วจึง epicardium',
      en: 'From inside out: endocardium, myocardium (the thickest layer), then epicardium.',
    },
    note: ['circulatory-system', 'ผนังหัวใจ 3 ชั้น และ Endocardium'],
    pictures: [
      { at: 'histo-lab-block-ii/p11-0', slide: 'C3-4 Atrium, gibbon' },
      { at: 'histo-lab-block-ii/p11-1', slide: 'C3-4 Atrium, gibbon' },
      { at: 'histo-lab-block-ii/p11-2', slide: 'C3-4 Atrium, gibbon' },
      { at: 'histo-lab-block-ii/p12-0', slide: '63-7 Ventricle, cat' },
      { at: 'histo-lab-block-ii/p12-1', slide: '63-7 Ventricle, cat' },
      { at: 'circulatory-system/p2-0', slide: 'C3-4 Atrium, gibbon', named: true },
      { at: 'circulatory-system/p3-0', slide: 'C3-4 Atrium, gibbon', named: true },
      { at: 'circulatory-system/p4-0', slide: 'C3-4 Atrium, gibbon', named: true, under: ['circulatory-system', 'Epicardium'] },
      { at: 'circulatory-system/p7-0', slide: 'A34-52 Left ventricle', named: true },
      { at: 'circulatory-system/p8-0', slide: 'A34-52 Left ventricle', named: true },
      { at: 'circulatory-system/p40-0', slide: 'B125 Brown and white fat', named: true, under: ['circulatory-system', 'Heart ภาพรวม'] },
    ],
  },
  {
    id: 'purkinje-fiber', group: 'vessel', en: 'Purkinje fibers', th: 'Purkinje fibers',
    see: {
      th: 'เซลล์ใหญ่ ซีดกว่ากล้ามเนื้อหัวใจปกติ อยู่เป็นกลุ่มใต้ endocardium',
      en: 'Cells that are larger and paler than ordinary cardiac muscle, in groups beneath the endocardium.',
    },
    note: ['circulatory-system', 'Purkinje fibers'],
    pictures: [
      { at: 'histo-lab-block-ii/p12-2', slide: '63-7 Ventricle, cat' },
      { at: 'circulatory-system/p5-0', slide: '63-7 Ventricle, cat', named: true },
      { at: 'circulatory-system/p6-0', slide: '63-7 Ventricle, cat', named: true },
      { at: 'circulatory-system/p9-0', slide: 'A34-52 Left ventricle', named: true },
    ],
  },
  {
    id: 'elastic-artery', group: 'vessel', en: 'Elastic artery', th: 'หลอดเลือดแดงใหญ่ (elastic artery)',
    see: {
      th: 'tunica media หนา มีแผ่น elastic เรียงซ้อนหลายชั้นเต็มผนัง',
      en: 'A thick tunica media filled with many stacked elastic sheets.',
    },
    note: ['circulatory-system', '1. Elastic (large) artery'],
    pictures: [
      { at: 'histo-lab-block-ii/p15-0', slide: '63-3 Aorta, dog' },
      { at: 'histo-lab-block-ii/p15-1', slide: '63-3 Aorta, dog' },
      { at: 'histo-lab-block-ii/p16-0' },
      { at: 'histo-lab-block-ii/p16-1', stain: 'Aniline blue' },
      { at: 'histo-lab-block-ii/p16-2', stain: 'Elastic stain' },
      { at: 'histo-lab-block-ii/p21-0', slide: 'B125 Heart, rat', hard: true },
      { at: 'circulatory-system/p11-0', slide: '63-3 Aorta, dog', named: true },
      { at: 'circulatory-system/p13-0', slide: '63-3 Aorta, dog', named: true },
      { at: 'circulatory-system/p14-0', slide: 'C1 Aorta, gibbon', named: true },
      { at: 'circulatory-system/p15-0', slide: 'C1 Aorta, gibbon', named: true },
      { at: 'circulatory-system/p16-0', slide: 'C1 Aorta, gibbon / C4-73 Aorta', named: true },
      { at: 'circulatory-system/p17-0', slide: 'C1 Aorta, gibbon / C4-73 Aorta', named: true },
      { at: 'circulatory-system/p18-0', slide: 'C1 Aorta, gibbon / C4-73 Aorta', named: true },
      { at: 'circulatory-system/p20-0', slide: 'C1 Aorta, gibbon / C4-73 Aorta', named: true },
      { at: 'circulatory-system/p42-0', slide: 'B125 Brown and white fat', named: true, under: ['circulatory-system', 'Blood vessels: general structure 3 coats'] },
      { at: 'circulatory-system/p43-0', slide: 'B125 Brown and white fat', named: true, under: ['circulatory-system', 'Blood vessels: general structure 3 coats'] },
    ],
  },
  {
    id: 'muscular-artery', group: 'vessel', en: 'Muscular artery', th: 'หลอดเลือดแดงกลาง (muscular artery)',
    see: {
      th: 'internal elastic lamina เป็นเส้นหยักชัด tunica media เป็นกล้ามเนื้อเรียบเกือบทั้งหมด',
      en: 'The internal elastic lamina is a clear wavy line, and the tunica media is mostly smooth muscle.',
    },
    note: ['circulatory-system', '2. Muscular artery'],
    pictures: [
      { at: 'histo-lab-block-ii/p17-0', slide: 'A9-2 Muscular artery', stain: 'Elastic stain' },
      { at: 'histo-lab-block-ii/p17-1', slide: 'C2-53 Pancreatic duct, buffalo' },
      { at: 'histo-lab-block-ii/p17-2', slide: 'C2-53 Pancreatic duct, buffalo' },
      { at: 'circulatory-system/p22-0', slide: 'A9-2 Muscular artery', stain: 'Elastic stain', named: true },
      { at: 'circulatory-system/p23-0', slide: 'A9-2 Muscular artery', stain: 'Elastic stain', named: true },
      { at: 'circulatory-system/p25-0', slide: 'A9-2 Muscular artery', stain: 'Elastic stain', named: true },
      { at: 'circulatory-system/p26-0', slide: 'A9-2 Muscular artery', stain: 'Elastic stain', named: true },
      { at: 'circulatory-system/p27-0', slide: 'A9-2 Muscular artery', stain: 'Elastic stain', named: true },
      { at: 'circulatory-system/p30-0', slide: 'C2-53 Pancreatic duct, buffalo', named: true },
      { at: 'circulatory-system/p31-0', slide: 'C2-53 Pancreatic duct, buffalo', named: true },
      { at: 'circulatory-system/p35-0', slide: 'C2-53 Pancreatic duct, buffalo', named: true, under: ['circulatory-system', '3. Arteriole (small artery)'] },
    ],
  },
  {
    id: 'large-vein', group: 'vessel', en: 'Large vein', th: 'หลอดเลือดดำใหญ่',
    see: {
      th: 'tunica media บาง มีมัดกล้ามเนื้อเรียบตามยาวก้อนใหญ่อยู่ใน tunica adventitia',
      en: 'A thin tunica media, with large bundles of longitudinal smooth muscle in the tunica adventitia.',
    },
    note: ['circulatory-system', '3. Large vein'],
    pictures: [
      { at: 'histo-lab-block-ii/p18-0', slide: '63-5 Portal vein, dog' },
      { at: 'histo-lab-block-ii/p18-2', slide: 'A15-1 Large vein' },
      { at: 'circulatory-system/p36-0', slide: '63-5 Portal vein, dog', named: true },
      { at: 'circulatory-system/p37-0', slide: '63-5 Portal vein, dog', named: true },
      { at: 'circulatory-system/p38-0', slide: 'A15-1 Large vein', named: true },
      { at: 'circulatory-system/p39-0', slide: 'A15-1 Large vein', named: true },
    ],
  },
  {
    id: 'arteriole-venule', group: 'vessel', en: 'Arteriole and venule', th: 'Arteriole และ venule',
    see: {
      th: 'arteriole รูกลม ผนังหนาเทียบกับรู ส่วน venule รูกว้าง ผนังบาง',
      en: 'An arteriole has a round lumen and a wall that is thick for its size. A venule has a wide lumen and a thin wall.',
    },
    note: ['histo-lab-block-ii', 'Other blood vessels, lymph vessel, AV shunt'],
    pictures: [
      { at: 'histo-lab-block-ii/p19-1' },
      { at: 'histo-lab-block-ii/p19-2' },
      { at: 'histo-lab-block-ii/p20-1' },
      { at: 'histo-lab-block-ii/p20-2' },
    ],
  },
  {
    id: 'lymph-vessel', group: 'vessel', en: 'Lymph vessel', th: 'หลอดน้ำเหลือง',
    see: {
      th: 'ผนังบางคล้ายหลอดเลือดดำ มีลิ้น ในรูแทบไม่มีเม็ดเลือดแดง',
      en: 'A thin wall like that of a vein, with valves, and almost no red cells inside.',
    },
    note: ['circulatory-system', 'Lymph vessels'],
    pictures: [
      { at: 'histo-lab-block-ii/p21-1', slide: 'B125 Heart, rat', hard: true },
      { at: 'histo-lab-block-ii/p21-2', slide: 'B125 Heart, rat', hard: true },
      { at: 'circulatory-system/p41-0', slide: 'B125 Brown and white fat', named: true },
    ],
  },
  {
    id: 'neuron-ganglion', group: 'nerve', en: 'Ganglion', th: 'ปมประสาท (ganglion)',
    see: {
      th: 'ตัวเซลล์ประสาทใหญ่ กลม เห็น nucleolus ชัด มี satellite cell ล้อมรอบ',
      en: 'Large round nerve cell bodies with a clear nucleolus, each ringed by satellite cells.',
    },
    note: ['nervous-system', 'PNS glial cells: Satellite cell'],
    pictures: [
      { at: 'histo-lab-block-ii/p23-0', slide: 'A45-7 Celiacomesenteric ganglion', hard: true },
      { at: 'histo-lab-block-ii/p23-1', slide: 'A45-7 Celiacomesenteric ganglion' },
      { at: 'histo-lab-block-ii/p23-2', slide: 'A45-7 Celiacomesenteric ganglion' },
      { at: 'nervous-system/p12-0', slide: 'A45-7 Celiacomesenteric ganglion', named: true },
      { at: 'nervous-system/p13-0', slide: 'A45-7 Celiacomesenteric ganglion', named: true },
      { at: 'nervous-system/p14-0', slide: 'A40-3 Nerve ganglia', named: true },
    ],
  },
  {
    id: 'peripheral-nerve', group: 'nerve', en: 'Peripheral nerve', th: 'เส้นประสาท (nerve)',
    see: {
      th: 'ใยประสาทรวมเป็นมัด แต่ละมัดมี perineurium หุ้ม ทั้งเส้นมี epineurium หุ้ม',
      en: 'Nerve fibers run in bundles. Perineurium wraps each bundle and epineurium wraps the whole nerve.',
    },
    note: ['nervous-system', 'Nerve fiber และ myelination'],
    pictures: [
      { at: 'histo-lab-block-ii/p24-0' },
      { at: 'histo-lab-block-ii/p24-1' },
      { at: 'histo-lab-block-ii/p24-2', hard: true },
      { at: 'nervous-system/p5-0', slide: 'A40-3 Nerve ganglia', named: true },
    ],
  },
  {
    id: 'unmyelinated-nerve', group: 'nerve', en: 'Unmyelinated nerve', th: 'เส้นประสาทที่ไม่มี myelin',
    see: {
      th: 'มัดใยประสาทสีซีดเป็นคลื่น มีนิวเคลียสของ Schwann cell แต่ไม่เห็นปลอก myelin',
      en: 'Pale, wavy bundles with Schwann cell nuclei and no myelin sheaths to be seen.',
    },
    note: ['histo-lab-block-ii', 'Myelinated และ Non-myelinated nerve fiber'],
    pictures: [
      { at: 'histo-lab-block-ii/p25-0', hard: true },
      { at: 'histo-lab-block-ii/p25-2', hard: true },
    ],
  },
  {
    id: 'ependyma', group: 'nerve', en: 'Ependymal cells', th: 'Ependymal cells',
    see: {
      th: 'เซลล์ทรงสูงเรียงแถวบุ central canal ของไขสันหลัง คล้ายเยื่อบุผิว',
      en: 'Tall cells line the central canal of the spinal cord, much like an epithelium.',
    },
    note: ['nervous-system', 'CNS glial cells: Ependymal cells และ choroid plexus'],
    pictures: [
      { at: 'histo-lab-block-ii/p25-1' },
    ],
  },
  {
    id: 'spinal-cord', group: 'nerve', en: 'Spinal cord', th: 'ไขสันหลัง',
    see: {
      th: 'gray matter อยู่ด้านใน มีเซลล์ประสาทใหญ่ใน ventral horn ส่วน white matter อยู่รอบนอก',
      en: 'Gray matter lies inside, with large neurons in the ventral horn. White matter lies around it.',
    },
    note: ['nervous-system', 'อวัยวะที่สไลด์ให้ดูภาพ histology'],
    pictures: [
      { at: 'nervous-system/p29-0', slide: 'DD Spinal cord', named: true },
      { at: 'nervous-system/p31-0', slide: 'DD Spinal cord', named: true },
      { at: 'nervous-system/p32-0', slide: 'DD Spinal cord', named: true, under: ['nervous-system', 'CNS glial cells: Oligodendrocyte'] },
      { at: 'nervous-system/p33-0', slide: 'DD Spinal cord', named: true },
      { at: 'nervous-system/p34-0', slide: 'DD Spinal cord', named: true },
    ],
  },
  {
    id: 'cerebrum', group: 'nerve', en: 'Cerebrum', th: 'สมองใหญ่ (cerebrum)',
    see: {
      th: 'cortex มีเซลล์ประสาทกระจาย มีช่องใสรอบเซลล์และรอบหลอดเลือดฝอย',
      en: 'Neurons are scattered through the cortex, with clear spaces around cells and capillaries.',
    },
    note: ['nervous-system', 'อวัยวะที่สไลด์ให้ดูภาพ histology'],
    pictures: [
      { at: 'histo-lab-block-ii/p26-0' },
      { at: 'histo-lab-block-ii/p26-1', stain: 'Silver stain' },
      { at: 'histo-lab-block-ii/p26-2', hard: true },
      { at: 'nervous-system/p19-0', slide: 'B177 Cerebrum', named: true },
      { at: 'nervous-system/p20-0', slide: 'B177 Cerebrum', named: true },
    ],
  },
  {
    id: 'cerebellum', group: 'nerve', en: 'Cerebellum', th: 'สมองน้อย (cerebellum)',
    see: {
      th: 'cortex มี 3 ชั้น คือ molecular layer, แถว Purkinje cell ตัวใหญ่ และ granule cell layer ที่แน่น',
      en: 'The cortex has three layers: molecular layer, one row of large Purkinje cells, and a dense granule cell layer.',
    },
    note: ['nervous-system', 'อวัยวะที่สไลด์ให้ดูภาพ histology'],
    pictures: [
      { at: 'histo-lab-block-ii/p27-0', stain: 'Silver stain' },
      { at: 'histo-lab-block-ii/p27-1', stain: 'Silver stain' },
      { at: 'histo-lab-block-ii/p27-2' },
      { at: 'nervous-system/p21-0', slide: 'B176-1 Cerebellum', named: true },
      { at: 'nervous-system/p22-0', slide: 'B176-1 Cerebellum', named: true },
      { at: 'nervous-system/p24-0', slide: 'B176-1 Cerebellum', named: true },
      { at: 'nervous-system/p25-0', slide: 'B176-1 Cerebellum', named: true },
      { at: 'nervous-system/p26-0', slide: 'B176-1 Cerebellum', named: true },
      { at: 'nervous-system/p27-0', slide: 'B186 Cerebellum', stain: 'Silver stain', named: true },
      { at: 'nervous-system/p28-0', slide: 'B186 Cerebellum', stain: 'Silver stain', named: true },
    ],
  },
  {
    id: 'enteric-plexus', group: 'nerve', en: 'Enteric plexus', th: 'Enteric plexus',
    see: {
      th: 'กลุ่มเซลล์ประสาทสีซีดในผนังลำไส้ อยู่ใน submucosa หรือระหว่างชั้นกล้ามเนื้อ',
      en: 'Clusters of pale nerve cells in the gut wall, in the submucosa or between the muscle layers.',
    },
    note: ['nervous-system', 'Enteric plexus ในทางเดินอาหาร'],
    pictures: [
      { at: 'histo-lab-block-ii/p28-2' },
      { at: 'nervous-system/p35-0', slide: 'A18 Jejunum', named: true },
      { at: 'nervous-system/p36-0', slide: 'A18 Jejunum', named: true },
    ],
  },
  {
    id: 'meissner', group: 'nerve', en: 'Meissner\'s corpuscle', th: 'Meissner\'s corpuscle',
    see: {
      th: 'ตัวรับสัมผัสรูปรี อยู่ใน dermal papilla ชิดใต้ epidermis',
      en: 'An oval touch receptor in a dermal papilla, right beneath the epidermis.',
    },
    note: ['nervous-system', 'Receptor ที่สไลด์ยกมา'],
    pictures: [
      { at: 'histo-lab-block-ii/p29-0', slide: 'K13 Fingertip' },
      { at: 'histo-lab-block-ii/p29-1', slide: 'K13 Fingertip', hard: true },
    ],
  },
  {
    id: 'pacinian', group: 'nerve', en: 'Pacinian corpuscle', th: 'Pacinian corpuscle',
    see: {
      th: 'วงซ้อนกันหลายชั้นเหมือนหัวหอมผ่าขวาง มี axon อยู่กลาง',
      en: 'Many thin rings, like a cut onion, around one axon in the middle.',
    },
    note: ['nervous-system', 'Receptor ที่สไลด์ยกมา'],
    pictures: [
      { at: 'histo-lab-block-ii/p29-2', slide: 'B195 Pancreas, cat' },
    ],
  },
  {
    id: 'megakaryocyte', group: 'blood', en: 'Megakaryocyte', th: 'Megakaryocyte',
    see: {
      th: 'เซลล์ใหญ่ที่สุดในภาพ นิวเคลียสก้อนเดียวหยักเป็นพู cytoplasm กว้าง',
      en: 'The largest cell in the field, with one lobed nucleus and wide cytoplasm.',
    },
    note: ['bone-marrow', 'Thrombopoiesis: Platelet formation'],
    pictures: [
      { at: 'bone-marrow/p45-1' },
      { at: 'bone-marrow-laboratory/p22-0' },
      { at: 'bone-marrow-laboratory/p47-0', hard: true },
    ],
  },
  {
    id: 'osteoclast', group: 'blood', en: 'Osteoclast', th: 'Osteoclast',
    see: {
      th: 'เซลล์ใหญ่ที่มีหลายนิวเคลียสแยกจากกัน ต่างจาก megakaryocyte ที่นิวเคลียสติดกันเป็นพู',
      en: 'A large cell with many separate nuclei, unlike a megakaryocyte, whose nucleus is one lobed mass.',
    },
    note: ['bone-marrow', 'เซลล์อื่น ๆ ในไขกระดูกที่ดูสับสนได้'],
    pictures: [
      { at: 'bone-marrow/p46-2', named: true },
    ],
  },
  {
    id: 'rubriblast', group: 'blood', en: 'Rubriblast', th: 'Rubriblast',
    see: {
      th: 'cytoplasm สีน้ำเงินเข้ม นิวเคลียสกลมใหญ่เกือบเต็มเซลล์ เห็น nucleolus',
      en: 'Dark blue cytoplasm and a large round nucleus that nearly fills the cell, with a nucleolus.',
    },
    note: ['bone-marrow', 'ลักษณะจำเพาะของแต่ละระยะใน erythroid series'],
    pictures: [
      { at: 'bone-marrow/p19-1' },
    ],
  },
  {
    id: 'myeloblast', group: 'blood', en: 'Myeloblast', th: 'Myeloblast',
    see: {
      th: 'cytoplasm สีฟ้าจาง ไม่มีเม็ดสี นิวเคลียสกลม เห็น nucleolus หลายอัน',
      en: 'Pale blue cytoplasm without granules and a round nucleus with several nucleoli.',
    },
    note: ['bone-marrow', 'ลักษณะจำเพาะของแต่ละระยะใน granulocytic series'],
    pictures: [
      { at: 'bone-marrow/p32-1' },
      { at: 'bone-marrow/p32-2' },
    ],
  },
  {
    id: 'plasma-cell', group: 'blood', en: 'Plasma cell', th: 'Plasma cell',
    see: {
      th: 'นิวเคลียสกลมเยื้องไปข้างหนึ่ง cytoplasm สีเข้ม มีบริเวณใสข้างนิวเคลียส',
      en: 'A round nucleus set to one side, dark cytoplasm and a pale area next to the nucleus.',
    },
    note: ['bone-marrow', 'Plasma cell formation'],
    pictures: [
      { at: 'bone-marrow/p43-1' },
      { at: 'cytology-lab-11aug23/p11-0', named: true },
    ],
  },
  {
    id: 'thymus', group: 'lymph', en: 'Thymus', th: 'Thymus',
    see: {
      th: 'แบ่งเป็นพู cortex เข้ม medulla จาง และมี Hassall\'s corpuscle เป็นวงสีชมพูใน medulla',
      en: 'Lobules with a dark cortex and a paler medulla. Pink, whorled Hassall\'s corpuscles lie in the medulla.',
    },
    note: ['lymphatic-organ-i', 'Thymic medulla และ Hassall\'s corpuscle'],
    pictures: [
      { at: 'histo-lab-block-ii/p30-1', named: true },
      { at: 'histo-lab-block-ii/p30-2' },
      { at: 'histo-lab-block-ii/p31-1' },
      { at: 'histo-lab-block-ii/p31-2', named: true },
    ],
  },
  {
    id: 'lymph-node', group: 'lymph', en: 'Lymph node', th: 'ต่อมน้ำเหลือง',
    see: {
      th: 'มี capsule และ subcapsular sinus, nodule เรียงใน cortex ส่วน medulla เป็น cord สลับ sinus',
      en: 'A capsule with a subcapsular sinus, nodules in the cortex, and cords and sinuses in the medulla.',
    },
    note: ['lymphatic-organ-i', 'Histology of lymph node: 5 ส่วนหลัก'],
    pictures: [
      { at: 'histo-lab-block-ii/p32-0', stain: 'Silver stain', named: true },
      { at: 'histo-lab-block-ii/p32-1', stain: 'Silver stain', named: true },
      { at: 'histo-lab-block-ii/p32-2', stain: 'Silver stain', named: true },
      { at: 'histo-lab-block-ii/p33-0', named: true },
      { at: 'histo-lab-block-ii/p33-1', named: true },
      { at: 'histo-lab-block-ii/p33-2', named: true },
      { at: 'histo-lab-block-ii/p34-1', named: true },
      { at: 'histo-lab-block-ii/p34-2' },
    ],
  },
  {
    id: 'spleen', group: 'lymph', en: 'Spleen', th: 'ม้าม',
    see: {
      th: 'white pulp เป็นก้อนสีม่วงรอบ central artery กระจายอยู่ใน red pulp ที่มีเม็ดเลือดแดงเต็ม',
      en: 'Purple islands of white pulp around a central artery, scattered in red pulp full of red cells.',
    },
    note: ['lymphatic-organs-ii', 'Spleen: ภาพรวม หน้าที่ และองค์ประกอบหลัก'],
    pictures: [
      { at: 'histo-lab-block-ii/p36-1' },
      { at: 'histo-lab-block-ii/p37-0', hard: true },
      { at: 'histo-lab-block-ii/p38-0' },
      { at: 'histo-lab-block-ii/p35-1', named: true },
      { at: 'histo-lab-block-ii/p35-2', named: true },
      { at: 'histo-lab-block-ii/p36-0', named: true },
      { at: 'histo-lab-block-ii/p36-2', named: true },
      { at: 'histo-lab-block-ii/p37-1', named: true },
      { at: 'histo-lab-block-ii/p37-2', named: true },
      { at: 'histo-lab-block-ii/p38-1', named: true },
      { at: 'histo-lab-block-ii/p38-2', named: true },
    ],
  },
  {
    id: 'peyers-patch', group: 'lymph', en: 'Lymphatic nodules of the gut', th: 'Lymphatic nodule ในทางเดินอาหาร',
    see: {
      th: 'ก้อน lymphocyte สีม่วงใต้เยื่อบุ ถ้าเรียงติดกันหลายก้อนใน ileum คือ Peyer\'s patch',
      en: 'Purple clusters of lymphocytes beneath the epithelium. Many side by side in the ileum make a Peyer\'s patch.',
    },
    note: ['lymphatic-organs-ii', 'Diffuse lymphoid tissue และ lymphatic nodules'],
    pictures: [
      { at: 'histo-lab-block-ii/p39-0', slide: 'A91-2 Ileum' },
      { at: 'histo-lab-block-ii/p39-1', slide: 'B131-50 Duodenum', named: true },
      { at: 'histo-lab-block-ii/p39-2', slide: 'B131-50 Duodenum', named: true },
    ],
  },
  {
    id: 'tonsil', group: 'lymph', en: 'Tonsil', th: 'Tonsil',
    see: {
      th: 'บุด้วย stratified squamous epithelium ที่ยุบลงเป็น crypt ใต้เยื่อบุมี lymphatic tissue แน่น',
      en: 'Stratified squamous epithelium dips down as crypts, with dense lymphatic tissue beneath it.',
    },
    note: ['lymphatic-organs-ii', 'Tonsils: โครงสร้าง เยื่อบุ และเซลล์'],
    pictures: [
      { at: 'histo-lab-block-ii/p40-0', named: true },
      { at: 'histo-lab-block-ii/p40-1', hard: true },
      { at: 'histo-lab-block-ii/p40-2', named: true },
    ],
  },
  {
    id: 'thick-skin', group: 'skin', en: 'Thick skin of the foot pad', th: 'ผิวหนังหนาที่อุ้งเท้า',
    see: {
      th: 'epidermis หนามาก ชั้น keratin หนา ไม่มีขน',
      en: 'A very thick epidermis with a thick layer of keratin, and no hair.',
    },
    note: ['integument', 'Thick skin กับ thin skin'],
    pictures: [
      { at: 'histo-lab-block-ii/p5-2', slide: 'A26-17 Metacarpal pad' },
      { at: 'integument/p2-1', slide: 'A26-17 Metacarpal pad', named: true },
      { at: 'integument/p2-2', slide: 'A26-17 Metacarpal pad', named: true, under: ['integument', 'Cells in epidermis 4 ชนิด'] },
      { at: 'integument/p2-0', slide: 'A26-17 Metacarpal pad', named: true, under: ['integument', 'Cells in epidermis 4 ชนิด'] },
      { at: 'epithelium/p43-0', slide: 'A26 Metacarpal pad', named: true },
      { at: 'epithelium/p44-0', slide: 'A26 Metacarpal pad', named: true },
      { at: 'epithelium/p46-0', slide: 'A26 Metacarpal pad', named: true },
    ],
  },
  {
    id: 'hair-follicle', group: 'skin', en: 'Hair follicle', th: 'รูขุมขน',
    see: {
      th: 'ปลอกเซลล์หลายชั้นหุ้มเส้นขน ยาวลงไปใน dermis',
      en: 'Several sheaths of cells wrap the hair and run down into the dermis.',
    },
    note: ['integument', 'Hair follicles และ root sheath'],
    pictures: [
      { at: 'integument/p3-0', slide: 'A25 Upper lip', named: true },
      { at: 'integument/p3-1', slide: 'A25 Upper lip', named: true },
      { at: 'integument/p3-2', slide: 'A25 Upper lip', named: true },
    ],
  },
  {
    id: 'sinus-hair', group: 'skin', en: 'Tactile hair follicle', th: 'รากขนรับสัมผัส (tactile hair)',
    see: {
      th: 'มี blood sinus ช่องใหญ่คั่นระหว่าง dermal sheath ชั้นในกับชั้นนอก',
      en: 'A large blood sinus lies between the inner and the outer dermal sheath.',
    },
    note: ['integument', 'Tactile hair follicle องค์ประกอบที่ต้องชี้ได้ในภาพ'],
    pictures: [
      { at: 'integument/p4-1', slide: 'A25 Upper lip', named: true },
      { at: 'integument/p4-2', slide: 'A25 Upper lip', named: true },
    ],
  },
  {
    id: 'sebaceous-gland', group: 'skin', en: 'Sebaceous gland', th: 'ต่อมไขมัน',
    see: {
      th: 'กลุ่มเซลล์สีซีดเป็นฟองติดกับรูขุมขน แทบไม่เห็นรูกลางต่อม',
      en: 'Clusters of pale, foamy cells next to a hair follicle, with hardly any lumen.',
    },
    note: ['integument', 'Sebaceous gland'],
    pictures: [
      { at: 'integument/p4-0', slide: 'A25 Upper lip', named: true },
      { at: 'epithelium/p41-0', slide: 'A11 Lower lip, prepuce', named: true, under: ['epithelium', 'D. แบ่งตาม mode of secretion'] },
      { at: 'epithelium/p42-0', slide: 'A11 Lower lip, prepuce', named: true, under: ['epithelium', 'D. แบ่งตาม mode of secretion'] },
    ],
  },
  {
    id: 'sweat-gland', group: 'skin', en: 'Sweat gland', th: 'ต่อมเหงื่อ',
    see: {
      th: 'ท่อขดรูกว้าง บุด้วยเซลล์ชั้นเดียว',
      en: 'Coiled tubes with a wide lumen, lined by one layer of cells.',
    },
    note: ['integument', 'Sweat gland'],
    pictures: [
      { at: 'epithelium/p52-0', slide: 'A11 Lower lip, prepuce', named: true, under: ['epithelium', 'D. แบ่งตาม mode of secretion'] },
      { at: 'epithelium/p53-0', slide: 'A11 Lower lip, prepuce', named: true, under: ['epithelium', 'D. แบ่งตาม mode of secretion'] },
    ],
  },
  {
    id: 'ceruminous-gland', group: 'skin', en: 'Skin of the ear canal', th: 'ผิวหนังช่องหู',
    see: {
      th: 'ผิวหนังบาง มี ceruminous gland รูกว้างอยู่ใน dermis',
      en: 'Thin skin with wide ceruminous glands in the dermis.',
    },
    note: ['integument', 'Ceruminous gland'],
    pictures: [
      { at: 'integument/p6-1', slide: 'A50 Ear canal', named: true },
    ],
  },
  {
    id: 'mammary-inactive', group: 'skin', en: 'Inactive mammary gland', th: 'เต้านมระยะพัก',
    see: {
      th: 'เนื้อเยื่อเกี่ยวพันเยอะ พูต่อมเล็ก มีแต่ท่อเป็นส่วนใหญ่',
      en: 'Much connective tissue and small lobules made up mostly of ducts.',
    },
    note: ['integument', 'Mammary gland'],
    pictures: [
      { at: 'integument/p6-0', slide: 'A62-3 Inactive mammary gland', named: true },
      { at: 'integument/p6-2', slide: 'A62-3 Inactive mammary gland', named: true },
      { at: 'integument/p7-0', slide: 'A62-3 Inactive mammary gland', named: true },
      { at: 'integument/p7-1', slide: 'A62-3 Inactive mammary gland', named: true },
      { at: 'integument/p7-2', slide: 'A62-3 Inactive mammary gland', named: true },
    ],
  },
  {
    id: 'hoof', group: 'skin', en: 'Hoof', th: 'กีบ',
    see: {
      th: 'lamina ของ epidermis กับ dermis สอดกันเหมือนซี่หวี ด้านนอกเป็น horn หนา',
      en: 'Epidermal and dermal laminae fit together like the teeth of two combs, beneath thick horn.',
    },
    note: ['integument', 'Wall of hoof แบ่งเป็น 3 ชั้น'],
    pictures: [
      { at: 'integument/p9-0', slide: 'B104 Antelope hoof', named: true },
      { at: 'integument/p9-1', slide: 'B104 Antelope hoof', named: true },
      { at: 'integument/p9-2', slide: 'B101 Horse hoof', named: true },
      { at: 'integument/p10-0', named: true },
      { at: 'integument/p10-1', named: true, under: ['integument', 'ภาพ hoof ที่ต้องอ่านให้ออก'] },
      { at: 'integument/p10-2', slide: 'B196 Buffalo hoof', named: true, under: ['integument', 'Buffalo\'s hoof slide B196 อ่าน label ให้ครบ'] },
    ],
  },
  {
    id: 'respiratory-mucosa', group: 'resp', en: 'Respiratory mucosa', th: 'Respiratory mucosa',
    see: {
      th: 'pseudostratified columnar มี cilia และ goblet cell สีซีดแทรกเป็นระยะ',
      en: 'Pseudostratified columnar cells with cilia, and pale goblet cells in between.',
    },
    note: ['histo-lab-block-ii', 'Respiratory System: Respiratory & Olfactory mucosa'],
    pictures: [
      { at: 'histo-lab-block-ii/p42-2', slide: 'A39 Embryonal tissue, rat' },
      { at: 'histo-lab-block-ii/p43-2', slide: 'A39 Embryonal tissue, rat', hard: true },
    ],
  },
  {
    id: 'olfactory-mucosa', group: 'resp', en: 'Olfactory mucosa', th: 'Olfactory mucosa',
    see: {
      th: 'เยื่อบุหนากว่า respiratory mucosa นิวเคลียสซ้อนหลายแถว ไม่มี goblet cell',
      en: 'Thicker than respiratory mucosa, with many rows of nuclei and no goblet cells.',
    },
    note: ['histo-lab-block-ii', 'Respiratory System: Respiratory & Olfactory mucosa'],
    pictures: [
      { at: 'histo-lab-block-ii/p42-1', slide: 'A39 Embryonal tissue, rat', named: true },
    ],
  },
  {
    id: 'vomeronasal', group: 'resp', en: 'Vomeronasal organ', th: 'Vomeronasal organ',
    see: {
      th: 'ท่อคู่สองข้างของผนังกั้นจมูก มีกระดูกอ่อนรูปตัว J โอบ',
      en: 'A pair of tubes on either side of the nasal septum, each cradled by J-shaped cartilage.',
    },
    note: ['histo-lab-block-ii', 'Respiratory System: Respiratory & Olfactory mucosa'],
    pictures: [
      { at: 'histo-lab-block-ii/p43-0', slide: 'A39 Embryonal tissue, rat', named: true },
      { at: 'histo-lab-block-ii/p43-1', slide: 'A39 Embryonal tissue, rat', named: true },
    ],
  },
  {
    id: 'larynx', group: 'resp', en: 'Larynx', th: 'กล่องเสียง',
    see: {
      th: 'vestibular fold บุด้วยเยื่อบุแบบทางเดินหายใจ ส่วน vocal fold บุด้วย stratified squamous',
      en: 'The vestibular fold has respiratory epithelium. The vocal fold has stratified squamous epithelium.',
    },
    note: ['histo-lab-block-ii', 'Larynx'],
    pictures: [
      { at: 'histo-lab-block-ii/p44-0', named: true },
      { at: 'histo-lab-block-ii/p44-1', named: true },
      { at: 'histo-lab-block-ii/p44-2', named: true },
    ],
  },
  {
    id: 'trachea', group: 'resp', en: 'Trachea', th: 'หลอดลม (trachea)',
    see: {
      th: 'วงกระดูกอ่อนรูปตัว C มี trachealis muscle ปิดช่องเปิด บุด้วยเยื่อบุที่มี cilia',
      en: 'A C-shaped ring of cartilage closed by the trachealis muscle, lined by ciliated epithelium.',
    },
    note: ['respiratory-system', 'Trachealis muscle ต่างกันตามชนิดสัตว์'],
    pictures: [
      { at: 'histo-lab-block-ii/p46-0', slide: 'Trachea, rat' },
      { at: 'histo-lab-block-ii/p45-0', named: true },
      { at: 'histo-lab-block-ii/p45-1', named: true },
      { at: 'histo-lab-block-ii/p45-2', named: true },
      { at: 'histo-lab-block-ii/p46-1', named: true },
      { at: 'histo-lab-block-ii/p46-2', named: true },
      { at: 'epithelium/p29-0', slide: 'B122 Trachea', named: true, under: ['epithelium', 'Pseudostratified columnar epithelium'] },
      { at: 'epithelium/p30-0', slide: 'B122 Trachea', named: true, under: ['epithelium', 'Pseudostratified columnar epithelium'] },
      { at: 'epithelium/p31-0', slide: 'B122 Trachea', named: true, under: ['epithelium', 'Pseudostratified columnar epithelium'] },
    ],
  },
  {
    id: 'bronchus', group: 'resp', en: 'Bronchus', th: 'หลอดลมในปอด (bronchus)',
    see: {
      th: 'ผนังมีแผ่นกระดูกอ่อนเป็นชิ้น ๆ เยื่อบุพับเป็นรอย',
      en: 'The wall holds separate plates of cartilage, and the lining is folded.',
    },
    note: ['respiratory-system', 'Tracheobronchial tree'],
    pictures: [
      { at: 'histo-lab-block-ii/p48-2', named: true },
      { at: 'histo-lab-block-ii/p48-0', hard: true },
      { at: 'histo-lab-block-ii/p50-1', slide: 'A67-3 Lung, swine', hard: true },
    ],
  },
  {
    id: 'bronchiole', group: 'resp', en: 'Bronchiole', th: 'Bronchiole',
    see: {
      th: 'ไม่มีกระดูกอ่อนและไม่มีต่อม มีกล้ามเนื้อเรียบล้อม เยื่อบุพับเป็นหยัก',
      en: 'No cartilage and no glands. Smooth muscle surrounds a folded lining.',
    },
    note: ['respiratory-system', 'Bronchiole ไล่ตามลำดับจนถึง Alveolar duct'],
    pictures: [
      { at: 'histo-lab-block-ii/p49-1' },
      { at: 'histo-lab-block-ii/p50-2' },
      { at: 'histo-lab-block-ii/p48-1', named: true },
    ],
  },
  {
    id: 'alveoli', group: 'resp', en: 'Alveolar duct and alveoli', th: 'Alveolar duct และ alveoli',
    see: {
      th: 'ผนังบางมาก ปลายผนังกั้นนูนเป็นปุ่มเรียงตาม alveolar duct',
      en: 'Very thin walls. Knobs at the ends of the septa line the alveolar duct.',
    },
    note: ['respiratory-system', 'Interalveolar septum'],
    pictures: [
      { at: 'histo-lab-block-ii/p49-0', named: true },
      { at: 'histo-lab-block-ii/p49-2', named: true },
      { at: 'histo-lab-block-ii/p50-0', named: true },
    ],
  },
  {
    id: 'esophagus', group: 'digest', en: 'Esophagus', th: 'หลอดอาหาร',
    see: {
      th: 'เยื่อบุ stratified squamous พับเป็นร่อง ล้อมด้วยกล้ามเนื้อหนา',
      en: 'A folded stratified squamous lining inside a thick coat of muscle.',
    },
    note: ['histo-lab-block-ii', 'Esophagus - Stomach junction'],
    pictures: [
      { at: 'histo-lab-block-ii/p6-2', slide: '63-11 Esophagus, cat' },
      { at: 'histo-lab-block-ii/p10-2', hard: true },
    ],
  },
  {
    id: 'stomach', group: 'digest', en: 'Stomach', th: 'กระเพาะอาหาร',
    see: {
      th: 'เยื่อเมือกหนา เต็มไปด้วยต่อมท่อตรงเรียงชิดกัน',
      en: 'A thick mucosa packed with straight tubular glands.',
    },
    note: ['histo-lab-block-ii', 'Smooth muscle'],
    pictures: [
      { at: 'histo-lab-block-ii/p9-2', slide: '63-12 Stomach, cat' },
    ],
  },
  {
    id: 'liver', group: 'digest', en: 'Liver', th: 'ตับ',
    see: {
      th: 'เซลล์ตับเรียงเป็นแถว (hepatic cord) มี sinusoid แทรกระหว่างแถว',
      en: 'Liver cells form cords, with sinusoids running between them.',
    },
    note: ['histo-lab-block-ii', 'Other blood vessels, lymph vessel, AV shunt'],
    pictures: [
      { at: 'histo-lab-block-ii/p22-0', slide: 'A94 Liver, canine' },
      { at: 'histo-lab-block-ii/p22-1', slide: 'A94 Liver, canine' },
      { at: 'circulatory-system/p44-0', slide: 'A94 Liver, canine', named: true, under: ['circulatory-system', '4. Capillary'] },
      { at: 'circulatory-system/p45-0', slide: 'A94 Liver, canine', named: true, under: ['circulatory-system', '4. Capillary'] },
    ],
  },
  {
    id: 'jejunum', group: 'digest', en: 'Small intestine', th: 'ลำไส้เล็ก',
    see: {
      th: 'villi ยาวยื่นเข้าหารู มี crypt อยู่ที่ฐาน',
      en: 'Long villi reach into the lumen, with crypts at their base.',
    },
    note: ['cytology-lab-11aug23', 'Surface modification: microvilli, flagella, stereocilia'],
    pictures: [
      { at: 'cytology-lab-11aug23/p8-0', named: true },
    ],
  },
  {
    id: 'renal-corpuscle', group: 'urinary', en: 'Renal corpuscle', th: 'Renal corpuscle',
    see: {
      th: 'กลุ่มหลอดเลือดฝอย (glomerulus) อยู่ในช่องใสที่มีเยื่อบางหุ้ม',
      en: 'A tuft of capillaries (the glomerulus) inside a clear space with a thin capsule.',
    },
    note: ['urinary-system', 'Renal corpuscle'],
    pictures: [
      { at: 'urinary-system/p2-1', slide: 'B136-1 Kidney', named: true },
      { at: 'urinary-system/p4-0', slide: 'B136-1 Kidney', named: true },
      { at: 'urinary-system/p4-1', named: true, under: ['urinary-system', 'อ่าน renal corpuscle จากสไลด์จริง (label ที่อาจารย์ให้)'] },
      { at: 'epithelium/p12-0', slide: 'B166 Kidney', named: true, under: ['epithelium', 'SIMPLE EPITHELIUM ภาพรวมและชนิดย่อย'] },
    ],
  },
  {
    id: 'renal-cortex', group: 'urinary', en: 'Renal cortex', th: 'ชั้น cortex ของไต',
    see: {
      th: 'เห็น renal corpuscle แทรกอยู่ระหว่างท่อไตที่ตัดได้หลายมุม',
      en: 'Renal corpuscles lie among tubules cut at many angles.',
    },
    note: ['urinary-system', 'Renal cortex: pars convoluta และ pars radiata'],
    pictures: [
      { at: 'urinary-system/p2-0', slide: 'B136-1 Kidney', named: true },
      { at: 'urinary-system/p10-0', slide: 'B136-1 Kidney', named: true },
      { at: 'urinary-system/p2-2', slide: 'B136-1 Kidney', named: true, under: ['urinary-system', 'Proximal convoluted tubule (PCT)'] },
    ],
  },
  {
    id: 'renal-medulla', group: 'urinary', en: 'Renal medulla', th: 'ชั้น medulla ของไต',
    see: {
      th: 'มีแต่ท่อเรียงขนานไปทางเดียวกัน ไม่มี renal corpuscle',
      en: 'Only tubules, running side by side, and no renal corpuscles.',
    },
    note: ['urinary-system', 'Renal medulla'],
    pictures: [
      { at: 'urinary-system/p6-0', slide: 'B166-2 Kidney', named: true },
      { at: 'urinary-system/p6-2', slide: 'B166-2 Kidney', named: true },
      { at: 'urinary-system/p10-1', named: true },
      { at: 'urinary-system/p10-2', named: true },
      { at: 'urinary-system/p7-1', slide: 'B165 Kidney', named: true },
      { at: 'urinary-system/p7-2', slide: 'B166-2 Kidney', named: true },
      { at: 'urinary-system/p6-1', named: true, under: ['urinary-system', 'Papillary duct, renal pelvis และ area cribrosa'] },
      { at: 'urinary-system/p7-0', slide: 'B164-72 Kidney', named: true, under: ['urinary-system', 'เยื่อบุของ renal papilla และ papillary duct'] },
    ],
  },
  {
    id: 'ureter', group: 'urinary', en: 'Ureter', th: 'ท่อไต (ureter)',
    see: {
      th: 'รูเป็นแฉกเหมือนดาว บุด้วย transitional epithelium ล้อมด้วยกล้ามเนื้อเรียบ',
      en: 'A star-shaped lumen lined by transitional epithelium, with smooth muscle around it.',
    },
    note: ['urinary-system', 'Ureter'],
    pictures: [
      { at: 'urinary-system/p8-0', slide: 'B172 Ureter, dog', named: true },
      { at: 'urinary-system/p8-2', slide: 'B172 Ureter, dog', named: true },
    ],
  },
  {
    id: 'urinary-bladder', group: 'urinary', en: 'Urinary bladder', th: 'กระเพาะปัสสาวะ',
    see: {
      th: 'transitional epithelium อยู่บนกล้ามเนื้อเรียบที่เป็นมัดไขว้กันหลายทิศ',
      en: 'Transitional epithelium over bundles of smooth muscle that cross in many directions.',
    },
    note: ['urinary-system', 'Urinary bladder'],
    pictures: [
      { at: 'urinary-system/p8-1', slide: 'B171 Urinary bladder', named: true },
    ],
  },
  {
    id: 'urethra', group: 'urinary', en: 'Urethra', th: 'ท่อปัสสาวะ (urethra)',
    see: {
      th: 'transitional epithelium และมี cavernous sinus ในชั้น propria-submucosa',
      en: 'Transitional epithelium, with cavernous sinuses in the propria-submucosa.',
    },
    note: ['urinary-system', 'Urethra'],
    pictures: [
      { at: 'urinary-system/p9-0', slide: 'B194-14 Urethra, dog', named: true },
      { at: 'epithelium/p50-0', slide: 'A29 Penis', named: true, under: ['epithelium', 'Transitional epithelium'] },
      { at: 'epithelium/p51-0', slide: 'A29 Penis', named: true, under: ['epithelium', 'Transitional epithelium'] },
    ],
  },
  {
    id: 'pineal', group: 'endo', en: 'Pineal gland', th: 'ต่อมไพเนียล',
    see: {
      th: 'มีก้อนแคลเซียมสีเข้ม (brain sand) แทรกอยู่ในเนื้อต่อม',
      en: 'Dark grains of calcium (brain sand) lie among the cells.',
    },
    note: ['endocrine', 'Pineal gland'],
    pictures: [
      { at: 'endocrine/p23-0', slide: 'Pineal gland, human', named: true },
      { at: 'endocrine/p23-1', slide: 'Pineal gland, human', named: true },
    ],
  },
  {
    id: 'thyroid', group: 'endo', en: 'Thyroid gland', th: 'ต่อมไทรอยด์',
    see: {
      th: 'follicle กลมหลายขนาด ข้างในมี colloid สีชมพูเรียบ',
      en: 'Round follicles of many sizes, filled with smooth pink colloid.',
    },
    note: ['endocrine', 'Thyroid gland'],
    pictures: [
      { at: 'endocrine/p27-0', slide: '63-1 Thyroid and parathyroid, cat', named: true },
    ],
  },
  {
    id: 'testis', group: 'male', en: 'Testis', th: 'อัณฑะ',
    see: {
      th: 'seminiferous tubule ตัดขวางเรียงชิดกัน เซลล์อสุจิเรียงหลายชั้นจากขอบเข้าหารู',
      en: 'Seminiferous tubules packed together. Sperm cells develop in layers from the edge towards the lumen.',
    },
    note: ['male-reproductive-system', 'Lab slide checklist: testis และ epididymis'],
    pictures: [
      { at: 'male-reproductive-system/p51-0' },
      { at: 'male-reproductive-system/p48-0', slide: 'PT 1 Testis', named: true },
      { at: 'male-reproductive-system/p49-0', slide: 'B102 Testis', named: true },
    ],
  },
  {
    id: 'efferent-ductule', group: 'male', en: 'Efferent ductules', th: 'Efferent ductules',
    see: {
      th: 'ท่อเล็ก รูไม่เรียบ เพราะเซลล์สูงมี cilia สลับกับเซลล์เตี้ย',
      en: 'Small ducts with an uneven lumen, because tall ciliated cells alternate with short ones.',
    },
    note: ['male-reproductive-system', 'Epididymis: Efferent ductules และ Ductus epididymis'],
    pictures: [
      { at: 'male-reproductive-system/p50-1' },
    ],
  },
  {
    id: 'epididymis', group: 'male', en: 'Ductus epididymis', th: 'Ductus epididymis',
    see: {
      th: 'pseudostratified columnar มี stereocilia ยาว รูเรียบ มักมีอสุจิอยู่ข้างใน',
      en: 'Pseudostratified columnar cells with long stereocilia and a smooth lumen, often with sperm inside.',
    },
    note: ['male-reproductive-system', 'Epididymis: Efferent ductules และ Ductus epididymis'],
    pictures: [
      { at: 'male-reproductive-system/p52-0' },
      { at: 'cytology-lab-11aug23/p10-0', named: true },
      { at: 'epithelium/p32-0', slide: 'Testis 02', named: true, under: ['epithelium', 'Pseudostratified columnar epithelium'] },
      { at: 'epithelium/p33-0', slide: 'Testis 02', named: true, under: ['epithelium', 'Pseudostratified columnar epithelium'] },
      { at: 'epithelium/p34-0', slide: 'Testis 02', named: true, under: ['epithelium', 'Pseudostratified columnar epithelium'] },
      { at: 'epithelium/p35-0', slide: 'Testis 02', named: true, under: ['epithelium', 'Pseudostratified columnar epithelium'] },
    ],
  },
  {
    id: 'ductus-deferens', group: 'male', en: 'Ductus deferens', th: 'Ductus deferens',
    see: {
      th: 'รูแคบ ผนังกล้ามเนื้อเรียบหนามากเมื่อเทียบกับรู',
      en: 'A narrow lumen inside a very thick wall of smooth muscle.',
    },
    note: ['male-reproductive-system', 'Ductus deferens'],
    pictures: [
      { at: 'male-reproductive-system/p53-0', slide: 'PT 8 Ductus deferens', named: true },
    ],
  },
  {
    id: 'primordial-follicle', group: 'female', en: 'Primordial and primary follicles', th: 'Primordial และ primary follicle',
    see: {
      th: 'oocyte เล็กจำนวนมากอยู่ใต้ผิวรังไข่ มี follicular cell หุ้มชั้นเดียว',
      en: 'Many small oocytes beneath the surface of the ovary, each with one layer of follicular cells.',
    },
    note: ['female-reproductive-organ', 'Follicle classification: primordial, primary, secondary'],
    pictures: [
      { at: 'female-reproductive-organ/p8-1' },
      { at: 'female-reproductive-organ/p8-0' },
    ],
  },
  {
    id: 'secondary-follicle', group: 'female', en: 'Secondary follicle', th: 'Secondary follicle',
    see: {
      th: 'granulosa cell หุ้ม oocyte หลายชั้น ยังไม่มีช่องน้ำ antrum',
      en: 'Several layers of granulosa cells around the oocyte, with no antrum yet.',
    },
    note: ['female-reproductive-organ', 'Follicle classification: primordial, primary, secondary'],
    pictures: [
      { at: 'female-reproductive-organ/p10-0' },
    ],
  },
  {
    id: 'mature-follicle', group: 'female', en: 'Tertiary (Graafian) follicle', th: 'Tertiary (Graafian) follicle',
    see: {
      th: 'มีช่อง antrum ใหญ่ oocyte เกาะอยู่บนเนิน cumulus oophorus',
      en: 'A large antrum, with the oocyte sitting on a mound called the cumulus oophorus.',
    },
    note: ['female-reproductive-organ', 'Mature follicle (Tertiary / Graafian / Pre-ovulatory)'],
    pictures: [
      { at: 'female-reproductive-organ/p2-0' },
    ],
  },
  {
    id: 'oviduct', group: 'female', en: 'Uterine tube (oviduct)', th: 'ท่อนำไข่',
    see: {
      th: 'เยื่อบุพับแตกแขนงซับซ้อนเต็มรู บุด้วยเซลล์สูงชั้นเดียวที่มี cilia',
      en: 'Branching folds nearly fill the lumen, lined by tall ciliated cells.',
    },
    note: ['female-reproductive-organ', 'Uterine tube (oviduct): สามส่วนและหน้าที่'],
    pictures: [
      { at: 'female-reproductive-organ/p25-2' },
      { at: 'female-reproductive-organ/p22-0', hard: true },
    ],
  },
  {
    id: 'uterus', group: 'female', en: 'Uterus', th: 'มดลูก',
    see: {
      th: 'endometrium มี uterine gland จำนวนมาก ใต้ลงไปเป็นกล้ามเนื้อเรียบ myometrium',
      en: 'The endometrium holds many uterine glands. Smooth muscle of the myometrium lies beneath.',
    },
    note: ['female-reproductive-organ', 'Uterus: สามชั้นของผนัง'],
    pictures: [
      { at: 'female-reproductive-organ/p26-1', named: true },
    ],
  },
  {
    id: 'cervix', group: 'female', en: 'Cervix', th: 'ปากมดลูก',
    see: {
      th: 'เยื่อบุเปลี่ยนจากเซลล์สูงชั้นเดียวเป็น stratified squamous ทางด้านช่องคลอด',
      en: 'The lining changes from simple columnar to stratified squamous towards the vagina.',
    },
    note: ['female-reproductive-organ', 'Cervix in bitch'],
    pictures: [
      { at: 'female-reproductive-organ/p29-0', hard: true },
      { at: 'female-reproductive-organ/p31-0', hard: true },
      { at: 'female-reproductive-organ/p32-0', hard: true },
      { at: 'female-reproductive-organ/p32-1', hard: true },
    ],
  },
  {
    id: 'placenta-horse', group: 'female', en: 'Placenta, horse', th: 'รก ม้า',
    see: {
      th: 'villi รวมเป็นกระจุกเล็ก ๆ (microcotyledon) ฝังในเยื่อบุมดลูก',
      en: 'Villi form small tufts (microcotyledons) set into the lining of the uterus.',
    },
    note: ['placenta-lab-manual', 'Equine — microplacentome'],
    pictures: [
      { at: 'placenta-lab-manual/p8-0', slide: 'BM5152-68 Placenta, horse', named: true },
    ],
  },
  {
    id: 'placenta-ruminant', group: 'female', en: 'Placentome, ruminant', th: 'รก สัตว์เคี้ยวเอื้อง',
    see: {
      th: 'villi ยาวของ cotyledon สอดเข้าไปใน crypt ของ caruncle',
      en: 'Long villi of the cotyledon fit into crypts of the caruncle.',
    },
    note: ['placenta-lab-manual', 'Ruminant — placentome'],
    pictures: [
      { at: 'placenta-lab-manual/p9-0', slide: 'Placenta, ruminant 01', named: true },
      { at: 'placenta-lab-manual/p9-2', slide: 'Placenta, ruminant 01', named: true },
      { at: 'placenta-lab-manual/p8-1', slide: 'Placenta, ruminant', named: true },
      { at: 'placenta-lab-manual/p8-2', slide: 'Placenta, ruminant', named: true },
    ],
  },
  {
    id: 'placenta-pig', group: 'female', en: 'Placenta, pig', th: 'รก สุกร',
    see: {
      th: 'ผิวรกเป็นรอยพับแนบกับรอยพับของเยื่อบุมดลูกทั่วทั้งผืน',
      en: 'The whole surface is folded and lies against matching folds of the uterus.',
    },
    note: ['placenta', 'Pig: diffuse, fold, non-deciduate, epitheliochorial'],
    pictures: [
      { at: 'placenta-lab-manual/p9-1', slide: 'Placenta, pig uterus', named: true },
    ],
  },
  {
    id: 'cornea', group: 'sense', en: 'Cornea and front of the eye', th: 'กระจกตาและส่วนหน้าของลูกตา',
    see: {
      th: 'cornea ใส ไม่มีหลอดเลือด ด้านนอกเป็น stratified squamous ด้านในเป็นเซลล์แบนชั้นเดียว',
      en: 'The cornea is clear and has no vessels. Stratified squamous outside, a single flat layer inside.',
    },
    note: ['special-sense', 'Cornea: 5 ชั้น'],
    pictures: [
      { at: 'special-sense/p2-0', slide: 'B117 Eyeball', named: true },
      { at: 'epithelium/p8-0', slide: 'B117 Eyeball', named: true, under: ['epithelium', 'Cornea จุดที่ชื่อกับชนิดของ epithelium ไม่ตรงกัน'] },
      { at: 'epithelium/p10-0', slide: 'B117 Eyeball', named: true, under: ['epithelium', 'Cornea จุดที่ชื่อกับชนิดของ epithelium ไม่ตรงกัน'] },
      { at: 'special-sense/p4-0', slide: 'B117 Eyeball', named: true, under: ['special-sense', 'Corneoscleral junction (limbus)'] },
    ],
  },
  {
    id: 'choroid', group: 'sense', en: 'Wall of the eyeball', th: 'ผนังลูกตา',
    see: {
      th: 'จากนอกเข้าใน sclera สีชมพู, choroid มีเม็ดสีน้ำตาล แล้วจึง retina',
      en: 'From outside in: pink sclera, choroid with brown pigment, then retina.',
    },
    note: ['special-sense', 'Vascular layer (Uvea): choroid'],
    pictures: [
      { at: 'special-sense/p2-1', slide: 'B117 Eyeball', named: true },
      { at: 'special-sense/p9-0', slide: 'B117 Eyeball', named: true, under: ['special-sense', 'Sclera'] },
    ],
  },
  {
    id: 'iris', group: 'sense', en: 'Iris', th: 'ม่านตา (iris)',
    see: {
      th: 'แผ่นบางยื่นเข้าหารูม่านตา ด้านหลังมีเม็ดสีเข้ม',
      en: 'A thin flap reaching towards the pupil, with dark pigment at the back.',
    },
    note: ['special-sense', 'Iris'],
    pictures: [
      { at: 'special-sense/p2-2', slide: 'B117 Eyeball', named: true },
    ],
  },
  {
    id: 'conjunctiva', group: 'sense', en: 'Conjunctiva', th: 'เยื่อบุตา (conjunctiva)',
    see: {
      th: 'เยื่อบางคลุมด้านในเปลือกตาและส่วนหน้าของลูกตา',
      en: 'A thin membrane over the inside of the eyelids and the front of the eyeball.',
    },
    note: ['special-sense', 'Conjunctiva และ 3rd eyelid'],
    pictures: [
      { at: 'special-sense/p4-1', slide: 'B117 Eyeball', named: true },
    ],
  },
  {
    id: 'cochlea', group: 'sense', en: 'Cochlea', th: 'Cochlea',
    see: {
      th: 'ช่องกลมเรียงเป็นคู่รอบแกนกระดูก มี spiral ganglion อยู่ในแกน',
      en: 'Round chambers in pairs around a bony core that holds the spiral ganglion.',
    },
    note: ['special-sense', 'Cochlea และช่องภายใน'],
    pictures: [
      { at: 'histo-lab-block-ii/p28-0', hard: true },
      { at: 'histo-lab-block-ii/p28-1' },
      { at: 'special-sense/p7-1', slide: 'Ear 45', named: true },
    ],
  },
  {
    id: 'inner-ear', group: 'sense', en: 'Inner ear', th: 'หูชั้นใน',
    see: {
      th: 'ท่อเยื่อบาง (membranous labyrinth) ลอยอยู่ในโพรงกระดูก (osseous labyrinth)',
      en: 'Thin membranous ducts lie inside spaces in the bone.',
    },
    note: ['special-sense', 'Vestibular apparatus: macula และ crista ampullaris'],
    pictures: [
      { at: 'special-sense/p6-0', slide: 'Ear 45', named: true },
      { at: 'special-sense/p6-1', slide: 'Ear 45', named: true },
      { at: 'special-sense/p6-2', slide: 'Ear 45', named: true },
      { at: 'special-sense/p7-0', named: true, under: ['special-sense', 'Crista ampullaris'] },
      { at: 'special-sense/p7-2', named: true },
    ],
  },
  {
    id: 'bird-bursa', group: 'bird', en: 'Bursa of Fabricius', th: 'Bursa of Fabricius',
    see: {
      th: 'รอยพับใหญ่เต็มไปด้วย follicle ของ lymphocyte เบียดกัน พบในนกเท่านั้น',
      en: 'Large folds packed with follicles of lymphocytes. Only birds have it.',
    },
    note: ['avian', 'Bursa of Fabricius (Cloacal bursa)'],
    pictures: [
      { at: 'avian/p3-0', slide: '01A 45-1', named: true },
      { at: 'avian/p3-1', slide: 'Bursa of Fabricius', named: true },
      { at: 'avian/p3-2', slide: 'Bursa of Fabricius', named: true },
    ],
  },
  {
    id: 'bird-spleen', group: 'bird', en: 'Spleen, chicken', th: 'ม้าม ไก่',
    see: {
      th: 'white pulp กับ red pulp กระจายปนกัน ขอบเขตไม่ชัดเท่าในสัตว์เลี้ยงลูกด้วยนม',
      en: 'White and red pulp are mixed, with less clear borders than in mammals.',
    },
    note: ['avian', 'Spleen: โครงสร้างที่ต้องชี้ได้ในภาพ'],
    pictures: [
      { at: 'avian/p4-0', slide: 'Spleen, chicken', named: true },
      { at: 'avian/p4-1', slide: 'Spleen, chicken', named: true },
      { at: 'avian/p4-2', slide: 'Spleen, chicken', named: true },
    ],
  },
  {
    id: 'bird-lung', group: 'bird', en: 'Lung, chicken', th: 'ปอด ไก่',
    see: {
      th: 'ไม่มี alveoli เห็น bronchus ต่อกับโพรงเล็ก ๆ และ air capillary',
      en: 'No alveoli. Bronchi open into small chambers and air capillaries.',
    },
    note: ['avian', 'Lung: epithelium ของแต่ละระดับ bronchus'],
    pictures: [
      { at: 'avian/p5-0', slide: 'Lung, chicken', named: true },
      { at: 'avian/p5-1', slide: 'Lung, chicken', named: true },
      { at: 'avian/p5-2', slide: 'Lung, chicken', named: true },
      { at: 'avian/p11-0', slide: '01B 49-1', named: true },
      { at: 'avian/p11-1', slide: '01B 49-1', named: true },
    ],
  },
  {
    id: 'bird-esophagus', group: 'bird', en: 'Esophagus, chicken', th: 'หลอดอาหาร ไก่',
    see: {
      th: 'มี mucous gland อยู่ใน lamina propria',
      en: 'Mucous glands lie in the lamina propria.',
    },
    note: ['avian', 'Esophagus'],
    pictures: [
      { at: 'avian/p6-0', slide: 'Esophagus and crop, chicken', named: true },
      { at: 'avian/p6-2', slide: 'Esophagus and crop, chicken', named: true },
    ],
  },
  {
    id: 'bird-crop', group: 'bird', en: 'Crop, chicken', th: 'กระเพาะพัก (crop) ไก่',
    see: {
      th: 'เยื่อบุคล้ายหลอดอาหาร แต่ใน lamina propria ไม่มี mucous gland',
      en: 'Like the esophagus, but with no mucous glands in the lamina propria.',
    },
    note: ['avian', 'Esophagus เทียบ Crop'],
    pictures: [
      { at: 'avian/p6-1', slide: 'Esophagus and crop, chicken', named: true },
      { at: 'avian/p7-1', slide: 'Esophagus and crop, chicken', named: true },
    ],
  },
  {
    id: 'bird-proventriculus', group: 'bird', en: 'Proventriculus, chicken', th: 'กระเพาะแท้ (proventriculus) ไก่',
    see: {
      th: 'ผนังหนาเพราะมีต่อมขนาดใหญ่เรียงรอบ แต่ละต่อมมีท่อเปิดเข้ารู',
      en: 'The wall is thick with large glands set all round, each with a duct into the lumen.',
    },
    note: ['avian', 'Proventriculus (glandular stomach)'],
    pictures: [
      { at: 'avian/p7-0', slide: 'Proventriculus, chicken', named: true },
      { at: 'avian/p7-2', slide: 'Proventriculus, chicken', named: true },
    ],
  },
  {
    id: 'bird-liver', group: 'bird', en: 'Liver, chicken', th: 'ตับ ไก่',
    see: {
      th: 'เม็ดเลือดแดงใน sinusoid มีนิวเคลียส แถวเซลล์ตับสั้นและคด',
      en: 'The red cells in the sinusoids have nuclei, and the cords of liver cells are short and winding.',
    },
    note: ['avian', 'Liver'],
    pictures: [
      { at: 'avian/p9-0', slide: 'Liver, chicken', named: true },
      { at: 'avian/p9-1', slide: 'Liver, chicken', named: true },
      { at: 'avian/p9-2', slide: 'Liver, chicken', named: true },
    ],
  },
  {
    id: 'bird-kidney', group: 'bird', en: 'Kidney, chicken', th: 'ไต ไก่',
    see: {
      th: 'glomerulus เล็ก มีกลุ่มนิวเคลียสเข้มแน่นอยู่กลาง',
      en: 'Small glomeruli, each with a dense, dark group of nuclei in the middle.',
    },
    note: ['avian', 'Urinary system: Kidney'],
    pictures: [
      { at: 'avian/p10-1', slide: 'Kidney, chicken', named: true },
      { at: 'avian/p10-2', slide: 'Kidney, chicken', named: true },
      { at: 'avian/p10-0', slide: 'Kidney, chicken', named: true, under: ['avian', 'Medullary cone และ Ureter'] },
    ],
  },
  {
    id: 'fish-skin', group: 'fish', en: 'Skin and scales, fish', th: 'ผิวหนังและเกล็ด ปลา',
    see: {
      th: 'เกล็ดเป็นแผ่นแข็งอยู่ในชั้น dermis มี epidermis บาง ๆ คลุม',
      en: 'Scales are hard plates in the dermis, covered by a thin epidermis.',
    },
    note: ['fish', 'Scales: 4 ชนิดหลัก และโครงสร้าง 2 ชั้น'],
    pictures: [
      { at: 'fish/p2-0', slide: '001 Skin, muscle', named: true },
      { at: 'fish/p2-1', slide: '001 Skin, muscle', named: true },
      { at: 'fish/p2-2', slide: '001 Skin, muscle', named: true },
    ],
  },
  {
    id: 'fish-gill', group: 'fish', en: 'Gill, fish', th: 'เหงือก ปลา',
    see: {
      th: 'filament ยาว มี lamella ซี่เล็กเรียงสองข้างเหมือนขนนก',
      en: 'Long filaments with small lamellae on both sides, like a feather.',
    },
    note: ['fish', 'Gills: องค์ประกอบและเซลล์บน lamella'],
    pictures: [
      { at: 'fish/p3-1', slide: '002 Gill', named: true },
      { at: 'fish/p3-0', slide: '002 Gill', named: true },
      { at: 'fish/p3-2', slide: '002 Gill', named: true },
      { at: 'fish/p4-0', slide: '002 Gill', named: true },
      { at: 'fish/p4-1', slide: '002 Gill', named: true },
    ],
  },
  {
    id: 'fish-heart', group: 'fish', en: 'Heart, fish', th: 'หัวใจ ปลา',
    see: {
      th: 'เส้นใยกล้ามเนื้อหัวใจเรียงห่าง ๆ นิวเคลียสอยู่ตามเส้นใย',
      en: 'Loosely spaced cardiac muscle fibers with nuclei along them.',
    },
    note: ['fish', 'Cardiovascular system: หัวใจและทางเดินเลือด'],
    pictures: [
      { at: 'fish/p4-2', slide: '003 Heart', named: true },
    ],
  },
  {
    id: 'fish-blood', group: 'fish', en: 'Blood, fish', th: 'เลือด ปลา',
    see: {
      th: 'เม็ดเลือดแดงรูปรีและมีนิวเคลียส',
      en: 'The red cells are oval and have nuclei.',
    },
    note: ['fish', 'Blood cells ของปลา'],
    pictures: [
      { at: 'fish/p5-1', slide: '005 Blood', named: true },
      { at: 'fish/p5-0', slide: '005 Blood', named: true },
      { at: 'fish/p5-2', slide: '005 Blood', named: true },
    ],
  },
  {
    id: 'fish-tongue', group: 'fish', en: 'Tongue, fish', th: 'ลิ้น ปลา',
    see: {
      th: 'คลุมด้วย stratified squamous epithelium ที่มี goblet cell',
      en: 'Covered by stratified squamous epithelium with goblet cells.',
    },
    note: ['fish', 'Digestive tract: ปาก 3 แบบ และผนัง 4 ชั้น'],
    pictures: [
      { at: 'fish/p6-1', slide: '006 Tongue', named: true },
    ],
  },
  {
    id: 'fish-stomach', group: 'fish', en: 'Stomach, fish', th: 'กระเพาะ ปลา',
    see: {
      th: 'เยื่อเมือกพับลึก มี gastric gland อยู่ใต้ผิว',
      en: 'Deep folds of mucosa with gastric glands beneath the surface.',
    },
    note: ['fish', 'Stomach, intestine และ anus'],
    pictures: [
      { at: 'fish/p6-0', slide: '007 Stomach', named: true },
      { at: 'fish/p6-2', slide: '007 Stomach', named: true },
    ],
  },
  {
    id: 'fish-liver', group: 'fish', en: 'Liver, fish', th: 'ตับ ปลา',
    see: {
      th: 'เซลล์ตับมีช่องใสของไขมันจำนวนมาก',
      en: 'Liver cells with many clear spaces left by fat.',
    },
    note: ['fish', 'Accessory digestive organs: gallbladder, liver, pancreas'],
    pictures: [
      { at: 'fish/p7-1', slide: '009 Liver and pancreas', named: true },
    ],
  },
  {
    id: 'fish-swim-bladder', group: 'fish', en: 'Swim bladder, fish', th: 'กระเพาะลม ปลา',
    see: {
      th: 'gas gland สีชมพูเข้มอยู่ติดกับกลุ่มหลอดเลือดฝอยที่เรียงขนาน (rete mirabile)',
      en: 'The deep pink gas gland lies next to a bundle of parallel capillaries (rete mirabile).',
    },
    note: ['fish', 'Swim bladder และกลไกควบคุมการลอยตัว'],
    pictures: [
      { at: 'fish/p7-0', slide: '010 Swim bladder', named: true },
    ],
  },
  {
    id: 'fish-lateral-line', group: 'fish', en: 'Lateral line, fish', th: 'เส้นข้างตัว ปลา',
    see: {
      th: 'อวัยวะรับแรงสั่นของน้ำ อยู่ตามแนวข้างลำตัว',
      en: 'The organ that senses movement of the water, along the side of the body.',
    },
    note: ['fish', 'Sense organs: barbels, eye, lateral line'],
    pictures: [
      { at: 'fish/p7-2', slide: '011 Lateral line', named: true },
    ],
  },
  {
    id: 'fish-spleen', group: 'fish', en: 'Spleen, fish', th: 'ม้าม ปลา',
    see: {
      th: 'มี melanomacrophage center เป็นก้อนสีน้ำตาลแทรกในเนื้อม้าม',
      en: 'Brown clusters called melanomacrophage centers lie in the tissue.',
    },
    note: ['fish', 'Lymphoid system, Spleen และ Melanomacrophage center'],
    pictures: [
      { at: 'fish/p8-0', slide: '012 Spleen', named: true },
      { at: 'fish/p8-2', slide: '012 Spleen', named: true },
    ],
  },
  {
    id: 'fish-kidney', group: 'fish', en: 'Kidney, fish', th: 'ไต ปลา',
    see: {
      th: 'caudal kidney มีท่อไตและ glomerulus ส่วน head kidney เป็นเนื้อเยื่อสร้างเม็ดเลือด',
      en: 'The caudal kidney has tubules and glomeruli. The head kidney is blood-forming tissue.',
    },
    note: ['fish', 'Kidney: อวัยวะภูมิคุ้มกันหลักของปลากระดูกแข็ง'],
    pictures: [
      { at: 'fish/p8-1', slide: '014 Caudal kidney', named: true },
      { at: 'fish/p9-2', slide: '013 Head kidney', named: true },
    ],
  },
  {
    id: 'fish-testis', group: 'fish', en: 'Testis, fish', th: 'อัณฑะ ปลา',
    see: {
      th: 'ท่อกลางเต็มไปด้วยอสุจิสีม่วงเข้ม ล้อมด้วย seminiferous tubule',
      en: 'The central duct is full of dark purple sperm, with seminiferous tubules around it.',
    },
    note: ['fish', 'Reproductive system และ Endocrine system'],
    pictures: [
      { at: 'fish/p9-0', slide: 'Testis', named: true },
      { at: 'fish/p9-1', slide: 'Testis', named: true },
    ],
  },
];
