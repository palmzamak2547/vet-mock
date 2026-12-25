// A case of the faculty library as the light box and the shelf show it: the
// row of the database, told apart from what may be shown of it.

/**
 * The link to a case's source, or null. It comes from a database row, and
 * React does not neutralise a `javascript:` address: only an ordinary web
 * link becomes a link, anything else is shown as no link at all.
 */
export function safeSourceUrl(raw) {
  if (typeof raw !== 'string') return null;
  const v = raw.trim();
  if (!v || v === 'internal') return null;
  try {
    const u = new URL(v, 'https://vetmock.com');
    return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : null;
  } catch { return null; }
}

/** What FilmDesk.jsx shows beside a case's films. The licence and the credit are what CC-BY asks for. */
export function aboutCase(row) {
  return {
    id: row.id,
    species: row.species || '',
    who: [row.species, row.signalment, row.body_part].filter(Boolean).join(', '),
    history: row.history || '',
    goals: row.learning_objectives || [],
    licence: row.license || '',
    source: safeSourceUrl(row.source_url),
    credit: row.attribution || '',
  };
}
