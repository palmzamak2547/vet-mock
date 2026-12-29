// How the Atlas paints what its sources segmented. The files carry shapes and names, no tissue colour,
// so these are the conventions of a drawn atlas (arteries red, nerves yellow, lymph green, bone ivory),
// picked to tell neighbours apart. The page says so beside the model: they are never real tissue colours.

const SYSTEMS = {
  'ผิวหนัง': '#cf9f7c',
  'กล้ามเนื้อ': '#b4574b',
  'โครงกระดูก': '#e9dfc8',
  'ทางเดินอาหาร': '#dd9f6e',
  'การหายใจ': '#e59aa3',
  'ทางเดินปัสสาวะ': '#9a4a45',
  'สืบพันธุ์': '#b58fd0',
  'หัวใจและหลอดเลือด': '#d2433f',
  'น้ำเหลือง': '#74a36a',
  'ประสาทส่วนกลาง': '#e7c2a6',
  'ประสาทส่วนปลาย': '#ecc94f',
  'การรับสัมผัส': '#86bfe0',
  'หลอดเลือด': '#d2433f',
  'อวัยวะ': '#dd9f6e',
  'แนวกล้ามเนื้อจำลอง': '#c8685c',
};

/** The photographs of the same organ in the picture library (src/data/specimens.js), by part. */
export const PHOTOS = {
  heart: 'heart', 'right-lung': 'lungs', 'left-lung': 'lungs', trachea: 'lungs', liver: 'liver-cast', gallbladder: 'gallbladder', 'small-intestine': 'small-intestine',
  'right-kidney': 'kidney-dog', 'left-kidney': 'kidney-dog', cerebrum: 'brain', cerebellum: 'brain', brainstem: 'brain', eyeball: 'eye', lens: 'eye-ciliary',
};

const PARTS = {
  esophagus: '#e3b08f', stomach: '#e2a679', 'small-intestine': '#eec09a',
  'ascending-colon': '#c98a5b', 'transverse-colon': '#bd7d50', 'descending-colon': '#b17247', 'sigmoid-colon': '#a5683f',
  rectum: '#995f3a', anus: '#8c5533', liver: '#8f3f36', gallbladder: '#7f9b4a', 'cystic-duct': '#9ab35f',
  trachea: '#cfdfe2', 'right-lung': '#e59aa3', 'left-lung': '#dc8c97', 'right-bronchus': '#b9d2d8', 'left-bronchus': '#a9c5cc',
  heart: '#b8332f', aorta: '#e0554c', cerebrum: '#ecc9b0', cerebellum: '#d9ab8b', brainstem: '#c79673',
  eyeball: '#f1f1ea', lens: '#86bfe0',
  lungs: '#e59aa3', 'vascular-liver-pancreas': '#8f3f36', intestines: '#eec09a',
  basisphenoid: '#e3b45f', presphenoid: '#7fb39b', vomer: '#d98a6a',
  'palatine-left': '#8fb0d6', 'palatine-right': '#6f94c0', 'pterygoid-left': '#c79ac6', 'pterygoid-right': '#ab7dab',
};

// What a hand could lift off, from the outside in: the slider fades one after the other. A layer is a part, or
// a system with every part of it. `stops` names what lies on top at each step, the last one with every layer gone.
const PEEL = {
  'canine-visible-ajou': { layers: ['skin', 'muscle', 'โครงกระดูก'], stops: ['ผิวหนัง', 'กล้ามเนื้อ', 'กระดูก', 'อวัยวะ'] },
  'canine-abdomen-pixelbeaker': { layers: ['bones', 'lungs', 'intestines'], stops: ['กระดูก', 'ปอด', 'ลำไส้', 'ตับ'] },
};
const WHOLE = { layers: [], stops: [] };

const BONE = '#e0d7c4';

export const systemTint = (label) => SYSTEMS[label] || BONE;
export const partTint = (part) => PARTS[part.id] || SYSTEMS[part.systemLabel] || BONE;

/** The layers of a specimen as lists of part ids, and the names of the stops between them. */
export function peelOf(specimen) {
  const { layers, stops } = PEEL[specimen.id] || WHOLE;
  return { stops, layers: layers.map((name) => specimen.parts.filter((part) => part.id === name || part.systemLabel === name).map((part) => part.id)) };
}

/** Where the slider stands: the layers already off, counted from the outside. */
export function peeledLayers(layers, hidden) {
  let off = 0;
  while (off < layers.length && layers[off].every((id) => hidden.includes(id))) off += 1;
  return off;
}

/** What the slider asks for at `at`: the layers gone, and the one that is going with how much of it is left. */
export function peelAt(layers, at) {
  const gone = Math.min(layers.length, Math.floor(at + 1e-6));
  const left = 1 - (at - gone);
  return { gone: layers.slice(0, gone).flat(), going: left < 0.999 && gone < layers.length ? layers[gone] : null, left };
}
