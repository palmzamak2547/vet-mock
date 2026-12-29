// Lies over a picture that the screen shows larger than its own points: the same picture, crisp (sums.js). Until it is
// made, and where none can be made, the picture under it is seen as it is.
import { useEffect, useRef, useState } from 'react';
import { paintCrisp } from './near.js';

/** `of`: the ref of the picture's <img>, which has come. The sums start once nothing moves it any more. */
export default function CrispCopy({ of }) {
  const own = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const stop = new AbortController(), canvas = own.current, stage = canvas.closest('[role="application"]');
    const rest = () => new Promise((resolve) => {
      const look = () => { if (stop.signal.aborted || !stage?.hasAttribute('data-moving')) resolve(); else setTimeout(look, 80); };
      look();
    });
    // Not while the window it stands in is still opening.
    new Promise((resolve) => { setTimeout(resolve, 200); }).then(rest).then(() => paintCrisp(of.current, canvas, stop.signal, { before: rest })).then((made) => { if (!stop.signal.aborted) setReady(made); }, () => {});
    // iPhones count a canvas until it is empty, not until it is gone.
    return () => { stop.abort(); canvas.width = 0; canvas.height = 0; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={own} aria-hidden="true" hidden={!ready} />;
}
