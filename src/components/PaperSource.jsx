// The line under a picture from outside: who made it, where it was published or stands, and the licence it is shown under.
import { licenceUrl, sourceUrl } from '../lib/paper-source.js';

export default function PaperSource({ source, className }) {
  return (
    <p className={className}>
      <a href={sourceUrl(source)} target="_blank" rel="noopener noreferrer" translate="no">{source.file ? <>{source.by}, <i>{source.place}</i></> : <>{source.by} {source.year}, <i>{source.journal}</i>, {source.fig}</>}</a>
      {' '}
      <a href={licenceUrl(source.licence)} target="_blank" rel="noopener noreferrer" translate="no"><img src="/brand/creative-commons.svg" alt="" width="18" height="18" decoding="async" /> {source.licence}</a>
      {' '}
      <span>ตัดขอบและย่อภาพแล้ว</span>
    </p>
  );
}
