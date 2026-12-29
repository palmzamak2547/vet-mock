// A picture with boxes over parts of it, standing still: a deck on the page, the deck to try, a card of the review.
// The boxes are laid on the picture itself, whatever frame it stands in. The one to draw on and to look into is
// OcclusionStage.jsx.
import { useState } from 'react';
import '../styles-occlusion.css';

/**
 * `boxes`: [{ id, x, y, w, h }] in shares of the picture. `opened`: a Set of ids that are uncovered. `target`: the one
 * that is asked. `onOpen(id)` makes each box a button, named by `nameOf(box, index)`. `size`: { width, height } where
 * it is known before the picture has come.
 */
export default function OcclusionPicture({ src, alt = '', boxes, opened, target, onOpen, nameOf, size, numbers = true }) {
  const [seen, setSeen] = useState(size || null);
  return (
    <span className="vmx-occ-pic" data-ready={seen ? '' : undefined} style={seen ? { '--ratio': seen.width / seen.height } : undefined}>
      <img
        src={src} alt={alt} translate="no" draggable="false" width={seen?.width} height={seen?.height}
        onLoad={size ? undefined : (event) => setSeen({ width: event.target.naturalWidth || 4, height: event.target.naturalHeight || 3 })}
      />
      {seen && boxes.map((box, i) => {
        const open = Boolean(opened?.has(box.id));
        const place = { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` };
        const looks = `vmx-occ-box${open ? ' is-open' : ''}${box.id === target ? ' is-asked' : ''}`;
        const number = numbers ? i + 1 : null;
        return onOpen
          ? <button key={box.id} type="button" className={looks} style={place} aria-label={nameOf(box, i)} aria-pressed={open} onClick={() => onOpen(box.id)}><b aria-hidden="true">{number}</b></button>
          : <i key={box.id} className={looks} style={place} aria-hidden="true"><b>{number}</b></i>;
      })}
    </span>
  );
}
