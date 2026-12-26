// Ship the code first, open it later. A feature whose failure would hurt goes to production switched off
// and is opened by a one-line change, which is also how it is closed again.
//
//   import { flagOn } from '../lib/flags.js';
//   {flagOn('new-exam-map') ? <NewExamMap /> : <ExamMap />}
//
// To look at one before it is open: visit any page of the site with ?preview=new-exam-map on that device
// (?preview=off forgets them). A preview opens the feature for whoever has the address, so a flag never
// guards data or a permission: the server decides those.
//
// Each flag says why it is there and the day it is due out. Once the feature has been open for everyone
// without trouble, remove the flag with the branch it replaced.
const KEY = 'vmx-preview';

/** @type {Record<string, { on: boolean, why: string, until: string }>} */
export const FLAGS = {};

function previews() {
  try {
    const asked = new URLSearchParams(window.location.search).getAll('preview');
    if (asked.includes('off')) window.localStorage.removeItem(KEY);
    else if (asked.length) window.localStorage.setItem(KEY, [...new Set([...(window.localStorage.getItem(KEY) || '').split(','), ...asked])].filter(Boolean).join(','));
    return (window.localStorage.getItem(KEY) || '').split(',');
  } catch { return []; } // no window, or storage refused
}

export function flagOn(name, flags = FLAGS) {
  const flag = Object.hasOwn(flags, name) ? flags[name] : null;
  return Boolean(flag && (flag.on || previews().includes(name)));
}
