// ProfilePicture — a student's picture: their own upload where they have one
// and the viewer is a signed-in member, else the ready-made picture they chose.
// usePictures asks once for a whole list (a group's members) and redraws when a
// picture changes anywhere in the app.
import { useEffect, useState } from 'react';
import { picturesFor, pictureNow, onPicturesChanged } from '../lib/profile-picture.js';
import Face from './Face.jsx';

export function usePictures(ids, enabled = true) {
  const key = enabled ? [...new Set(ids.filter(Boolean))].sort().join(',') : '';
  // What was asked for a moment ago is drawn at once, not after the ready-made pictures.
  const [pictures, setPictures] = useState(() => Object.fromEntries((key ? key.split(',') : []).map((id) => [id, pictureNow(id)]).filter(([, row]) => row)));
  const [round, setRound] = useState(0);
  useEffect(() => onPicturesChanged(() => setRound((n) => n + 1)), []);
  useEffect(() => {
    if (!key) { setPictures({}); return undefined; }
    let alive = true;
    picturesFor(key.split(',')).then((found) => { if (alive) setPictures(found); }, () => {});
    return () => { alive = false; };
  }, [key, round]);
  return pictures;
}

/**
 * A picture out of a list usePictures() holds, drawn by Face.jsx.
 * ownerView: the admin and the owner see a hidden picture too; everyone else sees only a shown one.
 * @param {{ picture?: { url: string | null, state: string } | null, emoji?: string | null,
 *           size?: number, className?: string, ownerView?: boolean, onBroken?: (src: string) => void }} props
 */
export default function ProfilePicture({ picture, emoji, size = 40, className = '', ownerView = false, onBroken }) {
  const url = picture?.url && (picture.state === 'shown' || ownerView) ? picture.url : '';
  return <Face photo={url} emoji={emoji} size={size} className={className} onBroken={onBroken} />;
}
