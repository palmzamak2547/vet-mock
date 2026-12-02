import { readLocalExtra, writeLocalExtra } from './local-extras.js';
// ============================================================
// pinboard.js — Personal pinboard storage
// ============================================================
//
// Lets the user pin Qs / video summaries / flashcards / per-Q notes
// across the app, then revisit them later in one consolidated grid
// (PinboardView). Persists to localStorage `vmx-pinboard` as an
// array of `pin` objects. Caps at MAX_PINS — oldest evicted on overflow
// to keep the index lookup cheap and prevent localStorage bloat.
//
// Pin shape:
//   { id, type, payload, label, addedAt }
//
//   id        monotonic integer; reused only after every existing pin
//             is deleted (we seed from max(existing.id) + 1)
//   type      'question' | 'summary' | 'flashcard' | 'note'
//   payload   type-specific (see payloadKey below)
//   label     short human-readable label shown in PinboardView card
//   addedAt   Date.now() at insertion
//
// Cross-component sync: every mutation dispatches the custom event
// `vmx-pinboard-changed` on window so PinButton instances can refresh
// their pinned state without polling.

const STORAGE_KEY = 'vmx-pinboard';
const EVENT_NAME = 'vmx-pinboard-changed';
const MAX_PINS = 60;

// Compute a stable string key for a pin payload of a given type. Used
// by isPinned() to detect dupes; mirror this in addPin() so we don't
// stack 12 copies of the same Q.
export function payloadKey(type, payload) {
  if (!payload) return '';
  switch (type) {
    case 'question':  return `${payload.subject || '?'}:${payload.id ?? '?'}`;
    case 'summary':   return String(payload.videoId || '');
    case 'flashcard': return String(payload.flashcardId || '');
    case 'note':      return String(payload.qKey || '');
    default:          return '';
  }
}

function safeRead() {
  const value = readLocalExtra(STORAGE_KEY, []);
  return Array.isArray(value) ? value : [];
}

function safeWrite(value) { return writeLocalExtra(STORAGE_KEY, value); }

function fire() {
  if (typeof window === 'undefined') return;
  try { window.dispatchEvent(new CustomEvent(EVENT_NAME)); } catch {}
}

// Returns pins sorted addedAt desc (newest first). Cheap — N <= 60.
export function loadPins() {
  const list = safeRead();
  return list.slice().sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
}

export function isPinned(type, key) {
  if (!type || !key) return false;
  const list = safeRead();
  for (const p of list) {
    if (p.type === type && payloadKey(p.type, p.payload) === key) return true;
  }
  return false;
}

// Adds a pin (no-op if an equivalent one already exists). Returns the
// existing-or-newly-created pin so callers can render it immediately.
export function addPin({ type, payload, label }) {
  if (!type || !payload) return null;
  const list = readForChange();
  if (!list) return null;
  const key = payloadKey(type, payload);
  const existing = list.find((p) => p.type === type && payloadKey(p.type, p.payload) === key);
  if (existing) return existing;

  const maxId = list.reduce((m, p) => Math.max(m, p.id || 0), 0);
  const pin = {
    id: maxId + 1,
    type,
    payload,
    label: (label || '').toString().slice(0, 200),
    addedAt: Date.now(),
  };
  list.push(pin);

  // Evict oldest to keep <= MAX_PINS. Sorting by addedAt desc and
  // slicing keeps the newest survivors.
  //
  // The eviction is REPORTED to the caller. A pin is something the student
  // deliberately kept, so dropping one and returning plain success made the
  // board behave like a cache: the oldest thing they saved disappeared and
  // nothing on screen said so.
  let evicted = [];
  if (list.length > MAX_PINS) {
    list.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    evicted = list.slice(MAX_PINS);
    list.length = MAX_PINS;
  }

  if (!safeWrite(list)) return null;
  fire();
  return evicted.length ? { ...pin, evicted } : pin;
}

function readForChange() {
  const pins = readLocalExtra(STORAGE_KEY, [], { fresh: true, unreadable: null });
  return Array.isArray(pins) ? pins : null;
}

function removeMatching(matches) {
  const list = readForChange();
  if (!list) return false;
  const next = list.filter(pin => !matches(pin));
  if (next.length === list.length) return true;
  if (!safeWrite(next)) return false;
  fire();
  return true;
}

// Only remove the pin instances the student saw. IDs can be reused after the
// newest pin is removed, and another tab can add a pin while Clear is open.
export function removePins(selected) {
  return removeMatching(pin => selected.some(shown => shown.id === pin.id
    && shown.type === pin.type && shown.addedAt === pin.addedAt
    && payloadKey(shown.type, shown.payload) === payloadKey(pin.type, pin.payload)));
}

export function subscribePins(onChange) {
  const onStorage = (event) => {
    if (event.storageArea !== window.localStorage) return;
    if (event.key === STORAGE_KEY || event.key === 'vmx-local-extras-v1' || event.key === null) onChange();
  };
  window.addEventListener(EVENT_NAME, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT_NAME, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function removePin(id) {
  if (id == null) return;
  return removeMatching(pin => pin.id === id);
}

export function removePinByKey(type, key) {
  if (!type || !key) return;
  return removeMatching(pin => pin.type === type && payloadKey(pin.type, pin.payload) === key);
}

export function clearPinboard() {
  if (!readForChange() || !safeWrite([])) return false;
  fire();
  return true;
}

export const PINBOARD_EVENT = EVENT_NAME;
export const PINBOARD_MAX = MAX_PINS;
