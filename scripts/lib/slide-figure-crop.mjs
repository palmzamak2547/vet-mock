// Cuts the lab photographs of the CROPS table (slide-figure-placements.mjs) to the slide itself.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

/**
 * What the table asks of the files as they are now. A file with its first size is to be cut; one with the size of the
 * part that stays is done; any other size means the picture was extracted anew and the row has to be looked at again.
 * @returns {Promise<{ todo: object[], problems: string[] }>}
 */
export async function cropsToDo(rows, publicDir = 'public') {
  const todo = [], problems = [];
  for (const row of rows) {
    const file = path.join(publicDir, row.figure);
    if (!fs.existsSync(file)) { problems.push(`${row.figure}: no such file`); continue; }
    const { width, height } = await sharp(file).metadata();
    const is = ([w, h]) => width === w && height === h;
    if (is(row.from)) todo.push(row);
    else if (!is(row.keep.slice(2))) problems.push(`${row.figure}: ${width}x${height}, neither its first size nor the cut one; look at it and write its row again`);
  }
  return { todo, problems };
}

export async function crop({ figure, keep: [left, top, width, height] }, { quality, publicDir = 'public' }) {
  const file = path.join(publicDir, figure);
  const cut = await sharp(fs.readFileSync(file)).extract({ left, top, width, height }).webp({ quality }).toBuffer();
  fs.writeFileSync(file, cut);
}
