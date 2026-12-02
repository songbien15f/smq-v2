'use client';

/**
 * The quote editor: one screen, three steps, the price always beside it.
 *
 * ## Layout
 *
 * ```
 * ┌────────────────────────────── three steps ──────────────────────────────┐
 * │ Details  /  Options  /  Cost                                            │
 * ├────────────────────────────── price (one line) ─────────────────────────┤  ← below 1280 px only
 * ├───────────────┬─────────────────────────────┬───────────────────────────┤
 * │ the step      │ the plan (every step)       │ price — always visible    │
 * └───────────────┴─────────────────────────────┴───────────────────────────┘
 * ```
 *
 * Three columns above 1280 px, because a salesperson needs the plan and the price at once. Between
 * 1024 and 1279 there is room for two, and below 1024 for one — so in both of those the price is
 * pinned as a **single line under the workspace bar** (`PriceSummary`), and the full panel with the
 * payment stages and the allowances stays at the end of the column. It is not merely "at the top":
 * it is sticky, because the form beside it is thousands of pixels tall.
 *
 * The **Cost step has no price column** at any width: it is the full price, so it gets a 640 px form
 * and the strip stays visible at `xl` too. All of this is decided in `editorLayout`.
 *
 * This paragraph described that behaviour before the code had it. Measured on 2026-11-08: at 1279 px
 * the panel's top edge sat at 5 092 px and on a phone at 5 996 px, off screen while the operator was
 * typing the building. A comment here is read as a specification — that is why it is worth keeping
 * exactly true.
 *
 * ## The one rule this screen exists to enforce
 *
 * **The price on screen is the price that gets saved.** Two mechanisms, and both are needed:
 *
 * 1. The API returns an evaluation id with the price, and Save sends it back. If the building or
 *    the money changed in between, the server refuses and this screen re-prices rather than saving
 *    a figure the operator did not see.
 * 2. This screen marks its own price stale the moment anything changes, so the operator knows
 *    before they press Save — a refusal at the end would be technically correct and useless.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { EvaluationView, PriceView, SessionView } from '@sq/contracts';
import { ReceiptIcon, SparkleIcon, StatusPill } from '@sq/ui';
import { STEP_LABEL } from './steps';
import type { EditorStep } from './StepRail';
import { StepRail } from './StepRail';
import { SectionJump } from './details/SectionJump';
import { QuoteDetailsPanel } from './QuoteDetailsPanel';
import { PlanPanel } from './PlanPanel';
import { PlanView } from './PlanView';
import { CostPanel } from './CostPanel';
import { SteelworkPanel } from './SteelworkPanel';
import { PunchingPanel } from './PunchingPanel';
import { SiteCheckProvider } from './siteCheckState';
import { SiteCheckActionsProvider } from './siteCheckActions';
import { PricePanel, PriceSummary, PriceWarnings } from './PricePanel';
import { AssistantColumn, AssistantOverlay } from './assistant/AssistantDock';
import { PriceDetailsDrawer } from './assistant/PriceDetailsDrawer';
import { useAssistantEnabled } from './assistant/useAssistantEnabled';
import { editorLayout } from './editorLayout';
import { ErrorSummary, focusErrorSummary } from './ErrorSummary';
import { deriveStages } from './stages';
import { evaluateGate, isBuildingIssue, validateDraft } from './validation';
import type { DraftIssue } from './validation';
import { useShedStore } from '@/store/useShedStore';
import { useDraftStore, NEW_DRAFT, STARTING_BUILDING } from '@/store/useDraftStore';
import { customerFromFragment, templateFromFragment } from './fragment';
import { api, newIdempotencyKey } from '@/lib/sq';
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning';
import { useCatalogue } from '@/hooks/useCatalogue';
import { roofPitchHintsForSpan } from '@sq/core/domain';
import { navFor } from '@/components/ShellFrame';
import { WorkspaceMenu } from '@/components/WorkspaceMenu';
import type { DisplayUnit } from '@sq/core/domain';
import { normaliseShedConfig } from '@sq/core/domain';
import { bookBounds } from './bookBounds';

export interface QuoteEditorProps {
  session: SessionView;
  /** An existing quote to open, when editing rather than creating. */
  initial?: {
    quoteId: string;
    quoteNumber: string;
    revision: number;
    customer: ReturnType<typeof useDraftStore.getState>['customer'];
    site: ReturnType<typeof useDraftStore.getState>['site'];
    pricing: ReturnType<typeof useDraftStore.getState>['pricing'];
    /**
     * The building the revision was priced from.
     *
     * Required for an edit: without it the editor would open on the default shed and a save would
     * write a revision that silently replaced the real building. The route refuses to render the
     * editor when the server did not supply one.
     */
    config: unknown;
  };
}

export function QuoteEditor({ session, initial }: QuoteEditorProps) {
  const router = useRouter();
  const config = useShedStore((state) => state.config);
  const applyConfig = useShedStore((state) => state.applyConfig);
  const applyPartial = useShedStore((state) => state.applyPartial);

  const customer = useDraftStore((state) => state.customer);
  const site = useDraftStore((state) => state.site);
  const pricing = useDraftStore((state) => state.pricing);
  const loadDraft = useDraftStore((state) => state.load);
  const setPriced = useDraftStore((state) => state.setPriced);
  const markClean = useDraftStore((state) => state.markClean);
  const quoteId = useDraftStore((state) => state.quoteId);
  const quoteNumber = useDraftStore((state) => state.quoteNumber);
  const expectedRev = useDraftStore((state) => state.expectedRev);
  const siteCheckId = useDraftStore((state) => state.siteCheckId);

  const [step, setStep] = useState<EditorStep>('details');
  const assistantOn = useAssistantEnabled();
  // Open/collapsed is per visit, not remembered (spec): the column is open at `xl`, the drawer closed.
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const layout = editorLayout(step, { on: assistantOn, collapsed: railCollapsed });
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);
  const closePrice = useCallback(() => setPriceOpen(false), []);
  // Ctrl+/ toggles the Assistant where it is a drawer or sheet; at `xl` it collapses / opens the column.
  useEffect(() => {
    if (!assistantOn) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key !== '/') return;
      event.preventDefault();
      if (window.matchMedia('(min-width: 1280px)').matches) setRailCollapsed((value) => !value);
      else setAssistantOpen((value) => !value);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [assistantOn]);
  const [unit, setUnit] = useState<DisplayUnit>('mm');
  const [evaluation, setEvaluation] = useState<EvaluationView | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveDetails, setSaveDetails] = useState<{ path: string; message: string }[]>([]);
  /**
   * Show every issue, not only those of touched fields. True from the start for a saved quote that
   * was opened — a problem there is something to fix now — and false for a new quote or a template,
   * so an empty form is not a wall of red before anything is typed.
   */
  const [showIssues, setShowIssues] = useState(initial !== undefined);
  /** Ids (issue paths) of the Step 1 fields focus has left. */
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const [saved, setSaved] = useState<{ number: string; revision: number } | null>(null);
  const [, startTransition] = useTransition();

  /** The idempotency key for the *next* save, so a double-click cannot make two revisions. */
  const idempotency = useRef(newIdempotencyKey());

  // Open an existing quote, or start from the default building. Runs once.
  const opened = useRef(false);
  /**
   * True once the store holds the draft this screen is about.
   *
   * A new quote is ready immediately; opening a saved one is not, because the building arrives from
   * the store in the same commit that loads it. Pricing before that would price the **default** shed
   * and print a number that belongs to no quote.
   */
  const [draftReady, setDraftReady] = useState(initial === undefined);

  /**
   * The building as it was when the screen opened or last saved, so an edit can be told apart.
   *
   * `useDraftStore.isDirty()` fingerprints only the customer, the site and the money — the building
   * lives in `useShedStore` and the draft store never sees it. So an edit that moved a span or added
   * an option left the draft "clean", and the save gate refused with "nothing has been changed yet"
   * while the plan plainly showed the change.
   *
   * Set by the open effect below for **both** cases. A new quote's baseline is the building it
   * opened with; leaving it `''` made every new quote dirty before anything was typed.
   */
  const buildingBaseline = useRef<string | null>(null);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;

    if (initial !== undefined) {
      loadDraft({
        customer: initial.customer,
        site: initial.site,
        pricing: initial.pricing,
        quoteId: initial.quoteId,
        quoteNumber: initial.quoteNumber,
        expectedRev: initial.revision,
      });
      // The building, from the revision the customer actually received. `applyConfig` normalises
      // and starts a fresh history, so the first Undo cannot step back into a different quote.
      applyConfig(initial.config);
    } else {
      /*
       * A new quote, which may have arrived from a template or from a legacy `.sqd` file.
       *
       * The building and the customer travel in the URL **fragment**, so they never reach a server or
       * a proxy log — and they are read here rather than fetched, so the editor opens with the
       * building already in place instead of flashing the default shed first.
       *
       * A fragment that does not parse is ignored: the operator gets the default building, which is
       * what they would have had anyway. A malformed link must not stop them quoting.
       */
      const fromTemplate = templateFromFragment();
      /*
       * Reset the draft first. This store is a module singleton, so arriving here from a saved quote
       * leaves that quote's `quoteId` behind — and a save would then append this building as a
       * revision of it. `load` also takes the snapshot, so an imported customer counts as the
       * baseline rather than as an unsaved change.
       */
      const imported = customerFromFragment();
      loadDraft({
        ...NEW_DRAFT,
        ...(imported === null ? {} : { customer: imported.customer, site: imported.site }),
      });
      applyConfig(fromTemplate ?? STARTING_BUILDING);
      /*
       * A new quote's baseline is the building it opened with, not `''`.
       *
       * Leaving it empty made `buildingDirty` true on the first render — every new quote was "dirty"
       * before anything was typed, so "leave and lose your changes" fired for an empty form and the
       * warning would have taught an operator to dismiss it without reading. Found by opening
       * `/quotes/new` and dispatching `beforeunload`: it was cancelled with nothing changed.
       */
      buildingBaseline.current = JSON.stringify(normaliseShedConfig(fromTemplate ?? STARTING_BUILDING));
    }
    setDraftReady(true);
  }, [initial, loadDraft, applyConfig]);

  /*
   * Opening a saved quote sets its baseline, and so does a later `initial` — the server re-render
   * after a save carries the revision it just wrote.
   *
   * **Normalised, not raw.** `applyConfig` runs the config through `normaliseShedConfig`, so comparing
   * the live config against the *stored* JSON compared two different representations. They differ
   * whenever the store repairs anything the snapshot left alone — and the symptom was a saved quote
   * that was "dirty" the moment it opened: the unsaved-changes guard fired on a page nobody had
   * touched, which is how a warning stops being read.
   */
  useEffect(() => {
    if (initial !== undefined && opened.current) {
      buildingBaseline.current = JSON.stringify(normaliseShedConfig(initial.config));
    }
  }, [initial]);

  /*
   * The book, for the two rules that are about the book rather than the form: the cantilever limit
   * (a non-standard structure is exempt) and — below — the suggested dimensions. `catalogue` is null
   * until the fetch lands, which is why every use of it is guarded.
   */
  const { catalogue } = useCatalogue();
  const bounds = useMemo(() => bookBounds(catalogue, config.span), [catalogue, config.span]);

  const issues = useMemo(
    () =>
      validateDraft(
        { config, customer, site },
        // The book's non-standard list decides whether the cantilever limit applies. Passed from here
        // rather than read inside the validator, which must stay free of the catalogue: it is a pure
        // function of the draft plus the facts the caller has.
        catalogue === null ? undefined : { nonStandardStructureCodes: catalogue.nonStandardStructureCodes },
        // The size limits the fields accept are the ones that block saving (`bookBounds`).
        bounds,
      ),
    // `config` is replaced wholesale by the store on every change, so identity is the right key.
    [config, customer, site, catalogue, bounds],
  );

  /**
   * The issues that stop the step change: the building's own (`isBuildingIssue`).
   *
   * One rule for the Next button and the step tabs. They used to differ — the tab asked only for a
   * price while Next asked for **every** field, customer email included, and Next on Options then sent
   * the operator back to Quote details for an email. A plan and a price are facts about the building;
   * customer, site and colour fields block Save only.
   */
  const buildingIssueCount = useMemo(
    () => issues.filter((issue) => isBuildingIssue(issue.path)).length,
    [issues],
  );
  const canAdvance = evaluation !== null && buildingIssueCount === 0;

  /**
   * The issues the Step 1 panel may show: those of fields the person has left, or all of them once
   * Save / Next has been pressed (or a saved quote was opened).
   *
   * One filtered map feeds both the inline errors and the groups' "N to fix" badges, so a header
   * cannot say "3 to fix" while no field under it is red. The error summary keeps the full list.
   */
  const visibleIssuesByPath = useMemo(() => {
    const map = new Map<string, DraftIssue>();
    for (const issue of issues) {
      if (!showIssues && !touched.has(issue.path)) continue;
      if (!map.has(issue.path)) map.set(issue.path, issue);
    }
    return map;
  }, [issues, showIssues, touched]);

  /**
   * Mark the field focus just left as touched.
   *
   * An issue's `path` is its field's element id, so the id is enough — except for controls whose
   * focusable element has another id (the cantilever inputs, a colour row, the popover's dimension
   * fields), which name their issue path in `data-issue-path`.
   */
  const markTouched = useCallback((event: React.FocusEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const path = target.closest<HTMLElement>('[data-issue-path]')?.dataset.issuePath ?? target.id;
    if (path === '') return;
    setTouched((previous) => (previous.has(path) ? previous : new Set(previous).add(path)));
  }, []);

  /**
   * A Save / Next press while fields are missing: show every problem and take focus to the list.
   *
   * From Options or Cost the press first returns to Quote details when a Step 1 field is at fault: a
   * summary shown on another step would list links whose fields are not on the page. (`options-*`
   * issues have no Step 1 field, so they alone do not move the step.) A plain `setStep`, not a
   * transition, so the step has committed by the next frame, when focus moves.
   */
  const revealIssues = (): void => {
    setShowIssues(true);
    if (step !== 'details' && issues.some((issue) => !issue.path.startsWith('options-'))) setStep('details');
    requestAnimationFrame(() => focusErrorSummary());
  };

  /**
   * The inputs a price is a fact about: the building and the money.
   *
   * Not the customer and not the site. Keying staleness on "the draft is dirty" made typing a
   * customer's name report "the building changed", which is both wrong and the kind of wrong that
   * teaches an operator to ignore a warning.
   *
   * The building and the money are tracked **separately** because they mean different things. A
   * negotiated contract changes the figure the server will freeze, so the preview has to be
   * refreshed — but it does not change one purlin, and making a salesperson press "calculate again"
   * after typing a discount reads as the tool arguing with them.
   */
  const buildingInputs = useMemo(() => JSON.stringify(config), [config]);
  const moneyInputs = useMemo(() => JSON.stringify(pricing), [pricing]);
  const priceInputs = useMemo(
    () => JSON.stringify({ building: buildingInputs, money: moneyInputs }),
    [buildingInputs, moneyInputs],
  );

  /** What the last successful evaluation was priced from, so a change can be classified. */
  const pricedInputs = useRef({ building: '', money: '' });
  /**
   * The building the last `evaluate` was **sent** for, successful or not.
   *
   * The automatic re-price after a building change keys on this rather than on `pricedInputs`, so a
   * request the server refuses is not re-sent on every render: the same building is tried once, and
   * the Calculate button is the retry.
   */
  const lastAttemptBuilding = useRef('');
  /** Increments per request, so a slow answer for an older building cannot overwrite a newer one. */
  const requestSeq = useRef(0);

  /**
   * Price what is in the stores **now**, not what was in the render that created this callback.
   *
   * ## The bug this fixes
   *
   * Opening a quote from a template or a legacy `.sqd` link left the price permanently "out of
   * date" — measured on `/quotes/new#template=…` with nothing touched: `dirty=false`,
   * `data-dirty-building=false`, and the strip still said *out of date*. The Save button was then
   * disabled with *"Calculate the price again before saving"*, when nothing had changed to
   * recalculate for.
   *
   * The cause is the interaction of two correct decisions. `applyConfig` **normalises** the incoming
   * building, and the auto-price effect fires in the same commit that applies it. The callback closed
   * over the `config` of the *previous* render — the default shed — so it priced that: a real price,
   * for the wrong building. Then `priceInputs` (computed from the normalised building) no longer
   * matched the fingerprint that was recorded with it, and the screen correctly reported a stale
   * price for a state that had never existed on screen.
   *
   * Reading the stores at call time is the fix, and it is the same rule the save path already
   * follows: what gets frozen is what is there when the request is made.
   */
  const calculate = useCallback(async () => {
    const currentConfig = useShedStore.getState().config;
    /*
     * **No building, no request.**
     *
     * The API would answer 422 with the same sentence, but calling it means a round trip on every
     * keystroke of an empty form, and a 422 in the panel for something the form already says. The
     * check is here so the editor simply has **no price** until the building is described — which is
     * the tree state, not an error state.
     */
    if (
      currentConfig.span === null ||
      currentConfig.length === null ||
      currentConfig.height === null
    ) {
      requestSeq.current += 1; // an answer still in flight is for a building that has no size now
      setCalculating(false);
      setEvaluation(null);
      setPriceError(null);
      return;
    }
    const currentPricing = useDraftStore.getState().pricing;
    const currentBuilding = JSON.stringify(currentConfig);
    const currentMoney = JSON.stringify(currentPricing);
    const currentInputs = JSON.stringify({ building: currentBuilding, money: currentMoney });
    // Set before the await, so an effect in the same commit already sees this building as tried.
    lastAttemptBuilding.current = currentBuilding;
    const seq = ++requestSeq.current;

    setCalculating(true);
    setPriceError(null);

    const result = await api<EvaluationView>('evaluate', {
      method: 'POST',
      body: { config: currentConfig, pricing: currentPricing },
    });

    // A newer request is on its way: this answer describes a building that is no longer on screen.
    if (seq !== requestSeq.current) return;
    setCalculating(false);

    if (!result.ok) {
      setEvaluation(null);
      setPriceError(result.message);
      return;
    }

    setEvaluation(result.data);
    pricedInputs.current = { building: currentBuilding, money: currentMoney };
    setPriced({
      kind: 'current',
      evaluationId: result.data.evaluationId,
      contractCents: result.data.price.contractCents,
      expiresAt: result.data.expiresAt,
      inputs: currentInputs,
    });
    // A fresh price means a fresh key: the previous one may have been spent by a save that failed
    // halfway, and reusing it would make the retry look like a replay.
    idempotency.current = newIdempotencyKey();
  }, [setPriced]);

  /**
   * Price the building **once**, as soon as the draft is in the store and the building is described.
   *
   * Doing it here rather than behind a button means a salesperson sees a number from the start —
   * the whole point of the screen. A saved quote, a template or a `.sqd` link prices on open; a new
   * quote starts with **no dimensions** and prices the moment its span, length and height are stated,
   * instead of waiting for "Calculate again" on a building the operator has just finished describing.
   * After that, `calculate` is driven by the stale/money machinery below.
   *
   * ## Why one effect
   *
   * These were two effects — "price when the draft is ready" and "price the first time the building
   * is describable". Opening a saved quote made both true in the same commit, and the editor sent
   * **two** `evaluate` requests 3 ms apart, each writing an evaluation row on the server (measured
   * with `performance.getEntriesByType('resource')` on the test quote: `[1072, 1075]`).
   *
   * Gated on `draftReady` rather than firing on mount: opening a quote applies its building in the
   * same commit, and pricing a render earlier would price the default shed. The live store is checked
   * as well as this render's `purchasable`, because in that same commit the render still shows the
   * building from *before* `applyConfig` — claiming the one price on a store that turns out to have no
   * dimensions would leave the real building unpriced.
   */
  const purchasable = config.span !== null && config.length !== null && config.height !== null;
  const autoPriced = useRef(false);
  useEffect(() => {
    if (autoPriced.current || !draftReady || !purchasable) return;
    const live = useShedStore.getState().config;
    if (live.span === null || live.length === null || live.height === null) return;
    autoPriced.current = true;
    void calculate();
  }, [calculate, draftReady, purchasable]);

  const dirty = useDraftStore((state) => state.isDirty());
  const pricedStale = useDraftStore((state) => state.priceIsStale(priceInputs));

  const buildingDirty = buildingBaseline.current !== JSON.stringify(config);

  /** A save is meaningful when the building or the draft moved. */
  const anyChange = dirty || buildingDirty;

  /*
   * Warn before a refresh, a closed tab, or a link out of the editor takes unsaved work with it.
   * The editor is one page with the quote list one click away, so both paths matter.
   */
  useUnsavedChangesWarning(anyChange);

  /**
   * Only the money moved; the building is untouched.
   *
   * A negotiated contract does change the figure the server will freeze, so the preview has to be
   * refreshed — but it changes no material at all. Making a salesperson press "calculate again"
   * after typing a discount read as the tool arguing with the negotiation, so this case refreshes on
   * its own and the price is never shown as out of date for it.
   */
  const moneyOnly =
    evaluation !== null &&
    pricedInputs.current.building === buildingInputs &&
    pricedInputs.current.money !== moneyInputs;

  /**
   * A refresh of the price is in flight that the operator did not ask for: a money-only change, or
   * the fresh evaluation fetched after a save (the saved one is spent).
   *
   * Tracked so the Save button waits for it rather than sending an evaluation whose id is about to
   * be replaced. Saving in that window would freeze a preview the operator never saw — the exact
   * failure the evaluation exists to prevent — or send one the server has already consumed.
   */
  const [refreshing, setRefreshing] = useState(false);
  /*
   * A count, not a flag: refreshes overlap (a building edit while the last one is in flight), and with
   * a flag the first to finish cleared it while the second was still waiting on its debounce.
   */
  const pendingRefreshes = useRef(0);
  const beginRefresh = useCallback((): void => {
    pendingRefreshes.current += 1;
    setRefreshing(true);
  }, []);
  const endRefresh = useCallback((): void => {
    pendingRefreshes.current = Math.max(0, pendingRefreshes.current - 1);
    if (pendingRefreshes.current === 0) setRefreshing(false);
  }, []);

  // Debounced, because the operator is typing a figure: a request per keystroke would be a dozen
  // evaluations of a half-typed number, and only the last would matter.
  //
  // The cleanup clears `refreshing` when the timer had not fired yet: otherwise a building edit inside
  // the 600 ms (which ends `moneyOnly`) left Save held by a refresh that never ran.
  useEffect(() => {
    if (!moneyOnly) return;
    beginRefresh();
    let fired = false;
    const timer = setTimeout(() => {
      fired = true;
      void calculate().finally(() => endRefresh());
    }, 600);
    return () => {
      clearTimeout(timer);
      if (!fired) endRefresh();
    };
  }, [moneyOnly, moneyInputs, calculate]);

  /**
   * Re-price after a **building** change, the same way a money change is.
   *
   * The operator used to have to press "Calculate again" after every span, bay or option change, and
   * Save stayed blocked until they found the button. Number fields commit when the box is left (not
   * per keystroke), so a short debounce is enough to coalesce a burst of edits into one request.
   *
   * Only while the building has no issue: a span outside the book or a missing height is not a
   * building the server can price, and asking would only replace the old price with an error. The old
   * price then stays on screen marked out of date; fixing the field re-prices.
   *
   * Keyed on the building last **sent** (`lastAttemptBuilding`), not the last priced: a refused request
   * is not repeated on every render. After the opening price (`autoPriced`) only — that effect owns the
   * first request, and runs first in the same commit.
   */
  const buildingBlocked = buildingIssueCount > 0;
  useEffect(() => {
    if (!autoPriced.current || !draftReady || !purchasable || buildingBlocked) return;
    if (lastAttemptBuilding.current === buildingInputs) return;
    beginRefresh();
    let fired = false;
    const timer = setTimeout(() => {
      fired = true;
      void calculate().finally(() => endRefresh());
    }, 600);
    return () => {
      clearTimeout(timer);
      if (!fired) endRefresh();
    };
  }, [buildingInputs, buildingBlocked, draftReady, purchasable, calculate]);

  const pricedAt: 'none' | 'stale' | 'current' =
    evaluation === null
      ? 'none'
      : priceError !== null || pricedStale
        ? 'stale'
        : 'current';

  // A refresh in flight is a blocked save: the evaluation id is about to change under it.
  // `calculating` too: a Calculate press in flight is about to replace the evaluation Save would send.
  const gate = evaluateGate({ dirty: anyChange, issues, pricedAt, saving, refreshing: refreshing || calculating });

  const goTo = (next: EditorStep): void => {
    startTransition(() => setStep(next));
    // Move focus to the step's heading so a keyboard user does not start from the top of the page.
    requestAnimationFrame(() => {
      document.getElementById('editor-step-heading')?.focus();
    });
  };

  /** Save: freeze the price that is on screen. */
  const save = async (): Promise<void> => {
    if (evaluation === null) return;
    setSaving(true);
    setSaveError(null);
    setSaveDetails([]);
    setShowIssues(true);

    const result = await api<{
      quoteId: string;
      quoteNumber: string;
      revision: number;
      revisionId: string;
      contractCents: number;
      replayed: boolean;
    }>('quotes', {
      method: 'POST',
      body: {
        ...(quoteId === null ? {} : { quoteId }),
        ...(siteCheckId === null ? {} : { siteCheckId }),
        evaluationId: evaluation.evaluationId,
        idempotencyKey: idempotency.current,
        expectedRev,
        customer,
        site,
        config,
        pricing,
      },
    });

    setSaving(false);

    if (!result.ok) {
      /*
       * A refusal from the server has to be **visible**, even when the form itself is valid.
       *
       * The summary was rendered only for client-side issues, so a 409 or a 422 with a valid form
       * produced nothing on screen: the button appeared to do nothing. Found by saving in a browser;
       * no amount of type-checking finds a message that is never rendered.
       */
      setSaveError(result.message);
      setSaveDetails(result.details ?? []);
      setShowIssues(true);

      // The server refused because something moved. Re-price so the operator sees what is current,
      // rather than pressing Save repeatedly against a figure that no longer exists.
      if (result.code === 'conflict') {
        setEvaluation(null);
        setPriceError(null);
        void calculate();
      }

      // The summary may not have existed a moment ago; wait for it to be in the DOM, then focus it.
      requestAnimationFrame(() => focusErrorSummary());
      return;
    }

    /*
     * Clean against **what was sent**, not what the store holds now.
     *
     * The store used to be fingerprinted when the response arrived, so a word typed into a customer
     * field while the request was in flight counted as saved: the button said "Nothing has been
     * changed yet" over a field holding text no revision contains, and the leave-page warning was
     * off. Reproduced with a stubbed 1.5 s save: sent `a@example.com`, typed another address during
     * the wait, and the screen called the quote clean.
     */
    markClean({
      quoteId: result.data.quoteId,
      quoteNumber: result.data.quoteNumber,
      revision: result.data.revision,
      saved: { customer, site, pricing },
    });
    // The building's baseline moves with the save too, or the next render would still call the
    // quote dirty and offer to save a revision identical to the one just written. `config` is the
    // building this request sent, for the same reason as above.
    buildingBaseline.current = JSON.stringify(config);
    setSaved({ number: result.data.quoteNumber, revision: result.data.revision });

    /*
     * The next save needs a **new key and a new evaluation**.
     *
     * The key was renewed only by `calculate()`. A second save on the same page that changed only the
     * customer or the site — which leaves the price current, so nothing re-priced — sent the same
     * key, and the server answers a known key by replaying the revision it already wrote (`replayed:
     * true`, status 200). The client then showed "Saved" and marked the draft clean while the edit was
     * never stored. Reproduced with a stubbed save: two saves, one key, one evaluation id. A new key
     * alone is not enough: the server consumed the evaluation, so the next save would be refused with
     * a conflict. Re-pricing now gets a fresh evaluation (same inputs, same figure) before the
     * operator can press Save again; `refreshing` holds the button meanwhile.
     *
     * Not on a first save: that one moves to the quote's own address, a new editor mounts there and
     * prices on open.
     */
    idempotency.current = newIdempotencyKey();
    if (quoteId !== null) {
      beginRefresh();
      void calculate().finally(() => endRefresh());
    }

    /*
     * A **first** save moves the screen to the quote's own address.
     *
     * It used to stay on `/quotes/new`, with the id only in memory — so a refresh, a Back, or the
     * browser being closed dropped the operator onto a blank form, and the quote they had just
     * saved looked lost. Found by saving one and pressing F5: empty form, no quote number. The
     * editor was working the whole time; the address bar was lying about what was on screen.
     *
     * `replace`, not `push`: the blank new-quote form must not be a Back target once the quote
     * exists, or Back means "throw away what I just saved". A later save of an amendment keeps the
     * address it already has, and only refreshes the server data behind it.
     */
    if (quoteId === null) {
      router.replace(`/quotes/${result.data.quoteId}/edit`);
    }
    router.refresh();
  };

  /**
   * The line under the button.
   *
   * Three states, each saying something different. A single "the building changed" line under a
   * **working** button was the defect the browser check found: it read as a warning about a disabled
   * save while the save was available. A save that can proceed gets a sentence about what it will
   * do, not a caveat.
   */
  /**
   * The line beside the Save button.
   *
   * ## The rule: a blocked button explains the block, a working button says what it will do
   *
   * It used to branch on `pricedAt` alone and say *"Saves revision 1 and freezes the price…"*
   * whenever the price was current. On a **blank** quote the price is current (the automatic
   * evaluation ran) while the gate is blocked by five empty fields — so the screen showed a reason
   * to save next to a button that could not be pressed. Measured 2026-11-10 in the browser: the
   * button read `disabled` and the sentence underneath described a save.
   *
   * `gate.reasons[0]` is the authority: it already says "3 fields need attention", "nothing has
   * changed", "no price yet" or "the building changed" in the order a person fixes them. Only when
   * there is no reason does the button need describing.
   */
  const gateMessage = gate.blocked
    ? gate.reasons[0]
    : quoteId === null
      ? 'Saves revision 1 and freezes the price shown on the right.'
      : `Saves revision ${expectedRev + 1} and freezes the price on the right. Revision ${expectedRev} stays as it was sent.`;

  /*
   * The staged figures, computed **once** and handed to both places that show the price.
   *
   * The strip below `xl` and the full panel must read the same number; two calls to `deriveStages`
   * with one of them drifting is exactly the "two answers on one screen" the panel's own doc warns
   * about. `pricing` carries the operator's overrides, so this is the figure that will be frozen.
   */
  const stages =
    evaluation === null
      ? { contractCents: 0, depositCents: 0, progressCents: 0, balanceCents: 0 }
      : deriveStages(evaluation.price, pricing);

  /*
   * `data-dirty` is what the unsaved-changes guard is about to decide, on the element it protects.
   *
   * The guard is a `window.confirm` on the way out — invisible until somebody tries to leave, which
   * made "the warning fired on a page I only looked at" unfalsifiable from outside the component. Two
   * flags because the halves are independent: a change to the building is a different bug from a
   * change to the draft, and only the pair says which one moved.
   */
  return (
    <div
      className="flex min-h-dvh flex-col bg-sq-ground"
      data-dirty={anyChange ? 'true' : 'false'}
      data-dirty-building={buildingDirty ? 'true' : 'false'}
    >
      {/*
        The editor's own shortcuts, above the steps.

        The editor does not use `ShellFrame`: its 232 px rail would take the width the plan needs,
        and the product's working surface is a drawing. But building its own chrome meant it offered
        **no way out** — a person who opened `/quotes/new` had no link back to the quote list, to
        Settings, or to sign out, and had to edit the address bar. This strip is the missing exit,
        and it takes its links from `navFor` so the set is the same one the rest of the workspace
        shows rather than a second list that can drift.
      */}
      <div className="relative border-b border-sq-line bg-sq-brand text-white">
        <div className="mx-auto flex min-h-11 max-w-[1400px] items-center gap-sq-2 px-sq-3 py-sq-1">
          <a href="/quotes" className="flex min-h-11 items-center gap-sq-2 no-underline">
            <span className="text-sq-body font-semibold text-white">SmartQuote</span>
          </a>

          {/*
            On a phone the links go behind one icon — the same `WorkspaceMenu` the workspace shell uses,
            so the two chromes cannot drift into different phone behaviour. Its footer carries the two
            things this bar used to show inline: the company and the password link.
          */}
          <WorkspaceMenu
            id="editor-menu"
            links={navFor(session.capabilities)}
            footer={
              <>
                <p className="px-sq-2 text-sq-micro text-white/70">{session.currentTenantName ?? 'No company'}</p>
                <a
                  href="/change-password"
                  className="mt-sq-1 flex min-h-11 items-center rounded-md px-sq-2 text-sq-body text-white/85 no-underline hover:bg-white/10"
                >
                  Change password
                </a>
              </>
            }
          />

          {/* The desktop row: every link visible, because the width is there. */}
          <nav aria-label="Workspace" className="hidden flex-wrap items-center gap-sq-1 lg:flex">
            {navFor(session.capabilities).map((link) => {
              const here = link.href === '/quotes';
              return (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={here ? 'page' : undefined}
                  className={[
                    'inline-flex min-h-11 items-center rounded-md px-sq-2 text-sq-body no-underline transition-colors duration-sq-fast',
                    here ? 'bg-white/15 font-medium text-white' : 'text-white/85 hover:bg-white/10',
                  ].join(' ')}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>
          <span className="ml-auto hidden items-center gap-sq-2 text-sq-micro text-white/80 sm:flex">
            {session.currentTenantName ?? 'No company'}
          </span>
          <a
            href="/change-password"
            className="hidden min-h-11 items-center rounded-md px-sq-2 text-sq-micro text-white/85 no-underline hover:bg-white/10 lg:inline-flex"
          >
            Password
          </a>
        </div>
      </div>

      <StepRail
        current={step}
        reachable={(target) => target === 'details' || canAdvance}
        blockedReason={(target) =>
          target === 'details' || canAdvance
            ? undefined
            : buildingIssueCount > 0
              ? 'Fix the building on Quote details first — the plan and the price depend on it.'
              : 'Calculate the price first — there is nothing to place or negotiate yet.'
        }
        onSelect={goTo}
        noticeCount={issues.length}
        onShowNotices={revealIssues}
      />

      {/*
        The price, pinned under the workspace bar, at every width where the panel has nowhere to live.

        Above 1280 px it is the third column and this strip does not render. Below that the panel is
        the last child of a page that measured 6 515 px at 1279 and 7 528 px on a phone, so the number
        being quoted was **off screen while the form was being filled** — measured 2026-11-08: top edge
        at 5 092 px and 5 996 px respectively. This is the "sticky summary at the top" the module
        header has claimed since the screen was written.

        `sticky top-0` on the page rather than inside the grid: the grid is one row per column count
        and the form decides the height, so a sticky child of it would be constrained to its own cell.
      */}
      <div className={layout.stripClass}>
        <div className="mx-auto max-w-[1400px] px-sq-3 py-sq-2">
          <PriceSummary
            evaluation={evaluation}
            stale={pricedAt === 'stale'}
            stages={stages}
            onOpenCost={step === 'cost' ? undefined : () => goTo('cost')}
            actions={
              assistantOn && (
                <>
                  <button
                    type="button"
                    onClick={() => setPriceOpen(true)}
                    aria-haspopup="dialog"
                    className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-sq-line px-sq-2 text-sq-micro font-medium text-sq-ink transition-colors duration-sq-fast hover:bg-sq-ground"
                  >
                    <ReceiptIcon size={16} />
                    <span className="sr-only sm:not-sr-only">Price details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssistantOpen(true)}
                    aria-haspopup="dialog"
                    aria-keyshortcuts="Control+/"
                    className="hidden min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-sq-line px-sq-2 text-sq-micro font-medium text-sq-ink transition-colors duration-sq-fast hover:bg-sq-ground lg:inline-flex xl:hidden"
                  >
                    <SparkleIcon size={16} />
                    Assistant
                  </button>
                </>
              )
            }
          />
        </div>
      </div>

      <div className={layout.gridClass}>
        {/* ------------------------------------------------------------ left: the step */}
        {/* `data-editor-column`: the Building parameters flyout measures this column's right edge to open
            beside it, over the plan, instead of over the fields (BuildingParamsPopover). */}
        <div data-editor-column="form" className="flex min-w-0 flex-col gap-sq-3">
          {/*
            ## The header sticks, because Save lives in it

            Measured 2026-11-10 at 1280×900: after filling step 1's fields the header sat at
            `top: -563` — Save existed on every step but was 563 px above the viewport while the
            operator was typing. A control you must scroll back to find is not "available on every
            step"; it is available at the top of it.

            `sticky top-0` with a background and a bottom hairline, so the form scrolls under it
            rather than through it. On a phone the price strip above is sticky too and 61 px tall,
            so this offsets below it — `top-[3.9rem]` clears that strip and `xl` returns to `top-0`
            where the strip does not render.

            `z-10` puts it above the fields but below the price strip (`z-20`), which must stay on
            top: the strip is the number being quoted, and a header sliding over it would hide it.
          */}
          <div className={layout.formHeaderClass}>
            <div className="flex min-w-0 flex-col">
              <h1 id="editor-step-heading" tabIndex={-1} className="text-sq-title font-semibold outline-none">
                {STEP_LABEL[step]}
              </h1>
              <span className="text-sq-micro text-sq-ink-muted">
                {quoteNumber === null ? 'New quote' : `${quoteNumber} · revision ${expectedRev}`}
              </span>
            </div>

            {/*
              ## Save lives here, on every step

              It used to exist only on step 3, inside the bottom bar, and the two earlier steps
              carried a sentence saying so: *"The quote is saved on the last step — step 3, Cost and
              price."* That is a rule the product invented, not one the work has: `save()` reads the
              draft and the evaluation out of the stores and never looks at `step`, so the server has
              always accepted a save from any step. The screen was the only thing refusing.

              The cost of refusing is real: an operator who has typed the customer's name, address
              and building in step 1 and is called away has nothing to go back to. Worse, the steps
              are not a wizard that must be finished — they are three views of one quote.

              `justify-between` on the row and `ml-auto` here keep it at the right edge while the
              heading keeps the left. `min-h-11` because it is the primary action on the screen and a
              30 px target is not a target.
            */}
            <div className="flex justify-end">
              <button
                  type="button"
                  /*
                   * Pressable while fields are missing, so the press can say which: errors stay hidden
                   * until a field is left, and a disabled button beside a form with nothing red would
                   * give no way to find them. Any other block (no change, no price, saving) disables.
                   */
                  onClick={() => (issues.length > 0 ? revealIssues() : void save())}
                  disabled={gate.blocked && issues.length === 0}
                  aria-describedby="save-reason"
                  className="min-h-11 cursor-pointer rounded-md bg-sq-brand px-sq-3 text-sq-body font-medium text-white transition-colors duration-sq-fast hover:bg-sq-brand-hover disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {saving ? 'Saving…' : quoteId === null ? 'Save quote' : 'Save revision'}
              </button>
            </div>

            {/*
              The reason sits right under the button, always — not only on step 3, and not in a
              tooltip. A tooltip cannot be read on a phone and cannot be reached by a keyboard, and the
              commonest state here is a disabled button: a person who cannot save needs the reason in
              the page, not behind a hover.

              Its own full-width row (`col-span-2`) rather than a column beside the button: in a 380 px
              form column the button + 2-line reason block did not fit next to the title, wrapped onto a
              row of its own and took the header to 193 px (measured 2026-11-14 at 375 and 1440).

              `aria-live="polite"` because the reason changes as fields are filled in, and it is the
              only feedback that the button just became available.
            */}
            <div className="col-span-2 flex flex-wrap items-center gap-x-sq-2 text-sq-micro text-sq-ink-muted">
              {saved !== null && (
                <span className="flex items-center gap-sq-2" role="status">
                  <StatusPill tone="ok" label={`Saved ${saved.number} · rev ${saved.revision}`} />
                  <a
                    href={`/quotes/${quoteId}`}
                    className="font-medium text-sq-brand underline underline-offset-2"
                  >
                    Open
                  </a>
                </span>
              )}
              <span id="save-reason" aria-live="polite" className="min-w-0 flex-1 basis-48">
                {gateMessage}
              </span>
            </div>

            {/* Step 1 is six collapsible groups in one column: the chips are its table of contents. */}
            {step === 'details' && (
              <div className="col-span-2">
                <SectionJump issuesByPath={visibleIssuesByPath} />
              </div>
            )}
          </div>

          <ErrorSummary
            issues={issues}
            /*
             * Visible once a save has been attempted — and always when the server has said
             * something, because a refusal with a valid form is exactly the case that must not be
             * silent. `visible` was gated on `issues.length > 0`, which made a server-side refusal
             * invisible.
             */
            visible={saveError !== null || (showIssues && issues.length > 0)}
            {...(saveError === null ? {} : { serverMessage: saveError })}
            {...(saveDetails.length === 0 ? {} : { serverDetails: saveDetails })}
          />

          {step === 'details' && (
            /*
             * One provider for the whole step, because two components read the same check: the
             * ShedSafe panel pins and imports, and the Design group shows the six certified values
             * read-only a few hundred pixels below it. Two fetches would let the panel announce
             * "Rating imported" while the fields still showed the previous numbers.
             */
            <SiteCheckProvider quoteId={quoteId}>
            {/*
              The actions (gates, pin, import, drift, popover) for every SiteCheck control on the step:
              the PIN button, the Building parameters popover, the Design group and the Shed group.
            */}
            <SiteCheckActionsProvider
              quoteId={quoteId}
              site={{
                address: site.address,
                suburb: site.suburb,
                state: site.state,
                postcode: site.postcode,
              }}
              client={{ firstName: customer.firstName, lastName: customer.lastName, email: customer.email }}
              /* The pitches the book sells for this span, for the popover's pitch select. */
              roofPitchHints={
                config.span === null
                  ? []
                  : roofPitchHintsForSpan(catalogue?.roofPitchGroups ?? [], config.span)
              }
              /*
               * The **email**, because that is the ShedSafe salesman key.
               *
               * Measured against the live API: a display name ("Dana Nguyen"), the API login
               * name ("wdsapi1") and an unregistered email are all refused with *"The
               * salesman provided is not a valid salesman username"*, while a registered
               * salesman's email is accepted and returns a real building id. Defaulting to
               * the display name meant every pin failed, with a message about a field the
               * operator had not been shown.
               */
              defaultSalesman={session.email}
              canWrite={session.capabilities.includes('quote:write')}
              onImported={(values) => {
                // The certified values replace what was typed. Only the ones ShedSafe
                // actually returned: a null is "not calculated", and writing it would blank
                // a real value.
                if (values.windRegion !== null) applyPartial({ windRegion: values.windRegion as never });
                if (values.terrainCategory !== null) {
                  applyPartial({ terrainCategory: values.terrainCategory as never });
                }
                if (values.importanceLevel !== null) {
                  applyPartial({ importanceLevel: values.importanceLevel as never });
                }
                if (values.buildingClass !== null) {
                  applyPartial({ buildingClass: values.buildingClass });
                }
                if (values.snowLoad !== null) applyPartial({ snowLoad: values.snowLoad });
                if (values.designWindSpeed !== null) {
                  applyPartial({ designWindSpeed: values.designWindSpeed });
                }
                /*
                 * Price it again, because an import always changes something that prices.
                 *
                 * `windRegion` and `terrainCategory` select the purlin span table and the
                 * frame schedule, so importing a rating **invalidates the price** — before
                 * this, `pricedAt` became `'stale'` and the operator was told to press
                 * "calculate again" immediately after being told the import succeeded. Two
                 * messages, one action, and the Save button blocked in between.
                 *
                 * `applyPartial` is called several times above, and each call is synchronously
                 * applied to the store, so reading the store here sees the imported values.
                 * The calculation is deferred one macrotask to let every `set` land and to keep
                 * it out of the render that produced it — the same rule `calculate` follows
                 * everywhere else: read the stores at call time, never from a closure.
                 */
                setTimeout(() => void calculate(), 0);
              }}
            >
            <div className="flex flex-col gap-sq-3">
              {/*
                `onBlur` here is how a field becomes "touched": React's blur bubbles through the React
                tree (the Building parameters popover included), so one handler covers every field.
              */}
              <div className="rounded-lg border border-sq-line bg-sq-surface" onBlur={markTouched}>
                {/*
                  The site check is rendered **into** the details panel, between Delivery and Design,
                  rather than beside it.

                  Measured 2026-11-10: as a separate card below the form, the site address sat at
                  `top 916` and the pin button at `top 3572` — 2 650 px apart, with the whole design
                  section in between. The three address groups are what a pin is *for*, so the button
                  now sits where the addresses end.
                */}
                <QuoteDetailsPanel
                  issuesByPath={visibleIssuesByPath}
                  unit={unit}
                  onUnitChange={setUnit}
                  /*
                   * The brace from the **evaluated cut list**, not a second lookup: the cut list is
                   * what the workshop builds from, and a separate query could name a different section
                   * for the same building.
                   */
                  kneeBrace={
                    evaluation?.members.find((member) => member.item === 'knee_brace')?.section ?? null
                  }
                />
              </div>
            </div>
            </SiteCheckActionsProvider>
            </SiteCheckProvider>
          )}

          {step === 'options' && <PlanPanel />}

          {step === 'cost' && (
            <>
              {/* The price column is not rendered on this step (editorLayout), so this is the one place
                  left that says the quote is blocked, has unpriced lines or rests on allowances. */}
              {evaluation !== null && <PriceWarnings evaluation={evaluation} />}
              <CostPanel
                price={evaluation === null ? null : evaluation.price}
                stale={pricedAt === 'stale'}
                calculating={calculating}
                onRecalculate={() => void calculate()}
                canSeeMargin={session.capabilities.includes('cost:margin')}
              />
              <SteelworkPanel members={evaluation === null ? [] : evaluation.members} />
              <PunchingPanel pages={evaluation === null ? [] : evaluation.punchings} />
            </>
          )}

          {/*
            ------------------------------------------------ step navigation only

            Save is **not** here any more. It moved to the header, so it is on every step and there
            is exactly one of it — two buttons for one action is how somebody presses the wrong one
            and believes they saved twice.

            What is left is navigation, plus the line that says why it is blocked. That line is about
            *this* button now: the fields still needed to move forward, not the save's gate.
          */}
          <div className="sticky bottom-0 -mx-sq-3 border-t border-sq-line bg-sq-surface/95 px-sq-3 py-sq-2 backdrop-blur">
            <div className="flex flex-wrap items-center gap-sq-2">
              {step !== 'details' && (
                <button
                  type="button"
                  onClick={() => goTo(step === 'cost' ? 'options' : 'details')}
                  className="min-h-11 cursor-pointer rounded-md border border-sq-line px-sq-3 text-sq-body font-medium transition-colors duration-sq-fast hover:bg-sq-ground"
                >
                  Back
                </button>
              )}

              {step !== 'cost' && (
                /*
                 * A **navigation** button, and its label has to say so.
                 *
                 * It once said "Save & next" while only moving to the next step — an operator pressed
                 * it, saw the step change, opened the quote list, and concluded saving was broken.
                 * The label now states the destination, and the sentence beside it names the fields
                 * that stop it.
                 */
                <button
                  type="button"
                  // Pressable while building fields are missing, like Save: the press reveals them. The
                  // same rule as the step tabs (`canAdvance`) — customer and site fields block Save only.
                  onClick={() =>
                    buildingIssueCount > 0 ? revealIssues() : goTo(step === 'details' ? 'options' : 'cost')
                  }
                  // No price yet is normal while the building is incomplete (a new quote has none), so
                  // only a missing price with nothing to fix disables — that is "still calculating".
                  disabled={evaluation === null && buildingIssueCount === 0}
                  className="min-h-11 cursor-pointer rounded-md bg-sq-brand px-sq-3 text-sq-body font-medium text-white transition-colors duration-sq-fast hover:bg-sq-brand-hover disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {step === 'details' ? 'Next: the plan' : 'Next: cost'}
                </button>
              )}

              {step !== 'cost' && (
                <span className="text-sq-micro text-sq-ink-muted" aria-live="polite">
                  {buildingIssueCount > 0
                    ? buildingIssueCount === 1
                      ? 'One building field still needs attention before the next step.'
                      : `${buildingIssueCount} building fields still need attention before the next step.`
                    : evaluation === null
                      ? calculating
                        ? 'Calculating the price…'
                        : 'Calculate the price first.'
                      : issues.length > 0
                        ? issues.length === 1
                          ? 'This step is ready. One field is still needed before saving.'
                          : `This step is ready. ${issues.length} fields are still needed before saving.`
                        : 'This step is ready. Save stays available in the top right on every step.'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* -------------------------------------------------- middle: the plan */}
        {/*
          The plan is on every step, not only the Options step. Step 1 changes the
          building's dimensions and Step 3 negotiates its price; both need the building
          visible. On Options it is the working surface; elsewhere it is a live preview
          with pointer events off.

          **Pinned to the viewport on desktop.** A CSS grid row is as tall as its tallest
          cell, and the step form beside this one is thousands of pixels tall — so this
          column was stretched to match it and the canvas inside grew to 934 × 6112.
          A 3D model drawn into a sheet twelve screens tall is one nobody can see: the
          camera frames the middle of it and the shed sits in a corner. Sticky plus a
          viewport height makes the drawing the size of a drawing, and keeps it in view
          while the form scrolls. Below `lg` the columns stack, so it stays in flow.

          **The offset is not `12px` below `xl`.** The price summary above is sticky too and measured
          61 px tall; with both pinned at `top: 12px` the plan slid underneath it and its top 49 px —
          the dimensions along the top edge — were hidden. `4.5rem` clears the strip, and `xl` returns
          to `sq-3` where the strip does not render.
        */}
        <div className={layout.planBoxClass}>
          {/*
            The purlin and girt rows travel with the price: they are settled by the book's span
            table, so before an evaluation there are none to draw and the model shows the frame
            without them rather than inventing a spacing.
          */}
          <PlanView
            interactive={step === 'options'}
            frameLayout={evaluation?.frameLayout ?? null}
            members={evaluation?.members ?? null}
          />
        </div>

        {/* ------------------------------------------------ right: the assistant */}
        {layout.showAssistant && (
          <AssistantColumn step={step} collapsed={railCollapsed} onToggle={() => setRailCollapsed((value) => !value)} />
        )}

        {/* -------------------------------------------------- right: the price */}
        {/* Not rendered on Cost (see `editorLayout`): the grid there has two columns, and a hidden third
            child would still drop to a new row. */}
        {layout.showPanel && (
          <div className="min-w-0">
            <div className="sticky top-sq-3">
              <PricePanel
                evaluation={evaluation}
                stages={stages}
                stale={pricedAt === 'stale'}
                calculating={calculating}
                error={priceError}
                onCalculate={() => void calculate()}
                saving={saving}
              />
            </div>
          </div>
        )}
      </div>

      {assistantOn && (
        <>
          <AssistantOverlay step={step} open={assistantOpen} onOpen={() => setAssistantOpen(true)} onClose={closeAssistant} />
          <PriceDetailsDrawer
            open={priceOpen}
            onClose={closePrice}
            evaluation={evaluation}
            stages={stages}
            stale={pricedAt === 'stale'}
            calculating={calculating}
            error={priceError}
            onCalculate={() => void calculate()}
            saving={saving}
          />
        </>
      )}
    </div>
  );
}
