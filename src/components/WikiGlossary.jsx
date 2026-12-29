import { useWords } from '../lib/words-english.js';
import WordMeaning from './WordMeaning.jsx';
import '../styles-wiki-glossary.css';

/** The special words of a chapter, at its end: the term, its Thai, what it means. */
export default function WikiGlossary({ topic, rows }) {
  const words = useWords([`${topic}|`]);
  return (
    <aside className="vw-glossary" aria-label="ศัพท์เฉพาะทางในบทนี้">
      <h2 className="vw-glossary-title">ศัพท์เฉพาะทางในบทนี้</h2>
      {/* The roles keep this a table to screen readers when a phone lays its rows out as
          blocks (styles-wiki-glossary.css), which drops the native table semantics in some browsers. */}
      <table className="vw-glossary-table" role="table">
        <thead role="rowgroup">
          <tr role="row"><th scope="col" role="columnheader">ศัพท์</th><th scope="col" role="columnheader">คำแปลไทย</th><th scope="col" role="columnheader">ความหมายทางเวชศาสตร์</th></tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={row.term} role="row">
              <th scope="row" role="rowheader">{row.term}</th>
              <td role="cell">{row.th}</td>
              <td role="cell"><WordMeaning words={words} id={`${topic}|${row.term}`} short={row.meaning} plain /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </aside>
  );
}
