export const NOTES_RETRY_SESSION_KEY = 'vmx-notes-retry-target';

export function parseNoteRetryTarget(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    if (typeof value.subject !== 'string' || !value.subject.trim() || value.subject.length > 100) return null;
    if (value.topic != null && (typeof value.topic !== 'string' || value.topic.length > 200)) return null;
    return { subject: value.subject, topic: value.topic || null };
  } catch {
    return null;
  }
}

/** The address that opens the notes at one topic, and at one section of it. */
export function noteHref(subject, topic = null, section = null) {
  const query = new URLSearchParams({ note: subject });
  if (topic) query.set('topic', topic);
  if (topic && section) query.set('at', section);
  return `/?${query}`;
}

/** What such an address asks for, or null. NotesView checks that the topic and the section are there. */
export function noteAsked(search) {
  const query = new URLSearchParams(search || '');
  const asked = parseNoteRetryTarget(JSON.stringify({ subject: query.get('note'), topic: query.get('topic') }));
  if (!asked || !/^[a-z0-9-]+$/.test(asked.subject)) return null;
  const section = query.get('at') || '';
  return { ...asked, section: asked.topic && section && section.length <= 300 ? section : null };
}

/** Once the notes stand open the address has done its work: left there, a reload from any later page came back here. */
export function dropNoteAsked() {
  try {
    if (new URLSearchParams(window.location.search).has('note')) window.history.replaceState(window.history.state, '', '/');
  } catch { /* the address stays as it was */ }
}

export function saveNoteRetryTarget(subject, topic, session = window.sessionStorage) {
  try {
    session.setItem(NOTES_RETRY_SESSION_KEY, JSON.stringify({ subject, topic: topic || null }));
    return true;
  } catch {
    return false;
  }
}

export function readNoteRetryTarget(session = window.sessionStorage) {
  try {
    return parseNoteRetryTarget(session.getItem(NOTES_RETRY_SESSION_KEY));
  } catch {
    return null;
  }
}

export function clearNoteRetryTarget(session = window.sessionStorage) {
  try {
    session.removeItem(NOTES_RETRY_SESSION_KEY);
    return true;
  } catch {
    return false;
  }
}

export function consumeNoteRetryTarget(session = window.sessionStorage) {
  const target = readNoteRetryTarget(session);
  clearNoteRetryTarget(session);
  return target;
}
