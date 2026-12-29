// Conversations stay on this device (localStorage), at most 40, newest first.
// Every read and write is guarded: a private window or blocked storage must
// never break the page. A write answers what happened ('ok', 'trimmed' when
// the oldest chats had to go to make room, 'failed' when nothing was kept),
// and the page says the last two out loud instead of forgetting quietly.

const KEY = 'vmai-chats-v1';
const MAX = 40;

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((c) => c && typeof c.id === 'string' && Array.isArray(c.messages)) : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    return 'ok';
  } catch {
    // quota or blocked: drop the oldest half once
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, Math.floor(MAX / 2))));
      return list.length > Math.floor(MAX / 2) ? 'trimmed' : 'ok';
    } catch {
      return 'failed';
    }
  }
}

export const listChats = () => read().sort((a, b) => b.updated - a.updated);

// Pictures are not kept: a base64 photo would fill the quota in a few chats. An answer that was still being written is
// kept as far as it got, as one that was stopped.
const asKept = ({ image, ...m }) => ({
  ...m, hadImage: m.hadImage || !!image, ...(m.status && !m.done ? { stopped: true, done: true, status: null } : {}),
});

export function saveChat(chat) {
  if (!chat.messages.length) return 'ok';
  const list = read().filter((c) => c.id !== chat.id);
  list.unshift({ ...chat, messages: chat.messages.map(asKept), updated: Date.now() });
  return write(list);
}

/** A chat taken out of the list by mistake, back in its place. */
export function restoreChat(chat) {
  return write([...read().filter((c) => c.id !== chat.id), chat].sort((a, b) => b.updated - a.updated));
}

export function deleteChat(id) {
  return write(read().filter((c) => c.id !== id));
}

export function clearChats() {
  try { localStorage.removeItem(KEY); } catch { /* blocked */ }
}

export const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function titleFor(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= 48) return t;
  // cut on a word (Intl.Segmenter knows Thai words), never mid-syllable
  try {
    const seg = new Intl.Segmenter('th', { granularity: 'word' });
    let out = '';
    for (const s of seg.segment(t)) {
      if ((out + s.segment).length > 46) break;
      out += s.segment;
    }
    return `${out.trim()}…`;
  } catch {
    return `${t.slice(0, 46)}…`;
  }
}

export function getPref(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
export function setPref(key, value) {
  try { localStorage.setItem(key, value); } catch { /* blocked */ }
}
