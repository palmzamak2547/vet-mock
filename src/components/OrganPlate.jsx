// One picture drawn from an Atlas model, with a part of it lit. The outline comes with the picture
// (scripts/atlas-figure.mjs --plates), so nothing three-dimensional is loaded.
import { cameraOn } from '../lib/name-part.js';

/** `lit`: the part the camera goes to. `marks`: every outline at once, those in `missed` apart. */
export default function OrganPlate({ plate, lit, state, marks }) {
  const part = plate.parts.find((item) => item.id === lit);
  const camera = part ? cameraOn(part.path, plate.height) : { scale: 1, x: 0, y: 0 };
  return (
    <div className="vmx-plate">
      <svg viewBox={`0 0 1000 ${plate.height}`} aria-hidden="true" style={{ '--tall': plate.height / 1000, '--cam': camera.scale, '--cam-x': `${camera.x}%`, '--cam-y': `${camera.y}%` }}>
        <image href={plate.src} width="1000" height={plate.height} />
        {part && <path className="vmx-plate-dim" fillRule="evenodd" d={`M-2000-2000H3000V3000H-2000Z${part.path}`} />}
        {part && <path key={part.id} className={`vmx-plate-lit${state ? ` is-${state}` : ''}`} d={part.path} />}
        {marks && plate.parts.map((item) => <path key={item.id} className={`vmx-plate-mark is-${marks.missed.includes(item.id) ? 'missed' : 'right'}`} d={item.path} />)}
      </svg>
    </div>
  );
}
