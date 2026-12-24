import Mochi from './Mochi.jsx';
import NetNote from './NetNote.jsx';
import { useState } from 'react';
import { downloadJSON } from '../hooks/utils.js';
import { confirmDialog, alertDialog } from '../lib/dialog.js';
import { thaiError } from '../lib/errors.js';

export default function SyncStatusNotice({
  online,
  justChanged,
  signedIn,
  bar = true,
  sync,
  onRetry,
  onOfflineGame,
}) {
  const [resolving, setResolving] = useState(false);
  const localReadFailure = sync?.error?.code === 'LOCAL_READ_FAILED';
  const localFailure = localReadFailure || sync?.error?.code === 'LOCAL_WRITE_FAILED';
  const localMessage = sync?.error?.message || (localReadFailure
    ? 'อ่านข้อมูลในเครื่องไม่สำเร็จ ยังไม่ยืนยันว่าซิงก์แล้ว กรุณาลองอ่านอีกครั้ง'
    : 'บันทึกลงเครื่องไม่สำเร็จ การเปลี่ยนแปลงล่าสุดอาจไม่ถูกเก็บไว้');
  const readRetryLabel = 'ลองอ่านข้อมูลในเครื่องอีกครั้ง';
  const recovery = signedIn ? sync?.recovery : null;
  if (recovery) {
    const choose = async (choice) => {
      const resolve = sync.resolveRecovery;
      if (localReadFailure || resolving || !online || typeof resolve !== 'function') return;
      setResolving(true);
      try {
        const agreed = await confirmDialog({
          title: choice === 'local' ? 'ใช้ข้อมูลในเครื่องชุดนี้?' : 'ใช้ข้อมูลล่าสุดจากบัญชี?',
          body: recovery.kind === 'custom-id'
            ? 'ข้อมูลและการแก้ไขที่ยังค้างส่งทั้งหมดจะเก็บไว้เป็นสำเนา แล้วเปิดข้อมูลบัญชีแทน กรุณาดาวน์โหลดสำเนาที่รวมการแก้ไขล่าสุดก่อนเลือก จากนั้นนำข้อสอบที่ต้องการเข้าใหม่'
            : choice === 'local'
            ? 'การแก้ไขที่เครื่องนี้ยังไม่ได้ส่งจะนำไปรวมกับบัญชี ข้อมูลอื่นที่บัญชีได้รับจากเครื่องอื่นยังอยู่ การแก้ไขใหม่ที่เพิ่งทำยังอยู่ ควรดาวน์โหลดสำเนาก่อนเลือก'
            : 'หยุดนำข้อมูลค้างชุดนี้ไปเขียนทับบัญชี การแก้ไขใหม่ที่เพิ่งทำยังอยู่ และสำเนาชุดเดิมยังเก็บไว้ในเครื่อง ควรดาวน์โหลดสำเนาก่อนเลือก',
          confirmLabel: choice === 'local' ? 'ใช้ข้อมูลในเครื่อง' : 'ใช้ข้อมูลบัญชี',
        });
        if (!agreed) return;
        const result = await resolve(choice);
        if (result?.accepted === false) await alertDialog(thaiError(result.error, 'ยังเปลี่ยนข้อมูลไม่ได้ สำเนาเดิมยังอยู่ กรุณาลองอีกครั้ง'));
      } catch (error) {
        await alertDialog(thaiError(error, 'ยังเปลี่ยนข้อมูลไม่ได้ สำเนาเดิมยังอยู่ กรุณาลองอีกครั้ง'));
      } finally { setResolving(false); }
    };
    const exportCopies = () => {
      try {
        downloadJSON({ ...recovery.local, syncRecovery: { kind: recovery.kind, account: recovery.account,
          exportedAt: new Date().toISOString() } }, `vetmock-sync-recovery-${Date.now()}.json`);
      } catch (error) { alertDialog(thaiError(error, 'ดาวน์โหลดสำเนาไม่สำเร็จ กรุณาลองอีกครั้ง')); }
    };
    return <section className="vmx-config-panel" aria-label="ตรวจข้อมูลก่อนซิงก์">
      <p role="status">{localFailure ? localMessage : recovery.message || 'มีข้อมูลในเครื่องกับบัญชีต่างกัน กรุณาสำรองและเลือกข้อมูลที่ต้องการใช้'}</p>
      {recovery.kind === 'custom-id' && <p>สำรองข้อมูลและการแก้ไขค้างทั้งหมดก่อนใช้ข้อมูลบัญชี จากนั้นนำข้อสอบที่ต้องการเข้าใหม่ผ่านหน้าจัดการข้อสอบเพื่อเก็บเป็นคนละข้อ</p>}
      <div className="vmx-btn-row">
        <button type="button" className="vmx-btn vmx-btn-ghost" onClick={exportCopies}>ดาวน์โหลดสำเนาทั้งสองชุด</button>
        {recovery.kind !== 'custom-id' && <button type="button" className="vmx-btn vmx-btn-ghost"
          disabled={localReadFailure || !online || resolving || !recovery.account} onClick={() => choose('local')}>ใช้ข้อมูลในเครื่อง</button>}
        <button type="button" className="vmx-btn vmx-btn-ghost"
          disabled={localReadFailure || !online || resolving || !recovery.account} onClick={() => choose('account')}>ใช้ข้อมูลบัญชี</button>
        {(localReadFailure ? sync?.error?.retryable !== false : !recovery.account && online) &&
          <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onRetry}>{localReadFailure ? readRetryLabel : 'ลองอ่านข้อมูลบัญชีอีกครั้ง'}</button>}
      </div>
      {!online && <p>ออฟไลน์อยู่ สำรองข้อมูลได้ทันที และเลือกข้อมูลเมื่อเชื่อมต่ออีกครั้ง</p>}
    </section>;
  }
  // Local read/write failures apply to guests too and take priority over an
  // offline message that would otherwise claim the changes were saved.
  const hasSyncProblem = (signedIn && (sync?.phase === 'offline' || sync?.phase === 'error'))
    || localFailure;
  if (online && !justChanged && !hasSyncProblem) return null;

  if (!localFailure && online && hasSyncProblem) {
    return <NetNote is="trouble" bar={bar} message={sync?.error?.message || 'ยังซิงก์ข้อมูลกับบัญชีไม่ได้ ข้อมูลในเครื่องยังอยู่ครบ'}
      action={sync?.error?.retryable === false ? null : { label: 'ลองซิงก์อีกครั้ง', onClick: onRetry }} />;
  }
  if (!localFailure) {
    return (
      <NetNote
        is={online ? 'back' : 'offline'}
        bar={bar}
        action={online ? null : { label: 'เล่นเกม', name: 'เล่นเกมลูกไก่หนีเชื้อโรคระหว่างรอเน็ตกลับ', onClick: onOfflineGame }}
        message={online
          ? 'กลับมาออนไลน์แล้ว'
          : !signedIn
            ? 'ออฟไลน์ ใช้งานส่วนที่เปิดไว้แล้วได้ตามปกติ'
            : sync?.pending
              ? 'ออฟไลน์ บันทึกการเปลี่ยนแปลงไว้ในเครื่องแล้ว และจะซิงก์เมื่อเน็ตกลับ'
              : 'ออฟไลน์ ใช้งานต่อได้ ข้อมูลใหม่จะเก็บไว้ในเครื่อง'}
      />
    );
  }

  // What stays in the page, above everything: this device could not read or keep the student's work.
  // Losing a save is not good news, so it must not be painted in the green of "back online".
  const color = 'var(--clr-rose-text, #b3453f)';
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: '4px 12px',
        padding: '8px 14px',
        marginBottom: 8,
        borderRadius: 8,
        fontSize: 14,
        background: 'color-mix(in srgb, var(--clr-rose-text) 10%, var(--clr-surface))',
        color,
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', flex: '1 1 180px', minWidth: 0 }}>
        <Mochi state="encourage" size={28} slot="connection" className="vmx-status-mochi" />
        <span>{localMessage}
        {/* When the device is full, say WHICH keys are using the room. A
            screenshot of this line is what ends the guessing. */}
        {sync?.error?.detail && (
          <span style={{ display: 'block', fontSize: 14, opacity: 0.8, marginTop: 2 }}>
            {sync.error.detail}
          </span>
        )}
        </span>
      </span>
      {(online || localReadFailure) && sync?.error?.retryable !== false && (
        <button
          type="button"
          onClick={onRetry}
          className="vmx-btn vmx-btn-ghost vmx-btn-sm"
          style={{
            padding: '4px 10px',
            fontSize: 14,
            color,
            border: '1px solid currentColor',
            background: 'transparent',
          }}
        >
          {localReadFailure ? readRetryLabel : 'ลองซิงก์อีกครั้ง'}
        </button>
      )}
    </div>
  );
}
