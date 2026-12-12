'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  configFromGuestDesign,
  previewFrameRows,
  withDimensions,
  type GuestBuildingTypeSpec,
  type GuestDesignInput,
} from '@sq/core/domain';
import type { CameraView, ViewMode } from '@sq/viewer3d';
import { metresLabel } from '../designOps';
import { closeTools, openTools, usePanels } from '../panels';
import { DesignCheckChip } from './DesignCheckChip';
import { GuestPlan } from './GuestPlan';
import { StageAlert } from './StageAlert';
import { StageMenu } from './StageMenu';
import {
  IconChevronLeft,
  IconChevronRight,
  IconElevationFacing,
  IconFrame,
  IconFullscreen,
  IconFullscreenExit,
  IconLayers,
  IconList,
  IconNoOptions,
  IconNoRoof,
  IconNoWall,
  IconPlanTop,
  IconRestart,
  IconRuler,
} from './icons';

type View = '2d' | '3d';

/** `short` is what the tab shows (05/12, a compact toolbar); `label` stays its accessible name. */
const VIEWS: { id: View; label: string; short: string }[] = [
  { id: '2d', label: '2D plan', short: '2D' },
  { id: '3d', label: '3D model', short: '3D' },
];

/** What the model draws. The labels are the menu's own; `id` is the viewer's `ViewMode`. */
const VIEW_MODES: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
  { id: 'full', label: 'Full', icon: <IconLayers /> },
  { id: 'no-roof', label: 'No roof', icon: <IconNoRoof /> },
  { id: 'no-wall', label: 'No wall', icon: <IconNoWall /> },
  { id: 'no-options', label: 'No options', icon: <IconNoOptions /> },
  { id: 'frame', label: 'Frame', icon: <IconFrame /> },
];

/**
 * The camera commands, in the order the plan lists them. `id` is the viewer's `CameraView`; the labels
 * use the **Guest** wall names, which are the ones the 2D plan shows (front = the wall along the plan's
 * top edge, at `z = 0`; left = the wall down its left edge, at `x = 0`).
 */
const ELEVATIONS: { id: Exclude<CameraView, 'home'>; label: string; icon: React.ReactNode }[] = [
  { id: 'front', label: 'Front', icon: <IconElevationFacing side="front" /> },
  { id: 'left', label: 'Left', icon: <IconElevationFacing side="left" /> },
  { id: 'back', label: 'Back', icon: <IconElevationFacing side="back" /> },
  { id: 'right', label: 'Right', icon: <IconElevationFacing side="right" /> },
  { id: 'top', label: 'Plan (top)', icon: <IconPlanTop /> },
];

/**
 * The 3D model, loaded only when a 3D tab is actually opened.
 *
 * `ssr: false` and a dynamic import because three.js is the largest dependency this page can pull:
 * a visitor who only reads the page and presses Send should not download it. `@sq/viewer3d` is the
 * same renderer the staff editor uses (plan G-f S7), so the guest sees exactly the model an
 * estimator sees.
 */
const ShedViewer = dynamic(() => import('@sq/viewer3d').then((m) => m.ShedViewer), {
  ssr: false,
  loading: () => <p className="g-stage-3d-loading">Loading the model…</p>,
});

/** True when this browser can actually create a WebGL context. */
function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return (
      canvas.getContext('webgl2') !== null ||
      canvas.getContext('webgl') !== null ||
      canvas.getContext('experimental-webgl') !== null
    );
  } catch {
    return false;
  }
}

/**
 * Step ②'s stage: the 2D plan or the 3D model, and a row of chips that sum the design up.
 *
 * ## The 3D toolbar
 *
 * Two view tabs, then four 3D controls that read left to right the way a person inspects a building:
 *
 *   - **View mode** — Full, No roof (the roof and its trim lifted off), Frame (walls, roof, doors and
 *     trim gone; slab, columns, rafters, braces, mullions, purlins, girts and bracing left).
 *   - **Elevations** — Front, Left, Back, Right, Plan (top). A camera command, not a mode: it points
 *     the camera at that wall and the guest is free to orbit again afterwards, which is why the menu
 *     carries no tick.
 *   - **Dimensions** — a toggle that draws span, length, eave and ridge on the model.
 *   - **Reset view** — back to the opening three-quarter view, keeping the view mode and dimensions.
 *
 * Since 05/12 the four are **icons only** (the word is in `aria-label` and in `title`, so it is still
 * named for a screen reader and shown on hover), the tabs read "2D" / "3D", and a last chevron button
 * folds the four away so only the tabs are left over the model. Folded is a state here, not a
 * preference: it lasts while the page is open.
 *
 * **Full screen** (05/12) is not in the toolbar: it is its own button at the stage's top-right corner,
 * on both tabs. It puts the whole workspace — rail, tools card, stage and assistant — on the screen with
 * the Fullscreen API, and the same button (or Esc) leaves it. It is not drawn where the browser cannot
 * do it (`document.fullscreenEnabled` is false, as on an iPhone).
 *
 * The four and the fold button sit in `.g-stage-tools` and keep their place (hidden) on the 2D tab, so
 * the toolbar does not move when the visitor switches views; the chosen view mode and the dimensions
 * survive the switch because they are state here rather than in the viewer.
 *
 * ## 3D is the default tab when the machine supports it (plan S8)
 *
 * The camera and the plan show the same building, so the model is the honest default. A browser
 * without WebGL gets the 2D tab — which is a complete drawing, not a degraded one — plus one line
 * saying why, rather than a blank canvas.
 *
 * ## One state, two views
 *
 * `configFromGuestDesign` is memoised on the *design*, so any control on the left, or a drag on the
 * plan, rebuilds the model from the same numbers the summary and the 2D view read. The 3D view has no
 * store of its own and no way to disagree with the quote.
 *
 * ## Reduced motion
 *
 * Nothing spins. The model only moves when a person drags it, and `ShedViewer`'s `frameloop="demand"`
 * means a still picture costs no frames at all. An Elevations choice jumps the camera with no tween.
 */
export function Stage({ design, type }: { design: GuestDesignInput; type: GuestBuildingTypeSpec }) {
  /*
   * The first render happens on the server, where there is no canvas to probe, so the opening view is
   * the 2D plan; the effect then switches to 3D once it knows WebGL works. Starting from '3d' would
   * hydrate into a canvas that cannot exist yet.
   */
  const [view, setView] = useState<View>('2d');
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('full');
  const [cameraView, setCameraView] = useState<CameraView>('home');
  /** Bumped by every view command, so choosing the same wall again re-aims after a drag. */
  const [cameraRequest, setCameraRequest] = useState(0);
  const [showDims, setShowDims] = useState(false);
  /** Only one menu is open at a time; `null` is both closed. */
  const [menu, setMenu] = useState<'view' | 'elevations' | null>(null);
  /** The 3D controls folded away behind the chevron, leaving only the two tabs. */
  const [folded, setFolded] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const fullBtn = useRef<HTMLButtonElement | null>(null);
  /** `null` until mounted: the server cannot know whether the browser allows full screen. */
  const [canFull, setCanFull] = useState<boolean | null>(null);
  const [isFull, setIsFull] = useState(false);
  const bp = usePanels((s) => s.bp);
  const leftOpen = usePanels((s) => s.leftOpen);

  /* Follows the browser, so Esc or the browser's own control also flips the button back. */
  useEffect(() => {
    setCanFull(document.fullscreenEnabled === true);
    const sync = () => setIsFull(document.fullscreenElement !== null);
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement !== null) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    // The workspace, not the stage alone: the tools and the assistant stay reachable in full screen.
    const target = fullBtn.current?.closest<HTMLElement>('.g-design') ?? null;
    void target?.requestFullscreen().catch(() => undefined);
  };

  useEffect(() => {
    const ok = webglAvailable();
    setWebgl(ok);
    if (ok) setView('3d');
  }, []);

  /** Model numbers, rebuilt only when the design changes — not on every render of this component. */
  const config = useMemo(() => withDimensions(configFromGuestDesign(design, type)), [design, type]);
  /*
   * Purlin and girt rows for the drawing (04/12). The Guest page has no evaluation, so it uses the
   * display-only rule in `@sq/core`; keyed on the four numbers it reads, because a new object on every
   * render would make the viewer rebuild the whole scene (`Shed3D.tsx`).
   */
  const span = config?.span;
  const wallHeight = config?.height;
  const pitch = config?.roofPitchDeg;
  const structure = config?.structureType;
  const frameRows = useMemo(
    () =>
      span === undefined || wallHeight === undefined || pitch === undefined || structure === undefined
        ? null
        : previewFrameRows({ span, height: wallHeight, roofPitchDeg: pitch, structureType: structure }),
    [span, wallHeight, pitch, structure],
  );

  const toolsOn = view === '3d' && config !== null;

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = VIEWS.length;
    const next =
      e.key === 'ArrowRight'
        ? (i + 1) % n
        : e.key === 'ArrowLeft'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    setView(VIEWS[next]!.id);
    tabs.current[next]?.focus();
  };

  /** An Elevations choice: point the camera, and let a second choice of the same wall re-aim. */
  const goTo = (id: string) => {
    setCameraView(id as CameraView);
    setCameraRequest((n) => n + 1);
  };

  return (
    <div className="g-stage">
      <div className="g-stage-tabs" role="tablist" aria-label="View">
        {VIEWS.map((v, i) => (
          <button
            key={v.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`g-view-${v.id}`}
            aria-selected={view === v.id}
            aria-controls={`g-view-${v.id}-panel`}
            tabIndex={view === v.id ? 0 : -1}
            className="g-stage-tab"
            onClick={() => setView(v.id)}
            onKeyDown={(e) => onKey(e, i)}
            aria-label={v.label}
            title={v.label}
          >
            {v.short}
          </button>
        ))}
        {/*
          The 3D controls hold their place on the 2D tab. They used to be removed, which moved the
          toolbar a row every time the visitor switched view (E6, 2026-11-24); `visibility: hidden`
          keeps the space and still takes them out of the tab order and the a11y tree, because they do
          nothing to a plan.
        */}
        <div
          className={`g-stage-tools${toolsOn ? '' : ' g-stage-tools-off'}`}
          aria-hidden={toolsOn ? undefined : true}
        >
          <div id="g-stage-tools-list" className="g-stage-tools-list" hidden={folded}>
          <StageMenu
            label="View mode"
            icon={<IconLayers />}
            items={VIEW_MODES}
            kind="radio"
            checkedId={viewMode}
            onSelect={(id) => setViewMode(id as ViewMode)}
            open={menu === 'view'}
            onOpenChange={(open) => setMenu(open ? 'view' : null)}
          />
          <StageMenu
            label="Elevations"
            icon={<IconElevationFacing side="front" />}
            items={ELEVATIONS}
            kind="command"
            onSelect={goTo}
            open={menu === 'elevations'}
            onOpenChange={(open) => setMenu(open ? 'elevations' : null)}
          />
          {/*
            `aria-pressed` is the state of the button's **action**: pressed means the dimensions are
            drawn. The label stays fixed, which is what a toggle should do.
          */}
          <button
            type="button"
            className="g-stage-btn"
            aria-label="Dimensions"
            title="Dimensions"
            aria-pressed={showDims}
            disabled={!toolsOn}
            onClick={() => setShowDims((on) => !on)}
          >
            <IconRuler />
          </button>
          <button
            type="button"
            className="g-stage-btn"
            aria-label="Reset view"
            title="Reset view"
            disabled={!toolsOn}
            onClick={() => {
              setCameraView('home');
              setCameraRequest((n) => n + 1);
            }}
          >
            <IconRestart />
          </button>
          </div>
          <button
            type="button"
            id="g-stage-collapse"
            className="g-stage-btn g-stage-fold"
            aria-label={folded ? 'Show 3D tools' : 'Hide 3D tools'}
            title={folded ? 'Show 3D tools' : 'Hide 3D tools'}
            aria-expanded={!folded}
            aria-controls="g-stage-tools-list"
            disabled={!toolsOn}
            onClick={() => {
              setMenu(null);
              setFolded((f) => !f);
            }}
          >
            {folded ? <IconChevronRight /> : <IconChevronLeft />}
          </button>
        </div>

        {/*
          "Tools" only exists on a phone, where the tools are a drawer with no rail to reopen them.
          The assistant has one way in at every width: the "AI Assistant" dock, bottom-right.
        */}
        {bp === 'phone' ? (
          <button
            type="button"
            id="g-tools-btn"
            className="g-stage-btn"
            aria-label={leftOpen ? 'Hide tools panel' : 'Show tools panel'}
            aria-expanded={leftOpen}
            aria-controls="g-tools"
            onClick={() => (leftOpen ? closeTools() : openTools())}
          >
            <IconList />
            Tools
          </button>
        ) : null}
      </div>

      <div
        className="g-stage-view"
        role="tabpanel"
        id={`g-view-${view}-panel`}
        aria-labelledby={`g-view-${view}`}
        /* A drag on the model must orbit it, not scroll the page underneath. */
        style={view === '3d' ? { touchAction: 'none' } : undefined}
      >
        {view === '2d' ? (
          <GuestPlan design={design} type={type} />
        ) : config === null ? (
          <p className="g-hint">
            The model appears once the size is within the building&rsquo;s range — the 2D plan shows what is wrong.
          </p>
        ) : (
          <div className="g-stage-3d">
            <ShedViewer
              config={config}
              viewMode={viewMode}
              cameraView={cameraView}
              cameraRequest={cameraRequest}
              showDimensions={showDims}
              formatLength={metresLabel}
              /* Guest-only drawing: folded-sheet walls and the close orbit (planned 03/12). */
              ribbedWalls
              closeZoom
              lighting="daylight"
              /*
                The guest's own answer about knee braces is the only signal this page has: there is no
                cut list here. "No knee brace – if possible" therefore draws the triangular brackets,
                which is what the visitor asked for; the estimator can still install them, and the
                bill does (`docs/KNOWN-DEVIATIONS.md`).
              */
              kneeBrace={design.building.kneeBrace === 'standard'}
              frameRows={frameRows}
            />
          </div>
        )}
        {/* Full screen: its own corner, top-right of the view, on both tabs (05/12). */}
        {canFull === true ? (
          <button
            ref={fullBtn}
            type="button"
            className="g-stage-btn g-stage-full"
            aria-label={isFull ? 'Exit full screen' : 'Full screen'}
            title={isFull ? 'Exit full screen (Esc)' : 'Full screen'}
            onClick={toggleFull}
          >
            {isFull ? <IconFullscreenExit /> : <IconFullscreen />}
          </button>
        ) : null}
      </div>

      {webgl === false ? (
        <p className="g-hint g-stage-3d-note">This browser cannot show the 3D model, so the plan is shown instead.</p>
      ) : null}

      {/*
        The design check alone on the stage's bottom edge (05/12). Ridge, bays, colours and wind were
        here too; they took a row of the model's room and repeat the "Design summary" popover in the
        top bar, so they went to give the 2D/3D view the space.
      */}
      {/* The chip, then the one-line alert for a refused change or the design's first problem. */}
      <div className="g-stage-foot">
        <ul className="g-stage-chips" aria-label="Design check">
          <DesignCheckChip design={design} type={type} />
        </ul>
        <StageAlert design={design} type={type} />
      </div>
    </div>
  );
}
