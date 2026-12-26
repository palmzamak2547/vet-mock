import { useEffect, useRef, useState } from 'react';
import { SUBJECT_COVERS } from '../data/subject-covers.js';
import { COVER_SIZES, coverSrcSet } from '../lib/subject-cover-src.js';

// The browser's own lazy loading starts every cover within a few screens: on
// a first phone visit Home asked for 21 covers (1.4 MB) while two were on
// screen, and they competed with the app's own code for the connection. The
// plate keeps its height and paper colour, so the art is asked for only once
// its card comes within about a screen of view.
const NEAR = '600px 0px';
// A wide page has four or more covers in a row, and a screen ahead is two or three rows of them: it starts with
// the rows it shows, and looks as far ahead as a phone from the first scroll on.
const AT_FIRST = '120px 0px';
const looksAhead = () => window.innerWidth < 1024 || window.scrollY > 0;

/** Decorative bookplate. The card retains its name and action if art fails. */
export default function SubjectCover({ subjectId }) {
  const [failed, setFailed] = useState(null); // { src, small }: which cover failed, and whether its full file is still to try
  const plate = useRef(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !plate.current) return undefined;
    let io;
    const watch = (rootMargin) => {
      io?.disconnect();
      io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); }
      }, { rootMargin });
      io.observe(plate.current);
    };
    const further = () => watch(NEAR);
    if (looksAhead()) further();
    else {
      watch(AT_FIRST);
      window.addEventListener('scroll', further, { once: true, passive: true });
    }
    return () => { io.disconnect(); window.removeEventListener('scroll', further); };
  }, [near]);
  // The aggregate is a study action, so it reuses the collection's open book.
  const cover = SUBJECT_COVERS[subjectId === 'all' ? 'senior-project' : subjectId];
  if (!cover) return null;
  // A phone takes the 320 px copy (src/lib/subject-cover-src.js); src stays the
  // full file for a browser without srcset, and when the copy fails.
  // React sets the attributes in the order written, so sizes and srcset come
  // before src and no browser starts the large file before it sees the choice.
  // When the small copy fails, the full file may still be here: a phone that visited before has it saved offline.
  const failure = failed?.src === cover.src ? failed : null;
  const srcSet = failure ? null : coverSrcSet(cover.src);

  return (
    <span
      ref={plate}
      className="vmx-subject-cover"
      aria-hidden="true"
      style={{ '--subject-paper': cover.paper }}
    >
      {near && (
        <img
          loading="lazy"
          decoding="async"
          sizes={srcSet ? COVER_SIZES : undefined}
          srcSet={srcSet || undefined}
          src={cover.src}
          alt=""
          width={512}
          height={512}
          draggable="false"
          style={failure && !failure.small ? { visibility: 'hidden' } : undefined}
          onError={() => setFailed({ src: cover.src, small: Boolean(srcSet) })}
        />
      )}
    </span>
  );
}
