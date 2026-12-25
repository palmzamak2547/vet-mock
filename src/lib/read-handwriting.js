// read-handwriting.js: a picture of handwriting in, its text out (/api/transcribe-handwriting, a vision model told
// to copy and never to correct). Whatever fails comes back as a line in Thai that says what to do next; the ink is
// the caller's and is only cleared once there is text.
import { authHeader } from './api-auth.js';
import { fitScale } from './handwriting-pad.js';

/** A photo at the size the model reads in full detail: pixels past that are dropped by the provider, and the
 *  request stays small on a phone's connection. */
export function photoToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = fitScale(img.naturalWidth, img.naturalHeight, { min: 0, max: 1 });
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

const FAILED = {
  401: 'เข้าสู่ระบบก่อน จึงแปลงลายมือเป็นข้อความได้',
  403: 'แปลงลายมือได้เฉพาะบัญชีจุฬาฯ พิมพ์ตอบได้ตามเดิม',
  429: 'ใช้บ่อยเกินไป รอสักครู่แล้วลองใหม่',
  503: 'อ่านลายมือไม่ได้ตอนนี้ พิมพ์ตอบได้ตามเดิม',
};

/** @returns {Promise<{ text?: string, failed?: string }>} */
export async function readHandwriting(dataUrl) {
  if (globalThis.navigator?.onLine === false) return { failed: 'ยังไม่มีสัญญาณ ลายมือยังอยู่ครบ ต่อเน็ตแล้วกดแปลงอีกครั้ง' };
  const comma = dataUrl.indexOf(',');
  try {
    const res = await fetch('/api/transcribe-handwriting', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
      body: JSON.stringify({ mime: dataUrl.slice(5, dataUrl.indexOf(';')), image: dataUrl.slice(comma + 1) }),
      signal: AbortSignal.timeout(50000),
    });
    const data = await res.json().catch(() => null);
    if (res.status === 503 && /capacity/i.test(data?.error || '')) return { failed: 'วันนี้ใช้อ่านลายมือครบโควตาแล้ว พรุ่งนี้ใช้ได้อีก พิมพ์ตอบได้ตามเดิม' };
    if (FAILED[res.status]) return { failed: FAILED[res.status] };
    if (!res.ok || typeof data?.text !== 'string') return { failed: 'อ่านไม่สำเร็จ ลองอีกครั้ง' };
    const text = data.text.trim();
    return text ? { text } : { failed: 'อ่านไม่ออก ลองเขียนให้ใหญ่ขึ้น หรือถ่ายให้ชัดขึ้น' };
  } catch {
    return { failed: 'เชื่อมต่อไม่ได้ ลองอีกครั้ง' };
  }
}
