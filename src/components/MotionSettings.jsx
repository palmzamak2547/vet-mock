import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useMotionPreferences } from '../hooks/useMotionPreferences.js';
import { saveMotionPreferences, LOADER_CHOICES, CELEBRATION_CHOICES } from '../lib/motion-preferences.js';
import { canVibrate } from '../lib/haptics.js';
import { canPlayUiSound, getSoundPreferences, play, saveSoundPreferences, subscribeSoundPreferences } from '../lib/ui-sound.js';

const names = { pawsteps: 'อุ้งเท้าเดิน', orbital: 'วงโคจร', pages: 'พลิกหน้า', heartbeat: 'ชีพจร', dots: 'จุดสามจุด', helix: 'เกลียวดีเอ็นเอ', skeleton: 'โครงเนื้อหา', progress: 'แถบความคืบหน้า', confetti: 'กระดาษโปรย', pawburst: 'อุ้งเท้า', fireflies: 'หิ่งห้อย', hearts: 'หัวใจ', streak: 'ดาว', chapter: 'จบบท' };
export default function MotionSettings() {
  const { preferences, systemReduced } = useMotionPreferences();
  const [notice, setNotice] = useState('');
  const saved = useCallback((ok) => setNotice(ok ? 'บันทึกการตั้งค่าบนเครื่องนี้แล้ว' : 'ใช้ค่าใหม่ในครั้งนี้แล้ว แต่เบราว์เซอร์เก็บไว้ถาวรไม่ได้'), []);
  const save = (patch) => saved(saveMotionPreferences(patch));
  const sound = useSyncExternalStore(subscribeSoundPreferences, getSoundPreferences, getSoundPreferences);
  const soundSupported = canPlayUiSound();
  const soundHelp = useId();
  const volume = useRef(null);
  const showVolume = soundSupported && sound.on;
  useEffect(() => {
    const input = volume.current;
    if (!input) return undefined;
    // React's range onChange fires while dragging. The native event commits once.
    const change = () => {
      saved(saveSoundPreferences({ volume: input.valueAsNumber / 100 }));
      play('correct', { preview: true });
    };
    input.addEventListener('change', change);
    return () => input.removeEventListener('change', change);
  }, [showVolume, saved]);
  useEffect(() => {
    if (volume.current) volume.current.value = String(sound.volume * 100);
  }, [showVolume, sound.volume]);
  return <details className="vmx-motion-settings">
    <summary>ตั้งค่า Mochi และการเคลื่อนไหว<span className="vmx-turn" aria-hidden="true" /></summary>
    <div className="vmx-motion-settings-body">
      <label>การเคลื่อนไหว
        <select value={preferences.mode} onChange={e => save({ mode: e.target.value })}>
          <option value="auto">ตามการตั้งค่าของอุปกรณ์</option>
          <option value="quiet">โหมดสงบ — ใช้ภาพนิ่ง</option>
          <option value="off">ปิดเอฟเฟกต์</option>
        </select>
      </label>
      <label>ภาพระหว่างรอโหลด
        <select value={preferences.loader} onChange={e => save({ loader: e.target.value })}>
          {LOADER_CHOICES.map(id => <option value={id} key={id}>{names[id]}</option>)}
        </select>
      </label>
      <label>เอฟเฟกต์เมื่อทำสำเร็จ
        <select value={preferences.celebration} onChange={e => save({ celebration: e.target.value })}>
          {CELEBRATION_CHOICES.map(id => <option value={id} key={id}>{id === 'contextual' ? 'ตามกิจกรรมที่ทำสำเร็จ' : names[id]}</option>)}
        </select>
      </label>
      <label className="vmx-motion-checkbox"><input type="checkbox" checked={preferences.companion} onChange={e => save({ companion: e.target.checked })} />แสดง Mochi ในหน้าต่าง ๆ ของ VetMock</label>
      {/* Only where a vibration can be felt (lib/haptics.js): an iPhone has
          no vibration for websites, and a desktop has nothing to vibrate. */}
      {canVibrate() && <label className="vmx-motion-checkbox"><input type="checkbox" checked={preferences.haptics} onChange={e => save({ haptics: e.target.checked })} />สั่นเบา ๆ เมื่อรู้ผลคำตอบในโหมดฝึก</label>}
      <div className="vmx-motion-sound">
        <label className="vmx-motion-checkbox">
          <input type="checkbox" role="switch" checked={soundSupported && sound.on} disabled={!soundSupported}
            aria-describedby={soundHelp} onChange={e => saved(saveSoundPreferences({ on: e.target.checked }))} />
          เสียงตอบสนอง
        </label>
        <p id={soundHelp}>{soundSupported
          ? 'เสียงสั้น ๆ ตอนเลือกคำตอบและตอนรู้ผล เงียบในโหมดสอบ'
          : 'เบราว์เซอร์นี้เล่นเสียงนี้ไม่ได้'}</p>
        {showVolume && <label className="vmx-motion-sound-volume">ความดัง
          <input ref={volume} type="range" min="0" max="100" step="5" defaultValue={sound.volume * 100} />
        </label>}
      </div>
      <p>เอฟเฟกต์ฉลองใช้เมื่อทำชุดฝึกสำเร็จ ส่วนโหมดสอบจะเก็บเฉลยไว้จนส่งคำตอบ แถบเปอร์เซ็นต์ใช้กับงานที่วัดความคืบหน้าได้เท่านั้น</p>
      {systemReduced && <p>อุปกรณ์เปิดการลดการเคลื่อนไหวอยู่ ทุกกิจกรรมจึงแสดงเป็นภาพนิ่ง</p>}
      <p className="vmx-motion-notice" role="status">{notice}</p>
    </div>
  </details>;
}
