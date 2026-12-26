// ============================================================
// NavIcon — small line icons for the primary nav. Stroke-based,
// currentColor, 24×24. Replaces emoji-as-interface-icon (a reference
// tool shouldn't navigate by 🏠🎯⏱️). Decorative → aria-hidden; the nav
// buttons carry the accessible label.
// ============================================================
import React from 'react';

const PATHS = {
  // a link that leaves for another site
  external: (
    <>
      <path d="M14 5h5v5M19 5l-8 8" />
      <path d="M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" />
    </>
  ),
  atlas: (
    <>
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
      <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
    </>
  ),
  // ── annotation tools ──────────────────────────────────────
  // nib
  pen: (
    <>
      <path d="M4 20l1.2-4.2L15.6 5.4a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.2 18.8 4 20Z" />
      <path d="M14.4 6.6l3 3" />
    </>
  ),
  // chisel-tip marker
  highlighter: (
    <>
      <path d="M8 15l6.5-6.5a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L12 19H8z" />
      <path d="M4 21h7" />
    </>
  ),
  eraser: (
    <>
      <path d="M8.5 19.5 3.9 14.9a2 2 0 0 1 0-2.8l8-8a2 2 0 0 1 2.8 0l5.2 5.2a2 2 0 0 1 0 2.8l-7.4 7.4z" />
      <path d="M9 21h11M7.5 10.5l6 6" />
    </>
  ),
  // a dashed loop with its tail: select by drawing round
  lasso: (
    <>
      <path d="M7.5 15.5C4.4 14.3 3 12.4 3 10.3 3 6.8 7 4 12 4s9 2.8 9 6.3-4 6.2-9 6.2c-.9 0-1.8-.1-2.6-.3" strokeDasharray="2.4 2.4" />
      <path d="M8.5 15.8c-1 1.2-.9 2.7.3 3.4 1.3.8 3-.1 3-1.7" />
    </>
  ),
  // a capital T with a text caret: type on the page
  text: (
    <>
      <path d="M5 6.5V5h11v1.5M10.5 5v13M8.5 18h4" />
      <path d="M18.5 10v9" />
    </>
  ),
  // a strip of tape, torn ends
  tape: (
    <>
      <path d="M4 9.5 5.5 8 7 9.5 8.5 8l11.5 0V16H8.5L7 14.5 5.5 16 4 14.5Z" transform="rotate(-12 12 12)" />
      <path d="M9 10v4M12 10v4" transform="rotate(-12 12 12)" strokeDasharray="1 2" />
    </>
  ),
  // a cloud, struck through
  offline: <path d="M9 6.7A6 6 0 0 1 18 11a3.8 3.8 0 0 1 2.4 6.2M16.6 18.6H7.2a4.2 4.2 0 0 1-.7-8.3M4 4l16 16" />,
  install: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M12 7v7.5M9 11.5l3 3 3-3" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2.2h5.6L16.3 7h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" />
      <circle cx="12" cy="12.8" r="3.2" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="8.6" cy="9.4" r="1.5" />
      <path d="m4 16.5 4.6-4.1 3.4 3 3-2.6 5 4.2" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  // four corners out / in
  fullscreen: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  'fullscreen-exit': <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />,
  undo: <path d="M4 9h9a5 5 0 1 1 0 10H8M4 9l4-4M4 9l4 4" />,
  redo: <path d="M20 9h-9a5 5 0 1 0 0 10h5M20 9l-4-4M20 9l-4 4" />,
  'zoom-in': (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.4-4.4M8.5 11h5M11 8.5v5" />
    </>
  ),
  'zoom-out': (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.4-4.4M8.5 11h5" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="19" cy="12" r="1.4" />
    </>
  ),
  save: (
    <>
      <path d="M5 3h11l3 3v15H5z" />
      <path d="M8 3v6h7V3M8 21v-6h8v6" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  hand: (
    <>
      <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M12 11V4.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M15 11V6.5a1.5 1.5 0 0 1 3 0V13c0 4.5-2.5 8-6.5 8S6 18.5 6 15v-3.5a1.5 1.5 0 0 1 3 0" />
    </>
  ),
  // the hand struck out: only the pen counts, a hand may rest on the page
  'hand-off': (
    <>
      <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V8M12 8V4.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M15 11V6.5a1.5 1.5 0 0 1 3 0V13c0 .9-.1 1.8-.3 2.6M15.8 19c-.9 1.2-2.2 2-3.8 2-4 0-6-2.5-6-6v-3.5a1.5 1.5 0 0 1 3 0" />
      <path d="M4 4l16 17" />
    </>
  ),
  // house
  home: <path d="M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5M9.5 20v-5.5h5V20" />,
  // clipboard / practice list
  practice: (
    <>
      <path d="M8 4h8v3H8zM6 5.5H5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-1" />
      <path d="M8 11h8M8 15h5" />
    </>
  ),
  // clock / timed exam
  exam: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2M9 2h6" />
    </>
  ),
  // bar chart / progress
  progress: <path d="M4 20V13M9 20V7M14 20v-9M19 20V4M3 20h18" />,
  // open book / wiki
  wiki: (
    <>
      <path d="M12 6.5C10 5 6.5 5 4.5 6v13c2-1 5.5-1 7.5.5 2-1.5 5.5-1.5 7.5-.5V6c-2-1-5.5-1-7.5.5Z" />
      <path d="M12 6.5V20" />
    </>
  ),
  // magnifier / search (header ⌘K)
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  // compact navigation trigger / dismiss
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  // further down the same page
  down: <path d="M12 4.5v15M5.5 13l6.5 6.5 6.5-6.5" />,
  // the way back: a chevron pointing left
  back: <path d="M15 5 8 12l7 7" />,
  forward: <path d="m9 5 7 7-7 7" />,
  check: <path d="m5 12 5 5L20 7" />,
  // account / sign in
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0M15.5 5.5a3 3 0 0 1 0 5.8M16 14.5a5 5 0 0 1 4.5 5.5" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4ZM9 20h6M12 12.5V20" />
      <path d="M8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11" />
    </>
  ),
  // spanner / the floating tools button (calculator, sketchpad, Imaging).
  // Not `settings`: a gear there read as "preferences", not "tools".
  tools: <path d="M15.5 3.5a4.5 4.5 0 0 0-4.3 5.8L4 16.5a2.12 2.12 0 0 0 3 3l7.2-7.2a4.5 4.5 0 0 0 5.8-4.3l-2.7 2.6-2.7-.6-.6-2.7 2.8-2.8Z" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.8 1.8 0 0 0 .4 2l.1.1-2.8 2.8-.1-.1a1.8 1.8 0 0 0-2-.4 1.8 1.8 0 0 0-1 1.7V21h-4v-.1a1.8 1.8 0 0 0-1-1.7 1.8 1.8 0 0 0-2 .4l-.1.1-2.8-2.8.1-.1a1.8 1.8 0 0 0 .4-2A1.8 1.8 0 0 0 3 14H3v-4h.1a1.8 1.8 0 0 0 1.7-1 1.8 1.8 0 0 0-.4-2l-.1-.1 2.8-2.8.1.1a1.8 1.8 0 0 0 2 .4A1.8 1.8 0 0 0 10 3V3h4v.1a1.8 1.8 0 0 0 1 1.7 1.8 1.8 0 0 0 2-.4l.1-.1 2.8 2.8-.1.1a1.8 1.8 0 0 0-.4 2A1.8 1.8 0 0 0 21 10h.1v4H21a1.8 1.8 0 0 0-1.6 1Z" />
    </>
  ),
  // sliders / the read-aloud's voice settings (speed, tone, voice).
  tune: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  logout: (
    <>
      <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M14 8l4 4-4 4M8 12h10" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3V9Z" />
    </>
  ),
  repeat: (
    <>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M6.1 8.5A7 7 0 0 1 18.8 7M17.9 15.5A7 7 0 0 1 5.2 17" />
    </>
  ),
  // ribbon / saved questions
  bookmark: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z" />,
  book: <path d="M12 6.5C10.8 5 8.9 4.2 6.5 4.2c-1.1 0-2.1.2-3 .5v13.6c.9-.3 1.9-.5 3-.5 2.4 0 4.3.8 5.5 2.2 1.2-1.4 3.1-2.2 5.5-2.2 1.1 0 2.1.2 3 .5V4.7c-.9-.3-1.9-.5-3-.5-2.4 0-4.3.8-5.5 2.3Zm0 0V20" />,
  // flame / daily streak
  flame: (
    <>
      <path d="M12 3s5 4 5 9a5 5 0 0 1-10 0c0-1.7.7-3.1 1.5-4.2.4 1 1 1.7 1.8 2C11 8 12 5.6 12 3Z" />
    </>
  ),
  // star outline / bookmark this question (filled variant via `filled` prop)
  spark: <path d="M11 4.5c.9 4.8 2.7 6.6 7.5 7.5-4.8.9-6.6 2.7-7.5 7.5-.9-4.8-2.7-6.6-7.5-7.5 4.8-.9 6.6-2.7 7.5-7.5ZM18.5 3v4m2-2h-4" />,
  star: <path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9L12 3.6Z" />,
  // pencil on a page / personal note
  note: (
    <>
      <path d="M13 4H6.5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-6" />
      <path d="M16.5 3.5a1.7 1.7 0 0 1 2.4 2.4L13.6 11l-2.9.6.6-2.9 5.2-5.2Z" />
    </>
  ),
  // the same page with writing on it: this question has a note. Filled, the
  // pencil and the page ran into one blot.
  'note-written': (
    <>
      <path d="M6.5 4h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
      <path d="M9 9h6M9 12.5h6M9 16h3.5" />
    </>
  ),
  // speaker with waves / read aloud
  speaker: (
    <>
      <path d="M4 9.5h3L11 6v12l-4-3.5H4z" />
      <path d="M14.5 9.2a4 4 0 0 1 0 5.6M17 6.8a7.5 7.5 0 0 1 0 10.4" />
    </>
  ),
  // muted speaker / stop reading
  'speaker-off': (
    <>
      <path d="M4 9.5h3L11 6v12l-4-3.5H4z" />
      <path d="m15 9.8 4.5 4.4M19.5 9.8 15 14.2" />
    </>
  ),
  // the read-aloud bar: play, pause, previous and next point
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />,
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  'skip-back': <path d="M6.5 6v12M18 6.5v11L9.5 12 18 6.5Z" />,
  'skip-forward': <path d="M17.5 6v12M6 6.5v11l8.5-5.5L6 6.5Z" />,
  // flag on a pole / report a problem with this question
  flag: (
    <>
      <path d="M6 21V4" />
      <path d="M6 4.8h11l-2.2 3.6L17 12H6z" />
    </>
  ),
  // pushpin / pin to the pinboard
  // Stacked sheets — the document library. Deliberately NOT `book`, which is
  // all but identical to `wiki`; the two sit in the same rail and a reader
  // should not have to parse the label to tell them apart.
  files: (
    <>
      <path d="M8 3h6l4 4v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M14 3v4h4" />
    </>
  ),
  // 2x2 contingency table with the cell that decides it marked — the
  // screening bench. A target glyph would have been the obvious pick and is
  // exactly the emoji this file exists to replace.
  grid2x2: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M12 3v18M3 12h18" />
      <circle cx="7.6" cy="7.6" r="1.7" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 3v4" />
      <path d="M16 3v4" />
    </>
  ),
  pin: (
    <>
      <path d="M12 15v6" />
      <path d="M8.4 4h7.2l-1 5 2.9 2.6a1 1 0 0 1-.7 1.7H7.2a1 1 0 0 1-.7-1.7L9.4 9l-1-5Z" />
    </>
  ),
  // crescent / switch to dark
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  // sun / switch to light
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
    </>
  ),
  pill: (
    <>
      <rect x="2.6" y="8" width="18.8" height="8" rx="4" transform="rotate(-45 12 12)" />
      <path d="m9.2 9.2 5.6 5.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.4V12l3 1.9" />
    </>
  ),
  calculator: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2.5" />
      <path d="M8.5 7.2h7M8.6 11.8h.01M12 11.8h.01M15.4 11.8h.01M8.6 16h.01M12 16h.01M15.4 16h.01" />
    </>
  ),
  heart: <path d="M12 20S4 15.2 4 9.4A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 8 2.2C20 15.2 12 20 12 20Z" />,
  game: (
    <>
      <path d="M7.5 7.5h9a4.5 4.5 0 0 1 4.4 5.4l-.6 3a2.3 2.3 0 0 1-4 1l-1.6-1.9H9.3l-1.6 1.9a2.3 2.3 0 0 1-4-1l-.6-3a4.5 4.5 0 0 1 4.4-5.4Z" />
      <path d="M8.4 9.9v3M6.9 11.4h3M15.6 10.6h.01M17.2 12.4h.01" />
    </>
  ),
  scan: (
    <>
      <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
      <circle cx="12" cy="12" r="3.6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  lightning: (
    <path d="M13 2 4 14h7l-1 8 10-13h-7l2-7Z" />
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  finish: (
    <>
      <path d="M4 22V4" />
      <path d="M4 4h14l-2 4 2 4H4" />
    </>
  ),
  // Two chain links (lucide 'link', ISC): connected apps.
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </>
  ),
  // The three kinds of line a wrap-up item holds, so the eye finds each by
  // shape before it reads the label: what the lecturer said (a speech
  // bubble), what a past paper asked (a ruled answer sheet), and the usual
  // mix-up (a warning triangle).
  said: <path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H11l-4.5 3.5V16.5h-2a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM8 9.5h8M8 12.5h5" />,
  sheet: (
    <>
      <path d="M7 3h7.5L19 7.5V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14.5 3v4.5H19M9 12h6M9 15.5h6M9 8.5h3" />
    </>
  ),
  caution: (
    <>
      <path d="M10.3 4.2 2.9 17.5A2 2 0 0 0 4.6 20.5h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4.5M12 17.2v.1" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 2a7 7 0 0 0-4.5 12.4c.8.7 1.5 1.8 1.5 2.6h6c0-.8.7-1.9 1.5-2.6A7 7 0 0 0 12 2Z" />
    </>
  ),
  // six-point snowflake / seasonal Christmas toggle and badge
  snowflake: (
    <>
      <path d="M12 2v20M4.93 7l14.14 10M19.07 7 4.93 17" />
      <path d="m9.5 4.5 2.5 2.5 2.5-2.5M9.5 19.5l2.5-2.5 2.5 2.5M5.3 10.2 7.5 8.5 6.8 5.8M18.7 13.8l-2.2 1.7.7 2.7M17.2 5.8l-.7 2.7 2.2 1.7M6.8 18.2l.7-2.7-2.2-1.7" />
    </>
  ),
  // speak an answer, and stop
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />
    </>
  ),
  stop: <rect x="7" y="7" width="10" height="10" rx="2" />,
  // evergreen pine tree / sidebar holiday brand accent
  pine: (
    <>
      <path d="M12 3 7.5 9h3L6.5 14.5h3L5.5 19h13l-4-4.5h3L13.5 9h3L12 3Z" />
      <path d="M12 19v3" />
    </>
  ),
};

/** `filled` gives an on/off pair from ONE path — a bookmarked question or an
 *  active flag reads as solid, the idle state as an outline, without needing a
 *  second glyph (which is what the ★/☆ and 🚩/🏳️ emoji pairs were doing). */
export default function NavIcon({ name, size = 22, filled = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0 }} // beside words of two lines it was squeezed to 12 px
    >
      {PATHS[name] || PATHS.home}
    </svg>
  );
}

/** Where a button or a link leads, beside its words: on, back (`to="back"`) or out to another site (`to="external"`).
 *  A typed arrow took its shape and height from whichever font a phone had for it. */
export function Way({ to = 'forward', size = 18 }) {
  return <span className="vmx-way" aria-hidden="true"><NavIcon name={to} size={size} /></span>;
}

/** A warning in a line of text: the triangle the rest of the app draws, beside
 *  words that wrap clear of it. An emoji here was a colour picture whose shape
 *  changed from phone to phone, and a screen reader read its name first.
 *  Import it from Caution.jsx. */
export function Caution({ children, className = '' }) {
  return (
    <span className={`vmx-caution ${className}`.trim()}>
      <NavIcon name="caution" size={16} />
      <span>{children}</span>
    </span>
  );
}

/** The way out of a dialog, a sheet or a card: one look and 44 px everywhere, named for a screen reader.
 *  Import it from CloseButton.jsx. */
export function CloseButton({ onClick, label = 'ปิด', className = '', size = 20 }) {
  return (
    <button type="button" className={`vmx-x${className ? ` ${className}` : ''}`} onClick={onClick} aria-label={label} title={label}>
      <NavIcon name="close" size={size} />
    </button>
  );
}
