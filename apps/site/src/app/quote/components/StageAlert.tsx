'use client';

import { useMemo } from 'react';
import { validateGuestDesign, type GuestBuildingTypeSpec, type GuestDesignInput } from '@sq/core/domain';
import { applyDesignFix } from '../assistantStore';
import { useDesignAlert } from '../designAlert';
import { fixForIssue } from '../designFix';
import { useAssistantOffered } from './AssistantPanel';
import { IconAlert, IconSparkle } from './icons';

/**
 * One line at the foot of the workspace saying what is wrong with the last choice (05/12).
 *
 * The line used to sit in the left card, in two places: under the Doors steppers (a refused change)
 * and at the bottom of each group (the design's problems). Both were in a narrow card and usually below
 * the fold, so a guest pressed "+" and saw nothing happen. Now there is one line on the stage, beside
 * the design check chip:
 * - a refused change first, because it answers the press the guest just made;
 * - otherwise the design's first problem, with "+N more" when there are others. The chip lists them
 *   all.
 * - the problem shown carries the same "AI fix" as its row in the chip's list (05/12).
 *
 * The live region is always in the DOM, so a screen reader announces the text when it appears.
 */
export function StageAlert({ design, type }: { design: GuestDesignInput; type: GuestBuildingTypeSpec }) {
  const refused = useDesignAlert(design);
  const problems = useMemo(() => validateGuestDesign(design, type), [design, type]);
  const text = refused ?? problems[0]?.message ?? null;
  const more = refused === null ? problems.length - 1 : problems.length;
  const first = problems[0];
  const assistantOffered = useAssistantOffered();
  const fix = useMemo(
    () => (refused === null && first !== undefined ? fixForIssue(design, type, first) : null),
    [refused, first, design, type],
  );

  return (
    <div className="g-stage-alert-slot" aria-live="polite">
      {text === null ? null : (
        <p className="g-stage-alert" title={text}>
          <IconAlert />
          <span className="g-stage-alert-text">{text}</span>
          {more > 0 ? <span className="g-stage-alert-more">+{more} more</span> : null}
          {fix === null ? null : (
            <button
              type="button"
              className="g-check-fix-btn g-stage-alert-fix"
              aria-label={`AI fix: ${fix.preview}`}
              title={fix.preview}
              onClick={() => applyDesignFix(fix, first?.message ?? '', assistantOffered)}
            >
              <IconSparkle />
              AI fix
            </button>
          )}
        </p>
      )}
    </div>
  );
}
