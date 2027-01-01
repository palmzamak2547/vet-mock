import { SUBJECTS } from '../data/curriculum.js';
import { QUESTION_SOURCES } from '../data/sources.js';
import { Q_VISIBLE_COUNTS_BY_SUBJECT } from '../data/q-counts.js';
import { FEATURES, rememberViewIntent } from '../lib/feature-registry.js';
import { useShownLang } from '../lib/ui-lang.js';
import AppScreen from '../components/AppScreen.jsx';
import BackBar from '../components/BackBar.jsx';
import CourseMark from '../components/CourseMark.jsx';
import HomeTile from '../components/HomeTile.jsx';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import '../styles-about.css';

// Counted by the build (npm run stats), never typed here.
const COUNTS = Object.values(Q_VISIBLE_COUNTS_BY_SUBJECT);
const QUESTIONS = COUNTS.reduce((a, b) => a + b, 0);
const COURSES = COUNTS.filter((n) => n > 0).length;

// The app itself, in the pictures the front page shows (public/landing).
const SCREENS = [
  ['exam', 'ฝึกข้อสอบ', 'หน้าฝึกข้อสอบ คำถามหนึ่งข้อกับตัวเลือก'],
  ['results', 'ผลคะแนน', 'หน้าผลคะแนนหลังทำข้อสอบจบชุด'],
  ['progress', 'ความคืบหน้า', 'หน้าความคืบหน้า กราฟของแต่ละวันและวิชา'],
  ['wiki', 'VetWiki', 'หน้าบทความใน VetWiki'],
];

// Places a student may not have opened yet, each one tap away. Names and icons come from the registry.
const PLACES = ['sr-session', 'vetwiki', 'library', 'notes', 'videos', 'atlas', 'tissues', 'lab', 'dashboard', 'schedule', 'pomodoro', 'connect-apps']
  .map((id) => FEATURES.find((f) => f.id === id))
  .filter((f) => f?.invoke.kind === 'view');

const PROMISES = [['heart', 'ไม่มีค่าใช้จ่าย'], ['speaker-off', 'ไม่มีโฆษณา'], ['check', 'เก็บข้อมูลเท่าที่จำเป็น']];

const INSTAGRAM = 'https://www.instagram.com/vetmock.cu/';

// Who started VetMock and develops it: his name as he writes it in the language on screen, and his own page in that
// language. The others are ผู้ร่วมพัฒนา and no more, without a name, a role or a link (Palm, 1 Jan 2027).
const MAKER = {
  th: { name: 'อนุทิน ดาน้อย', page: 'https://anuthindanoi.com/th/' },
  en: { name: 'Anuthin Danoi', page: 'https://anuthindanoi.com/' },
};

export default function AboutView({ goHome, setView, onOpenTour }) {
  const lang = useShownLang();
  const open = (invoke) => { rememberViewIntent(invoke.intent); setView(invoke.view); };
  const thanks = SUBJECTS.filter((s) => QUESTION_SOURCES[s.id]?.contributors?.length > 0);
  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        <h1>เกี่ยวกับ <em>VetMock</em></h1>
        <p>คลังโจทย์ฝึกและเครื่องมือทบทวนสำหรับสัตวแพทย์ จุฬาฯ</p>
      </div>

      <div className="vmx-about">
      <dl className="vmx-about-counts">
        <div><dt>โจทย์ฝึก</dt><dd>{QUESTIONS.toLocaleString('en-US')}</dd></div>
        <div><dt>วิชาที่มีโจทย์</dt><dd>{COURSES}</dd></div>
        <div><dt>{'รุ่นที่ช่วยกันทำ (83\u00a0ถึง\u00a086)'}</dt><dd>4</dd></div>
      </dl>

      <ul className="vmx-about-screens" aria-label="หน้าจอในแอป" tabIndex={0}>
        {SCREENS.map(([name, label, alt]) => (
          <li key={name}>
            <figure>
              <AppScreen name={name} alt={alt} />
              <figcaption>{label}</figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <section className="vmx-about-part" aria-labelledby="about-places">
        <h2 id="about-places">ลองเปิดดู</h2>
        <div className="vmx-about-places">
          {PLACES.map((f) => <HomeTile key={f.id} feature={f} onOpen={open} />)}
        </div>
        {/* The guide is one tap away for someone who arrives after the first-visit banner is gone. */}
        {typeof onOpenTour === 'function' && (
          <button type="button" className="vmx-btn vmx-btn-primary" onClick={(e) => onOpenTour(e.currentTarget)} aria-label="เปิดคำแนะนำการใช้งาน">
            คำแนะนำการใช้งาน <Way />
          </button>
        )}
      </section>

      <section className="vmx-about-part" aria-labelledby="about-who">
        <h2 id="about-who">ผู้สร้าง</h2>
        <div className="vmx-dash-card">
          <p><a className="vmx-about-maker" href={MAKER[lang].page} target="_blank" rel="noopener" lang={lang}>{MAKER[lang].name}</a> (ปาล์ม) เป็นผู้ริเริ่มและพัฒนา VetMock มาจนถึงปัจจุบัน ร่วมกับผู้ร่วมพัฒนาคนอื่นๆ</p>
          <p>นิสิตสัตวแพทย์ จุฬาฯ รุ่น <strong>Vet 86</strong> ทำให้รุ่นน้อง รุ่นพี่ และเพื่อนร่วมห้อง</p>
          <ul className="vmx-about-promises">
            {PROMISES.map(([icon, text]) => <li key={text}><NavIcon name={icon} size={20} />{text}</li>)}
          </ul>
          <div className="vmx-btn-row">
            <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setView('contribute')}>ช่วยเติมเนื้อหา</button>
            <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setView('feedback')}>แจ้งปัญหา/เสนอแนะ</button>
          </div>
        </div>
        <div className="vmx-dash-card vmx-about-ig">
          <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="vmx-about-qr" title="สแกนหรือกดเพื่อเปิด @vetmock.cu">
            <img src="/ig-qr.png" alt="QR code ไปที่ instagram.com/vetmock.cu" width="96" height="96" loading="lazy" decoding="async" />
          </a>
          <p><strong translate="no">@vetmock.cu</strong><span>ข้อวันนี้และของใหม่ บน Instagram</span></p>
          <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="vmx-btn vmx-btn-ghost">
            เปิด Instagram <Way to="external" />
          </a>
        </div>
      </section>

      {/* Who gave the notes, course by course: the raw file names in sources.js are the maintainers' provenance, not
          student copy. */}
      <section className="vmx-about-part" aria-labelledby="about-thanks">
        <h2 id="about-thanks">ขอบคุณเจ้าของโน้ต</h2>
        <div className="vmx-dash-card">
          <p>โจทย์เรียบเรียงจากเนื้อหาที่เรียน และโน้ตที่ส่งต่อกันมาในรุ่น</p>
          <ul className="vmx-about-thanks">
            {thanks.map((s) => (
              <li key={s.id}>
                <CourseMark subjectId={s.id} size={44} />
                <span><strong>{s.name}</strong><span lang="th">{QUESTION_SOURCES[s.id].contributors.join(', ')}</span></span>
              </li>
            ))}
            <li>
              <span className="vmx-about-mark" aria-hidden="true"><NavIcon name="users" size={22} /></span>
              <span><strong>ทุกวิชา</strong><span>เพื่อนๆ Vet 86 ที่ลองใช้จริงและบอกว่าตรงไหนควรแก้</span></span>
            </li>
          </ul>
        </div>
      </section>

      <p className="vmx-about-small">
        เว็บนี้ทำโดยนิสิต ไม่มีความเกี่ยวข้องกับคณะสัตวแพทยศาสตร์ จุฬาฯ อย่างเป็นทางการ โจทย์เรียบเรียงเองจากเนื้อหาที่เรียน ไม่ใช่ข้อสอบจริงและไม่ทดแทนการอ่านเนื้อหาหลัก
        ตารางสอบอาจเปลี่ยน เช็กกับคณะหรือเพื่อนอีกครั้งก่อนสอบ
      </p>
      </div>
    </>
  );
}
