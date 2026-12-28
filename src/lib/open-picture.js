// A picture the student chose from the device, upright and small enough to work with and to keep.
import { MAX_UPLOAD_BYTES } from './profile-picture.js';

// Enough for the closest look on a phone, small enough to move with a finger.
export const WORK_SIDE = 1600;

const fail = (code) => Object.assign(new Error(code), { code });

function viaImage(file) {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(Object.assign(img, { close: () => URL.revokeObjectURL(url) }));
    img.onerror = () => { URL.revokeObjectURL(url); reject(fail('not_picture')); };
    img.src = url;
  });
}

/** The chosen file as a canvas, upright, its long side at most WORK_SIDE. `paper` is laid under a see-through picture. */
export async function openPicture(file, { paper = '' } = {}) {
  if (!file || !/^image\//.test(file.type || '')) throw fail('not_picture');
  if (file.size > 20 * MAX_UPLOAD_BYTES) throw fail('too_large');
  const bitmap = await (typeof createImageBitmap === 'function'
    ? createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => viaImage(file))
    : viaImage(file));
  const width = bitmap.width;
  const height = bitmap.height;
  if (!width || !height) throw fail('not_picture');
  const by = Math.min(1, WORK_SIDE / Math.max(width, height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width * by)), height: Math.max(1, Math.round(height * by)) });
  const ctx = canvas.getContext('2d');
  if (!ctx) throw fail('failed');
  if (paper) {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas;
}

/**
 * The chosen file as a data: address to keep in this browser. The whole store of a browser is about 5 MB, less than
 * one photograph of a phone, so what is kept is the shrunken copy, as JPEG on white paper.
 */
export async function pictureToKeep(file) {
  const canvas = await openPicture(file, { paper: 'white' });
  const kept = canvas.toDataURL('image/jpeg', 0.84);
  if (!kept.startsWith('data:image/jpeg')) throw fail('failed');
  return kept;
}
