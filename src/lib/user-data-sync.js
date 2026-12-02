
import { isQuotaError, reclaim, describeUsage } from './storage-gc.js';
import { createAtomicUserDataSync } from './user-data-atomic.js';
import { bangkokDayNumber } from '../hooks/utils.js';
import { todayKey } from './study-day.js';

// User-owned study data has two durability layers:
//   1) localStorage is the immediate, offline-capable source
//   2) Supabase is a remote replica for signed-in users
//
// This module owns the ordering between them. Callers only see a small
// external-store interface: getSnapshot(), subscribe(), and send().
// In particular, a failed remote write never discards a local change.

export const USER_DATA_FIELDS = Object.freeze({
  bookmarks: {
    localKey: 'vmx-bookmarks',
    remoteKey: 'bookmarks',
    initial: [],
    type: 'array',
    merge: 'set-array',
  },
  history: {
    localKey: 'vmx-history',
    remoteKey: 'history',
    initial: [],
    type: 'array',
    merge: 'append-array',
  },
  pendingExamResults: {
    localKey: 'vmx-pending-exam-results', remoteKey: null,
    initial: [], type: 'array', merge: 'keyed-array',
  },
  notes: {
    localKey: 'vmx-notes',
    remoteKey: 'notes',
    initial: {},
    type: 'object',
    merge: 'keyed-object',
  },
  srCards: {
    localKey: 'vmx-sr-cards',
    remoteKey: 'sr_cards',
    initial: {},
    type: 'object',
    merge: 'keyed-object',
  },
  customQuestions: {
    localKey: 'vmx-custom-q',
    remoteKey: 'custom_questions',
    initial: [],
    type: 'array',
    merge: 'keyed-array',
  },
  streakData: {
    localKey: 'vmx-streak',
    remoteKey: 'streak_data',
    initial: { streak: 0, lastDate: null },
    type: 'object',
    merge: 'streak',
  },
  readingChecklist: {
    localKey: 'vmx-reading-checklist',
    remoteKey: 'reading_checklist',
    initial: {},
    type: 'object',
    merge: 'keyed-object',
  },
});

const SYNC_VERSION = 1;
const META_PREFIX = 'vmx-user-sync-v1:';
const DATA_PREFIX = 'vmx-user-data-v1:';
const OPERATION_PREFIX = 'vmx-user-op-v1:';
const CURRENT_OWNER_KEY = 'vmx-user-sync-owner-v1';
const JOURNAL_KEY = 'vmx-user-sync-journal-v1';
const ANONYMOUS = 'anonymous';
const REMOTE_FIELDS = Object.keys(USER_DATA_FIELDS)
  .filter((field) => USER_DATA_FIELDS[field].remoteKey);
let storeInstanceSequence = 0;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createEmptyUserData() {
  return Object.fromEntries(
    Object.entries(USER_DATA_FIELDS).map(([field, definition]) => [
      field,
      clone(definition.initial),
    ]),
  );
}

function sameValue(a, b) {
  if (Object.is(a, b)) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function isValidValue(value, definition) {
  if (definition.type === 'array') return Array.isArray(value);
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseJson(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function principalKey(userId) {
  return userId || ANONYMOUS;
}

function metaKey(userId) {
  return `${META_PREFIX}${encodeURIComponent(principalKey(userId))}`;
}

function dataKey(userId) {
  return `${DATA_PREFIX}${encodeURIComponent(principalKey(userId))}`;
}

function operationKeyPrefix(userId) {
  return `${OPERATION_PREFIX}${encodeURIComponent(principalKey(userId))}:`;
}

function blankMeta() {
  return {
    version: SYNC_VERSION,
    initialized: false,
    revision: 0,
    dirty: {},
    lastSyncedAt: null,
  };
}

function normalizeMeta(value) {
  if (!value || value.version !== SYNC_VERSION || typeof value !== 'object') {
    return blankMeta();
  }
  return {
    version: SYNC_VERSION,
    initialized: Boolean(value.initialized),
    revision: Number.isFinite(value.revision) ? value.revision : 0,
    dirty: value.dirty && typeof value.dirty === 'object' ? value.dirty : {},
    lastSyncedAt: Number.isFinite(value.lastSyncedAt) ? value.lastSyncedAt : null,
  };
}

function readPrincipalData(storage, userId) {
  const value = parseJson(storage, dataKey(userId), null);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { found: false, data: createEmptyUserData() };
  }

  const data = createEmptyUserData();
  for (const [field, definition] of Object.entries(USER_DATA_FIELDS)) {
    if (
      Object.prototype.hasOwnProperty.call(value, field) &&
      isValidValue(value[field], definition)
    ) {
      data[field] = value[field];
    }
  }
  return { found: true, data };
}

function recoverJournal(storage) {
  const journal = parseJson(storage, JOURNAL_KEY, null);
  if (!journal || journal.version !== SYNC_VERSION) return null;
  const patch = journal.patch || (journal.patchIsSnapshot ? journal.snapshot : null);
  if (!patch) return null;

  let recovered = true;
  try {
    if (journal.meta && journal.metaKey) {
      storage.setItem(journal.metaKey, JSON.stringify(journal.meta));
    }
    if (journal.snapshot && journal.snapshotKey) {
      storage.setItem(journal.snapshotKey, JSON.stringify(journal.snapshot));
    }
    if (Object.prototype.hasOwnProperty.call(journal, 'owner')) {
      storage.setItem(CURRENT_OWNER_KEY, JSON.stringify(journal.owner));
    }
    for (const [field, value] of Object.entries(patch)) {
      const definition = USER_DATA_FIELDS[field];
      if (!definition || !isValidValue(value, definition)) continue;
      storage.setItem(definition.localKey, JSON.stringify(value));
    }
    storage.removeItem(JOURNAL_KEY);
  } catch {
    recovered = false;
  }

  return { patch, recovered };
}

function readLocalData(storage) {
  const data = createEmptyUserData();
  for (const [field, definition] of Object.entries(USER_DATA_FIELDS)) {
    const value = parseJson(storage, definition.localKey, definition.initial);
    if (isValidValue(value, definition)) data[field] = value;
  }

  const journal = recoverJournal(storage);
  if (journal?.patch) {
    for (const [field, value] of Object.entries(journal.patch)) {
      const definition = USER_DATA_FIELDS[field];
      if (definition && isValidValue(value, definition)) data[field] = value;
    }
  }
  return { data, journalRecovered: journal?.recovered !== false };
}

function writeLocalCommit(storage, {
  patch,
  meta = null,
  metaStorageKey = null,
  snapshot = null,
  snapshotStorageKey = null,
  owner,
}) {
  // A hydrate or a session change commits the whole dataset as both the
  // patch and the snapshot. Writing it twice doubled the journal — the
  // largest single write the engine makes and the first to fail on a nearly
  // full device — so the same object is stored once.
  const journal = {
    version: SYNC_VERSION,
    patch: patch === snapshot ? null : patch,
    patchIsSnapshot: patch === snapshot,
    meta,
    metaKey: metaStorageKey,
    snapshot,
    snapshotKey: snapshotStorageKey,
    writtenAt: Date.now(),
  };
  if (owner !== undefined) journal.owner = owner;

  // The journal is written first. If a later mirror write fails, the next
  // boot can still reconstruct both the newest values and sync metadata.
  storage.setItem(JOURNAL_KEY, JSON.stringify(journal));

  let mirrorError = null;
  try {
    if (meta && metaStorageKey) {
      storage.setItem(metaStorageKey, JSON.stringify(meta));
    }
    if (snapshot && snapshotStorageKey) {
      storage.setItem(snapshotStorageKey, JSON.stringify(snapshot));
    }
    if (owner !== undefined) {
      storage.setItem(CURRENT_OWNER_KEY, JSON.stringify(owner));
    }
    for (const [field, value] of Object.entries(patch)) {
      const definition = USER_DATA_FIELDS[field];
      if (!definition) continue;
      storage.setItem(definition.localKey, JSON.stringify(value));
    }
    storage.removeItem(JOURNAL_KEY);
  } catch (error) {
    mirrorError = error;
  }

  return { durable: true, mirrorError };
}

function meaningful(field, value) {
  return !sameValue(value, USER_DATA_FIELDS[field].initial);
}

export function stableItemKey(item) {
  if (item && typeof item === 'object') {
    if (item.id !== undefined) return `id:${item.id}`;
    if (item.questionId !== undefined && item.date !== undefined) {
      return `history:${item.date}:${item.subject || ''}:${item.questionId}`;
    }
  }
  try {
    return `json:${JSON.stringify(item)}`;
  } catch {
    return `value:${String(item)}`;
  }
}

function unionArrays(remote, local) {
  const result = [];
  const seen = new Set();
  for (const item of [...remote, ...local]) {
    const key = stableItemKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function applySetArrayChanges(base, local, remote) {
  const baseKeys = new Set(base.map(stableItemKey));
  const localKeys = new Set(local.map(stableItemKey));
  const removed = new Set([...baseKeys].filter((key) => !localKeys.has(key)));
  const result = remote.filter((item) => !removed.has(stableItemKey(item)));
  const present = new Set(result.map(stableItemKey));
  for (const item of local) {
    const key = stableItemKey(item);
    if (!baseKeys.has(key) && !present.has(key)) {
      result.push(item);
      present.add(key);
    }
  }
  return result;
}

function applyKeyedObjectChanges(base, local, remote) {
  const result = { ...remote };
  const keys = new Set([...Object.keys(base), ...Object.keys(local)]);
  for (const key of keys) {
    const baseHas = Object.prototype.hasOwnProperty.call(base, key);
    const localHas = Object.prototype.hasOwnProperty.call(local, key);
    if (baseHas === localHas && (!localHas || sameValue(base[key], local[key]))) continue;
    if (localHas) result[key] = local[key];
    else delete result[key];
  }
  return result;
}

function applyKeyedArrayChanges(base, local, remote) {
  const toMap = (items) => new Map(items.map((item) => [stableItemKey(item), item]));
  const baseMap = toMap(base);
  const localMap = toMap(local);
  const result = toMap(remote);
  const keys = new Set([...baseMap.keys(), ...localMap.keys()]);
  for (const key of keys) {
    const baseHas = baseMap.has(key);
    const localHas = localMap.has(key);
    if (baseHas === localHas && (!localHas || sameValue(baseMap.get(key), localMap.get(key)))) continue;
    if (localHas) result.set(key, localMap.get(key));
    else result.delete(key);
  }
  return [...result.values()];
}

/** The Bangkok day a streak last counted, read the way updateStreak and
 *  streakShown read it. lastDate is stored as epoch milliseconds, and
 *  Date.parse() of a number is NaN, so the later day never won a merge. */
function streakDay(streak) {
  const value = streak?.lastDate;
  if (value === null || value === undefined || value === '') return 0;
  const day = bangkokDayNumber(value);
  return Number.isFinite(day) ? day : 0;
}

function mergeStreak(local, remote) {
  const localDate = streakDay(local);
  const remoteDate = streakDay(remote);
  if (localDate > remoteDate) return local;
  if (remoteDate > localDate) return remote;
  return {
    ...remote,
    ...local,
    streak: Math.max(Number(local?.streak) || 0, Number(remote?.streak) || 0),
  };
}

function mergeLegacy(field, local, remote) {
  const policy = USER_DATA_FIELDS[field].merge;
  if (policy === 'set-array' || policy === 'append-array' || policy === 'keyed-array') {
    return unionArrays(remote, local);
  }
  if (policy === 'keyed-object') return { ...remote, ...local };
  if (policy === 'streak') return mergeStreak(local, remote);
  return local;
}

// ── Key-array deltas ─────────────────────────────────────────────
// `base` used to be a FULL SECOND COPY of the field's previous value, kept so
// a merge could tell a deletion from a value the other device had not seen
// yet. For `history` that is the single most expensive thing in localStorage:
// the array is written to vmx-history, to the principal snapshot, to
// meta.dirty as base AND value, to the outbox record as base AND value, and
// into the recovery journal which embeds patch + meta + snapshot. Ten copies
// at the peak of a write, for an array that only ever grows by one row when a
// student answers a question.
//
// applySetArrayChanges only ever consumes `base` as a SET OF KEYS
// (base.map(stableItemKey)), so the keys are all that has to be stored — and
// not even all of them: the base key set can be rebuilt from the value plus
// which keys this change added and removed. Both of those are empty or
// one-element in normal use.
//
// Only for the two policies that read base as keys. keyed-object and
// keyed-array compare VALUES per key, so they keep the full base.
const KEY_ARRAY_POLICIES = new Set(['set-array', 'append-array']);

function keySetOf(items) {
  return new Set((Array.isArray(items) ? items : []).map(stableItemKey));
}

/** The change from `base` to `value`, as the keys it added and removed. */
export function changeDelta(base, value) {
  const baseKeys = keySetOf(base);
  const valueKeys = keySetOf(value);
  return {
    added: [...valueKeys].filter((k) => !baseKeys.has(k)),
    removed: [...baseKeys].filter((k) => !valueKeys.has(k)),
  };
}

/** Rebuild the base key set from the value and the delta that produced it. */
function baseKeysFrom(value, delta) {
  const keys = keySetOf(value);
  for (const k of delta.added || []) keys.delete(k);
  for (const k of delta.removed || []) keys.add(k);
  return keys;
}

function isDelta(entry) {
  return !!entry && Array.isArray(entry.added) && Array.isArray(entry.removed);
}

/** The record written since 5.95: the items this device added and the keys
 *  it removed — nothing else. Earlier shapes also carried `value`, the whole
 *  current array, and before that `base` as well: with `history` at a few
 *  thousand rows that put five or six copies of it in one phone's
 *  localStorage. The current array already lives in the principal snapshot
 *  and the field's own local key; a change record only has to say what
 *  changed. */
function isItemDelta(entry) {
  return !!entry && Array.isArray(entry.put) && Array.isArray(entry.removed);
}

function itemDelta(base, value) {
  const baseKeys = keySetOf(base);
  const valueKeys = keySetOf(value);
  return {
    put: value.filter((item) => !baseKeys.has(stableItemKey(item))),
    removed: [...baseKeys].filter((k) => !valueKeys.has(k)),
  };
}

/** Any earlier record for a key-array field, as an item delta — or null when
 *  it cannot be expressed as one (a legacy whole-value record, or a field
 *  whose merge policy needs the full base). */
function toItemDelta(field, entry) {
  if (!entry || entry.legacy) return null;
  if (isItemDelta(entry)) return entry;
  const policy = USER_DATA_FIELDS[field]?.merge;
  if (!KEY_ARRAY_POLICIES.has(policy) || !Array.isArray(entry.value)) return null;
  if (isDelta(entry)) {
    const added = new Set(entry.added);
    return {
      put: entry.value.filter((item) => added.has(stableItemKey(item))),
      removed: [...entry.removed],
    };
  }
  if (Array.isArray(entry.base)) return itemDelta(entry.base, entry.value);
  return null;
}

/** `remote` with this device's removals taken out and its additions put in.
 *  An item the remote already has keeps the remote's copy. */
function applyItemDelta(entry, remote) {
  const current = Array.isArray(remote) ? remote : [];
  if (!entry.put.length && !entry.removed.length) return current;
  const removed = new Set(entry.removed);
  const result = current.filter((item) => !removed.has(stableItemKey(item)));
  const present = new Set(result.map(stableItemKey));
  for (const item of entry.put) {
    const key = stableItemKey(item);
    if (present.has(key)) continue;
    result.push(item);
    present.add(key);
  }
  return result;
}

/** applySetArrayChanges, given the base as keys rather than as items. */
function applySetArrayChangesByKeys(baseKeys, local, remote) {
  const localKeys = keySetOf(local);
  const removed = new Set([...baseKeys].filter((key) => !localKeys.has(key)));
  const result = remote.filter((item) => !removed.has(stableItemKey(item)));
  const present = new Set(result.map(stableItemKey));
  for (const item of local) {
    const key = stableItemKey(item);
    if (!baseKeys.has(key) && !present.has(key)) {
      result.push(item);
      present.add(key);
    }
  }
  return result;
}

/** Fold a newer item delta into the one already recorded against the same base. */
function mergeItemDelta(prior, next) {
  const removedNext = new Set(next.removed);
  const putNext = new Set(next.put.map(stableItemKey));
  // Added then removed must not stay added; removed then put back must not
  // stay removed; an item put twice keeps the newer copy.
  const put = prior.put
    .filter((item) => {
      const key = stableItemKey(item);
      return !removedNext.has(key) && !putNext.has(key);
    })
    .concat(next.put);
  const removed = new Set([...prior.removed, ...next.removed]);
  for (const key of putNext) removed.delete(key);
  return { put, removed: [...removed] };
}

/** The record to store for one field's change: an item delta where the merge
 *  policy works on keys, the full base where it genuinely needs old values. */
function changeRecord(field, base, value) {
  const policy = USER_DATA_FIELDS[field]?.merge;
  if (!KEY_ARRAY_POLICIES.has(policy) || !Array.isArray(base) || !Array.isArray(value)) {
    return { base, value };
  }
  return itemDelta(base, value);
}

function foldChangeRecord(field, prior, next) {
  if (isItemDelta(next)) {
    const before = toItemDelta(field, prior);
    if (before) return mergeItemDelta(before, next);
    // A legacy record is the whole value, union-merged. It cannot become a
    // delta, so it is carried forward whole with the new change applied.
    return { ...prior, value: applyItemDelta(next, prior.value) };
  }
  // Records written by earlier builds are still in storage at upgrade time.
  // Keep the older base: it is the one the remote still agrees with.
  if (Object.prototype.hasOwnProperty.call(prior, 'base')) {
    return { base: prior.base, value: next.value };
  }
  return { ...prior, value: next.value };
}

/** Rewrite one field-change map so every key-array entry is an item delta.
 *  Returns null when nothing changed so callers can skip the write. Never
 *  makes an entry larger: a delta is a subset of the value it replaces. */
function compactChangeMap(map) {
  if (!map || typeof map !== 'object') return null;
  let touched = false;
  const out = { ...map };
  for (const [field, entry] of Object.entries(map)) {
    if (!entry || entry.legacy || isItemDelta(entry)) continue;
    const compact = toItemDelta(field, entry);
    if (!compact) continue;
    out[field] = compact;
    touched = true;
  }
  return touched ? out : null;
}

/**
 * Shrink the sync records a previous build left on this device.
 *
 * The delta shape only helps records written AFTER it shipped. A device that
 * was already full holds meta, outbox and possibly a stranded recovery journal
 * in the old shape — each carrying a full extra copy of `history` as `base` —
 * and cannot get out of that state by itself, because every write that would
 * replace those records fails for lack of room. Replacing a key with a SMALLER
 * value is the one write a full storage still accepts, so this runs before
 * anything else at boot and again inside the quota handlers.
 *
 * Nothing the student made is touched: the current values live in the
 * principal snapshot and the field's own key; only the change records shrink
 * to the items that changed.
 *
 * @returns {{ records: number, bytes: number }} what it freed
 */
export function compactSyncRecords(storage) {
  const result = { records: 0, bytes: 0 };
  if (!storage || typeof storage.key !== 'function' || !Number.isFinite(storage.length)) return result;
  const keys = [];
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (typeof k === 'string') keys.push(k);
    }
  } catch { return result; }

  const rewrite = (key, transform) => {
    let raw = null;
    try { raw = storage.getItem(key); } catch { return; }
    if (!raw) return;
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { return; }
    const next = transform(parsed);
    if (!next) return;
    const json = JSON.stringify(next);
    if (json.length >= raw.length) return;      // never grow a record
    try {
      storage.setItem(key, json);
      result.records += 1;
      result.bytes += raw.length - json.length;
    } catch { /* still no room even for the smaller record; leave it */ }
  };

  for (const key of keys) {
    if (key === metaKey(null)) {
      // The anonymous principal has no remote, so its dirty set was never
      // going to be pushed — it only ever grew, to a full copy of history on
      // the phone that reported this. Since 5.95 it is not written at all;
      // what an earlier build left behind is dropped here.
      rewrite(key, (meta) => (
        meta?.dirty && Object.keys(meta.dirty).length ? { ...meta, dirty: {} } : null
      ));
    } else if (key.startsWith(META_PREFIX)) {
      rewrite(key, (meta) => {
        const dirty = compactChangeMap(meta?.dirty);
        return dirty ? { ...meta, dirty } : null;
      });
    } else if (key.startsWith(OPERATION_PREFIX)) {
      rewrite(key, (op) => {
        const changes = compactChangeMap(op?.changes);
        return changes ? { ...op, changes } : null;
      });
    } else if (key === JOURNAL_KEY) {
      rewrite(key, (journal) => {
        const dirty = compactChangeMap(journal?.meta?.dirty);
        return dirty ? { ...journal, meta: { ...journal.meta, dirty } } : null;
      });
    }
  }
  return result;
}

function reconcileDirty(field, entry, remote) {
  if (isItemDelta(entry)) return applyItemDelta(entry, remote);
  const local = entry.value;

  // A delta carries the base as the keys it changed, which is all the
  // set/append merge ever read out of it.
  if (isDelta(entry)) {
    if (!entry.added.length && !entry.removed.length) return remote;
    return applySetArrayChangesByKeys(baseKeysFrom(local, entry), local, remote);
  }

  if (entry.legacy || !Object.prototype.hasOwnProperty.call(entry, 'base')) {
    return mergeLegacy(field, local, remote);
  }

  const base = entry.base;
  if (sameValue(local, base)) return remote;
  if (sameValue(remote, base)) return local;

  const policy = USER_DATA_FIELDS[field].merge;
  if (policy === 'set-array') return applySetArrayChanges(base, local, remote);
  // append-array used to union here, which cannot express a deletion:
  // "ล้างข้อมูลทั้งหมด" (history → []) came straight back on the next
  // flush whenever the cloud row had moved on, and was then pushed back to
  // every other device. With a base in hand the set logic is exact — drop
  // what this device removed, keep what the other device added.
  if (policy === 'append-array') return applySetArrayChanges(base, local, remote);
  if (policy === 'keyed-object') return applyKeyedObjectChanges(base, local, remote);
  if (policy === 'keyed-array') return applyKeyedArrayChanges(base, local, remote);
  if (policy === 'streak') return mergeStreak(local, remote);
  return local;
}

/** Fold `incoming`, a value this device never synced (the old origin's copy,
 *  src/lib/origin-move.js), into `current` by the field's own policy above.
 *  `current` is the change made since `base`, by default the field's initial
 *  value, the same shape hydrate() records for unsynced local data: a key
 *  both sides hold keeps current's value, anything only `incoming` has is
 *  added. A `base` holding what an item was at the last move lets that
 *  item take `incoming`'s copy when only `incoming` changed it. */
export function mergeFieldValue(field, current, incoming, base = USER_DATA_FIELDS[field].initial) {
  return reconcileDirty(field, { base: clone(base), value: current }, incoming);
}

function readPendingOperations(storage, userId) {
  if (!Number.isFinite(storage.length) || typeof storage.key !== 'function') return [];
  const prefix = operationKeyPrefix(userId);
  const operations = [];

  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const operation = parseJson(storage, key, null);
      if (
        !operation ||
        operation.version !== SYNC_VERSION ||
        !operation.changes ||
        typeof operation.changes !== 'object'
      ) continue;

      const changes = {};
      for (const [field, change] of Object.entries(operation.changes)) {
        const definition = USER_DATA_FIELDS[field];
        if (!definition || !change) continue;
        // Every shape ever written is still valid: records from earlier builds
        // carry `value` and possibly a full `base` and sit in storage at
        // upgrade time; an item delta carries only what changed.
        if (isItemDelta(change)) {
          if (!isValidValue(change.put, definition)) continue;
        } else {
          if (!isValidValue(change.value, definition)) continue;
          if (!isDelta(change) && !isValidValue(change.base, definition)) continue;
        }
        changes[field] = change;
      }
      if (Object.keys(changes).length === 0) continue;
      operations.push({
        key,
        token: operation.token || key,
        createdAt: Number.isFinite(operation.createdAt) ? operation.createdAt : 0,
        changes,
      });
    }
  } catch {
    return [];
  }

  operations.sort((a, b) => (
    a.createdAt - b.createdAt || a.key.localeCompare(b.key)
  ));
  return operations;
}

function replayOperations(data, operations) {
  const next = { ...data };
  const touched = new Set();
  for (const operation of operations) {
    for (const [field, change] of Object.entries(operation.changes)) {
      next[field] = reconcileDirty(field, change, next[field]);
      touched.add(field);
    }
  }
  return { data: next, touched };
}

function operationTouchesRemote(operation) {
  return Object.keys(operation.changes)
    .some((field) => Boolean(USER_DATA_FIELDS[field]?.remoteKey));
}

/** JSON with object keys sorted at every level, so two values that differ only in key
 *  order read the same. Arrays keep their order; callers sort the ones whose order says
 *  nothing (items of a set, keys removed). */
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}
const byCanonical = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
const canonicalItems = (items) => items.map((item) => [canonicalJson(item), item]).sort(byCanonical).map(([, item]) => item);

/** What one dirty entry of the previous build claims this device changed: the keys it set
 *  and removed, the items it put and removed. The shape depends on the change alone, not on
 *  the row the entry was last rebased on, nor on key or item order. Empty when the entry
 *  claims nothing (its value already equals its base). */
function pendingClaims(field, entry) {
  const definition = USER_DATA_FIELDS[field];
  if (isItemDelta(entry)) return { put: canonicalItems(entry.put), remove: [...entry.removed].sort() };
  if (isDelta(entry)) {
    const added = new Set(entry.added);
    return { put: canonicalItems((Array.isArray(entry.value) ? entry.value : []).filter((item) => added.has(stableItemKey(item)))),
      remove: [...entry.removed].sort() };
  }
  const value = entry.value;
  const base = entry.legacy || !Object.prototype.hasOwnProperty.call(entry, 'base') ? clone(definition.initial) : entry.base;
  if (Array.isArray(value)) {
    const before = new Map((Array.isArray(base) ? base : []).map((item) => [stableItemKey(item), item]));
    const after = new Map(value.map((item) => [stableItemKey(item), item]));
    return { put: canonicalItems([...after].filter(([key, item]) => !before.has(key) || !sameValue(before.get(key), item)).map(([, item]) => item)),
      remove: [...before.keys()].filter((key) => !after.has(key)).sort() };
  }
  if (definition.merge === 'keyed-object' && value && typeof value === 'object') {
    const from = base && typeof base === 'object' && !Array.isArray(base) ? base : {};
    const set = {};
    const remove = [];
    for (const key of new Set([...Object.keys(from), ...Object.keys(value)])) {
      const inBase = Object.prototype.hasOwnProperty.call(from, key);
      const inValue = Object.prototype.hasOwnProperty.call(value, key);
      if (inValue && (!inBase || !sameValue(from[key], value[key]))) set[key] = value[key];
      else if (inBase && !inValue) remove.push(key);
    }
    return { set, remove: remove.sort() };
  }
  return sameValue(base, value) ? {} : { value };
}
const claimsNothing = (claims) => Object.values(claims).every((part) =>
  Array.isArray(part) ? !part.length : part && typeof part === 'object' ? !Object.keys(part).length : part === undefined);

function acknowledgeRemoteOperationParts(storage, operations) {
  for (const operation of operations) {
    const current = parseJson(storage, operation.key, null);
    if (!current || (current.token || operation.key) !== operation.token) {
      // The originating tab updated this operation while the push was in
      // flight. Keep the newer cumulative value for the next flush.
      continue;
    }
    // Local-only fields (no remoteKey — e.g. readingChecklist) have nowhere
    // to be pushed, so retaining them here kept the record alive forever:
    // every later flush rewrote it and nothing ever deleted it. Their values
    // are already mirrored into the principal snapshot by writeLocalCommit,
    // so the acknowledged record can go in full.
    try {
      storage.removeItem(operation.key);
    } catch {
      // Keeping an acknowledged operation is safe: all merge policies are
      // idempotent, so a later retry cannot erase the already-synced value.
    }
  }
}

function fromRemoteRow(row) {
  if (!row) return { found: false, data: {}, present: new Set() };
  const data = {};
  const present = new Set();

  for (const [field, definition] of Object.entries(USER_DATA_FIELDS)) {
    if (!definition.remoteKey) continue;
    if (!Object.prototype.hasOwnProperty.call(row, definition.remoteKey)) continue;
    present.add(field);
    const raw = row[definition.remoteKey];
    const value = raw === null ? clone(definition.initial) : raw;
    if (!isValidValue(value, definition)) {
      const error = new Error(`Invalid remote value for ${field}`);
      error.code = 'INVALID_REMOTE_DATA';
      throw error;
    }
    data[field] = value;
  }
  return { found: true, data, present };
}

export function toRemoteUserData(data) {
  const payload = {};
  for (const [field, definition] of Object.entries(USER_DATA_FIELDS)) {
    if (definition.remoteKey) payload[definition.remoteKey] = data[field];
  }
  return payload;
}

function publicError(code, message, retryable = true, detail = null) {
  return detail ? { code, message, retryable, detail } : { code, message, retryable };
}

export function createBrowserLifecycle() {
  return {
    isOnline() {
      return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    },
    subscribe(listener) {
      if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};
      const onOnline = () => listener('online');
      const onOffline = () => listener('offline');
      const onVisible = () => {
        if (document.visibilityState === 'visible') listener('visible');
      };
      const onStorage = (event) => {
        const key = event.key;
        if (
          key === null ||
          key === JOURNAL_KEY ||
          key?.startsWith(OPERATION_PREFIX) ||
          key?.startsWith(DATA_PREFIX) ||
          key?.startsWith(META_PREFIX) ||
          key?.startsWith('vmx-user-intent-v2:') ||
          key?.startsWith('vmx-user-data-v2:') ||
          Object.values(USER_DATA_FIELDS).some(({ localKey }) => localKey === key)
        ) {
          listener('storage');
        }
      };
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      window.addEventListener('storage', onStorage);
      document.addEventListener('visibilitychange', onVisible);
      return () => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('storage', onStorage);
        document.removeEventListener('visibilitychange', onVisible);
      };
    },
  };
}

export function createUserDataSync({
  storage,
  remote,
  lifecycle = { isOnline: () => true, subscribe: () => () => {} },
  scheduler = {
    setTimeout: (fn, delay) => setTimeout(fn, delay),
    clearTimeout: (id) => clearTimeout(id),
  },
  now = () => Date.now(),
  random = () => Math.random(),
  debounceMs = 1500,
} = {}) {
  if (!storage?.getItem || !storage?.setItem || !storage?.removeItem) {
    throw new TypeError('createUserDataSync requires a storage adapter');
  }
  if (!remote?.pull || (!remote?.push && !remote?.apply)) {
    throw new TypeError('createUserDataSync requires a remote adapter');
  }

  if (remote.apply) return createAtomicUserDataSync({ storage, remote, lifecycle, scheduler, now, debounceMs,
    readLegacy: (id) => {
      const owner = parseJson(storage, CURRENT_OWNER_KEY, null);
      const snapshot = readPrincipalData(storage, id);
      const visible = id ? snapshot.found || owner === id : !owner || owner === ANONYMOUS;
      const data = snapshot.found ? snapshot.data : visible ? readLocalData(storage).data : createEmptyUserData();
      const operations = readPendingOperations(storage, id);
      const meta = normalizeMeta(parseJson(storage, metaKey(id), null));
      const recoverable = { ...data };
      for (const [field, change] of Object.entries(meta.dirty)) {
        if (!USER_DATA_FIELDS[field]?.remoteKey) continue;
        try { recoverable[field] = reconcileDirty(field, change, recoverable[field]); }
        catch { /* Original malformed metadata is preserved in the recovery evidence. */ }
      }
      // What the old build still has to send, not what it last read. Its outbox records are
      // rewritten (with a new token) only when it edits; a dirty entry no record covers (a
      // swept record, the sign-in mark) counts through the change it claims. A retained old
      // tab re-reads the row on every retry and rebases every dirty entry on it: base = the
      // row, value = the row with its own changes applied, in the row's key order. None of
      // that is new work, and a fingerprint of the entries themselves reopened the prompt
      // after every retry and re-applied the same stale values. The shape written before
      // this still counts as unchanged, so an upgrade does not reopen a prompt the learner
      // already answered.
      const covered = new Set(operations.flatMap((op) => Object.keys(op.changes)));
      const claims = {};
      for (const [field, change] of Object.entries(meta.dirty)) {
        if (!USER_DATA_FIELDS[field]?.remoteKey || covered.has(field)) continue;
        try { const claim = pendingClaims(field, change); if (!claimsNothing(claim)) claims[field] = claim; }
        catch { claims[field] = { malformed: canonicalJson(change) }; }
      }
      const tokens = operations.map((op) => [op.key, op.token]);
      const fingerprint = canonicalJson({ claims, operations: [...tokens].sort(byCanonical) });
      const previousFingerprint = JSON.stringify({ dirty: meta.dirty, operations: tokens });
      return { data: replayOperations(recoverable, operations).data, found: snapshot.found, visible,
        pending: Boolean(id && (Object.keys(claims).length || operations.some(operationTouchesRemote))),
        fingerprint, evidence: { meta, operations },
        /** True when `stored` (a fingerprint this engine saved) still describes this pending work. */
        unchangedSince: (stored) => stored === fingerprint || stored === previousFingerprint,
        // The old build's own changes (its dirty entries and outbox records) applied onto
        // `remoteData`, for a recovery that keeps them without replacing the rest of the account.
        merge: (remoteData) => {
          const merged = { ...remoteData };
          for (const [field, change] of Object.entries(meta.dirty)) {
            if (!USER_DATA_FIELDS[field]?.remoteKey) continue;
            try { merged[field] = reconcileDirty(field, change, merged[field]); }
            catch { /* Malformed metadata leaves the account's value in place. */ }
          }
          return replayOperations(merged, operations).data;
        } };
    },
  });

  // A device that filled up under the previous build cannot free itself:
  // every write that would replace its oversized records fails for lack of
  // room. Shrinking them in place is the one write a full storage accepts.
  try { compactSyncRecords(storage); } catch { /* best effort */ }

  const localInitial = readLocalData(storage);
  const ownerAtBoot = parseJson(storage, CURRENT_OWNER_KEY, null);
  const bootAnonymousOperations = ownerAtBoot && ownerAtBoot !== ANONYMOUS
    ? []
    : readPendingOperations(storage, null);
  const bootData = ownerAtBoot && ownerAtBoot !== ANONYMOUS
    ? createEmptyUserData()
    : replayOperations(localInitial.data, bootAnonymousOperations).data;

  // Self-heal for installs that already accumulated a backlog. Anonymous
  // operations have no remote to be pushed to, so once they are folded into
  // the snapshot below they are dead weight — and before the fix nothing ever
  // removed them, one cumulative record per page load. Commit the replayed
  // result first, then drop exactly the records that were replayed, so the
  // data survives and the queue stops growing. (The sign-out restore path
  // does the same merge-then-commit, so it stays correct without them.)
  if (bootAnonymousOperations.length > 0) {
    try {
      writeLocalCommit(storage, {
        patch: bootData,
        meta: normalizeMeta(parseJson(storage, metaKey(null), null)),
        metaStorageKey: metaKey(null),
        snapshot: bootData,
        snapshotStorageKey: dataKey(null),
        owner: ANONYMOUS,
      });
      for (const operation of bootAnonymousOperations) {
        try { storage.removeItem(operation.key); } catch { /* keep going */ }
      }
    } catch {
      // Snapshot commit failed (quota) — keep the operations, they are still
      // the durable copy and the next boot will try again.
    }
  }
  const initial = {
    data: bootData,
    journalRecovered: localInitial.journalRecovered,
  };
  let state = {
    principalId: null,
    data: initial.data,
    sync: {
      phase: 'local-only',
      pending: false,
      dirtyFields: [],
      lastSyncedAt: null,
      error: initial.journalRecovered
        ? null
        : publicError('LOCAL_RECOVERY_PENDING', 'ข้อมูลบันทึกไว้แล้ว แต่ยังจัดเก็บไม่สมบูรณ์'),
    },
  };
  let userId = null;
  // True when the constructor hid an account's data behind an empty dataset
  // because CURRENT_OWNER_KEY named a user. Cleared as soon as the real
  // session outcome (sign-in or signed-out) has been applied.
  let bootSuppressedData = Boolean(ownerAtBoot && ownerAtBoot !== ANONYMOUS);
  let activeMeta = normalizeMeta(parseJson(storage, metaKey(null), null));
  let sessionGeneration = 0;
  let hydratedUserId = null;
  let retryAttempt = 0;
  let timer = null;
  let disposed = false;
  let operationSequence = 0;
  let activeOperation = null;
  let unsubscribeLifecycle = null;
  const instanceId = globalThis.crypto?.randomUUID?.()
    || `${now().toString(36)}-${(++storeInstanceSequence).toString(36)}-${Math.floor(random() * 1e9).toString(36)}`;
  let localOperationSequence = 0;
  const listeners = new Set();

  const publish = (data = state.data, sync = state.sync, principalId = userId) => {
    state = { principalId, data, sync };
    for (const listener of listeners) listener();
  };

  const syncShape = (patch = {}) => {
    const dirtyFields = new Set(Object.keys(activeMeta.dirty || {}));
    for (const operation of readPendingOperations(storage, userId)) {
      for (const field of Object.keys(operation.changes)) {
        if (USER_DATA_FIELDS[field]?.remoteKey) dirtyFields.add(field);
      }
    }
    return {
      ...state.sync,
      dirtyFields: [...dirtyFields],
      pending: dirtyFields.size > 0,
      lastSyncedAt: activeMeta.lastSyncedAt || state.sync.lastSyncedAt || null,
      ...patch,
    };
  };

  /** Drop this store's own outbox record (used once its changes are durable
   *  in the principal snapshot, which boot reads). */
  const discardOperationRecord = () => {
    try { storage.removeItem(`${operationKeyPrefix(userId)}${instanceId}`); } catch { /* nothing to reclaim */ }
  };

  const persistOperation = (changes) => {
    const key = `${operationKeyPrefix(userId)}${instanceId}`;
    const existing = parseJson(storage, key, null);
    const cumulativeChanges = {
      ...(
        existing?.changes && typeof existing.changes === 'object'
          ? existing.changes
          : {}
      ),
    };
    for (const [field, change] of Object.entries(changes)) {
      const prior = cumulativeChanges[field];
      cumulativeChanges[field] = prior ? foldChangeRecord(field, prior, change) : change;
    }
    const token = `${instanceId}:${++localOperationSequence}`;
    storage.setItem(key, JSON.stringify({
      version: SYNC_VERSION,
      token,
      createdAt: Number.isFinite(existing?.createdAt) ? existing.createdAt : now(),
      changes: cumulativeChanges,
    }));
    return key;
  };

  const clearTimer = () => {
    if (timer !== null) scheduler.clearTimeout(timer);
    timer = null;
  };

  const persistMeta = (meta) => {
    storage.setItem(metaKey(userId), JSON.stringify(meta));
  };

  const schedule = (kind, delay) => {
    clearTimer();
    timer = scheduler.setTimeout(() => {
      timer = null;
      if (kind === 'hydrate') hydrate();
      else flush();
    }, delay);
  };

  // Storage that is full stays full, so a retry is worth exactly one attempt
  // — after something was actually freed. The first version of the hydrate
  // handler re-scheduled on every failure at debounceMs, which on a full
  // device was a 1.5 s loop that made the error banner flicker without end.
  let quotaRetryUsed = false;

  const reclaimForQuota = () => {
    let bytes = 0;
    try { bytes += compactSyncRecords(storage).bytes; } catch { /* keep going */ }
    try {
      bytes += reclaim(storage, {
        today: todayKey(),
        operationPrefix: operationKeyPrefix(userId),
        protectKey: `${operationKeyPrefix(userId)}${instanceId}`,
      }).bytes;
    } catch { /* keep going */ }
    return bytes;
  };

  const quotaMessage = (what) => {
    // Name the keys that are actually using the room. A banner that only says
    // "full" leaves everyone guessing which of a dozen families it is.
    let detail = null;
    try { detail = describeUsage(storage).line; } catch { detail = null; }
    return publicError(
      'LOCAL_WRITE_FAILED',
      `พื้นที่จัดเก็บในเครื่องไม่พอ จึงยัง${what}ไม่ได้ ข้อมูลในเครื่องยังอยู่ครบ`,
      false,
      detail,
    );
  };

  const scheduleRetry = (kind) => {
    retryAttempt += 1;
    const base = Math.min(30000, 1500 * (2 ** Math.min(retryAttempt - 1, 5)));
    const jitter = 0.8 + (Math.max(0, Math.min(1, random())) * 0.4);
    schedule(kind, Math.round(base * jitter));
  };

  const markLegacyDirty = (meta, data) => {
    const next = { ...meta, dirty: { ...meta.dirty } };
    for (const field of REMOTE_FIELDS) {
      if (!meaningful(field, data[field])) continue;
      next.dirty[field] = { value: data[field], legacy: true };
    }
    if (Object.keys(next.dirty).length > 0) next.revision += 1;
    return next;
  };

  const hydrate = async () => {
    if (disposed || !userId || activeOperation !== null) return;
    if (lifecycle.isOnline() === false) {
      publish(state.data, syncShape({
        phase: 'offline',
        error: Object.keys(activeMeta.dirty).length > 0
          ? publicError('OFFLINE', 'บันทึกไว้ในเครื่องแล้ว และจะซิงก์เมื่อกลับมาออนไลน์')
          : null,
      }));
      return;
    }
    const operation = ++operationSequence;
    activeOperation = operation;
    const generation = sessionGeneration;
    publish(state.data, syncShape({
      phase: lifecycle.isOnline() ? 'hydrating' : 'offline',
      error: null,
    }));

    try {
      const row = await remote.pull(userId);
      if (disposed || generation !== sessionGeneration) return;
      const remoteSnapshot = fromRemoteRow(row);
      const ownerBefore = parseJson(storage, CURRENT_OWNER_KEY, null);
      const accountChanged = Boolean(ownerBefore && ownerBefore !== userId && ownerBefore !== ANONYMOUS);
      let merged = { ...state.data };
      const nextDirty = { ...activeMeta.dirty };

      for (const field of REMOTE_FIELDS) {
        const definition = USER_DATA_FIELDS[field];
        const dirty = nextDirty[field];
        if (dirty) {
          const remoteValue = remoteSnapshot.present.has(field)
            ? remoteSnapshot.data[field]
            : clone(definition.initial);
          const value = remoteSnapshot.found
            ? reconcileDirty(field, dirty, remoteValue)
            : (isItemDelta(dirty) ? merged[field] : dirty.value);
          merged[field] = value;
          nextDirty[field] = isItemDelta(dirty) ? dirty : { ...dirty, value };
          continue;
        }

        if (remoteSnapshot.present.has(field)) {
          // Presence, not truthiness: [] and {} are legitimate remote values.
          merged[field] = remoteSnapshot.data[field];
        } else if (accountChanged) {
          // Do not leak the previous account's local values into a new account.
          merged[field] = clone(definition.initial);
        } else if (!remoteSnapshot.found && meaningful(field, merged[field])) {
          nextDirty[field] = {
            base: clone(definition.initial),
            value: merged[field],
            legacy: !activeMeta.initialized,
          };
        }
      }

      const pendingOperations = readPendingOperations(storage, userId);
      const replayed = replayOperations(merged, pendingOperations);
      merged = replayed.data;
      for (const field of replayed.touched) {
        const definition = USER_DATA_FIELDS[field];
        if (!definition.remoteKey) continue;
        const remoteValue = remoteSnapshot.present.has(field)
          ? remoteSnapshot.data[field]
          : clone(definition.initial);
        // The delta shape, like every other writer: the old {base, value}
        // record here was the one place still writing three copies of a
        // history in one setItem after a boot with unpushed work.
        nextDirty[field] = changeRecord(field, clone(remoteValue), merged[field]);
      }

      const nextMeta = {
        ...activeMeta,
        initialized: true,
        dirty: nextDirty,
        revision: activeMeta.revision + (
          sameValue(activeMeta.dirty, nextDirty) ? 0 : 1
        ),
      };
      const commit = writeLocalCommit(storage, {
        patch: merged,
        meta: nextMeta,
        metaStorageKey: metaKey(userId),
        snapshot: merged,
        snapshotStorageKey: dataKey(userId),
        owner: userId,
      });
      activeMeta = nextMeta;
      hydratedUserId = userId;
      retryAttempt = 0;

      const hasPending = (
        Object.keys(nextDirty).length > 0 ||
        pendingOperations.some(operationTouchesRemote)
      );
      publish(merged, syncShape({
        phase: hasPending ? 'pending' : 'synced',
        error: commit.mirrorError
          ? publicError('LOCAL_MIRROR_FAILED', 'ข้อมูลปลอดภัยใน recovery journal และจะลองจัดเก็บอีกครั้ง')
          : null,
      }));
      if (hasPending) schedule('flush', debounceMs);
    } catch (error) {
      if (disposed || generation !== sessionGeneration) return;

      // A full disk lands here too. `writeLocalCommit` writes the recovery
      // journal outside its own try, so a QuotaExceededError escapes the whole
      // hydrate — and this catch used to report every escape as "ยังอ่านข้อมูล
      // จากบัญชีไม่ได้", which sends the student to check their connection
      // while the actual problem is local and permanent. Worse, the retry
      // below then loops on a condition the network can never fix.
      if (isQuotaError(error)) {
        const freed = reclaimForQuota();
        publish(state.data, syncShape({
          phase: 'error',
          error: quotaMessage('ดึงข้อมูลจากบัญชีมาเก็บ'),
        }));
        // One retry per session, and only when space actually came back. No
        // reschedule otherwise: the banner stays put and stops flickering.
        if (freed > 0 && !quotaRetryUsed) {
          quotaRetryUsed = true;
          schedule('hydrate', debounceMs);
        }
        return;
      }

      const isOffline = lifecycle.isOnline() === false;
      const code = error?.code === 'INVALID_REMOTE_DATA'
        ? 'INVALID_REMOTE_DATA'
        : 'REMOTE_PULL_FAILED';
      publish(state.data, syncShape({
        phase: isOffline ? 'offline' : 'error',
        error: publicError(
          code,
          code === 'INVALID_REMOTE_DATA'
            ? 'ข้อมูลบนบัญชีมีรูปแบบไม่ถูกต้อง จึงยังไม่เขียนทับ'
            : 'ยังอ่านข้อมูลจากบัญชีไม่ได้ ข้อมูลในเครื่องยังอยู่ครบ',
          code !== 'INVALID_REMOTE_DATA',
        ),
      }));
      if (code !== 'INVALID_REMOTE_DATA') scheduleRetry('hydrate');
    } finally {
      if (activeOperation === operation) activeOperation = null;
    }
  };

  const flush = async () => {
    if (
      disposed ||
      !userId ||
      hydratedUserId !== userId ||
      activeOperation !== null
    ) return;
    const queuedBeforeFlush = readPendingOperations(storage, userId);
    if (
      Object.keys(activeMeta.dirty).length === 0 &&
      !queuedBeforeFlush.some(operationTouchesRemote)
    ) return;

    if (lifecycle.isOnline() === false) {
      publish(state.data, syncShape({
        phase: 'offline',
        error: publicError('OFFLINE', 'บันทึกไว้ในเครื่องแล้ว และจะซิงก์เมื่อกลับมาออนไลน์'),
      }));
      scheduleRetry('flush');
      return;
    }

    const operation = ++operationSequence;
    activeOperation = operation;
    const generation = sessionGeneration;
    publish(state.data, syncShape({ phase: 'syncing', error: null }));
    let failureStage = 'pull';

    try {
      // Re-read immediately before every write. A device or tab may have
      // changed unrelated cloud fields since this store hydrated; rebasing
      // here keeps those changes instead of replacing them with a stale row.
      const row = await remote.pull(userId);
      if (disposed || generation !== sessionGeneration) return;
      const remoteSnapshot = fromRemoteRow(row);
      let rebasedData = { ...state.data };
      const rebasedDirty = { ...activeMeta.dirty };

      for (const field of REMOTE_FIELDS) {
        const definition = USER_DATA_FIELDS[field];
        const dirty = rebasedDirty[field];
        if (dirty) {
          const remoteValue = remoteSnapshot.present.has(field)
            ? remoteSnapshot.data[field]
            : clone(definition.initial);
          const value = remoteSnapshot.found
            ? reconcileDirty(field, dirty, remoteValue)
            : (isItemDelta(dirty) ? rebasedData[field] : dirty.value);
          rebasedData[field] = value;
          rebasedDirty[field] = changeRecord(field, clone(remoteValue), value);
        } else if (remoteSnapshot.present.has(field)) {
          rebasedData[field] = remoteSnapshot.data[field];
        }
      }

      // Capture all durable operations that exist after the network read.
      // Operations written while the subsequent push is in flight remain in
      // storage and are picked up by the follow-up flush.
      const capturedOperations = readPendingOperations(storage, userId);
      const replayed = replayOperations(rebasedData, capturedOperations);
      rebasedData = replayed.data;
      for (const field of replayed.touched) {
        const definition = USER_DATA_FIELDS[field];
        if (!definition.remoteKey) continue;
        const remoteValue = remoteSnapshot.present.has(field)
          ? remoteSnapshot.data[field]
          : clone(definition.initial);
        rebasedDirty[field] = changeRecord(field, clone(remoteValue), rebasedData[field]);
      }

      const rebaseChanged = (
        !sameValue(state.data, rebasedData) ||
        !sameValue(activeMeta.dirty, rebasedDirty)
      );
      const rebasedMeta = {
        ...activeMeta,
        dirty: rebasedDirty,
        revision: activeMeta.revision + (rebaseChanged ? 1 : 0),
      };
      writeLocalCommit(storage, {
        patch: rebasedData,
        meta: rebasedMeta,
        metaStorageKey: metaKey(userId),
        snapshot: rebasedData,
        snapshotStorageKey: dataKey(userId),
        owner: userId,
      });
      activeMeta = rebasedMeta;
      publish(rebasedData, syncShape({ phase: 'syncing', error: null }));

      const payload = toRemoteUserData(rebasedData);
      failureStage = 'push';
      await remote.push(userId, payload);
      if (disposed || generation !== sessionGeneration) return;
      retryAttempt = 0;

      acknowledgeRemoteOperationParts(storage, capturedOperations);
      const remainingOperations = readPendingOperations(storage, userId);
      const afterAck = replayOperations(rebasedData, remainingOperations);
      const remainingDirty = {};
      for (const field of afterAck.touched) {
        const definition = USER_DATA_FIELDS[field];
        if (!definition.remoteKey) continue;
        remainingDirty[field] = changeRecord(field, clone(rebasedData[field]), afterAck.data[field]);
      }
      const hasRemotePending = remainingOperations.some(operationTouchesRemote);
      const syncedAt = hasRemotePending
        ? activeMeta.lastSyncedAt
        : now();
      const nextMeta = {
        ...activeMeta,
        dirty: remainingDirty,
        initialized: true,
        revision: activeMeta.revision + 1,
        lastSyncedAt: syncedAt,
      };
      writeLocalCommit(storage, {
        patch: afterAck.data,
        meta: nextMeta,
        metaStorageKey: metaKey(userId),
        snapshot: afterAck.data,
        snapshotStorageKey: dataKey(userId),
        owner: userId,
      });
      activeMeta = nextMeta;
      publish(afterAck.data, syncShape({
        phase: hasRemotePending ? 'pending' : 'synced',
        error: null,
        lastSyncedAt: syncedAt,
      }));
      if (hasRemotePending) schedule('flush', 0);
    } catch (error) {
      if (disposed || generation !== sessionGeneration) return;

      // The local commit before the push can hit the quota too. Retrying that
      // on the network back-off would loop every 30 s on a condition the
      // network cannot change, and blame the account for a full disk.
      if (isQuotaError(error)) {
        const freed = reclaimForQuota();
        publish(state.data, syncShape({
          phase: 'error',
          error: quotaMessage('ส่งข้อมูลขึ้นบัญชี'),
        }));
        if (freed > 0 && !quotaRetryUsed) {
          quotaRetryUsed = true;
          schedule('flush', debounceMs);
        }
        return;
      }

      const invalidRemote = error?.code === 'INVALID_REMOTE_DATA';
      const code = invalidRemote
        ? 'INVALID_REMOTE_DATA'
        : (failureStage === 'pull' ? 'REMOTE_PULL_FAILED' : 'REMOTE_PUSH_FAILED');
      publish(state.data, syncShape({
        phase: lifecycle.isOnline() === false ? 'offline' : 'error',
        error: publicError(
          code,
          'บันทึกไว้ในเครื่องแล้ว แต่ยังส่งขึ้นบัญชีไม่สำเร็จ',
        ),
      }));
      if (!invalidRemote) scheduleRetry('flush');
    } finally {
      if (activeOperation === operation) activeOperation = null;
    }
  };

  const change = (command) => {
    const expectedPrincipal = command.principalId || null;
    if (
      Object.prototype.hasOwnProperty.call(command, 'principalId') &&
      expectedPrincipal !== userId
    ) {
      return { accepted: false, error: { code: 'STALE_PRINCIPAL' } };
    }
    if (typeof command.derive !== 'function') {
      throw new TypeError('CHANGE requires derive(currentData)');
    }
    const currentData = replayOperations(
      state.data,
      readPendingOperations(storage, userId),
    ).data;
    const patch = command.derive(currentData);
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new TypeError('CHANGE derive() must return a partial data object');
    }

    const changed = {};
    for (const [field, value] of Object.entries(patch)) {
      const definition = USER_DATA_FIELDS[field];
      if (!definition) throw new TypeError(`Unknown user-data field: ${field}`);
      if (!isValidValue(value, definition)) {
        throw new TypeError(`Invalid value for user-data field: ${field}`);
      }
      if (!sameValue(currentData[field], value)) changed[field] = value;
    }
    if (Object.keys(changed).length === 0) {
      return { accepted: true, generation: activeMeta.revision };
    }

    const nextData = { ...currentData, ...changed };
    const nextMeta = {
      ...activeMeta,
      revision: activeMeta.revision + 1,
      dirty: { ...activeMeta.dirty },
    };
    for (const [field, value] of Object.entries(changed)) {
      if (!USER_DATA_FIELDS[field].remoteKey) continue;
      // Signed out there is nothing to push to, and the first sign-in marks
      // the whole workspace dirty anyway (markLegacyDirty), so tracking here
      // only ever accumulated a copy of everything the student did.
      if (!userId) continue;
      const existing = nextMeta.dirty[field];
      nextMeta.dirty[field] = existing
        ? foldChangeRecord(field, existing, changeRecord(field, currentData[field], value))
        : changeRecord(field, currentData[field], value);
    }

    const operationChanges = Object.fromEntries(
      Object.entries(changed).map(([field, value]) => [
        field,
        changeRecord(field, currentData[field], value),
      ]),
    );
    try {
      // A unique per-store operation is the first durability boundary. Two
      // tabs can overwrite shared snapshots, but never each other's outbox
      // entries; replay restores both changes after a crash or reload.
      persistOperation(operationChanges);
    } catch (writeError) {
      // Out of room is not a blip — the quota stays full, so the next write
      // fails too and the student sees the same message on every action with
      // no way out from inside the app. Reclaim what is provably dead (old
      // daily-question keys, expired caches, superseded outbox records) and
      // try once more before giving up. Nothing the student wrote is touched.
      let recovered = false;
      if (isQuotaError(writeError)) {
        try {
          // Shrink the old-shape records first (that is where the room is on
          // a device that filled up under the previous build), sweep the dead
          // keys, then try the write once more.
          reclaimForQuota();
          persistOperation(operationChanges);
          recovered = true;
        } catch {
          // Still no room. Fall through and say so — the alternative is
          // deleting the student's own work to make space, which is worse
          // than the honest refusal.
          recovered = false;
        }
      }
      if (!recovered) {
        publish(state.data, syncShape({
          phase: 'error',
          error: publicError(
            'LOCAL_WRITE_FAILED',
            'พื้นที่จัดเก็บในเครื่องไม่พอ จึงยังไม่บันทึกการเปลี่ยนแปลงนี้',
            false,
          ),
        }));
        return {
          accepted: false,
          error: { code: 'LOCAL_WRITE_FAILED' },
        };
      }
    }

    try {
      const commit = writeLocalCommit(storage, {
        patch: changed,
        meta: nextMeta,
        metaStorageKey: metaKey(userId),
        snapshot: nextData,
        snapshotStorageKey: dataKey(userId),
        owner: principalKey(userId),
      });
      activeMeta = nextMeta;
      // An anonymous principal has no remote to push to, so once the snapshot
      // commit above succeeded the outbox record is pure redundancy — and
      // nothing else ever deleted it (flush() returns early without a userId).
      // Left in place it grew one cumulative record per page load, each
      // carrying `base` AND `value` of the whole dataset, until localStorage
      // filled and every finished exam was silently dropped.
      if (!userId) discardOperationRecord();
      publish(nextData, syncShape({
        phase: userId
          ? (
            lifecycle.isOnline() === false
              ? 'offline'
              : (hydratedUserId === userId ? 'pending' : 'hydrating')
          )
          : 'local-only',
        error: commit.mirrorError
          ? publicError('LOCAL_MIRROR_FAILED', 'ข้อมูลปลอดภัยใน recovery journal และจะลองจัดเก็บอีกครั้ง')
          : null,
      }));
      if (userId && hydratedUserId === userId) schedule('flush', debounceMs);
      return { accepted: true, generation: nextMeta.revision };
    } catch {
      // The append-only operation above is already durable. A failed shared
      // snapshot mirror must not make the accepted edit disappear in-memory.
      activeMeta = nextMeta;
      publish(nextData, syncShape({
        phase: 'error',
        error: publicError(
          'LOCAL_MIRROR_FAILED',
          'บันทึกการเปลี่ยนแปลงไว้แล้ว แต่ยังจัด snapshot ในเครื่องไม่สำเร็จ',
          false,
        ),
      }));
      if (userId && hydratedUserId === userId) schedule('flush', debounceMs);
      return { accepted: true, generation: nextMeta.revision };
    }
  };

  const sessionChanged = (nextUserId) => {
    const normalized = nextUserId || null;
    // `userId` starts as null, so a boot that resolves to signed-out looks like
    // "no change" here — but if the constructor hid an account's data behind an
    // empty dataset (CURRENT_OWNER_KEY named a user), returning now would leave
    // the app showing nothing. Let that case through to the restore path.
    if (
      normalized === userId
      && (normalized === null || hydratedUserId === normalized)
      && !(normalized === null && bootSuppressedData)
    ) {
      return { accepted: true };
    }

    clearTimer();
    sessionGeneration += 1;
    activeOperation = null;
    retryAttempt = 0;
    quotaRetryUsed = false;
    const previousUserId = userId;
    userId = normalized;
    hydratedUserId = null;

    if (!userId) {
      // `previousUserId` is null on a fresh boot, but that does NOT mean the
      // in-memory data is the anonymous workspace: when CURRENT_OWNER_KEY named
      // an account, the constructor deliberately booted with an EMPTY dataset so
      // account data stays hidden until the session is confirmed. If the session
      // then resolves to signed-out (an expired token is the common case), the
      // early return below would publish that empty snapshot and the student
      // would see an app with nothing in it while their work sat in storage.
      // Fall through to the restore path instead.
      if (!previousUserId && !bootSuppressedData) {
        activeMeta = normalizeMeta(parseJson(storage, metaKey(null), null));
        publish(state.data, syncShape({ phase: 'local-only', error: null }));
        return { accepted: true };
      }
      bootSuppressedData = false;

      // Restore the separate signed-out workspace. Account-owned data stays
      // hidden, while work created before sign-in is not erased.
      const anonymousSnapshot = readPrincipalData(storage, null);
      const safeBase = anonymousSnapshot.found
        ? anonymousSnapshot.data
        : createEmptyUserData();
      const safeData = replayOperations(
        safeBase,
        readPendingOperations(storage, null),
      ).data;
      activeMeta = normalizeMeta(parseJson(storage, metaKey(null), null));
      try {
        writeLocalCommit(storage, {
          patch: safeData,
          meta: activeMeta,
          metaStorageKey: metaKey(null),
          snapshot: safeData,
          snapshotStorageKey: dataKey(null),
          owner: ANONYMOUS,
        });
      } catch {}
      publish(safeData, syncShape({
        phase: 'local-only',
        error: null,
        lastSyncedAt: null,
      }));
      return { accepted: true };
    }

    bootSuppressedData = false; // a real account is now selected
    const storedMetaRaw = parseJson(storage, metaKey(userId), null);
    activeMeta = normalizeMeta(storedMetaRaw);
    const ownerBefore = parseJson(storage, CURRENT_OWNER_KEY, null);
    const accountSnapshot = readPrincipalData(storage, userId);
    let selectedData;
    if (accountSnapshot.found) {
      selectedData = accountSnapshot.data;
    } else if (!ownerBefore || ownerBefore === ANONYMOUS) {
      selectedData = state.data;
    } else if (ownerBefore === userId) {
      // Upgrade path from the old global-only localStorage layout.
      selectedData = readLocalData(storage).data;
    } else {
      selectedData = createEmptyUserData();
    }
    selectedData = replayOperations(
      selectedData,
      readPendingOperations(storage, userId),
    ).data;

    if (!storedMetaRaw && (!ownerBefore || ownerBefore === ANONYMOUS || ownerBefore === userId)) {
      const anonymousMeta = normalizeMeta(parseJson(storage, metaKey(null), null));
      if (Object.keys(anonymousMeta.dirty).length > 0) {
        activeMeta = {
          ...anonymousMeta,
          initialized: false,
          revision: anonymousMeta.revision + 1,
        };
      } else {
        activeMeta = markLegacyDirty(activeMeta, selectedData);
      }
    }

    try {
      writeLocalCommit(storage, {
        patch: selectedData,
        meta: activeMeta,
        metaStorageKey: metaKey(userId),
        snapshot: selectedData,
        snapshotStorageKey: dataKey(userId),
        owner: userId,
      });
    } catch {
      try { persistMeta(activeMeta); } catch {}
    }

    publish(selectedData, syncShape({
      phase: lifecycle.isOnline() ? 'hydrating' : 'offline',
      error: null,
    }));
    hydrate();
    return { accepted: true };
  };

  const refresh = () => {
    retryAttempt = 0;
    clearTimer();
    if (!userId) return { accepted: false, error: { code: 'NO_SESSION' } };
    if (hydratedUserId === userId) flush();
    else hydrate();
    return { accepted: true };
  };

  const handleLifecycle = (reason) => {
    if (disposed) return;
    if (reason === 'storage') {
      const persisted = readPrincipalData(storage, userId);
      const base = persisted.found ? persisted.data : state.data;
      const replayed = replayOperations(
        base,
        readPendingOperations(storage, userId),
      );
      publish(replayed.data, syncShape());
      if (userId) refresh();
      return;
    }
    if (!userId) return;
    if (reason === 'offline') {
      if (Object.keys(activeMeta.dirty).length > 0) {
        publish(state.data, syncShape({
          phase: 'offline',
          error: publicError('OFFLINE', 'บันทึกไว้ในเครื่องแล้ว และจะซิงก์เมื่อกลับมาออนไลน์'),
        }));
      }
      return;
    }
    refresh();
  };

  const resumeLifecycle = () => {
    if (disposed || unsubscribeLifecycle) return;
    unsubscribeLifecycle = lifecycle.subscribe(handleLifecycle);
    if (!userId || activeOperation !== null) return;
    if (hydratedUserId === userId) {
      const queued = readPendingOperations(storage, userId);
      if (
        Object.keys(activeMeta.dirty).length > 0 ||
        queued.some(operationTouchesRemote)
      ) schedule('flush', 0);
    } else {
      schedule('hydrate', 0);
    }
  };

  const pauseLifecycle = () => {
    if (unsubscribeLifecycle) unsubscribeLifecycle();
    unsubscribeLifecycle = null;
    sessionGeneration += 1;
    activeOperation = null;
    clearTimer();
  };

  return {
    getSnapshot() {
      return state;
    },
    subscribe(listener) {
      if (disposed) return () => {};
      listeners.add(listener);
      resumeLifecycle();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) pauseLifecycle();
      };
    },
    send(command) {
      if (disposed) return { accepted: false, error: { code: 'CLOSED' } };
      resumeLifecycle();
      if (!command || typeof command.type !== 'string') {
        throw new TypeError('UserDataSync command requires a type');
      }
      if (command.type === 'CHANGE') return change(command);
      if (command.type === 'SESSION_CHANGED') return sessionChanged(command.userId);
      if (command.type === 'REFRESH_REQUESTED') return refresh();
      throw new TypeError(`Unknown UserDataSync command: ${command.type}`);
    },
    close() {
      disposed = true;
      pauseLifecycle();
      listeners.clear();
    },
  };
}
