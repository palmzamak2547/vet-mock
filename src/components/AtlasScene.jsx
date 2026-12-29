import { useEffect, useRef } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadAtlasAsset } from '../lib/atlas-cache.js';
import { atlasBoxDistance, atlasCut, atlasFacing, atlasFitDistance, atlasMotionValue } from '../lib/atlas-workspace.js';
import { atlasIsTap } from '../lib/atlas.js';
import { MeshoptDecoder } from '../lib/squad/meshopt.js';
import { partTint } from '../data/atlas-tints.js';

// Each cut axis names the pair of sides the planes divide. 'z' keeps the
// legacy plane; the pose-verified specimens may also cut perpendicular to
// the other two display axes, flipping to peel the opposite side.
// How far the first frame of a motion moves the parts: one frame at 60 Hz.
const FIRST_FRAME_MS = 16;

/** Where the name of a part takes hold, the point of its surface nearest to its middle, and then a few points
 *  spread over that surface, which tell the names where the body is. */
function anchorsOf(position) {
  const middle = new T.Vector3(), point = new T.Vector3(), nearest = new T.Vector3();
  for (let i = 0; i < position.count; i += 1) middle.add(point.fromBufferAttribute(position, i));
  middle.divideScalar(position.count);
  let least = Infinity;
  for (let i = 0; i < position.count; i += 1) {
    const away = point.fromBufferAttribute(position, i).distanceToSquared(middle);
    if (away < least) { least = away; nearest.copy(point); }
  }
  const spread = Array.from({ length: 14 }, (_, i) => point.fromBufferAttribute(position, Math.floor(((i + .5) / 14) * position.count)).toArray());
  return [nearest.toArray(), ...spread];
}

// Comparison shares one WebGL context, with independently clipped viewports.
export default function AtlasScene({
  specimen,
  comparison,
  quality,
  selected,
  visibleIds,
  exploded,
  coloured,
  ghost,
  fading,
  dimOthers,
  cut,
  cutAxis,
  cutSide,
  command,
  onSelect,
  onMiss,
  onStatus,
  onExport,
  onSceneFrame,
}) {
  const host = useRef(null),
    leftPane = useRef(null),
    rightPane = useRef(null),
    // Where the model stands: the part of the stage no panel lies over (styles-atlas.css places it).
    clearing = useRef(null);
  const engine = useRef(null),
    latest = useRef(null),
    savedPose = useRef(null);
  latest.current = {
    selected,
    visibleIds,
    exploded,
    coloured,
    ghost,
    fading,
    dimOthers,
    cut,
    cutAxis,
    cutSide,
    command,
    onSelect,
    onMiss,
    onStatus,
    onExport,
    onSceneFrame,
  };
  // The renderer and the primary view live as long as the specimen, the
  // quality and the stage layout. Entering or leaving comparison changes the
  // layout (on a phone the panes stack and the stage grows from 320 to 600 px),
  // and WebKit never shows a WebGL canvas again once its drawing buffer is
  // resized after it has been on screen, so a new layout gets a new canvas.
  // Choosing another comparison keeps the layout: the next effect swaps only
  // the comparison view, and the primary model is not loaded again.
  const comparing = Boolean(comparison);
  useEffect(() => {
    const el = host.current;
    let disposed = false,
      departed = false,
      frame = 0,
      inView = true,
      lost = false,
      syncing = false,
      activeIndex = 0,
      // A rebuild (quality, specimen, retry) adopts the command already on
      // screen as done. Starting from null ran it again on load: after an
      // export, switching quality downloaded a second PNG. The initial reset
      // needs no command, since every load fits with reset below.
      lastCommand = latest.current.command;
    let displayedExplosion = latest.current.exploded,
      targetExplosion = displayedExplosion,
      lastMotionTime = performance.now();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // views[0] is the primary, views[1] the comparison while there is one;
    // states[i] is what the page is told about views[i].
    const views = [];
    const states = [];
    const emit = () => {
      if (!disposed && !departed)
        latest.current.onStatus({
          kind: lost || states[0].kind === 'error' ? 'error' : states[0].kind,
          message: lost ? 'การแสดงผล 3D หยุดชั่วคราว กดลองใหม่ได้' : states[0].message,
          views: states.map((state) => ({ ...state })),
        });
    };
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      states[0] = {
        kind: 'error',
        message: 'อุปกรณ์นี้เปิดภาพ 3D ไม่ได้ ดูภาพนิ่งกับรายชื่อชิ้นส่วนแทนได้',
      };
      emit();
      return undefined;
    }
    const pagehide = event => {
      // BFCache keeps this document alive; a real navigation does not.
      if (event.persisted) return;
      departed = true;
      for (const view of views) view.abort.abort();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    window.addEventListener('pagehide', pagehide);
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'detail' ? 2 : 1.5));
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.localClippingEnabled = true;
    function addView(data, index, pane) {
      const scene = new T.Scene();
      // The lamps hang on the camera, so whichever side is turned to the student is the lit one: a warm
      // key from the upper left, a low cool fill, and a rim from behind that draws the edge on the dark ground.
      scene.add(new T.HemisphereLight(0xffffff, 0x5b5148, 1.5));
      const camera = new T.PerspectiveCamera(30, 1, 0.01, 100);
      camera.position.set(0.5, 1.15, -4.1);
      for (const [colour, strength, ...at] of [[0xfff4e4, 2.6, -2.5, 3, 2], [0xdfeaff, 0.7, 3, -1, 2], [0xffffff, 1.7, 1.5, 3, -4]]) {
        const lamp = new T.DirectionalLight(colour, strength);
        lamp.position.set(...at);
        camera.add(lamp, lamp.target);
      }
      scene.add(camera);
      const controls = new OrbitControls(camera, pane);
      controls.enableDamping = true;
      controls.dampingFactor = 0.13;
      controls.minDistance = 0.2;
      controls.maxDistance = 16;
      const view = {
        data,
        index,
        scene,
        camera,
        controls,
        clipping: new T.Plane(new T.Vector3(0, 0, -1), 2),
        pane,
        model: null,
        span: null,
        anchors: {},
        meshes: [],
        cleanups: [],
        cameraMotion: null,
        fittedExplosion: targetExplosion,
        // Turned or moved by hand since it was last framed.
        handled: false,
        // The clearing the camera frames now, and the one it is on the way to.
        room: null,
        roomTo: null,
        abort: new AbortController(),
        timeout: 0,
        removed: false,
      };
      views[index] = view;
      states[index] = { kind: 'loading', progress: 0 };
      listen(view);
      return view;
    }
    function disposeView(view) {
      if (view.removed) return;
      view.removed = true;
      view.abort.abort();
      clearTimeout(view.timeout);
      view.cleanups.forEach((cleanup) => cleanup());
      view.controls.dispose();
      view.meshes.forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
    }
    function requestRender() {
      if (!disposed && !departed && !lost && !frame && inView && !document.hidden) frame = requestAnimationFrame(render);
    }
    function render() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (disposed || departed || lost || document.hidden || !inView) return;
      const now = performance.now();
      const elapsed = lastMotionTime === null ? FIRST_FRAME_MS : now - lastMotionTime;
      lastMotionTime = now;
      displayedExplosion = atlasMotionValue(displayedExplosion, targetExplosion, elapsed, reducedMotion.matches);
      placeParts(displayedExplosion);
      let moving = displayedExplosion !== targetExplosion;
      for (const view of views) {
        if (view.room && view.roomTo && view.room.some((value, i) => value !== view.roomTo[i])) {
          view.room = view.room.map((value, i) => atlasMotionValue(value, view.roomTo[i], elapsed, reducedMotion.matches));
          aim(view);
          if (!view.handled && !view.cameraMotion) fit(view);
          moving = true;
        }
        const motion = view.cameraMotion;
        if (!motion) continue;
        const progress = reducedMotion.matches ? 1 : Math.min(1, (now - motion.started) / 420);
        const eased = progress * progress * (3 - 2 * progress);
        view.controls.target.lerpVectors(motion.fromTarget, motion.target, eased);
        view.camera.position.setFromSpherical(new T.Spherical(...motion.from.map((value, i) => value + motion.by[i] * eased))).add(view.controls.target);
        if (progress === 1) view.cameraMotion = null;
        else moving = true;
      }
      views[activeIndex].controls.update();
      const rect = el.getBoundingClientRect();
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.setScissorTest(true);
      for (const view of views) {
        const pane = view.pane.getBoundingClientRect();
        if (pane.width < 1 || pane.height < 1) continue;
        const x = pane.left - rect.left,
          y = rect.bottom - pane.bottom;
        renderer.setViewport(x, y, pane.width, pane.height);
        renderer.setScissor(x, y, pane.width, pane.height);
        renderer.render(view.scene, view.camera);
      }
      sceneFrame();
      if (moving) requestRender();
    }
    function placeParts(amount) {
      for (const view of views) for (const mesh of view.meshes) {
        mesh.position.copy(mesh.userData.originalPosition)
          .addScaledVector(mesh.userData.explodeDirection, (amount / 100) * 1.2);
      }
    }
    // One per-render payload for the label overlay (fired at the end of
    // render() and after applyState, so a state-only change also refreshes the
    // labels without waiting for the scheduled frame). Plain numbers only —
    // the overlay does its own pure math. Anchors live in the model's display
    // space and reach the world through the same group matrix the meshes use;
    // labels hide while a per-mesh explode animation is running (design B-1).
    function sceneFrame() {
      if (!latest.current.onSceneFrame) return;
      const view = views[0];
      if (!view?.model || states[0].kind !== 'ready') {
        latest.current.onSceneFrame({ ready: false });
        return;
      }
      view.model.updateMatrixWorld(true);
      view.camera.updateMatrixWorld();
      view.camera.matrixWorldInverse.copy(view.camera.matrixWorld).invert();
      const viewProjection = new T.Matrix4().multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse);
      const pane = view.pane.getBoundingClientRect();
      const hostRect = el.getBoundingClientRect();
      latest.current.onSceneFrame({
        ready: true,
        worldMatrix: Array.from(view.model.matrixWorld.elements),
        viewProjection: Array.from(viewProjection.elements),
        pane: { left: pane.left - hostRect.left, top: pane.top - hostRect.top, width: pane.width, height: pane.height },
        room: view.room,
        anchors: view.anchors,
        clip: { normal: view.clipping.normal.toArray(), constant: view.clipping.constant },
      });
    }
    /** The clearing of a view, in pixels of its own pane: left, top, width, height. */
    function roomOf(view) {
      const pane = view.pane.getBoundingClientRect();
      const box = views.length === 1 ? clearing.current?.getBoundingClientRect() : null;
      return box?.width > 40 && box.height > 40
        ? [box.left - pane.left, box.top - pane.top, box.width, box.height]
        : [0, 0, Math.max(1, pane.width), Math.max(1, pane.height)];
    }
    /** The camera frames the clearing and still draws the whole pane, so the model runs on under the panels. */
    function aim(view) {
      const pane = view.pane.getBoundingClientRect();
      const [left, top, width, height] = view.room;
      view.camera.setViewOffset(width, height, -left, -top, Math.max(1, pane.width), Math.max(1, pane.height));
    }
    function copyPose(from) {
      syncing = true;
      for (const view of views) {
        if (view === from) continue;
        // Flush an old gesture before copying; only the active control damps.
        view.controls.enableDamping = false;
        view.controls.update();
        view.controls.enableDamping = true;
        view.camera.position.copy(from.camera.position);
        view.camera.quaternion.copy(from.camera.quaternion);
        view.controls.target.copy(from.controls.target);
      }
      syncing = false;
    }
    /** Take the camera from where it was to where it has just been put, round the model and never through it. */
    function glide(view, fromPosition, fromTarget) {
      const target = view.controls.target.clone();
      const [from, to] = [fromPosition.clone().sub(fromTarget), view.camera.position.clone().sub(target)].map((v) => new T.Spherical().setFromVector3(v));
      const turn = to.theta - from.theta;
      view.cameraMotion = {
        fromTarget, target, started: performance.now(), from: [from.radius, from.phi, from.theta],
        by: [to.radius - from.radius, to.phi - from.phi, Math.atan2(Math.sin(turn), Math.cos(turn))],
      };
      view.camera.position.copy(fromPosition);
      view.controls.target.copy(fromTarget);
    }
    /** Whether the chosen part lies on the side of a standing animal that `direction` does not show. */
    function behind(view, direction) {
      const chosen = view.meshes.find((mesh) => mesh.name === latest.current.selected);
      return Boolean(chosen && view.data.standing && views.length === 1)
        && atlasFacing(direction, chosen.name, new T.Box3().setFromObject(chosen), new T.Box3().setFromObject(view.model)) < 0;
    }
    function fit(view, selectionOnly = false, reset = false, smooth = false, facing = false) {
      if (!view.model) return;
      view.model.updateMatrixWorld(true);
      const box = new T.Box3();
      for (const mesh of view.meshes)
        if (mesh.visible && (!selectionOnly || mesh.name === latest.current.selected))
          box.expandByObject(mesh);
      if (box.isEmpty()) return;
      const sphere = box.getBoundingSphere(new T.Sphere());
      const direction = reset
        ? new T.Vector3(0.12, 0.28, -1).normalize()
        : view.camera.position.clone().sub(view.controls.target).normalize();
      if (facing && behind(view, direction)) {
        direction.z *= -1;
        smooth = !reset;
      }
      const fromPosition = view.camera.position.clone();
      const fromTarget = view.controls.target.clone();
      view.controls.target.copy(sphere.center);
      // One model fills the clearing from where it is seen. Two that turn together keep the distance that
      // holds at every turn, so neither runs into the other.
      const distance = views.length > 1
        ? atlasFitDistance(sphere.radius, view.camera.fov, view.camera.aspect)
        : Math.max(selectionOnly ? 0.5 : 0.2, atlasBoxDistance(box, sphere.center, direction, view.camera.fov, view.camera.aspect, selectionOnly ? 2.2 : 1.06));
      view.camera.position.copy(sphere.center).addScaledVector(direction, distance);
      view.fittedExplosion = targetExplosion;
      view.handled = selectionOnly;
      view.cameraMotion = null;
      if (smooth && !reducedMotion.matches) glide(view, fromPosition, fromTarget);
      syncing = true;
      view.controls.update();
      syncing = false;
    }
    function applyPose(view, pose) {
      view.camera.position.fromArray(pose.position);
      view.controls.target.fromArray(pose.target);
      syncing = true;
      view.controls.update();
      syncing = false;
    }
    // A clinic preset looks at the whole specimen from a named direction;
    // both panes take their own preset and animate together.
    function clinic(view, preset) {
      if (!view.model || !preset) return;
      view.model.updateMatrixWorld(true);
      const box = new T.Box3();
      for (const mesh of view.meshes) if (mesh.visible) box.expandByObject(mesh);
      if (box.isEmpty()) return;
      const sphere = box.getBoundingSphere(new T.Sphere());
      const direction = new T.Vector3(...preset.direction).normalize();
      const fromPosition = view.camera.position.clone();
      const fromTarget = view.controls.target.clone();
      view.controls.target.copy(sphere.center);
      view.camera.position.copy(sphere.center).addScaledVector(
        direction,
        views.length > 1
          ? atlasFitDistance(sphere.radius, view.camera.fov, view.camera.aspect) * 1.1
          : atlasBoxDistance(box, sphere.center, direction, view.camera.fov, view.camera.aspect),
      );
      view.fittedExplosion = targetExplosion;
      view.cameraMotion = null;
      if (!reducedMotion.matches) glide(view, fromPosition, fromTarget);
      syncing = true;
      view.controls.update();
      syncing = false;
    }
    // A quality change reloads both views; each gets back the camera it had.
    // A comparison that joins a primary already on screen takes the primary's
    // camera instead, because the two move together.
    function restorePose(view) {
      const saved = savedPose.current;
      const matches = saved?.id === specimen.id && saved?.compareId === views[1]?.data.id;
      if (view.index > 0 && states[0].kind === 'ready') copyPose(views[0]);
      else if (matches && saved.poses[view.index]) applyPose(view, saved.poses[view.index]);
    }
    const accent = new T.Color(),
      black = new T.Color(0);
    const readColours = () => accent.set(getComputedStyle(el).getPropertyValue('--clr-sage').trim());
    readColours();
    function exportView() {
      render();
      try {
        const viewData = views.map((view) => view.data);
        const output = document.createElement('canvas');
        output.width = Math.min(1920, Math.max(960, canvas.width));
        const imageHeight = Math.round((canvas.height * output.width) / canvas.width);
        output.height = imageHeight + 74 + viewData.length * 54;
        const ctx = output.getContext('2d'),
          style = getComputedStyle(el);
        ctx.fillStyle = getComputedStyle(el.parentElement).backgroundColor;
        ctx.fillRect(0, 0, output.width, imageHeight);
        ctx.drawImage(canvas, 0, 0, output.width, imageHeight);
        ctx.fillStyle = style.getPropertyValue('--clr-surface').trim();
        ctx.fillRect(0, imageHeight, output.width, output.height - imageHeight);
        ctx.fillStyle = style.getPropertyValue('--clr-ink').trim();
        const selectedPart = specimen.parts.find((part) => part.id === latest.current.selected);
        const selectionLabel = specimen.kind === 'segmented' && selectedPart ? `${selectedPart.en}, ` : '';
        ctx.font = '600 22px sans-serif';
        ctx.fillText(
          `VetMock Atlas: ${selectionLabel}${viewData.map((view) => view.titleEn).join(' / ')}`,
          20,
          imageHeight + 32,
          output.width - 40,
        );
        ctx.font = '14px sans-serif';
        viewData.forEach((view, index) => {
          const y = imageHeight + 56 + index * 54;
          ctx.fillText(`${view.titleEn}, ${view.authors}, ${view.license}`, 20, y, output.width - 40);
          ctx.fillText(view.sourceUrl, 20, y + 20, output.width - 40);
        });
        ctx.fillText(
          'Display sizes are normalised. Surface view only; not a diagnostic image.',
          20,
          output.height - 16,
          output.width - 40,
        );
        output.toBlob((blob) => {
          if (!disposed && !departed) latest.current.onExport?.(blob);
        }, 'image/png');
      } catch {
        latest.current.onExport?.(null);
      }
    }
    function applyState() {
      if (disposed || departed) return;
      const value = latest.current,
        visible = new Set(value.visibleIds);
      // A motion from rest starts with the first frame it draws. Timed from here, whatever kept the page busy
      // before that frame (the parts list, the first shaders) counted as motion, and on a cold start the
      // pieces were already apart in the first picture.
      if (targetExplosion !== value.exploded && displayedExplosion === targetExplosion) lastMotionTime = null;
      targetExplosion = value.exploded;
      if (reducedMotion.matches) displayedExplosion = targetExplosion;
      views.forEach((view, index) => {
        if (!view.model) return;
        const plane = atlasCut(view.span, value.cutAxis, value.cutSide === -1 ? -1 : 1, value.cut);
        view.clipping.normal.set(...plane.normal);
        // Uncut, the plane stands far off: the names beside the model ask it too.
        view.clipping.constant = value.cut > 0 ? plane.constant : 100;
        for (const mesh of view.meshes) {
          mesh.visible = index > 0 || visible.has(mesh.name);
          const segmented = view.data.kind === 'segmented';
          const isSelected = index === 0 && segmented && mesh.name === value.selected;
          const own = value.coloured && segmented ? mesh.userData.colour : mesh.userData.boneColour;
          mesh.material.color.copy(isSelected && !value.coloured ? accent : own);
          // The chosen part glows in its own colour and the rest step back, as under a lamp.
          if (index === 0 && value.dimOthers && !isSelected) mesh.material.color.multiplyScalar(0.5);
          mesh.material.emissive.copy(isSelected ? (value.coloured ? own : accent) : black);
          mesh.material.emissiveIntensity = isSelected ? 0.42 : 0;
          const left = index > 0 || !segmented || isSelected ? 1
            : value.fading?.ids.includes(mesh.name) ? value.fading.left : value.ghost ? 0.16 : 1;
          mesh.material.transparent = left < 1;
          mesh.material.opacity = left;
          mesh.material.depthWrite = left > 0.6;
          mesh.renderOrder = left < 1 ? 1 : 0;
          mesh.material.clippingPlanes = value.cut > 0 ? [view.clipping] : null;
        }
      });
      if (value.command !== lastCommand) {
        lastCommand = value.command;
        const kind = value.command?.kind;
        if (['fit', 'reset', 'focus', 'face'].includes(kind)) {
          // Fit the destination pose once, then animate without measuring every frame.
          placeParts(targetExplosion);
          views.forEach((view, index) => fit(view, kind === 'focus' && index === 0,
            kind === 'reset', view.fittedExplosion !== targetExplosion, kind === 'focus' || kind === 'face'));
          placeParts(displayedExplosion);
        }
        // A part picked by its name may lie on the far side: the camera goes there, and stays where it is otherwise.
        if (kind === 'show' && views[0].model && behind(views[0], views[0].camera.position.clone().sub(views[0].controls.target))) fit(views[0], false, false, true, true);
        if (kind === 'clinic') {
          placeParts(targetExplosion);
          views.forEach((view) => clinic(view, view.data.clinicViews?.find((item) => item.id === value.command.preset)));
          placeParts(displayedExplosion);
        }
        if (['left', 'right', 'up', 'down', 'zoom-in', 'zoom-out'].includes(kind)) {
          const view = views[0],
            offset = view.camera.position.clone().sub(view.controls.target);
          activeIndex = 0;
          if (kind.startsWith('zoom'))
            offset.setLength(T.MathUtils.clamp(offset.length() * (kind === 'zoom-in' ? 0.8 : 1.25), 0.2, 16));
          else
            offset.applyAxisAngle(
              kind === 'up' || kind === 'down' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0),
              ['left', 'up'].includes(kind) ? Math.PI / 8 : -Math.PI / 8,
            );
          view.camera.position.copy(view.controls.target).add(offset);
          syncing = true;
          view.controls.update();
          syncing = false;
          copyPose(view);
        }
        if (kind === 'export') exportView();
      }
      requestRender();
      sceneFrame();
    }
    function listen(view) {
      view.controls.addEventListener('start', () => {
        activeIndex = view.index;
        views.forEach((item) => { item.cameraMotion = null; item.handled = true; });
      });
      view.controls.addEventListener('change', () => {
        if (!syncing) copyPose(view);
        requestRender();
      });
      let start = null;
      const pointers = new Set(),
        ray = new T.Raycaster(),
        pointer = new T.Vector2();
      const down = (event) => {
        pointers.add(event.pointerId);
        start =
          pointers.size === 1 && event.button === 0
            ? {
                pointerId: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                moved: false,
                time: performance.now(),
              }
            : null;
      };
      const move = (event) => {
        if (start && Math.hypot(start.x - event.clientX, start.y - event.clientY) > 6) start.moved = true;
      };
      const up = (event) => {
        const tap =
          !start?.moved &&
          pointers.size === 1 &&
          performance.now() - (start?.time || 0) < 700 &&
          atlasIsTap(start, {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            button: event.button,
          });
        pointers.delete(event.pointerId);
        start = null;
        if (!tap || view.index !== 0 || !view.model || view.data.kind !== 'segmented') return;
        const rect = view.pane.getBoundingClientRect();
        pointer.set(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          (-(event.clientY - rect.top) / rect.height) * 2 + 1,
        );
        ray.setFromCamera(pointer, view.camera);
        const hit = ray
          .intersectObjects(
            view.meshes.filter((mesh) => mesh.visible),
            false,
          )
          // A layer on its way off lets the finger through once more than half of it is gone.
          .find((hit) => (latest.current.cut <= 0 || view.clipping.distanceToPoint(hit.point) >= 0)
            && !(latest.current.fading?.ids.includes(hit.object.name) && latest.current.fading.left < 0.5));
        if (hit) latest.current.onSelect(hit.object.name);
        else latest.current.onMiss?.();
      };
      const cancel = () => {
        pointers.clear();
        start = null;
      };
      view.pane.addEventListener('pointerdown', down);
      view.pane.addEventListener('pointermove', move);
      view.pane.addEventListener('pointerup', up);
      view.pane.addEventListener('pointercancel', cancel);
      view.pane.addEventListener('lostpointercapture', cancel);
      window.addEventListener('blur', cancel);
      view.cleanups.push(() => {
        view.pane.removeEventListener('pointerdown', down);
        view.pane.removeEventListener('pointermove', move);
        view.pane.removeEventListener('pointerup', up);
        view.pane.removeEventListener('pointercancel', cancel);
        view.pane.removeEventListener('lostpointercapture', cancel);
        window.removeEventListener('blur', cancel);
      });
    }
    // A comparison swap changes the views without the host changing size, so
    // this also runs then, not only on resize.
    function layout() {
      renderer.setSize(Math.max(1, el.clientWidth), Math.max(1, el.clientHeight), false);
      // A resize can interrupt separation. Frame the destination, not a
      // transient pose that the moving parts would immediately outgrow.
      placeParts(targetExplosion);
      for (const view of views) {
        view.room = view.roomTo = roomOf(view);
        aim(view);
        fit(view);
      }
      placeParts(displayedExplosion);
      requestRender();
    }
    async function loadView(view) {
      const { index } = view;
      const live = () => !disposed && !departed && !view.removed;
      let persisted = false;
      view.timeout = setTimeout(() => view.abort.abort(), 45000);
      try {
        const loaded = await loadAtlasAsset(view.data.profiles[quality], {
          signal: view.abort.signal,
          onProgress: (progress) => {
            if (!live()) return;
            states[index].progress = progress;
            emit();
          },
          onStored: (stored) => {
            persisted = stored;
            if (live() && states[index].kind === 'ready') {
              states[index].stored = stored;
              emit();
            }
          },
        });
        if (!live()) return;
        const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(loaded.bytes, '');
        const meshes = [];
        gltf.scene.traverse((mesh) => {
          if (mesh.isMesh) meshes.push(mesh);
        });
        if (!live()) {
          meshes.forEach((mesh) => {
            mesh.geometry.dispose();
            mesh.material.dispose();
          });
          return;
        }
        view.model = gltf.scene;
        view.meshes = meshes;
        const expected = view.data.parts.map((part) => part.id);
        if (
          meshes.length !== expected.length ||
          meshes.some((mesh) => !expected.includes(mesh.name)) ||
          new Set(meshes.map((mesh) => mesh.name)).size !== meshes.length
        )
          throw new Error('ชื่อชิ้นส่วนไม่ตรงกับข้อมูลต้นฉบับ');
        // Every animal stands the same way: its head to the right of the screen, its back up.
        view.model.rotation.set(...(view.data.turn || [0, 0, 0]).map(T.MathUtils.degToRad));
        const bounds = new T.Box3().setFromObject(view.model),
          sphere = bounds.getBoundingSphere(new T.Sphere());
        view.model.scale.setScalar(1 / sphere.radius);
        view.model.position.copy(sphere.center).multiplyScalar(-1 / sphere.radius);
        view.span = new T.Box3().setFromObject(view.model);
        for (const mesh of meshes) {
          mesh.geometry.computeBoundingBox();
          mesh.userData.originalPosition = mesh.position.clone();
          mesh.userData.explodeDirection = mesh.geometry.boundingBox
            .getCenter(new T.Vector3())
            .sub(sphere.center)
            .normalize();
          mesh.userData.colour = new T.Color(partTint(view.data.parts.find((part) => part.id === mesh.name)));
          mesh.userData.boneColour = new T.Color(0xe0d7c4);
          view.anchors[mesh.name] = anchorsOf(mesh.geometry.attributes.position);
          mesh.material.dispose();
          mesh.material = new T.MeshStandardMaterial({ roughness: 0.58, side: T.DoubleSide });
        }
        view.scene.add(view.model);
        applyState();
        fit(view, false, true, false, true);
        restorePose(view);
        states[index] = {
          kind: 'ready',
          progress: 100,
          cached: loaded.cached,
          stored: loaded.stored || persisted,
        };
        emit();
        requestRender();
      } catch (error) {
        if (!live()) return;
        states[index] = {
          kind: 'error',
          // Only a message written in Thai reaches the student; a browser,
          // GLTFLoader or validator error in English becomes the Thai line.
          message: view.abort.signal.aborted
            ? 'โหลดโมเดลนานเกินไป ลองใหม่เมื่ออินเทอร์เน็ตพร้อม'
            : /[฀-๿]/.test(error?.message || '')
              ? error.message
              : globalThis.navigator?.onLine === false
                ? 'ออฟไลน์อยู่ โมเดลนี้ยังไม่ได้เก็บไว้ในเครื่อง ลองใหม่เมื่ออินเทอร์เน็ตพร้อม'
                : 'เปิดโมเดลไม่ได้ ลองใหม่ได้',
        };
        emit();
      } finally {
        clearTimeout(view.timeout);
      }
    }
    const primary = addView(specimen, 0, leftPane.current);
    engine.current = {
      sync: applyState,
      // Returns the cleanup that takes the comparison back out.
      compare(data, pane) {
        if (disposed || !pane) return undefined;
        const view = addView(data, 1, pane);
        layout();
        emit();
        loadView(view);
        return () => {
          if (disposed || view.removed) return;
          disposeView(view);
          views.splice(views.indexOf(view), 1);
          states.length = views.length;
          activeIndex = 0;
          layout();
          emit();
        };
      },
    };
    const resize = new ResizeObserver(layout);
    resize.observe(el);
    // A panel that opens or closes moves the clearing: the model glides over and the canvas keeps its size.
    const shift = new ResizeObserver(() => {
      if (views.length !== 1 || !views[0].room) return;
      views[0].roomTo = roomOf(views[0]);
      lastMotionTime = null;
      requestRender();
    });
    if (clearing.current) shift.observe(clearing.current);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) requestRender();
    });
    observer.observe(el);
    const theme = new MutationObserver(() => {
      readColours();
      applyState();
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-palette', 'style'],
    });
    const visibility = () => {
      if (!document.hidden) requestRender();
    };
    document.addEventListener('visibilitychange', visibility);
    const contextLost = (event) => {
      event.preventDefault();
      lost = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      emit();
    };
    canvas.addEventListener('webglcontextlost', contextLost);
    emit();
    loadView(primary);
    return () => {
      savedPose.current = {
        id: specimen.id,
        compareId: views[1]?.data.id,
        poses: views.map((view) => ({
          position: view.camera.position.toArray(),
          target: view.controls.target.toArray(),
        })),
      };
      disposed = true;
      engine.current = null;
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      shift.disconnect();
      observer.disconnect();
      theme.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pagehide);
      canvas.removeEventListener('webglcontextlost', contextLost);
      for (const view of views) disposeView(view);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [specimen.id, quality, comparing]);
  // Keyed on everything the renderer effect is keyed on as well: when that
  // effect rebuilds, the comparison has to be added to the new renderer.
  useEffect(() => {
    if (!comparison) return undefined;
    return engine.current?.compare(comparison, rightPane.current);
  }, [specimen.id, quality, comparison?.id]);
  useEffect(() => {
    engine.current?.sync();
  }, [selected, visibleIds, exploded, coloured, ghost, fading?.ids, fading?.left, dimOthers, cut, cutAxis, cutSide, command]);
  return (
    <div className={`vmx-atlas-scene-host${comparison ? ' is-comparing' : ''}`} ref={host}>
      <div className="vmx-atlas-clearing" ref={clearing} aria-hidden="true" />
      <div
        className="vmx-atlas-interaction"
        ref={leftPane}
        role="img"
        tabIndex={0}
        aria-label={`โมเดล ${specimen.title} ลากหรือลูกศรเพื่อหมุน กางนิ้วหรือบวกและลบเพื่อซูม`}
      />
      {comparison && (
        <div
          className="vmx-atlas-interaction"
          ref={rightPane}
          role="img"
          tabIndex={0}
          aria-label={`โมเดลเปรียบเทียบ ${comparison.title} ใช้ลูกศรเพื่อหมุน`}
        />
      )}
    </div>
  );
}
