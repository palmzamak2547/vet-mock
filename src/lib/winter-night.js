// The words and the lights of the winter picture (components/christmas/WinterNight.jsx): the day it is in
// Bangkok, and one bulb on the tree for every question done today.
import { bangkokDateParts } from './seasonal-theme.js';

export const BULBS = 24;
const HIDE_KEY = 'vmx-winter-night-hidden';
const CHANGED = 'vmx-winter-night';

/** Bulbs alight for a number of questions: one each, until the tree is full. */
export const bulbsLit = (count) => Math.max(0, Math.min(BULBS, Math.floor(Number(count) || 0)));

/** 'before' (with the days left), 'eve', 'day', 'last'; 'any' outside December, when a student keeps the theme on. */
export function winterDay(now = Date.now()) {
  const { month, day } = bangkokDateParts(now);
  if (month !== 12 || day > 26) return { day: 'any', left: 0 };
  if (day < 24) return { day: 'before', left: 25 - day };
  return { day: day === 24 ? 'eve' : day === 25 ? 'day' : 'last', left: 0 };
}

const WORDS = {
  th: {
    before: (n) => `อีก ${n} วันถึงคริสต์มาส`,
    eve: () => 'สุขสันต์คริสต์มาสอีฟ',
    day: () => 'สุขสันต์วันคริสต์มาส',
    last: () => 'ส่งท้ายคริสต์มาส',
    any: () => 'คืนหิมะตก',
    none: 'ทำหนึ่งข้อ ไฟบนต้นไม้ติดหนึ่งดวง',
    some: (n) => `วันนี้ ${n} ข้อ ไฟติดแล้ว ${n} ดวง`,
    full: (n) => `วันนี้ ${n} ข้อ ไฟติดครบทั้งต้น`,
  },
  en: {
    before: (n) => `${n} days to Christmas`,
    eve: () => 'Merry Christmas Eve',
    day: () => 'Merry Christmas',
    last: () => 'The last day of Christmas',
    any: () => 'A night of snow',
    none: 'One question lights one bulb',
    some: (n) => (n === 1 ? '1 question today, 1 light' : `${n} questions today, ${n} lights`),
    full: (n) => `${n} questions, every light is on`,
  },
};

export function winterWords({ count = 0, lang = 'th', now = Date.now() } = {}) {
  const copy = WORDS[lang === 'en' ? 'en' : 'th'];
  const { day, left } = winterDay(now);
  const done = Math.max(0, Math.floor(Number(count) || 0));
  return { title: copy[day](left), line: done === 0 ? copy.none : done < BULBS ? copy.some(done) : copy.full(done) };
}

const thisYear = () => String(bangkokDateParts().year);

/** Put away for this year. Choosing the Christmas theme in the menu again brings the picture back. */
export function winterNightHidden() {
  try { return window.localStorage.getItem(HIDE_KEY) === thisYear(); } catch { return false; }
}

export function hideWinterNight(hidden) {
  try {
    if (hidden) window.localStorage.setItem(HIDE_KEY, thisYear());
    else window.localStorage.removeItem(HIDE_KEY);
  } catch { /* storage blocked: the choice holds until the page goes */ }
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: hidden }));
}

export function onWinterNightChange(listener) {
  const heard = (event) => listener(Boolean(event.detail));
  window.addEventListener(CHANGED, heard);
  return () => window.removeEventListener(CHANGED, heard);
}
