// Back closes what stands over the page (the past chats, a call and its settings) before it leaves the page: on a phone
// Back is how a sheet is closed. Each open one holds an entry of the browser's history; closed by its own button, it
// gives the entry back. One list, one listener: only the top one hears a Back.
import { useLayoutEffect, useRef } from 'react';

const over = [];
let givingBack = 0; // entries to give back, asked for in one go: two calls of history.back() in a row may count as one
let ours = 0; // moves this file made itself, which are nobody's Back

function onPop() {
  if (ours) { ours--; return; }
  over.pop()?.close();
}

function giveBack() {
  if (givingBack++) return;
  queueMicrotask(() => { ours++; history.go(-givingBack); givingBack = 0; });
}

export function useBackCloses(open, close) {
  const latest = useRef(close);
  latest.current = close;
  // With the drawing, not after it: a Back that came between the two would leave the page instead of closing the sheet.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const me = { close: () => latest.current() };
    if (!over.length) window.addEventListener('popstate', onPop);
    over.push(me);
    history.pushState(history.state, '');
    return () => {
      const at = over.indexOf(me);
      if (at < 0) return; // a Back closed it, and took its entry
      over.splice(at, 1);
      giveBack();
    };
  }, [open]);
}
