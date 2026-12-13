/**
 * The state the page starts from (moved out of App.tsx so the save -> state step, including R8's completion of a baked round, is
 * testable without React). A pure function of the stored save, apart from telling the write gate what this page loaded.
 */
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import { initialTechniqueLedger } from "../logic/techniques/runtime";
import { createInitialGameState, type GameState } from "./gameReducer";
import { loadStartupSave, type StorageLike } from "./persistence";
import { startupShopGrowth } from "./save/shopGrowthRecords";
import type { M2ItemReadReport } from "./save/m2SaveCommon";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";
import { isRegularsEnabled } from "./regularsFlag";
import { regularsPresetNameFromLocation } from "../preview/regularsPreview";
import { regularsPresetByName } from "../preview/regularsPresets";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "./save/advancedOrdersSave";
import { isAdvancedOrdersEnabled } from "./advancedOrdersFlag";
import { isShopScaleEnabled } from "./shopScaleFlag";
import { applyStarterAutoRefill, applyStarterInitialGrant } from "./starterPantry";
import type { HeldPendingRoundReason, PendingRound } from "./pendingRound";
import { settlePendingRound } from "./pendingRoundSettle";

/** What the page starts from: the state built from the save (a `pending` round journal already completed), and the journal's notices. */
export interface Startup {
  state: GameState;
  /** A `settled` journal waiting for the player's confirmation (completed now, or found settled in the save). */
  settled: PendingRound | null;
  /** A journal this build keeps but cannot act on. */
  held: HeldPendingRoundReason | null;
  /** Q-2c / Q-12: `true` once on the first load after `SHOP_SCALE_ENABLED` turned on (2026-12-13) for an existing save (`dex.length > 0`). */
  starterInitialGrantNotice: boolean;
}

export interface StartupOptions {
  /** Override for tests; defaults to `isShopScaleEnabled()` (`true` in production since Owner's 2026-12-13 decision). */
  shopScaleEnabled?: boolean;
  /** Wall-clock timestamp for initial slot / auto-refill evaluation (defaults to `Date.now()`). */
  now?: number;
  /** Override for tests; defaults to `isRegularsEnabled()` (常連 1.0: `true` in production since Owner's 2026-12-13 decision). */
  regularsEnabled?: boolean;
  /** Override for tests; defaults to the Preview/DEV `?regularsPreset=<name>` (常連 1.0 PR-4; always `null` in production). */
  regularsPresetName?: string | null;
  /** Override for tests; defaults to `isAdvancedOrdersEnabled()` (上級注文 1.0: `false` in production until PR-5's decision). */
  advancedOrdersEnabled?: boolean;
}

/**
 * 常連 1.0 PR-2: the regulars the game holds -- only while they are on. The stored value, or the empty state (every regular at 0,
 * D-18) when there is none or it cannot be read (fail-soft: the next write replaces an unreadable value, like every M2 item). A newer
 * build's value is never overwritten, so the game holds none and the regulars stay off for this session.
 */
export function startupRegulars(
  stored: RegularsSaveState | undefined,
  status: M2ItemReadReport["status"],
  enabled: boolean,
  /** 常連 1.0 PR-4: a verification preset's state (Preview/DEV only; built by the caller inside the build-time guard so the preset
   *  data never reaches the production bundle). Replaces the held state in memory for this page load. */
  preset: RegularsSaveState | null = null,
): RegularsSaveState | undefined {
  if (!enabled || status === "newer-version") return undefined;
  if (preset) return preset;
  return stored ?? EMPTY_REGULARS_SAVE;
}

/**
 * 上級注文 1.0 PR-2: the advanced-order marks and counts the game holds -- only while `ADVANCED_ORDERS_ENABLED` is on. The stored
 * value, or the empty state when there is none or it cannot be read (fail-soft, like `startupRegulars`). A newer build's value is
 * never overwritten, so the game holds none and the advanced orders stay off for this session.
 */
export function startupAdvancedOrders(
  stored: AdvancedOrdersSaveState | undefined,
  status: M2ItemReadReport["status"],
  enabled: boolean,
): AdvancedOrdersSaveState | undefined {
  if (!enabled || status === "newer-version") return undefined;
  return stored ?? EMPTY_ADVANCED_ORDERS_SAVE;
}

export function buildStartup(storage?: StorageLike | null, options: StartupOptions = {}): Startup {
  const shopScaleEnabled = options.shopScaleEnabled ?? isShopScaleEnabled();
  const regularsEnabled = options.regularsEnabled ?? isRegularsEnabled();
  const advancedOrdersEnabled = options.advancedOrdersEnabled ?? isAdvancedOrdersEnabled();
  const now = options.now ?? Date.now();
  // PR-3 (#560, N1): the startup load -- it also tells the write gate what this page loaded (see state/saveSession.ts).
  // R8: the same read also yields the round journal found in the save.
  const { save, pendingRound, m2Reports } = storage === undefined ? loadStartupSave() : loadStartupSave(storage);
  // Progression 2.0 W1 Integration I4b-3 (REC-04; replaces EP4's load-time Starter Grant
  // catch-up, which is retired): resolve the Discovery Ladder once on load, before
  // `createInitialGameState`. For an existing save this is the migration -- the Shop
  // entitlement becomes the stored ledger + every finite material already OWNED (EP4-granted
  // ones included, stock untouched) + the ladder materials reached at the Dex discovered count;
  // anything newly entitled starts at stock 0. Nothing is granted and
  // `starterGrantClaimedRecipeIds` is carried through unchanged (so a rollback to a pre-I4b
  // build never re-grants a claimed recipe). A complete no-op for an up-to-date save.
  // B案 Phase 1a (#901): through the progression port.
  // Phase 1b: the shop state rides along (a save without `shopProgress` starts from the default).
  const shop = save.shopProgress ?? EMPTY_SHOP_PROGRESS;
  // M2-2 (M2 design §6): the stored shop growth, or -- for a save without a readable one -- the migration seed from the
  // reputation (rank and `seededRank`). Written by the first save only when it differs from the default. Until #1002's
  // promotion is active (Owner 2026-12-07), every load also raises a stored rank / seededRank to the reputation's rank (max,
  // never lowered); #1002 §5.4: once it is active, an unmarked save is raised ONCE and marked, a marked one never (the guard
  // holds while it is off too). A newer build's value is left alone (none held here).
  let shopGrowth = startupShopGrowth(save.shopGrowth, m2Reports.shopGrowth.status, shop.reputation);
  const activeModel = activeProgressionModel();
  // #1002 (R-6): computed after the shop growth, so with the promotion active the materials follow the saved rank (the entitlement
  // is a union ledger: a material opened by the raw reputation here could never be taken back).
  const entitlement = activeModel.resolveEntitlement({
    dex: save.dex,
    ownedIngredientIds: save.ownedIngredientIds,
    unlockedForShopIngredientIds: save.unlockedForShopIngredientIds,
    inventory: save.inventory,
    shop,
    ...(shopGrowth ? { shopGrowth } : {}),
  });
  let starterInitialGrantNotice = false;
  let lastStarterRefillSlot: number | null = null;
  if (shopScaleEnabled && shopGrowth) {
    const initialGrant = applyStarterInitialGrant(shopGrowth, now);
    if (initialGrant.granted) {
      shopGrowth = initialGrant.shopGrowth;
      lastStarterRefillSlot = initialGrant.appliedSlot;
      // Q-2c / Q-12: show the one-time notice for an existing save (played before activation); new saves learn in onboarding.
      starterInitialGrantNotice = save.dex.length > 0;
    } else {
      const refilled = applyStarterAutoRefill(shopGrowth, now);
      shopGrowth = refilled.shopGrowth;
      lastStarterRefillSlot = refilled.appliedSlot;
    }
  }
  const initial = createInitialGameState(
    save.dex,
    save.ownedIngredientIds,
    save.pitzBalance,
    save.inventory,
    save.starterGrantClaimedRecipeIds,
    entitlement.unlockedForShopIngredientIds,
    save.discoveryHintPurchases,
    save.discoveryHintFacts,
    // DM-4-3: the Dinner records, blocked (broken) missions included, so a settlement can never
    // mistake a broken record for "no record".
    save.dinnerMissionRecordsState,
    // Cooking Techniques TQ-1C: the technique ledger (known ids), repaired at load so every
    // technique a discovered recipe requires is present (INV-TQ-1). A no-op for today's saves.
    initialTechniqueLedger(save.discoveredTechniqueIds, save.dex),
    // Research 2.0 Phase 2: the persisted negative ledger (known recipe ids).
    save.researchExclusions,
    shop,
    // 注文ボード: the stored board (fail-soft; absent -> drawn afresh when first opened). OPEN_ORDER_BOARD re-checks it.
    save.orderBoard ?? null,
    // M2-2 / #1002: see above.
    shopGrowth,
    // Issue #1080 P2: the stored weekly-reward markers (absent until the first answer of the server).
    save.weeklyRewards,
    shopScaleEnabled,
    lastStarterRefillSlot,
    // 常連 1.0 PR-2: held only while the regulars are on (OFF: nothing reads or writes `regulars`, today's behaviour).
    startupRegulars(
      save.regulars,
      m2Reports.regulars.status,
      regularsEnabled,
      import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE
        ? regularsPresetByName(options.regularsPresetName ?? regularsPresetNameFromLocation())
        : null,
    ),
    // 店の規模 P3: the stored slot selections, held only while the shop scale is on.
    shopScaleEnabled ? save.shopSetup : undefined,
    // 上級注文 1.0 PR-2: held only while the advanced orders are on (OFF: nothing reads or writes `advancedOrders`).
    startupAdvancedOrders(save.advancedOrders, m2Reports.advancedOrders.status, advancedOrdersEnabled),
  );
  if (pendingRound.kind === "held") {
    return { state: initial, settled: null, held: pendingRound.reason, starterInitialGrantNotice };
  }
  if (pendingRound.kind === "none") {
    return { state: initial, settled: null, held: null, starterInitialGrantNotice };
  }
  if (pendingRound.round.status === "settled") {
    return { state: initial, settled: pendingRound.round, held: null, starterInitialGrantNotice };
  }
  // R8: a round that was baked and not finished is completed now, with the ordinary scoring and registration (pure; the first
  // save effect writes the result and the `settled` journal in one write). A pure function of the save, so React StrictMode's
  // second initialization builds the same state.
  const completed = settlePendingRound(initial, pendingRound.round);
  if (!completed) return { state: initial, settled: null, held: "unresolvable", starterInitialGrantNotice };
  return { state: completed.state, settled: completed.settled, held: null, starterInitialGrantNotice };
}

