import WinterTree from './WinterTree.jsx';
import { bulbsLit, winterWords } from '../../lib/winter-night.js';
import '../../themes/christmas/index.js';

/** After a set in the season: the tree of Home's picture, with a light for every question of this set. */
export default function ChristmasResultGreeting({ total = 0 }) {
  const lit = bulbsLit(total);
  return (
    <aside className="vmx-night-result" aria-label="คริสต์มาสหลังจบชุด">
      <span className="vmx-night-crop" aria-hidden="true"><span><WinterTree count={total} snow={false} only="phone" /></span></span>
      <div className="vmx-night-result-words">
        <strong>{winterWords().title}</strong>
        <p>{`ชุดนี้ ${total} ข้อ ไฟบนต้นไม้ติดอีก ${lit} ดวง`}</p>
      </div>
    </aside>
  );
}
