// ============================================================
// evidence-base.js: where the pictures of pages are, for a member
// ============================================================
// Every picture of a library page (docs/PAGE-LAYERS.md), the slide under an
// answer (docs/ANSWER-EVIDENCE.md) and a lecturer's portrait stand in one
// folder whose name only /api/evidence-pass knows, and it tells Chula members
// only. This file asks for it once per tab and keeps it for the tab.
const HOST = 'https://slides.vetmock.com/';
const PASS_KEY = 'vmx-evidence-base-v1';   // sessionStorage: gone with the tab, so a shared device does not keep it
const REFUSED_MS = 5 * 60_000;             // a visitor the wall refused is not asked about again on every answer
let base;                                  // the address; null after a refusal; undefined while nobody has asked
let refusedAt = 0;
let asking = null;

const validBase = (v) => (typeof v === 'string' && v.startsWith(HOST) && /^[\w./:-]+$/.test(v) ? v.replace(/\/+$/, '') : null);

/** What this tab knows without asking: the address, null (refused a moment ago), or undefined (not asked yet). */
export function knownBase({ storage = globalThis.sessionStorage, now = Date.now() } = {}) {
  if (typeof base === 'string') return base;
  if (base === null) {
    if (now - refusedAt < REFUSED_MS) return null;
    base = undefined;
  }
  try {
    const kept = validBase(storage?.getItem(PASS_KEY));
    if (kept) base = kept;
  } catch { /* storage refused: ask */ }
  return base;
}

/** Where the page images are, for a member; null for anyone else or when it cannot be asked now. One request at a time. */
export function evidenceBase({ fetchImpl = globalThis.fetch, storage = globalThis.sessionStorage, now = Date.now } = {}) {
  const known = knownBase({ storage, now: now() });
  if (known !== undefined) return Promise.resolve(known);
  asking ||= (async () => {
    let got = null;
    try {
      const { authHeader } = await import('./api-auth.js');
      const res = await fetchImpl('/api/evidence-pass', { headers: await authHeader() });
      if (res.ok) got = validBase((await res.json())?.base);
    } catch { /* offline: a refusal for now */ }
    base = got;
    if (got) { try { storage?.setItem(PASS_KEY, got); } catch { /* kept in memory only */ } } else refusedAt = now();
    asking = null;
    return got;
  })();
  return asking;
}

/** Ask again next time: the account changed, or the address stopped answering (the folder was moved). */
export function forgetEvidenceBase({ storage = globalThis.sessionStorage } = {}) {
  base = undefined;
  refusedAt = 0;
  try { storage?.removeItem(PASS_KEY); } catch { /* nothing kept */ }
}

/** Tests start from an empty memory. */
export function resetEvidenceBase() {
  base = undefined;
  refusedAt = 0;
  asking = null;
}
