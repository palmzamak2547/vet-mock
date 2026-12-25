// What a list of a note is, read from how it was written. A list where every line begins with its own name
// ("Virus: …", "Bacteria: …", or all of them "5 ส.ค. — …") is a small table, and one where every line is a name and a share ("Virus 23%") is a
// row of bars. Anything less regular stays the list it was: no word is added, dropped or moved.
const MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
const LONGEST = 34;

/** How wide a name stands: Thai vowel and tone marks take no room of their own. */
const letters = (text) => text.replace(/\*\*/g, '').replace(MARKS, '').length;
const whole = (text) => (text.match(/\*\*/g) || []).length % 2 === 0;

const COLON = /:(?:\*\*)?\s+\S/;
const DASH = /\s[—–]\s+\S/;

/** @param {unknown} line @param {RegExp} mark @returns {{ label: string, text: string } | null} */
function named(line, mark) {
  if (line && typeof line === 'object') {
    const { label, value } = /** @type {{ label?: unknown, value?: unknown }} */ (line);
    return typeof label === 'string' && typeof value === 'string' && label.trim() && value.trim() ? { label: label.trim(), text: value.trim() } : null;
  }
  if (typeof line !== 'string') return null;
  const at = line.search(mark);
  if (at < 1) return null;
  let label = line.slice(0, at).trim();
  let text = line.slice(at + (mark === DASH ? 2 : 1)).trim();
  if (text.startsWith('**') && !whole(label)) { label += '**'; text = text.slice(2).trim(); } // **Name:** text
  if (!whole(label) && !whole(text)) { label += '**'; text = `**${text}`; } // **Name: text**
  if (!text || !whole(label) || !whole(text) || /[.;?!]\s|[([][^)\]]*$/.test(label)) return null;
  return { label: label.replace(/\*\*/g, '').trim(), text };
}

/** @param {unknown[]} lines @returns {{ rows: { label: string, text: string }[], wide: number } | null} */
export const labelledRows = (lines) => rowsBy(lines, COLON) || rowsBy(lines, DASH);

function rowsBy(lines, mark) {
  if (!Array.isArray(lines) || lines.length < 2) return null;
  const rows = [];
  for (const line of lines) {
    const row = named(line, mark);
    if (!row || letters(row.label) > LONGEST) return null;
    rows.push(row);
  }
  if (new Set(rows.map((row) => row.label)).size !== rows.length) return null;
  return { rows, wide: Math.max(...rows.map((row) => letters(row.label))) };
}

/** @param {unknown[]} lines @returns {{ label: string, share: number, said: string }[] | null} */
export function shareRows(lines) {
  if (!Array.isArray(lines) || lines.length < 3) return null;
  const rows = [];
  for (const line of lines) {
    const hit = typeof line === 'string' && line.replace(/\*\*/g, '').trim().match(/^([^\d%:=]+?)\s*[:=]?\s*(\d{1,3}(?:\.\d+)?)%$/);
    if (!hit || Number(hit[2]) > 100) return null;
    rows.push({ label: hit[1].trim(), share: Number(hit[2]), said: `${hit[2]}%` });
  }
  return rows;
}

/** A boxed remark written with its own sign in front: the box draws one already. @param {string} text */
export const withoutSign = (text) => text.replace(/^[\u26A0\u{1F4A1}\u{1F6A9}]\uFE0F?\s*/u, '');
