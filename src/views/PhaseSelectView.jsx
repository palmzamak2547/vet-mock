import Mochi from '../components/Mochi.jsx';
import NavIcon from '../components/NavIcon.jsx';
import { YEARS, SUBJECTS_BY_YEAR } from '../data/curriculum.js';
import { Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE } from '../data/q-counts.js';
import { detectCurrentPhase, PHASES } from '../lib/current-phase.js';
import { peekPhaseReturn, takePhaseReturn, takeFrontDoorReturn } from '../lib/phase-return.js';
import { takeWhy } from '../lib/decide.js';
import '../styles-phase.css';

// The pool keeps unmapped topics, so describe the known scope it excludes.
const PHASE_DETAILS = {
  '1-mid': { sub: 'วิชาเทอม 1 ไม่รวมเนื้อหาปลายภาค', icon: 'practice' },
  '1-final': { sub: 'วิชาเทอม 1 ไม่รวมเนื้อหากลางภาค', icon: 'exam' },
  '2-mid': { sub: 'วิชาเทอม 2 ไม่รวมเนื้อหาปลายภาค', icon: 'practice' },
  '2-final': { sub: 'วิชาเทอม 2 ไม่รวมเนื้อหากลางภาค', icon: 'exam' },
};

// Where to go after a pick: the topic screen sends a student here when the
// subject has nothing on the paper in scope, and gets them back afterwards
// (lib/phase-return.js). Everyone else still lands on Home.
export default function PhaseSelectView({ goHome, selectedYear, selectedPhase, setSelectedPhase, setView, phaseStatus = null }) {
  const yearMeta = YEARS.find((y) => y.id === selectedYear);
  const subjects = SUBJECTS_BY_YEAR[selectedYear] || [];
  // The recommendation is independent of the student's active filter.
  const currentPhase = phaseStatus ? phaseStatus.current : detectCurrentPhase(new Date(), selectedYear);
  const returnView = peekPhaseReturn();
  const leaveTo = (view) => { takePhaseReturn(); setView(view); };
  const choose = (phase, manual = true) => {
    takeWhy('home');
    setSelectedPhase(phase, { manual });
    setView(takePhaseReturn() || takeFrontDoorReturn() || 'home');
  };

  return (
    <>
      <div className="vmx-hero">
        <Mochi state="curious" size={56} animate slot="welcome" className="vmx-hero-mochi" />
        <h1>เลือก <em>ช่วงสอบ</em></h1>
        <p>{yearMeta?.label || `ปี ${selectedYear}`}</p>
      </div>

      {yearMeta?.scaffold ? (
        <p>ปี 6 เรียนตามรอบฝึกงาน</p>
      ) : (
        <>
          <div className="vmx-phase-actions">
            <button type="button" className="vmx-btn vmx-btn-ghost" aria-pressed={!selectedPhase} onClick={() => choose(null)}>
              ทุกช่วงสอบ
            </button>
            {currentPhase && (phaseStatus?.anchor?.manual || selectedPhase !== currentPhase) && (
              <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => choose(currentPhase, false)}>
                ตามตารางสอบ
              </button>
            )}
          </div>
          <div className="vmx-mode-grid vmx-phase-grid">
            {PHASES.map((phase) => {
              const { sub, icon } = PHASE_DETAILS[phase.id];
              const scoped = Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE[phase.id];
              const withPractice = subjects.filter((course) => course.semester === phase.semester && scoped?.[course.id] > 0).length;
              const isCurrent = phase.id === currentPhase;
              const isPicked = phase.id === selectedPhase;

              return (
                <button
                  key={phase.id}
                  type="button"
                  className="vmx-mode-card"
                  onClick={() => choose(phase.id)}
                  aria-pressed={isPicked}
                  data-recommended={isCurrent || undefined}
                >
                  <span className="icon"><NavIcon name={icon} size={20} /></span>
                  <span className="title">{phase.label}</span>
                  <span className="sub">{sub}</span>
                  <span className="vmx-phase-count">{withPractice > 0 ? `${withPractice} วิชามีชุดฝึก` : 'ยังไม่มีชุดฝึก'}</span>
                  {(isPicked || isCurrent) && (
                    <span className="badge" aria-hidden={isCurrent ? undefined : true}>
                      {isPicked && <NavIcon name="check" size={16} />}
                      {isCurrent && 'แนะนำ'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="vmx-btn-row">
        {returnView
          ? <button className="vmx-btn vmx-btn-ghost" onClick={() => leaveTo(returnView)}>← กลับหน้าหัวข้อ</button>
          : <button className="vmx-btn vmx-btn-ghost" onClick={() => leaveTo('year-select')}>← เปลี่ยนปี</button>}
        <button className="vmx-btn vmx-btn-ghost" onClick={() => { takePhaseReturn(); takeFrontDoorReturn(); goHome(); }}>หน้าแรก</button>
      </div>
    </>
  );
}
