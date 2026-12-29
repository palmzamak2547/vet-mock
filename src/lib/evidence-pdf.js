// Draw a verified page from the original member-library PDF when there is no
// published image for that page. The two most recently used books stay in RAM.
import { bookLink } from './evidence-excerpt.js';
import { loadPdfjs } from './load-pdfjs.js';

const books = new Map();
const MAX_BOOKS = 2;
let identity = 0;

async function openBook(book, signal) {
  const url = await bookLink(book, fetch);
  const res = await fetch(url, { cache: 'no-store', signal });
  if (!res.ok) throw new Error('library');
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength !== book.size) throw new Error('edition');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const prefix = Array.from(digest.subarray(0, 8), (v) => v.toString(16).padStart(2, '0')).join('');
  if (prefix !== book.sha16) throw new Error('edition');
  if (signal.aborted) throw new Error('aborted');
  const pdfjs = await loadPdfjs();
  return pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
}

function retire(entry) {
  entry.retired = true;
  if (!entry.signals.size) {
    entry.controller.abort();
    entry.document.then((doc) => doc.destroy()).catch(() => {});
  }
}

function acquire(book, signal) {
  let entry = books.get(book.sha16);
  if (entry) books.delete(book.sha16);
  else {
    entry = { signals: new Set(), retired: false, loaded: false, controller: new AbortController() };
    entry.document = openBook(book, entry.controller.signal).then((doc) => { entry.loaded = true; return doc; });
    entry.document.catch(() => {
      if (books.get(book.sha16) === entry) books.delete(book.sha16);
    });
  }
  entry.signals.add(signal);
  books.set(book.sha16, entry);
  if (books.size > MAX_BOOKS) {
    const [oldest, old] = books.entries().next().value;
    books.delete(oldest);
    retire(old);
  }
  return entry;
}

if (typeof window !== 'undefined') window.addEventListener('vmx-auth-changed', () => {
  identity++;
  for (const entry of books.values()) { entry.controller.abort(); retire(entry); }
  books.clear();
});

export async function renderEvidencePage(rec, signal, width = 1280) {
  if (signal.aborted) throw new Error('aborted');
  const account = identity;
  const entry = acquire(rec.native, signal);
  let canvas;
  let render;
  const abort = () => {
    render?.cancel();
    // A superseded question does not finish downloading a book nobody is reading.
    if (!entry.loaded && [...entry.signals].every((reader) => reader.aborted)) {
      if (books.get(rec.native.sha16) === entry) books.delete(rec.native.sha16);
      entry.controller.abort();
      entry.retired = true;
    }
  };
  signal.addEventListener('abort', abort, { once: true });
  try {
    const doc = await entry.document;
    if (signal.aborted || account !== identity) throw new Error('aborted');
    const page = await doc.getPage(rec.page);
    if (signal.aborted || account !== identity) throw new Error('aborted');
    const size = page.getViewport({ scale: 1 });
    if (Math.abs(size.width / size.height - rec.w / rec.h) > 0.01) throw new Error('edition');
    const viewport = page.getViewport({ scale: width / size.width });
    canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    render = page.render({ canvasContext: canvas.getContext('2d'), viewport });
    await render.promise;
    if (signal.aborted || account !== identity) throw new Error('aborted');
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
    if (!blob || signal.aborted || account !== identity) throw new Error('image');
    return blob;
  } finally {
    signal.removeEventListener('abort', abort);
    if (canvas) { canvas.width = 0; canvas.height = 0; }
    entry.signals.delete(signal);
    if (!entry.signals.size && entry.retired) retire(entry);
  }
}
