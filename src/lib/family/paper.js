/**
 * Paper is white, whatever the page is read in: it is printed in the light inks and comes back as it was.
 * A dark theme printed pale gold on white. Colours that travel by a transition would be caught half way: the
 * stylesheet's print rules stop them.
 */
export function lightOnPaper(win = window) {
  const root = win.document.documentElement;
  let read = null;
  win.addEventListener('beforeprint', () => {
    if (root.getAttribute('data-theme') !== 'dark') return;
    read = root.style.colorScheme;
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  });
  win.addEventListener('afterprint', () => {
    if (read === null) return;
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = read;
    read = null;
  });
}
