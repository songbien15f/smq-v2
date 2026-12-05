'use client';

/**
 * "Design check" as a chip on the stage (05/12: the Ridge / Bays / Roof / Walls chips beside it are
 * gone to give the 2D/3D view room; the top bar's "Design summary" carries those figures).
 *
 * ## Why a chip
 *
 * The findings belong to different groups (a bay width to Size, a corner window to Doors), so they cannot
 * be a tab of the controls card and they are not a step. A chip on the stage keeps
 * them one press away without spending a third of the card on a list that is usually empty.
 *
 * ## Two shapes, one list
 *
 * From 768 px up the list is a popover anchored to the chip; on a phone it expands **under the chip row**
 * as a full-width row, because a popover floating over a small screen is a thing to chase. Both close on
 * Escape, on a press outside, and put focus back on the chip; a press on a finding closes the list and
 * takes the guest to that control (`focusSelector` opens the group too).
 *
 * The list shows `review` items first, then `note`; `ok` items are hidden — "Nothing to flag" is the
 * sentence that covers them.
 *
 * ## The same problems the rail dots show (05/12)
 *
 * The rail's dots count `validateGuestDesign` problems (a door over a post, an opening off its wall),
 * which the assessment does not produce. The chip read only the assessment, so it stayed green beside a
 * dotted Doors button. Those problems are now `review` items here too, first in the list, each taking
 * the guest to its group.
 */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { validateGuestDesign, type AssessmentItem } from '@sq/core/domain';
import { applyDesignFix } from '../assistantStore';
import { fixForIssue, type DesignFix } from '../designFix';
import { usePanels } from '../panels';
import { useAssistantOffered } from './AssistantPanel';
import { groupForIssuePath, panelIdFor } from './ControlAccordion';
import { CheckItem, useAssessment } from './DesignCheck';
import { IconAlert, IconCheck, IconInfo } from './icons';

export function DesignCheckChip({ design, type }: { design: Parameters<typeof useAssessment>[0]; type: Parameters<typeof useAssessment>[1] }) {
  const assessment = useAssessment(design, type);
  /* The rail-dot problems, as `review` findings that open the group they belong to. */
  /* Each carries its rule-based "AI fix" when one passes `validateGuestDesign` (designFix.ts). */
  const problems = useMemo<(AssessmentItem & { fix: DesignFix | null })[]>(
    () =>
      validateGuestDesign(design, type).map((issue) => ({
        level: 'review',
        title: issue.message,
        detail: 'This has to change before the request can be sent.',
        focus: `#${panelIdFor(groupForIssuePath(issue.path))}`,
        fix: fixForIssue(design, type, issue),
      })),
    [design, type],
  );
  const items = useMemo<(AssessmentItem & { fix?: DesignFix | null })[]>(
    () => [...problems, ...assessment],
    [problems, assessment],
  );
  /*
   * A fix goes through the assistant: its thread shows the change, old → new, with Undo, and the guest
   * can carry on talking about it. The list stays open, so the next problem can be fixed in place.
   */
  const assistantOffered = useAssistantOffered();
  const applyFix = (fix: DesignFix, problem: string) => applyDesignFix(fix, problem, assistantOffered);
  const bp = usePanels((s) => s.bp);
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  /** Placement of the popover relative to the chip, measured: it opens upwards and stays in the stage. */
  const [place, setPlace] = useState<{ left: number; maxHeight: number } | null>(null);

  const reviews = items.filter((item) => item.level === 'review');
  const notes = items.filter((item) => item.level === 'note');
  // Reviews first: an issue that changes the quote outranks a remark that explains it.
  const shown = [...reviews, ...notes];
  const phone = bp === 'phone';

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) chipRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true);
    };
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target === null) return;
      if (chipRef.current?.contains(target) === true) return;
      if (popRef.current?.contains(target) === true) return;
      close(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  /*
   * One sentence, used as both the visible label and the accessible name, so they cannot drift apart.
   * "to check" does not change with the number ("1 to check", "2 to check"); a note does ("1 note",
   * "2 notes") — which is exactly the bug this replaced, a chip reading "1 notes".
   */
  /*
   * Where the popover goes.
   *
   * The chip row sits at the **bottom** of the stage (it is the summary strip), so a popover opening
   * downwards fell outside the clipped workspace and showed as a thin white strip (review, round 5b).
   * It opens upwards instead, with two numbers measured rather than guessed:
   *
   *   maxHeight — the gap between the chip's top and the stage's top, less the 8 px anchor gap, so it
   *               scrolls inside instead of growing past the stage on a short screen (1024×600);
   *   left      — the chip's left edge clamped so the panel stays inside the stage horizontally, which
   *               matters because the card opening moves the chip row.
   *
   * Re-measured on resize: the workspace moves when the assistant column or the card opens.
   */
  useLayoutEffect(() => {
    if (!open || phone) return undefined;
    const measure = () => {
      const chip = chipRef.current?.getBoundingClientRect();
      const stage = chipRef.current?.closest('.g-design-stage')?.getBoundingClientRect();
      if (chip === undefined || stage === undefined) return;
      // The same 420 as `.g-check-pop`'s width: two numbers here would clamp against the wrong box.
      const width = Math.min(420, stage.width - 16);
      const left = Math.min(Math.max(chip.left - stage.left, 8), Math.max(8, stage.width - width - 8));
      const maxHeight = Math.max(140, Math.round(chip.top - stage.top - 8));
      setPlace({ left: Math.round(left - (chip.left - stage.left)), maxHeight });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, phone]);

  /*
   * On a phone the list is a row inside the scrolling page, and the summary bar is fixed to the bottom:
   * opening it under the fold is the same as not opening it. `scrollIntoView` with `block: 'nearest'`
   * keeps the movement small, the CSS `scroll-margin-bottom` reserves the bar's height, and a person who
   * asked for reduced motion gets no smooth scrolling.
   */
  useEffect(() => {
    if (!open || !phone) return;
    const sheet = popRef.current;
    if (sheet === null) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /*
     * `block: 'end'`, not `'nearest'`: a row that is technically inside the viewport can still be under
     * the fixed summary bar, and `'nearest'` does not move it. Aligning the bottom is what makes the
     * row's `scroll-margin-bottom` (the bar's height) do its job.
     */
    sheet.scrollIntoView({ block: 'end', behavior: reduced ? 'auto' : 'smooth' });
  }, [open, phone]);

  const label =
    reviews.length > 0
      ? `${reviews.length} to check`
      : notes.length === 0
        ? 'Nothing to flag'
        : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`;

  const Icon = reviews.length > 0 ? IconAlert : notes.length > 0 ? IconInfo : IconCheck;
  const tone = reviews.length > 0 ? 'review' : notes.length > 0 ? 'note' : 'ok';

  const list =
    shown.length === 0 ? (
      <p className="g-check-none">
        Nothing needs your attention. An estimator checks every design before quoting.
      </p>
    ) : (
      <ul className="g-check-list">
        {shown.map((item) => (
          <CheckItem
            key={`${item.level}:${item.title}`}
            item={item}
            onGo={() => close(false)}
            fix={item.fix}
            onFix={applyFix}
          />
        ))}
      </ul>
    );

  return (
    <>
      <li className="g-stat g-stat-check">
        <button
          ref={chipRef}
          type="button"
          className={`g-check-chip g-check-chip-${tone}`}
          aria-label={`Design check — ${label}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            if (open) close(true);
            else setOpen(true);
          }}
        >
          <Icon />
          <span>{label}</span>
        </button>

        {open && !phone ? (
          <div
            ref={popRef}
            id={panelId}
            className="g-check-pop"
            role="dialog"
            aria-label="Design check"
            style={
              place === null
                ? undefined
                : { left: place.left, right: 'auto', maxHeight: place.maxHeight }
            }
          >
            <h3 className="g-check-pop-title">Design check</h3>
            {list}
            <p className="g-hint">Rules, not a guess. An estimator checks every design before quoting.</p>
          </div>
        ) : null}
      </li>

      {open && phone ? (
        /* A full-width row under the chips: nothing floats over a 390 px screen. */
        <li className="g-stat g-check-sheet">
          <div ref={popRef} id={panelId} className="g-check-sheet-inner" role="region" aria-label="Design check">
            {list}
            <p className="g-hint">Rules, not a guess. An estimator checks every design before quoting.</p>
          </div>
        </li>
      ) : null}
    </>
  );
}
