import { useEffect, useRef, useState } from 'react';
import { SUBJECT_COVERS } from '../data/subject-covers.js';
import { coverSmallSrc } from '../lib/subject-cover-src.js';
import NavIcon from './NavIcon.jsx';

/**
 * A course's own picture, small and round, for a row about that course: the eye finds the horse before it reads
 * the word. Decorative, so the name of the course always stands beside it. A course with no picture, or one whose
 * picture did not arrive, gets the line icon of a book in the same place.
 */
export default function CourseMark({ subjectId, size = 44 }) {
  const cover = SUBJECT_COVERS[subjectId === 'all' ? 'senior-project' : subjectId];
  const src = cover && (coverSmallSrc(cover.src) || cover.src);
  const [failed, setFailed] = useState(null);
  const plate = useRef(null);
  // As SubjectCover: a list of twenty courses asks only for the pictures a finger is about to reach.
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !plate.current) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); }
    }, { rootMargin: '400px 0px' });
    io.observe(plate.current);
    return () => io.disconnect();
  }, [near]);
  return (
    <span ref={plate} className="vmx-course-mark" aria-hidden="true" style={{ '--mark': `${size}px`, ...(cover ? { '--subject-paper': cover.paper } : {}) }}>
      {!src || failed === src
        ? <NavIcon name="book" size={Math.round(size * 0.5)} />
        : near && <img src={src} alt="" width={size} height={size} decoding="async" draggable="false" onError={() => setFailed(src)} />}
    </span>
  );
}
