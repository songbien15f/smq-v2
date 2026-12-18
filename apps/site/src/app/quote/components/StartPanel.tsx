'use client';

import { useEffect, useRef, useState } from 'react';
import type { GuestBuildingTypeSpec, GuestDesignInput } from '@sq/core/domain';
import { nationalMobile } from '../mobile';
import { contactStarted, contactValid, forgetMyDetails, updateContact, chooseType, useGuest, type ContactDraft, type GuestStep } from '../store';
import { needsDesign } from '../summary';
import { guestDesignFromType } from '@sq/core/domain';
import { AddressPanel } from './AddressPanel';
import { SentRequests } from './SentRequests';
import { TypeCard } from './TypeCard';
import { preload3d } from '../preload3d';
import { IconChevronRight } from './icons';

type TypesState =
  | { status: 'loading' }
  | { status: 'ready'; types: readonly GuestBuildingTypeSpec[] }
  | { status: 'failed'; message: string };

/**
 * Step ① "Start" (plan G-a2 S4): building type, address, contact details and the free-text request,
 * all in one place.
 *
 * The customer asked for this order — type, then address, then who they are (Q2, reversing D-T4).
 * The advantage is on their side: the company can ring a visitor back even if they never finish the
 * design, and the contact details are already there when they do.
 *
 * ## What is locked, and why
 *
 * ②③ unlock when the type, the address and enough of the contact details are present. The address
 * must come from the suggestions (`AddressPanel`), because a wind region cannot be estimated from a
 * typed suburb — the suburb list is the fallback and the manual fields are the last resort.
 *
 * ## The contact details are remembered on this device
 *
 * `store.ts` keeps the name, mobile and email in `localStorage` (`sq.guest.contact`, 90 days) so a
 * reload, Start over or a new design does not clear them (18/12). "Clear my details" or Sign out forgets them.
 */

const MOBILE_HINT = '0412 345 678';
/** How many cards the Guest page offers today; only shapes the loading placeholder. */
const TYPE_PLACEHOLDERS = 6;

export function StartPanel({
  types,
  design,
  contact,
  onRetry,
  onChooseType,
  nextStep,
  onNext,
}: {
  types: TypesState;
  design: GuestDesignInput | null;
  contact: ContactDraft;
  onRetry: () => void;
  onChooseType: (type: GuestBuildingTypeSpec) => void;
  nextStep: GuestStep;
  onNext: (step: GuestStep) => void;
}) {
  const type = types.status === 'ready' ? types.types.find((t) => t.id === design?.typeId) : undefined;
  /*
   * Set by `hydrate` when a saved draft pointed at a type the vendor has since switched off. The draft
   * was dropped (the address kept); this says so once, in plain words, rather than leaving a summary
   * bar naming a type that does not exist.
   */
  const droppedType = useGuest((s) => s.droppedType);
  const [touched, setTouched] = useState<Partial<Record<keyof ContactDraft, boolean>>>({});
  /*
   * A refused step (§ Phase A) points at one box. Focusing it cannot produce a blur, so the inline
   * error would never appear on its own; this is what makes it appear.
   */
  const startProblem = useGuest((s) => s.startProblem);
  const shown = {
    ...touched,
    ...(startProblem === null ? {} : { [startProblem]: true }),
  } as Partial<Record<keyof ContactDraft, boolean>>;

  const ready = design !== null && design.site !== undefined && contactStarted(contact);
  const canContinue = ready && contactValid(contact);
  /** Which of ①'s first two questions a refused Continue pointed at; cleared once it is answered. */
  const [missing, setMissing] = useState<'type' | 'address' | null>(null);
  const missingType = missing === 'type' && design === null;
  const missingAddress = missing === 'address' && design !== null && design.site === undefined;

  /*
   * Continue with something still missing (asked 18/12: "click ko có phản hồi gì"). The button is no
   * longer `disabled` — a disabled button cannot answer — so a press scrolls to the first missing
   * answer in page order (type, address, first name, last name, email, mobile), shows its inline
   * error, focuses it and shakes it once with a red ring.
   */
  const flagMissing = (): void => {
    let box: HTMLElement | null = null;
    let input: HTMLElement | null = null;
    if (design === null) {
      setMissing('type');
      box = document.querySelector<HTMLElement>('.g-start-section[aria-labelledby="g-start-type"] .g-type-grid');
    } else if (design.site === undefined) {
      setMissing('address');
      box = document.querySelector<HTMLElement>('.g-start-section[aria-labelledby="g-start-address"]');
      input = box?.querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled])') ?? null;
    } else {
      const field: keyof ContactDraft =
        contact.firstName.trim() === ''
          ? 'firstName'
          : contact.lastName.trim() === ''
            ? 'lastName'
            : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim())
              ? 'email'
              : 'mobile';
      setTouched((t) => ({ ...t, [field]: true }));
      const id = { firstName: 'g-first-name', lastName: 'g-last-name', email: 'g-email', mobile: 'g-mobile' }[field as 'firstName'];
      input = document.getElementById(id);
      box = input?.closest<HTMLElement>('.g-field') ?? input;
    }
    if (box === null) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    input?.focus({ preventScroll: true });
    const target = box;
    // After the smooth scroll has mostly landed, so the shake is seen rather than played off-screen.
    window.setTimeout(() => {
      target.classList.remove('g-attention');
      void target.offsetWidth;
      target.classList.add('g-attention');
      window.setTimeout(() => target.classList.remove('g-attention'), 1000);
    }, reduce ? 0 : 350);
  };

  return (
    <div className="g-start">
      {droppedType === null ? null : (
        <p className="g-notice" role="status">
          The building you were designing is no longer available, so its design was cleared. Pick a building
          below to start again.
        </p>
      )}

      <SentRequests types={types.status === 'ready' ? types.types : null} />

      <section className="g-start-section" aria-labelledby="g-start-type">
        <h3 id="g-start-type" className="g-section-title">
          1. What are you building?
        </h3>
        <TypePanel types={types} design={design} onRetry={onRetry} onPick={onChooseType} />
        {missingType ? (
          <p className="g-field-error" role="alert">
            Pick a building to continue.
          </p>
        ) : null}
      </section>

      {/*
        Always shown (asked 18/12): a visitor sees all three questions before answering the first. The
        address lives on the design, so until a building is picked the field is locked and says why.
      */}
      <section
        className={`g-start-section${design === null ? ' is-locked' : ''}`}
        aria-labelledby="g-start-address"
      >
        <h3 id="g-start-address" className="g-section-title">
          2. Where will it be built?
        </h3>
        {design === null ? (
          <p className="g-section-hint" id="g-address-locked">
            Pick a building above first, then enter its address here.
          </p>
        ) : null}
        <fieldset
          className="g-fieldset-plain"
          disabled={design === null}
          aria-describedby={design === null ? 'g-address-locked' : undefined}
        >
          {/* The estimate now renders inside AddressPanel, beside the address it describes. */}
          <AddressPanel
            enclosure={type?.config.enclosure ?? 'enclosed'}
            mode={type?.config.mode ?? 'design'}
          />
        </fieldset>
        {missingAddress ? (
          <p className="g-field-error" role="alert">
            Enter the address and pick it from the list to continue.
          </p>
        ) : null}
      </section>

      <section className="g-start-section" aria-labelledby="g-start-contact">
        <h3 id="g-start-contact" className="g-section-title">
          3. How can we reach you?
        </h3>
        <p className="g-required-note">
          <span className="g-required" aria-hidden="true">*</span> required
        </p>
        <div className="g-contact-grid">
          <div className="g-field">
            <label className="g-label" htmlFor="g-first-name">
              First name<span className="g-required" aria-hidden="true">*</span>
            </label>
            <input
              id="g-first-name"
              className="g-input"
              type="text"
              autoComplete="given-name"
              maxLength={60}
              required
              aria-required="true"
              value={contact.firstName}
              onChange={(e) => updateContact({ firstName: e.target.value }, type)}
              onBlur={() => setTouched((t) => ({ ...t, firstName: true }))}
              aria-invalid={shown.firstName === true && contact.firstName.trim() === ''}
            />
            {shown.firstName === true && contact.firstName.trim() === '' ? (
              <p className="g-field-error">Enter your first name.</p>
            ) : null}
          </div>
          <div className="g-field">
            <label className="g-label" htmlFor="g-last-name">
              Last name<span className="g-required" aria-hidden="true">*</span>
            </label>
            <input
              id="g-last-name"
              className="g-input"
              type="text"
              autoComplete="family-name"
              maxLength={60}
              required
              aria-required="true"
              value={contact.lastName}
              onChange={(e) => updateContact({ lastName: e.target.value }, type)}
              onBlur={() => setTouched((t) => ({ ...t, lastName: true }))}
              aria-invalid={shown.lastName === true && contact.lastName.trim() === ''}
            />
            {shown.lastName === true && contact.lastName.trim() === '' ? (
              <p className="g-field-error">Enter your last name.</p>
            ) : null}
          </div>
          <div className="g-field">
            <label className="g-label" htmlFor="g-email">
              Email address<span className="g-required" aria-hidden="true">*</span>
            </label>
            <input
              id="g-email"
              className="g-input"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              aria-required="true"
              value={contact.email}
              onChange={(e) => updateContact({ email: e.target.value }, type)}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              aria-invalid={
                shown.email === true && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim())
              }
            />
            {shown.email === true && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim()) ? (
              <p className="g-field-error">Enter an email address we can reply to.</p>
            ) : null}
          </div>
          <div className="g-field">
            <label className="g-label" htmlFor="g-mobile">
              Mobile<span className="g-required" aria-hidden="true">*</span>
            </label>
            <div className="g-input-with-prefix">
              <span className="g-input-prefix" aria-hidden="true">
                +61
              </span>
              <input
                id="g-mobile"
                className="g-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                maxLength={15}
                required
                aria-required="true"
                placeholder={MOBILE_HINT}
                value={contact.mobile}
                onChange={(e) => updateContact({ mobile: e.target.value }, type)}
                onBlur={() => {
                  setTouched((t) => ({ ...t, mobile: true }));
                  const pretty = nationalMobile(contact.mobile);
                  if (pretty !== null && pretty !== contact.mobile) updateContact({ mobile: pretty }, type);
                }}
                aria-invalid={shown.mobile === true && !contactValid({ ...contact, firstName: 'x', lastName: 'x', email: 'a@b.co' })}
              />
            </div>
            {shown.mobile === true && !contactValid({ ...contact, firstName: 'x', lastName: 'x', email: 'a@b.co' }) ? (
              <p className="g-field-error">Enter an Australian mobile, e.g. 0412 345 678.</p>
            ) : null}
          </div>
        </div>
        <p className="g-contact-note">
          Your name, mobile and email are remembered on this device for your next quote.{' '}
          {[contact.firstName, contact.lastName, contact.mobile, contact.email].some((v) => v.trim() !== '') ? (
            <button type="button" className="g-link-btn g-contact-clear" onClick={forgetMyDetails}>
              Clear my details
            </button>
          ) : null}
        </p>
      </section>

      <section className="g-start-section" aria-labelledby="g-start-request">
        <h3 id="g-start-request" className="g-section-title">
          4. Anything else we should know?
        </h3>
        <div className="g-field">
          <label className="g-label" htmlFor="g-additional-request">
            Additional Request <span className="g-optional">(optional)</span>
          </label>
          <textarea
            id="g-additional-request"
            className="g-input g-textarea"
            rows={6}
            maxLength={4000}
            placeholder="Tell us about your site, approvals, access, or anything else that matters."
            value={contact.additionalRequest}
            onChange={(e) => updateContact({ additionalRequest: e.target.value }, type)}
          />
        </div>
      </section>

      {type !== undefined && !needsDesign(type) ? (
        <p className="g-panel-lead">
          We&rsquo;ll be in touch to discuss your house. You can send your details now — there&rsquo;s nothing to design
          here.
        </p>
      ) : null}

      <div className="g-start-next">
        <button
          type="button"
          className="g-btn g-btn-primary"
          onClick={() => (canContinue ? onNext(nextStep) : flagMissing())}
        >
          <span>
            Continue to <span className="g-wide-only">{nextStep === 'send' ? 'Send request' : 'Building'}</span>
            <span className="g-narrow-only">{nextStep === 'send' ? 'Send' : 'Build'}</span>
          </span>
          <IconChevronRight />
        </button>
        {canContinue || !ready ? null : (
          <p className="g-hint">Fill in your contact details to continue.</p>
        )}
      </div>
    </div>
  );
}

/**
 * The six type cards (override §5 `TypeCard`).
 *
 * Picking a card unlocks the rest of the page and starts the design from that type's defaults,
 * keeping an address already entered. Switching type after the design has changed asks first, since
 * the new type starts from its own defaults.
 */
function TypePanel({
  types,
  design,
  onRetry,
  onPick,
}: {
  types: TypesState;
  design: GuestDesignInput | null;
  onRetry: () => void;
  onPick: (type: GuestBuildingTypeSpec) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<GuestBuildingTypeSpec | null>(null);
  const selectedId = design?.typeId ?? null;
  useEffect(() => {
    if (selectedId !== null) preload3d();
  }, [selectedId]);

  const pick = (type: GuestBuildingTypeSpec) => {
    if (design === null || design.typeId === type.id || types.status !== 'ready') {
      chooseType(type);
      return;
    }
    const current = types.types.find((t) => t.id === design.typeId);
    if (current === undefined || !isChanged(design, current)) {
      chooseType(type);
      return;
    }
    setPending(type);
    dialog.current?.showModal();
  };

  if (types.status === 'loading') {
    // Placeholder cards the same shape as the real ones, so the sections below don't jump when
    // the list arrives (the one-line message caused a 0.26 layout shift on a phone).
    return (
      <div className="g-type-grid" role="status" aria-label="Loading building types">
        {Array.from({ length: TYPE_PLACEHOLDERS }, (_, i) => (
          <div key={i} className="g-type-card g-type-skeleton" aria-hidden="true">
            <span className="g-type-icon" />
            <span className="g-type-text">
              <span className="g-skel-line g-skel-name" />
              <span className="g-skel-line" />
              <span className="g-skel-line g-skel-short" />
            </span>
          </div>
        ))}
      </div>
    );
  }
  if (types.status === 'failed') {
    return (
      <div className="g-error" role="alert">
        <span>{types.message}</span>
        <button type="button" className="g-btn g-btn-outline" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  if (types.types.length === 0) {
    return (
      <div className="g-card">
        <p className="g-type-none">Online design is unavailable right now.</p>
        <p className="g-panel-lead">
          Please <a href="/#enquire">send us a message</a> and our team will help you with your building.
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="g-type-grid">
        {types.types.map((type) => (
          <TypeCard key={type.id} type={type} selected={type.id === selectedId} onPick={pick} />
        ))}
      </div>

      <dialog ref={dialog} className="g-dialog" aria-labelledby="g-switch-title" onClose={() => setPending(null)}>
        <h2 id="g-switch-title">Switch to {pending?.name ?? 'another building'}?</h2>
        <p>Your size, doors and colours go back to the new building&rsquo;s starting design. Your address is kept.</p>
        <form method="dialog" className="g-dialog-actions">
          <button type="submit" className="g-btn g-btn-outline" autoFocus>
            Keep my design
          </button>
          <button
            type="submit"
            className="g-btn g-btn-danger"
            onClick={() => {
              if (pending !== null) onPick(pending);
            }}
          >
            Switch building
          </button>
        </form>
      </dialog>
    </>
  );
}

/** Whether the guest has changed the design away from its type's starting point. */
function isChanged(design: GuestDesignInput, type: GuestBuildingTypeSpec): boolean {
  const start = guestDesignFromType(type, design.site);
  const shape = (d: GuestDesignInput) => JSON.stringify([d.building, d.openings, d.colours]);
  return shape(design) !== shape(start);
}
