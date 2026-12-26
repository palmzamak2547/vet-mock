// What the header bar says once the page has moved under it: whether it lies over the page, the
// page's own title once that has scrolled out of sight, and on Home whether the search field has.
import { useEffect, useState } from 'react';

const REST = { over: false, title: '', field: true };
// A title's own words: not the small count or level that sits beside them in the same heading.
// "เลือก <em>วิชา</em>" stands apart on the page for its colour; in one line of one colour Thai runs on.
const wordsOf = (h) => {
  const pick = (node) => [...node.childNodes].map((n) => (n.nodeType === 3 ? n.data
    : n.matches?.('small, button, svg, [aria-hidden="true"], [data-aside]') ? '' : `\u0001${pick(n)}\u0001`)).join('');
  return pick(h).replace(/([\u0E00-\u0E7F])[\s\u0001]*\u0001[\s\u0001]*(?=[\u0E00-\u0E7F])/g, '$1').replace(/\u0001/g, '').replace(/\s+/g, ' ').trim();
};

export function useHeaderScroll(frameRef, { view, on = true }) {
  const [state, setState] = useState(REST);
  useEffect(() => {
    if (!on) { setState(REST); return undefined; }
    let frame = 0;
    const read = () => {
      frame = 0;
      const bar = frameRef.current;
      if (!bar) return;
      const under = bar.getBoundingClientRect().bottom;
      const gone = (el) => Boolean(el) && el.getBoundingClientRect().bottom <= under;
      const over = window.scrollY > 4;
      const h1 = over ? document.getElementById('main')?.getElementsByTagName('h1')[0] : null;
      const next = {
        over,
        title: gone(h1) ? wordsOf(h1) : '',
        field: !(over && gone(document.querySelector('.vmx-home-search'))),
      };
      setState((was) => (was.over === next.over && was.title === next.title && was.field === next.field ? was : next));
    };
    const soon = () => { if (!frame) frame = requestAnimationFrame(read); };
    soon();
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
    };
  }, [frameRef, view, on]);
  return state;
}
