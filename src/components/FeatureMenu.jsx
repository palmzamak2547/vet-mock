// ============================================================
// FeatureMenu — categorized feature grid for HomeView
// ============================================================
// Renders the app's features grouped under the categories from the
// feature registry. Replaces what used to be a sprawl of scattered
// HomeView sections ("เครื่องมือปีX" row + footer text-links + a
// "บัญชี + ชุมชน" row) that grew รก as features piled up. One registry
// → this grid AND the ⌘K palette, so the two never drift.
//
// The 3 PRIMARY study modes (Quick / Exam / SR) stay as HomeView's
// hero cards above this menu, so we hide primary features inside a
// group to avoid duplication — this menu is "everything else,
// organized". Every group still renders: hiding a whole category
// emptied it of its secondary entries (ทบทวนเร่งด่วน and คิวรอตรวจ
// lived in the practice group and vanished from Home the day the group
// was skipped wholesale).
//
// Categories are what the student is trying to do (Palm, 2026-10-11:
// เรียน / ปรับแต่งการเรียน / สังคม&เกม / เสริมสมาธิ), not which module
// owns the feature — see FEATURE_CATEGORIES in lib/feature-registry.js.
//
// Invoke dispatch mirrors CommandPalette.runItem so behaviour is
// identical whether the user taps a card here or hits it via search.
// ============================================================

import HomeTile from './HomeTile.jsx';
import { FEATURES, FEATURE_CATEGORIES, visibleFeatures, rememberViewIntent } from '../lib/feature-registry.js';
import { commandShortcutLabel, homeMenuGroup, homeMenuVisible } from '../lib/nav.js';
import { crossingHref, chosenTheme } from '../lib/family/family.js';
import { leaveFor } from '../lib/case-entry.js';

export default function FeatureMenu({
  setView,
  onPractice,
  onPanic,
  onSketch,
  onVoiceSettings,
  signedIn = false,
  scaffold = false,
  hasSupabase = true,
  selectedYear,
  isAdmin = false,
  newsLabel = '',
  onNews = null, // opens the release note again; its tile closes the last group
}) {
  const shortcutLabel = commandShortcutLabel();
  const dispatch = (inv) => {
    if (!inv) return;
    switch (inv.kind) {
      case 'view': rememberViewIntent(inv.intent); setView?.(inv.view); return;
      case 'practice': onPractice?.(inv); return;
      // ทบทวนเร่งด่วน came back to this menu on 2026-10-11, but the menu had
      // no case for its invoke, so its card did nothing when tapped: the
      // palette (CommandPalette.runItem) was the only surface that ran it.
      // Same handler, same default, so the two surfaces agree.
      case 'panic': onPanic?.(inv.timeKey || '30'); return;
      case 'event': try { window.dispatchEvent(new Event(inv.event)); } catch { /* no-op */ } return;
      case 'sketch': onSketch?.(); return;
      case 'voice': onVoiceSettings?.(); return;
      case 'news': onNews?.(); return;
      case 'external': if (inv.url) leaveFor(crossingHref(inv.url, { theme: chosenTheme() })); return;
      default: return;
    }
  };

  return (
    <section className="vmx-feature-menu" aria-labelledby="vmx-feature-menu-title">
      <div className="vmx-feature-menu-intro">
        <h2 id="vmx-feature-menu-title">เมนูเพิ่มเติม</h2>
        <span className="vmx-feature-menu-hint">ค้นหาเร็วด้วย <kbd>{shortcutLabel}</kbd></span>
      </div>
      {FEATURE_CATEGORIES.map((cat) => {
        // Primary (hero) features are hidden here — they're shown above.
        // Then apply auth/scaffold/backend visibility so we don't render
        // dead cards (e.g. Leaderboard when signed out). The GROUP is
        // never skipped: its secondary entries (ทบทวนเร่งด่วน, คิวรอตรวจ)
        // would otherwise have no home screen at all. A group left empty
        // after filtering returns null on its own.
        // Home's policy (lib/nav.js) is applied on top of the registry's own
        // gating: a few features are filed where a student looks for them
        // (Atlas under tools), a few open from their subject page instead
        // (clips, the faculty index, score weights), and one is the admin's.
        const feats = visibleFeatures(
          // `rail: false` learn items (a lesson, a library tab) live on their
          // subject page or tab and in search; the phone grid skips them too.
          FEATURES.filter((f) => homeMenuGroup(f) === cat.id && !f.primary && !(cat.id === 'learn' && f.rail === false)),
          { signedIn, scaffold, hasSupabase, selectedYear, isAdmin }
        ).filter((f) => homeMenuVisible(f, { isAdmin }));
        // The release note is Home's own and no page, so the registry does not hold it.
        if (cat.id === 'tools' && onNews) feats.push({ id: 'changelog', label: newsLabel, lineIcon: 'star', invoke: { kind: 'news' } });
        if (feats.length === 0) return null;
        // `data-category` lets the stylesheet treat one group differently:
        // below 1024px the learn group is drawn as the quick grid at the top
        // of Home (HomeQuickGrid, same registry list), so this copy of it is
        // hidden there and each destination keeps exactly one tile. Every
        // tile of a group is drawn: four to a row, twelve take three rows,
        // less than the four cards with a sentence each that stood here with
        // the rest behind "ดูอีก".
        // One tile still takes the room of two, so its group's name keeps to one line.
        const room = Math.max(2, feats.length);
        return (
          <section key={cat.id} className="vmx-feature-group" data-category={cat.id} style={{ '--wide': Math.min(8, room), '--narrow': Math.min(4, room), '--small': Math.min(3, room) }} aria-labelledby={`vmx-feature-${cat.id}`}>
            <h3 id={`vmx-feature-${cat.id}`}>{cat.label}</h3>
            <div className="vmx-feature-grid">
              {feats.map((f) => <HomeTile key={f.id} feature={f} onOpen={dispatch} />)}
            </div>
          </section>
        );
      })}
    </section>
  );
}
