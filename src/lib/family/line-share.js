// ============================================================
// line-share.js: a link into a LINE chat, from a phone or a computer
// ============================================================
// line.me/R/share opens the LINE app with the message filled in, on a phone.
// LINE for PC does not take it (developers.line.biz, "Use LINE features with
// the LINE URL scheme"), so a computer got a page that led nowhere. There the
// share button's own page is used: it signs in to LINE on the web and sends
// the link.
// ============================================================

const onPhone = () => typeof matchMedia !== 'function' || matchMedia('(pointer: coarse)').matches;

/**
 * @param {{ url: string, text: string, phone?: boolean }} o text: the words before the link
 */
export function lineShareHref({ url, text, phone = onPhone() }) {
  return phone
    ? `https://line.me/R/share?text=${encodeURIComponent(`${text}\n${url}`)}`
    : `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}
