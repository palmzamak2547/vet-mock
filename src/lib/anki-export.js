// ============================================================
// Questions as an Anki deck
// ============================================================
// One card per question: the front is the stem with its choices, the back the
// answer, the explanation and a way back to the question here. Every type the
// app grades has a back; an essay keeps its model answer. A passage or a
// figure comes first on the front, since the question cannot be answered
// without it, and the figure travels inside the deck, so the card works with
// no connection. Markdown bold and line breaks become HTML, a table
// (src/lib/rich-blocks.js) becomes a table, everything else is escaped, so a
// question can never inject markup into the card. The package itself is
// src/lib/family/apkg.js.
// ============================================================
import { splitBlocks } from './rich-blocks.js';
import { safeImageUrl } from './safe-url.js';
import { buildShortShareUrl } from './share-link.js';
import { fillKeyLine, fillStemNumbered, tfcKeyLine } from './fill-stem.js';
import { apkgFile, optionRow, pictureBytes, pictureName } from './family/apkg.js';

const ORIGIN = 'https://vetmock.com';

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Escaped text with **bold** and line breaks kept.
const html = (s) => esc(s).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');

const row = (cells, tag) => `<tr>${cells.map((c) => `<${tag}>${html(c)}</${tag}>`).join('')}</tr>`;
const table = (t) => `<table>${row(t.head, 'th')}${t.rows.map((r) => row(r, 'td')).join('')}</table>`;
// A passage or an explanation: its prose as text, its tables as tables.
const rich = (s) => splitBlocks(s).map((b) => (b.type === 'table' ? table(b) : html(b.text))).join('<br>');

const LETTERS = 'ABCDEFGHIJ';

// The words the card adds around a question. In English only around a question that is: one whose course has no
// English yet is sent in Thai whole.
const WORDS = {
  th: { yes: 'ถูก', no: 'ผิด', tf: 'ถูก หรือ ผิด', tfc: 'ถูก หรือ ผิด ถ้าผิด แก้เป็นอะไร', back: 'เปิดข้อนี้ใน VetMock' },
  en: { yes: 'True', no: 'False', tf: 'True or false', tfc: 'True or false. If false, what makes it true?', back: 'Open this question in VetMock' },
};
const wordsFor = (q, lang) => WORDS[lang === 'en' && !/[\u0E00-\u0E7F]/.test(q.q) ? 'en' : 'th'];
const rightOf = (q, p) => html(q.labels?.[p.right] || p.right);

/**
 * A figure is part of the question. One the app serves goes into the deck
 * under a name of its own; an allow-listed host keeps its address; a data:
 * image goes in as the file it is. Anything else (a blob: made on this
 * device, a host the app would not render) cannot leave the page, and the
 * question is left out and counted rather than sent without it.
 */
function figureOf(q) {
  const raw = q.image || q.imagePath;
  if (!raw) return { ok: true };
  const src = safeImageUrl(raw);
  if (!src || src.startsWith('blob:')) return { ok: false };
  if (src.startsWith('data:')) return { ok: true, src, address: src, name: pictureName(src) };
  if (src.startsWith('/')) return { ok: true, src, address: ORIGIN + src, name: pictureName(src) };
  return { ok: true, src, address: src };
}

function answer(q, w) {
  if (q.type === 'mcq') return Number.isInteger(q.answer) && q.options?.[q.answer] != null ? `${LETTERS[q.answer]}. ${html(q.options[q.answer])}` : '';
  if (q.type === 'tf') return q.answer === true ? w.yes : q.answer === false ? w.no : '';
  if (q.type === 'fill') return fillKeyLine(q, html);
  if (q.type === 'tfc') return [tfcKeyLine(q, html).replace(/^ถูก/, w.yes).replace(/^ผิด/, w.no), q.answer === false && q.fix?.sentence ? html(q.fix.sentence) : ''].filter(Boolean).join('<br>');
  if (q.type === 'match') return (q.pairs || []).map((p) => `${html(p.left)} → ${rightOf(q, p)}`).join('<br>');
  if (q.type === 'short' || q.type === 'essay') return html(q.model_answer || (q.keywords || []).join(', '));
  return '';
}

function options(q, w) {
  if (q.type === 'mcq' && Array.isArray(q.options)) return q.options.map((o, i) => optionRow(LETTERS[i], html(o))).join('');
  if (q.type === 'tf') return w.tf;
  if (q.type === 'tfc') return w.tfc;
  if (q.type === 'match' && Array.isArray(q.pairs)) return q.pairs.map((p) => html(p.left)).join('<br>');
  return '';
}

/**
 * Cards for these questions. Questions with no answer to show are left out,
 * and so are questions whose figure cannot leave the page (`noFigure`).
 * @param {any[]} questions
 * @param {{ subjectName?: (id: string) => string|undefined, lang?: 'th'|'en' }} [o]
 */
export function ankiCards(questions, { subjectName = () => undefined, lang = 'th' } = {}) {
  const cards = [];
  const figures = new Map();
  let noFigure = 0;
  for (const q of questions) {
    if (!q?.q) continue;
    const w = wordsFor(q, lang);
    const back = answer(q, w);
    if (!back) continue;
    const figure = figureOf(q);
    if (!figure.ok) { noFigure += 1; continue; }
    if (figure.name) figures.set(figure.name, figure);
    const passage = q.passage ? `${q.passage_title ? `<b>${html(q.passage_title)}</b><br>` : ''}${rich(q.passage)}` : '';
    const picture = figure.src ? `<img src="${esc(figure.name || figure.address)}">` : '';
    // A fill-in stem with several gaps numbers them, as the key on the back does.
    const stem = q.type === 'fill' && (q.blanks || []).length > 1 ? fillStemNumbered(q.q, q.blanks.length, (n) => `(${n}) ____`) : q.q;
    const link = buildShortShareUrl([q], ORIGIN);
    const name = subjectName(q.subject);
    cards.push({
      id: `${q.subject || ''}:${q.id}`,
      question: html(stem),
      context: [passage, picture].filter(Boolean).join('<br>'),
      options: options(q, w),
      answer: back,
      explanation: q.explain ? rich(q.explain) : '',
      link: link ? `<a href="${esc(link)}">${w.back}</a>` : '',
      deck: name ? `VetMock::${name.replace(/::+/g, ' ')}` : undefined,
      tags: ['vetmock', q.subject, ...(q.tags || [])].filter(Boolean),
    });
  }
  return { cards, figures: [...figures.values()], noFigure };
}

/**
 * The deck as a file. A figure that could not be fetched stays on the card by
 * its web address, so the card still shows it once there is a connection.
 * @returns {Promise<{ file: File|null, count: number, noFigure: number }>}
 */
export async function ankiDeck(questions, { subjectName, lang, name = 'vetmock', load = pictureBytes } = {}) {
  const { cards, figures, noFigure } = ankiCards(questions, { subjectName, lang });
  if (!cards.length) return { file: null, count: 0, noFigure };
  const media = [];
  await Promise.all(figures.map(async (f) => {
    const bytes = await load(f.src);
    if (bytes) { media.push({ name: f.name, bytes }); return; }
    for (const c of cards) c.context = c.context.replace(`src="${esc(f.name)}"`, `src="${esc(f.address)}"`);
  }));
  return { file: await apkgFile(name, { deck: 'VetMock', cards, media }), count: cards.length, noFigure };
}
