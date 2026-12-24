// The calculator's own line icons, in its own download: the first file of the app has no room for nine more.
const PATHS = {
  back: <path d="m14 6-6 6 6 6" />,
  rer: <path d="M12 3c.6 3.2 4.6 5.2 4.6 9.6a4.6 4.6 0 0 1-9.2 0c0-1.6.7-2.8 1.7-3.8.2 1.3.8 2 1.5 2.3C10.200 8 10.600 5.200 12 3Z" />,
  fluid: <path d="M12 3.500c3 3.800 5.500 6.700 5.500 10a5.500 5.500 0 0 1-11 0c0-3.300 2.500-6.200 5.500-10ZM9.500 14a2.500 2.500 0 0 0 2.500 2.500" />,
  drug: <path d="m14 4 6 6M17 7l-2 2M9.500 8.500l6 6M12 6l6 6-7.500 7.500h-6v-6L12 6ZM4.500 19.500 3 21M8.500 12.500l2 2" />,
  cri: <path d="M8 3h8v7a4 4 0 0 1-8 0V3ZM8 6.500h8M12 14v2.500M12 19v2" />,
  transfusion: <path d="M12 3.500c3 3.800 5.500 6.700 5.500 10a5.500 5.500 0 0 1-11 0c0-3.300 2.500-6.200 5.500-10ZM12 11v5M9.500 13.500h5" />,
  dka: <path d="M7 3.500h7M8 3.500v3L6.500 9v10a1.500 1.500 0 0 0 1.500 1.500h5a1.500 1.500 0 0 0 1.500-1.500V9L13 6.500v-3M6.500 12h8M6.500 16h8M18 9v6M20 11l-2-2-2 2" />,
  bsa: <path d="M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16M9 9h6v6H9z" />,
  convert: <path d="M5 9h13l-3-3M19 15H6l3 3" />,
  drugdb: <path d="m10.500 20 9-9a4.200 4.200 0 0 0-6-6l-9 9a4.200 4.200 0 0 0 6 6ZM9 9.500l6 6" />,
};

export default function CalcIcon({ name, size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
      {PATHS[name]}
    </svg>
  );
}
