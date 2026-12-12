/** Player-facing copy for the R8 (#617) round journal: the completed-for-you notice, the kept-journal notice, and why a round could not be saved. */
import { getIngredient } from "../data/ingredients";
import { getRecipe, type RecipeId } from "../data/recipes";
import { TECHNIQUES } from "../data/techniques";
import type { CommitFailure } from "./persistence";
import type { SaveWriteBlock } from "./persistence";
import type { HeldPendingRoundReason, PendingRoundSummary } from "./pendingRound";
import { t } from "../i18n";

export interface RoundNoticeCopy {
  title: string;
  /** One line per fact; empty strings never appear. */
  lines: string[];
}

export function describeSettledRound(summary: PendingRoundSummary): RoundNoticeCopy {
  const title = t("roundNotice.settled.title");
  const lines: string[] = [];
  if (summary.outcome === "REGISTERED") {
    const name = summary.recipeId ? (getRecipe(summary.recipeId as RecipeId)?.nameJa ?? summary.recipeId) : t("roundNotice.settled.fallbackName");
    lines.push(t("roundNotice.settled.registered", { name, stars: summary.stars !== null ? `（★${summary.stars}）` : "" }));
    if (summary.discovered) lines.push(t("roundNotice.settled.discovered"));
    if (summary.newBest) lines.push(t("roundNotice.settled.newBest"));
    if (summary.earnedPitz > 0) lines.push(`Pitz +${summary.earnedPitz}`);
    // B案 Phase 2b: a practice round (shop model only) completed as practice -- no Pitz, no reputation.
    if (summary.practice) lines.push(t("roundNotice.settled.practice"));
  } else if (summary.outcome === "ORIGINAL") {
    lines.push(t("roundNotice.settled.original"));
  } else if (summary.outcome === "FAILED") {
    lines.push(t("roundNotice.settled.failed"));
  } else {
    lines.push(t("roundNotice.settled.noMatch"));
  }
  if (summary.unfinishedFinish) {
    lines.push(t("roundNotice.settled.unfinishedFinish"));
  }
  if (summary.newMaterialIds.length > 0) {
    lines.push(t("roundNotice.newMaterials", { names: summary.newMaterialIds.map((id) => getIngredient(id)?.nameJa ?? id).join(t("roundNotice.separator")) }));
  }
  if (summary.newTechniqueIds.length > 0) {
    lines.push(t("roundNotice.newTechniques", { names: summary.newTechniqueIds.map((id) => TECHNIQUES.find((tech) => tech.id === id)?.nameJa ?? id).join(t("roundNotice.separator")) }));
  }
  return { title, lines };
}

export function describeHeldRound(reason: HeldPendingRoundReason): RoundNoticeCopy {
  const title = t("roundNotice.held.title");
  const body: Record<HeldPendingRoundReason, string> = {
    "unknown-version": t("roundNotice.held.newerVersion"),
    unresolvable: t("roundNotice.held.unknownContent"),
    corrupt: t("roundNotice.held.unreadable"),
    oversize: t("roundNotice.held.tooLarge"),
  };
  const recovery: Record<HeldPendingRoundReason, string> = {
    "unknown-version": t("roundNotice.held.recoverNewer"),
    unresolvable: t("roundNotice.held.recoverMatching"),
    corrupt: t("roundNotice.held.recoverManual"),
    oversize: t("roundNotice.held.recoverManual"),
  };
  return {
    title,
    lines: [body[reason], recovery[reason], t("roundNotice.held.blocksFinish")],
  };
}

const BLOCK_REASON: Record<SaveWriteBlock, string> = {
  "unknown-schema": t("roundNotice.save.newerVersion"),
  "quarantine-failed": t("roundNotice.save.corruptNotBackedUp"),
  "quarantine-too-large": t("roundNotice.save.corruptTooLarge"),
  "storage-error": t("roundNotice.save.unreadable"),
  "load-failed": t("roundNotice.save.loadFailed"),
  "stale-save": t("roundNotice.save.unexpectedTarget"),
  "save-too-large": t("roundNotice.save.tooLargeStopped"),
};

const FAILURE_REASON: Record<CommitFailure, string> = {
  quota: t("roundNotice.save.quotaFull"),
  unavailable: t("roundNotice.save.writeBlocked"),
  dropped: t("roundNotice.save.notPersisted"),
  mismatch: t("roundNotice.save.mismatch"),
  oversize: t("roundNotice.save.recordTooLarge"),
  occupied: t("roundNotice.save.pendingRecord"),
};

/** Why the round could not be saved, and what the player may do (the game never goes on without the save holding the round). */
export function describeRoundSaveFailure(
  cause: { kind: "blocked"; block: SaveWriteBlock } | { kind: "failed"; failure: CommitFailure },
  step: "bake" | "post-bake" | "leave" | "dinner-clear" | "shop-expansion",
  held = false,
): RoundNoticeCopy {
  // A kept journal that this build cannot act on is not something HOME can confirm: say what is true.
  const reason =
    cause.kind === "failed" && cause.failure === "occupied" && held
      ? t("roundNotice.save.heldRecord")
      : cause.kind === "blocked"
        ? BLOCK_REASON[cause.block]
        : FAILURE_REASON[cause.failure];
  if (step === "leave") {
    return {
      title: t("roundNotice.saveFailed.settle.title"),
      lines: [reason, t("roundNotice.saveFailed.settle.body")],
    };
  }
  // #1002 PR-C (design §6.3): the expansion was not saved, so nothing changed (no Pitz paid, no promotion).
  if (step === "shop-expansion") {
    return {
      title: t("roundNotice.saveFailed.expansion.title"),
      lines: [reason, t("roundNotice.saveFailed.expansion.body")],
    };
  }
  if (step === "dinner-clear") {
    return {
      title: t("roundNotice.saveFailed.dinner.title"),
      lines: [reason, t("roundNotice.saveFailed.dinner.body")],
    };
  }
  return {
    title: step === "bake" ? t("roundNotice.saveFailed.bake") : t("roundNotice.saveFailed.advance"),
    lines: [
      reason,
      cause.kind === "blocked" && (cause.block === "stale-save" || cause.block === "load-failed")
        ? t("roundNotice.saveFailed.reload")
        : t("roundNotice.saveFailed.retry"),
    ],
  };
}

/** P1-1 (Issue #664): the confirmation for getting rid of a kept journal. Shown on HOME only. */
export interface HeldDiscardDialogCopy {
  title: string;
  /** What is about to happen and what is lost. */
  lines: string[];
  /** Extra warning for a journal a matching build could still complete (`unknown-version` / `unresolvable`). */
  strongWarning: string[] | null;
  /** Each must be ticked before the button works. */
  checks: { id: "irreversible" | "completable" | "replace-latest"; label: string }[];
  confirmLabel: string;
}

export function describeHeldDiscardDialog(reason: HeldPendingRoundReason, replacesLatest: boolean): HeldDiscardDialogCopy {
  const completable = reason === "unknown-version" || reason === "unresolvable";
  const checks: HeldDiscardDialogCopy["checks"] = [
    { id: "irreversible", label: t("roundNotice.discard.ack.noRegister") },
  ];
  if (completable) {
    checks.push({ id: "completable", label: t("roundNotice.discard.ack.couldComplete") });
  }
  if (replacesLatest) {
    checks.push({ id: "replace-latest", label: t("roundNotice.discard.ack.replaceBackup") });
  }
  return {
    title: t("roundNotice.discard.title"),
    lines: [
      t("roundNotice.discard.body.backup"),
      t("roundNotice.discard.body.othersUnchanged"),
      t("roundNotice.discard.body.noBackupNoDiscard"),
      t("roundNotice.discard.body.noRestore"),
    ],
    strongWarning: completable
      ? [
          reason === "unknown-version"
            ? t("roundNotice.discard.body.newerVersion")
            : t("roundNotice.discard.body.unknownContent"),
          // Issue #1109 (K12): the shop's rewards of a settled round include reputation and research points too.
          t("roundNotice.discard.body.consequence"),
        ]
      : null,
    checks,
    confirmLabel: t("roundNotice.discard.confirm"),
  };
}

const DISCARD_FAILURE: Record<string, string> = {
  "no-storage": t("roundNotice.discard.fail.writeBlocked"),
  "storage-error": t("roundNotice.discard.fail.unreadable"),
  "load-failed": t("roundNotice.discard.fail.loadFailed"),
  "stale-save": t("roundNotice.discard.fail.unexpectedTarget"),
  "stale-during-discard": t("roundNotice.discard.fail.updated"),
  "not-readable": t("roundNotice.discard.fail.dataUnreadable"),
  "not-held": t("roundNotice.discard.fail.nothing"),
  "too-large": t("roundNotice.discard.fail.tooLarge"),
  changed: t("roundNotice.discard.fail.changed"),
  "replace-not-confirmed": t("roundNotice.discard.fail.noReplaceAck"),
  "backup-failed": t("roundNotice.discard.fail.backupFailed"),
  "write-failed": t("roundNotice.discard.fail.removeFailed"),
  "verify-failed": t("roundNotice.discard.fail.unverified"),
};

export function describeHeldDiscardFailure(reason: string): RoundNoticeCopy {
  return { title: t("roundNotice.discard.fail.title"), lines: [DISCARD_FAILURE[reason] ?? t("roundNotice.discard.fail.generic")] };
}

export function describeHeldDiscardDone(): RoundNoticeCopy {
  return {
    title: t("roundNotice.discard.done.title"),
    lines: [t("roundNotice.discard.done.backup"), t("roundNotice.discard.done.canBake")],
  };
}
