import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import { claimWeeklyRankReward, type ClaimWeeklyRankRewardResult } from "../firebase/claimWeeklyRankReward";
import { claimableWeeklyPeriodIds } from "../shared/lunchRushWeeklyRewards";
import type { GameAction, GameState } from "./gameReducer";
import { runWeeklyRewardClaim, type WeeklyRewardCredited } from "./weeklyRewardCommit";

/**
 * Lunch Rush weekly ranking rewards (Issue #1080 P3, design §3.5 / §3.6; Owner R-7 / R-8 / R-9 / R-10): the HOME side of the claim.
 *
 * - R-7: asks the server only when HOME is shown with nothing else in the way (`active`: no other notice, no overlay). The Pitz are
 *   paid when the answer arrives, so the dialog and the balance appear together; during play nothing is asked, paid or shown.
 * - R-8: a week newer than `checkedThrough` is the trigger; the server answers for up to four finished weeks and every unpaid one is
 *   in the one dialog.
 * - R-9: the dialog exists only when something was paid; an answer with nothing to pay only moves `checkedThrough`.
 * - R-10: unavailable (Firebase unset, no sign-in) -> quiet, not asked again this session; a failed call or save -> quiet, asked again
 *   on the next HOME arrival, at most `MAX_FAILED_CLAIMS_PER_SESSION` failures a session (the Owner confirms the number in #1080).
 * - Pitz and markers are written by `runWeeklyRewardClaim` (P2): only the server's amounts, once per week, in one verified write.
 * The dialog is session-only state: a crash right after the write pays without showing it (accepted by the Owner, open question 2).
 */
export const MAX_FAILED_CLAIMS_PER_SESSION = 3;

export interface WeeklyRewardDialogState {
  credited: WeeklyRewardCredited[];
  totalPitz: number;
}

export interface UseWeeklyRewardClaimOptions {
  /** HOME is shown and no other notice / overlay is in the way. */
  active: boolean;
  state: GameState;
  dispatch: Dispatch<GameAction>;
  /** Injectable for tests; the real one is the P1 wrapper. */
  claim?: () => Promise<ClaimWeeklyRankRewardResult>;
  now?: () => number;
}

export function useWeeklyRewardClaim({ active, state, dispatch, claim = claimWeeklyRankReward, now = Date.now }: UseWeeklyRewardClaimOptions) {
  const [dialog, setDialog] = useState<WeeklyRewardDialogState | null>(null);
  const stateRef = useRef(state);
  const activeRef = useRef(active);
  const inFlightRef = useRef(false);
  const stoppedRef = useRef(false);
  const failuresRef = useRef(0);
  // Kept current after every render, before the effect below reads them (effects run in order).
  useEffect(() => {
    stateRef.current = state;
    activeRef.current = active;
  });
  useEffect(
    () => () => {
      activeRef.current = false;
    },
    [],
  );

  useEffect(() => {
    if (!active || inFlightRef.current || stoppedRef.current) return;
    // Nothing has finished yet (before the first paying week) or this save has already heard about the newest finished week.
    const newest = claimableWeeklyPeriodIds(now())[0];
    if (newest === undefined) return;
    const checkedThrough = stateRef.current.weeklyRewards?.checkedThrough;
    if (checkedThrough !== undefined && checkedThrough >= newest) return;

    inFlightRef.current = true;
    void (async () => {
      try {
        const answer = await claim();
        if (answer.status === "unavailable") {
          stoppedRef.current = true;
          return;
        }
        if (answer.status === "failed") {
          failuresRef.current += 1;
          if (failuresRef.current >= MAX_FAILED_CLAIMS_PER_SESSION) stoppedRef.current = true;
          return;
        }
        // The player left HOME (or something else came up) while the call was out: pay at the next arrival instead, when the
        // dialog can be shown with the Pitz.
        if (!activeRef.current) return;
        const step = runWeeklyRewardClaim(stateRef.current, answer);
        if (step.status === "refused") {
          failuresRef.current += 1;
          if (failuresRef.current >= MAX_FAILED_CLAIMS_PER_SESSION) stoppedRef.current = true;
          return;
        }
        if (step.status !== "committed") return;
        for (const action of step.actions) dispatch(action);
        if (step.credited.length > 0) setDialog({ credited: step.credited, totalPitz: step.totalPitz });
      } catch {
        failuresRef.current += 1;
        if (failuresRef.current >= MAX_FAILED_CLAIMS_PER_SESSION) stoppedRef.current = true;
      } finally {
        inFlightRef.current = false;
      }
    })();
  }, [active, claim, dispatch, now]);

  const dismiss = useCallback(() => setDialog(null), []);
  return { dialog, dismiss };
}
