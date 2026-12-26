// The way back, drawn in the header bar. A view draws <BackBar onBack label>; while the bar is on
// screen the button stands there, so it stays in reach however far the page is scrolled, and the row
// it took at the top of the page goes to the page. On the full-screen views, which have no bar, and in
// the classic design, BackBar draws the button in the page as before.
// No import here: BackBar comes with every view, and this must not bring anything with it.
let bars = 0;
const stack = [];
const heard = new Set();
const tell = () => { for (const hear of [...heard]) hear(); };

export const subscribeBack = (hear) => { heard.add(hear); return () => { heard.delete(hear); }; };
/** The view's way back that was drawn last ({ label, onBack, about, named }), or null. */
export const readBack = () => stack[stack.length - 1] || null;
export const barOnScreen = () => bars > 0;

/** HeaderBar says it takes the button, for as long as it is on screen. */
export function takeBack() { bars += 1; tell(); return () => { bars -= 1; tell(); }; }
/** BackBar hands its button over, for as long as it is on screen. */
export function offerBack(entry) {
  stack.push(entry); tell();
  return () => { stack.splice(stack.indexOf(entry), 1); tell(); };
}
