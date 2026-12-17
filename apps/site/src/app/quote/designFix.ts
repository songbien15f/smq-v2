/**
 * "AI fix" for one Design check problem (05/12): the smallest change, found by the rules, that makes a
 * `validateGuestDesign` problem go away without creating another.
 *
 * ## Rules, not a guess
 *
 * Nothing here asks a model. Each problem has a short list of candidate changes, tried in order from
 * the one that changes the design least to the one that changes it most, and a candidate is taken only
 * when core's own `validateGuestDesign` agrees: the problem's subject is clean afterwards and the
 * design has fewer problems than before. So a fix can never move a door onto a post, overlap another
 * door, or trade one problem for a new one — the same rules that raised the problem judge the answer.
 *
 * For an opening the order is:
 *   1. the same wall and size, slid to the nearest legal spot (a door that merely sits on a post);
 *   2. the same wall, the widest offered size that fits (a side-wall door too wide for any bay, R13);
 *   3. the same size on another wall — the end walls first, which take wide doors, then the other side;
 *   4. a smaller size on another wall;
 *   5. for "at most N" or a type the building does not offer, remove the extra opening.
 *
 * Nothing changes the building (bays, length) to make a door fit: that is a bigger change than the
 * guest asked about, and the problem's own sentence already offers it.
 *
 * Returns `null` when no candidate passes; the page then shows no button rather than one that fails.
 */

import {
  nearestLegalGuestOffset,
  refitGuestOpenings,
  validateGuestDesign,
  wallLength,
  GUEST_WINDOW_SILL,
  type GuestBuildingTypeSpec,
  type GuestDesignInput,
  type GuestDesignIssue,
  type GuestOpeningSpec,
  type WallSide,
} from '@sq/core/domain';
import { OPENING_SHORT, WALL_NAMES, ruleFor, shedOf, sizeLabel, snap } from './designOps';

export interface DesignFix {
  /** What the button will do, in a few words: "Make it 2.4 × 2.1 m". Shown beside the button. */
  preview: string;
  /** What was done, as a sentence, for the footer alert after the press. */
  done: string;
  design: GuestDesignInput;
  /** Every value that changed, old → new, for the assistant's change card ("Size: 3.0 × 2.1 m → 2.4 × 2.1 m"). */
  changes: string[];
}

type FixBody = Omit<DesignFix, 'changes'>;

const OPPOSITE: Record<WallSide, WallSide> = { front: 'back', back: 'front', left: 'right', right: 'left' };

function openingName(spec: GuestOpeningSpec): string {
  return spec.type === 'pa_door' ? 'PA door' : OPENING_SHORT[spec.type].toLowerCase();
}

/** True when `next` fixes `issue`: its subject is clean and the design has fewer problems overall. */
function passes(next: GuestDesignInput, type: GuestBuildingTypeSpec, subject: string, before: number): boolean {
  const after = validateGuestDesign(next, type);
  return after.length < before && !after.some((x) => x.path === subject || x.path.startsWith(`${subject}.`));
}

function fixOpening(
  design: GuestDesignInput,
  type: GuestBuildingTypeSpec,
  index: number,
  issue: GuestDesignIssue,
  before: number,
): FixBody | null {
  const spec = design.openings[index];
  if (spec === undefined) return null;
  const subject = `openings.${index}`;
  const name = openingName(spec);
  const rule = ruleFor(type, spec.type);

  // 5 first when the opening itself is not allowed: no position or size makes "too many" go away.
  if (rule === undefined || issue.message.startsWith('At most')) {
    const next = { ...design, openings: design.openings.filter((_, i) => i !== index) };
    const after = validateGuestDesign(next, type);
    if (after.length >= before) return null;
    return { preview: `Remove this ${name}`, done: `Removed the extra ${name}.`, design: next };
  }

  const shed = shedOf(design, type);
  if (shed === null) return null;
  const height = design.building.height;
  const fitsHeight = (s: { height: number }) => (spec.type === 'window' ? GUEST_WINDOW_SILL : 0) + s.height <= height;
  const offered = rule.sizes.filter(fitsHeight);
  const sameOffered = offered.some((s) => s.width === spec.size.width && s.height === spec.size.height);
  // Sizes to try below the current one, widest first; an unoffered size starts from the nearest below it.
  const smaller = offered
    .filter((s) => s.width < spec.size.width || (!sameOffered && s.width <= spec.size.width))
    .sort((a, b) => b.width - a.width || b.height - a.height);

  const centre = spec.offset + spec.size.width / 2;
  const tryAt = (wall: WallSide, size: { width: number; height: number }, near: number | null) => {
    const candidate: GuestOpeningSpec = { ...spec, wall, size: { ...size } };
    const run = wallLength(shed, wall);
    const wanted = snap(near === null ? (run - size.width) / 2 : near - size.width / 2);
    const fit = nearestLegalGuestOffset(design, type, index, candidate, wanted);
    if (!fit.ok) return null;
    const openings = design.openings.slice();
    openings[index] = { ...candidate, offset: fit.offset };
    const next = { ...design, openings };
    return passes(next, type, subject, before) ? next : null;
  };

  // 1. Same wall, same size, nearest legal spot.
  if (sameOffered) {
    const next = tryAt(spec.wall, spec.size, centre);
    if (next !== null) {
      return {
        preview: 'Slide it clear of the posts',
        done: `Moved the ${name} along the ${WALL_NAMES[spec.wall].toLowerCase()} wall so it clears the posts.`,
        design: next,
      };
    }
  }
  // 2. Same wall, the widest size that fits.
  for (const size of smaller) {
    const next = tryAt(spec.wall, size, centre);
    if (next !== null) {
      return {
        preview: `Make it ${sizeLabel(size)}`,
        done: `The ${sizeLabel(spec.size)} ${name} is now ${sizeLabel(size)}, the widest that fits a bay on the ${WALL_NAMES[spec.wall].toLowerCase()} wall.`,
        design: next,
      };
    }
  }
  // 3 and 4. Another wall: the end walls take wide doors, then the opposite wall.
  const sideWall = spec.wall === 'left' || spec.wall === 'right';
  const others: WallSide[] = sideWall ? ['front', 'back', OPPOSITE[spec.wall]] : [OPPOSITE[spec.wall], 'left', 'right'];
  const sizes = sameOffered ? [spec.size, ...smaller] : smaller;
  for (const size of sizes) {
    for (const wall of others) {
      const next = tryAt(wall, size, null);
      if (next === null) continue;
      const resized = size.width !== spec.size.width || size.height !== spec.size.height;
      return {
        preview: resized
          ? `Move it to the ${WALL_NAMES[wall].toLowerCase()} wall at ${sizeLabel(size)}`
          : `Move it to the ${WALL_NAMES[wall].toLowerCase()} wall`,
        done: resized
          ? `Moved the ${name} to the ${WALL_NAMES[wall].toLowerCase()} wall and made it ${sizeLabel(size)}.`
          : `Moved the ${sizeLabel(size)} ${name} to the ${WALL_NAMES[wall].toLowerCase()} wall.`,
        design: next,
      };
    }
  }
  return null;
}

function clamp(value: number, range: { min: number; max: number }): number {
  return Math.min(range.max, Math.max(range.min, value));
}

function fixBuilding(
  design: GuestDesignInput,
  type: GuestBuildingTypeSpec,
  issue: GuestDesignIssue,
  before: number,
): FixBody | null {
  const { limits } = type.config;
  const b = design.building;
  let building = b;
  let preview: string;
  let done: string;
  const bay = /^building\.bayWidths\.(\d+)$/.exec(issue.path);
  if (issue.path === 'building.span') {
    const span = clamp(b.span, limits.span);
    building = { ...b, span };
    preview = `Set the width to ${span} mm`;
    done = `The width is now ${span} mm.`;
  } else if (issue.path === 'building.height') {
    const h = clamp(b.height, limits.height);
    building = { ...b, height: h };
    preview = `Set the height to ${h} mm`;
    done = `The height is now ${h} mm.`;
  } else if (issue.path === 'building.roof') {
    const roof = type.config.roofs[0];
    if (roof === undefined) return null;
    const pitch = limits.pitchesByRoof[roof]?.[0] ?? b.pitchDeg;
    building = { ...b, roof, pitchDeg: pitch };
    preview = `Use a ${roof} roof`;
    done = `The roof is now ${roof}.`;
  } else if (issue.path === 'building.pitchDeg') {
    const pitches = limits.pitchesByRoof[b.roof] ?? [];
    const pitch = pitches.slice().sort((x, y) => Math.abs(x - b.pitchDeg) - Math.abs(y - b.pitchDeg))[0];
    if (pitch === undefined) return null;
    building = { ...b, pitchDeg: pitch };
    preview = `Use a ${pitch}° pitch`;
    done = `The roof pitch is now ${pitch}°.`;
  } else if (bay !== null) {
    const i = Number(bay[1]);
    const width = clamp(b.bayWidths[i] ?? 0, limits.bayWidth);
    building = { ...b, bayWidths: b.bayWidths.map((w, j) => (j === i ? width : w)) };
    preview = `Set bay ${i + 1} to ${width} mm`;
    done = `Bay ${i + 1} is now ${width} mm.`;
  } else {
    return null;
  }
  // A new size can strand a door; slide the doors back onto legal spots, as a size edit does.
  const next = refitGuestOpenings({ ...design, building }, type).design;
  return passes(next, type, issue.path, before) ? { preview, done, design: next } : null;
}

function fixColour(
  design: GuestDesignInput,
  type: GuestBuildingTypeSpec,
  issue: GuestDesignIssue,
  before: number,
): FixBody | null {
  const colour = type.config.colours.allowed[0];
  if (colour === undefined) return null;
  const keys = issue.path.split('.').slice(1);
  // A JSON copy, not `structuredClone`: that needs Safari 15.4, and the page still serves iOS 15 (17/12).
  const colours = JSON.parse(JSON.stringify(design.colours)) as Record<string, unknown>;
  let target = colours;
  for (const key of keys.slice(0, -1)) target = target[key] as Record<string, unknown>;
  const last = keys[keys.length - 1];
  if (last === undefined) return null;
  target[last] = colour;
  const next = { ...design, colours: colours as unknown as GuestDesignInput['colours'] };
  return passes(next, type, issue.path, before)
    ? { preview: `Use ${colour}`, done: `Changed to ${colour}.`, design: next }
    : null;
}

const m = (mm: number) => `${(mm / 1000).toFixed(2)} m`;

function openingLabel(spec: GuestOpeningSpec): string {
  return `${OPENING_SHORT[spec.type]} (${WALL_NAMES[spec.wall].toLowerCase()} wall, ${sizeLabel(spec.size)})`;
}

function openingChanges(a: GuestOpeningSpec, b: GuestOpeningSpec): string[] {
  const parts: string[] = [];
  if (a.wall !== b.wall) parts.push(`wall ${WALL_NAMES[a.wall]} → ${WALL_NAMES[b.wall]}`);
  if (a.size.width !== b.size.width || a.size.height !== b.size.height) {
    parts.push(`size ${sizeLabel(a.size)} → ${sizeLabel(b.size)}`);
  }
  if (a.offset !== b.offset) parts.push(`position along the wall ${m(a.offset)} → ${m(b.offset)}`);
  if (parts.length === 0 && JSON.stringify(a) !== JSON.stringify(b)) parts.push('details changed');
  return parts.length === 0 ? [] : [`${openingLabel(a)}: ${parts.join(', ')}`];
}

function flatten(value: unknown, prefix: string, out: Map<string, string>): void {
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) flatten(v, prefix === '' ? k : `${prefix} ${k}`, out);
  } else {
    out.set(prefix, String(value));
  }
}

/** The values that differ between two designs, one line each, in the guest's words. */
export function describeDesignChanges(before: GuestDesignInput, after: GuestDesignInput): string[] {
  const lines: string[] = [];
  const a = before.building;
  const b = after.building;
  if (a.span !== b.span) lines.push(`Width: ${m(a.span)} → ${m(b.span)}`);
  if (a.height !== b.height) lines.push(`Height: ${m(a.height)} → ${m(b.height)}`);
  if (a.roof !== b.roof) lines.push(`Roof: ${a.roof} → ${b.roof}`);
  if (a.pitchDeg !== b.pitchDeg) lines.push(`Roof pitch: ${a.pitchDeg}° → ${b.pitchDeg}°`);
  const bays = Math.max(a.bayWidths.length, b.bayWidths.length);
  for (let i = 0; i < bays; i++) {
    const x = a.bayWidths[i];
    const y = b.bayWidths[i];
    if (x === y) continue;
    if (x === undefined) lines.push(`Bay ${i + 1}: added, ${m(y ?? 0)}`);
    else if (y === undefined) lines.push(`Bay ${i + 1}: removed`);
    else lines.push(`Bay ${i + 1}: ${m(x)} → ${m(y)}`);
  }

  const xs = before.openings;
  const ys = after.openings;
  if (ys.length < xs.length) {
    // A fix removes at most one opening: find it, then compare the rest shifted by one.
    let removed = xs.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(ys[i]));
    if (removed === -1) removed = xs.length - 1;
    const kept = xs.filter((_, i) => i !== removed);
    const gone = xs[removed];
    if (gone !== undefined) lines.push(`${openingLabel(gone)}: removed`);
    kept.forEach((x, i) => {
      const y = ys[i];
      if (y !== undefined) lines.push(...openingChanges(x, y));
    });
  } else {
    xs.forEach((x, i) => {
      const y = ys[i];
      if (y !== undefined) lines.push(...openingChanges(x, y));
    });
    for (const y of ys.slice(xs.length)) lines.push(`${openingLabel(y)}: added`);
  }

  const ca = new Map<string, string>();
  const cb = new Map<string, string>();
  flatten(before.colours, '', ca);
  flatten(after.colours, '', cb);
  for (const [key, value] of cb) {
    const old = ca.get(key);
    if (old !== value) lines.push(`Colour (${key}): ${old ?? '—'} → ${value}`);
  }
  return lines;
}

/** The rule-based fix for one problem, or null when none passes the rules. */
export function fixForIssue(
  design: GuestDesignInput,
  type: GuestBuildingTypeSpec,
  issue: GuestDesignIssue,
): DesignFix | null {
  const before = validateGuestDesign(design, type).length;
  const opening = /^openings\.(\d+)(\.|$)/.exec(issue.path);
  let body: FixBody | null = null;
  if (opening !== null) body = fixOpening(design, type, Number(opening[1]), issue, before);
  else if (issue.path.startsWith('building.')) body = fixBuilding(design, type, issue, before);
  else if (issue.path.startsWith('colours.')) body = fixColour(design, type, issue, before);
  return body === null ? null : { ...body, changes: describeDesignChanges(design, body.design) };
}
