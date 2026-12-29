import { useModalFocus } from '../hooks/useModalFocus.js';
import InstructorPortrait from './InstructorPortrait.jsx';
import CloseButton from './CloseButton.jsx';
import NavIcon from './NavIcon.jsx';
import '../styles-instructor.css';
import { OverPage } from './OverPage.jsx';
import { useShownLang } from '../lib/ui-lang.js';
import { rankInEnglish } from '../lib/academic-rank.js';

const STATUS_LABELS = {
  faculty: 'บุคลากรในรายชื่อหน่วยงานปัจจุบัน',
  emeritus: 'ศาสตราจารย์กิตติคุณ',
  researcher: 'มีโปรไฟล์นักวิจัยของคณะ',
  external: 'วิทยากรหรือผู้เชี่ยวชาญภายนอก',
  historical: 'ผู้สอนที่มีข้อมูลย้อนหลัง',
};

const PROFILE_LABELS = {
  official: 'Chula Vet',
  department: 'รายชื่อภาควิชา',
  scholar: 'Google Scholar',
  scopus: 'Scopus',
  openalex: 'OpenAlex',
  orcid: 'ORCID',
  pubmed: 'PubMed',
  researchgate: 'ResearchGate',
  kasetsart: 'Kasetsart University',
  publicProfile: 'โปรไฟล์วิชาชีพ',
};

const AREA_SOURCE_LABELS = {
  official: 'สาขาวิจัยจากโปรไฟล์ทางการ',
  'public-profile': 'สาขาความเชี่ยวชาญจากโปรไฟล์วิชาชีพที่ตรวจสอบแล้ว',
  OpenAlex: 'สาขาวิจัยสรุปจาก OpenAlex',
  publications: 'สาขาวิจัยสรุปจากชื่อผลงานที่ตรวจสอบแล้ว',
};

function formatVerifiedDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok',
  }).format(date);
}

export default function InstructorModal({ instructor, onClose }) {
  const dialogRef = useModalFocus({ active: Boolean(instructor), onClose });
  const lang = useShownLang();

  if (!instructor) return null;

  const {
    nameEn, nameTh, position, department, institution, email, profiles = {},
    areas = [], areaSource, papers = [], status, verification = {},
  } = instructor;
  const verifiedDate = formatVerifiedDate(verification.verifiedAt);

  const name = nameTh || nameEn;

  return (
    <OverPage>
    <div className="vmx-modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="vmx-modal has-head vmx-person"
        onClick={(event) => event.stopPropagation()}
        tabIndex={-1}
        data-vmx-modal="true"
        role="dialog"
        aria-modal="true"
        aria-label={`ข้อมูลผู้สอน ${name}`}
      >
        <div className="vmx-modal-head">
          <InstructorPortrait instructor={instructor} size={52} />
          <div className="vmx-person-name" translate="no">
            <h2>{name}</h2>
            {nameTh && nameEn && <div>{nameEn}</div>}
          </div>
          <CloseButton onClick={onClose} label="ปิดข้อมูลผู้สอน" />
        </div>

        <div className="vmx-modal-body">
          <div className="vmx-person-post">
            <strong translate="no">{(lang === 'en' && rankInEnglish(position)) || position}</strong>
            <div>{department}</div>
            <div>{institution}</div>
          </div>
          <p className="vmx-person-check">
            <NavIcon name="check" size={18} />
            <span>{[
              STATUS_LABELS[status],
              verification.status === 'verified' ? 'ยืนยันชื่อและผลงานจากต้นทางแล้ว' : 'ตรวจจากแหล่งสาธารณะแล้ว',
              verifiedDate && `ตรวจล่าสุด ${verifiedDate}`,
            ].filter(Boolean).map((line) => <span key={line}>{line}</span>)}</span>
          </p>
          <div className="vmx-person-links">
            {email && <a href={`mailto:${email}`} translate="no">{email.toLowerCase()}</a>}
            {Object.entries(profiles).map(([key, url]) => url && (
              <a key={key} href={url} target="_blank" rel="noopener noreferrer">
                {key === 'orcid' && <img src="/brand/orcid.svg" alt="" width="20" height="20" decoding="async" />}
                {PROFILE_LABELS[key] || key}
                <NavIcon name="external" size={14} />
              </a>
            ))}
          </div>

          {areas.length > 0 && (
            <section>
              <h3>สาขาวิจัย</h3>
              {AREA_SOURCE_LABELS[areaSource] && <p>{AREA_SOURCE_LABELS[areaSource]}</p>}
              <ul className="vmx-person-areas" translate="no">
                {areas.map((area) => <li key={area}>{area}</li>)}
              </ul>
            </section>
          )}

          <section>
            <h3>{`ผลงานวิจัยคัดเลือก (${papers.length})`}</h3>
            <p>แสดงผลงานตัวอย่างที่ตรวจชื่อผู้เขียนและลิงก์ต้นทางแล้ว ไม่ใช่รายการผลงานทั้งหมด</p>
            {papers.map((paper) => (
              <article key={paper.doi || paper.url || paper.title}>
                <a href={paper.url} target="_blank" rel="noopener noreferrer" translate="no">{paper.title}</a>
                <div>
                  {[paper.year, paper.journal].filter(Boolean).join(', ')}
                  {paper.verifiedBy && `, ตรวจผ่าน ${paper.verifiedBy}`}
                </div>
                {paper.authors && <div translate="no">{paper.authors}</div>}
              </article>
            ))}
          </section>

          {verification.sources?.length > 0 && (
            <section>
              <h3>แหล่งตรวจสอบ</h3>
              <div className="vmx-person-links">
                {verification.sources.map((source) => (
                  <a key={`${source.label}-${source.url}`} href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.label}
                    <NavIcon name="external" size={14} />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
    </OverPage>
  );
}
