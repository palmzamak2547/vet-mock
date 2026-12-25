// A DICOM picture turned into grey (src/lib/film/pixels.js), over real small files.
import test from 'node:test';
import assert from 'node:assert/strict';
import dicomParser from 'dicom-parser';
import { dicomFile, us } from '../helpers/dicom-file.mjs';
import { detailsOf, firstFrame, frameOf, greyRange, lightsOf, paintColour, paintGrey, paletteOf, spacingOf, stepFor } from '../../src/lib/film/pixels.js';

/** That file, read by the parser the app uses. */
const file = (more = [], rest = {}) => dicomParser.parseDicom(new Uint8Array(dicomFile({ more, ...rest })));
const greys = (picture) => [...picture.data].filter((_, i) => i % 4 === 0);

test('the first frame is read as it is stored, and a file cut short is refused', () => {
  const ds = file();
  const frame = frameOf(ds);
  assert.deepEqual([frame.rows, frame.columns, frame.bitsStored], [2, 3, 12]);
  const bytes = firstFrame(ds, dicomParser, frame);
  assert.deepEqual([...new Uint16Array(bytes.slice().buffer)], [0, 100, 200, 300, 400, 500]);
  const short = file([], { rows: 9 });
  assert.throws(() => firstFrame(short, dicomParser, frameOf(short)), /cut short/);
});

test('grey goes from the low value to the high one, and the reverse is the exact reverse', () => {
  const pixels = Uint16Array.of(0, 100, 200, 300, 400, 500);
  const light = { lo: 100, hi: 400 };
  assert.deepEqual(greys(paintGrey(pixels, 3, 2, light)), [0, 0, 85, 170, 255, 255]);
  assert.deepEqual(greys(paintGrey(pixels, 3, 2, { ...light, invert: true })), [255, 255, 170, 85, 0, 0]);
  const whole = paintGrey(pixels, 3, 2, light);
  assert.ok([...whole.data].every((v, i) => i % 4 !== 3 || v === 255), 'every pixel is solid');
});

test('a draft takes every nth pixel, and a film too large for a phone is drawn in steps', () => {
  const pixels = Uint16Array.from({ length: 16 }, (_, i) => i);
  const draft = paintGrey(pixels, 4, 4, { lo: 0, hi: 15 }, 2);
  assert.deepEqual([draft.width, draft.height], [2, 2]);
  assert.deepEqual(greys(draft), [0, 2, 8, 10].map((v) => Math.floor((v / 15) * 255)));
  assert.equal(stepFor(2400, 3000), 1);
  assert.equal(stepFor(5000, 6000), 2);
});

test('the light leaves out the plate round the beam, whichever end of the numbers it is at', () => {
  const body = Array.from({ length: 1000 }, (_, i) => 2000 + i);
  const dark = Uint16Array.from([...Array(400).fill(7), ...body]);
  assert.ok(greyRange(dark).lo >= 2000, 'smallest number');
  const negative = Uint16Array.from([...Array(400).fill(4095), ...body]);
  assert.ok(greyRange(negative).hi <= 3000, 'largest number (MONOCHROME1)');
  assert.ok(greyRange(Uint16Array.from([...Array(400).fill(5000), ...body]), { padding: 5000 }).hi <= 3000, 'padding the file names');
  const flat = greyRange(new Uint16Array(50).fill(9));
  assert.ok(flat.hi > flat.lo, 'a picture of one grey still has a light');
});

test('a radiograph shares out its own greys: bone lies at the dense end in both kinds of file', () => {
  const pixels = Uint16Array.from({ length: 1001 }, (_, i) => i);
  const details = detailsOf(file());
  const bright = lightsOf(pixels, details);
  assert.ok(bright.bone.lo > 400 && bright.lung.hi < 700, JSON.stringify(bright));
  const reversed = lightsOf(pixels, details, true);
  assert.ok(reversed.bone.hi < 600 && reversed.lung.lo > 300, JSON.stringify(reversed));
  assert.equal(bright.file, undefined, 'no light "as the file says" when it says none');
});

test('a CT uses the usual windows in Hounsfield units, through slope and intercept', () => {
  const ds = file([[0x0008, 0x0060, 'CS', 'CT'], [0x0028, 0x1050, 'DS', '40'], [0x0028, 0x1051, 'DS', '400'], [0x0028, 0x1052, 'DS', '-1024'], [0x0028, 0x1053, 'DS', '2']]);
  const lights = lightsOf(Uint16Array.of(0, 1, 2), detailsOf(ds));
  assert.deepEqual(lights.soft, { lo: (40 - 200 + 1024) / 2, hi: (40 + 200 + 1024) / 2 });
  assert.deepEqual(lights.auto, lights.file, 'and begins in the light the file asks for');
});

test('the size of a pixel says whether it holds at the animal or only at the detector', () => {
  const plate = [0x0018, 0x1164, 'DS', '0.15\\0.15'];
  assert.deepEqual(spacingOf(file([plate])), { mm: 0.15, wide: 1, at: 'plate' });
  assert.deepEqual(spacingOf(file([plate, [0x0028, 0x0030, 'DS', '0.15\\0.15']])), { mm: 0.15, wide: 1, at: 'plate' }, 'copied over, not calibrated');
  assert.deepEqual(spacingOf(file([plate, [0x0028, 0x0030, 'DS', '0.12\\0.12']])), { mm: 0.12, wide: 1, at: 'animal' });
  assert.deepEqual(spacingOf(file()), { mm: null, wide: 1, at: null });
  assert.equal(spacingOf(file([[0x0028, 0x0030, 'DS', '0.5\\1']])).wide, 2, 'a pixel twice as wide as tall');
});

test('colour: planes, YBR and a palette all come out red, green and blue', () => {
  const frame = { columns: 1, rows: 1, photometricInterpretation: 'RGB', planarConfiguration: 0 };
  const rgb = (picture) => [...picture.data.slice(0, 3)];
  assert.deepEqual(rgb(paintColour(Uint8Array.of(10, 20, 30), frame)), [10, 20, 30]);
  assert.deepEqual(rgb(paintColour(Uint8Array.of(10, 99, 20, 98, 30, 97), { ...frame, columns: 2, planarConfiguration: 1 })), [10, 20, 30]);
  assert.deepEqual(rgb(paintColour(Uint8Array.of(76, 85, 255), { ...frame, photometricInterpretation: 'YBR_FULL' })), [254, 0, 0]);
  const ds = file([
    [0x0028, 0x0004, 'CS', 'PALETTE COLOR'], [0x0028, 0x1101, 'US', us(2, 5, 16)],
    [0x0028, 0x1201, 'OW', us(0, 0xff00)], [0x0028, 0x1202, 'OW', us(0, 0x8000)], [0x0028, 0x1203, 'OW', us(0, 0)],
  ]);
  assert.deepEqual(rgb(paintColour(Uint16Array.of(6), frame, { palette: paletteOf(ds) })), [255, 128, 0]);
});
