import { familyMember, stampCrossing } from '../lib/family/family.js';
import '../styles-vca-entry.css';
import { Way } from './NavIcon.jsx';

const member = familyMember('vca');
const wordBreak = member.name.lastIndexOf(' ') + 1;
const destination = new URL('/practice', member.url).href;

// The same CC0 etching and OFL type as the destination. See vca/public/art/ATTRIBUTION.md.
export default function VcaEntry() {
  return (
    <a className="vmx-vca-entry" href={destination} data-family={member.id}
      onClick={event => stampCrossing(event.currentTarget)}>
      <span>
        <span className="vmx-vca-name">{member.name.slice(0, wordBreak)}<i>{member.name.slice(wordBreak)}</i></span>
        ซ้อมสอบใบประกอบวิชาชีพ
        <strong>ไปเลือกชุดสอบ <Way to="external" /></strong>
      </span>
    </a>
  );
}
