// The one Christmas piece of a page: the animals of the course covers in the snow, and a tree with a bulb for
// every question done today. The same picture stands on Home and on the landing page.
import { useEffect, useState } from 'react';
import CloseButton from '../CloseButton.jsx';
import { hideWinterNight, onWinterNightChange, winterNightHidden, winterWords } from '../../lib/winter-night.js';
import WinterTree from './WinterTree.jsx';
import '../../themes/christmas/index.js';

const COPY = {
  th: { label: 'ภาพคริสต์มาส', hide: 'ซ่อนภาพคริสต์มาส', hidden: 'ซ่อนภาพแล้ว', undo: 'เอากลับมา', plain: 'ใช้ธีมปกติ' },
  en: { label: 'Christmas picture', hide: 'Hide the Christmas picture', hidden: 'Picture hidden', undo: 'Bring it back', plain: 'Use the standard theme' },
};

export default function WinterNight({ count = 0, lang = 'th', onStandardTheme = null }) {
  const [hidden, setHidden] = useState(winterNightHidden);
  const [justHidden, setJustHidden] = useState(false);
  useEffect(() => onWinterNightChange(setHidden), []);
  const copy = COPY[lang === 'en' ? 'en' : 'th'];
  if (hidden) {
    // Said once, where it was; the next visit starts without it.
    if (!justHidden) return null;
    return (
      <div className="vmx-night-gone" role="status">
        <span>{copy.hidden}</span>
        <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => hideWinterNight(false)}>{copy.undo}</button>
        {onStandardTheme && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={onStandardTheme}>{copy.plain}</button>}
      </div>
    );
  }
  const words = winterWords({ count, lang });
  return (
    <section className="vmx-night vmx-night-slot" aria-label={copy.label}>
      <WinterTree count={count} />
      <div className="vmx-night-words">
        <h2>{words.title}</h2>
        <p>{words.line}</p>
      </div>
      <CloseButton className="vmx-night-close" label={copy.hide} onClick={() => { setJustHidden(true); hideWinterNight(true); }} />
    </section>
  );
}
