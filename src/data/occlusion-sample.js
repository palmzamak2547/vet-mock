// The deck a student tries on the empty page: the Atlas dog's skeleton with five bones covered. The boxes lie over
// the bones' own outlines (name-plates.generated.js), held there by tests/unit/occlusion-boxes.test.mjs.
const PLATES = '/figures/plates'; // held by tests of its own, not by the media registry (scripts/lib/media.mjs)

export const OCCLUSION_SAMPLE = {
  plate: 'dog-skeleton',
  src: `${PLATES}/dog-skeleton-fce7a1c006.webp`,
  width: 1000,
  height: 590,
  credit: 'Heiko Stark, FSU Jena, MIT',
  boxes: [
    { id: 'caput', x: 0.795, y: 0.08, w: 0.17, h: 0.23, th: 'กะโหลก', en: 'Skull' },
    { id: 'right-scapula', x: 0.602, y: 0.075, w: 0.105, h: 0.27, th: 'กระดูกสะบัก', en: 'Scapula' },
    { id: 'right-antebrachium', x: 0.56, y: 0.455, w: 0.075, h: 0.295, th: 'กระดูกเรเดียสและอัลนา', en: 'Radius and ulna' },
    { id: 'pelvis', x: 0.222, y: 0.08, w: 0.145, h: 0.24, th: 'กระดูกเชิงกราน', en: 'Pelvis' },
    { id: 'right-crus', x: 0.236, y: 0.485, w: 0.107, h: 0.265, th: 'กระดูกทิเบียและฟิบูลา', en: 'Tibia and fibula' },
  ],
};
