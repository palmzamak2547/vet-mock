import { useEffect, useId, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Eye, EyeOff, Focus, Search } from './atlas-icons.jsx';
import { partTint, systemTint } from '../data/atlas-tints.js';

const groupOf = (part) => part.systemLabel || part.group || 'ชิ้นส่วนอื่น';

/** Parts by a name they share, in the order the names first come. */
const grouped = (parts, nameOf) => {
  const result = new Map();
  for (const part of parts) {
    const label = nameOf(part);
    if (!result.has(label)) result.set(label, []);
    result.get(label).push(part);
  }
  return [...result].map(([label, items]) => ({ label, items }));
};

/** One system of the animal, or a region of a system that has many parts: open it, look at it alone, take it off. */
function Group({ label, items, within = '', searching, selected, visible, onSelect, onToggle, onGroupVisibility, startsOpen = false }) {
  // It opens at a touch, and by itself when a part of it is picked on the model. With a part picked already it is open
  // from the first frame: opened a moment later, a finger that came first would close it.
  const holdsPicked = items.some((item) => item.id === selected);
  const [opened, setOpened] = useState(startsOpen || holdsPicked);
  useEffect(() => { if (holdsPicked) setOpened(true); }, [holdsPicked, selected]);
  const expanded = searching || opened;
  const count = items.filter((item) => visible.has(item.id)).length;
  const allVisible = count === items.length;
  const target = `${searching ? 'ผลค้นหาในหมวด' : 'หมวด'} ${label}`;
  const bodyId = useId();
  const regions = within ? [] : grouped(items, (item) => item.region || '').filter((region) => region.label);
  const shared = { searching, selected, visible, onSelect, onToggle, onGroupVisibility };
  return (
    <section className="vmx-atlas-part-group" aria-label={`หมวด ${label}`}>
      <div className="vmx-atlas-group-heading" data-shown={count > 0}>
        <button type="button" className="vmx-atlas-group-expand" aria-expanded={expanded} aria-controls={bodyId} onClick={() => setOpened(!opened)}>
          {!within && <i className="vmx-atlas-dot" style={{ background: items[0].systemLabel ? systemTint(label) : partTint(items[0]) }} />}
          <span>{label}</span><small>{count}/{items.length}</small>
          {expanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
        </button>
        <button type="button" className="vmx-atlas-eye" aria-label={`ดูเฉพาะ${target}`}
          title={`ดูเฉพาะ${target}`} onClick={() => onGroupVisibility(items.map((item) => item.id), 'isolate')}>
          <Focus size={16} aria-hidden="true" />
        </button>
        <button type="button" className="vmx-atlas-eye"
          aria-label={`${allVisible ? 'ซ่อน' : 'แสดง'}${target}`}
          aria-pressed={allVisible ? true : count ? 'mixed' : false}
          title={`${allVisible ? 'ซ่อน' : 'แสดง'}${target}`}
          onClick={() => onGroupVisibility(items.map((item) => item.id), allVisible ? 'hide' : 'show')}>
          {allVisible ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
        </button>
      </div>
      <div id={bodyId} hidden={!expanded}>
        {expanded && items.some((item) => item.representation === 'muscle-path') && (
          <p>เส้นแสดงแนวจำลอง ไม่ใช่รูปร่างกล้ามเนื้อ</p>
        )}
        {expanded && regions.map((region) => <Group key={region.label} {...region} {...shared} within={label} />)}
        {expanded && !regions.length && items.map((item) => (
          <div className="vmx-atlas-part-row" key={item.id} data-selected={selected === item.id}>
            <button type="button" className="vmx-atlas-select" aria-label={`เลือก ${item.en}`}
              aria-pressed={selected === item.id} onClick={() => onSelect(item.id)}>
              <i className="vmx-atlas-dot" style={{ background: partTint(item) }} />
              <span>{item.en}<small lang="th">{item.th}</small></span>
              {selected === item.id && <Check size={15} aria-hidden="true" />}
            </button>
            <button type="button" className="vmx-atlas-eye"
              aria-label={`${visible.has(item.id) ? 'ซ่อน' : 'แสดง'} ${item.en}`}
              aria-pressed={visible.has(item.id)} onClick={() => onToggle(item.id)}>
              {visible.has(item.id) ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

// Group only published parts. No system or anatomical identity is inferred
// from geometry; absent metadata stays in the source's existing group.
export default function AtlasPartDirectory({ parts, selected, visibleIds, query, onQuery,
  searchRef, onSelect, onToggle, onGroupVisibility, onReset, searchLabel = 'ค้นหากระดูก' }) {
  const groups = useMemo(() => grouped(parts, groupOf), [parts]);
  const visible = useMemo(() => new Set(visibleIds), [visibleIds]);
  return (
    <section className="vmx-atlas-directory" aria-label="รายชื่อโครงสร้าง">
      <label className="vmx-atlas-search">
        <Search size={17} aria-hidden="true" />
        <span className="vmx-sr-only">{searchLabel}</span>
        <input ref={searchRef} type="search" placeholder="ไทย / English / Latin"
          value={query} onChange={(event) => onQuery(event.target.value)} />
      </label>
      {groups.map((group) => (
        <Group key={group.label} {...group} startsOpen={groups.length === 1 && parts.length <= 40} searching={Boolean(query.trim())}
          {...{ selected, visible, onSelect, onToggle, onGroupVisibility }} />
      ))}
      {!parts.length && <p role="status">ไม่พบชื่อในชุดนี้</p>}
      <button type="button" className="vmx-atlas-show-all" onClick={onReset}>
        <Eye size={16} aria-hidden="true" />
        แสดงทุกชิ้นร่วมกัน
      </button>
    </section>
  );
}
