// A sheet over the page stands on a history entry of its own (lib/case-entry.js): Back, or the swipe from the edge
// of an iPhone, closes the sheet and leaves the student on the page they were reading.
import { useCallback, useEffect, useRef, useState } from 'react';
import { dropEntry, ownPop, pushEntry } from '../lib/case-entry.js';

/**
 * { open, show, hide, under }. `show` belongs in the tap that opens the sheet. `hide(then)` closes it; `then` runs
 * once the page stands where it stood before the sheet. `under(go)` is for a page change that keeps the sheet
 * open: `go(replace)` moves the page, and with `replace` the new page takes the sheet's entry for its own, so Back
 * from it leads to the page before.
 */
export function useBackCloses() {
  const [open, setOpen] = useState(false);
  const entry = useRef(null);
  const show = useCallback(() => {
    if (!entry.current) entry.current = pushEntry();
    setOpen(true);
  }, []);
  const hide = useCallback((then) => {
    const mine = entry.current;
    entry.current = null;
    setOpen(false);
    if (!mine) return;
    if (typeof then === 'function') mine.then = then;
    dropEntry(mine);
  }, []);
  const under = useCallback((go) => {
    const replace = Boolean(entry.current?.on);
    entry.current = null;
    go(replace);
    entry.current = pushEntry();
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onPop = (event) => {
      if (!ownPop(entry.current, event.state)) return;
      event.stopImmediatePropagation();
      entry.current = null;
      setOpen(false);
    };
    window.addEventListener('popstate', onPop, true);
    return () => window.removeEventListener('popstate', onPop, true);
  }, [open]);
  return { open, show, hide, under };
}
