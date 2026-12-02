import { useEffect, useState } from 'react';
import NavIcon from '../NavIcon.jsx';
import {
  ChristmasSceneSvg,
  ReindeerSvg,
  SantaSleighSvg,
  SnowmanSvg,
} from './ChristmasCartoonArt.jsx';
import { XMAS_BANNER_HIDE_KEY } from '../../lib/seasonal-theme.js';
import { christmasCountdown } from '../../lib/christmas-countdown.js';
import '../../themes/christmas/tokens.css';
import '../../themes/christmas/surfaces.css';

const two = (n) => String(n).padStart(2, '0');

function readHidden() {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(XMAS_BANNER_HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

export default function ChristmasHeroBanner({ lang = 'th', variant = 'home', onSwitchDefault = null }) {
  const isEn = lang === 'en';
  const [hidden, setHidden] = useState(readHidden);
  const [now, setNow] = useState(() => Date.now());
  const [santaRun, setSantaRun] = useState(0);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    let id = 0;
    const stop = () => {
      if (id) {
        window.clearInterval(id);
        id = 0;
      }
    };
    const start = () => {
      stop();
      setNow(Date.now());
      id = window.setInterval(() => setNow(Date.now()), 1000);
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const toggleHidden = (next) => {
    setHidden(next);
    try {
      if (next) window.sessionStorage.setItem(XMAS_BANNER_HIDE_KEY, '1');
      else window.sessionStorage.removeItem(XMAS_BANNER_HIDE_KEY);
    } catch {
      // sessionStorage optional
    }
  };

  const cd = christmasCountdown(now);
  const units = isEn ? ['d', 'h', 'm', 's'] : ['วัน', 'ชม.', 'นาที', 'วินาที'];
  const values = [cd.days, cd.hours, cd.minutes, cd.seconds];

  const copy = isEn
    ? {
        badge: 'Christmas Edition',
        title: 'Merry Christmas and warm wishes for your year-end revision',
        sub: 'Steady daily sets, a warm cup nearby, and calm preparation all December.',
        cdUpcoming: 'Countdown to Christmas',
        cdToday: 'Merry Christmas, December 25',
        cdAfter: 'Warmest holiday wishes for the year ahead',
        hideLabel: 'Hide Christmas banner',
        showBtn: 'Show banner',
        collapsedText: 'Merry Christmas, festive theme active',
        switchDefault: 'Standard theme',
        replaySanta: 'Replay Santa',
        reindeerTag: 'Reindeer',
        snowmanTag: 'Snowman',
      }
    : {
        badge: 'เทศกาลคริสต์มาส',
        title: 'สุขสันต์วันคริสต์มาส ขอให้การซ้อมสอบปลายปีนี้ราบรื่น',
        sub: 'ฝึกวันละนิด พักดื่มเครื่องดื่มอุ่นๆ แล้วกลับมาลุยต่อไปด้วยกัน',
        cdUpcoming: 'นับถอยหลังสู่วันคริสต์มาส',
        cdToday: 'สุขสันต์วันคริสต์มาส 25 ธันวาคม',
        cdAfter: 'ส่งท้ายเทศกาลคริสต์มาส ขอให้มีความสุขตลอดปลายปี',
        hideLabel: 'ซ่อนแบนเนอร์คริสต์มาส',
        showBtn: 'แสดงแบนเนอร์',
        collapsedText: 'โหมดคริสต์มาสกำลังเปิดอยู่',
        switchDefault: 'ใช้ธีมปกติ',
        replaySanta: 'เรียกซานต้า',
        reindeerTag: 'เรนเดียร์',
        snowmanTag: 'สโนว์แมน',
      };

  if (hidden) {
    return (
      <aside className="vmx-xmas-collapsed" aria-label={copy.badge}>
        <span className="vmx-xmas-collapsed-copy">
          <NavIcon name="snowflake" size={16} />
          <span>{copy.collapsedText}</span>
        </span>
        <button
          type="button"
          className="vmx-btn vmx-btn-ghost vmx-btn-sm"
          style={{ minHeight: 44 }}
          onClick={() => toggleHidden(false)}
        >
          {copy.showBtn}
        </button>
      </aside>
    );
  }

  return (
    <section
      className={`vmx-xmas-hero${variant === 'landing' ? ' is-landing' : ''}`}
      aria-label={copy.badge}
    >
      <div className="vmx-xmas-hero-frame">
        <div className="vmx-xmas-santa-track" aria-hidden="true">
          <div key={santaRun} className="vmx-xmas-santa-flight">
            <SantaSleighSvg />
          </div>
        </div>

        <div className="vmx-xmas-hero-glass">
          <div className="vmx-xmas-hero-top">
            <span className="vmx-xmas-badge">
              <span className="vmx-xmas-ornament" aria-hidden="true">
                <NavIcon name="pine" size={15} />
              </span>
              <span>{copy.badge}</span>
            </span>
            <button
              type="button"
              className="vmx-xmas-hide-btn"
              onClick={() => toggleHidden(true)}
              aria-label={copy.hideLabel}
              title={copy.hideLabel}
            >
              <NavIcon name="close" size={16} />
            </button>
          </div>

          <h2 className="vmx-xmas-hero-title">{copy.title}</h2>
          <p className="vmx-xmas-hero-sub">{copy.sub}</p>

          <div
            className="vmx-xmas-countdown"
            role="group"
            aria-label={cd.state === 'upcoming' ? copy.cdUpcoming : cd.state === 'christmas-day' ? copy.cdToday : copy.cdAfter}
          >
            <span className="vmx-xmas-cd-label">
              <NavIcon name="snowflake" size={15} />
              <span>
                {cd.state === 'upcoming'
                  ? copy.cdUpcoming
                  : cd.state === 'christmas-day'
                    ? copy.cdToday
                    : copy.cdAfter}
              </span>
            </span>
            {cd.state === 'upcoming' && (
              <div className="vmx-xmas-cd-cells" aria-hidden="true">
                {values.map((v, i) => (
                  <span key={units[i]} className="vmx-xmas-cd-cell">
                    <span className="vmx-xmas-cd-num">{i === 0 ? v : two(v)}</span>
                    <span className="vmx-xmas-cd-unit">{units[i]}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="vmx-xmas-hero-actions">
            <button
              type="button"
              className="vmx-btn vmx-btn-ghost vmx-btn-sm"
              style={{ minHeight: 44 }}
              onClick={() => setSantaRun((n) => n + 1)}
            >
              <NavIcon name="bell" size={15} />
              {copy.replaySanta}
            </button>
            {typeof onSwitchDefault === 'function' && (
              <button
                type="button"
                className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                style={{ minHeight: 44 }}
                onClick={onSwitchDefault}
              >
                {copy.switchDefault}
              </button>
            )}
          </div>
        </div>

        <div className="vmx-xmas-scene-wrap">
          <ChristmasSceneSvg className="vmx-xmas-scene-svg" />
          <div className="vmx-xmas-companions" aria-hidden="true">
            <span className="vmx-xmas-companion-pill">
              <SnowmanSvg size={28} />
              <span>{copy.snowmanTag}</span>
            </span>
            <span className="vmx-xmas-companion-pill">
              <ReindeerSvg size={28} />
              <span>{copy.reindeerTag}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
