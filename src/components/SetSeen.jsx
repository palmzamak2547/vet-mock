import NavIcon from './NavIcon.jsx';
import { useEntryState } from '../hooks/useEntryState.js';

// How the set went, seen and not read (ResultsView): one cell per question, then a bar per topic, right and not, on one scale.
const CELL = {
  correct: { icon: 'check', word: 'ถูก' },
  wrong: { icon: 'close', word: 'ผิด' },
  skipped: { icon: 'skip-forward', word: 'ข้าม' },
  self: { icon: 'pen', word: 'ข้อเขียน' },
};
const FIRST_CELLS = 19; // and the one that shows the rest: four rows of five
const FIRST_TOPICS = 4;

export function SetMap({ outcomes, onOpen }) {
  const [all, setAll] = useEntryState('result-map', false); // Back from an answer finds the page as it was left
  // One hidden question is a cell of its own, not a button that says "+1".
  const cut = !all && outcomes.length > FIRST_CELLS + 1;
  const shown = cut ? outcomes.slice(0, FIRST_CELLS) : outcomes;
  return (
    <ol className="vmx-res-map" aria-label="ทีละข้อ แตะเพื่อเปิดเฉลยของข้อนั้น">
      {shown.map((outcome, i) => {
        const { icon, word } = CELL[outcome] || CELL.skipped;
        return (
          <li key={i}>
            <button type="button" className={`vmx-res-cell is-${outcome}`} onClick={() => onOpen(i)} aria-label={`ข้อ ${i + 1} ${word} เปิดเฉลย`}>
              <NavIcon name={icon} size={14} /><span>{i + 1}</span>
            </button>
          </li>
        );
      })}
      {cut && (
        <li>
          <button type="button" className="vmx-res-cell is-more" onClick={() => setAll(true)} aria-label={`ดูอีก ${outcomes.length - FIRST_CELLS} ข้อ`}>
            {`+${outcomes.length - FIRST_CELLS}`}
          </button>
        </li>
      )}
    </ol>
  );
}

export function TopicScores({ rows, onPractise }) {
  const [all, setAll] = useEntryState('result-topics', false);
  const cut = !all && rows.length > FIRST_TOPICS + 1;
  const shown = cut ? rows.slice(0, FIRST_TOPICS) : rows;
  const most = Math.max(...rows.map((r) => r.total));
  return (
    <section className="vmx-res-topics" aria-labelledby="vmx-res-topics-title">
      <h3 id="vmx-res-topics-title">{rows[0].topic ? 'แตะหัวข้อเพื่อฝึกต่อ' : 'แตะวิชาเพื่อฝึกต่อ'}</h3>
      <ul>
        {shown.map((r) => (
          <li key={r.key}>
            <button type="button" onClick={() => onPractise(r)}>
              <span className="vmx-res-topic-name">{r.name}</span>
              <span className="vmx-res-topic-n">{`${r.right}/${r.total}`}</span>
              <NavIcon name="practice" size={18} />
              <span className="vmx-res-topic-bar" style={{ '--of': `${(r.total / most) * 100}%` }} aria-hidden="true">
                {r.right > 0 && <i className="is-right" style={{ '--n': r.right }} />}
                {r.right < r.total && <i style={{ '--n': r.total - r.right }} />}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {cut && <button type="button" className="vmx-res-more" onClick={() => setAll(true)}>{`ดูอีก ${rows.length - FIRST_TOPICS} หัวข้อ`}</button>}
    </section>
  );
}
