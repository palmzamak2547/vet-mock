// ============================================================
// เชื่อมแอป: VetMock with the apps a student already uses
// ============================================================
// One page, grouped by what the student is doing (documents, calendar,
// review), one card per app with its own logo (public/brand, official
// marks), what it does in one line, and one main action. Only what works on
// this deployment and this device is shown: Drive and Notion appear when the
// server can connect them (or the account already holds a grant), the
// calendars are those the device in hand can use (components/CalendarFollow),
// and Anki gets a real deck (components/AnkiButton).
// ============================================================

import BackBar from '../components/BackBar.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../styles-connect.css';
import NavIcon from '../components/NavIcon.jsx';
import {
  fetchConnectable, fetchExternalConnections, startExternalConnection,
  disconnectExternalConnection, CONNECT_PROVIDER_LABELS,
} from '../lib/external-doc-client.js';
import { rememberViewIntent } from '../lib/feature-registry.js';
import { usualStudyTime } from '../lib/study-reminder.js';
import ReminderPicker from '../components/ReminderPicker.jsx';
import CalendarFollow from '../components/CalendarFollow.jsx';
import AnkiButton from '../components/AnkiButton.jsx';
import { APP_NAMES, externalUrl, inAppBrowser } from '../lib/inapp.js';
import { loadPins } from '../lib/pinboard.js';
import { stillWrong, historyKey } from '../lib/wrong-pool.js';
import { leaveFor } from '../lib/case-entry.js';

const DOC_APPS = [
  { id: 'google', name: 'Google Drive', logo: '/brand/google-drive.svg', does: 'เลือกเอกสารหรือชีตจาก Drive มาอ่านต่อในคลังเอกสาร แอปเปิดได้เฉพาะไฟล์ที่คุณเลือก' },
  { id: 'notion', name: 'Notion', logo: '/brand/notion.svg', does: 'อ่านหน้าโน้ตใน Notion ที่คุณให้สิทธิ์ ในคลังเอกสารของ VetMock' },
];

function Logo({ src, name }) {
  return (
    <span className="vmx-conn-logo">
      <img src={src} alt="" width="28" height="28" loading="lazy" decoding="async" />
      <span className="vmx-sr-only">{name}</span>
    </span>
  );
}

function Card({ logo, title, status, children }) {
  return (
    <article className="vmx-conn-card">
      <header className="vmx-conn-head">
        {logo}
        <h3>{title}</h3>
        {status && <span className={`vmx-conn-status is-${status.tone}`}>{status.text}</span>}
      </header>
      {children}
    </article>
  );
}

function DocsSection({ user, setView }) {
  const [connectable, setConnectable] = useState(null);
  const [connections, setConnections] = useState([]);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const ownerId = user?.id || null;
  const abortRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    fetchConnectable({ signal: controller.signal }).then((r) => { if (!controller.signal.aborted) setConnectable(r.connectable); });
    if (ownerId) {
      fetchExternalConnections({ ownerId, signal: controller.signal }).then((r) => {
        if (!controller.signal.aborted && r.ok) setConnections(r.connections);
      });
    }
    return () => controller.abort();
  }, [ownerId]);

  const connectedFor = (p) => connections.find((c) => c.provider === p) || null;
  const shown = DOC_APPS.filter((a) => connectable?.[a.id] || connectedFor(a.id));

  const connect = useCallback(async (provider) => {
    setBusy(provider); setMessage('');
    const r = await startExternalConnection(provider, { ownerId, signal: abortRef.current?.signal });
    if (r.ok) { leaveFor(r.url); return; }
    setBusy('');
    setMessage(r.error || 'เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง');
  }, [ownerId]);

  const disconnect = useCallback(async (provider) => {
    setBusy(provider); setMessage('');
    const r = await disconnectExternalConnection(provider, { ownerId, signal: abortRef.current?.signal });
    setBusy('');
    if (!r.ok) { setMessage(r.error || 'ยกเลิกไม่สำเร็จ ลองอีกครั้ง'); return; }
    setConnections((prev) => prev.filter((c) => c.provider !== provider));
    setMessage(`ยกเลิกการเชื่อมต่อ ${CONNECT_PROVIDER_LABELS[provider] || ''} แล้ว`);
  }, [ownerId]);

  const openFiles = () => { rememberViewIntent('external'); setView('library'); };

  if (connectable === null || shown.length === 0) return null;
  return (
    <section className="vmx-conn-section" aria-labelledby="conn-docs">
      <h2 id="conn-docs">เอกสาร</h2>
      <div className="vmx-conn-grid">
        {shown.map((app) => {
          const conn = connectedFor(app.id);
          return (
            <Card
              key={app.id}
              logo={<Logo src={app.logo} name={app.name} />}
              title={app.name}
              status={conn ? { tone: 'on', text: 'เชื่อมแล้ว' } : null}
            >
              <p className="vmx-conn-does">{conn?.accountLabel ? `บัญชี ${conn.accountLabel}` : app.does}</p>
              <div className="vmx-conn-actions">
                {!user ? (
                  <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => setView('auth')}>เข้าสู่ระบบเพื่อเชื่อม</button>
                ) : conn ? (
                  <>
                    <button type="button" className="vmx-btn vmx-btn-primary" onClick={openFiles}>เปิดไฟล์</button>
                    <button type="button" className="vmx-btn vmx-btn-ghost" disabled={!!busy} onClick={() => disconnect(app.id)}>
                      {busy === app.id ? 'กำลังยกเลิก…' : 'ยกเลิกการเชื่อมต่อ'}
                    </button>
                  </>
                ) : (
                  <button type="button" className="vmx-btn vmx-btn-primary" disabled={!!busy} onClick={() => connect(app.id)}>
                    {busy === app.id ? 'กำลังไปหน้าให้สิทธิ์…' : `เชื่อม ${app.name}`}
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {message && <p className="vmx-conn-note" role="status">{message}</p>}
    </section>
  );
}

function CalendarSection({ selectedYear, history }) {
  const usual = useMemo(() => usualStudyTime(history), [history]);
  return (
    <section className="vmx-conn-section" aria-labelledby="conn-cal">
      <h2 id="conn-cal">ปฏิทิน</h2>
      <div className="vmx-conn-grid">
        <Card logo={<span className="vmx-conn-logo is-glyph"><NavIcon name="calendar" size={24} /></span>} title="ตารางสอบในปฏิทินของคุณ">
          <p className="vmx-conn-does">ทุกวิชาพร้อมเวลาและห้อง เชื่อมไว้ทั้งตาราง ถ้าตารางเปลี่ยน ปฏิทินจะเปลี่ยนตาม</p>
          <CalendarFollow year={selectedYear} />
        </Card>
        <Card logo={<span className="vmx-conn-logo is-glyph"><NavIcon name="exam" size={24} /></span>} title="เตือนทำโจทย์ทุกวัน">
          <p className="vmx-conn-does">{usual ? `ปกติคุณเริ่มทำโจทย์ราว ${usual} น.` : 'เลือกเวลา แล้วเพิ่มนัดซ้ำทุกวัน'}</p>
          <ReminderPicker usual={usual} />
        </Card>
      </div>
    </section>
  );
}

function AnkiSection({ history }) {
  const pinned = useMemo(() => new Set(loadPins().filter((p) => p.type === 'question' && p.payload?.id != null)
    .map((p) => historyKey(p.payload.subject, p.payload.id))), []);
  const wrong = useMemo(() => new Set(stillWrong(history).keys), [history]);
  const sets = [
    { id: 'wrong', keys: wrong, label: 'ข้อที่ยังตอบผิด', file: 'vetmock-mistakes', empty: 'ข้อที่ตอบผิดจะมารวมที่นี่' },
    { id: 'pins', keys: pinned, label: 'ข้อที่ปักหมุด', file: 'vetmock-pinned', empty: 'ปักหมุดไว้ระหว่างฝึก' },
  ];
  return (
    <section className="vmx-conn-section" aria-labelledby="conn-review">
      <h2 id="conn-review">ทบทวน</h2>
      <Card logo={<Logo src="/brand/anki.svg" name="Anki" />} title="Anki">
        <p className="vmx-conn-does">ส่งข้อสอบเป็นการ์ด มีรูปประกอบ เฉลย และคำอธิบาย แยกเด็คตามวิชา ส่งซ้ำได้ การ์ดเดิมจะอัปเดตโดยไม่เสียรอบทบทวน</p>
        <ul className="vmx-conn-sets">
          {sets.map((s) => (
            <li key={s.id}>
              <span className="vmx-conn-set-label">{s.label}{s.keys.size > 0 && <b>{s.keys.size} ข้อ</b>}</span>
              {s.keys.size > 0
                ? <AnkiButton keys={s.keys} label="ส่งเข้า Anki" file={s.file} className="vmx-btn vmx-btn-sm" />
                : <span className="vmx-conn-set-empty">{s.empty}</span>}
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/** Inside LINE, Instagram and the rest, a calendar and a file have nowhere to go: the way out comes first. */
function LeaveApp() {
  const app = inAppBrowser(typeof navigator === 'undefined' ? '' : navigator.userAgent);
  if (!app) return null;
  const out = externalUrl(app, `${window.location.origin}/app/connect`);
  return (
    <div className="vmx-conn-leave">
      <p>{`หน้านี้เปิดอยู่ใน ${APP_NAMES[app]} ซึ่งส่งไฟล์และเปิดปฏิทินไม่ได้`}</p>
      {out
        ? <a className="vmx-btn vmx-btn-primary vmx-btn-sm" href={out}>เปิดในเบราว์เซอร์ของเครื่อง</a>
        : <p className="vmx-conn-note">กดเมนูของแอป แล้วเลือกเปิดใน Safari หรือ Chrome</p>}
    </div>
  );
}

export default function ConnectAppsView({ goHome, setView, user, history, selectedYear }) {
  useEffect(() => { document.title = 'เชื่อมแอป | VetMock'; }, []);
  return (
    <div className="vmx-conn">
      <BackBar onBack={() => (goHome ? goHome() : setView('home'))} label="หน้าแรก" mochi={false} />
      <h1>เชื่อมแอป</h1>
      <p className="vmx-conn-lead">ใช้ VetMock คู่กับแอปที่คุณใช้อยู่แล้ว</p>
      <LeaveApp />
      <AnkiSection history={history} />
      <CalendarSection selectedYear={Number(selectedYear) || null} history={history} />
      <DocsSection user={user} setView={setView} />
    </div>
  );
}
