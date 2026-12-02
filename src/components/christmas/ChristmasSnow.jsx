import { useEffect, useState } from 'react';
import { motionIsReduced, subscribeMotionPreferences } from '../../lib/motion-preferences.js';
import { SnowflakeSvg } from './ChristmasCartoonArt.jsx';
import '../../themes/christmas/tokens.css';
import '../../themes/christmas/surfaces.css';

const FLAKES = [
  { x: '4%', dur: '13s', delay: '-2s', drift: '18px', scale: 0.9, size: 16, gold: false, variant: 0 },
  { x: '9%', dur: '16s', delay: '-9s', drift: '-16px', scale: 0.75, size: 14, gold: true, variant: 1 },
  { x: '15%', dur: '14s', delay: '-5s', drift: '24px', scale: 1.0, size: 18, gold: false, variant: 0 },
  { x: '21%', dur: '18s', delay: '-11s', drift: '-20px', scale: 0.85, size: 14, gold: false, variant: 1 },
  { x: '27%', dur: '12.5s', delay: '-1s', drift: '16px', scale: 0.95, size: 16, gold: true, variant: 0 },
  { x: '33%', dur: '15.5s', delay: '-7s', drift: '-22px', scale: 0.8, size: 14, gold: false, variant: 1 },
  { x: '39%', dur: '17s', delay: '-13s', drift: '20px', scale: 1.05, size: 18, gold: false, variant: 0 },
  { x: '45%', dur: '13.5s', delay: '-4s', drift: '-14px', scale: 0.75, size: 14, gold: true, variant: 1 },
  { x: '51%', dur: '15s', delay: '-10s', drift: '22px', scale: 0.9, size: 16, gold: false, variant: 0 },
  { x: '57%', dur: '16.5s', delay: '-6s', drift: '-18px', scale: 0.85, size: 14, gold: false, variant: 1 },
  { x: '63%', dur: '12s', delay: '-3s', drift: '16px', scale: 1.0, size: 18, gold: true, variant: 0 },
  { x: '69%', dur: '17.5s', delay: '-12s', drift: '-24px', scale: 0.8, size: 14, gold: false, variant: 1 },
  { x: '75%', dur: '14.5s', delay: '-8s', drift: '20px', scale: 0.95, size: 16, gold: false, variant: 0 },
  { x: '81%', dur: '16s', delay: '-1s', drift: '-16px', scale: 0.85, size: 14, gold: true, variant: 1 },
  { x: '87%', dur: '13s', delay: '-9s', drift: '18px', scale: 1.0, size: 18, gold: false, variant: 0 },
  { x: '93%', dur: '15s', delay: '-5s', drift: '-20px', scale: 0.8, size: 14, gold: false, variant: 1 },
  { x: '12%', dur: '19s', delay: '-14s', drift: '14px', scale: 0.7, size: 14, gold: false, variant: 1 },
  { x: '48%', dur: '18.5s', delay: '-15s', drift: '-18px', scale: 0.75, size: 14, gold: true, variant: 1 },
  { x: '72%', dur: '14s', delay: '-6.5s', drift: '22px', scale: 0.9, size: 16, gold: false, variant: 0 },
  { x: '96%', dur: '17s', delay: '-3.5s', drift: '-14px', scale: 0.85, size: 14, gold: true, variant: 0 },
];

export default function ChristmasSnow({ routeKey = 'home' }) {
  const [reduced, setReduced] = useState(() => motionIsReduced());

  useEffect(() => {
    const sync = () => setReduced(motionIsReduced());
    const unsub = subscribeMotionPreferences(sync);
    const mq = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;
    mq?.addEventListener?.('change', sync);
    sync();
    return () => {
      unsub();
      mq?.removeEventListener?.('change', sync);
    };
  }, []);

  if (reduced) return null;

  return (
    <div key={routeKey} className="vmx-xmas-snow-layer" aria-hidden="true">
      {FLAKES.map((f, idx) => (
        <span
          key={idx}
          className={`vmx-xmas-flake${f.gold ? ' is-gold' : ''}`}
          style={{
            '--flake-x': f.x,
            '--flake-dur': f.dur,
            '--flake-delay': f.delay,
            '--flake-drift': f.drift,
            '--flake-scale': f.scale,
          }}
        >
          <SnowflakeSvg variant={f.variant} size={f.size} />
        </span>
      ))}
    </div>
  );
}
