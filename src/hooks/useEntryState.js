import { useCallback, useRef, useState } from 'react';

// ============================================================
// useEntryState: what a student opened on a page, kept with its history entry
// ============================================================
// Back puts the page where it was left (lib/entry-place.js). A list whose sections had folded again showed
// another part of itself at that place: from an article under one VetWiki subject, Back landed at the end of
// the index. Use this for what changes the height of a page: folds, "show more". A new visit starts fresh.
// Values must survive JSON; a Map is kept as its entries (useEntryMap).
// ============================================================

// Together under one name, which App clears on every entry it adds (setView).
export const readEntry = (key) => { try { return window.history.state?.vmxOpen?.[key]; } catch { return undefined; } };
export const writeEntry = (key, value) => {
  try {
    const { history } = window;
    history.replaceState({ ...history.state, vmxOpen: { ...history.state?.vmxOpen, [key]: value } }, '');
  } catch { /* lasts until the page is left */ }
};

/** useState whose value comes back with Back, Forward and a reload. */
export function useEntryState(key, initial) {
  const [value, setValue] = useState(() => readEntry(key) ?? initial);
  const held = useRef(value);
  const set = useCallback((next) => {
    held.current = typeof next === 'function' ? next(held.current) : next;
    setValue(held.current);
    writeEntry(key, held.current);
  }, [key]);
  return [value, set];
}

/** The same for a Map: [map, put(name, value)]. */
export function useEntryMap(key) {
  const [map, setMap] = useState(() => { try { return new Map(readEntry(key) || []); } catch { return new Map(); } });
  const held = useRef(map);
  const put = useCallback((name, value) => {
    held.current = new Map(held.current).set(name, value);
    setMap(held.current);
    writeEntry(key, [...held.current]);
  }, [key]);
  return [map, put];
}
