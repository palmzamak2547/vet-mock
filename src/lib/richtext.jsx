// ============================================================
// RichText — render lightweight markdown inline
// ============================================================
// Supports:
//   **bold**            → <strong>
//   *italic*            → <em>
//   `code`              → <code>
//   \n / line breaks    → <br>
//
// Used everywhere question / explain / option / note content
// is rendered, so author copy with **emphasis** doesn't show
// raw asterisks in the UI.
// ============================================================

import { Fragment } from 'react';
import { KEEP_SOURCE } from './thai-keep.js';
import { langOf } from './content-lang.js';

export const TOKEN_RE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\n|(?:💡|❌|✅|⚠|⭐|📊|📋|📌|📍|⛔|🚫)\uFE0F?)/gu;

// About 3,300 explanations open a line with an emoji. Each phone draws its own, taller than the line and in colours
// of its own (a red cross beside a right answer), so the app draws a line icon in the ink of the text. The character
// stays in the page, unseen: what is written is what is copied, searched and read aloud. The data is untouched.
const NO = 'm6 6 12 12M18 6 6 18';
const TIP = 'M9 18h6M10 21h4M12 3a6.5 6.5 0 0 0-4.2 11.4c.8.7 1.4 1.6 1.4 2.6h5.6c0-1 .6-1.9 1.4-2.6A6.5 6.5 0 0 0 12 3Z';
const SIGNS = {
  '💡': TIP, '📌': TIP, '📍': TIP,
  '❌': NO, '⛔': NO, '🚫': NO,
  '✅': 'm4.5 12.5 5 5 10-11',
  '⚠': 'M12 4 2.8 19.5h18.4L12 4ZM12 10v4.5M12 17v.1',
  '⭐': 'm12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9L12 3.6Z',
  '📊': 'M5 20V11M12 20V4M19 20v-6',
  '📋': 'M8 6h12M8 12h12M8 18h12M4 6v.1M4 12v.1M4 18v.1',
};
const Sign = ({ mark }) => (
  <span className="vmx-sign" aria-hidden="true">
    <i>{mark}</i>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={SIGNS[mark.replace('\uFE0F', '')]} /></svg>
  </span>
);

// Wrap occurrences of `query` in plain `text` with a <mark> element.
// Case-insensitive, returns the original string when no match (so
// callers don't have to special-case empty results). Skips empty
// queries (returns text untouched).
function highlightMatches(text, query, baseKey) {
  if (!query) return text;
  const q = String(query).trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const qLower = q.toLowerCase();
  const out = [];
  let lastIdx = 0;
  let idx = lower.indexOf(qLower);
  let k = 0;
  while (idx !== -1) {
    if (idx > lastIdx) out.push(text.slice(lastIdx, idx));
    out.push(
      <mark
        key={`${baseKey}-h-${k++}`}
        style={{ background: 'rgba(184, 137, 64, 0.45)', color: 'inherit', padding: '0 1px', borderRadius: 2 }}
      >
        {text.slice(idx, idx + q.length)}
      </mark>
    );
    lastIdx = idx + q.length;
    idx = lower.indexOf(qLower, lastIdx);
  }
  if (out.length === 0) return text;
  if (lastIdx < text.length) out.push(text.slice(lastIdx));
  return <>{out}</>;
}

// Chromium and WebKit break Thai by dictionary, and a word missing from it (a
// loanword such as เลกเชอร์) can break before its silent final, so a line
// starts with "ร์" (seen on VetWiki, 5.146.0). The silent final stays on the
// line of the letter before it. The span holds whole clusters, a base and its
// marks, never a mark cut from its base. The words of lib/thai-keep.js stay
// whole the same way.
const SILENT_FINAL = '[\\u{0E01}-\\u{0E30}\\u{0E32}\\u{0E33}\\u{0E40}-\\u{0E46}][\\u{0E31}\\u{0E34}-\\u{0E3A}\\u{0E47}-\\u{0E4E}]*[\\u{0E01}-\\u{0E2E}]{1,2}[\\u{0E34}\\u{0E38}]?\\u{0E4C}';
// A vowel written before its consonant, or a mark after it, belongs to the word too: "เกรด" is not "กรด".
const WHOLE_RE = new RegExp(`([เ-ไ]?(?:${KEEP_SOURCE})(?!\\p{M})|${SILENT_FINAL})`, 'u');
const NOBR = { whiteSpace: 'nowrap' };
export function keepWords(text, baseKey = 'sf') {
  const parts = String(text).split(WHOLE_RE);
  if (parts.length === 1) return text;
  return parts.map((p, i) => (i % 2 ? <span key={`${baseKey}-${i}`} style={NOBR}>{p}</span> : p));
}

// The middle dot is not a separator this app uses (house style, Palm
// 2026-10-21), yet 1,615 of them sit in the governed notes and questions,
// where their text is hashed for review. On screen they read as a list:
// "pH · density" becomes "pH, density", a line that starts with "· " loses
// it, and a British decimal "25·4" becomes "25.4". The data is untouched.
export function plainSeparators(text) {
  return String(text)
    .replace(/(\d)·(?=\d)/g, '$1.')
    .replace(/(^|\n)[ \t]*·[ \t]+/g, '$1')
    .replace(/[ \t]+·[ \t]+/g, ', ');
}

// Notes and questions write a power with a caret, "3 x 10^9 cells/L", "BW^0.75", "PrP^Sc". It is raised on screen, and
// the caret stays in the page, unseen, as a sign's character does: copied, "10^9" is not "109".
const POWER_RE = /\^(-?\d+(?:\.\d+)?|S[cC]\b|C\b|β\d?)/;
export function raisePowers(text, render, key) {
  const parts = String(text).split(POWER_RE);
  return parts.length === 1 ? render(text, key) : parts.map((p, i) => (i % 2 === 0
    ? <Fragment key={i}>{render(p, `${key}-${i}`)}</Fragment>
    : /[\p{L}\p{N})]$/u.test(parts[i - 1]) ? <sup key={i} className="vmx-pow"><i>^</i>{p.replace('-', '−')}</sup> : `^${p}`));
}

export function RichText({ text, highlight }) {
  if (text === null || text === undefined) return null;
  const str = plainSeparators(text);
  if (!str) return null;
  // A search highlight cuts the text by its own offsets, so it wins there.
  const plain = (s, key) => (highlight ? highlightMatches(s, highlight, key) : raisePowers(s, keepWords, key));
  const parts = str.split(TOKEN_RE);
  // Content in its own language: the English interface (lib/ui-translate.js) leaves it as written.
  return (
    <span lang={langOf(str)}>
      {parts.map((p, i) => {
        if (!p) return null;
        if (p === '\n') return <br key={i} />;
        if (SIGNS[p.replace('\uFE0F', '')]) return <Sign key={i} mark={p} />;
        if (p.length >= 4 && p.startsWith('**') && p.endsWith('**')) {
          // Inherit color from parent so the bold stays readable on
          // dark/selected backgrounds (e.g. selected MCQ option)
          return <strong key={i} style={{ fontWeight: 700 }}>{plain(p.slice(2, -2), i)}</strong>;
        }
        if (p.length >= 3 && p.startsWith('*') && p.endsWith('*')) {
          return <em key={i}>{plain(p.slice(1, -1), i)}</em>;
        }
        if (p.length >= 3 && p.startsWith('`') && p.endsWith('`')) {
          return <code key={i} className="vmx-md-code">{highlightMatches(p.slice(1, -1), highlight, i)}</code>;
        }
        return <Fragment key={i}>{plain(p, i)}</Fragment>;
      })}
    </span>
  );
}

// Plain string version — strips markdown markers (for places where
// JSX won't fit, e.g. <input value={...}>, alt text, search index).
export function stripRichText(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1');
}
