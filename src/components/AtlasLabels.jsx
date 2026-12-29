import { useEffect, useMemo, useRef } from 'react';
import { ATLAS_LABELS } from '../data/atlas-labels.generated.js';
import { labelPresentation, lineTo, placeLabels, projectToScreen } from '../lib/atlas-labels.js';
import '../styles-atlas-labels.css';

// True when the specimen has an authored label set. The generated registry is
// reachable only through this chunk, so AtlasView imports the chunk and derives
// the toggle's disabled state from this answer; an empty registry is a no-op.
const NOTHING_HIDDEN = Object.freeze([]);

export function hasLabels(specimenId) {
  return Boolean(ATLAS_LABELS[specimenId]?.labels?.length);
}

// Parts a labeled specimen starts with hidden, so labels name structures the
// student can actually see (owner decision 13: the visible dog opens without
// its skin and muscle covering the labeled organs). Unlabeled specimens get an
// unchanged empty list.
export function defaultHiddenFor(specimenId) {
  return ATLAS_LABELS[specimenId]?.defaultHidden ?? NOTHING_HIDDEN;
}

// Drafted Latin per part id for a labeled specimen (owner decision 11 phase
// 2): AtlasView merges this into the part view it renders, so the inspector
// shows the Latin line and the directory search finds "Cor". The merge is
// runtime-only — nothing static imports the registry, so the atlas budget row
// stays byte-identical.
export function latinFor(specimenId) {
  const labels = ATLAS_LABELS[specimenId]?.labels ?? [];
  return new Map(labels.map((label) => [label.partId, label.latin]));
}

const keep = (map, id) => (node) => {
  if (node) map.current.set(id, node);
  else map.current.delete(id);
};

function applyMatrix([x, y, z], m) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}

export default function AtlasLabels({
  specimenId,
  parts,
  mode,
  labelsVisible,
  plate,
  exploded,
  sceneReady,
  selected,
  visibleIds,
  registerFrame,
  lastPayload,
  english = false,
}) {
  // What is named: the plate the page asks for, or else the authored set of the specimen; and the part picked,
  // which stands under its own full name whether the set names it or not.
  const labels = useMemo(() => {
    const partOf = new Map(parts.map((part) => [part.id, part]));
    const set = plate ? plate.map((row) => ({ ...row, id: row.ids[0] }))
      : (ATLAS_LABELS[specimenId]?.labels ?? []).map(({ partId, ...row }) => ({ ...partOf.get(partId), ...row, ids: [partId] }));
    const own = partOf.get(selected);
    if (!own) return set;
    const at = set.findIndex((row) => row.ids.includes(selected));
    const row = { ...own, latin: own.latin || set[at]?.latin, display: set[at]?.display, ids: [selected] };
    return at < 0 ? [...set, row] : set.map((one, index) => (index === at ? row : one));
  }, [specimenId, parts, plate, selected]);
  const layer = useRef(null);
  const nodes = useRef(new Map());
  const leaders = useRef(new Map());
  // Label sizes, measured once per label and again when the stage resizes or a
  // name's box changes size, so collisions are judged on the widths on screen.
  const sizes = useRef(new Map());
  const presentation = labelPresentation({ mode, labelsVisible, exploded, sceneReady });

  // One clock: the scene fires this after every real render and state sync;
  // positions are written straight to style.transform (no React re-render).
  useEffect(() => {
    let kept = {};
    let brief = false;
    let rest;
    const apply = (payload) => {
      const el = layer.current;
      if (!el) return;
      // A stage with a panel over most of it has no room for names.
      if (!payload?.ready || presentation === 'hidden' || payload.room?.[3] < 120) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      const clip = payload.clip;
      // Names keep to the part of the stage no panel lies over.
      const [left, top, width, height] = payload.room || [0, 0, el.clientWidth, el.clientHeight];
      const { pane } = payload;
      const onStage = (world) => {
        const at = projectToScreen(world, payload.viewProjection, pane.width, pane.height);
        return { x: pane.left + at.x - left, y: pane.top + at.y - top };
      };
      const items = [];
      for (const label of labels) {
        const node = nodes.current.get(label.id);
        const leader = leaders.current.get(label.id);
        if (!node) continue;
        // The name of a pair stands at the one nearer to the eye.
        let world;
        let depth = Infinity;
        for (const id of label.ids) {
          const point = label.display || payload.anchors[id]?.[0];
          if (!visibleIds.includes(id) || !point) continue;
          const at = applyMatrix(point, payload.worldMatrix);
          const m = payload.viewProjection;
          const away = m[3] * at[0] + m[7] * at[1] + m[11] * at[2];
          if (away < depth) { depth = away; world = at; }
        }
        node.style.display = 'none';
        if (leader) leader.style.display = 'none';
        if (!world) continue;
        // Cut away with the near side of the model, behind the eye, or off the stage, where a name would point at nothing.
        if (clip && clip.normal[0] * world[0] + clip.normal[1] * world[1] + clip.normal[2] * world[2] + clip.constant < 0) continue;
        const { x, y } = onStage(world);
        if (!(x >= 0 && y >= 0 && x <= width && y <= height)) continue;
        node.style.display = '';
        const emphasized = label.id === selected;
        const dot = presentation === 'dots' && !emphasized;
        node.classList.toggle('is-dot', dot);
        node.classList.toggle('is-selected', emphasized);
        if (dot) {
          node.style.transform = `translate(${x + left}px, ${y + top}px) translate(-50%, -50%)`;
          continue;
        }
        let size = sizes.current.get(label.id);
        if (!size?.w) {
          node.classList.remove('is-dot');
          el.classList.remove('is-brief');
          const [name] = node.children;
          size = { w: node.offsetWidth, h: node.offsetHeight };
          size.brief = emphasized ? size : { w: name.offsetWidth + 10, h: name.offsetHeight + 2 };
          sizes.current.set(label.id, size);
        }
        items.push({ id: label.id, x, y, ...size, first: emphasized, minor: label.minor });
      }
      // The names keep their seats while the model turns and only their lines follow, so they can be read; once
      // it rests they are seated anew. A name that comes into sight on the way waits as a dot.
      const key = [width, height, selected].join();
      const sight = payload.viewProjection.join();
      clearTimeout(rest);
      const turning = kept.key === key && kept.sight !== sight && !payload.still && items.length > 3;
      if (turning) rest = setTimeout(() => apply({ ...payload, still: true }), 160);
      else {
        const points = visibleIds.flatMap((id) => payload.anchors[id] || [])
          .map((point) => onStage(applyMatrix(point, payload.worldMatrix))).filter(({ y }) => y === y);
        // The Latin stands under the names only while every name has its seat with it.
        let seats = placeLabels(items, { width, height, points });
        brief = seats.some((seat) => seat.dot);
        if (brief) seats = placeLabels(items.map((item) => ({ ...item, ...item.brief })), { width, height, points });
        kept = { key, sight, seats: new Map(seats.map((seat) => [seat.id, seat])) };
      }
      el.classList.toggle('is-brief', brief);
      for (const item of items) {
        const seat = kept.seats.get(item.id);
        const node = nodes.current.get(item.id);
        const dot = !seat || Boolean(seat.dot);
        node.classList.toggle('is-dot', dot);
        node.style.transform = dot ? `translate(${item.x + left}px, ${item.y + top}px) translate(-50%, -50%)`
          : `translate(${seat.left + left}px, ${seat.top + top}px)`;
        const leader = leaders.current.get(item.id);
        if (!leader || dot || !seat.leader) continue;
        const { x1, y1, x2, y2 } = lineTo(seat, item);
        leader.style.display = '';
        leader.style.width = `${Math.hypot(x2 - x1, y2 - y1)}px`;
        leader.style.transform = `translate(${x1 + left}px, ${y1 + top}px) rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
      }
    };
    registerFrame(apply);
    // Replay the scene's last payload: an idle scene renders no second frame,
    // so registration without a replay would wait for an interaction that may
    // never come (design M-9's mount request, as a replay).
    if (lastPayload?.current) apply(lastPayload.current);
    // A name measured before its web font arrived keeps the fallback width, and
    // an idle scene draws no frame to correct it. WebKit fires no font loading
    // events, so watch the names themselves: when a text name's box no longer
    // matches its measured size, measure it again and place the names again.
    // The border box is the one offsetWidth measures, padding included.
    const observer = new ResizeObserver(() => {
      let stale = false;
      for (const [id, node] of nodes.current) {
        const whole = sizes.current.get(id);
        if (!whole || !node.offsetWidth || node.classList.contains('is-dot')) continue;
        const size = brief ? whole.brief : whole;
        if (size.w !== node.offsetWidth || size.h !== node.offsetHeight) {
          sizes.current.delete(id);
          stale = true;
        }
      }
      if (stale && lastPayload?.current) apply(lastPayload.current);
    });
    for (const node of nodes.current.values()) observer.observe(node, { box: 'border-box' });
    return () => {
      clearTimeout(rest);
      observer.disconnect();
      registerFrame(null);
    };
  }, [labels, presentation, selected, visibleIds, registerFrame, lastPayload]);

  // Non-interactive by design: the overlay never takes a pointer event, the
  // part directory stays the accessible list (aria-hidden here).
  return (
    <div className="vmx-atlas-labels-layer" ref={layer} aria-hidden="true" hidden>
      {labels.map(({ id, th, en, latin }) => (
        <span key={id}>
          <span className="vmx-atlas-leader" ref={keep(leaders, id)} />
          <span className="vmx-atlas-label" ref={keep(nodes, id)}>
            <b>{(english && en) || th || en}</b>
            {latin && !(english && latin === en) && <i lang="la">{latin}</i>}
          </span>
        </span>
      ))}
    </div>
  );
}
