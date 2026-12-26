// One line drawing for each station of the OSCE drill, in the pen of NavIcon.
const DRAWN = {
  stethoscope: 'M5 3H4a1 1 0 0 0-1 1v4a5 5 0 0 0 10 0V4a1 1 0 0 0-1-1h-1M8 13v2a6 6 0 0 0 12 0v-3M18 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  catheter: 'M17 3l4 4M19 5l-3 3M9.5 6.5l8 8M16 6.5l-9.5 9.5v1.5H8L17.5 8M11 11.5l2 2M6.5 17.5L3 21',
  airway: 'M9 3v5c0 5-3 6-5 9M15 3v5c0 5 3 6 5 9M9 3h6M12 9v5M12 14c0 3-2 4-3 7M12 14c0 3 2 4 3 7',
  suture: 'M4 20C4 10 10 4 20 4M17.5 3.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M8 14l5 5M11 10l5 5M20 6c2 6-1 8-3 9s-4 4-1 6',
  gauge: 'M3 14a9 9 0 0 1 18 0M12 14l4-5M10.5 14a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M5 19h14M7 14h.01M17 14h.01M12 8h.01',
  pulse: 'M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.6l-1-1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.6a5.5 5.5 0 0 0 0-7.8M6 12.5h3l1.5-3 2.5 5.5 1.5-2.5H18',
};

export default function DrillIcon({ name, size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={DRAWN[name]} />
    </svg>
  );
}
