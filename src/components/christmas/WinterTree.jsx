// The picture and what moves on it: three sheets of falling snow and the lights of the tree. The bulbs stand
// where scripts/make-winter-scene.py painted them unlit, so a lit one covers its own.
import { BULBS, bulbsLit } from '../../lib/winter-night.js';
import { PHONE, WIDE } from './winter-bulbs.js';

const at = ([x, y]) => ({ left: `${x}%`, top: `${y}%` });

function Lights({ map, lit, className }) {
  return (
    <span className={`vmx-night-lights ${className}`} aria-hidden="true">
      <i className="vmx-night-star" style={{ ...at(map.star), opacity: 0.35 + 0.65 * (lit / BULBS) }} />
      {/* From the foot of the tree up, one after the other. */}
      {map.bulbs.slice(BULBS - lit).reverse().map((spot, i) => (
        <i key={spot.join()} className="vmx-night-bulb" data-tone={(BULBS - i) % 3} style={{ ...at(spot), '--i': i }} />
      ))}
    </span>
  );
}

/** `only="phone"` keeps to the phone's picture, for a small crop of it. */
export default function WinterTree({ count = 0, snow = true, only = null }) {
  const lit = bulbsLit(count);
  return (
    <>
      <picture>
        {!only && <source media="(min-width: 700px)" srcSet="/art/winter/night-wide.webp" width={WIDE.width} height={WIDE.height} />}
        <img className="vmx-night-art" src="/art/winter/night-phone.webp" width={PHONE.width} height={PHONE.height} alt="" decoding="async" />
      </picture>
      {snow && <span className="vmx-night-snow" aria-hidden="true"><i /><i /><i /></span>}
      <Lights map={PHONE} lit={lit} className={only ? '' : 'is-phone'} />
      {!only && <Lights map={WIDE} lit={lit} className="is-wide" />}
    </>
  );
}
