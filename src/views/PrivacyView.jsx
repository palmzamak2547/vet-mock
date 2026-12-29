import { useEffect } from 'react';
import BackBar from '../components/BackBar.jsx';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import { useEntryMap } from '../hooks/useEntryState.js';
import '../styles-privacy.css';

// Terms of use and privacy, one page with two anchors (#terms, #privacy) so
// the landing, the sign-in dialog and the footer can link to either part.
// The terms say in plain words what the question bank is and is not: practice
// questions written and compiled for revision, not exam papers (Palm,
// 2026-10-07). Every privacy statement below describes what the code does;
// change the code and this page together.
//
// The table says at a glance what the folds below it say in full: a row here
// needs its sentence there.
const KEPT = [
  { icon: 'progress', what: 'คำตอบ โน้ต ข้อสอบส่วนตัว', at: [1, 1, 0] },
  { icon: 'user', what: 'อีเมลและโปรไฟล์', at: [1, 1, 0] },
  { icon: 'pen', what: 'ลายมือบน PDF', at: [1, 1, 0] },
  { icon: 'files', what: 'ไฟล์ PDF และฟิล์มจากเครื่อง', at: [1, 0, 0] },
  { icon: 'pin', what: 'โน้ตวิดีโอ การ์ดส่วนตัว', at: [1, 0, 0] },
  { icon: 'users', what: 'อันดับ คะแนน ความเห็นในกลุ่ม', at: [0, 1, 1] },
  { icon: 'spark', what: 'สถานะออนไลน์ วิชาที่เปิดอยู่', at: [0, 0, 1] },
];
const PLACES = [['install', 'เครื่องนี้'], ['save', 'ในบัญชี'], ['users', 'เพื่อน']];

function Fold({ icon, title, opened, setOpened, children }) {
  return (
    <details className="vmx-priv-fold" open={Boolean(opened.get(title))} onToggle={(e) => { if (e.currentTarget.open !== Boolean(opened.get(title))) setOpened(title, e.currentTarget.open); }}>
      <summary><NavIcon name={icon} size={20} /><h3>{title}</h3><span className="vmx-turn" aria-hidden="true" /></summary>
      {children}
    </details>
  );
}

export default function PrivacyView({ goHome, setView, analyticsAllowed, onConsent }) {
  const [opened, setOpened] = useEntryMap('priv');
  const fold = { opened, setOpened };
  useEffect(() => {
    const id = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';
    if (id !== 'terms' && id !== 'privacy') return undefined;
    const frame = window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <main className="vmx-priv">
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero"><h1>ข้อตกลงการใช้งาน<em>และความเป็นส่วนตัว</em></h1><p>ปรับปรุง 28 ธันวาคม 2569</p></div>

      <h2 id="privacy">ความเป็นส่วนตัว</h2>
      <p>VetMock ไม่มีโฆษณา และไม่ขายข้อมูลของคุณ</p>
      <table className="vmx-priv-map">
        <caption className="vmx-sr-only">ข้อมูลแต่ละอย่างอยู่ที่ไหน และใครเห็น</caption>
        <thead>
          <tr><td />{PLACES.map(([icon, name]) => <th key={name} scope="col"><NavIcon name={icon} size={20} />{name}</th>)}</tr>
        </thead>
        <tbody>
          {KEPT.map(({ icon, what, at }) => (
            <tr key={what}>
              <th scope="row"><NavIcon name={icon} size={20} /><span>{what}</span></th>
              {at.map((yes, i) => (
                <td key={PLACES[i][1]} className={yes ? 'is-yes' : ''}>
                  <span className="vmx-sr-only">{yes ? 'ใช่' : 'ไม่'}</span>{yes ? <NavIcon name="check" size={16} /> : <i aria-hidden="true" />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="vmx-priv-note">ในบัญชี คือเมื่อเข้าสู่ระบบ สถานะออนไลน์หายไปเมื่อปิดแอป</p>

      <div className="vmx-priv-do">
        <section>
          <h3 id="vmx-priv-stats">สถิติการใช้งาน</h3>
          <div className="vmx-priv-choice" role="group" aria-labelledby="vmx-priv-stats">
            <button type="button" aria-pressed={!analyticsAllowed} onClick={() => onConsent('essential')}><NavIcon name="check" size={18} />ใช้เฉพาะที่จำเป็น</button>
            <button type="button" aria-pressed={Boolean(analyticsAllowed)} onClick={() => onConsent('custom', { analytics: true, personal: false })}><NavIcon name="check" size={18} />อนุญาต analytics</button>
          </div>
        </section>
        <section>
          <h3>ข้อมูลของคุณ</h3>
          <div className="vmx-priv-ways">
            <button type="button" onClick={() => setView('dashboard')}><NavIcon name="save" size={20} />จัดการข้อมูลสำรอง<Way /></button>
            <button type="button" onClick={() => setView('account-settings')}><NavIcon name="settings" size={20} />ตั้งค่าหรือลบบัญชี<Way /></button>
            <button type="button" onClick={() => setView('feedback')}><NavIcon name="note" size={20} />ติดต่อผู้ดูแล<Way /></button>
          </div>
        </section>
      </div>
      <div className="vmx-priv-folds">
        <Fold {...fold} icon="files" title="ข้อมูลอยู่ที่ไหน แบบละเอียด">
          <ul>
            <li><strong>ในบัญชี:</strong> อีเมลและโปรไฟล์ใช้เข้าสู่ระบบ เมื่อเข้าสู่ระบบ ความคืบหน้า บุ๊กมาร์ก โน้ตข้อสอบ ข้อสอบส่วนตัว รายการอ่าน การทบทวน และรายละเอียดคำตอบใหม่จะสำรองกับ Supabase ผลสอบและห้องแข่งใช้บัญชียืนยันผู้ส่ง</li>
            <li><strong>การเข้าสู่ระบบ:</strong> ระหว่างที่เข้าสู่ระบบ เบราว์เซอร์จำอีเมล ชื่อ และรูปของคุณไว้ในเครื่อง ออกจากระบบแล้วจะลบออก</li>
            <li><strong>ในเครื่อง:</strong> โน้ตวิดีโอ Pinboard Flashcard/Cloze ส่วนตัว ชุดปิดภาพ และการตั้งค่าเครื่องมือเก็บในเบราว์เซอร์ ข้อมูลกลุ่มนี้ไม่ย้ายตามบัญชี ผู้ใช้เครื่องหรือ browser profile เดียวกันอาจเปิดเห็นได้</li>
            <li><strong>PDF:</strong> ไฟล์ที่เปิดจากเครื่องไม่อัปโหลดทั้งไฟล์ อนุญาตให้สำรองลายมือ ชื่อไฟล์ และตำแหน่งที่อ่านตามบัญชี ลายมือเก่าที่ไม่ระบุเจ้าของต้องยืนยันการกู้คืนก่อนผูกบัญชี</li>
            <li><strong>ไฟล์ภาพทางการแพทย์:</strong> ไฟล์ที่เลือกใน Imaging Practical ประมวลผลในเบราว์เซอร์ หลีกเลี่ยงนำข้อมูลระบุตัวคนหรือเจ้าของสัตว์ใส่ในเนื้อหาที่แชร์</li>
          </ul>
        </Fold>
        <Fold {...fold} icon="install" title="แอป VetMock บน Android">
          <p>แอปใช้ข้อมูลชุดเดียวกับเว็บตามที่เขียนไว้ในหน้านี้ และเก็บเพิ่มไว้ในโทรศัพท์เท่านั้น ได้แก่ วันที่ฝึกต่อเนื่อง จำนวนข้อที่ฝึกวันนี้ วันสอบถัดไป เวลาเตือน และธีมที่เลือก เพื่อแสดงในวิดเจ็ตหน้าจอหลักและการเตือนวันละครั้ง การเตือนคำนวณและแสดงในเครื่อง ไม่ส่งข้อมูลออก แอปขอสิทธิ์แจ้งเตือนเมื่อคุณเลือกเปิดเท่านั้น และดาวน์โหลดไฟล์รุ่นใหม่ของตัวเองจาก vetmock.com โดยตรวจทุกไฟล์ก่อนใช้</p>
        </Fold>
        <Fold {...fold} icon="external" title="ข้อมูลที่ส่งเมื่อใช้แต่ละบริการ">
          <p>เว็บไซต์ให้บริการผ่าน Vercel และใช้ Supabase สำหรับบัญชีและฐานข้อมูล การตรวจสรุปหรือขอคำอธิบายส่งเฉพาะข้อความที่เลือกไปยังผู้ให้บริการประมวลผลที่ระบบตั้งค่า การอ่านออกเสียงใช้ iApp หรือผู้ให้บริการเสียง ส่วนวิดีโอภายนอกเช่น YouTube อยู่ภายใต้นโยบายของเว็บไซต์นั้น</p>
          <p>เมื่อส่งความคิดเห็นในกลุ่มหรือเปิดแสดงชื่อบนกระดานอันดับ สมาชิกที่มีสิทธิ์จะเห็นข้อมูลส่วนนั้น คุณปิดการแสดงชื่อบนกระดานได้ในตั้งค่าบัญชี</p>
          <p>ระหว่างที่เข้าสู่ระบบ แอปส่งสถานะ "เพื่อนร่วมรุ่นที่ออนไลน์" ให้เพื่อนที่เข้าสู่ระบบอยู่เห็นแบบเรียลไทม์ ได้แก่ วิชา หน้า และข้อที่กำลังทำ พร้อมชื่อและรูปตามการตั้งค่ากระดานอันดับ ผู้ที่ไม่ได้เข้าสู่ระบบมองไม่เห็น สถานะนี้หายไปเมื่อปิดแอปและไม่ถูกเก็บเป็นประวัติ</p>
        </Fold>
        <Fold {...fold} icon="progress" title="การวัดการใช้งานและรายงานปัญหา">
          <p>สถิติการใช้งานและความเร็วหน้าเว็บทำงานเมื่อคุณอนุญาต analytics เท่านั้น ส่วนรายงานข้อผิดพลาดทำงานกับทุกคน เพื่อให้แก้จุดที่พังได้ทันโดยไม่ต้องรอใครแจ้ง</p>
          <p data-diagnostic-fields>รายงานข้อผิดพลาดเก็บเพียงจำนวนครั้ง แยกตาม รุ่นเว็บ, ชื่อหน้า (ไม่ใช่ที่อยู่เว็บ), ชนิดของปัญหา, ประเภทของ error, ข้อความ error เฉพาะแบบที่เบราว์เซอร์สร้างเอง (เลขยาว ลิงก์ และข้อความในเครื่องหมายคำพูดถูกแทนด้วยเครื่องหมาย ข้อความแบบอื่นเก็บเป็นรหัสสั้นแทน ไม่เก็บตัวข้อความ) และชื่อไฟล์โค้ดของเว็บพร้อมเลขบรรทัด ไม่เก็บชื่อ อีเมล บัญชี คำตอบ หรือโน้ตของใคร รายการนับล้างเมื่อเกิน 14 วัน</p>
        </Fold>
        <Fold {...fold} icon="save" title="สำรอง ลบ และเก็บรักษา">
          <p>หน้า Dashboard ส่งออกข้อมูลหลัก เครื่องมือในเครื่อง และประวัติคำตอบแบบละเอียดแยกไฟล์ได้ ลายมือ PDF ส่งออกจากหน้าอ่าน PDF การสำรองในเครื่องควรทำก่อนล้างข้อมูลเว็บไซต์หรือเปลี่ยนอุปกรณ์ ข้อมูลที่ยังรอส่งจะไม่ปรากฏในอุปกรณ์อื่น</p>
          <p>ข้อมูลการเรียนในบัญชีเก็บจนคุณลบหรือสั่งลบบัญชี ห้องแข่งมีอายุ 24 ชั่วโมง และล้างห้องหมดอายุเมื่อมีการสร้างห้องใหม่ ผลการแข่งขันยังอยู่ในประวัติจนลบบัญชี การลบบัญชีลบข้อมูลที่ผูกกับบัญชีบนระบบ แต่ไฟล์ที่ดาวน์โหลดและข้อมูลในเบราว์เซอร์อุปกรณ์อื่นยังต้องลบจากอุปกรณ์นั้นเอง ระบบสำรองของผู้ให้บริการอาจยังเก็บข้อมูลตามรอบของผู้ให้บริการ</p>
          <p>หากระบบแจ้งว่าผลการลบไม่ชัดเจน อย่าอาศัยข้อความนั้นเป็นหลักฐานว่าลบครบแล้ว ติดต่อผู้ดูแลเพื่อตรวจสถานะได้</p>
        </Fold>
      </div>

      <h2 id="terms">ข้อตกลงการใช้งาน</h2>
      <p>โจทย์ฝึก ไม่ใช่ข้อสอบ ใช้ฟรี และไม่ได้เป็นตัวแทนของคณะหรือมหาวิทยาลัย</p>
      <div className="vmx-priv-folds">
        <Fold {...fold} icon="info" title="VetMock คืออะไร">
          <p>VetMock เป็นเครื่องมือฝึกเรียนอิสระ ทำโดยนิสิตสัตวแพทย์จุฬา ใช้ได้ฟรี ไม่ได้สังกัดคณะ มหาวิทยาลัย หรือหน่วยงานจัดสอบใด ๆ และไม่ได้เป็นตัวแทนของหน่วยงานเหล่านั้น</p>
        </Fold>
        <Fold {...fold} icon="exam" title="โจทย์ใน VetMock ไม่ใช่ข้อสอบ">
          <ul>
            <li>โจทย์ในคลังของ VetMock เป็นโจทย์ฝึก รวบรวมและเรียบเรียงเพื่อการทบทวน จากเนื้อหาที่เรียน สไลด์ประกอบการสอน ตำรา และเอกสารสรุปที่นิสิตทำและแบ่งปันกันเอง</li>
            <li>บางชุดเรียบเรียงจากบันทึกที่นิสิตรุ่นก่อนจดไว้ด้วยความจำของตัวเองหลังสอบ บันทึกเหล่านี้ไม่ใช่สำเนาข้อสอบ และที่มาของแต่ละข้อแสดงไว้ใต้เฉลย</li>
            <li>โจทย์เหล่านี้ไม่ใช่ข้อสอบฉบับทางการ และไม่ได้รับการรับรองจากคณะหรือหน่วยงานจัดสอบใด</li>
            <li>หัวข้อที่แอปเน้นหรือจัดลำดับให้เป็นการประมาณจากเนื้อหาการเรียน ไม่ใช่การบอกหรือรับรองว่าข้อใดจะออกสอบ</li>
            <li>ผลการฝึกในแอปไม่ใช่ผลสอบทางการ และไม่ได้รับรองผลการสอบจริง</li>
          </ul>
        </Fold>
        <Fold {...fold} icon="check" title="ความถูกต้องของเนื้อหา">
          <p>เนื้อหาตรวจกับแหล่งที่มาที่ระบุไว้ใต้เฉลย แต่ยังอาจมีข้อผิดพลาดได้ ใช้ประกอบการอ่านเอกสารของผู้สอนเสมอ ถ้าพบจุดที่ผิด แจ้งได้ที่หน้าแจ้งปัญหา เนื้อหาใช้เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำในการวินิจฉัยหรือรักษาสัตว์ป่วยจริง</p>
        </Fold>
        <Fold {...fold} icon="image" title="เอกสาร ภาพ และสื่อของผู้อื่น">
          <p>สไลด์ ชีต ภาพ และคลิปที่เปิดผ่านแอปเป็นของผู้สอนหรือผู้จัดทำแต่ละท่าน VetMock รวบรวมไว้เพื่อการเรียนของนิสิตและไม่ได้อ้างความเป็นเจ้าของ ภาพและโมเดลที่ใช้สัญญาอนุญาตแบบเปิดระบุที่มาและสัญญาไว้กับชิ้นงาน ถ้าคุณเป็นเจ้าของเนื้อหาและต้องการให้แก้ไขหรือนำออก ติดต่อผู้ดูแลได้ทางอีเมลด้านบน</p>
        </Fold>
        <Fold {...fold} icon="caution" title="สิ่งที่ขอไม่ให้ทำ">
          <ul>
            <li>ใช้ VetMock หรือเนื้อหาในแอปช่วยตอบระหว่างการสอบจริง</li>
            <li>ส่งข้อสอบ หรือเอกสารที่เจ้าของไม่ได้อนุญาตให้เผยแพร่ เข้ามาในระบบ</li>
            <li>นำเนื้อหาไปขายหรือเผยแพร่ซ้ำเพื่อการค้า</li>
            <li>รบกวน ทดลองเจาะ หรือใช้งานระบบเกินกว่าการเรียนตามปกติ</li>
          </ul>
        </Fold>
        <Fold {...fold} icon="user" title="บัญชีและการเปลี่ยนแปลง">
          <p>ใช้งานได้โดยไม่ต้องมีบัญชี ถ้าสร้างบัญชี คุณดูแลการเข้าถึงบัญชีของตัวเอง และลบบัญชีได้ที่ตั้งค่าบัญชี ข้อตกลงนี้อาจปรับปรุงได้ วันที่ปรับปรุงล่าสุดอยู่ด้านบนของหน้านี้</p>
        </Fold>
      </div>
      <p className="vmx-priv-note">ผู้ดูแล <a href="mailto:palmzamak2547@gmail.com">palmzamak2547@gmail.com</a></p>
    </main>
  );
}
