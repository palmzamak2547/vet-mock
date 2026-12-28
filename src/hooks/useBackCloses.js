// A sheet over the page stands on a history entry of its own (lib/case-entry.js): Back, or the swipe from the edge
// of an iPhone, closes the sheet and leaves the student on the page they were reading.
import { useCallback, useEffect, useRef, useState } from 'react';
import { dropEntry, firstTouch, hearFirst, ownPop, pushEntry } from '../lib/case-entry.js';

/**
 * { open, show, hide, under }. `show` belongs in the tap that opens the sheet. `hide(then)` closes it; `then` runs
 * once the page stands where it stood before the sheet. `under(go)` is for a page change that keeps the sheet
 * open: `go(replace)` moves the page, and with `replace` the new page takes the sheet's entry for its own, so Back
 * from it leads to the page before.
 *
 * A sheet that a link opens has no tap of its own. A browser's Back passes over a page nobody has touched, so an entry
 * pushed then would never be gone back to: the sheet gets its entry with the first touch, and until then Back leads to
 * where the link was. `show({ entry: false })`, for a link on another page of the site, never gives it one: nobody
 * asked for the page under the sheet, so one Back leads to the page the link stands on.
 */
export function useBackCloses() {
  const [open, setOpen] = useState(false);
  const entry = useRef(null);
  const deaf = useRef(null);
  const wait = useRef(null);
  const bare = useRef(false);
  const listen = useCallback(() => {
    deaf.current ??= hearFirst((event) => {
      if (!ownPop(entry.current, event.state)) return false;
      entry.current = null;
      setOpen(false);
      return true;
    });
  }, []);
  const show = useCallback((how) => {
    wait.current?.();
    wait.current = null;
    bare.current = how?.entry === false;
    if (bare.current) { setOpen(true); return; }
    wait.current = firstTouch(() => {
      wait.current = null;
      if (!entry.current) entry.current = pushEntry();
      listen(); // with the entry, not once the sheet is drawn: a Back in between left the sheet open with no entry to close it
    });
    setOpen(true);
  }, [listen]);
  const hide = useCallback((then) => {
    const mine = entry.current, untouched = wait.current, alone = bare.current;
    entry.current = null;
    bare.current = false;
    untouched?.();
    wait.current = null;
    setOpen(false);
    if ((untouched || alone) && typeof then === 'function') then();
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
  useEffect(() => () => { wait.current?.(); wait.current = null; }, []); // not with `open`: drawing the sheet would call the wait off
  return { open, show, hide, under };
}
