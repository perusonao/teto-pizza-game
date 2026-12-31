import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { getIngredient } from "../data/ingredients";
import { searExperienceEnabled } from "../data/searExperienceGate";
import { searFullMsOverride } from "../preview/searPreview";
import { SEAR_DONE_MS, SEAR_GUARD_MS, searOfferedIngredient } from "../logic/sear/searOffer";
import { searPillPlacement, type SearPillPlacement } from "../logic/sear/searPillPlacement";
import { SEAR_FULL_MS, SEAR_IDLE, SEAR_LOOK_COPY, searAmountAt, searHoldReducer, searHoldingTitle, searLookOf } from "../logic/sear/searHold";
import { SEAR_STAGE_LABEL_JA, SEAR_STAGES, searStageOf, type SearTarget } from "../logic/sear/searWindow";
import { SEARED_PIECE_CLASS, sausageSearStyle } from "../logic/sear/sausageSear";
import type { RoundKind } from "../state/roundKind";
import { IngredientGlyph } from "./IngredientGlyph";
import "./Sear.css";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

interface SearLayerProps {
  phase: string;
  makingStep: string;
  roundKind: RoundKind;
  /** The stage accepts input (same condition as `PizzaStage`'s `interactive`). */
  active: boolean;
  selectedIngredientId: string | null;
  ownedIngredientIds: readonly string[];
  /** Ingredient ids already placed on the pizza (keeps the sear button reachable if selection moves away). */
  placedIngredientIds?: readonly string[];
  /** `GameState.searedLook`: its keys are the seared ingredients. */
  searedLook?: Readonly<Record<string, number>>;
  /**
   * Issue #941: recipe sear window for Guided / Practice rounds ONLY (e.g. `salsiccia` -> `[0.3, 0.9)`).
   * MUST be `null`/`undefined` in Free Cooking (Anti-Oracle: never reveal whether a Research target needs searing).
   */
  searTarget?: SearTarget | null;
  /** Any change of these closes a sear screen that is open (a step change / "やり直す" discards it, like an in-flight gesture). */
  makingStepToken: number;
  resetToken: number;
  /** Dispatches SEAR_INGREDIENT with the chosen amount (0..1). `replace: true` updates an already-seared ingredient (#941). */
  onSear: (ingredientId: string, amount: number, replace?: boolean) => void;
  /** True while the sear screen (and the short guard after it) is up: GameScreen makes the dock inert meanwhile (the same busy state as the 炒める prep). */
  onBusyChange?: (busy: boolean) => void;
}

/** Repaint rate while the finger is down (~20Hz: smooth enough to watch the colour move, cheap enough for a phone). */
const TICK_MS = 50;

const nowMs = () => performance.now();

/** The event's own moment on the `performance.now()` clock; a stamp that is not finite / positive / within a minute of "now" is replaced by "now". */
function eventMoment(stamp: number): number {
  const now = nowMs();
  return Number.isFinite(stamp) && stamp > 0 && Math.abs(stamp - now) <= 60_000 ? stamp : now;
}

/**
 * Cooking Sear (Issue #724 / #941): the "🔥 炙る" control rendered INSIDE `.pizza-stage` after the dough.
 *
 * - Closed state: shows current sear stage on the pill (`🔥 炙る / 生`) or done button (`✓ 炙り済み・こんがり`),
 *   which can be tapped again to re-adjust all sausage pieces on the pizza at once.
 * - Open state: provides BOTH whole-pizza bulk controls (continuous range slider + 5 stage buttons + confirm)
 *   AND the existing tactile long-press button (`🔥 長押しで炙る`), together with a visible stage badge and
 *   progress gauge (with target window highlight in Guided rounds that require sear; neutral in Free Cooking).
 */
export function SearLayer(props: SearLayerProps) {
  const { phase, makingStep, roundKind, active, selectedIngredientId, ownedIngredientIds, placedIngredientIds, makingStepToken, resetToken } = props;
  const offered = searOfferedIngredient({ enabled: searExperienceEnabled(), phase, makingStep, roundKind, active, selectedIngredientId, ownedIngredientIds, placedIngredientIds });
  if (offered === null) return null;
  // The sear screen belongs to one (step, pizza, ingredient): any change remounts it, which discards it without dispatching anything.
  return <SearOffer key={`${makingStepToken}:${resetToken}:${offered}`} {...props} offered={offered} />;
}

/**
 * Where the pill / done mark sit (see ../logic/sear/searPillPlacement.ts). Re-measured when the stage or the dough is resized or the dough changes shape
 * (its class).
 */
function useSearPlacement(anchor: RefObject<HTMLElement | null>, deps: readonly unknown[]): SearPillPlacement {
  const [placement, setPlacement] = useState<SearPillPlacement>("band");
  useLayoutEffect(() => {
    const el = anchor.current;
    const stage = el?.offsetParent as HTMLElement | null;
    const dough = stage?.querySelector<HTMLElement>(".pizza-dough") ?? null;
    if (!el || !stage || !dough) return;
    const measure = () => {
      const s = stage.getBoundingClientRect();
      const d = dough.getBoundingClientRect();
      setPlacement(
        searPillPlacement(
          { left: s.left, top: s.top, right: s.right, bottom: s.bottom },
          { left: d.left, top: d.top, right: d.right, bottom: d.bottom },
          dough.classList.contains("pizza-dough--square-pan"),
        ),
      );
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(stage);
    observer?.observe(dough);
    const shape = typeof MutationObserver === "undefined" ? null : new MutationObserver(measure);
    shape?.observe(dough, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      shape?.disconnect();
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return placement;
}

function SearOffer(props: SearLayerProps & { offered: string }) {
  const { offered, searedLook, searTarget, onSear, onBusyChange } = props;
  const currentSearedAmount = searedLook?.[offered];
  const seared = currentSearedAmount !== undefined;

  const [hold, dispatchHold] = useReducer(searHoldReducer, SEAR_IDLE);
  const [screen, setScreen] = useState(false);
  const [amount, setAmount] = useState(0);
  const [manualAmount, setManualAmount] = useState<number | null>(null);
  const [guard, setGuard] = useState(false);
  const downOnPill = useRef(false);
  const activeHoldPointerIdRef = useRef<number | null>(null);
  const guardTimer = useRef<number | undefined>(undefined);
  const holdRef = useRef<HTMLButtonElement>(null);
  const anchorRef = useRef<HTMLElement>(null);
  const onSearRef = useRef(onSear);
  const searedAtCommitRef = useRef(seared);
  useEffect(() => {
    onSearRef.current = onSear;
  }, [onSear]);
  useEffect(() => {
    searedAtCommitRef.current = seared;
  }, [seared]);

  // The hold length that reaches the fully seared look: the shipped default, or the Preview / DEV comparison value (?cookSearMs=).
  const fullMs = searFullMsOverride() ?? SEAR_FULL_MS;
  const holding = hold.status === "holding";
  const released = hold.status === "released";
  const startedAt = hold.status === "holding" ? hold.startedAt : null;

  // While the finger is down: repaint the colour from the held time. Nothing else runs; there is no time-out.
  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setInterval(() => setAmount(searAmountAt(nowMs() - startedAt, fullMs)), TICK_MS);
    return () => window.clearInterval(timer);
  }, [startedAt, fullMs]);

  const close = useCallback(() => {
    activeHoldPointerIdRef.current = null;
    dispatchHold({ type: "CANCEL" });
    setScreen(false);
    setAmount(0);
    setManualAmount(null);
  }, []);

  const closeWithGuard = useCallback(() => {
    close();
    setGuard(true);
    window.clearTimeout(guardTimer.current);
    guardTimer.current = window.setTimeout(() => setGuard(false), SEAR_GUARD_MS);
  }, [close]);

  // A kept result from long press: tell the reducer once, show the words for a moment, then close with the guard up.
  const keptAmount = hold.status === "released" ? hold.amount : null;
  useEffect(() => {
    if (keptAmount === null) return;
    if (searedAtCommitRef.current) onSearRef.current(offered, keptAmount, true);
    else onSearRef.current(offered, keptAmount);
    const t = window.setTimeout(() => {
      closeWithGuard();
    }, SEAR_DONE_MS);
    return () => window.clearTimeout(t);
  }, [keptAmount, offered, closeWithGuard]);

  useEffect(() => () => window.clearTimeout(guardTimer.current), []);

  // Leaving the page / the app mid-hold discards the hold, and an open screen with it.
  useEffect(() => {
    if (!screen || released) return;
    const abort = () => close();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") close();
    };
    window.addEventListener("blur", abort);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", abort);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [screen, released, close]);

  const busy = screen || guard;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);

  useEffect(() => {
    if (screen) holdRef.current?.focus();
  }, [screen]);

  // The pill / done mark are the only things on the stage while the screen is closed; the screen itself covers the whole stage.
  const where = useSearPlacement(anchorRef, [screen, seared]);
  const placement = where === "band" ? undefined : where;

  const open = () => {
    dispatchHold({ type: "CANCEL" });
    setAmount(0);
    setManualAmount(seared ? currentSearedAmount : null);
    setScreen(true);
  };

  const onTriggerPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const startedHere = downOnPill.current;
    downOnPill.current = false;
    if (!startedHere) return;
    // Open only when the finger is released ON the pill, so a press that slides off it opens nothing.
    const r = event.currentTarget.getBoundingClientRect();
    if (event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom) open();
  };

  const press = (stamp: number) => {
    setManualAmount(null);
    setAmount(0);
    dispatchHold({ type: "PRESS", now: eventMoment(stamp) });
  };
  const release = (stamp: number) => {
    dispatchHold({ type: "RELEASE", now: eventMoment(stamp), fullMs });
  };

  const applyManual = () => {
    if (manualAmount === null || holding || released) return;
    if (seared) onSearRef.current(offered, manualAmount, true);
    else onSearRef.current(offered, manualAmount);
    closeWithGuard();
  };

  if (!screen) {
    if (seared) {
      const doneStage = searStageOf(currentSearedAmount);
      const doneLabel = SEAR_STAGE_LABEL_JA[doneStage];
      return (
        <>
          <button
            ref={anchorRef as RefObject<HTMLButtonElement>}
            type="button"
            className="cooking-sear-done"
            role="status"
            data-testid="cooking-sear-done"
            data-placement={placement}
            data-stage={doneStage}
            aria-label={t("sear.doneAria", { doneLabel })}
            onPointerDown={() => {
              downOnPill.current = true;
            }}
            onPointerUp={onTriggerPointerUp}
            onPointerCancel={() => {
              downOnPill.current = false;
            }}
            onClick={(event) => {
              if (event.detail === 0) open();
            }}
          >
            <span><UiIcon name="check" size="text" /> {t("sear.done")}</span>
            <span className="cooking-sear-done__stage" data-testid="cooking-sear-done-stage">
              {doneLabel}
            </span>
          </button>
          {guard && <div className="cooking-sear-guard" data-testid="cooking-sear-guard" />}
        </>
      );
    }
    return (
      <>
        <button
          ref={anchorRef as RefObject<HTMLButtonElement>}
          type="button"
          className="cooking-sear-pill"
          data-testid="cooking-sear-pill"
          data-placement={placement}
          data-stage="raw"
          aria-label={t("sear.adjustAria")}
          onPointerDown={() => {
            downOnPill.current = true;
          }}
          onPointerUp={onTriggerPointerUp}
          onPointerCancel={() => {
            downOnPill.current = false;
          }}
          onClick={(event) => {
            // Keyboard (Enter / Space) only: a pointer press is handled by pointerup above.
            if (event.detail === 0) open();
          }}
        >
          <span><UiIcon name="flame" size="status" /> {t("sear.pill")}</span>
          <span className="cooking-sear-pill__stage" data-testid="cooking-sear-pill-stage">
            {t("sear.raw")}
          </span>
        </button>
        {guard && <div className="cooking-sear-guard" data-testid="cooking-sear-guard" />}
      </>
    );
  }

  const sausage = getIngredient(offered);
  // What is on screen is: released hold > active hold > manual slider/stage pick > raw (0).
  const shownAmount = released ? hold.amount : holding ? amount : manualAmount ?? 0;
  const look = searLookOf(shownAmount);
  const stage = searStageOf(shownAmount);
  const stageLabel = SEAR_STAGE_LABEL_JA[stage];
  const pct = Math.round(shownAmount * 100);
  const mode = released ? "done" : holding ? "holding" : "idle";
  const title = released
    ? SEAR_LOOK_COPY[searLookOf(hold.amount)]
    : holding
      ? searHoldingTitle(shownAmount)
      : hold.status === "idle" && hold.tooShort
        ? t("sear.holdMore")
        : manualAmount !== null
          ? t("sear.overall", { stageLabel })
          : t("sear.holdNote");

  const canApplyManual = !holding && !released && manualAmount !== null && (seared || manualAmount > 0);

  const onHoldPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pid = typeof event.pointerId === "number" ? event.pointerId : null;
    if (activeHoldPointerIdRef.current !== null && pid !== null && pid !== activeHoldPointerIdRef.current) return;
    event.preventDefault();
    if (pid !== null) {
      activeHoldPointerIdRef.current = pid;
      try {
        event.currentTarget.setPointerCapture(pid);
      } catch {
        /* a pointer that is already gone: the release below simply never comes, and pointercancel drops the hold */
      }
    }
    press(event.nativeEvent.timeStamp);
  };
  const onHoldPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pid = typeof event.pointerId === "number" ? event.pointerId : null;
    if (activeHoldPointerIdRef.current !== null && pid !== null && pid !== activeHoldPointerIdRef.current) return;
    activeHoldPointerIdRef.current = null;
    release(event.nativeEvent.timeStamp);
  };
  const onHoldPointerCancel = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pid = typeof event.pointerId === "number" ? event.pointerId : null;
    if (activeHoldPointerIdRef.current !== null && pid !== null && pid !== activeHoldPointerIdRef.current) return;
    activeHoldPointerIdRef.current = null;
    dispatchHold({ type: "CANCEL" });
  };
  const onHoldKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    press(event.nativeEvent.timeStamp);
  };
  const onHoldKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    release(event.nativeEvent.timeStamp);
  };

  return (
    <div
      className="cooking-sear"
      data-testid="cooking-sear"
      data-mode={mode}
      data-look={look}
      data-stage={stage}
      data-full-ms={fullMs}
      style={{ "--sear-heat": shownAmount.toFixed(3) } as CSSProperties}
    >
      <div className="cooking-sear__header">
        <p className={`cooking-sear__title${released ? " cooking-sear__title--result" : ""}`} data-testid="cooking-sear-title">
          {title}
        </p>
        <span className={`cooking-sear__stage-badge cooking-sear__stage-badge--${stage}`} data-testid="cooking-sear-stage">
          {stageLabel}
        </span>
      </div>

      <div className="cooking-sear__plate">
        <span className="cooking-sear__glow" aria-hidden="true" />
        <span className="cooking-sear__flames" aria-hidden="true" data-testid="cooking-sear-flames">
          <i />
          <i />
          <i />
        </span>
        <span className="cooking-sear__smoke" aria-hidden="true" data-testid="cooking-sear-smoke">
          <i />
          <i />
          <i />
        </span>
        {sausage && (
          <span className={`cooking-sear__food ${SEARED_PIECE_CLASS}`} style={sausageSearStyle(shownAmount)} aria-hidden="true" data-testid="cooking-sear-food">
            <IngredientGlyph ingredient={sausage} />
            {/* Grill marks: a black copy of the same drawing, cut into diagonal bars by a mask, so the bars follow the sausage's own outline. Opacity = the browning. */}
            <span className="cooking-sear__marks" aria-hidden="true" data-testid="cooking-sear-marks">
              <IngredientGlyph ingredient={sausage} />
            </span>
          </span>
        )}
      </div>

      {/* Issue #941 (a) & (b): visible stage progress gauge + whole-pizza bulk controls (slider & stage buttons) */}
      <div className="cooking-sear__bulk" data-testid="cooking-sear-bulk">
        <div className="cooking-sear__gauge-wrap">
          <div
            className="cooking-sear__gauge"
            role="progressbar"
            aria-label={t("sear.progressAria")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-valuetext={stageLabel}
            data-testid="cooking-sear-gauge"
          >
            {searTarget && (
              <span
                className="cooking-sear__gauge-target"
                data-testid="cooking-sear-target-band"
                style={{
                  left: `${Math.round(searTarget.min * 100)}%`,
                  width: `${Math.round((searTarget.max - searTarget.min) * 100)}%`,
                }}
                aria-hidden="true"
              />
            )}
            <span className="cooking-sear__gauge-fill" style={{ width: `${pct}%` }} />
            <span className="cooking-sear__gauge-tick" style={{ left: "30%" }} aria-hidden="true" />
            <span className="cooking-sear__gauge-tick" style={{ left: "62%" }} aria-hidden="true" />
            <span className="cooking-sear__gauge-tick" style={{ left: "90%" }} aria-hidden="true" />
          </div>
          {searTarget && (
            <span className="cooking-sear__target-hint" data-testid="cooking-sear-target-hint">
              {t("sear.target")}
            </span>
          )}
        </div>

        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={pct}
          disabled={holding || released}
          className="cooking-sear__slider"
          data-testid="cooking-sear-slider"
          aria-label={t("sear.overallAria")}
          aria-valuetext={stageLabel}
          onChange={(event) => {
            const v = Number(event.currentTarget.value);
            if (Number.isFinite(v)) {
              dispatchHold({ type: "CANCEL" });
              setManualAmount(Math.min(1, Math.max(0, v / 100)));
            }
          }}
        />

        <div className="cooking-sear__presets" role="group" aria-label={t("sear.stageAria")}>
          {SEAR_STAGES.map((s) => (
            <button
              key={s.stage}
              type="button"
              disabled={holding || released}
              className={`cooking-sear__preset${stage === s.stage ? " cooking-sear__preset--active" : ""}`}
              data-testid={`cooking-sear-stage-${s.stage}`}
              aria-pressed={stage === s.stage}
              onClick={() => {
                dispatchHold({ type: "CANCEL" });
                setManualAmount(s.presetAmount);
              }}
            >
              {s.labelJa}
            </button>
          ))}
        </div>
      </div>

      {released ? (
        <div className="cooking-sear__holdslot" aria-hidden="true" />
      ) : (
        <div className="cooking-sear__actions">
          <button
            type="button"
            ref={holdRef}
            className="cooking-sear__hold"
            data-testid="cooking-sear-hold"
            data-holding={holding ? "true" : "false"}
            aria-label={t("sear.holdHelp", { seconds: Math.round(fullMs / 1000) })}
            onPointerDown={onHoldPointerDown}
            onPointerUp={onHoldPointerUp}
            onPointerCancel={onHoldPointerCancel}
            onBlur={() => {
              activeHoldPointerIdRef.current = null;
              dispatchHold({ type: "INTERRUPT" });
            }}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={onHoldKeyDown}
            onKeyUp={onHoldKeyUp}
          >
            <UiIcon name="flame" size="status" /> {holding ? t("sear.searing") : t("sear.holdToSear")}
          </button>
          <button
            type="button"
            className="cooking-sear__apply"
            data-testid="cooking-sear-apply"
            disabled={!canApplyManual}
            onClick={applyManual}
          >
            <UiIcon name="check" size="text" /> {t("sear.confirm")}
          </button>
        </div>
      )}

      <span className="cooking-sear-sr" role="status" aria-live="polite">
        {released ? title : holding ? t("sear.searingAria", { stageLabel }) : t("sear.idleAria", { stageLabel })}
      </span>
      {searFullMsOverride() !== null && (
        <span className="cooking-sear__tune" data-testid="cooking-sear-tune" aria-hidden="true">
          {t("sear.tuneSeconds", { n: Math.round(fullMs / 1000) })}
        </span>
      )}
      <button type="button" className="cooking-sear__close" data-testid="cooking-sear-cancel" aria-label={t("sear.cancel")} onClick={close}>
        <UiIcon name="close" size="status" />
      </button>
    </div>
  );
}
