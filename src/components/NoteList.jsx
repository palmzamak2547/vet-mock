import { RichText } from '../lib/richtext.jsx';
import { labelledRows, shareRows } from '../lib/note-shape.js';
import '../styles-note-list.css';

/**
 * One list of a note, in the shape its own lines have: names with what is said of each as a small table, names with
 * a share as bars, anything else as the list it was. The words are the note's, all of them, in their order.
 */
export default function NoteList({ lines, highlight }) {
  const shares = shareRows(lines);
  if (shares) {
    return (
      <dl className="vmx-note-shares">
        {shares.map((row) => (
          <div key={row.label} style={{ '--share': row.share }}>
            <dt><RichText text={row.label} highlight={highlight} /></dt>
            <dd>{row.said}</dd>
          </div>
        ))}
      </dl>
    );
  }
  const named = labelledRows(lines);
  if (named) {
    return (
      <dl className="vmx-note-named" style={{ '--name': named.wide }}>
        {named.rows.map((row) => (
          <div key={row.label}>
            <dt><RichText text={row.label} highlight={highlight} /></dt>
            <dd><RichText text={row.text} highlight={highlight} /></dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <ul className="vmx-note-list">
      {lines.map((line, i) => (
        <li key={i}><RichText text={typeof line === 'string' ? line : `${line.label}: ${line.value}`} highlight={highlight} /></li>
      ))}
    </ul>
  );
}
