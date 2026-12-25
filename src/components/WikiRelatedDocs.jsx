// Library pages that name this article's topic (library_doc_links).
import { useEffect, useState } from 'react';
import RelatedDocs from './RelatedDocs.jsx';
import { fetchRelatedDocs } from '../lib/library.js';
import { takeRelatedReturn } from '../lib/related-return.js';
import '../styles-wiki-related.css';

export default function WikiRelatedDocs({ target, onOpenDoc }) {
  const [rows, setRows] = useState(null);
  const [land, setLand] = useState(false);
  useEffect(() => {
    if (!onOpenDoc) return undefined;
    let alive = true;
    fetchRelatedDocs([target]).then((m) => {
      if (!alive) return;
      const list = m.get(target) || [];
      setRows(list);
      // Back from the reader: land on this list, not the top of the article.
      if (list.length && takeRelatedReturn([target])) setLand(true);
    });
    return () => { alive = false; };
  }, [target, !!onOpenDoc]); // eslint-disable-line react-hooks/exhaustive-deps
  return <RelatedDocs rows={rows} onOpenDoc={onOpenDoc} target={target} land={land} variant="wiki" />;
}
