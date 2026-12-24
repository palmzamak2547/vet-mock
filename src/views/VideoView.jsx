import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useEntryState } from '../hooks/useEntryState.js';
import { subjectText } from '../hooks/utils.js';
import { VIDEO_LIBRARY, getVideoId, getPlaylistId, getThumbnail, handleThumbnailError, isPlaylistUrl, isChannelUrl } from '../data/videos.js';
// Palm audit 2026-05-20 P0: VIDEO_SUMMARIES file is ~2 MB (62k lines of
// markdown). Importing it statically pulled the whole chunk on every
// /videos visit even when user just browses the playlist. Now:
//   • VIDEO_META (small · ~50 KB) — sync · drives "has summary?" badges
//   • Full bodies — lazy-imported ONCE the user clicks "📝 อ่านสรุปคลิป",
//     one clip at a time, cached at module scope so reopening is instant.
import { VIDEO_META } from '../data/video-summaries-meta.js';
import { VIDEO_INDEX } from '../data/video-cards.generated.js';
import { SUBJECTS, SUBJECTS_BY_YEAR, YEARS, yearForSubject } from '../data/curriculum.js';
import { ownYearFirst, prefersCompactReading } from '../lib/reading-layout.js';
import { readLocalExtra, writeLocalExtra } from '../lib/local-extras.js';
import { videoSubjectForNavigation, videoSubjectNavigation } from '../lib/video-navigation.js';
import { momentFromSearch, sessionLabel, MOMENT_SECOND_PARAM } from '../lib/source-label.js';

// Stable defaults: a fresh [] or {} per render would make the state initialiser
// look like a new value every time.
const EMPTY_CLIPS = Object.freeze([]);
const EMPTY_WATCHED = Object.freeze({});

// useLocalStorage's shape, backed by the restorable local-extras bundle.
//
// Store first, then show. The list used to change on screen before the write,
// whose false was dropped, so a clip the browser refused to keep appeared,
// closed its form, and was gone after the next reload. The setter now returns
// whether the write held, and nothing changes on screen when it did not. The
// ref is the last stored value, so two functional updates before a render
// build on each other rather than on the same stale list.
function useLocalExtra(key, fallback) {
  const [value, setValue] = useState(() => readLocalExtra(key, fallback));
  const stored = useRef(value);
  const update = (next) => {
    const resolved = typeof next === 'function' ? next(stored.current) : next;
    if (!writeLocalExtra(key, resolved)) return false;
    stored.current = resolved;
    setValue(resolved);
    return true;
  };
  return [value, update];
}
import { copyText } from '../lib/clipboard.js';
import NavIcon from '../components/NavIcon.jsx';
import { searchKey, searchTerms, matchesAll } from '../lib/search-key.js';
import BackBar from '../components/BackBar.jsx';
import SummaryModal from '../components/SummaryModal.jsx';
import VideoNotePanel from '../components/VideoNotePanel.jsx';
import ClipStudy from '../components/ClipStudy.jsx';
import { fetchVideoAsset } from '../lib/video-library.js';
import { hasStoredAuthToken } from '../lib/auth-storage.js';
import FeatureTip from '../components/FeatureTip.jsx';

// ── Lazy video-summaries body loader (one module per clip) ────────
// Every summary is its own module behind the barrel's loadVideoSummaryClip,
// keyed by video id. Opening one used to import the whole subject file, up
// to 1.9 MB for aquatic when that clip's own summary was 2 KB. Being keyed by
// id, it no longer depends on the metadata naming the right subject either.
import { loadVideoSummaryClip } from '../data/video-summaries.js';
import { confirmDialog, alertDialog } from '../lib/dialog.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import CloseButton from '../components/CloseButton.jsx';

// A chunk that fails to load (offline, or a tab opened before a deploy that no
// longer serves the old hash) throws straight to the caller, which shows the
// reload message. It used to be caught and answered with null, so the button
// quietly did nothing. A clip with no summary module resolves null.
async function loadVideoSummaryEntry(videoId) {
  if (!videoId) return null;
  return (await loadVideoSummaryClip(videoId)) || null;
}

// ── YouTube IFrame API loader ─────────────────────────────────────
// Loads https://www.youtube.com/iframe_api once per page-load and
// resolves when window.YT is ready. Multiple player instances share
// the same script + the same readiness promise.
//
// The player itself is framed from www.youtube-nocookie.com, the host
// docs/VIDEO-LIBRARY.md section 5 names and vercel.json's frame-src and
// Permissions-Policy have allowed from the start. The code framed
// www.youtube.com until 11 Nov 2026. Both the API player (its `host`) and the
// playlist-only frame use it. This is the documented host and no more than
// that: the API script above comes from www.youtube.com and may set
// youtube.com cookies before any frame loads, so the frame's host by itself
// keeps nothing from YouTube.
const YT_EMBED_HOST = 'https://www.youtube-nocookie.com';
// How long the frame may take to report ready before the box says so. A frame
// host a network refuses never answers, and the box stayed black and silent;
// a slow connection is given this long, and a player that does come up after
// it takes the notice away.
const YT_READY_WAIT_MS = 15000;
let __ytApiPromise = null;
function loadYouTubeIframeAPI() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.YT && typeof window.YT.Player === 'function') return Promise.resolve(window.YT);
  if (__ytApiPromise) return __ytApiPromise;
  __ytApiPromise = new Promise((resolve, reject) => {
    // Preserve any previously installed callback (shouldn't be any in this app,
    // but the API insists on a single global hook).
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') { try { prev(); } catch {} }
      resolve(window.YT);
    };
    const existing = document.querySelector('script[data-vmx-yt-api]');
    if (existing) return; // someone else queued it; we'll get the callback
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.dataset.vmxYtApi = '1';
    // Forget a failed load. Keeping the rejected promise (and the dead tag
    // the next call would wait on) turned one network hiccup into a black
    // player for every clip until the page was reloaded. A classic script is
    // not cached as a failure, so the next clip opened asks again.
    tag.onerror = () => {
      __ytApiPromise = null;
      tag.remove();
      reject(new Error('failed to load YT iframe API'));
    };
    document.head.appendChild(tag);
  });
  return __ytApiPromise;
}

// ── Playlist preview cache (first video thumbnail + count) ──────────
// Single in-memory map shared across cards so 6 cards in the grid don't
// each fire their own request. Backed by localStorage with a 24h TTL.
//
// Dedupe in-flight requests via a separate Map<id, Promise> so two
// cards mounting at the same moment with the same playlist id share
// one fetch — fixes thundering-herd on first paint after subject switch.
const PLAYLIST_PREVIEW_CACHE = new Map();
const INFLIGHT = new Map();
const PLAYLIST_TTL = 24 * 60 * 60 * 1000;
const SUBSCRIBERS = new Map(); // playlistId -> Set<setter>

// Negative cache. Only successful, non-empty answers used to be remembered,
// so a playlist that no longer exists (or that RSS cannot list) was asked for
// again on every card mount and every scroll-in — one reader produced 150
// requests for one removed playlist inside twenty minutes (prod, 2026-08-29).
// A miss is now remembered too, briefly: a playlist YouTube says is gone stays
// quiet for half an hour; a transient failure (429, 5xx, offline) for ninety
// seconds, long enough to outlast the burst that caused it.
const MISS_TTL_GONE = 30 * 60 * 1000;
const MISS_TTL_SOFT = 90 * 1000;
const PREVIEW_MISSES = new Map(); // playlistId -> retry-after timestamp

function previewMissedUntil(playlistId) {
  const mem = PREVIEW_MISSES.get(playlistId);
  if (mem) {
    if (mem > Date.now()) return mem;
    PREVIEW_MISSES.delete(playlistId);
  }
  try {
    const until = Number(window.localStorage.getItem('vmx-pl-miss-' + playlistId));
    if (until > Date.now()) { PREVIEW_MISSES.set(playlistId, until); return until; }
  } catch {}
  return 0;
}

function rememberPreviewMiss(playlistId, ttl) {
  const until = Date.now() + ttl;
  PREVIEW_MISSES.set(playlistId, until);
  try { window.localStorage.setItem('vmx-pl-miss-' + playlistId, String(until)); } catch {}
}

function readCachedPreview(playlistId) {
  if (!playlistId) return null;
  if (PLAYLIST_PREVIEW_CACHE.has(playlistId)) return PLAYLIST_PREVIEW_CACHE.get(playlistId);
  try {
    const raw = window.localStorage.getItem('vmx-pl-preview-' + playlistId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - (parsed?.cachedAt || 0) < PLAYLIST_TTL) {
      PLAYLIST_PREVIEW_CACHE.set(playlistId, parsed.data);
      return parsed.data;
    }
    // Past its TTL this entry can never be used again. It used to be ignored
    // and left in place, holding a playlist's worth of bytes for good.
    window.localStorage.removeItem('vmx-pl-preview-' + playlistId);
  } catch {}
  return null;
}

// Concurrency gate. Measured on prod: a cold /app/videos mounted 41 cards and
// fired 41 requests inside 41 ms from one IP, so everything past the server's
// per-minute cap answered 429 — and the player then blamed "playlist รวมหลายช่อง",
// a cause that had nothing to do with it. Four at a time keeps the page fast
// while never looking like a flood.
const MAX_CONCURRENT_PREVIEWS = 4;
let _active = 0;
const _waiting = [];
function runQueued(task) {
  return new Promise((resolve, reject) => {
    const start = () => {
      _active++;
      // Forward rejection too. A fetch that throws (offline, connection
      // reset) has to reach the caller's catch, or the in-flight marker and
      // the card's loading state are never cleared and no miss is recorded.
      Promise.resolve().then(task).then(resolve, reject).finally(() => {
        _active--;
        const next = _waiting.shift();
        if (next) next();
      });
    };
    if (_active < MAX_CONCURRENT_PREVIEWS) start();
    else _waiting.push(start);
  });
}

function fetchPreview(playlistId) {
  if (!playlistId) return Promise.resolve(null);
  if (PLAYLIST_PREVIEW_CACHE.has(playlistId)) return Promise.resolve(PLAYLIST_PREVIEW_CACHE.get(playlistId));
  const cached = readCachedPreview(playlistId);
  if (cached) return Promise.resolve(cached);
  if (previewMissedUntil(playlistId)) return Promise.resolve(null);
  if (INFLIGHT.has(playlistId)) return INFLIGHT.get(playlistId);

  const p = runQueued(() => fetch(`/api/playlist?id=${encodeURIComponent(playlistId)}`))
    .then(async (r) => {
      const json = r.ok ? await r.json().catch(() => null) : null;
      if (!json?.items?.length) {
        // A 404 is YouTube saying the playlist is gone; an empty answer the
        // server attributes to the playlist itself (multi-channel under RSS,
        // or genuinely empty) will not change in the next half hour either.
        // Everything else — a 429 from the shelf behind this card, a 5xx, an
        // exhausted daily budget — is worth asking about again soon.
        const gone = r.status === 404
          || (r.ok && (json?.reason === 'multi_channel' || json?.reason === 'empty_playlist'));
        rememberPreviewMiss(playlistId, gone ? MISS_TTL_GONE : MISS_TTL_SOFT);
        return null;
      }
      const first = json.items[0];
      const data = {
        thumb: first.thumb || `https://img.youtube.com/vi/${first.id}/hqdefault.jpg`,
        firstTitle: first.title,
        count: json.count ?? json.items.length,
      };
      PLAYLIST_PREVIEW_CACHE.set(playlistId, data);
      try {
        window.localStorage.setItem('vmx-pl-preview-' + playlistId, JSON.stringify({ data, cachedAt: Date.now() }));
      } catch {}
      // Notify any subscribers (cards mounted before fetch finished)
      const subs = SUBSCRIBERS.get(playlistId);
      if (subs) subs.forEach((set) => queueCardUpdate(() => set(data)));
      return data;
    })
    .catch(() => { rememberPreviewMiss(playlistId, MISS_TTL_SOFT); return null; })
    .finally(() => { INFLIGHT.delete(playlistId); });

  INFLIGHT.set(playlistId, p);
  return p;
}

// Covers arrive one response at a time, and each card used to commit its own
// setState (cover, then loading flag, then the loading flag of the card that
// started the request) the moment its response landed. On a cold scroll that
// is dozens of separate renders and image-swap layouts inside a few hundred
// milliseconds: 72-83 layouts and long tasks up to 261 ms at 4x CPU slowdown.
// Updates now wait for the next frame and run together, so every cover that
// arrived since the last frame is one commit (React batches all setStates made
// inside one task), and the cards' viewport checks share one observer so the
// cards that scroll into range together start together.
const _cardUpdates = [];
let _cardFlushScheduled = false;
function queueCardUpdate(fn) {
  _cardUpdates.push(fn);
  if (_cardFlushScheduled) return;
  _cardFlushScheduled = true;
  const run = () => {
    _cardFlushScheduled = false;
    const batch = _cardUpdates.splice(0);
    for (const update of batch) update();
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 16);
}

const _viewportWatchers = new Map(); // node -> callback
let _viewportObserver = null;
function watchNearViewport(node, onNear) {
  if (!_viewportObserver) {
    _viewportObserver = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const cb = _viewportWatchers.get(e.target);
          if (!cb) continue;
          _viewportWatchers.delete(e.target);
          _viewportObserver.unobserve(e.target);
          cb();
        }
      },
      // 300px of runway so a cover is ready by the time the card is read.
      { rootMargin: '300px' },
    );
  }
  _viewportWatchers.set(node, onNear);
  _viewportObserver.observe(node);
  return () => {
    if (_viewportWatchers.delete(node)) _viewportObserver?.unobserve(node);
  };
}

// Returns [preview, attachRef]. The ref gates the request on the card actually
// being near the viewport: a shelf of 41 cards used to fetch all 41 covers on
// mount even though a phone shows two of them, which is what turned one page
// open into a request flood (and burned the shared daily YouTube budget in a
// handful of visits). Cards the reader never scrolls to now cost nothing.
function usePlaylistPreview(playlistId) {
  const [preview, setPreview] = useState(() => readCachedPreview(playlistId));
  // Only true once a request is genuinely in flight. A card far below the fold
  // is waiting to be scrolled to, not loading — saying "กำลังโหลดหน้าปก…" there
  // would be a spinner for work nobody started.
  const [loading, setLoading] = useState(false);
  const nodeRef = useRef(null);

  useEffect(() => {
    if (!playlistId) return undefined;
    const cached = readCachedPreview(playlistId);
    if (cached) { setPreview(cached); return undefined; }
    setPreview(null); // never show the previous playlist's cover or count
    // A recent miss: the placeholder is the answer for now. No subscription,
    // no spinner, and — the point — no request.
    if (previewMissedUntil(playlistId)) return undefined;

    // Subscribe first so a fetch started by another card still reaches us.
    if (!SUBSCRIBERS.has(playlistId)) SUBSCRIBERS.set(playlistId, new Set());
    SUBSCRIBERS.get(playlistId).add(setPreview);

    const unsubscribe = () => {
      const set = SUBSCRIBERS.get(playlistId);
      if (set) { set.delete(setPreview); if (!set.size) SUBSCRIBERS.delete(playlistId); }
    };

    const node = nodeRef.current;
    // No node or no IntersectionObserver (older engines, tests): behave as
    // before rather than never loading a cover.
    let alive = true;
    const start = () => {
      if (!alive) return;
      setLoading(true);
      fetchPreview(playlistId).finally(() => { queueCardUpdate(() => { if (alive) setLoading(false); }); });
    };

    if (!node || typeof IntersectionObserver === 'undefined') {
      start();
      return () => { alive = false; unsubscribe(); };
    }

    const stopWatching = watchNearViewport(node, start);
    return () => { alive = false; stopWatching(); unsubscribe(); };
  }, [playlistId]);

  return [preview, nodeRef, loading];
}

// (A mount-time prefetch of EVERY playlist used to live here. Its concurrency
// cap of 3 spread the requests in time but still issued all 41 within a second
// of the page opening — measured on prod — which is what pushed a cold visit
// past the server's per-minute cap and drained the shared daily YouTube budget
// in about six visits. Covers are now fetched by the viewport gate in
// usePlaylistPreview, so only cards a reader actually reaches cost anything.)

// ============================================================
// VideoView — main page (grid of subject cards / playlist tiles)
// ============================================================

// A citation under a question links here as ?v=<clip>&at=<second>
// (QSourceChip, momentHref). That clip opens at once and plays from that
// second; `start` rides on the clip object, so a clip opened from a card still
// starts at 0. Only a clip the app knows opens: any eleven characters fit the
// id's shape, and a crafted address must not play a stranger's video under
// the app's own lecture title.
// A library video (VIDEO_INDEX) is known too, so a topic's "ดูช่วงนี้" and a
// question's fallback moment open the clip they name.
function knownClip(videoId, seconds = 0) {
  const library = videoId && Object.prototype.hasOwnProperty.call(VIDEO_INDEX, videoId) ? VIDEO_INDEX[videoId] : null;
  const topic = videoId && (VIDEO_META[videoId]?.title || sessionLabel(videoId) || library?.[0]);
  if (!topic) return null;
  return {
    url: `https://www.youtube.com/watch?v=${videoId}`,
    topic,
    subject: VIDEO_META[videoId]?.subject || library?.[1] || '',
    start: seconds,
  };
}

function citedMoment() {
  const moment = typeof window === 'undefined' ? null : momentFromSearch(window.location.search);
  return moment ? knownClip(moment.videoId, moment.seconds) : null;
}

// A ⌘K 'สรุปคลิป' hit names one clip. The palette leaves its id here before it
// opens this view, and the view opens that clip, so the student no longer lands
// on the whole shelf to hunt for it. Taken once, and only while fresh: a jump
// that never arrived (an exam that asked to stay) must not open a clip on some
// later visit.
const PENDING_CLIP_KEY = 'vmx-video-pending-clip';
const PENDING_CLIP_MAX_AGE_MS = 30_000;
function takePendingClip(captureRef = null) {
  let raw = null;
  try {
    raw = sessionStorage.getItem(PENDING_CLIP_KEY);
    if (captureRef) captureRef.current = raw;
    else if (raw) sessionStorage.removeItem(PENDING_CLIP_KEY);
  } catch { return null; }
  if (!raw) return null;
  let pending = null;
  try { pending = JSON.parse(raw); } catch { return null; }
  if (!pending || typeof pending.videoId !== 'string') return null;
  const age = Date.now() - Number(pending.at);
  if (!(age >= 0 && age <= PENDING_CLIP_MAX_AGE_MS)) return null;
  const clip = knownClip(pending.videoId, 0);
  return clip && pending.openSummary === true ? { ...clip, openSummary: true } : clip;
}

// A stable key per shelf card. Two entries can share subject, url and topic
// (a custom clip that repeats a library one), so a repeat gets its ordinal.
function videoCardKeys(list) {
  const seen = new Map();
  return list.map((v) => {
    const base = `${v.custom ? 'custom' : 'lib'}|${v.subject}|${v.url}|${v.topic}`;
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    return { v, key: n ? `${base}|${n}` : base };
  });
}

export default function VideoView({ goHome, initialSubject = null, selectedYear = null }) {
  const initialPendingRef = useRef(null);
  const [initialClip] = useState(() => citedMoment() || takePendingClip(initialPendingRef));
  useEffect(() => {
    const raw = initialPendingRef.current;
    if (!raw) return;
    // A discarded render must leave its intent for the surviving mount.
    try { if (sessionStorage.getItem(PENDING_CLIP_KEY) === raw) sessionStorage.removeItem(PENDING_CLIP_KEY); } catch { /* retain the ticket */ }
  }, []);
  const [playing, setPlaying] = useState(() => initialClip?.openSummary === true ? null : initialClip);
  const [summaryClip, setSummaryClip] = useState(() => initialClip?.openSummary === true ? initialClip : null);
  const [pinnedSummary, setPinnedSummary] = useState(null);
  const [summaryLoadFailed, setSummaryLoadFailed] = useState(false);
  useEffect(() => {
    if (!summaryClip) return undefined;
    let cancelled = false;
    const videoId = getVideoId(summaryClip.url);
    setPinnedSummary(null);
    setSummaryLoadFailed(false);
    loadVideoSummaryEntry(videoId).then(entry => {
      if (cancelled) return;
      if (!entry || entry.videoId !== videoId) {
        setSummaryClip(null);
        alertDialog('ไม่พบสรุปคลิปนี้แล้ว กรุณาเลือกคลิปอื่น');
        return;
      }
      setPinnedSummary(entry);
    }).catch(() => {
      if (cancelled) return;
      setSummaryLoadFailed(true);
      setPinnedSummary({ ...VIDEO_META[videoId], videoId, title: summaryClip.topic,
        summary: 'โหลดสรุปคลิปไม่สำเร็จ — โหลดหน้าใหม่เพื่อเปิดสรุปนี้อีกครั้ง' });
    });
    return () => { cancelled = true; };
  }, [summaryClip]);
  // Closing a clip a citation opened drops the moment from the address, so a
  // reload or Back lands on the shelf rather than reopening it.
  const closePlayer = () => {
    setPlaying(null);
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has('v') && !url.searchParams.has(MOMENT_SECOND_PARAM)) return;
      url.searchParams.delete('v');
      url.searchParams.delete(MOMENT_SECOND_PARAM);
      window.history.replaceState(window.history.state, '', url);
    } catch { /* the address is a nicety */ }
  };
  const reloadSummary = () => {
    if (!summaryClip || !summaryLoadFailed) return;
    try {
      sessionStorage.setItem(PENDING_CLIP_KEY, JSON.stringify({ videoId: getVideoId(summaryClip.url), openSummary: true, at: Date.now() }));
    } catch {
      alertDialog('เตรียมเปิดสรุปใหม่ไม่สำเร็จ พินยังอยู่ กรุณาลองอีกครั้ง');
      return;
    }
    closePlayer();
    window.location.reload();
  };
  const [showAdd, setShowAdd] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);
  // Through the local-extras bundle, not the raw keys. restoreLocalExtras only
  // writes the bundle, and readLocalExtra prefers it, so a reader still on the
  // raw key would never show clips the student had just restored — listing the
  // fields in LOCAL_EXTRA_FIELDS alone would have looked like a fix while
  // changing nothing on screen.
  const [customVideos, setCustomVideos] = useLocalExtra('vmx-custom-videos', EMPTY_CLIPS);
  const [watched, setWatched] = useLocalExtra('vmx-watched-videos', EMPTY_WATCHED);
  const allVideos = useMemo(() => [...VIDEO_LIBRARY, ...customVideos], [customVideos]);
  const availableSubjects = useMemo(() => new Set(allVideos.map((video) => video.subject)), [allVideos]);
  const [filter, setFilter] = useState(() => videoSubjectForNavigation(
    initialClip?.openSummary === true || typeof window === 'undefined' ? '' : window.location.search,
    initialClip?.openSummary === true ? initialClip.subject : initialSubject,
    availableSubjects,
  ));

  // Share/reload and a trip to another page must return to the shelf the
  // student chose. Changing chips replaces the entry instead of adding a
  // Back step for every filter change, matching the document shelf. The entry
  // is written in the same task as the student's change: as an effect it ran
  // after a quick Back then Forward had already moved on and overwrote the
  // newer entry with the older course (WebKit, 3 runs in 20). A change that
  // comes from Back/Forward writes nothing; its entry already says it.
  const recordFilter = (value) => {
    const navigation = videoSubjectNavigation(window.location.href, window.history.state, value);
    if (navigation) window.history.replaceState(navigation.state, '', navigation.url);
  };
  const chooseFilter = (value) => {
    setFilter(value);
    recordFilter(value);
  };
  // The shelf it opened on, written once into the entry it opened in.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount
  useEffect(() => { recordFilter(filter); }, []);

  useEffect(() => {
    const followNavigation = (event) => {
      if (window.location.pathname.replace(/\/+$/, '') !== '/app/videos') return;
      setFilter(videoSubjectForNavigation(
        window.location.search,
        (event ? event.state : window.history.state)?.vmxVideoSubject,
        availableSubjects,
      ));
    };
    const followIntent = (event) => {
      const detail = event.detail;
      if (detail?.view !== 'videos') return;
      // The shelf is already open: a palette hit for one clip arrives here
      // instead of through a fresh mount.
      if (typeof detail.navigationState?.videoId === 'string') {
        const pending = takePendingClip();
        const clip = pending && getVideoId(pending.url) === detail.navigationState.videoId
          ? pending : knownClip(detail.navigationState.videoId, 0);
        if (clip) {
          const summaryOnly = detail.navigationState.openSummary === true;
          setPinnedSummary(null);
          if (summaryOnly) {
            setSummaryClip(clip);
            setPlaying(null);
            chooseFilter(videoSubjectForNavigation('', clip.subject, availableSubjects));
            return;
          }
          setSummaryClip(null);
          setPlaying(clip);
        } else if (detail.navigationState.openSummary === true) return;
      }
      if (!Object.prototype.hasOwnProperty.call(detail.navigationState || {}, 'subject')) return;
      chooseFilter(videoSubjectForNavigation('', detail.navigationState.subject, availableSubjects));
    };
    // Settle the open entry against the clips there are now. A course whose
    // last clip was deleted falls back to ทั้งหมด, and the entry has to say so
    // too, or adding a clip for that course again jumped the shelf back to it
    // (5.144.4 review). It reads the entry it writes, so it never carries an
    // older course into a newer entry.
    if (window.location.pathname.replace(/\/+$/, '') === '/app/videos') {
      chooseFilter(videoSubjectForNavigation(window.location.search, window.history.state?.vmxVideoSubject, availableSubjects));
    }
    window.addEventListener('popstate', followNavigation);
    window.addEventListener('vmx-view-intent', followIntent);
    return () => {
      window.removeEventListener('popstate', followNavigation);
      window.removeEventListener('vmx-view-intent', followIntent);
    };
  }, [initialSubject, availableSubjects]);

  const [form, setForm] = useState({ subject: 'surg2', topic: '', url: '', author: '', duration: '' });

  // The reader's year first on the full shelf too, matching the chips above.
  const filtered = filter === 'all'
    ? ownYearFirst(allVideos, (v) => yearForSubject(v.subject), selectedYear)
    : allVideos.filter((v) => v.subject === filter);
  // Other years' chips fold on a phone: 35 chips across five headed groups
  // filled two and a half screens before the first clip. Wider screens and a
  // shelf that is already filtered to one of those years keep them open.
  const [otherYearsOpenByDefault] = useState(() => !prefersCompactReading());
  const [otherYearsOpen, setOtherYearsOpen] = useEntryState('videoOtherYears', null);
  // Cards keyed by the clip, not the slot: after a subject switch a card at
  // the same index kept the previous playlist's cover, count, and error state.
  const filteredKeys = videoCardKeys(filtered);

  const startAdd = () => {
    setForm({ subject: filter !== 'all' ? filter : 'surg2', topic: '', url: '', author: '', duration: '' });
    setEditingIdx(null);
    setShowAdd(true);
  };

  const startEdit = (idx) => {
    const v = customVideos[idx];
    setForm({ subject: v.subject, topic: v.topic, url: v.url, author: v.author || '', duration: v.duration || '' });
    setEditingIdx(idx);
    setShowAdd(true);
  };

  const save = () => {
    if (!form.url.trim() || !form.topic.trim()) { alertDialog('กรุณากรอก URL และหัวข้อ'); return; }
    // The form already warned that the link was not a YouTube URL, then saved
    // it anyway — so the list grew a card that can never play. Accept all three
    // shapes the player supports; allowing only a video id would reject the
    // playlist and channel entries the library itself is built from.
    if (!getVideoId(form.url) && !getPlaylistId(form.url) && !isChannelUrl(form.url)) {
      alertDialog('ลิงก์นี้เปิดดูไม่ได้ กรุณาวางลิงก์คลิป เพลย์ลิสต์ หรือช่องของ YouTube');
      return;
    }
    const newVid = { ...form, custom: true };
    const next = editingIdx !== null
      ? customVideos.map((v, i) => (i === editingIdx ? newVid : v))
      : [...customVideos, newVid];
    // The browser can refuse the write (storage full, or a bundle it cannot
    // read). Keep the form open and filled so nothing typed is lost, and do
    // not guess which of the two it was.
    if (!setCustomVideos(next)) {
      alertDialog({
        title: 'บันทึกคลิปไม่สำเร็จ',
        body: 'เบราว์เซอร์เครื่องนี้ยังไม่ได้เก็บคลิปนี้ไว้ ข้อมูลในฟอร์มยังอยู่ ลองกดบันทึกอีกครั้ง',
      });
      return;
    }
    setShowAdd(false);
  };

  const deleteCustom = async (idx) => {
    if (!(await confirmDialog({ title: 'ลบคลิปนี้?', confirmLabel: 'ลบ', tone: 'danger' }))) return;
    if (!setCustomVideos(customVideos.filter((_, i) => i !== idx))) {
      alertDialog({ title: 'ลบคลิปไม่สำเร็จ', body: 'คลิปนี้ยังอยู่ในเบราว์เซอร์เครื่องนี้ ลองลบอีกครั้ง' });
    }
  };

  const customIdx = (vid) => customVideos.findIndex((v) => v.url === vid.url && v.topic === vid.topic);
  // A watched mark that cannot be stored simply does not show; it is not
  // worth a dialog in the middle of a clip.
  const markWatched = (videoId) => {
    if (!videoId) return;
    setWatched((prev) => ({ ...prev, [videoId]: { watchedAt: Date.now() } }));
  };

  const watchedCount = Object.keys(watched).length;

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        <h1>คลิป<em>ย้อนหลัง</em></h1>
        <p>
          คลิปจากช่อง <a href="https://www.youtube.com/@dai.1387" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--clr-sage-text)' }}>Dai (@dai.1387)</a> และช่องอื่นๆ แตะการ์ดเพื่อเลือกคลิปในเพลย์ลิสต์
          {watchedCount > 0 && <>, ดูแล้ว <strong>{watchedCount}</strong> คลิป</>}
        </p>
      </div>

      <FeatureTip id="videos" />

      {/* Subject filter — grouped by year + semester. Only subjects that
          actually have videos appear (74 total subjects flat would be
          overwhelming). 'All' chip stays separate at top. */}
      {(() => {
        // Build set of subject IDs that have videos in the library
        const subjectsWithVideos = new Set(allVideos.map((v) => v.subject));

        // Group those subjects by year+semester for section rendering
        const groups = []; // [{year, semester, label, subjects:[]}]
        for (const year of YEARS) {
          const yearSubjects = (SUBJECTS_BY_YEAR[year.id] || [])
            .filter((s) => subjectsWithVideos.has(s.id));
          if (yearSubjects.length === 0) continue;

          // Y6 has semester:0 (block-based) → put in single group
          const sem1 = yearSubjects.filter((s) => s.semester === 1);
          const sem2 = yearSubjects.filter((s) => s.semester === 2);
          const sem0 = yearSubjects.filter((s) => !s.semester);

          if (sem1.length) groups.push({ key: `${year.id}-1`, year: year.id, label: `${year.label}, เทอม 1`, subjects: sem1 });
          if (sem2.length) groups.push({ key: `${year.id}-2`, year: year.id, label: `${year.label}, เทอม 2`, subjects: sem2 });
          if (sem0.length) groups.push({ key: `${year.id}-block`, year: year.id, label: `${year.label}, บล็อก`, subjects: sem0 });
        }

        // The student's own year first. Every year stays listed — a Y5 student
        // still wants the Y4 clips — but the page used to open on year 4 term 1
        // even when the header said year 5, so the section they came for was
        // several screens down on a phone.
        if (selectedYear) {
          groups.sort((a, b) => (a.year === selectedYear ? 0 : 1) - (b.year === selectedYear ? 0 : 1));
        }

        const ownGroups = selectedYear ? groups.filter((g) => g.year === selectedYear) : groups;
        const otherGroups = selectedYear ? groups.filter((g) => g.year !== selectedYear) : [];
        const otherCount = otherGroups.reduce((n, g) => n + g.subjects.length, 0);
        const filterInOther = otherGroups.some((g) => g.subjects.some((s) => s.id === filter));
        const showOther = otherYearsOpen ?? (otherYearsOpenByDefault || filterInOther);
        const renderGroup = (g) => (
          <div key={g.key} className="vmx-video-group">
            <div className="vmx-kicker" style={{ color: 'var(--clr-ink-soft)', marginBottom: 6, paddingLeft: 4 }}>
              {g.label}
            </div>
            <div className="vmx-chip-row vmx-video-chips">
              {g.subjects.map((s) => {
                const count = allVideos.filter((v) => v.subject === s.id).length;
                return (
                  <button
                    key={s.id}
                    className={`vmx-chip ${filter === s.id ? 'active' : ''}`}
                    aria-pressed={filter === s.id}
                    onClick={() => chooseFilter(s.id)}
                    title={`${count} ชุดวิดีโอ`}
                  >
                    {/* .vmx-chip is inline-flex, which drops the space
                        before the count ('ระบาดวิทยา2'); the margin puts
                        the gap back. No opacity: a dimmed count falls
                        below AA contrast. */}
                    {s.name} <span style={{ marginLeft: 6, fontSize: 14 }}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );

        return (
          <div style={{ marginBottom: 20 }}>
            {/* Top row — All chip + Add button */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
              <button
                className={`vmx-chip ${filter === 'all' ? 'active' : ''}`}
                aria-pressed={filter === 'all'}
                onClick={() => chooseFilter('all')}
                style={{ fontWeight: 600 }}
              >
                ทั้งหมด {allVideos.length} ชุด
              </button>
              <div style={{ flex: 1 }} />
              <button className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={startAdd}>เพิ่มคลิป</button>
            </div>

            {/* The reader's year, then every other year behind one control. */}
            {ownGroups.map(renderGroup)}
            {otherGroups.length > 0 && (
              <>
                <button
                  type="button"
                  className="vmx-video-other-toggle"
                  aria-expanded={showOther}
                  aria-controls="vmx-video-other-years"
                  onClick={() => setOtherYearsOpen(!showOther)}
                >
                  <span>{showOther ? 'ซ่อนวิชาปีอื่น' : `วิชาปีอื่น ${otherCount} วิชา`}</span>
                  <span className="vmx-turn" aria-hidden="true" />
                </button>
                <div id="vmx-video-other-years" hidden={!showOther}>
                  {showOther && otherGroups.map(renderGroup)}
                </div>
              </>
            )}
          </div>
        );
      })()}

      {showAdd && <AddEditModal {...{ form, setForm, save, onClose: () => setShowAdd(false), editing: editingIdx !== null }} />}
      {summaryClip && !pinnedSummary && <div className="vmx-loading" role="status">กำลังโหลดสรุปคลิป…</div>}
      {pinnedSummary && <SummaryModal summary={pinnedSummary} onReload={summaryLoadFailed ? reloadSummary : undefined} onClose={() => { setSummaryClip(null); setPinnedSummary(null); }} />}
      {playing && <PlayerModal key={playing.url} video={playing} onClose={closePlayer} watched={watched} markWatched={markWatched} />}

      {filtered.length === 0 ? (
        <div className="vmx-empty">ยังไม่มีคลิปในวิชานี้ เพิ่มเองได้ด้วยปุ่มเพิ่มคลิป</div>
      ) : (
        <div className="vmx-video-grid">
          {filteredKeys.map(({ v, key }) => (
            <VideoCard
              key={key}
              video={v}
              onPlay={() => setPlaying(v)}
              onEdit={v.custom ? () => startEdit(customIdx(v)) : null}
              onDelete={v.custom ? () => deleteCustom(customIdx(v)) : null}
              watched={watched}
            />
          ))}
        </div>
      )}

      <div style={{ marginTop: 24, padding: 16, borderRadius: 12, background: 'var(--clr-surface-2)', fontSize: 14, color: 'var(--clr-ink-soft)', lineHeight: 1.6 }}>
        <strong>หมายเหตุ:</strong> คลิปเหล่านี้เป็นของเจ้าของช่องบน YouTube ต้นฉบับ ไม่ใช่ผลงานของ VetMock<br/>
        คลิปที่เพิ่มเองและประวัติการดูเก็บไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น
      </div>
    </>
  );
}

/** What a card calls its clip. The library names a set "course — author" or "course — what it is": the course and the
 *  author have lines of their own on the card, so each is said once. A clip a student added keeps the words they typed. */
export function clipWords(video) {
  const course = SUBJECTS.find((s) => s.id === video.subject)?.name || '';
  const [, name, tail] = (!video.custom && video.author && video.topic?.match(/^(.*?) — ([^—]*)$/)) || [];
  if (!name) return { course, title: video.topic };
  const said = name.replaceAll(' — ', ', ');
  if (!video.author.startsWith(tail)) return { course, title: said === course ? tail : `${said}, ${tail}` };
  // The author's one set for the course is the course.
  const sets = VIDEO_LIBRARY.filter((v) => v.subject === video.subject && v.author === video.author).length;
  return sets === 1 ? { course: '', title: course || said } : { course, title: said };
}

// ============================================================
// VideoCard — single tile in the main grid
// ============================================================
function VideoCard({ video, onPlay, onEdit, onDelete, watched }) {
  const subject = SUBJECTS.find((s) => s.id === video.subject);
  const playlist = isPlaylistUrl(video.url);
  const isChannel = isChannelUrl(video.url) && !getVideoId(video.url) && !getPlaylistId(video.url);
  const videoId = getVideoId(video.url);
  const isWatched = videoId && watched[videoId];
  const { course, title } = clipWords(video);

  return (
    <div className="vmx-video-card">
      {/* Hover lift is CSS now, on hover-capable pointers only: the inline
          mouseenter version also fired on touch and left a card lifted. */}
      <button type="button" onClick={onPlay} className="vmx-video-card-open">
        <ThumbnailWithPlayOverlay video={video} subject={subject} playlist={playlist} isChannel={isChannel} />
        <div className="vmx-video-card-body">
          {(course || isWatched) && <div className="vmx-kicker" style={{ color: subjectText(subject?.color), marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {course && <span>{course}</span>}
            {isWatched && <span className="vmx-video-seen"><NavIcon name="check" size={14} />ดูแล้ว</span>}
          </div>}
          <div className="vmx-video-card-title">{title}</div>
          {video.author && <div className="vmx-video-card-author">โดย {video.author.replace(/ (?=[^()]*\))/g, '\u00a0')}</div>}
        </div>
      </button>

      {(onEdit || onDelete) && (
        <div className="vmx-video-card-actions">
          {onEdit && (
            <button type="button" className="vmx-video-card-action" aria-label={`แก้ไขคลิป ${video.topic}`}
              onClick={(e) => { e.stopPropagation(); onEdit(); }}><NavIcon name="pen" size={18} /></button>
          )}
          {onDelete && (
            <button type="button" className="vmx-video-card-action" aria-label={`ลบคลิป ${video.topic}`}
              onClick={(e) => { e.stopPropagation(); onDelete(); }}><NavIcon name="trash" size={18} /></button>
          )}
        </div>
      )}
    </div>
  );
}

function ThumbnailWithPlayOverlay({ video, subject, playlist, isChannel }) {
  // Single videos use direct YouTube thumbnail; playlists use first-video preview from API
  const playlistId = playlist ? getPlaylistId(video.url) : null;
  const [playlistPreview, previewRef, previewLoading] = usePlaylistPreview(playlistId);
  const directThumb = !playlist && !isChannel ? getThumbnail(video.url, 'hq') : null;
  const [errored, setErrored] = useState(false);

  const thumbSrc = directThumb || playlistPreview?.thumb;

  // The cover swaps its own nodes while it loads: the "กำลังโหลดหน้าปก…" line,
  // then the image, then the placeholder again if the image fails. A press that
  // starts on one of those nodes and is released after the node was swapped out
  // is not a click in any engine, so the card silently did not open (Firefox in
  // CI, 2026-10-11; the same press loses the click on Chromium too). The cover is
  // decoration to the pointer: every press lands on the card's button, which
  // stays the same node. (The image's hover zoom never ran, because the overlay
  // below covers the image, so it is gone rather than kept as dead code.)
  if (thumbSrc && !errored) {
    return (
      <div ref={previewRef} className="vmx-video-thumb" style={{ aspectRatio: '16/9', background: '#000', position: 'relative', overflow: 'hidden', pointerEvents: 'none', contain: 'layout paint' }}>
        <img src={thumbSrc} alt="" loading="lazy" decoding="async" width="480" height="270" className="vmx-video-thumb-img"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          onError={() => setErrored(true)}
        />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(to top, rgba(0,0,0,0.4), transparent 60%)' }}>
          <div className="vmx-video-play" style={{ borderRadius: '50%', background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', paddingLeft: 4 }}>
            <NavIcon name="play" size={24} filled />
          </div>
        </div>
        {/* Single video duration */}
        {!playlist && video.duration && (
          <div style={{ position: 'absolute', bottom: 8, right: 8, padding: '2px 7px', background: 'rgba(0,0,0,0.85)', color: 'white', borderRadius: 4, fontSize: 11, fontFamily: 'var(--vmx-mono)', fontWeight: 600 }}>
            {video.duration}
          </div>
        )}
        {/* Playlist count badge (top-left ribbon) */}
        {playlist && playlistPreview && (
          <div style={{ position: 'absolute', top: 8, left: 8, padding: '3px 9px', background: 'rgba(0,0,0,0.78)', color: 'white', borderRadius: 6, fontSize: 14, fontFamily: 'var(--vmx-sans)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
            เพลย์ลิสต์ {playlistPreview.count} คลิป
          </div>
        )}
      </div>
    );
  }

  // Fallback / channel / loading playlist — gradient placeholder
  // The label sits in white on top of these, and the old gradients ran into
  // light sand (#e8d4a8) and light sage (#a8c0a8) — 1.46:1 and 1.95:1 at the
  // pale end, i.e. white text on a pale wash. Same hues, taken down so white
  // clears 4.5:1 across the whole sweep rather than only at the dark end.
  const bg = playlist
    ? 'linear-gradient(135deg, #93454b, #6e5a3a)'
    : isChannel
      ? 'linear-gradient(135deg, #4e6b4e, #2f5468)'
      // The third branch was left on a LIGHT surface while the label above
      // it stayed `color: white` — 1.06:1, i.e. an invisible caption on
      // every video whose cover had not loaded yet. Same treatment as its
      // two siblings: a dark ground so the white label holds.
      : 'linear-gradient(135deg, #4a4339, #2b2419)';
  return (
    <div ref={previewRef} className="vmx-video-thumb" style={{ aspectRatio: '16/9', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 4, color: 'white', pointerEvents: 'none', contain: 'layout paint' }}>
      <div className="vmx-video-thumb-glyph" aria-hidden="true"><NavIcon name="video" size={40} /></div>
      <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', fontWeight: 600 }}>
        {playlist ? 'เพลย์ลิสต์' : isChannel ? 'ช่อง' : 'คลิป'}
      </div>
      {playlist && previewLoading && (
        <div className="vmx-video-thumb-loading" style={{ fontSize: 14, marginTop: 4, opacity: 0.85 }}>กำลังโหลดหน้าปก…</div>
      )}
    </div>
  );
}

// ============================================================
// Player clock — the notes panel's view of where the clip is
// ============================================================
// Polls the player's currentTime every 500 ms while the tab is visible, and
// pauses when the document is hidden to save battery on mobile. This used to
// be PlayerModal's own state, so while a clip played every tick re-rendered
// the whole modal and its playlist sidebar. Held here, a tick re-renders only
// the notes panel that reads it; a paused clip returns the same number and
// React skips the render.
function usePlayerClock(playerRef, videoId) {
  const [currentTime, setCurrentTime] = useState(0);
  useEffect(() => {
    if (!videoId) return undefined;
    let id = null;
    const start = () => {
      if (id != null) return;
      id = window.setInterval(() => {
        try {
          const p = playerRef.current;
          if (p && typeof p.getCurrentTime === 'function') {
            const t = p.getCurrentTime();
            if (typeof t === 'number' && !Number.isNaN(t)) setCurrentTime(t);
          }
        } catch {}
      }, 500);
    };
    const stop = () => { if (id != null) { clearInterval(id); id = null; } };
    const onVis = () => { if (document.hidden) stop(); else start(); };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [videoId, playerRef]);
  return currentTime;
}

// The study panel (summary, chapters, index, transcript) beside a library
// video. Its times seek whichever player is playing: the library's own copy
// or YouTube's.
// Our own copy answers the same calls as YT.Player, so the notes and the
// study panel neither know nor care which one plays.
function ownCopyPlayer(el) {
  return {
    getCurrentTime: () => el.currentTime,
    getDuration: () => el.duration,
    seekTo: (t) => { el.currentTime = t; },
    playVideo: () => el.play().catch(() => {}),
    pauseVideo: () => el.pause(),
    destroy: () => {},
  };
}

// The transcript's lines as WebVTT, so our own copy keeps the captions
// YouTube's player had. A line lasts until the next one, six seconds at most.
function transcriptVtt(lines) {
  const ts = (sec) => {
    const ms = Math.max(0, Math.round(sec * 1000));
    const p = (n, w = 2) => String(n).padStart(w, '0');
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
  };
  return `WEBVTT\n\n${lines.map(([t, text], i) => {
    const end = Math.max(t + 0.5, Math.min(lines[i + 1]?.[0] ?? t + 6, t + 6));
    return `${ts(t)} --> ${ts(end)}\n${String(text).replace(/-->/g, '→')}\n`;
  }).join('\n')}`;
}

function ClockedClipStudy({ videoId, playerRef }) {
  const currentTime = usePlayerClock(playerRef, videoId);
  const seek = useCallback((t) => {
    const p = playerRef.current;
    if (!p) return;
    try { p.seekTo(t, true); p.playVideo?.(); } catch {}
  }, [playerRef]);
  return <ClipStudy videoId={videoId} currentTime={currentTime} seek={seek} />;
}

function ClockedVideoNotePanel({ videoId, playerRef }) {
  const currentTime = usePlayerClock(playerRef, videoId);
  return <VideoNotePanel videoId={videoId} playerRef={playerRef} currentTime={currentTime} />;
}

// ============================================================
// PlayerModal — full-featured: search, prev/next, watched, kbd nav
// ============================================================
function PlayerModal({ video, onClose, watched, markWatched }) {
  const playlistId = getPlaylistId(video.url);
  const videoId = getVideoId(video.url);
  const isChannel = isChannelUrl(video.url) && !videoId && !playlistId;
  const [currentVideoId, setCurrentVideoId] = useState(videoId);
  // The cited second belongs to the clip that was opened; any other clip in
  // its playlist plays from its start.
  const startAt = video.start > 0 && currentVideoId === videoId ? video.start : 0;
  const [showList, setShowList] = useState(false);
  const [playlistItems, setPlaylistItems] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [listNote, setListNote] = useState('');
  const [search, setSearch] = useState('');
  // Debounced version drives the filter — keeps fast typing in the
  // playlist search input snappy. The pre-lowered _titleLc on each
  // item means filtering is pure indexOf, but debouncing also stops
  // React from re-rendering the (up to 130-item) sidebar list on
  // every keystroke.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    if (search === debouncedSearch) return;
    const t = setTimeout(() => setDebouncedSearch(search), 60);
    return () => clearTimeout(t);
  }, [search, debouncedSearch]);
  const [openSummary, setOpenSummary] = useState(null); // VIDEO_SUMMARIES entry
  const sidebarRef = useRef(null);
  const activeItemRef = useRef(null);
  const searchInputRef = useRef(null);
  const dialogRef = useModalFocus({ onClose });

  // Fetch playlist items
  //
  // The message this produces used to be a single guess — "playlist อาจรวมจาก
  // หลายช่อง" — printed for EVERY failure, including a plain 429 caused by the
  // shelf behind it firing 41 requests at once. Now the server names the cause
  // and this only reports what it was told.
  const [listReason, setListReason] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  useEffect(() => {
    if (!playlistId) return undefined;
    const ctrl = new AbortController();
    setLoadingList(true);
    setListError(''); setListNote(''); setListReason('');

    (async () => {
      try {
        const r = await fetch(`/api/playlist?id=${encodeURIComponent(playlistId)}`, { signal: ctrl.signal });
        const data = await r.json().catch(() => null);
        if (ctrl.signal.aborted) return;
        if (!r.ok) {
          // The catch below only fires when fetch REJECTS. Our own service
          // worker answers an offline /api/* request with a synthetic 503
          // {"error":"Offline"} instead, so an offline student landed here and
          // was told YouTube could not be reached — the wrong thing to go and
          // check. Same detection library.js uses for the document shelf.
          const swSaysOffline = r.status === 503 && data?.error === 'Offline';
          const browserSaysOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
          if (swSaysOffline || browserSaysOffline) {
            setListReason('offline');
            setListError('เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วกดลองใหม่');
            setLoadingList(false);
            return;
          }
          setListReason(data?.reason || (r.status === 429 ? 'rate_limited' : 'upstream_unreachable'));
          setListError(r.status === 429
            ? 'กำลังโหลดหลายรายการพร้อมกัน รอสักครู่แล้วกดลองใหม่'
            : data?.reason === 'playlist_not_found'
              ? 'เพลย์ลิสต์นี้ไม่มีอยู่บน YouTube แล้ว'
              : 'เชื่อมต่อ YouTube ไม่ได้ชั่วคราว');
          setLoadingList(false);
          return;
        }
        const items = data?.items || [];
        setPlaylistItems(items);
        if (items.length > 0) {
          setShowList(true);
          if (!currentVideoId) setCurrentVideoId(items[0].id);
        } else {
          setListReason(data?.reason || '');
          setListNote(data?.note || '');
        }
        setLoadingList(false);
      } catch (err) {
        if (ctrl.signal.aborted) return;
        console.warn('playlist fetch failed:', err?.message);
        setListReason('offline');
        setListError('เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วกดลองใหม่');
        setLoadingList(false);
      }
    })();
    return () => ctrl.abort();
  }, [playlistId, retryTick]);

  // Mark watched after 5 seconds of being on the video
  useEffect(() => {
    if (!currentVideoId) return;
    const t = setTimeout(() => markWatched(currentVideoId), 5000);
    return () => clearTimeout(t);
  }, [currentVideoId]);

  // Pre-lower-cased title cache. Built once per playlist load (or when
  // playlistItems identity changes — every fresh playlist fetch). Without
  // this, the search useMemo below was calling `it.title.toLowerCase()`
  // on every playlist item per keystroke (30-130 items typical).
  const indexedItems = useMemo(
    () => playlistItems.map((it) => ({ ...it, _titleLc: searchKey(it.title) })),
    [playlistItems]
  );

  // Filtered items for search — uses debouncedSearch + pre-lowered haystack.
  const filteredItems = useMemo(() => {
    const terms = searchTerms(debouncedSearch);
    if (!terms.length) return indexedItems;
    return indexedItems.filter((it) => matchesAll(it._titleLc, terms));
  }, [indexedItems, debouncedSearch]);

  // Position of each clip in the playlist, built once per list. Every
  // sidebar row used to search the list for its own number, n searches of n
  // items per render. The first occurrence wins, as findIndex's did.
  const indexById = useMemo(() => {
    const byId = new Map();
    playlistItems.forEach((p, i) => { if (!byId.has(p.id)) byId.set(p.id, i); });
    return byId;
  }, [playlistItems]);
  const currentIdx = indexById.has(currentVideoId) ? indexById.get(currentVideoId) : -1;
  const goPrev = () => { if (currentIdx > 0) setCurrentVideoId(playlistItems[currentIdx - 1].id); };
  const goNext = () => { if (currentIdx >= 0 && currentIdx < playlistItems.length - 1) setCurrentVideoId(playlistItems[currentIdx + 1].id); };

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e) => {
      // The clip summary sits on top of the player: its reader's arrows and "/"
      // must not change the clip behind the summary it is describing.
      if (openSummary) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      // The video's own arrows seek and the study panel's tabs move between
      // tabs: neither may change the clip.
      if (e.target.closest?.('video, .vmx-clip, [role="tab"]')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
      if (e.key === '/' && playlistItems.length > 0) { e.preventDefault(); searchInputRef.current?.focus(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentIdx, playlistItems.length, onClose, openSummary]);

  // Bring the active row into view inside the playlist, and nothing else.
  // scrollIntoView scrolls every ancestor that can scroll, the page too: on a
  // phone, where the list sits under the player, opening a clip moved the
  // player 369 px off the screen.
  useEffect(() => {
    const row = activeItemRef.current;
    const list = sidebarRef.current;
    if (!row || !list) return;
    const rowBox = row.getBoundingClientRect();
    const listBox = list.getBoundingClientRect();
    let top = list.scrollTop;
    if (rowBox.top < listBox.top) top += rowBox.top - listBox.top - 8;
    else if (rowBox.bottom > listBox.bottom) top += rowBox.bottom - listBox.bottom + 8;
    else return;
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo({ top, behavior: still ? 'auto' : 'smooth' });
  }, [currentVideoId]);

  // Build embed URL
  let embedUrl = null;
  if (currentVideoId) {
    embedUrl = playlistId
      ? `${YT_EMBED_HOST}/embed/${currentVideoId}?autoplay=1&list=${playlistId}&rel=0&modestbranding=1`
      : `${YT_EMBED_HOST}/embed/${currentVideoId}?autoplay=1&rel=0&modestbranding=1`;
  } else if (playlistId) {
    embedUrl = `${YT_EMBED_HOST}/embed/videoseries?list=${playlistId}&rel=0&modestbranding=1`;
  }

  // ── YT.Player wrapper (replaces raw <iframe>) ───────────────────
  // Owned here so the notes panel can read the clock and seek via the ref.
  const ytContainerRef = useRef(null);
  const playerRef = useRef(null);
  // The library's own copy (docs/VIDEO-LIBRARY.md), played from R2 for a
  // signed-in student when the library has one (VIDEO_INDEX's fourth field);
  // YouTube otherwise, and YouTube again if the copy fails to play. A guest
  // goes straight to YouTube, so nothing waits on a request that must fail.
  const ownVideoRef = useRef(null);
  const ownWanted = Boolean(currentVideoId && VIDEO_INDEX[currentVideoId]?.[3] && hasStoredAuthToken());
  const [own, setOwn] = useState({ id: null });
  const ownRetried = useRef(null); // the clip whose link was renewed once after an error
  const ownResume = useRef(0); // the second to carry on from after a renewed link
  const [ownVtt, setOwnVtt] = useState(null);
  // Keyed by clip: a clip just opened reads "checking", never the last clip's answer.
  const ownStatus = !ownWanted ? 'none' : own.id === currentVideoId ? own.status : 'checking';
  useEffect(() => {
    if (!ownWanted) return undefined;
    let off = false;
    fetchVideoAsset(currentVideoId, 'video')
      .then((res) => { if (!off) setOwn(res.status === 'ok' ? { id: currentVideoId, status: 'ready', url: res.data.url } : { id: currentVideoId, status: 'none' }); })
      .catch(() => { if (!off) setOwn({ id: currentVideoId, status: 'none' }); });
    return () => { off = true; };
  }, [currentVideoId, ownWanted]);
  // Captions for our copy, from the same transcript the study panel shows.
  useEffect(() => {
    if (ownStatus !== 'ready') return undefined;
    let off = false;
    let url = null;
    fetchVideoAsset(currentVideoId, 'transcript').then((r) => {
      if (off || r.status !== 'ok' || !r.data?.lines?.length) return;
      url = URL.createObjectURL(new Blob([transcriptVtt(r.data.lines)], { type: 'text/vtt' }));
      setOwnVtt(url);
    });
    return () => { off = true; setOwnVtt(null); if (url) URL.revokeObjectURL(url); };
  }, [ownStatus, currentVideoId]);
  useEffect(() => {
    const el = ownVideoRef.current;
    if (ownStatus !== 'ready' || !el) return undefined;
    const adapter = ownCopyPlayer(el);
    playerRef.current = adapter;
    return () => { if (playerRef.current === adapter) playerRef.current = null; };
  }, [ownStatus, own.url]);
  // The in-app player could not start (its API did not load, or YT.Player
  // threw). The clip is still one tap away on YouTube, so the black box says
  // where instead of staying black.
  const [playerFailed, setPlayerFailed] = useState(false);

  // Mount one YT.Player per (currentVideoId, playlistId) tuple. Recreating
  // the player on video change is simpler than juggling loadVideoById() —
  // and it matches the previous iframe behavior (full reload on switch).
  useEffect(() => {
    if (!currentVideoId || ownStatus !== 'none') return undefined;
    setPlayerFailed(false);
    const container = ytContainerRef.current;
    if (!container) return undefined;

    let cancelled = false;
    let player = null;
    let readyTimer = null;

    loadYouTubeIframeAPI().then((YT) => {
      if (cancelled || !ytContainerRef.current) return;
      try {
        // YT.Player replaces the target node with its own iframe. We render
        // a fresh inner <div> each time (keyed below) so this is safe.
        player = new YT.Player(ytContainerRef.current, {
          host: YT_EMBED_HOST,
          videoId: currentVideoId,
          playerVars: {
            autoplay: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            // No `list`: the app lists the clips and moves between them itself,
            // and YouTube refuses the whole embed when it will not play the
            // playlist, so a playable clip showed "This video is unavailable"
            // (the Swine Medicine VET86 playlist, 23 Sep 2026).
            ...(startAt > 0 ? { start: startAt } : {}),
          },
          events: {
            // The frame answered: no notice, or no longer a notice.
            onReady: () => {
              clearTimeout(readyTimer);
              readyTimer = null;
              if (!cancelled) setPlayerFailed(false);
            },
          },
        });
        playerRef.current = player;
        // The API loaded and the frame was made, but a frame whose host the
        // network refuses never reports ready, and nothing else says so.
        readyTimer = setTimeout(() => { if (!cancelled) setPlayerFailed(true); }, YT_READY_WAIT_MS);
      } catch (err) {
        console.warn('YT.Player init failed:', err?.message);
        setPlayerFailed(true);
      }
    }).catch((err) => {
      console.warn('YT iframe API load failed:', err?.message);
      if (!cancelled) setPlayerFailed(true);
    });

    return () => {
      cancelled = true;
      clearTimeout(readyTimer);
      try { player?.destroy?.(); } catch {}
      try { playerRef.current?.destroy?.(); } catch {}
      playerRef.current = null;
    };
  }, [currentVideoId, playlistId, ownStatus]);

  const currentItem = playlistItems[currentIdx];
  // hasSummary uses VIDEO_META (sync · ~50 KB) so we don't pay the
  // 2 MB cost just to render a button. Body is lazy-loaded on click.
  const hasSummary = currentVideoId && !!VIDEO_META[currentVideoId];
  const [summaryLoading, setSummaryLoading] = useState(false);
  const handleOpenSummary = async () => {
    if (!currentVideoId || summaryLoading) return;
    setSummaryLoading(true);
    try {
      const entry = await loadVideoSummaryEntry(currentVideoId);
      if (!entry) throw new Error('summary entry missing');
      setOpenSummary(entry);
    } catch (err) {
      console.warn('[VideoView] failed to load video-summary entry:', err);
      // Surface a tiny fallback so the user knows the click registered
      // and isn't a silent UX dead-end. The metadata fills the header
      // (subject, date, length) so it does not read ', ,  นาที'.
      setOpenSummary({
        ...VIDEO_META[currentVideoId],
        videoId: currentVideoId,
        title: VIDEO_META[currentVideoId]?.title || 'สรุปคลิป',
        summary: 'โหลดสรุปคลิปไม่สำเร็จ — ลองรีโหลดหน้าเว็บแล้วลองใหม่',
      });
    } finally {
      setSummaryLoading(false);
    }
  };

  return (
    <>
      {/* SummaryModal renders OUTSIDE the player overlay so its fixed
          positioning naturally sits on top in DOM order — previously
          it was nested inside, where the player modal (rendered after
          it as a sibling) painted on top and made the summary
          unreachable on desktop. Also prevents click bubbling: tapping
          the summary's overlay no longer also closes the underlying
          player. */}
      {openSummary && <SummaryModal summary={openSummary} onClose={() => setOpenSummary(null)} />}
    <div className="vmx-modal-overlay" onClick={onClose}>
      {/* Player modal: overflowX hidden (sidebar not allowed to escape
          horizontally), but overflowY MUST be auto so the player column
          can scroll past the iframe to reach the "อ่านสรุปคลิป"
          button + Footer actions on shorter desktop screens. The old
          `overflow: 'hidden'` clipped everything below the iframe and
          users couldn't reach the summary button at all. */}
      <div
        ref={dialogRef}
        className="vmx-modal"
        style={{ maxWidth: showList && playlistItems.length > 0 ? 1200 : 800, width: '100%', padding: 0, overflowX: 'hidden', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vmx-player-title"
        tabIndex={-1}
        data-vmx-modal="true"
      >

        {/* Header bar */}
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--clr-border)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 id="vmx-player-title" style={{ margin: 0, fontSize: 17, fontFamily: 'var(--vmx-display)', fontWeight: 600 }}>{clipWords(video).title}</h2>
            {playlistItems.length > 0 && (
              <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)', marginTop: 2 }}>
                {playlistItems.length} คลิป
                {currentIdx >= 0 && <>, กำลังเล่น <strong>{currentIdx + 1} / {playlistItems.length}</strong></>}
              </div>
            )}
          </div>
          {playlistId && playlistItems.length > 0 && (
            <button
              type="button"
              className="vmx-btn vmx-btn-ghost vmx-btn-sm"
              onClick={() => setShowList(!showList)}
              style={{ flexShrink: 0 }}
              title="แสดงหรือซ่อนรายการคลิป"
            >
              {showList ? 'ซ่อนรายการ' : `ดูรายการ (${playlistItems.length})`}
            </button>
          )}
          <CloseButton onClick={onClose} label="ปิดเครื่องเล่นวิดีโอ" />
        </div>

        <div className="vmx-player-grid" style={{ display: 'grid', gridTemplateColumns: showList && playlistItems.length > 0 ? 'minmax(0, 2.2fr) minmax(280px, 1fr)' : '1fr', gap: 0 }}>
          {/* Player column */}
          <div style={{ padding: 18, paddingRight: showList && playlistItems.length > 0 ? 12 : 18 }}>
            {embedUrl ? (
              <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, borderRadius: 12, overflow: 'hidden', background: '#000', boxShadow: '0 4px 16px rgba(0,0,0,0.18)' }}>
                {currentVideoId && ownStatus === 'ready' ? (
                  <video
                    key={`own-${currentVideoId}`}
                    ref={ownVideoRef}
                    className="vmx-own-video"
                    src={own.url}
                    controls
                    playsInline
                    preload="metadata"
                    title={video.topic}
                    onLoadedMetadata={(e) => {
                      const from = ownResume.current || startAt;
                      ownResume.current = 0;
                      if (from > 0) e.currentTarget.currentTime = from;
                      e.currentTarget.play().catch(() => {});
                    }}
                    onError={(e) => {
                      // A link signed for six hours runs out under a lecture paused
                      // overnight: renew it once and carry on from the same second;
                      // a second failure falls back to YouTube.
                      if (ownRetried.current !== currentVideoId) {
                        ownRetried.current = currentVideoId;
                        ownResume.current = e.currentTarget.currentTime || 0;
                        fetchVideoAsset(currentVideoId, 'video').then((res) => setOwn(res.status === 'ok' ? { id: currentVideoId, status: 'ready', url: res.data.url } : { id: currentVideoId, status: 'none' }));
                        return;
                      }
                      setOwn({ id: currentVideoId, status: 'none' });
                    }}
                  >
                    {ownVtt && <track kind="captions" srcLang="th" label="ไทย (ถอดอัตโนมัติ)" src={ownVtt} />}
                  </video>
                ) : currentVideoId && ownStatus === 'checking' ? null : currentVideoId ? (
                  // YT.Player replaces this node with its own iframe — key by
                  // (videoId, playlistId) so React unmounts/remounts when the
                  // tuple changes, giving us a clean slate every time.
                  <div
                    key={`yt-${currentVideoId}-${playlistId || 'solo'}`}
                    ref={ytContainerRef}
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                    title={video.topic}
                  />
                ) : (
                  // Playlist-only embed (no specific video chosen yet) —
                  // fall back to the videoseries iframe; the API wrapper
                  // only kicks in once we have a concrete videoId.
                  <iframe
                    src={embedUrl}
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    title={video.topic}
                  />
                )}
                {playerFailed && (
                  // Over the frame, with a ground of its own: a frame the network refused may be
                  // blank or a white page, and a player that comes up late stays usable under it.
                  <div role="status" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, textAlign: 'center', background: 'rgba(16, 14, 11, 0.86)', color: 'white', fontSize: 14, lineHeight: 1.6, pointerEvents: 'none' }}>
                    เปิดเครื่องเล่นในแอปไม่ได้ กดปุ่ม เปิดใน YouTube ด้านล่าง หรือปิดคลิปนี้แล้วเปิดใหม่อีกครั้ง
                  </div>
                )}
              </div>
            ) : isChannel ? (
              <div style={{ padding: 30, background: 'var(--clr-surface-2)', borderRadius: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>📺</div>
                <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>ลิงก์นี้เป็นช่อง YouTube เปิดใน YouTube เพื่อเลือกคลิป</div>
              </div>
            ) : (
              <div style={{ padding: 20, background: 'var(--clr-rose-soft)', borderRadius: 12 }}>คลิปนี้เล่นในแอปไม่ได้ เปิดใน YouTube แทน</div>
            )}

            {/* Current-clip line + previous/next controls */}
            {playlistItems.length > 0 && currentItem && (
              <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={goPrev} disabled={currentIdx <= 0} title="ก่อนหน้า (←)" style={{ padding: '6px 12px' }}>← ก่อนหน้า</button>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="vmx-kicker" style={{ color: 'var(--clr-ink-soft)' }}>
                    กำลังเล่นคลิปที่ {currentIdx + 1}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--clr-ink)', marginTop: 2 }}>
                    {currentItem.title}
                  </div>
                  {currentItem.channel && (
                    <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontStyle: 'italic', marginTop: 1 }}>โดย {currentItem.channel}</div>
                  )}
                </div>
                <button className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={goNext} disabled={currentIdx < 0 || currentIdx >= playlistItems.length - 1} title="ถัดไป (→)" style={{ padding: '6px 12px' }}>ถัดไป →</button>
              </div>
            )}

            {/* Why the list is missing — the real reason, not a guess */}
            {playlistId && !loadingList && playlistItems.length === 0 && (listNote || listError) && (() => {
              // Retrying only helps when the cause is temporary. A playlist
              // that is multi-channel, empty, or gone will answer the same way
              // every time, so those get an explanation instead of a button
              // that quietly does nothing.
              const permanent = listReason === 'multi_channel'
                || listReason === 'empty_playlist'
                || listReason === 'playlist_not_found';
              const headline = listReason === 'playlist_not_found'
                ? 'เพลย์ลิสต์นี้ไม่มีอยู่บน YouTube แล้ว'
                : listReason === 'empty_playlist'
                  ? 'เพลย์ลิสต์นี้ยังไม่มีคลิป'
                  : listReason === 'multi_channel'
                    ? 'เพลย์ลิสต์นี้รวมคลิปจากหลายช่อง จึงดึงรายชื่อมาแสดงไม่ได้'
                    : (listError || 'ดึงรายการคลิปไม่ได้ชั่วคราว');
              // Each permanent cause needs its own next step: pressing the
              // player's list button works for a multi-channel playlist, and
              // is pointless advice for one that no longer exists.
              const advice = listReason === 'playlist_not_found'
                ? 'อาจถูกเจ้าของลบหรือตั้งเป็นส่วนตัว หากยังเปิดใน YouTube ไม่ได้เช่นกัน แปลว่าลิงก์นี้หมดอายุแล้ว'
                : listReason === 'empty_playlist'
                  ? 'เจ้าของยังไม่ได้ใส่คลิปลงในเพลย์ลิสต์นี้'
                  : null;
              return (
                <div style={{ marginTop: 14, padding: '10px 12px', borderRadius: 10, background: 'var(--clr-surface-2)', border: '1px solid var(--clr-border)', fontSize: 14, color: 'var(--clr-ink-soft)', lineHeight: 1.6 }}>
                  <strong>{headline}</strong><br/>
                  <span style={{ fontSize: 14 }}>
                    {advice
                      || (permanent
                        ? <>คลิกปุ่ม <kbd style={{ padding: '1px 6px', background: 'var(--clr-bg)', borderRadius: 4, fontFamily: 'var(--vmx-mono)' }}>≡</kbd> ในเครื่องเล่นเพื่อดูรายการจาก YouTube โดยตรง</>
                        : 'คลิปยังเล่นได้ตามปกติ ตรงนี้แค่รายชื่อคลิปที่ยังไม่มา')}
                    <a href={video.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--clr-sage-text)', marginLeft: 4, textDecoration: 'underline' }}>เปิดใน YouTube →</a>
                  </span>
                  {!permanent && (
                    <div style={{ marginTop: 8 }}>
                      <button type="button" className="vmx-btn vmx-btn-sm" onClick={() => setRetryTick((t) => t + 1)}>
                        ลองใหม่
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Summary, chapters, index and transcript of a library video */}
            {currentVideoId && <ClockedClipStudy key={currentVideoId} videoId={currentVideoId} playerRef={playerRef} />}

            {/* Audio-synced notes — only when we have a concrete video id */}
            {currentVideoId && (
              <ClockedVideoNotePanel videoId={currentVideoId} playerRef={playerRef} />
            )}

            {/* Footer actions */}
            <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {hasSummary && (
                <button
                  className="vmx-btn vmx-btn-primary vmx-btn-sm"
                  onClick={handleOpenSummary}
                  disabled={summaryLoading}
                  title="อ่านสรุปคลิป (มีปุ่ม download .md ด้วย)"
                  style={{ fontWeight: 600 }}
                >
                  {summaryLoading ? 'กำลังโหลด…' : 'อ่านสรุปคลิป'}
                </button>
              )}
              <a className="vmx-btn vmx-btn-ghost vmx-btn-sm" href={currentVideoId ? `https://www.youtube.com/watch?v=${currentVideoId}${playlistId ? `&list=${playlistId}` : ''}${startAt > 0 ? `&t=${startAt}s` : ''}` : video.url} target="_blank" rel="noopener noreferrer">
                เปิดใน YouTube ↗
              </a>
              {currentVideoId && (
                <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={async () => {
                  // Centralised copy helper — handles in-app webview fallback
                  const link = currentVideoId
                    ? `https://www.youtube.com/watch?v=${currentVideoId}${playlistId ? `&list=${playlistId}` : ''}`
                    : video.url;
                  const r = await copyText(link);
                  alertDialog(r.ok ? 'คัดลอกลิงก์แล้ว' : `คัดลอกอัตโนมัติไม่ได้ — กดค้างลิงก์นี้:\n${link}`);
                }}>คัดลอกลิงก์</button>
              )}
              <div style={{ flex: 1 }} />
              <span className="vmx-player-kbd-hint" style={{ fontSize: 11, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-mono)' }}>
                ⌨ ← →, /, Esc
              </span>
            </div>
          </div>

          {/* Sidebar */}
          {showList && playlistId && playlistItems.length > 0 && (
            <div className="vmx-player-sidebar" style={{ background: 'var(--clr-surface-2)', borderLeft: '1px solid var(--clr-border)', display: 'flex', flexDirection: 'column', maxHeight: 'min(80vh, 700px)' }}>
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--clr-border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="vmx-kicker" style={{ color: 'var(--clr-ink-soft)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>เพลย์ลิสต์</span>
                  <span>{filteredItems.length}/{playlistItems.length}</span>
                </div>
                {playlistItems.length >= 6 && (
                  <input
                    ref={searchInputRef}
                    type="search"
                    placeholder="ค้นหา (กด /)"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ padding: '6px 10px', fontSize: 16, borderRadius: 6, border: '1px solid var(--clr-border)', background: 'var(--clr-bg)', color: 'var(--clr-ink)', fontFamily: 'inherit' }}
                  />
                )}
              </div>

              <div ref={sidebarRef} style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: 8 }}>
                {filteredItems.length === 0 && search && (
                  <div style={{ padding: 16, textAlign: 'center', fontSize: 14, color: 'var(--clr-ink-soft)', fontStyle: 'italic' }}>
                    ไม่พบคลิปที่ตรงกับ "{search}"
                  </div>
                )}
                {filteredItems.map((item) => {
                  const realIdx = indexById.get(item.id);
                  const active = item.id === currentVideoId;
                  const isWatched = watched && watched[item.id];
                  const hasSummary = !!VIDEO_META[item.id];
                  return (
                    <button
                      key={item.id}
                      ref={active ? activeItemRef : null}
                      onClick={() => setCurrentVideoId(item.id)}
                      style={{
                        all: 'unset',
                        display: 'flex',
                        gap: 10,
                        padding: 8,
                        marginBottom: 4,
                        cursor: 'pointer',
                        borderRadius: 8,
                        background: active ? 'var(--clr-rose-soft)' : 'transparent',
                        borderLeft: active ? '3px solid var(--clr-rose)' : '3px solid transparent',
                        transition: 'background 0.12s',
                      }}
                      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = 'var(--clr-bg)'; }}
                      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
                    >
                      <div style={{ position: 'relative', flexShrink: 0, width: 96, height: 56, borderRadius: 6, overflow: 'hidden', background: '#000' }}>
                        <img
                          src={item.thumb || `https://img.youtube.com/vi/${item.id}/mqdefault.jpg`}
                          alt=""
                          loading="lazy"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => handleThumbnailError(e.target, item.id)}
                        />
                        {item.duration && (
                          <div style={{ position: 'absolute', bottom: 3, right: 3, padding: '0px 5px', background: 'rgba(0,0,0,0.85)', color: 'white', borderRadius: 3, fontSize: 11, fontFamily: 'var(--vmx-mono)', fontWeight: 600 }}>
                            {item.duration}
                          </div>
                        )}
                        {active && (
                          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.4)', color: 'white', fontSize: 18 }}>▶</div>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: 11, fontFamily: 'var(--vmx-mono)', color: 'var(--clr-ink-soft)', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                            <span>#{realIdx + 1}</span>
                            {isWatched && <span title="ดูแล้ว" style={{ color: 'var(--clr-sage-text)' }}>✓</span>}
                            {hasSummary && (
                              <span
                                title="มีสรุปคลิปแล้ว — คลิกเปิดเล่นคลิปเพื่ออ่าน"
                                style={{ color: 'var(--clr-rose-text)', fontWeight: 700 }}
                              >📝</span>
                            )}
                          </div>
                          <div style={{ fontSize: 14, lineHeight: 1.35, color: 'var(--clr-ink)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontWeight: active ? 600 : 400 }}>
                            {item.title}
                          </div>
                        </div>
                        {item.channel && (
                          <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontStyle: 'italic', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.channel}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Loading state if list pending and no items */}
        {loadingList && playlistId && (
          <div style={{ position: 'absolute', top: 70, right: 18, padding: '4px 10px', borderRadius: 6, background: 'var(--clr-surface-2)', fontSize: 14, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)' }}>
            กำลังโหลดรายการ…
          </div>
        )}
      </div>
    </div>
    </>
  );
}

// ============================================================
// AddEditModal — form to add/edit custom video
// ============================================================
function AddEditModal({ form, setForm, save, onClose, editing }) {
  const urlRef = useRef(null);
  const dialogRef = useModalFocus({ onClose, initialFocusRef: urlRef });
  return (
    <div className="vmx-modal-overlay" onClick={onClose}>
      <div ref={dialogRef} className="vmx-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="vmx-video-edit-title" tabIndex={-1} data-vmx-modal="true">
        <h2 id="vmx-video-edit-title">{editing ? 'แก้ไขคลิป' : 'เพิ่มคลิป YouTube'}</h2>

        <div className="vmx-form-group">
          <label htmlFor="vmx-video-url">YouTube URL *</label>
          <input
            ref={urlRef}
            id="vmx-video-url"
            type="url"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            placeholder="https://youtu.be/xxx หรือลิงก์เพลย์ลิสต์"
          />
          {form.url && (
            <div style={{ fontSize: 14, fontFamily: 'var(--vmx-mono)', color: 'var(--clr-ink-soft)', marginTop: 6 }}>
              {getVideoId(form.url) && `✓ Video ID: ${getVideoId(form.url)}`}
              {!getVideoId(form.url) && getPlaylistId(form.url) && `Playlist ID: ${getPlaylistId(form.url)}`}
              {!getVideoId(form.url) && !getPlaylistId(form.url) && isChannelUrl(form.url) && `Channel link`}
              {!getVideoId(form.url) && !getPlaylistId(form.url) && !isChannelUrl(form.url) && `ไม่ใช่ YouTube URL ที่ถูกต้อง`}
            </div>
          )}
        </div>

        <div className="vmx-form-group">
          <label htmlFor="vmx-video-topic">หัวข้อ *</label>
          <input id="vmx-video-topic" type="text" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="เช่น Cherry eye surgery" />
        </div>

        <div className="vmx-form-group">
          <label htmlFor="vmx-video-subject">วิชา</label>
          <select id="vmx-video-subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
            {SUBJECTS.filter((s) => s.id !== 'all').map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="vmx-form-group">
            <label htmlFor="vmx-video-author">ผู้สร้าง (optional)</label>
            <input id="vmx-video-author" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="Dai" />
          </div>
          <div className="vmx-form-group">
            <label htmlFor="vmx-video-duration">ความยาว (optional)</label>
            <input id="vmx-video-duration" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="10:30 หรือ เพลย์ลิสต์" />
          </div>
        </div>

        <div className="vmx-btn-row">
          <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onClose}>ยกเลิก</button>
          <button type="button" className="vmx-btn vmx-btn-primary" onClick={save}>บันทึก</button>
        </div>
      </div>
    </div>
  );
}
