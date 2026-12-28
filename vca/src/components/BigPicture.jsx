// The picture over the whole screen (@vetmock/lib/family/PictureSheet.jsx), fetched once a picture that can be opened has
// itself arrived, so a tap opens it at once, also when the signal has gone since.
import { useEffect, useState } from 'react';
import { lazyModule } from '../lib/lazy-module.js';
import '@vetmock/lib/family/launcher.js';

const load = lazyModule(() => import('@vetmock/lib/family/PictureSheet.jsx'), (module) => module.default);
export const readyBigPicture = () => { load().catch(() => {}); };

export function BigPicture(props) {
  const [Sheet, setSheet] = useState(null);
  const [lost, setLost] = useState(false);
  useEffect(() => {
    let live = true;
    load().then((found) => live && setSheet(() => found), () => live && setLost(true));
    return () => { live = false; };
  }, []);
  if (lost) return <p className="q-fig-lost" role="status">เปิดภาพเต็มจอไม่ได้ตอนนี้ <button type="button" className="btn btn-ghost btn-sm" onClick={props.onClose}>ปิด</button></p>;
  return Sheet && <Sheet {...props} />;
}
