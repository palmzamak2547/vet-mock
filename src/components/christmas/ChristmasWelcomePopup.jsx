import { useEffect } from 'react';
import NavIcon from '../NavIcon.jsx';
import { HollyBadgeSvg, SnowmanSvg } from './ChristmasCartoonArt.jsx';
import '../../themes/christmas/tokens.css';
import '../../themes/christmas/surfaces.css';

export default function ChristmasWelcomePopup({ lang = 'th', inlineOnCompact = false, onDismiss, onUseMainTheme }) {
  const isEn = lang === 'en';

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onDismiss?.();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const copy = isEn
    ? {
        regionLabel: 'Christmas welcome notice',
        title: 'Merry Christmas!',
        body: 'The festive red, gold, and pine theme is on for December. You can switch back to the standard VetMock palette anytime from the theme menu.',
        primary: 'Start studying',
        secondary: 'Use standard theme',
        closeLabel: 'Close Christmas greeting',
      }
    : {
        regionLabel: 'ข้อความต้อนรับเทศกาลคริสต์มาส',
        title: 'Merry Christmas!',
        body: 'เปิดธีมคริสต์มาสต้อนรับปลายปีให้แล้ว เปลี่ยนกลับเป็นธีมปกติได้ทุกเมื่อที่ปุ่มธีมด้านบน',
        primary: 'เริ่มซ้อมเลย',
        secondary: 'ใช้ธีมปกติ',
        closeLabel: 'ปิดข้อความต้อนรับ',
      };

  return (
    <aside
      className={`vmx-xmas-popup ${inlineOnCompact ? 'vmx-xmas-popup--inline-compact' : 'vmx-xmas-popup--landing'}`}
      role="region"
      aria-label={copy.regionLabel}
    >
      <div className="vmx-xmas-popup-head">
        <div className="vmx-xmas-popup-title-row">
          <span className="vmx-xmas-popup-emblem" aria-hidden="true">
            <SnowmanSvg size={30} />
          </span>
          <h2 className="vmx-xmas-popup-title">{copy.title}</h2>
          <HollyBadgeSvg size={24} />
        </div>
        <button
          type="button"
          className="vmx-xmas-hide-btn"
          onClick={onDismiss}
          aria-label={copy.closeLabel}
          title={copy.closeLabel}
        >
          <NavIcon name="close" size={16} />
        </button>
      </div>

      <p className="vmx-xmas-popup-body">{copy.body}</p>

      <div className="vmx-xmas-popup-actions">
        <button
          type="button"
          className="vmx-btn vmx-btn-primary vmx-btn-sm"
          onClick={onDismiss}
        >
          {copy.primary}
        </button>
        <button
          type="button"
          className="vmx-btn vmx-btn-ghost vmx-btn-sm"
          onClick={onUseMainTheme}
        >
          {copy.secondary}
        </button>
      </div>
    </aside>
  );
}
