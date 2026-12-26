import { useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Draws a dialog, a sheet or a floating note over the whole screen, wherever its component stands.
 *
 * `position: fixed` counts from the screen only while no box around it has a backdrop-filter, a
 * transform, a filter or a container. A card of the glass design has one, so a dialog written
 * inside it covered the card and not the page (Home, iPad, 25 Dec 2026). Here it hangs on <body>.
 * Events still reach the component that wrote it, as React sends them up its own tree.
 *
 * The box is chosen once: a dialog that moved would lose what was typed in it.
 */
export function OverPage({ children }) {
  const [home] = useState(() => (typeof document === 'undefined' ? null : document.body ?? null));
  return home ? createPortal(children, home) : children;
}
