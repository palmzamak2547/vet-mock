import { useSyncExternalStore } from 'react';

// A screen of the app itself, in the theme on the page (public/landing, made by `npm run landing:pictures`).
// Two pictures with one hidden by the stylesheet cost an iPhone both: WebKit asks for a lazy picture that is
// display: none as well.
const root = () => document.documentElement;
const theme = () => (root().getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
const watch = (told) => {
  const eye = new MutationObserver(told);
  eye.observe(root(), { attributeFilter: ['data-theme'] });
  return () => eye.disconnect();
};

export default function AppScreen({ name, alt }) {
  const look = useSyncExternalStore(watch, theme);
  return <img src={`/landing/app-${name}-${look}.webp`} alt={alt} width={520} height={1040} loading="lazy" decoding="async" draggable="false" />;
}
