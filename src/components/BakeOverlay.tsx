import { useEffect, useRef, useState } from "react";
import {
  bakePositionAt,
  BAKE_DURATION_S,
  clampBakeFrameDt,
} from "../logic/bakeProgress";
import { BAKE_ASSET_WAIT_MAX_MS, shouldWaitForBakeImage } from "../logic/bakeAssetPreload";
import { justBand } from "../logic/bake";
import { clampFirstOrderBakeValue, FIRST_ORDER_BAKE_NOW_CAPTION, isInBakeWindow } from "../logic/bakeAssist";
import { computeAdvancedBakeZoneOpacity } from "../logic/bakeGuideFade";
import { BAKE_ADVANCED_CAPTION_JA, BAKE_ADVANCED_MARK_JA } from "../state/advancedOrdersView";
import tetoImg from "../assets/characters/teto.webp";
import { t } from "../i18n";
import { UiIcon } from "./UiIcon";

interface BakeOverlayProps {
  targetStart: number;
  targetEnd: number;
  /** Issue #481 / #520: draw the darker JUST band (window centre +-7pt) of the window passed in. Every round kind
   *  (Guided / Lunch Rush / Dinner / FREE Cooking, whose window is the generic 48-88). Default off. */
  showJustBand?: boolean;
  /** Returns `false` when the take-out was refused (R8: the save could not take it). The needle then holds where it was taken out, so a retry
   *  submits the same value instead of a later, possibly burnt one. Any other return value (including none) is an accepted take-out. */
  /** Issue #939: freezes the bake needle while an in-app overlay / leave-confirmation modal is open. */
  paused?: boolean;
  /** First-pizza bake assist (../logic/bakeAssist.ts): while the needle is inside the green window the caption says 「今だよ！」 and
   *  「取り出す！」 glows. Speed, window and scoring are unchanged. Default off (every round but a save's first order). */
  firstOrderAssist?: boolean;
  /** 上級注文 1.0 PR-4（焼き上級、設計書 §5.2）: ゾーン（生焼け・適正・ジャスト・焦げ）が焼きの時計で約 0.6 秒から薄くなり約 1.2 秒で消える。
   *  針・ピザの色・時間・窓・採点は変えない。「目安なし」の印を出し、最初の 1 枚の「今だよ！」は出さない。既定 off（通常の注文は常時表示）。 */
  advancedBake?: boolean;
  onConfirm: (value: number) => void | boolean;
  onTick?: (value: number) => void;
}

/** Issue #419: the caption never reflects raw / perfect / burnt -- the player judges by the look of
 *  the pizza. (Replaces the state-revealing M3A captions and the post-fade neutral swap.) */
const CAPTION = t("commonUi.bake.caption");

/**
 * Issue #419 (Bake Human Feel): the needle moves one way only, 0 -> 100 over `BAKE_DURATION_S`,
 * and stops at the right end -- it never returns. Position is a pure function of elapsed *active*
 * BAKE time (../logic/bakeProgress.ts), so `PizzaStage`'s continuous bake visual, which reads the
 * same value through `onTick`, cannot run backwards either.
 *
 * First-pizza bake assist (../logic/bakeAssist.ts): with `firstOrderAssist`, and only while the needle is inside the green window,
 * the caption reads 「今だよ！」 and 「取り出す！」 glows -- a scoped exception to the neutral caption / no-glow rule below, for a
 * save's first order alone. Nothing about the clock or the window changes.
 *
 * The Guide is the target zone (with its raw / burnt flanks) and it stays visible for the whole
 * step (the former 0.6-1.2s fade is gone: with a 3s bake the zone had vanished before the needle
 * reached it). The needle stays one neutral colour; the caption is neutral and the CTA has no glow.
 *
 * Time only advances while the page is visible and focused, and one frame adds at most
 * `BAKE_MAX_FRAME_DT_S` (0.25s since the 2026-12-11 play-test: a slow device's long frames count in full, so the needle keeps to
 * the clock instead of falling behind), so returning from the background never jumps the needle. There is no
 * input lock. CONFIRM_BAKE still receives the raw 0..100 position; scoring is untouched.
 *
 * Issue #1101: `tetoImg` is preloaded before BAKE (`preloadBakeAssets`), and as defense-in-depth
 * the clock also holds at 0% if the avatar `<img>` is still loading on mount (bounded by
 * `BAKE_ASSET_WAIT_MAX_MS` so a stalled network never freezes the round).
 */

export function BakeOverlay({
  targetStart,
  targetEnd,
  showJustBand = false,
  paused = false,
  firstOrderAssist = false,
  advancedBake = false,
  onConfirm,
  onTick,
}: BakeOverlayProps) {
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);
  const positionRef = useRef(0);
  // R8: set when a take-out was refused; the needle stays where the player took it out until the take-out is accepted.
  const heldRef = useRef(false);
  const externalPausedRef = useRef(paused);
  const syncPauseRef = useRef<() => void>(() => {});
  const avatarImgRef = useRef<HTMLImageElement | null>(null);
  const markAssetsReadyRef = useRef<() => void>(() => {});
  const onTickRef = useRef(onTick);
  useEffect(() => {
    onTickRef.current = onTick;
  });
  useEffect(() => {
    externalPausedRef.current = paused;
    syncPauseRef.current();
  }, [paused]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    // Hidden and blurred are two independent pause reasons (a restored-but-unfocused window is
    // visible yet must stay paused), same as App.tsx's Cooking Time signals.
    let hidden = document.hidden;
    let blurred = false;
    // Issue #1101: if the avatar image is still downloading when BAKE mounts (e.g. very slow network
    // where preloading has not finished yet), keep the clock paused at 0% until it settles or the
    // safety timeout elapses. Already-preloaded / cached images start immediately with zero delay.
    let waitingForAssets = shouldWaitForBakeImage(avatarImgRef.current, tetoImg);
    let isPaused = hidden || externalPausedRef.current || waitingForAssets;
    let assetWaitTimer: number | null = null;

    function sync() {
      const nextPaused = hidden || blurred || externalPausedRef.current || waitingForAssets;
      // Coming back from any pause: the next frame measures from "now", so time away is never counted.
      if (isPaused && !nextPaused) {
        const resumedAt = performance.now();
        if (Number.isFinite(resumedAt)) last = resumedAt;
      }
      isPaused = nextPaused;
    }
    syncPauseRef.current = sync;
    function markAssetsReady() {
      if (!waitingForAssets) return;
      waitingForAssets = false;
      if (assetWaitTimer !== null) {
        window.clearTimeout(assetWaitTimer);
        assetWaitTimer = null;
      }
      sync();
    }
    markAssetsReadyRef.current = markAssetsReady;
    if (waitingForAssets) {
      assetWaitTimer = window.setTimeout(markAssetsReady, BAKE_ASSET_WAIT_MAX_MS);
    }
    function handleVisibility() {
      hidden = document.hidden;
      sync();
    }
    function handleBlur() {
      blurred = true;
      sync();
    }
    function handleFocus() {
      blurred = false;
      sync();
    }

    function tick(now: number) {
      if (Number.isFinite(now)) {
        const dt = now - last;
        last = now;
        if (!isPaused && !heldRef.current) {
          elapsedRef.current = Math.min(BAKE_DURATION_S, elapsedRef.current + clampBakeFrameDt(dt / 1000));
          positionRef.current = bakePositionAt(elapsedRef.current);
          setElapsed(elapsedRef.current);
          onTickRef.current?.(positionRef.current);
        }
      }
      raf = requestAnimationFrame(tick);
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    raf = requestAnimationFrame(tick);
    return () => {
      syncPauseRef.current = () => {};
      markAssetsReadyRef.current = () => {};
      if (assetWaitTimer !== null) window.clearTimeout(assetWaitTimer);
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const position = bakePositionAt(elapsed);
  const just = justBand({ start: targetStart, end: targetEnd });
  const zoneOpacity = advancedBake ? computeAdvancedBakeZoneOpacity(elapsed) : 1;
  const assistNow = firstOrderAssist && !advancedBake && isInBakeWindow(position, targetStart, targetEnd);

  // W1 I5b-4b: 「取り出す！」 sits in the same in-flow bottom CTA bar as PREPARE's 「焼く！」 and
  // CUT's 「切り終わる」 (`.prepare-bake-bar`), not inside this in-flow overlay under the pizza --
  // so it is always at the bottom of the visible area and never pushed off-screen by the
  // content above it (audit F-3, a timed decision).
  return (
    <>
      <div className="bake-overlay">
        <div className="bake-oven">
          <span className="bake-oven__flame"><UiIcon name="flame" size="text" /></span>
          <div className="bake-oven__caption-row">
            <img
              ref={avatarImgRef}
              className="bake-oven__caption-avatar"
              src={tetoImg}
              alt={t("commonUi.bake.tetoAlt")}
              width={22}
              height={22}
              decoding="async"
              onLoad={() => markAssetsReadyRef.current()}
              onError={() => markAssetsReadyRef.current()}
            />
            <p
              className={`bake-oven__caption${assistNow ? " bake-oven__caption--now" : ""}`}
              data-bake-assist={firstOrderAssist ? (assistNow ? "now" : "wait") : undefined}
            >
              {assistNow ? FIRST_ORDER_BAKE_NOW_CAPTION : advancedBake ? BAKE_ADVANCED_CAPTION_JA : CAPTION}
            </p>
            {advancedBake && (
              <span className="bake-oven__advanced-mark" data-testid="bake-advanced-mark">
                {BAKE_ADVANCED_MARK_JA}
              </span>
            )}
          </div>
        </div>
        <div className="bake-gauge" aria-hidden="true">
          <div
            className="bake-gauge__zones"
            data-testid="bake-gauge-zones"
            data-advanced-bake={advancedBake ? "true" : undefined}
            style={advancedBake ? { opacity: zoneOpacity } : undefined}
          >
            <div className="bake-gauge__zone bake-gauge__zone--raw" style={{ width: `${targetStart}%` }} />
            <div
              className="bake-gauge__target"
              style={{ left: `${targetStart}%`, width: `${targetEnd - targetStart}%` }}
            />
            {showJustBand && (
              <div
                className="bake-gauge__just"
                data-testid="bake-just-band"
                style={{ left: `${just.start}%`, width: `${just.end - just.start}%` }}
              />
            )}
            <div
              className="bake-gauge__zone bake-gauge__zone--burnt"
              style={{ width: `${100 - targetEnd}%` }}
            />
          </div>
          <div className="bake-gauge__needle" style={{ left: `${position}%` }} />
        </div>
      </div>
      <div className="action-row prepare-bake-bar bake-bar">
        <button
          type="button"
          className={`cta-button cta-button--bake${assistNow ? " cta-button--bake-now" : ""}`}
          onClick={() => {
            const rawValue = positionRef.current;
            const submittedValue =
              firstOrderAssist && !advancedBake
                ? clampFirstOrderBakeValue(rawValue, targetStart, targetEnd)
                : rawValue;
            if (onConfirm(submittedValue) === false) heldRef.current = true;
          }}
        >
          {t("commonUi.bake.takeOut")}
        </button>
      </div>
    </>
  );
}
