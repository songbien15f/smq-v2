'use client';

/**
 * The one-line alert at the foot of the workspace (05/12).
 *
 * A refused change, such as a door that is wider than the gap between the gable posts, used to be a red
 * line inside the Doors panel. It sat in the narrow left card, under the steppers, where nobody looked.
 * It is now kept here and shown by `StageAlert` on the stage's bottom edge, next to the design check.
 *
 * The alert remembers the design it was raised against (`designKey`). Once the design changes for any
 * reason (another press, the assistant, Undo), the refusal no longer describes the screen, so it
 * stops showing without anyone having to clear it.
 */

import { useSyncExternalStore } from 'react';
import type { GuestDesignInput } from '@sq/core/domain';
import { designKey } from './store';

type Alert = { message: string; key: string } | null;

let alert: Alert = null;
const listeners = new Set<() => void>();

function set(next: Alert): void {
  alert = next;
  listeners.forEach((l) => l());
}

/** Shows `message` for as long as the design stays the one the change was refused on. */
export function showDesignAlert(message: string, design: GuestDesignInput): void {
  set({ message, key: designKey(design) });
}

export function clearDesignAlert(): void {
  if (alert !== null) set(null);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The refusal for this design, or null once the design has moved on. */
export function useDesignAlert(design: GuestDesignInput): string | null {
  const current = useSyncExternalStore(subscribe, () => alert, () => null);
  return current !== null && current.key === designKey(design) ? current.message : null;
}
