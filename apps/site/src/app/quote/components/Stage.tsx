'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  configFromGuestDesign,
  previewFrameRows,
  previewKneeBrace,
  withDimensions,
  type GuestBuildingTypeSpec,
  type GuestDesignInput,
} from '@sq/core/domain';
import type { CameraView, ViewMode } from '@sq/viewer3d';
import { metresLabel } from '../designOps';
import { LANDSCAPE_APP_QUERY, closeTools, openTools, setSheetHidden, usePanels } from '../panels';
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
  IconPanelRight,
  IconNoRoof,
  IconNoWall,
  IconPlanTop,
  IconRestart,
  IconRuler,
} from './icons';

/** The prefixed Fullscreen API of older (iPad) Safari; the standard one is in the DOM typings. */
type WebkitDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => void };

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
 * Wide enough for the ten choices in one row; narrower keeps the two drop-downs (14/12). The same
 * 1024 px line as the phone layout (`panels.ts`): on a tablet the ten icons were spread across the
 * whole toolbar, so small screens get the grouped drop-downs (16/12).
 */
const ROW_QUERY = '(min-width: 1024px)';
/** How long a hover-opened thing waits after the pointer leaves, so crossing a gap does not close it. */
const HOVER_CLOSE_MS = 220;

/** A row of icon buttons for one toolbar group. `pressedId` marks a choice; commands pass none. */
function StageButtonGroup({
  label,
  items,
  pressedId,
  disabled,
  onSelect,
}: {
  label: string;
  items: { id: string; label: string; icon: React.ReactNode }[];
  pressedId?: string;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="g-stage-seg" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="g-stage-btn"
          aria-label={item.label}
          /* A quick tooltip (CSS, `data-tip`) instead of `title`, whose ~1 s delay hides what an icon is. */
          data-tip={item.label}
          aria-pressed={pressedId === undefined ? undefined : pressedId === item.id}
          disabled={disabled}
          onClick={() => onSelect(item.id)}
        >
          {item.icon}
        </button>
      ))}
    </div>
  );
}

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
 * **One row (14/12).** On a window wide enough (`ROW_QUERY`), View mode and Elevations are no longer
 * drop-downs: their ten choices sit in the toolbar as two icon groups, so one click does the job and the
 * view mode in effect is visible without opening anything (`aria-pressed`). Below 1024 px (tablet and
 * phone) the choices stay grouped in the two drop-downs; with a mouse they open on hover. Anything folded opens on hover too: the
 * folded toolbar shows its tools while the pointer is over the chevron, and a click pins it open.
 *
 * **Full screen** (05/12) is not in the toolbar: it is its own button at the stage's top-right corner,
 * on both tabs. It puts the whole workspace — rail, tools card, stage and assistant — on the screen with
 * the Fullscreen API, and the same button (or Esc) leaves it. Where the browser has no element full
 * screen — every iPhone browser, Safari and Chrome alike (17/12) — the button still shows and pins the
 * workspace over the page instead (`data-fake-full` on `.g-design`, fixed to the viewport).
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
  /** The folded tools shown for as long as a mouse is over the chevron (14/12); a click pins them. */
  const [peek, setPeek] = useState(false);
  const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** `true` once mounted on a wide window: the choices are a row of buttons, not two drop-downs. */
  const [row, setRow] = useState(true);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const fullBtn = useRef<HTMLButtonElement | null>(null);
  /**
   * `null` until mounted: the server cannot know how the browser does full screen. `api` is the standard
   * Fullscreen API, `webkit` the prefixed one older iPad Safari has, `fake` a fixed overlay for iPhone.
   */
  const [fullMode, setFullMode] = useState<'api' | 'webkit' | 'fake' | null>(null);
  const [isFull, setIsFull] = useState(false);
  const bp = usePanels((s) => s.bp);
  const leftOpen = usePanels((s) => s.leftOpen);

  /* Follows the browser, so Esc or the browser's own control also flips the button back. */
  useEffect(() => {
    const doc = document as WebkitDocument;
    setFullMode(
      document.fullscreenEnabled === true ? 'api' : doc.webkitFullscreenEnabled === true ? 'webkit' : 'fake',
    );
    const sync = () =>
      setIsFull((document.fullscreenElement ?? doc.webkitFullscreenElement ?? null) !== null);
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  /* The overlay: Esc leaves it like real full screen, and the page under it does not scroll. */
  useEffect(() => {
    if (fullMode !== 'fake' || !isFull) return;
    const target = fullBtn.current?.closest<HTMLElement>('.g-design') ?? null;
    target?.setAttribute('data-fake-full', '');
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFull(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      target?.removeAttribute('data-fake-full');
      root.style.overflow = before;
      document.removeEventListener('keydown', onKey);
    };
  }, [fullMode, isFull]);

  const toggleFull = () => {
    if (fullMode === 'fake') {
      setIsFull((on) => !on);
      return;
    }
    const doc = document as WebkitDocument;
    if (document.fullscreenElement != null) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (doc.webkitFullscreenElement != null) {
      doc.webkitExitFullscreen?.();
      return;
    }
    // The workspace, not the stage alone: the tools and the assistant stay reachable in full screen.
    const target = (fullBtn.current?.closest<HTMLElement>('.g-design') ?? null) as WebkitElement | null;
    if (target === null) return;
    if (fullMode === 'webkit') target.webkitRequestFullscreen?.();
    else void target.requestFullscreen().catch(() => undefined);
  };

  useEffect(() => {
    const mq = window.matchMedia(ROW_QUERY);
    const sync = () => setRow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => () => {
    if (peekTimer.current !== null) clearTimeout(peekTimer.current);
  }, []);

  const peekOpen = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !folded) return;
    if (peekTimer.current !== null) clearTimeout(peekTimer.current);
    setPeek(true);
  };
  const peekClose = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    if (peekTimer.current !== null) clearTimeout(peekTimer.current);
    peekTimer.current = setTimeout(() => {
      setPeek(false);
      setMenu(null);
    }, HOVER_CLOSE_MS);
  };
  const toolsShown = !folded || peek;

  /*
   * Phone held sideways (18/12): the sheet beside the model can be put away with its button, and
   * opening the 3D tools always puts it away, so the tools and the model get the whole width. Folding the
   * tools leaves it away; only the button brings it back (client, 18/12).
   */
  const sheetHidden = usePanels((s) => s.sheetHidden);
  /** The tools' open state at the last render: only a guest opening them puts the sheet away. */
  const toolsWere = useRef(toolsShown);
  useLayoutEffect(() => {
    const opened = toolsShown && !toolsWere.current;
    toolsWere.current = toolsShown;
    if (!opened || typeof window === 'undefined' || !window.matchMedia(LANDSCAPE_APP_QUERY).matches) return;
    setSheetHidden(true);
  }, [toolsShown]);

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
          onPointerEnter={peekOpen}
          onPointerLeave={peekClose}
        >
          <div id="g-stage-tools-list" className="g-stage-tools-list" hidden={!toolsShown}>
          {row ? (
            <>
              <StageButtonGroup
                label="View mode"
                items={VIEW_MODES}
                pressedId={viewMode}
                disabled={!toolsOn}
                onSelect={(id) => setViewMode(id as ViewMode)}
              />
              <StageButtonGroup label="Elevations" items={ELEVATIONS} disabled={!toolsOn} onSelect={goTo} />
            </>
          ) : (
            <>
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
            </>
          )}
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
            aria-expanded={toolsShown}
            aria-controls="g-stage-tools-list"
            disabled={!toolsOn}
            onClick={() => {
              setMenu(null);
              setPeek(false);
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
            title={leftOpen ? 'Hide tools panel' : 'Show tools panel'}
            aria-expanded={leftOpen}
            aria-controls="g-tools"
            onClick={() => (leftOpen ? closeTools() : openTools())}
          >
            <IconList />
            <span className="g-stage-btn-label">Tools</span>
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
                The guest's answer about knee braces is a wish, and this page has no engineering row.
                The book's table never braces a wall under 3.6 m (`previewKneeBrace`, 18/12), so a
                low shed is drawn without them whatever the wish; the wish still goes to the estimator.
              */
              kneeBrace={previewKneeBrace(design.building.kneeBrace === 'standard', wallHeight ?? 0)}
              frameRows={frameRows}
            />
          </div>
        )}
        {/*
          Phone held sideways only (the CSS hides it elsewhere): put the sheet beside the model away, or
          bring it back, under the full-screen button (18/12).
        */}
        <button
          type="button"
          className="g-stage-btn g-sheet-toggle"
          aria-label={sheetHidden ? 'Show the design panel' : 'Hide the design panel'}
          title={sheetHidden ? 'Show the design panel' : 'Hide the design panel'}
          aria-pressed={!sheetHidden}
          onClick={() => setSheetHidden(!sheetHidden)}
        >
          <IconPanelRight />
        </button>
        {/* Full screen: its own corner, top-right of the view, on both tabs (05/12). */}
        {fullMode !== null ? (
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
