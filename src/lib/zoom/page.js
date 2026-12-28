// The browser's own zoom of the whole page (two fingers on a phone). Something that covers the screen is laid out for
// the page as it is without it, so on a page that was made larger only a corner of it is seen, with its close button
// off the glass. A viewport that allows no more than 1 for a moment brings the page back to its size; the student's
// right to size the page is given back at once after.
export function wholePage(env = globalThis) {
  if (!(env.visualViewport?.scale > 1.02)) return undefined;
  const meta = env.document.querySelector('meta[name="viewport"]');
  if (!meta) return undefined;
  const own = meta.content;
  meta.content = `${own.replace(/,?\s*maximum-scale=[^,]*/, '')}, maximum-scale=1`;
  const back = () => { env.clearTimeout(later); meta.content = own; };
  const later = env.setTimeout(back, 400);
  return back;
}
