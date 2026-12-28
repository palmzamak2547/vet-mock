// The empty sheets of src/data/drawing-sheets.js, each as the size and the HTML of its paper. The words are set in the
// site's own letters by scripts/drawing-sheets.mjs. `say` picks the Thai or the English of a word; `ink` draws a specimen of the Atlas for a sheet that shows one.
const SOFT = '#5c4f3d', LINE = '#b9ab8e', HAIR = '#ddd2ba', TINT = '#f6f0e3';

const blanks = (names) => `<div style="display:flex;gap:28px">${names.map(([name, share]) => `<div style="flex:${share};border-bottom:2px solid ${LINE};padding:0 2px 34px;color:${SOFT}">${name}</div>`).join('')}</div>`;
const head = (title, note, names) => `<div style="padding:34px 44px 0"><div style="display:flex;align-items:baseline;gap:20px;margin-bottom:16px"><b style="font-size:34px;font-weight:600">${title}</b><span style="color:${SOFT}">${note}</span></div>${blanks(names)}</div>`;

/** 25 mm a second and 10 mm a millivolt: a small square is 0.04 s by 0.1 mV, a large one 0.2 s by 0.5 mV. */
function ecg({ say }) {
  const mm = 8, across = 190, down = 110, x0 = 40, y0 = 176, W = across * mm, H = down * mm, lines = [];
  for (let i = 0; i <= across; i += 1) lines.push(`<path d="M${i * mm} 0V${H}" stroke="${i % 5 ? '#f7dcd8' : '#e6a49c'}" stroke-width="${i % 5 ? 1 : 2}"/>`);
  for (let i = 0; i <= down; i += 1) lines.push(`<path d="M0 ${i * mm}H${W}" stroke="${i % 5 ? '#f7dcd8' : '#e6a49c'}" stroke-width="${i % 5 ? 1 : 2}"/>`);
  lines.sort((a, b) => a.includes('#e6a49c') - b.includes('#e6a49c'));
  // One mark a second along the top, and the 1 mV step a machine writes before each lead.
  const seconds = Array.from({ length: Math.floor(across / 25) + 1 }, (_, s) => `<path d="M${s * 25 * mm} -14V0" stroke="${SOFT}" stroke-width="3"/><text x="${s * 25 * mm + (s ? 0 : 2)}" y="-22" text-anchor="${s ? 'middle' : 'start'}">${s} s</text>`);
  const leads = ['I', 'II', 'III'].map((lead, i) => { const y = (20 + i * 35) * mm; return `<path d="M${2 * mm} ${y}h${mm}v${-10 * mm}h${5 * mm}v${10 * mm}h${mm}" fill="none" stroke="${SOFT}" stroke-width="3"/><text x="${11 * mm}" y="${y - 6 * mm}" font-weight="600" style="font-size:30px;fill:#2b2419">${lead}</text>`; });
  const boxes = ['Rate', 'Rhythm', 'P', 'PR', 'QRS', 'QT'].map((name) => `<div style="flex:1;border:2px solid ${LINE};border-radius:12px;padding:8px 14px;height:84px;color:${SOFT}">${name}</div>`).join('');
  return { width: 1600, height: 1190, html: `
    <div style="position:absolute;left:40px;top:26px;display:flex;align-items:baseline;gap:20px"><b style="font-size:34px;font-weight:600">ECG</b><span style="color:${SOFT}">25 mm/s, 10 mm/mV (${say('ช่องเล็ก', 'small square')} 0.04 s, 0.1 mV)</span></div>
    <svg style="position:absolute;left:${x0}px;top:${y0 - 60}px;overflow:visible" width="${W}" height="${H + 60}"><g transform="translate(0 60)" font-family="Sarabun" style="font-size:20px" fill="${SOFT}">${lines.join('')}${seconds.join('')}${leads.join('')}</g></svg>
    <div style="position:absolute;left:40px;right:40px;top:${y0 + H + 22}px;display:flex;gap:14px">${boxes}</div>` };
}

/** Three visits side by side, so that a value is read as a course. The range is the laboratory's own: none is printed. */
function lab({ say }) {
  const rows = [
    ['CBC', [['Hct', '%'], ['WBC', '×10³/µL'], ['Neutrophil', '×10³/µL'], ['Lymphocyte', '×10³/µL'], ['Platelet', '×10³/µL']]],
    ['Chemistry', [['BUN', 'mg/dL'], ['Creatinine', 'mg/dL'], ['ALT', 'U/L'], ['ALP', 'U/L'], ['Total protein', 'g/dL'], ['Albumin', 'g/dL'], ['Glucose', 'mg/dL']]],
    ['Electrolyte', [['Na', 'mmol/L'], ['K', 'mmol/L'], ['Ca', 'mg/dL'], ['P', 'mg/dL']]],
  ];
  const cell = `border:2px solid ${HAIR};padding:0 16px;height:58px`;
  return { width: 1240, height: 1380, html: `${head(say('ผลเลือด', 'Blood results'), say('ช่องค่าปกติใช้ช่วงของแล็บที่ส่งตรวจ', 'Normal range: that of the laboratory used'), [[say('ชื่อสัตว์', 'Name'), 3], [say('ชนิด พันธุ์', 'Species, breed'), 3], [say('อายุ น้ำหนัก', 'Age, weight'), 2]])}
    <table style="margin:30px 44px 0;width:1152px;border-collapse:collapse;table-layout:fixed"><colgroup><col style="width:300px"><col style="width:200px"><col><col><col></colgroup>
    <tr style="background:${TINT}">${['', say('ค่าปกติ', 'Normal'), ...[1, 2, 3].map((n) => say(`ครั้งที่ ${n}`, `Visit ${n}`))].map((name) => `<th style="${cell};font-weight:600;text-align:left">${name}</th>`).join('')}</tr>
    ${rows.map(([group, tests]) => `<tr><td colspan="5" style="${cell};height:46px;color:${SOFT};font-weight:600;background:#fcf9f2">${group}</td></tr>${tests.map(([name, unit]) => `<tr><td style="${cell}"><span style="font-weight:600">${name}</span> <span style="color:${SOFT};font-size:19px">${unit}</span></td>${`<td style="${cell}"></td>`.repeat(4)}</tr>`).join('')}`).join('')}</table>` };
}

// Modified Triadan numbers: the first figure is the quadrant (1 upper right, 2 upper left, 3 lower left, 4 lower right),
// the last two the place in the full row of eleven. An animal without a tooth skips its number: a cat has no 105, no
// 305, 306, 405 and 406 (MSD Veterinary Manual, Dentition and Dental Nomenclature of Animals; Floyd 1991, PMID 1815632).
export const TEETH = {
  dog: { upper: ['I1', 'I2', 'I3', 'C', 'P1', 'P2', 'P3', 'P4', 'M1', 'M2'], lower: ['I1', 'I2', 'I3', 'C', 'P1', 'P2', 'P3', 'P4', 'M1', 'M2', 'M3'] },
  cat: { upper: ['I1', 'I2', 'I3', 'C', 'P2', 'P3', 'P4', 'M1'], lower: ['I1', 'I2', 'I3', 'C', 'P3', 'P4', 'M1'] },
};
const PLACE = { I1: 1, I2: 2, I3: 3, C: 4, P1: 5, P2: 6, P3: 7, P4: 8, M1: 9, M2: 10, M3: 11 };
export const triadan = (quadrant, tooth) => quadrant * 100 + PLACE[tooth];

/** The rows of a mouth as it faces the vet: its right on the left of the sheet, the front teeth in the middle. */
async function teeth(animal, sides, { ink, say }) {
  const row = (names, right, left) => {
    const cell = (quadrant, tooth) => `<div style="flex:1;min-width:0;border:2px solid ${LINE};border-radius:10px;overflow:hidden;text-align:center"><div style="background:${TINT};border-bottom:2px solid ${HAIR};padding:3px 0;font-weight:600;font-size:21px;line-height:1.35">${triadan(quadrant, tooth)}<br><span style="color:${SOFT};font-weight:400;font-size:19px">${tooth}</span></div><div style="height:138px"></div></div>`;
    const half = (quadrant, list) => `<div style="flex:1;display:flex;gap:5px">${list.map((tooth) => cell(quadrant, tooth)).join('')}</div>`;
    return `<div style="display:flex;gap:26px;margin:0 36px">${half(right, [...names].reverse())}${half(left, names)}</div>`;
  };
  const [right, left] = [await ink(sides.right, 760), await ink(sides.left, 760)];
  // A scan whose head hangs down is turned until the teeth lie level, and what is left of its neck stays off the sheet.
  const view = (src, name, { turned, shown = 'none', high = 400 }) => `<div style="flex:1;color:${SOFT};text-align:center"><div style="height:400px;display:flex;align-items:center;justify-content:center"><img src="${src}" style="height:${high}px;max-width:${turned ? 'none' : '100%'};object-fit:contain;mix-blend-mode:multiply;clip-path:${shown};transform:rotate(${turned || 0}deg)"></div>${name}</div>`;
  return { width: 1600, height: 1130, html: `${head(animal === 'dog' ? say('ฟันสุนัข', 'Teeth of a dog') : say('ฟันแมว', 'Teeth of a cat'), say('แต่ละช่องเขียนสิ่งที่พบ เช่น ฟันหาย ฟันแตก ความลึกของร่องเหงือก (mm)', 'Write what you find: missing or broken teeth, pocket depth (mm)'), [[say('ชื่อสัตว์', 'Name'), 3], [say('พันธุ์ อายุ', 'Breed, age'), 3], [say('วันที่', 'Date'), 2]])}
    <div style="height:26px"></div>${row(TEETH[animal].upper, 1, 2)}
    <div style="display:flex;gap:26px;margin:10px 36px 6px">${view(right, say('ขวา', 'Right'), sides.right)}${view(left, say('ซ้าย', 'Left'), sides.left)}</div>${row(TEETH[animal].lower, 4, 3)}` };
}
const DOG = { scan: 'canine-skull-nih282', up: [0, 0, 1] };
const CAT = { scan: 'feline-skeleton-westerly' };

export const FORMS = {
  ecg, lab,
  teethDog: (desk) => teeth('dog', { right: { ...DOG, from: [0, -1, 0] }, left: { ...DOG, from: [0, 1, 0] } }, desk),
  teethCat: (desk) => teeth('cat', { right: { ...CAT, from: [0, 0, -1], crop: [0.88, 0, 1, 0.4], high: 640, turned: -62, shown: 'polygon(56% -14%, 131% 74%, 48% 102%, -3% 42%, 19% 34%, 10% 21%, 11% 17%, 2% 4%)' }, left: { ...CAT, from: [0, 0, 1], crop: [0, 0, 0.12, 0.4], high: 640, turned: 62, shown: 'polygon(44% -14%, -31% 74%, 52% 102%, 103% 42%, 81% 34%, 90% 21%, 89% 17%, 98% 4%)' } }, desk),
};
