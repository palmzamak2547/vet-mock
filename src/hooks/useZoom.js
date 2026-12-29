// A picture under the hand, for React: what fingers, a wheel, a trackpad and keys do is in lib/zoom/hand.js.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { bindZoom } from '../lib/zoom/hand.js';

/**
 * `stage`, `layer` and `marks` are refs: the window, the picture that moves in it (as large as its own pixels, its top
 * left corner at the window's), and the SVG group drawn over it in the picture's pixels. `film` is { width, height,
 * holds }, or null while it loads; `holds` is how many pixels across the sharpest file has, where that is known: no
 * picture comes nearer than its file has something to show. The window carries `data-near` while the picture is larger
 * than it, `data-held` under a finger and `data-moving` until it stands still. `pad()` answers the room that bars take
 * at rest. The rest (`onTap`, `onGrab`, `onLook`, `onTurn`, `onLeave`, `onBeside`, `twice`, `patient`, `turns`) is told
 * in lib/zoom/hand.js.
 */
export function useZoom({ stage, layer, marks, film, pad, ...wants }) {
  const latest = useRef(wants);
  latest.current = wants;
  const pads = useRef(pad);
  pads.current = pad;
  const bound = useRef(null);

  // Before the first paint. A child's effects run before its parent's, so whoever holds `act` may use it in its own.
  useLayoutEffect(() => {
    const box = stage.current;
    const zoom = bindZoom(box, {
      get: () => latest.current,
      pad: () => pads.current?.(),
      draw: ({ k, x, y }) => {
        if (layer.current) layer.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
        if (!marks?.current) return;
        marks.current.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
        box.style.setProperty('--film-k', String(k));
      },
    });
    bound.current = zoom;
    return () => { bound.current = null; zoom.off(); };
  }, [stage, layer, marks]);
  useLayoutEffect(() => { bound.current?.setFilm(film ? { width: film.width, height: film.height, holds: film.holds } : null); }, [film?.width, film?.height, film?.holds, stage, layer, marks]); // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(() => {
    const act = (name) => (...args) => bound.current?.act[name](...args);
    return { fit: act('fit'), zoom: act('zoom'), move: act('move'), show: act('show'), follow: act('follow'), under: act('under'), measure: () => bound.current?.measure(), get now() { return bound.current?.act.now ?? null; } };
  }, []);
}
