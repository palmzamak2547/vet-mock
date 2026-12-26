// The page a document will open at, drawn while its file is still on the way.
// The picture is one request from the edge (docs/PAGE-LAYERS.md); the file is
// megabytes. The small picture stands first, stretched, and the sharp one goes
// over it. A document without its pages waits as before: this draws nothing.
import { useState } from 'react';
import { pagePicture } from '../lib/page-layers.js';
import { usePageLayers } from './PagePicture.jsx';

export default function OpeningPage({ sha16, page, title, children }) {
  const ready = usePageLayers(Boolean(sha16));
  const [lost, setLost] = useState(false);
  const src = ready && !lost ? pagePicture(sha16, page) : null;
  if (!src) return children;
  return (
    <div className="vmx-doc-first">
      <div className="vmx-doc-first-page">
        <img src={pagePicture(sha16, page, 'small')} alt="" aria-hidden="true" onError={() => setLost(true)} />
        <img src={src} alt={`${title} หน้า ${page}`} onError={() => setLost(true)} />
      </div>
      {children}
    </div>
  );
}
