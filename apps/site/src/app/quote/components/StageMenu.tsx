'use client';

/**
 * A drop-down menu for the stage's 3D toolbar: "View mode" (a choice) and "Elevations" (a command).
 *
 * ## Why it is a component of its own
 *
 * The two menus share every hard part — the keyboard model, closing on an outside press, staying inside
 * the window at 390 px — and only differ in what an item means. Writing it twice would let the two drift
 * apart in exactly the details a keyboard user notices. `apps/site` had no menu to reuse: the design
 * check is a popover with links, and the address box is a combobox, and neither has a `menuitem`.
 *
 * ## What the button and the menu promise a screen reader
 *
 * The button keeps a fixed name ("View mode", "Elevations") and reports `aria-expanded`; the current
 * choice is a checked `menuitemradio` inside the menu, never a change to the button's text. Elevations
 * are `menuitem`s with no check, because after the guest orbits, a tick would name a view the camera has
 * left. The menu is `role="menu"` and only one is open at a time — `Stage` owns that state.
 *
 * ## Keyboard
 *
 * Enter, Space or ArrowDown opens and focuses the checked item (or the first). Up/Down move, Home/End
 * jump, Enter or Space chooses and closes, Escape closes and returns focus to the button, and Tab
 * closes without swallowing the key so focus leaves normally.
 *
 * ## Hover (14/12)
 *
 * With a mouse the menu opens as the pointer comes onto the button and closes a moment after it leaves
 * the button and the menu, so there is no click to find what is inside. A hover-open does not move the
 * focus (the pointer is the one reading it); a click or a key still does. Touch is unchanged: a tap.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { IconChevronDown, IconCheck } from './icons';

export interface StageMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

export interface StageMenuProps {
  /** The button's name (aria-label and tooltip). Fixed: the choice is shown inside the menu. */
  label: string;
  /** The button's icon. */
  icon: React.ReactNode;
  items: StageMenuItem[];
  /**
   * `menuitemradio` for a choice between states (checked item marked), `menuitem` for a command that
   * happens once and leaves no state.
   */
  kind: 'radio' | 'command';
  /** For `kind="radio"`: the id of the item in effect. Ignored for a command. */
  checkedId?: string;
  onSelect: (id: string) => void;
  /** Open state is the caller's, so only one menu can be open at a time. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Extra class for the button, so it can match its neighbours' size. */
  buttonClassName?: string;
}

export function StageMenu({
  label,
  icon,
  items,
  kind,
  checkedId,
  onSelect,
  open,
  onOpenChange,
  buttonClassName = 'g-stage-btn',
}: StageMenuProps) {
  const menuId = useId();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  /**
   * Which way the menu opens out of its button. The phone toolbar runs to both edges, so a menu under
   * the last button would otherwise hang off the screen; measured rather than assumed, because the
   * buttons move with the tab widths.
   */
  const [align, setAlign] = useState<'left' | 'right'>('left');
  /** Set when the open came from a hover, so the focus stays where it was. */
  const byHover = useRef(false);
  /** The menu now open was opened by a hover (cleared when it closes). */
  const hoverOpen = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
  }, []);

  /** Set after a choice or Esc: the pointer must leave before a hover opens the menu again. */
  const rest = useRef(false);
  /*
   * Opens on a pointer *move*, not on `pointerenter`: when the folded toolbar unfolds under a resting
   * pointer, the button slides under it and `pointerenter` fires with nobody asking for the menu.
   */
  const onMove = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
    if (!open && !rest.current) {
      byHover.current = true;
      hoverOpen.current = true;
      onOpenChange(true);
    }
  };
  const onLeave = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    rest.current = false;
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => onOpenChange(false), 220);
  };

  useEffect(() => {
    if (!open) hoverOpen.current = false;
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target !== null && wrapRef.current?.contains(target) === true) return;
      onOpenChange(false);
    };
    window.addEventListener('mousedown', onPointer);
    return () => window.removeEventListener('mousedown', onPointer);
  }, [open, onOpenChange]);

  /* Focus the checked item (a choice) or the first (a command) as soon as the menu appears. */
  useEffect(() => {
    if (!open) return;
    if (byHover.current) {
      byHover.current = false;
      return;
    }
    const index = kind === 'radio' ? Math.max(0, items.findIndex((item) => item.id === checkedId)) : 0;
    itemRefs.current[index]?.focus({ preventScroll: true });
  }, [open, kind, checkedId, items]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const measure = () => {
      const button = buttonRef.current?.getBoundingClientRect();
      const menu = menuRef.current?.getBoundingClientRect();
      if (button === undefined || menu === undefined) return;
      /*
       * Ask where the menu would end if it opened left-aligned, and flip only then. Comparing the
       * menu's own `right` was wrong: once it is right-aligned its right edge is inside the window
       * by construction, so the next open measured "fits" and flipped it back — the menu changed
       * sides on every press. This test does not depend on the current alignment.
       */
      setAlign(button.left + menu.width > window.innerWidth - 8 ? 'right' : 'left');
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open]);

  const close = (refocus: boolean) => {
    rest.current = true;
    onOpenChange(false);
    if (refocus) buttonRef.current?.focus({ preventScroll: true });
  };

  const choose = (id: string) => {
    onSelect(id);
    close(true);
  };

  const move = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const last = items.length - 1;
    const current = itemRefs.current.findIndex((el) => el === document.activeElement);
    let next = -1;
    if (event.key === 'ArrowDown') next = current >= last ? 0 : current + 1;
    else if (event.key === 'ArrowUp') next = current <= 0 ? last : current - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    } else if (event.key === 'Tab') {
      // Not prevented: the menu closes and the browser moves focus on as usual.
      onOpenChange(false);
      return;
    }
    if (next < 0) return;
    event.preventDefault();
    itemRefs.current[next]?.focus({ preventScroll: true });
  };

  const onButtonKey = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) onOpenChange(true);
      else itemRefs.current[0]?.focus({ preventScroll: true });
    } else if (event.key === 'Escape' && open) {
      close(true);
    }
  };

  return (
    <div className="g-stage-menu-wrap" ref={wrapRef} onPointerMove={onMove} onPointerLeave={onLeave}>
      <button
        ref={buttonRef}
        type="button"
        className={buttonClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        /*
         * The button is an icon and a chevron, with no visible word (05/12, a compact toolbar), so the
         * name is given here explicitly and `title` shows it on hover.
         */
        aria-label={label}
        title={label}
        /* A mouse already opened it on hover, so its click keeps it open instead of closing it again. */
        onClick={() => {
          if (open && hoverOpen.current) {
            hoverOpen.current = false;
            return;
          }
          onOpenChange(!open);
        }}
        onKeyDown={onButtonKey}
      >
        {icon}
        <IconChevronDown className="g-stage-menu-chevron" />
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          className={`g-stage-menu g-stage-menu-${align}`}
          role="menu"
          aria-label={label}
          onKeyDown={move}
        >
          {items.map((item, index) => {
            const checked = kind === 'radio' && item.id === checkedId;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                type="button"
                className="g-stage-menu-item"
                role={kind === 'radio' ? 'menuitemradio' : 'menuitem'}
                aria-checked={kind === 'radio' ? checked : undefined}
                tabIndex={-1}
                onClick={() => choose(item.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    choose(item.id);
                  }
                }}
              >
                <span className="g-stage-menu-tick" aria-hidden="true">
                  {checked ? <IconCheck /> : null}
                </span>
                {item.icon === undefined ? null : <span className="g-stage-menu-icon">{item.icon}</span>}
                <span className="g-stage-menu-label">{item.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
