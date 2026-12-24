// ============================================================
// sqlite-write.js: a small SQLite database, written from scratch
// ============================================================
// An Anki deck is a SQLite file in a zip. A SQLite engine for the browser is
// about a megabyte of WebAssembly; a file that is only ever written once, in
// row order, needs none of it. This writes format 3 as sqlite.org/fileformat2
// describes it: 4096-byte pages, UTF-8, rowid tables, long rows on overflow
// pages. No index, no update, no read. tests/unit/apkg.test.mjs opens the
// result with a real SQLite and asks it for an integrity check.
// ============================================================

const PAGE = 4096;
const utf8 = new TextEncoder();

/** SQLite's own varint: seven bits a byte, high bit set on all but the last (up to 2^53 here). */
export function varint(n) {
  const out = [n % 128];
  for (let v = Math.floor(n / 128); v > 0; v = Math.floor(v / 128)) out.unshift((v % 128) | 0x80);
  return out;
}

function bigEndian(n, size) {
  const out = new Array(size);
  let v = n < 0 ? n + 2 ** (size * 8) : n;
  for (let i = size - 1; i >= 0; i -= 1) { out[i] = v % 256; v = Math.floor(v / 256); }
  return out;
}

const INT_SIZES = [[1, 1], [2, 2], [3, 3], [4, 4], [5, 6]];

/** One value as [serial type, bytes]. */
function field(value) {
  if (value === null || value === undefined) return [0, []];
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new TypeError(`Not a whole number: ${value}`);
    if (value === 0) return [8, []];
    if (value === 1) return [9, []];
    for (const [type, size] of INT_SIZES) {
      const half = 2 ** (size * 8 - 1);
      if (value >= -half && value < half) return [type, bigEndian(value, size)];
    }
    throw new RangeError(`Too large: ${value}`);
  }
  const bytes = utf8.encode(String(value));
  return [13 + bytes.length * 2, bytes];
}

/** A row as a record: a header of serial types, then the values. */
function record(values) {
  const fields = values.map(field);
  const types = fields.flatMap(([type]) => varint(type));
  // The header counts its own length, whose varint can itself grow by a byte.
  let head = varint(types.length + 1);
  if (head.length > 1) head = varint(types.length + head.length);
  const size = head.length + types.length + fields.reduce((n, [, bytes]) => n + bytes.length, 0);
  const out = new Uint8Array(size);
  out.set(head, 0);
  out.set(types, head.length);
  let at = head.length + types.length;
  for (const [, bytes] of fields) { out.set(bytes, at); at += bytes.length; }
  return out;
}

class Pages {
  constructor() { this.list = []; }

  /** A new page; its number counts from 1. */
  add() { this.list.push(new Uint8Array(PAGE)); return this.list.length; }

  at(number) { return this.list[number - 1]; }
}

const put = (page, at, bytes) => page.set(bytes, at);

/** How much of a row stays in the table's page; the rest goes to overflow pages. */
function localSize(size) {
  const max = PAGE - 35;
  if (size <= max) return size;
  const min = Math.floor(((PAGE - 12) * 32) / 255) - 23;
  const wanted = min + ((size - min) % (PAGE - 4));
  return wanted <= max ? wanted : min;
}

/** One cell of a table's leaf: size, rowid, the row, and where the rest of it stands. */
function leafCell(pages, rowid, row) {
  const local = localSize(row.length);
  const head = [...varint(row.length), ...varint(rowid)];
  const cell = new Uint8Array(head.length + local + (local < row.length ? 4 : 0));
  cell.set(head, 0);
  cell.set(row.subarray(0, local), head.length);
  if (local < row.length) {
    let next = pages.add();
    cell.set(bigEndian(next, 4), head.length + local);
    for (let at = local; at < row.length; at += PAGE - 4) {
      const page = pages.at(next);
      page.set(row.subarray(at, at + PAGE - 4), 4);
      if (at + PAGE - 4 < row.length) { next = pages.add(); put(page, 0, bigEndian(next, 4)); }
    }
  }
  return cell;
}

/** Cells laid from the end of the page, their places listed after its header. */
function fill(page, { type, cells, rightmost = 0, offset = 0 }) {
  const head = type === 0x0d ? 8 : 12;
  let end = PAGE;
  cells.forEach((cell, i) => {
    end -= cell.length;
    page.set(cell, end);
    put(page, offset + head + i * 2, bigEndian(end, 2));
  });
  put(page, offset, [type, 0, 0, ...bigEndian(cells.length, 2), ...bigEndian(end, 2), 0]);
  if (type === 0x05) put(page, offset + 8, bigEndian(rightmost, 4));
}

/** Items into pages, as many as fit in each. */
function pack(items, head) {
  const groups = [];
  let room = 0;
  for (const item of items) {
    const need = item.cell.length + 2;
    if (!groups.length || need > room) { groups.push([]); room = PAGE - head; }
    groups.at(-1).push(item);
    room -= need;
  }
  return groups;
}

/** A table's rows as a b-tree; returns its root page. */
function writeTable(pages, rows, root) {
  const leaves = pack(rows.map(({ rowid, values }) => ({ rowid, cell: leafCell(pages, rowid, record(values)) })), 8);
  if (leaves.length < 2) {
    fill(pages.at(root), { type: 0x0d, cells: (leaves[0] || []).map((it) => it.cell) });
    return;
  }
  let level = leaves.map((group) => {
    const number = pages.add();
    fill(pages.at(number), { type: 0x0d, cells: group.map((it) => it.cell) });
    return { number, last: group.at(-1).rowid };
  });
  for (;;) {
    const groups = pack(level.map((it) => ({ ...it, cell: [...bigEndian(it.number, 4), ...varint(it.last)] })), 12);
    const top = groups.length === 1;
    level = groups.map((group) => {
      const number = top ? root : pages.add();
      const right = group.at(-1);
      fill(pages.at(number), { type: 0x05, cells: group.slice(0, -1).map((it) => it.cell), rightmost: right.number });
      return { number, last: right.last };
    });
    if (top) return;
  }
}

/**
 * A database file.
 * @param {Array<{ name: string, sql: string, rows?: Array<{ rowid: number, values: Array<string|number|null> }> }>} tables
 *   rows in rising rowid order; a column declared `integer primary key` is the rowid, so its value is null
 * @returns {Uint8Array}
 */
export function sqliteFile(tables) {
  const pages = new Pages();
  pages.add(); // the schema's
  const schema = tables.map(({ name, sql, rows = [] }, i) => {
    const root = pages.add();
    writeTable(pages, rows, root);
    return leafCell(pages, i + 1, record(['table', name, name, root, sql]));
  });
  const first = pages.at(1);
  fill(first, { type: 0x0d, cells: schema, offset: 100 });
  if (schema.reduce((n, cell) => n + cell.length + 2, 108) > PAGE) throw new RangeError('The schema does not fit its page');
  put(first, 0, utf8.encode('SQLite format 3\0'));
  put(first, 16, [...bigEndian(PAGE, 2), 1, 1, 0, 64, 32, 32]);
  put(first, 24, bigEndian(1, 4)); // the change counter
  put(first, 28, bigEndian(pages.list.length, 4));
  put(first, 40, bigEndian(1, 4)); // the schema's number
  put(first, 44, bigEndian(4, 4)); // its format
  put(first, 56, bigEndian(1, 4)); // UTF-8
  put(first, 92, bigEndian(1, 4)); // the change counter the size above is good for
  put(first, 96, bigEndian(3045000, 4));
  const out = new Uint8Array(pages.list.length * PAGE);
  pages.list.forEach((page, i) => out.set(page, i * PAGE));
  return out;
}
