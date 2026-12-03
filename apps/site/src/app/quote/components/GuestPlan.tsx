'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { buildPlanGeometry, type GuestBuildingTypeSpec, type GuestDesignInput, type PlanGeometry } from '@sq/core/domain';
import { OPENING_SHORT, metresLabel, shedOf, sizeLabel } from '../designOps';
import { toggleToolsGroup } from '../panels';
import { IconFit, IconZoomIn, IconZoomOut } from './icons';

/**
 * Tab ②'s 2D plan (plan G-a S6, spec ③ "Mặt bằng 2D"): core's `buildPlanGeometry` drawn as SVG.
 *
 * ## View only (03/12)
 *
 * The plan is a drawing, not an editor. A visitor reads the footprint, the dimensions, the wall names
 * and where the doors and windows are; **nothing on it changes the design**. Doors and windows are
 * added, sized, moved between walls and removed in the "Doors & windows" group of the design card (or
 * by asking the assistant) — those controls were already the complete way to edit them, and a second
 * way on the plan meant two rulebooks for the same placement rules.
 *
 * What remains interactive is looking around: zoom with the buttons, a pinch or Ctrl + wheel; pan by
 * dragging when zoomed in — over the building, over a door, anywhere; Fit returns to the whole plan.
 * At zoom 1 a one-finger vertical swipe still scrolls the page (`touch-action: pan-y`), so the plan
 * never traps the page on a phone.
 *
 * Every door still answers a hover: its SVG `<title>` carries the name and size, e.g.
 * "Roller door 1 · 3.0 × 2.1 m".
 *
 * Plan millimetres are the SVG's user units (front wall at the top, y down), so nothing here converts
 * geometry; only text sizes are divided by the current scale, so they stay the same size on screen at
 * every zoom.
 */

/** Room around the building, in plan mm: the dimension strings sit left of and above it. */
const MM = { left: 1800, top: 900, right: 1000, bottom: 1000 };
/** And in screen px, for the labels and wall names outside that. */
const PX = 48;
const TAP_SLOP_PX = 6;
const ZOOM_MIN = 1;
const ZOOM_MAX = 4;

type Point = { x: number; y: number };
type Size = { w: number; h: number };

/** A two-finger pinch, or a one-pointer drag that pans the (zoomed) view. */
type Gesture =
  | { kind: 'pan'; start: Point; panStart: Point; moved: boolean }
  | { kind: 'pinch'; startDist: number; startZoom: number; startPan: Point; startMid: Point }
  | { kind: 'idle' };

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

export function GuestPlan({ design, type }: { design: GuestDesignInput; type: GuestBuildingTypeSpec }) {
  const shed = useMemo(() => shedOf(design, type), [design, type]);
  const geo = useMemo<PlanGeometry | null>(() => (shed === null ? null : buildPlanGeometry(shed)), [shed]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });

  // The latest values, for the wheel handler, which is registered outside React's render cycle.
  const latest = useRef({ zoom, pan });
  latest.current = { zoom, pan };
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>({ kind: 'idle' });

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (el === null) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const span = shed?.span ?? 1;
  const length = shed?.length ?? 1;
  const worldW = span + MM.left + MM.right;
  const worldH = length + MM.top + MM.bottom;
  const centre: Point = { x: (span + MM.right - MM.left) / 2, y: (length + MM.bottom - MM.top) / 2 };
  /** Screen px per plan mm at zoom 1. */
  const base = size.w > 0 && size.h > 0 ? Math.max(Math.min((size.w - 2 * PX) / worldW, (size.h - 2 * PX) / worldH), 1e-4) : 1;
  const k = base * zoom;
  const vbW = size.w / k;
  const vbH = size.h / k;
  const vbX = centre.x + pan.x - vbW / 2;
  const vbY = centre.y + pan.y - vbH / 2;
  /** Plan mm that cover `n` screen px. */
  const px = (n: number) => n / k;

  /** Keep the building on screen however far the guest pans. */
  const clampPan = (p: Point, z: number): Point => {
    if (z <= 1) return { x: 0, y: 0 };
    const limX = (worldW * (1 - 1 / z)) / 2;
    const limY = (worldH * (1 - 1 / z)) / 2;
    return { x: clamp(p.x, -limX, limX), y: clamp(p.y, -limY, limY) };
  };

  /** Zoom to `z`, keeping the plan point under `screen` (px from the box's top-left) where it is. */
  const zoomAt = (z: number, screen: Point, from = { zoom, pan }) => {
    const next = clamp(z, ZOOM_MIN, ZOOM_MAX);
    const kFrom = base * from.zoom;
    const kTo = base * next;
    const worldX = centre.x + from.pan.x - size.w / (2 * kFrom) + screen.x / kFrom;
    const worldY = centre.y + from.pan.y - size.h / (2 * kFrom) + screen.y / kFrom;
    const p = {
      x: worldX - screen.x / kTo - centre.x + size.w / (2 * kTo),
      y: worldY - screen.y / kTo - centre.y + size.h / (2 * kTo),
    };
    setZoom(next);
    setPan(clampPan(p, next));
  };

  const toBox = (clientX: number, clientY: number): Point => {
    const r = wrapRef.current?.getBoundingClientRect();
    return r === undefined ? { x: 0, y: 0 } : { x: clientX - r.left, y: clientY - r.top };
  };

  // Ctrl + wheel zooms (a trackpad pinch arrives this way too). Non-passive, so the page does not zoom.
  useEffect(() => {
    const svg = svgRef.current;
    if (svg === null) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const { zoom: z, pan: p } = latest.current;
      zoomAt(z * Math.exp(-e.deltaY / 300), toBox(e.clientX, e.clientY), { zoom: z, pan: p });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  });

  if (shed === null || geo === null) {
    return (
      <div className="g-plan g-plan-empty">
        <p>Fix the building size to see the plan.</p>
      </div>
    );
  }

  // ------------------------------------------------------------ pointers
  //
  // One one-pointer drag pans the view. It starts over a door just as it starts over empty floor:
  // there is nothing on the plan to drag, so the gesture is never ambiguous.

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      gesture.current = {
        kind: 'pinch',
        startDist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        startZoom: zoom,
        startPan: pan,
        startMid: toBox((a.x + b.x) / 2, (a.y + b.y) / 2),
      };
      return;
    }
    if (pointers.current.size > 2) return;

    gesture.current = { kind: 'pan', start: { x: e.clientX, y: e.clientY }, panStart: pan, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;

    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = toBox((a.x + b.x) / 2, (a.y + b.y) / 2);
      const z = clamp(g.startZoom * (dist / g.startDist), ZOOM_MIN, ZOOM_MAX);
      // Zoom about where the fingers started, then pan by how far their midpoint has travelled.
      const kTo = base * z;
      const kFrom = base * g.startZoom;
      const wx = centre.x + g.startPan.x - size.w / (2 * kFrom) + g.startMid.x / kFrom;
      const wy = centre.y + g.startPan.y - size.h / (2 * kFrom) + g.startMid.y / kFrom;
      const p = {
        x: wx - mid.x / kTo - centre.x + size.w / (2 * kTo),
        y: wy - mid.y / kTo - centre.y + size.h / (2 * kTo),
      };
      setZoom(z);
      setPan(clampPan(p, z));
      return;
    }

    if (g.kind === 'pan') {
      const dx = e.clientX - g.start.x;
      const dy = e.clientY - g.start.y;
      if (!g.moved && Math.hypot(dx, dy) < TAP_SLOP_PX) return;
      g.moved = true;
      if (zoom > 1) setPan(clampPan({ x: g.panStart.x - dx / k, y: g.panStart.y - dy / k }, zoom));
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    // A pinch ends when its fingers lift; a finger left on the glass does nothing until it lifts too.
    if (pointers.current.size === 0) gesture.current = { kind: 'idle' };
  };

  // ------------------------------------------------------------ drawing

  const fs = px(12);
  const wallNameFs = px(12);
  const tick = px(5);
  const seen = new Map<string, number>();
  const openingNames = design.openings.map((o) => {
    const n = (seen.get(o.type) ?? 0) + 1;
    seen.set(o.type, n);
    return `${OPENING_SHORT[o.type]} ${n}`;
  });

  const svgStyle: CSSProperties = { touchAction: zoom > 1 ? 'none' : 'pan-y' };

  return (
    <div className="g-plan">
      <div className="g-plan-draw" ref={wrapRef}>
        {size.w > 0 ? (
          <svg
            ref={svgRef}
            className="g-plan-svg"
            width={size.w}
            height={size.h}
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            style={svgStyle}
            role="group"
            aria-label={`Floor plan, ${metresLabel(span)} wide and ${metresLabel(length)} long. The front wall is at the top.`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <rect className="g-plan-floor" x={0} y={0} width={span} height={length} />
            {geo.bayLines.map((b, i) => (
              <line key={`bay-${i}`} className="g-plan-bay" x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} vectorEffect="non-scaling-stroke" />
            ))}
            <rect className="g-plan-outline" x={0} y={0} width={span} height={length} vectorEffect="non-scaling-stroke" />

            {/* Dimension strings: exact values from core, written in metres. */}
            <g className="g-plan-dims">
              {geo.dims.map((dim, i) => {
                const vertical = dim.axis === 'y';
                const nx = vertical ? tick : 0;
                const ny = vertical ? 0 : tick;
                return (
                  <g key={`dim-${i}`}>
                    {[dim.witnessStart, dim.witnessEnd].map((w, j) => (
                      <line key={j} className="g-plan-witness" x1={w[0].x} y1={w[0].y} x2={w[1].x} y2={w[1].y} vectorEffect="non-scaling-stroke" />
                    ))}
                    <line className="g-plan-dimline" x1={dim.dimStart.x} y1={dim.dimStart.y} x2={dim.dimEnd.x} y2={dim.dimEnd.y} vectorEffect="non-scaling-stroke" />
                    {[dim.dimStart, dim.dimEnd].map((p, j) => (
                      <line key={`t${j}`} className="g-plan-dimline" x1={p.x - nx} y1={p.y - ny} x2={p.x + nx} y2={p.y + ny} vectorEffect="non-scaling-stroke" />
                    ))}
                    <text
                      className="g-plan-dimtext"
                      x={dim.textAt.x}
                      y={dim.textAt.y}
                      fontSize={fs}
                      dy={-px(5)}
                      textAnchor="middle"
                      transform={vertical ? `rotate(-90 ${dim.textAt.x} ${dim.textAt.y})` : undefined}
                    >
                      {metresLabel(dim.value)}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Wall names, outside the walls and the dimension strings. */}
            <g className="g-plan-wallnames" fontSize={wallNameFs}>
              <text x={span / 2} y={-MM.top - px(26)} textAnchor="middle">
                FRONT
              </text>
              <text x={span / 2} y={length + px(24)} textAnchor="middle" dominantBaseline="hanging">
                BACK
              </text>
              <text x={span + px(22)} y={length / 2} textAnchor="middle" transform={`rotate(90 ${span + px(22)} ${length / 2})`}>
                RIGHT
              </text>
              <text x={-MM.left - px(22)} y={length / 2} textAnchor="middle" transform={`rotate(-90 ${-MM.left - px(22)} ${length / 2})`}>
                LEFT
              </text>
            </g>

            {/* Openings: core's symbol primitives. The `<title>` is the hover label. */}
            {geo.openings.map((o, i) => {
              const spec = design.openings[i];
              if (spec === undefined) return null;
              return (
                <g key={o.id} className="g-plan-opening">
                  <title>{`${openingNames[i]} · ${sizeLabel(spec.size)}`}</title>
                  {o.symbol.rects.map((r, j) => (
                    <rect
                      key={`r${j}`}
                      className={r.role === 'track' ? 'g-plan-sym g-plan-track' : r.filled ? 'g-plan-sym g-plan-fill' : 'g-plan-sym'}
                      x={r.x}
                      y={r.y}
                      width={Math.max(r.width, 0)}
                      height={Math.max(r.height, 0)}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  {o.symbol.lines.map((l, j) => (
                    <line key={`l${j}`} className="g-plan-sym" x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} vectorEffect="non-scaling-stroke" />
                  ))}
                  {o.symbol.arc === undefined ? null : <path className="g-plan-sym g-plan-arc" d={arcPath(o.symbol.arc)} vectorEffect="non-scaling-stroke" />}
                </g>
              );
            })}
          </svg>
        ) : null}

        <div className="g-plan-zoom" role="group" aria-label="Zoom the plan">
          <button type="button" className="g-icon-btn" aria-label="Zoom in" title="Zoom in" disabled={zoom >= ZOOM_MAX} onClick={() => zoomAt(zoom * 1.5, { x: size.w / 2, y: size.h / 2 })}>
            <IconZoomIn />
          </button>
          <button
            type="button"
            className="g-icon-btn"
            aria-label="Zoom out"
            /* At the minimum the whole plan is already on screen; say so rather than just going dead. */
            title={zoom <= ZOOM_MIN ? 'Already showing the whole plan' : 'Zoom out'}
            disabled={zoom <= ZOOM_MIN}
            onClick={() => zoomAt(zoom / 1.5, { x: size.w / 2, y: size.h / 2 })}
          >
            <IconZoomOut />
          </button>
          <button
            type="button"
            className="g-icon-btn"
            aria-label="Fit the whole plan"
            disabled={zoom === 1}
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            <IconFit />
          </button>
        </div>
      </div>

      {/* The plan is a drawing; doors and windows are edited in the design card. The group's name is a
          button so the sentence can take the visitor straight to the controls it names. */}
      <p className="g-hint g-plan-hint">
        The plan is for viewing. Add or change doors and windows in{' '}
        <button type="button" className="g-plan-hint-link" onClick={() => toggleToolsGroup('g-group-doors')}>
          Doors &amp; windows
        </button>
        .
      </p>
    </div>
  );
}

/** Core's arc (Konva semantics: degrees, clockwise from +x) as an SVG path along the swing. */
function arcPath(arc: { x: number; y: number; radius: number; rotation: number; sweep: number }): string {
  const a0 = (arc.rotation * Math.PI) / 180;
  const a1 = ((arc.rotation + arc.sweep) * Math.PI) / 180;
  const p0 = { x: arc.x + arc.radius * Math.cos(a0), y: arc.y + arc.radius * Math.sin(a0) };
  const p1 = { x: arc.x + arc.radius * Math.cos(a1), y: arc.y + arc.radius * Math.sin(a1) };
  const large = Math.abs(arc.sweep) > 180 ? 1 : 0;
  const sweepFlag = arc.sweep >= 0 ? 1 : 0;
  return `M ${p0.x} ${p0.y} A ${arc.radius} ${arc.radius} 0 ${large} ${sweepFlag} ${p1.x} ${p1.y}`;
}
