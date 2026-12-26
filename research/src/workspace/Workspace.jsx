// The workspace at /app [M1-DESIGN.md 17]: top bar (name, "คำนวณในเครื่องนี้", ไทย/EN, account),
// rail (data, analysis, report, tools, project log), and the panes the 13 boards in
// work/research-studio/workspace/ show. Starts the engine and requests every workspace chunk on
// entry so an old tab never needs a chunk a later deploy removed. OWNER: ui-analysis role (M2; workspace in M1).
import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { registerArea, useT } from '../i18n/index.js';
import workspace from '../i18n/workspace.js';
import report from '../i18n/report.js';
import intake from '../i18n/intake.js';
import stats from '../i18n/stats.js';
import epi from '../i18n/epi.js';
import runtime from '../i18n/runtime.js';
import lab from '../i18n/lab.js';
import models from '../i18n/models.js';
import measure from '../i18n/measure.js';
import data from '../i18n/data.js';
import graphs from '../i18n/graphs.js';
import tools from '../i18n/tools.js';
import termsM2 from '../i18n/terms-m2.js';
import { useOwner } from '../lib/auth/session.js';
import { AUTH_CONFIGURED } from '../lib/auth/client.js';
import { claimGuestProjects, claimOnFirstSignIn } from '../lib/auth/claim-guest.js';
import { openResearchDb } from '../lib/store/db.js';
import { listProjects } from '../lib/store/projects.js';
import { readPrefs, writePrefs } from '../lib/store/prefs.js';
import { workspaceFilmPending } from '../entrance/film-gate.js';
import { createEngine } from '../lib/runtime/client.js';
import { WsContext, errorInfo } from './ws-context.js';
import { installScrollCue } from './lib/scroll-cue.js';
import '../styles/workspace.css';
import TopBar from './components/TopBar.jsx';
import Link from './components/Link.jsx';
import { Busy, ErrorBox, Notice } from './components/Bits.jsx';
import Icon from './components/Icon.jsx';
import { reloadLost } from '../../../src/lib/family/lost-file.js';
import Projects from './screens/Projects.jsx';
// The project screen (every analysis pane, the tools, the figures and the report) and the planning tools
// load on first use, so the project list the workspace opens on is a smaller first chunk (review round 1:
// the first workspace chunk had grown from 706 kB to 1.56 MB).
const Project = lazy(() => import('./screens/Project.jsx'));
const OpenEpiTool = lazy(() => import('./screens/tools/OpenEpiTool.jsx'));
const SampleSize = lazy(() => import('./screens/SampleSize.jsx'));
const PowerTool = lazy(() => import('./screens/tools/PowerTool.jsx'));
const RandomiseTool = lazy(() => import('./screens/tools/RandomiseTool.jsx'));
import Licenses from './screens/Licenses.jsx';

registerArea('workspace', workspace);
registerArea('report', report);
registerArea('intake', intake);
registerArea('stats', stats);
registerArea('epi', epi);
registerArea('runtime', runtime);
registerArea('lab', lab);
registerArea('models', models);
registerArea('measure', measure);
registerArea('data', data);
registerArea('graphs', graphs);
registerArea('tools', tools);
registerArea('terms-m2', termsM2);

const Entrance = lazy(() => import('../entrance/Entrance.jsx'));
const WorkspaceFilm = lazy(() => import('../entrance/WorkspaceFilm.jsx'));
// The Chula sign-in wall (docs/CHULA-SIGNIN.md) in its own chunk, fetched only by a build with sign-in.
const ChulaGate = lazy(() => import('./components/ChulaGate.jsx'));
// Dark from the first frame while the film's chunk loads (its stylesheet comes with the chunk).
const FILM_HOLD = { position: 'fixed', inset: 0, zIndex: 1000, background: '#0b0f14' };

/** Where the entrance's dots settle: the new-user drop zone, else the project list. */
/**
 * The part of the drop zone (or the project list) the student can see: on a phone the drop zone sits
 * mostly below the fold, and the dots gathered onto a border off screen (review round 1). The zone is
 * brought into view first when less than 80 px of it shows, then the visible part is the target.
 */
function entranceTarget() {
  const el = document.querySelector('.rs-welcome-drop') || document.querySelector('.rs-projects-list');
  if (!el) return null;
  const vh = window.innerHeight || 1;
  let r = el.getBoundingClientRect();
  if (Math.min(r.bottom, vh) - Math.max(r.top, 0) < 80) {
    el.scrollIntoView({ block: 'center' });
    r = el.getBoundingClientRect();
  }
  const top = Math.max(r.top, 0);
  const bottom = Math.min(r.bottom, vh);
  return bottom > top ? new DOMRect(r.left, top, r.width, bottom - top) : r;
}

/** Anything a screen throws ends here instead of a blank page. */
class Boundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    reloadLost(error);
  }

  render() {
    const { error } = this.state;
    if (error) return <BoundaryView error={error} onRetry={() => { if (!reloadLost(error, { asked: true })) this.setState({ error: null }); }} onReset={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}

function BoundaryView({ error, onRetry, onReset }) {
  const { t } = useT();
  return (
    <main id="rs-main" className="rs-main rs-main--narrow">
      <h1 className="rs-h1" tabIndex={-1}>{t('ws.crash.title')}</h1>
      <p>{t('ws.crash.body')}</p>
      <ErrorBox error={errorInfo(error)} />
      <div className="rs-row-wrap">
        <button type="button" className="rs-btn rs-btn--primary" onClick={onRetry}>{t('ws.action.retry')}</button>
        <Link to="/app" className="rs-btn" onClick={onReset}>{t('ws.rail.allProjects')}</Link>
      </div>
    </main>
  );
}

function NotFound() {
  const { t } = useT();
  useEffect(() => { document.title = `${t('common.notFound.title')} | ${t('common.appName')}`; }, [t]);
  return (
    <div className="rs-ws">
      <TopBar />
      <main id="rs-main" className="rs-main rs-main--narrow">
        <h1 className="rs-h1" tabIndex={-1}>{t('common.notFound.title')}</h1>
        <p>{t('common.notFound.body')}</p>
        <div className="rs-row-wrap">
          <Link to="/app" className="rs-btn rs-btn--primary">{t('ws.rail.allProjects')}</Link>
          <a href="/" className="rs-btn">{t('common.notFound.back')}</a>
        </div>
      </main>
    </div>
  );
}

/** Short confirmations ("คัดลอกแล้ว"), read out politely, gone after a few seconds. */
function StatusLine({ items, onDismiss }) {
  const { t } = useT();
  return (
    <div className="rs-status" role="status" aria-live="polite">
      {items.map((m) => (
        <div key={m.id} className={`rs-status-item rs-status-item--${m.tone}`}>
          <Icon name={m.tone === 'error' ? 'stop' : m.tone === 'warn' ? 'alert' : 'check'} size={18} />
          <span className="rs-grow">{t(m.key, m.params)}</span>
          <button type="button" className="rs-iconbtn rs-iconbtn--sm" onClick={() => onDismiss(m.id)} aria-label={t('ws.status.closeMessage')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Guest projects made on this device after the first sign-in: the student moves them on purpose. */
function GuestProjects({ db, owner, version, onMoved }) {
  const { t } = useT();
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    listProjects(db, 'guest').then((l) => { if (live) setCount(l?.length || 0); }).catch(() => {});
    return () => { live = false; };
  }, [db, version]);
  if (!count) return null;
  const move = async () => {
    setBusy(true);
    try {
      const r = await claimGuestProjects(db, owner);
      if (r?.moved) onMoved(r.moved);
      setCount(0);
    } catch {
      setBusy(false);
    }
  };
  return (
    <div className="rs-banner">
      <Notice tone="info" action={<button type="button" className="rs-btn" onClick={move} disabled={busy}>{t('runtime.auth.moveGuest')}</button>}>
        {t('ws.account.guestWaiting', { n: count })}
      </Notice>
    </div>
  );
}

function Root({ route, owner, user, authError }) {
  const { t } = useT();
  const [db, setDb] = useState(null);
  const [dbError, setDbError] = useState(null);
  const [engine, setEngine] = useState(null);
  const [engineError, setEngineError] = useState(null);
  const [messages, setMessages] = useState([]);
  const [version, setVersion] = useState(0);
  const [entrance, setEntrance] = useState(() => !readPrefs().entranceSeen && route.name === 'projects');
  // The workspace film plays first on a first visit; the entrance mounts as it fades (film-gate.js).
  const [film, setFilm] = useState(() => (workspaceFilmPending(route) ? 'play' : 'done'));
  const filmLeave = useCallback(() => setFilm('leaving'), []);
  const filmGone = useCallback(() => setFilm('done'), []);
  const [projectCount, setProjectCount] = useState(0);
  const firstRoute = useRef(true);

  const notify = useCallback((key, params = {}, tone = 'ok') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    // Said again, a message takes the place of its first time instead of standing under it.
    const same = (x) => x.key === key && x.tone === tone && JSON.stringify(x.params) === JSON.stringify(params);
    setMessages((m) => [...m.filter((x) => !same(x)).slice(-2), { id, key, params, tone }]);
    window.setTimeout(() => setMessages((m) => m.filter((x) => x.id !== id)), tone === 'error' ? 9000 : 5000);
  }, []);
  const bumpProjects = useCallback(() => setVersion((v) => v + 1), []);
  // Table scrollers fade the edge that still hides columns (lib/scroll-cue.js).
  useEffect(() => installScrollCue(document.body), []);

  useEffect(() => {
    let live = true;
    let handle = null;
    openResearchDb().then((d) => {
      handle = d;
      if (!live) { d.close(); return; }
      setDb(d);
      if (owner !== 'guest') {
        // Guest projects move into the account once per browser, at the first sign-in. Later guest
        // projects wait for the student's own button (GuestProjects), so a second account signing in
        // on a shared browser does not take someone else's work.
        claimOnFirstSignIn(d, owner).then((r) => { if (live && r?.moved) { notify('ws.account.claimed', { n: r.moved }, 'ok'); setVersion((v) => v + 1); } })
          // Nothing is lost (the projects stay under the guest owner), but the
          // student must know the move did not happen, and where to retry it.
          .catch(() => { if (live) notify('ws.account.claimFailed', {}, 'warn'); });
      }
    }).catch((err) => { if (live) setDbError(errorInfo(err)); });
    return () => { live = false; handle?.close?.(); };
  }, [owner, notify]);

  useEffect(() => {
    let live = true;
    let eng = null;
    createEngine().then((e) => {
      eng = e;
      if (live) setEngine(e); else e.dispose();
    }).catch((err) => { if (live) setEngineError(errorInfo(err)); });
    return () => { live = false; eng?.dispose?.(); };
  }, []);

  useEffect(() => {
    if (!db || !entrance) return;
    listProjects(db, owner).then((l) => setProjectCount(l?.length || 0)).catch(() => {});
  }, [db, owner, entrance]);

  useEffect(() => {
    if (route.name === 'projects') document.title = `${t('ws.projects.title')} | ${t('common.appName')}`;
    if (firstRoute.current) { firstRoute.current = false; return undefined; }
    const id = window.requestAnimationFrame(() => {
      const h = document.querySelector('#rs-main h1');
      // A student may already be editing the new pane before this frame runs.
      if (document.activeElement !== h && document.activeElement?.closest('#rs-main')) return;
      if (h) h.focus({ preventScroll: false });
      window.scrollTo({ top: 0 });
    });
    return () => window.cancelAnimationFrame(id);
  }, [route, t]);

  const value = useMemo(() => ({ inside: true, owner, user, db, engine, engineError, notify, bumpProjects }), [owner, user, db, engine, engineError, notify, bumpProjects]);

  let body;
  if (dbError) {
    body = (
      <div className="rs-ws">
        <TopBar />
        <main id="rs-main" className="rs-main rs-main--narrow"><ErrorBox error={dbError} onRetry={() => window.location.reload()} /></main>
      </div>
    );
  } else if (!db) {
    body = <div className="rs-boot"><Busy label={t('common.loading')} /></div>;
  } else if (route.name === 'projects') {
    body = (
      <div className="rs-ws">
        <TopBar />
        {db.mode === 'memory' ? <div className="rs-banner"><Notice tone="warn" title={t('ws.memory.title')}>{db.reason ? t(db.reason) : t('ws.memory.body')}</Notice></div> : null}
        {authError ? <div className="rs-banner"><Notice tone="warn" role="status">{t(authError)}</Notice></div> : null}
        {owner !== 'guest' ? <GuestProjects db={db} owner={owner} version={version} onMoved={(n) => { notify('ws.account.claimed', { n }, 'ok'); setVersion((v) => v + 1); }} /> : null}
        <Projects version={version} />
      </div>
    );
  } else if (route.name === 'openEpi') {
    body = <OpenEpiTool />;
  } else if (route.name === 'sampleSize') {
    body = <SampleSize />;
  } else if (route.name === 'power') {
    body = <PowerTool />;
  } else if (route.name === 'randomise') {
    body = <RandomiseTool />;
  } else {
    body = <Project key={route.projectId} route={route} />;
  }

  return (
    <WsContext.Provider value={value}>
      <Boundary key={route.projectId || route.name}><Suspense fallback={<div className="rs-boot"><Busy label={t('common.loading')} /></div>}>{body}</Suspense></Boundary>
      {/* A plain veil from the first frame, so the bare workspace never flashes while the entrance
          chunk or the database is still loading (review round 1). */}
      {film !== 'done' ? (
        <Suspense fallback={<div style={FILM_HOLD} aria-hidden="true" />}>
          <WorkspaceFilm onLeave={filmLeave} onGone={filmGone} />
        </Suspense>
      ) : null}
      {entrance && db && film !== 'play' ? (
        <Suspense fallback={<div className="rs-entrance-hold" aria-hidden="true" />}>
          <Entrance projectCount={projectCount} target={entranceTarget} onDone={() => { writePrefs({ entranceSeen: true }); setEntrance(false); }} />
        </Suspense>
      ) : entrance ? <div className="rs-entrance-hold" aria-hidden="true" /> : null}
      <StatusLine items={messages} onDismiss={(id) => setMessages((m) => m.filter((x) => x.id !== id))} />
    </WsContext.Provider>
  );
}

function OwnerGate({ route, returnedError = null }) {
  const { t } = useT();
  const { owner, user, ready, authError } = useOwner();
  if (!ready) return <div className="rs-boot"><Busy label={t('common.loading')} /></div>;
  return <Root key={owner} route={route} owner={owner} user={user} authError={authError || returnedError} />;
}

/** @param {{ route: import('../router.js').Route }} props */
export default function Workspace({ route }) {
  const { t } = useT();
  if (route.name === 'notFound') return <NotFound />;
  if (route.name === 'licenses') return <Licenses />;
  // While the Chula wall is on, the workspace (projects, analyses and the tools) waits for a member session.
  return (
    <Boundary>
      {AUTH_CONFIGURED ? (
        <Suspense fallback={<div className="rs-boot"><Busy label={t('common.loading')} /></div>}>
          <ChulaGate>{(returnedError) => <OwnerGate route={route} returnedError={returnedError} />}</ChulaGate>
        </Suspense>
      ) : <OwnerGate route={route} />}
    </Boundary>
  );
}
