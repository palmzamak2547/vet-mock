// ============================================================
// BottomNav — mobile primary navigation (<1024px). Renders the SAME
// canonical destinations as the desktop Sidebar (from lib/nav.js) so the
// two never diverge. Hidden on desktop (CSS) and mid-exam (the caller
// gates it with the same !FOCUS_VIEWS check the Sidebar/Header use).
//
// 2026-10-12: the list is lib/nav.js's `navItemsFor('bar')` — the one list,
// minus the item flagged off the bar (ความคืบหน้า, which the profile hub
// now carries) and plus the one flagged off the rail (ทบทวน, the daily
// review queue). Labels are the rail's words; see NAV_ITEMS for why.
// ============================================================
import React from 'react';
import { navItemsFor, runNav, isNavActive } from '../lib/nav.js';
import NavIcon from './NavIcon.jsx';

const tabs = navItemsFor('bar');

export default function BottomNav({ view, handlers, intentFor }) {
  const activeIndex = tabs.findIndex((item) => isNavActive(item.id, view));
  return (
    <nav className="vmx-bottom-nav" aria-label="เมนูหลัก">
      <span className="vmx-tab-marker" aria-hidden="true" hidden={activeIndex < 0}
        style={{ '--g-tab-width': `${100 / tabs.length}%`, '--g-tab-active': activeIndex }}>
        <i className="vmx-tab-capsule" key={activeIndex} />
      </span>
      {tabs.map((item, index) => {
        const active = index === activeIndex;
        return (
          <button
            key={item.id}
            type="button"
            className={`vmx-bottom-nav-item ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
            {...intentFor?.(item.id)}
            onClick={() => runNav(item.id, handlers)}
          >
            {/* The pill behind the icon is the phone-side twin of the
                sidebar's sliding marker: a soft tint that scales in on the
                active row. A real element with pointer-events off, never a
                ::before hit-zone (STABILITY.md rule 1). */}
            <span className="vmx-bottom-nav-icon">
              <span className="vmx-bottom-nav-pill" aria-hidden="true" />
              <NavIcon name={item.icon} />
            </span>
            <span className="vmx-bottom-nav-label">{item.short}</span>
          </button>
        );
      })}
    </nav>
  );
}
