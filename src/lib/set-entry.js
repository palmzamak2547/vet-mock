// ============================================================
// set-entry: what a page without an address was showing
// ============================================================
// A subject's page, the set-up page and the wrap-up page have no address of their own: what they show is App's
// state (the subject, the topic, the count, the clock). Reading an article of another subject changed that
// state, and Back then opened the other subject's page; a reload, which an iPhone does by itself to a tab it
// needs the memory of, opened Home. So the history entry keeps what the page showed, and Back, Forward and a
// reload put it back.
//
//   keepSet(view, set)   the entry the page stands on now holds this
//   setIn(state, view)   what an entry holds, or null
//   pageOnReload()       { view, set } of the page that was reloaded in place, or null: Home opens, as it does
//                        for an exam, whose set waits there
// ============================================================

const SHAPE = {
  subject: 'string', topic: 'string', practiceMode: 'string', mode: 'string', questionCategory: 'string', wrapName: 'string',
  numQuestions: 'number', timePerQ: 'number',
  useTimer: 'boolean', instantFeedback: 'boolean', pastOnly: 'boolean', panicPending: 'boolean',
};
const PAGES = new Set(['topic-select', 'config', 'wrapup']);

export function setIn(state, view = state?.vmxView) {
  const held = state?.vmxSet;
  if (!PAGES.has(view) || state?.vmxView !== view || !held || typeof held.subject !== 'string') return null;
  // An entry can be older than the release that reads it: only what still has its kind is taken.
  return Object.fromEntries(Object.entries(SHAPE).map(([key, kind]) => [key, typeof held[key] === kind ? held[key] : null]));
}

export function keepSet(view, set) {
  try {
    const { history } = window;
    if (!PAGES.has(view) || history.state?.vmxView !== view) return;
    if (JSON.stringify(history.state.vmxSet) === JSON.stringify(set)) return;
    history.replaceState({ ...history.state, vmxSet: set }, '');
  } catch { /* no history: the page opens as App last had it */ }
}

// What the notes page writes on its own entry (views/NotesView.jsx), and pages that need nothing but their name.
const notesIn = ({ vmxNotesSubject: subject, vmxNotesTopic: topic }) => (typeof subject === 'string'
  ? { subject, topic: typeof topic === 'string' ? topic : null } : null);
const BARE = new Set(['profile', 'connect-apps', 'card-studio']);

export function pageOnReload() {
  try {
    const { history: { state }, location } = window;
    // The address typed again over the same one keeps the entry's state too, and asks for Home. A tab the phone
    // had dropped comes back as a reload or as a step in the history.
    if (!['reload', 'back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type)) return null;
    // An address, a link's own words or a sign-in coming back decide before the entry does.
    if (!state || location.pathname !== '/' || location.hash || location.search) return null;
    const view = state.vmxView;
    const set = view === 'notes' ? notesIn(state) : setIn(state);
    return set || BARE.has(view) ? { view, set } : null;
  } catch { return null; }
}
