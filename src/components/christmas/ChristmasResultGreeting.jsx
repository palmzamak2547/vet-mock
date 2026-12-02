import { HollyBadgeSvg, ReindeerSvg } from './ChristmasCartoonArt.jsx';
import '../../themes/christmas/tokens.css';
import '../../themes/christmas/surfaces.css';

function seasonalGreetingText({ matchedCount, gradedTotal, writingOnly }) {
  if (writingOnly) {
    return 'Merry Christmas! เขียนครบอีกชุดแล้ว พักมือจิบเครื่องดื่มอุ่นๆ แล้วค่อยไปเทียบคำตอบในหน้าเฉลย';
  }
  const ratio = gradedTotal > 0 ? matchedCount / gradedTotal : 0;
  if (ratio >= 0.8) {
    return 'Merry Christmas! ทำได้แม่นยำมาก ของขวัญปลายปีที่ดีที่สุดคือความมั่นใจที่คุณสะสมไว้เอง';
  }
  if (ratio >= 0.6) {
    return 'Merry Christmas! จบไปอีกชุดแล้ว เก็บข้อที่พลาดเพิ่มอีกนิดก็พร้อมลุยต่อ พักหายใจสักครู่ได้เลย';
  }
  return 'Merry Christmas! ขอบคุณที่ตั้งใจซ้อมแม้ในช่วงเทศกาล ทุกข้อที่ลองทำวันนี้คือของขวัญให้ตัวเองในวันสอบ';
}

export default function ChristmasResultGreeting({ matchedCount = 0, gradedTotal = 0, writingOnly = false }) {
  const message = seasonalGreetingText({ matchedCount, gradedTotal, writingOnly });

  return (
    <aside className="vmx-xmas-result" aria-label="คำอวยพรเทศกาลคริสต์มาสหลังจบชุด">
      <span className="vmx-xmas-result-emblem" aria-hidden="true">
        <ReindeerSvg size={32} />
      </span>
      <div className="vmx-xmas-result-copy">
        <div className="vmx-xmas-result-head-row">
          <p className="vmx-xmas-result-head">Merry Christmas!</p>
          <HollyBadgeSvg size={22} />
        </div>
        <p className="vmx-xmas-result-text">{message}</p>
      </div>
    </aside>
  );
}
