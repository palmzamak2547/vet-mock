// A small DICOM file made of the elements a test names: Explicit VR Little Endian, pixels as they are.
export const us = (...n) => { const b = Buffer.alloc(2 * n.length); n.forEach((v, i) => b.writeUInt16LE(v & 0xffff, i * 2)); return b; };

function element([group, el, vr, value]) {
  const words = (s) => Buffer.from(s.length % 2 ? s + (vr === 'UI' ? '\0' : ' ') : s, 'latin1');
  const data = typeof value === 'string' ? words(value) : value;
  const long = ['OB', 'OW'].includes(vr);
  const head = Buffer.alloc(long ? 12 : 8);
  head.writeUInt16LE(group, 0);
  head.writeUInt16LE(el, 2);
  head.write(vr, 4, 2, 'latin1');
  if (long) head.writeUInt32LE(data.length, 8); else head.writeUInt16LE(data.length, 6);
  return Buffer.concat([head, data]);
}

/** `more` are [group, element, VR, words or bytes], in place of the plain ones of a 12-bit radiograph. */
export function dicomFile({ rows = 2, columns = 3, pixels = us(0, 100, 200, 300, 400, 500), more = [] } = {}) {
  const plain = [
    [0x0008, 0x0016, 'UI', '1.2.840.10008.5.1.4.1.1.7'], [0x0008, 0x0018, 'UI', '1.2.826.0.1.3680043.8.498.2026122501'],
    [0x0008, 0x0060, 'CS', 'DX'], [0x0028, 0x0002, 'US', us(1)], [0x0028, 0x0004, 'CS', 'MONOCHROME2'],
    [0x0028, 0x0010, 'US', us(rows)], [0x0028, 0x0011, 'US', us(columns)], [0x0028, 0x0100, 'US', us(16)],
    [0x0028, 0x0101, 'US', us(12)], [0x0028, 0x0102, 'US', us(11)], [0x0028, 0x0103, 'US', us(0)], [0x7fe0, 0x0010, 'OW', pixels],
  ];
  const all = [...plain.filter((p) => !more.some((m) => m[0] === p[0] && m[1] === p[1])), ...more].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const meta = Buffer.concat([
    [0x0002, 0x0001, 'OB', Buffer.from([0, 1])], [0x0002, 0x0002, 'UI', '1.2.840.10008.5.1.4.1.1.7'],
    [0x0002, 0x0003, 'UI', '1.2.826.0.1.3680043.8.498.2026122501'], [0x0002, 0x0010, 'UI', '1.2.840.10008.1.2.1'],
  ].map(element));
  const length = Buffer.alloc(4);
  length.writeUInt32LE(meta.length);
  return Buffer.concat([Buffer.alloc(128), Buffer.from('DICM'), element([0x0002, 0x0000, 'UL', length]), meta, ...all.map(element)]);
}
