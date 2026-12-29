// The meaning of one word in the language on screen: the line that says it, then the whole of it. `words` is what
// useWords gives (src/lib/words-english.js); three lines stand in while its English is on its way.
import { RichText } from '../lib/richtext.jsx';

export default function WordMeaning({ words, id, short, long, color, plain }) {
  if (words.waiting) {
    return (
      <div role="status" aria-label="กำลังเปิดความหมาย">
        {[92, 100, 64].map((width) => <span key={width} className="vmx-skeleton vmx-skeleton-line" style={{ display: 'block', width: `${width}%` }} />)}
      </div>
    );
  }
  const say = words.said(id, short, long);
  if (plain) return <span lang={say.lang}>{say.short}</span>;
  return (
    <div lang={say.lang}>
      {say.short && <strong style={{ display: 'block', fontWeight: 600 }}><RichText text={say.short} /></strong>}
      {say.long && <p style={{ margin: say.short ? '8px 0 0' : 0, color }}><RichText text={say.long} /></p>}
    </div>
  );
}
