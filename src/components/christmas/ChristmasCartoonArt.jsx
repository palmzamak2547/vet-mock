// ============================================================
// ChristmasCartoonArt.jsx — Modular Cartoon Christmas SVGs
// ============================================================
// Pure vector illustrations driven entirely by --xmas-svg-* CSS
// custom properties (0 hardcoded hexes), adapting cleanly to light
// and dark themes at zero extra image payload.
// ============================================================

export function ChristmasSceneSvg({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 420 230"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ภาพการ์ตูนคริสต์มาสพร้อมต้นสน ซานต้า กวางเรนเดียร์ และตุ๊กตาหิมะ"
    >
      {/* Sky backdrop */}
      <rect x="2" y="2" width="416" height="226" rx="18" fill="var(--xmas-svg-sky)" stroke="var(--xmas-svg-gold)" strokeWidth="2" />
      <path d="M2 152 Q110 128 210 148 T418 142 L418 210 Q418 228 400 228 L20 228 Q2 228 2 210 Z" fill="var(--xmas-svg-sky-deep)" opacity="0.45" />

      {/* Twinkling stars */}
      <g fill="var(--xmas-svg-gold)">
        <path d="M46 34 L49 42 L57 45 L49 48 L46 56 L43 48 L35 45 L43 42 Z" />
        <path d="M358 30 L360.5 36.5 L367 39 L360.5 41.5 L358 48 L355.5 41.5 L349 39 L355.5 36.5 Z" />
        <circle cx="96" cy="28" r="2.5" />
        <circle cx="145" cy="42" r="2" />
        <circle cx="295" cy="26" r="2.5" />
        <circle cx="322" cy="52" r="2" />
      </g>

      {/* Soft snow hills */}
      <path d="M2 184 Q95 162 205 180 T418 176 L418 210 Q418 228 400 228 L20 228 Q2 228 2 210 Z" fill="var(--xmas-svg-snow)" stroke="var(--xmas-svg-stroke)" strokeWidth="1.6" />

      {/* Christmas Tree (Center-Left) */}
      <g stroke="var(--xmas-svg-stroke)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="196" y="164" width="24" height="22" rx="3" fill="var(--xmas-svg-reindeer)" />
        <path d="M208 88 L138 168 L278 168 Z" fill="var(--xmas-svg-tree-deep)" />
        <path d="M208 60 L150 134 L266 134 Z" fill="var(--xmas-svg-tree)" />
        <path d="M208 38 L166 96 L250 96 Z" fill="var(--xmas-svg-tree)" />
        {/* Star topper */}
        <path d="M208 20 L212.5 30.5 L224 31.8 L215.2 39.5 L217.6 50.8 L208 44.8 L198.4 50.8 L200.8 39.5 L192 31.8 L203.5 30.5 Z" fill="var(--xmas-svg-gold)" />
        {/* Ornaments */}
        <circle cx="186" cy="84" r="5" fill="var(--xmas-svg-santa-red)" />
        <circle cx="228" cy="86" r="5" fill="var(--xmas-svg-gold)" />
        <circle cx="174" cy="122" r="5.5" fill="var(--xmas-svg-gold)" />
        <circle cx="210" cy="118" r="5.5" fill="var(--xmas-svg-santa-red)" />
        <circle cx="242" cy="122" r="5" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="164" cy="154" r="6" fill="var(--xmas-svg-santa-red)" />
        <circle cx="204" cy="150" r="5.5" fill="var(--xmas-svg-gold)" />
        <circle cx="248" cy="154" r="6" fill="var(--xmas-svg-santa-red)" />
      </g>

      {/* Cute Snowman (Left) */}
      <g transform="translate(36 86)" stroke="var(--xmas-svg-stroke)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* Twig arms */}
        <path d="M16 52 L2 40 M56 52 L70 40" />
        {/* Body */}
        <circle cx="36" cy="74" r="24" fill="var(--xmas-svg-snow)" />
        <circle cx="36" cy="40" r="18" fill="var(--xmas-svg-snow)" />
        {/* Scarf */}
        <path d="M21 53 Q36 60 51 53 L53 60 Q36 66 19 60 Z" fill="var(--xmas-svg-tree)" />
        <path d="M40 57 L48 73 L40 75 L34 59 Z" fill="var(--xmas-svg-tree)" />
        {/* Santa Hat */}
        <path d="M20 28 Q34 4 50 24 L56 18 Q58 24 52 28 Z" fill="var(--xmas-svg-santa-red)" />
        <rect x="19" y="24" width="34" height="7" rx="3.5" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="57" cy="18" r="4.5" fill="var(--xmas-svg-santa-trim)" />
        {/* Face & buttons */}
        <circle cx="30" cy="37" r="2" fill="var(--xmas-svg-stroke)" />
        <circle cx="42" cy="37" r="2" fill="var(--xmas-svg-stroke)" />
        <path d="M36 40 L48 43 L36 46 Z" fill="var(--xmas-svg-carrot)" />
        <path d="M30 48 Q36 52 42 48" fill="none" />
        <circle cx="36" cy="70" r="2.2" fill="var(--xmas-svg-gold)" />
        <circle cx="36" cy="81" r="2.2" fill="var(--xmas-svg-gold)" />
      </g>

      {/* Cute Reindeer (Right) */}
      <g transform="translate(302 84)" stroke="var(--xmas-svg-stroke)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* Antlers */}
        <path d="M28 24 L20 6 M23 14 L15 14 M26 18 L31 12" fill="none" strokeWidth="2.6" />
        <path d="M52 24 L60 6 M57 14 L65 14 M54 18 L49 12" fill="none" strokeWidth="2.6" />
        {/* Ears */}
        <ellipse cx="18" cy="29" rx="7" ry="4" transform="rotate(-22 18 29)" fill="var(--xmas-svg-reindeer)" />
        <ellipse cx="62" cy="29" rx="7" ry="4" transform="rotate(22 62 29)" fill="var(--xmas-svg-reindeer)" />
        {/* Body */}
        <ellipse cx="40" cy="76" rx="20" ry="22" fill="var(--xmas-svg-reindeer)" />
        <ellipse cx="40" cy="79" rx="11" ry="15" fill="var(--xmas-svg-reindeer-light)" />
        {/* Scarf */}
        <path d="M24 55 Q40 62 56 55 L57 62 Q40 68 23 62 Z" fill="var(--xmas-svg-santa-red)" />
        {/* Head */}
        <ellipse cx="40" cy="39" rx="19" ry="17" fill="var(--xmas-svg-reindeer)" />
        <ellipse cx="40" cy="45" rx="13" ry="10" fill="var(--xmas-svg-reindeer-light)" />
        <circle cx="32" cy="34" r="2.2" fill="var(--xmas-svg-stroke)" />
        <circle cx="48" cy="34" r="2.2" fill="var(--xmas-svg-stroke)" />
        <circle cx="26" cy="42" r="3" fill="var(--xmas-svg-blush)" stroke="none" />
        <circle cx="54" cy="42" r="3" fill="var(--xmas-svg-blush)" stroke="none" />
        {/* Red nose */}
        <circle cx="40" cy="42" r="4.5" fill="var(--xmas-svg-santa-red)" />
        <path d="M35 50 Q40 53 45 50" fill="none" />
      </g>

      {/* Gift Boxes under tree */}
      <g stroke="var(--xmas-svg-stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="148" y="176" width="32" height="24" rx="4" fill="var(--xmas-svg-santa-red)" />
        <path d="M164 176 L164 200 M148 188 L180 188" stroke="var(--xmas-svg-gold)" strokeWidth="3" />
        <rect x="234" y="180" width="28" height="20" rx="4" fill="var(--xmas-svg-gold)" />
        <path d="M248 180 L248 200 M234 190 L262 190" stroke="var(--xmas-svg-santa-red)" strokeWidth="3" />
      </g>

      {/* Mini Vet Study Mascots (front center) */}
      <g transform="translate(184 156)" stroke="var(--xmas-svg-stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {/* Puppy mascot with Santa hat + stethoscope */}
        <ellipse cx="22" cy="34" rx="14" ry="12" fill="var(--xmas-svg-reindeer-light)" />
        <circle cx="22" cy="20" r="11" fill="var(--xmas-svg-reindeer-light)" />
        <ellipse cx="10" cy="21" rx="3.5" ry="6.5" fill="var(--xmas-svg-reindeer)" />
        <ellipse cx="34" cy="21" rx="3.5" ry="6.5" fill="var(--xmas-svg-reindeer)" />
        <path d="M13 12 Q22 0 32 10 L35 6 Q36 10 32 12 Z" fill="var(--xmas-svg-santa-red)" />
        <rect x="12" y="10" width="20" height="4.5" rx="2.2" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="36" cy="7" r="2.8" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="18" cy="20" r="1.4" fill="var(--xmas-svg-stroke)" />
        <circle cx="26" cy="20" r="1.4" fill="var(--xmas-svg-stroke)" />
        <circle cx="22" cy="24" r="1.8" fill="var(--xmas-svg-stroke)" />
        {/* Tiny golden stethoscope */}
        <path d="M15 30 Q22 38 29 30" fill="none" stroke="var(--xmas-svg-gold)" strokeWidth="2.2" />
        <circle cx="22" cy="36" r="2.6" fill="var(--xmas-svg-gold)" />
      </g>
    </svg>
  );
}

export function SantaSleighSvg({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 210 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Magic sparkle trail */}
      <g fill="var(--xmas-svg-gold)">
        <path d="M12 34 L14 39 L19 41 L14 43 L12 48 L10 43 L5 41 L10 39 Z" />
        <circle cx="25" cy="46" r="2.2" />
        <circle cx="33" cy="33" r="1.8" />
      </g>

      {/* Sleigh + Santa */}
      <g stroke="var(--xmas-svg-stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {/* Gift bag */}
        <circle cx="58" cy="28" r="11" fill="var(--xmas-svg-tree)" />
        {/* Santa */}
        <circle cx="78" cy="22" r="8.5" fill="var(--xmas-svg-santa-skin)" />
        <path d="M70 17 Q78 5 87 15 L91 12 Q91 16 87 18 Z" fill="var(--xmas-svg-santa-red)" />
        <rect x="69" y="15" width="18" height="4" rx="2" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="92" cy="12" r="2.6" fill="var(--xmas-svg-santa-trim)" />
        <path d="M71 23 Q78 33 85 23 Z" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="76" cy="20" r="1.1" fill="var(--xmas-svg-stroke)" />
        <circle cx="81" cy="20" r="1.1" fill="var(--xmas-svg-stroke)" />
        {/* Sleigh body & gold runner */}
        <path d="M44 30 Q46 47 64 47 L96 47 Q105 47 107 34 L86 34 Q82 40 72 40 L52 30 Z" fill="var(--xmas-svg-sleigh)" />
        <path d="M40 53 L106 53 Q115 53 117 45" fill="none" stroke="var(--xmas-svg-gold)" strokeWidth="2.8" />
        <path d="M58 47 L58 53 M90 47 L90 53" stroke="var(--xmas-svg-gold)" strokeWidth="2.2" />
      </g>

      {/* Harness line */}
      <path d="M107 39 Q126 42 146 36" stroke="var(--xmas-svg-gold)" strokeWidth="1.8" strokeLinecap="round" />

      {/* Prancing Reindeer */}
      <g transform="translate(138 14)" stroke="var(--xmas-svg-stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {/* Antlers */}
        <path d="M40 12 L43 2 M41 7 L47 6" fill="none" strokeWidth="2" />
        <path d="M35 12 L33 3" fill="none" strokeWidth="2" />
        {/* Legs */}
        <path d="M12 31 L6 42 M20 32 L18 44 M34 31 L42 40 M38 29 L48 36" fill="none" strokeWidth="2.4" />
        {/* Body + Head */}
        <ellipse cx="26" cy="26" rx="16" ry="9" fill="var(--xmas-svg-reindeer)" />
        <path d="M36 22 L42 14" strokeWidth="6" stroke="var(--xmas-svg-reindeer)" />
        <ellipse cx="45" cy="14" rx="9" ry="7" fill="var(--xmas-svg-reindeer)" />
        <circle cx="46" cy="12" r="1.2" fill="var(--xmas-svg-stroke)" />
        <circle cx="54" cy="14" r="2.8" fill="var(--xmas-svg-santa-red)" />
        {/* Collar */}
        <path d="M34 21 L42 25" stroke="var(--xmas-svg-gold)" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

export function ReindeerSvg({ size = 44, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g stroke="var(--xmas-svg-stroke)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 21 L16 6 M20 13 L13 13 M23 16 L27 10" fill="none" strokeWidth="2.4" />
        <path d="M48 21 L56 6 M52 13 L59 13 M49 16 L45 10" fill="none" strokeWidth="2.4" />
        <ellipse cx="15" cy="27" rx="6.5" ry="3.8" transform="rotate(-22 15 27)" fill="var(--xmas-svg-reindeer)" />
        <ellipse cx="57" cy="27" rx="6.5" ry="3.8" transform="rotate(22 57 27)" fill="var(--xmas-svg-reindeer)" />
        <ellipse cx="36" cy="56" rx="16" ry="12" fill="var(--xmas-svg-reindeer)" />
        <path d="M21 50 Q36 57 51 50 L52 56 Q36 62 20 56 Z" fill="var(--xmas-svg-tree)" />
        <ellipse cx="36" cy="36" rx="18" ry="16" fill="var(--xmas-svg-reindeer)" />
        <ellipse cx="36" cy="41" rx="12" ry="9" fill="var(--xmas-svg-reindeer-light)" />
        <circle cx="29" cy="31" r="2" fill="var(--xmas-svg-stroke)" />
        <circle cx="43" cy="31" r="2" fill="var(--xmas-svg-stroke)" />
        <circle cx="23" cy="38" r="2.8" fill="var(--xmas-svg-blush)" stroke="none" />
        <circle cx="49" cy="38" r="2.8" fill="var(--xmas-svg-blush)" stroke="none" />
        <circle cx="36" cy="38" r="4.2" fill="var(--xmas-svg-santa-red)" />
        <path d="M31 45 Q36 48 41 45" fill="none" />
      </g>
    </svg>
  );
}

export function SnowmanSvg({ size = 44, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g stroke="var(--xmas-svg-stroke)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 52 L6 42 M54 52 L66 42" fill="none" />
        <ellipse cx="36" cy="57" rx="19" ry="13" fill="var(--xmas-svg-snow)" />
        <circle cx="36" cy="35" r="15" fill="var(--xmas-svg-snow)" />
        <path d="M22 46 Q36 52 50 46 L52 52 Q36 57 20 52 Z" fill="var(--xmas-svg-tree)" />
        <path d="M39 50 L46 63 L39 65 L34 51 Z" fill="var(--xmas-svg-tree)" />
        <path d="M22 24 Q35 4 49 20 L55 15 Q56 20 51 24 Z" fill="var(--xmas-svg-santa-red)" />
        <rect x="21" y="21" width="30" height="6" rx="3" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="56" cy="15" r="4" fill="var(--xmas-svg-santa-trim)" />
        <circle cx="30" cy="32" r="1.9" fill="var(--xmas-svg-stroke)" />
        <circle cx="42" cy="32" r="1.9" fill="var(--xmas-svg-stroke)" />
        <path d="M36 35 L47 38 L36 40 Z" fill="var(--xmas-svg-carrot)" />
        <path d="M31 42 Q36 45 41 42" fill="none" />
        <circle cx="36" cy="59" r="2" fill="var(--xmas-svg-gold)" />
      </g>
    </svg>
  );
}

export function SnowflakeSvg({ variant = 0, size = 18 }) {
  if (variant % 2 === 1) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path
          d="M12 3 L13.8 9.2 L20 11 L13.8 12.8 L12 19 L10.2 12.8 L4 11 L10.2 9.2 Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M12 2v20M4.93 7l14.14 10M19.07 7 4.93 17" />
      <path d="m9.5 4.5 2.5 2.5 2.5-2.5M9.5 19.5l2.5-2.5 2.5 2.5" />
    </svg>
  );
}

export function HollyBadgeSvg({ size = 28, className = '' }) {
  return (
    <svg
      width={size}
      height={Math.round((size * 28) / 36)}
      viewBox="0 0 36 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g stroke="var(--xmas-svg-stroke)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 14 Q9 4 3 10 Q8 18 18 14 Z" fill="var(--xmas-svg-tree)" />
        <path d="M18 14 Q27 4 33 10 Q28 18 18 14 Z" fill="var(--xmas-svg-tree)" />
        <circle cx="18" cy="14" r="3.4" fill="var(--xmas-svg-santa-red)" />
        <circle cx="14.5" cy="18.5" r="3" fill="var(--xmas-svg-santa-red)" />
        <circle cx="21.5" cy="18.5" r="3" fill="var(--xmas-svg-santa-red)" />
        <circle cx="18" cy="7" r="1.8" fill="var(--xmas-svg-gold)" stroke="none" />
      </g>
    </svg>
  );
}
