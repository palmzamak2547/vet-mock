// Hands a view's way back to the header bar and says whether the bar took it. When it did not (a screen
// without the bar, the classic design) the view draws its own button. BackBar uses this; a view whose
// way back has a place of its own on the page uses it directly.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { barOnScreen, offerBack, subscribeBack } from '../lib/header-back.js';

// Drawn to a string (the unit tests) there is no paint to come before.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// `about` names what the page is of (a subject, a file): the bar shows it in place of the page's heading.
export function useBackInBar(label, onBack, about = '') {
  const [taken, setTaken] = useState(barOnScreen);
  const latest = useRef(onBack);
  latest.current = onBack;
  const has = Boolean(onBack);
  // Before the paint: the view's own button never shows for a moment and then leaves.
  useBeforePaint(() => {
    const read = () => setTaken(barOnScreen());
    read();
    return subscribeBack(read);
  }, []);
  useBeforePaint(() => (has ? offerBack({ label, about, onBack: () => latest.current?.() }) : undefined), [has, label, about]);
  return taken;
}
