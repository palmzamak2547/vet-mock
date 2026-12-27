// A sheet of hooks/useBackCloses.js hears Back from the moment it has a history entry. It used to listen only once
// React had run the effects of the drawn sheet: on a busy machine a Back in between went to the app, and the sheet
// stayed open with no entry left to close it (a film opened from a link, Firefox, 27 December).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

test('Back in the same moment a sheet opens is the sheet\'s, before anything is drawn', async () => {
  const entries = [{ vmxView: 'lab' }];
  const listeners = [];
  globalThis.window = {
    history: {
      scrollRestoration: 'auto',
      get state() { return entries.at(-1); },
      pushState(state) { entries.push(state); },
      replaceState(state) { entries[entries.length - 1] = state; },
    },
    location: { href: 'https://vetmock.com/#lab' },
    addEventListener(type, fn) { if (type === 'popstate') listeners.push(fn); },
    removeEventListener() {},
  };
  const { useBackCloses } = await import('../../src/hooks/useBackCloses.js');
  let sheet;
  // The server's renderer runs no effect, which is the page before React has come round to them.
  renderToString(createElement(() => { sheet = useBackCloses(); return null; }));
  sheet.show();
  assert.equal(entries.length, 2);

  entries.pop();
  let kept = false;
  const event = { state: entries.at(-1), stopImmediatePropagation() { kept = true; } };
  for (const fn of listeners) fn(event);
  assert.equal(kept, true, 'the app heard the Back that belongs to the sheet');
});
