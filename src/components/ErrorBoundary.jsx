// ============================================================
// ErrorBoundary
// ============================================================
// Catches render errors in any child subtree and shows a friendly
// fallback instead of crashing the whole app to a blank page.
//
// Usage:
//   <ErrorBoundary onReset={goHome}>
//     <SomeView />
//   </ErrorBoundary>
//
// A part that could not be downloaded is not an error of the app: it
// is asked for again when the connection returns and a few times on
// its own, behind the card, and the page opens where it was. Where the
// document itself is what keeps it lost, the page is loaded again once.
//
// React doesn't yet support function-component error boundaries — we
// have to use a class.
// ============================================================

import { Component } from 'react';
import { isChunkLoadError } from '../lib/chunk-error.js';
import { lostPart } from '../lib/lazy-retry.js';
import { reloadLost } from '../lib/family/lost-file.js';

// A dropped request on a phone that never went offline sends no `online` event.
const WAITS = [1500, 4000, 10000, 25000, 60000];
const isOnline = () => navigator.onLine !== false;

export default class ErrorBoundary extends Component {
  state = { error: null, online: isOnline() };

  componentDidMount() {
    window.addEventListener('online', this.syncOnline);
    window.addEventListener('offline', this.syncOnline);
  }

  componentWillUnmount() {
    window.removeEventListener('online', this.syncOnline);
    window.removeEventListener('offline', this.syncOnline);
    this.forget();
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    try { window.dispatchEvent(new CustomEvent('vmx-render-error', { detail: { name: error?.name, message: error?.message, stack: error?.stack } })); } catch {}
    // Log to console in dev; could ship to an error service later.
    console.error('[ErrorBoundary]', error, info);
    this.props.onError?.(error);
    this.wait(0);
  }

  syncOnline = () => {
    this.setState({ online: isOnline() });
    if (isOnline()) this.fetchLost(0);
  };

  // Each try waits longer than the last, and five end it: a file that is gone is not asked for all day.
  // Offline the tries rest: syncOnline goes on from there.
  wait(turn) {
    clearTimeout(this.timer);
    if (WAITS[turn] && lostPart(this.state.error)) this.timer = setTimeout(() => isOnline() && this.fetchLost(turn + 1), WAITS[turn]);
  }

  /** Fetches what this card stands for; true once the page is drawn in its place. */
  async fetchLost(next, answered = false) {
    const { error } = this.state;
    try { await lostPart(error).again(); } catch {
      this.wait(next);
      // Safari keeps a file that the page borrows from another failed for the life of the document, whatever is asked
      // for again, and a release takes the old files away: the page's own address answers, and the page still does not
      // come. Only a new document helps then, and reloadLost makes one, at most once in a minute. An answer alone may
      // only mean that the signal came back a moment after the try: the file is asked for again first.
      if ('fallback' in this.props || this.state.error !== error) return false;
      if (answered) reloadLost(error);
      else lostPart(error)?.answers().then(() => this.state.error === error && this.fetchLost(next, true), () => {});
      return false;
    }
    this.setState((now) => now.error === error && { error: null });
    return true;
  }

  forget() {
    clearTimeout(this.timer);
    lostPart(this.state.error)?.forget();
  }

  // A file that a release has replaced comes only with the page itself, so a try the student asked for may end there.
  retry = async () => {
    this.setState({ asking: true });
    if (!await this.fetchLost(0) && isOnline()) window.location.reload();
    this.setState({ asking: false });
  };

  reset = () => {
    this.forget();
    this.setState({ error: null });
    this.props.onReset?.();
  };

  render() {
    const { error, online, asking } = this.state;
    if (!error) return this.props.children;
    if ('fallback' in this.props) return this.props.fallback;
    const lost = isChunkLoadError(error);
    return (
      <section className="vmx-state-panel is-page">
        {lost && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 10.5a3.8 3.8 0 0 1 .5 7.5M12 12.5V16m0 3v.01" /></svg>}
        <h2 className="vmx-state-panel__title">
          {/* Offline, a page never opened here is not broken: it is not on this phone yet. */}
          {!lost ? 'หน้านี้ขัดข้อง' : online ? 'หน้านี้ยังมาไม่ครบ' : 'หน้านี้ยังเปิดแบบออฟไลน์ไม่ได้'}
        </h2>
        <p className="vmx-state-panel__body" role="status">
          {!lost
            ? 'กลับหน้าแรกแล้วลองเข้าใหม่ ถ้าเจอบ่อย ช่วยแจ้งปัญหา'
            : online
              ? 'สัญญาณหลุดระหว่างโหลด ถ้าหน้านี้ยังไม่เปิดเอง กดลองอีกครั้ง'
              : 'หน้านี้จะเปิดเองเมื่อต่ออินเทอร์เน็ต'}
        </p>
        {!lost && <details>
          <summary>ข้อความผิดพลาด<span className="vmx-turn" aria-hidden="true" /></summary>
          <pre>{error.message || String(error)}</pre>
        </details>}
        <div className="vmx-btn-row is-center">
          <button type="button" className={`vmx-btn vmx-btn-${lost ? 'ghost' : 'primary'}`} onClick={this.reset}>กลับหน้าแรก</button>
          {lost && <button type="button" className="vmx-btn vmx-btn-primary" disabled={asking} onClick={this.retry}>ลองอีกครั้ง</button>}
        </div>
      </section>
    );
  }
}
