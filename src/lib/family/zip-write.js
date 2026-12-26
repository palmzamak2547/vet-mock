// ============================================================
// zip-write.js: files into one zip, stored as they are
// ============================================================
// Enough of the format (PKWARE APPNOTE) for an Anki deck: every entry stored
// without compression, ASCII names, no folders, under 4 GB. A figure is
// compressed already and the text of a deck is small.
// ============================================================

const TABLE = new Uint32Array(256).map((_, i) => {
  let c = i;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * @param {Array<{ name: string, bytes: Uint8Array }>} files
 * @returns {Uint8Array}
 */
export function zipStored(files, now = new Date()) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const directory = [];
  let at = 0;
  const push = (list, bytes) => { list.push(bytes); return bytes.length; };
  for (const { name, bytes } of files) {
    const label = new TextEncoder().encode(name);
    const crc = crc32(bytes);
    const common = (view, o) => {
      view.setUint16(o, 0, true); // flags
      view.setUint16(o + 2, 0, true); // stored
      view.setUint16(o + 4, time, true);
      view.setUint16(o + 6, date, true);
      view.setUint32(o + 8, crc, true);
      view.setUint32(o + 12, bytes.length, true);
      view.setUint32(o + 16, bytes.length, true);
      view.setUint16(o + 20, label.length, true);
    };
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 10, true);
    common(local, 6);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 10, true);
    entry.setUint16(6, 10, true);
    common(entry, 8);
    entry.setUint32(42, at, true);
    push(directory, new Uint8Array(entry.buffer));
    push(directory, label);
    at += push(parts, new Uint8Array(local.buffer)) + push(parts, label) + push(parts, bytes);
  }
  const size = directory.reduce((n, b) => n + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  const all = [...parts, ...directory, new Uint8Array(end.buffer)];
  const out = new Uint8Array(at + size + 22);
  let o = 0;
  for (const bytes of all) { out.set(bytes, o); o += bytes.length; }
  return out;
}
