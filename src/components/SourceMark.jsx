import NavIcon from './NavIcon.jsx';
import '../styles-source-mark.css';

/**
 * The mark of a source. Its form says what it is (a guideline stands on a full plate, a textbook has a spine, a
 * journal's page has its corner cut), its letters say whose it is. A source with no mark of its own
 * (lib/vetwiki/source-mark.js) gets the picture of its kind.
 */
const KIND = { guideline: 'sheet', textbook: 'book' };
export default function SourceMark({ mark, kind }) {
  const icon = KIND[kind];
  return (
    <span className={`vmx-srcmark is-${icon || 'page'}${mark ? '' : ' is-plain'}`} lang={/[ก-๙]/.test(mark || '') ? 'th' : 'en'} aria-hidden="true">
      {mark || <NavIcon name={icon || 'files'} size={16} />}
    </span>
  );
}
