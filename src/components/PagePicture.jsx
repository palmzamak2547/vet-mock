// The picture of one page of a library document, small, beside the words that
// name it: a hit in the shelf's search, a document under a topic, a card's
// cover. It takes room only when there is a picture to draw (docs/PAGE-LAYERS.md),
// so a page without one looks as it always did.
import { useEffect, useState } from 'react';
import { loadPageLayers, pagePicture } from '../lib/page-layers.js';
import '../styles-page-picture.css';

/** Whether the list of documents with pictures is here; asked for once, by the first list that can use it. */
export function usePageLayers(wanted = true) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!wanted) return undefined;
    let live = true;
    const ask = () => loadPageLayers().then((ok) => { if (live) setReady(ok); });
    ask();
    window.addEventListener('online', ask);
    window.addEventListener('vmx-auth-changed', ask);
    return () => { live = false; window.removeEventListener('online', ask); window.removeEventListener('vmx-auth-changed', ask); };
  }, [wanted]);
  return ready;
}

// One frame per address (the key below): what it knows of its picture never outlives that picture.
function Frame({ src, full, className }) {
  const [state, setState] = useState('wait');
  if (state === 'failed') return null;
  return (
    <span className={`vmx-page-pic is-${state}${className ? ` ${className}` : ''}`} aria-hidden="true">
      <img src={src} srcSet={full ? `${src} 320w, ${full} 1280w` : undefined} sizes={full ? '(max-width: 719px) 90vw, 340px' : undefined} alt="" loading="lazy" decoding="async" draggable="false" onLoad={() => setState('ready')} onError={() => setState('failed')} />
    </span>
  );
}

/**
 * `ready` from usePageLayers. The picture says nothing the words beside it do not, so it has no words of its own.
 * `sharp` where it stands wide enough to be read: a phone's screen then takes the reader's own picture.
 */
export default function PagePicture({ sha16, page = 1, ready, sharp = false, className = '' }) {
  const src = ready ? pagePicture(sha16, page, 'small') : null;
  return src ? <Frame key={src} src={src} full={sharp ? pagePicture(sha16, page) : null} className={className} /> : null;
}
