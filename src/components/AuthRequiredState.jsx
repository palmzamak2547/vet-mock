import Mochi from './Mochi.jsx';

export default function AuthRequiredState({ page, onSignIn, onHome }) {
  return (
    <section
      className="vmx-empty vmx-access-state"
      aria-labelledby="vmx-auth-required-title"
      style={{ maxWidth: 480, margin: '48px auto', textAlign: 'center' }}
    >
      <div aria-hidden style={{ fontSize: 36, marginBottom: 12 }}><Mochi state="wave" size={64} slot="auth" fallback="🔒" /></div>
      <h1 id="vmx-auth-required-title" style={{ fontSize: 22, margin: '0 0 8px' }}>
        {/* Name the page, so a student who followed a link knows where they are. */}
        {page ? `${page} ใช้บัญชี VetMock` : 'หน้านี้ใช้บัญชี VetMock'}
      </h1>
      <p style={{ margin: '0 0 20px', color: 'var(--clr-ink-soft)', lineHeight: 1.6 }}>
        เข้าสู่ระบบเพื่อเปิดข้อมูลกลุ่ม อันดับ และบัญชีและข้อมูล
      </p>
      {/* The way back first, the sign-in last (docs/DESIGN_SYSTEM.md, Action rows). */}
      <div className="vmx-btn-row is-center">
        <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onHome}>
          กลับหน้าแรก
        </button>
        <button type="button" className="vmx-btn vmx-btn-primary" onClick={onSignIn}>
          เข้าสู่ระบบ
        </button>
      </div>
    </section>
  );
}

export function AuthUnavailableState({ onHome }) {
  return (
    <section
      className="vmx-empty vmx-access-state"
      aria-labelledby="vmx-auth-unavailable-title"
      style={{ maxWidth: 480, margin: '48px auto', textAlign: 'center' }}
    >
      <div aria-hidden style={{ fontSize: 36, marginBottom: 12 }}><Mochi state="encourage" size={64} slot="auth" fallback="🌿" /></div>
      <h1 id="vmx-auth-unavailable-title" style={{ fontSize: 22, margin: '0 0 8px' }}>
        เข้าสู่ระบบไม่พร้อมใช้งานชั่วคราว
      </h1>
      <p style={{ margin: '0 0 20px', color: 'var(--clr-ink-soft)', lineHeight: 1.6 }}>
        ยังฝึกข้อสอบ อ่านโน้ต และใช้เครื่องมือในโหมดผู้เยี่ยมชมได้ตามปกติ แล้วค่อยลองเข้าสู่ระบบอีกครั้งภายหลัง
      </p>
      <button type="button" className="vmx-btn vmx-btn-primary" onClick={onHome}>
        กลับหน้าแรก
      </button>
    </section>
  );
}
