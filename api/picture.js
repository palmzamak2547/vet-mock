// ============================================================
// /pictures/<width>/<place>.jpg — a figure of VetMock as a JPEG
// ============================================================
// The figures under public/figures are WebP, which a LINE card and an older
// phone do not show, and which no other site may embed. Athene shows them there
// (ai/pictures.js writes these addresses), so vercel.json rewrites
// /pictures/1280/film/dog-chest.jpg here and the edge keeps the answer.
//
// The input is an address anyone can type, so it is looked up, never followed:
// three widths, and only a figure ai/picture-files.js lists. Anything else is a 404
// before a byte is fetched. The figure is read from our own site by the path
// on that list, and drawn new, without its metadata.
import sharp from 'sharp';
import { SITE } from './_lib/ai/config.js';
import { isShownPicture, pictureFile, PICTURE_WIDTHS } from './_lib/ai/picture-files.js';

sharp.cache(false);
sharp.concurrency(1);

const MAX_BYTES = 8 * 1024 * 1024;

/** @returns {{ src: string, width: number } | null} */
export function readPicture(query) {
  const width = Number(query?.w);
  const at = typeof query?.at === 'string' ? query.at : '';
  if (!PICTURE_WIDTHS.includes(width) || !/^[^\s?#\\]{3,300}$/.test(at)) return null;
  const src = pictureFile(at);
  return isShownPicture(src) ? { src, width } : null;
}

export default async function handler(req, res, { fetchImpl = fetch } = {}) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).end();
  }
  const asked = readPicture(req.query);
  if (!asked) {
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600');
    return res.status(404).end();
  }
  try {
    const got = await fetchImpl(`${SITE}${encodeURI(asked.src)}`, { signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (!got.ok) throw new Error(`figure ${got.status}`);
    const bytes = Buffer.from(await got.arrayBuffer());
    if (bytes.length > MAX_BYTES) throw new Error('figure too large');
    // A drawing with a clear ground is drawn for a white page; without this a JPEG turns it black.
    const jpeg = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .rotate().flatten({ background: '#ffffff' })
      .resize({ width: asked.width, height: asked.width === 960 ? 960 : asked.width * 2, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: asked.width <= 480 ? 76 : 84, mozjpeg: true, progressive: true })
      .toBuffer();
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=31536000, stale-while-revalidate=2592000');
    return res.status(200).send(jpeg);
  } catch (err) {
    console.error('[picture] failed', String(err?.message || err).slice(0, 200));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).end();
  }
}
