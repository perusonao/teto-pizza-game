import { useSyncExternalStore } from "react";
import { dough2ReadoutStore } from "../../logic/dough2/dough2Session";
import { dough2NextDisabledReason, dough2StatusText } from "../../logic/dough2/dough2Readout";

/** Dough Shaping 2.0: the DOUGH status line's text, live from the stage's read-out (`complete` is the step's own 「次へ」 gate). */
export function useDough2StatusText(complete: boolean): string {
  const r = useSyncExternalStore(dough2ReadoutStore.subscribe, dough2ReadoutStore.get, dough2ReadoutStore.get);
  return dough2StatusText(r, complete);
}

/** Issue #1440: live reason why 「次へ」 cannot be pressed yet in DOUGH, or `null` once ready. */
export function useDough2NextDisabledReason(complete: boolean): string | null {
  const r = useSyncExternalStore(dough2ReadoutStore.subscribe, dough2ReadoutStore.get, dough2ReadoutStore.get);
  return dough2NextDisabledReason(r, complete);
}
