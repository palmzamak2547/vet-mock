import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useMotionPreferences } from '../hooks/useMotionPreferences.js';
import { MOCHI_BUDDY, buddyById } from '../lib/buddy.js';
import { createPoseClips, fitFrame, ringPoints } from '../lib/buddy-3d.js';
import { SQUAD_MODELS } from '../data/squad-models.generated.js';
import { finishRenderer, groundShade, lights, toyMaterial } from '../lib/squad/look.js';
import { MeshoptDecoder } from '../lib/squad/meshopt.js';
import { NATURE, movesOf, poseAt } from '../lib/squad/moves.js';
import { createConfetti } from '../lib/squad/confetti.js';
import { SHARPEST, createPace } from '../lib/squad/pace.js';
import { createRig } from '../lib/squad/rig.js';
import { readStoredJson } from '../lib/stored-json.js';
import MascotStill from './MascotStill.jsx';
import '../styles-buddy.css';

/**
 * MascotSquad3DViewer — one study buddy in 3D.
 *
 * The screen says which buddy (`id`; Results still passes `initialId`) and
 * owns the choice: the Mochi page puts the buddy row above it, Pomodoro and
 * Results show the buddy they celebrate with. A buddy change swaps the model
 * inside the same renderer and the newcomer waves hello.
 *
 *   - Drag to spin with damping and inertia (touch: sideways only, so an
 *     up-down swipe still scrolls the page)
 *   - Zoom with ctrl/cmd + wheel, a trackpad pinch, or the wheel once the
 *     stage has been clicked; double-click or "กลับด้านหน้า" faces it again
 *   - The head looks toward a mouse or a finger, on top of the playing move
 *   - Every buddy waves, celebrates and has one move of its own (lib/squad/
 *     moves.js); left alone it does that by itself now and then. A tap plays
 *     them in turn. Paper poppers on celebrate (none under reduced motion,
 *     where idle holds the rest pose)
 *
 * The figures and their stands are made by scripts/squad/make.mjs. Framing:
 * the camera distance is solved per figure and per stage size
 * (lib/buddy-3d.js fitFrame), so a narrow phone, a rotated phone and a tall
 * or small buddy all fit with the same margin.
 *
 * Lifecycle: one WebGLRenderer per mount. A late model after a newer pick is
 * thrown away; the shown model is replaced only when the next one is ready,
 * so the stage is never empty. Everything is disposed on swap and unmount
 * and the GL context is released. Drawing stops off-screen, in a hidden tab,
 * and once nothing moves (reduced motion settles to a still frame); a 120 Hz
 * screen draws at 60. A lost GPU context (a phone reclaiming memory while the
 * app was in the background) shows the picture until the context returns;
 * a device that cannot draw 3D at all, or a model that fails, shows the
 * picture with a short note.
 */

// Drawn at two dots to a CSS pixel where the phone keeps up and less where it does not (lib/squad/pace.js); what one
// mount found out the next one starts from. A phone that reports 2 GB or less draws at 1 with a smaller shadow map.
let sharpness = SHARPEST;
const LOW_MEMORY_GB = 2;
const FOV = 24;
// The stand: its radius and how thick it is (scripts/squad/props.mjs `stand`).
const STAND_R = 0.5;
const STAND_H = 0.06;
// The camera looks a little down at the figure, so the stand reads as a round place to be on.
const ELEVATION = THREE.MathUtils.degToRad(6);
// Room above the head for a jump.
const HEADROOM = 0.09;
// A model slower than this to arrive shows the new buddy's picture meanwhile.
const SLOW_SWAP_MS = 250;
// Left alone this long (seconds), a buddy does its own move by itself.
const FIDGET_S = [9, 15];
// 60 fps is enough for a figure; a 120 Hz phone skips every other frame.
const MIN_FRAME_S = 1 / 60 - 0.002;
// After any change the loop runs at least this long, so a 0.25 s cross-fade
// into a held (reduced motion) idle finishes instead of freezing half-way.
const KEEP_ALIVE_MS = 400;
// A flick keeps turning and slows exponentially: v(t) = v0 e^(-t/tau). The
// spin was tuned as "keep 92% per 60 Hz frame", so tau = -1 / (60 ln 0.92)
// = 0.2 s, and a flick travels v0 * tau in all. Velocity is measured in
// rad/s from the pointer's own timestamps, so a 120 Hz screen (half the
// distance per event) flicks as far as a 60 Hz one. Capped at two turns a
// second; a finger resting 80 ms before lifting flicks nothing.
const FLING_TAU = 0.2;
const FLING_MAX = 4 * Math.PI;
const FLING_REST_MS = 80;
const YAW_PER_PX = 0.008;
const PITCH_PER_PX = 0.005;
// A tap, not a drag (under 6 px and 350 ms), says hi: the buddy waves.
const TAP_SLOP_PX = 6;
const TAP_MS = 350;

// The motion was tuned as per-frame factors at 60 fps. These apply the same
// factors per elapsed time, so a 120 Hz phone neither spins nor settles twice
// as fast.
const perFrame = (factor, delta) => 1 - Math.pow(1 - factor, delta * 60);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function disposeTree(root) {
  root?.traverse?.((obj) => {
    // Bones live in a texture of the skeleton's own.
    obj.skeleton?.dispose?.();
    if (obj.isInstancedMesh) obj.dispose?.();
    // Lights own their shadow map render target.
    if (obj.isLight) obj.dispose?.();
    obj.geometry?.dispose?.();
    const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    for (const mat of mats) {
      for (const value of Object.values(mat)) if (value?.isTexture) value.dispose();
      mat.dispose?.();
    }
  });
}

function lowMemory() {
  try {
    const gb = navigator?.deviceMemory;
    return typeof gb === 'number' && gb > 0 && gb <= LOW_MEMORY_GB;
  } catch {
    return false;
  }
}

// Kept once a student has turned a buddy: from then on nobody needs to be told how.
const TURNED_KEY = 'vmx-buddy-turned';

const TAU = Math.PI * 2;
// How far from facing front (radians, either way round) before the
// "กลับด้านหน้า" control appears.
const OFF_FRONT = 0.12;
const turnedBy = (y) => ((y % TAU) + TAU + Math.PI) % TAU - Math.PI;
const angleFromFront = (y) => Math.abs(turnedBy(y));

/** What the loader hands over, as a figure that can move: one material, the joints, and the buddy's moves. */
function figureOf(gltf, id) {
  const root = gltf.scene;
  root.name = id;
  const material = toyMaterial();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material?.dispose?.();
    o.material = material;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false; // its box is that of the rest pose
  });
  const rig = createRig(root);
  const { mixer, actions } = createPoseClips(rig, (name, t) => poseAt(id, name, t), movesOf(id), ['idle', 'wave', 'celebrate', 'trick']);
  return { root, rig, mixer, actions, head: root.getObjectByName('Head') || null, size: root.userData };
}

export default function MascotSquad3DViewer({ id, initialId, initialAction = 'idle', greet = true }) {
  const { reduced } = useMotionPreferences();
  const wantedId = buddyById(id) ? id : buddyById(initialId) ? initialId : MOCHI_BUDDY.id;
  const character = buddyById(wantedId) || MOCHI_BUDDY;
  const [currentAction, setCurrentAction] = useState('idle');
  // A move is playing, asked for or not: an ear or a paw may reach the words at the top.
  const [acting, setActing] = useState(false);
  const [modelState, setModelState] = useState('loading');
  // Which buddy the model on stage is (null before the first arrives).
  const [shownId, setShownId] = useState(null);
  const [slow, setSlow] = useState(false);
  const [glFailed, setGlFailed] = useState(false);
  const [lost, setLost] = useState(false);
  const [offFront, setOffFront] = useState(false);
  const [hint, setHint] = useState(() => readStoredJson(TURNED_KEY, false) !== true);
  const [host, setHost] = useState(null);
  const [stage, setStage] = useState(null);
  const [finePointer] = useState(() => {
    try { return Boolean(window.matchMedia?.('(pointer: fine)').matches); } catch { return false; }
  });

  const reducedRef = useRef(reduced);
  // The figure on stage: { id, root, rig, mixer, actions, head }.
  const shownRef = useRef(null);
  const stageRef = useRef(null);
  const wakeRef = useRef(() => {});
  // A preference changed while the viewer is open applies at once.
  useEffect(() => {
    reducedRef.current = reduced;
    const idle = shownRef.current?.actions.idle;
    if (idle) idle.paused = reduced;
    if (reduced) stageRef.current?.confetti.stop();
    wakeRef.current();
  }, [reduced]);
  // The first model plays the action the screen asked for (Pomodoro and
  // Results celebrate); a buddy picked later waves hello. Read through refs:
  // a screen re-rendering with a new prop value must not reload the model.
  const firstRef = useRef(true);
  const initialActionRef = useRef(initialAction);
  const greetRef = useRef(greet);
  initialActionRef.current = initialAction;
  greetRef.current = greet;
  const playingRef = useRef('idle');
  // Seconds of idling left before the buddy does something by itself, and which move the next tap plays.
  const fidgetRef = useRef(FIDGET_S[0]);
  const tapsRef = useRef(0);

  // Interaction controls
  // Where the head is asked to look (-1 to 1 across the stage) and where it looks now.
  const lookRef = useRef({ x: 0, y: 0 });
  const headTurnRef = useRef({ yaw: 0, pitch: 0 });
  const isDraggingRef = useRef(false);
  const dragIsTouchRef = useRef(false);
  const prevPointerRef = useRef({ x: 0, y: 0, t: 0 });
  const downRef = useRef({ x: 0, y: 0, t: 0, moved: true });
  const readyRef = useRef(false);
  const rotTargetRef = useRef({ x: 0, y: 0 });
  const rotVelocityRef = useRef({ x: 0, y: 0 });
  // Zoom is a factor on the fitted distance: 1 is the framed view.
  const zoomRef = useRef(1);

  // The moves play once and hand back to idle (the mixer's 'finished' listener is added per figure, below).
  // `alone`: the buddy does it by itself, so no button lights up.
  const playClip = useCallback((clipName, alone = false) => {
    const shown = shownRef.current;
    const target = shown?.actions[clipName];
    if (!target) return;
    setCurrentAction(alone ? 'idle' : clipName);
    setActing(clipName !== 'idle');
    playingRef.current = clipName;
    fidgetRef.current = FIDGET_S[0] + Math.random() * (FIDGET_S[1] - FIDGET_S[0]);
    target.reset();
    if (clipName === 'idle') {
      target.setLoop(THREE.LoopRepeat, Infinity);
      // Reduced motion holds the rest pose instead of the breathing loop.
      target.paused = reducedRef.current;
    } else {
      target.setLoop(THREE.LoopOnce, 1);
    }
    target.fadeIn(0.25).play();
    // The poppers go off as the first jump leaves the ground.
    if (clipName === 'celebrate' && !reducedRef.current) stageRef.current?.confetti.start(0.3);
    wakeRef.current();
  }, []);

  // Whether the view will come to rest away from the front: judged at the
  // flick's landing angle (target + v * tau), not where the finger left it.
  const noteFront = () => {
    const yaw = rotTargetRef.current.y + rotVelocityRef.current.y * FLING_TAU;
    const pitch = rotTargetRef.current.x + rotVelocityRef.current.x * FLING_TAU;
    setOffFront(angleFromFront(yaw) > OFF_FRONT || Math.abs(pitch) > OFF_FRONT || Math.abs(zoomRef.current - 1) > 0.05);
  };
  const pointerTime = (e) => (Number.isFinite(e?.timeStamp) && e.timeStamp > 0 ? e.timeStamp : performance.now());

  // The head looks at the pointer, or at the finger while it is down.
  const lookAt = (e, el) => {
    const rect = el?.getBoundingClientRect?.();
    if (!rect?.width || !rect.height) return;
    lookRef.current = { x: clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1), y: clamp(1 - ((e.clientY - rect.top) / rect.height) * 2, -1, 1) };
  };

  // Pointer handlers: orbit and looking
  const handlePointerDown = (e) => {
    const el = e.currentTarget || host;
    isDraggingRef.current = true;
    dragIsTouchRef.current = e.pointerType === 'touch';
    prevPointerRef.current = { x: e.clientX, y: e.clientY, t: pointerTime(e) };
    downRef.current = { x: e.clientX, y: e.clientY, t: pointerTime(e), moved: false };
    rotVelocityRef.current = { x: 0, y: 0 };
    try { el?.setPointerCapture?.(e.pointerId); } catch { /* not capturable */ }
    // A click gives the stage focus, which is what lets the plain wheel zoom.
    if (e.pointerType !== 'touch') {
      try { el?.focus?.({ preventScroll: true }); } catch { /* not focusable */ }
    }
    if (el?.style) el.style.cursor = 'grabbing';
    lookAt(e, el);
    wakeRef.current();
  };

  const handlePointerMove = (e) => {
    const el = e.currentTarget || host;
    if (!el) return;
    if (isDraggingRef.current) {
      const prev = prevPointerRef.current;
      const t = pointerTime(e);
      const down = downRef.current;
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP_PX) down.moved = true;
      const dt = Math.max(0.001, (t - prev.t) / 1000);
      const yaw = (e.clientX - prev.x) * YAW_PER_PX;
      // On touch only the sideways part turns the model; vertical swipes
      // belong to the page (touch-action: pan-y).
      const tilt = dragIsTouchRef.current ? 0 : (e.clientY - prev.y) * PITCH_PER_PX;
      prevPointerRef.current = { x: e.clientX, y: e.clientY, t };
      rotTargetRef.current.y += yaw;
      rotTargetRef.current.x = clamp(rotTargetRef.current.x + tilt, -0.35, 0.35);
      // rad/s, smoothed over the last few events so one jittery sample
      // cannot decide the flick.
      const v = rotVelocityRef.current;
      rotVelocityRef.current = {
        x: clamp(0.6 * (tilt / dt) + 0.4 * v.x, -FLING_MAX, FLING_MAX),
        y: clamp(0.6 * (yaw / dt) + 0.4 * v.y, -FLING_MAX, FLING_MAX),
      };
    }
    lookAt(e, el);
    wakeRef.current();
  };

  const handlePointerUp = (e) => {
    const wasDragging = isDraggingRef.current;
    isDraggingRef.current = false;
    // A finger that came to rest before lifting does not flick, and under
    // reduced motion nothing keeps spinning after the finger lifts.
    if (wasDragging && (reducedRef.current || pointerTime(e) - prevPointerRef.current.t > FLING_REST_MS)) rotVelocityRef.current = { x: 0, y: 0 };
    const el = e?.currentTarget || host;
    if (el?.style) el.style.cursor = 'grab';
    if (dragIsTouchRef.current) lookRef.current = { x: 0, y: 0 };
    // A poke says hi: a tap on the buddy (not a turn) makes it wave, the next one does its own move, and so on.
    const down = downRef.current;
    if (wasDragging && !down.moved && pointerTime(e) - down.t < TAP_MS && readyRef.current) playClip(['wave', 'trick', 'celebrate'][tapsRef.current++ % 3]);
    if (wasDragging && down.moved && hint) {
      setHint(false);
      try { localStorage.setItem(TURNED_KEY, 'true'); } catch { /* told again next time */ }
    }
    down.moved = true;
    noteFront();
    wakeRef.current();
  };

  // Facing front again glides back, or under reduced motion is there at once.
  const snapRef = useRef(false);
  const handleResetView = () => {
    rotTargetRef.current = { x: 0, y: 0 };
    rotVelocityRef.current = { x: 0, y: 0 };
    zoomRef.current = 1;
    lookRef.current = { x: 0, y: 0 };
    snapRef.current = reducedRef.current;
    setOffFront(false);
    wakeRef.current();
  };

  // The stage: renderer, camera, lights and confetti (each figure brings its own stand). Built once
  // per mount, on an element React renders no children into.
  useEffect(() => {
    if (!host) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      // three r163+ needs WebGL2. Old iOS, blocked GPUs and some in-app
      // browsers refuse it; show the still picture, not the crash panel.
      setGlFailed(true);
      return undefined;
    }

    const small = lowMemory();
    const width = host.clientWidth || 320;
    const height = host.clientHeight || 330;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, width / height, 0.05, 40);
    const pointsFor = ({ top = 0.95, reach = 0.36 } = {}) => [
      ...ringPoints(STAND_R, 0), ...ringPoints(STAND_R, -STAND_H),
      // A circle that holds the figure seen from above, so turning it with a finger never pushes it out of frame.
      ...ringPoints(reach, top + HEADROOM), ...ringPoints(reach, top * 0.5),
    ];
    // Framing before any figure: as if one of middling size stood there.
    const frame = { points: pointsFor(), distance: 3, target: new THREE.Vector3(0, 0.45, 0), shown: 3 };
    const reframe = () => {
      const fitted = fitFrame({ points: frame.points, fov: FOV, aspect: camera.aspect, elevation: ELEVATION });
      frame.distance = fitted.distance;
      frame.target.copy(fitted.target);
    };
    const placeCamera = (d) => {
      camera.position.set(frame.target.x, frame.target.y + Math.sin(ELEVATION) * d, frame.target.z + Math.cos(ELEVATION) * d);
      camera.lookAt(frame.target);
    };
    reframe();
    frame.shown = frame.distance;
    placeCamera(frame.shown);

    const pace = createPace(small ? 1 : Math.min(window.devicePixelRatio || 1, sharpness), (ratio) => {
      sharpness = ratio;
      renderer.setPixelRatio(ratio);
    });
    renderer.setPixelRatio(pace.ratio);
    renderer.setSize(width, height);
    finishRenderer(renderer);
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    host.appendChild(canvas);

    lights(scene, { shadow: small ? 512 : 1024 });
    scene.add(groundShade(STAND_R, -STAND_H));

    const confetti = createConfetti();
    scene.add(confetti.mesh);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const stageObj = { modelGroup, loader, confetti, disposed: false, frameModel: null, wake: null, draw: () => renderer.render(scene, camera) };

    // A figure arrives, standing on the middle of its stand: frame it. The frame jumps with it: the newcomer
    // appears at once, the camera with it.
    stageObj.frameModel = (size) => {
      frame.points = pointsFor(size);
      reframe();
      frame.shown = frame.distance * zoomRef.current;
      placeCamera(frame.shown);
    };

    let dirty = true;
    const offset = new THREE.Quaternion();
    const angle = new THREE.Euler(0, 0, 0, 'YXZ');
    const step = (delta) => {
      const shown = shownRef.current;
      const still = reducedRef.current;
      let moving = false;
      // 360 orbit damping and rotation
      if (!isDraggingRef.current) {
        // Exact over the frame: x += v tau (1 - e^(-dt/tau)), v *= e^(-dt/tau).
        const v = rotVelocityRef.current;
        const decay = Math.exp(-delta / FLING_TAU);
        rotTargetRef.current.y += v.y * FLING_TAU * (1 - decay);
        rotTargetRef.current.x = clamp(rotTargetRef.current.x + v.x * FLING_TAU * (1 - decay), -0.35, 0.35);
        v.y *= decay;
        v.x *= decay;
        // Below a thousandth of a radian a second the turn is invisible.
        if (Math.abs(v.y) + Math.abs(v.x) > 1e-3) moving = true; else { v.y = 0; v.x = 0; }
      } else {
        moving = true;
      }
      const snap = snapRef.current;
      snapRef.current = false;
      const rotAlpha = snap ? 1 : perFrame(0.15, delta);
      modelGroup.rotation.y = THREE.MathUtils.lerp(modelGroup.rotation.y, rotTargetRef.current.y, rotAlpha);
      modelGroup.rotation.x = THREE.MathUtils.lerp(modelGroup.rotation.x, rotTargetRef.current.x, rotAlpha);
      if (Math.abs(modelGroup.rotation.y - rotTargetRef.current.y) + Math.abs(modelGroup.rotation.x - rotTargetRef.current.x) > 1e-4) moving = true;

      // Smooth camera zoom and reframing
      const want = frame.distance * zoomRef.current;
      frame.shown = THREE.MathUtils.lerp(frame.shown, want, snap ? 1 : perFrame(0.1, delta));
      if (Math.abs(frame.shown - want) > 1e-4) moving = true; else frame.shown = want;
      placeCamera(frame.shown);

      if (shown) {
        // Left alone for a while, the buddy does its own move.
        if (!still && playingRef.current === 'idle' && !isDraggingRef.current) {
          fidgetRef.current -= delta;
          if (fidgetRef.current <= 0) playClip('trick', true);
        }
        shown.rig.tick(modelGroup.rotation.y, delta, !still);
        shown.mixer.update(delta);
      }

      // Looking: added to the pose the figure was just given. Turned by a finger, the buddy keeps an eye on the
      // student for as long as its neck allows; seen from behind it looks ahead.
      if (shown?.head) {
        const look = headTurnRef.current;
        const turned = turnedBy(modelGroup.rotation.y);
        const facing = Math.abs(turned) < 1.7;
        const yaw = facing ? clamp(lookRef.current.x * 0.45 - turned * 0.45, -0.7, 0.7) : 0;
        const pitch = facing ? -lookRef.current.y * 0.25 : 0;
        const a = snap ? 1 : perFrame(0.1, delta);
        look.yaw = THREE.MathUtils.lerp(look.yaw, yaw, a);
        look.pitch = THREE.MathUtils.lerp(look.pitch, pitch, a);
        if (Math.abs(look.yaw - yaw) + Math.abs(look.pitch - pitch) > 1e-4) moving = true;
        shown.head.quaternion.multiply(offset.setFromEuler(angle.set(look.pitch, look.yaw, 0)));
      }

      if (confetti.flying) { confetti.update(delta); moving = true; }

      // A move still playing keeps the loop alive; a paused idle (reduced motion) does not.
      for (const action of Object.values(shown?.actions || {})) {
        if (action.isRunning() && !action.paused) { moving = true; break; }
      }

      renderer.render(scene, camera);
      dirty = false;
      return moving;
    };

    // The loop runs only while the stage is on screen, the tab visible, the
    // context alive and something is moving; wake() restarts it.
    let raf = 0;
    let running = false;
    let inView = true;
    let contextLost = false;
    let last = 0;
    let acc = 0;
    let aliveUntil = 0;
    const stop = () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const loop = (time) => {
      raf = requestAnimationFrame(loop);
      if (last) pace.frame(time - last);
      acc += clamp((time - last) / 1000, 0, 0.1);
      last = time;
      if (acc < MIN_FRAME_S) return;
      const delta = Math.min(acc, 0.1);
      acc = 0;
      try {
        if (!step(delta) && !dirty && time >= aliveUntil) stop();
      } catch {
        stop();
        setGlFailed(true);
      }
    };
    const start = () => {
      if (running || stageObj.disposed || contextLost) return;
      running = true;
      last = performance.now();
      acc = MIN_FRAME_S;
      raf = requestAnimationFrame(loop);
    };
    const sync = () => {
      if (inView && !document.hidden && !contextLost) start();
      else stop();
    };
    const wake = () => {
      dirty = true;
      aliveUntil = performance.now() + KEEP_ALIVE_MS;
      sync();
    };
    stageObj.wake = wake;
    wakeRef.current = wake;

    let io = null;
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        inView = entry.isIntersecting;
        if (inView) wake(); else stop();
      });
      io.observe(host);
    }
    const onVisibility = () => { if (document.hidden) stop(); else wake(); };
    document.addEventListener('visibilitychange', onVisibility);

    // A size change (rotation, a sidebar, the dvh bar) refits the frame.
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      reframe();
      frame.shown = frame.distance * zoomRef.current;
      wake();
    };
    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(resize);
      ro.observe(host);
    } else {
      window.addEventListener('resize', resize);
    }

    // A plain wheel scrolls the page past the card. Zoom needs ctrl/cmd (a
    // trackpad pinch arrives as ctrl + wheel) or a click on the stage first.
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey || document.activeElement === host)) return;
      e.preventDefault();
      zoomRef.current = clamp(zoomRef.current + e.deltaY * 0.0008, 0.62, 1.5);
      setOffFront(Math.abs(zoomRef.current - 1) > 0.05 || angleFromFront(rotTargetRef.current.y) > OFF_FRONT);
      wake();
    };
    host.addEventListener('wheel', onWheel, { passive: false });

    // A phone may take the GPU back while the app is in the background. The
    // context usually returns: show the picture meanwhile, then carry on.
    // three's renderer restores its own state on 'webglcontextrestored'.
    const onContextLost = (event) => {
      if (stageObj.disposed) return;
      event?.preventDefault?.();
      contextLost = true;
      stop();
      setLost(true);
    };
    const onContextRestored = () => {
      if (stageObj.disposed) return;
      contextLost = false;
      setLost(false);
      wake();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    try {
      renderer.render(scene, camera);
    } catch {
      setGlFailed(true);
    }
    sync();
    stageRef.current = stageObj;
    setStage(stageObj);

    return () => {
      stageObj.disposed = true;
      stageRef.current = null;
      stop();
      wakeRef.current = () => {};
      io?.disconnect();
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      // The model on stage goes with the scene.
      shownRef.current?.mixer.stopAllAction();
      shownRef.current = null;
      // A throw here would reach the screen's error boundary; a context that
      // is already lost may refuse the calls, which is fine.
      try { disposeTree(scene); } catch { /* already released */ }
      try { renderer.dispose(); } catch { /* already released */ }
      try { renderer.forceContextLoss(); } catch { /* already lost */ }
      if (canvas.parentNode === host) host.removeChild(canvas);
      setStage(null);
    };
  }, [host]);

  // The model: loaded into the existing stage and swapped in when ready, so
  // the pedestal is never left empty between two buddies.
  useEffect(() => {
    if (!stage) return undefined;
    let cancelled = false;
    const url = SQUAD_MODELS[wantedId];
    const first = firstRef.current;
    setModelState((s) => (s === 'ready' ? 'ready' : 'loading'));
    setSlow(false);
    const slowTimer = setTimeout(() => { if (!cancelled) setSlow(true); }, SLOW_SWAP_MS);

    const release = (figure) => {
      if (!figure) return;
      try {
        figure.mixer.stopAllAction();
        figure.root.parent?.remove(figure.root);
        disposeTree(figure.root);
      } catch { /* the stage may already be gone */ }
    };

    const show = (figure) => {
      if (cancelled || stage.disposed) {
        release(figure);
        return;
      }
      clearTimeout(slowTimer);
      // The outgoing buddy leaves only now, with the newcomer ready.
      release(shownRef.current);
      stage.confetti.stop();
      stage.frameModel(figure.size);
      stage.modelGroup.add(figure.root);
      // A new buddy greets the student face on.
      if (!first) {
        rotTargetRef.current = { x: 0, y: 0 };
        rotVelocityRef.current = { x: 0, y: 0 };
        stage.modelGroup.rotation.set(0, 0, 0);
        zoomRef.current = 1;
        setOffFront(false);
      }
      headTurnRef.current = { yaw: 0, pitch: 0 };
      tapsRef.current = 0;
      shownRef.current = { id: wantedId, ...figure };
      firstRef.current = false;
      figure.mixer.addEventListener('finished', (event) => {
        if (event.action !== figure.actions.idle) playClip('idle');
      });
      const asked = first ? initialActionRef.current : (greetRef.current ? 'wave' : 'idle');
      const wanted = reducedRef.current ? 'idle' : asked;
      playClip(figure.actions[wanted] ? wanted : 'idle');
      // The first drawing prepares the shaders: done here, behind the picture, not in the middle of the fade.
      try { stage.draw(); } catch { /* a context lost just now: the loop finds out */ }
      setShownId(wantedId);
      setSlow(false);
      setModelState('ready');
      stage.wake();
    };

    const fail = () => {
      if (cancelled) return;
      clearTimeout(slowTimer);
      // The picked buddy cannot be shown in 3D; the last one must not stand in.
      release(shownRef.current);
      shownRef.current = null;
      setShownId(null);
      setModelState('failed');
    };

    if (url) {
      stage.loader.load(url, (gltf) => {
        let figure = null;
        try { figure = figureOf(gltf, wantedId); } catch { fail(); return; }
        show(figure);
      }, undefined, fail);
    } else {
      fail();
    }

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, [stage, wantedId, playClip]);

  const ready = modelState === 'ready' && shownId === wantedId && !lost;
  readyRef.current = ready;
  // The canvas shows once a model stands on it; a quick swap keeps the last
  // buddy until the next is ready. The wanted buddy's picture holds the stage
  // before the first model, during a slow swap and while the GPU is away.
  const canvasVisible = shownId !== null && !lost && !(slow && shownId !== wantedId);
  const showPicture = !glFailed && modelState !== 'failed' && !canvasVisible;

  const actionButton = (clip, label) => (
    <button
      type="button"
      className="vmx-buddy-action"
      onClick={() => playClip(clip)}
      disabled={!ready}
      aria-pressed={currentAction === clip}
    >
      {label}
    </button>
  );

  return (
    <div className="vmx-buddy-viewer">
      <div className="vmx-buddy-stage">
        {glFailed ? (
          <MascotStill mascot={character} note="อุปกรณ์นี้เปิดภาพ 3D ไม่ได้ จึงแสดงเป็นภาพนิ่งแทน" />
        ) : (
          <>
            {/* The canvas host holds only the canvas: React renders no
                children into it, so appending the canvas cannot fight React. */}
            <div
              ref={setHost}
              className="vmx-buddy-stage-canvas"
              data-mascot-canvas=""
              data-ready={canvasVisible ? '' : undefined}
              role="img"
              aria-label={character.alt}
              tabIndex={-1}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onDoubleClick={handleResetView}
              style={{ touchAction: 'pan-y' }}
            />

            <span className="vmx-buddy-pedestal" aria-hidden="true" data-hidden={showPicture ? undefined : ''} />
            <img
              key={character.src}
              className="vmx-buddy-stage-picture"
              src={character.src}
              alt=""
              aria-hidden="true"
              data-hidden={showPicture ? undefined : ''}
              decoding="async"
            />

            {modelState === 'failed' && (
              <div className="vmx-buddy-stage-fallback">
                <MascotStill mascot={character} note="โหลดโมเดล 3D ไม่สำเร็จ จึงแสดงเป็นภาพนิ่งแทน" />
              </div>
            )}

            {/* Only while there is a model to turn: not over the picture
                that stands in during loading or a lost GPU context. */}
            {canvasVisible && hint && !offFront && (
              <p className="vmx-buddy-hint" aria-hidden="true" data-hidden={acting ? '' : undefined}>
                {finePointer ? 'คลิกเพื่อทักทาย ลากเพื่อหมุน เลื่อนล้อเพื่อซูม' : 'แตะเพื่อทักทาย ลากเพื่อหมุน'}
              </p>
            )}

            {offFront && modelState !== 'failed' && (
              <button type="button" className="vmx-buddy-face" onClick={handleResetView}>
                กลับด้านหน้า
              </button>
            )}
          </>
        )}
      </div>

      {/* Two moves all buddies have, and one of its own. */}
      {!glFailed && modelState !== 'failed' && (
        <div className="vmx-buddy-actions">
          {actionButton('wave', 'โบกมือ')}
          {actionButton('celebrate', 'ดีใจ')}
          {actionButton('trick', NATURE[wantedId].trickTh)}
        </div>
      )}
    </div>
  );
}
