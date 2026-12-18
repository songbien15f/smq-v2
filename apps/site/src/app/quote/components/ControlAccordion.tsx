'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  addBay,
  applyGuestOps,
  GUEST_ROLLER_CUSTOM,
  guestLengthMm,
  guestOffsetInBay,
  sideWallBayNeededMm,
  removeBay,
  setBayWidth,
  setRoof,
  type GuestBuildingSpec,
  type GuestBuildingTypeSpec,
  type GuestCladding,
  type GuestDesignInput,
  type GuestDownpipe,
  type GuestKneeBrace,
  type GuestOp,
  type GuestOpeningKind,
  type GuestRange,
  type GuestRoof,
  type GuestSlab,
  type GuestWallProfile,
  type WallSide,
} from '@sq/core/domain';
import {
  OPENING_NAMES,
  OPENING_SHORT,
  WALLS,
  WALL_NAMES,
  countOf,
  metresLabel,
  positionOf,
  positionOpening,
  refitOpenings,
  removeLastOf,
  removeOpening,
  ruleFor,
  setMotorised,
  setOpeningSize,
  setOpeningWall,
  sizeLabel,
  type Fit,
  type Position,
} from '../designOps';
import { updateDesign } from '../store';
import { clearDesignAlert, showDesignAlert } from '../designAlert';
import type { ToolsGroupId } from '../panels';
import { IconChevronDown, IconLock, IconMinus, IconPlus, IconTrash } from './icons';
import { SwatchGrid } from './SwatchGrid';

/**
 * Tab ③'s controls (plan G-a S6, spec ③ "Khối điều khiển"): **one group at a time**, as a tab set.
 *
 * ## Why not an accordion
 *
 * It was three `<details>` with one open, which left three headings stacked above each other and made the
 * card look like a form twice its height. The client asked for the panel to show one group; a tab set is
 * also what a screen reader expects when the rail beside it is a strip of choices (2026-11-25).
 *
 * ## One store field
 *
 * The selected group is `panels.ts`' `group`, so the rail (`role="tablist"`, desktop/tablet) and the
 * drawer's word tabs (phone) drive the same state and cannot disagree. Every group's panel stays in the
 * DOM with `hidden` on the others: focus and `focusSelector` need to *find* a control that belongs to a
 * tab that is not showing (select it, then focus), and `hidden` still keeps it out of the tab order.
 *
 * Every size the guest can reach is inside the building type's limits — the slider cannot leave them
 * and the number box clamps on blur — and every door position is one core's `placeOpening` accepts
 * (`designOps`). A group the type switches off stays selectable, locked, with the admin's reason.
 * Extras (group 4) is slice G-h.
 */

/** The three groups, in the order the card and both tab strips show them. */
export const GROUP_TABS = [
  { id: 'g-group-size', title: 'Size & structure', short: 'Size', name: 'Size and structure' },
  { id: 'g-group-colours', title: 'Colours — Colorbond®', short: 'Colours', name: 'Colours' },
  { id: 'g-group-doors', title: 'Doors & windows', short: 'Doors', name: 'Doors and windows' },
] as const;

/** The panel id for a group (`g-group-size` → `g-tools-panel-size`). */
export function panelIdFor(groupId: ToolsGroupId): string {
  return groupId.replace('g-group-', 'g-tools-panel-');
}

/** Which group a `validateGuestDesign` path belongs to. */
export function groupForIssuePath(path: string): ToolsGroupId {
  if (path.startsWith('colours.')) return 'g-group-colours';
  if (path.startsWith('openings')) return 'g-group-doors';
  return 'g-group-size';
}

export function ControlAccordion({
  design,
  type,
  group,
}: {
  design: GuestDesignInput;
  type: GuestBuildingTypeSpec;
  group: ToolsGroupId;
}) {
  /*
   * The design's problems are no longer listed in this card (05/12): the first one is the one-line
   * alert at the foot of the workspace (`StageAlert`), and the design check chip beside it lists them
   * all. The rail's dots still come from `validateGuestDesign` in `DesignPanel`.
   */
  const locked = type.config.openings.rules.length === 0;
  const panels: Record<ToolsGroupId, React.ReactNode> = {
    'g-group-size': (
      <>
        <SizeControls design={design} type={type} />
      </>
    ),
    'g-group-colours': (
      <>
        <SwatchGrid
          colours={design.colours}
          allowed={type.config.colours.allowed}
          pvcDownpipe={(design.building.downpipe ?? 'pvc') === 'pvc'}
        />
      </>
    ),
    'g-group-doors': locked ? (
      <>
        <p className="g-locked">
          <IconLock />
          {type.config.openings.lockedReason ?? 'This building type takes no doors or windows.'}
        </p>
      </>
    ) : (
      <>
        <OpeningControls design={design} type={type} />
      </>
    ),
  };

  return (
    <div className="g-single">
      {GROUP_TABS.map((tab) => (
        <div
          key={tab.id}
          id={panelIdFor(tab.id)}
          role="tabpanel"
          data-group={tab.id}
          aria-label={tab.title}
          hidden={group !== tab.id}
          className="g-group-body"
        >
          {panels[tab.id]}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- group 1: size & structure

function SizeControls({ design, type }: { design: GuestDesignInput; type: GuestBuildingTypeSpec }) {
  const { limits } = type.config;
  const { building } = design;
  /** Any change to the building re-fits the openings, so a door is never left hanging off a wall. */
  const setBuilding = (patch: Partial<GuestBuildingSpec>) =>
    updateDesign((d) => refitOpenings({ ...d, building: { ...d.building, ...patch } }, type));

  const pitches = limits.pitchesByRoof[building.roof] ?? [];

  return (
    <>
      <SizeField
        id="g-span"
        label="Width (span)"
        value={building.span}
        range={limits.span}
        onChange={(span) => setBuilding({ span })}
      />
      <SizeField
        id="g-height"
        label="Height (eave)"
        value={building.height}
        range={limits.height}
        onChange={(height) => setBuilding({ height })}
      />
      <Readout
        id="g-length"
        label="Length"
        value={metresLabel(guestLengthMm(building))}
        note={`sum of ${building.bayWidths.length} ${building.bayWidths.length === 1 ? 'bay' : 'bays'} — edit the bays below`}
        href="#g-bays"
      />

      <ChipRadios
        legend="Roof"
        name="g-roof"
        options={type.config.roofs.map((r) => ({ id: r, label: r === 'gable' ? 'Gable' : 'Skillion' }))}
        value={building.roof}
        onPick={(id) => updateDesign((d) => refitOpenings(setRoof(d, type, id as GuestRoof), type))}
      />
      {type.config.roofs.length === 1 ? <p className="g-hint">This building comes with a {building.roof} roof.</p> : null}

      <ChipRadios
        legend="Roof pitch"
        name="g-pitch"
        options={pitches.map((p) => ({ id: String(p), label: `${p}°` }))}
        value={String(building.pitchDeg)}
        onPick={(id) => setBuilding({ pitchDeg: Number(id) })}
      />
      {building.roof === 'skillion' && building.pitchDeg < 7.5 ? (
        <p className="g-hint">A 5° skillion is below the book&rsquo;s minimum — an estimator will confirm it.</p>
      ) : null}

      <ChipRadios
        legend="Slab connection"
        name="g-slab"
        options={SLAB_OPTIONS}
        value={building.slab}
        onPick={(id) => setBuilding({ slab: id as GuestSlab })}
      />
      <p className="g-hint">Footing Only is recorded for the estimator, who sets the footing on your quote.</p>

      <ChipRadios
        legend="Knee brace"
        name="g-knee"
        options={KNEE_OPTIONS}
        value={building.kneeBrace}
        onPick={(id) => setBuilding({ kneeBrace: id as GuestKneeBrace })}
      />
      <p className="g-hint">Final bracing is set by engineering.</p>

      <ChipRadios
        legend="Cladding"
        name="g-cladding"
        options={CLADDING_OPTIONS}
        value={building.cladding}
        onPick={(id) => setBuilding({ cladding: id as GuestCladding })}
      />

      <ChipRadios
        legend="Wall sheeting"
        name="g-wall-profile"
        options={WALL_PROFILE_OPTIONS}
        value={building.wallProfile ?? 'trimdek'}
        onPick={(id) => setBuilding({ wallProfile: id as GuestWallProfile })}
      />
      <ChipRadios
        legend="Roof sheeting"
        name="g-roof-profile"
        options={WALL_PROFILE_OPTIONS}
        value={building.roofProfile ?? 'corro'}
        onPick={(id) => setBuilding({ roofProfile: id as GuestWallProfile })}
      />
      <p className="g-hint">Drawn for the look — your dealer confirms the profiles they supply.</p>

      <ChipRadios
        legend="Downpipe"
        name="g-downpipe"
        options={DOWNPIPE_OPTIONS}
        value={building.downpipe ?? 'pvc'}
        onPick={(id) => setBuilding({ downpipe: id as GuestDownpipe })}
      />
      <p className="g-hint">PVC downpipes are round and white; steel is 100 × 75 in your trim colour.</p>

      <fieldset id="g-bays" className="g-chip-set g-bays">
        <legend className="g-chip-legend">Bay spacing</legend>
        <ul className="g-bay-list">
          {building.bayWidths.map((w, i) => (
            <li key={i} className="g-bay">
              <label className="g-label" htmlFor={`g-bay-${i}`}>
                Bay {i + 1}
              </label>
              <span className="g-size-box">
                <input
                  id={`g-bay-${i}`}
                  className="g-input g-size-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-describedby={`g-bay-${i}-note`}
                  defaultValue={(w / 1000).toFixed(2)}
                  key={`${i}-${w}`}
                  onBlur={(e) => {
                    const m = Number(e.target.value.replace(',', '.'));
                    if (!Number.isFinite(m) || m <= 0) {
                      e.target.value = (w / 1000).toFixed(2);
                      return;
                    }
                    const mm = Math.round((m * 1000) / 10) * 10;
                    if (mm === w) return;
                    updateDesign((d) => refitOpenings(setBayWidth(d, i, mm), type));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                />
                <span className="g-size-unit" aria-hidden="true">
                  m
                </span>
              </span>
              <span id={`g-bay-${i}-note`} className="g-hint">
                {w > 4000 ? 'Wider than the book — an estimator will confirm it.' : ''}
              </span>
              <button
                type="button"
                className="g-icon-btn"
                aria-label={`Remove bay ${i + 1}`}
                disabled={building.bayWidths.length <= limits.bays.min}
                onClick={() => updateDesign((d) => refitOpenings(removeBay(d, i), type))}
              >
                <IconTrash />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="g-btn g-btn-outline"
          disabled={building.bayWidths.length >= limits.bays.max}
          onClick={() => updateDesign((d) => refitOpenings(addBay(d, type), type))}
        >
          <IconPlus />
          Add bay
        </button>
      </fieldset>
    </>
  );
}

const SLAB_OPTIONS = [
  { id: 'in_slab', label: 'In Slab' },
  { id: 'on_slab', label: 'On Slab' },
  { id: 'footing_only', label: 'Footing Only' },
];

const KNEE_OPTIONS = [
  { id: 'standard', label: 'Knee Brace' },
  { id: 'none_if_possible', label: 'No Knee Brace – If Possible' },
];

const CLADDING_OPTIONS = [
  { id: 'vertical', label: 'Vertical' },
  { id: 'horizontal', label: 'Horizontal' },
];

/** The four sheeting profiles; Trimdek is the default and the closest to the customer's reference. */
const WALL_PROFILE_OPTIONS = [
  { id: 'trimdek', label: 'Trimdek' },
  { id: 'corro', label: 'Corrugated' },
  { id: 'lo-rib', label: 'Lo-Rib' },
  { id: 'tl-5', label: 'TL-5' },
];

/** The book's two downpipe materials (`downpipe_kind` PVC / STEEL). Priced, unlike the wall profile. */
const DOWNPIPE_OPTIONS = [
  { id: 'pvc', label: 'PVC' },
  { id: 'steel', label: 'Steel' },
];

/** A read-only measurement, with a link to the group that changes it. */
function Readout({ id, label, value, note, href }: { id: string; label: string; value: string; note: string; href: string }) {
  return (
    <p id={id} className="g-readout">
      <span className="g-label">{label}</span>
      <span className="g-readout-value">
        {value}
        <span className="g-readout-note"> ({note})</span>
      </span>
      <a className="g-link-btn" href={href}>
        Edit bays
      </a>
    </p>
  );
}

const STEP_MM = 100;
const toMetres = (mm: number) => (mm / 1000).toFixed(1);

/**
 * A slider paired with a number box (spec: a slider alone is too coarse on a phone). Metres in the
 * box, millimetres in the design, 0.1 m steps. The box commits while what is typed is inside the
 * range, and clamps on blur or Enter; past the top it says where a bigger building goes.
 */
function SizeField({
  id,
  label,
  value,
  range,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  range: GuestRange;
  onChange: (mm: number) => void;
}) {
  const [text, setText] = useState(toMetres(value));
  const [out, setOut] = useState<'above' | 'below' | null>(null);
  const labelId = `${id}-label`;
  const noteId = `${id}-note`;

  // The design changed elsewhere (the slider, a type switch): show it, unless the box holds the same value.
  useEffect(() => {
    setText((t) => (Math.round(Number(t) * 1000) === value ? t : toMetres(value)));
  }, [value]);

  const parse = (t: string): number | null => {
    const n = Number(t.replace(',', '.'));
    return t.trim() === '' || !Number.isFinite(n) ? null : Math.round((n * 1000) / STEP_MM) * STEP_MM;
  };

  const commit = () => {
    const mm = parse(text);
    if (mm === null) {
      setText(toMetres(value));
      return;
    }
    const clamped = Math.min(Math.max(mm, range.min), range.max);
    setOut(mm > range.max ? 'above' : mm < range.min ? 'below' : null);
    setText(toMetres(clamped));
    if (clamped !== value) onChange(clamped);
  };

  return (
    <div className="g-control">
      <div className="g-size-head">
        <label id={labelId} className="g-label" htmlFor={id}>
          {label}
        </label>
        <span className="g-size-box">
          <input
            id={id}
            className="g-input g-size-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-describedby={noteId}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const mm = parse(e.target.value);
              if (mm === null) return;
              if (mm > range.max) setOut('above');
              else if (mm < range.min) setOut(null);
              else {
                setOut(null);
                if (mm !== value) onChange(mm);
              }
            }}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              }
            }}
          />
          <span className="g-size-unit" aria-hidden="true">
            m
          </span>
        </span>
      </div>
      <input
        className="g-range"
        type="range"
        aria-labelledby={labelId}
        aria-valuetext={`${toMetres(value)} metres`}
        min={range.min}
        max={range.max}
        step={STEP_MM}
        value={Math.min(Math.max(value, range.min), range.max)}
        onChange={(e) => {
          setOut(null);
          onChange(Number(e.target.value));
        }}
      />
      <p id={noteId} className={out === null ? 'g-hint g-range-ends' : 'g-hint g-range-note'} aria-live="polite">
        {out === 'above' ? (
          <>Need something bigger? Add it to your notes when you send the request.</>
        ) : out === 'below' ? (
          <>The smallest this building comes in is {toMetres(range.min)} m.</>
        ) : (
          <>
            <span>{toMetres(range.min)} m</span>
            <span>{toMetres(range.max)} m</span>
          </>
        )}
      </p>
    </div>
  );
}

function Stepper({
  id,
  label,
  value,
  range,
  fewer,
  more,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  range: GuestRange;
  fewer: string;
  more: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="g-control g-stepper-row">
      <span id={`${id}-label`} className="g-label">
        {label}
      </span>
      <span className="g-stepper" role="group" aria-labelledby={`${id}-label`}>
        <button
          type="button"
          className="g-step-btn"
          aria-label={fewer}
          disabled={value <= range.min}
          onClick={() => onChange(value - 1)}
        >
          <IconMinus />
        </button>
        <output className="g-step-value" aria-live="polite">
          {value}
        </output>
        <button
          type="button"
          className="g-step-btn"
          aria-label={more}
          disabled={value >= range.max}
          onClick={() => onChange(value + 1)}
        >
          <IconPlus />
        </button>
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- group 3: doors & windows

const POSITIONS: { id: Position; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'centre', label: 'Centre' },
  { id: 'right', label: 'Right' },
];

function OpeningControls({ design, type }: { design: GuestDesignInput; type: GuestBuildingTypeSpec }) {
  // A refusal goes to the one-line alert at the foot of the workspace (05/12), not under the steppers.
  const apply = (fit: Fit) => {
    if (fit.ok) {
      updateDesign(() => fit.design);
      // A change the guest did not ask for (a door shrunk to fit a side-wall bay) is said, not hidden.
      if (fit.notice !== undefined) showDesignAlert(fit.notice, fit.design);
      else clearDesignAlert();
    } else {
      showDesignAlert(fit.reason, design);
    }
  };
  const { rules } = type.config.openings;
  // A running number per kind, so two roller doors read "Roller door 1" and "Roller door 2".
  const seen = new Map<GuestOpeningKind, number>();
  // "+" is the guest choosing for themself (05/12): a small form for size, wall and spot, no AI.
  const [adding, setAdding] = useState<GuestOpeningKind | null>(null);
  /*
   * Folded cards, by name ("Roller door 1"): each card folds to one line, and one link folds them all, so a
   * list of several doors is quick to scan on a phone (18/12). A card added later starts open.
   */
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const names = (() => {
    const count = new Map<GuestOpeningKind, number>();
    return design.openings.map((o) => {
      const k = (count.get(o.type) ?? 0) + 1;
      count.set(o.type, k);
      return `${OPENING_SHORT[o.type]} ${k}`;
    });
  })();
  const allFolded = names.length > 0 && names.every((n) => folded.has(n));
  const toggle = (name: string) =>
    setFolded((f) => {
      const next = new Set(f);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <>
      <p className="g-hint">
        Tap + to pick a size, wall and spot. Change them below, or tell the AI Assistant what to move.
      </p>
      {adding === null ? null : (
        <AddOpeningDialog design={design} type={type} kind={adding} onClose={() => setAdding(null)} />
      )}
      <ul className="g-kinds">
        {rules.map((rule) => {
          const n = countOf(design, rule.type);
          const labelId = `g-kind-${rule.type}`;
          return (
            <li key={rule.type} className="g-kind">
              <span id={labelId} className="g-kind-name">
                {OPENING_NAMES[rule.type]}
                <span className="g-kind-max">up to {rule.max}</span>
              </span>
              <span className="g-stepper" role="group" aria-labelledby={labelId}>
                <button
                  type="button"
                  className="g-step-btn"
                  aria-label={`Remove a ${OPENING_SHORT[rule.type].toLowerCase()}`}
                  disabled={n === 0}
                  onClick={() => {
                    updateDesign((d) => removeLastOf(d, rule.type));
                    clearDesignAlert();
                  }}
                >
                  <IconMinus />
                </button>
                <output className="g-step-value" aria-live="polite">
                  {n}
                </output>
                <button
                  type="button"
                  className="g-step-btn"
                  aria-label={`Add a ${OPENING_SHORT[rule.type].toLowerCase()}`}
                  aria-haspopup="dialog"
                  disabled={n >= rule.max}
                  onClick={() => {
                    clearDesignAlert();
                    setAdding(rule.type);
                  }}
                >
                  <IconPlus />
                </button>
              </span>
            </li>
          );
        })}
      </ul>

      {design.openings.length < 2 ? null : (
        <div className="g-openings-bar">
          <span className="g-openings-count">{design.openings.length} doors &amp; windows</span>
          <button
            type="button"
            className="g-link-btn g-fold-all"
            aria-expanded={!allFolded}
            onClick={() => setFolded(allFolded ? new Set() : new Set(names))}
          >
            <IconChevronDown />
            {allFolded ? 'Expand all' : 'Collapse all'}
          </button>
        </div>
      )}
      {design.openings.length === 0 ? null : (
        <ol className="g-openings">
          {design.openings.map((o, i) => {
            const k = (seen.get(o.type) ?? 0) + 1;
            seen.set(o.type, k);
            const rule = ruleFor(type, o.type);
            const name = `${OPENING_SHORT[o.type]} ${k}`;
            const at = positionOf(design, type, i);
            const open = !folded.has(name);
            const bodyId = `g-opening-body-${i}`;
            const where = `${WALL_NAMES[o.wall]}${at === null ? '' : ` · ${POSITIONS.find((p) => p.id === at)?.label ?? ''}`}`;
            return (
              <li key={`${o.type}-${i}`} className="g-opening" data-folded={open ? undefined : ''}>
                <div className="g-opening-head">
                  <button
                    type="button"
                    className="g-opening-toggle"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    onClick={() => toggle(name)}
                  >
                    <IconChevronDown className="g-opening-chev" />
                    <span className="g-opening-name">{name}</span>
                    <span className="g-opening-size">{sizeLabel(o.size)}</span>
                    {open ? null : (
                      <span className="g-opening-where">
                        {where}
                        {o.type === 'roller_door' && o.motorised === true ? ' · Motorised' : ''}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="g-icon-btn"
                    aria-label={`Remove ${name}`}
                    onClick={() => {
                      updateDesign((d) => removeOpening(d, i));
                      clearDesignAlert();
                    }}
                  >
                    <IconTrash />
                  </button>
                </div>

                <div id={bodyId} className="g-opening-body" hidden={!open}>
                {rule !== undefined && o.type === 'roller_door' ? (
                  <RollerSize
                    index={i}
                    name={name}
                    chips={rule.sizes}
                    size={o.size}
                    onSize={(s) => apply(setOpeningSize(design, type, i, s))}
                  />
                ) : rule !== undefined && rule.sizes.length > 1 ? (
                  <ChipRadios
                    legend="Size"
                    name={`g-size-${i}`}
                    options={rule.sizes.map((s) => ({ id: `${s.width}x${s.height}`, label: sizeLabel(s) }))}
                    value={`${o.size.width}x${o.size.height}`}
                    onPick={(id) => {
                      const s = rule.sizes.find((x) => `${x.width}x${x.height}` === id);
                      if (s !== undefined) apply(setOpeningSize(design, type, i, s));
                    }}
                    ownerName={name}
                  />
                ) : null}

                <ChipRadios
                  legend="Wall"
                  name={`g-wall-${i}`}
                  options={WALLS.map((w) => ({ id: w, label: WALL_NAMES[w] }))}
                  value={o.wall}
                  onPick={(w) => apply(setOpeningWall(design, type, i, w as WallSide))}
                  ownerName={name}
                />

                <fieldset className="g-chip-set">
                  <legend className="g-chip-legend">
                    Position <span className="g-sr-only">of {name}</span>
                  </legend>
                  <div className="g-chips">
                    {POSITIONS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="g-chip"
                        aria-pressed={at === p.id}
                        onClick={() => apply(positionOpening(design, type, i, p.id))}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {o.type === 'roller_door' ? (
                  <label className="g-switch">
                    <input
                      type="checkbox"
                      className="g-switch-input"
                      checked={o.motorised === true}
                      onChange={(e) => updateDesign((d) => setMotorised(d, i, e.target.checked))}
                    />
                    <span className="g-switch-track" aria-hidden="true" />
                    <span>
                      Motorised <span className="g-sr-only">{name}</span>
                    </span>
                  </label>
                ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

/**
 * A roller door's size: the offered chips plus "Custom" (asked 18/12). Custom opens two boxes in mm,
 * limited to the book's roller-door range (`GUEST_ROLLER_CUSTOM`); a value is applied on Enter or when
 * the box loses focus, and one outside the range is said beside the box and not applied.
 */
function RollerSize({
  index,
  name,
  chips,
  size,
  onSize,
}: {
  index: number;
  name: string;
  chips: readonly { width: number; height: number }[];
  size: { width: number; height: number };
  onSize: (size: { width: number; height: number }) => void;
}) {
  const uid = useId();
  const isChip = chips.some((c) => c.width === size.width && c.height === size.height);
  const [custom, setCustom] = useState(!isChip);
  const [draft, setDraft] = useState({ width: String(size.width), height: String(size.height) });
  const [error, setError] = useState<string | null>(null);
  // The door changed from elsewhere (a chip, the assistant, undo): the boxes follow it.
  useEffect(() => {
    setDraft({ width: String(size.width), height: String(size.height) });
    setError(null);
    if (!chips.some((c) => c.width === size.width && c.height === size.height)) setCustom(true);
  }, [size.width, size.height, chips]);

  const c = GUEST_ROLLER_CUSTOM;
  const commit = (): void => {
    const width = Number(draft.width);
    const height = Number(draft.height);
    const bad = (v: number, lo: number, hi: number) => !Number.isFinite(v) || v < lo || v > hi || v % c.step !== 0;
    if (bad(width, c.minWidth, c.maxWidth) || bad(height, c.minHeight, c.maxHeight)) {
      setError(
        `Width ${c.minWidth}–${c.maxWidth} mm, height ${c.minHeight}–${c.maxHeight} mm, in ${c.step} mm steps.`,
      );
      return;
    }
    setError(null);
    if (width !== size.width || height !== size.height) onSize({ width, height });
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    }
  };
  const value = custom ? 'custom' : `${size.width}x${size.height}`;

  return (
    <>
      <ChipRadios
        legend="Size"
        name={`g-size-${index}`}
        options={[
          ...chips.map((s) => ({ id: `${s.width}x${s.height}`, label: sizeLabel(s) })),
          { id: 'custom', label: 'Custom' },
        ]}
        value={value}
        onPick={(id) => {
          if (id === 'custom') {
            setCustom(true);
            return;
          }
          const s = chips.find((x) => `${x.width}x${x.height}` === id);
          if (s !== undefined) {
            setCustom(false);
            onSize(s);
          }
        }}
        ownerName={name}
      />
      {custom ? (
        <div className="g-custom-size" role="group" aria-label={`Custom size of ${name}`}>
          <div className="g-field">
            <label className="g-label" htmlFor={`${uid}-w`}>
              Width (mm)
            </label>
            <input
              id={`${uid}-w`}
              className="g-input"
              type="number"
              inputMode="numeric"
              min={c.minWidth}
              max={c.maxWidth}
              step={c.step}
              value={draft.width}
              aria-invalid={error !== null}
              aria-describedby={`${uid}-hint`}
              onChange={(e) => setDraft((d) => ({ ...d, width: e.target.value }))}
              onBlur={commit}
              onKeyDown={onKey}
            />
          </div>
          <div className="g-field">
            <label className="g-label" htmlFor={`${uid}-h`}>
              Height (mm)
            </label>
            <input
              id={`${uid}-h`}
              className="g-input"
              type="number"
              inputMode="numeric"
              min={c.minHeight}
              max={c.maxHeight}
              step={c.step}
              value={draft.height}
              aria-invalid={error !== null}
              aria-describedby={`${uid}-hint`}
              onChange={(e) => setDraft((d) => ({ ...d, height: e.target.value }))}
              onBlur={commit}
              onKeyDown={onKey}
            />
          </div>
          <p id={`${uid}-hint`} className={error === null ? 'g-custom-size-hint' : 'g-field-error'} role={error === null ? undefined : 'alert'}>
            {error ??
              `Any size ${c.minWidth}–${c.maxWidth} wide × ${c.minHeight}–${c.maxHeight} high. Press Enter to apply.`}
          </p>
        </div>
      ) : null}
    </>
  );
}

/**
 * The first size / wall / bay where a centred door of `kind` fits: the kind's own wall first, then the
 * others; on a side wall the middle bays before the end ones. Falls back to the first choice of each.
 */
function firstFit(
  design: GuestDesignInput,
  type: GuestBuildingTypeSpec,
  kind: GuestOpeningKind,
): { sizeId: string; wall: WallSide; bay: number } {
  const rule = ruleFor(type, kind);
  const sizes = rule?.sizes ?? [];
  const first = rule?.defaultWall ?? 'front';
  const walls = [first, ...WALLS.filter((w) => w !== first)];
  const n = design.building.bayWidths.length;
  const middle = Math.floor((n - 1) / 2);
  const bayOrder = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  for (const size of sizes) {
    const sizeId = `${size.width}x${size.height}`;
    for (const wall of walls) {
      const side = wall === 'left' || wall === 'right';
      for (const bay of side ? bayOrder : [middle]) {
        const op: GuestOp = { op: 'addOpening', kind, wall, size: { ...size }, ...(side ? { bay } : {}) };
        if (applyGuestOps(design, type, [op]).failures.length === 0) return { sizeId, wall, bay };
      }
    }
  }
  const s = sizes[0];
  return { sizeId: s === undefined ? '' : `${s.width}x${s.height}`, wall: first, bay: middle };
}

/**
 * The "+" form: size, wall, and — on a side wall — the bay and the distance from its left-hand post, or
 * on an end wall the distance from the left corner. Every choice is run through the same `applyGuestOps`
 * the assistant uses, so the form says at once whether the door fits and Add is only live when it does.
 * Add goes through `updateDesign`, so Undo takes it back.
 */
function AddOpeningDialog({
  design,
  type,
  kind,
  onClose,
}: {
  design: GuestDesignInput;
  type: GuestBuildingTypeSpec;
  kind: GuestOpeningKind;
  onClose: () => void;
}) {
  const uid = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const rule = ruleFor(type, kind);
  const sizes = rule?.sizes ?? [];
  const bays = design.building.bayWidths;
  // Open on a spot that already fits, so the first thing the guest sees is a door they can add.
  const [start] = useState(() => firstFit(design, type, kind));
  const [sizeId, setSizeId] = useState(start.sizeId);
  const [wall, setWall] = useState<WallSide>(start.wall);
  const [bay, setBay] = useState(start.bay);
  const [where, setWhere] = useState<'centre' | 'distance'>('centre');
  const [metres, setMetres] = useState('0.3');

  useEffect(() => {
    const d = dialog.current;
    if (d !== null && !d.open) d.showModal();
  }, []);

  const size = sizes.find((x) => `${x.width}x${x.height}` === sizeId) ?? sizes[0];
  const side = wall === 'left' || wall === 'right';
  const distance = Number(metres.replace(',', '.'));
  const distanceOk = where === 'centre' || (metres.trim() !== '' && Number.isFinite(distance) && distance >= 0);
  const mm = Math.round(distance * 1000);

  const op: GuestOp | null =
    size === undefined || !distanceOk
      ? null
      : {
          op: 'addOpening',
          kind,
          wall,
          size: { width: size.width, height: size.height },
          ...(side ? { bay, ...(where === 'distance' ? { fromPost: mm } : {}) } : where === 'distance' ? { offset: mm } : {}),
        };
  const result = op === null ? null : applyGuestOps(design, type, [op]);
  const failure = op === null ? 'Type a distance in metres, such as 0.5.' : (result?.failures[0]?.reason ?? null);

  // A side-wall door too wide for its bay: offer to widen that bay as part of the same Add.
  const [atEnd, between] = side && size !== undefined ? sideWallBayNeededMm(kind, size.width) : [0, 0];
  const needed = bay === 0 || bay === bays.length - 1 ? atEnd : between;
  const widen =
    failure !== null && op !== null && side && (bays[bay] ?? 0) < needed && needed <= type.config.limits.bayWidth.max
      ? applyGuestOps(design, type, [{ op: 'setBayWidth', index: bay, mm: needed }, op])
      : null;
  const widenOk = widen !== null && widen.failures.length === 0;

  // Where it will actually sit (the page slides it clear of posts and corners), said in the form's own terms.
  const placed = result !== null && failure === null ? result.design.openings[result.design.openings.length - 1] : undefined;
  let lands = '';
  if (placed !== undefined) {
    if (side) {
      const post = guestOffsetInBay(bays, wall, bay, placed.size.width, 0);
      lands = post.ok ? `Left edge ${metresLabel(placed.offset - post.offset)} from the left post of bay ${bay + 1}.` : '';
    } else {
      lands = `Left edge ${metresLabel(placed.offset)} from the ${WALL_NAMES[wall].toLowerCase()} wall's left corner.`;
    }
  }

  const add = (next: GuestDesignInput) => {
    updateDesign(() => next);
    clearDesignAlert();
    dialog.current?.close();
  };
  const name = OPENING_SHORT[kind].toLowerCase();

  return (
    <dialog ref={dialog} className="g-dialog g-add-dialog" aria-labelledby={`${uid}-title`} onClose={onClose}>
      <span className="g-sheet-handle" aria-hidden="true">
        <span />
      </span>
      <h2 id={`${uid}-title`}>Add a {name}</h2>
      <div className="g-add-body">
        {sizes.length > 1 ? (
          <ChipRadios
            legend="Size"
            name="g-add-size"
            options={sizes.map((x) => ({ id: `${x.width}x${x.height}`, label: sizeLabel(x) }))}
            value={sizeId}
            onPick={setSizeId}
          />
        ) : size !== undefined ? (
          <p className="g-add-fixed">Size {sizeLabel(size)}</p>
        ) : null}

        <ChipRadios
          legend="Wall"
          name="g-add-wall"
          options={WALLS.map((w) => ({ id: w, label: WALL_NAMES[w] }))}
          value={wall}
          onPick={(w) => setWall(w as WallSide)}
        />

        {side ? (
          <ChipRadios
            legend="Bay (from the front)"
            name="g-add-bay"
            options={bays.map((w, i) => ({ id: String(i), label: `${i + 1} · ${metresLabel(w)}` }))}
            value={String(bay)}
            onPick={(id) => setBay(Number(id))}
          />
        ) : null}

        <ChipRadios
          legend={side ? 'Spot in the bay' : 'Spot on the wall'}
          name="g-add-where"
          options={[
            { id: 'centre', label: 'Centre' },
            { id: 'distance', label: side ? 'From left post' : 'From left corner' },
          ]}
          value={where}
          onPick={(id) => setWhere(id as 'centre' | 'distance')}
        />

        {where === 'distance' ? (
          <div className="g-field">
            <label className="g-label" htmlFor={`${uid}-distance`}>
              {side ? 'Distance from the left post (m)' : 'Distance from the left corner (m)'}
            </label>
            <input
              id={`${uid}-distance`}
              className="g-input g-add-distance"
              type="number"
              inputMode="decimal"
              min={0}
              step={0.1}
              value={metres}
              onChange={(e) => setMetres(e.target.value)}
              aria-describedby={`${uid}-status`}
              aria-invalid={distanceOk ? undefined : true}
            />
            <p className="g-add-note">Seen from outside, facing the {WALL_NAMES[wall].toLowerCase()} wall.</p>
          </div>
        ) : null}

        <p id={`${uid}-status`} className={failure === null ? 'g-add-status' : 'g-add-status g-add-status-bad'} role="status">
          {failure === null ? lands : failure}
        </p>
        {widenOk ? (
          // Right under the reason, so a phone sees the way out without scrolling to the buttons.
          <button type="button" className="g-btn g-btn-outline g-add-widen" onClick={() => add(widen.design)}>
            Widen bay {bay + 1} to {metresLabel(needed)} and add
          </button>
        ) : null}
      </div>
      <form method="dialog" className="g-dialog-actions">
        <button type="submit" className="g-btn g-btn-outline">
          Cancel
        </button>
        <button
          type="button"
          className="g-btn g-btn-primary"
          disabled={failure !== null || result === null}
          onClick={() => {
            if (result !== null) add(result.design);
          }}
        >
          Add {name}
        </button>
      </form>
    </dialog>
  );
}

/** A row of chips that behave as radio buttons (arrow keys move the choice, as native radios do). */
export function ChipRadios({
  legend,
  name,
  options,
  value,
  onPick,
  ownerName,
}: {
  legend: string;
  name: string;
  options: { id: string; label: string }[];
  value: string;
  onPick: (id: string) => void;
  ownerName?: string;
}) {
  const uid = useId();
  return (
    /*
     * `id` is the group's stable name (`g-roof`, `g-pitch`, …) and the only way to address a chip by
     * selector: the radios' own `name` carries `uid` so two groups never fight, which is also why
     * `input[name="g-roof"]` matched nothing. Every "Edit" link and Design-check finding points here.
     */
    <fieldset id={name} data-chip-group={name} className="g-chip-set">
      <legend className="g-chip-legend">
        {legend}
        {ownerName === undefined ? null : <span className="g-sr-only"> of {ownerName}</span>}
      </legend>
      <div className="g-chips">
        {options.map((option) => (
          <label key={option.id} className="g-chip">
            <input
              type="radio"
              name={`${name}-${uid}`}
              className="g-chip-input"
              checked={option.id === value}
              onChange={() => onPick(option.id)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
