// A sheet over the page stands on a history entry of its own (lib/case-entry.js): Back, or the swipe from the edge
// of an iPhone, closes the sheet and leaves the student on the page they were reading.
import { useCallback, useEffect, useRef, useState } from 'react';
import { dropEntry, hearFirst, ownPop, pushEntry } from '../lib/case-entry.js';

/**
 * { open, show, hide, under }. `show` belongs in the tap that opens the sheet. `hide(then)` closes it; `then` runs
 * once the page stands where it stood before the sheet. `under(go)` is for a page change that keeps the sheet
 * open: `go(replace)` moves the page, and with `replace` the new page takes the sheet's entry for its own, so Back
 * from it leads to the page before.
 */
export function useBackCloses() {
  const [open, setOpen] = useState(false);
  const entry = useRef(null);
  const deaf = useRef(null);
  const listen = useCallback(() => {
    deaf.current ??= hearFirst((event) => {
      if (!ownPop(entry.current, event.state)) return false;
      entry.current = null;
      setOpen(false);
      return true;
    });
  }, []);
  const show = useCallback(() => {
    if (!entry.current) entry.current = pushEntry();
    listen(); // with the entry, not once the sheet is drawn: a Back in between left the sheet open with no entry to close it
    setOpen(true);
  }, [listen]);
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
    if (open) listen();
    return () => { deaf.current?.(); deaf.current = null; };
  }, [open, listen]);
  return { open, show, hide, under };
}
