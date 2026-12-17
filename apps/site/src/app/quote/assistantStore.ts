'use client';

/**
 * The Guest assistant's conversation, lifted out of the panel.
 *
 * ## Why this is a store and not component state
 *
 * The panel can now be **hidden** — collapsed on a desktop, closed behind a drawer on a tablet, a
 * bottom sheet on a phone — while the page keeps working. Thread state inside the component would go
 * with it the moment it unmounted, and a reply that lands while the assistant is closed would be lost
 * with it. So the thread, the composer's send, the pending confirmation and the unread count live here,
 * written with the same hand-rolled `useSyncExternalStore` pattern as `store.ts`.
 *
 * The panel is **hidden, not unmounted** (see `DesignPanel`), and this store is the second reason: a
 * `hidden`/`inert` parent keeps the thread in the DOM, so a hide and a show are instant and cannot race
 * a reply.
 *
 * ## Nothing here decides what a sentence means
 *
 * A turn goes to `POST /public/guest/assistant/turn`, which answers text plus a **change set** the
 * server has already applied to a copy of the design. This module applies the design that came back and
 * offers Undo; it never interprets the guest's words.
 *
 * ## One turn, one undo
 *
 * `undoChange` restores the design from before the whole change set, not from before its last
 * operation. That is `store.ts`'s `undoDesign`, which every other edit also uses.
 */

import { useSyncExternalStore } from 'react';
import type {
  GuestAssistantMessage,
  GuestAssistantTranscribeResponse,
  GuestAssistantTurnResponse,
  GuestOpWire,
} from '@sq/contracts';
import type { GuestDesignInput } from '@sq/core/domain';
import { guestApi } from './api';
import { applyAssistantDesign, undoDesign, updateDesign } from './store';
import { showDesignAlert } from './designAlert';
import type { DesignFix } from './designFix';
import { openAssistant } from './panels';

export type AssistantTurn =
  | {
      kind: 'message';
      role: 'guest' | 'assistant';
      text: string;
      failed?: string[];
      /** The earlier message this one answers, as the guest saw it quoted (05/12). */
      replyTo?: string;
      /** The assistant's clickable choices (17/12); shown only under the newest turn. */
      choices?: string[];
    }
  | {
      kind: 'change';
      text: string;
      ops: GuestOpWire[];
      failures: AssistantFailure[];
      undone: boolean;
      /**
       * Old → new lines for a change made on the page rather than by the server: a Design check
       * "AI fix" (05/12). When present the card shows these instead of describing `ops`.
       */
      lines?: string[];
      /** The assistant's clickable choices (17/12); shown only under the newest turn. */
      choices?: string[];
    };

/** The message the composer is replying to: its place in the thread and the words it quotes. */
export interface AssistantReply {
  index: number;
  text: string;
}

export interface AssistantFailure {
  index: number;
  reason: string;
}

/** A change set the assistant proposed that is big enough to ask about before applying (Q, spec G-g). */
export interface AssistantPending {
  design: GuestDesignInput;
  ops: GuestOpWire[];
  text: string;
  failures: AssistantFailure[];
}

export interface AssistantState {
  turns: AssistantTurn[];
  busy: boolean;
  /** The server has no key or is out of quota: one strip, and the designer carries on. */
  unavailable: boolean;
  pending: AssistantPending | null;
  /** Replies that landed while the panel was closed. The FAB shows it; opening the panel clears it. */
  unread: number;
  /** Whether the panel is currently open. Set by `DesignPanel` from the panel state. */
  visible: boolean;
  /**
   * Voice is switched off on the server, out of its daily budget, or there is no key. The composer
   * hides the mic for the rest of the visit rather than offering a button that cannot work.
   */
  voiceUnavailable: boolean;
  /** Set by a message's Reply button; the next send carries this message as its context. */
  replyTo: AssistantReply | null;
}

const GREETING: AssistantTurn = {
  kind: 'message',
  role: 'assistant',
  text: 'Tell me what you are building and I will set it up. For example: "6 by 9 garage with two roller doors at the front".',
};

const INITIAL: AssistantState = {
  turns: [GREETING],
  busy: false,
  unavailable: false,
  pending: null,
  unread: 0,
  visible: true,
  voiceUnavailable: false,
  replyTo: null,
};

let state: AssistantState = INITIAL;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function set(patch: Partial<AssistantState>): void {
  state = { ...state, ...patch };
  emit();
}

function addTurn(turn: AssistantTurn): void {
  const turns = [...state.turns, turn];
  // A reply that arrives while the panel is closed is still applied (a change card) but also counted,
  // so the FAB can say something happened. Messages only count when they are the assistant's.
  const counts = !state.visible;
  set({ turns, ...(counts ? { unread: state.unread + 1 } : {}) });
}

/** Read the store from a component; re-renders when the picked slice changes. */
export function useAssistant<T>(select: (s: AssistantState) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => select(state),
    () => select(INITIAL),
  );
}

/** The panel says whether it is open, so a reply that lands while closed can be counted. */
export function setAssistantVisible(visible: boolean): void {
  if (state.visible === visible) return;
  set({ visible });
}

/** Opening the panel clears the badge. Called by whatever opens it (FAB, toolbar, rail). */
export function markAssistantSeen(): void {
  if (state.unread === 0) return;
  set({ unread: 0 });
}

/** The words a turn says, as the model should read them in the history. */
function turnText(turn: AssistantTurn): string {
  if (turn.kind === 'message') {
    return turn.replyTo === undefined ? turn.text : withReply(turn.replyTo, turn.text);
  }
  const lines = turn.lines ?? [];
  const body = lines.length === 0 ? turn.text : `${turn.text}
Changed: ${lines.join('; ')}`;
  return turn.undone ? `${body}
(The guest undid this change.)` : body;
}

/** Longest quote a reply carries, so the quoted text and the guest's words fit the 1000-character limit. */
const QUOTE_MAX = 400;

/**
 * The message the server receives for a reply: the quoted message first, then the guest's words. The
 * contract has no reply field, and none is needed — the model reads the quote the way a person reads a
 * quoted email, and the history already holds the full thread.
 */
function withReply(quoted: string, text: string): string {
  const quote = quoted.length > QUOTE_MAX ? `${quoted.slice(0, QUOTE_MAX - 1)}…` : quoted;
  return `(Replying to: "${quote}")
${text}`;
}

/** Reply to the message at `index`: the composer shows it, and the next send carries it. */
export function setAssistantReply(index: number): void {
  const turn = state.turns[index];
  if (turn === undefined) return;
  const lines = turn.kind === 'change' ? (turn.lines ?? []) : [];
  const text = lines.length === 0 ? turn.text : `${turn.text} (${lines.join('; ')})`;
  set({ replyTo: { index, text } });
}

export function clearAssistantReply(): void {
  if (state.replyTo === null) return;
  set({ replyTo: null });
}

/**
 * Send one sentence. The design and type are passed in rather than read from a store, because the
 * caller is the one that knows which building is on screen (the panel and the stage chips both send).
 */
export async function sendToAssistant(
  message: string,
  design: GuestDesignInput,
  typeId: string,
): Promise<void> {
  const text = message.trim();
  if (text === '' || state.busy) return;

  /*
   * Change cards go into the history too, as the assistant's words: a guest replying to "the door is
   * now 2.4 m" means that change, and the model cannot know about it otherwise.
   */
  const history: GuestAssistantMessage[] = state.turns.slice(-8).map((t) => ({
    role: t.kind === 'message' ? t.role : 'assistant',
    text: turnText(t).slice(0, 4000),
  }));

  const reply = state.replyTo;
  const wire = reply === null ? text : withReply(reply.text, text).slice(0, 1000);
  set({ busy: true, replyTo: null });
  addTurn({ kind: 'message', role: 'guest', text, ...(reply === null ? {} : { replyTo: reply.text }) });

  const result = await guestApi<GuestAssistantTurnResponse>('public/guest/assistant/turn', {
    method: 'POST',
    body: { message: wire, design, typeId, history },
  });

  set({ busy: false });

  if (!result.ok) {
    if (result.code === 'not_configured') {
      set({ unavailable: true });
      return;
    }
    addTurn({ kind: 'message', role: 'assistant', text: result.message });
    return;
  }

  const answer = result.data;
  if (answer.needsConfirm && answer.ops.length > 0) {
    /*
     * Ask first, apply nothing yet. This is the one case where a reply while the panel is closed does
     * **not** touch the design: the pending card waits, and only `applyPendingChange` — a person's
     * click — applies it. The unread count still rises, so the FAB says a question is waiting.
     */
    set({
      pending: {
        design: answer.design as GuestDesignInput,
        ops: answer.ops,
        text: answer.message,
        failures: answer.failures,
      },
      ...(state.visible ? {} : { unread: state.unread + 1 }),
    });
    return;
  }

  // An older API sends no list: no buttons.
  const choices = (answer.suggestions ?? []).filter((c) => typeof c === 'string' && c.trim() !== '').slice(0, 4);
  const withChoices = choices.length > 0 ? { choices } : {};
  if (answer.ops.length > 0) {
    applyAssistantDesign(answer.design as GuestDesignInput);
    addTurn({ kind: 'change', text: answer.message, ops: answer.ops, failures: answer.failures, undone: false, ...withChoices });
  } else {
    addTurn({
      kind: 'message',
      role: 'assistant',
      text: answer.message,
      ...(answer.failures.length > 0 ? { failed: answer.failures.map((f) => f.reason) } : {}),
      ...withChoices,
    });
  }
}

/** Apply the confirmation card's change set: one undo step for the whole set. */
export function applyPendingChange(): void {
  const pending = state.pending;
  if (pending === null) return;
  applyAssistantDesign(pending.design);
  set({
    turns: [
      ...state.turns,
      { kind: 'change', text: pending.text, ops: pending.ops, failures: pending.failures, undone: false },
    ],
    pending: null,
  });
}

/** "Keep my design": drop the proposed change, apply nothing. */
export function dismissPending(): void {
  if (state.pending === null) return;
  set({ pending: null });
}

/**
 * Apply a Design check "AI fix" through the assistant (05/12): the problem goes into the thread as the
 * guest's request, the change as a card with every old → new value and Undo, and the panel opens so
 * the guest sees it and can carry on talking ("make it 3 m and widen the bay instead").
 *
 * Without the assistant (not offered on this visit, or the server has no key) the fix still applies,
 * with the sentence in the footer notice as before — a fix button must not depend on the chat.
 */
export function applyDesignFix(fix: DesignFix, problem: string, assistantOffered: boolean): void {
  if (!assistantOffered || state.unavailable) {
    updateDesign(() => fix.design);
    showDesignAlert(fix.done, fix.design);
    return;
  }
  applyAssistantDesign(fix.design);
  set({
    turns: [
      ...state.turns,
      { kind: 'message', role: 'guest', text: `AI fix: ${problem}` },
      { kind: 'change', text: fix.done, ops: [], failures: [], undone: false, lines: fix.changes },
    ],
    unread: 0,
  });
  openAssistant();
}

/** Undo the change at `index` and mark that card undone. One click per change set. */
export function undoChange(index: number): void {
  if (!undoDesign()) return;
  set({
    turns: state.turns.map((turn, i) =>
      i === index && turn.kind === 'change' ? { ...turn, undone: true } : turn,
    ),
  });
}


/* ---------------------------------------------------------------- voice (STT, plan 2026-11-22) */

/** A blob as base64 without its `data:...;base64,` header — what the route expects. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the recording.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma === -1 ? result : result.slice(comma + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Turn one recording into text. Returns `null` when there is nothing usable to put in the composer.
 *
 * The sentence is **not sent**: the caller puts it in the input for the visitor to read and edit. This
 * is why the failure cases are quiet — a tap that was too short, a gateway that heard nothing, or voice
 * being switched off all end as `null`, and the composer says what to do instead.
 *
 * `unavailable` from the server is sticky for the visit: the mic would fail the same way every time, so
 * the composer stops offering it.
 */
/**
 * Whether the server has told us voice is off this visit.
 *
 * Read straight from the store rather than through a hook: the transcript callback is async and closes
 * over the values from the render that registered it, so it needs the answer *now*, not then.
 */
export function isVoiceUnavailable(): boolean {
  return state.voiceUnavailable;
}

export async function transcribeVoice(
  blob: Blob,
  mimeType: string,
  durationMs: number,
  typeId: string,
): Promise<Omit<GuestAssistantTranscribeResponse, 'unavailable'> | null> {
  let audio: string;
  try {
    audio = await blobToBase64(blob);
  } catch {
    return null;
  }

  const result = await guestApi<GuestAssistantTranscribeResponse>('public/guest/assistant/transcribe', {
    method: 'POST',
    body: { audio, mimeType, durationMs, typeId },
  });

  if (!result.ok) return null;
  if (result.data.unavailable === true) {
    set({ voiceUnavailable: true });
    return null;
  }
  const { text, onTopic, alternatives, numberWarnings } = result.data;
  // An older API answers without the two lists; treat that as "nothing to suggest".
  return { text, onTopic, alternatives: alternatives ?? [], numberWarnings: numberWarnings ?? [] };
}
