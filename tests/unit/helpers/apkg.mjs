// Reads an Anki deck package back: the zip, and the SQLite collection inside it.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';

/** The files of a stored zip, by its central directory, each checked against its CRC. */
export function unzip(bytes) {
  const b = Buffer.from(bytes);
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  assert.ok(end >= 0, 'an end record');
  const files = new Map();
  let at = b.readUInt32LE(end + 16);
  for (let i = 0; i < b.readUInt16LE(end + 10); i += 1) {
    assert.equal(b.readUInt32LE(at), 0x02014b50);
    const [crc, size, nameLength, extra, comment, local] = [b.readUInt32LE(at + 16), b.readUInt32LE(at + 24), b.readUInt16LE(at + 28), b.readUInt16LE(at + 30), b.readUInt16LE(at + 32), b.readUInt32LE(at + 42)];
    const name = b.toString('utf8', at + 46, at + 46 + nameLength);
    const from = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
    const body = b.subarray(from, from + size);
    assert.equal(crc32(body), crc, `the checksum of ${name}`);
    files.set(name, body);
    at += 46 + nameLength + extra + comment;
  }
  return files;
}

/** Opens the collection in a package and gives it to `read`. */
export function withCollection(files, read) {
  const dir = mkdtempSync(join(tmpdir(), 'apkg-'));
  writeFileSync(join(dir, 'c.anki2'), files.get('collection.anki2'));
  const db = new DatabaseSync(join(dir, 'c.anki2'), { readOnly: true });
  try { return read(db); } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
}
