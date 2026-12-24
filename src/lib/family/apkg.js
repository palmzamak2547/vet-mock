// ============================================================
// apkg.js: questions as an Anki deck that opens with one tap
// ============================================================
// A text file has to be imported by hand, on a computer for most students,
// and its pictures stay on the web. A deck package (.apkg) opens in Anki on a
// phone, a tablet and a computer, carries its pictures, and brings its own
// card design, which reads on Anki's day and night themes. It is a zip of one SQLite file in the layout
// every Anki since 2.0 reads (schema 11) and the pictures.
//
// Shared by the four sites: each turns its own questions into cards of HTML
// and calls buildApkg. A card keeps one id for one question, so sending a
// set again updates the cards in Anki and leaves their schedule alone.
// ============================================================

import { sqliteFile } from './sqlite-write.js';
import { zipStored } from './zip-write.js';

const FIELDS = ['Question', 'Context', 'Options', 'Answer', 'Explanation', 'Link'];

const FRONT = `<div class="vm">
{{#Context}}<div class="vm-context">{{Context}}</div>{{/Context}}
<div class="vm-q">{{Question}}</div>
{{#Options}}<div class="vm-options">{{Options}}</div>{{/Options}}
</div>`;

const BACK = `{{FrontSide}}
<hr id="answer">
<div class="vm">
<div class="vm-key">{{Answer}}</div>
{{#Explanation}}<div class="vm-why">{{Explanation}}</div>{{/Explanation}}
{{#Link}}<p class="vm-link">{{Link}}</p>{{/Link}}
</div>`;

// No ground and no ink of its own: the card stands on whatever theme the student has in Anki, day or night, so
// its lines and tints are see-through and read on both.
const CSS = `.card { margin: 0; padding: 16px; font-family: -apple-system, "Sarabun", "Noto Sans Thai", "Leelawadee UI", sans-serif; font-size: 18px; line-height: 1.7; text-align: left; }
.vm { max-width: 640px; margin: 0 auto; }
.vm-q { font-weight: 600; }
.vm-context { margin-bottom: 16px; padding: 12px 14px; border: 1px solid rgba(128, 128, 128, 0.4); border-radius: 12px; font-size: 16px; }
.vm-context img { display: block; max-width: 100%; height: auto; margin: 0 auto; border-radius: 8px; background: white; }
.vm-options { margin-top: 14px; }
.vm-option { display: flex; gap: 10px; padding: 8px 12px; margin-top: 8px; border: 1px solid rgba(128, 128, 128, 0.4); border-radius: 10px; }
.vm-option b { flex: none; opacity: 0.65; }
hr { max-width: 640px; margin: 20px auto; border: 0; border-top: 1px solid rgba(128, 128, 128, 0.4); }
.vm-key { padding: 10px 14px; border-radius: 10px; font-weight: 600; background: rgba(96, 150, 96, 0.24); }
.vm-why { margin-top: 14px; font-size: 17px; }
.vm-link { margin: 18px 0 0; font-size: 15px; }
table { width: 100%; border-collapse: collapse; font-size: 15px; }
th, td { padding: 6px 8px; border: 1px solid rgba(128, 128, 128, 0.4); text-align: left; vertical-align: top; }`;

// The note type keeps one number, so every deck sent from any of the sites
// shares it instead of adding another "VetMock" to the student's list.
const MODEL_ID = 1766534400000;

const TABLES = {
  col: 'CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null)',
  notes: 'CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null)',
  cards: 'CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null)',
  revlog: 'CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null)',
  graves: 'CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null)',
};

const model = (deckId, seconds) => ({
  id: MODEL_ID,
  name: 'VetMock',
  type: 0,
  mod: seconds,
  usn: -1,
  sortf: 0,
  did: deckId,
  tmpls: [{ name: 'Card 1', ord: 0, qfmt: FRONT, afmt: BACK, bqfmt: '', bafmt: '', did: null }],
  flds: FIELDS.map((name, ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] })),
  css: CSS,
  latexPre: '\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n',
  latexPost: '\\end{document}',
  req: [[0, 'any', [0]]],
  tags: [],
  vers: [],
});

const deck = (id, name, seconds) => ({
  id, name, desc: '', mod: seconds, usn: -1, dyn: 0, conf: 1, collapsed: false, browserCollapsed: false,
  extendNew: 0, extendRev: 0, newToday: [0, 0], revToday: [0, 0], lrnToday: [0, 0], timeToday: [0, 0],
});

const DECK_OPTIONS = {
  1: {
    id: 1, name: 'Default', mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false,
    new: { bury: true, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 7], order: 1, perDay: 20, separate: true },
    rev: { bury: true, ease4: 1.3, fuzz: 0.05, ivlFct: 1, maxIvl: 36500, minSpace: 1, perDay: 200 },
    lapse: { delays: [10], leechAction: 0, leechFails: 8, minInt: 1, mult: 0 },
  },
};

/** The words of a field without its markup: what Anki sorts by and checks for doubles. */
const bare = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** The first eight digits of a SHA-1, as Anki keeps them beside each note. */
async function checksum(text) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return 0;
  return new DataView(await subtle.digest('SHA-1', new TextEncoder().encode(text))).getUint32(0);
}

/** One 32-bit number for one text (FNV-1a). */
function numberOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h;
}

/** One number for one deck name, in the range Anki gives its decks (milliseconds). */
const deckNumber = (name) => 1500000000000 + numberOf(name);

/** A data: address as its bytes. Read here, not fetched: a page's own rules may not let it fetch one. */
function dataBytes(src) {
  const [head, body] = [src.slice(0, src.indexOf(',')), src.slice(src.indexOf(',') + 1)];
  if (!/;base64$/i.test(head)) return new TextEncoder().encode(decodeURIComponent(body));
  return Uint8Array.from(atob(decodeURIComponent(body)), (c) => c.charCodeAt(0));
}

/**
 * A picture's bytes for a deck, or null when it could not be fetched (the card then keeps the picture's
 * web address, and shows it once there is a connection).
 * @param {string} src
 */
export async function pictureBytes(src) {
  try {
    if (src.startsWith('data:')) return dataBytes(src);
    const res = await fetch(src);
    if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '')) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch { return null; }
}

/** The name a picture goes by inside a deck: its own path, flat; a picture written into the page is told by what it holds. */
export const pictureName = (src) => (src.startsWith('data:')
  ? `vetmock-${numberOf(src).toString(36)}.${/^data:image\/([a-z]+)/i.exec(src)?.[1].toLowerCase() || 'png'}`
  : `vetmock${src.split(/[?#]/)[0].replace(/[^\w.]+/g, '-')}`);

/** A package as the file a page hands over. */
export async function apkgFile(name, pack) {
  return new File([await buildApkg(pack)], `${name}.apkg`, { type: 'application/octet-stream' });
}

/**
 * One option of a question, as the card shows it.
 * @param {string} letter @param {string} html
 */
export const optionRow = (letter, html) => `<div class="vm-option"><b>${letter}</b><span>${html}</span></div>`;

/**
 * @typedef {object} ApkgCard
 * @property {string} id one per question, the same every time it is sent
 * @property {string} question HTML; never empty
 * @property {string} [context] a passage or a figure, before the question
 * @property {string} [options] optionRow()s
 * @property {string} answer HTML
 * @property {string} [deck] the deck this card goes to, where it is not the package's own
 * @property {string} [explanation]
 * @property {string} [link] an <a> back to the question
 * @property {string[]} [tags]
 */

/**
 * @param {{ deck: string, cards: ApkgCard[], media?: Array<{ name: string, bytes: Uint8Array }>, now?: Date }} o
 *   deck: "A::B" nests; media names are what the cards' <img src> say
 * @returns {Promise<Uint8Array>}
 */
export async function buildApkg({ deck: deckName, cards, media = [], now = new Date() }) {
  const ms = now.getTime();
  const seconds = Math.floor(ms / 1000);
  const deckId = deckNumber(deckName);
  // The Default deck is part of every collection; each named deck is there once.
  const decks = { 1: deck(1, 'Default', seconds) };
  for (const name of new Set([deckName, ...cards.map((c) => c.deck || deckName)])) decks[deckNumber(name)] = deck(deckNumber(name), name, seconds);
  const notes = await Promise.all(cards.map(async (c, i) => {
    const fields = [c.question, c.context, c.options, c.answer, c.explanation, c.link].map((v) => String(v ?? '').replace(/\x1f/g, ' '));
    const sort = bare(fields[0]);
    const tags = (c.tags || []).map((t) => String(t).trim().replace(/\s+/g, '_')).filter(Boolean);
    return {
      rowid: ms + i,
      // A sort field of digits alone would be kept as a number by the column's type.
      values: [null, `vetmock:${c.id}`, MODEL_ID, seconds, -1, tags.length ? ` ${tags.join(' ')} ` : '', fields.join('\x1f'), /^[\d\s.+-]*$/.test(sort) ? `${sort}\u00a0` : sort, await checksum(sort), 0, ''],
    };
  }));
  const conf = { activeDecks: [1], curDeck: 1, newSpread: 0, collapseTime: 1200, timeLim: 0, estTimes: true, dueCounts: true, curModel: String(MODEL_ID), nextPos: cards.length + 1, sortType: 'noteFld', sortBackwards: false, addToCur: true };
  const json = JSON.stringify;
  const database = sqliteFile([
    { name: 'col', sql: TABLES.col, rows: [{ rowid: 1, values: [null, seconds, ms, ms, 11, 0, 0, 0, json(conf), json({ [MODEL_ID]: model(deckId, seconds) }), json(decks), json(DECK_OPTIONS), '{}'] }] },
    { name: 'notes', sql: TABLES.notes, rows: notes },
    { name: 'cards', sql: TABLES.cards, rows: notes.map((n, i) => ({ rowid: ms + i, values: [null, n.rowid, cards[i].deck ? deckNumber(cards[i].deck) : deckId, 0, seconds, -1, 0, 0, i + 1, 0, 0, 0, 0, 0, 0, 0, 0, ''] })) },
    { name: 'revlog', sql: TABLES.revlog },
    { name: 'graves', sql: TABLES.graves },
  ]);
  return zipStored([
    { name: 'collection.anki2', bytes: database },
    { name: 'media', bytes: new TextEncoder().encode(json(Object.fromEntries(media.map((m, i) => [i, m.name])))) },
    ...media.map((m, i) => ({ name: String(i), bytes: m.bytes })),
  ], now);
}
