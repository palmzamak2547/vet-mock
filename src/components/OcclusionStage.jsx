// The picture of a deck under the hand: two fingers or the wheel bring it closer (hooks/useZoom.js). While
// drawing, one finger on the bare picture lays a box, on a box it moves it, at a corner of the chosen one it
// stretches it. While guessing, a tap uncovers a box. The sums are in lib/occlusion-boxes.js.
import { useRef, useState } from 'react';
import { useZoom } from '../hooks/useZoom.js';
import { genMaskId } from '../lib/image-occlusion.js';
import { boxAt, boxBetween, grabAt, isBox, movedBox, stretchedBox } from '../lib/occlusion-boxes.js';
import NavIcon from './NavIcon.jsx';
import '../styles-occlusion.css';

const FINGER = 24; // px around a box that still mean it

/**
 * `onBoxes(change)` takes a function of the list, as a state setter does, and is given only while drawing.
 * `onChoose(id | null, { fresh, touch })` hears which box is meant, `fresh` for one that was just laid.
 */
export default function OcclusionStage({ src, label, boxes, chosen = null, opened, onBoxes, onChoose }) {
  const stage = useRef(null), layer = useRef(null), marks = useRef(null);
  const [film, setFilm] = useState(null);
  const now = useRef(null);
  now.current = { boxes, chosen };
  const share = (spot) => ({ x: spot.x / film.width, y: spot.y / film.height });
  const onScreen = (k) => ({ w: film.width * k, h: film.height * k });

  const act = useZoom({
    stage, layer, marks, film, twice: false,
    onTap(spot) {
      onChoose(boxAt(now.current.boxes, share(spot), onScreen(act.now.k), FINGER)?.id ?? null, {});
    },
    onGrab({ spot, k, touch }) {
      if (!onBoxes) return null;
      const from = share(spot), px = onScreen(k);
      // Beside the picture there is nothing to draw on: the finger moves the picture.
      if (from.x < -0.02 || from.y < -0.02 || from.x > 1.02 || from.y > 1.02) return null;
      const held = grabAt(now.current.boxes, now.current.chosen, from, px, touch);
      let fresh = null;
      return {
        move({ spot: to }) {
          const at = share(to), by = { x: at.x - from.x, y: at.y - from.y };
          if (held) {
            const next = held.corner ? stretchedBox(held.box, held.corner, by) : movedBox(held.box, by);
            if (now.current.chosen !== held.box.id) onChoose(held.box.id, {});
            if (isBox(next, px)) onBoxes((list) => list.map((b) => (b.id === next.id ? { ...b, x: next.x, y: next.y, w: next.w, h: next.h } : b)));
            return;
          }
          const first = !fresh;
          fresh = { id: fresh?.id || genMaskId(), label: '', answer: '', ...boxBetween(from, at) };
          const box = fresh;
          onBoxes((list) => (first ? [...list, box] : list.map((b) => (b.id === box.id ? box : b))));
          if (first) onChoose(box.id, {});
        },
        end() {
          if (!fresh) return;
          if (isBox(fresh, px)) { onChoose(fresh.id, { fresh: true, touch }); return; }
          const { id } = fresh;
          onBoxes((list) => list.filter((b) => b.id !== id));
          onChoose(null, {});
        },
      };
    },
  });

  return (
    <div className="vmx-occ-stage-box" style={film ? { '--ratio': film.width / film.height } : undefined}>
      <div ref={stage} className="vmx-occ-stage" data-draws={onBoxes ? '' : undefined} role="application" aria-label={label} tabIndex={0}>
        <div ref={layer} className="vmx-occ-layer" style={film ? { width: film.width, height: film.height } : undefined}>
          {/* Not seen before its place is known: it stood across the whole stage for a frame, and a quick tap missed its box. */}
          <img src={src} alt="" draggable="false" style={film ? undefined : { visibility: 'hidden' }} onLoad={(event) => setFilm({ width: event.target.naturalWidth || 1000, height: event.target.naturalHeight || 750 })} />
        </div>
        <svg className="vmx-occ-marks" aria-hidden="true">
          <g ref={marks}>
            {film && boxes.map((box, i) => {
              const x = box.x * film.width, y = box.y * film.height, w = box.w * film.width, h = box.h * film.height;
              const looks = [box.id === chosen && 'is-chosen', opened?.has(box.id) && 'is-open'].filter(Boolean).join(' ');
              return (
                <g key={box.id} className={looks || undefined}>
                  <rect x={x} y={y} width={w} height={h} vectorEffect="non-scaling-stroke" />
                  {onBoxes ? (
                    // While drawing, the word under the box is read through it: the number stands beside it.
                    <g transform={`translate(${x < film.width * 0.08 ? x + w : x} ${y + h / 2})`}>
                      <g className={`vmx-occ-tag${x < film.width * 0.08 ? ' is-right' : ''}`} style={{ '--up': `${y + h / 2}px`, '--down': `${film.height - y - h / 2}px` }}><rect x="-26" y="-11" width="22" height="22" rx="6" /><text x="-15" y="0">{i + 1}</text></g>
                    </g>
                  ) : <text x={x + w / 2} y={y + h / 2} style={{ '--room': `${Math.min(h * 0.86, w * 0.8)}px` }}>{i + 1}</text>}
                  {onBoxes && box.id === chosen && [[0, 0], [1, 0], [0, 1], [1, 1]].map(([cx, cy]) => (
                    <circle key={`${cx}${cy}`} cx={x + w * cx} cy={y + h * cy} vectorEffect="non-scaling-stroke" />
                  ))}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      <button type="button" className="vmx-occ-whole" aria-label="ดูทั้งภาพ" onClick={() => act.fit()}><NavIcon name="fullscreen-exit" size={20} /></button>
    </div>
  );
}
