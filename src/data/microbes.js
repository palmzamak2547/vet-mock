// The second shelf of the picture library ("เชื้อและปรสิต"): which test, microbe or parasite each picture of our own
// microbiology and parasitology slides shows. Rows as in src/data/tissues.js, where every field is explained; `at` and
// `note` name the deck in full. Read with it by src/lib/tissues.js. To add a picture, add a row to its `pictures` and
// run `npm run regen:tissues`.
//
// Where a slide's picture is small, a larger one out of a published paper stands before it: `at` is then
// microbes/pmc<number of the paper>-<figure><panel> (-pos and -neg where one panel holds both), with `size`, and `mark`
// for what the caption says, as in src/data/lesions.js. The paper is found by the number in the name (PAPERS).
//
// The names come from the heading the slide stands under, and were checked by eye against the pictures on 26 Dec 2026,
// not by faculty. A picture whose slide does not say which of several things it shows is left out, and so is one that
// carries another owner's notice. The Hepatocystis film is told from the other three on its slide by its red cells: only
// that genus of the four lives in mammals, whose red cells have no nucleus.

import { paperOf } from '../lib/paper-source.js';

export const PAPERS = {
  13746968: { by: 'Hazarika et al.', year: 2026, journal: 'Cureus', at: '10.7759/cureus.117702' },
  13807121: { by: 'Machado', year: 2026, journal: 'Pathogens', at: '10.3390/pathogens15111113' },
};
/** The paper a picture comes from, with its figure. */
export const sourceOf = ({ at }) => paperOf(PAPERS, at);

export const MICROBE_GROUPS = [
  { id: 'test', th: 'ทดสอบทางชีวเคมี', en: 'Biochemical tests' },
  { id: 'plate', th: 'จานเพาะเชื้อ', en: 'Culture plates' },
  { id: 'bacteria', th: 'แบคทีเรีย', en: 'Bacteria' },
  { id: 'fungi', th: 'เชื้อราและสาหร่าย', en: 'Fungi and algae' },
  { id: 'virus', th: 'ไวรัส', en: 'Viruses' },
  { id: 'gut', th: 'โปรโตซัวในลำไส้และเนื้อเยื่อ', en: 'Gut and tissue protozoa' },
  { id: 'haemo', th: 'เชื้อในเลือด', en: 'Blood parasites' },
];

// Never offered beside each other in the naming round: one picture can rightly be called by both names, or the two
// look alike in a picture without words.
export const MICROBES_APART = [
  ['sugar-assimilation', 'of-test'], ['sugar-assimilation', 'decarboxylase'], ['sugar-assimilation', 'tsi'], ['of-test', 'decarboxylase'],
  ['methyl-red', 'voges-proskauer'], ['methyl-red', 'nitrate-reduction'], ['voges-proskauer', 'nitrate-reduction'], ['methyl-red', 'indole'], ['voges-proskauer', 'indole'],
  ['gelatin-hydrolysis', 'casein-digestion'], ['gelatin-hydrolysis', 'lecithovitellin'], ['casein-digestion', 'lecithovitellin'], ['gelatin-hydrolysis', 'starch-hydrolysis'],
  ['streak-plate', 'haemolysis'], ['macconkey', 'salmonella-colony'],
  ['nocardia', 'streptomyces'], ['nocardia', 'actinomyces-bovis'], ['pythium', 'mould-colony'],
  ['round-cpe', 'fleece-pulling-cpe'], ['negri-body', 'immunofluorescence'], ['negri-body', 'immunohistochemistry'],
  ['anaplasma-marginale', 'haemotropic-mycoplasma'], ['trypanosoma', 'blood-films'], ['haemoproteus', 'leucocytozoon'],
];

export const MICROBES = [
  {
    id: 'sugar-assimilation', group: 'test', en: 'Sugar assimilation test', th: 'ทดสอบการใช้น้ำตาล',
    see: {
      th: 'เชื้อที่ใช้น้ำตาลได้สร้างกรด น้ำเลี้ยงเปลี่ยนเป็นสีเหลืองคือบวก',
      en: 'Bacteria that use the sugar make acid. A broth gone yellow is positive.',
    },
    note: ['microbio-1--bacterial-metabolism', 'SUGAR ASSIMILATION TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p25-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p51-0' },
      { at: 'microbio-1--bacterial-metabolism/p24-0', hard: true },
    ],
  },
  {
    id: 'of-test', group: 'test', en: 'Oxidation-fermentation (OF) test', th: 'ทดสอบ OF',
    see: {
      th: 'อ่านสองหลอดคู่กัน เหลืองทั้งคู่คือ fermentative เหลืองเฉพาะหลอดเปิดคือ oxidative ไม่เหลืองเลยคือ non utilizer',
      en: 'Read the two tubes together: both yellow is fermentative, only the open one yellow is oxidative, neither is a non-utilizer.',
    },
    note: ['microbio-1--bacterial-metabolism', 'OF (OXIDATION-FERMENTATION) TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p26-0' },
      { at: 'microbio-1--bacterial-metabolism/p26-1' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p42-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p42-1' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p42-2' },
      { at: 'microbio-1--bacterial-metabolism/p45-2' },
    ],
  },
  {
    id: 'tsi', group: 'test', en: 'Triple sugar iron (TSI) agar', th: 'TSI agar',
    see: {
      th: 'วุ้นเอียงที่อ่านได้สามอย่าง สีที่ผิวเอียงกับก้นหลอดบอกการใช้น้ำตาล แก๊สดันวุ้นให้แยก และ H2S ทำให้ดำ',
      en: 'One slant, three readings: the colour of slant and butt tells of the sugars, gas splits the agar, H2S turns it black.',
    },
    note: ['microbio-1--bacterial-metabolism', 'TSI (TRIPLE SUGAR IRON) TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p28-0', hard: true },
    ],
  },
  {
    id: 'methyl-red', group: 'test', en: 'Methyl red (MR) test', th: 'Methyl red test',
    see: {
      th: 'หยด methyl red แล้วเป็นสีแดงคือบวก เชื้อสร้างกรดไว้มาก สีส้มหรือเหลืองคือลบ',
      en: 'Red after methyl red is positive: the acid has stayed. Orange or yellow is negative.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'METHYL RED (MR) TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p31-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p72-0' },
    ],
  },
  {
    id: 'voges-proskauer', group: 'test', en: 'Voges-Proskauer (VP) test', th: 'Voges-Proskauer test',
    see: {
      th: 'หยด alpha-naphthol กับ 40% KOH แล้วชั้นบนเป็นสีแดงคือบวก เพราะเชื้อสร้าง acetoin',
      en: 'A red layer on top after alpha-naphthol and 40% KOH is positive: acetoin was made.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'VOGES-PROSKAUER (V-P) TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p32-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p76-0' },
    ],
  },
  {
    id: 'citrate', group: 'test', en: 'Citrate utilization test', th: 'ทดสอบการใช้ citrate',
    see: {
      th: 'วุ้นเอียงเปลี่ยนเป็นสีน้ำเงินคือบวก ยังเขียวอยู่คือลบ',
      en: 'A slant gone blue is positive, one still green is negative.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'CITRATE UTILIZATION TEST'],
    pictures: [
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p78-0' },
      { at: 'microbio-1--bacterial-metabolism/p33-0' },
    ],
  },
  {
    id: 'starch-hydrolysis', group: 'test', en: 'Starch hydrolysis', th: 'ทดสอบการย่อยแป้ง',
    see: {
      th: 'ราด iodine แล้วแป้งติดสีเข้มทั้งจาน วงใสรอบเชื้อคือบวก เพราะ amylase ย่อยแป้งไปแล้ว',
      en: 'Iodine darkens the starch. A clear zone round the growth is positive: amylase has digested it.',
    },
    note: ['microbio-1--bacterial-metabolism', 'STARCH HYDROLYSIS (amylase production)'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p23-0' },
    ],
  },
  {
    id: 'gelatin-hydrolysis', group: 'test', en: 'Gelatin hydrolysis', th: 'ทดสอบการย่อย gelatin',
    see: {
      th: 'ราดกรด HgCl2 แล้วเห็นวงใสรอบเชื้อคือบวก เพราะเชื้อสร้าง gelatinase',
      en: 'A clear zone round the growth after acid HgCl2 is positive: gelatinase was made.',
    },
    note: ['microbio-1--bacterial-metabolism', 'GELATIN HYDROLYSIS และ DIGESTION OF CASEIN'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p35-0' },
    ],
  },
  {
    id: 'casein-digestion', group: 'test', en: 'Casein digestion', th: 'ทดสอบการย่อย casein',
    see: {
      th: 'วุ้นนมขาวขุ่นใสเป็นวงรอบเชื้อคือบวก เพราะเชื้อสร้าง caseinase',
      en: 'A clear zone in the white milk agar is positive: caseinase was made.',
    },
    note: ['microbio-1--bacterial-metabolism', 'GELATIN HYDROLYSIS และ DIGESTION OF CASEIN'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p36-0' },
    ],
  },
  {
    id: 'lecithovitellin', group: 'test', en: 'Lecithovitellin test', th: 'Lecithovitellin test',
    see: {
      th: 'วงขุ่นทึบรอบโคโลนีบนวุ้นไข่แดงคือบวก เพราะ lecithinase ย่อย lecithin',
      en: 'An opaque zone round the colony on egg yolk agar is positive: lecithinase has split the lecithin.',
    },
    note: ['microbio-1--bacterial-metabolism', 'LIPID METABOLISM: LECITHOVITELLIN TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p42-0' },
    ],
  },
  {
    id: 'decarboxylase', group: 'test', en: 'Amino acid decarboxylase test', th: 'ทดสอบ decarboxylase',
    see: {
      th: 'หลอดที่เป็นสีม่วงคือบวก เชื้อตัดกรดอะมิโนจนเป็นด่าง สีเหลืองคือลบ',
      en: 'A purple tube is positive: the amino acid was cut and the broth turned alkaline. Yellow is negative.',
    },
    note: ['microbio-1--bacterial-metabolism', 'DECARBOXYLASE TEST (lysine, ornithine, arginine)'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p38-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p60-0' },
    ],
  },
  {
    id: 'indole', group: 'test', en: 'Indole test', th: 'Indole test',
    see: {
      th: "หยด Kovac's reagent แล้วมีชั้นสีแดงลอยอยู่ด้านบนคือบวก ชั้นสีเหลืองคือลบ",
      en: "A red layer on top after Kovac's reagent is positive, a yellow one negative.",
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'Indole Test'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p39-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p69-0' },
    ],
  },
  {
    id: 'hippurate', group: 'test', en: 'Hippurate hydrolysis', th: 'ทดสอบการย่อย hippurate',
    see: {
      th: 'หยด ninhydrin แล้วเป็นสีน้ำเงินม่วงคือบวก หลอดใสคือลบ',
      en: 'Purple blue after ninhydrin is positive, a clear tube negative.',
    },
    note: ['microbio-1--bacterial-metabolism', 'HIPPURATE HYDROLYSIS TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p40-0' },
    ],
  },
  {
    id: 'nitrate-reduction', group: 'test', en: 'Nitrate reduction test', th: 'ทดสอบการ reduce nitrate',
    see: {
      th: 'หยดน้ำยา A กับ B แล้วเป็นสีแดงคือบวก ถ้าสีไม่เปลี่ยนให้เติมผงสังกะสี ยังไม่แดงคือบวก แดงขึ้นมาคือลบ',
      en: 'Red after reagents A and B is positive. If nothing changes add zinc dust: still no red is positive, red now is negative.',
    },
    note: ['microbio-1--bacterial-metabolism', 'NITRATE REDUCTION TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p43-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p65-1' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p65-0' },
    ],
  },
  {
    id: 'urease', group: 'test', en: 'Urease test', th: 'Urease test',
    see: {
      th: 'เปลี่ยนเป็นสีชมพูคือบวก เชื้อย่อย urea ได้ ammonia ที่เป็นด่าง สีเหลืองเดิมคือลบ',
      en: 'Pink is positive: urea was split into ammonia, which is alkaline. Yellow is negative.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'UREASE TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p44-0' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p55-0' },
    ],
  },
  {
    id: 'catalase', group: 'test', en: 'Catalase test', th: 'Catalase test',
    see: {
      th: 'หยด H2O2 ลงบนเชื้อแล้วเกิดฟองแก๊สคือบวก',
      en: 'Bubbles after a drop of H2O2 on the bacteria are positive.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'CATALASE TEST'],
    pictures: [
      { at: 'microbes/pmc13807121-2-pos', size: [783, 549], mark: { th: 'ผลบวก', en: 'Positive' } },
      { at: 'microbes/pmc13807121-2-neg', size: [760, 549], mark: { th: 'ผลลบ', en: 'Negative' } },
      { at: 'microbio-1--bacterial-metabolism/p45-0' },
    ],
  },
  {
    id: 'coagulase', group: 'test', en: 'Coagulase test', th: 'Coagulase test',
    see: {
      th: 'บนสไลด์เชื้อเกาะกันเป็นเม็ด ในหลอดพลาสมาจับเป็นลิ่ม คือบวก',
      en: 'Clumps on the slide, or a clot of plasma in the tube, are positive.',
    },
    note: ['microbio-1--bacterial-metabolism', 'ตัวอย่างที่ 2: coagulase-positive staphylococci'],
    pictures: [
      { at: 'microbes/pmc13807121-3a', size: [990, 717], mark: { th: 'slide test\nบน: บวก\nล่าง: ลบ', en: 'Slide test\nTop: positive\nBottom: negative' } },
      { at: 'microbes/pmc13807121-3b', size: [539, 718], mark: { th: 'tube test\nซ้าย: บวก\nขวา: ลบ', en: 'Tube test\nLeft: positive\nRight: negative' } },
    ],
  },
  {
    id: 'oxidase', group: 'test', en: 'Oxidase test', th: 'Oxidase test',
    see: {
      th: 'ป้ายเชื้อลงบนกระดาษที่ชุบน้ำยา เป็นสีม่วงเข้มภายใน 5-10 วินาทีคือบวก',
      en: 'Rub the bacteria on paper soaked in the reagent: deep purple within 5-10 seconds is positive.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'OXIDASE TEST'],
    pictures: [
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p30-0' },
    ],
  },
  {
    id: 'motility', group: 'test', en: 'Motility test', th: 'ทดสอบการเคลื่อนที่',
    see: {
      th: 'เชื้อขึ้นกระจายออกจากรอยแทงคือเคลื่อนที่ได้ ขึ้นเฉพาะตามรอยแทงคือเคลื่อนที่ไม่ได้',
      en: 'Growth that spreads from the stab means motile, growth only along the stab means not.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'MOTILITY TEST'],
    pictures: [
      { at: 'microbio-1--bacterial-metabolism/p45-1' },
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p31-0' },
    ],
  },
  {
    id: 'macconkey', group: 'plate', en: 'MacConkey agar', th: 'MacConkey agar',
    see: {
      th: 'โคโลนีชมพูคือเชื้อที่หมัก lactose ได้ โคโลนีซีดคือเชื้อที่หมักไม่ได้',
      en: 'Pink colonies ferment lactose, pale ones do not.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'MacConkey agar'],
    pictures: [
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p15-1' },
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p23-1' },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p15-0', hard: true },
    ],
  },
  {
    id: 'streak-plate', group: 'plate', en: 'Streaked blood agar', th: 'การ streak บน blood agar',
    see: {
      th: 'ขีดต่อกันหลายช่วงให้เชื้อบางลงเรื่อย ๆ จนได้โคโลนีเดี่ยว โคโลนีหนึ่งมาจากแบคทีเรียหนึ่งเซลล์',
      en: 'Each run of strokes thins the bacteria out, until single colonies stand alone. One colony comes from one cell.',
    },
    note: ['microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide', 'Primary culture การ streak และการทำ pure culture'],
    pictures: [
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p25-0' },
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p26-0' },
    ],
  },
  {
    id: 'haemolysis', group: 'plate', en: 'Haemolysis on blood agar', th: 'Hemolysis บน blood agar',
    see: {
      th: 'วงใสรอบโคโลนีคือ beta ถ้าวงในใส วงนอกขุ่นกว่า คือ double hemolysis',
      en: 'A clear zone round the colony is beta haemolysis. A clear inner zone within a cloudier one is double haemolysis.',
    },
    note: ['microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide', 'Primary culture การ streak และการทำ pure culture'],
    pictures: [
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p28-2' },
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p26-1' },
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p27-1' },
    ],
  },
  {
    id: 'salmonella-colony', group: 'plate', en: 'Salmonella colonies', th: 'โคโลนี Salmonella',
    see: {
      th: 'โคโลนีมีจุดดำอยู่ตรงกลาง ขึ้นแน่นแล้วดำทั้งแถบ เพราะเชื้อสร้าง H2S',
      en: 'Colonies with a black centre, all black where they crowd: the bacteria make H2S.',
    },
    note: ['microbio-1--principle-of-bacterial-diagnosis-in-clinical', 'Macroscopic (colony) morphology'],
    pictures: [
      { at: 'microbes/pmc13746968-3', size: [1400, 1124], mark: { th: 'Salmonella Typhimurium บน XLD agar', en: 'Salmonella Typhimurium on XLD agar' } },
      { at: 'microbio-1--principle-of-bacterial-diagnosis-in-clinical/p19-0', mark: { th: 'Salmonella Enteritidis', en: 'Salmonella Enteritidis' } },
    ],
  },
  {
    id: 'mucoid-colony', group: 'plate', en: 'Mucoid colonies', th: 'โคโลนีแบบ mucoid',
    see: {
      th: 'โคโลนีฉ่ำเยิ้มและไหลรวมกัน เพราะเชื้อมี capsule',
      en: 'Wet colonies that run into each other: the bacteria carry a capsule.',
    },
    note: ['microbio-1--bacterial-physiology-and-taxonomy', 'Capsule'],
    pictures: [
      { at: 'microbio-1--bacterial-physiology-and-taxonomy/p27-1' },
    ],
  },
  {
    id: 'disk-diffusion', group: 'plate', en: 'Disk diffusion (Kirby-Bauer)', th: 'Disk diffusion (Kirby-Bauer)',
    see: {
      th: 'วงใสรอบแผ่นยาคือที่ที่เชื้อขึ้นไม่ได้ วัดเส้นผ่านศูนย์กลางแล้วเทียบกับตาราง breakpoint',
      en: 'No growth in the clear zone round a disk. Measure its diameter and compare it with the breakpoint table.',
    },
    note: ['microbio-1--antimicrobial-resistance', 'Disk diffusion test: หลักการและวิธีทำ'],
    pictures: [
      { at: 'microbio-1--antimicrobial-resistance/p12-2' },
      { at: 'microbio-1--antimicrobial-resistance/p11-1' },
    ],
  },
  {
    id: 'etest', group: 'plate', en: 'Gradient strip (Etest)', th: 'Etest',
    see: {
      th: 'แถบยาไล่ความเข้มข้น วงใสเป็นรูปหยดน้ำรอบแถบ',
      en: 'A strip with a gradient of the drug, and a clear zone shaped like a drop round it.',
    },
    note: ['microbio-1--antimicrobial-resistance', 'Antimicrobial gradient technique (Etest)'],
    pictures: [
      { at: 'microbio-1--antimicrobial-resistance/p15-1' },
      { at: 'microbio-1--antimicrobial-resistance/p15-2' },
    ],
  },
  {
    id: 'agar-dilution', group: 'plate', en: 'Agar dilution', th: 'Agar dilution',
    see: {
      th: 'แต้มเชื้อหลายตัวลงบนวุ้นที่ผสมยาไว้ จุดที่ขึ้นคือเชื้อที่ทนความเข้มข้นนั้นได้',
      en: 'Many isolates spotted on agar that holds the drug. Those that grow withstand that concentration.',
    },
    note: ['microbio-1--antimicrobial-resistance', 'Broth microdilution และ agar dilution'],
    pictures: [
      { at: 'microbio-1--antimicrobial-resistance/p14-0' },
    ],
  },
  {
    id: 'gram-negative-rods', group: 'bacteria', en: 'Gram-negative rods', th: 'แบคทีเรียแกรมลบรูปแท่ง',
    see: {
      th: 'แท่งสั้นติดสีแดงชมพู',
      en: 'Short rods, stained pinkish red.',
    },
    note: ['microbio-1--bacterial-physiology-and-taxonomy', 'ย้อมสีเพื่อ identification เป็น simple diagnostic technique'],
    pictures: [
      { at: 'microbio-1--bacterial-physiology-and-taxonomy/p7-0', stain: 'Gram' },
    ],
  },
  {
    id: 'gram-positive-cocci', group: 'bacteria', en: 'Gram-positive cocci', th: 'แบคทีเรียแกรมบวกรูปกลม',
    see: {
      th: 'เม็ดกลมติดสีม่วง เกาะกันเป็นกลุ่ม',
      en: 'Round cells, stained purple, lying in clusters.',
    },
    note: ['microbio-1--bacterial-physiology-and-taxonomy', 'ย้อมสีเพื่อ identification เป็น simple diagnostic technique'],
    pictures: [
      { at: 'microbes/pmc13807121-1', size: [1272, 1255], stain: 'Gram', mark: { th: 'Staphylococcus กำลังขยาย 1,000 เท่า', en: 'Staphylococcus at 1,000 times' } },
      { at: 'microbio-1--exercise-2-sample-collection-bacterial-isolation-primary-ide/p36-1', stain: 'Gram' },
    ],
  },
  {
    id: 'rods-in-chains', group: 'bacteria', en: 'Rods in chains', th: 'แบคทีเรียรูปแท่งต่อกันเป็นสาย',
    see: {
      th: 'แท่งยาวต่อหัวท้ายกันเป็นสายยาว',
      en: 'Long rods joined end to end in long chains.',
    },
    note: ['microbio-1--bacterial-physiology-and-taxonomy', 'รูปร่างและการเรียงตัวของแบคทีเรีย'],
    pictures: [
      { at: 'microbio-1--bacterial-physiology-and-taxonomy/p4-0' },
    ],
  },
  {
    id: 'spore-stain', group: 'bacteria', en: 'Spore stain', th: 'ย้อมสปอร์',
    see: {
      th: 'สปอร์ติดสีเขียว ตัวเซลล์ติดสีแดง',
      en: 'Spores take the green, the cells the red.',
    },
    note: ['microbio-1--bacterial-physiology-and-taxonomy', 'Spore stain (Schaeffer-Fulton stain)'],
    pictures: [
      { at: 'microbio-1--bacterial-physiology-and-taxonomy/p40-0', stain: 'Schaeffer-Fulton' },
    ],
  },
  {
    id: 'nocardia', group: 'bacteria', en: 'Nocardia', th: 'Nocardia',
    see: {
      th: 'เส้นสายบางแตกแขนง แกรมบวก ติดสีทนกรดบางส่วน โคโลนีแห้ง ขรุขระ สีส้ม',
      en: 'Thin branching filaments, Gram-positive and partly acid-fast. The colony is dry, wrinkled and orange.',
    },
    note: ['microbio-1--higher-bacteria', 'Nocardia sp.'],
    pictures: [
      { at: 'microbio-1--higher-bacteria/p14-2', stain: 'Acid-fast' },
      { at: 'microbio-1--higher-bacteria/p14-1', stain: 'Gram' },
      { at: 'microbio-1--higher-bacteria/p16-2' },
      { at: 'microbio-1--higher-bacteria/p14-0' },
    ],
  },
  {
    id: 'streptomyces', group: 'bacteria', en: 'Streptomyces', th: 'Streptomyces',
    see: {
      th: 'โคโลนีแห้งเป็นก้อน สีครีมถึงน้ำตาล',
      en: 'Dry, heaped colonies, cream to brown.',
    },
    note: ['microbio-1--higher-bacteria', 'Streptomyces sp.'],
    pictures: [
      { at: 'microbio-1--higher-bacteria/p17-0' },
    ],
  },
  {
    id: 'actinomyces-bovis', group: 'bacteria', en: 'Actinomyces bovis', th: 'Actinomyces bovis',
    see: {
      th: 'ก้อนเชื้อสีม่วงอ่อน ขอบสีชมพูเข้มเป็นแฉก อยู่กลางเซลล์อักเสบ',
      en: 'A pale purple clump of bacteria with a deep pink, spiky edge, amid inflammatory cells.',
    },
    note: ['microbio-1--higher-bacteria', 'Actinomyces bovis'],
    pictures: [
      { at: 'microbio-1--higher-bacteria/p18-0', stain: 'H&E' },
    ],
  },
  {
    id: 'dermatophilus', group: 'bacteria', en: 'Dermatophilus congolensis', th: 'Dermatophilus congolensis',
    see: {
      th: 'ใต้กล้องเป็นสายที่แบ่งตัวเป็นเม็ดกลมเรียงกัน ที่ผิวหนังเป็นสะเก็ดหลุดมากับกระจุกขน',
      en: 'Under the microscope, filaments that split into rows of round cells. On the skin, crusts that come away with a tuft of hair.',
    },
    note: ['microbio-1--higher-bacteria', 'Dermatophilus congolensis'],
    pictures: [
      { at: 'microbio-1--higher-bacteria/p22-0' },
      { at: 'microbio-1--higher-bacteria/p23-1', under: ['microbio-1--higher-bacteria', 'รอยโรคของ Dermatophilus'] },
      { at: 'microbio-1--higher-bacteria/p23-0', under: ['microbio-1--higher-bacteria', 'รอยโรคของ Dermatophilus'] },
    ],
  },
  {
    id: 'saprolegnia', group: 'fungi', en: 'Saprolegnia', th: 'Saprolegnia',
    see: {
      th: 'เส้นใยฟูขาวเหมือนสำลี ขึ้นที่ครีบ ผิวหนัง หรือไข่ปลา',
      en: 'White fluff like cotton on the fins, the skin or the eggs of a fish.',
    },
    note: ['microbio-1--aquatic-fungi', 'Clinical signs ของ Saprolegniasis'],
    pictures: [
      { at: 'microbio-1--aquatic-fungi/p14-1' },
      { at: 'microbio-1--aquatic-fungi/p15-0' },
    ],
  },
  {
    id: 'pythium', group: 'fungi', en: 'Pythium insidiosum', th: 'Pythium insidiosum',
    see: {
      th: 'โคโลนีสีขาวแผ่เป็นรัศมี ใต้กล้องเป็นเส้นใยแตกแขนง',
      en: 'A white colony spreading in rays, and branching hyphae under the microscope.',
    },
    note: ['microbio-1--aquatic-fungi', 'ลักษณะของ Pythium insidiosum ในห้องปฏิบัติการ'],
    pictures: [
      { at: 'microbio-1--aquatic-fungi/p18-2' },
      { at: 'microbio-1--aquatic-fungi/p29-1', under: ['microbio-1--aquatic-fungi', 'Pythiosis ในคน'] },
    ],
  },
  {
    id: 'kunkers', group: 'fungi', en: 'Kunkers', th: 'Kunkers',
    see: {
      th: 'ก้อนแข็งคล้ายปะการังจากแผล pythiosis ข้างในเป็นเนื้อตาย eosinophil และเส้นใย',
      en: 'Hard lumps like coral from a pythiosis wound: dead tissue, eosinophils and hyphae.',
    },
    note: ['microbio-1--aquatic-fungi', 'Cutaneous pythiosis และ kunkers'],
    pictures: [
      { at: 'microbio-1--aquatic-fungi/p21-2' },
      { at: 'microbio-1--aquatic-fungi/p22-2' },
      { at: 'microbio-1--aquatic-fungi/p23-0' },
    ],
  },
  {
    id: 'prototheca', group: 'fungi', en: 'Prototheca', th: 'Prototheca',
    see: {
      th: 'เซลล์สาหร่ายรูปกลมหลายขนาด ผนังบาง ข้างในเป็นเม็ด',
      en: 'Round cells of an alga in many sizes, thin-walled and grainy inside.',
    },
    note: ['microbio-1--aquatic-fungi', 'Protothecosis: โรคจาก green alga'],
    pictures: [
      { at: 'microbio-1--aquatic-fungi/p32-0' },
      { at: 'microbio-1--aquatic-fungi/p36-1', under: ['microbio-1--aquatic-fungi', 'Feline protothecosis'] },
      { at: 'microbio-1--aquatic-fungi/p33-2', hard: true, under: ['microbio-1--aquatic-fungi', 'Canine protothecosis: อาการและรอยโรค'] },
    ],
  },
  {
    id: 'sporangium', group: 'fungi', en: 'Sporangium of Zygomycota', th: 'Sporangium ของ Zygomycota',
    see: {
      th: 'กระเปาะกลมเต็มไปด้วยสปอร์ ปลายก้านที่โป่งอยู่ข้างในคือ columella',
      en: 'A round sac full of spores. The swollen end of the stalk inside it is the columella.',
    },
    note: ['microbio-1--fungal-culture-and-identification-lab', 'Identification: กลุ่ม Zygomycota'],
    pictures: [
      { at: 'microbio-1--fungal-culture-and-identification-lab/p5-0' },
    ],
  },
  {
    id: 'aspergillus', group: 'fungi', en: 'Aspergillus', th: 'Aspergillus',
    see: {
      th: 'ปลายก้านโป่งเป็น vesicle มีสปอร์เรียงออกเป็นสายรอบหัว',
      en: 'The stalk ends in a swollen vesicle, with chains of spores all round it.',
    },
    note: ['microbio-1--fungal-culture-and-identification-lab', 'Aspergillus series'],
    pictures: [
      { at: 'microbio-1--fungal-disease-and-classification-lect1/p24-2' },
      { at: 'microbio-1--fungal-culture-and-identification-lab/p6-1' },
    ],
  },
  {
    id: 'helminthosporium', group: 'fungi', en: 'Helminthosporium', th: 'Helminthosporium',
    see: {
      th: 'สปอร์ใหญ่สีน้ำตาลรูปไส้กรอก มีผนังกั้นเป็นช่อง ๆ',
      en: 'Large brown spores shaped like sausages, divided by cross walls.',
    },
    note: ['microbio-1--fungal-culture-and-identification-lab', 'Penicillium และเชื้อราอื่นในหน้าเดียวกัน'],
    pictures: [
      { at: 'microbio-1--fungal-culture-and-identification-lab/p7-0' },
    ],
  },
  {
    id: 'dimorphic-fungus', group: 'fungi', en: 'Dimorphic fungus', th: 'เชื้อราสองรูป (dimorphic)',
    see: {
      th: 'ที่ 25 °C เป็นเส้นใย ที่ 37 °C เป็นยีสต์',
      en: 'Threads at 25 °C, yeast at 37 °C.',
    },
    note: ['microbio-1--fungal-disease-and-classification-lect1', 'Fungal biology and physiology ที่เกี่ยวกับการเกิดโรค'],
    pictures: [
      { at: 'microbio-1--fungal-disease-and-classification-lect1/p9-1' },
    ],
  },
  {
    id: 'mould-colony', group: 'fungi', en: 'Mould colonies', th: 'โคโลนีราบนวุ้น',
    see: {
      th: 'โคโลนีฟูเป็นวงซ้อน ขอบขาว ใหญ่กว่าโคโลนีแบคทีเรียมาก',
      en: 'Fluffy colonies in rings with a white edge, far larger than those of bacteria.',
    },
    note: ['microbio-1--fungal-culture-and-identification-lab', 'Principle of fungal culture และสูตร SDA'],
    pictures: [
      { at: 'microbio-1--fungal-culture-and-identification-lab/p2-0' },
    ],
  },
  {
    id: 'cell-monolayer', group: 'virus', en: 'Healthy cell monolayer', th: 'เซลล์เพาะเลี้ยงปกติ',
    see: {
      th: 'เซลล์ยาวเรียงชิดกันเต็มผิวเป็นชั้นเดียว ไม่มีช่องว่าง',
      en: 'Long cells lie side by side in a single full layer, with no gaps.',
    },
    note: ['microbio-1--virus-isolation-in-cell-culture', 'Cell monolayer และ contact inhibition'],
    pictures: [
      { at: 'microbio-1--virus-isolation-in-cell-culture/p13-0', under: ['microbio-1--virus-isolation-in-cell-culture', 'Round CPE ตามเวลาหลัง inoculation'] },
      { at: 'microbio-1--virus-isolation-in-cell-culture/p6-0' },
    ],
  },
  {
    id: 'round-cpe', group: 'virus', en: 'Round CPE', th: 'CPE แบบเซลล์กลม',
    see: {
      th: 'เซลล์ที่ติดเชื้อหดกลมและหลุดจากผิว ยิ่งนานยิ่งมาก',
      en: 'Infected cells shrink, round up and come off, more with every hour.',
    },
    note: ['microbio-1--virus-isolation-in-cell-culture', 'Round CPE ตามเวลาหลัง inoculation'],
    pictures: [
      { at: 'microbio-1--virus-isolation-in-cell-culture/p13-2' },
      { at: 'microbio-1--virus-isolation-in-cell-culture/p13-1', hard: true },
    ],
  },
  {
    id: 'fleece-pulling-cpe', group: 'virus', en: 'Fleece-pulling CPE (FHV-1)', th: 'CPE แบบ fleece-pulling (FHV-1)',
    see: {
      th: 'เซลล์หดรั้งกันเป็นขอบหนารอบรูโหว่',
      en: 'Cells draw back to a thick rim round a hole.',
    },
    note: ['microbio-1--virus-isolation-in-cell-culture', 'ตัวอย่าง CPE ที่มีชื่อเรียกเฉพาะ: FHV-1'],
    pictures: [
      { at: 'microbio-1--virus-isolation-in-cell-culture/p16-0' },
    ],
  },
  {
    id: 'syncytium', group: 'virus', en: 'Syncytium', th: 'Syncytium',
    see: {
      th: 'หลายเซลล์รวมเป็นเซลล์ยักษ์เซลล์เดียวที่มีนิวเคลียสหลายอัน',
      en: 'Many cells fused into one giant cell with many nuclei.',
    },
    note: ['microbio-1--virus-isolation-in-cell-culture', 'CPE แบบ syncytial formation'],
    pictures: [
      { at: 'microbio-1--viral-diagnosis/p27-2' },
      { at: 'microbio-1--virus-isolation-in-cell-culture/p17-2' },
      { at: 'microbio-1--virus-isolation-in-cell-culture/p17-1' },
      { at: 'microbio-1--viral-diagnosis/p27-1', hard: true },
    ],
  },
  {
    id: 'cowdry-a', group: 'virus', en: 'Cowdry type A inclusion', th: 'Cowdry type A inclusion',
    see: {
      th: 'ก้อนเดียวใหญ่อยู่ในนิวเคลียส มีวงใสล้อม พบใน herpesvirus',
      en: 'One large body inside the nucleus with a clear halo, seen with herpesviruses.',
    },
    note: ['microbio-1--virus-isolation-in-cell-culture', 'CPE แบบ inclusion body และตัวอย่างที่ต้องจำ'],
    pictures: [
      { at: 'microbio-1--virus-isolation-in-cell-culture/p18-0', stain: 'H&E' },
    ],
  },
  {
    id: 'negri-body', group: 'virus', en: 'Negri body', th: 'Negri body',
    see: {
      th: 'ก้อนกลมสีชมพูแดงใน cytoplasm ของเซลล์ประสาท พบใน rabies',
      en: 'A round pinkish red body in the cytoplasm of a neuron, seen in rabies.',
    },
    note: ['microbio-1--virus-isolation-in-cell-culture', 'CPE แบบ inclusion body และตัวอย่างที่ต้องจำ'],
    pictures: [
      { at: 'microbio-1--virus-isolation-in-cell-culture/p18-1' },
      { at: 'microbio-1--viral-ag-detection/p10-0', stain: 'H&E', under: ['microbio-1--viral-ag-detection', 'H&E vs. IHC vs. FA'] },
    ],
  },
  {
    id: 'immunofluorescence', group: 'virus', en: 'Immunofluorescence (FA)', th: 'Immunofluorescence (FA)',
    see: {
      th: 'แอนติเจนของไวรัสเรืองแสงสีเขียวบนพื้นมืด',
      en: 'The antigen of the virus glows green on a dark field.',
    },
    note: ['microbio-1--viral-diagnosis', 'Immunofluorescent antibody (FA) staining'],
    pictures: [
      { at: 'microbio-1--viral-diagnosis/p9-0' },
      { at: 'microbio-1--viral-diagnosis/p32-0' },
      { at: 'microbio-1--viral-ag-detection/p10-1' },
    ],
  },
  {
    id: 'immunohistochemistry', group: 'virus', en: 'Immunohistochemistry (IHC)', th: 'Immunohistochemistry (IHC)',
    see: {
      th: 'แอนติเจนของไวรัสติดสีน้ำตาล ดูได้ด้วยกล้องธรรมดา',
      en: 'The antigen of the virus is stained brown and seen with a plain light microscope.',
    },
    note: ['microbio-1--viral-diagnosis', 'Immunohistochemical / immunocytochemical (IHC/ICC) staining'],
    pictures: [
      { at: 'microbio-1--viral-diagnosis/p10-0' },
      { at: 'microbio-1--viral-diagnosis/p10-1' },
      { at: 'microbio-1--viral-diagnosis/p32-1' },
    ],
  },
  {
    id: 'agid', group: 'virus', en: 'Agar gel immunodiffusion (AGID)', th: 'AGID',
    see: {
      th: 'เส้นตะกอนสีขาวระหว่างหลุม antigen ตรงกลางกับหลุมซีรัมคือมีแอนติบอดี',
      en: 'A white line between the antigen well in the middle and a serum well means antibody is there.',
    },
    note: ['microbio-1--viral-diagnosis', 'Agar gel immunodiffusion assay (AGID)'],
    pictures: [
      { at: 'microbio-1--viral-diagnosis/p40-0' },
    ],
  },
  {
    id: 'haemorrhagic-embryo', group: 'virus', en: 'Haemorrhagic embryos', th: 'ตัวอ่อนไก่ที่มีเลือดออก',
    see: {
      th: 'ตัวอ่อนแดงช้ำทั้งตัว เทียบกับตัวซีดทางซ้ายสุด',
      en: 'Embryos red with blood throughout, beside the pale one on the far left.',
    },
    note: ['microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout', 'Recognition of virus-infected eggs'],
    pictures: [
      { at: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout/p18-1' },
    ],
  },
  {
    id: 'stunted-embryo', group: 'virus', en: 'Stunted embryos', th: 'ตัวอ่อนไก่ที่แคระ',
    see: {
      th: 'ตัวเล็กหรือขดเป็นก้อน เทียบกับตัวปกติ',
      en: 'Small or curled into a ball, beside normal ones.',
    },
    note: ['microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout', 'Recognition of virus-infected eggs'],
    pictures: [
      { at: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout/p21-1' },
      { at: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout/p19-0' },
    ],
  },
  {
    id: 'pock', group: 'virus', en: 'Pocks on the chorioallantoic membrane', th: 'Pock บน chorioallantoic membrane',
    see: {
      th: 'จุดขาวนูนกระจายบนเยื่อ แต่ละจุดคือที่ที่ไวรัสขึ้น',
      en: 'White raised spots over the membrane, each one a place where the virus grew.',
    },
    note: ['microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout', 'Recognition of virus-infected eggs'],
    pictures: [
      { at: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout/p21-0' },
      { at: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout/p20-1' },
      { at: 'microbio-1--lab-virus-isolation-propagation-embryonated-egg-handout/p20-0', hard: true },
    ],
  },
  {
    id: 'giardia-cyst', group: 'gut', en: 'Giardia cysts', th: 'ซีสต์ของ Giardia',
    see: {
      th: 'รูปไข่เล็ก ข้างในมี trophozoite ที่ยังไม่แยกตัวสองตัว เห็นเป็นเส้นตามยาว',
      en: 'Small and oval. Two trophozoites not yet parted lie inside, seen as lines along it.',
    },
    note: ['parasit-1--lect-7-part-1-mucosoflagellates', 'Giardia: morphology ของ cyst'],
    pictures: [
      { at: 'parasit-1--lect-7-part-1-mucosoflagellates/p7-2', stain: 'Iodine' },
      { at: 'parasit-1--lect-7-part-1-mucosoflagellates/p7-0' },
    ],
  },
  {
    id: 'trichomonad', group: 'gut', en: 'Trichomonad', th: 'Trichomonad',
    see: {
      th: 'รูปลูกแพร์ มี flagella ด้านหน้าหลายเส้น กับอีกเส้นที่ยึดกับตัวเป็น undulating membrane',
      en: 'Shaped like a pear, with several flagella in front and one bound to the body as an undulating membrane.',
    },
    note: ['parasit-1--lect-7-part-1-mucosoflagellates', 'Trichomonads: species และจำนวน flagella'],
    pictures: [
      { at: 'parasit-1--lect-7-part-1-mucosoflagellates/p9-2', stain: 'SEM' },
      { at: 'parasit-1--lect-7-part-1-mucosoflagellates/p18-1', stain: 'SEM' },
    ],
  },
  {
    id: 'balantidium', group: 'gut', en: 'Balantidium coli trophozoite', th: 'Trophozoite ของ Balantidium coli',
    see: {
      th: 'ตัวรูปไข่ใหญ่ มี cilia สั้นรอบตัว macronucleus รูปไต',
      en: 'A large oval body with short cilia all round and a kidney-shaped macronucleus.',
    },
    note: ['parasit-1--lect-8-amoeba-histomonas-balantidium-final', 'Trophozoite ของ Balantidium coli'],
    pictures: [
      { at: 'parasit-1--lect-8-amoeba-histomonas-balantidium-final/p16-1' },
      { at: 'parasit-1--lect-8-amoeba-histomonas-balantidium-final/p16-0' },
      { at: 'parasit-1--lect-8-amoeba-histomonas-balantidium-final/p15-2' },
      { at: 'parasit-1--lect-8-amoeba-histomonas-balantidium-final/p16-2' },
    ],
  },
  {
    id: 'cystoisospora', group: 'gut', en: 'Cystoisospora suis', th: 'Cystoisospora suis',
    see: {
      th: 'Oocyst ที่แบ่งเป็นสองเซลล์ พบในลูกสุกรที่ถ่ายเหลว',
      en: 'An oocyst divided into two cells, from piglets with diarrhoea.',
    },
    note: ['parasit-1--lect-9-1-enteric-and-tissue-apicomplexa', 'Oocyst ของ C. suis: hazy body'],
    pictures: [
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p17-2' },
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p17-0' },
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p17-1' },
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p18-0', stain: 'H&E', hard: true, under: ['parasit-1--lect-9-1-enteric-and-tissue-apicomplexa', 'Histopathology และสรุปการวินิจฉัย C. suis'] },
    ],
  },
  {
    id: 'cryptosporidium', group: 'gut', en: 'Cryptosporidium oocysts', th: 'Oocyst ของ Cryptosporidium',
    see: {
      th: 'Oocyst เล็กมากเพียง 3-5 ไมโครเมตร มี 4 sporozoites โดยไม่มี sporocyst',
      en: 'Oocysts of only 3-5 micrometres, with 4 sporozoites and no sporocyst.',
    },
    note: ['parasit-1--lect-9-1-enteric-and-tissue-apicomplexa', 'Dx: Cryptosporidium'],
    pictures: [
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p23-0' },
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p23-1' },
    ],
  },
  {
    id: 'toxoplasma-tachyzoites', group: 'gut', en: 'Toxoplasma tachyzoites', th: 'Tachyzoite ของ Toxoplasma',
    see: {
      th: 'ตัวรูปเสี้ยวจันทร์อัดกันเป็นกลุ่มในเซลล์ พบในระยะเฉียบพลัน',
      en: 'Crescents packed in groups inside a cell, seen in acute infection.',
    },
    note: ['parasit-1--lect-9-1-enteric-and-tissue-apicomplexa', 'T. gondii: biology และกลไกการรุกเข้าเซลล์'],
    pictures: [
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p28-1' },
    ],
  },
  {
    id: 'toxoplasma-cyst', group: 'gut', en: 'Toxoplasma tissue cyst', th: 'Tissue cyst ของ Toxoplasma',
    see: {
      th: 'ถุงกลมผนังบางเต็มไปด้วย bradyzoite พบในระยะเรื้อรัง',
      en: 'A round, thin-walled sac full of bradyzoites, seen in chronic infection.',
    },
    note: ['parasit-1--lect-9-1-enteric-and-tissue-apicomplexa', 'T. gondii: clinical importance และสมดุลภูมิคุ้มกัน'],
    pictures: [
      { at: 'parasit-1--lect-9-1-enteric-and-tissue-apicomplexa/p29-1', stain: 'H&E' },
    ],
  },
  {
    id: 'trypanosoma', group: 'haemo', en: 'Trypanosoma trypomastigotes', th: 'Trypomastigote ของ Trypanosoma',
    see: {
      th: 'ตัวยาวคดเคี้ยวอยู่นอกเม็ดเลือดแดง มี undulating membrane กับ flagellum เส้นเดียว',
      en: 'Long wavy bodies outside the red cells, with an undulating membrane and one flagellum.',
    },
    note: ['parasit-1--lect-7-part-2-hemoflagellates', 'Morphology ของ Trypanosoma'],
    pictures: [
      { at: 'parasit-1--lect-7-part-2-hemoflagellates/p2-0' },
      { at: 'parasit-1--lect-7-part-2-hemoflagellates/p10-1' },
      { at: 'parasit-1--lect-12-2-diagnostic-techniques/p12-0', named: true, under: ['parasit-1--lect-12-2-diagnostic-techniques', 'Trypanosoma cruzi กับ Trypanosoma brucei'] },
    ],
  },
  {
    id: 'leishmania', group: 'haemo', en: 'Leishmania amastigotes', th: 'Amastigote ของ Leishmania',
    see: {
      th: 'จุดกลมเล็ก 2-4 ไมโครเมตรรอบนิวเคลียสของ macrophage แต่ละตัวมีนิวเคลียสกับ kinetoplast',
      en: 'Small round bodies of 2-4 micrometres round the nucleus of a macrophage, each with a nucleus and a kinetoplast.',
    },
    note: ['parasit-1--lect-7-part-2-hemoflagellates', 'Developmental stages ของ Leishmania'],
    pictures: [
      { at: 'parasit-1--lect-7-part-2-hemoflagellates/p12-0' },
    ],
  },
  {
    id: 'haemoproteus', group: 'haemo', en: 'Haemoproteus gametocytes', th: 'Gametocyte ของ Haemoproteus',
    see: {
      th: 'ตัวยาวโค้งโอบนิวเคลียสของเม็ดเลือดแดงนก มีเม็ดสีเข้มข้างใน ในเลือดพบเฉพาะระยะนี้',
      en: 'A long curved body round the nucleus of a bird red cell, with dark pigment. Only this stage is found in blood.',
    },
    note: ['parasit-1--lect-9-2-blood-apicomplexa', 'Haemoproteus: ลักษณะและ host'],
    pictures: [
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p20-2' },
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p21-2' },
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p22-1' },
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p22-0' },
    ],
  },
  {
    id: 'leucocytozoon', group: 'haemo', en: 'Leucocytozoon', th: 'Leucocytozoon',
    see: {
      th: 'Gametocyte ใหญ่จนเม็ดเลือดเสียรูป บางชนิดปลายเรียวยาวสองข้าง และไม่มี pigment',
      en: 'A gametocyte so large that the blood cell loses its shape, in some species drawn out at both ends. No pigment.',
    },
    note: ['parasit-1--lect-9-2-blood-apicomplexa', 'Leucocytozoon: species และลักษณะร่วมของสกุล'],
    pictures: [
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p15-2' },
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p19-0', hard: true, under: ['parasit-1--lect-9-2-blood-apicomplexa', 'L. caulleryi pathogenesis และข้อมูลของ L. sabrazesi'] },
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p17-1', stain: 'H&E', hard: true, under: ['parasit-1--lect-9-2-blood-apicomplexa', 'Leucocytozoon: ระยะในเลือดและใน vector รวมถึง epidemiology'] },
    ],
  },
  {
    id: 'hepatocystis', group: 'haemo', en: 'Hepatocystis gametocytes', th: 'Gametocyte ของ Hepatocystis',
    see: {
      th: 'Gametocyte กลมโตเต็มเม็ดเลือดแดงที่ไม่มีนิวเคลียส',
      en: 'A round gametocyte that fills a red cell without a nucleus.',
    },
    note: ['parasit-1--lect-9-2-blood-apicomplexa', 'สไลด์เทียบ gametocyte สี่สกุล'],
    pictures: [
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p23-0' },
    ],
  },
  {
    id: 'ehrlichia-canis', group: 'haemo', en: 'Ehrlichia canis morula', th: 'Morula ของ Ehrlichia canis',
    see: {
      th: 'ก้อนม่วงใน cytoplasm ของ monocyte สุนัข ข้างนิวเคลียส',
      en: 'A purple cluster in the cytoplasm of a canine monocyte, beside the nucleus.',
    },
    note: ['parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma', 'Ehrlichiosis — ชื่อเรียก เชื้อ และ vector'],
    pictures: [
      { at: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma/p5-1' },
      { at: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma/p11-1', hard: true, under: ['parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma', 'สไลด์ภาพท้ายเด็ค'] },
    ],
  },
  {
    id: 'anaplasma-marginale', group: 'haemo', en: 'Anaplasma marginale', th: 'Anaplasma marginale',
    see: {
      th: 'จุดเข้มเล็กที่ขอบในของเม็ดเลือดแดงโค ซูมดูใกล้ ๆ จึงเห็น',
      en: 'A small dark dot at the inner edge of a bovine red cell. Zoom in to see it.',
    },
    note: ['parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma', 'สไลด์ภาพท้ายเด็ค'],
    pictures: [
      { at: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma/p11-0' },
      { at: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma/p10-0', under: ['parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma', 'รายการปฏิบัติการ (Lab)'] },
    ],
  },
  {
    id: 'haemotropic-mycoplasma', group: 'haemo', en: 'Haemotropic Mycoplasma', th: 'Mycoplasma บนเม็ดเลือดแดง',
    see: {
      th: 'จุดเล็กเกาะบนผิวและขอบของเม็ดเลือดแดงแมว',
      en: 'Tiny dots on the surface and the edge of feline red cells.',
    },
    note: ['parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma', 'ลักษณะของ Mycoplasma และสไลด์ภาพกล้องจุลทรรศน์'],
    pictures: [
      { at: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma/p8-0', stain: 'Wright-Giemsa' },
      { at: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma/p11-2', under: ['parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma', 'สไลด์ภาพท้ายเด็ค'] },
      { at: 'parasit-1--lect-10-1-rickettsia-and-hemotrophic-mycoplasma/p8-2', stain: 'SEM' },
    ],
  },
  {
    id: 'blood-films', group: 'haemo', en: 'Thin and thick blood films', th: 'ฟิล์มเลือดบางกับหนา',
    see: {
      th: 'ฟิล์มบางเห็นรูปร่างเม็ดเลือดครบ ฟิล์มหนาเม็ดเลือดแดงแตกหมด เหลือเม็ดเลือดขาวกับเชื้อ',
      en: 'A thin film keeps the shape of the cells. In a thick one the red cells have burst, and white cells and parasites are left.',
    },
    note: ['parasit-1--lect-12-2-diagnostic-techniques', 'Thin blood smear กับ thick blood smear'],
    pictures: [
      { at: 'parasit-1--lect-12-2-diagnostic-techniques/p11-0', named: true },
      { at: 'parasit-1--lect-9-2-blood-apicomplexa/p5-0', hard: true, under: ['parasit-1--lect-9-2-blood-apicomplexa', 'Thick blood smear และ vectors ของ malaria'] },
    ],
  },
];
