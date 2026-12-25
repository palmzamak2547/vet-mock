// Opens one DICOM file away from the page: reads it, decodes the picture and
// turns its numbers into grey each time the light changes. The page keeps only
// the canvas, so a 14 MB radiograph never holds up a finger. One worker per
// open film: closing the film ends the worker, and everything goes with it.
//
// The codecs are WebAssembly, and vercel.json lets only this worker's file
// compile it (`/assets/film-worker-*.js`): keep the name, or change both.
import dicomParser from 'dicom-parser';
import { decodeImageFrame } from '../../../node_modules/@cornerstonejs/dicom-image-loader/dist/esm/decodeImageFrameWorker.js';
import { detailsOf, firstFrame, frameOf, lightsOf, paintColour, paintGrey, paletteOf, stepFor } from './pixels.js';

const DEFAULT_SYNTAX = '1.2.840.10008.1.2';
let film = null;

async function open(buffer) {
  const ds = dicomParser.parseDicom(new Uint8Array(buffer));
  const frame = frameOf(ds);
  const syntax = (ds.string('x00020010') || DEFAULT_SYNTAX).trim();
  const bytes = firstFrame(ds, dicomParser, frame);
  const decoded = await decodeImageFrame({ ...frame }, syntax, bytes, {}, { preScale: { enabled: false } });
  const pixels = decoded.pixelData;
  if (!pixels?.length || pixels.length < frame.rows * frame.columns) throw new Error('the picture did not decode');
  const colour = frame.samplesPerPixel >= 3 || frame.photometricInterpretation === 'PALETTE COLOR';
  const details = detailsOf(ds);
  film = {
    frame,
    pixels,
    colour,
    fromJpeg: /^1\.2\.840\.10008\.1\.2\.4\./.test(syntax),
    palette: frame.photometricInterpretation === 'PALETTE COLOR' ? paletteOf(ds) : null,
    // MONOCHROME1 stores the lightest tissue as the smallest number.
    negative: frame.photometricInterpretation === 'MONOCHROME1',
  };
  return {
    width: frame.columns,
    height: frame.rows,
    colour,
    modality: details.modality,
    species: details.species,
    spacing: details.spacing,
    lights: colour ? null : lightsOf(pixels, details, film.negative),
  };
}

function paint({ lo, hi, invert, draft }) {
  const { frame, pixels, colour, palette, fromJpeg, negative } = film;
  const step = stepFor(frame.columns, frame.rows, draft ? 700_000 : undefined);
  if (colour) return paintColour(pixels, frame, { step, palette, fromJpeg });
  return paintGrey(pixels, frame.columns, frame.rows, { lo, hi, invert: Boolean(invert) !== negative }, step);
}

self.addEventListener('message', async ({ data: message }) => {
  if (!message?.film) return; // the decoder package listens on this worker too
  try {
    if (message.film === 'open') {
      const info = await open(message.buffer);
      self.postMessage({ film: message.film, id: message.id, value: info });
    } else {
      const picture = paint(message);
      self.postMessage({ film: message.film, id: message.id, value: picture }, [picture.data.buffer]);
    }
  } catch (error) {
    self.postMessage({ film: message.film, id: message.id, failed: String(error?.message || error) });
  }
});
