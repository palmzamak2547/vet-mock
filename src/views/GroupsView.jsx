import BackBar from '../components/BackBar.jsx';
import Mochi from '../components/Mochi.jsx';
import { useState, useEffect, useRef } from 'react';
import { thaiError } from '../lib/errors.js';
import { createGroup, joinGroupByCode, getMyGroups } from '../lib/api.js';
import { alertDialog } from '../lib/dialog.js';
import StatePanel from '../components/StatePanel.jsx';
import { EMPTY_ART } from '../data/art.js';
import Caution from '../components/Caution.jsx';

export default function GroupsView({ user, profile, goHome, setActiveGroup, setView }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [newName, setNewName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  // One create or join at a time. A double tap, or Enter and then a click,
  // used to send two requests before the first came back: two groups with the
  // same name and two invite codes, and only the second in the list. The ref
  // closes the gap between two taps in the same render, which state cannot;
  // the state is what disables the button.
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  // Whose groups `groups` holds, and who is signed in now. An email link for
  // another account, opened in this browser while the list is on screen,
  // switches the session straight from one account to the other without
  // passing through signed-out, so this view stays mounted. The list is drawn
  // only for the account it was loaded for, and an answer that arrives for
  // the previous account (a load, a create) is dropped.
  const [listOwner, setListOwner] = useState(user.id);
  const ownerRef = useRef(user.id);
  const groupLoadRef = useRef(null);
  const stillFor = (owner) => ownerRef.current === owner;

  const load = async () => {
    const owner = user.id;
    if (!stillFor(owner)) return;
    const createdDuringLoad = new Map();
    groupLoadRef.current = createdDuringLoad;
    const isCurrent = () => stillFor(owner) && groupLoadRef.current === createdDuringLoad;
    setLoading(true);
    setLoadError('');
    try {
      const rows = await getMyGroups(owner);
      if (!isCurrent()) return;
      // A reply begun before a create can still hold the earlier membership list.
      const listedIds = new Set(rows.map((row) => row.id));
      const created = [...createdDuringLoad.values()].filter((row) => !listedIds.has(row.id));
      setGroups([...rows, ...created]);
    } catch (e) { if (isCurrent()) setLoadError(thaiError(e, 'ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้ง')); }
    finally {
      if (isCurrent()) {
        groupLoadRef.current = null;
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    ownerRef.current = user.id;
    if (listOwner !== user.id) {
      setGroups([]); setError('');
      setShowCreate(false); setShowJoin(false); setNewName(''); setJoinCode('');
      setListOwner(user.id);
    }
    load();
  }, [user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const shownGroups = listOwner === user.id ? groups : [];
  const listLoading = loading || listOwner !== user.id;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    setError('');
    if (!newName.trim()) return;
    const owner = user.id;
    busyRef.current = true;
    setBusy(true);
    try {
      const g = await createGroup(newName.trim(), owner);
      if (!stillFor(owner)) return;
      const row = { ...g, role: 'admin' };
      groupLoadRef.current?.set(row.id, row);
      setGroups((prev) => prev.some((group) => group.id === row.id) ? prev : [...prev, row]);
      setNewName(''); setShowCreate(false);
      alertDialog(`สร้างกลุ่ม "${g.name}" สำเร็จ!\nรหัสกลุ่ม: ${g.code}\n\nส่งรหัสนี้ให้เพื่อนเพื่อเข้าร่วมกลุ่ม`);
    } catch (e) { if (stillFor(owner)) setError(thaiError(e, 'ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง')); }
    finally { busyRef.current = false; setBusy(false); }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    setError('');
    if (!joinCode.trim()) return;
    const owner = user.id;
    busyRef.current = true;
    setBusy(true);
    try {
      await joinGroupByCode(joinCode.trim(), owner);
      if (!stillFor(owner)) return;
      setJoinCode(''); setShowJoin(false);
      await load();
    } catch (e) { if (stillFor(owner)) setError(thaiError(e, 'ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง')); }
    finally { busyRef.current = false; setBusy(false); }
  };

  // The group page is told which account opened it, so it can refuse to draw
  // this group (name, invite code) if the session has moved on by then.
  // Leaving a group lives on the group's own page, at its foot and behind a
  // question, never beside the button that opens it.
  const openGroup = (g) => { setActiveGroup({ ...g, openedBy: user.id }); setView('group-detail'); };

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" mochi={false} />
      <div className="vmx-hero">
        <Mochi state="hearts" size={44} slot="page-intro" className="vmx-hero-mochi" />
        <h1>กลุ่ม <em>ติว</em></h1>
        <p>สร้างกลุ่มแล้วส่งรหัสให้เพื่อน หรือเข้าร่วมด้วยรหัสของเพื่อน แล้วแข่งคะแนนกัน</p>
      </div>

      <div className="vmx-btn-row is-stack" style={{ marginBottom: 24 }}>
        <button className="vmx-btn vmx-btn-primary" onClick={() => { setShowCreate(!showCreate); setShowJoin(false); }}>สร้างกลุ่ม</button>
        <button className="vmx-btn vmx-btn-ghost" onClick={() => { setShowJoin(!showJoin); setShowCreate(false); }}>เข้าร่วมด้วยรหัส</button>
      </div>

      {showCreate && (
        <div className="vmx-config-panel">
          <form onSubmit={handleCreate}>
            <div className="vmx-form-group">
              <label htmlFor="vmx-group-name">ชื่อกลุ่ม</label>
              <input id="vmx-group-name" value={newName} onChange={(e) => setNewName(e.target.value.slice(0, 60))} placeholder="เช่น Vet 86 Final Exam" maxLength={60} required autoFocus />
            </div>
            <div className="vmx-btn-row">
              <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setShowCreate(false)}>ยกเลิก</button>
              <button type="submit" className="vmx-btn vmx-btn-primary vmx-btn-sm" disabled={busy}>สร้าง</button>
            </div>
          </form>
        </div>
      )}

      {showJoin && (
        <div className="vmx-config-panel">
          <form onSubmit={handleJoin}>
            <div className="vmx-form-group">
              <label htmlFor="vmx-group-code">รหัสกลุ่ม (6 ตัวอักษร)</label>
              <input id="vmx-group-code" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="K7M2QX" maxLength={6} required autoFocus style={{ fontFamily: 'var(--vmx-mono)', fontSize: 18, letterSpacing: '0.2em', textAlign: 'center' }} />
            </div>
            <div className="vmx-btn-row">
              <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setShowJoin(false)}>ยกเลิก</button>
              <button type="submit" className="vmx-btn vmx-btn-primary vmx-btn-sm" disabled={busy}>เข้าร่วม</button>
            </div>
          </form>
        </div>
      )}

      {error && <div style={{ padding: 12, borderRadius: 10, background: 'var(--clr-rose-soft)', marginBottom: 16, fontSize: 14 }}><Caution>{error}</Caution></div>}

      <div className="vmx-section-label">{listLoading || loadError ? 'กลุ่มของฉัน' : `กลุ่มของฉัน (${shownGroups.length})`}</div>

      {listLoading ? (
        <StatePanel kind="loading" title="กำลังโหลดกลุ่มของคุณ…" />
      ) : loadError ? (
        <StatePanel kind="error" title="โหลดกลุ่มไม่สำเร็จ" body={loadError} actionLabel="ลองอีกครั้ง" onAction={load} />
      ) : shownGroups.length === 0 ? (
        <StatePanel art={EMPTY_ART.groups} title="ยังไม่มีกลุ่ม" body="สร้างกลุ่มใหม่ หรือเข้าร่วมด้วยรหัสกลุ่มเพื่อเริ่มติวกับเพื่อน" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {shownGroups.map((g) => (
            <div key={g.id} className="vmx-dash-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="vmx-pressable-card"
                  onClick={() => openGroup(g)}
                  style={{ flex: '1 1 220px', padding: 0 }}
                  aria-label={`เปิดกลุ่ม ${g.name} รหัส ${g.code}`}
                >
                  <h3 style={{ margin: 0 }}>{g.name}</h3>
                  <div style={{ fontFamily: 'var(--vmx-sans)', fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 4 }}>
                    รหัส: <strong style={{ color: 'var(--clr-gold-text)' }}>{g.code}</strong>, {g.role === 'admin' ? '👑 ผู้ดูแล' : 'สมาชิก'}
                  </div>
                </button>
                <button className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={() => openGroup(g)}>เปิด →</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="vmx-btn-row" style={{ marginTop: 30 }}>
        <button className="vmx-btn vmx-btn-ghost" onClick={goHome}>← หน้าแรก</button>
      </div>
    </>
  );
}
