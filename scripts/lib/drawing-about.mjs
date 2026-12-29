// What the picker and the board say of a sheet beside its picture: its name, who made it, its licence, and the page of
// the site where its parts are named. Read from the Atlas and from the shelf of real organs, never typed twice.
import { ATLAS_CATALOG } from '../../src/data/atlas-catalog.js';
import { SPECIMENS, sourceOf } from '../../src/data/specimens.js';
import { thumbSrc } from '../../src/lib/tissues.js';

export function aboutSheet({ id, group, th, scan, photo, focus }) {
  if (photo) {
    const row = SPECIMENS.find((specimen) => specimen.id === photo[0]), picture = row?.pictures.find(({ at }) => at === `specimens/${photo[1]}`);
    if (!picture) throw new Error(`${id}: ${photo[0]} has no picture ${photo[1]}`);
    const { by, licence } = sourceOf(picture), animal = (picture.animal || row.animal).th;
    return { id, group, th: th || (row.th.includes(animal) ? row.th : `${row.th}${animal}`), by, licence, names: `/app/tissues#${row.id}`, src: `/figures/${picture.at}.webp`, small: thumbSrc(picture), size: picture.size, focus: focus || picture.focus };
  }
  if (!scan) return { id, group, th };
  const { authors, license } = ATLAS_CATALOG.find((specimen) => specimen.id === scan);
  return { id, group, th, by: authors, licence: license, names: `/app/atlas#specimen=${scan}` };
}
