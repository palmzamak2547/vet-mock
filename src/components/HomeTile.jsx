// One place to go, as a picture with its name under it: the shortcuts at the top of Home and the whole menu at its
// foot are made of these. What the place holds is said to a screen reader and on hover, not printed.
import { breakUnits } from '../lib/canvas-wrap.js';
import NavIcon from './NavIcon.jsx';
import { featureLineIcon } from '../lib/nav.js';

// A tile label wraps only between words, never inside one: "สรุปบท / เรียน"
// read as a broken word on a 360 px phone. canvas-wrap knows the compounds.
// The words stay one label (data-phrase on the tile's label): the English
// interface reads them together and lets its words wrap (.vmx-word:lang(th)).
function TileLabel({ text }) {
  // A space stays plain text: inside a no-wrap span it stops being a place to
  // break, and "ตารางเรียน & สอบ" ran off a 390 px screen in WebKit.
  return breakUnits(text).map((unit, i) => (/^\s+$/.test(unit) ? unit : <span key={i} className="vmx-word">{unit}</span>));
}

export default function HomeTile({ feature, onOpen }) {
  const icon = feature.lineIcon || featureLineIcon(feature.id);
  return (
    <button type="button" className="vmx-quick-tile" data-feature={feature.id} onClick={() => onOpen(feature.invoke)} title={feature.hint || undefined}>
      <span className="vmx-quick-tile-icon" aria-hidden="true">{icon ? <NavIcon name={icon} size={22} /> : feature.icon}</span>
      <span className="vmx-quick-tile-label" data-phrase=""><TileLabel text={feature.label} /></span>
      {feature.hint && <span className="vmx-sr-only"> {feature.hint}</span>}
    </button>
  );
}
