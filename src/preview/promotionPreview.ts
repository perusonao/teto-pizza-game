/**
 * #1002 PR-C (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §6.5, Owner R-10): the Preview / DEV switch that turns
 * #1002's promotion on for one page load, so the new home panel, the expansion and RESULT's line can be verified before the
 * promotion is activated (PR-D, an Owner decision tied to the shop-scale numbers). PREVIEW / DEV ONLY. Since PR-D (Owner
 * 2026-12-10) the promotion is on in every build, so `?promotion=on` only marks the page; the presets are what the HV still uses.
 *
 *   ?promotion=on                  the promotion is active for this page load (`setShopPromotionOverride(true)`)
 *   ?promotionPreset=<id>          also replaces the Preview save with a ready-made one (Preview build, fresh navigation only), and
 *                                  turns the switch on
 *
 * - ../main.tsx calls `activatePromotionPreview` only behind the static `import.meta.env.DEV || VITE_PREVIEW_MODE` gate, so a
 *   production `vite build` drops this module (./promotionPreview.gate.test.ts scans the bundle for the names and the mark).
 * - The presets write through the ordinary `resetSave` / `persistProgress` like ./hvSeeds.ts, and only in a Preview build (whose
 *   key is `teto-pizza-preview-save-v1`, never the production key); a DEV build never seeds, so a developer's save is kept.
 * - With the switch on, the game runs the cutover (§5.4) on the Preview save: it gets the `promotionCutover` mark. A Preview save is
 *   disposable (session operations §5).
 */
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { emptyDinnerMissionRecord } from "../mission/dinner/dinnerSettlement";
import type { OrderCustomerKey } from "../data/orderCustomers";
import type { DexEntry } from "../state/dex";
import { SAVE_STORAGE_KEY, loadSave, persistProgress, resetSave, type ProgressionSnapshot, type StorageLike } from "../state/persistence";
import { setShopPromotionOverride } from "../state/save/shopGrowthRecords";
import { EMPTY_REGULARS_SAVE, type RegularRecord, type RegularsSaveState } from "../state/save/regularsSave";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "../state/save/shopGrowthSave";
import { shouldApplyHvSeed } from "./hvSeeds";

/** Present in this module only. The production-bundle gate looks for it. */
export const PROMOTION_PREVIEW_MARK = "promotion-preview-v1";
export const PROMOTION_PARAM = "promotion";
export const PROMOTION_PRESET_PARAM = "promotionPreset";

export type PromotionPresetId = "ichininmae-ready" | "shokunin-near" | "shokunin-one-order" | "shokunin-ready-short" | "pre-cutover";

export interface PromotionPreset {
  id: PromotionPresetId;
  labelJa: string;
  reputation: number;
  pitz: number;
  growth: ShopGrowthSaveState;
  /** Recipes in the Dex (developed: on the menu once their stage is open). */
  developed: readonly string[];
  /** Identified before their stage opened (in the Dex, waiting). */
  awaiting?: readonly string[];
  dinnerCleared?: readonly string[];
  /** #1002 PR-E: regulars at 顔なじみ (milestone 1, satisfaction 15) -- the 職人 row needs 2. Written as the stored `regulars`. */
  familiarRegulars?: readonly OrderCustomerKey[];
}

/** A regular who has just reached 顔なじみ (satisfaction 15, the milestone-1 reward already paid: `ms` [1]). */
const FAMILIAR: RegularRecord = Object.freeze({ sat: 15, served: 4, ms: Object.freeze([1]) as readonly number[], req: 0, reqAt: 0 });

function presetRegulars(keys: readonly OrderCustomerKey[]): RegularsSaveState {
  return { ...EMPTY_REGULARS_SAVE, byCustomer: Object.fromEntries(keys.map((k) => [k, FAMILIAR])), boardServed: keys.length * 4 };
}

const MARKED = { promotionCutover: 1 } as const;
const SERVED_STAGE_1_2 = ["margherita", "marinara", "funghi", "bismarck", "breakfast-pizza", "pepperoni", "salsiccia", "bambino", "hawaiian", "napoletana"];

export const PROMOTION_PRESETS: readonly PromotionPreset[] = [
  {
    id: "ichininmae-ready",
    labelJa: "駆け出し・一人前の条件そろい（キーピザ 3 品・Pitz 1,000）。判明済みの 2 段階目 1 品が昇格でメニュー入り",
    reputation: 45,
    pitz: 1000,
    growth: { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2, seededRank: 2, ...MARKED },
    developed: ["margherita", "bismarck", "funghi", "pepperoni"],
    awaiting: ["napoletana"],
  },
  {
    id: "shokunin-near",
    labelJa: "一人前・職人の手前（評判 105・特別注文 0・種類 9・顔なじみ 1 人）",
    reputation: 105,
    pitz: 1000,
    growth: { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3, seededRank: 3, servedOrderRecipeIds: SERVED_STAGE_1_2.slice(0, 9), ...MARKED },
    developed: SERVED_STAGE_1_2,
    familiarRegulars: ["fumi"],
  },
  {
    // The RESULT line and the whole flow in one order: serving a margherita adds the 10th kind and the last reputation.
    id: "shokunin-one-order",
    labelJa: "一人前・あと 1 注文で職人の条件そろい（評判 108・特別注文 1・種類 9（マルゲリータ未提供）・顔なじみ 2 人・Pitz 900）",
    reputation: 108,
    pitz: 900,
    growth: { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3, seededRank: 3, servedOrderRecipeIds: SERVED_STAGE_1_2.slice(1), ...MARKED },
    developed: SERVED_STAGE_1_2,
    dinnerCleared: ["dm-a"],
    familiarRegulars: ["fumi", "sota"],
  },
  {
    id: "shokunin-ready-short",
    labelJa: "一人前・職人の条件そろい（顔なじみ 2 人）・Pitz 不足（500 / 800）",
    reputation: 120,
    pitz: 500,
    growth: { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3, seededRank: 3, servedOrderRecipeIds: SERVED_STAGE_1_2, ...MARKED },
    developed: SERVED_STAGE_1_2,
    dinnerCleared: ["dm-a"],
    familiarRegulars: ["fumi", "sota"],
  },
  {
    id: "pre-cutover",
    labelJa: "切り替え前のセーブ（印なし・保存ランク 一人前 < 評判の段位 職人）",
    reputation: 120,
    pitz: 1000,
    growth: { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3, seededRank: 3 },
    developed: SERVED_STAGE_1_2,
  },
];

function single(search: unknown, name: string): string | null {
  if (typeof search !== "string") return null;
  const all = new URLSearchParams(search).getAll(name);
  return all.length === 1 ? all[0] : null;
}

/** The preset a query string asks for, or null. */
export function parsePromotionPreset(search: unknown): PromotionPresetId | null {
  const id = single(search, PROMOTION_PRESET_PARAM);
  return PROMOTION_PRESETS.find((p) => p.id === id)?.id ?? null;
}

/** Whether the query string turns the promotion on (`?promotion=on`, or a preset). */
export function resolvePromotionSwitch(search: unknown): boolean {
  return single(search, PROMOTION_PARAM) === "on" || parsePromotionPreset(search) !== null;
}

export function buildPromotionPresetSnapshot(preset: PromotionPreset): ProgressionSnapshot {
  const dex: DexEntry[] = [...preset.developed, ...(preset.awaiting ?? [])].map((recipeId) => ({
    recipeId,
    discovered: true,
    bestScore: 80,
    bestStars: 4,
    timesMade: 2,
  }));
  return {
    dex,
    pitzBalance: preset.pitz,
    ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
    inventory: {},
    starterGrantClaimedRecipeIds: [],
    shopProgress: {
      reputation: preset.reputation,
      grantedMenuRecipeIds: [],
      ...(preset.awaiting ? { awaitingMenuRecipeIds: [...preset.awaiting] } : {}),
    },
    shopGrowth: preset.growth,
    ...(preset.familiarRegulars ? { regulars: presetRegulars(preset.familiarRegulars) } : {}),
  };
}

/**
 * The special orders the preset has cleared, written into the stored save's `dinnerMissionRecords` key as a plain first clear
 * (the shape of `DinnerMissionRecord`, ../mission/dinner/dinnerSettlement.ts). Written to the raw save like the E2E fixtures do,
 * because only the reducer's settlement and persistence touch the records-save module (DM-4-3 boundary,
 * ../state/persistence.dinnerMissionRecords.test.ts); the game reads them back through its ordinary load.
 */
function writeClearedDinnerRecords(storage: StorageLike, missionIds: readonly string[]): void {
  const raw = storage.getItem(SAVE_STORAGE_KEY);
  if (raw === null) return;
  const save = JSON.parse(raw) as Record<string, unknown>;
  const records = { ...((save.dinnerMissionRecords as Record<string, unknown> | undefined) ?? {}) };
  for (const id of missionIds) {
    records[id] = { ...emptyDinnerMissionRecord(1), clears: 1, bestClearMs: 120_000, bestTier: "SILVER", firstClearRewarded: true };
  }
  storage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ ...save, dinnerMissionRecords: records }));
}

/** Replaces the save in `storage` with the preset's. Returns false when the stored result is not the preset. */
export function applyPromotionPreset(id: PromotionPresetId, storage: StorageLike): boolean {
  const preset = PROMOTION_PRESETS.find((p) => p.id === id);
  if (!preset || !resetSave(storage)) return false;
  persistProgress(buildPromotionPresetSnapshot(preset), storage);
  if (preset.dinnerCleared && preset.dinnerCleared.length > 0) writeClearedDinnerRecords(storage, preset.dinnerCleared);
  const stored = loadSave(storage);
  return stored.pitzBalance === preset.pitz && stored.shopGrowth?.rank === preset.growth.rank;
}

/**
 * The one call ../main.tsx makes (DEV / Preview only): the switch for this page load, and -- in a Preview build, on a fresh
 * navigation -- the preset's save. Returns what it did (for the Preview badge and the tests).
 */
export function activatePromotionPreview(
  search: unknown,
  storage: StorageLike | null,
  seedAllowed: boolean,
  navigationType?: string,
): { active: boolean; preset: PromotionPresetId | null } {
  if (!resolvePromotionSwitch(search)) return { active: false, preset: null };
  setShopPromotionOverride(true);
  // The page says the switch is on (the HV recording checks it; the bundle gate looks for the mark).
  if (typeof document !== "undefined") document.documentElement.dataset.promotionPreview = PROMOTION_PREVIEW_MARK;
  const id = parsePromotionPreset(search);
  const seeded = id !== null && seedAllowed && storage !== null && shouldApplyHvSeed(navigationType) && applyPromotionPreset(id, storage);
  return { active: true, preset: seeded ? id : null };
}
