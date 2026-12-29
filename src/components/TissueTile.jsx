// One row of the picture library as a tile: on its wall, and under an opened picture as something to compare it with.
import NavIcon from './NavIcon.jsx';
import { thumbSrc } from '../lib/tissues.js';

export default function TissueTile({ tissue, english, known, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(tissue.id)}>
        <span className="vmx-tis-frame"><img src={thumbSrc(tissue.pictures[0])} style={{ objectPosition: tissue.pictures[0].focus }} alt="" width="300" height="225" loading="lazy" decoding="async" /></span>
        {tissue.pictures.length > 1 && <span className="vmx-tis-many" role="img" aria-label={`${tissue.pictures.length} ภาพ`}>{tissue.pictures.length}</span>}
        {known && <span className="vmx-tis-known" role="img" aria-label="ทายถูกแล้ว"><NavIcon name="check" size={16} /></span>}
        {english ? <strong lang="en">{tissue.en}</strong> : <strong>{tissue.th}</strong>}
        {!english && tissue.en !== tissue.th && <em lang="en">{tissue.en}</em>}
      </button>
    </li>
  );
}
