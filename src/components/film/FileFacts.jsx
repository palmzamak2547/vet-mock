// What a DICOM file says besides its picture, and a copy of it without the
// owner's and the animal's names. The list and the copy read one set of tags
// (lib/dicom/anonymizer.js), so what is warned of is what the copy leaves out.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dicomParser from 'dicom-parser';
import { TAG_DICT } from '../../lib/dicom/tag-dict.js';
import { ANON_TAGS, anonymizeDicom, downloadFile } from '../../lib/dicom/anonymizer.js';
import { useModalFocus } from '../../hooks/useModalFocus.js';
import { useSheetDrag } from '../../hooks/useSheetDrag.js';
import { thaiError } from '../../lib/errors.js';
import CloseButton from '../CloseButton.jsx';

const PERSONAL = new Set(ANON_TAGS.map(({ tag }) => tag));
const NUMBERS = { US: ['uint16', 2], SS: ['int16', 2], UL: ['uint32', 4], SL: ['int32', 4], FL: ['float', 4], FD: ['double', 8] };

/** The words or numbers an element holds, or null when they are bytes only. */
function valueOf(ds, id) {
  const element = ds.elements[id];
  const [read, wide] = NUMBERS[element.vr] || [];
  if (read) return Array.from({ length: Math.min(8, element.length / wide) }, (_, i) => ds[read](id, i)).join(', ');
  if (element.items || element.fragments || element.length > 4096) return null;
  try { return ds.string(id) ?? null; } catch { return null; }
}

/** Every element of the file as a row: tag, name, value, and whether it names someone. */
export async function factsOf(file) {
  const ds = dicomParser.parseDicom(new Uint8Array(await file.arrayBuffer()));
  // What names someone comes first, the file's own header (group 0002) last.
  const place = (id) => (PERSONAL.has(id) ? 0 : id.startsWith('x0002') ? 2 : 1);
  return Object.keys(ds.elements).sort((a, b) => place(a) - place(b) || (a < b ? -1 : 1)).map((id) => {
    const element = ds.elements[id];
    const name = TAG_DICT[id] || '';
    const value = valueOf(ds, id);
    const words = value === null ? '' : value.replace(/[\0\s]+/g, ' ').trim().slice(0, 400);
    const readable = value !== null && !/[^\P{C}\s]/u.test(words);
    return {
      id,
      tag: id.replace(/^x(....)(....)$/, '$1,$2').toUpperCase(),
      name,
      value: readable ? words : '',
      bytes: readable ? 0 : element.length,
      personal: PERSONAL.has(id) && Boolean(words),
    };
  });
}

export default function FileFacts({ file, onClose }) {
  const sheet = useModalFocus({ onClose });
  const grip = useSheetDrag(sheet, onClose);
  const list = useRef(null);
  const [facts, setFacts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [find, setFind] = useState('');
  const [only, setOnly] = useState(false);
  const [copy, setCopy] = useState({ state: 'idle' });

  useEffect(() => {
    let gone = false;
    factsOf(file).then((all) => { if (!gone) setFacts(all); }, () => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [file]);

  const personal = useMemo(() => (facts || []).filter((f) => f.personal).length, [facts]);
  const shown = useMemo(() => {
    const wanted = find.trim().toLowerCase();
    return (facts || []).filter((f) => (!only || f.personal) && (!wanted || `${f.name} ${f.tag} ${f.value}`.toLowerCase().includes(wanted)));
  }, [facts, find, only]);

  const saveCopy = async () => {
    setCopy({ state: 'working' });
    try {
      const { file: clean } = await anonymizeDicom(file);
      downloadFile(clean);
      setCopy({ state: 'done', name: clean.name });
    } catch (error) {
      setCopy({ state: 'failed', why: thaiError(error, 'ทำสำเนาไม่สำเร็จ ลองอีกครั้ง') });
    }
  };

  return createPortal(
    <div className="vmx-modal-overlay vmx-sheet-overlay vmx-facts-overlay" onClick={onClose}>
      <div ref={sheet} className="vmx-modal vmx-facts" role="dialog" aria-modal="true" aria-labelledby="vmx-facts-title" tabIndex={-1} data-vmx-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="vmx-facts-head" {...grip}>
          <h2 id="vmx-facts-title">ข้อมูลในไฟล์</h2>
          <CloseButton onClick={onClose} />
        </div>
        {facts && (
          <div className="vmx-facts-care" data-personal={personal > 0 || undefined}>
            {personal > 0 ? <p>{`มีข้อมูลระบุตัวเจ้าของหรือสัตว์ ${personal} ช่อง`}</p> : <p>ไม่พบข้อมูลระบุตัวในช่องที่ตรวจ</p>}
            {personal > 0 && (
              <button type="button" className="vmx-btn vmx-btn-primary" disabled={copy.state === 'working'} onClick={saveCopy}>
                {copy.state === 'working' ? <span>กำลังทำสำเนา…</span> : <span>บันทึกสำเนาที่ลบแล้ว</span>}
              </button>
            )}
            {copy.state === 'done' && <p role="status">{'บันทึกแล้วเป็น '}<span translate="no">{copy.name}</span></p>}
            {copy.state === 'failed' && <p role="alert">{copy.why}</p>}
            {personal > 0 && <small>ลบเฉพาะช่องข้อมูล ตัวหนังสือที่อยู่ในภาพยังอยู่</small>}
          </div>
        )}
        {facts && (
          <div className="vmx-facts-find">
            <input type="search" aria-label="ค้นหาในข้อมูลของไฟล์" placeholder="ค้นหาชื่อหรือค่า" value={find} onChange={(event) => { setFind(event.target.value); if (list.current) list.current.scrollTop = 0; }} />
            {personal > 0 && <button type="button" aria-pressed={only} onClick={() => setOnly((v) => !v)}>ข้อมูลระบุตัว</button>}
          </div>
        )}
        {failed && <p role="alert">อ่านข้อมูลในไฟล์นี้ไม่ได้</p>}
        {!facts && !failed && <p role="status">กำลังอ่านไฟล์…</p>}
        {facts && (
          <dl ref={list} className="vmx-facts-list" tabIndex={0} aria-label="ข้อมูลทั้งหมด">
            {shown.map((f) => (
              <div key={f.id} data-personal={f.personal || undefined}>
                <dt translate="no">{f.name ? <>{f.name.split(/(?=[A-Z][a-z])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>)}<small>{f.tag}</small></> : f.tag}</dt>
                <dd>{f.bytes ? <span>{`${f.bytes} ไบต์`}</span> : f.value ? <span translate="no">{f.value}</span> : <span>ว่าง</span>}</dd>
              </div>
            ))}
            {!shown.length && <p>ไม่พบ</p>}
          </dl>
        )}
      </div>
    </div>,
    document.body,
  );
}
