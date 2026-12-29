// The working German Shepherd of SimTK: 24 skeletal segments and 158 lines of muscle, named left and right alike.
import { PATHS, SEGMENTS } from './atlas-dogmodel.generated.js';

const SIDES = { left: ['Left', 'ซ้าย', 'right'], right: ['Right', 'ขวา', 'left'] };

export const ATLAS_DOGMODEL_PARTS = Object.freeze([
  ...SEGMENTS.map(([id, en, th]) => {
    const [side, base] = id.split('-');
    const [word, suffix, other] = SIDES[side] || [];
    return {
      id, en: word ? `${word} ${en}` : en, th: `${th}${suffix || ''}`, group: word ? `${word} limbs` : 'Axial skeleton',
      systemLabel: 'โครงกระดูก', pair: word ? `${other}-${base}` : null, representation: 'source-segment',
    };
  }),
  ...PATHS.map((name) => {
    const [side, ...words] = name.split(' ');
    const [word, suffix, other] = SIDES[side];
    const label = words.join(' ');
    return {
      id: `path-${side}-${words.join('-')}`, en: `${word} ${label} (path)`, th: `แนวกล้ามเนื้อ ${label}, ${suffix}`, group: `${word} muscle paths`,
      systemLabel: 'แนวกล้ามเนื้อจำลอง', pair: `path-${other}-${words.join('-')}`, representation: 'muscle-path',
    };
  }),
]);
