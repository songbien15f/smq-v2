'use client';

import { useEffect, useRef, useState } from 'react';
import type { GuestBuildingTypeSpec, GuestDesignInput } from '@sq/core/domain';
import { signOut, useGuestAccount } from '../account';
import { STEPS, type GuestStep } from '../store';
import { shortLine } from '../summary';
import { AccountDialog } from './AccountDialog';
import { StartOverDialog } from './StepFooter';
import { STEP_LABELS } from './StepTabs';
import { IconChevronLeft, IconShed } from './icons';

const SUBTITLES: Record<GuestStep, string> = {
  start: 'New design',
  design: 'Build',
  send: 'Check & send',
};

/**
 * The phone's app bar (plan guest-mobile-app, 17/12): one row that stands in for the site header, the
 * three step tabs, the panel heading and the footer below 768 px and on a phone held sideways.
 *
 * Back (the logo on ①), the step's name — the building and its size on ② —, "Step N of 3", three
 * progress bars that also move between steps, and a ⋮ menu with the account and Start over. The desktop
 * header stays mounted (hidden) so the account session still starts there.
 */
export function PhoneAppBar({
  step,
  design,
  type,
  hasDesign,
  onGo,
  onStartOver,
}: {
  step: GuestStep;
  design: GuestDesignInput | null;
  type: GuestBuildingTypeSpec | undefined;
  hasDesign: boolean;
  onGo: (step: GuestStep) => void;
  onStartOver: () => void;
}) {
  const index = STEPS.indexOf(step);
  const prev = index > 0 ? STEPS[index - 1]! : null;
  const status = useGuestAccount((s) => s.status);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const startOver = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      menuBtn.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (box.current !== null && !box.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [menuOpen]);

  const title =
    step === 'design' && design !== null ? shortLine(design, type) : step === 'start' ? 'Start' : 'Send';

  return (
    <div className="g-appbar">
      {prev === null ? (
        <span className="g-appbar-icon g-appbar-logo" aria-hidden="true">
          <IconShed />
        </span>
      ) : (
        <button
          type="button"
          className="g-appbar-icon"
          aria-label={`Back to ${STEP_LABELS[prev].long}`}
          onClick={() => onGo(prev)}
        >
          <IconChevronLeft />
        </button>
      )}

      <div className="g-appbar-text">
        <p className="g-appbar-title">{title}</p>
        <p className="g-appbar-sub">
          Step {index + 1} of 3 · {SUBTITLES[step]}
        </p>
      </div>

      <nav className="g-appbar-steps" aria-label="Quote steps">
        {STEPS.map((s, i) => (
          <button
            key={s}
            type="button"
            className="g-appbar-step"
            data-state={i < index ? 'done' : i === index ? 'current' : 'todo'}
            aria-current={i === index ? 'step' : undefined}
            aria-label={`Step ${i + 1}: ${STEP_LABELS[s].long}`}
            onClick={() => (i === index ? undefined : onGo(s))}
          />
        ))}
      </nav>

      <div className="g-appbar-more" ref={box}>
        <button
          ref={menuBtn}
          type="button"
          className="g-appbar-icon"
          aria-label="More"
          aria-expanded={menuOpen}
          aria-controls="g-appbar-menu"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
            <circle cx="5" cy="12" r="1.9" />
            <circle cx="12" cy="12" r="1.9" />
            <circle cx="19" cy="12" r="1.9" />
          </svg>
        </button>
        {menuOpen ? (
          <ul id="g-appbar-menu" className="g-account-menu g-appbar-menu">
            {status === 'signed-in' ? (
              <>
                <li>
                  <a href="/quote/account">My profile</a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOut();
                    }}
                  >
                    Sign out
                  </button>
                </li>
              </>
            ) : status === 'signed-out' ? (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setSignInOpen(true);
                  }}
                >
                  Sign in
                </button>
              </li>
            ) : null}
            {hasDesign ? (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    startOver.current?.showModal();
                  }}
                >
                  Start over
                </button>
              </li>
            ) : null}
            <li className="g-appbar-menu-note">Your design is saved on this device</li>
          </ul>
        ) : null}
      </div>

      <AccountDialog open={signInOpen} onClose={() => setSignInOpen(false)} />
      <StartOverDialog dialogRef={startOver} onStartOver={onStartOver} idPrefix="g-appbar-startover" />
    </div>
  );
}
