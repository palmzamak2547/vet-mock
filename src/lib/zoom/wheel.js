// What a mouse wheel, a trackpad and Safari's own trackpad pinch ask for, told in three words, for every surface that
// can be brought closer (lib/zoom/hand.js, the drawing board, the frame of a profile picture).
//
//   size(factor, event, notch)   closer or further at the pointer; `notch` for a whole step of a mouse wheel
//   move(dx, dy)                 two fingers on a trackpad moved the picture so many px
//   squeeze(type, scale, event)  Safari's pinch: 'start', 'change' and 'end', the scale since its start. Without it
//                                each change is a `size`
//   near()                       whether there is anything to move: if not, two fingers size as a wheel does
//
// The listeners are not passive: the page neither scrolls nor grows with the picture.
export function bindWheel(el, { near, size, move, squeeze }, env = globalThis) {
  let burst = { at: -1e9, pans: false };
  let scale = 1;
  function wheel(event) {
    event.preventDefault();
    const px = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? el.clientHeight : 1;
    const dx = event.deltaX * px, dy = event.deltaY * px, t = env.performance.now();
    // A mouse wheel with Ctrl sends about 100 a notch, a pinch 1 to 10.
    if (event.ctrlKey || event.metaKey) { size(Math.exp(-Math.sign(dy) * Math.min(30, Math.abs(dy)) * 0.011), event, false); return; }
    // A wheel turns in notches; two fingers on a trackpad send many small steps, sideways as well. What the first
    // step of a stroke was, the rest of it is.
    if (t - burst.at > 180) burst.pans = near() && event.deltaMode === 0 && (dx !== 0 || Math.abs(dy) < 50);
    burst.at = t;
    if (burst.pans) move(dx, dy);
    else if (dy) size(Math.exp(-dy * 0.0022), event, Math.abs(dy) >= 50);
  }
  function gesture(event) {
    event.preventDefault();
    const type = event.type.slice(7);
    if (squeeze) { squeeze(type, event.scale, event); return; }
    if (type === 'change') size(event.scale / scale, event, false);
    scale = type === 'change' ? event.scale : 1;
  }
  const all = [['wheel', wheel], ['gesturestart', gesture], ['gesturechange', gesture], ['gestureend', gesture]];
  for (const [type, fn] of all) el.addEventListener(type, fn, { passive: false });
  return () => { for (const [type, fn] of all) el.removeEventListener(type, fn, { passive: false }); };
}
