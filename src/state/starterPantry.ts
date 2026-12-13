/**
 * 店の規模＋食材庫・在庫ライン P1-b（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md）:
 * スターター食材（トマトソース・モッツァレラ・バジル）の有限在庫・初期支給・自動補充・市場購入・消費の純関数。
 *
 * 確定仕様の対応:
 * - Q-2b / Q-2c / Q-12: 新規・既存セーブとも初回に各 1 パック（ピザ 10 枚分 = 10 × k）を 1 回だけ支給（台帳キー `starter-initial`）。
 * - Q-3b / §6.2: 在庫は `inventory` に置かず `shopGrowth.starterLedger.<id>.{in,out}`（単調 max）から `in - out` で導出（不変条件 `out <= in`）。
 * - Q-4a: 市場のスターター 1 パック = 30 Pitz（ピザ 10 枚分）。
 * - F-7 / F-7a / C-3: 注文ボードの注文（`GUIDED`）と特別注文（`DINNER`）でのみ有限・消費。
 *   練習（`PRACTICE`）・メニュー開発（`FREE_COOK`）・ランチラッシュ（`LUNCH_RUSH`）は無限。
 * - Q-16a〜Q-16d / §4.13: ツケを廃止し、日本時間の 3 時間区切り（0・3・6・9・12・15・18・21 時）で 3 種共通の自動補充。
 *   上限は各 1 パック（市場で買い足して上限を超えている分は減らさない）。
 *   時計を戻しても補充しない（保存は max）。保存値が今より 1 日（8 区切り）以上先なら無視して補充を許す（セッション内二重補充は `sessionLastRefillSlot` で防ぐ）。
 * - Q-10b: 単一フラグ `SHOP_SCALE_ENABLED`（本番 ON、2026-12-13）。OFF にするとすべて無効（従来どおりスターター無限）。
 */
import { getIngredient, STARTER_INGREDIENT_IDS, type Ingredient } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { packQuantity, type MaterialRecipeRequirements } from "../logic/materialShop";
import { sanitizeStringArray, sanitizeToppings } from "../logic/scoringV2/boundary";
import { isPostBakePiece, type PizzaState } from "./pizzaState";
import type { RoundKind } from "./roundKind";
import type { ShopGrowthSaveState, StarterLedger, StarterLedgerEntry } from "./save/shopGrowthSave";
import { isShopScaleEnabled } from "./shopScaleFlag";
import { t } from "../i18n";

/** Q-2b / Q-2c / §6.2: once-only grant key for initial starter packs. */
export const STARTER_INITIAL_GRANT_ID = "starter-initial";
/** Q-4a: market price of one starter pack (10 pizzas = 10 × k). */
export const STARTER_PACK_PRICE_PITZ = 30;
/** Q-16a: auto-refill interval in hours (provisional, tunable in P5). */
export const STARTER_REFILL_INTERVAL_HOURS = 3;
export const STARTER_REFILL_INTERVAL_MS = STARTER_REFILL_INTERVAL_HOURS * 60 * 60 * 1000;
/** Q-16d: stored `lastSlot` at least 1 day (24h = 8 slots) ahead of current clock is ignored so a clock-forwarded device recovers. */
export const STARTER_REFILL_CLOCK_SKEW_DAYS = 1;
export const STARTER_REFILL_CLOCK_SKEW_SLOTS = (STARTER_REFILL_CLOCK_SKEW_DAYS * 24) / STARTER_REFILL_INTERVAL_HOURS;

/** Fixed UTC+9:00 offset for Asia/Tokyo (no DST), matching `src/shared/lunchRushPeriodIds.ts`. */
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** Snapshot of finite starter stocks (ingredient id -> remaining units >= 0). */
export type StarterStockMap = Readonly<Record<string, number>>;

export function isStarterIngredient(ingredient: Pick<Ingredient, "unlockCondition"> | undefined): boolean {
  return !!ingredient && !ingredient.unlockCondition;
}

/**
 * F-7a / C-3: whether a round of `roundKind` treats starter ingredients as finite & consumes them.
 * - `GUIDED` (注文ボードの注文・最初の注文) & `DINNER` (特別注文): finite when `shopScaleEnabled`
 * - `PRACTICE` (練習) / `FREE_COOK` (メニュー開発・研究・自由調理) / `LUNCH_RUSH` (ランチラッシュ): always unlimited
 */
export function roundConsumesStarters(roundKind: RoundKind, shopScaleEnabled: boolean = isShopScaleEnabled()): boolean {
  if (!shopScaleEnabled) return false;
  return roundKind === "GUIDED" || roundKind === "DINNER";
}

/** Units in 1 pack (= 10 pizzas = auto-refill cap) for a starter ingredient: `10 × k`. */
export function starterPackUnits(
  ingredientId: string,
  recipes: readonly MaterialRecipeRequirements[] = RECIPES,
): number {
  return packQuantity(ingredientId, recipes);
}

/** Derived remaining stock of one starter ingredient from `shopGrowth.starterLedger` (`in - out`, clamped >= 0). */
export function starterStockOf(shopGrowth: ShopGrowthSaveState | undefined, ingredientId: string): number {
  const entry = shopGrowth?.starterLedger?.[ingredientId];
  if (!entry) return 0;
  return Math.max(0, entry.in - entry.out);
}

/** Snapshot of remaining stock for all starter ingredients from `shopGrowth.starterLedger`. */
export function starterStockMapOf(shopGrowth: ShopGrowthSaveState | undefined): StarterStockMap {
  const out: Record<string, number> = {};
  for (const id of STARTER_INGREDIENT_IDS) {
    out[id] = starterStockOf(shopGrowth, id);
  }
  return out;
}

/**
 * The starter stock map active for a cooking round (`undefined` = unlimited, e.g., when flag is OFF or in
 * PRACTICE / FREE_COOK / LUNCH_RUSH).
 */
export function activeStarterStockForRound(
  roundKind: RoundKind,
  shopGrowth: ShopGrowthSaveState | undefined,
  shopScaleEnabled: boolean = isShopScaleEnabled(),
): StarterStockMap | undefined {
  if (!roundConsumesStarters(roundKind, shopScaleEnabled)) return undefined;
  return starterStockMapOf(shopGrowth);
}

/**
 * Q-16d: integer index of the 3-hour JST slot containing `nowMs` (boundaries at 00:00, 03:00, ..., 21:00 JST).
 * Returns `null` for non-finite or negative timestamps (fail-safe).
 */
export function jstRefillSlot(nowMs: number): number | null {
  if (!Number.isFinite(nowMs) || nowMs < 0) return null;
  return Math.floor((nowMs + JST_OFFSET_MS) / STARTER_REFILL_INTERVAL_MS);
}

/** Epoch ms of the next 3-hour JST refill boundary after `nowMs`, or `null` if `nowMs` is invalid. */
export function nextStarterRefillAtMs(nowMs: number): number | null {
  const slot = jstRefillSlot(nowMs);
  if (slot === null) return null;
  return (slot + 1) * STARTER_REFILL_INTERVAL_MS - JST_OFFSET_MS;
}

/** Remaining ms until the next 3-hour JST refill boundary, or `null` if `nowMs` is invalid. */
export function msUntilNextStarterRefill(nowMs: number): number | null {
  const nextAt = nextStarterRefillAtMs(nowMs);
  if (nextAt === null) return null;
  return Math.max(0, nextAt - nowMs);
}

/** Japanese countdown label for UI ("あと2時間15分", "あと45分", "あと1分", "まもなく"). */
export function formatStarterRefillCountdownJa(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return t("stateCopy.starterRefill.soon");
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return t("stateCopy.starterRefill.hoursMinutes", { hours, minutes });
  if (hours > 0) return t("stateCopy.starterRefill.hours", { hours });
  return t("stateCopy.starterRefill.minutes", { minutes });
}

export interface StarterInitialGrantResult {
  shopGrowth: ShopGrowthSaveState;
  /** `true` only on the first application (`grants` did not yet contain `starter-initial`). */
  granted: boolean;
  appliedSlot: number | null;
}

/**
 * Q-2b / Q-2c: once-only grant of 1 pack (10 pizzas) for each starter ingredient, recorded in `shopGrowth.grants`
 * under `starter-initial` and initialized to the current JST refill slot in the same transition.
 * Idempotent: returns the exact same `shopGrowth` object once already granted.
 */
export function applyStarterInitialGrant(
  shopGrowth: ShopGrowthSaveState,
  nowMs: number,
  recipes: readonly MaterialRecipeRequirements[] = RECIPES,
): StarterInitialGrantResult {
  if (shopGrowth.grants?.includes(STARTER_INITIAL_GRANT_ID)) {
    return { shopGrowth, granted: false, appliedSlot: null };
  }
  const nextLedger: Record<string, StarterLedgerEntry> = { ...(shopGrowth.starterLedger ?? {}) };
  for (const id of STARTER_INGREDIENT_IDS) {
    const qty = starterPackUnits(id, recipes);
    const prev = nextLedger[id] ?? { in: 0, out: 0 };
    nextLedger[id] = { in: prev.in + qty, out: prev.out };
  }
  const slot = jstRefillSlot(nowMs);
  const nextRefill =
    slot === null
      ? shopGrowth.starterRefill
      : { lastSlot: Math.max(shopGrowth.starterRefill?.lastSlot ?? 0, slot) };
  const nextGrants = [...(shopGrowth.grants ?? []), STARTER_INITIAL_GRANT_ID];
  return {
    shopGrowth: {
      ...shopGrowth,
      starterLedger: nextLedger,
      ...(nextRefill === undefined ? {} : { starterRefill: nextRefill }),
      grants: nextGrants,
    },
    granted: true,
    appliedSlot: slot,
  };
}

export interface StarterAutoRefillOptions {
  /** Session-scoped guard: last slot refilled during this page load (prevents repeated refills within the same slot during >=1d clock-skew recovery). */
  sessionLastRefillSlot?: number | null;
  recipes?: readonly MaterialRecipeRequirements[];
}

export interface StarterAutoRefillResult {
  shopGrowth: ShopGrowthSaveState;
  /** `true` when at least one starter ingredient actually gained stock from this refill. */
  refilled: boolean;
  /** Starter ids whose stock increased in this refill. */
  refilledIds: readonly string[];
  /** Current JST slot when the refill check advanced/applied a slot; `null` when ineligible. */
  appliedSlot: number | null;
  /** `true` when stored `lastSlot` was >= 1 day ahead of `nowMs` and was ignored per Q-16d. */
  clockSkewBypassed: boolean;
}

/**
 * Q-16a〜Q-16d / §4.13 / §6.2: automatic starter refill up to 1 pack (10 pizzas) per starter on each 3-hour JST slot boundary.
 * - Never lowers stock above cap (packs bought in the market stay untouched).
 * - Clock turned back (< 1 day): no refill (`lastSlot` stays monotonic max).
 * - Stored `lastSlot` >= 1 day (8 slots) ahead of `nowMs`: ignored so a clock-forwarded device recovers;
 *   `sessionLastRefillSlot` keeps refills at most once per slot within the session while `shopGrowth.starterRefill.lastSlot`
 *   remains monotonic (`max`) for M2 merge compatibility.
 * - Atomic: updates `starterLedger` and `starterRefill.lastSlot` in the same `ShopGrowthSaveState` object.
 * - Returns the exact same `shopGrowth` reference when nothing in `shopGrowth` changes.
 */
export function applyStarterAutoRefill(
  shopGrowth: ShopGrowthSaveState,
  nowMs: number,
  options: StarterAutoRefillOptions = {},
): StarterAutoRefillResult {
  const currentSlot = jstRefillSlot(nowMs);
  if (currentSlot === null) {
    return { shopGrowth, refilled: false, refilledIds: [], appliedSlot: null, clockSkewBypassed: false };
  }
  const storedLastSlot = shopGrowth.starterRefill?.lastSlot;
  let eligible = false;
  let clockSkewBypassed = false;

  if (storedLastSlot === undefined) {
    eligible = true;
  } else if (currentSlot > storedLastSlot) {
    eligible = true;
  } else if (storedLastSlot - currentSlot >= STARTER_REFILL_CLOCK_SKEW_SLOTS) {
    const sessionSlot = options.sessionLastRefillSlot;
    if (sessionSlot === null || sessionSlot === undefined || currentSlot > sessionSlot) {
      eligible = true;
      clockSkewBypassed = true;
    }
  }

  if (!eligible) {
    return { shopGrowth, refilled: false, refilledIds: [], appliedSlot: null, clockSkewBypassed: false };
  }

  const recipes = options.recipes ?? RECIPES;
  const prevLedger: StarterLedger = shopGrowth.starterLedger ?? {};
  const nextLedger: Record<string, StarterLedgerEntry> = { ...prevLedger };
  const refilledIds: string[] = [];

  for (const id of STARTER_INGREDIENT_IDS) {
    const cap = starterPackUnits(id, recipes);
    const entry = nextLedger[id] ?? { in: 0, out: 0 };
    const current = Math.max(0, entry.in - entry.out);
    if (current < cap) {
      nextLedger[id] = { in: entry.in + (cap - current), out: entry.out };
      refilledIds.push(id);
    }
  }

  const nextLastSlot = storedLastSlot === undefined ? currentSlot : Math.max(storedLastSlot, currentSlot);
  const slotChanged = storedLastSlot !== nextLastSlot;
  if (refilledIds.length === 0 && !slotChanged) {
    return { shopGrowth, refilled: false, refilledIds: [], appliedSlot: currentSlot, clockSkewBypassed };
  }

  return {
    shopGrowth: {
      ...shopGrowth,
      ...(refilledIds.length > 0 ? { starterLedger: nextLedger } : {}),
      starterRefill: { lastSlot: nextLastSlot },
    },
    refilled: refilledIds.length > 0,
    refilledIds,
    appliedSlot: currentSlot,
    clockSkewBypassed,
  };
}

/** Collects starter ingredient usage counts from a baked/finished pizza (same unit rules as `consumePizzaInventory`). */
export function starterUsageOnPizza(
  pizza: Pick<PizzaState, "toppings" | "sauceIds">,
  options: { postBakeOnly?: boolean } = {},
): Readonly<Record<string, number>> {
  const usage: Record<string, number> = {};
  const rawToppings = Array.isArray(pizza.toppings) ? pizza.toppings : [];
  const selectedToppings = options.postBakeOnly ? rawToppings.filter(isPostBakePiece) : rawToppings;
  for (const topping of sanitizeToppings(selectedToppings)) {
    const ingredient = getIngredient(topping.ingredientId);
    if (isStarterIngredient(ingredient)) {
      usage[topping.ingredientId] = (usage[topping.ingredientId] ?? 0) + 1;
    }
  }
  if (!options.postBakeOnly) {
    for (const sauceId of sanitizeStringArray(pizza.sauceIds)) {
      const ingredient = getIngredient(sauceId);
      if (isStarterIngredient(ingredient)) {
        usage[sauceId] = (usage[sauceId] ?? 0) + 1;
      }
    }
  }
  return usage;
}

/**
 * Consumes starter ingredients placed on `pizza` into `shopGrowth.starterLedger.<id>.out`.
 * Clamps consumption to available stock (`in - out`) so the §6.2 invariant `out <= in` never breaks.
 * Returns the exact same `shopGrowth` object when nothing is consumed.
 */
export function consumeStarterLedger(
  pizza: Pick<PizzaState, "toppings" | "sauceIds">,
  shopGrowth: ShopGrowthSaveState,
  options: { postBakeOnly?: boolean } = {},
): ShopGrowthSaveState {
  const usage = starterUsageOnPizza(pizza, options);
  const ids = Object.keys(usage);
  if (ids.length === 0) return shopGrowth;

  const prevLedger = shopGrowth.starterLedger ?? {};
  const nextLedger: Record<string, StarterLedgerEntry> = { ...prevLedger };
  let changed = false;
  for (const id of ids) {
    const entry = nextLedger[id] ?? { in: 0, out: 0 };
    const available = Math.max(0, entry.in - entry.out);
    const taken = Math.min(usage[id], available);
    if (taken > 0) {
      nextLedger[id] = { in: entry.in, out: entry.out + taken };
      changed = true;
    }
  }
  if (!changed) return shopGrowth;
  return { ...shopGrowth, starterLedger: nextLedger };
}

/**
 * Pure snapshot subtraction of starter usage on `pizza` from a `StarterStockMap` (used by Dinner Stage B
 * `resolveDinnerAttempt` to judge remaining-target feasibility against post-bake starter stock).
 */
export function consumeStarterStockMap(
  pizza: Pick<PizzaState, "toppings" | "sauceIds">,
  starterStock: StarterStockMap,
  options: { postBakeOnly?: boolean } = {},
): StarterStockMap {
  const usage = starterUsageOnPizza(pizza, options);
  const ids = Object.keys(usage);
  if (ids.length === 0) return starterStock;
  const next: Record<string, number> = { ...starterStock };
  let changed = false;
  for (const id of ids) {
    const before = Math.max(0, next[id] ?? 0);
    const after = Math.max(0, before - usage[id]);
    if (after !== before) {
      next[id] = after;
      changed = true;
    }
  }
  return changed ? next : starterStock;
}

export type StarterPackPurchaseFailureReason =
  | "NOT_STARTER"
  | "NO_SHOP_GROWTH"
  | "NOT_FOR_SALE"
  | "INSUFFICIENT_FUNDS";

export type StarterPackPurchaseResult =
  | {
      success: true;
      nextShopGrowth: ShopGrowthSaveState;
      nextPitzBalance: number;
      quantity: number;
      price: number;
    }
  | { success: false; reason: StarterPackPurchaseFailureReason };

/**
 * Q-4a / §6.2: buys 1 pack (10 pizzas = 10 × k) of a starter ingredient for 30 Pitz.
 * Credits `shopGrowth.starterLedger.<id>.in` (never touches `inventory`, preserving its no-starter invariant).
 */
export function purchaseStarterPack(input: {
  ingredient: Ingredient;
  shopGrowth: ShopGrowthSaveState | undefined;
  pitzBalance: number;
  recipes?: readonly MaterialRecipeRequirements[];
}): StarterPackPurchaseResult {
  const { ingredient, shopGrowth, pitzBalance, recipes = RECIPES } = input;
  if (!isStarterIngredient(ingredient)) return { success: false, reason: "NOT_STARTER" };
  if (!shopGrowth) return { success: false, reason: "NO_SHOP_GROWTH" };
  const quantity = starterPackUnits(ingredient.id, recipes);
  if (quantity <= 0) return { success: false, reason: "NOT_FOR_SALE" };
  if (!Number.isFinite(pitzBalance) || pitzBalance < STARTER_PACK_PRICE_PITZ) {
    return { success: false, reason: "INSUFFICIENT_FUNDS" };
  }
  const prevLedger = shopGrowth.starterLedger ?? {};
  const prev = prevLedger[ingredient.id] ?? { in: 0, out: 0 };
  return {
    success: true,
    nextShopGrowth: {
      ...shopGrowth,
      starterLedger: {
        ...prevLedger,
        [ingredient.id]: { in: prev.in + quantity, out: prev.out },
      },
    },
    nextPitzBalance: pitzBalance - STARTER_PACK_PRICE_PITZ,
    quantity,
    price: STARTER_PACK_PRICE_PITZ,
  };
}

export interface StarterRefillWaitInfo {
  msRemaining: number;
  countdownJa: string;
  nextRefillAtMs: number;
  /** `true` when no order on the board is executable (READY / BUYABLE) and player is waiting on starter refill. */
  allOrdersBlocked: boolean;
  depletedStarterIds: readonly string[];
  belowCapStarterIds: readonly string[];
}

/**
 * §4.13 (e) / Q-16e: view model for the Order Board's starter refill wait notice.
 * Returns `null` when the flag is OFF, when all starters are already full (>= 1 pack), or when no starter shortage affects the board.
 */
export function starterRefillWaitView(input: {
  shopGrowth: ShopGrowthSaveState | undefined;
  nowMs: number;
  cards: readonly { feasibility: { readiness: string; shortages: readonly { ingredientId: string }[] } }[];
  shopScaleEnabled?: boolean;
  recipes?: readonly MaterialRecipeRequirements[];
}): StarterRefillWaitInfo | null {
  if (!(input.shopScaleEnabled ?? isShopScaleEnabled())) return null;
  const nextAt = nextStarterRefillAtMs(input.nowMs);
  const msRemaining = msUntilNextStarterRefill(input.nowMs);
  if (nextAt === null || msRemaining === null) return null;

  const recipes = input.recipes ?? RECIPES;
  const belowCapStarterIds: string[] = [];
  const depletedStarterIds: string[] = [];
  for (const id of STARTER_INGREDIENT_IDS) {
    const stock = starterStockOf(input.shopGrowth, id);
    if (stock < starterPackUnits(id, recipes)) belowCapStarterIds.push(id);
    if (stock <= 0) depletedStarterIds.push(id);
  }
  if (belowCapStarterIds.length === 0) return null;

  const hasExecutable = input.cards.some(
    (c) => c.feasibility.readiness === "READY" || c.feasibility.readiness === "BUYABLE",
  );
  const anyStarterShortOnBoard = input.cards.some((c) =>
    c.feasibility.shortages.some((s) => STARTER_INGREDIENT_IDS.includes(s.ingredientId)),
  );

  if (!hasExecutable && (depletedStarterIds.length > 0 || anyStarterShortOnBoard)) {
    return {
      msRemaining,
      countdownJa: formatStarterRefillCountdownJa(msRemaining),
      nextRefillAtMs: nextAt,
      allOrdersBlocked: true,
      depletedStarterIds,
      belowCapStarterIds,
    };
  }

  if (anyStarterShortOnBoard) {
    return {
      msRemaining,
      countdownJa: formatStarterRefillCountdownJa(msRemaining),
      nextRefillAtMs: nextAt,
      allOrdersBlocked: false,
      depletedStarterIds,
      belowCapStarterIds,
    };
  }

  return null;
}
