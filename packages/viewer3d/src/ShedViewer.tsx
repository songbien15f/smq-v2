'use client';

/**
 * A building, in three dimensions, ready to drop into any page.
 *
 * This is the pure half of what used to be `apps/client/.../Render3D.tsx`: it takes a
 * `DimensionedShed` and draws it. It knows nothing about the editor's store, its tabs or its
 * Tailwind — which is what lets the public Guest page use the same model as the staff editor
 * (plan G-f S7).
 *
 * ## The camera frames the building, not the origin
 *
 * The shed's coordinates start at a corner: `(0,0,0)` is the front-left floor point. Aiming at the
 * origin points the camera at one corner with the shed off to the side, so everything below is
 * derived from the building's centre (see `cameraFrameFor`).
 *
 * ## Rendering on demand
 *
 * `frameloop="demand"`: a still scene costs nothing. `OrbitControls` invalidates while it moves and
 * while its damping settles, so dragging still animates and parking the camera stops the GPU. A
 * continuously-redrawing canvas measured ~54 000 draw calls in two idle seconds; this is 0.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { DimensionedShed, FrameRowLayout } from '@sq/core/domain';
import {
  cameraFrameFor,
  FOV,
  GROUND_SIZE,
  CLOSE_ZOOM_MIN,
  POLAR_EPSILON,
  SHADOW_MAP_SIZE,
  viewFrameFor,
  type CameraFrame,
  type CameraView,
} from './camera';
import { Dimensions3D, DimensionLabels, type DimensionLabel } from './Dimensions3D';
import { Shed3D, type ViewMode } from './Shed3D';
import { StudioEnvironment } from './StudioEnvironment';
import { useContainerSize } from './useContainerSize';
import { DESKTOP_QUERY, useMediaQuery } from './useMediaQuery';

/** The controller drei's `OrbitControls` exposes through its ref (its own class, imported by drei). */
type OrbitControlsHandle = React.ComponentRef<typeof OrbitControls>;

/**
 * Point the camera at `frame`, and re-point it whenever the building changes size.
 *
 * Runs as an effect rather than through `<Canvas camera>` props because the frame depends on the
 * building, which arrives after mount and changes as a dimension is typed. The controls are updated
 * too: without that, "orbit" would swing around the old target and the building would slide out of
 * view.
 */
function FrameCamera({
  frame,
  controls,
}: {
  frame: CameraFrame;
  controls: React.RefObject<OrbitControlsHandle | null>;
}) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    camera.position.set(...frame.position);
    const target = new THREE.Vector3(...frame.target);
    camera.lookAt(target);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = FOV;
      camera.updateProjectionMatrix();
    }
    if (controls.current !== null) {
      controls.current.target.copy(target);
      controls.current.update();
    }
    invalidate();
  }, [camera, frame, controls, invalidate]);

  return null;
}

/**
 * The two lighting rigs. `studio` is the one the editor has always used and must stay byte-identical;
 * `daylight` is the Guest page's own rig, allowed because it is chosen by a prop the dealer never
 * passes.
 *
 * ## Why a second rig
 *
 * The home camera stands at +x, +z, and so did the key light, so both walls the guest could see were
 * sunlit — measured 03/12: their means differed by 4.6 while the customer's photograph differs by 40.
 * The RoomEnvironment was also at full intensity, filling every shaded face evenly. `daylight` puts the
 * key almost straight down the +x side (z slightly negative), so the right wall is sunlit and the back
 * wall is in shade, and it dims the environment and fill so that shade is real without going black.
 */
const LIGHTING = {
  studio: {
    environment: 1,
    hemisphere: 0.55,
    key: { x: 26, y: 34, z: 16, intensity: 2.4 },
    fill: { x: -22, y: 18, z: -14, intensity: 0.55 },
  },
  daylight: {
    environment: 0.3,
    hemisphere: 0.4,
    key: { x: 30, y: 30, z: -8, intensity: 3.1 },
    fill: { x: -28, y: 20, z: 10, intensity: 0.22 },
  },
} as const;

/**
 * A fixed camera, for the screenshot script only (`scripts/qa-guest-shots.mjs`).
 *
 * ## Why it is in the shipped bundle at all
 *
 * The bug it has to photograph is a few centimetres wide and only visible from a chosen angle: a rafter
 * end 300 mm past the wall, a downpipe 180 mm off it. Aiming OrbitControls by dragging a mouse cannot be
 * repeated exactly twice — before the fix and after it — so the coordinates have to be scriptable.
 *
 * ## Why it is harmless in production
 *
 * The whole effect is behind a `NODE_ENV` test, which the bundler replaces at build time, so the body is
 * dead code in a production build and `window.__sqQaCamera` is never defined. It sets nothing on the
 * scene: it moves the same camera and the same controls a drag would, then asks for one frame
 * (`frameloop="demand"` means nothing redraws on its own).
 *
 * Units are **metres**, the scene's own: x across the span (0 = outside face of the left wall), y up,
 * z along the length (0 = the front end).
 */
function QaCamera({ controls }: { controls: React.RefObject<OrbitControlsHandle | null> }) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return undefined;
    const host = window as unknown as {
      __sqQaCamera?: (position: [number, number, number], target: [number, number, number]) => void;
      __sqQaCameraRead?: () => { position: number[]; target: number[]; distance: number } | null;
    };
    host.__sqQaCamera = (position, target) => {
      camera.position.set(position[0], position[1], position[2]);
      const aim = new THREE.Vector3(target[0], target[1], target[2]);
      camera.lookAt(aim);
      if (camera instanceof THREE.PerspectiveCamera) camera.updateProjectionMatrix();
      if (controls.current !== null) {
        controls.current.target.copy(aim);
        controls.current.update();
      }
      invalidate();
    };
    // The reading side, so a script can tell where a wheel or a drag left the camera (18/12).
    host.__sqQaCameraRead = () => {
      const orbit = controls.current;
      if (orbit === null) return null;
      return {
        position: camera.position.toArray(),
        target: orbit.target.toArray(),
        distance: camera.position.distanceTo(orbit.target),
      };
    };
    return () => {
      delete host.__sqQaCamera;
      delete host.__sqQaCameraRead;
    };
  }, [camera, controls, invalidate]);

  return null;
}

/**
 * Ask for one frame when the *drawing* changes, not only when the camera moves.
 *
 * `frameloop="demand"` draws when something invalidates the scene. OrbitControls does that while it
 * moves, and the camera framing effect does it on a resize; a change of the thing being drawn
 * (Full → No roof, ribs on) does not always reach the renderer by itself, and the canvas then keeps
 * the old picture until the next drag. Measured 03/12: switching to No roof left the canvas
 * unchanged until the View mode menu was opened again. One invalidate on the token fixes it.
 */
function InvalidateOnViewChange({ token }: { token: string }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [token, invalidate]);
  return null;
}

export interface ShedViewerProps {
  /** The building, in millimetres. `withDimensions()` narrows a stored `ShedConfig` to this. */
  config: DimensionedShed;
  /** Hide the roof (and its trim) to look inside. Walls, frame and openings stay. */
  showRoof?: boolean;
  /**
   * What to draw: the whole shell, the roof lifted off, or the frame alone (`showCladding: false`).
   *
   * Optional, so the dealer — which passes `showRoof` — is unchanged. When it is absent the mode is
   * derived from `showRoof` exactly as before: `showRoof ? 'full' : 'no-roof'`.
   */
  viewMode?: ViewMode;
  /**
   * Where the camera looks: the three-quarter `home` view, one wall square on, or straight down.
   *
   * `home` is the default, so a caller that does not pass it gets today's camera. The four side views
   * use the **Guest** wall names (front = the gable end at `z = 0`).
   */
  cameraView?: CameraView;
  /**
   * Bumped every time a view command is chosen, so choosing the same wall again re-aims after a drag.
   * The camera itself is not React state, so a changing prop is how the request arrives.
   */
  cameraRequest?: number;
  /** Draw the four site dimensions (span, length, eave, ridge). Default `false`. */
  showDimensions?: boolean;
  /** How a millimetre value is written on a dimension label; defaults to `9.00 m`. */
  formatLength?: (mm: number) => string;
  /**
   * Purlin and girt rows from the last evaluation, or `null` before there is one.
   *
   * They come from the price book's span table, which a browser never sees, so before an evaluation
   * there is nothing honest to draw and no purlin appears. Columns and rafters are at the bay lines
   * either way.
   */
  frameRows?: FrameRowLayout | null;
  /**
   * Whether the frame has knee braces, when the caller knows.
   *
   * `null` (the default) means "no cut list here": the BOM assumes braces when it has no section
   * table, so the drawing does too. `false` draws the triangular brackets the brief of 02/12 shows.
   */
  kneeBrace?: boolean | null;
  /**
   * The end-wall columns as the BOM counted them, or `null` when the caller has no cut list — then
   * the temporary 4 000 mm spacing rule applies.
   */
  infill?: { count: number; decrement: number } | null;
  /**
   * Shadows, or `undefined` to decide from the screen: on for a desktop-sized viewport, off on a
   * phone, which then neither pays for the shadow pass nor allocates the map.
   */
  shadows?: boolean;
  /** Bumped by a "Reset view" button: returns the camera to its framing position. */
  resetView?: number;
  /**
   * Guest: draw the walls as folded sheet (ribs in the geometry). Default false, which is exactly
   * the old drawing — the dealer never passes it.
   */
  ribbedWalls?: boolean;
  /**
   * Guest: allow the orbit down to `CLOSE_ZOOM_MIN` (0.3 m), zoom at the cursor, and orbit below the ground to look up
   * at the building from underneath (17/12). Default false keeps the editor's limits exactly as they
   * were: the eye stops at the ground.
   */
  closeZoom?: boolean;
  /** Canvas aspect ratio is inferred from the container; this is the fallback before it is measured. */
  fallbackAspect?: number;
  /** Class for the wrapper element. The caller owns sizing; the canvas fills it. */
  className?: string;
  /**
   * Which lights to use. `studio` (default) is the editor's rig, unchanged to the byte; `daylight` is
   * the Guest page's, with a side key so one visible wall is in shade.
   */
  lighting?: 'studio' | 'daylight';
}

export function ShedViewer({
  config,
  showRoof = true,
  viewMode,
  cameraView = 'home',
  cameraRequest = 0,
  showDimensions = false,
  formatLength = (mm: number) => `${(mm / 1000).toFixed(2)} m`,
  frameRows = null,
  kneeBrace = null,
  infill = null,
  ribbedWalls = false,
  closeZoom = false,
  shadows,
  resetView = 0,
  fallbackAspect = 1,
  className,
  lighting = 'studio',
}: ShedViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  /*
   * Dimension labels: the anchor is projected inside the canvas each frame and the pill is drawn in
   * this DOM layer. `Html` was the plan's first choice and was replaced — see `Dimensions3D` — because
   * it unmounted its own React root mid-render and threw, which this layout avoids entirely.
   *
   * The pills are written to directly through `refs`, not through state: a drag moves them every
   * frame, and a state update would re-render the whole viewer (and its Canvas) at 60 fps for a
   * half-pixel change. `texts` is the only part that is state — it changes when the building does.
   */
  const labelRefs = useRef(new Map<string, HTMLSpanElement>());
  const lastLabels = useRef<DimensionLabel[]>([]);
  const [dimensionTexts, setDimensionTexts] = useState<{ id: string; text: string }[]>([]);
  const size = useContainerSize(containerRef);
  /*
   * Shadows are a desktop affordance: a phone then neither pays for the shadow pass nor allocates
   * the map. `useMediaQuery` answers `false` on the server, so hydration matches. It is called
   * unconditionally and only *used* when the caller passes no explicit answer — a hook behind `??`
   * would run on some renders and not others.
   */
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const shadowsEnabled = shadows ?? desktop;

  /*
   * The frame is memoised on the three dimensions **and the canvas aspect**: a new object per render
   * would re-aim the camera on every keystroke elsewhere on the screen and fight the person's own
   * orbiting, but a narrow pane needs a different distance from a wide one for the same building.
   */
  const aspect = size.height > 0 ? size.width / size.height : fallbackAspect;
  const frame = useMemo(
    () => viewFrameFor(config, cameraView, aspect),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the numbers are the object
    [config.span, config.length, config.height, config.roofPitchDeg, config.structureType, cameraView, aspect],
  );
  /*
   * Orbit limits follow the framing distance as well as the building: a top view or a long wall can
   * need the camera further away than `extent × 4`, and being unable to zoom out to where the view
   * already sits would fight the person.
   */
  const framingDistance = Math.hypot(
    frame.position[0] - frame.target[0],
    frame.position[1] - frame.target[1],
    frame.position[2] - frame.target[2],
  );
  const maxDistance = Math.max(frame.extent * 4, framingDistance * 1.2);

  /**
   * Keep the close orbit's aim at or above the floor, so zooming at the cursor never drifts the
   * target underground. The eye itself may go below the ground (17/12: the guest asked to look up
   * from underneath; the ground plane is single-sided, so from below it does not hide the building).
   * Runs only when `closeZoom` is on; `changed` guards against update() recursing.
   */
  const clampCamera = () => {
    const controls = controlsRef.current;
    if (controls === null) return;
    let changed = false;
    if (controls.target.y < 0) {
      controls.target.y = 0;
      changed = true;
    }
    if (changed) controls.update();
  };

  /** Place the projected labels; runs inside R3F's frame loop, see `DimensionLabels`. */
  const placeLabels = (labels: DimensionLabel[]) => {
    lastLabels.current = labels;
    setDimensionTexts((current) => {
      const changed =
        current.length !== labels.length ||
        labels.some((label, index) => current[index]?.id !== label.id || current[index]?.text !== label.text);
      return changed ? labels.map(({ id, text }) => ({ id, text })) : current;
    });
    for (const label of labels) {
      const el = labelRefs.current.get(label.id);
      if (el === undefined) continue;
      el.style.display = label.visible ? '' : 'none';
      el.style.left = `${label.x}px`;
      el.style.top = `${label.y}px`;
    }
  };

  /*
   * The first projection happens before the pills exist (the frame loop runs before React has
   * rendered the layer), so once they do, write the last known positions into them. Without this the
   * labels would sit in the corner until the first drag.
   */
  useEffect(() => {
    if (!showDimensions) return;
    for (const label of lastLabels.current) {
      const el = labelRefs.current.get(label.id);
      if (el === undefined) continue;
      el.style.display = label.visible ? '' : 'none';
      el.style.left = `${label.x}px`;
      el.style.top = `${label.y}px`;
    }
  }, [dimensionTexts, showDimensions]);

  const spanM = config.span / 1000;
  const lengthM = config.length / 1000;
  const heightM = config.height / 1000;
  const centre: [number, number, number] = [spanM / 2, 0, lengthM / 2];
  const rig = LIGHTING[lighting];
  const shadowHalf = frame.extent / 2 + 6;

  return (
    /*
     * No `position` inline: the Guest page pins this wrapper with `.g-stage-3d > div`
     * (`position: absolute; inset: 0`), and an inline `relative` overrode it and collapsed the
     * canvas to its 150 px default (measured 2026-12-02). The dealer positions it from its own CSS.
     * The dimension-label layer is absolute against whichever of the two applies; it only exists on
     * the Guest page, where the wrapper is already positioned.
     */
    <div ref={containerRef} className={className} style={{ width: '100%', height: '100%' }}>
      <Canvas
        shadows={shadowsEnabled}
        dpr={[1, 2]}
        frameloop="demand"
        gl={{
          antialias: true,
          /*
           * Physical tone mapping and antialiasing: the difference between a diagram and a picture.
           * `ACESFilmic` keeps a bright sheet from clipping to flat white, which is what makes painted
           * steel read as steel rather than as a coloured shape.
           */
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        camera={{ position: frame.position, fov: FOV, near: closeZoom ? 0.05 : 0.5, far: 600 }}
      >
        <color attach="background" args={['#eef2f5']} />

        {/* Generated in the browser — no HDR file, no CDN call. Metals need something to reflect. */}
        <StudioEnvironment intensity={rig.environment} />

        <hemisphereLight args={['#dcefff', '#b7a992', rig.hemisphere]} />
        <directionalLight
          castShadow={shadowsEnabled}
          position={[centre[0] + rig.key.x, rig.key.y, centre[2] + rig.key.z]}
          intensity={rig.key.intensity}
          shadow-mapSize-width={SHADOW_MAP_SIZE}
          shadow-mapSize-height={SHADOW_MAP_SIZE}
          /*
           * Sized to the building. Three's default orthographic shadow camera is ±5 m, so a 24 m shed
           * had most of itself outside the frustum and its shadow broke into blocks.
           */
          shadow-camera-left={-shadowHalf}
          shadow-camera-right={shadowHalf}
          shadow-camera-top={shadowHalf}
          shadow-camera-bottom={-shadowHalf}
          shadow-camera-near={1}
          shadow-camera-far={shadowHalf * 4 + 40}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />
        <directionalLight
          position={[centre[0] + rig.fill.x, rig.fill.y, centre[2] + rig.fill.z]}
          intensity={rig.fill.intensity}
          color="#dbe7f0"
        />

        {/*
          Ground and grid under the building, not under the origin. A plane at (0,0,0) sits in the
          building's corner and runs off in one direction, which reads as a tilted error.
        */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centre[0], -0.1, centre[2]]} receiveShadow={shadowsEnabled}>
          <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
          <meshStandardMaterial color="#bdb7ab" roughness={1} metalness={0} />
        </mesh>
        <gridHelper
          args={[frame.extent * 3, Math.max(12, Math.round((frame.extent * 3) / 2)), '#a9a396', '#cfc9bd']}
          position={[centre[0], -0.098, centre[2]]}
        />

        <Shed3D
          config={config}
          showRoof={showRoof}
          viewMode={viewMode}
          frameRows={frameRows}
          kneeBrace={kneeBrace}
          infill={infill}
          ribbedWalls={ribbedWalls}
        />

        {showDimensions ? <Dimensions3D config={config} /> : null}
        {showDimensions ? (
          <DimensionLabels config={config} formatLength={formatLength} onMove={placeLabels} />
        ) : null}

        {/*
          `resetView` is in the key, so pressing it re-mounts the framing component and re-aims the
          camera even when the building has not changed. The camera is not React state — OrbitControls
          writes straight to it every frame — so a prop is how a "go home" request has to arrive.
        */}
        <FrameCamera
          key={`${resetView}:${cameraRequest}:${cameraView}`}
          frame={frame}
          controls={controlsRef}
        />
        <InvalidateOnViewChange
          token={`${viewMode ?? ''}:${showRoof ? 1 : 0}:${ribbedWalls ? 1 : 0}:${closeZoom ? 1 : 0}:${lighting}`}
        />
        <QaCamera controls={controlsRef} />
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          target={frame.target}
          minDistance={closeZoom ? CLOSE_ZOOM_MIN : Math.max(4, frame.extent * 0.35)}
          maxDistance={maxDistance}
          zoomToCursor={closeZoom}
          onChange={closeZoom ? clampCamera : undefined}
          maxPolarAngle={closeZoom ? Math.PI - POLAR_EPSILON : Math.PI / 2 - POLAR_EPSILON}
        />
      </Canvas>

      {/*
        The labels' own layer: above the canvas, transparent to the pointer so a drag still orbits,
        and at `z-index: 10` — the Guest toolbar's menus sit at 40, so a menu opened over a label
        covers it rather than the other way round.
      */}
      {showDimensions ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 10,
            overflow: 'hidden',
          }}
        >
          {dimensionTexts.map((label) => (
              <span
                key={label.id}
                ref={(el) => {
                  if (el === null) labelRefs.current.delete(label.id);
                  else labelRefs.current.set(label.id, el);
                }}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  transform: 'translate(-50%, -50%)',
                  background: '#ffffff',
                  color: '#071832',
                  border: '1px solid #071832',
                  borderRadius: 999,
                  padding: '3px 9px',
                  fontSize: 12,
                  lineHeight: 1.25,
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 1px 3px rgba(7, 24, 50, 0.18)',
                }}
              >
                {label.text}
              </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* Re-exported so a caller that wants a different layout can read the same numbers. */
export { cameraFrameFor, viewFrameFor } from './camera';
export type { CameraFrame, CameraView } from './camera';
export type { ViewMode } from './Shed3D';
export { Shed3D } from './Shed3D';
export { AnyPart } from './PartMesh';
export { useContainerSize } from './useContainerSize';
export { useMediaQuery, DESKTOP_QUERY } from './useMediaQuery';
