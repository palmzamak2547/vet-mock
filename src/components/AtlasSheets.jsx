import { useEffect, useRef } from 'react';
import { Check, X } from './atlas-icons.jsx';
import { ATLAS_CATALOG } from '../data/atlas-catalog.js';

function Specimens({ specimen, onChoose }) {
  return (
    <div className="vmx-atlas-specimens">
      {ATLAS_CATALOG.map((item) => (
        <button
          type="button"
          key={item.id}
          className="vmx-atlas-specimen"
          aria-label={`เปิด ${item.title}`}
          aria-pressed={specimen.id === item.id}
          onClick={() => onChoose(item.id)}
        >
          <img src={item.poster} alt="" width="160" height="160" loading="lazy" />
          <strong>{item.title}</strong>
          <small>{item.kind === 'segmented' ? `${item.parts.length} ชิ้นที่เลือกได้` : 'ดูทั้งตัวอย่าง'}</small>
          {specimen.id === item.id && <Check size={18} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

function Sources({ specimen, comparison, part }) {
  return (
    <div className="vmx-atlas-source-body">
      {[specimen, comparison].filter(Boolean).map((item) => (
        <section key={item.id}>
          <h3>{item.title}</h3>
          <p>{item.scope}</p>
          <p>
            <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">{item.institution}</a>,{' '}
            <a href={item.sourceOverview} target="_blank" rel="noopener noreferrer">
              {item.authors}
            </a>
            ,{' '}
            <a href={item.licenseUrl} target="_blank" rel="noopener noreferrer">
              {item.license}
            </a>
            {item.licenseNoticeUrl && <>, <a href={item.licenseNoticeUrl} target="_blank" rel="noopener noreferrer">ประกาศลิขสิทธิ์ต้นฉบับ</a></>}
            {item.sourceManifest && <>, <a href={item.sourceManifest} target="_blank" rel="noopener noreferrer">ข้อมูลพิกัดและที่มาของชิ้นส่วน</a></>}
          </p>
          <p>
            {item.kind !== 'segmented'
              ? 'ตัวอย่างจากแหล่งต้นทาง ไม่ได้แทนความแปรผันทั้งหมดของสัตว์ชนิดนี้'
              : item.terminologyReview === 'nav-checked'
                ? 'ชื่อศัพท์เทียบ NAV แล้ว ส่วนรูปร่างหลังแปลงและคำไทยยังรอทบทวน'
                : 'ชื่อโครงสร้างตามต้นทาง ยังรอตรวจศัพท์ รูปร่าง และคำไทย'}
          </p>
        </section>
      ))}
      {part?.navPage && (
        <section>
          <h3>{part.en}</h3>
          <p>
            <a href="https://wava-amav.org/wava-documents.html" target="_blank" rel="noopener noreferrer">
              Nomina Anatomica Veterinaria
            </a>{' '}
            6th ed. (2017), Osteologia หน้า {part.navPage} (หน้า {part.pdfPage} ในไฟล์ PDF)
          </p>
        </section>
      )}
      <section>
        <h3>สิ่งที่ปรับจากต้นฉบับ</h3>
        <p>
          คงรูปร่างจากไฟล์ต้นทาง ปรับพิกัดเพื่อแสดงผล ลดรายละเอียดผิว และสร้างภาพตัวอย่างจากโมเดลจริง
          สีและระยะแยกชิ้นใช้ช่วยมอง ไม่ใช่สีเนื้อเยื่อหรือตำแหน่งจริง
          การตรวจชื่อและที่มาไม่ใช่การรับรองความถูกต้องทางคลินิก{' '}
          <a href="/atlas/ATTRIBUTION.md" target="_blank" rel="noopener noreferrer">
            เครดิตและรายละเอียดการดัดแปลง
          </a>
        </p>
      </section>
      <section>
        <h3>ตำราอ่านต่อ</h3>
        <p>ใช้ศึกษาและตรวจทานประกอบ ไม่ได้หมายความว่าตรวจโมเดลเทียบครบทุกหน้าแล้ว</p>
        <ul>
          {specimen.reading.map((book) => (
            <li key={book.title}>
              <a href={book.url} target="_blank" rel="noopener noreferrer">
                {book.title}
              </a>
              , {book.edition}, {book.locator}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The two sheets of the Atlas: which animal, and where the models come from. The browser's own dialog:
    Escape, the focus and what lies under it are its work. */
export default function AtlasSheets({ sheet, onClose, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el.showModal) { if (!el.open) el.showModal(); } else el.setAttribute('open', '');
  }, []);
  const title = sheet === 'sources' ? 'แหล่งที่มาและขอบเขต' : 'เลือกตัวอย่าง';
  return (
    <dialog ref={ref} className="vmx-atlas-sheet" aria-label={title} onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="ปิด"><X size={20} aria-hidden="true" /></button>
        </header>
        {sheet === 'sources' ? <Sources {...rest} /> : <Specimens {...rest} />}
      </div>
    </dialog>
  );
}
