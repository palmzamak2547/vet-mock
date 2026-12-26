// The sums behind a DICOM picture: which bytes are the first frame, how its
// numbers become grey, and which light to begin with. No DOM and no worker
// here, so the unit tests run the shipped code (tests/unit/film-pixels.test.mjs).
//
// The picture used to be drawn by Cornerstone through WebGL, as a floating
// point texture. A phone whose graphics chip lacks OES_texture_float_linear
// (common on Android) drew that texture black, with the tools ready around it
// (24 Dec 2026). A film is one still picture: a plain canvas shows it on every
// device, and 1.7 MB of viewer code need not come down first.

const text = (ds, tag) => { try { return (ds.string(tag) || '').trim(); } catch { return ''; } };
const uint16 = (ds, tag, fallback) => { try { return ds.uint16(tag) ?? fallback; } catch { return fallback; } };
const number = (ds, tag, index = 0) => {
  const part = text(ds, tag).split('\\')[index];
  const value = part === undefined || part === '' ? NaN : Number(part);
  return Number.isFinite(value) ? value : null;
};

/** What the file says about its picture, in the shape the decoders take. */
export function frameOf(ds) {
  const rows = uint16(ds, 'x00280010', 0);
  const columns = uint16(ds, 'x00280011', 0);
  const bitsAllocated = uint16(ds, 'x00280100', 16);
  return {
    rows,
    columns,
    samplesPerPixel: uint16(ds, 'x00280002', 1),
    photometricInterpretation: text(ds, 'x00280004') || 'MONOCHROME2',
    planarConfiguration: uint16(ds, 'x00280006', 0),
    bitsAllocated,
    bitsStored: uint16(ds, 'x00280101', bitsAllocated),
    pixelRepresentation: uint16(ds, 'x00280103', 0),
  };
}

const FLAT = ['CR', 'DX', 'RG', 'RF', 'PX', 'XA', 'MG', 'DR'];

/**
 * How large one pixel is, in mm, going down the picture, and how much wider
 * than tall it is. `at` tells where that holds: 'animal', or 'plate' for a
 * radiograph whose file knows only its detector (the shadow there is a little
 * larger than the animal). DICOM keeps the two apart as Pixel Spacing and
 * Imager Pixel Spacing; a radiograph that gives the same number for both was
 * never calibrated to the animal.
 */
export function spacingOf(ds) {
  const pair = (tag) => [number(ds, tag, 0), number(ds, tag, 1)];
  const animal = pair('x00280030');
  const plate = pair('x00181164');
  const flat = FLAT.includes(text(ds, 'x00080060'));
  const own = animal[0] > 0;
  const [down, across] = own ? animal : plate;
  if (!(down > 0)) {
    const shape = pair('x00280034'); // a ratio only: tall, then wide
    return { mm: null, wide: shape[0] > 0 && shape[1] > 0 ? shape[1] / shape[0] : 1, at: null };
  }
  const same = own && plate[0] > 0 && Math.abs(animal[0] - plate[0]) < 1e-6;
  return { mm: down, wide: across > 0 ? across / down : 1, at: !own || (flat && same) ? 'plate' : 'animal' };
}

/** What the page shows beside the picture, and what the light is worked out from. */
export function detailsOf(ds) {
  let padding = null;
  if (ds.elements.x00280120) {
    const signed = uint16(ds, 'x00280103', 0) === 1;
    try { padding = (signed ? ds.int16('x00280120') : ds.uint16('x00280120')) ?? null; } catch { /* no such value */ }
  }
  return {
    modality: text(ds, 'x00080060'),
    species: text(ds, 'x00102201'),
    spacing: spacingOf(ds),
    padding,
    slope: number(ds, 'x00281053') || 1,
    intercept: number(ds, 'x00281052') ?? 0,
    center: number(ds, 'x00281050'),
    width: number(ds, 'x00281051'),
  };
}

/** The bytes of the first frame, as stored (still compressed when the file is). */
export function firstFrame(ds, parser, frame) {
  const element = ds.elements.x7fe00010 || ds.elements.x7fe00008;
  if (!element || !frame.rows || !frame.columns) throw new Error('no picture in the file');
  if (element.encapsulatedPixelData) {
    const frames = Math.max(1, Number(text(ds, 'x00280008')) || 1);
    const parts = element.fragments.length;
    if (frames === 1 || frames === parts) return parser.readEncapsulatedPixelDataFromFragments(ds, element, 0, frames === 1 ? parts : 1);
    const table = element.basicOffsetTable?.length ? element.basicOffsetTable : parser.createJPEGBasicOffsetTable(ds, element);
    return parser.readEncapsulatedImageFrame(ds, element, 0, table);
  }
  const size = Math.ceil((frame.rows * frame.columns * frame.samplesPerPixel * frame.bitsAllocated) / 8);
  if (element.length < size) throw new Error('the picture is cut short');
  return ds.byteArray.subarray(element.dataOffset, element.dataOffset + size);
}

/**
 * Darkest and brightest values worth showing. The margin the machine filled in
 * (padding) is left out, and so is one flat value at either end that covers
 * more than a twentieth of the picture: that is the plate outside the beam,
 * stored as the smallest number or, in a MONOCHROME1 file, as the largest.
 */
export function greyRange(pixels, { padding = null, from = 0.01, to = 0.99 } = {}) {
  const most = 200_000;
  const stride = Math.max(1, Math.floor(pixels.length / most));
  let values = [];
  for (let i = 0; i < pixels.length; i += stride) if (pixels[i] !== padding) values.push(pixels[i]);
  if (values.length < 2) return { lo: 0, hi: 1 };
  values = Float64Array.from(values).sort();
  let first = 0;
  while (first < values.length && values[first] === values[0]) first += 1;
  if (first > values.length / 20 && first < values.length - 1) values = values.subarray(first);
  let last = values.length;
  while (last > 0 && values[last - 1] === values[values.length - 1]) last -= 1;
  if (values.length - last > values.length / 20 && last > 1) values = values.subarray(0, last);
  const at = (share) => values[Math.min(values.length - 1, Math.max(0, Math.round((values.length - 1) * share)))];
  const lo = at(from);
  const hi = at(to);
  return hi > lo ? { lo, hi } : { lo: values[0], hi: Math.max(values[0] + 1, values[values.length - 1]) };
}

/**
 * The lights a student can choose. A CT stores real density, so its windows are
 * the usual ones in Hounsfield units. The numbers of a radiograph mean nothing
 * outside its own machine, so there a light is a share of this picture's greys,
 * counted from the dark end: in a MONOCHROME1 file (`negative`) from the top.
 */
export function lightsOf(pixels, details, negative = false) {
  const { padding, slope, intercept, center, width, modality } = details;
  const lights = { auto: greyRange(pixels, { padding }) };
  if (center !== null && width > 0) {
    lights.file = { lo: (center - width / 2 - intercept) / slope, hi: (center + width / 2 - intercept) / slope };
  }
  if (modality === 'CT') {
    const hounsfield = (level, span) => ({ lo: (level - span / 2 - intercept) / slope, hi: (level + span / 2 - intercept) / slope });
    lights.soft = hounsfield(40, 400);
    lights.bone = hounsfield(500, 2000);
    lights.lung = hounsfield(-600, 1500);
    if (lights.file) lights.auto = lights.file;
  } else {
    const share = (from, to) => greyRange(pixels, negative ? { padding, from: 1 - to, to: 1 - from } : { padding, from, to });
    lights.soft = share(0.2, 0.92);
    lights.bone = share(0.5, 0.999);
    lights.lung = share(0.002, 0.6);
  }
  return lights;
}

/** The step that keeps a canvas inside what a phone can hold. */
export function stepFor(width, height, most = 12_000_000) {
  let step = 1;
  while (Math.floor(width / step) * Math.floor(height / step) > most) step += 1;
  return step;
}

/** Grey numbers to a picture. `step` takes every nth pixel, for a quick draft while a finger moves. */
export function paintGrey(pixels, width, height, { lo, hi, invert = false }, step = 1) {
  const w = Math.max(1, Math.floor(width / step));
  const h = Math.max(1, Math.floor(height / step));
  const out = new Uint32Array(w * h);
  const scale = 255 / Math.max(1e-6, hi - lo);
  for (let y = 0; y < h; y += 1) {
    let from = y * step * width;
    const row = y * w;
    for (let x = 0; x < w; x += 1, from += step) {
      let grey = (pixels[from] - lo) * scale;
      grey = grey < 0 ? 0 : grey > 255 ? 255 : grey;
      const g = invert ? 255 - Math.trunc(grey) : Math.trunc(grey);
      out[row + x] = 0xff000000 | (g << 16) | (g << 8) | g;
    }
  }
  return { data: new Uint8ClampedArray(out.buffer), width: w, height: h };
}

/** An RGB, YBR or palette picture, as a colour picture. Light only brightens it. */
export function paintColour(pixels, frame, { step = 1, palette = null, fromJpeg = false } = {}) {
  const { columns, rows, photometricInterpretation: kind, planarConfiguration } = frame;
  const w = Math.max(1, Math.floor(columns / step));
  const h = Math.max(1, Math.floor(rows / step));
  const out = new Uint8ClampedArray(w * h * 4);
  const plane = columns * rows;
  const planar = planarConfiguration === 1 && !fromJpeg;
  // The JPEG decoders hand back red, green and blue, pixel by pixel.
  const ybr = /^YBR_FULL/.test(kind) && !fromJpeg;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const at = y * step * columns + x * step;
      let a; let b; let c;
      if (palette) {
        const entry = Math.min(palette.red.length - 1, Math.max(0, pixels[at] - palette.first));
        a = palette.red[entry]; b = palette.green[entry]; c = palette.blue[entry];
      } else if (planar) { a = pixels[at]; b = pixels[plane + at]; c = pixels[2 * plane + at]; } else {
        a = pixels[at * 3]; b = pixels[at * 3 + 1]; c = pixels[at * 3 + 2];
      }
      if (ybr) {
        const blue = b - 128; const red = c - 128; const light = a;
        a = light + 1.402 * red; b = light - 0.344136 * blue - 0.714136 * red; c = light + 1.772 * blue;
      }
      const to = (y * w + x) * 4;
      out[to] = a; out[to + 1] = b; out[to + 2] = c; out[to + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

/** The colour table of a PALETTE COLOR picture, brought to 8 bits. */
export function paletteOf(ds) {
  const about = ds.elements.x00281101;
  if (!about) return null;
  const count = ds.uint16('x00281101', 0) || 65536;
  const first = ds.uint16('x00281101', 1) || 0;
  const bits = ds.uint16('x00281101', 2) || 16;
  const table = (tag) => {
    const element = ds.elements[tag];
    if (!element) return new Uint8Array(1);
    const values = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) {
      values[i] = element.length >= count * 2 ? ds.uint16(tag, i) >> (bits > 8 ? 8 : 0) : ds.byteArray[element.dataOffset + i];
    }
    return values;
  };
  return { first, red: table('x00281201'), green: table('x00281202'), blue: table('x00281203') };
}
